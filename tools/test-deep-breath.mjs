// File: tools/test-deep-breath.mjs
// 2026-12-09：深呼吸（battle/combatBreath.js）。勇者のウェブで覚える・ターンを使わない・限界では何も戻らない・香りと拘束は逆効果
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { heroNodeDef, buyHeroNode, heroNodeOwned } from '../src/battle/heroWeb.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { SYNTH } from '../src/core/audio.js';

function setup({ learned = true } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  if (learned) save.persistent.baseUpgrades = { ...(save.persistent.baseUpgrades ?? {}), deepBreath: 1 };
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const c = exp.combat;
  const se = [];
  c.on('se', (p) => se.push(p.id));
  return { save, exp, c, hero: exp.hero, run: save.currentRun, se };
}

// ---- 勇者のウェブ：「深呼吸」のノードで覚える ----
{
  const def = heroNodeDef('cruelm0');
  assert.equal(def.name, '深呼吸');
  assert.equal(def.ups.deepBreath, 1);
  const p = createDefaultSave().persistent;
  p.rp = 99999;
  assert.equal(heroNodeOwned(p, 'cruelm0'), false);
  assert.ok(buyHeroNode(p, 'cruelM0').ok, '中央のとなり（体力の器 I）から');
  const r = buyHeroNode(p, 'cruelm0');
  assert.ok(r.ok, r.message);
  assert.equal(p.baseUpgrades.deepBreath, 1);
}
// ---- 覚えていなければ使えない ----
{
  const t = setup({ learned: false });
  t.c.hs.mp = 100;
  assert.match(t.c.heroBreath(), /覚えていない/);
  assert.equal(t.c.hs.mp, 100);
}
// ---- ふつう：我慢が戻る・ターンを使わない・クールダウン。満タンでは押せない ----
{
  const t = setup();
  t.c.hs.mp = 100;
  const turn = t.exp.turnCount;
  assert.equal(t.c.heroBreath(), null);
  assert.equal(t.c.hs.mp, 100 + Math.round(800 * B.deepBreath.mpRate));
  assert.equal(t.exp.turnCount, turn, 'ターンは進まない');
  assert.ok(t.se.includes('breathCalm'));
  assert.match(t.c.heroBreath(), /あと \d+ ターン/, 'クールダウン');
  for (let i = 0; i < B.deepBreath.cooldown; i++) t.c.skillTick();
  assert.equal(t.c.breathWait(), 0);
  t.c.hs.mp = t.c.hs.maxMp;
  assert.equal(t.c.heroBreath(), '我慢は満タン');
}
// ---- 限界：押せるが、何も戻らない（限界は続く） ----
{
  const t = setup();
  t.c.enterLimit();
  assert.ok(t.c.limitOn());
  t.c.hs.mp = Math.max(0, t.c.hs.mp - 50);
  const mp0 = t.c.hs.mp;
  assert.equal(t.c.breathMode(), 'limit');
  assert.equal(t.c.heroBreath(), null);
  assert.equal(t.c.hs.mp, mp0, '何も戻らない');
  assert.ok(t.c.limitOn(), '限界のまま');
  assert.ok(t.se.includes('breathFail'));
}
// ---- 香りの中：戻らず、削られ・濃くなり・ぼうっとする。満タンでも押せてしまう ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 2, t.hero.ty, 30);
  t.exp.terrain = [{ kind: 'scent', cloud: true, cx: t.hero.tx, cy: t.hero.ty, r: 1, owner: e.id, turns: 5, born: -1, color: '#ff9fd0', label: '桃色の霧' }];
  t.c.hs.mp = t.c.hs.maxMp;
  const d0 = t.c.expDensity?.() ?? 0;
  assert.equal(t.c.breathMode(), 'scent');
  assert.equal(t.c.heroBreath(), null);
  assert.ok(t.c.hs.mp < t.c.hs.maxMp, '削られた');
  assert.ok((t.c.expDensity?.() ?? 0) > d0, '濃くなった');
  assert.ok(t.c.conditions.has('tempted'), 'ぼうっとする');
  assert.ok(t.se.includes('breathScent'));
}
// ---- 拘束の最中：戻らず、もがいた分が抜け、吸われる間隔が詰まる。1 回の拘束で 1 度だけ ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  assert.ok(t.c.bound);
  t.c.bound.escapeProgress = 10;
  const mp0 = t.c.hs.mp;
  assert.equal(t.c.breathMode(), 'bound');
  assert.equal(t.c.heroBreath(), null);
  assert.ok(t.c.hs.mp <= mp0, '戻らない');
  assert.equal(t.c.bound.escapeProgress, Math.floor(10 * B.deepBreath.bound.escapeKeep));
  assert.ok(t.c.bound.binders.every((b) => b.surgeSec > 0));
  assert.ok(t.se.includes('breathBound'));
  assert.match(t.c.heroBreath(), /もう深呼吸した/);
}
// ---- 押せない場面：果てている最中・負けた後・封印 ----
{
  const t = setup();
  t.c.hs.mp = 100;
  t.c.sealHero({ turns: 3 });
  assert.match(t.c.heroBreath(), /スキルが使えない/);
  const t2 = setup();
  t2.c.hs.mp = 100;
  t2.c.defeated = true;
  assert.equal(t2.c.heroBreath(), '今は使えない');
  const t3 = setup();
  t3.c.hs.mp = 100;
  t3.c.climax.isClimax = () => true;
  assert.match(t3.c.heroBreath(), /果てている最中/);
}
// ---- 音：スキルごと・深呼吸の音が、すべて合成音につながっている ----
for (const [id, row] of Object.entries(SE_TABLE)) if (/^hs_|^breath/.test(id)) assert.equal(typeof SYNTH[row.synth], 'function', id);

console.log('test-deep-breath: ok');
