// File: tools/test-underground-gl.mjs
// 地下の床・壁・水・鉄格子・樽を、GPU の面にためる（2026-12-25。ui/pitGL.js・ui/cellarProps.js・dungeonView の underWallGL）：
//   1. 穴 1 マス：床・陰り・壁・ふちの線の数と場所／手前の床のふちより下を切る高さが付き、あとに残らない／石の壁は、同じ形なら 1 枚の絵を使い回す
//   2. 水面：マスの外へ出ない・動いていても、絵を GPU へ送り直さない
//   3. 裂け目の底の光・波紋：同じ
//   4. 鉄格子・樽・吊り灯：絵は、はじめの 1 回だけ送る
//   5. underWallGL：壁は溶ける・格子と樽は体の所だけ・地上から見るときだけ切る・しまい忘れない
//   6. ためていないとき・しかけを切ったとき（glSceneDebug.under）は、何もためずに false（2D の描き方へ回る）
//   7. levelsRowPersp：低い床・水・草原の柱は、2D の画面に触れない。切ると、前のように 2D で描く
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';

// ---- にせの WebGL2 と、にせの 2D ----
let sent = null, uploads = 0;
function fakeGL() {
  const base = {
    getParameter: () => 8192, getShaderParameter: () => true, getProgramParameter: () => true, getAttribLocation: () => 0, getUniformLocation: () => ({}),
    createShader: () => ({}), createProgram: () => ({}), createBuffer: () => ({}), createTexture: () => ({}),
    bufferSubData: (t, off, data, o, len) => { sent = (sent ?? []).concat(Array.from(data.subarray(o, o + len))); },
    texSubImage2D: () => { uploads += 1; }
  };
  return new Proxy(base, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^[A-Z0-9_]+$/.test(k) ? 1 : () => {}) });
}
function fake2D(canvas) {
  const g = {
    canvas, drawn: 0, m: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, globalAlpha: 1, globalCompositeOperation: 'source-over', shadowColor: 'rgba(0, 0, 0, 0)', filter: 'none', imageSmoothingEnabled: false,
    getTransform() { return { ...this.m }; }, setTransform() {},
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, measureText: () => ({ width: 1 })
  };
  for (const k of ['save', 'restore', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'translate', 'scale', 'rotate', 'transform', 'clip', 'setLineDash', 'putImageData']) g[k] = () => {};
  for (const k of ['drawImage', 'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText']) g[k] = () => { g.drawn += 1; };
  return g;
}
globalThis.Path2D ??= class { addPath() {} };
globalThis.document = {
  createElement() {
    const cv = { width: 300, height: 150, addEventListener() {} };
    const g2 = fake2D(cv), gl = fakeGL();
    cv.getContext = (kind) => (kind === 'webgl2' ? gl : g2);
    return cv;
  }
};

const { glSceneBegin, glSceneEnd, glSceneFlush, glSceneDebug, glQuad, glLazy2D, glUnder, FLOATS } = await import('../src/ui/glScene.js');
const { drawPitGL, rgba01, tint01 } = await import('../src/ui/pitGL.js');
const { drawBarsGL, drawCellarBarrelsGL, hangLampGL } = await import('../src/ui/cellarProps.js');
const { chasmGlowGL } = await import('../src/ui/stage1Craft.js');
const { REALISM } = await import('../src/ui/dungeonRealism.js').then((m) => ({ REALISM: m.realismOf }));

const T = 64, NO_CLIP = 1e6;
const screen = { width: 1280, height: 720 };
const g = fake2D(screen);
// にせの遠近：地面の点を、そのまま画面へ（高さは上へ）
const P = (tx = 640) => ({ tx, a: 0.8, b: 0.6, ground: (x, y, h = 0) => ({ x, y: y - h, z: 100, s: 1 }) });
/** 描かせて、ためた面を [{ x0, y0, x1, y1, col, row, kind, fog, clip, img }] で返す */
function faces(fn) {
  sent = null;
  assert.equal(glSceneBegin(g, 1280, 720), true);
  const r = fn();
  glSceneFlush();
  glSceneEnd();
  const d = sent ?? [], out = [];
  for (let o = 0; o + FLOATS * 6 <= d.length; o += FLOATS * 6) {
    const v = Array.from({ length: 6 }, (_, k) => d.slice(o + k * FLOATS, o + (k + 1) * FLOATS));
    out.push({ x0: Math.min(...v.map((p) => p[0])), x1: Math.max(...v.map((p) => p[0])), y0: Math.min(...v.map((p) => p[1])), y1: Math.max(...v.map((p) => p[1])), u: [v[0][3], v[2][3]], v: [v[0][4], v[2][4]], rect: v[0].slice(5, 9), col: v[0].slice(9, 13), row: v[0][13], kind: v[0][14], fog: v[0][15], clip: v[0][16] });
  }
  return { r, list: out };
}
const box = (f) => [f.x0, f.y0, f.x1, f.y1];
const cap = document.createElement();
cap.width = cap.height = T;
const slot = { img: cap, sx: 0, sy: 0 };

