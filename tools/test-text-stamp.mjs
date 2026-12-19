// File: tools/test-text-stamp.mjs
// 動く字を絵にして貼る（2026-12-19。ui/textStamp.js）：
//   動かない字・位置だけ動く字は、そのまま描く／大きさ・傾きが変わる字は、絵で貼る／止まったら、また、そのまま／
//   絵を作る回数は少ない（弾むあいだに、段ごとに作り直さない）／呼ぶたびに作り直すグラデーションの字で、絵を作り続けない／
//   貼る位置と大きさ・影と、なめらかさの戻し方／大きすぎる字は、そのまま／止める・GPU が戻ったら空に
import assert from 'node:assert/strict';
import { installTextStamp, textStampTick, setTextStampEnabled, textStampStats, textStampClear, textStampDebug } from '../src/ui/textStamp.js';
import { gpuResetNow } from '../src/ui/gpuReset.js';

// ---- にせの画面（2D）：呼ばれたことを覚えるだけ ----
function fakeCanvas() {
  const cv = { width: 0, height: 0 };
  const c = {
    canvas: cv, font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', direction: 'ltr', fillStyle: '#000', strokeStyle: '#000',
    lineWidth: 1, lineJoin: 'miter', miterLimit: 10, lineCap: 'butt', shadowColor: 'rgba(0, 0, 0, 0)', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0,
    calls: [],
    setTransform(...a) { this.m = a; },
    measureText(text) {
      const px = Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 10);
      const w = String(text).length * px * 0.6;
      const left = this.textAlign === 'center' ? w / 2 : 0;
      return { width: w, actualBoundingBoxLeft: left, actualBoundingBoxRight: w - left, actualBoundingBoxAscent: px * 0.8, actualBoundingBoxDescent: px * 0.2 };
    },
    fillText(...a) { this.calls.push(['fillText', ...a]); },
    strokeText(...a) { this.calls.push(['strokeText', ...a]); }
  };
  cv.getContext = () => c;
  cv.ctx = c;
  return cv;
}
const made = [];
const makeCanvas = () => { const cv = fakeCanvas(); made.push(cv); return cv; };

function fakeScreen() {
  const g = {
    m: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 },
    font: 'bold 20px sans-serif', textAlign: 'center', textBaseline: 'middle', direction: 'ltr', fillStyle: '#ff4fa3', strokeStyle: '#2a0a1c',
    lineWidth: 4, lineJoin: 'round', miterLimit: 10, lineCap: 'butt', shadowColor: 'rgba(0, 0, 0, 0)', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, imageSmoothingEnabled: false,
    log: [],
    getTransform() { return { ...this.m }; },
    getLineDash: () => [],
    fillText(...a) { this.log.push(['fillText', ...a]); },
    strokeText(...a) { this.log.push(['strokeText', ...a]); },
    drawImage(...a) { this.log.push(['drawImage', ...a, { shadow: this.shadowColor, smooth: this.imageSmoothingEnabled }]); }
  };
  return g;
}
const scaleTo = (g, s, rot = 0) => { g.m = { a: s * Math.cos(rot), b: s * Math.sin(rot), c: -s * Math.sin(rot), d: s * Math.cos(rot), e: 0, f: 0 }; };
const count = (g, name) => g.log.filter((r) => r[0] === name).length;
const frame = (g) => { textStampTick(); g.log.length = 0; };

const g = installTextStamp(fakeScreen(), { makeCanvas });
assert.equal(g.__textStamp, true);
const again = installTextStamp(g, { makeCanvas });
assert.equal(again, g, '同じ画面に 2 回呼んでも、包むのは 1 回');

// 1. 動かない字：ずっと、そのまま描く（絵は作らない）
textStampStats(true);
for (let i = 0; i < 40; i++) { frame(g); g.fillText('HP 120', 100, 20); g.strokeText('HP 120', 100, 20); }
let st = textStampStats(true);
assert.equal(st.stamped, 0, '動かない字は、絵で貼らない');
assert.equal(st.made, 0);
assert.equal(st.native, 80);
assert.equal(count(g, 'fillText'), 1);

// 2. 位置だけ動く字（同じ大きさで、x・y が毎コマ違う）：そのまま描く
for (let i = 0; i < 20; i++) { frame(g); g.fillText('ふわっ', 100 + i * 3, 50 - i); }
st = textStampStats(true);
assert.equal(st.stamped, 0, '位置だけ動く字は、絵で貼らない');
assert.equal(st.made, 0);

