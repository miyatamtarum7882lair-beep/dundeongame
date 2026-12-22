// File: src/dungeon/generate.js
// 部屋と通路のダンジョン生成。同じ seed と floor なら、必ず同じ階になる。
// 複数の敵に囲まれやすいよう、大広間・広めの部屋・幅2〜3マスの通路で作る。敵は数体ずつの群れで置く。
import { buildMansion, mansionFloorDecor } from './mansionRooms.js';
import { buildCastle, castleMix, castlePropsAfterRelief } from './castleRooms.js';
import { CASTLE_CAST, CASTLE_CAST_CFG } from '../data/castleCast.js';
import { CASTLE_MAPS } from '../data/castleMaps.js';
import { CASTLE_WINGS } from '../data/castleRooms.js';
import { mansionWingOf, MANSION_ROOMS, MANSION_FAVORITES, MANSION_FAV_CHANCE, MANSION_GUESTS, MANSION_COMBOS } from '../data/mansionRooms.js';
import { GIRL_COMBOS } from '../data/girlCombos.js';
import { mulberry32 } from '../core/util.js';
import { isShooter } from '../data/girlShots.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { relatedSpecies } from '../data/enemyGroups.js';
import { bfsDistances } from './gridMath.js';
import { floorThemeSpecies, floorThemePairs } from '../data/floorThemes.js';
import { stageDungeon, stageCfg } from '../data/stages.js';
import { pickTerrain, addDeadEnds, buildForest, carveRiver, buildBossGarden, addHedges } from './meadowTerrains.js';
import { buildPrison, buildBath, buildLibrary, buildAtrium } from './dungeonTerrains.js';
import { buildDistrictTerrain, pickGambleSpots } from './districtTerrains.js';
import { addRelief } from './terrainRelief.js';
import { terrainCastOf } from '../data/terrainCast.js';
import { buildCastleLayout, castleHallLink, castleConnect, placeCastleColonnade, castleFloorDecor } from './castleLayout.js';

export const TILE = { WALL: 0, FLOOR: 1, STAIRS: 2 };
// 地面の飾り（歩けるかどうかは変えない）。草原の小道・草むら・花畑。繁華街の道路・店の床・店の入り口
export const DECO = { NONE: 0, PATH: 1, GRASS: 2, FLOWER: 3, ROAD: 4, SHOP: 5, DOOR: 6, VEIL: 7, MIRROR: 8, ROOMDOOR: 9, WATER: 10, BRIDGE: 11, HEDGE: 12, TABLE: 13, BARS: 14, STEAM: 15, SHELF: 16, BOOKS: 17, BALCONY: 18, RAIL: 19, STEPS: 20,
  // ステージ 3 の街区（districtTerrains.js）：床＝PAVE 広場の石畳・DANCE ダンスフロア・CLUB クラブの通路・BOOTH ソファの席・EAVES 軒下・PUDDLE 水たまり・TAVERN 酒場の床・PLANK 板の廊下・LANE 路地・SHACK 小屋の中・DEBRIS 壊れたがれき・CARPET カジノの絨毯
  //   壁で見える＝FOUNTAIN 噴水・STALL 屋台・COUNTER カウンター・SOFA ソファ・TTABLE 酒場のテーブル・CTABLE カジノのテーブル／壁で見えない＝BARREL 樽・SHACK_WALL 小屋の壁・JUNK がらくた・RUBBLE がれき（2 回叩くと壊れる）
  PAVE: 21, FOUNTAIN: 22, STALL: 23, DANCE: 24, CLUB: 25, COUNTER: 26, BOOTH: 27, SOFA: 28, EAVES: 29, PUDDLE: 30, TAVERN: 31, PLANK: 32, TTABLE: 33, BARREL: 34,
  LANE: 35, SHACK: 36, SHACK_WALL: 37, JUNK: 38, RUBBLE: 39, CARPET: 40, CTABLE: 41, DEBRIS: 42, CSTAGE: 43, SLIME: 44,
  // ステージ 4「夢見の屋敷」（2026-12-01。dungeon/mansionRooms.js）：RUNE 魔法陣（床）・CAULDRON 大釜（壁・見える）・TORII 鳥居（床）・BED ベッド（床）・SHRINE 社（壁・見える）
  RUNE: 45, CAULDRON: 46, TORII: 47, BED: 48, SHRINE: 49,
  // 2 回目：PORTRAIT 肖像画（壁）・SHEET 干したシーツ（壁）・PEW 長椅子（壁・見える）・CONFESS 告解室（床）・PIANO ピアノ（壁・見える）・HORSE 木馬（壁・見える）
  //   WARDROBE 衣装棚（壁）・DRESS 着替えの床・COG 歯車（壁）・PENDULUM 振り子の床・VINE 蔓（床）・LEAF 大きな葉（壁）・CHAIR 食堂の椅子（床）・GLASS ステンドグラスの光（床）
  PORTRAIT: 50, SHEET: 51, PEW: 52, CONFESS: 53, PIANO: 54, HORSE: 55 /* 使っていない（木馬は 2026-12-02 に削除。番号は空けておく） */, WARDROBE: 56, DRESS: 57, COG: 58, PENDULUM: 59, VINE: 60, LEAF: 61, CHAIR: 62, GLASS: 63,
  // 2026-12-03：LADDER 梯子（床。高い台の壁に立てかける。dungeon/levels.js の stairMeta）
  LADDER: 64,
  // 2026-12-03：狐の社（中庭）の石灯籠・桜の木（どちらも壁。向こうが見える）
  LANTERN: 65, SAKURA: 66,
  // BLOOM：社の芝の花（床。見た目だけ。庭園の花壇 FLOWER と違い、踏んでも甘い香りはしない）
  BLOOM: 67, DESK: 68, ALTAR: 69, GLAMP: 70, ARCH: 71, CANDELA: 72, HARP: 73, TUB: 74, GCLOCK: 75, BUST: 76, HCAGE: 77, VOID: 78, CAMP: 79,
  // 2026-12-15：エクストラステージ「東洋の町」（dungeon/eastTerrains.js・ui/east3d.js）
  //   壁で見える＝ONSEN 湯船の湯・ROCK 岩・LAKE 湖と池・PARASOL 浜の日傘・ZATAKU 座卓・KUSURI 薬草を干す棚／壁で見えない＝BAMBOO 竹の垣
  //   床＝STONES 飛び石・TATAMI 畳・GRAVEL 白い砂利・SAND 砂浜・EBUTAI 舞台の板・PETALS 花びらの小道・MOSS 苔
  ONSEN: 80, ROCK: 81, STONES: 82, BAMBOO: 83, TATAMI: 84, GRAVEL: 85, LAKE: 86, SAND: 87, PARASOL: 88, EBUTAI: 89, PETALS: 90, MOSS: 91, ZATAKU: 92, KUSURI: 93,
  // 2026-12-19：エクストラステージ「サキュバス学園」（dungeon/academyTerrains.js・ui/academy3d.js）
  //   床＝HALLWAY 校舎の廊下・CLASSFLOOR 教室の板の床・GYMFLOOR 体育館の床・TRACK グラウンドのトラック・POOLDECK プールサイド・TILEF 白いタイル・REDCARPET 絨毯・GROUND グラウンドの土
  //   壁で見える＝SDESK 生徒の机・TDESK 長い机（教卓・実験台・調理台・食堂の机）・SICKBED 保健室のベッド・POOLW プールの水（平ら）・VAULT 跳び箱・GPIANO グランドピアノ・KCOUNTER 購買のカウンター・FLOWERBED 花壇・BENCH ベンチ・PRESDESK 生徒会長の机
  //   壁で見えない＝LOCKER ロッカー・戸棚・BOOKCASE 本棚・BBOARD 黒板のある壁（建物の壁）・YASHIRO 裏庭の社
  HALLWAY: 94, CLASSFLOOR: 95, GYMFLOOR: 96, TRACK: 97, POOLDECK: 98, TILEF: 99, REDCARPET: 100, GROUND: 101,
  SDESK: 102, TDESK: 103, SICKBED: 104, POOLW: 105, VAULT: 106, GPIANO: 107, KCOUNTER: 108, FLOWERBED: 109, BENCH: 110, PRESDESK: 111,
  LOCKER: 112, BOOKCASE: 113, BBOARD: 114, YASHIRO: 115, CAFETBL: 116, TORIIP: 117 };   // CAFETBL 喫茶の丸テーブル・TORIIP 鳥居の柱（どちらも壁・見える）   // CAMP：拠点の野営地のテント・荷車・焚き火など（壁。見た目は ui/camp3d.js。2026-12-06）   // VOID：淫魔城の上の階の吹き抜け（壁。見通しは通す。下の階が透けて見える。2026-12-05）   // HCAGE：お仕置き部屋の、金のハートの鳥籠（壁。見通しは通す。2026-12-03）   // BUST：肖像画の回廊の胸像（壁。見えない。2026-12-03）   // GCLOCK：時計塔の柱時計（壁。見えない。2026-12-03）   // TUB：洗濯場の洗濯桶（壁。見通しは通す。2026-12-03）   // HARP：音楽室の金の竪琴（壁。見通しは通す。2026-12-03）
