// File: tools/redo-docs.mjs
// 届いた絵のうち、描き直しが要るコマだけの依頼書（2026-12-28）：docs/girls/prompts/redo/ に、依頼文と見本の絵を書き出す。
//   node tools/redo-docs.mjs … 作り直す（元絵の work/ が要る。work/ は GitHub に無いので、見本の絵は docs の中へ写す）
//   頼むコマは、下の ITEMS。絵が届いて組み込んだら、その行を消して、もう一度流す
//   1 コマだけの絵は、work/<ID>/<髪型>/<モーション>_<番号>.png に置くと、npm run sprite -- build が、そのコマだけ差し替える
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SOURCE_FRAME } from '../src/data/characterDesigns.js';
import { legLines } from '../src/data/legSize.js';
import { MOTIONS_BY_ID } from '../src/data/motions.js';
import { EFFECT_NOTE, HAIR_KEY, STYLE_BACKGROUND, STYLE_PIXEL } from '../src/data/spriteStyle.js';
import { spriteEntry } from './sprite-prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REL = 'docs/girls/prompts/redo';
const { w: W, h: H } = SOURCE_FRAME;

/** 頼むコマ。part 1：先に頼む・2：余裕があれば。絵が届いて組み込んだら、その行を消す（前の 20 枚の書きかたは、git の 18db4a1f のこのファイル）
 *  { part, id, dir 髪型の置き場所, file 'stand_dirs_4.png'（番号付き＝1 コマだけ）か 'attack_up.png', frames コマの数, title, why 直す理由,
 *    refs 見本に並べるコマ ['idle:1', 'walk_up:1']（<モーション>:<コマ>）, refNote 見本の説明, lines ポーズの行, legs 横・斜めの脚の太さの行を足すか }
 *  いまの絵の一部だけを直してもらう（2026-12-31）：fix を使う。edit 直す所の名前・lines 直しかた・keep 残す所・base 決まった立ち姿も添えるか・after 組み込むときの注意 */
const fix = (id, dir, mid, o) => { const n = MOTIONS_BY_ID[mid].draw; return { part: 1, id, dir, file: `${mid}.png`, frames: n, title: MOTIONS_BY_ID[mid].label, refs: Array.from({ length: n }, (_, i) => `${mid}:${i + 1}`), base: mid !== 'idle', ...o }; };
const CANDY = {
  edit: '画面の右に見える手', why: 'ピースサインをしている（決めたのは、棒つきの氷菓子を持つ姿）。いまは、誘惑の 1 コマ目で代用している',
  lines: ['- ピースサインをやめて、棒つきの氷菓子を持つ手にする。', '- 手は、いまと同じ場所・同じ大きさ。人さし指から小指までで棒をにぎり、手の甲をこちらへ向ける。', '- 氷菓子は、まっすぐ立てて、顔の横に持つ。大きさは、幅 10 画素・高さ 18 画素くらいで、角の丸い長方形。上の半分が桃色、下の半分が白。棒は薄い茶色で、手との間に 3 画素だけ見える。',
    '- 氷菓子は、口・ほお・目に重ねない。口につけない。髪の房の前に描き、暗い色の 1 ドットの輪郭で、髪と分ける。'],
  keep: ['ジャンパーのポケットに入れた、もう片方の手'], after: 'work/railingGal/a と b の scale.json から、pick の idle の行を消してから組み込む（残っていると、誘惑の 1 コマ目のままになる）'
};
const COLLAR = {
  edit: '寝間着のえりもと', why: 'えりが大きく開いている（決めたのは、首もとまで閉じた、丸いえり）',
  lines: ['- 首から下の、肌が見えている所を、寝間着と同じクリーム色の、厚手の編み地でおおう。肌が見えるのは、顔・首・手だけにする。', '- えりは、首の付け根にそった、細い丸えり。1 本の線で描く。',
    '- えりの下は、1 枚の平らな編み地。上から下へ、細いたてのすじを、すそと同じ間隔で入れる。いまの、ななめに重なった布の線は消す。', '- 影は、いまの服と同じ色で、1 段だけ。左右のわきと、腰のひもの上に、うすく入れる。まん中に、たての影や線を入れない。', '- どのコマも、同じえりの形・同じ高さにする。'],
  keep: ['すみれ色のガウン・腰のひもと花・枕・服のすそ・タイツ・スリッパ'], after: '1 つの髪型の全部がそろってから組み込む（混ざると、動いた瞬間に服が変わる）'
};
/** えりもとが、はっきり見える動き（横向き・後ろ向き・手を合わせる絵は、いまのままでよい） */
const COLLAR_MOTIONS = ['idle', 'walk_down', 'walk_diag_down', 'charm', 'attack_down', 'skill_tell', 'skill_signature', 'bind_down', 'hit', 'down'];
export const ITEMS = [
  ...['a', 'b'].map((dir) => fix('railingGal', dir, 'idle', CANDY)),
  ...['a', 'b'].flatMap((dir) => COLLAR_MOTIONS.map((mid) => fix('beddingOnee', dir, mid, COLLAR)))
];
/** 届いて、組み込んだもの（依頼書の下に、記録として残す） */
const DONE = [['2026-12-28', 'ステージ 1 の 7 人・20 枚。後ろ向き・斜め後ろの立ち姿（おっぱいサキュバス・むちむちギャル・堕ちたシスター・ももちゃん）、足を踏み下ろすコマ（堕ちたシスター）、後ろ向きの攻撃と拘束（シーフちゃん・メイドさん・甘やかしお姉さん・堕ちたシスター）']];

