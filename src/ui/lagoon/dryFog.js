// File: src/ui/lagoon/dryFog.js
// まだ見ていない所のうち、水ではないと分かる所（2026-12-31）：家の中（暗い寄せ木）と、見えている石段のつづき（暗い石段）
//   水の都は、見ていない所を全部「水」で塗る。そのままだと、窓ごしに見た部屋の中が水びたしに見え、向こうの石段が、滝で歯抜けになる
//   見えたマスは、このあと、ほんとうの床の絵が上に重なる
import { TILE, DECO } from '../../dungeon/tiles.js';
import { art } from '../dungeonRealism.js';
import { gpuCache } from '../gpuReset.js';
import { box } from '../relief/paintKit.js';
import { paintSteps } from './steps.js';

const NEAR = 2;   // 見えている石段から、何マス先まで
/** 灯りのとどかない、寄せ木の床 */
const darkRoom = (T) => art(`lagoon:darkRoom:${T}`, T, T, (g) => {
  const q = T / 2;
  box(g, '#3f3152', 0, 0, T, T);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    const e = (r + c) % 2;
    box(g, e ? '#5b4869' : '#54405f', c * q + 0.7, r * q + 0.7, q - 1.4, q - 1.4);
    g.fillStyle = 'rgba(26,14,44,0.3)';
    for (let k = 1; k < 4; k++) if (e) g.fillRect(c * q + k * (q / 4), r * q + 1, 1, q - 2); else g.fillRect(c * q + 1, r * q + k * (q / 4), q - 2, 1);
  }
});
/** 遠くの、暗い石段 */
const darkStep = (T) => art(`lagoon:darkStep:${T}`, T, T, (g) => { paintSteps(g, null, T, 0, 0, DECO.MARBLE); g.fillStyle = 'rgba(26,24,72,0.42)'; g.fillRect(0, 0, T, T); });

const pats = gpuCache(new Map());
const pattern = (g, src) => { let p = pats.get('room'); if (!p) pats.set('room', p = g.createPattern(src, 'repeat')); return p; };
const known = (map, x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y <= Math.min(map.h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(map.w - 1, x1); x++) if (map.explored[y * map.w + x]) return true; return false; };

/** 床の紙を塗るとき（ui/lagoon/water.js の lagoonFog）。x・y・w・h：見える範囲（ワールドの px） */
export function dryFog(g, map, T, x, y, w, h) {
  if (!map || typeof document === 'undefined') return;
  const xa = Math.floor(x / T), xb = Math.floor((x + w) / T), ya = Math.floor(y / T), yb = Math.floor((y + h) / T);
  for (const r of map.rooms ?? []) {   // 家：1 マスでも見えたら、壁の下まで
    if (!r.house || r.x - 1 > xb || r.x + r.w < xa || r.y - 1 > yb || r.y + r.h < ya || !known(map, r.x - 1, r.y - 1, r.x + r.w, r.y + r.h)) continue;
    g.fillStyle = pattern(g, darkRoom(T));
    g.fillRect((r.x - 1) * T, (r.y - 1) * T, (r.w + 2) * T, (r.h + 2) * T);
  }
  for (const s of map.district?.land ?? []) for (let ty = Math.max(s.y, ya); ty <= Math.min(s.y + s.rows - 1, yb); ty++) {
    const floor = (tx) => tx >= 0 && tx < map.w && map.tiles[ty * map.w + tx] !== TILE.WALL;
    for (let tx = Math.max(0, xa); tx <= Math.min(map.w - 1, xb); tx++) {
      if (!floor(tx) || map.explored[ty * map.w + tx]) continue;
      let near = false;
      for (const d of [-1, 1]) for (let k = 1; k <= NEAR && floor(tx + d * k); k++) if (map.explored[ty * map.w + tx + d * k]) near = true;
      if (near) g.drawImage(darkStep(T), tx * T, ty * T, T, T);
    }
  }
}
