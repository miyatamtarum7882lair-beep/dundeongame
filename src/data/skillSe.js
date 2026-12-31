// File: src/data/skillSe.js
// 技ごとの効果音（2026-11-20）。同じ音ばかりにならないよう、子と技ごとに違う音を当てる（音の中身は data/seTable.js）
//   予告の音（windupSe: 'warning'）は合図なので、そのまま。ここで変えるのは、技が当たったときの音（se）
export const SKILL_SE = {
  // シーフちゃん
  thiefPick: 'thiefSwipe', thiefBackHold: 'bindSuck', thiefKiss: 'heartSteal', thiefPeek: 'peekWink', thiefShadow: 'backAttack',
  thiefSig: 'pouchRummage', thiefUltHold: 'demonSteal', thiefUltHeart: 'heartBeam',
  // キス小悪魔
  kissPeck: 'kissAir', kissHug: 'vacuumKiss', kissTriple: 'homingHeart', kissHoming: 'hunterKiss', kissVacuum: 'kissDrain',
  kissRain: 'sparkleFall', kissAsk: 'kittenBlowKiss', kissPrison: 'markLock', kissSoul: 'levelDrainKiss', kissStorm: 'heartBurst',
  // ももちゃん
  peachRub: 'hipStroke', peachCushion: 'pafuBounce', peachSwing: 'hipBounce', peachMist: 'peachBreath', peachBeg: 'shyPlea',
  peachHurricane: 'supremePeachBreath', peachDive: 'foxHipAttack', peachTempest: 'peachBreathHold', peachTogether: 'temptSuck',
  // メイドさん
  maidStepOn: 'heelStep', maidKnee: 'wallPress', maidReport: 'maidBell', maidZone: 'ladyCurtsy', maidTrip: 'ladyStepSe',
  maidSig: 'sigTick', maidDeclare: 'sigDeclare', maidUltLeg: 'teacupClink', maidUltKnee: 'maidChorus', maidUltReport: 'royalBell',
  // 甘やかしお姉さん
  sweetPat: 'pamperPat', sweetHold: 'featherHug', sweetBeckon: 'pamperHum', sweetHeart: 'heartPop', sweetDrain: 'handDrain',
  sweetRest: 'harpLullaby', sweetSig: 'lullaby', sweetSpot: 'dreamFloat', sweetUltPat: 'angelGaze', sweetUltHug: 'featherConfess', sweetUltLull: 'glyphHum',
  // 堕ちたシスター
  sisterStep: 'footPress', sisterLegs: 'legWrap', sisterDecree: 'repentToll', sisterKneel: 'collectStomp', sisterJudge: 'zeroDrop',
  sisterPray: 'holyChime', sisterSig: 'countBell', sisterSlit: 'coldTick', sisterUltSaint: 'chinaGong', sisterUltDoom: 'ultimateBoom',
  // 堕ちた踊り子
  dancerHip: 'foxBackRub', dancerSeat: 'bindHeavy', dancerTurn: 'idolSparkle', dancerBell: 'coinTribute', dancerShow: 'foxPushStrain',
  dancerAsk: 'temptPrelude', dancerSig: 'sakuraWind', dancerBack: 'tailFeint', dancerUltNight: 'petalStorm', dancerUltFinale: 'descendSweep',
  // 桃色吐息小悪魔
  impPuff: 'closeBreath', impKiss: 'kissSample', impRain: 'breath', impRing: 'catBreath', impOcean: 'suctionSwell',
  impAsk: 'whisperPosho', impSig: 'bubblePop', impUltStorm: 'dreamFloat', impUltWorld: 'megaDrain',
  // おっぱいサキュバス
  succPafu: 'bustRub', succSqueeze: 'pafuDrain', succShow: 'insultGiggle', succPull: 'heartStampSe', succWakarase: 'demonAbsorb',
  succAsk: 'kittenDare', succSig: 'muchiPress', succUltFlood: 'impactBoom', succUltQueen: 'succubusSuck',
  // むちむちギャル
  plumpHug: 'squeezeHug', plumpHold: 'bindBuzz', plumpThigh: 'thighSquish', plumpCome: 'kittenTease', plumpWatch: 'gazeLock',
  plumpAsk: 'mikuPlease', plumpSig: 'dokkan', plumpUltWrap: 'rocketImpact', plumpUltSeat: 'uniteStrike',
  // サキュバス学園（2026-12-31）：カウベルの数学教師・お祓いの狐巫女・軽音部アイドル・購買部の、技の名前どおりの音
  ssLips: 'cowbell', ssWhisper: 'whisperPosho', bmkSuzu: 'omamoriBell', fiLight: 'idolSparkle', lcBag: 'squeezeHug'
};
