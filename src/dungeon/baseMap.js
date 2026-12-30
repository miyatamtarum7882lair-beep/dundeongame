// File: src/dungeon/baseMap.js
// 拠点マップ（夢の入り口）。主人公を歩かせて、置き物を調べる（ぶつかる・E）。部屋は 2 つ（exploration.startBase(room)）
//   camp（星空の浮島。2026-12-28：前は、森の空き地の野営地だった）：雲の海に浮かぶ、白い石の庭園。形は下の ISLE の図（1 文字が 1 マス）
//     描くのは ui/isle/（空と雲海・島の縁と崖・床・置き物）と ui/view/isleView.js。置き物は ui/baseFixtures3d.js。考え方は docs/base-camp.md
//     帰ってきて、整えて、すぐまた出る（2026-12-19 から変わらない）。着く場所のまわりに、用事が 1 列に並ぶ
//     北の島「門のテラス」：北の縁に、夢の門が 8 つ（通常ステージ 7 つ。まん中のとなりに、大きな淫魔城の門）。その手前に「整えの列」（着く場所は、道のまん中）：
//       西に雪辱（鍛錬の柱・織り直しの祭壇・雪辱の祭壇・レベルもどし薬。うしろに祠）。レベルもどし薬は、いつも雪辱の祭壇のとなり
//       東に支度（補充の箱・武器の棚・姿見・旅の掲示板。うしろに、星をうつす水鏡）
//       まん中の 1 歩先に「もう一度の門」（さっき行ったステージへ。行ったことがあれば）
//     まん中の島「星の火」：落ちてきた星が燃える火皿と、白い長椅子
//     東の島「仲間の東屋」：僧侶ちゃん・魔法使いちゃん・武闘家ちゃん。入口の横に、その子の持ち場（祈りの台・書見台・稽古の杭）
//       いなくなった子：持ち場は色が抜けて「空いた場所」に。入口の前に、代わりに来たエロ味方の家具（お茶の席・鏡台・施術台）
//     西の島：勇者の東屋（オルゴール）。南西の小島：面影の間への魔法陣。南東：星の花の庭と、もやってある星の小舟。南：帰り道の桟橋
//     仲間・エロ味方は、入るたびに、いくつかの種類の場所（CAMP_BUDDY_SPOTS）からランダム
//     浸食（data/lewdAllies.js の INVASION）が進むと、空と雲海が桃色に染まる・庭に天蓋の休憩所（2〜）・桟橋にハートのアーチ（3〜）・勇者の東屋まで桃色に（4）
//   gallery（面影の間）：キャラの立ち姿を並べた石の広間。回想の水晶・図鑑の書架も、ここ（夢で出会った子の記録は、ひとつの部屋に）
// 調べたときの処理は ui/baseActions.js（interact・warpRoom）。
import { DEBUG_ENABLED } from '../core/debugFlag.js';
import { TILE, DECO } from './tiles.js';

