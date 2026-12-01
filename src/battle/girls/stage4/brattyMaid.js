// File: src/battle/girls/stage4/brattyMaid.js
// 生意気なネコメイドのしくみ（2026-12-01 に 1 から作り直し。前は武器を奪う子だった）。なめきって、意地悪する
//   ご主人様ランク（girlMeters 'brattyMaid.rank'：0＝S〜5＝F）：彼女の技・横取り・誘いで下がる（数が増える）。叩くと少し戻る。
//     ランクが低いほど、吸う量が増え（rankDrain）、主人公の攻撃をひらりとよける（なめきり回避：dodgePer × ランク。dodgeMax まで）
//   横取り（bmSnatch）：主人公のまわり snatchRange マスの雫を、目の前で先に食べる（いただき♡）。食べた数は、おあずけに使う
//   おあずけ（bmBait）：横取りした雫を足もとに置いて「取りに来て？」。拾いに来ると、そのマスで胸のおさえこみ（拾い戻しの罠）
//   手はたき（bmAsk の誘い）：「なでてもいいよ？」に乗ると、手をはたかれて脱力（handLed）。ランクも下がる
//   ざこ実況（ランク F）：その階の子みんなに「このざこ、好きにしていいよ～」（気づかれる・寄ってくる）。得意技「ねこばば」も F で
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick, addMeter } from '../common.js';

const ID = 'brattyMaid';
const SYS = STAGE4_DIALOGUE[ID].sys;
const RANK = `${ID}.rank`;
const RANKS = ['S', 'A', 'B', 'C', 'D', 'F'];
const cfg = (c) => webCfg(c.p, ID, c.B)?.kit ?? {};   // スキルウェブの cfg を重ねた数値
const turnOf = (c) => c.exp.turnCount ?? 0;
const say = (c, e, key) => { if (SYS[key] && c.exp.units.includes(e)) c.speak(e, pick(SYS[key])); };

export const rankOf = (c) => Math.round(c.meter(RANK));

/** ランクが下がる（n が負なら戻る）。F に落ちた瞬間、ざこ実況 */
function rankDown(c, e, n) {
  const before = rankOf(c);
  addMeter(c, RANK, n, { max: 5, label: 'ご主人様ランク', color: '#ff5fa8', popupAt: 1 });
  if (before < 5 && rankOf(c) >= 5) zakoCall(c, e);
}

/** ざこ実況：その階の子みんなに知らせる（1 つの階で 1 回） */
function zakoCall(c, e) {
  const run = c.save.currentRun;
  if (run.bmZakoFloor === run.floor) return;
  run.bmZakoFloor = run.floor;
  for (const u of c.exp.units) if (u.kind === 'enemy' && u.hp > 0) { u.noticed = true; u.lured = true; }
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 110, text: 'ご主人様ランク F……「このざこ、好きにしていいよ～」', color: '#ff5fa8', size: 19, life: 2.4, wobble: 0.06 });
  c.emit('se', { id: 'smugBuzz', gain: 0.9 });
  if (e) say(c, e, 'zako');
  c.emit('log', 'girlNote', { text: `${e?.name ?? '生意気なネコメイド'}に、ご主人様ランク F にされた。その階の子みんなに、居場所を言いふらされた` });
}

/** 横取り：主人公のまわりの雫を、目の前で先に食べる。食べた数を返す */
function snatch(c, e) {
  const hero = c.exp.hero;
  const R = cfg(c).snatchRange ?? 3;
  const list = (c.spills?.() ?? []).filter((s) => !c.spillLocked?.(s) && chebyshev(s.x, s.y, hero.tx, hero.ty) <= R)
    .sort((a, b) => chebyshev(a.x, a.y, hero.tx, hero.ty) - chebyshev(b.x, b.y, hero.tx, hero.ty)).slice(0, cfg(c).snatchMax ?? 2);
  for (const s of list) {
    if (s.kind === 'exp' && s.exp > 0) (e.bmStash ??= []).push(s.exp);   // 経験値の雫は、おあずけに使える
    c.spillPick(e, s);
  }
  if (list.length) {
    const eb = c.body(e);
    c.fx({ type: 'callout', x: eb.x, y: c.head(e).y - 46, text: `いただき～♡（横取り ${list.length}）`, color: '#ff5fa8', size: 17, life: 1.5, rise: 8 });
    c.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 0.8 });
    say(c, e, 'snatch');
    rankDown(c, e, 1);
  }
  return list.length;
}

