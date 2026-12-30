// File: tools/check.mjs
// 作業の終わりの確かめを、1 つの命令で（2026-12-29）。だれが作業しても、同じ物を流すため。
//   npm run check            … 名前・ドット絵の不足・テスト全部・ビルド → 実際の起動（ブラウザ 3 つに分けて同時に）
//   npm run check -- --no-smoke  … 起動の確かめを飛ばす（ブラウザが使えない所で）
//   npm run check -- --one   … ブラウザを 1 つずつ（ほかの重い物が動いているとき）
//   npm run check:quick      … 変えたファイルに関係するテストだけ（取り込みをたどって選ぶ）
//   ビルドは tools/out/check/dist に出す（dist は触らない）。最後に、流した物と結果の表を出す（報告にそのまま貼れる）
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const has = (n) => args.includes(`--${n}`);
const OUT = path.join(ROOT, 'tools/out/check');
fs.mkdirSync(OUT, { recursive: true });
const rows = [];

/** 1 つ流す。出力は tools/out/check/<名前>.txt へ。戻り値：通ったか */
function run(name, script, more = []) {
  const t0 = Date.now();
  return new Promise((ok) => {
    const c = spawn(process.execPath, [script, ...more], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { out += d; });
    c.on('close', (code) => {
      fs.writeFileSync(path.join(OUT, `${name}.txt`), out);
      const sec = Math.round((Date.now() - t0) / 1000);
      rows.push({ 確かめ: name, 結果: code === 0 ? '通った' : '落ちた', 秒: sec });
      console.log(`${code === 0 ? '通った' : '落ちた'}　${name}（${sec} 秒）`);
      if (code !== 0) console.log(out.trimEnd().split('\n').slice(-25).map((l) => `  ${l}`).join('\n'));
      ok(code === 0);
    });
  });
}

/** 変えたファイル（git が知っている物と、新しいコード） */
function changedFiles() {
  const git = (...a) => execFileSync('git', ['-C', ROOT, '-c', 'core.quotepath=off', ...a], { encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter(Boolean);
  return new Set([...git('diff', '--name-only', '-z', 'HEAD'), ...git('ls-files', '-z', '--others', '--exclude-standard', '--', 'src', 'tools')]);
}
/** テストごとに、取り込みをたどって、変えたファイルに届くかを見る */
function relatedTests(changed) {
  const cache = new Map();
  const importsOf = (f) => {
    if (cache.has(f)) return cache.get(f);
    let s = '';
    try { s = fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch { /* 消えたファイル */ }
    const list = [...s.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)].map((m) => path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1])));
    cache.set(f, list);
    return list;
  };
  const tests = fs.readdirSync(path.join(ROOT, 'tools')).filter((f) => /^test-.*\.mjs$/.test(f) && !['test-sim.mjs', 'test-seed.mjs'].includes(f));
  return tests.filter((t) => {
    const seen = new Set([`tools/${t}`]);
    const queue = [`tools/${t}`];
    for (let f = queue.shift(); f; f = queue.shift()) {
      if (changed.has(f)) return true;
      for (const n of importsOf(f)) if (!seen.has(n)) { seen.add(n); queue.push(n); }
    }
    return false;
  });
}

const t0 = Date.now();
if (has('quick')) {
  const changed = changedFiles();
  const code = [...changed].filter((f) => /^(src|tools)\//.test(f));
  const tests = [...new Set([...relatedTests(new Set(code)), 'test-text-files.mjs'])];
  console.log(`変えたコード ${code.length} ファイル・関係するテスト ${tests.length} 本`);
  await Promise.all([run('名前', 'tools/check-free-names.mjs'), run('関係するテスト', 'tools/run-tests.mjs', ['--files', tests.join(','), '--jobs', '5'])]);
} else {
  await Promise.all([run('名前', 'tools/check-free-names.mjs'), run('ドット絵の不足', 'tools/sprite-missing.mjs'), run('テスト', 'tools/run-tests.mjs', ['--jobs', '5'])]);
  await run('ビルド', 'node_modules/vite/bin/vite.js', ['build', '--outDir', 'tools/out/check/dist', '--emptyOutDir', '--logLevel', 'warn']);
  if (!has('no-smoke')) {
    const smoke = (tag, more) => () => run(`起動 ${tag}`, 'tools/smoke-browser.mjs', [...more, '--out', `tools/out/check/smoke-${tag}`]);
    const parts = [
      smoke('1', ['--stages', 'dungeon,meadow']),
      smoke('2', ['--no-companions', '--no-rite', '--stages', 'district,mansion,brothel']),
      smoke('3', ['--no-companions', '--no-rite', '--stages', 'east,academy,lagoon'])
    ];
    if (has('one')) for (const p of parts) await p(); else await Promise.all(parts.map((p) => p()));
  }
}
console.table(rows);
console.log(`合計 ${Math.round((Date.now() - t0) / 1000)} 秒。くわしい出力は tools/out/check/${has('no-smoke') ? '（起動の確かめは飛ばした）' : ''}`);
process.exitCode = rows.every((r) => r.結果 === '通った') ? 0 : 1;
