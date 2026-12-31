// File: tools/test-level-life.mjs
// 実際の戦闘と帰還を通し、経験値が尽きても、演出や記録が途中で切れないことを確かめる。
import assert from 'node:assert/strict';
import { plainFloor } from './testFixtures.mjs';
import { B } from '../src/data/balance.js';
import { createDefaultSave, newRunHero } from '../src/data/saveSchema.js';
import { readKeep, writeKeepText } from '../src/core/runKeep.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/tiles.js';
import { importSaveText, freshDreamHero, resetRun, noteHeroReturnLevel } from '../src/core/storage.js';
import { LevelHud } from '../src/ui/levelHud.js';
import { expText } from '../src/ui/expText.js';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
performance.now = () => 1000;

function setup(species = 'kissDevil') {
  const save = createDefaultSave(), run = save.currentRun;
  run.hero = newRunHero(save.persistent, B.battle.levelUp);
  run.runSkills = { barrier: 1, heal: 1 };
  run.skillSlots = ['barrier', 'heal'];
  save.persistent.baseUpgrades.deepBreath = 1;
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  plainFloor(exp);
  exp.arena = null;
  const m = exp.map, x = Math.floor(m.w / 2), y = Math.floor(m.h / 2);
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
    const n = (y + j) * m.w + x + i;
    m.tiles[n] = TILE.FLOOR;
    m.deco[n] = 0;
    if (m.height) m.height[n] = 0;
  }
  Object.assign(m, { columns: null, posts: null, columnLinks: null, stairMeta: null, arches: null, bridges: null, skyBridges: null });
  m.isVisible = () => true;
  exp.traps = [];
  exp.units = [exp.hero];
  exp.hero.moveTo(x, y);
  exp.hero.beginTurn();
  const e = exp.spawnEnemy(species, x + 1, y, 30);
  e.appearFx = null;
  exp.refresh();
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  return { save, run, h: c.hs, c, exp, e };
}

function bind(c, e) {
  c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  assert.ok(c.bound);
  c.hs.mp = 0;
  assert.ok(c.climax.tryStart({ bound: true, mp: 0 }));
}

{
  const save = createDefaultSave();
  resetRun(save);
  const h = save.currentRun.hero;
  assert.equal(h.level, 9999);
  assert.equal(h.hp, undefined);
  assert.equal(h.maxHp, undefined);
  h.level = 3123;
  noteHeroReturnLevel(save, B);
  resetRun(save);
  assert.equal(freshDreamHero(save, { enter: true }).level, 3123);
  delete save.persistent.heroReturnLevel;
  assert.equal(freshDreamHero(save, { enter: true }).level, 9999);
}

// 拘束役固有の追加吸収を切り分け、共通の消費と回復を 6 回繰り返す。
for (const shackle of [false, true]) {
  const { c, run, h } = setup();
  const def = c.heroDefense();
  if (shackle) run.relics.push({ id: 'sweetShackle' });
  assert.equal(c.heroDefense(), def + (shackle ? 80 : 0));
  c.p.baseUpgrades = { maxMana: 3 };
  c.eco.applyBaseStats();
  c.eco.applyBaseStats();
  assert.equal(h.maxMana, B.mana.max + 15);
  for (let i = 1; i <= 6; i++) {
    h.mp = 0;
    const mana = h.mana;
    assert.ok(c.climax.tryStart({ bound: true, mp: 0 }));
    assert.equal(h.mana, Math.max(0, mana - Math.round(h.maxMana * 0.2)));
    c.climax.update(100);
    assert.equal(run.climaxCount, i);
    assert.equal(h.mp, Math.round(h.maxMp * (shackle ? 0.8 : 1)));
    assert.ok(!c.defeated);
  }
  assert.equal(h.mana, 0);
}

{
  const { c, h, e, exp, save } = setup();
  const events = [];
  c.on('climaxEnd', () => events.push('end'));
  c.on('boundEnd', () => events.push('release'));
  let recap;
  c.on('defeatRecap', (r) => { recap = r; events.push('result'); });
  exp.on('runReset', () => events.push('reset'));
  bind(c, e);
  h.level = 1;
  h.exp = 2;
  c.loseMatchedExp(1, e);
  assert.ok(!c.defeated && h.exp === 1, 'Lv1 でも経験値があれば続く');
  c.loseMatchedExp(1, e);
  assert.ok(c.climax.isClimax() && c.bound && !c.defeated, '最後の拍の前には離れない');
  assert.deepEqual(events, []);
  c.climax.update(100);
  assert.ok(c.defeated?.exhausted && !c.bound && !c.climax.isAfterglow());
  assert.deepEqual(events, ['end', 'release']);
  assert.equal(c.defeated.skillId, 'kissHug');
  assert.equal(c.defeated.binders[0].unit, e);
  // ゲームと同じく、予約した演出はそのフレームの戦闘処理が済んでから流す。
  let time = 0;
  const queue = [];
  c.later = (sec, fn) => queue.push({ at: time + sec, fn });
  exp.handleDefeat();
  let shown = false;
  for (let i = 0; i < 500 && exp.defeatSeq; i++) {
    time += 0.1;
    queue.sort((a, b) => a.at - b.at);
    while (queue[0]?.at <= time) queue.shift().fn();
    if (!exp.defeatSeq) break;
    if (c.bound?.defeatShow) shown = true;
    c.boundUpdate(0.1);
    c.climax.update(0.1);
  }
  assert.ok(shown);
  assert.deepEqual(events.slice(-2), ['result', 'reset']);
  assert.ok(!exp.defeatSeq && !c.defeated);
  assert.equal(recap.raceId, e.speciesId);
  assert.equal(recap.level, 1);
  assert.equal(save.persistent.stats.defeatCount, 1);
  assert.equal(save.persistent.codex.entries[e.speciesId].defeatsBySkill.kissHug, 1);
  assert.equal(save.persistent.heroReturnLevel, 1);
}

