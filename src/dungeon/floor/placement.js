// File: src/dungeon/floor/placement.js
// 階を作る 3：始まりの場所・階段・女の子・特別なマス
import { TILE, DECO } from '../tiles.js';
import { centerOf, bfsDistances } from '../gridMath.js';
import { addRelief } from '../terrainRelief.js';
import { buildMansion } from '../mansionRooms.js';
import { mansionWingOf } from '../../data/mansionRooms.js';
import { terrainCastOf } from '../../data/terrainCast.js';
import { isShooter } from '../../data/girlShots.js';
import { speciesPicker } from './spawns.js';
import { floorThemePairs } from '../../data/floorThemes.js';
import { inBloom } from '../shoreGirls.js';

/** 城の主の間（2026-12-31）：玉座のある大広間の外の、玉座からいちばん遠い部屋から始める（前は、大広間のまん中＝ボスの目の前から始まることがあった） */
function farFromThrone(rooms, pool, open) {
  const hall = rooms.find((r) => r.hall);
  const c = (r) => centerOf(r);
  const list = hall ? pool.filter((r) => r !== hall && open(c(r).x, c(r).y)) : [];
  const far = (r) => Math.hypot(c(r).x - (hall.x + hall.w / 2), c(r).y - hall.y) + (c(r).y > hall.y + hall.h / 2 ? 6 : 0);   // 同じくらいなら、南から（玉座は北の奥）
  return list.sort((a, b) => far(b) - far(a))[0] ?? null;
}

/** 始まりの場所 */
export function pickStart(F) {
  const { w, h, tiles, bossGarden, rooms, district, meadow, dist0, ri, castleBase, stairHalls } = F;

  // 3. 開始位置と階段
  const walkable = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL && !F.shut?.has(y * w + x);
  // 草原は、つながっている野原の真ん中から始める。繁華街は、交差点から
  const startRooms0 = bossGarden ? rooms.filter((r) => r.entrance) : district ? [] : F.own ? rooms.filter((r) => !r.bank && walkable(r.cx ?? centerOf(r).x, r.cy ?? centerOf(r).y)) : meadow ? rooms.filter((r) => !r.deadEnd && tiles[r.cy * w + r.cx] !== TILE.WALL) : rooms;
  const startRooms = startRooms0.filter((r) => !r.atrium).length ? startRooms0.filter((r) => !r.atrium) : startRooms0;   // 吹き抜けの広間からは始めない
  // 繁華街：街区が決めた始まりの場所。そのまわり（7×7）を、始まりの部屋とみなす
  const lot = district ? null : startRooms[ri(0, startRooms.length - 1)];
  const startRoom = district ? { x: dist0.start.x - 3, y: dist0.start.y - 3, w: 7, h: 7 } : (F.variant?.throne && farFromThrone(rooms, startRooms, walkable)) || lot;
  const start = castleBase && stairHalls ? { x: stairHalls[0].cx, y: stairHalls[0].yTop } : bossGarden ? { ...bossGarden.start } : district ? { ...dist0.start } : meadow || startRoom.cx != null ? { x: startRoom.cx, y: startRoom.cy } : centerOf(startRoom);   // 淫魔城の上の階：西の大階段の上（部屋はほとんど吹き抜け）
  Object.assign(F, { walkable, startRoom, start });
}

/** 夢見の屋敷：大きな立体構造と、部屋の種類・置き物 */
export function furnishMansion(F) {
  const { B, D, floor, terrain, rooms, startRoom, w, h, tiles, deco, start, rnd, ri } = F;
  // 夢見の屋敷（2026-12-01）：部屋ごとに種類を付けて、置き物を置く（始まりの場所が決まってから）
  //   2026-12-03：大きな立体構造（大階段・中二階・梯子のロフト など。terrainRelief.js）を、部屋の置き物より先に置く（置き物は、その場所を避ける）
  const RL0 = B.relief;
  const lastMansion = D.layout === 'mansion' && floor >= D.floorsPerDungeon;
  // 2026-12-04：部屋の種類が決まった階（大浴場・礼拝堂など）では、その部屋らしい仕掛け（湯船・回廊・高台）が入る大きな四角い部屋を、1 つ立体構造から外しておく
  //   （名所・大きな立体構造が大きな部屋を先に取ると、湯船の無い大浴場の階になっていた）
  const keepRoom = D.layout === 'mansion' && terrain && terrain !== 'boss'
    ? [...rooms].filter((r) => r !== startRoom && (r.shape ?? 'rect') === 'rect' && !r.structure && r.w >= 7 && r.h >= 7).sort((a, b) => (b.w >= 9 && b.h >= 8) - (a.w >= 9 && a.h >= 8) || b.w * b.h - a.w * a.h)[0] ?? null
    : null;
  if (keepRoom) keepRoom.structure = 'keep';
  const preRelief = D.layout === 'mansion' && RL0 && !lastMansion ? addRelief({ w, h, tiles, deco, rooms, start, stairs: null, rnd, ri, R: RL0, stageId: 'mansion', terrain, onlyStructures: true }) : null;
  if (keepRoom?.structure === 'keep') keepRoom.structure = null;
  const mansion = D.layout === 'mansion' ? buildMansion({ w, h, tiles, deco, rooms, start, rnd, wing: mansionWingOf(floor, D.floorsPerDungeon, rnd), last: floor >= D.floorsPerDungeon, theme: terrain, reserved: preRelief?.used ?? null }) : null;
  if (mansion && preRelief?.height) {   // 高さを重ねる（屋敷の回廊・高台・湯船と、大きな立体構造は重ならない）
    const hm = mansion.height ?? new Int8Array(w * h);
    for (let k = 0; k < hm.length; k++) if (preRelief.height[k]) hm[k] = preRelief.height[k];
    mansion.height = hm;
  }
  Object.assign(F, { preRelief, mansion });
}

