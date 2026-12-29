// File: tools/test-layers.mjs
// ソースの層の決まり（2026-12-29。AGENTS.md「コードの決まり」）：計算の側（core・data・dungeon・battle）は、画面の側（ui・app）を取り込まない
//   画面が無くても、戦闘と地形だけで動く（自動プレイ・テスト）ため。計算だけの部品を ui に置いたら、data か battle へ移す（例：data/webLayout.js）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
const bad = [];
let n = 0;
for (const layer of ['core', 'data', 'dungeon', 'battle']) {
  for (const f of walk(path.join(SRC, layer))) {
    n += 1;
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"](\.[^'"]+)['"]/g)) {
      const to = path.relative(SRC, path.resolve(path.dirname(f), m[1])).split(path.sep)[0];
      if (to === 'ui' || to === 'app') bad.push(`${path.relative(SRC, f)} → ${m[1]}`);
    }
  }
}
assert.deepEqual(bad, [], '計算の側から、画面の側を取り込まない');
assert.ok(n > 300, `見たファイル ${n}`);
console.log(`layers: ok（${n} ファイル）`);
