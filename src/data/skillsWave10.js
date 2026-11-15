// File: src/data/skillsWave10.js
// 強敵22体（第6弾・tuika4）の技。拘束は持たない。手ごわく、独特な行動をする（battle/combatWave10.js）。
//   定義（WAVE10_SKILL_DEFS）は skills.js、名前（WAVE10_SKILL_NAMES）は defeatSkills.js、数値（WAVE10_SKILL_NUMS）は balance.js の skills に合流する。
//
// 1〜6 は双子（二人一組で出る。pair）
//   鎖の双子（くさり・りーど）：二人の間に鎖を張る／リードで遠くへ行かせない
//   写し身の双子（もも・すみれ）：体力を分け合う（どちらを叩いても同じ体力が減る）。離れていると回復。左右から挟む
//   味見の双子（あお・きい）：交互にしか動かない。あおが「味見の印」をため、きいが印を全部使って吸う
// 当てる技の新しい性質
//   hipLoad n    お尻のずっしり（尻の重み）が n 段たまる。重いほど吸われやすく、足が動かないことがある。近くにいる間は抜けない
//   tasteMark n  味見の印が n つたまる／tasteFeast：印を全部使って、印 1 つにつき大きく吸う
//   sinScale     罪（触れた・誘いに乗った・果てた回数）が多いほど重い／advancePerm：いまの永続デバフを進める
//   tabCollect   ツケ（見られていた間にたまる代金）を、お金から取り立てる。足りない分はお尻の重み
//   drowsy n     眠気が n たまる（満タンで眠る）
// 仕掛けの新しい種類（setup.kind）
//   leash（リード）・wager（賭け）・steal（武器を奪う）・overtime（残業）・pointSeal（点穴）・foxTrick（化かし）・smoke（煙玉）
//   quiz（抜き打ちテスト）・confess（告解）・kneel（懺悔のひざまずき）・tab（ツケ）・drowsy（子守歌）・command（指揮）・serve（配膳）・buzz（いいね）

const SETUP = (setup, extra = {}) => ({ category: 'special', setup, ...extra });

