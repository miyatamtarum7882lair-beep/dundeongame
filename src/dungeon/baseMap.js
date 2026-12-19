// File: src/dungeon/baseMap.js
// 拠点マップ（夢の入り口）。主人公を歩かせて、置き物を調べる（ぶつかる・E）。
// 2026-12-06：拠点を「野営地」に作り直した。部屋は 2 つ（exploration.startBase(room)）
// 2026-12-11 拠点の改修（docs/base-camp.md）：用事ごとに 4 つの一角へまとめ直した。置き物の見た目は、テントと同じ立体（ui/baseFixtures3d.js）
//   camp（野営地）：森の空き地。夜空の下で、焚き火を囲んでテントを張っている（見た目は草原と同じ描き方）
//     北「出立の広場」：夢の門 5 つ。その手前に、出かける前の支度（姿見・武器の棚・旅の掲示板・補充の箱）。門の前の小道は、5 つとも広く空ける
//     西「雪辱の祠」：雪辱ポイントを使う 3 つ（雪辱の祭壇・織り直しの祭壇・鍛錬の柱）を、ひとつの祠の前に並べる
//     まん中「焚き火」：はじめの場所。丸太の腰かけ。道しるべ
//     東「仲間のテント」：僧侶ちゃん・魔法使いちゃん・武闘家ちゃん。テントの入口の横に、その子の持ち場（祈りの台・書見台・稽古の杭）
//       いなくなった子：持ち場は色が抜けて「空いた場所」に。入口の前に、代わりに来たエロ味方の家具（お茶の席・鏡台・施術台）
//     南西：勇者のテント（オルゴール）と、面影の間への魔法陣。南：帰り道
//     浸食（data/lewdAllies.js の INVASION）が進むと、南東に天蓋の休憩所（2〜）・帰り道にハートのアーチ（3〜）・勇者のテントまで桃色に（4）
//   gallery（面影の間）：キャラの立ち姿を並べた石の広間。回想の水晶・図鑑の書架も、ここ（夢で出会った子の記録は、ひとつの部屋に）
// 調べたときの処理は main.js（baseInteract・baseWarp）。
import { TILE, DECO } from './generate.js';
import { DEBUG_ENABLED } from '../core/debugFlag.js';

// 置き物（id → 名前・何をするか・どの部屋）
export const BASE_PROPS = {
  weaponRack: { name: '武器の棚', hint: '持っていく武器を選ぶ', room: 'camp' },
  upgradeAltar: { name: '雪辱の祭壇', hint: '雪辱ポイントで、勇者のスキルウェブを開く', room: 'camp' },
  supplyBox: { name: '補充の箱', hint: '道具を補充する（決めた数まで。勇者のスキルウェブで増える）', room: 'camp' },
  trainPillar: { name: '鍛錬の柱', hint: '1 周に 1 回、耐性・攻撃力・会心・我慢の最大値などをひとつ鍛える（武闘家ちゃんがいなくなると現れる）', room: 'camp' },
  webAltar: { name: '織り直しの祭壇', hint: '雪辱ポイントで、弱さ・敵のウェブを消す／敵のウェブを開いてポイントを得る', room: 'camp' },
  mirror: { name: '姿見', hint: 'ステータス', room: 'camp' },
  board: { name: '旅の掲示板', hint: '次の冒険の前に：できること・仲間・浸食のまとめ', room: 'camp' },
  bookshelf: { name: '図鑑の書架', hint: '図鑑', room: 'gallery' },
  memoryCrystal: { name: '回想の水晶', hint: '回想部屋', room: 'gallery' },
  techBasin: { name: '技の水盤', hint: '技の回想（金的・もみほぐし・おたま肥大魔法・注射を見る。状態異常の管理も）', room: 'gallery' },
  debugArmory: { name: 'デバッグの装備棚', hint: '装備を自由に付け替える（デバッグ）', room: 'camp' },
  musicBox: { name: 'オルゴール', hint: '設定（音量・表示）', room: 'camp' },
  debugSign: { name: '立て札', hint: 'デバッグ設定', room: 'camp' },
  debuffWipe: { name: '浄化の泉（デバッグ）', hint: '永続デバフをすべて消す（2 回で確定）', room: 'camp' },
  exitPath: { name: '帰り道', hint: 'タイトルへ戻る', room: 'camp' }
};

