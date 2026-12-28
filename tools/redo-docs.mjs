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
import { EFFECT_NOTE, HAIR_KEY, STYLE_BACKGROUND, STYLE_PIXEL } from '../src/data/spriteStyle.js';
import { spriteEntry } from './sprite-prompts.mjs';
import { DIAG } from './walk8-docs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REL = 'docs/girls/prompts/redo';
const { w: W, h: H } = SOURCE_FRAME;

const BACK = '背面。体・顔・つま先を、画面の奥へまっすぐ向ける。後頭部と背中が見えて、顔は見えない', DIAG_UP = DIAG.walk_diag_up.dir;
const DIRS = ['stand_dirs:2', 'stand_dirs:3', 'stand_dirs:4'];
// 見本の絵の並び（<モーション>:<コマ>）。last：足りない向きの、服と髪の形だけの見本（腕を下ろして立つ、歩きの 1 コマ目）
const FOUR = '左から、正面・斜め前・右向き・斜め後ろ', NO_ARMS = '右端は、腕を下ろして立つ絵（服と髪の、その向きの形だけの見本。腕の形はまねしない）';
const HANDS = {
  behind: '両手は、腰の後ろで組んでいる。背中からは、組んだ手と、両ひじが見える（腕を体の横へまっすぐ下ろさない）',
  temple: '右手の人さし指を、右のこめかみに当てて、右ひじを体の横へ出す。左手は、腰に当てる。背中から見ると、右手は画面の右側、左手は画面の左側（腕を体の横へまっすぐ下ろさない）',
  pray: '両手は、胸の前で合わせている。背中からは手は見えず、曲げた両ひじだけが、体の横に少し見える（腕を体の横へまっすぐ下ろさない）'
};
const PEACH = '片手をほおに当て、もう片方の手は体の横。片足のひざを後ろへ曲げて、足の裏を見せ、もう片方の足だけで立つ。どちらの手・足かは、右向きの見本（左から 3 つ目）と同じ。顔はほとんど見えず、ほおに当てた手の先だけが、少し見える';
const stand = (id, dir, n, title, view, hands, refs, note) => ({ part: 1, id, dir, file: `stand_dirs_${n}.png`, frames: 1, title: `立ち姿の${title}`, refs, refNote: note, why: `いまは、腕を下ろした歩きの絵で代用している`, lines: [`- 1 コマだけ描く：${view}。`, `- ポーズは、見本の左の 4 つと同じ：${hands}。`, '- その場に立って、止まっている姿。歩く・走る形にしない。'], legs: title !== '背面' });
const STOMP = { part: 1, id: 'fallenSister', file: 'skill_stomp.png', frames: 2, title: '足を踏み下ろすコマ', why: 'そでが広い茶色のそでに変わり、2 コマ目だけ頭が大きく、口を開けて怒っている（この子は、無口で静か）', refs: ['idle:1', 'skill_signature:1', 'attack_down:1'], refNote: '左から、立ち姿・祈る姿・こぶしをかまえた姿。服・そで・手・頭の大きさは、この 3 つと同じにする',
  lines: ['- 向き：正面（こちら向き）。', '  1コマ目: 左足で立って、右ひざを腰の高さまで上げる。両手は、体の横で軽く広げて、つり合いを取る。', '  2コマ目: 上げた右足を、すぐ前の床へ下ろしたところ。ひざを少し曲げる。両手は、1コマ目より低く広げる。', '- そでは、見本と同じ、手首までの細い白いそでと、金の腕輪。広い茶色のそでにしない。スカートの前の開き・金のふち・十字の飾りも、見本と同じ数・同じ場所。', '- 表情は、2コマとも、見本の立ち姿と同じ静かな半目で、口は閉じる。さけぶ・怒る顔にしない。', '- 髪とスカートのすそは、少しゆれるだけ（横へ大きく広げない）。', '- 頭の大きさは、2コマとも、見本の立ち姿と同じ。前へ出た体を、大きく描かない。足もとの光・火花は描かない。'], legs: false };
