// File: src/ui/landmarks3d.js
// ステージの名所の飾り（2026-12-04。形は dungeon/terrainRelief.js の BUILD：tower・cliff・neonDeck・showStage・canopy）
//   遠近の画面で、行ごとに（奥の行から）描く。その行のキャラより先に描くので、手前のキャラ・壁は飾りの上に重なる。
//   主人公が近くにいると、うすく（姿を隠さない）。点滅はさせない（光は、ゆっくり脈打つだけ）
//   tower    ダンジョン「螺旋の見張り塔」：塔の上の、桃色の炎の篝火と、ハートの旗
//   cliff    草原「花の崖と滝」：崖のふちから滝つぼへ落ちる、桃色がかった滝・水面・しぶき
//   neonDeck 繁華街「ネオンの櫓」：看板の台の上の、大きなハートのネオン看板
//   showStage 大娼館「見世舞台」：舞台の奥の緞帳と、花道の先のポール
//   canopy   屋敷「天蓋の寝台の高座」：高座の上の、天蓋つきの大きな寝台

import { drawChasmRow } from './stage1Craft.js';

const TAU = Math.PI * 2;

function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.9);
  g.bezierCurveTo(x - s * 1.25, y + s * 0.05, x - s * 0.75, y - s * 0.95, x, y - s * 0.35);
  g.bezierCurveTo(x + s * 0.75, y - s * 0.95, x + s * 1.25, y + s * 0.05, x, y + s * 0.9);
  g.closePath();
}

function quad(g, a, b, c, d, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y);
  g.closePath();
  g.fill();
}

function line(g, a, b, col, w) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
}

/** その行に描く名所の飾り。G(wx, wy, h)：ワールドの点（カメラを引いた）→ 画面 */
export function drawLandmarksRow(g, P, map, row, camX, camY, T, RH, time, heroPos) {
  const list = map.scenery?.length ? [...(map.landmarks ?? []), ...map.scenery] : map.landmarks;   // 景色の飾り（裂け目。2026-12-10）も同じく
  if (!list?.length) return;
  const G = (wx, wy, h = 0) => P.ground(wx - camX, wy - camY, h);
  for (const lm of list) {
    const near = (x0, y0, x1, y1) => heroPos && heroPos.x >= x0 - 1.5 && heroPos.x <= x1 + 1.5 && heroPos.y >= y0 - 0.5 && heroPos.y <= y1 + 2.5;
    const seen = (x, y) => map.explored[y * map.w + x];
    const dim = (x, y) => !map.visible?.[y * map.w + x];
    g.save();
    if (lm.kind === 'tower' && row === lm.cy && seen(lm.cx, lm.cy)) {
      if (near(lm.cx - 1, lm.cy - 1, lm.cx + 1, lm.cy + 1)) g.globalAlpha = 0.35;
      drawBeacon(g, G, lm.cx * T + T / 2, lm.cy * T + T / 2, 6 * RH, time, dim(lm.cx, lm.cy));
    } else if (lm.kind === 'cliff' && lm.pond && row >= lm.pond.y && row < lm.pond.y + lm.pond.h && seen(lm.pond.x, row)) {
      const p = lm.pond;
      if (near(p.x, p.y - 1, p.x + p.w - 1, p.y + p.h - 1)) g.globalAlpha = 0.45;
      drawPondRow(g, G, p, row, T, -2 * RH, time);
      if (row === p.y) drawWaterfall(g, G, p, T, 6 * RH, -2 * RH, time);
    } else if (lm.kind === 'neonDeck' && row === lm.sy && seen(lm.sx, lm.sy)) {
      if (near(lm.sx, lm.sy, lm.sx + 1, lm.sy + 1)) g.globalAlpha = 0.35;
      drawNeonSign(g, G, (lm.sx + 1) * T, lm.sy * T + T * 0.45, 6 * RH, time, dim(lm.sx, lm.sy));
    } else if (lm.kind === 'showStage') {
      if (row === lm.y && seen(lm.x, lm.y)) {
        if (near(lm.x, lm.y, lm.x + lm.w - 1, lm.y + 1)) g.globalAlpha = 0.4;
        drawCurtain(g, G, lm.x * T, (lm.x + lm.w) * T, lm.y * T + 6, 4 * RH, time);
      }
      if (row === lm.tipY && seen(lm.mx, lm.tipY)) {
        g.globalAlpha = near(lm.mx, lm.tipY, lm.mx + 1, lm.tipY) ? 0.35 : 1;
        drawPole(g, G, (lm.mx + 1) * T, lm.tipY * T + T / 2, 4 * RH, time);
      }
    } else if (lm.kind === 'chasm') {
      drawChasmRow(g, G, lm, row, T, RH, time, seen);   // 奈落の裂け目から昇るもの（2026-12-10。ui/stage1Craft.js）
    } else if (lm.kind === 'canopy' && seen(lm.bx, lm.by)) {
      const front = lm.by + lm.bh - 1;
      if (row === lm.by || row === front) {
        if (near(lm.bx, lm.by, lm.bx + lm.bw - 1, front)) g.globalAlpha = 0.35;
        drawCanopyBed(g, G, lm, T, (lm.h ?? 4) * RH, time, row === lm.by ? 'back' : 'front');   // 2026-12-09：高座の高さは、ばらばら
      }
    }
    g.restore();
  }
}

