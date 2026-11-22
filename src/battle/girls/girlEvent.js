// File: src/battle/girls/girlEvent.js
// 女の子の個別イベントで共通に使う部品（2026-11-21。docs/stage2/design.md 14 章）。c は Combat
//   流れ：見つける → その子の場（お店・舞台）を開く、または寄ってくる → 誘い（選択肢だけの技）
//         → 断らない・黙っている → 3 回つづけて責める（1・2 回目は焦らし、最後の回で果てる）→ 終わり
//   断ると、その場で終わる（ふつうの立ち回りに戻る）。どちらでも、その階ではもう起きない
//   e.gev = { phase: 'open' | 'beg' | 'run' | 'runEnd' | 'done', round, skill, away, wait, ... }
//     open：場を開いて待っている／beg：誘いの最中／run：責めの途中（次の回を待つ）／runEnd：最後の回のあと（絶頂が終わるのを待つ）
import { sayLater, pick } from './common.js';
// 責めのあいだは、おしりでハメハメと同じく、吸う量・上限・濃さが大きい（evBoost・evDensity。数値は各イベントの boost・density）
import { bfsDistances } from '../../dungeon/gridMath.js';

export const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

/** (cx, cy) から r マス四方の、通れるマス（skip のマスは除く）。イベントの床 */
export function evZone(c, cx, cy, r, skip = []) {
  const out = [];
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (!c.exp.map.isWalkable(x, y) || skip.some((p) => p.x === x && p.y === y)) continue;
    out.push({ x, y });
  }
  return out;
}

/** そのマスが、その子のイベントの床か */
export const inZone = (e, x, y) => Boolean(e.eventZone?.tiles?.some((t) => t.x === x && t.y === y));

/** t へ 1 歩（ほかの子・主人公のマスは通らない）。動けたら true */
export function evStepTo(c, e, t) {
  if (e.tx === t.x && e.ty === t.y) return false;
  const w = c.exp.map.w;
  const walk = (x, y) => c.exp.walk(x, y) && (!c.exp.unitAt(x, y) || c.exp.unitAt(x, y) === e);
  const dist = bfsDistances(w, c.exp.map.h, walk, t.x, t.y);
  let best = null;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = e.tx + dx;
    const y = e.ty + dy;
    const d = dist[y * w + x];
    if (d < 0 || !walk(x, y)) continue;
    if (dx && dy && (!c.exp.walk(e.tx + dx, e.ty) || !c.exp.walk(e.tx, e.ty + dy))) continue;   // 角を斜めに抜けない
    if (!best || d < best.d) best = { x, y, d };
  }
  if (!best || best.d >= dist[e.ty * w + e.tx]) return false;
  e.moveTo(best.x, best.y);
  return true;
}

/** その階で、まだそのイベントを起こしていないか */
export function evFree(c, key) {
  return (c.save.currentRun.girlEventFloors ?? {})[key] !== c.floorKey();
}

/** その階で、そのイベントを起こした */
export function evMark(c, key) {
  (c.save.currentRun.girlEventFloors ??= {})[key] = c.floorKey();
}

/** 見つけて、イベントを始めてよいか（1 階に 1 回・その子は 1 度だけ確率を振る） */
export function evCanStart(c, e, key, E) {
  if (e.gev || !evFree(c, key) || e.gevRoll != null || c.bound || c.climax.isClimax()) return false;
  if (!c.exp.map.isVisible?.(e.tx, e.ty) || cheb(e, c.exp.hero) > E.seeDist) return false;
  e.gevRoll = Math.random();
  return e.gevRoll < E.chance;
}

/** 責めの途中か（次の回・絶頂の終わりを待っている） */
export const evRunning = (e) => e?.gev?.phase === 'run' || e?.gev?.phase === 'runEnd';

/** 追いかけてこない（anchor から boredDist マスより遠いまま boredTurns ターン）：やめる。やめたら true */
export function evBored(c, e, E, anchor, line) {
  const ev = e.gev;
  ev.away = cheb(anchor, c.exp.hero) > E.boredDist ? (ev.away ?? 0) + 1 : 0;
  if (ev.away < E.boredTurns) return false;
  evClose(c, e);
  if (c.exp.map.isVisible?.(e.tx, e.ty)) sayLater(c, e, 0.1, line);
  return true;
}

/** 場をしまう（印と床を消す。その子は、ふつうに戻る） */
export function evClose(c, e) {
  e.gev = { phase: 'done' };
  e.eventMark = null;
  e.eventZone = null;
  c.exp.refresh?.();
}

/** 誘う（選択肢だけの技）。選択肢が出せなかったときは、黙っていたのと同じ */
export function evBeg(c, e, skillId) {
  e.gev.phase = 'beg';
  e.choiceCooldown = 0;
  c.useSkill(e, skillId, {});
}

/**
 * 誘いの答え（その子の skillGate から）。誘いの技そのものは、何もしない（false を返す）
 *   断った：onResist のあと、場をしまう／断らなかった：責めを始める（realtime が 1 回目を出す）
 */
