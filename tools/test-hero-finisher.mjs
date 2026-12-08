// File: tools/test-hero-finisher.mjs
// 2026-12-08：主人公の必殺（溜め）・溜めの最中の誘い・刷り込み・ヒールの音（battle/combatHeroFinisher.js。data/heroFinisher.js）
//   溜め：押すたびに溜まり、chargeTurns 回で放つ。ほかの行動でほどける（休むのは平気）。放つとクールダウン
//   誘い：溜めの最中のターンの終わりに、そばの子が chargeAsk。
//     断る：溜めは続き、威力が上がる。resistCd ターンは来ない。刷り込みが薄れる
//     乗る：溜めが抜けてクールダウン。刷り込みが重なり、次の溜めでは必ず来る（続けて使われる）。堕ち度
//   刷り込み：溜めはじめると、我慢が削れる
//   ヒールの音：ヒールの子に足で果てさせられると印。ヒールの子の足音で、1 ターンに 1 回、我慢が削れる。ヒールでない子の足音では削れない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { HEEL_GIRLS } from '../src/data/heroFinisher.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let k = 0; k < 30 && !s; k++) {
    save.currentRun.seed = 3100 + k * 7919;
    withRandom(0.99, () => exp.startFloor(1));
    for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  }
  assert.ok(s, '開けた所がある');
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.floorTraps = [];
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c, hero: exp.hero, run: save.currentRun };
}
const put = (t, id, dx = 2, dy = 0) => { const e = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); e.noticed = true; return e; };
const fall = (t) => Number(t.save.persistent.runFallPts) || 0;
// 主人公のターン：押す（exploration.doFinisher の中身。敵は動かさず、ターンの終わりの誘いだけ見る）
const press = (t, r = 0.99) => {
  t.c.finPressing = true;
  t.c.beginTurn();
  t.c.finPressing = false;
  const why = t.c.heroFinisher();
  t.exp.turnCount += 1;
  withRandom(r, () => t.c.finTurn());
  return why;
};

// ---- データ ----
for (const id of HEEL_GIRLS) assert.ok(ENEMIES_BY_ID[id], `いる子 ${id}`);
assert.ok(SKILL_DEFS.chargeAsk?.eventOnly, '選択肢 chargeAsk');
assert.ok(B.temptation.choiceSkills.includes('chargeAsk'));
assert.ok(B.heroFinisher?.enabled && B.heelCond?.enabled, '数値');
assert.ok(B.heroFinisher.chargeTurns >= 2);

// ================= 溜めて、放つ =================
{
  const t = setup();
  const g = put(t, 'kissDevil', 2, 0);
  g.hp = g.maxHp = 1e12;
  assert.equal(press(t), null, '溜めはじめる');
  assert.equal(t.c.heroCharge?.n, 1);
  for (let i = 1; i < B.heroFinisher.chargeTurns - 1; i++) press(t);
  assert.equal(t.c.heroCharge?.n, B.heroFinisher.chargeTurns - 1, '溜まっていく');
  const hp0 = g.hp;
  press(t);
  assert.equal(t.c.heroCharge, null, '溜めきると放つ');
  assert.ok(g.hp < hp0, `範囲の子に当たる（${hp0} → ${g.hp}）`);
  assert.ok(t.c.finWait() > 0, '放つとクールダウン');
  assert.ok(typeof t.c.heroFinisher() === 'string', 'クールダウン中は溜められない');
}
{
  // ほかの行動でほどける・休むのは平気
  const t = setup();
  press(t);
  t.exp.lastWaitTurn = t.exp.turnCount;
  t.c.beginTurn();
  assert.ok(t.c.heroCharge, '休むのは、ほどけない');
  t.exp.turnCount += 1;
  t.c.beginTurn();
  assert.equal(t.c.heroCharge, null, 'ほかの行動で、ほどける');
  assert.equal(t.c.finWait(), 0, 'ほどけただけなら、クールダウンはない');
}

