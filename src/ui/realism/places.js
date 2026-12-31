// File: src/ui/realism/places.js
// 本物らしい床と壁：水たまり・光・鏡・下の明かりの置き場所（地図ごとに 1 回だけ決める）
import { TILE } from '../../dungeon/tiles.js';
import { stairAt } from '../../dungeon/levels.js';
import { spanAt } from '../span3d.js';
import { chasmAt } from '../stage1Craft.js';
import { tileHash } from '../mapRealism.js';
import { roomDeco, cryptPropAt } from '../crypt3d.js';
import { solidAt } from '../dungeon3d.js';
import { torchAt } from '../stone/walls.js';
import { nearHearth } from '../../dungeon/hearths.js';
import { domainCovers, outOfDomain } from '../domain/cover.js';

const placeCache = new WeakMap();
function floorOk(map, x, y, look = null) {
  if (x < 1 || y < 1 || x >= map.w - 1 || y >= map.h - 1) return false;
  const i = y * map.w + x;
  if (map.tiles[i] !== TILE.FLOOR || (map.deco[i] && !look?.okDeco?.includes(map.deco[i]))) return false;
  if (map.height && map.height[i] !== 0) return false;
  return !stairAt(map, x, y) && !spanAt(map, x, y) && !chasmAt(map, x, y);
}
function inDeco(d, x, y) {
  if (!d) return false;
  if (d.type === 'rug') return x >= d.x0 - 1 && x < d.x1 + 1 && y >= d.y0 - 1 && y < d.y1 + 1;
  if (d.type === 'circle') return Math.hypot(x + 0.5 - d.cx, y + 0.5 - d.cy) <= d.r + 1.2;
  return false;
}
function places(map, look, T) {
  let P = placeCache.get(map);
  if (P && P.T === T) return P;
  P = { T, puddles: [], shafts: [], mirrors: new Map(), water: [], sun: null };
  { const r0 = map.rooms?.[0] ?? { x: 1, y: 1 }; P.sun = { x: -T * (0.3 + 0.45 * tileHash(r0.x, r0.y, 9308)) * (tileHash(r0.y, r0.x, 9309) < 0.5 ? 1 : -1), y: -T * (0.8 + 0.3 * tileHash(r0.x, 3, 9310)) }; }   // 階ごとの光の向き
  if (map.light) P.sun = { x: map.light.sun.x * T * (0.85 + 0.3 * tileHash(3, map.w, 9308)), y: map.light.sun.y * T };   // 2026-12-24：時刻の光の向き（ui/atmosphere.js。その階の光は、ぜんぶ同じ向き）
  placeUnder(map, look, T, P);
  if (look.puddleDeco != null) puddlesFromDeco(map, look, T, P);
  if (look.streetPuddle) streetPuddles(map, look, T, P);
  const glades = look.glades ? (map.district?.bamboo?.glades ?? []).map((q) => ({ x: q.x - q.rx, y: q.y - q.ry, w: q.rx * 2 + 1, h: q.ry * 2 + 1 })) : [];   // 部屋に数えない広場（竹林。2026-12-31）
  const rooms = [...(map.rooms ?? []), ...glades].filter((r) => !r.blocker && r.w >= 3 && r.h >= 3);
  const soft = (room) => map.mansionLook && map.mansionLook !== room.mansionKind && ['guest', 'hall', 'dorm', 'music', 'library', 'portrait'].includes(room.mansionKind);   // 屋敷の、じゅうたん・板の間の部屋（2026-12-31）
  rooms.forEach((room, ri) => {
    const rd = roomDeco(map, room);
    const okN = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!floorOk(map, x + dx, y + dy, look)) return false; return true; };
    // 水たまり（浴場のように、どこもぬれている所は、部屋に 2〜3 つ）
    const h = tileHash(room.x, room.y, 9201);
    const n = !look.puddle || soft(room) ? 0 : look.puddle >= 0.9 ? (h < 0.5 ? 3 : 2) : h < look.puddle * 0.4 ? 2 : h < look.puddle ? 1 : 0;
    for (let k = 0; k < n; k++) {
      for (let t = 0; t < 10; t++) {
        const tx = room.x + 1 + Math.floor(tileHash(room.x + k * 7 + t, room.y + ri, 9202) * Math.max(1, room.w - 2));
        const ty = room.y + 1 + Math.floor(tileHash(room.x + ri, room.y + k * 5 + t, 9203) * Math.max(1, room.h - 2));
        if (!okN(tx, ty) || inDeco(rd, tx, ty) || P.puddles.some((p) => Math.abs(p.tx - tx) < 3 && Math.abs(p.ty - ty) < 3)) continue;
        const s = tileHash(tx, ty, 9204);
        const cx = (tx + 0.5 + (tileHash(tx, ty, 9205) - 0.5) * 0.3) * T;
        const cy = (ty + 0.5 + (tileHash(ty, tx, 9206) - 0.5) * 0.3) * T;
        const blobs = [{ dx: 0, dy: 0, rx: T * (0.62 + 0.25 * s), ry: T * (0.4 + 0.14 * s) }];
        const m = 2 + Math.floor(tileHash(tx, ty, 9207) * 3);
        for (let b = 0; b < m; b++) {
          const a = tileHash(tx + b, ty, 9208) * Math.PI * 2;
          const d = T * (0.3 + 0.25 * tileHash(tx, ty + b, 9209));
          blobs.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.65, rx: T * (0.22 + 0.22 * tileHash(b, tx, 9210)), ry: T * (0.16 + 0.14 * tileHash(ty, b, 9211)) });
        }
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const b of blobs) { x0 = Math.min(x0, cx + b.dx - b.rx); x1 = Math.max(x1, cx + b.dx + b.rx); y0 = Math.min(y0, cy + b.dy - b.ry); y1 = Math.max(y1, cy + b.dy + b.ry); }
        P.puddles.push({ tx, ty, cx, cy, blobs, x0, x1, y0, y1, seed: s, drip: 2.5 + 4 * tileHash(ty, tx, 9212), under: false, lv: 0 });
        break;
      }
    }
    // 光の差しこみ（広めの部屋。shaftPer：大きな部屋ほど本数をふやす）
    const nShaft = room.w * room.h >= 16 && tileHash(room.x, room.y, 9301) < look.shaft ? Math.min(4, 1 + (look.shaftPer ? Math.floor((room.w * room.h) / look.shaftPer) : 0)) : 0;
    for (let ns = 0; ns < nShaft; ns++) {
      for (let t = 0; t < 14; t++) {
        const tx = room.x + 1 + Math.floor(tileHash(room.x + t + ns * 31, room.y, 9302) * Math.max(1, room.w - 2));
        const ty = room.y + 1 + Math.floor(tileHash(room.x, room.y + t + ns * 17, 9303) * Math.max(1, room.h - 2));
        if (!floorOk(map, tx, ty, look) || P.shafts.some((q) => Math.abs(q.tx - tx) + Math.abs(q.ty - ty) < 4)) continue;
        const s = tileHash(tx, ty, 9304);
        P.shafts.push({ tx, ty, wx: (tx + 0.5) * T, wy: (ty + 0.5) * T, w: T * (0.62 + 0.3 * s), d: T * (0.42 + 0.2 * tileHash(ty, tx, 9305)), lean: { x: P.sun.x * (0.94 + 0.12 * tileHash(tx, 1, 9306)), y: P.sun.y * (0.94 + 0.12 * tileHash(1, ty, 9307)) }, seed: s * 100, under: false, lv: 0, beam: look.beams ? look.beams[Math.floor(tileHash(tx, ty, 9311) * look.beams.length)] : null });   // 光は同じ空から：階の中の柱は、ほぼ平行
        break;
      }
    }
    // 古い鏡（部屋の奥の壁。前が 3 マス以上ひらけている所）
    if (tileHash(room.x, room.y, 9401) < look.mirror) {
      const y = room.y - 1;
      const cand = [];
      for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
        if (y < 1 || map.tiles[y * map.w + x] !== TILE.WALL || !solidAt(map, x, y) || map.deco[y * map.w + x]) continue;
        if (torchAt(map, x, y) || cryptPropAt(map, x, y) || nearHearth(map, x, y)) continue;
        if (map.height && map.height[y * map.w + x] !== 0) continue;
        if (map.mansionWindows?.has(y * map.w + x)) continue;   // 屋敷の高窓（2026-12-18）
        if (!(floorOk(map, x, y + 1, look) && floorOk(map, x, y + 2, look) && floorOk(map, x, y + 3, look))) continue;
        if (torchAt(map, x - 1, y) && torchAt(map, x + 1, y)) continue;
        cand.push(x);
      }
      if (cand.length) {
        const x = cand[Math.floor(tileHash(room.x, room.y, 9402) * cand.length)];
        P.mirrors.set(y * map.w + x, { x, y, v: Math.floor(tileHash(x, y, 9403) * 2) });
      }
    }
  });
  // 地下水路（2026-12-31）：天井の割れ目からの光を、水の上と橋に（部屋の床だけでなく）。場所は、形を作るときに決めてある（dungeon/terrains/aqueduct.js）
  for (const q of map.own?.skylights ?? []) {
    if (P.shafts.some((o) => Math.abs(o.tx - q.x) + Math.abs(o.ty - q.y) < 5)) continue;
    const s = tileHash(q.x, q.y, 9304);
    P.shafts.push({ tx: q.x, ty: q.y, wx: (q.x + 0.5) * T, wy: (q.y + 0.5) * T, w: T * (0.8 + 0.4 * s), d: T * (0.5 + 0.2 * s), lean: { x: P.sun.x * (0.9 + 0.2 * s), y: P.sun.y * (0.9 + 0.2 * s) }, seed: s * 100, under: false, lv: 0, beam: null });
  }
  placeCache.set(map, P);
  return P;
}
/** 細い路地のぬかるみ（2026-12-18 スラム街）：部屋が小さく、3×3 の床が無い街。路地のマスに、まばらに小さな水たまり（路地の向きに長く） */
function streetPuddles(map, look, T, P) {
  for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
    if (!floorOk(map, x, y, look) || tileHash(x, y, 9251) >= look.streetPuddle) continue;
    if (P.puddles.some((p) => Math.abs(p.tx - x) + Math.abs(p.ty - y) < 5)) continue;
    const ew = floorOk(map, x - 1, y, look) && floorOk(map, x + 1, y, look);
    const s = tileHash(x, y, 9252);
    const cx = (x + 0.5) * T, cy = (y + 0.5) * T;
    const blobs = [{ dx: 0, dy: 0, rx: T * (ew ? 0.46 + 0.1 * s : 0.32), ry: T * (ew ? 0.24 : 0.38 + 0.08 * s) }, { dx: T * 0.2 * (s < 0.5 ? -1 : 1), dy: T * 0.08, rx: T * 0.2, ry: T * 0.14 }];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const b of blobs) { x0 = Math.min(x0, cx + b.dx - b.rx); x1 = Math.max(x1, cx + b.dx + b.rx); y0 = Math.min(y0, cy + b.dy - b.ry); y1 = Math.max(y1, cy + b.dy + b.ry); }
    P.puddles.push({ tx: x, ty: y, cx, cy, blobs, x0, x1, y0, y1, seed: s, drip: 3 + 3 * s, under: false, lv: 0 });
  }
}
/** 床の飾りのマス（look.puddleDeco）のかたまりごとに、1 つの水たまり（マスごとのブロブ。2026-12-18 雨の裏通り） */
function puddlesFromDeco(map, look, T, P) {
  const seen = new Uint8Array(map.w * map.h);
  for (let k = 0; k < map.w * map.h; k++) {
    if (seen[k] || map.deco[k] !== look.puddleDeco || map.tiles[k] !== TILE.FLOOR || (map.height && map.height[k] !== 0)) continue;
    const group = [];
    const st = [k];
    seen[k] = 1;
    while (st.length && group.length < 8) {
      const j = st.pop();
      group.push(j);
      const x = j % map.w, y = (j - x) / map.w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
        const n = ny * map.w + nx;
        if (seen[n] || map.deco[n] !== look.puddleDeco || map.tiles[n] !== TILE.FLOOR || (map.height && map.height[n] !== 0)) continue;
        seen[n] = 1;
        st.push(n);
      }
    }
    const pts = group.map((j) => ({ x: j % map.w, y: Math.floor(j / map.w) }));
    const cx = (pts.reduce((a, q) => a + q.x, 0) / pts.length + 0.5) * T;
    const cy = (pts.reduce((a, q) => a + q.y, 0) / pts.length + 0.5) * T;
    const blobs = pts.map((q, n) => {
      const s = tileHash(q.x, q.y, 9241);
      return { dx: (q.x + 0.5) * T - cx + (s - 0.5) * T * 0.2, dy: (q.y + 0.5) * T - cy + (tileHash(q.y, q.x, 9242) - 0.5) * T * 0.16, rx: T * (0.5 + 0.12 * s), ry: T * (0.34 + 0.08 * tileHash(n, q.x, 9243)) };
    });
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const b of blobs) { x0 = Math.min(x0, cx + b.dx - b.rx); x1 = Math.max(x1, cx + b.dx + b.rx); y0 = Math.min(y0, cy + b.dy - b.ry); y1 = Math.max(y1, cy + b.dy + b.ry); }
    const s = tileHash(pts[0].x, pts[0].y, 9244);
    P.puddles.push({ tx: pts[0].x, ty: pts[0].y, cx, cy, blobs, x0, x1, y0, y1, seed: s, drip: 1.6 + 2.4 * s, under: false, lv: 0, rain: true });
  }
}
/**
 * 地下（map.under。dungeon/terrainRelief.js）の水と光：水路・水槽の水面（四角）・通路の小さな水たまり・天井の格子から差しこむ光
 *   水面は、通路より WATER_DROP だけ低い
 */
