// File: tools/run-tests.mjs
// ロジックのテストを、まとめて流す（2026-11-27）。tools/test-*.mjs をすべて（SKIP を除く）。
//   ・並べて流し、最後に「通った・落ちた」の一覧を出す（1 本落ちても、残りも流す）
//   ・落ちたテストは、出力の最後のほうを見せる
//
//   npm run test:logic                       … すべて
//   npm run test:logic -- --only thief,stage … 名前にその文字を含むものだけ（, で複数）
//   npm run test:logic -- --repeat 5         … 5 回くり返す（たまに落ちるテストを探す）
//   npm run test:logic -- --jobs 1           … 1 本ずつ（既定は CPU の数 − 1、最大 6）
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 時間がかかる・別に流すもの
const SKIP = new Set(['test-sim.mjs']);

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? def : args[i + 1];
};
const only = String(opt('only', '')).split(',').map((s) => s.trim()).filter(Boolean);
const repeat = Math.max(1, Number(opt('repeat', 1)));
const jobs = Math.max(1, Number(opt('jobs', Math.min(6, Math.max(1, os.cpus().length - 1)))));

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(dir)
  .filter((f) => /^test-.*\.mjs$/.test(f) && !SKIP.has(f))
  .filter((f) => !only.length || only.some((o) => f.includes(o)))
  .sort();
if (!files.length) {
  console.error('流すテストが無い');
  process.exit(1);
}

function runOne(file) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, [path.join(dir, file)], { cwd: path.dirname(dir), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => resolve({ file, ok: code === 0, ms: Date.now() - t0, out }));
  });
}

async function runAll() {
  const queue = [...files];
  const results = [];
  const worker = async () => {
    while (queue.length) {
      const f = queue.shift();
      const r = await runOne(f);
      results.push(r);
      process.stdout.write(r.ok ? '.' : 'F');
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs, files.length) }, worker));
  process.stdout.write('\n');
  return results;
}

const t0 = Date.now();
const failCount = {};
let lastFails = [];
for (let k = 0; k < repeat; k++) {
  if (repeat > 1) process.stdout.write(`${k + 1}/${repeat} 回目 `);
  const results = await runAll();
  const fails = results.filter((r) => !r.ok);
  for (const r of fails) failCount[r.file] = (failCount[r.file] ?? 0) + 1;
  if (fails.length) lastFails = fails;
}

const total = files.length * repeat;
const failed = Object.values(failCount).reduce((a, b) => a + b, 0);
for (const r of lastFails) {
  console.log(`\n✗ ${r.file}`);
  const lines = r.out.trim().split('\n');
  console.log(lines.slice(-18).map((l) => `  ${l}`).join('\n'));
}
console.log(`\nテスト ${files.length} 本${repeat > 1 ? ` × ${repeat} 回` : ''}：通った ${total - failed}・落ちた ${failed}（${((Date.now() - t0) / 1000).toFixed(1)} 秒）`);
if (failed) {
  console.log('落ちたもの：' + Object.entries(failCount).map(([f, n]) => `${f}${repeat > 1 ? `（${n} 回）` : ''}`).join('・'));
  process.exit(1);
}
