// File: tools/bind-docs.mjs
// 足りない拘束コマの依頼書（2026-12-23）：docs/girls/prompts/bind/ に、依頼文と見本の絵を書き出す。
//   参考パック（work/<ID>/pack/）は git に入れない決まりなので、リポジトリを見て絵を描く人（GPT など）からは見えない。
//   いま足りないコマ（npm run check:sprites と同じ数え方）の分だけを、パックと同じ作り方で、リポジトリに置く。
//   npm run bind-docs       … 作り直す。絵が届いて組み込んだら、もう一度流すと、その子の分は消える
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MOTIONS_BY_ID } from '../src/data/motions.js';
import { buildPack, isBindPack, writeSheetRow } from './sprite-pack.mjs';
import { scanSprites, sheetsOf } from './sprite-missing.mjs';
import { saveDir, spriteEntry } from './sprite-prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REL = 'docs/girls/prompts/bind';
const OUT = path.join(ROOT, REL);
const ORDER = ['bound', 'bind_side', 'bind_down', 'bind_up'];
/** はじめに 3 人で試す：つかまえ方（抱きしめる・ささやく・寄りかかる）が、ひとりずつ違う子 */
export const TRIAL = ['thiefChan', 'kissDevil', 'fallenDancer'];

/** 足りない拘束コマ → Map(ID → { motions, sheets })。主人公の bound が先 */
export function missingBinds(missing = scanSprites().missing) {
  const by = new Map();
  for (const m of missing) {
    if (!isBindPack(m.motion)) continue;
    const e = by.get(m.id) ?? { motions: new Set(), sheets: new Set() };
    e.motions.add(m.motion); e.sheets.add(m.sheet);
    by.set(m.id, e);
  }
  const rank = (id) => (id === 'hero' ? -2 : TRIAL.includes(id) ? -1 : 0);
  return new Map([...by].sort(([a], [b]) => rank(a) - rank(b)).map(([id, e]) => [id, { motions: ORDER.filter((x) => e.motions.has(x)), sheets: [...e.sheets] }]));
}

const slash = (p) => p.replace(/\\/g, '/');

