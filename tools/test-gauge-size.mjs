// File: tools/test-gauge-size.mjs
// 我慢の境界・残像・限界中のオーブの距離。描画に渡す座標を 30 と 120 コマで比べる。
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { DensityGauge, tubeScale } from '../src/ui/densityGauge.js';
import { TubeMotion, orbOffset } from '../src/ui/tubeMotion.js';
import { HudBarFx } from '../src/ui/hudBarFx.js';
import { HERO_BARS } from '../src/ui/hud/heroBars.js';

const T = B.tubeGauge;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} と ${b}`);
const normal = tubeScale(1);
const large = tubeScale(0.3);
assert.deepEqual(Object.keys(HERO_BARS), ['mana']);
assert.deepEqual(normal, { w: 1, h: 1 });
assert.deepEqual(tubeScale(0.30001), normal);
assert.ok(large.h > normal.h && large.w > normal.w);
assert.deepEqual(tubeScale(0.2), large);
assert.deepEqual(tubeScale(0), large);
assert.deepEqual(tubeScale(1, true), large, '限界に入っても縮まない');

// 濃さだけ変わっても管の内寸は変わらない。
const liquid = new DensityGauge(B);
const ctx = new Proxy({ globalAlpha: 1 }, {
  get: (g, name) => g[name] ?? (() => ({ addColorStop() {} }))
});
for (const ratio of [1, 0.3]) {
  const scale = tubeScale(ratio);
  for (const density of [0, 10, 100, 9999]) {
    liquid.shown = density;
    liquid.surge = density ? 1 : 0;
    liquid.draw(ctx, { x: 16, y: 0, time: 0, tubeW: T.width * scale.w, tubeH: T.height * scale.h });
    close(liquid.tube.w, T.width * scale.w);
    close(liquid.tube.h, T.height * scale.h);
  }
}

function sample(fps) {
  const m = new TubeMotion();
  const result = [];
  const orb = { x: 66, y: 635, r: T.orbR + T.ring };
  const frame = (sec, ratio, pct = null, drop = 0) => {
    let s;
    for (let i = 0; i < Math.round(sec * fps); i++) {
      s = m.update(1 / fps, { ratio, limit: pct != null, pct: pct ?? 0, drop: i ? 0 : drop });
    }
    const width = s.w * T.width;
    const { dx, dy } = orbOffset(orb, 124, 575, width, s.approach);
    const gap = Math.hypot(124 - width / 2 + T.corner - orb.x - dx, 575 - T.corner - orb.y - dy)
      - orb.r - T.corner - T.rim - T.stroke / 2;
    result.push(s.w, s.h, s.approach, s.bend, dx, dy, gap);
    return { ...s, dx, dy, gap };
  };
  frame(0.1, 1);
  const hit = frame(0.1, 0.3, null, 0.15);
  assert.ok(hit.bend > 0 && hit.size < 1);
  const mid = frame(0.1, 0.3);
  close(mid.size, 0.5);
  const reverse = frame(0.1, 0.6);
  assert.ok(reverse.size < mid.size && reverse.size > 0, '途中からなめらかに戻る');
  const start = frame(0.4, 1, 0);
  close(start.w, large.w);
  close(start.h, large.h);
  close(start.dx, 0);
  const moving = frame(0.1, 0.5, 50);
  const half = frame(0.3, 0.5, 50);
  const near = frame(0.4, 0.01, 99);
  // 内部の我慢が先に戻っても絶頂中は離さない。
  const peak = frame(0.4, 1, 100);
  assert.ok(start.gap > moving.gap && moving.gap > half.gap && half.gap > near.gap);
  assert.ok(near.gap < 3 && near.gap > peak.gap);
  close(peak.gap, T.gap);
  close(peak.w, large.w);
  const back = frame(0.2, 1);
  assert.ok(back.approach > 0 && back.approach < 1);
  const done = frame(0.3, 1);
  close(done.w, normal.w);
  close(done.h, normal.h);
  close(done.dx, 0);
  close(done.dy, 0);
  return result;
}

const a = sample(30), b = sample(120);
a.forEach((x, i) => close(x, b[i]));

{
  const hud = new HudBarFx();
  const h = { mp: 300, maxMp: 1000, mana: 90, maxMana: 100 };
  const s = hud.s.mp;
  hud.update(0.01, h);
  h.mp -= 120;
  hud.update(0.1, h);
  assert.equal(s.ghostLive, 0.3);
  assert.equal(s.pops[0].ratio, 0.18);
  h.mp -= 80;
  hud.update(0.1, h);
  assert.equal(s.pops.length, 1);
  assert.equal(s.pops[0].n, 200);
  h.mp = h.maxMp;
  hud.update(0.01, h, { limit: true });
  assert.equal(s.pops[0].n, 300, '最後の一撃も含める');
  h.mp = 300;
  hud.update(0.1, h, { limit: true });
  assert.equal(s.pops[0].n, 300, '限界の進みは我慢への攻撃に数えない');
  hud.update(2, h, { climax: true });
  assert.equal(s.pops.length, 0);
  assert.equal(s.ghost, null);
  h.mp = 800;
  hud.update(0.01, h);
  assert.equal(s.drop, 0);
  h.maxMp -= 1;
  h.mp -= 10;
  hud.update(0.01, h);
  assert.equal(s.pops[0].n, 10, '同じ拍でレベルも下がっている');
}
console.log('管の 2 段階・連続ダメージ・限界とオーブ・30/120 fps OK');
