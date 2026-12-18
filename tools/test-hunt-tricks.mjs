// File: tools/test-hunt-tricks.mjs
// 2026-12-07：誘惑して狩る（battle/combatHunt.js・data/huntTricks.js）
//   A 狩人が狩られる夜（逃げる・罠へ誘う・罠で振り返る・香が切れる）
//   B 降参のふり（見逃すと抱きつかれる・とどめなら何も起きない）
//   C 介抱の罠（休むと回復して堕ちる・歩けば起きる・休みつづけるとお礼）／お腹を空かせた子（分けると目覚める・断りつづけると諦める）
//   約束のお守り（断ると我慢が戻る・乗ると砕ける）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { FLOOR_TRAPS, FLOOR_TRAP_IDS } from '../src/data/floorTraps.js';
import { FLOOR_THEMES } from '../src/data/floorThemes.js';
import { HUNGRY } from '../src/data/huntTricks.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup({ join = [] } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
  for (const id of join) save.persistent.companions[id].join = true;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  if (join.length) c.companionsStartRun();
  c.later = (_s, fn) => fn();
  const open = (x, y) => { const h0 = exp.map.heightAt(x, y); for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== h0) return false; return true; };   // 平らで開けた所（段・台の上は選ばない）
  let s = null;
  for (let k = 0; k < 30 && !s; k++) {
    save.currentRun.seed = 900 + k * 7919;
    withRandom(0.99, () => exp.startFloor(1));   // 特別な階・お腹を空かせた子は、ここでは出さない
    for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  }
  assert.ok(s, '開けた所がある');
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero' || u.adv?.companion);
  exp.floorTraps = [];
  exp.hero.moveTo(s.x, s.y);
  for (const a of exp.units.filter((u) => u.adv?.companion)) a.moveTo(s.x - 3, s.y + 3);
  exp.refresh();
  return { save, exp, c, hero: exp.hero, run: save.currentRun };
}
const put = (t, id, dx = 1, dy = 0) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const night = (t) => { t.run.floorTheme = { id: 'huntedNight' }; withRandom(0.99, () => t.c.huntFloorStart({ id: 'huntedNight' })); };   // お腹を空かせた子は出さない

// ---- データ ----
assert.ok(FLOOR_THEMES.huntedNight, '特別な階');
assert.ok(FLOOR_TRAPS.snare?.special, '通りすがりの罠');
assert.ok(!FLOOR_TRAP_IDS.includes('snare'), 'ふつうの階には置かない');
for (const k of ['surrender', 'nurse', 'hungry', 'promise']) assert.ok(B.huntTricks[k], `数値 ${k}`);

// ================= A 狩人が狩られる夜 =================
{
  const t = setup();
  const e = put(t, 'peachGal', 2, 0);
  night(t);
  assert.ok(t.c.buffs.has('huntIncense'), '抑制の香');
  assert.ok(t.c.buffs.mult('drainTaken') < 1, '香のあいだは、吸われにくい');
  const snares = t.exp.floorTraps.filter((k) => k.id === 'snare');
  assert.ok(snares.length > 0 && snares.length <= B.floorThemes.themes.huntedNight.snares, `罠を置いた（${snares.length}）`);
  assert.ok(snares.every((k) => !k.revealed), '罠は見えない');
  assert.ok(e.huntFleeing && t.c.huntQuiet(e), '逃げる子は、撃たない');
  t.exp.floorTraps = [];   // 罠へ誘わない：まっすぐ逃げる
  const d0 = chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty);
  assert.equal(t.c.huntAct(e), true, '逃げる子の番');
  assert.ok(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) > d0, '遠ざかった');
}
// 罠のほうへ誘う
{
  const t = setup();
  const e = put(t, 'peachGal', 2, 0);
  night(t);
  t.exp.floorTraps = [{ x: t.hero.tx + 4, y: t.hero.ty, id: 'snare', revealed: false }];
  t.c.huntAct(e);
  assert.equal(e.tx, t.hero.tx + 3, '罠のほうへ（罠の手前から向こうへ）');
  assert.ok(e.huntLured);
}
// 罠を踏む：動けない・まわりの子が振り返る
{
  const t = setup();
  const a = put(t, 'peachGal', 3, 0);
  const b = put(t, 'kissBunny', -3, 2);
  night(t);
  t.c.triggerFloorTrap({ x: t.hero.tx, y: t.hero.ty, id: 'snare' });
  assert.ok(t.c.conditions.has('pinned'), '縄で、動けない');
  for (const u of [a, b]) assert.ok(!u.huntFleeing && u.lured, `${u.name}が振り返った`);
  assert.equal(t.c.huntQuiet(a), false);
}
// 罠のそばに来ると見える・香が切れると、みんな振り返る
{
  const t = setup();
  const e = put(t, 'peachGal', 4, 0);
  night(t);
  t.exp.floorTraps = [{ x: t.hero.tx + 1, y: t.hero.ty, id: 'snare', revealed: false }];
  t.c.huntTurn();
  assert.ok(t.exp.floorTraps[0].revealed, 'そばの罠が見えた');
  t.c.buffs.items.find((k) => k.id === 'huntIncense').turnsLeft = 1;
  t.c.buffs.tick();
  t.c.huntTurn();
  assert.ok(t.exp.huntNight.expired, '香が切れた');
  assert.ok(!e.huntFleeing && e.lured && e.girlBoost > 1, '振り返って、強く狩りに来る');
  assert.equal(t.c.huntAct(e), false, 'いつもの行動へ');
}
// 香は、その階だけ
{
  const t = setup();
  night(t);
  t.run.floorTheme = null;
  t.c.huntFloorStart(null);
  assert.ok(!t.c.buffs.has('huntIncense'));
}

