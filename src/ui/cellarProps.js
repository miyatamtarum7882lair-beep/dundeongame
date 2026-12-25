// File: src/ui/cellarProps.js
// 地下の置き物（2026-12-25 に dungeonView.js から分けた）：酒蔵の樽と、鉄格子の GPU 版。
//   地下では、樽・格子が 1 画面に 10〜20 マス並ぶ。1 つずつ 2D で描く（ぼかしの色を 6〜12 回作る）代わりに、1 枚の絵に焼いて、GPU の面 1 つで貼る。
//   GPU が使えないときの 2D は、樽が下の drawCellarBarrels、格子が dungeon3d.js の drawBarsPersp。見た目を直すときは、格子は両方を直す
import { glQuad, glUnder } from './glScene.js';
import { gpuCache } from './gpuReset.js';
import { tileHash } from './mapRealism.js';

const cache = gpuCache(new Map());
function art(key, w, h, paint) {
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  paint(c.getContext('2d'));
  cache.set(key, c);
  return c;
}

const RUST = 3;   // 錆の出方の種類
/** 鉄格子 1 マスの正面の絵（幅 T・高さ hb + 8。k 倍の細かさ）。dungeon3d.drawBarsPersp と同じ形 */
function barsArt(T, hb, v, k) {
  const H = hb + 8;
  return art(`bars:${T}:${Math.round(hb)}:${v}:${k}`, T * k, H * k, (g) => {
    g.scale(k, k);
    const Y = (h) => H - h;   // 高さ → 絵の y
    for (let i = 0; i < 6; i++) {
      const x = 4 + i * ((T - 8) / 5) - 3;
      const gr = g.createLinearGradient(x, 0, x + 6, 0);
      gr.addColorStop(0, '#2c2638');
      gr.addColorStop(0.3, '#b4aad0');
      gr.addColorStop(0.55, '#6c6286');
      gr.addColorStop(1, '#1a1622');
      g.fillStyle = gr;
      g.fillRect(x, Y(hb), 6, hb);
      const y0 = Y(hb) + hb * (0.35 + 0.4 * tileHash(v * 7 + i, v * 5 + 1, 1501));   // 錆の筋：下ほど濃い
      const rg = g.createLinearGradient(0, y0, 0, H);
      rg.addColorStop(0, 'rgba(150,70,50,0)');
      rg.addColorStop(1, 'rgba(150,70,50,0.55)');
      g.fillStyle = rg;
      g.fillRect(x + 1.5, y0, 3, H - y0);
      g.fillStyle = '#16121c';   // 根もとの台座
      g.fillRect(x - 1.8, H - 4, 9.6, 4);
    }
    for (const [h, w] of [[hb, 8], [hb * 0.52, 6], [16, 7]]) {   // 横木
      g.fillStyle = '#211c29';
      g.fillRect(0, Y(h) - w, T, w);
      g.fillStyle = '#7a7092';
      g.fillRect(0, Y(h) - w, T, 1.2);
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(0, Y(h), T, 1.5);
      g.fillStyle = '#a79cc0';   // 鋲
      for (let i = 0; i < 6; i++) g.fillRect(4 + i * ((T - 8) / 5) - 1.2, Y(h - w / 2) - 1.2, 2.4, 2.4);
    }
  });
}

/** 鉄格子 1 マス（dungeon3d.drawBarsPersp の GPU 版）。P：格子の根もとの床の高さが 0 の遠近。ためられたら true */
export function drawBarsGL(map, x, y, T, P, cam, { dim = false, alpha = 1, h = null } = {}) {
  if (!glUnder()) return false;
  const x0 = x * T - cam.x, x1 = x0 + T;
  const yb = y * T - cam.y + T * 0.72;
  const hb = h ?? T * 3.05;
  const a = P.ground(x0, yb, 0), b = P.ground(x1, yb, 0);
  glQuad(null, a, b, P.ground(x1 + 6, yb - T * 0.55, 0), P.ground(x0 + 6, yb - T * 0.55, 0), 0, 0, 0, 0, [8 / 255, 2 / 255, 14 / 255, 0.22 * alpha]);   // 床に落ちる影
  const img = barsArt(T, hb, Math.floor(tileHash(x, y, 1502) * RUST), a.s > 1 ? 3 : 1.5);
  const c = P.ground(x0, yb, hb + 8), d = P.ground(x1, yb, hb + 8);
  glQuad(img, c, d, b, a, 0, 0, img.width, img.height, [1, 1, 1, alpha]);
  if (dim) glQuad(null, c, d, b, a, 0, 0, 0, 0, [0, 0, 0, 0.5 * alpha]);
  return true;
}

