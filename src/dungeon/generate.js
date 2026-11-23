// File: src/dungeon/generate.js
// 部屋と通路のダンジョン生成。同じ seed と floor なら、必ず同じ階になる。
// 複数の敵に囲まれやすいよう、大広間・広めの部屋・幅2〜3マスの通路で作る。敵は数体ずつの群れで置く。
import { mulberry32 } from '../core/util.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { relatedSpecies } from '../data/enemyGroups.js';
import { bfsDistances } from './gridMath.js';
import { floorThemeSpecies, floorThemePairs } from '../data/floorThemes.js';
import { stageDungeon, stageCfg } from '../data/stages.js';
import { pickTerrain, addDeadEnds, buildForest, carveRiver, buildBossGarden, addHedges } from './meadowTerrains.js';
import { buildPrison, buildBath, buildLibrary, buildAtrium } from './dungeonTerrains.js';

export const TILE = { WALL: 0, FLOOR: 1, STAIRS: 2 };
// 地面の飾り（歩けるかどうかは変えない）。草原の小道・草むら・花畑。繁華街の道路・店の床・店の入り口
export const DECO = { NONE: 0, PATH: 1, GRASS: 2, FLOWER: 3, ROAD: 4, SHOP: 5, DOOR: 6, VEIL: 7, MIRROR: 8, ROOMDOOR: 9, WATER: 10, BRIDGE: 11, HEDGE: 12, TABLE: 13, BARS: 14, STEAM: 15, SHELF: 16, BOOKS: 17, BALCONY: 18, RAIL: 19, STEPS: 20 };   // 吹き抜けの大広間（ステージ 1 の最後の階）：BALCONY 2 階の回廊（床）／RAIL 手すり（壁・見える）／STEPS 上がる階段（床）   // ステージ 1 の地形（dungeonTerrains.js）：BARS 鉄格子（壁・見える）／STEAM 湯気（床）／SHELF 本棚（壁）／BOOKS 散らばった本（床）   // TABLE：姫のお茶会の席（壁。見通しは通す）   // HEDGE：お花畑の花の生け垣（壁。見通しは通す）   // WATER：川辺の川・庭園の堀（壁。見通しは通す）／BRIDGE：橋   // VEIL：夢魔の寝室の、移り変わる通路（薄絹の道）／MIRROR：大娼館の鏡張りの壁（技が跳ね返る。2 回の体当たりで割れて曇る）／ROOMDOOR：大娼館の個室の扉（閉じていると向こうが見えない）


/**
 * 大娼館（data/brothelFloors.js の階 V）：個室の扉・鏡張りの壁・大きな姿見・呼び鈴・お出迎えの列・館の場
 *   扉の札は、部屋の中の敵で決まる（いない：空室／いる：接客中か指名待ち。格子見世は格子）
 */
