// File: tools/test-big-body.mjs
// 2026-12-01：大きな胸・お尻（battle/combatBigBody.js・docs/stage4/design.md 3-6）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir(1, 0);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const G = B.bigBody;

// ---- 育つ：吸う・拾うたびに大きくなる。大きいほど吸う量が増える ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('bustFox', t.hero.tx + 1, t.hero.ty, 30);
  assert.equal(t.c.bodySize(e, 'bust'), 1);
  assert.equal(t.c.bodySize(e, 'hip'), 0, '持たない部位は 0');
  const m1 = t.c.bodyDrainMul(e);
  for (let i = 0; i < G.growNeed * 2; i++) t.c.bodyOnDrain(e);
  assert.equal(t.c.bodySize(e, 'bust'), 3, '吸うたびに育つ');
  assert.ok(t.c.bodyDrainMul(e) > m1, '大きいほど、吸う量が増える');
  assert.equal(t.c.bodyTagOf(e).text, '胸3');
  t.c.bodyOnPick(e);
  assert.ok(e.bodyPts > G.growNeed * 2, '拾った雫でも育つ');
  const plain = t.exp.spawnEnemy('kissDevil', t.hero.tx, t.hero.ty + 1, 30);
  assert.equal(t.c.bodyTagOf(plain), null, 'ステージ 4 の子でなければ、札は無い');
}
// ---- はち切れ：大きさ 5 で予告 → 次のターン、留め具が飛ぶ。そのあと、その子の技はこぼれ技 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('secretarySucc', t.hero.tx + 3, t.hero.ty, 30);
  for (let i = 0; i < G.growNeed * (G.max - 1); i++) t.c.bodyOnDrain(e);
  assert.equal(t.c.bodySize(e, 'bust'), G.max);
  assert.ok(e.bodyBurstAt != null, 'はち切れの予告');
  assert.equal(t.c.bodyTagOf(e).state, 'はち切れそう');
  t.exp.turnCount = e.bodyBurstAt;
  t.c.bodyTurn();
  assert.ok((t.exp.shots ?? []).some((s) => s.sp === 'bodyButton'), '留め具が飛んだ');
  assert.ok(t.c.bodyBurstSpill(e) && t.c.spillSkillOf(e, 'scDoc'), 'はち切れたあとは、どの技もこぼれ技');
  assert.equal(t.c.bodySize(e, 'bust'), G.afterBurst, 'はち切れたあとは、少し小さく');
  // 留め具が当たると、こぼれる
  const s0 = t.c.spills().length;
  const s = t.exp.shots.find((x) => x.sp === 'bodyButton');
  t.c.shotHit(e, 'bodyButton', s);
  assert.ok(t.c.spills().length > s0, '留め具が当たると、こぼれる');
}
// ---- 弾力：チャームポイントの側から叩くと、ダメージが減り、押し戻される ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('bustFox', t.hero.tx + 1, t.hero.ty, 30);
  e.hp = e.maxHp = 1e9;
  e.elite = null;    // 生まれつきのエリートだと、「ふわり」とよけることがある
  e.setDir(-1, 0);   // 主人公のほうを向く（正面）
  const x0 = t.hero.tx;
  const front = withRandom(0.5, () => t.c.heroAttack(e, { noTouch: true }));
  assert.ok(t.hero.tx < x0, '押し戻された');
  t.hero.moveTo(x0, t.hero.ty);
  e.setDir(0, 1);    // 横を向いている（横から叩く）
  const side = withRandom(0.5, () => t.c.heroAttack(e, { noTouch: true }));
  assert.equal(t.hero.tx, x0, '横からなら、押し戻されない');
  assert.ok(front.dmg < side.dmg * 0.7, `正面からはダメージが減る（${front.dmg} < ${side.dmg}）`);
}
// ---- 圧：胸の技で押しつけられるたびにたまり、満タンでこぼれる。離れると抜ける ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 1, t.hero.ty, 30);
  for (let i = 0; i < G.growNeed * 3; i++) t.c.bodyOnDrain(e);   // 大きさ 4
  const s0 = t.c.spills().length;
  let n = 0;
  while (t.c.bodyPress() < 100 - G.pressPer * 4 && n < 50) { t.c.bodyPressOnHit(e, { attr: 'bust' }); n += 1; }
  assert.ok(t.c.bodyPress() > 0 && t.c.spills().length === s0, '圧がたまる');
  t.c.bodyPressOnHit(e, { attr: 'bust' });
  t.c.bodyPressOnHit(e, { attr: 'bust' });
  assert.ok(t.c.spills().length > s0, '満タンで、まとめてこぼれる');
  t.run.bodyPress = 50;
  e.moveTo(t.hero.tx + 5, t.hero.ty);
  t.c.bodyTurn();
  assert.ok(t.c.bodyPress() < 50, 'まわりに大きい子がいなければ、抜けていく');
  t.c.bodyPressOnHit(e, { attr: 'mouth' });
  assert.ok(t.c.bodyPress() < 50, '口の技では、たまらない');
}
// ---- 下敷き：動けず、毎ターンこぼれる。叩くと早く抜ける ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 1, t.hero.ty, 30);
  t.c.bodyUnderOnHit(e, { skillId: 'mmWeight' });
  assert.ok(t.c.bodyUnderOwner() === e, '下敷きになった');
  assert.equal(t.c.bodyMoveCheck(), 'wait', '動けない');
  const s0 = t.c.spills().length;
  t.c.bodyTurn();
  assert.ok(t.c.spills().length > s0, '毎ターン、こぼれる');
  for (let i = 0; i < 5; i++) t.c.bodyUnderHit(e);
  assert.equal(t.c.bodyUnderOwner(), null, '叩くと、抜け出せる');
}
// ---- 谷間にしまう：拾った雫は谷間へ。倒すと、まとめてこぼれ出る ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('bustFox', t.hero.tx + 2, t.hero.ty, 30);
  for (let i = 0; i < G.growNeed; i++) t.c.bodyOnDrain(e);   // 胸 2
  t.c.bodyOnPick(e, { kind: 'exp', exp: 500 });
  assert.ok(e.cleaveN === 1 && /谷間1/.test(t.c.bodyTagOf(e).text), '谷間にしまった');
  const s0 = t.c.spills().length;
  t.c.bodyOnKill(e);
  assert.ok(t.c.spills().length > s0 && !e.cleaveN, '倒すと、こぼれ出る');
}
// ---- 通路ふさぎ：狭い通路では、どの向きからでも弾き返す ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('maskedNun', t.hero.tx + 1, t.hero.ty, 30);
  t.c.bodyInCorridor = () => true;
  e.setDir(1, 0);   // 主人公に背中ではなく、向こうを向いている（正面でも背中でもないことにする）
  e.setDir(0, 1);
  const m = t.c.bodyDefendMod(e);
  assert.ok(m && m.mul < 1, '狭い通路では、横からでも弾き返す');
}
console.log('test-big-body: ok');
