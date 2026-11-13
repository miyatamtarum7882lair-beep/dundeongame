// File: src/data/skillRevamp.js
// 技の刷新（docs/skill-revamp-plan.md）。戦い方（data/enemyStyles.js）にもとづいて、必殺技を 1 体 2 つに絞り、型を変える。
//   ここは「元の定義に重ねる差分」。元の技の定義（skills*.js・balance.js の skills）は、そのまま残してある。
//   ・REVAMP_ROSTER       その子の必殺技（2 つ）。enemies.js が、この並びで上書きする
//   ・REVAMP_DEF_PATCH    技の定義の差分（skills.js が重ねる）。remove に挙げた項目は消す
//   ・REVAMP_NUM_PATCH    技の数値の差分（balance.js が重ねる）。remove に挙げた項目は消す
//   ・REVAMP_NEW_DEFS / REVAMP_NEW_NUMS / REVAMP_NEW_NAMES  新しく作った技
//
// 技の型（battle/skillTypes.js が扱う。数値は balance.js の skillTypes）
//   pull        突進：主人公の隣まで一気に詰めて当てる（せっかち）
//   chargeBind  飛びつき：隣まで詰めて、当たればそのまま拘束へ（待ち伏せ）
//   backSkill   背後技：背後から当てると大きく化け、正面からは弱い（背後取り）
//   blink       すり抜け：主人公の背中側へ一瞬で回り込んでから当てる（背後取り）
//   pullHero    引き寄せ：主人公を、その子のほうへ n マス引き寄せてから当てる（どっしり・待ち伏せ）
//   bindAfter   引き寄せて隣になったら、そのまま拘束へ
//   timed       時限の印：使うと印だけを付け、turns ターン後に発動。そのとき radius マスより離れていれば外れる（術師）
//   deepen      その気（一時状態）が付いているところに当たると、さらに深くなる（誘い上手）
//   maidCall    合図：近くの仲間を呼び寄せる（群れたがり）
//   選択肢を外した誘いの技は、gentle（最初は無害）・resist（断り方）・acceptStatus（受け入れたときの状態）を消し、
//   その状態を、当たったときに付く status にした（わざと受けなくても、当たれば効く）

const CHOICE_REMOVED = ['gentle', 'resist', 'acceptStatus', 'acceptGrow'];

// ---- 前半 31 体の必殺技（2 つ）----
export const REVAMP_ROSTER = {
  kitten: ['kittenDare', 'kittenBlowKiss'],
  blackRibbon: ['peachBreath', 'sweetWhisper'],
  pinkFox: ['foxHipAttack', 'tailFeint'],
  thiefGirl: ['heartThief', 'backstabSteal'],
  mikuGirl: ['mikuBlowKiss', 'mikuPlease'],
  pleadingBunny: ['pleadPlease', 'sneakyTaste'],
  angelGirl: ['holyLullaby', 'sweetBlessing'],
  blondeBunny: ['pafupafu', 'bunnyCleavageCall'],
  blueHairGal: ['muchiPress', 'thighCushion'],
  darkSister: ['countdown', 'featherConfess'],
  dreamLady: ['lullaby', 'fluffyDream'],
  kissHunter: ['heartMarking', 'hunterDrainKiss'],
  littleDevilLady: ['ladyWarning', 'ladyStep'],
  pamperingLady: ['tiredDarling', 'sweetShackle'],
  powerBunny: ['dokkanHip', 'powerBunnyGrab'],
  silverFoxMaid: ['manaLeakProc', 'periodicCollect'],
  velvetBunny: ['hipWall', 'provokeGaze'],
  whisperDevil: ['poshoWhisper', 'secretLevelDrain'],
  demonicChinaGirl: ['weakSpotFound', 'mysticHandDrain'],
  sakuraEnchantress: ['sakuraStorm', 'corruptionMark'],
  tricksterDevil: ['footTrap', 'fakeCry'],
  blondeMaid: ['silentUrge', 'maidPursuit'],
  sweetBunny: ['justALittleMore', 'rewardWhisper'],
  yandereGirl: ['whyRunAway', 'foundYou'],
  littleDevilMaid: ['rewardOffer', 'serviceKiss'],
  jiangshiGirl: ['jiangshiLeap', 'jiangshiHug'],
  silverDevil: ['pleaseListen', 'sulkyTempt'],
  expressionlessSuccubus: ['giveUp', 'blindSpot'],
  sweetCatMaid: ['leaveItToMe', 'masterBreak'],
  demonicLady: ['charmEye', 'sweetOrder'],
  mischievousDevil: ['weakRevealed', 'weakPointDrain']
};