// 3. 大きさが毎コマ変わる字（弾んで出る数字）：はじめの 1 回はそのまま、あとは絵で貼る。絵を作る回数は少ない
made.length = 0;
let natives = 0;
let stamps = 0;
for (let i = 0; i < 24; i++) {
  frame(g);
  scaleTo(g, 0.6 + 0.9 * Math.sin((i / 23) * Math.PI / 2));   // 0.6 → 1.5
  g.fillText('-128', 300, 200);
  natives += count(g, 'fillText');
  stamps += count(g, 'drawImage');
}
st = textStampStats(true);
assert.equal(natives, 1, 'はじめて見たコマだけ、そのまま');
assert.equal(stamps, 23);
assert.ok(st.made >= 1 && st.made <= 4, `弾むあいだに作る絵は少ない（${st.made}）`);
// 貼る位置と大きさ：絵の基準の点が、字の位置に重なる。細かさ res の絵を、1 / res にして貼る
const last = g.log.find((r) => r[0] === 'drawImage');
const cv = last[1];
assert.ok(made.includes(cv), '貼るのは、作った絵');
assert.ok(cv.width > 0 && cv.height > 0);
const res = cv.ctx.m[0];
assert.ok(res >= 1.5 * 0.999, `絵の細かさは、いまの大きさ以上（${res}）`);
assert.ok(Math.abs(last[4] - cv.width / res) < 1e-9 && Math.abs(last[5] - cv.height / res) < 1e-9, '貼る大きさ ＝ 絵の大きさ ÷ 細かさ');
assert.ok(Math.abs((300 - last[2]) * res - cv.ctx.m[4]) < 1e-6 && Math.abs((200 - last[3]) * res - cv.ctx.m[5]) < 1e-6, '絵の基準の点が、字の位置に重なる');
assert.equal(last.at(-1).smooth, true, '貼るあいだは、なめらかに');
assert.equal(g.imageSmoothingEnabled, false, '貼ったあと、なめらかさを戻す');
assert.deepEqual(cv.ctx.calls[0].slice(0, 2), ['fillText', '-128']);
assert.equal(cv.ctx.font, g.font);
assert.equal(cv.ctx.fillStyle, '#ff4fa3');

// 4. 止まったら（同じ大きさが続いたら）、また、そのまま描く
let backAt = -1;
for (let i = 0; i < 12; i++) { frame(g); g.fillText('-128', 300, 200); if (backAt < 0 && count(g, 'fillText')) backAt = i; }
assert.ok(backAt >= 4 && backAt <= 8, `止まって数コマで、そのまま描くように戻る（${backAt}）`);
st = textStampStats(true);
assert.ok(st.made <= 1, '止まったときに作り直すのは、1 回まで');

// 5. 傾いている字は、はじめから絵で（揺れる呼びかけ）。線の字は、線の太さ・つなぎ方も写す
made.length = 0;
frame(g);
scaleTo(g, 1.2, 0.08);
g.strokeText('だめ…！', 400, 300);
assert.equal(count(g, 'strokeText'), 0);
assert.equal(count(g, 'drawImage'), 1);
assert.equal(made.at(-1).ctx.lineWidth, 4);
assert.equal(made.at(-1).ctx.lineJoin, 'round');
assert.equal(made.at(-1).ctx.calls[0][0], 'strokeText');
scaleTo(g, 1);

// 6. 影つきの動く字：影は絵の中。貼るあいだは影を消し、あとで戻す
frame(g);
g.shadowColor = '#ff2d86'; g.shadowBlur = 8;
for (let i = 0; i < 4; i++) { frame(g); scaleTo(g, 1 + i * 0.1); g.fillText('♥', 500, 100); }
const sh = g.log.find((r) => r[0] === 'drawImage');
assert.ok(sh, '影つきの字も、絵で貼る');
assert.equal(sh.at(-1).shadow, 'rgba(0, 0, 0, 0)', '貼るあいだは、影を消す（影は絵の中）');
assert.equal(g.shadowColor, '#ff2d86', '貼ったあと、影の色を戻す');
assert.ok(sh[1].ctx.shadowBlur > 0, '絵の中に、影を描く');
g.shadowColor = 'rgba(0, 0, 0, 0)'; g.shadowBlur = 0;
scaleTo(g, 1);

