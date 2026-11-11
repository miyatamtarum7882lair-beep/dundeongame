// File: src/dungeon/generate.js
// 部屋と通路のダンジョン生成。同じ seed と floor なら、必ず同じ階になる。
// 複数の敵に囲まれやすいよう、大広間・広めの部屋・幅2〜3マスの通路で作る。敵は数体ずつの群れで置く。
import { mulberry32 } from '../core/util.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { relatedSpecies } from '../data/enemyGroups.js';
import { bfsDistances } from './gridMath.js';
import { floorThemeSpecies, floorThemePairs } from '../data/floorThemes.js';
import { stageDungeon, stageCfg } from '../data/stages.js';

export const TILE = { WALL: 0, FLOOR: 1, STAIRS: 2 };
// 地面の飾り（歩けるかどうかは変えない）。草原の小道・草むら・花畑
export const DECO = { NONE: 0, PATH: 1, GRASS: 2, FLOWER: 3 };

/**
 * 草原：楕円の野原を森の中に置き、曲がりくねった土の小道でつなぐ。野原にはぽつんと木が立ち、草むらと花畑がある
 * tiles・deco は引数の配列に書き込む
 */
function buildMeadow({ w, h, D, SC, tiles, deco, rnd, ri }) {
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
  const G = SC.tallGrass;
  const F = SC.flowers;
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
export function generateFloor(seed, floor, B, enemySpawnWeights = {}, runUsed = {}, theme = null, stageId = null) {
  const SD = stageDungeon(B, stageId);
  const SC = stageCfg(B, stageId);
  const TC0 = theme ? B.floorThemes.themes[theme.id] ?? {} : {};
  // 草原では、地形を変える特別な階（大広間・回廊）の地形は使わない
  const TC = SD.layout === 'meadow' && TC0.layout ? { ...TC0, layout: null } : TC0;
  const D = TC.dungeon ? { ...SD, ...TC.dungeon, ...(SD.layout === 'meadow' ? { layout: 'meadow' } : {}) } : SD;
  // 出てよい子だけ（ほかは出現率 0）
  const allowed = floorThemeSpecies(theme);
  if (allowed?.length) {
    const only = new Set(allowed);
    enemySpawnWeights = Object.fromEntries(D.enemySpecies.map((id) => [id, only.has(id) ? (enemySpawnWeights[id] ?? D.defaultSpawnWeight ?? 1) || 1 : 0]));
  }
  const w = D.width;
  const h = D.height;
  const rnd = mulberry32((seed ^ Math.imul(floor + 1, 0x9e3779b1)) >>> 0);
  const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const tiles = new Uint8Array(w * h);   // 0 = 壁
  const deco = new Uint8Array(w * h);    // 地面の飾り（DECO）

  const carve = (x, y) => {
    if (x > 0 && y > 0 && x < w - 1 && y < h - 1) tiles[y * w + x] = TILE.FLOOR;
  };

  // 1. 部屋を置く。先に大広間、そのあと普通の部屋（草原は、野原と小道）
  const rooms = [];
  const meadow = D.layout === 'meadow';
  if (meadow) rooms.push(...buildMeadow({ w, h, D, SC, tiles, deco, rnd, ri }));
  if (TC.layout === 'hall') {
    const room = { x: 4, y: 4, w: Math.min(w - 8, TC.hallW ?? 40), h: Math.min(h - 8, TC.hallH ?? 26), hall: true };
    rooms.push(room);
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) carve(x, y);
    }
  }
  const halls = TC.layout === 'hall' || meadow ? 0 : ri(D.halls.min, D.halls.max);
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
  for (let round = 0; round < 10 && TC.layout !== 'hall' && !meadow && rooms.length < D.rooms.min; round++) {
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
  const hLine = (x0, x1, y, cw) => {
    for (let dy = 0; dy < cw; dy++) {
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1) + cw - 1; x++) carve(x, y + dy);
    }
  };
  const vLine = (y0, y1, x, cw) => {
    for (let dx = 0; dx < cw; dx++) {
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1) + cw - 1; y++) carve(x + dx, y);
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
  const order = meadow ? [] : [...rooms].sort((a, b) => centerOf(a).x - centerOf(b).x);
  for (let i = 1; i < order.length; i++) connect(order[i - 1], order[i]);
  const extra = meadow ? 0 : Math.floor(rooms.length * D.extraCorridorRate);
  for (let i = 0; i < extra; i++) {
    const a = rooms[ri(0, rooms.length - 1)];
    const b = rooms[ri(0, rooms.length - 1)];
    if (a !== b) connect(a, b);
  }

  // 3. 開始位置と階段
  const walkable = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;
  // 草原は、つながっている野原の真ん中から始める
  const startRooms = meadow ? rooms.filter((r) => tiles[r.cy * w + r.cx] !== TILE.WALL) : rooms;
  const startRoom = startRooms[ri(0, startRooms.length - 1)];
  const start = meadow ? { x: startRoom.cx, y: startRoom.cy } : centerOf(startRoom);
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
  const stairs = candidates[ri(0, candidates.length - 1)];
  tiles[stairs.y * w + stairs.x] = TILE.STAIRS;
  deco[stairs.y * w + stairs.x] = DECO.NONE;

  // 4. 敵の初期位置（開始位置から離れた、部屋の中）。数体ずつの群れで置く
  const spawnPool = cells.filter(
    (c) => !c.start && c.d >= D.enemyMinDistance && !(c.x === stairs.x && c.y === stairs.y)
  );
  const perFloor = D.enemiesPerFloor;
  const deeper = (Math.min(Math.max(1, floor), D.floorsPerDungeon) - 1) * (perFloor.perFloor ?? 0);
  const count = Math.min(ri(perFloor.min + deeper, perFloor.max + deeper), spawnPool.length);
  const enemySpawns = [];
  const species = speciesPicker(floor, B, enemySpawnWeights);
  const pickSpecies = () => species.pick(rnd);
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
    const duo = floorThemePairs(theme, rnd);   // 特別な階：二人組（固有の組み合わせ技・先輩と後輩）
    let mi = 0;
    for (const c of pack) {
      const key = c.y * w + c.x;
      if (taken.has(key)) continue;
      taken.add(key);
      // 1体ずつ、設定の出現率だけで選ぶ（群れの仲間も、前に出た種族も関係なし）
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

  return { w, h, tiles, deco, rooms, start, stairs: { x: stairs.x, y: stairs.y }, enemySpawns, theme, specialTiles, stageId: stageId ?? null, dcfg: D };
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