// 選択肢を外した誘いの技：当たれば、受け入れたときの状態が付く
const unchoice = (status, extra = {}) => ({ remove: CHOICE_REMOVED, status: { ...status, chance: 1 }, ...extra });

export const REVAMP_DEF_PATCH = {
  // 誘い上手：その気にさせる（当たるほど深く）
  kittenDare: unchoice({ id: 'tempted', turns: 3 }, { deepen: true }),
  kittenBlowKiss: { status: { id: 'tempted', turns: 2, chance: 0.5 }, deepen: true },
  ladyWarning: unchoice({ id: 'careless', turns: 3 }, { deepen: true }),
  ladyStep: { remove: ['combo'] },
  rewardOffer: unchoice({ id: 'tempted', turns: 3 }, { deepen: true }),
  pleaseListen: unchoice({ id: 'tempted', turns: 3 }, { deepen: true }),
  sulkyTempt: { deepen: true },
  // せっかち：突進
  foxHipAttack: { pull: true },
  muchiPress: { pull: true },
  // 背後取り
  heartThief: unchoice({ id: 'exposed', turns: 2 }),
  backstabSteal: { backSkill: true },
  heartMarking: unchoice({ id: 'marked', turns: 5 }),
  hunterDrainKiss: { blink: true, backSkill: true },
  poshoWhisper: unchoice({ id: 'unfocused', turns: 3 }),
  secretLevelDrain: { backSkill: true },
  weakRevealed: unchoice({ id: 'weakExposed', turns: 3 }),
  weakPointDrain: { backSkill: true },
  // 待ち伏せ：足止め・飛びつき・引き寄せ
  pleadPlease: unchoice({ id: 'pinned', turns: 1 }),
  sneakyTaste: { chargeBind: true },
  weakSpotFound: unchoice({ id: 'weakExposed', turns: 3 }),
  mysticHandDrain: { chargeBind: true },
  fakeCry: unchoice({ id: 'tripped', turns: 1 }, { pullHero: 2, remove: [...CHOICE_REMOVED, 'combo'] }),
  periodicCollect: { timed: { turns: 2, radius: 3 } },
  // 術師：時限の印・視界を奪う・引き寄せ
  countdown: { remove: ['resist', 'countdown'], timed: { turns: 2, radius: 2 } },
  fluffyDream: { status: { id: 'dreamFog', turns: 3, chance: 1 } },
  sweetOrder: unchoice({ id: 'obedient', turns: 2 }, { pullHero: 1, remove: [...CHOICE_REMOVED, 'charmChain'] }),
  // べったり・ほか：選択肢を外す
  tiredDarling: unchoice({ id: 'dependent', turns: 3 }),
  justALittleMore: unchoice({ id: 'dependent', turns: 3 }),
  whyRunAway: unchoice({ id: 'obedient', turns: 3 }),
  leaveItToMe: unchoice({ id: 'dependent', turns: 3 }),
  provokeGaze: unchoice({ id: 'cowed', turns: 2 }),
  silentUrge: unchoice({ id: 'exhausted', turns: 2 }, { maidCall: true }),
  jiangshiHug: unchoice({ id: 'dependent', turns: 2 }),
  giveUp: unchoice({ id: 'weakened', turns: 3 }),
  // どっしり：遠くへ押し飛ばさない（隣に置いたまま責める）
  dokkanHip: { remove: ['knockback'] },
  blindSpot: { remove: ['knockback'] }
};

export const REVAMP_NUM_PATCH = {
  kittenDare: { range: 3, evade: 0.25, mpRate: 0.05 },
  foxHipAttack: { range: 3 },
  muchiPress: { range: 3 },
  backstabSteal: { remove: ['backBonus'] },
  hunterDrainKiss: { range: 4 },
  sneakyTaste: { range: 2, windup: true, evade: 0.2 },
  mysticHandDrain: { range: 2 },
  pleadPlease: { range: 3 },
  fakeCry: { range: 3, evade: 0.2 },
  countdown: { range: 3 },
  giveUp: { range: 2 },
  sweetOrder: { range: 3 },
  heartMarking: { range: 5 }
};

