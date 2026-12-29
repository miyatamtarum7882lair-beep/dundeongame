// File: src/battle/girls/stage4/foxes.js
// 狐の 3 人（docs/stage4/design.md 4-14〜4-16）のしくみ。分身は foxClones.js
//   もみくちゃの狐（bustFox）：分身の術で、主人公の前後左右に分身。分身を叩くと、胸に弾き返されて雫がこぼれ、分身が拾う。
//     分身もみくちゃ（こぼれ拘束）は、まわりの分身の数だけ強い。谷間の迷子：主人公の向きを変えて、背中を分身に向けさせる。
//     得意技「四方もみくちゃ」は、分身が 3 体のとき
//   牡丹の狐（peonyFox）：分身の行列（後ろに分身が 2 体並ぶ）。牡丹の庭（領域）。身代わり：叩かれると、近くの分身と入れ替わる
//     （叩いたのは分身。こぼれる）。行列の囲い（こぼれ拘束）のあいだ、分身がまわりの雫を拾い集める
//   千年の狐（oldFox）：化かしの分身。分身の狐火は偽物（当たっても何も起きない）。入れ替え：主人公と分身の位置を入れ替える
//     （着いた先は、本体の目の前）。化かしの宝箱：触れると、分身に囲まれる。しっぽ（girlMeters 'oldFox.tails'。5〜9）：
//     分身が拾った雫で増え、しっぽが多いほど吸う。9 本で得意技「九尾」
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { reachOk } from '../../../dungeon/levels.js';
import { nowSec } from '../../../core/util.js';
import { pick, addMeter } from '../common.js';
import { clonesOfFox, isFoxClone, foxMain, spawnFoxClone, aroundHero, clonesPick, vanishClones } from './foxClones.js';
import { foxDoomTurnEnd, foxDoomDamaged } from './foxDoom.js';

const cfg = (c, id) => webCfg(c.p, id, c.B)?.fox ?? {};   // スキルウェブの cfg を重ねた数値

/** 狐 3 人に共通：本体が倒れたら分身も消える／分身は分身を出さない・得意技を使わない */
const common = (id) => ({
  killed(e) {
    if (!isFoxClone(e)) vanishClones(this, e);
  },
  turnEnd() {
    for (const e of this.exp.units) if (e.kind === 'enemy' && e.hp > 0 && e.speciesId === id && !isFoxClone(e)) clonesPick(this, e, cfg(this, id).reach ?? 1);
  }
});

// ---------------- もみくちゃの狐 ----------------
const BF = 'bustFox';
export const bustFoxKit = {
  id: BF,
  ...common(BF),

  /** 分身を拾わせる＋即死技「神隠しもみくちゃ」（foxDoom.js。2026-12-03） */
  turnEnd() {
    common(BF).turnEnd.call(this);
    foxDoomTurnEnd(this);
  },

  /** よけられても、分身は出る（2026-12-02） */
  skillMiss(e, pl) {
    if (pl.skillId === 'bfClone') bustFoxKit.skillHit.call(this, e, pl);
  },

  skillHit(e, pl) {
    if (pl.skillId === 'bfClone' && !isFoxClone(e)) {
      const spots = aroundHero(this);
      let n = 0;
      for (const t of spots) if (spawnFoxClone(this, e, { at: t, hpMul: cfg(this, BF).hpMul, max: cfg(this, BF).max })) n += 1;
      if (n) this.speak(e, pick(STAGE4_DIALOGUE[BF].sys.clone));
    }
    if (pl.skillId === 'bfLost') {
      // 谷間の迷子：分身のいるほうへ、背中を向けさせる
      const main = foxMain(this, e) ?? e;
      const cl = clonesOfFox(this, main)[0];
      const hero = this.exp.hero;
      if (cl) hero.setDir(Math.sign(hero.tx - cl.tx) || 1, Math.sign(hero.ty - cl.ty));
      else hero.setDir(-(hero.dir?.dx ?? 0) || 1, -(hero.dir?.dy ?? 0));
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: 'もみくちゃにされて、向きがわからない……', color: '#e8c070', size: 15, life: 1.2 });
      this.emit('se', { id: 'pafuDrain', gain: 0.8 });
    }
  },

  /** 分身を叩いた：胸に弾き返されて、こぼれる。分身が拾う */
  damaged(e) {
    foxDoomDamaged(this, e);   // 本体を叩くと、神隠しがほどける
    if (!isFoxClone(e) || Math.random() >= (cfg(this, BF).cloneSpill ?? 0.5)) return;
    const s0 = this.spills?.().length ?? 0;
    this.spillFrom?.(e, 1, { near: true, noCallout: true, label: '分身の胸に弾かれて、こぼれた', log: '分身の胸に弾き返されて、経験値がこぼれた' });
    const made = (this.spills?.() ?? []).slice(s0);
    for (const s of made) if (chebyshev(s.x, s.y, e.tx, e.ty) <= 2) this.spillPick(e, s);
    const main = foxMain(this, e);
    if (main) this.bodyOnPick?.(main);
  },

  /** 分身もみくちゃ：まわりの分身の数だけ強い */
  bindMul(e, b) {
    if (b?.skillId !== 'bfMob' && b?.skillId !== 'bfBury') return 1;
    const hero = this.exp.hero;
    const near = clonesOfFox(this, foxMain(this, e) ?? e).filter((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1).length;
    return 1 + (cfg(this, BF).mobPer ?? 0.25) * near;
  },

  weights(e, actions, dist) {
    const clone = isFoxClone(e);
    const n = clone ? 0 : clonesOfFox(this, e).length;
    for (const a of actions) {
      if (a.skillId === 'bfClone') a.weight = clone ? 0 : n < (cfg(this, BF).max ?? 3) && dist <= 3 ? a.weight * (n ? 3 : 8) : 0;   // 2026-12-02：分身がいないうちは、まず分身（×8）
      if (a.skillId === 'bfBig' || a.skillId === 'bfUlt' || a.skillId === 'bfCenter') a.weight = clone ? 0 : n >= 3 ? a.weight * 4 : a.weight * 0.2;
      if (a.skillId === 'bfMob') a.weight *= 1 + n;
    }
  }
};

