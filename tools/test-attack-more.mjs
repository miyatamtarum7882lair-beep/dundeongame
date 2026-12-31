// File: tools/test-attack-more.mjs
// 2026-12-31：主人公の横の攻撃を 6 コマに（ui/swingFrames.js・tools/attack-more.mjs）
//   ・間の絵があるときだけ、6 コマ。当たりのコマは、当たる時刻と同じ。絵が無ければ、いままでどおり 2 コマ
//   ・組み込んだ絵：足の裏が動かない・頭の形が変わらない・体に穴が無い・肩のふち（胴着）が、どのコマにもある
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { B } from '../src/data/balance.js';
import { MORE_SHEETS, MOTIONS_BY_ID, motionsFor } from '../src/data/motions.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { moreFrame, moreTimes } from '../src/ui/swingFrames.js';
import { DIR, MORE, STEPS, makeCells, readCells } from './attack-more.mjs';

const S = B.heroSwing;
// ---- 見せる順と秒 ----
for (const wind of [S.wind, S.wind + S.dash]) {
  const t = moreTimes(wind);
  assert.equal(t.length, 6);
  assert.ok(t.every((v, i) => !i || v > t[i - 1]), `だんだん進む：${t}`);
  assert.ok(Math.abs(t[2] - wind) < 1e-9 && Math.abs(t[3] - (wind + S.hit - S.wind)) < 1e-9, '腕が出る秒・当たる秒');
  const tags = { attack_side: { from: 4, to: 5, fps: 8 }, attack_side_more: { from: 9, to: 13, fps: 20 }, attack_up: { from: 6, to: 7, fps: 8 } };
  const v = new SpriteActor({ id: 'x', name: 'x', x: 0, y: 0, speed: 0, color: '#fff' });
  Object.defineProperty(v, 'sheet', { value: { meta: { tags } } });
  v.play('attack_side', { once: true, swing: wind });
  assert.ok(v.action.duration > t[5] + 0.08, '戻すコマまで見える');
  const seen = [];
  for (let sec = 0; sec < v.action.duration; sec += 1 / 120) { const f = moreFrame(tags, { ...v.action, elapsed: sec }); if (seen.at(-1) !== f) seen.push(f); }
  assert.deepEqual(seen, [4, 9, 10, 11, 12, 13], '構え → 踏み込み → 腕が半分 → 当たり → 振り抜き → 戻し');
  assert.equal(moreFrame(tags, { tag: 'attack_side', elapsed: t[3], swing: wind }), 11, '当たる時刻には、当たりのコマ');
  assert.equal(moreFrame(tags, { tag: 'attack_up', elapsed: 0.2, swing: wind }), null, '間の絵が無い向きは、2 コマのまま');
}
// ---- 登録：足りない絵として数えない ----
assert.deepEqual(MORE_SHEETS, [MORE]);
assert.equal(MOTIONS_BY_ID[MORE].draw, STEPS.length);
assert.ok(!motionsFor('hero').includes(MORE));

// ---- 組み込んだ絵 ----
const meta = JSON.parse(fs.readFileSync('public/assets/sprites/hero.a.json', 'utf8')), tag = meta.tags[MORE], { frameW: w, frameH: h } = meta;
assert.ok(tag, '横の攻撃の間の絵が、組み込まれている（node tools/attack-more.mjs → npm run sprite -- build hero a）');
assert.equal(tag.to - tag.from + 1, STEPS.length);
const { data, info } = await sharp('public/assets/sprites/hero.a.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const px = (f, x, y) => (x < 0 || y < 0 || x >= w || y >= h ? [0, 0, 0, 0] : data.subarray((y * info.width + f * w + x) * 4, (y * info.width + f * w + x) * 4 + 4)), solid = (f, x, y) => px(f, x, y)[3] > 128;
const frames = STEPS.map((_, i) => tag.from + i), box = (f, y0, y1) => { let l = w, r = -1; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) if (solid(f, x, y)) { l = Math.min(l, x); r = Math.max(r, x); } return [l, r]; };
for (const [i, f] of frames.entries()) {
  const name = STEPS[i].name;
  assert.deepEqual(box(f, h - 12, h), box(tag.from, h - 12, h), `${name}：足の裏は動かない`);
  const [l, r] = box(f, 0, 40), [l0, r0] = box(tag.from, 0, 40); assert.ok(Math.abs(r - l - (r0 - l0)) <= 2, `${name}：頭の大きさは変わらない`);
  const out = new Uint8Array(w * h), q = []; const push = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h && !out[y * w + x] && !solid(f, x, y)) { out[y * w + x] = 1; q.push([x, y]); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); } for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (q.length) { const [x, y] = q.pop(); push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
  let holes = 0; for (let y = 55; y < 110; y++) for (let x = 0; x < w; x++) if (!solid(f, x, y) && !out[y * w + x]) holes++;
  assert.ok(holes <= 2, `${name}：胸と腕に、透けた穴が無い（${holes}）`);
}
{ // 腕は、当たりで伸びて、戻しでたたむ
  const reach = frames.map((f) => box(f, 60, 110)[1]); assert.ok(reach[0] < reach[1] && reach[1] < reach[2] - 15 && reach[4] < reach[3] - 15, `こぶしの先：${reach}`);
}
{ // 目の場所は手書き（tools/sprite-eyes.mjs の HINT）。コマの幅が変わったら、ずれる。両目の間が、頭のまん中と合うこと
  const [a, b] = meta.eyes['0'], [l, r] = box(0, 20, 50); assert.ok(Math.abs((a[0] + b[2]) / 2 - (l + r) / 2) <= 3, 'まばたきの目が、顔のまん中にある');
}

// ---- 道具：元の絵（work/ にだけある）から、同じ絵が作れる ----
if (['attack_side', 'walk_side', MORE].every((n) => fs.existsSync(path.join(DIR, `${n}.png`)))) {
  const { cells } = await makeCells(), made = await readCells(path.join(DIR, `${MORE}.png`), STEPS.length);
  cells.forEach((c, i) => assert.ok(c.equals(made[i]), `${STEPS[i].name}：work の絵が古い（node tools/attack-more.mjs で作り直す）`));
}
console.log('横の攻撃の 6 コマ：順番と秒・足と頭・穴・目の場所 OK');
