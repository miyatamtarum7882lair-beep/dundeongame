// File: src/dungeon/baseMap.js
// 拠点マップ（夢の入り口）。主人公を歩かせて、置き物を調べる（ぶつかる・E）。
// 2026-12-06：拠点を「野営地」に作り直した。部屋は 2 つ（exploration.startBase(room)）
//   camp（野営地）：森の空き地。夜空の下で、焚き火を囲んでテントを張っている（見た目は草原と同じ描き方。テント・荷車などは ui/camp3d.js）
//     北：森のはずれに、夢へ続く石の門 5 つ（data/stages.js の順）。門の前を、土の小道が横切る
//     まん中：焚き火と、丸太の腰かけ。小道は焚き火を回りこんで、南の帰り道へ
//     西：勇者のテント（姿見・武器の棚・本棚）・北西に、夢の祠（雪辱の祭壇・織り直しの祭壇・回想の水晶）・南西に、鍛錬の柱
//     東：仲間のテント 3 つ（僧侶ちゃん・魔法使いちゃん・武闘家ちゃん）・北東に、デバッグの一角・南東に、荷車と補充の箱
//     南西の立石の輪の中に、魔法陣（面影の間へ）
//   gallery（面影の間）：キャラの立ち姿を並べた石の広間（前の拠点の下半分）。魔法陣で、野営地へ戻る
// 置き物の見た目は ui/basePropsView.js、調べたときの処理は main.js（baseInteract・baseWarp）。
import { TILE, DECO } from './generate.js';
import { DEBUG_ENABLED } from '../core/debugFlag.js';

// 置き物（id → 名前・何をするか）
export const BASE_PROPS = {
  weaponRack: { name: '武器の棚', hint: '持っていく武器を選ぶ' },
  upgradeAltar: { name: '雪辱の祭壇', hint: '雪辱ポイントで、勇者のスキルウェブを開く' },
  supplyBox: { name: '補充の箱', hint: '道具を補充する（決めた数まで。勇者のスキルウェブで増える）' },
  trainPillar: { name: '鍛錬の柱', hint: '雪辱ポイントで、我慢の最大値・部位への抵抗を鍛える' },
  webAltar: { name: '織り直しの祭壇', hint: '雪辱ポイントで、弱さ・敵のウェブを消す／敵のウェブを開いてポイントを得る' },
  mirror: { name: '姿見', hint: 'ステータス' },
  bookshelf: { name: '本棚', hint: '図鑑' },
  memoryCrystal: { name: '回想の水晶', hint: '回想部屋' },
  debugArmory: { name: 'デバッグの装備棚', hint: '装備を自由に付け替える（デバッグ）' },
  musicBox: { name: 'オルゴール', hint: '設定（音量・表示）' },
  debugSign: { name: '立て札', hint: 'デバッグ設定' },
  debuffWipe: { name: '浄化の泉（デバッグ）', hint: '永続デバフをすべて消す（2 回で確定）' },
  exitPath: { name: '帰り道', hint: 'タイトルへ戻る' }
};

// 2026-12-03：ふだんは置かない置き物（僧侶ちゃんがいなくなったら、代わりにレベルもどし薬が戻ってくる）
export const EXTRA_PROPS = {
  levelPotion: { name: 'レベルもどし薬', hint: '吸われた開始レベルを戻す（僧侶ちゃんの代わり）' },
  memento: { name: '空いた場所', hint: '調べる（残していった物・最後のことば）' }   // 2026-12-04：さらわれて戻らなかった子の場所
};

/** 部屋の名前と、魔法陣の行き先の名前 */
export const BASE_ROOMS = {
  camp: { name: '夢の入り口（野営地）' },
  gallery: { name: '面影の間（キャラ設定）' }
};

const COMPANIONS_ORDER = ['priest', 'mage', 'monk'];

// ---------------- 野営地 ----------------
const CW = 25;
const CH = 20;
const GATE_Y = 3;
const GATE_X = [4, 8, 12, 16, 20];
const FIRE = { x: 12, y: 10 };
// テント（足もとの四角。入口は南）。owner：仲間のテントは、その子
const TENTS = [
  { x: 3, y: 8, w: 3, h: 2, variant: 'hero' },
  { x: 15, y: 8, w: 2, h: 2, variant: 'priest' },
  { x: 18, y: 8, w: 2, h: 2, variant: 'mage' },
  { x: 21, y: 8, w: 2, h: 2, variant: 'monk' }
];
// 仲間のテントの入口の前（さらわれて戻らなかった子の「空いた場所」もここ）
const TENT_DOOR = { priest: { x: 15, y: 10 }, mage: { x: 18, y: 10 }, monk: { x: 21, y: 10 } };
/**
 * 仲間の立つ場所の候補（2026-12-06：入るたびに、ここからランダムに選ぶ）。dir：向き
 *   焚き火のそば（火のほうを向く）・自分のテントの前・祠のそば・鍛錬の柱のそば・荷車のそば・門の前
 */