const backFix = (id, dir, say) => ['attack_up', 'bind_up'].map((mid) => ({ part: 2, id, dir, file: `${mid}.png`, frames: 2, title: mid === 'attack_up' ? '後ろ向きの攻撃' : '後ろ向きの拘束', why: say.why, refs: ['stand_dirs:4', 'walk_up:1', `${mid}:1`, `${mid}:2`], refNote: '左から、後ろ姿の正しい絵 2 つ・いまの絵 2 コマ。腕と足の形は、いまの絵のとおり。服・髪・飾りは、左の 2 つのとおり',
  lines: ['- 向き：2コマとも背面（体・顔・つま先は、画面の奥）。', '  1コマ目・2コマ目とも、腕と足の形は、見本の右の 2 つ（いまの絵）のとおり。直すのは、服と髪だけ。', `- ${say.fix}。`, '- 頭の大きさ・体の幅は、2コマとも、見本の左の 2 つと同じ。'], legs: false }));

/** 頼むコマ。part 1：先に頼む・2：余裕があれば */
export const ITEMS = [
  ...['long', 'short'].map((dir) => stand('bustSuccubus', dir, 4, '背面', BACK, HANDS.behind, ['idle:1', ...DIRS, 'walk_up:1'], `${FOUR}。${NO_ARMS}`)),
  ...['long', 'twin'].map((dir) => stand('plumpGal', dir, 4, '背面', BACK, HANDS.temple, ['idle:1', ...DIRS, 'walk_up:1'], `${FOUR}。${NO_ARMS}`)),
  stand('fallenSister', 'short', 4, '背面', BACK, HANDS.pray, ['idle:1', ...DIRS, 'walk_up:1'], `${FOUR}。${NO_ARMS}`),
  stand('fallenSister', 'long', 3, '斜め後ろ', DIAG_UP, '両手は、胸の前で合わせている。斜め後ろからは、曲げた右ひじと、合わせた手の先が、体の右に少し見える（腕を体の横へまっすぐ下ろさない）', ['idle:1', 'stand_dirs:2', 'stand_dirs:3', 'stand_dirs:4', 'walk_diag_up:1'], `左から、正面・斜め前・右向き・背面。${NO_ARMS}`),
  ...['long', 'short'].map((dir) => ({ ...stand('peachGal', dir, 3, '斜め後ろ', DIAG_UP, PEACH, ['idle:1', 'stand_dirs:1', 'stand_dirs:2', 'stand_dirs:4', 'walk_diag_up:1'], `左から、正面・斜め前・右向き・背面。${NO_ARMS}`), why: 'いまの 3 コマ目は、真横（2 コマ目）とほとんど同じ絵で、横顔が見えている' })),
  ...['long', 'short'].map((dir) => ({ ...STOMP, dir })),
  ...backFix('thiefChan', 'twin_tail', { why: '背中に細い肩ひもが増え、腰のポーチとリボンが大きい', fix: '背中は、左の 2 つと同じく、肩ひもの無い、まっすぐな胸の布だけ。リボン・ポーチ・ベルトの大きさも、左の 2 つと同じ' }),
  ...backFix('jitoMaid', 'long', { why: '背中が白いブラウスになっている（ほかの絵は紺の服）', fix: '背中は、左の 2 つと同じく、首の後ろまで紺の服。白いのは、丸いそでだけ' }),
  ...backFix('jitoMaid', 'short', { why: '腰の後ろに、ほかの絵には無い大きな金のリボンがある', fix: '腰の後ろのリボンは描かない。左の 2 つと同じ、紺の服だけにする' }),
  ...backFix('sweetOnee', 'short', { why: '髪が 1 本の三つ編みになっている（ほかの絵は、低い位置のおだんご）', fix: '髪は、左の 2 つと同じ、低い位置でまとめたおだんご。三つ編みを垂らさない。肩にかけた布の形も、左の 2 つと同じ' }),
  ...backFix('fallenSister', 'long', { why: 'ヴェールの下の、金のふちの肩かけが無い', fix: 'ヴェールのすその下に、左の 2 つと同じ、金のふちの短い肩かけを重ねる' })
];

