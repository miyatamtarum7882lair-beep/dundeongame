// File: src/dungeon/castleLayout.js
// 淫魔城の 2 枚の階（下の階と、それを写す上の階）の間取り（2026-12-08 作り直し）。
//   前は、ほかのステージと同じ「部屋をばらまいて、L 字の通路でつなぐ」作りで、地図の半分ほどしか使わず、部屋も小さかった。
//   いまは、西と東の大階段のあいだを、回廊（幅 3）で大きく区切り、その区画を、さらに小さく区切っていく（城の棟の作り）。
//     ・区画（葉）は部屋。まわり 1 マスは壁。回廊に面した辺に、出入り口を開ける
//     ・大きな広間（吹き抜けになる部屋）は、回廊に面した辺すべてに、幅 5 のアーチ（扉は付かない）
//     ・小さな部屋は、1〜2 辺に、幅 1〜2 の入り口（扉が付く）
//     ・どこからでも、大階段へ行ける（つながっていなければ、出入り口を足す）
//   上の階では、大きな広間（openAbove）のまん中が吹き抜けになる（generate.js の carveAtriums）。
//   列（columns）で、まん中と両翼を別の作りにできる（寝室の回廊：両翼は寝室の列、まん中は大きな広間）
//   数値は仮（data/brothelFloors.js の castleLayout）
import { shuffle } from '../core/util.js';
import { TILE, DECO } from './tiles.js';

/** 吹き抜けになる大きさ（部屋の中の広さ）。上の階は、ふちから 2 マスを回廊に残して、まん中が吹き抜け */
export const CASTLE_ATRIUM_MIN = { w: 11, h: 9 };
export const isAtriumRoom = (r) => !r.blocker && !r.shape && r.w >= CASTLE_ATRIUM_MIN.w && r.h >= CASTLE_ATRIUM_MIN.h;

const DEFAULT_PLAN = { leafMax: [28, 24], leafMin: [9, 7], stop: [0, 0.3, 0.4, 0.7], galleries: [3, 3, 2] };
const stopAt = (Q, depth) => (Array.isArray(Q.stop) ? Q.stop[Math.min(depth, Q.stop.length - 1)] : Q.stop);

/**
 * @param {object} a
 * @param {{x0:number,x1:number,yTop:number,yBot:number,cx:number}[]} a.halls 大階段（generate.castleStairHallPlan）
 * @returns {{ rooms: object[], galleries: object[], region: {x0,y0,x1,y1} }}
 */
