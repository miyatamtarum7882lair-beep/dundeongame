// File: src/battle/combatIndirect.js
// Combat のメソッド群：直接は攻めない技（分身・入れ替わり・領域・結界・仕掛け・呼び寄せ・構え・祝福。2026-12-29。表は data/indirectSkills.js・説明は docs/skill-kinds.md）
//   ・流れ：構え（前ぶれ）→ 山（その子のしくみ＝ skillHit。分身が出る・領域が開く・罠が落ちる）→ 何が変わったかを、演出で結ぶ → 終わり
//   ・攻めの流れ（enemy/useSkill.js・enemy/stageHits.js）は通らない：チャームポイントの絵・部位の光・フラッシュバック・よける・溜め・焦らし・我慢と経験値の減りは、どれも無い
//   ・山の前と後で、場を見くらべる（indirectSnap）。出た分身・動いた子・置かれた物・呼ばれた子へ、その子から光を結ぶので、しくみを足しても、演出のほうは直さなくてよい
//   画面は揺らさない・点滅させない。光は、床と、体のまわりだけ（体は覆わない）
import { INDIRECT, INDIRECT_TIMING, indirectTypeOf } from '../data/indirectSkills.js';
import { GIRL_ESCALATION } from '../data/girlEscalation.js';
import { skillKindOf } from '../data/skillKinds.js';
import { speechFor } from '../data/enemyDialogue.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { nowSec } from '../core/util.js';
import { recordSkillSeen } from './learning.js';
import { recordEvoProgress } from './skillEvolution.js';
import { escSkillNums } from './combatEscalation.js';
import { PALE, WHITE, seen, pillar, thread, ripples } from './indirectFx.js';

// 作り替え（data/girlEscalation.js の rework）のうち、直接は攻めない技でも起きるもの。経験値を吸う・こぼす・約束（破ると減る）などは、起こさない
const CALM_REWORK = new Set(['terrain', 'stat', 'status', 'call', 'buff', 'seal', 'mark']);

/** 当たりの無い段取り：山が 1 回だけ */
const calmStage = (T) => ({
  name: null, banner: null, flashSec: 0, durationSec: T.sec, hits: { count: 1, startSec: T.peak, endSec: T.peak }, hitAt: [T.peak],
  perHit: { hp: 0, mp: 0, exp: 0 }, hitNumbers: false, fx: [], se: []
});

