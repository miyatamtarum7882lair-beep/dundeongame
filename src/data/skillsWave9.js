// File: src/data/skillsWave9.js
// 強敵17体（第5弾・tuika3）の技。拘束は持たない代わりに、既存の枠にない「仕掛け」を使う（battle/combatGimmick.js）。
//   定義（WAVE9_SKILL_DEFS）は skills.js、名前（WAVE9_SKILL_NAMES）は defeatSkills.js、数値（WAVE9_SKILL_NUMS）は balance.js の skills に合流する。
//
// 仕掛けの技（setup）：当てて吸うのではなく、場を作る。その子の番を使って、仕掛けだけを置く
//   barrier  結界。主人公だけを通さないマス（叩けば壊れる）。shape：behind（背後 3 マス）・sides（背後と左右）・cage（主人公を r マスの輪で囲む）・line（双子の間）
//   decoy    分身。HP の無い偽物（どの攻撃でも消える）。本体には目印（tell：puddle 水たまり・eyes 光る目・none 無し）。ghost は半透明の残像
//   zone     場。中にいるあいだ効く。sun 陽だまり（毎ターン MP が溶けて鈍る）・wet 濡れた床（受ける吸い上げが重い）・mist 桃色の霧（経験値が濃くなる）
//            domain 女帝の領域（ときどき跪かされる）・heavy むちむちの圧（隣にいると毎ターン胸で押される。follow で本人について回る）
//   trap     床の印。踏むと発動する。circle ご奉仕陣（口で吸われる）・claw 爪痕（手で撫でられて、武器が鈍る）
//   missile  追いかけてくる投げキッス。1 ターンに 1 マス寄ってくる。自分から踏みつぶせば消える
//   silence  しーっ……：しばらく、すべての敵の予告が見えなくなる
//   swapHero ほかの子と、主人公の位置を入れ替える／twinSwap 双子が入れ替わる
//   ribbon   まわりの仲間をリボンで結び、技を強くする／shield 守りの間、自分の HP が増える／sealRelic 装飾品の効き目を止める
//   hop      主人公の背後へ跳んで、跳んだ跡に残像を残す
// 当てる技の新しい性質
//   area（skillRevamp.js の範囲技）の新しい形：ring（自分のまわり）・scatter（主人公のまわりに降る）・checker（市松模様）・column（縦か横の一列）
//   stereo     双子が主人公の左右（前後）から挟んで囁くと、大きく化ける
//   landAfter  範囲で飛びかかったあと、主人公の隣に着地する
//   timed.sight 時限の印：発動のとき、その子から見えていたら当たる（物陰に隠れれば外れる）

const SETUP = (setup, extra = {}) => ({ category: 'special', setup, ...extra });

