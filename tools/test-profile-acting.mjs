// File: tools/test-profile-acting.mjs
// 仕草の割り込み、急接近と視線の判定、左右の目とサイズ差分の対応を固定した時刻で確かめる。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PROFILE_ACTING as A } from '../src/data/balance/profile.js';
import { updateActing, actingFrame, actingLife, leavingFrame, contactShadow } from '../src/ui/profileActing.js';
import { eyeStep, browColor } from '../src/ui/profileEyes.js';
import { validateProfile } from '../src/ui/profileSheet.js';
import { stepGreeting } from '../src/ui/profileExpression.js';

const s = {};
const target = { x: 1, y: 0 };
const step = (time, extra = {}) => updateActing(s, time, { ready: true, facing: 'down', look: target, range: 3,
  moving: false, hit: false, seed: 0.7, stood: time, ...extra });
const at = time => actingLife(s, time, {}, target, null, false);
step(0);
assert.equal(at(0.8).gaze.x, -1);
assert.equal(at(1).gaze.x, 0);
step(A.nodAt + 0.01);
assert.equal(s.take, 'nod');
assert.equal(at(A.nodAt + 0.34).lid, 2);
step(A.nodAt + A.duration.nod + 0.01);
assert.equal(s.take, null);
step(2.5);
assert.equal(s.take, null);
step(2.6, { look: null });
assert.equal(s.take, 'glance');
step(2.7, { moving: true, ready: false });
assert.equal(s.take, null);
assert.equal(s.leave, null);
step(3, { hit: true, ready: false });
step(3.5);
assert.equal(at(3.55).lid, 3);
assert.equal(at(3.8).recover, true);
step(3.55, { range: 2.4 });
step(3.65, { range: 1.45 });
assert.equal(at(3.7).wide, true);
assert.equal(at(3.95).wide, undefined);
step(4.5, { facing: 'up', ready: false, look: null });
assert.equal(s.take, null);
assert.equal(s.near, null);
step(5, { look: null });
step(6, { look: null });
step(16, { look: null });
assert.equal(s.take, 'cuff');
assert.equal(at(16.5).gaze.y, 1);
step(18, { look: null });
step(30, { look: null });
assert.equal(s.take, 'think');
assert.equal(at(30.4).gaze.x, -1);
step(32, { look: null });
step(33, { moving: true, ready: false, look: null });
assert.equal(actingLife(s, 33.3, null, target, null, true).gaze.x, 1);
assert.equal(actingLife(s, 33.3, null, null, null, true), null);
assert.equal(actingLife(s, 33.3, null, target, { tag: 'skill_tell' }, false).lid, 1);
assert.notDeepEqual(stepGreeting({}, 1, target, true, 0), stepGreeting({}, 1, target, true, 1));
assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(lid => eyeStep(lid, 0, 0)), [-1, 14, 1, 2, 2, 14, 16]);
assert.equal(eyeStep(2, 0, 0, true), 3);
assert.equal(browColor('#ff79bc'), 'pink');
assert.equal(browColor('#362842'), 'dark');
assert.equal(browColor('#e8e4f0'), null);
for (const style of ['loose', 'side']) {
  const m = JSON.parse(fs.readFileSync('public/assets/profile/bustOnee.' + style + '.json', 'utf8'));
  const p = m.profile;
  const base = { width: m.frameW * p.columns, height: Math.ceil(m.frameCount / p.columns) * m.frameH };
  const fixed = validateProfile(m, base);
  const calls = [];
  const pen = { globalAlpha: 1, save() {}, restore() {}, beginPath() {}, fill() {}, ellipse(x, y, w) { calls.push([x, y, w]); } };
  const front = p.cycles.walk_down[0];
  contactShadow(pen, { meta: m }, front, 0, 0, 1, false);
  contactShadow(pen, { meta: m }, front, 0, 0, 1, true);
  assert.ok(calls.length > 0 && calls.every(q => q[2] > 0));
  assert.equal(calls[0][0], -calls[calls.length / 2][0]);
  assert.ok([...fixed.values()].some(r => r[5] > 0));
  for (const [key, all] of Object.entries(p.gestures)) {
    for (const [name, [first, n]] of Object.entries(all)) {
      const state = { take: name, from: 0, until: A.duration[name] };
      if (name === 'tea' || name === 'beckon') {
        assert.equal(n, 10);
        for (let i = first; i < first + n; i++) assert.equal(m.eyes[i].length, 2);
      } else {
        assert.deepEqual(m.eyes[first], m.eyes[p.cycles[key][0]]);
        assert.deepEqual(m.eyes[first + n - 1], m.eyes[first]);
      }
      assert.ok(p.paint.brows[first]);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) * state.until / n;
        const frame = actingFrame(state, t, p, key);
        assert.equal(frame, first + i);
        assert.equal(p.paint.frames[frame].length, 2);
      }
      assert.equal(actingFrame(state, state.until, p, key), null);
      assert.equal(actingFrame(state, 0, p, 'stand_side'), null);
    }
  }
  for (const [f, pieces] of Object.entries(p.paint.frames)) {
    assert.ok(+f >= 0 && +f < m.frameCount);
    for (const [x, y, w, h, keys] of pieces) {
      assert.ok(x >= 0 && x + w <= m.frameW && y >= 0 && y + h <= m.frameH);
      assert.equal(keys.length, 42);
      assert.ok(keys.every(i => Buffer.from(p.paint.tile[i], 'base64').length === w * h));
      assert.ok(Buffer.from(p.paint.tile[keys[8]], 'base64').every(i => !i));
    }
  }
  for (const leg of [0, 1]) {
    assert.equal(leavingFrame(s, 33, p, 'walk_down', leg), p.landing.idle[leg][2]);
    assert.equal(leavingFrame(s, 33.1, p, 'walk_diag_down', leg), p.landing.stand_diag_down[leg][0]);
    assert.equal(leavingFrame(s, 33.5, p, 'walk_down', leg), null);
    assert.equal(leavingFrame(s, 33, p, 'walk_up', leg), null);
  }
  p.gestures.idle.nod = [p.cycles.idle[0], 10];
  assert.throws(() => validateProfile(m, base));
}
console.log('M44　仕草・視線・歩き出し・目の差分・2段のサイズ表 OK');
