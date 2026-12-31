// File: src/ui/hud/manaBar.js
// 魔力のゲージ（2026-12-31 作り直し。利用者の希望：魔力の感じ・少し細く）
//   左に、魔力の結晶（ゆっくり回り、残りが多いほど明るい）。右へ、細い結晶の管。中を、藍から紫へ光る魔力が流れて、星の粒が漂う。
//   ・20% ごとに、ひし形の刻み。魔力のある所だけ灯る
//   ・使うと、減った分が白く残って、星になってほどける（ui/hudBarFx.js の mana）。戻ると、結晶から先へ、光がひと筋走る
//   ・スキルの枠に合わせると、使う分を、明るいふちで囲む（cost）
//   点滅と揺れは無し。文字は、管の上に置いて、重ねない。状態は持たない（減った跡は fx で受け取る）
import { clamp01 } from '../../core/util.js';

const frac = (v) => v - Math.floor(v);
const hash = (n) => frac(Math.sin(n * 127.1 + 11.7) * 43758.5453);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

/** 右の端がとがった、結晶の管の形 */
function shard(g, x, y, w, h, pad = 0) {
  const c = h * 0.55;
  g.beginPath();
  g.moveTo(x - pad, y - pad);
  g.lineTo(x + w - c + pad * 0.4, y - pad);
  g.lineTo(x + w + pad * 1.2, y + h / 2);
  g.lineTo(x + w - c + pad * 0.4, y + h + pad);
  g.lineTo(x - pad, y + h + pad);
  g.closePath();
}

/** 4 つの先の星 */
export function glint(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * 0.24 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
  g.fill();
}

const diamond = (g, x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); };

/** 管の中の魔力（はじめから、いまの量まで） */
function drawFlow(g, x, y, w, h, full, t) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  const c = g.createLinearGradient(x, 0, x + Math.max(w, full * 0.35), 0);
  c.addColorStop(0, '#2f1c98'); c.addColorStop(0.45, '#6430dc'); c.addColorStop(0.85, '#9c55fb'); c.addColorStop(1, '#cf9fff');
  g.fillStyle = c; g.fillRect(x, y, w, h);
  // うすい光の雲：青と桃が、ゆっくり先へ流れる
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const r = h * (1.3 + 0.8 * hash(i + 3)), span = full + r * 2, px = x - r + frac(hash(i) + t * (0.035 + 0.02 * hash(i + 9))) * span, py = y + h * (0.2 + 0.6 * hash(i + 5));
    if (px - r > x + w) continue;
    const b = g.createRadialGradient(px, py, 0, px, py, r), tint = i % 2 ? [255, 130, 230] : [110, 170, 255];
    b.addColorStop(0, rgb(tint, 0.34)); b.addColorStop(1, rgb(tint, 0));
    g.fillStyle = b; g.fillRect(px - r, y, r * 2, h);
  }
  // 魔力の糸：細い光が 2 本、からみながら流れる
  g.lineWidth = 1.1;
  for (let k = 0; k < 2; k++) {
    g.strokeStyle = k ? 'rgba(255, 210, 250, 0.5)' : 'rgba(205, 225, 255, 0.55)';
    g.beginPath();
    for (let q = 0; q <= w; q += 3) { const a = q * 0.085 - t * 1.7 + k * Math.PI, yy = y + h * 0.5 + Math.sin(a) * h * 0.24 * (0.65 + 0.35 * Math.sin(q * 0.03 + t * 0.6)); g[q ? 'lineTo' : 'moveTo'](x + q, yy); }
    g.stroke();
  }
  // 星の粒：ふわっと明るくなって、また沈む（点滅ではない）
  for (let i = 0; i < 9; i++) {
    const u = frac(hash(i + 20) + t * (0.05 + 0.04 * hash(i + 31))), px = x + u * full, a = Math.sin(frac(hash(i + 41) + t * 0.21) * Math.PI);
    if (px > x + w - 2) continue;
    g.fillStyle = `rgba(255, 246, 255, ${(0.95 * a).toFixed(3)})`;
    glint(g, px, y + h * (0.22 + 0.56 * hash(i + 53)), 1.4 + 1.9 * hash(i + 61) * a);
  }
  g.globalCompositeOperation = 'source-over';
  const gl = g.createLinearGradient(0, y, 0, y + h);   // 上のつや・下の影（丸み）
  gl.addColorStop(0, 'rgba(255, 255, 255, 0.36)'); gl.addColorStop(0.3, 'rgba(255, 255, 255, 0.06)'); gl.addColorStop(0.62, 'rgba(20, 4, 60, 0)'); gl.addColorStop(1, 'rgba(20, 4, 60, 0.42)');
  g.fillStyle = gl; g.fillRect(x, y, w, h);
  g.restore();
}

