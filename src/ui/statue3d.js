// File: src/ui/statue3d.js
// 口づけの像を、遠近の画面で立体に（2026-12-02。dungeonView.unitsPersp から。平らな画面では worldOverlays.drawKissStatues）。
//   二段の台座（薄桃色の大理石）→ 背の高い柱（金の帯）→ 上に、ハートを抱いた大きな唇。奥ほど小さい
//   構えているあいだ：唇が赤く光り、足もとに桃色の光が広がる。ひびは、柱の手前の面に入る
import { drawBox } from './district3d.js';
import { putPropLabel, textLabel } from './propLabels.js';
import { viewZoom } from './viewZoom.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { canMake } from '../core/util.js';

const caps = gpuCache(new Map());
function capOf(color, T) {
  const key = `${color}:${T}`;
  let c = caps.get(key);
  if (!c && canMake()) {
    c = document.createElement('canvas');
    c.width = T;
    c.height = T;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(T * 0.4, T * 0.4, 2, T / 2, T / 2, T * 0.7);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(1, color);
    g.fillStyle = gr;
    g.fillRect(0, 0, T, T);
    caps.set(key, c);
  }
  return c;
}

/** ハートの道（中心 x, y・はば w） */
function heartPath(g, x, y, w) {
  const h = w * 0.9;
  g.beginPath();
  g.moveTo(x, y + h * 0.5);
  g.bezierCurveTo(x - w * 0.62, y + h * 0.05, x - w * 0.5, y - h * 0.55, x, y - h * 0.2);
  g.bezierCurveTo(x + w * 0.5, y - h * 0.55, x + w * 0.62, y + h * 0.05, x, y + h * 0.5);
  g.closePath();
}

/** 唇（中心 x, y・はば w） */
function lipsPath(g, x, y, w) {
  const h = w * 0.45;
  g.beginPath();
  g.moveTo(x - w / 2, y);
  g.quadraticCurveTo(x - w * 0.28, y - h, x, y - h * 0.35);
  g.quadraticCurveTo(x + w * 0.28, y - h, x + w / 2, y);
  g.quadraticCurveTo(x, y + h * 1.25, x - w / 2, y);
  g.closePath();
}

/**
 * u：像（prop.kissStatue）。P：persp。cx, cy：マスの真ん中（ワールド − カメラ）。lift：床の高さ
 *   maxHp：ひびの数（maxHp − いまの hp）
 */
