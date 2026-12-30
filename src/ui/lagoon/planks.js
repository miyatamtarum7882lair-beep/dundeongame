// File: src/ui/lagoon/planks.js
// 橋の板の向き（2026-12-31）：つながった橋ひとかたまりごとに、1 つに決める。板は、渡る向きと直角
//   前は、1 マスずつ「横と縦の、どちらへ長く続くか」で決めていた。島が丸いと、行ごとに橋の長さがちがうので、となりどうしの板が 90 度ちがい、継ぎはぎに見えた
import { DECO } from '../../dungeon/tiles.js';
import { decoOf, floorOf } from './where.js';

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const cache = new WeakMap();   // map → Map(マスの番号 → 南北に渡る橋なら true)。蜜室が橋にかかっても変わらないように、階で 1 回だけ調べる

/** ひとかたまり cells の向き。まっすぐな橋は、水に面した辺で決める（南北に渡る橋は、東と西が水） */
function facing(m, cells, on, put) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, side = 0, ends = 0;
  for (const [x, y] of cells) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    for (const [dx, dy] of N4) if (!floorOf(m, x + dx, y + dy)) { if (dx) side += 1; else ends += 1; }
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (Math.min(w, h) <= 4 || cells.length >= w * h * 0.55) { const ns = side === ends ? h >= w : side > ends; for (const [x, y] of cells) put(x, y, ns); return; }
  // 曲がる橋（月の水殿の S の橋）：腕ごとに。曲がり角のかたまりは、長い腕のほうに合わせる
  const run = (x, y, dx, dy) => { let n = 1; for (const s of [1, -1]) for (let k = 1; on(x + dx * k * s, y + dy * k * s); k++) n++; return n; };
  const at = new Map(cells.map(([x, y]) => [`${x},${y}`, run(x, y, 0, 1) >= run(x, y, 1, 0)]));
  for (let t = 0; t < 2; t++) for (const [x, y] of cells) {   // 1 マスだけちがう所を、まわりに合わせる
    let same = 0, other = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const v = at.get(`${x + dx},${y + dy}`); if (v == null || (!dx && !dy)) continue; if (v === at.get(`${x},${y}`)) same += 1; else other += 1; }
    if (other > same) at.set(`${x},${y}`, !at.get(`${x},${y}`));
  }
  for (const [x, y] of cells) put(x, y, at.get(`${x},${y}`));
}

function survey(m) {
  const out = new Map(), seen = new Uint8Array(m.w * m.h);
  for (let i = 0; i < seen.length; i++) {
    const d = m.deco[i];
    if (seen[i] || (d !== DECO.BRIDGE && d !== DECO.PLANK) || !floorOf(m, i % m.w, Math.floor(i / m.w))) continue;
    const on = (x, y) => floorOf(m, x, y) && decoOf(m, x, y) === d, cells = [[i % m.w, Math.floor(i / m.w)]];
    seen[i] = 1;
    for (let k = 0; k < cells.length; k++) for (const [dx, dy] of N4) {
      const x = cells[k][0] + dx, y = cells[k][1] + dy;
      if (!on(x, y) || seen[y * m.w + x]) continue;
      seen[y * m.w + x] = 1;
      cells.push([x, y]);
    }
    facing(m, cells, on, (x, y, ns) => out.set(y * m.w + x, ns));
  }
  return out;
}

/** その橋のマスは、南北に渡るか（板は東西に並ぶ） */
export function planksNS(m, x, y) {
  const i = y * m.w + x;
  let c = cache.get(m);
  if (!c?.has(i)) cache.set(m, c = new Map([...survey(m), ...(c ?? [])]));   // 蜜室の下になっていた橋は、もどったときに調べる
  return c.get(i) ?? true;
}