// 2026-12-03：ふだんは置かない置き物（僧侶ちゃんがいなくなったら、代わりにレベルもどし薬が戻ってくる）
export const EXTRA_PROPS = {
  levelPotion: { name: 'レベルもどし薬', hint: '吸われた開始レベルを戻す（僧侶ちゃんの代わり）' },
  memento: { name: '空いた場所', hint: '調べる（残していった物・最後のことば）' },   // 2026-12-04：さらわれて戻らなかった子の場所
  allyNook: { name: 'エロ味方の席', hint: '話す（連れていく・一枚絵・ウェブ・浸食）' }   // 2026-12-11：代わりに来たエロ味方の家具（名前は data/lewdAllies.js の nook）
};

/** 部屋の名前と、魔法陣の行き先の名前 */
export const BASE_ROOMS = {
  camp: { name: '夢の入り口（野営地）' },
  gallery: { name: '面影の間（キャラ設定・回想・図鑑）' }
};

const COMPANIONS_ORDER = ['priest', 'mage', 'monk'];

// ---------------- 野営地 ----------------
const CW = 25;
const CH = 20;
const GATE_Y = 3;
const GATE_X = [3, 6, 9, 12, 15, 18, 21];   // 2026-12-19：7 つ目（エクストラステージ 2・サキュバス学園）を足して、3 マスおきに並べ直した（2026-12-15：6 つ目は東洋の町）
const FIRE = { x: 12, y: 11 };
// テント（足もとの四角。入口は南）
const TENTS = [
  { x: 3, y: 13, w: 3, h: 2, variant: 'hero' },
  { x: 15, y: 8, w: 2, h: 2, variant: 'priest' },
  { x: 18, y: 8, w: 2, h: 2, variant: 'mage' },
  { x: 21, y: 8, w: 2, h: 2, variant: 'monk' }
];
/** 仲間のテントの入口の前（いる子の立つ場所の候補。いなくなった子は、ここにエロ味方の家具） */
export const TENT_DOOR = { priest: { x: 15, y: 10 }, mage: { x: 18, y: 10 }, monk: { x: 21, y: 10 } };
/** 仲間の持ち場（入口の東どなり）。いなくなった子は、ここが「空いた場所」 */
export const STATION = { priest: { x: 16, y: 10 }, mage: { x: 19, y: 10 }, monk: { x: 22, y: 10 } };
/** レベルもどし薬（僧侶ちゃんがいなくなったとき。僧侶ちゃんのテントと魔法使いちゃんのテントのあいだ） */
export const POTION_SPOT = { x: 17, y: 10 };
/** 浸食の休憩所（南東。浸食 2〜） */
export const CANOPY = { x: 17, y: 14, w: 3, h: 2 };
/**
 * 仲間の立つ場所の候補（入るたびに、ここからランダムに選ぶ）。dir：向き
 *   焚き火のそば（火のほうを向く）・自分のテントの前・祠のそば・出立の広場・勇者のテントのそば・南東の花畑
 */
