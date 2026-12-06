// File: src/data/corruption.js
// 堕ち度：その冒険の中で、どれだけ自分から負けようとしたか（0〜5）。ハートの刻印（画面左のハート5つ）で見せ、
// 段階が上がるほど BGM が甘く変わり、画面の縁がうっすら桃色に染まる。
//   ・ダンジョンに入るたびに 0 に戻る（resetFall）
//   ・2026-12-06：絶頂では上がらない。自分から負けに向かうたび（誘いに乗る・こすり合わせの間に入る・像の投げキッスをよけない など）、
//     点（persistent.runFallPts）がたまり、CORRUPTION.pts の境を越えると 1 段上がる（addFallPts。battle/combatClimax.selfLoss）
//   ・段が深いほど、吸われる量・一度に吸われる上限・絶頂で減る HP が増える（battle/combatClimax.js・balance.fall）
//   ・絶頂で HP が 0 になったら敗北
// 保存先は persistent.runFall（いまの段）と persistent.maxFall（これまでの最高。拠点の交換所・堕落の祝福）。
export const CORRUPTION = {
  max: 5,
  names: ['', '揺らぎ', '甘え', '溺れ', '虜', '堕落'],
  colors: ['#ffd6ec', '#ffb3d9', '#ff7ac0', '#ff4fa3', '#e0207f', '#b0005a'],
  pts: [0, 3, 8, 15, 24, 36]   // 2026-12-06：その段に届く点（自分から負けに向かった重さの合計。数値は仮）
};
const ptsOf = (lv) => CORRUPTION.pts[Math.max(0, Math.min(CORRUPTION.max, lv))] ?? 0;

/** いまの段（0〜5） */
export function fallLevelOf(persistent) {
  return Math.max(0, Math.min(CORRUPTION.max, Math.round(persistent?.runFall ?? 0)));
}

/** これまでに届いた、いちばん深い段（拠点の交換所・堕落の祝福） */
export function bestFallLevel(persistent) {
  return Math.max(fallLevelOf(persistent), Math.min(CORRUPTION.max, persistent?.maxFall ?? 0));
}

/** ダンジョンに入った：0 に戻る */
export function resetFall(persistent) {
  persistent.runFall = 0;
  persistent.runFallPts = 0;
}

/** 自分から負けに向かった（2026-12-06）：点を足す。上がった段数を返す */
export function addFallPts(persistent, n) {
  if (!(n > 0)) return 0;
  const before = fallLevelOf(persistent);
  persistent.runFallPts = Math.max(ptsOf(before), Number(persistent.runFallPts) || 0) + n;
  let lv = before;
  while (lv < CORRUPTION.max && persistent.runFallPts >= ptsOf(lv + 1)) lv += 1;
  if (lv === before) return 0;
  persistent.runFall = lv;
  persistent.maxFall = Math.max(persistent.maxFall ?? 0, lv);
  return lv - before;
}

/** 堕ち度を n 段上げる（下げる）。変わった段数を返す */
export function shiftCorruption(persistent, delta) {
  const before = fallLevelOf(persistent);
  persistent.runFall = Math.max(0, Math.min(CORRUPTION.max, before + Math.round(delta)));
  persistent.maxFall = Math.max(persistent.maxFall ?? 0, persistent.runFall);
  persistent.runFallPts = ptsOf(persistent.runFall);   // 2026-12-06：段を直接動かしたら、点もその段の始まりに
  return persistent.runFall - before;
}

/** 1 段上げる（2026-12-06：絶頂では、もう呼ばない）。上がった段数（0 か 1）を返す */
export function raiseFall(persistent) {
  return shiftCorruption(persistent, 1);
}

/** 醒めることは無くなった（ダンジョンに入るときだけ 0 に戻る）。昔の呼び出しのため */
export function decayCorruption() {
  return 0;
}

// { level 0〜5, fill 次の段までの進み（段は絶頂 1 回ずつなので 0）, mood 全体の深さ 0〜1 }
export function corruptionState(persistent) {
  const level = fallLevelOf(persistent);
  const pts = Math.max(ptsOf(level), Number(persistent?.runFallPts) || 0);
  const fill = level >= CORRUPTION.max ? 0 : Math.max(0, Math.min(1, (pts - ptsOf(level)) / Math.max(1, ptsOf(level + 1) - ptsOf(level))));   // 次の段までの進み（2026-12-06）
  return { points: pts, level, fill, mood: Math.min(1, (level + fill) / CORRUPTION.max) };
}
