// File: src/ui/baseFixtures3d.js
// 拠点の置き物を、東屋と同じ立体で描く（2026-12-11 拠点の改修。docs/base-camp.md）。2026-12-28：星空の浮島に合わせて、白い石と白木・金のふちに
//   ui/camp3d.js の drawCampRow が、行ごとに（奥の行から）、その行のキャラより先に呼ぶ。
//   fixture：exploration.startBase が map.camp.fixtures に積む { kind, x, y, id?, ... }（置き物のマス。絵の中身に要る値も）
//   structure：dungeon/baseMap.js の飾り（祠・持ち場・道しるべ・燭台・天蓋の休憩所・ハートのアーチ）
//   点滅はさせない（光は、ゆっくり脈打つだけ）。色は桃色とハートに寄せる
import {
  TAU,
  heartPath,
  heart,
  poly,
  
  polyline,
  groundGlow,
  airGlow,
  footShadow,
  box,
  boxRim,
  ring,
  cyl,
  vp,
  vRect,
  fade,
  label,
  risingHearts
} from './camp3dKit.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { line } from './drawKit.js';

const WOOD = { top: '#f0e4d2', front: '#d8c6b4', side: '#ab9a9c', dark: '#7d6c7c', light: '#fff8ec' };   // 白木
const STONE = { top: '#f3effb', front: '#cbc3e2', side: '#a59dc6', dark: '#7a719f', light: '#ffffff' };   // 白い石
const GOLD = '#ffd36b';
const PINK = '#ff9fd0';

const wob = (time, k = 1, f = 1.6) => Math.sin(time * f + k) ;

// ---------------- 出立の広場 ----------------

/**
 * 夢の門：白い石のアーチ。中に、ステージの色の夢が渦を巻く。入れない門（淫魔城）は、星の蔦にふさがれて錠前（中は、眠った夜空）。抜けた門は、要石に金の星
 *   2026-12-11 軽く：動かない正面（柱の正面・アーチ・要石・蔦・入口の中）は、門の状態ごとに 1 度だけ絵にして、正面の向きに合わせて貼る。
 *   毎コマ描くのは、柱の上と横・石段・光・渦・ハート・星だけ
 */
const GATE = { PW: 15, IN: 22, AH: 104 };
/** 淫魔城の門の大きさ（ほかの門の何倍か）。アーチの石には、開くのに要る数のハートが並び、抜けたステージの数だけ灯る（2026-12-30） */
export const FINAL_GATE_K = 1.4;
const ROSE = { top: '#fbeaf4', front: '#e3c3da', side: '#b48bae', dark: '#86597f', light: '#ffffff' };   // 淫魔城の門：桃色がかった石
const GATE_SC = 3;   // 絵の細かさ（正面の 1 単位 → 3 ピクセル）
const gateCache = gpuCache(new Map());
function gateFront(f) {
  const key = `${f.open ? 1 : 0}|${f.cleared ? 1 : 0}|${f.color}|${f.final ? `${f.lit}/${f.need}` : ''}`;
  let c = gateCache.get(key);
  if (c) return c;
  const { PW, IN, AH } = GATE;
  const ST = f.final ? ROSE : STONE;
  const R = IN + PW;
  const U0 = -R - 4, U1 = R + 4, H1 = AH + R + 8;
  const W = Math.ceil((U1 - U0) * GATE_SC), H = Math.ceil(H1 * GATE_SC) + 4;
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = cv.getContext('2d');
  const ox = -U0 * GATE_SC, oy = H - 2;
  const V = (u, h) => ({ x: ox + u * GATE_SC, y: oy - h * GATE_SC, s: GATE_SC });
  const col = f.color ?? '#ff9dcc';
  // 柱の正面（積んだ石）
  for (const sx of [-1, 1]) {
    const u0 = sx < 0 ? -R : IN, u1 = sx < 0 ? -IN : R;
    vRect(g, V, u0, 0, u1, AH, ST.front);
    vRect(g, V, u0 + 3, 12, u1 - 3, AH - 10, f.final ? '#f0d8e8' : '#dcd5ee');   // 彫りこんだ面
    line(g, V(u0 + 3, 12), V(u0 + 3, AH - 10), 'rgba(110,100,160,0.55)', 1.2 * GATE_SC);
    line(g, V(u1 - 3, 12), V(u1 - 3, AH - 10), 'rgba(255,255,255,0.8)', 1.2 * GATE_SC);
    for (const [h0, h1] of [[0, 8], [AH - 7, AH]]) { vRect(g, V, u0 - 2, h0, u1 + 2, h1, ST.top); vRect(g, V, u0 - 2, h0 ? h0 - 2 : h1, u1 + 2, h0 ? h0 : h1 + 2, '#d8b25c'); }
    line(g, V(u0 + 1, 2), V(u0 + 1, AH), 'rgba(255,255,255,0.6)', 1.5 * GATE_SC);
  }
  // 入口の中
  const inner = [V(-IN, 0), V(-IN, AH)];
  for (let i = 1; i < 16; i++) { const an = Math.PI - (i / 16) * Math.PI; inner.push(V(Math.cos(an) * IN, AH + Math.sin(an) * IN)); }
  inner.push(V(IN, AH), V(IN, 0));
  const top = V(0, AH + IN), bot = V(0, 0);
  const grd = g.createLinearGradient(top.x, top.y, bot.x, bot.y);
  grd.addColorStop(0, f.open ? mix(col, '#ffffff', 0.12) : '#1c2050');
  grd.addColorStop(0.55, f.open ? mix(col, '#2c1458', 0.5) : '#171a42');
  grd.addColorStop(1, f.open ? '#1a0c3a' : '#101232');
  poly(g, inner, grd);
  for (let i = 0; i < 22; i++) {   // 門の中の、小さな星
    const p = V(((i * 37) % 40) - 20, 6 + ((i * 53) % 112));
    if (Math.abs(p.x - ox) > (IN - 2) * GATE_SC) continue;
    g.fillStyle = `rgba(255,255,255,${f.open ? 0.5 : 0.28})`;
    g.beginPath(); g.arc(p.x, p.y, (i % 5 ? 0.6 : 1.1) * GATE_SC, 0, TAU); g.fill();
  }
  if (!f.open) {   // 蔦：入口をふさぐ・錠前
    for (let k = f.lit ?? 0; k < 6; k++) {   // 淫魔城の門は、ハートが灯るたびに、蔦が 1 本ずつほどける
      const u0 = -IN + 3 + k * 8;
      const pts = [];
      for (let i = 0; i <= 10; i++) { const h = (i / 10) * (AH + IN * 0.6); pts.push(V(u0 + Math.sin(i * 1.3 + k) * 5, h)); }
      polyline(g, pts, k % 2 ? '#3f4c86' : '#54659c', 2.2 * GATE_SC);
      for (let i = 1; i < 10; i++) {   // 葉と、小さな星の花
        const p = pts[i], sd = (i + k) % 2 ? 1 : -1;
        g.fillStyle = (i + k) % 3 ? '#6f8abf' : '#8fa9d8';
        g.beginPath(); g.ellipse(p.x + sd * 3.4 * p.s, p.y, 3.6 * p.s, 1.9 * p.s, sd * 0.6, 0, TAU); g.fill();
        if ((i * 5 + k * 3) % 9 === 0) star(g, p, 3.6, k % 2 ? '#ffd0e6' : '#ffffff');
      }
    }
    padlock(g, V(0, 52), '#e6c26a');
  }
  // アーチ（くさび石）と要石
  archRing(g, V, IN, R, AH, ST.front, ST.top, true);
  { const gold = []; for (let i = 0; i <= 20; i++) { const an = Math.PI - (i / 20) * Math.PI; gold.push(V(Math.cos(an) * (IN + 1.5), AH + Math.sin(an) * (IN + 1.5))); } polyline(g, gold, '#d8b25c', 1.6 * GATE_SC); }
  poly(g, [V(-8, AH + IN - 4), V(8, AH + IN - 4), V(10, AH + R + 4), V(-10, AH + R + 4)], f.cleared ? '#f0cc70' : '#ffffff', '#c9a24e', GATE_SC);
  // 2026-12-30：番号はやめた（ステージは好きな順に選べる）。ふつうの門はハート・淫魔城は王冠（アーチの石のハートと、数えまちがえないように）
  if (f.final) poly(g, [[-6, -5], [6, -5], [7.5, 5], [3.4, 0.5], [0, 7], [-3.4, 0.5], [-7.5, 5]].map(([u, h]) => V(u, AH + R - 6 + h)), f.cleared ? '#b4761c' : '#d8a63c', '#8a5a1c', GATE_SC * 0.7);
  else heart(g, V(0, AH + R - 3), 5, f.cleared ? '#b4761c' : mix(col, '#5a2a6a', 0.25));
  if (f.final) for (let i = 0; i < f.need; i++) {   // アーチの石のハート：抜けたステージの数だけ灯る
    const an = Math.PI * (1 - (i + 0.5) / f.need), r = (IN + R) / 2, q = V(Math.cos(an) * r, AH + Math.sin(an) * r), on = i < f.lit;
    if (on) airGlow(g, q, 11, '255,110,180', 0.55);
    heart(g, q, 6.4, on ? '#ffffff' : '#86597f');
    heart(g, q, 4.8, on ? '#ff4fa3' : '#5c3a5e');
  }
  // 柱にからむ星の蔦と、桃色の花
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const p = V(sx * (R - 3 - (i % 2) * 4), 10 + i * 15);
      g.fillStyle = i % 3 ? '#7f9acb' : '#a8c0e4';
      g.beginPath(); g.ellipse(p.x, p.y, 5 * p.s, 3 * p.s, sx * 0.6, 0, TAU); g.fill();
      if (i % 2 === 0) { g.fillStyle = PINK; g.beginPath(); g.arc(p.x + sx * 3 * p.s, p.y - 2 * p.s, 2.4 * p.s, 0, TAU); g.fill(); }
    }
  }
  c = { cv, U0, ox, oy };
  gateCache.set(key, c);
  return c;
}
function drawGate(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  const c = f.color ?? '#ff9dcc';
  const rgb = hexRgb(c);
  const { PW, IN, AH } = GATE;
  const ST = f.final ? ROSE : STONE;
  const K = f.final ? FINAL_GATE_K : 1;
  const R = IN + PW;
  const yp = cy + 8;   // 手前の面
  const big = (V0) => (K === 1 ? V0 : (u, h) => { const p = V0(u * K, h * K); return { ...p, s: p.s * K }; });
  const V = big(vp(G, cx, yp));
  // 足もとの石段と、こぼれる夢の光
  if (f.open) groundGlow(g, G(cx, cy + 26, 0), 110 * K, rgb, 0.3 + 0.05 * wob(time, cx));
  boxRim(g, G, cx - 46 * K, cy + 8, cx + 46 * K, cy + 26, 0, 7, ST.top, ST.front, ST.side, ST.light);
  // 奥のアーチ（厚み）と、柱の上・横（向きで変わるところ）
  archRing(g, big(vp(G, cx, cy - 10)), IN, R, AH, ST.dark, null, false, 5);
  for (const sx of [-1, 1]) {
    const u0 = sx < 0 ? -R : IN, u1 = sx < 0 ? -IN : R;
    box(g, G, cx + u0 * K, cy - 10, cx + u1 * K, yp, 0, AH * K, ST.top, null, ST.side);
  }
  // 正面（覚えておいた絵を、正面の向きに合わせて貼る）
  const F = gateFront(f);
  const o = V(0, 0), ex = V(R, 0), eh = V(0, AH);
  const ax = (ex.x - o.x) / R, ay = (ex.y - o.y) / R;   // 1 単位 東へ
  const bx = (eh.x - o.x) / AH, by = (eh.y - o.y) / AH; // 1 単位 上へ
  const k = 1 / GATE_SC;
  g.save();
  g.transform(ax * k, ay * k, -bx * k, -by * k, o.x - (F.ox * ax - F.oy * bx) * k, o.y - (F.ox * ay - F.oy * by) * k);
  g.drawImage(F.cv, 0, 0);
  g.restore();
  // 動くところ：渦・ハート・星・旗
  if (f.open) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 2; j++) {
      const pts = [];
      for (let i = 0; i <= 26; i++) { const an = i * 0.42 + time * 0.55 + j * 3.1; const r = 1.5 + i * 0.72; pts.push(V(Math.cos(an) * r, 62 + Math.sin(an) * r * 1.3)); }
      polyline(g, pts, `rgba(255,225,242,${(0.26 - j * 0.08).toFixed(2)})`, Math.max(1, 2.4 * o.s));
    }
    airGlow(g, V(0, 62), 46, rgb, 0.45);
    g.restore();
    heart(g, V(0, 62 + 2 * wob(time, cx, 1.2)), 7, 'rgba(255,255,255,0.85)');
    for (const sx of [-1, 1]) {
      const p0 = V(sx * (IN - 2), AH + 6), p1 = V(sx * (IN - 6), AH - 18 + 2 * wob(time, sx + cx, 1.3));
      poly(g, [p0, V(sx * (IN - 10), AH + 4), p1], c);
    }
  }
  if (f.cleared) {   // 抜けた門：要石の上に、金の星
    const sp = V(0, AH + R + 16 + 2 * wob(time, cx, 1.1));
    airGlow(g, sp, 22, '255,220,120', 0.4);
    star(g, sp, 7, GOLD);
  }
}
function archRing(g, V, IN, R, AH, fill, rim, joints = false, N = 9) {
  for (let i = 0; i < N; i++) {
    const a0 = Math.PI - (i / N) * Math.PI, a1 = Math.PI - ((i + 1) / N) * Math.PI;
    const q = [V(Math.cos(a0) * IN, AH + Math.sin(a0) * IN), V(Math.cos(a1) * IN, AH + Math.sin(a1) * IN), V(Math.cos(a1) * R, AH + Math.sin(a1) * R), V(Math.cos(a0) * R, AH + Math.sin(a0) * R)];
    poly(g, q, i % 2 ? fill : mix(fill, '#ffffff', 0.08));
    if (joints) line(g, q[1], q[2], 'rgba(110,100,160,0.55)', Math.max(1, q[1].s));
  }
  if (rim) {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; pts.push(V(Math.cos(a) * R, AH + Math.sin(a) * R)); }
    polyline(g, pts, 'rgba(255,255,255,0.18)', Math.max(1, 1.5 * pts[0].s));
  }
}
function padlock(g, p, col) {
  const s = p.s;
  g.strokeStyle = col; g.lineWidth = Math.max(1.5, 3 * s);
  g.beginPath(); g.arc(p.x, p.y - 5 * s, 6 * s, Math.PI, 0); g.stroke();
  g.fillStyle = col;
  g.beginPath(); g.roundRect(p.x - 9 * s, p.y - 5 * s, 18 * s, 14 * s, 3 * s); g.fill();
  g.fillStyle = '#3a2e48';
  g.beginPath(); g.arc(p.x, p.y + 1 * s, 2.2 * s, 0, TAU); g.fill();
  g.fillRect(p.x - 1 * s, p.y + 1 * s, 2 * s, 5 * s);
}
function star(g, p, r, fill) {
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU; const rr = i % 2 ? r * 0.45 : r; g.lineTo(p.x + Math.cos(a) * rr * p.s, p.y + Math.sin(a) * rr * p.s); }
  g.closePath(); g.fill();
}