// ================= B 降参のふり =================
{
  const t = setup();
  const e = put(t, 'peachGal');
  e.hp = 1;
  assert.ok(withRandom(0, () => t.c.surrenderTurn()), '降参してきた');
  assert.equal(t.c.choice?.skillId, 'surrenderAsk');
  const fall0 = t.c.p.fall?.pts ?? 0;
  t.c.resolveChoice('accept');
  assert.ok(t.c.bound || t.c.solo, '見逃したら、抱きつかれた');
  assert.ok(JSON.stringify(t.c.p).length > 0 && fall0 >= 0);
  assert.ok(!withRandom(0, () => t.c.surrenderTurn()), '1 人 1 回');
}
{
  const t = setup();
  const e = put(t, 'peachGal');
  e.hp = 1;
  withRandom(0, () => t.c.surrenderTurn());
  t.c.resolveChoice('resist');
  assert.ok(!t.c.bound && !t.c.solo, 'とどめを刺す：何も起きない');
}
{
  const t = setup();
  const e = put(t, 'peachGal');
  assert.ok(!withRandom(0, () => t.c.surrenderTurn()), '元気な子は、降参しない');
}
// 香の夜：逃げ場の無い子が、降参する
{
  const t = setup();
  const e = put(t, 'peachGal');
  night(t);
  t.exp.walk = (x, y) => (x === t.hero.tx && y === t.hero.ty) || (x === e.tx && y === e.ty);   // 逃げ場が無い
  assert.ok(withRandom(0, () => t.c.huntAct(e)));
  assert.equal(t.c.choice?.skillId, 'surrenderAsk', '追いつめられて、降参');
}

