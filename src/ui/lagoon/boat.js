// File: src/ui/lagoon/boat.js
// 小舟（2026-12-31 作り直し）：両はしのとがった、細い舟。ゆっくり上下し、わずかにかたむき、岸に綱でつながる
//   前は、回して作った楕円の皿に、四角いふたが乗り、舳先の金の飾りが離れて宙に浮いていた
//   奥の板の内がわ → 床の板 → 積み荷 → 手前の板 → 舳先、の順に、GPU の面でためる。花の舟と、日よけの下に品物を並べた舟の 2 通り
import { hash } from '../cellHash.js';
import { art } from '../dungeonRealism.js';
import { faceGL, lineGL, ovalGL } from '../boxGL.js';
import { glQuad } from '../glScene.js';
import { box, fade } from '../relief/paintKit.js';
import { withK } from '../relief/shapes.js';
import { decoOf, floorOf, waterOf } from './where.js';

const LEN = 29, BEAM = 11.5, SEG = 8;   // 長さと幅の半分（px）・面の数
const BOB = [2.2, 4.4], ROLL = [1, 6.5];   // 上下・かたむき [大きさ（px）, 何秒で 1 回]
const US = Array.from({ length: SEG + 1 }, (_, i) => (i / SEG) * 2 - 1);
const half = (u) => BEAM * Math.max(0, 1 - Math.abs(u) ** 2.4) ** 0.8;
const rim = (u) => 10 + 9 * Math.abs(u) ** 2.6;   // ふちの高さ：両はしが、弓なりに上がる
const HULL = [['#f1e9f7', '#c3b4d4', '#ec92b8'], ['#f3c0d4', '#cf8fae', '#fff6fb'], ['#d9cdf2', '#a596cc', '#e8c66a']];   // [横腹, 下のほう, 帯]

const card = (P, img, x0, x1, y, hTop, hBot, K) => glQuad(img, ...P.front(x0, x1, y, hTop, hBot), 0, 0, img.width, img.height, withK([1, 1, 1, 1], K));

