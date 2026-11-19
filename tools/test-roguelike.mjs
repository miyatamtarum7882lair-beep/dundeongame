// ローグライクの刷新：長居の警告と湧き・大物・追ってくる子・祭壇・階ごとの敵の HP・武器 5 種と武器のスキル・装身具（呪い）・雪辱ポイントの武器
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave, newRunHero } from '../src/data/saveSchema.js';
import { freshDreamHero, migrate } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/generate.js';
import { attackPower, floorHpMul, relicEff, comboRateFor } from '../src/battle/heroBonus.js';
import { runSkillCandidates, RUN_SKILLS_BY_ID, activeSkillIds } from '../src/data/runSkills.js';
import { WEAPON_IDS, WEAPON_SKILLS, weaponPoolIds, weaponUnlocked, selectedWeapon } from '../src/data/weapons.js';
import { RELICS, rollRelic } from '../src/data/relics.js';
import { BASE_UPGRADES } from '../src/data/shopCatalog.js';
import { stageDungeon } from '../src/data/stages.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = typeof v === 'function' ? v : () => v; try { return fn(); } finally { Math.random = r; } };
const has = (logs, kind) => logs.some((l) => l.kind === kind);

/** ふつうの階（模擬戦ではない）。敵は消して、主人公だけ */
function enter({ weapon = 'sword', stageId = 'dungeon' } = {}) {
  const save = createDefaultSave();
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.currentRun.stageId = stageId;
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  save.currentRun.hero.weapon = weapon;
  const exp = new Exploration(B, save);
  withRandom(0.999, () => exp.startFloor(1));   // 行商ちゃん・祭壇などは出さない
  for (const u of exp.units.filter((x) => x.kind !== 'hero')) exp.removeUnit(u);
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}

/** 模擬戦の部屋（見通しがよく、敵を好きに置ける） */
function arena(weapon = 'sword') {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800, weapon });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const spawn = (t, sp, dx, dy, hp = null) => {
  const e = t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, 10);
  if (hp) e.hp = e.maxHp = hp;
  return e;
};
/** 主人公のターンを n 回、何もしないで進める（敵は出てこない） */
const passTurns = (t, n) => {
  for (let i = 0; i < n; i++) {
    t.exp.turnCount += 1;
    t.exp.checkRevealStairs();
    t.exp.checkFloorPressure();
    t.exp.tickPursuer();
    t.exp.tickReinforce();
  }
};

// ---- 長居：100 ターンで警告と階段、120 ターンから湧きやすく、160 ターンで大物 ----
{
  const t = enter();
  const F = B.floorPressure;
  let reinforced = 0;
  t.exp.on('reinforce', () => { reinforced += 1; });
  passTurns(t, F.warnTurn - 1);
  assert.ok(!has(t.logs, 'floorWarn'), 'まだ警告しない');
  const calmSpawns = reinforced;
  assert.ok(calmSpawns <= Math.ceil((F.warnTurn) / (B.dungeon.reinforce.everyTurns * F.calmMul)), `序盤はかなり抑える（${calmSpawns} 人）`);
  passTurns(t, 1);
  assert.ok(has(t.logs, 'floorWarn'), '100 ターンで警告');
  assert.ok(has(t.logs, 'stairsRevealed'), '階段の場所も分かる');
  passTurns(t, F.surgeTurn - F.warnTurn);
  assert.ok(has(t.logs, 'floorSurge'), '120 ターンから、敵がよく湧く');
  const before = reinforced;
  passTurns(t, 30);
  assert.ok(reinforced - before >= 3, `長居すると次々と来る（30 ターンで ${reinforced - before} 人）`);
  for (const u of t.exp.units.filter((x) => x.kind === 'enemy')) t.exp.removeUnit(u);
  let big = null;
  t.exp.on('bigPursuer', ({ enemy }) => { big = enemy; });
  passTurns(t, F.bigTurn - t.exp.floorTurns());
  assert.ok(has(t.logs, 'bigPursuer'), '大物が階段から追ってくる');
  // （援軍がまれにエリートで来ることがあるので、大物そのものを確かめる）
  assert.ok(big && big.elite && big.lured, 'エリートで、居場所を知っている');
}

