// File: src/battle/skillTree.js
// 敵ごとのスキルツリーの計算（画面に依存しない）。ツリーの中身は data/skillTrees.js、数値は balance.js の skillTree。
//   保存：persistent.skillTrees[子のID] = { pts: { charm, cruel, tease }, complete }（ゲームをまたいで残る）
//   段は点の累計で決まる（stageNeed を順に足した値に届いたら、その段）
import { SKILL_TREES, BRANCH_IDS, BRIDGES, ZONE_SIZE, MINOR_NODES, lapReward } from '../data/skillTrees.js';
import { minorNodesOf } from '../data/girlWebAuto.js';
import { LINEAGE_CORES, WEB_SLOTS, lineageOf } from '../data/lineages.js';
import { outerNodes } from '../data/girlOuter.js';
import { rimNodes, EDGE_SIZE, RIM_SIZE } from '../data/girlWebRim.js';
import { TALENT_MAX, TALENT_ROMAN, talentDesc } from '../data/girlTalents.js';
import { socketEffects, socketsView } from './girlSockets.js';
import { knotsOf } from './webWorldLayout.js';

// 外周（2026-11-29。data/girlOuter.js）：各ゾーンの段 6・7。ゾーンの段は 1〜4、段 5 は伸びきり（ブリッジ）
export const OUTER_SIZE = 2;
const FULL = (B) => B.skillTree.stageNeed.length;   // 1 周を回り終える段（外周の最後）
/** その枝の i 段目（0 始まり）のノード。0〜3 ゾーン・4 ブリッジ・5〜6 外周 */
export function webNodeOf(speciesId, branch, i) {
  if (i <= ZONE_SIZE) return SKILL_TREES[speciesId]?.[branch]?.[i] ?? null;
  return outerNodes(speciesId)?.[branch]?.[i - ZONE_SIZE - 1] ?? null;
}
/** 開いた外周の数（段 → 0〜OUTER_SIZE） */
const outerOpen = (stage) => Math.max(0, Math.min(OUTER_SIZE, stage - ZONE_SIZE - 1));

// ---- 尖りと縁（2026-12-20。data/girlWebRim.js）：周の中の、そのゾーンの点が、決まった点に届くと開く（小さなノードと同じ数え方。段は変えない） ----
const EDGE_NEED = (B) => B.skillTree.edgeNeed ?? [11.5, 23, 39];
const RIM_NEED = (B) => B.skillTree.rimNeed ?? [70, 74, 77, 80];
/** 開いた尖り・縁の数（local：周の中の点。1 周目は、点そのまま） */
export const edgeOpen = (local, B) => EDGE_NEED(B).filter((n) => local >= n).length;
export const rimOpen = (local, B) => RIM_NEED(B).filter((n) => local >= n).length;
/** その子の、そのゾーンの尖り・縁（無ければ、空） */
const rimOf = (speciesId, branch) => rimNodes(speciesId)?.[branch] ?? { edges: [], rims: [] };

export function treeDefOf(speciesId) {
  return SKILL_TREES[speciesId] ?? null;
}

/** その子の小さなノード（2026-12-11：その子の技・しくみから。data/girlWebAuto.js。敵の一覧に無い子は、前の共通のもの） */
export function minorsOf(speciesId) {
  return minorNodesOf(speciesId) ?? MINOR_NODES;
}

/** その子のツリーの保存（無ければ作る） */
export function treeState(p, speciesId) {
  p.skillTrees ??= {};
  const st = (p.skillTrees[speciesId] ??= { pts: {}, complete: false });
  st.pts ??= {};
  for (const b of BRANCH_IDS) st.pts[b] = Math.max(0, Number(st.pts[b]) || 0);
  return st;
}

/** その子の、いまの点の写し { pts, complete }（2026-12-22：絶頂の拍ごとに進めて見せる。ui/webClimax.js） */
export function webPoints(p, speciesId) {
  const st = p?.skillTrees?.[speciesId];
  return { pts: Object.fromEntries(BRANCH_IDS.map((b) => [b, Math.max(0, Number(st?.pts?.[b]) || 0)])), complete: Boolean(st?.complete) };
}

/** 点の累計 → 段（0〜5）。next：次の段までの累計点（5 段なら null） */
export function stageOfPoints(pts, B) {
  const need = B.skillTree.stageNeed;
  let total = 0;
  for (let i = 0; i < need.length; i++) {
    total += need[i];
    if (pts < total) return { stage: i, next: total, from: total - need[i] };
  }
  return { stage: need.length, next: null, from: total };
}

/** 小さなノード i が開く点（大きなノード i と i+1 の間。4 つ目は、大きなノード 4 とブリッジの間） */
export function minorNeed(i, B) {
  const need = B.skillTree.stageNeed;
  let a = 0;
  for (let k = 0; k <= i; k++) a += need[k];
  return a + need[i + 1] / 2;
}

/** そのゾーンで開いている小さなノードの数 */
export function minorOpenCount(pts, B) {
  let n = 0;
  for (let i = 0; i < ZONE_SIZE; i++) if (pts >= minorNeed(i, B)) n += 1;
  return n;
}

export function branchStage(p, speciesId, branch, B) {
  return stageOfPoints(p?.skillTrees?.[speciesId]?.pts?.[branch] ?? 0, B).stage;
}

export function treeComplete(p, speciesId) {
  return Boolean(p?.skillTrees?.[speciesId]?.complete);
}

/**
 * 絶頂のしかたで入る点 { 枝: 点 }。その子の points（上書き）・favorite（得意）・深い絶頂を反映する
 * @param {string} kind data/climaxKinds.js の ID
 */
