// File: tools/idle-pose-docs.mjs
// 立ち姿の依頼書（2026-12-27）：docs/girls/prompts/idle-pose/ に、依頼文と見本の絵を書き出す。
//   node tools/idle-pose-docs.mjs [ID]   … 作り直す（ID を書かなければ、女の子・仲間・行商ちゃんの全員と README）
//   絵を描き直す子（sprite-prompts.mjs の needsRedraw。仲間 7 人のほか全員）は、この順に頼む：
//     1 idle       … 新しい立ち絵。ポーズは、いまの待機のまま。髪・目・顔の大きさは、文と数字のとおりに描き直す。これが、ほかの絵ぜんぶの見本になる
//     2 stand_dirs … 同じポーズのまま、体の向きだけを変えた 4 コマ（斜め前・右向き・斜め後ろ・背面。左向きは、ゲームが反転）
//     3 cute       … 立つ場所と背の高さはそのままで、手・足・顔を変えた、かわいいポーズ 2 つ（src/data/cutePoses.js）。それぞれ、正面と斜め前
//     4 2 つ目の髪型 … できた絵の、髪だけを描き変える
//   仲間 7 人は、いまの絵が見本（stand_dirs と cute だけ）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { canvasSpec, FEET_LINE_PCT } from '../src/data/characterDesigns.js';
import { CUTE_POSES } from '../src/data/cutePoses.js';
import { MOTIONS_BY_ID, POSE_SHEETS } from '../src/data/motions.js';
import * as S from '../src/data/spriteStyle.js';
import { cutFrame, readSheet } from './sprite-eyes.mjs';
import { KEEP_BOB, keepsHair, plannedHair } from '../src/data/hairPlan.js';
import { faceSize } from '../src/data/faceSize.js';
import { DRAW_ORDER, drawStep } from '../src/data/drawOrder.js';
import { legLines } from '../src/data/legSize.js';
import { faceOf, sceneLine } from '../src/data/faceTypes.js';
import { OUTFIT2, style2What } from '../src/data/secondOutfits.js';
import { GROUP_TITLE, HEIGHT_RULE, allSpriteIds, backIdle, needsRedraw, noArt, promptMotions, redrawBuild, redrawDir, spriteEntry, spritePrompt, spriteStyle2Prompt } from './sprite-prompts.mjs';
import { DIAG, EARS_NOTE, OLD_ART, diagStyle2Prompt, redrawLines, stylesOf, tipNote, turnedNote } from './walk8-docs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REL = 'docs/girls/prompts/idle-pose';
const GUIDE_ID = 'hero.a', FIRST = 'thiefChan', DRAW = 4;
const NOW_K = 2, GUIDE_K = 3;   // 見本の絵の拡大（ドットがくずれないように、ちょうど何倍か）
const NOW_ROW = '左から、前の待機・正面・横・背面';
const TITLE = { idle: '新しい立ち絵（1 枚）', stand_dirs: '向きちがいの立ち姿（4 つの向き）', cute: 'かわいいポーズ（2 つ）' };
const GUIDE_NOTE = { stand_dirs: '左から、斜め前・右向き・斜め後ろ・背面', cute: '左から、正面・斜め前・正面・斜め前' };

/** 頼む子：髪型や服を文で決めてある女の子・仲間・行商ちゃん（男の人は入れない） */
export const poseIds = () => allSpriteIds().filter((id) => spriteEntry(id).kind !== 'man');
const metaOf = (sheet) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'assets', 'sprites', `${sheet}.json`), 'utf8'));
/** その絵が、もうシートに入っているか（1 つ目の髪型） */
export const hasPose = (id, mid) => { if (noArt(id)) return false; const { tags } = metaOf(stylesOf(id)[0].sheet); return MOTIONS_BY_ID[mid].split.every((t) => tags[t]?.made); };

