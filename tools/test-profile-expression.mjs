// File: tools/test-profile-expression.mjs
// M38。気づいた一度の表情と、着地した足からつながる立ち姿を確認する。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stepGreeting, idleClock, landingFrame, profileLip } from '../src/ui/profileExpression.js';
import { PROFILE_CATALOG } from '../src/data/balance/profile.js';

const state = {};
const pose = (time, looking = true, ready = true) => stepGreeting(state, time, looking, ready);
assert.equal(pose(0, false), null);
assert.equal(pose(1, true, false), null);
assert.deepEqual(pose(2), { smile: 0, wide: false });
assert.equal(pose(2.08).wide, true);
assert.deepEqual([2.25, 2.40, 2.62, 2.90, 3.1].map(t => pose(t).smile), [1, 2, 3, 2, 1]);
assert.equal(pose(3.4), null);
assert.equal(pose(4, false), null);
assert.equal(pose(4.3), null);
assert.equal(pose(8), null);
pose(9, false);
pose(10, false);
assert.equal(pose(10.1).smile, 0);
assert.equal(pose(10.3, true, false), null);
assert.equal(pose(10.5), null);
assert.equal(idleClock(12, { at: 3, leg: 0 }, {}), 12);
assert.equal(profileLip(null, 0, 0), null);

let checked = 0;
for (const style of PROFILE_CATALOG[0].styles) {
  const m = JSON.parse(readFileSync(new URL('../public/assets/profile/bustOnee.' + style + '.json', import.meta.url)));
  const p = m.profile;
  const stopIds = new Set();
  for (const key of ['idle', 'stand_diag_down']) {
    for (const leg of [0, 1]) {
      const stop = { leg, at: 1 };
      const rows = [1.02, 1.1, 1.18].map(t => landingFrame(t, stop, p, key));
      assert.deepEqual(rows, p.landing[key][leg]);
      for (const f of rows) {
        assert.ok(f >= 308 && f < m.frameCount);
        stopIds.add(f);
      }
      assert.equal(landingFrame(1.20, stop, p, key), null);
      assert.equal(landingFrame(1.1, stop, p, 'stand_side'), null);
      assert.equal(landingFrame(1.1, { ...stop, cancelled: true }, p, key), null);
    }
  }
  assert.equal(stopIds.size, 12);
  const allowed = [...p.cycles.idle, ...p.cycles.stand_diag_down];
  assert.equal(Object.keys(p.greeting).length, allowed.length);
  assert.equal(profileLip(p, p.cycles.stand_side[0], 3), null);
  const starts = [0, 1].map(leg => Math.floor(idleClock(8, { at: 8, leg }, p) * p.cycles.idle.length / p.idleSec));
  assert.equal(Math.abs(starts[0] - starts[1]), p.cycles.idle.length / 2);
  for (const frame of allowed) {
    const [x, y, ...variants] = p.greeting[frame];
    assert.ok(x >= 0 && y >= 0 && x + 7 <= m.frameW && y + 5 <= m.frameH);
    assert.ok(m.eyes[frame].every(box => box[3] < y));
    assert.equal(variants.length, 4);
    assert.equal(new Set(variants).size, 4);
    const first = Buffer.from(variants[0], 'base64');
    for (const str of variants) {
      const patch = Buffer.from(str, 'base64');
      assert.equal(patch.length, 35);
      assert.ok(patch.every((n, j) => !!n === !!first[j] && (!n || p.greetingColors[n]?.length === 3)));
      checked++;
    }
  }
}
console.log('待機の口元・視線・停止位相 OK', checked);
