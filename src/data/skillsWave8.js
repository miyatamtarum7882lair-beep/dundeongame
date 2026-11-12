// File: src/data/skillsWave8.js
// 堕ちた冒険者3人（第4弾。data/adventurers.js の女の子）の技の定義（構造のみ。数値は balance.js の skills）。
// skills.js / defeatSkills.js に合流する。さっきまで勇者と同じ側にいた子たちなので、技にも「元・冒険者」の名残がある。
//   堕ちた見習いシスター（胸・手）：一緒に祈らせて「堕落の誓い」を立てさせ、誓っているところを片翼の胸で吸う
//   堕ちた駆け出しアイドル（足・胸）：最前列に座らせて「推し」にさせ、推しているところを太ももで挟んで吸う
//   堕ちた猫耳の冒険者（胸・口）：とびかかって「獲物の印」をつけ、印のついた獲物を胸でむぎゅっと吸う
// どの子も「その子の技でかかる状態」のときに、決め技が大きく吸う（balance の bonusWhen）
export const WAVE8_SKILL_DEFS = {
  // ---- 堕ちた見習いシスター（胸・手）----
  prayerHandTouch: { category: 'attack', attr: 'hand', fx: 'hit', se: 'pamperPat',
    cond: { id: 'fallenVow', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  halfWingHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'featherHug', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  prayTogetherOffer: { category: 'special', attr: 'hand', fx: 'pose', se: 'holyChime', motion: 'skill_blowKiss',
    resist: 'dodge', gentle: true, cond: { id: 'fallenVow', gain: 2 }, acceptStatus: { id: 'vowed', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  fallenHymn: { category: 'special', attr: 'mouth', fx: 'breath', se: 'harpLullaby', motion: 'skill_pinkBreath', windupSe: 'holyChime',
    cond: { id: 'fallenVow', gain: 1.2 }, status: { id: 'vowed', turns: 2, chance: 0.5 }, evolve: { type: 'debuff_max', need: 1 } },
  halfWingPafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'holyChime',
    cond: { id: 'fallenVow', gain: 1.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  fallenSaintEmbrace: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'featherHug',
    cond: { id: 'fallenVow', gain: 3 }, status: { id: 'vowed', turns: 3, chance: 1 }, advancedFrom: 'halfWingHold' },

  // ---- 堕ちた駆け出しアイドル（足・胸）----
  stageStepKick: { category: 'attack', attr: 'foot', fx: 'stomp', se: 'heelStep',
    cond: { id: 'idolCrush', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  encoreThighHold: { category: 'bind', attr: 'foot', fx: 'embrace', se: 'footPress', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  frontRowOffer: { category: 'special', attr: 'foot', fx: 'pose', se: 'kittenTease', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'idolCrush', gain: 2 }, acceptStatus: { id: 'oshi', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  skirtWink: { category: 'special', attr: 'foot', fx: 'blowKiss', se: 'kissAir', motion: 'skill_blowKiss', windupSe: 'kittenTease',
    cond: { id: 'idolCrush', gain: 1.2 }, status: { id: 'charmed', turns: 1, chance: 0.4 }, evolve: { type: 'debuff_max', need: 1 } },
  thighSandwichLive: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'skill_sexyPose', windupSe: 'heelStep',
    cond: { id: 'idolCrush', gain: 1.5 }, status: { id: 'oshi', turns: 2, chance: 0.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  finaleThighPress: { category: 'special', attr: 'foot', fx: 'stomp', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'footPress',
    cond: { id: 'idolCrush', gain: 3 }, status: { id: 'oshi', turns: 3, chance: 1 }, advancedFrom: 'encoreThighHold' },

  // ---- 堕ちた猫耳の冒険者（胸・口）----
  nekoPawPunch: { category: 'attack', attr: 'hand', fx: 'hit', se: 'kittenTouch',
    cond: { id: 'catPrey', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  fluffyBustHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'squeezeHug', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  peaceNyanOffer: { category: 'special', attr: 'bust', fx: 'pose', se: 'kittenTease', motion: 'skill_blowKiss',
    resist: 'dodge', gentle: true, cond: { id: 'catPrey', gain: 2 }, acceptStatus: { id: 'preyMarked', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  pounceLick: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'vacuumKiss', motion: 'skill_pinkBreath', windupSe: 'kittenTease',
    cond: { id: 'catPrey', gain: 1.2 }, status: { id: 'preyMarked', turns: 2, chance: 0.5 }, evolve: { type: 'debuff_max', need: 1 } },
  nekoBustSmother: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuBounce', motion: 'skill_sexyPose', windupSe: 'kittenTease',
    cond: { id: 'catPrey', gain: 1.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  hungryCatFeast: { category: 'special', attr: 'bust', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_sexyPose', windupSe: 'vacuumKiss',
    cond: { id: 'catPrey', gain: 3 }, status: { id: 'preyMarked', turns: 3, chance: 1 }, advancedFrom: 'fluffyBustHold' }
};

export const WAVE8_SKILL_NAMES = {
  prayerHandTouch: { name: '祈りの手ほどき', kind: 'basic', attr: 'hand' },
  halfWingHold: { name: '片翼の抱擁', kind: 'bind', attr: 'bust' },
  prayTogetherOffer: { name: '一緒に、お祈りしませんか……？', kind: 'special', attr: 'hand' },
  fallenHymn: { name: '堕落の聖歌', kind: 'special', attr: 'mouth' },
  halfWingPafu: { name: '片翼ぱふぱふ', kind: 'special', attr: 'bust' },
  fallenSaintEmbrace: { name: '堕ちた聖女の抱擁', kind: 'special', attr: 'bust' },

  stageStepKick: { name: 'ステージステップ', kind: 'basic', attr: 'foot' },
  encoreThighHold: { name: 'アンコール太ももホールド', kind: 'bind', attr: 'foot' },
  frontRowOffer: { name: '最前列、空いてるよ？', kind: 'special', attr: 'foot' },
  skirtWink: { name: 'スカートひらりウインク', kind: 'special', attr: 'foot' },
  thighSandwichLive: { name: '太ももサンドライブ', kind: 'special', attr: 'foot' },
  finaleThighPress: { name: 'フィナーレ太ももプレス', kind: 'special', attr: 'foot' },

  nekoPawPunch: { name: 'ねこぱんち', kind: 'basic', attr: 'hand' },
  fluffyBustHold: { name: 'もふもふ胸ホールド', kind: 'bind', attr: 'bust' },
  peaceNyanOffer: { name: 'ぴーす♡ ……触ってみる？', kind: 'special', attr: 'bust' },
  pounceLick: { name: 'とびかかりぺろぺろ', kind: 'special', attr: 'mouth' },
  nekoBustSmother: { name: 'ねこ胸むぎゅー', kind: 'special', attr: 'bust' },
  hungryCatFeast: { name: '腹ぺこねこの晩ごはん', kind: 'special', attr: 'bust' }
};