function placeUnder(map, look, T, P) {
  const U = map.under;
  if (!U || !U.depth) return;
  const lv = -U.depth;
  for (const r of U.water ?? []) {
    P.water.push({ rect: r, x0: r.x * T, x1: (r.x + r.w) * T, y0: r.y * T, y1: (r.y + r.h) * T, tx: r.x + (r.w >> 1), ty: r.y + (r.h >> 1), lv, axis: r.w >= r.h ? 'ew' : 'ns', seed: tileHash(r.x, r.y, 9220), under: true, kind: U.kind, flow: Boolean(U.flow) });
  }
  // 通路の水たまり（1 マス幅の通路にも入るよう、小さめ・通路の向きに長く）
  const walks = U.walks ?? [];
  const isWalk = (x, y) => walks.some((q) => q.x === x && q.y === y);
  for (const q of walks) {
    if (tileHash(q.x, q.y, 9221) >= (look.underPuddle ?? 0)) continue;
    if (P.puddles.some((p) => Math.abs(p.tx - q.x) + Math.abs(p.ty - q.y) < 3)) continue;
    const ew = isWalk(q.x - 1, q.y) || isWalk(q.x + 1, q.y);
    const s = tileHash(q.x, q.y, 9222);
    const cx = (q.x + 0.5) * T, cy = (q.y + 0.5) * T;
    const blobs = [{ dx: 0, dy: 0, rx: T * (ew ? 0.42 + 0.12 * s : 0.3), ry: T * (ew ? 0.22 : 0.36 + 0.1 * s) }];
    blobs.push({ dx: (ew ? 0.28 : 0.06) * T * (s < 0.5 ? -1 : 1), dy: (ew ? 0.05 : 0.22) * T, rx: T * 0.2, ry: T * 0.14 });
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const b of blobs) { x0 = Math.min(x0, cx + b.dx - b.rx); x1 = Math.max(x1, cx + b.dx + b.rx); y0 = Math.min(y0, cy + b.dy - b.ry); y1 = Math.max(y1, cy + b.dy + b.ry); }
    P.puddles.push({ tx: q.x, ty: q.y, cx, cy, blobs, x0, x1, y0, y1, seed: s, drip: 2 + 3 * tileHash(q.y, q.x, 9223), under: true, lv });
  }
  // 天井の格子から差しこむ光：トンネル（水路・回廊）は 2〜3 か所（橋・通り抜けと通路）・部屋は水のまん中（水の無い部屋は、捧げの泉の上）。地下室は無し
  const spots = U.shape === 'tunnel' ? [...[...(U.bridges ?? []), ...(U.cross ?? [])].filter((_, k) => k % 2 === 0), ...walks.filter((q) => tileHash(q.x, q.y, 9224) < 0.06)].slice(0, 3)
    : U.shape === 'chamber' ? (U.water?.[0] ? [{ x: U.water[0].x + (U.water[0].w >> 1), y: U.water[0].y + (U.water[0].h >> 1) }] : [{ x: U.cx, y: U.cy }]) : [];
  for (const q of spots) {
    const s = tileHash(q.x, q.y, 9225);
    P.shafts.push({ tx: q.x, ty: q.y, wx: (q.x + 0.5) * T, wy: (q.y + 0.5) * T, w: T * 0.55, d: T * 0.42, lean: { x: -T * (0.15 + 0.15 * s), y: -T * (0.3 + 0.15 * s) }, seed: s * 100, under: true, lv, grate: true });
  }
}
// 女の子の蜜室に隠れた物は、出さない（ui/domain/cover.js）。光の柱は、床に落ちる所と、天井の口の、どちらかがかかれば
export function puddlesOf(map, look, T) { return look ? outOfDomain(map, places(map, look, T).puddles, (p) => [[p.tx, p.ty]]) : []; }
export function waterOf(map, look, T) { return look ? places(map, look, T).water : []; }
export function shaftsOf(map, look, T) { return look ? outOfDomain(map, places(map, look, T).shafts, (s) => [[s.tx, s.ty], [Math.round(s.tx + s.lean.x / T), Math.round(s.ty + s.lean.y / T)]]) : []; }
export function mirrorAt(map, look, T, x, y) { return look && !domainCovers(map, x, y) ? places(map, look, T).mirrors.get(y * map.w + x) ?? null : null; }

export const inView = (p, xa, xb, ya, yb) => p.tx >= xa - 2 && p.tx <= xb + 2 && p.ty >= ya - 2 && p.ty <= yb + 2;
