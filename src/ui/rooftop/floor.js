// File: src/ui/rooftop/floor.js
// 屋上のネオンの床（2026-12-31。真上から。マスごとに 1 回だけ描いて覚える）
//   ROOFTOP 屋上：棟ごとの色の、防水の床。継ぎ目・ひび・ふちの溝。広い屋上には、ハートの丸い印／BRIDGE 渡り板：明るい木の板と、鉄の枠
import { DECO } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { heart } from '../drawKit.js';
import { roofPlan } from './plan.js';

const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
/** 防水の床の色：青ねず・緑ねず・藤ねず・紅ねず */
const SHEET = [['#6b7598', '#657092'], ['#688580', '#627f7a'], ['#7c7196', '#766b90'], ['#8c7690', '#867089']];

/** ハートの丸い印（ヘリポートの形。円の中のマスだけ） */
function pad(g, px, py, T, q) {
  const cx = q.x * T, cy = q.y * T, R = q.r * T, dx = Math.max(px - cx, 0, cx - px - T), dy = Math.max(py - cy, 0, cy - py - T);
  if (dx * dx + dy * dy > R * R) return;
  g.save(); g.beginPath(); g.rect(px, py, T, T); g.clip();
  const ring = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); };
  ring(R, 'rgba(255,238,246,0.9)'); ring(R * 0.93, 'rgba(94,84,128,0.92)'); ring(R * 0.84, 'rgba(255,170,208,0.9)'); ring(R * 0.8, 'rgba(108,98,146,0.95)');
  g.fillStyle = 'rgba(255,240,248,0.94)'; heart(g, cx, cy - R * 0.02, R * 0.4); g.fillStyle = 'rgba(112,96,150,0.95)'; heart(g, cx, cy - R * 0.02, R * 0.27);
  for (let k = 0; k < 26; k++) box(g, 'rgba(70,60,100,0.34)', cx + (hash(k, 1, 991) - 0.5) * R * 2, cy + (hash(k, 2, 991) - 0.5) * R * 2, 6 + 9 * hash(k, 3, 991), 2);   // かすれ
  g.restore();
}

function roof(g, map, T, x, y) {
  const plan = roofPlan(map), r = plan.roofAt(x, y), px = x * T, py = y * T, S = SHEET[(r?.tone ?? 0) % 4], X = r ? x - r.x : x, Y = r ? y - r.y : y;
  box(g, S[((X >> 1) + (Y >> 1)) % 2], px, py, T, T);
  for (let k = 0; k < 9; k++) box(g, k % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(14,6,34,0.09)', px + hash(x * 7 + k, y, 992) * (T - 8), py + hash(y * 7 + k, x, 993) * (T - 3), 4 + 5 * hash(k, x, 994), 1.6);
  // 2 マスごとの継ぎ目（明るい縁と、暗い溝）
  if (X % 2 === 0) { box(g, 'rgba(18,8,40,0.4)', px, py, 1.8, T); box(g, 'rgba(255,255,255,0.13)', px + 1.8, py, 1.2, T); }
  if (Y % 2 === 0) { box(g, 'rgba(18,8,40,0.4)', px, py, T, 1.8); box(g, 'rgba(255,255,255,0.13)', px, py + 1.8, T, 1.2); }
  const u = hash(x, y, 995);
  if (u < 0.09) { g.strokeStyle = 'rgba(16,6,36,0.45)'; g.lineWidth = 1.2; g.beginPath(); let a = px + 8 + 30 * hash(x, y, 996), b = py + 4; g.moveTo(a, b); for (let k = 0; k < 5; k++) { a += (hash(x + k, y, 997) - 0.45) * 18; b += 11; g.lineTo(a, b); } g.stroke(); }
  else if (u < 0.13) { box(g, 'rgba(16,6,36,0.5)', px + 20, py + 20, 24, 24); for (let k = 0; k < 5; k++) box(g, 'rgba(205,205,232,0.5)', px + 22, py + 22.5 + k * 4.4, 20, 1.8); }   // 排水の格子
  else if (u < 0.2) { const q = g.createRadialGradient(px + 32, py + 32, 2, px + 32, py + 32, 26); q.addColorStop(0, 'rgba(14,6,34,0.24)'); q.addColorStop(1, 'rgba(14,6,34,0)'); g.fillStyle = q; g.fillRect(px, py, T, T); }
  if (r?.pad) pad(g, px, py, T, r.pad);
  // ふち：雨水の溝と、塀のかげ
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    if (!plan.gap(x + dx, y + dy)) continue;
    const a = dx > 0 ? px + T - 9 : px, b = dy > 0 ? py + T - 9 : py, w = dx ? 9 : T, h = dy ? 9 : T;
    box(g, 'rgba(18,8,40,0.42)', a, b, w, h);
    if (dx) box(g, 'rgba(230,226,255,0.3)', dx > 0 ? px + T - 11 : px + 9, py, 2, T); else box(g, 'rgba(230,226,255,0.3)', px, dy > 0 ? py + T - 11 : py + 9, T, 2);
  }
}

function plank(g, map, T, x, y) {
  const q = roofPlan(map).plankAt(x, y), px = x * T, py = y * T, across = q?.dir === 'h';
  const N = 5, s = T / N;
  for (let k = 0; k < N; k++) {
    const c = ['#c08a5a', '#b57f50', '#c99463', '#ad774a'][Math.floor(hash(across ? x * N + k : y * N + k, q ? q.x + q.y : 0, 998) * 4)];
    if (across) { box(g, c, px + k * s, py, s, T); box(g, 'rgba(50,20,20,0.6)', px + k * s, py, 1.8, T); box(g, 'rgba(255,232,196,0.34)', px + k * s + 1.8, py, 1.4, T); for (let n = 0; n < 2; n++) box(g, 'rgba(80,38,24,0.24)', px + k * s + 4 + n * 4, py + hash(k, n, 999) * 30, 1, 26); }
    else { box(g, c, px, py + k * s, T, s); box(g, 'rgba(50,20,20,0.6)', px, py + k * s, T, 1.8); box(g, 'rgba(255,232,196,0.34)', px, py + k * s + 1.8, T, 1.4); for (let n = 0; n < 2; n++) box(g, 'rgba(80,38,24,0.24)', px + hash(k, n, 999) * 30, py + k * s + 4 + n * 4, 26, 1); }
  }
  // 両わきの、鉄の枠
  const edge = (a, b, w, h) => { box(g, '#8f95b4', a, b, w, h); box(g, 'rgba(255,255,255,0.45)', a, b, w > h ? w : 1.6, w > h ? 1.6 : h); };
  if (across) { if (y === q.y) edge(px, py, T, 6); if (y === q.y + q.h - 1) edge(px, py + T - 6, T, 6); }
  else if (q) { if (x === q.x) edge(px, py, 6, T); if (x === q.x + q.w - 1) edge(px + T - 6, py, 6, T); }
}

/** 床 1 マス。描いたら true */
export function drawRooftopFloor(g, map, T, x, y, deco) {
  if (deco === DECO.BRIDGE) { plank(g, map, T, x, y); return true; }
  if (deco === DECO.ROOFGAP) { box(g, '#2a1c42', x * T, y * T, T, T); return true; }   // 谷の下地（上に valley.js の絵）
  if (deco === DECO.ROOFTOP || !deco) { roof(g, map, T, x, y); return true; }
  return false;
}