export const CAMP_BUDDY_SPOTS = [
  { x: 11, y: 10, dir: [1, 1], tag: 'fire' }, { x: 13, y: 10, dir: [-1, 1], tag: 'fire' },
  { x: 11, y: 12, dir: [1, -1], tag: 'fire' }, { x: 13, y: 12, dir: [-1, -1], tag: 'fire' },
  { x: 15, y: 10, dir: [0, 1], tag: 'tent', owner: 'priest' }, { x: 18, y: 10, dir: [0, 1], tag: 'tent', owner: 'mage' }, { x: 21, y: 10, dir: [0, 1], tag: 'tent', owner: 'monk' },
  { x: 8, y: 10, dir: [-1, 0], tag: 'shrine' },
  { x: 10, y: 7, dir: [0, -1], tag: 'gate' }, { x: 14, y: 7, dir: [0, -1], tag: 'gate' },
  { x: 16, y: 7, dir: [1, -1], tag: 'plaza' },
  { x: 7, y: 15, dir: [-1, -1], tag: 'heroTent' },
  { x: 16, y: 13, dir: [1, 0], tag: 'garden' }
];
const CAMP_START = { x: 12, y: 13 };
const CAMP_CIRCLE = { x: 8, y: 17 };

function campMap(rnd) {
  const W = CW;
  const H = CH;
  const tiles = new Uint8Array(W * H);
  const deco = new Uint8Array(W * H);
  const at = (x, y) => y * W + x;
  const inner = (x, y) => x >= 1 && y >= GATE_Y && x < W - 1 && y < H - 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inner(x, y)) tiles[at(x, y)] = TILE.FLOOR;
  // 空き地のふち：角は木が張り出している（四角い広場にしない）
  for (const [x, y] of [[1, 3], [23, 3], [1, 4], [23, 4], [1, 18], [2, 18], [23, 18], [22, 18], [23, 17], [1, 17], [3, 18], [21, 18]]) tiles[at(x, y)] = TILE.WALL;
  // 土の小道：門の前を横切る道・焚き火から四方へ・祠の前・テントの前・勇者のテントと魔法陣・南の帰り道
  const path = (x, y) => { if (inner(x, y) && tiles[at(x, y)] === TILE.FLOOR) deco[at(x, y)] = DECO.PATH; };
  for (let x = 2; x <= 22; x++) path(x, GATE_Y + 1);
  for (let x = 6; x <= 18; x++) path(x, 7);                // 出立の広場（支度の置き物の前）
  for (let y = GATE_Y + 1; y <= 18; y++) path(12, y);      // まん中の道（門 → 焚き火 → 帰り道）
  for (let y = 9; y <= 13; y++) for (let x = 10; x <= 14; x++) if (Math.abs(x - FIRE.x) + Math.abs(y - FIRE.y) <= 3) path(x, y);
  for (let x = 2; x <= 11; x++) path(x, 10);               // 祠の前
  for (let x = 13; x <= 22; x++) path(x, 11);              // テントの前
  for (let x = 3; x <= 12; x++) path(x, 15);               // 勇者のテントの前 → 魔法陣
  for (let y = 15; y <= 16; y++) path(8, y);
  // 草むら・花（すみ。南東は花畑）
  const grass = (x, y) => { if (inner(x, y) && tiles[at(x, y)] === TILE.FLOOR && !deco[at(x, y)]) deco[at(x, y)] = DECO.GRASS; };
  const flower = (x, y) => { if (inner(x, y) && tiles[at(x, y)] === TILE.FLOOR && !deco[at(x, y)]) deco[at(x, y)] = DECO.FLOWER; };
  for (const [x, y] of [[2, 17], [3, 17], [1, 16], [22, 17], [23, 16], [1, 12], [1, 13], [23, 12], [23, 13], [2, 5], [22, 5]]) grass(x, y);
  for (const [x, y] of [[5, 17], [6, 17], [10, 17], [14, 17], [15, 17], [16, 16], [20, 15], [21, 14], [20, 13], [17, 16], [18, 16], [19, 13], [2, 7], [3, 7]]) flower(x, y);

  // 立体の飾り（テント・荷車・焚き火・丸太・祠・持ち場・街灯・樽と木箱・道しるべ）：足もとは通れない
  const structures = [];
  const solid = (st) => {
    structures.push(st);
    for (let y = st.y; y < st.y + (st.h ?? 1); y++) for (let x = st.x; x < st.x + (st.w ?? 1); x++) { tiles[at(x, y)] = TILE.WALL; deco[at(x, y)] = DECO.CAMP; }
  };
  for (const t of TENTS) solid({ kind: 'tent', ...t });
  solid({ kind: 'campfire', x: FIRE.x, y: FIRE.y, w: 1, h: 1 });
  solid({ kind: 'log', x: 10, y: 11, w: 1, h: 1 });
  solid({ kind: 'log', x: 14, y: 11, w: 1, h: 1 });
  // 荷車・木箱・樽は南東（2026-12-11：門の前に置くと、ステージ 5 の門へ回りこみにくかった）
  solid({ kind: 'wagon', x: 21, y: 13, w: 3, h: 2 });
  solid({ kind: 'crates', x: 21, y: 15, w: 1, h: 1 });
  solid({ kind: 'barrel', x: 22, y: 15, w: 1, h: 1 });
  solid({ kind: 'lamp', x: 11, y: 6, w: 1, h: 1 });
  solid({ kind: 'lamp', x: 13, y: 6, w: 1, h: 1 });
  solid({ kind: 'lamp', x: 13, y: 17, w: 1, h: 1 });
  solid({ kind: 'shrine', x: 2, y: 8, w: 6, h: 1 });        // 雪辱の祠（石の鳥居と、灯籠と、桃色の飾り布）
  solid({ kind: 'dummy', x: 8, y: 8, w: 1, h: 1 });         // 稽古の木人（鍛錬の柱のとなり）
  solid({ kind: 'signpost', x: 14, y: 13, w: 1, h: 1 });    // 道しるべ（はじめの場所のとなり）
  for (const id of COMPANIONS_ORDER) solid({ kind: 'station', id, ...STATION[id], w: 1, h: 1 });   // 仲間の持ち場（いなくなった子は exploration が外す）
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) solid({ kind: 'stone', x: CAMP_CIRCLE.x + dx, y: CAMP_CIRCLE.y + dy, w: 1, h: 1 });

  const props = [];
  GATE_X.forEach((x, i) => props.push({ x, y: GATE_Y, kind: 'door', i, camp: true }));
  const place = (kind, x, y) => props.push({ x, y, kind, camp: true });
  // 出立の広場（北）：出かける前の支度
  place('mirror', 7, 6);
  place('weaponRack', 9, 6);
  place('board', 15, 6);
  place('supplyBox', 17, 6);
  // 雪辱の祠（西）
  place('upgradeAltar', 3, 9);
  place('webAltar', 5, 9);
  place('trainPillar', 7, 9);
  // 勇者のテントの脇
  place('musicBox', 6, 14);
  // デバッグの一角（南東のすみ）。配った exe には置かない（2026-12-09。core/debugFlag.js）
  if (DEBUG_ENABLED) {
    place('debugSign', 17, 17);
    place('debugArmory', 19, 17);
    place('debuffWipe', 21, 16);
  }
  // 南の帰り道
  place('exitPath', 12, 18);

  // 仲間：さらわれて戻らなかった子は、その持ち場に「空いた場所」（exploration が決める）。いる子は、候補からランダム
  const taken = new Set([...props.map((p) => `${p.x},${p.y}`), `${CAMP_START.x},${CAMP_START.y}`]);
  const spots = CAMP_BUDDY_SPOTS.filter((sp) => !taken.has(`${sp.x},${sp.y}`) && tiles[at(sp.x, sp.y)] !== TILE.WALL);
  const buddySpots = pickBuddySpots(spots, rnd);
  for (const id of COMPANIONS_ORDER) props.push({ ...buddySpots[id], kind: 'companion', id, tent: TENT_DOOR[id], station: STATION[id] });

  return {
    w: W, h: H, tiles, deco, rooms: [{ x: 1, y: GATE_Y, w: W - 2, h: H - GATE_Y - 1 }], start: { ...CAMP_START }, stairs: { x: -1, y: -1 },
    enemySpawns: [], specialTiles: [], props, statues: [], stageId: null, base: true, look: 'camp', room: 'camp',
    camp: { structures, circles: [{ ...CAMP_CIRCLE, to: 'gallery' }], fire: { ...FIRE }, fixtures: [] }
  };
}

