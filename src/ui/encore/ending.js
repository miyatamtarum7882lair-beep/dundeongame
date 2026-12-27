// File: src/ui/encore/ending.js
// 「おかわりの誘い」の終わり（2026-12-27）：応じたら、ふたつの半分が合わさって、ひとつのハートに。離れたら、糸が切れて、花びらになる
import { clamp01, easeInOut } from '../../core/util.js';
import { heart, roundHeartPath } from '../drawKit.js';
import { strokeThread, threadPoint } from './stage.js';

export const ENDING_SEC = { accept: 1.4, timeout: 1.4, refuse: 1.8 };

/** 字（ふちどりつき） */
function label(g, text, x, y, size, color, font) {
  g.font = `900 ${size}px ${font}`;
  g.lineJoin = 'round';
  g.lineWidth = size * 0.24;
  g.strokeStyle = 'rgba(34, 4, 34, 0.92)';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/** 応じた（流された）：半分ずつのハートが、寄って、ひとつに */
function drawJoin(g, { t, girl, hero, color, title, sub, font }) {
  const c = { x: (girl.x + hero.x) / 2, y: (girl.y + hero.y) / 2 + 6 };
  const k = easeInOut(clamp01(t / 0.38));
  const pop = t < 0.38 ? 1 : 1 + 0.22 * Math.exp(-(t - 0.38) * 7);
  const fade = 1 - clamp01((t - 1.1) / 0.3);
  const base = g.globalAlpha;
  const S = 46 * pop;
  for (const [side, from, col] of [[girl.x <= hero.x ? -1 : 1, girl, color], [girl.x <= hero.x ? 1 : -1, hero, '#ffd6ec']]) {
    const x = from.x + (c.x - from.x) * k;
    const y = from.y + (c.y - from.y) * k;
    g.save();
    g.globalAlpha = base * fade * clamp01(t / 0.12);
    g.beginPath();
    g.rect(side < 0 ? x - S * 2 : x, y - S * 2, S * 2, S * 4);
    g.clip();
    g.fillStyle = k >= 1 ? '#ff4fa3' : col;
    roundHeartPath(g, x, y, S);
    g.fill();
    g.restore();
  }
  if (t > 0.38) {   // 合わさった所から、輪がひとつ
    g.globalAlpha = base * fade * 0.8;
    g.strokeStyle = '#ffd6ec';
    g.lineWidth = 3;
    roundHeartPath(g, c.x, c.y, S + 90 * (t - 0.38));
    g.stroke();
    g.globalAlpha = base * fade;
    label(g, title, c.x, c.y + 104, 32, '#ff9fd0', font);
    if (sub) label(g, sub, c.x, c.y + 136, 17, '#ffd6ec', font);
  }
}

/** 離れた：糸がまん中で切れて、両はしへ戻る。花びらが散る */
function drawSnap(g, { t, girl, hero, color, title, sub, font }) {
  const base = g.globalAlpha;
  const fade = 1 - clamp01((t - 1.4) / 0.4);
  const back = easeInOut(clamp01(t / 0.5));
  g.globalAlpha = base * (1 - back);
  strokeThread(g, girl, hero, 6 + 40 * back, { color: '#ffb8dc', glow: color, width: 2.4, from: 0, to: 0.5 * (1 - back) });
  strokeThread(g, girl, hero, 6 + 40 * back, { color: '#d3e2ff', glow: '#8fb8ff', width: 2.4, from: 1 - 0.5 * (1 - back), to: 1 });
  const m = threadPoint(girl, hero, 6, 0.5);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.39996;
    const r = (30 + (i % 4) * 16) * (1 - Math.exp(-t * 3));
    g.globalAlpha = base * fade * 0.9;
    g.fillStyle = i % 3 ? '#ff8fc6' : '#cfe0ff';
    heart(g, m.x + Math.cos(a) * r, m.y + Math.sin(a) * r * 0.7 + 46 * t * t, 5 + (i % 3) * 2);
  }
  g.globalAlpha = base * fade * clamp01(t / 0.15);
  const y = Math.max(girl.y, hero.y) + 110;
  label(g, title, m.x, y, 30, '#e6f0ff', font);
  if (sub) label(g, sub, m.x, y + 32, 17, '#bcd6ff', font);
}

export function drawEncoreEnding(g, end) {
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (end.answer === 'refuse') drawSnap(g, end);
  else drawJoin(g, end);
  g.restore();
}
