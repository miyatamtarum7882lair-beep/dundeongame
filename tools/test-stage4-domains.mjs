// File: tools/test-stage4-domains.mjs
// 2026-12-01：領域とワープ（battle/combatDomain.js）と、それを使う 6 人（battle/girls/stage4/domainGirls.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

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
const K = GIRL_KITS;

// ---- 領域：開く・中にいるか・漂わない・持ち主が倒れると消える ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('veilDancer', t.hero.tx + 3, t.hero.ty, 30);
  const d = t.c.domainPlace(e, 'stage', { r: 2, turns: 5, label: '舞台' });
  assert.ok(d && t.c.heroDomain('stage'), '主人公は領域の中');
  assert.ok(t.c.domainSlow(t.hero.tx + 1, t.hero.ty), '舞台の中は、歩くと 2 ターン');
  const cx = d.cx;
  t.exp.turnCount += 1;
  t.c.sigTurn();
  assert.equal(t.c.terrain().find((x) => x.kind === 'domain').cx, cx, '領域は漂わない');
  t.c.domainOnKill(e);
  assert.equal(t.c.heroDomain('stage'), null, '持ち主が倒れると消える');
}
// ---- ワープ：予告 → 次のターンに飛ぶ ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('tamer', t.hero.tx + 3, t.hero.ty, 30);
  const to = { x: e.tx - 1, y: e.ty };
  t.c.warpArm(e, to, { label: '呼び戻し', delay: 1 });
  t.c.warpTurn();
  assert.ok(t.hero.tx !== to.x || t.hero.ty !== to.y, 'まだ飛ばない（予告）');
  t.exp.turnCount += 1;
  t.c.warpTurn();
  assert.ok(chebyshev(t.hero.tx, t.hero.ty, to.x, to.y) <= 1, '予告のマスへ飛んだ');
}
// ---- トレーナー：なつき度が満タンで、しつけ。ごほうびを拾うと捕まる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('tamer', t.hero.tx + 1, t.hero.ty, 30);
  for (let i = 0; i < 8; i++) K.tamer.skillHit.call(t.c, e, { skillId: 'tmPat' });
  assert.ok(t.c.meter('tamer.tame') < 100 && t.c.meter('tamer.tame') >= 40, 'しつけのあと、なつき度は少し下がる');
  K.tamer.skillHit.call(t.c, e, { skillId: 'tmTreat' });
  const pk = t.exp.pickups.find((p) => p.kind === 'treat');
  assert.ok(pk, 'ごほうびが置かれた');
  t.hero.moveTo(pk.x, pk.y);
  t.exp.checkPickup(pk.x, pk.y);
  assert.ok(t.c.bound || chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) > 2, 'ごほうびを拾うと、捕まる（隣にいれば）');
  assert.ok(K.tamer.drainMul.call(t.c, e, 'tmPat') > 1, '同じ技ほど効く（条件反射）');
}
// ---- 秘書：ラブレターで名刺の印。印があれば呼び出し ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('secretarySucc', t.hero.tx + 4, t.hero.ty, 30);
  K.secretarySucc.shotHit.call(t.c, e);
  assert.equal(t.run.scCard, e.id, '名刺の印');
  K.secretarySucc.skillHit.call(t.c, e, { skillId: 'scCall' });
  assert.ok(t.run.warp, '呼び出しの予告');
  K.secretarySucc.killed.call(t.c, e);
  assert.equal(t.run.scCard, null, '倒すと印は消える');
}
// ---- ミルクのお姉さん：小さくする。ゆりかごで続けて休むと寝落ち ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 1, t.hero.ty, 30);
  K.milkMama.skillHit.call(t.c, e, { skillId: 'mmShrink' });
  assert.ok(t.c.shrunk(), '小さくなった');
  K.milkMama.skillHit.call(t.c, e, { skillId: 'mmCradle' });
  const d = t.c.heroDomain('cradle');
  assert.ok(d, 'ゆりかごの中');
  for (let i = 0; i < 2; i++) { t.exp.lastWaitTurn = t.exp.turnCount; K.milkMama.domainTurn.call(t.c, e, d, true); }
  assert.ok(t.c.conditions.has('charmed'), '続けて休むと、寝落ちする');
}
// ---- 聖女：聖堂の中で技を受けると、こぼれた雫が聖別される。倒すと戻る ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('glassSaint', t.hero.tx + 1, t.hero.ty, 30);
  const d = t.c.domainPlace(e, 'chapel', { r: 2, turns: 6, label: '聖堂' });
  for (let i = 0; i < 3; i++) withRandom(0.1, () => K.glassSaint.domainHit.call(t.c, e, d, e, {}));
  assert.ok(t.c.meter('glassSaint.gems') >= 1, '聖別された');
  const s0 = t.c.spills().length;
  K.glassSaint.killed.call(t.c, e);
  assert.ok(t.c.spills().length > s0, '倒すと、床に戻る');
}
// ---- パンストのお姉さん：足置き。歩くたびに、雫が足の裏にくっつく ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('hoseOnee', t.hero.tx + 1, t.hero.ty, 30);
  K.hoseOnee.skillHit.call(t.c, e, { skillId: 'hsRest' });
  for (let i = 0; i < 3; i++) K.hoseOnee.heroStep.call(t.c);
  assert.ok((e.hsSole ?? 0) >= 3, '足の裏にくっついた');
  assert.ok(K.hoseOnee.drainMul.call(t.c, e, 'hsBig') > 1.5, '塗りこみは、くっついた数だけ強い');
}
console.log('test-stage4-domains: ok');
