// File: src/dungeon/floor/landscape.js
// 階を作る 2：地形と間取り。街区・野原・淫魔城の棟・部屋と通路・牢や浴場
import { buildDistrictTerrain } from '../districtTerrains.js';
import { buildAtrium, buildPrison, buildBath, buildLibrary } from '../dungeonTerrains.js';
import { buildBossGarden, buildForest, carveRiver, addHedges, addDeadEnds } from '../meadowTerrains.js';
import { buildMeadow } from './meadow.js';
import { castleStairHallPlan, carveStairHall, placeCastlePillars, carveAtriums } from '../stairHalls.js';
import { generateFloor } from '../generate.js';
import { buildCastleLayout, castleConnect, placeCastleColonnade } from '../castleLayout.js';
import { overlaps, inRoomShape } from './rooms.js';
import { centerOf } from '../gridMath.js';
import { CASTLE_MAPS } from '../../data/castleMaps.js';
import { CASTLE_WINGS } from '../../data/castleRooms.js';
import { TILE, DECO } from '../tiles.js';
import { OWN_TERRAINS } from '../terrains/index.js';

/** 決まった作りの地形：街区・ボスの庭・森・野原・川辺・大広間 */
export function buildLandscape(F) {
  const { D, terrain, w, h, tiles, deco, rnd, ri, SC, opts, TT, TC, carve } = F;

  // 1. 部屋を置く。先に大広間、そのあと普通の部屋（草原は、野原と小道）
  const rooms = [];
  const deadEnds = [];   // 行き止まり（草原・森。お尻シーフの待ち伏せ・イベント用）
  const bridges = [];    // 川辺の橋
  let bossGarden = null; // ボスの庭園（最後の階）
  const district = D.layout === 'district';
  const meadow = D.layout === 'meadow' || district;   // 繁華街も、部屋と通路の作りは使わない
  let dist0 = null;
  // 形を自分で決める地形（2026-12-31。dungeon/terrains/）：地下水路・光るきのこの洞・風車の丘・苔むした遺跡
  const own = !district && TT && OWN_TERRAINS[terrain] ? OWN_TERRAINS[terrain]({ w, h, tiles, deco, rnd, ri, T: TT }) : null;
  if (own) {
    rooms.push(...own.rooms);
    bridges.push(...own.bridges);
    F.shut = new Set((own.posts ?? []).map((p) => p.y * w + p.x));   // 床の上に立つ、入れない置き物のマス（低い壁・柵・風車）。柱の入れ物で持つ（dungeon/columns.js）
  } else if (district) {
    dist0 = buildDistrictTerrain(terrain, { w, h, tiles, deco, rnd, ri, T: (terrain === (SC.lastTerrain ?? 'casino') ? SC.lastFloor ?? SC.casino : SC.terrains?.[terrain]) ?? {}, layout: opts.casinoLayout ?? null });
    rooms.push(...dist0.rooms);
  } else if (terrain === 'boss' && SC.bossMap?.kind === 'atrium') {
    bossGarden = buildAtrium({ w, h, tiles, deco });   // ステージ 1 の最後の階：吹き抜けの大広間（高さのある階）
    rooms.push(...bossGarden.rooms);
  } else if (terrain === 'boss') {
    bossGarden = buildBossGarden({ w, h, tiles, deco });
    rooms.push(...bossGarden.rooms);
  } else if (terrain === 'forest') {
    const f = buildForest({ w, h, tiles, deco, rnd, ri, T: TT });
    rooms.push(...f.rooms, ...f.deadEnds);
    deadEnds.push(...f.deadEnds);
  } else if (meadow) {
    const base = buildMeadow({ w, h, D, SC, tiles, deco, rnd, ri, T: TT });
    if (terrain === 'riverside') {
      const rv = carveRiver({ w, h, tiles, deco, rnd, ri, rooms: base, T: TT });
      rooms.push(...rv.rooms);
      bridges.push(...rv.bridges);
    } else rooms.push(...base);
    if (TT?.hedges) addHedges({ w, h, tiles, deco, rnd, ri, rooms: base, T: TT });   // お花畑：花の生け垣
    if (TT?.deadEnds) {
      const de = addDeadEnds({ w, h, tiles, deco, rnd, ri, n: ri(TT.deadEnds.min, TT.deadEnds.max), len: TT.deadEnds.len });
      rooms.push(...de);
      deadEnds.push(...de);
    }
  }
  if (TC.layout === 'hall') {
    const room = { x: 4, y: 4, w: Math.min(w - 8, TC.hallW ?? 40), h: Math.min(h - 8, TC.hallH ?? 26), hall: true };
    rooms.push(room);
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) carve(x, y);
    }
  }
  Object.assign(F, { rooms, deadEnds, bridges, bossGarden, district, meadow, dist0, own });
}

