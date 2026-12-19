// File: src/ui/room3dKit.js
// 屋敷の部屋ごとの立体の描き分け（2026-12-03。書庫 library3d・大浴場 bath3d）で使う、共通の小道具
//   部屋の種類ごとの判定（その種類の部屋の床・壁か）と、立体の箱・影・絵のキャッシュ
import { TILE } from '../dungeon/generate.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる

export const hash = (x, y, k = 0) => {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(k + 1, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// ---------------- 部屋 ----------------
const roomCache = new WeakMap();
/** その階の、ある種類の部屋（mansion.rooms のうち kind が同じもの） */
export function roomsOfKind(exp, kind) {
  const m = exp?.mansion;
  if (!m) return [];
  let o = roomCache.get(m);
  if (!o) { o = {}; roomCache.set(m, o); }
  return (o[kind] ??= (m.rooms ?? []).filter((r) => r.kind === kind));
}
export function roomOfKindAt(exp, kind, x, y) {
  return roomsOfKind(exp, kind).find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) ?? null;
}
const openNear = (map, x, y) => {
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < map.w && ny < map.h && map.tiles[ny * map.w + nx] !== TILE.WALL) return true;
  }
  return false;
};
/** 床に面した壁か（となり・ななめに床） */
export const wallFacesFloor = openNear;
/** その種類の部屋を囲む壁（となり・ななめに、その部屋の床がある壁） */
export function wallOfKindAt(exp, map, kind, x, y) {
  if (!roomsOfKind(exp, kind).length) return false;
  // 2026-12-03：すぐ南が、その部屋の中（壁ぞいの調理台などの、奥の壁。床に、となりあっていない）
  if (y + 1 < map.h && map.tiles[y * map.w + x] === TILE.WALL && roomOfKindAt(exp, kind, x, y + 1)) return true;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || map.tiles[ny * map.w + nx] === TILE.WALL) continue;
    if (roomOfKindAt(exp, kind, nx, ny)) return true;
  }
  // 2026-12-03：その部屋をまるごと広げた階（theme）では、通路の壁も、その部屋の壁
  return exp?.mansion?.theme === kind && openNear(map, x, y);
}

// ---------------- 絵のキャッシュ ----------------
const art = gpuCache(new Map());
/** 一度だけ描いて取っておく絵（w × h）。key が同じなら、同じ絵 */
export function cachedArt(key, w, h, fn) {
  let c = art.get(key);
  if (c) return c;
  if (typeof document === 'undefined') return null;
  c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'), w, h);
  art.set(key, c);
  return c;
}

// ---------------- 立体のしくみ ----------------
const quad = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); };
/** 箱（x0..x1 × y0..y1 × h0..h1）：見える面だけ（上・手前・横） */
export function box(g, P, x0, y0, x1, y1, h0, h1, top, front, side, sideDark = side) {
  const G = (x, y, h) => P.ground(x, y, h);
  if (P.tx < x0 && side) quad(g, [G(x0, y0, h1), G(x0, y1, h1), G(x0, y1, h0), G(x0, y0, h0)], side);
  if (P.tx > x1 && sideDark) quad(g, [G(x1, y0, h1), G(x1, y1, h1), G(x1, y1, h0), G(x1, y0, h0)], sideDark);
  if (front) quad(g, [G(x0, y1, h1), G(x1, y1, h1), G(x1, y1, h0), G(x0, y1, h0)], front);
  if (top) quad(g, [G(x0, y0, h1), G(x1, y0, h1), G(x1, y1, h1), G(x0, y1, h1)], top);
}
/** 足もとの影 */
export function shadowEllipse(g, P, cx, cy, rx, ry, a = 0.3) {
  const q = P.ground(cx, cy);
  g.fillStyle = `rgba(20,8,14,${a})`;
  g.beginPath(); g.ellipse(q.x, q.y, rx * q.s, ry * q.s, 0, 0, Math.PI * 2); g.fill();
}

/** 小さなハート（部屋の飾り。2026-12-20：15 の部屋に同じ物があったので、ここへ） */
export function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.fill();
}