// 置き物（id → 名前・何をするか・どの部屋）
export const BASE_PROPS = {
  weaponRack: { name: '武器の棚', hint: '持っていく武器を選ぶ', room: 'camp' },
  upgradeAltar: { name: '勇者のウェブ', hint: '雪辱ポイントで、勇者を強くする', room: 'camp' },
  supplyBox: { name: '補充の箱', hint: '道具を補充する（決めた数まで。勇者のウェブで増える）', room: 'camp' },
  trainPillar: { name: '鍛錬の柱', hint: '1 周に 1 回、耐性・攻撃力・会心・我慢の最大値などをひとつ鍛える（武闘家ちゃんがいなくなると現れる）', room: 'camp' },
  webAltar: { name: '織り直しの祭壇', hint: '雪辱ポイントで、弱さや女の子のウェブを消す', room: 'camp' },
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

// BASE_PROPS に無い置き物。レベルもどし薬は、2026-12-19 から、いつも雪辱の祭壇のとなり（前は、僧侶ちゃんがいなくなったときだけ）
export const EXTRA_PROPS = {
  levelPotion: { name: 'レベルもどし薬', hint: '吸われたレベルを戻す（無料・何度でも。僧侶ちゃんに頼んでも同じ）' },
  memento: { name: '空いた場所', hint: '調べる（残していった物・最後のことば）' },   // 2026-12-04：さらわれて戻らなかった子の場所
  allyNook: { name: 'エロ味方の席', hint: '話す（連れていく・一枚絵・ウェブ・浸食）' }   // 2026-12-11：代わりに来たエロ味方の家具（名前は data/lewdAllies.js の nook）
};

const COMPANIONS_ORDER = ['priest', 'mage', 'monk'];

// ---------------- 星空の浮島 ----------------
/**
 * 島の形（1 文字が 1 マス）。. 雲の海（落ちない。歩けない）・# 白い石の床・= みがいた石の道・* 星の花の花壇（歩ける）・b 島どうしをつなぐ橋・~ 水鏡
 *   島のかたまりのあいだは、1 マス以上あける（縁の飾りと、橋の見える所）。まん中の縦の道は、x = 12
 */
const ISLE = [
  '............................',
  '............................',
  '............................',
  '.########################...',   // 夢の門（8 つ。2026-12-30：水の都の門を足して、東へ 1 マス広げた）
  '.#======================#...',
  '.*##########=###########*...',
  '.###########=###~~~~~~##....',   // 祠（西）・もう一度の門・水鏡（東）
  '.###########=###########....',   // 整えの列
  '.##===================##....',   // 着く場所（まん中）
  '..#**#**#**#=#**#**#**#.....',
  '.......b..##=##....b........',
  '.......b.###=###...b........',
  '..######.###=###.#########..',   // 東屋
  '.*######.#=====#.#########..',
  '.=======b#=###=#b=========..',   // 東屋の入口・星の火の横
  '.=======b=======b=========..',
  '...###=#..##=##..###=#####..',
  '....##=##..#=#...*######*...',   // 魔法陣の小島・桟橋・庭
  '....####*..#=#...*######*...',
  '....####*..#=#...*##*###*...',
  '....####...#=#....######....',
  '............................'
];
/** 縁の手すりを抜く所（マスの四角 [x0, y0, x1, y1]）：小舟の船着き場・桟橋の先（帰り道） */
const ISLE_GAPS = [[24.7, 18.1, 25.6, 19.1], [12, 20.7, 13, 21.6]];
const CW = ISLE[0].length;
const CH = ISLE.length;
const GATE_Y = 3;
const GATE_X = [2, 5, 8, 11, 14, 17, 20, 23];   // 3 マスおき
const FINAL_GATE = 4;           // 淫魔城の門の場所（GATE_X の番号）：着く場所のまん前のすぐ右。もう一度の門に隠れず、いつも見える（2026-12-30）
const ROW_Y = 7;                // 整えの列（雪辱・支度の置き物）。前の道（ROW_Y + 1）から調べる
const FIRE = { x: 12, y: 13 };
/** 着く場所（整えの道のまん中。北を向く）：1 歩先に、もう一度の門 */
const CAMP_START = { x: 12, y: ROW_Y + 1 };
/** もう一度の門（さっき行ったステージ）。まだ冒険に出ていなければ、ここに道しるべ */
export const RETRY_GATE = { x: 12, y: ROW_Y - 1 };
// 東屋（足もとの四角。入口は南）
const PAVILIONS = [
  { x: 3, y: 12, w: 3, h: 2, variant: 'hero' },
  { x: 17, y: 12, w: 2, h: 2, variant: 'priest' },
  { x: 20, y: 12, w: 2, h: 2, variant: 'mage' },
  { x: 23, y: 12, w: 2, h: 2, variant: 'monk' }   // 東のはし（x = 25）は空ける：持ち場の東どなりから、空いた場所を調べられるように
];
/** 仲間の東屋の入口の前（いる子の立つ場所の候補。いなくなった子は、ここにエロ味方の家具） */
export const PAVILION_DOOR = { priest: { x: 17, y: 14 }, mage: { x: 20, y: 14 }, monk: { x: 23, y: 14 } };
/** 仲間の持ち場（入口の東どなり）。いなくなった子は、ここが「空いた場所」 */
export const STATION = { priest: { x: 18, y: 14 }, mage: { x: 21, y: 14 }, monk: { x: 24, y: 14 } };
/** 整えの列（西：雪辱。東：支度）。レベルもどし薬は、雪辱の祭壇のとなり（着く場所から 2 歩） */
export const PREP_ROW = {
  trainPillar: { x: 4, y: ROW_Y }, webAltar: { x: 6, y: ROW_Y }, upgradeAltar: { x: 8, y: ROW_Y }, levelPotion: { x: 10, y: ROW_Y },
  supplyBox: { x: 14, y: ROW_Y }, weaponRack: { x: 16, y: ROW_Y }, mirror: { x: 18, y: ROW_Y }, board: { x: 20, y: ROW_Y }
};
/** 浸食の休憩所（庭のまん中。浸食 2〜） */
export const CANOPY = { x: 19, y: 17, w: 3, h: 2 };
/** 恋人ねこちゃんの、いつもの場所（勇者の東屋の前） */
export const LOVER_HOME = { x: 5, y: 14 };
/**
 * 仲間・エロ味方の立つ場所の候補（入るたびに、ここからランダムに選ぶ）。dir：向き・tag：場所の種類。橋の上には立たせない（道をふさぐ）
 *   fire 星の火のそば（火のほうを向く）・pavilion 自分の東屋の前・shrine 雪辱の祠の前・prep 支度の置き物の前・gate 夢の門の前・sendoff もう一度の門のわき（見送り）
 *   heroPavilion 勇者の東屋のそば・circle 魔法陣のそば・garden 星の花の庭・path 帰り道の桟橋
 */
export const CAMP_BUDDY_SPOTS = [
  { x: 11, y: 12, dir: [1, 1], tag: 'fire' }, { x: 13, y: 12, dir: [-1, 1], tag: 'fire' },
  { x: 11, y: 14, dir: [1, -1], tag: 'fire' }, { x: 13, y: 14, dir: [-1, -1], tag: 'fire' },
  { x: 17, y: 14, dir: [0, 1], tag: 'pavilion', owner: 'priest' }, { x: 20, y: 14, dir: [0, 1], tag: 'pavilion', owner: 'mage' }, { x: 23, y: 14, dir: [0, 1], tag: 'pavilion', owner: 'monk' },
  { x: 5, y: 9, dir: [0, -1], tag: 'shrine' }, { x: 9, y: 9, dir: [-1, -1], tag: 'shrine' },
  { x: 17, y: 9, dir: [0, -1], tag: 'prep' }, { x: 21, y: 9, dir: [-1, -1], tag: 'prep' },
  { x: 10, y: 5, dir: [0, -1], tag: 'gate' }, { x: 16, y: 5, dir: [0, -1], tag: 'gate' },
  { x: 13, y: 6, dir: [-1, 1], tag: 'sendoff' },
  { x: 2, y: 15, dir: [1, -1], tag: 'heroPavilion' },
  { x: 8, y: 18, dir: [-1, 0], tag: 'circle' },
  { x: 18, y: 17, dir: [1, 0], tag: 'garden' }, { x: 22, y: 16, dir: [0, 1], tag: 'garden' },
  { x: 13, y: 18, dir: [-1, 0], tag: 'path' }
];
const CAMP_CIRCLE = { x: 6, y: 18 };
/** 星の木・鉢植え（1 マス。通れない）と、灯りの柱 */
const TREES = [[1, 6], [23, 6], [2, 12], [25, 12], [24, 19]];
const PLANTERS = [[10, 10], [14, 10], [9, 13], [15, 13]];
const LAMPS = [[2, ROW_Y], [22, ROW_Y], [11, 20], [13, 20], [23, 20], [3, 16]];   // 庭の灯りは、通り道にならない南東の角に（ほかの所だと、仲間の立つ場所しだいで、東屋の東どなりへ回りこめなくなる）

function campMap(rnd) {
  const W = CW;
  const H = CH;
  const tiles = new Uint8Array(W * H);
  const deco = new Uint8Array(W * H);
  const at = (x, y) => y * W + x;
  const DECO_OF = { '.': DECO.VOID, '#': DECO.NONE, '=': DECO.PATH, '*': DECO.FLOWER, b: DECO.BRIDGE, '~': DECO.WATER };
  ISLE.forEach((row, y) => [...row].forEach((c, x) => {
    tiles[at(x, y)] = c === '.' || c === '~' ? TILE.WALL : TILE.FLOOR;
    deco[at(x, y)] = DECO_OF[c];
  }));

  // 立体の飾り：足もとは通れない（下の床は、そのまま描く）
  const structures = [];
  const solid = (st) => {
    structures.push(st);
    for (let y = st.y; y < st.y + (st.h ?? 1); y++) for (let x = st.x; x < st.x + (st.w ?? 1); x++) { tiles[at(x, y)] = TILE.WALL; deco[at(x, y)] = DECO.CAMP; }
  };
  for (const t of PAVILIONS) solid({ kind: 'pavilion', ...t });
  solid({ kind: 'starfire', x: FIRE.x, y: FIRE.y, w: 1, h: 1 });
  solid({ kind: 'bench', x: FIRE.x - 2, y: FIRE.y, w: 1, h: 1 });
  solid({ kind: 'bench', x: FIRE.x + 2, y: FIRE.y, w: 1, h: 1 });
  // 旅の荷（庭の東の縁）と、その先の雲の上に浮かぶ小舟（床の上ではないので、マスはふさがない）
  solid({ kind: 'trunks', x: 24, y: 17, w: 1, h: 1 });
  solid({ kind: 'starJar', x: 24, y: 18, w: 1, h: 1 });
  structures.push({ kind: 'boat', x: 25, y: 18, w: 3, h: 2 });
  for (const [x, y] of LAMPS) solid({ kind: 'lamp', x, y, w: 1, h: 1 });
  for (const [x, y] of TREES) solid({ kind: 'starTree', x, y, w: 1, h: 1 });
  for (const [x, y] of PLANTERS) solid({ kind: 'planter', x, y, w: 1, h: 1 });
  solid({ kind: 'shrine', x: 3, y: ROW_Y - 1, w: 6, h: 1 });   // 雪辱の祠（雪辱の置き物の、すぐ奥）
  solid({ kind: 'dummy', x: 3, y: ROW_Y + 2, w: 1, h: 1 });    // 稽古の人形（鍛錬の柱の手前）
  for (const id of COMPANIONS_ORDER) solid({ kind: 'station', id, ...STATION[id], w: 1, h: 1 });   // 仲間の持ち場（いなくなった子は exploration が外す）
  for (const [dx, dy] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) solid({ kind: 'obelisk', x: CAMP_CIRCLE.x + dx, y: CAMP_CIRCLE.y + dy, w: 1, h: 1 });

  const props = [];
  GATE_X.forEach((x, i) => props.push({ x, y: GATE_Y, kind: 'door', i, camp: true }));
  const place = (kind, x, y) => props.push({ x, y, kind, camp: true });
  // 整えの列：西に雪辱・東に支度。レベルもどし薬も、ここ（いつも置く）
  for (const [kind, q] of Object.entries(PREP_ROW)) place(kind, q.x, q.y);
  // 勇者の東屋の脇
  place('musicBox', 6, 13);
  // デバッグの一角（庭の南のはし）。配った exe には置かない（2026-12-09。core/debugFlag.js）
  if (DEBUG_ENABLED) {
    place('debugSign', 18, 20);
    place('debugArmory', 20, 20);
    place('debuffWipe', 22, 20);
  }
  // 南の桟橋の先：帰り道
  place('exitPath', 12, CH - 2);

  // 仲間：さらわれて戻らなかった子は、その持ち場に「空いた場所」（exploration が決める）。いる子は、候補からランダム
  const taken = new Set([...props.map((p) => `${p.x},${p.y}`), `${CAMP_START.x},${CAMP_START.y}`]);
  const spots = CAMP_BUDDY_SPOTS.filter((sp) => !taken.has(`${sp.x},${sp.y}`) && tiles[at(sp.x, sp.y)] !== TILE.WALL);
  const buddySpots = pickBuddySpots(spots, rnd);
  for (const id of COMPANIONS_ORDER) props.push({ ...buddySpots[id], kind: 'companion', id, door: PAVILION_DOOR[id], station: STATION[id] });

  return {
    w: W, h: H, tiles, deco, rooms: [{ x: 1, y: GATE_Y, w: W - 2, h: H - GATE_Y - 1 }], start: { ...CAMP_START }, stairs: { x: -1, y: -1 },
    enemySpawns: [], specialTiles: [], props, statues: [], stageId: null, base: true, look: 'isle', room: 'camp',
    camp: { structures, circles: [{ ...CAMP_CIRCLE, to: 'gallery' }], fire: { ...FIRE }, fixtures: [], home: { ...CAMP_START }, gaps: ISLE_GAPS }
  };
}

/** 立体で描く置き物（ui/baseFixtures3d.js。exploration が prop.fx3d を付けて、map.camp.fixtures に積む） */
export const FIXTURE_PROPS = new Set(['door', 'weaponRack', 'supplyBox', 'mirror', 'board', 'upgradeAltar', 'webAltar', 'trainPillar', 'musicBox', 'exitPath',
  'levelPotion', 'memoryCrystal', 'techBasin', 'bookshelf', 'memento', 'allyNook', 'debugSign', 'debugArmory', 'debuffWipe']);
/** ハートのアーチ（浸食 3〜。帰り道の桟橋の上）：柱のマス */
export const HEART_ARCH = { x: 11, y: 17, w: 3, h: 1 };

/**
 * 浮島を、いまの状態に合わせて整える（2026-12-11。FloorMap を作る前に。exploration.startBase）
 *   lost：いなくなった仲間（持ち場の飾りを外して、床に戻す。そこが「空いた場所」）・kegare：いる子の穢れ（持ち場の印）
 *   inv：拠点の浸食の段（2〜：庭に天蓋の休憩所・3〜：帰り道の桟橋にハートのアーチ）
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

/** 仲間の立つ場所：3 人とも、ちがう場所。自分の東屋の前は、その子だけ。星の火のそばには、多くて 2 人 */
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
 * @param {{ id: string, final?: boolean }[]} stages ステージ（門の順。final は、淫魔城の門の場所へ）
 * @param {'camp'|'gallery'} room 部屋
 * @param {() => number} rnd 乱数（仲間の立つ場所）
 * @param {{ retryStageId?: string|null }} o retryStageId：さっき行ったステージ（もう一度の門。2026-12-19）
 */
export function generateBaseMap(statueIds, stages, room = 'camp', rnd = Math.random, { retryStageId = null } = {}) {
  if (room === 'gallery') return galleryMap(statueIds);
  const gen = campMap(rnd);
  const normal = stages.filter((s) => !s.final), last = stages.find((s) => s.final);
  for (const p of gen.props) if (p.kind === 'door') p.stageId = (last && p.i === FINAL_GATE ? last : normal[last && p.i > FINAL_GATE ? p.i - 1 : p.i])?.id;
  gen.props = gen.props.filter((p) => p.kind !== 'door' || p.stageId);
  // もう一度の門（2026-12-19）：着く場所の 1 歩先。さっき行ったステージへ、すぐ入り直せる。まだ無ければ、そこに道しるべ
  const retry = retryStageId ? stages.find((s) => s.id === retryStageId && !s.planned) : null;
  if (retry) gen.props.push({ ...RETRY_GATE, kind: 'door', camp: true, retry: true, stageId: retry.id });
  else {
    gen.camp.structures.push({ kind: 'signpost', ...RETRY_GATE, w: 1, h: 1 });
    gen.tiles[RETRY_GATE.y * gen.w + RETRY_GATE.x] = TILE.WALL;
    gen.deco[RETRY_GATE.y * gen.w + RETRY_GATE.x] = DECO.CAMP;
  }
  return gen;
}

/** 魔法陣の行き先に着いたときの場所（魔法陣のとなり） */
export function arrivalSpot(gen) {
  const c = gen.camp?.circles?.[0];
  if (!c) return gen.start;
  if (gen.room === 'gallery') return { x: c.x + 1, y: c.y };   // 面影の間：魔法陣の東（名前が、主人公の頭に重ならない）
  return { x: c.x + 1, y: c.y };   // 浮島：魔法陣の東
}
