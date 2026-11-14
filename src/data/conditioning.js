// File: src/data/conditioning.js
// 主人公の「蓄積デバフ」（v4）と「一時状態」の定義。数値は balance.js の conditioning。
//
// 蓄積デバフ（CONDITIONS）
//   敵の技を受けるたびにゲージが増える。warnAt で前兆、onsetAt で発症（onsetStatus を付与）、
//   dangerAt 以上が危険域。異なる階で permanentOnsets 回発症すると、永続段階（I〜IV）が1つ進む。
//   boost: ゲージが発症域にある間、source の敵から受けるドレインと脱出必要数が増える。
//
// 一時状態（STATUSES）
//   mult: 倍率（evade 回避率 / escapeNeed 脱出必要数 / drainTaken 受けるドレイン）
//   stun: 付与時に主人公の行動を失わせるターン数
//   graceTurns: 解除後、同じ状態にかからない猶予（無限拘束の防止）
//   backBind: 拘束が背面拘束になる（attrs の属性の拘束だけ）
//   consumeOnBind: 次の拘束で使い切る
export const CONDITIONS = {
  temptHabit: {
    name: '誘惑癖',
    source: 'kitten',
    color: '#ff4fa3',
    onsetStatus: 'careless',
    onsetTurns: 3,
    boost: { drain: 0.05, escape: 0.04 },
    hint: '挑発を拒否して身構えると防げる'
  },
  pinkDrunk: {
    name: '桃色酔い',
    source: 'blackRibbon',
    color: '#ff7ec4',
    onsetStatus: 'charmed',
    onsetTurns: 1,
    boost: { drain: 0.06, escape: 0.03 },
    hint: '吐息を横へ避けると防げる'
  },
  hipPressure: {
    name: '尻圧慣れ',
    source: 'pinkFox',
    color: '#ff7fb0',
    onsetStatus: 'offBalance',
    onsetTurns: 2,
    boost: { drain: 0.04, escape: 0.06 },
    hint: '足場を確保して押し返すと防げる'
  },

  // ---- 前半9体 ----
  thiefMark: {
    name: 'スリの刻印', source: 'thiefGirl', color: '#ff7ab8',
    onsetStatus: 'exposed', onsetTurns: 3, boost: { drain: 0.05, escape: 0.03 },
    hint: '向きを切り替え、壁を背にすると防げる'
  },
  heartCaptive: {
    name: 'ハートの虜', source: 'mikuGirl', color: '#ff6fb0',
    onsetStatus: 'charmed', onsetTurns: 1, boost: { drain: 0.06, escape: 0.04 },
    hint: '投げキッスは横へ避ける。射線を切ると溜まらない'
  },
  cantRefuse: {
    name: 'お願い断れない癖', source: 'pleadingBunny', color: '#ff8fc4',
    onsetStatus: 'hesitant', onsetTurns: 2, boost: { drain: 0.05, escape: 0.03 },
    hint: 'お願いはきっぱり断って、距離を取り直す'
  },
  falseRelief: {
    name: '偽りの安心', source: 'angelGirl', color: '#ff9fd0',
    onsetStatus: 'falseBlessing', onsetTurns: 3, boost: { drain: 0.05, escape: 0.04 },
    hint: '祝福は断って身構える。回復に見えても受けない'
  },
  boneless: {
    name: '骨抜き癖', source: 'blondeBunny', color: '#ff5c9d',
    onsetStatus: 'limp', onsetTurns: 3, boost: { drain: 0.06, escape: 0.05 },
    hint: '正面に立たず、視線を切って下がる'
  },
  clingy: {
    name: '密着慣れ', source: 'blueHairGal', color: '#ff7ab8',
    onsetStatus: 'weakened', onsetTurns: 3, boost: { drain: 0.04, escape: 0.06 },
    hint: '気を引き締めて、密着される前に間合いを取る'
  },
  submission: {
    name: '審判への屈服', source: 'darkSister', color: '#e0479a',
    onsetStatus: 'obedient', onsetTurns: 3, boost: { drain: 0.05, escape: 0.05 },
    hint: 'カウントは集中して中断する。ゼロになる前に抜け出す'
  },
  drowsy: {
    name: '眠気', source: 'dreamLady', color: '#ffa6cf',
    onsetStatus: 'asleep', onsetTurns: 2, boost: { drain: 0.06, escape: 0.04 },
    hint: '子守唄は耳を塞いで身構える。長く足止めされる場所を避ける'
  },
  chased: {
    name: '追われ癖', source: 'kissHunter', color: '#ff4f9a',
    onsetStatus: 'marked', onsetTurns: 4, boost: { drain: 0.05, escape: 0.03 },
    hint: 'マーキングは横へ避ける。遮蔽物で射線を切る'
  },

  // ---- 後半9体 ----
  ladyCareless: {
    name: '上品な油断癖', source: 'littleDevilLady', color: '#ff6fae',
    onsetStatus: 'careless', onsetTurns: 3, boost: { drain: 0.05, escape: 0.05 },
    hint: '誘いに乗らず、慎重に構えて間合いを保つ'
  },
  pampered: {
    name: '甘え癖', source: 'pamperingLady', color: '#ff9ccb',
    onsetStatus: 'dependent', onsetTurns: 3, boost: { drain: 0.05, escape: 0.06 },
    hint: '甘やかしは断って踏みとどまる'
  },
  chargeFear: {
    name: '突進恐怖', source: 'powerBunny', color: '#ff6f9f',
    onsetStatus: 'flinch', onsetTurns: 2, boost: { drain: 0.05, escape: 0.04 },
    hint: '予告線から横へ離れる。正面で受け止めない'
  },
  manaLeakBody: {
    name: '魔力漏れ体質', source: 'silverFoxMaid', color: '#ff8cc0',
    onsetStatus: 'manaLeak', onsetTurns: 4, boost: { drain: 0.06, escape: 0.03 },
    hint: '漏出を放置しない。回収の前に距離を取る'
  },
  pressureHabit: {
    name: '圧負け癖', source: 'velvetBunny', color: '#ff3f8e',
    onsetStatus: 'cornered', onsetTurns: 3, boost: { drain: 0.05, escape: 0.06 },
    hint: '広い場所へ誘導し、押し込まれる前に側面へ回る'
  },
  whisperWeak: {
    name: '囁きへの弱さ', source: 'whisperDevil', color: '#ff8fbf',
    onsetStatus: 'unfocused', onsetTurns: 3, boost: { drain: 0.06, escape: 0.05 },
    hint: '囁きは耳を塞いで遮る。集中を立て直してから戦う'
  },
  weakSpot: {
    name: '妖手の弱点', source: 'demonicChinaGirl', color: '#ff3fa0',
    onsetStatus: 'weakExposed', onsetTurns: 4, boost: { drain: 0.06, escape: 0.05 },
    hint: '挑発は聞き流して距離を取る。盗取の予備動作を見たら離れる'
  },
  sakuraFall: {
    name: '後追い癖', source: 'sakuraEnchantress', color: '#ff9fc6',
    onsetStatus: 'corrupted', onsetTurns: 4, boost: { drain: 0.07, escape: 0.05 },
    hint: '振り向かれたら目をそらして立ち止まる。焼き付いた残像は、長期戦の前に清める'
  },
  trapHabit: {
    name: '罠踏み癖', source: 'tricksterDevil', color: '#ff2f8f',
    onsetStatus: 'offBalance', onsetTurns: 3, boost: { drain: 0.05, escape: 0.05 },
    hint: '足元の魔法陣を見て迂回する。うそ泣きには近寄らない'
  },

  // ---- 追加18体・前半8体 ----
  fatigue: {
    name: '疲弊', source: 'blondeMaid', color: '#ffd36b',
    onsetStatus: 'exhausted', onsetTurns: 3, boost: { drain: 0.05, escape: 0.06 },
    hint: 'メイドが集まる前に倒す。催促には立ち止まらず身構える'
  },
  defeatDependence: {
    name: '敗北依存', source: 'sweetBunny', color: '#ff9fd0',
    onsetStatus: 'charmed', onsetTurns: 1, boost: { drain: 0.07, escape: 0.04 },
    hint: '一度負けた相手ほど危ない。「もう少しだけ」は横へ避ける'
  },
  possessionMark: {
    name: '独占の刻印', source: 'yandereGirl', color: '#d0306a',
    onsetStatus: 'obedient', onsetTurns: 3, boost: { drain: 0.05, escape: 0.08 },
    hint: '逃げるほど覚えられる。逃げ切れないなら、最初から近づかない'
  },
  serviceHabit: {
    name: '奉仕慣れ', source: 'littleDevilMaid', color: '#ff7ab8',
    onsetStatus: 'obedient', onsetTurns: 2, boost: { drain: 0.06, escape: 0.05 },
    hint: 'ご褒美は受け取らない。囁かれたら、もがく回数を増やす'
  },
  jiangshiCling: {
    name: '甘え上手', source: 'jiangshiGirl', color: '#ff6f9f',
    onsetStatus: 'dependent', onsetTurns: 3, boost: { drain: 0.06, escape: 0.06 },
    hint: '抱きつきは振りほどく。同じ逃げ方は覚えられていく'
  },
  begWeakness: {
    name: 'おねだり耐性低下', source: 'silverDevil', color: '#c9d6ff',
    onsetStatus: 'tempted', onsetTurns: 3, boost: { drain: 0.06, escape: 0.04 },
    hint: '一度でもお願いを聞くと「カモ」にされる。最初が肝心'
  },
  helplessness: {
    name: '無力感', source: 'expressionlessSuccubus', color: '#a58cff',
    onsetStatus: 'weakened', onsetTurns: 3, boost: { drain: 0.05, escape: 0.07 },
    hint: '抵抗をやめるたびに覚えられる。足払いは横へ避ける'
  },
  careDependence: {
    name: 'お世話依存', source: 'sweetCatMaid', color: '#ff8fb8',
    onsetStatus: 'dependent', onsetTurns: 3, boost: { drain: 0.07, escape: 0.06 },
    hint: 'お世話は自分でやると断る。依存が溜まるほど休憩時間が危ない'
  },

  // ---- 追加18体・後半10体（elite）----
  charmSeal: {
    name: '魅了刻印', source: 'demonicLady', color: '#ff3fa0',
    onsetStatus: 'charmed', onsetTurns: 1, boost: { drain: 0.08, escape: 0.05 },
    hint: '魅了されたまま近づかない。連鎖は魅了が切れるまで続く'
  },
  weakExposure: {
    name: '弱点露呈', source: 'mischievousDevil', color: '#ff5fa8',
    onsetStatus: 'weakExposed', onsetTurns: 3, boost: { drain: 0.08, escape: 0.04 },
    hint: '診断の囁きを避ける。弱点を教わるほど、経験値を直接盗まれる'
  },
  gazeNailed: {
    name: '視線釘付け', source: 'shyIdol', color: '#ff7ac0',
    onsetStatus: 'slowed', onsetTurns: 3, boost: { drain: 0.07, escape: 0.05 },
    hint: 'ビームは射線を切る。自信をつけさせるほど強くなる'
  },
  selfRuin: {
    name: '自滅癖', source: 'corruptionLady', color: '#c070ff',
    onsetStatus: 'corrupted', onsetTurns: 3, boost: { drain: 0.08, escape: 0.06 },
    hint: '甘い取引は、その場だけ楽になる罠。断れば何も失わない'
  },
  manaAbsorbHabit: {
    name: '魔力吸収癖', source: 'pinkSuccubus', color: '#d070ff',
    onsetStatus: 'manaLeak', onsetTurns: 4, boost: { drain: 0.1, escape: 0.04 },
    hint: '吸わせるほど吸い方がうまくなる。魔力漏出は早めに止める'
  },
  gazeDependence: {
    name: '視線依存', source: 'curvyLittleDevil', color: '#ff4f8a',
    onsetStatus: 'feinted', onsetTurns: 3, boost: { drain: 0.07, escape: 0.06 },
    hint: '振り返りから目を逸らすと、視線ロックが解ける'
  },
  manaTribute: {
    name: '魔力献上癖', source: 'bluePrincess', color: '#8fb8ff',
    onsetStatus: 'dependent', onsetTurns: 3, boost: { drain: 0.08, escape: 0.05 },
    hint: '拘束が長いほど丁寧に吸われる。一度で抜け出す'
  },
  resistDrain: {
    name: '抵抗消耗', source: 'blackSister', color: '#8a2d6e',
    onsetStatus: 'cowed', onsetTurns: 3, boost: { drain: 0.06, escape: 0.08 },
    hint: '重圧は時間とともに増す。抵抗をやめず、早く抜ける'
  },
  backFear: {
    name: '背面恐怖', source: 'silverBunny', color: '#d6e2f0',
    onsetStatus: 'backExposed', onsetTurns: 3, boost: { drain: 0.07, escape: 0.06 },
    hint: '背中を見せない。回り込まれたら向き直る'
  },
  faceLock: {
    name: '顔そらし不能', source: 'assertiveMaid', color: '#ff8fc4',
    onsetStatus: 'feinted', onsetTurns: 3, boost: { drain: 0.07, escape: 0.05 },
    hint: '顔を逸らすほど覚えられる。視線誘導の予備動作で離れる'
  },
  // ---- 追加キャラ（オリジナル）----
  stickyFingers: {
    name: 'おてて癖', source: 'amaamaOtete', color: '#e8406a',
    onsetStatus: 'handLed', onsetTurns: 3, boost: { drain: 0.08, escape: 0.04 },
    hint: '手をつなぐ誘いは断る。指先の連打は、横へ避ける'
  },
  pamperedMelt: {
    name: '甘やかされ癖', source: 'muniMuni', color: '#f0c8e0',
    onsetStatus: 'dependent', onsetTurns: 3, boost: { drain: 0.07, escape: 0.06 },
    hint: '「お休みになりませんか」は断る。甘えるほど、離れられなくなる'
  },
  irritation: {
    name: 'イライラ癖', source: 'cosplayer', color: '#ff5a6e',
    onsetStatus: 'fretful', onsetTurns: 3, boost: { drain: 0.08, escape: 0.05 },
    hint: '挑発は聞き流す。イライラしていると、経験値が一気に煮詰められて、大きく吸われる'
  },
  techSwamp: {
    name: 'テク沼', source: 'chapatsuJD', color: '#ffa07a',
    onsetStatus: 'tempted', onsetTurns: 2, boost: { drain: 0.08, escape: 0.05 },
    hint: '「試してみる？」は断る。谷間プレスの予備動作で、横へ逃げる'
  },
  // ---- 追加キャラ・第2弾 ----
  witchTaste: {
    name: '味見され癖', source: 'majo', color: '#b88cff',
    onsetStatus: 'manaLeak', onsetTurns: 3, boost: { drain: 0.08, escape: 0.04 },
    hint: '「味見させて？」は断る。魔力が漏れている間は、吐息の呪文から離れる'
  },
  danceSpell: {
    name: '踊りの虜', source: 'odoriko', color: '#e0b04f',
    onsetStatus: 'gazeLocked', onsetTurns: 3, boost: { drain: 0.07, escape: 0.05 },
    hint: '踊りの誘いは目を伏せる。見とれている間に、こね腰が来る'
  },
  custodyHabit: {
    name: '取り調べ癖', source: 'teisatu', color: '#4f7bff',
    onsetStatus: 'obedient', onsetTurns: 3, boost: { drain: 0.08, escape: 0.05 },
    hint: '職務質問には従わない。服従している間のボディチェックは、とても重い'
  },
  galDistance: {
    name: '距離感バグ', source: 'tia', color: '#ffb0d0',
    onsetStatus: 'careless', onsetTurns: 3, boost: { drain: 0.07, escape: 0.05 },
    hint: '写真の誘いは一歩下がる。油断していると、ゼロ距離ぱふぱふで大きく吸われる'
  },
  hipDelivery: {
    name: 'もちもち尻の虜', source: 'yellowHip', color: '#ffd23f',
    onsetStatus: 'cornered', onsetTurns: 3, boost: { drain: 0.08, escape: 0.05 },
    hint: '壁際に寄らない。圧迫されている間のヒップドロップは、とても重い'
  },
  // ---- 追加キャラ・第3弾 ----
  bloodThirst: {
    name: '吸血され癖', source: 'silverBob', color: '#d0304a',
    onsetStatus: 'bitten', onsetTurns: 3, boost: { drain: 0.08, escape: 0.04 },
    hint: '「いただいてもよろしいですか？」は断る。吸血の印がある間は、胸に近づかない'
  },
  whipTraining: {
    name: '鞭の躾け', source: 'whipDemoness', color: '#8a2dbe',
    onsetStatus: 'whipped', onsetTurns: 3, boost: { drain: 0.07, escape: 0.06 },
    hint: '跪かない。鞭の跡がある間の爪と胸の挟み責めは、とても重い'
  },
  fangTease: {
    name: 'からかわれ癖', source: 'fangTwintail', color: '#c0203a',
    onsetStatus: 'flustered', onsetTurns: 3, boost: { drain: 0.07, escape: 0.05 },
    hint: 'ピースの誘いはそっぽを向く。ドキドキしている間の胸押しつけは重い'
  },
  pickpocketHabit: {
    name: '盗まれ癖', source: 'mercenary', color: '#c9a24f',
    onsetStatus: 'exposed', onsetTurns: 3, boost: { drain: 0.07, escape: 0.05 },
    hint: '持ち物は見せない。隙だらけの間の戦利品ぱふぱふは重い'
  },
  backView: {
    name: '後ろ姿の虜', source: 'backlessBeauty', color: '#e0b04f',
    onsetStatus: 'feinted', onsetTurns: 3, boost: { drain: 0.07, escape: 0.05 },
    hint: '振り向きの誘いは目をそらす。目移りしている間のヒッププレスは、とても重い'
  },
  fallenPrayer: {
    name: '堕落の祈り', source: 'succubusNun', color: '#9a5fd0',
    onsetStatus: 'corrupted', onsetTurns: 3, boost: { drain: 0.08, escape: 0.05 },
    hint: '懺悔に応じない。堕落している間の胸の祈祷は、とても重い'
  },
  heartBust: {
    name: '爆乳中毒', source: 'heartEyeDevil', color: '#ff6fb5',
    onsetStatus: 'limp', onsetTurns: 3, boost: { drain: 0.09, escape: 0.05 },
    hint: '「触りたい？」には目を閉じる。骨抜きの間の爆乳プレスは、とても重い'
  },
  checkupHabit: {
    name: '通院癖', source: 'nurse', color: '#4fd0e0',
    onsetStatus: 'treated', onsetTurns: 3, boost: { drain: 0.08, escape: 0.04 },
    hint: '診察は断る。回復してもらったあとの採取は、とても重い'
  },
  latexShine: {
    name: 'エナメル中毒', source: 'latexGal', color: '#b0203a',
    onsetStatus: 'offBalance', onsetTurns: 3, boost: { drain: 0.07, escape: 0.06 },
    hint: '前かがみに見とれない。体勢を崩している間のヒップ潰しは重い'
  },
  apprenticeBond: {
    name: '練習台の癖', source: 'bedroomDevil', color: '#c0405a',
    onsetStatus: 'hesitant', onsetTurns: 3, boost: { drain: 0.06, escape: 0.05 },
    hint: '練習台にならない。自信をつけさせるほど、あの子は強くなる'
  },
  roseService: {
    name: '薔薇のご奉仕', source: 'roseMaid', color: '#d0203a',
    onsetStatus: 'dependent', onsetTurns: 3, boost: { drain: 0.08, escape: 0.05 },
    hint: 'お茶の誘いは断る。依存している間の胸のご奉仕は、とても重い'
  },
  // ---- 堕ちた冒険者（第4弾）----
  fallenVow: {
    name: '堕落の誓い', source: 'angelSister', color: '#e8c36a',
    onsetStatus: 'vowed', onsetTurns: 3, boost: { drain: 0.08, escape: 0.05 },
    hint: '一緒に祈らない。誓っている間の片翼ぱふぱふは、とても重い'
  },
  idolCrush: {
    name: 'ガチ恋', source: 'indigoIdol', color: '#5a4fd0',
    onsetStatus: 'oshi', onsetTurns: 3, boost: { drain: 0.08, escape: 0.05 },
    hint: '最前列には座らない。推している間の太ももサンドは、とても重い'
  },
  catPrey: {
    name: '獲物の匂い', source: 'pinkCat', color: '#c0207a',
    onsetStatus: 'preyMarked', onsetTurns: 3, boost: { drain: 0.08, escape: 0.05 },
    hint: 'ぴーすに手を伸ばさない。獲物の印がある間の胸むぎゅーは、とても重い'
  },
  // ---- 強敵・第5弾 ----
  nekoNap: { name: '陽だまりのお昼寝癖', source: 'lilacNeko', color: '#b98cff', onsetStatus: 'slowed', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '陽だまりの中に長居しない。鈍っている間の胸まくらは、とても重い' },
  cautionZone: { name: '立入禁止の常連', source: 'cautionHood', color: '#ff4f6e', onsetStatus: 'cornered', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '死角に回り込ませない。テープの囲いは叩いて破る' },
  wetGlance: { name: '濡れ肌への視線', source: 'wetSilverLady', color: '#7fd3ff', onsetStatus: 'gazeLocked', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '水たまりの本物を探す。濡れた床から出る' },
  jitoStare: { name: 'ジト目の監視', source: 'jitoTwintail', color: '#3fd6c9', onsetStatus: 'weakened', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '踏みつけの列から外れる。ドームの間は近づかない' },
  tongueBait: { name: '舌の誘い', source: 'tongueBunny', color: '#ff6fa8', onsetStatus: 'flustered', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '追いかけてくる投げキッスは、踏んで消す' },
  empressHeel: { name: '女帝のヒール跡', source: 'hornedEmpress', color: '#e8b84a', onsetStatus: 'obedient', onsetTurns: 3, boost: { drain: 0.12, escape: 0.08 }, hint: '号令の前に物陰へ。踏まれるほど、逃げられなくなる' },
  puppyLove: { name: 'わんこの甘噛み癖', source: 'fangPuppy', color: '#8fd0ff', onsetStatus: 'flustered', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '群れは偽物。突進の線から外れる' },
  heartFrame: { name: 'ハートの額縁', source: 'heartHandBunny', color: '#ff6fae', onsetStatus: 'gazeLocked', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: 'ハートの結界の中では、押し切る' },
  demonService: { name: '悪魔のご奉仕漬け', source: 'crimsonDemonMaid', color: '#ff3f8e', onsetStatus: 'limp', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: 'ご奉仕陣は踏まない。まわり 2 マスに入らない' },
  ribbonTied: { name: '紅いリボンの結び目', source: 'ribbonMaid', color: '#ff5a6e', onsetStatus: 'dependent', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: 'リボン役を先に倒す。依存している間のリボン包みは重い' },
  crimsonMoon: { name: '紅月の虜', source: 'crimsonTwintail', color: '#ff2d5a', onsetStatus: 'corrupted', onsetTurns: 3, boost: { drain: 0.12, escape: 0.06 }, hint: '紅く光る目が本物。市松模様の吐息は 1 歩でかわせる' },
  wolfLullaby: { name: 'こわくないよの子守唄', source: 'furWolf', color: '#c58bff', onsetStatus: 'limp', onsetTurns: 3, boost: { drain: 0.12, escape: 0.05 }, hint: 'やさしい声に気を許さない。経験値を大きく吸われる' },
  prankHabit: { name: 'いたずらの引っかかり癖', source: 'beretDevil', color: '#c070ff', onsetStatus: 'fretful', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '分身はまとめて叩く。入れ替えに備えて、囲まれない場所で' },
  peachMist: { name: '桃色の霧酔い', source: 'momoImp', color: '#ff8fc0', onsetStatus: 'cornered', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '霧の外で戦う。隣に立ち続けない' },
  smirkMock: { name: 'ざこ認定', source: 'smirkSuccubus', color: '#ff4fa3', onsetStatus: 'fretful', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '背中を見せない。影の分身はひと叩きで消える' },
  shushSecret: { name: 'ないしょの約束', source: 'shushCat', color: '#ffb84a', onsetStatus: 'unfocused', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: 'しーっの間は、離れて様子を見る' },
  twinWhisper: { name: '双子の囁き癖', source: 'whisperTwins', color: '#ff8fc8', onsetStatus: 'gazeLocked', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '左右から挟ませない。片方を倒したら、すぐもう片方も' },
  // ---- 強敵・第6弾 ----
  chainBound: { name: '鎖の跡', source: 'shackleAne', color: '#c9a6ff', onsetStatus: 'cornered', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '鎖を張らせない。どちらかを先に倒す' },
  leashWalk: { name: 'おさんぽ癖', source: 'leashImo', color: '#ff8fc8', onsetStatus: 'flustered', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: 'リードの間は、りーどのそばで戦う' },
  mirrorHeart: { name: '写し身の鼓動', source: 'peachHorn', color: '#ff6f9a', onsetStatus: 'cornered', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '挟まれない。体力は二人で 1 本' },
  violetLaze: { name: 'すみれ色のけだるさ', source: 'violetHorn', color: '#9a7fff', onsetStatus: 'slowed', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '離して回復させない。片方に張り付く' },
  tasteMarked: { name: '味見の印', source: 'tasteAo', color: '#7fc8ff', onsetStatus: 'gazeLocked', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: 'あおを先に倒して、印を増やさない' },
  secondPlate: { name: 'おかわり癖', source: 'tasteKii', color: '#ffc46b', onsetStatus: 'limp', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '印が多いときは、きいから離れる' },
  liveViewer: { name: '配信の常連', source: 'streamerGal', color: '#ff7ac8', onsetStatus: 'gazeLocked', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '物陰で、いいねを止める' },
  ninjaShadow: { name: '影の印', source: 'kunoichi', color: '#ff9f6b', onsetStatus: 'weakened', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '変わり身のあとは、背後に気をつける' },
  gamblerDebt: { name: '賭けの借り', source: 'casinoBunny', color: '#3fd6c9', onsetStatus: 'offBalance', onsetTurns: 3, boost: { drain: 0.12, escape: 0.06 }, hint: '賭けを持ちかけられたら、5 ターンで倒しきる' },
  catStolen: { name: 'ねこの押しつけ癖', source: 'whimCat', color: '#ffcf6b', onsetStatus: 'flustered', onsetTurns: 3, boost: { drain: 0.12, escape: 0.05 }, hint: '武器を取られたら、無理に叩かず、まわりから片づける' },
  overtimeSlave: { name: '残業癖', source: 'secretaryBunny', color: '#6b8fff', onsetStatus: 'obedient', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '秘書バニーを先に倒して、残業を止める' },
  beatSync: { name: 'ビートの同調', source: 'maskDJ', color: '#ffe14f', onsetStatus: 'cowed', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: 'ドロップの拍の前に、DJ を叩いて拍をずらす' },
  pressurePoints: { name: 'ツボの開き', source: 'bunChina', color: '#ff6f8f', onsetStatus: 'weakened', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '封じられていない行動で立て直す' },
  foxBewitched: { name: '狐の化かされ癖', source: 'foxMiko', color: '#ff7a9a', onsetStatus: 'offBalance', onsetTurns: 3, boost: { drain: 0.12, escape: 0.06 }, hint: 'にせの階段に乗らない。お尻の下から早く出る' },
  clingWarm: { name: '密着のぬくもり', source: 'clingyDevil', color: '#ff8fb8', onsetStatus: 'cornered', onsetTurns: 3, boost: { drain: 0.12, escape: 0.05 }, hint: '拳で引きはがす。剣や弓では半分しか効かない' },
  poleGaze: { name: 'ステージの残像', source: 'poleBunny', color: '#ff6fae', onsetStatus: 'gazeLocked', onsetTurns: 3, boost: { drain: 0.12, escape: 0.06 }, hint: '近くでは、彼女に背を向けて移動する' },
  fairyFloat: { name: 'ふわふわ癖', source: 'sheerFairy', color: '#e6c8ff', onsetStatus: 'slowed', onsetTurns: 3, boost: { drain: 0.1, escape: 0.05 }, hint: '離れたところから叩く' },
  tutorLesson: { name: '補習の常連', source: 'fallenTutor', color: '#ff6fae', onsetStatus: 'obedient', onsetTurns: 3, boost: { drain: 0.12, escape: 0.06 }, hint: '抜き打ちテストは落ち着いて答える' },
  nunSin: { name: '罪の重み', source: 'maskedNun', color: '#e8c36a', onsetStatus: 'corrupted', onsetTurns: 3, boost: { drain: 0.14, escape: 0.06 }, hint: '触れない・誘いに乗らない。罪を増やさない' },
  barTab: { name: 'ツケの重み', source: 'barBunny', color: '#c08b5a', onsetStatus: 'offBalance', onsetTurns: 3, boost: { drain: 0.12, escape: 0.06 }, hint: '見られている間はツケがたまる。早めに倒す' },
  napDrowsy: { name: 'お昼寝癖', source: 'nappingMaid', color: '#c9c9e8', onsetStatus: 'slowed', onsetTurns: 3, boost: { drain: 0.12, escape: 0.06 }, hint: 'ベッドを踏まない。眠気が満ちる前に離れる' },
  maidCommand: { name: 'メイド長への服従', source: 'headMaid', color: '#e0304f', onsetStatus: 'obedient', onsetTurns: 3, boost: { drain: 0.12, escape: 0.06 }, hint: 'メイド長を先に倒して、指揮を止める' }
};

