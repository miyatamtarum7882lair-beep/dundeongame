// File: tools/bangs-docs.mjs
// 片目を隠す前髪をやめる直しの依頼書（2026-12-30。利用者「前髪が片眼が隠れているのはやめたい」）：docs/girls/prompts/bangs/ に書き出す。
//   node tools/bangs-docs.mjs … 作り直す（元絵の work/ が要る。work/ は GitHub に無いので、立ち姿は docs の中へ写す）
//   なぜ描き直し（tools/remake-docs.mjs）と分けたか：この 8 人は、頭と体のつり合いがよい（3.7〜4.0 頭身）。直すのは前髪と、隠れていた目だけで、体は 1 画素も変えたくない。
//     画像生成は、頼んでいない所も少し変えるので、できた絵の「頭の中の変わった所」だけを、前の絵に重ねてもらう
//   絵が届いて組み込んだら、その子を GIRLS から消して、もう一度流す（全員終わったら、この道具ごと消してよい）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { faceSize } from '../src/data/faceSize.js';
import { HAIR_BANGS, HAIR_KINDS, HAIR_PLAN } from '../src/data/hairPlan.js';
import { MOTIONS_BY_ID } from '../src/data/motions.js';
import { HAIR_KEY } from '../src/data/spriteStyle.js';
import { motionRows, srcFile } from './remake-docs.mjs';
import { saveDir, spriteEntry } from './sprite-prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REL = 'docs/girls/prompts/bangs', OUT = 'work/codex/bangs';

/** 直す子。who 年ごろと人柄・eye いま見えている目（もう片方も同じに描く）・more その子だけの決まり */
export const GIRLS = {
  gooGirl: { who: '20代前半の大人の女性。気だるくて、少し意地悪', eye: '赤い虹彩の、切れ長ぎみのたれ目。まぶたは重く、目尻に黒いアイライン' },
  bustFox: { who: '30歳前後の大人の女性。自信たっぷりの狐', eye: '金色の虹彩の、切れ長の狐目。目尻が少し上がる', more: ['耳の前の細い三つ編みは、いまの形と場所のまま'] },
  milkMama: { who: '20代後半の大人の女性。包みこむように甘やかす', eye: '桃色がかった赤い虹彩の、大きなたれ目。長い上まつげ', more: ['白いカチューシャは、いまの形と場所のまま'] },
  wetMaid: { who: '20代前半の大人の女性。おっとりして、少しいたずら好きなメイド', eye: '青い虹彩の、大きなたれ目', more: ['白いフリルの頭飾りと、薄紫のリボンは、いまの形と場所のまま'] },
  dragonMiko: { who: '20代後半の大人の女性。おっとりして欲張りな、竜の巫女', eye: '金色の虹彩の、大きなたれ目。まぶたを少し下げる', more: ['肌は、いまの褐色のまま。髪がどいた所も、同じ褐色で塗る'] },
  whiteSucc: { who: '20代前半の大人の女性。清らかな顔をした、欲張りな子', eye: '灰青色の虹彩の、形の整ったたれ目。目尻に短いまつげ 2 本' },
  clawFiend: { who: '20代後半の大人の女性。退屈そうに笑う、大悪魔', eye: '金色の虹彩で、縦長の瞳孔の、大きなつり目。目尻に赤いアイライン', more: ['赤いアイラインは、画面左の目の目尻にも、同じ太さで付ける'] },
  seniorWitch: { who: '20代前半の大人の女性。余裕のある、教え上手な先輩の魔女', eye: '灰色がかった青い虹彩の、アーモンド形のたれ目。長い上まつげ' }
};
/** 先に 2 人だけ頼む：前髪の形が 2 通り（流す・まん中の束）、元絵の大きさも 2 通り */
export const FIRST = ['bustFox', 'seniorWitch'];
/** 顔の見えないコマだけの動き（直さなくてよい） */
const NO_FACE = new Set(['walk_up', 'attack_up', 'bind_up', 'walk_diag_up']);

const nameOf = (id) => spriteEntry(id).d.name;
/** 前髪の形ごとの、動かしかた（HAIR_BANGS の文に足す） */
const HOW = {
  s: '画面左の目にかぶっている長い束を、眉の上から、画面左のほおの横へ流す。束の先は、目尻より外側に置く。分け目の所に、額が細く見える',
  x: '画面左の目にかぶっている長い束を細くして、先を両目のあいだ（鼻の付け根の少し上）へ落とす。その左の前髪は、眉のすぐ下で終わらせる'
};
const bangsOf = (id) => HAIR_PLAN[id].a.bangs;
const change = (id) => `${HAIR_BANGS[bangsOf(id)][1]}。${HOW[bangsOf(id)]}`;
const PAINT = [
  '- ドット絵。1ドットは、仕上がりの1ピクセル。輪郭は、暗い色の1ドットの線。ぼかし・半透明・なめらかなグラデーションは使わない。',
  ...HAIR_KEY,
  '- 背景は、単色のマゼンタ（#ff00ff）だけ。キャラクターには、この色に近い色を使わない。'
];
const NEVER = [
  '- 前髪で、目を隠さない。両目とも、まぶたから下まぶたまで見せる。',
  '- 頭・顔・目を大きくしない。頭の形、髪のてっぺんの高さ、あごの先の高さを変えない。幼く見せない。大人の女性の顔のまま。',
  '- 体・服・飾り・ポーズ・立っている場所・背の高さを変えない。新しい飾りを足さない。',
  '- 頬の赤み（チーク・丸・斜線）・汗・文字・効果は描かない。1-now.png のほおの赤い線は消して、左右を同じ肌の色にする。'
];

