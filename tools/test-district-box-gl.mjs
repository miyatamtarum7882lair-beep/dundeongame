// File: tools/test-district-box-gl.mjs
// 繁華街・学園・東洋の町の家具の箱を、GPU にためる（2026-12-19。ui/district3d.js の drawBoxGL）：
//   ためていないときは描かない（false。2D の描き方へ回る）／面の数：南の面（色だけなら 3 枚・低い箱は 2 枚・絵なら帯ごと）・
//   上面（絵があるとき 1 枚）・横の面（カメラが、その面の外にいるときだけ）／inset で箱が内へ縮む／土台（baseS…）より下は描かない／
//   濃さ alpha は、どの面の色にも掛かる／見えていない家具（dim）は、面の色を暗くする（黒い四角を重ねない）・tint は dim より先／
//   絵は、アトラスへ 1 回だけ送る／階の数 stories で、正面の絵をくり返す
import assert from 'node:assert/strict';

// ---- にせの WebGL2 と、にせの 2D（tools/test-gl-lazy-flush.mjs と同じ形。貼るときの点を写しておく） ----
let sent = null;
let uploads = 0;
function fakeGL() {
  const base = {
    getParameter: () => 8192,
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getAttribLocation: () => 0,
    getUniformLocation: () => ({}),
    createShader: () => ({}), createProgram: () => ({}), createBuffer: () => ({}), createTexture: () => ({}),
    bufferSubData: (target, off, data, srcOff, len) => { sent = Array.from(data.subarray(srcOff, srcOff + len)); },
    texSubImage2D: () => { uploads += 1; }
  };
  return new Proxy(base, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^[A-Z0-9_]+$/.test(k) ? 1 : () => {}) });
}
function fake2D(canvas = null) {
  const g = {
    canvas, m: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, globalAlpha: 1, globalCompositeOperation: 'source-over', shadowColor: 'rgba(0, 0, 0, 0)', filter: 'none', imageSmoothingEnabled: false,
    getTransform() { return { ...this.m }; },
    setTransform(a, b, c, d, e, f) { this.m = typeof a === 'object' ? { a: a.a, b: a.b, c: a.c, d: a.d, e: a.e, f: a.f } : { a, b, c, d, e, f }; }
  };
  for (const k of ['save', 'restore', 'drawImage', 'beginPath', 'fill', 'fillRect', 'clearRect', 'translate', 'scale']) g[k] = () => {};
  return g;
}
globalThis.document = {
  createElement() {
    const cv = { width: 300, height: 150, addEventListener() {} };
    const g2 = fake2D(cv);
    const gl = fakeGL();
    cv.getContext = (kind) => (kind === 'webgl2' ? gl : g2);
    return cv;
  }
};

const { glSceneBegin, glSceneEnd, glSceneFlush, glSceneDebug } = await import('../src/ui/glScene.js');
const { drawBoxGL, hexRgb } = await import('../src/ui/district3d.js');
const { SHADE01, LIGHT_STOPS } = await import('../src/ui/dungeon3d.js');

const FLOATS = 16;   // 1 点：x, y, w, u, v, rx, ry, rw, rh, r, g, b, a, 行, 種類, もや（2026-12-24：ui/glScene.js の glFx）
const T = 32;
// にせの遠近：地面の点を、そのまま画面へ（高さは上へ）。tx：カメラの x
const persp = (tx) => ({ tx, ground: (wx, wy, h = 0) => ({ x: wx, y: wy - h, z: 1, s: 1 }) });
const screen = { width: 1920, height: 1080 };
const g = fake2D(screen);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-5, `${msg}（${a} ≠ ${b}）`);

/** ためた面を貼って、点の並びを返す（1 枚 = 6 点） */
function take() {
  sent = null;
  glSceneFlush();
  const d = sent ?? [];
  const verts = [];
  for (let o = 0; o + FLOATS <= d.length; o += FLOATS) verts.push({ x: d[o], y: d[o + 1], u: d[o + 3], v: d[o + 4], rect: d.slice(o + 5, o + 9), col: d.slice(o + 9, o + 13) });
  const quads = [];
  for (let i = 0; i + 6 <= verts.length; i += 6) quads.push([verts[i], verts[i + 1], verts[i + 2], verts[i + 5]]);
  return quads;
}
const colorBox = { cap: null, face: null, faceColor: '#804020', sideColor: '#402010', showW: false, showE: false, showS: true };

// 0. ためていないとき：描かない（呼んだ側が、2D の描き方へ回る）
assert.equal(drawBoxGL(persp(0), 0, 0, T, 40, colorBox), false, 'ためていないときは false');

assert.equal(glSceneBegin(g, 1280, 720), true);