/** 淫魔城：床の上に立つ置き物と吹き抜け。となりの壁は、床に面した壁として描く（角に置き物があっても黒くならない。2026-12-05） */
export const CASTLE_OPEN_DECO = new Set([DECO.HEDGE, DECO.CANDELA, DECO.WARDROBE, DECO.BUST, DECO.HCAGE, DECO.CAULDRON, DECO.TUB, DECO.DESK, DECO.SHELF, DECO.BARS, DECO.VOID]);
  //   // CANDELA：舞踏室の金の大燭台（壁。見通しは通す。2026-12-03）
  //   // DESK：書庫の読書机（壁。見通しは通す。2026-12-03）／ALTAR：礼拝堂の祭壇（壁。見通しは通す）／GLAMP：庭園の街灯（壁。見通しは通す）／ARCH：庭園の薔薇のアーチ（床。くぐれる）
  //   // SLIME：雨の裏通りの粘液の溜まり場（床。2026-11-30）   // CSTAGE：地下のクラブのステージ（床。2026-11-29）   // 吹き抜けの大広間（ステージ 1 の最後の階）：BALCONY 2 階の回廊（床）／RAIL 手すり（壁・見える）／STEPS 上がる階段（床）   // ステージ 1 の地形（dungeonTerrains.js）：BARS 鉄格子（壁・見える）／STEAM 湯気（床）／SHELF 本棚（壁）／BOOKS 散らばった本（床）   // TABLE：姫のお茶会の席（壁。見通しは通す）   // HEDGE：お花畑の花の生け垣（壁。見通しは通す）   // WATER：川辺の川・庭園の堀（壁。見通しは通す）／BRIDGE：橋   // VEIL：夢魔の寝室の、移り変わる通路（薄絹の道）／MIRROR：大娼館の鏡張りの壁（技が跳ね返る。2 回の体当たりで割れて曇る）／ROOMDOOR：大娼館の個室の扉（閉じていると向こうが見えない）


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
    kinds[ri0] = n === 0 ? 'vacant' : V.lattice && rnd() < (V.latticeRate ?? 1) ? 'lattice' : rnd() < (V.nominate ?? 0.3) ? 'nominate' : 'busy';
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
  // 城の主の間（いちばん上の階。2026-12-05）：大広間の、始まりから遠いほうの端のまん中に玉座（ボスの場所）
  let throne = null;
  if (V.throne && hall) {
    const far = start.y < hall.y + hall.h / 2;
    const sy0 = far ? hall.y + hall.h - 2 : hall.y + 1;
    const tx0 = hall.x + Math.floor(hall.w / 2);
    // 2026-12-09：まん中が床でない（柱など）ときは、近くの床へ（前は、玉座が無くなった）
    let tx = tx0, sy = sy0;
    const okAt = (x, y) => x > hall.x && x < hall.x + hall.w - 1 && y >= hall.y && y < hall.y + hall.h && isFloor(x, y) && !isStairs(x, y) && !isStart(x, y);
    search: for (const dy of [0, far ? -1 : 1, far ? -2 : 2]) {
      for (let k = 0; k <= Math.floor(hall.w / 2); k++) {
        for (const dx of k ? [-k, k] : [0]) {
          if (okAt(tx0 + dx, sy0 + dy)) { tx = tx0 + dx; sy = sy0 + dy; break search; }
        }
      }
    }
    if (okAt(tx, sy)) {
      for (let i = enemySpawns.length - 1; i >= 0; i--) if (Math.abs(enemySpawns[i].x - tx) <= 1 && Math.abs(enemySpawns[i].y - sy) <= 1) enemySpawns.splice(i, 1);
      throne = { x: tx, y: sy };
    }
  }
  return { variant: V.id, doors, kinds, bells, zones, greeters, grandMirror, throne };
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

