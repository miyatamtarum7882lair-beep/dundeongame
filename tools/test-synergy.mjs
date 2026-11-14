// 敵どうしの相乗効果（data/enemySynergies.js・battle/combatSynergy.js）と、組み合わせ技・第2弾
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { ENEMIES } from '../src/data/enemies.js';
import { COMBOS, combosOfRace } from '../src/data/comboSkills.js';
import { SYNERGY_OF, SYNERGY_KINDS } from '../src/data/enemySynergies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { STATUSES } from '../src/data/conditioning.js';
import { damageTakenMul } from '../src/battle/combatElite.js';

// ---- 名簿：組み合わせ技はすべて相乗効果を持つ。ふだん出る子は、組み合わせが 2 つ以上 ----
assert.ok(COMBOS.length >= 100, `組み合わせ技 ${COMBOS.length}`);
for (const c of COMBOS) {
  assert.ok(SYNERGY_OF[c.id]?.length, `${c.id}: 相乗効果`);
  for (const k of SYNERGY_OF[c.id]) assert.ok(SYNERGY_KINDS[k], `${c.id}: ${k}`);
  if (c.status) assert.ok(STATUSES[c.status.id], `${c.id}: 状態 ${c.status.id}`);
  assert.equal(c.intro.length, 2);
  assert.ok(c.texts.length >= 4 && c.chant.length >= 2);
}
for (const e of ENEMIES) if (!e.npcOnly) assert.ok(combosOfRace(e.id).length >= 2, `${e.id}: 組み合わせが 2 つ以上`);
const used = new Set(Object.values(SYNERGY_OF).flat());
for (const k of Object.keys(SYNERGY_KINDS)) assert.ok(used.has(k), `${k} を使う組み合わせがある`);

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(3);
  exp.map.isVisible = () => true;
  exp.map.isWalkable = () => true;
  exp.walk = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const put = (t, sp, dx, dy) => {
  t.exp.noTwin = true;
  try { return t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, 10); } finally { t.exp.noTwin = false; }
};