/** ポーズの基準の絵：描き直す子は、描き直した立ち絵。仲間は、いまの絵の左端 */
const baseOf = (id) => (needsRedraw(id) ? { png: '1-base.png', pose: '1-base.png ', short: '1-base.png ' } : { png: '1-now.png', pose: '1-now.png の左端', short: '左端' });
function standLines(id) {
  const { pose, short } = baseOf(id);
  return ['【ポーズ】',
    `- 基準は、${pose}のポーズ。手の形と位置・持ち物・足の置き方・ひざの曲げ方・首のかしげ方・表情を、4コマとも、そのまま引きつぐ。変えるのは、体の向きだけ（その場で、体ごと回した絵）。`,
    ...(backIdle(id) ? [`- ${short}は、体を横や後ろへ向けて、顔だけこちらへ向けた姿。4コマでは、顔も体と同じ向きにして、ふり返らない。手と足の形は、${short}のまま。`] : []),
    '- 4 コマは、斜め前・右向き・斜め後ろ・背面。正面を向いたコマは入れない（正面から始めると、最後の背面が抜ける）。どのコマも、画面の右側を向く。左を向かない。',
    `  1コマ目: ${DIAG.walk_diag_down.dir}。`,
    '  2コマ目: 右向き（真横）。体・顔・つま先を、画面の右へ向ける。',
    `  3コマ目: ${DIAG.walk_diag_up.dir}。`,
    '  4コマ目: 背面。体・顔・つま先を、画面の奥へまっすぐ向ける。後頭部と背中が見えて、顔は見えない。',
    `- 左右を入れかえない: ${backIdle(id) ? '' : `${short}では、画面の左に見える手が、この人の右手。`}右手がしていることは、どの向きでも右手がする。右手・右足は、1・2コマ目では手前、3・4コマ目では画面の右側に見える。`,
    '- 体にかくれて見えない手・持ち物は、描かなくてよい。見せるために、腕を不自然に曲げない。',
    `- 両腕をまっすぐ下ろした棒立ちに直さない（${short}が、その形の子だけは、そのまま）。`,
    '- その場に立って、止まっている姿。歩く・走る形にしない。',
    ...legLines(id, { front: `${pose}の`, diag: true })];
}
function cuteLines(id) {
  const back = backIdle(id), [a, b] = CUTE_POSES[id], { pose, short } = baseOf(id);
  const first = `体の向きは、${short}のまま${back ? '（体は横か後ろ、顔はこちら）' : ''}`, second = back ? '体も顔も、斜め前（画面の右下）へ向けて描く（ふり返らない）' : '斜め前（体・顔・つま先を、画面の右下へ 45 度）から見て描く';
  return ['【ポーズ】',
    `- 基準は、${pose}のポーズ。立つ場所・体の大きさ・服は、そのまま。変えるのは、下の文に書いてある所（手・足・首・顔）だけ。文に無い所は、${short}のとおり。文に足のことが無いポーズは、足も${needsRedraw(id) ? ' ' : ''}${short}のまま。`,
    `- 足を動かすポーズでも、体を支える足は、${short}と同じ場所に置く。頭のてっぺんの高さも、${short}と同じ（しゃがまない・深くかがまない・跳ばない）。上げた足や腕は、体の近くに置く。`,
    `  1コマ目: 「${a[0]}」。${first}。${a[1]}。`, `  2コマ目: 1コマ目とまったく同じポーズ・同じ表情を、${second}。`,
    `  3コマ目: 「${b[0]}」。${first}。${b[1]}。`, `  4コマ目: 3コマ目とまったく同じポーズ・同じ表情を、${second}。`,
    '- 手はポーズが分かるように、指の形まではっきり描く。腕は体の近くに置いて、コマの端に触れない。左右の手は、2コマ目・4コマ目でも入れかえない。',
    `- 持ち物は、${short}のとおり。文に出てくる小物だけは足してよい（小さく、単純な形で 1 つ）。両手を使うポーズでは、文に無い持ち物は描かなくてよい。`,
    '- 大人の女性の、やわらかく、かわいらしいしぐさ。体の線を見せつけるポーズ・腰を大きくひねるポーズにしない。',
    '- 手を頭の上へ上げるポーズでも、体を小さくしない（身長は、頭のてっぺんまで）。「」の中の言葉は、文字として描かない。'];
}