export const WAVE10_SKILL_DEFS = {
  // ---- 鎖の双子・姉くさり（足・胸）----
  chainHeelStep: { category: 'attack', attr: 'foot', fx: 'stomp', se: 'heelStep', cond: { id: 'chainBound', gain: 0.6 } },
  chainTether: SETUP({ kind: 'barrier', shape: 'line', turns: 6, hp: 3, label: '手錠の鎖', chain: true }, { attr: 'foot', se: 'lockClick', motion: 'skill_sexyPose', windupSe: 'lockClick' }),
  cuffedStomp: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'skill_sexyPose', windupSe: 'lockClick',
    cond: { id: 'chainBound', gain: 1.5 }, status: { id: 'weakened', turns: 2, chance: 0.5 } },
  chainBustLock: { category: 'special', attr: 'bust', fx: 'embrace', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'lockClick',
    stereo: true, cond: { id: 'chainBound', gain: 1.5 }, status: { id: 'cornered', turns: 2, chance: 0.6 } },
  chainedHeaven: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'lockClick',
    stereo: true, cond: { id: 'chainBound', gain: 3 }, advancedFrom: 'chainBustLock' },

  // ---- 鎖の双子・妹りーど（足・口）----
  leashLick: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'tasteLick', cond: { id: 'leashWalk', gain: 0.6 } },
  walkiesLeash: SETUP({ kind: 'leash', r: 2, turns: 4, label: 'おさんぽリード' }, { attr: 'mouth', se: 'lockClick', motion: 'skill_blowKiss', windupSe: 'insultGiggle' }),
  leashTug: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'vacuumKiss', motion: 'skill_blowKiss', windupSe: 'insultGiggle',
    pull: true, cond: { id: 'leashWalk', gain: 1.5 }, status: { id: 'flustered', turns: 2, chance: 0.5 } },
  pawStepTease: { category: 'special', attr: 'foot', fx: 'stomp', se: 'thighSquish', motion: 'skill_sexyPose', windupSe: 'heelStep',
    cond: { id: 'leashWalk', gain: 1.4 }, status: { id: 'cowed', turns: 2, chance: 0.5 } },
  leashedForever: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_blowKiss', windupSe: 'insultGiggle',
    pull: true, cond: { id: 'leashWalk', gain: 3 }, advancedFrom: 'leashTug' },

  // ---- 写し身の双子・もも（胸・口）----
  peachNuzzle: { category: 'attack', attr: 'bust', fx: 'hit', se: 'pafuBounce', cond: { id: 'mirrorHeart', gain: 0.6 } },
  peachSwap: SETUP({ kind: 'twinSwap', label: '写し身の入れ替わり' }, { attr: 'bust', se: 'jiangshiHop', motion: 'skill_sexyPose' }),
  sandwichPafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'pafuBounce',
    stereo: true, cond: { id: 'mirrorHeart', gain: 1.5 }, status: { id: 'cornered', turns: 2, chance: 0.7 } },
  peachTongue: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'tasteLick', motion: 'skill_blowKiss', windupSe: 'kissAir',
    cond: { id: 'mirrorHeart', gain: 1.3 }, status: { id: 'flustered', turns: 2, chance: 0.5 } },
  peachVioletParadise: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'pafuBounce',
    stereo: true, cond: { id: 'mirrorHeart', gain: 3 }, advancedFrom: 'sandwichPafu' },

  // ---- 写し身の双子・すみれ（胸・手）----
  violetStroke: { category: 'attack', attr: 'hand', fx: 'hit', se: 'pamperPat', cond: { id: 'violetLaze', gain: 0.6 } },
  violetSwap: SETUP({ kind: 'twinSwap', label: '写し身の入れ替わり' }, { attr: 'hand', se: 'jiangshiHop', motion: 'skill_sexyPose' }),
  sandwichHands: { category: 'special', attr: 'hand', fx: 'hit', se: 'handDrain', motion: 'skill_sexyPose', windupSe: 'pamperHum',
    stereo: true, cond: { id: 'violetLaze', gain: 1.5 }, status: { id: 'cornered', turns: 2, chance: 0.7 } },
  lazyBustPillow: { category: 'special', attr: 'bust', fx: 'embrace', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'pamperHum',
    cond: { id: 'violetLaze', gain: 1.5 }, status: { id: 'slowed', turns: 2, chance: 0.5 } },
  violetHeartFinale: { category: 'special', attr: 'hand', fx: 'hit', se: 'climaxLevelDown', motion: 'skill_sexyPose', windupSe: 'pamperHum',
    stereo: true, cond: { id: 'violetLaze', gain: 3 }, advancedFrom: 'sandwichHands' },

  // ---- 味見の双子・あお（口・手）----
  aoLick: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'tasteLick', tasteMark: 1, cond: { id: 'tasteMarked', gain: 0.6 } },
  tasteTest: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'vacuumKiss', motion: 'skill_blowKiss', windupSe: 'tasteLick',
    tasteMark: 2, cond: { id: 'tasteMarked', gain: 1.3 }, status: { id: 'gazeLocked', turns: 2, chance: 0.4 } },
  fingerTaste: { category: 'special', attr: 'hand', fx: 'hit', se: 'handDrain', motion: 'skill_sexyPose', windupSe: 'tasteLick',
    tasteMark: 1, cond: { id: 'tasteMarked', gain: 1.3 }, status: { id: 'unfocused', turns: 2, chance: 0.5 } },
  aoFullTasting: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_blowKiss', windupSe: 'tasteLick',
    tasteMark: 3, cond: { id: 'tasteMarked', gain: 3 }, advancedFrom: 'tasteTest' },

  // ---- 味見の双子・きい（口・胸）----
  kiiNibble: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'kittenTouch', cond: { id: 'secondPlate', gain: 0.6 } },
  kiiSecondHelping: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_blowKiss', windupSe: 'tasteLick',
    tasteFeast: true, cond: { id: 'secondPlate', gain: 1.6 }, status: { id: 'limp', turns: 2, chance: 0.4 } },
  bustDessert: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'tasteLick',
    tasteFeast: true, cond: { id: 'secondPlate', gain: 1.5 }, status: { id: 'limp', turns: 2, chance: 0.5 } },
  kiiGourmetFeast: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'succubusSuck', motion: 'skill_blowKiss', windupSe: 'tasteLick',
    tasteFeast: true, cond: { id: 'secondPlate', gain: 3 }, advancedFrom: 'kiiSecondHelping' },

  // ---- 配信者ギャル（足・胸）----
  streamKick: { category: 'attack', attr: 'foot', fx: 'stomp', se: 'heelStep', cond: { id: 'liveViewer', gain: 0.6 } },
  liveCloseUp: SETUP([
    { kind: 'status', id: 'gazeLocked', turns: 2 },
    { kind: 'buzz', likes: 30 }
  ], { attr: 'bust', se: 'idolSparkle', motion: 'skill_blowKiss', windupSe: 'idolSparkle' }),
  thighFrame: { category: 'special', attr: 'foot', fx: 'stomp', se: 'thighSquish', motion: 'skill_sexyPose', windupSe: 'idolSparkle',
    cond: { id: 'liveViewer', gain: 1.4 }, status: { id: 'flustered', turns: 2, chance: 0.5 } },
  superChatPafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'idolSparkle',
    cond: { id: 'liveViewer', gain: 1.5 } },
  viralFinale: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'idolSparkle',
    cond: { id: 'liveViewer', gain: 3 }, advancedFrom: 'superChatPafu' },

  // ---- 桃色くノ一（胸・口・足）----
  kunaiKiss: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'kittenTouch', cond: { id: 'ninjaShadow', gain: 0.6 } },
  smokeBomb: SETUP({ kind: 'smoke', turns: 3, label: '煙玉' }, { attr: 'mouth', se: 'missWhoosh', motion: 'skill_pinkBreath', windupSe: 'missWhoosh' }),
  shadowStitch: SETUP([
    { kind: 'status', id: 'shadowSewn', turns: 2 }
  ], { attr: 'foot', se: 'talismanSlap', motion: 'skill_sexyPose', windupSe: 'missWhoosh' }),
  swallowKick: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'skill_sexyPose', windupSe: 'missWhoosh',
    cond: { id: 'ninjaShadow', gain: 1.4 }, status: { id: 'weakened', turns: 2, chance: 0.5 } },
  chestWrapPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'backAttack',
    blink: true, backSkill: true, cond: { id: 'ninjaShadow', gain: 1.5 }, status: { id: 'cornered', turns: 2, chance: 0.5 } },
  kunoichiSecretArt: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_blowKiss', windupSe: 'missWhoosh',
    blink: true, cond: { id: 'ninjaShadow', gain: 3 }, advancedFrom: 'chestWrapPress' },

  // ---- ディーラーバニー（尻）----
  dealerHipBump: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipBounce', hipLoad: 1, cond: { id: 'gamblerDebt', gain: 0.6 } },
  highStakes: SETUP({ kind: 'wager', turns: 5, label: '賭け' }, { attr: 'hip', se: 'coinTribute', motion: 'skill_blowKiss', windupSe: 'coinTribute' }),
  jackpotSit: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'coinTribute',
    hipLoad: 2, cond: { id: 'gamblerDebt', gain: 1.5 }, status: { id: 'pinned', turns: 1, chance: 0.3 } },
  chipRainHip: { category: 'special', attr: 'hip', fx: 'hit', se: 'wallPress', motion: 'skill_sexyPose', windupSe: 'coinTribute',
    hipLoad: 1, cond: { id: 'gamblerDebt', gain: 1.4 }, status: { id: 'offBalance', turns: 2, chance: 0.5 } },
  allInHipPress: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'coinTribute',
    hipLoad: 3, cond: { id: 'gamblerDebt', gain: 3 }, advancedFrom: 'jackpotSit' },

  // ---- 気まぐれ猫（胸・手）----
  catBustNuzzle: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'pafuBounce', cond: { id: 'catStolen', gain: 0.6 } },
  pawSteal: SETUP({ kind: 'steal', range: 2, label: 'くわえ取り' }, { attr: 'mouth', se: 'thiefSwipe', motion: 'skill_sexyPose', windupSe: 'kittenTease' }),   // 口でくわえて、武器を奪う（2 マス）
  catTongueKiss: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'kissDrain', motion: 'skill_blowKiss', windupSe: 'catPurr',
    cond: { id: 'catStolen', gain: 1.6 }, status: { id: 'charmed', turns: 1, chance: 0.45 } },
  softBodyPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'catPurr',
    cond: { id: 'catStolen', gain: 2 }, status: { id: 'flustered', turns: 3, chance: 0.9 } },
  kneadingPaws: { category: 'special', attr: 'foot', fx: 'stomp', se: 'pamperPat', motion: 'skill_sexyPose', windupSe: 'catPurr',
    cond: { id: 'catStolen', gain: 1.8 }, status: { id: 'flustered', turns: 2, chance: 0.7 } },
  catCuddleHeaven: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'catPurr',
    cond: { id: 'catStolen', gain: 3 }, advancedFrom: 'softBodyPress' },

  // ---- 秘書バニー（胸・手）----
  clipboardTap: { category: 'attack', attr: 'hand', fx: 'hit', se: 'kittenTouch', cond: { id: 'overtimeSlave', gain: 0.6 } },
  overtimeOrder: SETUP({ kind: 'overtime', range: 7, turns: 3, label: '残業命令' }, { attr: 'hand', se: 'countBell', motion: 'skill_blowKiss', windupSe: 'countBell' }),
  scheduleLock: SETUP([
    { kind: 'barrier', shape: 'behind', turns: 3, hp: 1, label: '予定表' },
    { kind: 'status', id: 'unfocused', turns: 3 }
  ], { attr: 'hand', se: 'lockClick', motion: 'skill_sexyPose', windupSe: 'countBell' }),
  memoBustPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'countBell',
    cond: { id: 'overtimeSlave', gain: 1.5 }, status: { id: 'obedient', turns: 2, chance: 0.4 } },
  afterHoursPafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'countBell',
    cond: { id: 'overtimeSlave', gain: 3 }, advancedFrom: 'memoBustPress' },

  // ---- マスクのDJ（胸・手）----
  beatTap: { category: 'attack', attr: 'hand', fx: 'hit', se: 'thud', cond: { id: 'beatSync', gain: 0.6 } },
  hypeUp: SETUP({ kind: 'ribbon', range: 5, mul: 1.3, turns: 4, label: 'アゲアゲ' }, { attr: 'hand', se: 'musicBox', motion: 'skill_blowKiss' }),
  bassDropPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'musicBox',
    cond: { id: 'beatSync', gain: 1.5 }, status: { id: 'cowed', turns: 2, chance: 0.5 } },
  scratchHands: { category: 'special', attr: 'hand', fx: 'hit', se: 'handDrain', motion: 'skill_sexyPose', windupSe: 'musicBox',
    cond: { id: 'beatSync', gain: 1.4 }, status: { id: 'unfocused', turns: 2, chance: 0.5 } },
  encoreDrop: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'musicBox',
    cond: { id: 'beatSync', gain: 3 }, advancedFrom: 'bassDropPress' },

  // ---- お団子チャイナ（口・足・胸・手）----
  pressurePoke: { category: 'attack', attr: 'hand', fx: 'hit', se: 'kittenTouch', cond: { id: 'pressurePoints', gain: 0.6 } },
  meridianSeal: SETUP({ kind: 'pointSeal', turns: 3, label: '点穴' }, { attr: 'hand', se: 'chinaGong', motion: 'skill_sexyPose', windupSe: 'chinaGong' }),
  qipaoKick: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'skill_sexyPose', windupSe: 'chinaGong',
    cond: { id: 'pressurePoints', gain: 1.4 }, status: { id: 'weakened', turns: 2, chance: 0.5 } },
  bunKiss: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'kissDrain', motion: 'skill_blowKiss', windupSe: 'kissAir',
    cond: { id: 'pressurePoints', gain: 1.3 }, status: { id: 'charmed', turns: 1, chance: 0.3 } },
  qipaoBustHug: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'chinaGong',
    cond: { id: 'pressurePoints', gain: 1.5 }, status: { id: 'limp', turns: 2, chance: 0.4 } },
  hundredPointsBliss: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'chinaGong',
    cond: { id: 'pressurePoints', gain: 3 }, advancedFrom: 'qipaoBustHug' },

  // ---- 狐の巫女さま（尻・手）----
  foxTailBrush: { category: 'attack', attr: 'hand', fx: 'hit', se: 'foxBackRub', cond: { id: 'foxBewitched', gain: 0.6 } },
  foxTrick: SETUP({ kind: 'foxTrick', n: 2, label: '化かし' }, { attr: 'hand', se: 'talismanSlap', motion: 'skill_blowKiss', windupSe: 'foxStep' }),
  shrineHipOffering: { category: 'special', attr: 'hip', fx: 'embrace', se: 'foxHipAttack', motion: 'skill_sexyPose', windupSe: 'foxStep',
    hipLoad: 2, cond: { id: 'foxBewitched', gain: 1.5 }, status: { id: 'offBalance', turns: 2, chance: 0.5 } },
  foxfireHands: { category: 'special', attr: 'hand', fx: 'hit', se: 'talismanSlap', motion: 'skill_sexyPose', windupSe: 'foxStep',
    cond: { id: 'foxBewitched', gain: 1.4 }, status: { id: 'dazzled', turns: 2, chance: 0.5 } },
  foxWeddingHip: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'foxStep',
    hipLoad: 3, cond: { id: 'foxBewitched', gain: 3 }, advancedFrom: 'shrineHipOffering' },

  // ---- 密着小悪魔（胸・口）----
  snuggleBust: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'pafuBounce', cond: { id: 'clingWarm', gain: 0.7 } },
  cleavageLock: { category: 'special', attr: 'bust', fx: 'embrace', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'pafuBounce',
    cond: { id: 'clingWarm', gain: 1.6 }, status: { id: 'cornered', turns: 2, chance: 0.6 } },
  earNibble: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'whisperPosho', motion: 'skill_blowKiss', windupSe: 'sweetWhisper',
    cond: { id: 'clingWarm', gain: 1.3 }, status: { id: 'flustered', turns: 2, chance: 0.5 } },
  neverLetGoPafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'pafuBounce',
    cond: { id: 'clingWarm', gain: 3 }, advancedFrom: 'cleavageLock' },

  // ---- ポールダンサー兎（尻・足）----
  poleHipSway: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipStroke', hipLoad: 1, cond: { id: 'poleGaze', gain: 0.6 } },
  stageSpotlight: SETUP({ kind: 'zone', zone: 'spot', r: 2, turns: 6, follow: true, label: 'スポットライト', attr: 'hip' }, { attr: 'hip', se: 'idolSparkle', motion: 'skill_sexyPose' }),
  heelPoleKick: { category: 'special', attr: 'foot', fx: 'stomp', se: 'heelStep', motion: 'skill_sexyPose', windupSe: 'peekWink',
    cond: { id: 'poleGaze', gain: 1.4 }, status: { id: 'weakened', turns: 2, chance: 0.5 } },
  lapDanceHip: { category: 'special', attr: 'hip', fx: 'embrace', se: 'hipBounce', motion: 'skill_sexyPose', windupSe: 'peekWink',
    hipLoad: 2, cond: { id: 'poleGaze', gain: 1.5 }, status: { id: 'gazeLocked', turns: 2, chance: 0.5 } },
  poleDanceFinale: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'peekWink',
    hipLoad: 3, cond: { id: 'poleGaze', gain: 3 }, advancedFrom: 'lapDanceHip' },

  // ---- 透け衣の妖精姫（尻・手）ふわりと軽い ----
  fairyHandTouch: { category: 'attack', attr: 'hand', fx: 'hit', se: 'dreamFloat', cond: { id: 'fairyFloat', gain: 0.6 } },
  fairyDust: SETUP({ kind: 'status', id: 'fairyDust', turns: 4 }, { attr: 'hand', se: 'dreamFloat', motion: 'skill_blowKiss', windupSe: 'dreamFloat' }),
  floatingHipTease: { category: 'special', attr: 'hip', fx: 'pose', se: 'peekWink', motion: 'skill_sexyPose', windupSe: 'dreamFloat',
    blink: true, cond: { id: 'fairyFloat', gain: 1.4 }, status: { id: 'gazeLocked', turns: 2, chance: 0.5 } },
  glitterHands: { category: 'special', attr: 'hand', fx: 'hit', se: 'handDrain', motion: 'skill_blowKiss', windupSe: 'dreamFloat',
    cond: { id: 'fairyFloat', gain: 1.4 }, status: { id: 'dazzled', turns: 2, chance: 0.5 } },
  fairyCradle: { category: 'special', attr: 'hip', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'dreamFloat',
    cond: { id: 'fairyFloat', gain: 3 }, advancedFrom: 'floatingHipTease' },

  // ---- 堕天使の女教師（尻・足）----
  heelTapLesson: { category: 'attack', attr: 'foot', fx: 'stomp', se: 'heelStep', cond: { id: 'tutorLesson', gain: 0.6 } },
  popQuiz: SETUP({ kind: 'quiz', turns: 2, label: '抜き打ちテスト' }, { attr: 'foot', se: 'countBell', motion: 'skill_blowKiss', windupSe: 'countBell' }),
  chalkboardHip: { category: 'special', attr: 'hip', fx: 'embrace', se: 'wallPress', motion: 'skill_sexyPose', windupSe: 'countBell',
    hipLoad: 2, cond: { id: 'tutorLesson', gain: 1.5 }, status: { id: 'offBalance', turns: 2, chance: 0.5 } },
  stockingLesson: { category: 'special', attr: 'foot', fx: 'stomp', se: 'thighSquish', motion: 'skill_sexyPose', windupSe: 'countBell',
    cond: { id: 'tutorLesson', gain: 1.4 }, status: { id: 'obedient', turns: 2, chance: 0.4 } },
  privateLessonHip: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'countBell',
    hipLoad: 3, cond: { id: 'tutorLesson', gain: 3 }, advancedFrom: 'chalkboardHip' },

  // ---- マスクの修道女（尻）----
  penanceHipTap: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipBounce', hipLoad: 1, sinScale: true, cond: { id: 'nunSin', gain: 0.6 } },
  confessionBooth: SETUP({ kind: 'confess', label: '告解' }, { attr: 'hip', se: 'repentToll', motion: 'skill_blowKiss', windupSe: 'holyChime' }),
  kneelPenance: SETUP({ kind: 'kneel', label: '懺悔' }, { attr: 'hip', se: 'repentToll', motion: 'skill_sexyPose', windupSe: 'holyChime' }),
  sinWeighHip: { category: 'special', attr: 'hip', fx: 'embrace', se: 'wallPress', motion: 'skill_sexyPose', windupSe: 'repentToll',
    hipLoad: 2, sinScale: true, cond: { id: 'nunSin', gain: 1.6 }, status: { id: 'corrupted', turns: 2, chance: 0.5 } },
  blackConfessional: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'repentToll',
    hipLoad: 3, sinScale: true, advancePerm: true, cond: { id: 'nunSin', gain: 3 }, advancedFrom: 'sinWeighHip' },

  // ---- バーカウンターのバニー（尻）----
  counterHipBump: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipBounce', hipLoad: 1, cond: { id: 'barTab', gain: 0.6 } },
  openTab: SETUP({ kind: 'tab', label: 'ツケ' }, { attr: 'hip', se: 'coinTribute', motion: 'skill_blowKiss', windupSe: 'teacupClink' }),
  lastCallSit: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'teacupClink',
    hipLoad: 2, tabCollect: true, cond: { id: 'barTab', gain: 1.5 }, status: { id: 'pinned', turns: 1, chance: 0.3 } },
  barStoolHip: { category: 'special', attr: 'hip', fx: 'hit', se: 'wallPress', motion: 'skill_sexyPose', windupSe: 'teacupClink',
    landAfter: true, hipLoad: 1, cond: { id: 'barTab', gain: 1.4 }, status: { id: 'offBalance', turns: 2, chance: 0.5 } },
  closingTimeHip: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'teacupClink',
    hipLoad: 3, tabCollect: true, cond: { id: 'barTab', gain: 3 }, advancedFrom: 'lastCallSit' },

  // ---- 添い寝メイド（尻・口）----
  lullabyHum: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'harpLullaby', drowsy: 15, cond: { id: 'napDrowsy', gain: 0.6 } },
  maidLullaby: SETUP({ kind: 'drowsy', amount: 40, label: '子守歌' }, { attr: 'mouth', se: 'harpLullaby', motion: 'skill_pinkBreath', windupSe: 'harpLullaby' }),
  makeBed: SETUP({ kind: 'trap', trap: 'bed', n: 3, r: 2, turns: 10, attr: 'hip', mpRate: 0.04, label: 'ベッド' }, { attr: 'hip', se: 'trapSet', motion: 'skill_sexyPose', windupSe: 'maidBell' }),
  hipPillow: { category: 'special', attr: 'hip', fx: 'embrace', se: 'hipBounce', motion: 'skill_sexyPose', windupSe: 'harpLullaby',
    hipLoad: 2, drowsy: 20, cond: { id: 'napDrowsy', gain: 1.5 } },
  eternalNapHip: { category: 'special', attr: 'hip', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'harpLullaby',
    hipLoad: 3, drowsy: 30, cond: { id: 'napDrowsy', gain: 3 }, advancedFrom: 'hipPillow' },

  // ---- 悪魔メイド長（尻）----
  trayHipBump: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipBounce', hipLoad: 1, cond: { id: 'maidCommand', gain: 0.6 } },
  commandAll: SETUP({ kind: 'command', turns: 4, mul: 1.2, label: '指揮' }, { attr: 'hip', se: 'maidBell', motion: 'skill_blowKiss', windupSe: 'maidBell' }),
  serveAllies: SETUP({ kind: 'serve', range: 4, heal: 0.2, mul: 0.7, turns: 3, label: '配膳' }, { attr: 'hip', se: 'teacupClink', motion: 'skill_sexyPose', windupSe: 'maidChorus' }),
  headMaidSeat: { category: 'special', attr: 'hip', fx: 'embrace', se: 'wallPress', motion: 'skill_sexyPose', windupSe: 'maidBell',
    hipLoad: 2, cond: { id: 'maidCommand', gain: 1.6 }, status: { id: 'obedient', turns: 2, chance: 0.5 } },
  masterServiceHip: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'maidChorus',
    hipLoad: 3, cond: { id: 'maidCommand', gain: 3 }, advancedFrom: 'headMaidSeat' }
};

