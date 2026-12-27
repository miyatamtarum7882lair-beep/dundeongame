// エリート個体：ときどき現れる、オーラをまとった子。みなタフ（受けるダメージ半分）で、厄介な能力を 1 つ持つ。
// 敵の最大 HP はみな同じ。敵の HP が戻るのは、主人公が絶頂したとき（絶頂させた子が最大 HP の半分）だけ。
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { damageTakenMul, toughMulOf, isElite } from '../src/battle/combatElite.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { enemyLevelUp } from '../src/battle/enemyStats.js';
import { expNeeded } from '../src/battle/damage.js';
import { ADVENTURERS_BY_ID } from '../src/data/adventurers.js';
import { TILE } from '../src/dungeon/tiles.js';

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
  const a = t.exp.spawnEnemy('kissDevil', 7, 7, 10);
  const b = t.exp.spawnEnemy('thiefChan', 5, 7, 1);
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
  const e = t.exp.spawnEnemy('kissDevil', 7, 7, 10);
  e.maxHp = e.hp = 100000;
  t.c.hs.weapon = 'sword';
  const plain = hit(t, e);
  const hp0 = e.maxHp;
  t.c.makeElite(e, 'swift');
  assert.equal(e.maxHp, Math.round(hp0 / E.toughMul), 'タフ：HP が増える');
  const tough = hit(t, e);
  assert.ok(tough >= plain * 0.8, `受けるダメージは減らない ${plain} → ${tough}`);
  assert.equal(damageTakenMul(t.c, e), 1);
  assert.equal(toughMulOf(t.c, e), E.toughMul);
}

// 守護：まわりの子が受けるダメージが減る（自分には効かない）
{
  const t = setup();
  const g = t.c.makeElite(t.exp.spawnEnemy('kissDevil', 8, 7, 10), 'guardian');
  const near = t.exp.spawnEnemy('thiefChan', 7, 7, 10);
  const far = t.exp.spawnEnemy('thiefChan', 15, 11, 10);
  assert.equal(toughMulOf(t.c, near), E.traits.guardian.damageMul, '守られている（HP が増える）');
  assert.equal(toughMulOf(t.c, far), 1, '離れていると守られない');
  assert.equal(toughMulOf(t.c, g), E.toughMul, '自分は守護の対象外');
}

// 魅惑の香：近くにいるだけで MP が漏れ、蓄積デバフが溜まる
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', t.hero.tx + 2, t.hero.ty, 10), 'allure');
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
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', t.hero.tx + 6, t.hero.ty, 10), 'swift');
  const d0 = chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty);
  assert.ok(t.exp.hunterExtraStep(e), '2 歩目');
  assert.ok(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) < d0);
  const plain = t.exp.spawnEnemy('thiefChan', t.hero.tx + 6, t.hero.ty + 3, 10);
  assert.ok(!t.exp.hunterExtraStep(plain), 'ふつうの子は 2 歩動かない');
}

