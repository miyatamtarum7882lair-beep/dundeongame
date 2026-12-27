// File: src/ui/view/unitAuras.js
// キャラのまわりの光と印：完全体・エリート・見張りの目・収穫の冠・構えの印
import { pixelHeart } from './groundKit.js';
import { LINEAGES, lineageOf } from '../../data/lineages.js';

export function unitBox(unit, q, B) {
  const T = B.tile.size * q.s;
  let rx = 2.5, up = 3.6, down = 1.2;
  if (unit.speciesId === 'peachGal') { const r = (B.girls?.peachGal?.aura?.r ?? 2) + 1; rx = Math.max(rx, r); up = Math.max(up, r); down = Math.max(down, r); }
  return [q.x - rx * T, q.y - up * T, q.x + rx * T, q.y + down * T];
}

export function drawPerfectAura(g, x, y, h, time, seed) {
  g.save();
  const beat = 0.5 + 0.5 * Math.sin(time * 3 + seed);
  for (const [r, col, dir] of [[34 + 4 * beat, '#ffd36b', 1], [26 + 3 * beat, '#ff4fa3', -1]]) {
    g.strokeStyle = col;
    g.globalAlpha = 0.75;
    g.lineWidth = 2.5;
    g.setLineDash([6, 4]);
    g.lineDashOffset = dir * time * 30;
    g.beginPath();
    g.ellipse(x, y - 2, r, r * 0.38, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.setLineDash([]);
  for (let i = 0; i < 6; i++) {
    const u = (time * 0.5 + i / 6) % 1;
    const px = x + Math.sin(i * 2.1 + time) * 18;
    const py = y - 6 - u * h * 0.9;
    g.globalAlpha = 0.8 * Math.sin(Math.PI * u);
    g.fillStyle = i % 2 ? '#ffd36b' : '#ff9fd0';
    g.beginPath();
    g.arc(px, py, 2.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/**
 * 女の子ごとの見た目の印。ももちゃん：まわりの甘い匂いのもや
 */
export function drawGirlGlow(g, unit, x, y, run, time, B) {
  if (unit.heroPower) drawHeroPower(g, unit.heroPower, x, y, time, B, unit.id);
  if (unit.harvestCrown) drawHarvestCrown(g, x, y, time, B, unit.id);   // 収穫祭の女王
  if (unit.plumpWatching) drawWatchEye(g, x, y, time, B, unit.id);      // むちむちギャルの見物
  if (unit.stanceMark) drawStanceMark(g, unit.stanceMark, x, y, time, B);
  // 2026-12-10：強い技の予告（windupMark）は、足もとの赤い輪を出さない（プレイヤーの番に、敵の下に赤い丸が出て紛らわしい）。頭の上の札だけで知らせる
  if (unit.unique) {
    // ユニーク：足元に金の輪（ゆっくり回る、二重の輪）
    const T = B.tile.size;
    g.save();
    g.globalAlpha = 0.7 + 0.2 * Math.sin(time * 2.4 + unit.id);
    g.strokeStyle = '#ffd36b';
    g.lineWidth = 2.5;
    g.setLineDash([6, 4]);
    g.lineDashOffset = -time * 14;
    g.beginPath();
    g.ellipse(x, y - 4, T * 0.46, T * 0.2, 0, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha *= 0.6;
    g.beginPath();
    g.ellipse(x, y - 4, T * 0.36, T * 0.15, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
  if (unit.speciesId === 'peachGal') {
    // ももちゃん：まわりに、いつも甘い匂いのもや（ピンク）
    const T = B.tile.size;
    const r = (B.girls.peachGal.aura.r + 0.5) * T;
    g.save();
    const grad = g.createRadialGradient(x, y - 10, T * 0.3, x, y - 10, r);
    grad.addColorStop(0, 'rgba(255,159,200,0.28)');
    grad.addColorStop(1, 'rgba(255,159,200,0)');
    g.globalAlpha = 0.75 + 0.25 * Math.sin(time * 1.6 + unit.id);
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y - 10, r, r * 0.7, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    return;
  }
  void run;
}

/**
 * 勇者の力の印（2026-11-23。combatAftermath）：主人公から移った力が、その子に宿っている。足元の金の輪と、まわりを回る金の火の粉
 *   p = { left：残りのターン, k：強さ }
 */
/** むちむちギャルの見物：頭の上の、ハートの瞳の目（見ているあいだ） */
function drawWatchEye(g, x, y, time, B, seed = 0) {
  const T = B.tile.size;
  const cx = x;
  const cy = y - T * 1.5 + Math.sin(time * 2 + seed) * 2;
  const open = 0.75 + 0.25 * Math.sin(time * 1.3 + seed);
  g.save();
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#ff7ac8';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(cx, cy, 11, 7 * open, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // ハートの瞳
  g.fillStyle = '#ff4f9a';
  g.beginPath();
  g.moveTo(cx, cy + 3);
  g.bezierCurveTo(cx - 6, cy - 1, cx - 3, cy - 6, cx, cy - 2.5);
  g.bezierCurveTo(cx + 3, cy - 6, cx + 6, cy - 1, cx, cy + 3);
  g.fill();
  g.restore();
}

/** 収穫祭の女王：頭の上の金の王冠（ゆれる・きらめく） */
function drawHarvestCrown(g, x, y, time, B, seed = 0) {
  const T = B.tile.size;
  const cx = x;
  const cy = y - T * 1.45 + Math.sin(time * 2.2 + seed) * 2;
  g.save();
  g.shadowColor = '#ffd36b';
  g.shadowBlur = 8;
  g.fillStyle = '#ffd36b';
  g.beginPath();
  g.moveTo(cx - 10, cy + 6);
  g.lineTo(cx - 10, cy - 3);
  g.lineTo(cx - 5, cy + 1);
  g.lineTo(cx, cy - 7);
  g.lineTo(cx + 5, cy + 1);
  g.lineTo(cx + 10, cy - 3);
  g.lineTo(cx + 10, cy + 6);
  g.closePath();
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = '#ff6fa8';
  g.beginPath(); g.arc(cx, cy + 2, 2, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 0.5 + 0.5 * Math.sin(time * 5 + seed);
  g.fillStyle = '#ffffff';
  g.fillRect(cx + 6, cy - 6, 2, 2);
  g.restore();
}

function drawHeroPower(g, p, x, y, time, B, seed = 0) {
  const T = B.tile.size;
  const fade = Math.min(1, p.left / 2);
  const k = 0.6 + 0.4 * (p.k ?? 0.5);
  g.save();
  g.globalAlpha = (0.55 + 0.25 * Math.sin(time * 3 + seed)) * fade;
  g.strokeStyle = '#ffd36b';
  g.lineWidth = 2.5;
  g.shadowColor = '#ffd36b';
  g.shadowBlur = 10;
  g.beginPath();
  g.ellipse(x, y - 4, T * 0.5 * k, T * 0.21 * k, 0, 0, Math.PI * 2);
  g.stroke();
  const n = 5 + Math.round(3 * (p.k ?? 0.5));
  for (let i = 0; i < n; i++) {
    const a = time * 1.8 + (i / n) * Math.PI * 2 + seed;
    const r = T * 0.48 * k;
    const px = x + Math.cos(a) * r;
    const py = y - 10 - B.tile.spriteH * 0.35 + Math.sin(a) * r * 0.45 - ((time * 26 + i * 13) % 30);
    g.globalAlpha = (0.5 + 0.5 * Math.sin(time * 6 + i)) * fade;
    g.fillStyle = i % 2 ? '#fff3c4' : '#ffd36b';
    g.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3);
  }
  g.restore();
}

/**
 * 構えの印（2026-11-22。お尻お姉さん）：足元に脈打つ紫の盾の輪、頭の上に「構え」の札と、残りのターン・返された回数。
 *   mark = { color, title, sub, left, count, max, warn }。warn：主人公が隣にいる（いま叩くと、返される）
 */
function drawStanceMark(g, m, x, y, time, B) {
  const T = B.tile.size;
  const beat = 0.5 + 0.5 * Math.sin(time * (m.warn ? 9 : 4));
  g.save();
  // 足元：二重の輪と、内側の光
  const grad = g.createRadialGradient(x, y - 6, 2, x, y - 6, T * 0.62);
  grad.addColorStop(0, `${m.color}55`);
  grad.addColorStop(1, `${m.color}00`);
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(x, y - 6, T * 0.62, T * 0.28, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = m.warn ? '#ff3d6e' : m.color;
  g.lineWidth = 3 + 2 * beat;
  g.globalAlpha = 0.65 + 0.35 * beat;
  g.beginPath();
  g.ellipse(x, y - 6, T * (0.5 + 0.06 * beat), T * (0.22 + 0.03 * beat), 0, 0, Math.PI * 2);
  g.stroke();
  // 頭の上の札は、ui/intentBadges.js の drawStanceCards（名前・予告の札の上に、重ならないように）
  g.restore();
}

// スキルツリーの魔性：ピンクと金の二重の輪、立ちのぼる光、まわりを回るハート
export function drawCompleteAura(g, x, y, h, time, seed, front) {
  g.save();
  const beat = 0.5 + 0.5 * Math.sin(time * 2.6 + seed);
  if (!front) {
    for (const [r, color, w] of [[30 + 5 * beat, 'rgba(255, 79, 163, ', 3], [22 + 3 * beat, 'rgba(255, 211, 107, ', 2]]) {
      g.save();
      g.translate(x, y - 2);
      g.scale(1, 0.36);
      g.strokeStyle = color + (0.6 + 0.35 * beat).toFixed(3) + ')';
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    const grad = g.createLinearGradient(0, y, 0, y - h * (1.25 + 0.1 * beat));
    grad.addColorStop(0, 'rgba(255, 79, 163, 0.55)');
    grad.addColorStop(0.5, 'rgba(184, 92, 255, 0.28)');
    grad.addColorStop(1, 'rgba(255, 79, 163, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y - h * 0.5, 38 + 4 * beat, h * 0.66, 0, 0, Math.PI * 2);
    g.fill();
  } else {
    // まわりを回るハート（手前の半周だけ、キャラの前に）
    for (let i = 0; i < 4; i++) {
      const a = time * 1.4 + (i / 4) * Math.PI * 2 + seed;
      if (Math.sin(a) < 0) continue;
      g.globalAlpha = 0.85;
      g.fillStyle = i % 2 ? '#ffd36b' : '#ff4fa3';
      pixelHeart(g, x + Math.cos(a) * 30, y - h * 0.45 + Math.sin(a) * 9, 2);
    }
    // 立ちのぼるハートの粒
    for (let i = 0; i < 6; i++) {
      const ph = (time * 0.45 + i / 6 + seed * 0.17) % 1;
      g.globalAlpha = (1 - ph) * 0.8;
      g.fillStyle = i % 2 ? '#ffd6ec' : '#ff7ac0';
      pixelHeart(g, x + Math.sin(i * 2.3 + time * 2) * (10 + 12 * (1 - ph)), y - 6 - ph * h * 1.15, 1);
    }
  }
  g.restore();
}

/** 生まれつきのエリート（最後のステージ。全員にオーラがある）は、系統の色のオーラ（docs/final-girls/design.md 1 章）。ほかは null（金色） */
export function eliteTint(u) {
  if (!u.elite?.native) return null;
  const m = /^#([0-9a-f]{6})$/i.exec(LINEAGES[lineageOf(u.speciesId)]?.color ?? '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, hex: '#' + m[1] };
}

export function drawEliteAura(g, x, y, h, time, seed, front, tint = null) {
  const rgba = (a) => (tint ? `rgba(${tint.r}, ${tint.g}, ${tint.b}, ${a})` : null);
  g.save();
  const beat = 0.5 + 0.5 * Math.sin(time * 3.2 + seed);
  if (!front) {
    // 足元の輪
    g.save();
    g.translate(x, y - 2);
    g.scale(1, 0.36);
    g.strokeStyle = rgba((0.55 + 0.35 * beat).toFixed(3)) ?? `rgba(255, 211, 107, ${(0.55 + 0.35 * beat).toFixed(3)})`;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, 26 + 4 * beat, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    // 立ちのぼる光（下ほど濃い）
    for (let i = 0; i < 2; i++) {
      const w = (i ? 24 : 34) + 3 * beat;
      const grad = g.createLinearGradient(0, y, 0, y - h * (1.15 + 0.1 * beat));
      grad.addColorStop(0, i ? 'rgba(255, 120, 200, 0.7)' : rgba(0.7) ?? 'rgba(255, 211, 107, 0.7)');
      grad.addColorStop(0.6, i ? 'rgba(255, 79, 163, 0.32)' : rgba(0.3) ?? 'rgba(255, 190, 90, 0.3)');
      grad.addColorStop(1, 'rgba(255, 79, 163, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(x, y - h * 0.5, w, h * 0.62, 0, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    // 火の粉：足元から頭の上へ、ゆらめきながら
    for (let i = 0; i < 9; i++) {
      const ph = (time * 0.55 + i / 9 + seed * 0.13) % 1;
      const px = x + Math.sin(i * 2.1 + time * 2.4) * (12 + 10 * (1 - ph));
      const py = y - 4 - ph * h * 1.1;
      g.globalAlpha = (1 - ph) * 0.85;
      g.fillStyle = i % 3 ? tint?.hex ?? '#ffd36b' : '#ff7ac0';
      const s = i % 3 ? 2 : 3;
      g.fillRect(Math.round(px), Math.round(py), s, s);
    }
  }
  g.restore();
}