function buildBrothel({ w, h, tiles, deco, rooms, start, stairs, enemySpawns, cells, rnd, ri, V }) {
  const inRoom = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const isFloor = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && tiles[y * w + x] !== TILE.WALL;
  const isStart = (x, y) => x === start.x && y === start.y;
  const isStairs = (x, y) => x === stairs.x && y === stairs.y;
  const startRoom = rooms.findIndex((r) => inRoom(r, start.x, start.y));
  const doors = [];
  const kinds = {};
  const doorSet = new Set();
  rooms.forEach((r, ri0) => {
    if (r.hall || ri0 === startRoom || rnd() >= (V.doorRate ?? 1)) return;
    // 部屋の外周のすぐ外で、床になっているマス（通路の入り口）。辺ごとの連続した並びが 3 マスまでなら扉
    const sides = [
      Array.from({ length: r.w }, (_, i) => ({ x: r.x + i, y: r.y - 1 })),
      Array.from({ length: r.w }, (_, i) => ({ x: r.x + i, y: r.y + r.h })),
      Array.from({ length: r.h }, (_, i) => ({ x: r.x - 1, y: r.y + i })),
      Array.from({ length: r.h }, (_, i) => ({ x: r.x + r.w, y: r.y + i }))
    ];
    const mine = [];
    let open = false;
    for (const side of sides) {
      let run = [];
      const flush = () => {
        if (run.length > 3) open = true;
        else mine.push(...run);
        run = [];
      };
      for (const c of side) {
        if (isFloor(c.x, c.y) && !rooms.some((o, k) => k !== ri0 && inRoom(o, c.x, c.y))) run.push(c);
        else flush();
      }
      flush();
    }
    if (open || !mine.length || mine.some((c) => isStairs(c.x, c.y) || isStart(c.x, c.y))) return;
    const n = enemySpawns.filter((sp) => inRoom(r, sp.x, sp.y)).length;
    kinds[ri0] = n === 0 ? 'vacant' : V.lattice ? 'lattice' : rnd() < (V.nominate ?? 0.3) ? 'nominate' : 'busy';
    for (const c of mine) {
      doors.push({ x: c.x, y: c.y, room: ri0, kind: kinds[ri0] });
      doorSet.add(c.y * w + c.x);
      if (kinds[ri0] !== 'lattice') deco[c.y * w + c.x] = DECO.ROOMDOOR;
    }
  });
  // 鏡張りの壁：部屋の床に、縦か横で接している壁。扉のそばと、角は除く
  for (const r of rooms) {
    const ring = [];
    for (let x = r.x; x < r.x + r.w; x++) ring.push({ x, y: r.y - 1 }, { x, y: r.y + r.h });
    for (let y = r.y; y < r.y + r.h; y++) ring.push({ x: r.x - 1, y }, { x: r.x + r.w, y });
    for (const c of ring) {
      const k = c.y * w + c.x;
      if (c.x <= 0 || c.y <= 0 || c.x >= w - 1 || c.y >= h - 1 || tiles[k] !== TILE.WALL) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => doorSet.has((c.y + dy) * w + c.x + dx))) continue;
      if (rnd() < (V.mirrorRate ?? 0.2)) deco[k] = DECO.MIRROR;
    }
  }
  const taken = new Set([...enemySpawns.map((sp) => sp.y * w + sp.x), ...doorSet, start.y * w + start.x, stairs.y * w + stairs.x]);
  // 大きな姿見（鏡の大広間）：大広間の真ん中の少し上
  let grandMirror = null;
  const hall = rooms.find((r) => r.hall);
  if (V.grandMirror && hall) {
    const gx = hall.x + Math.floor(hall.w / 2);
    const gy = hall.y + Math.floor(hall.h / 2) - 2;
    if (!isStart(gx, gy) && !isStairs(gx, gy)) {
      for (let i = enemySpawns.length - 1; i >= 0; i--) if (enemySpawns[i].x === gx && enemySpawns[i].y === gy) enemySpawns.splice(i, 1);
      tiles[gy * w + gx] = TILE.WALL;
      deco[gy * w + gx] = DECO.MIRROR;
      grandMirror = { x: gx, y: gy };
      taken.add(gy * w + gx);
    }
  }
  const free = cells.filter((c) => !c.start && c.d > 3 && !taken.has(c.y * w + c.x) && tiles[c.y * w + c.x] !== TILE.WALL);
  const takeFree = () => {
    if (!free.length) return null;
    const c = free.splice(ri(0, free.length - 1), 1)[0];
    taken.add(c.y * w + c.x);
    return c;
  };
  // 呼び鈴
  const bells = [];
  const [b0, b1] = V.bells ?? [2, 2];
  for (let i = ri(b0, b1); i > 0; i--) {
    const c = takeFree();
    if (c) bells.push({ x: c.x, y: c.y, used: false });
  }
  // 館の場（湯けむり・お香）
  const zones = [];
  for (let i = 0; i < (V.zones?.n ?? 0); i++) {
    const c = takeFree();
    if (c) zones.push({ x: c.x, y: c.y, zone: V.zones.zone, r: V.zones.r });
  }
  // お出迎えの列（ロビー）：大広間のいちばん上の行に、1 マスおきに並ぶ
  const greeters = [];
  if (V.greeters && hall) {
    const n = ri(V.greeters[0], V.greeters[1]);
    for (let x = hall.x + 1; x < hall.x + hall.w - 1 && greeters.length < n; x += 2) {
      const y = hall.y;
      if (!isFloor(x, y) || taken.has(y * w + x)) continue;
      greeters.push({ x, y });
      taken.add(y * w + x);
    }
  }
  return { variant: V.id, doors, kinds, bells, zones, greeters, grandMirror };
}

const ATTR_KEYS = ['mouth', 'bust', 'hand', 'hip', 'foot'];

/**
 * 繁華街：碁盤の目の大通り（幅 roadWidth）と、ところどころの路地。区画の中に建物（夜の店）があり、入り口で道とつながる
 * 部屋は、店（shop）と道の区切り（street・交差点は cross）。客引きの立つ場所（店の入り口の前）・ネオン看板のマスも決める
 */