export const WAVE9_SKILL_DEFS = {
  // ---- ゆるふわ紫ねこさん（胸）----
  nekoPawRub: { category: 'attack', attr: 'bust', fx: 'hit', se: 'catPurr', cond: { id: 'nekoNap', gain: 0.6 } },
  teaserBarrier: SETUP({ kind: 'barrier', shape: 'behind', turns: 5, hp: 1, label: 'ねこじゃらし' }, { attr: 'bust', se: 'catPurr', motion: 'skill_blowKiss', windupSe: 'catPurr' }),
  sunnyNap: SETUP({ kind: 'zone', zone: 'sun', r: 2, turns: 6, follow: true, label: '陽だまり' }, { attr: 'bust', se: 'catBreath', motion: 'skill_pinkBreath' }),
  nekoBustPillow: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuBounce', motion: 'skill_sexyPose', windupSe: 'catPurr',
    cond: { id: 'nekoNap', gain: 1.5 }, status: { id: 'slowed', turns: 2, chance: 0.6 } },
  nekoNapFeast: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'catPurr',
    cond: { id: 'nekoNap', gain: 3 }, status: { id: 'asleep', turns: 1, chance: 1 }, advancedFrom: 'nekoBustPillow' },

  // ---- 危険信号フードさん（胸）----
  hoodBump: { category: 'attack', attr: 'bust', fx: 'hit', se: 'pafuBounce', cond: { id: 'cautionZone', gain: 0.6 } },
  keepOutTape: SETUP({ kind: 'barrier', shape: 'cage', r: 3, turns: 8, hp: 2, label: 'KEEP OUT', untilOwnerDies: true }, { attr: 'bust', se: 'lockClick', motion: 'skill_sexyPose', windupSe: 'warning' }),
  blindsideCleavage: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'backAttack',
    blink: true, backSkill: true, cond: { id: 'cautionZone', gain: 1.5 }, status: { id: 'cornered', turns: 2, chance: 0.5 } },
  cautionFullPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'warning',
    blink: true, cond: { id: 'cautionZone', gain: 3 }, advancedFrom: 'blindsideCleavage' },

  // ---- 濡れ髪のお姉さま（胸）----
  dripTouch: { category: 'attack', attr: 'bust', fx: 'hit', se: 'manaDrip', cond: { id: 'wetGlance', gain: 0.6 } },
  mirrorDroplets: SETUP({ kind: 'decoy', n: 2, turns: 8, tell: 'puddle', look: 'clone', place: 'aroundSelf', label: 'しずくの鏡像' }, { attr: 'bust', se: 'bubblePop', motion: 'skill_sexyPose' }),
  dripRain: SETUP({ kind: 'zone', zone: 'wet', r: 3, turns: 6, label: '濡れた床' }, { attr: 'bust', se: 'manaDrip', motion: 'skill_pinkBreath' }),
  wetCleavageSlide: { category: 'special', attr: 'bust', fx: 'embrace', se: 'bustRub', motion: 'skill_sexyPose', windupSe: 'manaDrip',
    cond: { id: 'wetGlance', gain: 1.5 }, status: { id: 'gazeLocked', turns: 2, chance: 0.5 } },
  drownInCleavage: { category: 'special', attr: 'bust', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_sexyPose', windupSe: 'manaDrip',
    cond: { id: 'wetGlance', gain: 3 }, advancedFrom: 'wetCleavageSlide' },

  // ---- ジト目ツインテさん（足・胸）ミクちゃんのお姉ちゃん ----
  jitoStep: { category: 'attack', attr: 'foot', fx: 'stomp', se: 'heelStep', cond: { id: 'jitoStare', gain: 0.6 } },
  jitoHeelColumn: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'skill_sexyPose', windupSe: 'heelStep',
    cond: { id: 'jitoStare', gain: 1.5 }, status: { id: 'weakened', turns: 2, chance: 0.5 } },
  cleavageDome: SETUP([
    { kind: 'shield', mul: 0.5, turns: 4, label: '谷間ドーム' },
    { kind: 'zone', zone: 'heavy', r: 1, turns: 4, follow: true, label: '谷間ドーム', attr: 'bust' }
  ], { attr: 'bust', se: 'muchiPress', motion: 'skill_sexyPose' }),
  jitoSisterPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'heelStep',
    cond: { id: 'jitoStare', gain: 3 }, advancedFrom: 'jitoHeelColumn' },

  // ---- 舌出しバニーさん（胸・口）投げキッスが得意 ----
  bunnyLick: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'tasteLick', cond: { id: 'tongueBait', gain: 0.6 } },
  homingKissVolley: SETUP({ kind: 'missile', n: 3, turns: 6, attr: 'mouth', mpRate: 0.06, status: { id: 'charmed', turns: 1, chance: 0.35 }, label: '投げキッス' },
    { attr: 'mouth', se: 'homingHeart', motion: 'skill_blowKiss', windupSe: 'kissAir' }),
  straightKiss: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'kittenBlowKiss', motion: 'skill_blowKiss', windupSe: 'kissAir',
    cond: { id: 'tongueBait', gain: 1.2 }, status: { id: 'flustered', turns: 2, chance: 0.5 } },
  bunnyHopImage: SETUP({ kind: 'hop', n: 2, turns: 5, label: 'バニーホップ' }, { attr: 'mouth', se: 'jiangshiHop', motion: 'skill_sexyPose' }),
  pafuKissDouble: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'kissAir',
    cond: { id: 'tongueBait', gain: 1.5 }, status: { id: 'flustered', turns: 2, chance: 0.5 } },
  bunnyTongueParadise: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_blowKiss', windupSe: 'kissAir',
    cond: { id: 'tongueBait', gain: 3 }, advancedFrom: 'pafuKissDouble' },

  // ---- 角の女帝さま（足）----
  heelTap: { category: 'attack', attr: 'foot', fx: 'stomp', se: 'heelStep', cond: { id: 'empressHeel', gain: 0.7 } },
  heelRain: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'skill_sexyPose', windupSe: 'royalBell',
    cond: { id: 'empressHeel', gain: 1.8 }, status: { id: 'cowed', turns: 2, chance: 0.6 } },
  kneelDecree: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'skill_sexyPose', windupSe: 'royalBell',
    timed: { turns: 3, radius: 99, sight: true }, cond: { id: 'empressHeel', gain: 2.2 }, status: { id: 'obedient', turns: 3, chance: 1 } },
  throneDomain: SETUP({ kind: 'zone', zone: 'domain', r: 4, turns: 6, label: '女帝の領域' }, { attr: 'foot', se: 'royalBell', motion: 'skill_sexyPose', windupSe: 'royalBell' }),
  empressFootThrone: { category: 'special', attr: 'foot', fx: 'stomp', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'royalBell',
    cond: { id: 'empressHeel', gain: 3.5 }, status: { id: 'obedient', turns: 3, chance: 1 }, advancedFrom: 'heelRain' },

  // ---- 八重歯わんこ（口）----
  puppyNibble: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'kittenTouch', cond: { id: 'puppyLove', gain: 0.6 } },
  packHowl: SETUP({ kind: 'decoy', n: 4, turns: 5, tell: 'none', look: 'ghost', place: 'aroundHero', label: '群れ' }, { attr: 'mouth', se: 'warning', motion: 'skill_pinkBreath', windupSe: 'warning' }),
  fangDash: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'vacuumKiss', motion: 'skill_blowKiss', windupSe: 'rocketCharge',
    pull: true, cond: { id: 'puppyLove', gain: 1.5 }, status: { id: 'flustered', turns: 2, chance: 0.5 } },
  puppyDevotion: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_blowKiss', windupSe: 'rocketCharge',
    pull: true, cond: { id: 'puppyLove', gain: 3 }, advancedFrom: 'fangDash' },

  // ---- ハート手バニーさん（胸）----
  heartPoke: { category: 'attack', attr: 'bust', fx: 'hit', se: 'heartPop', cond: { id: 'heartFrame', gain: 0.6 } },
  loveHeartCage: SETUP([
    { kind: 'barrier', shape: 'cage', r: 1, turns: 3, hp: 1, label: 'ラブハート', heartCage: true },
    { kind: 'status', id: 'gazeLocked', turns: 3 }
  ], { attr: 'bust', se: 'heartStampSe', motion: 'skill_blowKiss', windupSe: 'heartPop' }),
  heartHandBeam: { category: 'special', attr: 'bust', fx: 'blowKiss', se: 'heartBeam', motion: 'skill_blowKiss', windupSe: 'idolSparkle',
    cond: { id: 'heartFrame', gain: 1.5 }, status: { id: 'charmed', turns: 1, chance: 0.35 } },
  heartHandFinale: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'idolSparkle',
    cond: { id: 'heartFrame', gain: 3 }, advancedFrom: 'heartHandBeam' },

  // ---- 舌なめずりの悪魔メイド（口）----
  glovedLick: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'tasteLick', cond: { id: 'demonService', gain: 0.6 } },
  serviceCircles: SETUP({ kind: 'trap', trap: 'circle', n: 3, r: 2, turns: 8, attr: 'mouth', mpRate: 0.07, status: { id: 'gazeLocked', turns: 2 }, label: 'ご奉仕陣' },
    { attr: 'mouth', se: 'glyphHum', motion: 'skill_pinkBreath', windupSe: 'maidBell' }),
  tongueBarrage: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'vacuumKiss', motion: 'skill_pinkBreath', windupSe: 'maidBell',
    cond: { id: 'demonService', gain: 1.6 }, status: { id: 'limp', turns: 2, chance: 0.4 } },
  demonMaidFullCourse: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_pinkBreath', windupSe: 'maidBell',
    cond: { id: 'demonService', gain: 3 }, advancedFrom: 'tongueBarrage' },

  // ---- 赤リボンのメイドさん（胸）----
  ribbonTug: { category: 'attack', attr: 'bust', fx: 'hit', se: 'teacupClink', cond: { id: 'ribbonTied', gain: 0.6 } },
  crimsonRibbonLink: SETUP({ kind: 'ribbon', range: 4, mul: 1.35, turns: 5, label: '紅いリボン' }, { attr: 'bust', se: 'maidChorus', motion: 'skill_blowKiss' }),
  teaPartyInvite: { category: 'special', attr: 'bust', fx: 'pose', se: 'teacupClink', motion: 'skill_blowKiss', windupSe: 'maidBell',
    maidCall: true, cond: { id: 'ribbonTied', gain: 1.2 }, status: { id: 'dependent', turns: 2, chance: 0.6 } },
  ribbonWrapPafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'teacupClink',
    cond: { id: 'ribbonTied', gain: 1.5 } },
  ribbonBowFinale: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'maidChorus',
    cond: { id: 'ribbonTied', gain: 3 }, advancedFrom: 'ribbonWrapPafu' },

  // ---- 紅眼の淫魔令嬢（口・胸）----
  crimsonLick: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'tasteLick', cond: { id: 'crimsonMoon', gain: 0.6 } },
  crimsonMoonBarrier: SETUP({ kind: 'barrier', shape: 'sides', turns: 4, hp: 1, label: '紅月' }, { attr: 'mouth', se: 'lockClick', motion: 'skill_sexyPose', windupSe: 'warning' }),
  crimsonEyeMirage: SETUP({ kind: 'decoy', n: 3, turns: 7, tell: 'eyes', look: 'clone', place: 'aroundSelf', label: '紅眼の分身' }, { attr: 'mouth', se: 'petalStorm', motion: 'skill_sexyPose' }),
  succubusBreath: { category: 'special', attr: 'mouth', fx: 'breath', se: 'peachBreath', motion: 'skill_pinkBreath', windupSe: 'temptPrelude',
    cond: { id: 'crimsonMoon', gain: 1.8 }, status: { id: 'corrupted', turns: 2, chance: 0.5 } },
  crimsonNightBanquet: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'temptPrelude',
    cond: { id: 'crimsonMoon', gain: 3.5 }, advancedFrom: 'succubusBreath' },

  // ---- もふもふ狼娘（手）やさしい声で、容赦なく吸う ----
  fluffyPawStroke: { category: 'attack', attr: 'hand', fx: 'hit', se: 'pamperPat', cond: { id: 'wolfLullaby', gain: 0.6 } },
  clawMarks: SETUP({ kind: 'trap', trap: 'claw', n: 4, r: 2, around: 'self', turns: 10, attr: 'hand', mpRate: 0.05, status: { id: 'weakened', turns: 3 }, label: '爪痕' },
    { attr: 'hand', se: 'trapSet', motion: 'skill_sexyPose' }),
  moonlitPounce: { category: 'special', attr: 'hand', fx: 'hit', se: 'pafuBounce', motion: 'skill_sexyPose', windupSe: 'rocketCharge',
    landAfter: true, cond: { id: 'wolfLullaby', gain: 1.5 }, status: { id: 'limp', turns: 2, chance: 0.5 } },
  gentleLevelDrain: { category: 'special', attr: 'hand', fx: 'hit', se: 'levelDrainKiss', motion: 'skill_sexyPose', windupSe: 'pamperHum',
    cond: { id: 'wolfLullaby', gain: 1.8 }, status: { id: 'asleep', turns: 1, chance: 0.25 } },
  wolfFullMoonDrain: { category: 'special', attr: 'hand', fx: 'hit', se: 'climaxLevelDown', motion: 'skill_sexyPose', windupSe: 'pamperHum',
    cond: { id: 'wolfLullaby', gain: 3.5 }, advancedFrom: 'gentleLevelDrain' },

  // ---- ベレー帽の小悪魔（口）----
  beretPoke: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'kittenTouch', cond: { id: 'prankHabit', gain: 0.6 } },
  prankSwap: SETUP({ kind: 'swapHero', range: 5, label: 'いたずら入れ替え' }, { attr: 'mouth', se: 'insultGiggle', motion: 'skill_blowKiss', windupSe: 'insultGiggle' }),
  whimsyClones: SETUP({ kind: 'decoy', n: 3, turns: 6, tell: 'none', look: 'clone', place: 'aroundSelf', shuffle: true, label: '気まぐれ分身' }, { attr: 'mouth', se: 'petalStorm', motion: 'skill_sexyPose' }),
  fingerLickTease: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'tasteLick', motion: 'skill_blowKiss', windupSe: 'insultGiggle',
    cond: { id: 'prankHabit', gain: 1.5 }, status: { id: 'fretful', turns: 2, chance: 0.5 } },
  beretFullPrank: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_blowKiss', windupSe: 'insultGiggle',
    cond: { id: 'prankHabit', gain: 3 }, advancedFrom: 'fingerLickTease' },

  // ---- むちむち桃色インプ（胸）----
  impBounce: { category: 'attack', attr: 'bust', fx: 'hit', se: 'pafuBounce', cond: { id: 'peachMist', gain: 0.6 } },
  impPressAura: SETUP([
    { kind: 'zone', zone: 'heavy', r: 1, turns: 6, follow: true, label: 'むちむち圧迫', attr: 'bust' },
    { kind: 'shield', mul: 0.7, turns: 6, label: 'むちむち' }
  ], { attr: 'bust', se: 'muchiPress', motion: 'skill_sexyPose' }),
  peachFog: SETUP({ kind: 'zone', zone: 'mist', r: 3, turns: 6, label: '桃色の霧' }, { attr: 'bust', se: 'peachBreath', motion: 'skill_pinkBreath' }),
  impBustSmother: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'pafuBounce',
    cond: { id: 'peachMist', gain: 1.5 }, status: { id: 'cornered', turns: 2, chance: 0.5 } },
  impPeachParadise: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'pafuBounce',
    cond: { id: 'peachMist', gain: 3 }, advancedFrom: 'impBustSmother' },

  // ---- ニヤけ顔の淫魔（胸）----
  smirkTouch: { category: 'attack', attr: 'bust', fx: 'hit', se: 'insultGiggle', cond: { id: 'smirkMock', gain: 0.6 } },
  backSealBarrier: SETUP([
    { kind: 'barrier', shape: 'behind', turns: 5, hp: 2, label: '背後の結界' },
    { kind: 'sealRelic', turns: 4 }
  ], { attr: 'bust', se: 'lockClick', motion: 'skill_sexyPose', windupSe: 'insultGiggle' }),
  shadowDouble: SETUP({ kind: 'decoy', n: 1, turns: 5, tell: 'none', look: 'ghost', place: 'behindHero', label: '鏡写しの影' }, { attr: 'bust', se: 'petalStorm', motion: 'skill_blowKiss' }),
  smirkBackPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'backAttack',
    blink: true, backSkill: true, cond: { id: 'smirkMock', gain: 1.5 }, status: { id: 'fretful', turns: 2, chance: 0.5 } },
  smirkTotalMockery: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'insultGiggle',
    blink: true, cond: { id: 'smirkMock', gain: 3 }, advancedFrom: 'smirkBackPress' },

  // ---- しーっの猫お姉さん（手・口）----
  shushFingerTouch: { category: 'attack', attr: 'hand', fx: 'hit', se: 'whisperPosho', cond: { id: 'shushSecret', gain: 0.6 } },
  shushSilence: SETUP({ kind: 'silence', turns: 5, label: 'しーっ……' }, { attr: 'mouth', se: 'whisperPosho', motion: 'skill_blowKiss', windupSe: 'whisperPosho' }),
  shadowWhisper: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'yandereWhisper', motion: 'skill_blowKiss', windupSe: 'whisperPosho',
    blink: true, backSkill: true, cond: { id: 'shushSecret', gain: 1.5 }, status: { id: 'unfocused', turns: 2, chance: 0.5 } },
  silentGlovePlay: { category: 'special', attr: 'hand', fx: 'hit', se: 'handDrain', motion: 'skill_sexyPose', windupSe: 'whisperPosho',
    cond: { id: 'shushSecret', gain: 1.5 }, status: { id: 'handLed', turns: 2, chance: 0.4 } },
  shushSecretNight: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_blowKiss', windupSe: 'whisperPosho',
    blink: true, cond: { id: 'shushSecret', gain: 3 }, advancedFrom: 'shadowWhisper' },

  // ---- ぽしょぽしょ悪魔の双子（口・胸）----
  twinEarTouch: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'whisperPosho', cond: { id: 'twinWhisper', gain: 0.6 } },
  stereoWhisper: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'whisperPosho', motion: 'skill_blowKiss', windupSe: 'whisperPosho',
    stereo: true, cond: { id: 'twinWhisper', gain: 1.5 }, status: { id: 'gazeLocked', turns: 2, chance: 0.5 } },
  secretLine: SETUP({ kind: 'barrier', shape: 'line', turns: 3, hp: 1, label: 'ないしょ話' }, { attr: 'mouth', se: 'whisperPosho', motion: 'skill_blowKiss' }),
  twinSwap: SETUP({ kind: 'twinSwap', label: '入れ替わりっこ' }, { attr: 'bust', se: 'jiangshiHop', motion: 'skill_sexyPose' }),
  heartCutoutPafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuBounce', motion: 'skill_sexyPose', windupSe: 'whisperPosho',
    stereo: true, cond: { id: 'twinWhisper', gain: 1.5 } },
  twinStereoHeaven: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_blowKiss', windupSe: 'whisperPosho',
    stereo: true, cond: { id: 'twinWhisper', gain: 3 }, advancedFrom: 'stereoWhisper' }
};

