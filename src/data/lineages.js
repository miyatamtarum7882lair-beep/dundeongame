// File: src/data/lineages.js
// 系統（docs/skill-web.md 2 章）。41 人を 9 つの系統に分ける。系統の中で、スキルウェブの育ちが伝わる。
//   ハニカムの全体図のセル（WEB_SLOTS）は、固定の座標で持つ。子を足しても、ほかのセルの位置は動かない。
//   セル：{ lineage, n（系統の中の番号）, q, r（六角形の座標。軸座標）, id（いる子の ID。まだいなければ null）, role（'boss'・'final' など） }
export const LINEAGES = {
  thief: { name: 'シーフ', count: 3, color: '#ffd36b' },
  imp: { name: '小悪魔', count: 4, color: '#ff4f9a' },
  maid: { name: 'メイド', count: 6, color: '#8fa3c8', boss: 'メイド長' },
  succubus: { name: 'サキュバス', count: 6, color: '#b85cff', boss: '最終ボス' },
  gal: { name: 'ギャル', count: 4, color: '#ff9fc8' },
  onee: { name: 'おねえさん', count: 4, color: '#ffc6dc' },
  fallen: { name: '堕ちた冒険者', count: 4, color: '#9fe3ff' },
  idol: { name: 'アイドル・プリンセス', count: 4, color: '#ffb36b', boss: 'おひめさま' },
  bunny: { name: 'バニー', count: 6, color: '#e6c8ff', boss: 'カジノのバニー' }
};
export const LINEAGE_IDS = Object.keys(LINEAGES);

// 系統の中央のノード（どの系統にも 1 つ）：系統の子たちのウェブの、開いたノードの合計で段が開く。段ごとに、その系統の子すべての吸う量が増える
//   （全体図で、系統のかたまりの真ん中に描く。battle/skillTree.js の lineageCoreLevel）。at は人数に合わせて小さく
const AT = { 6: [20, 50, 90, 140], 4: [14, 34, 60, 95], 3: [10, 26, 46, 72] };
const core = (name, lin) => ({ name, desc: `${LINEAGES[lin].name}全員の吸う量が増える`, at: AT[LINEAGES[lin].count], drainPer: 0.05 });
export const LINEAGE_CORES = {
  thief: core('盗賊団の掟', 'thief'),
  imp: core('小悪魔の悪だくみ', 'imp'),
  maid: core('メイドの誓い', 'maid'),
  succubus: core('淫夢の玉座', 'succubus'),
  gal: core('ギャルのノリ', 'gal'),
  onee: core('おねえさんの包容', 'onee'),
  fallen: core('堕落の契り', 'fallen'),
  idol: core('ステージの熱狂', 'idol'),
  bunny: core('バニーの舞台', 'bunny')
};

// 連携（全体図に線で描く。戦闘での動きは battle/combatLink.js）。kind：pair 異種の 2 人・ring 6 人の環・diamond 4 人の菱形・triangle 3 人の三角
//   系統の連携は、まわり 8 マスに同じ系統の子が 2 人から。系統の人数がそろうと陣形
export const WEB_LINKS = [
  { kind: 'pair', a: 'thiefChan', b: 'kissDevil', name: '前後挟み撃ち' },
  { kind: 'pair', a: 'nekoMaid', b: 'hipThief', name: '盗み食い同盟' },
  { kind: 'ring', lineage: 'maid', name: 'メイドの環（6 人）' },
  { kind: 'ring', lineage: 'succubus', name: 'サキュバスの環（6 人）' },
  { kind: 'ring', lineage: 'bunny', name: 'バニーの環（6 人）' },
  { kind: 'diamond', lineage: 'imp', name: '小悪魔の菱形（4 人）' },
  { kind: 'triangle', lineage: 'thief', name: 'シーフの三角（3 人）' }
];

// いまいる子の系統（全体図のセルに置く順）
const PLACED = {
  thief: ['thiefChan', 'hipThief'],
  imp: ['kissDevil', 'pinkBreathImp', 'soleImp', 'twinAngel'],
  maid: ['jitoMaid', 'nekoMaid', 'twinDevil'],
  succubus: ['bustSuccubus', 'traineeSuccubus', 'witchSuccubus', 'shrinkWitch', 'gooGirl'],
  gal: ['peachGal', 'plumpGal', 'meltBunny', 'clingBunny'],
  onee: ['sweetOnee', 'bustOnee', 'hipOnee', 'pamperOnee'],
  fallen: ['fallenSister', 'fallenDancer', 'hypnoSister'],
  idol: ['nigiIdol', 'loveBunny', 'pleadBunny', 'princess'],   // おひめさまは、系統のボス（最後のセル）
  bunny: ['sexyBunny', 'thighBunny', 'kissBunny', 'bigHipBunny', 'backBunny', 'casinoBunny']   // カジノのバニーは、系統のボス（最後のセル）
};

// 全体図のセル（六角形の格子。偶数の行はそのまま、奇数の行は半分右にずれる）。[列, 行]
//   すべての子のウェブが、1 枚の絵の中に均一に並ぶ。系統はかたまるが、ほかの系統とも間を空けすぎない
//   6 人の系統は、真ん中のセル（LINEAGE_CORE_CELLS）を囲む輪。4 人は菱形、3 人は三角
export const WEB_CELLS = {
  maid: [[1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 1]],
  imp: [[3, 0], [4, 0], [3, 1], [3, 2]],
  succubus: [[5, 0], [6, 0], [6, 1], [6, 2], [5, 2], [4, 1]],
  gal: [[7, 1], [7, 2], [6, 3], [7, 3]],
  fallen: [[0, 2], [0, 3], [1, 3], [0, 4]],
  onee: [[4, 2], [4, 3], [5, 3], [5, 4]],
  bunny: [[3, 3], [4, 4], [3, 5], [2, 5], [2, 4], [2, 3]],
  idol: [[6, 4], [7, 4], [6, 5], [7, 5]],
  thief: [[1, 4], [0, 5], [1, 5]]
};
export const LINEAGE_CORE_CELLS = { maid: [1, 1], succubus: [5, 1], bunny: [3, 4] };

export const WEB_SLOTS = LINEAGE_IDS.flatMap((lin) => {
  const L = LINEAGES[lin];
  return Array.from({ length: L.count }, (_, n) => {
    const [q, r] = WEB_CELLS[lin][n];
    const last = n === L.count - 1;
    return {
      lineage: lin, n, q, r,
      id: PLACED[lin]?.[n] ?? null,
      role: last && L.boss ? (lin === 'succubus' ? 'final' : 'boss') : null
    };
  });
});

/** その子の系統（無ければ null） */
export function lineageOf(id) {
  return WEB_SLOTS.find((s) => s.id === id)?.lineage ?? null;
}

/** 同じ系統の、いまいる子（自分は除く） */
export function lineageMates(id) {
  const lin = lineageOf(id);
  if (!lin) return [];
  return WEB_SLOTS.filter((s) => s.lineage === lin && s.id && s.id !== id).map((s) => s.id);
}
