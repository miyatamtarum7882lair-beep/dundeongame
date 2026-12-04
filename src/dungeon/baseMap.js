// File: src/dungeon/baseMap.js
// 拠点マップ（夢の入り口）。主人公を歩かせて、置き物を調べる（ぶつかる・E）。
//   上：ステージの扉 5 つ（data/stages.js の順）
//   中：置き物（武器の棚・雪辱の祭壇・姿見・本棚・回想の水晶・オルゴール・デバッグの立て札・帰り道）と、仲間（僧侶ちゃん・魔法使いちゃん。2026-12-03）
//   下：キャラの立ち姿。5 人ずつのまとまり（調べると、その子だけのキャラ設定：一枚絵・チャームポイント・見た目）
// 置き物の見た目は ui/basePropsView.js、調べたときの処理は main.js（baseInteract）。
import { TILE } from './generate.js';

// 置き物（id → 名前・何をするか）。x, y はマップの中の位置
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

const GROUP = 5;         // 立ち姿の 1 まとまりの人数
const GROUPS_PER_ROW = 3;   // 横に 3 まとまり（拠点の幅が、ちょうど画面に収まる）
const GROUP_GAP = 1;     // まとまりのあいだ（縦の通路）
const TOP = 3;           // 扉の行（上に壁を厚めに取り、扉の名前が画面の上にはみ出さないように）
const ROW_GAP = 2;       // 立ち姿の行の間隔（あいだの 1 行が通路）
const W = GROUPS_PER_ROW * GROUP + (GROUPS_PER_ROW - 1) * GROUP_GAP + 2;   // 幅（左右の壁を含む）= 19
const DOOR_X = [2, 5, 9, 13, 16];

/**
 * 拠点マップを作る。
 * @param {string[]} statueIds 立ち姿を並べるキャラ（敵の ID）
 * @param {{ id: string }[]} stages ステージ（扉の順）
 */
export function generateBaseMap(statueIds, stages) {
  const groups = Math.max(1, Math.ceil(statueIds.length / GROUP));
  const rows = Math.ceil(groups / GROUPS_PER_ROW);
  const statueTop = TOP + 8;                      // 立ち姿の 1 行目
  const H = statueTop + (rows - 1) * ROW_GAP + 3; // いちばん下も通路 ＋ 壁
  const tiles = new Uint8Array(W * H);
  for (let y = TOP; y < H - 1; y++) for (let x = 1; x < W - 1; x++) tiles[y * W + x] = TILE.FLOOR;

  const props = [];
  // 上：ステージの扉（扉は 1 行目、壁の手前）
  stages.slice(0, DOOR_X.length).forEach((s, i) => props.push({ x: DOOR_X[i], y: TOP, kind: 'door', stageId: s.id }));
  // 中：置き物 2 列（y は扉の行からの段。あいだの行が通路）
  const place = (kind, x, y) => props.push({ x, y: TOP + y, kind });
  place('weaponRack', 2, 2);
  place('upgradeAltar', 6, 2);
  // 2026-12-03：レベルもどし薬・案内猫は、僧侶ちゃん・魔法使いちゃんに（レベルの回復は僧侶ちゃん、Q&A は魔法使いちゃん）
  place('mirror', 12, 2);
  place('debuffWipe', 16, 2);
  place('bookshelf', 2, 5);
  place('memoryCrystal', 6, 5);
  place('musicBox', 9, 5);
  place('debugSign', 12, 5);
  place('exitPath', 16, 5);
  props.push({ x: 11, y: TOP + 3, kind: 'companion', id: 'priest' });   // はじめの位置のすぐ横（ui/companionView.js）
  props.push({ x: 7, y: TOP + 3, kind: 'companion', id: 'mage' });
  props.push({ x: 16, y: TOP + 3, kind: 'companion', id: 'monk' });   // 武闘家ちゃん（2026-12-04）
  place('debugArmory', 14, 3);
  place('webAltar', 4, 3);
  place('trainPillar', 14, 5);   // 鍛錬の柱（2026-11-29。ui/heroTrainView.js）
  place('supplyBox', 4, 5);   // 補充の箱（battle/refill.js）   // 織り直しの祭壇（ui/webAltarView.js）   // デバッグ：装備を自由に（ui/debugLoadoutView.js）
  // 下：立ち姿。5 人ずつ並んで、まとまりのあいだは縦の通路。前に立って、上を向いて調べる
  const statues = statueIds.map((id, i) => {
    const g = Math.floor(i / GROUP);
    const col = g % GROUPS_PER_ROW;
    return { id, x: 1 + col * (GROUP + GROUP_GAP) + (i % GROUP), y: statueTop + Math.floor(g / GROUPS_PER_ROW) * ROW_GAP };
  });

  const start = { x: 9, y: TOP + 3 };
  return {
    w: W, h: H, tiles, rooms: [{ x: 1, y: TOP, w: W - 2, h: H - TOP - 1 }], start, stairs: { x: -1, y: -1 },
    enemySpawns: [], specialTiles: [], props, statues, stageId: null, base: true
  };
}