// ---- 前ぶれ（構えてから、山まで）----
const BEFORE = {
  /** 分身：まわりの霧が、体へ集まってくる → 体が、ゆらっとぶれる */
  clone(c, e, T, col) {
    const f = c.upAt(e, 0), m = c.upAt(e, 46);
    c.fx({ type: 'cloud', from: m, to: m, colors: [col, PALE, WHITE], count: 11, r: [14, 44], life: T.peak + 0.5, spread: 52, lift: 10, alpha: 0.4 });
    c.fx({ type: 'swirl', x: m.x, y: m.y + 12, shapes: ['heart', 'dot', 'heartLine'], colors: [col, PALE, WHITE], count: 20, r0: 130, r1: 8, turns: 1.2, life: T.peak, size: [3, 7], glow: true });
    for (let i = 0; i < 3; i++) c.fx({ type: 'ring', delay: 0.16 * i, x: f.x, y: f.y, r: 104 - 12 * i, r1: 20, shrink: true, squash: 0.45, color: i % 2 ? PALE : col, width: 4, alpha: 0.75, life: T.peak * 0.8 });
    e.cloneShimmer = { at: nowSec() + (c.leadSec ?? 0) + T.peak * 0.4, dur: T.peak * 0.6 + 0.5 };
    c.emit('se', { id: 'cloneSplit', tx: e.tx, ty: e.ty, gain: 0.95, delay: T.peak * 0.45 });
  },
  /** 入れ替わり：足もとの輪が、くるりと回ってすぼまる */
  swap(c, e, T, col) {
    const f = c.upAt(e, 0), m = c.upAt(e, 46);
    c.fx({ type: 'glyph', x: f.x, y: f.y, r: 54, color: col, sub: WHITE, style: 'star', spin: 5, life: T.peak + 0.35 });
    for (let i = 0; i < 2; i++) c.fx({ type: 'ring', delay: 0.14 * i, x: f.x, y: f.y, r: 86, r1: 16, shrink: true, squash: 0.45, color: i ? PALE : col, width: 4, alpha: 0.8, life: T.peak * 0.8 });
    c.fx({ type: 'swirl', x: m.x, y: m.y + 16, shapes: ['star', 'dot'], colors: [col, WHITE], count: 12, r0: 70, r1: 14, turns: 1.6, life: T.peak, size: [3, 6], glow: true });
    c.emit('se', { id: 'swapSpin', tx: e.tx, ty: e.ty, gain: 0.8 });
  },
  /** 領域：足もとの紋から、床へ輪が広がる。画面のふちが、その子の色に、うっすら染まる */
  domain(c, e, T, col, pl) {
    const f = c.upAt(e, 0), m = c.upAt(e, 46), big = Boolean(pl.def.ultimate);
    c.fx({ type: 'glyph', x: f.x, y: f.y, r: big ? 110 : 76, color: col, sub: WHITE, style: 'heart', spin: 1.6, life: T.sec });
    ripples(c, f, col, { n: big ? 5 : 4, r: 40, step: 38, gap: T.peak / (big ? 5 : 4), life: 0.8, width: 5 });
    c.fx({ type: 'swirl', x: m.x, y: m.y + 20, shapes: ['petal', 'heart', 'dot'], colors: [col, PALE, WHITE], count: big ? 26 : 16, r0: 14, r1: big ? 120 : 84, turns: 1, life: T.peak + 0.2, size: [4, 8], glow: true });
    c.fx({ type: 'wash', color: col, alpha: big ? 0.24 : 0.15, mode: 'edge', life: T.sec, inSec: T.peak * 0.8 });
    c.emit('se', { id: 'domainSwell', tx: e.tx, ty: e.ty, gain: big ? 1.1 : 0.9, params: { big: big ? 1 : 0 } });
  },
  /** 結界：光の線が、床を走って、主人公のまわりへ回りこむ */
  barrier(c, e, T, col) {
    const f = c.upAt(e, 0), hero = c.exp.hero, h = c.upAt(hero, 0);
    c.fx({ type: 'shaft', from: f, to: h, color: col, width: 16, alpha: 0.9, fade: 'none', life: T.peak + 0.2 });
    c.fx({ type: 'flow', from: f, to: h, shapes: ['dot', 'heartLine'], colors: [col, WHITE], count: 16, size: [3, 6], life: T.peak * 0.7, spanSec: T.peak * 0.3, arc: 0, glow: true });
    c.fx({ type: 'ring', delay: T.peak * 0.5, x: h.x, y: h.y, r: 120, r1: 40, shrink: true, squash: 0.5, color: col, width: 4, alpha: 0.7, life: T.peak * 0.5 });
  },
  /** 仕掛け：手もとに、光の粒が集まって、形になる */
  place(c, e, T, col) {
    const hand = c.upAt(e, 58);
    const f = c.upAt(e, 0);
    c.fx({ type: 'glyph', x: f.x, y: f.y, r: 50, color: col, sub: WHITE, style: 'star', spin: 1.4, life: T.peak + 0.5 });
    c.fx({ type: 'swirl', x: hand.x, y: hand.y, shapes: ['dot', 'star', 'heart'], colors: [col, WHITE, PALE], count: 22, r0: 92, r1: 5, turns: 1.1, life: T.peak, size: [4, 8], glow: true });
    for (let i = 0; i < 2; i++) c.fx({ type: 'ring', delay: 0.18 * i, x: hand.x, y: hand.y, r: 60, r1: 10, shrink: true, color: i ? PALE : col, width: 3, alpha: 0.7, life: T.peak * 0.7 });
    c.fx({ type: 'ring', delay: T.peak * 0.4, x: hand.x, y: hand.y, r: 20, color: '#fff4e0', fill: true, alpha: 0.7, life: T.peak * 0.7, glow: true });
    c.emit('se', { id: 'placeGather', tx: e.tx, ty: e.ty, gain: 0.7 });
  },
  /** 呼び寄せ：口もとに、息をためる（声の輪は、山で） */
  call(c, e, T, col) {
    const m = { x: c.head(e).x, y: c.head(e).y + 16 };
    for (let i = 0; i < 2; i++) c.fx({ type: 'ring', delay: 0.12 * i, x: m.x, y: m.y, r: 48, r1: 8, shrink: true, color: i ? PALE : col, width: 3, alpha: 0.7, life: T.peak * 0.75 });
  },
  /** 構え：足もとから、光がゆっくり立ちのぼって、体をつつむ */
  stance(c, e, T, col) {
    const f = c.upAt(e, 0), m = c.upAt(e, 40);
    c.fx({ type: 'glyph', x: f.x, y: f.y, r: 58, color: col, sub: WHITE, style: 'ribbon', spin: 0.9, life: T.sec + 0.4 });
    c.fx({ type: 'shaft', from: f, up: 150, color: col, width: 96, alpha: 0.85, life: T.sec + 0.3 });
    for (let i = 0; i < 3; i++) c.fx({ type: 'burst', delay: 0.14 * i, x: f.x, y: f.y, shapes: ['dot', 'heart'], colors: [col, WHITE], count: 10, speed: [20, 70], size: [3, 6], life: T.sec, gravity: -130, glow: true });
    c.fx({ type: 'ring', delay: T.peak, x: m.x, y: m.y, r: 62, squash: 1.25, color: col, width: 4, alpha: 0.7, life: 0.7 });
    c.emit('se', { id: 'stanceHush', tx: e.tx, ty: e.ty, gain: 0.8 });
  },
  /** 祝福：頭の上から、やわらかい光がふりそそぐ */
  bless(c, e, T, col) {
    const f = c.upAt(e, 0), top = c.upAt(e, 210), h = c.upAt(e, 70);
    c.fx({ type: 'shaft', from: f, up: 210, color: col, width: 110, alpha: 1, life: T.sec + 0.2 });
    c.fx({ type: 'shaft', delay: 0.1, from: f, up: 230, color: '#fff4d0', width: 54, alpha: 0.9, life: T.sec });
    c.fx({ type: 'flow', from: top, to: h, shapes: ['star', 'dot', 'petal'], colors: [col, WHITE, '#fff4d0'], count: 30, size: [4, 8], life: T.peak, spanSec: T.peak * 0.6, arc: 0, spread: 34, glow: true });
    c.fx({ type: 'glyph', x: f.x, y: f.y, r: 62, color: col, sub: WHITE, style: 'heart', spin: 0.6, life: T.sec });
    c.emit('se', { id: 'blessFall', tx: e.tx, ty: e.ty, gain: 0.85 });
  }
};