// 範囲技の届くマス（battle/combatIntents.js の areaTiles）
export const WAVE9_AREAS = {
  wetCleavageSlide: { shape: 'cone', len: 3 },
  jitoHeelColumn: { shape: 'column', len: 4 },
  straightKiss: { shape: 'line', len: 5 },
  pafuKissDouble: { shape: 'cone', len: 3 },
  heelRain: { shape: 'scatter', n: 9, r: 3 },
  empressFootThrone: { shape: 'scatter', n: 12, r: 3 },
  heartHandBeam: { shape: 'cone', len: 5 },
  tongueBarrage: { shape: 'ring', r: 2 },
  demonMaidFullCourse: { shape: 'ring', r: 2 },
  succubusBreath: { shape: 'checker', r: 4 },
  moonlitPounce: { shape: 'blast', r: 1 },
  fingerLickTease: { shape: 'line', len: 4 },
  peachFogBurst: null
};
for (const [id, area] of Object.entries(WAVE9_AREAS)) if (area && WAVE9_SKILL_DEFS[id]) WAVE9_SKILL_DEFS[id].area = area;

export const WAVE9_SKILL_NAMES = {
  nekoPawRub: { name: 'ねこの手すりすり', kind: 'basic', attr: 'bust' },
  teaserBarrier: { name: 'ねこじゃらし結界', kind: 'special', attr: 'bust' },
  sunnyNap: { name: 'まったり陽だまり', kind: 'special', attr: 'bust' },
  nekoBustPillow: { name: 'ねこ胸まくら', kind: 'special', attr: 'bust' },
  nekoNapFeast: { name: 'おひるねの胸まくら・永遠', kind: 'special', attr: 'bust' },

  hoodBump: { name: 'フードごしの体当たり', kind: 'basic', attr: 'bust' },
  keepOutTape: { name: '立入禁止テープ', kind: 'special', attr: 'bust' },
  blindsideCleavage: { name: '死角の谷間', kind: 'special', attr: 'bust' },
  cautionFullPress: { name: '危険信号・全面圧着', kind: 'special', attr: 'bust' },

  dripTouch: { name: 'しずくの指先', kind: 'basic', attr: 'bust' },
  mirrorDroplets: { name: 'しずくの鏡像', kind: 'special', attr: 'bust' },
  dripRain: { name: '滴る誘い', kind: 'special', attr: 'bust' },
  wetCleavageSlide: { name: '濡れ谷間すべり', kind: 'special', attr: 'bust' },
  drownInCleavage: { name: '谷間の底で溺れて', kind: 'special', attr: 'bust' },

  jitoStep: { name: 'じと目ふみ', kind: 'basic', attr: 'foot' },
  jitoHeelColumn: { name: 'じとっと踏みつけ', kind: 'special', attr: 'foot' },
  cleavageDome: { name: 'むぎゅっと谷間ドーム', kind: 'special', attr: 'bust' },
  jitoSisterPress: { name: 'お姉ちゃんの本気むぎゅ', kind: 'special', attr: 'bust' },

  bunnyLick: { name: 'べろっと味見', kind: 'basic', attr: 'mouth' },
  homingKissVolley: { name: '追いかけ投げキッス', kind: 'special', attr: 'mouth' },
  straightKiss: { name: 'ちゅっ♡ストレート', kind: 'special', attr: 'mouth' },
  bunnyHopImage: { name: 'バニーホップ分身', kind: 'special', attr: 'mouth' },
  pafuKissDouble: { name: 'ぱふキス・ダブル', kind: 'special', attr: 'bust' },
  bunnyTongueParadise: { name: 'バニーの舌天国', kind: 'special', attr: 'mouth' },

  heelTap: { name: 'ヒールのひと突き', kind: 'basic', attr: 'foot' },
  heelRain: { name: 'ヒールの雨', kind: 'special', attr: 'foot' },
  kneelDecree: { name: '跪けの号令', kind: 'special', attr: 'foot' },
  throneDomain: { name: '玉座の領域', kind: 'special', attr: 'foot' },
  empressFootThrone: { name: '女帝の足置き台', kind: 'special', attr: 'foot' },

  puppyNibble: { name: 'あまがみ', kind: 'basic', attr: 'mouth' },
  packHowl: { name: '群れ呼びの遠吠え', kind: 'special', attr: 'mouth' },
  fangDash: { name: '甘噛み突進', kind: 'special', attr: 'mouth' },
  puppyDevotion: { name: 'わんこの全力ご奉仕', kind: 'special', attr: 'mouth' },

  heartPoke: { name: 'ハートつんつん', kind: 'basic', attr: 'bust' },
  loveHeartCage: { name: 'ラブハート結界', kind: 'special', attr: 'bust' },
  heartHandBeam: { name: 'ハートビーム', kind: 'special', attr: 'bust' },
  heartHandFinale: { name: 'ハートの真ん中で、ぎゅっ', kind: 'special', attr: 'bust' },

  glovedLick: { name: '手袋ごしの舌なめずり', kind: 'basic', attr: 'mouth' },
  serviceCircles: { name: 'ご奉仕陣', kind: 'special', attr: 'mouth' },
  tongueBarrage: { name: '舌技乱舞', kind: 'special', attr: 'mouth' },
  demonMaidFullCourse: { name: '悪魔メイドのフルコース', kind: 'special', attr: 'mouth' },

  ribbonTug: { name: 'リボンくいっ', kind: 'basic', attr: 'bust' },
  crimsonRibbonLink: { name: '紅いリボン結び', kind: 'special', attr: 'bust' },
  teaPartyInvite: { name: 'お茶会の招待', kind: 'special', attr: 'bust' },
  ribbonWrapPafu: { name: 'リボン包みのご奉仕', kind: 'special', attr: 'bust' },
  ribbonBowFinale: { name: '蝶結びの贈り物', kind: 'special', attr: 'bust' },

  crimsonLick: { name: '紅い舌先', kind: 'basic', attr: 'mouth' },
  crimsonMoonBarrier: { name: '紅月の結界', kind: 'special', attr: 'mouth' },
  crimsonEyeMirage: { name: '紅眼の分身', kind: 'special', attr: 'mouth' },
  succubusBreath: { name: '淫魔の吐息', kind: 'special', attr: 'mouth' },
  crimsonNightBanquet: { name: '紅い夜の晩餐会', kind: 'special', attr: 'bust' },

  fluffyPawStroke: { name: 'もふもふなでなで', kind: 'basic', attr: 'hand' },
  clawMarks: { name: '縄張りの爪痕', kind: 'special', attr: 'hand' },
  moonlitPounce: { name: '月下の飛びかかり', kind: 'special', attr: 'hand' },
  gentleLevelDrain: { name: 'こわくないよ、レベル出そうね', kind: 'special', attr: 'hand' },
  wolfFullMoonDrain: { name: '満月の、やさしい搾り取り', kind: 'special', attr: 'hand' },

  beretPoke: { name: 'ほっぺつん', kind: 'basic', attr: 'mouth' },
  prankSwap: { name: 'いたずら入れ替え', kind: 'special', attr: 'mouth' },
  whimsyClones: { name: '気まぐれ分身', kind: 'special', attr: 'mouth' },
  fingerLickTease: { name: '指ぺろ挑発', kind: 'special', attr: 'mouth' },
  beretFullPrank: { name: '小悪魔の大いたずら', kind: 'special', attr: 'mouth' },

  impBounce: { name: 'ぽよん体当たり', kind: 'basic', attr: 'bust' },
  impPressAura: { name: 'むちむち圧迫', kind: 'special', attr: 'bust' },
  peachFog: { name: '桃色ぽわぽわ霧', kind: 'special', attr: 'bust' },
  impBustSmother: { name: 'インプの胸うずめ', kind: 'special', attr: 'bust' },
  impPeachParadise: { name: '桃色楽園', kind: 'special', attr: 'bust' },

  smirkTouch: { name: 'にやにやタッチ', kind: 'basic', attr: 'bust' },
  backSealBarrier: { name: '背後の結界', kind: 'special', attr: 'bust' },
  shadowDouble: { name: '鏡写しの影', kind: 'special', attr: 'bust' },
  smirkBackPress: { name: 'うしろからの、ざこ扱い', kind: 'special', attr: 'bust' },
  smirkTotalMockery: { name: '完全ざこ認定', kind: 'special', attr: 'bust' },

  shushFingerTouch: { name: 'しーっの指', kind: 'basic', attr: 'hand' },
  shushSilence: { name: 'しーっ……の静寂', kind: 'special', attr: 'mouth' },
  shadowWhisper: { name: '影からの囁き', kind: 'special', attr: 'mouth' },
  silentGlovePlay: { name: '音のしない手袋遊び', kind: 'special', attr: 'hand' },
  shushSecretNight: { name: 'ないしょの夜', kind: 'special', attr: 'mouth' },

  twinEarTouch: { name: 'お耳つんつん', kind: 'basic', attr: 'mouth' },
  stereoWhisper: { name: 'ステレオ囁き', kind: 'special', attr: 'mouth' },
  secretLine: { name: 'ないしょ話の結界', kind: 'special', attr: 'mouth' },
  twinSwap: { name: '入れ替わりっこ', kind: 'special', attr: 'bust' },
  heartCutoutPafu: { name: 'ハート窓から、ぱふっ', kind: 'special', attr: 'bust' },
  twinStereoHeaven: { name: '両耳ぽしょぽしょ天国', kind: 'special', attr: 'mouth' }
};