/** 武器の棚：木の架台に、剣・拳当て・槍・弓・杖。いま持っていく武器は、桃色に光る */
function drawWeaponRack(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  footShadow(g, G, cx, cy + 4, 34, 14);
  boxRim(g, G, cx - 30, cy - 6, cx + 30, cy + 10, 0, 8, WOOD.top, WOOD.front, WOOD.side, WOOD.light);
  const V = vp(G, cx, cy - 2);
  for (const u of [-28, 24]) box(g, G, cx + u, cy - 5, cx + u + 4, cy + 1, 8, 84, WOOD.top, WOOD.front, WOOD.side);
  for (const h of [40, 76]) box(g, G, cx - 30, cy - 4, cx + 30, cy, h, h + 4, WOOD.top, WOOD.light, WOOD.side);
  const Vf = vp(G, cx, cy + 3);
  const items = ['sword', 'fist', 'spear', 'bow', 'staff'];
  items.forEach((k, i) => {
    const u = -20 + i * 10;
    const sel = f.sel === k;
    if (sel) airGlow(g, Vf(u, 50), 26, '255,140,200', 0.45 + 0.08 * wob(time, i));
    const metal = sel ? '#ffe0f0' : '#d8dce8';
    const w = Math.max(1, 2.6 * Vf(0, 0).s);
    if (k === 'sword') {
      line(g, Vf(u, 14), Vf(u, 62), metal, w * 1.3);
      line(g, Vf(u - 5, 22), Vf(u + 5, 22), GOLD, w);
      line(g, Vf(u, 8), Vf(u, 20), '#6a3a2a', w * 1.2);
    } else if (k === 'fist') {
      const p = Vf(u, 52);
      g.fillStyle = sel ? '#ffb0d6' : '#c89a6a';
      g.beginPath(); g.roundRect(p.x - 5 * p.s, p.y - 6 * p.s, 10 * p.s, 12 * p.s, 3 * p.s); g.fill();
      line(g, Vf(u, 60), Vf(u, 76), '#6a4a30', w * 0.6);
    } else if (k === 'spear') {
      line(g, Vf(u, 8), Vf(u, 96), '#7a4e3a', w);
      poly(g, [Vf(u - 3, 92), Vf(u, 108), Vf(u + 3, 92)], metal);
    } else if (k === 'bow') {
      const pts = [];
      for (let j = 0; j <= 10; j++) { const a = -1.2 + (j / 10) * 2.4; pts.push(Vf(u - 2 + Math.cos(a) * 8, 46 + Math.sin(a) * 30)); }
      polyline(g, pts, sel ? '#ffd0e6' : '#b8865a', w);
      line(g, pts[0], pts.at(-1), 'rgba(255,255,255,0.7)', Math.max(1, w * 0.4));
    } else {
      line(g, Vf(u, 8), Vf(u, 84), '#7a4e8a', w);
      const p = Vf(u, 88);
      airGlow(g, p, 12, '200,160,255', 0.5);
      g.fillStyle = sel ? '#ffc0e6' : '#c9a6ff';
      g.beginPath(); g.arc(p.x, p.y, 4.5 * p.s, 0, TAU); g.fill();
    }
    if (sel) heart(g, Vf(u, 116 + 3 * wob(time, 0, 1.4)), 4.5, '#ff7ab8');
  });
  void V;
}

