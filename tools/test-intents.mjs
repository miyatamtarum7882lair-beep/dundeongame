// 新しい行動予告（battle/combatIntents.js）：突進の通り道・範囲技・挟み撃ち・溜め・仲間を呼ぶ・おめかし・ポーチ・逃げる・かばう
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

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

// ① 突進の通り道：矢印から外れれば空振りして、つんのめる。外れなければ当たる
{
  const t = setup();
  const e = spawn(t, 'pinkFox', 3, 0);
  e.intent = { kind: 'special', skillId: 'foxHipAttack' };
  t.c.planPlusIntents();
  assert.equal(e.telegraph?.kind, 'path', '通り道の予告');
  t.hero.moveTo(t.hero.tx, t.hero.ty + 1);   // 線から外れる
  withRandom(0.99, () => t.c.useSkill(e, 'foxHipAttack', {}));
  assert.ok(has(t.logs, 'chargeWhiff'), '空振り');
  assert.ok(e.stunTurns >= 1, 'つんのめって動けない');
  const u = setup();
  const f = spawn(u, 'pinkFox', 3, 0);
  f.intent = { kind: 'special', skillId: 'foxHipAttack' };
  u.c.planPlusIntents();
  withRandom(0.99, () => u.c.useSkill(f, 'foxHipAttack', {}));
  assert.ok(!has(u.logs, 'chargeWhiff'), '線の上にいれば当たる');
  assert.equal(chebyshev(f.tx, f.ty, u.hero.tx, u.hero.ty), 1);
}

// ② 範囲技：塗られたマスの外へ出れば外れる
{
  const t = setup();
  const e = spawn(t, 'blackRibbon', 2, 0);
  e.intent = { kind: 'tempt', skillId: 'peachBreath' };
  t.c.planPlusIntents();
  assert.equal(e.telegraph?.kind, 'area', '範囲の予告');
  t.hero.moveTo(t.hero.tx - 2, t.hero.ty);   // 扇の外へ
  withRandom(0.99, () => t.c.useSkill(e, 'peachBreath', {}));
  assert.ok(has(t.logs, 'areaWhiff'), '外れた');
  assert.equal(t.c.choice, null, '選択肢も出ない');
}

// ③ 挟み撃ち：二人が両側のマスに入り、そのまま二人で拘束
{
  const t = setup();
  const a = spawn(t, 'blondeMaid', -2, 0);
  const b = spawn(t, 'roseMaid', 2, 0);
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
  const c1 = spawn(u, 'blondeMaid', -2, 0);
  const c2 = spawn(u, 'roseMaid', 2, 0);
  c1.intent = { kind: 'move' };
  c2.intent = { kind: 'move' };
  withRandom(0.0, () => u.c.planPlusIntents());
  const it = c1.intent;
  u.hero.moveTo(u.hero.tx, u.hero.ty + 1);
  assert.equal(u.c.resolvePlusIntent(c1, it, 2), 'move', '動かれたら、ふつうに近づく');
}

// ④ 溜めの大技：2 ターン溜めて、大技。溜めの間に強く叩けば崩れる
{
  const t = setup();
  const e = spawn(t, 'blondeBunny', 1, 0);
  const it = withRandom(0.0, () => t.c.rollPlusIntent(e, 1, true));
  assert.equal(it?.kind, 'chargeUp', 'どっしりは溜める');
  t.c.resolvePlusIntent(e, it, 1);
  assert.ok(e.charging, '溜めている');
  assert.ok(has(t.logs, 'chargeUpStart'));
  assert.equal(t.c.rollPlusIntent(e, 1, true).kind, 'chargeUp', '溜めの間の予告');
  let used = null;
  const real = t.c.useSkill.bind(t.c);
  t.c.useSkill = (u, id, ctx) => { used = ctx; return real(u, id, ctx); };
  t.c.continueCharge(e);
  assert.equal(used, null, 'まだ溜めている');
  withRandom(0.99, () => t.c.continueCharge(e));
  assert.ok(used?.chargedUp, '溜めた大技');
  // 崩す
  const u = setup();
  const f = spawn(u, 'blondeBunny', 1, 0);
  u.c.resolvePlusIntent(f, { kind: 'chargeUp', skillId: 'pafupafu' }, 1);
  u.c.onEnemyDamaged(f, f.maxHp);
  assert.equal(f.charging, null, '崩れた');
  assert.ok(f.stunTurns >= 1);
  assert.ok(has(u.logs, 'chargeUpBroken'));
}

