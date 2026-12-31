// File: src/battle/rewardPoints.js
// 途中で閉じても獲得分は残し、結果には今回増えた分だけを両替も含めて一度に出す。
export function earnRp({ persistent, currentRun }, amount) {
  if (!(amount > 0)) return;
  persistent.rp = (persistent.rp ?? 0) + amount;
  currentRun.earnedRp = (currentRun.earnedRp ?? 0) + amount;
}
