// File: src/ui/fx/particles.js
// 戦闘の演出（ui/battleFx.js）：粒と光：飛び散る・回る・流れる・煙・輪・当たった印
import { clamp01 } from '../../core/util.js';
import { partAlpha, easeOut } from './ease.js';
import { drawShapeAt } from '../fxShapes.js';

export function drawSlash(g, it, t) {
  const p = 1 - Math.pow(1 - clamp01(t * 1.6), 3);
  g.save();
  g.globalAlpha = 0.35 * (1 - t);
  g.strokeStyle = '#dff2ff';
  g.lineCap = 'round';
  g.lineWidth = 12 * (1 - t) + 2;
  g.beginPath();
  g.arc(it.cx, it.cy, it.r, it.base - 1.0, it.base - 1.0 + 2.0 * p);
  g.stroke();
  g.restore();
}

export function drawImpact(g, it, t) {
  const s = (0.6 + 0.7 * t) * it.size;
  g.save();
  g.translate(it.x, it.y);
  g.rotate(it.rot);
  g.globalAlpha = 0.45 * (1 - t);
  g.fillStyle = it.color;
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? s : s * 0.38;
    const a = (i * Math.PI) / 8;
    if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  g.restore();
}

export function drawParticles(g, it, t) {
  g.save();
  g.globalAlpha = it.alpha * (1 - t);
  for (const p of it.parts) {
    const x = it.x + p.vx * it.age;
    const y = it.y + p.vy * it.age + 0.5 * it.gravity * it.age * it.age;
    g.fillStyle = p.color;
    g.beginPath();
    g.arc(x, y, p.size * (1 - t * 0.5), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

export function drawBreath(g, it) {
  g.save();
  g.fillStyle = it.color;
  for (const p of it.puffs) {
    const local = it.age - p.d;
    if (local < 0 || local > p.life) continue;
    const k = local / p.life;
    g.globalAlpha = 0.3 * (1 - k);
    g.beginPath();
    g.arc(it.x + p.vx * local, it.y + p.vy * local, p.r0 + (p.r1 - p.r0) * k, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

export function drawRing(g, it, t) {
  // shrink（2026-12-01）：外から内へ、しぼむ輪（ため）。r → r1
  const r = it.shrink ? it.r + ((it.r1 ?? 10) - it.r) * t * t : 10 + (it.r - 10) * (1 - Math.pow(1 - t, 2));
  g.save();
  g.translate(it.x, it.y);
  g.scale(1, it.squash);
  g.globalAlpha = it.alpha * (it.shrink ? Math.min(1, t * 4) * (1 - t * 0.5) : 1 - t);
  if (it.glow) g.globalCompositeOperation = 'lighter';
  g.strokeStyle = it.color;
  g.lineWidth = it.width * (1 - t) + 1;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.stroke();
  if (it.fill) {
    g.globalAlpha = it.alpha * 0.25 * (1 - t);
    g.fillStyle = it.color;
    g.fill();
  }
  g.restore();
}

export function drawMotes(g, it) {
  g.save();
  if (it.glow) g.globalCompositeOperation = 'lighter';
  const m = g.getTransform();
  for (const p of it.parts) {
    const local = it.age - p.delay;
    if (local < 0 || local > p.life) continue;
    const dragK = it.drag > 0 ? (1 - Math.exp(-it.drag * local)) / it.drag : local;
    const x = it.x + p.vx * dragK + Math.sin(local * p.swayHz + p.phase) * p.sway;
    const y = it.y + p.vy * dragK + 0.5 * it.gravity * local * local;
    const shape = p.shape ?? it.shape;
    g.globalAlpha = partAlpha(local, p.life, it.fadeIn) * it.alpha;
    const s = p.size * (it.grow ? 1 + it.grow * (local / p.life) : 1 - 0.35 * (local / p.life));
    drawShapeAt(g, m, shape, x, y, shape === 'streak' ? Math.atan2(p.vy * Math.exp(-it.drag * local) + it.gravity * local, p.vx) : p.rot + p.spin * local, s, p.color);
  }
  g.restore();
}

export function drawSwirl(g, it) {
  g.save();
  if (it.glow) g.globalCompositeOperation = 'lighter';
  const m = g.getTransform();
  for (const p of it.parts) {
    const local = it.age - p.delay;
    if (local < 0 || local > p.life) continue;
    const k = local / p.life;
    const r = it.r0 + (it.r1 - it.r0) * easeOut(k);
    const a = p.angle + it.turns * Math.PI * 2 * k * it.dirSign;
    const x = it.x + Math.cos(a) * r;
    const y = it.y + Math.sin(a) * r * it.squash - it.rise * k;
    g.globalAlpha = Math.max(0, Math.sin(k * Math.PI)) * it.alpha;
    drawShapeAt(g, m, p.shape ?? it.shape, x, y, Math.sin(a) * 0.4, p.size, p.color);
  }
  g.restore();
}

export function drawFlow(g, it) {
  g.save();
  if (it.glow) g.globalCompositeOperation = 'lighter';
  const dx = it.to.x - it.from.x;
  const dy = it.to.y - it.from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const m = g.getTransform();
  for (const p of it.parts) {
    const local = it.age - p.delay;
    if (local < 0 || local > p.life) continue;
    const k = local / p.life;
    const tr = it.ease ? easeOut(k) : k;
    const side = Math.sin(k * Math.PI * p.waves + p.phase) * it.wobble + p.offset;
    const x = it.from.x + dx * tr + nx * side;
    const y = it.from.y + dy * tr + ny * side - Math.sin(k * Math.PI) * it.arc * p.arcMul;
    const shape = p.shape ?? it.shape;
    g.globalAlpha = Math.max(0, Math.min(1, k / 0.12, (1 - k) / 0.25)) * it.alpha;
    drawShapeAt(g, m, shape, x, y, shape === 'streak' ? Math.atan2(dy, dx) : p.rot + p.spin * local, p.size * (0.7 + 0.5 * Math.sin(k * Math.PI)), p.color);
  }
  g.restore();
}

export function drawCloud(g, it) {
  const sc = it.sc ?? 1;   // 奥行きの大きさ（遠近のとき。drawWorldPersp）
  g.save();
  for (const p of it.puffs) {
    const local = it.age - p.delay;
    if (local < 0 || local > p.life) continue;
    const k = local / p.life;
    const tr = easeOut(Math.min(1, k * 1.25));
    const x = it.from.x + (it.to.x - it.from.x) * tr + p.ox * k * sc;
    const y = it.from.y + (it.to.y - it.from.y) * tr + (p.oy - p.lift) * k * sc;
    const r = (p.r0 + (p.r1 - p.r0) * k) * sc;
    g.globalAlpha = it.alpha * Math.sin(Math.min(1, k * 1.15) * Math.PI) * 0.9;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, p.color);
    grad.addColorStop(0.55, `${p.color}99`);
    grad.addColorStop(1, `${p.color}00`);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

// ハートが弾ける（絵）：ぽんと大きくなって、ふわっと広がりながら消える
export function drawHeartBurst(g, it, t) {
  const im = it.image;
  if (!im) return;
  const pop = t < 0.18 ? 0.35 + 0.85 * easeOut(t / 0.18) : 1.2 + 0.25 * (t - 0.18);
  const s = it.size * pop;
  g.save();
  g.globalAlpha = Math.max(0, Math.min(1, (1 - t) / 0.45)) * it.alpha;
  g.translate(it.x, it.y);
  g.rotate(it.rot);
  g.drawImage(im, -s / 2, -s / 2, s, s);
  g.restore();
}
