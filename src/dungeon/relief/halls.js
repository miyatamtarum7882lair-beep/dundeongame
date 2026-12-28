// File: src/dungeon/relief/halls.js
// 高低差（dungeon/terrainRelief.js）：天井の高い広間と、挟み撃ちの通路
import { TILE } from '../tiles.js';

/** 天井の高い広間（まわりの壁を高く） */
export function raiseTallHalls(F) {
  const { R, stageId, rnd, rooms, ri, w, h, tiles, at, out } = F;
  // 天井の高い広間（2026-12-02）：大きな部屋のまわりの壁を高く（見た目だけ。ui の壁の高さ ×wallMul）。まん中にシャンデリア
  const tallP = R.tall?.[stageId] ?? 0;
  if (tallP > 0 && rnd() < tallP) {
    const big = rooms.filter((r) => r.w >= (R.tall?.minW ?? 7) && r.h >= (R.tall?.minH ?? 6)).sort((a, b) => b.w * b.h - a.w * a.h);
    const picks = big.slice(0, ri(1, Math.min(2, big.length)));
    if (picks.length) {
      const mask = new Uint8Array(w * h);
      for (const r of picks) {
        for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) {
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          if (tiles[at(x, y)] === TILE.WALL) mask[at(x, y)] = 1;
        }
        out.halls.push({ x: r.x, y: r.y, w: r.w, h: r.h, cx: r.x + Math.floor(r.w / 2), cy: r.y + Math.floor(r.h / 2) });
      }
      out.tallMask = mask;
    }
  }
}

/** 挟み撃ちの通路（両脇が壁の、まっすぐで長い床） */
export function findAmbushes(F) {
  const { rooms, w, h, tiles, at, isStart, R, rnd, ri, out } = F;
  if ((R.noAmbush ?? []).includes(F.stageId)) return out;   // 東洋の町・学園（2026-12-28）：構造物だけ。挟み撃ちの通路は足さない
  // 挟み撃ちの通路：部屋の外の、両脇が壁のまっすぐな床（minLen マス以上）
  const inRoom = (x, y) => rooms.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const wall = (x, y) => x < 0 || y < 0 || x >= w || y >= h || tiles[at(x, y)] === TILE.WALL;
  // 幅 2 の通路も（両脇 2 マス以内に壁）
  const side = (x, y, dx, dy) => wall(x + dx, y + dy) || wall(x + 2 * dx, y + 2 * dy);
  const corridor = (x, y, horiz) => tiles[at(x, y)] === TILE.FLOOR && !inRoom(x, y) && !isStart(x, y) && (horiz ? side(x, y, 0, -1) && side(x, y, 0, 1) : side(x, y, -1, 0) && side(x, y, 1, 0));
  const runs = [];
  const minLen = R.ambushMinLen ?? 7;
  for (const horiz of [true, false]) {
    const A = horiz ? h : w;
    const L = horiz ? w : h;
    for (let a = 1; a < A - 1; a++) {
      let run = [];
      for (let b = 0; b <= L; b++) {
        const x = horiz ? b : a;
        const y = horiz ? a : b;
        if (b < L && corridor(x, y, horiz)) { run.push({ x, y }); continue; }
        if (run.length >= minLen) runs.push({ tiles: run, horiz });
        run = [];
      }
    }
  }
  runs.sort((p, q) => q.tiles.length - p.tiles.length);
  const nAmb = rnd() < (R.ambushChance ?? 0.6) ? ri(1, R.ambushMax ?? 2) : 0;
  for (const run of runs) {
    if (out.ambushes.length >= nAmb) break;
    if (out.ambushes.some((o) => o.tiles.some((t) => run.tiles.some((u) => Math.abs(t.x - u.x) + Math.abs(t.y - u.y) <= 3)))) continue;
    const n = run.tiles.length;
    out.ambushes.push({ tiles: run.tiles, horiz: run.horiz, a: run.tiles[0], b: run.tiles[n - 1], mid: run.tiles.slice(Math.floor(n / 3), Math.ceil((2 * n) / 3)) });
  }
  return out;
}