/** 依頼文（向きちがいの立ち姿・かわいいポーズ） */
export function posePrompt(id, mid) {
  const spec = canvasSpec(DRAW), { kind, d } = spriteEntry(id), stand = mid === 'stand_dirs', redraw = needsRedraw(id), { png, pose } = baseOf(id);
  const eyes = stand ? `- 目の描き方・表情は、${png} のとおり。` : `- 目の描き方は、${png} のとおり（表情は、下の文のとおり）。${faceOf(id) ? `どの表情でも、この人らしさを残す：性格は、${faceOf(id).nature}（${faceOf(id).label}）。眉は、${faceOf(id).brows}。ポーズの文に無い所は、${sceneLine(id, mid)}。` : ''}`;
  return S.noBlush(['【共通の指示】',
    '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    '- オリジナルキャラクター。既存の作品のキャラクターに似せない。',
    stand ? `- ${pose}の立ち姿を、ポーズは変えずに、4 つのちがう向きから見た絵を描く。` : `- ${pose}の立ち姿をもとに、手・足・顔を変えた、かわいいポーズを 2 つ描く。1 つのポーズを、2 つの向きから描く（全部で 4 コマ）。`,
    `- キャラクターは、${png} とまったく同じ人物（顔・髪型・目・服・持ち物・配色・頭と顔の大きさ・体つき・ドットの細かさを変えない）。服は ${png} のとおり、きちんと着たまま。`,
    ...(redraw ? turnedNote(id) : []),
    ...(noArt(id) ? [] : [redraw ? OLD_ART('3-now.png', NOW_ROW) : '- 1-now.png の 2〜4 番目は、正面・横・背面の、服と髪の形の見本。立ち方と腕の形は、まねしない（ポーズは、左端だけを見る）。']),
    '- 大人の女性（成人）として描く。子どもに見せない。',
    `- 添付の 2-dirs.png は、体の向きだけの見本（別の人物。${GUIDE_NOTE[mid]}）。この人物の顔・髪・服・体つき・ポーズは、まねしない。`,
    '', '【背景】', ...S.STYLE_BACKGROUND,
    ...(redraw ? redrawLines(id, eyes) : ['', '【絵柄】', ...S.STYLE_PIXEL.filter((x) => !x.startsWith('- 目は')), eyes, '- 髪の色:', ...S.HAIR_KEY, tipNote('1-now.png', d), EARS_NOTE,
      '- 顔・首・胴・脚を縦に引きのばさない（1-now.png の左端と同じ比率・同じ大きさ）。']),
    '', '【レイアウト】', ...spec.lines,
    `- 同じキャラ1体を、${DRAW}回、横一列に等間隔で並べる（左から順）。身長は画像の高さの${spec.heightPct}%。`, HEIGHT_RULE,
    `- 足元は全コマ、画像の下端から${FEET_LINE_PCT}%の高さの同じ水平線上にそろえる。`,
    `- 背の高さ・${!stand && backIdle(id) ? '' : '頭の大きさ・'}足の裏の高さは、${DRAW}コマとも同じ${!stand && backIdle(id) ? '（頭は、ふり返るコマだけ、少し小さく見えてよい）' : ''}。キャラは画像の端に触れない。となりのコマの髪・帽子・服・羽・しっぽとも重ならない。`,
    '', ...(stand ? standLines(id) : cuteLines(id)),
    `- 耳・角・羽・しっぽ・帽子・頭の上の輪がある子は、${png} と同じ数・同じ形・同じ大きさで、向きに合わせて見える側を描く。`,
    S.EFFECT_NOTE].join('\n'));
}

const frameOf = (sheet, f, k) => { const { frameW: w, frameH: h } = sheet.meta; return sharp(Buffer.from(cutFrame(sheet, f).d.buffer), { raw: { width: w, height: h, channels: 4 } }).resize(w * k, h * k, { kernel: 'nearest' }).png().toBuffer(); };
const save = (w, h, background, parts, file) => sharp({ create: { width: w, height: h, channels: 4, background } }).composite(parts).png({ palette: true, colours: 256, dither: 0, compressionLevel: 9 }).toFile(file);