/** いまの絵の一部だけを直す依頼文（2026-12-31）。描き足しではないので、大きさは測らせず、「ほかは変えない」だけを強く言う */
function editPrompt(it) {
  const { frames: n } = it, many = n > 1;
  return ['【仕事】',
    `- 添付の 1-now.png の、${it.edit}だけを直す。ほかは、1ドットも変えない。画像を1枚だけ出力する。表・コード・説明文は不要。`,
    ...(many ? [`- 1-now.png には、左から順に、${n}コマが並んでいる。コマの数・順番・ポーズは変えない。どのコマも、同じように直す。`] : []),
    ...(it.base ? [`- 添付の 2-base.png は、同じ人物の、直した立ち姿（決定した絵）。${it.edit}の形と色を、これに合わせる。ポーズは写さない。`] : []),
    '- 大人の女性（成人）のオリジナルのキャラクター。服は、きちんと着たまま。', '',
    '【直す所】', ...it.lines, '',
    '【残す所】1-now.png のとおり',
    '- 顔・目・口・表情・視線・髪型。頭と顔の大きさ。体の形・ポーズ・背の高さ・立っている場所。',
    ...it.keep.map((k) => `- ${k}。`), '',
    '【絵柄】',
    '- ドット絵。1ドットは、仕上がりの1ピクセル。輪郭は、暗い色の1ドットの線。ぼかし・半透明・なめらかなグラデーションは使わない。',
    '- 背景は、単色のマゼンタ（#ff00ff）だけ。キャラクターには、この色に近い色を使わない。',
    '- 髪の色:', ...HAIR_KEY,
    `- 仕上がり: 横${W * n}×縦${H}ピクセル（1-now.png と同じ）。大きく描いてから、この大きさに整えてよい。${many ? 'キャラは、となりのコマに触れない。' : ''}`, '',
    '【してはいけないこと】',
    '- 頭・顔・目を大きくしない。脚や腰の太さを変えない。幼く見せない。',
    '- 新しい飾りを足さない。汗・文字・効果は描かない。'].join('\n');
}
/** 依頼文。box：見本の絵で測った、いちばん上の行と足の裏の行 */
export function redoPrompt(it, box) {
  if (it.edit) return editPrompt(it);
  const { frames: n } = it, many = n > 1;
  return ['【共通の指示】',
    '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    `- 添付の base.png は、この人物の、いまのゲームの絵（1つが横${W}×縦${H}ピクセル。${it.refNote}）。`,
    '- 描くのは、同じ人物の、足りないコマだけ。顔・髪型・目・服・飾り・配色・頭と顔の大きさ・体つき・ドットの細かさは、base.png とまったく同じにする。新しい飾りを足さない。',
    '- 大人の女性（成人）として描く。子どもに見せない。服は、きちんと着たまま。', '',
    '【背景】', ...STYLE_BACKGROUND, '', '【絵柄】', ...STYLE_PIXEL.filter((l) => !/^- 目は|^- 身長・頭の高さ|^ {2}・/.test(l)), '- 髪の色:', ...HAIR_KEY, '',
    `【大きさ】（1コマ 横${W}×縦${H} の中の行。上から数える）`,
    `- base.png と、まったく同じ大きさで描く。まっすぐ立つコマの、絵のいちばん上（髪・角・飾りを入れて）は ${box[0]} 行目、足の裏は ${box[1]} 行目。`,
    '- 頭の高さ・顔の幅・肩幅・腰の幅・脚の太さも、base.png と同じ。向きやポーズが変わっても、頭の大きさは変えない。',
    '- 描いたあとで、上の 2 つの行を測る。2画素より大きくずれていたら、直してから出力する。寸法の線・数字は、絵に描かない。', '',
    '【レイアウト】',
    `- 仕上がりの画像サイズ: 横${W * n}×縦${H}ピクセル（${many ? `1コマは横${W}×縦${H}ピクセル。${n}コマを横一列に並べて、この幅になる` : '1コマだけ'}）。必ず、このピクセル数の画像で出力・保存する。`,
    `- これより小さい画像にしない。画像生成でこのサイズを直接出せないときは、大きく描いてから、${many ? '1コマずつ' : ''}横${W}×縦${H}ピクセルに整える。`,
    `- ${many ? `同じキャラ1体を、${n}回、横一列に等間隔で並べる（左から順）` : 'キャラ1体だけを、横のまん中に描く（向きちがいを並べない）'}。`,
    `- キャラは、画像の端に触れない。${many ? 'となりのコマとも重ならない。' : ''}`, '',
    '【ポーズ】', ...it.lines,
    ...(it.legs ? ['- 左右を入れかえない：右手がしていることは、どの向きでも右手がする。背面・斜め後ろでは、この人の右手・右足は、画面の右側に見える。', '- 体にかくれて見えない手は、描かなくてよい。', ...legLines(it.id, { front: 'base.png の左端の', side: false, diag: true })] : []),
    ...(!it.legs && it.part === 1 && !many ? ['- 左右を入れかえない：背面では、この人の右手・右足は、画面の右側に見える。'] : []),
    EFFECT_NOTE].join('\n');
}