export function climaxPoints(speciesId, kind, deep, B) {
  const def = treeDefOf(speciesId);
  const base = def?.points?.[kind] ?? B.climaxKinds[kind]?.points ?? {};
  const k = (def?.favorite?.includes(kind) ? B.skillTree.favoriteMul : 1) * (deep ? B.deepClimax.pointMul : 1);
  const out = {};
  for (const [b, n] of Object.entries(base)) if (BRANCH_IDS.includes(b) && n > 0) out[b] = n * k;
  return out;
}

/** 負け方で入る点（giveUp・exhausted） */
export function defeatPoints(speciesId, how, B) {
  const def = treeDefOf(speciesId);
  return { ...(def?.points?.[how] ?? B.skillTree.defeat[how] ?? {}) };
}

/**
 * 周の終わり（2026-12-02）：その子のいまの周が終わる点（通し）。3 つのゾーンがそろって周を回り終えるまで、どのゾーンもこの点を越えない。
 *   最後の周を回り終えていれば Infinity
 *   （前は、1 つのゾーンだけが 6 周目まで進み、ほかのゾーンの 1 周目の外周が開かないままになることがあった）
 */
function lapEndOfPts(pts, B) {
  const L = lapsCfg(B);
  let k = 1;
  while (k <= L.max && BRANCH_IDS.every((b) => (pts[b] ?? 0) >= lapStart(k + 1, B) - 1e-6)) k += 1;
  return k > L.max ? Infinity : lapStart(k + 1, B);
}
export function lapEndOf(p, speciesId, B) {
  return lapEndOfPts(p?.skillTrees?.[speciesId]?.pts ?? {}, B);
}

/**
 * 周の終わりを越えた点を、まだ届いていないゾーンへ等しく回す（そろって回り終えたら、次の周へ。あふれは 3 つに等しく）。
 * @returns {boolean} 点を動かしたか
 */
export function settleLapPoints(st, B) {
  const pts = st.pts;
  let moved = false;
  for (let guard = 0; guard < 40; guard++) {
    const cap = lapEndOfPts(pts, B);
    if (!Number.isFinite(cap)) break;
    let extra = 0;
    for (const b of BRANCH_IDS) if ((pts[b] ?? 0) > cap + 1e-6) { extra += pts[b] - cap; pts[b] = cap; }
    if (extra <= 1e-6) break;
    moved = true;
    let low = BRANCH_IDS.filter((b) => (pts[b] ?? 0) < cap - 1e-6);
    while (extra > 1e-6 && low.length) {
      const share = extra / low.length;
      for (const b of low) {
        const give = Math.min(cap - (pts[b] ?? 0), share);
        pts[b] = (pts[b] ?? 0) + give;
        extra -= give;
      }
      low = low.filter((b) => pts[b] < cap - 1e-6);
    }
    if (extra <= 1e-6) break;
    for (const b of BRANCH_IDS) pts[b] += extra / BRANCH_IDS.length;   // 3 つともそろった：次の周へ（もう一度、越えた分を見る）
  }
  for (const b of BRANCH_IDS) pts[b] = Math.round((pts[b] ?? 0) * 100) / 100;
  return moved;
}

/**
 * 点を足す。上がった段と、魔性になったかを返す（ツリーの無い子は何もしない）
 * @returns {Array<{kind:'treeStage', speciesId, branch, stage, node} | {kind:'treeComplete', speciesId, node}>}
 */
export function addTreePoints(p, speciesId, points, B) {
  const def = treeDefOf(speciesId);
  if (!def) return [];
  const st = treeState(p, speciesId);
  const events = [];
  const openBefore = new Set(openBridges(p, speciesId, B).map((x) => x.id));
  const lapBefore = lapSnapshot(st, B);
  const raw0s = Object.fromEntries(BRANCH_IDS.map((b) => [b, stageOfPoints(st.pts[b], B).stage]));
  const rim0 = Object.fromEntries(BRANCH_IDS.map((b) => [b, { e: edgeOpen(st.pts[b], B), r: rimOpen(st.pts[b], B) }]));
  let any = false;
  for (const [branch, n] of Object.entries(points ?? {})) {
    if (!BRANCH_IDS.includes(branch) || !(n > 0)) continue;
    st.pts[branch] = Math.round((st.pts[branch] + n) * 100) / 100;
    any = true;
  }
  if (any) settleLapPoints(st, B);   // 2026-12-02：周の終わりを越えた点は、遅れているゾーンへ回る
  for (const branch of BRANCH_IDS) {
    const raw0 = raw0s[branch];
    const before = Math.min(ZONE_SIZE, raw0);
    const raw1 = stageOfPoints(st.pts[branch], B).stage;
    const after = Math.min(ZONE_SIZE, raw1);
    for (let s = before + 1; s <= after; s++) events.push({ kind: 'treeStage', speciesId, branch, stage: s, node: def[branch]?.[s - 1] ?? null });
    for (let s = Math.max(raw0, ZONE_SIZE + 1) + 1; s <= raw1; s++) events.push({ kind: 'treeStage', speciesId, branch, stage: s, outer: true, node: webNodeOf(speciesId, branch, s - 1) });   // 外周
  }
  // 尖り・縁（2026-12-20）：1 周目で開いたもの
  for (const branch of BRANCH_IDS) {
    const R = rimOf(speciesId, branch);
    for (let i = rim0[branch].e; i < edgeOpen(st.pts[branch], B); i++) if (R.edges[i]) events.push({ kind: 'treeStage', speciesId, branch, stage: `尖り ${i + 1}`, rim: true, node: R.edges[i] });
    for (let i = rim0[branch].r; i < rimOpen(st.pts[branch], B); i++) if (R.rims[i]) events.push({ kind: 'treeStage', speciesId, branch, stage: `縁 ${i + 1}`, rim: true, node: R.rims[i] });
  }
  // ブリッジ：隣り合う 2 つのゾーンが、両方とも伸びきった
  for (const br of openBridges(p, speciesId, B)) {
    if (!openBefore.has(br.id)) events.push({ kind: 'webBridge', speciesId, bridge: br.id, branch: br.a, stage: ZONE_SIZE + 1, node: def[br.a]?.[ZONE_SIZE] ?? null });
  }
  const at = B.skillTree.completeAt;
  if (!st.complete && BRANCH_IDS.every((b) => stageOfPoints(st.pts[b], B).stage >= at)) {
    st.complete = true;
    events.push({ kind: 'treeComplete', speciesId, node: def.complete ?? null });
  }
  events.push(...lapEvents(st, speciesId, def, lapBefore, B));
  return events;
}