function buildDistrict({ w, h, D, SC, tiles, deco, rnd, ri }) {
  const rooms = [];
  const RW = D.roadWidth;
  const inside = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1;
  const carve = (x, y, d) => {
    if (!inside(x, y)) return;
    tiles[y * w + x] = TILE.FLOOR;
    deco[y * w + x] = d;
  };
  // 1. 大通り
  const xs = [];
  for (let x = 2; x + RW < w - 1; x += D.blockW) xs.push(x);
  const ys = [];
  for (let y = 2; y + RW < h - 1; y += D.blockH) ys.push(y);
  const lastX = xs.at(-1);
  const lastY = ys.at(-1);
  for (const y0 of ys) for (let y = y0; y < y0 + RW; y++) for (let x = xs[0]; x < lastX + RW; x++) carve(x, y, DECO.ROAD);
  for (const x0 of xs) for (let x = x0; x < x0 + RW; x++) for (let y = ys[0]; y < lastY + RW; y++) carve(x, y, DECO.ROAD);
  // 交差点と、道の区切り（敵を置く場所・始まりの場所）
  for (const x0 of xs) for (const y0 of ys) rooms.push({ x: x0, y: y0, w: RW, h: RW, cx: x0 + 1, cy: y0 + 1, street: true, cross: true });
  for (let i = 0; i + 1 < xs.length; i++) for (const y0 of ys) rooms.push({ x: xs[i] + RW, y: y0, w: xs[i + 1] - xs[i] - RW, h: RW, street: true });
  for (let j = 0; j + 1 < ys.length; j++) for (const x0 of xs) rooms.push({ x: x0, y: ys[j] + RW, w: RW, h: ys[j + 1] - ys[j] - RW, street: true });
  // 2. 区画ごとに、夜の店（建物の中）と路地
  const touts = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let j = 0; j + 1 < ys.length; j++) {
      const bx0 = xs[i] + RW;
      const bx1 = xs[i + 1] - 1;
      const by0 = ys[j] + RW;
      const by1 = ys[j + 1] - 1;
      // 路地：区画をまっすぐ横切る（幅 2）
      if (rnd() < D.alleyChance) {
        if (rnd() < 0.5) {
          const ax = ri(bx0 + 2, Math.max(bx0 + 2, bx1 - 3));
          for (let y = by0; y <= by1; y++) { carve(ax, y, DECO.ROAD); carve(ax + 1, y, DECO.ROAD); }
          rooms.push({ x: ax, y: by0, w: 2, h: by1 - by0 + 1, street: true, alley: true });
        } else {
          const ay = ri(by0 + 2, Math.max(by0 + 2, by1 - 3));
          for (let x = bx0; x <= bx1; x++) { carve(x, ay, DECO.ROAD); carve(x, ay + 1, DECO.ROAD); }
          rooms.push({ x: bx0, y: ay, w: bx1 - bx0 + 1, h: 2, street: true, alley: true });
        }
        continue;
      }
      if (rnd() >= D.shopChance) continue;
      // 店：区画の内側に 1 マスの外壁を残して、床を張る
      const sw = Math.max(5, bx1 - bx0 + 1 - 2 - ri(0, 3));
      const sh = Math.max(4, by1 - by0 + 1 - 2 - ri(0, 2));
      const sx = bx0 + 1 + ri(0, Math.max(0, bx1 - bx0 + 1 - 2 - sw));
      const sy = by0 + 1 + ri(0, Math.max(0, by1 - by0 + 1 - 2 - sh));
      for (let y = sy; y < sy + sh; y++) for (let x = sx; x < sx + sw; x++) carve(x, y, DECO.SHOP);
      // 入り口：上下左右の道のどれかへ、壁を抜く（幅 2）
      const side = ri(0, 3);
      let door;
      let front;
      if (side === 0) { const x = ri(sx, sx + sw - 2); for (let y = by0 - 0; y < sy; y++) { carve(x, y, DECO.DOOR); carve(x + 1, y, DECO.DOOR); } door = { x, y: by0 }; front = { x, y: by0 - 1 }; }
      else if (side === 1) { const x = ri(sx, sx + sw - 2); for (let y = sy + sh; y <= by1; y++) { carve(x, y, DECO.DOOR); carve(x + 1, y, DECO.DOOR); } door = { x, y: by1 }; front = { x, y: by1 + 1 }; }
      else if (side === 2) { const y = ri(sy, sy + sh - 2); for (let x = bx0; x < sx; x++) { carve(x, y, DECO.DOOR); carve(x, y + 1, DECO.DOOR); } door = { x: bx0, y }; front = { x: bx0 - 1, y }; }
      else { const y = ri(sy, sy + sh - 2); for (let x = sx + sw; x <= bx1; x++) { carve(x, y, DECO.DOOR); carve(x, y + 1, DECO.DOOR); } door = { x: bx1, y }; front = { x: bx1 + 1, y }; }
      const room = { x: sx, y: sy, w: sw, h: sh, cx: sx + Math.floor(sw / 2), cy: sy + Math.floor(sh / 2), shop: true, door, front, id: rooms.length };
      rooms.push(room);
      touts.push(room);
    }
  }
  // 3. ネオン看板：建物の壁に面した道のマス
  const N = SC.neon;
  const neon = [];
  if (N) {
    const wallNear = (x, y) => [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => tiles[(y + dy) * w + x + dx] === TILE.WALL);
    const cand = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (deco[y * w + x] === DECO.ROAD && wallNear(x, y)) cand.push({ x, y });
    const n = ri(N.min, N.max);
    for (let k = 0; k < n && cand.length; k++) {
      const c = cand.splice(ri(0, cand.length - 1), 1)[0];
      neon.push({ x: c.x, y: c.y, kind: 'neon', attr: ATTR_KEYS[ri(0, ATTR_KEYS.length - 1)] });
    }
  }
  return { rooms, shops: touts, neon };
}

/**
 * 草原：楕円の野原を森の中に置き、曲がりくねった土の小道でつなぐ。野原にはぽつんと木が立ち、草むらと花畑がある
 * tiles・deco は引数の配列に書き込む
 */