export const STATUSES = {
  careless: { name: '油断', color: '#ff8fc8', mult: { evade: 0.6, escapeNeed: 1.2 } },
  charmed: { name: '魅了', color: '#ff4fa3', stun: 1, mult: { evade: 0 }, graceTurns: 3 },
  // 焦らされたまま拘束から逃げた：溜まったものが残っていて、何かが当たると暴発する（battle/combatSolo.js）
  condensed: { name: '凝縮（暴発寸前）', color: '#ff2d86' },
  inattentive: { name: '注意散漫', color: '#ff9fd6', mult: { evade: 0.6 } },
  offBalance: { name: '体勢崩し', color: '#ff7fb0', mult: { evade: 0.5 }, backBind: true, attrs: ['hip'] },
  feinted: { name: '目移り', color: '#ffb3d9', mult: { evade: 0.5 } },
  // マウスで敵を見つめ続けた（gaze.js）。見つめている間は切れない
  gazeLocked: { name: '目が離せない', color: '#ff6fb8', mult: { evade: 0.7, drainTaken: 1.1 } },
  // 同じ部位を何人もに責められた余韻（二重責めなど）
  doubleSoaked: { name: '重ね責めの余韻', color: '#ff2d86', mult: { evade: 0.7, drainTaken: 1.15 } },
  handLed: { name: '指絡めの契り', color: '#ffb36b', mult: {} },     // 攻撃のたびに、チャームポイントへ触れてしまう
  footTamed: { name: '踏みしだきの躾け', color: '#c58bff', mult: {} }, // 歩くたびに、足がもつれる
  tempted: { name: '誘惑受容', color: '#ff4fa3', mult: { drainTaken: 1.3, escapeNeed: 1.25 }, consumeOnBind: true },

  // ---- 前半9体 ----
  exposed: { name: '隙だらけ', color: '#ff7ab8', mult: { evade: 0.6 }, backBind: true, attrs: ['hip'] },
  hesitant: { name: 'ためらい', color: '#ff8fc4', mult: { evade: 0.5 } },
  // 回復に見せかけて、ターンごとに MP が漏れる（mpLeak は最大MPに対する割合）
  falseBlessing: { name: '偽りの祝福', color: '#ffc6e2', mult: { drainTaken: 1.2 }, mpLeak: 0.02 },
  slowed: { name: '鈍足', color: '#ffb3d9', mult: { evade: 0.7, escapeNeed: 1.15 } },
  limp: { name: '骨抜き', color: '#ff5c9d', mult: { evade: 0.6, escapeNeed: 1.3 } },
  weakened: { name: '脱力', color: '#ff9fd0', mult: { evade: 0.7, escapeNeed: 1.25 } },
  pinned: { name: '移動不能', color: '#ff4fa3', stun: 1, mult: { evade: 0.3 }, graceTurns: 2 },
  obedient: { name: '服従', color: '#e0479a', mult: { evade: 0.7, escapeNeed: 1.3 } },
  asleep: { name: '睡眠', color: '#ffa6cf', stun: 2, mult: { evade: 0, escapeNeed: 1.2 }, graceTurns: 4 },
  // 印を付けた敵が、どこにいても追ってくる
  marked: { name: 'マーキング', color: '#ff4f9a', mult: { evade: 0.5 }, lure: true },

  // ---- 後半9体 ----
  // mult.struggle: 拘束中のもがき1回で進む量 / mult.expTaken: 吸われる経験値の倍率
  // condTick: 付いている間、ターンごとに蓄積デバフが増える
  dependent: { name: '依存', color: '#ff9ccb', mult: { escapeNeed: 1.3, drainTaken: 1.1 } },
  flinch: { name: '身構えすぎ', color: '#ff6f9f', mult: { evade: 0.6 } },
  manaLeak: { name: '魔力漏出', color: '#c9a6ff', mpLeak: 0.03 },
  cornered: { name: '圧迫', color: '#ff3f8e', mult: { evade: 0.6, escapeNeed: 1.3 } },
  cowed: { name: '萎縮', color: '#ff8cc0', mult: { evade: 0.6, escapeNeed: 1.15 } },
  unfocused: { name: '集中力低下', color: '#ff8fbf', mult: { struggle: 0.65, escapeNeed: 1.1 } },
  weakExposed: { name: '弱点看破', color: '#ff3fa0', mult: { expTaken: 1.6 } },
  corrupted: { name: '堕落', color: '#c070ff', mult: { drainTaken: 1.25, escapeNeed: 1.2 } },
  // ---- 追加18体 ----
  // 背中ががら空き：胸と手の拘束が背面からになる（白銀バニー）
  backExposed: { name: '背中がら空き', color: '#d6e2f0', mult: { evade: 0.6 }, backBind: true, attrs: ['bust', 'hand'] },
  exhausted: { name: '疲弊', color: '#ffd36b', mult: { evade: 0.6, escapeNeed: 1.15, struggle: 0.85 } },
  // ---- 追加キャラ ----
  // 挑発されてイライラしている：避けにくく、吸われやすい。わるい猫コスプレイヤーの「解消」の技で大きく吸われる
  fretful: { name: 'イライラ', color: '#ff5a6e', mult: { evade: 0.6, drainTaken: 1.2 } },
  flowerMark: { name: '後ろ姿の残像', color: '#ff9fc6', condTick: { id: 'sakuraFall', gain: 0.6 } },   // まぶたの裏に焼き付いて、毎ターン後追い癖が溜まる
  dazzled: { name: '目がくらむ', color: '#fff3c0', mult: { evade: 0.85 } },   // 写真のフラッシュ（ひとなつっこい金髪ギャル）：視界が白くかすむ
  dreamFog: { name: '夢の霧', color: '#ffb3e0', mult: { evade: 0.85 } },   // 視界を奪う（夢見のお姉さん）：画面が桃色の霧で狭まる
  charmBurn: { name: '焼き付き', color: '#ff6fb8', mult: { evade: 0.85 } },   // 見せつけ返し：その子への攻撃にためらいが残る（combatCounter.js）
  tripped: { name: '転倒', color: '#ff2f8f', stun: 1, mult: { evade: 0.3 }, graceTurns: 2 },
  // ---- 追加キャラ・第3弾 ----
  bitten: { name: '吸血の印', color: '#d0304a', mult: { drainTaken: 1.15, escapeNeed: 1.1 } },
  whipped: { name: '鞭の跡', color: '#8a2dbe', mult: { evade: 0.7, escapeNeed: 1.2 } },
  flustered: { name: 'ドキドキ', color: '#ff4f8a', mult: { evade: 0.6, drainTaken: 1.1 } },
  treated: { name: '診察済み', color: '#4fd0e0', mult: { drainTaken: 1.2, escapeNeed: 1.15 } },
  // ---- 堕ちた冒険者（第4弾）----
  vowed: { name: '堕落の誓い', color: '#e8c36a', mult: { drainTaken: 1.15, escapeNeed: 1.15 } },
  oshi: { name: '推し', color: '#5a4fd0', mult: { evade: 0.6, drainTaken: 1.1 } },
  preyMarked: { name: '獲物の印', color: '#c0207a', mult: { evade: 0.7, escapeNeed: 1.2 } },
  // 強敵・第5弾：ニヤけ顔の淫魔の「背後の結界」。装飾品の効き目が止まる（battle/heroBonus.js の relicEff）
  relicSealed: { name: '装飾品の封印', color: '#c9a6ff', mult: {} },
  // 強敵・第6弾（battle/combatWave10.js）
  leashed: { name: 'おさんぽリード', color: '#ff8fc8', mult: { escapeNeed: 1.1 } },          // りーどから 2 マスより遠くへ行けない
  shadowSewn: { name: '影縫い', color: '#ff9f6b', mult: { evade: 0.7 }, graceTurns: 2 },       // 歩けない（攻撃はできる）
  fairyDust: { name: '妖精の粉', color: '#e6c8ff', mult: { evade: 0.85 } },                   // 歩くと、横へ流されることがある
  pointSealed: { name: '点穴', color: '#ff6f8f', mult: {} }                                   // 攻撃・移動・道具のどれかを封じられている
};

