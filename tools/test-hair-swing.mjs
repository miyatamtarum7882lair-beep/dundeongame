// File: tools/test-hair-swing.mjs
// 動きに反応する髪（src/ui/hairSwing.js）と、絵の切り替わりをやわらげるまぶた（src/ui/easeLid.js）。2026-12-31
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { B } from '../src/data/balance.js';
import { closing, lower, opening } from '../src/ui/easeLid.js';
import { HairSwing, swingRows, swingTable } from '../src/ui/hairSwing.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { hairMaskOf, hairRoom, hairRuns, LID, swayBottom, swayPixels, swayTop } from '../src/ui/spriteLife.js';
import { cutFrame, readSheet } from './sprite-eyes.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');
const S = B.render.spriteLife.hairSwing, E = B.render.spriteLife.easeLid;

// 1. 揺れ方：2〜3 回揺れて止まる・毛先は、まんなかより遅れる・押されたときは、0 から動き出す
{
  const { from, push } = swingTable();
  const turns = (l) => l.filter((v, i) => i && v * l[i - 1] < 0).length, peak = (l) => l.findIndex((v) => Math.abs(v) === Math.max(...l.map(Math.abs)));
  assert.deepEqual(from[0], [S.root.start, 1]); assert.deepEqual(push[0], [0, 0]);
  const tip = from.map((r) => r[1] * S.walk), big = tip.filter((v, i) => i && i < tip.length - 1 && Math.abs(v) >= 0.75 && (v - tip[i - 1]) * (tip[i + 1] - v) < 0).length;
  assert.ok(big >= 2 && big <= 3, `歩いて止まったあと、目に見える振れが ${big} 回`);
  assert.ok(turns(from.map((r) => r[1])) >= 3 && Math.abs(from[from.length - 1][1]) < 0.1, '最後は止まる');
  assert.ok(from.findIndex((r) => r[0] < 0) < from.findIndex((r) => r[1] < 0), '毛先は、まんなかより遅れて、反対へ振れる');
  assert.ok(Math.abs(Math.max(...push.map((r) => r[1])) - 1) < 1e-9 && peak(push.map((r) => r[1])) / S.fps < 0.25, '押されたら、すぐ大きく流れる');
}

// 2. 時計：同じ時刻に何度聞いても同じ・重ねられる・上限まで・終わったら null・風は、止まってから戻る
{
  const h = new HairSwing(); assert.equal(h.at(5), null); assert.equal(h.calm(5), 1);
  h.kick(5, -S.walk);
  assert.deepEqual(h.at(5), h.at(5)); assert.ok(h.at(5).b === -S.walk && h.at(5.35).b > 0);
  assert.equal(h.calm(5.2), 0); assert.ok(h.calm(5 + S.sec + S.calmSec / 2) > 0.3 && h.calm(5 + S.sec + S.calmSec) === 1);
  assert.equal(h.at(5 + S.sec + 0.05), null);
  const one = new HairSwing(), two = new HairSwing(); one.kick(0, 3); two.kick(0, 3); two.kick(0.2, 3, true);
  assert.ok(two.at(0.35).b > one.at(0.35).b);
  for (let i = 0; i < 9; i++) h.kick(20 + i * 0.01, S.run);
  assert.ok(h.list.length <= 3 && h.at(20.09).b <= S.max);
  h.kick(30, 0); assert.equal(h.at(30), null);
}

// 3. 行ごとのずれ：上と下の外は 0・となりの行とは 1 画素まで・左右は鏡
for (const [top, bottom] of [[60, 160], [60, 72], [60, 63], [60, 60]]) for (const [a, b] of [[3, 8], [-1, 8], [2.5, -4], [0, 3]]) {
  const r = swingRows(200, top, bottom, a, b), m = swingRows(200, top, bottom, -a, -b);
  assert.ok(r.slice(0, top).every((v) => !v) && r.slice(bottom + 1).every((v) => !v));
  for (let y = 1; y <= bottom; y++) { assert.ok(Math.abs(r[y] - r[y - 1]) <= 1); assert.ok(Math.abs(r[y] + m[y]) <= 1, '左右で、同じ形'); }
}
assert.ok(Math.max(...swingRows(200, 60, 160, 3, 8)) === 8 && Math.max(...swingRows(200, 60, 72, 3, 8)) <= 5, '短い髪は、小さく');

