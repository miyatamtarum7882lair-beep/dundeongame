// File: tools/test-profile-lids.mjs
// 待機中の左右の目と、視線を上下させた時の輪郭。画像の倍率・描画時刻には依存しない。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import { findIris, turnEyes } from '../src/ui/spriteGaze.js';
import { clearHair, hairMaskOf, lidPixels, LID } from '../src/ui/spriteLife.js';

for (const style of ['loose', 'side']) {
  const path = 'public/assets/profile/bustOnee.' + style;
  const { frameW: w, frameH: h, eyes, profile, face, hair: rule = null } = JSON.parse(fs.readFileSync(path + '.json', 'utf8'));
  assert.equal(profile.fixedLids, true);
  const { data, info } = await sharp(path + '.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const tag of ['idle', 'stand_diag_down', 'stand_side']) {
    const frames = profile.cycles[tag], offset = (b) => b.map(([x, y]) => [x - b[0][0], y - b[0][1]]);
    let looks = 0;
    for (const f of frames) {
      const id = style + ' ' + tag + ' ' + f, boxes = eyes[f];
      assert.deepEqual(offset(boxes), offset(eyes[frames[0]]), id);
      const d = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) {
        const s = 4 * ((Math.floor(f / profile.columns) * h + y) * info.width + f % profile.columns * w);
        d.set(data.subarray(s, s + w * 4), y * w * 4);
      }
      const hair = clearHair(d, hairMaskOf(d, w, h, rule), w, h, rule);
      const canChange = new Set();
      for (const box of boxes) {
        const iris = findIris(d, w, h, box, face, hair);
        assert.ok(iris && lidPixels(d, w, h, box, face, LID.shut, hair), id);
        for (const [x, [top, bottom]] of iris.rows) {
          if (x < iris.il || x > iris.ir) continue;
          for (let y = top; y <= bottom; y++) canChange.add((iris.E.Y + y) * w + iris.E.X + x);
        }
      }
      for (const dy of [-1, 1]) {
        const gaze = turnEyes(d, w, h, boxes, face, hair, null, 0, dy, profile.fixedLids);
        if (!gaze) continue;
        let changed = 0;
        for (let p = 0; p < d.length; p++) {
          if (d[p] === gaze.d[p]) continue;
          assert.ok(canChange.has(p >> 2), id + ' まぶたの外側が変化');
          changed++;
        }
        if (changed) looks++;
      }
    }
    if (tag !== 'stand_side') assert.ok(looks > 0, style + ' ' + tag);
    console.log('待機の目', style, tag, frames.length, 'コマ、上下の視線', looks);
  }
}