/** 補充の箱：ふたの開いた宝箱から、小瓶がのぞく。横に、口をしばった袋 */
function drawSupplyBox(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  footShadow(g, G, cx, cy + 4, 34, 14);
  // 袋
  const sb = G(cx + 20, cy + 10, 0);
  g.fillStyle = '#b89a6a';
  g.beginPath(); g.ellipse(sb.x, sb.y - 12 * sb.s, 11 * sb.s, 13 * sb.s, 0, 0, TAU); g.fill();
  g.fillStyle = '#8a6a40'; g.fillRect(sb.x - 4 * sb.s, sb.y - 27 * sb.s, 8 * sb.s, 4 * sb.s);
  // 箱
  const x0 = cx - 22, x1 = cx + 14, y0 = cy - 12, y1 = cy + 10;
  box(g, G, x0, y0, x1, y1, 0, 24, '#2a160c', '#8a5a2e', '#6a4222');
  for (const u of [x0 + 5, x1 - 5]) line(g, G(u, y1, 0), G(u, y1, 24), '#c9a65a', Math.max(1.5, 3 * G(u, y1, 0).s));
  line(g, G(x0, y1, 12), G(x1, y1, 12), '#c9a65a', Math.max(1, 2 * G(x0, y1, 0).s));
  // 中の小瓶（光る）
  const bottles = [['#9fe39a', -12], ['#ff9fd0', -2], ['#9fd0ff', 8]];
  for (const [col, du] of bottles) {
    const p = G(cx + du - 4, cy - 2, 26 + 2 * wob(time, du, 2));
    airGlow(g, p, 12, hexRgb(col), f.notice ? 0.5 : 0.25);
    g.fillStyle = col;
    g.beginPath(); g.ellipse(p.x, p.y, 4.5 * p.s, 5.5 * p.s, 0, 0, TAU); g.fill();
    g.fillStyle = '#e8d8c0'; g.fillRect(p.x - 1.5 * p.s, p.y - 9 * p.s, 3 * p.s, 4 * p.s);
  }
  // ふた（奥へ開いている）
  poly(g, [G(x0, y0, 24), G(x1, y0, 24), G(x1, y0 - 12, 50), G(x0, y0 - 12, 50)], '#7a4e28');
  line(g, G(x0, y0 - 12, 50), G(x1, y0 - 12, 50), '#c9a65a', Math.max(1, 2 * G(x0, y0, 0).s));
  if (f.notice) risingHearts(g, G, cx - 4, cy - 2, 30, 4, time, { spread: 10, rise: 40, size: 2.6, rgb: '200,255,190' });
}

/** 姿見：楕円の鏡（金の枠）。鏡の上を、ゆっくり光が流れる */
function drawMirror(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  footShadow(g, G, cx, cy + 4, 24, 12);
  for (const u of [-14, 14]) box(g, G, cx + u - 3, cy - 8, cx + u + 3, cy + 8, 0, 6, WOOD.top, WOOD.front, WOOD.side);
  const V = vp(G, cx, cy);
  for (const u of [-14, 14]) line(g, V(u, 6), V(u * 0.9, 40), '#c9a24e', Math.max(1.5, 3 * V(0, 0).s));
  const C = 58, RX = 19, RY = 40;
  const oval = (rx, ry) => Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * TAU; return V(Math.cos(a) * rx, C + Math.sin(a) * ry); });
  poly(g, oval(RX + 4, RY + 4), '#c9963a');
  const glass = oval(RX, RY);
  const t = V(0, C + RY), b = V(0, C - RY);
  const grd = g.createLinearGradient(t.x - RX * t.s, t.y, b.x + RX * b.s, b.y);
  grd.addColorStop(0, '#e8f2ff');
  grd.addColorStop(0.5, '#8fa6c8');
  grd.addColorStop(1, '#ffd6ec');
  poly(g, glass, grd);
  g.save();
  g.beginPath(); glass.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.clip();
  const k = ((time * 0.25) % 1.6) - 0.3;
  const s0 = V(-RX + k * 2 * RX, C - RY), s1 = V(-RX + k * 2 * RX + 12, C + RY);
  g.globalCompositeOperation = 'lighter';
  poly(g, [s0, V(-RX + k * 2 * RX + 8, C - RY), V(-RX + k * 2 * RX + 20, C + RY), s1], 'rgba(255,255,255,0.22)');
  g.restore();
  polyline(g, oval(RX + 4, RY + 4), '#ffe9a8', Math.max(1, 1.2 * t.s), true);
  heart(g, V(0, C + RY + 8), 4.5, '#ff7ab8');
}

/** 旅の掲示板：屋根つきの板に、紙が留めてある。浸食が進むと、桃色の紙（彼女たちの「お知らせ」）が増える */
function drawBoard(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  footShadow(g, G, cx, cy + 4, 34, 12);
  for (const u of [-28, 24]) box(g, G, cx + u, cy - 3, cx + u + 4, cy + 3, 0, 92, WOOD.top, WOOD.front, WOOD.side);
  box(g, G, cx - 30, cy - 2, cx + 30, cy + 2, 34, 82, WOOD.top, '#4a4a8e', WOOD.side);
  const V = vp(G, cx, cy + 2.5);
  // 屋根
  poly(g, [V(-38, 88), V(38, 88), V(30, 104), V(-30, 104)], '#6f8fe0');
  line(g, V(-38, 88), V(38, 88), '#e6c26a', Math.max(1, 2 * V(0, 0).s));
  // 紙
  const papers = [[-22, 72, '#fff4e0', -0.06], [-4, 74, '#f0f6ff', 0.04], [12, 70, '#fff4e0', 0.08], [-18, 52, '#f6f0ff', 0.05], [2, 54, '#fff4e0', -0.04], [18, 50, '#f0f6ff', 0.02]];
  const pinkN = Math.min(papers.length, (f.inv ?? 0) + 0);
  papers.forEach(([u, h, col, r], i) => {
    const pink = i >= papers.length - pinkN;
    const q = [V(u - 7, h + 8), V(u + 7, h + 8 + r * 20), V(u + 7, h - 9 + r * 20), V(u - 7, h - 9)];
    poly(g, q, pink ? '#ffc6e2' : col);
    for (let k = 0; k < 3; k++) line(g, V(u - 5, h + 3 - k * 4), V(u + 5, h + 3 - k * 4 + r * 10), pink ? 'rgba(200,60,130,0.6)' : 'rgba(80,60,90,0.45)', Math.max(0.6, 0.9 * V(0, 0).s));
    if (pink) heart(g, V(u, h - 5), 2.6, '#ff4fa3');
    const pin = V(u, h + 6);
    g.fillStyle = pink ? '#ff4fa3' : '#d84a4a';
    g.beginPath(); g.arc(pin.x, pin.y, 1.8 * pin.s, 0, TAU); g.fill();
  });
  if (f.notice) airGlow(g, V(0, 60), 40, '255,210,120', 0.2 + 0.05 * wob(time));
}

// ---------------- 雪辱の祠 ----------------

/** 雪辱の祭壇：段になった石の台。上に、金と桃色の結晶が浮かんで回る */
function drawUpgradeAltar(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  groundGlow(g, G(cx, cy + 6, 0), 70, '255,200,140', 0.22 + 0.05 * wob(time));
  footShadow(g, G, cx, cy + 4, 34, 14);
  boxRim(g, G, cx - 28, cy - 16, cx + 28, cy + 16, 0, 10, STONE.top, STONE.front, STONE.side, STONE.light);
  boxRim(g, G, cx - 20, cy - 11, cx + 20, cy + 11, 10, 26, STONE.top, STONE.front, STONE.side, STONE.light);
  boxRim(g, G, cx - 24, cy - 14, cx + 24, cy + 14, 26, 31, '#c8bed6', '#a59ab4', STONE.side, GOLD);
  const V = vp(G, cx, cy + 11.2);
  label(g, V(0, 18), '雪辱', 9, GOLD, 'rgba(40,20,50,0.6)');
  crystal(g, G, cx, cy, 64 + 4 * Math.sin(time * 1.6), time * 0.7, 11, 22, ['#fff3c4', '#ffd36b', '#ff9fd0', '#e07ab0'], f.notice);
  // まわりを回る光の輪
  const R = ring(G, cx, cy, 22, 64 + 4 * Math.sin(time * 1.6) - 4, 30, time * 0.4);
  polyline(g, R, 'rgba(255,220,150,0.55)', Math.max(1, 1.3 * R[0].s), true);
}
/** 浮かぶ結晶（ふたつの四角すい）。cols：明るい面→暗い面 */
function crystal(g, G, cx, cy, h, rot, r, hh, cols, bright = false) {
  const top = G(cx, cy, h + hh), bot = G(cx, cy, h - hh * 0.8);
  const eq = [0, 1, 2, 3].map((i) => { const a = rot + (i / 4) * TAU; return { a, p: G(cx + Math.cos(a) * r, cy + Math.sin(a) * r, h) }; });
  const c = G(cx, cy, h);
  airGlow(g, c, bright ? 60 : 44, '255,190,220', bright ? 0.5 : 0.32);
  // 手前の面だけ（sin > 0 の辺）
  const faces = [];
  for (let i = 0; i < 4; i++) {
    const A = eq[i], Bq = eq[(i + 1) % 4];
    const mid = Math.sin((A.a + Bq.a) / 2 + (i === 3 ? Math.PI : 0));
    faces.push({ A, B: Bq, z: Math.sin(A.a) + Math.sin(Bq.a), lit: Math.cos((A.a + Bq.a) / 2 + (i === 3 ? Math.PI : 0)), mid });
  }
  faces.sort((a, b) => a.z - b.z);
  for (const fc of faces) {
    const k = fc.lit > 0.3 ? 0 : fc.lit > -0.3 ? 1 : 2;
    poly(g, [top, fc.A.p, fc.B.p], cols[k]);
    poly(g, [bot, fc.A.p, fc.B.p], cols[k + 1]);
  }
  polyline(g, [top, ...eq.filter((e) => Math.sin(e.a) > -0.2).map((e) => e.p), bot], 'rgba(255,255,255,0.5)', Math.max(0.6, 0.8 * c.s));
}