// 1. 色だけの箱：南の面は 3 枚（上の帯・下へ暗くなる帯・上の端の明るい線）
assert.equal(drawBoxGL(persp(16), 0, 0, T, 40, colorBox), true);
assert.equal(glSceneDebug.pending(g), 18, '南の面 3 枚（18 点）');
{
  const q = take();
  assert.equal(q.length, 3);
  const c = hexRgb('#804020');
  // 上の帯：高さ 40 → 8（土台 0 ＋ 8）。南の辺（y = T）に立つ
  assert.deepEqual([q[0][0].x, q[0][0].y, q[0][1].x, q[0][2].y], [0, T - 40, T, T - 8]);
  for (let k = 0; k < 3; k++) near(q[0][0].col[k], c[k], '上の帯は、面の色');
  near(q[0][0].col[3], 1, '濃さ 1');
  // 下の帯：下の端は、0.55 倍に暗い
  for (let k = 0; k < 3; k++) { near(q[1][0].col[k], c[k], '下の帯の上の端'); near(q[1][2].col[k], c[k] * 0.55, '下の帯の下の端'); }
  assert.deepEqual([q[1][2].y, q[1][3].y], [T, T], '地面まで');
  // 明るい線：白・濃さ 0.18・高さ 2
  assert.deepEqual(q[2][0].col.map((v) => Math.round(v * 100) / 100), [1, 1, 1, 0.18]);
  assert.equal(q[2][2].y - q[2][0].y, 2);
  // 絵が無い面は、白い 1 点の絵を使う（u・v は 1〜2）
  assert.deepEqual([q[0][0].u, q[0][0].v, q[0][2].u, q[0][2].v], [1, 1, 2, 2]);
}

// 2. 低い箱（高さが、土台 ＋ 8 まで）：暗くなる帯は無い（2 枚）
drawBoxGL(persp(16), 0, 0, T, 8, colorBox);
assert.equal(take().length, 2, '低い箱は 2 枚');

// 3. 南の面を見せない・土台が箱より高い：描かない
drawBoxGL(persp(16), 0, 0, T, 40, { ...colorBox, showS: false });
assert.equal(take().length, 0, '南を見せないなら 0 枚');
drawBoxGL(persp(16), 0, 0, T, 40, { ...colorBox, baseS: 40 });
assert.equal(take().length, 0, '土台が箱の高さなら 0 枚');
drawBoxGL(persp(16), 0, 0, T, 40, { ...colorBox, baseS: 20 });
{
  const q = take();
  assert.equal(q.length, 3);
  assert.equal(q[1][2].y, T - 20, '下の帯は、土台の高さまで');
}

// 4. 横の面：カメラが、その面の外にいるときだけ（西の面は、カメラが箱より西。東の面は、箱より東）
const sides = { ...colorBox, showS: false, showW: true, showE: true };
drawBoxGL(persp(-50), 0, 0, T, 40, sides);
{
  const q = take();
  assert.equal(q.length, 1, 'カメラが西：西の面だけ');
  assert.deepEqual([q[0][0].x, q[0][1].x], [0, 0], '西の辺');
  const c = hexRgb('#402010');
  for (let k = 0; k < 3; k++) near(q[0][0].col[k], c[k], '横の面の色');
}
drawBoxGL(persp(100), 0, 0, T, 40, sides);
{
  const q = take();
  assert.equal(q.length, 1, 'カメラが東：東の面だけ');
  assert.deepEqual([q[0][0].x, q[0][1].x], [T, T], '東の辺');
}
drawBoxGL(persp(16), 0, 0, T, 40, sides);
assert.equal(take().length, 0, 'カメラが箱の上：横の面は無い');
drawBoxGL(persp(-50), 0, 0, T, 40, { ...sides, baseW: 40 });
assert.equal(take().length, 0, '西の土台が箱の高さなら、西の面は無い');

// 5. inset：箱が内へ縮む（脚のある家具）
drawBoxGL(persp(-50), 0, 0, T, 40, { ...colorBox, showW: true, inset: 4 });
{
  const q = take();
  assert.equal(q.length, 4, '西 1 枚 ＋ 南 3 枚');
  assert.deepEqual([q[0][0].x, q[0][0].y, q[0][1].y], [4, 4 - 40, T - 4 - 40], '西の面は 4 内側');
  assert.deepEqual([q[1][0].x, q[1][1].x, q[1][0].y], [4, T - 4, T - 4 - 40], '南の面も 4 内側');
}

