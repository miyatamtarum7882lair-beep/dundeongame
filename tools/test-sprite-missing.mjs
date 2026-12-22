// File: tools/test-sprite-missing.mjs
// 2026-12-23：ドット絵の不足コマの一覧（tools/sprite-missing.mjs。npm run check:sprites）
//   数え方（髪型ごと・片方だけ・シートが無い・元の絵がある）／実際のシートと合う／不足があっても、失敗（終了コード 1）にしない
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { allCharacterIds, expectedMotions, findMissing, groupMissing, report, scanSprites, sheetsOf } from './sprite-missing.mjs';
import { ENEMIES } from '../src/data/enemies.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 1. 数え方
const TAGS = {
  'a.1': { idle: {}, bind_side: {}, bind_up: {} }, 'a.2': { idle: {} },   // a：髪型 2 だけ、拘束が無い
  'b.1': { idle: {} }, 'b.2': { idle: {} },                               // b：両方に無い
  c: { idle: {}, bind_side: {}, bind_up: {} }                             // c：そろっている
};
const r = findMissing({
  ids: ['a', 'b', 'c', 'd'],
  motionsOf: () => ['idle', 'bind_side', 'bind_up'],
  sheetsOf: (id) => (id === 'a' || id === 'b' ? [1, 2].map((k) => ({ sheet: `${id}.${k}`, dir: `${id}/${k}` })) : [{ sheet: id, dir: id }]),
  tagsOf: (sheet) => TAGS[sheet] ?? null,
  hasSource: (dir, motion) => dir === 'b/1' && motion === 'bind_up'
});
assert.equal(r.girls, 4);
assert.equal(r.sheets, 6);
assert.deepEqual(r.noSheet, ['d'], 'シートが無い子は、コマの不足でなく、別に数える');
assert.deepEqual(r.missing.map((m) => `${m.sheet}:${m.motion}`), ['a.2:bind_side', 'a.2:bind_up', 'b.1:bind_side', 'b.1:bind_up', 'b.2:bind_side', 'b.2:bind_up'], '片方の髪型だけの不足も拾う');
assert.deepEqual(r.missing.filter((m) => m.source).map((m) => `${m.sheet}:${m.motion}`), ['b.1:bind_up'], '元の絵が置いてあるコマ');

// 2. まとめ：足りない顔ぶれが同じコマは 1 行
const g = groupMissing(r.missing);
assert.equal(g.length, 1);
assert.deepEqual(g[0], { motions: ['bind_side', 'bind_up'], ids: ['a', 'b'], sheets: 3 });
assert.equal(groupMissing([...r.missing, { id: 'b', sheet: 'b.1', motion: 'idle' }]).length, 2, '顔ぶれがちがえば、分ける');
const text = report(r).join('\n');
assert.ok(text.includes('2 人・のべ 6 個') && text.includes('シートが無い：d') && text.includes('b.1 の bind_up'), text);
assert.ok(report({ girls: 1, sheets: 1, noSheet: [], missing: [] })[0].startsWith('不足コマ：なし'), 'そろったら「なし」');

// 3. 実際のシート：全員ぶん調べている・一覧に出たコマは、本当にシートに無い
const ids = allCharacterIds();
for (const e of ENEMIES) assert.ok(ids.includes(e.id), `${e.id} も調べる`);
for (const id of ['hero', 'priest', 'mage', 'monk', 'gyousyoumaid']) assert.ok(ids.includes(id), `${id} も調べる`);
assert.ok(!expectedMotions('gyousyoumaid').some((m) => m.startsWith('bind_')), '行商ちゃんは、だれも拘束しないので、拘束のコマは要らない');
const real = scanSprites();
assert.equal(real.sheets, ids.reduce((n, id) => n + sheetsOf(id).length, 0));
const tags = (sheet) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'assets', 'sprites', `${sheet}.json`), 'utf8')).tags;
for (const m of real.missing) assert.ok(!tags(m.sheet)[m.motion], `${m.sheet} に ${m.motion} は無い`);
const lacks = new Set(real.missing.map((m) => `${m.sheet}:${m.motion}`));
for (const id of ids) for (const { sheet } of sheetsOf(id)) {
  if (real.noSheet.includes(sheet)) continue;
  for (const m of expectedMotions(id)) assert.equal(Boolean(tags(sheet)[m]), !lacks.has(`${sheet}:${m}`), `${sheet} ${m}：取りこぼしが無い`);
}

// 4. 不足があっても、コマンドは成功で終わる（test:logic の流れを止めない）
const run = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'sprite-missing.mjs'), '--all'], { encoding: 'utf8' });
assert.equal(run.status, 0, run.stderr);
assert.ok(run.stdout.startsWith('不足コマ：'));
console.log(`sprite missing: ok（${real.girls} 人・シート ${real.sheets} 枚・不足 ${real.missing.length} 個）`);
