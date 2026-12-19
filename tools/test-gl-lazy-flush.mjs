// File: tools/test-gl-lazy-flush.mjs
// GPU にためた面を、2D の画面へ貼るのは「ほんとうに描くとき」だけ（2026-12-19。ui/glScene.js の glLazy2D・glRaw2D）：
//   包んだ画面で、save・restore・変形・色や濃さを決めるだけでは貼らない／描く命令（drawImage・fill・fillText…）の直前に 1 回だけ貼る／
//   貼るときは、描きはじめたときの変形・濃さ・重ね方に戻して貼り、あとで元に戻す／包みを外す glRaw2D は、ためた面があれば先に貼る／
//   確かめ用の eager は、前のように、触れただけで貼る／WebGL が無い所（node）では、そのまま通す／
//   絵を同じ場所へ送り直す（glInvalidate）前に、その絵を使う面が残っていれば、先に貼る（残っている面の絵が、新しい絵に変わらないように）
import assert from 'node:assert/strict';

// ---- にせの WebGL2 と、にせの 2D ----
const glCalls = [];
function fakeGL() {
  const base = {
    MAX_TEXTURE_SIZE: 0x0D33,
    getParameter: () => 8192,
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getAttribLocation: () => 0,
    getUniformLocation: () => ({}),
    createShader: () => ({}), createProgram: () => ({}), createBuffer: () => ({}), createTexture: () => ({}),
    drawArrays: (...a) => { glCalls.push(['drawArrays', ...a]); },
    texSubImage2D: (...a) => { glCalls.push(['texSubImage2D', a.length]); }
  };
  return new Proxy(base, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^[A-Z0-9_]+$/.test(k) ? 1 : () => {}) });
}
function fake2D(canvas = null) {
  const g = {
    canvas, log: [], stack: [],
    m: { a: 1.5, b: 0, c: 0, d: 1.5, e: 0, f: 0 }, globalAlpha: 1, globalCompositeOperation: 'source-over', shadowColor: 'rgba(0, 0, 0, 0)', fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '10px sans-serif',
    getTransform() { return { ...this.m }; },
    setTransform(a, b, c, d, e, f) { this.m = typeof a === 'object' ? { ...a } : { a, b, c, d, e, f }; this.log.push(['setTransform']); },
    save() { this.stack.push({ m: { ...this.m }, globalAlpha: this.globalAlpha, globalCompositeOperation: this.globalCompositeOperation, shadowColor: this.shadowColor }); this.log.push(['save']); },
    restore() { const s = this.stack.pop(); if (s) Object.assign(this, s); this.log.push(['restore']); },
    translate(x, y) { this.m.e += x; this.m.f += y; this.log.push(['translate']); },
    scale(x, y) { this.m.a *= x; this.m.d *= y; this.log.push(['scale']); },
    drawImage(img, ...r) { this.log.push(['drawImage', img, { alpha: this.globalAlpha, op: this.globalCompositeOperation, m: { ...this.m }, shadow: this.shadowColor }, ...r]); },
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    getLineDash: () => []
  };
  for (const k of ['beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'ellipse', 'rect', 'quadraticCurveTo', 'bezierCurveTo', 'rotate', 'transform', 'setLineDash', 'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'putImageData', 'getImageData', 'clip']) {
    g[k] = function (...a) { this.log.push([k, ...a]); };
  }
  return g;
}
const glCanvas = [];
globalThis.document = {
  createElement(tag) {
    assert.equal(tag, 'canvas');
    const cv = { width: 300, height: 150, addEventListener() {} };
    const g2 = fake2D(cv);
    const gl = fakeGL();
    cv.getContext = (kind) => { if (kind === 'webgl2') { glCanvas.push(cv); return gl; } return g2; };
    return cv;
  }
};

const { glSceneBegin, glSceneEnd, glSceneFlush, glQuad, glLazy2D, glRaw2D, glSceneDebug, glSceneActive, glInvalidate } = await import('../src/ui/glScene.js');

const screen = { width: 1920, height: 1080 };
const g = fake2D(screen);
const quad = () => glQuad(null, { x: 0, y: 0, z: 1 }, { x: 10, y: 0, z: 1 }, { x: 10, y: 10, z: 1 }, { x: 0, y: 10, z: 1 }, 0, 0, 1, 1, [1, 1, 1, 1]);
const blits = () => g.log.filter((r) => r[0] === 'drawImage' && r[1] === glCanvas[0]);

// 0. 始める前：ためない。包んだ画面は、そのまま通す
assert.equal(glSceneActive(), false);
assert.equal(quad(), false, '始める前は、ためない');
const p = glLazy2D(g);
assert.equal(glLazy2D(g), p, '同じ画面の包みは 1 つ');
p.fillRect(0, 0, 1, 1);
assert.equal(blits().length, 0);
assert.equal(glRaw2D(p), g, '包みを外すと、もとの画面');
assert.equal(glRaw2D(g), g, '包んでいない画面は、そのまま');
g.log.length = 0;

