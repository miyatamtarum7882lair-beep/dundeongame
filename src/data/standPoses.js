// File: src/data/standPoses.js
// 立ち方（2026-12-26）：立っているときの足の置き方と、小さな動きを、性格で決める。全員を同じ立ち方にしない。
//   prim  きちんと（両脚をそろえる。脚と腰は止まったまま、上半身と頭がゆっくり傾く）
//   one   片脚に体重（腰が、体重を乗せた脚のほうへ寄って戻る）
//   open  足を開く（体重が、左右の脚へゆっくり移る）
//   toe   片足のつま先を立てる（落ち着きがない。小さく速く揺れる）
//   sleepy 眠そう（頭がゆっくり傾いて、はっと戻る）
//   knees ひざを寄せる（足先は離して、ひざは寄せる。もじもじと、小さく動く。2026-12-28）
//   still 動かない（人形・目かくしの子だけ。まばたきと髪のほかは、動かない。2026-12-28）
// 背の高さは変えない（上下に動かさない。docs/sprite-motion-plan.md）。足の置き方の絵（stand_side・stand_up）は tools/sprite-stand.mjs が、いまの絵から作る。
//   ここに無い子は、前のまま（まばたきと髪の揺れだけ）

/** 動き。画素は、シートの画素（身長 180 くらいの絵で）。head 頭が左右へ動く幅・hip 腰が動く幅・per 1 往復の秒 */
export const STAND_KINDS = {
  prim: { head: 3.5, hip: 0, per: 6 },
  one: { head: 0, hip: 3, per: 4.4 },
  open: { head: 1.5, hip: 3, per: 5 },
  toe: { head: 3, hip: 1.5, per: 2.8 },
  sleepy: { head: 6, hip: 0, per: 6.5, nod: true },
  knees: { head: 1.5, hip: 2, per: 3.4 },
  still: { head: 0, hip: 0, per: 6 }
};