/** 見本 1：いまの待機のポーズ（左端）と、服と髪の見本（正面・横・背面） */
async function writeNow(file, id, sheetId) {
  const sheet = await readSheet(sheetId), { frameW: w, frameH: h, tags } = sheet.meta, gap = 12;
  const list = [tags.idle.from, tags.walk_down.from + (backIdle(id) ? 0 : 1), tags.walk_side.from, tags.walk_up.from];   // 歩き（正面）のはじめのコマは待機。待機が後ろ向きの子は、待機を入れていない
  const parts = await Promise.all(list.map(async (f, i) => ({ input: await frameOf(sheet, f, NOW_K), left: gap + i * w * NOW_K, top: gap })));
  await save(gap * 2 + list.length * w * NOW_K, gap * 2 + h * NOW_K, { r: 40, g: 34, b: 48, alpha: 1 }, parts, file);
}
/** 見本 2：体の向き。できあがった主人公の立ち姿を、頼む絵と同じ並び・同じ身長の割合で */
async function writeDirs(file, mid) {
  const sheet = await readSheet(GUIDE_ID), { frameW: w, frameH: h, tags } = sheet.meta, spec = canvasSpec(DRAW), diag = tags.walk_diag_down.from;
  const list = mid === 'stand_dirs' ? [diag, tags.walk_side.from, tags.walk_diag_up.from, tags.walk_up.from] : [tags.idle.from, diag, tags.idle.from, diag];
  const px = cutFrame(sheet, tags.idle.from).d, rows = Array.from({ length: h }, (_, y) => y).filter((y) => px.subarray(y * w * 4, (y + 1) * w * 4).some((v, i) => i % 4 === 3 && v > 128));
  const k = (rows.at(-1) - rows[0] + 1) * GUIDE_K / (spec.h * spec.heightPct / 100), W = Math.round(spec.w * k), H = Math.round(spec.h * k), feet = Math.round(H * (1 - FEET_LINE_PCT / 100));
  const parts = await Promise.all(list.map(async (f, i) => ({ input: await frameOf(sheet, f, GUIDE_K), left: Math.round(W * (i * 2 + 1) / (DRAW * 2) - w * GUIDE_K / 2), top: feet - (rows.at(-1) + 1) * GUIDE_K })));
  await save(W, H, '#ff00ff', parts, file);
}
const commonOnce = {};
/** 向きの見本は、全員同じ絵なので、1 回だけ作る */
const writeCommon = (mid) => (commonOnce[mid] ??= (fs.mkdirSync(path.join(ROOT, REL, 'img', 'common'), { recursive: true }), writeDirs(path.join(ROOT, REL, 'img', 'common', `${mid}.png`), mid)));

