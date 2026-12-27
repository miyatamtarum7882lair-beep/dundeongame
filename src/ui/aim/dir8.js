// File: src/ui/aim/dir8.js
// 画面の向き → 8 方向
export const DIRS8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];   // 右から時計回り（画面の角度の順）

/** 画面の向き (vx, vy) → 8 方向 */
export function dir8(vx, vy) {
  if (!vx && !vy) return null;
  const a = Math.atan2(vy, vx);
  const i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  const [dx, dy] = DIRS8[i];
  return { dx, dy };
}
