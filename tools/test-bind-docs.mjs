// File: tools/test-bind-docs.mjs
// 2026-12-23：足りない拘束コマの依頼書（tools/bind-docs.mjs → docs/girls/prompts/bind/）：足りない子の分がそろっている・見本の絵の場所が合っている・見本の倍率がそろう
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRIAL, missingBinds } from './bind-docs.mjs';
import { rowScale } from './sprite-pack.mjs';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'girls', 'prompts', 'bind');
const read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');

// 1. いま足りないコマは、どれも依頼書がある
const again = '（npm run bind-docs で作り直す）';
const readme = read('README.md');
for (const [id, { motions }] of missingBinds()) {
  assert.ok(fs.existsSync(path.join(DIR, `${id}.md`)), `${id} の依頼書が無い${again}`);
  const t = read(`${id}.md`);
  for (const m of motions) assert.ok(t.includes(`\`${m}.png\``), `${id} の ${m} が無い${again}`);
  assert.ok(readme.includes(`(${id}.md)`), `一覧に ${id} が無い${again}`);
}
// 2. 書いてある絵の場所に、絵がある（表のリンクと、依頼文の中の「リポジトリの …」の両方）
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.md') && x !== 'README.md')) {
  const t = read(f);
  const links = [...t.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]);
  const inText = [...t.matchAll(/リポジトリの docs\/girls\/prompts\/bind\/([^）]+)）/g)].map((m) => m[1]);
  assert.ok(links.length && inText.length, f);
  for (const p of [...links, ...inText]) assert.ok(fs.existsSync(path.join(DIR, p)), `${f}：${p} が無い`);
  assert.ok(!/work\/[^/\s]+\/pack/.test(t), `${f}：リポジトリに無い場所（work/ のパック）を案内しない`);
}
// 3. 並び：主人公 → 試しの 3 人 → 残り。まとめて足りなくても、コマの順はいつも同じ
const fake = ['zzz', TRIAL[1], 'hero'].flatMap((id) => (id === 'hero' ? ['bound'] : ['bind_up', 'bind_side', 'bind_down']).map((motion) => ({ id, sheet: `${id}.a`, motion })));
const m = missingBinds([...fake, { id: 'zzz', sheet: 'zzz.a', motion: 'skill_clone' }]);
assert.deepEqual([...m.keys()], ['hero', TRIAL[1], 'zzz']);
assert.deepEqual(m.get('zzz').motions, ['bind_side', 'bind_down', 'bind_up'], '拘束のほかのコマは入れない');
// 4. 見本の倍率：元の絵の大きさが違っても、立ち姿がほぼ同じ高さに写る
const shown = [92, 186, 203, 215, 286, 310].map((h) => h * rowScale({ h }));
assert.ok(Math.max(...shown) / Math.min(...shown) < 1.25, `立ち姿の高さ：${shown.join('・')}`);
console.log('bind docs: ok');