// ---- ダンジョン：篝火 ----
function drawBeacon(g, G, wx, wy, H, time, dim) {
  const base = G(wx, wy, H);
  const s = base.s;
  // 石の台座（八角の柱）
  const top = G(wx, wy, H + 22);
  quad(g, { x: base.x - 16 * s, y: base.y }, { x: base.x + 16 * s, y: base.y }, { x: top.x + 13 * s, y: top.y }, { x: top.x - 13 * s, y: top.y }, '#6a4a66');
  quad(g, { x: base.x - 16 * s, y: base.y }, { x: base.x - 4 * s, y: base.y }, { x: top.x - 3 * s, y: top.y }, { x: top.x - 13 * s, y: top.y }, 'rgba(20,0,20,0.25)');
  // 鉢
  g.fillStyle = '#3a2238';
  g.beginPath(); g.ellipse(top.x, top.y, 30 * s, 9 * s, 0, 0, Math.PI); g.lineTo(top.x - 30 * s, top.y); g.fill();
  g.fillStyle = '#c9a24a';
  g.beginPath(); g.ellipse(top.x, top.y, 30 * s, 8 * s, 0, 0, TAU); g.fill();
  g.fillStyle = '#2a1020';
  g.beginPath(); g.ellipse(top.x, top.y, 25 * s, 6 * s, 0, 0, TAU); g.fill();
  // 光（ゆっくり脈打つ）
  const pulse = 0.85 + 0.15 * Math.sin(time * 1.6);
  g.globalCompositeOperation = 'lighter';
  const halo = g.createRadialGradient(top.x, top.y - 24 * s, 4, top.x, top.y - 24 * s, 90 * s);
  halo.addColorStop(0, `rgba(255,120,190,${(dim ? 0.18 : 0.42) * pulse})`);
  halo.addColorStop(1, 'rgba(255,120,190,0)');
  g.fillStyle = halo;
  g.beginPath(); g.arc(top.x, top.y - 24 * s, 90 * s, 0, TAU); g.fill();
  // 炎（重ねた舌。ゆらぐ）
  for (let k = 0; k < 5; k++) {
    const ph = time * 3 + k * 1.3;
    const fx = top.x + Math.sin(ph) * 6 * s + (k - 2) * 7 * s;
    const fh = (34 + 10 * Math.sin(ph * 1.3)) * s * (k === 2 ? 1.3 : 1);
    const gr = g.createLinearGradient(fx, top.y, fx, top.y - fh);
    gr.addColorStop(0, 'rgba(255,240,210,0.95)');
    gr.addColorStop(0.35, 'rgba(255,110,180,0.85)');
    gr.addColorStop(1, 'rgba(200,40,140,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(fx - 9 * s, top.y - 2 * s);
    g.quadraticCurveTo(fx - 8 * s, top.y - fh * 0.6, fx + Math.sin(ph * 2) * 4 * s, top.y - fh);
    g.quadraticCurveTo(fx + 8 * s, top.y - fh * 0.6, fx + 9 * s, top.y - 2 * s);
    g.fill();
  }
  // 舞い上がるハートの火の粉
  for (let k = 0; k < 6; k++) {
    const u = (time * 0.35 + k / 6) % 1;
    const hx = top.x + Math.sin(time * 1.1 + k * 2.1) * 22 * s;
    const hy = top.y - 30 * s - u * 70 * s;
    g.fillStyle = `rgba(255,150,205,${(1 - u) * 0.8})`;
    heartPath(g, hx, hy, (4 + 3 * (1 - u)) * s);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  // ハートの旗（塔の北西の角に立てる）
  const pb = G(wx - 40, wy - 40, H);
  const pt = G(wx - 40, wy - 40, H + 90);
  line(g, pb, pt, '#c9a24a', Math.max(1.5, 3 * s));
  const wave = Math.sin(time * 1.4) * 6 * s;
  g.fillStyle = '#ff4f9a';
  g.beginPath();
  g.moveTo(pt.x, pt.y + 4 * s);
  g.quadraticCurveTo(pt.x + 30 * s, pt.y + wave, pt.x + 56 * s, pt.y + 10 * s + wave);
  g.lineTo(pt.x + 56 * s, pt.y + 40 * s + wave);
  g.quadraticCurveTo(pt.x + 30 * s, pt.y + 30 * s + wave, pt.x, pt.y + 36 * s);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffe0f0';
  heartPath(g, pt.x + 28 * s, pt.y + 21 * s + wave * 0.6, 8 * s);
  g.fill();
  if (dim) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(base.x - 60 * s, pt.y - 10 * s, 140 * s, base.y - pt.y + 14 * s);
  }
}

// ---- 草原：滝つぼの水面（その行の分） ----
function drawPondRow(g, G, p, row, T, H, time) {
  const y0 = row * T;
  const a = G(p.x * T, y0, H + 4), b = G((p.x + p.w) * T, y0, H + 4), c = G((p.x + p.w) * T, y0 + T, H + 4), d = G(p.x * T, y0 + T, H + 4);
  const gr = g.createLinearGradient(0, a.y, 0, d.y);
  gr.addColorStop(0, 'rgba(255,150,205,0.78)');
  gr.addColorStop(1, 'rgba(150,120,230,0.72)');
  quad(g, a, b, c, d, gr);
  // 波紋（ゆっくり広がる輪）
  g.strokeStyle = 'rgba(255,235,250,0.55)';
  for (let k = 0; k < 3; k++) {
    const u = (time * 0.4 + k / 3 + row * 0.37) % 1;
    const cx = (p.x + p.w / 2) * T + Math.sin(k * 2.3 + row) * T * 0.4 * p.w;
    const q = G(cx, y0 + T / 2, H + 5);
    g.lineWidth = Math.max(0.8, 1.6 * q.s * (1 - u));
    g.beginPath(); g.ellipse(q.x, q.y, (6 + 28 * u) * q.s, (2 + 9 * u) * q.s, 0, 0, TAU); g.stroke();
  }
  // 蓮の葉と、ハートの花
  const L = G((p.x + 0.3) * T, y0 + T * 0.65, H + 5);
  g.fillStyle = '#5f9a5a';
  g.beginPath(); g.ellipse(L.x, L.y, 12 * L.s, 4 * L.s, 0, 0.3, TAU - 0.3); g.lineTo(L.x, L.y); g.fill();
  g.fillStyle = '#ff7fbf';
  heartPath(g, L.x + 3 * L.s, L.y - 4 * L.s, 4 * L.s);
  g.fill();
}

// ---- 草原：滝 ----
function drawWaterfall(g, G, p, T, H, low, time) {
  const wy = p.y * T + 2;
  const x0 = p.x * T + 6;
  const x1 = (p.x + p.w) * T - 6;
  const tl = G(x0, wy, H), tr = G(x1, wy, H), br = G(x1, wy, low + 4), bl = G(x0, wy, low + 4);
  const gr = g.createLinearGradient(0, tl.y, 0, bl.y);
  gr.addColorStop(0, 'rgba(255,220,240,0.85)');
  gr.addColorStop(0.5, 'rgba(255,160,210,0.7)');
  gr.addColorStop(1, 'rgba(190,170,255,0.75)');
  quad(g, tl, tr, br, bl, gr);
  // 流れのすじ（下へ流れる）
  const n = Math.max(4, Math.round((x1 - x0) / 10));
  for (let k = 0; k < n; k++) {
    const fx = x0 + ((k + 0.5) / n) * (x1 - x0);
    for (let j = 0; j < 3; j++) {
      const u = (time * 0.9 + j / 3 + k * 0.29) % 1;
      const hA = H - (H - low) * u;
      const hB = H - (H - low) * Math.min(1, u + 0.18);
      const a = G(fx, wy, hA), b = G(fx, wy, hB);
      line(g, a, b, `rgba(255,255,255,${0.55 * (1 - u * 0.5)})`, Math.max(1, 2 * a.s));
    }
  }
  // ふちの光
  line(g, tl, tr, 'rgba(255,250,255,0.9)', Math.max(1.5, 3 * tl.s));
  // しぶきと霧
  g.globalCompositeOperation = 'lighter';
  const m = G((x0 + x1) / 2, wy + T * 0.3, low + 10);
  const mist = g.createRadialGradient(m.x, m.y, 2, m.x, m.y, 70 * m.s);
  mist.addColorStop(0, 'rgba(255,220,240,0.5)');
  mist.addColorStop(1, 'rgba(255,220,240,0)');
  g.fillStyle = mist;
  g.beginPath(); g.ellipse(m.x, m.y, 70 * m.s, 26 * m.s, 0, 0, TAU); g.fill();
  for (let k = 0; k < 8; k++) {
    const u = (time * 0.8 + k / 8) % 1;
    const sx = m.x + Math.sin(k * 2.7) * (x1 - x0) * 0.45 * m.s * (0.5 + u);
    const sy = m.y - Math.sin(u * Math.PI) * 26 * m.s;
    g.fillStyle = `rgba(255,240,250,${0.7 * (1 - u)})`;
    g.beginPath(); g.arc(sx, sy, 2.2 * m.s, 0, TAU); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  // 崖のふちの花（ハートの花）
  for (let k = 0; k < 4; k++) {
    const f = G(x0 - 18 + k * ((x1 - x0 + 36) / 3), wy - 6, H + 2);
    g.fillStyle = k % 2 ? '#ff8fc8' : '#ffd0e8';
    heartPath(g, f.x, f.y - 4 * f.s, 5 * f.s);
    g.fill();
  }
}

// ---- 繁華街：ハートのネオン看板 ----
function drawNeonSign(g, G, wx, wy, H, time, dim) {
  const bl = G(wx - 30, wy, H), br = G(wx + 30, wy, H);
  const s = bl.s;
  // 鉄の脚と、筋交い
  line(g, bl, G(wx - 30, wy, H + 22), '#3a3448', Math.max(2, 5 * s));
  line(g, br, G(wx + 30, wy, H + 22), '#3a3448', Math.max(2, 5 * s));
  line(g, bl, G(wx + 30, wy, H + 20), '#4a4458', Math.max(1, 2 * s));
  line(g, br, G(wx - 30, wy, H + 20), '#4a4458', Math.max(1, 2 * s));
  // 看板の板
  const c = G(wx, wy, H + 48);
  const R = 32 * s;
  g.fillStyle = 'rgba(30,10,40,0.92)';
  g.beginPath();
  g.roundRect?.(c.x - R * 1.25, c.y - R * 0.95, R * 2.5, R * 1.9, 10 * s);
  if (!g.roundRect) g.rect(c.x - R * 1.25, c.y - R * 0.95, R * 2.5, R * 1.9);
  g.fill();
  g.strokeStyle = '#6a5a7a';
  g.lineWidth = Math.max(1, 2 * s);
  g.stroke();
  // ネオン（ゆっくり脈打つ。点滅はしない）
  const pulse = dim ? 0.45 : 0.8 + 0.2 * Math.sin(time * 1.3);
  g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(c.x, c.y, 6, c.x, c.y, R * 2.4);
  glow.addColorStop(0, `rgba(255,70,170,${0.35 * pulse})`);
  glow.addColorStop(1, 'rgba(255,70,170,0)');
  g.fillStyle = glow;
  g.beginPath(); g.arc(c.x, c.y, R * 2.4, 0, TAU); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.lineJoin = 'round';
  for (const [w, col] of [[10, `rgba(255,60,160,${0.35 * pulse})`], [5, `rgba(255,110,190,${0.9 * pulse})`], [2, `rgba(255,235,250,${pulse})`]]) {
    g.strokeStyle = col;
    g.lineWidth = Math.max(1, w * s);
    heartPath(g, c.x, c.y - 4 * s, R * 0.62);
    g.stroke();
  }
  // 小さなハート（回りを走る光の粒）
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU + time * 0.6;
    const px = c.x + Math.cos(a) * R * 1.12;
    const py = c.y + Math.sin(a) * R * 0.8;
    g.fillStyle = k % 2 ? `rgba(255,200,240,${pulse})` : `rgba(160,220,255,${pulse})`;
    g.beginPath(); g.arc(px, py, 2.4 * s, 0, TAU); g.fill();
  }
  g.fillStyle = `rgba(255,240,250,${pulse})`;
  g.font = `bold ${Math.max(8, Math.round(15 * s))}px sans-serif`;
  g.textAlign = 'center';
  g.fillText('LOVE', c.x, c.y + R * 0.78);
}

// ---- 大娼館：緞帳 ----
function drawCurtain(g, G, x0, x1, wy, H, time) {
  const top = H + 150;
  const n = Math.max(4, Math.round((x1 - x0) / 26));
  // 幕（ひだ。ゆっくり揺れる）
  for (let k = 0; k < n; k++) {
    const a0 = x0 + ((x1 - x0) * k) / n;
    const a1 = x0 + ((x1 - x0) * (k + 1)) / n;
    const sway = Math.sin(time * 0.8 + k) * 3;
    const p0 = G(a0, wy, top), p1 = G(a1, wy, top), p2 = G(a1 + sway, wy, H), p3 = G(a0 + sway, wy, H);
    quad(g, p0, p1, p2, p3, k % 2 ? '#a0144f' : '#c21e63');
    const sh = g.createLinearGradient(p0.x, 0, p1.x, 0);
    sh.addColorStop(0, 'rgba(255,180,210,0.22)');
    sh.addColorStop(0.5, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(40,0,20,0.3)');
    quad(g, p0, p1, p2, p3, sh);
  }
  // 上の飾り（金のふさと、ハートの紋）
  const L = G(x0, wy, top), R = G(x1, wy, top), L2 = G(x0, wy, top - 22), R2 = G(x1, wy, top - 22);
  quad(g, L, R, R2, L2, '#7a0f3c');
  line(g, L2, R2, '#e0b85a', Math.max(1.5, 3 * L.s));
  const m = G((x0 + x1) / 2, wy, top - 11);
  g.fillStyle = '#ffd36b';
  heartPath(g, m.x, m.y, 9 * m.s);
  g.fill();
  // 舞台を照らす桃色のスポット
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) {
    const cx = x0 + (x1 - x0) * (0.3 + 0.4 * k) + Math.sin(time * 0.5 + k * 2) * 20;
    const f = G(cx, wy + 34, H);
    const gr = g.createRadialGradient(f.x, f.y, 2, f.x, f.y, 46 * f.s);
    gr.addColorStop(0, 'rgba(255,140,200,0.4)');
    gr.addColorStop(1, 'rgba(255,140,200,0)');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(f.x, f.y, 46 * f.s, 16 * f.s, 0, 0, TAU); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}

// ---- 大娼館：花道の先のポール ----
function drawPole(g, G, wx, wy, H, time) {
  const b = G(wx, wy, H), t = G(wx, wy, H + 140);
  const s = b.s;
  // 床の丸い台と光
  g.globalCompositeOperation = 'lighter';
  const gl = g.createRadialGradient(b.x, b.y, 2, b.x, b.y, 50 * s);
  gl.addColorStop(0, 'rgba(255,120,190,0.45)');
  gl.addColorStop(1, 'rgba(255,120,190,0)');
  g.fillStyle = gl;
  g.beginPath(); g.ellipse(b.x, b.y, 50 * s, 17 * s, 0, 0, TAU); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#e0b85a';
  g.beginPath(); g.ellipse(b.x, b.y, 14 * s, 5 * s, 0, 0, TAU); g.fill();
  // 柱（銀。光のすじが、上から下へ）
  const gr = g.createLinearGradient(b.x - 4 * s, 0, b.x + 4 * s, 0);
  gr.addColorStop(0, '#8a8aa0');
  gr.addColorStop(0.45, '#ffffff');
  gr.addColorStop(1, '#6a6a80');
  g.fillStyle = gr;
  g.fillRect(b.x - 3.5 * s, t.y, 7 * s, b.y - t.y);
  const u = (time * 0.5) % 1;
  g.fillStyle = 'rgba(255,190,230,0.7)';
  g.fillRect(b.x - 3.5 * s, t.y + (b.y - t.y) * u, 7 * s, 10 * s);
  // 上の輪とハート
  g.strokeStyle = '#ff6fb5';
  g.lineWidth = Math.max(1.5, 3 * s);
  g.beginPath(); g.ellipse(t.x, t.y, 16 * s, 5 * s, 0, 0, TAU); g.stroke();
  g.fillStyle = '#ff4f9a';
  heartPath(g, t.x, t.y - 12 * s, 9 * s);
  g.fill();
}

// ---- 屋敷：天蓋の寝台 ----
function drawCanopyBed(g, G, lm, T, H, time, part) {
  const x0 = lm.bx * T + 10;
  const x1 = (lm.bx + lm.bw) * T - 10;
  const y0 = lm.by * T + 8;
  const y1 = (lm.by + lm.bh) * T - 12;
  const POST = 150;
  const post = (wx, wy) => {
    const a = G(wx, wy, H), b = G(wx, wy, H + POST);
    line(g, a, b, '#c9a24a', Math.max(2, 5 * a.s));
    line(g, { x: a.x - 1.5 * a.s, y: a.y }, { x: b.x - 1.5 * a.s, y: b.y }, 'rgba(255,240,200,0.6)', Math.max(1, 1.4 * a.s));
    g.fillStyle = '#ffd36b';
    g.beginPath(); g.arc(b.x, b.y, 5 * b.s, 0, TAU); g.fill();
  };
  if (part === 'back') {
    // 奥の柱・ハートの頭板・奥の垂れ幕
    post(x0, y0); post(x1, y0);
    const hl = G(x0 + 6, y0, H), hr = G(x1 - 6, y0, H), htl = G(x0 + 6, y0, H + 70), htr = G(x1 - 6, y0, H + 70);
    quad(g, hl, hr, htr, htl, '#7a1a4a');
    const hc = G((x0 + x1) / 2, y0, H + 74);
    g.fillStyle = '#9a2460';
    heartPath(g, hc.x, hc.y, 34 * hc.s);
    g.fill();
    g.strokeStyle = '#e0b85a';
    g.lineWidth = Math.max(1, 2.5 * hc.s);
    g.stroke();
    const dl = G(x0, y0, H + POST), dr = G(x1, y0, H + POST);
    g.globalAlpha *= 0.55;
    quad(g, dl, dr, G(x1, y0, H + 74), G(x0, y0, H + 74), '#ff8fc8');
    return;
  }
  // 手前：寝台（マットと掛け布・枕）・手前の柱・天蓋・手前の垂れ幕（左右に結んである）
  const m = 22;
  const A = G(x0, y0, H + m), B = G(x1, y0, H + m), C = G(x1, y1, H + m), D = G(x0, y1, H + m);
  const Cd = G(x1, y1, H), Dd = G(x0, y1, H);
  quad(g, D, C, Cd, Dd, '#b0306a');
  quad(g, A, B, C, D, '#ffe4f0');
  const midY = y0 + (y1 - y0) * 0.42;
  quad(g, G(x0, midY, H + m + 1), G(x1, midY, H + m + 1), C, D, '#ff6fae');
  line(g, G(x0, midY, H + m + 1), G(x1, midY, H + m + 1), '#ffd6ec', Math.max(1, 2 * A.s));
  for (const fx of [0.3, 0.7]) {
    const pw = G(x0 + (x1 - x0) * fx, y0 + 18, H + m + 6);
    g.fillStyle = '#fff4fa';
    g.beginPath(); g.ellipse(pw.x, pw.y, 22 * pw.s, 8 * pw.s, 0, 0, TAU); g.fill();
  }
  const hp = G((x0 + x1) / 2, (midY + y1) / 2, H + m + 2);
  g.fillStyle = '#ffd6ec';
  heartPath(g, hp.x, hp.y, 10 * hp.s);
  g.fill();
  post(x0, y1); post(x1, y1);
  // 天蓋の屋根（桃色の布。ふちに金）
  const t0 = G(x0, y0, H + POST), t1 = G(x1, y0, H + POST), t2 = G(x1, y1, H + POST), t3 = G(x0, y1, H + POST);
  g.globalAlpha *= 0.85;
  quad(g, t0, t1, t2, t3, '#ff9fd0');
  line(g, t3, t2, '#e0b85a', Math.max(1.5, 3 * t3.s));
  // 手前の垂れ幕（ゆっくり揺れる。端に結ぶ）
  const sway = Math.sin(time * 0.7) * 4;
  for (const [ax, dir] of [[x0, 1], [x1, -1]]) {
    const top0 = G(ax, y1, H + POST), top1 = G(ax + dir * 46, y1, H + POST);
    const tie = G(ax + dir * 6 + sway, y1, H + 60);
    const bot = G(ax + dir * 10 + sway, y1, H + 4);
    g.fillStyle = 'rgba(255,120,190,0.6)';
    g.beginPath();
    g.moveTo(top0.x, top0.y); g.lineTo(top1.x, top1.y);
    g.quadraticCurveTo(tie.x + dir * 10 * tie.s, (top1.y + tie.y) / 2, tie.x, tie.y);
    g.lineTo(bot.x + dir * 8 * bot.s, bot.y);
    g.lineTo(bot.x - dir * 4 * bot.s, bot.y);
    g.lineTo(top0.x, top0.y);
    g.fill();
    g.fillStyle = '#ffd36b';
    g.beginPath(); g.arc(tie.x, tie.y, 3.5 * tie.s, 0, TAU); g.fill();
  }
}
