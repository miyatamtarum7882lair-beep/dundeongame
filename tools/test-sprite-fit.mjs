// File: tools/test-sprite-fit.mjs
// ドット絵の組み込みの、コマの大きさ・穴・輪郭の計算（tools/sprite-fit.mjs。2026-12-24）
import assert from 'node:assert/strict';
import { despillEdge, enlarge, fillHoles, findHoles, fitScales, measureFinal } from './sprite-fit.mjs';

const GREEN = [0, 200, 0], PINK = [250, 120, 180], GOLD = [230, 190, 60], BLACK = [20, 10, 20];
const make = (w, h) => ({ data: Buffer.alloc(w * h * 4), w, h, feetX: (w - 1) / 2 });
const box = (f, x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * f.w + x) * 4; for (let k = 0; k < 3; k++) f.data[i + k] = c ? c[k] : 0; f.data[i + 3] = c ? 255 : 0; } return f; };
const at = (f, x, y) => [...f.data.subarray((y * f.w + x) * 4, (y * f.w + x) * 4 + 4)];

// 1. 測る：耳（緑でない）を除かない高さ・足の下の余白・頭の幅
{
  const f = make(64, 96);
  box(f, 28, 10, 30, 19, PINK); box(f, 22, 20, 41, 39, GREEN); box(f, 26, 40, 37, 91, PINK);
  assert.deepEqual(measureFinal(f), { top: 10, bottom: 91, tall: 82, head: 20 });
  assert.equal(measureFinal(make(8, 8)), null);
}

// 2. 小さく描かれたコマだけを広げる
{
  const m = (tall, head) => ({ tall, head });
  assert.deepEqual(fitScales('charm', [m(80, 20), m(80, 20), m(64, 16)]), [1, 1, 1.25]);
  assert.deepEqual(fitScales('attack_up', [m(80, 20), m(72, 20)]), [1, 1], '踏みこんで低いだけ（頭は同じ大きさ）なら、広げない');
  assert.deepEqual(fitScales('bind_up', [m(72, 20), m(80, 20)]), [80 / 72, 1], 'いつも立っている動きは、髪が広がって頭の幅が同じに見えても、高さで決める');
  assert.deepEqual(fitScales('down', [m(50, 20), m(80, 20)]), [1, 1], '座りこみは、低いまま');
  assert.equal(fitScales('charm', [m(80, 20), m(20, 5)])[1], 1.4, '広げすぎない');
}

// 3. 広げる：最近傍・足の下の余白を落とす・真ん中は真ん中のまま
{
  const f = box(make(4, 4), 1, 0, 2, 2, PINK);
  const e = enlarge(f, 2, 1);
  assert.equal(e.w, 8); assert.equal(e.h, 6); assert.equal(e.feetX, 3.5);
  assert.deepEqual(at(e, 2, 5), [...PINK, 255]); assert.equal(at(e, 1, 5)[3], 0);
}

// 4. 穴：ピンクの面の穴は埋める（となりの金色はにじませない）。黒い輪郭に囲まれたすき間は残す。外とつながった透明は穴ではない
{
  const f = box(make(30, 30), 2, 2, 27, 27, PINK);
  box(f, 10, 9, 14, 9, GOLD); box(f, 10, 10, 14, 13, null);   // 20 画素の傷。上は金色の飾り
  box(f, 20, 20, 20, 20, null);                                // 1 画素の傷
  box(f, 3, 18, 9, 26, BLACK); box(f, 4, 19, 8, 25, null);     // 輪郭に囲まれた、腕と体のすき間（35 画素）
  assert.equal(findHoles(f).length, 3);
  assert.equal(fillHoles(f), 21);
  assert.deepEqual(at(f, 12, 10), [...PINK, 255], '金色がにじまない');
  assert.deepEqual(at(f, 20, 20), [...PINK, 255]);
  assert.equal(at(f, 6, 22)[3], 0, '本物のすき間は、あいたまま');
  assert.equal(at(f, 0, 0)[3], 0);
  assert.equal(fillHoles(f), 0, '2 度めは、何もしない');
}

// 5. 輪郭に混ざったマゼンタは抜く。もともとピンクの服の輪郭は、そのまま
{
  const f = box(make(12, 12), 2, 2, 9, 9, [90, 80, 85]);
  box(f, 2, 2, 9, 2, [142, 1, 145]);
  assert.equal(despillEdge(f), 8);
  const [r, g, b] = at(f, 5, 2);
  assert.ok(Math.min(r, b) - g <= 10, `紫みが残っている（${r},${g},${b}）`);
  const p = box(make(12, 12), 2, 2, 9, 9, PINK);
  assert.equal(despillEdge(p), 0);
}
console.log('test-sprite-fit: ok');
