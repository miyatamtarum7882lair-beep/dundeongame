// File: src/ui/academy/rooms.js
// 学園の、部屋の中の壁（2026-12-31）：ほんとうの縦横の比（幅 T・高さ H）の、1 枚の絵
//   前は 64×64 の絵を、高さ 200 に引きのばして貼っていた（掲示も時計も、縦に 3 倍のびていた）。寮・体育館・更衣室は、中に入っても、外のれんがの壁のままだった
//   どの壁にも、部屋の種類（wallKind）と、その部屋にありそうな物を 1 つ（wallSpec）。絵は種類ごとに 1 枚を覚えて使いまわす
//   窓は、その向こうの 3 マスに部屋が無い壁だけに（windowLight.js の、床に落ちる光と同じ決め方：outWindow）。となりの部屋とのあいだは、すりガラスの高窓
//   動く物（カーテンのすそ・幕・灯り）は ./life.js
import { art } from '../dungeonRealism.js';
import { hash } from '../cellHash.js';
import { decoHeart } from '../drawKit.js';
import { winSky } from '../atmosphere.js';
import { TILE, DECO } from '../../dungeon/tiles.js';

const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const fade = (g, x, y, w, h, ...stops) => { const gr = g.createLinearGradient(0, y, 0, y + h); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); g.fillStyle = gr; g.fillRect(x, y, w, h); };
const fadeX = (g, x, y, w, h, a, b) => { const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(x, y, w, h); };
const disc = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };

// ---------------- どの部屋の壁か ----------------
/** 外のマップ（空の見える所）の中で、部屋の中とみなす床 */
const INDOOR = {
  dormShrine: new Set([DECO.CLASSFLOOR, DECO.BED, DECO.HALLWAY]),
  gymField: new Set([DECO.GYMFLOOR, DECO.EBUTAI, DECO.CLASSFLOOR]),
  poolBeach: new Set([DECO.TILEF])
};
const wallCell = (map, x, y) => x < 0 || y < 0 || x >= map.w || y >= map.h || (map.tiles[y * map.w + x] === TILE.WALL && (!map.deco[y * map.w + x] || map.deco[y * map.w + x] === DECO.BBOARD));
/** そのマスの床の種類（置き物の下は、となりの床と同じ。壁・地図の外は -1） */
export function floorKind(map, x, y) {
  if (wallCell(map, x, y)) return -1;
  const i = y * map.w + x;
  if (map.tiles[i] !== TILE.WALL && map.deco[i] > 0) return map.deco[i];
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const j = (y + dy) * map.w + x + dx; if (x + dx >= 0 && y + dy >= 0 && x + dx < map.w && y + dy < map.h && map.tiles[j] !== TILE.WALL && map.deco[j] > 0) return map.deco[j]; }
  return 0;
}
/** そのマスは、部屋の中か（外のマップだけ。中のマップは、いつも中） */
export const insideAt = (map, x, y) => { const S = INDOOR[map.terrain]; return !S || S.has(floorKind(map, x, y)); };
/** 主人公が部屋の中にいるとき、外の舞うもの（花びら・蛍）を、どれだけ残すか（1 外・0.12 部屋のまん中）。戸をくぐるあいだに、なめらかに変わる */
export function airInside(map, hr) {
  if (!INDOOR[map.terrain] || !hr) return 1;
  const x0 = Math.floor(hr.x), y0 = Math.floor(hr.y), u = hr.x - x0, v = hr.y - y0, q = (dx, dy) => (insideAt(map, x0 + dx, y0 + dy) ? 1 : 0);
  return 1 - 0.88 * ((q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v);
}
/** 部屋の壁か（まわりのどれかが、部屋の中） */
const roomWallAt = (map, x, y) => [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].some(([dx, dy]) => insideAt(map, x + dx, y + dy));
/** 外に面した壁か（まわりのどれかが、外の地面） */
const outWallAt = (map, x, y) => [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].some(([dx, dy]) => !wallCell(map, x + dx, y + dy) && !insideAt(map, x + dx, y + dy));
/** 主人公より手前の壁か（0 いいえ・1 はい。歩いているあいだは、あいだの値）：手前の壁は、窓も黒板も無い無地にする（溶けた壁の絵が、床の上に浮いて見えた） */
export const frontWall = (y, hero) => (hero ? Math.max(0, Math.min(1, y - hero.y)) : 0);
/** 壁の 4 つの辺（開いている辺）を、部屋がわ（inn。無ければ null）と、外がわ（out）に分ける：瓦の軒・階のさかい目の帯は、外がわだけ */
export function roomSides(map, x, y, open) {
  if (!INDOOR[map.terrain]) return { inn: null, out: open };
  const inn = {}, out = {};
  let any = false;
  for (const [k, dx, dy] of [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]]) { const q = open[k] && insideAt(map, x + dx, y + dy); inn[k] = q; out[k] = open[k] && !q; any ||= q; }
  return { inn: any ? inn : null, out };
}
/** 部屋の壁の上の面（真上から）：平らな漆喰と、木のふち。前は、寮の部屋のあいだの壁まで、瓦屋根だった。外の建物は false */
export function roomCap(g, map, T, x, y, terrain) {
  if (terrain !== 'dormShrine' || !roomWallAt(map, x, y) || outWallAt(map, x, y)) return false;
  const px = x * T, py = y * T;
  box(g, '#6d5a4e', px, py, T, T);
  for (let k = 0; k < 10; k++) box(g, k % 2 ? 'rgba(255,240,220,0.06)' : 'rgba(30,10,10,0.10)', px + hash(x + k, y, 1631) * (T - 6), py + hash(x, y + k, 1632) * (T - 3), 6, 2);
  for (const [dx, dy, a] of [[0, -1, [0, 0, T, 5]], [0, 1, [0, T - 5, T, 5]], [-1, 0, [0, 0, 5, T]], [1, 0, [T - 5, 0, 5, T]]]) if (!wallCell(map, x + dx, y + dy)) { box(g, '#a3805f', px + a[0], py + a[1], a[2], a[3]); box(g, 'rgba(255,236,206,0.28)', px + a[0], py + a[1], a[2] > 5 ? a[2] : 1.4, a[2] > 5 ? 1.4 : a[3]); }
  return true;
}
/** 外の灯りを掛けない壁か（ui/lampSources.js）：部屋の中の壁と、窓・絵・掲示のある壁 */
export const lampBlocked = (map, terrain, x, y) => { const s = wallSpec(map, terrain, x, y); return Boolean(s && (s.item || INDOOR[terrain])); };
/** 部屋の壁の絵（1 枚で高さいっぱい）が貼ってあるか */
export const hasRoomFace = (map, terrain, x, y) => Boolean(wallSpec(map, terrain, x, y));

