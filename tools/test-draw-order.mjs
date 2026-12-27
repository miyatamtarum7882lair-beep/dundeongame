// File: tools/test-draw-order.mjs
// 2026-12-28：絵を頼む順（src/data/drawOrder.js）と、誘うしぐさの絵の替わりかた（src/ui/flirtPose.js）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { byDrawOrder, DRAW_ORDER, drawStep } from '../src/data/drawOrder.js';
import { MOTIONS_BY_ID, motionsFor, POSE_SHEETS } from '../src/data/motions.js';
import { FLIRT_TAG, flirtTag, isCutePose } from '../src/ui/flirtPose.js';
import { allSpriteIds, needsRedraw, promptMotions, spriteEntry } from './sprite-prompts.mjs';

// 1. 頼む順：描き直す子の絵は、どれも 1 つの順に入っている・①だけで、立つ・歩く・攻撃・技・誘惑がそろう
const known = DRAW_ORDER.flatMap((s) => s.mids);
assert.equal(new Set(known).size, known.length, '2 つの順に入った絵は無い');
for (const mid of known) assert.ok(MOTIONS_BY_ID[mid], `無い絵：${mid}`);
const redraw = allSpriteIds().filter(needsRedraw);
for (const id of redraw) {
  for (const mid of [...promptMotions(id), ...POSE_SHEETS, ...motionsFor(id).filter((m) => m.startsWith('bind_') || m.startsWith('walk_diag'))]) assert.ok(known.includes(mid), `${id} ${mid}：頼む順に入っている`);
  const text = fs.readFileSync(new URL(`../docs/girls/prompts/${spriteEntry(id).group}/${id}.md`, import.meta.url), 'utf8');
  const marks = [...text.matchAll(/^### \d+\. ([①②③]) .* (\w+)（\d+コマ/gm)].map((m) => [m[1], m[2]]);
  assert.deepEqual(marks.map((m) => m[1]), byDrawOrder(promptMotions(id)), `${id}：依頼文は、頼む順に並ぶ`);
  assert.ok(marks.every(([k, mid]) => drawStep(mid).mark === k) && text.includes('## 頼む順'), `${id}：見出しの印・頼む順の表`);
}
assert.equal(DRAW_ORDER[0].mids.reduce((a, m) => a + MOTIONS_BY_ID[m].draw, 0), 22, '①は 22 コマ');
for (const mid of ['skill_cast', 'beg', 'down']) assert.equal(drawStep(mid).mark, '③', `${mid} はあとで`);

// 2. 誘うしぐさ：かわいいポーズの絵がある子だけ、必殺技の絵と順番に出る。同じ絵が続かない
const view = (o = {}) => ({ facing: 'down', diag: null, life: { seed: 0 }, ...o });
const has = (...t) => Object.fromEntries(t.map((x) => [x, {}])), full = has('skill_signature', 'charm', 'cute_a', 'cute_a_diag', 'cute_b', 'cute_b_diag');
const v = view(), seen = Array.from({ length: 9 }, () => flirtTag(v, full));
assert.deepEqual(seen.slice(0, 3), ['skill_signature', 'cute_a', 'cute_b']);
assert.deepEqual(seen.slice(3, 6), seen.slice(0, 3), 'ひと回りしたら、はじめから');
assert.equal(flirtTag(view(), has('skill_signature', 'charm')), null, 'まだ絵が無い子は、いままでどおり');
assert.equal(flirtTag(view(), has(FLIRT_TAG, 'cute_a', 'cute_b')), null, '専用の絵がある子は、その絵');
assert.equal(flirtTag(view(), undefined), null, '絵を読んでいる途中');
assert.notEqual(flirtTag(view({ life: { seed: 0.1 } }), full), flirtTag(view({ life: { seed: 0.5 } }), full), 'はじめの絵は、子ごとにずれる');
for (const facing of ['left', 'right']) { const d = view({ facing, diag: 'down', life: { seed: 0.4 } }); assert.equal(flirtTag(d, full), 'cute_a_diag', `${facing}：斜め前を向いていたら、斜め前の絵`); }
assert.equal(flirtTag(view({ facing: 'left', diag: 'up', life: { seed: 0.4 } }), full), 'cute_a', '奥を向いていたら、こちらを向く絵');
assert.ok(isCutePose('cute_b_diag') && !isCutePose('skill_signature'));
console.log(`draw order: ok（${redraw.length} 人・①22 コマ・誘うしぐさ 3 とおり）`);
