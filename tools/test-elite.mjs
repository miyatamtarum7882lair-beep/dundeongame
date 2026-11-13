// エリート個体：ときどき現れる、オーラをまとった子。みなタフ（受けるダメージ半分）で、厄介な能力を 1 つ持つ。
// 敵の最大 HP はみな同じ。敵の HP が戻るのは、主人公が絶頂したとき（絶頂させた子が最大 HP の半分）だけ。
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { damageTakenMul, isElite } from '../src/battle/combatElite.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { enemyLevelUp } from '../src/battle/enemyStats.js';
import { expNeeded } from '../src/battle/damage.js';
import { TILE } from '../src/dungeon/generate.js';
import { ADVENTURERS_BY_ID } from '../src/data/adventurers.js';

const E = B.elite;
function setup({ arena = true } = {}) {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = arena ? { enemies: [] } : null;
  exp.startFloor(1);
  if (arena) exp.map.isVisible = () => true;
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const hit = (t, e) => { const hp = e.hp; withRandom(0.5, () => t.c.heroAttack(e)); return hp - e.hp; };

// 種族の格は無い。最大 HP は階で決まり、レベルでは増えない（主人公は、レベルで増える）
{
  const t = setup();
  const a = t.exp.spawnEnemy('kitten', 7, 7, 10);
  const b = t.exp.spawnEnemy('demonicChinaGirl', 5, 7, 1);
  assert.equal(a.maxHp, b.maxHp, '種族・レベルで変わらない');
  assert.equal(a.maxHp, B.enemy.hpBase, '1 階は 100');
  a.hp = 50;
  enemyLevelUp(a, 3, B);
  assert.equal(a.maxHp, b.maxHp, '敵：レベルが上がっても、最大 HP は変わらない');
  assert.ok(a.hp > 50, '少し回復する');
  assert.ok(B.battle.levelUp.hp > 0, '主人公も、レベルで最大 HP が上がる');
  const hs = t.c.hs;
  const hp0 = hs.maxHp;
  hs.exp = expNeeded(hs.level, B);
  hs.hpLevel = hs.level;
  const lv0 = hs.level;
  while (hs.exp >= expNeeded(hs.level, B)) { hs.exp -= expNeeded(hs.level, B); hs.level += 1; if (hs.level > hs.hpLevel) { hs.maxHp += B.battle.levelUp.hp; hs.hpLevel = hs.level; } }
  assert.ok(hs.level > lv0 && hs.maxHp > hp0);
  assert.ok(!isElite(a) && !isElite(b), 'ふつうに出た子は、エリートではない');
}

// みなタフ：主人公から受けるダメージが半分
{
  const t = setup();
  const e = t.exp.spawnEnemy('kitten', 7, 7, 10);
  e.maxHp = e.hp = 100000;
  t.c.hs.weapon = 'sword';
  const plain = hit(t, e);
  t.c.makeElite(e, 'swift');
  const tough = hit(t, e);
  assert.ok(tough > 0 && tough <= Math.ceil(plain * E.toughMul) + 1, `タフ ${plain} → ${tough}`);
  assert.equal(damageTakenMul(t.c, e), E.toughMul);
}

// 守護：まわりの子が受けるダメージが減る（自分には効かない）
{
  const t = setup();
  const g = t.c.makeElite(t.exp.spawnEnemy('kitten', 8, 7, 10), 'guardian');
  const near = t.exp.spawnEnemy('littleDevilLady', 7, 7, 10);
  const far = t.exp.spawnEnemy('mikuGirl', 15, 11, 10);
  assert.equal(damageTakenMul(t.c, near), E.traits.guardian.damageMul, '守られている');
  assert.equal(damageTakenMul(t.c, far), 1, '離れていると守られない');
  assert.equal(damageTakenMul(t.c, g), E.toughMul, '自分は守護の対象外');
}

// 魅惑の香：近くにいるだけで MP が漏れ、蓄積デバフが溜まる
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kitten', t.hero.tx + 2, t.hero.ty, 10), 'allure');
  const mp0 = t.c.hs.mp;
  t.c.eliteTurn(e);
  assert.ok(t.c.hs.mp < mp0, `MP が漏れた ${mp0} → ${t.c.hs.mp}`);
  assert.ok(t.logs.some((l) => l.kind === 'eliteSeen'), '見つけたときに知らせる');
  // 離れていれば効かない
  e.tx = t.hero.tx + E.traits.allure.range + 3;
  const mp1 = t.c.hs.mp;
  t.c.eliteTurn(e);
  assert.equal(t.c.hs.mp, mp1);
}

