// File: src/data/skillsSignature.js
// 女の子それぞれの「看板の攻め」第 1 陣（10 人）。仕組みは battle/combatSignature.js、数値の基本は balance.js の signature
//   ・SIG_ROSTER        その子の必殺技（2 つ）。片方を看板の攻め（予告・地形・押し出し・宣言・結界）に作り直した
//   ・SIG_SKILL_DEFS / SIG_SKILL_NUMS / SIG_SKILL_NAMES / SIG_LINES  新しい技（skills.js・balance.js・defeatSkills.js・enemyDialogue.js が合流）
//   ・SIG_DEF_PATCH     残した必殺技の範囲（範囲攻撃にする）
//   ・SIG_AWAKENINGS    その子の力が目覚める条件（feat：看板の攻めを、主人公に何回決めたか）。data/awakenings.js が合流
//     その子は、目覚めるまで看板の攻めを多めに使ってくる（balance.js の signature.feat.pursueMul）
//   ・SIG_TRAITS        常時の性質（data/signatures.js が合流）
//   awake：その子の力が目覚めたあとの数値（演出も豪華になる）

const SIG = (setup, extra = {}) => ({ category: 'special', setup, ...extra });
const nums = (range, cooldown) => ({ range, cooldown, windup: false, allyCharm: 8 });

export const SIG_ROSTER = {
  kitten: ['kittenDare', 'kittenBounceKiss'],
  blackRibbon: ['peachBreath', 'peachBreathPool'],
  pinkFox: ['foxHipAttack', 'foxHipShove'],
  mikuGirl: ['mikuBlowKiss', 'mikuLoveStep'],
  pleadingBunny: ['pleadPlease', 'bunnyPleadDive'],
  angelGirl: ['sweetBlessing', 'angelPillars'],
  blondeBunny: ['bunnyCleavageCall', 'cleavageCage'],
  darkSister: ['countdown', 'featherConfess', 'confessionDeclare'],   // 時限の技だけだと、必殺技の誘いが出ないので、当てる技も残す
  dreamLady: ['lullaby', 'dreamPillowNight'],
  kissHunter: ['heartMarking', 'hunterPredictKiss']
};

export const SIG_SKILL_DEFS = {
  // 小悪魔キトゥン：壁で跳ね返る投げキッス（A 跳ね返る直線）
  kittenBounceKiss: SIG({ kind: 'strike', pattern: 'bounce', len: 8, bounces: 1, mpRate: 0.16, attr: 'mouth', label: '跳ね返りの投げキッス',
    status: { id: 'tempted', turns: 2, chance: 0.6 }, awake: { bounces: 2, len: 12, mpRate: 0.24 } },
  { attr: 'mouth', se: 'kittenBlowKiss', motion: 'skill_blowKiss' }),
  // 黒髪リボンちゃん：桃色の吐息が床にたまって、漂ってくる（B 甘い香り）
  peachBreathPool: SIG({ kind: 'terrain', terrain: 'scent', r: 1, mpRate: 0.06, attr: 'mouth', label: '桃色の吐息だまり', temptChance: 0.35,
    awake: { r: 2, mpRate: 0.09, temptChance: 0.55 } },
  { attr: 'mouth', se: 'peachBreath', motion: 'skill_pinkBreath' }),
  // ピンク髪きつねちゃん：お尻で押し出す。壁際なら、壁ドン（B 押し出し）
  foxHipShove: SIG({ kind: 'push', n: 2, range: 1, wallMpRate: 0.16, wallPin: 1, attr: 'hip', label: 'おしり押し出し',
    awake: { n: 3, wallMpRate: 0.24, wallPin: 2 } },
  { attr: 'hip', se: 'foxHipAttack', motion: 'skill_sexyPose' }),
  // ミクちゃん：自分のステージで、拍に合わせて床が光る（A リズム ＋ B 舞台）
  mikuLoveStep: SIG([
    { kind: 'terrain', terrain: 'stage', r: 1, label: 'ミクのステージ' },
    { kind: 'strike', pattern: 'rhythm', r: 3, waves: 3, mpRate: 0.12, attr: 'mouth', label: 'ラブリー・ステップ', awake: { waves: 4, mpRate: 0.18 } }
  ], { attr: 'mouth', se: 'mikuPlease', motion: 'skill_blowKiss' }),
  // おねだりバニー：ぴょーんと跳んで、2 ターン後に降ってくる（A 着地）
  bunnyPleadDive: SIG({ kind: 'strike', pattern: 'landing', r: 1, mpRate: 0.18, attr: 'mouth', label: 'おねだりダイブ',
    status: { id: 'pinned', turns: 1, chance: 0.5 }, awake: { mpRate: 0.26, status: { id: 'pinned', turns: 1, chance: 1 } } },
  { attr: 'mouth', se: 'shyPlea', motion: 'beg' }),
  // 天使ちゃん：光の柱が部屋じゅうに降る。ハートの穴だけ安全（A 安全地帯）
  angelPillars: SIG({ kind: 'strike', pattern: 'safe', r: 3, holes: 3, mpRate: 0.14, attr: 'bust', label: '天の光柱',
    status: { id: 'slowed', turns: 2, chance: 0.6 }, awake: { r: 4, holes: 2, mpRate: 0.2 } },
  { attr: 'bust', se: 'holyChime', motion: 'skill_sexyPose' }),
  // グラマーバニーさん：ハートの柵で逃げ道をふさいで、谷間でぱふぱふ（結界 ＋ A 時限）
  cleavageCage: SIG([
    { kind: 'terrain', terrain: 'fence', n: 3, label: '谷間の檻', awake: { n: 5, hp: 3 } },
    { kind: 'strike', pattern: 'timed', area: { shape: 'blast', r: 1 }, delay: 2, mpRate: 0.2, attr: 'bust', label: 'ぱふぱふ・プレス', awake: { mpRate: 0.3 } }
  ], { attr: 'bust', se: 'pafuBounce', motion: 'skill_sexyPose' }),
  // シスターさん：告解の宣言。あと 3 回で、いかせる（C 絶頂の宣言）
  confessionDeclare: SIG({ kind: 'declare', count: 3, range: 4, resistNeed: 2, label: '告解の宣言', awake: { count: 2, resistNeed: 3 } },
    { attr: 'foot', se: 'repentToll', motion: 'skill_sexyPose' }),
  // 夢見のお姉さん：ふかふかの夢枕を置いて、夢の帳を下ろす（B 家具 ＋ 暗闇）
  dreamPillowNight: SIG([
    { kind: 'terrain', terrain: 'sofa', n: 2, mpRate: 0.14, attr: 'bust', label: 'ふかふか夢枕', awake: { n: 3, mpRate: 0.2, pinTurns: 2 } },
    { kind: 'dark', turns: 3, label: '夢の帳' }
  ], { attr: 'bust', se: 'dreamFloat', motion: 'skill_pinkBreath' }),
  // キスハンター：動く先を読んで、唇を待ち伏せ（A 先読み）
  hunterPredictKiss: SIG({ kind: 'strike', pattern: 'predict', mpRate: 0.16, attr: 'mouth', label: '先読みのキス',
    status: { id: 'marked', turns: 3, chance: 1 }, awake: { mpRate: 0.24 } },
  { attr: 'mouth', se: 'hunterKiss', motion: 'skill_blowKiss' })
};

export const SIG_SKILL_NUMS = {
  kittenBounceKiss: nums(6, 5),
  peachBreathPool: nums(4, 8),
  foxHipShove: nums(1, 4),
  mikuLoveStep: nums(5, 6),
  bunnyPleadDive: nums(4, 6),
  angelPillars: nums(5, 7),
  cleavageCage: nums(2, 7),
  confessionDeclare: nums(4, 12),
  dreamPillowNight: nums(4, 9),
  hunterPredictKiss: nums(5, 4)
};

