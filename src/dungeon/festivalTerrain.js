// File: src/dungeon/festivalTerrain.js
// ステージ「東洋の町」の「縁日の参道」（2026-12-31）。eastTerrains.js の EAST_BUILDERS から呼ぶ
//   南から北へ、まっすぐな参道。石段を 2 回のぼって、社の境内へ（地面は、行ごとにほんとうに高くなる。info.land。ui/landProfile.js）
//   参道は提灯で明るく、両わきに屋台の列。屋台の裏は、暗い杉の林の道で、屋台のすき間から出入りできる。外の林に、小さな広場が 2〜4 つ
//   鳥居は、参道の石畳（幅 4）をまたぐ（data/columns.js の gate）
//   返すのは { rooms, start, info }。info.festival：{ ax0, ax1, stalls: [{ x, y, w, h, face（'e' 'w' 's'）, kind }], shrine: { x, y, w, h }, flats: [{ y, h }], glades }（絵は ui/east/stalls.js・hut.js・grove.js）
import { shuffle } from '../core/util.js';
import { TILE, DECO } from './tiles.js';
import { pruneFrom } from './terrainKit.js';
import { kit, scatter, cheb } from './eastTerrains.js';

/** 屋台の種類（屋根の色・品・のぼりの字は、ui/east/stalls.js の表と同じ名前） */
export const STALL_KINDS = ['mask', 'apple', 'fish', 'cotton', 'ice', 'yaki', 'toy', 'yoyo'];
const STAIR = 3;   // 石段の行の数（1 か所）
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function buildFestival({ w, h, tiles, deco, rnd, ri, T }) {
  const K = kit(w, h, tiles, deco), F = T.festival ?? {};
  const range = (k, d) => ri(...(F[k] ?? d));
  const cx = (w >> 1) + ri(-2, 2), ax0 = cx - 4, ax1 = cx + 3, sx0 = cx - 2, sx1 = cx + 1;   // 参道 8 マス：砂利 2・石畳 4・砂利 2
  // 1. 縦の並び（北から）：境内・石段・上の参道・石段・下の参道
  const top = 3, bottom = h - 4, courtH = range('court', [10, 11]), rest = bottom - top + 1 - courtH - STAIR * 2;
  const midH = Math.floor(rest / 2) + ri(-1, 1), lowH = rest - midH;
  const court = { y: top, h: courtH }, s2 = top + courtH, mid = { y: s2 + STAIR, h: midH }, s1 = mid.y + midH, low = { y: s1 + STAIR, h: lowH };
  const land = [{ y: s1, rows: STAIR }, { y: s2, rows: STAIR }];   // 南から順に
  const steps = (y) => land.some((s) => y >= s.y && y < s.y + s.rows), nearSteps = (y) => land.some((s) => y >= s.y - 1 && y <= s.y + s.rows);

  // 2. 境内：砂利の庭のまん中の奥に、社（入れない）
  const cw = range('courtW', [11, 13]), shrine = { x: cx - 4, y: top, w: 8, h: 4 };
  K.rect(cx - cw, top + 1, cw * 2, courtH - 1, DECO.GRAVEL);
  for (let y = shrine.y; y < shrine.y + shrine.h; y++) for (let x = shrine.x; x < shrine.x + shrine.w; x++) K.wall(x, y, DECO.NONE);
  // 3. 参道
  K.rect(ax0, s2, 8, bottom - s2 + 1, DECO.GRAVEL);
  K.rect(sx0, shrine.y + shrine.h, 4, bottom - shrine.y - shrine.h + 1, DECO.SANDO);
  for (const s of land) K.rect(ax0, s.y, 8, s.rows, DECO.SANDO);
  // 4. 屋台の裏の道（幅 2。境内のわきから、いちばん下まで）
  for (const x of [ax0 - 4, ax1 + 3]) K.rect(x, top + courtH - 3, 2, bottom - (top + courtH - 3), DECO.GROVE);

  // 5. 屋台：参道の両わきに 2〜3 マスずつ。あいだの 1〜2 マスは、裏へ抜けるすき間
  const stalls = [], bag = [];
  const kindOf = () => { if (!bag.length) bag.push(...shuffle([...STALL_KINDS], rnd)); return bag.pop(); };
  for (const [sx, face] of [[ax0 - 2, 'e'], [ax1 + 1, 'w']]) for (const f of [mid, low]) {
    let y = f.y + ri(0, 1);
    const end = f.y + f.h - 1 - (f === low ? 1 : 0);
    K.rect(sx, f.y, 2, f.h - (f === low ? 1 : 0), DECO.GROVE);
    while (y + 1 <= end) {
      const n = Math.min(ri(2, 3), end - y + 1);
      stalls.push({ x: sx, y, w: 2, h: n, face, kind: kindOf() });
      for (let yy = y; yy < y + n; yy++) for (const xx of [sx, sx + 1]) K.wall(xx, yy, DECO.YATAI);
      y += n + ri(1, 2);
    }
  }
  // 境内のわきの屋台：正面（南）を向く
  const front = (x, y, n) => {
    for (let xx = x - 1; xx <= x + n; xx++) for (let yy = y; yy <= y + 1; yy++) if (!K.isFloor(xx, yy) || K.decoAt(xx, yy) === DECO.SANDO) return false;
    if (!K.tryEdit((set) => { for (let xx = x; xx < x + n; xx++) set(xx, y, TILE.WALL, DECO.YATAI); })) return false;
    stalls.push({ x, y, w: n, h: 1, face: 's', kind: kindOf() });
    return true;
  };

  // 6. 林の中：左右の広場と、それをつなぐ細い道
  const glades = [], trail = [];
  const path = (a, b) => {   // 石段の行では、まっすぐ南北に
    let { x, y } = a;
    const put = () => { trail.push([x, y], [x + 1, y]); if (!steps(y) && !steps(y + 1)) trail.push([x, y + 1], [x + 1, y + 1]); };
    put();
    while (x !== b.x || y !== b.y) {
      const dx = Math.sign(b.x - x), dy = Math.sign(b.y - y);
      if (dy && (steps(y) || steps(y + dy) || !dx || rnd() < 0.5)) y += dy; else if (dx) x += dx; else y += dy;
      put();
    }
  };
  for (const dir of [-1, 1]) {
    const lane = dir < 0 ? ax0 - 4 : ax1 + 3, out = dir < 0 ? [6, ax0 - 11] : [ax1 + 11, w - 8];
    const spot = (f) => ({ x: ri(out[0], out[1]), y: clamp(f.y + (f.h >> 1) + ri(-1, 1), f.y + 3, f.y + f.h - 4), rx: ri(3, 5), ry: ri(2, 3) });
    const a = spot(low), b = spot(mid);
    for (const g of [a, b]) { glades.push(g); path({ x: lane, y: clamp(g.y + ri(-2, 2), 4, h - 6) }, { x: g.x, y: g.y }); }
    path({ x: a.x, y: a.y }, { x: b.x, y: b.y });
    path({ x: b.x, y: b.y }, { x: dir < 0 ? cx - cw + 1 : cx + cw - 3, y: top + courtH - 3 });
  }
  for (const [x, y] of trail) if (x > 1 && x < w - 2 && y > 1 && y < h - 2 && !K.isFloor(x, y) && K.decoAt(x, y) === DECO.NONE && !(x >= shrine.x && x < shrine.x + shrine.w && y < shrine.y + shrine.h)) K.carve(x, y, DECO.GROVE);
  for (const g of glades) K.ellipse(g.x, g.y, g.rx, g.ry, (x, y) => { if (x > 1 && x < w - 2 && y > 1 && y < h - 2 && !nearSteps(y) && !K.isFloor(x, y) && K.decoAt(x, y) === DECO.NONE) K.carve(x, y, DECO.GROVE); });

  const start = { x: cx - ri(0, 1), y: bottom - 1 };
  pruneFrom(w, h, tiles, deco, start.x, start.y);
  for (const s of shuffle([-1, 1], rnd)) front(s < 0 ? cx - cw + 1 : cx + cw - 4, top + 3 + ri(0, 1), 3);
  for (const g of glades) front(g.x - 1, g.y - g.ry + 1, 3);

  // 7. 手水鉢（境内）と石灯籠（社の前・参道のはし・林の中）
  const free = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (K.isFloor(x, y) && !nearSteps(y) && K.decoAt(x, y) !== DECO.SANDO && cheb({ x, y }, start) > 2) free.push({ x, y });
  const lamps = [];
  for (const [x, y] of [[sx0 - 2, shrine.y + shrine.h + 1], [sx1 + 2, shrine.y + shrine.h + 1]]) if (K.prop(x, y, DECO.LANTERN)) lamps.push({ x, y });
  const atCounter = (c) => stalls.some((q) => q.face === 's' && c.y >= q.y && c.y <= q.y + 2 && c.x >= q.x - 1 && c.x <= q.x + q.w);   // 屋台の正面には立てない
  const inCourt = (c) => c.y < s2 && Math.abs(c.x - cx) > 4 && !atCounter(c);
  lamps.push(...scatter(K, free.filter(inCourt), DECO.TSUKUBAI, 1, 3, rnd, lamps));
  lamps.push(...scatter(K, free.filter((c) => inCourt(c) && c.y > top + 5), DECO.LANTERN, 2, 4, rnd, lamps));
  scatter(K, free.filter((c) => K.decoAt(c.x, c.y) === DECO.GROVE && Math.abs(c.x - cx) > 10 && !atCounter(c) && (!K.isFloor(c.x, c.y - 1) || !K.isFloor(c.x - 1, c.y) || !K.isFloor(c.x + 1, c.y))), DECO.LANTERN, range('lanterns', [5, 7]), 6, rnd, lamps);

  // 明かりの付く所：参道の 2 つの段と、境内。屋台の裏と林は入れない
  const rooms = [{ x: ax0, y: low.y, w: 8, h: low.h, cx, cy: low.y + (low.h >> 1), avenue: true }, { x: ax0, y: mid.y, w: 8, h: mid.h, cx, cy: mid.y + (mid.h >> 1), avenue: true }, { x: cx - cw, y: shrine.y + shrine.h, w: cw * 2, h: courtH - shrine.h, cx, cy: top + courtH - 3, court: true }];
  return { rooms, start, info: { land, festival: { cx, ax0, ax1, stalls, shrine, flats: [court, mid, low], glades } } };
}
