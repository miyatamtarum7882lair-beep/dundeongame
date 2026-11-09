// 永続デバフの欄。負け癖（敵ごと）と耐性は、図鑑・メニューで確認する
import { CONDITIONS, STAGE5_NAMES } from '../data/conditioning.js';

const ALLY_NAMES = { mage: '魔法使い', priest: '僧侶' };
// 汎用デバフの 5 段階目（最終段階）の特別な名前
export const HABIT_STAGE5_NAMES = {
  fall: '腰砕けの常習',
  touch: '触れずにいられない手',
  beg: '命乞いの常連',
  ally_mage: '魔法使いを差し出す癖',
  ally_priest: '僧侶を差し出す癖',
  levelLeak: '零れ続ける経験'
};
const DEEPEN_SEC = 2.4;
const deepened = new Map();   // デバフID → 深まった時刻（clock.time）

// 永続デバフが深まったことを、欄の演出で知らせる
export function markDebuffDeepen(id, time) {
  deepened.set(id, time);
}

function parseHex(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a, b, t) {
  const from = parseHex(a);
  const to = parseHex(b);
  return `rgb(${from.map((value, i) => Math.round(value + (to[i] - value) * t)).join(', ')})`;
}

export function collectDebuffs(persistent, B) {
  const d = persistent.debuffs;
  const H = B.habit;
  const list = [];
  // stage / max：ハートを重ねて、何段階までいったか見せる。最終段階（5）は特別な表示
  const push = (id, label, stage, max) => {
    if (!(stage > 0)) return;
    const final = stage >= 5 && stage >= max;
    const name = final && HABIT_STAGE5_NAMES[id] ? HABIT_STAGE5_NAMES[id] : label;
    list.push({ id, label: name, stage, max, final, strength: Math.min(1, stage / max) });
  };

  // 敵ごとの負け癖は図鑑・回想部屋で、属性の耐性はメニューの「ステータス」で確認する（この欄には出さない）
  push('fall', '転倒癖', d.fallHabit.stage, H.fallMax);
  push('touch', '接触の記憶', d.touchHabit.stage, H.touchMax);
  push('beg', '命乞い癖', d.beggingHabit.stage, H.beggingMax);
  push('levelLeak', 'レベル漏れ癖', d.levelLeakHabit?.stage ?? 0, H.levelLeakMax);
  for (const [id, stage] of Object.entries(d.allyTarget)) {
    push(`ally_${id}`, `${ALLY_NAMES[id] ?? id}狙われ癖`, stage, H.allyTargetMax);
  }
  // 蓄積デバフの永続段階（I〜V。V はその子ならではの名前）
  for (const [id, st] of Object.entries(persistent.conditioning ?? {})) {
    if (!CONDITIONS[id] || !(st?.stage > 0)) continue;
    push(`cond:${id}`, st.stage >= 5 ? (STAGE5_NAMES[id] ?? CONDITIONS[id].name) : CONDITIONS[id].name, st.stage, B.conditioning.maxStage);
  }
  return list.sort((a, b) => (b.final - a.final) || (b.strength - a.strength)).slice(0, B.debuffPanel.maxRows);
}

function roundedRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

function fitLabel(g, label, maxWidth) {
  if (g.measureText(label).width <= maxWidth) return label;
  let text = label;
  while (text.length > 1 && g.measureText(`${text}…`).width > maxWidth) text = text.slice(0, -1);
  return `${text}…`;
}

function drawHeart(g, x, y, size, color) {
  g.save();
  g.translate(x, y);
  g.scale(size / 18, size / 18);
  g.beginPath();
  g.moveTo(0, 7);
  g.bezierCurveTo(-2, 5, -9, 0, -9, -4);
  g.bezierCurveTo(-9, -10, -2, -11, 0, -5);
  g.bezierCurveTo(2, -11, 9, -10, 9, -4);
  g.bezierCurveTo(9, 0, 2, 5, 0, 7);
  g.closePath();
  g.shadowColor = 'rgba(255, 40, 175, 0.65)';
  g.shadowBlur = 4;
  g.fillStyle = color;
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(255, 235, 248, 0.68)';
  g.lineWidth = 0.8;
  g.stroke();
  g.restore();
}

function drawHeartOutline(g, x, y, size, color) {
  g.save();
  g.translate(x, y);
  g.scale(size / 18, size / 18);
  g.beginPath();
  g.moveTo(0, 7);
  g.bezierCurveTo(-2, 5, -9, 0, -9, -4);
  g.bezierCurveTo(-9, -10, -2, -11, 0, -5);
  g.bezierCurveTo(2, -11, 9, -10, 9, -4);
  g.bezierCurveTo(9, 0, 2, 5, 0, 7);
  g.closePath();
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
}

