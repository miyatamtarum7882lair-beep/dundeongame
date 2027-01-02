// File: tools/test-attack-more.mjs
// 2026-12-31：主人公の横の攻撃を 6 コマに（ui/swingFrames.js・tools/attack-more.mjs）
//   ・間の絵があるときだけ、6 コマ。当たりのコマは、当たる時刻と同じ。絵が無ければ、いままでどおり 2 コマ
//   ・組み込んだ絵（横）：足の裏が動かない（立体から書き出した絵は、足を踏み出すので、床から浮かないことだけ見る）・頭の形が変わらない・体に穴が無い・肩のふち（胴着）が、どのコマにもある
//   ・奥と手前（立体から書き出したシートだけ）：床から浮かない・頭の大きさ・胴の穴・当たりでこぶしが伸びる（2027-01-02）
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
// ---- シートに秒（at）が書いてあれば、その数のコマを、その秒で見せる ----
for (const wind of [S.wind, S.wind + S.dash]) {
  const at = [0, 0.035, 0.07, 0.095, 0.12, 0.17, 0.22, 0.275, 0.33], tags = { attack_side: { from: 4, to: 5, fps: 8 }, attack_side_more: { from: 20, to: 27, fps: 20, at } }, t = moreTimes(wind, at);
  assert.ok(t.length === at.length && t.every((v, i) => !i || v > t[i - 1]), `だんだん進む：${t}`);
  const hit = t.findIndex((v) => Math.abs(v - (wind + S.hit - S.wind)) < 1e-9); assert.equal(hit, 4, '当たる秒に始まるコマがある');
  const seen = []; for (let sec = 0; sec < t.at(-1) + 0.1; sec += 1 / 240) { const f = moreFrame(tags, { tag: 'attack_side', elapsed: sec, swing: wind }); if (seen.at(-1) !== f) seen.push(f); }
  assert.deepEqual(seen, [4, 20, 21, 22, 23, 24, 25, 26, 27], '構えから順に、9 コマ');
}
// ---- 登録：足りない絵として数えない ----
assert.deepEqual(MORE_SHEETS, [MORE]);
assert.equal(MOTIONS_BY_ID[MORE].draw, STEPS.length);
assert.ok(!motionsFor('hero').includes(MORE));

