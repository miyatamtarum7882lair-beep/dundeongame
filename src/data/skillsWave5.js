// File: src/data/skillsWave5.js
// 追加キャラ4体（オリジナル）の技の定義（構造のみ。数値は balance.js の skills）。skills.js / defeatSkills.js に合流する。
//   いじわる海賊メイド（手）：器用なおてててで、お宝（経験値）をまさぐって盗む
//   甘やかし銀髪メイド（胸）：敬語で甘やかし、むにむにの胸で包み込む
//   わるい猫コスプレイヤー（手・口・胸・足）：経験値を濃くする専門。挑発してイライラさせ、イライラごと経験値を煮詰めて、
//     自分の体で「解消」させて吸う。MP がいくつでも濃くする（balance.expDensity.specialists）。必殺技は、一気に煮詰めて搾る（densityBurst）
//   ふわとろ女子大生（胸）：やわらかい胸と、上手なテクニック
// 追加の仕組み：イライラ（状態 fretful）。猫コスプレイヤーの「解消」の技は、イライラしているときに大きく吸う（balance の bonusWhen）
export const WAVE5_SKILL_DEFS = {
  // ---- いじわる海賊メイド（手）----
  pirateFingerTwirl: { category: 'attack', attr: 'hand', fx: 'hit', se: 'punishSlap',
    cond: { id: 'stickyFingers', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  treasureGropeHold: { category: 'bind', attr: 'hand', fx: 'embrace', se: 'handDrain', bindExpMul: 1.6, evolve: { type: 'finish', need: 1 } },
  quickPickpocket: { category: 'special', attr: 'hand', fx: 'kiss', se: 'handDrain', motion: 'skill_sexyPose', windupSe: 'insultGiggle',
    cond: { id: 'stickyFingers', gain: 1.2 }, evolve: { type: 'exp_absorbed', need: 200 } },
  holdHandsOffer: { category: 'special', attr: 'hand', fx: 'pose', se: 'insultGiggle', motion: 'skill_blowKiss',
    resist: 'dodge', gentle: true, cond: { id: 'stickyFingers', gain: 2 }, acceptStatus: { id: 'handLed', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  tenFingerTease: { category: 'special', attr: 'hand', fx: 'hit', se: 'handDrain', motion: 'skill_sexyPose', windupSe: 'insultGiggle',
    cond: { id: 'stickyFingers', gain: 1.5 }, status: { id: 'limp', turns: 2, chance: 0.5 }, evolve: { type: 'debuff_max', need: 1 } },
  plunderHands: { category: 'special', attr: 'hand', fx: 'kiss', se: 'handDrain', motion: 'skill_sexyPose', windupSe: 'insultGiggle',
    cond: { id: 'stickyFingers', gain: 3 }, status: { id: 'handLed', turns: 3, chance: 1 }, advancedFrom: 'treasureGropeHold' },

  // ---- 甘やかし銀髪メイド（胸）----
  maidBustWelcome: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'bustRub',
    cond: { id: 'pamperedMelt', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  muniServiceHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain', evolve: { type: 'finish', need: 1 } },
  restOffer: { category: 'special', attr: 'bust', fx: 'pose', se: 'pamperPat', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'pamperedMelt', gain: 2 }, acceptStatus: { id: 'asleep', turns: 1 },
    evolve: { type: 'choice_count', need: 3 } },
  goodBoyPat: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pamperPat', motion: 'skill_sexyPose', gentle: true,
    cond: { id: 'pamperedMelt', gain: 1.5 }, status: { id: 'dependent', turns: 3, chance: 0.6 }, evolve: { type: 'debuff_max', need: 1 } },
  muniSandwich: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuBounce', motion: 'skill_sexyPose', windupSe: 'pamperPat',
    cond: { id: 'pamperedMelt', gain: 1.2 }, status: { id: 'limp', turns: 2, chance: 0.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  blissfulService: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'pamperPat',
    cond: { id: 'pamperedMelt', gain: 3 }, status: { id: 'asleep', turns: 1, chance: 1 }, advancedFrom: 'muniServiceHold' },

  // ---- わるい猫コスプレイヤー（手・口・胸・足）----
  catPawPoke: { category: 'attack', attr: 'hand', fx: 'hit', se: 'kittenTouch', densify: 2,
    cond: { id: 'irritation', gain: 0.8 }, evolve: { type: 'repeated_use', need: 15 } },
  softSnareHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'catPurr', evolve: { type: 'finish', need: 1 } },
  provokeTaunt: { category: 'special', attr: 'mouth', fx: 'pose', se: 'insultGiggle', motion: 'skill_blowKiss', densify: 3,
    resist: 'dodge', gentle: true, cond: { id: 'irritation', gain: 2 }, acceptStatus: { id: 'fretful', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  toeTeasePoke: { category: 'special', attr: 'foot', fx: 'hit', se: 'kittenTouch', motion: 'skill_sexyPose', windupSe: 'insultGiggle', densify: 3,
    cond: { id: 'irritation', gain: 1.5 }, status: { id: 'fretful', turns: 3, chance: 0.7 }, evolve: { type: 'debuff_max', need: 1 } },
  ventRelief: { category: 'special', attr: 'bust', fx: 'embrace', se: 'catPurr', motion: 'skill_sexyPose', windupSe: 'insultGiggle', densify: 4,
    densityBurst: { flat: 12, pct: 0.1, fretMul: 2 },
    cond: { id: 'irritation', gain: 1 }, evolve: { type: 'exp_absorbed', need: 200 } },
  wholeBodySnare: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_blowKiss', windupSe: 'catPurr', densify: 5,
    densityBurst: { flat: 40, pct: 0.35, fretMul: 1.6 },
    cond: { id: 'irritation', gain: 3 }, status: { id: 'fretful', turns: 3, chance: 1 }, advancedFrom: 'softSnareHold' },

  // ---- ふわとろ女子大生（胸）----
  fuwaTouch: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'bustRub',
    cond: { id: 'techSwamp', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  techniqueHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain', bindExpMul: 1.8, evolve: { type: 'finish', need: 1 } },
  tryMeOffer: { category: 'special', attr: 'bust', fx: 'pose', se: 'whisperPosho', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'techSwamp', gain: 2 }, acceptStatus: { id: 'tempted', turns: 3 },
    evolve: { type: 'choice_count', need: 3 } },
  cleavagePress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'whisperPosho',
    cond: { id: 'techSwamp', gain: 1.6 }, status: { id: 'pinned', turns: 1, chance: 0.8 }, evolve: { type: 'debuff_max', need: 1 } },
  techPafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuBounce', motion: 'skill_sexyPose', windupSe: 'whisperPosho',
    cond: { id: 'techSwamp', gain: 2 }, status: { id: 'limp', turns: 2, chance: 0.6 }, evolve: { type: 'exp_absorbed', need: 200 } },
  meltDownPafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'whisperPosho',
    cond: { id: 'techSwamp', gain: 3 }, status: { id: 'limp', turns: 2, chance: 1 }, advancedFrom: 'techniqueHold' }
};