function buildMeadow({ w, h, D, SC, tiles, deco, rnd, ri, T = null }) {
  const C = D.clearings;
  const rooms = [];
  const inside = (x, y) => x > 1 && y > 1 && x < w - 2 && y < h - 2;
  const carve = (x, y) => { if (inside(x, y)) tiles[y * w + x] = TILE.FLOOR; };
  // 1. 野原
  for (let i = 0; i < C.attempts && rooms.length < C.max; i++) {
    const rx = ri(C.rMin, C.rMax);
    const ry = Math.max(3, Math.round(rx * (0.6 + rnd() * 0.3)));
    const cx = ri(rx + 3, w - rx - 4);
    const cy = ri(ry + 3, h - ry - 4);
    const room = { x: cx - rx, y: cy - ry, w: rx * 2 + 1, h: ry * 2 + 1, cx, cy, rx, ry, clearing: true };
    if (rooms.some((r) => overlaps(room, r, C.margin))) continue;
    rooms.push(room);
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        const dx = (x - cx) / (rx + 0.5);
        const dy = (y - cy) / (ry + 0.5);
        if (dx * dx + dy * dy <= 1 + (rnd() - 0.5) * 0.3) carve(x, y);
      }
    }
    carve(cx, cy);
  }
  // 2. 小道：目的地へ向かいながら、ときどき横へそれる。幅 cw
  const brush = (x, y, cw) => {
    for (let dy = 0; dy < cw; dy++) {
      for (let dx = 0; dx < cw; dx++) {
        if (!inside(x + dx, y + dy)) continue;
        const k = (y + dy) * w + x + dx;
        if (tiles[k] === TILE.WALL) deco[k] = DECO.PATH;   // 森を抜ける所は、土の道
        tiles[k] = TILE.FLOOR;
      }
    }
  };
  const path = (a, b) => {
    const cw = ri(D.pathWidth.min, D.pathWidth.max);
    let x = a.cx;
    let y = a.cy;
    for (let guard = 0; guard < w * h && (x !== b.cx || y !== b.cy); guard++) {
      brush(x, y, cw);
      const sx = Math.sign(b.cx - x);
      const sy = Math.sign(b.cy - y);
      if (rnd() < D.pathWander) {
        // 横へそれる（目的地へ向かう向きと直交）
        if (sx && rnd() < 0.5) y = Math.max(2, Math.min(h - 3 - cw, y + (rnd() < 0.5 ? -1 : 1)));
        else if (sy) x = Math.max(2, Math.min(w - 3 - cw, x + (rnd() < 0.5 ? -1 : 1)));
      } else if (sx && (!sy || rnd() < Math.abs(b.cx - x) / (Math.abs(b.cx - x) + Math.abs(b.cy - y)))) x += sx;
      else y += sy;
    }
    brush(b.cx, b.cy, cw);
  };
  const order = [...rooms].sort((a, b) => a.cx - b.cx);
  for (let i = 1; i < order.length; i++) path(order[i - 1], order[i]);
  const extra = Math.floor(rooms.length * D.extraCorridorRate);
  for (let i = 0; i < extra; i++) {
    const a = rooms[ri(0, rooms.length - 1)];
    const b = rooms[ri(0, rooms.length - 1)];
    if (a !== b) path(a, b);
  }
  // 3. 野原にぽつんと立つ木（まわりが全部床のところだけ。野原の真ん中の近くには立てない）
  const nearCenter = (x, y) => rooms.some((r) => Math.abs(x - r.cx) <= 2 && Math.abs(y - r.cy) <= 2);
  const openAround = (x, y) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (tiles[(y + dy) * w + x + dx] === TILE.WALL) return false;
    return true;
  };
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const k = y * w + x;
      if (tiles[k] !== TILE.FLOOR || deco[k] === DECO.PATH || nearCenter(x, y) || !openAround(x, y)) continue;
      if (rnd() < D.treeScatter) tiles[k] = TILE.WALL;
    }
  }
  // 4. つながっていない床は森に戻す
  const start = rooms[0];
  const dist = bfsDistances(w, h, (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL, start.cx, start.cy);
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && dist[k] < 0) { tiles[k] = TILE.WALL; deco[k] = DECO.NONE; }
  // 5. 草むらと花畑（野原の中の、道でない所に、まるく）
  const blob = (kind, n, rMin, rMax) => {
    for (let i = 0; i < n; i++) {
      const r = rooms[ri(0, rooms.length - 1)];
      const cx = r.cx + ri(-r.rx + 1, r.rx - 1);
      const cy = r.cy + ri(-r.ry + 1, r.ry - 1);
      const rad = ri(rMin, rMax);
      for (let y = cy - rad; y <= cy + rad; y++) {
        for (let x = cx - rad; x <= cx + rad; x++) {
          if (!inside(x, y)) continue;
          const k = y * w + x;
          const dx = x - cx;
          const dy = y - cy;
          if (tiles[k] !== TILE.FLOOR || deco[k] === DECO.PATH || dx * dx + dy * dy > rad * rad + rnd() * rad) continue;
          deco[k] = kind;
        }
      }
    }
  };
  // 地形（T）ごとの数。T.grass が null なら草むらは無い（森・川辺）
  const G = T ? (T.grass ? { ...SC.tallGrass, patches: T.grass, rMin: T.grass.rMin ?? SC.tallGrass?.rMin, rMax: T.grass.rMax ?? SC.tallGrass?.rMax } : null) : SC.tallGrass;
  const F = T?.flowers ? { ...SC.flowers, patches: T.flowers, rMin: T.flowers.rMin ?? SC.flowers?.rMin, rMax: T.flowers.rMax ?? SC.flowers?.rMax } : SC.flowers;
  if (G) blob(DECO.GRASS, ri(G.patches.min, G.patches.max), G.rMin, G.rMax);
  if (F) blob(DECO.FLOWER, ri(F.patches.min, F.patches.max), F.rMin, F.rMax);
  // 野原の真ん中（始まりの場所になりうる）は、何もない地面に
  for (const r of rooms) deco[r.cy * w + r.cx] = DECO.NONE;
  return rooms;
}