// 範囲技の届くマス（battle/combatIntents.js の areaTiles）
export const WAVE10_AREAS = {
  cuffedStomp: { shape: 'column', len: 4 },
  pawStepTease: { shape: 'cone', len: 3 },
  peachTongue: { shape: 'cone', len: 3 },
  tasteTest: { shape: 'line', len: 4 },
  thighFrame: { shape: 'cone', len: 3 },
  swallowKick: { shape: 'line', len: 4 },
  chipRainHip: { shape: 'scatter', n: 8, r: 3 },
  kneadingPaws: { shape: 'ring', r: 2 },
  memoBustPress: { shape: 'cone', len: 3 },
  bassDropPress: { shape: 'ring', r: 2 },
  encoreDrop: { shape: 'ring', r: 2 },
  qipaoKick: { shape: 'column', len: 4 },
  foxfireHands: { shape: 'scatter', n: 9, r: 3 },
  heelPoleKick: { shape: 'column', len: 4 },
  glitterHands: { shape: 'checker', r: 3 },
  stockingLesson: { shape: 'line', len: 4 },
  barStoolHip: { shape: 'blast', r: 1 }
};
for (const [id, area] of Object.entries(WAVE10_AREAS)) if (area && WAVE10_SKILL_DEFS[id]) WAVE10_SKILL_DEFS[id].area = area;

