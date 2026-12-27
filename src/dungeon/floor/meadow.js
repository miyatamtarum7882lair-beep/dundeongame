// File: src/dungeon/floor/meadow.js
// 階を作る：草原の野原と小道
import { TILE, DECO } from '../tiles.js';
import { overlaps } from './rooms.js';
import { bfsDistances } from '../gridMath.js';

/**
 * 草原：楕円の野原を森の中に置き、曲がりくねった土の小道でつなぐ。野原にはぽつんと木が立ち、草むらと花畑がある
 * tiles・deco は引数の配列に書き込む
 */
export function buildMeadow({ w, h, D, SC, tiles, deco, rnd, ri, T = null }) {
  const C = D.clearings;
  const rooms = [];
  const inside = (x, y) => x > 1 && y > 1 && x < w - 2 && y < h - 2;
  const carve = (x, y) => { if (inside(x, y)) tiles[y * w + x] = TILE.FLOOR; };
  // 1. 野原
  for (let i = 0; i < C.attempts && rooms.length < C.max; i++) {
    const rx = ri(C.rMin, C.rMax);
    const ry = Math.max(3, Math.round(rx * (0.6 + rnd() * 0.3)));
    const cx = ri(rx + 3, w - rx - 4);
    const cy = ri(ry + 3, h - ry - 4);
    const room = { x: cx - rx, y: cy - ry, w: rx * 2 + 1, h: ry * 2 + 1, cx, cy, rx, ry, clearing: true };
    if (rooms.some((r) => overlaps(room, r, C.margin))) continue;
    rooms.push(room);
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        const dx = (x - cx) / (rx + 0.5);
        const dy = (y - cy) / (ry + 0.5);
        if (dx * dx + dy * dy <= 1 + (rnd() - 0.5) * 0.3) carve(x, y);
      }
    }
    carve(cx, cy);
  }
  // 2. 小道：目的地へ向かいながら、ときどき横へそれる。幅 cw
  const brush = (x, y, cw) => {
    for (let dy = 0; dy < cw; dy++) {
      for (let dx = 0; dx < cw; dx++) {
        if (!inside(x + dx, y + dy)) continue;
        const k = (y + dy) * w + x + dx;
        if (tiles[k] === TILE.WALL) deco[k] = DECO.PATH;   // 森を抜ける所は、土の道
        tiles[k] = TILE.FLOOR;
      }
    }
  };
  const path = (a, b) => {
    const cw = ri(D.pathWidth.min, D.pathWidth.max);
    let x = a.cx;
    let y = a.cy;
    for (let guard = 0; guard < w * h && (x !== b.cx || y !== b.cy); guard++) {
      brush(x, y, cw);
      const sx = Math.sign(b.cx - x);
      const sy = Math.sign(b.cy - y);
      if (rnd() < D.pathWander) {
        // 横へそれる（目的地へ向かう向きと直交）
        if (sx && rnd() < 0.5) y = Math.max(2, Math.min(h - 3 - cw, y + (rnd() < 0.5 ? -1 : 1)));
        else if (sy) x = Math.max(2, Math.min(w - 3 - cw, x + (rnd() < 0.5 ? -1 : 1)));
      } else if (sx && (!sy || rnd() < Math.abs(b.cx - x) / (Math.abs(b.cx - x) + Math.abs(b.cy - y)))) x += sx;
      else y += sy;
    }
    brush(b.cx, b.cy, cw);
  };
  const order = [...rooms].sort((a, b) => a.cx - b.cx);
  for (let i = 1; i < order.length; i++) path(order[i - 1], order[i]);
  const extra = Math.floor(rooms.length * D.extraCorridorRate);
  for (let i = 0; i < extra; i++) {
    const a = rooms[ri(0, rooms.length - 1)];
    const b = rooms[ri(0, rooms.length - 1)];
    if (a !== b) path(a, b);
  }
  // 3. 野原にぽつんと立つ木（まわりが全部床のところだけ。野原の真ん中の近くには立てない）
  const nearCenter = (x, y) => rooms.some((r) => Math.abs(x - r.cx) <= 2 && Math.abs(y - r.cy) <= 2);
  const openAround = (x, y) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (tiles[(y + dy) * w + x + dx] === TILE.WALL) return false;
    return true;
  };
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const k = y * w + x;
      if (tiles[k] !== TILE.FLOOR || deco[k] === DECO.PATH || nearCenter(x, y) || !openAround(x, y)) continue;
      if (rnd() < D.treeScatter) tiles[k] = TILE.WALL;
    }
  }
  // 4. つながっていない床は森に戻す
  const start = rooms[0];
  const dist = bfsDistances(w, h, (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL, start.cx, start.cy);
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && dist[k] < 0) { tiles[k] = TILE.WALL; deco[k] = DECO.NONE; }
  // 5. 草むらと花畑（野原の中の、道でない所に、まるく）
  const blob = (kind, n, rMin, rMax) => {
    for (let i = 0; i < n; i++) {
      const r = rooms[ri(0, rooms.length - 1)];
      const cx = r.cx + ri(-r.rx + 1, r.rx - 1);
      const cy = r.cy + ri(-r.ry + 1, r.ry - 1);
      const rad = ri(rMin, rMax);
      for (let y = cy - rad; y <= cy + rad; y++) {
        for (let x = cx - rad; x <= cx + rad; x++) {
          if (!inside(x, y)) continue;
          const k = y * w + x;
          const dx = x - cx;
          const dy = y - cy;
          if (tiles[k] !== TILE.FLOOR || deco[k] === DECO.PATH || dx * dx + dy * dy > rad * rad + rnd() * rad) continue;
          deco[k] = kind;
        }
      }
    }
  };
  // 地形（T）ごとの数。T.grass が null なら草むらは無い（森・川辺）
  const G = T ? (T.grass ? { ...SC.tallGrass, patches: T.grass, rMin: T.grass.rMin ?? SC.tallGrass?.rMin, rMax: T.grass.rMax ?? SC.tallGrass?.rMax } : null) : SC.tallGrass;
  const F = T?.flowers ? { ...SC.flowers, patches: T.flowers, rMin: T.flowers.rMin ?? SC.flowers?.rMin, rMax: T.flowers.rMax ?? SC.flowers?.rMax } : SC.flowers;
  if (G) blob(DECO.GRASS, ri(G.patches.min, G.patches.max), G.rMin, G.rMax);
  if (F) blob(DECO.FLOWER, ri(F.patches.min, F.patches.max), F.rMin, F.rMax);
  // 野原の真ん中（始まりの場所になりうる）は、何もない地面に
  for (const r of rooms) deco[r.cy * w + r.cx] = DECO.NONE;
  return rooms;
}
