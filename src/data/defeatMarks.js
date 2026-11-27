// File: src/data/defeatMarks.js
// 負けの証（2026-11-27。docs/stage3/design.md 4 章）。女の子に負けると、操作画面のどこかに、その子の証が残る。
//   拠点に戻っても残る（persistent.defeatMarks）。織り直しの祭壇で、雪辱ポイントを払えば 1 つずつ消せる（battle/webTrade.js）
//   証の一つひとつに、対応するデバフが付く（証を消すと、デバフも消える）。効き目は battle/defeatMarks.js の markMul・markAdd
//
// 書き方
//   girls：証を付ける子（双子は 2 人）。place：画面のどこに残るか（下の PLACES）。text：残る物の説明
//   maxStacks：重なる数（1 なら重ならない）。title：肩書き（place が title のとき）。relation：関係（place が relation のとき）
//   debuff：{ name, desc, key, mul（重なりにかかわらず 1 回）| per（1 つごとに +per）| add（足す数） }
export const MARK_PLACES = {
  skill: 'スキル欄',
  relation: 'ステータス欄（関係）',
  title: '肩書き',
  screen: '画面のふち',
  web: 'スキルウェブの画面',
  mpBar: '我慢のバー',
  sprite: '主人公の姿',
  minimap: 'ミニマップ',
  sway: '画面の揺れ'
};

export const DEFEAT_MARKS = {
  hypnoSister: {
    girls: ['hypnoSister'], place: 'skill', icon: '祈', color: '#d9b8ff',
    text: 'スキル「押し付け自慰」（外せない）',
    debuff: { name: '催眠の残り香', desc: '清楚なシスターの催眠が溜まる速さ +50%', key: 'hypnoGain', mul: 1.5 }
  },
  loveBunny: {
    girls: ['loveBunny'], place: 'relation', icon: '恋', color: '#ff6fb8',
    text: '彼女：両想いのバニー', relation: { label: '彼女', girl: 'loveBunny' },
    debuff: { name: '恋の盲目', desc: '両想いのバニーへの攻撃 -40%。叩くたびに、我慢が削れる', key: 'loveAttack', mul: 0.6 }
  },
  twins: {
    girls: ['twinAngel', 'twinDevil'], place: 'title', icon: '躾', color: '#9fd0ff',
    text: '肩書き「双子のしつけ済み」', title: '双子のしつけ済み',
    debuff: { name: 'しつけ', desc: 'ささやきの双子の命令の時間制限 -40%。従わないと、我慢が大きく削れる', key: 'twinOrder', mul: 0.6 }
  },
  kissBunny: {
    girls: ['kissBunny'], place: 'screen', icon: '唇', color: '#ff4f7a', maxStacks: 5,
    text: '画面のふちの唇の跡',
    debuff: { name: '唇の跡', desc: '口の技で吸われる量 +5%（跡 1 つごと）', key: 'mouthDrain', per: 0.05 }
  },
  gooGirl: {
    girls: ['gooGirl'], place: 'web', icon: '黒', color: '#8a6a9e', maxStacks: 20,
    text: 'スキルウェブの黒く染まった穴',
    debuff: { name: '粘液の染み', desc: '黒い粘液の子に、ノードを吸い込まれる確率 +10%（穴 1 つごと）', key: 'gooAbsorb', per: 0.1 }
  },
  witchSuccubus: {
    girls: ['witchSuccubus'], place: 'mpBar', icon: '媚', color: '#ff7ac8',
    text: '我慢のバーの、桃色のにじみ',
    debuff: { name: '媚薬漬け', desc: '我慢の最大値 -8%', key: 'maxMp', mul: 0.92 }
  },
  shrinkWitch: {
    girls: ['shrinkWitch'], place: 'sprite', icon: '縮', color: '#b48cff',
    text: '冒険のはじめ、1 階のあいだ小さいまま',
    debuff: { name: '縮みぐせ', desc: '小さくされるターン +2', key: 'shrinkTurns', add: 2 }
  },
  bigHipBunny: {
    girls: ['bigHipBunny'], place: 'minimap', icon: '尻', color: '#ff8fc0',
    text: 'ミニマップに、彼女の印が見えたまま',
    debuff: { name: 'お尻の記憶', desc: '「夢中」の溜まる速さ +50%', key: 'hipCraze', mul: 1.5 }
  },
  meltBunny: {
    girls: ['meltBunny'], place: 'sway', icon: '酔', color: '#ffb36b',
    text: '画面が、いつもほんのり揺れている',
    debuff: { name: 'ほろ酔い癖', desc: '酔いが溜まる量 +50%', key: 'drunk', mul: 1.5 }
  }
};
export const DEFEAT_MARK_IDS = Object.keys(DEFEAT_MARKS);

/** その子の証の ID（双子は、どちらでも twins） */
export function markIdOfGirl(speciesId) {
  return DEFEAT_MARK_IDS.find((id) => DEFEAT_MARKS[id].girls.includes(speciesId)) ?? null;
}