// 結晶の面：[点の番号…]・明るさの下地
const PTS = [[0, -1], [-1, -0.4], [-0.32, -0.32], [0.42, -0.34], [1, -0.42], [-1, 0.42], [-0.32, 0.5], [0.42, 0.48], [1, 0.4], [0, 1]];
const FACES = [[[0, 1, 2], 0.62], [[0, 2, 3], 0.95], [[0, 3, 4], 0.45], [[1, 5, 6, 2], 0.38], [[2, 6, 7, 3], 0.72], [[3, 7, 8, 4], 0.26], [[5, 9, 6], 0.22], [[6, 9, 7], 0.5], [[7, 9, 8], 0.14]];

/** 魔力の結晶。lit：明るさ（0〜1） */
function drawCrystal(g, x, y, rx, ry, lit, t) {
  const halo = g.createRadialGradient(x, y, 2, x, y, ry * 1.55);
  halo.addColorStop(0, rgb([176, 120, 255], 0.62 * lit)); halo.addColorStop(0.5, rgb([110, 90, 255], 0.24 * lit)); halo.addColorStop(1, 'rgba(90, 70, 255, 0)');
  g.fillStyle = halo; g.beginPath(); g.arc(x, y, ry * 1.55, 0, Math.PI * 2); g.fill();
  const orbit = (front) => {   // まわりを回る、小さなかけら
    for (let i = 0; i < 3; i++) {
      const a = t * 0.8 + (i / 3) * Math.PI * 2, s = Math.sin(a);
      if ((s > 0) !== front) continue;
      const ox = x + Math.cos(a) * rx * 1.42, oy = y + s * ry * 0.26 - Math.cos(a) * ry * 0.2;
      g.fillStyle = rgb(mix([96, 84, 150], front ? [250, 240, 255] : [170, 140, 240], lit), front ? 1 : 0.75);
      diamond(g, ox, oy, front ? 2.3 : 1.7); g.fill();
    }
  };
  orbit(false);
  const at = (i) => [x + PTS[i][0] * rx, y + PTS[i][1] * ry];
  g.lineJoin = 'round';
  g.beginPath(); for (const [k, i] of [0, 4, 8, 9, 5, 1].entries()) { const [px, py] = at(i); g[k ? 'lineTo' : 'moveTo'](px, py); } g.closePath();
  g.strokeStyle = 'rgba(10, 4, 26, 0.9)'; g.lineWidth = 4; g.stroke();
  for (const [k, [ids, base]] of FACES.entries()) {
    const v = clamp01(base + 0.2 * Math.sin(t * 0.8 + k * 1.3)), mid = mix([72, 64, 104], [138, 66, 250], lit), deep = mix([44, 38, 74], [54, 20, 160], lit), high = mix([104, 96, 140], [240, 200, 255], lit);
    g.beginPath(); for (const [n, i] of ids.entries()) { const [px, py] = at(i); g[n ? 'lineTo' : 'moveTo'](px, py); } g.closePath();
    g.fillStyle = rgb(v < 0.5 ? mix(deep, mid, v * 2) : mix(mid, high, (v * 2 - 1) * 0.85)); g.fill();
    g.strokeStyle = rgb([240, 226, 255], 0.16 + 0.26 * lit); g.lineWidth = 0.7; g.stroke();
  }
  g.fillStyle = `rgba(255, 255, 255, ${(0.35 + 0.6 * lit).toFixed(3)})`;
  glint(g, x - rx * 0.3, y - ry * 0.42, 3.4 + 0.7 * Math.sin(t * 1.1));
  orbit(true);
}

/**
 * @param {{x:number,y:number,w:number,h:number}} r  管の中（魔力が満ちる所）
 * @param {{ value:number, max:number, time:number, font:string, cost?:number, still?:boolean, fx?:object|null, crystal:{x:number,y:number,rx:number,ry:number}, textY:number }} o
 *   cost：合わせているスキルの消費・still：戻らないあいだ（拘束中）は、流れを止める・fx：減った跡 { ghost, ghostLive, ghostFrom, ghostAge, glow, gain }
 */