/**
 * 部屋の形（2026-12-03。屋敷の階の地形ごと：dungeon.roomShapes）。部屋の四角の中で、掘るマスか
 *   rect 四角・round 楕円・octagon 角を落とした八角・cross 十字・L 一つの角を欠いた L 字。どの形も、真ん中は床（通路は真ん中へつなぐ）
 */
function inRoomShape(room, x, y) {
  const sh = room.shape ?? 'rect';
  if (sh === 'rect') return true;
  const u = x - room.x;
  const v = y - room.y;
  const iu = Math.min(u, room.w - 1 - u);
  const iv = Math.min(v, room.h - 1 - v);
  if (sh === 'round') {
    const dx = (x + 0.5 - (room.x + room.w / 2)) / (room.w / 2);
    const dy = (y + 0.5 - (room.y + room.h / 2)) / (room.h / 2);
    return dx * dx + dy * dy <= 1.12;
  }
  if (sh === 'octagon') return iu + iv >= Math.floor(Math.min(room.w, room.h) / 3.2);
  if (sh === 'cross') return iu >= Math.floor(room.w * 0.28) || iv >= Math.floor(room.h * 0.28);
  if (sh === 'L') {
    const cw = Math.floor(room.w * 0.42);
    const ch = Math.floor(room.h * 0.42);
    const q = room.cut ?? 0;
    const inX = q % 2 ? u >= room.w - cw : u < cw;
    const inY = q >= 2 ? v >= room.h - ch : v < ch;
    return !(inX && inY);
  }
  return true;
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

/**
 * 淫魔城の上の階の吹き抜け（2026-12-05）：いちばん大きな広間のまん中を、VOID（壁。見通しは通す）に。
 *   まわり 2 マスは回廊として歩ける。まん中の行は、1 マスの橋（西と東を結ぶ）
 */
/**
 * 城門前の生け垣のすき間（2026-12-05）：厚さ 1〜3 マスの壁で、両がわが床のところを、ところどころ低い生け垣（DECO.HEDGE。見通しは通す・通れない）に
 */
export const HEDGE_GAP = { chance: 0.32, maxThick: 3 };
/** ステージ 1 の根と蔦の帳（2026-12-10。数値は仮） */
export const ROOT_GAP = { chance: 0.22, maxThick: 2 };
/** ステージ 2 の森の蔦の帳（2026-12-10。数値は仮） */
export const VINE_GAP = { chance: 0.25, maxThick: 2 };
/** ステージ 3 の外の街区の金網のフェンス（2026-12-10。数値は仮） */
export const FENCE_GAP = { chance: 0.3, maxThick: 2 };
const FENCE_TERRAINS = new Set(['plaza', 'rain', 'slum']);
const ROOT_OPEN_DECO = new Set([DECO.HEDGE]);
function hedgeGaps({ w, h, tiles, deco, rnd, chance = HEDGE_GAP.chance, maxThick = HEDGE_GAP.maxThick, height = null, min = 0 }) {
  const at = (x, y) => y * w + x;
  // 2026-12-18：地下（ほら穴・地下水路）の柱・壁と、地下と地上のあいだの壁は、帳にしない（height：高さ 0 の所だけ）
  const flat = (x, y) => !height || !height[at(x, y)];
  const floor = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && tiles[at(x, y)] !== TILE.WALL && flat(x, y);
  const plainWall = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.WALL && deco[at(x, y)] === DECO.NONE && flat(x, y);
  const used = new Uint8Array(w * h);
  const put = ({ x, y, dx, dy, k }) => { for (let i = 0; i < k; i++) { deco[at(x + dx * i, y + dy * i)] = DECO.HEDGE; used[at(x + dx * i, y + dy * i)] = 1; } };
  const skipped = [];
  let made = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (!floor(x - dx, y - dy) || !plainWall(x, y)) continue;
      let k = 0;
      while (k < maxThick && plainWall(x + dx * k, y + dy * k)) k++;
      if (!k || !floor(x + dx * k, y + dy * k)) continue;
      // となりに、もうすき間があれば作らない（すき間は、ところどころ）
      if (used[at(x - dy, y - dx)] || used[at(x + dy, y + dx)]) continue;
      if (rnd() >= chance) { skipped.push({ x, y, dx, dy, k }); continue; }
      put({ x, y, dx, dy, k });
      made++;
    }
  }
  // 2026-12-22：薄い壁が少ない間取り（厚い壁で部屋が分かれた城門前）では、1 つもできないことがあった。min までは、残った所から作る
  while (made < min && skipped.length) {
    const c = skipped.splice(Math.floor(rnd() * skipped.length), 1)[0];
    const cells = Array.from({ length: c.k }, (_, i) => [c.x + c.dx * i, c.y + c.dy * i]);
    if (cells.some(([x, y]) => used[at(x, y)] || !plainWall(x, y))) continue;
    put(c);
    made++;
  }
}

