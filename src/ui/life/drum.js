// File: src/ui/life/drum.js
// ドラム缶の火（2026-12-31）：スラムの、がらくたの山の 4 つまで（場所は dungeon/hearths.js の drumSpots）。暗い路地の、あたたかい目じるし
//   火は 3 枚が、別々にゆっくりゆれる（またたきに見えないように、明るさの変化は 1 割まで）。火の粉は、上るほど小さく
import { drumSpots } from '../../dungeon/hearths.js';
import { glQuad } from '../glScene.js';
import { rgba01 } from '../pitGL.js';
import { tileHash } from '../mapRealism.js';
import { flameArt } from '../fireplace3d.js';
import { glowArt } from '../relief/columnArt.js';
import { latheGL, underShade } from '../relief/shapes.js';

const swayOf = (time, x, y) => 1 + 0.05 * Math.sin(time * 1.8 + x) + 0.035 * Math.sin(time * 2.9 + y * 2);
const HIGH = 36;   // 缶の高さ

/** 1 マス：さびたドラム缶・わきに積んだ、まき */
export function drumGL(P, x0, y0, T, o, K) {
  const cx = x0 + T * 0.5, cy = y0 + T * 0.52, time = o.time ?? 0, t = K.tint ? K.tint[0] : 1, a = K.alpha ?? 1;
  const c = rgba01('#5c5450'), rust = rgba01('#8a5230'), hot = rgba01('#a85a34');
  underShade(P, x0 + 8, y0 + 12, x0 + T - 6, y0 + T, 0.4, K);
  for (const [dx, dy, r, h] of [[-23, 12, 4.4, 19], [-26, 4, 4, 15], [-20, 20, 4, 13]]) latheGL(P, cx + dx, cy + dy, [{ h: 0, r }, { h, r }], { seg: 6, col: () => rgba01('#6a4a30'), lid: '#b08a5c' }, K);   // まき
  latheGL(P, cx, cy, [{ h: 0, r: 15 }, { h: 11, r: 15 }, { h: 11.6, r: 16.4 }, { h: 13.4, r: 16.4 }, { h: 14, r: 15 }, { h: 24, r: 15 }, { h: 24.6, r: 16.4 }, { h: 26.4, r: 16.4 }, { h: 27, r: 15 }, { h: HIGH, r: 15.4 }],
    { seg: 12, col: (j, k) => (j >= 8 ? hot : tileHash(k + o.x, j, 9861) < 0.34 ? rust : c), lid: '#ff9a48' }, K);
  // 缶の下のほうの、空気穴：中の火が見える
  const G = (dx, dy, h) => P.ground(cx + dx, cy + dy, h);
  for (const [dx, h] of [[-7, 6], [0, 5], [7, 6]]) { const y1 = Math.sqrt(15.4 * 15.4 - dx * dx); glQuad(null, G(dx - 1.6, y1, h + 1.8), G(dx + 1.6, y1, h + 1.8), G(dx + 1.6, y1, h - 1.8), G(dx - 1.6, y1, h - 1.8), 0, 0, 0, 0, [t, 0.62 * t, 0.26 * t, a]); }
  // 火と火の粉
  for (const [dx, n, s, k] of [[-6, 0, 0.72, 0], [6, 2, 0.76, 1], [0, 1, 0.96, 2]]) {
    const hh = (40 + 5 * Math.sin(time * (1.6 + 0.35 * k) + k * 2.2 + o.x)) * s, lean = 3 * Math.sin(time * (1 + 0.3 * k) + k * 1.7), hw = 11 * s, im = flameArt(n);
    glQuad(im, G(dx - hw + lean, 2, HIGH - 3 + hh), G(dx + hw + lean, 2, HIGH - 3 + hh), G(dx + hw, 2, HIGH - 3), G(dx - hw, 2, HIGH - 3), 0, 0, im.width, im.height, [1, 1, 1, a * (t > 0.9 ? 0.95 : 0.55)]);
  }
  for (let k = 0; k < 4; k++) {
    const u = (time / (2.6 + 0.5 * k) + tileHash(o.x + k, o.y, 9862)) % 1, r = 1.5 * (1 - 0.7 * u);
    const q = G(7 * Math.sin(time * 0.9 + k * 1.9) + 5 * (k - 1.5) * u, 0, HIGH + 20 + 62 * u), w = r * q.s;
    glQuad(null, { x: q.x - w, y: q.y - w }, { x: q.x + w, y: q.y - w }, { x: q.x + w, y: q.y + w }, { x: q.x - w, y: q.y + w }, 0, 0, 0, 0, [1, 0.72, 0.36, a * 0.85 * Math.sin(Math.PI * Math.min(1, u * 1.15))]);
  }
  const q = G(0, 0, HIGH + 12), r = 46 * q.s * swayOf(time, o.x, o.y), im = glowArt('255,150,80');
  glQuad(im, { x: q.x - r, y: q.y - r }, { x: q.x + r, y: q.y - r }, { x: q.x + r, y: q.y + r }, { x: q.x - r, y: q.y + r }, 0, 0, 64, 64, [1, 1, 1, 0.42 * a * t], 'add');
}

/** ドラム缶の火の明かりを、光の一覧へ（view/lights.js） */
export function drumLights(map, { T, xa, xb, ya, yb, at, k, time, out }) {
  for (const h of drumSpots(map)) {
    if (h.x < xa - 3 || h.x > xb + 3 || h.y < ya - 3 || h.y > yb + 1) continue;
    const i = h.y * map.w + h.x;
    if (!map.explored[i]) continue;
    const m = map.visible[i] ? 1 : 0.6, w = swayOf(time, h.x, h.y);
    const f = at((h.x + 0.5) * T, (h.y + 0.7) * T), g = at((h.x + 0.5) * T, (h.y + 0.5) * T, HIGH + 18);
    out.push({ x: f.x, y: f.y, r: T * 3.6 * f.s * k * w, ry: T * 2.1 * f.s * k * w, i: 1 * m, col: '255,150,84', glow: 0.14 * m });
    out.push({ x: g.x, y: g.y, r: T * 1.4 * g.s * k * w, i: 0.8 * m, col: '255,176,104', glow: 0.14 * m });
  }
}
