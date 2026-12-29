// File: tools/run-tests.mjs
// ロジックのテストを、まとめて流す（2026-11-27）。tools/test-*.mjs をすべて（SKIP を除く）。
//   ・並べて流し、最後に「通った・落ちた」の一覧を出す（1 本落ちても、残りも流す）
//   ・落ちたテストは、出力の最後のほうを見せる
//
//   npm run test:logic                       … すべて
//   npm run test:logic -- --only thief,stage … 名前にその文字を含むものだけ（, で複数）
//   npm run test:logic -- --files test-a.mjs,test-b.mjs … 名前がちょうど同じものだけ（tools/check.mjs から）
//   npm run test:logic -- --repeat 5         … 5 回くり返す（たまに落ちるテストを探す）
//   npm run test:logic -- --jobs 1           … 1 本ずつ（既定は CPU の数 − 1、最大 6）
//   npm run test:logic -- --only x --seed 42 … 乱数の種を決めて流す（落ちたときに出る種で、同じに落とせる。2026-12-22）
//   npm run test:logic -- --only x --seeds 1-200 … 種を 1〜200 と変えて流して、落ちる種を探す
//   種を言わなければ、1 本ごとに、でたらめな種を選ぶ（落ちたら、その種を出す）
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// 時間がかかる・別に流すもの
const SKIP = new Set(['test-sim.mjs', 'test-seed.mjs']);   // test-seed.mjs は、テストでなく、乱数の種を決める前置き（--import）

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? def : args[i + 1];
};
const only = String(opt('only', '')).split(',').map((s) => s.trim()).filter(Boolean);
const exact = opt('files', null) == null ? null : new Set(String(opt('files', '')).split(','));
const repeat = Math.max(1, Number(opt('repeat', 1)));
const jobs = Math.max(1, Number(opt('jobs', Math.min(6, Math.max(1, os.cpus().length - 1)))));
const fixedSeed = opt('seed', null);
const seedRange = (() => { const r = opt('seeds', null); if (!r) return null; const [a, b] = r.split('-').map(Number); return Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i); })();
const pickSeed = () => (fixedSeed != null ? Number(fixedSeed) : 1 + Math.floor(Math.random() * 2147483646));

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(dir)
  .filter((f) => /^test-.*\.mjs$/.test(f) && !SKIP.has(f))
  .filter((f) => !exact || exact.has(f))
  .filter((f) => !only.length || only.some((o) => f.includes(o)))
  .sort();
if (!files.length) {
  console.error('流すテストが無い');
  process.exit(1);
}

const SEED_HOOK = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), 'test-seed.mjs')).href;
function runOne(file, seed = pickSeed()) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, ['--import', SEED_HOOK, path.join(dir, file)], { cwd: path.dirname(dir), stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TEST_SEED: String(seed) } });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => resolve({ file, seed, ok: code === 0, ms: Date.now() - t0, out }));
  });
}

async function runAll() {
  const queue = seedRange ? files.flatMap((f) => seedRange.map((seed) => [f, seed])) : files.map((f) => [f]);
  const results = [];
  const worker = async () => {
    while (queue.length) {
      const [f, seed] = queue.shift();
      const r = await runOne(f, seed);
      results.push(r);
      process.stdout.write(r.ok ? '.' : 'F');
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, worker));
  process.stdout.write('\n');
  return results;
}

const t0 = Date.now();
const failCount = {};
const failSeeds = {};   // 落ちた種（2026-12-22）
const runCount = {};
let lastFails = [];
for (let k = 0; k < repeat; k++) {
  if (repeat > 1) process.stdout.write(`${k + 1}/${repeat} 回目 `);
  const results = await runAll();
  const fails = results.filter((r) => !r.ok);
  for (const r of fails) { failCount[r.file] = (failCount[r.file] ?? 0) + 1; (failSeeds[r.file] ??= []).push(r.seed); }
  if (seedRange) for (const r of results) runCount[r.file] = (runCount[r.file] ?? 0) + 1;
  if (fails.length) lastFails = fails;
}

const total = (seedRange ? files.length * seedRange.length : files.length) * repeat;
const failed = Object.values(failCount).reduce((a, b) => a + b, 0);
for (const r of lastFails) {
  console.log(`\n✗ ${r.file}（種 ${r.seed}：npm run test:logic -- --only ${r.file.replace(/\.mjs$/, '')} --seed ${r.seed}）`);
  const lines = r.out.trim().split('\n');
  console.log(lines.slice(-18).map((l) => `  ${l}`).join('\n'));
}
console.log(`\nテスト ${files.length} 本${seedRange ? ` × 種 ${seedRange.length}` : ''}${repeat > 1 ? ` × ${repeat} 回` : ''}：通った ${total - failed}・落ちた ${failed}（${((Date.now() - t0) / 1000).toFixed(1)} 秒）`);
if (failed) {
  console.log('落ちたもの：' + Object.entries(failCount).map(([f, n]) => `${f}${repeat > 1 || seedRange ? `（${n} 回${seedRange ? ` / ${runCount[f]}` : ''}）` : ''}`).join('・'));
  for (const [f, ss] of Object.entries(failSeeds)) console.log(`  ${f} の種：${ss.slice(0, 20).join(' ')}${ss.length > 20 ? ' …' : ''}`);
  process.exit(1);
}