const N = (name, kind, attr) => ({ name, kind, attr });
export const WAVE10_SKILL_NAMES = {
  chainHeelStep: N('鎖つきのヒール', 'basic', 'foot'), chainTether: N('手錠の鎖', 'special', 'foot'), cuffedStomp: N('手錠ごしの踏みつけ', 'special', 'foot'),
  chainBustLock: N('鎖で寄せる谷間', 'special', 'bust'), chainedHeaven: N('鎖の双子・つながれた天国', 'special', 'bust'),
  leashLick: N('首輪ごしのぺろっ', 'basic', 'mouth'), walkiesLeash: N('おさんぽリード', 'special', 'mouth'), leashTug: N('リードくいっ', 'special', 'mouth'),
  pawStepTease: N('あんよでからかい', 'special', 'foot'), leashedForever: N('ずっと、つないであげる', 'special', 'mouth'),
  peachNuzzle: N('ももの頬ずり', 'basic', 'bust'), peachSwap: N('写し身の入れ替わり（もも）', 'special', 'bust'), sandwichPafu: N('左右からぎゅっ・ぱふ', 'special', 'bust'),
  peachTongue: N('ももの舌ぺろ', 'special', 'mouth'), peachVioletParadise: N('写し身の双子・ハート合わせ', 'special', 'bust'),
  violetStroke: N('すみれのなでなで', 'basic', 'hand'), violetSwap: N('写し身の入れ替わり（すみれ）', 'special', 'hand'), sandwichHands: N('左右からぎゅっ・おてて', 'special', 'hand'),
  lazyBustPillow: N('けだるい胸まくら', 'special', 'bust'), violetHeartFinale: N('すみれ色のとどめ', 'special', 'hand'),
  aoLick: N('……あじみ', 'basic', 'mouth'), tasteTest: N('ひとくち味見', 'special', 'mouth'), fingerTaste: N('指先の味見', 'special', 'hand'), aoFullTasting: N('……ぜんぶ、あじみ', 'special', 'mouth'),
  kiiNibble: N('きいのつまみ食い', 'basic', 'mouth'), kiiSecondHelping: N('おかわり♡', 'special', 'mouth'), bustDessert: N('胸のデザート', 'special', 'bust'), kiiGourmetFeast: N('美食の双子・フルコース', 'special', 'mouth'),
  streamKick: N('配信ちゅうキック', 'basic', 'foot'), liveCloseUp: N('ドアップ配信', 'special', 'bust'), thighFrame: N('太ももフレーム', 'special', 'foot'),
  superChatPafu: N('スパチャぱふぱふ', 'special', 'bust'), viralFinale: N('バズり確定・神回', 'special', 'bust'),
  kunaiKiss: N('くないの口づけ', 'basic', 'mouth'), smokeBomb: N('煙玉', 'special', 'mouth'), shadowStitch: N('影縫いの術', 'special', 'foot'),
  swallowKick: N('燕返しの脚', 'special', 'foot'), chestWrapPress: N('さらしほどきの術', 'special', 'bust'), kunoichiSecretArt: N('くノ一秘伝・桃色吸精', 'special', 'mouth'),
  dealerHipBump: N('ディーラーのお尻あて', 'basic', 'hip'), highStakes: N('賭けましょう？', 'special', 'hip'), jackpotSit: N('大当たりの座布団', 'special', 'hip'),
  chipRainHip: N('チップの雨と、お尻', 'special', 'hip'), allInHipPress: N('オールイン・ヒッププレス', 'special', 'hip'),
  catBustNuzzle: N('すりすり胸ずり', 'basic', 'bust'), pawSteal: N('くわえ取り', 'special', 'mouth'), softBodyPress: N('やわらか押しつけ', 'special', 'bust'),
  catTongueKiss: N('ざらざら舌のねこキス', 'special', 'mouth'), kneadingPaws: N('ふみふみあんよ', 'special', 'foot'), catCuddleHeaven: N('ねこの抱っこ天国', 'special', 'bust'),
  clipboardTap: N('バインダーでぽん', 'basic', 'hand'), overtimeOrder: N('残業命令', 'special', 'hand'), scheduleLock: N('予定は埋まっております', 'special', 'hand'),
  memoBustPress: N('胸元のメモ', 'special', 'bust'), afterHoursPafu: N('定時後のご奉仕', 'special', 'bust'),
  beatTap: N('ビートを刻む指', 'basic', 'hand'), hypeUp: N('アゲアゲ', 'special', 'hand'), bassDropPress: N('ベースドロップ・プレス', 'special', 'bust'),
  scratchHands: N('スクラッチ手コキ', 'special', 'hand'), encoreDrop: N('アンコール・ドロップ', 'special', 'bust'),
  pressurePoke: N('ツボ押し', 'basic', 'hand'), meridianSeal: N('点穴', 'special', 'hand'), qipaoKick: N('チャイナの踵落とし', 'special', 'foot'),
  bunKiss: N('お団子の口づけ', 'special', 'mouth'), qipaoBustHug: N('ハート窓の抱擁', 'special', 'bust'), hundredPointsBliss: N('百穴同時・極楽', 'special', 'bust'),
  foxTailBrush: N('しっぽのお祓い', 'basic', 'hand'), foxTrick: N('化かし', 'special', 'hand'), shrineHipOffering: N('お尻のお供え', 'special', 'hip'),
  foxfireHands: N('狐火の手', 'special', 'hand'), foxWeddingHip: N('狐の嫁入り', 'special', 'hip'),
  snuggleBust: N('ぴったり胸すり', 'basic', 'bust'), cleavageLock: N('谷間ロック', 'special', 'bust'), earNibble: N('耳たぶはむはむ', 'special', 'mouth'), neverLetGoPafu: N('ぜったい離さない', 'special', 'bust'),
  poleHipSway: N('ポールのお尻ふり', 'basic', 'hip'), stageSpotlight: N('スポットライト', 'special', 'hip'), heelPoleKick: N('ポールからの踵', 'special', 'foot'),
  lapDanceHip: N('ひざの上のダンス', 'special', 'hip'), poleDanceFinale: N('ポールダンス・フィナーレ', 'special', 'hip'),
  fairyHandTouch: N('ふわふわタッチ', 'basic', 'hand'), fairyDust: N('妖精の粉', 'special', 'hand'), floatingHipTease: N('ふわり、お尻', 'special', 'hip'),
  glitterHands: N('きらきらの手', 'special', 'hand'), fairyCradle: N('妖精のゆりかご', 'special', 'hip'),
  heelTapLesson: N('指示棒がわりのヒール', 'basic', 'foot'), popQuiz: N('抜き打ちテスト', 'special', 'foot'), chalkboardHip: N('黒板ぎわのお尻', 'special', 'hip'),
  stockingLesson: N('ストッキングの補習', 'special', 'foot'), privateLessonHip: N('個人授業', 'special', 'hip'),
  penanceHipTap: N('お仕置きのお尻', 'basic', 'hip'), confessionBooth: N('告解', 'special', 'hip'), kneelPenance: N('懺悔なさい', 'special', 'hip'),
  sinWeighHip: N('罪の重さ', 'special', 'hip'), blackConfessional: N('黒い告解室', 'special', 'hip'),
  counterHipBump: N('カウンターごしのお尻', 'basic', 'hip'), openTab: N('ツケにしておくわ', 'special', 'hip'), lastCallSit: N('ラストオーダーの膝上', 'special', 'hip'),
  barStoolHip: N('スツールがわり', 'special', 'hip'), closingTimeHip: N('閉店後のお会計', 'special', 'hip'),
  lullabyHum: N('子守歌のハミング', 'basic', 'mouth'), maidLullaby: N('子守歌', 'special', 'mouth'), makeBed: N('ベッドメイク', 'special', 'hip'),
  hipPillow: N('お尻まくら', 'special', 'hip'), eternalNapHip: N('永遠のお昼寝', 'special', 'hip'),
  trayHipBump: N('トレイとお尻', 'basic', 'hip'), commandAll: N('皆さん、おもてなしを', 'special', 'hip'), serveAllies: N('配膳', 'special', 'hip'),
  headMaidSeat: N('メイド長の椅子', 'special', 'hip'), masterServiceHip: N('メイド長のフルサービス', 'special', 'hip')
};

