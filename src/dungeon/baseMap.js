// File: src/dungeon/baseMap.js
// 拠点マップ（夢の入り口）。主人公を歩かせて、置き物を調べる（ぶつかる・E）。
//   上：ステージの扉 4 つ（data/stages.js の順）
//   中：置き物（武器の棚・雪辱の祭壇・レベルもどし薬・衣装箱・姿見・本棚・オルゴール・デバッグの立て札・帰り道）
//   下：キャラの立ち姿（調べると、その子のチャームポイント設定）
// 置き物の見た目は ui/basePropsView.js、調べたときの処理は main.js（baseInteract）。
import { TILE } from './generate.js';

// 置き物（id → 名前・何をするか）。x, y はマップの中の位置
export const BASE_PROPS = {
  weaponRack: { name: '武器の棚', hint: '持っていく武器を選ぶ' },
  upgradeAltar: { name: '雪辱の祭壇', hint: '雪辱ポイントで強化・交換所' },
  levelPotion: { name: 'レベルもどし薬', hint: '吸われた開始レベルを戻す' },
  wardrobe: { name: '衣装箱', hint: '装備・アイテム' },
  mirror: { name: '姿見', hint: 'ステータス・永続デバフ' },
  bookshelf: { name: '本棚', hint: '図鑑・回想部屋' },
  musicBox: { name: 'オルゴール', hint: '設定（音量・表示）' },
  debugSign: { name: '立て札', hint: 'デバッグ設定' },
  debuffWipe: { name: '浄化の泉（デバッグ）', hint: '永続デバフをすべて消す（2 回で確定）' },
  exitPath: { name: '帰り道', hint: 'タイトルへ戻る' }
};

const COLS = 16;         // 立ち姿の 1 行の人数
const TOP = 3;           // 扉の行（上に壁を厚めに取り、扉の名前が画面の上にはみ出さないように）
const ROW_GAP = 3;       // 立ち姿の行の間隔（あいだの 2 行が通路）
const W = 37;            // 幅（左右の壁を含む）
const DOOR_X = [6, 14, 22, 30];

/**
 * 拠点マップを作る。
 * @param {string[]} statueIds 立ち姿を並べるキャラ（敵の ID）
 * @param {{ id: string }[]} stages ステージ（扉の順）
 */
export function generateBaseMap(statueIds, stages) {
  const rows = Math.max(1, Math.ceil(statueIds.length / COLS));
  const statueTop = TOP + 12;                     // 立ち姿の 1 行目
  const H = statueTop + (rows - 1) * ROW_GAP + 3; // いちばん下も通路 ＋ 壁
  const tiles = new Uint8Array(W * H);
  for (let y = TOP; y < H - 1; y++) for (let x = 1; x < W - 1; x++) tiles[y * W + x] = TILE.FLOOR;

  const props = [];
  // 上：ステージの扉（扉は 1 行目、壁の手前）
  stages.slice(0, DOOR_X.length).forEach((s, i) => props.push({ x: DOOR_X[i], y: TOP, kind: 'door', stageId: s.id }));
  // 中：置き物（y は扉の行からの段）
  const place = (kind, x, y) => props.push({ x, y: TOP - 1 + y, kind });
  place('weaponRack', 9, 5);
  place('upgradeAltar', 18, 5);
  place('levelPotion', 27, 5);
  place('wardrobe', 7, 9);
  place('mirror', 13, 9);
  place('bookshelf', 23, 9);
  place('musicBox', 29, 9);
  place('debugSign', 34, 9);
  place('debuffWipe', 34, 5);
  place('exitPath', 2, 7);
  // 下：立ち姿（行と行のあいだは通路。前に立って、上を向いて調べる）
  const statues = statueIds.map((id, i) => ({ id, x: 3 + (i % COLS) * 2, y: statueTop + Math.floor(i / COLS) * ROW_GAP }));

  const start = { x: 18, y: TOP + 7 };
  return {
    w: W, h: H, tiles, rooms: [{ x: 1, y: TOP, w: W - 2, h: H - TOP - 1 }], start, stairs: { x: -1, y: -1 },
    enemySpawns: [], specialTiles: [], props, statues, stageId: null, base: true
  };
}