// 軽いものは枠だけが透けて見え、重くなるほどピンクが濃くなり、縁から色がにじみ出す
function drawChip(g, item, x, y, cfg, index, font, time, animate) {
  const { chipW: w, chipH: h } = cfg;
  const s = item.strength;
  const t = animate ? time : 0;
  const ease = s * s * (3 - 2 * s);
  const since = deepened.has(item.id) ? time - deepened.get(item.id) : Infinity;
  if (since > DEEPEN_SEC) deepened.delete(item.id);
  const hit = since >= 0 && since <= DEEPEN_SEC ? since / DEEPEN_SEC : null;

  g.save();
  if (hit !== null) {
    // 深まった瞬間：欄がふくらみ、光の輪と色のにじみが外へ広がる
    const pop = 1 + 0.18 * Math.max(0, 1 - since / 0.35) * Math.sin(Math.min(1, since / 0.35) * Math.PI);
    g.translate(x + w / 2, y + h / 2);
    g.scale(pop, pop);
    g.translate(-(x + w / 2), -(y + h / 2));
    g.save();
    g.globalAlpha = 0.8 * (1 - hit);
    g.strokeStyle = '#ff2d86';
    g.shadowColor = '#ff2d86';
    g.shadowBlur = 18;
    g.lineWidth = 3;
    const grow = 4 + 26 * (1 - Math.pow(1 - hit, 2));
    roundedRect(g, x - grow, y - grow * 0.6, w + grow * 2, h + grow * 1.2, 10);
    g.stroke();
    g.shadowBlur = 0;
    // 色が外へにじみ広がっていく
    const spread = 8 + 30 * Math.sqrt(hit);
    const bleed = g.createRadialGradient(x + w / 2, y + h / 2, h * 0.3, x + w / 2, y + h / 2, w / 2 + spread);
    bleed.addColorStop(0, 'rgba(255, 45, 134, 0.45)');
    bleed.addColorStop(1, 'rgba(255, 45, 134, 0)');
    g.globalAlpha = 1 - hit;
    g.fillStyle = bleed;
    g.beginPath();
    g.ellipse(x + w / 2, y + h / 2, w / 2 + spread, h / 2 + spread * 0.6, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // にじみ：重いほど、欄の縁から濃いピンクが外へ染み出していく（ゆっくり呼吸するように濃淡が変わる）
  if (s >= 0.2) {
    const blots = Math.ceil(s * 5);
    const color = ease > 0.5 ? '176, 0, 90' : '255, 79, 163';
    for (let i = 0; i < blots; i += 1) {
      const bx = x + 10 + ((i * 41 + index * 17) % Math.max(1, w - 20));
      const by = i % 2 === 0 ? y + h - 1 : y + 2;
      const breathe = 1 + 0.12 * Math.sin(t * 0.9 + i * 1.7 + index);
      const r = (5 + 9 * ease) * breathe;
      const grad = g.createRadialGradient(bx, by, 0, bx, by, r * 1.6);
      grad.addColorStop(0, `rgba(${color}, ${(0.22 + 0.4 * ease).toFixed(2)})`);
      grad.addColorStop(1, `rgba(${color}, 0)`);
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(bx, by, r * 1.6, r, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  // 最終段階（V）：濃い紅に、金色がかった光の縁と、流れる照り。外へ小さなハートが立ちのぼる
  if (item.final) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + index);
    g.save();
    g.shadowColor = `rgba(255, 200, 120, ${(0.5 + 0.4 * pulse).toFixed(2)})`;
    g.shadowBlur = 12 + 10 * pulse;
    roundedRect(g, x - 2, y - 2, w + 4, h + 4, 8);
    g.lineWidth = 2;
    g.strokeStyle = `rgba(255, 214, 150, ${(0.7 + 0.3 * pulse).toFixed(2)})`;
    g.stroke();
    g.restore();
    for (let i = 0; i < 3; i += 1) {
      const ph = (t * 0.6 + i / 3 + index * 0.13) % 1;
      g.save();
      g.globalAlpha = 0.7 * (1 - ph);
      drawHeart(g, x + 14 + ((i * 47 + index * 23) % Math.max(1, w - 28)), y - ph * 14, 7 + 3 * (1 - ph), '#ffb3d9');
      g.restore();
    }
  }
  // 本体。軽い：ほぼ透明 → 重い：濃い紅のゼリー
  const fillA = 0.08 + 0.82 * ease;
  const top = item.final ? '#c2006b' : mixHex('#ff9cd0', '#e0007a', ease);
  const bottom = item.final ? '#3d0024' : mixHex('#ff7ab8', '#7a0040', ease);
  g.shadowColor = `rgba(255, 0, 140, ${(0.15 + 0.55 * ease).toFixed(2)})`;
  g.shadowBlur = 2 + 14 * ease;
  const gradient = g.createLinearGradient(x, y, x, y + h);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  roundedRect(g, x, y, w, h, 6);
  g.globalAlpha = fillA;
  g.fillStyle = gradient;
  g.fill();
  g.shadowBlur = 0;

  // 重いものは、表面がゆっくり波打つ液のように見せる
  if (s > 0.35) {
    g.save();
    roundedRect(g, x, y, w, h, 6);
    g.clip();
    g.globalAlpha = 0.25 + 0.45 * ease;
    g.fillStyle = mixHex('#ff4fa3', '#b0005a', ease);
    g.beginPath();
    const level = y + h * (0.55 - 0.35 * ease);
    g.moveTo(x, y + h);
    for (let px = 0; px <= w; px += 6) {
      g.lineTo(x + px, level + Math.sin(px * 0.08 + t * 2.2 + index) * (2 + 2 * ease));
    }
    g.lineTo(x + w, y + h);
    g.closePath();
    g.fill();
    g.restore();
  }

  // 枠。軽いものは細く透けた線、重いものは光る濃いピンク
  g.globalAlpha = 0.35 + 0.65 * ease;
  g.lineWidth = 1 + 1.4 * ease;
  g.strokeStyle = mixHex('#ffc2e0', '#ff2d8f', ease);
  roundedRect(g, x, y, w, h, 6);
  g.stroke();

  // 上の縁の照り
  g.globalAlpha = 0.25 + 0.5 * ease;
  g.strokeStyle = 'rgba(255, 240, 250, 0.9)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x + 6, y + 2);
  g.lineTo(x + w - 8, y + 2);
  g.stroke();

  // ハート：段階の数だけ、少しずつ重ねて並べる（まだの段階は薄い輪郭）。何段階までいったかが分かる
  const max = Math.max(1, item.max ?? 5);
  const stage = Math.min(max, item.stage ?? Math.ceil(s * max));
  const hs = Math.min(14, h * 0.46);
  const step = hs * 0.58;
  const heartsW = hs + (max - 1) * step;
  const heartsX = x + w - 8 - heartsW + hs / 2;
  for (let i = 0; i < max; i += 1) {
    const hx = heartsX + i * step;
    const hy = y + h / 2 + 1;
    if (i >= stage) {
      drawHeartOutline(g, hx, hy, hs * 0.9, 'rgba(255, 214, 236, 0.45)');
      continue;
    }
    const beat = 1 + (item.final ? 0.16 * Math.max(0, Math.sin(t * 4 - i * 0.6)) : s > 0.5 ? 0.1 * Math.max(0, Math.sin(t * 5 + i)) : 0);
    g.globalAlpha = 0.65 + 0.35 * ease;
    const col = item.final ? (i === max - 1 ? '#ffffff' : mixHex('#ff2d86', '#b0005a', i / max)) : mixHex('#ffd6ec', '#ff6fb5', (i + 1) / max);
    drawHeart(g, hx, hy, hs * beat, col);
  }
  const heartCount = max;

  // 最終段階：斜めの照りが、ゆっくり流れる
  if (item.final) {
    g.save();
    roundedRect(g, x, y, w, h, 6);
    g.clip();
    const sx = x - 40 + ((t * 60 + index * 37) % (w + 80));
    const sheen = g.createLinearGradient(sx - 24, y, sx + 24, y + h);
    sheen.addColorStop(0, 'rgba(255, 230, 200, 0)');
    sheen.addColorStop(0.5, 'rgba(255, 230, 200, 0.45)');
    sheen.addColorStop(1, 'rgba(255, 230, 200, 0)');
    g.globalAlpha = 1;
    g.fillStyle = sheen;
    g.fillRect(x, y, w, h);
    g.restore();
  }

  // 深まった瞬間の白い照り
  if (hit !== null && since < 0.6) {
    g.globalAlpha = 0.55 * (1 - since / 0.6);
    g.fillStyle = '#ffe3f2';
    roundedRect(g, x, y, w, h, 6);
    g.fill();
  }

  // 名前
  g.globalAlpha = 1;
  g.font = `bold ${Math.round(Math.min(14, h * 0.5))}px ${font}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const label = fitLabel(g, item.label, w - 14 - heartsW);
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = s < 0.5 ? 'rgba(40, 6, 28, 0.85)' : 'rgba(90, 0, 50, 0.8)';
  g.strokeText(label, x + 6, y + h / 2);
  g.fillStyle = item.final ? '#ffe6c4' : s < 0.5 ? mixHex('#ffe3f2', '#ffc2e0', ease) : '#fff0fa';
  g.fillText(label, x + 6, y + h / 2);
  g.restore();
}

export function drawDebuffPanel(g, persistent, B, { top = 24, time = 0, animate = true } = {}) {
  const items = collectDebuffs(persistent, B);
  if (items.length === 0) return;
  const cfg = B.debuffPanel;
  const totalW = cfg.columns * cfg.chipW + (cfg.columns - 1) * cfg.gap;
  const left = B.render.logicalWidth - 16 - totalW;
  const font = B.ui.fontFamily;
  items.forEach((item, index) => {
    const col = index % cfg.columns;
    const row = Math.floor(index / cfg.columns);
    drawChip(g, item, left + col * (cfg.chipW + cfg.gap), top + row * (cfg.chipH + (cfg.rowGap ?? cfg.gap)), cfg, index, font, time, animate);
  });
}
