// File: src/ui/view/goo.js
// 床と体に残るぬめり：お腹のスライム・こぼれたスライム・唇の跡
import { drawIcon } from '../webDraw.js';
import { HERO_NODES } from '../../data/heroNodes.js';
import { tileHash } from '../mapRealism.js';
import { SPILL_RGB, drawSpilledNodeCrystal } from './spills.js';

/**
 * とろっとした粘り気のあるかたまり（スライムのよう）：床に広がった水たまり・ぷるぷる揺れる本体（ふちがうねる）・垂れる糸・つや。
 *   スキル・ノードは大きく、中に印（★・◆）が透けて見える
 */
/** ドレインスライム（大噴出で、まき散らされた）：紫と黄緑のゼリーが、ぷるぷる脈打ち、まわりに光の輪。小さな目 */
export function drawSlimeSpill(g, s, T, time, i, part = 'all') {
  const cx = s.x * T + T / 2;
  const cy = s.y * T + T * 0.62;
  const beat = 0.5 + 0.5 * Math.sin(time * 3 + i);
  g.save();
  if (part !== 'body') {
  const aura = g.createRadialGradient(cx, cy, 4, cx, cy, T * 0.9);
  aura.addColorStop(0, `rgba(201, 255, 159, ${(0.25 + 0.15 * beat).toFixed(3)})`);
  aura.addColorStop(0.6, 'rgba(155, 107, 255, 0.18)');
  aura.addColorStop(1, 'rgba(155, 107, 255, 0)');
  g.fillStyle = aura;
  g.fillRect(cx - T, cy - T, T * 2, T * 2);
  }
  if (part === 'ground') { g.restore(); return; }
  const w = T * (0.34 + 0.04 * beat);
  const h = T * (0.26 - 0.03 * beat);
  const body = g.createLinearGradient(cx, cy - h * 1.6, cx, cy + h * 0.6);
  body.addColorStop(0, 'rgba(201, 255, 159, 0.95)');
  body.addColorStop(1, 'rgba(140, 80, 230, 0.95)');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(cx - w, cy + h * 0.5);
  g.quadraticCurveTo(cx - w, cy - h * 1.6, cx, cy - h * 1.8);
  g.quadraticCurveTo(cx + w, cy - h * 1.6, cx + w, cy + h * 0.5);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.55)';
  g.beginPath();
  g.ellipse(cx - w * 0.35, cy - h * 1.1, w * 0.18, h * 0.3, -0.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2a1040';
  g.fillRect(cx - 6, cy - h * 0.6, 3, 4);
  g.fillRect(cx + 3, cy - h * 0.6, 3, 4);
  const u = (time * 0.6 + i * 0.37) % 1;
  g.strokeStyle = `rgba(201, 255, 159, ${(0.7 * (1 - u)).toFixed(3)})`;
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(cx, cy + h * 0.4, w * (1 + u), h * (0.6 + 0.6 * u), 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

// part（2026-12-02。遠近）：'ground' 床の水たまり・しぶき・光／'body' 立つ本体（ぷるぷるの山・糸・つや・印）／'all' 両方
/**
 * お腹のドレインスライム（2026-12-02。battle/combatDrainSlime.js）：主人公のお腹に貼りついた、紫と黄緑のゼリー。
 *   育つ（残りのターンが減る）ほど大きく・ためこんだ経験値が多いほど、中の泡が多い。大噴出が近い（あと 10 ターン）と、速く脈打って桃色に光る
 */
/** 口づけの痕：頬・首・胸・お腹・太ももに、桃色の唇の形（増えるほど、上から順に） */
const LIP_SPOTS = [[-9, -80], [10, -66], [-6, -54], [9, -42], [-10, -30], [6, -18]];
export function drawLipMarks(g, fx, fy, n, time) {
  g.save();
  for (let k = 0; k < Math.min(n, LIP_SPOTS.length); k++) {
    const [dx, dy] = LIP_SPOTS[k];
    const x = fx + dx;
    const y = fy + dy;
    const a = 0.75 + 0.2 * Math.sin(time * 2.2 + k);
    g.save();
    g.translate(x, y); g.scale(1.8, 1.8); g.translate(-x, -y);   // 遠くからでも見える大きさ
    g.shadowColor = '#ff2d6a'; g.shadowBlur = 4;
    g.fillStyle = `rgba(255,45,106,${a.toFixed(3)})`;
    g.beginPath();   // 上唇（ふたつの山）と下唇
    g.moveTo(x - 5, y);
    g.quadraticCurveTo(x - 3, y - 3.5, x, y - 1.2);
    g.quadraticCurveTo(x + 3, y - 3.5, x + 5, y);
    g.quadraticCurveTo(x, y + 4.5, x - 5, y);
    g.fill();
    g.strokeStyle = 'rgba(255,220,235,0.7)';
    g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(x - 4, y + 0.2); g.lineTo(x + 4, y + 0.2); g.stroke();
    g.restore();
  }
  g.restore();
}

export function drawBellySlime(g, fx, fy, sl, time) {
  const grow = Math.max(0, Math.min(1, 1 - (sl.left ?? 0) / Math.max(1, sl.total ?? 100)));
  const near = (sl.left ?? 99) <= 10;
  const beat = 0.5 + 0.5 * Math.sin(time * (near ? 9 : 3));
  const cx = fx + 2 + (near ? Math.sin(time * 31) * 1.2 : 0);
  const cy = fy - 40;
  const w = 7 + 11 * grow + beat * (near ? 2 : 0.8);
  const h = 6 + 9 * grow - beat * 0.6;
  g.save();
  // まわりの光
  g.globalCompositeOperation = 'lighter';
  const halo = g.createRadialGradient(cx, cy, 2, cx, cy, w * 2.2);
  halo.addColorStop(0, near ? `rgba(255,79,163,${(0.25 + 0.25 * beat).toFixed(3)})` : `rgba(201,255,159,${(0.12 + 0.08 * beat).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(155,107,255,0)');
  g.fillStyle = halo;
  g.fillRect(cx - w * 2.2, cy - w * 2.2, w * 4.4, w * 4.4);
  g.globalCompositeOperation = 'source-over';
  // 本体：ぷるぷる（ふちがうねる）
  const body = g.createLinearGradient(cx, cy - h, cx, cy + h);
  body.addColorStop(0, 'rgba(201,255,159,0.82)');
  body.addColorStop(1, 'rgba(140,80,230,0.88)');
  g.fillStyle = body;
  g.beginPath();
  for (let k = 0; k <= 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    const r = 1 + 0.08 * Math.sin(a * 3 + time * 4) + 0.05 * Math.sin(a * 5 - time * 3);
    const px = cx + Math.cos(a) * w * r;
    const py = cy + Math.sin(a) * h * r;
    if (k) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
  g.fill();
  // 垂れる糸（育つほど）
  const drips = 1 + Math.floor(grow * 3);
  for (let k = 0; k < drips; k++) {
    const u = (time * (0.5 + 0.2 * k) + k * 0.37) % 1;
    const sx = cx + (k - (drips - 1) / 2) * w * 0.55;
    g.strokeStyle = `rgba(170,120,240,${(0.8 * (1 - u)).toFixed(3)})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(sx, cy + h * 0.7);
    g.lineTo(sx, cy + h * 0.7 + u * 10);
    g.stroke();
  }
  // 中の泡（ためこんだ経験値が多いほど）
  const bubbles = Math.min(6, 1 + Math.floor((sl.exp ?? 0) > 0 ? Math.log10((sl.exp ?? 0) + 1) : 0) + (sl.stats?.length ?? 0));
  for (let k = 0; k < bubbles; k++) {
    const u = (time * (0.3 + 0.1 * k) + k * 0.29) % 1;
    g.strokeStyle = `rgba(255,255,255,${(0.55 * (1 - u)).toFixed(3)})`;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx + Math.sin(k * 2.3) * w * 0.5, cy + h * 0.4 - u * h * 1.1, 1.2 + (k % 2), 0, Math.PI * 2);
    g.stroke();
  }
  // つや・小さな目
  g.fillStyle = 'rgba(255,255,255,0.65)';
  g.beginPath();
  g.ellipse(cx - w * 0.35, cy - h * 0.45, w * 0.22, h * 0.2, -0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2a1040';
  g.fillRect(cx - 4, cy - 1, 2, 3);
  g.fillRect(cx + 2, cy - 1, 2, 3);
  if (near) {
    g.strokeStyle = `rgba(255,79,163,${(0.5 + 0.4 * beat).toFixed(3)})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(cx, cy, w + 3, h + 3, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

// こぼれの雫が多いとき（2026-12-08）：主人公に近い GOO_DETAIL 個だけ、ていねいに（ぼかし・しぶき・泡・垂れる糸）。
//   それより遠い雫は軽く描く（形・色・つやだけ）。こぼれ技が重なると、雫 1 つで 20〜40 回描いていて、重くなっていた
const GOO_DETAIL = 8;
let gooLite = new Set();
export function markGooLite(list, exp) {
  if (list.length <= GOO_DETAIL) { gooLite = new Set(); return; }
  const h = exp.hero;
  const d = (s) => (h ? Math.abs(s.x - h.tx) + Math.abs(s.y - h.ty) : 0);
  gooLite = new Set([...list].sort((a, b) => d(a) - d(b)).slice(GOO_DETAIL));
}

export function drawGoo(g, s, T, time, i, part = 'all') {
  const lite = gooLite.has(s);
  const big = s.kind !== 'exp' && s.kind !== 'npc';
  const seed = s.seed ?? i;
  // 2026-11-29：生々しく・1 粒ずつ違う。形（ふくらみの数・かたより・背の高さ）・色（乳白・桃・濃い桃・肌色）・粘り（垂れる糸の数）・まわりのしぶき
  const rnd = (k) => tileHash(Math.floor(seed * 1000), k, 91);
  const TINTS = [[255, 122, 184], [255, 190, 218], [236, 72, 150], [255, 150, 165], [250, 105, 170]];
  const nodeRgb = s.kind === 'node' && /^#[0-9a-f]{6}$/i.test(s.color ?? '') ? [1, 3, 5].map((k) => parseInt(s.color.slice(k, k + 2), 16)) : null;   // こぼれたノード：その色分けの色（2026-12-16）
  const base = s.potion ? [255, 60, 170] : nodeRgb ?? (s.kind === 'exp' ? TINTS[Math.floor(rnd(4) * TINTS.length)] : (SPILL_RGB[s.kind] ?? SPILL_RGB.exp).split(',').map(Number));
  const rgb = base.join(',');
  const deep = base.map((v) => Math.round(v * 0.55)).join(',');
  const cx = s.x * T + T / 2 + (rnd(7) - 0.5) * T * 0.18;
  const floorY = s.y * T + T * 0.72 + (rnd(8) - 0.5) * T * 0.1;
  const lobes = 3 + Math.floor(rnd(1) * 4);
  const skew = (rnd(2) - 0.5) * 0.5;
  const tall = 0.75 + rnd(3) * 0.6;
  const visc = Math.floor(rnd(5) * 4);
  const sizeJ = 0.85 + rnd(6) * 0.35;
  // 落ちた直後は、べちゃっと広がっていく（はじめて描いたときから 1.2 秒）
  s.drawT0 ??= time;
  const settle = Math.min(1, (time - s.drawT0) / 1.2);
  const ease = 1 - (1 - settle) ** 3;
  const wob = Math.sin(time * (2 + rnd(9)) + seed) * 0.07 + (1 - ease) * 0.25 * Math.sin(time * 18);
  const huge = !big && (s.size ?? 1) >= 4;   // 特大（2026-11-29）
  const R = T * (big ? 0.34 : [0.17, 0.26, 0.36, 0.5][Math.min(4, s.size ?? 2) - 1]) * sizeJ;   // 経験値の雫：重なるほど大きく（小・中・大・特大）
  const pr = R * (1.05 + 0.35 * ease);
  if (part !== 'body') {
  if (huge) {   // 特大：まわりが桃色に脈打って光る（どこにあるか、遠くから分かる）
    const beat = 0.5 + 0.5 * Math.sin(time * 3 + seed);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const halo = g.createRadialGradient(cx, floorY - R * 0.4, 2, cx, floorY - R * 0.4, R * 2.2);
    halo.addColorStop(0, `rgba(255,79,163,${(0.25 + 0.2 * beat).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(255,79,163,0)');
    g.fillStyle = halo;
    g.fillRect(cx - R * 2.2, floorY - R * 2.6, R * 4.4, R * 4.4);
    g.restore();
  }
  // 床に広がった水たまり：ふくらみのある、ぬれた形。ふちにつや
  g.fillStyle = `rgba(${deep},0.32)`;
  g.beginPath();
  const nPts = lite ? 10 : 20;   // 軽く描く雫は、ふちの点を半分に（2026-12-08）
  for (let k = 0; k <= nPts; k++) {
    const a = (k / nPts) * Math.PI * 2;
    const r = pr * (1 + 0.16 * Math.sin(a * lobes + seed) + 0.08 * Math.sin(a * 2 + time * 0.8 + seed));
    const px = cx + Math.cos(a) * r * (1 + skew * Math.cos(a) * 0.4);
    const py = floorY + Math.sin(a) * r * 0.32;
    if (k) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.ellipse(cx - pr * 0.15, floorY - pr * 0.05, pr * 0.7, pr * 0.18, 0, Math.PI * 1.1, Math.PI * 1.75);
  g.stroke();
  // まわりに飛んだしぶき（小さな粒）。軽く描く雫は、なし
  const sat = lite ? 0 : 2 + Math.floor(rnd(10) * 4);
  for (let k = 0; k < sat; k++) {
    const a = rnd(20 + k) * Math.PI * 2;
    const d = pr * (1.3 + rnd(30 + k) * 0.9) * (0.5 + 0.5 * ease);
    const sr = Math.max(1.2, R * (0.08 + rnd(40 + k) * 0.12));
    const sx0 = cx + Math.cos(a) * d;
    const sy0 = floorY + Math.sin(a) * d * 0.35;
    g.fillStyle = `rgba(${rgb},0.75)`;
    g.beginPath();
    g.ellipse(sx0, sy0, sr, sr * 0.6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillRect(sx0 - sr * 0.4, sy0 - sr * 0.4, 1, 1);
  }
  }
  if (part === 'ground') return;
  // 本体：ぷるぷる（上下に伸び縮み）。ふくらみが不ぞろいな、ねばった山。広がるほど、低く平たく
  const sy = (1 + wob) * tall * (1.35 - 0.35 * ease);
  const sx = (1 - wob * 0.6) * (0.8 + 0.2 * ease);
  const top = floorY - R * 1.5 * sy;
  g.shadowColor = `rgba(${rgb},0.8)`;
  g.shadowBlur = lite ? 0 : 6;   // ぼかしは重い。遠い雫は、なし
  const grad = g.createRadialGradient(cx - R * 0.3 + skew * R, top + R * 0.5, 2, cx, floorY - R * 0.3, R * 1.5);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.3, `rgba(${rgb},0.92)`);
  grad.addColorStop(0.8, `rgba(${rgb},0.82)`);
  grad.addColorStop(1, `rgba(${deep},0.85)`);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(cx - R * sx, floorY);
  for (let k = 0; k <= 16; k++) {
    const u = k / 16;
    const a = Math.PI + u * Math.PI;   // 左 → 上 → 右
    const ripple = 1 + 0.06 * Math.sin(u * Math.PI * 5 + time * 4 + seed) + 0.1 * Math.sin(u * Math.PI * lobes + seed);
    const lean = skew * Math.sin(u * Math.PI) * R * 0.5;
    const px = cx + Math.cos(a) * R * sx * ripple + lean;
    const py = floorY - R * 0.2 + Math.sin(a) * R * 1.3 * sy * ripple;
    g.lineTo(px, py);
  }
  g.lineTo(cx + R * sx, floorY);
  g.quadraticCurveTo(cx, floorY + R * 0.25, cx - R * sx, floorY);
  g.fill();
  g.shadowBlur = 0;
  // 中の濃いところ（透けて見える奥行き）と、泡
  const core = g.createRadialGradient(cx + skew * R * 0.3, floorY - R * 0.35 * sy, 1, cx, floorY - R * 0.4 * sy, R * 0.8);
  core.addColorStop(0, `rgba(${deep},0.35)`);
  core.addColorStop(1, `rgba(${deep},0)`);
  g.fillStyle = core;
  g.beginPath();
  g.ellipse(cx, floorY - R * 0.45 * sy, R * 0.75 * sx, R * 0.7 * sy, 0, 0, Math.PI * 2);
  g.fill();
  const bubbles = lite ? 0 : Math.floor(rnd(11) * 3);
  for (let k = 0; k < bubbles; k++) {
    const up = (time * (0.15 + rnd(50 + k) * 0.2) + rnd(60 + k)) % 1;
    const bx = cx + (rnd(70 + k) - 0.5) * R * sx;
    const by = floorY - R * 0.2 - up * R * 1.1 * sy;
    g.strokeStyle = `rgba(255,255,255,${(0.45 * (1 - up)).toFixed(3)})`;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(bx, by, Math.max(1, R * (0.06 + rnd(80 + k) * 0.06)), 0, Math.PI * 2);
    g.stroke();
  }
  // つや：大きな光と、小さな点
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.ellipse(cx - R * 0.32 * sx + skew * R * 0.3, top + R * 0.55 * sy, R * 0.22, R * 0.12, -0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(cx + R * 0.25 * sx, top + R * 0.9 * sy, 2, 2);
  // 垂れる糸：粘り気のぶん（0〜3 本）。本体のわきから、ゆっくり伸びて切れる
  for (let k = 0; k < (lite ? 0 : Math.max(1, visc) + (huge ? 2 : 0)); k++) {   // 特大：糸が多い。軽く描く雫は、なし
    const drip = (time * (0.4 + rnd(90 + k) * 0.4) + seed + k * 0.37) % 1;
    const side = (k % 2 ? -1 : 1) * (0.45 + rnd(100 + k) * 0.3);
    g.strokeStyle = `rgba(${rgb},${(0.85 * (1 - drip)).toFixed(3)})`;
    g.lineWidth = 1.5 + rnd(110 + k) * 1.5;
    g.beginPath();
    g.moveTo(cx + R * side * sx, floorY - R * 0.5 * sy);
    g.quadraticCurveTo(cx + R * (side + 0.2 * Math.sign(side)) * sx, floorY - R * 0.15, cx + R * (side + 0.12 * Math.sign(side)) * sx, floorY + drip * R * 0.6);
    g.stroke();
    // 糸の先の、ふくらんだ雫
    g.fillStyle = `rgba(${rgb},${(0.85 * (1 - drip)).toFixed(3)})`;
    g.beginPath();
    g.arc(cx + R * (side + 0.12 * Math.sign(side)) * sx, floorY + drip * R * 0.6, 1.5 + drip * 1.5, 0, Math.PI * 2);
    g.fill();
  }
  // 特大：中にハートが透けて、ゆっくり脈打つ（ふちにも、桃色の照り）
  if (huge && !s.potion) {
    const beat = 0.5 + 0.5 * Math.sin(time * 3 + seed);
    g.fillStyle = `rgba(255,255,255,${(0.35 + 0.3 * beat).toFixed(3)})`;
    g.font = `bold ${Math.round(R * 0.7)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♥', cx, floorY - R * 0.65 * sy);
    g.strokeStyle = `rgba(255,79,163,${(0.4 + 0.4 * beat).toFixed(3)})`;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(cx, floorY, pr * (1.1 + 0.08 * beat), pr * 0.38, 0, 0, Math.PI * 2);
    g.stroke();
  }
  // 媚薬入り：中にハートが透けて見え、ゆっくり脈打つ
  if (s.potion) {
    g.fillStyle = `rgba(255,255,255,${(0.55 + 0.35 * Math.sin(time * 5 + seed)).toFixed(3)})`;
    g.font = `bold ${Math.round(R * 0.9)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♥', cx, floorY - R * 0.7 * sy);
  }
  // レアスキル（2026-11-29）：虹色の光の柱が立ちのぼる（遠くからでも、どこに落ちたか分かる）
  if (s.kind === 'rare') {
    const hue = (time * 90 + seed * 40) % 360;
    const grad = g.createLinearGradient(cx, floorY, cx, floorY - T * 2.6);
    grad.addColorStop(0, `hsla(${hue}, 100%, 75%, 0.55)`);
    grad.addColorStop(1, `hsla(${(hue + 120) % 360}, 100%, 75%, 0)`);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = grad;
    g.fillRect(cx - T * 0.22, floorY - T * 2.6, T * 0.44, T * 2.6);
    g.restore();
  }
  // 中の印（スキル ★・ノード ◆・レアスキル ✦・雪辱ポイント 雪・我慢の最大値 我・部位への抵抗 守）
  if (s.kind === 'node') {
    const icon = HERO_NODES[s.id]?.def.icon;
    const y = floorY - R * 1.4 * sy;
    g.save();
    g.fillStyle = '#182039';
    g.beginPath();
    g.arc(cx, y, R * 0.87, 0, 2 * Math.PI);
    g.fill();
    g.strokeStyle = '#99ecff';
    g.lineWidth = 1.5;
    g.stroke();
    drawIcon(g, icon, cx, y, R * 0.87, '#fffbd7');
    g.restore();
  } else if (big) {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.font = `bold ${Math.round(R * 0.95)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(s.kind === 'skill' ? '★' : s.kind === 'rare' ? '✦' : s.kind === 'mana' ? '魔' : s.kind === 'resist' ? '耐' : '◆', cx, floorY - R * 0.75 * sy);
  }
  if (s.kind === 'rare' && !lite) drawSpilledNodeCrystal(g, s, cx, floorY - R * 1.5 * sy, R, time, seed, rgb);
}