// ---- 女の子の蜜室（2026-12-30。battle/combatGirlDomain.js）：開いているあいだ、その子のウェブが、ぜんぶ開いたことになる ----
const webFields = new WeakMap();   // セーブの続くデータ（p）→ Map（子 → 開いているノードの上乗せ）。セーブには残さない
/** 蜜室の力を入れる・切る。boost：もう開いているノードの効果を、さらに何周ぶん強くするか（null で切る） */
export function setWebField(p, speciesId, boost) {
  let m = webFields.get(p);
  if (!m) webFields.set(p, (m = new Map()));
  if (boost == null) m.delete(speciesId); else m.set(speciesId, boost);
}
export const clearWebField = (p) => { webFields.delete(p); };
export const webFieldOf = (p, speciesId) => webFields.get(p)?.get(speciesId) ?? null;

/** 蜜室の力：まだ開いていないノードは 1 周目の効果を、開いているノードは f 周ぶんの上乗せを */
function fieldEffects(p, def, st, speciesId, B, f) {
  const out = [];
  const add = (open, effects) => { out.push(...(open ? boostEffects(effects, f) : effects ?? [])); };
  for (const b of BRANCH_IDS) {
    const pts = st?.pts?.[b] ?? 0, stage = stageOfPoints(pts, B).stage, R = rimOf(speciesId, b), minor = minorsOf(speciesId)[b] ?? [];
    for (let i = 0; i < ZONE_SIZE; i++) add(i < stage, def[b]?.[i]?.effects);
    minor.forEach((n, i) => add(i < minorOpenCount(pts, B), n?.effects));
    for (let i = 0; i < OUTER_SIZE; i++) add(i < outerOpen(stage), webNodeOf(speciesId, b, ZONE_SIZE + 1 + i)?.effects);
    R.edges.forEach((n, i) => add(i < edgeOpen(pts, B), n?.effects));
    R.rims.forEach((n, i) => add(i < rimOpen(pts, B), n?.effects));
  }
  const joined = new Set(openBridges(p, speciesId, B));
  for (const br of BRIDGES) add(joined.has(br), def[br.a]?.[ZONE_SIZE]?.effects);
  add(Boolean(st?.complete), def.complete?.effects);
  return out;
}

/** ひらいた段と魔性の効果をすべて */
export function treeEffects(p, speciesId, B) {
  const def = treeDefOf(speciesId);
  const st = p?.skillTrees?.[speciesId];
  const field = webFieldOf(p, speciesId);
  if (!def || (!st && field == null)) return [];
  const out = field == null ? [] : fieldEffects(p, def, st, speciesId, B, field);
  if (!st) return out;
  for (const b of BRANCH_IDS) {
    const n = Math.min(ZONE_SIZE, stageOfPoints(st.pts?.[b] ?? 0, B).stage);   // ゾーン
    for (let i = 0; i < n; i++) out.push(...(def[b]?.[i]?.effects ?? []));   // ゾーン
    const m = minorOpenCount(st.pts?.[b] ?? 0, B);   // 小さなノード
    for (let i = 0; i < m; i++) out.push(...(minorsOf(speciesId)[b]?.[i]?.effects ?? []));
    const o = outerOpen(stageOfPoints(st.pts?.[b] ?? 0, B).stage);   // 外周
    for (let i = 0; i < o; i++) out.push(...(webNodeOf(speciesId, b, ZONE_SIZE + 1 + i)?.effects ?? []));
    const R = rimOf(speciesId, b);   // 尖り・縁（2026-12-20）
    for (let i = 0; i < edgeOpen(st.pts?.[b] ?? 0, B); i++) out.push(...(R.edges[i]?.effects ?? []));
    for (let i = 0; i < rimOpen(st.pts?.[b] ?? 0, B); i++) out.push(...(R.rims[i]?.effects ?? []));
  }
  for (const br of openBridges(p, speciesId, B)) out.push(...(def[br.a]?.[ZONE_SIZE]?.effects ?? []));   // ブリッジ
  if (st.complete) out.push(...(def.complete?.effects ?? []));   // 中央
  // 2 周目・3 周目：その周で開いたノードは、1 周目の効果をもう一段強くする。周の中央は、その周のごほうび
  const L = lapsCfg(B);
  for (let k = 2; k <= L.max; k++) {
    const f = k >= (L.lateFrom ?? Infinity) ? L.boostLate ?? L.boost : L.boost;   // 4 周目からは、上乗せが少し低め
    let any = false;
    for (const b of BRANCH_IDS) {
      const pts = st.pts?.[b] ?? 0;
      const raw = lapStageOf(pts, k, B).stage;
      const n = Math.min(ZONE_SIZE, raw);
      for (let i = 0; i < n; i++) out.push(...boostEffects(def[b]?.[i]?.effects, f));
      for (let i = 0; i < outerOpen(raw); i++) out.push(...boostEffects(webNodeOf(speciesId, b, ZONE_SIZE + 1 + i)?.effects, f));   // 外周
      const m = lapMinorOpen(pts, k, B);
      for (let i = 0; i < m; i++) out.push(...boostEffects(minorsOf(speciesId)[b]?.[i]?.effects, f));
      if (pts > lapStart(k, B)) {   // 尖り・縁
        const R = rimOf(speciesId, b);
        const local = lapLocal(pts, k, B);
        for (let i = 0; i < edgeOpen(local, B); i++) out.push(...boostEffects(R.edges[i]?.effects, f));
        for (let i = 0; i < rimOpen(local, B); i++) out.push(...boostEffects(R.rims[i]?.effects, f));
      }
      if (n || m) any = true;
    }
    if (!any) break;
    for (const br of lapBridges(st, k, B)) out.push(...boostEffects(def[br.a]?.[ZONE_SIZE]?.effects, f));
    if (lapDone(st, k, B)) out.push(...(lapReward(speciesId, k)?.effects ?? []));
  }
  out.push(...socketEffects(p, speciesId));   // 奪った力の枠（2026-11-29。周回では強くならない）
  return out;
}

