// 2026-11-27：作り直しのあとの直し（古いセーブ・選択画面の候補・次のレベルの見せ方）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { fitReworkedRun } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { skillLevelDiff, RUN_SKILLS_BY_ID } from '../src/data/runSkills.js';

// ---- 古いセーブ：消したアイテム・スキル、常に効く技能・持ち物の装飾品、武器技 ----
{
  const save = createDefaultSave();
  save.persistent.consumables = { manaVial: 2, charmAmulet: 3, soothingIncense: 1 };
  save.persistent.rareEquip = 'rareBlade';
  const run = save.currentRun;
  run.entryHero = { level: 1, exp: 0 };
  run.hero.weapon = 'spear';
  run.runSkills = { magic: 1, focus: 2, attackCap: 2, levelRestore: 1 };
  run.skillSlots = ['magic', 'focus'];
  run.relics = [{ id: 'luckyBell' }];
  run.relicBag = [{ id: 'warmRing', known: true }];
  fitReworkedRun(save);
  assert.deepEqual(Object.keys(save.persistent.consumables), ['manaVial'], '消したアイテムは消える');
  assert.ok(!run.runSkills.magic && !run.runSkills.focus && !run.runSkills.levelRestore, '消したスキルは消える');
  assert.deepEqual(run.skillSlots, []);
  assert.equal(run.relics.filter((r) => r.id === 'attackCap').length, 2, '常に効く技能は、レリックの一覧にも');
  assert.ok(run.relics.some((r) => r.id === 'warmRing') && run.relicBag.length === 0, '持ち物の装飾品は、レリックに');
  assert.equal(run.runSkills.thrust, 3, '冒険の途中なら、武器技を持たせる');
  assert.equal(run.runSkills.sweep, 3);
  assert.equal(save.persistent.rareEquip, 'rareBlade', '冒険の途中なら、レアスキルはそのまま');
  fitReworkedRun(save);
  assert.equal(run.relics.filter((r) => r.id === 'attackCap').length, 2, '何度呼んでも同じ');
  // 冒険の外：レアスキルは持っていない
  const base = createDefaultSave();
  base.persistent.rareEquip = 'rareBlade';
  fitReworkedRun(base);
  assert.equal(base.persistent.rareEquip, null);
  assert.ok(!base.currentRun.runSkills?.lunge, '冒険の外では、武器技を足さない');
}

// ---- シーフ：盗品のクエストは削除（盗まれた物は、それきり。買い戻しは無い） ----
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  const c = exp.combat;
  assert.ok(!c.fenceHold && !c.fenceAct && !c.eco.snatchAndUse && !c.eco.buyBack, '闇取引・ポーチ漁り・買い戻しは無い');
  save.persistent.consumables = { manaVial: 3 };
  const e = exp.spawnEnemy('thiefChan', exp.hero.tx + 1, exp.hero.ty, 10);
  const r = Math.random;
  Math.random = () => 0;
  try { c.eco.steal(e, 'thiefPick'); } finally { Math.random = r; }
  assert.ok(save.persistent.consumables.manaVial <= 3);
  assert.equal(save.persistent.stolenItems, undefined, '盗まれた物の記録は残らない');
}

// ---- 次のレベルで変わるもの ----
{
  const d = skillLevelDiff(B, 'whirl', 2, 3);
  assert.ok(d.some((x) => x.label === '押し返す' && x.unlock && x.after === '1マス'), '旋風斬り Lv3：押し返すが付く');
  assert.ok(d.some((x) => x.label === '威力'));
  const h = skillLevelDiff(B, 'heal', 1, 2);
  assert.ok(h.some((x) => x.label === '回復') && h.some((x) => x.label === '消費魔力'));
}