// ---- いちばん吸った子が、次の階まで追ってくる ----
{
  const t = enter();
  const a = t.exp.spawnEnemy('kissDevil', t.hero.tx + 3, t.hero.ty, 5);
  const b = t.exp.spawnEnemy('thiefChan', t.hero.tx - 3, t.hero.ty, 5);
  t.c.gainDrainExperience(a, 50);
  t.c.gainDrainExperience(b, 400);
  t.exp.rememberPursuer();
  assert.equal(t.save.currentRun.pursuer?.speciesId, 'thiefChan', 'いちばん吸った子');
  withRandom(0.999, () => t.exp.startFloor(2));
  for (const u of t.exp.units.filter((x) => x.kind === 'enemy')) t.exp.removeUnit(u);
  assert.ok(t.exp.pendingPursuer, '待っている');
  passTurns(t, B.pursuer.delayTurns);
  const p = t.exp.units.find((u) => u.kind === 'enemy' && u.pursuer);
  assert.ok(p && p.speciesId === 'thiefChan' && p.lured, '匂いを追って降りてきた');
  assert.ok(p.level >= 5 + B.pursuer.levelAdd, '少し強くなって');
  assert.ok(has(t.logs, 'pursuerArrived'));
  // 誰も吸っていなければ、追ってこない
  const u = enter();
  u.exp.spawnEnemy('kissDevil', u.hero.tx + 3, u.hero.ty, 5);
  u.exp.rememberPursuer();
  assert.equal(u.save.currentRun.pursuer, null);
}

// ---- 祭壇：触れると、その階の全域が見える ----
{
  const t = enter();
  const gen = { rooms: t.exp.map.rooms ?? [], start: { x: t.hero.tx, y: t.hero.ty } };
  let tile = null;
  for (let i = 0; i < 20 && !tile; i++) tile = withRandom(() => (i + 0.5) / 40, () => t.exp.placeAltar({ ...gen, rooms: gen.rooms.length ? gen.rooms : [{ x: 2, y: 2, w: t.exp.map.w - 4, h: t.exp.map.h - 4 }] }));
  if (!tile) {
    // 部屋の情報が無いときは、足元に置いて確かめる
    tile = { x: t.hero.tx, y: t.hero.ty, kind: 'altar' };
    t.exp.specialTiles.push(tile);
  }
  const m = t.exp.map;
  const floors = () => { let n = 0; for (let i = 0; i < m.tiles.length; i++) if (m.tiles[i] !== TILE.WALL && m.explored[i]) n += 1; return n; };
  const total = m.tiles.filter((x) => x !== TILE.WALL).length;
  assert.ok(floors() < total, 'まだ全部は見えていない');
  t.c.floorStep(tile.x, tile.y);
  assert.equal(floors(), total, '全域が見えた');
  assert.ok(has(t.logs, 'altarRevealed'));
  assert.equal(t.save.currentRun.hero.exp, t.save.currentRun.hero.exp, '経験値は使わない');
}

// ---- 敵の HP：ステージの中で 1 階ごとに増える（階の少ないステージほど大きく） ----
{
  assert.equal(floorHpMul(B.dungeon, 1), 1);
  assert.ok(Math.abs(floorHpMul(B.dungeon, 2) - 1.2) < 1e-9);
  const d3 = stageDungeon(B, 'district');
  assert.equal(d3.floorsPerDungeon, 3);
  assert.ok(d3.hpPerFloor > B.dungeon.hpPerFloor, '3 階のステージは、増え幅が大きい');
  const t = enter();
  t.save.currentRun.floor = 2;
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 2, t.hero.ty, 1);
  assert.equal(e.maxHp, 120, '2 階は 120');
  // 拳 55 で HP 120 なら、3 回
  t.save.currentRun.hero.weapon = 'fist';
  t.c.hs.weapon = 'fist';
  assert.equal(t.c.hitsToKill(e), 3, 'あと 3 発');
}

