// File: tools/walk8-docs.mjs
// 斜めの歩き（8 方向。2026-12-26）の依頼書：docs/girls/prompts/walk8/ に、依頼文と見本の絵を書き出す。
//   node tools/walk8-docs.mjs [ID]   … 作り直す（ID を書かなければ、斜めの歩きがある全員と README）
//   向きと足の出し方の見本は 2 通り：主人公は人形、ほかの子は、できあがった主人公の斜めの絵（人形の比率は主人公に合わせてあり、女の子には使わない。2026-12-26）
//   見本の人形（tools/pose-doll.mjs）は、頼む絵と同じ縦横比・同じ並びで置いてある（大きさは 2 倍）。「人形を、この人に置きかえる」と頼むと、向き・足の前後・足もとの高さがそろう
//   2026-12-27：絵を描き直す子（sprite-prompts.mjs の needsRedraw）は、描き直した立ち絵（1-base.png）が見本。いまの絵（3-self.png）は、服の横と後ろ・歩きの手の形だけに使う
//   右を向いた 2 枚（斜め前・斜め後ろ）だけを頼む。左向きは、ゲームが左右を反転して使う（src/ui/spriteActor.js）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { canvasSpec, FEET_LINE_PCT } from '../src/data/characterDesigns.js';
import { MOTIONS_BY_ID, motionsFor } from '../src/data/motions.js';
import * as S from '../src/data/spriteStyle.js';
import { drawDoll, TALL } from './pose-doll.mjs';
import { cutFrame, readSheet } from './sprite-eyes.mjs';
import { allCharacterIds, sheetsOf } from './sprite-missing.mjs';
import { sizeLines } from '../src/data/faceSize.js';
import { legLines } from '../src/data/legSize.js';
import { lashLines } from '../src/data/portraitLooks.js';
import { OUTFIT2, style2What } from '../src/data/secondOutfits.js';
import { GROUP_TITLE, HEIGHT_RULE, backIdle, hairLines, needsRedraw, noArt, redrawBuild, redrawDir, spriteEntry, spriteStyle2Prompt } from './sprite-prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REL = 'docs/girls/prompts/walk8';
const GUIDE_K = 2, CANVAS = { w: canvasSpec(3).w * GUIDE_K, h: canvasSpec(3).h * GUIDE_K };   // 見本の人形は、頼む絵の 2 倍の大きさ（見やすいように）
const FRAMES = ['stand', 'right', 'left'];
const FIRST = 'thiefChan';   // はじめに 1 人だけ試す子：足が帽子・マントで隠れず、向きと足の出し方を確かめやすい
const SMALL_W = 64;          // この幅のシートは、前の小さい絵（1 コマ 64×96）。いまの大きさ（216×324）の斜めの絵とは、いっしょに組めない
const GUIDE_ID = 'hero.a';   // 向きと足の出し方の見本にする絵（組み込んだシート）
export const DIAG = {
  walk_diag_down: {
    yaw: 45, title: '斜め前（画面の右下を向く）',
    dir: '斜め前。体・顔・つま先を、画面の右下へ向ける（正面と、右向きの真横の、ちょうど中間。45 度）。顔は見えて、両目とも見える（奥の目は、少し細くなる）',
    see: 'この人の右手・右足は、画面の左側・手前に見える。左手・左足は、画面の右側・奥に見える'
  },
  walk_diag_up: {
    yaw: 135, title: '斜め後ろ（画面の右上を向く）',
    dir: '斜め後ろ。体・顔・つま先を、画面の右上（奥）へ向ける（背面と、右向きの真横の、ちょうど中間。45 度）。後頭部と背中が見えて、顔はほとんど見えない（右の頬と耳だけが少し見える。目・鼻・口は描かない）',
    see: 'この人の右手・右足は、画面の右側・手前に見える。左手・左足は、画面の左側・奥に見える'
  }
};

