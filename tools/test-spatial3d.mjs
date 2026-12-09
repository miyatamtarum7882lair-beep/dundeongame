// File: tools/test-spatial3d.mjs
// 2026-12-02：立体定位（core/spatial3d.js の earParams・spatialPan.spatialFor）
import assert from 'node:assert/strict';
import { earParams } from '../src/core/spatial3d.js';
import { spatialFor } from '../src/core/spatialPan.js';
import { B } from '../src/data/balance.js';

const S = B.spatial;
const C = S.ear3d;
const UP = { dx: 0, dy: -1 };
const RIGHT = { dx: 1, dy: 0 };
const DOWN = { dx: 0, dy: 1 };
const dB = (x) => 20 * Math.log10(x);

// ---- 横の隣は、耳元（その耳だけ） ----
{
  const r = spatialFor(1, 0, UP, S);
  assert.equal(r.near, 1, '右の隣（上向き）：耳元');
  assert.equal(r.side, 'R');
  assert.equal(r.pan, 1);
  const l = spatialFor(-1, 0, UP, S);
  assert.equal(l.near, 1);
  assert.equal(l.side, 'L');
  const p = earParams(r, C);
  assert.ok(dB(p.R.gain / p.L.gain) > 20, `反対の耳には、ほとんど届かない（${dB(p.R.gain / p.L.gain).toFixed(1)} dB）`);
  assert.ok(p.L.hz < 1000, '反対の耳は、高い音が削られる（頭の影）');
  assert.ok(p.L.delay > 0 && p.R.delay === 0, '反対の耳には、少し遅れて届く');
  assert.ok(p.reverbMul < 0.2, '耳元は、乾いて（響きなし）');
  assert.ok(p.lowDb > 0 && p.highDb > 0, '近接効果（低音）と、息の細部（高音）');
}
// ---- 右向きの主人公：上の隣は、左手側 → 左耳。下の隣は右耳（画面の左右が無いときは、体の向きで） ----
{
  const n = spatialFor(0, -1, RIGHT, S);
  assert.equal(n.near, 1, '右向きの主人公の、上の隣：横');
  assert.equal(n.side, 'L');
  assert.equal(spatialFor(0, 1, RIGHT, S).side, 'R');
}
// ---- 画面の左右は、見た目に合わせる（下向きでも、右の隣は右耳） ----
// 2026-12-09：左右は主人公の向きから。下向きのとき、画面の右は左手側＝左耳
assert.equal(spatialFor(1, 0, DOWN, S).side, 'L');
assert.ok(spatialFor(1, 0, DOWN, S).pan < 0, '下向き：画面の右の子は、左耳から');
// facingRelative: false なら、前の「画面の左右」
assert.equal(spatialFor(1, 0, DOWN, { ...S, facingRelative: false }).side, 'R');
// ---- 前後の隣は、近いが左右はそろう ----
{
  const f = spatialFor(0, -1, UP, S);
  assert.ok(f.near > 0 && f.near < 0.5, '前の隣：少し近い');
  const p = earParams(f, C);
  assert.ok(Math.abs(p.L.gain - p.R.gain) < 1e-9, '正面は、左右そろう');
  const b = earParams(spatialFor(0, 1, UP, S), C);
  assert.ok(b.lowpass < 6000 && b.notchDb < 0, '背後は、こもる（耳たぶの影）');
}
// ---- 斜めの隣は、半分くらい耳元 ----
{
  const d = spatialFor(1, -1, UP, S);
  assert.ok(d.near > 0.3 && d.near < 1);
}
// ---- 遠いほど、小さく・こもり・響く ----
{
  const a = earParams(spatialFor(2, 0, UP, S), C);
  const z = earParams(spatialFor(10, 0, UP, S), C);
  assert.ok(z.gain < a.gain, '遠いほど小さい');
  assert.ok(z.lowpass < a.lowpass, '遠いほど高い音が消える');
  assert.ok(z.reverbMul > a.reverbMul, '遠いほど響く');
  assert.ok(z.gain >= C.distMin - 1e-9, 'でも、小さくなりすぎない');
}
// ---- 主人公の位置（距離 0）：真ん中・素通し ----
{
  const p = earParams(spatialFor(0, 0, UP, S), C);
  assert.equal(p.L.gain, p.R.gain);
  assert.equal(p.near, 0);
}
console.log('spatial3d: ok');