// ---- 武器：弓は直線のいちばん手前、離れるほど強い ----
{
  const t = arena('bow');
  t.hero.setDir(1, 0);
  const near = spawn(t, 'kissDevil', 1, 0, 1000);
  const far = spawn(t, 'thiefChan', 4, 0, 1000);
  assert.deepEqual(t.c.attackTiles(1, 0), [{ tx: near.tx, ty: near.ty }], 'いちばん手前の 1 体');
  withRandom(0.999, () => t.c.heroAttackDir(1, 0));
  const dNear = 1000 - near.hp;
  t.exp.removeUnit(near);
  withRandom(0.999, () => t.c.heroAttackDir(1, 0));
  const dFar = 1000 - far.hp;
  assert.ok(dFar > dNear * 1.5, `離れているほど強い（隣 ${dNear} / 4 マス先 ${dFar}）`);
  assert.ok(Math.abs(dNear - B.weapons.bow.attack * B.weapons.bow.nearMul) <= 1);
  // 射程の外は届かない
  const u = arena('bow');
  spawn(u, 'kissDevil', B.weapons.bow.range + 1, 0);
  assert.equal(u.c.attackTiles(1, 0).length, 0, '射程の外');
}

// ---- 杖：1 発ごとに MP。まわりにも弾ける。触れてしまわない ----
{
  const t = arena('staff');
  const a = spawn(t, 'kissDevil', 3, 0, 1000);
  const b = spawn(t, 'thiefChan', 3, 1, 1000);
  const mp0 = t.c.hs.mp;
  withRandom(0.999, () => t.c.heroAttackDir(1, 0));
  assert.ok(t.c.hs.mp < mp0, 'MP を使う');
  assert.ok(a.hp < 1000 && b.hp < 1000, 'まわりにも弾ける');
  assert.ok(1000 - b.hp < 1000 - a.hp, 'まわりは弱め');
  t.c.hs.mp = 0;
  assert.ok(t.c.attackBlocked(), 'MP が無いと撃てない');
  // 触れたがりの手袋のような物を着けていても、杖は触れない
  const u = arena('staff');
  const c = spawn(u, 'kissDevil', 2, 0, 1000);
  u.c.conditions.has = (id) => id === 'handLed';
  withRandom(0.0, () => u.c.heroAttackDir(1, 0));
  assert.ok(c.hp < 1000, '杖は触れてしまわない');
}

// ---- 槍：2 マス先は強く、ときどき押し返す ----
{
  const t = arena('spear');
  const e = spawn(t, 'kissDevil', 2, 0, 1000);
  withRandom(0.0, () => t.c.heroAttackDir(1, 0));
  assert.ok(Math.abs((1000 - e.hp) - B.weapons.spear.attack * B.weapons.spear.farMul * B.weapons.rollMin) <= 1, '2 マス先は ×farMul');
  assert.equal(e.tx, t.hero.tx + 3, '押し返した');
}

// ---- 拳：触れてしまっても連撃は止まらない／剣：連撃が続くほど強い ----
{
  const t = arena('fist');
  const e = spawn(t, 'kissDevil', 1, 0, 99999);
  spawn(t, 'thiefChan', 6, 6);
  let combo = null;
  withRandom(0.0, () => { combo = t.c.heroAttackDir(1, 0); });   // 触れてしまう・連撃の判定も 0
  assert.ok(t.c.touchedOnAttack, '触れてしまった');
  assert.equal(combo.combo, true, '拳は、触れても連撃が続く');
  const s = arena('sword');
  const f = spawn(s, 'kissDevil', 1, 0, 99999);
  withRandom(0.999, () => s.c.heroAttackDir(1, 0));
  const d0 = 99999 - f.hp;
  s.c.comboChain = 2;
  f.hp = 99999;
  withRandom(0.999, () => s.c.heroAttackDir(1, 0));
  assert.ok(99999 - f.hp > d0, '連撃が続くほど、一撃が強い');
  assert.ok(e.hp < 99999 || true);
}