// 1. 始める：面をためる。触れただけ（save・変形・色や濃さ・道すじ）では貼らない
assert.equal(glSceneBegin(g, 1280, 720), true);
assert.equal(glCanvas.length, 1);
assert.ok(glCanvas[0].width >= 1920 && glCanvas[0].height >= 1080, 'GPU の板は、画面の細かさ以上');
assert.equal(quad(), true);
assert.ok(glSceneDebug.pending(g) > 0);
p.save();
p.globalAlpha = 0.3;
p.globalCompositeOperation = 'lighter';
p.shadowColor = '#ff4fa3';
p.fillStyle = '#123456';
p.translate(40, 50);
p.scale(2, 2);
p.beginPath(); p.moveTo(0, 0); p.lineTo(5, 5); p.arc(0, 0, 3, 0, 1); p.ellipse(0, 0, 3, 2, 0, 0, 1); p.rect(0, 0, 2, 2); p.closePath();
p.measureText('x'); p.getTransform(); p.createLinearGradient(0, 0, 1, 1); p.createRadialGradient(0, 0, 1, 0, 0, 2); p.setLineDash([]);
assert.equal(g.fillStyle, '#123456', '色は、もとの画面に届く');
assert.equal(blits().length, 0, '触れただけでは、貼らない');
assert.ok(glSceneDebug.pending(g) > 0);

// 2. 描く直前に、1 回だけ貼る。貼るときは、描きはじめたときの変形・濃さ・重ね方・影なしで。あとで元に戻す
p.fill();
assert.equal(blits().length, 1, '描く直前に貼る');
const b = blits()[0];
assert.equal(b[2].alpha, 1, '貼るときの濃さは、描きはじめたとき');
assert.equal(b[2].op, 'source-over');
assert.deepEqual(b[2].m, { a: 1.5, b: 0, c: 0, d: 1.5, e: 0, f: 0 }, '貼るときの変形は、描きはじめたとき');
assert.equal(b[2].shadow, 'rgba(0, 0, 0, 0)', '貼るときは、影なし');
assert.ok(g.log.findIndex((r) => r === b) < g.log.findIndex((r) => r[0] === 'fill'), '貼るのは、描く前');
assert.equal(g.globalAlpha, 0.3, '貼ったあと、濃さは元のまま');
assert.equal(g.globalCompositeOperation, 'lighter');
assert.equal(g.shadowColor, '#ff4fa3');
assert.equal(g.m.e, 40);
assert.equal(g.m.a, 3);
assert.equal(glSceneDebug.pending(g), 0);
p.fill(); p.fillRect(0, 0, 1, 1); p.drawImage({}, 0, 0);
assert.equal(blits().length, 1, 'ためた面が無ければ、貼らない');
p.restore();
assert.equal(g.globalAlpha, 1);

