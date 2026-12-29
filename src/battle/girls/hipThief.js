// File: src/battle/girls/hipThief.js
// お尻シーフ（docs/stage2/design.md 3-7）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   おいでおいで：お尻を見せながら下がる（追わせる）。入れ替え：隣の主人公と場所を入れ替え、主人公を奥（壁ぎわ）へ
//   壁ぎわ（まわり 8 マスの通れるマスが 5 以下）では吸う量 ×1.5。行き止まり（2 以下）で「壁ぎわお尻ばさみ」
//   追いつめられて果てる：壁ぎわで彼女に果てさせられた（climaxKind.js の girlTag）
//   イベント「お尻を追いかけて」（1 階に 1 回）：見つかると、お尻を見せて行き止まりへ逃げる。追いつめて隣に立つと「許して～♡」。
//     断らない・黙っていると、イベント限定技「おしりでハメハメ」（入れ替えて、お尻で搾り取る。3 回つづけて果てさせる）。専用の永続デバフ「お尻にハメられ癖」・ウェブが大きく進む。
//     断ると、すねて消える。どちらでも、イベントのあと彼女は消える
//   数値は balance.js の girls.hipThief（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の HTH_DIALOGUE
import { HTH_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT, STAGE2_ALLY_SKILL } from '../../data/stage2Girls.js';
import { sayLater, pick } from './common.js';
import { escalation, escalationCap, escalateFx, evAssist, evAssistLast, cheb } from './girlEvent.js';
import { bfsDistances } from '../../dungeon/gridMath.js';
import { climbOk, reachOk } from '../../dungeon/levels.js';
import { enemyLevelUp } from '../enemyStats.js';
import { enemyLevelDrainMul as lvMul } from '../drainLevel.js';
import { afterLine } from '../../data/aftermathLines.js';

const ID = 'hipThief';
const SYS = HTH_DIALOGUE.sys;
const WALL = ['hthWall', 'hthUltPress'];

const cfg = (c) => webCfg(c.p, 'hipThief', c.B) ?? c.B.girls.hipThief;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `hth.${id}`, c.B);
const turn = (c) => c.exp.turnCount ?? 0;

/** (x, y) のまわり 8 マスで、通れるマスの数 */
export function openAround(c, x, y) {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && c.exp.map.isWalkable(x + dx, y + dy)) n += 1;
  return n;
}
export const heroOpen = (c) => openAround(c, c.exp.hero.tx, c.exp.hero.ty);
export const atWall = (c) => heroOpen(c) <= cfg(c).wall.wallAt;
export const deadEnd = (c) => heroOpen(c) <= cfg(c).wall.deadAt;

function tag(c) {
  if (atWall(c)) c.save.currentRun.girlClimaxTag = { kind: 'cornered', turn: turn(c), by: ID };
}

/** 入れ替え：隣の主人公と、場所を入れ替える */
export function swapWithHero(c, e, { show = false } = {}) {
  const hero = c.exp.hero;
  if (cheb(e, hero) !== 1 || c.bound) return false;
  if (!reachOk(c.exp.map, e.tx, e.ty, hero.tx, hero.ty)) return false;   // 2026-12-12：高台の上と下では、入れ替えない（体が届かない）
  const hx = hero.tx;
  const hy = hero.ty;
  const from = c.body(e);
  hero.moveTo(e.tx, e.ty);
  e.moveTo(hx, hy);
  hero.setDir?.(Math.sign(e.tx - hero.tx), Math.sign(e.ty - hero.ty));
  c.exp.refresh?.();
  c.fx({ type: 'flow', from, to: c.body(e), shapes: ['heart', 'star'], colors: ['#ff9933', '#ffffff'], count: 12, size: [4, 8], life: 0.4, glow: true });
  if (show) c.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.0, sec: 1.2 });   // 2026-12-29：入れ替えだけの技では、絵を出さない（攻めの始まりのときだけ）
  const hb = c.body(hero);
  c.fx({ type: 'callout', delay: 0.2, x: hb.x, y: c.head(hero).y - 60, text: atWall(c) ? '入れ替えられて、壁ぎわに……' : '場所を、入れ替えられた', color: '#ff9933', size: 18, life: 1.6 });
  c.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 0.7 });
  sayLater(c, e, 0.2, pick(SYS.swap));
  if (flag(c, 'swap')) c.handleEvents(c.conditions.addStatus('offBalance', 1), e, null);
  if (flag(c, 'trick')) c.replantFloorTraps?.(1);   // 盗賊の手口（ウェブ）
  e.hthSwapReady = turn(c) + cfg(c).swapCooldown;
  e.hthSwapAt = turn(c);   // 入れ替えたあとの壁ぎわの技に、一枚絵と台詞（2026-12-05。data/drainScenes.js）
  return true;
}

