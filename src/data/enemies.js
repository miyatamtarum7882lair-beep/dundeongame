// 敵ロスター。固有技が未実装の敵は、既存の共通技を仮に使用する。
// skills は固有の特殊攻撃、bindSkills は使える拘束技。
import { REVAMP_ROSTER } from './skillRevamp.js';
import { SIG_ROSTER } from './skillsSignature.js';
import { WAVE9_KITS } from './skillsWave9.js';
import { WAVE10_KITS, WAVE10_TRAITS } from './skillsWave10.js';

// 強敵（第5弾）：拘束は持たない。技は skillsWave9.js、仕掛けは battle/combatGimmick.js
const W9 = (id, name, attr, extra = {}) => {
  const k = WAVE9_KITS[id];
  return { id, name, attr, custom: true, strong: true, normalSkill: k.normal, bindSkills: [], skills: [...k.skills], advancedSkill: k.adv, choiceSkill: null, ...extra };
};

// 強敵（第6弾）：拘束は持たない。技は skillsWave10.js、仕掛けと特性は battle/combatWave10.js
const W10 = (id, name, attrs, extra = {}) => {
  const k = WAVE10_KITS[id];
  const t = WAVE10_TRAITS[id] ?? {};
  return { id, name, attr: attrs[0], sourceAttrs: attrs.length > 1 ? attrs : undefined, custom: true, strong: true, wave10: true,
    normalSkill: k.normal, bindSkills: [], skills: [...k.skills], advancedSkill: k.adv, choiceSkill: null, ...t, ...extra };
};

export const ATTRS = {
  mouth: { label: '口', color: '#e0314f', icon: '唇' },
  bust: { label: '胸', color: '#ff7bb5', icon: 'ハート' },
  hip: { label: '尻', color: '#a35cff', icon: '菱形' },
  foot: { label: '足', color: '#3fc9c0', icon: '靴' },
  hand: { label: '手', color: '#ff8a6b', icon: '手' },
  all: { label: '全', color: '#ffffff', icon: '星' }
};