export const SIG_SKILL_NAMES = {
  kittenBounceKiss: { name: '跳ね返りの投げキッス', kind: 'special', attr: 'mouth' },
  peachBreathPool: { name: '桃色の吐息だまり', kind: 'special', attr: 'mouth' },
  foxHipShove: { name: 'おしり押し出し', kind: 'special', attr: 'hip' },
  mikuLoveStep: { name: 'ラブリー・ステップ', kind: 'special', attr: 'mouth' },
  bunnyPleadDive: { name: 'おねだりダイブ', kind: 'special', attr: 'mouth' },
  angelPillars: { name: '天の光柱', kind: 'special', attr: 'bust' },
  cleavageCage: { name: '谷間の檻', kind: 'special', attr: 'bust' },
  confessionDeclare: { name: '告解の宣言', kind: 'special', attr: 'foot' },
  dreamPillowNight: { name: '夢枕の夜', kind: 'special', attr: 'bust' },
  hunterPredictKiss: { name: '先読みのキス', kind: 'special', attr: 'mouth' }
};

// 残した必殺技も、範囲で（届くマスが床に出る。外へ出れば外れる）
export const SIG_DEF_PATCH = {
  kittenDare: { area: { shape: 'scatter', r: 1, n: 5 } },   // からかいが、主人公のまわりにばらまかれる
  pleadPlease: { area: { shape: 'column', len: 2 } },        // 縦（横）一列の、おねだり
  // 第 2 陣
  ladyWarning: { area: { shape: 'cone', len: 3 } },          // 扇に広がる、ご忠告
  tiredDarling: { area: { shape: 'blast', r: 1 } },          // 主人公のまわりを、甘やかす
  provokeGaze: { area: { shape: 'line', len: 4 } },          // まっすぐな挑発の視線
  sakuraStorm: { area: { shape: 'scatter', r: 2, n: 7 } },   // 花吹雪が、まわりに舞う
  whyRunAway: { area: { shape: 'column', len: 3 } }          // 逃げた先まで、まっすぐ追う声
};

export const SIG_LINES = {
  kitten: { kittenBounceKiss: { use: ['ちゅっ♡ ……壁に当たっても、ちゃーんと届くんだから', 'よけた？ ざんねーん、跳ね返るよ♡'] } },
  blackRibbon: { peachBreathPool: { use: ['ふぅ……♡ この匂い、ずっと残るよ？', '吸いこんで……ほら、桃の味'] } },
  pinkFox: { foxHipShove: { use: ['えいっ♡ お尻で、ぐいーっ', '壁まで押しちゃお♡ 逃げ場、なくなっちゃうね'] } },
  mikuGirl: { mikuLoveStep: { use: ['いっくよー♪ ワン、ツー、ラブ♡', 'わたしのステージ、ちゃんと踊れるかな？'] } },
  pleadingBunny: { bunnyPleadDive: { use: ['ねえねえ、受け止めて～♡ ぴょーん！', 'おねがい……落ちるとこ、いてね？'] } },
  angelGirl: { angelPillars: { use: ['光の中で、ぜんぶ赦してあげる♡', 'ハートの中だけは、守ってあげるね……ほんとだよ？'] } },
  blondeBunny: { cleavageCage: { use: ['ほら、もう逃げられない♡ 谷間においで', '柵の中で、ぱふぱふ……してあげる'] } },
  darkSister: { confessionDeclare: { use: ['告白なさい。あと三回で……いかせてあげます', '数えましょう。あなたが、果てるまで'] } },
  dreamLady: { dreamPillowNight: { use: ['もう夜よ……ここで、おやすみ♡', 'ふかふかの枕、置いておくね……座って？'] } },
  kissHunter: { hunterPredictKiss: { use: ['次はそっちに逃げるんでしょ？ ……待ってたよ♡', '動く先、ぜーんぶ見えてる♡'] } }
};

// その子の力が目覚める条件と、目覚めた力（永続）
export const SIG_AWAKENINGS = {
  sig_kitten: { enemy: 'kitten', from: 'feat', feat: { kind: 'strike', pattern: 'bounce', need: 3, how: '「跳ね返りの投げキッス」に当たる' },
    name: '百発百中の投げキッス', desc: '跳ね返りの投げキッスが 2 回跳ね返り、長く・強くなる（MP ×1.5）' },
  sig_blackRibbon: { enemy: 'blackRibbon', from: 'feat', feat: { kind: 'scentTempt', need: 3, how: '「桃色の吐息だまり」の中で誘惑される' },
    name: '満ちる桃の吐息', desc: '吐息だまりが広がり（半径 2）、誘惑されやすく、吸われる量 ×1.5' },
  sig_pinkFox: { enemy: 'pinkFox', from: 'feat', feat: { kind: 'wallSlam', need: 3, how: '「おしり押し出し」で壁ドンされる' },
    name: '壁際のきつね', desc: '3 マス押し出し、壁ドンで 2 ターン動けない。吸われる量 ×1.5' },
  sig_mikuGirl: { enemy: 'mikuGirl', from: 'feat', feat: { kind: 'strike', pattern: 'rhythm', need: 3, how: '「ラブリー・ステップ」の拍に当たる' },
    name: 'アンコールステージ', desc: 'ステップが 4 拍に増え、吸われる量 ×1.5' },
  sig_pleadingBunny: { enemy: 'pleadingBunny', from: 'feat', feat: { kind: 'strike', pattern: 'landing', need: 3, how: '「おねだりダイブ」の着地に巻きこまれる' },
    name: '逃がさないダイブ', desc: '着地に巻きこまれると、必ず動けなくなる。吸われる量 ×1.4' },
  sig_angelGirl: { enemy: 'angelGirl', from: 'feat', feat: { kind: 'strike', pattern: 'safe', need: 3, how: '「天の光柱」に打たれる' },
    name: '狭き救いの門', desc: '光柱が広がり（4 マス）、安全なハートの穴が 2 つに減る。吸われる量 ×1.4' },
  sig_blondeBunny: { enemy: 'blondeBunny', from: 'feat', feat: { kind: 'strike', pattern: 'timed', need: 3, how: '「谷間の檻」でぱふぱふされる' },
    name: '抜け出せない谷間', desc: '檻の柵が 5 本・固く（3 回叩かないと壊れない）なり、ぱふぱふ ×1.5' },
  sig_darkSister: { enemy: 'darkSister', from: 'feat', feat: { kind: 'declareFire', need: 1, how: '「告解の宣言」どおりに、いかされる' },
    name: '揺るがぬ告解', desc: '宣言が「あと 2 回」から始まり、抗うには 3 回いる' },
  sig_dreamLady: { enemy: 'dreamLady', from: 'feat', feat: { kind: 'sofa', need: 3, how: '「ふかふか夢枕」に座りこむ' },
    name: '覚めない夢枕', desc: '夢枕が 3 つになり、座ると 2 ターン動けない。吸われる量 ×1.4' },
  sig_kissHunter: { enemy: 'kissHunter', from: 'feat', feat: { kind: 'strike', pattern: 'predict', need: 3, how: '「先読みのキス」に当たる' },
    name: '狩人の千里眼', desc: '先読みのキスで吸われる量 ×1.5' }
};

// 常時の性質（data/signatures.js）
export const SIG_TRAITS = {
  kitten: { sync: true },          // 初めの三人組：二人で並ぶと強い
  blackRibbon: { sync: true },
  pinkFox: { sync: true },
  pleadingBunny: { edge: true },   // おねだりの焦らし
  angelGirl: { permit: true },     // 赦しのささやき
  kissHunter: { afterglowChase: true }   // 余韻の獲物を追う
};