/** 立体で描く置き物（ui/baseFixtures3d.js。exploration が prop.fx3d を付けて、map.camp.fixtures に積む） */
export const FIXTURE_PROPS = new Set(['door', 'weaponRack', 'supplyBox', 'mirror', 'board', 'upgradeAltar', 'webAltar', 'trainPillar', 'musicBox', 'exitPath',
  'levelPotion', 'memoryCrystal', 'techBasin', 'bookshelf', 'memento', 'allyNook', 'debugSign', 'debugArmory', 'debuffWipe']);
/** ハートのアーチ（浸食 3〜。帰り道の上）：柱のマス */
export const HEART_ARCH = { x: 11, y: 16, w: 3, h: 1 };

/**
 * 野営地を、いまの状態に合わせて整える（2026-12-11。FloorMap を作る前に。exploration.startBase）
 *   lost：いなくなった仲間（持ち場の飾りを外して、床に戻す。そこが「空いた場所」）・kegare：いる子の穢れ（持ち場の印）
 *   inv：拠点の浸食の段（2〜：南東に天蓋の休憩所・3〜：帰り道にハートのアーチ）
 */
export function furnishCamp(gen, { lost = [], kegare = {}, inv = 0 } = {}) {
  const C = gen.camp;
  if (!C || gen.room !== 'camp') return gen;
  const at = (x, y) => y * gen.w + x;
  const open = (x, y) => { gen.tiles[at(x, y)] = TILE.FLOOR; gen.deco[at(x, y)] = DECO.PATH; };
  const solid = (x, y) => { gen.tiles[at(x, y)] = TILE.WALL; gen.deco[at(x, y)] = DECO.CAMP; };
  C.structures = C.structures.filter((st) => {
    if (st.kind !== 'station') return true;
    if (lost.includes(st.id)) { open(st.x, st.y); return false; }
    st.kegare = kegare[st.id] ?? 0;
    return true;
  });
  if (inv >= 2) {
    C.structures.push({ kind: 'canopy', ...CANOPY });
    for (let y = CANOPY.y; y < CANOPY.y + CANOPY.h; y++) for (let x = CANOPY.x; x < CANOPY.x + CANOPY.w; x++) solid(x, y);
  }
  if (inv >= 3) {
    C.structures.push({ kind: 'heartArch', ...HEART_ARCH });
    solid(HEART_ARCH.x, HEART_ARCH.y);
    solid(HEART_ARCH.x + HEART_ARCH.w - 1, HEART_ARCH.y);
  }
  return gen;
}