// ---- 山のあと：しくみで変わったものへ、光を結ぶ（d：indirectDiff の答え）----
const AFTER = {
  /** 分身：本体から分身へ、光の糸。そろったところで、本体も分身も、同じ輪をひらく（みんなで 1 人、に見える） */
  clone(c, e, d, col) {
    const all = [e, ...c.exp.units.filter((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && (u.foxCloneOf === e.id || u.decoyOf === e.id || (u.clone && u.speciesId === e.speciesId)))].filter((u) => seen(c, u));
    const from = c.upAt(e, 40);
    d.born.forEach((u, i) => { if (!seen(c, u)) return; thread(c, from, c.upAt(u, 40), col, 0.1 + 0.07 * i, 0.8); if (i < 6) pillar(c, u.tx, u.ty, col, 0.45 + 0.07 * i, 0.8); });
    for (const u of all.slice(0, 7)) {
      const f = c.upAt(u, 0);
      c.fx({ type: 'ring', delay: 0.95, x: f.x, y: f.y, r: 62, squash: 0.45, color: col, width: 5, alpha: 0.85, life: 0.6 });
      c.fx({ type: 'burst', delay: 0.95, x: f.x, y: f.y - 24, shapes: ['heart'], colors: [col, PALE], count: 6, speed: [20, 60], size: [3, 6], life: 0.7, gravity: -60, glow: true });
    }
    if (all.length > 1) c.emit('se', { id: 'cloneChorus', tx: e.tx, ty: e.ty, gain: 0.8, delay: 0.95 });
  },
  /** 入れ替わり：動いた子・主人公の、前のマスと、いまのマスに、光の柱 */
  swap(c, e, d, col) {
    for (const m of d.moved.slice(0, 4)) {
      if (c.exp.map?.isVisible?.(m.x, m.y) === false && !seen(c, m.u)) continue;
      pillar(c, m.x, m.y, m.u === c.exp.hero ? '#ffe08a' : col, 0, 0.55);
      pillar(c, m.u.tx, m.u.ty, m.u === c.exp.hero ? '#ffe08a' : col, 0.12, 0.7);
      c.fx({ type: 'flow', from: c.spot(m.x, m.y, 50), to: c.upAt(m.u, 50), shapes: ['heart', 'star', 'dot'], colors: [col, WHITE], count: 12, size: [3, 7], life: 0.45, spanSec: 0.2, arc: 40, glow: true });
    }
  },
  /** 領域・結界：開くところは、置く側（combatDomain.domainPlace・combatGimmick.placeBarrier）が見せる。ここでは、その子から、開いた所へ光を送る */
  domain(c, e, d, col) {
    for (const t of d.domains) if (t.cx !== e.tx || t.cy !== e.ty) thread(c, c.upAt(e, 40), c.spot(t.cx, t.cy), t.color ?? col, 0, 0.7);
  },
  barrier(c, e, d, col) {
    if (d.walls.length) c.fx({ type: 'ring', x: c.upAt(e, 0).x, y: c.upAt(e, 0).y, r: 60, squash: 0.45, color: col, width: 4, alpha: 0.7, life: 0.6 });
  },
  /** 仕掛け：手もとから、弧を描いて飛び、床へ落ちる（隠れた罠は、どのへんかだけ） */
  place(c, e, d, col) {
    const hand = c.upAt(e, 58);
    d.spots.slice(0, 9).forEach((t, i) => {
      if (c.exp.map?.isVisible?.(t.x, t.y) === false) return;
      const p = c.spot(t.x, t.y), at = 0.07 * i;
      c.fx({ type: 'flow', delay: at, from: hand, to: p, shapes: ['heart', 'star', 'dot'], colors: [t.color ?? col, WHITE], count: d.spots.length > 4 ? 8 : 14, size: [4, 9], life: 0.42, spanSec: 0.12, arc: 78, glow: true });
      pillar(c, t.x, t.y, t.color ?? col, at + 0.42, 0.7, { up: 70, width: 40 });
      if (i < 3) c.emit('se', { id: 'placeDrop', tx: t.x, ty: t.y, gain: 0.8 - 0.15 * i, delay: at + 0.4 });
    });
  },
  /** 呼び寄せ：声の輪と返事（combatAppear.callOutFx）。呼ばれた子へ光の糸・主人公を呼びつける子は、印のマスから手招きの線 */
  call(c, e, d, col) {
    const hero = c.exp.hero;
    const list = d.called.sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty)).slice(0, 4);
    if (d.warp) {
      const p = c.spot(d.warp.x, d.warp.y), h = c.upAt(hero, 0);
      pillar(c, d.warp.x, d.warp.y, col, 0, 1.0);
      thread(c, h, p, col, 0.15, 1.3);
      c.callOutFx?.(e, [], { word: null, reply: false });
    } else c.callOutFx?.(e, list, {});
    const m = { x: c.head(e).x, y: c.head(e).y + 16 };
    ripples(c, c.upAt(e, 0), col, { n: 5, r: 60, step: 74, gap: 0.12, life: 0.75, width: 6 });
    list.forEach((u, i) => { if (seen(c, u)) thread(c, m, c.upAt(u, 46), col, 0.35 + 0.12 * i, 0.8); });
  },
  stance(c, e, d, col) { ripples(c, c.upAt(e, 0), col, { n: 2, r: 60, step: 24, life: 0.8 }); },
  /** 祝福：光を受けた子それぞれへ、光の粒が渡る */
  bless(c, e, d, col) {
    const from = c.upAt(e, 60);
    ripples(c, c.upAt(e, 0), col, { n: 3, r: 50, step: 44 });
    for (const [i, h] of d.healed.slice(0, 6).entries()) {
      if (!seen(c, h.u)) continue;
      const p = c.upAt(h.u, 46), f = c.upAt(h.u, 0);
      if (h.u !== e) thread(c, from, p, col, 0.08 * i, 0.7);
      c.fx({ type: 'burst', delay: 0.35 + 0.08 * i, x: f.x, y: f.y, shapes: ['star', 'heart'], colors: [col, WHITE], count: 9, speed: [16, 50], size: [3, 6], life: 0.9, gravity: -130, glow: true });
      if (h.n > 0) c.fx({ type: 'damage', delay: 0.4 + 0.08 * i, x: p.x, y: c.head(h.u).y, text: `+${h.n}`, style: 'heal' });
    }
  }
};