// 数値（balance.js の skills に合流）。第5弾と同じく、ふつうの子の 1.3 倍ほど
const atk = (mp = 0.06) => ({ hpRate: 0.07, mpRate: mp, range: 1 });
const sp = (mp, exp, range, extra = {}) => ({ mpRate: mp, expRate: exp, range, windup: true, evade: 0.15, allyCharm: 14, ...extra });
const adv = (range = 1, extra = {}) => ({ mpRate: 0.3, expRate: 0.09, range, windup: true, allyCharm: 28, ...extra });
const setup = (range, cooldown, windup = false) => ({ range, cooldown, windup, allyCharm: 6 });

export const WAVE10_SKILL_NUMS = {
  chainHeelStep: atk(0.07), chainTether: setup(5, 8), cuffedStomp: sp(0.12, 0.05, 4), chainBustLock: sp(0.1, 0.04, 1), chainedHeaven: adv(),
  leashLick: atk(), walkiesLeash: setup(4, 9, true), leashTug: sp(0.11, 0.05, 5), pawStepTease: sp(0.11, 0.05, 3), leashedForever: adv(5),
  peachNuzzle: atk(), peachSwap: setup(5, 6), sandwichPafu: sp(0.1, 0.04, 1), peachTongue: sp(0.11, 0.05, 3), peachVioletParadise: adv(),
  violetStroke: atk(), violetSwap: setup(5, 6), sandwichHands: sp(0.1, 0.04, 1), lazyBustPillow: sp(0.11, 0.05, 1, { bonusWhen: { status: 'cornered', mul: 1.8 } }), violetHeartFinale: adv(),
  aoLick: atk(0.05), tasteTest: sp(0.08, 0.03, 4), fingerTaste: sp(0.08, 0.03, 1), aoFullTasting: adv(1, { mpRate: 0.2 }),
  kiiNibble: atk(0.05), kiiSecondHelping: sp(0.09, 0.05, 1), bustDessert: sp(0.09, 0.05, 1), kiiGourmetFeast: adv(),
  streamKick: atk(), liveCloseUp: setup(5, 8, true), thighFrame: sp(0.11, 0.05, 3), superChatPafu: sp(0.11, 0.05, 1, { bonusWhen: { status: 'gazeLocked', mul: 1.8 } }), viralFinale: adv(),
  kunaiKiss: atk(), smokeBomb: setup(5, 10, true), shadowStitch: setup(4, 8, true), swallowKick: sp(0.12, 0.05, 4), chestWrapPress: sp(0.12, 0.05, 3), kunoichiSecretArt: adv(3),
  dealerHipBump: atk(0.07), highStakes: setup(4, 14, true), jackpotSit: sp(0.12, 0.05, 1), chipRainHip: sp(0.11, 0.05, 6), allInHipPress: adv(),
  // 気まぐれ猫（リワーク：攻めを強く。耐久はそのまま）
  catBustNuzzle: atk(0.12), pawSteal: setup(2, 8, true), softBodyPress: sp(0.2, 0.08, 1, { bonusWhen: { status: 'flustered', mul: 2.2 } }), kneadingPaws: sp(0.16, 0.06, 1, { bonusWhen: { status: 'flustered', mul: 1.6 } }), catTongueKiss: sp(0.15, 0.07, 1, { bonusWhen: { status: 'flustered', mul: 1.8 } }), catCuddleHeaven: adv(1, { mpRate: 0.42, expRate: 0.12 }),
  clipboardTap: atk(), overtimeOrder: setup(6, 10, true), scheduleLock: setup(3, 9, true), memoBustPress: sp(0.12, 0.05, 3), afterHoursPafu: adv(),
  beatTap: atk(), hypeUp: setup(5, 8), bassDropPress: sp(0.12, 0.05, 2), scratchHands: sp(0.11, 0.05, 1), encoreDrop: adv(2),
  pressurePoke: atk(), meridianSeal: setup(1, 7, true), qipaoKick: sp(0.12, 0.05, 4), bunKiss: sp(0.1, 0.04, 1), qipaoBustHug: sp(0.12, 0.05, 1), hundredPointsBliss: adv(),
  foxTailBrush: atk(), foxTrick: setup(5, 14, true), shrineHipOffering: sp(0.12, 0.05, 1), foxfireHands: sp(0.11, 0.05, 6), foxWeddingHip: adv(),
  snuggleBust: atk(0.07), cleavageLock: sp(0.12, 0.05, 1), earNibble: sp(0.1, 0.05, 1), neverLetGoPafu: adv(),
  poleHipSway: atk(0.07), stageSpotlight: setup(3, 10), heelPoleKick: sp(0.12, 0.05, 4), lapDanceHip: sp(0.12, 0.05, 1, { bonusWhen: { status: 'gazeLocked', mul: 1.8 } }), poleDanceFinale: adv(),
  fairyHandTouch: atk(0.05), fairyDust: setup(4, 9, true), floatingHipTease: sp(0.11, 0.05, 3), glitterHands: sp(0.1, 0.05, 5), fairyCradle: adv(3),
  heelTapLesson: atk(), popQuiz: setup(5, 12, true), chalkboardHip: sp(0.12, 0.05, 1), stockingLesson: sp(0.11, 0.05, 4), privateLessonHip: adv(),
  penanceHipTap: atk(0.06), confessionBooth: setup(5, 12, true), kneelPenance: setup(2, 10, true), sinWeighHip: sp(0.12, 0.05, 1), blackConfessional: adv(),
  counterHipBump: atk(0.07), openTab: setup(6, 30), lastCallSit: sp(0.12, 0.05, 1), barStoolHip: sp(0.11, 0.05, 4), closingTimeHip: adv(),
  lullabyHum: atk(0.05), maidLullaby: setup(4, 8, true), makeBed: setup(4, 10), hipPillow: sp(0.12, 0.05, 1, { bonusWhen: { status: 'asleep', mul: 2.2 } }), eternalNapHip: adv(),
  trayHipBump: atk(0.07), commandAll: setup(8, 12, true), serveAllies: setup(4, 9), headMaidSeat: sp(0.12, 0.05, 1), masterServiceHip: adv()
};

