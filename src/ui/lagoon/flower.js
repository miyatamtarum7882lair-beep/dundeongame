// File: src/ui/lagoon/flower.js
// 水の都の、大きな花（2026-12-30。docs/new-girls-3/water-city.md）。岸の子の蜜室は、水の上に咲いた、その子の花の上に開く
//   花は、蜜室（9×9）より 1 マスずつ外まである 1 枚の絵。四角い床ではなく花に見えるように、花びらの先が、岸と水にかぶさる
//   咲いているあいだは蜜室の層（ui/domain/layer.js）が、倒したあとの花の道（map.petalBridges）は床の層が、同じ絵を使う。だから、消える・変わる瞬間に、つぎ目が出ない
//   花びらの道（map.petalPaths。2026-12-31）：その子の色の小さな花を、水路に並べたもの。開くとちゅう・沈むとちゅうは drawPetalPaths、開ききったら床の層
import { TILE, DECO } from '../../dungeon/tiles.js';
import { FLOWERS, flowerOf } from '../../data/lagoonCast.js';
import { clamp01, nowSec } from '../../core/util.js';
import { art } from '../dungeonRealism.js';
import { stepRow } from '../../dungeon/landRows.js';
import { paintDeep } from '../domain/floors.js';

const TAU = Math.PI * 2, OPEN = 1.15, SHUT = 0.75;   // 咲く秒・水に沈む秒
const T = 64;

/** 花びら 1 枚（右向き。len：長さ・wid：半分の幅） */
function petal(g, len, wid, a, f, k) {
  const path = (l, w) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.3, -w * 1.02, l * 0.84, -w * 1.12, l * 0.97, -w * 0.2); g.quadraticCurveTo(l * 1.01, 0, l * 0.97, w * 0.2); g.bezierCurveTo(l * 0.84, w * 1.12, l * 0.3, w * 1.02, 0, 0); };
  g.save();
  g.rotate(a);
  path(len + 5, wid + 3); g.fillStyle = 'rgba(64,16,74,0.3)'; g.fill();
  const gr = g.createLinearGradient(0, 0, len, 0);
  gr.addColorStop(0, f.deep); gr.addColorStop(0.5, f.petal); gr.addColorStop(0.9, f.petal); gr.addColorStop(1, '#ffffff');
  path(len, wid); g.fillStyle = gr; g.fill();
  g.globalAlpha = 0.16; g.fillStyle = f.deep; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * 0.3, wid * 1.02, len * 0.84, wid * 1.12, len * 0.97, wid * 0.2); g.quadraticCurveTo(len * 0.6, wid * 0.24, 0, 0); g.fill(); g.globalAlpha = 1;   // 片がわの、やわらかい影
  g.strokeStyle = `rgba(150,50,110,${k ? 0.14 : 0.2})`; g.lineWidth = 1.4;
  for (const q of [-0.42, -0.14, 0.14, 0.42]) { g.beginPath(); g.moveTo(len * 0.22, wid * q * 0.4); g.quadraticCurveTo(len * 0.62, wid * q * 1.2, len * 0.9, wid * q * 0.9); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(len * 0.5, -wid * 0.86); g.quadraticCurveTo(len * 0.88, -wid * 0.9, len * 0.96, -wid * 0.12); g.stroke();
  g.restore();
}
/** 花 1 輪を、上から（一辺 (2r + 3) マス）。外の輪は、四角の角まで届くように、角の方の花びらを長くする */
function flowerSheet(species, r) {
  const S = (r * 2 + 3) * T, half = (r + 0.5) * T;
  return art(`lagoon:flower:${species}:${r}`, S, S, (g) => {
    const f = flowerOf(species), n = Math.max(6, f.n), reach = (a, k) => Math.min(half * 1.36, (half * k) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))));
    g.translate(S / 2, S / 2);
    g.fillStyle = 'rgba(14,12,56,0.34)'; g.beginPath(); g.roundRect(-half - 4, -half + 2, half * 2 + 8, half * 2 + 10, T * 1.5); g.fill();   // 水に落ちる影
    g.fillStyle = f.deep; g.beginPath(); g.roundRect(-half, -half, half * 2, half * 2, T * 1.35); g.fill();   // すき間からも水が見えない（歩ける所だと分かるように）
    const m = Math.max(12, n + 4);
    for (const [q, k] of [[0.5, 1.1], [0, 1.07]]) for (let i = 0; i < m; i++) { const a = ((i + q) / m) * TAU + 0.13, len = reach(a, k); petal(g, len, (len * 3.5) / m * 0.62, a, f, 0); }
    [0.74, 0.52, 0.31].forEach((q, k) => { for (let i = 0; i < n; i++) { const len = half * q; petal(g, len, Math.min(len * 0.42, (len * 3.3) / n * 0.64), ((i + k * 0.5) / n) * TAU, f, 1); } });
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, T * 0.9); gr.addColorStop(0, f.heart); gr.addColorStop(1, `${f.heart}00`);
    g.fillStyle = gr; g.fillRect(-T, -T, T * 2, T * 2);
    g.fillStyle = f.heart; g.beginPath(); g.arc(0, 0, T * 0.4, 0, TAU); g.fill();
    for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Math.sqrt(i / 26) * T * 0.38; g.fillStyle = i % 2 ? 'rgba(255,255,255,0.7)' : f.deep; g.beginPath(); g.arc(Math.cos(a) * q, Math.sin(a) * q, 2, 0, TAU); g.fill(); }
  });
}

