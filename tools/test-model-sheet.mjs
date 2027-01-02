// File: tools/test-model-sheet.mjs
// 立体から書き出した絵のシート（段に分けてある。docs/hero-3d.md）の点検：node tools/test-model-sheet.mjs
//   1. コマの場所：1 段のシートも、段に分けたシートも、同じ関数で切り出せる
//   2. 組み込んだシート：絵の大きさ・タグ・くり返しの並びが合っている。歩きは 1 歩が半分・攻撃は、当たる秒に始まるコマがある。まばたきの目の枠は、どのコマでも、頭の同じ場所。歩きと息の絵は、からっぽのコマが無く、足もとがそろう
//   3. 元の絵を作る道具が、立体版を、だまって書き直さない
//   4. はしご・落ちる・跳ぶあいだも、立体から書き出した絵のまま（2027-01-02 までは、ここだけ、前の手描きの絵にもどっていた）
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { B } from '../src/data/balance.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { frameAt } from '../src/ui/spriteSheet.js';
import { fromModel, writeEyes } from './sprite-eyes.mjs';
import { writeStand } from './sprite-stand.mjs';
import { writeWalk } from './sprite-walk.mjs';

const DIR = 'public/assets/sprites', open = (id) => JSON.parse(fs.readFileSync(path.join(DIR, `${id}.json`), 'utf8'));

// ---- 1. コマの場所 ----
assert.deepEqual(frameAt({ meta: { frameW: 10, frameH: 20 } }, 7), [70, 0], '1 段のシート');
assert.deepEqual([0, 3, 4, 9].map((f) => frameAt({ meta: { frameW: 10, frameH: 20, profile: { columns: 4 } } }, f)), [[0, 0], [30, 0], [0, 20], [10, 40]], '段に分けたシート');

