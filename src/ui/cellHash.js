// File: src/ui/cellHash.js
// マス（x, y）ごとに、いつも同じ 0〜1 を返す（床の模様・物の置き方・ゆらぎの位相）。
//   式が 3 つあるのは、作った時期がちがうから。式を変えると、マップの見た目（草の並び・窓の明かりなど）が変わるので、そろえずに残す
/** 2026-12-15 から（学園・東洋の町・町の壁）。これから作る物は、これを使う */
export const hash = (x, y, k = 0) => {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(k | 0, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** 歓楽街の町なみ */
export const hashStreet = (x, y, k = 0) => {
  let n = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** 屋敷の部屋（ui/room3dKit.js を使う部屋） */
export const hashRoom = (x, y, k = 0) => {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(k + 1, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