// ---------------- 牡丹の狐 ----------------
const PF = 'peonyFox';
/** 身代わり（pfDecoy。2026-12-29）：いた所に分身を残して、となりの空いたマスへ、すべり出る。分身がいっぱいなら、近くの分身と入れ替わる */
function leaveShade(c, e, K) {
  const hero = c.exp.hero;
  const near = (u) => chebyshev(u.tx, u.ty, e.tx, e.ty);
  if (clonesOfFox(c, e).length >= (K.max ?? 4)) {
    const cl = clonesOfFox(c, e).sort((a, b) => near(a) - near(b))[0];
    if (cl) c.girlSwap(e, cl);
    return;
  }
  const old = { x: e.tx, y: e.ty };
  const free = (c.freeTilesAround?.(old.x, old.y, 1, 2, true) ?? []).filter((t) => reachOk(c.exp.map, old.x, old.y, t.x, t.y));
  const to = free.filter((t) => chebyshev(t.x, t.y, hero.tx, hero.ty) <= 3);
  const list = to.length ? to : free;
  const t = list[Math.floor(Math.random() * list.length)];
  if (!t) return;
  e.moveTo(t.x, t.y);
  e.fromX = t.x; e.fromY = t.y;
  e.glide = null;
  const u = spawnFoxClone(c, e, { at: old, hpMul: K.hpMul, max: K.max });
  if (u) u.enter = { how: 'none' };   // 分身は、はじめからそこにいた姿で。動くのは、本体のほう
  if (c.exp.map.isVisible?.(t.x, t.y)) e.appearFx = { at: nowSec(), dur: 0.7, color: c.theme(e).main, kind: 'split', from: old };
  c.exp.refresh?.();
}
export const peonyFoxKit = {
  id: PF,
  ...common(PF),

  skillHit(e, pl) {
    if (isFoxClone(e)) return;
    const K = cfg(this, PF);
    // 分身の行列：後ろに分身が並ぶ
    if (pl.skillId === 'pfSig') {
      const d = e.dir ?? { dx: 0, dy: 1 };
      for (let i = 1; i <= (K.parade ?? 2); i++) spawnFoxClone(this, e, { at: { x: e.tx - d.dx * i, y: e.ty - d.dy * i }, hpMul: K.hpMul, max: K.max });
      this.speak(e, pick(STAGE4_DIALOGUE[PF].sys.parade));
    }
    if (pl.skillId === 'pfDecoy') leaveShade(this, e, K);
    // 牡丹の庭（2026-12-29）：中では、彼女の吸う量が増え、花にまぎれて、身代わりが出やすい
    if (pl.skillId === 'pfGarden') this.domainPlace(e, 'garden', { r: K.gardenR ?? 2, turns: K.gardenTurns ?? 6, label: '牡丹の庭', color: '#ff8fb0' });
  },

  drainMul(e) {
    return !isFoxClone(e) && this.heroDomain?.('garden') ? cfg(this, PF).gardenDrain ?? 1.2 : 1;
  },

  /** 身代わり：叩かれると、近くの分身と入れ替わる（叩いたのは分身。こぼれる） */
  defendSelf(e) {
    if (isFoxClone(e)) return null;
    const cl = clonesOfFox(this, e).find((u) => chebyshev(u.tx, u.ty, e.tx, e.ty) <= 2);
    const garden = this.domainsAt?.(e.tx, e.ty, 'garden')?.length ? cfg(this, PF).gardenDecoy ?? 2 : 1;   // 牡丹の庭の中では、花にまぎれる
    if (!cl || Math.random() >= (cfg(this, PF).decoyChance ?? 0.35) * garden) return null;
    this.girlSwap(e, cl);
    const b = this.body(cl);
    this.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['heart', 'petal'], colors: ['#ff8fb0', '#ffffff'], count: 12, speed: [30, 100], size: [3, 7], life: 0.6 });
    this.fx({ type: 'callout', x: b.x, y: this.head(cl).y - 30, text: '身代わり（叩いたのは、分身）', color: '#ff8fb0', size: 15, life: 1.2 });
    this.emit('se', { id: 'foxPoof', tx: cl.tx, ty: cl.ty, gain: 0.8 });
    this.speak(e, pick(STAGE4_DIALOGUE[PF].sys.decoy));
    this.later(0.3, () => this.spillFrom?.(e, 1, { noCallout: true, label: '花びらと一緒に、こぼれた', log: '身代わりの分身を叩いて、経験値がこぼれた' }));
    return { dodge: true };
  },

  /** 行列の囲い：分身が、まわりの雫を拾い集める */
  bindSecond(e, b) {
    if (b?.skillId !== 'pfParade' || isFoxClone(e)) return;
    clonesPick(this, e, 2);
  },

  weights(e, actions) {
    const clone = isFoxClone(e);
    const n = clone ? 0 : clonesOfFox(this, e).length;
    for (const a of actions) {
      if (a.skillId === 'pfSig') a.weight = clone ? 0 : n < (cfg(this, PF).max ?? 4) ? a.weight * (n ? 2 : 5) : 0;   // 2026-12-02：分身がいないうちは、まず行列（×5）
      if (a.skillId === 'pfDecoy' && clone) a.weight = 0;
      if (a.skillId === 'pfGarden' && (clone || this.heroDomain?.('garden'))) a.weight = 0;
      if (a.skillId === 'pfBig' || a.skillId === 'pfUlt' || a.skillId === 'pfCenter') a.weight = clone ? 0 : a.weight;
      if (a.skillId === 'pfParade') a.weight *= 1 + 0.5 * n;
    }
  }
};