// ---- 周回（2026-11-28。balance.skillTree.laps）：点は 1 周目からの通し。1 周目の 54 点の先が 2 周目、その先が 3 周目 ----
const lapsCfg = (B) => B.skillTree.laps ?? { max: 1, needMul: [1], boost: 0.5 };
const lapTotal = (B) => B.skillTree.stageNeed.reduce((a, b) => a + b, 0);
/** k 周目が始まる点（通し） */
export function lapStart(k, B) {
  let s = 0;
  for (let i = 1; i < k; i++) s += lapTotal(B) * (lapsCfg(B).needMul[i - 1] ?? 1);
  return s;
}
/** k 周目の中の点（1 周目の点にならした値。周の点は needMul 倍いるので、割って 1 周目と同じ段の目安で見る） */
function lapLocal(pts, k, B) {
  return Math.max(0, pts - lapStart(k, B)) / (lapsCfg(B).needMul[k - 1] ?? 1);
}
/** k 周目の段（0〜5） */
export function lapStageOf(pts, k, B) {
  return pts > lapStart(k, B) ? stageOfPoints(lapLocal(pts, k, B), B) : { stage: 0, next: null, from: 0 };
}
function lapMinorOpen(pts, k, B) {
  return pts > lapStart(k, B) ? minorOpenCount(lapLocal(pts, k, B), B) : 0;
}
function lapBridges(st, k, B) {
  const full = (b) => lapStageOf(st.pts?.[b] ?? 0, k, B).stage >= ZONE_SIZE + 1;
  return BRIDGES.filter((br) => full(br.a) && full(br.b));
}
function lapDone(st, k, B) {
  return BRANCH_IDS.every((b) => lapStageOf(st.pts?.[b] ?? 0, k, B).stage >= FULL(B));   // 2026-11-29：外周まで開いて、回り終える
}
/**
 * 倍率を重ねる（2026-12-31）：1 周目で開いたノードどうしは掛け合わせ、周の上乗せ（up の印）は足し合わせて、最後に 1 回だけ掛ける。
 *   前は、上乗せもぜんぶ掛け合わせていた。10 周で数百倍にふくらみ、よく育った子ほど速く育って、1 回の冒険で何周も進んでいた。
 *   1 より小さい倍率（間が短くなる など）は、足すと 0 を下回るので、これまでどおり掛ける
 */
export function stackMul(effects, test, value = (e) => e.value) {
  let m = 1, up = 0;
  for (const e of effects) {
    if (!test(e)) continue;
    const v = value(e) ?? 1;
    if (e.up && v > 1) up += v - 1; else m *= v;
  }
  return m * (1 + up);
}

/** 1 周目の効果を、もう一段（f 倍ぶん）強くした効果（up：周の上乗せの印）。技・flag・set は、くり返さない */
function boostEffects(effects, f) {
  const out = [];
  for (const e of effects ?? []) {
    if (e.kind === 'mul' || e.kind === 'skillMul' || e.kind === 'meterGain' || e.kind === 'ultMul') out.push({ ...e, value: 1 + (e.value - 1) * f });
    else if (e.kind === 'meterDrain') out.push({ ...e, per: e.per * f });
    else if (e.kind === 'pickMul') out.push({ ...e, value: 1 + (e.value - 1) * f });
    else if (e.kind === 'shot') out.push({ ...e, power: 1 + ((e.power ?? 1) - 1) * f, every: 1 - (1 - (e.every ?? 1)) * f, grow: (e.grow ?? 0) * f });
    else if (e.kind === 'spillAdd' || e.kind === 'pickReach') out.push({ ...e, add: e.add * f });
    else if (e.kind === 'onHit' || e.kind === 'defBreak') out.push({ ...e, chance: (e.chance ?? 1) * f });
    else if (e.kind === 'defPierce') out.push({ ...e, value: e.value * f });
    else if (e.kind === 'art') out.push({ ...e, power: 1 + ((e.power ?? 1) - 1) * f, speed: 1 + ((e.speed ?? 1) - 1) * f });
    else if (e.kind === 'talent') out.push(e);   // 素質：周ごとに、1 段（webTalents が数える）
    else if (e.kind === 'learn') out.push({ kind: 'art', art: e.art, power: 1 + 0.2 * f, speed: 1 + 0.1 * f });   // 習得：周では、その技が、少し強くなる
    else if (e.kind === 'cfg' && e.add != null) out.push({ ...e, add: e.add * f });
    else if (e.kind === 'cfg' && e.mul != null) out.push({ ...e, mul: 1 + (e.mul - 1) * f });
  }
  return out.map((e) => ({ ...e, up: true }));
}

/** 回り終えた周の数（0〜max）。1 周目の中央（魔性）で 1 */
export function lapsDone(p, speciesId, B) {
  const st = p?.skillTrees?.[speciesId];
  if (!st || !treeDefOf(speciesId)) return 0;
  let n = 0;
  for (let k = 1; k <= lapsCfg(B).max; k++) {
    if (k === 1 ? !(st.complete && BRANCH_IDS.every((b) => stageOfPoints(st.pts?.[b] ?? 0, B).stage >= FULL(B))) : !lapDone(st, k, B)) break;   // 1 周目：中央と外周
    n = k;
  }
  return n;
}