export const indirectMethods = {
  /** 行動の重み（enemy/decide.js）：使ったばかりの、直接は攻めない技は、しばらく選ばない（当たりが無いので、続けて使うと、何もしていないように見える） */
  indirectWeights(e, actions) {
    const cd = this.B.indirect?.cooldown;
    if (!cd || !e.indirectAt) return;
    const now = this.exp.turnCount ?? 0;
    for (const a of actions) {
      const type = indirectTypeOf(a.skillId);
      if (type && now - (e.indirectAt[a.skillId] ?? -Infinity) < (cd[type] ?? 0)) a.weight = 0;
    }
  },

  /** 直接は攻めない技を使う（enemy/useSkill.js の useSkillNow から。溜め・よける・焦らし・会心・チャームポイントは通らない） */
  indirectCast(e, skillId, def, ctx = null) {
    const type = indirectTypeOf(skillId);
    const T = INDIRECT_TIMING[type];
    if (!T) return false;
    e.telegraph = null;
    recordSkillSeen(this.p, e.speciesId, skillId);
    const flags = this.skillFlags(e, skillId, ctx);
    if (this.girlHook?.('skillGate', e, skillId, flags) === false) return false;
    const hero = this.exp.hero;
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    if (this.edgeHold?.owner === e.id) this.edgeHold = null;
    this.director.start({
      stage: calmStage(T),
      lead: this.leadSec ?? 0,
      payload: {
        e, skillId, def, nums: escSkillNums(this.B, skillId) ?? {}, attr: def.attr ?? this.attrOf(e.speciesId), ctx: ctx ?? {}, mpMul: 0, powerMul: 1, flags,
        indirect: type, noCharm: true, strike: null, blocked: false, edge: false, webMul: 1, choiceDrainMul: 1, lureStyle: null,
        skillName: this.skillLabel(skillId, e), total: { hp: 0, mp: 0, exp: 0 }, mpEmptyLogged: false
      }
    });
    (e.indirectAt ??= {})[skillId] = this.exp.turnCount ?? 0;   // 続けて使わない（indirectWeights）
    this.actedThisTurn = true;
    return true;
  },

  /** 始まり：姿・種類の札・技の名前・台詞・前ぶれ */
  indirectStart(perf) {
    const pl = perf.payload;
    const { e, skillId, def, attr, indirect: type } = pl;
    const T = INDIRECT_TIMING[type];
    const col = this.theme(e).main;
    this.emit('anim', { unit: e, tag: def.motion ?? 'skill_sexyPose', alt: def.motionAlt });
    this.skillKindFx?.(e, skillId);
    // 帯：部位の印も、一枚絵のカットインも出さない（その場で起きることを、見せる）
    if (def.ultimate) this.stage?.note?.('ultimate');
    this.emit('skillName', { key: skillId, title: pl.skillName, sub: e.name, attr: null, color: skillKindOf(skillId).color, holdSec: Math.max(this.B.stage.banner.holdMinSec, T.sec + 0.2) });
    if (!pl.ctx?.choiceResolved) {
      const known = (this.p.codex?.entries?.[e.speciesId]?.defeats ?? 0) > 0 || (this.save.currentRun?.temptMemory?.[e.speciesId]?.accept ?? 0) > 0;
      const line = speechFor(e.speciesId, attr, skillId, { known });
      if (line) this.skillSay(e, line, T.sec + 0.8);
    }
    if (seen(this, e)) BEFORE[type]?.(this, e, T, col, pl);
  },

  /** 山：しくみが起きる（その子の skillHit）。前と後を見くらべて、変わったものへ光を結ぶ */
  indirectPeak(perf) {
    const pl = perf.payload;
    const { e, skillId, def, indirect: type } = pl;
    if (this.defeated || !this.exp.units.includes(e) || !(e.hp > 0)) return;
    pl.castHit = true;
    const before = this.indirectSnap();
    this.calmCast = true;   // しくみの側の、同じことを言う文を減らす（結界の「囲まれた」。combatGimmick.placeBarrier）
    try { this.girlHook('skillHit', e, pl); } finally { this.calmCast = false; }
    this.webOnHit(e, pl);   // スキルウェブ：「◯◯が当たると、一時状態」（data/girlWebs*.js の onHit）
    if (def.status && Math.random() < (def.status.chance ?? 1)) this.handleEvents(this.conditions.addStatus(def.status.id, def.status.turns), e, skillId);
    const r = GIRL_ESCALATION[e.speciesId]?.rework?.[skillId];   // 作り替えた技のしくみ（地形・雪辱ポイント など）。経験値を吸うものは、ここでは起こさない
    if (r && CALM_REWORK.has(r.kind) && this.B.escalation) this.escApply?.(e, [{ ...r, calm: true }], null);
    const d = this.indirectDiff(before, e);
    AFTER[type]?.(this, e, d, this.theme(e).main);
    if (type === 'swap') this.indirectMotion(d.moved);
    const note = INDIRECT[skillId]?.note;
    if (note && seen(this, e)) this.fx({ type: 'callout', delay: 0.25, x: this.body(e).x, y: this.head(e).y - 44, text: note, color: this.theme(e).main, size: 18, life: 1.6, wobble: 0.03 });
    this.emit('log', 'indirectCast', { name: e.name, skill: pl.skillName, kind: skillKindOf(skillId).label });
    this.exp.refresh?.();
    this.emit('persist');
  },

  /** 終わり：技の育ち（使った回数）・同行者が見ている */
  indirectEnd(perf, cancelled) {
    const pl = perf.payload;
    if (cancelled || !pl.castHit) return;
    const { e, skillId, def, nums } = pl;
    if (def.ultimate) e.ultimateCdTurn = this.exp.turnCount + this.B.ultimate.cooldownTurns;   // 最上位技の間隔（攻めの最上位技のような、余韻のデバフと拘束は無い）
    this.handleEvents(recordEvoProgress(this.p, e.speciesId, skillId, def, 'repeated_use'), e, skillId);
    this.witness(nums.allyCharm ?? this.B.ally.charmOnDrain);
    this.emit('persist');
  },

  /** 入れ替わりで動いた体：もう動きの付いた子（すり抜け・同じ光に包まれた分身）のほかは、駆けていく・引かれていくところを見せる（しくみの上では、もう着いている） */
  indirectMotion(moved) {
    if (!this.staged?.()) return;
    for (const { u, x, y } of moved) {
      if (u.glide || u.warpFx || u.appearFx) continue;
      if (u !== this.exp.hero) { this.enemyRush?.(u, x, y, 'run'); continue; }
      u.fromX = u.tx; u.fromY = u.ty;
      u.glide = { fx: x, fy: y, at: nowSec(), dur: 0.38, ease: 'out' };
      this.exp.turnLockSec = Math.max(this.exp.turnLockSec ?? 0, 0.4);
    }
  },

  /** 場のようす（だれがどこに・置いてある物）。indirectDiff で、山の前と後をくらべる */
  indirectSnap() {
    const ex = this.exp;
    return {
      units: new Map([...ex.units, ex.hero].map((u) => [u, { x: u.tx, y: u.ty, hp: u.hp ?? 0, lured: Boolean(u.lured) }])),
      warp: this.save.currentRun.warp ?? null,
      things: new Set([...(ex.hazards ?? []), ...(ex.pickups ?? []), ...(ex.floorTraps ?? []), ...(ex.terrain ?? []), ...(ex.barriers ?? []), ...(ex.spills ?? [])]),
      drops: (this.spills?.() ?? []).slice()
    };
  },

  indirectDiff(a, e) {
    const ex = this.exp, hero = ex.hero;
    const fresh = (list) => (list ?? []).filter((x) => !a.things.has(x));
    const born = ex.units.filter((u) => !a.units.has(u));
    const moved = [...ex.units, hero].filter((u) => { const p = a.units.get(u); return p && (p.x !== u.tx || p.y !== u.ty); }).map((u) => ({ u, x: a.units.get(u).x, y: a.units.get(u).y }));
    const healed = ex.units.filter((u) => (a.units.get(u)?.hp ?? Infinity) < u.hp).map((u) => ({ u, n: Math.round(u.hp - a.units.get(u).hp) }));
    const near = (r) => ex.units.filter((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && u.lured && !u.decoyOf && !u.foxCloneOf && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= r);
    const newly = near(99).filter((u) => a.units.has(u) && !a.units.get(u).lured);
    const run = this.save.currentRun;
    const terrain = fresh(ex.terrain);
    const now = this.spills?.() ?? [];
    return {
      born, moved, healed,
      called: newly.length ? newly : near(8),
      warp: run.warp && run.warp !== a.warp ? run.warp : null,
      domains: terrain.filter((t) => t.kind === 'domain'),
      walls: fresh(ex.barriers),
      // 床に増えた物（罠・宝箱・ごほうび・濡れた床）と、集められて消えた雫のあった所
      spots: [...fresh(ex.hazards), ...fresh(ex.pickups), ...fresh(ex.floorTraps), ...terrain.filter((t) => !t.cloud)].filter((t) => Number.isFinite(t.x) && Number.isFinite(t.y)).map((t) => ({ x: t.x, y: t.y, color: t.color ?? null })),
      taken: a.drops.filter((s) => !now.includes(s)).map((s) => ({ x: s.x, y: s.y }))
    };
  }
};