// ---- 2. 組み込んだシート ----
const ids = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((id) => fromModel(open(id)));
assert.ok(ids.includes('hero.a'), '主人公は、立体から書き出した絵');
for (const id of ids) {
  const { frameW: w, frameH: h, frameCount: n, tags, eyes, profile: P } = open(id), { width, height } = await sharp(path.join(DIR, `${id}.png`)).metadata();
  assert.deepEqual([width, height], [w * P.columns, h * Math.ceil(n / P.columns)], `${id}：絵の大きさと、段の数`);
  assert.ok(width <= 16384 && height <= 16384, `${id}：GPU に置ける大きさ`);
  for (const [tag, r] of Object.entries(tags)) assert.ok(r.from >= 0 && r.from <= r.to && r.to < n, `${id} ${tag}：コマの番号`);
  for (const [tag, poses] of Object.entries(P.cycles)) {
    assert.ok(poses.length && poses.every((f) => Number.isInteger(f) && f >= 0 && f < n), `${id} ${tag}：並びのコマの番号`);
    if (tag.startsWith('walk_')) assert.ok(poses.length % 2 === 0 && new Set(poses).size === poses.length, `${id} ${tag}：1 歩が、ちょうど半分`);
    else assert.equal(poses[0], tags[tag].from, `${id} ${tag}：息の並びは、立ち姿の絵から始まる`);
    if (!/_up$/.test(tag)) for (const f of poses) assert.ok(eyes[f]?.length, `${id} ${tag}：コマ ${f} の、目の場所`);   // 顔の見える向き：まばたきが途切れない
  }
  for (const [tag, r] of Object.entries(tags).filter(([, t]) => t.at)) {
    const of = tags[tag.replace(/_more$/, '')], hit = r.at.findIndex((sec) => Math.abs(sec - B.heroSwing.hit) < 1e-9);
    assert.equal(r.at.length, r.to - r.from + 2, `${id} ${tag}：秒の数は、構えと、間のコマの数`);
    assert.ok(r.at[0] === 0 && r.at.every((sec, i) => !i || sec > r.at[i - 1]) && hit > 0, `${id} ${tag}：だんだん進み、当たる秒に始まるコマがある`);
    assert.ok(of.from < of.to, `${id} ${tag}：構えと当たりの 2 コマもある（間のコマを使わない所のため）`);
  }
  // 目の枠：頭（髪の左のはしと、てっぺん）から見て、同じ動きのどのコマでも同じ場所。ずれると、まばたきのまぶたが、頬や髪に出る
  {
    const { data, info } = await sharp(path.join(DIR, `${id}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const px = (f, x, y) => ((Math.floor(f / P.columns) * h + y) * info.width + (f % P.columns) * w + x) * 4, solid = (f, x, y) => data[px(f, x, y) + 3] > 128;
    // 歩きと立ち姿の絵の場所：からっぽのコマが無く、足の下の端が床にそろう。立ち姿の息は、どのはしも 2 画素まで・足もとは動かない
    const box = (f) => { let t = h, b = -1, l = w, r = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(f, x, y)) { t = Math.min(t, y); b = y; l = Math.min(l, x); r = Math.max(r, x); } return [t, b, l, r]; };
    for (const [tag, poses] of Object.entries(P.cycles)) {
      const one = box(poses[0]);
      for (const f of poses) {
        const at = box(f), near = (k, far) => Math.abs(at[k] - one[k]) <= far;
        assert.ok(at[1] >= 0, `${id} ${tag}：コマ ${f} が、からっぽ`);
        if (tag.startsWith('walk_')) assert.ok(at[1] >= h - 6 && near(0, 6), `${id} ${tag}：コマ ${f} の足か頭が、床と背の高さからずれている（上 ${at[0]}・下 ${at[1]}）`);
        else assert.ok(at[1] === one[1] && [0, 2, 3].every((k) => near(k, 2)), `${id} ${tag}：息のコマ ${f} が、立ち姿からずれている（${at} と ${one}）`);
      }
    }
    const head = (f) => { let top = 0, left = w; while (![...Array(w).keys()].some((x) => solid(f, x, top))) top++; for (let y = top; y < top + 24; y++) for (let x = 0; x < left; x++) if (solid(f, x, y)) left = x; return [left, top]; };
    const moves = { ...P.cycles, ...Object.fromEntries(Object.entries(tags).filter(([tag]) => tag.startsWith('attack_')).map(([tag, r]) => [tag, Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i)])) };
    for (const [tag, poses] of Object.entries(moves)) {
      const at = poses.map((f) => { const [left, top] = head(f); return (eyes[f] ?? []).map(([x, y]) => [x - left, y - top]); });
      assert.ok(at.every((e) => e.length === at[0].length && e.every(([x, y], i) => Math.abs(x - at[0][i][0]) <= 1 && Math.abs(y - at[0][i][1]) <= 1)), `${id} ${tag}：目の枠が、頭とずれるコマがある：${JSON.stringify(at)}`);
      if (id === 'hero.a') for (const f of poses) for (const [x0, y0, x1, y1] of eyes[f] ?? []) { let blue = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = px(f, x, y); if (data[i + 2] > data[i] + 30) blue++; } assert.ok(blue >= 6, `${id} ${tag}：コマ ${f} の目の枠に、青い瞳が無い（${blue}）`); }
    }
  }
  // ---- 3. 元の絵を作る道具 ----
  for (const write of [(x) => writeEyes(x, { dry: true }), (x) => writeWalk(x, { check: true }), (x) => writeStand(x, { dry: true })]) assert.equal(await write(id), false, `${id}：目・歩き・立ち姿の道具は、さわらない`);
}
if (fs.existsSync('work/hero/a')) {   // 元の絵がある PC だけ
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'model-sheet-'));
  try {
    for (const ext of ['json', 'png']) fs.copyFileSync(`${DIR}/hero.a.${ext}`, path.join(out, `hero.a.${ext}`));
    const r = spawnSync(process.execPath, ['tools/build-sprite.mjs', 'build', 'hero', 'a'], { env: { ...process.env, SPRITE_OUT: out }, encoding: 'utf8' });
    assert.equal(r.status, 1, '断る');
    assert.match(r.stderr, /立体から書き出した絵/);
    for (const ext of ['json', 'png']) assert.ok(fs.readFileSync(path.join(out, `hero.a.${ext}`)).equals(fs.readFileSync(`${DIR}/hero.a.${ext}`)), `${ext} は、そのまま`);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
}
// ---- 4. 立つ・歩く以外で、歩きの絵を借りる所 ----
const DIRS = { walk_down: [0, 1], walk_up: [0, -1], walk_side: [1, 0], walk_diag_down: [1, 1], walk_diag_up: [1, -1] };
for (const id of ids) {
  const meta = open(id), { frameW: w, frameH: h, profile: P } = meta, at = [], g = new Proxy({ globalAlpha: 1, drawImage: (...q) => at.push(q), getTransform: () => ({ a: 1, b: 0 }) }, { get: (o, k) => o[k] ?? (() => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const v = new SpriteActor({ id: 'hero', x: 0, y: 0, speed: 1 }); Object.defineProperty(v, 'sheet', { value: { image: { width: w * P.columns }, meta } });
  const shown = (set) => { Object.assign(v, { climb: null, leap: null, moving: false }, set); at.length = 0; v.draw(g); const [, x, y] = at[0]; return (y / h) * P.columns + x / w; };
  for (const [tag, dir] of Object.entries(DIRS)) {
    v.face(...dir); v.gaitStep(0, 0, 0.016);
    const rungs = [0, 1].map((rung) => shown({ climb: { rung, air: false } })), fall = shown({ climb: { rung: 0, air: true } }), leap = shown({ moving: true, leap: { height: 8, sec: 1, age: 0.5 } });
    for (const [what, f] of Object.entries({ はしご1: rungs[0], はしご2: rungs[1], 落ちる: fall, 跳ぶ: leap })) assert.ok(P.cycles[tag].includes(f), `${id} ${tag}：${what}のコマ ${f} が、歩きの並びに無い（前の絵にもどっている）`);
    assert.notEqual(rungs[0], rungs[1], `${id} ${tag}：横木を 1 本上がるごとに、手足が替わる`);
  }
}
console.log(`立体から書き出したシート：OK（${ids.join('・')}）`);