/** いまの周（1〜max）。回り終えた周の次（最後の周を回り終えたら max） */
export function treeLap(p, speciesId, B) {
  return Math.min(lapsCfg(B).max, lapsDone(p, speciesId, B) + 1);
}

/** 開いているブリッジ（隣り合う 2 つのゾーンが、両方とも伸びきったもの） */
export function openBridges(p, speciesId, B) {
  const st = p?.skillTrees?.[speciesId];
  if (!st) return [];
  const full = (b) => stageOfPoints(st.pts?.[b] ?? 0, B).stage >= ZONE_SIZE + 1;
  return BRIDGES.filter((br) => full(br.a) && full(br.b));
}

/** ノードの総数（ゾーン 3 × 大 4・小 4、ブリッジ 3、中央 1） */
export const WEB_NODE_TOTAL = BRANCH_IDS.length * (ZONE_SIZE * 2 + OUTER_SIZE + EDGE_SIZE + RIM_SIZE) + BRIDGES.length + 1;   // 外周（2026-11-29）を足して 34・尖りと縁（2026-12-20）を足して 55

/** 開いたノードの数（全体図の進み具合） */
export function webOpenCount(p, speciesId, B) {
  const st = p?.skillTrees?.[speciesId];
  if (!st) return 0;
  const zones = BRANCH_IDS.reduce((n, b) => { const s = stageOfPoints(st.pts?.[b] ?? 0, B).stage; return n + Math.min(ZONE_SIZE, s) + minorOpenCount(st.pts?.[b] ?? 0, B) + outerOpen(s) + edgeOpen(st.pts?.[b] ?? 0, B) + rimOpen(st.pts?.[b] ?? 0, B); }, 0);
  return zones + openBridges(p, speciesId, B).length + (st.complete ? 1 : 0);
}

/**
 * リアルタイムの遠距離攻撃の強さ（2026-11-29。battle/combatShots.js・投げキッスのバニー）：ウェブが進むほど、強く・短い間隔で。
 *   速さは変わらない。かわりに、育ち具合 grow（子ごとの育ち方：data/girlShots.js の grow。大きく・広く・2 連射・数・追いかける・耳に残る）
 *   開いたノードの割合・回り終えた周・外周の「遠くからの◯◯」（kind: 'shot'）
 * @returns {{ power: number, every: number, speed: number, grow: number }}
 */
export function webShot(p, speciesId, B) {
  const open = webFieldOf(p, speciesId) != null ? 1 : webOpenCount(p, speciesId, B) / WEB_NODE_TOTAL;
  const laps = lapsDone(p, speciesId, B);
  const effs = treeEffects(p, speciesId, B), isShot = (e) => e.kind === 'shot';
  let power = (1 + 0.5 * open + 0.12 * laps) * stackMul(effs, isShot, (e) => e.power);
  const every = (1 - 0.25 * open - 0.04 * laps) * stackMul(effs, isShot, (e) => e.every);
  let grow = 0.8 * open + 0.15 * laps;
  for (const e of effs) if (isShot(e)) grow += e.grow ?? 0;
  // ノードの効果（2026-11-29）：吸う量の強化は、遠距離攻撃の威力にも乗る。そのぶん、育ち具合も
  const dm = treeMul(p, speciesId, 'drain', B);
  power *= dm;
  grow += Math.max(0, dm - 1);
  return { power, every: Math.max(0.4, every), speed: 1, grow };
}

/** 連携に加われるか（ウェブで連携の接点が開いている：開いたノードが link.openNeed 以上。battle/combatLink.js） */
export function linkReadyOf(p, speciesId, B) {
  return webOpenCount(p, speciesId, B) >= B.link.openNeed;
}

/** 6 人の系統の中央のノード：系統の子たちの開いたノードの合計で、何段開いたか（{ level, total, next }）。中央の無い系統は null */
export function lineageCoreLevel(p, lineage, B) {
  const core = LINEAGE_CORES[lineage];
  if (!core) return null;
  const total = WEB_SLOTS.filter((sl) => sl.lineage === lineage && sl.id).reduce((n, sl) => n + webOpenCount(p, sl.id, B), 0);
  const level = core.at.filter((a) => total >= a).length;
  return { level, total, next: core.at[level] ?? null, max: core.at.length };
}

/** 倍率の効果（key）を重ねたもの */
export function treeMul(p, speciesId, key, B) {
  let m = stackMul(treeEffects(p, speciesId, B), (e) => e.kind === 'mul' && e.key === key);
  // 6 人の系統の中央のノード：系統の子すべての吸う量
  if (key === 'drain') {
    const lin = lineageOf(speciesId);
    const lv = lin ? lineageCoreLevel(p, lin, B)?.level ?? 0 : 0;
    if (lv > 0) m *= 1 + LINEAGE_CORES[lin].drainPer * lv;
    m *= knotDrainMul(p, speciesId, B);   // 三つ結び（2026-12-11）
  }
  return m;
}

/** 三つ結び（全体図の 3 人のすき間。battle/webWorldLayout.js）：3 人とも連携に加われると、3 人の吸う量 +knot.drainPer ずつ */
export function knotDrainMul(p, speciesId, B) {
  const per = B.link?.knot?.drainPer ?? 0;
  if (!per || !p) return 1;
  let n = 0;
  for (const k of knotsOf(speciesId)) if (k.ids.every((id) => linkReadyOf(p, id, B))) n += 1;
  return 1 + per * n;
}

/** その子だけのしくみが開いているか（flag の効果） */
export function treeFlag(p, speciesId, id, B) {
  return treeEffects(p, speciesId, B).some((e) => e.kind === 'flag' && e.id === id);
}