// ---------------- 倒したあとの花・花びらの道（床の層から） ----------------
const LAY = 0.55, STEP = 0.17, SINK = 0.5;   // 花びらの道の、花 1 輪が開く秒・となりの花までの間・沈む秒
/** 道の、j 番めの花の開きぐあい 0〜1 */
const pathK = (P, j, now) => (P.live ? clamp01((now - P.at - STEP * j) / LAY) : 1 - clamp01((now - (P.end ?? 0) - STEP * 0.5 * (P.flowers.length - 1 - j)) / SINK));
const laid = (P, now) => P.live && now - P.at >= LAY + STEP * (P.flowers.length - 1);
const covers = (f, x, y) => Math.abs(f.cx - x) <= f.r + 1 && Math.abs(f.cy - y) <= f.r + 1;
const NONE = [], KINDS = Object.keys(FLOWERS);
/** そのマスにかかる花（下から順に。ふちの花びらも。石段の行には、かからない：花びらが、段に沿って細長くのびてしまう） */
function flowersAt(m, x, y) {
  if ((!m.petalBridges?.length && !m.petalPaths?.length) || stepRow(m, y)) return NONE;
  const out = [], now = nowSec();
  for (const P of m.petalPaths ?? NONE) if (laid(P, now)) for (const f of P.flowers) if (covers(f, x, y)) out.push(f);
  for (const f of m.petalBridges ?? NONE) if (covers(f, x, y)) out.push(f);
  return out;
}
/** いちばん上の花（無ければ null） */
export const flowerAt = (m, x, y) => flowersAt(m, x, y).at(-1) ?? null;
/** 花びらの道の花だけ・残った大きな花だけ・両方（1〜3） */
const stateOf = (l) => (l.some((f) => f.r === 1) ? 1 : 0) + (l.some((f) => f.r !== 1) ? 2 : 0);
/** 覚えた床の絵の印に足す：花がかかっているマスだけ */
export const flowerSig = (m, x, y) => { const l = flowersAt(m, x, y); return l.length ? `:${l.at(-1).species}${stateOf(l)}` : ''; };
/** 同じ印を、整数で（view/floorRing.js の draw）。1〜21 億 */
export const flowerNo = (m, x, y) => { const l = flowersAt(m, x, y); return l.length ? (Math.max(0, KINDS.indexOf(l.at(-1).species)) * 3 + stateOf(l)) * 1e8 : 0; };
/** 花の、このマスにかかる所 */
export function paintFlower(g, m, x, y) {
  if (typeof document === 'undefined') return;
  for (const f of flowersAt(m, x, y)) g.drawImage(flowerSheet(f.species, f.r), (x - f.cx + f.r + 1) * T, (y - f.cy + f.r + 1) * T, T, T, x * T, y * T, T, T);
}
/** 花びらの道が、開いていくとちゅう・沈んでいくとちゅう（床の絵の上に、毎フレーム） */
export function drawPetalPaths(g, m) {
  const now = nowSec();
  for (const P of m.petalPaths ?? NONE) {
    if (laid(P, now)) continue;
    P.flowers.forEach((f, j) => {
      const k = pathK(P, j, now);
      if (k <= 0) return;
      const s = flowerSheet(f.species, f.r), e = 1 - (1 - k) ** 3, q = P.live ? 0.12 + 0.88 * e : 0.5 + 0.5 * e;
      g.save();
      g.translate((f.cx + 0.5) * T, (f.cy + 0.5) * T);
      if (P.live && k < 1) { g.globalAlpha = 0.5 * (1 - k); g.strokeStyle = flowerOf(f.species).petal; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, T * (0.6 + 1.7 * e), 0, TAU); g.stroke(); }   // 水の輪
      g.globalAlpha = Math.min(1, k * (P.live ? 4 : 1.6));
      g.rotate((P.live ? -0.7 : 0.3) * (1 - e) * (j % 2 ? -1 : 1));
      g.scale(q, q);
      g.drawImage(s, -s.width / 2, -s.height / 2);
      g.restore();
    });
  }
}

