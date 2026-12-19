// File: src/ui/camp3d.js
// 拠点の野営地（2026-12-06。dungeon/baseMap.js の camp.structures・camp.circles）を、遠近の画面で描く。
//   ui/landmarks3d.js と同じく、行ごとに（奥の行から）、その行のキャラより先に描く。主人公が後ろにいると、うすく（姿を隠さない）
//   tent：三角のテント（入口は南。勇者・僧侶ちゃん・魔法使いちゃん・武闘家ちゃんで色と飾りがちがう）
//   campfire：石で囲んだ焚き火（炎は桃色がかって、ハートの火の粉が舞う）・log：丸太の腰かけ・wagon：幌の荷車・crates／barrel：木箱と樽
//   lamp：小道の街灯（桃色のランタン）・stone：魔法陣を囲む立石・dummy：稽古の木人
//   魔法陣（circles）：地面に、ゆっくり回るハートの魔法陣。行き先の部屋へ
//   点滅はさせない（光は、ゆっくり脈打つだけ）
//   2026-12-10 拠点の改修：いなくなった仲間のテントは、エロ味方のテントに張り替わる（camp.allyTents）。
//     浸食の段（camp.invasion 0〜4）で、地面の花びら（1〜）・テントのハートの飾り（2〜）・桃色の焚き火とハートの飾り綱（3〜）・
//     野営地じゅうの桃色のもや（4）
//   2026-12-11 拠点の改修：置き物（map.camp.fixtures）・祠・持ち場・道しるべ・燭台・天蓋・ハートのアーチは ui/baseFixtures3d.js（テントと同じ立体）
//     テントの入口の前に、敷き布
import { drawFixture, drawExtraStructure } from './baseFixtures3d.js';
import { glRaw2D, glInBox } from './glScene.js';
import { glowAt } from './camp3dKit.js';   // 光のにじみは、作っておいた絵を貼るだけ（2026-12-11 軽く）

const TAU = Math.PI * 2;

function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.9);
  g.bezierCurveTo(x - s * 1.25, y + s * 0.05, x - s * 0.75, y - s * 0.95, x, y - s * 0.35);
  g.bezierCurveTo(x + s * 0.75, y - s * 0.95, x + s * 1.25, y + s * 0.05, x, y + s * 0.9);
  g.closePath();
}
function poly(g, pts, fill) {
  g.fillStyle = fill;
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.fill();
}
function line(g, a, b, col, w) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
}
/** 直方体（地面から h0〜h1）。見える面だけ：上・手前（南）・カメラ側の横 */
function box(g, G, P, x0, y0, x1, y1, h0, h1, top, front, side) {
  const camX = P.tx + G.camX;   // カメラのワールドの x
  const s0 = G(x0, y1, h0), s1 = G(x1, y1, h0), s2 = G(x1, y1, h1), s3 = G(x0, y1, h1);
  if (side) {
    if (camX < x0) poly(g, [G(x0, y0, h0), G(x0, y1, h0), G(x0, y1, h1), G(x0, y0, h1)], side);
    if (camX > x1) poly(g, [G(x1, y0, h0), G(x1, y1, h0), G(x1, y1, h1), G(x1, y0, h1)], side);
  }
  poly(g, [G(x0, y0, h1), G(x1, y0, h1), G(x1, y1, h1), G(x0, y1, h1)], top);
  poly(g, [s0, s1, s2, s3], front);
}

// テントの色（布・影の面・ふち・旗）
const TENT = {
  hero: { cloth: '#cdb48e', shade: '#9c8463', trim: '#4a7fd0', flag: '#4da3ff', inner: '255,200,140', mark: '⚔' },
  priest: { cloth: '#f4eee2', shade: '#cfc4ae', trim: '#e0b84a', flag: '#ffd36b', inner: '255,236,190', mark: '✚' },
  mage: { cloth: '#6a4fa8', shade: '#4a357c', trim: '#c9a6ff', flag: '#b98cff', inner: '210,170,255', mark: '★' },
  monk: { cloth: '#e88a4a', shade: '#b8622e', trim: '#ffd36b', flag: '#ff8a2a', inner: '255,190,120', mark: '✊' }
};