/** 目覚め（いちばん伸びた枝の段。魔性なら 6） */
export function awakenLevel(p, speciesId, B) {
  if (treeComplete(p, speciesId)) return 6;
  return Math.max(0, ...BRANCH_IDS.map((b) => branchStage(p, speciesId, b, B)));
}

/** ツリーで覚えた技 */
export function treeSkillsOf(p, speciesId, B) {
  return [...new Set(treeEffects(p, speciesId, B).filter((e) => e.kind === 'skill').map((e) => e.id))];
}

/**
 * 伸ばしたい枝：まだ最後の段に届いていない枝のうち、次の段まで（割合で）いちばん近いもの。
 * ツリーの無い子・最後の周を回り終えた子は null
 */
export function wantBranch(p, speciesId, B) {
  if (!treeDefOf(speciesId)) return null;
  // 周回：魔性のあとは、いまの周で伸ばしたい枝（最後の周を回り終えたら null）
  const done = lapsDone(p, speciesId, B);
  if (done >= lapsCfg(B).max) return null;
  const k = done + 1;
  let best = null;
  let bestLeft = Infinity;
  for (const b of BRANCH_IDS) {
    const raw = p?.skillTrees?.[speciesId]?.pts?.[b] ?? 0;
    const pts = k === 1 ? raw : lapLocal(raw, k, B);
    const s = k === 1 ? stageOfPoints(pts, B) : lapStageOf(raw, k, B);
    if (s.next == null) continue;
    const left = (s.next - pts) / Math.max(1e-9, s.next - s.from);
    if (left < bestLeft) { bestLeft = left; best = b; }
  }
  return best;
}

/** 画面用：枝ごとの点・段・次の段まで・段の一覧 */
export function treeView(p, speciesId, B) {
  const def = treeDefOf(speciesId);
  if (!def) return null;
  const st = p?.skillTrees?.[speciesId] ?? { pts: {}, complete: false };
  const branches = BRANCH_IDS.map((b) => {
    const pts = st.pts?.[b] ?? 0;
    const s = stageOfPoints(pts, B);
    return {
      id: b, label: def.branchNames?.[b] ?? null, pts, stage: s.stage, zoneStage: Math.min(ZONE_SIZE, s.stage), next: s.next, from: s.from,
      nodes: (def[b] ?? []).slice(0, ZONE_SIZE).map((node, i) => ({ ...node, got: i < s.stage })),   // ゾーンの大きなノード
      minors: (minorsOf(speciesId)[b] ?? []).map((node, i) => ({ ...node, got: pts >= minorNeed(i, B), need: minorNeed(i, B) })),   // 小さなノード
      outers: Array.from({ length: OUTER_SIZE }, (_, i) => webNodeOf(speciesId, b, ZONE_SIZE + 1 + i)).map((node, i) => (node ? { ...node, got: s.stage > ZONE_SIZE + 1 + i } : null)),   // 外周
      edges: rimOf(speciesId, b).edges.map((node, i) => ({ ...node, got: pts >= EDGE_NEED(B)[i], need: EDGE_NEED(B)[i] })),   // 尖り
      rims: rimOf(speciesId, b).rims.map((node, i) => ({ ...node, got: pts >= RIM_NEED(B)[i], need: RIM_NEED(B)[i] }))        // 縁
    };
  });
  const open = new Set(openBridges(p, speciesId, B).map((x) => x.id));
  const bridges = BRIDGES.map((br) => ({ ...br, node: def[br.a]?.[ZONE_SIZE] ?? null, open: open.has(br.id) }));
  const base = { branches, bridges, complete: Boolean(st.complete), completeNode: def.complete ?? null, favorite: def.favorite ?? [], sockets: socketsView(p, speciesId) };   // sockets：奪った力の枠
  // 周回：1 周目を回り終えたら、いまの周の進みを見せる（ノードの名前はそのまま。効果がもう一段強くなる）
  const done = lapsDone(p, speciesId, B);
  const lap = treeLap(p, speciesId, B);
  const L = lapsCfg(B);
  const lapInfo = { lap, lapsDone: done, lapMax: L.max, lapColor: LAP_COLORS[Math.min(done, LAP_COLORS.length - 1)], lapPrevColor: done ? LAP_COLORS[Math.min(done - 1, LAP_COLORS.length - 1)] : null };
  if (done < 1) return { ...base, ...lapInfo };
  const k = done >= L.max ? L.max : lap;   // 最後の周を回り終えたら、最後の周を見せる
  const tag = (n) => (n?.talent ? talentAt(n, k, B) : n ? { ...n, desc: `${n.desc}（${k} 周目：効果がもう一段強い）` } : n);
  const lapBranches = BRANCH_IDS.map((b) => {
    const pts = st.pts?.[b] ?? 0;
    const ls = lapStageOf(pts, k, B);
    const local = lapLocal(pts, k, B);
    return {
      id: b, label: def.branchNames?.[b] ?? null, pts: local, stage: ls.stage, zoneStage: Math.min(ZONE_SIZE, ls.stage), next: ls.next, from: ls.from,
      nodes: (def[b] ?? []).slice(0, ZONE_SIZE).map((node, i) => ({ ...tag(node), got: i < ls.stage })),
      minors: (minorsOf(speciesId)[b] ?? []).map((node, i) => ({ ...tag(node), got: local >= minorNeed(i, B), need: minorNeed(i, B) })),
      outers: Array.from({ length: OUTER_SIZE }, (_, i) => webNodeOf(speciesId, b, ZONE_SIZE + 1 + i)).map((node, i) => (node ? { ...tag(node), got: ls.stage > ZONE_SIZE + 1 + i } : null)),
      edges: rimOf(speciesId, b).edges.map((node, i) => ({ ...tag(node), got: pts > lapStart(k, B) && local >= EDGE_NEED(B)[i], need: EDGE_NEED(B)[i] })),
      rims: rimOf(speciesId, b).rims.map((node, i) => ({ ...tag(node), got: pts > lapStart(k, B) && local >= RIM_NEED(B)[i], need: RIM_NEED(B)[i] }))
    };
  });
  const lapOpen = new Set(lapBridges(st, k, B).map((x) => x.id));
  return { ...base, ...lapInfo, branches: lapBranches, bridges: BRIDGES.map((br) => ({ ...br, node: tag(def[br.a]?.[ZONE_SIZE] ?? null), open: lapOpen.has(br.id) })),
    centerGot: lapDone(st, k, B), centerNode: lapReward(speciesId, k) };   // complete は 1 周目の魔性のまま（図鑑の覚えた技など）
}

