// File: src/dungeon/generate.js
// 部屋と通路のダンジョン生成。同じ seed と floor なら、必ず同じ階になる。
// 複数の敵に囲まれやすいよう、大広間・広めの部屋・幅2〜3マスの通路で作る。敵は数体ずつの群れで置く。
import { TILE } from './tiles.js';
import { floorSetup } from './floor/setup.js';
import { buildLandscape, planCastleFloor, placeRooms, linkRooms, carveTerrain, castleBaseOnly, carveUpperFloor } from './floor/landscape.js';
import { pickStart, furnishMansion, collectCells, pickStairs, placePacks, placeSpecialTiles } from './floor/placement.js';
import { raiseColumns } from './columns.js';
import { placeShoreGirls } from './shoreGirls.js';
import { dressDistrict, dressCastle, dressMansion, raiseRelief, dressCastleRelief, raiseStairHalls, openGaps, floorResult } from './floor/dressing.js';

// theme：特別な階（data/floorThemes.js）。地形・出る子・二人組・特別なマスが変わる
// stageId：ステージ（data/stages.js）。地形の作り（草原など）・敵の数が変わる
// variant：大娼館の階（data/brothelFloors.js）。地形の上書きと、扉・鏡・呼び鈴など
//   opts.terrain：ステージ 2 で、階段を降りるときに選んだ地形（無ければ、くじ）
export function generateFloor(seed, floor, B, enemySpawnWeights = {}, runUsed = {}, theme = null, stageId = null, variant = null, opts = {}) {
  const F = { seed, floor, B, enemySpawnWeights, runUsed, theme, stageId, variant, opts };
  floorSetup(F);   // ステージの決まり・特別な階・地形のくじから、この階の大きさと決まりを決める
  buildLandscape(F);   // 決まった作りの地形：街区・ボスの庭・森・野原・川辺・大広間
  planCastleFloor(F);   // 淫魔城：大階段の吹き抜けと、棟の間取り（上の階は、下の階の間取りを写す）
  placeRooms(F);   // 部屋をばらまく（大広間 → ふつうの部屋）
  linkRooms(F);   // 部屋を通路でつなぐ（左から順に。さらに輪を作る）
  carveTerrain(F);   // 部屋と通路のあとの地形：牢・浴場・書庫、淫魔城の大階段と柱
  { const done = castleBaseOnly(F); if (done) return done; }   // 上の階が写すための、間取りだけの答え
  carveUpperFloor(F);   // 淫魔城の上の階の吹き抜けと、地下牢の列
  pickStart(F);   // 始まりの場所
  furnishMansion(F);   // 夢見の屋敷：大きな立体構造と、部屋の種類・置き物
  collectCells(F);   // 女の子や物を置ける床を、始まりからの遠さつきで集める
  pickStairs(F);   // 出口の階段：始まりから遠い所
  placePacks(F);   // 女の子を、数体ずつの群れで置く
  placeShoreGirls(F);   // 水の都：水路ごとに、近道の花を咲かせる「岸の子」（shoreGirls.js）
  placeSpecialTiles(F);   // 特別なマス（ルーレット・必殺技の印）
  dressDistrict(F);   // 繁華街：街区のしくみの場所と、賭けのイベント
  dressCastle(F);   // 淫魔城：扉・鏡・呼び鈴・部屋の種類・看板の組
  dressMansion(F);   // 夢見の屋敷：鳥居と、部屋が得意な子
  raiseRelief(F);   // 高低差：高台・窪地・地下室・大きな立体構造
  dressCastleRelief(F);   // 淫魔城：高い所の印を外し、立体構造の部屋にも置き物を
  raiseStairHalls(F);   // 淫魔城の大階段の、段と高さ
  openGaps(F);   // 床の飾りと、すき間から向こうが見える薄い壁
  raiseColumns(F);   // 柱とアーチ（その階だけのくじで。ほかの場所は変わらない）
  return floorResult(F);   // できあがった階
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
  return { w, h, tiles, rooms: [room], start, stairs, enemySpawns, stageId: 'dungeon', terrain: 'stone' };   // 景色と音は、地下迷宮の石の回廊（2026-12-31：何の景色の表も当たらず、暗くて無音だった）
}

