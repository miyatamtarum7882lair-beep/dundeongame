// File: src/ui/rooftop/valley.js
// 屋上のネオン（2026-12-31）：ビルの谷間。床を貼ったあと、谷のマスの口だけを切りぬいて、下の夜の通り・ビルの壁・低いビルの屋根を描く（ui/view/floorLayer.js の drawGround から）
//   前からある「落ちられそうな黒い穴」にしない：下まで明るく、ふちには塀を立てる（edge.js）
import { persp } from '../perspective.js';
import { artCache, canvasOf, heart } from '../drawKit.js';
import { gpuCache } from '../gpuReset.js';
import { hash } from '../cellHash.js';
import { domainCovers } from '../domain/cover.js';
import { roofPlan, DEPTH, NEON } from './plan.js';

const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const art = artCache(1.25);
const SPAN = 4;   // 壁の絵 1 枚の、マスの数
/** ビルの壁の 5 通り：地の色・目地・窓わく */
const WALLS = [
  { a: '#54506e', b: '#3b3754', line: 'rgba(20,14,36,0.35)', frame: '#8f8aa8', brick: 0 },
  { a: '#6a4552', b: '#4a2f40', line: 'rgba(30,8,20,0.4)', frame: '#c79aa0', brick: 1 },
  { a: '#3f5a70', b: '#2b3f56', line: 'rgba(8,16,34,0.4)', frame: '#86b0c4', brick: 0 },
  { a: '#665c74', b: '#474056', line: 'rgba(24,14,34,0.34)', frame: '#d0c2d6', brick: 0 },
  { a: '#5c4a6e', b: '#403250', line: 'rgba(24,8,40,0.4)', frame: '#b79ad0', brick: 1 }
];
const LIT = ['#ffd9a0', '#ffb7d8', '#ffe9c4', '#a8dcff', '#e7b6ff'];
/** ビルの壁（4 マス × 谷の深さ）。v：窓の明かりの並び。side：横の面（暗い） */
const wallArt = (style, v, side) => art(`roofWall:${style}:${v}:${side ? 1 : 0}`, SPAN * 64, DEPTH, (g) => {
  const S = WALLS[style], W = SPAN * 64, H = (n) => hash(n, style * 31 + v * 7, 961);
  const gr = g.createLinearGradient(0, 0, 0, DEPTH); gr.addColorStop(0, S.a); gr.addColorStop(1, S.b); g.fillStyle = gr; g.fillRect(0, 0, W, DEPTH);
  if (S.brick) for (let y = 0, r = 0; y < DEPTH; y += 9, r++) { box(g, S.line, 0, y, W, 1); for (let x = (r % 2) * 10; x < W; x += 20) box(g, S.line, x, y, 1, 9); }
  else { for (let y = 0; y < DEPTH; y += 35) box(g, S.line, 0, y, W, 1.4); for (let x = 0; x < W; x += 64) box(g, S.line, x, 0, 1.4, DEPTH); for (let k = 0; k < 60; k++) box(g, k % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,12,0.1)', H(k) * W, H(k + 70) * DEPTH, 5, 2); }
  for (let f = 0, y = 26; y < DEPTH - 30; f++, y += 68) {   // 階ごと：窓 5 つと、横の帯
    box(g, 'rgba(255,255,255,0.1)', 0, y + 52, W, 2); box(g, 'rgba(0,0,14,0.3)', 0, y + 54, W, 3);
    for (let k = 0; k < 5; k++) {
      const x = 8 + k * (W / 5), on = H(f * 9 + k + 200) < 0.6, c = LIT[Math.floor(H(f * 5 + k * 3 + 300) * LIT.length)], w = 34, h = 40;
      box(g, S.frame, x - 2, y - 2, w + 4, h + 4); box(g, on ? c : '#1f1a34', x, y, w, h);
      if (on) { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(255,255,255,0.28)'); q.addColorStop(1, 'rgba(120,30,90,0.3)'); g.fillStyle = q; g.fillRect(x, y, w, h); if (H(f * 7 + k + 400) < 0.55) { g.fillStyle = 'rgba(150,50,100,0.32)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 13, y); g.quadraticCurveTo(x + 9, y + h * 0.6, x + 3, y + h); g.lineTo(x, y + h); g.fill(); g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w - 13, y); g.quadraticCurveTo(x + w - 9, y + h * 0.6, x + w - 3, y + h); g.lineTo(x + w, y + h); g.fill(); } } else box(g, 'rgba(150,170,255,0.12)', x + 3, y + 3, 6, h - 6);
      box(g, S.frame, x + w / 2 - 1, y, 2, h); box(g, S.frame, x, y + h * 0.42, w, 1.6); box(g, 'rgba(255,255,255,0.3)', x - 3, y + h + 2, w + 6, 2.4);
    }
  }
  // 袖の看板と、室外機・配管
  for (let k = 0; k < 2; k++) { const x = 52 + 102 * k + H(k + 500) * 18, y = 30 + H(k + 510) * 90, n = NEON[Math.floor(H(k + 520) * 4)], h = 74; if (H(k + 530) < 0.72) { g.save(); g.shadowColor = n.c; g.shadowBlur = 14; box(g, n.c, x, y, 17, h); g.restore(); box(g, '#241433', x + 2, y + 2, 13, h - 4); g.fillStyle = n.c; heart(g, x + 8.5, y + 14, 4.4); for (let q = 0; q < 3; q++) { box(g, n.c, x + 5, y + 27 + q * 14, 7, 2.6); box(g, n.c, x + 7.2, y + 27 + q * 14, 2.6, 9); } } }
  box(g, 'rgba(180,170,206,0.5)', 0, 0, 3, DEPTH); box(g, 'rgba(0,0,14,0.4)', 3, 0, 1.6, DEPTH);
  // 上のふちの影・下から上がる、通りの光
  const t = g.createLinearGradient(0, 0, 0, 26); t.addColorStop(0, 'rgba(10,4,24,0.6)'); t.addColorStop(1, 'rgba(10,4,24,0)'); g.fillStyle = t; g.fillRect(0, 0, W, 26);
  const b = g.createLinearGradient(0, DEPTH * 0.35, 0, DEPTH); b.addColorStop(0, 'rgba(255,110,190,0)'); b.addColorStop(1, 'rgba(255,130,190,0.42)'); g.fillStyle = b; g.fillRect(0, DEPTH * 0.35, W, DEPTH * 0.65);
  if (side) box(g, 'rgba(14,6,34,0.4)', 0, 0, W, DEPTH);
});
/** 壁にかけた、大きなネオン看板（3 マス × 84）：ハート・月と星・グラス・蝶・薔薇 */
const bigSign = (v, tone) => art(`roofSign:${v}:${tone.c}`, 208, 100, (g) => {
  box(g, '#1c1230', 8, 8, 192, 84); g.strokeStyle = '#6d6488'; g.lineWidth = 3; g.strokeRect(8, 8, 192, 84);
  g.lineCap = g.lineJoin = 'round';
  const other = NEON[(NEON.indexOf(tone) + 1 + (v % 3)) % 4], neon = (c, w, fn) => { g.save(); g.shadowColor = c; g.shadowBlur = 14; g.strokeStyle = c; g.lineWidth = w; for (let k = 0; k < 2; k++) { g.beginPath(); fn(); g.stroke(); } g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = w * 0.34; g.beginPath(); fn(); g.stroke(); g.restore(); };
  neon(tone.c, 3, () => g.roundRect(15, 15, 178, 70, 12));
  const H = (x, y, s) => { g.moveTo(x, y + s * 0.9); g.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.1, x, y - s * 0.35); g.bezierCurveTo(x + s * 0.8, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); };
  if (v === 0) { neon(other.c, 4, () => H(104, 50, 24)); neon(tone.c, 3, () => { H(58, 52, 13); H(150, 52, 13); }); }
  else if (v === 1) { neon(NEON[3].c, 4, () => { g.arc(72, 50, 23, 0.9, 5.4); g.quadraticCurveTo(66, 50, 86.3, 68); }); neon(other.c, 3, () => { for (const [x, y, s] of [[122, 40, 10], [150, 58, 8], [168, 34, 6]]) { g.moveTo(x, y - s); g.lineTo(x + s * 0.3, y - s * 0.3); g.lineTo(x + s, y); g.lineTo(x + s * 0.3, y + s * 0.3); g.lineTo(x, y + s); g.lineTo(x - s * 0.3, y + s * 0.3); g.lineTo(x - s, y); g.lineTo(x - s * 0.3, y - s * 0.3); g.closePath(); } }); }
  else if (v === 2) { neon(other.c, 3.6, () => { g.moveTo(46, 28); g.lineTo(90, 28); g.lineTo(68, 52); g.closePath(); g.moveTo(68, 52); g.lineTo(68, 74); g.moveTo(54, 75); g.lineTo(82, 75); }); neon(NEON[0].c, 3, () => H(68, 36, 6)); neon(tone.c, 3.4, () => { for (const x of [112, 134, 156]) { g.moveTo(x, 34); g.lineTo(x, 68); g.moveTo(x, 34); g.quadraticCurveTo(x + 17, 40, x, 50); } }); }
  else if (v === 3) neon(other.c, 3.6, () => { for (const s of [-1, 1]) { g.moveTo(104, 50); g.bezierCurveTo(104 + s * 14, 18, 104 + s * 50, 18, 104 + s * 46, 44); g.bezierCurveTo(104 + s * 42, 56, 104 + s * 16, 54, 104, 50); g.bezierCurveTo(104 + s * 12, 58, 104 + s * 38, 60, 104 + s * 32, 74); g.bezierCurveTo(104 + s * 20, 82, 104 + s * 6, 66, 104, 54); } });
  else { neon(NEON[0].c, 3.6, () => { for (const [x, y] of [[66, 48], [142, 48]]) { g.arc(x, y, 4, 0, 4); g.moveTo(x + 9, y); g.arc(x, y, 9, 0, 5); g.moveTo(x + 16, y); g.arc(x, y, 16, 0, 6.2); } }); neon('#7fe6b0', 3, () => { g.moveTo(84, 60); g.quadraticCurveTo(104, 76, 124, 60); g.moveTo(98, 68); g.quadraticCurveTo(94, 56, 104, 52); g.quadraticCurveTo(114, 56, 110, 68); }); }
});
/** 低いビルの屋根（1 棟） */
const lowRoof = (style, n, w, h) => art(`roofLow:${style}:${n % 6}:${w}x${h}`, w * 20, h * 20, (g) => {
  const S = WALLS[style], W = w * 20, H = h * 20;
  box(g, S.b, 0, 0, W, H); box(g, 'rgba(255,255,255,0.08)', 3, 3, W - 6, H - 6); box(g, 'rgba(8,2,20,0.28)', 6, 6, W - 12, H - 12);
  g.strokeStyle = 'rgba(200,190,230,0.45)'; g.lineWidth = 2; g.strokeRect(1.5, 1.5, W - 3, H - 3);
  for (let k = 0; k < 4; k++) { const x = 10 + hash(n, k, 971) * (W - 34), y = 10 + hash(k, n, 972) * (H - 26); if (k === 3) box(g, LIT[n % 5], x, y, 12, 8); else { box(g, 'rgba(0,0,12,0.4)', x + 2, y + 3, 14, 10); box(g, '#8a86a0', x, y, 14, 10); box(g, '#4a465e', x + 3, y + 3, 6, 5); } }
});

