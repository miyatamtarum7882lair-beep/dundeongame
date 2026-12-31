// File: src/ui/view/enterMotion.js
// DungeonView のメソッド：女の子が出てくる途中の姿（2026-12-28）。体の動きは data/entrances.js の enterPose、選ぶのは battle/combatAppear.js
//   体のうしろに描くもの（影・水面・花びらの奥・鏡・暗がり）→ 体 → 前に描くもの（幕・ロッカーの扉・花びらの手前・水面の波）
//   床から出てくる子（草・水・花・せり上がり）は、床より下を描かない（クリップ）
import { persp } from '../perspective.js';
import { enterPose, DROP_AT } from '../../data/entrances.js';
import { drawWarpColumn } from './spills.js';

const rgbOf = (c) => { const n = parseInt(String(c ?? '#ff9fd0').slice(1, 7), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const BODY = 96;   // キャラの絵の高さ（px）

/** 床の影。a：濃さ・r：大きさ */
function shade(g, p, a, r = 1) {
  if (a <= 0.02) return;
  g.fillStyle = `rgba(20,4,18,${(0.42 * a).toFixed(3)})`;
  g.beginPath();
  g.ellipse(p.x, p.y - 2 * p.s, 26 * p.s * r, 9 * p.s * r, 0, 0, Math.PI * 2);
  g.fill();
}

/** 落ちてくる所の印：桃色の輪が、すぼまる（暗い床でも、どこに降りるか分かる） */
function mark(g, p, rgb, k) {
  const r = (46 - 22 * k) * p.s;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = `rgba(${rgb},${(0.25 + 0.6 * k).toFixed(3)})`;
  g.lineWidth = Math.max(1, 2.5 * p.s);
  g.beginPath(); g.ellipse(p.x, p.y - 2 * p.s, r, r * 0.36, 0, 0, Math.PI * 2); g.stroke();
  g.restore();
}

/** 暗がり：体のうしろの、やわらかい影の柱 */
function gloom(g, p, a) {
  if (a <= 0.02) return;
  const s = p.s;
  g.save();
  g.translate(p.x, p.y - 46 * s);
  g.scale(1, 1.75);
  const d = g.createRadialGradient(0, 0, 2, 0, 0, 40 * s);
  d.addColorStop(0, `rgba(26,6,32,${(0.8 * a).toFixed(3)})`);
  d.addColorStop(0.6, `rgba(40,8,44,${(0.45 * a).toFixed(3)})`);
  d.addColorStop(1, 'rgba(40,8,44,0)');
  g.fillStyle = d;
  g.beginPath(); g.arc(0, 0, 40 * s, 0, Math.PI * 2); g.fill();
  g.restore();
}

/** 幕：2 枚の布が、まん中から分かれる。open：0 閉じている 〜 1 開いた・a：濃さ */
function curtain(g, p, rgb, open, a) {
  if (a <= 0.02) return;
  const s = p.s, H = 122 * s, W = 40 * s, y1 = p.y + 2 * s, y0 = y1 - H;
  g.save();
  g.globalAlpha *= a;
  for (const side of [-1, 1]) {
    const w = W * (1 - 0.74 * open);            // 寄せるほど、細くたたまれる
    const xo = p.x + side * W * 1.02;           // 外の端は、動かない
    const xi = xo - side * w;
    const hem = side * 5 * s * Math.sin(open * Math.PI);
    const c = g.createLinearGradient(xo, 0, xi, 0);
    const N = 4;
    for (let k = 0; k <= N; k++) c.addColorStop(k / N, k % 2 ? `rgba(${rgb},0.96)` : 'rgba(92,16,58,0.98)');
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(xo, y0);
    g.lineTo(xi, y0);
    g.quadraticCurveTo(xi + side * w * 0.12, (y0 + y1) / 2, xi + hem, y1);
    g.lineTo(xo + hem, y1);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#f0c65e';   // 金の棒
  g.fillRect(p.x - W * 1.12, y0 - 3 * s, W * 2.24, 4 * s);
  g.beginPath(); g.arc(p.x - W * 1.12, y0 - s, 4 * s, 0, 7); g.arc(p.x + W * 1.12, y0 - s, 4 * s, 0, 7); g.fill();
  g.restore();
}

/** 花：開く花びら。front：手前の花びら（体の前） */
function flower(g, p, rgb, open, a, front) {
  if (a <= 0.02) return;
  const s = p.s, n = 5;
  g.save();
  g.globalAlpha *= a;
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n * 2 - 1;                      // −1 左 〜 1 右
    const lean = t * (0.35 + 1.05 * open);                // 開くほど、外へ倒れる
    const len = (front ? 40 : 58) * s * (1 - 0.18 * Math.abs(t)) * (1 - 0.35 * open * (front ? 1 : 0.5));
    g.save();
    g.translate(p.x + t * 15 * s, p.y + (front ? 5 : -3) * s);
    g.rotate(lean);
    const c = g.createLinearGradient(0, 0, 0, -len);
    c.addColorStop(0, '#fff3f8');
    c.addColorStop(0.45, `rgba(${rgb},1)`);
    c.addColorStop(1, front ? '#ffd3e6' : '#d84f92');
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-17 * s, -len * 0.35, -13 * s, -len * 0.9, 0, -len);
    g.bezierCurveTo(13 * s, -len * 0.9, 17 * s, -len * 0.35, 0, 0);
    g.fill();
    g.restore();
  }
  g.restore();
}

/** 水面：光る輪。body の前にも、うすく */
function pool(g, p, k, a, front) {
  if (a <= 0.02) return;
  const s = p.s;
  g.save();
  g.globalAlpha *= a;
  if (!front) {
    const c = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 44 * s);
    c.addColorStop(0, 'rgba(214,244,252,0.85)'); c.addColorStop(0.6, 'rgba(126,206,226,0.55)'); c.addColorStop(1, 'rgba(126,206,226,0)');
    g.fillStyle = c;
    g.beginPath(); g.ellipse(p.x, p.y, 44 * s, 15 * s, 0, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = Math.max(1, 2 * s);
  for (let i = 0; i < 2; i++) {
    const r = (16 + 24 * ((k * 1.6 + i * 0.5) % 1)) * s;
    g.beginPath();
    g.ellipse(p.x, p.y, r, r * 0.34, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

/** 鏡：金のふちの、立てた楕円 */
function mirror(g, p, a) {
  if (a <= 0.02) return;
  const s = p.s, cy = p.y - 60 * s;
  g.save();
  g.globalAlpha *= a;
  g.fillStyle = '#e8bd58';
  g.beginPath(); g.ellipse(p.x, cy, 38 * s, 64 * s, 0, 0, Math.PI * 2); g.fill();
  const c = g.createLinearGradient(p.x - 30 * s, cy - 56 * s, p.x + 30 * s, cy + 56 * s);
  c.addColorStop(0, '#fff5ff'); c.addColorStop(0.35, '#cfc3f4'); c.addColorStop(0.5, '#ffffff'); c.addColorStop(0.62, '#e2b7e8'); c.addColorStop(1, '#8f7fc4');
  g.fillStyle = c;
  g.beginPath(); g.ellipse(p.x, cy, 32 * s, 58 * s, 0, 0, Math.PI * 2); g.fill();
  g.restore();
}

/** ロッカー：暗い中と、ひらく扉（front：扉） */
function locker(g, p, open, a, front, wood) {
  const C = wood ? { rim: '#6d4326', door: '#a9713f', back: '#6b4022', line: 'rgba(58,28,10,0.7)' } : { rim: '#7489a0', door: '#a9bfd2', back: '#647a90', line: 'rgba(40,54,74,0.7)' };
  if (a <= 0.02) return;
  const s = p.s, W = 27 * s, H = 116 * s, y0 = p.y - H;
  g.save();
  g.globalAlpha *= a;
  if (!front) {
    g.fillStyle = C.rim; g.fillRect(p.x - W - 3 * s, y0 - 3 * s, W * 2 + 6 * s, H + 3 * s);
    const c = g.createLinearGradient(0, y0, 0, p.y);
    c.addColorStop(0, '#1b0c22'); c.addColorStop(1, '#4a1f42');
    g.fillStyle = c; g.fillRect(p.x - W, y0, W * 2, H);
  } else {   // 左の丁番。ひらくほど、細くなって、外へ
    const w = W * 2 * (1 - 1.42 * open), x0 = p.x - W, x1 = x0 + w, skew = 7 * s * Math.sin(open * Math.PI * 0.5);
    g.fillStyle = w >= 0 ? C.door : C.back;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0 - skew); g.lineTo(x1, p.y + skew); g.lineTo(x0, p.y); g.closePath(); g.fill();
    g.strokeStyle = C.line; g.lineWidth = Math.max(1, 1.5 * s); g.stroke();
    for (let i = 0; i < 3; i++) { const y = y0 + (16 + 7 * i) * s; g.beginPath(); g.moveTo(x0 + w * 0.22, y); g.lineTo(x0 + w * 0.78, y); g.stroke(); }
  }
  g.restore();
}

export const enterMotionMethods = {
  /** 出てくる途中の子（unitsPersp0 から）。q：いまのマスの足もと・ak：0〜1・fade：手前の子の透け */
  drawEntrance(g, d, v, q, af, ak, exp, time, camX, camY, lift, fade) {
    const kind = af.kind, o = af.o ?? { x: 0, y: 0, h: 0 }, T = this.B.tile.size, s = q.s, rgb = rgbOf(af.color);
    if (kind === 'magic') { this.drawMagicEntrance(g, d, v, q, af, ak, exp, time, fade); return; }
    const p = enterPose(kind, ak, o);
    // 足もと（床の上）と、体の足もと（宙に浮く分を足す）
    const fx = d.feet.x - camX + p.x * T, fy = d.feet.y - camY + p.y * T;
    const at = persp.ground(fx, fy, lift + p.lift);
    if (!(at.z > 1)) return;
    const ks = s / Math.max(0.001, persp.ground(d.feet.x - camX, d.feet.y - camY, lift).s);   // 大きさの上限（nearScaleMax）に、合わせる
    at.s *= ks;
    const floor = kind === 'leap' ? persp.ground(fx, fy, lift + Math.max(0, o.h * (1 - smooth(ak * 1.3)))) : persp.ground(fx, fy, lift);
    floor.s *= ks;
    const vis = 1 - smooth((ak - 0.72) / 0.28);   // まわりの物は、おわりに消える
    const come = smooth(ak / 0.12);
    g.save();
    g.globalAlpha *= fade;
    // ---- うしろ ----
    if (p.shadow > 0) shade(g, floor, p.shadow, kind === 'drop' ? 0.55 + 0.6 * p.shadow : 1);
    if (kind === 'drop' && ak < DROP_AT.land) mark(g, floor, rgb, ak / DROP_AT.land);
    if (p.dark > 0 && kind !== 'ooze') gloom(g, at, p.dark * 0.9);
    const back = o.x || o.y ? persp.ground(d.feet.x - camX + o.x * 0.42 * T, d.feet.y - camY + o.y * 0.42 * T, lift) : q;
    if (back !== q) back.s *= ks;
    if (kind === 'mirror') mirror(g, back, p.open);
    else if (kind === 'locker') locker(g, back, p.open, vis * come, false, af.wood);
    else if (kind === 'bloom') flower(g, q, rgb, p.open, vis * come, false);
    else if (kind === 'water') pool(g, floor, ak, vis * come, false);
    // ---- 体 ----
    if (p.a > 0.01) {
      g.save();
      if (p.sink > 0.005) {   // 床より下は、描かない
        g.beginPath();
        g.rect(at.x - 130 * s, at.y - 260 * s, 260 * s, 260 * s + 3 * s);
        g.clip();
      }
      g.globalAlpha *= p.a;
      g.translate(at.x, at.y + p.sink * BODY * at.s);
      g.scale(at.s * (v.rigid ? 1 : p.sx), at.s * (v.rigid ? 1 : p.sy));   // 横向きの体は、伸び縮みさせない（ui/spriteActor.js の rigid）
      g.translate(-q.x, -q.y);
      this.drawUnitBody(g, d, v, exp, time);
      if (p.glow > 0.02) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha *= p.glow;
        this.drawUnitBody(g, d, v, exp, time);
      }
      g.restore();
    }
    // ---- 前 ----
    if (p.dark > 0.25 && kind !== 'ooze' && kind !== 'curtain') gloom(g, at, (p.dark - 0.25) * 0.75);
    if (kind === 'curtain') curtain(g, q, rgb, p.open, vis * come);
    else if (kind === 'locker') locker(g, back, p.open, vis * come, true, af.wood);
    else if (kind === 'bloom') flower(g, q, rgb, p.open, vis * come, true);
    else if (kind === 'water' && p.sink > 0.01) pool(g, floor, ak, vis, true);
    g.restore();
  },

  /** 召喚された子：光の柱の中で、細い姿から、ふわっと結ばれる（2026-12-17） */
  drawMagicEntrance(g, d, v, q, af, ak, exp, time, fade) {
    const colM = Math.min(1, Math.max(0, (ak - 0.08) / 0.25)) * Math.min(1, (1 - ak) / 0.3);
    drawWarpColumn(g, q, af.color ?? '#ff9fd0', colM, time);
    const e = clamp01((ak - 0.38) / 0.4);
    if (e <= 0) return;
    const es = 1 - (1 - e) * (1 - e);
    g.save();
    g.globalAlpha *= e * fade;
    g.translate(q.x, q.y); g.scale(q.s * (v.rigid ? 1 : 0.08 + 0.92 * es), q.s * (v.rigid ? 1 : 1 + 0.3 * (1 - es))); g.translate(-q.x, -q.y - 26 * (1 - es));
    this.drawUnitBody(g, d, v, exp, time);
    if (e < 1) {   // 結ばれるまでは、光をまとう（足し合わせで、白っぽく光る）
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.55 * (1 - e) * fade;
      this.drawUnitBody(g, d, v, exp, time);
    }
    g.restore();
  }
};