export function buildCastleLayout({ w, h, tiles, deco, rnd, ri, plan = null, halls = [] }) {
  const P = { ...DEFAULT_PLAN, ...(plan ?? {}) };
  const west = halls.find((s) => s.side === 'west');
  const east = halls.find((s) => s.side === 'east');
  const region = { x0: (west ? west.x1 + 3 : 2), y0: 2, x1: (east ? east.x0 - 3 : w - 3), y1: h - 3 };
  const at = (x, y) => y * w + x;
  const floor = (x, y) => { if (x > 0 && y > 0 && x < w - 1 && y < h - 1) { tiles[at(x, y)] = TILE.FLOOR; deco[at(x, y)] = DECO.NONE; } };
  const fillRect = (r) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) floor(x, y); };
  const leaves = [];
  const galleries = [];

  // 区切る：長いほうの辺を、回廊で 2 つに。open：その辺が回廊に面しているか（n・s・w・e）
  const split = (rect, depth, Q, open) => {
    const [maxW, maxH] = Q.leafMax;
    const [minW, minH] = Q.leafMin;
    const G = Q.galleries[Math.min(depth, Q.galleries.length - 1)];
    const canX = rect.w >= minW * 2 + G;   // 縦に切れる（左右に分ける）
    const canY = rect.h >= minH * 2 + G;
    const must = rect.w > maxW || rect.h > maxH;
    if ((!canX && !canY) || (!must && rnd() < stopAt(Q, depth))) { leaves.push({ ...rect, open: { ...open }, depth }); return; }
    let axis;
    if (canX && !canY) axis = 'x';
    else if (canY && !canX) axis = 'y';
    else if (rect.w > maxW && rect.h <= maxH) axis = 'x';
    else if (rect.h > maxH && rect.w <= maxW) axis = 'y';
    else axis = rect.w / maxW >= rect.h / maxH ? 'x' : 'y';
    if (axis === 'x') {
      const lo = minW; const hi = rect.w - minW - G;
      const a = Math.max(lo, Math.min(hi, Math.round(rect.w * (0.38 + rnd() * 0.24)) - Math.floor(G / 2)));
      const gal = { x: rect.x + a, y: rect.y, w: G, h: rect.h, axis: 'v' };
      galleries.push(gal);
      split({ x: rect.x, y: rect.y, w: a, h: rect.h }, depth + 1, Q, { ...open, e: true });
      split({ x: rect.x + a + G, y: rect.y, w: rect.w - a - G, h: rect.h }, depth + 1, Q, { ...open, w: true });
    } else {
      const lo = minH; const hi = rect.h - minH - G;
      const a = Math.max(lo, Math.min(hi, Math.round(rect.h * (0.38 + rnd() * 0.24)) - Math.floor(G / 2)));
      const gal = { x: rect.x, y: rect.y + a, w: rect.w, h: G, axis: 'h' };
      galleries.push(gal);
      split({ x: rect.x, y: rect.y, w: rect.w, h: a }, depth + 1, Q, { ...open, s: true });
      split({ x: rect.x, y: rect.y + a + G, w: rect.w, h: rect.h - a - G }, depth + 1, Q, { ...open, n: true });
    }
  };

  const all = { x: region.x0, y: region.y0, w: region.x1 - region.x0 + 1, h: region.y1 - region.y0 + 1 };
  const none = { n: false, s: false, w: false, e: false };
  if (P.columns?.length) {
    // 列：まん中と両翼を、別の作りに（列のあいだは、幅 3 の回廊）
    const G = 3;
    const inner = all.w - G * (P.columns.length - 1);
    const fr = P.columns.reduce((s, c) => s + c.frac, 0);
    let x = all.x;
    P.columns.forEach((c, i) => {
      const cw = i === P.columns.length - 1 ? all.x + all.w - x : Math.round(inner * c.frac / fr);
      const Q = { ...DEFAULT_PLAN, ...P, ...c };
      split({ x, y: all.y, w: cw, h: all.h }, 1, Q, { ...none, w: i > 0, e: i < P.columns.length - 1 });
      x += cw;
      if (i < P.columns.length - 1) { galleries.push({ x, y: all.y, w: G, h: all.h, axis: 'v' }); x += G; }
    });
  } else split(all, 0, P, none);

  for (const gl of galleries) fillRect(gl);
  // 部屋：区画の内側 1 マス
  const rooms = [];
  for (const L of leaves) {
    const r = { x: L.x + 1, y: L.y + 1, w: L.w - 2, h: L.h - 2, open: L.open, castleGrid: true };
    if (r.w < 3 || r.h < 3) continue;
    r.openAbove = isAtriumRoom(r);
    r.hallLike = r.openAbove;
    fillRect(r);
    rooms.push(r);
  }
  // 吹き抜けは、少なくとも minAtriums（上の階が、吹き抜けの階に見えるように）：足りなければ、大きい順に（9×8 以上）
  const minA = P.minAtriums ?? 3;
  for (const r of [...rooms].sort((p, q) => q.w * q.h - p.w * p.h)) {
    if (rooms.filter((q) => q.openAbove).length >= minA) break;
    if (!r.openAbove && r.w >= 9 && r.h >= 8) { r.openAbove = true; r.hallLike = true; }
  }
  // 出入り口：大きな広間は、回廊に面した辺ぜんぶに幅 5 のアーチ（まん中）。小さな部屋は 1〜2 辺に、幅 1〜2
  const sideCells = (r, side, width) => {
    const out = [];
    if (side === 'n' || side === 's') {
      const y = side === 'n' ? r.y - 1 : r.y + r.h;
      const c = r.x + Math.floor((r.w - width) / 2);
      for (let x = c; x < c + width; x++) out.push({ x, y });
    } else {
      const x = side === 'w' ? r.x - 1 : r.x + r.w;
      const c = r.y + Math.floor((r.h - width) / 2);
      for (let y = c; y < c + width; y++) out.push({ x, y });
    }
    return out;
  };
  const sideLen = (r, side) => (side === 'n' || side === 's' ? r.w : r.h);
  const openSide = (r, side) => {
    const big = r.openAbove || sideLen(r, side) >= 12;
    const width = big ? Math.min(5, sideLen(r, side) - 2) : sideLen(r, side) >= 7 && rnd() < 0.5 ? 2 : 1;
    for (const c of sideCells(r, side, width)) floor(c.x, c.y);
    (r.doors ??= []).push(side);
  };
  for (const r of rooms) {
    const sides = ['n', 's', 'w', 'e'].filter((s) => r.open[s]);
    if (!sides.length) continue;
    if (r.openAbove) { for (const s of sides) openSide(r, s); continue; }
    shuffle(sides, rnd);
    const n = Math.min(sides.length, rnd() < 0.45 ? 2 : 1);
    for (const s of sides.slice(0, n)) openSide(r, s);
  }
  return { rooms, galleries, region, openSide, sideCells };
}

