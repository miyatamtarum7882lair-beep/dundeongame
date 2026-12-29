// File: tools/test-sprite-fit.mjs
// ドット絵の組み込みの、コマの大きさ・穴・輪郭の計算（tools/sprite-fit.mjs。2026-12-24）
import assert from 'node:assert/strict';
import { despillEdge, dropHalo, dropStain, enlarge, flopLegs, fillCloth, fillHoles, fillKeyPaint, findHoles, fitScales, isDamage, keyBackground, measureFinal, unmixRim } from './sprite-fit.mjs';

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

// 8b. 黒い輪郭のそとに残った、暗い赤の線（36 色に減らした絵。2026-12-29）は消す。赤い羽・しっぽ（内側に赤が続く）と、輪郭の内側の赤は残す
{
  const RED = [141, 24, 57], LIT = [212, 56, 92];
  const f = box(make(40, 40), 8, 8, 30, 30, BLACK);
  box(f, 11, 11, 27, 27, [240, 200, 180]); box(f, 14, 14, 20, 14, RED);   // 服の中の赤い線
  box(f, 7, 12, 7, 19, RED); box(f, 31, 25, 31, 25, RED);                 // 輪郭のそとの、8 画素の線と 1 画素の点
  assert.equal(dropStain(f), 9);
  assert.equal(at(f, 7, 15)[3], 0); assert.equal(at(f, 31, 25)[3], 0); assert.equal(at(f, 8, 15)[3], 255); assert.equal(at(f, 16, 14)[3], 255);
  const g = box(make(40, 40), 8, 8, 30, 30, BLACK);
  box(g, 1, 14, 7, 20, RED); box(g, 2, 15, 7, 19, LIT);                   // 赤いふちの羽
  assert.equal(dropStain(g), 0);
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

// 11. 瞳・服が、背景と同じ色で塗られている子（KEY_PAINT。2026-12-26）：瞳と服だけを埋め、足の間・髪と首のすき間は残す
{
  const SKIN = [255, 220, 205], VIOLET = [168, 92, 214], CLOTH = [161, 75, 174], SHADE = [115, 52, 114];
  const f = make(200, 324);
  for (const x of [0, 100]) {                                                        // 2 コマ横並び（2 コマ目は、座って低い）
    const y0 = x ? 160 : 20;
    box(f, x + 20, y0, x + 79, 319, SKIN); box(f, x + 20, y0, x + 79, y0 + 9, GREEN);
  }
  box(f, 40, 80, 43, 82, null);                                                      // 瞳（高さ 0.2）
  box(f, 57, 77, 62, 82, BLACK); box(f, 59, 79, 60, 80, null); box(f, 57, 75, 62, 76, GREEN);   // 髪のそばの、輪郭で囲まれたすき間（同じ高さ）
  box(f, 37, 157, 62, 182, BLACK); box(f, 40, 160, 59, 179, null);                   // 輪郭で囲まれた服（高さ 0.5）
  box(f, 45, 287, 54, 306, BLACK); box(f, 48, 290, 51, 303, null);                   // 足の間（高さ 0.92）
  box(f, 140, 190, 143, 192, null);                                                  // 座ったコマの瞳（コマごとの高さで測る）
  const n = fillKeyPaint(f, { iris: VIOLET, eye: 0.31, cloth: [CLOTH, SHADE], body: [0.36, 0.74] }, 2, 3);
  assert.equal(n, 12 + 400 + 12);
  assert.deepEqual(at(f, 41, 81), [...VIOLET, 255]); assert.deepEqual(at(f, 141, 191), [...VIOLET, 255]);
  assert.equal(at(f, 59, 79)[3], 0, '髪のそばのすき間'); assert.equal(at(f, 49, 295)[3], 0, '足の間');
  assert.deepEqual(at(f, 45, 165), [...CLOTH, 255]); assert.deepEqual(at(f, 59, 170), [...SHADE, 255], '服の右のふちは、影の色');
  const g = make(100, 324); box(g, 20, 20, 79, 319, SKIN); box(g, 40, 160, 59, 179, null);
  assert.equal(fillKeyPaint(g, { iris: VIOLET }, 1, 3), 0, '服の色の無い子は、服の高さを埋めない');
}

// 12. 腰から下だけの左右反転（HALF_FLOP。2026-12-26）：横の髪は動かず、足だけが入れ替わる。腰の中心が足元の中心とずれていても、段がつかない
{
  const f = make(60, 100); f.feetX = 32;                                             // 足元の中心は 32、腰の中心は 30
  box(f, 22, 10, 38, 29, PINK); box(f, 39, 12, 46, 40, GREEN);                       // 頭・右だけの横の髪
  box(f, 20, 30, 40, 69, PINK);                                                      // 胴
  box(f, 22, 70, 28, 85, GOLD); box(f, 32, 70, 38, 99, GOLD);                        // 右の足が前（長い）
  const g = flopLegs(f, [0.4, 0.75]), d = Math.round(g.feetX - f.feetX);
  assert.deepEqual(at(g, 42 + d, 20), [...GREEN, 255], '横の髪は、同じ側'); assert.equal(at(g, 18 + d, 20)[3], 0);
  const wide = (y) => { let n0 = -1, n1 = -1; for (let x = 0; x < g.w; x++) if (at(g, x, y)[3]) { if (n0 < 0) n0 = x; n1 = x; } return [n0 - d, n1 - d]; };
  assert.deepEqual(wide(35), [20, 46]); assert.deepEqual(wide(68), [20, 40], '胴の幅も位置も、そのまま');
  assert.deepEqual(wide(95), [22, 28], '長い足が、反対側へ');
}
// 13. つなぎ目を曲げる反転（'seam'。2026-12-29）：片側だけに垂れた布は切らず、足は入れ替わる
{
  const f = make(64, 100);
  box(f, 22, 10, 42, 30, GREEN); box(f, 20, 31, 44, 60, PINK);                        // 頭・胴（左右対称）
  box(f, 24, 61, 30, 85, GOLD); box(f, 34, 61, 40, 99, GOLD);                         // 右の足が前（長い）
  box(f, 46, 40, 49, 72, BLACK);                                                      // 体の右に、離れて垂れた布（しっぽ・帯）
  const g = flopLegs(f, [0.45, 0.8, 'seam']), d = Math.round(g.feetX - f.feetX);
  const foot = (y) => { const xs = []; for (let x = 0; x < g.w; x++) if (at(g, x, y)[3]) xs.push(x - d); return [xs[0], xs.at(-1)]; };
  assert.deepEqual(foot(95), [24, 30], '長い足が、反対側へ（胴のまん中 32 で折り返す）'); assert.deepEqual(foot(15), [22, 42], '頭は、そのまま');
  let kept = 0; for (let y = 40; y <= 72; y++) kept += at(g, 47 + d, y)[3] > 0;
  assert.equal(kept, 33, '離れて垂れた布は、とちゅうで切れない');
}
console.log('test-sprite-fit: ok');