// 7. 呼ぶたびに作り直すグラデーション（色の代わりの物）の字：毎コマ「はじめて見る字」になるので、絵は作らない
textStampStats(true);
for (let i = 0; i < 20; i++) { frame(g); scaleTo(g, 1 + i * 0.03); g.fillStyle = { grad: i }; g.fillText('どぴゅっ', 200, 200); }
st = textStampStats(true);
assert.equal(st.made, 0, '毎コマ新しいグラデーションの字で、絵を作り続けない');
assert.equal(st.native, 20);
// 同じグラデーションを使い回していれば、動く字として絵にする（ui/onoma.js の GRADS）
const grad = { grad: 'kept' };
for (let i = 0; i < 6; i++) { frame(g); scaleTo(g, 1 + i * 0.05); g.fillStyle = grad; g.fillText('どぴゅっ', 200, 200); }
st = textStampStats(true);
assert.ok(st.stamped >= 4 && st.made >= 1, '使い回したグラデーションの字は、絵で貼る');
g.fillStyle = '#ff4fa3';
scaleTo(g, 1);

// 8. 大きすぎる字（絵にすると 2048 を超える）：そのまま描く
textStampStats(true);
g.font = 'bold 900px sans-serif';
for (let i = 0; i < 5; i++) { frame(g); scaleTo(g, 2 + i * 0.2); g.fillText('大きい字です', 0, 0); }
st = textStampStats(true);
assert.equal(st.stamped, 0, '大きすぎる字は、そのまま');
assert.equal(st.native, 5);
g.font = 'bold 20px sans-serif';
scaleTo(g, 1);

// 9. 同じ字を、同じコマに、違う大きさで何か所かへ描く（動かない）：そのまま
textStampStats(true);
for (let i = 0; i < 12; i++) {
  frame(g);
  for (const s of [0.5, 0.75, 1]) { scaleTo(g, s); g.fillText('Lv', 10, 10); }
}
st = textStampStats(true);
assert.equal(st.stamped, 0, '同じ字を違う大きさで何か所かへ描いても、動いていなければ、そのまま');
scaleTo(g, 1);

// 10. 速い道：同じ大きさが何コマも続けて使われていれば、新しい字（毎コマ変わる数字）でも、覚えを増やさない
for (let i = 0; i < 30; i++) { frame(g); g.fillText('x', 1, 1); }
const recs0 = textStampStats().recs;
for (let i = 0; i < 30; i++) { frame(g); g.fillText(`EXP ${1000 + i}`, 20, 700); }
assert.equal(textStampStats().recs, recs0, '動かない大きさの字は、字ごとの覚えを作らない');

// 11. 止める：ぜんぶ、そのまま。戻すと、また絵で
setTextStampEnabled(false);
textStampStats(true);
for (let i = 0; i < 6; i++) { frame(g); scaleTo(g, 1 + i * 0.1); g.fillText('-55', 300, 200); }
st = textStampStats(true);
assert.equal(st.stamped, 0);
assert.equal(st.sprites, 0, '止めると、覚えた絵を捨てる');
setTextStampEnabled(true);
for (let i = 0; i < 6; i++) { frame(g); scaleTo(g, 1.6 + i * 0.1); g.fillText('-55', 300, 200); }
st = textStampStats(true);
assert.ok(st.stamped >= 4, '戻すと、また絵で貼る');
assert.ok(st.sprites >= 1);

// 12. 覚えた絵は、GPU が戻ったら捨てる（空の絵を貼らない）。textStampClear でも
await new Promise((r) => setTimeout(r, 60));
gpuResetNow('test');
assert.equal(textStampStats().sprites, 0, 'GPU が戻ったら、絵を捨てる');
frame(g); scaleTo(g, 2.4); g.fillText('-55', 300, 200);
assert.ok(textStampStats().sprites >= 1, '次に描くとき、作り直す');
textStampClear();
assert.equal(textStampStats().sprites, 0);

// 13. 絵がたまりすぎない：違う字を、たくさん動かしても、上限まで
let makes = 0;
textStampDebug.onMake = () => { makes += 1; };
for (let i = 0; i < 500; i++) { frame(g); scaleTo(g, 1 + (i % 7) * 0.05, 0.05); g.fillText(`字${i}`, 10, 10); }
textStampDebug.onMake = null;
assert.ok(makes >= 400);
assert.ok(textStampStats().sprites <= 320, `覚える絵は 320 まで（${textStampStats().sprites}）`);
scaleTo(g, 1);

// 14. 画面でないもの（fillText の無い物）を渡しても落ちない
assert.equal(installTextStamp(null), null);
const odd = {};
assert.equal(installTextStamp(odd), odd);

console.log('text stamp: ok');