/** 仲間（いまの絵が見本）の依頼書の中身 */
function keepDoc(id, one, two) {
  const size = canvasSpec(DRAW);
  const L = ['**いまの待機のポーズを基準に**、立ち姿を増やす。どちらも、無くてもゲームは動く。片方だけでもよい。', '',
    '| 絵 | 中身 | ファイル |', '|---|---|---|',
    '| 向きちがいの立ち姿 | いまのポーズのまま、斜め前・横・斜め後ろ・後ろを向いた 4 コマ | `stand_dirs.png` |',
    `| かわいいポーズ | 「${CUTE_POSES[id][0][0]}」と「${CUTE_POSES[id][1][0]}」。それぞれ、正面と斜め前の 4 コマ | \`cute.png\` |`, '',
    '## 頼みかた', '',
    '1. 1 回に、絵を 1 枚だけ頼む。依頼文といっしょに、**見本の絵 2 枚（1-now.png・2-dirs.png）を、必ず見てもらう**。',
    `2. 保存先：\`work/${one.dir}/stand_dirs.png\` と \`work/${one.dir}/cute.png\`（1 枚に 4 コマ、横並びのまま。横 ${size.w}×縦 ${size.h} ピクセル）。`,
    `3. \`npm run sprite -- build ${[id, one.key].filter(Boolean).join(' ')}\` で組み込む。向きちがいの立ち姿は、すぐゲームに出る。かわいいポーズは、誘うしぐさのときに、必殺技の絵と交互に出る。`, '', ...HOW, '',
    '| 1-now.png（左端が、基準にする、いまのポーズ） |', '|---|', `| ![1-now.png](img/${id}/now.png) |`, ''];
  POSE_SHEETS.forEach((mid, i) => L.push(`## ${i + 1}. ${TITLE[mid]} → \`${mid}.png\``, '', ...dirsTable(mid),
    '```', posePrompt(id, mid), '', '■ 添付する画像（この順に、2 枚とも添付してください）',
    `1. 1-now.png（リポジトリの ${REL}/img/${id}/now.png）：このキャラの確定済みのドット絵。左端が、いまの待機のポーズ（基準）。2〜4 番目は、正面・横・背面の、服と髪の形の見本`,
    `2. 2-dirs.png（リポジトリの ${REL}/img/common/${mid}.png）：体の向きだけの見本。${GUIDE_NOTE[mid]}`, '```', ''));
  if (two) L.push('## 3. 2 つ目の髪型', '', '上の絵ができてから頼む。**できた絵（1-base.png）** と、下の見本（2-hair.png）を見せて、**髪だけ**描き変えてもらう（1 枚ずつ。文は同じ）。', '',
    `保存先：\`work/${two.dir}/stand_dirs.png\` と \`work/${two.dir}/cute.png\`。組み込み：\`npm run sprite -- build ${id} ${two.key}\``, '',
    '| 2-hair.png（同じ人の、2 つ目の髪型） |', '|---|', `| ![2-hair.png](../walk8/img/${id}/self-b.png) |`, '',
    '```', diagStyle2Prompt(id, DRAW), '', '■ 添付する画像（この順に、2 枚とも添付してください）',
    `1. 1-base.png：1 つ目の髪型でできた絵（work/${one.dir}/stand_dirs.png または work/${one.dir}/cute.png）`,
    `2. 2-hair.png（リポジトリの docs/girls/prompts/walk8/img/${id}/self-b.png）：同じ人物の、2 つ目の髪型の確定済みのドット絵`, '```', '');
  return L;
}
/** 描き直す子の依頼書の中身：新しい立ち絵 → 向きちがい → かわいいポーズ → 2 つ目の髪型 */
function redrawDoc(id, one, two) {
  const size = canvasSpec(DRAW), s = faceSize(id), { kind, d, group } = spriteEntry(id), dir = redrawDir(one.dir), keep = keepsHair(id), oldB = two && (keep || KEEP_BOB.has(id));
  const fresh = noArt(id), what = d.look?.map((x) => x.replace(/^- /, '')) ?? [];
  const L = [fresh ? '**はじめて描く子**（2026-12-30）。1 番の立ち絵を作り、それを見本にして、2 番から先を頼む。前の絵は無い（ゲームでは、ほかの子の絵を借りている）。' : '**絵を描き直す**（2026-12-27）。1 番の新しい立ち絵を作り、それを見本にして、2 番から先を頼む。', '',
    ...(fresh ? [`- どんな子：${d.who}${d.charm}`, `- 見た目：${what.join('')}`] : [`- ポーズ・服・持ち物は、いまの絵のまま。${keep ? '髪型も、いまのまま' : '髪型は、新しい形'}（描きこみは増やす）。目と、頭と顔の大きさは、文と数字のとおりに描き直す。`]), `- 表情は、この子の性格に合わせる：**${faceOf(id).label}**（${faceOf(id).nature}）。目は、${faceOf(id).eyes}。口は、${faceOf(id).mouth}。`, '',
    '| 番号 | 頼む順 | 絵 | 中身 | ファイル |', '|---|---|---|---|---|',
    `| 1 | ① | 新しい立ち絵 | ${fresh ? 'この子の立ち絵 1 コマ' : 'いまの待機のポーズのまま、髪・目・顔の大きさを描き直した 1 コマ'} | \`idle.png\` |`,
    `| 2 | ${drawStep('stand_dirs').mark} | 向きちがいの立ち姿 | 1 番と同じポーズで、斜め前・横・斜め後ろ・後ろを向いた 4 コマ | \`stand_dirs.png\` |`,
    `| 3 | ${drawStep('cute').mark} | かわいいポーズ | 「${CUTE_POSES[id][0][0]}」と「${CUTE_POSES[id][1][0]}」。それぞれ、正面と斜め前の 4 コマ | \`cute.png\` |`,
    ...(two ? [`| 4 | ③ | 2 つ目の髪型${OUTFIT2[id] ? `（服も着がえる：${OUTFIT2[id].name}）` : ''} | 1〜3 番の絵の、${style2What(id)}を描き変えたもの | 同じ名前 |`] : []), '',
    `頼む順（① → ② → ③）は、歩きや攻撃の絵と合わせて決めてある：[この子の、頼む順の表](../${group}/${id}.md#頼む順)。`, '',
    '## 頼みかた', '',
    '1. 1 回に、絵を 1 枚だけ頼む。依頼文といっしょに、**「添付する画像」の絵を、必ず見てもらう**。',
    `2. 保存先：\`${dir}/\`（\`idle.png\` は 横 216×縦 324、4 コマの絵は 横 ${size.w}×縦 ${size.h} ピクセル）。${fresh ? '' : `前の絵がある \`work/${one.dir}/\` には、まだ入れない。`}`,
    `3. **1 番ができたら、大きさを確かめてから 2 番へ進む**（2 画素までのずれはよい）：身長 ${s.body}・${backIdle(id) ? `頭の高さ ${s.turned}〜${s.head}（この子の待機は、背中を向けてふり返る姿なので、顔が少し小さく見えてよい。顔の幅 ${s.width}・左右の黒目の間 ${s.eyeGap} は、あとで歩き（正面）の絵を見て確かめる）` : `頭の高さ ${s.head}・顔の幅 ${s.width}・左右の黒目の間 ${s.eyeGap}`}。ちがっていたら、数字を書いて直してもらう。`,
    `4. 立ち姿ができたら、[斜めの歩き](../walk8/${id}.md) と、[歩き・攻撃・技など](../${group}/${id}.md) も、1 番の立ち絵を見本にして頼む。`,
    `5. ${redrawBuild(id, [one, two].map((x) => x?.key).filter(Boolean))}`, '', ...HOW, '',
    ...(fresh ? [] : [`| now.png（描き直す前の絵。${NOW_ROW}） |`, '|---|', `| ![now.png](img/${id}/now.png) |`, '']),
    `## 1. ${TITLE.idle} → \`idle.png\``, '', '```', spritePrompt(id, 'idle'), '', '■ 添付する画像（この順に、全部添付してください）',
    ...(fresh ? [] : [`1. now.png（リポジトリの ${REL}/img/${id}/now.png）：このキャラの、描き直す前の絵。左端が、ポーズの基準。2〜4 番目（正面・横・背面）は、服の形の見本`]),
    `${fresh ? 1 : 2}. proportions.png（リポジトリの ${S.IDEAL_CHART}）：絵柄と${d.plain ? '頭身' : '体つき'}の見本（別の人物が ${S.IDEAL_REFS.length} 人）`,
    ...(kind === 'fallen' ? [`3. 堕ちる前の絵（リポジトリの ${REL}/img/${d.base}/now.png の左端）：同じ人物の、堕ちる前の姿。顔立ちと髪型を合わせる`] : []), '```', ''];
  POSE_SHEETS.forEach((mid, i) => L.push(`## ${i + 2}. ${TITLE[mid]} → \`${mid}.png\``, '', ...dirsTable(mid),
    '```', posePrompt(id, mid), '', `■ 添付する画像（この順に、${fresh ? 2 : 3} 枚とも添付してください）`,
    `1. 1-base.png（1 番でできた絵。${dir}/idle.png）：このキャラの、新しい立ち絵。顔・髪・目・服・大きさ・ポーズの基準`,
    `2. 2-dirs.png（リポジトリの ${REL}/img/common/${mid}.png）：体の向きだけの見本。${GUIDE_NOTE[mid]}`,
    ...(fresh ? [] : [`3. 3-now.png（リポジトリの ${REL}/img/${id}/now.png）：このキャラの、描き直す前の絵。${NOW_ROW}。服の横と後ろの形だけを見る`]), '```', ''));
  if (two) L.push('## 4. 2 つ目の髪型', '', `1 つ目の髪型の絵ができてから頼む。**できた絵（1-base.png）** を見せて、**${style2What(id)}**${OUTFIT2[id] ? 'を' : ''}描き変えてもらう（1 枚ずつ。文は同じ）。はじめに立ち絵（idle.png）を作り、2 枚目からは、その絵（2-hair.png）も見てもらう。${OUTFIT2[id] ? '**次に向きちがいの立ち姿（stand_dirs.png）を作り、3 枚目からは、それ（3-dirs.png）も見てもらう**（服の横と後ろの形が決まる）。' : ''}`, '',
    `保存先：\`${redrawDir(two.dir)}/idle.png\`・\`${redrawDir(two.dir)}/stand_dirs.png\`・\`${redrawDir(two.dir)}/cute.png\``, '',
    ...(oldB ? ['この子の 2 つ目の髪型は、いまのまま。はじめの立ち絵のときも、下の絵を、髪の形の見本（2-hair.png）にする。', '', '| 2-hair.png（いまの、2 つ目の髪型。描き直す前の絵） |', '|---|', `| ![2-hair.png](../walk8/img/${id}/self-b.png) |`, ''] : []),
    '```', spriteStyle2Prompt(id), '', '■ 添付する画像',
    `1. 1-base.png：1 つ目の髪型でできた、同じ絵（${dir}/idle.png・${dir}/stand_dirs.png・${dir}/cute.png のどれか 1 枚）`,
    `2. 2-hair.png：2 つ目の髪型の立ち絵（${redrawDir(two.dir)}/idle.png）。はじめの立ち絵のときは、${oldB ? `リポジトリの docs/girls/prompts/walk8/img/${id}/self-b.png（髪の形だけを見る）` : '無し（文だけで描く）'}`, ...(OUTFIT2[id] ? [`3. 3-dirs.png：着がえたあとの、向きちがいの立ち姿（${redrawDir(two.dir)}/stand_dirs.png）。できてから添付する`] : []), '```', '');
  return L;
}
const HOW = ['`node tools/idle-pose-docs.mjs` で作り直せる（手で直さない）。かわいいポーズの文は `src/data/cutePoses.js`、髪型は `src/data/hairPlan.js`、大きさは `src/data/faceSize.js`、表情は `src/data/faceTypes.js`。'];
const dirsTable = (mid) => [`| 2-dirs.png（体の向きの見本。${GUIDE_NOTE[mid]}） |`, '|---|', `| ![2-dirs.png](img/common/${mid}.png) |`, ''];