/** 女の子や物を置ける床を、始まりからの遠さつきで集める */
export function collectCells(F) {
  const { w, h, walkable, start, TC, startRoom, district, tiles, rooms } = F;
  const dist = bfsDistances(w, h, walkable, start.x, start.y);

  // 大広間だけの階は、始まりの部屋＝大広間（敵は enemyMinDistance だけ離して置く）
  const inStartRoom = TC.layout === 'hall' ? () => false : (x, y) =>
    x >= startRoom.x && x < startRoom.x + startRoom.w && y >= startRoom.y && y < startRoom.y + startRoom.h;
  const cells = [];
  // 繁華街：部屋は明かりの付く所だけなので、歩ける床ぜんぶから
  if (district) {
    for (let k = 0; k < tiles.length; k++) {
      if (tiles[k] === TILE.WALL || dist[k] < 0) continue;
      const x = k % w;
      const y = Math.floor(k / w);
      cells.push({ x, y, d: dist[k], start: inStartRoom(x, y) });
    }
  }
  for (const room of district ? [] : rooms) {
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        if (dist[y * w + x] >= 0) cells.push({ x, y, d: dist[y * w + x], start: inStartRoom(x, y) });
      }
    }
  }
  Object.assign(F, { cells });
}

/** そのマスをふさいでも、まわりの道が切れないか：歩けるとなりのマスどうしが、まわりの 8 マスだけで、つながっている */
export function freeCell(walkable, x, y) {
  const ring = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]].map(([dx, dy]) => walkable(x + dx, y + dy));
  let parts = 0;
  for (let k = 0; k < 8; k += 2) if (ring[k] && !(ring[(k + 7) % 8] && ring[(k + 6) % 8])) parts++;   // たて・よこのとなりが、1 つ前のとなりと、角を通ってつながっていなければ、別のまとまり
  return parts <= 1;
}

/** 出口の階段：始まりから遠い所 */
export function pickStairs(F) {
  const { cells, preRelief, mansion, w, deco, bossGarden, dist0, ri, castleLevel, stairHalls, tiles } = F;
  const far = cells.filter((c) => !c.start);
  const pool = far.length ? far : cells;
  const maxD = Math.max(...pool.map((c) => c.d));
  const spring = mansion?.fountain;   // 屋敷の源泉・噴水：先に決まっているので、そのとなりを出口にしない（2026-12-31）
  const onStructure = (c) => Boolean(preRelief?.used?.[c.y * w + c.x]) || Boolean(F.own?.height?.[c.y * w + c.x])   // 丘の上も（2026-12-31）
    || [DECO.STEPS, DECO.LADDER, DECO.BALCONY].includes(deco[c.y * w + c.x])   // 2026-12-03・2026-12-31 回廊の上にも：出口は、段・梯子・立体構造の上に置かない
    || Boolean(spring && Math.max(Math.abs(spring.x - c.x), Math.abs(spring.y - c.y)) <= 1);
  // 2026-12-31：出口は、手前（南）が床の所に（穴の口は南を向く。壁のすぐ裏では、出口が見えなかった）。戸口・橋のたもと・細い道のまん中（通るたびに、出口を踏む所）には置かない
  const open = (x, y) => x >= 0 && y >= 0 && x < w && y * w + x < tiles.length && tiles[y * w + x] !== TILE.WALL && !F.shut?.has(y * w + x);
  const doorway = (c) => [DECO.DOOR, DECO.ROOMDOOR, DECO.BRIDGE].includes(deco[c.y * w + c.x]);
  const fine = (c) => !onStructure(c) && !doorway(c) && open(c.x, c.y + 1) && freeCell(open, c.x, c.y);
  const candidates0 = [0.85, 0.75, 0.65, 0.5].map((k) => pool.filter((c) => c.d >= maxD * k && fine(c))).find((l) => l.length) ?? pool.filter((c) => c.d >= maxD * 0.85 && !onStructure(c));
  const candidates = candidates0.length ? candidates0 : pool.filter((c) => !onStructure(c)).sort((a, b) => b.d - a.d).slice(0, 8);
  let stairs = bossGarden ? { ...bossGarden.stairs } : dist0?.info?.stairs ? { ...dist0.info.stairs } : candidates[ri(0, candidates.length - 1)];   // 東洋の町の楼閣の庭（2026-12-15）：楼閣の扉の前
  // 淫魔城の下の階（2026-12-05 作り直し）：出口の階段は無い。上の階へは、西と東の大階段を歩いて上る（map.stairs は、西の大階段の下）
  const lowerHalls = castleLevel === 'lower' && stairHalls ? stairHalls : null;
  if (lowerHalls) stairs = { x: lowerHalls[0].cx, y: lowerHalls[0].yBot };
  else {
    tiles[stairs.y * w + stairs.x] = TILE.STAIRS;
    deco[stairs.y * w + stairs.x] = DECO.NONE;
    // 洗濯場（2026-12-31）：出口のすぐ手前（南 2 マス）の、干したシーツ・たらいは外す（出口が、シーツの真うしろで見えなかった）
    if (mansion) for (const k of [1, 2]) { const i = (stairs.y + k) * w + stairs.x; if (deco[i] === DECO.SHEET || deco[i] === DECO.TUB) { tiles[i] = TILE.FLOOR; deco[i] = DECO.NONE; } }
  }
  Object.assign(F, { stairs });
}

