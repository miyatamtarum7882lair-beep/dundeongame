// File: src/battle/webTrade.js
// 拠点の「織り直しの祭壇」（docs/skill-web.md 3 章）。雪辱ポイントの出し入れ：
//   ・永続デバフ「◯◯に弱い」を消す（7% ずつ。雪辱ポイントを払う）
//   ・敵のウェブのノードを消す（ゾーンの、いちばん後に開いたノードから 1 つずつ。雪辱ポイントを払う）
//   ・敵のウェブのノードを開く（その子を強くするかわりに、雪辱ポイントを少しもらう）
//   ・蜜室の間取り（data/domainPlans.js）の部屋を消す（段ごとに、いちばん後にふえた部屋から。雪辱ポイントを払う）
//     自分で開いたノードも、あとで雪辱ポイントを払えば消せる（消す値段 ≥ eraseBase なので、開いて消すをくり返しても得はしない）
//   数値は balance.js の webTrade。ウェブの点は persistent.skillTrees[子].pts（battle/skillTree.js）
import { BRANCH_IDS, ZONE_SIZE, SKILL_TREES } from '../data/skillTrees.js';
import { treeState, stageOfPoints, minorNeed, lapStart, webNodeOf, lapEndOf, minorsOf } from './skillTree.js';
import { easeWeakness, weakPct } from './weakness.js';
import { WEAKNESSES } from '../data/weaknesses.js';
import { DEFEAT_MARKS } from '../data/defeatMarks.js';
import { markStacks, easeMark } from './defeatMarks.js';
import { planRow } from './domainPlan.js';
import { planRoomsOf } from '../data/domainPlans.js';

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

/** ゾーンの様子：開いた段の数・最後に開いたノード */
export function zoneState(p, speciesId, zone, B) {
  const st = treeState(p, speciesId);
  const pts = st.pts[zone] ?? 0;
  const steps = zoneSteps(B);
  const opened = steps.filter((s) => pts >= s.need - 1e-9).length;
  const def = SKILL_TREES[speciesId];
  const base = (s) => (s.kind === 'major' ? def?.[zone]?.[s.i]?.name : s.kind === 'minor' ? minorsOf(speciesId)[zone]?.[s.i]?.name : s.kind === 'outer' ? `外周・${webNodeOf(speciesId, zone, s.i)?.name ?? ''}` : '伸びきり（ブリッジへ）');
  const nameOf = (s) => (!s ? null : s.lap > 1 ? `${s.lap} 周目・${base(s)}` : base(s));
  // 周回：いまの周（最後に開いたノードの周）と、その周の中の数
  const perLap = steps.filter((s) => s.lap === 1).length;
  const lap = steps[opened - 1]?.lap ?? 1;   // 最後に開いたノードの周（周を伸びきっても、その周のまま見せる）
  return { pts, opened, total: steps.length, last: nameOf(steps[opened - 1]), next: nameOf(steps[opened]), lap, inLap: opened - (lap - 1) * perLap, perLap, lastStep: steps[opened - 1] ?? null };
}

/** 中央（魔性）を、いまの点で決め直す（消したときに閉じる） */
function recomputeComplete(p, speciesId, B) {
  const st = treeState(p, speciesId);
  st.complete = BRANCH_IDS.every((b) => stageOfPoints(st.pts[b] ?? 0, B).stage >= B.skillTree.completeAt);
}

/** ノードを消す値段（後ろのノードほど高い） */
export function eraseNodeCost(p, speciesId, zone, B) {
  const T = B.webTrade;
  const z = zoneState(p, speciesId, zone, B);
  // 後ろのノードほど高い。2 周目・3 周目のノードは、その周の数だけ高い
  const s = z.lastStep;
  return s ? T.eraseBase * s.lap + T.erasePerStep * s.k : T.eraseBase;
}

/**
 * いちばん後に開いたノードを消す（雪辱ポイントを払う）
 * @returns {{ ok: boolean, message?: string, cost?: number, name?: string }}
 */
