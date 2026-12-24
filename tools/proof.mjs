// File: tools/proof.mjs
// 撮り直せる確認（2026-12-21）：決まった場面を、決まった時刻に撮る。直す前と後で、同じコマを比べる。くわしくは docs/proof.md
//   npm run proof                         … 全部の場面を撮る（work/proof/now/）
//   npm run proof -- pad seal             … 場面を選ぶ
//   npm run proof -- --list               … 場面の一覧
//   npm run proof -- --save before        … 撮って、work/proof/before/ に取っておく（直す前に）
//   npm run proof -- --diff before        … 撮って、before と比べる（直したあとに）。変わったコマは、並べた絵を diff/ に書く
//   npm run proof -- --twice              … 同じ場面を 2 回撮って、同じ絵になるか確かめる（場面を足したとき）
//   --seed 数・--out フォルダ・--vport 数・--cport 数（ポートは、言わなければ、空きを探す）
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { launch } from './proof/harness.mjs';
import { SCENES } from './proof/scenes.mjs';

const args = process.argv.slice(2);
const FLAGS = new Set(['--save', '--diff', '--seed', '--vport', '--cport', '--out']);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const has = (n) => args.includes(`--${n}`);
const ids = args.filter((a, i) => !a.startsWith('--') && !FLAGS.has(args[i - 1]));
const ROOT = opt('out', 'work/proof');

if (has('list')) {
  for (const s of SCENES) console.log(`${s.id.padEnd(10)} ${s.title}`);
  process.exit(0);
}
const unknown = ids.filter((id) => !SCENES.some((s) => s.id === id));
if (unknown.length) { console.error(`そんな場面は無い：${unknown.join('・')}（--list で一覧）`); process.exit(2); }
const scenes = ids.length ? SCENES.filter((s) => ids.includes(s.id)) : SCENES;
const label = opt('save', 'now');
const outDir = path.join(ROOT, label);
const seed = Number(opt('seed', 1));

/** 2 枚の絵のちがい：ちがう画素の割合（0〜1）。大きさがちがえば 1 */
async function diffOf(a, b) {
  const [A, B] = await Promise.all([a, b].map((f) => sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
  if (A.info.width !== B.info.width || A.info.height !== B.info.height) return 1;
  let n = 0;
  for (let i = 0; i < A.data.length; i += 4) if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 24) n++;
  return n / (A.data.length / 4);
}
/** 絵を並べた 1 枚（cols 列。下に名前は入れない：並びは、撮った順） */
async function sheet(files, out, cols = 4, cellW = 480) {
  if (!files.length) return;
  const metas = await Promise.all(files.map((f) => sharp(f).metadata()));
  const cellH = Math.max(...metas.map((m) => Math.round(cellW * m.height / m.width)));
  const tiles = await Promise.all(files.map((f) => sharp(f).resize(cellW, cellH, { fit: 'contain', background: '#000' }).toBuffer()));
  const c = Math.min(cols, tiles.length);
  await sharp({ create: { width: cellW * c, height: cellH * Math.ceil(tiles.length / c), channels: 3, background: '#000' } })
    .composite(tiles.map((b, i) => ({ input: b, left: (i % c) * cellW, top: Math.floor(i / c) * cellH }))).jpeg({ quality: 85 }).toFile(out);
}

if (opt('diff', null)) fs.rmSync(path.join(outDir, 'diff'), { recursive: true, force: true });   // 前に比べたときの絵を残さない
const game = await launch({ vitePort: Number(opt('vport', 0)), cdpPort: Number(opt('cport', 0)) });   // 0：空いているポートを探す
const report = [];
let bad = 0;
try {
  for (const s of scenes) {
    const dir = path.join(outDir, s.id);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const before = game.problems.length;
    const t0 = Date.now();
    const p = await game.open({ seed, stage: s.stage === undefined ? 'dungeon' : s.stage, outDir: dir, clip: s.clip, scale: s.scale ?? 0.5 });
    await s.run(p);
    const errs = game.problems.slice(before);
    await sheet(p.shots.map((x) => x.file), path.join(outDir, `${s.id}.jpg`));
    const row = { id: s.id, title: s.title, shots: p.shots.length, sec: ((Date.now() - t0) / 1000).toFixed(1), errs, changed: [] };
    // 2 回撮って、同じか
    if (has('twice')) {
      const dir2 = path.join(outDir, `${s.id}__2`);
      fs.rmSync(dir2, { recursive: true, force: true });
      fs.mkdirSync(dir2, { recursive: true });
      const p2 = await game.open({ seed, stage: s.stage === undefined ? 'dungeon' : s.stage, outDir: dir2, clip: s.clip, scale: s.scale ?? 0.5 });
      await s.run(p2);
      for (const x of p.shots) {
        const other = path.join(dir2, path.basename(x.file));
        const d = fs.existsSync(other) ? await diffOf(x.file, other) : 1;
        if (d > 0.002) row.changed.push({ name: x.name, d });
      }
      row.twice = true;
    }
    // 取っておいた絵と比べる
    const base = opt('diff', null);
    if (base) {
      const baseDir = path.join(ROOT, base, s.id);
      const diffDir = path.join(outDir, 'diff');
      fs.mkdirSync(diffDir, { recursive: true });
      if (!fs.existsSync(baseDir)) row.noBase = true;
      else for (const x of p.shots) {
        const other = path.join(baseDir, path.basename(x.file));
        const d = fs.existsSync(other) ? await diffOf(other, x.file) : 1;
        if (d > 0.002) {
          row.changed.push({ name: x.name, d });
          if (fs.existsSync(other)) await sheet([other, x.file], path.join(diffDir, `${s.id}_${x.name}.jpg`), 2, 640);   // 左：前・右：いま
        }
      }
    }
    report.push(row);
  }
} finally {
  await game.close();
}

console.log(`\n撮り直せる確認：${path.resolve(outDir)}（種 ${seed}）`);
for (const r of report) {
  const mark = r.errs.length ? '✗' : '・';
  let tail = '';
  if (r.noBase) tail = '　比べる相手が無い';
  else if (r.twice) tail = r.changed.length ? `　2 回目とちがう ${r.changed.length} 枚：${r.changed.map((c) => `${c.name}(${(c.d * 100).toFixed(1)}%)`).join(' ')}` : '　2 回とも同じ';
  else if (opt('diff', null)) tail = r.changed.length ? `　変わった ${r.changed.length} 枚：${r.changed.map((c) => `${c.name}(${(c.d * 100).toFixed(1)}%)`).join(' ')}` : '　変わっていない';
  console.log(`${mark} ${r.id.padEnd(8)} ${String(r.shots).padStart(2)} 枚 ${r.sec.padStart(5)} 秒　${r.title}${tail}`);
  for (const e of r.errs.slice(0, 5)) { console.log(`    ✗ ${e.kind}: ${e.text}`); bad++; }
}
console.log(`一覧の絵：${path.resolve(outDir)}${path.sep}<場面>.jpg`);
if (bad) process.exitCode = 1;