/**
 * 淫魔城の大階段（2026-12-05 作り直し）：西と東のはし。幅 5 マス・10 段。1 マス 1 段
 *   yTop：北の踊り場の行／yBot：南の踊り場の行。下の階は南から北へ上り、北の踊り場に立つと上の階へ。
 *   上の階は同じマスに、北の踊り場から南へ下りる段。南の踊り場に立つと、下の階の南の踊り場へ
 */
export const STAIR_HALL = { width: 5, steps: 10 };
export function castleStairHallPlan(w, h, level) {
  const W = STAIR_HALL.width;
  const yTop = Math.floor(h / 2) - Math.floor(STAIR_HALL.steps / 2) - 1;
  const yBot = yTop + STAIR_HALL.steps + 1;
  return [
    { side: 'west', x0: 2, x1: 2 + W - 1, yTop, yBot, level, cx: 2 + Math.floor(W / 2) },
    { side: 'east', x0: w - 2 - W, x1: w - 3, yTop, yBot, level, cx: w - 2 - W + Math.floor(W / 2) }
  ];
}
function carveStairHall({ w, h, tiles, deco, rooms, sh, grid = null }) {
  const at = (x, y) => y * w + x;
  const pil = new Set(rooms.flatMap((r) => (r.pillars ?? []).map((q) => at(q.x, q.y))));   // 柱は残す
  const fl = (x, y) => { if (x > 0 && y > 0 && x < w - 1 && y < h - 1 && !pil.has(at(x, y))) { tiles[at(x, y)] = TILE.FLOOR; deco[at(x, y)] = DECO.NONE; } };
  // 階段の吹き抜け（まわりは壁にもどす：ほかの通路が横から入らないように）
  for (let y = sh.yTop - 1; y <= sh.yBot + 1; y++) for (let x = sh.x0 - 1; x <= sh.x1 + 1; x++) {
    if (x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1) continue;
    tiles[at(x, y)] = TILE.WALL; deco[at(x, y)] = DECO.NONE;
  }
  for (let y = sh.yTop; y <= sh.yBot; y++) for (let x = sh.x0; x <= sh.x1; x++) fl(x, y);
  // 出入り口：下の階は南の踊り場から南へ、上の階は北の踊り場から北へ（階段と同じ幅 5）。そのあと、いちばん近い部屋へ
  const down = sh.level === 'lower';
  const ey = down ? sh.yBot + 3 : sh.yTop - 3;
  for (let y = Math.min(ey, down ? sh.yBot + 1 : sh.yTop - 1); y <= Math.max(ey, down ? sh.yBot + 1 : sh.yTop - 1); y++) for (let x = sh.x0; x <= sh.x1; x++) fl(x, y);
  // 2026-12-08：城の棟の間取り（dungeon/castleLayout.js）：踊り場の外から、まっすぐ回廊へ（幅 3）
  if (grid) { castleHallLink({ w, h, tiles, deco, sh, y: down ? sh.yBot + 1 : sh.yTop - 3 }); return; }
  const target = [...rooms].filter((r) => !r.atrium && !r.blocker)
    .sort((a, b) => Math.hypot(a.x + a.w / 2 - sh.cx, a.y + a.h / 2 - ey) - Math.hypot(b.x + b.w / 2 - sh.cx, b.y + b.h / 2 - ey))[0];
  if (!target) return;
  const tx = Math.max(1, Math.min(w - 2, Math.floor(target.x + target.w / 2)));
  const ty = Math.max(1, Math.min(h - 2, Math.floor(target.y + target.h / 2)));
  for (let x = Math.min(sh.cx, tx); x <= Math.max(sh.cx, tx); x++) { fl(x, ey); fl(x, ey + 1); }
  for (let y = Math.min(ey, ty); y <= Math.max(ey, ty); y++) { fl(tx, y); fl(tx + 1, y); }
}
function stairHallHeights({ w, height, deco, meta, tallMask, sh }) {
  const at = (x, y) => y * w + x;
  const N = STAIR_HALL.steps;
  const up = sh.level === 'lower';
  for (let x = sh.x0; x <= sh.x1; x++) {
    height[at(x, sh.yTop)] = up ? N : 0;
    height[at(x, sh.yBot)] = up ? 0 : -N;
    for (let i = 1; i <= N; i++) {   // i 行目（北から）
      const y = sh.yTop + i;
      const top = up ? N - i + 1 : -(i - 1);
      const bot = top - 1;
      deco[at(x, y)] = DECO.STEPS;
      height[at(x, y)] = top;
      meta.set(at(x, y), { top, bot, dx: 0, dy: 1 });
    }
  }
  if (up) for (let y = sh.yTop - 1; y <= sh.yBot + 1; y++) for (let x = sh.x0 - 1; x <= sh.x1 + 1; x++) {
    if (x >= 0 && x < w && y >= 0) tallMask[at(x, y)] = 1;
  }
}

/** 柱（2026-12-05）：中くらい以上の四角い部屋の、内側 2 マスの四隅。下の階と上の階で同じ所（上の階では、吹き抜けの四隅を通って下まで） */
function placeCastlePillars({ w, tiles, deco, rooms }) {
  for (const r of rooms) {
    if (r.blocker || r.shape || r.w < 9 || r.h < 8) continue;
    r.pillars = [[r.x + 2, r.y + 2], [r.x + r.w - 3, r.y + 2], [r.x + 2, r.y + r.h - 3], [r.x + r.w - 3, r.y + r.h - 3]].map(([x, y]) => ({ x, y }));
    for (const q of r.pillars) { tiles[q.y * w + q.x] = TILE.WALL; deco[q.y * w + q.x] = DECO.NONE; }
  }
}

/**
 * 上の階の吹き抜け（2026-12-05 作り直し 2）：中くらい以上の部屋の内側（ふちから 2 マスは回廊）を、下の階が見える吹き抜けに。
 *   柱は残す。縦に長ければ、まん中の行に橋。横に長ければ、まん中の列にも橋
 * @returns {{ x0, y0, x1, y1, room }[]}
 */