// ==================== 第 2 陣（10 人）：チャームポイントを生かした攻め ====================
//   pattern: 'charm' … その子のチャームポイントの形に床が光る／charm: 部位 … 当たると部位ごとの余韻／present … 見せつけ（叩くと触れてしまう）
Object.assign(SIG_ROSTER, {
  littleDevilLady: ['ladyWarning', 'ladyHeelPrints'],
  pamperingLady: ['tiredDarling', 'pamperLapSofa'],
  powerBunny: ['powerBunnyGrab', 'bunnyBustKabedon'],
  silverFoxMaid: ['periodicCollect', 'manaLeakProc', 'maidPolishFloor'],   // 同上
  velvetBunny: ['provokeGaze', 'velvetSpotHip'],
  sakuraEnchantress: ['sakuraStorm', 'lookBackPeach'],
  tricksterDevil: ['fakeCry', 'tricksterFeint'],
  yandereGirl: ['whyRunAway', 'yandereHeartCage'],
  jiangshiGirl: ['jiangshiHug', 'talismanFloor'],
  corruptionLady: ['sweetDealOffer', 'corruptRipple']
});

Object.assign(SIG_SKILL_DEFS, {
  // 小悪魔お嬢さん（胸・脚）：ヒールの足あとが主人公へ伸び、胸元を見せつける
  ladyHeelPrints: SIG([
    { kind: 'strike', pattern: 'charm', charm: 'foot', mpRate: 0.16, attr: 'foot', label: 'お嬢様の足あと', awake: { mpRate: 0.24 } },
    { kind: 'present', charm: 'bust', turns: 2, label: 'ご覧あそばせ', awake: { turns: 3 } }
  ], { attr: 'foot', se: 'ladyStepSe', motion: 'skill_sexyPose' }),
  // 甘やかしレディ（脚）：膝枕のソファを置いて、おみ足を見せつける
  pamperLapSofa: SIG([
    { kind: 'terrain', terrain: 'sofa', n: 1, mpRate: 0.16, attr: 'foot', charm: 'foot', label: '膝枕どうぞ', awake: { n: 2, pinTurns: 2, mpRate: 0.22 } },
    { kind: 'present', charm: 'foot', turns: 2, label: 'おみ足、どうぞ' }
  ], { attr: 'foot', se: 'pamperHum', motion: 'skill_sexyPose' }),
  // 怪力バニーさん（胸）：怪力で壁を立てて、そこへ胸で押しつける
  bunnyBustKabedon: SIG([
    { kind: 'terrain', terrain: 'fence', n: 3, label: '怪力の壁', awake: { n: 4, hp: 3 } },
    { kind: 'push', n: 2, range: 1, wallMpRate: 0.2, wallPin: 1, attr: 'bust', charm: 'bust', label: 'おっぱい壁ドン', awake: { n: 3, wallMpRate: 0.3, wallPin: 2 } }
  ], { attr: 'bust', se: 'squeezeHug', motion: 'skill_sexyPose' }),
  // 銀狐メイドさん（脚）：床をぴかぴかに磨き上げる。滑ったら、すらりとした脚の前へ
  maidPolishFloor: SIG({ kind: 'terrain', terrain: 'slick', n: 8, r: 2, attr: 'foot', label: '磨きたての床', awake: { n: 12, r: 3 } },
    { attr: 'foot', se: 'maidBell', motion: 'skill_blowKiss' }),
  // ベルベットバニー（尻）：スポットライトの中で、お尻を見せつける
  velvetSpotHip: SIG([
    { kind: 'terrain', terrain: 'light', r: 1, mpRate: 0.06, attr: 'hip', charm: 'hip', label: 'ベルベットのスポット', awake: { r: 2 } },
    { kind: 'present', charm: 'hip', turns: 2, label: '見て……触って？', awake: { turns: 3 } }
  ], { attr: 'hip', se: 'gazeLock', motion: 'skill_sexyPose' }),
  // 見返りの妖女（尻）：花吹雪の香りの中、振り返って桃尻を落とす
  lookBackPeach: SIG([
    { kind: 'terrain', terrain: 'scent', r: 1, mpRate: 0.04, attr: 'hip', label: '花吹雪の香り', temptChance: 0.25 },
    { kind: 'strike', pattern: 'charm', charm: 'hip', mpRate: 0.18, attr: 'hip', label: '見返りの桃尻', awake: { mpRate: 0.26 } }
  ], { attr: 'hip', se: 'petalStorm', motion: 'skill_sexyPose' }),
  // ずるっこ悪魔ちゃん（脚）：うそ泣きで目立つ予告を出して、本命は脚で
  tricksterFeint: SIG({ kind: 'strike', pattern: 'feint', charm: 'foot', mpRate: 0.18, attr: 'foot', label: 'うそ泣きフェイント', awake: { mpRate: 0.26 } },
    { attr: 'foot', se: 'fakeSob', motion: 'beg' }),
  // ヤンデレちゃん（尻）：ハートの柵で閉じこめて、いっしょにいこうと宣言する
  yandereHeartCage: SIG([
    { kind: 'terrain', terrain: 'fence', n: 4, label: 'もう、離さない', awake: { n: 6, hp: 3 } },
    { kind: 'declare', count: 3, range: 4, resistNeed: 2, label: 'いっしょに、いこ？', awake: { count: 2 } }
  ], { attr: 'hip', se: 'yandereWhisper', motion: 'skill_sexyPose' }),
  // キョンシーちゃん（胸・手）：お札を床にばらまく。弾けると、指を絡められる
  talismanFloor: SIG({ kind: 'strike', pattern: 'timed', area: { shape: 'scatter', r: 2, n: 7 }, delay: 2, charm: 'hand', mpRate: 0.16, attr: 'hand', label: 'お札の床',
    awake: { area: { shape: 'scatter', r: 2, n: 10 }, mpRate: 0.22 } },
  { attr: 'hand', se: 'talismanSlap', motion: 'skill_sexyPose' }),
  // 堕落のお姉さん（尻）：堕落の波紋を広げて、「もう、我慢しなくていいの」とお尻を差し出す
  corruptRipple: SIG([
    { kind: 'strike', pattern: 'ripple', waves: 3, charm: 'hip', mpRate: 0.12, attr: 'hip', label: '堕落の波紋', awake: { waves: 4, mpRate: 0.16 } },
    { kind: 'present', charm: 'hip', turns: 2, label: 'もう、我慢しなくていいの', awake: { turns: 3 } }
  ], { attr: 'hip', se: 'sweetWhisper', motion: 'skill_blowKiss' })
});

Object.assign(SIG_SKILL_NUMS, {
  ladyHeelPrints: nums(4, 6),
  pamperLapSofa: nums(3, 9),
  bunnyBustKabedon: nums(1, 6),
  maidPolishFloor: nums(4, 8),
  velvetSpotHip: nums(3, 8),
  lookBackPeach: nums(4, 6),
  tricksterFeint: nums(5, 5),
  yandereHeartCage: nums(3, 12),
  talismanFloor: nums(5, 6),
  corruptRipple: nums(4, 8)
});

Object.assign(SIG_SKILL_NAMES, {
  ladyHeelPrints: { name: 'お嬢様の足あと', kind: 'special', attr: 'foot' },
  pamperLapSofa: { name: '膝枕どうぞ', kind: 'special', attr: 'foot' },
  bunnyBustKabedon: { name: 'おっぱい壁ドン', kind: 'special', attr: 'bust' },
  maidPolishFloor: { name: '磨きたての床', kind: 'special', attr: 'foot' },
  velvetSpotHip: { name: 'ベルベットのスポット', kind: 'special', attr: 'hip' },
  lookBackPeach: { name: '見返りの桃尻', kind: 'special', attr: 'hip' },
  tricksterFeint: { name: 'うそ泣きフェイント', kind: 'special', attr: 'foot' },
  yandereHeartCage: { name: 'もう、離さない', kind: 'special', attr: 'hip' },
  talismanFloor: { name: 'お札の床', kind: 'special', attr: 'hand' },
  corruptRipple: { name: '堕落の波紋', kind: 'special', attr: 'hip' }
});