// ---- 新しく作った技 ----
export const REVAMP_NEW_DEFS = {
  // グラマーバニーさん：谷間へ手招きして、引き寄せる（どっしり）
  bunnyCleavageCall: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuBounce', motion: 'skill_sexyPose', windupSe: 'warning',
    pullHero: 2, cond: { id: 'boneless', gain: 1.5 }, status: { id: 'limp', turns: 2, chance: 0.6 }, evolve: { type: 'debuff_max', need: 1 } },
  // 怪力バニーさん：むぎゅっと捕まえて、引き寄せ、そのまま抱きしめる（どっしり）
  powerBunnyGrab: { category: 'special', attr: 'bust', fx: 'embrace', se: 'squeezeHug', motion: 'skill_sexyPose', windupSe: 'warning',
    pullHero: 2, bindAfter: true, cond: { id: 'chargeFear', gain: 1.5 }, evolve: { type: 'repeated_use', need: 5 } }
};

export const REVAMP_NEW_NUMS = {
  bunnyCleavageCall: { mpRate: 0.06, range: 3, windup: true, evade: 0.25, allyCharm: 10 },
  powerBunnyGrab: { hpRate: 0.06, mpRate: 0.04, range: 3, windup: true, evade: 0.3, allyCharm: 10 }
};

export const REVAMP_NEW_NAMES = {
  bunnyCleavageCall: { name: '谷間へおいで♡', kind: 'special', attr: 'bust' },
  powerBunnyGrab: { name: 'むぎゅっと捕まえ', kind: 'special', attr: 'bust' }
};

// 新しい技の演出の台本（data/skillStages.js が重ねる）
export const REVAMP_NEW_STAGES = {
  bunnyCleavageCall: {
    flashSec: 0.2,
    durationSec: 1.6,
    hits: { count: 1, startSec: 0.7 },
    se: [{ at: 'start', id: '$skill' }],
    fx: [
      { at: 'start', id: 'swirl', anchor: 'enemy', shape: 'heart', colors: ['$main', '$glow'], count: 14, r0: 30, r1: 90, turns: 0.6, life: 0.7, size: [6, 10] },
      { at: 'start', id: 'callout', text: 'おいで……♡', color: '$main', size: 26, wobble: 0.08 },
      { at: 'hit', id: 'impact', size: 56, color: '$glow' },
      { at: 'hit', id: 'burst', anchor: 'hero', oy: -10, shape: 'heart', colors: ['$main', '$glow', '$sub'], count: 12, speed: [80, 200], size: [6, 10], life: 0.7 },
      { at: 'hit', id: 'callout', text: 'むにゅっ♡', color: '$main', size: 32, wobble: 0.1 },
      { at: 'end', id: 'callout', text: '谷間に、吸い寄せられて…', color: '$glow', size: 20 }
    ]
  },
  powerBunnyGrab: {
    flashSec: 0.2,
    durationSec: 1.4,
    hits: { count: 1, startSec: 0.6 },
    se: [{ at: 'hit', id: '$skill' }],
    fx: [
      { at: 'start', id: 'callout', text: 'つかまえたっ！', color: '$main', size: 28, wobble: 0.1 },
      { at: 'hit', id: 'impact', size: 64, color: '$glow' },
      { at: 'hit', id: 'ring', anchor: 'hero', r: 70, color: '$main', width: 7, alpha: 0.8 },
      { at: 'hit', id: 'shake', power: 0.5 },
      { at: 'end', id: 'callout', text: 'むぎゅーっ♡', color: '$glow', size: 26 }
    ]
  }
};

// 新しい技の台詞（構え・使ったとき）
export const REVAMP_NEW_LINES = {
  blondeBunny: { bunnyCleavageCall: { windup: 'ほら、こっち……♡', use: ['いらっしゃい♡ 谷間で、ぜーんぶ受け止めてあげる', '逃げなくていいのよ。……ほら、もっと近くに♡'] } },
  powerBunny: { powerBunnyGrab: { windup: 'つーかまーえた……♪', use: ['えいっ♪ ……もう、離さないもんね！', 'むぎゅーっ♡ 力じゃ、ぜったい負けないよ？'] } }
};