export function evAnswer(c, e, flags, { E, skill, onResist, onStart }) {
  if (flags.resisted) {
    onResist?.();
    evClose(c, e);
    return false;
  }
  e.gev = { ...e.gev, phase: 'run', round: 0, rounds: E.rounds, skill, wait: Math.max(0, E.chainDelay - 0.4) };
  e.eventMark = null;
  holdHero(c, E);
  onStart?.();
  return false;
}

/** 責めの回が始まる（その回の技の skillGate から）。最後の回は、果てるところまで搾る */
export function evRoundGate(c, e, E) {
  const ev = e.gev;
  ev.round = (ev.round ?? 0) + 1;
  if (ev.round >= E.rounds) c.hs.mp = Math.min(c.hs.mp, c.mpFloor() + 1);
  return true;
}

/** 焦らすか（その子の edgeMode から）：1・2 回目は焦らし、最後の回は果てさせる。イベントの外は undefined */
export function evEdge(e, skillId) {
  if (!evRunning(e) || e.gev.skill !== skillId) return undefined;
  return (e.gev.round ?? 1) < (e.gev.rounds ?? 3);
}

/** 責めの回が終わった（その回の技の skillHit から）。次の回を待つ／最後なら、絶頂が終わるのを待つ */
export function evRoundEnd(c, e, E) {
  const ev = e.gev;
  ev.phase = ev.round >= E.rounds ? 'runEnd' : 'run';
  ev.wait = 0;
  holdHero(c, E);
}

/** 回のあいだは、主人公は動けない（その場で、次を待たされる） */
function holdHero(c, E) {
  if (c.exp) c.exp.busySec = Math.max(c.exp.busySec ?? 0, E.chainDelay + 0.4);
}

/** イベントの責めのあいだ（その子の expBoost から）：経験値を吸う量・1 回の上限・拍の量が大きい（おしりでハメハメと同じ） */
export function evBoost(c, id, E) {
  const on = c.exp.units.some((u) => u.kind === 'enemy' && u.speciesId === id && u.hp > 0 && evRunning(u));
  return on && E.boost ? { mul: E.boost.drainMul ?? 1, capMul: E.boost.capMul ?? 1, beatMul: E.boost.beatMul ?? 1 } : null;
}

/** イベントの責めの技：一気に濃くなる（その子の densityBurst から。{ flat, pct }） */
export function evDensity(e, skillId, E) {
  return evRunning(e) && e.gev.skill === skillId ? E.density ?? undefined : undefined;
}

/** 回の拍・間・絵の大きさ（回を追うごとに、多く・速く・大きく） */
export function evStrikePlan(e, skillId, plan, E) {
  if (!evRunning(e) || e.gev.skill !== skillId) return null;
  const i = Math.max(0, Math.min(E.rounds - 1, (e.gev.round ?? 1) - 1));
  return { ...plan, beats: E.roundBeats[i], gapSec: E.roundGap[i], pattern: 'steady', size: Math.round((plan.size ?? 440) * (1.05 + 0.15 * i)) };
}

/**
 * つづけて責める（その子の realtime から）。演出・絶頂が終わったら、chainDelay 秒で次の回
 * @param {{ id: string, E: object, skillOf?: (e) => string, call?: string[], tease?: string[], onRound?: (e, n) => void, onDone: (e) => void, near?: boolean }} o
 *   call：回の始まりの台詞（回ごと）／tease：焦らしたあとの台詞／near：隣に寄ってから（届く技なら false）
 */
export function evRealtime(c, dt, o) {
  for (const e of c.exp.units) {
    if (e.kind !== 'enemy' || e.speciesId !== o.id || e.hp <= 0 || !evRunning(e)) continue;
    const ev = e.gev;
    if (c.solo || c.bound || c.choice || c.defeated || c.climax.isClimax() || c.director.busy()) { ev.wait = 0; continue; }
    ev.wait = (ev.wait ?? 0) + dt;
    if (ev.wait < o.E.chainDelay) continue;
    ev.wait = 0;
    if (ev.phase === 'runEnd') {
      ev.phase = 'done';
      e.eventZone = null;
      e.eventMark = null;
      o.onDone(e);
      continue;
    }
    c.climax.afterglowLeft = 0;   // 余韻の守りで、次の回が止まらないように
    const hero = c.exp.hero;
    if (o.near !== false && cheb(e, hero) > 1) {
      const p = c.exp.freeNear(hero.tx, hero.ty);
      if (p) e.moveTo(p.x, p.y);
    }
    const n = (ev.round ?? 0) + 1;
    const hb = c.body(hero);
    if (n > 1) c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 120, text: `${n} 回目……♡`, color: c.theme(e).main, size: 28 + 4 * n, wobble: 0.08, life: 1.6 });
    if (n > 1 && o.tease?.length) sayLater(c, e, 0.05, o.tease[Math.min(o.tease.length - 1, n - 2)]);
    if (o.call?.length) sayLater(c, e, n > 1 ? 0.9 : 0.1, o.call[Math.min(o.call.length - 1, n - 1)]);
    o.onRound?.(e, n);
    const skillId = o.skillOf ? o.skillOf(e, n) : ev.skill;
    ev.skill = skillId;
    c.useSkill(e, skillId, { choiceResolved: true, choiceAnswer: 'timeout', deliberate: true });   // deliberate：離れていても、主人公は歩いて寄らない（席に着いたまま）
  }
}

export { sayLater, pick };
