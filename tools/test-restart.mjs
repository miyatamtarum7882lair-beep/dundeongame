// File: tools/test-restart.mjs
// 遊びを閉じるのは確定の一度だけ。図鑑・割り振り・冒険の控えの境目も確認する。
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave, SAVE_VERSION } from '../src/data/saveSchema.js';
import { exportSaveText, importSaveText, hasSavedGame, loadSave, saveNow, freshDreamHero } from '../src/core/storage.js';
import { readKeep, keepFloor } from '../src/core/runKeep.js';
import { hasRestartBackup, prepareRestart, restartReport, restoreBeforeRestart, innateCost } from '../src/core/restart.js';
import { recordEncounter } from '../src/battle/learning.js';
import { heroCapacityBonus, attackPower, manaPerTurn } from '../src/battle/heroBonus.js';
import { heroOpenCount } from '../src/battle/heroWeb.js';
import { HERO_IDS } from '../src/data/heroNodes.js';
import { Exploration } from '../src/dungeon/exploration.js';

const mem = new Map();
let fail;
globalThis.localStorage = {
  getItem: (k) => mem.get(k) ?? null, removeItem: (k) => mem.delete(k),
  setItem(k, v) { if (fail === k) throw new Error('容量不足'); mem.set(k, String(v)); }
};
performance.now = () => 1000;
assert.equal(hasSavedGame(), false);
assert.equal(hasRestartBackup(), false);
const key = 'dungeonGame.save.before-restart';
const id = 'peachGal';
const allocation = { maxMp: 1, maxMana: 2, manaRegen: 1, attack: 1, defense: 1 };
assert.equal(innateCost(allocation), 65);
{
  const empty = createDefaultSave();
  assert.equal(restartReport(empty.persistent).points, 0);
  const choice = prepareRestart(empty);
  assert.throws(() => choice.start(allocation), /足りません/);
  assert.throws(() => choice.start({ maxMp: -1 }), /正しく/);
  assert.throws(() => choice.start({ attack: 1.5 }), /正しく/);
  assert.equal(mem.size, 0);
  fail = key;
  assert.throws(() => choice.start(), /容量/);
  assert.equal(hasSavedGame(), false);
  fail = null;
  choice.start();
  assert.equal(empty.persistent.rp, 0, '0 ポイントで再出発');
  assert.ok(hasSavedGame() && hasRestartBackup());
  const first = mem.get(key);
  fail = 'dungeonGame.save';
  const error = console.error;
  try {
    console.error = () => {};
    assert.throws(() => prepareRestart(empty).start(), /保存/);
  } finally { console.error = error; fail = null; }
  assert.equal(mem.get(key), first);
  assert.equal(empty.persistent.plays.length, 1);
}

const save = createDefaultSave(), p = save.persistent;
save.settings.uiScale = 'normal';
Object.assign(p, {
  rp: 50, runCount: 12, clearCount: 3, stageClears: { dungeon: 1, brothel: 2 }, dreamLoops: 2,
  weak: { mouth: 14 }, girlSockets: { [id]: [{ lv: 2 }] }, domainPlans: { [id]: { inner: 10 } },
  heroWebLost: { manaCycle: { by: id } }, baseUpgrades: {}, heroReturnLevel: 100,
  skillTrees: { [id]: { pts: { cruel: 50 } } }, girlLooks: { [id]: { style: 'short' } },
  comboCodex: { combo: 1 }, charmPoints: { [id]: [{ attr: 'hand' }] }
});
p.stats.defeatCount = 9;
p.companions.mage.lost = true;
p.consumables.manaVial = 8;
for (const x of [id, 'kissDevil', id]) recordEncounter(p, x, 1);
p.codex.entries[id].defeatsBySkill = { nekoLick: 1 };
Object.assign(save.currentRun, { gold: 543, entryHero: { level: 510 }, seed: 19, floor: 3 });
save.currentRun.hero.level = 300;