/** 差分を重ねる（remove の項目は消す） */
export function applyPatch(base, patches) {
  const out = { ...base };
  for (const [id, patch] of Object.entries(patches)) {
    if (!out[id]) continue;
    const { remove = [], ...rest } = patch;
    const next = { ...out[id], ...rest };
    for (const k of remove) if (!(k in rest)) delete next[k];
    out[id] = next;
  }
  return out;
}

// ==== 後半 31 体 ====
//   新しい型：loan（貸し付け：回復してくれて、turns ターン後に mul 倍で取り立てる。払えなければ拘束）
//             feint（偽りの予告：頭上には「様子見」と出して、この技を出す）
//             healAllies（祈りで、まわりの仲間の HP を癒やす）
Object.assign(REVAMP_ROSTER, {
  shyIdol: ['lookAtMe', 'sexyBeam'],
  corruptionLady: ['sweetDealOffer', 'justOnceMore'],
  pinkSuccubus: ['giveMeMore', 'manaPlunder'],
  curvyLittleDevil: ['stillWatching', 'lookBackTempt'],
  bluePrincess: ['giveMeMana', 'royalLevy'],
  blackSister: ['pressureNotice', 'willYouResist'],
  silverBunny: ['backOpen', 'expPlease'],
  assertiveMaid: ['lookAwayQ', 'faceThisWay'],
  amaamaOtete: ['holdHandsOffer', 'quickPickpocket'],
  muniMuni: ['restOffer', 'muniSandwich'],
  cosplayer: ['provokeTaunt', 'ventRelief'],
  chapatsuJD: ['tryMeOffer', 'cleavagePress'],
  majo: ['tasteTestOffer', 'okSignCharm'],
  odoriko: ['privateDanceOffer', 'bellyRollGrind'],
  teisatu: ['questioningOffer', 'bodyCheckPress'],
  tia: ['selfieOffer', 'zeroDistancePafu'],
  yellowHip: ['signHereOffer', 'expressHipDrop'],
  silverBob: ['bloodSampleOffer', 'bloodPafuDrain'],
  whipDemoness: ['edgeWhipCrack', 'clawBustPress'],
  fangTwintail: ['peaceSignOffer', 'fangGrinPress'],
  mercenary: ['stickUpOffer', 'sweepPickpocket'],
  backlessBeauty: ['chainSwayTease', 'backlessHipPress'],
  succubusNun: ['confessionOffer', 'fallenBustPrayer'],
  heartEyeDevil: ['heartEyeOffer', 'megaBustCrush'],
  nurse: ['checkupOffer', 'healingHands'],
  latexGal: ['shinyBendOver', 'enamelHipCrush'],
  bedroomDevil: ['practiceOffer', 'braveBlowKiss'],
  roseMaid: ['teaTimeOffer', 'roseBustService'],
  angelSister: ['prayTogetherOffer', 'halfWingPafu'],
  indigoIdol: ['frontRowOffer', 'skirtWink'],
  pinkCat: ['pounceLick', 'peaceNyanOffer']
});