/** ① ② 立ち姿：前髪と、隠れていた目だけを直す（h：元絵の高さ。目と目の間の画素を、それに合わせる・second：2 つ目の髪型。決まった①を添える） */
export const idlePrompt = (id, h, second = false) => { const g = GIRLS[id], gap = Math.round(faceSize(id).eyeGap * h / 324); return ['【仕事】',
  '- 添付の 1-now.png の、前髪と、前髪に隠れていた目だけを直す。ほかは、1ドットも変えない。画像を1枚だけ出力する。説明文は不要。',
  `- ${g.who}。オリジナルのキャラクター。`,
  ...(second ? ['- 添付の 2-base.png は、同じ人物の、ちがう髪型の、直した絵（決定した絵）。前髪の形・目の形と色を、これに合わせる。結びかたと後ろの髪は写さず、1-now.png のままにする。'] : []), '',
  '【直す所】',
  `- ${change(id)}。`,
  `- 画面左の目：いまは髪に隠れているので、新しく描く。画面右の見えている目（${g.eye}）と、同じ大きさ・同じまぶたの開き・同じ色で、左右を返した形にする。同じ眉も描く。`,
  `- 両目の中心の間は、約${gap}画素。首をかしげている分だけ、目と眉のならびも、同じ角度にかたむける。`,
  '- 髪がどいた所の額とほおは、見えている側と同じ肌の色。前髪のすぐ下にだけ、影を1段付ける。', '',
  '【残す所】1-now.png のとおり',
  '- 見えている目・口・表情・視線・顔の輪郭。後ろの髪・横の髪・結んだ髪の、形と長さ。',
  '- 体・服・飾り・ポーズ・首のかしげ・立っている場所。',
  ...(g.more ?? []).map((m) => `- ${m}。`), '',
  '【絵柄】', ...PAINT,
  '- 仕上がり: 1-now.png と同じ、横と縦のピクセル数。大きく描いてから、この大きさに整えてよい。', '',
  '【してはいけないこと】', ...NEVER].join('\n'); };

/** ③ ほかの動き。どの絵にも使う 1 つの文 */
export const motionPrompt = (id) => { const g = GIRLS[id]; return ['【仕事】',
  '- 添付の 1-now.png の、前髪と、前髪に隠れていた目だけを直す。ほかは、1ドットも変えない。画像を1枚だけ出力する。説明文は不要。',
  '- 1-now.png には、左から順に、コマが並んでいる。コマの数・順番・ポーズは変えない。',
  '- 添付の 2-base.png は、同じ人物の、直した立ち姿（決定した絵）。前髪の形・目の形と色を、これに合わせる。', '',
  '【直す所】顔の見えるコマだけ。後ろ姿のコマは、そのまま返す',
  `- ${change(id)}。`,
  '- 正面・斜め前のコマ：両目を見せる。新しく描く目は、同じコマで見えている目と、同じまぶたの開きにする（つむっているコマ・「×」や「＞＜」の目のコマは、両目とも同じ形）。',
  '- 横向きのコマ：こちら側の目が、髪に隠れている。前髪の束を、額から耳のほうへ流して、目と眉を見せる。',
  '- しゃがむ・寝るコマも同じ。顔のかたむきに合わせて、目と眉のならびをかたむける。',
  '- 髪がどいた所の額とほおは、見えている側と同じ肌の色。前髪のすぐ下にだけ、影を1段付ける。', '',
  '【残す所】1-now.png のとおり',
  '- 見えている目・口・表情・視線・顔の輪郭。後ろの髪・横の髪・結んだ髪の、形と長さ。',
  '- 体・服・飾り・ポーズ・コマの中の、立っている場所。',
  ...(g.more ?? []).map((m) => `- ${m}。`), '',
  '【絵柄】', ...PAINT,
  '- 仕上がり: 1-now.png と同じ、横と縦のピクセル数。キャラは、となりのコマに触れない。', '',
  '【してはいけないこと】', ...NEVER].join('\n'); };

/** 直す動き（顔の見えないものは除く） */
export const rowsOf = (id, style) => motionRows(id, style).filter(([m]) => !NO_FACE.has(m));
const idleOf = (id, st) => srcFile(saveDir(id, st), 'idle');
export const idleSize = async (id, st) => { const m = await sharp(path.join(ROOT, idleOf(id, st))).metadata(); return [m.width, m.height]; };