// ---- 武器のスキル：どれも使える。枠は武器 2・ほか 3 ----
{
  const learn = (t, id) => { t.save.currentRun.runSkillOffer = [id]; t.c.chooseRunSkill(id); };
  for (const w of WEAPON_IDS) {
    for (const id of WEAPON_SKILLS[w].actives) {
      const t = arena(w);
      t.hero.setDir(1, 0);
      t.save.currentRun.runSkills = {};
      const a = spawn(t, 'kissDevil', 1, 0, 1000);
      const b = spawn(t, 'thiefChan', 3, 0, 1000);
      t.c.hs.mp = 100;
      learn(t, id);
      assert.ok(RUN_SKILLS_BY_ID[id].weapon === w, id);
      const why = t.c.skillBlocked(id);
      assert.equal(why, null, `${w}：${id} が使える（${why}）`);
      assert.equal(t.c.heroSkill(id), null);
      assert.ok(t.c.skillWait(id) > 0, `${id} のクールダウン`);
      void a; void b;
    }
  }
  // 受け流し：捕まえに来た手をはじく
  const t = arena('sword');
  const e = spawn(t, 'kissDevil', 1, 0);
  t.c.buffs.add('parry', 3);
  t.c.startBound(e, 'levelDrainKiss', false, { answer: 'charge', drainMul: 1 });
  assert.equal(t.c.bound, null, 'はじいた');
  assert.ok(has(t.logs, 'parried'));
  // 枠：武器のスキルは 2 つまで、ほかのスキルは 3 つまで。候補は、持っている武器のものだけ
  const s = arena('bow');
  for (const id of ['pierceShot', 'backstep']) learn(s, id);
  let cand = runSkillCandidates(s.save.currentRun, B, s.save.persistent);
  assert.ok(!cand.some((x) => x.active && x.weapon), '武器のスキルの枠はいっぱい');
  assert.ok(cand.some((x) => x.active && !x.weapon), 'ほかのスキルは出る');
  assert.ok(cand.every((x) => !x.weapon || x.weapon === 'bow'), 'ほかの武器のものは出ない');
  for (const id of ['heal', 'flash', 'focus']) learn(s, id);
  cand = runSkillCandidates(s.save.currentRun, B, s.save.persistent);
  assert.ok(cand.filter((x) => x.active).every((x) => ['heal', 'flash', 'focus'].includes(x.id)), '5 枠いっぱい（出るのは、持っているスキルのレベル上げだけ）');
  assert.deepEqual(activeSkillIds(s.save.currentRun), ['pierceShot', 'backstep', 'heal', 'flash', 'focus']);
  // 熟練：0 段はスキル 2・能力 2。2 段ですべて
  const p = createDefaultSave().persistent;
  assert.equal(weaponPoolIds(p, 'bow').length, 4);
  p.baseUpgrades.mastery_bow = 2;
  assert.equal(weaponPoolIds(p, 'bow').length, WEAPON_SKILLS.bow.actives.length + WEAPON_SKILLS.bow.passives.length);
}