function overlaps(a, b, margin) {
  return (
    a.x - margin < b.x + b.w && a.x + a.w + margin > b.x &&
    a.y - margin < b.y + b.h && a.y + a.h + margin > b.y
  );
}

const centerOf = (room) => ({
  x: room.x + Math.floor(room.w / 2),
  y: room.y + Math.floor(room.h / 2)
});

// 敵の種族を、設定の出現率だけで選ぶ（階・格・前に出た種族などは見ない）。rnd は 0〜1 を返す関数
export function speciesPicker(floor, B, enemySpawnWeights = {}) {
  const D = B.dungeon;
  // 出現率は、設定（デバッグの「敵ごとの出現頻度」）だけで決める。設定していない子は、みな同じ（defaultSpawnWeight）
  const weighted = D.enemySpecies.map((species) => ({
    species,
    weight: Math.max(0, Number(enemySpawnWeights[species] ?? D.defaultSpawnWeight ?? 1) || 0)
  })).filter((entry) => entry.weight > 0);
  const total = weighted.reduce((sum, entry) => sum + entry.weight, 0);
  return {
    total,
    pick(rnd) {
      let roll = rnd() * total;
      for (const entry of weighted) {
        roll -= entry.weight;
        if (roll < 0) return entry.species;
      }
      return weighted.at(-1)?.species;
    },
    // 同じ階でもう出た種族は出にくくする（used: 種族 → 回数）
    pickVaried(rnd, used = {}) {
      const pen = D.repeatPenalty ?? 1;
      const ws = weighted.map((e) => ({ species: e.species, weight: e.weight * Math.pow(pen, used[e.species] ?? 0) }));
      const t = ws.reduce((sum, e) => sum + e.weight, 0);
      let roll = rnd() * t;
      for (const e of ws) {
        roll -= e.weight;
        if (roll < 0) return e.species;
      }
      return ws.at(-1)?.species;
    },
    // 群れの仲間を選ぶ：B.dungeon.relatedPackChance の確率で、群れの頭と関連のある種族（同じまとまり）から
    pickRelated(leaderSpecies, rnd, chance) {
      const allowed = new Set(weighted.map((e) => e.species));
      const related = relatedSpecies(leaderSpecies).filter((s) => allowed.has(s));
      if (related.length && rnd() < chance) return related[Math.floor(rnd() * related.length)];
      return this.pick(rnd);
    }
  };
}