export const ENEMIES = [
  // 初期3体（v6 準拠）。advancedSkill は指定の拘束技でフィニッシュすると永続習得する上位技
  { id: 'kitten', name: '小悪魔キトゥン', attr: 'mouth', normalSkill: 'kittenTouch',
    bindSkills: ['kittenKissHold'], skills: ['kittenTease', 'kittenBlowKiss', 'kittenDare'],
    advancedSkill: 'kittenFullTemptation', choiceSkill: 'kittenDare' },
  { id: 'blackRibbon', name: '黒髪リボンちゃん', attr: 'mouth', normalSkill: 'ribbonTouch',
    bindSkills: ['peachBreathHold'], skills: ['peachBreath', 'sweetWhisper', 'closeBreath'],
    advancedSkill: 'supremePeachBreath', choiceSkill: 'peachBreath' },
  { id: 'pinkFox', name: 'ピンク髪きつねちゃん', attr: 'hip', normalSkill: 'foxStep',
    bindSkills: ['foxBackRub'], skills: ['foxHipAttack', 'foxPushContest', 'tailFeint'],
    advancedSkill: 'foxHipPress', choiceSkill: 'foxPushContest' },

  // 前半9体（技は skillsWave1.js）と後半9体（技は skillsWave2.js）。v6 準拠
  { id: 'thiefGirl', name: 'シーフちゃん', attr: 'hip', normalSkill: 'thiefSlip',
    bindSkills: ['thiefHold'], skills: ['thiefPeek', 'heartThief', 'backstabSteal'],
    advancedSkill: 'heartjackMaster', choiceSkill: 'heartThief' },
  { id: 'mikuGirl', name: 'ミクちゃん', attr: 'mouth', normalSkill: 'mikuPechi',
    bindSkills: ['mikuBegKiss'], skills: ['mikuPlease', 'mikuBlowKiss'],
    advancedSkill: 'mikuSpecialKiss', choiceSkill: 'mikuBlowKiss' },
  { id: 'pleadingBunny', name: 'おねだりバニー', attr: 'mouth', normalSkill: 'bunnyPunch',
    bindSkills: ['pleadStealKiss'], skills: ['pleadPlease', 'sneakyTaste'],
    advancedSkill: 'secretRewardKiss', choiceSkill: 'pleadPlease' },

  { id: 'angelGirl', name: '天使ちゃん', attr: 'bust', normalSkill: 'angelTouch',
    bindSkills: ['angelHug'], skills: ['holyLullaby', 'sweetBlessing', 'mercyEye'],
    advancedSkill: 'fallenBlessing', choiceSkill: 'sweetBlessing' },
  { id: 'blondeBunny', name: 'グラマーバニーさん', attr: 'bust', normalSkill: 'bunnyPress',
    bindSkills: ['pafuHold'], skills: ['pafupafu', 'sweetSqueeze', 'gazeLock'],
    advancedSkill: 'queensPafu', choiceSkill: 'pafuHold' },
  { id: 'blueHairGal', name: '青髪ギャル', attr: 'all', normalSkill: 'muchiTackle',
    bindSkills: ['muchiHold'], skills: ['galPamper', 'muchiPress', 'thighCushion'],
    advancedSkill: 'muchiParadise', choiceSkill: 'muchiHold' },
  { id: 'darkSister', name: 'シスターさん', attr: 'foot', normalSkill: 'holyStep',
    bindSkills: ['sinShackle'], skills: ['countdown', 'repent', 'featherConfess'],
    advancedSkill: 'judgmentCount', choiceSkill: 'countdown' },
  { id: 'dreamLady', name: '夢見のお姉さん', attr: 'all', normalSkill: 'sleepyTouch',
    bindSkills: ['lapPillow'], skills: ['lullaby', 'dreamPamper', 'fluffyDream'],
    advancedSkill: 'eternalLap', choiceSkill: 'lullaby' },
  { id: 'kissHunter', name: 'キスハンター', attr: 'mouth', normalSkill: 'hunterTouch',
    bindSkills: ['huntersKiss'], skills: ['heartMarking', 'hunterDrainKiss', 'cantEscape'],
    advancedSkill: 'perfectHuntKiss', choiceSkill: 'heartMarking' },
  { id: 'littleDevilLady', name: '小悪魔お嬢さん', attr: 'all', normalSkill: 'ladyTouch',
    bindSkills: ['ladysHold'], skills: ['ladyWarning', 'ladyStep', 'ladyGaze'],
    advancedSkill: 'royalTemptation', choiceSkill: 'ladyWarning' },
  { id: 'pamperingLady', name: '甘やかしレディ', attr: 'foot', normalSkill: 'pamperStep',
    bindSkills: ['pamperLegHold'], skills: ['tiredDarling', 'gentlePat', 'sweetShackle'],
    advancedSkill: 'supremePamperLeg', choiceSkill: 'tiredDarling' },
  { id: 'powerBunny', name: '怪力バニーさん', attr: 'bust', normalSkill: 'powerPunch',
    bindSkills: ['powerHold'], skills: ['bunnyRocket', 'dokkanHip', 'contestDare'],
    advancedSkill: 'superBunnyRocket', choiceSkill: 'contestDare' },
  { id: 'silverFoxMaid', name: '銀狐メイドさん', attr: 'foot', normalSkill: 'maidStep',
    bindSkills: ['manaStomp'], skills: ['manaLeakProc', 'badManners', 'periodicCollect'],
    advancedSkill: 'totalManaCollect', choiceSkill: 'manaStomp' },
  { id: 'velvetBunny', name: 'ベルベットバニー', attr: 'hip', normalSkill: 'hipPush',
    bindSkills: ['velvetPress'], skills: ['heartStamp', 'provokeGaze', 'hipWall'],
    advancedSkill: 'queensPressure', choiceSkill: 'provokeGaze' },
  { id: 'whisperDevil', name: 'ぽしょぽしょ悪魔ちゃん', attr: 'all', normalSkill: 'sneakyTouch',
    bindSkills: ['whisperHug'], skills: ['poshoWhisper', 'secretInsult', 'secretLevelDrain'],
    advancedSkill: 'absoluteWhisper', choiceSkill: 'poshoWhisper' },

  // 胸 / 手 の二つのチャームポイント。抱擁と弱点看破は胸、ハンド・妖手・お仕置き・搾取は手属性
  { id: 'demonicChinaGirl', name: '魔性のチャイナ娘', attr: 'bust', sourceAttrs: ['bust', 'hand'],
    normalSkill: 'devilHand', bindSkills: ['demonicHug'], skills: ['weakSpotFound', 'mysticHandDrain', 'zakoPunish'],
    advancedSkill: 'demonicExpHarvest', choiceSkill: 'weakSpotFound' },
  { id: 'sakuraEnchantress', name: '見返りの妖女', attr: 'hip', normalSkill: 'sakuraPush',
    bindSkills: ['sakuraHipHold'], skills: ['sakuraStorm', 'corruptionMark', 'sakuraExpHunt'],
    advancedSkill: 'thousandSakura', choiceSkill: 'sakuraStorm' },
  { id: 'tricksterDevil', name: 'ずるっこ悪魔ちゃん', attr: 'foot', normalSkill: 'sneakyKick',
    bindSkills: ['devilLegHold'], skills: ['footTrap', 'legDrain', 'fakeCry'],
    advancedSkill: 'devilsLegTrap', choiceSkill: 'fakeCry' },

  // 追加18体・前半8体（技は skillsWave3.js）。maid: メイドどうしで連携する（メイド連携追跡）
  { id: 'blondeMaid', name: '金髪メイドさん', attr: 'bust', sourceAttrs: ['bust', 'foot'], maid: true,
    normalSkill: 'maidChaseStep', bindSkills: ['blondeMaidHold'], skills: ['pathBlock', 'maidPursuit', 'silentUrge'],
    advancedSkill: 'inescapableMaidHold', choiceSkill: 'silentUrge' },
  { id: 'sweetBunny', name: '甘やかしバニー', attr: 'bust', normalSkill: 'bunnyInvite',
    bindSkills: ['sweetBunnyHold'], skills: ['rewardWhisper', 'pamperMagic', 'justALittleMore'],
    advancedSkill: 'supremeRewardHold', choiceSkill: 'justALittleMore' },
  { id: 'yandereGirl', name: 'ヤンデレちゃん', attr: 'hip', normalSkill: 'loveTouch',
    bindSkills: ['yandereHipHold'], skills: ['foundYou', 'whyRunAway', 'obsessiveRecapture'],
    advancedSkill: 'eternalPossession', choiceSkill: 'whyRunAway' },
  { id: 'littleDevilMaid', name: '小悪魔メイドさん', attr: 'bust', sourceAttrs: ['bust', 'mouth'], maid: true,
    normalSkill: 'maidMischief', bindSkills: ['devilMaidHold'], skills: ['rewardOffer', 'serviceKiss', 'quietMaster'],
    advancedSkill: 'supremeService', choiceSkill: 'rewardOffer' },
  { id: 'jiangshiGirl', name: 'キョンシーちゃん', attr: 'bust', sourceAttrs: ['bust', 'hand'],
    normalSkill: 'hopTouch', bindSkills: ['jiangshiHold'], skills: ['jiangshiLeap', 'jiangshiHug', 'learnedEscape'],
    advancedSkill: 'perfectJiangshiHug', choiceSkill: 'jiangshiHug' },
  { id: 'silverDevil', name: '白銀の小悪魔', attr: 'bust', sourceAttrs: ['bust', 'mouth'],
    normalSkill: 'begTouch', bindSkills: ['silverDevilHold'], skills: ['pleaseListen', 'sulkyTempt', 'secondHelping'],
    advancedSkill: 'absoluteBegging', choiceSkill: 'pleaseListen' },
  { id: 'expressionlessSuccubus', name: '無表情サキュバス', attr: 'foot', normalSkill: 'silentSweep',
    bindSkills: ['silentShackle'], skills: ['noUse', 'giveUp', 'blindSpot'],
    advancedSkill: 'totalSurrenderHold', choiceSkill: 'giveUp' },
  { id: 'sweetCatMaid', name: 'あまあま猫耳メイド', attr: 'bust', maid: true, normalSkill: 'catHelp',
    bindSkills: ['catCareHold'], skills: ['careRecommend', 'leaveItToMe', 'masterBreak'],
    advancedSkill: 'supremeCatService', choiceSkill: 'leaveItToMe' },

  // 追加18体・後半10体（elite。技は skillsWave4.js）
  { id: 'demonicLady', name: '魔性のお嬢様', attr: 'bust', sourceAttrs: ['bust', 'mouth'],
    normalSkill: 'ladyHand', bindSkills: ['demonicKissHug'], skills: ['charmEye', 'sweetOrder', 'charmCascade'],
    advancedSkill: 'absoluteCharmEye', choiceSkill: 'sweetOrder' },
  { id: 'mischievousDevil', name: 'いじわる小悪魔ちゃん', attr: 'hand', sourceAttrs: ['hand', 'bust', 'mouth'],
    normalSkill: 'weakSpotTouch', bindSkills: ['weakAnalysisHold'], skills: ['weakDiagnosis', 'weakPointDrain', 'weakRevealed'],
    advancedSkill: 'completeLevelDrain', choiceSkill: 'weakRevealed' },
  { id: 'shyIdol', name: '控えめアイドル', attr: 'bust', sourceAttrs: ['bust', 'mouth'],
    normalSkill: 'shyStep', bindSkills: ['idolHold'], skills: ['sexyBeam', 'lookAtMe', 'heartfulEncore'],
    advancedSkill: 'centerStage', choiceSkill: 'lookAtMe' },
  { id: 'corruptionLady', name: '堕落のお姉さん', attr: 'hip',
    normalSkill: 'sisterTease', bindSkills: ['ruinHipHold'], skills: ['sweetDealOffer', 'rewardHipAttack', 'justOnceMore'],
    advancedSkill: 'ruinPamperPress', choiceSkill: 'sweetDealOffer' },
  { id: 'pinkSuccubus', name: '桃髪サキュバス', attr: 'bust',
    normalSkill: 'manaSeekTouch', bindSkills: ['succubusHold'], skills: ['manaTaste', 'giveMeMore', 'manaPlunder'],
    advancedSkill: 'supremeManaHold', choiceSkill: 'giveMeMore' },
  { id: 'curvyLittleDevil', name: 'むちむち小悪魔', attr: 'hip',
    normalSkill: 'curvyTouch', bindSkills: ['curvyHipHold'], skills: ['lookBackTempt', 'stillWatching', 'gazeHipAttack'],
    advancedSkill: 'gazeHipTrap', choiceSkill: 'stillWatching' },
  { id: 'bluePrincess', name: '青髪プリンセス', attr: 'bust', sourceAttrs: ['bust', 'mouth', 'hand'],
    normalSkill: 'princessFingertip', bindSkills: ['princessEmbrace'], skills: ['quietOrder', 'giveMeMana', 'royalLevy'],
    advancedSkill: 'princessPlunder', choiceSkill: 'giveMeMana' },
  { id: 'blackSister', name: '黒衣のシスター', attr: 'hip',
    normalSkill: 'quietAdmonish', bindSkills: ['blackPressHold'], skills: ['pressureNotice', 'willYouResist', 'silentPressure'],
    advancedSkill: 'absolutePressure', choiceSkill: 'willYouResist' },
  { id: 'silverBunny', name: '白銀バニー', attr: 'bust', sourceAttrs: ['bust', 'hand'],
    normalSkill: 'bunnyManaTouch', bindSkills: ['silverCling'], skills: ['limpHug', 'backOpen', 'expPlease'],
    advancedSkill: 'silverPlunder', choiceSkill: null },
  { id: 'assertiveMaid', name: '強引な桃髪メイド', attr: 'bust', sourceAttrs: ['bust', 'mouth'], maid: true,
    normalSkill: 'maidGuide', bindSkills: ['pinkGazeBind'], skills: ['faceThisWay', 'lookAwayQ', 'noEscapeMaid'],
    advancedSkill: 'pinkEscort', choiceSkill: 'lookAwayQ' },

  // 追加キャラ（オリジナル。技は skillsWave5.js）。ドット絵ができるまでは spriteFallback の絵で代用する
  { id: 'amaamaOtete', name: 'いじわる海賊メイド', attr: 'hand', maid: true, custom: true, spriteFallback: 'littleDevilMaid',
    normalSkill: 'pirateFingerTwirl', bindSkills: ['treasureGropeHold'], skills: ['quickPickpocket', 'holdHandsOffer', 'tenFingerTease'],
    advancedSkill: 'plunderHands', choiceSkill: 'holdHandsOffer' },
  { id: 'muniMuni', name: '甘やかし銀髪メイド', attr: 'bust', maid: true, custom: true, spriteFallback: 'silverFoxMaid',
    normalSkill: 'maidBustWelcome', bindSkills: ['muniServiceHold'], skills: ['restOffer', 'goodBoyPat', 'muniSandwich'],
    advancedSkill: 'blissfulService', choiceSkill: 'restOffer' },
  { id: 'cosplayer', name: 'わるい猫コスプレイヤー', attr: 'bust', sourceAttrs: ['hand', 'mouth', 'bust', 'foot'], custom: true, spriteFallback: 'sweetCatMaid',
    normalSkill: 'catPawPoke', bindSkills: ['softSnareHold'], skills: ['provokeTaunt', 'toeTeasePoke', 'ventRelief'],
    advancedSkill: 'wholeBodySnare', choiceSkill: 'provokeTaunt' },
  { id: 'chapatsuJD', name: 'ふわとろ女子大生', attr: 'bust', custom: true, spriteFallback: 'blueHairGal',
    normalSkill: 'fuwaTouch', bindSkills: ['techniqueHold'], skills: ['tryMeOffer', 'cleavagePress', 'techPafu'],
    advancedSkill: 'meltDownPafu', choiceSkill: 'tryMeOffer' },

  // 追加キャラ・第2弾（オリジナル。技は skillsWave6.js）
  { id: 'majo', name: 'とろけ舌のエルフ魔女', attr: 'mouth', sourceAttrs: ['mouth', 'bust'], custom: true,
    normalSkill: 'witchLick', bindSkills: ['tongueSpellHold'], skills: ['tasteTestOffer', 'okSignCharm', 'lickSpellBreath'],
    advancedSkill: 'grandTasteRitual', choiceSkill: 'tasteTestOffer' },
  { id: 'odoriko', name: 'ベールの踊り子', attr: 'hip', sourceAttrs: ['hip', 'foot'], custom: true,
    normalSkill: 'veilHipSway', bindSkills: ['danceHipHold'], skills: ['privateDanceOffer', 'barefootStep', 'bellyRollGrind'],
    advancedSkill: 'midnightRondo', choiceSkill: 'privateDanceOffer' },
  { id: 'teisatu', name: '取り締まり婦警', attr: 'bust', sourceAttrs: ['bust', 'foot'], custom: true,
    normalSkill: 'patdownPress', bindSkills: ['arrestHold'], skills: ['questioningOffer', 'thighCuffLock', 'bodyCheckPress'],
    advancedSkill: 'custodyPress', choiceSkill: 'questioningOffer' },
  { id: 'tia', name: 'ひとなつっこい金髪ギャル', attr: 'bust', custom: true,
    normalSkill: 'galHugTouch', bindSkills: ['clingyCuddleHold'], skills: ['selfieOffer', 'friendlyLeanIn', 'zeroDistancePafu'],
    advancedSkill: 'bestieMeltdown', choiceSkill: 'selfieOffer' },
  { id: 'yellowHip', name: 'もちもちおしりのお姉さん', attr: 'hip', custom: true,
    normalSkill: 'hipBumpDelivery', bindSkills: ['parcelHipHold'], skills: ['signHereOffer', 'wallHipPin', 'expressHipDrop'],
    advancedSkill: 'cashOnDeliveryHip', choiceSkill: 'signHereOffer' },

  // 追加キャラ・第3弾（技は skillsWave7.js）
  { id: 'silverBob', name: '銀髪の吸血鬼', attr: 'bust', sourceAttrs: ['bust', 'hand'], custom: true,
    normalSkill: 'nightPalmStroke', bindSkills: ['vampireCradleHold'], skills: ['bloodSampleOffer', 'crimsonBeckon', 'bloodPafuDrain'],
    advancedSkill: 'eternalNightFeast', choiceSkill: 'bloodSampleOffer' },
  { id: 'whipDemoness', name: '鞭と爪の魔族のお姉さん', attr: 'bust', sourceAttrs: ['bust', 'hand', 'mouth'], custom: true,
    normalSkill: 'clawTrace', bindSkills: ['whipBindHold'], skills: ['kneelOffer', 'edgeWhipCrack', 'clawBustPress'],
    advancedSkill: 'endlessEdgeLesson', choiceSkill: 'kneelOffer' },
  { id: 'fangTwintail', name: '八重歯ツインテ', attr: 'hand', sourceAttrs: ['hand', 'bust', 'foot'], custom: true,
    normalSkill: 'vSignPoke', bindSkills: ['twintailWrapHold'], skills: ['peaceSignOffer', 'thighhighStomp', 'fangGrinPress'],
    advancedSkill: 'punkRiotSqueeze', choiceSkill: 'peaceSignOffer' },
  { id: 'mercenary', name: 'ゴーグルの盗賊お姉さん', attr: 'bust', sourceAttrs: ['bust', 'foot'], custom: true,
    normalSkill: 'brushPastSquish', bindSkills: ['thighLockFrisk'], skills: ['stickUpOffer', 'sweepPickpocket', 'lootPafuPress'],
    advancedSkill: 'grandHeistHug', choiceSkill: 'stickUpOffer' },
  { id: 'backlessBeauty', name: '背中見せの黒髪お姉さん', attr: 'hip', custom: true,
    normalSkill: 'glanceBackSway', bindSkills: ['hipSeatHold'], skills: ['overShoulderOffer', 'chainSwayTease', 'backlessHipPress'],
    advancedSkill: 'goldenBackFinale', choiceSkill: 'overShoulderOffer' },
  { id: 'succubusNun', name: '堕ちたシスター淫魔', attr: 'bust', sourceAttrs: ['bust', 'foot', 'mouth'], custom: true,
    normalSkill: 'sinfulBlessKiss', bindSkills: ['habitPafuHold'], skills: ['confessionOffer', 'stockingPrayerStep', 'fallenBustPrayer'],
    advancedSkill: 'blackMassEmbrace', choiceSkill: 'confessionOffer' },
  { id: 'heartEyeDevil', name: 'ハート目のおっぱいサキュバス', attr: 'bust', sourceAttrs: ['bust', 'mouth'], custom: true,
    normalSkill: 'heavyBustBounce', bindSkills: ['cleavageCaptureHold'], skills: ['heartEyeOffer', 'tongueHeartKiss', 'megaBustCrush'],
    advancedSkill: 'infiniteCleavage', choiceSkill: 'heartEyeOffer' },
  { id: 'nurse', name: '片目隠れの看護師', attr: 'bust', sourceAttrs: ['bust', 'hand'], custom: true,
    normalSkill: 'pulseCheckTouch', bindSkills: ['examBedHold'], skills: ['checkupOffer', 'healingHands', 'bustSampleDrain'],
    advancedSkill: 'intensiveCarePafu', choiceSkill: 'checkupOffer' },
  { id: 'latexGal', name: 'エナメルの銀髪ギャル', attr: 'hip', custom: true,
    normalSkill: 'enamelHipTap', bindSkills: ['garterHipHold'], skills: ['lookBackOffer', 'shinyBendOver', 'enamelHipCrush'],
    advancedSkill: 'patentLeatherCage', choiceSkill: 'lookBackOffer' },
  { id: 'bedroomDevil', name: '見習いサキュバス', attr: 'bust', sourceAttrs: ['bust', 'hand'], custom: true,
    normalSkill: 'shakyHandTouch', bindSkills: ['practiceHugHold'], skills: ['practiceOffer', 'braveBlowKiss', 'learnedPafu'],
    advancedSkill: 'graduationDrain', choiceSkill: 'practiceOffer' },
  { id: 'roseMaid', name: '薔薇のゴスロリメイド', attr: 'bust', sourceAttrs: ['bust', 'mouth'], custom: true, maid: true,
    normalSkill: 'roseLipTouch', bindSkills: ['pearlBustHold'], skills: ['teaTimeOffer', 'thornWhisper', 'roseBustService'],
    advancedSkill: 'eternalRoseGarden', choiceSkill: 'teaTimeOffer' },

  // 強敵・第5弾（tuika3。技は skillsWave9.js）。拘束の代わりに、結界・分身・範囲・場・罠などの仕掛けを使う
  W9('lilacNeko', 'ゆるふわ紫ねこさん', 'bust'),
  W9('cautionHood', '危険信号フードさん', 'bust'),
  W9('wetSilverLady', '濡れ髪のお姉さま', 'bust'),
  W9('jitoTwintail', 'ジト目ツインテさん', 'foot', { sourceAttrs: ['foot', 'bust'], sister: 'mikuGirl' }),
  W9('tongueBunny', '舌出しバニーさん', 'bust', { sourceAttrs: ['bust', 'mouth'] }),
  W9('hornedEmpress', '角の女帝さま', 'foot'),
  W9('fangPuppy', '八重歯わんこ', 'mouth'),
  W9('heartHandBunny', 'ハート手バニーさん', 'bust'),
  W9('crimsonDemonMaid', '舌なめずりの悪魔メイド', 'mouth', { maid: true }),
  W9('ribbonMaid', '赤リボンのメイドさん', 'bust', { maid: true }),
  W9('crimsonTwintail', '紅眼の淫魔令嬢', 'mouth', { sourceAttrs: ['mouth', 'bust'] }),
  W9('furWolf', 'もふもふ狼娘', 'hand'),
  W9('beretDevil', 'ベレー帽の小悪魔', 'mouth'),
  W9('momoImp', 'むちむち桃色インプ', 'bust'),
  W9('smirkSuccubus', 'ニヤけ顔の淫魔', 'bust'),
  W9('shushCat', 'しーっの猫お姉さん', 'hand', { sourceAttrs: ['hand', 'mouth'] }),
  W9('whisperTwins', 'ぽしょぽしょ悪魔の双子', 'mouth', { sourceAttrs: ['mouth', 'bust'], twin: { names: ['ささめ', 'ひそか'] } }),

  // 強敵・第6弾（tuika4。技は skillsWave10.js）。1〜6 は双子（二人一組）。お尻の子はずっしり重く、しつこい
  W10('shackleAne', '鎖の双子・くさり', ['foot', 'bust']),
  W10('leashImo', '鎖の双子・りーど', ['foot', 'mouth']),
  W10('peachHorn', '写し身の双子・もも', ['bust', 'mouth']),
  W10('violetHorn', '写し身の双子・すみれ', ['bust', 'hand']),
  W10('tasteAo', '味見の双子・あお', ['mouth', 'hand']),
  W10('tasteKii', '味見の双子・きい', ['mouth', 'bust']),
  W10('streamerGal', '配信者ギャル', ['foot', 'bust']),
  W10('kunoichi', '桃色くノ一', ['bust', 'mouth', 'foot']),
  W10('casinoBunny', 'ディーラーバニー', ['hip']),
  W10('whimCat', '気まぐれ猫', ['bust', 'mouth', 'foot']),
  W10('secretaryBunny', '秘書バニー', ['bust', 'hand']),
  W10('maskDJ', 'マスクのDJ', ['bust', 'hand']),
  W10('bunChina', 'お団子チャイナ', ['mouth', 'foot', 'bust', 'hand']),
  W10('foxMiko', '狐の巫女さま', ['hip', 'hand']),
  W10('clingyDevil', '密着小悪魔', ['bust', 'mouth']),
  W10('poleBunny', 'ポールダンサー兎', ['hip', 'foot']),
  W10('sheerFairy', '透け衣の妖精姫', ['hip', 'hand']),
  W10('fallenTutor', '堕天使の女教師', ['hip', 'foot']),
  W10('maskedNun', 'マスクの修道女', ['hip']),
  W10('barBunny', 'バーカウンターのバニー', ['hip']),
  W10('nappingMaid', '添い寝メイド', ['hip', 'mouth'], { maid: true }),
  W10('headMaid', '悪魔メイド長', ['hip'], { maid: true }),

  // 堕ちた冒険者（data/adventurers.js）：女の子の冒険者が吸い尽くされると、敵として現れる。ふだんは出てこない（npcOnly）
  // 技は skillsWave8.js。特別な能力（fallenAbility）は balance.js の fallenAbility / battle/combatAdventurer.js
  { id: 'angelSister', name: '堕ちた見習いシスター', attr: 'bust', sourceAttrs: ['bust', 'hand'], custom: true, npcOnly: true, fallenAbility: 'blessing',
    normalSkill: 'prayerHandTouch', bindSkills: ['halfWingHold'], skills: ['prayTogetherOffer', 'fallenHymn', 'halfWingPafu'],
    advancedSkill: 'fallenSaintEmbrace', choiceSkill: 'prayTogetherOffer' },
  { id: 'indigoIdol', name: '堕ちた駆け出しアイドル', attr: 'foot', sourceAttrs: ['foot', 'bust'], custom: true, npcOnly: true, fallenAbility: 'fanService',
    normalSkill: 'stageStepKick', bindSkills: ['encoreThighHold'], skills: ['frontRowOffer', 'skirtWink', 'thighSandwichLive'],
    advancedSkill: 'finaleThighPress', choiceSkill: 'frontRowOffer' },
  { id: 'pinkCat', name: '堕ちた猫耳の冒険者', attr: 'bust', sourceAttrs: ['bust', 'mouth'], custom: true, npcOnly: true, fallenAbility: 'hunter',
    normalSkill: 'nekoPawPunch', bindSkills: ['fluffyBustHold'], skills: ['peaceNyanOffer', 'pounceLick', 'nekoBustSmother'],
    advancedSkill: 'hungryCatFeast', choiceSkill: 'peaceNyanOffer' }
];
// 技の刷新：必殺技は 1 体 2 つ（data/skillRevamp.js）
for (const e of ENEMIES) if (REVAMP_ROSTER[e.id]) e.skills = [...REVAMP_ROSTER[e.id]];
for (const e of ENEMIES) if (SIG_ROSTER[e.id]) e.skills = [...SIG_ROSTER[e.id]];   // 看板の攻め（skillsSignature.js）
// 既存の銀狐メイドさんも、メイド連携に加わる
for (const e of ENEMIES) if (e.id === 'silverFoxMaid') e.maid = true;

export const ENEMIES_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));
