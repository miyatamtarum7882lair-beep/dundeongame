// File: src/ui/east/water.js
// 東洋の町の水面（2026-12-31）：湖・庭の池・湯船を、マスの目に関係なく、つながって見える水に
//   前は（ui/east3d.js の waterCached）、1 マスごとに 2 色の市松で、湯は、桃色の楕円が格子に並び、西日の階では抹茶色に見えた
//   止まった水（色・浅瀬・岸）は、床の層が 1 回だけ描いて覚える。動く物（さざ波・寄せる波・花いかだ・灯りの筋・月・鯉）は、見えている水をまとめて 1 回で
import { DECO, TILE } from '../../dungeon/tiles.js';
import { art } from '../dungeonRealism.js';
import { tileHash } from '../mapRealism.js';
import { lampSpots } from '../lampSources.js';
import { shoreOver } from '../relief/shore.js';
import { persp } from '../perspective.js';
import { SOFT, softArt, softFill } from './soft.js';

const S = SOFT;
const EAST_WATERS = new Set(['onsen', 'inn', 'sakura', 'lakeside', 'pavilion']);
const TAU = Math.PI * 2;
/** 水の色：base もとの色・blobs 大きな濃淡 [色, 濃さ, 数, 大きさ]・shallow 岸ぎわ・line さざ波（2 枚） */
const TONES = {
  lake: { base: '#1d3f60', blobs: [['30,78,112', 0.3, 16, 110], ['16,40,70', 0.34, 14, 120], ['58,116,146', 0.14, 9, 80]], shallow: '122,168,176', line: ['196,224,255', '150,196,236'] },
  pond: { base: '#1b3a4e', blobs: [['34,80,92', 0.32, 16, 90], ['12,32,52', 0.36, 14, 100], ['66,120,120', 0.13, 8, 70]], shallow: '98,140,130', line: ['190,220,240', '140,190,206'] },
  hot: { base: '#a4bcd0', blobs: [['206,222,232', 0.4, 18, 78], ['108,136,168', 0.4, 16, 96], ['255,196,218', 0.3, 11, 64], ['86,112,150', 0.24, 10, 60]], shallow: '236,240,246', line: ['255,252,254', '255,222,236'], dark: '70,96,136' },
  // 西日・夕焼けの階の湯：光の色（だいだい）を掛けると、青みが抜けて、砂の床に見えたので、もとを青緑に
  hotSun: { base: '#6fb0d6', blobs: [['150,214,232', 0.42, 18, 78], ['62,124,168', 0.42, 16, 96], ['255,190,206', 0.2, 9, 64], ['48,104,150', 0.26, 10, 60]], shallow: '186,232,240', line: ['255,248,226', '255,214,204'], dark: '34,86,128' }
};
const toneOf = (terrain, hot, A) => (hot ? (A?.orb?.kind === 'sun' ? 'hotSun' : 'hot') : terrain === 'lakeside' ? 'lake' : 'pond');