/** 織り直しの祭壇：円柱の台。上に、くもの巣が浮かんで、ゆっくり回る（糸の結び目に、しずくのハート） */
function drawWebAltar(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  groundGlow(g, G(cx, cy + 6, 0), 70, '255,110,180', 0.22 + 0.05 * wob(time, 1));
  footShadow(g, G, cx, cy + 4, 30, 14);
  cyl(g, G, cx, cy, 22, 22, 0, 8, [STONE.front, STONE.dark], STONE.top);
  cyl(g, G, cx, cy, 14, 12, 8, 30, [STONE.front, STONE.dark], STONE.top);
  cyl(g, G, cx, cy, 20, 20, 30, 35, ['#b090c0', '#6a5080'], '#d8c0e8');
  const H = 70 + 3 * Math.sin(time * 1.3);
  const rot = time * 0.35;
  const P = (u, v) => G(cx + u * Math.cos(rot), cy + u * Math.sin(rot) * 0.6, H + v);
  airGlow(g, P(0, 0), 46, '255,100,180', 0.35);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const w = Math.max(0.8, 1.4 * P(0, 0).s);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; polyline(g, [P(0, 0), P(Math.cos(a) * 24, Math.sin(a) * 24)], 'rgba(255,214,236,0.85)', w); }
  for (const r of [7, 13, 19, 24]) {
    const pts = [];
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * TAU; pts.push(P(Math.cos(a) * r * (0.92 + 0.08 * Math.sin(i * 2)), Math.sin(a) * r)); }
    polyline(g, pts, 'rgba(255,160,210,0.8)', w);
  }
  g.restore();
  for (let i = 0; i < 8; i += 2) { const a = (i / 8) * TAU + 0.4; heart(g, P(Math.cos(a) * 19, Math.sin(a) * 19), 2.4, '#ffd6ec'); }
}

/** 鍛錬の柱：先の細いオベリスク。手前の面に「我」「守」が光り、まわりをハートがめぐる */
function drawTrainPillar(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  footShadow(g, G, cx, cy + 4, 26, 12);
  const H0 = 8, H1 = 104;
  const orbit = (front) => {
    for (let i = 0; i < 5; i++) {
      const a = time * 0.9 + (i / 5) * TAU;
      if ((Math.sin(a) > 0) !== front) continue;
      const p = G(cx + Math.cos(a) * 26, cy + Math.sin(a) * 18, 56 + 8 * Math.sin(a * 2 + time));
      heart(g, p, 4, i % 2 ? PINK : '#c9a0ff');
    }
  };
  orbit(false);
  boxRim(g, G, cx - 18, cy - 14, cx + 18, cy + 14, 0, H0, STONE.top, STONE.front, STONE.side, STONE.light);
  // 先の細い四角柱（手前・カメラ側の横）
  const b = 13, t = 8;
  const camX = G.camX0 ?? 0;
  const F = [G(cx - b, cy + b * 0.7, H0), G(cx + b, cy + b * 0.7, H0), G(cx + t, cy + t * 0.7, H1), G(cx - t, cy + t * 0.7, H1)];
  if (camX < cx - b) poly(g, [G(cx - b, cy - b * 0.7, H0), G(cx - b, cy + b * 0.7, H0), G(cx - t, cy + t * 0.7, H1), G(cx - t, cy - t * 0.7, H1)], '#2a1840');
  if (camX > cx + b) poly(g, [G(cx + b, cy - b * 0.7, H0), G(cx + b, cy + b * 0.7, H0), G(cx + t, cy + t * 0.7, H1), G(cx + t, cy - t * 0.7, H1)], '#2a1840');
  poly(g, F, '#3a2458', '#c9a0ff', Math.max(1, 1.2 * F[0].s));
  const tip = G(cx, cy, H1 + 14);
  poly(g, [F[3], F[2], tip], '#c9a0ff');
  const glow = 0.55 + 0.45 * Math.sin(time * 1.2);
  const V = vp(G, cx, cy + 7);
  airGlow(g, V(0, 56), 30, '201,160,255', 0.25 + 0.2 * glow);
  label(g, V(0, 74), '我', 12, '#ffffff', `rgba(140,80,220,${(0.4 + 0.4 * glow).toFixed(2)})`);
  label(g, V(0, 44), '守', 12, '#ffffff', `rgba(140,80,220,${(0.4 + 0.4 * glow).toFixed(2)})`);
  orbit(true);
}

// ---------------- 東屋のまわり・桟橋 ----------------

/** オルゴール：白い石の小さな台の上の小箱。ふたの中で、小さな踊り子がまわる。音符がのぼる */
function drawMusicBox(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  footShadow(g, G, cx, cy + 4, 26, 12);
  cyl(g, G, cx, cy, 15, 15, 0, 5, [STONE.front, STONE.dark], STONE.top);
  cyl(g, G, cx, cy, 9, 9, 5, 17, [STONE.front, STONE.dark], null);
  cyl(g, G, cx, cy, 18, 18, 17, 22, [STONE.top, STONE.side], STONE.light);
  boxRim(g, G, cx - 12, cy - 8, cx + 12, cy + 8, 22, 34, '#d8a0c8', '#a8507e', '#7a3a5e', GOLD);
  poly(g, [G(cx - 12, cy - 8, 34), G(cx + 12, cy - 8, 34), G(cx + 12, cy - 16, 52), G(cx - 12, cy - 16, 52)], '#c070a0');
  // 踊り子（まわる）
  const a = time * 1.6;
  const dp = G(cx + Math.cos(a) * 2, cy + Math.sin(a) * 1, 40);
  g.fillStyle = '#ffd6ec';
  g.beginPath(); g.ellipse(dp.x, dp.y, (4 + 2 * Math.abs(Math.cos(a))) * dp.s, 3 * dp.s, 0, 0, TAU); g.fill();
  g.fillStyle = '#fff6fb';
  g.beginPath(); g.arc(dp.x, dp.y - 6 * dp.s, 2.4 * dp.s, 0, TAU); g.fill();
  // 音符
  for (let i = 0; i < 3; i++) {
    const u = (time * 0.35 + i / 3) % 1;
    const p = G(cx + Math.sin(u * 5 + i) * 10, cy, 46 + u * 46);
    g.globalAlpha = 1 - u;
    label(g, p, i % 2 ? '♫' : '♪', 13, '#ffd6ec', 'rgba(80,20,60,0.5)');
    g.globalAlpha = 1;
  }
}

/** 帰り道（桟橋の先）：雲の中へ下りていく、光る星の飛び石と、小さな道しるべ */
function drawExitPath(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  // 飛び石：手前（南）ほど低く、うすく
  for (let i = 5; i >= 0; i--) {
    const y = cy + 34 + i * 34, h = -8 - i * 17 + 2 * Math.sin(time * 0.9 + i * 1.1), a = 1 - i * 0.15;
    const c = G(cx, y, h);
    g.save();
    g.globalAlpha *= a;
    groundGlow(g, c, 40, '255,236,186', 0.4);
    const pts = (r, dh) => Array.from({ length: 10 }, (_, k) => { const an = -Math.PI / 2 + (k / 10) * TAU, rr = k % 2 ? r * 0.6 : r; return G(cx + Math.cos(an) * rr * 1.25, y + Math.sin(an) * rr, h + dh); });
    poly(g, pts(19, -5), '#a08ad0');
    poly(g, pts(19, 0), '#fff2c4', '#e6c26a', Math.max(1, 1.6 * c.s));
    g.restore();
  }
  // 道しるべ（桟橋の右わき。まん中は、あけておく）
  const px = cx - 20;
  footShadow(g, G, px, cy + 2, 12, 7, 0.24);
  cyl(g, G, px, cy, 3.4, 3, 0, 64, [STONE.light, STONE.side], STONE.top, 8);
  const V = vp(G, cx, cy + 3.6);
  poly(g, [V(-32, 60), V(24, 60), V(34, 50), V(24, 40), V(-32, 40)], '#fbf8ff', '#d8b25c', Math.max(1, 1.6 * V(0, 0).s));
  label(g, V(-3, 50), '帰り道', 11, '#4a3f7c', 'rgba(255,255,255,0.5)');
  const lp = V(-20, 72 + 1.5 * wob(time));
  airGlow(g, lp, 28, '255,232,180', 0.45);
  star(g, lp, 6.5, '#ffe9a8');
}