Object.assign(SIG_LINES, {
  littleDevilLady: { ladyHeelPrints: { use: ['わたくしの足あと、踏んでごらんなさい？', 'ご覧あそばせ……胸元から、目が離せないでしょう？'] } },
  pamperingLady: { pamperLapSofa: { use: ['ほら、膝枕。……いいのよ、甘えて', 'つかれたでしょう？ この脚に、ぜんぶ預けて'] } },
  powerBunny: { bunnyBustKabedon: { use: ['どーんっ♪ 壁、作っちゃった！', 'つーかまえた♡ おっぱいで、壁ドーン！'] } },
  silverFoxMaid: { maidPolishFloor: { use: ['お掃除、完了いたしました。……足もとに、お気をつけて', 'ぴかぴかの床……すべったら、わたくしの脚の前ですよ？'] } },
  velvetBunny: { velvetSpotHip: { use: ['見なさい。……触れたいなら、どうぞ？', 'ライトの真ん中は、わたしのお尻だけ'] } },
  sakuraEnchantress: { lookBackPeach: { use: ['ほら、振り返ってあげた……花びらの奥まで、見ていいのよ', '散りなさい、桜みたいに♡'] } },
  tricksterDevil: { tricksterFeint: { use: ['ぐすっ……ひどい……なーんてね♡ そっちじゃないよ', 'うそ泣きにひっかかった？ ざーこ♡'] } },
  yandereGirl: { yandereHeartCage: { use: ['もう、どこにも行かせない。……ね？', 'いっしょに、いこ？ あと三回で、ぜんぶわたしのもの'] } },
  jiangshiGirl: { talismanFloor: { use: ['お札、ぺたぺた〜♪ 踏んだら、指、からめちゃうよ', 'うごいたら、だめ〜。……ぎゅって、するから'] } },
  corruptionLady: { corruptRipple: { use: ['もう、我慢しなくていいの。……ほら、触って？', '堕ちるのって、気持ちいいのよ？'] } }
});

Object.assign(SIG_AWAKENINGS, {
  sig_littleDevilLady: { enemy: 'littleDevilLady', from: 'feat', feat: { kind: 'charm', pattern: 'foot', need: 3, how: '「お嬢様の足あと」に踏みしだかれる' },
    name: '令嬢の躾け', desc: '足あとで吸われる量 ×1.5、胸元の見せつけが 3 ターンに' },
  sig_pamperingLady: { enemy: 'pamperingLady', from: 'feat', feat: { kind: 'sofa', need: 3, how: '「膝枕どうぞ」に座りこむ' },
    name: '抜け出せない膝枕', desc: '膝枕が 2 つになり、座ると 2 ターン動けない。吸われる量 ×1.4' },
  sig_powerBunny: { enemy: 'powerBunny', from: 'feat', feat: { kind: 'wallSlam', need: 3, how: '「おっぱい壁ドン」で壁に押しつけられる' },
    name: '怪力の抱擁', desc: '壁が 4 本・固くなり、3 マス押しつけて 2 ターン動けない。吸われる量 ×1.5' },
  sig_silverFoxMaid: { enemy: 'silverFoxMaid', from: 'feat', feat: { kind: 'slide', need: 3, how: '「磨きたての床」で滑る' },
    name: '完璧な床磨き', desc: '磨いた床が広く（12 マス・3 マス先まで）なる' },
  sig_velvetBunny: { enemy: 'velvetBunny', from: 'feat', feat: { kind: 'presentTouch', need: 2, how: '見せつけられたお尻に触れてしまう' },
    name: '主役の照明', desc: 'スポットライトが広がり（半径 2）、見せつけが 3 ターンに' },
  sig_sakuraEnchantress: { enemy: 'sakuraEnchantress', from: 'feat', feat: { kind: 'charm', pattern: 'hip', need: 3, how: '「見返りの桃尻」に見とれて腰くだけになる' },
    name: '散り際の見返り', desc: '桃尻で吸われる量 ×1.4' },
  sig_tricksterDevil: { enemy: 'tricksterDevil', from: 'feat', feat: { kind: 'strike', pattern: 'feint', need: 3, how: '「うそ泣きフェイント」の本命に当たる' },
    name: 'ずるっこの本領', desc: 'フェイントで吸われる量 ×1.4' },
  sig_yandereGirl: { enemy: 'yandereGirl', from: 'feat', feat: { kind: 'declareFire', need: 1, how: '「いっしょに、いこ？」の宣言どおりに、いかされる' },
    name: '永遠の檻', desc: '柵が 6 本・固くなり、宣言が「あと 2 回」から始まる' },
  sig_jiangshiGirl: { enemy: 'jiangshiGirl', from: 'feat', feat: { kind: 'charm', pattern: 'hand', need: 3, how: '「お札の床」で指を絡められる' },
    name: '千枚のお札', desc: 'お札が 10 枚に増え、吸われる量 ×1.4' },
  sig_corruptionLady: { enemy: 'corruptionLady', from: 'feat', feat: { kind: 'presentTouch', need: 2, how: '差し出されたお尻に触れてしまう' },
    name: '底なしの堕落', desc: '波紋が 4 つに増え、見せつけが 3 ターンに' }
});

Object.assign(SIG_TRAITS, {
  yandereGirl: { afterglowChase: true },   // 逃がさない
  corruptionLady: { permit: true },        // もう、我慢しなくていいの
  pamperingLady: { permit: true }          // 甘やかし
});

// ==================== 第 3 陣（20 人） ====================
Object.assign(SIG_ROSTER, {
  blondeMaid: ['silentUrge', 'maidWelcomeHug'],
  sweetBunny: ['justALittleMore', 'bunnyHugDive'],
  littleDevilMaid: ['rewardOffer', 'devilMaidKiss'],
  silverDevil: ['pleaseListen', 'sulkySighPool'],
  expressionlessSuccubus: ['giveUp', 'blindSpotStep'],
  sweetCatMaid: ['leaveItToMe', 'catLapPillow'],
  demonicLady: ['sweetOrder', 'demonicOrderGaze'],
  mischievousDevil: ['weakRevealed', 'prankLotion'],
  shyIdol: ['lookAtMe', 'shyHeartWave'],
  pinkSuccubus: ['giveMeMore', 'succubusDeclare'],
  bluePrincess: ['giveMeMana', 'royalCarpet'],
  blackSister: ['willYouResist', 'confessionThrone'],
  silverBunny: ['backOpen', 'silverHandCatch'],
  assertiveMaid: ['lookAwayQ', 'assertiveKabedon'],
  muniMuni: ['restOffer', 'muniSandwichNap'],
  cosplayer: ['provokeTaunt', 'badCatFeint'],
  odoriko: ['privateDanceOffer', 'veilDance'],
  tia: ['selfieOffer', 'selfieFlash'],
  yellowHip: ['signHereOffer', 'mochiHipDrop'],
  silverBob: ['bloodSampleOffer', 'vampireNight']
});