export function eraseWebNode(p, speciesId, zone, B) {
  if (!SKILL_TREES[speciesId] || !BRANCH_IDS.includes(zone)) return { ok: false, message: 'ウェブが無い' };
  const z = zoneState(p, speciesId, zone, B);
  if (z.opened <= 0) return { ok: false, message: 'このゾーンには、開いたノードが無い' };
  const cost = eraseNodeCost(p, speciesId, zone, B);
  if ((p.rp ?? 0) < cost) return { ok: false, message: `雪辱ポイントが足りない（${cost} 必要）` };
  const steps = zoneSteps(B);
  const st = treeState(p, speciesId);
  p.rp -= cost;
  st.pts[zone] = z.opened >= 2 ? steps[z.opened - 2].need : 0;
  recomputeComplete(p, speciesId, B);
  return { ok: true, cost, name: z.last };
}

/**
 * 一周分消す（2026-11-29）：いまの周（3 つのゾーンのうち、いちばん進んだ周）のノードを、3 つのゾーンともまとめて消す。
 *   値段：1 つずつ消す合計 × webTrade.lapEraseMul。1 周目なら、ウェブがまっさらになる
 * @returns {{ ok: boolean, message?: string, cost?: number, lap?: number, n?: number }}
 */
export function eraseLapPlan(p, speciesId, B) {
  if (!SKILL_TREES[speciesId]) return null;
  const T = B.webTrade;
  const steps = zoneSteps(B);
  const zs = BRANCH_IDS.map((zone) => ({ zone, z: zoneState(p, speciesId, zone, B) }));
  const lap = Math.max(1, ...zs.filter((x) => x.z.opened > 0).map((x) => x.z.lap));
  if (zs.every((x) => x.z.opened <= 0)) return { lap, n: 0, cost: 0, to: 0 };
  const to = lapStart(lap, B);   // この点まで戻す（その周の始まり）
  let cost = 0;
  let n = 0;
  for (const { z } of zs) {
    for (let i = z.opened - 1; i >= 0 && steps[i].need > to + 1e-9; i--) { cost += T.eraseBase * steps[i].lap + T.erasePerStep * steps[i].k; n += 1; }
  }
  return { lap, n, cost: Math.round(cost * (T.lapEraseMul ?? 1)), to };
}
export function eraseWebLap(p, speciesId, B) {
  const plan = eraseLapPlan(p, speciesId, B);
  if (!plan) return { ok: false, message: 'ウェブが無い' };
  if (plan.n <= 0) return { ok: false, message: '消せるノードが無い' };
  if ((p.rp ?? 0) < plan.cost) return { ok: false, message: `雪辱ポイントが足りない（${plan.cost} 必要）` };
  const st = treeState(p, speciesId);
  p.rp -= plan.cost;
  for (const zone of BRANCH_IDS) st.pts[zone] = Math.min(st.pts[zone] ?? 0, plan.to);
  recomputeComplete(p, speciesId, B);
  return { ok: true, cost: plan.cost, lap: plan.lap, n: plan.n };
}

/**
 * 次のノードを開いて、雪辱ポイントを少しもらう（あとで消すこともできる）
 * @returns {{ ok: boolean, message?: string, gain?: number, name?: string, complete?: boolean }}
 */
/**
 * 自分から開いたときの音：戦闘でウェブが進んだときと同じ（ノード webNode・ブリッジ webBridge・中央 webCore）。
 *   res：sellWebNode の結果／opened・total：開く前のそのゾーンの数
 */
export function webOpenSe(res, opened, total) {
  if (!res?.ok) return 'tick';
  if (res.complete) return 'webCore';
  return opened + 1 >= total ? 'webBridge' : 'webNode';
}