// 呼び声：主人公を見つけると、仲間を呼ぶ（1 回だけ）
{
  const t = setup({ arena: false });
  for (const u of t.exp.units.filter((u) => u.kind === 'enemy' || u.kind === 'adventurer')) t.exp.removeUnit(u);
  // 呼ばれた子が湧ける見えないマスが、地図によっては呼び声の距離に無い：距離の幅を広げて、地図に左右されないように
  t.exp.hiddenSpawnCell = () => {
    for (let y = 0; y < t.exp.map.h; y++) for (let x = 0; x < t.exp.map.w; x++) {
      if (t.exp.map.isWalkable(x, y) && !t.exp.unitAt(x, y) && chebyshev(x, y, t.hero.tx, t.hero.ty) >= 3) return { x, y };
    }
    return null;
  };
  const hero = t.hero;
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', hero.tx, hero.ty, 10), 'caller');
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
  const list = [0, 1, 2, 3].map((i) => t.exp.spawnEnemy('kissDevil', 8 + i, 9, 10));
  assert.equal(withRandom(0, () => t.c.rollFloorElites(list)), E.maxPerFloor, '確率が通れば、上限まで');
  assert.equal(withRandom(0.99, () => t.c.rollFloorElites([t.exp.spawnEnemy('thiefChan', 4, 3, 10)])), 0, '通らなければ出ない');
  assert.ok(!withRandom(0, () => t.c.rollReinforceElite(t.exp.spawnEnemy('thiefChan', 4, 4, 10))), '上限を超えない');
  for (const e of list) e.elite = null;
  assert.ok(withRandom(0, () => t.c.rollReinforceElite(t.exp.spawnEnemy('thiefChan', 4, 5, 10))), '援軍がエリート');
  // 2026-12-28：ステージごとの上書き（東洋の町・学園は、どの階にも 4 人）
  for (const id of ['east', 'academy']) {
    const s = setup();
    s.save.currentRun.stageId = id;
    const girls = [0, 1, 2, 3, 4, 5].map((i) => s.exp.spawnEnemy('kissDevil', 8 + i, 9, 10));
    for (const e of girls) e.elite = null;
    assert.equal(s.c.rollFloorElites(girls), B.stages[id].elite.maxPerFloor, `${id}：エリートの数`);
    assert.ok(B.stages[id].elite.maxPerFloor > E.maxPerFloor && B.stages[id].floorWaves.holdStrong === false, `${id}：ほかのステージより多い・はじめからいる`);
  }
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
  const e = t.exp.spawnEnemy('kissDevil', 7, 7, 10);
  const other = t.exp.spawnEnemy('thiefChan', 9, 9, 10);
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

// 能力は 25 種類（メロメロボディを含む）
assert.equal(Object.keys(E.traits).length, 25);

// 影縫い：隣に来ると、背後へ回り込む／目隠しの手：背後から目隠し（視界がまわりだけ）
{
  const t = setup();
  const hero = t.hero;
  hero.setDir(1, 0);
  t.exp.refresh();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', hero.tx + 1, hero.ty, 10), ['shadowStep', 'blindfold']);
  withRandom(0, () => t.c.eliteTurn(e));
  assert.ok(e.tx === hero.tx - 1 && e.ty === hero.ty, `背後へ回り込んだ（${e.tx},${e.ty}）`);
  assert.ok(t.exp.blindLeft > 0, '背後から目隠し');
  assert.equal(t.exp.map.blindR, E.traits.blindfold.radius, '視界がまわりだけ');
  for (let i = 0; i <= E.traits.blindfold.turns; i++) { t.exp.blindLeft -= 1; }
  t.exp.refresh();
  assert.equal(t.exp.map.blindR, null, '目隠しが解ける');
}

// 隠れんぼ：離れていると見えない（マスごと隠れる）。近づくと見える
{
  const t = setup({ arena: false });
  for (const u of t.exp.units.filter((u) => u.kind === 'enemy' || u.kind === 'adventurer')) t.exp.removeUnit(u);
  const hero = t.hero;
  // 地図に左右されないよう、見え方は「すべて見える」にしておく（隠れんぼは、その上でマスを隠す）
  t.exp.map.updateVisibility = function () { this.visible.fill(1); };
  t.exp.refresh();
  let spot = null;
  for (let y = 0; y < t.exp.map.h && !spot; y++) for (let x = 0; x < t.exp.map.w && !spot; x++) {
    const d = chebyshev(x, y, hero.tx, hero.ty);
    if (d >= 4 && d <= 6 && t.exp.map.isWalkable(x, y) && !t.exp.unitAt(x, y)) spot = [x, y];
  }
  assert.ok(spot, '置けるマスがある');
  {
    const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', spot[0], spot[1], 10), 'hide');
    t.exp.refresh();
    assert.ok(e.hiding && !t.exp.map.isVisible(e.tx, e.ty), '離れていると見えない');
    const near = t.exp.freeNear(hero.tx, hero.ty);   // 3 マス以内の空きマス
    e.moveTo(near.x, near.y);
    e.fromX = e.tx; e.fromY = e.ty;
    t.exp.refresh();
    assert.ok(!e.hiding && t.exp.map.isVisible(e.tx, e.ty), '近づくと見える');
  }
}

// 女王蜂：いる間、ほかの子が回復する
{
  const t = setup();
  const q = t.c.makeElite(t.exp.spawnEnemy('kissDevil', 15, 11, 10), 'queenBee');
  const o = t.exp.spawnEnemy('thiefChan', 7, 7, 10);
  o.hp = 10;
  for (let i = 0; i < E.traits.queenBee.everyTurns; i++) t.c.eliteTurn(q);
  assert.equal(o.hp, 10 + Math.round(o.maxHp * E.traits.queenBee.rate), 'ほかの子が回復した');
}

// 魂の残り香：倒すと香りが残り、踏むと MP が漏れて蓄積デバフが溜まる。期限で消える
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10), 'soulScent');
  t.c.killEnemy(e, 0);
  const tiles = t.exp.specialTiles.filter((s) => s.kind === 'soulScent');
  assert.ok(tiles.length >= 3, `香りが残った（${tiles.length} マス）`);
  const mp = t.c.hs.mp;
  t.c.floorStep(tiles[0].x, tiles[0].y);
  assert.ok(t.c.hs.mp < mp, 'MP が漏れた');
  assert.ok(t.logs.some((l) => l.kind === 'soulScentStep'));
  t.exp.turnCount = tiles[1].untilTurn;
  t.exp.enemyPhase = null;
  t.exp.endHeroAction?.(null);
  assert.ok(!t.exp.specialTiles.some((s) => s.kind === 'soulScent'), '期限で消える');
}