// ---------------- 千年の狐 ----------------
const OF = 'oldFox';
const TAILS = `${OF}.tails`;
const tails = (c) => 5 + Math.round(c.meter(TAILS));
const tailUp = (c, n) => addMeter(c, TAILS, n, { max: 4, label: 'しっぽ', color: '#d0a030', popupAt: 1 });

/** 化かしの宝箱を踏んだ（exploration.checkPickup から）：分身に囲まれる */
export function foxTrickTriggered(c, pk) {
  const e = c.exp.units.find((u) => u.id === pk.fox && u.hp > 0);
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 90, text: '化かされた……宝箱は、狐の葉っぱ', color: '#d0a030', size: 18, life: 1.8, wobble: 0.06 });
  c.emit('se', { id: 'foxTrick', gain: 0.9 });
  if (!e) return;
  for (const t of aroundHero(c).slice(0, 2)) spawnFoxClone(c, e, { at: t, hpMul: cfg(c, OF).hpMul, max: cfg(c, OF).max });
  c.speak(e, pick(STAGE4_DIALOGUE[OF].sys.trick));
}

export const oldFoxKit = {
  id: OF,
  ...common(OF),

  turnEnd() {
    // 狐の面（付けられ物）：分身と本体の見分けがつかない（名前も姿も同じ）
    const masked = Boolean(this.gearCount?.('foxMask'));
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.speciesId !== OF || !isFoxClone(u)) continue;
      const main = foxMain(this, u);
      u.name = masked && main ? main.name : `${main?.name ?? '千年の狐'}の分身`;
      u.decoyLook = masked ? null : 'ghost';
    }
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.hp <= 0 || e.speciesId !== OF || isFoxClone(e)) continue;
      const n = clonesPick(this, e, cfg(this, OF).reach ?? 1);
      // 分身が拾った雫は、本体への献上：数がたまると、しっぽが増える
      if (n) {
        e.ofOffer = (e.ofOffer ?? 0) + n;
        while (e.ofOffer >= (cfg(this, OF).offerPerTail ?? 3)) {
          e.ofOffer -= cfg(this, OF).offerPerTail ?? 3;
          if (tails(this) < 9) { tailUp(this, 1); this.speak(e, pick(STAGE4_DIALOGUE[OF].sys.tail)); }
        }
      }
    }
  },

  /** よけられても、分身は出る（2026-12-02） */
  skillMiss(e, pl) {
    if (pl.skillId === 'ofClone' && !isFoxClone(e)) for (let i = 0; i < 2; i++) spawnFoxClone(this, e, { hpMul: cfg(this, OF).hpMul, max: cfg(this, OF).max });
  },

  skillHit(e, pl) {
    const main = foxMain(this, e) ?? e;
    if (pl.skillId === 'ofClone' && !isFoxClone(e)) {
      for (let i = 0; i < 2; i++) spawnFoxClone(this, e, { hpMul: cfg(this, OF).hpMul, max: cfg(this, OF).max });
    }
    if (pl.skillId === 'ofSwap') {
      // 入れ替え：主人公と、本体の隣の分身の位置を入れ替える（着いた先は、本体の目の前）
      const hero = this.exp.hero;
      // 2026-12-12：本体と高さの上で触れ合える分身を先に（高台の上と下に、入れ替えない）
      const far = (u) => chebyshev(u.tx, u.ty, main.tx, main.ty) + (reachOk(this.exp.map, u.tx, u.ty, main.tx, main.ty) ? 0 : 100);
      const cl = clonesOfFox(this, main).sort((a, b) => far(a) - far(b))[0];
      if (cl && !this.bound) {
        const h = { x: hero.tx, y: hero.ty };
        hero.moveTo(cl.tx, cl.ty); hero.fromX = hero.tx; hero.fromY = hero.ty;
        cl.moveTo(h.x, h.y); cl.fromX = h.x; cl.fromY = h.y;
        hero.setDir(Math.sign(main.tx - hero.tx), Math.sign(main.ty - hero.ty));
        this.exp.refresh?.();
        const hb = this.body(hero);
        this.fx({ type: 'burst', x: hb.x, y: hb.y - 24, shapes: ['heart', 'star'], colors: ['#d0a030', '#ffffff'], count: 14, speed: [40, 120], size: [4, 7], life: 0.6, glow: true });
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: '入れ替えられた……（目の前に、本物）', color: '#d0a030', size: 17, life: 1.5 });
        this.emit('se', { id: 'foxSwap', gain: 0.9 });
      }
    }
    if (pl.skillId === 'ofTrick' && !isFoxClone(e)) {
      // 化かしの宝箱：主人公の近くの床に、偽の宝箱
      const t = this.freeTilesAround?.(this.exp.hero.tx, this.exp.hero.ty, 2, 3, true)?.[0];
      if (t) {
        (this.exp.pickups ??= []).push({ x: t.x, y: t.y, kind: 'chest', item: { tier: 'normal' }, fox: e.id });
        this.exp.refresh?.();
      }
    }
  },

  /** 分身の狐火は偽物（combatShots.shotHit の前に見る）：当たっても何も起きない */
  fakeShot(e) {
    return isFoxClone(e);
  },

  /** しっぽが多いほど、吸う */
  drainMul(e) {
    return isFoxClone(e) ? 0.6 : 1 + (cfg(this, OF).tailDrain ?? 0.06) * (tails(this) - 5);
  },

  weights(e, actions) {
    const clone = isFoxClone(e);
    const n = clone ? 0 : clonesOfFox(this, e).length;
    for (const a of actions) {
      if (a.skillId === 'ofClone') a.weight = clone ? 0 : n < (cfg(this, OF).max ?? 3) ? a.weight * (n ? 2 : 7) : 0;   // 2026-12-02：分身がいないうちは、まず分身（×7）
      if (a.skillId === 'ofSwap') a.weight = clone || !n ? 0 : a.weight * 1.5;
      if (a.skillId === 'ofTrick') a.weight = clone ? 0 : a.weight;
      if (a.skillId === 'ofBig') a.weight = clone ? 0 : tails(this) >= 9 ? a.weight * 4 : a.weight * 0.2;
      if (a.skillId === 'ofUlt' || a.skillId === 'ofCenter') a.weight = clone ? 0 : a.weight;
    }
  }
};