function drawTent(g, G, P, s, T, time, dim, style = null) {
  const C = style ?? TENT[s.variant] ?? TENT.hero;
  const x0 = s.x * T + 4, x1 = (s.x + s.w) * T - 4;
  const y0 = s.y * T + 6, y1 = (s.y + s.h) * T - 2;
  const cx = (x0 + x1) / 2;
  const H = T * (s.variant === 'hero' ? 1.55 : 1.25);
  // 入口の前の敷き布（地面。持ち主の色のふち）
  const r0 = G(cx - (x1 - x0) * 0.3, y1 + 4, 0), r1 = G(cx + (x1 - x0) * 0.3, y1 + 4, 0), r2 = G(cx + (x1 - x0) * 0.34, y1 + 30, 0), r3 = G(cx - (x1 - x0) * 0.34, y1 + 30, 0);
  poly(g, [r0, r1, r2, r3], 'rgba(90,50,70,0.75)');
  g.strokeStyle = C.trim; g.lineWidth = Math.max(1, 1.6 * r0.s);
  g.beginPath(); g.moveTo(r0.x, r0.y); g.lineTo(r1.x, r1.y); g.lineTo(r2.x, r2.y); g.lineTo(r3.x, r3.y); g.closePath(); g.stroke();
  // 張り綱と杭（地面）
  const peg = (px, py) => { const a = G(px, py, 0); g.fillStyle = '#5a3a22'; g.fillRect(a.x - 2 * a.s, a.y - 6 * a.s, 4 * a.s, 6 * a.s); return a; };
  for (const [px, py, tx, ty] of [[x0 - 18, y1 + 10, x0 + 8, y1 - 4], [x1 + 18, y1 + 10, x1 - 8, y1 - 4], [x0 - 18, y0 - 6, x0 + 8, y0 + 4], [x1 + 18, y0 - 6, x1 - 8, y0 + 4]]) {
    const a = peg(px, py);
    const b = G(tx, ty, H * 0.55);
    line(g, a, b, 'rgba(240,230,210,0.55)', Math.max(1, a.s));
  }
  // 屋根：左右の斜面（棟は南北）。カメラから遠い側を先に
  const ridgeB = G(cx, y0, H), ridgeF = G(cx, y1, H);
  const left = [G(x0, y0, 0), ridgeB, ridgeF, G(x0, y1, 0)];
  const right = [G(x1, y0, 0), ridgeB, ridgeF, G(x1, y1, 0)];
  const leftFirst = P.tx + G.camX > cx;   // カメラが東：西の斜面が奥
  for (const side of leftFirst ? ['L', 'R'] : ['R', 'L']) poly(g, side === 'L' ? left : right, side === 'L' ? C.shade : C.cloth);   // 光は東から
  // 棟のふち・すその縁取り
  line(g, ridgeB, ridgeF, C.trim, Math.max(1.5, 3 * ridgeF.s));
  // 手前（南）の三角：入口の幕を左右に開いて、中のあたたかい明かり
  const fl = G(x0, y1, 0), fr = G(x1, y1, 0);
  poly(g, [fl, ridgeF, fr], C.cloth);
  const dl = G(cx - (x1 - x0) * 0.22, y1, 0), dr = G(cx + (x1 - x0) * 0.22, y1, 0), dt = G(cx, y1, H * 0.78);
  const inside = g.createLinearGradient(dt.x, dt.y, dt.x, dl.y);
  inside.addColorStop(0, `rgba(${C.inner},0.35)`);
  inside.addColorStop(1, `rgba(${C.inner},0.85)`);
  poly(g, [dl, dt, dr], '#2a1a24');
  poly(g, [dl, dt, dr], inside);
  // 開いた幕（三角の端をめくる）
  poly(g, [dl, dt, G(cx - (x1 - x0) * 0.34, y1 + 6, H * 0.3)], C.shade);
  poly(g, [dr, dt, G(cx + (x1 - x0) * 0.34, y1 + 6, H * 0.3)], C.shade);
  // ふちの帯
  g.strokeStyle = C.trim;
  g.lineWidth = Math.max(1.5, 3 * fl.s);
  g.beginPath(); g.moveTo(fl.x, fl.y); g.lineTo(ridgeF.x, ridgeF.y); g.lineTo(fr.x, fr.y); g.stroke();
  // 入口の上の紋（持ち主のしるし）
  const mk = G(cx, y1, H * 0.86);
  g.fillStyle = C.trim;
  g.font = `bold ${Math.max(8, Math.round(15 * mk.s))}px sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(C.mark, mk.x, mk.y);
  // 棟の上の旗（ゆっくりなびく）
  const pb = G(cx, y1, H), pt = G(cx, y1, H + 46);
  line(g, pb, pt, '#6a4a30', Math.max(1.2, 2.4 * pb.s));
  const wave = Math.sin(time * 1.3 + s.x) * 4 * pt.s;
  g.fillStyle = C.flag;
  g.beginPath();
  g.moveTo(pt.x, pt.y);
  g.quadraticCurveTo(pt.x + 14 * pt.s, pt.y + wave, pt.x + 28 * pt.s, pt.y + 5 * pt.s + wave);
  g.lineTo(pt.x, pt.y + 14 * pt.s);
  g.closePath();
  g.fill();
  // 入口の明かりが、地面にこぼれる
  g.globalCompositeOperation = 'lighter';
  const pool = G(cx, y1 + 14, 0);
  g.save(); g.translate(pool.x, pool.y); g.scale(1, 0.35);
  glowAt(g, 0, 0, 46 * pool.s, C.inner, dim ? 0.1 : 0.22 + 0.04 * Math.sin(time * 1.7 + s.x));
  g.restore();
  g.globalCompositeOperation = 'source-over';
}

function drawCampfire(g, G, s, T, time, inv = 0) {
  const cx = s.x * T + T / 2, cy = s.y * T + T / 2;
  const base = G(cx, cy, 0);
  const k = base.s;
  // 地面の明かり（大きく、ゆっくり脈打つ）
  g.globalCompositeOperation = 'lighter';
  g.save(); g.translate(base.x, base.y); g.scale(1, 0.4);
  glowAt(g, 0, 0, 170 * k * (1 + inv * 0.12), inv >= 3 ? '255,90,180' : '255,140,150', 0.3 + 0.05 * Math.sin(time * 2.1));
  g.restore();
  g.globalCompositeOperation = 'source-over';
  // 石の輪
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const p = G(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24, 0);
    g.fillStyle = i % 2 ? '#6c6470' : '#857c88';
    g.beginPath(); g.ellipse(p.x, p.y - 3 * p.s, 8 * p.s, 5 * p.s, 0, 0, TAU); g.fill();
  }
  // 組んだ薪
  for (const [a, b] of [[[-16, -8], [16, 8]], [[-16, 8], [16, -8]], [[0, -16], [0, 14]]]) {
    line(g, G(cx + a[0], cy + a[1], 4), G(cx + b[0], cy + b[1], 10), '#5a3a22', Math.max(2, 7 * k));
  }
  const top = G(cx, cy, 10);
  // 炎（重ねた舌。ゆらぐ）：芯は暖かい色、先は桃色
  g.globalCompositeOperation = 'lighter';
  glowAt(g, top.x, top.y - 26 * k, 80 * k, '255,120,170', 0.35 + 0.05 * Math.sin(time * 1.6));
  for (let i = 0; i < 6; i++) {
    const ph = time * 3.2 + i * 1.1;
    const fx = top.x + Math.sin(ph) * 5 * k + (i - 2.5) * 6 * k;
    const fh = (40 + 12 * Math.sin(ph * 1.4)) * k * (i === 2 || i === 3 ? 1.35 : 1);
    const gr = g.createLinearGradient(fx, top.y, fx, top.y - fh);
    gr.addColorStop(0, inv >= 3 ? 'rgba(255,220,240,0.95)' : 'rgba(255,236,190,0.95)');
    gr.addColorStop(0.4, inv >= 3 ? 'rgba(255,90,180,0.85)' : 'rgba(255,140,110,0.85)');
    gr.addColorStop(1, 'rgba(255,80,160,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(fx - 9 * k, top.y);
    g.quadraticCurveTo(fx - 8 * k, top.y - fh * 0.6, fx + Math.sin(ph * 2) * 4 * k, top.y - fh);
    g.quadraticCurveTo(fx + 8 * k, top.y - fh * 0.6, fx + 9 * k, top.y);
    g.fill();
  }
  // ハートの火の粉
  const nh = 7 + inv * 3;
  for (let i = 0; i < nh; i++) {
    const u = (time * 0.3 + i / nh) % 1;
    const hx = top.x + Math.sin(time * 1.2 + i * 2.3) * 18 * k;
    const hy = top.y - 30 * k - u * 90 * k;
    g.fillStyle = `rgba(255,150,205,${((1 - u) * 0.75).toFixed(2)})`;
    heartPath(g, hx, hy, (3 + 3 * (1 - u)) * k);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}

function drawLog(g, G, P, s, T) {
  // 南北に寝かせた丸太
  const cx = s.x * T + T / 2;
  const y0 = s.y * T + 8, y1 = (s.y + 1) * T - 8;
  const r = 13;
  box(g, G, P, cx - r, y0, cx + r, y1, 0, r * 1.5, '#8a5e3a', '#6a4428', '#5a3a22');
  const e = G(cx, y1, r * 0.75);
  g.fillStyle = '#c89a68';
  g.beginPath(); g.ellipse(e.x, e.y, r * e.s, r * 0.75 * e.s, 0, 0, TAU); g.fill();
  g.strokeStyle = '#8a5e3a'; g.lineWidth = Math.max(1, e.s);
  g.beginPath(); g.ellipse(e.x, e.y, r * 0.55 * e.s, r * 0.4 * e.s, 0, 0, TAU); g.stroke();
}

function drawWagon(g, G, P, s, T, time) {
  const x0 = s.x * T + 6, x1 = (s.x + s.w) * T - 6;
  const y0 = s.y * T + 12, y1 = (s.y + s.h) * T - 10;
  const lift = 22;
  const bodyH = 30;
  // 奥の車輪
  const wheel = (wx, wy) => {
    const c = G(wx, wy, 20);
    g.strokeStyle = '#4a2e1a'; g.lineWidth = Math.max(2, 5 * c.s);
    g.beginPath(); g.arc(c.x, c.y, 20 * c.s, 0, TAU); g.stroke();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; line(g, c, { x: c.x + Math.cos(a) * 19 * c.s, y: c.y + Math.sin(a) * 19 * c.s }, '#6a4428', Math.max(1, 2 * c.s)); }
  };
  wheel(x0 + 26, y0 - 2);
  wheel(x1 - 26, y0 - 2);
  // 荷台
  box(g, G, P, x0, y0, x1, y1, lift, lift + bodyH, '#7a5232', '#8a5e3a', '#5a3a22');
  // 幌（東西に長い、半分の筒）：北の面から南の面へ
  const ym = (y0 + y1) / 2;
  const R = (y1 - y0) / 2;
  const hb = lift + bodyH;
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a0 = Math.PI - (i / N) * Math.PI;
    const a1 = Math.PI - ((i + 1) / N) * Math.PI;
    const p = (x, a) => G(x, ym + Math.cos(a) * R, hb + Math.sin(a) * R * 1.1);
    const shade = 0.75 + 0.25 * Math.sin(a1);
    poly(g, [p(x0, a0), p(x1, a0), p(x1, a1), p(x0, a1)], `rgb(${Math.round(236 * shade)},${Math.round(222 * shade)},${Math.round(226 * shade)})`);
  }
  // 幌の骨（桃色の帯）
  for (const fx of [x0 + 6, (x0 + x1) / 2, x1 - 6]) {
    g.strokeStyle = '#d87aa8'; g.lineWidth = Math.max(1.5, 3 * G(fx, y1, hb).s);
    g.beginPath();
    for (let i = 0; i <= N; i++) { const a = Math.PI - (i / N) * Math.PI; const q = G(fx, ym + Math.cos(a) * R, hb + Math.sin(a) * R * 1.1); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }
    g.stroke();
  }
  // 手前の車輪
  wheel(x0 + 26, y1 + 2);
  wheel(x1 - 26, y1 + 2);
  // 荷台の轅（ながえ）
  line(g, G(x0, ym, lift + 6), G(x0 - 40, ym + 8, 4), '#5a3a22', Math.max(2, 4 * G(x0, ym, 0).s));
  void time;
}

function drawCrates(g, G, P, s, T) {
  const x = s.x * T, y = s.y * T;
  box(g, G, P, x + 8, y + 18, x + 40, y + 52, 0, 30, '#b08452', '#8a6238', '#7a5430');
  box(g, G, P, x + 30, y + 30, x + 58, y + 58, 0, 24, '#b88a58', '#94683c', '#7a5430');
  box(g, G, P, x + 14, y + 22, x + 38, y + 46, 30, 52, '#c09460', '#9a6e40', '#7a5430');
}

function drawBarrel(g, G, s, T) {
  const cx = s.x * T + T / 2, cy = s.y * T + T / 2;
  const b = G(cx, cy + 10, 0), t = G(cx, cy + 10, 46);
  const r = 18;
  g.fillStyle = '#7a4e2c';
  g.beginPath();
  g.moveTo(b.x - r * b.s, b.y);
  g.quadraticCurveTo(b.x - r * 1.25 * b.s, (b.y + t.y) / 2, t.x - r * t.s, t.y);
  g.lineTo(t.x + r * t.s, t.y);
  g.quadraticCurveTo(b.x + r * 1.25 * b.s, (b.y + t.y) / 2, b.x + r * b.s, b.y);
  g.closePath(); g.fill();
  for (const k of [0.22, 0.78]) { const p = G(cx, cy + 10, 46 * k); line(g, { x: p.x - r * 1.18 * p.s, y: p.y }, { x: p.x + r * 1.18 * p.s, y: p.y }, '#3a2a22', Math.max(1.5, 3 * p.s)); }
  g.fillStyle = '#a8784a';
  g.beginPath(); g.ellipse(t.x, t.y, r * t.s, r * 0.4 * t.s, 0, 0, TAU); g.fill();
}

/** 小道の街灯（2026-12-11 作り直し）：石の台座・鉄の柱・渦を巻く腕・屋根つきのランタン（中で、ハートの灯がゆっくり脈打つ） */
function drawLamp(g, G, s, T, time, dim) {
  const cx = s.x * T + T / 2, cy = s.y * T + T / 2;
  const b0 = G(cx, cy, 0);
  g.fillStyle = 'rgba(10,0,16,0.3)';
  g.beginPath(); g.ellipse(b0.x, b0.y, 14 * b0.s, 5 * b0.s, 0, 0, TAU); g.fill();
  const plate = [G(cx - 9, cy + 6, 0), G(cx + 9, cy + 6, 0), G(cx + 9, cy + 6, 10), G(cx - 9, cy + 6, 10)];
  poly(g, plate, '#6c6280');
  poly(g, [G(cx - 9, cy - 6, 10), G(cx + 9, cy - 6, 10), G(cx + 9, cy + 6, 10), G(cx - 9, cy + 6, 10)], '#8a7e9a');
  const b = G(cx, cy, 10), t = G(cx, cy, 122);
  line(g, b, t, '#2e2228', Math.max(2, 5 * b.s));
  line(g, G(cx, cy, 40), G(cx, cy, 44), '#4a3a44', Math.max(3, 8 * b.s));
  // 渦の腕
  const arm = [];
  for (let i = 0; i <= 10; i++) { const u = i / 10; arm.push(G(cx + u * 20, cy, 118 - Math.sin(u * Math.PI) * -6 + (u > 0.8 ? -(u - 0.8) * 20 : 0))); }
  g.strokeStyle = '#2e2228'; g.lineWidth = Math.max(1.5, 3 * b.s);
  g.beginPath(); arm.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
  const cr = G(cx + 6, cy, 112);
  g.beginPath(); g.arc(cr.x, cr.y, 4 * cr.s, 0, TAU * 0.8); g.stroke();
  // ランタン
  const l = G(cx + 20, cy, 98);
  const k = l.s;
  g.globalCompositeOperation = 'lighter';
  glowAt(g, l.x, l.y, 64 * k, '255,150,200', (dim ? 0.15 : 0.4) + 0.05 * Math.sin(time * 1.3 + s.x));
  g.globalCompositeOperation = 'source-over';
  line(g, G(cx + 20, cy, 113), G(cx + 20, cy, 108), '#2e2228', Math.max(1, 1.5 * k));
  g.fillStyle = '#2e2228';
  g.beginPath(); g.moveTo(l.x - 9 * k, l.y - 10 * k); g.lineTo(l.x + 9 * k, l.y - 10 * k); g.lineTo(l.x, l.y - 18 * k); g.closePath(); g.fill();
  g.fillStyle = '#ffe0ee';
  g.beginPath(); g.roundRect(l.x - 7 * k, l.y - 10 * k, 14 * k, 19 * k, 2 * k); g.fill();
  g.strokeStyle = '#2e2228'; g.lineWidth = Math.max(1, 1.2 * k);
  g.beginPath(); g.moveTo(l.x, l.y - 10 * k); g.lineTo(l.x, l.y + 9 * k); g.rect(l.x - 7 * k, l.y - 10 * k, 14 * k, 19 * k); g.stroke();
  g.fillStyle = `rgba(255,90,170,${(0.75 + 0.15 * Math.sin(time * 1.3 + s.x)).toFixed(2)})`;
  heartPath(g, l.x, l.y, 4.5 * k); g.fill();
  g.fillStyle = '#2e2228'; g.fillRect(l.x - 8 * k, l.y + 9 * k, 16 * k, 3 * k);
}

/** 立石（2026-12-11 作り直し）：先の丸い、少し傾いた石柱。苔と、ゆっくり光るハートの刻み */
function drawStone(g, G, P, s, T, time) {
  const cx = s.x * T + T / 2, cy = s.y * T + T / 2;
  const lean = ((s.x * 7 + s.y * 3) % 5 - 2) * 2.5;
  const H = 74 + ((s.x + s.y) % 3) * 8;
  // 影
  const sh = G(cx, cy + 4, 0);
  g.fillStyle = 'rgba(10,0,16,0.3)';
  g.beginPath(); g.ellipse(sh.x, sh.y, 20 * sh.s, 7 * sh.s, 0, 0, TAU); g.fill();
  // 手前の面（先が丸い）
  const yf = cy + 8;
  const pts = [G(cx - 13, yf, 0), G(cx + 13, yf, 0)];
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; pts.push(G(cx + lean + Math.cos(a) * 10, yf, H - 10 + Math.sin(a) * 10)); }
  const side = [G(cx + 13, yf, 0), G(cx + 13, cy - 8, 0), G(cx + 10 + lean, cy - 8, H - 10), G(cx + 10 + lean, yf, H - 10)];
  if (P.tx + G.camX > cx) poly(g, side, '#5a4e6a');
  else poly(g, [G(cx - 13, yf, 0), G(cx - 13, cy - 8, 0), G(cx - 10 + lean, cy - 8, H - 10), G(cx - 10 + lean, yf, H - 10)], '#5a4e6a');
  const top = G(cx + lean, yf, H), bot = G(cx, yf, 0);
  const gr = g.createLinearGradient(top.x, top.y, bot.x, bot.y);
  gr.addColorStop(0, '#a89cb8'); gr.addColorStop(1, '#6e6080');
  poly(g, pts, gr);
  // 苔
  g.fillStyle = 'rgba(90,140,80,0.75)';
  for (let i = 0; i < 4; i++) { const p = G(cx - 9 + i * 6, yf, 3 + (i % 2) * 4); g.beginPath(); g.ellipse(p.x, p.y, 5 * p.s, 3 * p.s, 0, 0, TAU); g.fill(); }
  // ハートの刻み（ゆっくり光る）
  const r = G(cx + lean * 0.6, yf, H * 0.58);
  g.globalCompositeOperation = 'lighter';
  glowAt(g, r.x, r.y, 18 * r.s, '255,120,190', 0.3 + 0.12 * Math.sin(time * 1.2 + s.x + s.y));
  g.fillStyle = `rgba(255,140,200,${(0.6 + 0.2 * Math.sin(time * 1.2 + s.x + s.y)).toFixed(2)})`;
  heartPath(g, r.x, r.y, 6 * r.s); g.fill();
  g.globalCompositeOperation = 'source-over';
}

function drawDummy(g, G, s, T) {
  const cx = s.x * T + T / 2, cy = s.y * T + T / 2;
  const b = G(cx, cy, 0), t = G(cx, cy, 86);
  line(g, b, t, '#7a5232', Math.max(3, 9 * b.s));
  const arm = G(cx, cy, 64);
  line(g, { x: arm.x - 26 * arm.s, y: arm.y }, { x: arm.x + 26 * arm.s, y: arm.y }, '#7a5232', Math.max(2, 6 * arm.s));
  g.fillStyle = '#c8a878';
  g.beginPath(); g.ellipse(t.x, t.y - 6 * t.s, 12 * t.s, 14 * t.s, 0, 0, TAU); g.fill();
  g.fillStyle = '#d8c098';
  g.beginPath(); g.roundRect(arm.x - 15 * arm.s, arm.y - 10 * arm.s, 30 * arm.s, 40 * arm.s, 6 * arm.s); g.fill();
  line(g, G(cx - 14, cy, 30), G(cx + 14, cy, 50), '#8a6a48', Math.max(1, 2 * arm.s));
}

/** 魔法陣（地面）：ゆっくり回る、ハートの輪。行き先の色 */
export function drawWarpCircle(g, G, cx, cy, T, time) {
  const R = T * 0.62;
  const rot = time * 0.35;
  const ring = (r, n, rr) => Array.from({ length: n }, (_, i) => { const a = rr + (i / n) * TAU; return G(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1); });
  g.save();
  g.globalCompositeOperation = 'lighter';
  const c = G(cx, cy, 1);
  g.save(); g.translate(c.x, c.y); g.scale(1, 0.42);
  glowAt(g, 0, 0, R * 1.6 * c.s, '255,110,190', 0.32 + 0.06 * Math.sin(time * 1.4));
  g.restore();
  g.strokeStyle = 'rgba(255,150,210,0.85)';
  for (const [r, w] of [[R, 2.5], [R * 0.78, 1.5]]) {
    const ps = ring(r, 44, rot);
    g.lineWidth = w * c.s;
    g.beginPath(); ps.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.stroke();
  }
  // 内側の六芒（ふたつの三角）
  for (const off of [0, Math.PI / 3]) {
    const ps = ring(R * 0.74, 3, -rot + off);
    g.lineWidth = 1.5 * c.s;
    g.beginPath(); ps.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.stroke();
  }
  // 輪の上のハート
  ring(R * 0.89, 8, rot * 0.6).forEach((p) => { g.fillStyle = 'rgba(255,200,230,0.9)'; heartPath(g, p.x, p.y, 3.2 * p.s); g.fill(); });
  // まん中から、ゆっくり立ちのぼる光の粒
  for (let i = 0; i < 6; i++) {
    const u = (time * 0.25 + i / 6) % 1;
    const a = i * 2.1 + time * 0.2;
    const p = G(cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5, 4 + u * 70);
    g.fillStyle = `rgba(255,180,220,${((1 - u) * 0.7).toFixed(2)})`;
    heartPath(g, p.x, p.y, (2 + 2 * (1 - u)) * p.s);
    g.fill();
  }
  g.restore();
}

// ---- 拠点の改修（2026-12-10）：浸食の飾り ----
// 地面の花びら（浸食 1〜）は ui/meadow3d.js の地面の絵に重ねる（2026-12-11 軽く。毎コマ描かない）
/** テントの入口に、ハートの飾り（エロ味方のテントは、大きなリボンも） */
function drawTentHearts(g, G, s, T, time, inv, ally) {
  const x0 = s.x * T + 4, x1 = (s.x + s.w) * T - 4;
  const y1 = (s.y + s.h) * T - 2;
  const cx = (x0 + x1) / 2;
  const H = T * (s.variant === 'hero' ? 1.55 : 1.25);
  const n = 5 + inv * 2;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const wx = x0 + (x1 - x0) * u;
    const h = H * (0.62 - 0.12 * Math.sin(u * Math.PI)) * (1 - Math.abs(u - 0.5) * 0.9);
    const p = G(wx, y1 + 2, Math.max(8, h));
    g.fillStyle = i % 2 ? '#ff7ab8' : '#ffd6ec';
    heartPath(g, p.x, p.y + Math.sin(time * 1.2 + i) * 1.2 * p.s, 4.5 * p.s);
    g.fill();
  }
  if (ally) {
    const p = G(cx, y1 + 2, H * 0.98);
    g.fillStyle = ally.flag;
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + sx * 14 * p.s, p.y - 7 * p.s); g.lineTo(p.x + sx * 14 * p.s, p.y + 7 * p.s); g.closePath(); g.fill(); }
    g.beginPath(); g.arc(p.x, p.y, 3.5 * p.s, 0, TAU); g.fill();
  }
}
/** 焚き火から、テントへ張りめぐらされたハートの飾り綱 */
function drawGarlands(g, G, C, T, time, inv) {
  const fire = C.fire;
  const f = { x: fire.x * T + T / 2, y: fire.y * T + T / 2 };
  const tents = (C.structures ?? []).filter((s) => s.kind === 'tent');
  for (const s of tents) {
    const to = { x: (s.x + s.w / 2) * T, y: (s.y + s.h) * T };
    const hA = T * 1.3;
    const hB = T * (s.variant === 'hero' ? 1.2 : 1.0);
    const k = 12;
    let prev = null;
    for (let i = 0; i <= k; i++) {
      const u = i / k;
      const sag = Math.sin(u * Math.PI) * T * 0.55;
      const p = G(f.x + (to.x - f.x) * u, f.y + (to.y - f.y) * u, hA + (hB - hA) * u - sag);
      if (prev) line(g, prev, p, 'rgba(255,170,210,0.55)', Math.max(1, 1.4 * p.s));
      if (i > 0 && i < k && i % (inv >= 4 ? 1 : 2) === 0) {
        g.fillStyle = i % 4 ? '#ff5fa8' : '#ffe0ee';
        heartPath(g, p.x, p.y + 4 * p.s + Math.sin(time * 1.4 + i + s.x) * 1.5 * p.s, 4 * p.s);
        g.fill();
      }
      prev = p;
    }
  }
}
/** 野営地じゅうの、桃色のもや（いちばん手前の行で、ゆっくり脈打つ） */
function drawHaze(g, G, map, T, time) {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const p = G((2 + i * 4) * T, (map.h * 0.55 + Math.sin(time * 0.3 + i) * 1.5) * T, 20);
    g.save(); g.translate(p.x, p.y); g.scale(1, 0.4);
    glowAt(g, 0, 0, 260 * p.s, '255,110,180', 0.07 + 0.02 * Math.sin(time * 0.5 + i));
    g.restore();
  }
  g.globalCompositeOperation = 'source-over';
}

/**
 * 2D で描く置き物が収まる四角（画面の座標。[x0, y0, x1, y1]）。2026-12-19：ui/glScene.js の glRaw2D・glInBox に渡す。
 *   GPU にためた面（まわりの木）が、この四角にかかっていなければ、貼らずに描ける（拠点で 1 コマに 14 回貼っていた）。
 *   足もとのマス（x0〜x1・y0〜y1）を、左右 mx・奥 back・手前 front（マス）だけ広げ、高さ up（マス）までの箱を、画面に写した外形。
 *   広げる量（CAMP_BOX）は、光のにじみ・立ちのぼるハート・張り綱もふくめて、実際に描いた画素を測って決めた（tools/test-camp-box.mjs が、種類の表を見張る）
 */
export const CAMP_BOX = {
  circle: { mx: 0.8, back: 0.5, front: 0.8, up: 1.7 },     // 魔法陣：地面の光（半径 1 マス）と、立ちのぼる粒
  campfire: { mx: 4.8, back: 2.1, front: 2.9, up: 3 },     // 焚き火：地面の明かり（半径 4 マスあまり。浸食で広がる）・炎・ハートの火の粉
  lamp: { mx: 1.3, back: 0.6, front: 0.7, up: 3.1 },       // 街灯：腕の先のランタンの光
  tent: { mx: 1.1, back: 0.7, front: 1.1, up: 2.7 },       // テント：張り綱・入口の敷き布・旗
  other: { mx: 0.9, back: 0.7, front: 0.9, up: 3.2 },      // そのほかの野営地の物（荷車・木箱・樽・丸太・立石・かかし・祠・道しるべ・持ち場・燭台・日よけ・ハートのアーチ）
  door: { mx: 1.6, back: 0.8, front: 1.5, up: 3.6 },       // 夢の門：柱が、となりのマスまで張り出す
  fixture: { mx: 1.1, back: 0.8, front: 1, up: 3.5 }       // 置き物（本棚・柱・掲示板・武器の棚・姿見・オルゴール など）
};
export function campItemBox(G, T, x0, y0, x1, y1, m = CAMP_BOX.other) {
  const xs = [(x0 - m.mx) * T, (x1 + m.mx) * T];
  const ys = [(y0 - m.back) * T, (y1 + m.front) * T];
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    const p = G(xs[i & 1], ys[(i >> 1) & 1], i & 4 ? m.up * T : 0);
    if (p.x < bx0) bx0 = p.x;
    if (p.x > bx1) bx1 = p.x;
    if (p.y < by0) by0 = p.y;
    if (p.y > by1) by1 = p.y;
  }
  return [bx0, by0, bx1, by1];
}

/**
 * その行に描く、野営地の飾りと魔法陣。G(wx, wy, h)：ワールドの点（カメラを引いた）→ 画面
 *   飾りは、足もとのいちばん手前の行で描く（その行のキャラより先）。主人公が後ろ（奥の 1〜3 行）にいると、うすく
 */
export function drawCampRow(gg, P, map, row, camX, camY, T, time, heroPos) {
  const C = map.camp;
  if (!C) return;
  const G = (wx, wy, h = 0) => P.ground(wx - camX, wy - camY, h);
  G.camX = camX;
  G.camX0 = P.tx + camX;   // カメラのワールドの x（ui/camp3dKit.js の box）
  for (const c of C.circles ?? []) if (row === c.y) glInBox(campItemBox(G, T, c.x, c.y, c.x + 1, c.y + 1, CAMP_BOX.circle), () => drawWarpCircle(gg, G, c.x * T + T / 2, c.y * T + T / 2, T, time));
  const inv = C.invasion ?? 0;
  const lw = (P.SX ?? 640) * 2;
  if (inv >= 3 && C.fire && row === C.fire.y) drawGarlands(gg, G, C, T, time, inv);
  if (inv >= 4 && row === map.h - 1) drawHaze(gg, G, map, T, time);
  const offscreen = (x, w) => { const a = G(x * T, row * T, 0), b = G((x + w) * T, row * T, 0); return Math.max(a.x, b.x) < -160 || Math.min(a.x, b.x) > lw + 160; };   // 画面の外（左右）は描かない
  for (const s of C.structures ?? []) {
    const front = s.y + (s.h ?? 1) - 1;
    if (row !== front || offscreen(s.x, s.w ?? 1)) continue;
    const hidden = heroPos && heroPos.x >= s.x - 1 && heroPos.x <= s.x + (s.w ?? 1) && heroPos.y < front - 0.3 && heroPos.y >= s.y - (s.kind === 'tent' || s.kind === 'wagon' || s.kind === 'shrine' || s.kind === 'canopy' ? 3 : 2);   // 主人公が奥にいる（となりの行は透かさない）
    const dim = !map.visible?.[s.y * map.w + s.x];
    // 2026-12-19：置き物は、線と塗りを何十回も重ねる。包み（ui/glScene.js の glLazy2D）を外して、じかに描く。
    //   ためた面（まわりの木）は、この置き物の四角にかかっているときだけ、ここで貼られる
    const g = glRaw2D(gg, campItemBox(G, T, s.x, s.y, s.x + (s.w ?? 1), s.y + (s.h ?? 1), CAMP_BOX[s.kind] ?? CAMP_BOX.other));
    g.save();
    if (hidden) g.globalAlpha = 0.38;
    switch (s.kind) {
      case 'tent': drawTent(g, G, P, s, T, time, dim, C.allyTents?.[s.variant] ?? null); if (inv >= 2) drawTentHearts(g, G, s, T, time, inv, C.allyTents?.[s.variant]); break;
      case 'campfire': drawCampfire(g, G, s, T, time, inv); break;
      case 'log': drawLog(g, G, P, s, T); break;
      case 'wagon': drawWagon(g, G, P, s, T, time); break;
      case 'crates': drawCrates(g, G, P, s, T); break;
      case 'barrel': drawBarrel(g, G, s, T); break;
      case 'lamp': drawLamp(g, G, s, T, time, dim); break;
      case 'stone': drawStone(g, G, P, s, T, time); break;
      case 'dummy': drawDummy(g, G, s, T); break;
      default: drawExtraStructure(g, G, s, T, time); break;
    }
    g.restore();
  }
  // 置き物（2026-12-11）：その行のマスにある物。主人公が奥（すぐ北の 1〜2 行）にいると、うすく
  for (const f of C.fixtures ?? []) {
    if (f.y !== row || offscreen(f.x, 1)) continue;
    const tall = f.kind === 'door' || f.kind === 'bookshelf' || f.kind === 'trainPillar' || f.kind === 'board' || f.kind === 'weaponRack';
    const hidden = heroPos && Math.abs(heroPos.x - f.x) <= 1 && heroPos.y < f.y - 0.3 && heroPos.y >= f.y - (tall ? 2 : 1);
    const g = glRaw2D(gg, campItemBox(G, T, f.x, f.y, f.x + 1, f.y + 1, CAMP_BOX[f.kind] ?? CAMP_BOX.fixture));
    g.save();
    if (hidden) g.globalAlpha = 0.4;
    drawFixture(g, G, f, T, time);
    g.restore();
  }
}
