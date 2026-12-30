// File: src/data/spriteBody.js
// ドット絵の体の大きさ（2026-12-08）。数値は仮。
//   HEIGHT_K：子ごとの身長の倍率。ChatGPT には全員同じ身長で描いてもらい、差はゲームの表示で付ける（足元はそのまま、上へ伸び縮み）。
//             等身は崩れない（頭も一緒に大きく・小さくなる）。書いていない子は 1
//   ORNAMENT_TOP：頭の上の飾り（浮いた輪など）の高さ。組み込み（tools/build-sprite.mjs）は、ふつうは緑の髪のてっぺんを
//             頭のてっぺんとみなすが、髪を緑で描かない子（行商ちゃんなど）は、ここに「飾りの高さ ÷ 絵全体の高さ」を書く

export const HEIGHT_K = {
  // 背の高い大人のお姉さん・女王さま・年上の子
  queenSucc: 1.06, oldFox: 1.06, headMaid: 1.05, milkMama: 1.05, secretarySucc: 1.05, violetHorn: 1.05, clawFiend: 1.06,
  hipOnee: 1.04, bustOnee: 1.04, pamperOnee: 1.04, sweetOnee: 1.04, lickOnee: 1.04, rainOnee: 1.04, crowdOnee: 1.04, hoseOnee: 1.05,
  seniorWitch: 1.04, witchSuccubus: 1.04, veilDancer: 1.05, fallenDancer: 1.05, maskedNun: 1.03, peonyFox: 1.04, tamer: 1.03,
  pirate: 1.04, whiteSucc: 1.03, latexDoll: 1.03, casinoBunny: 1.04, bigHipBunny: 1.03, glassSaint: 1.03, pinkSaint: 1.02,
  bustSuccubus: 1.02, peachHorn: 1.02, dragonMiko: 1.02, skirtMaid: 1.01, wetMaid: 1.01, fallenSister: 1.01, hypnoSister: 1.01,
  // ふつう（1）：書かない
  // 小柄な子（小悪魔・猫・いたずら好き・年下っぽい性格）
  kissDevil: 0.95, pinkBreathImp: 0.94, soleImp: 0.95, copyImp: 0.95, collarImp: 0.95, traineeSuccubus: 0.96,
  nekoMaid: 0.96, brattyMaid: 0.95, hushCat: 0.96, twinAngel: 0.95, twinDevil: 0.95, smugAngel: 0.96, nigiIdol: 0.96,
  bellGirl: 0.95, gooGirl: 0.96, bully: 0.97, princess: 0.97, thiefChan: 0.98, fallingAngel: 0.97, dropoutMage: 0.97,
  clingBunny: 0.97, pleadBunny: 0.97, prefect: 0.98, crestGal: 0.98, peachGal: 0.98,
  // 花ひらく水の都（2026-12-30）
  roseWitch: 1.05, parasolSuccubus: 1.05, beddingOnee: 1.04, jewelSeer: 1.04, nailArtist: 1.03, ferryCaptain: 1.03, rougeVampire: 1.01,
  powderImp: 0.95, tapeCat: 0.96, shoeCat: 0.97, windupLady: 0.98, flowerWolf: 0.98
};
export const heightK = (id) => HEIGHT_K[id] ?? 1;

// 帽子・ヴェールで頭のてっぺんの髪が隠れる子：見えている緑の髪の上に、体の高さのこの割合だけ頭が続く（仮）
export const HEAD_COVER = {
  witchSuccubus: 0.08, shrinkWitch: 0.08, dropoutMage: 0.08, mage: 0.08, fallenMage: 0.08, cleavageWitch: 0.08,
  fallenSister: 0.06, hypnoSister: 0.06, glassSaint: 0.06, maskedNun: 0.06,
  bellGirl: 0.04, pirate: 0.04,
  roseWitch: 0.08, ferryCaptain: 0.04, nailArtist: 0.04, sweetsBunny: 0.03
};

export const ORNAMENT_TOP = {
  gyousyoumaid: 0.08   // 髪（ピンク）の上に出ている、白いヘッドドレス（2026-12-23：12-11 の絵で測った。前の絵は、浮いた輪で 0.06）
};