const BASE_OF = new Set(['classWing', 'clinicLab', 'canteen', 'bookMusic', 'councilRoom', 'gymField', 'poolBeach', 'dormShrine']);
/** そのマスの部屋の種類（地図の district.zones） */
export const zoneAt = (map, x, y) => map.district?.zones?.find((z) => x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h)?.kind ?? null;
/** その面の、部屋の種類（外の壁は null） */
function wallKind(map, terrain, nx, ny) {
  const d = floorKind(map, nx, ny);
  if (INDOOR[terrain] && !INDOOR[terrain].has(d)) return null;
  const z = zoneAt(map, nx, ny);
  if (terrain === 'classWing') return d === DECO.GRAVEL ? 'court' : 'school';
  if (terrain === 'clinicLab') return z === 'lab' || z === 'prep' || z === 'potion' || z === 'store' ? 'lab' : 'clinic';
  if (terrain === 'canteen') return z === 'kitchen' || z === 'homeEc' || z === 'pantry' ? 'kitchen' : 'dining';
  if (terrain === 'bookMusic') return z === 'music' || z === 'studio' ? 'music' : 'library';
  if (terrain === 'councilRoom') return 'council';
  if (terrain === 'gymField') return d === DECO.CLASSFLOOR ? 'club' : 'gym';
  if (terrain === 'poolBeach') return 'locker';
  return d === DECO.HALLWAY ? 'dormHall' : 'dorm';
}

/**
 * 部屋の種類ごとの、壁の物の割合：[物, ここまでの値（0〜1）]。window は、向こうが部屋なら inner（すりガラス）か、かわりの物に替わる
 *   値の順は、むかしの絵の決め方と同じ種（窓の場所は変わらない）
 */
const ITEMS = {
  school: { seed: 1300, list: [['window', 0.28], ['poster', 0.42], ['notice', 0.52], ['clock', 0.57], ['hydrant', 0.62]], inner: ['inner', 'inner', 'notice', ''] },
  court: { seed: 1300, list: [['litwin', 0.46], ['pipe', 0.56]] },
  clinic: { seed: 1310, list: [['window', 0.24], ['cross', 0.33], ['chart', 0.42], ['notice', 0.48], ['clock', 0.52]], inner: ['inner', 'chart', 'inner', ''] },
  lab: { seed: 1310, list: [['window', 0.24], ['table', 0.36], ['bottles', 0.56], ['clock', 0.6]], inner: ['inner', 'bottles', 'table', ''] },
  dining: { seed: 1321, list: [['window', 0.24], ['menu', 0.4], ['poster', 0.5], ['clock', 0.55]], inner: ['inner', 'inner', 'menu', 'poster'] },
  kitchen: { seed: 1321, list: [['window', 0.24], ['pans', 0.52], ['bottles', 0.64]], inner: ['pans', 'bottles', 'inner'] },
  library: { seed: 1330, list: [['window', 0.22], ['score', 0.34], ['clock', 0.4]], inner: ['score', '', 'inner'] },
  music: { seed: 1330, list: [['window', 0.22], ['score', 0.42], ['clock', 0.46]], inner: ['score', ''] },
  council: { seed: 1340, list: [['window', 0.2], ['portrait', 0.34]], inner: ['portrait', ''] },
  gym: { seed: 1350, list: [['bars', 0.2], ['banner', 0.3]] },
  club: { seed: 1350, list: [['window', 0.22], ['pennant', 0.42], ['poster', 0.56]], inner: ['pennant', 'poster', ''] },
  locker: { seed: 1360, list: [['vent', 0.3], ['poster', 0.42]] },
  dorm: { seed: 1371, list: [['window', 0.3], ['shelf', 0.5], ['garland', 0.68]], inner: ['garland', 'shelf', ''] },
  dormHall: { seed: 1371, list: [['window', 0.18], ['notice', 0.32], ['clock', 0.38]], inner: ['notice', ''] }
};
/** 窓の大きさ（ドット）：w 幅・h0・h1 床からの高さ */
const WIN = {
  school: { w: 44, h0: 76, h1: 164 }, clinic: { w: 42, h0: 82, h1: 164 }, lab: { w: 42, h0: 82, h1: 164 }, dining: { w: 44, h0: 78, h1: 162 }, kitchen: { w: 42, h0: 104, h1: 166 },
  library: { w: 34, h0: 78, h1: 176 }, music: { w: 34, h0: 78, h1: 176 }, council: { w: 34, h0: 80, h1: 178 }, club: { w: 42, h0: 84, h1: 168 }, dorm: { w: 42, h0: 74, h1: 158 }, dormHall: { w: 34, h0: 84, h1: 164 }
};
const DIRS = { 0: [0, 1], '-1': [-1, 0], 1: [1, 0] };
const specs = new WeakMap();
/** そのマスの面の、部屋の種類と、壁の物：{ kind, item, v, post }。外の壁は null。side：0 手前（南）・-1 西・1 東 */
export function wallSpec(map, terrain, x, y, side = 0) {
  if (!BASE_OF.has(terrain) || !map.deco) return null;
  let M = specs.get(map);
  if (!M) specs.set(map, M = new Map());
  const key = ((y + 8) * 512 + x + 8) * 3 + side + 1;
  let s = M.get(key);
  if (s !== undefined) return s;
  const [dx, dy] = DIRS[side], kind = wallKind(map, terrain, x + dx, y + dy);
  s = null;
  if (kind) {
    const I = ITEMS[kind], q = side ? hash(x * 3 + side + 5, y, I.seed) : hash(x, y, I.seed);
    let item = I.list.find(([, k]) => q < k)?.[0] ?? '';
    if (map.deco?.[y * map.w + x] === DECO.BBOARD && !side) item = 'board';
    else if (item === 'window') { for (let k = 1; k <= 3; k++) if (!wallCell(map, x - dx * k, y - dy * k)) { item = I.inner[Math.floor(hash(x, y, 1392) * I.inner.length)]; break; } }   // 向こうに部屋がある
    if (kind === 'gym' && !side && floorKind(map, x, y + 1) === DECO.EBUTAI) item = '';   // 舞台のうしろ：幕が下がる（./life.js）
    const at = side ? y : x, B = (ex) => map.decoAt?.(x + ex, y) === DECO.BBOARD;
    s = { kind, item, v: Math.floor(hash(x, y, 1391 + side) * 4), post: at % 3 === 0 ? 1 : 0, ends: item === 'board' ? (B(-1) ? 0 : 1) + (B(1) ? 0 : 2) : 0 };
  }
  M.set(key, s);
  return s;
}
/** 外の光の入る窓か（窓の光。ui/windowLight.js）：hw 幅の半分・h0・h1 高さ（ドット） */
export function outWindow(map, terrain, x, y) {
  const s = wallSpec(map, terrain, x, y);
  if (s?.item !== 'window') return null;
  const W = WIN[s.kind];
  return { hw: W.w / 2 - 2, h0: W.h0 + 3, h1: W.h1 - 3, kind: s.kind };
}

