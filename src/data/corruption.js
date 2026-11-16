// File: src/data/corruption.js
// 堕ち度：その冒険の中で、どれだけ堕ちたか（0〜5）。ハートの刻印（画面左のハート5つ）で見せ、
// 段階が上がるほど BGM が甘く変わり、画面の縁がうっすら桃色に染まる。
//   ・ダンジョンに入るたびに 0 に戻る（resetFall）
//   ・絶頂するたびに 1 段上がる（raiseFall。上限 5）
//   ・段が深いほど、吸われる量・一度に吸われる上限・絶頂で減る HP が増える（battle/combatClimax.js・balance.fall）
//   ・堕ち度 5 でも、絶頂で HP は 1 より下がらない（負けるのは、あきらめて身を任せたときだけ）
// 保存先は persistent.runFall（いまの段）と persistent.maxFall（これまでの最高。拠点の交換所・堕落の祝福）。
export const CORRUPTION = {
  max: 5,
  names: ['', '揺らぎ', '甘え', '溺れ', '虜', '堕落'],
  colors: ['#ffd6ec', '#ffb3d9', '#ff7ac0', '#ff4fa3', '#e0207f', '#b0005a']
};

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
}

/** 堕ち度を n 段上げる（下げる）。変わった段数を返す */
export function shiftCorruption(persistent, delta) {
  const before = fallLevelOf(persistent);
  persistent.runFall = Math.max(0, Math.min(CORRUPTION.max, before + Math.round(delta)));
  persistent.maxFall = Math.max(persistent.maxFall ?? 0, persistent.runFall);
  return persistent.runFall - before;
}

/** 絶頂した：1 段上がる。上がった段数（0 か 1）を返す */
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
  return { points: level, level, fill: 0, mood: level / CORRUPTION.max };
}