/** 弾むお尻：主人公を、彼女から 1 マス押し返す（通れて、空いていれば） */
export function bounceHero(c, e) {
  const h = c.exp.hero;
  const nx = h.tx + Math.sign(h.tx - e.tx);
  const ny = h.ty + Math.sign(h.ty - e.ty);
  if (!c.exp.map.isWalkable(nx, ny) || c.exp.unitAt(nx, ny)) return false;
  if (!climbOk(c.exp.map, h.tx, h.ty, nx, ny)) return false;   // 2026-12-12：段差の上へは、押し上げない（下へは落ちる）
  h.moveTo(nx, ny);
  c.exp.refresh?.();
  c.fx({ type: 'callout', se: ['pafuBounce', 1], x: c.body(h).x, y: c.head(h).y - 50, text: 'ぽよんっ', color: '#ff9933', size: 18, life: 1.0 });
  return true;
}

// ---------- イベント「お尻を追いかけて」 ----------

/** その階で、まだイベントを起こしていないか */
const eventFree = (c) => c.save.currentRun.hthEventFloor !== c.floorKey();

/** 逃げ先：主人公からいちばん遠くない、歩いて行ける行き止まり（主人公より自分が近い所） */
function eventTarget(c, e) {
  const ends = c.exp.map?.deadEnds ?? [];
  if (!ends.length) return null;
  const hero = c.exp.hero;
  const w = c.exp.map.w;
  const mine = bfsDistances(w, c.exp.map.h, c.exp.walk, e.tx, e.ty);
  const his = bfsDistances(w, c.exp.map.h, c.exp.walk, hero.tx, hero.ty);
  let best = null;
  for (const d of ends) {
    const a = mine[d.y * w + d.x];
    const b = his[d.y * w + d.x];
    if (a < 0 || b < 0 || a >= b + 4) continue;   // 先回りされない所
    const score = a + Math.abs(b - a - 6);        // 近すぎず、遠すぎず（追いかけっこになる）
    if (!best || score < best.score) best = { x: d.x, y: d.y, score };
  }
  return best;
}

/** 誘いこむ先：歩いて lure.maxSteps 歩以内の行き止まりの奥（主人公より先に着ける所）。無ければ、まわりでいちばん狭いマス */
function lureTarget(c, e) {
  const L = cfg(c).lure;
  const m = c.exp.map;
  const hero = c.exp.hero;
  const walk = (x, y) => c.exp.walk(x, y) && (!c.exp.unitAt(x, y) || c.exp.unitAt(x, y) === e);
  const mine = bfsDistances(m.w, m.h, walk, e.tx, e.ty);
  const his = bfsDistances(m.w, m.h, c.exp.walk, hero.tx, hero.ty);
  let best = null;
  for (const d of m.deadEnds ?? []) {
    const a = mine[d.y * m.w + d.x];
    const b = his[d.y * m.w + d.x];
    if (a < 0 || a > L.maxSteps || (b >= 0 && a > b + 1)) continue;   // 先回りされない所
    if (!best || a < best.a) best = { x: d.x, y: d.y, a };
  }
  if (best) return best;
  // 行き止まりが無い・遠い：まわり 2 マスで、いちばん狭いマス（主人公から遠ざかる側）
  let alt = null;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = e.tx + dx;
    const y = e.ty + dy;
    if (!walk(x, y) || mine[y * m.w + x] < 0) continue;
    if (Math.max(Math.abs(x - hero.tx), Math.abs(y - hero.ty)) < cheb(e, hero)) continue;
    const n = openAround(c, x, y);
    if (n <= cfg(c).wall.wallAt && (!alt || n < alt.n)) alt = { x, y, n };
  }
  return alt;
}

