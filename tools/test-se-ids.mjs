// 効果音の ID（2026-12-11）：コードで鳴らしている SE の ID が、すべて data/seTable.js にあり、その合成音（synth）もある
//   無い ID は、鳴らすときに警告だけ出て、無音になる（気づきにくい）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

globalThis.window ??= { addEventListener() {} };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { SE_TABLE } = await import('../src/data/seTable.js');
const { SYNTH } = await import('../src/core/audio.js');

// 1) 表の合成音が、すべてある
const noSynth = Object.entries(SE_TABLE).filter(([, d]) => d.synth && !SYNTH[d.synth]).map(([k, d]) => `${k} → ${d.synth}`);
assert.deepEqual(noSynth, [], `合成音の無い SE：${noSynth.join(', ')}`);

// 2) コードで文字のまま書いた SE の ID が、表にある
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
const RES = [
  /playSE\??\.?\(\s*'([A-Za-z0-9_]+)'/g,
  /playSe\??\.?\(\s*'([A-Za-z0-9_]+)'/g,
  /emit\('se',\s*\{\s*id:\s*'([A-Za-z0-9_]+)'/g
];
const missing = [];
for (const f of walk(path.join(ROOT, 'src'))) {
  const s = fs.readFileSync(f, 'utf8');
  for (const re of RES) for (const m of s.matchAll(re)) if (!SE_TABLE[m[1]]) missing.push(`${path.relative(ROOT, f)}: ${m[1]}`);
}
assert.deepEqual(missing, [], `表に無い SE：\n${missing.join('\n')}`);

// 3) 2026-12-11 に足した画面の音
for (const id of ['uiClose', 'uiTab', 'uiDeny', 'uiRow', 'growTick', 'uiGain', 'floorArrive', 'stairsFound', 'uiArm', 'uiUnlock', 'floorTheme', 'doorCreak', 'watchedShame']) {
  assert.ok(SE_TABLE[id] && SYNTH[id], `${id} がある`);
}
console.log('test-se-ids: ok');