/** レベルもどし薬：小さな丸テーブルの上に、金色の大きな小瓶 */
function drawLevelPotion(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  footShadow(g, G, cx, cy + 4, 22, 10);
  cyl(g, G, cx, cy, 12, 11, 0, 5, [STONE.front, STONE.dark], STONE.top);
  cyl(g, G, cx, cy, 5, 4, 5, 26, [STONE.top, STONE.side], null);
  cyl(g, G, cx, cy, 18, 18, 26, 30, [STONE.top, STONE.side], STONE.light);
  const p = G(cx, cy, 44 + 2 * Math.sin(time * 1.4));
  airGlow(g, p, 40, '255,210,110', 0.4 + 0.06 * wob(time));
  g.fillStyle = 'rgba(255,240,200,0.45)';
  g.strokeStyle = '#fff0c0'; g.lineWidth = Math.max(1, 1.5 * p.s);
  g.beginPath(); g.ellipse(p.x, p.y, 11 * p.s, 12 * p.s, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#ffd36b';
  g.beginPath(); g.ellipse(p.x, p.y + 4 * p.s, 9 * p.s, 6 * p.s, 0, 0, TAU); g.fill();
  g.fillStyle = '#c99a5a'; g.fillRect(p.x - 3.5 * p.s, p.y - 20 * p.s, 7 * p.s, 9 * p.s);
  star(g, { x: p.x - 4 * p.s, y: p.y - 4 * p.s, s: p.s }, 2.5, '#ffffff');
}

// ---------------- 面影の間 ----------------

/** 回想の水晶：八角の台の上に、縦長の水晶が浮かんで回る。中で、ハートが揺れる */
function drawMemoryCrystal(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  groundGlow(g, G(cx, cy + 6, 0), 90, '255,120,190', 0.28 + 0.05 * wob(time));
  footShadow(g, G, cx, cy + 4, 30, 14);
  cyl(g, G, cx, cy, 24, 22, 0, 10, ['#7a5a8a', '#4a3456'], '#9a7aaa', 8);
  cyl(g, G, cx, cy, 14, 12, 10, 34, ['#8a6a9a', '#4a3456'], '#b090c0', 8);
  cyl(g, G, cx, cy, 20, 20, 34, 38, ['#c9a0d8', '#7a5a8a'], '#e8c8f0', 8);
  const H = 76 + 4 * Math.sin(time * 1.1);
  const rot = time * 0.45;
  const eq = Array.from({ length: 6 }, (_, i) => { const a = rot + (i / 6) * TAU; return { a, p: G(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17, H) }; });
  const top = G(cx, cy, H + 42), bot = G(cx, cy, H - 26);
  airGlow(g, G(cx, cy, H + 6), 90, '255,90,180', 0.55);
  const faces = eq.map((A, i) => ({ A, B: eq[(i + 1) % 6], z: Math.sin(A.a) + Math.sin(eq[(i + 1) % 6].a), lit: Math.cos((A.a + eq[(i + 1) % 6].a) / 2 + (i === 5 ? Math.PI : 0)) }));
  faces.sort((a, b) => a.z - b.z);
  for (const fc of faces) {
    const k = fc.z < 0 ? -0.6 : fc.lit;   // 奥の面は暗く（先に描いて、手前の面が重なる）
    poly(g, [top, fc.A.p, fc.B.p], `rgba(255,${Math.round(120 + 70 * k)},${Math.round(190 + 40 * k)},0.88)`);
    poly(g, [bot, fc.A.p, fc.B.p], `rgba(${Math.round(200 + 40 * k)},${Math.round(60 + 50 * k)},${Math.round(150 + 40 * k)},0.9)`);
  }
  polyline(g, [top, ...eq.filter((e) => Math.sin(e.a) > -0.3).map((e) => e.p), bot], 'rgba(255,255,255,0.55)', Math.max(0.6, 0.9 * top.s));
  const hp = G(cx, cy, H + 4 + 2 * Math.sin(time * 2));
  heart(g, hp, 8 + 0.8 * Math.sin(time * 1.5), 'rgba(255,255,255,0.9)');
  // 立ちのぼる記憶の粒
  risingHearts(g, G, cx, cy, H - 10, 6, time, { spread: 26, rise: 70, size: 2.6, speed: 0.2 });
}

/** 技の水盤（2026-12-18。技の回想）：石の台に、桃色の水を張った浅い鉢。水面に、ゆっくり広がる輪。上を、4 つの小さなハートがめぐる */
function drawTechBasin(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  groundGlow(g, G(cx, cy + 6, 0), 80, '255,120,190', 0.24 + 0.05 * wob(time, 2));
  footShadow(g, G, cx, cy + 4, 32, 14);
  cyl(g, G, cx, cy, 22, 18, 0, 8, ['#8a7e9a', '#4e4660'], '#a59ab4', 14);
  cyl(g, G, cx, cy, 9, 8, 8, 26, ['#8a7e9a', '#4e4660'], '#a59ab4', 12);
  cyl(g, G, cx, cy, 11, 30, 26, 38, ['#c8bed6', '#6c6280'], '#ff8fc8', 20);
  // 水面：中ほどが明るい桃色・ふちの白い縁
  const H = 38.2;
  const rim = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU; return G(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, H); });
  const inner = Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * TAU; return G(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17, H + 0.1); });
  poly(g, inner, 'rgba(255,190,225,0.55)');
  polyline(g, rim, '#e8dcf0', Math.max(1, 2.2 * rim[0].s), true);
  // ゆっくり広がる輪（点滅はしない）
  for (let k = 0; k < 3; k++) {
    const u = (time * 0.35 + k / 3) % 1;
    const r = 4 + 24 * u;
    const pts = Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * TAU; return G(cx + Math.cos(a) * r, cy + Math.sin(a) * r, H + 0.2); });
    polyline(g, pts, `rgba(255,255,255,${(0.55 * (1 - u)).toFixed(3)})`, Math.max(0.6, 1.1 * pts[0].s), true);
  }
  airGlow(g, G(cx, cy, 62), 60, '255,110,185', 0.3);
  // めぐる 4 つのハート（金的・もみほぐし・おたま・注射）
  const cols = ['#ff6fb5', '#ffb36b', '#c58bff', '#e060d0'];
  const orb = cols.map((c, i) => { const a = time * 0.5 + (i / 4) * TAU; return { c, z: Math.sin(a), p: G(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 62 + 4 * Math.sin(time * 1.3 + i)) }; });
  orb.sort((a, b) => a.z - b.z);
  for (const o of orb) heart(g, o.p, 4.2 + 0.6 * o.z, o.c);
  risingHearts(g, G, cx, cy, H, 4, time, { spread: 20, rise: 50, size: 2.2, speed: 0.22 });
}

/** 図鑑の書架：背の高い本棚。段ごとに色とりどりの背表紙。前に、開いた本が浮かぶ */
function drawBookshelf(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  footShadow(g, G, cx, cy + 4, 36, 14);
  const x0 = cx - 28, x1 = cx + 28, y0 = cy - 18, y1 = cy + 8;
  box(g, G, x0, y0, x1, y1, 0, 112, '#6a4428', '#4a2e1a', '#3a2214');
  box(g, G, x0 - 3, y0 - 2, x1 + 3, y1 + 3, 112, 118, '#8a5e3a', '#7a5232', '#5a3a22');
  const V = vp(G, cx, y1);
  const cols = ['#ff9fd0', '#9fd0ff', '#ffd36b', '#b8f2a8', '#d9b8ff', '#ff7a9a', '#f6e6c8'];
  for (let r = 0; r < 4; r++) {
    const h0 = 6 + r * 27;
    vRect(g, V, -25, h0, 25, h0 + 24, '#2a160c');
    let u = -24;
    let i = r * 3;
    while (u < 22) {
      const w = 4 + ((i * 7) % 4);
      const hh = 17 + ((i * 5) % 6);
      const lean = (i % 9 === 4) ? 3 : 0;
      poly(g, [V(u, h0), V(u + w, h0), V(u + w + lean, h0 + hh), V(u + lean, h0 + hh)], cols[i % cols.length]);
      line(g, V(u + 1, h0 + hh - 4), V(u + w - 1, h0 + hh - 4), 'rgba(255,255,255,0.35)', Math.max(0.5, 0.8 * V(0, 0).s));
      u += w + 0.6;
      i += 1;
    }
    vRect(g, V, -27, h0 - 2, 27, h0, '#8a5e3a');
  }
  // 開いた本が浮かぶ
  const bp = G(cx, y1 + 16, 70 + 4 * Math.sin(time * 1.3));
  airGlow(g, bp, 30, '255,220,160', 0.3);
  const s = bp.s;
  g.fillStyle = '#fff6e8';
  g.beginPath(); g.moveTo(bp.x, bp.y + 2 * s); g.quadraticCurveTo(bp.x - 8 * s, bp.y - 4 * s, bp.x - 16 * s, bp.y - 1 * s); g.lineTo(bp.x - 16 * s, bp.y + 9 * s); g.quadraticCurveTo(bp.x - 8 * s, bp.y + 6 * s, bp.x, bp.y + 12 * s); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(bp.x, bp.y + 2 * s); g.quadraticCurveTo(bp.x + 8 * s, bp.y - 4 * s, bp.x + 16 * s, bp.y - 1 * s); g.lineTo(bp.x + 16 * s, bp.y + 9 * s); g.quadraticCurveTo(bp.x + 8 * s, bp.y + 6 * s, bp.x, bp.y + 12 * s); g.closePath(); g.fill();
  heart(g, { x: bp.x + 8 * s, y: bp.y + 4 * s, s }, 2.6, '#ff7ab8');
}

/** 燭台（面影の間の奥の壁ぞい）：背の高い台に、桃色の炎が 3 つ */
function drawCandelabra(g, G, s, T, time) {
  const cx = s.x * T + T / 2, cy = s.y * T + T / 2;
  footShadow(g, G, cx, cy + 4, 20, 10);
  cyl(g, G, cx, cy, 14, 10, 0, 8, ['#c9963a', '#7a5a20'], '#e8c060');
  cyl(g, G, cx, cy, 3, 3, 8, 96, ['#c9963a', '#7a5a20'], null);
  const arm = G(cx, cy, 96);
  for (const u of [-18, 0, 18]) {
    const p = G(cx + u, cy, u ? 92 : 104);
    line(g, arm, p, '#c9963a', Math.max(1, 2.2 * p.s));
    const fl = G(cx + u, cy, (u ? 92 : 104) + 12);
    airGlow(g, fl, 34, '255,120,190', 0.45 + 0.08 * Math.sin(time * 2.3 + u));
    g.fillStyle = '#fff0f6';
    g.beginPath(); g.ellipse(fl.x, fl.y, 2.6 * fl.s, (6 + Math.sin(time * 4 + u)) * fl.s, 0, 0, TAU); g.fill();
  }
}

// ---------------- 仲間の持ち場・空いた場所・エロ味方の家具 ----------------

/**
 * 仲間の持ち場（いる子）／空いた場所（いなくなった子：色が抜け、うっすら埃。持ち主の物が残る）
 *   僧侶ちゃん：祈りの台（ろうそく・白いヘッドドレス）・魔法使いちゃん：書見台（開いた魔導書・魔女の帽子）・武闘家ちゃん：稽古の杭（縄を巻いた巻き藁・金の髪飾り）
 *   穢れ（kegare）が濃いほど、持ち場に桃色のリボンとハートが増える（拠点の浸食が、仲間にも染みている）
 */