// ================= 溜めの最中の誘い =================
{
  // 断る：溜めは続き、威力が上がる。しばらく来ない
  const t = setup();
  const g = put(t, 'kissDevil', 2, 0);
  press(t, 0);
  assert.equal(t.c.choice?.skillId, 'chargeAsk', '溜めの最中に、そばの子が誘う');
  const f0 = fall(t);
  t.c.resolveChoice('resist');
  assert.ok(t.c.heroCharge, '断れば、溜めは続く');
  assert.ok(t.c.heroCharge.bonus > 0, '振り切ると、威力が上がる');
  assert.equal(fall(t), f0, '断れば、堕ち度は上がらない');
  // 同じ溜めでは、もう来ない。次の溜めでも、しばらく来ない
  press(t, 0);
  assert.equal(t.c.choice, null, '同じ溜めでは、二度来ない');
  t.c.finCancel(true);
  g.choiceCooldown = 0;
  press(t, 0);
  assert.equal(t.c.choice, null, '断ったあとは、しばらく来ない');
  t.c.finCancel(true);
  t.exp.turnCount += B.heroFinisher.tempt.resistCd;
  g.choiceCooldown = 0;
  press(t, 0);
  assert.equal(t.c.choice?.skillId, 'chargeAsk', '間があけば、また来る');
}
{
  // 乗る：溜めが抜ける。刷り込みが重なり、次は必ず来る
  const t = setup();
  const g = put(t, 'kissDevil', 2, 0);
  press(t, 0);
  const f0 = fall(t);
  const mp0 = t.c.hs.mp;
  t.c.resolveChoice('accept');
  assert.equal(t.c.heroCharge, null, '乗ると、溜めた力が抜ける');
  assert.ok(t.c.finWait() > 0, '必殺はクールダウンへ');
  assert.equal(t.c.imprintCount(), 1, '刷り込みが重なる');
  assert.ok(fall(t) > f0, '自分から乗った：堕ち度');
  assert.ok(t.c.hs.mp < mp0, '我慢が削れる');
  const ent = t.c.buffs.entries().find((b) => b.id === 'imprint');
  assert.ok(ent && ent.label.includes('×1'), '状態の欄に「刷り込み ×1」');
  // 次の溜め：はじめに我慢が削れ、くじに関係なく必ず来る
  t.run.finReadyT = 0;
  g.choiceCooldown = 0;
  const mp1 = t.c.hs.mp;
  press(t, 0.99);
  assert.ok(t.c.hs.mp < mp1, '刷り込み：溜めはじめると、我慢が削れる');
  assert.equal(t.c.choice?.skillId, 'chargeAsk', '乗ったあとは、続けて来る');
  t.c.resolveChoice('accept');
  assert.equal(t.c.imprintCount(), 2, 'さらに重なる');
  // 断ると、続けては来なくなり、刷り込みが薄れる
  t.run.finReadyT = 0;
  g.choiceCooldown = 0;
  press(t, 0.99);
  assert.equal(t.c.choice?.skillId, 'chargeAsk');
  t.c.resolveChoice('resist');
  assert.equal(t.c.imprintCount(), 1, '断ると、刷り込みが薄れる');
  assert.equal(t.run.chargeTempt.streak, 0, '続けての誘いは、止まる');
}
{
  // 答えない：抜かれる（堕ち度は上がらない）
  const t = setup();
  put(t, 'kissDevil', 2, 0);
  press(t, 0);
  const f0 = fall(t);
  t.c.resolveChoice('timeout');
  assert.equal(t.c.heroCharge, null);
  assert.equal(fall(t), f0, '答えないのは、堕ち度にならない');
  assert.equal(t.c.imprintCount(), 1);
}
{
  // 遠い子・いない子は、誘わない
  const t = setup();
  put(t, 'kissDevil', B.heroFinisher.tempt.range + 1, 0);
  press(t, 0);
  assert.equal(t.c.choice, null, '遠い子は、誘わない');
}

// ================= ヒールの音 =================
{
  const t = setup();
  const heel = put(t, 'queenSucc', 2, 0);
  const flat = put(t, 'kissDevil', 0, 2);
  // 足以外・ヒールでない子では、印は付かない
  assert.equal(t.c.heelClimaxCheck([{ unit: heel, attr: 'bust' }]), false, '足でなければ、印は付かない');
  assert.equal(t.c.heelClimaxCheck([{ unit: flat, attr: 'foot' }]), false, 'ヒールでない子では、印は付かない');
  assert.equal(t.c.heelStepHeard(heel), false, '印がなければ、足音で削れない');
  assert.ok(t.c.heelClimaxCheck([{ unit: heel, attr: 'foot' }]), 'ヒールの子に足で果てさせられると、印');
  assert.equal(t.run.heelMark.n, 1);
  const ent = t.c.buffs.entries().find((b) => b.id === 'heelMark');
  assert.ok(ent && ent.label.includes('×1'), '状態の欄に「ヒールの音 ×1」');
  const mp0 = t.c.hs.mp;
  assert.equal(t.c.heelStepHeard(flat), false, 'ヒールでない子の足音では、削れない');
  assert.ok(t.c.heelStepHeard(heel), 'ヒールの足音で、我慢が削れる');
  assert.ok(t.c.hs.mp < mp0);
  const mp1 = t.c.hs.mp;
  assert.equal(t.c.heelStepHeard(heel), false, '同じターンには、1 回だけ');
  assert.equal(t.c.hs.mp, mp1);
  t.exp.turnCount += 1;
  assert.ok(t.c.heelStepHeard(heel), '次のターンも、また削れる');
  // 階を進むと薄れる
  t.run.floor = (t.run.floor ?? 1) + B.heelCond.decayFloors;
  t.c.heelFloorStart();
  assert.equal(t.run.heelMark, null, '階を進むと、薄れて消える');
  assert.ok(!t.c.buffs.entries().some((b) => b.id === 'heelMark'), '状態の欄からも消える');
}

console.log("test-hero-finisher: ok");