/** 仲間の立つ場所：3 人とも、ちがう場所。自分のテントの前は、その子だけ。焚き火のそばには、多くて 2 人 */
function pickBuddySpots(spots, rnd) {
  const out = {};
  const used = new Set();
  let fire = 0;
  for (const id of COMPANIONS_ORDER) {
    const ok = spots.filter((sp) => !used.has(sp) && (!sp.owner || sp.owner === id) && !(sp.tag === 'fire' && fire >= 2));
    const sp = ok[Math.floor(rnd() * ok.length)] ?? spots.find((x) => !used.has(x));
    used.add(sp);
    if (sp.tag === 'fire') fire += 1;
    out[id] = { x: sp.x, y: sp.y, dir: sp.dir, spot: sp.tag };
  }
  return out;
}

// ---------------- 面影の間（キャラの立ち姿） ----------------
const GROUP = 5;            // 立ち姿の 1 まとまりの人数
const GROUPS_PER_ROW = 3;   // 横に 3 まとまり
const GROUP_GAP = 1;        // まとまりのあいだ（縦の通路）
const TOP = 3;              // いちばん上の床の行（上に壁を厚めに取る）
const ROW_GAP = 2;          // 立ち姿の行の間隔（あいだの 1 行が通路）
const GW = GROUPS_PER_ROW * GROUP + (GROUPS_PER_ROW - 1) * GROUP_GAP + 2;   // 幅（左右の壁を含む）= 19