/**
 * 大階段から、回廊へ（幅 3 の道を、まっすぐ）。下の階は南の踊り場の下、上の階は北の踊り場の上から、内側へ
 *   y：道の行（上から 3 行）。何かの床に当たるまで掘る
 */
export function castleHallLink({ w, h, tiles, deco, sh, y }) {
  const at = (x, yy) => yy * w + x;
  const dir = sh.side === 'west' ? 1 : -1;
  const x0 = sh.side === 'west' ? sh.x0 : sh.x1;
  const fl = (x, yy) => { if (x > 0 && yy > 0 && x < w - 1 && yy < h - 1) { tiles[at(x, yy)] = TILE.FLOOR; deco[at(x, yy)] = DECO.NONE; } };
  const beyond = sh.side === 'west' ? sh.x1 + 2 : sh.x0 - 2;   // 階段のまわりの壁の外
  for (let x = x0; x > 0 && x < w - 1; x += dir) {
    const past = dir > 0 ? x >= beyond : x <= beyond;
    if (past && [0, 1, 2].some((k) => tiles[at(x, y + k)] !== TILE.WALL)) { for (let k = 0; k < 3; k++) fl(x, y + k); break; }
    for (let k = 0; k < 3; k++) fl(x, y + k);
  }
}

/**
 * どこからでも大階段へ行けるように：つながっていない部屋・回廊があれば、となりのつながった所へ、出入り口を足す
 */
