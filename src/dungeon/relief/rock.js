// File: src/dungeon/relief/rock.js
// 高低差（dungeon/terrainRelief.js）：岩を掘る道具：掘ってよい壁か・つながり・まわりの四角
import { DECO, TILE } from '../tiles.js';

/** 掘ってはいけない「壁」（2026-12-18 ステージ 2：草原の川・生け垣・川の橋。木の壁は掘れる） */
const NOT_ROCK = new Set([DECO.WATER, DECO.BRIDGE, DECO.HEDGE]);
// 2026-12-18 ステージ 3：街の置き物（屋台・噴水・ソファ・カウンター・テーブル・樽・がれき・小屋の壁・格子）の下も掘らない。使うときに作る
const KEEP_DECO = new Set([DECO.STALL, DECO.FOUNTAIN, DECO.SOFA, DECO.COUNTER, DECO.TTABLE, DECO.CTABLE, DECO.BARREL, DECO.RUBBLE, DECO.JUNK, DECO.SHACK_WALL, DECO.BARS]);
let STRICT_ROCK = false;   // 屋敷（2026-12-18）：飾りのある壁（棚・肖像画・大釜 など）は、どれも掘らない
export const setStrictRock = (on) => { STRICT_ROCK = on; };
export const notRock = (d) => {
  if (STRICT_ROCK && d) return true;
  return NOT_ROCK.has(d) || KEEP_DECO.has(d);
};
/** 始まりから歩いて行けるマス */
export function reachFrom(w, h, tiles, start) {
  const reach = new Uint8Array(w * h);
  if (!start) return reach.fill(1);
  const q = [[start.x, start.y]];
  reach[start.y * w + start.x] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || reach[ny * w + nx] || tiles[ny * w + nx] === TILE.WALL) continue;
      reach[ny * w + nx] = 1;
      q.push([nx, ny]);
    }
  }
  return reach;
}
export const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** 四角い範囲（マスの点の列）→ { x, y, w, h } */
export function boxOf(pts) {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
}

/** 下り階段 1 本（L マス）：tiles の点の列を、上（高さ 0）から下へ。dir：下りる向き */
export function stairRun(pts, dir, { tiles, deco, height, meta, w }, per) {
  pts.forEach((p, k) => {
    const i = p.y * w + p.x;
    tiles[i] = TILE.FLOOR;
    deco[i] = DECO.STEPS;
    height[i] = -Math.round(per * k);
    meta?.set(i, { top: -Math.round(per * k), bot: -Math.round(per * (k + 1)), dx: dir[0], dy: dir[1] });
  });
}
/** 1 マスを、記号どおりに掘る（高さは地下の床） */
export function carveTile(k, sym, { tiles, deco, height }, depth) {
  height[k] = -depth;
  if (sym === '#' || sym === 'root') { tiles[k] = TILE.WALL; deco[k] = DECO.NONE; return; }   // root：根のトンネルの、太い根の柱（2026-12-18）
  if (sym === '~' || sym === 'water') { tiles[k] = TILE.WALL; deco[k] = DECO.WATER; return; }
  if (sym === 'S' || sym === 'shelf') { tiles[k] = TILE.WALL; deco[k] = DECO.SHELF; return; }
  if (sym === '|') { tiles[k] = TILE.WALL; deco[k] = DECO.BARS; return; }
  if (sym === 'B' || sym === 'barrel') { tiles[k] = TILE.WALL; deco[k] = DECO.BARREL; return; }   // 酒蔵の樽（2026-12-18 ステージ 3）
  tiles[k] = TILE.FLOOR;
  deco[k] = sym === 'bridge' ? DECO.BRIDGE : DECO.NONE;
}
