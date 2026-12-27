// File: src/battle/climax/common.js
// 同じ組のファイルが、一緒に使う定数と小さな関数
/** 経験値ドレインが主体の技か（経験値を吸う割合が、MP を吸う割合より多い） */
export function expFocusOf(nums) {
  const exp = nums?.expRate ?? 0;
  return exp >= 0.04 && exp >= (nums?.mpRate ?? 0);
}
