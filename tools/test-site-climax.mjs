// File: tools/test-site-climax.mjs
// 2026-12-09：泉・祭壇の中で果てた（battle/combatSiteClimax.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { hasCharmAttr } from '../src/data/charmAttrs.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.fountain = null;
  exp.partAltars = [];
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const c = exp.combat;
  const logs = [];
  c.on('log', (k, p) => logs.push({ k, p }));
  return { save, exp, c, hero: exp.hero, logs };
}

// ---- どこでもない所では、何もしない ----
{
  const t = setup();
  assert.equal(t.c.siteClimaxStart(), false);
  assert.equal(t.c.siteClimaxEnd(), false);
}
// ---- 泉の水盤の中で果てた：この階の子みんなが強くなり、ウェブが進み、ずぶ濡れ ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 2, t.hero.ty, 30);
  t.exp.fountain = { x: t.hero.tx + 1, y: t.hero.ty, offered: 0, hp: 4 };
  let fed = 0;
  t.c.treeGain = () => { fed += 1; };
  assert.equal(t.c.siteClimaxStart(), true);
  assert.equal(t.c.siteClimax.kind, 'fountain');
  assert.ok(e.lured, 'まわりの子が集まる');
  t.c.runStats().expLost += 5000;   // 果てて出した分
  assert.equal(t.c.siteClimaxEnd(), true);
  assert.equal(t.exp.fountain.offered, 1);
  assert.ok(fed >= 1, 'ウェブが進む');
  assert.ok(e.girlBoost > 1, '強くなる');
  assert.ok(t.c.conditions.has('manaLeak'), 'ずぶ濡れ');
  assert.ok(t.logs.some((l) => /泉へ/.test(l.p?.text ?? '') && /5,000/.test(l.p?.text ?? '')));
  assert.equal(t.c.siteClimax, null);
}
// ---- 祭壇の上で果てた：その部位の子だけが強くなり、弱さが刻まれる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 2, t.hero.ty, 30);
  const attr = ['mouth', 'bust', 'hip', 'foot', 'hand'].find((a) => hasCharmAttr('kissDevil', a));
  t.exp.partAltars = [{ x: t.hero.tx, y: t.hero.ty, attr, offered: 0 }];

  const weak = [];
  t.c.gainWeakness = (id, pct) => { weak.push(id); };
  assert.equal(t.c.siteClimaxStart(), true);
  assert.equal(t.c.siteClimax.kind, 'altar');
  t.c.runStats().expLost += 3000;
  assert.equal(t.c.siteClimaxEnd(), true);
  assert.equal(t.exp.partAltars[0].offered, 1, '祭壇に捧げられた');
  assert.ok(weak.includes(attr), '弱さが刻まれる');
  assert.ok(weak.includes('altarMark'), 'はじめてなら刻印');
  assert.ok(e.altarBlessed === attr && e.girlBoost > 1, 'その部位の子が強くなる');
}
// ---- 運ばれた先で果てた（solo.offer）ときは、そちらの儀式に任せる ----
{
  const t = setup();
  t.exp.fountain = { x: t.hero.tx, y: t.hero.ty + 1, offered: 0, hp: 4 };
  t.c.solo = { offer: { dest: 'fountain' }, units: [] };
  assert.equal(t.c.siteClimaxStart(), false);
  t.c.solo = null;
}
console.log('test-site-climax: ok');
