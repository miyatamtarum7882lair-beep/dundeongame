// 新しい行動予告（battle/combatIntents.js）：突進の通り道・範囲技・挟み撃ち・溜め・仲間を呼ぶ・おめかし・ポーチ・逃げる・かばう
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { STYLE_OF } from '../src/data/enemyStyles.js';
// 戦い方ごとの予告を確かめるため、そのブロックの間だけ仮の子の戦い方を変える
const withStyle = (id, style, fn) => { const old = STYLE_OF[id]; STYLE_OF[id] = style; try { return fn(); } finally { STYLE_OF[id] = old; } };
// 挟み撃ち・仲間を呼ぶ・かばう を確かめるため、このテストの間は仮の子に戦い方を付ける
STYLE_OF.kissDevil = 'cling';
STYLE_OF.thiefChan = 'pack';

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
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const finish = (c) => { for (let i = 0; i < 400 && c.director.busy(); i++) c.director.update(0.1); };
const spawn = (t, sp, dx, dy) => {
  const e = t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, 10);
  e.setDir(t.hero.tx - e.tx, t.hero.ty - e.ty);
  return e;
};
const has = (log, kind) => log.some((l) => l.kind === kind);

// ③ 挟み撃ち：二人が両側のマスに入り、そのまま二人で拘束
{
  const t = setup();
  const a = spawn(t, 'kissDevil', -2, 0);
  const b = spawn(t, 'thiefChan', 2, 0);
  a.intent = { kind: 'move' };
  b.intent = { kind: 'move' };
  withRandom(0.0, () => t.c.planPlusIntents());
  assert.equal(a.intent?.kind, 'pincer');
  assert.equal(b.intent?.kind, 'pincer');
  t.c.phaseSerial = 1;
  for (const u of [a, b]) {
    const it = u.intent;
    u.intent = null;
    t.c.resolvePlusIntent(u, it, chebyshev(u.tx, u.ty, t.hero.tx, t.hero.ty));
  }
  assert.ok(t.c.bound, '挟まれて拘束');
  assert.equal(t.c.bound.binders.length, 2, '二人で');
  assert.ok(has(t.logs, 'pincerBind'));
  // 主人公が動いていれば、挟み撃ちは外れる
  const u = setup();
  const c1 = spawn(u, 'thiefChan', -2, 0);
  const c2 = spawn(u, 'thiefChan', 2, 0);
  c1.intent = { kind: 'move' };
  c2.intent = { kind: 'move' };
  withRandom(0.0, () => u.c.planPlusIntents());
  const it = c1.intent;
  u.hero.moveTo(u.hero.tx, u.hero.ty + 1);
  assert.equal(u.c.resolvePlusIntent(c1, it, 2), 'move', '動かれたら、ふつうに近づく');
}

// ⑤ 仲間を呼ぶ：呼ばれた子が寄ってくる。その番に叩けば止まる
{
  const t = setup();
  const e = spawn(t, 'thiefChan', 2, 0);
  const far = spawn(t, 'kissDevil', 8, 4);
  const it = withRandom(0.0, () => t.c.rollPlusIntent(e, 2, true));
  assert.equal(it?.kind, 'callAllies');
  const d0 = chebyshev(far.tx, far.ty, t.hero.tx, t.hero.ty);
  t.c.resolvePlusIntent(e, it, 2);
  assert.ok(far.lured && chebyshev(far.tx, far.ty, t.hero.tx, t.hero.ty) < d0, '呼ばれて寄ってきた');
  assert.ok(has(t.logs, 'alliesCalled'));
  const u = setup();
  const f = spawn(u, 'thiefChan', 2, 0);
  f.intent = { kind: 'callAllies' };
  u.c.onEnemyDamaged(f, 5);
  u.c.resolvePlusIntent(f, f.intent, 2);
  assert.ok(has(u.logs, 'intentInterrupted'), '叩いて止めた');
  assert.ok(!has(u.logs, 'alliesCalled'));
}

// ⑥ おめかし：技が強くなる（叩けば止まる）
{
  const t = setup();
  const e = spawn(t, 'kissDevil', 2, 0);
  const it = withStyle('kissDevil', 'tempter', () => withRandom(0.0, () => t.c.rollPlusIntent(e, 2, true)));
  assert.equal(it?.kind, 'primp');
  t.c.resolvePlusIntent(e, it, 2);
  assert.equal(e.bondPower, B.intentPlus.primp.mul, '強くなった');
}

// ⑧ 逃げようとしている：逃げきられると、回復される
{
  const t = setup();
  const e = spawn(t, 'thiefChan', 3, 0);
  e.hp = Math.round(e.maxHp * 0.2);
  const it = withRandom(0.0, () => t.c.rollPlusIntent(e, 3, true));
  assert.equal(it?.kind, 'flee');
  t.c.resolvePlusIntent(e, it, 3);
  assert.ok(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) >= 5, '離れた');
  assert.ok(e.fled && e.hp === e.maxHp, '逃げきって回復した');
  assert.ok(has(t.logs, 'enemyFled'));
}

// ⑨ かばう：弱った仲間への攻撃を、隣の子が受ける
{
  const t = setup();
  const ally = spawn(t, 'kissDevil', 1, 0);
  const guard = spawn(t, 'thiefChan', 2, 0);
  ally.hp = Math.round(ally.maxHp * 0.2);
  guard.intent = { kind: 'move' };
  withRandom(0.0, () => t.c.planPlusIntents());
  assert.equal(guard.intent?.kind, 'cover');
  const a0 = ally.hp;
  const g0 = guard.hp;
  withRandom(0.5, () => t.c.heroAttack(ally));
  assert.equal(ally.hp, a0, '仲間は無傷');
  assert.ok(guard.hp < g0, 'かばった子が受けた');
  assert.ok(has(t.logs, 'enemyCovered'));
}

console.log('new intents: ok');
