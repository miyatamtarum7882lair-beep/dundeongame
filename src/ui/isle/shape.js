// File: src/ui/isle/shape.js
// 星空の浮島の形（2026-12-28）：マスの地図から、島の外まわりの線を作る（描かない。計算だけ）。床・崖・手すりが、みな同じ線を使う
//   島のマス：雲の海（DECO.VOID）と橋（DECO.BRIDGE）のほか、ぜんぶ（置き物の下・水鏡も）
//   線は、マスの外へ PAD だけ広げて、角を丸める。角のマスの隅は、丸めても床の上（PAD × √2 ≥ 丸めで欠ける分）
//   isleShape(map, T) → { loops, bridges, segsByRow }（ワールドの画素。地図ごとに 1 度だけ作る）
//     loops：[{ pts: [{ x, y, nx, ny }] }]（時計まわり。n は外向き）・bridges：[{ x0, y0, x1, y1, vert }]
//     segsByRow：行 → [{ a, b, nx, ny, len, at }]（手すりの 1 切れ。出入り口は抜いてある。at：輪の始まりからの長さ）
import { DECO } from '../../dungeon/tiles.js';

export const PAD = 14;
const R_OUT = 40;    // 出っぱった角の丸み
const R_IN = 24;     // へこんだ角の丸み
const STEP = 16;     // 線を切る長さ

export function isLand(map, x, y) {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
  const d = map.deco[y * map.w + x];
  return d !== DECO.VOID && d !== DECO.BRIDGE;
}

/** 島のマスのふちを、時計まわりにつなぐ（マスの角の座標）。まっすぐ続く所は、まとめる */
function gridLoops(map) {
  const from = new Map();   // 'x,y' → [[次の角, 向き]]
  const add = (x0, y0, x1, y1) => { const k = `${x0},${y0}`; if (!from.has(k)) from.set(k, []); from.get(k).push({ x: x1, y: y1, dx: x1 - x0, dy: y1 - y0 }); };
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    if (!isLand(map, x, y)) continue;
    if (!isLand(map, x, y - 1)) add(x, y, x + 1, y);
    if (!isLand(map, x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!isLand(map, x, y + 1)) add(x + 1, y + 1, x, y + 1);
    if (!isLand(map, x - 1, y)) add(x, y + 1, x, y);
  }
  const loops = [];
  while (from.size) {
    const [k0] = from.keys();
    const [sx, sy] = k0.split(',').map(Number);
    let e = from.get(k0)[0];
    const pts = [];
    let x = sx, y = sy;
    for (let guard = 0; guard < 4000; guard++) {
      const list = from.get(`${x},${y}`);
      list.splice(list.indexOf(e), 1);
      if (!list.length) from.delete(`${x},${y}`);
      const last = pts.at(-1);
      if (!last || last.dx !== e.dx || last.dy !== e.dy) pts.push({ x, y, dx: e.dx, dy: e.dy });
      x = e.x; y = e.y;
      const next = from.get(`${x},${y}`);
      if (x === sx && y === sy) break;
      // ななめに触れるだけの島は、つながない（右へ曲がるほうを選ぶ）
      e = next.length === 1 ? next[0] : next.find((n) => n.dx === -e.dy && n.dy === e.dx) ?? next[0];
    }
    if (pts.length > 1 && pts[0].dx === pts.at(-1).dx && pts[0].dy === pts.at(-1).dy) pts.shift();
    loops.push(pts);
  }
  return loops;
}