export function castleConnect({ w, h, tiles, deco, rooms, from, openSide, sideCells }) {
  const at = (x, y) => y * w + x;
  for (let round = 0; round < 40; round++) {
    const seen = new Uint8Array(w * h);
    const q = [at(from.x, from.y)];
    seen[q[0]] = 1;
    while (q.length) {
      const k = q.pop();
      const x = k % w; const y = (k - x) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx; const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const kk = at(xx, yy);
        if (seen[kk] || tiles[kk] === TILE.WALL) continue;
        seen[kk] = 1; q.push(kk);
      }
    }
    // つながっていない部屋：ほかの辺を開ける（その向こうが、つながった床なら）
    let fixed = false;
    for (const r of rooms) {
      const inside = seen[at(r.x + (r.w >> 1), r.y + (r.h >> 1))];
      for (const side of ['n', 's', 'w', 'e']) {
        if (!r.open?.[side] || r.doors?.includes(side)) continue;
        const cells = sideCells(r, side, 1);
        const c = cells[0];
        const ox = side === 'w' ? c.x - 1 : side === 'e' ? c.x + 1 : c.x;
        const oy = side === 'n' ? c.y - 1 : side === 's' ? c.y + 1 : c.y;
        if (ox < 0 || oy < 0 || ox >= w || oy >= h || tiles[at(ox, oy)] === TILE.WALL) continue;
        const outside = seen[at(ox, oy)];
        if (Boolean(inside) === Boolean(outside)) continue;   // どちらも同じ側：開けても、つながりは増えない
        openSide(r, side);
        fixed = true;
        break;
      }
      if (fixed) break;
    }
    if (!fixed) return round;
  }
  return -1;
}

/**
 * 柱（2026-12-08 作り直し）：吹き抜けになる大きな広間は、ふちから 2 マス内側の輪に、列柱（3〜4 マスおき）。
 *   出入り口の向かい（橋・通り道）には立てない。中くらいの部屋は、内側 2 マスの四隅だけ（前と同じ）
 */
export function placeCastleColonnade({ w, tiles, deco, rooms }) {
  for (const r of rooms) {
    if (r.blocker || r.shape) continue;
    const pts = [];
    if (r.openAbove) {
      const x0 = r.x + 2; const x1 = r.x + r.w - 3; const y0 = r.y + 2; const y1 = r.y + r.h - 3;
      const midX = r.x + Math.floor(r.w / 2); const midY = r.y + Math.floor(r.h / 2);
      const keepX = (x) => Math.abs(x - midX) <= 2 || (r.w % 2 === 0 && Math.abs(x - (midX - 1)) <= 2);   // 南北の出入り口の通り道
      const keepY = (y) => Math.abs(y - midY) <= 2 || (r.h % 2 === 0 && Math.abs(y - (midY - 1)) <= 2);
      const along = (a, b, step) => { const out = [a]; const n = Math.max(1, Math.round((b - a) / step)); for (let k = 1; k < n; k++) out.push(Math.round(a + (b - a) * k / n)); out.push(b); return out; };
      const xs = along(x0, x1, 4); const ys = along(y0, y1, 4);
      for (const x of xs) for (const y of [y0, y1]) if (!keepX(x) || x === x0 || x === x1) pts.push({ x, y });
      for (const y of ys) for (const x of [x0, x1]) if ((!keepY(y) || y === y0 || y === y1) && !pts.some((p) => p.x === x && p.y === y)) pts.push({ x, y });
    } else if (r.w >= 9 && r.h >= 8) {
      pts.push({ x: r.x + 2, y: r.y + 2 }, { x: r.x + r.w - 3, y: r.y + 2 }, { x: r.x + 2, y: r.y + r.h - 3 }, { x: r.x + r.w - 3, y: r.y + r.h - 3 });
    }
    r.pillars = pts;
    for (const q of pts) { tiles[q.y * w + q.x] = TILE.WALL; deco[q.y * w + q.x] = DECO.NONE; }
  }
}

/**
 * 床の飾り（2026-12-08）：回廊のまん中の細い絨毯（幅 3 の回廊）・広間の出入り口から中央への絨毯（幅 3）・広間の中央の大きな敷物（列柱の内側）
 *   吹き抜けの下の広間の敷物は、上の階から見下ろすと、穴の底に見える。数値は仮
 * @returns {{ runner: Uint8Array, rugs: {x0,y0,x1,y1,pal}[] }}
 */