function drawStation(g, G0, s, T, time) {
  const cx = s.x * T + T / 2, cy = s.y * T + T / 2;
  const G = scaled(G0, cx, cy, 1.3);
  const lost = Boolean(s.lost);
  const k = lost ? 0.75 : 0;
  const F = (c) => fade(c, k);
  footShadow(g, G, cx, cy + 4, 24, 12);
  if (lost) groundGlow(g, G(cx, cy, 0), 50, '201,166,255', 0.14 + 0.04 * wob(time, cx, 0.8));
  if (s.id === 'priest') {
    boxRim(g, G, cx - 16, cy - 2, cx + 16, cy + 12, 0, 10, F('#e8e0d0'), F('#c8bca8'), F('#a89a86'), F(GOLD));   // ひざまずく台
    box(g, G, cx - 4, cy - 10, cx + 4, cy - 2, 10, 46, F('#f4eee2'), F('#d8cfbe'), F('#b8ad9a'));                // 書見の柱
    poly(g, [G(cx - 14, cy - 12, 46), G(cx + 14, cy - 12, 46), G(cx + 14, cy - 2, 54), G(cx - 14, cy - 2, 54)], F('#f8f2e6'), F(GOLD), Math.max(1, G(cx, cy, 0).s));
    const cr = vp(G, cx, cy - 2);
    line(g, cr(0, 56), cr(0, 74), F(GOLD), Math.max(1.5, 2.6 * cr(0, 0).s));
    line(g, cr(-6, 68), cr(6, 68), F(GOLD), Math.max(1.5, 2.6 * cr(0, 0).s));
    for (const u of [-12, 12]) {   // ろうそく（いる子だけ灯る）
      cyl(g, G, cx + u, cy + 6, 2.4, 2.4, 10, 22, [F('#fff6e8'), F('#d8cfbe')], F('#ffffff'), 8);
      if (!lost) { const fl = G(cx + u, cy + 6, 27); airGlow(g, fl, 18, '255,210,150', 0.45); g.fillStyle = '#fff0c0'; g.beginPath(); g.ellipse(fl.x, fl.y, 1.8 * fl.s, (4 + Math.sin(time * 5 + u)) * fl.s, 0, 0, TAU); g.fill(); }
    }
    if (lost) {   // 残されたヘッドドレス
      const hp = G(cx, cy + 4, 12);
      g.fillStyle = '#e8e4ee';
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(hp.x + i * 4 * hp.s, hp.y, 3 * hp.s, Math.PI, 0); g.fill(); }
    }
  } else if (s.id === 'mage') {
    box(g, G, cx - 4, cy - 4, cx + 4, cy + 4, 0, 44, F('#5a3a7a'), F('#3e2a5a'), F('#2e1e44'));
    poly(g, [G(cx - 16, cy - 10, 44), G(cx + 16, cy - 10, 44), G(cx + 16, cy + 6, 36), G(cx - 16, cy + 6, 36)], F('#6a4a8a'), F('#c9a6ff'), Math.max(1, G(cx, cy, 0).s));
    if (!lost) {   // 開いた魔導書と、浮かぶ術式の輪
      const bp = G(cx, cy - 2, 42);
      g.fillStyle = '#f6eeff';
      g.beginPath(); g.ellipse(bp.x - 6 * bp.s, bp.y, 7 * bp.s, 3.6 * bp.s, -0.15, 0, TAU); g.ellipse(bp.x + 6 * bp.s, bp.y, 7 * bp.s, 3.6 * bp.s, 0.15, 0, TAU); g.fill();
      const R = ring(G, cx, cy - 2, 14, 62 + 2 * Math.sin(time * 1.4), 24, time * 0.6);
      g.save(); g.globalCompositeOperation = 'lighter';
      polyline(g, R, 'rgba(201,166,255,0.7)', Math.max(1, 1.2 * R[0].s), true);
      for (let i = 0; i < 24; i += 6) label(g, R[i], '✦', 7, '#e8d8ff', 'rgba(0,0,0,0)');
      g.restore();
    } else {   // 閉じた本の上に、魔女の帽子
      box(g, G, cx - 10, cy - 6, cx + 10, cy + 4, 40, 45, F('#3a3a6a'), F('#2e2e5a'), F('#22224a'));
      const hp = G(cx, cy, 46);
      g.fillStyle = '#2a2430';
      g.beginPath(); g.ellipse(hp.x, hp.y, 16 * hp.s, 4 * hp.s, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(hp.x - 7 * hp.s, hp.y); g.quadraticCurveTo(hp.x - 2 * hp.s, hp.y - 18 * hp.s, hp.x + 9 * hp.s, hp.y - 20 * hp.s); g.quadraticCurveTo(hp.x + 3 * hp.s, hp.y - 10 * hp.s, hp.x + 7 * hp.s, hp.y); g.closePath(); g.fill();
      g.fillStyle = '#d83a4a'; g.beginPath(); g.arc(hp.x, hp.y - 2 * hp.s, 1.8 * hp.s, 0, TAU); g.fill();
    }
  } else {
    box(g, G, cx - 14, cy - 8, cx + 14, cy + 8, 0, 6, F(WOOD.top), F(WOOD.front), F(WOOD.side));
    cyl(g, G, cx, cy, 6, 5, 6, 78, [F('#9a6a42'), F('#5e3c22')], F('#c08a58'), 10);
    for (const h of [40, 50, 60]) { const R = ring(G, cx, cy, 6.5, h, 12); polyline(g, R.filter((_, i) => i < 7), F('#d8c098'), Math.max(1, 2 * R[0].s)); }
    if (!lost) {   // 掛けたグローブ
      const gp = G(cx + 10, cy + 4, 66);
      g.fillStyle = '#e88a4a';
      g.beginPath(); g.ellipse(gp.x, gp.y, 5 * gp.s, 6 * gp.s, 0.3, 0, TAU); g.fill();
      line(g, G(cx + 5, cy + 4, 74), gp, '#6a4a30', Math.max(1, gp.s));
    } else {   // 落ちた金の髪飾り
      const p = G(cx + 12, cy + 10, 1);
      g.fillStyle = '#e8c36a';
      g.beginPath(); g.moveTo(p.x - 8 * p.s, p.y); g.lineTo(p.x + 8 * p.s, p.y); g.lineTo(p.x + 6 * p.s, p.y - 5 * p.s); g.lineTo(p.x + 2 * p.s, p.y - 3 * p.s); g.lineTo(p.x, p.y - 7 * p.s); g.lineTo(p.x - 2 * p.s, p.y - 3 * p.s); g.lineTo(p.x - 6 * p.s, p.y - 5 * p.s); g.closePath(); g.fill();
    }
  }
  // 穢れの印（いる子）：リボンとハート
  const kg = lost ? 0 : (s.kegare ?? 0);
  if (kg >= 30) {
    const rp = G(cx, cy + 6, s.id === 'monk' ? 46 : 40);
    g.fillStyle = '#ff6fae';
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(rp.x, rp.y); g.lineTo(rp.x + sx * 8 * rp.s, rp.y - 4 * rp.s); g.lineTo(rp.x + sx * 8 * rp.s, rp.y + 4 * rp.s); g.closePath(); g.fill(); }
    line(g, rp, G(cx + 3, cy + 6, (s.id === 'monk' ? 46 : 40) - 12), '#ff6fae', Math.max(1, 1.6 * rp.s));
  }
  if (kg >= 60) risingHearts(g, G, cx, cy, 30, 3, time, { spread: 10, rise: 36, size: 2.4, speed: 0.22, alpha: 0.55 });
  if (lost) {   // 色の抜けた、小さなハート
    const p = G(cx, cy, 86 + 3 * Math.sin(time));
    g.globalAlpha = 0.35 + 0.2 * Math.sin(time * 0.9);
    heart(g, p, 5, '#c9a6ff');
    g.globalAlpha = 1;
  }
}

/**
 * エロ味方の家具（いなくなった仲間の東屋の入口の前に、勝手に置かれる）。調べると、その子と話す
 *   メイドちゃん：お茶の席（フリルのクロス・ポット・カップふたつ・ケーキスタンド・湯気）
 *   ギャルちゃん：鏡台（ハートの鏡を電球が囲む・化粧品・きらきら）
 *   チャイナさん：施術台（黒い台に紫の縁・たたんだタオル・香炉の煙）
 */