// 敵ごとの技（enemies.js が使う）
export const WAVE10_KITS = {
  shackleAne: { normal: 'chainHeelStep', skills: ['chainTether', 'cuffedStomp', 'chainBustLock'], adv: 'chainedHeaven' },
  leashImo: { normal: 'leashLick', skills: ['walkiesLeash', 'leashTug', 'pawStepTease'], adv: 'leashedForever' },
  peachHorn: { normal: 'peachNuzzle', skills: ['peachSwap', 'sandwichPafu', 'peachTongue'], adv: 'peachVioletParadise' },
  violetHorn: { normal: 'violetStroke', skills: ['violetSwap', 'sandwichHands', 'lazyBustPillow'], adv: 'violetHeartFinale' },
  tasteAo: { normal: 'aoLick', skills: ['tasteTest', 'fingerTaste'], adv: 'aoFullTasting' },
  tasteKii: { normal: 'kiiNibble', skills: ['kiiSecondHelping', 'bustDessert'], adv: 'kiiGourmetFeast' },
  streamerGal: { normal: 'streamKick', skills: ['liveCloseUp', 'thighFrame', 'superChatPafu'], adv: 'viralFinale' },
  kunoichi: { normal: 'kunaiKiss', skills: ['smokeBomb', 'shadowStitch', 'swallowKick', 'chestWrapPress'], adv: 'kunoichiSecretArt' },
  casinoBunny: { normal: 'dealerHipBump', skills: ['highStakes', 'jackpotSit', 'chipRainHip'], adv: 'allInHipPress' },
  whimCat: { normal: 'catBustNuzzle', skills: ['pawSteal', 'softBodyPress', 'catTongueKiss', 'kneadingPaws'], adv: 'catCuddleHeaven' },
  secretaryBunny: { normal: 'clipboardTap', skills: ['overtimeOrder', 'scheduleLock', 'memoBustPress'], adv: 'afterHoursPafu' },
  maskDJ: { normal: 'beatTap', skills: ['hypeUp', 'bassDropPress', 'scratchHands'], adv: 'encoreDrop' },
  bunChina: { normal: 'pressurePoke', skills: ['meridianSeal', 'qipaoKick', 'bunKiss', 'qipaoBustHug'], adv: 'hundredPointsBliss' },
  foxMiko: { normal: 'foxTailBrush', skills: ['foxTrick', 'shrineHipOffering', 'foxfireHands'], adv: 'foxWeddingHip' },
  clingyDevil: { normal: 'snuggleBust', skills: ['cleavageLock', 'earNibble'], adv: 'neverLetGoPafu' },
  poleBunny: { normal: 'poleHipSway', skills: ['stageSpotlight', 'heelPoleKick', 'lapDanceHip'], adv: 'poleDanceFinale' },
  sheerFairy: { normal: 'fairyHandTouch', skills: ['fairyDust', 'floatingHipTease', 'glitterHands'], adv: 'fairyCradle' },
  fallenTutor: { normal: 'heelTapLesson', skills: ['popQuiz', 'chalkboardHip', 'stockingLesson'], adv: 'privateLessonHip' },
  maskedNun: { normal: 'penanceHipTap', skills: ['confessionBooth', 'kneelPenance', 'sinWeighHip'], adv: 'blackConfessional' },
  barBunny: { normal: 'counterHipBump', skills: ['openTab', 'lastCallSit', 'barStoolHip'], adv: 'closingTimeHip' },
  nappingMaid: { normal: 'lullabyHum', skills: ['maidLullaby', 'makeBed', 'hipPillow'], adv: 'eternalNapHip' },
  headMaid: { normal: 'trayHipBump', skills: ['commandAll', 'serveAllies', 'headMaidSeat'], adv: 'masterServiceHip' }
};