// 数値（balance.js の skills に合流）。強敵なので、ふつうの子の 1.3 倍ほど。仕掛けは cooldown（ターン）で連発しない
const atk = (mp = 0.06) => ({ hpRate: 0.07, mpRate: mp, range: 1 });
const sp = (mp, exp, range, extra = {}) => ({ mpRate: mp, expRate: exp, range, windup: true, evade: 0.15, allyCharm: 14, ...extra });
const adv = (range = 1, extra = {}) => ({ mpRate: 0.3, expRate: 0.09, range, windup: true, allyCharm: 28, ...extra });
const setup = (range, cooldown, windup = false) => ({ range, cooldown, windup, allyCharm: 6 });

export const WAVE9_SKILL_NUMS = {
  nekoPawRub: atk(), teaserBarrier: setup(3, 6, true), sunnyNap: setup(3, 9), nekoBustPillow: sp(0.11, 0.05, 1, { bonusWhen: { status: 'slowed', mul: 1.8 } }), nekoNapFeast: adv(),
  hoodBump: atk(), keepOutTape: setup(4, 14, true), blindsideCleavage: sp(0.12, 0.05, 3), cautionFullPress: adv(3),
  dripTouch: atk(), mirrorDroplets: setup(4, 11), dripRain: setup(3, 10), wetCleavageSlide: sp(0.11, 0.05, 3), drownInCleavage: adv(),
  jitoStep: atk(0.07), jitoHeelColumn: sp(0.12, 0.05, 4), cleavageDome: setup(2, 9), jitoSisterPress: adv(),
  bunnyLick: atk(), homingKissVolley: setup(6, 7), straightKiss: sp(0.1, 0.04, 5), bunnyHopImage: setup(4, 8), pafuKissDouble: sp(0.12, 0.05, 3), bunnyTongueParadise: adv(),
  heelTap: atk(0.07), heelRain: sp(0.13, 0.06, 6), kneelDecree: sp(0.16, 0.07, 7, { evade: 0 }), throneDomain: setup(5, 13, true), empressFootThrone: adv(6),
  puppyNibble: atk(), packHowl: setup(4, 10, true), fangDash: sp(0.12, 0.05, 6), puppyDevotion: adv(6),
  heartPoke: atk(), loveHeartCage: setup(3, 10, true), heartHandBeam: sp(0.11, 0.05, 5), heartHandFinale: adv(),
  glovedLick: atk(), serviceCircles: setup(4, 8), tongueBarrage: sp(0.13, 0.05, 2), demonMaidFullCourse: adv(2),
  ribbonTug: atk(), crimsonRibbonLink: setup(5, 8), teaPartyInvite: sp(0.06, 0.02, 3), ribbonWrapPafu: sp(0.11, 0.05, 1, { bonusWhen: { status: 'dependent', mul: 1.8 } }), ribbonBowFinale: adv(),
  crimsonLick: atk(), crimsonMoonBarrier: setup(3, 9, true), crimsonEyeMirage: setup(4, 11), succubusBreath: sp(0.13, 0.06, 5), crimsonNightBanquet: adv(),
  // 狼娘：声はやさしいのに、経験値（レベル）を容赦なく吸う
  fluffyPawStroke: { ...atk(0.05), expRate: 0.02 }, clawMarks: setup(3, 8), moonlitPounce: sp(0.1, 0.06, 4), gentleLevelDrain: sp(0.08, 0.16, 1, { evade: 0.1 }), wolfFullMoonDrain: adv(1, { expRate: 0.3 }),
  beretPoke: atk(), prankSwap: setup(5, 6, true), whimsyClones: setup(4, 10), fingerLickTease: sp(0.11, 0.05, 4), beretFullPrank: adv(),
  impBounce: atk(0.07), impPressAura: setup(2, 10), peachFog: setup(3, 10), impBustSmother: sp(0.12, 0.05, 1, { bonusWhen: { status: 'cornered', mul: 1.8 } }), impPeachParadise: adv(),
  smirkTouch: atk(), backSealBarrier: setup(3, 10, true), shadowDouble: setup(4, 9), smirkBackPress: sp(0.12, 0.05, 3), smirkTotalMockery: adv(3),
  shushFingerTouch: atk(), shushSilence: setup(5, 13, true), shadowWhisper: sp(0.12, 0.05, 3), silentGlovePlay: sp(0.1, 0.05, 1), shushSecretNight: adv(3),
  twinEarTouch: atk(0.05), stereoWhisper: sp(0.09, 0.04, 1), secretLine: setup(4, 7), twinSwap: setup(5, 5), heartCutoutPafu: sp(0.09, 0.04, 1), twinStereoHeaven: adv()
};