/** 角を丸めて、細かい点に。返り値：[{ x, y, nx, ny }]（n は外向き） */
function roundLoop(corners, T) {
  const n = corners.length;
  // 外へ広げた角：前の辺・次の辺の外向き（進む向きの左 = (dy, -dx)）
  const P = corners.map((c, i) => {
    const p = corners[(i + n - 1) % n];
    const ax = p.dy, ay = -p.dx, bx = c.dy, by = -c.dx;
    return { x: c.x * T + (ax + bx) * PAD, y: c.y * T + (ay + by) * PAD, in: [p.dx, p.dy], out: [c.dx, c.dy], turn: p.dx * c.dy - p.dy * c.dx };
  });
  const len = P.map((p, i) => { const q = P[(i + 1) % n]; return Math.hypot(q.x - p.x, q.y - p.y); });
  const rad = P.map((p, i) => Math.min(p.turn > 0 ? R_OUT : R_IN, len[i] * 0.48, len[(i + n - 1) % n] * 0.48));
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p = P[i], r = rad[i];
    // 丸み：角の手前 r から、角の先 r まで
    const cx = p.x - p.in[0] * r + p.out[0] * r, cy = p.y - p.in[1] * r + p.out[1] * r;
    const k = Math.max(3, Math.ceil((r * Math.PI) / 2 / STEP) + 1);
    const a0 = Math.atan2(-p.out[1], -p.out[0]);
    for (let j = 0; j <= k; j++) {
      const a = a0 + (p.turn > 0 ? 1 : -1) * (j / k) * (Math.PI / 2);
      const s = p.turn > 0 ? 1 : -1;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, nx: Math.cos(a) * s, ny: Math.sin(a) * s });
    }
    // まっすぐな所
    const rq = rad[(i + 1) % n];
    const L = len[i] - r - rq;
    const m = Math.floor(L / STEP);
    for (let j = 1; j < m; j++) {
      const u = r + (L * j) / m;
      pts.push({ x: p.x + p.out[0] * u, y: p.y + p.out[1] * u, nx: p.out[1], ny: -p.out[0] });
    }
  }
  return pts;
}

/** 橋（つながった DECO.BRIDGE のマス）：両はしは、島の上まで少しかかる */
function bridgesOf(map, T) {
  const seen = new Set();
  const out = [];
  const is = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.deco[y * map.w + x] === DECO.BRIDGE;
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    if (!is(x, y) || seen.has(`${x},${y}`)) continue;
    let x1 = x, y1 = y;
    while (is(x1 + 1, y)) x1++;
    while (is(x, y1 + 1)) y1++;
    for (let yy = y; yy <= y1; yy++) for (let xx = x; xx <= x1; xx++) seen.add(`${xx},${yy}`);
    const vert = isLand(map, x, y - 1) && isLand(map, x, y1 + 1);   // 南北にわたる橋
    const e = PAD + 8, w = 6;   // 両はしの重なり・両わきの引き
    out.push(vert ? { x0: x * T + w, x1: (x1 + 1) * T - w, y0: y * T - e, y1: (y1 + 1) * T + e, vert, tx: x, ty: y, tw: x1 - x + 1, th: y1 - y + 1 }
      : { x0: x * T - e, x1: (x1 + 1) * T + e, y0: y * T + w - 6, y1: (y1 + 1) * T - w + 6, vert, tx: x, ty: y, tw: x1 - x + 1, th: y1 - y + 1 });
  }
  return out;
}

const made = new WeakMap();
/** gaps：手すりを抜く所（ワールドの画素の四角 [x0, y0, x1, y1]）。船着き場・帰り道の口 */
export function isleShape(map, T, gaps = []) {
  let S = made.get(map);
  if (S) return S;
  const loops = gridLoops(map).map((c) => ({ pts: roundLoop(c, T) }));
  const bridges = bridgesOf(map, T);
  const open = [...gaps, ...bridges.map((b) => (b.vert ? [b.x0 + 4, b.y0 - 40, b.x1 - 4, b.y1 + 40] : [b.x0 - 40, b.y0 + 4, b.x1 + 40, b.y1 - 4]))];
  const cut = (x, y) => open.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
  const segsByRow = new Map();
  for (const L of loops) {
    let at = 0;
    L.pts.forEach((a, i) => {
      const b = L.pts[(i + 1) % L.pts.length];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const s = { a, b, nx: (a.nx + b.nx) / 2, ny: (a.ny + b.ny) / 2, len, at };
      at += len;
      if (len < 0.5 || cut((a.x + b.x) / 2, (a.y + b.y) / 2)) return;
      const row = Math.floor((a.y + b.y) / 2 / T);
      if (!segsByRow.has(row)) segsByRow.set(row, []);
      segsByRow.get(row).push(s);
    });
    L.length = at;
  }
  S = { loops, bridges, segsByRow, path: null };
  made.set(map, S);
  return S;
}

/** 島の輪郭の道（床の切りぬき・ふちの帯） */
export function tracePath(g, S) {
  for (const L of S.loops) {
    L.pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
  }
}