// 3. 描く命令は、どれも、直前に貼る。描かない命令は、どれも、貼らない
for (const k of ['drawImage', 'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'putImageData', 'getImageData', 'clip']) {
  quad();
  const n = blits().length;
  p[k]({}, 0, 0);
  assert.equal(blits().length, n + 1, `${k} の前に貼る`);
}
quad();
{
  const n = blits().length;
  assert.equal(p.canvas, screen);   // 画面そのものを読む（別の板へ写す）前にも
  assert.equal(blits().length, n + 1, 'canvas を読む前に貼る');
}
for (const k of ['save', 'restore', 'translate', 'scale', 'rotate', 'transform', 'beginPath', 'moveTo', 'lineTo', 'arc', 'ellipse', 'rect', 'closePath', 'quadraticCurveTo', 'bezierCurveTo', 'setLineDash', 'measureText', 'getTransform']) {
  quad();
  const n = blits().length;
  p[k](1, 1, 1, 1, 1, 1);
  assert.equal(blits().length, n, `${k} では貼らない`);
}
p.setTransform(1.5, 0, 0, 1.5, 0, 0);
glSceneFlush(g);
g.stack.length = 0;

// 4. 包みを外す glRaw2D：ためた面があれば、先に貼る（そのあと、もとの画面へじかに描いても、順番は同じ）
quad();
{
  const n = blits().length;
  g.globalAlpha = 0.5;
  const raw = glRaw2D(p);
  assert.equal(raw, g);
  assert.equal(blits().length, n + 1, '外すときに貼る');
  assert.equal(blits().at(-1)[2].alpha, 1, '外すときも、描きはじめたときの濃さで貼る');
  assert.equal(g.globalAlpha, 0.5);
  glRaw2D(p);
  assert.equal(blits().length, n + 1, 'ためた面が無ければ、貼らない');
  quad();
  assert.equal(glRaw2D(g), g);
  assert.equal(blits().length, n + 2, '包んでいない画面を渡しても、ためた面は貼る');
  g.globalAlpha = 1;
}

// 5. 終わり：残りを貼って、貼った回数を返す
quad();
const before = blits().length;
const flushes = glSceneEnd(g);
assert.equal(blits().length, before + 1, '終わりに、残りを貼る');
assert.equal(flushes, blits().length, '貼った回数を返す');
assert.equal(glSceneActive(), false);
assert.ok(glCalls.some((c) => c[0] === 'drawArrays'), 'GPU で描いた');

// 6. 確かめ用の eager：前のように、触れただけで貼る
g.log.length = 0;
assert.equal(glSceneBegin(g, 1280, 720), true);
glSceneDebug.eager = true;
quad();
p.save();
assert.equal(blits().length, 1, 'eager：save で貼る');
quad();
p.globalAlpha = 0.4;
assert.equal(blits().length, 2, 'eager：濃さを決めるだけで貼る');
glSceneDebug.eager = false;
glSceneEnd(g);

// 7. 絵を送り直す前に、その絵を使う面が残っていれば、先に貼る（2026-12-19：屋敷で、手前の壁の絵が、あとの壁の絵に変わっていた）
{
  g.log.length = 0;
  glCalls.length = 0;
  g.stack.length = 0;
  g.globalAlpha = 1;   // 6 の続き（濃さ 0.4 のまま）を、元に戻してから
  assert.equal(glSceneBegin(g, 1280, 720), true);
  const art = { width: 64, height: 64 }, other = { width: 64, height: 64 };
  const quadOf = (img) => glQuad(img, { x: 0, y: 0, z: 1 }, { x: 10, y: 0, z: 1 }, { x: 10, y: 10, z: 1 }, { x: 0, y: 10, z: 1 }, 0, 0, 64, 64, [1, 1, 1, 1]);
  const uploads = () => glCalls.filter((c) => c[0] === 'texSubImage2D').length;
  assert.equal(quadOf(art), true);
  assert.equal(uploads(), 1, 'はじめて使う絵を送る');
  assert.equal(quadOf(art), true);
  assert.equal(uploads(), 1, '変わっていない絵は、送り直さない');
  assert.equal(blits().length, 0);
  // 絵を描きかえた：その絵を使う面が残っているので、先に貼ってから送り直す。貼るときは、描きはじめたときの濃さで
  glInvalidate(art);
  g.globalAlpha = 0.25;
  const stale0 = glSceneDebug.stale;
  assert.equal(quadOf(art), true);
  assert.equal(blits().length, 1, '送り直す前に、残っている面を貼る');
  assert.equal(blits()[0][2].alpha, 1, '貼るときの濃さは、描きはじめたとき');
  assert.equal(g.globalAlpha, 0.25, '貼ったあと、濃さは元のまま');
  assert.equal(glSceneDebug.stale, stale0 + 1);
  assert.equal(uploads(), 2, '送り直す');
  assert.ok(glCalls.findLastIndex((c) => c[0] === 'drawArrays') < glCalls.findLastIndex((c) => c[0] === 'texSubImage2D'), '貼る（GPU で描く）のが先、送り直すのが後');
  assert.ok(glSceneDebug.pending(g) > 0, '送り直したあとの面は、ためたまま');
  g.globalAlpha = 1;
  // 残っている面が、その絵を使っていなければ、貼らずに送り直す
  glSceneFlush(g);
  const n1 = blits().length;
  assert.equal(quadOf(other), true);
  glInvalidate(art);
  assert.equal(quadOf(art), true);
  assert.equal(blits().length, n1, 'ほかの絵の面しか残っていなければ、貼らない');
  assert.equal(uploads(), 4, 'ほかの絵 1 枚と、送り直し 1 回');
  // ためた面が無ければ、貼らずに送り直す
  glSceneFlush(g);
  const n2 = blits().length;
  glInvalidate(art);
  assert.equal(quadOf(art), true);
  assert.equal(blits().length, n2);
  // 確かめ用の eager：前のように、そのときの濃さで貼る
  glSceneDebug.eager = true;
  glInvalidate(art);
  g.globalAlpha = 0.5;
  assert.equal(quadOf(art), true);
  assert.equal(blits().at(-1)[2].alpha, 0.5, 'eager：そのときの濃さのまま貼る');
  g.globalAlpha = 1;
  glSceneDebug.eager = false;
  glSceneEnd(g);
}

console.log('gl lazy flush: ok');
