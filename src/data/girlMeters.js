// File: src/data/girlMeters.js
// 女の子ごとの「たまっていくもの」（カモ度・キスの印・とろけ・安心 など）。その冒険のあいだだけ（save.currentRun.girlMeters）
//   画面の状態一覧（右下）に出す。中身のしくみは battle/girls/<子のID>.js、数値は balance.js の girls
//   glyph 右下のアイコンの 1 文字 / label 名前 / color 色 / max 上限（ゲージの割合）/ detail(n, run) 表示 / desc カーソルを合わせたときの説明
import { B } from './balance.js';

const TV = B.girls.thiefChan.vault;

export const GIRL_METERS = {
  'thiefChan.kamo': {
    glyph: '鴨',
    label: 'カモ度',
    color: '#ffd36b',
    max: 100,
    detail: (n, run) => (run.girlMeters?.['thiefChan.kamoLock'] ? 'カモ確定' : `${Math.floor(n)}/100`),
    desc: [
      'シーフちゃんに「カモ」だと思われている度合い',
      '見とれる・受け入れる・身を任せる・連打をやめる・同じ手に引っかかると上がる',
      '振り向く・拘束から抜け出す・誘いを断る・彼女を倒すと下がる',
      '高いほど、彼女に吸われる量が増え、背後から捕まると、はじめから身を任せてしまう',
      '100 になると、この冒険のあいだは、もう下がらない'
    ]
  },
  'kissDevil.mark': {
    glyph: '唇',
    label: 'キスの印',
    color: '#ff4f9a',
    max: 6,
    detail: (n) => `💋×${Math.floor(n)}`,
    desc: [
      'キス小悪魔のキスが当たるたびに増える',
      '3：目が離せず、視線が彼女に固定される　4：彼女のほうへ歩いてしまう　5：動けない',
      '動けないところに、深吸いバキュームキスが来る',
      'キスされないまま 2 ターンたつか、彼女に攻撃を当てると、1 つ減る'
    ]
  },
  'peachGal.melt': {
    glyph: '蕩',
    label: 'とろけ',
    color: '#ff9fc8',
    max: 100,
    detail: (n) => `${Math.floor(n)}/100`,
    desc: [
      'ももちゃんのまわりの、甘い匂いのもやの中にいると溜まる（外に出ると減る）',
      '30：おねだりが出やすい　60：心が揺れる　90：「あきらめる」が目立つ',
      '「断る」は、いつでも押せる'
    ]
  },
  'peachGal.friend': {
    glyph: '仲',
    label: 'ももちゃんの仲良し度',
    color: '#ffb3c8',
    max: 100,
    detail: (n) => `${Math.floor(n)}/100`,
    desc: [
      'おねだりを受け入れる・もやの中に長くいる・振りほどかないと上がる',
      '断る・彼女に攻撃を当てる・倒すと下がる',
      '高いほど、彼女が吸う量が増える（50 で「ダーリン」）'
    ]
  },
  'jitoMaid.watch': {
    glyph: '観',
    label: 'メイドさんの観察',
    color: '#8fa3c8',
    max: 5,
    detail: (n) => `📓×${Math.floor(n)}`,
    desc: [
      'メイドさんに見られているあいだに進む（同じ方向へ続けて避ける・彼女の前で果てると、さらに）',
      '1：いちばん弱い部位を知られる　2：そこを突いてくる　3：避ける先を読む　4：果てる宣言・焦らし　5：記録、完了',
      '彼女に攻撃を当てる・いつもと違う向きに避ける・彼女の見えない所にいると、下がる'
    ]
  },
  'sweetOnee.relief': {
    glyph: '安',
    label: '安心',
    color: '#ffc6dc',
    max: 100,
    detail: (n) => `${Math.floor(n)}/100 ♥`,
    desc: [
      '甘やかしお姉さんに、なでられる・甘やかしを受け入れる・そばで何もしないと溜まる（見た目はやさしいが、溜まるほど損）',
      '80：付け込み（とろとろ甘やかしドレインが来る）　100：捕まると、はじめから身を任せている',
      '彼女に攻撃を当てる・断る・離れると、下がる'
    ]
  },
  'thiefChan.vault': {
    glyph: '金',
    label: 'シーフちゃんの金庫',
    color: '#ff5fa2',
    max: TV.ptsPerStage * TV.maxStage,
    detail: (n) => `${Math.min(TV.maxStage, Math.floor(n / TV.ptsPerStage))}段`,
    desc: [
      'シーフちゃんが、胸元に貯めこんだ物（経験値・アイテム・心）',
      '段が上がるほど、彼女が吸う量が増える',
      '彼女を倒すと、盗まれたアイテムとお金は戻る（経験値と心は戻らない）'
    ]
  }
};