// 0. 色の文字
assert.deepEqual(rgba01('#ff8000'), [1, 128 / 255, 0, 1]);
assert.deepEqual(rgba01('#f80'), [1, 136 / 255, 0, 1]);
assert.deepEqual(rgba01('rgba(255, 0, 51, 0.5)'), [1, 0, 0.2, 0.5]);
assert.deepEqual(tint01('rgba(255,0,51,0.5)', 0.5), [1, 0, 0.2, 0.25]);

// 1. 穴 1 マス
{
  const D = 100;
  const opts = { cap: slot, walls: { n: true, w: true, e: true }, wallCol: '#804020', northCol: '#a06040', lipCol: 'rgba(255,240,248,0.6)', masonry: true };
  const { r, list } = faces(() => { const ok = drawPitGL(P(600), 500, 300, T, D, opts, 0.8); glQuad(null, { x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }, { x: 0, y: 9 }, 0, 0, 0, 0, [1, 1, 1, 1]); return ok; });
  assert.equal(r, true);
  assert.equal(list.length, 6, '床・陰り・西の壁・北の壁・ふち（東は、カメラが右にいるので見えない）と、確かめの 1 枚');
  const [floor, shade, west, north, lip, after] = list;
  assert.deepEqual(box(floor), [500, 300 + D, 500 + T, 300 + T + D], '床は、深さ D の所');
  assert.deepEqual(box(shade), box(floor));
  assert.deepEqual(box(west), [500, 300, 500, 300 + T + D]);
  assert.deepEqual(box(north), [500, 300, 500 + T, 300 + D]);
  assert.ok(lip.y0 === 300 && lip.y1 - lip.y0 >= 1);
  for (const f of [floor, west, north]) assert.ok(Math.abs(f.col[3] - 0.8) < 1e-6, '濃さは、どの面にも掛かる');
  for (const f of list.slice(0, 5)) assert.equal(f.clip, 300 + T, '手前の床のふちより下は、描かない');
  assert.equal(after.clip, NO_CLIP, '切る高さは、あとに残らない');
  const all = faces(() => drawPitGL(P(530), 500, 300, T, D, { ...opts, noClip: true }));
  assert.equal(all.list.length, 6, 'カメラがマスの真上：西も東も見える');
  assert.ok(all.list.every((f) => f.clip === NO_CLIP), '地下にいるときは、切らない');
  const dim = faces(() => drawPitGL(P(600), 500, 300, T, D, { ...opts, dim: true, wallsAlpha: 0.18 }));
  assert.deepEqual(dim.list[1].col.map((v) => +v.toFixed(3)), [0, 0, 0, 0.55], '見えていない所の陰り');
  assert.ok(Math.abs(dim.list[2].col[3] - 0.18) < 1e-6 && dim.list[0].col[3] === 1, '手前の土の壁だけ薄い');
  const n = uploads;
  for (let i = 0; i < 20; i++) faces(() => { for (let x = 0; x < 6; x++) drawPitGL(P(600), 100 + x * T, 300, T, D, opts); return true; });
  assert.equal(uploads, n, '同じ形の壁は、1 枚の絵を使い回す');
}

