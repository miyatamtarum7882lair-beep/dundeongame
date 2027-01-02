// File: tools/test-profile-mood.mjs
// まぶた、スキルウェブ、再会と結果の優先順を、ゲーム内の時刻だけで確かめる。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PROFILE_MOOD as M } from '../src/data/balance/profile.js';
import { syncMood, hearMaid, meetTier, respond, expression } from '../src/ui/profileMood.js';
import { actDuring, actionPose } from '../src/ui/profileStage.js';
import { expressiveStep } from '../src/ui/profileEyes.js';
import { stepGreeting } from '../src/ui/profileExpression.js';
import { updateActing, actingLife, actingFrame, leavingFrame } from '../src/ui/profileActing.js';

assert.deepEqual([0, 1, 2, 3, 5, 6, 10].map(n => meetTier(n)), [0, 1, 1, 2, 2, 3, 3]);
const greet = (tier, t, lead = true) => stepGreeting({ at: 0 }, t, true, true, 0, { tier, lead });
assert.equal(greet(0, 0.06).wide, true);
assert.equal(greet(1, 0.06).mood, 'notice');
assert.equal(greet(2, 0.06).smile, 1);
assert.equal(greet(3, 0.06).mood, 'knowing');
assert.equal(greet(3, 0.06).wide, false);
const wait = {};
assert.equal(stepGreeting(wait, 0, true, true, 0, { lead: false }), null);
assert.equal(stepGreeting(wait, M.stagger + 0.01, true, true, 0, { lead: false }).smile, 0);
const s = { looking: true }, run = { girlMeters: { 'bustOnee.amae': 49 } }, flags = new Set();
const state = { run, flags, limits: { hugAt: 50, deepAt: 30 }, lead: true, turn: 2, defeats: 0, distance: 1, other: 1 };
const face = () => ({ gaze: { x: -1, y: 0 }, lid: 0 });
syncMood(s, 0, state);
assert.equal(s.crossed, undefined);
run.girlMeters['bustOnee.amae'] = 50;
syncMood(s, 1, state);
syncMood(s, 1.4, state);
assert.equal(s.crossed, 1);
assert.equal(respond(s, 1.3, face()).smile, 1);
assert.equal(respond(s, 1.3, face()).mood, null);
assert.equal(s.touch, undefined);
const v = { acting: s, time: 2 };
hearMaid(v, { kind: 'hug' });
assert.equal(respond(s, 2.04, face()).mood, 'notice');
assert.equal(respond(s, 2.50, face()).mood, 'knowing');
run.boDrowsyUntil = 3;
syncMood(s, 3, state);
assert.equal(s.drowsy, true);
assert.equal(s.deep, false);
assert.equal(respond(s, 3.1, face()).gaze.x, -1);
flags.add('bo.deep');
flags.add('bo.ai');
run.boSleepUntil = 4;
syncMood(s, 4, state);
assert.ok(s.guiding && s.asleep && !s.drowsy && s.deep);
v.time = 4;
hearMaid(v, { kind: 'hit', skillId: 'boDeep' });
assert.equal(respond(s, 4.1, face()).lid, 2);
run.boSleepUntil = 6;
syncMood(s, 5, { ...state, turn: 6 });
assert.equal(respond(s, 5, face()).mood, 'lull');
run.boSleepUntil = 4;
syncMood(s, 5.1, { ...state, turn: 5 });
assert.ok(!s.asleep && !s.drowsy);
run.girlMeters['bustOnee.amae'] = 29;
syncMood(s, 5.2, { ...state, distance: 6, turn: 5 });
assert.ok(!s.above && !s.deep);
assert.equal(respond(s, 5.3, face()).smile, 0);
s.recover = 6;
assert.equal(respond(s, 6.22, face()).smile, 0);
flags.add('bo.calm');
syncMood(s, 6, { ...state, turn: 5 });
assert.equal(respond(s, 6.22, face()).smile, 1);
v.time = 7;
hearMaid(v, { kind: 'line', line: 'がんばりすぎは、だめよ？' });
assert.equal(respond(s, 7.29, face()).mood, 'soft');
hearMaid(v, { kind: 'line', line: 'うふふ' });
assert.equal(respond(s, 7.29, face()).lid, 2);
for (const cue of ['accept', 'refuse', 'timeout', 'guide', 'praise', 'care', 'ask', 'drowsy', 'ordinary', 'asleep']) {
  assert.ok(Number.isInteger(expression(cue, M.rest, face()).smile));
}
for (const style of ['loose', 'side']) {
  const m = JSON.parse(fs.readFileSync('public/assets/profile/bustOnee.' + style + '.json', 'utf8'));
  const p = m.profile;
  assert.equal(p.release, 'M46');
  // まぶたと髪の境目にだけ部分透過を重ねる。髪色の変換前の濃淡を持つ。
  const veil = p.paint.veil;
  for (const tag of ['idle', 'stand_diag_down', 'stand_side']) {
    for (const i of p.cycles[tag]) assert.ok(veil[i], tag + ' ' + i);
  }
  for (const [i, [x, y, w, h, data]] of Object.entries(veil)) {
    assert.ok(+i < m.frameCount && x >= 0 && y >= 0 && x + w <= m.frameW && y + h <= m.frameH);
    const bytes = Buffer.from(data, 'base64');
    const seen = new Set();
    assert.ok(bytes.length && bytes.length % 4 === 0);
    for (let j = 0; j < bytes.length; j += 4) {
      const index = bytes[j] + w * bytes[j + 1];
      assert.ok(!seen.has(index));
      seen.add(index);
      assert.ok(bytes[j] < w && bytes[j + 1] < h && bytes[j + 2] >= 20 && bytes[j + 2] <= 29);
      assert.ok(bytes[j + 3] > 0 && bytes[j + 3] <= 174);
    }
  }
  assert.equal(Object.keys(p.talk).length, 123);
  assert.equal(Object.keys(p.steam).length, 16);
  const tiny = { looking: true, nodded: 0 };
  assert.equal(actingFrame(tiny, M.lowNod / 2, p, 'idle'), 323);
  assert.equal(actingFrame({ ...tiny, line: { at: 0, cue: 'laugh' } }, M.laugh / 2, p, 'idle'), 322);
  assert.equal(actingFrame({ ...tiny, looking: false }, M.lowNod / 2, p, 'idle'), null);
  assert.equal(leavingFrame({ moving: true, guiding: true, leave: 0 }, 0.09, p, 'walk_down', 0), null);
  assert.notEqual(leavingFrame({ moving: true, leave: 0 }, 0.09, p, 'walk_down', 0), null);
  const action = (skillId, elapsed, extra) => ({ skillId, elapsed, duration: 1, tag: 'charm', ...extra });
  assert.equal(actionPose(action('boHug', 0.6), p, false), 446);
  assert.equal(actionPose(action('boHug', 0.6), p, true), 466);
  for (const diagonal of [true, false]) {
    const beckon = Array.from({ length: 25 }, (_, j) => actionPose(action('boHug', j / 25), p, diagonal));
    assert.equal(new Set(beckon).size, 10);
    assert.equal(beckon[19], beckon[18]);
    assert.equal(beckon.at(-1), diagonal ? 469 : 449);
  }
  assert.equal(actionPose(action('boHug', 0.6, { tag: 'skill_tell' }), p, true), null);
  assert.equal(actionPose(action('boHug', 0.6, { tag: 'hit' }), p, false), null);
  assert.equal(actionPose(action('boHug', 0.9, { missed: true }), p, false), 440);
  assert.equal(actionPose(action(null, 0.2, { offer: 'tea' }), p, true), 472);
  assert.equal(actionPose(action('boSig', 0.2), p, false), null);
  assert.equal(actDuring(s, action('boLullaby', 0.42), null).smile, 3);
  assert.equal(actDuring(s, action('boLullaby', 0.91), null).smile, 1);
  assert.equal(actDuring(s, action(null, 0.1, { indirect: 'buff' }), null).gaze.x, 1);
  assert.ok(actionPose(action(null, 0.1, { indirect: 'buff' }), p, false) > actionPose(action(null, 0.8, { indirect: 'buff' }), p, false));
  const passed = Array.from({ length: 10 }, (_, i) => actionPose(action('boPat', i / 10), p, false));
  assert.ok(passed[0] < passed[3] && passed[3] > passed[9]);
  assert.equal(actDuring(s, action('boUltCenter', 0.15), face()).gaze.x, 1);
  assert.equal(actDuring(s, action('boUltCenter', 0.8), face()).gaze.x, 0);
  assert.equal(actDuring(s, action(null, 0.25, { offer: 'tea' }), face()).gaze.y, 1);
  assert.equal(actDuring(s, action(null, 0.8, { offer: 'tea' }), face()).gaze.y, 0);
  for (const mood of ['knowing', 'praise', 'notice', 'soft', 'lull']) {
    for (const x of [-1, 0, 1]) {
      const i = expressiveStep(p, { mood }, x, 0);
      for (const [, , , , list] of p.paint.frames[0]) assert.ok(p.paint.tile[list[i]]);
    }
  }
  for (const y of [-1, 0, 1]) assert.equal(expressiveStep(p, { small: true }, 0, y), [34, 19, 37][y + 1]);
}
const actor = { looking: true, take: 'tea', from: 0, until: 1 };
updateActing(actor, 0.12, { ready: false, hit: true, moving: false, facing: 'down', seed: 0 });
assert.equal(actor.take, null);
assert.equal(actingLife(actor, 1, null, null, { tag: 'hit' }, false), null);
console.log('M46　再会・甘え・習得技・台詞・手招きとお茶・視線の切替 OK');