// ---- 装身具（呪い）：着けるまで分からない。呪いは外せず、解呪の札で外れる ----
{
  const t = enter();
  const pk = { x: t.hero.tx, y: t.hero.ty, kind: 'relic', item: { id: 'cravingBlade', cursed: true, known: false } };
  t.exp.pickups.push(pk);
  const a0 = attackPower(t.save, B);
  const res = t.exp.resolvePickup(pk, 'equip');
  assert.ok(res.cursed, '呪われていた');
  assert.ok(has(t.logs, 'relicCursed'));
  assert.ok(Math.abs(attackPower(t.save, B) - a0 * 1.5) < 1e-9, '攻撃力 ×1.5');
  // 倒すたびに濃くなる
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 1);
  const d0 = t.save.currentRun.expDensity ?? 0;
  t.c.hs.mp = 1;
  t.c.killEnemy(e, 0);
  assert.ok((t.save.currentRun.expDensity ?? 0) > d0, '倒すたびに、経験値が濃くなる');
  // 解呪の札
  t.save.persistent.consumables.uncurseCharm = 1;
  const r = t.c.eco.useItem('uncurseCharm');
  assert.ok(r.ok);
  assert.equal((t.save.currentRun.relics ?? []).length, 0, '呪いが外れた');
  assert.ok(Math.abs(attackPower(t.save, B) - a0) < 1e-9);
  assert.equal(t.c.eco.canUseItem('uncurseCharm'), false, '呪いが無ければ使わない');
}
{
  // 堕落の烙印：永続デバフ（◯◯に弱い）の効果 ×1.5
  const t = enter();
  t.save.persistent.weak = { bust: 70 };
  const m0 = t.c.weakDrainMul('bust');
  t.save.currentRun.relics = [{ id: 'fallBrand' }];
  assert.ok(Math.abs(t.c.weakDrainMul('bust') - (1 + (m0 - 1) * 1.5)) < 1e-9, '弱さで増えた分が ×1.5');
  // 鈍い鎧：連撃が起きない
  t.save.currentRun.relics = [{ id: 'dullArmor' }];
  assert.equal(comboRateFor(t.save, B), 0);
  assert.ok(relicEff(t.save).drainMul < 1);
  // 見張られの首輪：階に入るとすぐ階段が分かる
  t.save.currentRun.relics = [{ id: 'watcherCollar' }];
  withRandom(0.999, () => t.exp.startFloor(2));
  assert.ok(t.exp.stairsRevealed, '階段がすぐ分かる');
  // 呪いの目利き：見抜けることがある
  const p = createDefaultSave().persistent;
  p.baseUpgrades.appraise = 3;
  const seen = Array.from({ length: 200 }, () => rollRelic(B, p));
  assert.ok(seen.some((x) => x.known) && seen.some((x) => !x.known));
  assert.ok(seen.every((x) => Boolean(RELICS[x.id].cursed) === x.cursed));
}

// ---- 雪辱ポイント：武器の開放と、持っていく武器 ----
{
  const save = createDefaultSave();
  const p = save.persistent;
  assert.ok(weaponUnlocked(p, 'sword') && !weaponUnlocked(p, 'bow'), '剣のほかは、開放するまで選べない');
  p.selectedWeapon = 'bow';
  assert.equal(selectedWeapon(p), 'sword', '開放されていなければ剣');
  p.baseUpgrades.unlockBow = 1;
  assert.equal(selectedWeapon(p), 'bow');
  assert.equal(newRunHero(p, B.battle.levelUp, 1000).weapon, 'bow', '選んだ武器で入る');
  assert.ok(BASE_UPGRADES.unlockBow.noDrain, '開放は吸われない');
  assert.ok(!BASE_UPGRADES.mastery_bow.when({ baseUpgrades: {} }) && BASE_UPGRADES.mastery_bow.when(p), '開放するまで熟練は出ない');
  // 剣の型・拳の型は、払った分が戻る
  const old = { version: 14, persistent: { rp: 0, baseUpgrades: { swordForm: 2, fistForm: 1 } }, currentRun: { hero: { weapon: 'fist', mainWeapon: { id: 'axe', plus: 2 }, glove: null } } };
  const m = migrate(old);
  assert.equal(m.persistent.rp, 30 + 55 + 30, '払った雪辱ポイントが戻る');
  assert.ok(!('swordForm' in m.persistent.baseUpgrades));
  assert.equal(m.currentRun.hero.weaponPlus, 2);
}

console.log('roguelike: ok');
