// File: src/ui/relief/furniture.js
// 卓・長椅子・カウンター・岩・樽・がらくた・がれき（ステージ 3・6・7。2026-12-27）：種類ごとの形を、GPU の面でためる
//   前は、どれも同じ「上に絵を貼った、1 色の四角い箱」だった。ここに無い置き物は、ui/district3d.js の箱のまま。GPU が使えないときも、箱（2D）
//   となりに同じ置き物が並ぶときは、つなげる（脚・ひじ掛け・ふちは、はしのマスだけ）
import { DECO, TILE } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { art } from '../dungeonRealism.js';
import { shadowGL, lineGL, ovalGL } from '../boxGL.js';
import { glQuad } from '../glScene.js';
import { rgba01 } from '../pitGL.js';
import { box, fade, bevel, smallHeart } from './paintKit.js';
import { boxArt, latheGL, underShade, withK } from './shapes.js';
import { isDrum } from '../../dungeon/hearths.js';
import { drumGL } from '../life/drum.js';

const rnd = (g, n, seed, fn) => { for (let i = 0; i < n; i++) fn(hash(i, seed, 61), hash(i, seed, 62), hash(i, seed, 63)); };

/** 板の天板 T × T（v：板の並びの違い） */
const plankTop = (T, id, base, line, hi) => art(`fu:pt:${id}:${T}`, T, T, (g) => {
  box(g, base, 0, 0, T, T);
  for (let k = 0; k < 4; k++) {
    box(g, k % 2 ? 'rgba(255,220,170,0.08)' : 'rgba(0,0,0,0.08)', 0, (k * T) / 4, T, T / 4);
    box(g, line, 0, (k * T) / 4, T, 1.2);
    box(g, hi, 0, (k * T) / 4 + 1.2, T, 1);
  }
  g.globalAlpha = 0.5;
  rnd(g, 16, id.length, (a, b, c) => box(g, line, a * T, b * T, 6 + c * 14, 1));
  g.globalAlpha = 1;
});

function around(o) {
  const { map, x, y, deco } = o;
  const same = (dx, dy) => map.decoAt?.(x + dx, y + dy) === deco && map.tileAt(x + dx, y + dy) === TILE.WALL;
  return { n: !same(0, -1), s: !same(0, 1), w: !same(-1, 0), e: !same(1, 0) };
}

/** 天板と脚の卓（酒場の卓・宿の座卓） */
function table(P, x0, y0, T, H, o, st, K) {
  const f = around(o), m = st.inset;
  const X0 = x0 + (f.w ? m : 0), X1 = x0 + T - (f.e ? m : 0), Y0 = y0 + (f.n ? m : 0), Y1 = y0 + T - (f.s ? m : 0);
  const th = st.th, L = st.leg;
  underShade(P, X0 + 2, Y0 + 2, X1 + 3, Y1 + 3, 0.42, K);
  const legs = [[f.w && f.n, X0 + 2, Y0 + 2], [f.e && f.n, X1 - 2 - L, Y0 + 2], [f.w && f.s, X0 + 2, Y1 - 2 - L], [f.e && f.s, X1 - 2 - L, Y1 - 2 - L]];
  for (const [on, a, b] of legs) if (on) boxArt(P, a, b, a + L, b + L, 0, H - th, { top: null, front: st.dark }, K);
  const ap = st.apron;   // 幕板（天板の下の横木）
  if (f.s) boxArt(P, X0 + (f.w ? 3 : 0), Y1 - 5, X1 - (f.e ? 3 : 0), Y1 - 3, H - th - ap, H - th, { top: null, front: st.dark, side: null, kf: 0.8 }, K);
  boxArt(P, X0, Y0, X1, Y1, H - th, H, { top: plankTop(T, st.id, st.top, st.line, st.hi), uv: [X0 - x0, Y0 - y0, X1 - x0, Y1 - y0], front: st.edge, ks: 0.7, ao: 0.6 }, K);
  if (f.s) glQuad(null, P.ground(X0, Y1, H), P.ground(X1, Y1, H), P.ground(X1, Y1, H - 1.4), P.ground(X0, Y1, H - 1.4), 0, 0, 0, 0, withK([1, 0.93, 0.8, 0.35], K));
}
const TAVERN = { id: 'tav', inset: 4, th: 6, leg: 6, apron: 6, top: '#94613a', line: 'rgba(60,32,14,0.6)', hi: 'rgba(255,214,160,0.18)', edge: '#8a5a34', dark: '#5a3820' };
const ZATAKU = { id: 'zat', inset: 6, th: 5, leg: 6, apron: 3, top: '#6e3424', line: 'rgba(40,14,8,0.5)', hi: 'rgba(255,190,160,0.14)', edge: '#5a281a', dark: '#3a1810' };