function drawAllyNook(g, G0, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  const G = scaled(G0, cx, cy, 1.2);
  footShadow(g, G, cx, cy + 4, 30, 14);
  if (f.id === 'maidAlly') {
    groundGlow(g, G(cx, cy + 4, 0), 60, '255,170,210', 0.18);
    cyl(g, G, cx, cy, 4, 4, 0, 30, ['#3a2a30', '#1c1418'], null, 8);
    // テーブルクロス（すそがフリル）
    cyl(g, G, cx, cy, 24, 22, 20, 32, ['#ffffff', '#e8d8e0'], '#fff8fb', 20);
    const fr = [];
    for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; const r = 24 + (i % 2) * 1.5; fr.push(G(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 19 + (i % 2) * 2)); }
    polyline(g, fr, '#ff9fc8', Math.max(1, 1.6 * fr[0].s));
    // ポット・カップ・ケーキスタンド
    const pp = G(cx - 9, cy - 4, 32);
    g.fillStyle = '#fff6fb'; g.strokeStyle = '#ff9fc8'; g.lineWidth = Math.max(0.8, pp.s);
    g.beginPath(); g.ellipse(pp.x, pp.y - 6 * pp.s, 7 * pp.s, 6.5 * pp.s, 0, 0, TAU); g.fill(); g.stroke();
    line(g, G(cx - 3, cy - 4, 40), G(cx + 1, cy - 4, 44), '#fff6fb', Math.max(1, 2 * pp.s));
    heart(g, { x: pp.x, y: pp.y - 6 * pp.s, s: pp.s }, 2.4, '#ff6fae');
    for (const [u, v] of [[6, 8], [12, -2]]) { const cp = G(cx + u, cy + v, 32); g.fillStyle = '#fff6fb'; g.beginPath(); g.ellipse(cp.x, cp.y - 2 * cp.s, 3.6 * cp.s, 3 * cp.s, 0, 0, TAU); g.fill(); g.fillStyle = '#c98a5a'; g.beginPath(); g.ellipse(cp.x, cp.y - 3.6 * cp.s, 2.6 * cp.s, 1 * cp.s, 0, 0, TAU); g.fill(); }
    const st = G(cx + 2, cy - 10, 32);
    line(g, st, G(cx + 2, cy - 10, 60), '#e8c060', Math.max(1, 1.4 * st.s));
    for (const [h, r] of [[38, 9], [48, 7], [58, 5]]) { const p = G(cx + 2, cy - 10, h); g.fillStyle = '#fff6fb'; g.beginPath(); g.ellipse(p.x, p.y, r * p.s, r * 0.35 * p.s, 0, 0, TAU); g.fill(); g.fillStyle = ['#ffb0d0', '#fff0a0', '#ff8ab8'][r % 3]; g.beginPath(); g.arc(p.x, p.y - 2 * p.s, 2.2 * p.s, 0, TAU); g.fill(); }
    for (let i = 0; i < 3; i++) {   // 湯気
      const u = (time * 0.3 + i / 3) % 1;
      const p = G(cx - 9 + Math.sin(u * 6 + i) * 3, cy - 4, 46 + u * 26);
      g.fillStyle = `rgba(255,240,250,${((1 - u) * 0.4).toFixed(2)})`;
      g.beginPath(); g.arc(p.x, p.y, (2 + u * 3) * p.s, 0, TAU); g.fill();
    }
  } else if (f.id === 'gyaruAlly') {
    groundGlow(g, G(cx, cy + 4, 0), 64, '255,200,120', 0.2);
    boxRim(g, G, cx - 22, cy - 10, cx + 22, cy + 8, 0, 34, '#ffe6f0', '#f4b8d0', '#d890b0', GOLD);
    const V = vp(G, cx, cy + 8);
    for (const u of [-11, 11]) { vRect(g, V, u - 8, 6, u + 8, 28, '#ffd0e4', '#d890b0', Math.max(0.8, V(0, 0).s)); const kp = V(u, 17); g.fillStyle = GOLD; g.beginPath(); g.arc(kp.x, kp.y, 1.6 * kp.s, 0, TAU); g.fill(); }
    // ハートの鏡と、まわりの電球
    const Vm = vp(G, cx, cy - 8);
    const mc = Vm(0, 62);
    const s = mc.s;
    g.fillStyle = GOLD; heartPath(g, mc.x, mc.y, 25 * s); g.fill();
    const mg = g.createLinearGradient(mc.x - 20 * s, mc.y - 20 * s, mc.x + 20 * s, mc.y + 20 * s);
    mg.addColorStop(0, '#fff4fb'); mg.addColorStop(0.5, '#c8b0d8'); mg.addColorStop(1, '#ffd6ec');
    g.fillStyle = mg; heartPath(g, mc.x, mc.y, 21 * s); g.fill();
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 1.15 + (i / 8) * Math.PI * 1.7;
      const bp = { x: mc.x + Math.cos(a) * 27 * s, y: mc.y + Math.sin(a) * 24 * s - 2 * s };
      airGlow(g, { ...bp, s }, 9, '255,230,170', 0.4 + 0.1 * Math.sin(time * 1.5 + i));
      g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(bp.x, bp.y, 2.2 * s, 0, TAU); g.fill();
    }
    // 化粧品
    for (const [u, col, hgt] of [[-14, '#ff6fae', 10], [-6, '#c9a6ff', 7], [14, '#ffd36b', 8]]) cyl(g, G, cx + u, cy, 2.6, 2.6, 34, 34 + hgt, [col, mix(col, '#000000', 0.3)], '#ffffff', 8);
    star(g, G(cx + 20 + 3 * Math.sin(time), cy - 6, 80), 3.5, '#ffffff');
  } else {
    groundGlow(g, G(cx, cy + 4, 0), 60, '180,150,255', 0.18);
    // 施術台（足・台・クッション）
    for (const [u, v] of [[-22, -10], [22, -10], [-22, 10], [22, 10]]) box(g, G, cx + u - 2, cy + v - 2, cx + u + 2, cy + v + 2, 0, 20, '#2a2238', '#1c1626', '#14101c');
    boxRim(g, G, cx - 26, cy - 13, cx + 26, cy + 13, 20, 30, '#2a2440', '#1c1a2a', '#12101c', '#b69cff');
    boxRim(g, G, cx - 24, cy - 11, cx + 24, cy + 11, 30, 34, '#3a3456', '#2a2440', '#1c1a2a', null);
    // たたんだタオル・香炉の煙
    boxRim(g, G, cx + 6, cy - 8, cx + 20, cy + 6, 34, 40, '#fff8fb', '#e8dce8', '#c8bcc8', '#ff9fd0');
    const ip = G(cx - 14, cy - 2, 34);
    cyl(g, G, cx - 14, cy - 2, 5, 4, 34, 40, ['#c9963a', '#7a5a20'], '#e8c060', 10);
    for (let i = 0; i < 4; i++) {
      const u = (time * 0.18 + i / 4) % 1;
      const p = G(cx - 14 + Math.sin(u * 7 + i * 2) * (4 + u * 8), cy - 2, 42 + u * 50);
      g.fillStyle = `rgba(200,180,255,${((1 - u) * 0.35).toFixed(2)})`;
      g.beginPath(); g.ellipse(p.x, p.y, (2.5 + u * 6) * p.s, (1.8 + u * 3) * p.s, 0, 0, TAU); g.fill();
    }
    label(g, G(cx, cy + 13, 26), '☯', 8, '#b69cff', 'rgba(0,0,0,0.3)');
    void ip;
  }
}

// ---------------- 祠・道しるべ・浸食の飾り ----------------

/** 雪辱の祠（祭壇の、すぐ奥）：低い石垣の上に、星の玉をのせた柱の列。金の鎖にハート。まん中に「雪辱」の額。うしろの夢の門が見えるように、低く */
function drawShrine(g, G, s, T, time) {
  const x0 = s.x * T + 6, x1 = (s.x + s.w) * T - 6;
  const y0 = s.y * T + 14, y1 = (s.y + 1) * T - 14;
  const cx = (x0 + x1) / 2, ym = (y0 + y1) / 2;
  boxRim(g, G, x0, y0, x1, y1, 0, 18, STONE.top, STONE.front, STONE.side, GOLD);
  const V = vp(G, cx, y1 + 0.4);
  for (let i = 0; i < 6; i++) {   // 石垣の面の、ハートの透かし彫り
    const u = -((x1 - x0) / 2) + ((x1 - x0) * (i + 0.5)) / 6;
    heart(g, V(u, 9), 4, 'rgba(120,106,172,0.55)');
  }
  const n = 7, H = 70;
  const px = Array.from({ length: n }, (_, i) => x0 + 12 + ((x1 - x0 - 24) * i) / (n - 1));
  for (let i = 0; i < n; i++) {
    if (i === 3) continue;   // まん中は、額
    cyl(g, G, px[i], ym, 7, 6, 18, 23, [STONE.light, STONE.side], STONE.top, 8);
    cyl(g, G, px[i], ym, 4.4, 3.8, 23, H - 5, [STONE.light, STONE.side], null, 8);
    cyl(g, G, px[i], ym, 4.6, 7, H - 5, H, [STONE.light, STONE.side], STONE.top, 8);
    const lp = G(px[i], ym, H + 8);
    airGlow(g, lp, 24, '255,196,226', 0.42 + 0.05 * Math.sin(time * 1.2 + i));
    g.fillStyle = '#fff2fa'; g.beginPath(); g.arc(lp.x, lp.y, 6 * lp.s, 0, TAU); g.fill();
    heart(g, lp, 3.2, '#ff8cc0');
  }
  // 鎖とハート
  for (let i = 0; i < n - 1; i++) {
    const a = i === 3 ? cx + 24 : px[i], b = i === 2 ? cx - 24 : px[i + 1];
    const pts = Array.from({ length: 9 }, (_, k) => G(a + ((b - a) * k) / 8, ym + 4, H - 8 - Math.sin((k / 8) * Math.PI) * 13));
    polyline(g, pts, GOLD, Math.max(1, 1.8 * pts[0].s));
    const m = pts[4];
    heart(g, { x: m.x + Math.sin(time * 1.1 + i) * m.s, y: m.y + 6 * m.s, s: m.s }, 4.4, i % 2 ? '#ff9fd0' : '#fff0f8');
  }
  // 額：アーチのついた石の板
  box(g, G, cx - 25, ym - 5, cx + 25, ym + 5, 18, 66, STONE.top, STONE.front, STONE.side);
  const W = vp(G, cx, ym + 5.4), arc = [W(-25, 66)];
  for (let k = 1; k < 12; k++) { const an = Math.PI - (k / 12) * Math.PI; arc.push(W(Math.cos(an) * 25, 66 + Math.sin(an) * 20)); }
  arc.push(W(25, 66));
  poly(g, arc, STONE.top);
  polyline(g, arc, GOLD, Math.max(1.2, 2.2 * arc[0].s));
  vRect(g, W, -20, 30, 20, 60, '#3a3878', GOLD, Math.max(1, 1.6 * arc[0].s));
  label(g, W(0, 45), '雪辱', 14, '#ffe9a8', 'rgba(20,14,60,0.6)');
  heart(g, W(0, 75), 5.4, '#ff8cc0');
}

