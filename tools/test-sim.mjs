// シミュレーター（tools/simulate.mjs）が最後まで動くか（2回だけ）
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
const out = execFileSync(process.execPath, [path.join(import.meta.dirname, 'simulate.mjs'), '--runs', '2', '--seed', '3', '--minutes', '6'], { encoding: 'utf8' });
assert.ok(out.includes('シミュレーション：2回'), out);
assert.ok(/クリア \d+%/.test(out));
console.log('simulator: ok');
