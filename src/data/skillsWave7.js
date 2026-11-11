// File: src/data/skillsWave7.js
// 追加キャラ11体（第3弾）の技の定義（構造のみ。数値は balance.js の skills）。skills.js / defeatSkills.js に合流する。
//   銀髪の吸血鬼（胸・手）：ていねいな敬語で血を「いただく」。吸血の印がついていると、胸で大きく吸う
//   鞭と爪の魔族のお姉さん（胸・手・口）：焦らしの名人（balance.expDensity.specialists）。鞭の跡がついていると、爪と胸で大きく吸う
//   八重歯ツインテ（手・胸・足）：からかってドキドキさせ、ドキドキしているところを胸で吸う
//   ゴーグルの盗賊お姉さん（胸・足）：当たるたびに雪辱ポイントを盗む（倒すと取り返せる。def.steal）
//   背中見せの黒髪お姉さん（尻）：振り向きざまに目移りさせ、背中ごしのおしりで吸う
//   堕ちたシスター淫魔（胸・足・口）：懺悔させて堕落させ、堕落しているところを胸で吸う
//   ハート目のおっぱいサキュバス（胸・口）：胸がとても強い。骨抜きにしてから爆乳で潰す
//   片目隠れの看護師（胸・手）：治療と吸精。MP を回復させてから、いっぱい吸う（def.mpHeal）
//   エナメルの銀髪ギャル（尻）：前かがみで体勢を崩させ、エナメルのおしりで潰す
//   見習いサキュバス（胸・手）：はじめは自信がなく、よく失敗する。決まるほど・教わるほど自信がつき、強くなる（enemyTraits.js の見習いの自信）
//   薔薇のゴスロリメイド（胸・口）：敬語でお茶に誘い、依存させてから胸でご奉仕する
// どの子も「その子の技でかかる状態」のときに、決め技が大きく吸う（balance の bonusWhen）
export const WAVE7_SKILL_DEFS = {
  // ---- 銀髪の吸血鬼（胸・手）----
  nightPalmStroke: { category: 'attack', attr: 'hand', fx: 'hit', se: 'handDrain',
    cond: { id: 'bloodThirst', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  vampireCradleHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'squeezeHug', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  bloodSampleOffer: { category: 'special', attr: 'hand', fx: 'pose', se: 'ladyCurtsy', motion: 'skill_blowKiss',
    resist: 'dodge', gentle: true, cond: { id: 'bloodThirst', gain: 2 }, acceptStatus: { id: 'bitten', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  crimsonBeckon: { category: 'special', attr: 'hand', fx: 'blowKiss', se: 'kissAir', motion: 'skill_blowKiss', windupSe: 'ladyCurtsy',
    cond: { id: 'bloodThirst', gain: 1.2 }, status: { id: 'charmed', turns: 1, chance: 0.4 }, evolve: { type: 'debuff_max', need: 1 } },
  bloodPafuDrain: { category: 'special', attr: 'bust', fx: 'embrace', se: 'vacuumKiss', motion: 'skill_sexyPose', windupSe: 'ladyCurtsy',
    cond: { id: 'bloodThirst', gain: 1.5 }, status: { id: 'bitten', turns: 2, chance: 0.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  eternalNightFeast: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'vacuumKiss',
    cond: { id: 'bloodThirst', gain: 3 }, status: { id: 'bitten', turns: 3, chance: 1 }, advancedFrom: 'vampireCradleHold' },

  // ---- 鞭と爪の魔族のお姉さん（胸・手・口）：焦らしの名人 ----
  clawTrace: { category: 'attack', attr: 'hand', fx: 'hit', se: 'handDrain',
    cond: { id: 'whipTraining', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  whipBindHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'punishSlap', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  kneelOffer: { category: 'special', attr: 'mouth', fx: 'pose', se: 'punishSlap', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'whipTraining', gain: 2 }, acceptStatus: { id: 'whipped', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  // 寸止めの鞭：MP に関係なく、経験値をよく濃くする
  edgeWhipCrack: { category: 'special', attr: 'hand', fx: 'hit', se: 'punishSlap', motion: 'skill_sexyPose', windupSe: 'warning', densify: 2.2,
    cond: { id: 'whipTraining', gain: 1.2 }, status: { id: 'whipped', turns: 3, chance: 0.6 }, evolve: { type: 'debuff_max', need: 1 } },
  clawBustPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'punishSlap',
    cond: { id: 'whipTraining', gain: 1.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  endlessEdgeLesson: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_sexyPose', windupSe: 'punishSlap', densify: 3,
    cond: { id: 'whipTraining', gain: 3 }, status: { id: 'whipped', turns: 3, chance: 1 }, advancedFrom: 'whipBindHold' },

  // ---- 八重歯ツインテ（手・胸・足）----
  vSignPoke: { category: 'attack', attr: 'hand', fx: 'hit', se: 'kittenTouch',
    cond: { id: 'fangTease', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  twintailWrapHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'squeezeHug', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  peaceSignOffer: { category: 'special', attr: 'hand', fx: 'pose', se: 'kittenTease', motion: 'skill_blowKiss',
    resist: 'dodge', gentle: true, cond: { id: 'fangTease', gain: 2 }, acceptStatus: { id: 'flustered', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  thighhighStomp: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'skill_sexyPose', windupSe: 'heelStep',
    cond: { id: 'fangTease', gain: 1.2 }, status: { id: 'slowed', turns: 2, chance: 0.6 }, evolve: { type: 'debuff_max', need: 1 } },
  fangGrinPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuBounce', motion: 'skill_sexyPose', windupSe: 'kittenTease',
    cond: { id: 'fangTease', gain: 1.5 }, status: { id: 'flustered', turns: 2, chance: 0.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  punkRiotSqueeze: { category: 'special', attr: 'hand', fx: 'embrace', se: 'handDrain', motion: 'skill_sexyPose', windupSe: 'kittenTease',
    cond: { id: 'fangTease', gain: 3 }, status: { id: 'flustered', turns: 3, chance: 1 }, advancedFrom: 'twintailWrapHold' },

  // ---- ゴーグルの盗賊お姉さん（胸・足）：当たるたびに、雪辱ポイントを盗む（steal：盗む量の倍率）----
  brushPastSquish: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'thiefSwipe', steal: 1,
    cond: { id: 'pickpocketHabit', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  thighLockFrisk: { category: 'bind', attr: 'foot', fx: 'embrace', se: 'thighSquish', bindExpMul: 1.4, steal: 2, evolve: { type: 'finish', need: 1 } },
  stickUpOffer: { category: 'special', attr: 'bust', fx: 'pose', se: 'warning', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'pickpocketHabit', gain: 2 }, acceptStatus: { id: 'exposed', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  sweepPickpocket: { category: 'special', attr: 'foot', fx: 'stomp', se: 'heartSteal', motion: 'skill_sexyPose', windupSe: 'thiefSwipe', steal: 1.5,
    cond: { id: 'pickpocketHabit', gain: 1.2 }, status: { id: 'tripped', turns: 1, chance: 0.4 }, evolve: { type: 'debuff_max', need: 1 } },
  lootPafuPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'thiefSwipe', steal: 2,
    cond: { id: 'pickpocketHabit', gain: 1.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  grandHeistHug: { category: 'special', attr: 'bust', fx: 'embrace', se: 'heartSteal', motion: 'skill_sexyPose', windupSe: 'thiefSwipe', steal: 4,
    cond: { id: 'pickpocketHabit', gain: 3 }, status: { id: 'exposed', turns: 3, chance: 1 }, advancedFrom: 'thighLockFrisk' },

  // ---- 背中見せの黒髪お姉さん（尻）----
  glanceBackSway: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipStroke',
    cond: { id: 'backView', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  hipSeatHold: { category: 'bind', attr: 'hip', fx: 'embrace', se: 'hipBounce', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  overShoulderOffer: { category: 'special', attr: 'hip', fx: 'pose', se: 'peekWink', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'backView', gain: 2 }, acceptStatus: { id: 'feinted', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  chainSwayTease: { category: 'special', attr: 'hip', fx: 'pose', se: 'musicBox', motion: 'skill_sexyPose', windupSe: 'peekWink',
    cond: { id: 'backView', gain: 1.2 }, status: { id: 'feinted', turns: 3, chance: 0.7 }, evolve: { type: 'debuff_max', need: 1 } },
  backlessHipPress: { category: 'special', attr: 'hip', fx: 'embrace', se: 'hipBounce', motion: 'skill_sexyPose', windupSe: 'peekWink',
    cond: { id: 'backView', gain: 1.5 }, status: { id: 'gazeLocked', turns: 2, chance: 0.4 }, evolve: { type: 'exp_absorbed', need: 200 } },
  goldenBackFinale: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'musicBox',
    cond: { id: 'backView', gain: 3 }, status: { id: 'feinted', turns: 3, chance: 1 }, advancedFrom: 'hipSeatHold' },

  // ---- 堕ちたシスター淫魔（胸・足・口）----
  sinfulBlessKiss: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'kissDrain',
    cond: { id: 'fallenPrayer', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  habitPafuHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  confessionOffer: { category: 'special', attr: 'mouth', fx: 'pose', se: 'holyChime', motion: 'skill_blowKiss',
    resist: 'dodge', gentle: true, cond: { id: 'fallenPrayer', gain: 2 }, acceptStatus: { id: 'corrupted', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  stockingPrayerStep: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'skill_sexyPose', windupSe: 'holyChime',
    cond: { id: 'fallenPrayer', gain: 1.2 }, status: { id: 'weakened', turns: 2, chance: 0.6 }, evolve: { type: 'debuff_max', need: 1 } },
  fallenBustPrayer: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'repentToll',
    cond: { id: 'fallenPrayer', gain: 1.5 }, status: { id: 'corrupted', turns: 2, chance: 0.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  blackMassEmbrace: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'repentToll',
    cond: { id: 'fallenPrayer', gain: 3 }, status: { id: 'corrupted', turns: 3, chance: 1 }, advancedFrom: 'habitPafuHold' },

  // ---- ハート目のおっぱいサキュバス（胸・口）：胸がとても強い ----
  heavyBustBounce: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'pafuBounce',
    cond: { id: 'heartBust', gain: 0.7 }, evolve: { type: 'repeated_use', need: 15 } },
  cleavageCaptureHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain', bindExpMul: 1.7, evolve: { type: 'finish', need: 1 } },
  heartEyeOffer: { category: 'special', attr: 'bust', fx: 'pose', se: 'temptPrelude', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'heartBust', gain: 2 }, acceptStatus: { id: 'limp', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  tongueHeartKiss: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'kissAir', motion: 'skill_blowKiss', windupSe: 'temptPrelude',
    cond: { id: 'heartBust', gain: 1.2 }, status: { id: 'charmed', turns: 1, chance: 0.45 }, evolve: { type: 'debuff_max', need: 1 } },
  megaBustCrush: { category: 'special', attr: 'bust', fx: 'embrace', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'pafuBounce', densify: 2,
    cond: { id: 'heartBust', gain: 1.5 }, status: { id: 'limp', turns: 2, chance: 0.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  infiniteCleavage: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'pafuBounce', densify: 3,
    cond: { id: 'heartBust', gain: 3 }, status: { id: 'limp', turns: 3, chance: 1 }, advancedFrom: 'cleavageCaptureHold' },

  // ---- 片目隠れの看護師（胸・手）：治療と吸精（mpHeal：吸う前に、最大MPのこれだけ回復させる）----
  pulseCheckTouch: { category: 'attack', attr: 'hand', fx: 'hit', se: 'pamperPat',
    cond: { id: 'checkupHabit', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  examBedHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'squeezeHug', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  checkupOffer: { category: 'special', attr: 'hand', fx: 'pose', se: 'pamperHum', motion: 'skill_blowKiss', mpHeal: 0.2,
    resist: 'dodge', gentle: true, cond: { id: 'checkupHabit', gain: 2 }, acceptStatus: { id: 'treated', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  healingHands: { category: 'special', attr: 'hand', fx: 'pose', se: 'pamperPat', motion: 'skill_blowKiss', windupSe: 'pamperHum', mpHeal: 0.15,
    cond: { id: 'checkupHabit', gain: 1.2 }, status: { id: 'treated', turns: 3, chance: 0.7 }, evolve: { type: 'debuff_max', need: 1 } },
  bustSampleDrain: { category: 'special', attr: 'bust', fx: 'embrace', se: 'vacuumSample', motion: 'skill_sexyPose', windupSe: 'pamperHum',
    cond: { id: 'checkupHabit', gain: 1.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  intensiveCarePafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'pamperHum', mpHeal: 0.3,
    cond: { id: 'checkupHabit', gain: 3 }, status: { id: 'treated', turns: 3, chance: 1 }, advancedFrom: 'examBedHold' },

  // ---- エナメルの銀髪ギャル（尻）----
  enamelHipTap: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipBounce',
    cond: { id: 'latexShine', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  garterHipHold: { category: 'bind', attr: 'hip', fx: 'embrace', se: 'hipStroke', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  lookBackOffer: { category: 'special', attr: 'hip', fx: 'pose', se: 'peekWink', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'latexShine', gain: 2 }, acceptStatus: { id: 'gazeLocked', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  shinyBendOver: { category: 'special', attr: 'hip', fx: 'pose', se: 'peekWink', motion: 'skill_sexyPose', windupSe: 'hipStroke',
    cond: { id: 'latexShine', gain: 1.2 }, status: { id: 'offBalance', turns: 2, chance: 0.7 }, evolve: { type: 'debuff_max', need: 1 } },
  enamelHipCrush: { category: 'special', attr: 'hip', fx: 'stomp', se: 'thud', motion: 'skill_sexyPose', windupSe: 'warning',
    cond: { id: 'latexShine', gain: 1.5 }, status: { id: 'tripped', turns: 1, chance: 0.3 }, evolve: { type: 'exp_absorbed', need: 200 } },
  patentLeatherCage: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'hipStroke',
    cond: { id: 'latexShine', gain: 3 }, status: { id: 'offBalance', turns: 3, chance: 1 }, advancedFrom: 'garterHipHold' },

  // ---- 見習いサキュバス（胸・手）：自信がつくほど強くなる（enemyTraits.js）----
  shakyHandTouch: { category: 'attack', attr: 'hand', fx: 'hit', se: 'shyPlea',
    cond: { id: 'apprenticeBond', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  practiceHugHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'squeezeHug', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  practiceOffer: { category: 'special', attr: 'hand', fx: 'pose', se: 'shyPlea', motion: 'skill_blowKiss',
    resist: 'dodge', gentle: true, cond: { id: 'apprenticeBond', gain: 2 }, acceptStatus: { id: 'hesitant', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  braveBlowKiss: { category: 'special', attr: 'hand', fx: 'blowKiss', se: 'kissAir', motion: 'skill_blowKiss', windupSe: 'shyPlea',
    cond: { id: 'apprenticeBond', gain: 1.2 }, status: { id: 'hesitant', turns: 3, chance: 0.6 }, evolve: { type: 'debuff_max', need: 1 } },
  learnedPafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuBounce', motion: 'skill_sexyPose', windupSe: 'shyPlea',
    cond: { id: 'apprenticeBond', gain: 1.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  graduationDrain: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'temptPrelude',
    cond: { id: 'apprenticeBond', gain: 3 }, status: { id: 'hesitant', turns: 3, chance: 1 }, advancedFrom: 'practiceHugHold' },

  // ---- 薔薇のゴスロリメイド（胸・口）----
  roseLipTouch: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'kissDrain',
    cond: { id: 'roseService', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  pearlBustHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  teaTimeOffer: { category: 'special', attr: 'mouth', fx: 'pose', se: 'teacupClink', motion: 'skill_blowKiss',
    resist: 'dodge', gentle: true, cond: { id: 'roseService', gain: 2 }, acceptStatus: { id: 'dependent', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  thornWhisper: { category: 'special', attr: 'mouth', fx: 'breath', se: 'sweetWhisper', motion: 'skill_pinkBreath', windupSe: 'maidBell',
    cond: { id: 'roseService', gain: 1.2 }, status: { id: 'weakened', turns: 2, chance: 0.6 }, evolve: { type: 'debuff_max', need: 1 } },
  roseBustService: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuBounce', motion: 'skill_sexyPose', windupSe: 'maidBell',
    cond: { id: 'roseService', gain: 1.5 }, status: { id: 'dependent', turns: 2, chance: 0.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  eternalRoseGarden: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'teacupClink',
    cond: { id: 'roseService', gain: 3 }, status: { id: 'dependent', turns: 3, chance: 1 }, advancedFrom: 'pearlBustHold' }
};

export const WAVE7_SKILL_NAMES = {
  nightPalmStroke: { name: '夜の手さすり', kind: 'basic', attr: 'hand' },
  vampireCradleHold: { name: '吸血姫の抱擁', kind: 'bind', attr: 'bust' },
  bloodSampleOffer: { name: '少しだけ、いただいてもよろしいですか？', kind: 'special', attr: 'hand' },
  crimsonBeckon: { name: '紅い瞳の手招き', kind: 'special', attr: 'hand' },
  bloodPafuDrain: { name: '吸血ぱふぱふ', kind: 'special', attr: 'bust' },
  eternalNightFeast: { name: '永夜の晩餐', kind: 'special', attr: 'bust' },

  clawTrace: { name: '爪なぞり', kind: 'basic', attr: 'hand' },
  whipBindHold: { name: '鞭縛りの胸責め', kind: 'bind', attr: 'bust' },
  kneelOffer: { name: '跪きなさい？', kind: 'special', attr: 'mouth' },
  edgeWhipCrack: { name: '寸止めの鞭', kind: 'special', attr: 'hand' },
  clawBustPress: { name: '爪と胸の挟み責め', kind: 'special', attr: 'bust' },
  endlessEdgeLesson: { name: '終わらない寸止め調教', kind: 'special', attr: 'mouth' },

  vSignPoke: { name: 'ピースでつんつん', kind: 'basic', attr: 'hand' },
  twintailWrapHold: { name: 'ツインテ巻きつけホールド', kind: 'bind', attr: 'bust' },
  peaceSignOffer: { name: 'ねぇおにぃ、ピースして？', kind: 'special', attr: 'hand' },
  thighhighStomp: { name: 'ニーハイふみふみ', kind: 'special', attr: 'foot' },
  fangGrinPress: { name: 'にやにや胸押しつけ', kind: 'special', attr: 'bust' },
  punkRiotSqueeze: { name: 'パンク・ぜんぶ搾り', kind: 'special', attr: 'hand' },

  brushPastSquish: { name: 'すれ違いむにゅ', kind: 'basic', attr: 'bust' },
  thighLockFrisk: { name: '太もも絞めの物色', kind: 'bind', attr: 'foot' },
  stickUpOffer: { name: '動かないで。持ち物、見せて？', kind: 'special', attr: 'bust' },
  sweepPickpocket: { name: '足払いスリ', kind: 'special', attr: 'foot' },
  lootPafuPress: { name: '戦利品ぱふぱふ', kind: 'special', attr: 'bust' },
  grandHeistHug: { name: '大盗賊の根こそぎ抱擁', kind: 'special', attr: 'bust' },

  glanceBackSway: { name: '振り向きざまの腰ゆれ', kind: 'basic', attr: 'hip' },
  hipSeatHold: { name: 'おしり乗せホールド', kind: 'bind', attr: 'hip' },
  overShoulderOffer: { name: '……見たいの？', kind: 'special', attr: 'hip' },
  chainSwayTease: { name: '背中のチェーン揺らし', kind: 'special', attr: 'hip' },
  backlessHipPress: { name: '背中ごしのヒッププレス', kind: 'special', attr: 'hip' },
  goldenBackFinale: { name: '黄金の後ろ姿', kind: 'special', attr: 'hip' },

  sinfulBlessKiss: { name: '堕落の祝福キス', kind: 'basic', attr: 'mouth' },
  habitPafuHold: { name: '修道服ぱふぱふの抱擁', kind: 'bind', attr: 'bust' },
  confessionOffer: { name: '懺悔、なさいますか？', kind: 'special', attr: 'mouth' },
  stockingPrayerStep: { name: '白ニーソの踏み祈り', kind: 'special', attr: 'foot' },
  fallenBustPrayer: { name: '堕天の胸祈祷', kind: 'special', attr: 'bust' },
  blackMassEmbrace: { name: '黒ミサの抱擁', kind: 'special', attr: 'bust' },

  heavyBustBounce: { name: 'たぷんっ', kind: 'basic', attr: 'bust' },
  cleavageCaptureHold: { name: '谷間捕獲ホールド', kind: 'bind', attr: 'bust' },
  heartEyeOffer: { name: 'ねぇ、おっぱい……触りたい？', kind: 'special', attr: 'bust' },
  tongueHeartKiss: { name: 'ぺろりハートキス', kind: 'special', attr: 'mouth' },
  megaBustCrush: { name: '爆乳プレス', kind: 'special', attr: 'bust' },
  infiniteCleavage: { name: '無限谷間', kind: 'special', attr: 'bust' },

  pulseCheckTouch: { name: '脈拍チェック', kind: 'basic', attr: 'hand' },
  examBedHold: { name: '診察台の抱擁', kind: 'bind', attr: 'bust' },
  checkupOffer: { name: '診察、受けていきますか？', kind: 'special', attr: 'hand' },
  healingHands: { name: '回復の手当て', kind: 'special', attr: 'hand' },
  bustSampleDrain: { name: '胸での採取', kind: 'special', attr: 'bust' },
  intensiveCarePafu: { name: '集中治療ぱふぱふ', kind: 'special', attr: 'bust' },

  enamelHipTap: { name: 'エナメル尻タッチ', kind: 'basic', attr: 'hip' },
  garterHipHold: { name: 'ガーター尻締めホールド', kind: 'bind', attr: 'hip' },
  lookBackOffer: { name: '……あんた、どこ見てんの？', kind: 'special', attr: 'hip' },
  shinyBendOver: { name: 'つやつや前かがみ', kind: 'special', attr: 'hip' },
  enamelHipCrush: { name: 'エナメルヒップ潰し', kind: 'special', attr: 'hip' },
  patentLeatherCage: { name: 'エナメルの檻', kind: 'special', attr: 'hip' },

  shakyHandTouch: { name: 'おそるおそるタッチ', kind: 'basic', attr: 'hand' },
  practiceHugHold: { name: '練習のぎゅー', kind: 'bind', attr: 'bust' },
  practiceOffer: { name: 'れ、練習台に……なってくれますか？', kind: 'special', attr: 'hand' },
  braveBlowKiss: { name: 'がんばって投げキッス', kind: 'special', attr: 'hand' },
  learnedPafu: { name: '教わったとおりのぱふぱふ', kind: 'special', attr: 'bust' },
  graduationDrain: { name: '一人前の吸精', kind: 'special', attr: 'bust' },

  roseLipTouch: { name: '薔薇の口づけ', kind: 'basic', attr: 'mouth' },
  pearlBustHold: { name: '真珠と胸の抱擁', kind: 'bind', attr: 'bust' },
  teaTimeOffer: { name: 'お茶の時間にいたしますか？', kind: 'special', attr: 'mouth' },
  thornWhisper: { name: '薔薇の棘のささやき', kind: 'special', attr: 'mouth' },
  roseBustService: { name: '薔薇の胸ご奉仕', kind: 'special', attr: 'bust' },
  eternalRoseGarden: { name: '永遠の薔薇園', kind: 'special', attr: 'bust' }
};
