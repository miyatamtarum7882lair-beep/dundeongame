// File: tools/companion-prompts.mjs
// 仲間・堕ちた仲間のドット絵の依頼文を作る（2026-12-04）。敵の女の子の依頼文（docs/girls/prompts/stage4/）と同じ形。
//   見た目：src/data/companionDesigns.js　コマ：src/data/motions.js
//   node tools/companion-prompts.mjs            → docs/girls/prompts/companions/<ID>.md を全部書き直す
//   npm run sprite -- prompt <ID> <モーション>   → 1 つだけ画面に出す（build-sprite.mjs から companionPrompt を呼ぶ）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMPANION_DESIGNS, COMPANION_DESIGN_PARTS as P } from '../src/data/companionDesigns.js';
import { MOTIONS_BY_ID, GIRL_MOTIONS, motionsFor } from '../src/data/motions.js';
import { canvasSpec, FEET_LINE_PCT } from '../src/data/characterDesigns.js';

const EFFECT_NOTE = '- エフェクト（光・ハート・効果線・吐息・しずく・魔法）は描かない。';
const BACK_MOTIONS = new Set(['walk_up']);
const SIDE_MOTIONS = new Set(['walk_side', 'attack_side', 'flee', 'skinship']);

export function companionMotions(id) {
  const d = COMPANION_DESIGNS[id];
  return d.kind === 'fallen' ? GIRL_MOTIONS : motionsFor(id);
}

function posesOf(id, mid) {
  const d = COMPANION_DESIGNS[id];
  const common = d.kind === 'fallen' ? P.FALLEN_POSES : P.COMPANION_POSES;
  return d.poses?.[mid] ?? common[mid] ?? MOTIONS_BY_ID[mid].poses;
}

