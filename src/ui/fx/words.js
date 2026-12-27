// File: src/ui/fx/words.js
// 戦闘の演出（ui/battleFx.js）：言葉：大きな文字・オノマトペ・吹き出し
import { easeOut } from './ease.js';
import { drawOnoma, onomaPose } from '../onoma.js';
import { roundRect } from '../drawKit.js';

export function drawCallout(g, it, t) {
  const pop = it.age < 0.14 ? 0.4 + (it.age / 0.14) * 0.9 : 1.3 - 0.3 * Math.min(1, (it.age - 0.14) / 0.12);
  const rise = it.rise * easeOut(t);
  if (it.onoma) {   // オノマトペらしい言葉（2026-12-16）：桃色のオノマトペの書体で
    drawOnoma(g, it.text, it.x, it.y - rise, { size: it.size, alpha: Math.max(0, Math.min(1, (1 - t) / 0.3)) * (it.dim ?? 1), scale: pop, rot: Math.sin(it.age * 9) * it.wobble });
    return;
  }
  g.save();
  g.translate(it.x, it.y - rise);
  g.rotate(Math.sin(it.age * 9) * it.wobble);
  g.scale(pop, pop);
  g.globalAlpha = Math.max(0, Math.min(1, (1 - t) / 0.3)) * (it.dim ?? 1);
  g.font = it.font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 7;
  g.strokeStyle = 'rgba(30, 6, 26, 0.92)';
  g.strokeText(it.text, 0, 0);
  g.shadowColor = it.color;
  g.shadowBlur = 16;
  g.fillStyle = it.color;
  g.fillText(it.text, 0, 0);
  g.shadowBlur = 0;
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  g.strokeText(it.text, 0, 0);
  g.restore();
}

/** オノマトペ（2026-12-16。fx の type: 'onoma'）：技の拍ごと・金的・もみほぐし */
export function drawOnomaItem(g, it) {
  if (it.age < 0) return;
  const p = onomaPose(it.age, it.life, it.rise);
  drawOnoma(g, it.text, it.x, it.y + p.dy, { size: it.size, strong: it.strong, alpha: p.alpha * (it.dim ?? 1), scale: p.scale, rot: it.rot });
}

// 吹き出しの文字送り（2026-11-30）：左から右へ、1 秒に BUBBLE_CPS 文字。出たばかりの文字は、ふわっと浮かぶ
export const BUBBLE_CPS = 20;
export function drawBubble(g, it, t) {
  const pop = it.age < 0.12 ? 0.6 + (it.age / 0.12) * 0.4 : 1;
  g.save();
  g.translate(it.x, it.y - 6 * easeOut(Math.min(1, it.age / 0.3)));
  g.scale(pop, pop);
  g.globalAlpha = Math.max(0, Math.min(1, (1 - t) / 0.18)) * (it.dim ?? 1);
  g.font = it.font;
  const w = Math.min(it.maxW, g.measureText(it.text).width) + 26;
  const h = Math.max(34, Math.round((it.px ?? 17) * 2));
  const paper = 'rgba(255, 250, 253, 0.95)';
  roundRect(g, -w / 2, -h - 12, w, h, 14);
  g.fillStyle = paper;
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = it.color;
  g.stroke();
  g.beginPath();
  g.moveTo(-8, -13.5);
  g.lineTo(0, 0);
  g.lineTo(8, -13.5);
  g.closePath();
  g.fillStyle = paper;
  g.fill();
  g.beginPath();
  g.moveTo(-8, -12);
  g.lineTo(0, 0);
  g.lineTo(8, -12);
  g.stroke();
  g.fillStyle = '#3a1834';
  g.textBaseline = 'middle';
  const chars = [...String(it.text ?? '')];
  const shown = it.age * BUBBLE_CPS;
  if (shown >= chars.length) {
    g.textAlign = 'center';
    g.fillText(it.text, 0, -h / 2 - 12, it.maxW);
  } else {
    // 吹き出しの大きさは最初から全文ぶん。文字は左端から順に（長い文は、全文の幅で縮めたまま）
    const full = g.measureText(it.text).width;
    const sx = full > it.maxW ? it.maxW / full : 1;
    g.save();
    g.translate(-Math.min(full, it.maxW) / 2, -h / 2 - 12);
    g.scale(sx, 1);
    g.textAlign = 'left';
    const n = Math.floor(shown);
    const done = chars.slice(0, n).join('');
    g.fillText(done, 0, 0);
    if (n < chars.length) {
      const f = shown - n;
      g.globalAlpha *= f;
      g.fillText(chars[n], g.measureText(done).width, 3 * (1 - f));
    }
    g.restore();
  }
  g.restore();
}
