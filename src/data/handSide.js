// File: src/data/handSide.js
// 立ち姿で使う手の、左右のかたより直し（2026-12-30。利用者「ほとんどのキャラが左側の手を使っているので、満遍なく」「双子は左右対称に」）
//   絵は、片手を使う 63 人のうち 60 人が、画面の左の手で描いてある。描き直さずに、MIRRORED の子だけ、正面と背中のコマを左右反転して見せる（ui/spriteSheet.js の drawFrame）
//   横・斜めのコマは、向きで反転するしくみがもとからあるので、触らない。シートの絵・work/ の元絵・依頼文は、描いたときの向きのまま
//   反転しない子：着物の子（えりの重なりが逆になる）・後ろ向きの見本の子（しゃがみバニーメイド）

/** 絵の中で、おもに片手だけを使っている子の、その手（left：画面の左）。両手を使う子・手を下ろした子は、書かない */
export const DRAWN_HAND = Object.fromEntries(Object.entries({
  left: `kissDevil peachGal plumpGal twinAngel twinDevil lickOnee collarImp
    bustOnee nigiIdol thighBunny hushCat
    backBunny clingBunny gooGirl kissBunny pleadBunny witchSuccubus crowdOnee pirate
    nekoMaid brattyMaid latexDoll oldFox peonyFox smugAngel wetMaid
    queenSucc crestGal squatBunny whiteSucc copyImp seniorWitch peachHorn violetHorn pinkSaint
    sealNymph fallenPaladin nurseImp pandaMaid
    hipSwayDancer brushSensei cleavageWitch kissmarkCheer lickClerk candyBunny fanserviceIdol stockingHonor thighSensei heartbeatLibrarian
    kneadKickSwimmer stringSensei flickRunner liftGal padlockMaid
    tongueFiend goldEmpress moonWolf
    shoeCat powderImp rougeVampire windupLady roseWitch flowerWolf parasolSuccubus
    mage maidAlly gyaruAlly`,
  right: `sexyBunny thighClampAdventurer gyousyoumaid
    sweetsBunny jewelSeer tapeCat nailArtist railingGal`
}).flatMap(([hand, ids]) => ids.split(/\s+/).map((id) => [id, hand])));

/** 左右反転して見せる子。ステージごとに、左と右が同じくらいになるように選んだ（tools/test-hand-side.mjs が見張る）。双子・寝室の姉妹は、片方だけ反転して、向かい合わせに */
export const MIRRORED = new Set([
  'twinDevil', 'plumpGal', 'lickOnee',                       // 桃色の地下迷宮
  'bustOnee', 'hushCat',                                     // 甘い香りの草原
  'clingBunny', 'gooGirl', 'pleadBunny', 'crowdOnee',        // 淫魔の繁華街
  'brattyMaid', 'oldFox', 'wetMaid',                         // 夢見の屋敷
  'violetHorn', 'crestGal', 'seniorWitch', 'copyImp',        // 淫魔城
  'fallenPaladin', 'nurseImp',                               // 東洋の町
  'cleavageWitch', 'lickClerk', 'fanserviceIdol', 'stringSensei', 'kneadKickSwimmer', 'flickRunner', 'padlockMaid',   // サキュバス学園
  'flowerWolf',                                              // 花ひらく水の都
  'goldEmpress',                                             // 召喚だけの子
  'maidAlly'                                                 // 仲間
]);

/** 画面で使う手（'left'｜'right'｜null） */
export const handOf = (id) => { const h = DRAWN_HAND[id] ?? null; return h && MIRRORED.has(id) ? (h === 'left' ? 'right' : 'left') : h; };

const TURNED = /_side$|_diag(_|$)|^flee$/;   // 横・斜めを向いたコマ
/** そのシート（<子の ID>.<髪型>）で、左右反転して見せるコマの番号。反転しない子は null */
export function mirrorFrames(sheetId, tags) {
  if (!MIRRORED.has(sheetId.split('.')[0])) return null;
  const out = new Set();
  for (const [tag, r] of Object.entries(tags)) if (!TURNED.test(tag)) for (let f = r.from; f <= r.to; f++) out.add(f);
  return out;
}