// theme：特別な階（data/floorThemes.js）。地形・出る子・二人組・特別なマスが変わる
// stageId：ステージ（data/stages.js）。地形の作り（草原など）・敵の数が変わる
// variant：大娼館の階（data/brothelFloors.js）。地形の上書きと、扉・鏡・呼び鈴など
//   opts.terrain：ステージ 2 で、階段を降りるときに選んだ地形（無ければ、くじ）
export function generateFloor(seed, floor, B, enemySpawnWeights = {}, runUsed = {}, theme = null, stageId = null, variant = null, opts = {}) {
  const SD = stageDungeon(B, stageId);
  const SC = stageCfg(B, stageId);
  const TC0 = theme ? B.floorThemes.themes[theme.id] ?? {} : {};
  // 草原・繁華街では、地形を変える特別な階（大広間・回廊）の地形は使わない
  const TC = SD.layout && TC0.layout ? { ...TC0, layout: null } : TC0;
  const D0 = TC.dungeon ? { ...SD, ...TC.dungeon, ...(SD.layout ? { layout: SD.layout } : {}) } : SD;
  let D = variant ? {
    ...D0, ...(variant.dungeon ?? {}),
    enemiesPerFloor: { ...D0.enemiesPerFloor, min: D0.enemiesPerFloor.min + (variant.enemyAdd ?? 0), max: D0.enemiesPerFloor.max + (variant.enemyAdd ?? 0) }
  } : D0;
  // 出てよい子だけ（ほかは出現率 0）
  //   出現率 0 の子（ほかのステージの子・デバッグで消した子）は、特別な階でも出さない。出せる子がいなければ、ふだんの出現率のまま
  const allowed = (floorThemeSpecies(theme) ?? []).filter((id) => (enemySpawnWeights[id] ?? D.defaultSpawnWeight ?? 1) > 0);
  if (allowed.length) {
    const only = new Set(allowed);
    enemySpawnWeights = Object.fromEntries(D.enemySpecies.map((id) => [id, only.has(id) ? (enemySpawnWeights[id] ?? D.defaultSpawnWeight ?? 1) || 1 : 0]));
  }
  const rnd = mulberry32((seed ^ Math.imul(floor + 1, 0x9e3779b1)) >>> 0);
  const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  // ステージ 2 の地形（meadowTerrains.js）：最後の階はボスの庭園。ほかは、草原・森・川辺のくじ
  let terrain = null;
  // ステージ 1（2026-11-23。dungeonTerrains.js）：部屋と通路の階に、地形のくじ。大広間・回廊の特別な階は、地形を変えない
  if ((D.layout === 'meadow' || (!D.layout && !TC.layout)) && SC.terrains && !variant) {
    const chosen = opts.terrain && SC.terrains[opts.terrain] ? opts.terrain : null;
    terrain = SC.bossMap && floor >= (D.floorsPerDungeon ?? Infinity) ? 'boss' : chosen ?? pickTerrain(SC.terrains, rnd);
    const TD = terrain === 'boss' ? SC.bossMap.dungeon : SC.terrains[terrain]?.dungeon;
    if (TD) D = { ...D, ...TD };
  }
  const TT = terrain && terrain !== 'boss' ? SC.terrains[terrain] : null;
  const w = D.width;
  const h = D.height;
  const tiles = new Uint8Array(w * h);   // 0 = 壁
  const deco = new Uint8Array(w * h);    // 地面の飾り（DECO）

  const carve = (x, y) => {
    if (x > 0 && y > 0 && x < w - 1 && y < h - 1) tiles[y * w + x] = TILE.FLOOR;
  };

  // 1. 部屋を置く。先に大広間、そのあと普通の部屋（草原は、野原と小道）
  const rooms = [];
  const deadEnds = [];   // 行き止まり（草原・森。お尻シーフの待ち伏せ・イベント用）
  const bridges = [];    // 川辺の橋
  let bossGarden = null; // ボスの庭園（最後の階）
  const district = D.layout === 'district';
  const meadow = D.layout === 'meadow' || district;   // 繁華街も、部屋と通路の作りは使わない
  let dist0 = null;
  if (district) {
    dist0 = buildDistrict({ w, h, D, SC, tiles, deco, rnd, ri });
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
  const boudoir = D.layout === 'boudoir';   // 夢魔の寝室：部屋はそのまま、通路が 2 組あって入れ替わる
  const fixedMap = Boolean(bossGarden) && !meadow;   // 決まった形の階（吹き抜けの大広間）：部屋も通路も足さない
  const halls = TC.layout === 'hall' || meadow || boudoir || fixedMap ? 0 : ri(D.halls.min, D.halls.max);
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
  for (let round = 0; round < 10 && TC.layout !== 'hall' && !meadow && !fixedMap && rooms.length < D.rooms.min; round++) {
    for (let i = 0; i < D.rooms.attempts && rooms.length < D.rooms.max; i++) {
      const rw = ri(D.rooms.minSize, D.rooms.maxSize);
      const rh = ri(D.rooms.minSize, D.rooms.maxSize);
      const room = { x: ri(2, w - rw - 3), y: ri(2, h - rh - 3), w: rw, h: rh };
      if (rooms.some((r) => overlaps(room, r, 2))) continue;
      rooms.push(room);
      for (let y = room.y; y < room.y + room.h; y++) {
        for (let x = room.x; x < room.x + room.w; x++) carve(x, y);
      }
    }
  }

  // 2. 通路でつなぐ（左から順に全部つなぎ、さらにループを作る）。通路は幅 cw マス
  //    夢魔の寝室：通路は 2 組（どちらの組だけでも、全部の部屋がつながる）。ときどき、片方の組が消える
  const roomMask = boudoir ? Uint8Array.from(tiles, (t) => (t === TILE.WALL ? 0 : 1)) : null;
  const masks = boudoir ? [new Uint8Array(w * h), new Uint8Array(w * h)] : null;
  let grp = 0;
  const ccarve = (x, y) => {
    if (!masks) return carve(x, y);
    if (x > 0 && y > 0 && x < w - 1 && y < h - 1) masks[grp][y * w + x] = 1;
  };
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
  const order = meadow || fixedMap ? [] : [...rooms].sort((a, b) => centerOf(a).x - centerOf(b).x);
  for (let i = 1; i < order.length; i++) connect(order[i - 1], order[i]);
  const extra = meadow || fixedMap ? 0 : Math.floor(rooms.length * D.extraCorridorRate);
  if (boudoir) {
    // 組 1：ばらばらの順でつなぐ（組 0 とは違う道になる）
    grp = 1;
    const shuffled = [...rooms].sort(() => rnd() - 0.5);
    for (let i = 1; i < shuffled.length; i++) connect(shuffled[i - 1], shuffled[i]);
    for (let i = 0; i < extra; i++) {
      grp = i % 2;
      const a = rooms[ri(0, rooms.length - 1)];
      const b = rooms[ri(0, rooms.length - 1)];
      if (a !== b) connect(a, b);
    }
    for (let k = 0; k < tiles.length; k++) {
      if (roomMask[k]) continue;
      if (masks[0][k] || masks[1][k]) deco[k] = DECO.VEIL;
      if (masks[0][k] || masks[1][k]) tiles[k] = TILE.FLOOR;   // 始めは、どちらの通路も開いている
    }
  } else for (let i = 0; i < extra; i++) {
    const a = rooms[ri(0, rooms.length - 1)];
    const b = rooms[ri(0, rooms.length - 1)];
    if (a !== b) connect(a, b);
  }

  // ステージ 1 の地形（部屋と通路を掘ったあと）
  let prisonCells = [];
  if (!meadow && TT) {
    if (terrain === 'prison') prisonCells = buildPrison({ w, h, tiles, deco, rooms, rnd, T: TT }).cells;
    else if (terrain === 'bath') buildBath({ w, h, tiles, deco, rooms, rnd, T: TT });
    else if (terrain === 'library') buildLibrary({ w, h, tiles, deco, rooms, rnd, T: TT });
  }

  // 3. 開始位置と階段
  const walkable = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;
  // 草原は、つながっている野原の真ん中から始める。繁華街は、交差点から
  const startRooms = bossGarden ? rooms.filter((r) => r.entrance) : district ? rooms.filter((r) => r.cross) : meadow ? rooms.filter((r) => !r.deadEnd && tiles[r.cy * w + r.cx] !== TILE.WALL) : rooms;
  const startRoom = startRooms[ri(0, startRooms.length - 1)];
  const start = bossGarden ? { ...bossGarden.start } : meadow ? { x: startRoom.cx, y: startRoom.cy } : centerOf(startRoom);
  const dist = bfsDistances(w, h, walkable, start.x, start.y);

  // 大広間だけの階は、始まりの部屋＝大広間（敵は enemyMinDistance だけ離して置く）
  const inStartRoom = TC.layout === 'hall' ? () => false : (x, y) =>
    x >= startRoom.x && x < startRoom.x + startRoom.w && y >= startRoom.y && y < startRoom.y + startRoom.h;
  const cells = [];
  for (const room of rooms) {
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        if (dist[y * w + x] >= 0) cells.push({ x, y, d: dist[y * w + x], start: inStartRoom(x, y) });
      }
    }
  }
  const far = cells.filter((c) => !c.start);
  const pool = far.length ? far : cells;
  const maxD = Math.max(...pool.map((c) => c.d));
  const candidates = pool.filter((c) => c.d >= maxD * 0.85);
  const stairs = bossGarden ? { ...bossGarden.stairs } : candidates[ri(0, candidates.length - 1)];
  tiles[stairs.y * w + stairs.x] = TILE.STAIRS;
  deco[stairs.y * w + stairs.x] = DECO.NONE;

  // 4. 敵の初期位置（開始位置から離れた、部屋の中）。数体ずつの群れで置く
  // 繁華街：客引きの立つ場所（店の入り口の前）は空けておく
  const toutSpots = [];
  if (district && SC.touts) {
    const shops = dist0.shops.filter((r) => dist[r.front.y * w + r.front.x] >= D.enemyMinDistance && tiles[r.front.y * w + r.front.x] !== TILE.WALL);
    const n = Math.min(shops.length, ri(SC.touts.min, SC.touts.max));
    for (let k = 0; k < n; k++) {
      const r = shops.splice(ri(0, shops.length - 1), 1)[0];
      toutSpots.push({ x: r.front.x, y: r.front.y, shop: r.id });
    }
  }
  const spawnPool = cells.filter(
    (c) => !c.start && c.d >= D.enemyMinDistance && !(c.x === stairs.x && c.y === stairs.y) && !toutSpots.some((t) => t.x === c.x && t.y === c.y)
  );
  const perFloor = D.enemiesPerFloor;
  const deeper = Math.floor((Math.min(Math.max(1, floor), D.floorsPerDungeon) - 1) * (perFloor.perFloor ?? 0));   // perFloor は小数でもよい（0.5 なら 2 階ごとに +1）
  const count = bossGarden ? 0 : Math.min(ri(perFloor.min + deeper, perFloor.max + deeper), spawnPool.length);   // ボスの庭園：ふつうの子はいない
  const enemySpawns = [];
  const species = speciesPicker(floor, B, enemySpawnWeights);
  const pickSpecies = () => species.pickVaried(rnd, used);   // 同じ階・この冒険で出た種族ほど出にくい（満遍なく）
  const taken = new Set();
  // 前の階に出た種族も、少し出にくい（重みは repeatPenalty の回数ぶん。runRepeatPenalty で弱める）
  const used = {};
  for (const [sp, n] of Object.entries(runUsed)) used[sp] = n * Math.log(D.runRepeatPenalty ?? 0.5) / Math.log(D.repeatPenalty ?? 0.2);
  const leaders = [];
  // 群れどうしを離す。離れた場所が無ければ、少しずつ条件をゆるめる
  const farFromPacks = (c, gap) => leaders.every((l) => Math.max(Math.abs(c.x - l.x), Math.abs(c.y - l.y)) >= gap);
  while (species.total > 0 && enemySpawns.length < count && spawnPool.length > 0) {
    let gap = D.packSpread ?? 0;
    let options = spawnPool.filter((c) => farFromPacks(c, gap));
    while (!options.length && gap > 2) {
      gap -= 2;
      options = spawnPool.filter((c) => farFromPacks(c, gap));
    }
    if (!options.length) options = spawnPool;
    const leader = options[ri(0, options.length - 1)];
    spawnPool.splice(spawnPool.indexOf(leader), 1);
    if (taken.has(leader.y * w + leader.x)) continue;
    leaders.push(leader);
    const pack = [leader];
    const size = Math.min(count - enemySpawns.length, ri(D.packSize.min, D.packSize.max));
    const near = spawnPool.filter((c) => Math.max(Math.abs(c.x - leader.x), Math.abs(c.y - leader.y)) <= D.packRadius);
    while (pack.length < size && near.length > 0) {
      const c = near.splice(ri(0, near.length - 1), 1)[0];
      spawnPool.splice(spawnPool.indexOf(c), 1);
      pack.push(c);
    }
    // 群れの頭は、同じ階でまだ出ていない種族が出やすい。仲間は同じ種族か、関連のある敵が多い（こすり合わせ・連携が起きやすい）
    let packLeader = null;
    let duo = floorThemePairs(theme, rnd);   // 特別な階：二人組（固有の組み合わせ技・先輩と後輩）
    if (duo && !duo.members.every((m) => (enemySpawnWeights[m] ?? D.defaultSpawnWeight ?? 1) > 0)) duo = null;   // ほかのステージの子の二人組は出さない
    let mi = 0;
    for (const c of pack) {
      const key = c.y * w + c.x;
      if (taken.has(key)) continue;
      taken.add(key);
      // 1体ずつ、出現率（設定・満遍なく）で選ぶ。同じ階・この冒険でもう出た種族は出にくい
      const sp = duo ? duo.members[mi % 2] : pickSpecies();
      packLeader ??= sp;
      used[sp] = (used[sp] ?? 0) + 1;
      enemySpawns.push({ x: c.x, y: c.y, species: sp, ...(duo?.comboId ? { comboId: duo.comboId, pack: leaders.length } : {}), ...(duo?.roles ? { role: duo.roles[mi % 2], pack: leaders.length } : {}) });
      mi += 1;
    }
  }

  // 特別なマス（ルーレット・必殺技の印）：開始の部屋・階段・敵の場所以外の床に
  const specialTiles = [];
  if (TC.specialTiles) {
    const used2 = new Set(enemySpawns.map((s) => s.y * w + s.x));
    const free = cells.filter((c) => !c.start && !(c.x === stairs.x && c.y === stairs.y) && !used2.has(c.y * w + c.x));
    for (let i = 0; i < TC.specialTiles.count && free.length; i++) {
      const c = free.splice(ri(0, free.length - 1), 1)[0];
      specialTiles.push({ x: c.x, y: c.y, kind: TC.specialTiles.kind });
    }
  }

  // 夢魔の寝室：目覚めのしるし（集めると出口が現れる）と、偽の出口。どちらも部屋の中に
  if (boudoir && SC.wake) {
    const taken3 = new Set(enemySpawns.map((s) => s.y * w + s.x));
    const free = cells.filter((c) => !c.start && !taken3.has(c.y * w + c.x) && !(c.x === stairs.x && c.y === stairs.y) && c.d > 3);
    const put = (kind, n) => {
      for (let i = 0; i < n && free.length; i++) {
        const c = free.splice(ri(0, free.length - 1), 1)[0];
        specialTiles.push({ x: c.x, y: c.y, kind });
      }
    };
    put('wake', ri(SC.wake.tiles.min, SC.wake.tiles.max));
    put('fakeExit', ri(SC.fakeExit.min, SC.fakeExit.max));
  }
  // 繁華街のネオン看板（敵のいない所だけ）
  if (dist0) {
    const taken2 = new Set(enemySpawns.map((s) => s.y * w + s.x));
    for (const t of dist0.neon) if (!taken2.has(t.y * w + t.x) && !(t.x === stairs.x && t.y === stairs.y) && dist[t.y * w + t.x] > 2) specialTiles.push(t);
  }
  // 大娼館：扉・鏡張りの壁・呼び鈴など
  const brothel = variant ? buildBrothel({ w, h, tiles, deco, rooms, start, stairs, enemySpawns, cells, rnd, ri, V: variant }) : null;
  return { w, h, tiles, deco, rooms, start, stairs: { x: stairs.x, y: stairs.y }, enemySpawns, theme, specialTiles, stageId: stageId ?? null, dcfg: D, toutSpots, shift: boudoir ? { masks, roomMask } : null, brothel,
    terrain, cells: prisonCells, goldSpots: prisonCells.filter((c) => c.open).map((c) => c.inside[0]), deadEnds: deadEnds.map((d) => ({ ...d.end, mouth: d.mouth ?? null })), bridges, bossSpot: bossGarden?.bossSpot ?? null, boss: Boolean(bossGarden),
    atrium: bossGarden?.perch ? { perch: bossGarden.perch, ground: bossGarden.ground, steps: bossGarden.steps } : null };
}