function galleryMap(statueIds) {
  const groups = Math.max(1, Math.ceil(statueIds.length / GROUP));
  const rows = Math.ceil(groups / GROUPS_PER_ROW);
  const statueTop = TOP + 3;                      // 立ち姿の 1 行目
  const H = statueTop + (rows - 1) * ROW_GAP + 3; // いちばん下も通路 ＋ 壁
  const W = GW;
  const tiles = new Uint8Array(W * H);
  for (let y = TOP; y < H - 1; y++) for (let x = 1; x < W - 1; x++) tiles[y * W + x] = TILE.FLOOR;
  // 立ち姿：5 人ずつ並んで、まとまりのあいだは縦の通路。前に立って、上を向いて調べる
  const statues = statueIds.map((id, i) => {
    const g = Math.floor(i / GROUP);
    const col = g % GROUPS_PER_ROW;
    return { id, x: 1 + col * (GROUP + GROUP_GAP) + (i % GROUP), y: statueTop + Math.floor(g / GROUPS_PER_ROW) * ROW_GAP };
  });
  const circle = { x: Math.floor(W / 2), y: TOP, to: 'camp' };
  // 2026-12-11：回想の水晶と図鑑の書架も、ここ（魔法陣の左右。着いてすぐ目に入る）。奥の壁ぞいに、燭台
  const props = [
    { x: circle.x - 3, y: TOP, kind: 'bookshelf' },
    { x: circle.x + 3, y: TOP + 1, kind: 'memoryCrystal' },   // 水晶は、広間の中に（台座のまわりを歩ける）
    { x: circle.x - 4, y: TOP + 1, kind: 'techBasin' }   // 2026-12-18：技の水盤（技の回想）。書架の左ななめ前（書架の前のマスは空けておく）
  ];
  const structures = [];
  for (const x of [2, W - 3]) { structures.push({ kind: 'candelabra', x, y: TOP, w: 1, h: 1 }); tiles[TOP * W + x] = TILE.WALL; }
  return {
    w: W, h: H, tiles, rooms: [{ x: 1, y: TOP, w: W - 2, h: H - TOP - 1 }], start: { x: circle.x + 1, y: circle.y }, stairs: { x: -1, y: -1 },
    enemySpawns: [], specialTiles: [], props, statues, stageId: null, base: true, room: 'gallery',
    camp: { structures, circles: [circle], fixtures: [] }
  };
}

/**
 * 拠点マップを作る。
 * @param {string[]} statueIds 立ち姿を並べるキャラ（敵の ID。面影の間）
 * @param {{ id: string }[]} stages ステージ（門の順）
 * @param {'camp'|'gallery'} room 部屋
 * @param {() => number} rnd 乱数（仲間の立つ場所）
 */
export function generateBaseMap(statueIds, stages, room = 'camp', rnd = Math.random) {
  if (room === 'gallery') return galleryMap(statueIds);
  const gen = campMap(rnd);
  for (const p of gen.props) if (p.kind === 'door') p.stageId = stages[p.i]?.id;
  gen.props = gen.props.filter((p) => p.kind !== 'door' || p.stageId);
  return gen;
}

/** 魔法陣の行き先に着いたときの場所（魔法陣のとなり） */
export function arrivalSpot(gen) {
  const c = gen.camp?.circles?.[0];
  if (!c) return gen.start;
  if (gen.room === 'gallery') return { x: c.x + 1, y: c.y };   // 面影の間：魔法陣の東（名前が、主人公の頭に重ならない）
  return { x: c.x + 1, y: c.y };   // 野営地：魔法陣の東（小道の上）
}