// 階段番：降りようとすると、一度だけ引き止められる
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', t.hero.tx + 2, t.hero.ty, 10), 'stairGuard');
  assert.equal(t.c.stairToll(), true, '引き止められた');
  assert.ok(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) <= 1, 'そばへ来た');
  assert.equal(t.c.stairToll(), false, '2 回目は通れる');
}
assert.ok(E.traits.meromero, 'メロメロボディ');

// 硬さは重なっても下限まで（倒せなくならない）
{
  const t = setup();
  const g = t.c.makeElite(t.exp.spawnEnemy('kissDevil', 8, 7, 10), 'guardian');
  const e = t.c.makeElite(t.exp.spawnEnemy('thiefChan', 7, 7, 10), 'swift');
  e.toughMul = 0.2;   // しぶとさ・鉄壁などが重なった
  assert.equal(toughMulOf(t.c, e), E.minDamageMul, `下限 ${E.minDamageMul}（HP は最大でも 1/下限 倍）`);
  void g;
}

// 能力は 1〜3 つ。深い階ほど多い。すでにエリートなら足せる
{
  const t = setup();
  const e = withRandom(0, () => t.c.makeElite(t.exp.spawnEnemy('kissDevil', 7, 7, 10)));
  assert.equal(e.elite.traits.length, 3, '確率が通れば 3 つ');
  const f = withRandom(0.99, () => t.c.makeElite(t.exp.spawnEnemy('thiefChan', 9, 7, 10)));
  assert.equal(f.elite.traits.length, 1, '通らなければ 1 つ');
  const id = t.c.addEliteTrait(f);
  assert.ok(id && f.elite.traits.includes(id) && f.elite.traits.length === 2, '足せる');
}

// メロメロボディ：通常攻撃を当てると、ときどきメロメロ（魅了）
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10), 'meromero');
  e.maxHp = e.hp = 100000;
  withRandom(0, () => t.c.heroAttack(e));
  assert.ok(t.c.conditions.has('charmed'), 'メロメロになった');
  assert.ok(t.logs.some((l) => l.kind === 'eliteMeromero'));
}

// 甘いヴェール：最初の通常攻撃だけ受け流す
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10), 'veil');
  e.maxHp = e.hp = 100000;
  const hp = e.hp;
  withRandom(0.5, () => t.c.heroAttack(e));
  assert.equal(e.hp, hp, '1 回目は受け流す');
  withRandom(0.5, () => t.c.heroAttack(e));
  assert.ok(e.hp < hp, '2 回目は当たる');
}

// 昂り・美食家・群れの長：吸う量が増える
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', 7, 7, 10), 'frenzy');
  assert.equal(t.c.eliteDrainMul(e), 1);
  e.hp = Math.floor(e.maxHp * 0.4);
  assert.equal(t.c.eliteDrainMul(e), E.traits.frenzy.mul, 'HP が半分を切ると昂る');
  const lead = t.c.makeElite(t.exp.spawnEnemy('thiefChan', 9, 7, 10), 'packLeader');
  const pal = t.exp.spawnEnemy('thiefChan', 8, 8, 10);
  assert.equal(t.c.eliteDrainMul(pal), E.traits.packLeader.mul, '群れの長のそば');
  assert.equal(t.c.synergyDrainMul(pal) >= E.traits.packLeader.mul, true, '吸う量の倍率に乗る');
  void lead;
}

// 手招き・投げキッスの雨・神出鬼没
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', t.hero.tx + 3, t.hero.ty, 10), 'beckon');
  const x0 = t.hero.tx;
  withRandom(0, () => t.c.eliteTurn(e));
  assert.equal(t.hero.tx, x0 + 1, '1 歩引き寄せられた');
  const k = t.c.makeElite(t.exp.spawnEnemy('thiefChan', t.hero.tx, t.hero.ty + 4, 10), 'blowKiss');
  const mp = t.c.hs.mp;
  for (let i = 0; i < E.traits.blowKiss.everyTurns; i++) t.c.eliteTurn(k);
  assert.ok(t.c.hs.mp < mp, '離れていても MP を吸われる');
  const w = t.c.makeElite(t.exp.spawnEnemy('thiefChan', t.hero.tx - 6, t.hero.ty, 10), 'warp');
  for (let i = 0; i < E.traits.warp.everyTurns; i++) t.c.eliteTurn(w);
  assert.ok(chebyshev(w.tx, w.ty, t.hero.tx, t.hero.ty) <= 1, 'すぐそばに現れた');
}

