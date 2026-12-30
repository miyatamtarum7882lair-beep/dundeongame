// File: src/data/faceSize.js
// 頭と顔の大きさ・身長を、画素数でそろえる（2026-12-27。利用者の指定）。依頼文だけに使う。1 コマは横 216×縦 324。
//   いまの絵は、体の高さは全員同じなのに、顔の大きさが子によって 1.4 倍ちがった（両目の間が、184 画素の体で 16.5〜23.5 画素）。
//   ゲームは、子ごとの身長の倍率（data/spriteBody.js の HEIGHT_K。0.94〜1.06）を、絵ごと掛ける。頭も一緒に大きく・小さくなるので、
//   依頼文では、倍率で割った画素数を頼む。ゲームに出たときに、背の高さはちがっても、顔の大きさが全員同じになる。
import { SOURCE_FRAME, FEET_LINE_PCT, canvasSpec } from './characterDesigns.js';
import { heightK } from './spriteBody.js';

/** 倍率 1 の子の画素数。頭は身長の 4 分の 1（約 4 頭身。2026-12-30、利用者）。顔の幅と目も、同じ割合で小さくした。
 *  前は 64（28%・約 3.6 頭身）で、古い版の見本 3 人を測った数だった。画像生成は頼んだより頭を大きく描くので、3.6 と頼むと 3.3 頭身になる */
export const FACE_BASE = { head: 57, width: 43, hair: 61, eyeGap: 22, eyeW: 15, eyeH: 13 };
const TURNED = 0.93;   // 背中を向けて、顔だけふり返るコマの頭：奥にあるので、ここまで小さく見えてよい（2026-12-27。利用者の指摘）。前は 0.9（4.4 頭身まで）。香りのバニー（4.8 頭身）は頭が小さすぎると言われたので、4.3 頭身までに（2026-12-30）
const IRIS_MIN = 8, EYE_LINE = 0.7, SLACK = 2;   // 細めた目の虹彩の、いちばん低い高さ・黒目の高さ（頭のてっぺんから、頭の高さの割合）・ずれてよい画素数

/** 顔の形：[名前, 描き方, 頭の高さの差, 顔の幅の差]。形が変わっても、広さは同じ */
export const FACE_SHAPES = {
  oval: ['卵形', 'ほおからあごへ、なだらかに細くなる', 0, 0],
  round: ['丸顔', 'ほおがふっくらして、あごは短く丸い', -2, 2],
  long: ['面長', 'ほおはすっきりして、あごまでが少し長い。あごの先は丸い', 2, -2],
  heart: ['あごの小さい顔', '額とほおは広めで、あごだけ小さく細い。先はとがらせない', 0, 0]
};
const SHAPE_IDS = {
  round: 'thiefChan peachGal plumpGal pinkBreathImp nekoMaid nigiIdol thighBunny twinAngel gooGirl bigHipBunny pleadBunny brattyMaid smugAngel skirtMaid bellGirl copyImp squatBunny bully pinkSaint roseBride sealNymph nurseImp pandaMaid heartHandsMaid candyBunny lickClerk pafuMaid padlockMaid priest fallenPriest loverAlly sweetsBunny powderImp tapeCat wrapBunny flowerWolf',
  long: 'fallenDancer sweetOnee hipOnee bustOnee casinoBunny pamperOnee witchSuccubus headMaid hoseOnee oldFox secretarySucc veilDancer queenSucc lickOnee crowdOnee rainOnee clawFiend seniorWitch violetHorn goldEmpress hornNun moonWolf fallenPaladin brushSensei hipSwayDancer bustPresident pressChemist thighSensei stringSensei chinaAlly beddingOnee jewelSeer roseWitch parasolSuccubus',
  heart: 'bustSuccubus kissDevil hipThief soleImp princess sexyBunny backBunny shrinkWitch twinDevil bustFox latexDoll peonyFox hushCat crestGal scentBunny collarImp pirate tongueFiend tailMaw yuFox goldBikini cleavageWitch kissmarkCheer fanserviceIdol flickRunner bosomMiko liftGal mage fallenMage gyaruAlly rougeVampire windupLady railingGal'
};
const SHAPE = Object.fromEntries(Object.entries(SHAPE_IDS).flatMap(([k, s]) => s.split(' ').map((id) => [id, k])));
export const faceShape = (id) => SHAPE[id] ?? 'oval';

