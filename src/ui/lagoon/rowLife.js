// File: src/ui/lagoon/rowLife.js
// 水の都の、行ごとの小さな物（2026-12-31）：滝の足もとのしぶき・睡蓮の葉の蛙・月の水殿の正面。壁のあと・キャラの前に、GPU の面でためる（ui/view/mapRows.js の cityRow から）
import { DECO } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { art } from '../dungeonRealism.js';
import { ovalGL } from '../boxGL.js';
import { decoHeart } from '../drawKit.js';
import { glFx, glQuad } from '../glScene.js';
import { box, fade } from '../relief/paintKit.js';
import { stepRow } from '../landProfile.js';
import { persp } from '../perspective.js';
import { decoOf, waterOf } from './where.js';

const MIST = [4.6, 24, 0.24];   // しぶきの霧 [何秒で 1 回, のぼる高さ（px）, 濃さ]
const DROP = 1.7;   // 水のつぶが、はねて落ちるまで（秒）
const LEAP = 40;   // 蛙が跳ぶ遠さ（px）
const FROG = { rate: 0.55, near: 1.7, back: 5.5, jump: 0.55, ring: 1.6 };   // 葉 1 枚に蛙のいる割合・逃げる近さ・もどる遠さ（マス）・跳ぶ時間・水の輪の時間（秒）

