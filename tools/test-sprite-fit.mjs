// File: tools/test-sprite-fit.mjs
// ドット絵の組み込みの、コマの大きさ・穴・輪郭の計算（tools/sprite-fit.mjs。2026-12-24）
import assert from 'node:assert/strict';
import { despillEdge, dropHalo, enlarge, fillCloth, fillHoles, findHoles, fitScales, isDamage, keyBackground, measureFinal, unmixRim } from './sprite-fit.mjs';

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

// ---- 大きい元絵（216×324 など。2026-12-24） ----
const KEY = [255, 0, 255], PURPLE = [130, 30, 140], CLOTH = [225, 60, 215];
const mix = (c, t) => c.map((v, i) => Math.round(v * (1 - t) + KEY[i] * t));
const purple = (c) => Math.min(c[0], c[2]) - c[1];

// 6. 背景を抜く：外側と、囲まれた「背景の色そのもの」は抜く。背景に近いだけのピンクの服は残す。レースの子は、囲まれた近い色も抜く
{
  const paint = () => { const f = box(make(40, 40), 0, 0, 39, 39, KEY); box(f, 6, 6, 33, 33, BLACK); box(f, 9, 9, 18, 30, CLOTH); box(f, 22, 9, 30, 30, KEY); return f; };
  const f = paint();
  assert.ok(keyBackground(f) > 0, '背景に近い色の服を残した数を返す');
  assert.equal(at(f, 1, 1)[3], 0); assert.equal(at(f, 26, 20)[3], 0, '腕と体の間の背景');
  assert.deepEqual(at(f, 13, 20), [...CLOTH, 255], '背景に近い色の服は残す');
  const g = paint();
  keyBackground(g, { lace: true });
  assert.equal(at(g, 13, 20)[3], 0, '透けたレースの子は、囲まれた所も背景');
}

// 7. ふちに混ざったマゼンタを抜いて、混ざる前の色に戻す。ピンクの服のふちは、ピンクのまま
{
  const LINE = [40, 30, 35];
  const f = box(make(30, 30), 5, 5, 24, 24, LINE);
  box(f, 5, 5, 24, 5, mix(LINE, 0.5));
  assert.ok(unmixRim(f) >= 20);
  const c = at(f, 14, 5);
  assert.ok(purple(c) < 12 && LINE.every((v, i) => Math.abs(c[i] - v) < 12), `元の黒い輪郭に戻る（${c}）`);
  const p = box(make(30, 30), 5, 5, 24, 24, PINK);
  unmixRim(p);
  assert.deepEqual(at(p, 14, 5), [...PINK, 255]);
}

// 8. 黒い輪郭の外に付いた、明るい桃色の点を消す。輪郭の外でも、同じ色の面が続く所（しっぽのハートなど）は消さない
{
  const f = box(make(30, 30), 6, 6, 23, 23, BLACK);
  box(f, 8, 8, 21, 21, GOLD); box(f, 12, 5, 12, 5, [240, 90, 220]);
  assert.equal(dropHalo(f), 1); assert.equal(at(f, 12, 5)[3], 0); assert.equal(at(f, 12, 6)[3], 255);
  const h = box(make(30, 30), 6, 14, 23, 23, BLACK);
  box(h, 10, 6, 18, 13, [240, 90, 220]);
  assert.equal(dropHalo(h), 0);
}

// 9. 大きい絵の穴：服の色とじかに接していれば服の抜け。ぐるりと黒い輪郭で囲まれていれば、本当のすき間
{
  const k = (324 / 110) ** 2;
  const f = box(make(80, 80), 2, 2, 77, 77, PURPLE);
  box(f, 10, 10, 29, 29, null);                                  // 紫の面の、400 画素の抜け
  box(f, 40, 40, 63, 63, BLACK); box(f, 43, 43, 60, 60, null);   // 輪郭に囲まれた、324 画素のすき間
  const [cloth, gap] = findHoles(f, Math.round(Math.sqrt(k))).sort((a, b) => b.size - a.size);
  assert.equal(cloth.lined, 0); assert.equal(gap.lined, 1);
  assert.equal(isDamage(cloth, k), true); assert.equal(isDamage(gap, k), false);
  assert.equal(fillHoles(f, k, [cloth, gap]), 400);
  assert.deepEqual(at(f, 20, 20), [...PURPLE, 255]); assert.equal(at(f, 50, 50)[3], 0);
  const lined = { size: 100, dark: 0.6, pink: 0.35, lined: 1 };   // 輪郭で囲まれた、目隠しのハート
  assert.equal(isDamage(lined, k), false); assert.equal(isDamage(lined, k, true), true, '紫の飾りが多い子（CLOTH_LOOSE）だけ埋める');
  assert.equal(isDamage({ size: 100, dark: 0.2, pink: 0.1, lined: 0.2 }, k), false, '白い服・肌に囲まれたすき間は残す');
}

// 10. 背景と同じ色で塗られた服（CLOTH_FILL）
{
  const f = box(make(40, 40), 5, 5, 34, 34, PURPLE);
  box(f, 10, 10, 19, 19, null);
  assert.equal(fillCloth(f, { color: [148, 36, 156], min: 12, pink: 0.3 }), 100);
  assert.deepEqual(at(f, 15, 15), [148, 36, 156, 255]);
}
console.log('test-sprite-fit: ok');