// ---------------- 地の壁 ----------------
const specks = (g, T, H, s, n = 46) => { for (let k = 0; k < n; k++) box(g, k % 2 ? 'rgba(60,40,30,0.07)' : 'rgba(255,250,240,0.10)', hash(k, s, 1501) * T, hash(s, k, 1502) * H, 2, 1.5); };
/** 腰板：縦の板 4 枚・上の見切り・幅木 */
function boards(g, T, H, h, cols, rail, foot = 10) {
  const w = T / 4, y = H - h;
  for (let i = 0; i < 4; i++) {
    box(g, cols[i % cols.length], i * w, y, w, h);
    box(g, 'rgba(0,0,0,0.32)', i * w, y, 1.2, h); box(g, 'rgba(255,230,190,0.13)', i * w + 1.4, y, 1, h);
    g.strokeStyle = 'rgba(40,20,8,0.20)'; g.lineWidth = 1; g.beginPath(); g.moveTo(i * w + 6, y); g.bezierCurveTo(i * w + 9, y + h * 0.3, i * w + 4, y + h * 0.7, i * w + 8, H); g.stroke();
  }
  fade(g, 0, y, T, h, 'rgba(255,240,214,0.10)', 'rgba(20,6,4,0.24)');
  box(g, rail, 0, y - 5, T, 5); box(g, 'rgba(255,240,214,0.42)', 0, y - 5, T, 1.3); box(g, 'rgba(0,0,0,0.34)', 0, y, T, 2.4);
  box(g, rail, 0, H - foot, T, foot); box(g, 'rgba(255,240,214,0.26)', 0, H - foot, T, 1); box(g, 'rgba(0,0,0,0.3)', 0, H - 3, T, 3);
}
/** 四角いタイル：s 1 枚の大きさ・上のはし h */
function tileWall(g, T, H, h, s, cols, grout, seed) {
  const n = Math.round(T / s), y0 = H - h, rows = Math.ceil(h / s);
  box(g, grout, 0, y0, T, h);
  for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
    const x = c * s + 0.6, y = y0 + r * s + 0.6, w = s - 1.2, hh = Math.min(s - 1.2, H - y);
    if (hh <= 0) continue;
    box(g, cols[Math.floor(hash(c + seed, r, 1511) * cols.length)], x, y, w, hh);
    box(g, 'rgba(255,255,255,0.42)', x, y, w, 1); box(g, 'rgba(255,255,255,0.55)', x + 1.6, y + 1.8, 3, 1);
    box(g, 'rgba(40,40,70,0.10)', x, y + hh - 1.2, w, 1.2);
  }
}
const topShade = (g, T) => fade(g, 0, 0, T, 20, 'rgba(20,8,20,0.34)', 'rgba(20,8,20,0)');
/** 柱形（3 マスに 1 本）：壁と同じ色の、うすい出っぱり */
const pilaster = (g, H, c, w = 8) => { box(g, c, 0, 0, w, H); box(g, 'rgba(255,250,240,0.34)', 0, 0, 1.2, H); fadeX(g, w, 0, 5, H, 'rgba(20,8,16,0.28)', 'rgba(20,8,16,0)'); };