// 俊足：離れていると 2 歩
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kitten', t.hero.tx + 6, t.hero.ty, 10), 'swift');
  const d0 = chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty);
  assert.ok(t.exp.hunterExtraStep(e), '2 歩目');
  assert.ok(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) < d0);
  const plain = t.exp.spawnEnemy('pinkFox', t.hero.tx + 6, t.hero.ty + 3, 10);
  assert.ok(!t.exp.hunterExtraStep(plain), 'ふつうの子は 2 歩動かない');
}

// 呼び声：主人公を見つけると、仲間を呼ぶ（1 回だけ）
{
  const t = setup({ arena: false });
  for (const u of t.exp.units.filter((u) => u.kind === 'enemy' || u.kind === 'adventurer')) t.exp.removeUnit(u);
  const hero = t.hero;
  const e = t.c.makeElite(t.exp.spawnEnemy('kitten', hero.tx, hero.ty, 10), 'caller');
  e.tx = hero.tx; e.ty = hero.ty;   // 位置だけ借りる（見えている・近い）
  const realVisible = t.exp.map.isVisible.bind(t.exp.map);
  t.exp.map.isVisible = (x, y) => (x === e.tx && y === e.ty) || realVisible(x, y);
  const n0 = t.exp.units.filter((u) => u.kind === 'enemy').length;
  t.c.eliteTurn(e);
  const n1 = t.exp.units.filter((u) => u.kind === 'enemy').length;
  assert.ok(n1 > n0, `仲間が来た ${n0} → ${n1}`);
  assert.ok(t.exp.units.filter((u) => u.kind === 'enemy' && u !== e).every((u) => u.lured), '来た子は居場所を知っている');
  t.c.eliteTurn(e);
  assert.equal(t.exp.units.filter((u) => u.kind === 'enemy').length, n1, '呼ぶのは 1 回だけ');
}

// 階の始まり：ときどきエリート（上限まで）。援軍も、まれに
{
  const t = setup();
  const list = [0, 1, 2, 3].map((i) => t.exp.spawnEnemy('kitten', 8 + i, 9, 10));
  assert.equal(withRandom(0, () => t.c.rollFloorElites(list)), E.maxPerFloor, '確率が通れば、上限まで');
  assert.equal(withRandom(0.99, () => t.c.rollFloorElites([t.exp.spawnEnemy('pinkFox', 4, 3, 10)])), 0, '通らなければ出ない');
  assert.ok(!withRandom(0, () => t.c.rollReinforceElite(t.exp.spawnEnemy('mikuGirl', 4, 4, 10))), '上限を超えない');
  for (const e of list) e.elite = null;
  assert.ok(withRandom(0, () => t.c.rollReinforceElite(t.exp.spawnEnemy('mikuGirl', 4, 5, 10))), '援軍がエリート');
  // 実際の階：何階も作れば、エリートが現れる階がある
  let floors = 0;
  for (let i = 0; i < 30; i++) {
    const s = setup({ arena: false });
    if (s.exp.units.some((u) => u.kind === 'enemy' && u.elite)) floors += 1;
  }
  assert.ok(floors > 0 && floors < 30, `エリートの出た階 ${floors}/30`);
}

// 敵の HP は、主人公が絶頂したときだけ戻る：絶頂させた子が最大 HP の半分
{
  const t = setup();
  const e = t.exp.spawnEnemy('kitten', 7, 7, 10);
  const other = t.exp.spawnEnemy('pinkFox', 9, 9, 10);
  e.hp = 10;
  other.hp = 10;
  t.c.bound = { binders: [{ unit: e, skillId: null, attr: 'mouth' }] };
  t.c.enemyClimaxHeal();
  t.c.bound = null;
  assert.equal(e.hp, 10 + Math.round(e.maxHp * B.enemy.climaxHealRate), '絶頂させた子は半分戻る');
  assert.equal(other.hp, 10, 'ほかの子は戻らない');
  e.hp = e.maxHp - 3;
  t.c.bound = { binders: [{ unit: e, skillId: null, attr: 'mouth' }] };
  t.c.enemyClimaxHeal();
  t.c.bound = null;
  assert.equal(e.hp, e.maxHp, '最大 HP を超えない');
}

// 能力は 10 種類
assert.equal(Object.keys(E.traits).length, 10);

// 吸精：吸う力が強い
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kitten', 7, 7, 10), 'leech');
  assert.equal(e.bondPower, E.traits.leech.mul);
}

// 幻惑の身のこなし：通常攻撃をかわす
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kitten', t.hero.tx + 1, t.hero.ty, 10), 'elusive');
  const hp = e.hp;
  withRandom(0, () => t.c.heroAttack(e));
  assert.equal(e.hp, hp, 'かわした');
}

// 再生：数ターンごとに少し回復
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kitten', 15, 11, 10), 'regen');
  e.hp = 10;
  for (let i = 1; i < E.traits.regen.everyTurns; i++) t.c.eliteTurn(e);
  assert.equal(e.hp, 10, 'まだ');
  t.c.eliteTurn(e);
  assert.equal(e.hp, 10 + Math.round(e.maxHp * E.traits.regen.rate));
}

