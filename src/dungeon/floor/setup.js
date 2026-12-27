// File: src/dungeon/floor/setup.js
// 階を作る 1：ステージの決まり・特別な階・地形のくじから、この階の材料 F をそろえる
import { stageDungeon, stageCfg } from '../../data/stages.js';
import { floorThemeSpecies } from '../../data/floorThemes.js';
import { mulberry32 } from '../../core/util.js';
import { pickTerrain } from '../meadowTerrains.js';
import { TILE } from '../tiles.js';

/** ステージの決まり・特別な階・地形のくじから、この階の大きさと決まりを決める */
export function floorSetup(F) {
  const { B, stageId, theme, variant, seed, floor, opts } = F;
  let { enemySpawnWeights } = F;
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
  // ステージ 3（2026-11-28。districtTerrains.js）：5 つの街区のくじ。最後の階はカジノの館
  if (D.layout === 'district') {
    const chosen = opts.terrain && SC.terrains?.[opts.terrain] ? opts.terrain : null;
    // 2026-12-15：最後の階の街区（繁華街はカジノの館・東洋の町は楼閣の庭。balance の lastTerrain・lastFloor）
    const lastT = SC.lastTerrain ?? 'casino';
    terrain = floor >= (D.floorsPerDungeon ?? Infinity) ? lastT : chosen ?? pickTerrain(SC.terrains, rnd) ?? 'plaza';
    const TD = terrain === lastT ? (SC.lastFloor ?? SC.casino)?.dungeon : SC.terrains?.[terrain]?.dungeon;
    if (TD) D = { ...D, ...TD };
  } else if (D.layout === 'mansion') {
    // ステージ 4（2026-12-01）：選んだ部屋をまるごと広げた階。1 階（玄関）と最後の階（主の間）は選ばない
    const chosen = opts.terrain && SC.terrains?.[opts.terrain] ? opts.terrain : null;
    terrain = floor > 1 && floor < (D.floorsPerDungeon ?? Infinity) && SC.terrains ? chosen ?? pickTerrain(SC.terrains, rnd) : null;
    const TD = terrain ? SC.terrains[terrain]?.dungeon : null;
    if (TD) D = { ...D, ...TD };
  } else if ((D.layout === 'meadow' || (!D.layout && !TC.layout)) && SC.terrains && !variant) {
    const chosen = opts.terrain && SC.terrains[opts.terrain] ? opts.terrain : null;
    terrain = SC.bossMap && floor >= (D.floorsPerDungeon ?? Infinity) ? 'boss' : chosen ?? pickTerrain(SC.terrains, rnd);
    const TD = terrain === 'boss' ? SC.bossMap.dungeon : SC.terrains[terrain]?.dungeon;
    if (TD) D = { ...D, ...TD };
  }
  const TT = terrain && terrain !== 'boss' && D.layout !== 'district' && D.layout !== 'mansion' ? SC.terrains[terrain] : null;   // 屋敷の部屋の階は、迷宮の浴場・書庫とは別（mansionRooms.js）
  const w = D.width;
  const h = D.height;
  const tiles = new Uint8Array(w * h);   // 0 = 壁
  const deco = new Uint8Array(w * h);    // 地面の飾り（DECO）

  const carve = (x, y) => {
    if (x > 0 && y > 0 && x < w - 1 && y < h - 1) tiles[y * w + x] = TILE.FLOOR;
  };
  Object.assign(F, { SC, TC, D, rnd, ri, terrain, TT, w, h, tiles, deco, carve, enemySpawnWeights });
}
