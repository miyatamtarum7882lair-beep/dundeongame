// ブラウザ本体を使わず、一時プロファイルの所有範囲と終了時の片付けを確かめる。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { browserRun } from './browser-run.mjs';

const first = browserRun('mdcheck-');
const second = browserRun('mdproof-');
try {
  const cache = path.join(first.profile, 'Default', 'Cache');
  fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(path.join(cache, 'sample'), 'test');
  const child = await first.start(process.execPath, ['-e', 'setInterval(()=>{}, 1000)'], { stdio: 'ignore' });
  await Promise.all([first.close(), first.close()]);
  assert.ok(child.exitCode !== null || child.signalCode !== null);
  assert.ok(!fs.existsSync(first.profile));
  assert.ok(fs.existsSync(second.profile));
  await assert.rejects(second.start(path.join(second.profile, 'missing.exe'), []), { code: 'ENOENT' });
} finally {
  await first.close();
  await second.close();
}
assert.ok(!fs.existsSync(second.profile));

// ロックが 1 回分の待ち（約 7 秒）より長く残っても、待って片付ける（Windows は、作業フォルダにしているプロセスがいると消せない）。
if (process.platform === 'win32') {
  const busy = browserRun('mdproof-');
  const holder = spawn(process.execPath, ['-e', 'console.log(1); setTimeout(()=>{}, 12000)'], { cwd: busy.profile, stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise(resolve => holder.stdout.once('data', resolve));   // 動き出して、フォルダをつかんでから
  await busy.close();
  assert.ok(!fs.existsSync(busy.profile), '長いロックのあとも片付く');
  assert.ok(!process.exitCode, '片付いたら、失敗にしない');
}

// process.exit や Ctrl+C では、非同期の finally が走らなくても片付く。
for (const end of ['process.exit(17)', "process.emit('SIGINT')"]) {
  const src = `import { browserRun } from ${JSON.stringify(new URL('./browser-run.mjs', import.meta.url).href)};
    const run = browserRun('mdungeon-smoke-');
    console.log(run.profile);
    ${end};`;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', src], { encoding: 'utf8' });
  assert.equal(result.status, end.includes('SIGINT') ? 130 : 17, result.stderr);
  const profile = result.stdout.trim();
  assert.match(path.basename(profile), /^mdungeon-smoke-[\w-]{6}$/);
  assert.ok(!fs.existsSync(profile));
}
console.log('browser-run: ok');