const BASE = {
  school(g, T, H, s) { fade(g, 0, 0, T, H, '#e2d6c0', '#d2c3a8'); specks(g, T, H, 1); if (s.post) pilaster(g, H, '#cdbfa6'); box(g, 'rgba(120,96,70,0.5)', 0, H - 176, T, 2); box(g, 'rgba(255,250,238,0.4)', 0, H - 177, T, 1); boards(g, T, H, 64, ['#80603f', '#896845', '#775838', '#8d6d49'], '#5f432b'); },
  // 中庭に面した、外の壁：クリーム色のコンクリート・水切りの線・雨だれ
  court(g, T, H, s) {
    fade(g, 0, 0, T, H, '#ddd3c1', '#c4b9a6'); specks(g, T, H, 7, 70);
    for (const h of [172, 72]) { box(g, 'rgba(70,56,44,0.34)', 0, H - h, T, 2); box(g, 'rgba(255,252,244,0.45)', 0, H - h + 2, T, 1); }
    for (let k = 0; k < 4; k++) fade(g, hash(k, 4, 1521) * T, H - 170, 3, 50 + 40 * hash(4, k, 1522), 'rgba(80,66,56,0.16)', 'rgba(80,66,56,0)');
    box(g, '#a59b8b', 0, H - 26, T, 26); box(g, '#c9bfae', 0, H - 26, T, 1.6); fade(g, 0, H - 20, T, 20, 'rgba(50,70,40,0)', 'rgba(50,70,40,0.36)');
    if (s.post) pilaster(g, H, '#cbc0ae', 9);
  },
  clinic(g, T, H, s) { fade(g, 0, 0, T, H, '#f0f2f5', '#dde3e9'); specks(g, T, H, 2, 24); if (s.post) pilaster(g, H, '#dde2e8'); tileWall(g, T, H, 92, 16, ['#e6ecf1', '#dfe6ec', '#ebf0f4'], '#bac6d0', 3); box(g, '#8fd3c2', 0, H - 101, T, 8); box(g, '#c6ece2', 0, H - 101, T, 1.6); box(g, 'rgba(20,60,60,0.24)', 0, H - 93, T, 1.6); box(g, '#98a5b0', 0, H - 9, T, 9); box(g, '#c6d0d8', 0, H - 9, T, 1.2); },
  lab(g, T, H, s) { fade(g, 0, 0, T, H, '#eceff2', '#d8dee4'); if (s.post) pilaster(g, H, '#d8dde4'); tileWall(g, T, H, 108, 16, ['#dfe6ec', '#d7dfe6', '#e5ebf0'], '#aebac6', 5); box(g, '#e79abb', 0, H - 115, T, 6); box(g, '#ffd2e2', 0, H - 115, T, 1.4); box(g, '#7e8b98', 0, H - 10, T, 10); box(g, '#b4bfc9', 0, H - 10, T, 1.2); },
  dining(g, T, H, s) { fade(g, 0, 0, T, H, '#efdfbe', '#dfc89e'); specks(g, T, H, 3); if (s.post) pilaster(g, H, '#dcc8a0'); tileWall(g, T, H, 70, 12.8, ['#c07a48', '#b46f40', '#cb8852', '#a9653a'], '#7c4b2a', 1); box(g, '#8f5a30', 0, H - 76, T, 6); box(g, 'rgba(255,232,196,0.5)', 0, H - 76, T, 1.4); box(g, 'rgba(0,0,0,0.3)', 0, H - 70, T, 2); box(g, '#7a4a28', 0, H - 9, T, 9); },
  kitchen(g, T, H, s) { fade(g, 0, 0, T, H, '#f0e6d2', '#e2d5bb'); if (s.post) pilaster(g, H, '#e0d3ba'); tileWall(g, T, H, 142, 12.8, ['#f1efe8', '#e9e6de', '#f6f4ee'], '#c9bfae', 2); for (let c = 0; c < 5; c++) box(g, c % 2 ? '#e88a72' : '#f0c078', c * 12.8 + 0.6, H - 142, 11.6, 6); box(g, '#9a8b78', 0, H - 9, T, 9); },
  library(g, T, H, s) {
    fade(g, 0, 0, T, H, '#74543c', '#5e4230'); for (let k = 0; k < 8; k++) box(g, k % 2 ? 'rgba(255,220,170,0.05)' : 'rgba(20,6,2,0.08)', k * 8, 0, 8, H);
    if (s.post) pilaster(g, H, '#523826', 9); box(g, '#c39a4e', 0, H - 170, T, 1.6);
    panels(g, T, H, 72, '#4a3022', '#3a2418', '#8a6438');
  },
  music(g, T, H, s) { fade(g, 0, 0, T, H, '#a98662', '#94724f'); for (let y = 10; y < H - 78; y += 6) for (let x = 3; x < T; x += 6.4) { box(g, 'rgba(40,20,8,0.42)', x, y, 1.8, 1.8); box(g, 'rgba(255,236,204,0.22)', x, y + 1.8, 1.8, 0.8); } for (const x of [0, T / 2]) box(g, 'rgba(50,26,10,0.36)', x, 0, 1.4, H - 74); if (s.post) pilaster(g, H, '#6a4a32', 8); boards(g, T, H, 70, ['#5c3e29', '#64442e', '#543724', '#694932'], '#40281a'); },
  council(g, T, H, s) {
    fade(g, 0, 0, T, H, '#7a2440', '#5a1730');
    for (let r = 0; r < 8; r++) for (let c = 0; c < 2; c++) {   // 壁紙の織り模様（段ごとに半分ずらす）
      const cx = c * 32 + (r % 2 ? 0 : 16), cy = 22 + r * 19;
      if (cy > H - 84) continue;
      g.fillStyle = 'rgba(255,176,196,0.13)'; g.beginPath(); g.moveTo(cx, cy - 10); g.bezierCurveTo(cx + 9, cy - 4, cx + 7, cy + 5, cx, cy + 10); g.bezierCurveTo(cx - 7, cy + 5, cx - 9, cy - 4, cx, cy - 10); g.fill();
      if (r % 2 === 0) decoHeart(g, cx, cy, 2.6, 'rgba(255,206,150,0.34)');
    }
    if (s.post) { pilaster(g, H, '#4a2018', 9); box(g, '#d8b04a', 8, 0, 1.4, H); }
    box(g, '#d8b04a', 0, 10, T, 2); box(g, 'rgba(0,0,0,0.3)', 0, 12, T, 2);
    panels(g, T, H, 72, '#45261b', '#351a12', '#d8b04a');
  },
  // 体育館の中：腰までの板・白い壁・高窓
  gym(g, T, H, s) {
    fade(g, 0, 0, T, H, '#e9e0cd', '#d8ccb4'); specks(g, T, H, 9, 30);
    for (let r = 0; r < 10; r++) { const y = H - 124 + r * 12.4; box(g, ['#c18c57', '#b98350', '#c9965f'][Math.floor(hash(r, 3, 1531) * 3)], 0, y, T, 12.4); box(g, 'rgba(60,28,8,0.42)', 0, y + 11.2, T, 1.2); box(g, 'rgba(255,240,206,0.28)', 0, y, T, 1); }
    box(g, '#8a5a32', 0, H - 129, T, 5); box(g, 'rgba(255,236,200,0.5)', 0, H - 129, T, 1.2); box(g, 'rgba(0,0,0,0.28)', 0, H - 124, T, 2);
    sky(g, 5, H - 214, T - 10, 58, '#c8ccd4', { nx: 3, ny: 2 }); box(g, '#aeb4be', 2, H - 154, T - 4, 4);   // 高窓
    if (s.post) { box(g, '#aab0bc', 0, 0, 10, H); box(g, '#d6dae2', 0, 0, 2, H); box(g, '#7e8490', 8, 0, 2, H); box(g, '#e06a9a', 0, H - 60, 10, 60); fadeX(g, 10, 0, 5, H, 'rgba(20,8,16,0.3)', 'rgba(20,8,16,0)'); }
    box(g, '#6e4526', 0, H - 8, T, 8);
  },
  club(g, T, H, s) { fade(g, 0, 0, T, H, '#ded6c6', '#cdc3b0'); specks(g, T, H, 5); if (s.post) pilaster(g, H, '#c8beab'); for (let r = 0; r < 8; r++) box(g, 'rgba(90,76,60,0.10)', 0, H - 90 - r * 18, T, 1); fade(g, 0, H - 70, T, 70, '#93a8b4', '#7c919e'); box(g, '#e79abb', 0, H - 74, T, 4); box(g, '#5e707c', 0, H - 9, T, 9); },
  locker(g, T, H, s) { fade(g, 0, 0, T, H, '#f0f5f7', '#dfe8ec'); tileWall(g, T, H, 150, 16, ['#dcecf2', '#e6f2f6', '#d3e6ee'], '#a9c4d0', 4); for (let c = 0; c < 4; c++) box(g, c % 2 ? '#58b4d6' : '#8fd0e6', c * 16 + 0.6, H - 118, 14.8, 14.8); if (s.post) pilaster(g, H, '#d7e4ea'); box(g, '#7f9cab', 0, H - 9, T, 9); },
  // 寮の部屋：縦じまの壁紙に、小さなハート
  dorm(g, T, H, s) {
    fade(g, 0, 0, T, H, '#f1e4d2', '#e4d2ba'); for (let k = 0; k < 4; k++) box(g, 'rgba(236,150,176,0.16)', k * 16 + 4, 0, 5, H);
    for (let r = 0; r < 9; r++) for (let c = 0; c < 2; c++) decoHeart(g, c * 32 + (r % 2 ? 30 : 14), 20 + r * 20, 2.4, 'rgba(232,110,150,0.42)');
    if (s.post) pilaster(g, H, '#dcc9b0', 7); box(g, '#b98a64', 0, 16, T, 2.4); boards(g, T, H, 56, ['#9a7050', '#a37858', '#916848', '#a87e5c'], '#6f4a34');
  },
  dormHall(g, T, H, s) { fade(g, 0, 0, T, H, '#ecdfca', '#ddcbb0'); specks(g, T, H, 11); if (s.post) pilaster(g, H, '#d5c3a8', 7); box(g, '#b98a64', 0, 16, T, 2.4); boards(g, T, H, 56, ['#8a6246', '#93694c', '#815a40', '#9a7052'], '#63412e'); }
};
/** 鏡板の腰壁（図書室・生徒会室） */
function panels(g, T, H, h, base, deep, line) {
  fade(g, 0, H - h, T, h, base, deep);
  box(g, line, 0, H - h - 4, T, 4); box(g, 'rgba(255,240,200,0.5)', 0, H - h - 4, T, 1.1); box(g, 'rgba(0,0,0,0.42)', 0, H - h, T, 2.4);
  for (const x of [4, T / 2 + 2]) { const w = T / 2 - 6, y = H - h + 10, hh = h - 24; box(g, 'rgba(0,0,0,0.4)', x - 1, y - 1, w + 2, hh + 2); box(g, line, x, y, w, hh); fade(g, x + 1.2, y + 1.2, w - 2.4, hh - 2.4, deep, base); box(g, 'rgba(255,226,180,0.16)', x + 1.2, y + 1.2, w - 2.4, 1); }
  box(g, deep, 0, H - 9, T, 9); box(g, 'rgba(255,226,180,0.22)', 0, H - 9, T, 1);
}