// 2. 水面
{
  const look = REALISM({ stageId: 'dungeon', terrain: 'stone' });
  const draw = (x, y, time) => faces(() => drawPitGL(P(600), 500, 300, T, 14, { water: { look, x, y, time }, noClip: true }, 1));
  const first = draw(0, 0, 0);
  assert.ok(first.list.length >= 3, '深さの濃淡 1 枚と、光の網 2 枚');
  const n = uploads;
  for (let k = 0; k < 60; k++) {
    const { list } = draw(k % 7, k % 5, k * 0.37);
    for (const f of list) assert.ok(f.x0 >= 500 - 1e-3 && f.x1 <= 500 + T + 1e-3 && f.y0 >= 314 - 1e-3 && f.y1 <= 314 + T + 1e-3, `水のゆらめきが、マスの外へ出た ${box(f)}`);
    for (const f of list) assert.ok([...f.u, ...f.v].every((u) => u >= -1e-3 && u <= 320 + 1e-3), '絵の外を読まない');
  }
  // 2026-12-31：となりのマスと、濃淡も光の網もつながる（前は、マスごとに同じ絵で、敷石に見えた）
  const a = draw(2, 3, 1.7).list, b = draw(3, 3, 1.7).list, corner = (f, right) => f.col.slice(0, 3).map((v) => +v.toFixed(4)).join();
  assert.ok(a.length === b.length && corner(a[0]) !== corner(b[0]), '濃淡は、場所で変わる');
  for (const k of [1, 2]) assert.ok(Math.abs(((a[k].u[1] - b[k].u[0]) % 256 + 256) % 256) < 1e-2 || Math.abs(((a[k].u[1] - b[k].u[0]) % 256 + 256) % 256 - 256) < 1e-2, '光の網が、となりへつながる');
  assert.equal(uploads, n, '水は動いても、絵を送り直さない');
}

// 3. 裂け目の底
for (const fill of ['abyss', 'spring', 'books']) {
  const draw = (x, time) => faces(() => chasmGlowGL(P(), 500, 300, T, -50, { x, y: 3, time, fill }, 1)).list;
  assert.equal(draw(0, 0.1).length, { abyss: 1, spring: 2, books: 0 }[fill]);
  const n = uploads;
  for (let k = 0; k < 60; k++) for (const f of draw(k % 9, k * 0.31)) {
    assert.ok(f.x0 >= 500 - 1e-3 && f.x1 <= 500 + T + 1e-3 && f.y0 >= 350 - 1e-3 && f.y1 <= 350 + T + 1e-3, 'マスの外へ出ない');
    if (fill === 'spring' && f.x0 > 500.01 && f.x1 < 500 + T - 0.01) assert.ok(Math.abs(f.u[0]) < 1e-3 && Math.abs(f.u[1] - f.rect[2]) < 1e-3, '輪の絵を、端まで使う（弧にならない）');
  }
  assert.equal(uploads, n);
}

// 4. 鉄格子・樽・吊り灯
{
  const map = {};
  const frame = (dim) => faces(() => {
    for (let x = 0; x < 12; x++) drawBarsGL(map, x, 3, T, P(), { x: 0, y: 0 }, { dim });
    for (let x = 0; x < 12; x++) drawCellarBarrelsGL(P(), x * T, 400, T, x, { dim });
    hangLampGL({ x: 5, y: 5, s: 1 }, { x: 8, y: 9, s: 1 }, { x: 8, y: 30, s: 1 }, 0.9, '255,200,120');
    return true;
  });
  frame(false);
  const n = uploads;
  const lit = frame(false), dark = frame(true);
  assert.equal(uploads, n, '絵は、はじめの 1 回だけ送る');
  assert.equal(dark.list.length - lit.list.length, 12, '見えていない格子は、陰り 1 枚ずつ');
  const bars = lit.list[1];
  assert.deepEqual(box(bars).map(Math.round), [0, Math.round(3 * T + T * 0.72 - T * 3.05 - 8), T, Math.round(3 * T + T * 0.72)], '格子は、マスの幅・人より高く');
  const far = { ...P(), ground: () => ({ x: 0, y: 0, z: 0.5, s: 900 }) };
  assert.equal(faces(() => drawCellarBarrelsGL(far, 0, 0, T, 1)).list.length, 0, 'カメラのうしろの樽は、描かない');
}

