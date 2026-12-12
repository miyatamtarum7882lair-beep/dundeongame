// File: tools/test-intent-faithful.mjs
// 2026-12-12：行動予告の直し
//   ・予告した手がいまは出せないとき、くじを引き直さない（予告と違う技を出さない）。様子見か、近づく
//   ・不意打ちで次の番の拘束を決めたら、頭上の予告も「拘束」に書き換える（armBind）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { exp, c: exp.combat, hero: exp.hero };
}
function openSpot(exp) {
  const m = exp.map;
  for (let y = 4; y < m.h - 4; y++) for (let x = 4; x < m.w - 4; x++) {
    let ok = true;
    for (let dy = -3; dy <= 3 && ok; dy++) for (let dx = -3; dx <= 3 && ok; dx++) if (!m.isWalkable(x + dx, y + dy) || exp.unitAt(x + dx, y + dy)) ok = false;
    if (ok) return { x, y };
  }
  throw new Error('ひらけた床が無い');
}
function watch(c, e) {
  const used = [];
  for (const fn of ['useSkill', 'prepareSkill', 'startBound']) {
    const o = c[fn].bind(c);
    c[fn] = (u, id, ...r) => { if (u === e) used.push(id); return o(u, id, ...r); };
  }
  return used;
}

// ---- 接近の予告なのに、もう隣：技を出さず、様子見 ----
for (let i = 0; i < 20; i++) {
  const t = setup();
  const p = openSpot(t.exp);
  t.hero.moveTo(p.x, p.y);
  const e = t.exp.spawnEnemy('kissDevil', p.x + 1, p.y, 10);
  t.exp.refresh();
  const used = watch(t.c, e);
  e.intent = { kind: 'move' };
  e.planned = true;
  const r = t.c.enemyDecide(e, { dist: 1, sees: true });
  assert.equal(used.length, 0, '接近の予告で、技を出さない');
  assert.notEqual(r, 'move');
}

// ---- 拘束の予告なのに、振りほどいた直後（拘束できない）：ほかの技を出さない ----
for (let i = 0; i < 20; i++) {
  const t = setup();
  const p = openSpot(t.exp);
  t.hero.moveTo(p.x, p.y);
  const e = t.exp.spawnEnemy('kissDevil', p.x + 1, p.y, 10);
  t.exp.refresh();
  const bind = t.c.enemyActions(e, 1, true).actions.find((a) => a.category === 'bind');
  if (!bind) break;
  t.c.escapeInvulnTurns = 2;
  const used = watch(t.c, e);
  e.intent = { kind: 'bind', skillId: bind.skillId };
  e.planned = true;
  t.c.enemyDecide(e, { dist: 1, sees: true });
  assert.equal(used.length, 0, '拘束の予告で、ほかの技を出さない');
}

// ---- 様子見の予告なのに離れている：動かない ----
{
  const t = setup();
  const p = openSpot(t.exp);
  t.hero.moveTo(p.x, p.y);
  const e = t.exp.spawnEnemy('kissDevil', p.x + 3, p.y, 10);
  t.exp.refresh();
  e.intent = { kind: 'idle' };
  e.planned = true;
  const r = t.c.enemyDecide(e, { dist: 3, sees: true });
  assert.notEqual(r, 'move', '様子見の予告で、近づかない');
}

// ---- armBind：予告も「拘束」に書き換わる ----
{
  const t = setup();
  const p = openSpot(t.exp);
  t.hero.moveTo(p.x, p.y);
  const e = t.exp.spawnEnemy('kissDevil', p.x + 1, p.y, 10);
  e.intent = { kind: 'ranged', skillId: 'whatever' };
  t.c.armBind(e, 'someBind');
  assert.equal(e.pendingSkill.skillId, 'someBind');
  assert.equal(e.intent.kind, 'bind');
  assert.equal(e.intent.skillId, 'someBind');
  assert.equal(e.intent.pending, true);
}

console.log('行動予告の直し：OK');