/** 杯・湯のみ（小さな丸い形） */
function cup(P, cx, cy, h, r, tall, body, lid, K) {
  const c = rgba01(body);
  ovalGL(P.ground(cx + 2, cy + 1, h).x, P.ground(cx + 2, cy + 1, h).y, (r + 2) * P.ground(cx, cy, h).s, (r + 1) * 0.6 * P.ground(cx, cy, h).s, 'rgba(20,6,10,0.35)', K);
  latheGL(P, cx, cy, [{ h, r: r * 0.86 }, { h: h + tall, r }], { seg: 8, col: () => c, lid }, K);
}

/** 賭けの卓：びろうどの幕・革のふち・緑の羅紗 */
function casinoTable(P, x0, y0, T, H, o, K) {
  const f = around(o), m = 4;
  const X0 = x0 + (f.w ? m : 0), X1 = x0 + T - (f.e ? m : 0), Y0 = y0 + (f.n ? m : 0), Y1 = y0 + T - (f.s ? m : 0);
  underShade(P, X0 + 2, Y0 + 2, X1 + 3, Y1 + 3, 0.4, K);
  const skirt = art(`fu:cs:${T}`, T, 32, (g) => {
    box(g, '#7a1630', 0, 0, T, 32);
    for (let k = 0; k < 8; k++) { const gr = g.createLinearGradient((k * T) / 8, 0, ((k + 1) * T) / 8, 0); gr.addColorStop(0, 'rgba(0,0,0,0.42)'); gr.addColorStop(0.5, 'rgba(255,150,170,0.2)'); gr.addColorStop(1, 'rgba(0,0,0,0.42)'); g.fillStyle = gr; g.fillRect((k * T) / 8, 0, T / 8, 32); }
    fade(g, 0, 0, T, 9, 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
    box(g, '#d8a93a', 0, 26, T, 2.4); box(g, '#ffe29a', 0, 26, T, 0.8);
    for (let k = 0; k < 16; k++) box(g, k % 2 ? '#b8862a' : '#e8c060', (k * T) / 16 + 0.5, 28.4, T / 16 - 1, 3.6);
  });
  const v = Math.floor(hash(o.x, o.y, 7) * 4);
  const felt = art(`fu:cf:${v}:${T}`, T, T, (g) => {
    const gr = g.createRadialGradient(T / 2, T / 2, 4, T / 2, T / 2, T * 0.75);
    gr.addColorStop(0, '#2c9060'); gr.addColorStop(1, '#1a5e40');
    g.fillStyle = gr; g.fillRect(0, 0, T, T);
    rnd(g, 60, v, (a, b, c) => box(g, c < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)', a * T, b * T, 2, 1));
    g.strokeStyle = 'rgba(255,230,160,0.6)'; g.lineWidth = 1.2;
    g.strokeRect(9, 9, T - 18, T - 18);
    g.beginPath(); g.arc(T / 2, T / 2, 10, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(255,111,174,0.85)'; smallHeart(g, T / 2, T / 2, 6);
    if (v < 2) for (const [dx, dy, a] of [[13, 14, -0.2], [20, 16, 0.12]]) {
      g.save(); g.translate(dx + 4, dy + 6); g.rotate(a);
      box(g, 'rgba(0,0,0,0.3)', -4, -5, 10, 13); box(g, '#ffffff', -5, -7, 10, 13); box(g, '#c8285a', -4, -6, 8, 11); box(g, 'rgba(255,255,255,0.65)', -1.5, -2, 3, 3);
      g.restore();
    }
  });
  boxArt(P, X0 + (f.w ? 3 : 0), Y0, X1 - (f.e ? 3 : 0), Y1 - (f.s ? 3 : 0), 0, H, { top: felt, uv: [X0 - x0, Y0 - y0, X1 - x0, Y1 - y0], front: f.s ? skirt : null, side: skirt, ks: 0.66, ao: 0.85 }, K);
  // 革のふち（はしの辺だけ。床より 3px 高い）
  const R = 6, rim = { top: '#8a2338', front: '#5e1424', ks: 0.8, ao: 0.6 };
  if (f.n) boxArt(P, X0, Y0, X1, Y0 + R, H - 4, H + 3, rim, K);
  if (f.w) boxArt(P, X0, Y0, X0 + R, Y1, H - 4, H + 3, rim, K);
  if (f.e) boxArt(P, X1 - R, Y0, X1, Y1, H - 4, H + 3, rim, K);
  if (v !== 1) {   // 賭け札の山
    const cs = ['#ff3d7f', '#ffd36b', '#7a5cff'];
    for (let k = 0; k < 2; k++) { const c = rgba01(cs[(v + k) % 3]); latheGL(P, x0 + T * (0.68 + 0.12 * k), y0 + T * (0.7 - 0.1 * k), [{ h: H, r: 4 }, { h: H + 4 + 3 * k, r: 4 }], { seg: 8, col: () => c, lid: [Math.min(1, c[0] * 1.2 + 0.1), c[1] * 1.1 + 0.1, c[2] * 1.1 + 0.1, 1] }, K); }
  }
  if (f.s) {
    boxArt(P, X0, Y1 - R, X1, Y1, H - 4, H + 3, rim, K);
    glQuad(null, P.ground(X0, Y1 - R, H + 3), P.ground(X1, Y1 - R, H + 3), P.ground(X1, Y1 - R + 2, H + 3), P.ground(X0, Y1 - R + 2, H + 3), 0, 0, 0, 0, withK([1, 0.7, 0.75, 0.35], K));
  }
}

/** 酒場・クラブのカウンター：張り出した天板・鏡板・足かけの棒・瓶 */
function counter(P, x0, y0, T, H, o, K) {
  const f = around(o), club = o.terrain === 'club';
  const wood = club ? '#4a2a5e' : '#7a4a2a';
  const X0 = x0 + (f.w ? 5 : 0), X1 = x0 + T - (f.e ? 5 : 0), Y1 = y0 + T - (f.s ? 8 : 0), Y0 = y0 + (f.n ? 5 : 0);
  underShade(P, X0, Y0, X1 + 4, y0 + T, 0.4, K);
  const panel = art(`fu:co:${club ? 1 : 0}:${T}`, T, 40, (g) => {
    box(g, wood, 0, 0, T, 40);
    for (let k = 0; k < 2; k++) { const a = (k * T) / 2 + 5; box(g, 'rgba(0,0,0,0.32)', a, 8, T / 2 - 10, 22); box(g, club ? '#5c3576' : '#8a5632', a + 2, 10, T / 2 - 13, 19); bevel(g, a + 2, 10, T / 2 - 13, 19, 0.2, 0.3); }
    fade(g, 0, 0, T, 10, 'rgba(0,0,0,0.6)', 'rgba(0,0,0,0)');
    box(g, 'rgba(0,0,0,0.35)', 0, 35, T, 5);
    if (club) { box(g, '#ff5fd2', 0, 32, T, 1.6); box(g, 'rgba(255,95,210,0.25)', 0, 29, T, 7); }
  });
  boxArt(P, X0, Y0, X1, Y1, 0, H - 5, { top: null, front: f.s ? panel : null, side: panel, ao: 0.8 }, K);
  if (f.s) boxArt(P, X0, Y1 + 3, X1, Y1 + 5, 9, 11.5, { top: '#ffe29a', front: club ? '#c86ad8' : '#d8a93a', ks: 0.8 }, K);   // 足かけの棒
  boxArt(P, x0 + (f.w ? 1 : 0), y0 + (f.n ? 2 : 0), x0 + T - (f.e ? 1 : 0), y0 + T - (f.s ? 1 : 0), H - 5, H, { top: plankTop(T, club ? 'coc' : 'cou', club ? '#6a3f86' : '#a8703f', 'rgba(50,24,10,0.45)', 'rgba(255,230,190,0.2)'), front: club ? '#5a3474' : '#8e5c32', ks: 0.7 }, K);
  const v = hash(o.x, o.y, 2);
  const cs = [['#ff8fe0', '#8a2a6a'], ['#7fdcff', '#1c5a7a'], ['#ffd36b', '#7a4a14']][Math.floor(v * 3)];
  const px = x0 + 12 + hash(o.x, o.y, 3) * 30, py = y0 + T * 0.36;
  if (hash(o.x, o.y, 5) < 0.7) {   // 瓶
    const b = rgba01(cs[1]), n = rgba01(cs[0]);
    latheGL(P, px, py, [{ h: H, r: 5 }, { h: H + 13, r: 5 }, { h: H + 17, r: 2.2 }, { h: H + 23, r: 2.2 }], { seg: 7, col: (j) => (j < 2 ? b : n), lid: cs[0] }, K);
  }
  if (hash(o.x, o.y, 6) < 0.6) cup(P, x0 + T - 12 - hash(o.x, o.y, 8) * 14, y0 + T * 0.62, H, 4, 7, '#d8e6f0', cs[0], K);
}

/** 長椅子：座面・背もたれ・ひじ掛け。背もたれは、となりの壁のほうへ */
function sofa(P, x0, y0, T, H, o, K) {
  const f = around(o), wine = o.wine;
  const C = wine ? { a: '#8e2442', b: '#5e1630', c: '#a63456', id: 'w' } : { a: '#c23a88', b: '#7c1c58', c: '#dc58a4', id: 'p' };
  const wall = (dx, dy) => o.map.tileAt(o.x + dx, o.y + dy) === TILE.WALL && !o.furnAt(o.x + dx, o.y + dy);
  const row = !f.w || !f.e, col = !row && (!f.n || !f.s);
  const back = col ? (wall(1, 0) && !wall(-1, 0) ? 'e' : 'w') : !row && wall(-1, 0) && !wall(0, -1) ? 'w' : !row && wall(1, 0) && !wall(0, -1) ? 'e' : wall(0, 1) && !wall(0, -1) ? 's' : 'n';
  const cushion = art(`fu:so:${C.id}:${T}`, T, T, (g) => {
    box(g, C.a, 0, 0, T, T);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const cx = ((c + 0.5) * T) / 3, cy = ((r + 0.5) * T) / 3;
      const gr = g.createRadialGradient(cx - 3, cy - 4, 1, cx, cy, T / 5);
      gr.addColorStop(0, 'rgba(255,220,240,0.34)'); gr.addColorStop(0.7, 'rgba(255,220,240,0)'); gr.addColorStop(1, 'rgba(40,0,24,0.28)');
      g.fillStyle = gr; g.fillRect((c * T) / 3, (r * T) / 3, T / 3, T / 3);
    }
    g.fillStyle = C.b;
    for (let r = 1; r < 3; r++) for (let c = 1; c < 3; c++) { g.beginPath(); g.arc((c * T) / 3, (r * T) / 3, 2, 0, Math.PI * 2); g.fill(); }
  });
  const front = art(`fu:sf:${C.id}:${T}`, T, 24, (g) => {
    box(g, C.a, 0, 0, T, 24); fade(g, 0, 0, T, 4, 'rgba(255,220,240,0.45)', 'rgba(255,220,240,0)');
    box(g, C.b, 0, 10, T, 2); fade(g, 0, 12, T, 12, 'rgba(40,0,24,0.2)', 'rgba(40,0,24,0.55)');
    box(g, 'rgba(40,0,24,0.4)', T - 1.2, 0, 1.2, 10);
  });
  const seat = 20, hi = 42, tb = 13, x1 = x0 + T, y1 = y0 + T;
  const a = { X0: x0 + (f.w ? 2 : 0), X1: x1 - (f.e ? 2 : 0), Y0: y0 + (f.n ? 3 : 0), Y1: y1 - (f.s ? 4 : 0) };
  underShade(P, a.X0, a.Y0, a.X1 + 4, a.Y1 + 4, 0.42, K);
  const seatBox = () => boxArt(P, back === 'w' ? a.X0 + tb : a.X0, back === 'n' ? a.Y0 + tb : a.Y0, back === 'e' ? a.X1 - tb : a.X1, back === 's' ? a.Y1 - tb : a.Y1, 2, seat, { top: cushion, front, ks: 0.7 }, K);
  const backBox = () => boxArt(P, back === 'e' ? a.X1 - tb : a.X0, back === 's' ? a.Y1 - tb : a.Y0, back === 'w' ? a.X0 + tb : a.X1, back === 'n' ? a.Y0 + tb : a.Y1, 2, hi, { top: C.c, front: back === 'n' ? cushion : C.b, side: back === 'n' || back === 's' ? C.b : cushion, ks: 0.75, ao: 0.6 }, K);
  const arm = (X0, Y0, X1, Y1) => boxArt(P, X0, Y0, X1, Y1, 2, 30, { top: C.c, front, ks: 0.7 }, K);
  const A = 8;
  if (back === 's') seatBox();
  else if (back === 'n') backBox();
  else if ((back === 'w') === (P.tx > x0 + T / 2)) backBox();
  else seatBox();
  if (back === 'n' || back === 's') {
    const ya = back === 'n' ? a.Y0 + tb : a.Y0, yb = back === 'n' ? a.Y1 : a.Y1 - tb;
    if (back === 'n') seatBox();
    if (f.w) arm(a.X0, ya, a.X0 + A, yb);
    if (f.e) arm(a.X1 - A, ya, a.X1, yb);
    if (back === 's') backBox();
  } else {
    const xa = back === 'w' ? a.X0 + tb : a.X0, xb = back === 'w' ? a.X1 : a.X1 - tb;
    if (f.n) arm(xa, a.Y0, xb, a.Y0 + A);
    if ((back === 'w') === (P.tx > x0 + T / 2)) seatBox(); else backBox();
    if (f.s) arm(xa, a.Y1 - A, xb, a.Y1);
  }
}

// ---- 岩・樽・がらくた ----
const ROCKS = {
  onsen: ['#78747f', '#8f9a78'], sakura: ['#7a757e', '#7f9a62'], pavilion: ['#847f88', '#8a9a74'], lakeside: ['#7d7268', '#948674'],
  poolBeach: ['#8d8072', '#a89a86'], dormShrine: ['#7d7a80', '#7f9a62'], gymField: ['#7d7a80', '#8a9a70']
};
/** 岩 1 つ：でこぼこの丸い形。上のほうは、苔（砂）の色 */
function rock(P, cx, cy, r, h, seed, body, moss, K, seg = 11) {
  shadowGL(P, cx + 3, cy + 3, r * 1.12, r * 0.62, 0.34, K);
  const noise = (k, j) => (0.86 + 0.26 * hash(k, seed, 71)) * (j === 0 ? 1 : 0.94 + 0.12 * hash(k * 3 + j, seed, 72));
  const jit = (k, j) => 0.92 + 0.16 * hash(k * 5 + j, seed, 73);
  const col = (j, k) => { const c = j >= 3 ? moss : body, q = jit(k, j) * (j === 0 ? 0.55 : 1); return [c[0] * q, c[1] * q, c[2] * q]; };
  latheGL(P, cx, cy, [{ h: 0, r }, { h: h * 0.42, r: r * 0.97 }, { h: h * 0.78, r: r * 0.76 }, { h, r: r * 0.44 }], { seg, noise, col, sy: 0.82, lid: [moss[0] * 1.08, moss[1] * 1.08, moss[2] * 1.08, 1] }, K);
}
const stave = (T) => art(`fu:st:${T}`, T, 64, (g) => {
  box(g, '#8a5a30', 0, 0, T, 64);
  for (let k = 0; k < 6; k++) { box(g, k % 2 ? 'rgba(255,210,150,0.12)' : 'rgba(0,0,0,0.12)', (k * T) / 6, 0, T / 6, 64); box(g, 'rgba(40,20,8,0.7)', (k * T) / 6, 0, 1.4, 64); }
  for (const h of [9, 47]) { box(g, '#3c3a42', 0, h, T, 7); box(g, '#74727e', 0, h, T, 1.6); box(g, 'rgba(0,0,0,0.4)', 0, h + 7, T, 1.6); }
});
const lidArt = (T) => art(`fu:lid:${T}`, 48, 48, (g) => {
  g.beginPath(); g.arc(24, 24, 24, 0, Math.PI * 2); g.clip();
  box(g, '#4a2e18', 0, 0, 48, 48);
  g.beginPath(); g.arc(24, 24, 20, 0, Math.PI * 2); g.clip();
  box(g, '#a4703e', 0, 0, 48, 48);
  for (let k = 0; k < 5; k++) box(g, 'rgba(50,24,8,0.6)', 5 + k * 9, 0, 1.4, 48);
  box(g, 'rgba(0,0,0,0.25)', 0, 0, 48, 8);
});
function barrel(P, cx, cy, r, H, T, K) {
  shadowGL(P, cx + 4, cy + 4, r * 1.3, r * 0.8, 0.36, K);
  latheGL(P, cx, cy, [{ h: 0, r: r * 0.86 }, { h: H * 0.28, r: r * 0.98 }, { h: H * 0.6, r: r }, { h: H, r: r * 0.86 }], { seg: 12, img: stave(T), wrap: 2, col: () => [1.12, 1.12, 1.12], lid: lidArt(T) }, K);
}
const crateArt = (T) => art(`fu:cr:${T}`, 40, 40, (g) => {
  box(g, '#7a5a3a', 0, 0, 40, 40);
  for (let k = 0; k < 4; k++) { box(g, k % 2 ? '#8a6844' : '#7e5e3c', 0, k * 10, 40, 9); box(g, 'rgba(30,16,6,0.55)', 0, k * 10 + 9, 40, 1.2); }
  g.strokeStyle = '#5e4228'; g.lineWidth = 5; g.beginPath(); g.moveTo(4, 36); g.lineTo(36, 4); g.stroke();
  g.strokeStyle = 'rgba(255,220,170,0.2)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(2, 34); g.lineTo(34, 2); g.stroke();
  for (const [x, y, w, h] of [[0, 0, 40, 5], [0, 35, 40, 5], [0, 0, 5, 40], [35, 0, 5, 40]]) { box(g, '#94714a', x, y, w, h); bevel(g, x, y, w, h, 0.18, 0.35); }
  g.fillStyle = '#3a2a1c'; for (const a of [2.5, 37.5]) for (const b of [2.5, 37.5]) { g.beginPath(); g.arc(a, b, 1, 0, Math.PI * 2); g.fill(); }
});
/** がらくた：木箱の山と、さびたドラム缶 */
function junk(P, x0, y0, T, o, K) {
  const s = o.x * 31 + o.y * 17, h = (k) => hash(o.x, o.y, 80 + k), cr = crateArt(T);
  const one = (cx, cy, w, z, tall) => boxArt(P, x0 + cx - w / 2, y0 + cy - w / 2, x0 + cx + w / 2, y0 + cy + w / 2, z, z + tall, { top: cr, front: cr, ks: 0.6, ao: 0.7 }, K);
  underShade(P, x0 + 5, y0 + 8, x0 + T, y0 + T, 0.36, K);
  const left = h(0) < 0.5, c = rgba01('#5d6a6c'), rust = rgba01('#8a5a3c');
  one(left ? 21 : 43, 20, 30, 0, 27);
  latheGL(P, x0 + (left ? 48 : 16), y0 + 24, [{ h: 0, r: 11 }, { h: 10, r: 11 }, { h: 10.4, r: 12 }, { h: 12, r: 12 }, { h: 12.4, r: 11 }, { h: 26, r: 11 }], { seg: 10, col: (j, k) => ((k + s) % 4 === 0 ? rust : c), lid: '#77868a' }, K);
  one((left ? 40 : 24) + h(1) * 4, 46, 23 + h(2) * 4, 0, 18 + h(3) * 4);
  if (h(4) < 0.6) one(left ? 20 : 44, 21, 19, 27, 15);
}
/** がれき（こわせる）：大小の石の山と、ひびの光 */
function rubble(P, x0, y0, T, o, time, K) {
  const h = (k) => hash(o.x, o.y, 90 + k), body = rgba01('#6e6154'), top = rgba01('#8d7f6e');
  const list = [[32, 24, 20, 32], [14, 34, 13, 18], [50, 32, 14, 21], [24, 48, 12, 14], [44, 50, 11, 12]];
  list.forEach(([cx, cy, r, t], k) => rock(P, x0 + cx + h(k) * 4 - 2, y0 + cy + h(k + 6) * 4 - 2, r * (0.92 + 0.16 * h(k + 12)), t * (0.9 + 0.2 * h(k + 18)), o.x * 7 + o.y * 13 + k, body, top, K, 9));
  // こわせるしるし：ひびの光
  const a = 0.45 + 0.25 * Math.sin(time * 3 + o.x), F = (u, z) => P.ground(x0 + u, y0 + 40, z);
  const line = [F(25, 30), F(32, 20), F(28, 13), F(37, 2)];
  for (let k = 0; k < 3; k++) lineGL(line[k], line[k + 1], 2.2 * line[k].s, `rgba(255,214,236,${a.toFixed(3)})`, K);
}
const stallFace = (T) => art(`fu:sl:${T}`, T, 60, (g) => {
  box(g, '#6a452e', 0, 0, T, 60);
  for (let k = 0; k < 5; k++) { box(g, k % 2 ? 'rgba(255,210,160,0.08)' : 'rgba(0,0,0,0.1)', (k * T) / 5, 0, T / 5, 60); box(g, 'rgba(30,12,4,0.5)', (k * T) / 5, 0, 1.4, 60); }
  box(g, '#8a5c3c', 0, 0, T, 6); bevel(g, 0, 0, T, 6);
  g.fillStyle = '#ff7fb8'; g.beginPath(); g.moveTo(8, 6); g.lineTo(T - 8, 6); g.lineTo(T - 8, 34); g.lineTo(T / 2, 44); g.lineTo(8, 34); g.closePath(); g.fill();   // 桃色の布
  fade(g, 8, 6, T - 16, 9, 'rgba(80,0,40,0.45)', 'rgba(80,0,40,0)');
  g.fillStyle = '#fff0f6'; smallHeart(g, T / 2, 22, 8);
  fade(g, 0, 42, T, 18, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.5)');
});
export const stallFrontArt = stallFace;

/**
 * 置き物 1 マスを、形で描く。描けたら true（ここに無い種類は false）
 *   o：{ map, x, y, deco, terrain, time, wine（学園の長椅子）, furnAt(x, y)（そのマスが置き物か） }
 */
export function furnitureGL(P, x0, y0, T, H, o, K) {
  const cx = x0 + T / 2, cy = y0 + T / 2;
  switch (o.deco) {
    case DECO.TTABLE: {
      table(P, x0, y0, T, H, o, TAVERN, K);
      const v = hash(o.x, o.y, 4);
      if (v < 0.55) cup(P, x0 + 20 + 22 * hash(o.x, o.y, 9), y0 + 24 + 12 * hash(o.x, o.y, 10), H, 5, 9, '#b98a50', '#fff4d8', K);
      return true;
    }
    case DECO.ZATAKU:
      table(P, x0, y0, T, H + 2, o, ZATAKU, K);
      cup(P, x0 + T * 0.36, y0 + T * 0.42, H + 2, 4, 5, '#e8e0d0', '#7a9a4a', K);
      cup(P, x0 + T * 0.62, y0 + T * 0.56, H + 2, 6, 2, '#c86a8a', '#ffb4cf', K);
      return true;
    case DECO.CTABLE: casinoTable(P, x0, y0, T, H, o, K); return true;
    case DECO.COUNTER: counter(P, x0, y0, T, H, o, K); return true;
    case DECO.SOFA: sofa(P, x0, y0, T, H, o, K); return true;
    case DECO.BARREL: barrel(P, cx, cy, 20, H, T, K); return true;
    case DECO.JUNK: if (isDrum(o.map, o.x, o.y)) drumGL(P, x0, y0, T, o, K); else junk(P, x0, y0, T, o, K); return true;
    case DECO.RUBBLE: rubble(P, x0, y0, T, o, o.time, K); return true;
    case DECO.ROCK: {
      const [b, m] = ROCKS[o.terrain] ?? ROCKS.onsen, s = o.x * 13 + o.y * 29, h = (k) => hash(o.x, o.y, 100 + k);
      if (h(0) < 0.6) rock(P, x0 + 14 + 6 * h(1), y0 + 18, 13, 13 + 8 * h(2), s + 1, rgba01(b), rgba01(m), K, 9);   // 小さい石をそえる
      rock(P, cx + 4 * h(3), cy + 3, 23 + 4 * h(4), 19 + 12 * h(5), s, rgba01(b), rgba01(m), K);
      return true;
    }
    default: return false;
  }
}