// ---- 近くにいると効く・離れると切れる ----
{
  const t = setup();
  const a = put(t, 'whipDemoness', 3, 0);
  const b = put(t, 'bedroomDevil', 3, 2);   // 鞭の特別授業：昂ぶり
  assert.ok(t.c.synergyOf(a).has('power') && t.c.synergyOf(b).has('power'));
  assert.equal(t.c.synergyPowerMul(a, {}, {}), B.synergy.powerMul, '昂ぶり：技が強い');
  t.c.synergyTurn();
  assert.ok(t.logs.some((l) => l.kind === 'w10' && l.p.text.includes('相乗効果')), '効き始めを知らせる');
  b.moveTo(a.tx + B.synergy.range + 1, a.ty);
  assert.equal(t.c.synergyOf(a).size, 0, '離れると切れる');
  // 関係の無い子どうしは、何も起きない
  const k = put(t, 'kitten', -3, 0);
  const z = put(t, 'yellowHip', -3, 1);
  assert.equal(t.c.synergyOf(k).size + t.c.synergyOf(z).size, 0);
}
// かばいあい：受けるダメージは減らさず、HP が増える（離れると戻る。残りの割合はそのまま）
{
  const t = setup();
  const a = put(t, 'blondeMaid', 1, 0);
  const max0 = a.maxHp;
  const b = put(t, 'sweetCatMaid', 2, 0);   // 金髪と猫耳のダブルご奉仕
  t.c.synergyTurn();
  assert.ok(a.maxHp > max0 * 1.25 && a.hp === a.maxHp, 'かばいあい：HP が増える');
  assert.equal(damageTakenMul(t.c, a), 1, '受けるダメージは減らない');
  a.hp = Math.round(a.maxHp / 2);
  b.moveTo(a.tx + B.synergy.range + 2, a.ty);
  t.c.synergyTurn();
  assert.ok(Math.abs(a.maxHp - max0) <= 1 && Math.abs(a.hp / a.maxHp - 0.5) < 0.02, '離れると戻る（割合はそのまま）');
}
// 強敵の守り（谷間ドーム）も、HP が増える
{
  const t = setup();
  const j = put(t, 'jitoTwintail', 2, 0);
  const max0 = j.maxHp;
  t.c.useSkill(j, 'cleavageDome', {});
  t.c.synergyTurn();
  assert.ok(j.maxHp >= max0 * 1.8 && damageTakenMul(t.c, j) === 1, '谷間ドーム：HP が増える（硬さの下限まで）');
}
// こすり合わせ：敵が多いと、始まりにくい。始まった直後は、ほかの組は始まらない
{
  const t = setup();
  const pb = t.c.bonds;
  for (let i = 0; i < 4; i++) put(t, 'kitten', 3 + (i % 2), i < 2 ? 0 : 3);
  let few = 0;
  for (let i = 0; i < 200; i++) { pb.reset(); pb.startCooldown = 0; if (pb.tryStart(1)) few += 1; }
  for (let i = 0; i < 10; i++) put(t, 'mikuGirl', -6 - i, 6);
  let many = 0;
  for (let i = 0; i < 200; i++) { pb.reset(); pb.startCooldown = 0; if (pb.tryStart(1)) many += 1; }
  assert.ok(many < few * 0.6, `敵が多いと起こりにくい ${few} → ${many}`);
  pb.reset();
  pb.startCooldown = 0;
  withRandom(0, () => pb.tryStart(1));
  assert.ok(pb.active.length === 1 && pb.startCooldown > 0);
  assert.equal(withRandom(0, () => pb.tryStart(1)), null, '始まった直後は、ほかの組は始まらない');
  pb.reset();
}
// 湧き：相方が増えた分は、ほかの子を減らして、階の敵の数をそろえる
{
  let over = 0;
  for (let i = 0; i < 120; i++) {
    const save = createDefaultSave();
    save.currentRun.floor = 2 + (i % 4);
    const exp = new Exploration(B, save);
    const gen = exp.startFloor(save.currentRun.floor);
    void gen;
    const n = exp.units.filter((u) => u.kind === 'enemy' && !u.eventSpawn).length;   // 採用面接の階（イベント）で増えた子は除く
    const planned = exp.lastPlannedEnemies ?? n;
    if (n > planned) over += 1;
  }
  assert.equal(over, 0, '階の敵の数は、増えない');
}
// 癒やしあい：毎ターン回復
{
  const t = setup();
  const a = put(t, 'pamperingLady', 3, 0);
  put(t, 'muniMuni', 3, 1);   // 甘やかし地獄
  a.hp = Math.round(a.maxHp / 2);
  const h0 = a.hp;
  t.c.synergyTurn();
  assert.ok(a.hp > h0, '癒やしあい');
}
// 追い込み：離れていても 1 歩よけいに詰める
{
  const t = setup();
  const a = put(t, 'thiefGirl', 4, 0);
  put(t, 'amaamaOtete', 4, 2);   // 怪盗と海賊の大強奪
  a.lured = true;
  t.exp.heroDist = new Int32Array(t.exp.map.w * t.exp.map.h).fill(1);
  t.c.synergyAct(a);
  assert.equal(chebyshev(a.tx, a.ty, t.hero.tx, t.hero.ty), 3, '追い込み');
}
// 癖の上塗り：片方の技で、もう片方の蓄積デバフも溜まる
{
  const t = setup();
  const a = put(t, 'demonicChinaGirl', 1, 0);
  const b = put(t, 'jiangshiGirl', 2, 0);   // 中華妖術・双手の収穫
  const cond = SKILL_DEFS[(await import('../src/data/enemies.js')).ENEMIES_BY_ID.jiangshiGirl.normalSkill].cond.id;
  const g0 = t.c.conditions.value(cond);
  t.c.synergyAfterHit({ e: a, def: SKILL_DEFS.chainHeelStep, flags: {} });
  assert.ok(t.c.conditions.value(cond) > g0, '癖の上塗り');
  assert.ok(b);
}
// 目移り・二人の吐息
{
  const t = setup();
  put(t, 'mikuGirl', 2, 0);
  put(t, 'shyIdol', -2, 0);   // アイドル・デュエット：目移り
  t.c.synergyTurn();
  assert.ok(t.c.conditions.has('feinted'), '目移り');
  const t2 = setup();
  put(t2, 'kitten', 1, 0);
  put(t2, 'whisperDevil', -1, 0);   // ざぁこ♡ぽしょぽしょ耳責め：二人の吐息
  const mp0 = t2.c.hs.mp;
  t2.c.synergyTurn();
  assert.ok(t2.c.hs.mp < mp0, '二人の吐息');
}
// 仇討ち：片方が倒れると、もう片方が回復してずっと強くなる
{
  const t = setup();
  const a = put(t, 'yandereGirl', 2, 0);
  const b = put(t, 'kissHunter', 3, 0);   // 逃がさないキス・永遠の捕獲
  b.hp = Math.round(b.maxHp / 2);
  const h0 = b.hp;
  t.c.killEnemy(a, 0);
  assert.ok(b.synAvenge && b.hp > h0 && b.lured, '仇討ち');
  assert.ok(t.c.synergyPowerMul(b, {}, {}) >= B.synergy.avengeMul);
}
// 支えあい：倒れても、2 ターン後に起こす（1 つの階で 1 度）
{
  const t = setup();
  const a = put(t, 'angelGirl', 2, 0);
  const b = put(t, 'nurse', 3, 0);   // 白衣の天使の看病：支えあい
  t.c.killEnemy(a, 0);
  assert.ok(b.synRevive);
  for (let i = 0; i < B.synergy.reviveTurns; i++) { t.exp.turnCount += 1; t.c.synergyTurn(); }
  const back = t.exp.units.find((u) => u.speciesId === 'angelGirl');
  assert.ok(back && back.hp > 0 && back.hp < back.maxHp, '起こされた');
  t.c.killEnemy(back, 0);
  assert.ok(!b.synRevive, '2 度目は無い');
}
// 味比べ・柔らかさ自慢・挟み撃ち
{
  const t = setup();
  const a = put(t, 'expressionlessSuccubus', 1, 0);
  put(t, 'pinkSuccubus', -1, 0);   // 淫魔姉妹の二重吸精：味比べ
  let added = 0;
  t.c.addDensity = (n) => { added += n; };
  t.c.synergyAfterHit({ e: a, def: SKILL_DEFS.chainHeelStep, flags: {} });
  assert.equal(added, B.synergy.tasteDensity, '味比べ');
  const t2 = setup();
  t2.save.currentRun.hero.weapon = 'fist';
  const m = put(t2, 'momoImp', 1, 0);
  const r0 = t2.c.touchRateFor(m);
  put(t2, 'heartEyeDevil', 2, 1);   // 桃色の胸の海：柔らかさ自慢
  assert.ok(t2.c.touchRateFor(m) > r0, '柔らかさ自慢');
  const t3 = setup();
  const p = put(t3, 'blueHairGal', 1, 0);
  put(t3, 'tia', -1, 0);   // ギャルふたりのむちむち挟み：挟み撃ち
  const flags = {};
  assert.equal(t3.c.synergyPowerMul(p, {}, flags), B.synergy.pincerMul, '挟み撃ち');
  assert.ok(flags.pincer);
}
// 階の始め：組み合わせの相方が、一緒に出てくる
{
  const t = setup();
  t.exp.arena = null;
  const a = put(t, 'kitten', 3, 0);
  const n = withRandom(0, () => t.c.synergyInvite());
  assert.equal(n, 1);
  const c = t.exp.units.find((u) => u.companionOf === a.id);
  assert.ok(c && combosOfRace('kitten').some((x) => x.members.includes(c.speciesId)), '組み合わせの相方が来た');
  assert.ok(t.c.synergyOf(a).size > 0, 'そのまま相乗効果が効く');
}

console.log('synergy: ok');