/** 1 人分の依頼書。返すのは README の行 */
export async function writeDocs(id) {
  const out = path.join(ROOT, REL), img = path.join(out, 'img', id), { d, group } = spriteEntry(id), [one, two] = stylesOf(id), done = POSE_SHEETS.filter((mid) => hasPose(id, mid));
  if (!noArt(id)) fs.mkdirSync(img, { recursive: true });
  await Promise.all([...(noArt(id) ? [] : [writeNow(path.join(img, 'now.png'), id, one.sheet)]), ...POSE_SHEETS.map(writeCommon)]);
  const L = [`# 立ち姿の依頼文：${d.name}（${id}）`, '',
    ...(done.length ? [`**${done.map((mid) => TITLE[mid]).join('と、')}は、済んでいる（組み込み済み）。**`, ''] : []),
    ...(needsRedraw(id) ? redrawDoc : keepDoc)(id, one, two)];
  fs.writeFileSync(path.join(out, `${id}.md`), L.join('\n'));
  const label = (k) => (d.hair && typeof d.hair === 'object' && !keepsHair(id) ? plannedHair(id, { a: d.hair.a, b: d.hair.b })[k].label : 'いまのまま');
  return { id, group, done, redraw: needsRedraw(id), styles: two ? 2 : 1, text: `| [${d.name}（${id}）](${id}.md) | ${needsRedraw(id) ? [label('a'), ...(two ? [KEEP_BOB.has(id) ? 'いまのまま' : label('b')] : [])].filter((x, i, a) => a.indexOf(x) === i).join('／') : '描き直さない'} | ${CUTE_POSES[id].map(([n]) => n).join('／')} | ${done.length ? done.map((mid) => (mid === 'cute' ? 'かわいいポーズ' : '向き')).join('・') : ''} |` };
}

