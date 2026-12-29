// File: tools/test-skill-kinds.mjs
// 2026-12-01：技の種類（data/skillKinds.js・battle/combatSkillKind.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { skillKindOf, skillsByKind, SKILL_KINDS } from '../src/data/skillKinds.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir(1, 0);
  exp.refresh();
  const c = exp.combat;
  c.offerChoice = () => false;
  c.evadeChance = () => 0;
  c.telegraphDodged = () => false;
  const se = [];
  const fx = [];
  c.on('se', (x) => se.push(x.id));
  c.on('fx', (x) => fx.push(x));
  return { exp, c, hero: exp.hero, se, fx };
}
const play = (c) => { for (let i = 0; i < 600 && c.director.busy(); i++) c.director.update(0.05); };

// ---- 種類の判定 ----
{
  assert.equal(skillKindOf('gooCage').id, 'barrier');
  assert.equal(skillKindOf('hoSeal').id, 'seal');
  assert.equal(skillKindOf('kissHug').id, 'bind');
  assert.equal(skillKindOf('kissRain').id, 'strike');
  assert.equal(skillKindOf('kissPeck').id, 'attack');
  const all = skillsByKind();
  for (const k of Object.keys(all)) assert.ok(SKILL_KINDS[k], `種類 ${k}`);
  assert.equal(SKILL_KINDS.barrier.charm, false, '結界は、チャームポイントの絵を出さない');
}
// ---- 結界の技：チャームポイントの絵（押し当て・絵の上の数字）を出さない。専用の演出と音 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('gooGirl', t.hero.tx + 1, t.hero.ty, 30);
  let strike = 0;
  t.c.on('charmStrike', () => { strike += 1; });
  withRandom(0.5, () => t.c.useSkill(e, 'gooCage', {}));
  play(t.c);
  assert.ok(t.c.barriers().length > 0, '結界が張られた');
  assert.equal(strike, 0, 'チャームポイントの押し当ては出ない');
  assert.ok(!t.fx.some((f) => f.type === 'damage' && f.drain != null), '数字は、チャームポイントの絵の上に出さない');
  assert.ok(t.se.includes('barrierRise'), '結界の音');
  assert.ok(t.fx.some((f) => f.type === 'callout' && f.text === '結 界'), '結界の演出');
}
// ---- 封印：専用の演出と音（どこから封じられても） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('hipOnee', t.hero.tx + 1, t.hero.ty, 30);
  t.c.sealHero({ turns: 2, by: e, label: 'テスト' });
  assert.ok(t.c.heroSealed() > 0);
  assert.ok(t.se.includes('sealLock'), '封印の音');
  assert.ok(t.fx.some((f) => f.type === 'callout' && f.text === '封 印'), '封印の演出');
}
// ---- 多段の技：当たりの途中でも、一時状態が付く（前は、技の終わりに 1 回だけ） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  const mid = [];
  const oMid = t.c.multiHitDebuff.bind(t.c);

  t.c.multiHitDebuff = (u, pl, i, n) => { const before = pl.midDebuffs?.length ?? 0; const r = oMid(u, pl, i, n); if (r) { assert.ok(i < n - 1, '最後の当たりより前'); mid.push(pl.midDebuffs[before]); } return r; };
  withRandom(0.1, () => { t.c.useSkill(e, 'kissVacuum', {}); play(t.c); });   // 9 回当たる口の技（前は、正面からだと一時状態が付かなかった）
  assert.ok(mid.length >= 1 && mid.length <= B.multiHit.maxPerSkill, `途中で一時状態（${mid.join(",")}）`);
  assert.equal(new Set(mid).size, mid.length, '同じ技の中で、同じものは 2 度付けない');
}
// ---- 構え・罠：一時状態は付くが、我慢も経験値も減らない（2026-12-29。直接は攻めない技。data/indirectSkills.js） ----
{
  for (const [sp, id] of [['hipOnee', 'hoStance'], ['hipThief', 'hthTrap']]) {
    const t = setup();
    const e = t.exp.spawnEnemy(sp, t.hero.tx + 1, t.hero.ty, 30);
    let pulses = 0;
    t.c.on('drainPulse', () => { pulses += 1; });
    const mp0 = t.c.hs.mp;
    withRandom(0.1, () => t.c.useSkill(e, id, {}));
    play(t.c);
    assert.ok(t.c.hs.mp === mp0 && pulses === 0, `${id}：吸わない`);
    assert.ok(t.c.save.currentRun.heroStatus?.statuses?.length || t.c.conditions.run.statuses.length, `${id}：一時状態`);
  }
}
console.log('test-skill-kinds: ok');