export const PERMANENT_STAGE_NAMES = ['', 'I', 'II', 'III', 'IV', 'V'];

// 永続段階 V（最終段階）の、その子ならではの名前
export const STAGE5_NAMES = {
  temptHabit: 'キトゥンの愛玩物',
  pinkDrunk: '醒めない桃色酔い',
  hipPressure: '狐尻の座布団',
  thiefMark: '盗まれきった心',
  heartCaptive: 'ミクの永遠の虜',
  cantRefuse: 'おねだりの言いなり',
  falseRelief: '天使の揺り籠',
  boneless: '骨の髄まで蕩けて',
  clingy: 'ギャルの抱き枕',
  submission: '永遠の懺悔者',
  drowsy: '醒めない夢の住人',
  chased: '狩られるための獲物',
  ladyCareless: 'お嬢様のお気に入り',
  pampered: '甘やかしの揺り籠',
  chargeFear: '怪力の腕の中',
  manaLeakBody: '底の抜けた器',
  pressureHabit: 'ベルベットの敷物',
  whisperWeak: '囁きの操り人形',
  weakSpot: '妖手の手綱',
  sakuraFall: 'あの後ろ姿の虜',
  trapHabit: '罠の常連さん',
  fatigue: '搾り尽くされた抜け殻',
  defeatDependence: '敗北中毒',
  possessionMark: 'ヤンデレの所有物',
  serviceHabit: '小悪魔メイドの召使い',
  jiangshiCling: '終わらない添い寝',
  begWeakness: '白銀のお財布',
  helplessness: '無抵抗の人形',
  careDependence: 'お世話なしでは生きられない',
  charmSeal: '魔性の刻印・完成',
  weakExposure: '弱点さらしの玩具',
  gazeNailed: 'アイドルの盲信者',
  selfRuin: '堕落の底',
  manaAbsorbHabit: 'サキュバスの魔力袋',
  gazeDependence: 'むちむちの信者',
  manaTribute: '王女への献上品',
  resistDrain: '祈りを捨てた者',
  backFear: '白銀に背を預けて',
  faceLock: 'メイドの腕の中',
  stickyFingers: '海賊メイドのお宝袋',
  pamperedMelt: '甘やかしの揺りかご',
  irritation: 'わる～い子の解消係',
  techSwamp: 'テクの沼の底',
  witchTaste: '魔女の常備食',
  danceSpell: '踊り子の専属観客',
  custodyHabit: '無期限の被疑者',
  galDistance: 'ずっ友の指定席',
  hipDelivery: 'もちもち尻の下敷き',
  bloodThirst: '吸血鬼の専用の杯',
  whipTraining: '鞭の下の愛玩物',
  fangTease: 'ツインテの専属おもちゃ',
  pickpocketHabit: '盗賊の隠し財産',
  backView: '後ろ姿の囚人',
  fallenPrayer: '堕ちた礼拝堂の信徒',
  heartBust: '谷間の永住者',
  checkupHabit: '専属病棟の入院患者',
  latexShine: 'エナメル尻の座布団',
  apprenticeBond: '見習いの専属練習台',
  roseService: '薔薇園の永久ご主人様',
  fallenVow: '堕天の礼拝堂の伴侶',
  idolCrush: '永久最前列のガチ恋勢',
  catPrey: '猫の餌皿',
  nekoNap: 'ねこの専用まくら',
  cautionZone: '危険区域の住人',
  wetGlance: '濡れ谷間の溺れ人',
  jitoStare: 'ジト目姉妹の踏み台',
  tongueBait: 'バニーの舐め飴',
  empressHeel: '女帝の足置き台',
  puppyLove: 'わんこの噛むおもちゃ',
  heartFrame: 'ハートの中の住人',
  demonService: '悪魔メイドの専属食材',
  ribbonTied: 'リボン付きの贈り物',
  crimsonMoon: '紅い夜の晩餐',
  wolfLullaby: '狼のねぐらの抱き枕',
  prankHabit: '小悪魔の永久おもちゃ',
  peachMist: 'インプの胸の中の住人',
  smirkMock: '公認ざこさん',
  shushSecret: '沈黙の共犯者',
  twinWhisper: '双子の囁き専用の耳',
  chainBound: '鎖の双子の飼い犬',
  leashWalk: '永遠のおさんぽ係',
  mirrorHeart: '写し身の間のクッション',
  violetLaze: 'すみれ色の抱き枕',
  tasteMarked: '味見の常連食材',
  secondPlate: '双子の食べ放題',
  liveViewer: '公開搾りの常連ゲスト',
  ninjaShadow: 'くノ一の里の捕虜',
  gamblerDebt: '負け越しの座布団',
  catStolen: 'ねこの胸の住人',
  overtimeSlave: '無期限残業の社員',
  beatSync: 'フロアの踊り子',
  pressurePoints: '全身ツボの人形',
  foxBewitched: '狐の婿',
  clingWarm: 'ぴったりの抱き枕',
  poleGaze: '最前列の常連客',
  fairyFloat: '妖精の国の住人',
  tutorLesson: '永久居残りの生徒',
  nunSin: '罪深い子羊',
  barTab: 'ツケだらけの常連',
  napDrowsy: '永遠のお昼寝係',
  maidCommand: 'メイド長の椅子'
};

// 永続段階 V の効果（虜の刻印）。数値は balance.js の conditioning.stage5
export const STAGE5_EFFECT = 'その子が見えている間、毎ターン MP がその子へ流れ込む・その子の見せつけが来やすい';

/** 永続段階の表示：I〜IV は「名前 段階」、V は特別な名前 */
export function condStageLabel(id, stage) {
  const name = CONDITIONS[id]?.name ?? id;
  if (stage >= 5) return `${STAGE5_NAMES[id] ?? name}（${name} V）`;
  return stage > 0 ? `${name} ${PERMANENT_STAGE_NAMES[stage]}` : name;
}