// 6. 上面の絵：1 枚。アトラスへ送るのは 1 回だけ。切り出し（sx・sy）も
const capImg = { width: T, height: T };
uploads = 0;
drawBoxGL(persp(16), 0, 0, T, 40, { ...colorBox, cap: capImg, showS: false });
drawBoxGL(persp(16), 64, 0, T, 40, { ...colorBox, cap: capImg, showS: false });
{
  const q = take();
  assert.equal(q.length, 2, '上面 1 枚ずつ');
  assert.equal(uploads, 1, '同じ絵は、1 回だけ送る');
  assert.deepEqual([q[0][0].x, q[0][0].y, q[0][2].x, q[0][2].y], [0, -40, T, T - 40], '上面は、箱の高さに');
  assert.deepEqual([q[0][0].u, q[0][0].v, q[0][2].u, q[0][2].v], [0, 0, T, T]);
  assert.deepEqual(q[0][0].rect.slice(2), [T, T], '絵の大きさ');
  assert.deepEqual(q[0][0].col, [1, 1, 1, 1]);
}
const sheet = { width: 128, height: 64 };
drawBoxGL(persp(16), 0, 0, T, 40, { ...colorBox, cap: { img: sheet, sx: 32, sy: 16 }, showS: false });
{
  const q = take();
  assert.deepEqual([q[0][0].u, q[0][0].v, q[0][2].u, q[0][2].v], [32, 16, 32 + T, 16 + T], '切り出しの場所');
}

// 7. 濃さ alpha：どの面の色にも掛かる（明るい線は 0.18 × alpha）
drawBoxGL(persp(-50), 0, 0, T, 40, { ...colorBox, cap: capImg, showW: true }, { alpha: 0.5 });
{
  const q = take();
  assert.equal(q.length, 5, '西・上面・南 3 枚');
  for (const k of [0, 1, 2, 3]) near(q[k][0].col[3], 0.5, `面 ${k} の濃さ`);
  near(q[4][0].col[3], 0.09, '明るい線の濃さ');
}

// 8. 見えていない家具（dim）：面の色を暗くする。黒い四角を重ねない（面の数は同じ）
drawBoxGL(persp(-50), 0, 0, T, 40, { ...colorBox, cap: capImg, showW: true }, { dim: 0.5 });
{
  const q = take();
  assert.equal(q.length, 5, '面の数は、暗くしても同じ');
  const s = SHADE01(0.5);
  const side = hexRgb('#402010'), face = hexRgb('#804020');
  for (let k = 0; k < 3; k++) {
    assert.ok(s[k] < 1 && s[k] > 0, '暗くする色');
    near(q[0][0].col[k], side[k] * s[k], '横の面');
    near(q[1][0].col[k], s[k], '上面');
    near(q[2][0].col[k], face[k] * s[k], '南の面');
    near(q[3][2].col[k], face[k] * 0.55 * s[k], '南の面の下の端');
  }
  near(q[0][0].col[3], 1, '濃さは変わらない');
}
// tint は dim より先（学園・東洋の町の置き物の色）
drawBoxGL(persp(16), 0, 0, T, 40, { ...colorBox, cap: capImg, showS: false }, { dim: 0.5, tint: [0.2, 0.4, 0.6] });
{
  const q = take();
  for (const [k, v] of [0.2, 0.4, 0.6].entries()) near(q[0][0].col[k], v, 'tint の色');
}

// 9. 正面の絵：そのまま 1 枚。lit（灯りの当たる壁）は、帯ごと ＋ 上の端の光。stories で、絵をくり返す
const faceImg = { width: T, height: 64 };
drawBoxGL(persp(16), 0, 0, T, 64, { ...colorBox, face: faceImg });
{
  const q = take();
  assert.equal(q.length, 1, '絵の正面は 1 枚');
  assert.deepEqual([q[0][0].v, q[0][2].v, q[0][2].u], [0, 64, T]);
  assert.deepEqual([q[0][0].y, q[0][2].y], [T - 64, T]);
}
drawBoxGL(persp(16), 0, 0, T, 64, { ...colorBox, face: faceImg, lit: true });
{
  const q = take();
  assert.equal(q.length, LIGHT_STOPS.length - 1 + 1, '帯ごと ＋ 光 1 枚');
  // 帯は、上から下へ、すき間なく続く。下ほど暗い
  for (let k = 0; k < LIGHT_STOPS.length - 2; k++) { near(q[k][2].y, q[k + 1][0].y, '帯の境'); near(q[k][2].v, q[k + 1][0].v, '絵の境'); }
  assert.ok(q[LIGHT_STOPS.length - 2][2].col[0] < q[0][0].col[0], '下ほど暗い');
  near(q.at(-1)[0].col[3], 0.10, '光の濃さ');
}
drawBoxGL(persp(16), 0, 0, T, 128, { ...colorBox, face: faceImg, stories: 2 });
{
  const q = take();
  assert.equal(q[0][2].v, 128, '2 階ぶん、絵をくり返す');
}
// 横の面の絵：西は 0.72・東は 0.62 の暗さ
const sideImg = { width: T, height: 64 };
drawBoxGL(persp(-50), 0, 0, T, 64, { ...sides, sideImg });
{
  const q = take();
  const s = SHADE01(0.72);
  for (let k = 0; k < 3; k++) near(q[0][0].col[k], s[k], '西の面の暗さ');
  assert.deepEqual([q[0][2].u, q[0][2].v], [T, 64]);
}

glSceneEnd();
assert.equal(drawBoxGL(persp(16), 0, 0, T, 40, colorBox), false, '終わったあとは、ためない');

console.log('district box gl: ok');