Object.assign(SIG_SKILL_DEFS, {
  // 金髪メイドさん（胸・脚）：お出迎えで引き寄せて、胸の形の抱擁
  maidWelcomeHug: SIG([
    { kind: 'push', pull: true, n: 2, range: 4, label: 'お出迎え' },
    { kind: 'strike', pattern: 'charm', charm: 'bust', mpRate: 0.16, attr: 'bust', label: 'お出迎えの抱擁', awake: { mpRate: 0.24 } }
  ], { attr: 'bust', se: 'maidBell', motion: 'skill_blowKiss' }),
  // 甘やかしバニー（胸）：ぴょんと跳んで、胸から降ってくる
  bunnyHugDive: SIG({ kind: 'strike', pattern: 'landing', r: 1, charm: 'bust', mpRate: 0.16, attr: 'bust', label: 'ぎゅーっとダイブ', awake: { mpRate: 0.24 } },
    { attr: 'bust', se: 'sweetWhisper', motion: 'skill_blowKiss' }),
  // 小悪魔メイドさん（胸・口）：唇の形のご奉仕キスと、唇の差し出し
  devilMaidKiss: SIG([
    { kind: 'strike', pattern: 'charm', charm: 'mouth', mpRate: 0.15, attr: 'mouth', label: 'ご奉仕キス', awake: { mpRate: 0.22 } },
    { kind: 'present', charm: 'mouth', turns: 2, label: 'ちゅー、していいですよ？', awake: { turns: 3 } }
  ], { attr: 'mouth', se: 'kissDrain', motion: 'skill_blowKiss' }),
  // 白銀の小悪魔（口・胸）：すねたため息が床にたまる
  sulkySighPool: SIG({ kind: 'terrain', terrain: 'scent', r: 1, mpRate: 0.06, attr: 'mouth', charm: 'mouth', label: 'すねすねのため息', temptChance: 0.35,
    awake: { r: 2, mpRate: 0.09, temptChance: 0.5 } },
  { attr: 'mouth', se: 'sulkySigh', motion: 'beg' }),
  // 無表情サキュバス（脚）：灯りを消して、死角から脚で
  blindSpotStep: SIG([
    { kind: 'dark', turns: 3, label: '無言の闇' },
    { kind: 'strike', pattern: 'charm', charm: 'foot', mpRate: 0.17, attr: 'foot', label: '死角の踏みつけ', awake: { mpRate: 0.25 } }
  ], { attr: 'foot', se: 'footPress', motion: 'skill_sexyPose' }),
  // あまあま猫耳メイド（胸）：ねこまくらを並べる
  catLapPillow: SIG({ kind: 'terrain', terrain: 'sofa', n: 2, mpRate: 0.14, attr: 'bust', charm: 'bust', label: 'ねこまくら', awake: { n: 3, pinTurns: 2, mpRate: 0.2 } },
    { attr: 'bust', se: 'catBreath', motion: 'skill_blowKiss' }),
  // 魔性のお嬢様（胸・口）：動く先を読んで、唇で命じる
  demonicOrderGaze: SIG({ kind: 'strike', pattern: 'predict', charm: 'mouth', mpRate: 0.16, attr: 'mouth', label: '魔性の命令', awake: { mpRate: 0.24 } },
    { attr: 'mouth', se: 'gazeLock', motion: 'skill_blowKiss' }),
  // いじわる小悪魔ちゃん（手・胸・口）：ローションをまいて、手を差し出す
  prankLotion: SIG([
    { kind: 'terrain', terrain: 'slick', n: 6, r: 2, attr: 'hand', label: 'いたずらローション', awake: { n: 9 } },
    { kind: 'present', charm: 'hand', turns: 2, label: 'お手手、つなご？' }
  ], { attr: 'hand', se: 'handDrain', motion: 'skill_sexyPose' }),
  // 控えめアイドル（胸・口）：小さなステージから、ときめきのウェーブ
  shyHeartWave: SIG([
    { kind: 'terrain', terrain: 'stage', r: 1, label: 'ちいさなステージ' },
    { kind: 'strike', pattern: 'ripple', waves: 3, charm: 'bust', mpRate: 0.12, attr: 'bust', label: 'ときめきウェーブ', awake: { waves: 4, mpRate: 0.17 } }
  ], { attr: 'bust', se: 'heartBeam', motion: 'skill_blowKiss' }),
  // 桃髪サキュバス（胸）：吸精の宣言
  succubusDeclare: SIG({ kind: 'declare', count: 3, range: 4, resistNeed: 2, label: '吸精の宣言', awake: { count: 2, resistNeed: 3 } },
    { attr: 'bust', se: 'succubusSuck', motion: 'skill_sexyPose' }),
  // 青髪プリンセス（胸・口・手）：レッドカーペットを敷いて、手を差し出す
  royalCarpet: SIG([
    { kind: 'terrain', terrain: 'stage', shape: 'carpet', len: 7, label: '王女のレッドカーペット', powerMul: 1.5 },
    { kind: 'present', charm: 'hand', turns: 2, label: '手に、口づけを', awake: { turns: 3 } }
  ], { attr: 'hand', se: 'handDrain', motion: 'skill_sexyPose' }),
  // 黒衣のシスター（尻）：懺悔室の格子で囲んで、お尻の玉座
  confessionThrone: SIG([
    { kind: 'terrain', terrain: 'fence', n: 3, label: '懺悔室の格子', awake: { n: 5, hp: 3 } },
    { kind: 'strike', pattern: 'charm', charm: 'hip', delay: 2, mpRate: 0.2, attr: 'hip', label: '懺悔の玉座', awake: { mpRate: 0.3 } }
  ], { attr: 'hip', se: 'repentToll', motion: 'skill_blowKiss' }),
  // 白銀バニー（胸・手）：おいでと引き寄せて、指を絡める
  silverHandCatch: SIG([
    { kind: 'push', pull: true, n: 2, range: 4, label: 'おいでの手' },
    { kind: 'strike', pattern: 'charm', charm: 'hand', mpRate: 0.15, attr: 'hand', label: 'ぎゅっと指絡め', awake: { mpRate: 0.22 } }
  ], { attr: 'hand', se: 'handDrain', motion: 'skill_sexyPose' }),
  // 強引な桃髪メイド（胸・口）：こっち向いて、壁ドンキス
  assertiveKabedon: SIG({ kind: 'push', n: 2, range: 1, wallMpRate: 0.18, wallPin: 1, attr: 'mouth', charm: 'mouth', label: 'こっち向いて壁ドン',
    awake: { n: 3, wallMpRate: 0.27, wallPin: 2 } },
  { attr: 'mouth', se: 'gazeLock', motion: 'skill_blowKiss' }),
  // 甘やかし銀髪メイド（胸）：添い寝のまくらを置いて、むにむにサンド
  muniSandwichNap: SIG([
    { kind: 'terrain', terrain: 'sofa', n: 1, mpRate: 0.12, attr: 'bust', label: '添い寝まくら', awake: { n: 2, pinTurns: 2 } },
    { kind: 'strike', pattern: 'timed', area: { shape: 'blast', r: 1 }, delay: 2, charm: 'bust', mpRate: 0.18, attr: 'bust', label: 'むにむにサンド', awake: { mpRate: 0.26 } }
  ], { attr: 'bust', se: 'pafuBounce', motion: 'skill_sexyPose' }),
  // わるい猫コスプレイヤー（手・口・胸・脚）：ねこの手のフェイント
  badCatFeint: SIG({ kind: 'strike', pattern: 'feint', charm: 'hand', mpRate: 0.17, attr: 'hand', label: 'わるい猫のフェイント', awake: { mpRate: 0.25 } },
    { attr: 'hand', se: 'catPurr', motion: 'skill_sexyPose' }),
  // ベールの踊り子（尻・脚）：拍に合わせた腰の舞と、お尻の見せつけ
  veilDance: SIG([
    { kind: 'strike', pattern: 'rhythm', r: 3, waves: 3, charm: 'hip', mpRate: 0.12, attr: 'hip', label: 'ベールの舞', awake: { waves: 4, mpRate: 0.17 } },
    { kind: 'present', charm: 'hip', turns: 2, label: '腰つきに、見とれて' }
  ], { attr: 'hip', se: 'hipStroke', motion: 'skill_sexyPose' }),
  // ひとなつっこい金髪ギャル（胸）：自撮りのフラッシュで照らして、ゼロ距離へ引き寄せ
  selfieFlash: SIG([
    { kind: 'terrain', terrain: 'light', r: 1, mpRate: 0.05, attr: 'bust', charm: 'bust', label: '自撮りフラッシュ', awake: { r: 2 } },
    { kind: 'push', pull: true, n: 2, range: 4, label: 'ゼロ距離' }
  ], { attr: 'bust', se: 'pafuBounce', motion: 'skill_sexyPose' }),
  // もちもちおしりのお姉さん（尻）：跳び上がって、もちもちのヒップドロップ
  mochiHipDrop: SIG({ kind: 'strike', pattern: 'landing', r: 1, charm: 'hip', mpRate: 0.18, attr: 'hip', label: 'もちもちヒップドロップ', awake: { mpRate: 0.26 } },
    { attr: 'hip', se: 'thud', motion: 'skill_sexyPose' }),
  // 銀髪の吸血鬼（胸・手）：夜の帳を下ろして、吸血の波を広げる
  vampireNight: SIG([
    { kind: 'dark', turns: 4, label: '夜の帳' },
    { kind: 'strike', pattern: 'ripple', waves: 3, charm: 'bust', mpRate: 0.13, attr: 'bust', label: '吸血の波', awake: { waves: 4, mpRate: 0.18 } }
  ], { attr: 'bust', se: 'vacuumKiss', motion: 'skill_sexyPose' })
});