export const CAMP_BUDDY_SPOTS = [
  { x: 10, y: 9, dir: [1, 1], tag: 'fire' }, { x: 14, y: 9, dir: [-1, 1], tag: 'fire' },
  { x: 10, y: 11, dir: [1, -1], tag: 'fire' }, { x: 14, y: 11, dir: [-1, -1], tag: 'fire' },
  { x: 16, y: 10, dir: [0, 1], tag: 'tent', owner: 'priest' }, { x: 19, y: 10, dir: [0, 1], tag: 'tent', owner: 'mage' }, { x: 22, y: 10, dir: [0, 1], tag: 'tent', owner: 'monk' },
  { x: 7, y: 7, dir: [-1, 0], tag: 'shrine' },
  { x: 4, y: 15, dir: [-1, 0], tag: 'train' },
  { x: 16, y: 14, dir: [1, 0], tag: 'wagon' },
  { x: 10, y: 5, dir: [0, -1], tag: 'gate' }, { x: 14, y: 5, dir: [0, -1], tag: 'gate' }
];
const CAMP_START = { x: 12, y: 12 };
const CAMP_CIRCLE = { x: 7, y: 16 };

function campMap(rnd) {
  const W = CW;
  const H = CH;
  const tiles = new Uint8Array(W * H);
  const deco = new Uint8Array(W * H);
  const at = (x, y) => y * W + x;
  const inner = (x, y) => x >= 1 && y >= GATE_Y && x < W - 1 && y < H - 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inner(x, y)) tiles[at(x, y)] = TILE.FLOOR;
  // 空き地のふち：角は木が張り出している（四角い広場にしない）
  for (const [x, y] of [[1, 3], [2, 3], [23, 3], [22, 3], [1, 4], [23, 4], [1, 18], [2, 18], [23, 18], [22, 18], [23, 17], [1, 17], [3, 18], [21, 18]]) tiles[at(x, y)] = TILE.WALL;
  // 土の小道：門の前を横切る道・焚き火へ下りる道・焚き火のまわりの踏み固めた地面・南の帰り道・テントの前の道
  const path = (x, y) => { if (inner(x, y) && tiles[at(x, y)] === TILE.FLOOR) deco[at(x, y)] = DECO.PATH; };
  for (let x = 3; x <= 21; x++) path(x, GATE_Y + 1);
  for (const gx of GATE_X) path(gx, GATE_Y + 1);
  for (let y = GATE_Y + 1; y <= 18; y++) path(12, y);
  for (let y = 8; y <= 12; y++) for (let x = 10; x <= 14; x++) if (Math.abs(x - FIRE.x) + Math.abs(y - FIRE.y) <= 3) path(x, y);
  for (let x = 4; x <= 22; x++) path(x, 10);   // テントの入口をつなぐ道
  for (let y = 10; y <= 16; y++) path(7, y);   // 魔法陣への道
  for (let x = 7; x <= 12; x++) path(x, 16);
  for (let x = 12; x <= 17; x++) path(x, 13);  // 荷車への道
  // 草むら・花（すみ）
  const grass = (x, y) => { if (inner(x, y) && tiles[at(x, y)] === TILE.FLOOR && !deco[at(x, y)]) deco[at(x, y)] = DECO.GRASS; };
  const flower = (x, y) => { if (inner(x, y) && tiles[at(x, y)] === TILE.FLOOR && !deco[at(x, y)]) deco[at(x, y)] = DECO.FLOWER; };
  for (const [x, y] of [[2, 17], [3, 17], [1, 16], [22, 17], [21, 17], [23, 16], [1, 12], [1, 13], [23, 12], [23, 13]]) grass(x, y);
  for (const [x, y] of [[5, 17], [6, 17], [8, 17], [9, 17], [5, 15], [9, 15], [10, 17], [14, 17], [15, 17]]) flower(x, y);

  // 立体の飾り（テント・荷車・焚き火・丸太・立石・街灯・樽と木箱）：足もとは通れない
  const structures = [];
  const solid = (s) => {
    structures.push(s);
    for (let y = s.y; y < s.y + (s.h ?? 1); y++) for (let x = s.x; x < s.x + (s.w ?? 1); x++) { tiles[at(x, y)] = TILE.WALL; deco[at(x, y)] = DECO.CAMP; }
  };
  for (const t of TENTS) solid({ kind: 'tent', ...t });
  solid({ kind: 'campfire', x: FIRE.x, y: FIRE.y, w: 1, h: 1 });
  solid({ kind: 'log', x: 10, y: 10, w: 1, h: 1 });
  solid({ kind: 'log', x: 14, y: 10, w: 1, h: 1 });
  solid({ kind: 'wagon', x: 17, y: 14, w: 3, h: 2 });
  solid({ kind: 'crates', x: 21, y: 14, w: 1, h: 1 });
  solid({ kind: 'barrel', x: 16, y: 15, w: 1, h: 1 });
  solid({ kind: 'lamp', x: 11, y: 7, w: 1, h: 1 });
  solid({ kind: 'lamp', x: 13, y: 7, w: 1, h: 1 });
  solid({ kind: 'lamp', x: 13, y: 17, w: 1, h: 1 });
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) solid({ kind: 'stone', x: CAMP_CIRCLE.x + dx, y: CAMP_CIRCLE.y + dy, w: 1, h: 1 });
  solid({ kind: 'dummy', x: 5, y: 14, w: 1, h: 1 });   // 稽古の木人（鍛錬の柱のとなり）

  const props = [];
  GATE_X.forEach((x, i) => props.push({ x, y: GATE_Y, kind: 'door', i, camp: true }));
  const place = (kind, x, y) => props.push({ x, y, kind, camp: true });
  // 勇者のテントのまわり
  place('mirror', 2, 9);
  place('weaponRack', 6, 8);
  place('bookshelf', 6, 9);
  // 夢の祠（北西）
  place('upgradeAltar', 3, 6);
  place('webAltar', 5, 6);
  place('memoryCrystal', 8, 6);
  // 焚き火のそばの切り株の上
  place('musicBox', 14, 12);
  // 鍛錬（南西）
  place('trainPillar', 3, 14);
  // 荷車のとなり（南東）
  place('supplyBox', 20, 15);
  // デバッグの一角（北東）。配った exe には置かない（2026-12-09。core/debugFlag.js）
  if (DEBUG_ENABLED) {
    place('debugSign', 17, 6);
    place('debugArmory', 19, 6);
    place('debuffWipe', 22, 6);
  }
  // 南の帰り道
  place('exitPath', 12, 18);

  // 仲間：さらわれて戻らなかった子は、そのテントの前に「空いた場所」（exploration が決める）。いる子は、候補からランダム
  const taken = new Set([...props.map((p) => `${p.x},${p.y}`), `${CAMP_START.x},${CAMP_START.y}`]);
  const spots = CAMP_BUDDY_SPOTS.filter((s) => !taken.has(`${s.x},${s.y}`) && tiles[at(s.x, s.y)] !== TILE.WALL);
  const buddySpots = pickBuddySpots(spots, rnd);
  for (const id of COMPANIONS_ORDER) props.push({ ...buddySpots[id], kind: 'companion', id, tent: TENT_DOOR[id] });

  return {
    w: W, h: H, tiles, deco, rooms: [{ x: 1, y: GATE_Y, w: W - 2, h: H - GATE_Y - 1 }], start: { ...CAMP_START }, stairs: { x: -1, y: -1 },
    enemySpawns: [], specialTiles: [], props, statues: [], stageId: null, base: true, look: 'camp', room: 'camp',
    camp: { structures, circles: [{ ...CAMP_CIRCLE, to: 'gallery' }], fire: { ...FIRE } }
  };
}

/** 仲間の立つ場所：3 人とも、ちがう場所。自分のテントの前は、その子だけ。焚き火のそばには、多くて 2 人 */
function pickBuddySpots(spots, rnd) {
  const out = {};
  const used = new Set();
  let fire = 0;
  for (const id of COMPANIONS_ORDER) {
    const ok = spots.filter((s) => !used.has(s) && (!s.owner || s.owner === id) && !(s.tag === 'fire' && fire >= 2));
    const s = ok[Math.floor(rnd() * ok.length)] ?? spots.find((x) => !used.has(x));
    used.add(s);
    if (s.tag === 'fire') fire += 1;
    out[id] = { x: s.x, y: s.y, dir: s.dir, spot: s.tag };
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
  return {
    w: W, h: H, tiles, rooms: [{ x: 1, y: TOP, w: W - 2, h: H - TOP - 1 }], start: { x: circle.x + 1, y: circle.y }, stairs: { x: -1, y: -1 },
    enemySpawns: [], specialTiles: [], props: [], statues, stageId: null, base: true, room: 'gallery',
    camp: { structures: [], circles: [circle] }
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
