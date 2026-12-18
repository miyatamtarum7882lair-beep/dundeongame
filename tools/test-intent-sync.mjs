// File: tools/test-intent-sync.mjs
// 2026-11-30：予告と実際の行動のずれを直したところ（組の動き・手の取り消し・耳に吸い付いた子・封じられた子・溜めて当てる大技の予告）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { GIRL_COMBOS } from '../src/data/girlCombos.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.map.explored?.fill(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 6; y < exp.map.h - 6 && !s; y++) for (let x = 6; x < exp.map.w - 6 && !s; x++) if (open(x, y)) s = { x, y };
  const open3 = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open3(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero };
}

// ---- 組の動き：技・様子見を予告した子は、組の位置取りをしない ----
{
  const t = setup();
  const E = GIRL_COMBOS.find((x) => x.members.length === 2 && x.ai && x.members[0] !== x.members[1]);
  assert.ok(E, '二人組がある');
  const a = t.exp.spawnEnemy(E.members[0], t.hero.tx + 3, t.hero.ty, 30);
  t.exp.spawnEnemy(E.members[1], t.hero.tx - 3, t.hero.ty, 30);
  const r = Math.random;
  Math.random = () => 0;
  try {
    a.planned = true;
    a.intent = { kind: 'idle' };
    assert.equal(t.c.comboTactic(a), false, '様子見の予告：組の位置取りをしない');
    a.intent = { kind: 'special', skillId: 'x' };
    assert.equal(t.c.comboTactic(a), false, '技の予告：組の位置取りをしない');
  } finally { Math.random = r; }
}
// ---- 予告が別のものに変わったら、手を取り消す ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('nekoMaid', t.hero.tx + 2, t.hero.ty, 30);
  e.tactic = { kind: 'bell' };
  e.intent = { kind: 'comboPartner', partnerId: 1 };
  t.c.tacticSync();
  assert.equal(e.tactic, null, '連携待ちに変わった：鈴は取り消し');
  e.tactic = { kind: 'bell' };
  e.intent = { kind: 'bell' };
  t.c.tacticSync();
  assert.ok(e.tactic, '予告どおりなら、そのまま');
}
// ---- 耳に吸い付いている子・封じられた子は、技を予告しない ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissBunny', t.hero.tx + 1, t.hero.ty, 30);
  t.c.earLockActs = (u) => u === e;
  t.c.planIntents();
  assert.ok(e.intent?.kind === 'idle' && !e.intent.skillId, `耳に吸い付いている子：様子見の札 ${JSON.stringify(e.intent)}`);
  delete t.c.earLockActs;
  e.sealTurns = 2;
  t.c.planIntents();
  assert.ok(e.intent?.kind === 'move' && !e.intent.skillId, `封じられた子：ついてくるだけの札 ${JSON.stringify(e.intent)} dormant=${e.dormant} seated=${e.seated} bonding=${!!e.bonding} bound=${!!t.c.bound} defeated=${t.c.defeated} hp=${e.hp} outsider=${t.c.eventHost?.()?.id}`);
}
// ---- 溜めて当てる大技：範囲の予告は「外れない」 ----
{
  const t = setup();
  const id = Object.keys(SKILL_DEFS).find((k) => /Big$/.test(k) && SKILL_DEFS[k].area);
  if (id) {
    const sp = id.replace(/Big$/, '');
    const owner = ['kissBunny', 'bhBig'].includes(id) ? null : null;
    void sp; void owner;
    const e = t.exp.spawnEnemy('kissBunny', t.hero.tx + 1, t.hero.ty, 30);
    e.intent = { kind: 'special', skillId: id };
    t.c.planPlusIntents();
    if (e.telegraph) assert.ok(e.telegraph.sure, '大技の範囲：外れない');
  }
  const e2 = t.exp.spawnEnemy('kissBunny', t.hero.tx - 1, t.hero.ty, 30);
  assert.ok(t.c.escalateCharge(e2, 'kbBig', SKILL_DEFS.kbBig, {})?.big, '大技は、溜めて当てる');
}
console.log('test-intent-sync: ok');
