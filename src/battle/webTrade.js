// File: src/battle/webTrade.js
// 拠点の「織り直しの祭壇」（docs/skill-web.md 3 章）。雪辱ポイントの出し入れ：
//   ・永続デバフ「◯◯に弱い」を消す（7% ずつ。雪辱ポイントを払う）
//   ・敵のウェブのノードを消す（ゾーンの、いちばん後に開いたノードから 1 つずつ。雪辱ポイントを払う）
//   ・敵のウェブのノードを開く（その子を強くするかわりに、雪辱ポイントを少しもらう）
//     自分で開いたノードも、あとで雪辱ポイントを払えば消せる（消す値段 ≥ eraseBase なので、開いて消すをくり返しても得はしない）
//   数値は balance.js の webTrade。ウェブの点は persistent.skillTrees[子].pts（battle/skillTree.js）
import { BRANCH_IDS, ZONE_SIZE, MINOR_NODES, SKILL_TREES } from '../data/skillTrees.js';
import { treeState, stageOfPoints, minorNeed } from './skillTree.js';
import { easeWeakness, weakPct } from './weakness.js';
import { WEAKNESSES } from '../data/weaknesses.js';
import { DEFEAT_MARKS } from '../data/defeatMarks.js';
import { markStacks, easeMark } from './defeatMarks.js';

/** ゾーンのノードが開く点（順に）。大きなノードと小さなノードが交互。最後の「伸びきり」はブリッジのための点 */
export function zoneSteps(B) {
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
  return out.sort((a, b) => a.need - b.need);
}

/** ゾーンの様子：開いた段の数・最後に開いたノード */
export function zoneState(p, speciesId, zone, B) {
  const st = treeState(p, speciesId);
  const pts = st.pts[zone] ?? 0;
  const steps = zoneSteps(B);
  const opened = steps.filter((s) => pts >= s.need - 1e-9).length;
  const def = SKILL_TREES[speciesId];
  const nameOf = (s) => (!s ? null : s.kind === 'major' ? def?.[zone]?.[s.i]?.name : s.kind === 'minor' ? MINOR_NODES[zone]?.[s.i]?.name : '伸びきり（ブリッジへ）');
  return { pts, opened, total: steps.length, last: nameOf(steps[opened - 1]), next: nameOf(steps[opened]) };
}

/** 中央（完全体）を、いまの点で決め直す（消したときに閉じる） */
function recomputeComplete(p, speciesId, B) {
  const st = treeState(p, speciesId);
  st.complete = BRANCH_IDS.every((b) => stageOfPoints(st.pts[b] ?? 0, B).stage >= B.skillTree.completeAt);
}

/** ノードを消す値段（後ろのノードほど高い） */
export function eraseNodeCost(p, speciesId, zone, B) {
  const T = B.webTrade;
  const z = zoneState(p, speciesId, zone, B);
  return T.eraseBase + T.erasePerStep * Math.max(0, z.opened - 1);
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
  const st = treeState(p, speciesId);
  const was = Boolean(st.complete);
  st.pts[zone] = steps[z.opened].need;
  delete st.locked;   // 前の版の「消せない線」は使わない
  recomputeComplete(p, speciesId, B);
  const gain = B.webTrade.sellGain;
  p.rp = (p.rp ?? 0) + gain;
  return { ok: true, gain, name: z.next, complete: !was && st.complete };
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