/** 子ごとの立ち方。tempo：速さの倍率（大きいほど速い） */
export const STAND_OF = {
  // ステージ 1（2026-12-26、利用者が案を見て決めた）
  thiefChan: { kind: 'open', tempo: 1.1 },
  bustSuccubus: { kind: 'open', tempo: 0.85 },
  fallenDancer: { kind: 'toe', tempo: 0.8 },
  fallenSister: { kind: 'prim', tempo: 0.8 },
  jitoMaid: { kind: 'prim', tempo: 1 },
  kissDevil: { kind: 'toe', tempo: 1.1 },
  peachGal: { kind: 'one', tempo: 1.15 },
  pinkBreathImp: { kind: 'sleepy', tempo: 1 },
  plumpGal: { kind: 'one', tempo: 0.9 },
  sweetOnee: { kind: 'prim', tempo: 0.75 },
  // ここから下は、docs/stand-table.md の表（2026-12-28、利用者が「この案で」と決めた）。とてもゆっくり 0.7・ゆっくり 0.85・ふつう 1・速め 1.15
  // ステージ 1 に、あとから来た子
  twinAngel: { kind: 'knees', tempo: 0.85 },
  twinDevil: { kind: 'toe', tempo: 1 },
  lickOnee: { kind: 'one', tempo: 0.85 },
  dropoutMage: { kind: 'knees', tempo: 1.15 },
  collarImp: { kind: 'one', tempo: 1.15 },
  // ステージ 2：甘い香りの草原
  soleImp: { kind: 'toe', tempo: 1.15 },
  sexyBunny: { kind: 'prim', tempo: 1 },
  traineeSuccubus: { kind: 'knees', tempo: 1 },
  bustOnee: { kind: 'prim', tempo: 0.85 },
  hipOnee: { kind: 'one', tempo: 0.85 },
  hipThief: { kind: 'open', tempo: 1.15 },
  nigiIdol: { kind: 'toe', tempo: 1 },
  thighBunny: { kind: 'knees', tempo: 0.85 },
  princess: { kind: 'open', tempo: 0.85 },
  tamer: { kind: 'one', tempo: 1 },
  milkMama: { kind: 'prim', tempo: 0.7 },
  hushCat: { kind: 'toe', tempo: 1 },
  scentBunny: { kind: 'one', tempo: 0.85 },
  bellGirl: { kind: 'open', tempo: 1.15 },
  // ステージ 3：淫魔の繁華街
  witchSuccubus: { kind: 'one', tempo: 0.7 },
  kissBunny: { kind: 'toe', tempo: 1.15 },
  hypnoSister: { kind: 'prim', tempo: 0.85 },
  meltBunny: { kind: 'one', tempo: 0.85 },
  bigHipBunny: { kind: 'open', tempo: 1 },
  pleadBunny: { kind: 'knees', tempo: 1 },
  backBunny: { kind: 'toe', tempo: 1 },
  loveBunny: { kind: 'open', tempo: 1.15 },
  pamperOnee: { kind: 'prim', tempo: 0.85 },
  gooGirl: { kind: 'sleepy', tempo: 0.85 },
  clingBunny: { kind: 'knees', tempo: 1.15 },
  casinoBunny: { kind: 'one', tempo: 1 },
  crowdOnee: { kind: 'prim', tempo: 1 },
  rainOnee: { kind: 'knees', tempo: 0.85 },
  pirate: { kind: 'open', tempo: 0.85 },
  // ステージ 4：夢見の屋敷
  nekoMaid: { kind: 'toe', tempo: 1 },
  headMaid: { kind: 'prim', tempo: 0.7 },
  brattyMaid: { kind: 'one', tempo: 1 },
  wetMaid: { kind: 'knees', tempo: 0.85 },
  skirtMaid: { kind: 'prim', tempo: 0.85 },
  maskedNun: { kind: 'prim', tempo: 0.85 },
  glassSaint: { kind: 'sleepy', tempo: 0.85 },
  hoseOnee: { kind: 'toe', tempo: 0.85 },
  secretarySucc: { kind: 'one', tempo: 1 },
  latexDoll: { kind: 'still', tempo: 1 },
  smugAngel: { kind: 'open', tempo: 1.15 },
  veilDancer: { kind: 'toe', tempo: 0.85 },
  bustFox: { kind: 'open', tempo: 1 },
  peonyFox: { kind: 'one', tempo: 0.7 },
  oldFox: { kind: 'sleepy', tempo: 0.7 },
  // ステージ 5：淫魔城
  shrinkWitch: { kind: 'one', tempo: 1 },
  queenSucc: { kind: 'open', tempo: 0.85 },
  dragonMiko: { kind: 'knees', tempo: 0.85 },
  crestGal: { kind: 'one', tempo: 1.15 },
  fallingAngel: { kind: 'toe', tempo: 1 },
  squatBunny: { kind: 'prim', tempo: 1 },
  whiteSucc: { kind: 'prim', tempo: 0.85 },
  copyImp: { kind: 'toe', tempo: 1.15 },
  prefect: { kind: 'open', tempo: 1 },
  clawFiend: { kind: 'open', tempo: 0.7 },
  seniorWitch: { kind: 'prim', tempo: 1 },
  bully: { kind: 'toe', tempo: 1 },
  peachHorn: { kind: 'sleepy', tempo: 0.85 },
  violetHorn: { kind: 'one', tempo: 0.85 },
  pinkSaint: { kind: 'prim', tempo: 0.7 },
  // 東洋の町
  sealNymph: { kind: 'one', tempo: 0.85 },
  yuFox: { kind: 'prim', tempo: 0.7 },
  fallenPaladin: { kind: 'open', tempo: 1 },
  nurseImp: { kind: 'toe', tempo: 1.15 },
  pandaMaid: { kind: 'toe', tempo: 1 },
  goldBikini: { kind: 'one', tempo: 1.15 },
  // サキュバス学園
  hipSwayDancer: { kind: 'one', tempo: 0.85 },
  brushSensei: { kind: 'prim', tempo: 0.85 },
  cleavageWitch: { kind: 'one', tempo: 0.7 },
  kissmarkCheer: { kind: 'open', tempo: 1.15 },
  toeGymnast: { kind: 'toe', tempo: 0.85 },
  padlockMaid: { kind: 'knees', tempo: 0.85 },
  heartHandsMaid: { kind: 'knees', tempo: 1.15 },
  hipDropNurse: { kind: 'prim', tempo: 0.85 },
  lickClerk: { kind: 'toe', tempo: 1 },
  candyBunny: { kind: 'knees', tempo: 1 },
  stockingHonor: { kind: 'toe', tempo: 0.85 },
  flickRunner: { kind: 'open', tempo: 1.15 },
  fanserviceIdol: { kind: 'toe', tempo: 1.15 },
  pressChemist: { kind: 'prim', tempo: 0.7 },
  pafuMaid: { kind: 'prim', tempo: 1.15 },
  thighSensei: { kind: 'one', tempo: 0.85 },
  heartbeatLibrarian: { kind: 'knees', tempo: 0.85 },
  stringSensei: { kind: 'sleepy', tempo: 0.85 },
  bustPresident: { kind: 'open', tempo: 0.7 },
  kneadKickSwimmer: { kind: 'one', tempo: 1.15 },
  bosomMiko: { kind: 'open', tempo: 1 },
  thighClampAdventurer: { kind: 'open', tempo: 0.85 },
  liftGal: { kind: 'one', tempo: 1.15 },
  // 召喚される子
  tongueFiend: { kind: 'toe', tempo: 1 },
  hornNun: { kind: 'prim', tempo: 0.85 },
  goldEmpress: { kind: 'open', tempo: 0.7 },
  throneHips: { kind: 'still', tempo: 1 },
  roseBride: { kind: 'knees', tempo: 1 },
  moonWolf: { kind: 'one', tempo: 0.85 },
  tailMaw: { kind: 'knees', tempo: 0.85 },
  // 堕ちた仲間
  fallenPriest: { kind: 'one', tempo: 0.85 },
  fallenMage: { kind: 'one', tempo: 1 },
  fallenMonk: { kind: 'knees', tempo: 1 },
  // 花ひらく水の都（2026-12-30）
  sweetsBunny: { kind: 'toe', tempo: 1.05 }, shoeCat: { kind: 'sleepy', tempo: 1 }, beddingOnee: { kind: 'sleepy', tempo: 0.8 }, powderImp: { kind: 'open', tempo: 1.2 },
  jewelSeer: { kind: 'prim', tempo: 0.75 }, rougeVampire: { kind: 'knees', tempo: 0.9 }, tapeCat: { kind: 'toe', tempo: 1.25 }, windupLady: { kind: 'still', tempo: 1 },
  nailArtist: { kind: 'one', tempo: 0.9 }, ferryCaptain: { kind: 'prim', tempo: 1 }, roseWitch: { kind: 'one', tempo: 0.75 }, wrapBunny: { kind: 'knees', tempo: 1.15 },
  railingGal: { kind: 'one', tempo: 1.1 }, flowerWolf: { kind: 'open', tempo: 1.15 }, parasolSuccubus: { kind: 'one', tempo: 0.7 },
  // もと仲間の 4 人（2026-12-31）
  maidAlly: { kind: 'prim', tempo: 0.85 }, gyaruAlly: { kind: 'one', tempo: 1.15 }, chinaAlly: { kind: 'one', tempo: 0.8 }, loverAlly: { kind: 'toe', tempo: 1.05 }
};