{
  const { c, e, h } = setup();
  Object.assign(h, { level: 1, exp: 5 });
  c.solo = { units: [e], skillId: 'kissHug', attr: 'mouth' };
  let ended = false;
  c.on('soloSceneEnd', () => { ended = true; });
  c.loseMatchedExp(5, e);
  assert.ok(ended && !c.solo && c.defeated?.exhausted, '通常時はすぐに場面を閉じて敗北');
}

// 相手に渡らないこぼれでも敗北する。他の敵が残っていても、その敵に負けたことにはしない。
for (const alone of [true, false]) {
  const { c, exp, h, save, e } = setup();
  if (alone) exp.units = [exp.hero];
  Object.assign(h, { level: 1, exp: 1 });
  const before = save.persistent.codex.entries[e.speciesId]?.defeats;
  let recap;
  c.on('defeatRecap', (r) => { recap = r; });
  c.drainHeroExp(0, { exact: 1, quiet: true });
  c.resolveExhaustion();
  assert.ok(c.defeated?.exhausted && !c.defeated.raceId);
  exp.handleDefeat();
  assert.ok(!exp.defeatSeq && !c.defeated);
  assert.equal(recap.raceId, null);
  assert.equal(recap.level, 1);
  assert.equal(save.persistent.stats.defeatCount, 1);
  assert.equal(save.persistent.codex.entries[e.speciesId]?.defeats, before);
  assert.ok(!('null' in save.persistent.codex.entries));
}

for (const capped of [true, false]) {
  const { c, e, h } = setup();
  if (!capped) h.level -= 100;
  const logs = [];
  c.on('log', (k) => logs.push(k));
  c.killEnemy(e, 0);
  assert.equal(h.level === 9999 && h.exp === 0, capped);
  assert.ok(logs.includes(capped ? 'enemyDownMax' : 'enemyDown'));
  if (!capped) assert.ok(h.exp > 0 || h.level > 9899);
}

// 器を奪われると上限が下がる。取り戻しても使った魔力までは戻らない。
{
  const { c, h, e } = setup();
  c.p.baseUpgrades = { maxMana: 3 };
  c.p.rareSkills = {};
  c.eco.applyBaseStats();
  assert.equal(h.maxMana, B.mana.max + 15);
  const prev = c.closeHeroNode('cruelM0');
  assert.equal(h.maxMana, B.mana.max);
  assert.equal(h.mana, h.maxMana);
  h.mana = 51;
  c.restoreSpilledNode(prev);
  assert.equal(h.maxMana, B.mana.max + 15);
  assert.equal(h.mana, 51);
  c.save.currentRun.runSkills = {};
  assert.equal(c.eco.drainBaseUpgrade(e).id, 'cruelM0');
  assert.equal(h.maxMana, B.mana.max);
  assert.equal(h.mana, 51);
}

{
  const old = createDefaultSave();
  old.version = 18;
  Object.assign(old.persistent.debugSettings, { trainUnlimited: true, maxHpBonus: 20, startLevel: 4 });
  Object.assign(old.persistent, { heroPowerDrained: 3, heroReturnLevel: 200, heroTrain: { maxMp: 3 }, baseUpgrades: { heroPower: 5, maxHp: 6 } });
  old.currentRun.seed = 123;
  old.currentRun.entryHero = { level: 300, maxHp: 120, exp: 0 };
  Object.assign(old.currentRun.hero, { hp: 40, hpLevel: 300, maxHp: 120, upHp: 60, level: 182, exp: 8, mana: 37, maxMp: 950, upMp: 150 });
  const save = importSaveText(JSON.stringify(old));
  writeKeepText(JSON.stringify({ ...old, floor: 3 }));
  const kept = readKeep(save).data;
  assert.equal(save.currentRun.hero.level, 9999);
  assert.equal(save.currentRun.hero.exp, 0);
  assert.ok(!save.persistent.heroReturnLevel);
  assert.equal(kept.currentRun.hero.level, 182);
  assert.equal(kept.currentRun.hero.exp, 8);
  assert.equal(kept.currentRun.hero.maxMana, B.mana.max + kept.currentRun.hero.upMana);
  assert.equal(kept.currentRun.hero.mana, 37);
  assert.equal(kept.currentRun.hero.maxMp, 800 + kept.currentRun.hero.upMp);
  for (const data of [save, kept]) {
    assert.deepEqual(data.persistent.baseUpgrades, createDefaultSave().persistent.baseUpgrades);
    for (const key of ['trainUnlimited', 'maxHpBonus', 'startLevel']) assert.ok(!(key in data.persistent.debugSettings));
    assert.ok(!data.persistent.heroTrain && !data.persistent.heroPowerDrained);
    for (const k of ['hp', 'maxHp', 'hpLevel', 'upHp']) {
      assert.ok(!(k in data.currentRun.hero) && !(k in data.currentRun.entryHero));
    }
    assert.equal(data.currentRun.allies.priest.hp, 120);
  }
  assert.deepEqual(importSaveText(JSON.stringify(kept)).currentRun.hero, kept.currentRun.hero);
}

{
  const hud = new LevelHud({ B, getSettings: () => ({}) });
  assert.equal(hud.levelRatio({ level: 9999, exp: 0 }), 1);
  assert.equal(hud.levelRatio({ level: 5000, exp: 0 }), 0.5);
  assert.equal(hud.levelRatio({ level: 1, exp: 0 }), 0);
  assert.equal(expText(2000000000), '20億');
  assert.equal(expText(23400), '2.34万');
}
console.log('レベル・魔力・吸い尽くしと帰還・旧セーブ OK');