Object.assign(SIG_SKILL_NUMS, {
  maidWelcomeHug: nums(4, 6), bunnyHugDive: nums(4, 6), devilMaidKiss: nums(3, 7), sulkySighPool: nums(4, 8), blindSpotStep: nums(4, 9),
  catLapPillow: nums(3, 9), demonicOrderGaze: nums(5, 4), prankLotion: nums(3, 8), shyHeartWave: nums(5, 7), succubusDeclare: nums(4, 12),
  royalCarpet: nums(3, 9), confessionThrone: nums(3, 7), silverHandCatch: nums(4, 6), assertiveKabedon: nums(1, 4), muniSandwichNap: nums(3, 8),
  badCatFeint: nums(5, 5), veilDance: nums(4, 7), selfieFlash: nums(4, 7), mochiHipDrop: nums(4, 6), vampireNight: nums(5, 10)
});

Object.assign(SIG_SKILL_NAMES, {
  maidWelcomeHug: { name: 'お出迎えの抱擁', kind: 'special', attr: 'bust' },
  bunnyHugDive: { name: 'ぎゅーっとダイブ', kind: 'special', attr: 'bust' },
  devilMaidKiss: { name: 'ご奉仕キス', kind: 'special', attr: 'mouth' },
  sulkySighPool: { name: 'すねすねのため息', kind: 'special', attr: 'mouth' },
  blindSpotStep: { name: '死角の踏みつけ', kind: 'special', attr: 'foot' },
  catLapPillow: { name: 'ねこまくら', kind: 'special', attr: 'bust' },
  demonicOrderGaze: { name: '魔性の命令', kind: 'special', attr: 'mouth' },
  prankLotion: { name: 'いたずらローション', kind: 'special', attr: 'hand' },
  shyHeartWave: { name: 'ときめきウェーブ', kind: 'special', attr: 'bust' },
  succubusDeclare: { name: '吸精の宣言', kind: 'special', attr: 'bust' },
  royalCarpet: { name: '王女のレッドカーペット', kind: 'special', attr: 'hand' },
  confessionThrone: { name: '懺悔の玉座', kind: 'special', attr: 'hip' },
  silverHandCatch: { name: 'ぎゅっと指絡め', kind: 'special', attr: 'hand' },
  assertiveKabedon: { name: 'こっち向いて壁ドン', kind: 'special', attr: 'mouth' },
  muniSandwichNap: { name: 'むにむにサンド', kind: 'special', attr: 'bust' },
  badCatFeint: { name: 'わるい猫のフェイント', kind: 'special', attr: 'hand' },
  veilDance: { name: 'ベールの舞', kind: 'special', attr: 'hip' },
  selfieFlash: { name: '自撮りフラッシュ', kind: 'special', attr: 'bust' },
  mochiHipDrop: { name: 'もちもちヒップドロップ', kind: 'special', attr: 'hip' },
  vampireNight: { name: '吸血の夜', kind: 'special', attr: 'bust' }
});

Object.assign(SIG_LINES, {
  blondeMaid: { maidWelcomeHug: { use: ['おかえりなさいませ。……さあ、こちらへ', 'お出迎えの、ぎゅー……ですよ'] } },
  sweetBunny: { bunnyHugDive: { use: ['ぴょーん♡ ぎゅーってしてあげる！', '受け止めてね？ おっぱいから、いくよ〜'] } },
  littleDevilMaid: { devilMaidKiss: { use: ['ご奉仕のキス、いかがですか？♡', 'ほら、唇……ちゅーしていいですよ？'] } },
  silverDevil: { sulkySighPool: { use: ['……ふーんだ。はぁ……', 'かまってくれないなら、ため息で溺れさせちゃう'] } },
  expressionlessSuccubus: { blindSpotStep: { use: ['……見えない？ そう。', '……そこ、死角。'] } },
  sweetCatMaid: { catLapPillow: { use: ['ねこまくら、置いときますにゃ♡', 'ここでお昼寝しよ？ ご主人さま♡'] } },
  demonicLady: { demonicOrderGaze: { use: ['そちらへ逃げるのでしょう？ ……お見通しよ', '跪きなさい。わたくしの唇の前で'] } },
  mischievousDevil: { prankLotion: { use: ['にしし、ぬるぬる〜♡ 転んじゃえ', 'お手手つなご？ ……逃がさないけど♡'] } },
  shyIdol: { shyHeartWave: { use: ['あ、あの……見ててください……！', 'ど、どきどき……届いて……っ'] } },
  pinkSuccubus: { succubusDeclare: { use: ['あと三回で、ぜーんぶ吸ってあげる♡', '宣言するね。……あなたは、わたしの中で果てる'] } },
  bluePrincess: { royalCarpet: { use: ['この道は、わたくしだけのもの', '手に口づけを。……許してあげるわ'] } },
  blackSister: { confessionThrone: { use: ['懺悔室へ、ようこそ', 'お座りなさい。……わたくしの下で'] } },
  silverBunny: { silverHandCatch: { use: ['おいで、おいで……♡', '指、からめちゃお。……ね？'] } },
  assertiveMaid: { assertiveKabedon: { use: ['こっち向いて。……ね？', '目、そらさないで。壁ドン♡'] } },
  muniMuni: { muniSandwichNap: { use: ['添い寝の時間ですよ〜♡', 'むにむに、サンドしてあげますね'] } },
  cosplayer: { badCatFeint: { use: ['にゃーん♡ ……そっちは、うそだにゃ', 'わるい猫の手、こっちだよ？'] } },
  odoriko: { veilDance: { use: ['拍子に合わせて……ほら、腰つき', 'このベールの奥、見たいでしょう？'] } },
  tia: { selfieFlash: { use: ['はい、ちーず♡ いっしょに撮ろ！', 'ゼロ距離ツーショット〜♡'] } },
  yellowHip: { mochiHipDrop: { use: ['えーいっ♡ もちもちヒップドロップ！', 'もちもち、受け止めてね？'] } },
  silverBob: { vampireNight: { use: ['夜はわたくしの時間……', 'さあ、血も心も、波に溶かして'] } }
});