/** 向きと足の出し方の見本が、人形か（主人公だけ） */
const usesDoll = (id) => id === 'hero';
/** 斜めの歩きを頼む子 */
export const diagIds = () => allCharacterIds().filter((id) => motionsFor(id).some(S.isDiagMotion));
/** その子の髪型 [{ sheet: シートの名前, dir: 元の絵の置き場所（work/ の中）, key: 髪型の ID }]（髪型の無い子は 1 つ。key は空）。まだ絵が無い子（noArt）は、借りている絵ではなく、これから作る自分の絵 */
export const stylesOf = (id) => (noArt(id) ? ['a', 'b'].map((k) => ({ sheet: `${id}.${k}`, dir: `${id}/${k}` })) : sheetsOf(id)).map((s) => ({ ...s, key: s.sheet.includes('.') ? s.sheet.split('.')[1] : '' }));
const metaOf = (sheet) => { const f = path.join(ROOT, 'public', 'assets', 'sprites', `${sheet}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
/** いまの絵が、前の小さい絵（1 コマ 64×96）か。そのままでは、斜めの絵を組み込めない */
export const isSmallArt = (id) => stylesOf(id).some((s) => metaOf(s.sheet)?.frameW <= SMALL_W);
/** 見本の絵の作り：full … 待機の立ち姿も入れる（主人公・仲間）／walk … 待機は入れない（敵の子の待機は、後ろ向き・しゃがむなどの決めポーズがあるので、歩きの絵から取る） */
const selfMode = (id) => (usesDoll(id) || spriteEntry(id)?.kind === 'companion' ? 'full' : 'walk');
const SELF_NOTE = { full: '左から、立ち姿（正面・横・背面）、歩き（正面・横・横・背面）', walk: '左から、歩き（正面）、立ち姿（横・背面）、歩き（横）' };

/** 依頼文。体の見た目は文で書かず、添付の 1-self.png に合わせてもらう（拘束の依頼文と同じ考え方） */
export function diagPrompt(id, mid) {
  const m = MOTIONS_BY_ID[mid], D = DIAG[mid], spec = canvasSpec(m.draw), kind = spriteEntry(id)?.kind, man = kind === 'man';
  if (!usesDoll(id)) return needsRedraw(id) ? redrawWalkPrompt(id, D, spec) : poseCopyPrompt(D, spec, kind, spriteEntry(id)?.d ?? {}, mid);
  return S.noBlush(['【共通の指示】',
    '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    '- オリジナルキャラクター。既存の作品のキャラクターに似せない。',
    '- 添付の 2-guide.png は、ポーズの見本の人形。人形が 3 体、横に並んでいる。この 3 体を、同じ場所・同じ大きさ・同じ向き・同じポーズのまま、1-self.png のキャラクターに置きかえた絵を描く。',
    '- キャラクターは、1-self.png とまったく同じ人物（顔・髪型・服・配色・頭身・体つき・ドットの粗さを変えない）。',
    man ? '- 成人の男性として描く。' : '- 大人の女性（成人）として描く。子どもに見せない。',
    '- 人形の色・つるつるした形・目の形は、まねしない。向き・手足の場所・大きさだけを使う。',
    '', '【背景】', ...S.STYLE_BACKGROUND,
    '', '【絵柄】', ...S.STYLE_PIXEL.filter((x) => !x.startsWith('- 目は')), '- 目の描き方・表情は、1-self.png のとおり。',
    '- 顔・首・胴・脚を縦に引きのばさない（1-self.png の立ち姿と同じ比率・同じ大きさ）。',
    '', '【レイアウト】', ...spec.lines, `- 2-guide.png は、この${GUIDE_K}倍の大きさで、縦横の比は同じ。`,
    `- 同じキャラ1体を、3回、横一列に等間隔で並べる（左から順。2-guide.png の人形と同じ場所）。身長は画像の高さの${spec.heightPct}%。`,
    `- 足元は全コマ、画像の下端から${FEET_LINE_PCT}%の高さの同じ水平線上にそろえる。`,
    '- 頭のてっぺんの高さも、3コマでほぼ同じ（歩きのコマは、ドット 1〜3 個ぶん低くてよい）。キャラは画像の端に触れない。',
    '', '【ポーズ】', `- 向き: ${D.dir}。3コマとも、同じ向き。`,
    `- 左右: ${D.see}。人形は、右の腕と脚がだいだい色、左の腕と脚が青。`,
    '  1コマ目: 立ち姿。両足をそろえ、両腕は体の横に自然に下ろす。',
    '  2コマ目: 歩き。右足（だいだい）を前へ出し、左足（青）は後ろで、かかとを上げる。左腕を前へ、右腕を後ろへ振る。',
    '  3コマ目: 歩き。左足（青）を前へ出し、右足（だいだい）は後ろで、かかとを上げる。右腕を前へ、左腕を後ろへ振る。',
    '- 2コマ目と3コマ目は、前に出す足が、必ず反対になる。同じ絵を 2 回描かない。',
    '- ふつうの速さの、落ち着いた歩き。走る・跳ねる・大きく前へかがむ形にしない。手には何も持たない。',
    S.EFFECT_NOTE].join('\n'));
}

export const EARS_NOTE = '  ・耳・しっぽが髪と同じ色の子（見本の絵で、緑に塗ってある子）は、そこも、髪と同じ緑で塗る。';
export const tipNote = (png, d = {}) => d.hairTip ? `  ★${d.hairTip}（${png} の毛先の色は、まねしない）。` : `  （${png} で、毛先などが緑でない子は、その所だけ、${png} の色のとおり）`;
/** 歩きの【ポーズ】。old：横の歩きがのっている見本の名前・legs：脚の太さの行 */
const walkPose = (D, old, legs = []) => ['', '【ポーズ】', `- 向き: ${D.dir}。3コマとも、同じ向き。`,
  `- 左右: ${D.see}。`,
  '  1コマ目: 立ち姿。両足をそろえ、両腕は体の横に自然に下ろす。',
  '  2コマ目: 歩き。右足を前へ出し、左足は後ろで、かかとを上げる。左腕を前へ、右腕を後ろへ軽く振る。',
  '  3コマ目: 歩き。左足を前へ出し、右足は後ろで、かかとを上げる。右腕を前へ、左腕を後ろへ軽く振る。',
  '- 2コマ目と3コマ目は、前に出す足が、必ず反対になる。同じ絵を 2 回描かない。',
  `- 腕と手: ${old} の右向きの歩きで、手を組んでいる・腕を上げている・物（杖・本・傘・飲み物など）を持っている子は、3コマとも、その形のまま（腕は振らない。物は同じ手で持ったまま、増やさない・落とさない）。何も持たずに腕を振っている子だけ、上のとおりに振る。`,
  `- 耳・角・羽・しっぽ・帽子・頭の上の輪がある子は、${old} と同じ数・同じ形・同じ大きさで、3コマとも描く。向きに合わせて、見える側を描く。`,
  '- ふつうの速さの、落ち着いた歩き。体の線を見せつけるポーズ・腰をひねる・前へかがむ・走る形にしない。',
  '- 髪・帽子・マント・スカートの形と長さは、3コマで変えない（すそと毛先が、歩きに合わせて少し後ろへ流れるのはよい）。',
  ...legs, S.EFFECT_NOTE];
/** まだ絵が無い子（noArt）の、斜めの歩きの 3 枚目：前の絵のかわりに、できあがった横の歩き */
const NEW_SIDE = '- 3-walk.png は、同じ人物の、できあがった右向きの歩きの絵（左から、立ち姿・右足が前・左足が前）。服と小物の横の形・手の形を、これに合わせる。';
/** 前の絵（描き直す子の、いまのドット絵）の使い方。立ち姿の依頼文（tools/idle-pose-docs.mjs）と同じ決まり */
export const OLD_ART = (png, row) => `- ${png} は、同じ人物の、描き直す前の絵（${row}）。使うのは、1-base.png では見えない所（服・羽・しっぽ・持ち物の、横と後ろの形）だけ。髪型・髪の塗り方・目・顔の大きさは、まねしない。`;
/** 待機が後ろ向きの子：立ち絵の顔は、ふり返っているので少し小さい。ほかの向きは、数字に合わせる */
export const turnedNote = (id) => (backIdle(id) ? ['- 1-base.png は、背中を向けてふり返った姿なので、顔が少し小さく、せまく見える。ふり返らないコマの頭と顔の大きさは、1-base.png の見た目ではなく、【大きさ】の数字に合わせる。'] : []);
/** 描き直した立ち絵を見本にする子の、絵柄・髪・大きさの行 */
export function redrawLines(id, eyes) {
  const { kind, d } = spriteEntry(id);
  return ['', '【絵柄】', ...S.STYLE_PIXEL.filter((x) => !x.startsWith('- 目は')), eyes, ...lashLines(id), ...hairLines(id, d), ...(kind === 'castGirl' ? [] : [tipNote('1-base.png', d), EARS_NOTE]), '', ...sizeLines(id)];
}
/** 描き直す子の、斜めの歩き：見本は、描き直した立ち絵（1-base.png）と、主人公の斜めの絵（2-pose.png） */
function redrawWalkPrompt(id, D, spec) {
  return S.noBlush(['【共通の指示】',
    '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    '- オリジナルキャラクター。既存の作品のキャラクターに似せない。',
    '- 1-base.png のキャラクターが、斜めの向きで、ふつうに歩いている絵を描く。',
    '- キャラクターは、1-base.png とまったく同じ人物（顔・髪型・目・服・持ち物・配色・頭と顔の大きさ・体つき・ドットの細かさを変えない）。服は 1-base.png のとおり、きちんと着たまま。',
    ...turnedNote(id), noArt(id) ? NEW_SIDE : OLD_ART('3-self.png', SELF_NOTE[selfMode(id)]),
    '- 大人の女性（成人）として描く。子どもに見せない。',
    '- 添付の 2-pose.png は、向きと足の出し方の見本（別の人物。このゲームの主人公の、できあがった絵が 3 コマ）。この 3 コマと、同じ向き・同じ足の出し方・同じ順番にする。',
    '- 2-pose.png の人物の顔・髪・服・体つき・頭身は、まねしない。使うのは、体の向きと、手足の動きだけ。',
    '', '【背景】', ...S.STYLE_BACKGROUND, ...redrawLines(id, '- 目の描き方・表情は、1-base.png のとおり。'),
    '', '【レイアウト】', ...spec.lines,
    `- 同じキャラ1体を、3回、横一列に等間隔で並べる（左から順。2-pose.png と同じ場所）。身長は画像の高さの${spec.heightPct}%。`, HEIGHT_RULE,
    `- 足元は全コマ、画像の下端から${FEET_LINE_PCT}%の高さの同じ水平線上にそろえる。`,
    '- 頭のてっぺんの高さも、3コマでほぼ同じ（歩きのコマは、ドット 1〜3 個ぶん低くてよい）。キャラは画像の端に触れない。となりのコマの髪・帽子・服・羽・しっぽとも重ならない。',
    ...walkPose(D, noArt(id) ? '3-walk.png' : '3-self.png', legLines(id, { front: '1-base.png の', side: false, diag: true, walk: true }))].join('\n'));
}
/** 主人公のほかの子（いまの絵のままの子）の依頼文：見本は、できあがった主人公の斜めの絵。使うのは、向きと、手足の動きだけ */
function poseCopyPrompt(D, spec, kind, d, mid) {
  const man = kind === 'man';
  // いまの絵から変える所（companionDesigns.js の revise。2026-12-26）。顔は、斜め後ろでは見えない
  const change = (d.revise ?? []).filter((x) => mid !== 'walk_diag_up' || !x.startsWith('表情')), face = change.some((x) => x.startsWith('表情'));
  return S.noBlush(['【共通の指示】',
    '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    '- オリジナルキャラクター。既存の作品のキャラクターに似せない。',
    '- 1-self.png のキャラクターが、斜めの向きで、ふつうに歩いている絵を描く。',
    '- キャラクターは、1-self.png とまったく同じ人物（顔・髪型・服・持ち物・配色・頭身・体つき・ドットの粗さを変えない）。服は 1-self.png のとおり、きちんと着たまま。',
    ...(change.length ? ['- ただし、下の【1-self.png から変える所】だけは、1-self.png ではなく、文のとおりに描く。'] : []),
    man ? '- 成人の男性として描く。' : '- 大人の女性（成人）として描く。子どもに見せない。',
    '- 添付の 2-pose.png は、向きと足の出し方の見本（別の人物。このゲームの主人公の、できあがった絵が 3 コマ）。この 3 コマと、同じ向き・同じ足の出し方・同じ順番にする。',
    '- 2-pose.png の人物の顔・髪・服・体つき・頭身は、まねしない。使うのは、体の向きと、手足の動きだけ。',
    '', '【背景】', ...S.STYLE_BACKGROUND,
    '', '【絵柄】', ...S.STYLE_PIXEL.filter((x) => !x.startsWith('- 目は')), face ? '- 目の描き方は、1-self.png のとおり（表情は、下の文のとおり）。' : '- 目の描き方・表情は、1-self.png のとおり。',
    ...(['girl', 'companion', 'fallen'].includes(kind) ? ['- 髪の色:', ...S.HAIR_KEY, tipNote('1-self.png', d), EARS_NOTE] : []),
    '- 顔・首・胴・脚を縦に引きのばさない（1-self.png の立ち姿と同じ比率・同じ大きさ）。',
    ...(change.length ? ['', '【1-self.png から変える所】', ...change.map((x) => `- ${x}。`)] : []),
    '', '【レイアウト】', ...spec.lines,
    `- 同じキャラ1体を、3回、横一列に等間隔で並べる（左から順。2-pose.png と同じ場所）。身長は画像の高さの${spec.heightPct}%。`, HEIGHT_RULE,
    `- 足元は全コマ、画像の下端から${FEET_LINE_PCT}%の高さの同じ水平線上にそろえる。`,
    '- 頭のてっぺんの高さも、3コマでほぼ同じ（歩きのコマは、ドット 1〜3 個ぶん低くてよい）。キャラは画像の端に触れない。となりのコマの髪・帽子・服・羽・しっぽとも重ならない。',
    ...walkPose(D, '1-self.png')].join('\n'));
}

/** 2 つ目の髪型（いまの絵のままの子）：1 つ目でできた斜めの絵の、髪だけを描き変える */
export function diagStyle2Prompt(id, draw = 3) {
  return ['【共通の指示】',   // 髪が緑の子だけ（髪型が 2 つある子は、全員そう）
    '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    `- 1-base.png の ${draw} コマの、髪型（リボンなどの髪飾りも）だけを、2-hair.png のキャラクターの髪型に変える（2-hair.png は、同じ人物の、髪型ちがいの絵）。`,
    '- ポーズ・体の大きさ・頭の大きさと位置・足元の高さ・顔・服・帽子・コマの並びは、1-base.png から1ドットも変えない。',
    '- 髪の色:', ...S.HAIR_KEY, tipNote('2-hair.png', spriteEntry(id)?.d), EARS_NOTE,
    ...canvasSpec(draw).lines, ...S.STYLE_BACKGROUND, S.NO_KEY_COLOR,
    '- アンチエイリアス・ぼかし・グラデーション・半透明は使わない。'].join('\n');
}

/** 向きと足の出し方の見本：できあがった主人公の斜めの絵を、頼む絵と同じ並び・同じ身長の割合で。ドットがくずれないように、シートの絵をちょうど 3 倍にする */
async function writePose(file, mid) {
  const sheet = await readSheet(GUIDE_ID), { frameW: w, frameH: h, tags } = sheet.meta, spec = canvasSpec(3), K = 3;
  const from = tags[mid].from, cut = [from, from + 1, from + 3].map((f) => Buffer.from(cutFrame(sheet, f).d.buffer));   // 並びは d1・d2・=1・d3（src/data/motions.js）
  const rows = Array.from({ length: h }, (_, y) => y).filter((y) => cut[0].subarray(y * w * 4, (y + 1) * w * 4).some((v, i) => i % 4 === 3 && v > 128));
  const G = (rows.at(-1) - rows[0] + 1) * K / (spec.h * spec.heightPct / 100), W = Math.round(spec.w * G), H = Math.round(spec.h * G), feetY = Math.round(H * (1 - FEET_LINE_PCT / 100));
  const parts = await Promise.all(cut.map(async (d, i) => ({ input: await sharp(d, { raw: { width: w, height: h, channels: 4 } }).resize(w * K, h * K, { kernel: 'nearest' }).png().toBuffer(), left: Math.round(W * (i * 2 + 1) / 6 - w * K / 2), top: feetY - (rows.at(-1) + 1) * K })));
  await sharp({ create: { width: W, height: H, channels: 4, background: '#ff00ff' } }).composite(parts).png({ palette: true, colours: 256, dither: 0, compressionLevel: 9 }).toFile(file);
}

/** ポーズの見本：頼む絵と同じ形の画像に、人形を 3 体 */
async function writeGuide(file, mid) {
  const H = CANVAS.h * canvasSpec(3).heightPct / 100, px = H / TALL, feetY = Math.round(CANVAS.h * (1 - FEET_LINE_PCT / 100));
  const parts = FRAMES.map((pose, i) => {
    const d = drawDoll(pose, DIAG[mid].yaw, px);
    return { input: d.data, raw: { width: d.w, height: d.h, channels: 4 }, left: Math.round(CANVAS.w * (i * 2 + 1) / 6) - d.mid, top: feetY - d.feet - 1 };
  });
  await sharp({ create: { width: CANVAS.w, height: CANVAS.h, channels: 4, background: '#ff00ff' } }).composite(parts).png({ palette: true, colours: 256, dither: 0, compressionLevel: 9 }).toFile(file);
}

/** そのキャラの見本：いまの絵を、ドットが見える大きさで。mode は selfMode（と、2 つ目の髪型の hair … 正面・横・背面の 3 コマだけ） */
async function writeSelf(file, id, sheetId, mode) {
  const sheet = await readSheet(sheetId);
  const { frameW: w, frameH: h, tags } = sheet.meta, K = w <= SMALL_W ? 5 : 2, gap = 12;
  const front = tags.walk_down.from + (backIdle(id) ? 0 : 1), side = tags.walk_side.from, back = tags.walk_up.from;   // 歩き（正面）のはじめのコマは待機。待機が後ろ向きの子は、待機を入れていない
  const list = { full: [tags.idle.from, side, back, front, side + 1, side + 3, back + 1], walk: [front, side, back, side + 1], hair: [front, side, back] }[mode];
  const parts = await Promise.all(list.map(async (f, i) => ({ input: await sharp(Buffer.from(cutFrame(sheet, f).d.buffer), { raw: { width: w, height: h, channels: 4 } }).resize(w * K, h * K, { kernel: 'nearest' }).png().toBuffer(), left: gap + i * w * K, top: gap })));
  await sharp({ create: { width: gap * 2 + list.length * w * K, height: gap * 2 + h * K, channels: 4, background: { r: 40, g: 34, b: 48, alpha: 1 } } }).composite(parts).png({ palette: true, colours: 256, dither: 0, compressionLevel: 9, adaptiveFiltering: mode !== 'full' }).toFile(file);   // adaptiveFiltering：同じ絵のまま、1 割ほど軽い
}

const posed = {};   // 主人公の見本は、全員同じ絵なので、1 回だけ作る
/** 1 人分の依頼書。返すのは README の行 */
export async function writeDocs(id = 'hero') {
  const out = path.join(ROOT, REL), img = path.join(out, 'img', id), doll = usesDoll(id), common = path.join(out, 'img', 'common');
  if (!noArt(id)) fs.mkdirSync(img, { recursive: true });
  const name = spriteEntry(id)?.d?.name ?? id, man = spriteEntry(id)?.kind === 'man';
  const mids = motionsFor(id).filter(S.isDiagMotion);
  if (!mids.length) throw new Error(`${id} には、斜めの歩きがありません（src/data/motions.js の CHARACTER_MOTIONS に walk_diag_down・walk_diag_up を足す）`);
  const styles = stylesOf(id), [one, two] = styles, mode = selfMode(id), small = isSmallArt(id), redraw = !doll && needsRedraw(id), dirOf = (s) => (redraw ? redrawDir(s.dir) : `work/${s.dir}`);
  const fresh = noArt(id);   // まだ絵が無い子：前の絵の見本は作らない
  if (!fresh) await writeSelf(path.join(img, 'self.png'), id, one.sheet, mode);
  if (two && !fresh) await writeSelf(path.join(img, 'self-b.png'), id, two.sheet, mode === 'full' ? 'full' : 'hair');
  // もう組み込んである子は、はじめに、そう書く（2026-12-26：主人公と、仲間 7 人）
  const have = styles.every((s) => mids.every((m) => metaOf(s.sheet)?.tags[m]));
  const done = have ? [doll ? '**この依頼は、済んでいる（2 枚とも組み込み済み）。** 描き直しを頼むときは、先に、見本の人形の比率（`tools/pose-doll.mjs` の `BODY`）が、いまの絵に合っているかを確かめる。' : '**この依頼は、済んでいる（組み込み済み）。**', '']
    : small ? [`**先に、ふつうの絵を描き直す。** この人の、いまの絵は、前の小さい絵（1 コマ 64×96 ピクセル）なので、斜めの絵（1 コマ 216×324 ピクセル）といっしょには組み込めない。先に [ふつうの絵の依頼文](../${spriteEntry(id)?.group}/${id}.md) の待機から描き直して組み込み、\`node tools/walk8-docs.mjs ${id}\` で下の見本（1-self.png）を作り直してから、この依頼文を使う。`, '']
    : redraw ? [`**先に、[立ち姿の依頼文](../idle-pose/${id}.md) の 1 番で、新しい立ち絵（\`${redrawDir(one.dir)}/idle.png\`）を作る。** ここでは、その絵を見本（1-base.png）にする。${fresh ? `[歩き（横）](../${spriteEntry(id).group}/${id}.md) の絵も、先に作る（3-walk.png）。` : '前の絵のまま斜めを頼むと、髪型・目・顔の大きさが、新しい絵と食い違う。'}`, ''] : [];
  const guide = doll ? '2-guide.png' : '2-pose.png', size = canvasSpec(3), build = `npm run sprite -- build ${[id, styles.map((s) => s.key).filter(Boolean).join(',')].filter(Boolean).join(' ')}`;
  const L = [`# 斜めの歩きの依頼文：${name}（${id}）`, '',
    ...done,
    `ゲームのキャラは 8 方向に歩く。${have ? '' : fresh ? 'この子は、まだ絵が無い。' : `${man ? 'この人' : 'この子'}は、まだ正面・背面・横の絵しか無く、斜めに歩くときも横の絵を使っている。`}**斜め前と斜め後ろの 2 枚**${have ? 'を描く' : 'が欲しい'}。右を向いた絵だけでよい（左向きは、ゲームが左右を反転して使う）。`, '',
    '## 頼みかた', '',
    `1. 1 回に、絵を 1 枚だけ頼む（${two ? '1 つ目の髪型で 2 回、2 つ目の髪型で 2 回' : '全部で 2 回'}）。依頼文といっしょに、**見本の絵 ${redraw ? `3 枚（1-base.png・2-pose.png・${fresh ? '3-walk.png' : '3-self.png'}）` : `2 枚（1-self.png・${guide}）`}を、必ず見てもらう**。`,
    `2. できた絵の保存先：${mids.map((mid) => `\`${dirOf(one)}/${mid}.png\``).join(' と ')}（1 枚に 3 コマ、横並びのまま。横 ${size.w}×縦 ${size.h} ピクセル）。`,
    redraw ? `3. ${redrawBuild(id, styles.map((s) => s.key).filter(Boolean))}` : `3. \`${build}\` で組み込む。片方だけ${two ? '・1 つ目の髪型だけ' : ''}でも組み込める（無い向きは、横の絵のまま）。`, '',
    `\`node tools/walk8-docs.mjs\` で作り直せる（手で直さない）。${doll ? '人形の比率とポーズは `tools/pose-doll.mjs`。' : '向きと足の出し方の見本は、できあがった主人公の斜めの絵。'}`, ''];
  for (const mid of mids) {
    const rel = doll ? `img/${id}/${mid}-guide.png` : `img/common/${mid}-pose.png`;
    if (doll) await writeGuide(path.join(out, rel), mid);
    else { fs.mkdirSync(common, { recursive: true }); await (posed[mid] ??= writePose(path.join(out, rel), mid)); }
    L.push(`## ${DIAG[mid].title} → \`${mid}.png\``, '', ...(fresh ? [] : [`| ${redraw ? '3-self.png（この人の、描き直す前の絵。服の横と後ろ・歩きの手の形だけに使う）' : '1-self.png（この人の、いまの絵）'} |`, '|---|', `| ![${redraw ? '3-self.png' : '1-self.png'}](img/${id}/self.png) |`, '']), `| ${guide}（${doll ? 'ポーズの見本の人形' : '向きと足の出し方の見本'}） |`, '|---|', `| ![${guide}](${rel}) |`, '',
      '```', diagPrompt(id, mid), '', `■ 添付する画像（この順に、${redraw ? 3 : 2} 枚とも添付してください）`,
      ...(redraw ? [`1. 1-base.png（${redrawDir(one.dir)}/idle.png）：このキャラの、描き直した立ち絵。顔・髪・目・服・頭と顔の大きさを、これとまったく同じに`,
        `2. 2-pose.png（リポジトリの ${REL}/${rel}）：向きと足の出し方の見本（主人公）。左から、立ち姿・右足が前・左足が前。体の向きと手足の動きだけを、これに合わせる`,
        fresh ? `3. 3-walk.png（${redrawDir(one.dir)}/walk_side.png）：このキャラの、できあがった歩き（横）。服と小物の横の形・手の形を見る` : `3. 3-self.png（リポジトリの ${REL}/img/${id}/self.png）：このキャラの、描き直す前の絵。${SELF_NOTE[mode]}。服の横と後ろ・歩きの手の形だけを見る`, '```', ''] : [
      `1. 1-self.png（リポジトリの ${REL}/img/${id}/self.png）：このキャラの確定済みのドット絵。${SELF_NOTE[mode]}。顔・髪・服・配色・ドットの大きさを、これとまったく同じに`,
      doll ? `2. 2-guide.png（リポジトリの ${REL}/${rel}）：ポーズの見本の人形。だいだい色＝右の腕と脚、青＝左の腕と脚。この場所・大きさ・向き・ポーズのとおりに、1-self.png のキャラを描く`
        : `2. 2-pose.png（リポジトリの ${REL}/${rel}）：向きと足の出し方の見本（主人公）。左から、立ち姿・右足が前・左足が前。体の向きと手足の動きだけを、これに合わせる`, '```', '']));
  }
  if (two && redraw) {
    L.push('## 2 つ目の髪型', '', `1 つ目の髪型の絵が 2 枚ともできてから頼む。できた絵（1-base.png）と、[立ち姿の依頼文](../idle-pose/${id}.md) の 4 番で作った、2 つ目の髪型の立ち絵（2-hair.png）${OUTFIT2[id] ? 'と向きちがいの立ち姿（3-dirs.png）' : ''}を見せて、**${style2What(id)}**${OUTFIT2[id] ? 'を' : ''}描き変えてもらう（斜め前と斜め後ろで、1 回ずつ。文は同じ）。`, '',
      `保存先：${mids.map((mid) => `\`${dirOf(two)}/${mid}.png\``).join(' と ')}`, '',
      '```', spriteStyle2Prompt(id), '', `■ 添付する画像（この順に、${OUTFIT2[id] ? 3 : 2} 枚とも添付してください）`,
      `1. 1-base.png：1 つ目の髪型でできた、同じ向きの絵（${mids.map((mid) => `${dirOf(one)}/${mid}.png`).join(' または ')}）`,
      `2. 2-hair.png：2 つ目の髪型の、描き直した立ち絵（${dirOf(two)}/idle.png）`, ...(OUTFIT2[id] ? [`3. 3-dirs.png：着がえたあとの、向きちがいの立ち姿（${dirOf(two)}/stand_dirs.png）`] : []), '```', '');
  } else if (two) {
    L.push('## 2 つ目の髪型', '', '1 つ目の髪型の絵が 2 枚ともできてから頼む。**できた絵（1-base.png）** と、下の見本（2-hair.png）を見せて、**髪だけ**描き変えてもらう（斜め前と斜め後ろで、1 回ずつ。文は同じ）。', '',
      `保存先：${mids.map((mid) => `\`work/${two.dir}/${mid}.png\``).join(' と ')}`, '',
      '| 2-hair.png（同じ人の、2 つ目の髪型） |', '|---|', `| ![2-hair.png](img/${id}/self-b.png) |`, '',
      '```', diagStyle2Prompt(id), '', '■ 添付する画像（この順に、2 枚とも添付してください）',
      `1. 1-base.png：1 つ目の髪型でできた、同じ向きの絵（${mids.map((mid) => `work/${one.dir}/${mid}.png`).join(' または ')}）`,
      `2. 2-hair.png（リポジトリの ${REL}/img/${id}/self-b.png）：同じ人物の、2 つ目の髪型の確定済みのドット絵${mode === 'full' ? '' : '（左から、正面・横・背面）'}`, '```', '');
  }
  fs.writeFileSync(path.join(out, `${id}.md`), L.join('\n'));
  const revised = !doll && Boolean(spriteEntry(id)?.d?.revise);
  const n = mids.length * styles.length;
  return { id, group: spriteEntry(id)?.group, have, revised, small, n, first: mids.length, text: `- [${name}（${id}）](${id}.md)：${n} 枚${two ? '（髪型 2 つ）' : ''}` };
}

