// File: tools/test-rim-light.mjs
// 屋内の縁の光。足もとの影と向きが反対で、顔・影武者・揺れる毛先に光が残らないこと。
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { leanShades, rimAt, rimLight } from '../src/ui/life/lean.js';
import { persp } from '../src/ui/perspective.js';
import { drawFrame } from '../src/ui/spriteSheet.js';
import { canLight, faceBounds, rimFrame, rimPixels } from '../src/ui/spriteRim.js';
import { hairMaskOf, hairRuns, swayPixels, swayTop } from '../src/ui/spriteLife.js';
import { gpuResetNow } from '../src/ui/gpuReset.js';
import { readSheet, cutFrame } from './sprite-eyes.mjs';

const R = B.render.rimLight, color = R.colors[1];
const ground = persp.ground, initial = rimLight.enabled;
try {
  persp.ground = (x, y) => ({ x, y });
  rimLight.enabled = true;
  const lamp = (x, y = 0, col = color) => ({ x, y, i: 1, r: 120, col: col.join(',') });
  function light(unit, lamps, t = 0) {
    const [shade] = leanShades(lamps, [{ unit, fx: 0, fy: 0 }], 1, t);
    const rim = rimAt(unit, t);
    if (rim && shade) assert.ok(rim.x * shade.dir.x <= 0);
    return rim;
  }
  const right = lamp(60), left = lamp(-60), hero = {};
  assert.equal(light({}, []), null);
  assert.equal(light({}, [right, left]), null);
  assert.equal(light({}, [lamp(600)]), null);
  assert.ok(light({}, [lamp(0, -30)]).back > 0);
  assert.equal(light({}, [lamp(60, 0, [255, 160, 92]), lamp(60, 0, [255, 228, 148])]).color, color);
  const x = light(hero, [left]).x;
  const next = light(hero, [right], 1 / 60).x;
  assert.ok(x < 0 && next < 0 && Math.abs(next - x) < 0.15);
  assert.equal(rimAt(hero, 2), null);   // 屋外など、影を計算していないとき
  for (let i = 2; i <= 60; i++) light(hero, [right], i / 60);
  assert.ok(rimAt(hero, 1).x > 0);
  assert.equal(light(hero, [], 2), null);
  rimLight.enabled = false;
  assert.equal(light({}, [right]), null);
} finally {
  persp.ground = ground;
  rimLight.enabled = initial;
}

for (const flag of ['cloaked', 'hiding', 'lurking', 'baitHide', 'sosHide', 'dormant', 'clone', 'masked', 'decoyLook', 'fallK', 'shadeOf', 'crowdOf', 'decoyOf', 'foxCloneOf']) {
  assert.equal(canLight({ [flag]: 1 }, 1), false, flag);
}
for (const kind of ['statue', 'prop']) assert.equal(canLight({ kind }, 1), false);
assert.equal(canLight({ adv: { absorb: {} } }, 1), false);
assert.equal(canLight({ speciesId: 'oldFox', id: 7 }, 1, [{ foxCloneOf: 7 }]), false);
assert.equal(canLight({}, 0.979), false);
assert.equal(canLight({}, 0.98), true);

assert.deepEqual(faceBounds([[25, 20, 30, 27], [36, 18, 40, 26]]), [19, 10, 46, 41]);
for (const id of ['hero.a', 'headMaid.a', 'thiefChan.straight']) {
  const sheet = await readSheet(id);
  const { eyes, hair, tags } = sheet.meta;
  for (const f of [tags.idle.from, tags.walk_side.from]) {
    const { d, w, h } = cutFrame(sheet, f);
    const mask = hairMaskOf(d, w, h, hair);
    const runs = hairRuns(d, mask, w, h, swayTop(mask, w, h, eyes[f], hair));
    const data = rimPixels(d, w, h, color, eyes[f], runs);
    const [x0, y0, x1, y1] = faceBounds(eyes[f]);
    const sways = [-4, 4].map(dx => swayPixels(d, w, h, runs, new Int8Array(h).fill(dx)));
    for (let j = 0; j < 3; j++) {
      let count = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const q = ((3 * y + j) * w + x) * 4;
        if (!data[q + 3]) continue;
        const p = (y * w + x) * 4;
        assert.equal(d[p + 3], 255);
        for (const moved of sways) assert.equal(moved[p + 3], 255);
        assert.ok(x < x0 || x > x1 || y < y0 || y > y1);
        for (let i = 0; i < 3; i++) assert.ok(Math.abs(data[q + i] - d[p + i] * color[i] / 255) <= 0.5);
        count++;
      }
      assert.ok(count > 0, id + ' の方向 ' + j);
    }
  }
}

// 左右反転の組み合わせ。光だけは、立ち方・弾みの帯の境目を二度通らない。
for (const mirror of [true, false]) for (const flip of [true, false]) for (const x of [-0.7, 0.7]) {
  const sheet = { image: {}, meta: { frameW: 64, frameH: 96, mirror: new Set(mirror ? [1] : []) } };
  const rim = { image: {}, x, back: 0.3 }, stack = [], rows = [0, 0, 0];
  const g = {
    globalAlpha: 1, globalCompositeOperation: 'source-over',
    save() { stack.push([this.globalAlpha, this.globalCompositeOperation]); },
    restore() { [this.globalAlpha, this.globalCompositeOperation] = stack.pop(); },
    translate() {}, scale() {}, transform() {},
    drawImage(image, sx, sy, w, h) {
      if (image === rim.image) {
        assert.equal(this.globalCompositeOperation, 'lighter');
        rows[sx / w] += h;
      }
    }
  };
  drawFrame(g, sheet, 1, 0, 0, { rim, flip, lean: { head: 3, hip: -2 }, jiggle: { d: 2, band: [0.3, 0.5, 0.7] } });
  assert.deepEqual(rows, (x > 0) !== (flip !== mirror) ? [0, 96, 96] : [96, 0, 96]);
  assert.equal(stack.length, 0);
  assert.equal(g.globalAlpha, 1);
  assert.equal(g.globalCompositeOperation, 'source-over');
}

// 作るのは 1 回に 1 コマまで。足が替わったときに前のコマを使わない。
const doc = globalThis.document, pixels = globalThis.ImageData;
try {
  globalThis.ImageData = class {};
  globalThis.document = { createElement: () => ({
    width: 0, height: 0,
    getContext() {
      return { canvas: this, clearRect() {}, drawImage() {}, putImageData() {},
        getImageData: () => ({ data: new Uint8ClampedArray(32 * 48 * 4).fill(255) }) };
    }
  }) };
  const sheet = { meta: { frameW: 32, frameH: 48 }, image: {} };
  const get = (f, pass) => rimFrame(sheet, f, { x: 1, back: 0, color, pass });
  const first = get(0, 1).image;
  assert.equal(get(1, 1), null);
  assert.equal(get(0, 2).image, first);
  assert.notEqual(get(1, 2).image, first);
  gpuResetNow('縁の光');
  assert.notEqual(get(0, 3).image, first);
} finally {
  if (doc === undefined) delete globalThis.document; else globalThis.document = doc;
  if (pixels === undefined) delete globalThis.ImageData; else globalThis.ImageData = pixels;
}
console.log('縁の光：影・色・顔・髪・反転・帯の境・隠れた子・作り直し OK');
