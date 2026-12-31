// File: src/ui/east/hut.js
// 竹林の庵と、縁日の社（2026-12-31）：壁の面の絵・茅葺きの軒・社の大屋根
//   庵：外は、土壁と丸い窓（中の行灯の色）・腰板。上は、分厚い茅の屋根が、軒まで下りてくる。中は、じゅらく壁と、竹の見える丸窓
//   社：入れない建物。朱の柱・白い壁・閉じた格子戸と、足もとの朱い欄干（全部の間口に通す）と賽銭箱。上に、反りのある大屋根
import { artCache } from '../drawKit.js';
import { hash } from '../cellHash.js';
import { glFx, glQuad, glSceneActive } from '../glScene.js';
import { boxArt } from '../relief/shapes.js';
import { domainCovers } from '../domain/cover.js';
import { seenK, woodsPlan } from './woods.js';
import { lantern } from './strings.js';

const art = artCache(2), W = 64, H = 236, TAU = Math.PI * 2;
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const vfade = (g, x, y, w, h, a, b) => { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); };
const EAVE = 146;   // 茅の軒の、下のはしの高さ
const Y = (h) => H - h;   // 高さ h の、絵の中の y

/** 茅：細い藁を、たてに重ねる */
function thatch(g, x, y, w, h, seed, tone = 0) {
  vfade(g, x, y, w, h, ['#8f7a4e', '#6d6a4a'][tone], ['#6a5534', '#4e4c36'][tone]);
  for (let k = 0; k < (w * h) / 26; k++) { const u = hash(k, seed, 1301), v = hash(seed, k, 1302), l = 9 + 12 * hash(k, seed, 1303); box(g, ['rgba(226,200,140,0.32)', 'rgba(52,36,20,0.34)', 'rgba(180,150,96,0.34)', 'rgba(250,232,180,0.2)'][k % 4], x + u * (w - 1.4), y + v * Math.max(1, h - l), 1.3, l); }
}
const outerArt = (v, post) => art(`hutOut:${v}:${post}`, W, H, (g) => {
  // 土壁
  box(g, '#b79468', 0, Y(EAVE), W, EAVE); vfade(g, 0, Y(EAVE), W, 44, 'rgba(40,20,14,0.72)', 'rgba(40,20,14,0)');
  for (let k = 0; k < 90; k++) box(g, k % 2 ? 'rgba(255,232,190,0.24)' : 'rgba(96,62,36,0.24)', hash(k, v, 1304) * 60, Y(EAVE) + hash(v, k, 1305) * 92, 2 + 5 * hash(k, 3, 1306), 1.2);
  // 腰板と、土台の石
  for (let k = 0; k < 8; k++) { box(g, k % 2 ? '#5a3c28' : '#654630', k * 8, Y(50), 8, 42); box(g, 'rgba(24,10,6,0.6)', k * 8, Y(50), 1, 42); }
  box(g, '#7c5638', 0, Y(54), W, 5); box(g, 'rgba(255,220,170,0.35)', 0, Y(54), W, 1.2);
  box(g, '#4b4a48', 0, Y(9), W, 9); for (let k = 0; k < 4; k++) { box(g, ['#7f7d76', '#918e84', '#75736e', '#88857d'][k], k * 16 + 1, Y(8), 14, 8); box(g, 'rgba(255,255,240,0.3)', k * 16 + 1, Y(8), 14, 1.2); }
  if (v === 0) {   // 丸い窓：中の行灯の明かり
    const cy = Y(96); g.fillStyle = '#4a2f1e'; g.beginPath(); g.arc(32, cy, 23, 0, TAU); g.fill();
    const q = g.createRadialGradient(30, cy + 6, 2, 32, cy, 21); q.addColorStop(0, '#fff3c4'); q.addColorStop(0.55, '#ffd079'); q.addColorStop(1, '#f09a48'); g.fillStyle = q; g.beginPath(); g.arc(32, cy, 20, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.arc(32, cy, 20, 0, TAU); g.clip(); for (const x of [18, 27, 36, 45]) box(g, 'rgba(96,52,28,0.9)', x, cy - 21, 1.8, 42); for (const y of [-9, 6]) box(g, 'rgba(96,52,28,0.9)', 10, cy + y, 44, 1.6); g.restore();
  } else if (v === 1) {   // 竹の格子の、細い窓
    box(g, '#4a2f1e', 10, Y(118), 44, 34); vfade(g, 13, Y(115), 38, 28, '#ffdf96', '#f3a552'); for (let k = 0; k < 7; k++) { box(g, '#6d7a3c', 13.5 + k * 5.4, Y(115), 2.6, 28); box(g, 'rgba(236,246,190,0.5)', 13.8 + k * 5.4, Y(115), 0.8, 28); }
  } else if (v === 2) {   // 干した柿と、とうがらし
    box(g, '#6d4a30', 6, Y(128), 52, 3); for (let k = 0; k < 6; k++) { const x = 11 + k * 8.4; box(g, '#d8c090', x, Y(125), 1, 34); for (let n = 0; n < 4; n++) { g.fillStyle = k % 3 ? '#e2813c' : '#c8403a'; g.beginPath(); g.ellipse(x + 0.5, Y(120) + n * 8.4, k % 3 ? 3.4 : 1.8, 3.8, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,238,200,0.6)'; g.fillRect(x - 1.4, Y(121) + n * 8.4, 1.2, 1.6); } }
  }
  if (post) { const q = g.createLinearGradient(0, 0, 8, 0); q.addColorStop(0, '#4e3322'); q.addColorStop(0.4, '#93694a'); q.addColorStop(1, '#4a2f1f'); g.fillStyle = q; g.fillRect(0, Y(EAVE), 8, EAVE - 6); }
  // 茅の屋根：上は奥へ、下のはしは、切りそろえた厚み
  thatch(g, 0, 0, W, Y(EAVE) - 14, v + 7); vfade(g, 0, 0, W, 60, 'rgba(206,220,240,0.2)', 'rgba(206,220,240,0)');
  for (const y of [34, 58]) { box(g, 'rgba(40,24,12,0.4)', 0, y, W, 2); box(g, '#b8a060', 0, y - 3, W, 3); }   // 押さえの竹
  thatch(g, 0, Y(EAVE) - 16, W, 15, v + 3); vfade(g, 0, Y(EAVE) - 16, W, 16, 'rgba(255,236,184,0.24)', 'rgba(26,12,8,0.6)');
});
const innerArt = (v) => art(`hutIn:${v}`, W, H, (g) => {
  box(g, '#c9a878', 0, 0, W, H); vfade(g, 0, 0, W, 110, '#3a2618', 'rgba(90,60,36,0)');
  for (let k = 0; k < 120; k++) box(g, k % 2 ? 'rgba(255,238,204,0.28)' : 'rgba(110,74,44,0.22)', hash(k, v, 1311) * 60, 60 + hash(v, k, 1312) * 150, 2 + 4 * hash(k, 5, 1313), 1.2);
  for (const y of [18, 62]) { box(g, '#5e3f28', 0, y, W, 9); box(g, 'rgba(255,220,170,0.3)', 0, y, W, 1.6); box(g, 'rgba(20,8,4,0.4)', 0, y + 9, W, 4); }   // 梁と、長押
  if (v === 0) {   // 丸窓の向こうに、月と竹
    const cy = Y(104); g.fillStyle = '#54361f'; g.beginPath(); g.arc(32, cy, 27, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.arc(32, cy, 24, 0, TAU); g.clip(); vfade(g, 6, cy - 25, 52, 50, '#2c4c74', '#3f7668'); g.fillStyle = '#f6f2d4'; g.beginPath(); g.arc(42, cy - 9, 6.4, 0, TAU); g.fill();
    for (const [x, w, c] of [[14, 3, '#1f4a3c'], [21, 4.4, '#2f6a48'], [33, 3.4, '#1f4a3c'], [46, 5, '#3a7a50']]) { box(g, c, x, cy - 26, w, 52); for (let k = 0; k < 4; k++) box(g, 'rgba(200,236,190,0.5)', x, cy - 20 + k * 13, w, 1); } g.restore();
  } else if (v === 1) {   // 掛け軸（竹の墨絵）と、下の一輪ざし
    box(g, '#5f7a58', 20, Y(150), 24, 82); box(g, '#f4ecd8', 23, Y(142), 18, 62); box(g, '#5e3f28', 17, Y(152), 30, 3); box(g, '#5e3f28', 17, Y(70), 30, 3.4);
    for (const [x, w] of [[28, 2.4], [34, 1.6]]) { box(g, '#3c4a44', x, Y(140), w, 58); for (let k = 0; k < 3; k++) box(g, '#f4ecd8', x, Y(126) + k * 17, w, 1); } g.fillStyle = '#4c5a52'; for (let k = 0; k < 7; k++) { g.save(); g.translate(26 + hash(k, 1, 1314) * 12, Y(134) + k * 6); g.rotate(0.6 + hash(k, 2, 1314)); g.fillRect(0, 0, 8, 1.6); g.restore(); } box(g, '#c8403a', 37, Y(88), 3, 4);
  } else if (v === 2) {   // 違い棚：茶碗・壺・巻き物
    for (const [x, y, w] of [[6, Y(118), 34], [26, Y(92), 32]]) { box(g, 'rgba(40,20,10,0.35)', x, y + 4, w, 5); box(g, '#7a5434', x, y, w, 4); box(g, 'rgba(255,226,180,0.4)', x, y, w, 1); }
    g.fillStyle = '#5a7f8c'; g.beginPath(); g.ellipse(17, Y(124), 6, 6, 0, 0, TAU); g.fill(); g.fillStyle = '#b8574c'; g.beginPath(); g.ellipse(32, Y(122), 4.4, 3.6, 0, 0, TAU); g.fill(); for (const [x, c] of [[34, '#d9c48a'], [42, '#7fa07a'], [50, '#c98aa0']]) box(g, c, x, Y(97), 6, 5);
  }
  box(g, '#6d4a30', 0, Y(44), W, 5); for (let k = 0; k < 4; k++) { box(g, k % 2 ? '#7a5638' : '#6e4d33', k * 16, Y(39), 16, 33); box(g, 'rgba(24,10,6,0.45)', k * 16, Y(39), 1, 33); } box(g, '#4a2f1e', 0, Y(6), W, 6);
});

const RED = ['#7d1f1c', '#cf4434', '#f28a63'];
/** 社の正面（512×236 を 8 マスに分ける） */
const shrineArt = () => art('shrineFront', W * 8, H, (g) => {
  const X = W * 8;
  box(g, '#e6dcca', 0, 0, X, H); vfade(g, 0, 0, X, 70, 'rgba(60,24,30,0.85)', 'rgba(60,24,30,0)');
  const pillar = (x) => { const q = g.createLinearGradient(x, 0, x + 18, 0); q.addColorStop(0, RED[0]); q.addColorStop(0.36, RED[2]); q.addColorStop(0.6, RED[1]); q.addColorStop(1, RED[0]); g.fillStyle = q; g.fillRect(x, 0, 18, H); box(g, '#e9bd57', x - 1, Y(60), 20, 5); box(g, '#e9bd57', x - 1, Y(168), 20, 5); };
  // 格子の窓と、まん中の閉じた格子戸（中の明かり）
  const pane = (x, w, y0, y1) => { box(g, '#5a1c18', x - 4, y0 - 4, w + 8, y1 - y0 + 8); const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, '#ffc268'); q.addColorStop(0.6, '#ffe3a2'); q.addColorStop(1, '#ffb45a'); g.fillStyle = q; g.fillRect(x, y0, w, y1 - y0); for (let u = 0; u <= w; u += 7) box(g, '#7a3a24', x + u - 0.9, y0, 1.8, y1 - y0); for (let v = y0; v <= y1; v += 9) box(g, '#7a3a24', x, v - 0.8, w, 1.6); };
  for (const k of [0, 1, 6, 7]) pane(k * W + 23, 26, Y(150), Y(76));
  for (const k of [2, 5]) pane(k * W + 22, 28, Y(158), Y(64));
  for (const x of [200, 258]) { pane(x + 1, 52, Y(158), Y(62)); box(g, '#5a1c18', x - 3, Y(158), 4, 96); }
  box(g, '#5a1c18', 252, Y(162), 7, 102); for (const x of [246, 262]) { g.fillStyle = '#e9bd57'; g.beginPath(); g.arc(x + 1, Y(106), 3, 0, TAU); g.fill(); }
  for (let k = 0; k <= 8; k++) if (k !== 4) pillar(Math.min(X - 18, k * W - (k ? 9 : 0)));
  for (const y of [Y(176), Y(196)]) { box(g, RED[0], 0, y, X, 12); box(g, RED[1], 0, y, X, 8); box(g, RED[2], 0, y, X, 1.8); }
  for (let k = 0; k < 16; k++) { box(g, '#e9bd57', k * 32 + 12, Y(193), 8, 5); }
  // しめ縄と、白い紙
  g.lineCap = 'round'; for (const [c, w, d] of [['#6a5228', 15, 1.4], ['#cdb06a', 12, 0], ['#f0dc9c', 3.4, -3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(136, Y(172) + d); g.quadraticCurveTo(256, Y(136) + d, 376, Y(172) + d); g.stroke(); }
  for (let k = 0; k < 24; k++) { const t = k / 23, x = 136 + 240 * t, y = Y(172) + 36 * 2 * t * (1 - t) * 1; g.strokeStyle = 'rgba(96,70,28,0.6)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 3, y - 6); g.lineTo(x + 3, y + 6); g.stroke(); }
  for (const x of [166, 216, 296, 346]) { const y = Y(150) + (x > 200 && x < 310 ? 6 : 0); g.fillStyle = '#fffaf2'; for (const [dx, dy] of [[0, 0], [5, 9], [0, 18], [5, 27]]) { g.beginPath(); g.moveTo(x + dx - 5, y + dy); g.lineTo(x + dx + 5, y + dy); g.lineTo(x + dx + 3, y + dy + 10); g.lineTo(x + dx - 7, y + dy + 10); g.closePath(); g.fill(); } }
  // 鈴と、紅白の綱
  g.fillStyle = '#b8862c'; g.beginPath(); g.arc(256, Y(132), 11, 0, TAU); g.fill(); g.fillStyle = '#f2cf6c'; g.beginPath(); g.arc(253, Y(135), 7, 0, TAU); g.fill(); box(g, '#4a2f12', 249, Y(127), 14, 2);
  for (let k = 0; k < 8; k++) box(g, k % 2 ? '#d8404a' : '#fff4ea', 252, Y(120) + k * 8, 8, 8);
  // 縁側と、全部の間口に通る朱の欄干（ここから先へは、入れない）
  box(g, '#4a2c1c', 0, Y(26), X, 26); for (let k = 0; k < 32; k++) { box(g, k % 2 ? '#6e4630' : '#7a4f36', k * 16, Y(24), 15, 24); }
  for (const y of [Y(62), Y(44)]) { box(g, 'rgba(40,10,10,0.5)', 0, y + 6, X, 3); box(g, RED[1], 0, y, X, 6); box(g, RED[2], 0, y, X, 1.6); }
  for (let k = 0; k < 17; k++) { const x = Math.min(X - 8, k * 32 - (k ? 4 : 0)); box(g, RED[0], x, Y(68), 8, 46); box(g, RED[1], x + 1.4, Y(68), 4, 46); if (k % 2 === 0) { g.fillStyle = '#e9bd57'; g.beginPath(); g.arc(x + 4, Y(71), 5, 0, TAU); g.fill(); } }
  // 賽銭箱
  box(g, 'rgba(20,6,4,0.5)', 198, Y(6), 120, 6); box(g, '#5e3a22', 200, Y(48), 112, 44); box(g, '#8a5a36', 200, Y(48), 112, 7); for (let k = 0; k < 10; k++) box(g, '#2c1810', 206 + k * 10.4, Y(46), 6, 4); box(g, '#e9bd57', 200, Y(40), 112, 2); g.fillStyle = '#e9bd57'; g.font = 'bold 20px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('奉 納', 256, Y(22));
});
const shrineSide = () => art('shrineSide', W, H, (g) => { box(g, '#d8ccba', 0, 0, W, H); vfade(g, 0, 0, W, 70, 'rgba(60,24,30,0.85)', 'rgba(60,24,30,0)'); for (const x of [0, 55]) { box(g, RED[0], x, 0, 9, H); box(g, RED[1], x + 2, 0, 4, H); } for (const y of [Y(176), Y(196), Y(62), Y(44)]) { box(g, RED[1], 0, y, W, 7); box(g, RED[2], 0, y, W, 1.6); } box(g, '#6e4630', 0, Y(26), W, 26); });
const slices = new Map();
/** 社の正面の、k マス目 */
function shrineCell(k) { let im = slices.get(k); if (im?.src === shrineArt()) return im; const s = shrineArt(), w = s.width / 8; im = document.createElement('canvas'); im.width = w; im.height = s.height; im.getContext('2d').drawImage(s, -k * w, 0); im.src = s; slices.set(k, im); return im; }

/** 庵と社の壁の面。どちらでもないマスは null（林） */
export function homeFace(map, x, y, side) {
  const P = woodsPlan(map), h = P.hutAt(x, y);
  let im = null;
  if (h) {
    const inside = Boolean(P.roomOf(x + side, side ? y : y + 1)), u = side ? y : x, near = h.doors.some((d) => Math.abs(d.x - x) + Math.abs(d.y - y) === 1);
    im = inside ? innerArt(near ? 3 : [0, 3, 1, 3, 2, 3][(u - (side ? h.y : h.x) + (side ? 1 : 0)) % 6]) : outerArt(near ? 3 : [3, 0, 2, 0, 1, 3][(u + h.x) % 6], (u - (side ? h.y : h.x)) % 2 === 0 ? 1 : 0);
  } else if (P.shrineAt(x, y)) im = side ? shrineSide() : shrineCell(x - P.shrine.x);
  if (im) im.whole = true;
  return im;
}
const capArt = (v) => art(`hutCap:${v}`, W, W, (g) => { thatch(g, 0, 0, W, W, v + 51); if (v % 2) { box(g, '#b8a060', 0, 6, W, 3); box(g, 'rgba(40,24,12,0.4)', 0, 9, W, 2); } });
const plankArt = () => art('shrineCap', W, W, (g) => box(g, '#3a2a30', 0, 0, W, W));
/** 上の面（ui/cityFaces.js の cityCap から） */
export function homeCap(map, x, y) { const Q = woodsPlan(map), h = Q.hutAt(x, y); return h ? capArt((x % 2) * 2 + ((y - h.y) % 2)) : Q.shrineAt(x, y) ? plankArt() : null; }
/** 上の面：庵は茅、社は（大屋根の下なので）暗い板 */
export function drawHomeRoof(g, map, T, x, y, unseen) {
  const P = woodsPlan(map), h = P.hutAt(x, y);
  if (!h && !P.shrineAt(x, y)) return false;
  g.save(); g.translate(x * T, y * T);
  if (h) { thatch(g, 0, 0, T, T, x * 7 + y * 3); if ((y - h.y) % 2 === 0) { box(g, '#b8a060', 0, 6, T, 3); box(g, 'rgba(40,24,12,0.4)', 0, 9, T, 2); } } else box(g, '#3a2a30', 0, 0, T, T);
  if (unseen) box(g, 'rgba(4,2,16,0.42)', 0, 0, T, T);
  g.restore();
  return true;
}

const eaveArt = (v) => art(`hutEave:${v}`, W, 40, (g) => { thatch(g, 0, 0, W, 28, v + 21); vfade(g, 0, 0, W, 28, 'rgba(255,240,196,0.1)', 'rgba(255,236,184,0.3)'); thatch(g, 0, 27, W, 13, v + 31); vfade(g, 0, 27, W, 13, 'rgba(60,34,18,0.2)', 'rgba(20,10,6,0.72)'); });
/** 屋根の面（反り）：上が棟、下が軒 */
const roofArt = () => art('shrineRoof', 128, 128, (g) => {
  vfade(g, 0, 0, 128, 128, '#5d7f86', '#3d5a66');
  for (let k = 0; k < 16; k++) { const x = k * 8, q = g.createLinearGradient(x, 0, x + 8, 0); q.addColorStop(0, 'rgba(12,26,36,0.5)'); q.addColorStop(0.4, 'rgba(190,226,226,0.34)'); q.addColorStop(1, 'rgba(12,26,36,0.12)'); g.fillStyle = q; g.fillRect(x, 0, 8, 128); }
  for (let k = 1; k < 9; k++) { box(g, 'rgba(10,22,32,0.34)', 0, k * 14, 128, 2); box(g, 'rgba(214,240,238,0.16)', 0, k * 14 + 2, 128, 1.2); }
  box(g, '#e9bd57', 0, 119, 128, 4); box(g, RED[0], 0, 123, 128, 5);
});
const ridgeArt = () => art('shrineRidge', 128, 24, (g) => { vfade(g, 0, 0, 128, 24, '#86a4a6', '#3c545e'); for (let k = 0; k < 8; k++) { g.fillStyle = '#e9bd57'; g.beginPath(); g.arc(k * 16 + 8, 13, 4, 0, TAU); g.fill(); } box(g, '#e9bd57', 0, 0, 128, 2.4); });

/** 1 行ぶんの、庵の軒と、社の大屋根（壁のあと・キャラの前） */
export function homeRow(map, y, { T, P, camX, camY, xa, xb, AL, hero, fogOf }) {
  if (!glSceneActive()) return;
  const W0 = woodsPlan(map), G = (x, wy, h) => P.ground(x - camX, wy - camY, h);
  for (const q of W0.huts) {
    if (y < q.y || y >= q.y + q.h || q.x > xb + 1 || q.x + q.w < xa - 1) continue;
    const south = y === q.y + q.h - 1;
    for (let x = q.x; x < q.x + q.w; x++) {
      const k = seenK(map, x, y), edge = x === q.x ? -1 : x === q.x + q.w - 1 ? 1 : 0, i = y * map.w + x;
      if (!k || domainCovers(map, x, y) || (!south && !edge)) continue;
      const door = q.doors.some((d) => d.x === x && d.y === y), wi = door ? (south ? i - 1 : i - map.w) : i;
      AL.fxWall(wi, y);
      const a = AL.wallA(wi), c = [k, k, k, a], X0 = x * T, X1 = X0 + T, Y1 = (y + 1) * T, im = eaveArt(x & 1), D = 24;
      if (a <= 0.02) continue;
      if (south) {
        if (door) { const f = outerArt(3, 0), v = f.height * ((H - EAVE + 24) / H); glQuad(f, G(X0, Y1, H), G(X1, Y1, H), G(X1, Y1, EAVE - 24), G(X0, Y1, EAVE - 24), 0, 0, f.width, v, c); glQuad(null, G(X0, y * T, H), G(X1, y * T, H), G(X1, Y1, H), G(X0, Y1, H), 0, 0, 0, 0, [0.42 * k, 0.35 * k, 0.24 * k, a]); }   // 口の上の壁
        const l = X0 - (edge < 0 ? D : 0), r = X1 + (edge > 0 ? D : 0);
        glQuad(im, G(X0, Y1, 196), G(X1, Y1, 196), G(r, Y1 + D, EAVE - 4), G(l, Y1 + D, EAVE - 4), 0, 0, im.width, im.height, c);
        glQuad(null, G(X0, Y1, EAVE - 6), G(X1, Y1, EAVE - 6), G(X1, Y1, EAVE - 40), G(X0, Y1, EAVE - 40), 0, 0, 0, 0, [[0.05, 0.02, 0.04, 0.5 * a], [0.05, 0.02, 0.04, 0.5 * a], [0.05, 0.02, 0.04, 0], [0.05, 0.02, 0.04, 0]]);   // 軒の影
      }
      if (edge && (edge < 0 ? P.tx < X0 - camX : P.tx > X1 - camX)) { const wx = edge < 0 ? X0 : X1, ex = wx + edge * D, d = [k * 0.74, k * 0.74, k * 0.78, a]; if (door) { const f = outerArt(3, 0), v = f.height * ((H - EAVE + 24) / H); glQuad(f, G(wx, y * T, H), G(wx, Y1, H), G(wx, Y1, EAVE - 24), G(wx, y * T, EAVE - 24), 0, 0, f.width, v, d); } glQuad(im, G(wx, y * T, 196), G(wx, Y1, 196), G(ex, Y1 + (south ? D : 0), EAVE - 4), G(ex, y * T, EAVE - 4), 0, 0, im.width, im.height, d); }
    }
  }
  // 庵の大屋根：外の手前（南）から見ているときだけ。口をくぐると、うすれて消える（中が見える）
  for (const q of W0.huts) {
    if (y !== q.y + q.h - 1 || q.x > xb + 3 || q.x + q.w < xa - 3 || domainCovers(map, q.x + (q.w >> 1), y)) continue;
    const a = hero ? Math.max(0, Math.min(1, (hero.y - (q.y + q.h - 0.9)) / 1.3)) : 1, k = Math.max(seenK(map, q.x + 1, y), seenK(map, q.x + q.w - 2, y), seenK(map, q.x + (q.w >> 1), y) * 0.8);
    if (a > 0.02 && k) hutRoof(P, G, q, T, k, a, camX, () => glFx(y, 0, fogOf?.(y) ?? 0));
  }
  const S = W0.shrine;
  if (S && y === S.y + S.h - 1) {
    const k = Math.max(seenK(map, S.x + 1, y), seenK(map, S.x + S.w - 2, y), seenK(map, S.x + 4, y + 1) * 0.9);
    if (k && !domainCovers(map, S.x + 4, y)) shrineRoof(P, G, S, T, k, camX, () => AL.fxWall(y * map.w + S.x + 4, y));
  }
  glFx();
}
const hutRoofArt = () => art('hutRoof', 256, 160, (g) => {
  thatch(g, 0, 0, 256, 160, 77); vfade(g, 0, 0, 256, 60, 'rgba(214,226,240,0.26)', 'rgba(214,226,240,0)'); vfade(g, 0, 110, 256, 50, 'rgba(40,22,12,0)', 'rgba(40,22,12,0.34)');
  for (let k = 0; k < 26; k++) { const x = hash(k, 1, 1341) * 250, y = 20 + hash(k, 2, 1341) * 130, r = 5 + 9 * hash(k, 3, 1341), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(112,140,72,0.5)'); q.addColorStop(1, 'rgba(112,140,72,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }   // こけ
  thatch(g, 0, 146, 256, 14, 91); vfade(g, 0, 146, 256, 14, 'rgba(255,236,184,0.2)', 'rgba(20,10,6,0.7)');
});
const hutRidge = () => art('hutRidge', 128, 26, (g) => { vfade(g, 0, 0, 128, 26, '#a08a54', '#5e4a2c'); for (let k = 0; k < 8; k++) { box(g, '#6f7a3a', k * 16 + 4, 0, 5, 26); box(g, 'rgba(228,238,170,0.5)', k * 16 + 5, 0, 1.4, 26); } box(g, 'rgba(255,240,190,0.4)', 0, 0, 128, 2); });
/** 庵の大屋根：前の面（ふくらみ）・横の三角・棟 */
function hutRoof(P, G, q, T, k, a, camX, fx) {
  fx();
  const x0 = q.x * T - 30, x1 = (q.x + q.w) * T + 30, yS = (q.y + q.h) * T + 30, yN = (q.y + q.h / 2) * T, eave = 138, top = 330, n = 6, im = hutRoofArt(), r = hutRidge();
  const at = (t) => ({ y: yN + (yS - yN) * t, h: eave + (top - eave) * (1 - t ** 1.25), in: 14 * (1 - t) }), c = (m) => [k * m, k * m, k * m, a];
  for (const [sx, seen] of [[-1, P.tx < x0 - camX], [1, P.tx > x1 - camX]]) if (seen) for (let i = 0; i < n; i++) { const p = at(i / n), b = at((i + 1) / n), X = (z) => (sx < 0 ? x0 + z.in : x1 - z.in); glQuad(null, G(X(p), p.y, p.h), G(X(b), b.y, b.h), G(X(b), b.y, eave - 6), G(X(p), p.y, eave - 6), 0, 0, 0, 0, [0.36 * k, 0.27 * k, 0.18 * k, a]); }
  slope(im, G, x0, x1, at, n, 12, 3, k, a);
  glQuad(r, G(x0 + 8, yN + 5, top + 14), G(x1 - 8, yN + 5, top + 14), G(x1 - 8, yN + 5, top - 10), G(x0 + 8, yN + 5, top - 10), 0, 0, r.width, r.height, c(1));
  glQuad(null, G(x0 + 8, yN - 9, top + 14), G(x1 - 8, yN - 9, top + 14), G(x1 - 8, yN + 5, top + 14), G(x0 + 8, yN + 5, top + 14), 0, 0, 0, 0, [0.7 * k, 0.6 * k, 0.38 * k, a]);
}
/** 屋根の面を、横にも分けて貼る。at(t)：上から t の所の { y, h, in }・rep：横に絵を何回くり返すか */
function slope(im, G, x0, x1, at, n, cols, rep, c, a) {
  const X = (q, u) => x0 + q.in + (x1 - x0 - q.in * 2) * u, w = (im.width * rep) / cols;
  for (let i = 0; i < n; i++) { const p = at(i / n), b = at((i + 1) / n), v0 = (im.height * i) / n, v1 = (im.height * (i + 1)) / n, k = c * (0.9 + 0.1 * (i / n)); for (let j = 0; j < cols; j++) { const u = j / cols, u2 = (j + 1) / cols, s = (w * j) % im.width; glQuad(im, G(X(p, u), p.y, p.h), G(X(p, u2), p.y, p.h), G(X(b, u2), b.y, b.h), G(X(b, u), b.y, b.h), s, v0, s + w, v1, [k, k, k, a]); } }
}
/** 社の大屋根：前の面（反り）・横の破風・棟・千木・軒の提灯 */
function shrineRoof(P, G, S, T, k, camX, fx) {
  fx();
  const x0 = S.x * T - 46, x1 = (S.x + S.w) * T + 46, yN = (S.y + 1.2) * T, yS = (S.y + S.h) * T + 44, top = 392, eave = 204, n = 7, im = roofArt();
  const at = (t) => ({ y: yN + (yS - yN) * t, h: eave + (top - eave) * ((1 - t) ** 1.7), in: 34 * (1 - t) });   // 上は急、下はゆるく
  const c = (m) => [k * m, k * m, k * m, 1];
  for (const [sx, seen] of [[-1, P.tx < x0 - camX], [1, P.tx > x1 - camX]]) if (seen) for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n), X = (q) => (sx < 0 ? x0 + q.in : x1 - q.in); glQuad(null, G(X(a), a.y, a.h), G(X(b), b.y, b.h), G(X(b), b.y, eave - 6), G(X(a), a.y, eave - 6), 0, 0, 0, 0, [0.42 * k, 0.16 * k, 0.14 * k, 1]); }
  glQuad(null, G(x0 + 10, (S.y + S.h) * T, eave - 2), G(x1 - 10, (S.y + S.h) * T, eave - 2), G(x1, yS, eave - 4), G(x0, yS, eave - 4), 0, 0, 0, 0, [0.16 * k, 0.07 * k, 0.08 * k, 1]);
  slope(im, G, x0, x1, at, n, 12, 4, k * 0.96, 1);
  const rx0 = x0 + 30, rx1 = x1 - 30, r = ridgeArt(), K = { alpha: 1, tint: [k, k, k] };
  glQuad(r, G(rx0, yN + 6, top + 26), G(rx1, yN + 6, top + 26), G(rx1, yN + 6, top - 4), G(rx0, yN + 6, top - 4), 0, 0, r.width, r.height, c(1));
  glQuad(null, G(rx0, yN - 8, top + 26), G(rx1, yN - 8, top + 26), G(rx1, yN + 6, top + 26), G(rx0, yN + 6, top + 26), 0, 0, 0, 0, [0.62 * k, 0.74 * k, 0.74 * k, 1]);
  for (let i = 0; i < 5; i++) { const u = rx0 + 60 + ((rx1 - rx0 - 120) * i) / 4; boxArt({ ...P, tx: P.tx + camX, ground: (a, b, h) => G(a, b, h) }, u - 7, yN - 26, u + 7, yN + 22, top + 26, top + 38, { top: [0.84, 0.66, 0.34], front: [0.93, 0.75, 0.36], side: [0.5, 0.34, 0.2], ks: 1 }, K); }   // 鰹木
  for (const u of [rx0 + 8, rx1 - 8]) for (const d of [-1, 1]) { const a = G(u - d * 14, yN, top + 10), b = G(u + d * 26, yN, top + 74), w = 5 * a.s; glQuad(null, { x: b.x - w, y: b.y }, { x: b.x + w, y: b.y }, { x: a.x + w, y: a.y }, { x: a.x - w, y: a.y }, 0, 0, 0, 0, [0.8 * k, 0.24 * k, 0.18 * k, 1]); }   // 千木
  const L = lantern('red');
  for (let i = 0; i < 7; i++) { const u = x0 + 50 + ((x1 - x0 - 100) * i) / 6, p = G(u, yS - 4, eave - 4), s = p.s; glQuad(L, { x: p.x - 17 * s, y: p.y }, { x: p.x + 17 * s, y: p.y }, { x: p.x + 17 * s, y: p.y + 43 * s }, { x: p.x - 17 * s, y: p.y + 43 * s }, 0, 0, L.width, L.height, c(1)); }
}