export function castleFloorDecor({ w, h, tiles, deco, rooms, galleries = [], level = 'lower' }) {
  const runner = new Uint8Array(w * h);
  const rugs = [];
  const at = (x, y) => y * w + x;
  const open = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && tiles[at(x, y)] !== TILE.WALL && !deco[at(x, y)];
  // 回廊：幅 3 なら、まん中の 1 列に細い絨毯
  for (const gl of galleries) {
    if (Math.min(gl.w, gl.h) !== 3) continue;
    if (gl.axis === 'v') { const x = gl.x + 1; for (let y = gl.y; y < gl.y + gl.h; y++) if (open(x, y)) runner[at(x, y)] = 1; }
    else { const y = gl.y + 1; for (let x = gl.x; x < gl.x + gl.w; x++) if (open(x, y)) runner[at(x, y)] = 1; }
  }
  // 交差する所は、細い絨毯どうしをつなぐ（十字）。回廊の外の床に出た分は消す
  for (const r of rooms) {
    if (r.blocker || r.shape) continue;
    const inner = r.openAbove ? 3 : 2;
    const x0 = r.x + inner; const x1 = r.x + r.w - 1 - inner; const y0 = r.y + inner; const y1 = r.y + r.h - 1 - inner;
    const atriumUp = level === 'upper' && r.atrium;
    if (atriumUp) continue;   // 上の階の吹き抜け：床は、まわりの回廊だけ
    const big = r.openAbove || (r.w >= 9 && r.h >= 7);
    if (!big || x1 - x0 < 3 || y1 - y0 < 2) continue;
    const hsh = ((r.x * 2654435761) ^ (r.y * 40503)) >>> 0;
    if (!r.openAbove && hsh % 100 >= 55) continue;   // 中くらいの部屋は、半分ほど
    const rug = { x0, y0, x1, y1, pal: hsh % 3, big: Boolean(r.openAbove) };
    rugs.push(rug);
    if (!r.openAbove) continue;
    // 出入り口から、敷物まで（幅 3）
    const midX = r.x + Math.floor(r.w / 2); const midY = r.y + Math.floor(r.h / 2);
    for (const side of r.doors ?? []) {
      if (side === 'n') for (let y = r.y - 1; y < y0; y++) for (let x = midX - 1; x <= midX + 1; x++) { if (open(x, y)) runner[at(x, y)] = 2; }
      if (side === 's') for (let y = y1 + 1; y <= r.y + r.h; y++) for (let x = midX - 1; x <= midX + 1; x++) { if (open(x, y)) runner[at(x, y)] = 2; }
      if (side === 'w') for (let x = r.x - 1; x < x0; x++) for (let y = midY - 1; y <= midY + 1; y++) { if (open(x, y)) runner[at(x, y)] = 2; }
      if (side === 'e') for (let x = x1 + 1; x <= r.x + r.w; x++) for (let y = midY - 1; y <= midY + 1; y++) { if (open(x, y)) runner[at(x, y)] = 2; }
    }
  }
  // 外の壁の高窓（北のふち）：その壁の北が、地図のはしまで全部壁 = 城の外壁。3 マスに 1 つの窓。窓の手前の床に、月明かり（1 → 3：窓に近いほど強い）
  const windows = new Set();
  const moon = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 2; x < w - 2; x++) {
    if (tiles[at(x, y)] !== TILE.WALL || !open(x, y + 1)) continue;
    let outer = true;
    for (let yy = y - 1; yy >= 0 && outer; yy--) if (tiles[at(x, yy)] !== TILE.WALL) outer = false;
    if (!outer || x % 3 !== 1) continue;
    if (tiles[at(x - 1, y)] !== TILE.WALL || tiles[at(x + 1, y)] !== TILE.WALL) continue;   // 角・戸口の横は、よける
    windows.add(at(x, y));
    for (let k = 1; k <= 3; k++) { const yy = y + k; if (yy < h && tiles[at(x, yy)] !== TILE.WALL) moon[at(x, yy)] = Math.max(moon[at(x, yy)], 4 - k); else break; }
  }
  return { runner, rugs, windows, moon };
}
