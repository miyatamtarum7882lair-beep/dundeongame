// File: src/ui/hud/tip.js
// 画面の印（スキル・レリック・状態）にカーソルを合わせたときの説明の札（2026-12-27）。キャンバスに描く
//   前は、スキルの枠と状態の印で、同じ札を別々に組んでいて、字も 12px と小さかった
import { wrapText } from '../drawKit.js';

/**
 * @param {CanvasRenderingContext2D} g
 * @param {object} o
 * @param {string} o.font
 * @param {number} [o.k]      大きさ（uiKit の hudScaleOf）
 * @param {string} o.color    ふちと題の色
 * @param {string} o.title
 * @param {string} [o.sub]    題の下の 1 行（いま使えるか・段階）
 * @param {string} [o.subColor]
 * @param {string|string[]} [o.text] 説明（配列なら、行ごとに）
 * @param {number} o.width    画面の幅（はみ出さないように）
 * @param {{ x: number, y: number, w: number, h: number }} o.at 合わせたもの
 * @param {'below'|'above'} [o.side]
 * @param {boolean} [o.center] 合わせたものの真ん中にそろえる（ふつうは、左にそろえる）
 */
export function drawTip(g, { font, k = 1, color, title, sub = '', subColor = '#ffd6ec', text = [], width, at, side = 'below', center = false }) {
  const px = (n) => Math.round(n * k);
  const F = { title: `bold ${px(18)}px ${font}`, sub: `bold ${px(14)}px ${font}`, text: `${px(15)}px ${font}` };
  g.save();
  g.font = F.text;
  const lines = [text].flat().filter(Boolean).flatMap((t) => wrapText(g, String(t), px(400)));
  let w = Math.max(0, ...lines.map((l) => g.measureText(l).width));
  if (sub) { g.font = F.sub; w = Math.max(w, g.measureText(sub).width); }
  g.font = F.title;
  w = Math.max(w, g.measureText(title).width) + px(28);
  const LH = px(22);
  const subH = sub ? px(22) : 0;
  const h = px(38) + subH + (lines.length ? lines.length * LH + px(8) : 0);
  const x = Math.round(Math.min(width - 8 - w, Math.max(8, center ? at.x + at.w / 2 - w / 2 : at.x)));
  const y = Math.round(side === 'below' ? at.y + at.h + px(8) : at.y - h - px(8));
  g.fillStyle = 'rgba(24, 8, 26, 0.96)';
  g.beginPath();
  g.roundRect(x, y, w, h, px(9));
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.stroke();
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(title, x + px(14), y + px(20));
  if (sub) { g.font = F.sub; g.fillStyle = subColor; g.fillText(sub, x + px(14), y + px(20) + subH); }
  g.font = F.text;
  g.fillStyle = '#ffffff';
  lines.forEach((l, i) => g.fillText(l, x + px(14), y + px(46) + subH + i * LH));
  g.restore();
}