/** 依頼文。box：見本の絵で測った、いちばん上の行と足の裏の行 */
export function redoPrompt(it, box) {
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
  const DIR = path.join(ROOT, REL); fs.rmSync(path.join(DIR, 'img'), { recursive: true, force: true }); fs.mkdirSync(path.join(DIR, 'img'), { recursive: true });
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
    fs.writeFileSync(path.join(DIR, `${id}.md`), [`# 描き直しの依頼文：${nameOf(id)}（${id}）`, '', `頼みかたは [README.md](README.md)。1 回に、絵を 1 枚だけ頼む。依頼文といっしょに、その下の見本の絵（base.png として添付）を、必ず見てもらう。`, '',
      ...mine.flatMap((it, i) => [`## ${i + 1}. ${it.title}（髪型 ${it.dir}・${it.part === 1 ? '先に頼む' : '余裕があれば'}） → \`work/${id}/${it.dir}/${it.file}\``, '', `- 直す理由：${it.why}。`, `- 大きさ：横 ${W * it.frames}×縦 ${H} ピクセル（${it.frames} コマ）。`, `- 添付する画像（base.png）：\`${REL}/${imageOf(it)}\``, '', `![base.png](${imageOf(it)})`, '', '```', redoPrompt(it, boxes.get(it)), '```', ''])].join('\n'));
  }
  fs.writeFileSync(path.join(DIR, 'README.md'), ['# 描き直しの依頼書（ステージ 1 の 10 人）', '',
    '2026-12-28 に届いた 10 人ぶんの絵を組み込んだとき、道具では直せなかったコマだけを集めた。**ほかのコマは、頼み直さなくてよい。** 届くまでは、近い絵で代用しているので、ゲームは動く。', '',
    '`node tools/redo-docs.mjs` で作り直せる（手で直さない）。頼むコマの一覧は、`tools/redo-docs.mjs` の `ITEMS`。', '',
    '## 頼みかた', '',
    '1. その子の .md を開き、絵ごとの依頼文を 1 つずつ頼む。1 回に、絵を 1 枚だけ。',
    '2. **見本の絵（base.png）を、必ず見てもらう。** 文だけでは、服の形と頭の大きさが合わない。',
    '3. できた絵は、表の「保存先」に、その名前で置く。`stand_dirs_4.png` のように番号の付いた絵は、そのコマだけを差し替える（いまの `stand_dirs.png` は消さない）。`fixed/` フォルダに同じ名前の絵があるときは、そちらが先に使われるので、届いた絵を置いたら、`fixed/` の同じ名前の絵を消す。',
    '4. `npm run sprite -- build <ID>` で組み込む。', '',
    `## 先に頼む（${sum(1)}）`, '', '立ち止まったときや、技のときに、長く見えるコマ。', '', ...table(1), '',
    `## 余裕があれば（${sum(2)}）`, '', '後ろ向きの攻撃・拘束の絵で、服や髪の形が、ほかの後ろ姿と少しちがう。出ている時間が短いので、あとでよい。', '', ...table(2), '',
    '## 次の子を描くときに、気をつけること', '', '届いた 10 人・912 コマを見て、何度も出てきたまちがい。', '',
    '- **向きちがいの立ち姿（`stand_dirs`）は、1 コマ目が斜め前。** 正面から始めて、最後の背面が抜けた絵が 5 つあった。4 コマは「斜め前・右向き・斜め後ろ・背面」。正面は入れない。',
    '- **画面の右を向く。** 左を向いた絵が混ざっていた（ゲームが左右を反転するので、右向きだけを描く）。',
    '- **しゃがむ・かがむコマを、立った高さまで引きのばさない。** 頭の大きさは、どのコマでも立ち姿と同じ。しゃがめば、頭のてっぺんは下がる。',
    '- **上げた手を、頭の飾りとして残さない。** 手を頭の上で組む立ち姿の子で、ほかのコマにも、頭の上に手だけが残っていた。手は 2 本だけ。',
    '- **後ろ姿は、どの動きでも同じ服・同じ髪型。** 前から見えない所（リボン・肩かけ・結び目）を、コマごとに作り変えない。',
    '- **両足をそろえて横を向くコマの脚は、1 本ぶんの太さ。**', ''].join('\n'));
  console.log(`描き直しの依頼書：${REL}/（先に ${sum(1)}・余裕があれば ${sum(2)}）`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await writeAll();
