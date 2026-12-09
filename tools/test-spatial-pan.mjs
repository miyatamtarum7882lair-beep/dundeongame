// File: tools/test-spatial-pan.mjs
import assert from 'node:assert/strict';
import { spatialFromOffset } from '../src/core/spatialPan.js';

const S = { panStrength: 0.9, behindDot: -0.3 };
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} !~ ${b}`);
const at = (dx, dy, dir) => spatialFromOffset(dx, dy, dir, S);
const UP = { dx: 0, dy: -1 };

// 1. 上向きの主人公の右隣は、右いっぱい
{
  const r = at(1, 0, UP);
  near(r.pan, 0.9);
  near(r.vertical, 0);
  assert.equal(r.behind, false);
}

// 2. 左隣は左いっぱい
near(at(-1, 0, UP).pan, -0.9);

// 3. 真後ろは中央で、背後扱い
{
  const r = at(0, 1, UP);
  near(r.pan, 0);
  near(r.vertical, -1);
  assert.equal(r.behind, true);
}

// 4. 真正面は中央で、背後ではない
{
  const r = at(0, -3, UP);
  near(r.pan, 0);
  near(r.vertical, 1);
  assert.equal(r.behind, false);
}

// 5. 2026-12-09：左右は主人公の向きから（右手側が右耳）。向きを変えると、同じ子の音が反対側へ
near(at(0, 1, { dx: 1, dy: 0 }).pan, 0.9);    // 右向き：画面の下は右手側
near(at(1, 0, { dx: 0, dy: 1 }).pan, -0.9);   // 下向き：画面の右は左手側
near(at(1, 0, { dx: -1, dy: 0 }).vertical, -1);   // 左向き：画面の右は真後ろ
assert.equal(at(1, 0, { dx: -1, dy: 0 }).behind, true);
// facingRelative: false で、画面の左右（2026-11-29 の挙動）
near(spatialFromOffset(1, 0, { dx: 0, dy: 1 }, { ...S, facingRelative: false }).pan, 0.9);

// 6. 遠い音源は、角度が小さければ中央寄り
{
  const r = at(1, -7, UP);
  near(r.pan, (1 / Math.hypot(1, 7)) * 0.9);
  assert.ok(r.vertical > 0.98);
}

// 7. 斜め向きでも正規化される
{
  const r = at(1, 0, { dx: 1, dy: -1 });
  near(r.pan, Math.SQRT1_2 * 0.9);   // 右上向き：画面の右は、右前 45°
  near(r.vertical, Math.SQRT1_2);
}

// 8. 同じタイル（距離0）は中央
{
  const r = at(0, 0, UP);
  assert.deepEqual(r, { pan: 0, vertical: 0, behind: false });
}

// 9. 2026-12-06：panCurve。前にいる子（1 マス右・3 マス前）も、はっきり右から
{
  const r = spatialFromOffset(1, -3, UP, { ...S, panCurve: 0.5 });
  assert.ok(r.pan > 0.5, `前の子も、はっきり右から（${r.pan.toFixed(2)}）`);
  near(spatialFromOffset(1, 0, UP, { ...S, panCurve: 0.5 }).pan, 0.9);
  near(spatialFromOffset(0, -3, UP, { ...S, panCurve: 0.5 }).pan, 0);
}

console.log('spatial-pan: all checks passed');