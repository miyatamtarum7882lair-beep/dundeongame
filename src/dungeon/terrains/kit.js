// File: src/dungeon/terrains/kit.js
// 形を自分で決める地形（地下水路・光るきのこの洞・風車の丘・苔むした遺跡。2026-12-31）の、共通の道具
//   部屋と通路をばらまく作り方（floor/landscape.js）では、どのマップも「四角い部屋と廊下」になるので、水・岩・丘から先に形を決める
import { TILE } from '../tiles.js';
import { bfsDistances } from '../gridMath.js';

export const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const isFloor = (w, h, tiles) => (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;

/** 床のつながりごとの番号（0 から。床でないマスは -1） */
export function groupsOf(w, h, tiles) {
  const g = new Int16Array(w * h).fill(-1);
  let n = 0;
  for (let i = 0; i < g.length; i++) {
    if (g[i] >= 0 || tiles[i] === TILE.WALL) continue;
    const st = [i];
    g[i] = n;
    while (st.length) {
      const k = st.pop(), x = k % w;
      for (const [dx, dy] of D4) {
        const j = k + dx + dy * w;
        if (x + dx < 0 || x + dx >= w || j < 0 || j >= g.length || g[j] >= 0 || tiles[j] === TILE.WALL) continue;
        g[j] = n;
        st.push(j);
      }
    }
    n += 1;
  }
  return { g, n };
}

/** 歩いて何歩か（行けなければ -1） */
export function stepsBetween(w, h, tiles, a, b) {
  return bfsDistances(w, h, isFloor(w, h, tiles), a.x, a.y)[b.y * w + b.x];
}

/** 部屋でない床（水ぎわの通路・抜け道）を、細長い四角に分ける：女の子と物を置く所の一覧になる（floor/placement.js は、部屋の四角の中から選ぶ）。bank：始まりの場所にはしない */
export function bankRooms({ w, h, tiles, rooms, maxW = 10, maxH = 4, skip = () => false }) {
  const used = new Uint8Array(w * h), out = [];
  for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) used[y * w + x] = 1;
  const free = (x, y) => x < w && y < h && tiles[y * w + x] === TILE.FLOOR && !used[y * w + x] && !skip(x, y);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!free(x, y)) continue;
    let rw = 1, rh = 1;
    while (rw < maxW && free(x + rw, y)) rw++;
    const rowFree = (yy) => { for (let k = 0; k < rw; k++) if (!free(x + k, yy)) return false; return true; };
    while (rh < maxH && rowFree(y + rh)) rh++;
    for (let yy = y; yy < y + rh; yy++) for (let xx = x; xx < x + rw; xx++) used[yy * w + xx] = 1;
    out.push({ x, y, w: rw, h: rh, bank: true });
  }
  return out;
}

/** 0..span に n 本を、同じくらいの間で（両はしは a・b だけ空ける） */
export const spread = (n, a, b) => Array.from({ length: n }, (_, k) => (n === 1 ? Math.round((a + b) / 2) : Math.round(a + ((b - a) * k) / (n - 1))));