// 甘い棘：殴ると MP を吸い返される
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kitten', t.hero.tx + 1, t.hero.ty, 10), 'thorns');
  e.maxHp = e.hp = 100000;
  const mp = t.c.hs.mp;
  withRandom(0.5, () => t.c.heroAttack(e));
  assert.ok(t.c.hs.mp < mp, '吸い返された');
}

// 魅了の眼：目が合うと、ときどき魅了される（間をおいて）
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kitten', t.hero.tx + 2, t.hero.ty, 10), 'gaze');
  withRandom(0, () => t.c.eliteTurn(e));
  assert.ok(t.c.conditions.has('charmed'), '魅了された');
  assert.equal(e.elite.gazeCd, E.traits.gaze.cooldown);
}

// 置き土産：倒すと MP が漏れ、経験値が濃くなる。エリートは経験値・お金が多い
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kitten', t.hero.tx + 1, t.hero.ty, 10), 'lastWish');
  const mp = t.c.hs.mp;
  const d0 = t.c.expDensity();
  t.c.killEnemy(e, 0);
  assert.ok(t.c.hs.mp < mp && t.c.expDensity() > d0, '置き土産');
  assert.ok(t.logs.some((l) => l.kind === 'eliteLastWish'));
}

// 経験値の濃さ：×20 を超えた分は、時間とともに減衰する（×20 までは減らない）
{
  const t = setup();
  const D = B.expDensity;
  const cap = (D.decayAboveMul - 1) / D.expPer;
  t.save.currentRun.expDensity = cap + 1000;
  t.c.densityDecay(10);
  const after = t.save.currentRun.expDensity;
  assert.ok(after < cap + 1000 && after > cap, `減衰した ${Math.round(after)}`);
  for (let i = 0; i < 300; i++) t.c.densityDecay(1);
  assert.ok(Math.abs(t.save.currentRun.expDensity - cap) < 1, '×20 までは残る');
  t.save.currentRun.expDensity = cap - 100;
  t.c.densityDecay(10);
  assert.equal(t.save.currentRun.expDensity, cap - 100, '×20 以下は減らない');
}

// 100 ターンで、次の階段がミニマップに出る
{
  const t = setup({ arena: false });
  const m = t.exp.map;
  const i = m.tiles.findIndex((x) => x === TILE.STAIRS);
  assert.ok(i >= 0);
  m.explored[i] = 0;
  t.exp.turnCount = t.exp.floorStartTurn + B.explore.revealStairsTurns - 1;
  t.exp.checkRevealStairs();
  assert.ok(!t.exp.stairsRevealed, 'まだ');
  t.exp.turnCount += 1;
  t.exp.checkRevealStairs();
  assert.ok(t.exp.stairsRevealed && m.explored[i], '階段が分かった');
  assert.ok(t.logs.some((l) => l.kind === 'stairsRevealed'));
}

// 冒険者を助けた：女の子に迫られたあと、主人公のそばで落ち着くと、お礼をして帰っていく
{
  for (const [id, check] of [
    ['npcThief', (t, g0) => t.save.currentRun.gold > g0],
    ['npcTank', (t) => t.save.persistent.consumables.charmAmulet > 0],
    ['npcWarrior', (t) => (t.save.currentRun.runSkillOffer ?? []).length > 0],
    ['npcCleric', (t) => t.save.persistent.consumables.purifyingDrop > 0]
  ]) {
    const t = setup();
    for (const u of t.exp.units.filter((u) => u.kind === 'enemy' || u.kind === 'adventurer')) t.exp.removeUnit(u);
    t.save.persistent.consumables.charmAmulet = 0;
    t.save.persistent.consumables.purifyingDrop = 0;
    t.c.hs.mp = 100;
    const a = t.exp.spawnAdventurer(ADVENTURERS_BY_ID[id], t.hero.tx + 1, t.hero.ty);
    a.adv.met = true;
    const g0 = t.save.currentRun.gold;
    t.exp.adventurersAct();
    assert.ok(t.exp.units.includes(a), `${id}：迫られていないうちは、帰らない`);
    a.adv.danger = true;
    for (let i = 0; i < B.adventurer.rescue.safeTurns && t.exp.units.includes(a); i++) {
      a.tx = t.hero.tx + 1; a.ty = t.hero.ty;
      t.exp.adventurersAct();
    }
    assert.ok(!t.exp.units.includes(a), `${id}：帰っていった`);
    assert.ok(check(t, g0), `${id}：お礼`);
    assert.ok(t.logs.some((l) => l.kind === 'advRescued'));
  }
}

console.log('elite: ok');
