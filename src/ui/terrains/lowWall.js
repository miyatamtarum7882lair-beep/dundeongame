// File: src/ui/terrains/lowWall.js
// 低い石の壁・折れた高い壁・木の柵（2026-12-31。風車の丘と、苔むした遺跡）。柱と同じ入れ物（map.columns）で持つので、ui/relief/columns.js から
//   通れないが、向こうは見える。となりへ続く向き（c.m：北 1・東 2・南 4・西 8）へ、石を並べる
//   遺跡：石ごとに高さがちがう（崩れた壁）／石垣：ほぼそろった高さ
import { glQuad } from '../glScene.js';
import { art } from '../dungeonRealism.js';
import { footShade } from '../relief/columnArt.js';
import { boxArt } from '../relief/shapes.js';
import { prismGL, beamGL } from '../relief/bars.js';
import { mix } from '../relief/styles.js';
import { tileHash } from '../mapRealism.js';

const S = 1.6;   // 絵の細かさ
const sheet = (key, w, h, paint) => art(key, Math.max(4, Math.round(w * S)), Math.max(4, Math.round(h * S)), (g, cw, ch) => { g.scale((cw ?? w * S) / w, (ch ?? h * S) / h); paint(g); });
/** 石積みの面（w × h）。v：種類 */
function faceImg(st, w, h, v) {
  return sheet(`lowface:${st.id}:${w}:${h}:${v}`, w, h, (g) => {
    let n = 0;
    const r = () => tileHash(v * 31 + w, n++, 8501), row = st.moss ? 19 : 10;
    g.fillStyle = st.d; g.fillRect(0, 0, w, h);
    for (let y = h, k = 0; y > 0; k++) {
      const rh = Math.min(y, row * (0.86 + 0.28 * tileHash(k, st.moss ? 1 : 2, 8502)));
      y -= rh;
      for (let x = k % 2 ? -w * 0.2 : 0; x < w; ) {
        const sw = (st.moss ? 21 : 12) * (0.7 + 0.7 * r()), x0 = Math.max(0, x), x1 = Math.min(w, x + sw), t = r();
        x += sw;
        if (x1 - x0 < 1.6) continue;
        g.fillStyle = mix(st.c, t < 0.5 ? st.d : st.l, 0.34 * Math.abs(t - 0.5) * 2 + 0.06); g.fillRect(x0 + 0.5, y + 0.5, x1 - x0 - 1, rh - 1);
        g.fillStyle = 'rgba(255,255,240,0.24)'; g.fillRect(x0 + 0.5, y + 0.5, x1 - x0 - 1, 1.1);
        g.fillStyle = 'rgba(10,14,8,0.3)'; g.fillRect(x0 + 0.5, y + rh - 1.6, x1 - x0 - 1, 1.1);
        for (let q = 0; q < 3; q++) { g.fillStyle = r() < 0.6 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,240,0.12)'; g.fillRect(x0 + 1 + r() * (x1 - x0 - 3), y + 1 + r() * (rh - 3), 1.6, 1); }
      }
    }
    for (let k = 0; k < (st.moss ? w / 4 : w / 9); k++) { const x = r() * w, low = r() < 0.6; g.fillStyle = r() < 0.5 ? 'rgba(92,140,66,0.75)' : 'rgba(132,176,84,0.62)'; g.beginPath(); g.ellipse(x, low ? h - r() * h * 0.2 : r() * h * 0.16, 2.4 + r() * 3.6, 1.6 + r() * 2.4, 0, 0, Math.PI * 2); g.fill(); }
    if (st.moss && v % 3 === 0) for (let k = 0; k < 3; k++) {   // 垂れる蔦と、小さな花
      let x = 3 + r() * (w - 6), y = 0;
      const len = h * (0.4 + 0.5 * r());
      g.strokeStyle = '#4b7a3e'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); while (y < len) { y += 5; x += (r() - 0.5) * 4; g.lineTo(x, y); g.save(); g.fillStyle = r() < 0.5 ? '#6ea653' : '#548a44'; g.fillRect(x - 2.4, y - 1.4, 4.4, 2.6); if (r() < 0.12) { g.fillStyle = '#ffb0d6'; g.fillRect(x - 1.2, y - 1.2, 2.6, 2.6); } g.restore(); } g.stroke();
    }
    const ao = g.createLinearGradient(0, h * 0.55, 0, h); ao.addColorStop(0, 'rgba(14,22,10,0)'); ao.addColorStop(1, 'rgba(14,22,10,0.4)'); g.fillStyle = ao; g.fillRect(0, h * 0.55, w, h * 0.45);
  });
}
const topImg = (st, w, h, v) => sheet(`lowtop:${st.id}:${w}:${h}:${v}`, w, h, (g) => {
  const r = (k) => tileHash(v, k, 8511);
  g.fillStyle = mix(st.l, st.c, 0.25); g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(20,24,14,0.3)'; if (w > 18) g.fillRect(w * (0.36 + 0.28 * r(1)), 0, 1, h); if (h > 18) g.fillRect(0, h * (0.36 + 0.28 * r(2)), w, 1);
  for (let k = 0; k < (w * h) / (st.moss ? 26 : 60); k++) { g.fillStyle = k % 2 ? 'rgba(98,148,70,0.72)' : 'rgba(140,184,90,0.6)'; g.beginPath(); g.ellipse(r(k + 10) * w, r(k + 60) * h, 1.8 + 3 * r(k + 110), 1.4 + 2 * r(k + 160), r(k) * 3, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(255,255,240,0.34)'; g.fillRect(0, h - 1.3, w, 1.3);
});
const q4 = (v) => Math.max(8, Math.round(v / 4) * 4);
/** 石 1 かたまり：x0..x1 × y0..y1（中心から）・高さ h */
function lump(P, cx, cy, x0, y0, x1, y1, h0, h, st, v, K) {
  const w = Math.round(x1 - x0), d = Math.round(y1 - y0), H = q4(h);
  boxArt(P, cx + x0, cy + y0, cx + x1, cy + y1, h0, h0 + H, { top: topImg(st, w, d, v % 5), front: faceImg(st, w, H, v % 6), side: faceImg(st, d, H, (v + 2) % 6), ks: 0.7, ao: 0.86 }, K);
}

export function lowWallGL(P, cx, cy, h0, st, c, K) {
  if (P.ground(cx, cy, h0).z <= 24) return;
  const T2 = 32, t = st.r, rough = st.moss ? 0.42 : 0.16, G = (dx, dy) => P.ground(cx + dx, cy + dy, h0 + 0.4), sh = footShade();
  const hAt = (gx, gy) => st.low * (1 - rough * tileHash(gx * 2, gy * 2, 8521));   // 石の高さ：場所で決まる（となりのマスと、つなぎ目がそろう）
  const e = 40; glQuad(sh, G(-e, -e * 0.7), G(e, -e * 0.7), G(e, e * 0.9), G(-e, e * 0.9), 0, 0, sh.width, sh.height, [1, 1, 1, 0.55 * K.alpha]);
  const arm = {
    n: () => lump(P, cx, cy, -t, -T2, t, -t, h0, hAt(c.x, c.y - 0.5), st, c.v, K),
    s: () => lump(P, cx, cy, -t, t, t, T2, h0, hAt(c.x, c.y + 0.5), st, c.v + 1, K),
    w: () => { lump(P, cx, cy, -T2, -t * 0.94, -t - (T2 - t) * 0.45, t * 0.94, h0, hAt(c.x - 0.5, c.y), st, c.v + 2, K); lump(P, cx, cy, -t - (T2 - t) * 0.45, -t, -t, t, h0, hAt(c.x - 0.25, c.y), st, c.v, K); },
    e: () => { lump(P, cx, cy, t + (T2 - t) * 0.45, -t * 0.94, T2, t * 0.94, h0, hAt(c.x + 0.5, c.y), st, c.v + 3, K); lump(P, cx, cy, t, -t, t + (T2 - t) * 0.45, t, h0, hAt(c.x + 0.25, c.y), st, c.v + 1, K); }
  };
  if (c.m & 1) arm.n();
  const west = () => { if (c.m & 8) arm.w(); }, east = () => { if (c.m & 2) arm.e(); };
  if (P.tx < cx) { east(); } else { west(); }   // カメラから遠い側から
  if (st.tall) {   // 折れた高い壁：段々に欠けた、2 つの石の柱
    const a = 0.72 + 0.28 * tileHash(c.x, c.y, 8522), b = a * (0.55 + 0.3 * tileHash(c.y, c.x, 8523)), flip = c.v % 2;
    const one = (x0, x1, k) => lump(P, cx, cy, x0, -t, x1, t, h0, st.low * k, st, c.v + (x0 > 0 ? 3 : 0), K);
    if (P.tx < cx) { one(0, t + 1, flip ? a : b); one(-t - 1, 0, flip ? b : a); } else { one(-t - 1, 0, flip ? b : a); one(0, t + 1, flip ? a : b); }
  } else lump(P, cx, cy, -t, -t, t, t, h0, hAt(c.x, c.y) + (st.moss ? 0 : 3), st, c.v + 4, K);
  if (P.tx < cx) { west(); } else { east(); }
  if (c.m & 4) arm.s();
  if (st.moss && !c.m && !st.tall) for (const [dx, dy, w, h] of [[19, 8, 7, 9], [-20, 12, 6, 7]]) boxArt(P, cx + dx - w, cy + dy - w * 0.8, cx + dx + w, cy + dy + w * 0.8, h0, h0 + h, { top: st.l, front: st.c, side: st.d }, K);   // 足もとのかけら
}

/** 木の柵：杭と、2 本の横木 */
export function fenceGL(P, cx, cy, h0, st, c, K) {
  if (P.ground(cx, cy, h0).z <= 24) return;
  const H = st.low, T2 = 32, rail = (dx, dy) => { for (const h of [H * 0.42, H * 0.8]) beamGL(P, { x: cx, y: cy, h: h0 + h }, { x: cx + dx * T2, y: cy + dy * T2, h: h0 + h }, 2, 5.4, mix(st.c, st.l, 0.3), {}, K); };
  const post = (x, y, r, h) => prismGL(P, { x, y, h: h0 }, { x: x + (c.v % 3 - 1) * 0.8, y, h: h0 + h }, r, r, st.c, {}, K);
  if (c.m & 1) rail(0, -1);
  if (c.m & 8) rail(-1, 0);
  if (c.m & 2) rail(1, 0);
  post(cx, cy, st.r, H * (0.96 + 0.1 * tileHash(c.x, c.y, 8531)));
  if (c.m & 4) rail(0, 1);
  if (!c.m) for (const s of [-1, 1]) prismGL(P, { x: cx + s * 15, y: cy + 3, h: h0 }, { x: cx + s * 14, y: cy + 3, h: h0 + H * 0.6 }, st.r * 0.8, st.r * 0.8, st.d, {}, K);
}