/** 淫魔城：大階段の吹き抜けと、棟の間取り（上の階は、下の階の間取りを写す） */
export function planCastleFloor(F) {
  const { variant, w, h, opts, seed, floor, B, enemySpawnWeights, runUsed, theme, stageId, tiles, deco, rooms, rnd, ri } = F;
  // 淫魔城の 2 枚の階（2026-12-05 作り直し）：西と東のはしに、大階段の吹き抜け（幅 5・長さ 10 段）。部屋は、そこを空けて置く
  const stairHalls = variant?.level === 'lower' || variant?.level === 'upper' ? castleStairHallPlan(w, h, variant.level) : null;
  // 2026-12-05（作り直し 2）：上の階は、下の階と同じ間取り（同じ seed で下の階の間取りだけを作り、写す）。壁・柱・大階段が、上下でそろう
  const castleBase = variant?.level === 'upper' && variant.below && !opts.baseOnly
    ? generateFloor(seed, floor - 1, B, enemySpawnWeights, runUsed, theme, stageId, variant.below, { ...opts, baseOnly: true })
    : null;
  if (castleBase) {
    tiles.set(castleBase.tiles);
    deco.set(castleBase.deco);
    rooms.push(...castleBase.rooms.map((r) => ({ ...r })));
  }
  // 2026-12-08：下の階（と、上の階が写す間取り）は、城の棟の作り（dungeon/castleLayout.js）。部屋をばらまかない
  const castleGrid = stairHalls && !castleBase ? buildCastleLayout({ w, h, tiles, deco, rnd, ri, plan: variant.castleLayout ?? null, halls: stairHalls }) : null;
  if (castleGrid) {
    rooms.push(...castleGrid.rooms);
    const big = [...castleGrid.rooms].sort((a, b) => b.w * b.h - a.w * a.h)[0];
    if (big) big.hall = true;   // いちばん大きな広間（大きな姿見など）
  }
  const hallBlockers = castleBase || castleGrid ? [] : (stairHalls ?? []).map((sh) => ({ x: sh.x0 - 2, y: 0, w: sh.x1 - sh.x0 + 5, h, blocker: true }));   // 西と東のはしの帯には、部屋を置かない（通路が階段の横をかすめないように）
  rooms.push(...hallBlockers);
  Object.assign(F, { stairHalls, castleBase, castleGrid, hallBlockers });
}

