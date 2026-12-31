// File: src/ui/hud/heroBars.js
// 左上には魔力だけを残す。我慢は左下の管の縁に描く。
//   減ったときの演出は ui/hudBarFx.js（同じ置き場所 HERO_BARS を使う）
import { clamp01 } from '../../core/util.js';

export const HERO_BARS = { mana: { x: 16, y: 10, w: 206, h: 38 } };
export const HERO_BARS_BOTTOM = Math.max(...Object.values(HERO_BARS).map((r) => r.y + r.h));

function drawBar(g, r, ratio, color, label, value, font) {
  g.save();
  g.fillStyle = 'rgba(12, 6, 18, 0.78)';
  g.beginPath();
  g.roundRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 5);
  g.fill();
  g.fillStyle = color;
  g.fillRect(r.x, r.y, r.w * clamp01(ratio), r.h);
  g.fillStyle = 'rgba(255, 255, 255, 0.2)';   // 上半分の、うすい明るさ（丸み）
  g.fillRect(r.x, r.y, r.w * clamp01(ratio), Math.round(r.h * 0.4));
  g.font = `bold 16px ${font}`;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 3.5;
  g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  g.fillStyle = '#ffffff';
  const y = r.y + r.h / 2 + 1;
  for (const [align, text, x] of [['left', label, r.x + 6], ['right', value, r.x + r.w - 6]]) {
    g.textAlign = align;
    g.strokeText(text, x, y);
    g.fillText(text, x, y);
  }
  g.restore();
}

export function drawHeroBars(g, hero, { B }) {
  drawBar(g, HERO_BARS.mana, hero.mana / hero.maxMana, '#8851db', '魔力', `${hero.mana}/${hero.maxMana}`, B.ui.fontFamily);
}