/** 道しるべ：はじめの場所のとなり。4 枚の板（↑夢の門・←雪辱の祠・→仲間の東屋・↙面影の間） */
function drawSignpost(g, G, s, T, time) {
  const cx = s.x * T + T / 2, cy = s.y * T + T / 2;
  footShadow(g, G, cx, cy + 2, 18, 10);
  box(g, G, cx - 3, cy - 3, cx + 3, cy + 3, 0, 108, WOOD.top, WOOD.front, WOOD.side);
  const V = vp(G, cx, cy + 4);
  const boards = [
    [98, 1, '↑ 夢の門', 0], [80, -1, '← 雪辱の祠', 1], [62, 1, '仲間の東屋 →', 2], [44, -1, '↙ 面影の間', 3]
  ];
  for (const [h, dir, text, i] of boards) {
    const u0 = dir > 0 ? -10 : -40, u1 = dir > 0 ? 40 : 10;
    const tip = dir > 0 ? u1 + 7 : u0 - 7;
    const q = dir > 0 ? [V(u0, h + 7), V(u1, h + 7), V(tip, h), V(u1, h - 7), V(u0, h - 7)] : [V(u1, h + 7), V(u0, h + 7), V(tip, h), V(u0, h - 7), V(u1, h - 7)];
    poly(g, q, ['#fdfaff', '#f3eefc', '#fdfaff', '#f3eefc'][i], '#d8b25c', Math.max(0.8, 1.4 * V(0, 0).s));
    label(g, V((u0 + u1) / 2, h), text, 8.5, '#4a3f7c', 'rgba(255,255,255,0.4)');
  }
  heart(g, V(0, 114 + 2 * Math.sin(time)), 4, '#ff9fd0');
}

/** 天蓋の休憩所（浸食 2〜）：四本柱に桃色の薄布。ハートのクッションを並べた寝台。彼女たちの場所 */
function drawCanopy(g, G, s, T, time) {
  const x0 = s.x * T + 8, x1 = (s.x + s.w) * T - 8;
  const y0 = s.y * T + 8, y1 = (s.y + s.h) * T - 8;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  groundGlow(g, G(cx, cy, 0), 150, '255,110,180', 0.2 + 0.04 * Math.sin(time * 0.8));
  footShadow(g, G, cx, cy + 6, (x1 - x0) * 0.55, (y1 - y0) * 0.5, 0.3);
  const H = 128;
  // 奥の柱
  for (const px of [x0, x1]) cyl(g, G, px, y0, 3, 3, 0, H, ['#e8c060', '#9a7a30'], null, 8);
  // 寝台（白いシーツと、桃色の掛け布・ハートのクッション）
  boxRim(g, G, x0 + 10, y0 + 10, x1 - 10, y1 - 6, 0, 22, '#ffe8f2', '#e8a8c8', '#c888a8', GOLD);
  boxRim(g, G, x0 + 12, y0 + 12, x1 - 12, y1 - 8, 22, 30, '#ffffff', '#f4e0ea', '#e0c8d6', null);
  poly(g, [G(cx - 4, y0 + 12, 31), G(x1 - 12, y0 + 12, 31), G(x1 - 12, y1 - 8, 31), G(cx - 4, y1 - 8, 31)], '#ff9fc8');
  for (const [u, col] of [[-36, '#ff6fae'], [-16, '#ffd6ec'], [4, '#ff8ab8']]) { const p = G(cx + u, y0 + 22, 40); heart(g, p, 9, col); }
  // 手前の柱と、薄布（ゆっくり揺れる）
  for (const px of [x0, x1]) cyl(g, G, px, y1, 3, 3, 0, H, ['#e8c060', '#9a7a30'], null, 8);
  poly(g, [G(x0, y0, H), G(x1, y0, H), G(x1, y1, H), G(x0, y1, H)], 'rgba(255,170,215,0.35)');
  for (const [px, sx] of [[x0, 1], [x1, -1]]) {
    const sway = Math.sin(time * 0.9 + px) * 6;
    poly(g, [G(px, y1, H), G(px + sx * 34, y1, H), G(px + sx * (20 + sway), y1, 20), G(px, y1, 10)], 'rgba(255,150,205,0.42)');
  }
  const top = [G(x0, y1, H), G(x1, y1, H)];
  line(g, top[0], top[1], GOLD, Math.max(1.5, 3 * top[0].s));
  for (let i = 0; i <= 6; i++) { const p = G(x0 + ((x1 - x0) * i) / 6, y1, H - 6 - Math.sin((i / 6) * Math.PI) * 10); heart(g, p, 4, i % 2 ? '#ff6fae' : '#ffe0ee'); }
  risingHearts(g, G, cx, cy, 40, 5, time, { spread: 40, rise: 80, size: 3, speed: 0.18, alpha: 0.5 });
}

/** ハートのアーチ（浸食 3〜）：帰り道の上に。ふたつの柱を、ハートを連ねた弓がつなぐ */
function drawHeartArch(g, G, s, T, time) {
  const cy = s.y * T + T / 2;
  const xa = s.x * T + T / 2, xb = (s.x + s.w - 1) * T + T / 2;
  const cx = (xa + xb) / 2;
  for (const px of [xa, xb]) { footShadow(g, G, px, cy + 3, 14, 8); cyl(g, G, px, cy, 5, 4, 0, 96, ['#ffd0e6', '#c87aa0'], '#fff0f8', 10); }
  const half = (xb - xa) / 2;
  const pts = [];
  for (let i = 0; i <= 14; i++) { const a = Math.PI - (i / 14) * Math.PI; pts.push(G(cx + Math.cos(a) * half, cy, 96 + Math.sin(a) * 40)); }
  polyline(g, pts, '#ff9fd0', Math.max(1.5, 3 * pts[0].s));
  pts.forEach((p, i) => { if (i % 2 === 0) heart(g, { x: p.x, y: p.y + Math.sin(time * 1.2 + i) * 1.2 * p.s, s: p.s }, 5.5, i % 4 ? '#ff6fae' : '#ffe0ee'); });
  const c = G(cx, cy, 150);
  airGlow(g, c, 40, '255,110,180', 0.3);
  heart(g, c, 11, '#ff4fa3');
}

// ---------------- デバッグの一角 ----------------
function drawDebugSign(g, G, f, T) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  footShadow(g, G, cx, cy + 2, 18, 10);
  box(g, G, cx - 3, cy - 3, cx + 3, cy + 3, 0, 56, WOOD.top, WOOD.front, WOOD.side);
  const V = vp(G, cx, cy + 4);
  vRect(g, V, -22, 50, 22, 74, '#c9a46a', '#6a4a20', Math.max(1, V(0, 0).s));
  label(g, V(0, 62), 'DEBUG', 10, '#3a2a10', 'rgba(255,255,255,0.2)');
}
function drawDebugArmory(g, G, f, T) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  footShadow(g, G, cx, cy + 4, 28, 12);
  box(g, G, cx - 24, cy - 10, cx + 24, cy + 6, 0, 70, WOOD.top, '#5a4430', WOOD.side);
  const V = vp(G, cx, cy + 6);
  line(g, V(-12, 14), V(-12, 58), '#fff0b2', Math.max(1, 2.4 * V(0, 0).s));
  line(g, V(-18, 24), V(-6, 24), '#fff0b2', Math.max(1, 2 * V(0, 0).s));
  poly(g, [V(2, 58), V(18, 58), V(18, 40), V(10, 30), V(2, 40)], '#9fe3ff', '#dff6ff', Math.max(1, V(0, 0).s));
  vRect(g, V, -20, 72, 20, 84, '#c9a46a', '#6a4a20', Math.max(1, V(0, 0).s));
  label(g, V(0, 78), 'DEBUG', 8, '#3a2a10', 'rgba(255,255,255,0.2)');
}
function drawDebuffWipe(g, G, f, T, time) {
  const cx = f.x * T + T / 2, cy = f.y * T + T / 2;
  footShadow(g, G, cx, cy + 4, 28, 12);
  cyl(g, G, cx, cy, 24, 22, 0, 16, [STONE.front, STONE.dark], '#7ac8e8', 20);
  for (let i = 0; i < 3; i++) {
    const k = (time * 0.6 + i / 3) % 1;
    const p = G(cx - 8 + i * 8, cy, 18 + k * 30);
    g.fillStyle = `rgba(220,246,255,${(1 - k).toFixed(2)})`;
    g.beginPath(); g.arc(p.x, p.y, 2.6 * p.s, 0, TAU); g.fill();
  }
}

/** その点を中心に、k 倍の大きさで描く G */
function scaled(G, cx, cy, k) {
  const S = (x, y, h = 0) => G(cx + (x - cx) * k, cy + (y - cy) * k, h * k);
  S.camX0 = G.camX0;
  return S;
}

// ---------------- 色の小道具 ----------------
function hexRgb(hex) {
  const h = String(hex).replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}
function mix(a, b, k) {
  const pa = hexRgb(a).split(',').map(Number), pb = hexRgb(b).split(',').map(Number);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * k));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** 立体で描く置き物（この kind は、basePropsView の平たい絵を使わない） */
const FIXTURES = {
  door: drawGate, weaponRack: drawWeaponRack, supplyBox: drawSupplyBox, mirror: drawMirror, board: drawBoard,
  upgradeAltar: drawUpgradeAltar, webAltar: drawWebAltar, trainPillar: drawTrainPillar, musicBox: drawMusicBox, exitPath: drawExitPath,
  levelPotion: drawLevelPotion, memoryCrystal: drawMemoryCrystal, techBasin: drawTechBasin, bookshelf: drawBookshelf, memento: (g, G, f, T, time) => drawStation(g, G, { ...f, lost: true }, T, time),
  allyNook: drawAllyNook, debugSign: drawDebugSign, debugArmory: drawDebugArmory, debuffWipe: drawDebuffWipe
};
export const FIXTURE_KINDS = new Set(Object.keys(FIXTURES));
/** 置き物の立体の絵 */
export function drawFixture(g, G, f, T, time) {
  FIXTURES[f.kind]?.(g, G, f, T, time);
}
/** 拠点の飾り（structures のうち、ここで描くもの） */
const STRUCTS = { shrine: drawShrine, signpost: drawSignpost, station: drawStation, candelabra: drawCandelabra, canopy: drawCanopy, heartArch: drawHeartArch };
export function drawExtraStructure(g, G, s, T, time) {
  const fn = STRUCTS[s.kind];
  if (!fn) return false;
  fn(g, G, s, T, time);
  return true;
}
