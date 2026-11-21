// 見せつけ返し（battle/combatCounter.js）：攻撃した瞬間にチャームポイントを見せつけられ、手が止まる。部位が目に焼き付く
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_DEFS } from '../src/data/skills.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  const events = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  exp.combat.on('charmBurn', (e) => events.push(e));
  return { save, exp, c: exp.combat, hero: exp.hero, logs, events };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const finishStage = (c) => { for (let i = 0; i < 400 && (c.director.busy() || c.stage.busy?.()); i++) { c.director.update(0.1); c.stage.update?.(0.1); } };
const near = (t, sp, dx = 1, dy = 0) => {
  const e = t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, 30);
  e.setDir(t.hero.tx - e.tx, t.hero.ty - e.ty);   // 主人公のほうを向いている
  return e;
};

// 自分の番に勝手に見せつけてくることは、もう無い
{
  const t = setup();
  const e = near(t, 'kissDevil', 3, 0);
  withRandom(0.0, () => t.c.enemyDecide(e, { dist: 3, sees: true }));
  finishStage(t.c);
  assert.ok(!t.logs.some((l) => l.kind === 'showOff'), '見せつけは、攻撃したときだけ');
}

// 構え：近くの子だけが構える（同時に maxReady 人まで）。戦い方で構えやすさが違う
{
  const t = setup();
  const a = near(t, 'thiefChan', 1, 0);       // 気まぐれ
  const b = near(t, 'kissDevil', -1, 0);       // 誘い上手
  const c = near(t, 'thiefChan', 0, 1);
  const far = near(t, 'kissDevil', 6, 0);
  withRandom(0.0, () => t.c.rollCounters());
  assert.equal([a, b, c].filter((u) => u.counterReady).length, B.counter.maxReady, '同時に構えるのは maxReady 人まで');
  assert.ok(!far.counterReady, '離れた子は構えない');
  assert.ok(B.counter.styleMul.tease > B.counter.styleMul.tank, '気まぐれは、どっしりより構えやすい');
}

// 構えている子を正面から叩く：手が止まり（威力が落ちる）、部位が目に焼き付く。そのあと見せつけ
{
  const dmgOf = (ready) => {
    const t = setup();
    const e = near(t, 'kissDevil');
    e.counterReady = ready;
    const hp = e.hp;
    withRandom(0.5, () => t.c.heroAttack(e));
    return { t, e, dmg: hp - e.hp };
  };
  const plain = dmgOf(false);
  const hit = dmgOf(true);
  assert.ok(hit.dmg < plain.dmg * 0.5, `手が止まって、威力が落ちる（${hit.dmg} < ${plain.dmg}）`);
  assert.ok(hit.t.logs.some((l) => l.kind === 'counterShowOff'), '見せつけ返し');
  assert.ok(hit.t.c.conditions.has('charmBurn'), '目に焼き付いた');
  assert.equal(hit.t.save.currentRun.charmBurn.speciesId, 'kissDevil');
  assert.equal(hit.t.events.length, 1, '残像の演出');
  assert.ok(hit.t.c.conditions.has('gazeLocked'), 'そのまま見せつけられる');
  assert.ok(hit.t.c.hs.mp < 800, 'MP が抜ける');
  assert.ok(!hit.e.counterReady, '構えは使い切る');
  // 焼き付いている間は、その子の種族への攻撃に、ためらいが残る
  assert.equal(hit.t.c.charmBurnMul(hit.e), B.counter.burnDamageMul);
  const other = near(hit.t, 'thiefChan', -1, 0);
  assert.equal(hit.t.c.charmBurnMul(other), 1, 'ほかの子には残らない');
}

// 背後から叩けば、見せつけ返しは来ない／1 回の行動で 1 人まで
{
  const t = setup();
  const e = near(t, 'kissDevil');
  e.setDir(1, 0);   // 主人公に背を向けている（主人公は左側）
  e.counterReady = true;
  withRandom(0.5, () => t.c.heroAttack(e));
  assert.ok(!t.logs.some((l) => l.kind === 'counterShowOff'), '背後からは来ない');
  assert.ok(e.counterReady, '構えは残る');
  const u = setup();
  const a = near(u, 'kissDevil', 1, 0);
  const b = near(u, 'thiefChan', 1, 1);
  a.counterReady = b.counterReady = true;
  assert.equal(u.c.checkCounter(a), true);
  assert.equal(u.c.checkCounter(b), false, '同じ行動で二人目は来ない');
}

// 構えた子は、その番は動かない（予告も出さない）。見せつけ返したあとも動かない
{
  const t = setup();
  const e = near(t, 'thiefChan', 2, 0);
  const x = e.tx;
  t.c.planIntents();
  e.counterReady = true;
  t.c.holdCounterStance();
  assert.equal(e.intent, null, '予告は出さない');
  t.exp.refresh();
  withRandom(0.0, () => t.exp.actEnemy(e, false));
  assert.equal(e.tx, x, '構えている間は動かない');
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  e.setDir(-1, 0);
  withRandom(0.5, () => t.c.heroAttack(e));
  assert.ok(e.counterSpent);
  const logs = t.logs.length;
  t.exp.refresh();
  withRandom(0.0, () => t.exp.actEnemy(e, false));
  assert.ok(!t.logs.slice(logs).some((l) => l.kind === 'enemyWindup' || l.kind === 'bindStart'), '見せつけ返した番は、動かない');
  withRandom(0.99, () => t.c.rollCounters());
  assert.ok(!e.counterSpent, '次の番には、また動ける');
}

// 選択肢を出す誘いは、わざと受けても不自然でない技だけ
{
  const t = setup();
  assert.ok(t.c.activeChoiceFor('thiefChan', 'thiefPeek'), '吐息は選択肢');
  assert.equal(t.c.activeChoiceFor('kissDevil', 'sexyPose'), null, 'ほかの誘いは、ふつうの技として当たる');
  const e = near(t, 'kissDevil');
  assert.notEqual(t.c.intentKind(e, { category: 'special', skillId: 'sexyPose' }), 'tempt', '予告も「誘惑」ではない');
  assert.ok(B.temptation.choiceSkills.filter((id) => !SKILL_DEFS[id]?.eventOnly).length <= 12, '大幅に減らした（イベントの誘いは別）');
}

console.log('counter show-off: ok');