const rect = (x, y, w, h, c) => glQuad(null, { x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }, 0, 0, 0, 0, c);
/** 地下の吊り灯 1 つ（dungeonView.underLampsRow の GPU 版）。a・b・c：腕金の根もと・先・灯の点（画面。c.s が大きさ）・col：光の色「r,g,b」 */
export function hangLampGL(a, b, c, flick, col, alpha = 1) {
  const s = c.s, w = Math.max(1, 2 * s) / 2;
  const iron = [0x2a / 255, 0x1e / 255, 0x18 / 255, alpha], cap = [0x3a / 255, 0x2a / 255, 0x20 / 255, alpha];
  glQuad(null, { x: a.x - w, y: a.y - w }, { x: a.x + w, y: a.y - w }, { x: b.x + w, y: b.y + w }, { x: b.x - w, y: b.y + w }, 0, 0, 0, 0, iron);
  glQuad(null, { x: b.x - w, y: b.y - w }, { x: b.x + w, y: b.y - w }, { x: c.x + w, y: c.y - 6 * s }, { x: c.x - w, y: c.y - 6 * s }, 0, 0, 0, 0, iron);
  const glow = art(`lampGlow:${col}`, 64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const fire = art(`lampFire:${col}`, 32, 46, (g) => { g.fillStyle = `rgb(${col})`; g.beginPath(); g.ellipse(16, 23, 16, 23, 0, 0, Math.PI * 2); g.fill(); });
  const pic = (img, rx, ry, k) => glQuad(img, { x: c.x - rx, y: c.y - ry }, { x: c.x + rx, y: c.y - ry }, { x: c.x + rx, y: c.y + ry }, { x: c.x - rx, y: c.y + ry }, 0, 0, img.width, img.height, [1, 1, 1, k * flick * alpha]);
  pic(glow, 18 * s, 18 * s, 0.55);
  rect(c.x - 4 * s, c.y - 7 * s, 8 * s, 2 * s, cap);
  pic(fire, 3.2 * s, 4.6 * s, 0.9);
  rect(c.x - 4 * s, c.y + 4 * s, 8 * s, 2 * s, cap);
}

/** 樽 1 マス（下の drawCellarBarrels を 1 枚に焼いて、カメラの向きの板に貼る）。ためられたら true */
export function drawCellarBarrelsGL(P, x0, y0, T, seed, { dim = false, alpha = 1 } = {}) {
  if (!glUnder()) return false;
  const cx = x0 + T / 2, cy = y0 + T * 0.55;
  const m = T * 0.16, H = T * 0.95 + m, hw = T * 0.46;   // 板：上下に m のゆとり・左右 hw
  const b = P.ground(cx, cy, 0);
  if (b.z <= 1) return true;
  const k = b.s > 1.3 ? 3 : 1.5;
  const { a: up, b: deep } = P;   // カメラの向き：高さ 1・奥行き 1 が、画面で何倍か（ui/perspective.js の ground）
  const heart = seed % 3 === 0;
  const img = art(`barrel:${T}:${heart ? 1 : 0}:${k}:${up.toFixed(3)}`, hw * 2 * k, (H + m) * up * k, (g) => {
    drawCellarBarrels(g, { ground: (wx, wy, h) => ({ x: (wx - T / 2 + hw) * k, y: ((H - h) * up + (wy - T * 0.55) * deep) * k, s: k, z: 99 }) }, 0, 0, T, false, heart ? 0 : 1);
  });
  const c = dim ? 0.55 : 1;
  glQuad(img, P.ground(cx - hw, cy, H), P.ground(cx + hw, cy, H), P.ground(cx + hw, cy, -m), P.ground(cx - hw, cy, -m), 0, 0, img.width, img.height, [c, c, c, alpha]);
  return true;
}

/**
 * 酒蔵の樽（2026-12-18 ステージ 3）：マスに、立てた大樽 1 つと、その上に寝かせた小樽。木の板（樽板）の筋・鉄のたが・ふたの木目。
 *   P は地下の床の高さにずらしたもの。左から右へ、丸みの陰影
 */
export function drawCellarBarrels(g, P, x0, y0, T, dim, seed) {
  const G = (wx, wy, h) => P.ground(x0 + wx, y0 + wy, h);
  const cx = T / 2, cy = T * 0.55;
  const H = T * 0.95, r = T * 0.36;
  const b = G(cx, cy, 0), t = G(cx, cy, H);
  if (b.z != null && b.z <= 1) return;
  const side = (p, k) => ({ x: p.x + r * k * p.s, y: p.y });
  const bulge = (k) => { const m = G(cx, cy, H / 2); return { x: m.x + r * 1.16 * k * m.s, y: m.y }; };
  // 胴（丸みの陰影）
  const gr = g.createLinearGradient(b.x - r * b.s, 0, b.x + r * b.s, 0);
  const wood = ['#5a3418', '#8a5428', '#a86a36', '#7a4822', '#3e220e'];
  wood.forEach((c, k) => gr.addColorStop(k / (wood.length - 1), c));
  g.save();
  g.fillStyle = gr;
  g.beginPath();
  const lb = side(b, -1), rb = side(b, 1), lt = side(t, -1), rt = side(t, 1), lm = bulge(-1), rm = bulge(1);
  g.moveTo(lb.x, lb.y);
  g.quadraticCurveTo(lm.x * 2 - (lb.x + lt.x) / 2, lm.y * 2 - (lb.y + lt.y) / 2, lt.x, lt.y);
  g.lineTo(rt.x, rt.y);
  g.quadraticCurveTo(rm.x * 2 - (rb.x + rt.x) / 2, rm.y * 2 - (rb.y + rt.y) / 2, rb.x, rb.y);
  g.closePath();
  g.fill();
  // 樽板の筋
  g.strokeStyle = 'rgba(40,20,8,0.45)';
  g.lineWidth = Math.max(1, b.s);
  for (const k of [-0.6, -0.2, 0.2, 0.6]) {
    const p0 = side(b, k), p1 = side(t, k), pm = G(cx, cy, H / 2);
    g.beginPath(); g.moveTo(p0.x, p0.y); g.quadraticCurveTo(pm.x + r * 1.16 * k * pm.s, pm.y, p1.x, p1.y); g.stroke();
  }
  // 鉄のたが
  for (const u of [0.14, 0.4, 0.6, 0.86]) {
    const p = G(cx, cy, H * u);
    const bw = r * (1 + 0.16 * Math.sin(Math.PI * u)) * p.s;
    g.strokeStyle = '#2a2026';
    g.lineWidth = Math.max(1.5, 2.6 * p.s);
    g.beginPath(); g.ellipse(p.x, p.y, bw, bw * 0.32, 0, 0, Math.PI); g.stroke();
    g.strokeStyle = 'rgba(200,180,200,0.35)';
    g.lineWidth = Math.max(1, p.s);
    g.beginPath(); g.ellipse(p.x, p.y - 1.5 * p.s, bw * 0.9, bw * 0.28, 0, Math.PI * 0.15, Math.PI * 0.55); g.stroke();
  }
  // ふた
  g.fillStyle = '#9a6634';
  g.beginPath(); g.ellipse(t.x, t.y, r * t.s, r * 0.36 * t.s, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(60,30,10,0.5)';
  g.lineWidth = Math.max(1, t.s);
  for (const k of [-0.4, 0, 0.4]) { g.beginPath(); g.moveTo(t.x - r * 0.9 * t.s * Math.sqrt(1 - k * k), t.y + r * 0.36 * k * t.s); g.lineTo(t.x + r * 0.9 * t.s * Math.sqrt(1 - k * k), t.y + r * 0.36 * k * t.s); g.stroke(); }
  g.strokeStyle = '#2a2026';
  g.lineWidth = Math.max(1.5, 2 * t.s);
  g.beginPath(); g.ellipse(t.x, t.y, r * t.s, r * 0.36 * t.s, 0, 0, Math.PI * 2); g.stroke();
  // 栓と、こぼれたお酒のしみ（ハートの形の焼き印）
  const sp = G(cx, cy + r * 0.9, H * 0.3);
  g.fillStyle = '#c08048';
  g.beginPath(); g.arc(sp.x, sp.y, 2.2 * sp.s, 0, Math.PI * 2); g.fill();
  if ((seed % 3) === 0) {
    const hp = G(cx, cy + r, H * 0.62);
    g.fillStyle = 'rgba(255,120,190,0.55)';
    const s2 = 4 * hp.s;
    g.beginPath(); g.moveTo(hp.x, hp.y + s2 * 0.9); g.bezierCurveTo(hp.x - s2 * 1.3, hp.y - s2 * 0.1, hp.x - s2 * 0.6, hp.y - s2 * 1.1, hp.x, hp.y - s2 * 0.35); g.bezierCurveTo(hp.x + s2 * 0.6, hp.y - s2 * 1.1, hp.x + s2 * 1.3, hp.y - s2 * 0.1, hp.x, hp.y + s2 * 0.9); g.fill();
  }
  if (dim) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(lb.x - 4, t.y - 20, (rb.x - lb.x) + 8, b.y - t.y + 30); }
  g.restore();
}