// ---------------- 咲いている花（蜜室の層から） ----------------
/** 蜜室の床の絵：花に、濃い床と置き物の影を重ねたもの。(2r + 3) マス四方（ふつうの床の絵より、1 マスずつ外まで） */
export function bloomSheet(species, P, n, deep, props) {
  const c = document.createElement('canvas');
  c.width = c.height = (n + 2) * T;
  const g = c.getContext('2d');
  g.drawImage(flowerSheet(species, (n - 1) / 2), 0, 0);
  g.translate(T, T);
  paintDeep(g, deep, P);
  g.fillStyle = 'rgba(48,10,50,0.34)';
  for (const { x, y } of props) { g.beginPath(); g.ellipse((x + 0.5) * T, (y + 0.72) * T, T * 0.46, T * 0.26, 0, 0, TAU); g.fill(); }
  return c;
}
/** もとの床が、水のマスか（開くあいだ、壁を立てない・水のまま見せる） */
const WET = new Set([DECO.LAKE, DECO.FLOATLAMP, DECO.BOAT, DECO.WATER, DECO.ONSEN, DECO.POOLW]);
export const wasWater = (was) => Boolean(was) && was.tile === TILE.WALL && WET.has(was.deco);

/** 咲きぐあい 0〜1（1 で、咲ききっている）。倒して残る花（z.kept）は、下の花の道と同じ絵なので、そのまま消える */
export function bloomK(z, now = nowSec()) {
  if (!z.live) return z.kept || z.end == null ? 0 : 1 - clamp01((now - z.end) / SHUT);
  return clamp01((now - z.at) / OPEN);
}
/** 花を描く：つぼみから、ひと回りほどけて咲く。閉じるときは、しぼんで沈む */
export function drawBloom(g, map, z, sheet, sheet2, side, color) {
  const now = nowSec(), k = bloomK(z, now), S = sheet.width, cx = (z.cx + 0.5) * T, cy = (z.cy + 0.5) * T;
  if (k <= 0) return;
  g.save();
  const n = z.r + 1, rows = Array.from({ length: n * 2 + 1 }, (_, i) => z.cy - n + i).filter((y) => !stepRow(map, y));
  if (rows.length <= n * 2) { g.beginPath(); for (const y of rows) g.rect((z.cx - n - 1) * T, y * T, (n * 2 + 3) * T, T); g.clip(); }   // 石段の行を、よける
  g.translate(cx, cy);
  if (k < 1) {   // 水の輪
    g.strokeStyle = color;
    for (let i = 0; i < 3; i++) { const u = clamp01(k * 1.5 - i * 0.22); if (u <= 0 || u >= 1) continue; g.globalAlpha = 0.5 * (1 - u); g.lineWidth = 3 - i * 0.6; g.beginPath(); g.arc(0, 0, S * (0.1 + 0.5 * u), 0, TAU); g.stroke(); }
    const e = 1 - (1 - k) ** 3;
    g.globalAlpha = Math.min(1, z.live ? k * 4 : k * 1.6);
    g.rotate((z.live ? -0.6 : 0.25) * (1 - e));
    const s = z.live ? 0.1 + 0.9 * e : 0.45 + 0.55 * e;
    g.scale(s, s);
  }
  g.drawImage(k < 1 ? flowerSheet(z.species, z.r) : sheet, -S / 2, -S / 2);   // 開ききるまでは、置き物の影の無い花
  if (sheet2) {   // 重ねた子の側は、その子の花（側のマスだけ）
    g.beginPath();
    for (const [x, y, a] of side) if (a >= 0.5) g.rect(x * T - cx, y * T - cy, T, T);
    g.clip();
    g.drawImage(sheet2, -S / 2, -S / 2);
  }
  g.restore();
}