export function drawManaBar(g, r, o) {
  const k = o.max > 0 ? clamp01(o.value / o.max) : 0, t = o.time, fx = o.fx ?? null, w = r.w * k, mid = r.y + r.h / 2;
  g.save();
  // 管（暗いガラス）
  shard(g, r.x, r.y, r.w, r.h, 3); g.fillStyle = 'rgba(10, 4, 24, 0.86)'; g.fill();
  if (fx?.glow > 0.02) { g.save(); g.strokeStyle = rgb([186, 140, 255], Math.min(1, fx.glow)); g.shadowColor = '#ab7dff'; g.shadowBlur = 5 + 11 * fx.glow; g.lineWidth = 1 + 1.6 * fx.glow; shard(g, r.x, r.y, r.w, r.h, 3); g.stroke(); g.restore(); }
  g.save();
  shard(g, r.x, r.y, r.w, r.h); g.clip();
  const back = g.createLinearGradient(0, r.y, 0, r.y + r.h);
  back.addColorStop(0, '#120a2c'); back.addColorStop(1, '#2c1a58');
  g.fillStyle = back; g.fillRect(r.x, r.y, r.w, r.h);
  if (w > 0.5) drawFlow(g, r.x, r.y, w, r.h, r.w, t);
  // 使ったばかりの分：白い光が、先のほうからほどける
  const ghost = fx?.ghost != null ? clamp01(fx.ghostLive ?? fx.ghostFrom) : 0;
  if (ghost > k) {
    const c = g.createLinearGradient(r.x + w, 0, r.x + r.w * ghost, 0);
    c.addColorStop(0, 'rgba(255, 246, 255, 0.95)'); c.addColorStop(1, 'rgba(206, 170, 255, 0.55)');
    g.fillStyle = c; g.fillRect(r.x + w, r.y, r.w * (ghost - k), r.h);
  }
  // これから使う分（スキルの枠に合わせたとき）
  if (o.cost > 0 && o.value > 0) {
    const c0 = r.x + r.w * clamp01((o.value - o.cost) / o.max);
    g.fillStyle = 'rgba(255, 255, 255, 0.38)'; g.fillRect(c0, r.y, r.x + w - c0, r.h);
    g.fillStyle = '#ffffff'; g.fillRect(c0 - 0.75, r.y, 1.5, r.h);
  }
  if (k > 0.004) {   // いまの量の先：細い光
    const e = g.createRadialGradient(r.x + w, mid, 0.5, r.x + w, mid, r.h * 0.95);
    e.addColorStop(0, 'rgba(255, 250, 255, 0.95)'); e.addColorStop(0.35, 'rgba(228, 190, 255, 0.5)'); e.addColorStop(1, 'rgba(200, 150, 255, 0)');
    g.fillStyle = e; g.fillRect(r.x + w - r.h, r.y, r.h * 2, r.h);
  }
  if (fx?.gain > 0 && w > 4) {   // 戻った：結晶から先へ、光がひと筋
    const u = 1 - fx.gain, px = r.x + w * u, a = Math.sin(Math.min(1, u * 1.05) * Math.PI), b = g.createRadialGradient(px, mid, 0.5, px, mid, 15);
    b.addColorStop(0, `rgba(255, 255, 255, ${(0.8 * a).toFixed(3)})`); b.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = b; g.fillRect(px - 15, r.y, 30, r.h);
  }
  g.restore();
  // ふち
  const edge = g.createLinearGradient(0, r.y - 1, 0, r.y + r.h + 1);
  edge.addColorStop(0, '#f3e8ff'); edge.addColorStop(0.45, '#a88af0'); edge.addColorStop(1, '#5a41b8');
  g.strokeStyle = edge; g.lineWidth = 1.4; g.lineJoin = 'miter'; shard(g, r.x, r.y, r.w, r.h, 0.8); g.stroke();
  for (let i = 1; i < 5; i++) {   // 20% ごとの刻み
    const on = k >= i / 5 - 1e-6;
    diamond(g, r.x + (r.w * i) / 5, r.y + r.h + 1, 2.6); g.fillStyle = on ? '#fbf2ff' : '#4d3d84'; g.fill(); g.strokeStyle = 'rgba(14, 6, 34, 0.95)'; g.lineWidth = 0.9; g.stroke();
  }
  drawCrystal(g, o.crystal.x, o.crystal.y, o.crystal.rx, o.crystal.ry, k > 0 ? 0.42 + 0.58 * Math.min(1, k * 1.9) : 0.05, o.still ? 0 : t);
  // 文字
  g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3.8; g.strokeStyle = 'rgba(16, 4, 34, 0.92)';
  for (const [align, text, x, size, color] of [['left', '魔力', r.x + 6, 15, '#e6d4ff'], ['right', `${o.value}/${o.max}`, r.x + r.w, 16, '#ffffff']]) {
    g.font = `bold ${size}px ${o.font}`; g.textAlign = align; g.fillStyle = color;
    g.strokeText(text, x, o.textY); g.fillText(text, x, o.textY);
  }
  g.restore();
}