/** 全員分と、入口の README */
export async function writeAllDocs() {
  // 131 人を 1 人ずつ作ると 30 秒かかるので、4 人ずつ同時に（順番は diagIds のまま）
  const ids = diagIds(), rows = Array(ids.length);
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (next < ids.length) { const i = next++; rows[i] = await writeDocs(ids[i]); } }));
  const { w, h } = canvasSpec(3), wait = (r) => !r.have && (r.small || r.revised);
  const todo = rows.filter((r) => !r.have && !wait(r)), small = rows.filter((r) => wait(r) && r.small), revised = rows.filter((r) => wait(r) && !r.small), ok = rows.filter((r) => r.have);
  const sum = (list, k = 'n') => list.reduce((a, r) => a + r[k], 0);
  const groups = Object.keys(GROUP_TITLE).map((g) => ({ g, list: todo.filter((r) => r.group === g) })).filter((x) => x.list.length);
  const title = (g) => ({ companions: '堕ちた仲間', cast: '行商ちゃん' }[g] ?? GROUP_TITLE[g].replace(/（docs.*$/, ''));
  const first = rows.find((r) => r.id === FIRST);
  fs.writeFileSync(path.join(ROOT, REL, 'README.md'), ['# 斜めの歩きの依頼文（8 方向）', '',
    '`node tools/walk8-docs.mjs` で作り直せる（手で直さない）。決まりは `docs/sprite-walk.md`。', '',
    todo.length ? `残り：**${todo.length} 人・${sum(todo)} 枚**（1 つ目の髪型だけなら ${sum(todo, 'first')} 枚）。${small.length ? `ほかに、先にふつうの絵を描き直す冒険者が ${small.length} 人。` : ''}済んだ子は ${ok.length} 人。` : `済んだ子は ${ok.length} 人。`, '',
    '## 頼みかた', '',
    '**絵を描き直す予定なので（2026-12-27）、先に [立ち姿の依頼文](../idle-pose/README.md) で、その子の新しい立ち絵を作る。** 斜めの歩きは、その立ち絵を見本にして頼む。', '',
    '1. その子の .md を開き、依頼文を 1 つずつ頼む（1 回に絵 1 枚）。見本の絵も、必ずいっしょに見てもらう。',
    `2. 絵の大きさは、**横 ${w}×縦 ${h} ピクセル**（1 コマ 216×324 を 3 つ）。64×96 などの小さい絵で届いたら、この大きさで描き直してもらう。`,
    ...(first && !first.have ? [`3. **はじめに ${spriteEntry(FIRST).d.name}（[${FIRST}.md](${FIRST}.md)）の 1 つ目の髪型 2 枚だけを頼み、向きと大きさを確かめる**（足が帽子やマントで隠れないので、確かめやすい）。よければ、残りの子へ進む。`] : ['3. 1 人ぶん届くごとに、向きと大きさを確かめる。']),
    '4. 1 つ目の髪型の 2 枚ができてから、2 つ目の髪型を頼む（髪だけ描き変える）。1 コマ目の立ち姿は、歩きのつなぎのコマなので、ふつうの立ち方のままでよい。ポーズをつけた立ち姿は、[別の依頼文](../idle-pose/README.md)で頼む。',
    '5. 枚数が多いので、**上のステージから順に、まず 1 つ目の髪型だけ**を頼んでいくとよい。斜めの歩きの頼む順は ②（2026-12-28。待機・歩き・攻撃などの ① のあと）。組み込むのは、1 人ずつ、その子の ① と ② の絵がそろってから（途中で入れると、動きによって髪型が変わって見える）。', '',
    '## これから頼む子', '', ...(todo.length ? groups.flatMap(({ g, list }) => [`### ${title(g)}（${list.length} 人・${sum(list)} 枚）`, '', ...list.map((r) => r.text), '']) : ['（いまは無い）', '']),
    ...(small.length ? [`## 先に、ふつうの絵を描き直す子（冒険者 ${small.length} 人）`, '', 'いまの絵が、前の小さい絵（1 コマ 64×96 ピクセル）の人。斜めの絵（1 コマ 216×324 ピクセル）といっしょには組み込めない。先に `docs/girls/prompts/cast/<ID>.md` で、ふつうの絵を全部描き直して組み込み、`node tools/walk8-docs.mjs` で見本を作り直してから、斜めを頼む。', '', ...small.map((r) => `${r.text}　← 先に [ふつうの絵](../${r.group}/${r.id}.md)`), ''] : []),
    ...(revised.length ? ['## 先に、ふつうの絵を描き直す子（見た目を変えた子）', '', '見た目を変えた子（`src/data/companionDesigns.js` の `revise`）。斜めの絵だけを先に新しくすると、正面・横・背面の絵と食い違う。先に `docs/girls/prompts/companions/<ID>.md` の待機から描き直し、組み込んで、`node tools/walk8-docs.mjs` で見本を作り直してから、斜めを頼む。', '', ...revised.map((r) => r.text), ''] : []),
    '## 済んだ子', '', ...ok.map((r) => r.text), ''].join('\n'));
  console.log(`斜めの歩きの依頼書：${REL}/（${rows.length} 人。残り ${todo.length} 人・${sum(todo)} 枚、先に描き直す子 ${small.length + revised.length} 人、済み ${ok.length} 人）`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await (process.argv[2] ? writeDocs(process.argv[2]) : writeAllDocs());
