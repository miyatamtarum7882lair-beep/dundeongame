// File: tools/test-web-deeds.mjs
// 2026-11-21：絶頂のほかにも、敵のスキルウェブが進む（balance.web.deeds）
//   誘いを受け入れた・黙っていた・見せつけに触れた・拘束中にもがかない・クリティカル。絶頂は、点が大きい
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { treeState } from '../src/battle/skillTree.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.map.isVisible = () => true;
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.bindReachOk = () => true;   // 高台の上と下では拘束できない決まり（combatBind.js）は、ここでは見ない：隣のマスが、まれに段ちがいになり、落ちていた（2026-12-23）
  const e = exp.spawnEnemy('nekoMaid', exp.hero.tx + 1, exp.hero.ty, 30);
  return { save, exp, c: exp.combat, hero: exp.hero, e };
}
const total = (c, id) => Object.values(treeState(c.p, id)?.pts ?? {}).reduce((a, b) => a + b, 0);
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const D = B.web.deeds;

// 誘いを受け入れた > 黙っていた。断ったら進まない
for (const [answer, kind] of [['accept', 'accept'], ['timeout', 'timeout'], ['deliberate', 'deliberate']]) {
  const t = setup();
  const p0 = total(t.c, 'nekoMaid');
  t.c.webDeed(t.e, kind);
  assert.equal(total(t.c, 'nekoMaid') - p0, sum(D[kind]), `${answer}：ウェブが進む`);
}
assert.ok(sum(D.accept) > sum(D.timeout) && sum(D.deliberate) > sum(D.accept), '自分から乗るほど、多い');
// 選択肢の答えから
{
  const t = setup();
  let fired = null;
  t.c.webDeed = (e, kind) => { fired = kind; };
  t.c.choice = { enemy: t.e, skillId: 'nekoAsk', continueSkill: () => {} };
  t.c.resolveChoice('accept');
  assert.equal(fired, 'accept', '受け入れた：ウェブ');
}
// クリティカル
{
  const t = setup();
  const p0 = total(t.c, 'nekoMaid');
  t.c.criticalFx(t.e, 'nekoLick');
  assert.equal(total(t.c, 'nekoMaid') - p0, sum(D.crit), 'クリティカル：ウェブが進む');
}
// 見せつけに触れた（誘いに乗ったほうが多い）
{
  const t = setup();
  const p0 = total(t.c, 'nekoMaid');
  t.c.gaze.touch(t.e, 'hand', { invited: true });
  assert.ok(total(t.c, 'nekoMaid') - p0 >= sum(D.showTouchInvited), '見せつけに触れた：ウェブが進む');
}
// 拘束中、もがかない：3 秒ごとに進む。もがくと止まる
{
  const t = setup();
  t.c.startBound(t.e, 'nekoRub', true, { answer: 'resist', drainMul: 1 });
  assert.ok(t.c.bound, '拘束された');
  t.c.hs.mp = t.c.hs.maxMp;
  const p0 = total(t.c, 'nekoMaid');
  for (let i = 0; i < 6 && t.c.bound; i++) t.c.boundSecond();
  const idle = total(t.c, 'nekoMaid') - p0;
  assert.ok(idle > 0, `もがかないと、ウェブが進む（+${idle}）`);
  const p1 = total(t.c, 'nekoMaid');
  for (let i = 0; i < 6 && t.c.bound; i++) { t.c.bound.idleSec = 0; t.c.boundSecond(); t.c.bound && (t.c.bound.idleSec = 0); }
  assert.equal(total(t.c, 'nekoMaid') - p1, 0, 'もがいていれば、進まない');
}
// 絶頂：点が大きい（倍率と、3 本ともに上乗せ）
assert.ok(B.web.climaxMul >= 2 && sum(B.web.climaxBonus) >= 6, '絶頂でウェブが大きく進む');
console.log('web deeds: ok');