function carveAtriums({ w, tiles, deco, rooms }) {
  if (rooms.some((r) => r.castleGrid)) return carveGridAtriums({ w, tiles, deco, rooms });
  const out = [];
  const big = (r) => r.w >= 8 && r.h >= 7;
  const small = rooms.filter((r) => !r.blocker && !r.shape && !big(r) && r.w >= 5 && r.h >= 5);
  const nBig = rooms.filter((r) => !r.blocker && !r.shape && big(r)).length;
  // 小さい部屋（寝室など）も、ひとつおきに小さな吹き抜けに。合わせて 4 つ以上になるまでは、みな
  const smallPick = new Set(small.filter((r, k) => k % 2 === 0 || nBig + Math.ceil(small.length / 2) < 4));
  for (const r of rooms) {
    if (r.blocker || r.shape || !(big(r) || smallPick.has(r))) continue;
    const ins = big(r) ? 2 : 1;
    const x0 = r.x + ins; const x1 = r.x + r.w - 1 - ins;
    const y0 = r.y + ins; const y1 = r.y + r.h - 1 - ins;
    if (x1 - x0 < 2 || y1 - y0 < 2) continue;
    const bridgeY = big(r) && y1 - y0 + 1 >= 7 ? Math.floor((y0 + y1) / 2) : null;
    const bridgeX = big(r) && x1 - x0 + 1 >= 12 ? Math.floor((x0 + x1) / 2) : null;
    const pil = new Set((r.pillars ?? []).map((q) => q.y * w + q.x));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * w + x;
      if (pil.has(k) || y === bridgeY || x === bridgeX) continue;
      tiles[k] = TILE.WALL;
      deco[k] = DECO.VOID;
    }
    r.atrium = true;
    r.atriumBridge = bridgeX != null || bridgeY != null;   // 橋がまん中を渡る（大シャンデリアは、橋の上に吊る。ui/dungeonView.chandeliersOf）
    r.structure = 'atrium';   // 立体構造は置かない
    out.push({ x0, y0, x1, y1, bridgeY, bridgeX, room: { x: r.x, y: r.y, w: r.w, h: r.h } });
  }
  return out;
}

/**
 * 上の階の吹き抜け（2026-12-08 作り直し 3。dungeon/castleLayout.js の間取り）：大きな広間（openAbove）だけ、ふちから 2 マスを回廊に残して、まん中を大きく吹き抜けに。
 *   小さな部屋は、ふつうの部屋のまま（小さな穴は、やめた）。列柱は吹き抜けの縁に立つ（下の階から通っている）。
 *   橋：向かい合う 2 辺に出入り口がある広間だけ、その出入り口どうしを結ぶ橋を 1 本（短く渡れるほう。大きな吹き抜けは幅 3）
 */
function carveGridAtriums({ w, tiles, deco, rooms }) {
  const out = [];
  for (const r of rooms) {
    if (!r.openAbove) continue;
    const x0 = r.x + 2; const x1 = r.x + r.w - 3; const y0 = r.y + 2; const y1 = r.y + r.h - 3;
    if (x1 - x0 < 2 || y1 - y0 < 2) continue;
    const midX = r.x + Math.floor(r.w / 2); const midY = r.y + Math.floor(r.h / 2);
    const ns = r.doors?.includes('n') && r.doors?.includes('s');
    const we = r.doors?.includes('w') && r.doors?.includes('e');
    const h0 = ((r.x * 73856093) ^ (r.y * 19349663)) >>> 0;
    const want = (h0 % 100) < 35;   // 3 割ほどの広間に橋（のこりは、まわりの回廊を歩く。吹き抜けを大きく見せる）
    let bridgeX = null; let bridgeY = null;
    if (want && (ns || we)) {
      if (ns && (!we || (y1 - y0) <= (x1 - x0))) bridgeX = midX; else bridgeY = midY;
    }
    const bw = () => 0;   // 橋は幅 1（細い渡り廊下。吹き抜けを、ふさがない）
    const onBridge = (x, y) => (bridgeX != null && Math.abs(x - bridgeX) <= bw(x1 - x0 + 1)) || (bridgeY != null && Math.abs(y - bridgeY) <= bw(y1 - y0 + 1));
    const pil = new Set((r.pillars ?? []).map((q) => q.y * w + q.x));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * w + x;
      if (pil.has(k) || onBridge(x, y)) continue;
      tiles[k] = TILE.WALL;
      deco[k] = DECO.VOID;
    }
    r.atrium = true;
    r.structure = 'atrium';
    out.push({ x0, y0, x1, y1, bridgeY, bridgeX, room: { x: r.x, y: r.y, w: r.w, h: r.h } });
  }
  return out;
}