// ---- 組み込んだ絵 ----
const meta = JSON.parse(fs.readFileSync('public/assets/sprites/hero.a.json', 'utf8')), tag = meta.tags[MORE], { frameW: w, frameH: h } = meta;
assert.ok(tag, '横の攻撃の間の絵が、組み込まれている（node tools/attack-more.mjs → npm run sprite -- build hero a --drawn）');
const names = tag.at ? tag.at.slice(1).map((sec) => `${sec} 秒のコマ`) : STEPS.map((s) => s.name); assert.equal(tag.to - tag.from + 1, names.length);
const { data, info } = await sharp('public/assets/sprites/hero.a.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const C = Math.floor(info.width / w), at = (f, x, y) => ((Math.floor(f / C) * h + y) * info.width + (f % C) * w + x) * 4;
const px = (f, x, y) => (x < 0 || y < 0 || x >= w || y >= h ? [0, 0, 0, 0] : data.subarray(at(f, x, y), at(f, x, y) + 4)), solid = (f, x, y) => px(f, x, y)[3] > 128;
const frames = names.map((_, i) => tag.from + i), box = (f, y0, y1) => { let l = w, r = -1; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) if (solid(f, x, y)) { l = Math.min(l, x); r = Math.max(r, x); } return [l, r]; };
for (const [i, f] of frames.entries()) {
  const name = names[i];
  if (tag.at) assert.ok(box(f, h - 3, h)[1] >= 0, `${name}：足の裏が、床から浮かない`);      // 立体から書き出した絵：踏み込んで、かかとを上げる
  else assert.deepEqual(box(f, h - 12, h), box(tag.from, h - 12, h), `${name}：足の裏は動かない`);
  const [l, r] = box(f, 0, 40), [l0, r0] = box(tag.from, 0, 40); assert.ok(Math.abs(r - l - (r0 - l0)) <= 2, `${name}：頭の大きさは変わらない`);
  const out = new Uint8Array(w * h), q = []; const push = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h && !out[y * w + x] && !solid(f, x, y)) { out[y * w + x] = 1; q.push([x, y]); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); } for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (q.length) { const [x, y] = q.pop(); push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
  const back = tag.at ? 72 : 0;      // 立体から書き出した絵：引いた腕と背中のあいだは、ほんとうのすき間（体のまん中は 80）
  let holes = 0; for (let y = 55; y < 110; y++) for (let x = back; x < w; x++) if (!solid(f, x, y) && !out[y * w + x]) holes++;
  assert.ok(holes <= 2, `${name}：胸と腕に、透けた穴が無い（${holes}）`);
}
{ // 腕は、当たりで伸びて、戻しでたたむ
  const reach = frames.map((f) => box(f, 60, 110)[1]), hit = tag.at ? tag.at.findIndex((sec) => Math.abs(sec - S.hit) < 1e-9) - 1 : 2;   // hit：当たりのコマ
  assert.ok(reach.slice(1, hit + 1).every((x, i) => x > reach[i]) && reach[0] < reach[hit] - 15 && reach.at(-1) < reach[hit] - 15, `こぶしの先：${reach}`);
}
// 奥と手前：立体から書き出したシートにだけある（手で描いたシートは 2 コマのまま）
for (const way of tag.at ? ['up', 'down'] : []) {
  const t = meta.tags[`attack_${way}_more`], hit = t.at.findIndex((sec) => Math.abs(sec - S.hit) < 1e-9), list = t.at.map((_, i) => (i ? t.from + i - 1 : meta.tags[`attack_${way}`].from));   // はじめは、構え
  const top = (f) => { let y = 0; while (box(f, y, y + 1)[1] < 0) y++; return y; }, hair = (f) => box(f, top(f), top(f) + 24), skin = (f) => { let n = 0; for (let y = 55; y < 130; y++) for (let x = 0; x < 76; x++) { const [r, g, b, a] = px(f, x, y); if (a > 128 && r > 205 && g > 140 && b > 105 && r > b + 25) n++; } return n; };
  for (const [i, f] of list.entries()) {
    const name = `${way} ${t.at[i]} 秒のコマ`, [l, r] = hair(f), [l0, r0] = hair(list[0]);
    assert.ok(box(f, h - 3, h)[1] >= 0, `${name}：足の裏が、床から浮かない`);
    assert.ok(Math.abs(r - l - (r0 - l0)) <= 2 && Math.abs(top(f) - top(list[0])) <= 5, `${name}：頭の大きさと高さ（${r - l}・${top(f)}）`);
    const out = new Uint8Array(w * h), q = [[0, 0]]; out[0] = 1;
    while (q.length) { const [x, y] = q.pop(); for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (u >= 0 && v >= 0 && u < w && v < h && !out[v * w + u] && !solid(f, u, v)) { out[v * w + u] = 1; q.push([u, v]); } }
    let holes = 0; for (let y = 55; y < 125; y++) for (let x = 66; x < 95; x++) if (!solid(f, x, y) && !out[y * w + x]) holes++;   // 胴のまん中だけ（腕と胴のあいだは、ほんとうのすき間）
    assert.ok(holes <= 2, `${name}：胴に、透けた穴が無い（${holes}）`);
  }
  const reach = way === 'up' ? list.map((f) => box(f, top(f), top(f) + 40)[1] - hair(f)[1]) : list.map(skin);   // 奥：こぶしが、頭の横へ上がる・手前：こぶしが、近づいて大きくなる
  assert.ok(way === 'up' ? reach[hit] >= 20 && reach[0] <= 3 && reach.at(-1) <= 3 : reach[hit] > reach[0] * 1.4 && reach[hit] > reach.at(-1) * 1.4, `${way}：当たりで、こぶしが伸びる（${reach}）`);
}
{ // 目の場所は手書き（tools/sprite-eyes.mjs の HINT）。コマの幅が変わったら、ずれる。両目の間が、頭のまん中と合うこと
  const [a, b] = meta.eyes['0'], [l, r] = box(0, 20, 50); assert.ok(Math.abs((a[0] + b[2]) / 2 - (l + r) / 2) <= 3, 'まばたきの目が、顔のまん中にある');
}

// ---- 道具：元の絵（work/ にだけある）から、同じ絵が作れる ----
if (['attack_side', 'walk_side', MORE].every((n) => fs.existsSync(path.join(DIR, `${n}.png`)))) {
  const { cells } = await makeCells(), made = await readCells(path.join(DIR, `${MORE}.png`), STEPS.length);
  cells.forEach((c, i) => assert.ok(c.equals(made[i]), `${STEPS[i].name}：work の絵が古い（node tools/attack-more.mjs で作り直す）`));
}
console.log(`攻撃の間のコマ（${tag.at ? '横・奥・手前' : '横'}）：順番と秒・足と頭・穴・目の場所 OK`);