/** 止まった水の絵（512 px でくり返す） */
const still = (id) => softArt(`water:${id}`, TONES[id].base, TONES[id].blobs);
/** さざ波の、くり返す絵（横に長い弧の並び） */
const waves = (id, n) => art(`eastwave:${id}:${n}`, S, S, (g) => {
  g.lineCap = 'round';
  const col = TONES[id].line[n], hot = id !== 'lake' && id !== 'pond';
  for (let k = 0; k < (hot ? 90 : 130); k++) {
    const x = tileHash(k, n, 9871) * S, y = tileHash(n, k, 9872) * S, l = 20 + 46 * tileHash(k, n, 9873), b = 1 + 2.2 * tileHash(k, n, 9874);
    g.strokeStyle = `rgba(${col},${((hot ? 0.16 : 0.1) + 0.2 * tileHash(k, n, 9875)).toFixed(3)})`;
    g.lineWidth = 1 + (hot ? 1.8 : 0.9) * tileHash(k, n, 9876);
    const put = (d) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); g.moveTo(x + ox - l / 2, y + oy + d); g.quadraticCurveTo(x + ox, y + oy + d - b * 2, x + ox + l / 2, y + oy + d); g.stroke(); } };
    if (hot) { const c = g.strokeStyle; g.strokeStyle = `rgba(${TONES[id].dark},0.2)`; put(2.6); g.strokeStyle = c; }   // にごった湯は、波の影も（波が見えないと、白い床に見えた）
    put(0);
  }
});
/** 花いかだ：水に浮いた花びらの、いくつもの帯 */
const raft = () => art('eastraft', S, S, (g) => {
  for (let k = 0; k < 230; k++) {
    const band = Math.floor(tileHash(k, 1, 9881) * 4), along = tileHash(k, 2, 9882) * S, off = (tileHash(k, 3, 9883) + tileHash(k, 4, 9884) - 1) * 44;
    const x = along, y = ((band * 128 + 40 + 26 * Math.sin((along / S) * TAU + band * 2) + off) % S + S) % S;
    g.fillStyle = tileHash(k, 5, 9885) < 0.55 ? 'rgba(255,190,214,0.86)' : 'rgba(255,228,238,0.82)';
    g.beginPath(); g.ellipse(x, y, 3 + 1.4 * tileHash(k, 6, 9886), 1.9, tileHash(k, 7, 9887) * 3, 0, TAU); g.fill();
  }
});
const isLake = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.tiles[y * map.w + x] === TILE.WALL && (map.deco[y * map.w + x] === DECO.LAKE || map.deco[y * map.w + x] === DECO.ONSEN);
/** 止まった水 1 マス：大きな濃淡・岸ぎわの浅瀬・岸 */
export function paintEastWater(g, map, T, x, y, terrain, dk, A) {
  const px = x * T, py = y * T, id = toneOf(terrain, dk === DECO.ONSEN, A);
  g.fillStyle = softFill(g, `w:${id}`, still(id));
  g.fillRect(px, py, T, T);
  const col = TONES[id].shallow, out = (dx, dy) => x + dx < 0 || y + dy < 0 || x + dx >= map.w || y + dy >= map.h;
  const band = (dx, dy, x0, y0, x1, y1, a) => {
    if (out(dx, dy) || isLake(map, x + dx, y + dy)) return;
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, `rgba(${col},${a})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(px, py, T, T);
  };
  band(0, 1, px, py + T, px, py + T * 0.35, 0.34);
  band(-1, 0, px, py, px + T * 0.55, py, 0.26);
  band(1, 0, px + T, py, px + T * 0.45, py, 0.26);
  let n = 0;   // 奥の岸と家の、暗い映り：岸から 3 マスで消える（手前ほど、空が映って明るい）
  while (n < 4 && y - n - 1 >= 0 && isLake(map, x, y - n - 1)) n++;
  if (n < 4 && y - n - 1 >= 0) {
    const at = (k) => Math.max(0, 0.36 * (1 - k / 3.4)), gr = g.createLinearGradient(0, py, 0, py + T);
    gr.addColorStop(0, `rgba(40,34,62,${at(n).toFixed(3)})`);
    gr.addColorStop(1, `rgba(40,34,62,${at(n + 1).toFixed(3)})`);
    g.fillStyle = gr;
    g.fillRect(px, py, T, T);
  }
  shoreOver(g, map, T, x, y, dk, terrain);
}
/** 湖のほとりの、まだ見ていない湖・地図の外：ずっと水（向こう岸の家は、もう無い） */
export function lakeFog(g, map, T, x, y, w, h, time) {
  const y1 = Math.min(y + h, (map.district?.shore ?? 0) * T);
  if (y1 <= y) return;
  g.fillStyle = softFill(g, 'w:lake', still('lake'));
  g.fillRect(x, y, w, y1 - y);
  if (typeof DOMMatrix === 'undefined') return;
  g.beginPath(); g.rect(x, y, w, y1 - y);   // さざ波も、地図の外まで同じ物を（前は、地図のふちで波が切れて、四角い継ぎ目が見えた）
  ripples(g, 'lake', time);
}

// ---------------- 動く物 ----------------
/** さざ波 2 枚を、いまの道すじ（path）に塗る。世界の座標と時間だけで決まるので、別々に塗ってもつながる */
function ripples(g, id, time) {
  const mod = (v) => ((v % S) + S) % S;
  const lay = (n, vx, vy, bob) => { const p = softFill(g, `${id}:${n}`, waves(id, n)); p.setTransform(new DOMMatrix([1, 0, 0, 1, mod(time * vx), mod(time * vy + bob * Math.sin(time * 0.6 + vx))])); g.fillStyle = p; g.fill(); };
  lay(0, 4.5, 2, 3);
  lay(1, -3.2, 2.6, 3);
}
const spotsCache = new WeakMap();
/** その階の、池（つながった水）のまん中と、水ぎわの灯り */
function spotsOf(map, terrain) {
  let P = spotsCache.get(map);
  if (P) return P;
  spotsCache.set(map, P = { ponds: [], lamps: [] });
  const seen = new Uint8Array(map.w * map.h);
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || !isLake(map, i % map.w, Math.floor(i / map.w))) continue;
    const st = [i];
    let n = 0, sx = 0, sy = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    seen[i] = 1;
    while (st.length) {
      const j = st.pop(), x = j % map.w, y = (j - x) / map.w;
      n++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (y + dy) * map.w + x + dx; if (isLake(map, x + dx, y + dy) && !seen[k]) { seen[k] = 1; st.push(k); } }
    }
    if (n >= 5) P.ponds.push({ n, cx: sx / n + 0.5, cy: sy / n + 0.5, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  P.ponds.sort((a, b) => b.n - a.n);
  const add = (x, y, col) => { for (let d = 1; d <= 4; d++) if (isLake(map, x, y + d)) { P.lamps.push({ x, y: y + d, col, k: 1.15 - d * 0.18 }); return; } };
  for (const L of lampSpots(map, terrain).all) if (L.wall) add(Math.round(L.x), L.y, L.col);
  for (let i = 0; i < seen.length; i++) if (map.deco[i] === DECO.LANTERN) add(i % map.w, Math.floor(i / map.w), '255,186,110');
  return P;
}

/** 見えている水のマス cells（[x, y, x, y, …]）の上に。A：その階の空と光 */
export function eastWaterAnim(g, map, cells, T, time, terrain, A) {
  if (!cells.length || typeof DOMMatrix === 'undefined') return;
  const hot = map.deco[cells[1] * map.w + cells[0]] === DECO.ONSEN, id = toneOf(terrain, hot, A), P = spotsOf(map, terrain);
  if (terrain === 'lakeside') surf(g, map, cells, T, time);
  g.save();
  g.beginPath();
  for (let k = 0; k < cells.length; k += 2) {
    const x = cells[k], y = cells[k + 1];
    let x1 = x;
    while (k + 2 < cells.length && cells[k + 2] === x1 + 1 && cells[k + 3] === y) { x1++; k += 2; }
    g.rect(x * T, y * T, (x1 - x + 1) * T, T);
  }
  const mod = (v) => ((v % S) + S) % S;
  const lay = (key, src, vx, vy, bob) => { const p = softFill(g, key, src); p.setTransform(new DOMMatrix([1, 0, 0, 1, mod(time * vx), mod(time * vy + bob * Math.sin(time * 0.6 + vx))])); g.fillStyle = p; g.fill(); };
  ripples(g, id, time);
  g.clip();
  for (const L of P.lamps) if (map.visible[L.y * map.w + L.x]) streak(g, L, T, time, hot ? 0.5 : 0.62);
  if (terrain === 'sakura') lay('raft', raft(), 4, 0.6, 2);
  const pond = P.ponds[0];
  if (pond && (terrain === 'pavilion' || terrain === 'inn')) {
    for (let k = 0; k < P.ponds.length && k < 2; k++) koi(g, P.ponds[k], T, time, k);
  }
  g.restore();
}

/** 寄せて返す波：砂浜の上へ、うすい水の膜と、白い泡の線。引いたあとの砂は、しばらくぬれている（ふちは ui/relief/shore.js の砂の絵） */
function surf(g, map, cells, T, time) {
  const PER = 5.4, reach = (x) => T * (0.1 + 0.34 * (0.5 + 0.5 * Math.sin((time / PER) * TAU + x * 0.31 + 0.8 * Math.sin(x * 0.17))) ** 1.5);
  g.save();
  for (let k = 0; k < cells.length; k += 2) {
    const x = cells[k], y = cells[k + 1] + 1, i = y * map.w + x;
    if (y >= map.h || !map.explored[i] || map.deco[i] !== DECO.SAND || map.tiles[i] === TILE.WALL) continue;
    const px = x * T, py = y * T, a = reach(x), m = reach(x + 0.5), b = reach(x + 1);
    const edge = () => { g.moveTo(px, py + a); g.quadraticCurveTo(px + T / 2, py + 2 * m - (a + b) / 2, px + T, py + b); };
    const film = g.createLinearGradient(0, py, 0, py + Math.max(a, m, b));   // 水のマスとのさかいでは、うすく
    film.addColorStop(0, 'rgba(120,158,168,0.06)'); film.addColorStop(1, 'rgba(108,150,164,0.4)');
    g.fillStyle = film;
    g.beginPath(); edge(); g.lineTo(px + T, py); g.lineTo(px, py); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,252,250,0.82)'; g.lineWidth = 2.6;
    g.beginPath(); edge(); g.stroke();
    g.strokeStyle = 'rgba(255,252,250,0.26)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(px, py + a * 0.45 - 3); g.quadraticCurveTo(px + T / 2, py + m * 0.45, px + T, py + b * 0.45 - 3); g.stroke();
  }
  g.restore();
}
/** 水に映る灯り：手前へのびる、ゆらぐ縦の筋（4 つに切れて、左右へずれる） */
function streak(g, L, T, time, k) {
  const cx = (L.x + 0.5) * T, y0 = L.y * T + 8;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let n = 0; n < 5; n++) {
    const a = k * L.k * (0.42 - 0.07 * n), w = 9 + n * 2.6, h = 20, dx = Math.sin(time * 1.05 + n * 1.5 + L.x) * (1.2 + n * 1.1), y = y0 + n * (h + 5);
    const gr = g.createLinearGradient(cx + dx - w, 0, cx + dx + w, 0);
    gr.addColorStop(0, `rgba(${L.col},0)`); gr.addColorStop(0.5, `rgba(${L.col},${a.toFixed(3)})`); gr.addColorStop(1, `rgba(${L.col},0)`);
    g.fillStyle = gr;
    g.fillRect(cx + dx - w, y, w * 2, h);
  }
  g.restore();
}
/** 湖のほとり：水の切り抜き（ui/life/mirror.js）に、まだ見ていない湖と、地図の外の水も足す（映った月の光が、地図のふちで、まっすぐに切れていた） */
export function lakeClip(g, { map, T, camX, camYt, xa, xb, ya, yb, lw, hzY }) {
  const shore = map.terrain === 'lakeside' ? map.district?.shore ?? 0 : 0;
  if (!shore) return;
  const G = (x, y) => persp.ground(x * T - camX, y * T - camYt);
  const quad = (x0, y0, x1, y1) => { const q = [G(x0, y0), G(x1, y0), G(x1, y1), G(x0, y1)]; if (q.some((p) => p.z != null && p.z <= 1)) return; q.forEach((p, n) => { if (n) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }); g.closePath(); };
  const top = G(map.w / 2, 0);
  if (hzY > 0 && top.y > hzY) g.rect(0, hzY, lw, top.y - hzY);
  quad(-30, 0, 0, shore); quad(map.w, 0, map.w + 30, shore);
  for (let y = Math.max(0, ya); y < Math.min(shore, yb + 1); y++) for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
    const x0 = x;
    while (x <= Math.min(map.w - 1, xb) && !map.explored[y * map.w + x]) x++;
    if (x > x0) quad(x0, y, x, y + 1);
  }
}
/**
 * 池・湖に映る月（日）：空の月の、地平をはさんだ下に。丸い光が、下へいくほど横の筋に切れて、ゆっくりゆらぐ
 *   画面の上で描く（床の絵に描くと、手前へつぶれて、ふちがぎざぎざになった）。水の形の切り抜きは、呼ぶ側（ui/life/mirror.js）
 *   宿の中庭は、空が見えないので、月夜の階だけ、いつも同じ向きに
 */
export function eastOrbOnWater(F) {
  const { g, map, A, T, cityT, hzY, camX, camYt, time } = F;
  if (!A || !cityT || !EAST_WATERS.has(cityT)) return;
  const sun = A.orb?.kind === 'sun';
  let o = F.orb, y0 = o && hzY > 0 ? hzY + (hzY - o.y) * 1.35 : 0;
  if (cityT === 'inn') {   // 池のまん中の、少し手前に
    const p = spotsOf(map, cityT).ponds[0], q = p && A.orb && !sun ? persp.ground((p.cx - 0.3) * T - camX, (p.cy + 0.25) * T - camYt) : null;
    o = q && (q.z == null || q.z > 60) ? { x: q.x, r: 20 * q.s, k: 1 } : null;
    y0 = q?.y ?? 0;
  }
  if (!o || !(y0 > 0)) return;
  const R = Math.min(30, o.r * 1.1) * (cityT === 'inn' ? 1 : 0.6 + 0.4 * (A.orb?.phase ?? 1)), H = R * 0.82, k = o.k * (cityT === 'onsen' ? 0.4 : 1) * (sun ? 0.7 : 1), n = 15, h = (2 * H) / n;
  const core = sun ? '255,238,190' : '252,248,232';
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.translate(o.x, y0);
  g.scale(1, 0.62);
  const gl = g.createRadialGradient(0, 0, R * 0.4, 0, 0, R * 4.6);
  gl.addColorStop(0, `rgba(${A.key},${(0.34 * k).toFixed(3)})`); gl.addColorStop(1, `rgba(${A.key},0)`);
  g.fillStyle = gl; g.fillRect(-R * 4.6, -R * 4.6, R * 9.2, R * 9.2);
  g.restore();
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let q = 0; q < n; q++) {
    const v = ((q + 0.5) / n) * 2 - 1, low = Math.max(0, v + 0.2), w = R * Math.sqrt(1 - v * v) * (1 + 0.1 * low * Math.sin(time * 1.1 + q * 2)), dx = Math.sin(time * 0.95 + q * 0.8) * (0.5 + 4.2 * low);
    g.fillStyle = `rgba(${core},${((0.78 - 0.26 * low) * k).toFixed(3)})`;
    g.fillRect(o.x - w + dx, y0 + v * H - h / 2, w * 2, h * (1 - 0.4 * low) + 0.3);
  }
  for (let q = 0; q < 9; q++) {   // 手前へのびる、光の道
    const y = y0 + H * 1.25 + q * (5 + q * 1.5), w = R * (0.62 - 0.035 * q) * (0.72 + 0.28 * Math.sin(time * 1.05 + q * 1.7)), dx = Math.sin(time * 0.8 + q * 1.3) * (3 + q * 1.3);
    g.fillStyle = `rgba(${core},${(0.34 * (1 - q / 9.5) * k).toFixed(3)})`;
    g.fillRect(o.x - w + dx, y, w * 2, 2 + q * 0.16);
  }
  g.restore();
}
/** 錦鯉：池をゆっくり回る 2 匹と、ときどき広がる輪 */
function koi(g, p, T, time, n) {
  const rx = Math.max(0.5, p.w * 0.27) * T, ry = Math.max(0.3, p.h * 0.24) * T;
  for (let f = 0; f < 2; f++) {
    const t = time * (0.16 + 0.03 * f) + f * 2.7 + n, at = (q) => [p.cx * T + Math.cos(q) * rx * (0.9 + 0.2 * Math.sin(q * 2 + f)), p.cy * T + Math.sin(q) * ry + f * 6];
    const [x, y] = at(t), [x2, y2] = at(t + 0.05), a = Math.atan2(y2 - y, x2 - x), tail = Math.sin(time * 2.6 + f) * 0.35;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = 'rgba(6,14,24,0.4)'; g.beginPath(); g.ellipse(0, 6, 15, 5, 0, 0, TAU); g.fill();
    g.fillStyle = f ? 'rgba(240,226,214,0.82)' : 'rgba(226,92,56,0.84)';
    g.beginPath(); g.ellipse(0, 0, 14, 5, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-11, 0); g.lineTo(-22, -5 + tail * 9); g.lineTo(-19, tail * 9); g.lineTo(-22, 5 + tail * 9); g.closePath(); g.fill();
    g.fillStyle = f ? 'rgba(222,84,54,0.85)' : 'rgba(255,240,228,0.85)';
    g.beginPath(); g.ellipse(3, 0, 4.4, 3, 0, 0, TAU); g.ellipse(-6, 0.6, 2.8, 2.2, 0, 0, TAU); g.fill();
    g.restore();
    const per = 7 + 2 * f, s = Math.floor(time / per + f * 0.5), u = (time / per + f * 0.5 - s) * per / 2.4;   // 輪：7〜9 秒に 1 回
    if (u < 1) {
      const [rx0, ry0] = at((s - f * 0.5) * per * (0.16 + 0.03 * f) + f * 2.7 + n);
      g.strokeStyle = `rgba(220,236,255,${(0.42 * (1 - u)).toFixed(3)})`; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(rx0, ry0, 6 + 34 * u, 5 + 30 * u, 0, 0, TAU); g.stroke();
    }
  }
}
