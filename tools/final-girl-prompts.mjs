// File: tools/final-girl-prompts.mjs
// 最後のステージの女の子 23 人のドット絵の依頼文を作る（2026-12-05）。ステージ 4 の女の子・仲間の依頼文と同じ形。
//   見た目：src/data/finalGirlDesigns.js　コマ：src/data/motions.js の GIRL_MOTIONS（11 種類 20 コマ）
//   node tools/final-girl-prompts.mjs   → docs/girls/prompts/final/<ID>.md と README.md を書き直す
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FINAL_DESIGNS, FINAL_WALK } from '../src/data/finalGirlDesigns.js';
import { COMPANION_DESIGN_PARTS as P } from '../src/data/companionDesigns.js';
import { MOTIONS_BY_ID, GIRL_MOTIONS } from '../src/data/motions.js';
import { canvasSpec, FEET_LINE_PCT } from '../src/data/characterDesigns.js';

const EFFECT_NOTE = '- エフェクト（光・ハート・効果線・吐息・しずく・魔法）は描かない。';
const NO_UNDRESS = '- 服を脱ぐ・はだける・ずらす形にしない。ピースサインはしない。';
const BACK = new Set(['walk_up']);
const SIDE = new Set(['walk_side', 'attack_side']);
const dirShort = (mid) => (BACK.has(mid) ? '背面' : SIDE.has(mid) ? '右向き' : '正面');
const posesOf = (d, mid) => d.poses?.[mid] ?? FINAL_WALK[mid] ?? MOTIONS_BY_ID[mid].poses;