async function writeAll() {
  const DIR = path.join(ROOT, REL), IMG = path.join(DIR, 'img'), ids = Object.keys(GIRLS); fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(IMG, { recursive: true });
  await Promise.all(ids.flatMap((id) => ['a', 'b'].map((st) => sharp(path.join(ROOT, idleOf(id, st))).flatten({ background: '#ff00ff' }).png({ palette: true, compressionLevel: 9 }).toFile(path.join(IMG, `${id}-${st}.png`)))));
  for (const id of ids) {
    const [, h] = await idleSize(id, 'a'), hair = (st) => HAIR_KINDS[HAIR_PLAN[id][st].kind][0], part = (st) => rowsOf(id, st).map(([m, l, n, f]) => `| ${l}（${m}） | ${n} | \`${f}\` | \`${OUT}/${saveDir(id, st)}/${m}.png\` |`);
    fs.writeFileSync(path.join(DIR, `${id}.md`), [`# 前髪の直し：${nameOf(id)}（${id}）`, '', '`node tools/bangs-docs.mjs` で作り直せる（手で直さない）。進めかたは [README.md](README.md)。', '',
      `前髪を「${HAIR_BANGS[bangsOf(id)][0]}」に替えて、両目を見せる。体・服・ポーズは変えない。`, '',
      `![いまの絵（1 つ目の髪型）](img/${id}-a.png) ![2 つ目の髪型](img/${id}-b.png)`, '',
      `## ① 立ち姿（1 つ目の髪型：${hair('a')}）`, '', `添付：\`${REL}/img/${id}-a.png\`（1-now.png）`, '', `保存先：\`${OUT}/${saveDir(id, 'a')}/idle.png\``, '', '```', idlePrompt(id, h), '```', '',
      `## ② 立ち姿（2 つ目の髪型：${hair('b')}）`, '', `①が決まってから。添付：\`${REL}/img/${id}-b.png\`（1-now.png）・決まった①の絵（2-base.png）`, '', `保存先：\`${OUT}/${saveDir(id, 'b')}/idle.png\``, '', '```', idlePrompt(id, h, true), '```', '',
      '## ③ ほかの動き', '', '①と②が決まってから。1 回に 1 枚。文は、どの絵も同じ。添付：下の表の前の絵（1-now.png）・その髪型の決まった立ち姿（2-base.png）', '', '```', motionPrompt(id), '```', '',
      ...['a', 'b'].flatMap((st, i) => [`${i ? '2' : '1'} つ目の髪型`, '', '| 絵 | コマ | 前の絵（1-now.png） | 保存先 |', '|---|---|---|---|', ...part(st), ''])].join('\n'));
  }
  fs.writeFileSync(path.join(DIR, 'README.md'), ['# 片目を隠す前髪をやめる直し', '',
    `${ids.length} 人。前髪で片目が隠れている絵を、**両目が見える前髪**に直す（2026-12-30、利用者の決定）。頭と体のつり合いはよいので、描き直さない。`, '',
    '`node tools/bangs-docs.mjs` で作り直せる（手で直さない）。', '',
    '| 子 | 新しい前髪 |', '|---|---|', ...ids.map((id) => `| [${nameOf(id)}](${id}.md) | ${HAIR_BANGS[bangsOf(id)][0]} |`), '',
    '## 進めかた', '',
    `1. **はじめは ${FIRST.length} 人だけ**：${FIRST.map((id) => `[${nameOf(id)}](${id}.md)`).join('・')}の ①。`,
    '2. **画像生成の絵を、そのまま使わない。** 体の線も少し変わるため。できた絵から、頭の中の変わった所（前髪・額・新しい目）だけを切り出して、前の絵に重ねて保存する。首から下と、髪の外側の輪郭は、前の絵と 1 画素も変わらないようにする。',
    '3. 前の絵・直した絵を、3 倍の大きさと、ゲームの大きさ（高さ 184 画素）で並べて見せる。変わった画素の範囲も書く。',
    '4. **利用者の返事を待つ。** 決まったら、残りの ①、その次に ②、最後に ③ と進む。1 人分が全部そろうまで、ゲームに組み込まない（動いた瞬間に前髪が変わるため）。',
    `5. 書いてよい場所は \`${OUT}/\` だけ。\`work/\` の元の絵・\`scale.json\`・\`public/assets/sprites/\` は変えない（[docs/teamwork.md](../../../teamwork.md)）。`, '',
    '## 合格の目安', '',
    '- 両目が、まぶたから下まぶたまで見える。左右で、大きさ・高さ・色・まぶたの開きがそろっている（かしげた首の角度に合っている）。',
    '- 首から下と、背の高さが、前の絵とまったく同じ。',
    '- ゲームの大きさで見ても、前髪の束と目が、くっついて見えない。', '',
    'ゲームの中では、何人かの絵を左右反転して見せている（使う手のかたより直し。`src/data/handSide.js`）。**元の絵は、いまの向きのまま描く。**', ''].join('\n'));
  console.log(`${REL}：${ids.length} 人・${ids.reduce((n, id) => n + 2 + rowsOf(id, 'a').length + rowsOf(id, 'b').length, 0)} 枚`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await writeAll();