// ---------------- 滝のしぶき ----------------
const puff = () => art('lagoon:puff', 48, 48, (g) => { const q = g.createRadialGradient(24, 24, 1, 24, 24, 23); q.addColorStop(0, 'rgba(240,246,255,0.9)'); q.addColorStop(0.5, 'rgba(228,236,255,0.36)'); q.addColorStop(1, 'rgba(220,230,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 48, 48); });
function mistRow(F, y) {
  const { map, T, camX, camYt, time } = F;
  if (!stepRow(map, y - 1) || stepRow(map, y)) return;
  for (let x = Math.max(0, F.xa); x <= Math.min(map.w - 1, F.xb); x++) {
    if (!map.explored[y * map.w + x] || !waterOf(map, x, y) || !waterOf(map, x, y - 1)) continue;
    const s = hash(x, y, 731), u = (time / MIST[0] + s) % 1, wx = (x + 0.2 + 0.6 * hash(x, y, 732)) * T - camX, wy = y * T + 5 - camYt, r = 11 + 13 * u, z = 5 + MIST[1] * u;
    if (persp.ground(wx, wy).z <= 24) continue;
    const K = { alpha: F.wallA(y * map.w + x) }, im = puff();
    glQuad(im, ...persp.front(wx - r, wx + r, wy, z + r * 0.8, Math.max(0, z - r * 0.8)), 0, 0, 48, 48, [1, 1, 1, MIST[2] * Math.sin(Math.PI * u) * K.alpha]);
    for (let k = 0; k < 2; k++) {   // はねる水のつぶ
      const v = (time / DROP + hash(x, y, 733 + k)) % 1, q = persp.ground((x + hash(x, y, 735 + k)) * T - camX + 9 * (hash(x, y, 737 + k) - 0.5) * v, wy + 5 * v, 13 * Math.sin(Math.PI * v));
      ovalGL(q.x, q.y, 1.6 * q.s, 1.6 * q.s, `rgba(248,251,255,${(0.7 * (1 - v)).toFixed(2)})`, K);
    }
  }
}

// ---------------- 蛙 ----------------
/** 蛙（前を向いてすわる）。open：目をあけている */
const frogArt = (open) => art(`lagoon:frog:${open ? 1 : 0}`, 34, 28, (g) => {
  const el = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, Math.PI * 2); g.fill(); };
  for (const s of [-1, 1]) { el(17 + s * 10, 22, 6, 4, '#4f9a62'); el(17 + s * 12, 25.4, 4, 1.8, '#67b277'); }
  el(17, 18.5, 11, 8.6, '#63b074'); el(17, 21, 8, 5.6, '#d9f0c4'); el(17, 13.5, 10, 6.4, '#74c084');
  for (const s of [-1, 1]) { el(17 + s * 5.8, 8, 4, 4, '#74c084'); if (open) { el(17 + s * 5.8, 7.8, 3, 3, '#fffdf2'); el(17 + s * 5.6, 8, 1.8, 2.2, '#2a2038'); el(17 + s * 5.6 - 0.7, 7, 0.8, 0.8, '#ffffff'); } else { g.fillStyle = '#3d7a50'; g.fillRect(17 + s * 5.8 - 2.6, 8, 5.2, 1.3); } el(17 + s * 7.6, 14.4, 1.7, 1.1, 'rgba(255,168,196,0.8)'); }
  g.strokeStyle = '#3d7a50'; g.lineWidth = 1.1; g.beginPath(); g.arc(17, 12.4, 4, 0.35, Math.PI - 0.35); g.stroke();
});
const ringArt = () => art('lagoon:ring', 64, 32, (g) => { g.strokeStyle = 'rgba(232,242,255,0.95)'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(32, 16, 29, 13.4, 0, 0, Math.PI * 2); g.stroke(); });
const frogs = new WeakMap();
/** その階の蛙：葉のふちに 1 匹ずつ（場所は、階ごとに決まっている） */
function frogsOf(map) {
  let L = frogs.get(map);
  if (L) return L;
  L = [];
  const pads = map.district?.pads ?? [];
  for (const [i, p] of pads.entries()) {
    if (hash(p.x, p.y, 741) >= FROG.rate) continue;
    for (let k = 0; k < 6; k++) {   // ふちのまわりを探して、すぐ先に水があり、ほかの葉がかぶさっていない所
      const a = (i % 2 ? 0.15 : 0.62) * Math.PI + (hash(p.x, p.y, 742) - 0.5) * 0.7 + k * 0.9, dx = Math.cos(a), dy = Math.sin(a), x = p.x + 0.5 + dx * (p.r + 0.12), y = p.y + 0.5 + dy * (p.r + 0.12), tx = x + dx * LEAP / 64, ty = y + dy * LEAP / 64;
      const wet = (u, v) => waterOf(map, Math.floor(u), Math.floor(v)), leaf = (u, v) => pads.some((q) => q !== p && Math.hypot(u - q.x - 0.5, v - q.y - 0.5) < q.r + 0.75);
      if (!(decoOf(map, Math.floor(x), Math.floor(y)) === DECO.LILYPAD || wet(x, y)) || !wet(tx, ty) || leaf(x, y) || leaf(tx, ty)) continue;
      L.push({ x, y, dx, dy, s: hash(p.x, p.y, 743), gone: null });
      break;
    }
  }
  frogs.set(map, L);
  return L;
}
function frogRow(F, y, hero) {
  const { map, T, camX, camYt, time } = F;
  for (const f of frogsOf(map)) {
    if (Math.floor(f.y) !== y || f.x < F.xa - 1 || f.x > F.xb + 1) continue;
    const i = y * map.w + Math.floor(f.x);
    if (!map.explored[i] || (map.deco[i] !== DECO.LILYPAD && !waterOf(map, Math.floor(f.x), y))) continue;   // 岸の花や蜜室が開いているあいだは、いない
    const d = hero ? Math.hypot(hero.x + 0.5 - f.x, hero.y + 0.5 - f.y) : 99;
    if (f.gone === null && d < FROG.near) f.gone = time;   // 近づくと、水へ跳びこむ
    if (f.gone !== null && d > FROG.back && time - f.gone > 8) f.gone = null;   // 遠くへ行くと、葉にもどっている
    const K = { alpha: F.wallA(i), tint: map.visible[i] ? null : [0.55, 0.55, 0.6] }, t = f.gone === null ? 0 : (time - f.gone) / FROG.jump, out = LEAP * Math.min(1, t);
    const wx = f.x * T - camX + f.dx * out, wy = f.y * T - camYt + f.dy * out;
    if (persp.ground(wx, wy).z <= 24) continue;
    const c = K.tint ?? [1, 1, 1];
    if (t < 1) {
      const z = f.gone === null ? 0 : 20 * Math.sin(Math.PI * t), breath = 1 + 0.035 * Math.sin(time * 1.9 + f.s * 6), im = frogArt((time + f.s * 5) % 4.6 > 0.16), q = persp.ground(wx, wy);
      ovalGL(q.x, q.y, 9 * q.s, 3.4 * q.s, 'rgba(10,24,40,0.32)', K);
      glQuad(im, ...persp.front(wx - 10.5, wx + 10.5, wy, z + 17 * breath, z - 1), 0, 0, im.width, im.height, [...c, K.alpha]);
    } else {
      const u = (time - f.gone - FROG.jump) / FROG.ring;
      for (const lag of [0, 0.3]) { const v = u - lag; if (v <= 0 || v >= 1) continue; const q = persp.ground(wx, wy), r = (6 + 26 * v) * q.s, im = ringArt(); glQuad(im, { x: q.x - r, y: q.y - r * 0.46 }, { x: q.x + r, y: q.y - r * 0.46 }, { x: q.x + r, y: q.y + r * 0.46 }, { x: q.x - r, y: q.y + r * 0.46 }, 0, 0, 64, 32, [1, 1, 1, 0.75 * (1 - v) * K.alpha]); }
    }
  }
}

// ---------------- 月の水殿の正面 ----------------
const BAYS = 9, FH = 216;   // 正面の幅（マス）・高さ（px）
/** 出口のうしろの列柱と、まん中の門。両わきは、閉じた金の格子戸 */
const palaceArt = (T) => art(`lagoon:gate:${T}`, T * BAYS, FH, (g) => {
  const W = T * BAYS, base = 22, col = 62;
  box(g, '#cfc7e2', 0, col - 8, W, FH - col + 8);
  g.fillStyle = '#e9e3f4'; g.beginPath(); g.moveTo(W * 0.27, col - 10); g.lineTo(W / 2, 4); g.lineTo(W * 0.73, col - 10); g.closePath(); g.fill();   // 三角の破風
  g.strokeStyle = '#e6c36c'; g.lineWidth = 3; g.beginPath(); g.moveTo(W * 0.27, col - 11); g.lineTo(W / 2, 5); g.lineTo(W * 0.73, col - 11); g.stroke();
  g.fillStyle = '#b9aed4'; g.beginPath(); g.moveTo(W * 0.32, col - 14); g.lineTo(W / 2, 15); g.lineTo(W * 0.68, col - 14); g.closePath(); g.fill();
  decoHeart(g, W / 2, col - 27, 13, '#ff9cc2'); decoHeart(g, W / 2, col - 28, 8, '#ffe3ee');
  box(g, '#fbf8ff', 0, col - 12, W, 7); box(g, '#e6c36c', 0, col - 5, W, 3); box(g, '#a89dc6', 0, col - 2, W, 4);
  for (let k = 0; k < BAYS * 3; k++) { g.strokeStyle = '#e6c36c'; g.lineWidth = 1.5; g.beginPath(); g.arc((k + 0.5) * (T / 3), col + 4, T / 7, 0, Math.PI); g.stroke(); }
  const arch = (x0, x1, top, bot) => { const r = (x1 - x0) / 2; g.beginPath(); g.moveTo(x0, bot); g.lineTo(x0, top + r); g.arc(x0 + r, top + r, r, Math.PI, Math.PI * 2); g.lineTo(x1, bot); g.closePath(); };
  for (let b = 0; b < BAYS; b++) {
    const mid = b === BAYS >> 1, x0 = b * T + 11, x1 = (b + 1) * T - 11, top = col + (mid ? 12 : 26), bot = FH - base;
    g.fillStyle = '#fbf8ff'; arch(x0 - 5, x1 + 5, top - 5, bot); g.fill();
    g.save(); arch(x0, x1, top, bot); g.clip();
    const q = g.createLinearGradient(0, top, 0, bot);
    if (mid) { q.addColorStop(0, '#a56fcb'); q.addColorStop(0.4, '#ff9cc4'); q.addColorStop(1, '#ffe6b8'); } else { q.addColorStop(0, '#5b5596'); q.addColorStop(1, '#8b7fbe'); }
    g.fillStyle = q; g.fillRect(x0, top, x1 - x0, bot - top);
    if (!mid) { g.strokeStyle = '#e6c36c'; g.lineWidth = 1.8; for (let k = -6; k < 12; k++) { g.beginPath(); g.moveTo(x0 + k * 9, top); g.lineTo(x0 + k * 9 + (bot - top) * 0.5, bot); g.stroke(); g.beginPath(); g.moveTo(x1 - k * 9, top); g.lineTo(x1 - k * 9 - (bot - top) * 0.5, bot); g.stroke(); } decoHeart(g, (x0 + x1) / 2, top + (bot - top) * 0.45, 7, '#ffb6d3'); } else for (const s of [-1, 1]) { const c = (x0 + x1) / 2; g.fillStyle = 'rgba(255,244,250,0.72)'; g.beginPath(); g.moveTo(c + s * 24, top); g.lineTo(c + s * 3, top); g.quadraticCurveTo(c + s * 7, bot - 56, c + s * 17, bot - 42); g.lineTo(c + s * 12, bot); g.lineTo(c + s * 24, bot); g.closePath(); g.fill(); }
    g.restore();
  }
  for (let b = 0; b <= BAYS; b++) {   // 白い円柱
    const cx = Math.max(9, Math.min(W - 9, b * T)), q = g.createLinearGradient(cx - 8, 0, cx + 8, 0);
    q.addColorStop(0, '#aaa0c8'); q.addColorStop(0.35, '#fffdff'); q.addColorStop(0.75, '#dcd4ea'); q.addColorStop(1, '#948ab8');
    g.fillStyle = q; g.fillRect(cx - 7, col + 10, 14, FH - col - base - 10);
    box(g, '#fbf8ff', cx - 10, col + 3, 20, 8); box(g, '#e6c36c', cx - 10, col + 11, 20, 2); box(g, '#fbf8ff', cx - 10, FH - base - 9, 20, 9);
  }
  box(g, '#ddd6ea', 0, FH - base, W, base); box(g, '#fbf8ff', 0, FH - base, W, 3); box(g, '#a79dc4', 0, FH - 8, W, 2); fade(g, 0, FH - 14, W, 14, 'rgba(24,14,60,0)', 'rgba(24,14,60,0.4)');
});
function palaceRow(F, y) {
  const { map, T, camX, camYt } = F, st = map.district?.info?.stairs ?? map.stairs;
  if (map.terrain !== 'moonPalace' || !st || y !== st.y - 1) return;
  const x0 = (st.x + 0.5 - BAYS / 2) * T - camX, wy = (y + 1) * T - 6 - camYt;
  if (persp.ground(x0, wy).z <= 24) return;
  const im = palaceArt(T), a = F.farFade(y);
  if (a <= 0.02) return;
  glFx(y, 0, 0);   // 遠くは、もやの色に塗らずに、うすく（空の月と町並みを、四角く隠さないように）
  glQuad(im, ...persp.front(x0, x0 + BAYS * T, wy, FH, 0), 0, 0, im.width, im.height, [0.94, 0.94, 0.97, a]);
  glFx();
}

/** 1 行ぶん。hero：主人公のマス */
export function lagoonRowLife(F, y, hero) {
  if (!F.gl || F.under || y < 0 || y >= F.map.h) return;
  F.AL.fxLow(y);
  mistRow(F, y);
  if (F.map.district?.pads) frogRow(F, y, hero);
  glFx();
  palaceRow(F, y);
}