// ---------------- 壁の物 ----------------
/** 窓の外の空（その階の時刻の色）と、枠・桟・照り */
function sky(g, x, y, w, h, frame, { nx = 2, ny = 2, hills = true } = {}) {
  const S = winSky.sky;
  box(g, 'rgba(30,14,20,0.34)', x - 3, y - 1, w + 8, h + 7);
  box(g, frame, x - 4, y - 4, w + 8, h + 8); box(g, 'rgba(255,255,255,0.4)', x - 4, y - 4, w + 8, 1.2); box(g, 'rgba(0,0,0,0.24)', x - 4, y + h + 2.6, w + 8, 1.4);
  fade(g, x, y, w, h, S[0], S[1], S[2]);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = 'rgba(255,236,226,0.42)'; for (const [cx, cy, r] of [[0.3, 0.34, 9], [0.52, 0.3, 11], [0.72, 0.36, 8], [0.2, 0.62, 7], [0.9, 0.6, 9]]) { g.beginPath(); g.ellipse(x + w * cx, y + h * cy, r, r * 0.28, 0, 0, Math.PI * 2); g.fill(); }
  if (hills) { g.fillStyle = winSky.sil; g.globalAlpha = 0.62; g.beginPath(); g.moveTo(x, y + h); for (let k = 0; k <= 6; k++) g.lineTo(x + (w * k) / 6, y + h * (0.86 - 0.1 * hash(k, 5, 1541))); g.lineTo(x + w, y + h); g.fill(); g.globalAlpha = 1; }
  g.fillStyle = 'rgba(255,255,255,0.20)'; g.beginPath(); g.moveTo(x + w * 0.08, y + h); g.lineTo(x + w * 0.4, y); g.lineTo(x + w * 0.58, y); g.lineTo(x + w * 0.26, y + h); g.fill();
  g.restore();
  for (let k = 1; k < nx; k++) { box(g, frame, x + (w * k) / nx - 1.5, y, 3, h); box(g, 'rgba(0,0,0,0.2)', x + (w * k) / nx + 1.5, y, 1, h); }
  for (let k = 1; k < ny; k++) box(g, frame, x, y + (h * k) / ny - 1.2, w, 2.4);
}
const sill = (g, x, y, w, c) => { box(g, c, x - 8, y, w + 16, 5); box(g, 'rgba(255,255,255,0.45)', x - 8, y, w + 16, 1.2); box(g, 'rgba(0,0,0,0.26)', x - 8, y + 5, w + 16, 3); };
const paper = (g, x, y, w, h, c, v) => { box(g, 'rgba(0,0,0,0.24)', x + 1.5, y + 1.5, w, h); box(g, '#fbf5ea', x, y, w, h); box(g, c, x, y, w, h * 0.34); decoHeart(g, x + w / 2, y + h * 0.17, Math.min(w, h) * 0.13, '#ffffff'); for (let i = 0; i < 3; i++) box(g, 'rgba(90,80,100,0.5)', x + 3, y + h * (0.46 + 0.15 * i), (w - 6) * (0.7 + 0.3 * hash(i, v, 1551)), 1.4); disc(g, '#e84a6a', x + w / 2, y + 1.6, 1.5); };
const INK = ['#ff8fb8', '#8fb8ff', '#ffc86a', '#b89aff'];
const FRAME = { school: '#efe6d6', clinic: '#f7f9fb', lab: '#f7f9fb', dining: '#f3e6cc', kitchen: '#f4eee2', library: '#3e281a', music: '#3e281a', council: '#d8b04a', club: '#e8ecf0', dorm: '#f7efe2', dormHall: '#f0e6d6' };