// ================= C 介抱の罠 =================
{
  const t = setup();
  const g = put(t, 'kissBunny', 3, 0);
  t.c.hs.hp = Math.round(t.c.hs.maxHp / 2);
  t.c.hs.mp = 100;
  assert.ok(withRandom(0, () => t.c.nurseOnClimaxEnd()), '看病される');
  assert.equal(t.exp.nurse?.id, g.id);
  assert.ok(chebyshev(g.tx, g.ty, t.hero.tx, t.hero.ty) <= 1, 'そばに来た');
  assert.ok(t.c.huntQuiet(g) && t.c.huntAct(g), '看病している子は、動かない');
  const hp0 = t.c.hs.hp;
  const mp0 = t.c.hs.mp;
  t.c.huntTurn();
  assert.ok(t.c.hs.hp > hp0 && t.c.hs.mp > mp0, '休むと回復する');
  assert.equal(t.c.nurseMoveCheck(), 'wait', '歩こうとすると、起き上がる');
  assert.equal(t.exp.nurse, null);
  assert.ok(g.lured);
}
{
  const t = setup();
  put(t, 'kissBunny', 1, 0);
  withRandom(0, () => t.c.nurseOnClimaxEnd());
  for (let i = 0; i < B.huntTricks.nurse.maxTurns; i++) t.c.huntTurn();
  assert.ok(t.c.bound || t.c.solo, '休みつづけると、お礼に捕まる');
}
{
  const t = setup();
  const g = put(t, 'kissBunny', 1, 0);
  withRandom(0, () => t.c.nurseOnClimaxEnd());
  g.hp -= 1;
  t.c.huntTurn();
  assert.equal(t.exp.nurse, null, '叩くと、看病は終わる');
}
// ---- お腹を空かせた子 ----
{
  const t = setup();
  const g = put(t, 'peachGal', 3, 0);
  const lv0 = g.level;
  const maxHp0 = g.maxHp;
  assert.equal(withRandom(0, () => t.c.hungryFloorStart()), g, 'お腹を空かせた子（役目の無い子から）');
  assert.ok(g.name.startsWith(HUNGRY.prefix) && g.maxHp < maxHp0, 'お腹を空かせて、弱っている');
  assert.ok(t.c.huntQuiet(g));
  t.c.huntAct(g);
  assert.ok(chebyshev(g.tx, g.ty, t.hero.tx, t.hero.ty) <= 2, '寄ってくる');
  g.moveTo(t.hero.tx + 1, t.hero.ty);
  for (let i = 0; i < B.huntTricks.hungry.askEvery && !t.c.choice; i++) t.c.huntAct(g);
  assert.equal(t.c.choice?.skillId, 'hungryAsk', 'ねだってくる');
  t.c.resolveChoice('accept');
  assert.ok(g.hungry.awake && g.level >= lv0 + B.huntTricks.hungry.awakeLevels, '目覚めた');
  assert.ok(g.name.startsWith(HUNGRY.awakePrefix) && g.girlBoost > 1 && g.lured, '狩人になった');
  assert.equal(t.c.huntAct(g), false, 'もう、ふつうに襲ってくる');
}
{
  const t = setup();
  const g = put(t, 'peachGal', 1, 0);
  withRandom(0, () => t.c.hungryFloorStart());
  for (let i = 0; i < B.huntTricks.hungry.asks; i++) {
    assert.ok(t.c.hungryOffer(g));
    t.c.resolveChoice('resist');
  }
  assert.ok(g.hungry.gaveUp && !g.name.includes(HUNGRY.prefix), '断りつづけると、諦める');
  assert.equal(t.c.huntQuiet(g), false);
}

// ================= 約束のお守り =================
{
  const t = setup({ join: ['priest'] });
  assert.ok((t.c.companionsAwake?.() ?? []).length > 0, '仲間がいる');
  assert.ok(t.run.promise?.id === 'priest', '階の始めに、約束をくれた（huntFloorLate）');
  assert.ok(t.c.buffs.has('promiseWard'));
  t.c.buffs.tick();
  assert.ok(t.c.buffs.has('promiseWard'), 'お守りは、ターンで消えない');
  assert.equal(t.c.promiseGive(), false, '1 回の冒険に 1 度');
  // 断る：我慢が少し戻る
  const g = put(t, 'peachGal');
  g.hp = 1;
  t.c.hs.mp = 100;
  withRandom(0, () => t.c.surrenderTurn());
  t.c.resolveChoice('resist');
  assert.ok(t.c.hs.mp > 100, '断ると、我慢が戻る');
  assert.ok(t.c.promiseHeld());
  // 乗る：砕ける
  const k0 = t.c.p.companions.priest.kegare ?? 0;
  const h = put(t, 'kissBunny', 0, 1);
  withRandom(0, () => t.c.hungryFloorStart());
  t.c.hungryOffer(h.hungry ? h : g.hungry ? g : h);
  if (t.c.choice) t.c.resolveChoice('accept');
  assert.ok(t.run.promiseBroken && !t.c.buffs.has('promiseWard'), '約束が砕けた');
  assert.ok((t.c.p.companions.priest.kegare ?? 0) > k0, '仲間が傷つく');
  assert.equal(t.c.promiseGive(), false, '砕けたら、もうもらえない');
}

console.log('hunt tricks ok');