// 敵ごとの特性（battle/combatWave10.js）
//   pair：二人一組（with 相方・names 呼び名・share 体力を分け合う・alternate 交互に動く）
//   heavyHip：お尻がずっしり重く、しつこい（離れても 1 歩よけいに詰めてくる・押し返されない・尻の重みが抜けない）
//   stream 生配信 / kawarimi 変わり身 / thief 奪った武器を持って逃げる / beat ビート / cling 密着 / gazeTrap 見とれ / evasive ふわり / sins 罪を数える / tab ツケ / drowsyAura 眠気 / commander 指揮
//   companion：組み合わせ技の相方（既存の子）。一緒に出てくることがある
export const WAVE10_TRAITS = {
  shackleAne: { pair: { with: 'leashImo', names: ['くさり', 'りーど'] }, companion: null },
  leashImo: { pair: { with: 'shackleAne', names: ['りーど', 'くさり'] }, companion: null },
  peachHorn: { pair: { with: 'violetHorn', names: ['もも', 'すみれ'], share: true }, companion: null },
  violetHorn: { pair: { with: 'peachHorn', names: ['すみれ', 'もも'], share: true }, companion: null },
  tasteAo: { pair: { with: 'tasteKii', names: ['あお', 'きい'], alternate: true }, companion: null },
  tasteKii: { pair: { with: 'tasteAo', names: ['きい', 'あお'], alternate: true }, companion: null },
  streamerGal: { stream: true, companion: 'cosplayer' },
  kunoichi: { kawarimi: true, companion: 'shushCat' },
  casinoBunny: { heavyHip: true, companion: 'latexGal' },
  whimCat: { thief: true, companion: 'sweetCatMaid' },
  secretaryBunny: { companion: 'hornedEmpress' },
  maskDJ: { beat: true, companion: 'fangTwintail' },
  bunChina: { companion: 'demonicChinaGirl' },
  foxMiko: { heavyHip: true, companion: 'pinkFox' },
  clingyDevil: { cling: true, companion: 'heartEyeDevil' },
  poleBunny: { heavyHip: true, gazeTrap: true, companion: 'odoriko' },
  sheerFairy: { evasive: true, companion: 'angelGirl' },
  fallenTutor: { heavyHip: true, companion: 'bedroomDevil' },
  maskedNun: { heavyHip: true, sins: true, companion: 'succubusNun' },
  barBunny: { heavyHip: true, tab: true, companion: 'backlessBeauty' },
  nappingMaid: { heavyHip: true, drowsyAura: true, companion: 'dreamLady' },
  headMaid: { heavyHip: true, commander: true, companion: 'crimsonDemonMaid' }
};