async function main() {
  const list = missingBinds();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bind-docs-'));
  // 前に書き出した分だけを消す（このフォルダは、この道具だけが書く）
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'img', 'common'), { recursive: true });
  const common = new Map();   // 絵の中身 → 置いた名前（主人公・絵柄の見本は、みんな同じ絵なので 1 枚だけ置く）
  /** 見本の絵を置いて、OUT からの相対の場所を返す */
  async function put(file, id, mid) {
    const kind = { '1-self.png': 'self', '2-target.png': 'hero', '3-placement.png': 'place', '4-style.png': 'style' }[path.basename(file)] ?? path.basename(file, '.png');
    const raw = fs.readFileSync(file);
    const shared = kind === 'hero' || kind === 'style';
    const hash = crypto.createHash('md5').update(raw).digest('hex');
    if (shared && common.has(hash)) return common.get(hash);
    const rel = shared ? `img/common/${kind}-${hash.slice(0, 6)}.png` : `img/${id}/${mid}-${kind}.png`;
    if (shared) common.set(hash, rel);   // 書く前に覚える（何人か同時に作っている）
    fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true });
    await sharp(raw).png({ palette: true, colours: 256, dither: 0, compressionLevel: 9 }).toFile(path.join(OUT, rel));   // 256 色で足りる（依頼は 24 色以内）。リポジトリを重くしない
    return rel;
  }

  const rows = [];
  async function one(id, { motions, sheets }, at) {
    const entry = spriteEntry(id);
    const name = entry?.d?.name ?? id;
    const dirs = id === 'hero' ? ['hero/a'] : [saveDir(id, 'a'), ...(sheetsOf(id).length > 1 ? [saveDir(id, 'b')] : [])];
    const L = [`# 拘束コマの依頼文：${name}（${id}）`, '',
      '`npm run bind-docs` で作り直せる（手で直さない）。1 つの依頼で、絵を 1 枚だけ頼む。**見本の絵（下の表）を、必ずいっしょに見てもらう**。', '',
      `保存先：\`work/${dirs[0]}/<ファイル名>\` → そろったら \`npm run sprite -- build ${id}\``, ''];
    for (const mid of motions) {
      const m = MOTIONS_BY_ID[mid];
      const r = await buildPack({ id, motionId: mid, workDir: path.join(tmp, id), prompt: '', companion: entry?.kind === 'companion' });
      const placed = new Map();
      for (const n of r.attach) placed.set(n, await put(path.join(r.out, n), id, mid));
      let text = fs.readFileSync(path.join(r.out, 'prompt.txt'), 'utf8');
      text = text.replace(/^(\d+\. )(\S+?\.png)：/gm, (all, no, n) => (placed.has(n) ? `${no}${n}（リポジトリの ${REL}/${placed.get(n)}）：` : all));
      L.push(`## ${m.label} ${mid}（${m.draw}コマ）→ \`${mid}.png\``, '', '| 見本 | 絵 |', '|---|---|', ...[...placed].map(([n, rel]) => `| ${n} | ![${n}](${rel}) |`), '', '```', text, '```', '');
    }
    if (dirs.length > 1) {
      const b = path.join(tmp, id, 'b-self.png');
      const second = sheetsOf(id).map((s) => s.sheet).find((s) => s === saveDir(id, 'b').replace('/', '.'));
      if (second && await writeSheetRow(b, second, ['walk_side', 'walk_up'])) {
        L.push('## 2 つ目の髪型', '', `上でできた絵と、下の見本（2 つ目の髪型）を見せて、**髪だけ**描き変えてもらう。ポーズ・体の大きさ・足の高さ・コマの並びは、1 ドットも変えない。保存先：\`work/${dirs[1]}/\`（ファイル名は同じ）`, '',
          `![2 つ目の髪型](${await put(b, id, 'all')})`, '');
      }
    }
    fs.writeFileSync(path.join(OUT, `${id}.md`), L.join('\n'));
    rows[at] = { id, name, group: entry?.group ?? 'cast', text: `- [${name}（${id}）](${id}.md)：${motions.join('・')}${sheets.length > 1 ? `・髪型 ${sheets.length} つ` : ''}` };
  }
  const jobs = [...list].map(([id, e], at) => () => one(id, e, at));
  await Promise.all(Array.from({ length: 8 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j(); }));   // 8 人ずつ、同時に
  const hero = rows.filter((r) => r.id === 'hero'), trial = rows.filter((r) => TRIAL.includes(r.id)), rest = rows.filter((r) => r.id !== 'hero' && !TRIAL.includes(r.id));
  const R = ['# 足りない拘束コマの依頼文', '', '`npm run bind-docs` で作り直せる（手で直さない）。いま絵が無いコマの分だけを出している。絵が届いて組み込んだら、もう一度流すと、その子の分は消える。', '',
    '**絵を描くときは、このフォルダの依頼文と見本だけを使う。** 前に渡した参考パックは使わない（主人公の見本が小さい・大きさの倍率が違うものがある）。', '',
    '**女の子の絵は、描き直す予定（2026-12-27。[立ち姿の依頼文](../idle-pose/README.md)）。** 女の子の拘束コマは、その子の新しい絵を組み込んで、`npm run bind-docs` で見本を作り直してから頼む（前の絵を見本にすると、髪型と顔の大きさが食い違う）。主人公の分は、先に頼んでよい。', '',
    '## 頼みかた', '', '1. その子の .md を開き、コマごとの依頼文を 1 つずつ頼む（1 回に絵 1 枚）。', '2. 見本の絵（self・hero・place・style）も、いっしょに見てもらう。依頼文だけでは、大きさと位置が合わない。',
    '3. できた絵は `work/<ID>/<髪型>/<コマ>.png` に置いて、`npm run sprite -- build <ID>`。大きさは、1 コマが横 216×縦 324 ピクセル（2 コマの絵は 432×324）。64×96 などの小さい絵で届いたら、この大きさで描き直してもらう。', '4. `npm run check:sprites` で、足りないコマが減ったのを確かめて、`npm run bind-docs` を流す。', ''];
  if (hero.length) R.push('## 1. はじめに：主人公のつかまった姿', '', 'いまは、被弾の絵（hit）で代わりに出している。1 枚で、すべての拘束の場面に効く。', '', ...hero.map((r) => r.text), '');
  if (trial.length) R.push('## 2. つぎに：3 人で試す', '', 'つかまえ方が、ひとりずつ違う 3 人。ゲームに入れて、位置と大きさを確かめてから、残りへ進む。', '', ...trial.map((r) => r.text), '');
  if (rest.length) {
    R.push('## 3. 残り', '');
    for (const g of [...new Set(rest.map((r) => r.group))]) R.push(`### ${g}`, '', ...rest.filter((r) => r.group === g).map((r) => r.text), '');
  }
  if (!rows.length) { R.push('いま足りない拘束コマは、ありません。', ''); fs.rmSync(path.join(OUT, 'img'), { recursive: true, force: true }); }
  fs.writeFileSync(path.join(OUT, 'README.md'), R.join('\n'));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`拘束コマの依頼文：${rows.length} 人ぶんを ${REL}/ に書き出しました`);
}

if (process.argv[1] && slash(path.resolve(process.argv[1])) === slash(fileURLToPath(import.meta.url))) await main();