const ITEM = {
  window(g, T, H, s) { const W = WIN[s.kind], x = (T - W.w) / 2; sky(g, x, H - W.h1, W.w, W.h1 - W.h0, FRAME[s.kind], { nx: W.w > 36 ? 2 : 1, ny: 2 }); sill(g, x, H - W.h0 + 4, W.w, FRAME[s.kind]); },
  // となりの部屋とのあいだの、すりガラスの高窓：向こうの明かりが、うっすら
  inner(g, T, H, s) { const x = 8, y = H - 170, w = T - 16, h = 42, F = FRAME[s.kind], cool = s.kind === 'clinic' || s.kind === 'lab', wood = s.kind === 'library'; box(g, 'rgba(30,14,20,0.26)', x - 2, y, w + 6, h + 5); box(g, F, x - 4, y - 4, w + 8, h + 8); if (cool) fade(g, x, y, w, h, '#e4eef2', '#c6d6de'); else if (wood) fade(g, x, y, w, h, '#c9a878', '#a07c52'); else fade(g, x, y, w, h, '#f3e8d2', '#dccaaa'); for (let k = 0; k < 40; k++) box(g, k % 2 ? 'rgba(255,255,255,0.3)' : 'rgba(150,120,90,0.14)', x + hash(k, 1, 1561) * w, y + hash(k, 2, 1561) * h, 3, 2); fade(g, x, y, w, h * 0.5, 'rgba(255,214,160,0.34)', 'rgba(255,214,160,0)'); box(g, F, x + w / 2 - 1.5, y, 3, h); box(g, 'rgba(0,0,0,0.18)', x + w / 2 + 1.5, y, 1, h); box(g, 'rgba(0,0,0,0.16)', x - 4, y + h + 3, w + 8, 1.2); box(g, 'rgba(255,255,255,0.35)', x - 4, y - 4, w + 8, 1.2); },
  // 中庭がわの窓：校舎の中の明かり・白いカーテン
  litwin(g, T, H, s) {
    const w = 46, x = (T - w) / 2, y = H - 160, h = 74;
    box(g, 'rgba(40,30,30,0.3)', x - 3, y, w + 8, h + 8); box(g, '#9aa0a8', x - 4, y - 4, w + 8, h + 8); box(g, 'rgba(255,255,255,0.45)', x - 4, y - 4, w + 8, 1.2);
    fade(g, x, y, w, h, '#ffeec2', '#f6d59a'); box(g, 'rgba(255,255,255,0.5)', x + 4, y + 8, w - 8, 2);
    if (s.v % 2) for (const sx of [0, w - 13]) { fade(g, x + sx, y, 13, h, '#fffaf0', '#f0dfc6'); for (let k = 1; k < 4; k++) box(g, 'rgba(150,120,96,0.22)', x + sx + k * 3.2, y, 1, h); } else box(g, 'rgba(120,96,70,0.34)', x + 6, y + h - 22, w - 12, 22);
    g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.moveTo(x + 4, y + h); g.lineTo(x + 19, y); g.lineTo(x + 27, y); g.lineTo(x + 12, y + h); g.fill();
    box(g, '#9aa0a8', x + w / 2 - 1.5, y, 3, h); box(g, '#9aa0a8', x, y + h * 0.5, w, 2.4); sill(g, x, y + h + 4, w, '#b9bec6');
  },
  pipe(g, T, H) { box(g, 'rgba(40,30,30,0.28)', 47, 0, 5, H); fadeX(g, 41, 0, 8, H, '#d8cfbe', '#9a917f'); for (const h of [150, 90, 30]) { box(g, '#8a8272', 39, H - h, 12, 5); box(g, 'rgba(255,255,255,0.4)', 39, H - h, 12, 1); } },
  poster(g, T, H, s) { paper(g, 17, H - 138, 30, 42, INK[s.v], s.v); },
  notice(g, T, H, s) { box(g, 'rgba(0,0,0,0.26)', 8, H - 141, 52, 48); box(g, '#6f4d32', 6, H - 144, 52, 48); box(g, '#caa471', 9, H - 141, 46, 42); for (let k = 0; k < 24; k++) box(g, 'rgba(90,56,24,0.2)', 9 + hash(k, 3, 1571) * 44, H - 141 + hash(k, 4, 1571) * 40, 2, 1.4); paper(g, 12, H - 137, 15, 20, INK[s.v], 1); paper(g, 30, H - 139, 21, 15, INK[(s.v + 1) % 4], 2); paper(g, 33, H - 120, 17, 17, INK[(s.v + 2) % 4], 3); box(g, '#fff3b0', 14, H - 113, 12, 10); },
  clock(g, T, H) { const x = 32, y = H - 158; disc(g, 'rgba(0,0,0,0.28)', x + 1.5, y + 2, 13); disc(g, '#6a5a50', x, y, 13); disc(g, '#fdf8ee', x, y, 11); for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; box(g, k % 3 ? '#a89a90' : '#4a3a40', x + Math.cos(a) * 9 - 0.7, y + Math.sin(a) * 9 - 0.7, 1.4, 1.4); } g.strokeStyle = '#3a2c34'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 5); g.stroke(); g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y - 7); g.stroke(); disc(g, '#e84a7a', x, y, 1.3); },
  hydrant(g, T, H) { box(g, '#c8323c', 22, H - 106, 20, 7); box(g, '#ffffff', 24, H - 104, 16, 1.4); box(g, 'rgba(0,0,0,0.28)', 28, H - 38, 12, 34); fadeX(g, 26, H - 40, 12, 34, '#f0525a', '#a01e2a'); box(g, 'rgba(255,255,255,0.4)', 28, H - 37, 2, 26); box(g, '#2c2430', 29, H - 46, 6, 6); box(g, '#2c2430', 25, H - 46, 5, 2.4); g.strokeStyle = '#2c2430'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(35, H - 44); g.quadraticCurveTo(43, H - 34, 38, H - 18); g.stroke(); box(g, '#f8f0e0', 28, H - 26, 8, 8); },
  cross(g, T, H) { box(g, 'rgba(0,0,0,0.16)', 18, H - 148, 32, 32); box(g, '#ffffff', 16, H - 150, 32, 32); box(g, '#dfe6ec', 16, H - 119, 32, 1); box(g, '#ff7aa8', 28.5, H - 145, 7, 22); box(g, '#ff7aa8', 21, H - 137.5, 22, 7); },
  chart(g, T, H) { box(g, 'rgba(0,0,0,0.18)', 21, H - 158, 26, 56); box(g, '#fbfaf4', 19, H - 160, 26, 56); box(g, '#c9ccd2', 19, H - 160, 26, 2); let y = H - 154; for (let r = 0; r < 6; r++) { const z = 6 - r * 0.8; for (let c = 0; c <= Math.min(3, r); c++) { const cx = 32 + (c - Math.min(3, r) / 2) * 6.4; g.strokeStyle = '#2a2a34'; g.lineWidth = z * 0.28; g.beginPath(); g.arc(cx, y + z / 2, z * 0.36, (c + r) * 1.57 + 0.6, (c + r) * 1.57 + 5.7); g.stroke(); } y += z + 3.6; } },
  // 元素の表（色分けの、ます目）
  table(g, T, H) { box(g, 'rgba(0,0,0,0.2)', 6, H - 164, 56, 38); box(g, '#f8f6f0', 4, H - 166, 56, 38); for (let r = 0; r < 6; r++) for (let c = 0; c < 13; c++) { if ((r === 0 && c > 0 && c < 12) || (r === 1 && c > 1 && c < 8)) continue; box(g, ['#ffb0c8', '#a8d4f4', '#ffe09a', '#b8e8c0', '#d8c0f4'][Math.floor((c / 13) * 5 + hash(r, c, 1581) * 0.9) % 5], 6 + c * 4.05, H - 163 + r * 5.4, 3.4, 4.6); } box(g, '#e84a7a', 20, H - 161, 24, 2.4); },
  bottles(g, T, H, s) { for (const [r, h] of [[0, 128], [1, 158]]) { box(g, '#b8c0c8', 5, H - h, 54, 3.4); box(g, 'rgba(255,255,255,0.6)', 5, H - h, 54, 1); box(g, 'rgba(0,0,0,0.26)', 5, H - h + 3.4, 54, 4); for (let k = 0; k < 6; k++) { const q = hash(k + r * 7, s.v, 1591), w = 5 + 3 * hash(k, r + s.v, 1592), bh = 10 + 10 * q, x = 7 + k * 8.7; if (q > 0.9) continue; const c = ['#ff9cc4', '#a8dcf0', '#f4d48a', '#b8e4b4', '#cdb0f0'][Math.floor(hash(k, r * 3 + s.v, 1593) * 5)]; box(g, c, x, H - h - bh, w, bh); box(g, 'rgba(255,255,255,0.6)', x + 1, H - h - bh + 1, 1.2, bh - 3); box(g, '#f8f4ea', x, H - h - bh * 0.6, w, bh * 0.28); box(g, '#6a5a58', x + w * 0.25, H - h - bh - 3, w * 0.5, 3); } } },
  menu(g, T, H, s) { box(g, 'rgba(0,0,0,0.28)', 9, H - 150, 50, 60); box(g, '#7a5232', 7, H - 153, 50, 60); fade(g, 10, H - 150, 44, 54, '#2a463a', '#20362c'); box(g, 'rgba(255,255,255,0.85)', 18, H - 145, 28, 2.4); for (let i = 0; i < 5; i++) { box(g, 'rgba(255,255,255,0.72)', 14, H - 137 + i * 8, 14 + 9 * hash(i, s.v, 1601), 1.8); box(g, 'rgba(255,164,196,0.95)', 42, H - 137 + i * 8, 8, 1.8); } decoHeart(g, 46, H - 101, 4, '#ff9cc4'); box(g, '#7a5232', 7, H - 93, 50, 3); },
  // 鍋とお玉の掛かった棒
  pans(g, T, H, s) { box(g, '#8a8f98', 0, H - 158, T, 3); box(g, 'rgba(255,255,255,0.6)', 0, H - 158, T, 1); for (let k = 0; k < 3; k++) { const x = 12 + k * 20, q = (k + s.v) % 3; box(g, '#6a6e78', x - 0.8, H - 156, 1.6, 6); if (q === 0) { box(g, '#4a4650', x - 1.5, H - 150, 3, 14); disc(g, 'rgba(0,0,0,0.2)', x + 1.5, H - 124, 11); disc(g, '#4c4854', x, H - 126, 11); disc(g, '#6e6a78', x, H - 126, 8.6); g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, H - 126, 7, 3.6, 5); g.stroke(); } else if (q === 1) { box(g, '#b8bcc6', x - 1, H - 150, 2, 24); g.fillStyle = '#d2d6de'; g.beginPath(); g.arc(x, H - 124, 5.5, 0, Math.PI); g.fill(); box(g, '#eef0f4', x - 5.5, H - 125, 11, 1.4); } else { box(g, '#b87a48', x - 1.6, H - 150, 3.2, 14); box(g, '#c68a56', x - 4, H - 137, 8, 13); box(g, 'rgba(0,0,0,0.24)', x - 0.6, H - 134, 1.2, 8); } } },
  score(g, T, H) { box(g, 'rgba(0,0,0,0.34)', 14, H - 146, 40, 48); box(g, '#c8a040', 12, H - 149, 40, 48); box(g, '#ffe6a4', 12, H - 149, 40, 1.4); box(g, '#f3ebd8', 16, H - 145, 32, 40); g.strokeStyle = 'rgba(70,56,62,0.62)'; g.lineWidth = 0.8; for (const y0 of [H - 140, H - 124]) for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(18, y0 + i * 2.4); g.lineTo(46, y0 + i * 2.4); g.stroke(); } for (const [x, y] of [[22, H - 135], [29, H - 133], [36, H - 137], [42, H - 134], [23, H - 118], [31, H - 121], [39, H - 117]]) { disc(g, '#3a2c34', x, y, 1.7); box(g, '#3a2c34', x + 1.1, y - 7, 0.9, 7); } decoHeart(g, 44, H - 108, 2.8, '#e0527e'); },
  // 金の額の肖像：代々の会長（影の中の、後ろ姿の胸像。顔は描かない）
  portrait(g, T, H, s) { box(g, 'rgba(0,0,0,0.4)', 14, H - 170, 42, 62); box(g, '#b88a30', 11, H - 173, 42, 62); box(g, '#ffe08c', 11, H - 173, 42, 1.6); box(g, '#e4bc58', 13, H - 171, 38, 58); box(g, '#7a5418', 15, H - 169, 34, 54); fade(g, 16, H - 168, 32, 52, ['#4a2038', '#2e2444', '#4a2a22', '#243444'][s.v], '#160a14'); const c = ['#f0c0a0', '#e8b89c', '#f4c8a8', '#e0b094'][s.v]; g.fillStyle = ['#6a2438', '#4a3a6a', '#7a4a2c', '#c8a060'][s.v]; g.beginPath(); g.ellipse(32, H - 146, 8.4, 10, 0, 0, Math.PI * 2); g.fill(); g.fillRect(24, H - 146, 16.8, 13); g.fillStyle = c; g.fillRect(29.6, H - 136, 4.8, 6); g.fillStyle = '#2c1830'; g.beginPath(); g.ellipse(32, H - 117, 13, 14, 0, Math.PI, 0); g.fill(); box(g, '#d8b04a', 26, H - 130, 12, 1.4); box(g, '#caa03e', 22, H - 109, 20, 5); box(g, '#6a4414', 25, H - 107.4, 14, 1.6); },
  bars(g, T, H) { for (const x of [8, 53]) { box(g, 'rgba(0,0,0,0.3)', x + 2, H - 152, 4, 150); fadeX(g, x, H - 154, 4, 152, '#e0b07a', '#9a6a3a'); } for (let k = 0; k < 11; k++) { const y = H - 146 + k * 12.6; box(g, 'rgba(0,0,0,0.26)', 8, y + 3, 49, 2); box(g, '#d8a66c', 8, y, 49, 3.2); box(g, 'rgba(255,240,206,0.6)', 8, y, 49, 1); } },
  banner(g, T, H, s) { box(g, '#8a6a40', 12, H - 152, 42, 2.6); g.fillStyle = 'rgba(0,0,0,0.24)'; g.fillRect(16, H - 147, 36, 62); fade(g, 14, H - 150, 36, 60, ['#e85a90', '#7a6ad8', '#e8a040', '#4aa8c0'][s.v], ['#b83468', '#5444a8', '#b87420', '#2a7e96'][s.v]); g.fillStyle = 'rgba(255,255,255,0.9)'; decoHeart(g, 32, H - 128, 9, 'rgba(255,255,255,0.92)'); for (const [y, w] of [[H - 112, 22], [H - 106, 16]]) box(g, 'rgba(255,255,255,0.8)', 32 - w / 2, y, w, 2); for (let k = 0; k < 9; k++) box(g, '#ffe08c', 15 + k * 4, H - 90, 1.6, 5); },
  pennant(g, T, H, s) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.moveTo(10, H - 142); g.lineTo(56, H - 126); g.lineTo(10, H - 110); g.fill(); g.fillStyle = INK[s.v]; g.beginPath(); g.moveTo(8, H - 145); g.lineTo(54, H - 129); g.lineTo(8, H - 113); g.fill(); box(g, '#ffffff', 8, H - 145, 4, 32); decoHeart(g, 22, H - 129, 5, '#ffffff'); box(g, 'rgba(255,255,255,0.8)', 31, H - 130, 12, 2); },
  vent(g, T, H) { box(g, '#9fb2bd', 12, H - 192, 40, 24); for (let k = 0; k < 5; k++) { box(g, '#c8d6de', 14, H - 190 + k * 4.4, 36, 2.6); box(g, 'rgba(20,40,60,0.4)', 14, H - 187.4 + k * 4.4, 36, 1.4); } },
  // 寮の棚：本・ぬいぐるみ・鉢
  shelf(g, T, H, s) { const y = H - 104; box(g, '#7a5238', 6, y, 52, 4.4); box(g, 'rgba(255,240,214,0.5)', 6, y, 52, 1.2); box(g, 'rgba(0,0,0,0.26)', 6, y + 4.4, 52, 4); for (const x of [11, 50]) box(g, '#5e3c28', x, y + 4.4, 3, 7); for (let k = 0; k < 5; k++) { const h = 13 + 6 * hash(k, s.v, 1611); box(g, ['#e88aa8', '#8ab0e0', '#e8c878', '#a8d0a0', '#b89ae0'][(k + s.v) % 5], 9 + k * 4.4, y - h, 3.8, h); box(g, 'rgba(255,255,255,0.45)', 9 + k * 4.4, y - h + 2.4, 3.8, 1.2); } disc(g, '#f6ead8', 41, y - 7, 6.6); disc(g, '#f6ead8', 41, y - 15.5, 5); for (const e of [-3.8, 3.8]) { g.fillStyle = '#f6ead8'; g.beginPath(); g.ellipse(41 + e * 0.8, y - 22.5, 1.8, 4.6, e * 0.05, 0, Math.PI * 2); g.fill(); } box(g, '#4a3440', 39, y - 16.4, 1.3, 1.6); box(g, '#4a3440', 42, y - 16.4, 1.3, 1.6); decoHeart(g, 41, y - 7, 2.4, '#ff8fb8'); box(g, '#c87850', 50, y - 7, 7, 7); g.fillStyle = '#6aa060'; for (const a of [-0.7, 0, 0.7]) { g.beginPath(); g.ellipse(53.5 + a * 4, y - 11, 1.7, 4.8, a * 0.7, 0, Math.PI * 2); g.fill(); } },
  garland(g, T, H, s) { g.strokeStyle = '#a07a5c'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(2, H - 158); g.quadraticCurveTo(32, H - 132, 62, H - 158); g.stroke(); for (let k = 0; k < 5; k++) { const u = (k + 0.5) / 5, x = 2 + u * 60, y = H - 158 + 4 * u * (1 - u) * 13; box(g, 'rgba(0,0,0,0.12)', x - 5, y + 2, 11, 12); if ((k + s.v) % 2) { box(g, '#fff8ee', x - 6, y, 11, 13); box(g, ['#ffc0d4', '#c0d8f8', '#ffe2a8'][k % 3], x - 4.6, y + 1.6, 8.2, 7.6); } else decoHeart(g, x, y + 6, 5.6, '#f084a8'); } },
  // 黒板：となりのマスとつながる。はしにだけ枠
  board(g, T, H, s) {
    const L = s.ends & 1, R = s.ends & 2, x0 = L ? 5 : 0, x1 = R ? T - 5 : T, y0 = H - 158, y1 = H - 82;
    box(g, 'rgba(0,0,0,0.24)', x0, y1 + 8, x1 - x0, 5); box(g, '#80593a', x0, y0 - 4, x1 - x0, y1 - y0 + 8); box(g, 'rgba(255,232,196,0.4)', x0, y0 - 4, x1 - x0, 1.3);
    const a = x0 + (L ? 4 : 0), b = x1 - (R ? 4 : 0); fade(g, a, y0, b - a, y1 - y0, '#2c5c48', '#234c3b');
    for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(255,255,255,0.035)'; g.beginPath(); g.ellipse(a + hash(k, s.v, 1621) * (b - a), y0 + hash(s.v, k, 1622) * (y1 - y0), 17, 8, 0.4, 0, Math.PI * 2); g.fill(); }
    g.lineCap = 'round'; g.lineWidth = 1.5;
    if (s.v === 0) { g.strokeStyle = 'rgba(255,176,204,0.92)'; const cx = 32, cy = (y0 + y1) / 2, q = 15; g.beginPath(); g.moveTo(cx, cy + q); g.bezierCurveTo(cx - q * 1.6, cy, cx - q * 0.9, cy - q * 1.1, cx, cy - q * 0.3); g.bezierCurveTo(cx + q * 0.9, cy - q * 1.1, cx + q * 1.6, cy, cx, cy + q); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.moveTo(10, cy + 24); g.lineTo(54, cy - 22); g.stroke(); }
    else for (let i = 0; i < 6; i++) { const y = y0 + 9 + i * 11, w = 18 + 26 * hash(i, s.v, 1623), x = 8 + 4 * hash(s.v, i, 1624); g.strokeStyle = i === 0 ? 'rgba(255,214,150,0.86)' : 'rgba(255,255,255,0.68)'; g.beginPath(); g.moveTo(x, y); for (let q = 0; q <= w; q += 3) g.lineTo(x + q, y + 2.2 * (hash(q, i + s.v * 7, 1625) - 0.5)); g.stroke(); }
    box(g, '#9a7048', x0, y1 + 4, x1 - x0, 4); box(g, 'rgba(255,240,210,0.5)', x0, y1 + 4, x1 - x0, 1.1); box(g, '#ffffff', 15, y1 + 1.6, 8, 2.6); box(g, '#ffa8c8', 27, y1 + 1.6, 6, 2.6); box(g, '#6a7484', 42, y1 - 1, 12, 5); box(g, '#e8e0d0', 42, y1 + 2.4, 12, 1.8);
  }
};

