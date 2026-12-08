// File: src/ui/webProgress.js
// スキルウェブの「進み」を数える（2026-12-09）。戦闘の小さな知らせ（webProgressToast.js）と、冒険の終わりの全体図（webRecapView.js）で共通
//   ノードの位置は、いつも layoutFor（子の ID）と WEB_WORLD（lineages.js の席）から取る。並べ方を変えても、そのまま動く
//   snapshot：いま開いているノードの ID と、回り終えた周。diff：その間に開いたノード（周をまたいだら、新しい周のノード）
import { treeView, lapsDone } from '../battle/skillTree.js';
import { SKILL_TREES } from '../data/skillTrees.js';
import { layoutFor, webNodeInfo } from './webDraw.js';

/** 進みに数えるノード（奪った力の枠・レアスキルは、ウェブの伸びではないので除く） */
const counted = (n) => n.kind !== 'socket' && n.kind !== 'rare';

/** 1 周分のノードの数（その子のウェブの形から） */
export function webLapSize(speciesId) {
  return layoutFor(speciesId).nodes.filter(counted).length;
}

/** いま開いているノード { laps, ids }（ウェブの無い子は null） */
export function webSnapshot(p, speciesId, B) {
  if (!SKILL_TREES[speciesId]) return null;
  const view = treeView(p, speciesId, B);
  if (!view) return null;
  const L = layoutFor(speciesId);
  const ids = L.nodes.filter((n) => counted(n) && webNodeInfo(view, n.id, speciesId)?.got).map((n) => n.id);
  return { laps: lapsDone(p, speciesId, B), ids };
}

/** 全員分 { [子のID]: snapshot } */
export function webSnapshotAll(p, B) {
  const out = {};
  for (const id of Object.keys(SKILL_TREES)) {
    const s = webSnapshot(p, id, B);
    if (s) out[id] = s;
  }
  return out;
}

/**
 * 進んだ分。fresh：新しく光るノードの ID（いまの絵の上で）・gained：進んだノードの数（周をまたいだ分も数える）
 *   before が無い（はじめて見る子）：何も開いていなかったとみなす
 */
export function webDiff(before, after, speciesId) {
  if (!after) return { fresh: [], gained: 0, lapUp: 0 };
  const b = before ?? { laps: 0, ids: [] };
  const lapUp = Math.max(0, (after.laps ?? 0) - (b.laps ?? 0));
  if (lapUp > 0) {
    const size = webLapSize(speciesId);
    return { fresh: [...after.ids], gained: Math.max(0, size * lapUp - b.ids.length + after.ids.length), lapUp };
  }
  const had = new Set(b.ids);
  const fresh = after.ids.filter((id) => !had.has(id));
  return { fresh, gained: fresh.length, lapUp: 0 };
}

/** 進みの合計（周をまたいだ分も、1 周 = ノードの数として足す）：全体図の数字に使う */
export function webTotalOf(snap, speciesId) {
  if (!snap) return 0;
  return (snap.laps ?? 0) * webLapSize(speciesId) + snap.ids.length;
}

/** 新しく光るノードを、中央に近い順に（糸が中央から外へ伸びていくように見せる） */
export function orderFromCenter(speciesId, ids) {
  const L = layoutFor(speciesId);
  return [...ids].sort((a, c) => Math.hypot(L.byId[a]?.x ?? 0, L.byId[a]?.y ?? 0) - Math.hypot(L.byId[c]?.x ?? 0, L.byId[c]?.y ?? 0));
}
