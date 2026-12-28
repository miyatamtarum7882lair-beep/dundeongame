// File: src/battle/girls/stage4/bigBust.js
// 爆乳サキュバス（id は secretarySucc のまま。2026-12-03：秘書の子を作り直し。秘書の要素は消して、大きな胸だけで絞る子に）
//   乳催眠（girlMeters 'secretarySucc.hypno'。0〜100）：目の前で揺れる爆乳に、意識を吸われていく度合い。
//     近くで胸を見せられている（near マス以内）・彼女の技・谷間のハート（弾）・ぱふぱふ埋めでたまる。離れると戻る。
//     gazeAt（45）見とれ：彼女を叩こうとすると、胸に見とれて手が止まる（確率は乳催眠ぶん）／離れようとすると、足が止まる
//     fullAt（100）乳催眠・完全：ふらふらと彼女の胸へ歩いていき（引き寄せ）、見とれて動けない。そのあと keep まで戻る（予告：warnAt で知らせる）
//   おっぱい封印（scSend）：谷間に、スキルを封じられる（乳催眠が itemsAt 以上なら、アイテムも）
//   谷間の呼び声（scCall）：胸のほうへ、ふらふら引き寄せる
//   ぱふぱふ埋め（scDesk・拘束）：埋められているあいだ、乳催眠がたまる
//   のしかかり乳（scStamp）：胸で押しつぶして、こぼす（こぼれ技）
//   爆乳プレス（scBig）：乳催眠が深いほど、選びやすい
//   吸う量・HP の倍率は、つけない（2026-12-03 の指示）。強さは、手数（催眠・封印・引き寄せ・見とれ・足止め）で
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick, addMeter, heroOf } from '../common.js';

const ID = 'secretarySucc';
const HYP = `${ID}.hypno`;
const COL = '#ff4fa3';
const DEF = { near: 3, passive: 4, sway: 24, atk: 6, shot: 12, bind: 7, decay: 5, gazeAt: 45, warnAt: 80, fullAt: 100, keep: 35, pull: 3, gazeTurns: 2,
  hesitMax: 0.6, stallMax: 0.5, sealTurns: 3, itemsAt: 60, callPull: 3 };
const kcfg = (c) => ({ ...DEF, ...(webCfg(c.p, ID, c.B)?.kit?.hypno ?? {}) });
const say = (c, e, key) => { const l = STAGE4_DIALOGUE[ID]?.sys?.[key]; if (l && c.exp.units.includes(e)) c.speak(e, pick(l)); };
export const hypnoOf = (c) => c.meter(HYP);
const nearest = (c) => {
  const h = heroOf(c);
  if (!h) return null;
  return c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.speciesId === ID)
    .sort((a, b) => chebyshev(a.tx, a.ty, h.tx, h.ty) - chebyshev(b.tx, b.ty, h.tx, h.ty))[0] ?? null;
};

/** 乳催眠をためる。満ちたら「乳催眠・完全」 */
export function hypnoUp(c, e, n) {
  const C = kcfg(c);
  const before = hypnoOf(c);
  const after = addMeter(c, HYP, n, { max: C.fullAt, label: '乳催眠', color: COL, popupAt: 6 });
  if (before < C.warnAt && after >= C.warnAt && after < C.fullAt) {
    const h = heroOf(c);
    const hb = c.body(h);
    c.fx({ type: 'callout', se: ['thoughtDrift', 1], x: hb.x, y: c.head(h).y - 140, text: `乳催眠が深い……（${C.fullAt} で、胸へ歩いていってしまう）`, color: COL, size: 18, life: 2.0, wobble: 0.05 });
    say(c, e, 'hypnoWarn');
  }
  if (after >= C.fullAt && e) hypnoFull(c, e);
  return after;
}

/** 乳催眠・完全：胸のほうへ、ふらふら歩いていく。見とれて動けない */
function hypnoFull(c, e) {
  const C = kcfg(c);
  const h = heroOf(c);
  if (!h || c.defeated || c.solo) return;
  c.setMeter(HYP, C.keep);
  const eb = c.body(e);
  const hb = c.body(h);
  c.fx({ type: 'swirl', x: eb.x, y: eb.y - 30, shapes: ['heart', 'heartLine', 'swirl'], colors: [COL, '#ffffff', '#ffd6ec'], count: 34, r0: 140, r1: 10, turns: 1.6, life: 1.3, size: [6, 12], glow: true });
  c.fx({ type: 'flow', from: { x: eb.x, y: eb.y - 30 }, to: { x: hb.x, y: c.head(h).y }, shapes: ['heart', 'swirl'], colors: [COL, '#ffffff'], count: 20, size: [6, 11], life: 0.7, arc: 40, glow: true });
  c.fx({ type: 'callout', x: hb.x, y: c.head(h).y - 150, text: '乳催眠――胸のほうへ、足が勝手に……', color: COL, size: 24, life: 2.2, wobble: 0.07 });
  c.emit('se', { id: 'pafuDrain', gain: 1 });
  say(c, e, 'hypnoFull');
  if (!c.bound) c.pullHeroToward?.(e, C.pull);
  c.handleEvents(c.conditions.addStatus('gazeLocked', C.gazeTurns), e, null);
  e.bbFollow = (c.exp.turnCount ?? 0) + 1;   // 次の番は、埋める・プレス
  c.emit('log', 'girlNote', { text: `${e.name}の爆乳に意識を吸われて、ふらふらと胸のほうへ歩いていった（乳催眠）` });
}