/** そのマスの面の絵（幅 T・高さ H。1 枚で壁の高さいっぱい：whole）。外の壁は null。bare：壁の物の無い、無地 */
export function academyFace(map, T, H, x, y, terrain, side = 0, bare = false) {
  const s = wallSpec(map, terrain, x, y, side);
  if (!s) return null;
  const item = bare ? '' : s.item, h = Math.round(H), im = art(`acaFace:${s.kind}:${item}:${item ? s.v : 0}:${s.post}:${item ? s.ends : 0}:${h}:${item === 'window' || s.kind === 'gym' ? winSky.id : ''}`, T, h, (g) => {
    BASE[s.kind](g, T, h, s);
    topShade(g, T);
    ITEM[item]?.(g, T, h, s);
    fade(g, 0, h - 14, T, 14, 'rgba(10,2,10,0)', 'rgba(10,2,10,0.34)');
  });
  if (im) im.whole = true;
  return im;
}
/** 光っている所を読み取る絵（ui/lampSources.js の faceGlow）：T×T に縮めて描く。外の壁は false（いままでの絵で） */
export function paintFaceProbe(g, map, T, H, x, y, terrain) {   // H：壁の高さ
  const im = academyFace(map, T, H, x, y, terrain);
  if (!im) return false;
  g.drawImage(im, 0, 0, im.width, im.height, x * T, y * T, T, T);
  return true;
}
