// File: tools/test-why-blocked.mjs
// 使えないわけ・拾えないわけが、そのとおりに出るか（2026-12-31。チート勇者の実装の点検で見つけた所。失った深呼吸は tools/test-beg-tools.mjs）
//   ・わけごとに別の行（前のわけの「×2」に化けない）
//   ・枠がいっぱいのときの、こぼれたスキル：床に残して、わけを出す　・限界中の気付けの小瓶：下がるのは限界ゲージ
import assert from 'node:assert/strict';
import { plainFloor } from './testFixtures.mjs';
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { createDefaultSave, newRunHero } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/tiles.js';
import { RUN_SKILLS_BY_ID, activeSkillIds } from '../src/data/runSkills.js';
import { FloatLog } from '../src/ui/floatLog.js';

performance.now = () => 1000;

function setup({ skills = {}, slots = [] } = {}) {
  const save = createDefaultSave(), run = save.currentRun;
  run.stageId = 'dungeon';
  run.hero = newRunHero(save.persistent, B.battle.levelUp, 9999);
  run.runSkills = { ...skills };
  run.skillSlots = [...slots];
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  plainFloor(exp);
  exp.arena = null;
  const m = exp.map, x = Math.floor(m.w / 2), y = Math.floor(m.h / 2);
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
    const n = (y + j) * m.w + x + i;
    m.tiles[n] = TILE.FLOOR; m.deco[n] = 0;
    if (m.height) m.height[n] = 0;
  }
  Object.assign(m, { columns: null, posts: null, columnLinks: null, stairMeta: null, arches: null, bridges: null, skyBridges: null });
  m.isVisible = () => true;
  exp.traps = []; exp.units = [exp.hero];
  exp.hero.moveTo(x, y); exp.hero.beginTurn();
  exp.refresh();
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  const logs = [];
  c.on('log', (_k, v) => logs.push(v?.text ?? ''));
  return { save, run, p: save.persistent, h: c.hs, c, exp, x, y, logs };
}

// ---- わけごとに別の行 ----
{
  const log = new FloatLog(B);
  for (const text of ['魔力が足りない（あと 36）', '必殺の型を失っている', '必殺の型を失っている']) log.push({ text, color: 'white', mark: '✦' });
  const rows = [...log.lines, ...log.queue];
  assert.deepEqual(rows.map((r) => [r.text, r.count]), [['魔力が足りない（あと 36）', 1], ['必殺の型を失っている', 2]]);
  for (const f of ['src/ui/begTools.js', 'src/app/aiming.js', 'src/app/wire/explore.js']) assert.ok(!/key: 'magicFail'/.test(fs.readFileSync(f, 'utf8')), `${f}：わけを、ひとまとめの行にしない`);
}

// ---- 枠がいっぱい：こぼれたスキルは床に残る ----
{
  const ids = ['lunge', 'whirl', 'barrier', 'thunder'];
  const s = setup({ skills: Object.fromEntries(ids.map((id) => [id, 1])), slots: ids });
  const { c, run, exp, x, y, logs } = s;
  assert.deepEqual(c.skillSlotIds(), ids);
  const drop = c.spillSkill('thunder', { x: x + 2, y });
  assert.ok(drop && !run.runSkills.thunder);
  run.runSkills.heal = 1; run.skillSlots = run.skillSlots.filter((id) => id !== 'thunder').concat('heal');
  c.spillPick(exp.hero, drop, { hero: true });
  assert.ok(c.spills().includes(drop), '床に残る');
  assert.ok(!run.runSkills.thunder, '持っているのに枠に無い、にならない');
  assert.equal(logs.filter((t) => t.includes('枠がいっぱい')).length, 1);
  exp.turnCount += 1; c.spillPick(exp.hero, drop, { hero: true });
  assert.equal(logs.filter((t) => t.includes('枠がいっぱい')).length, 1, '立ち止まっているあいだは、くり返さない');
  // 枠が空けば、拾える
  delete run.runSkills.heal; run.skillSlots = run.skillSlots.filter((id) => id !== 'heal');
  exp.turnCount += 5; c.spillPick(exp.hero, drop, { hero: true });
  assert.ok(!c.spills().includes(drop));
  assert.equal(run.runSkills.thunder, 1);
  assert.deepEqual(activeSkillIds(run, 99).filter((id) => !c.skillSlotIds().includes(id)), []);
  assert.ok(RUN_SKILLS_BY_ID.thunder.active);
}

// ---- 気付けの小瓶：満タンでは使わせない・限界中は、限界ゲージが下がる ----
{
  const s = setup();
  const { c, p, h, run } = s;
  p.consumables.manaVial = 3;
  h.mp = h.maxMp;
  assert.equal(c.eco.useItem('manaVial').message, '我慢は満タン');
  assert.equal(p.consumables.manaVial, 3, 'むだに減らない');
  h.mp = Math.round(h.maxMp * 0.3);
  assert.match(c.eco.useItem('manaVial').message, /我慢が \d+ 回復した/);
  h.mp = 0;
  c.enterLimit();
  assert.ok(run.limit);
  h.mp = h.maxMp;
  assert.equal(c.eco.useItem('manaVial').message, '限界ゲージは、まだ 0');
  h.mp = Math.round(h.maxMp * 0.4);
  const before = Math.round(c.limitPct());
  const msg = c.eco.useItem('manaVial').message;
  assert.match(msg, /限界ゲージが \d+ 下がった/);
  assert.equal(Number(msg.match(/が (\d+) 下/)[1]), before - Math.round(c.limitPct()));
}

console.log('test-why-blocked: OK');