/** 行き止まりへ 1 歩（ほかの子・主人公のマスは通らない） */
function stepTo(c, e, t) {
  if (e.tx === t.x && e.ty === t.y) return false;
  const w = c.exp.map.w;
  const walk = (x, y) => c.exp.walk(x, y) && (!c.exp.unitAt(x, y) || c.exp.unitAt(x, y) === e);
  const dist = c.exp.climbDistances ? c.exp.climbDistances(walk, t.x, t.y) : bfsDistances(w, c.exp.map.h, walk, t.x, t.y);   // 2026-12-12：段差は、段・梯子から
  let best = null;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = e.tx + dx;
    const y = e.ty + dy;
    const d = dist[y * w + x];
    if (d < 0 || !walk(x, y)) continue;
    if (dx && dy && (!c.exp.walk(e.tx + dx, e.ty) || !c.exp.walk(e.tx, e.ty + dy))) continue;   // 角を斜めに抜けない
    if (!climbOk(c.exp.map, e.tx, e.ty, x, y)) continue;   // 2026-12-12：段差をよじ登らない
    if (!best || d < best.d) best = { x, y, d };
  }
  if (!best || best.d >= dist[e.ty * w + e.tx]) return false;
  e.moveTo(best.x, best.y);
  return true;
}

/** イベントを始める：お尻を見せて、逃げる */
function startEvent(c, e) {
  const t = eventTarget(c, e);
  if (!t) return false;
  c.save.currentRun.hthEventFloor = c.floorKey();
  e.hthEvent = { phase: 'flee', target: { x: t.x, y: t.y } };
  const hb = c.body(c.exp.hero);
  c.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.1, sec: 1.6 });
  c.fx({ type: 'callout', delay: 0.2, x: hb.x, y: c.head(c.exp.hero).y - 80, text: 'お尻を追いかけて', color: '#ff9933', size: 26, wobble: 0.06, life: 2.0 });
  c.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 0.8 });
  sayLater(c, e, 0.3, pick(SYS.eventStart));
  c.emit('log', 'girlNote', { text: 'お尻シーフが、お尻を見せて逃げていく……（行き止まりまで追いつめて）' });
  return true;
}

/** ハメハメの最中の子（3 回の絶頂が終わるまで） */
const hamer = (c) => c.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0 && u.hthHaming);

/** イベントのあと：彼女は消える */
function vanish(c, e, sec) {
  e.hthHaming = false;
  c.later(sec, () => {
    if (!c.exp.units.includes(e)) return;
    const b = c.body(e);
    c.fx({ type: 'burst', x: b.x, y: b.y - 10, shapes: ['heart', 'star'], colors: ['#ff9933', '#ffffff'], count: 14, speed: [40, 120], size: [3, 7], life: 0.8, glow: true });
    c.fx({ type: 'poof', x: b.x, y: b.y });
    c.exp.removeUnit(e);
    c.exp.refresh?.();
    c.emit('log', 'girlNote', { text: 'お尻シーフは、どこかへ消えた' });
  });
}

