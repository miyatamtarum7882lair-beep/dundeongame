// File: tools/test-world-res.mjs
// ドット層の細かさ（2026-12-30。core/renderScale.js の worldK）：マップとキャラを、画面の実ピクセルまで細かく描く。
//   守ること：画面より細かくしない・上限（balance の render.worldRes）を超えない・設定で前の 1280×720 に戻せる・
//   キャラの型紙（ui/spriteClear.js）と主人公の輪郭（ui/heroOutline.js）も、同じ細かさで作る（粗いままだと、演出を抜いたふちが階段になる）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { saveSchema } from '../src/data/saveSchema.js';
import { fitLayers, beginFrame, worldScale } from '../src/core/renderScale.js';

const src = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

// 1. 倍率
assert.equal(worldScale(1.5, 2), 1.5, '画面の実ピクセルに合わせる');
assert.equal(worldScale(3, 2), 2, '上限を超えない');
assert.equal(worldScale(0.8, 2), 1, '小さい窓でも、1280×720 より粗くしない');
assert.equal(worldScale(1.5, 1), 1, '設定を切ると、1280×720');
assert.ok(B.render.worldRes >= 1.5 && B.render.worldRes <= 3, '1080p を等倍で描ける・重くしすぎない');

// 2. 絵の大きさ
let sets = 0;
const canvas = () => { const c = { style: {}, _w: 0, _h: 0 }; for (const k of ['width', 'height']) Object.defineProperty(c, k, { get: () => c[`_${k[0]}`], set: (v) => { sets += 1; c[`_${k[0]}`] = v; } }); return c; };
const layers = { container: { style: {} }, pixel: canvas(), hires: canvas() };
const fit = (w, h, { dpr = 1, integer = false, fine = true } = {}) => { globalThis.window = { innerWidth: w, innerHeight: h, devicePixelRatio: dpr }; fitLayers(layers, B, integer, fine); return [layers.pixel.width, layers.pixel.height]; };
assert.deepEqual(fit(1920, 1080), [1920, 1080]);
assert.equal(layers.worldK, 1.5);
sets = 0;
fit(1920, 1080);
assert.equal(sets, 0, '大きさが同じなら、入れ直さない（絵が消えて、作り直しになる）');
assert.deepEqual(fit(1920, 1080, { fine: false }), [1280, 720], '設定を切ると、前と同じ');
assert.deepEqual(fit(1280, 720), [1280, 720]);
assert.deepEqual(fit(960, 540), [1280, 720]);
assert.deepEqual(fit(2560, 1440), [1280 * Math.min(2, B.render.worldRes), 720 * Math.min(2, B.render.worldRes)]);
assert.deepEqual(fit(3840, 2160), [1280 * B.render.worldRes, 720 * B.render.worldRes], '4K でも、上限まで');
{
  const [w, h] = fit(1366, 768);
  assert.ok(Math.abs(w - layers.hires.width) <= 1 && Math.abs(h - layers.hires.height) <= 1, '半端な大きさの窓でも、画面と同じ細かさ');
}

// 3. 描く前の変形：論理 1280×720 のまま描ける
{
  fit(1920, 1080);
  const ctx = () => { const g = { m: null, setTransform: (...a) => { g.m = a; }, clearRect: (...a) => { g.cleared = a; } }; return g; };
  layers.gPixel = ctx(); layers.gHires = ctx();
  const { gPixel } = beginFrame(layers, B);
  assert.deepEqual(gPixel.m, [1.5, 0, 0, 1.5, 0, 0]);
  assert.deepEqual(gPixel.cleared, [0, 0, 1280, 720]);
  assert.equal(gPixel.imageSmoothingEnabled, false, 'ドット絵は、ぼかさない');
}

// 4. 型紙：同じ細かさ・画素の境目に合った四角
{
  class Ctx {
    constructor(w = 0, h = 0) { this.canvas = { width: w, height: h, getContext: () => this }; this.log = []; this.m = [1, 0, 0, 1, 0, 0]; this.stack = []; }
    save() { this.stack.push(this.m); } restore() { this.m = this.stack.pop(); }
    setTransform(a, b, c, d, e, f) { this.m = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]; }
    getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }
    scale(x, y) { const m = this.m; this.m = [m[0] * x, m[1], m[2], m[3] * y, m[4], m[5]]; }
    translate(x, y) { const m = this.m; this.m = [m[0], m[1], m[2], m[3], m[4] + x * m[0], m[5] + y * m[3]]; }
    clearRect() {} fillRect() { this.log.push(['rect', this.m]); } drawImage(...a) { this.log.push(['img', this.m, a]); }
  }
  const made = [];
  globalThis.document = { createElement: () => { const c = new Ctx(); made.push(c); return c.canvas; } };
  const { createSpriteClear } = await import('../src/ui/spriteClear.js');
  const { viewZoom } = await import('../src/ui/viewZoom.js');
  const { persp } = viewZoom;
  const keep = [persp.on, viewZoom.k];
  persp.on = true; viewZoom.k = 1;
  const unit = { unit: { kind: 'hero' }, v: { x: 0, y: 0, noShadow: false, draw(g) { g.fillRect(0, 0, 1, 1); } }, q: { x: 301, y: 401, s: 1 } };
  const K = 1.5;
  const sc = createSpriteClear({ B, viewZoom, getDrawn: () => [unit], boxOf: (u, q) => [q.x - 61, q.y - 121, q.x + 60, q.y + 30], getK: () => K });
  const screen = new Ctx(1920, 1080);
  screen.setTransform(K, 0, 0, K, 0, 0);
  sc.frame();
  sc.hole(screen, [200, 200, 500, 500]);
  const { mask, bodies } = sc.debug();
  assert.deepEqual([mask.width, mask.height], [1920, 1080]);
  for (const v of bodies.flat()) assert.ok(Math.abs(v * K - Math.round(v * K)) < 1e-6, `画素の境目に合っていない ${v}`);
  const shape = made.find((c) => c.log.some((l) => l[0] === 'rect'));
  assert.equal(shape.log[0][1][0], K, 'キャラの形も、細かく描く');
  const cut = screen.log.find((l) => l[0] === 'img');
  const [, sx, sy, sw, sh, dx, dy, dw, dh] = cut[2];
  for (const v of [sx, sy, sw, sh]) assert.ok(Number.isInteger(v), '型紙の画素を、割らない');
  for (const [s, d] of [[sx, dx], [sy, dy], [sw, dw], [sh, dh]]) assert.ok(Math.abs(s - d * K) < 1e-6, '型紙は、画面と 1 対 1');
  [persp.on, viewZoom.k] = keep;
}

// 5. つなぎ
assert.equal(saveSchema.settings.mapFine, true, 'はじめから、細かく');
assert.match(src('ui/menu/settingsPage.js'), /s\.mapFine = fineC\.checked; o\.onSettings\(\)/);
assert.match(src('app/core.js'), /fitScreen = \(\) => fitLayers\(layers, B, save\.settings\.integerScaleOnly, save\.settings\.mapFine !== false\)/);
assert.match(src('app/menus.js'), /onSettings: \(\) => \{[^}]*fitScreen\(\)/, '設定を変えたら、すぐ効く');
assert.match(src('app/mapViews.js'), /getK: \(\) => layers\.worldK/);
assert.match(src('ui/heroOutline.js'), /const K = g\.getTransform\(\)\.a/);

console.log('test-world-res：OK');