// 5〜7. マップの描き方
{
  const { DungeonView } = await import('../src/ui/dungeonView.js');
  const { persp } = await import('../src/ui/perspective.js');
  const { TILE, DECO } = await import('../src/dungeon/tiles.js');
  const V = new DungeonView(B);
  const w = 8, h = 7, at = (x, y) => y * w + x;
  const map = { w, h, tiles: new Uint8Array(w * h).fill(TILE.WALL), deco: new Uint8Array(w * h), edge: new Uint8Array(w * h).fill(1), height: new Int8Array(w * h), explored: new Uint8Array(w * h).fill(1), visible: new Uint8Array(w * h).fill(1), stairs: [], rooms: [], scenery: [], terrain: 'stone', tileAt: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? TILE.WALL : map.tiles[at(x, y)]), decoAt: (x, y) => map.deco[at(x, y)] };
  for (let y = 1; y < 6; y++) for (let x = 1; x < 7; x++) { map.tiles[at(x, y)] = TILE.FLOOR; map.height[at(x, y)] = -6; }
  map.tiles[at(3, 3)] = TILE.WALL;
  persp.setup(B.render.persp, 1280, 720, 640, 430, V.B.tile.size, 0);
  const cam = { x: 0, y: 0 }, wb = -160;
  const wall = (deco, wb2, k = 0) => { map.deco[at(3, 3)] = deco; V.cellarK = k; V._alphas = { kindOf: () => 0 }; const r = faces(() => { const ok = V.underWallGL(map, 3, 3, cam, wb2, { alpha: 1, WH: 110 }); glQuad(null, { x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }, { x: 0, y: 9 }, 0, 0, 0, 0, [1, 1, 1, 1]); return ok; }); map.deco[at(3, 3)] = 0; return r; };
  const stone = wall(0, wb), bars = wall(DECO.BARS, wb), barrel = wall(DECO.BARREL, wb);
  for (const s of [stone, bars, barrel]) {
    assert.equal(s.r, true);
    const last = s.list.pop();
    assert.deepEqual([last.row, last.kind, last.clip], [-1000, 0, NO_CLIP], '行・切る高さは、もとに戻す');
    assert.ok(s.list.length >= 1 && s.list.every((f) => f.row === 3 && f.clip < 2000), '地上から見るとき：床のふちで切る');
  }
  assert.ok(stone.list.every((f) => f.kind === 0) && bars.list.every((f) => f.kind === 1) && barrel.list.every((f) => f.kind === 1), '壁は広く溶け、格子と樽は、体にかかる所だけ');
  assert.ok(wall(0, wb, 1).list.every((f) => f.clip === NO_CLIP), '地下にいるときは、切らない');
  assert.ok(wall(DECO.BARS, 0, 0).list.every((f) => f.clip === NO_CLIP), '地上の格子は、切らない');

  // 7. 行の描き方：2D の画面に触れない
  map.deco[at(2, 2)] = DECO.WATER; map.tiles[at(2, 2)] = TILE.WALL;
  V._real = REALISM({ stageId: 'dungeon', terrain: 'stone' });
  assert.ok(V._real?.sheen);
  const row = (kind) => faces(() => { const gm = glLazy2D(g); g.drawn = 0; V.levelsRowPersp(gm, map, {}, 2, 0, w - 1, 0, 0, 1.5, kind); return g.drawn; });
  for (const kind of ['dungeon', 'brothel', 'meadow', 'city']) {
    map.terrain = kind === 'meadow' ? 'riverside' : kind === 'city' ? 'club' : 'stone';
    map.dcfg = kind === 'city' ? { layout: 'district' } : undefined;
    V.mfCache = null;
    row(kind);   // 1 コマ目は、床の絵を送る（送る前に、ためた面を貼る）
    const on = row(kind);
    assert.equal(on.r, 0, `${kind}：低い床・水は、GPU の面だけ`);
    assert.ok(on.list.length > 12, kind);
    glSceneDebug.under = false;
    assert.ok(row(kind).r > 0, `${kind}：しかけを切ると、2D で描く`);
    glSceneDebug.under = true;
  }
  // 動いても、送り直さない（1 コマ目で、床の絵を送ったあと）
  map.terrain = 'stone'; map.dcfg = undefined; V.mfCache = null;
  row('dungeon'); row('dungeon');
  const n = uploads;
  for (let k = 0; k < 10; k++) row('dungeon');
  assert.equal(uploads, n, '地下の床・壁・水は、毎コマ送らない');
  // 地面の切り口
  V.cellarK = 1; V.heroPos = null;
  map._capMask = null;
  const capRow = faces(() => { const gm = glLazy2D(g); g.drawn = 0; V.cellarCapRow(gm, map, 6, 0, w - 1, 0, 0, false); return g.drawn; });
  assert.equal(capRow.r, 0, '切り口も、GPU の面で');
  assert.ok(capRow.list.length >= w, '南の壁の行に、ふたと、ふちの線');
}

// 6. ためていないとき・切ったとき
assert.equal(glUnder(), false, 'ためていないとき');
assert.equal(drawPitGL(P(), 0, 0, T, 50, {}), false);
assert.equal(drawBarsGL({}, 0, 0, T, P(), { x: 0, y: 0 }), false);
assert.equal(drawCellarBarrelsGL(P(), 0, 0, T, 0), false);
glSceneDebug.under = false;
assert.deepEqual([faces(() => drawPitGL(P(), 0, 0, T, 50, { cap: slot })).r, faces(() => drawPitGL(P(), 0, 0, T, 50, { cap: slot })).list.length], [false, 0], '切ると、何もためない');
glSceneDebug.under = true;
console.log('test-underground-gl: ok');