const feat = (enemy, kind, pattern, need, how, name, desc) => ({ enemy, from: 'feat', feat: { kind, ...(pattern ? { pattern } : {}), need, how }, name, desc });
Object.assign(SIG_AWAKENINGS, {
  sig_blondeMaid: feat('blondeMaid', 'charm', 'bust', 3, '「お出迎えの抱擁」に抱かれる', '完璧なお出迎え', '抱擁で吸われる量 ×1.5'),
  sig_sweetBunny: feat('sweetBunny', 'strike', 'landing', 3, '「ぎゅーっとダイブ」に巻きこまれる', '甘えんぼダイブ', 'ダイブで吸われる量 ×1.5'),
  sig_littleDevilMaid: feat('littleDevilMaid', 'presentTouch', null, 2, '差し出された唇に触れてしまう', '小悪魔のご褒美', 'キスで吸われる量 ×1.5、唇の差し出しが 3 ターンに'),
  sig_silverDevil: feat('silverDevil', 'scentTempt', null, 3, '「すねすねのため息」の中で誘惑される', 'かまってほしいの', 'ため息が広がり（半径 2）、誘惑されやすい'),
  sig_expressionlessSuccubus: feat('expressionlessSuccubus', 'charm', 'foot', 3, '「死角の踏みつけ」に踏まれる', '無言の躾け', '踏みつけで吸われる量 ×1.5'),
  sig_sweetCatMaid: feat('sweetCatMaid', 'sofa', null, 3, '「ねこまくら」に座りこむ', 'ご主人さま専用まくら', 'ねこまくらが 3 つになり、座ると 2 ターン動けない'),
  sig_demonicLady: feat('demonicLady', 'charm', 'mouth', 3, '「魔性の命令」に唇を奪われる', '絶対の命令', '命令で吸われる量 ×1.5'),
  sig_mischievousDevil: feat('mischievousDevil', 'slide', null, 3, '「いたずらローション」で滑る', 'いたずらの天才', 'ローションが 9 マスに増える'),
  sig_shyIdol: feat('shyIdol', 'charm', 'bust', 3, '「ときめきウェーブ」に当たる', '本当のセンター', 'ウェーブが 4 つに増え、吸われる量 ×1.4'),
  sig_pinkSuccubus: feat('pinkSuccubus', 'declareFire', null, 1, '「吸精の宣言」どおりに、いかされる', '底なしの吸精', '宣言が「あと 2 回」から始まり、抗うには 3 回いる'),
  sig_bluePrincess: feat('bluePrincess', 'presentTouch', null, 2, '差し出された手に触れてしまう', '王女の寵愛', '手の差し出しが 3 ターンに'),
  sig_blackSister: feat('blackSister', 'charm', 'hip', 3, '「懺悔の玉座」に座られる', '赦されない懺悔', '格子が 5 本・固くなり、玉座 ×1.5'),
  sig_silverBunny: feat('silverBunny', 'charm', 'hand', 3, '「ぎゅっと指絡め」で指を絡められる', 'ほどけない指', '指絡めで吸われる量 ×1.5'),
  sig_assertiveMaid: feat('assertiveMaid', 'wallSlam', null, 3, '「こっち向いて壁ドン」で壁に押しつけられる', '強引なご奉仕', '3 マス押しつけて 2 ターン動けない。吸われる量 ×1.5'),
  sig_muniMuni: feat('muniMuni', 'sofa', null, 3, '「添い寝まくら」に座りこむ', 'むにむに添い寝', 'まくらが 2 つになり、サンド ×1.4'),
  sig_cosplayer: feat('cosplayer', 'strike', 'feint', 3, '「わるい猫のフェイント」の本命に当たる', 'ほんもののわるい猫', 'フェイントで吸われる量 ×1.5'),
  sig_odoriko: feat('odoriko', 'strike', 'rhythm', 3, '「ベールの舞」の拍に当たる', '終わらない舞', '舞が 4 拍に増え、吸われる量 ×1.4'),
  sig_tia: feat('tia', 'charm', 'bust', 3, '「自撮りフラッシュ」の中で谷間へ吸い寄せられる', 'バズり確定', 'フラッシュが広がる（半径 2）'),
  sig_yellowHip: feat('yellowHip', 'strike', 'landing', 3, '「もちもちヒップドロップ」に巻きこまれる', '重量級のもちもち', 'ヒップドロップで吸われる量 ×1.4'),
  sig_silverBob: feat('silverBob', 'charm', 'bust', 3, '「吸血の波」に当たる', '真祖の夜', '波が 4 つに増え、吸われる量 ×1.4')
});

Object.assign(SIG_TRAITS, {
  blondeMaid: { sync: true },        // ご奉仕の連携（あまあま猫耳メイドと）
  sweetCatMaid: { sync: true },
  silverDevil: { edge: true },       // すねて、ためて、甘える
  shyIdol: { edge: true },           // がまんして、がまんして……
  odoriko: { edge: true },           // 焦らしの舞
  pinkSuccubus: { afterglowChase: true },
  silverBob: { afterglowChase: true }
});

// 残した必殺技も、範囲で（第 3 陣）
Object.assign(SIG_DEF_PATCH, {
  silentUrge: { area: { shape: 'cone', len: 3 } },
  justALittleMore: { area: { shape: 'blast', r: 1 } },
  rewardOffer: { area: { shape: 'column', len: 2 } },
  pleaseListen: { area: { shape: 'line', len: 4 } },
  giveUp: { area: { shape: 'blast', r: 1 } },
  leaveItToMe: { area: { shape: 'scatter', r: 1, n: 5 } },
  weakRevealed: { area: { shape: 'cone', len: 3 } },
  lookAtMe: { area: { shape: 'line', len: 5 } },
  giveMeMore: { area: { shape: 'blast', r: 1 } },
  giveMeMana: { area: { shape: 'column', len: 2 } },
  willYouResist: { area: { shape: 'cone', len: 3 } },
  backOpen: { area: { shape: 'scatter', r: 1, n: 4 } },
  lookAwayQ: { area: { shape: 'column', len: 3 } },
  restOffer: { area: { shape: 'blast', r: 1 } },
  provokeTaunt: { area: { shape: 'scatter', r: 2, n: 6 } },
  privateDanceOffer: { area: { shape: 'checker', r: 2 } },
  selfieOffer: { area: { shape: 'cone', len: 3 } },
  signHereOffer: { area: { shape: 'column', len: 2 } },
  bloodSampleOffer: { area: { shape: 'line', len: 3 } }
});

// ==================== 第 4 陣（8 人） ====================
Object.assign(SIG_ROSTER, {
  whipDemoness: ['edgeWhipCrack', 'whipLashBounce'],
  fangTwintail: ['peaceSignOffer', 'twintailWhirl'],
  backlessBeauty: ['chainSwayTease', 'backlessPeachShow'],
  succubusNun: ['confessionOffer', 'fallenBustPrayer', 'fallenAltarLight'],   // 同上
  heartEyeDevil: ['heartEyeOffer', 'heartEyeCrush'],
  nurse: ['checkupOffer', 'feverDeclare'],
  latexGal: ['shinyBendOver', 'enamelHipShove'],
  roseMaid: ['teaTimeOffer', 'roseTeaScent']
});