// 回想部屋の模擬戦用：ひと部屋だけのアリーナ。主人公は中央寄りの左、敵は画面に収まる距離に二人ずつ並ぶ
// （隣り合った二人は、絆のこすり合わせが起きやすい）
export function generateArena(count, { w = 22, h = 15 } = {}) {
  const tiles = new Uint8Array(w * h);
  const room = { x: 3, y: 2, w: w - 6, h: h - 4 };
  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) tiles[y * w + x] = TILE.FLOOR;
  }
  const start = { x: room.x + 3, y: room.y + Math.floor(room.h / 2) };
  const stairs = { x: room.x, y: room.y };   // 左上の階段 = 回想を終える出口
  tiles[stairs.y * w + stairs.x] = TILE.STAIRS;
  // 二人組の置き場所（主人公から 5〜8 マス）
  const slots = [[6, -2], [7, -2], [6, 2], [7, 2], [9, 0], [10, 0]];
  const enemySpawns = [];
  for (let i = 0; i < count; i++) {
    const [dx, dy] = slots[i % slots.length];
    enemySpawns.push({ x: Math.min(room.x + room.w - 1, start.x + dx), y: start.y + dy + Math.floor(i / slots.length), index: i });
  }
  return { w, h, tiles, rooms: [room], start, stairs, enemySpawns };
}
