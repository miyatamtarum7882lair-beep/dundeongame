// File: src/ui/heroStatsHud.js
// 左の HUD：攻撃力と、部位の耐性（-100〜100）（2026-12-12）。経験値の濃さの管の下に描く。
//   耐性は縦のゲージ 5 本：0 が真ん中。プラスは上へ（青緑）、マイナスは下へ（桃色。吸われやすい）
//   搾り取りの演出（ui/statSqueezeFx.js）でゲージを取り出している間は、その場所は空く（out）
import { ATTRS } from '../data/enemies.js';
import { TRAIN_PARTS } from '../battle/heroTrain.js';

const W = 150;
const TOP = 26;       // 攻撃力の行
const COL = 26;       // ゲージ 1 本の幅（すき間こみ）
const GW = 10;        // ゲージの太さ
const GH = 64;        // ゲージの高さ

/** ゲージ 1 本を描く（演出からも使う）。cx：中心・top：上端・h：高さ・r：耐性・fill：0〜1 の見た目の残り（省略で r どおり） */
export function drawResistGauge(g, { cx, top, w = GW, h = GH, r, color, alpha = 1 }) {
  const mid = top + h / 2;
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.beginPath();
  g.roundRect(cx - w / 2, top, w, h, w / 2);
  g.fill();
  const len = (Math.min(100, Math.abs(r)) / 100) * (h / 2);
  g.fillStyle = r >= 0 ? '#7fe0d0' : '#ff6fa8';
  if (r >= 0) g.fillRect(cx - w / 2 + 1, mid - len, w - 2, len);
  else g.fillRect(cx - w / 2 + 1, mid, w - 2, len);
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.beginPath();
  g.roundRect(cx - w / 2, top, w, h, w / 2);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.fillRect(cx - w / 2 - 2, mid - 0.5, w + 4, 1);
  g.restore();
}

export const resistText = (r) => (r > 0 ? `+${r}` : String(r));
export const resistTextColor = (r) => (r > 0 ? '#bff3ea' : r < 0 ? '#ff9fd0' : '#d8c8e0');

/**
 * @param {CanvasRenderingContext2D} g
 * @param {{ x: number, y: number, atk: number, resistOf: (attr: string) => number, font: string, out?: Set<string> }} o
 * @returns {{ atk: object, resist: Record<string, object> }} 取り出しの演出が使う、それぞれの場所（この関数の座標）
 */
export function drawHeroStats(g, { x, y, atk, resistOf, font, out = new Set() }) {
  const h = TOP + 14 + GH + 18 + 6;
  const slots = { atk: { x: x + 8, y: y + 4, w: W - 16, h: 20 }, resist: {} };
  g.save();
  g.fillStyle = 'rgba(20, 8, 26, 0.62)';
  g.strokeStyle = 'rgba(255, 159, 208, 0.35)';
  g.lineWidth = 1;
  g.beginPath();
  g.roundRect(x, y, W, h, 8);
  g.fill();
  g.stroke();
  g.textBaseline = 'middle';
  // 攻撃力
  const ay = y + 14;
  g.globalAlpha = out.has('atk') ? 0.25 : 1;
  g.font = `bold 12px ${font}`;
  g.fillStyle = '#d8c8e0';
  g.textAlign = 'left';
  g.fillText('攻撃力', x + 8, ay);
  g.font = `bold 14px ${font}`;
  g.fillStyle = '#ffd36b';
  g.textAlign = 'right';
  g.fillText(String(Math.round(atk)), x + W - 8, ay);
  g.globalAlpha = 1;
  // 耐性：縦のゲージ 5 本
  const x0 = x + (W - COL * TRAIN_PARTS.length) / 2 + COL / 2;
  const vy = y + TOP + 6;
  const top = vy + 10;
  TRAIN_PARTS.forEach((a, i) => {
    const A = ATTRS[a];
    const cx = x0 + i * COL;
    const r = Math.max(-100, Math.min(100, Math.round(resistOf(a) ?? 0)));
    slots.resist[a] = { cx, top, w: GW, h: GH, r };
    g.textAlign = 'center';
    if (out.has(`resist.${a}`)) {   // 取り出されている：空の枠
      g.setLineDash([3, 3]);
      g.strokeStyle = `${A.color}99`;
      g.beginPath();
      g.roundRect(cx - GW / 2, top, GW, GH, GW / 2);
      g.stroke();
      g.setLineDash([]);
    } else {
      g.font = `bold 11px ${font}`;
      g.fillStyle = resistTextColor(r);
      g.fillText(resistText(r), cx, vy);
      drawResistGauge(g, { cx, top, r, color: A.color });
    }
    g.font = `bold 12px ${font}`;
    g.fillStyle = A.color;
    g.fillText(A.label, cx, top + GH + 10);
  });
  g.restore();
  return slots;
}