// 4. 全員の絵で：動くのは髪だけ・髪の先が絵の端で切れない・毛先が、ちぎれない
const ids = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((id) => fs.existsSync(path.join(DIR, `${id}.png`)));
let drawn = 0;
const torn = (d, w, h) => { const on = (x, y) => (x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] ? 1 : 0); let n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y) && on(x - 1, y) + on(x + 1, y) + on(x, y - 1) + on(x, y + 1) <= 1) n++; return n; };
async function check(id) {
  const sheet = await readSheet(id), { frameW: w, frameH: h, tags, eyes = {}, hair: rule = null } = sheet.meta;
  for (const tag of ['idle', 'stand_side', 'stand_diag_down', 'walk_up', 'hit', 'bind_side']) {
    if (!tags[tag]) continue;
    const f = tags[tag].from, { d } = cutFrame(sheet, f), mask = hairMaskOf(d, w, h, rule), runs = hairRuns(d, mask, w, h, swayTop(mask, w, h, eyes[f], rule)), top = runs.findIndex((r) => r.length), bottom = swayBottom(runs);
    if (bottom < 0) continue;
    const room = hairRoom(runs, w), was = torn(d, w, h);
    assert.ok(runs.every((row) => row.every((r) => r.length === 7 && r[4] >= 0 && r[5] >= 0 && r[5] <= 1 && r[6] >= 0 && r[6] <= 1)));
    for (const way of [-1, 1]) {
      const px = Math.min(S.max, room[way < 0 ? 0 : 1]) * way, out = swayPixels(d, w, h, runs, swingRows(h, top, bottom, px * S.root.start, px));
      drawn++;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (out[i] === d[i] && out[i + 1] === d[i + 1] && out[i + 2] === d[i + 2] && out[i + 3] === d[i + 3]) continue;
        if (!runs[y].some(([a, b, l, r]) => x >= (l ? a - S.max : a) && x <= (r ? b + S.max : b))) assert.fail(`${id} ${tag}：髪でない所が動いた（${x}, ${y}）`);
      }
      assert.ok(torn(out, w, h) - was <= 14, `${id} ${tag}：毛先が、ちぎれて見える（${torn(out, w, h) - was} 画素）`);
    }
  }
}
const left = [...ids];
await Promise.all(Array.from({ length: 4 }, async () => { while (left.length) await check(left.pop()); }));

// 5. いつ流れるか：歩いて止まった・立ったまま向きを変えた・当たった。現れたとき・歩いているあいだの向き替え・石像は、流れない
const girl = () => new SpriteActor({ id: 'x', name: 'x', x: 0, y: 0, speed: 0, color: '#fff' });
const wait = (v, sec) => { for (let t = 0; t < sec - 1e-9; t += 1 / 60) { v.gaitStep(v.gait?.x ?? 0, v.gait?.y ?? 0, 1 / 60); v.update(1 / 60); } };
const walk = (v, dx, dy, tiles, quick = false) => { v.gaitStep(v.gait?.x ?? 0, v.gait?.y ?? 0, 1 / 60, true, quick); for (let i = 0; i < tiles * 12; i++) { v.gaitStep(v.gait.x + dx / 12, v.gait.y + dy / 12, 1 / 60, true, quick); v.face(dx, dy); v.update(1 / 60); } };
{
  for (const way of [1, -1]) {
    const v = girl(); v.face(way, 0); wait(v, 0.5); assert.equal(v.life.hair.list.length, 0, '現れたときの向きでは、流れない');
    walk(v, way, 0, 2); assert.equal(v.lifeNow(), null); assert.equal(v.life.hair.list.length, 0, '歩いているあいだは、流れない');
    wait(v, 0.1); const first = v.lifeNow().swing; assert.ok(Math.sign(first.b) === -way, '止まった：うしろへ流れた形から');
    wait(v, 0.35); assert.ok(Math.sign(v.lifeNow().swing.b) === way, '前へ振れる');
    assert.equal(v.lifeNow().amp, 0, '揺れているあいだ、風の揺れは止まる');
    wait(v, S.sec + S.calmSec); assert.ok(!v.lifeNow().swing && v.lifeNow().amp > 0);
    walk(v, way, 0, 2, true); wait(v, 0.1); assert.ok(Math.abs(v.lifeNow().swing.b) > Math.abs(first.b), '走って止まると、大きく');
  }
  const v = girl(); v.face(1, 0); wait(v, 0.2); v.face(-1, 0); assert.ok(v.lifeNow().swing.b > 0, '左を向いた：髪は、右に残る'); const n = v.life.hair.list.length; v.face(-1, 0); assert.equal(v.life.hair.list.length, n, '同じ向きのままなら、流れない');
  walk(v, 0, 1, 1); wait(v, 0.1); assert.ok(v.lifeNow().swing, '手前へ歩いて止まっても、少し');
  const q = girl(); q.face(1, 0); wait(q, 0.2); q.hitSquash(0.1); q.play('hit', { once: true }); assert.equal(q.life.hair.list.length, 1, '当たったとき、流れるのは 1 回');
  q.update(0.12); assert.deepEqual(Object.keys(q.lifeNow()).sort(), ['lid', 'swing']); assert.ok(q.lifeNow().swing.b > 0 && q.lifeNow().lid === LID.open, 'のけぞった絵では、髪だけ');
  const s = girl(); s.still = true; s.face(1, 0); wait(s, 0.2); s.face(0, 1); s.hitSquash(0.1); assert.equal(s.life.hair.list.length, 0, '石像は、流れない'); assert.equal(s.lifeNow(), null);
  const front = girl(); wait(front, 0.1); const sides = [1, 2].map(() => { front.hairHit(); wait(front, 0.2); return Math.sign(front.life.hair.list.at(-1).px); }); assert.equal(sides[0], -sides[1], '正面では、左右かわるがわる');
}

