// File: tools/test-yield.mjs
// 2026-12-08：身を委ねる（battle/combatYield.js）・回想の「次は…」（ui/defeatRecapView.js nextLineFor）・拘束中の静けさ（balance bindQuiet）
//   E で迷いが始まる → 動かなければ委ねる（拘束・誘惑の代償・堕ち度）。動けば引き返す（からかい・我慢が削れる）。
//   引き返したあとに委ねると、堕ち度が多い。委ねられない子（檻の中など）・拘束中は始まらない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { nextLineFor } from '../src/ui/defeatRecapView.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let k = 0; k < 30 && !s; k++) {
    save.currentRun.seed = 1200 + k * 7919;
    withRandom(0.99, () => exp.startFloor(1));
    for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  }
  assert.ok(s, '開けた所がある');
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.floorTraps = [];
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c, hero: exp.hero, run: save.currentRun };
}
const put = (t, id = 'peachGal', dx = 1, dy = 0) => {
  const e = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
  e.noticed = true;
  return e;
};
const fall = (t) => Number(t.save.persistent.runFallPts) || 0;
const hesitate = (t, moved = false) => {
  for (let i = 0; i < 200 && t.c.yielding; i++) t.c.yieldTick(0.05, moved && i === 3);
};

// ---- 数値 ----
assert.ok(B.yieldTo?.hesitateSec > 0, '迷いの時間');
assert.ok(B.bindQuiet?.enabled, '拘束中の静けさ');

// ---- 委ねる ----
{
  const t = setup();
  const e = put(t);
  const f0 = fall(t);
  assert.equal(t.c.yieldTarget(), e, '隣の子が相手');
  assert.equal(t.exp.doInteract(), true);
  assert.ok(t.c.yielding?.e === e, 'E で迷いが始まる');
  assert.ok(!t.c.bound, 'すぐには委ねない');
  t.c.yieldTick(0.1, false);
  assert.ok(t.c.yielding && !t.c.bound, '迷っているあいだは、まだ');
  hesitate(t);
  assert.ok(t.c.bound, '動かなければ、委ねる（拘束）');
  assert.ok(t.c.bound.binders.some((b) => b.unit === e), 'その子に');
  assert.ok(t.c.bound.tempted && t.c.bound.yielded, '誘惑に乗ったのと同じ代償');
  assert.equal(t.run.yielded, 1, '委ねた回数');
  assert.equal(t.save.persistent.yieldStats.yielded, 1);
  assert.ok(fall(t) > f0, '堕ち度が上がる');
}

// ---- 引き返す → もう一度で委ねる（迷ったぶん、深く） ----
{
  const t = setup();
  const e = put(t);
  const mp0 = t.c.hs.mp;
  t.exp.doInteract();
  hesitate(t, true);
  assert.ok(!t.c.yielding && !t.c.bound, '動いたら、引き返す');
  assert.equal(t.run.yieldBacked, 1, '引き返した回数');
  assert.equal(t.run.yieldBackedTotal, 1);
  assert.ok(t.c.hs.mp < mp0, 'からかわれて、我慢が削れる');
  // 迷わずに委ねたときと、比べる
  const u = setup();
  put(u);
  const g0 = fall(u);
  u.exp.doInteract();
  hesitate(u);
  const plain = fall(u) - g0;
  const f0 = fall(t);
  t.exp.doInteract();
  assert.ok(t.c.yielding.sec < B.yieldTo.hesitateSec, '2 回目の迷いは短い');
  hesitate(t);
  assert.ok(t.c.bound?.binders.some((b) => b.unit === e), '結局、委ねた');
  assert.ok(fall(t) - f0 > plain, `迷ったぶん、堕ち度が多い（${fall(t) - f0} > ${plain}）`);
  assert.equal(t.run.yieldBacked, 0, '委ねたら、迷いの数は戻る');
  assert.equal(t.run.yieldBackedTotal, 1, 'このランの合計は残る');
}

// ---- 始まらないとき ----
{
  const t = setup();
  assert.equal(t.c.yieldStartNear(), false, '隣にだれもいない');
  const e = put(t);
  e.caged = true;
  assert.equal(t.c.yieldStartNear(), false, '檻の中の子には委ねられない');
  e.caged = false;
  const far = setup();
  put(far, 'peachGal', 2, 0);
  assert.equal(far.c.yieldStartNear(), false, '隣でないと');
  // 迷いの途中に、その子がいなくなる：何も起きない
  t.c.yieldStartNear();
  t.exp.units = t.exp.units.filter((u) => u !== e);
  t.c.yieldTick(0.1, false);
  assert.ok(!t.c.yielding && !t.c.bound && !t.run.yieldBacked, 'いなくなったら、迷いは消える');
}

// ---- 一度だけ、やり方を見せる ----
{
  const t = setup();
  put(t);
  t.c.yieldHintTurn();
  assert.ok(t.run.yieldHinted, 'やり方を見せた');
}

// ---- 回想の「次は…」は、勝った子が言う ----
{
  assert.match(nextLineFor({ yielded: 1, yieldBacked: 0 }), /来|迷/);
  assert.ok(nextLineFor({ yielded: 0, yieldBacked: 2 }).length > 0);
  assert.ok(nextLineFor({}).length > 0);
}

console.log('身を委ねる：OK');
