// File: src/battle/girls/stage4/brattyMaid.js
// 生意気なネコメイド（docs/stage4/design.md 4-2）のしくみ。武器を奪って、なめきる
//   武器どろぼう（bmSteal）：主人公の武器を奪って、くわえて逃げる（hero.stolenBy。素手になる。代わりに猫じゃらしを持たされる：combatGear）
//     取り返す：彼女を叩くと、ときどき（dropChance）武器を落とす。倒せば、かならず落とす。落ちた武器のマスを踏むと、取り戻せる
//   まねっこ（bmMimic）・取りに来て？（bmBait）は、武器を持っているときだけ。
//     取りに来て？：奪った武器を床に置いて誘う。拾いに乗ると、そのマスで胸のおさえこみ（拾い戻しの罠）
//   ご主人様ランク（girlMeters 'brattyMaid.rank'：0＝S〜5＝F）：武器を奪われる・誘いを受けると下がる（数が増える）。叩くと少し戻る。
//     ランクが低いほど、吸う量が増える。F で、得意技「ねこばば」（まわりの雫を全部拾って、胸で吸う）
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick, addMeter } from '../common.js';

const ID = 'brattyMaid';
const SYS = STAGE4_DIALOGUE[ID].sys;
const RANK = `${ID}.rank`;
const RANKS = ['S', 'A', 'B', 'C', 'D', 'F'];
const cfg = (c) => webCfg(c.p, ID, c.B)?.steal ?? {};   // スキルウェブの cfg を重ねた数値

export const rankOf = (c) => Math.round(c.meter(RANK));
const rankUp = (c, n) => addMeter(c, RANK, n, { max: 5, label: 'ご主人様ランク', color: '#ff5fa8', popupAt: 1 });

/** 奪った武器を持っている子（いなければ null） */
export function weaponHolder(c) {
  const id = c.save.currentRun.hero?.stolenBy;
  if (id == null) return null;
  return c.exp.units.find((u) => u.id === id && u.hp > 0) ?? null;
}

/** 武器を奪う */
function steal(c, e) {
  const hero = c.save.currentRun.hero;
  if (hero.stolenBy != null) return false;
  hero.stolenBy = e.id;
  c.gearPut?.(e, 'catToy', { quiet: true });
  rankUp(c, 2);
  const eb = c.body(e);
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: { x: eb.x, y: eb.y - 30 }, shapes: ['star', 'heart'], colors: ['#ffd36b', '#ff5fa8'], count: 12, size: [3, 7], life: 0.45, glow: true });
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 96, text: '武器を奪われた……（素手。叩けば、落とすことも）', color: '#ffd36b', size: 19, life: 2.2, wobble: 0.05 });
  c.emit('se', { id: 'weaponSnatch', tx: e.tx, ty: e.ty, gain: 0.9 });
  c.speak(e, pick(SYS.steal));
  c.emit('log', 'girlNote', { text: `${e.name}に武器を奪われた。素手になり、代わりに猫じゃらしを持たされた。${e.name}を叩くと、ときどき武器を落とす（倒せば、かならず）` });
  e.bmFlee = (c.exp.turnCount ?? 0) + (cfg(c).fleeTurns ?? 3);
  return true;
}

/** 武器を床に落とす（bait：取りに来て？の罠） */
export function dropWeapon(c, e, { bait = false } = {}) {
  const hero = c.save.currentRun.hero;
  if (hero.stolenBy !== e.id) return null;
  const spot = bait ? c.freeTilesAround?.(e.tx, e.ty, 1, 1, true)?.[0] : { x: e.tx, y: e.ty };
  const t = spot ?? { x: e.tx, y: e.ty };
  hero.stolenBy = null;
  hero.weaponDropped = true;   // 床に落ちているあいだも、素手
  (c.exp.pickups ??= []).push({ x: t.x, y: t.y, kind: 'myWeapon', bait: bait ? e.id : null });
  const p = c.body({ tx: t.x, ty: t.y });
  c.fx({ type: 'burst', x: p.x, y: p.y - 10, shapes: ['star', 'heart'], colors: ['#ffd36b', '#ffffff'], count: 10, speed: [30, 90], size: [3, 6], life: 0.6 });
  c.fx({ type: 'callout', x: p.x, y: p.y - 50, text: bait ? '「取りに来て？」（武器が置かれた）' : '武器を落とした！（踏めば取り戻せる）', color: '#ffd36b', size: 16, life: 1.8 });
  c.emit('se', { id: 'weaponDrop', tx: t.x, ty: t.y, gain: 0.9 });
  if (bait) c.speak(e, pick(SYS.bait));
  c.exp.refresh?.();
  return t;
}