export const WAVE5_SKILL_NAMES = {
  pirateFingerTwirl: { name: '器用な指さばき', kind: 'basic', attr: 'hand' },
  treasureGropeHold: { name: 'お宝まさぐりホールド', kind: 'bind', attr: 'hand' },
  quickPickpocket: { name: 'スリの早業', kind: 'special', attr: 'hand' },
  holdHandsOffer: { name: '手、つないであげよっか？', kind: 'special', attr: 'hand' },
  tenFingerTease: { name: '十本指の早業くすぐり', kind: 'special', attr: 'hand' },
  plunderHands: { name: '大略奪のおてて', kind: 'special', attr: 'hand' },

  maidBustWelcome: { name: 'お胸でお出迎え', kind: 'basic', attr: 'bust' },
  muniServiceHold: { name: 'むにむにご奉仕ホールド', kind: 'bind', attr: 'bust' },
  restOffer: { name: 'お休みになりませんか？', kind: 'special', attr: 'bust' },
  goodBoyPat: { name: 'いい子いい子のご奉仕', kind: 'special', attr: 'bust' },
  muniSandwich: { name: 'むにむにサンドイッチ', kind: 'special', attr: 'bust' },
  blissfulService: { name: '至福のむにむにご奉仕', kind: 'special', attr: 'bust' },

  catPawPoke: { name: 'ねこぱんち（ぷにっ）', kind: 'basic', attr: 'hand' },
  softSnareHold: { name: 'ふわふわ篭絡ホールド', kind: 'bind', attr: 'bust' },
  provokeTaunt: { name: 'ねえ、イライラしてる？♡', kind: 'special', attr: 'mouth' },
  toeTeasePoke: { name: 'つま先ちょんちょん挑発', kind: 'special', attr: 'foot' },
  ventRelief: { name: 'イライラ解消ぱふぱふ', kind: 'special', attr: 'bust' },
  wholeBodySnare: { name: 'わる～い子の極濃しぼり', kind: 'special', attr: 'mouth' },

  fuwaTouch: { name: 'ふわもちタッチ', kind: 'basic', attr: 'bust' },
  techniqueHold: { name: 'とろけるテクニックホールド', kind: 'bind', attr: 'bust' },
  tryMeOffer: { name: 'ねえ、試してみる？', kind: 'special', attr: 'bust' },
  cleavagePress: { name: 'ふわとろ谷間プレス', kind: 'special', attr: 'bust' },
  techPafu: { name: 'テクニック・ぱふぱふ', kind: 'special', attr: 'bust' },
  meltDownPafu: { name: 'とろけきるまでぱふぱふ', kind: 'special', attr: 'bust' }
};
