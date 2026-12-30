// File: src/ui/east/soft.js
// 東洋の町の床と水の、もとになる絵（2026-12-31）：マスをまたぐ、大きな濃淡。512 px（8 マス）でくり返し、つなぎ目は見えない
//   前は、苔・砂・土・水を、マスごとの 2 色の市松で塗っていて、板を並べたように見えた
import { art } from '../dungeonRealism.js';
import { gpuCache } from '../gpuReset.js';
import { tileHash } from '../mapRealism.js';

export const SOFT = 512;
const S = SOFT;
/** base の色の上に、blobs [色 'r,g,b', 濃さ, 数, 大きさ, つぶれ] をちらした絵（はしをまたぐ物は、反対のはしにも描く） */
export const softArt = (id, base, blobs, extra = null) => art(`eastsoft:${id}`, S, S, (g) => {
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  blobs.forEach(([col, a, n, size, flat = 0.4], b) => {
    for (let k = 0; k < n; k++) {
      const x = tileHash(k, b, 9861) * S, y = tileHash(b, k, 9862) * S, rx = size * (0.6 + 0.8 * tileHash(k, b, 9863)), ry = rx * (flat * 0.75 + flat * 0.6 * tileHash(b, k, 9864));
      wrap(x, y, rx, ry, (ox, oy) => {
        g.save();
        g.translate(x + ox, y + oy);
        g.scale(rx, ry);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        gr.addColorStop(0, `rgba(${col},${a})`);
        gr.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = gr;
        g.fillRect(-1, -1, 2, 2);
        g.restore();
      });
    }
  });
  extra?.(g, S, wrap);
});
/** はしをまたぐ物を、反対のはしにも */
export function wrap(x, y, rx, ry, fn) {
  for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (x + ox + rx >= 0 && x + ox - rx <= S && y + oy + ry >= 0 && y + oy - ry <= S) fn(ox, oy);
}
const pats = gpuCache(new Map());
/** くり返しの塗り（世界の座標にそろう。マスの絵を 1 つずつ描いても、つながる） */
export function softFill(g, id, src) {
  let p = pats.get(id);
  if (!p) pats.set(id, p = g.createPattern(src, 'repeat'));
  return p;
}