const bouquet = (v) => art(`lagoon:heap:${v}`, 56, 34, (g) => {
  for (let i = 0; i < 46; i++) {
    const t = hash(i, v, 111), a = 28 + (hash(i, v, 112) - 0.5) * 46 * (0.4 + 0.6 * t), b = 30 - (1 - Math.abs(a - 28) / 28) * 24 * hash(i, v, 113) ** 0.6, c = [['#ffb0cf', '#ffd9e8'], ['#fff2f8', '#ffd0e2'], ['#d9bcff', '#efe0ff'], ['#ffd2a8', '#fff0d6']][(v + (i % 5 === 0 ? 1 : 0)) % 4];
    if (i % 4 === 0) { g.fillStyle = '#4e8a72'; g.beginPath(); g.ellipse(a, b, 5, 3, t * 3, 0, Math.PI * 2); g.fill(); continue; }
    g.fillStyle = 'rgba(70,24,80,0.35)'; g.beginPath(); g.arc(a, b + 1.6, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = c[0]; g.beginPath(); g.arc(a, b, 3.8, 0, Math.PI * 2); g.fill(); g.fillStyle = c[1]; g.beginPath(); g.arc(a - 0.8, b - 1, 2, 0, Math.PI * 2); g.fill();
  }
});
const awning = () => art('lagoon:awning', 48, 24, (g) => { for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#fff5fa' : '#f29ac0'; g.fillRect(k * 8, 0, 8, 17); g.beginPath(); g.arc(k * 8 + 4, 17, 4, 0, Math.PI); g.fill(); } fade(g, 0, 0, 48, 17, 'rgba(255,255,255,0.25)', 'rgba(80,10,60,0.22)'); });
/** 品物：果物のかご・香水のびん・湯気の立つ鍋 */
const goods = (v) => art(`lagoon:goods:${v}`, 40, 22, (g) => {
  const basket = (x, w, cols) => {
    for (let i = 0; i < 7; i++) { g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(x + 2 + (i % 4) * (w - 4) / 3, 11 - (i > 3 ? 4 : 0), 3, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x + 1 + (i % 4) * (w - 4) / 3, 9 - (i > 3 ? 4 : 0), 1.4, 1.4); }
    box(g, '#b98a5c', x, 12, w, 9); box(g, '#d9b080', x, 12, w, 2); for (let k = 1; k < 4; k++) box(g, 'rgba(90,54,30,0.4)', x + (k * w) / 4, 14, 1, 7);
  };
  basket(1, 15, v % 2 ? ['#ff8fae', '#ffc2d2'] : ['#ffb45e', '#ffe08a']);
  if (v < 2) { box(g, '#8a7ab8', 20, 9, 17, 12); box(g, '#b8a8e0', 20, 9, 17, 2.4); g.fillStyle = '#fff0d8'; g.beginPath(); g.ellipse(28.5, 9, 7.4, 2.6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#f2b8a0'; g.beginPath(); g.ellipse(28.5, 9, 5.6, 1.7, 0, 0, Math.PI * 2); g.fill(); } else {
    for (const [x, h, c] of [[21, 11, '#ff9cc2'], [27, 14, '#c79cf0'], [33, 10, '#8fd0c8']]) { box(g, c, x, 21 - h, 5, h); box(g, 'rgba(255,255,255,0.5)', x + 1, 22 - h, 1.2, h - 3); box(g, '#e8c66a', x + 1.4, 18.6 - h, 2.2, 2.6); }
  }
});
const steam = () => art('lagoon:boatSteam', 32, 32, (g) => { const q = g.createRadialGradient(16, 16, 1, 16, 16, 15); q.addColorStop(0, 'rgba(255,248,244,0.8)'); q.addColorStop(1, 'rgba(255,240,244,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); });

/** 岸につなぐ所：西 → 東 → 北の順に、水でないとなり */
function mooring(m, x, y, T, x0, y0) {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1]]) {
    if (waterOf(m, x + dx, y + dy) || !m.explored?.[(y + dy) * m.w + x + dx] || (!floorOf(m, x + dx, y + dy) && decoOf(m, x + dx, y + dy) === 0)) continue;
    return dy ? { d: 1, x: x0 + T * 0.86, y: y0 - 3 } : { d: dx, x: x0 + (dx < 0 ? -4 : T + 4), y: y0 + T * 0.5 };
  }
  return null;
}

/** 舟 1 つ。o：{ map, x, y, time } */
export function boat(P, x0, y0, T, o, K) {
  const s = hash(o.x, o.y, 103), t = o.time ?? 0, up = BOB[0] * Math.sin((t / BOB[1]) * Math.PI * 2 + s * 6), roll = ROLL[0] * Math.sin((t / ROLL[1]) * Math.PI * 2 + s * 9);
  const cx = x0 + T / 2, cy = y0 + T * 0.56, [c, low, band] = HULL[Math.floor(s * 3)], q = P.ground(cx, cy), dark = (k) => ({ ...K, tint: (K?.tint ?? [1, 1, 1]).map((v) => v * k) });
  const at = (u, side, h) => P.ground(cx + u * LEN, cy + side, Math.max(0, h + up + roll * u));
  const top = US.map((u) => [at(u, -half(u), rim(u)), at(u, half(u), rim(u))]), deck = US.map((u) => [at(u * 0.92, -half(u) * 0.8, 5), at(u * 0.92, half(u) * 0.8, 5)]), foot = US.map((u) => P.ground(cx + u * LEN * 0.84, cy + half(u) * 0.62, 0));
  ovalGL(q.x, q.y + 2 * q.s, 31 * q.s, 11 * q.s, 'rgba(12,12,48,0.4)', K);
  const M = o.map && mooring(o.map, o.x, o.y, T, x0, y0);
  if (M) {   // 岸の金の輪と、たるんだ綱
    const a = { x: cx + M.d * LEN, y: cy, h: rim(1) + up }, pt = (k) => P.ground(a.x + (M.x - a.x) * k, a.y + (M.y - a.y) * k, Math.max(0.5, a.h + (3 - a.h) * k - 22 * k * (1 - k)));
    for (let k = 0; k < 5; k++) lineGL(pt(k / 5), pt((k + 1) / 5), 1.6 * q.s, '#e9dcc0', K);
    const e = pt(1); ovalGL(e.x, e.y, 3 * e.s, 2.4 * e.s, '#e8c66a', K); ovalGL(e.x, e.y, 1.6 * e.s, 1.2 * e.s, '#6a5a78', K);
  }
  for (let i = 0; i < SEG; i++) faceGL(top[i][0], top[i + 1][0], deck[i + 1][0], deck[i][0], low, dark(0.62));   // 奥の板の、内がわ
  for (let i = 0; i < SEG; i++) faceGL(deck[i][0], deck[i + 1][0], deck[i + 1][1], deck[i][1], i % 2 ? '#a5838f' : '#b8959e', K);   // 床の板
  for (let i = 0; i < SEG; i++) lineGL(top[i][0], top[i + 1][0], 1.8 * q.s, '#fdf9ff', dark(0.86));
  if (s < 0.6) card(P, bouquet(Math.floor(s * 40) % 4), cx - 19, cx + 19, cy + 3, 31 + up, 5 + up, K);
  else {
    const h1 = 55 + up, v = Math.floor(s * 50) % 4;
    for (const d of [-16, 16]) lineGL(P.ground(cx + d, cy - 4, 8 + up), P.ground(cx + d, cy - 4, h1 - 5), 2.2 * q.s, '#f6eefc', dark(0.9));
    card(P, goods(v), cx - 17, cx + 17, cy + 2, 25 + up, 6 + up, K);
    if (v < 2) for (let k = 0; k < 2; k++) { const u = (t / 5 + k * 0.5 + s) % 1, z = 24 + up + 18 * u, r = 4 + 5 * u; card(P, steam(), cx + 8 - r + 2 * Math.sin(t * 0.8 + k * 3), cx + 8 + r + 2 * Math.sin(t * 0.8 + k * 3), cy + 2, z + r, z - r, { ...K, alpha: (K?.alpha ?? 1) * 0.42 * Math.sin(Math.PI * u) }); }
    card(P, awning(), cx - 22, cx + 22, cy + 5, h1 + 6, h1 - 15, K);
  }
  for (let i = 0; i < SEG; i++) {   // 手前の横腹：とがったはしほど、奥へ回りこむので暗い
    const k = 1 - 0.3 * Math.abs(US[i] + US[i + 1]) / 2, a = top[i][1], b = top[i + 1][1], d = foot[i + 1], e = foot[i], mid = (p, r, z) => ({ x: p.x + (r.x - p.x) * z, y: p.y + (r.y - p.y) * z });
    faceGL(a, b, d, e, low, dark(k * 0.9));
    faceGL(a, b, mid(b, d, 0.66), mid(a, e, 0.66), c, dark(k));
    faceGL(mid(a, e, 0.3), mid(b, d, 0.3), mid(b, d, 0.46), mid(a, e, 0.46), band, dark(k));
  }
  for (let i = 0; i < SEG; i++) lineGL(top[i][1], top[i + 1][1], 2.4 * q.s, '#fffaff', K);
  for (const d of [-1, 1]) {   // 舳先：横腹のはしから、そのまま巻き上がる金の飾り
    const L = [[LEN - 0.5, 18], [LEN + 3, 23], [LEN + 4.4, 29], [LEN + 2.6, 34], [LEN - 0.6, 34.4]].map(([x, h]) => P.ground(cx + d * x, cy, h + up + roll * d));
    for (let i = 0; i < 4; i++) lineGL(L[i], L[i + 1], (3.6 - i * 0.55) * q.s, i ? '#e8c66a' : '#d9b254', K);
    ovalGL(L[4].x, L[4].y, 2.3 * q.s, 2.3 * q.s, '#ffe7a8', K);
  }
  const l = s < 0.6 ? P.ground(cx + LEN + 4 + Math.sin(t * 0.9 + s * 7), cy, 20 + up + roll) : P.ground(cx + 1.6 * Math.sin(t * 0.9 + s * 7), cy + 5, 35 + up);   // つり灯り：花の舟は舳先に、品物の舟は日よけの下に
  ovalGL(l.x, l.y, 10 * l.s, 10 * l.s, 'rgba(255,204,140,0.26)', K); ovalGL(l.x, l.y, 3.8 * l.s, 4.8 * l.s, '#ffdf9c', K); ovalGL(l.x - 0.8 * l.s, l.y - l.s, 1.7 * l.s, 2.2 * l.s, '#fffbe6', K);
}