// ⑤ 仲間を呼ぶ：呼ばれた子が寄ってくる。その番に叩けば止まる
{
  const t = setup();
  const e = spawn(t, 'blondeMaid', 2, 0);
  const far = spawn(t, 'kitten', 8, 4);
  const it = withRandom(0.0, () => t.c.rollPlusIntent(e, 2, true));
  assert.equal(it?.kind, 'callAllies');
  const d0 = chebyshev(far.tx, far.ty, t.hero.tx, t.hero.ty);
  t.c.resolvePlusIntent(e, it, 2);
  assert.ok(far.lured && chebyshev(far.tx, far.ty, t.hero.tx, t.hero.ty) < d0, '呼ばれて寄ってきた');
  assert.ok(has(t.logs, 'alliesCalled'));
  const u = setup();
  const f = spawn(u, 'blondeMaid', 2, 0);
  f.intent = { kind: 'callAllies' };
  u.c.onEnemyDamaged(f, 5);
  u.c.resolvePlusIntent(f, f.intent, 2);
  assert.ok(has(u.logs, 'intentInterrupted'), '叩いて止めた');
  assert.ok(!has(u.logs, 'alliesCalled'));
}

// ⑥ おめかし：技が強くなる（叩けば止まる）
{
  const t = setup();
  const e = spawn(t, 'kitten', 2, 0);
  const it = withRandom(0.0, () => t.c.rollPlusIntent(e, 2, true));
  assert.equal(it?.kind, 'primp');
  t.c.resolvePlusIntent(e, it, 2);
  assert.equal(e.bondPower, B.intentPlus.primp.mul, '強くなった');
}

// ⑦ ポーチを狙っている：道具があるときだけ。背後取りの子は狙いやすい
{
  const t = setup();
  const e = spawn(t, 'thiefGirl', 2, 0);
  assert.equal(withRandom(0.0, () => t.c.rollPlusIntent(e, 2, true))?.kind === 'snatch', false, '道具が無ければ狙わない');
  t.save.persistent.consumables.manaVial = 1;
  assert.equal(withRandom(0.0, () => t.c.rollPlusIntent(e, 2, true))?.kind, 'snatch');
  assert.equal(t.c.resolvePlusIntent(e, { kind: 'snatch' }, 2), 'move', '離れていれば近づく');
}

// ⑧ 逃げようとしている：逃げきられると、回復される
{
  const t = setup();
  const e = spawn(t, 'shyIdol', 3, 0);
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
  const ally = spawn(t, 'kitten', 1, 0);
  const guard = spawn(t, 'roseMaid', 2, 0);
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

// 範囲技は、どれも 1 歩で外へ出られる。構えた技の予告は、構えたときの位置のまま
{
  const { areaTiles } = await import('../src/battle/combatIntents.js');
  const inside = (tiles, x, y) => tiles.some((t) => t.x === x && t.y === y);
  // 十字（主人公のいたマス）：斜めに 1 歩で外
  const blast = areaTiles({ shape: 'blast', r: 1 }, 0, 0, 3, 0);
  assert.ok(inside(blast, 3, 0) && !inside(blast, 4, 1), '十字は、斜めに 1 歩で外');
  // 扇（2 マス先にいる）：横に 1 歩で外
  const cone = areaTiles({ shape: 'cone', len: 3 }, 0, 0, 2, 0);
  assert.ok(inside(cone, 2, 0) && !inside(cone, 2, 1), '細い扇は、横に 1 歩で外');
  // 構えた技：主人公が動いても、予告のマスは動かない
  const t = setup();
  const e = spawn(t, 'angelGirl', 3, 0);
  e.intent = { kind: 'ranged', skillId: 'holyLullaby', pending: true };
  t.c.planPlusIntents();
  const first = JSON.stringify(e.telegraph.tiles);
  t.hero.moveTo(t.hero.tx - 1, t.hero.ty + 1);
  e.intent = { kind: 'ranged', skillId: 'holyLullaby', pending: true };
  t.c.planPlusIntents();
  assert.equal(JSON.stringify(e.telegraph.tiles), first, '構えたときの位置のまま');
  withRandom(0.99, () => t.c.useSkill(e, 'holyLullaby', {}));
  assert.ok(has(t.logs, 'areaWhiff'), '動いて避けられた');
}

// 溜めた大技は、避けられない（回避の判定が無い）。威力も大きい
{
  const t = setup();
  const e = spawn(t, 'blondeBunny', 1, 0);
  let payload = null;
  t.c.director.start = (o) => { payload = o.payload; };
  withRandom(0.0, () => t.c.useSkill(e, 'pafupafu', { chargedUp: true }));
  assert.ok(payload, '当たった（回避の判定が無い）');
  const u = setup();
  const f = spawn(u, 'blondeBunny', 1, 0);
  let plain = null;
  u.c.director.start = (o) => { plain = o.payload; };
  withRandom(0.99, () => u.c.useSkill(f, 'pafupafu', {}));
  assert.ok(payload.mpMul >= plain.mpMul * B.intentPlus.chargeUp.powerMul * 0.99, '溜めた分だけ強い');
}

console.log('new intents: ok');
