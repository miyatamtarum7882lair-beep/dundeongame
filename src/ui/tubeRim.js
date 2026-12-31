// File: src/ui/tubeRim.js
// 我慢と限界は同じ外周を使う。水平に切り分けることで、先端が丸くても左右が同じ高さになる。
import { B } from '../data/balance.js';
import { clamp01 } from '../core/util.js';
import { tubePath } from './densityGauge.js';

const T = B.tubeGauge;
const marks = B.limit.finish.enabled ? [B.limit.floorRate, B.limit.finish.at] : [B.limit.floorRate];
const BLUE = ['#a4f6ff', '#49beff', '#317cfc'];
const PINK = ['#ffd2ee', '#ff62ae', '#fa307b'];

export function drawTubeRim(g, tube, state) {
  const { x, y, w, h, bulge } = tube;
  const { limit, ratio, pct, marked, fx } = state;
  const pad = T.rim;
  const top = y - pad, bottom = y + h + pad;
  const at = (k) => bottom - (bottom - top) * clamp01(k);
  const fill = limit ? pct / 100 : ratio;
  const edge = at(fill);
  const colors = limit ? PINK : BLUE;
  const width = T.stroke;
  const path = () => {
    g.beginPath();
    tubePath(g, x - pad, top, w + 2 * pad, h + 2 * pad, T.corner + pad, bulge);
  };
  const band = (from, to, color, weight = width) => {
    if (to <= from) return;
    g.save();
    g.beginPath();
    g.rect(x - w, from, 3 * w, to - from);
    g.clip();
    path();
    g.strokeStyle = color;
    g.lineWidth = weight;
    g.stroke();
    g.restore();
  };

  g.save();
  g.lineJoin = 'round';
  path();
  g.strokeStyle = '#100e22';
  g.lineWidth = width + 3;
  g.stroke();
  g.strokeStyle = limit ? '#71304f' : '#304b6a';
  g.lineWidth = width;
  g.stroke();
  // 旧ゲージの最後の一撃も、限界が 0 に切り替わったところで消さず、淡い青で追わせる。
  if (fx.ghost != null && fx.ghostLive > fill) {
    band(at(fx.ghostLive) - width / 2, edge, '#c4e6f5');
  }
  if (fill > 0) {
    const grad = g.createLinearGradient(0, edge, 0, bottom + width);
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(0.22, colors[1]);
    grad.addColorStop(1, colors[2]);
    const start = fill >= 1 ? top - width : edge;
    band(start, bottom + width, grad);
    band(start, bottom + width, 'rgba(255,255,255,0.42)', 1);
    if (edge > top + width && edge < bottom - width) band(edge, edge + 2.4, '#fffdfa', width + 2);
    if (marked && !limit) band(start, bottom + width, 'rgba(255,116,198,0.48)', width + 1);
  }
  if (limit) {
    for (const remaining of marks) {
      const yy = at(1 - remaining);
      // 縁のすぐ外に刻み、液面や溶けていくノードには重ねない。
      for (const side of [-1, 1]) {
        const xx = x + w / 2 + side * (w / 2 + pad);
        g.fillStyle = '#291328';
        g.fillRect(xx - 5, yy - 1.8, 10, 3.6);
        g.fillStyle = '#ffe9bb';
        g.fillRect(xx - 4.5, yy - 0.85, 9, 1.7);
      }
    }
  }
  g.restore();
}

// 数字と札はたわませない。左側は堕ち度と損失、右側は現在値と濃さのために空ける。
export function drawTubeReadout(g, tube, state, x, y, font) {
  const { limit, reading, mp, maxMp, fx } = state;
  const color = limit ? '#ff98cc' : '#8edcff';
  const text = (str, xx, yy, size, fill, maxW) => {
    g.font = `bold ${size}px ${font}`;
    g.strokeText(str, xx, yy, maxW);
    g.fillStyle = fill;
    g.fillText(str, xx, yy, maxW);
  };
  g.save();
  g.lineJoin = 'round';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.strokeStyle = 'rgba(11, 6, 24, 0.96)';
  g.lineWidth = 3.5;
  text(limit ? '限界ゲージ' : '我慢', x, y, 13, color, 98);
  text(limit ? `${reading} / 100` : `${Math.round(mp)} / ${maxMp}`, x, y + 18, 15, '#f8faff', 110);

  if (limit && tube.h > 80) {
    g.textAlign = 'right';
    for (const remaining of marks) {
      const yy = tube.y - T.rim + (tube.h + 2 * T.rim) * remaining;
      text(String(Math.round(100 * (1 - remaining))), tube.x - T.rim - 9, yy, 11, '#ffe4af', 20);
    }
  }
  const hit = fx.pops[0];
  if (hit) {
    const u = hit.t / T.popLife;
    const yy = tube.y + (1 - hit.ratio) * tube.h - 7 - 13 * u;
    const xx = tube.x - T.rim - tube.bulge - 5;
    g.textAlign = 'right';
    g.globalAlpha *= clamp01((1 - u) * 3);
    text(`-${Math.round(hit.n)}`, xx, yy, 16 + 3 * clamp01(1 - hit.t / 0.16), '#caf2ff', Math.max(36, xx - 42));
  }
  g.restore();
}