/** その子の画素数（1 コマ 216×324 の中で） */
export function faceSize(id) {
  const k = heightK(id), shape = faceShape(id), [, , dh, dw] = FACE_SHAPES[shape], px = (v) => Math.round(v / k), B = FACE_BASE;
  const body = Math.round(SOURCE_FRAME.h * canvasSpec(1).heightPct / 100), feet = Math.round(SOURCE_FRAME.h * (1 - FEET_LINE_PCT / 100)), top = feet - body, head = px(B.head + dh);
  return { shape, body, feet, top, head, turned: Math.round(head * TURNED), chin: top + head, width: px(B.width + dw), hair: px(B.hair), eyeLine: Math.round(head * EYE_LINE), eyeGap: px(B.eyeGap), eyeW: px(B.eyeW), eyeH: px(B.eyeH), heads: (body / head).toFixed(1) };
}

/** 依頼文の【大きさ】。man：男の人（目の大きさと顔の形は書かない） */
export function sizeLines(id, { man = false } = {}) {
  const s = faceSize(id), [name, how] = FACE_SHAPES[s.shape];
  return ['【大きさ】（1コマ 横216×縦324 の中の画素数。頭と顔の大きさを、全員そろえるための数字。見本の絵とちがうときは、この数字に合わせる）',
    `- 身長（足の裏から、頭のてっぺんの髪の上まで）: ${s.body}。足の裏は、上から${s.feet}行目。`,
    `- 頭の高さ（頭のてっぺんの髪の上から、あごの先まで）: ${s.head}（約${s.heads}頭身）。まっすぐ立つコマでは、頭のてっぺんが上から${s.top}行目、あごの先が上から${s.chin}行目。`,
    `- 顔の幅（ほおの、いちばん広い所。髪に隠れた所も含める）: ${s.width}。こめかみの高さの、髪を含めた頭の幅: ${s.hair}まで（結んだ房・おだんごは含めない）。`,
    ...(man ? [] : [
      `- 目（正面のコマ）: 黒目の中心は、頭のてっぺんから${s.eyeLine}下。左右の黒目の中心の間は${s.eyeGap}。片目は、まつげも入れて横${s.eyeW}×縦${s.eyeH}。細めた目・半目でも、虹彩の高さを${IRIS_MIN}より低くしない（目をつむるコマは除く）。`,
      `- 顔の形: ${name}（${how}）。顔の形は子ごとに少しちがってよいが、顔の広さは、全員同じにする。`
    ]),
    '- 耳・角・羽・帽子・ヴェール・カチューシャ・おだんご・頭の上の輪は、頭の高さにも身長にも入れない。帽子やヴェールで頭のてっぺんが隠れる子は、隠れた頭があるつもりで測る。',
    `- 横・斜め・後ろを向くコマ、しゃがむ・座る・倒れるコマでも、頭の大きさは同じ${man ? '' : '（下の、ふり返るコマのほか）'}。`,
    ...(man ? [] : [`- 背中を向けて、顔だけこちらへふり返るコマは、顔が少し小さく見えてよい：頭の高さは${s.turned}〜${s.head}。顔の幅と両目の間は、顔の向きに合わせて、上の数字よりせまくする（正面の数字まで広げない）。`]),
    `- 描いたあとで、頭のてっぺん・あごの先・足の裏の行を測る。${SLACK}画素より大きくずれていたら${man ? '' : '（ふり返るコマは、その範囲から外れていたら）'}、大きさを直して、数字に合わせてから出力する。寸法の線・数字は、絵に描かない。`];
}
