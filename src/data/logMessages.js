// File: src/data/logMessages.js
// ログの種類と文言。種類を増やすときはここへ足す。{名前} は params で置き換える。
export const LOG_KINDS = {
  enemyLevelUp: {
    mark: '▲', color: 'gold', importance: 'major', se: 'enemyGrow',
    text: '{name}のレベルが{gain}上がった！（Lv{level}）'
  },
  skillLearn: {
    mark: '★', color: 'pink', importance: 'major', se: 'learn',
    text: '{name}は{source}の能力を吸収して「{skill}」を覚えた！'
  },
  loseHabitUp: {
    mark: '▼', color: 'purple', importance: 'major', se: 'debuffDown',
    text: '負け癖が悪化した…（{name}：{stage}段）'
  },
  resistDown: {
    mark: '▼', color: 'purple', importance: 'minor', se: 'debuffDown',
    text: '{attr}の耐性が下がった（{from} → {to}）'
  },
  levelDown: {
    mark: '▼', color: 'purple', importance: 'minor', se: 'debuffDown',
    text: 'レベルが{level}に下がった…'
  },
  erosionUp: {
    mark: '▼', color: 'purple', importance: 'major', se: null,
    text: '浸食ゲージが上がった（+{gain} → {value}）'
  },
  drainPulse: {
    mark: '◇', color: 'cyan', importance: 'minor', se: null,   // SEは属性別に drainPulse.js が鳴らす
    text: '{victim} MP -{amount} ← {dir}の{name}（{attr}）'
  },
  uniteJoin: {
    mark: '■', color: 'orange', importance: 'minor', se: null,
    text: '{name}が拘束に加わった！'
  },
  allyRun: {
    mark: '■', color: 'yellow', importance: 'minor', se: null,
    text: '{ally}は怯えて逃げ出した！'
  },
  allyCaptured: {
    mark: '■', color: 'red', importance: 'major', se: null,
    text: '{ally}が捕らわれた…'
  },

  // ---- v6.6 敵の学習 ----
  markTierUp: {
    mark: '▲', color: 'gold', importance: 'major', se: 'enemyGrow',
    text: '{name}はあなたの手の内を知り始めた…（{tierName}）'
  },
  rememberSkill: {
    mark: '▲', color: 'gold', importance: 'major', se: 'enemyGrow',
    text: '{name}は「{skill}」で勝った記憶を刻んだ…'
  },
  rememberUse: {
    mark: '★', color: 'pink', importance: 'minor', se: null,
    text: '{name}は「{skill}」を覚えている！'
  },
  enemySpotted: {
    mark: '◇', color: 'orange', importance: 'minor', se: null,
    text: '{name}（Lv{level}）を見つけた'
  },
  enemyWindup: {
    mark: '!', color: 'orange', importance: 'minor', se: null,
    text: '{name}は「{skill}」の構えを取った！'
  },
  enemySpeak: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}「{line}」'
  },
  choiceAvoided: {
    mark: '◇', color: 'cyan', importance: 'minor', se: null,
    text: '{name}の技をかわした！'
  },
  choiceBlocked: {
    mark: '!', color: 'orange', importance: 'minor', se: null,
    text: '逃げ道がない！ {name}の技を受ける'
  },
  choiceAccepted: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}の誘惑を受け入れた。ドレインが強まる'
  },
  choiceTimeout: {
    mark: '♡', color: 'pink', importance: 'major', se: null,
    text: '{name}に見とれ、抗えなくなった！ ドレインが大きく強まる'
  },
  hallOmen: {
    mark: '!', color: 'pink', importance: 'major', se: null,
    text: '大広間から、甘い香りと桃色の霧が漏れている…（入ると誰かに囲まれそう）'
  },
  ambush: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '甘い香りに誘い込まれた…！ {count}人に囲まれている♡（MP +{mp}）'
  },
  manaCollected: {
    mark: '▼', color: 'cyan', importance: 'minor', se: null,
    text: '{name}が、漏れた魔力をまとめて回収した！ MP -{amount}'
  },
  trapsSet: {
    mark: '!', color: 'pink', importance: 'minor', se: null,
    text: '{name}が足元に罠を{count}つ仕掛けた…♡'
  },
  trapTriggered: {
    mark: '▼', color: 'pink', importance: 'minor', se: null,
    text: '罠を踏んだ！ 足がもつれて転んでしまった…'
  },
  countInterrupted: {
    mark: '▲', color: 'cyan', importance: 'minor', se: null,
    text: '集中して、{name}のカウントを止めた！'
  },
  countNotInterrupted: {
    mark: '▼', color: 'pink', importance: 'minor', se: null,
    text: '集中できない……{name}のカウントが続く'
  },
  luredByVoice: {
    mark: '!', color: 'pink', importance: 'major', se: null,
    text: 'あなたの声を聞きつけて、{count}人の足音が近づいてくる…♡'
  },
  enemyRemembers: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}は、あなたに{count}回勝った記憶を覚えている…'
  },
  bindRequestAccepted: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}のおねだりを受け入れた。抵抗が緩んでいく…'
  },
  bindRequestTimeout: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '答えられないまま、{name}のおねだりに流された…'
  },
  bindRequestRefused: {
    mark: '!', color: 'orange', importance: 'minor', se: null,
    text: '{name}のおねだりを拒んだ。吸われる勢いが強まる！'
  },
  formationChorus: {
    mark: '♡', color: 'pink', importance: 'major', se: null,
    text: '{line}'
  },
  rumorShared: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}は、{from}から弱点を聞いている……（吸われる量が増える）'
  },
  condChain: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '「{cond}」の発症に、{names}の甘い気配まで重なっていく……'
  },
  thrallNamed: {
    mark: '♥', color: 'purple', importance: 'major', se: null,
    text: '{group}の {n} 人に刻まれて……「{group}の虜」になってしまった'
  },
  corruptionUp: {
    mark: '♡', color: 'purple', importance: 'major', se: null,
    text: '堕ち度が深まった……【{name}】（吸われる量が増え、絶頂で減る HP も増える）'
  },
  enemyIdle: {
    mark: '◇', color: 'pink', importance: 'minor', se: null,
    text: '{name}は様子をうかがっている…'
  },
  formationOn: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '【{name}】{desc}'
  },
  debuffDeepen: {
    mark: '▼', color: 'purple', importance: 'major', se: null,
    text: '「{label}」が深く刻まれた…'
  },
  skillMiss: {
    mark: '◇', color: 'cyan', importance: 'minor', se: null,
    text: '{name}の「{skill}」をかわした！'
  },
  contestWin: {
    mark: '▲', color: 'cyan', importance: 'minor', se: null,
    text: '力比べに勝った！ {name}を押し返した'
  },
  contestLose: {
    mark: '▼', color: 'pink', importance: 'minor', se: null,
    text: '力比べに負けた…{name}に押し込まれる'
  },
  condWarn: {
    mark: '!', color: 'orange', importance: 'minor', se: null,
    text: '「{cond}」が溜まってきた…（{hint}）'
  },
  condOnset: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '「{cond}」が発症した！'
  },
  condDanger: {
    mark: '▼', color: 'red', importance: 'major', se: null,
    text: '「{cond}」が危険域に達した。このまま受け入れ続けると定着してしまう'
  },
  condPermanent: {
    mark: '▼', color: 'purple', importance: 'major', se: null,
    text: '「{cond}」が体に定着した…（永続 {stage}）'
  },
  condRecoverProgress: {
    mark: '◇', color: 'cyan', importance: 'minor', se: null,
    text: '「{cond}」に抗えた（回復 {progress}/{need}）'
  },
  condRecover: {
    mark: '▲', color: 'cyan', importance: 'major', se: null,
    text: '「{cond}」が和らいだ（永続 {stage}）'
  },
  statusAdd: {
    mark: '▼', color: 'pink', importance: 'minor', se: null,
    text: '{status}になった（{turns}ターン）'
  },
  statusEnd: {
    mark: '◇', color: 'white', importance: 'minor', se: null,
    text: '{status}が治まった'
  },
  skillEvolved: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '{name}の「{skill}」が進化した！'
  },
  climaxKind: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '〈{label}〉'
  },
  treeStage: {
    mark: '★', color: 'purple', importance: 'major', se: null,
    text: '{name}のスキルウェブ：{branch}のゾーン {stage}つ目「{node}」がひらいた（{desc}）'
  },
  uniqueHere: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: 'ユニーク：{name}が、この階にいる（HP・吸う量が多い。倒すと雪辱ポイント）'
  },
  uniqueDown: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: 'ユニークの{name}を倒した。雪辱ポイント +{rp}'
  },
  linkStart: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}の連携：まわりに {n} 人。吸う量 +{pct}%'
  },
  linkForm: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}の陣形：{n} 人がそろって、かこまれた。吸う量 +{pct}%'
  },
  linkPincer: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '「{name}」：{a}と{b}に、前後からはさまれた'
  },
  webBridge: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '{name}のスキルウェブ：ブリッジ「{node}」がひらいた（{desc}）'
  },
  webSpread: {
    mark: '★', color: 'purple', importance: 'major', se: null,
    text: '{name}の目覚めが、{to}にも伝わった（スキルウェブが進んだ）'
  },
  treeCompleteSeen: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '完全体の{name}が現れた'
  },
  treeComplete: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '{name}が完全体になった……「{node}」'
  },
  advancedLearned: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '{name}はフィニッシュの味を覚え、上位技「{skill}」がひらいた！（この冒険のあいだ）'
  },
  enemySkillLearn: {
    mark: '★', color: 'gold', importance: 'major', se: 'learn',
    text: '{name}は吸収を重ね、「{skill}」を覚えた！'
  },
  heroDamaged: {
    mark: '■', color: 'red', importance: 'minor', se: null,
    text: '{name}の{skill}！ HP -{amount}'
  },
  heroDrained: {
    mark: '◇', color: 'cyan', importance: 'minor', se: null,
    text: '{name}の{skill}！ MP -{amount}'
  },
  heroExpDrained: {
    mark: '◇', color: 'cyan', importance: 'minor', se: null,
    text: '{name}の{skill}！ EXP -{amount}'
  },
  enemyDown: {
    mark: '◇', color: 'white', importance: 'minor', se: null,
    text: '{name}を倒した！ EXP +{exp}'
  },
  heroLevelUp: {
    mark: '▲', color: 'gold', importance: 'major', se: 'learn',
    text: '勇者の力が少し戻った！（+{ups} → Lv{level}）'
  },
  itemSnatched: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '{name}に{item}を奪われた！'
  },
  itemSnatchUsed: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}：{text}'
  },
  temptStreakCaptured: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '誘惑に{n}回続けて乗ってしまい、{name}にそのまま抱かれてしまった'
  },
  temptBind: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: '誘惑に乗った代償：{name}の拘束から抜け出しにくく、深く吸われる（抜け出しても MP は戻らない）'
  },
  condStage5: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{cond}が最終段階 V に……虜の刻印「{special}」が刻まれた'
  },
  boundSpecial: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: '{name}に抱かれたまま、{skill}で吸われた（MP -{mp}・EXP -{exp}）'
  },
  defeatBindShow: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '敗北……{names}に抱きすくめられたまま、絶頂が終わるまで吸われ続ける'
  },
  ultimateUnlocked: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '{name}が最上位技「{skill}」を会得した……'
  },
  expScent: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}が、経験値の{verb}……'
  },
  senseTease: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}は{how}、絶頂が近いのに気づいた……すぐには捕まえず、焦らしてくる'
  },
  sensePack: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: 'もうすぐ絶頂なのを感じ取られた……{names}が、目配せをして集まってくる'
  },
  packJoin: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '目配せした子たちが、そろって抱きついてきた（{n}人）'
  },
  edgeStart: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '絶頂が近いのを感じ取られた……{names}が、経験値を凝縮させるために焦らしてくる'
  },
  edgeCue: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '「せーの♡」……凝縮した経験値（×{condense}）を、みんなでそろって吸いにくる'
  },
  squeezeSense: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '絶頂しかけたのを感じ取られた……みんな、吸うのを止めて構えている'
  },
  squeezeStrike: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: '{name}の「{skill}」で搾り取られた（EXP -{exp}）'
  },
  finisherSteal: {
    mark: '▼', color: 'purple', importance: 'major', se: null,
    text: '{name}の必殺技に、吸い取られた……（{lost}）　{gained}'
  },
  kamoNotice: {
    mark: '◆', color: 'gold', importance: 'minor', se: null,
    text: '{name}が、いいカモを見つけてすり寄ってくる……'
  },
  rubGazeHabitUp: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '擦り付け合いに見とれるほど……「{label}」が深まった（{stage}段）。見とれている間、濃くなりやすく、MP が抜けやすくなる'
  },
  giveUp: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: 'あきらめた……{names}に抱きすくめられて、もう、もがけない'
  },
  edgeHabitUp: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '経験値が濃くなるほど……「{label}」が深まった（{stage}段）。焦らしが長く、早く始まるようになる'
  },
  wallBind: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{label}で捕まった……逃げ場がなく、ひとりひとりが強く吸ってくる（×{mul}）'
  },
  loseHabitCatchUp: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}への負け癖が、まわりの子に追いついた……（{stage}段）'
  },
  loseHabitTaught: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{a}に教わって、{b}への負け癖が深まった……（{stage}段）'
  },
  teachBind: {
    mark: '♡', color: 'gold', importance: 'minor', se: null,
    text: '{a}が{b}に、吸い方を教えている……'
  },
  teachRub: {
    mark: '♡', color: 'gold', importance: 'minor', se: null,
    text: '{a}が{b}に、こすり付けながら教えている……'
  },
  afterRubStart: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '絶頂の余韻で、{names}がこすり合わせて、吸った経験値を分け合いはじめた……'
  },
  afterRubShare: {
    mark: '♡', color: 'gold', importance: 'minor', se: null,
    text: '{a}と{b}が、口移しのように経験値を分け合っている……'
  },
  lureFinisher: {
    mark: '♥', color: 'gold', importance: 'major', se: null,
    text: '自分から、{name}の{skill}を食らいに行ってしまった……'
  },
  lureBack: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}にお願いされて、自分から背中を向けてしまった……後ろから{skill}を受ける'
  },
  edgeMasteryUp: {
    mark: '★', color: 'gold', importance: 'minor', se: null,
    text: '{name}の焦らしが上手くなった……（焦らしの腕前 Lv{level}「{title}」）'
  },
  edgeMasterLead: {
    mark: '♡', color: 'gold', importance: 'minor', se: null,
    text: '「{title}」（Lv{level}）が焦らしを仕切っている……焦らしが長い（×{mul}）'
  },
  edgeTaste: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}は{taste}……{desc}'
  },
  densitySpent: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '濃くなった経験値を、搾り出された……（濃さ {from} → {to}）'
  },
  // ---- 冒険者（味方の NPC）----
  advDanger: {
    mark: '!', color: 'cyan', importance: 'major', se: null,
    text: '{name}が女の子に狙われている！ 助けるには：まわりの女の子を追い払い、{name}のそば（{range} マス以内）で {turns} ターン過ごす（捕まったら、吸っている子を叩くと放す）'
  },
  advMet: {
    mark: '◇', color: 'white', importance: 'minor', se: null,
    text: '冒険者の{name}が居合わせている（女の子には無力。捕まると吸われてしまう）'
  },
  advCaught: {
    mark: '♡', color: 'pink', importance: 'major', se: null,
    text: '{enemy}が、{name}を捕まえた！（吸っている子に攻撃すると、放させられる）'
  },
  weaknessUp: {
    mark: '▼', color: 'purple', importance: 'major', se: 'debuffDown',
    text: '永続デバフ「{label}」+{add}%（いま {pct}%）'
  },
  advDodge: {
    mark: '◇', color: 'cyan', importance: 'minor', se: null,
    text: '{name}は、{enemy}の手をひらりとかわした'
  },
  advJoin: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{enemy}も、{name}に群がった……'
  },
  advFreed: {
    mark: '◇', color: 'white', importance: 'minor', se: null,
    text: '{enemy}が{name}を放した'
  },
  advHit: {
    mark: '・', color: 'white', importance: 'minor', se: null,
    text: '{name}が{enemy}を殴った……が、かすり傷（{dmg}）'
  },
  advEmptied: {
    mark: '▼', color: 'purple', importance: 'major', se: 'debuffDown',
    text: '{name}は、{enemy}に吸い尽くされてしまった……'
  },
  advGone: {
    mark: '・', color: 'white', importance: 'minor', se: null,
    text: '{name}は、ふらふらと去っていった……'
  },
  advFallen: {
    mark: '▼', color: 'purple', importance: 'major', se: 'debuffDown',
    text: '{name}は堕ちて、「{enemy}」になってしまった……（Lv{level}）'
  },
  advAbility: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '{enemy}は「{ability}」を得た（{desc}）'
  },
  advFan: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}は、{idol}に見とれて、ふらふらと寄っていく……'
  },
  advStage: {
    mark: '▲', color: 'gold', importance: 'minor', se: null,
    text: '{name}を吸っている{enemy}が、強くなっていく……（{effect}）'
  },
  eliteGaze: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}と目が合い、魅了されてしまった'
  },
  eliteLastWish: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}の置き土産：甘い香りで MP が {mp} 漏れ、経験値が {density} 濃くなった'
  },
  stairsRevealed: {
    mark: '✦', color: 'gold', importance: 'major', se: null,
    text: 'この階に {turns} ターンいた。次の階段の気配がする（ミニマップに出た）'
  },
  stairsGuide: {
    mark: '✦', color: 'gold', importance: 'major', se: null,
    text: '道しるべ：次の階段の場所が分かる（ミニマップに出た）'
  },
  rareEndure: {
    mark: '♥', color: 'gold', importance: 'major', se: null,
    text: '不屈：倒れるはずの絶頂を、HP 1 でこらえた（この冒険では、もう効かない）'
  },
  stairsCollar: {
    mark: '◎', color: 'pink', importance: 'minor', se: null,
    text: '首輪が、階段のほうへ引っぱる……（階段の場所がミニマップに出た）'
  },
  floorWarn: {
    mark: '⚠', color: 'pink', importance: 'major', se: null,
    text: '甘い気配が濃くなってきた……これ以上この階にいると、危ない（もうすぐ、女の子たちが次々と集まってくる）'
  },
  floorSurge: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '甘い匂いに誘われて、女の子たちが次々と集まりはじめた……'
  },
  bigPursuer: {
    mark: '★', color: 'pink', importance: 'major', se: null,
    text: '来た階段から、{name}が降りてきた。長居した匂いを、たどってきたらしい'
  },
  pursuerArrived: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: 'さっきの階で吸い足りなかった{name}が、匂いを追って降りてきた（前の階で EXP {drained} を吸った子）'
  },
  altarRevealed: {
    mark: '✦', color: 'gold', importance: 'major', se: null,
    text: '祭壇に触れると、この階の姿が頭の中に広がった（地図がすべて出た）'
  },
  parried: {
    mark: '⛉', color: 'gold', importance: 'minor', se: null,
    text: '{name}の手を、受け流した'
  },
  relicCursed: {
    mark: '☠', color: 'pink', importance: 'major', se: null,
    text: '{name}は呪われていた……（{cost}）'
  },
  relicCleansed: {
    mark: '✧', color: 'cyan', importance: 'major', se: null,
    text: '呪いが解けて、{names}が外れた'
  },
  advRescued: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '{name}を助けた。お礼に{gift}をもらい、{name}は地上へ帰っていった'
  },
  densityFinalCharge: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: '残っている経験値の濃さが、ひとところに溜まっていく……'
  },
  densityFinalDrain: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '残っていた経験値の濃さ {density} を、最後にぜんぶ搾り出された（EXP -{amount}）'
  },
  // 大娼館
  brothelFloor: { mark: '♛', color: 'pink', importance: 'major', se: null, text: '「{name}」――{desc}' },
  doorVacant: { mark: '◇', color: 'cyan', importance: 'minor', se: null, text: '空室だった' },
  doorBusy: { mark: '!', color: 'pink', importance: 'major', se: null, text: '接客中の部屋を開けてしまった。{name}たちに気づかれた' },
  doorNominate: { mark: '♥', color: 'pink', importance: 'major', se: null, text: '「指名待ち」の扉を開けてしまった……{name}に見とれて、動けない' },
  bellRung: { mark: '♪', color: 'gold', importance: 'major', se: null, text: '呼び鈴を鳴らした。ボーイさんのお世話：MP +{mp}・チップ {gold}G・階段の場所（{count} 人が気づいた）' },
  mirrorCracked: { mark: '…', color: 'cyan', importance: 'minor', se: null, text: '鏡にひびが入った（もう一度で割れる。弁償 {fee}G）' },
  mirrorBroken: { mark: '✦', color: 'cyan', importance: 'major', se: null, text: '鏡を割った。もう技は跳ね返らない（弁償 {fee}G）' },
  grandMirrorBroken: { mark: '✦', color: 'cyan', importance: 'major', se: null, text: '大きな姿見を割った。この階の鏡がぜんぶ曇った（弁償 {fee}G）' },
  barrierMirrored: { mark: '▦', color: 'purple', importance: 'major', se: null, text: '結界が鏡に映って、{count} マス増えた（その鏡を割れば消える）' },
  climaxFee: { mark: '¥', color: 'pink', importance: 'major', se: null, text: 'お代として {amount}G を取られた' },
  // 強敵・第6弾（battle/combatWave10.js）
  w10: { mark: '♥', color: 'pink', importance: 'major', se: null, text: '{text}' },
  w10minor: { mark: '・', color: 'cyan', importance: 'minor', se: null, text: '{text}' },
  // 看板の攻め（battle/combatSignature.js）
  sigStrikeSet: { mark: '!', color: 'pink', importance: 'major', se: null, text: '{name}の「{label}」。床の予告の外へ！' },
  sigStrikeHit: { mark: '▼', color: 'pink', importance: 'minor', se: null, text: '「{label}」に、つかまった' },
  girlNote: { mark: '♥', color: 'pink', importance: 'normal', se: null, text: '{text}' },   // 女の子ごとのしくみ（battle/girls/*.js）
  sigStrikeDodged: { mark: '✦', color: 'cyan', importance: 'minor', se: null, text: '「{label}」をよけた！' },
  sigTerrainSet: { mark: '◎', color: 'pink', importance: 'major', se: null, text: '{name}の「{label}」（{turns}ターン）' },
  sigSlide: { mark: '💧', color: 'cyan', importance: 'minor', se: null, text: 'ぬるぬる床で、{n}マス滑った' },
  sigSofa: { mark: '♥', color: 'pink', importance: 'minor', se: null, text: '「{label}」に座りこんで、動けない' },
  sigPush: { mark: '»', color: 'pink', importance: 'minor', se: null, text: '{name}に押し出された（{n}マス）' },
  sigWallSlam: { mark: '!', color: 'pink', importance: 'major', se: null, text: '{name}に、壁ドンされた' },
  sigDark: { mark: '●', color: 'purple', importance: 'major', se: null, text: '{name}が、あたりを暗くした（{turns}ターン、遠くの子の予告が見えない）' },
  sigDarkEnd: { mark: '✦', color: 'cyan', importance: 'minor', se: null, text: '暗闇が晴れた' },
  sigDeclare: { mark: '♥', color: 'pink', importance: 'major', se: null, text: '{name}の絶頂の宣言：あと{count}回で、とどめ。叩くか、離れて耐えると抗える' },
  sigDeclareCount: { mark: '♥', color: 'pink', importance: 'minor', se: null, text: '{name}の宣言：あと{left}回' },
  sigDeclareFire: { mark: '♥', color: 'pink', importance: 'major', se: null, text: '{name}の宣言どおりに、いかされた' },
  sigDeclareBroken: { mark: '✦', color: 'cyan', importance: 'major', se: null, text: '{name}の宣言を、はねのけた！' },
  sigFeat: { mark: '♥', color: 'pink', importance: 'major', se: null, text: '{name}が目覚めに近づいた（{n} / {need}）。目覚めると「{power}」' },
  sigCharm: { mark: '♥', color: 'pink', importance: 'minor', se: null, text: '{name}のチャームポイント：{label}' },
  sigPresent: { mark: '♥', color: 'pink', importance: 'major', se: null, text: '{name}が{part}を見せつけてくる（{turns}ターン。叩くと触れてしまう）' },
  edgeSkillHeld: { mark: '♡', color: 'orange', importance: 'minor', se: null, text: '{name}の「{skill}」で焦らされた。いかせてもらえない……（濃さ +{density}）' },
  sigEdgeRelease: { mark: '♥', color: 'pink', importance: 'major', se: null, text: '{name}の焦らしが、一気に解放された' },
  // 強敵の仕掛け（battle/combatGimmick.js）
  gimmickSet: { mark: '!', color: 'pink', importance: 'major', se: null, text: '{name}の「{skill}」！' },
  gimmickFailed: { mark: '…', color: 'cyan', importance: 'minor', se: null, text: '{name}の「{skill}」は、うまくいかなかった' },
  barrierSet: { mark: '▦', color: 'pink', importance: 'major', se: null, text: '{name}が結界を張った（{count}マス・{turns}ターン）。ぶつかると叩いて壊せる' },
  barrierBroken: { mark: '✦', color: 'cyan', importance: 'minor', se: null, text: '結界を壊した！' },
  decoysSpawned: { mark: '✧', color: 'pink', importance: 'major', se: null, text: '{name}が分身した（{count}人）。分身はひと叩きで消える' },
  decoyPopped: { mark: '✦', color: 'cyan', importance: 'minor', se: null, text: '{name}の分身が消えた' },
  zoneSet: { mark: '◎', color: 'pink', importance: 'major', se: null, text: '{name}の「{label}」が広がった（{turns}ターン）' },
  gimmickTraps: { mark: '!', color: 'pink', importance: 'minor', se: null, text: '{name}が床に「{label}」を{count}つ刻んだ' },
  missilesLaunched: { mark: '♥', color: 'pink', importance: 'major', se: null, text: '{name}の投げキッスが{count}つ、追いかけてくる（踏めば消せる）' },
  missilePopped: { mark: '✦', color: 'cyan', importance: 'minor', se: null, text: '投げキッスを払いのけた' },
  gimmickTrapSprung: { mark: '▼', color: 'pink', importance: 'minor', se: null, text: '「{label}」を踏んでしまった…' },
  gimmickDrained: { mark: '▼', color: 'pink', importance: 'minor', se: null, text: '「{label}」に MP を吸われた（MP -{amount}）' },
  silenceStart: { mark: '…', color: 'purple', importance: 'major', se: null, text: '{name}の「しーっ……」。{turns}ターン、敵の予告が見えない' },
  silenceEnd: { mark: '✦', color: 'cyan', importance: 'minor', se: null, text: '静寂が解けた。敵の予告が、また見える' },
  heroSwapped: { mark: '⇄', color: 'pink', importance: 'major', se: null, text: '{name}のいたずらで、{other}と入れ替えられた！' },
  ribbonTied: { mark: '♥', color: 'pink', importance: 'major', se: null, text: '{name}が、まわりの{count}人をリボンで結んだ（技が強くなる）' },
  twinDown: { mark: '!', color: 'gold', importance: 'major', se: null, text: '{name}が倒れた……{turns}ターン以内にもう片方も倒さないと、起こされる' },
  twinRevived: { mark: '▲', color: 'gold', importance: 'major', se: null, text: '{name}が、片割れに起こされて戻ってきた！' },
  chargeWhiff: {
    mark: '»', color: 'cyan', importance: 'major', se: null,
    text: '{name}の「{skill}」を、通り道から外れてかわした。つんのめって動けない'
  },
  areaWhiff: {
    mark: '◎', color: 'cyan', importance: 'minor', se: null,
    text: '{name}の「{skill}」の届く範囲から、外れていた'
  },
  pincerBind: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{a}と{b}に、両側から挟まれた'
  },
  chargeUpStart: {
    mark: '◆', color: 'pink', importance: 'major', se: null,
    text: '{name}が「{skill}」を溜めている（{turns}ターン）。溜めの間に強く叩けば、崩せる'
  },
  chargeUpBroken: {
    mark: '◆', color: 'cyan', importance: 'major', se: null,
    text: '{name}の溜めが崩れた'
  },
  chargeUpMissed: {
    mark: '◆', color: 'cyan', importance: 'minor', se: null,
    text: '{name}の溜めた「{skill}」は、届かなかった'
  },
  alliesCalled: {
    mark: '！', color: 'pink', importance: 'major', se: null,
    text: '{name}が仲間を呼んだ（{count}人）'
  },
  primped: {
    mark: '♪', color: 'pink', importance: 'major', se: null,
    text: '{name}がおめかしした。技が強くなる'
  },
  intentInterrupted: {
    mark: '✦', color: 'cyan', importance: 'minor', se: null,
    text: '{name}の「{what}」を、叩いて止めた'
  },
  enemyFled: {
    mark: '…', color: 'pink', importance: 'major', se: null,
    text: '{name}に逃げきられた。物陰で回復して、また来る'
  },
  enemyCovered: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: '{name}が{ally}をかばった'
  },
  loanOpened: {
    mark: '¥', color: 'gold', importance: 'major', se: null,
    text: '{name}に MP を回復してもらった……{turns}ターン後に、MP {amount} を取り立てられる'
  },
  loanCollected: {
    mark: '¥', color: 'pink', importance: 'major', se: null,
    text: '{name}に MP {amount} を取り立てられた'
  },
  timedArmed: {
    mark: '◷', color: 'pink', importance: 'major', se: null,
    text: '{name}の「{skill}」の印が付いた。{turns}ターン後に発動する（{radius}マスより離れていれば外れる）'
  },
  timedMissed: {
    mark: '◷', color: 'pink', importance: 'minor', se: null,
    text: '{name}の「{skill}」は、離れていたので外れた'
  },
  clingRecatch: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}に追いすがられて、捕まえ直された。今度は抜けにくい'
  },
  counterShowOff: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}に{attr}を見せつけ返され、攻撃を躊躇ってしまった。{attr}が目に焼き付く'
  },
  skillFinish: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}の{skill}が、焦らさずに、そのまま最後まで搾り取る'
  },
  ambushSprung: {
    mark: '！', color: 'pink', importance: 'minor', se: null,
    text: '待ち伏せていた{name}が、飛びついてくる！'
  },
  eliteMeromero: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}の体に触れてしまい……メロメロになった（メロメロボディ）'
  },
  eliteBeckon: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}に手招きされ、1 歩引き寄せられた'
  },
  eliteWarp: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}が、すぐそばに現れた（神出鬼没）'
  },
  eliteShadowStep: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}が、背後へ回り込んだ（影縫い）'
  },
  eliteBlindfold: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}に後ろから目隠しされた……{turns} ターン、まわりしか見えない'
  },
  eliteStairToll: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '階段番の{name}に、引き止められた'
  },
  eliteSoulScent: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}の甘い香りが、あたりに残った（{turns} ターン）'
  },
  soulScentStep: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}の残り香を踏んでしまった……'
  },
  duoMarkUp: {
    mark: '♥', color: 'purple', importance: 'major', se: null,
    text: '二人の連携に、まんまと乗せられた……永続デバフ「{label}」（{stage} 段）：{desc}'
  },
  pursuerElite: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '追いかけてきた{name}は、エリートの力「{trait}」を得ている'
  },
  eliteSeen: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: 'エリート個体の{name}がいる。「{trait}」：{desc}'
  },
  eliteCall: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '{name}の呼び声に、{count}人の女の子が駆けつけてくる'
  },
  advAbsorb: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '{enemy}は、{name}から「{ability}」を吸い取った（{desc}）'
  },
  advWatch: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}が吸われるのに、見入ってしまった……（MP が抜け、経験値が濃くなる。そのあいだも吸われていく）'
  },
  pairGaze: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{a}と{b}のこすり合わせに、見とれてしまった……（こすり合わせが10秒長くなり、MP と経験値が抜けていく）'
  },
  pairJoin: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: '{name}も、こすり合わせに加わった（{n}人）{same}'
  },
  boundBindSkill: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: '{name}が拘束したまま「{skill}」を重ねてきた……{effect}'
  },
  heroCombo: {
    mark: '★', color: 'gold', importance: 'minor', se: null,
    text: '連撃発生！ もう一度動ける（{n}連撃）'
  },
  heroComboStop: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: 'チャームポイントに触れてしまい、連撃が止まった'
  },
  deliberateCharmed: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}の技に{n}回続けてわざと当たり、魅了されて動けなくなった'
  },
  boundTouched: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '拘束されたまま、{name}の{attr}に自分から触れてしまった（{n}回目）'
  },
  pairAttrEffect: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: '{a}と{b}の{act}：{effect}'
  },
  encoreAccepted: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}のおかわりの誘いに……また、抱かれにいってしまった'
  },
  encoreRefused: {
    mark: '◇', color: 'white', importance: 'minor', se: null,
    text: '{name}のおかわりの誘いを断った'
  },
  inviteRefused: {
    mark: '◇', color: 'white', importance: 'minor', se: null,
    text: '{name}の誘いを、やり過ごした（このターンは、もう誘ってこない）'
  },
  inviteChain: {
    mark: '▼', color: 'pink', importance: 'minor', se: null,
    text: '誘いの連鎖 {n}回目：見せつけが来やすく、誘いが長く、代償も重くなった'
  },
  charmTier: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}！ {attrs}ばかり何人にも責められている……（{attrs}から吸われる量 ×{mul}）'
  },
  stumble: {
    mark: '▼', color: 'purple', importance: 'minor', se: null,
    text: '足がもつれて転んだ……（経験値 -{amount}）'
  },
  mockRub: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '{a}と{b}が、目の前でこすり合わせ始めた……（なめられている）'
  },
  critical: {
    mark: '★', color: 'pink', importance: 'major', se: null,
    text: 'クリティカル！ {name}の「{skill}」が深く刺さった……'
  },
  backAttack: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '{name}に背後から「{skill}」！ 体勢を崩された……'
  },
  expExhausted: {
    mark: '■', color: 'purple', importance: 'major', se: null,
    text: '{name}に、経験値をすべて吸い尽くされた……（レベル1・経験値0）'
  },
  showOffTouched: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}の誘いに乗って、{attr}に触れてしまった……'
  },
  showOff: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}が{attr}を見せつけてきた……目が離せない'
  },
  pairHeat: {
    mark: '▼', color: 'pink', importance: 'minor', se: null,
    text: '{a}と{b}の熱が伝わって、まわりの{n}人も寄ってくる……'
  },
  twinResonance: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '{name}どうしが共鳴した……（双子の共鳴 {n}段・吸われる量が増える）'
  },
  weakShared: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '{a}と{b}が、あなたの弱点（{attr}）を教え合った……'
  },
  kamoRumor: {
    mark: '▼', color: 'pink', importance: 'minor', se: null,
    text: '{a}が{b}に「あの人はカモ」と吹き込んだ'
  },
  selfPressLocked: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '自分から{name}に溺れて、もう離れられない……（絶頂するまで）'
  },
  selfPress: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: '自分から、{name}に押し付けてしまった……'
  },
  baseUpgradeDrained: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '{name}に「{upgrade}」を吸われた……（{from} → {to}段）'
  },
  mpZeroCaptured: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: 'MP が尽き、{name}に捕まった……'
  },
  charmTouched: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}の{attr}に、触れてしまった……'
  },
  gazeLocked: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: '{name}から、目が離せない……'
  },
  gearTouch: {
    mark: '♥', color: 'pink', importance: 'minor', se: null,
    text: '{item}のせいで、{name}の{attr}に手が吸い寄せられた……'
  },
  touchPenalty: {
    mark: '▼', color: 'purple', importance: 'minor', se: 'debuffDown',
    text: '{name}に触れてしまった…（{effect}）'
  },
  levelLeakUp: {
    mark: '▼', color: 'purple', importance: 'major', se: 'debuffDown',
    text: 'レベル漏れ癖が深まった…（{stage}段）経験値が漏れやすくなる'
  },
  stunned: {
    mark: '■', color: 'yellow', importance: 'minor', se: null,
    text: '体がしびれて動けない…'
  },
  allyHeal: {
    mark: '◇', color: 'cyan', importance: 'minor', se: 'learn',
    text: '{ally}の回復！ HP +{amount}'
  },
  mpEmpty: {
    mark: '■', color: 'red', importance: 'minor', se: null,
    text: 'MPが尽きかけている…'
  },
  heroDefeated: {
    mark: '■', color: 'red', importance: 'major', se: 'debuffDown',
    text: '主人公は倒れた…（{name}の{skill}）'
  },
  idolConfidence: {
    mark: '▲', color: 'gold', importance: 'minor', se: null,
    text: '{name}は自信をつけた…（★{stage}）'
  },
  absorbEvolve: {
    mark: '▲', color: 'gold', importance: 'major', se: 'enemyGrow',
    text: '{name}の吸い方がうまくなった…（吸収進化 {stage}段）'
  },
  weakLearn: {
    mark: '♥', color: 'purple', importance: 'major', se: null,
    text: '{name}は、盗めた弱点を覚えた…（{count}つ）'
  },
  charmChain: {
    mark: '▼', color: 'pink', importance: 'major', se: null,
    text: '{name}の魅了が連鎖した…（集中力低下・脱力・魔力漏出）'
  },
  gazeReset: {
    mark: '◇', color: 'white', importance: 'minor', se: null,
    text: '目を逸らして、視線ロックが解けた'
  },
  gazeLockMax: {
    mark: '!', color: 'pink', importance: 'major', se: null,
    text: '{name}から目が離せない……動けない！'
  },
  memoryFaceAway: {
    mark: '♥', color: 'purple', importance: 'major', se: null,
    text: '{name}は、あなたが顔を逸らす癖を覚えた…'
  },
  giveMp: {
    mark: '♥', color: 'purple', importance: 'major', se: null,
    text: '{name}に、自分から魔力を差し出した…（-{amount}）'
  },
  sweetDeal: {
    mark: '▼', color: 'purple', importance: 'major', se: 'debuffDown',
    text: '{name}との甘い取引…その場で楽になった代わりに、お尻に弱くなった（{from}% → {to}%）'
  },
  pressureUp: {
    mark: '▼', color: 'purple', importance: 'minor', se: null,
    text: '{name}の重圧が増していく…（{stage}段）'
  },
  acceptGrow: {
    mark: '▲', color: 'gold', importance: 'major', se: 'enemyGrow',
    text: '{name}は、自分から受け入れてもらえて成長した…'
  },
  memoryEscape: {
    mark: '♥', color: 'purple', importance: 'major', se: null,
    text: '{name}は、逃げたことを覚えた…（次は、もっと抜け出しにくい）'
  },
  memoryLearn: {
    mark: '♥', color: 'purple', importance: 'major', se: null,
    text: '{name}は、逃げ方を覚えた…（同じ逃げ方は効きにくくなる）'
  },
  memoryKamo: {
    mark: '♥', color: 'purple', importance: 'major', se: null,
    text: '{name}に「カモ」認定された…（おねだりが増える）'
  },
  memoryGiveUp: {
    mark: '♥', color: 'purple', importance: 'major', se: null,
    text: '{name}は、あなたが諦めたことを覚えた…'
  },
  maidCall: {
    mark: '!', color: 'pink', importance: 'major', se: null,
    text: '{name}の呼び鈴で、メイドたちが集まってくる…（{count}人）'
  },
  rangedAccept: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}の誘惑に引き寄せられていく…'
  },
  goldGain: {
    mark: '◇', color: 'gold', importance: 'minor', se: null,
    text: '{amount}G を手に入れた（所持金 {total}G）'
  },
  goldStolen: {
    mark: '▼', color: 'gold', importance: 'major', se: null,
    text: '{name}にお金を盗まれた…（-{amount}G）'
  },
  itemStolen: {
    mark: '▼', color: 'gold', importance: 'major', se: null,
    text: '{name}に「{item}」を盗まれた…（行商ちゃんの店で買い戻せる）'
  },
  tribute: {
    mark: '♥', color: 'gold', importance: 'major', se: null,
    text: '{name}に {amount}G を貢いだ…（累計 {total}G）'
  },
  gearMelted: {
    mark: '▼', color: 'purple', importance: 'major', se: null,
    text: '{name}に「{item}」を溶かされてしまった…'
  },
  burstMocked: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}のふつうの攻撃で、暴発してしまった……女の子たちに、なめられている（{turns} ターン：焦らしが増え、焦らしの最中は抜けられない）'
  },
  burstMockEnd: {
    mark: '◇', color: 'cyan', importance: 'normal', se: null,
    text: 'なめられていた空気が、少し落ち着いた'
  },
  floorTrapGood: {
    mark: '✦', color: 'cyan', importance: 'major', se: null,
    text: '{label}：{text}'
  },
  floorTrapBad: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: 'トラップ「{label}」：{text}'
  },
  itemUsed: {
    mark: '◇', color: 'cyan', importance: 'minor', se: null,
    text: '{item}を使った。{text}'
  },
  amuletBlock: {
    mark: '★', color: 'cyan', importance: 'major', se: null,
    text: '身代わりのお守りが、吸い上げを防いでくれた！'
  },
  stackedFallUp: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '永続デバフが {count} 個重なって、堕落が深まった（重なる堕落 {stage}段：吸われる経験値 ×{mul}）'
  },
  densityHalfSpent: {
    mark: '♡', color: 'pink', importance: 'major', se: null,
    text: '暴発して……出し切れなかった。濃さが半分残っている（{from} → {to}）。MP も半分しか戻らない'
  },
  soloGazeStart: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}の「{skill}」に見とれて……触れられてもいないのに、果ててしまった'
  },
  soloBurstStart: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '焦らされて溜まっていたものが、{name}の前で暴発した……'
  },
  condensedEscape: {
    mark: '♡', color: 'pink', importance: 'major', se: null,
    text: '焦らされたまま逃げた……溜まったものが、まだ残っている（何かが当たると暴発する）'
  },
  soloSceneStart: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}の「{skill}」で、MP が尽きた……'
  },
  choiceShrugged: {
    mark: '◇', color: 'white', importance: 'minor', se: null,
    text: '{name}の誘いを、振り払った'
  },
  temptSulk: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}はすねてしまった。もう誘ってこない'
  },
  dreamShift: {
    mark: '☾', color: 'pink', importance: 'minor', se: null,
    text: '夢がゆらいだ……通路の形が変わった'
  },
  neonGaze: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: 'ネオン看板の{attr}に見とれた……{attr}の耐性 -{n}（{turns} ターン）。看板の下に、お金が落ちていた'
  },
  toutRefuse: {
    mark: '・', color: 'pink', importance: 'minor', se: null,
    text: '{name}の誘いを断った。後ろ髪を引かれる……MP -{mp}'
  },
  toutFollow: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{name}について、夜の店に入ってしまった……'
  },
  merchantRestore: {
    mark: '▲', color: 'gold', importance: 'major', se: null,
    text: '行商ちゃんが、吸われた力を呼び戻してくれた（+{levels} → Lv{level}）'
  },
  merchantHere: {
    mark: '◇', color: 'gold', importance: 'minor', se: null,
    text: 'どこかから、行商ちゃんの呼び声が聞こえる…「いらっしゃいませ♪」'
  },
  pairWatched: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{a}と{b}から、目が離せない……'
  },
  pairStart: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{a}と{b}が、{act}を始めた…（{sec}秒で絆が結ばれる）'
  },
  pairStage1: {
    mark: '▲', color: 'gold', importance: 'major', se: 'enemyGrow',
    text: '{a}と{b}の能力が上がった！（Lv+{gain}）'
  },
  pairStage2: {
    mark: '▲', color: 'gold', importance: 'major', se: null,
    text: '{a}と{b}の、こすり合わせた部位の技が強化された'
  },
  pairShareHabit: {
    mark: '▼', color: 'purple', importance: 'major', se: 'debuffDown',
    text: '{a}と{b}が負け癖を共有した…（{names}：{stage}段）'
  },
  pairComplete: {
    mark: '★', color: 'pink', importance: 'major', se: null,
    text: '{a}と{b}が絆を結んだ！ ユナイト攻撃「{skill}」を使ってくる'
  },
  pairInterrupted: {
    mark: '◇', color: 'white', importance: 'minor', se: null,
    text: '{a}と{b}のこすり合わせを止めた'
  },
  densityBound: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '「{label}」まで濃くなった経験値を、{name}に捕まえられた……（濃さ {density}）'
  },
  densityMurmur: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '{name}が、濃い経験値の匂いに気づいた……'
  },
  floorTheme: {
    mark: '◆', color: 'gold', importance: 'major', se: null,
    text: '特別な階「{name}」……{desc}'
  },
  floorResistDrop: {
    mark: '▼', color: 'pink', importance: 'minor', se: null,
    text: 'この階では、{attr}の耐性が {n} 下がっている……'
  },
  floorResistRecover: {
    mark: '◆', color: 'gold', importance: 'major', se: null,
    text: '{attr}の階を抜けた。{attr}への弱さが {n}% 浅くなった'
  },
  floorEdgeRelief: {
    mark: '◆', color: 'gold', importance: 'major', se: null,
    text: '寸止めの回廊を抜けた。焦らしへの弱さが浅くなった（いま {stage}%）'
  },
  floorMarkRp: {
    mark: '◆', color: 'gold', importance: 'major', se: null,
    text: '必殺技の印を踏んだぶん、雪辱ポイント +{n}'
  },
  floorLureMark: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '印を踏んだ……{name}が駆け寄ってくる'
  },
  casinoSpin: {
    mark: '◆', color: 'gold', importance: 'minor', se: null,
    text: 'ルーレット：{text}'
  },
  comboCodex: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '組み合わせ技の試練：「{name}」の二人を倒した{first}。雪辱ポイント +{rp}'
  },
  dojoTeach: {
    mark: '♡', color: 'gold', importance: 'minor', se: null,
    text: '{senior}に教わって、{junior}が強くなった（Lv{level}）'
  },
  darkSmell: {
    mark: '♡', color: 'pink', importance: 'minor', se: null,
    text: '暗闇の中で、{name}が濃い匂いに気づいた……'
  },
  lureCombo: {
    mark: '♥', color: 'gold', importance: 'major', se: null,
    text: '自分から、{a}と{b}の間に飛び込んでしまった……'
  },
  comboFinish: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '「{skill}」で、二人がかりで搾られた……（MP -{mp}・経験値 -{exp}・濃さ +{density}）'
  },
  uniteAttack: {
    mark: '♥', color: 'pink', importance: 'major', se: null,
    text: '{a}と{b}の{label}「{skill}」！'
  },
  climaxStartDrain: {
    mark: '♥', color: 'purple', importance: 'major', se: null,
    text: '絶頂の瞬間、経験値がまとめて吸い上げられた…（-{amount}）'
  },
  climaxStart: {
    mark: '■', color: 'red', importance: 'major', se: null,
    text: '限界を超えた… 意識が白く染まっていく（HP -{hpLoss}）'
  },
  climaxExtend: {
    mark: '■', color: 'red', importance: 'minor', se: null,
    text: '拘束が増え、絶頂が長引く…（+{addSec}秒）'
  },
  climaxEnd: {
    mark: '◇', color: 'cyan', importance: 'major', se: null,
    text: '絶頂が終わり、拘束が解けた。MPが戻った（余韻 {turns}ターン）'
  },
  afterglowEnd: {
    mark: '◇', color: 'white', importance: 'minor', se: null,
    text: '余韻が引いていく…'
  },
  autoGuard: {
    mark: '◇', color: 'cyan', importance: 'minor', se: null,
    text: '余韻で身体が反応し、{name}の拘束を振りほどいた！'
  },
  priestBuff: {
    mark: '◇', color: 'cyan', importance: 'minor', se: 'learn',
    text: '{ally}の加護！「{buff}」（{turns}ターン）'
  },
  // ---- 追加キャラ・第3弾 ----
  thiefSteal: {
    mark: '◆', color: 'gold', importance: 'minor', se: null,
    text: '{name}に、雪辱ポイントを {amount} 盗まれた…（盗まれた分 {loot}）'
  },
  thiefReturn: {
    mark: '◆', color: 'gold', importance: 'major', se: null,
    text: '{name}を倒して、雪辱ポイントを {amount} 取り返した！'
  },
  nurseHeal: {
    mark: '＋', color: 'cyan', importance: 'minor', se: null,
    text: '{name}の治療で、MP が {amount} 回復した…（このあと、吸われる）'
  },
  apprenticeUp: {
    mark: '▲', color: 'gold', importance: 'major', se: null,
    text: '{name}は自信をつけた…（{label}）'
  },
  apprenticeDown: {
    mark: '▽', color: 'pink', importance: 'minor', se: null,
    text: '{name}は、少し自信をなくした…'
  },
  fallDecay: {
    mark: '▽', color: 'cyan', importance: 'minor', se: null,
    text: '甘い熱が少し醒めた……堕ち度「{name}」（{points} 点）'
  },
  runSkillOffer: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '敵を {kills} 体倒した！ この冒険だけの技能を選べる'
  },
  runSkillGet: {
    mark: '★', color: 'gold', importance: 'major', se: null,
    text: '技能「{name}」を身につけた（{stack}）'
  },
  runSkillSkip: {
    mark: '・', color: 'white', importance: 'minor', se: null,
    text: '技能は選ばなかった'
  },
  runSkillRestore: {
    mark: '↺', color: 'gold', importance: 'major', se: null,
    text: 'レベルと経験値が、入ったときの状態（Lv{level}）に戻った'
  },
  entrySkill: {
    mark: '✦', color: 'gold', importance: 'major', se: 'skillBuff',
    text: '夢の入り口で、スキル「{name}」を思い出した'
  },
  skillUse: {
    mark: '✦', color: 'cyan', importance: 'minor', se: null,
    text: 'スキル「{name}」！（次まで {cd} ターン）'
  },
  heroMagic: {
    mark: '✦', color: 'cyan', importance: 'minor', se: null,
    text: '魔法の矢！ {name}に {dmg} ダメージ（次まで {cd} ターン）'
  },
  flowerScent: {
    mark: '✿', color: 'pink', importance: 'minor', se: null,
    text: '花畑の甘い香り……MP +{mp}・濃さ +{density}（香りに気づいた子 {lured}）'
  },
  apprenticeFumble: {
    mark: '・', color: 'pink', importance: 'minor', se: null,
    text: '{name}は、技を失敗した'
  }
};

// 敵のセリフ（仮。8.4 に従い、作者と相談して差し替える）
export const TAUNT_LINES = {
  markFamiliar: ['また来たの？ 慣れてきちゃったわね♡', 'あなたの動き、だいたい分かってきたわ'],
  markKnowing: ['もう全部お見通しよ♡', '次はどうやって負けたいの？'],
  rememberUse: ['この前みたいに、してあげる♡', 'あれ、気に入ったでしょ？']
};

export function formatLog(kind, params = {}) {
  const def = LOG_KINDS[kind];
  if (!def) throw new Error(`未定義のログ種別です: ${kind}`);
  return def.text.replace(/\{(\w+)\}/g, (_, key) => String(params[key] ?? '？'));
}