/** 吹き抜けのとなりか */
export function nearVoid(map, x, y, r = 1) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const xx = x + dx; const yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h) continue;
    if (map.deco[yy * map.w + xx] === DECO.VOID) return true;
  }
  return false;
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

  // 1. 部屋を置く。先に大広間、そのあと普通の部屋（草原は、野原と小道）
  const rooms = [];
  const deadEnds = [];   // 行き止まり（草原・森。お尻シーフの待ち伏せ・イベント用）
  const bridges = [];    // 川辺の橋
  let bossGarden = null; // ボスの庭園（最後の階）
  const district = D.layout === 'district';
  const meadow = D.layout === 'meadow' || district;   // 繁華街も、部屋と通路の作りは使わない
  let dist0 = null;
  if (district) {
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
  const fixedMap = (Boolean(bossGarden) && !meadow) || Boolean(castleBase) || Boolean(castleGrid);   // 決まった形の階（吹き抜けの大広間・淫魔城の上の階）：部屋も通路も足さない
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
  if (opts.baseOnly) return { tiles: Uint8Array.from(tiles), deco: Uint8Array.from(deco), rooms: rooms.map((r) => ({ ...r })), stairHalls, grid: castleGrid ? { region: castleGrid.region, galleries: castleGrid.galleries } : null };
  const atrium = castleLevel === 'upper' ? carveAtriums({ w, tiles, deco, rooms }) : null;
  if (castleMap?.carve === 'prison' && castleLevel !== 'upper') prisonCells = buildPrison({ w, h, tiles, deco, rooms, rnd, T: { prison: { roomChance: 0.9, openChance: 0.4, minW: 7, minH: 6 } } }).cells;

  // 3. 開始位置と階段
  const walkable = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;
  // 草原は、つながっている野原の真ん中から始める。繁華街は、交差点から
  const startRooms0 = bossGarden ? rooms.filter((r) => r.entrance) : district ? [] : meadow ? rooms.filter((r) => !r.deadEnd && tiles[r.cy * w + r.cx] !== TILE.WALL) : rooms;
  const startRooms = startRooms0.filter((r) => !r.atrium).length ? startRooms0.filter((r) => !r.atrium) : startRooms0;   // 吹き抜けの広間からは始めない
  // 繁華街：街区が決めた始まりの場所。そのまわり（7×7）を、始まりの部屋とみなす
  const startRoom = district ? { x: dist0.start.x - 3, y: dist0.start.y - 3, w: 7, h: 7 } : startRooms[ri(0, startRooms.length - 1)];
  const start = castleBase && stairHalls ? { x: stairHalls[0].cx, y: stairHalls[0].yTop } : bossGarden ? { ...bossGarden.start } : district ? { ...dist0.start } : meadow ? { x: startRoom.cx, y: startRoom.cy } : centerOf(startRoom);   // 淫魔城の上の階：西の大階段の上（部屋はほとんど吹き抜け）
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
  const far = cells.filter((c) => !c.start);
  const pool = far.length ? far : cells;
  const maxD = Math.max(...pool.map((c) => c.d));
  const onStructure = (c) => Boolean(preRelief?.used?.[c.y * w + c.x]) || deco[c.y * w + c.x] === DECO.STEPS || deco[c.y * w + c.x] === DECO.LADDER;   // 2026-12-03：出口は、段・梯子・立体構造の上に置かない
  const candidates0 = pool.filter((c) => c.d >= maxD * 0.85 && !onStructure(c));
  const candidates = candidates0.length ? candidates0 : pool.filter((c) => !onStructure(c)).sort((a, b) => b.d - a.d).slice(0, 8);
  let stairs = bossGarden ? { ...bossGarden.stairs } : dist0?.info?.stairs ? { ...dist0.info.stairs } : candidates[ri(0, candidates.length - 1)];   // 東洋の町の楼閣の庭（2026-12-15）：楼閣の扉の前
  // 淫魔城の下の階（2026-12-05 作り直し）：出口の階段は無い。上の階へは、西と東の大階段を歩いて上る（map.stairs は、西の大階段の下）
  const lowerHalls = castleLevel === 'lower' && stairHalls ? stairHalls : null;
  if (lowerHalls) stairs = { x: lowerHalls[0].cx, y: lowerHalls[0].yBot };
  else {
    tiles[stairs.y * w + stairs.x] = TILE.STAIRS;
    deco[stairs.y * w + stairs.x] = DECO.NONE;
  }

  // 4. 敵の初期位置（開始位置から離れた、部屋の中）。数体ずつの群れで置く
  const spawnPool = cells.filter(
    (c) => !c.start && c.d >= D.enemyMinDistance && !(c.x === stairs.x && c.y === stairs.y)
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

  // 繁華街：街区のしくみの場所と、賭けのイベント（最後の階＝カジノには無い）
  let district1 = null;
  if (dist0) {
    const taken2 = new Set(enemySpawns.map((s) => s.y * w + s.x));
    const G = SC.gambles;
    const gambles = G && terrain !== 'casino' ? pickGambleSpots({ w, tiles, cells, start, stairs, taken: taken2, rnd, ri, G }) : [];
    district1 = { terrain, ...dist0.info, gambles };
  }
  // 大娼館：扉・鏡張りの壁・呼び鈴など
  const brothel = variant ? buildBrothel({ w, h, tiles, deco, rooms, start, stairs, enemySpawns, cells, rnd, ri, V: variant }) : null;
  // 淫魔城の部屋（2026-12-05。dungeon/castleRooms.js）：部屋ごとの種類と印。得意な子・部屋の組み合わせ
  if (brothel) {
    const tk = new Set([...enemySpawns.map((sp) => sp.y * w + sp.x), ...brothel.bells.map((b) => b.y * w + b.x), ...brothel.zones.map((z) => z.y * w + z.x), ...brothel.greeters.map((g) => g.y * w + g.x), ...(brothel.throne ? [brothel.throne.y * w + brothel.throne.x] : [])]);
    brothel.castle = buildCastle({ w, h, tiles, deco, rooms, start, stairs, rnd, wing: variant.id, taken: tk, closed: new Set(prisonCells.filter((c) => !c.open).flatMap((c) => c.inside.map((q) => q.y * w + q.x))) });
    const gals = castleGrid?.galleries ?? castleBase?.grid?.galleries ?? null;
    if (gals) Object.assign(brothel.castle, castleFloorDecor({ w, h, tiles, deco, rooms, galleries: gals, level: castleLevel }));   // 床の飾り：回廊の絨毯・広間の敷物（2026-12-08）
    if (!variant.throne) castleMix({ enemySpawns, castle: brothel.castle, w, rnd, ri, MX: SC.mix ?? {}, weights: enemySpawnWeights, signature: CASTLE_CAST[variant.id]?.combos ?? [], sigN: CASTLE_CAST_CFG.signature });   // 看板の組（data/castleCast.js）
  }
  if (mansion) {
    mansion.torii = mansion.torii.filter((t) => deco[t.y * w + t.x] === DECO.TORII);   // 階段になった鳥居は、なくす
    if (mansion.torii.length === 1) { const t1 = mansion.torii[0]; deco[t1.y * w + t1.x] = DECO.NONE; mansion.torii = []; }   // 1 つだけ残った鳥居は、飛ぶ先が無いので消す
    // 部屋が得意な子（2026-12-01。data/mansionRooms.js の MANSION_FAVORITES）：その部屋の子の一部を入れ替える
    for (const s of enemySpawns) {
      const k = mansion.kindMap[s.y * w + s.x];
      const room = k ? MANSION_ROOMS[k - 1] : null;
      const fav = (MANSION_FAVORITES[room?.id] ?? []).filter((sp) => (enemySpawnWeights[sp] ?? 0) > 0 && !ENEMIES_BY_ID[sp]?.unique && !ENEMIES_BY_ID[sp]?.boss);
      if (fav.length && !s.comboId && !s.role && rnd() < MANSION_FAV_CHANCE) s.species = fav[ri(0, fav.length - 1)];
    }
    mansionMix({ enemySpawns, kindMap: mansion.kindMap, w, rnd, ri, MX: SC.mix ?? {} });
  }
  // 狩り場の起伏（2026-12-02）：高台・窪地・挟み撃ちの通路（屋敷・ボスの階・カジノには足さない）
  // 淫魔城の 2〜6 階：マップごとの高低差（大きな立体構造の種類・名所・地下室・天井の高い広間）
  const RLc = castleMap?.relief && B.relief ? (() => {
    const R0 = B.relief;
    const C0 = castleMap.relief;
    const ST = R0.structures ?? {};
    return { ...R0,
      structures: { ...ST, weights: { ...ST.weights, brothel: C0.weights ?? ST.weights?.brothel }, landmark: { ...ST.landmark, brothel: C0.landmark ?? null }, landmarkChance: { ...(typeof ST.landmarkChance === 'object' ? ST.landmarkChance : {}), brothel: 1 }, min: { ...ST.min, brothel: C0.min ?? ST.min?.brothel }, max: { ...ST.max, brothel: C0.max ?? ST.max?.brothel } },
      basement: { ...R0.basement, brothel: C0.basement ?? R0.basement?.brothel }, tall: { ...R0.tall, brothel: C0.tall ?? R0.tall?.brothel } };
  })() : null;
  const RL0c = RLc ?? B.relief;
  const RL = stairHalls && RL0c ? { ...RL0c, basement: { ...RL0c.basement, brothel: 0 } } : RL0c;   // 淫魔城の 2 枚の階：地下室は無し（下は、もう 1 枚の地図）
  const hoseHere = enemySpawns.some((s) => s.species === 'hoseOnee');   // 地下室の番人（パンストのお姉さん）がいる階は、地下室を掘ってみる
  const relief = RL && mansion && !bossGarden
    ? addRelief({ w, h, tiles, deco, rooms, start, stairs, rnd, ri, R: RL, stageId: 'mansion', terrain: terrain ?? (floor >= D.floorsPerDungeon ? 'throne' : null), baseHeight: mansion.height, onlyBasement: true, forceBasement: hoseHere, stairMeta: preRelief?.stairMeta ?? null })   // 屋敷：地下室だけ（2026-12-02）。立体構造は、置き物より先に（preRelief）
    : RL && !mansion && !bossGarden && terrain !== 'casino' && (RL.stages ?? []).includes(stageId ?? 'dungeon')
    ? addRelief({ w, h, tiles, deco, rooms: brothel ? rooms.filter((r, k) => !r.atrium && !r.openAbove && (brothel.castle?.reserved?.some((q) => q.x === r.x && q.y === r.y) || !brothel.doors?.some((d) => d.room === k))) : rooms,   /* 淫魔城の 2〜6 階：空けておいた大きな部屋 2 つにも（2026-12-05） */ start, stairs, rnd, ri, R: RL, stageId: stageId ?? 'dungeon', terrain: variant?.id ?? terrain, forceBasement: hoseHere }) : null;   // 大娼館の扉のある部屋（個室）には足さない
  if (relief && preRelief) Object.assign(relief, { daises: preRelief.daises, structures: preRelief.structures, hills: preRelief.hills });
  if (brothel?.castle && relief?.height) brothel.castle.marks = brothel.castle.marks.filter((m) => !relief.height[m.y * w + m.x] && deco[m.y * w + m.x] !== DECO.STEPS && deco[m.y * w + m.x] !== DECO.LADDER);   // 淫魔城の印は、高い所・段の上には置かない
  if (brothel?.castle?.theme) castlePropsAfterRelief({ w, h, tiles, deco, castle: brothel.castle, height: relief?.height ?? null, start, stairs, rnd, closed: new Set(prisonCells.filter((c) => !c.open).flatMap((c) => c.inside.map((q) => q.y * w + q.x))) });   // 立体構造の部屋にも置き物（2026-12-05）
  if (brothel?.castle?.rooms.some((r) => r.kind === 'womb') && !brothel.castle.marks.some((m) => m.id === 'core')) {
    // 胎内の芯：高台・くぼみに消されたら、胎内の平らな床のまん中寄りに置きなおす
    const r = brothel.castle.rooms.find((q) => q.kind === 'womb');
    const cx = r.x + r.w / 2; const cy = r.y + r.h / 2;
    let best = null;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const k = y * w + x;
      if (tiles[k] !== TILE.FLOOR || deco[k] || relief?.height?.[k] || (x === start.x && y === start.y)) continue;
      const d = Math.abs(x - cx) + Math.abs(y - cy);
      if (!best || d < best.d) best = { x, y, d };
    }
    if (best) brothel.castle.marks.push({ x: best.x, y: best.y, id: 'core' });
  }   // 屋敷：狙撃の台など（exploration.setupRelief）
  let stairMeta = relief?.stairMeta ?? preRelief?.stairMeta ?? null;
  let castleHeight = null;
  let tallMask = null;
  if (stairHalls) {   // 大階段の段と高さ（下の階：南から北へ 10 段上る／上の階：北から南へ 10 段下りる）。まわりの壁は高く
    castleHeight = relief?.height ?? new Int8Array(w * h);
    stairMeta ??= new Map();
    tallMask = relief?.tallMask ?? new Uint8Array(w * h);
    for (const sh of stairHalls) stairHallHeights({ w, h, tiles, deco, height: castleHeight, meta: stairMeta, tallMask, sh });
  }
  // 落とし穴（上の階）：吹き抜けのまわりの回廊と、廊下に。半分は隠れている
  if (mansion) mansion.decor = mansionFloorDecor({ w, h, tiles, deco, height: relief?.height ?? mansion.height ?? null, mansion });   // 屋敷の廊下の絨毯・戸口・高窓・敷物（2026-12-08。ui/manor3d.js）
  if (variant?.id === 'gate') hedgeGaps({ w, h, tiles, deco, rnd, height: castleHeight ?? relief?.height ?? null, min: 1 });   // 2026-12-18：地下（堀の水門・外の牢）の壁は生け垣にしない   // 城門前：生け垣のすき間から、向こうが少し見える
  // 2026-12-10：ステージ 1（地下迷宮）：薄い壁を、ところどころ「根と蔦の帳」に（DECO.HEDGE。通れない・すき間から奥が少し見える。ui/stage1Craft.js）
  const rootGaps = (stageId ?? 'dungeon') === 'dungeon' && !brothel && !mansion && !district && !meadow && terrain !== 'boss' && !fixedMap;
  if (rootGaps) hedgeGaps({ w, h, tiles, deco, rnd, chance: ROOT_GAP.chance, maxThick: ROOT_GAP.maxThick, height: relief?.height ?? null });
  if (district && FENCE_TERRAINS.has(terrain) && !fixedMap) hedgeGaps({ w, h, tiles, deco, rnd, chance: FENCE_GAP.chance, maxThick: FENCE_GAP.maxThick });   // 金網のフェンス（すき間から向こうが見える）
  // 2026-12-10：ステージ 2 の森：木と木のあいだの薄い所を、ところどころ「蔦の帳」に（通れない・すき間から奥が見える。ui/voidStage2.js）
  if (meadow && !district && terrain === 'forest') hedgeGaps({ w, h, tiles, deco, rnd, chance: VINE_GAP.chance, maxThick: VINE_GAP.maxThick, height: relief?.height ?? null });
  return { castleVariant: variant?.id ?? null, openDeco: brothel ? CASTLE_OPEN_DECO : rootGaps ? ROOT_OPEN_DECO : null, castleLevel, castleAtrium: atrium, castleHalls: stairHalls, tallMask, w, h, tiles, deco, rooms, start, stairs: { x: stairs.x, y: stairs.y }, enemySpawns, theme, specialTiles, stageId: stageId ?? null, dcfg: D, district: district1, mansion, brothel, height: castleHeight ?? relief?.height ?? mansion?.height ?? null, relief, stairMeta: stairMeta?.size ? stairMeta : null,
    terrain, cells: [...prisonCells, ...(relief?.basement?.cells ?? [])],   // 地下室の牢も（2026-12-02）
     goldSpots: prisonCells.filter((c) => c.open).map((c) => c.inside[0]), deadEnds: deadEnds.map((d) => ({ ...d.end, mouth: d.mouth ?? null })), bridges, bossSpot: bossGarden?.bossSpot ?? mansion?.throne ?? brothel?.throne ?? dist0?.info?.bossSpot ?? null, boss: Boolean(bossGarden),
    bossMusic: Boolean(district && SC.lastTerrain && terrain === SC.lastTerrain),   // 2026-12-15：東洋の町の楼閣の庭（ボスの曲。ボスの庭園の決まりごと＝罠なしなどは使わない）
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

// 屋敷のゲストと組み合わせ（2026-12-03。data/mansionRooms.js の MANSION_GUESTS・MANSION_COMBOS。数値は balance.stages.mansion.mix）
//   ゲスト：部屋にいる子の一部が、その部屋に合うほかのステージの子に入れ替わる
//   組み合わせ：その部屋の群れが、組み合わせ技の組になる（群れの相方を入れ替え、足りない人数は足す）。comboId がつくので、階の数合わせでは帰されない
const COMBO_OF = Object.fromEntries(GIRL_COMBOS.map((c) => [c.id, c]));
const mixOk = (sp) => Boolean(ENEMIES_BY_ID[sp] && !ENEMIES_BY_ID[sp].boss && !ENEMIES_BY_ID[sp].npcOnly && !ENEMIES_BY_ID[sp].cloneSpawn);
export function mansionMix({ enemySpawns, kindMap, w, rnd, ri, MX }) {
  const roomOf = (s) => { const k = kindMap[s.y * w + s.x]; return k ? MANSION_ROOMS[k - 1]?.id ?? null : null; };
  const free = (s) => !s.comboId && !s.role;
  for (const s of enemySpawns) {
    const list = (MANSION_GUESTS[roomOf(s)] ?? []).filter(mixOk);
    if (free(s) && list.length && rnd() < (MX.guestChance ?? 0)) { s.species = list[ri(0, list.length - 1)]; s.guest = true; }
  }
  let made = 0;
  const order = enemySpawns.filter(free).sort(() => rnd() - 0.5);
  for (const s of order) {
    if (made >= (MX.comboMax ?? 0)) break;
    if (!free(s)) continue;
    const combos = (MANSION_COMBOS[roomOf(s)] ?? []).map((id) => COMBO_OF[id]).filter((c) => c && c.members.every(mixOk));
    if (!combos.length || rnd() >= (MX.comboChance ?? 0)) continue;
    const c = combos[ri(0, combos.length - 1)];
    const pack = 900 + made;
    const mates = enemySpawns.filter((o) => o !== s && o.pk != null && o.pk === s.pk && free(o));
    c.members.forEach((sp, i) => {
      const t = i === 0 ? s : mates[i - 1] ?? null;
      if (t) Object.assign(t, { species: sp, comboId: c.id, pack });
      else enemySpawns.push({ x: s.x, y: s.y, species: sp, extra: true, comboId: c.id, pack });
    });
    made += 1;
  }
}