// 次の階まで追ってくる子は、エリートの能力を得る（エリートだった子は、さらに 1 つ）
{
  const t = setup({ arena: false });
  t.exp.arena = null;
  const p = { speciesId: 'kissDevil', level: 10, name: 'x', drained: 99, elite: null };
  t.exp.pendingPursuer = { ...p, at: 0 };
  const e = t.exp.tickPursuer();
  assert.ok(e?.elite?.traits.length >= 1, '普通の子もエリートの能力を得る');
  assert.ok(t.logs.some((l) => l.kind === 'pursuerElite'));
  t.exp.pendingPursuer = { ...p, elite: ['swift', 'leech'], at: 0 };
  const f = t.exp.tickPursuer();
  assert.ok(f.elite.traits.includes('swift') && f.elite.traits.includes('leech') && f.elite.traits.length === 3, 'エリートだった子は、さらに 1 つ');
}

// 吸精：吸う力が強い
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', 7, 7, 10), 'leech');
  assert.equal(e.bondPower, E.traits.leech.mul);
}

// 幻惑の身のこなし：通常攻撃をかわす
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10), 'elusive');
  const hp = e.hp;
  withRandom(0, () => t.c.heroAttack(e));
  assert.equal(e.hp, hp, 'かわした');
}

// 再生：数ターンごとに少し回復
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', 15, 11, 10), 'regen');
  e.hp = 10;
  for (let i = 1; i < E.traits.regen.everyTurns; i++) t.c.eliteTurn(e);
  assert.equal(e.hp, 10, 'まだ');
  t.c.eliteTurn(e);
  assert.equal(e.hp, 10 + Math.round(e.maxHp * E.traits.regen.rate));
}

// 甘い棘：殴ると MP を吸い返される
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10), 'thorns');
  e.maxHp = e.hp = 100000;
  const mp = t.c.hs.mp;
  withRandom(0.5, () => t.c.heroAttack(e));
  assert.ok(t.c.hs.mp < mp, '吸い返された');
}

// 魅了の眼：目が合うと、ときどき魅了される（間をおいて）
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', t.hero.tx + 2, t.hero.ty, 10), 'gaze');
  withRandom(0, () => t.c.eliteTurn(e));
  assert.ok(t.c.conditions.has('charmed'), '魅了された');
  assert.equal(e.elite.gazeCd, E.traits.gaze.cooldown);
}

// 置き土産：倒すと MP が漏れ、経験値が濃くなる。エリートは経験値・お金が多い
{
  const t = setup();
  const e = t.c.makeElite(t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10), 'lastWish');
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
  // 2026-11-23：時間では減らない。歩く・攻撃するときだけ、少し抜ける（×20 を超えた分は、よけいに）
  t.save.currentRun.expDensity = cap + 1000;
  t.c.densityDecay(10);
  assert.equal(t.save.currentRun.expDensity, cap + 1000, '時間では減らない');
  t.c.densityAction('move');
  const m1 = t.save.currentRun.expDensity;
  assert.ok(m1 < cap + 1000, `歩くと抜ける ${Math.round(m1)}`);
  t.save.currentRun.expDensity = cap + 1000;
  t.c.densityAction('attack');
  assert.ok(t.save.currentRun.expDensity < m1, '攻撃すると、もっと抜ける');
  t.save.currentRun.expDensity = 100;
  t.c.densityAction('move');
  assert.ok(Math.abs(t.save.currentRun.expDensity - 100 * (1 - D.actionRate.move)) < 1e-9, '×20 より下も、少し抜ける');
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
    ['npcTank', (t) => t.save.persistent.consumables.purifyingDrop > 0],
    ['npcWarrior', (t) => (t.save.currentRun.runSkillOffer ?? []).length > 0],
    ['npcCleric', (t) => t.save.persistent.consumables.purifyingDrop > 0]
  ]) {
    const t = setup();
    for (const u of t.exp.units.filter((u) => u.kind === 'enemy' || u.kind === 'adventurer')) t.exp.removeUnit(u);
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
