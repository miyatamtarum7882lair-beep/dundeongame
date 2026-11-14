// File: src/data/enemySynergies.js
// 敵どうしの相乗効果。固有の組み合わせ技を持つ二人（data/comboSkills.js）が、近く（balance.js の synergy.range マス以内）にいると効く。
//   組み合わせ技（二人そろって主人公の隣で放つ大技）とは別に、そばにいるだけで、ずっと効いている。
//   数値は balance.js の synergy。処理は battle/combatSynergy.js
//
// 種類
//   power   昂ぶり      二人とも、技が強くなる
//   guard   かばいあい  二人とも、HP が増える
//   mend    癒やしあい  毎ターン、二人とも少し回復する
//   hunt    追い込み    離れていても、1 歩よけいに詰めてくる
//   soak    癖の上塗り  片方の技が当たると、もう片方の蓄積デバフも溜まる
//   gaze    目移り      二人とも見えていると、目移りして避けにくくなる
//   breath  二人の吐息  二人とも主人公のそば（2 マス以内）にいると、毎ターン MP を吸われる
//   avenge  仇討ち      片方が倒れると、もう片方が回復して、ずっと強くなる
//   taste   味比べ      技が当たるたびに、経験値が濃くなる
//   soft    柔らかさ自慢 拳でチャームポイントに触れてしまいやすい
//   revive  支えあい    片方が倒れても、もう片方がそばにいれば、2 ターン後に起こす（1 つの階で 1 度）
//   pincer  挟み撃ち    二人で主人公を左右（前後）から挟むと、技がとても強い
export const SYNERGY_KINDS = {
  power: { label: '昂ぶり', desc: '二人とも技が強くなる', color: '#ff4f9a' },
  guard: { label: 'かばいあい', desc: '二人とも HP が増える', color: '#9fe3ff' },
  mend: { label: '癒やしあい', desc: '毎ターン、二人とも回復する', color: '#9fffb8' },
  hunt: { label: '追い込み', desc: '離れても 1 歩よけいに詰めてくる', color: '#ffb36b' },
  soak: { label: '癖の上塗り', desc: '片方の技で、もう片方の蓄積デバフも溜まる', color: '#c070ff' },
  gaze: { label: '目移り', desc: '二人とも見えていると、避けにくい', color: '#ffb3d9' },
  breath: { label: '二人の吐息', desc: '二人ともそばにいると、毎ターン MP を吸われる', color: '#ff9fd0' },
  avenge: { label: '仇討ち', desc: '片方が倒れると、もう片方が回復して強くなる', color: '#ff3f6e' },
  taste: { label: '味比べ', desc: '技が当たるたびに、経験値が濃くなる', color: '#ffd36b' },
  soft: { label: '柔らかさ自慢', desc: '拳で触れてしまいやすい', color: '#ff8fc8' },
  revive: { label: '支えあい', desc: '片方が倒れても、そばにいれば起こす', color: '#e8c36a' },
  pincer: { label: '挟み撃ち', desc: '左右から挟むと、技がとても強い', color: '#ff6f8f' }
};

// 組み合わせ技の id → 相乗効果の種類
export const SYNERGY_OF = {
  // ---- 第1〜5弾の組み合わせ ----
  zaakoWhisper: ['breath'], peachLullaby: ['breath', 'taste'], fluffVelvet: ['pincer'], grandHeist: ['hunt'], idolDuet: ['gaze'],
  bunnyBegging: ['mend'], fallenBlessing: ['mend', 'guard'], megaBunnyPafu: ['pincer', 'soft'], galSandwich: ['pincer'], pamperHell: ['mend'],
  maidChiefService: ['hunt', 'power'], chinaHarvest: ['soak'], sakuraDance: ['gaze'], doubleTrap: ['hunt'], maidPair: ['guard'],
  monochromeKiss: ['pincer'], eternalCapture: ['hunt', 'avenge'], succubusSisters: ['taste'], ladyCommand: ['power'], fallenHips: ['pincer', 'soft'],
  royalGuard: ['guard'], forbiddenRite: ['soak'], brewTaste: ['taste'], techFret: ['soak'], arrestDelivery: ['hunt'],
  roseBloodDinner: ['taste'], fallenConfession: ['soak'], fangHeartSandwich: ['soft'], whipLesson: ['power'], thiefGang: ['hunt'],
  backToBack: ['pincer'], whiteAngelCare: ['mend', 'revive'], jitoMikuSisters: ['avenge', 'guard'], poshoSisters: ['breath'], heartKissBunnies: ['gaze'],
  ribbonDemonService: ['power'], secretCatNap: ['breath'], backAlleyTrap: ['pincer', 'hunt'], crimsonBath: ['taste'], throneAndWolf: ['power'],
  prankPuppy: ['hunt'], peachOcean: ['soft'],
  // ---- 第6弾 ----
  chainTwins: ['avenge'], mirrorTwins: ['pincer'], tasteTwins: ['taste'], collabStream: ['gaze'], silentNinja: ['hunt'],
  highRollerHips: ['soft'], catBustSteal: ['soft'], empressSecretary: ['power'], dropLive: ['breath'], chinaSisters: ['soak'],
  foxWedding: ['revive'], clingCleavage: ['soft', 'pincer'], doubleStage: ['gaze'], angelFairyCradle: ['mend'], practicalLesson: ['power'],
  twinConfession: ['soak'], lastCallBacks: ['soft'], dreamLullaby: ['breath'], headMaidCourse: ['guard', 'power'],
  // ---- 組み合わせ・第2弾 ----
  kittenStream: ['gaze'], ribbonFairyDream: ['breath'], beggingBet: ['soak'], glamourPole: ['gaze', 'soft'], galLive: ['power'],
  kissNinja: ['hunt'], ladyAndHeadMaid: ['guard', 'power'], lazyPamper: ['mend'], powerPoints: ['soak'], foxShrineService: ['revive'],
  velvetCounter: ['pincer'], petalDust: ['gaze'], prankWar: ['hunt'], ribbonTeaParty: ['guard'], sweetCling: ['soft'],
  yandereWalk: ['hunt', 'avenge'], maidSnack: ['taste'], hopBite: ['pincer'], doubleZako: ['power'], silentStage: ['breath'],
  crimsonTea: ['taste'], thiefCats: ['hunt'], heartIdols: ['gaze'], sinfulHips: ['soak'], pinkImpSea: ['soft'],
  curvyDetention: ['pincer'], royalAudience: ['power', 'guard'], baptism: ['soak'], guardSchedule: ['guard'], forcedTongue: ['taste'],
  pirateChains: ['hunt'], sunnyLap: ['mend'], fluffyPair: ['soft'], checkpoint: ['pincer'], tempGap: ['avenge'],
  mochiPillow: ['breath'], bloodTasting: ['taste'], zakoTraining: ['power'], thiefRoadblock: ['hunt'], napCheckup: ['mend'],
  roseHead: ['guard'], wolfPack: ['hunt', 'power'], fallenWings: ['revive'], liveAndDrop: ['gaze'], catBurglars: ['hunt'],
  whisperCling: ['breath', 'pincer']
};