/** おあずけ：横取りした雫を、足もとに置く（拾いに来ると、おさえこみ） */
function bait(c, e) {
  if (!e.bmStash?.length) return null;
  const spot = c.freeTilesAround?.(e.tx, e.ty, 1, 1, true)?.[0];
  if (!spot) return null;
  const exp = e.bmStash.shift();
  (c.exp.pickups ??= []).push({ x: spot.x, y: spot.y, kind: 'brattyBait', bait: e.id, exp });
  const p = c.body({ tx: spot.x, ty: spot.y });
  c.fx({ type: 'burst', x: p.x, y: p.y - 10, shapes: ['heart', 'dot'], colors: ['#9fe3ff', '#ff5fa8'], count: 10, speed: [30, 90], size: [3, 6], life: 0.6 });
  c.fx({ type: 'callout', x: p.x, y: p.y - 50, text: '「取りに来て？」（あなたの雫が、置かれた）', color: '#ff5fa8', size: 16, life: 1.8 });
  say(c, e, 'bait');
  c.exp.refresh?.();
  return spot;
}

/** おあずけの雫を踏んだ（exploration.checkPickup から）：雫は戻る。彼女がとなりにいれば、そのまま胸でおさえこまれる */
export function pickBrattyBait(c, pk) {
  const e = pk.bait != null ? c.exp.units.find((u) => u.id === pk.bait && u.hp > 0) : null;
  if (pk.exp > 0) c.heroRegainExp?.(pk.exp);
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 80, text: '雫を、取り返した……？', color: '#9fe3ff', size: 16, life: 1.4 });
  if (e && chebyshev(e.tx, e.ty, c.exp.hero.tx, c.exp.hero.ty) <= 1 && !c.bound) {
    say(c, e, 'baitCaught');
    rankDown(c, e, 1);
    c.later(0.3, () => { if (c.exp.units.includes(e) && !c.bound) c.startBound(e, 'bmPin', true, { answer: 'charge', drainMul: 1 }); });
  }
}

export const brattyMaidKit = {
  id: ID,

  skillHit(e, pl) {
    if (pl.skillId === 'bmSnatch' && !snatch(this, e)) say(this, e, 'snatchMiss');
    if (pl.skillId === 'bmBait') bait(this, e);
    if (pl.skillId === 'bmPlay' || pl.skillId === 'bmPaw') rankDown(this, e, 0.34);   // じゃれつかれるたび、少しずつ（3 回で 1 つ）
    if (pl.skillId === 'bmBig') {
      // ねこばば：まわりの雫を、ぜんぶ拾う
      const near = this.spills?.().filter((s) => chebyshev(s.x, s.y, e.tx, e.ty) <= (cfg(this).hoardRange ?? 3)) ?? [];
      for (const s of near) this.spillPick(e, s);
      if (near.length) this.emit('log', 'girlNote', { text: `${e.name}が、まわりの雫を ${near.length} つ、ねこばばした` });
    }
  },

  /** 誘い（なでてもいいよ？）に乗った：手をはたかれる */
  choice(e, skillId, answer) {
    if (answer !== 'accept') return;
    rankDown(this, e, 2);
    this.handleEvents(this.conditions.addStatus('handLed', cfg(this).slapTurns ?? 2), e, null);
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(this.exp.hero).y - 96, text: 'ぺしっ……手を、はたかれた', color: '#ff5fa8', size: 19, life: 1.8, wobble: 0.05 });
    this.emit('se', { id: 'pamperPat', delay: 0.4, gain: 1 });
    this.later(0.7, () => say(this, e, 'slap'));
  },

  /** 叩かれた：ランクが少し戻る */
  damaged(e) {
    rankDown(this, e, -1);
  },

  /** なめきり回避：ランクが低いほど、主人公の攻撃をひらりとよける */
  defendSelf(e) {
    const C = cfg(this);
    const chance = Math.min(C.dodgeMax ?? 0.35, (C.dodgePer ?? 0.07) * rankOf(this));
    if (!(chance > 0) || Math.random() >= chance) return null;
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: pick(['おそーいｗ', 'よけた～♡', 'あたんないよ～ｗ']), color: '#ff5fa8', size: 18, life: 1.0, rise: 12 });
    if (Math.random() < 0.5) this.later(0.3, () => say(this, e, 'dodge'));
    return { dodge: true };
  },

  /** ランクが低いほど、吸う量が増える */
  drainMul(e, skillId) {
    return 1 + (cfg(this).rankDrain ?? 0.08) * rankOf(this);
  },

  weights(e, actions, dist) {
    const rank = rankOf(this);
    const hero = this.exp.hero;
    const near = (this.spills?.() ?? []).some((s) => !this.spillLocked?.(s) && chebyshev(s.x, s.y, hero.tx, hero.ty) <= (cfg(this).snatchRange ?? 3));
    for (const a of actions) {
      if (a.skillId === 'bmSnatch') a.weight = near ? a.weight * 4 : 0;
      if (a.skillId === 'bmBait') a.weight = e.bmStash?.length && dist >= 2 ? a.weight * 3 : 0;
      if (a.skillId === 'bmBig') a.weight = rank >= 5 ? a.weight * 4 : a.weight * 0.2;
    }
  },

  /** 頭上の札の言い換えなどに使う：いまのランク */
  rankLabel() {
    return RANKS[rankOf(this)];
  }
};
