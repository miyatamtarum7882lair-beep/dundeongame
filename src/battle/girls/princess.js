// File: src/battle/girls/princess.js
// おひめさま（docs/stage2/design.md 3-10。ボス）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   分身：ステージ 2 のふつうの階には、分身（HP 1/4・半透明・u.clone）として出る。本体は最後の階にだけ（u.boss）
//     分身に果てさせられると、寵愛 +1（本体の HP・吸う量 +10%。5 まで）。分身を倒すと、本体の HP が少し減って始まる
//   本体：分身を出す（HP 70%・40% でも 1 体ずつ）・分身と入れ替わる。バキュームキスは、分身の数だけ拍が増える
//   分身に果てる：分身に果てさせられた（climaxKind.js の girlTag）
//   ボス戦「姫の舞踏会」（最後の階の姫の庭園。3 段階。数値は girls.princess.ball）
//     第一幕：分身を呼ぶ。主人公が玉座の広場に来るまで、玉座から動かない／第二幕（HP 50%）：分身と同じ姿にまぎれる。本物の王冠がときどききらめく。分身を叩くと、キスされる
//     終幕（HP 20%）：バキュームキスで突進
//   数値は balance.js の girls.princess（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の HIME_DIALOGUE
import { HIME_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { sayLater, pick } from './common.js';
import { bfsDistances } from '../../dungeon/gridMath.js';
import { climbOk } from '../../dungeon/levels.js';

const ID = 'princess';
const SYS = HIME_DIALOGUE.sys;
const VACUUM = ['himeVacuum', 'himeFeast', 'himeUltCenter'];

const cfg = (c) => webCfg(c.p, 'princess', c.B) ?? c.B.girls.princess;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `hime.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
const turn = (c) => c.exp.turnCount ?? 0;
export const favorOf = (c) => c.save.currentRun.himeFavor ?? 0;
export const favorMax = (c) => cfg(c).favor.max + (flag(c, 'favorMax') ? 3 : 0);
export const clonesOf = (c) => c.exp.units.filter((u) => u.kind === 'enemy' && u.speciesId === ID && u.clone && u.hp > 0);
export const bossOf = (c) => c.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === ID && u.boss && u.hp > 0) ?? null;
const maxClones = (c) => cfg(c).clone.maxClones + (flag(c, 'three') ? 1 : 0);

/**
 * 分身にする（exploration.spawnEnemy から：ふつうの階に出たとき・本体が出したとき）。二度は掛けない
 *   field：ふつうの階の分身（本体のいない階）。HP ×field.hpMul・吸う量 ×field.power（舞踏会の分身より強い）
 */
export function makeClone(B, u, name = null, { field = false } = {}) {
  if (u.clone) return;
  const C = B.girls.princess.clone;
  u.clone = true;
  u.fieldClone = field;
  u.decoyLook = 'ghost';   // 半透明
  u.name = name ?? 'おひめさまの分身';
  u.maxHp = Math.max(1, Math.round(u.maxHp * (field ? C.field.hpMul : C.hpMul)));
  u.hp = u.maxHp;
  if (field) u.girlBoost = (u.girlBoost ?? 1) * C.field.power;
}

/** ふつうの階の分身が、分身を出せるか：まわりにほかの子がいない・間が空いた・数がまだ少ない */
export function fieldSplitReady(c, e) {
  if (!e.clone || !e.fieldClone || bossOf(c)) return false;
  const F = cfg(c).clone.field;
  if ((c.exp.turnCount ?? 0) < (e.himeSplitNext ?? 0)) return false;
  if (clonesOf(c).length >= F.maxTotal + (flag(c, 'three') ? 1 : 0)) return false;
  const rec = c.save.currentRun.himeFieldSplits;
  if (rec?.floor === c.floorKey() && rec.n >= F.perFloor) return false;   // その階で出せる回数（倒しても、きりなく出てこない）
  return !c.exp.units.some((u) => u.kind === 'enemy' && u !== e && u.hp > 0 && !(u.speciesId === ID && u.clone) && cheb(u, e) <= F.aloneDist);
}

/** 本体にする（最後の階）：寵愛の分だけ強く、倒した分身の分だけ HP が減って始まる */
export function makeBoss(B, u, run) {
  const P = B.girls.princess;
  u.boss = true;
  u.name = 'おひめさま';
  const favor = run.himeFavor ?? 0;
  const cut = Math.min(P.clone.maxCut, P.clone.killCut * (run.himeCloneKills ?? 0));
  u.maxHp = Math.max(1, Math.round(u.maxHp * P.boss.hpMul * (1 + P.favor.perFavor * favor) * (1 - cut)));
  u.hp = u.maxHp;
  u.girlBoost = 1 + P.favor.perFavor * favor;
  u.himeSplitDone = [];
}

/** 本体の強さ：寵愛と、王家の血（倒された分身） */
export function bossBoost(c) {
  const run = c.save.currentRun;
  return (1 + cfg(c).favor.perFavor * favorOf(c)) * (flag(c, 'blood') ? 1 + 0.05 * (run.himeCloneKills ?? 0) : 1);
}

function tagClone(c) {
  c.save.currentRun.girlClimaxTag = { kind: 'cloned', turn: turn(c), by: ID };
}

/** 分身を 1 体出す（隣の空いたマス） */
export function spawnClone(c, e, cap = maxClones(c)) {
  if (clonesOf(c).length >= cap) return null;
  const spot = c.exp.freeNear(e.tx, e.ty);
  if (!spot || (spot.x === e.tx && spot.y === e.ty)) return null;
  const u = c.exp.spawnEnemy(ID, spot.x, spot.y, e.level);   // spawnEnemy が分身にする（HP の割合は一度だけ）
  if (!u) return null;
  makeClone(c.B, u, null, { field: !bossOf(c) });
  u.cloneFrom = { x: e.tx, y: e.ty };   // 2026-12-17：分身は、本体から分かれ出る（battle/combatAppear.js）
  if (flag(c, 'cloneHp')) { u.maxHp = Math.round(u.maxHp * 1.5); u.hp = u.maxHp; }
  const from = c.body(e);
  c.fx({ type: 'flow', from, to: c.body(u), shapes: ['heart', 'star', 'lips'], colors: ['#ffd36b', '#ffb3c8', '#ffffff'], count: 14, size: [4, 8], life: 0.5, glow: true });
  // 「分身♡」の札は、分かれ出て着地したとき（battle/combatAppear.js の cloneSplitFx）
  c.emit('se', { id: 'idolSparkle', tx: u.tx, ty: u.ty, gain: 0.8, delay: 0.72 });   // 着地で、きらっ
  c.exp.refresh?.();
  return u;
}

// ---------- ボス戦「姫の舞踏会」 ----------

const BALL_TITLE = { 1: '第一幕　玉座の舞踏会', 2: '第二幕　仮面舞踏会', 3: '終幕　最後の口づけ' };

/** 幕を変える（演出・台詞・分身） */
export function enterAct(c, e, act) {
  const A = cfg(c).ball;
  e.himeAct = act;
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'wash', color: act === 3 ? '#ff4f9a' : '#ffd36b', alpha: 0.3, mode: 'full', life: 2.0, inSec: 0.3 });
  c.fx({ type: 'callout', delay: 0.2, x: hb.x, y: c.head(c.exp.hero).y - 140, text: BALL_TITLE[act], color: '#ffd36b', size: 30, wobble: 0.05, life: 2.4 });
  c.emit('se', { id: 'idolSparkle', gain: 1.0 });
  sayLater(c, e, 0.4, SYS[`act${act}`]);
  c.charmGlimpse(e, act === 3 ? 'mouth' : 'bust', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.2, sec: 2.0 });
  c.emit('log', 'girlNote', { text: `姫の舞踏会：${BALL_TITLE[act]}` });
  if (act === 2) {
    const cap = A.max2 + (flag(c, 'three') ? 1 : 0);
    while (clonesOf(c).length < cap && spawnClone(c, e, cap)) { /* そろえる */ }
    mask(c, e);
  }
}

/** 仮面舞踏会：本物も分身も、同じ姿・同じ名前 */
function mask(c, boss) {
  for (const u of clonesOf(c)) { u.decoyLook = null; u.name = 'おひめさま'; u.masked = true; }
  boss.masked = true;
}

/** 本物の王冠のきらめき（見分けるための手がかり） */
function sparkle(c, e) {
  const b = c.body(e);
  const hy = c.head(e).y;
  c.fx({ type: 'ring', x: b.x, y: hy - 6, r: 26, color: '#ffd36b', width: 4, alpha: 0.95, life: 0.6 });
  c.fx({ type: 'burst', x: b.x, y: hy - 8, shapes: ['star'], colors: ['#ffd36b', '#ffffff'], count: 8, speed: [30, 80], size: [3, 6], life: 0.6, glow: true });
  c.fx({ type: 'callout', x: b.x, y: hy - 30, text: 'きらっ', color: '#ffd36b', size: 14, life: 0.8 });
  c.emit('se', { id: 'idolSparkle', tx: e.tx, ty: e.ty, gain: 0.5 });   // 2026-12-11：SE（前は無音）
}

/** 終幕の突進：1 歩。自分の分身はすり抜ける（道を探すときは、いないものとして。進む先にいれば、入れ替わる） */
function rushStep(c, e) {
  const hero = c.exp.hero;
  const w = c.exp.map.w;
  const clones = new Set(clonesOf(c));
  const walk = (x, y) => {
    if (!c.exp.walk(x, y)) return false;
    const u = c.exp.unitAt(x, y);
    return !u || u === e || u === hero || clones.has(u);
  };
  const dist = c.exp.climbDistances ? c.exp.climbDistances(walk, hero.tx, hero.ty) : bfsDistances(w, c.exp.map.h, walk, hero.tx, hero.ty);   // 2026-12-12：段差は、段・梯子から
  const here = dist[e.ty * w + e.tx];
  let best = null;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = e.tx + dx;
    const y = e.ty + dy;
    if (x === hero.tx && y === hero.ty) continue;
    const d = dist[y * w + x];
    if (d < 0 || !walk(x, y)) continue;
    if (dx && dy && (!c.exp.walk(e.tx + dx, e.ty) || !c.exp.walk(e.tx, e.ty + dy))) continue;
    if (!climbOk(c.exp.map, e.tx, e.ty, x, y)) continue;   // 2026-12-12：段差をよじ登らない
    if (!best || d < best.d) best = { x, y, d };
  }
  if (!best || (here >= 0 && best.d >= here)) return false;
  const o = c.exp.unitAt(best.x, best.y);
  const x0 = e.tx;
  const y0 = e.ty;
  e.moveTo(best.x, best.y);
  if (o && clones.has(o)) o.moveTo(x0, y0);
  return true;
}

export const princessKit = {
  id: ID,

  drainMul(e, skillId) {
    let m = 1;
    if (e.clone) tagClone(this);
    if (VACUUM.includes(skillId) && flag(this, 'vacuumUp')) m *= 1.3;
    if (e.boss && flag(this, 'together')) m *= 1 + 0.1 * clonesOf(this).length;
    return m;
  },

  bindMul(e) {
    if (e.clone) tagClone(this);
    return 1;
  },

  /** 気品ある唇（ウェブ）：離さない口づけのあいだ、2 秒ごとに、まわりの分身が 1 歩ずつ近づく */
  bindSecond(e, b) {
    if (b.skillId !== 'himeEmbrace' || !flag(this, 'bosom')) return;
    b.himeSec = (b.himeSec ?? 0) + 1;
    if (b.himeSec % 2) return;
    for (const u of clonesOf(this)) if (u !== e && cheb(u, this.exp.hero) > 1) this.exp.stepTowardUnit?.(u, this.exp.hero);
  },

  /** 影武者（ウェブ）：本体を叩くと、ときどき分身と入れ替わっていて、空振りする */
  defendSelf(e) {
    if (!e.boss || !flag(this, 'ai') || this.bound) return null;
    const list = clonesOf(this);
    if (!list.length || !(Math.random() < 0.35)) return null;
    const o = list[Math.floor(Math.random() * list.length)];
    const x = e.tx;
    const y = e.ty;
    e.moveTo(o.tx, o.ty);
    o.moveTo(x, y);
    this.exp.refresh?.();
    this.fx({ type: 'callout', x: this.body(o).x, y: this.head(o).y - 34, text: '分身でしたの♡', color: '#ffd36b', size: 17, life: 1.3 });
    return { dodge: true };
  },

  /** バキュームキス：分身の数だけ拍が増える（吸い尽くし：さらに +1 ずつ）。だんだん速く */
  strikePlan(e, skillId, plan) {
    if (!VACUUM.includes(skillId)) return plan;
    const n = clonesOf(this).length;
    const add = n * (cfg(this).clone.vacuumBeatsPer + (flag(this, 'suck') ? 1 : 0)) + (e.boss && e.himeAct === 3 ? cfg(this).ball.rushBeats : 0);
    return { ...plan, beats: plan.beats + add, pattern: add > 0 ? 'steady' : 'build' };
  },

  skillHit(e, pl) {
    const { skillId } = pl;
    if (skillId === 'himeSplit') {
      const field = e.clone && e.fieldClone;
      const u = spawnClone(this, e, field ? cfg(this).clone.field.maxTotal + (flag(this, 'three') ? 1 : 0) : maxClones(this));
      if (field) {
        e.himeSplitNext = (this.exp.turnCount ?? 0) + cfg(this).clone.field.splitEvery;
        const run = this.save.currentRun;
        if (run.himeFieldSplits?.floor !== this.floorKey()) run.himeFieldSplits = { floor: this.floorKey(), n: 0 };
        if (u) run.himeFieldSplits.n += 1;
      }
      if (u) sayLater(this, e, 0.2, pick(SYS.split));
    } else if (skillId === 'himeSwap') {
      const list = clonesOf(this).filter((u) => u !== e);
      const o = list[Math.floor(Math.random() * list.length)];
      if (o) {
        const x = e.tx;
        const y = e.ty;
        e.moveTo(o.tx, o.ty);
        o.moveTo(x, y);
        this.exp.refresh?.();
        this.fx({ type: 'flow', from: this.body(o), to: this.body(e), shapes: ['heart', 'star'], colors: ['#ffd36b', '#ffffff'], count: 12, size: [4, 8], life: 0.4, glow: true });
        sayLater(this, e, 0.2, SYS.swap);
        if (flag(this, 'swap') && cheb(o, this.exp.hero) <= 1) this.later(0.6, () => { if (this.exp.units.includes(o) && !this.bound) this.useSkill(o, 'himeKiss', {}); });
      }
    } else if (VACUUM.includes(skillId)) {
      if (e.clone) tagClone(this);
      this.charmGlimpse(e, 'mouth', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.3, sec: 2.0 });   // 唇が、吸いこむように近づく
    }
    if (skillId === 'himeKiss' && flag(this, 'gloss') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') this.save.currentRun.himeFavor = Math.min(favorMax(this), favorOf(this) + 1);
  },

  /** 本体：HP が 70%・40% を切ると、分身を 1 体ずつ */
  damaged(e) {
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
    // 仮面舞踏会：分身を叩いた（はずれ）。その分身にキスされる
    if (e.clone && e.masked && e.hp > 0) {
      sayLater(this, e, 0.1, pick(SYS.miss));
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 34, text: 'はずれ♡', color: '#ffd36b', size: 18, life: 1.0 });
      this.later(0.45, () => { if (this.exp.units.includes(e) && !this.bound && cheb(e, this.exp.hero) <= 1) this.useSkill(e, 'himeKiss', {}); });
      return;
    }
    if (!e.boss) return;
    const A = cfg(this).ball;
    const act = e.himeAct ?? 1;
    if (act < 3 && e.hp <= e.maxHp * A.rushAt) enterAct(this, e, 3);
    else if (act < 2 && e.hp <= e.maxHp * A.maskAt) enterAct(this, e, 2);
  },

  killed(e) {
    if (e.clone) {
      const run = this.save.currentRun;
      run.himeCloneKills = (run.himeCloneKills ?? 0) + 1;
      const boss = bossOf(this);
      if (boss) {
        sayLater(this, boss, 0.3, SYS.cloneKilled);
        boss.girlBoost = bossBoost(this);   // 王家の血（ウェブ）
      }
      this.emit('log', 'girlNote', { text: `おひめさまの分身を倒した（本体の HP が少し減って始まる。${run.himeCloneKills} 体）` });
      return;
    }
    this.speak(e, e.boss ? SYS.ballEnd : SYS.killed);
    if (!e.boss) return;
    for (const u of clonesOf(this)) {
      const b = this.body(u);
      this.fx({ type: 'poof', x: b.x, y: b.y });
      this.exp.removeUnit(u);
    }
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'wash', color: '#ffd36b', alpha: 0.35, mode: 'full', life: 2.4, inSec: 0.2 });
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(this.exp.hero).y - 140, text: '舞踏会は、おしまい', color: '#ffd36b', size: 30, life: 2.6 });
    this.emit('se', { id: 'petalStorm', delay: 0.4, gain: 0.8 });   // 2026-12-11：SE（前は無音）
    this.emit('log', 'girlNote', { text: 'おひめさまを倒した……分身たちも、花びらになって消えた' });
    this.exp.refresh?.();
  },

  /** 分身に果てさせられた：寵愛 +1（本体が強くなる） */
  climaxStart(units) {
    const clone = (units ?? []).find((u) => u?.speciesId === ID && u.clone);
    if (!clone) return;
    const run = this.save.currentRun;
    const before = favorOf(this);
    run.himeFavor = Math.min(favorMax(this), before + 1);
    if (flag(this, 'mark')) this.gainWeakness('mouth', 1, { delay: 1.6 });
    const boss = bossOf(this);
    if (boss) boss.girlBoost = bossBoost(this);
    // 高貴な微笑み（ウェブ）：分身がもう 1 体
    if (flag(this, 'smile')) this.later(2.2, () => { if (this.exp.units.includes(clone)) spawnClone(this, clone); });
    if (run.himeFavor > before) {
      sayLater(this, clone, 1.8, pick(SYS.favor));
      this.later(1.6, () => this.charmGlimpse(boss ?? clone, 'bust', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.1, sec: 1.8 }));
      this.emit('log', 'girlNote', { text: `分身に果てた……おひめさまの寵愛 ${run.himeFavor}（本体の HP・吸う量 +${Math.round(cfg(this).favor.perFavor * 100 * run.himeFavor)}%）` });
    }
  },

  /** 影武者（ウェブのブリッジ）：隣にいる本体は、ときどき分身と入れ替わる */
  act(e) {
    if (this.bound || !e.boss) return false;
    const A = cfg(this).ball;
    const hero = this.exp.hero;
    const t = this.exp.turnCount ?? 0;
    if (!e.himeGreeted) {
      if (!this.exp.map.isVisible?.(e.tx, e.ty)) return true;   // 見つかるまで、玉座で待つ
      e.himeGreeted = true;
      e.girlBoost = bossBoost(this);   // 寵愛と、王家の血（ウェブ）
      sayLater(this, e, 0.2, SYS.boss);
      enterAct(this, e, 1);
      e.himeNext = t + 1;
      return true;
    }
    const act = e.himeAct ?? 1;
    const d = cheb(e, hero);
    if (act === 1) {
      // 第一幕：分身を呼ぶ。主人公が玉座の広場（descendDist マス以内）に来るまでは、玉座から動かない。来たら、降りて戦う
      const cap = A.max1 + (flag(this, 'three') ? 1 : 0);
      if (t >= (e.himeNext ?? 0) && clonesOf(this).length < cap) {
        e.himeNext = t + A.summonEvery;
        if (spawnClone(this, e, cap)) { sayLater(this, e, 0.2, pick(SYS.split)); return true; }
      }
      return d > A.descendDist;
    }
    if (act === 2) {
      // 第二幕：本物の王冠がときどききらめく。ときどき分身と入れ替わる
      if (t % A.hintEvery === 0) sparkle(this, e);
      for (const u of clonesOf(this)) if (!u.masked) { u.decoyLook = null; u.name = 'おひめさま'; u.masked = true; }   // あとから来た分身も、同じ姿に
      if (t % A.swapEvery === 0 && clonesOf(this).length) {
        const list = clonesOf(this);
        const o = list[Math.floor(Math.random() * list.length)];
        const x = e.tx;
        const y = e.ty;
        e.moveTo(o.tx, o.ty);
        o.moveTo(x, y);
        this.exp.refresh?.();
        sayLater(this, e, 0.1, SYS.swap);
        return true;
      }
      return false;
    }
    // 終幕：突進して、バキュームキス
    if (d > 1) {
      for (let i = 0; i < A.rushSteps && cheb(e, hero) > 1; i++) if (!rushStep(this, e)) break;
      this.exp.refresh?.();
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 30, text: 'ちゅ〜っ♡', color: '#ff4f9a', size: 16, life: 0.8 });
      return true;
    }
    if (t >= (e.himeVacuumAt ?? 0)) {
      e.himeVacuumAt = t + A.vacuumEvery;
      this.useSkill(e, 'himeVacuum', {});
      return true;
    }
    return false;
  },

  weights(e, actions, dist) {
    const n = clonesOf(this).length;
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (a.skillId === 'himeFeast') a.weight = e.boss && n >= (flag(this, 'feast') ? 1 : 2) && dist <= 1 ? a.weight * 6 : 0;
      // 分身を出すのは本体と、ふつうの階でまわりにほかの子がいない分身（fieldSplitReady）
      if (a.skillId === 'himeSplit') a.weight = e.boss && n < maxClones(this) ? a.weight * 1.8 : fieldSplitReady(this, e) ? a.weight * cfg(this).clone.field.splitWeight : 0;
      if (a.skillId === 'himeSwap') a.weight = e.boss && n ? a.weight : 0;
      if (a.skillId === 'himeVacuum') a.weight *= dist <= 1 ? 1.6 : 0;
      if (a.skillId === 'himeUltCenter') a.weight *= e.boss ? 1.6 : 0;
      if (e.clone && a.skillId === 'himeAsk') a.weight = 0;
    }
  }
};