/** 下の通り（地図 1 枚に 1 つ。1 マス 14 px。遠くにある物なので、少しぼけていてよい） */
const PX = 14, MX = 22, MY = 20;
const streets = gpuCache(new WeakMap());
function streetArt(map, plan) {
  let c = streets.get(map);
  if (c) return c;
  const W = map.w + MX * 2, H = map.h + MY * 2;
  c = canvasOf(W * PX, H * PX);
  const g = c.getContext('2d');
  box(g, '#2a1c42', 0, 0, c.width, c.height);
  const lamp = (x, y, r, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.4, `rgba(${rgb},${a * 0.45})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const [ax0, ax1] = plan.R.avenue, X = (x) => (x + MX) * PX, Y = (y) => (y + MY) * PX;
  // 大通り：車道・まん中の線・横断歩道
  box(g, '#3a2a54', X(ax0), 0, (ax1 - ax0 + 1) * PX, c.height);
  for (let y = 0; y < c.height; y += 20) box(g, 'rgba(255,226,190,0.7)', X((ax0 + ax1 + 1) / 2) - 1, y, 2, 11);
  for (const e of [ax0 + 0.7, ax1 + 0.3]) box(g, 'rgba(255,190,220,0.5)', X(e) - 1, 0, 2, c.height);
  // 店の明かり：壁ぎわに、色の玉を並べる
  const warm = ['255,206,140', '255,140,200', '130,210,255', '255,176,120', '210,150,255'];
  for (let y = -MY; y < map.h + MY; y++) for (let x = -MX; x < map.w + MX; x++) {
    const r = hash(x, y, 981), inMap = x >= 0 && y >= 0 && x < map.w && y < map.h, wallNear = inMap && plan.open(x, y) && (plan.solid(x, y - 1) || plan.solid(x - 1, y) || plan.solid(x + 1, y));
    if (inMap ? wallNear && r < 0.75 : r < 0.24) lamp(X(x + 0.5), Y(y + 0.3), PX * (1.1 + hash(y, x, 982)), warm[Math.floor(hash(x, y, 983) * 5)], inMap ? 0.75 : 0.6);
  }
  for (let k = 0; k < 26; k++) {   // 車：前と後ろの灯り
    const up = k % 2, x = X(up ? ax1 - 0.9 : ax0 + 1.3), y = hash(k, 3, 984) * c.height;
    box(g, ['#d9d2ea', '#ff9ac6', '#8fc8ee', '#3a3452'][k % 4], x - 4, y, 8, 15); box(g, 'rgba(20,10,40,0.6)', x - 3, y + 4, 6, 6);
    lamp(x, y + (up ? -5 : 19), 10, up ? '255,240,200' : '255,246,214', 0.8); lamp(x, y + (up ? 17 : -3), 6, '255,80,90', 0.85);
  }
  for (let k = 0; k < 240; k++) { const x = hash(k, 1, 985) * W * PX, y = hash(k, 2, 985) * c.height; box(g, k % 3 ? 'rgba(255,214,190,0.75)' : 'rgba(255,150,210,0.8)', x, y, 1.6, 2.6); }   // 歩く人
  streets.set(map, c);
  return c;
}

/** 谷を描く。F：コマの下ごしらえ（ui/view/frame.js） */
export function roofValley(g, F) {
  const { map, T, camX, camYt, xa, xb, ya, yb, lw, lh } = F;
  if (map.terrain !== 'rooftop') return;
  const plan = roofPlan(map), G = (x, y, h) => persp.ground(x - camX, y - camYt, h);
  // 1. 谷の口で切りぬく：行ごとの、つながった区間
  g.save();
  g.beginPath();
  let any = false;
  for (let y = ya - 1; y <= yb + 1; y++) for (let x = xa - 1; x <= xb + 1; x++) {
    if (!plan.gap(x, y) || domainCovers(map, x, y)) continue;
    const x0 = x; while (x < xb + 1 && plan.gap(x + 1, y) && !domainCovers(map, x + 1, y)) x++;
    const a = G(x0 * T, y * T, 0), b = G((x + 1) * T, y * T, 0), c = G((x + 1) * T, (y + 1) * T, 0), d = G(x0 * T, (y + 1) * T, 0);
    if (d.z <= 1 || d.y < 0 || a.y > lh) continue;
    g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); any = true;
  }
  if (!any) { g.restore(); return; }
  g.clip();
  g.imageSmoothingEnabled = true;
  // 2. 下の通り：画面の細い帯で貼る（床の貼りかたと同じ）
  const src = streetArt(map, plan), top = Math.max(0, Math.floor(F.hzY));
  box(g, '#2a1c42', 0, top - 2, lw, lh - top + 4);
  for (let sy = top, step = 3; sy < lh; sy += step) {
    const p = persp.fromScreen(persp.SX, sy, -DEPTH), q = persp.fromScreen(persp.SX, sy + step, -DEPTH);
    if (!p || !q) continue;
    const m = (p.y + q.y) / 2, s = persp.ground(persp.tx, m, -DEPTH).s, wx = persp.tx - persp.SX / s + camX, k = PX / T;
    g.drawImage(src, (wx + MX * T) * k, (p.y + camYt + MY * T) * k, (lw / s) * k, Math.max(0.5, (q.y - p.y) * k), 0, sy, lw, step + 0.5);
  }
  // 3. 奥から順に：ビルの壁・低いビル
  const cx = (persp.tx + camX) / T;
  for (const { t, o } of plan.order) {
    if (t === 0) {
      if (o.y < ya - 1 || o.y > yb + 2 || o.x1 < xa - 1 || o.x0 > xb + 2) continue;
      for (let x = o.x0, k = 0; x < o.x1; x += SPAN, k++) { const e = Math.min(o.x1, x + SPAN), im = wallArt((o.r?.id ?? 0) % 5, (k + (o.r?.id ?? 0)) % 3, false); persp.board(g, im, x * T - camX, e * T - camX, o.y * T - camYt, 0, -DEPTH, { sx: 0, sy: 0, sw: (im.width * (e - x)) / SPAN, sh: im.height }); }
      if (o.sign) {   // 壁から少し出した、大きな看板（ふちの塀の、すぐ下）
        const s = bigSign(o.sign.v, plan.tone(o.r)), X = o.sign.x * T - camX, Y = o.y * T - camYt + 5, c = persp.ground(X + 96, Y, -62), r = 150 * c.s, q = g.createRadialGradient(c.x, c.y, r * 0.2, c.x, c.y, r), rgb = plan.tone(o.r).rgb;
        q.addColorStop(0, `rgba(${rgb},0.34)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(c.x - r, c.y - r, r * 2, r * 2);
        persp.board(g, s, X - 6, X + 198, Y, -14, -110);
      }
    } else if (t === 1) {
      if (o.y1 < ya - 1 || o.y0 > yb + 1 || o.x < xa - 1 || o.x > xb + 2 || (o.dir === 'west' ? cx <= o.x : cx >= o.x)) continue;
      const y0 = Math.max(o.y0, ya - 1), y1 = Math.min(o.y1, yb + 2);
      for (let y = y0, k = 0; y < y1; y += SPAN, k++) { const e = Math.min(y1, y + SPAN), im = wallArt((o.r?.id ?? 0) % 5, (k + (o.r?.id ?? 0) + 1) % 3, true); if (G(o.x * T, e * T, 0).z > 20) persp.side(g, im, o.x * T - camX, y * T - camYt, e * T - camYt, 0, -DEPTH, { n: 8, sx: 0, sw: (im.width * (e - y)) / SPAN }); }
    } else {
      if (o.y1 < ya - 7 || o.y0 > yb + 2 || o.x1 < xa - 8 || o.x0 > xb + 9) continue;
      const X0 = o.x0 * T - camX, X1 = o.x1 * T - camX, Y0 = o.y0 * T - camYt, Y1 = o.y1 * T - camYt, im = wallArt(o.style, o.n % 3, false), sd = wallArt(o.style, (o.n + 1) % 3, true), d = DEPTH + o.top;
      if (persp.ground(persp.tx, Y1, o.top).z < 30) continue;
      if (persp.tx < X0) persp.side(g, sd, X0, Y0, Y1, o.top, -DEPTH, { n: 6, sx: 0, sw: Math.min(sd.width, (sd.width * (o.y1 - o.y0)) / SPAN), sh: (sd.height * d) / DEPTH });
      if (persp.tx > X1) persp.side(g, sd, X1, Y0, Y1, o.top, -DEPTH, { n: 6, sx: 0, sw: Math.min(sd.width, (sd.width * (o.y1 - o.y0)) / SPAN), sh: (sd.height * d) / DEPTH });
      for (let x = o.x0; x < o.x1; x += SPAN) { const e = Math.min(o.x1, x + SPAN); persp.board(g, im, x * T - camX, e * T - camX, Y1, o.top, -DEPTH, { sx: 0, sy: 0, sw: (im.width * (e - x)) / SPAN, sh: (im.height * d) / DEPTH }); }
      const rf = lowRoof(o.style, o.n, o.x1 - o.x0, o.y1 - o.y0);
      persp.flat(g, rf, 0, 0, rf.width, rf.height, X0, Y0, X1, Y1, o.top, 6);
    }
  }
  // 4. 渡り板の厚みと、下の影
  for (const q of plan.R.planks) {
    if (q.x > xb + 1 || q.x + q.w < xa - 1 || q.y > yb + 1 || q.y + q.h < ya - 1 || domainCovers(map, q.x, q.y)) continue;
    const X0 = q.x * T - camX, X1 = (q.x + q.w) * T - camX, Y0 = q.y * T - camYt, Y1 = (q.y + q.h) * T - camYt, P = (a) => { g.beginPath(); a.forEach((v, i) => (i ? g.lineTo(v.x, v.y) : g.moveTo(v.x, v.y))); g.closePath(); g.fill(); };
    if (persp.ground(X0, Y1, 0).z < 20) continue;
    if (q.dir === 'h') { g.fillStyle = '#54382c'; P(persp.front(X0, X1, Y1, 0, -9)); g.fillStyle = '#2c1a24'; P(persp.front(X0, X1, Y1, -9, -14)); }
    else for (const [X, show] of [[X0, persp.tx < X0], [X1, persp.tx > X1]]) if (show) { g.fillStyle = '#3e2822'; P([persp.ground(X, Y0, 0), persp.ground(X, Y1, 0), persp.ground(X, Y1, -12), persp.ground(X, Y0, -12)]); }
  }
  // 5. 遠くは、もやの色へ
  const c = F.farRgb.join(','), hz = g.createLinearGradient(0, top, 0, top + (lh - top) * 0.5);
  for (const [s, a] of [[0, 0.95], [0.08, 0.78], [0.25, 0.46], [0.55, 0.16], [1, 0]]) hz.addColorStop(s, `rgba(${c},${a})`);
  g.fillStyle = hz; g.fillRect(0, top - 2, lw, (lh - top) * 0.5 + 2);
  g.restore();
}
