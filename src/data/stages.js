// File: src/data/stages.js
// ステージ（拠点から選んで入る冒険の舞台）。名前・説明・解放条件・見た目。数値は balance.js の stages。
//   ステージごとに、地形の作り（generate.js の layout）・視界・敵の強さ・特別な地面（草むら・花畑）が変わる
//   planned: まだ作っていないステージ（拠点では「準備中」と出す）
export const STAGES = [
  {
    id: 'dungeon', no: 1, name: '桃色の地下迷宮', short: 'ダンジョン',
    desc: '石造りの部屋と通路。大広間には、甘い霧が漂っている',
    color: '#ff9dcc', bg: '#06050c'
  },
  {
    id: 'meadow', no: 2, name: '甘い香りの草原', short: '草原',
    desc: '森に囲まれた野原と小道。草むらの奥は見えず、花畑の香りは経験値を濃くする',
    color: '#9fe39a', bg: '#0b1a0d',
    unlockAfter: 'dungeon'   // このステージを1回クリアすると入れる
  },
  { id: 'stage3', no: 3, name: '？？？', short: '？？？', desc: '準備中', color: '#9fb6e3', bg: '#06050c', planned: true, unlockAfter: 'meadow' },
  { id: 'stage4', no: 4, name: '？？？', short: '？？？', desc: '準備中', color: '#e3b69f', bg: '#06050c', planned: true, unlockAfter: 'stage3' }
];

export const STAGES_BY_ID = Object.fromEntries(STAGES.map((s) => [s.id, s]));

export function stageOf(id) {
  return STAGES_BY_ID[id] ?? STAGES[0];
}

/** そのステージに入れるか（デバッグの「すべてのステージを選べる」なら、作ってあるものは全部） */
export function stageUnlocked(persistent, id) {
  const s = STAGES_BY_ID[id];
  if (!s || s.planned) return false;
  if (!s.unlockAfter || persistent?.debugSettings?.allStages) return true;
  return (persistent?.stageClears?.[s.unlockAfter] ?? 0) > 0;
}

/** そのステージの地形・敵の設定（balance.dungeon に、stages[id].dungeon を重ねたもの） */
export function stageDungeon(B, id) {
  const over = B.stages?.[id]?.dungeon;
  return over ? { ...B.dungeon, ...over } : B.dungeon;
}

/** そのステージの数値（なければ空） */
export function stageCfg(B, id) {
  return B.stages?.[id] ?? {};
}
