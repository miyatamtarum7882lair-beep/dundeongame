// File: src/battle/skillTree.js
// 敵ごとのスキルツリーの計算（画面に依存しない）。ツリーの中身は data/skillTrees.js、数値は balance.js の skillTree。
//   保存：persistent.skillTrees[子のID] = { pts: { charm, cruel, tease }, complete }（ゲームをまたいで残る）
//   段は点の累計で決まる（stageNeed を順に足した値に届いたら、その段）
import { SKILL_TREES, BRANCH_IDS, BRIDGES, ZONE_SIZE, MINOR_NODES } from '../data/skillTrees.js';
import { LINEAGE_CORES, WEB_SLOTS, lineageOf } from '../data/lineages.js';

export function treeDefOf(speciesId) {
  return SKILL_TREES[speciesId] ?? null;
}

/** その子のツリーの保存（無ければ作る） */
export function treeState(p, speciesId) {
  p.skillTrees ??= {};
  const st = (p.skillTrees[speciesId] ??= { pts: {}, complete: false });
  st.pts ??= {};
  for (const b of BRANCH_IDS) st.pts[b] = Math.max(0, Number(st.pts[b]) || 0);
  return st;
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
 * 点を足す。上がった段と、完全体になったかを返す（ツリーの無い子は何もしない）
 * @returns {Array<{kind:'treeStage', speciesId, branch, stage, node} | {kind:'treeComplete', speciesId, node}>}
 */
export function addTreePoints(p, speciesId, points, B) {
  const def = treeDefOf(speciesId);
  if (!def) return [];
  const st = treeState(p, speciesId);
  const events = [];
  const openBefore = new Set(openBridges(p, speciesId, B).map((x) => x.id));
  for (const [branch, n] of Object.entries(points ?? {})) {
    if (!BRANCH_IDS.includes(branch) || !(n > 0)) continue;
    const before = Math.min(ZONE_SIZE, stageOfPoints(st.pts[branch], B).stage);
    st.pts[branch] = Math.round((st.pts[branch] + n) * 100) / 100;
    const after = Math.min(ZONE_SIZE, stageOfPoints(st.pts[branch], B).stage);
    for (let s = before + 1; s <= after; s++) events.push({ kind: 'treeStage', speciesId, branch, stage: s, node: def[branch]?.[s - 1] ?? null });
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
  return events;
}

/** ひらいた段と完全体の効果をすべて */
export function treeEffects(p, speciesId, B) {
  const def = treeDefOf(speciesId);
  const st = p?.skillTrees?.[speciesId];
  if (!def || !st) return [];
  const out = [];
  for (const b of BRANCH_IDS) {
    const n = Math.min(ZONE_SIZE, stageOfPoints(st.pts?.[b] ?? 0, B).stage);   // ゾーン
    for (let i = 0; i < n; i++) out.push(...(def[b]?.[i]?.effects ?? []));   // ゾーン
    const m = minorOpenCount(st.pts?.[b] ?? 0, B);   // 小さなノード
    for (let i = 0; i < m; i++) out.push(...(MINOR_NODES[b]?.[i]?.effects ?? []));
  }
  for (const br of openBridges(p, speciesId, B)) out.push(...(def[br.a]?.[ZONE_SIZE]?.effects ?? []));   // ブリッジ
  if (st.complete) out.push(...(def.complete?.effects ?? []));   // 中央
  return out;
}

/** 開いているブリッジ（隣り合う 2 つのゾーンが、両方とも伸びきったもの） */
export function openBridges(p, speciesId, B) {
  const st = p?.skillTrees?.[speciesId];
  if (!st) return [];
  const full = (b) => stageOfPoints(st.pts?.[b] ?? 0, B).stage >= ZONE_SIZE + 1;
  return BRIDGES.filter((br) => full(br.a) && full(br.b));
}

/** ノードの総数（ゾーン 3 × 大 4・小 4、ブリッジ 3、中央 1） */
export const WEB_NODE_TOTAL = BRANCH_IDS.length * ZONE_SIZE * 2 + BRIDGES.length + 1;

/** 開いたノードの数（全体図の進み具合） */
export function webOpenCount(p, speciesId, B) {
  const st = p?.skillTrees?.[speciesId];
  if (!st) return 0;
  const zones = BRANCH_IDS.reduce((n, b) => n + Math.min(ZONE_SIZE, stageOfPoints(st.pts?.[b] ?? 0, B).stage) + minorOpenCount(st.pts?.[b] ?? 0, B), 0);
  return zones + openBridges(p, speciesId, B).length + (st.complete ? 1 : 0);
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

/** 倍率の効果（key）を掛け合わせたもの */
export function treeMul(p, speciesId, key, B) {
  let m = 1;
  for (const e of treeEffects(p, speciesId, B)) if (e.kind === 'mul' && e.key === key) m *= e.value;
  // 6 人の系統の中央のノード：系統の子すべての吸う量
  if (key === 'drain') {
    const lin = lineageOf(speciesId);
    const lv = lin ? lineageCoreLevel(p, lin, B)?.level ?? 0 : 0;
    if (lv > 0) m *= 1 + LINEAGE_CORES[lin].drainPer * lv;
  }
  return m;
}

/** その子だけのしくみが開いているか（flag の効果） */
export function treeFlag(p, speciesId, id, B) {
  return treeEffects(p, speciesId, B).some((e) => e.kind === 'flag' && e.id === id);
}

/** 目覚め（いちばん伸びた枝の段。完全体なら 6） */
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
 * ツリーの無い子・完全体の子は null
 */
export function wantBranch(p, speciesId, B) {
  if (!treeDefOf(speciesId) || treeComplete(p, speciesId)) return null;
  let best = null;
  let bestLeft = Infinity;
  for (const b of BRANCH_IDS) {
    const pts = p?.skillTrees?.[speciesId]?.pts?.[b] ?? 0;
    const s = stageOfPoints(pts, B);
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
      minors: (MINOR_NODES[b] ?? []).map((node, i) => ({ ...node, got: pts >= minorNeed(i, B), need: minorNeed(i, B) }))   // 小さなノード
    };
  });
  const open = new Set(openBridges(p, speciesId, B).map((x) => x.id));
  const bridges = BRIDGES.map((br) => ({ ...br, node: def[br.a]?.[ZONE_SIZE] ?? null, open: open.has(br.id) }));
  return { branches, bridges, complete: Boolean(st.complete), completeNode: def.complete ?? null, favorite: def.favorite ?? [] };
}