// 6. かわいいポーズ：替わる前に目を細める → ポーズ（見せる秒は同じ）→ 立ち姿で目を開く
{
  const seq = (f) => Array.from({ length: 41 }, (_, i) => f(i / 40)).filter((k, i, l) => k !== l[i - 1]);
  assert.deepEqual(seq(closing), [LID.open, LID.half, LID.low]); assert.deepEqual(seq(opening), [LID.rise, LID.riseHalf, LID.wide, LID.open]);
  assert.equal(closing(-3), LID.open); assert.equal(opening(5), LID.open); assert.equal(lower(LID.half, LID.shut), LID.shut); assert.equal(lower(LID.low, LID.open), LID.low); assert.equal(lower(LID.open, LID.wide), LID.wide);
  const make = (eyes = { 0: [[1, 1, 2, 2]] }) => { const v = girl(); Object.defineProperty(v, 'sheet', { value: { meta: { tags: { idle: { from: 0, to: 0 }, walk_up: { from: 2, to: 2 }, cute_a: { from: 1, to: 1, fps: 8 } }, eyes } } }); v.life.blinker.next = 1e9; v.life.seed = 0.3; wait(v, 1); return v; };
  const v = make(); v.playEased('cute_a', 0.95); v.action.bounce = 1; v.jiggleK = 1;
  assert.ok(!v.shown && v.busy, '目を細めているあいだは、まだ立ち姿'); assert.ok(v.leanNow() !== undefined && v.stood > 0);
  const lids = []; let before = 0, pose = 0;
  while (v.action) { const k = v.lifeNow().lid; if (k !== lids.at(-1)) lids.push(k); if (v.shown) { pose++; assert.ok(v.jig, 'ポーズに替わったとき、はずむ'); } else { before++; assert.ok(!v.jig); } v.update(1 / 120); }
  assert.ok(Math.abs(before / 120 - E.close) < 0.02 && Math.abs(pose / 120 - 0.95) < 0.02, `目を細める ${before / 120}・ポーズ ${pose / 120} 秒`);
  assert.deepEqual(lids, [LID.open, LID.half, LID.low, LID.rise, LID.riseHalf, LID.wide, LID.open, LID.half, LID.low]);
  assert.equal(v.lifeNow().lid, LID.rise, '立ち姿に戻って、目を開く'); wait(v, E.open + 0.05); assert.equal(v.lifeNow().lid, LID.open);
  const back = make(); back.face(0, -1); back.playEased('cute_a', 0.95); assert.ok(back.shown, '後ろ姿は、すぐに替わる');
  const shut = make({}); shut.playEased('cute_a', 0.95); assert.ok(shut.shown, '目の枠が無い子は、すぐに替わる');
  const hit = make(); hit.playEased('cute_a', 0.95); hit.play('hit', { once: true }); hit.update(2); assert.ok(!hit.action && hit.lifeNow().lid === LID.open, '途中で当たったら、目を細める動きは、そこで終わり');
}
console.log(`動きに反応する髪・目を細める：${ids.length} 枚・${drawn} 形 OK`);