/** 女の子を、数体ずつの群れで置く */
export function placePacks(F) {
  const { cells, D, stairs, floor, district, SC, bossGarden, ri, terrain, stageId, B, enemySpawnWeights, rnd, runUsed, w, theme } = F;

  // 4. 敵の初期位置（開始位置から離れた、部屋の中）。数体ずつの群れで置く
  const shores = F.dist0?.info?.shores;   // 水の都：花の開く所には、橋の子を置かない
  const spawnPool = cells.filter(
    (c) => !c.start && c.d >= D.enemyMinDistance && !(c.x === stairs.x && c.y === stairs.y) && !(shores && inBloom(shores, c.x, c.y, 5))
  );
  const perFloor = D.enemiesPerFloor;
  const deeper = Math.floor((Math.min(Math.max(1, floor), D.floorsPerDungeon) - 1) * (perFloor.perFloor ?? 0));   // perFloor は小数でもよい（0.5 なら 2 階ごとに +1）
  // 繁華街：街区ごとに広さが違うので、敵の数を床の広さに合わせる（refArea マスで、ふつうの数。狭いほど少なく）
  const areaMul = district && SC.refArea ? Math.min(1, Math.max(0.55, cells.length / SC.refArea)) : 1;
  const count = bossGarden ? 0 : Math.min(Math.round(ri(perFloor.min + deeper, perFloor.max + deeper) * areaMul), spawnPool.length);   // ボスの庭園：ふつうの子はいない
  const enemySpawns = [];
  // 地下のクラブ（2026-11-29）：リアルタイムの遠距離攻撃をする子が、shooterMul 倍出やすい
  const clubMul = terrain === 'club' ? SC.terrains?.club?.shooterMul ?? 1 : 1;
  // 2026-12-10：マップ（地形）ごとの、よく出る子（data/terrainCast.js）
  const tCast = terrainCastOf(stageId ?? 'dungeon', terrain);
  const spawnW = clubMul !== 1 || tCast ? Object.fromEntries(B.dungeon.enemySpecies.map((id) => { const w = Number(enemySpawnWeights[id] ?? B.dungeon.defaultSpawnWeight ?? 1) || 0; return [id, (isShooter(id) ? w * clubMul : w) * (tCast?.[id] ?? 1)]; })) : enemySpawnWeights;
  const species = speciesPicker(floor, B, spawnW);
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
    //   2026-12-19：試練の二人組は、その階に出せる組から選ぶ（前は、全部の組からひいて、出せない組なら、ふつうの子になっていた）
    let duo = floorThemePairs(theme, rnd, (m) => (enemySpawnWeights[m] ?? D.defaultSpawnWeight ?? 1) > 0);   // 特別な階：二人組（固有の組み合わせ技・先輩と後輩）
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
      enemySpawns.push({ x: c.x, y: c.y, species: sp, pk: leaders.length, ...(duo?.comboId ? { comboId: duo.comboId, pack: leaders.length } : {}), ...(duo?.roles ? { role: duo.roles[mi % 2], pack: leaders.length } : {}) });
      mi += 1;
    }
  }
  Object.assign(F, { enemySpawns });
}

/** 特別なマス（ルーレット・必殺技の印） */
export function placeSpecialTiles(F) {
  const { TC, enemySpawns, w, cells, stairs, ri } = F;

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
  Object.assign(F, { specialTiles });
}