/** 全員分と、入口の README */
export async function writeAllDocs() {
  const ids = poseIds(), rows = Array(ids.length);
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (next < ids.length) { const i = next++; rows[i] = await writeDocs(ids[i]); } }));   // 4 人ずつ同時に
  const { w, h } = canvasSpec(DRAW), left = (mid) => rows.filter((r) => !r.done.includes(mid)).length, redraw = rows.filter((r) => r.redraw), sheets = promptMotions(FIRST).length;
  const title = (g) => ({ companions: '仲間と、堕ちた仲間', cast: '行商ちゃん' }[g] ?? GROUP_TITLE[g].replace(/（docs.*$/, ''));
  fs.writeFileSync(path.join(ROOT, REL, 'README.md'), ['# 立ち姿の依頼文（絵の描き直しは、ここから）', '',
    '`node tools/idle-pose-docs.mjs` で作り直せる（手で直さない）。', '',
    `斜めの立ち絵を作るときに、女の子の絵を描き直す（2026-12-27。${redraw.length} 人）。仲間 7 人は 12-26 に描き直したばかりで、顔の大きさもそろっているので、いまの絵のまま、立ち姿だけを足す。`, '',
    '**ポーズは、いまの待機が基準**。変えるのは、次の 4 つ。', '',
    '| 変える所 | どうするか | 決めている所 |', '|---|---|---|',
    '| 顔の大きさ | 頭の高さ・顔の幅・両目の間を、画素数でそろえる。顔の形（卵形・丸顔・面長・あごの小さい顔）は、少しちがってよい | `src/data/faceSize.js` |',
    '| 髪型 | 形・長さ・前髪を 1 人ずつ決めて、同じステージでかぶらないようにする。短い髪・外はね・ばさばさの毛先は無し。満員のお姉さんは、いまのまま | `src/data/hairPlan.js` |',
    '| 目と髪の描きこみ | 虹彩 3 段・瞳孔・光 2 つ・二重の線。髪は 5 色で、束・すじ・光の帯 | `src/data/portraitLooks.js`・`src/data/spriteStyle.js` |',
    '| 表情 | 性格に合わせる。11 の型ごとに目・眉・口を決めて、1 人ずつのくせを重ねる（[表](../../../face-table.md)） | `src/data/faceTypes.js` |', '',
    '## 頼みかた', '',
    `1. **はじめに ${spriteEntry(FIRST).d.name}（[${FIRST}.md](${FIRST}.md)）の 1 番（新しい立ち絵）だけを頼み、顔の大きさ・髪・目を確かめる。** よければ 2 番から先へ進み、それから、ほかの子へ。`,
    '2. その子の .md を開き、番号の順に頼む（1 回に絵 1 枚）。「添付する画像」の絵も、必ずいっしょに見てもらう。**1 番の絵が、その子のほかの絵ぜんぶの見本**になるので、大きさが数字と合うまで直してもらう。',
    `3. 絵の大きさは、1 コマが横 216×縦 324 ピクセル（4 コマの絵は **横 ${w}×縦 ${h}**）。ちがう大きさで届いたら、この大きさで描き直してもらう。`,
    `4. 立ち姿のあとは、[斜めの歩き](../walk8/README.md) と、[歩き・攻撃・技など](../README.md)（1 人 ${sheets} 種類ほど）。どれも、1 番の立ち絵を見本にする。`,
    '5. できた絵は `work/redraw/<ID>/<髪型>/` に置く。**ゲームに組み込むのは、その子の ① と ② がそろってから**（途中で入れると、動きによって髪型と顔の大きさが変わって見える）。③ は、あとから足せる。前の絵は、消さない。', '',
    '## 頼む順', '', ...DRAW_ORDER.map((s) => `- **${s.mark} ${s.title}**（${s.why}）：${s.mids.filter((x) => !['skill_sexyPose', 'skill_blowKiss', 'skill_pinkBreath'].includes(x)).map((x) => MOTIONS_BY_ID[x].label).join('・')}${s.mark === '③' ? '・2 つ目の髪型の絵ぜんぶ' : ''}`), '- まず、全員の ① を 1 つ目の髪型だけで進め、それから ②・③ へ進んでもよい。1 人ずつの表は、その子の [歩き・攻撃・技など](../README.md) の文書にある。', '',
    '- 向きちがいの立ち姿（`stand_dirs.png`）は、横や後ろを向くと棒立ちになるのを、なくすための絵。組み込むと、すぐゲームに出る。',
    '- かわいいポーズ（`cute.png`）は、見あきないように足す絵。誘うしぐさのときに、必殺技の絵と交互に出る（2026-12-28。それまでは、いつも同じ 2 コマだった）。', '',
    `残り：向きちがいの立ち姿 ${left('stand_dirs')} 人・かわいいポーズ ${left('cute')} 人。`, '',
    ...Object.keys(GROUP_TITLE).flatMap((g) => { const list = rows.filter((r) => r.group === g); return list.length ? [`## ${title(g)}（${list.length} 人）`, '', '| 子 | 髪型（1 つ目／2 つ目） | かわいいポーズ | 済み |', '|---|---|---|---|', ...list.map((r) => r.text), ''] : []; })].join('\n'));
  console.log(`立ち姿を増やす依頼書：${REL}/（${rows.length} 人。残り：向き ${left('stand_dirs')} 人・かわいいポーズ ${left('cute')} 人）`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await (process.argv[2] ? writeDocs(process.argv[2]) : writeAllDocs());