// ---- ウェブの汎用の効果（2026-11-28）：子ごとのコードを書かずに、データだけで、その子のしくみを伸ばす ----
//   { kind: 'cfg', path, add | mul | set }        その子のしくみの数値（balance.js の girls[子のID]）を変える（webCfg）
//   { kind: 'skillMul', skills: [...], value }    その技の吸う量（combatGirls.girlDrainMul）
//   { kind: 'meterGain', meter, value }           たまっていくもの（girlMeters）の溜まる量（girls/common.js の addMeter）
//   { kind: 'meterDrain', meter, per, max }       たまっていくものが多いほど、吸う量が増える（max で ×(1 + per)）
//   { kind: 'onHit', skills: [...] | 'any', status, turns, chance }   その子の技が当たると、主人公に一時状態（combatEnemy）

const cfgCache = new WeakMap();
const setPath = (o, path, fn) => {
  const keys = path.split('.');
  let cur = o;
  for (const k of keys.slice(0, -1)) cur = cur[k] ??= {};
  const last = keys.at(-1);
  cur[last] = fn(cur[last]);
};

/**
 * その子のしくみの数値に、ウェブの cfg の効果を重ねたもの（開いていなければ、balance.js のまま）。
 *   more：ほかの子のウェブの cfg も重ねる（双子は、二人で一つのしくみ）
 */
export function webCfg(p, speciesId, B, more = []) {
  const base = B.girls?.[speciesId];
  if (!base || !p) return base;
  const effs = [speciesId, ...more].flatMap((id) => treeEffects(p, id, B)).filter((e) => e.kind === 'cfg');
  if (!effs.length) return base;
  const key = `${speciesId}|${effs.map((e) => `${e.path}:${e.add ?? ''}:${e.mul ?? ''}:${e.set ?? ''}`).join(';')}`;
  let m = cfgCache.get(p);
  if (!m) cfgCache.set(p, (m = new Map()));
  const hit = m.get(key);
  if (hit && hit.base === base) return hit.val;
  const val = structuredClone(base);
  // min・max：重なっても、この範囲から出ない（周回で何度も強くなるので）
  const lim = (e, v) => Math.min(e.max ?? Infinity, Math.max(e.min ?? -Infinity, v));
  const ups = new Map();   // 周の上乗せの倍率：同じ数値のものを足し合わせて、最後に 1 回だけ掛ける（stackMul と同じ考え）
  for (const e of effs) {
    if (e.up && (e.mul ?? 1) > 1) { ups.set(e.path, [...(ups.get(e.path) ?? []), e]); continue; }
    setPath(val, e.path, (v) => lim(e, e.set != null ? e.set : ((v ?? 0) + (e.add ?? 0)) * (e.mul ?? 1)));
  }
  for (const [path, list] of ups) setPath(val, path, (v) => list.reduce((x, e) => lim(e, x), (v ?? 0) * (1 + list.reduce((s, e) => s + e.mul - 1, 0))));
  m.set(key, { base, val });
  return val;
}

// ---- まき散らしの効果（2026-11-29。外周。battle/combatSpill.js） ----
/** ウェブでこぼれ技になった技 */
export function webSpillSkills(p, speciesId, B) {
  const out = new Set();
  for (const e of treeEffects(p, speciesId, B)) if (e.kind === 'spillSkill') for (const s of e.skills) out.add(s);
  return out;
}
const sumAdd = (p, speciesId, kind, B) => treeEffects(p, speciesId, B).filter((e) => e.kind === kind).reduce((n, e) => n + (e.add ?? 0), 0);
/** こぼれ技でこぼれる量の上乗せ（つぶん。端数は確率） */
export function webSpillAdd(p, speciesId, B) { return sumAdd(p, speciesId, 'spillAdd', B); }
/** 拾ったときの育ち方の倍率 */
export function webPickMul(p, speciesId, B) {
  return stackMul(treeEffects(p, speciesId, B), (e) => e.kind === 'pickMul');
}
/** こぼれに気づくマス数の上乗せ */
export function webPickReach(p, speciesId, B) { return Math.round(sumAdd(p, speciesId, 'pickReach', B)); }

/** その技の吸う量の倍率（skillMul） */
export function webSkillMul(p, speciesId, skillId, B) {
  return stackMul(treeEffects(p, speciesId, B), (e) => e.kind === 'skillMul' && e.skills.includes(skillId));
}

/** たまっていくものの、溜まる量の倍率（meterGain。メーターの名前の頭が、その子の ID） */
export function webMeterGain(p, meterKey, B) {
  const id = String(meterKey).split('.')[0];
  return stackMul(treeEffects(p, id, B), (e) => e.kind === 'meterGain' && e.meter === meterKey);
}

/** 周ごとの様子（段・ブリッジ・中央）を写しておく（点を足す前と後で比べる） */
function lapSnapshot(st, B) {
  const out = {};
  for (let k = 2; k <= lapsCfg(B).max; k++) {
    out[k] = { stages: Object.fromEntries(BRANCH_IDS.map((b) => [b, Math.min(ZONE_SIZE, lapStageOf(st.pts?.[b] ?? 0, k, B).stage)])), raw: Object.fromEntries(BRANCH_IDS.map((b) => [b, lapStageOf(st.pts?.[b] ?? 0, k, B).stage])), bridges: new Set(lapBridges(st, k, B).map((x) => x.id)), done: lapDone(st, k, B) };
  }
  return out;
}

