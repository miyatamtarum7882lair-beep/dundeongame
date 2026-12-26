// File: tools/walk8-docs.mjs
// 斜めの歩き（8 方向。2026-12-26）の依頼書：docs/girls/prompts/walk8/ に、依頼文と見本の絵を書き出す。
//   node tools/walk8-docs.mjs [ID]   … 作り直す（既定は hero）
//   見本の人形（tools/pose-doll.mjs）は、頼む絵と同じ大きさ・同じ並びで置いてある。「人形を、この人に置きかえる」と頼むと、向き・足の前後・足もとの高さがそろう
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
import { saveDir, spriteEntry } from './sprite-prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REL = 'docs/girls/prompts/walk8';
const CANVAS = { w: 1536, h: 1024 };
const FRAMES = ['stand', 'right', 'left'];
const DIAG = {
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

/** 依頼文。体の見た目は文で書かず、添付の 1-self.png に合わせてもらう（拘束の依頼文と同じ考え方） */
export function diagPrompt(id, mid) {
  const m = MOTIONS_BY_ID[mid], D = DIAG[mid], spec = canvasSpec(m.draw), man = spriteEntry(id)?.kind === 'man';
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
    '', '【レイアウト】', `- 画像サイズ: ${spec.shape}。2-guide.png と同じ形。`,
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

/** ポーズの見本：頼む絵と同じ形の画像に、人形を 3 体 */
async function writeGuide(file, mid) {
  const H = CANVAS.h * canvasSpec(3).heightPct / 100, px = H / TALL, feetY = Math.round(CANVAS.h * (1 - FEET_LINE_PCT / 100));
  const parts = FRAMES.map((pose, i) => {
    const d = drawDoll(pose, DIAG[mid].yaw, px);
    return { input: d.data, raw: { width: d.w, height: d.h, channels: 4 }, left: Math.round(CANVAS.w * (i * 2 + 1) / 6) - d.mid, top: feetY - d.feet - 1 };
  });
  await sharp({ create: { width: CANVAS.w, height: CANVAS.h, channels: 4, background: '#ff00ff' } }).composite(parts).png({ palette: true, colours: 256, dither: 0, compressionLevel: 9 }).toFile(file);
}

/** そのキャラの見本：いまの絵（正面・横・背面の立ち姿と、歩き）を、ドットが見える大きさで */
async function writeSelf(file, id) {
  const names = [`${id}.a`, id].filter((n) => fs.existsSync(path.join(ROOT, 'public/assets/sprites', `${n}.json`)));
  const sheet = await readSheet(names[0]);
  const { frameW: w, frameH: h, tags } = sheet.meta, K = 2, gap = 12;
  const list = [tags.idle.from, tags.walk_side.from, tags.walk_up.from, tags.walk_down.from + 1, tags.walk_side.from + 1, tags.walk_side.from + 3, tags.walk_up.from + 1];
  const parts = await Promise.all(list.map(async (f, i) => ({ input: await sharp(Buffer.from(cutFrame(sheet, f).d.buffer), { raw: { width: w, height: h, channels: 4 } }).resize(w * K, h * K, { kernel: 'nearest' }).png().toBuffer(), left: gap + i * w * K, top: gap })));
  await sharp({ create: { width: gap * 2 + list.length * w * K, height: gap * 2 + h * K, channels: 4, background: { r: 40, g: 34, b: 48, alpha: 1 } } }).composite(parts).png({ palette: true, colours: 256, dither: 0, compressionLevel: 9 }).toFile(file);
}

export async function writeDocs(id = 'hero') {
  const out = path.join(ROOT, REL), img = path.join(out, 'img', id);
  fs.mkdirSync(img, { recursive: true });
  const name = spriteEntry(id)?.d?.name ?? id, dir = id === 'hero' ? 'hero/a' : saveDir(id, 'a');
  const mids = motionsFor(id).filter(S.isDiagMotion);
  if (!mids.length) throw new Error(`${id} には、斜めの歩きがありません（src/data/motions.js の CHARACTER_MOTIONS に walk_diag_down・walk_diag_up を足す）`);
  await writeSelf(path.join(img, 'self.png'), id);
  // もう組み込んである子は、はじめに、そう書く（2026-12-26：主人公）
  const sheet = path.join(ROOT, 'public', 'assets', 'sprites', `${id}.a.json`);
  const have = fs.existsSync(sheet) && mids.every((m) => JSON.parse(fs.readFileSync(sheet, 'utf8')).tags[m]);
  const done = have ? ['**この依頼は、済んでいる（2 枚とも組み込み済み）。** 描き直しを頼むときは、先に、見本の人形の比率（`tools/pose-doll.mjs` の `BODY`）が、いまの絵に合っているかを確かめる。', ''] : [];
  const L = [`# 斜めの歩きの依頼文：${name}（${id}）`, '',
    ...done,
    'ゲームのキャラは 8 方向に歩く。いまは正面・背面・横の絵しか無く、斜めに歩くときも横の絵を使っている。**斜め前と斜め後ろの 2 枚**が欲しい。右を向いた絵だけでよい（左向きは、ゲームが左右を反転して使う）。', '',
    '## 頼みかた', '',
    '1. 1 回に、絵を 1 枚だけ頼む（全部で 2 回）。依頼文といっしょに、**見本の絵 2 枚（1-self.png・2-guide.png）を、必ず見てもらう**。',
    `2. できた絵の保存先：\`work/${dir}/walk_diag_down.png\` と \`work/${dir}/walk_diag_up.png\`（1 枚に 3 コマ、横並びのまま）。`,
    `3. \`npm run sprite -- build ${id}\` で組み込む。片方だけでも組み込める（無い向きは、横の絵のまま）。`, '',
    '`node tools/walk8-docs.mjs` で作り直せる（手で直さない）。人形の比率とポーズは `tools/pose-doll.mjs`。', ''];
  for (const mid of mids) {
    await writeGuide(path.join(img, `${mid}-guide.png`), mid);
    L.push(`## ${DIAG[mid].title} → \`${mid}.png\``, '', `| 1-self.png（この人の、いまの絵） |`, '|---|', `| ![1-self.png](img/${id}/self.png) |`, '', `| 2-guide.png（ポーズの見本の人形） |`, '|---|', `| ![2-guide.png](img/${id}/${mid}-guide.png) |`, '',
      '```', diagPrompt(id, mid), '', '■ 添付する画像（この順に、2 枚とも添付してください）',
      `1. 1-self.png（リポジトリの ${REL}/img/${id}/self.png）：このキャラの確定済みのドット絵。左から、立ち姿（正面・横・背面）、歩き（正面・横・横・背面）。顔・髪・服・配色・ドットの大きさを、これとまったく同じに`,
      `2. 2-guide.png（リポジトリの ${REL}/img/${id}/${mid}-guide.png）：ポーズの見本の人形。だいだい色＝右の腕と脚、青＝左の腕と脚。この場所・大きさ・向き・ポーズのとおりに、1-self.png のキャラを描く`, '```', '');
  }
  fs.writeFileSync(path.join(out, `${id}.md`), L.join('\n'));
  console.log(`斜めの歩きの依頼文：${REL}/${id}.md（${mids.length} 枚ぶん）`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await writeDocs(process.argv[2]);