Object.assign(REVAMP_DEF_PATCH, {
  // 誘い上手：貸し付け・その気
  sweetDealOffer: unchoice({ id: 'corrupted', turns: 3 }, { mpHeal: 0.3, loan: { turns: 3, mul: 1.8 }, remove: [...CHOICE_REMOVED, 'sweetDeal'] }),
  justOnceMore: { deepen: true },
  checkupOffer: unchoice({ id: 'treated', turns: 3 }, { deepen: true, remove: [...CHOICE_REMOVED, 'mpHeal'] }),
  healingHands: { loan: { turns: 3, mul: 1.8 } },
  // べったり・ほか：選択肢を外す
  giveMeMore: unchoice({ id: 'manaLeak', turns: 4 }, { remove: [...CHOICE_REMOVED, 'giveMp'] }),
  restOffer: unchoice({ id: 'asleep', turns: 1 }),
  provokeTaunt: unchoice({ id: 'fretful', turns: 3 }),
  tasteTestOffer: unchoice({ id: 'manaLeak', turns: 3 }),
  bloodSampleOffer: unchoice({ id: 'bitten', turns: 3 }),
  peaceSignOffer: unchoice({ id: 'flustered', turns: 3 }),
  practiceOffer: unchoice({ id: 'hesitant', turns: 3 }),
  willYouResist: unchoice({ id: 'weakened', turns: 3 }),
  // どっしり：近くで
  giveMeMana: unchoice({ id: 'dependent', turns: 3 }, { remove: [...CHOICE_REMOVED, 'giveMp'] }),
  tryMeOffer: unchoice({ id: 'tempted', turns: 3 }),
  signHereOffer: unchoice({ id: 'exposed', turns: 3 }),
  heartEyeOffer: unchoice({ id: 'limp', turns: 3 }, { pullHero: 2 }),
  // 背後取り
  expPlease: { backSkill: true },
  holdHandsOffer: unchoice({ id: 'handLed', turns: 3 }),
  quickPickpocket: { backSkill: true },
  // せっかち：突進・足止め
  questioningOffer: unchoice({ id: 'pinned', turns: 1 }),
  bodyCheckPress: { pull: true },
  fangGrinPress: { pull: true },
  pounceLick: { pull: true },
  peaceNyanOffer: unchoice({ id: 'pinned', turns: 1 }),
  // 待ち伏せ：足止め・飛びつき
  stickUpOffer: unchoice({ id: 'pinned', turns: 1 }),
  sweepPickpocket: { chargeBind: true },
  bloodPafuDrain: { chargeBind: true },
  // 術師：時限の印
  pressureNotice: { timed: { turns: 2, radius: 2 } },
  confessionOffer: unchoice({ id: 'corrupted', turns: 3 }, { timed: { turns: 2, radius: 2 } }),
  // 群れたがり：合図・目くらまし・祈り
  selfieOffer: unchoice({ id: 'dazzled', turns: 3 }),
  teaTimeOffer: unchoice({ id: 'dependent', turns: 2 }, { maidCall: true }),
  prayTogetherOffer: unchoice({ id: 'vowed', turns: 3 }, { healAllies: { range: 3, rate: 0.15 } }),
  // 気まぐれ：偽りの予告
  lookBackTempt: { feint: true },
  chainSwayTease: { feint: true }
});

Object.assign(REVAMP_NUM_PATCH, {
  sweetDealOffer: { mpRate: 0.04 },
  giveMeMana: { range: 2 },
  tryMeOffer: { range: 2 },
  signHereOffer: { range: 2 },
  heartEyeOffer: { range: 3 },
  expPlease: { remove: ['backBonus'] },
  bodyCheckPress: { range: 3 },
  fangGrinPress: { range: 3 },
  pounceLick: { range: 3 },
  sweepPickpocket: { range: 2 },
  bloodPafuDrain: { range: 2 },
  fallenBustPrayer: { range: 3 },
  confessionOffer: { range: 3 },
  questioningOffer: { range: 3 },
  stickUpOffer: { range: 3 },
  peaceNyanOffer: { range: 3 }
});

// ==== 範囲技：届くマスを床に出す（battle/combatIntents.js。外へ出れば外れる）====
//   line：まっすぐ len マス／cone：向きに沿って広がる扇 len マス／blast：主人公のいたマスのまわり r マス
const AREA = {
  peachBreath: { shape: 'cone', len: 3 },
  lullaby: { shape: 'cone', len: 3 },
  skirtWink: { shape: 'cone', len: 4 },
  holyLullaby: { shape: 'blast', r: 1 },
  fluffyDream: { shape: 'blast', r: 1 },
  featherConfess: { shape: 'blast', r: 1 },
  fallenBustPrayer: { shape: 'blast', r: 1 },
  mikuBlowKiss: { shape: 'line', len: 4 },
  kittenBlowKiss: { shape: 'line', len: 4 },
  sexyBeam: { shape: 'line', len: 5 },
  charmEye: { shape: 'line', len: 4 },
  okSignCharm: { shape: 'line', len: 4 },
  braveBlowKiss: { shape: 'line', len: 3 }
};
for (const [id, area] of Object.entries(AREA)) REVAMP_DEF_PATCH[id] = { ...(REVAMP_DEF_PATCH[id] ?? {}), area };