/** 2 周目・3 周目で開いたノード・ブリッジ・中央の知らせ（treeStage・webBridge に lap が付く。周の中央は lapComplete） */
function lapEvents(st, speciesId, def, before, B) {
  const after = lapSnapshot(st, B);
  const events = [];
  for (const [k, a] of Object.entries(after)) {
    const lap = Number(k);
    const b0 = before[lap];
    for (const b of BRANCH_IDS) for (let s = b0.stages[b] + 1; s <= a.stages[b]; s++) events.push({ kind: 'treeStage', speciesId, lap, branch: b, stage: s, node: def[b]?.[s - 1] ?? null });
    for (const b of BRANCH_IDS) for (let s = Math.max(b0.raw[b], ZONE_SIZE + 1) + 1; s <= a.raw[b]; s++) events.push({ kind: 'treeStage', speciesId, lap, branch: b, stage: s, outer: true, node: webNodeOf(speciesId, b, s - 1) });
    for (const br of BRIDGES) if (a.bridges.has(br.id) && !b0.bridges.has(br.id)) events.push({ kind: 'webBridge', speciesId, lap, bridge: br.id, branch: br.a, stage: ZONE_SIZE + 1, node: def[br.a]?.[ZONE_SIZE] ?? null });
    if (a.done && !b0.done) events.push({ kind: 'lapComplete', speciesId, lap, node: lapReward(speciesId, lap) });
  }
  return events;
}

/** 周ごとの、開いたノードの色（1 周目 赤・2 周目 桃色・3 周目 金。回り終えた周の数で） */
// 2026-11-29：10 周まで（4 周目から 水色・若草・紫・橙・白・濃い桃・淡い金）
export const LAP_COLORS = ['#ff2a3d', '#ff5fd2', '#ffd36b', '#7fd8ff', '#9fffb8', '#b46bff', '#ff9a4a', '#ffffff', '#ff4f9a', '#ffe9a0', '#ffe9a0'];

// ---- 素質（2026-12-31。data/girlTalents.js・battle/combatTalents.js） ----
const talentCache = new WeakMap();   // セーブの続くデータ（p）→ Map（子 → { key, val }）
const NO_TALENTS = Object.freeze({ lv: Object.freeze({}), plus: new Set() });
const PLUS_AT = 1.25;   // 吸う量がこれだけ増えた技は、名前に「＋」
/** その子の素質の段 lv: { 素質: 1〜3 } と、名前に「＋」が付く技 plus: Set。点が変わるまで、覚えておく */
export function webTalents(p, speciesId, B) {
  const st = p?.skillTrees?.[speciesId], field = webFieldOf(p, speciesId);
  if (!st && field == null) return NO_TALENTS;
  let m = talentCache.get(p);
  if (!m) talentCache.set(p, (m = new Map()));
  const key = `${BRANCH_IDS.map((b) => st?.pts?.[b] ?? 0).join(',')}|${Boolean(st?.complete)}|${field ?? ''}`;
  const hit = m.get(speciesId);
  if (hit?.key === key) return hit.val;
  const lv = {}, effs = treeEffects(p, speciesId, B), skills = new Set();
  for (const e of effs) {
    if (e.kind === 'talent') lv[e.id] = Math.min(TALENT_MAX, (lv[e.id] ?? 0) + 1);
    else if (e.kind === 'skillMul') for (const s of e.skills) skills.add(s);
  }
  const val = { lv, plus: new Set([...skills].filter((s) => stackMul(effs, (e) => e.kind === 'skillMul' && e.skills.includes(s)) >= PLUS_AT)) };
  m.set(speciesId, { key, val });
  return val;
}
/** 素質のノードの、k 周目の見せ方（2 周目からは、名前に II・III） */
function talentAt(n, k, B) {
  if (!n?.talent) return n;
  const lv = Math.min(TALENT_MAX, k);
  return { ...n, name: lv > 1 ? `${n.name} ${TALENT_ROMAN[lv]}` : n.name, desc: talentDesc(n.talent, lv, B) };
}

// ---- 習った技（2026-12-20。縁のいちばん遠いノード。data/girlWebRim.js）：遠隔耳舐め魔法 lick・金的 kick・もみほぐし knead ----
const artCache = new WeakMap();
/** その子の、ウェブで習った技と、技の強さ：{ learned: Set, lick: { power, speed }, kick: …, knead: … }。点が変わるまで、覚えておく */
export function webArts(p, speciesId, B) {
  const st = p?.skillTrees?.[speciesId];
  if (!st) return NO_ARTS;
  const key = `${BRANCH_IDS.map((b) => st.pts?.[b] ?? 0).join(',')}|${webFieldOf(p, speciesId) ?? ''}`;
  const hit = artCache.get(st);
  if (hit && hit.key === key) return hit.val;
  const effs = treeEffects(p, speciesId, B), art = (id) => { const is = (e) => e.kind === 'art' && e.art === id; return { power: stackMul(effs, is, (e) => e.power), speed: stackMul(effs, is, (e) => e.speed) }; };
  const val = { learned: new Set(effs.filter((e) => e.kind === 'learn').map((e) => e.art)), lick: art('lick'), kick: art('kick'), knead: art('knead') };
  artCache.set(st, { key, val });
  return val;
}
const NO_ARTS = Object.freeze({ learned: new Set(), lick: { power: 1, speed: 1 }, kick: { power: 1, speed: 1 }, knead: { power: 1, speed: 1 } });
/** その子が、ウェブで、その技を習ったか */
export function webLearned(p, speciesId, art, B) {
  return webArts(p, speciesId, B).learned.has(art);
}
