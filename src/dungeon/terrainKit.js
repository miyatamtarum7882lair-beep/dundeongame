// File: src/dungeon/terrainKit.js
// 街区を作る道具（繁華街・東洋の町・学園で共通）：床がつながっているか・試しに置く・四角や線を掘る・つながらない床を壁にもどす
import { TILE, DECO } from './tiles.js';
import { bfsDistances } from './gridMath.js';

/** 床が、ぜんぶつながっているか */
export function floorConnected(w, h, tiles) {
  const walk = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;
  let s = -1;
  let total = 0;
  for (let k = 0; k < tiles.length; k++) {
    if (tiles[k] === TILE.WALL) continue;
    total += 1;
    if (s < 0) s = k;
  }
  if (s < 0) return true;
  const dist = bfsDistances(w, h, walk, s % w, Math.floor(s / w));
  let n = 0;
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && dist[k] >= 0) n += 1;
  return n === total;
}

/** 書き換えてみて、床がつながらなくなったら戻す（fn(set)。set(x, y, tile, deco)）。成功したら true */
export function tryEdit(w, h, tiles, deco, fn) {
  const undo = [];
  const set = (x, y, t, d) => {
    if (x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1) return;
    const k = y * w + x;
    undo.push([k, tiles[k], deco[k]]);
    tiles[k] = t;
    deco[k] = d;
  };
  if (fn(set) === false || !floorConnected(w, h, tiles)) {
    for (let i = undo.length - 1; i >= 0; i--) { const [k, t, d] = undo[i]; tiles[k] = t; deco[k] = d; }
    return false;
  }
  return true;
}

export function tools(w, h, tiles, deco) {
  const inside = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1;
  const carve = (x, y, d = DECO.NONE) => {
    if (!inside(x, y)) return;
    tiles[y * w + x] = TILE.FLOOR;
    deco[y * w + x] = d;
  };
  const wall = (x, y, d = DECO.NONE) => {
    if (!inside(x, y)) return;
    tiles[y * w + x] = TILE.WALL;
    deco[y * w + x] = d;
  };
  const isFloor = (x, y) => inside(x, y) && tiles[y * w + x] !== TILE.WALL;
  const rect = (x0, y0, rw, rh, d) => { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) carve(x, y, d); };
  // L 字の道（幅 cw）。すでに床のマスの飾りは変えない
  const road = (a, b, cw, d, rnd) => {
    const put = (x, y) => { for (let i = 0; i < cw; i++) for (let j = 0; j < cw; j++) if (!isFloor(x + i, y + j)) carve(x + i, y + j, d); };
    const hFirst = rnd() < 0.5;
    const mid = hFirst ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
    for (const [p, q] of [[a, mid], [mid, b]]) {
      for (let x = Math.min(p.x, q.x); x <= Math.max(p.x, q.x); x++) put(x, p.y);
      for (let y = Math.min(p.y, q.y); y <= Math.max(p.y, q.y); y++) put(q.x, y);
    }
  };
  return { inside, carve, wall, isFloor, rect, road };
}

/** (sx, sy) から行けない床を、壁に戻す */
export function pruneFrom(w, h, tiles, deco, sx, sy) {
  if (tiles[sy * w + sx] === TILE.WALL) {
    for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL) { sx = k % w; sy = Math.floor(k / w); break; }
  }
  const dist = bfsDistances(w, h, (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL, sx, sy);
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && dist[k] < 0) { tiles[k] = TILE.WALL; deco[k] = DECO.NONE; }
}