Object.assign(SIG_SKILL_DEFS, {
  // 鞭と爪の魔族のお姉さん（胸・手・口）：壁で跳ね返る、しなる鞭
  whipLashBounce: SIG({ kind: 'strike', pattern: 'bounce', len: 7, bounces: 1, charm: 'hand', mpRate: 0.16, attr: 'hand', label: 'しなる鞭', awake: { bounces: 2, len: 10, mpRate: 0.24 } },
    { attr: 'hand', se: 'punishSlap', motion: 'skill_sexyPose' }),
  // 八重歯ツインテ（手・胸・脚）：ツインテをぶんぶん回して、波紋が広がる
  twintailWhirl: SIG({ kind: 'strike', pattern: 'ripple', waves: 3, charm: 'hand', mpRate: 0.13, attr: 'hand', label: 'ぶんぶんツインテ', awake: { waves: 4, mpRate: 0.18 } },
    { attr: 'hand', se: 'kittenTease', motion: 'skill_blowKiss' }),
  // 背中見せの黒髪お姉さん（尻）：背中を見せつけて、背中越しに桃尻
  backlessPeachShow: SIG([
    { kind: 'present', charm: 'hip', turns: 2, label: '背中、見ていいのよ', awake: { turns: 3 } },
    { kind: 'strike', pattern: 'charm', charm: 'hip', mpRate: 0.16, attr: 'hip', label: '背中越しの桃尻', awake: { mpRate: 0.24 } }
  ], { attr: 'hip', se: 'hipBounce', motion: 'skill_sexyPose' }),
  // 堕ちたシスター淫魔（胸・脚・口）：堕落の祭壇を築いて、堕天の光を降らせる
  fallenAltarLight: SIG([
    { kind: 'terrain', terrain: 'stage', r: 2, label: '堕落の祭壇' },
    { kind: 'strike', pattern: 'safe', r: 3, holes: 3, charm: 'bust', mpRate: 0.14, attr: 'bust', label: '堕天の光', awake: { holes: 2, r: 4, mpRate: 0.2 } }
  ], { attr: 'bust', se: 'succubusSuck', motion: 'skill_sexyPose' }),
  // ハート目のおっぱいサキュバス（胸・口）：ハートの眼差しで引き寄せて、胸の形のプレス
  heartEyeCrush: SIG([
    { kind: 'push', pull: true, n: 3, range: 4, label: 'ハートの眼差し' },
    { kind: 'strike', pattern: 'charm', charm: 'bust', mpRate: 0.18, attr: 'bust', label: '爆乳プレス', awake: { mpRate: 0.27 } }
  ], { attr: 'bust', se: 'muchiPress', motion: 'skill_sexyPose' }),
  // 片目隠れの看護師（胸・手）：検温の宣言。あと 3 回で、熱が上がりきる
  feverDeclare: SIG({ kind: 'declare', count: 3, range: 4, resistNeed: 2, label: '検温の宣言', awake: { count: 2, resistNeed: 3 } },
    { attr: 'hand', se: 'pamperPat', motion: 'skill_blowKiss' }),
  // エナメルの銀髪ギャル（尻）：てかてかの床を作って、お尻で押し出す
  enamelHipShove: SIG([
    { kind: 'terrain', terrain: 'slick', n: 6, r: 2, attr: 'hip', label: 'エナメルのてかり', awake: { n: 9 } },
    { kind: 'push', n: 2, range: 1, wallMpRate: 0.18, wallPin: 1, attr: 'hip', charm: 'hip', label: 'エナメルのお尻ドン', awake: { n: 3, wallMpRate: 0.27, wallPin: 2 } }
  ], { attr: 'hip', se: 'thud', motion: 'skill_sexyPose' }),
  // 薔薇のゴスロリメイド（胸・口）：薔薇の紅茶の香りと、胸元の見せつけ
  roseTeaScent: SIG([
    { kind: 'terrain', terrain: 'scent', r: 1, mpRate: 0.06, attr: 'mouth', charm: 'mouth', label: '薔薇の紅茶の香り', temptChance: 0.35, awake: { r: 2, temptChance: 0.5 } },
    { kind: 'present', charm: 'bust', turns: 2, label: 'お茶のあとは、こちらへ' }
  ], { attr: 'mouth', se: 'teacupClink', motion: 'skill_blowKiss' })
});

Object.assign(SIG_SKILL_NUMS, {
  whipLashBounce: nums(6, 5), twintailWhirl: nums(4, 6), backlessPeachShow: nums(3, 7), fallenAltarLight: nums(5, 8),
  heartEyeCrush: nums(4, 6), feverDeclare: nums(4, 12), enamelHipShove: nums(1, 6), roseTeaScent: nums(4, 8)
});

Object.assign(SIG_SKILL_NAMES, {
  whipLashBounce: { name: 'しなる鞭', kind: 'special', attr: 'hand' },
  twintailWhirl: { name: 'ぶんぶんツインテ', kind: 'special', attr: 'hand' },
  backlessPeachShow: { name: '背中越しの桃尻', kind: 'special', attr: 'hip' },
  fallenAltarLight: { name: '堕天の光', kind: 'special', attr: 'bust' },
  heartEyeCrush: { name: '爆乳プレス', kind: 'special', attr: 'bust' },
  feverDeclare: { name: '検温の宣言', kind: 'special', attr: 'hand' },
  enamelHipShove: { name: 'エナメルのお尻ドン', kind: 'special', attr: 'hip' },
  roseTeaScent: { name: '薔薇の紅茶', kind: 'special', attr: 'mouth' }
});

Object.assign(SIG_LINES, {
  whipDemoness: { whipLashBounce: { use: ['よけたつもり？ 鞭は、壁で返ってくるのよ', 'ぴしっ……♡ ほら、躾けの時間'] } },
  fangTwintail: { twintailWhirl: { use: ['ぶんぶーん♪ ツインテ、当たっちゃえ！', 'えへへ、くるくる〜♡ 目、回った？'] } },
  backlessBeauty: { backlessPeachShow: { use: ['背中、見ていいのよ……触れたいなら、どうぞ', '振り返らないわ。……お尻だけ、見てなさい'] } },
  succubusNun: { fallenAltarLight: { use: ['祭壇へ、どうぞ。……堕ちる祈りを捧げましょう', '光のすき間だけが、あなたの救い'] } },
  heartEyeDevil: { heartEyeCrush: { use: ['ハートの目、見ちゃったね♡ ……おいで', 'おっぱいで、ぎゅーって潰してあげる♡'] } },
  nurse: { feverDeclare: { use: ['お熱、測りましょうね。……あと三回で、上がりきります', '検温の時間です。……我慢しなくて、いいんですよ'] } },
  latexGal: { enamelHipShove: { use: ['てかてかの床、すべるよ〜？ お尻ドン♡', 'エナメル、ぴったりでしょ？ ほら、壁まで'] } },
  roseMaid: { roseTeaScent: { use: ['薔薇の紅茶、いかがですか？', 'お茶のあとは……こちらへ、どうぞ'] } }
});

Object.assign(SIG_AWAKENINGS, {
  sig_whipDemoness: feat('whipDemoness', 'strike', 'bounce', 3, '「しなる鞭」に打たれる', '女王の鞭さばき', '鞭が 2 回跳ね返り、長く・強くなる（×1.5）'),
  sig_fangTwintail: feat('fangTwintail', 'charm', 'hand', 3, '「ぶんぶんツインテ」で指を絡められる', 'とまらないツインテ', '波紋が 4 つに増え、吸われる量 ×1.4'),
  sig_backlessBeauty: feat('backlessBeauty', 'presentTouch', null, 2, '見せつけられた背中（お尻）に触れてしまう', '振り向かない誘惑', '見せつけが 3 ターンに、桃尻 ×1.5'),
  sig_succubusNun: feat('succubusNun', 'strike', 'safe', 3, '「堕天の光」に打たれる', '狭き堕落の門', '光が広がり（4 マス）、安全な穴が 2 つに減る。吸われる量 ×1.4'),
  sig_heartEyeDevil: feat('heartEyeDevil', 'charm', 'bust', 3, '「爆乳プレス」で谷間へ吸い寄せられる', 'ハートの深淵', 'プレスで吸われる量 ×1.5'),
  sig_nurse: feat('nurse', 'declareFire', null, 1, '「検温の宣言」どおりに、いかされる', '下がらない熱', '宣言が「あと 2 回」から始まり、抗うには 3 回いる'),
  sig_latexGal: feat('latexGal', 'wallSlam', null, 3, '「エナメルのお尻ドン」で壁に押しつけられる', 'てかてかの檻', 'てかりが 9 マスに増え、3 マス押しつけて 2 ターン動けない'),
  sig_roseMaid: feat('roseMaid', 'scentTempt', null, 3, '「薔薇の紅茶の香り」の中で誘惑される', '薔薇園のティータイム', '香りが広がり（半径 2）、誘惑されやすい')
});

Object.assign(SIG_TRAITS, {
  whipDemoness: { edge: true },          // 焦らしの名人
  succubusNun: { permit: true },         // 堕ちていいのよ
  heartEyeDevil: { afterglowChase: true },
  nurse: { permit: true }                // 弱っているほど、手厚く
});

Object.assign(SIG_DEF_PATCH, {
  edgeWhipCrack: { area: { shape: 'line', len: 3 } },
  peaceSignOffer: { area: { shape: 'cone', len: 3 } },
  chainSwayTease: { area: { shape: 'scatter', r: 1, n: 4 } },
  checkupOffer: { area: { shape: 'blast', r: 1 } },
  shinyBendOver: { area: { shape: 'column', len: 2 } },
  teaTimeOffer: { area: { shape: 'blast', r: 1 } }
});
