// File: src/ui/lagoon/houseGlow.js
// 家と御殿の窓の灯りが、すぐとなりの水に落ちる（2026-12-31）。水のマスの、覚える絵に 1 回だけ描く（ui/lagoon/shore.js の paintLagoonWater）
//   正面の窓：さかさの細い光が、手前へのびる。横の窓：壁のきわから、外へ広がる
//   運河の家の正面は、2 マスの石の道をはさむので、水には映らない（カメラの高さから、岸の石に隠れる）。横の窓だけ
import { DECO } from '../../dungeon/tiles.js';
import { art } from '../dungeonRealism.js';
import { decoOf, floorOf } from './where.js';

const COL = { canalRow: '255,206,160', moonPalace: '255,188,206' };
const SIDE = 6;   // 横の岸の石の幅（px。shore.js の paintBank と同じ）
/** やわらかい帯を 1 本（まん中が濃く、両はしへ消える）。v：横へのびる帯 */
function band(g, col, a, c, w, at, v) {
  const q = v ? g.createLinearGradient(c - w, 0, c + w, 0) : g.createLinearGradient(0, c - w, 0, c + w);
  q.addColorStop(0, `rgba(${col},0)`); q.addColorStop(0.3, `rgba(${col},${a.toFixed(3)})`); q.addColorStop(0.7, `rgba(${col},${a.toFixed(3)})`); q.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = q;
  if (v) g.fillRect(c - w, at, w * 2, 2); else g.fillRect(at, c - w, 2, w * 2);
}
/** 正面の窓：岸の石の下から、下ほど細く、うすく */
const front = (T, col) => art(`lagoon:winGlow:${T}:${col}`, T, T, (g) => {
  for (let y = 0; y < T; y += 2) { const t = y / T; band(g, col, 0.4 * (1 - t) ** 1.1 * (0.82 + 0.18 * Math.sin(y * 0.42)), T / 2 + Math.sin(y * 0.3) * 1.6 * t, T * 0.36 * (1 - 0.35 * t) * (0.94 + 0.06 * Math.sin(y * 0.6)), y, true); }
});
/** 横の窓（左が壁）：外ほど広く、うすく */
const spill = (T, col) => art(`lagoon:winSpill:${T}:${col}`, T, T, (g) => {
  for (let x = 0; x < T; x += 2) { const t = x / T; band(g, col, 0.4 * (1 - t) ** 1.3 * (0.84 + 0.16 * Math.sin(x * 0.55)), T / 2, T * (0.3 + 0.16 * t), x, false); }
});
/** その壁に、窓があるか（家の角と、御殿の円柱には無い：ui/lagoon/walls.js の lagoonFace と同じ決め方） */
function windowed(m, x, y, side) {
  if (floorOf(m, x, y) || decoOf(m, x, y) !== DECO.NONE) return false;
  if (m.terrain === 'moonPalace') return (side ? y : x) % 3 !== 0;
  const r = (m.rooms ?? []).find((q) => q.house && x >= q.x - 1 && y >= q.y - 1 && x <= q.x + q.w && y <= q.y + q.h);
  return Boolean(r && (side ? y >= r.y && y < r.y + r.h : x >= r.x && x < r.x + r.w));
}
/** 水のマス (x, y)。bank：奥の岸の石の、見える面の高さ（px。滝の行は 0：横の窓だけ） */
export function houseGlow(g, m, T, x, y, bank) {
  const col = COL[m.terrain], px = x * T, py = y * T;
  if (!col) return;
  if (bank && windowed(m, x, y - 1, false)) g.drawImage(front(T, col), 0, 0, T, T - bank, px, py + bank, T, T - bank);
  if (windowed(m, x - 1, y, true)) g.drawImage(spill(T, col), 0, 0, T - SIDE, T, px + SIDE, py, T - SIDE, T);
  if (windowed(m, x + 1, y, true)) { g.save(); g.translate(px + T - SIDE, py); g.scale(-1, 1); g.drawImage(spill(T, col), 0, 0, T - SIDE, T, 0, 0, T - SIDE, T); g.restore(); }
}