export const hthKit = {
  id: ID,

  drainMul(e, skillId) {
    const W = cfg(this).wall;
    let m = 1;
    if (atWall(this)) { m *= flag(this, 'wall') ? W.wallMulUp : W.wallMul; tag(this); }
    if (WALL.includes(skillId) && flag(this, 'wallUp')) m *= 1.3;
    if (flag(this, 'grass') && e.hthFromGrass) { m *= 1.5; e.hthFromGrass = false; }
    return m;
  },

  /** おしりでハメハメ：回を追うごとに、拍が多く・速く・お尻が大きく */
  strikePlan(e, skillId, plan) {
    if (skillId !== 'hthHame') return plan;
    const E = cfg(this).event;
    const i = Math.max(0, Math.min(E.rounds - 1, (e.hthRound ?? 1) - 1));
    return { ...plan, beats: E.roundBeats[i], gapSec: E.roundGap[i], pattern: 'steady', event: true, size: Math.round((plan.size ?? 440) * (1.1 + 0.15 * i)) };
  },

  /** おしりでハメハメの続き（果てて、絶頂の演出が終わったら、すぐ次へ）。ぜんぶ終わったら、消える */
  realtime(dt) {
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0) continue;
      const ev = e.hthEvent;
      if (ev?.phase !== 'hame' && ev?.phase !== 'hameEnd') continue;
      if (this.solo || this.bound || this.choice || this.defeated || this.climax.isClimax() || this.director.busy()) { ev.wait = 0; continue; }
      ev.wait = (ev.wait ?? 0) + dt;
      const E = cfg(this).event;
      if (ev.wait < E.chainDelay) continue;
      if (ev.phase === 'hameEnd') {
        ev.phase = 'done';
        sayLater(this, e, 0.1, SYS.hameDone);
        vanish(this, e, E.vanishSec);
        continue;
      }
      ev.wait = 0;
      // 余韻は、はさまない（余韻の守りで、次の絶頂が止まらないように）。ハメハメは、まだ終わらない
      this.climax.afterglowLeft = 0;
      // 離れていたら、すぐ隣へ（逃がさない）
      const hero = this.exp.hero;
      if (cheb(e, hero) > 1 || this.bindReachOk?.(e) === false) {   // 2026-12-12：隣でも、高台の上と下なら寄り直す
        const p = this.exp.freeNear(hero.tx, hero.ty);
        if (p) e.moveTo(p.x, p.y);
      }
      const n = (e.hthRound ?? 1);
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `${n + 1} 回目……♡`, color: '#ff9933', size: 30 + 4 * n, wobble: 0.08, life: 1.6 });
      escalateFx(this, e, n + 1, escalation(cfg(this).event.escalate, n + 1, e.hthPulls ?? 0));
      sayLater(this, e, 0.1, SYS.hameRound[Math.min(SYS.hameRound.length - 1, n - 1)]);
      this.emit('log', 'girlNote', { text: `お尻シーフは、まだお尻を離さない……（${n + 1} 回目）` });
      this.useSkill(e, 'hthHame', { choiceResolved: true, choiceAnswer: 'timeout' });
    }
  },

  bindMul(e) {
    const W = cfg(this).wall;
    if (!atWall(this)) return 1;
    tag(this);
    return (flag(this, 'wall') ? W.wallMulUp : W.wallMul) * (deadEnd(this) && flag(this, 'dead') ? 1.2 : 1);   // 逃げ場なし（脱出のクリック数は変えない）
  },

  skillHit(e, pl) {
    const W = cfg(this).wall;
    const { skillId } = pl;
    if (skillId === 'hthHame') {
      const E = cfg(this).event;
      const n = e.hthRound ?? 1;
      tag(this);
      this.gainWeakness('hipHame', E.weakPct, { delay: 1.0 });
      this.treeGain(e, E.treePoints, e);
      this.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.3 + 0.15 * n, sec: 2.0 + 0.3 * n });
      this.emit('log', 'girlNote', { text: `おしりでハメハメ（${n} 回目）……「お尻にハメられ癖」がこびりつく。お尻シーフのウェブが進む` });
      sayLater(this, e, 0.05, SYS.hameFinish[Math.min(SYS.hameFinish.length - 1, n - 1)]);
      e.hthEvent = { phase: n >= E.rounds ? 'hameEnd' : 'hame', wait: 0 };   // 果てて、演出が終わったら次（realtime）
      return;
    }
    if (skillId === 'hthLure') {
      const n = flag(this, 'lure') ? W.lureStepsUp : W.lureSteps;
      for (let i = 0; i < n; i++) this.exp.fleeStep?.(e, [this.exp.hero]);
      sayLater(this, e, 0.2, pick(SYS.lure));
    } else if (skillId === 'hthSwap') swapWithHero(this, e);
    else if (skillId === 'hthTrap') this.replantFloorTraps?.(2);
    if (skillId === 'hthPush' && flag(this, 'pri') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
    if (skillId === 'hthPush' && flag(this, 'bounce')) bounceHero(this, e);   // 弾むお尻（ウェブ）
    // ぜんぶ盗っちゃう（ウェブ）：壁ぎわで当てると、経験値を直接盗む（2026-11-27。前は MP を盗んで、倒すと返った）
    if (flag(this, 'loot') && !pl.indirect && atWall(this) && !this.bound && !this.solo) {
      this.drainAttr = 'hip';
      const res = this.drainHeroExp(0.015 * lvMul(e.level, this.B));
      this.drainAttr = null;
      if (res.lost > 0) {
        if (res.units > 0) this.gainDrainExperience(e, res.units);
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 26, text: `EXP -${res.lost}`, style: 'exp', drain: e.id });
        this.fx({ type: 'callout', delay: 0.2, x: this.body(e).x, y: this.head(e).y - 34, text: 'ぜんぶ、盗っちゃった♡', color: '#ff9933', size: 15, life: 1.3, rise: 10 });
      }
    }
    if (WALL.includes(skillId)) this.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.25, sec: 1.8 });
  },

  /** イベント限定技：断られたら、すねて消える（技はやめる） */
  skillGate(e, skillId, flags) {
    if (skillId !== 'hthHame') return true;
    if (!flags.resisted) {
      if (!e.hthSwapped) { swapWithHero(this, e, { show: true }); e.hthSwapped = true; }   // 選択肢が出せなかった（黙っていたのと同じ）
      e.hthRound = (e.hthRound ?? 0) + 1;
      if (e.hthRound === 1) e.evAssist = null;
      else if (e.hthRound === 2) evAssist(this, e);   // 加勢（お尻お姉さんが、そばにいれば）
      else evAssistLast(this, e);
      e.hthHaming = true;   // 吸う量・上限が大きい・最後のドレインは 3 回目だけ（expBoost・holdFinalDrain）
      this.hs.mp = Math.min(this.hs.mp, this.mpFloor() + 1);   // 毎回、果てるところまで搾る（3 回つづけて果てる）
      return true;
    }
    this.speak(e, SYS.spared);
    e.hthEvent = { phase: 'done' };
    vanish(this, e, 0.9);
    return false;
  },

  /** ハメハメのあいだ：経験値を吸う量と、1 回の上限が大きい（拍も、絶頂の吸い上げも） */
  expBoost({ peek = false } = {}) {
    const e = hamer(this);
    if (!e) return null;
    const E = cfg(this).event;
    const f = escalation(E.escalate, e.hthRound ?? 1, e.hthPulls ?? 0, e.evAssist?.mul ?? 1);   // 回ごと・吸われるたびに、どんどん増える（加勢のぶん、さらに）
    if (!peek) e.hthPulls = (e.hthPulls ?? 0) + 1;
    const g = escalationCap(E.escalate, e.hthRound ?? 1);
    return { mul: E.drainMul * f, capMul: E.capMul * g, beatMul: E.beatMul, climaxMul: E.drainMul * g, climaxCapMul: E.capMul, esc: f };
  },

  /** 最後のドレインは、3 回目の絶頂だけ（1・2 回目は、そのまま次のハメハメへ） */
  holdFinalDrain() {
    const e = hamer(this);
    return Boolean(e) && (e.hthRound ?? 1) < cfg(this).event.rounds;
  },

  /** その子のシーンの台詞：ハメハメの回ごと（「ごちそうさま」は、最後だけ） */
  soloLines(e) {
    if (!e.hthHaming) return null;
    const n = Math.max(1, Math.min(SYS.hameScene.length, e.hthRound ?? 1));
    return { ...SYS.hameScene[n - 1], drain: SYS.hameDrain };
  },

  /** 「許して～♡」を断らなかった（受け入れた・黙っていた）：場所を入れ替えて、奥へ押しこむ */
  choice(e, skillId, answer) {
    if (skillId !== 'hthHame' || answer === 'resist') return;
    swapWithHero(this, e);
    e.hthSwapped = true;
    sayLater(this, e, 0.6, pick(SYS.hame));
  },

  damaged(e) {
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    e.hthHaming = false;
    this.speak(e, SYS.killed);
  },

  /** 追い込み漁（ウェブのブリッジ）：隣にいて、入れ替えると主人公が奥に入るなら、入れ替える */
  act(e) {
    if (this.bound) return false;
    const hero = this.exp.hero;
    // 前の階で持ち逃げした主人公の力：その力で、強くなって出てくる（combatAftermath）
    const run = this.save.currentRun;
    if (run.hthCarry > 0 && !e.hthCarried) {
      e.hthCarried = true;
      enemyLevelUp(e, run.hthCarry, this.B);
      e.girlBoost = (e.girlBoost ?? 1) * (1 + cfg(this).after.carryBoost);
      e.heroPower = { left: this.B.aftermath.auraTurns, k: 1 };
      run.hthCarry = 0;
      this.speak(e, afterLine(ID, 'back'));
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 60, text: '持ち逃げした力で、強くなっている', color: '#ffd36b', size: 18, life: 2.0 });
    }
    // 持ち逃げの最中：主人公から離れていき、逃げきったら消える（次の階へ持ち越す）
    if (e.hthLoot) {
      const L = e.hthLoot;
      L.steps -= 1;
      const away = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]
        .map(([ox, oy]) => ({ x: e.tx + ox, y: e.ty + oy }))
        .filter((p) => this.exp.walk(p.x, p.y) && !this.exp.unitAt(p.x, p.y) && climbOk(this.exp.map, e.tx, e.ty, p.x, p.y));   // 2026-12-12：段差をよじ登らない
      const far = away.map((p) => ({ ...p, d: Math.max(Math.abs(p.x - hero.tx), Math.abs(p.y - hero.ty)) })).sort((a, b) => b.d - a.d)[0];
      if (far && far.d >= cheb(e, hero)) e.moveTo(far.x, far.y);
      if (L.steps <= 0) {
        run.hthCarry = (run.hthCarry ?? 0) + L.levels;
        e.hthLoot = null;
        this.emit('log', 'girlNote', { text: afterLine(ID, 'escaped') });
        vanish(this, e, 0.2);
      }
      return true;
    }
    // ---- イベント「お尻を追いかけて」 ----
    const E = cfg(this).event;
    const ev = e.hthEvent;
    if (ev?.phase === 'done' || ev?.phase === 'hame' || ev?.phase === 'hameEnd') return true;   // ハメハメの続き・消える前
    if (!ev && eventFree(this) && e.hthEventRoll == null && this.exp.map.isVisible?.(e.tx, e.ty) && cheb(e, hero) <= E.seeDist && !this.climax.isClimax()) {
      e.hthEventRoll = Math.random();
      if (e.hthEventRoll < E.chance && startEvent(this, e)) return true;
    }
    // 追いかけてこない：飽きて、イベントをやめる（ふつうの立ち回りに戻る）
    if (ev && (ev.phase === 'flee' || ev.phase === 'wait')) {
      ev.away = cheb(e, hero) > E.boredDist ? (ev.away ?? 0) + 1 : 0;
      if (ev.away >= E.boredTurns) {
        e.hthEvent = null;
        e.hthEventRoll = 1;   // この子は、もう起こさない（その階も、もう起きない）
        if (this.exp.map.isVisible?.(e.tx, e.ty)) sayLater(this, e, 0.1, SYS.bored);
        this.emit('log', 'girlNote', { text: 'お尻シーフは、追いかけっこに飽きたらしい……' });
        return false;
      }
    }
    if (ev?.phase === 'flee') {
      const t = ev.target;
      const steps = E.fleeSteps + ((this.exp.turnCount ?? 0) % E.fastEvery === 0 ? 1 : 0);
      for (let i = 0; i < steps && !(e.tx === t.x && e.ty === t.y); i++) stepTo(this, e, t);
      if (e.tx === t.x && e.ty === t.y) {
        ev.phase = 'wait';
        sayLater(this, e, 0.2, SYS.eventCornered);
      } else if (Math.random() < 0.35 && this.exp.map.isVisible?.(e.tx, e.ty)) sayLater(this, e, 0.1, pick(SYS.eventRun));
      return true;
    }
    if (ev?.phase === 'wait') {
      if (cheb(e, hero) > 1) return true;   // 行き止まりの奥で、お尻を向けて待つ
      ev.phase = 'beg';
      e.choiceCooldown = 0;
      this.useSkill(e, 'hthHame', {});   // 「許して～♡」（誘いの選択肢）
      return true;
    }
    if (ev?.phase === 'beg') return true;
    if (!this.exp.map.isVisible?.(e.tx, e.ty)) e.hthFromGrass = true;   // 草むらの影（見えない所から来た）
    // ---- 誘いこみ → 入れ替え（2026-11-22）：まず行き止まりの奥へ下がって追わせ、隣に来たら入れ替えて、主人公を奥に閉じこめる ----
    const L = cfg(this).lure;
    const d = cheb(e, hero);
    // 1. 隣に来た：自分のほうが奥（行き止まり・壁ぎわ）なら、入れ替える
    if (d === 1 && (e.hthSwapReady ?? -99) <= turn(this)) {
      const mine = openAround(this, e.tx, e.ty);
      if (mine < heroOpen(this) && mine <= cfg(this).wall.wallAt) {
        this.useSkill(e, 'hthSwap', {});
        return true;
      }
    }
    // 2. 離れている：近くの行き止まりの奥へ下がって、お尻を見せて誘う（追い込み漁のウェブで、遠くから・速く）
    const far = flag(this, 'ai') ? L.distUp : L.dist;
    if (d >= 2 && d <= far && this.exp.map.isVisible?.(e.tx, e.ty)) {
      const t = lureTarget(this, e);
      if (t && !(e.tx === t.x && e.ty === t.y)) {
        const steps = flag(this, 'ai') ? 2 : 1;
        let moved = false;
        for (let i = 0; i < steps && !(e.tx === t.x && e.ty === t.y); i++) moved = stepTo(this, e, t) || moved;
        if (moved) {
          if (Math.random() < L.showChance) {
            this.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 3, scale: 0.85, sec: 0.9 });
            sayLater(this, e, 0.1, pick(SYS.lure));
          }
          return true;
        }
      }
      // 奥に着いた：お尻を向けて、隣に来るのを待つ
      if (t && e.tx === t.x && e.ty === t.y) {
        if (Math.random() < L.showChance) sayLater(this, e, 0.1, pick(SYS.eventRun));
        return true;
      }
    }
    return false;
  },

  /** 連携：主人公が壁ぎわにいると、ほかの子も技を狙ってくる（逃げ場がない）。袋の口（ウェブ）：行き止まりで隣にいると、さらに */
  allyWeights(e, actions) {
    if (e.speciesId === ID || !atWall(this)) return;
    const hero = this.exp.hero;
    const mouth = flag(this, 'mouth') && deadEnd(this) && this.exp.units.some((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0 && cheb(u, hero) <= 1);
    for (const a of actions) if (a.category === 'special') a.weight *= STAGE2_ALLY_SKILL * (mouth ? 1.5 : 1);
  },

  weights(e, actions, dist) {
    const dead = deadEnd(this) || (flag(this, 'anyWall') && atWall(this));
    for (const a of actions) {
      if (a.skillId === 'hthHame') a.weight = 0;   // イベント限定（act から）
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (WALL.includes(a.skillId)) a.weight = dead && dist <= 1 ? a.weight * 10 : 0;   // 行き止まり・壁ぎわのときだけ
      if (a.skillId === 'hthLure') a.weight *= atWall(this) ? 0.3 : 1.6;
      if (a.skillId === 'hthSwap') a.weight = 0;   // 入れ替えは act で（奥へ押しこめるときだけ）
      if (a.skillId === 'hthUltCenter') a.weight *= 1.6;
    }
  }
};