{
  const old = structuredClone(save);
  old.version = 20;
  delete old.persistent.innate;
  delete old.persistent.metThisPlay;
  old.persistent.spillStatPending = [{ kind: 'rp', amt: 30 }, { kind: 'resist', amt: 2 }];
  old.currentRun.spiteLast = { kind: 'rp' };
  const next = importSaveText(JSON.stringify(old));
  assert.equal(next.version, SAVE_VERSION);
  assert.equal(next.persistent.rp, 80);
  assert.equal(next.persistent.spillStatPending.length, 1);
  assert.equal(next.currentRun.spiteLast, null);
  assert.equal(restartReport(next.persistent).met, 2);
  assert.equal(importSaveText(exportSaveText(next)).persistent.rp, 80, '床の分を二度返さない');
  assert.ok(keepFloor(old, {}, 3));
  const kept = readKeep(next).data;
  assert.equal(kept.currentRun.hero.level, 300);
  assert.equal(kept.persistent.rp, 80);
  assert.deepEqual(kept.persistent.innate, next.persistent.innate);
}
assert.ok(keepFloor(save, { turnCount: 7 }, 3));
save.currentRun.gold = 610;
const before = structuredClone(save);
const choice = prepareRestart(save);
assert.equal(choice.report.points, 60 + 90 + 4 + 100, '城のボーナスは何度抜けても 1 回');
assert.deepEqual(save, before, '見積もりで書き換えない');
choice.start(allocation);
assert.throws(() => choice.start(allocation), /すでに/);
const now = save.persistent;
assert.equal(now.rp, 50 + 254 - 65);
assert.deepEqual(now.innate, allocation);
assert.equal(now.plays.length, 1);
assert.match(now.plays[0].date, /^\d{4}-\d{2}-\d{2}$/);
assert.deepEqual([now.plays[0].points, now.plays[0].clears, now.plays[0].defeats], [254, 3, 9]);
assert.equal(save.settings.uiScale, 'normal');
for (const k of ['girlLooks', 'charmPoints', 'comboCodex', 'codex']) assert.deepEqual(now[k], p[k]);
const initial = createDefaultSave().persistent;
for (const k of ['skillTrees', 'stageClears', 'domainPlans', 'girlSockets', 'companions', 'consumables', 'heroWebLost', 'weak', 'stats', 'clearCount', 'runCount', 'dreamLoops', 'heroReturnLevel']) assert.deepEqual(now[k], initial[k], k);
assert.equal(heroOpenCount(now), HERO_IDS.length);
assert.equal(readKeep(save), null);
assert.equal(save.currentRun.gold, 0);
assert.equal(loadSave().persistent.rp, now.rp);
const copy = importSaveText(exportSaveText(save));
assert.deepEqual(copy.persistent.plays, now.plays);
assert.equal(restartReport(copy.persistent).points, 0, '引き継いだ図鑑と過去の戦績は数え直さない');
recordEncounter(copy.persistent, id, 0);
assert.equal(restartReport(copy.persistent).points, 2, '同じ子に次の周で会った');
assert.equal(prepareRestart(copy).report.budget, now.rp + 65 + 2, '前回の初期能力を買い直せる');

{
  const fresh = importSaveText(exportSaveText(save));
  freshDreamHero(fresh);
  const exp = new Exploration(B, fresh), c = exp.combat;
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  c.eco.applyBaseStats();
  const { mp, mana } = heroCapacityBonus(fresh.persistent, B);
  assert.equal(c.hs.upMp, mp);
  assert.equal(c.hs.upMana, mana);
  assert.equal(manaPerTurn(c.p, B), B.mana.perTurn + 1);
  c.drainDefeatWeb(null);
  assert.equal(heroOpenCount(c.p), 0);
  assert.deepEqual(c.p.innate, allocation);
  c.eco.applyBaseStats();
  assert.deepEqual([c.hs.upMp, c.hs.upMana], [10, 20]);
  const ref = structuredClone(fresh);
  ref.persistent.innate = initial.innate;
  assert.equal(attackPower(fresh, B), attackPower(ref, B) + 1);
  assert.equal(c.heroDefenseParts().find((x) => x.id === 'innate').value, 1);
  c.hs.mana = 0;
  c.manaTick();
  assert.equal(c.hs.mana, 1);
  c.bound = { binders: [] };
  c.manaTick();
  assert.equal(c.hs.mana, 1, '拘束中は初期能力でも回復しない');
  assert.equal(c.harvestTake(null, 'rp', null, 50), 0);
  assert.equal(c.p.rp, now.rp);
  assert.deepEqual(c.p.innate, allocation);
}

restoreBeforeRestart();
assert.equal(saveNow(save), false, '再読み込みの際に前の画面から上書きしない');
const restored = loadSave();
assert.equal(restored.currentRun.gold, 610);
assert.deepEqual(restored.persistent.codex, p.codex);
assert.equal(restored.persistent.stats.defeatCount, 9);
assert.equal(restored.persistent.rp, 50);
const keep = readKeep(restored);
assert.deepEqual([keep.floor, keep.clock.turnCount, keep.data.currentRun.gold], [3, 7, 543]);
console.log('test-restart: ok');
process.exit(0);