/** 部屋をばらまく（大広間 → ふつうの部屋） */
export function placeRooms(F) {
  const { bossGarden, meadow, castleBase, castleGrid, TC, ri, D, rooms, w, h, carve, rnd, hallBlockers, own } = F;
  const fixedMap = (Boolean(bossGarden) && !meadow) || Boolean(castleBase) || Boolean(castleGrid) || Boolean(own);   // 決まった形の階（吹き抜けの大広間・淫魔城の上の階）：部屋も通路も足さない
  const halls = TC.layout === 'hall' || meadow || fixedMap ? 0 : ri(D.halls.min, D.halls.max);
  for (let i = 0; i < D.rooms.attempts && rooms.filter((r) => r.hall).length < halls; i++) {
    const rw = ri(D.halls.minW, D.halls.maxW);
    const rh = ri(D.halls.minH, D.halls.maxH);
    const room = { x: ri(2, w - rw - 3), y: ri(2, h - rh - 3), w: rw, h: rh, hall: true };
    if (rooms.some((r) => overlaps(room, r, 3))) continue;
    rooms.push(room);
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) carve(x, y);
    }
  }
  // 2026-12-03：屋敷の地形ごとの部屋の形（roomShapes）と、幅・高さの別指定（rooms.minW など。細長い回廊・書架の列）
  const shapes = D.layout === 'mansion' ? D.roomShapes ?? null : null;
  for (let round = 0; round < 10 && TC.layout !== 'hall' && !meadow && !fixedMap && rooms.length < D.rooms.min; round++) {
    for (let i = 0; i < D.rooms.attempts && rooms.length < D.rooms.max; i++) {
      const rw = ri(D.rooms.minW ?? D.rooms.minSize, D.rooms.maxW ?? D.rooms.maxSize);
      const rh = ri(D.rooms.minH ?? D.rooms.minSize, D.rooms.maxH ?? D.rooms.maxSize);
      const room = { x: ri(2, w - rw - 3), y: ri(2, h - rh - 3), w: rw, h: rh };
      if (rooms.some((r) => overlaps(room, r, D.rooms.gap ?? 2))) continue;
      if (shapes?.length && rw >= 7 && rh >= 7) { room.shape = shapes[Math.floor(rnd() * shapes.length)]; room.cut = Math.floor(rnd() * 4); }
      rooms.push(room);
      for (let y = room.y; y < room.y + room.h; y++) {
        for (let x = room.x; x < room.x + room.w; x++) if (inRoomShape(room, x, y)) carve(x, y);
      }
    }
  }

  for (const b of hallBlockers) rooms.splice(rooms.indexOf(b), 1);
  Object.assign(F, { fixedMap });
}

/** 部屋を通路でつなぐ（左から順に。さらに輪を作る） */
export function linkRooms(F) {
  const { carve, ri, D, rnd, w, h, meadow, fixedMap, rooms } = F;
  // 2. 通路でつなぐ（左から順に全部つなぎ、さらにループを作る）。通路は幅 cw マス
  const ccarve = carve;
  const hLine = (x0, x1, y, cw) => {
    for (let dy = 0; dy < cw; dy++) {
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1) + cw - 1; x++) ccarve(x, y + dy);
    }
  };
  const vLine = (y0, y1, x, cw) => {
    for (let dx = 0; dx < cw; dx++) {
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1) + cw - 1; y++) ccarve(x + dx, y);
    }
  };
  const connect = (a, b) => {
    const ca = centerOf(a);
    const cb = centerOf(b);
    const cw = ri(D.corridorWidth.min, D.corridorWidth.max);
    if (rnd() < 0.5) {
      hLine(ca.x, cb.x, ca.y, cw);
      vLine(ca.y, cb.y, cb.x, cw);
    } else {
      vLine(ca.y, cb.y, ca.x, cw);
      hLine(ca.x, cb.x, cb.y, cw);
    }
  };
  // 2026-12-03：屋敷の地形ごとの通路の引き方（corridorStyle）
  //   zigzag：途中の寄り道の点を通って、折れ曲がりながら進む（庭の小径・研究室の迷い道）
  //   hub：いちばん大きな部屋へ、ほかの部屋から放射状に（大浴場・舞踏室・大食堂）
  const style = D.layout === 'mansion' ? D.corridorStyle ?? 'L' : 'L';
  const zig = (a, b) => {
    const ca = centerOf(a);
    const cb = centerOf(b);
    const mx = Math.max(3, Math.min(w - 5, Math.round((ca.x + cb.x) / 2 + (rnd() - 0.5) * Math.abs(ca.x - cb.x) * 0.8 + ri(-4, 4))));
    const my = Math.max(3, Math.min(h - 5, Math.round((ca.y + cb.y) / 2 + (rnd() - 0.5) * Math.abs(ca.y - cb.y) * 0.8 + ri(-4, 4))));
    const m = { x: mx, y: my, w: 1, h: 1 };   // 寄り道の点（1 マスの部屋とみなす）
    connect(a, m);
    connect(m, b);
  };
  const link = style === 'zigzag' ? zig : connect;
  const order = meadow || fixedMap ? [] : [...rooms].sort((a, b) => centerOf(a).x - centerOf(b).x);
  if (style === 'hub' && order.length > 2) {
    const hub = [...rooms].filter((r) => !r.hall).sort((a, b) => b.w * b.h - a.w * a.h)[0] ?? order[0];
    for (const r of order) if (r !== hub) link(r, hub);
  } else for (let i = 1; i < order.length; i++) link(order[i - 1], order[i]);
  const extra = meadow || fixedMap ? 0 : Math.floor(rooms.length * D.extraCorridorRate);
  for (let i = 0; i < extra; i++) {
    const a = rooms[ri(0, rooms.length - 1)];
    const b = rooms[ri(0, rooms.length - 1)];
    if (a !== b) link(a, b);
  }
}