export function finalPrompt(id, mid) {
  const d = FINAL_DESIGNS[id];
  const m = MOTIONS_BY_ID[mid];
  const spec = canvasSpec(m.draw);
  const L = ['【共通の指示】', '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    '- オリジナルキャラクター。既存の作品のキャラクターに似せない。'];
  if (mid !== 'idle') L.push('- 添付の立ち姿のドット絵と、まったく同じキャラクター・同じ配色・同じドットの粗さ・同じ頭身・同じ頭の大きさと肩幅で描く。');
  L.push('', '【背景】',
    '- 背景は単色のマゼンタ（#ff00ff）だけ。影・床・地面の線・模様・グラデーション・エフェクト・文字は描かない。',
    '- グリッド線・マス目・枠・区切り線・番号・ラベルは描かない。スプライトシートや表の形にしない。',
    '', '【絵柄】',
    '- ドット絵。ドットの大きさは画像全体で均一で、ひとつひとつがはっきり見える粗さ（身長に縦約96個のドットが並ぶ程度）。',
    '- アンチエイリアス・ぼかし・グラデーション・半透明は使わない。輪郭は暗い色の1ドットの線。',
    '- 色は24色以内。キャラクターには、背景のマゼンタ（#ff00ff）に近い色を使わない（ピンクは、白っぽいピンクか、赤寄りのピンクにする）。',
    ...P.BODY,
    '', '【キャラクター】', `- ${d.who}`, `- ${d.charm}`, `- ${d.eyes}`,
    `- 髪: ${d.hair.a.text}`, ...P.HAIR_KEY, ...d.look,
    `- 描かない物: ${d.none}`, `- ${d.cover}`, '- 左右対称に近いデザインにする（反転して使うため）。',
    '', '【レイアウト】', `- 画像サイズ: ${spec.shape}。`);
  if (m.draw === 1) {
    L.push(`- キャラは1体だけ。左右の中央に置く。立った場合の身長が画像の高さの${spec.heightPct}%になる大きさ（しゃがむ・座る・倒れるときは、実際は低くなる）。`,
      `- 足元は、画像の下端から${FEET_LINE_PCT}%の高さ。キャラは画像の端に触れない。`);
  } else {
    L.push(`- 同じキャラ1体を、${m.draw}回、横一列に等間隔で並べる（左から順）。身長は画像の高さの${spec.heightPct}%。`,
      `- 足元は全コマ、画像の下端から${FEET_LINE_PCT}%の高さの同じ水平線上にそろえる。`,
      '- コマとコマの間に、キャラの幅の半分以上の余白を空ける。キャラは画像の端に触れない。');
  }
  L.push('【ポーズ】');
  if (BACK.has(mid)) L.push('- 向き: 背面（後ろ姿）。髪型の後ろ姿をはっきり描く。', `  （後ろ姿で見える物: ${d.back}）`);
  else if (SIDE.has(mid)) L.push('- 向き: 右向き（真横）。体のラインが横からはっきり分かるようにする。');
  else if (m.draw === 4) L.push('- 向き: 正面。繰り返し再生するので、1コマ目と4コマ目は近い形にする。');
  else L.push('- 向き: 正面（こちら向き）。体を斜めにしない。');
  const poses = posesOf(d, mid);
  if (m.draw === 1) L.push(`- ${poses[0]}`);
  else poses.forEach((p, i) => L.push(`  ${i + 1}コマ目: ${p}`));
  L.push(NO_UNDRESS, EFFECT_NOTE);
  return L.join('\n');
}

export function finalStyle2Prompt(id) {
  const d = FINAL_DESIGNS[id];
  return ['【共通の指示】',
    '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    '- 添付のドット絵と、まったく同じキャラクター・同じポーズ・同じ配色・同じドットの粗さ・同じ頭身（3.5頭身）で描く。',
    '- 髪型だけを、次のものに変える。体の大きさ・位置・足元の高さ・頭の位置・顔・服・コマの数と並びは、添付の絵から1ドットも変えない。',
    '- 背景は単色のマゼンタ（#ff00ff）だけ。グリッド線・枠・文字・エフェクトは描かない。',
    '- アンチエイリアス・ぼかし・グラデーション・半透明は使わない。',
    '', '【新しい髪型】', `- 髪: ${d.hair.b.text}`, ...P.HAIR_KEY,
    '- 後ろ姿・横向きのコマでは、この髪型の後ろ・横から見た形を描く。'].join('\n');
}

function doc(id, n) {
  const d = FINAL_DESIGNS[id];
  const total = GIRL_MOTIONS.reduce((a, mid) => a + MOTIONS_BY_ID[mid].draw, 0);
  const L = [`# ドット絵の依頼文：${d.name}（${id}）`, '',
    `設計書：[../../../final-girls/design.md](../../../final-girls/design.md)（4-${n}）。もとの絵：\`ステージ5/${d.ref}\`。見た目の元：\`src/data/finalGirlDesigns.js\`（この文は \`node tools/final-girl-prompts.mjs\` で作り直せる）。`,
    `ステージ 2〜4 と同じ規格（**3.5頭身**・1コマ 64×96・全 ${GIRL_MOTIONS.length} 種類 ${total} コマ・髪型 2 つ）。`, '',
    '## 使い方', '',
    `1. **1 つ目の髪型（${d.hair.a.label}）**から作る。下の文を、1 回に 1 つずつ ChatGPT に貼る。`,
    '   - 最初に待機（idle）を作る（添付なし）。2 枚目からは、毎回その待機の絵を添付する。',
    `   - 保存先：\`work/${id}/a/<ファイル名>\``,
    `2. **2 つ目の髪型（${d.hair.b.label}）**は、1 つ目の同じポーズの絵を添付して、髪だけ描き変えてもらう。`,
    `   - 保存先：\`work/${id}/b/<ファイル名>\``,
    '3. 横に並べたコマが崩れたら、1 コマずつ縦長の画像で頼み、`walk_side_1.png` `walk_side_2.png` …の名前で保存する。',
    '4. 大きい絵のまま入れてよい（高さ 300px 前後がいちばんきれいに縮む）。',
    '5. 待機の絵ができたら、まず**3.5頭身の大人の女性に見えるか**を確かめる。頭が大きく見えたら「頭を少し小さく、頭の高さは身長の28%」と足す。',
    '6. 髪は緑で描いてもらう（ゲームの中で、選んだ髪の色に塗り替える）。エフェクトは描かせない（ゲームの中で付ける）。',
    `7. そろったら \`npm run sprite -- build ${id}\`（その子のデータを足したあと）。`, '', '---', '',
    `## 1 つ目の髪型：${d.hair.a.label}`, ''];
  GIRL_MOTIONS.forEach((mid, i) => {
    const m = MOTIONS_BY_ID[mid];
    L.push(`### ${i + 1}. ${m.label} ${mid}（${m.draw}コマ・${dirShort(mid)}）→ \`${mid}.png\`　${mid === 'idle' ? '※添付なし' : '※待機の絵を添付'}`, '', '```', finalPrompt(id, mid), '```', '');
  });
  L.push(`## 2 つ目の髪型：${d.hair.b.label}`, '',
    `1 つ目の髪型の**同じポーズの絵**を添付して、次の文を貼る（${GIRL_MOTIONS.length} 回。ファイル名は 1 つ目と同じ）。`, '',
    '```', finalStyle2Prompt(id), '```', '');
  return L.join('\n');
}

function writeAll() {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'girls', 'prompts', 'final');
  fs.mkdirSync(root, { recursive: true });
  const total = GIRL_MOTIONS.reduce((a, mid) => a + MOTIONS_BY_ID[mid].draw, 0);
  const rows = Object.keys(FINAL_DESIGNS).map((id, i) => {
    fs.writeFileSync(path.join(root, `${id}.md`), doc(id, i + 1));
    const d = FINAL_DESIGNS[id];
    return `${i + 1}. [${d.name}（${id}）](${id}.md)：${d.hair.a.label} ／ ${d.hair.b.label}`;
  });
  fs.writeFileSync(path.join(root, 'README.md'), ['# ドット絵の依頼文：最後のステージの女の子 23 人', '',
    '2026-12-05。設計書は [../../../final-girls/design.md](../../../final-girls/design.md)。ステージ 2〜4 と同じ規格（3.5頭身・髪は緑で描いて色はゲームで塗り替える・髪型 2 つ）。',
    `1 人 ${GIRL_MOTIONS.length} 種類 ${total} コマ × 髪型 2 つ。\`node tools/final-girl-prompts.mjs\` で作り直せる。`, '',
    ...rows, '', `合計 ${rows.length * total * 2} コマ（2 つ目の髪型は、1 つ目の絵の髪を描き変えるだけ）。`, ''].join('\n'));
  console.log(`docs/girls/prompts/final/ に ${rows.length} 人分を書きました`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) writeAll();