/** 落ちた武器を踏んだ（exploration.checkPickup から）。罠なら、そのマスで胸のおさえこみ */
export function pickMyWeapon(c, pk) {
  const hero = c.save.currentRun.hero;
  hero.weaponDropped = false;
  hero.stolenBy = null;
  c.gearRemoveBy?.((r) => r.id === 'catToy', '武器を取り戻した');
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 80, text: '武器を取り戻した', color: '#9fe3ff', size: 18, life: 1.6 });
  c.emit('se', { id: 'heartPop', gain: 0.7 });
  const e = pk.bait != null ? c.exp.units.find((u) => u.id === pk.bait && u.hp > 0) : null;
  if (e && chebyshev(e.tx, e.ty, c.exp.hero.tx, c.exp.hero.ty) <= 1 && !c.bound) {
    c.speak(e, pick(SYS.baitCaught));
    c.later(0.3, () => { if (c.exp.units.includes(e) && !c.bound) c.startBound(e, 'bmPin', true, { answer: 'charge', drainMul: 1 }); });
  }
}

export const brattyMaidKit = {
  id: ID,

  skillHit(e, pl) {
    if (pl.skillId === 'bmSteal') steal(this, e);
    if (pl.skillId === 'bmBait') dropWeapon(this, e, { bait: true });
    if (pl.skillId === 'bmBig') {
      // ねこばば：まわりの雫を、ぜんぶ拾う
      const near = this.spills?.().filter((s) => chebyshev(s.x, s.y, e.tx, e.ty) <= (cfg(this).hoardRange ?? 3)) ?? [];
      for (const s of near) this.spillPick(e, s);
      if (near.length) this.emit('log', 'girlNote', { text: `${e.name}が、まわりの雫を ${near.length} つ、ねこばばした` });
    }
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') rankUp(this, 2);
  },

  /** 叩かれた：ランクが少し戻る。武器を持っていれば、ときどき落とす */
  damaged(e) {
    rankUp(this, -1);
    if (this.save.currentRun.hero?.stolenBy === e.id && Math.random() < (cfg(this).dropChance ?? 0.35)) {
      dropWeapon(this, e);
      this.speak(e, pick(SYS.drop));
    }
  },

  killed(e) {
    dropWeapon(this, e);
  },

  /** ランクが低いほど、吸う量が増える */
  drainMul() {
    return 1 + (cfg(this).rankDrain ?? 0.08) * rankOf(this);
  },

  /** 奪ったあとは、何ターンか逃げる（追わせて、群れの中へ） */
  act(e) {
    if ((e.bmFlee ?? -1) < (this.exp.turnCount ?? 0) || this.bound) return false;
    this.exp.fleeStep?.(e, [this.exp.hero]);
    if (Math.random() < 0.4) this.speak(e, pick(SYS.flee));
    return true;
  },

  weights(e, actions, dist) {
    const holding = this.save.currentRun.hero?.stolenBy === e.id;
    const free = this.save.currentRun.hero?.stolenBy == null && !this.save.currentRun.hero?.weaponDropped;
    const rank = rankOf(this);
    for (const a of actions) {
      if (a.skillId === 'bmSteal') a.weight = free && dist <= 1 ? a.weight * 3 : 0;
      if (a.skillId === 'bmMimic' || a.skillId === 'bmBait') a.weight = holding ? a.weight * 2 : 0;
      if (a.skillId === 'bmBig') a.weight = rank >= 5 ? a.weight * 4 : a.weight * 0.2;
    }
  },

  /** 頭上の札の言い換えなどに使う：いまのランク */
  rankLabel() {
    return RANKS[rankOf(this)];
  }
};

export const BRATTY_RANKS = RANKS;