/** 部屋と通路のあとの地形：牢・浴場・書庫、淫魔城の大階段と柱 */
export function carveTerrain(F) {
  const { meadow, TT, terrain, w, h, tiles, deco, rooms, rnd, variant, castleGrid, castleBase, stairHalls } = F;

  // ステージ 1 の地形（部屋と通路を掘ったあと）
  let prisonCells = [];
  if (!meadow && TT) {
    if (terrain === 'prison') prisonCells = buildPrison({ w, h, tiles, deco, rooms, rnd, T: TT }).cells;
    else if (terrain === 'bath') buildBath({ w, h, tiles, deco, rooms, rnd, T: TT });
    else if (terrain === 'library') buildLibrary({ w, h, tiles, deco, rooms, rnd, T: TT });
  }
  // 淫魔城の 2〜6 階（2026-12-05。data/castleMaps.js）：地下牢の階は、鉄格子の牢の列
  const castleMap = variant ? CASTLE_MAPS[CASTLE_WINGS[variant.id]?.theme] ?? null : null;
  // 淫魔城の 2 枚の階（2026-12-05 作り直し 2）：大階段・柱（上下で同じ所）。上の階は、中くらい以上の部屋をみな吹き抜けに
  const castleLevel = variant?.level ?? null;
  const gridMap = Boolean(castleGrid || castleBase?.grid);
  if (castleBase?.grid && stairHalls) {
    // 上の階：下の階の大階段から回廊への道（南の踊り場の下）は、上の階には無い（壁にもどす）
    for (const sh of stairHalls) {
      const xa = sh.side === 'west' ? sh.x0 - 1 : castleBase.grid.region.x1 + 1;
      const xb = sh.side === 'west' ? castleBase.grid.region.x0 - 1 : sh.x1 + 1;
      for (let y = sh.yBot + 1; y <= sh.yBot + 3; y++) for (let x = xa; x <= xb; x++) { tiles[y * w + x] = TILE.WALL; deco[y * w + x] = DECO.NONE; }
    }
  }
  if (stairHalls) for (const sh of stairHalls) carveStairHall({ w, h, tiles, deco, rooms, sh, grid: gridMap });
  if (castleGrid) castleConnect({ w, h, tiles, deco, rooms: castleGrid.rooms, from: { x: stairHalls[0].cx, y: stairHalls[0].yBot }, openSide: castleGrid.openSide, sideCells: castleGrid.sideCells });
  if (castleGrid) placeCastleColonnade({ w, tiles, deco, rooms });
  else if (stairHalls && !castleBase) placeCastlePillars({ w, tiles, deco, rooms });
  Object.assign(F, { prisonCells, castleMap, castleLevel });
}

/** 上の階が写すための、間取りだけの答え */
export function castleBaseOnly(F) {
  const { opts, tiles, deco, rooms, stairHalls, castleGrid } = F;
  if (opts.baseOnly) return { tiles: Uint8Array.from(tiles), deco: Uint8Array.from(deco), rooms: rooms.map((r) => ({ ...r })), stairHalls, grid: castleGrid ? { region: castleGrid.region, galleries: castleGrid.galleries } : null };
}

/** 淫魔城の上の階の吹き抜けと、地下牢の列 */
export function carveUpperFloor(F) {
  const { castleLevel, w, tiles, deco, rooms, castleMap, h, rnd } = F;
  let { prisonCells } = F;
  const atrium = castleLevel === 'upper' ? carveAtriums({ w, tiles, deco, rooms }) : null;
  if (castleMap?.carve === 'prison' && castleLevel !== 'upper') prisonCells = buildPrison({ w, h, tiles, deco, rooms, rnd, T: { prison: { roomChance: 0.9, openChance: 0.4, minW: 7, minH: 6 } } }).cells;
  Object.assign(F, { atrium, prisonCells });
}