const srcFrame = async (it, ref) => {
  const [mid, n] = ref.split(':'), dir = path.join(ROOT, 'work', it.id, it.dir), fixed = path.join(dir, 'fixed', `${mid}.png`), file = fs.existsSync(fixed) ? fixed : path.join(dir, `${mid}.png`);
  return sharp(file).extract({ left: (n - 1) * W, top: 0, width: W, height: H }).removeAlpha().png().toBuffer();
};
/** 見本の絵の、いちばん上の行と足の裏の行（1 から数える）。part 1 の 1 コマの絵は、同じ向きの見本（右端）、ほかは左端で測る */
export async function boxOf(it) {
  const { data } = await sharp(await srcFrame(it, it.part === 1 && it.frames === 1 ? it.refs.at(-1) : it.refs[0])).raw().toBuffer({ resolveWithObject: true });
  const rows = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; if (!(data[i] > 200 && data[i + 1] < 70 && data[i + 2] > 200)) { rows.push(y + 1); break; } }
  return [rows[0], rows.at(-1)];
}
const key = (it) => `${it.id}-${it.dir}-${path.basename(it.file, '.png')}`;
export const imageOf = (it) => `img/${key(it)}.png`;

async function writeAll() {
  const DIR = path.join(ROOT, REL); fs.rmSync(path.join(DIR, 'img'), { recursive: true, force: true }); if (ITEMS.length) fs.mkdirSync(path.join(DIR, 'img'), { recursive: true });
  for (const n of fs.readdirSync(DIR)) if (n.endsWith('.md') && n !== 'README.md') fs.rmSync(path.join(DIR, n));   // 届いた子の依頼文は残さない
  const boxes = new Map();
  for (const it of ITEMS) {
    boxes.set(it, await boxOf(it));
    const list = await Promise.all(it.refs.map((r) => srcFrame(it, r)));
    await sharp({ create: { width: W * list.length, height: H, channels: 3, background: '#ff00ff' } }).composite(list.map((input, i) => ({ input, left: i * W, top: 0 }))).png({ palette: true, compressionLevel: 9 }).toFile(path.join(DIR, imageOf(it)));
  }
  const nameOf = (id) => spriteEntry(id).d.name, ids = [...new Set(ITEMS.map((it) => it.id))], group = (p) => ITEMS.filter((it) => it.part === p);
  const table = (p) => ['| 子 | 髪型の置き場所 | 絵 | 直す理由 | 保存先 |', '|---|---|---|---|---|', ...group(p).map((it) => `| [${nameOf(it.id)}](${it.id}.md) | \`${it.dir}\` | ${it.title}（${it.frames} コマ） | ${it.why} | \`work/${it.id}/${it.dir}/${it.file}\` |`)];
  const sum = (p) => `${group(p).length} 枚・${group(p).reduce((a, it) => a + it.frames, 0)} コマ`;
  for (const id of ids) {
    const mine = ITEMS.filter((it) => it.id === id);
    fs.writeFileSync(path.join(DIR, `${id}.md`), [`# 描き直しの依頼文：${nameOf(id)}（${id}）`, '', `頼みかたは [README.md](README.md)。1 回に、絵を 1 枚だけ頼む。依頼文といっしょに、その下の見本の絵（${mine[0].edit ? '1-now.png' : 'base.png'} として添付）を、必ず見てもらう。`, '',
      ...mine.flatMap((it, i) => [`## ${i + 1}. ${it.title}（髪型 ${it.dir}・${it.part === 1 ? '先に頼む' : '余裕があれば'}） → \`work/${id}/${it.dir}/${it.file}\``, '', `- 直す理由：${it.why}。`, `- 大きさ：横 ${W * it.frames}×縦 ${H} ピクセル（${it.frames} コマ）。`, ...(it.edit ? [`- 添付する画像：\`${REL}/${imageOf(it)}\`（1-now.png）${it.base ? '・直して決まった、同じ髪型の待機の絵（2-base.png）' : ''}`, ...(it.after ? [`- 届いたら：${it.after}。`] : [])] : [`- 添付する画像（base.png）：\`${REL}/${imageOf(it)}\``]), '', `![いまの絵](${imageOf(it)})`, '', '```', redoPrompt(it, boxes.get(it)), '```', ''])].join('\n'));
  }
  fs.writeFileSync(path.join(DIR, 'README.md'), ['# 描き直しの依頼書', '',
    '届いた絵を組み込んだとき、道具では直せなかったコマだけを集める。**ほかのコマは、頼み直さなくてよい。** 届くまでは、近い絵で代用しているので、ゲームは動く。', '',
    ...(ITEMS.length ? [] : ['**いま頼むコマは、ありません。**', '']),
    '`node tools/redo-docs.mjs` で作り直せる（手で直さない）。頼むコマの一覧は、`tools/redo-docs.mjs` の `ITEMS`。', '',
    '## 頼みかた', '',
    '1. その子の .md を開き、絵ごとの依頼文を 1 つずつ頼む。1 回に、絵を 1 枚だけ。',
    '2. **見本の絵（base.png・1-now.png）を、必ず見てもらう。** 文だけでは、服の形と頭の大きさが合わない。',
    ...(ITEMS.some((it) => it.edit) ? ['   - 「◯◯だけを直す」依頼（1-now.png を使うもの）は、**待機の絵を先に頼む。** それが決まってから、2-base.png として添えて、ほかの動きを頼む。', '   - 画像生成は、頼んでいない所も少し変える。できた絵から、直した所だけを切り出して、前の絵に重ねて保存する。直した所の外が、前の絵と 1 画素も変わらないようにする。'] : []),
    '3. できた絵は、表の「保存先」に、その名前で置く。`stand_dirs_4.png` のように番号の付いた絵は、そのコマだけを差し替える（いまの `stand_dirs.png` は消さない）。`fixed/` フォルダに同じ名前の絵があるときは、そちらが先に使われるので、届いた絵を置いたら、`fixed/` の同じ名前の絵を消す。',
    '4. `npm run sprite -- build <ID>` で組み込む。', '',
    ...(group(1).length ? [`## 先に頼む（${sum(1)}）`, '', '立ち止まったときや、技のときに、長く見えるコマ。', '', ...table(1), ''] : []),
    ...(group(2).length ? [`## 余裕があれば（${sum(2)}）`, '', '出ている時間が短いので、あとでよい。', '', ...table(2), ''] : []),
    '## 届いて、組み込んだもの', '', ...DONE.map(([day, what]) => `- ${day}：${what}。`), '',
    '## 次の子を描くときに、気をつけること', '', '届いた 10 人・912 コマを見て、何度も出てきたまちがい。', '',
    '- **向きちがいの立ち姿（`stand_dirs`）は、1 コマ目が斜め前。** 正面から始めて、最後の背面が抜けた絵が 5 つあった。4 コマは「斜め前・右向き・斜め後ろ・背面」。正面は入れない。',
    '- **画面の右を向く。** 左を向いた絵が混ざっていた（ゲームが左右を反転するので、右向きだけを描く）。',
    '- **しゃがむ・かがむコマを、立った高さまで引きのばさない。** 頭の大きさは、どのコマでも立ち姿と同じ。しゃがめば、頭のてっぺんは下がる。',
    '- **上げた手を、頭の飾りとして残さない。** 手を頭の上で組む立ち姿の子で、ほかのコマにも、頭の上に手だけが残っていた。手は 2 本だけ。',
    '- **後ろ姿は、どの動きでも同じ服・同じ髪型。** 前から見えない所（リボン・肩かけ・結び目）を、コマごとに作り変えない。',
    '- **両足をそろえて横を向くコマの脚は、1 本ぶんの太さ。**',
    '- **見本と同じ色を、同じ場所に使う。** 描き直しの 20 枚で、服の 2 色が入れ替わった絵が 1 枚、服だけ 1 段暗い絵が 2 枚、脚の一部が服の桃色になった絵が 1 枚あった。',
    '- **小さな飾りと、全体の大きさを、見本と見くらべる。** 角の付け根のハートが抜けた絵が 1 枚、体が 5% 小さい絵が 2 枚あった。', ''].join('\n'));
  console.log(`描き直しの依頼書：${REL}/（先に ${sum(1)}・余裕があれば ${sum(2)}）`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await writeAll();