// ---- 候補：汎用スキルを必ず 1 つ ----
{
  for (let k = 0; k < 30; k++) {
    const save = createDefaultSave();
    const exp = new Exploration(B, save);
    exp.startFloor(1);
    exp.combat.grantWeaponTechs();
    const picks = exp.combat.offerRunSkill();
    assert.ok(picks.some((id) => !RUN_SKILLS_BY_ID[id].weapon), '汎用スキルが 1 つは入る');
    assert.ok(picks.some((id) => RUN_SKILLS_BY_ID[id].weapon), '武器技のレベル上げも入る');
  }
}
// ---- 武器技は、使うほどレベルが上がる ----
{
  const save = createDefaultSave();
  save.persistent.baseUpgrades = {};
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  const c = exp.combat;
  c.grantWeaponTechs();
  const need = B.runSkills.levels.useNeed;
  assert.equal(c.techUsesLeft('lunge'), need[0]);
  for (let i = 0; i < need[0] - 1; i++) c.techUsed('lunge');
  assert.equal(save.currentRun.runSkills.lunge, 1);
  assert.equal(c.techUsesLeft('lunge'), 1, 'あと 1 回');
  c.techUsed('lunge');
  assert.equal(save.currentRun.runSkills.lunge, 2, `${need[0]} 回で Lv2`);
  for (let i = need[0]; i < need[need.length - 1]; i++) c.techUsed('lunge');
  assert.equal(save.currentRun.runSkills.lunge, B.runSkills.levels.weaponMax, '使い続けると Lv5');
  assert.equal(c.techUsesLeft('lunge'), null, 'もう上がらない');
  assert.equal(c.techUsesLeft('heal'), null, '汎用スキルは、使っても上がらない');
  // 技能で上げていても、上限は超えない
  save.currentRun.runSkills.whirl = 5;
  for (let i = 0; i < 50; i++) c.techUsed('whirl');
  assert.equal(save.currentRun.runSkills.whirl, 5);
}
// ---- 溺れる悦び：高いレベルでも、吸われて大金にならない（1 回・1 階の上限） ----
{
  const save = createDefaultSave();
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  const { shiftCorruption } = await import('../src/data/corruption.js');
  shiftCorruption(save.persistent, 5);
  const c = exp.combat;
  const { hasBlessing } = await import('../src/data/fallBlessings.js');
  assert.ok(hasBlessing(save.persistent, 'drownJoy'), '溺れる悦びが効いている');
  {
    save.currentRun.hero.level = 5000;
    save.currentRun.hero.exp = 1e12;
    const g0 = save.currentRun.gold ?? 0;
    for (let i = 0; i < 200; i++) c.drainHeroExp(1e9);
    assert.ok((save.currentRun.gold ?? 0) - g0 <= B.fall.joyMaxPerFloor, '1 階の上限まで');
  }
}
console.log('rework fixes: ok');

// ---- セーブの版：v16 より前のセーブだけ、作り直しに合わせて直す ----
{
  const { migrate } = await import('../src/core/storage.js');
  const { SAVE_VERSION } = await import('../src/data/saveSchema.js');
  assert.equal(SAVE_VERSION, 23);
  const old = createDefaultSave();
  old.version = 15;
  old.persistent.consumables = { manaVial: 1, charmAmulet: 2 };
  const m = migrate(structuredClone(old));
  assert.equal(m.version, SAVE_VERSION);
  assert.equal(m.persistent.consumables.charmAmulet, undefined, 'v15 のセーブは直す');
  const now = createDefaultSave();
  now.persistent.consumables = { manaVial: 1 };
  assert.equal(migrate(structuredClone(now)).version, SAVE_VERSION, '今の版はそのまま');
  // v23（2026-12-31）：エロ仲間のしくみは無くなった。育てた記録と、連れていた子は、だまって外す。ほかの記録は、そのまま
  const lewd = createDefaultSave();
  lewd.version = 22;
  const web = { pts: { a: 9 }, core: 2 };
  lewd.persistent.lewdAllies = { maidAlly: { met: true, join: true, runs: 12, teases: 80, web }, loverAlly: { met: true, join: false, runs: 3, web } };
  lewd.persistent.companions.priest = { ...lewd.persistent.companions.priest, lost: true, kegare: 40 };
  lewd.persistent.girlLooks = { maidAlly: { style: 'b', hairColor: '#ffffff' } };
  lewd.persistent.stats = { ...lewd.persistent.stats, climaxKinds: { allyHand: 3, bind: 5 } };
  Object.assign(lewd.currentRun, { lewdAllies: { maidAlly: { status: 'ACTIVE', t: 4 } }, lewdStacks: { spoil: 3, sense: 1 }, loverVow: true, banterSeen: ['x'], gold: 55 });
  const L = migrate(structuredClone(lewd));
  assert.equal(L.version, SAVE_VERSION);
  assert.ok(!('lewdAllies' in L.persistent) && !['lewdAllies', 'lewdStacks', 'loverVow', 'banterSeen'].some((k) => k in L.currentRun), '連れていた子の記録は、残らない');
  assert.deepEqual([L.persistent.companions.priest.lost, L.persistent.companions.priest.kegare, L.persistent.girlLooks.maidAlly.style, L.persistent.stats.climaxKinds, L.currentRun.gold], [true, 40, 'b', { bind: 5 }, 55], 'ほかの記録（選んだ髪型も）は、そのまま');
}
console.log('save migration: ok');

// ---- 結界：今の子は使っていないが、次のステージの子が使う予定（2026-11-27）。置ける・ぶつかると削れる ----
{
  const save = createDefaultSave();
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  const c = exp.combat;
  const h = exp.hero;
  const spot = exp.freeNear(h.tx + 2, h.ty);
  const e = exp.spawnEnemy('kissDevil', spot.x, spot.y, 10);
  assert.ok(c.placeBarrier(e, { shape: 'cage', r: 1, turns: 3, hp: 2, label: '試しの結界' }), '主人公のまわりに置ける');
  assert.ok(c.barriers().length > 0);
  const b = c.barriers()[0];
  assert.ok(c.barrierAt(b.x, b.y), 'そのマスに結界がある');
  const hp0 = b.hp;
  c.hitBarrier(b.x, b.y);
  assert.ok(b.hp < hp0 || !c.barrierAt(b.x, b.y), 'ぶつかると削れる');
}
console.log('barrier (kept for the next stage): ok');