export function sellWebNode(p, speciesId, zone, B) {
  if (!SKILL_TREES[speciesId] || !BRANCH_IDS.includes(zone)) return { ok: false, message: 'ウェブが無い' };
  const z = zoneState(p, speciesId, zone, B);
  const steps = zoneSteps(B);
  if (z.opened >= steps.length) return { ok: false, message: 'このゾーンは、もう伸びきっている' };
  if (steps[z.opened].need > lapEndOf(p, speciesId, B) + 1e-6) return { ok: false, message: 'このゾーンは、この周を回り終えた（ほかのゾーンも回り終えると、次の周へ）' };   // 2026-12-02
  const st = treeState(p, speciesId);
  const was = Boolean(st.complete);
  st.pts[zone] = steps[z.opened].need;
  delete st.locked;   // 前の版の「消せない線」は使わない
  recomputeComplete(p, speciesId, B);
  const gain = B.webTrade.sellGain;
  p.rp = (p.rp ?? 0) + gain;
  return { ok: true, gain, name: z.next, complete: !was && st.complete };
}

/** 蜜室の間取り：その段の、いちばん後にふえた部屋（無ければ null）。{ name, cost } */
export function lastPlanRoom(p, speciesId, row, B) {
  const n = planRow(p, speciesId, row, B);
  return n ? { name: planRoomsOf(speciesId, B.girlDomain.plan).find((r) => r.row === row && r.n === n - 1).name, cost: B.webTrade.planCost[n - 1], n } : null;
}
/**
 * 蜜室の間取りの部屋を 1 つ消す（雪辱ポイントを払う）。その段の点は、ひとつ前の部屋がふえた所まで戻る
 * @returns {{ ok: boolean, message?: string, cost?: number, name?: string }}
 */
export function erasePlanRoom(p, speciesId, row, B) {
  const r = lastPlanRoom(p, speciesId, row, B);
  if (!r) return { ok: false, message: 'まだ、部屋がふえていない' };
  if ((p.rp ?? 0) < r.cost) return { ok: false, message: `雪辱ポイントが足りない（${r.cost} 必要）` };
  p.rp -= r.cost;
  p.domainPlans[speciesId][row] = r.n >= 2 ? B.girlDomain.plan.need[row][r.n - 2] : 0;
  return { ok: true, cost: r.cost, name: r.name };
}

/** 負けの証を 1 つ消す値段（balance.defeatMarks.eraseCost） */
export function eraseMarkCost(B) {
  return B.defeatMarks?.eraseCost ?? 150;
}

/**
 * 負けの証を 1 つ消す（重なる証は 1 つずつ。雪辱ポイントを払う）。デバフもいっしょに消える
 * @returns {{ ok: boolean, message?: string, cost?: number, before?: number, after?: number }}
 */
export function eraseMarkStep(p, id, B) {
  if (!DEFEAT_MARKS[id]) return { ok: false, message: '証が無い' };
  const before = markStacks(p, id);
  if (!(before > 0)) return { ok: false, message: 'この証は、もう無い' };
  const cost = eraseMarkCost(B);
  if ((p.rp ?? 0) < cost) return { ok: false, message: `雪辱ポイントが足りない（${cost} 必要）` };
  p.rp -= cost;
  easeMark(p, id, 1);
  return { ok: true, cost, before, after: markStacks(p, id) };
}

/** 弱さを 1 段（step%）消す値段 */
export function eraseWeakCost(B) {
  return B.webTrade.weakStepCost;
}

/**
 * 永続デバフ「◯◯に弱い」を 1 段（step%）浅くする（雪辱ポイントを払う）
 * @returns {{ ok: boolean, message?: string, cost?: number, before?: number, after?: number }}
 */
export function eraseWeakStep(p, id, B) {
  if (!WEAKNESSES[id]) return { ok: false, message: '永続デバフが無い' };
  const before = weakPct(p, id);
  if (!(before > 0)) return { ok: false, message: 'この永続デバフは、もう無い' };
  const cost = eraseWeakCost(B);
  if ((p.rp ?? 0) < cost) return { ok: false, message: `雪辱ポイントが足りない（${cost} 必要）` };
  p.rp -= cost;
  easeWeakness(p, id, B.weakness.step);
  return { ok: true, cost, before, after: weakPct(p, id) };
}