/** おっぱい封印 */
function bustSeal(c, e) {
  const C = kcfg(c);
  const items = hypnoOf(c) >= C.itemsAt;
  c.sealHero?.({ turns: C.sealTurns, items, by: e, label: 'おっぱい封印', color: COL });
  const h = heroOf(c);
  const hb = c.body(h);
  const eb = c.body(e);
  c.fx({ type: 'flow', from: { x: eb.x, y: eb.y - 26 }, to: { x: hb.x, y: hb.y - 24 }, shapes: ['heart', 'heartLine'], colors: [COL, '#ffffff'], count: 18, size: [6, 11], life: 0.5, glow: true });
  c.fx({ type: 'glyph', delay: 0.3, x: hb.x, y: hb.y + 6, style: 'heart', r: 70, color: COL, sub: '#ffffff', life: 1.6, spin: 0.5 });
  c.fx({ type: 'callout', se: ['cleaveStash', 0.9], delay: 0.2, x: hb.x, y: c.head(h).y - 130, text: `おっぱい封印――谷間に、スキル${items ? 'もアイテムも' : 'を'}しまわれた（${C.sealTurns} ターン）`, color: COL, size: 18, life: 2.0 });
  say(c, e, 'seal');
}

export const bigBustKit = {
  id: ID,

  /** 谷間のハート（弾）が当たった */
  shotHit(e) {
    hypnoUp(this, e, kcfg(this).shot);
  },

  skillHit(e, pl) {
    const C = kcfg(this);
    const id = pl.skillId;
    if (id === 'scOvertime') hypnoUp(this, e, C.sway);   // おっぱい催眠
    else if (id === 'scSend') bustSeal(this, e);
    else if (id === 'scCall') {
      if (!this.bound) this.pullHeroToward?.(e, C.callPull);
      hypnoUp(this, e, C.atk);
      say(this, e, 'call');
    } else if (id) hypnoUp(this, e, C.atk);
  },

  /** ぱふぱふ埋め：埋められているあいだ、乳催眠がたまる */
  bindSecond(e) {
    hypnoUp(this, e, kcfg(this).bind);
  },

  /** 叩こうとした：見とれて手が止まる（乳催眠ぶん） */
  defendSelf(e) {
    const C = kcfg(this);
    const n = hypnoOf(this);
    if (n < C.gazeAt || Math.random() >= Math.min(C.hesitMax, n / 160)) return null;
    const eb = this.body(e);
    this.fx({ type: 'burst', x: eb.x, y: eb.y - 30, shapes: ['heart', 'heartLine'], colors: [COL, '#ffffff'], count: 14, speed: [40, 120], size: [5, 9], life: 0.7, glow: true });
    this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 40, text: 'ゆさっ……（揺れる胸に見とれて、手が止まった）', color: COL, size: 16, life: 1.4 });
    this.emit('se', { id: 'pafuDrain', gain: 0.6 });
    say(this, e, 'hesit');
    return { dodge: true, press: true };
  },

  /** 離れようとした：足が止まる（乳催眠ぶん） */
  heroMoveCheck(dx, dy) {
    const C = kcfg(this);
    const n = hypnoOf(this);
    const e = nearest(this);
    const h = heroOf(this);
    if (!e || !h || n < C.gazeAt || chebyshev(e.tx, e.ty, h.tx, h.ty) > C.near + 2) return null;
    if (chebyshev(e.tx, e.ty, h.tx + dx, h.ty + dy) <= chebyshev(e.tx, e.ty, h.tx, h.ty)) return null;   // 近づく・横へは、止めない
    if (Math.random() >= Math.min(C.stallMax, (n - C.gazeAt + 20) / 140)) return null;
    const hb = this.body(h);
    this.fx({ type: 'callout', x: hb.x, y: this.head(h).y - 96, text: '胸から目が離せなくて、足が止まった……', color: COL, size: 16, life: 1.4 });
    return 'wait';
  },

  turnEnd() {
    const C = kcfg(this);
    const h = heroOf(this);
    const e = nearest(this);
    if (!h) return;
    const d = e ? chebyshev(e.tx, e.ty, h.tx, h.ty) : 99;
    const sees = e && d <= C.near && (this.exp.map.isVisible?.(e.tx, e.ty) ?? true);
    if (sees && !this.solo) hypnoUp(this, e, C.passive);   // 目の前で、揺れている
    else if (d > C.near + 2 && hypnoOf(this) > 0) addMeter(this, HYP, -C.decay, { max: C.fullAt });
  },

  weights(e, actions, dist) {
    const C = kcfg(this);
    const n = hypnoOf(this);
    const follow = (e.bbFollow ?? -1) >= (this.exp.turnCount ?? 0);
    const sealed = this.heroSealed?.() > 0;
    for (const a of actions) {
      if (a.skillId === 'scOvertime') a.weight *= n < C.warnAt ? 2 : 0.6;   // 催眠を深める
      if (a.skillId === 'scSend') a.weight = sealed ? 0 : dist <= 4 ? a.weight * (n >= C.gazeAt ? 2.5 : 1) : 0;
      if (a.skillId === 'scCall') a.weight = dist >= 2 && !this.bound ? a.weight * 1.5 : 0;
      if (a.skillId === 'scDesk') a.weight *= follow ? 6 : 1 + n / 100;
      if (a.skillId === 'scBig') a.weight *= follow ? 4 : n >= C.gazeAt ? 2 : 0.3;
    }
  }
};
