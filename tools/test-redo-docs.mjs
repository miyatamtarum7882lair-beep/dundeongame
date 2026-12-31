// File: tools/test-redo-docs.mjs
// 描き直しの依頼書（2026-12-28。tools/redo-docs.mjs）：頼むコマの全部に、依頼文・見本の絵・保存先がある。元絵（work/）が無くても流せる
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MOTIONS_BY_ID } from '../src/data/motions.js';
import { ITEMS, REL, imageOf, redoPrompt } from './redo-docs.mjs';
import { stylesOf } from './walk8-docs.mjs';

const DIR = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), REL), readme = fs.readFileSync(path.join(DIR, 'README.md'), 'utf8');
const BODY = /谷間|おっぱい|お尻|むちむち|むっちり|色っぽ|太もも|爆乳|誘惑|エロ|性的|頬[^。、）」\n]{0,12}(赤|染)/;   // 体つき・色気の説明は書かない
const files = new Set();
for (const it of ITEMS) {
  const name = `${it.id} ${it.dir} ${it.file}`, to = `work/${it.id}/${it.dir}/${it.file}`, doc = fs.readFileSync(path.join(DIR, `${it.id}.md`), 'utf8');
  assert.ok(!files.has(to), `${name}：同じ絵を 2 回頼まない`); files.add(to);
  assert.ok(stylesOf(it.id).some((s) => s.dir === `${it.id}/${it.dir}`), `${name}：髪型の置き場所`);
  const [, mid, , k] = it.file.match(/^(\w+?)(_(\d))?\.png$/), m = MOTIONS_BY_ID[mid]; assert.ok(m, `${name}：モーション`);
  assert.equal(it.frames, k ? 1 : m.draw, `${name}：コマの数`); if (k) assert.ok(k <= m.layout.length, `${name}：コマの番号`);
  const box = doc.split(`→ \`${to}\``)[1]?.match(/は (\d+) 行目、足の裏は (\d+) 行目/)?.slice(1).map(Number); if (!it.edit) assert.ok(box && box[0] > 10 && box[0] < 70 && box[1] > 268 && box[1] < 285, `${name}：大きさの行 ${box}`);
  else assert.ok(doc.includes('1-now.png') && it.lines.length && it.keep.length && (it.base === (mid !== 'idle')) && (!it.base || ITEMS.findIndex((o) => o.id === it.id && o.dir === it.dir && o.file === 'idle.png') < ITEMS.indexOf(it)), `${name}：一部だけの直しは、待機を先に頼む`);
  const p = redoPrompt(it, box); assert.ok(doc.includes(p) && readme.includes(to), `${name}：依頼書が古い（node tools/redo-docs.mjs で作り直す）`);
  assert.ok(p.includes(`横${216 * it.frames}×縦324ピクセル`) && p.includes('大人の女性（成人）') && p.includes('服は、きちんと着たまま') && !/undefined|null|NaN|。。/.test(p), `${name}：決まり`);
  assert.ok(!BODY.test(p), `${name}：${p.match(BODY)?.[0]}`);
  const img = await sharp(path.join(DIR, imageOf(it))).metadata(); assert.deepEqual([img.width, img.height], [216 * it.refs.length, 324], `${name}：見本の絵`);
}
// 頼むコマが無いときも、依頼文の決まりは、見本の 1 件で確かめる
const sample = redoPrompt({ part: 2, id: 'thiefChan', dir: 'twin_tail', file: 'attack_up.png', frames: 2, title: '後ろ向きの攻撃', why: '見本', refs: ['idle:1'], refNote: '左から、立ち姿', lines: ['- 向き：背面。'], legs: false }, [43, 275]);
assert.ok(sample.includes('横432×縦324ピクセル') && sample.includes('大人の女性（成人）') && sample.includes('服は、きちんと着たまま') && !/undefined|null|NaN|。。/.test(sample) && !BODY.test(sample), '見本の依頼文');
assert.deepEqual(fs.readdirSync(DIR).filter((n) => n.endsWith('.md')).sort(), ['README', ...new Set(ITEMS.map((it) => it.id))].map((n) => `${n}.md`).sort(), '届いた子の依頼文が残っている');
for (const f of ['README', ...new Set(ITEMS.map((it) => it.id))]) assert.ok(!/undefined|null|NaN/.test(fs.readFileSync(path.join(DIR, `${f}.md`), 'utf8')), `${f}.md：抜けた言葉がある`);
console.log(`redo docs: ok（${ITEMS.length} 枚）`);