export function drawKissStatuePersp(g, P, u, cx, cy, T, time, { lift = 0, visible = true, maxHp = 5 } = {}) {
  if (!canMake()) return;
  const PL = lift ? { ...P, ground: (x, y, h = 0) => P.ground(x, y, h + lift) } : P;
  const aiming = u.prop?.aim != null;
  const x0 = cx - T / 2;
  const y0 = cy - T / 2;
  const base = PL.ground(cx, cy);
  g.save();
  if (!visible) g.globalAlpha = 0.5;
  // 足もとの影と、構えているあいだの桃色の光
  g.fillStyle = 'rgba(30,0,20,0.35)';
  g.beginPath();
  g.ellipse(base.x + 4 * base.s, base.y + 2 * base.s, T * 0.5 * base.s, T * 0.16 * base.s, 0, 0, Math.PI * 2);
  g.fill();
  if (aiming) {
    const k = 0.7 + 0.3 * Math.sin(time * 3.2);   // ゆっくり脈打つ（2026-12-31：1 秒に 2 回を超えて、またたいていた）
    const gl = g.createRadialGradient(base.x, base.y, 2, base.x, base.y, T * 1.2 * base.s);
    gl.addColorStop(0, `rgba(255,60,120,${(0.45 * k).toFixed(3)})`);
    gl.addColorStop(1, 'rgba(255,60,120,0)');
    g.fillStyle = gl;
    g.beginPath();
    g.ellipse(base.x, base.y, T * 1.2 * base.s, T * 0.45 * base.s, 0, 0, Math.PI * 2);
    g.fill();
  }
  // 台座（二段）
  const show = { showW: true, showE: true, showS: true };
  drawBox(g, PL, x0, y0, T, 10, { ...show, cap: capOf('#d9b3c6', T), faceColor: '#b8879f', sideColor: '#9a6a84', inset: 6 });
  const P2 = { ...PL, ground: (x, y, h = 0) => PL.ground(x, y, h + 10) };
  drawBox(g, P2, x0, y0, T, 10, { ...show, cap: capOf('#ead2de', T), faceColor: '#cfa6bb', sideColor: '#ad7e97', inset: 12 });
  // 柱
  const COL = 62;
  const P3 = { ...PL, ground: (x, y, h = 0) => PL.ground(x, y, h + 20) };
  drawBox(g, P3, x0, y0, T, COL, { ...show, cap: capOf('#f7e9f0', T), faceColor: '#f1dde7', sideColor: '#cfa9bd', inset: 20 });
  // 金の帯（柱の手前の面）と、ひび
  const fl = PL.ground(x0 + 20, y0 + T - 20, 20 + COL * 0.82);
  const fr = PL.ground(x0 + T - 20, y0 + T - 20, 20 + COL * 0.82);
  g.fillStyle = '#e0b85a';
  g.fillRect(fl.x, fl.y, fr.x - fl.x, Math.max(1, 3 * fl.s));
  const cracks = Math.max(0, maxHp - (u.prop?.hp ?? maxHp));
  if (cracks > 0) {
    g.strokeStyle = 'rgba(90,40,60,0.85)';
    g.lineWidth = Math.max(1, 1.4 * fl.s);
    for (let i = 0; i < cracks; i++) {
      const fx = x0 + 24 + ((i * 7) % (T - 48));
      const a = PL.ground(fx, y0 + T - 20, 20 + COL * (0.75 - 0.08 * (i % 3)));
      const b = PL.ground(fx + 4 - (i % 2) * 8, y0 + T - 20, 20 + COL * (0.45 - 0.05 * (i % 2)));
      const c = PL.ground(fx - 2 + (i % 3) * 3, y0 + T - 20, 20 + COL * 0.15);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.stroke();
    }
  }
  // 上の像：ハートを抱いた大きな唇（ゆっくり浮かぶ）
  const top = PL.ground(cx, cy + T / 2 - 22, 20 + COL + 26 + Math.sin(time * 1.4 + u.tx) * 2);
  const s = top.s;
  g.shadowColor = aiming ? '#ff2d6a' : '#ffc6dc';
  g.shadowBlur = (aiming ? 26 : 10) * s;
  const hg = g.createLinearGradient(top.x - 24 * s, top.y - 24 * s, top.x + 24 * s, top.y + 24 * s);
  hg.addColorStop(0, '#ffffff');
  hg.addColorStop(0.5, '#f7e3ec');
  hg.addColorStop(1, '#d9aec3');
  g.fillStyle = hg;
  heartPath(g, top.x, top.y, 50 * s);
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = '#b8879f';
  g.lineWidth = Math.max(1, 1.5 * s);
  g.stroke();
  const lp = aiming ? 0.5 + 0.5 * Math.sin(time * 3.2) : 0;
  g.fillStyle = aiming ? `rgb(255,${Math.round(45 + 40 * lp)},${Math.round(106 + 30 * lp)})` : '#d97796';
  if (aiming) { g.shadowColor = '#ff2d6a'; g.shadowBlur = 16 * s; }
  lipsPath(g, top.x, top.y + 2 * s, (aiming ? 30 + 3 * lp : 28) * s);
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(255,240,246,0.8)';
  g.lineWidth = Math.max(1, 1.2 * s);
  g.beginPath(); g.moveTo(top.x - 11 * s, top.y + 2 * s); g.lineTo(top.x + 11 * s, top.y + 2 * s); g.stroke();
  g.restore();
  if (visible) {   // 名札：マップの物と体のあとに（ui/propLabels.js。2026-12-31）
    const at = viewZoom.zoomOnly({ x: base.x, y: base.y + 14 * base.s });
    putPropLabel({ x: at.x, y: at.y, s: Math.max(0.7, base.s * viewZoom.k), w: 70, h: 15, paint: textLabel('口づけの像', 'bold 12px sans-serif') });
  }
}