/** 1 つ目の髪型で、1 モーションの依頼文 */
export function companionPrompt(id, mid, style = 'a') {
  const d = COMPANION_DESIGNS[id];
  const m = MOTIONS_BY_ID[mid];
  const spec = canvasSpec(m.draw);
  const fallen = d.kind === 'fallen';
  const base = fallen ? COMPANION_DESIGNS[d.base] : null;
  const L = ['【共通の指示】', '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    '- オリジナルキャラクター。既存の作品のキャラクターに似せない。'];
  if (fallen && mid === 'idle') {
    L.push(`- 添付の参考画像は、堕ちる前の${base.name}の立ち姿のドット絵。同じ顔・同じ髪型・同じドットの粗さ・同じ頭身・同じ頭の大きさで、下の【キャラクター】の姿（淫魔に堕ちた姿）に描き変える。`);
  } else if (mid !== 'idle') {
    L.push('- 添付の立ち姿のドット絵と、まったく同じキャラクター・同じ配色・同じドットの粗さ・同じ頭身・同じ頭の大きさと肩幅で描く。');
  }
  L.push('', '【背景】',
    '- 背景は単色のマゼンタ（#ff00ff）だけ。影・床・地面の線・模様・グラデーション・エフェクト・文字は描かない。',
    '- グリッド線・マス目・枠・区切り線・番号・ラベルは描かない。スプライトシートや表の形にしない。',
    '', '【絵柄】',
    '- ドット絵。ドットの大きさは画像全体で均一で、ひとつひとつがはっきり見える粗さ（身長に縦約96個のドットが並ぶ程度）。',
    '- アンチエイリアス・ぼかし・グラデーション・半透明は使わない。輪郭は暗い色の1ドットの線。',
    '- 色は24色以内。キャラクターには、背景のマゼンタ（#ff00ff）に近い色を使わない（ピンクは、白っぽいピンクか、赤寄りのピンクにする）。',
    ...(fallen ? P.BODY_FALLEN : P.BODY),
    '', '【キャラクター】', `- ${d.who}`, `- ${d.charm}`, `- ${d.eyes}`,
    `- 髪: ${d.hair[style].text}`, ...P.HAIR_KEY, ...d.look,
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
  if (BACK_MOTIONS.has(mid)) L.push('- 向き: 背面（後ろ姿）。髪型の後ろ姿をはっきり描く。', `  （後ろ姿で見える物: ${d.back}）`);
  else if (SIDE_MOTIONS.has(mid)) L.push('- 向き: 右向き（真横）。体のラインが横からはっきり分かるようにする。');
  else if (m.draw === 4) L.push('- 向き: 正面。繰り返し再生するので、1コマ目と4コマ目は近い形にする。');
  else if (mid.startsWith('gesture_')) L.push('- 向き: 正面。1コマ目→2コマ目→1コマ目と戻して再生するので、なめらかにつながる形にする。');
  else L.push('- 向き: 正面（こちら向き）。体を斜めにしない。');
  const poses = posesOf(id, mid);
  if (m.draw === 1) L.push(`- ${poses[0]}`);
  else poses.forEach((p, i) => L.push(`  ${i + 1}コマ目: ${p}`));
  L.push(EFFECT_NOTE);
  return L.join('\n');
}

/** 2 つ目の髪型：1 つ目の同じポーズの絵を添付して、髪だけ描き変える */
export function companionStyle2Prompt(id) {
  const d = COMPANION_DESIGNS[id];
  return ['【共通の指示】',
    '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    '- 添付のドット絵と、まったく同じキャラクター・同じポーズ・同じ配色・同じドットの粗さ・同じ頭身（3.5頭身）で描く。',
    '- 髪型だけを、次のものに変える。体の大きさ・位置・足元の高さ・頭の位置・顔・服・コマの数と並びは、添付の絵から1ドットも変えない。',
    '- 背景は単色のマゼンタ（#ff00ff）だけ。グリッド線・枠・文字・エフェクトは描かない。',
    '- アンチエイリアス・ぼかし・グラデーション・半透明は使わない。',
    '', '【新しい髪型】', `- 髪: ${d.hair.b.text}`, ...P.HAIR_KEY,
    '- 後ろ姿・横向きのコマでは、この髪型の後ろ・横から見た形を描く。'].join('\n');
}

const DIR_SHORT = (mid) => BACK_MOTIONS.has(mid) ? '背面' : SIDE_MOTIONS.has(mid) ? '右向き' : '正面';

function doc(id) {
  const d = COMPANION_DESIGNS[id];
  const fallen = d.kind === 'fallen';
  const mids = companionMotions(id);
  const total = mids.reduce((a, mid) => a + MOTIONS_BY_ID[mid].draw, 0);
  const L = [`# ドット絵の依頼文：${d.name}（${id}）`, '',
    `見た目の元：\`src/data/companionDesigns.js\`（この文は \`node tools/companion-prompts.mjs\` で作り直せる）。敵の女の子と同じ規格（**3.5頭身**・1コマ 64×96・全 ${mids.length} 種類 ${total} コマ・髪型 2 つ）。`, '',
    '## 使い方', '',
    `1. **1 つ目の髪型（${d.hair.a.label}）**から作る。下の文を、1 回に 1 つずつ ChatGPT に貼る。`,
    fallen
      ? `   - 最初に待機（idle）を作る。そのときは、堕ちる前の${COMPANION_DESIGNS[d.base].name}の待機の絵（\`work/${d.base}/a/idle.png\`）を添付する。2 枚目からは、できた待機の絵を添付する。`
      : '   - 最初に待機（idle）を作る（添付なし）。2 枚目からは、毎回その待機の絵を添付する。',
    `   - 保存先：\`work/${id}/a/<ファイル名>\``,
    `2. **2 つ目の髪型（${d.hair.b.label}）**は、1 つ目の同じポーズの絵を添付して、髪だけ描き変えてもらう。`,
    `   - 保存先：\`work/${id}/b/<ファイル名>\``,
    '3. 横に並べたコマが崩れたら、1 コマずつ縦長の画像で頼み、`walk_side_1.png` `walk_side_2.png` …の名前で保存する。',
    '4. 大きい絵のまま入れてよい（高さ 300px 前後がいちばんきれいに縮む）。',
    '5. 待機の絵ができたら、まず**3.5頭身の大人の女性に見えるか**を確かめる。頭が大きく見えたら「頭を少し小さく、頭の高さは身長の28%」と足す。',
    '6. 髪は緑で描いてもらう（ゲームの中で、選んだ髪の色に塗り替える）。エフェクトは描かせない（ゲームの中で付ける）。',
    `7. そろったら \`npm run sprite -- build ${id}\`。`, '', '---', '',
    `## 1 つ目の髪型：${d.hair.a.label}`, ''];
  mids.forEach((mid, i) => {
    const m = MOTIONS_BY_ID[mid];
    const att = mid === 'idle' ? (fallen ? `※堕ちる前の${COMPANION_DESIGNS[d.base].name}の待機の絵を添付` : '※添付なし') : '※待機の絵を添付';
    L.push(`### ${i + 1}. ${m.label} ${mid}（${m.draw}コマ・${DIR_SHORT(mid)}）→ \`${mid}.png\`　${att}`, '', '```', companionPrompt(id, mid), '```', '');
  });
  L.push(`## 2 つ目の髪型：${d.hair.b.label}`, '',
    `1 つ目の髪型の**同じポーズの絵**を添付して、次の文を貼る（${mids.length} 回。ファイル名は 1 つ目と同じ）。`, '',
    '```', companionStyle2Prompt(id), '```', '');
  return L.join('\n');
}

function writeAll() {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'girls', 'prompts', 'companions');
  fs.mkdirSync(root, { recursive: true });
  const rows = [];
  let all = 0;
  for (const id of Object.keys(COMPANION_DESIGNS)) {
    fs.writeFileSync(path.join(root, `${id}.md`), doc(id));
    const mids = companionMotions(id);
    const n = mids.reduce((a, mid) => a + MOTIONS_BY_ID[mid].draw, 0);
    all += n * 2;
    rows.push(`- [${COMPANION_DESIGNS[id].name}（${id}）](${id}.md)：${mids.length} 種類 ${n} コマ × 髪型 2 つ`);
  }
  fs.writeFileSync(path.join(root, 'README.md'), ['# ドット絵の依頼文：仲間と、堕ちた仲間', '',
    '2026-12-04。敵の女の子と同じ規格（3.5頭身・髪は緑で描いて色はゲームで塗り替える・髪型 2 つ）。`node tools/companion-prompts.mjs` で作り直せる。', '',
    '作る順番：僧侶ちゃん・魔法使いちゃん・武闘家ちゃん → 堕ちた子（堕ちる前の子の待機の絵を参考に使う）。', '',
    ...rows, '', `合計 ${all} コマ（髪型 2 つ分。2 つ目の髪型は、1 つ目の絵の髪を描き変えるだけ）。`, ''].join('\n'));
  console.log(`docs/girls/prompts/companions/ に ${rows.length} 人分を書きました（合計 ${all} コマ）`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) writeAll();