// 敵ごとの必殺技（enemies.js が使う）
export const WAVE9_KITS = {
  lilacNeko: { normal: 'nekoPawRub', skills: ['teaserBarrier', 'sunnyNap', 'nekoBustPillow'], adv: 'nekoNapFeast' },
  cautionHood: { normal: 'hoodBump', skills: ['keepOutTape', 'blindsideCleavage'], adv: 'cautionFullPress' },
  wetSilverLady: { normal: 'dripTouch', skills: ['mirrorDroplets', 'dripRain', 'wetCleavageSlide'], adv: 'drownInCleavage' },
  jitoTwintail: { normal: 'jitoStep', skills: ['jitoHeelColumn', 'cleavageDome'], adv: 'jitoSisterPress' },
  tongueBunny: { normal: 'bunnyLick', skills: ['homingKissVolley', 'straightKiss', 'bunnyHopImage', 'pafuKissDouble'], adv: 'bunnyTongueParadise' },
  hornedEmpress: { normal: 'heelTap', skills: ['heelRain', 'kneelDecree', 'throneDomain'], adv: 'empressFootThrone' },
  fangPuppy: { normal: 'puppyNibble', skills: ['packHowl', 'fangDash'], adv: 'puppyDevotion' },
  heartHandBunny: { normal: 'heartPoke', skills: ['loveHeartCage', 'heartHandBeam'], adv: 'heartHandFinale' },
  crimsonDemonMaid: { normal: 'glovedLick', skills: ['serviceCircles', 'tongueBarrage'], adv: 'demonMaidFullCourse' },
  ribbonMaid: { normal: 'ribbonTug', skills: ['crimsonRibbonLink', 'teaPartyInvite', 'ribbonWrapPafu'], adv: 'ribbonBowFinale' },
  crimsonTwintail: { normal: 'crimsonLick', skills: ['crimsonMoonBarrier', 'crimsonEyeMirage', 'succubusBreath'], adv: 'crimsonNightBanquet' },
  furWolf: { normal: 'fluffyPawStroke', skills: ['clawMarks', 'moonlitPounce', 'gentleLevelDrain'], adv: 'wolfFullMoonDrain' },
  beretDevil: { normal: 'beretPoke', skills: ['prankSwap', 'whimsyClones', 'fingerLickTease'], adv: 'beretFullPrank' },
  momoImp: { normal: 'impBounce', skills: ['impPressAura', 'peachFog', 'impBustSmother'], adv: 'impPeachParadise' },
  smirkSuccubus: { normal: 'smirkTouch', skills: ['backSealBarrier', 'shadowDouble', 'smirkBackPress'], adv: 'smirkTotalMockery' },
  shushCat: { normal: 'shushFingerTouch', skills: ['shushSilence', 'shadowWhisper', 'silentGlovePlay'], adv: 'shushSecretNight' },
  whisperTwins: { normal: 'twinEarTouch', skills: ['stereoWhisper', 'secretLine', 'twinSwap', 'heartCutoutPafu'], adv: 'twinStereoHeaven' }
};
