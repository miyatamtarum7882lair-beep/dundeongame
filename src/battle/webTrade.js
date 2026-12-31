// File: src/battle/webTrade.js
// 織り直しの祭壇。見積もりでは保存データを変えず、確定時にも残高と育ちを調べ直す。
import { B as balance } from '../data/balance.js';
import { BRANCH_IDS, ZONE_SIZE, SKILL_TREES } from '../data/skillTrees.js';
import { minorNeed, lapStart, treeEffects, webOpenCount, treeLap } from './skillTree.js';
import { planOpen } from './domainPlan.js';
import { socketsOf } from './girlSockets.js';

/** 1 周ぶんの、ゾーンのノードが開く点（順に）。大きなノードと小さなノードが交互。最後の「伸びきり」はブリッジのための点 */
function lapSteps(B) {
  const need = B.skillTree.stageNeed;
  const out = [];
  let acc = 0;
  for (let i = 0; i < ZONE_SIZE; i++) {
    acc += need[i];
    out.push({ need: acc, kind: 'major', i });
    out.push({ need: minorNeed(i, B), kind: 'minor', i });
  }
  acc += need[ZONE_SIZE];
  out.push({ need: acc, kind: 'full', i: ZONE_SIZE });   // 伸びきり（隣のゾーンも伸びきると、ブリッジが開く）
  for (let i = ZONE_SIZE + 1; i < need.length; i++) { acc += need[i]; out.push({ need: acc, kind: 'outer', i }); }   // 外周（2026-11-29）
  return out.sort((a, b) => a.need - b.need);
}

/**
 * ゾーンのノードが開く点（通し。順に）。2026-11-28：周回のぶんも続けて並ぶ（2 周目・3 周目は点が needMul 倍）。
 *   lap：何周目のノードか・k：その周の中の番号
 */
export function zoneSteps(B) {
  const L = B.skillTree.laps ?? { max: 1, needMul: [1] };
  const one = lapSteps(B);
  const out = [];
  for (let lap = 1; lap <= L.max; lap++) {
    const start = lapStart(lap, B);
    const m = L.needMul[lap - 1] ?? 1;
    one.forEach((s, k) => out.push({ ...s, lap, k, need: start + s.need * m }));
  }
  return out;
}

// 一周分の重みは従来と同じ。進み方が違う三つの道を、開いた段だけ全周にわたって数える。
export function resetGirlPlan(p, id, B = balance) {
  if (!Object.hasOwn(SKILL_TREES, id)) return null;
  const st = p.skillTrees?.[id];
  const pts = BRANCH_IDS.map((b) => st?.pts?.[b] ?? 0);
  const T = B.webTrade;
  let weight = 0;
  for (const step of zoneSteps(B)) {
    const n = pts.filter((v) => v >= step.need - 1e-9).length;
    weight += n * (T.eraseBase * step.lap + T.erasePerStep * step.k);
  }
  const sockets = socketsOf(p, id).filter(Boolean).length;
  const rooms = planOpen(p, id, B).n;
  const grown = sockets || st?.complete || pts.some((n) => n > 0) || Object.values(p.domainPlans?.[id] ?? {}).some((n) => n > 0);
  const cost = grown ? Math.max(T.minimum, Math.round(weight * T.lapEraseMul * T.resetMul / T.unit)) : 0;
  return { cost, rooms, sockets, lap: treeLap(p, id, B), nodes: webOpenCount(p, id, B) };
}

export function resetGirl(p, id, B = balance) {
  const plan = resetGirlPlan(p, id, B);
  if (!plan?.cost) return { ok: false, message: '戻す力がない' };
  if (!Number.isFinite(p.rp) || p.rp < plan.cost) return { ok: false, message: '雪辱ポイントが足りない' };
  p.rp -= plan.cost;
  delete p.skillTrees?.[id];
  delete p.domainPlans?.[id];
  delete p.girlSockets?.[id];
  return { ok: true, cost: plan.cost };
}

// ほかの子からもらう倍率を含めず、この子のウェブと枠の効果だけをまとめる。
export function resetGirlEffects(p, id, B = balance) {
  const effects = treeEffects(p, id, B);
  const summary = [];
  for (const [key, label] of [['drain', '吸う量'], ['climaxDrain', '絶頂で吸う量'], ['hp', '体力'], ['damage', '威力']]) {
    const m = effects.reduce((v, e) => e.kind === 'mul' && e.key === key ? v * e.value : v, 1);
    if (m > 1) summary.push(`${label} +${Math.round((m - 1) * 100).toLocaleString()}%`);
  }
  const skills = new Set(effects.filter((e) => e.kind === 'skill').map((e) => e.id));
  if (skills.size) summary.push(`覚えた技 ${skills.size} つ`);
  return summary.slice(0, 3);
}
