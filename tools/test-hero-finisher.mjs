// File: tools/test-hero-finisher.mjs
// 2026-12-08：主人公の必殺（溜め）・溜めの最中の誘い・刷り込み・ヒールの音（battle/combatHeroFinisher.js。data/heroFinisher.js）
//   必殺ゲージ（2026-12-13）：1 ターンに 1 たまり、gaugeTurns で満タン。満タンなら 1 回押すだけで放つ
//   誘い：満タンのあいだのターンの終わりに、そばの子が chargeAsk。断る：次の一撃が強くなる・しばらく来ない・刷り込みが薄れる／乗る：ゲージが空・刷り込み・次も来る・堕ち度
//   刷り込み：構えると、我慢が削れる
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
// 主人公のターン：押す（exploration.doFinisher の中身）。ターンの終わり（ゲージ・誘い）も見る
const endTurn = (t, r = 0.99) => { t.exp.turnCount += 1; withRandom(r, () => t.c.finTurn()); };
const press = (t, r = 0.99) => {
  t.c.beginTurn();
  const why = t.c.heroFinisher();
  endTurn(t, r);
  return why;
};
// n ターン過ごす（ゲージがたまる）
const fill = (t, n, r = 0.99) => { for (let i = 0; i < n && !t.c.choice; i++) endTurn(t, r); };

// ---- データ ----
for (const id of HEEL_GIRLS) assert.ok(ENEMIES_BY_ID[id], `いる子 ${id}`);
assert.ok(SKILL_DEFS.chargeAsk?.eventOnly, '選択肢 chargeAsk');
assert.ok(B.temptation.choiceSkills.includes('chargeAsk'));
assert.ok(B.heroFinisher?.enabled && B.heelCond?.enabled, '数値');
assert.ok(B.heroFinisher.gaugeTurns >= 1);

// ================= 必殺ゲージ（2026-12-13）：1 ターンに 1 たまり、gaugeTurns で満タン。満タンなら 1 回押すだけで放つ =================
{
  const t = setup();
  const g = put(t, 'kissDevil', 2, 0);
  g.hp = g.maxHp = 1e12;
  const need = B.heroFinisher.gaugeTurns;
  assert.equal(need, 150, '150 ターンで満タン');
  assert.equal(t.c.finGauge(), 0, 'はじめは空');
  assert.ok(typeof press(t) === 'string', '空のあいだは撃てない');
  fill(t, need - 2);   // 撃てなかった 1 回でも、ターンは進む（1 たまる）
  assert.equal(t.c.finWait(), 1, 'あと 1 ターン');
  assert.ok(typeof press(t) === 'string', '満タンの手前でも撃てない');
  assert.equal(t.c.finWait(), 0, '満タン');
  const hp0 = g.hp;
  assert.equal(press(t), null, '満タンなら、1 回押すだけで放つ');
  assert.ok(g.hp < hp0, `範囲の子に当たる（${hp0} → ${g.hp}）`);
  assert.equal(t.c.finGauge(), 1, '放つとゲージは空に（そのターンの分だけ、たまる）');
  assert.ok(typeof t.c.heroFinisher() === 'string', '空になったら、また撃てない');
}

// ================= 満タンのあいだの誘い =================
{
  // 断る：ゲージはそのまま、次の一撃が強くなる。しばらく来ない
  const t = setup();
  const g = put(t, 'kissDevil', 2, 0);
  g.hp = g.maxHp = 1e12;   // 撃っても倒れない
  fill(t, B.heroFinisher.gaugeTurns + 1, 0);
  assert.equal(t.c.choice?.skillId, 'chargeAsk', '満タンのあいだに、そばの子が誘う');
  const f0 = fall(t);
  t.c.resolveChoice('resist');
  assert.equal(t.c.finWait(), 0, '断れば、ゲージはそのまま');
  assert.ok((t.run.finBonus ?? 0) > 0, '振り切ると、次の一撃が強くなる');
  assert.equal(fall(t), f0, '断れば、堕ち度は上がらない');
  g.choiceCooldown = 0;
  endTurn(t, 0);
  assert.equal(t.c.choice, null, '同じ満タンのあいだは、二度来ない');
  // 2026-12-13：満タンのまま間があけば、また来る（振り切るたびに、上乗せが重なる）
  {
    const b0 = t.run.finBonus;
    const keep = t.exp.turnCount;
    t.exp.turnCount = t.run.chargeTempt.cdUntil + 1;
    g.choiceCooldown = 0; g.stunTurns = 0;
    endTurn(t, 0);
    assert.equal(t.c.choice?.skillId, 'chargeAsk', '満タンのまま間があけば、また誘われる');
    t.c.resolveChoice('resist');
    assert.ok(t.run.finBonus > b0, '振り切るたびに、上乗せが重なる');
    t.exp.turnCount = keep;
  }
  // 撃つと、強くなった分も使って、ゲージが空に
  press(t);
  assert.equal(t.run.finBonus, 0, '撃つと、上乗せは使い切る');
  // 次に満タンになっても、断ったあとしばらくは来ない
  g.choiceCooldown = 0;
  fill(t, B.heroFinisher.gaugeTurns - 1, 0);
  t.exp.turnCount = t.run.chargeTempt.cdUntil - 2;
  endTurn(t, 0);
  assert.equal(t.c.choice, null, '断ったあとは、しばらく来ない');
  t.exp.turnCount = t.run.chargeTempt.cdUntil + 1;
  g.choiceCooldown = 0;
  t.run.finTempted = false;
  g.stunTurns = 0;
  endTurn(t, 0);
  assert.equal(t.c.choice?.skillId, 'chargeAsk', '間があけば、また来る');
}
{
  // 乗る：ゲージが空になる。刷り込みが重なり、次に満タンになると必ず来る
  const t = setup();
  const g = put(t, 'kissDevil', 2, 0);
  fill(t, B.heroFinisher.gaugeTurns + 1, 0);
  const f0 = fall(t);
  const mp0 = t.c.hs.mp;
  t.c.resolveChoice('accept');
  assert.equal(t.c.finGauge(), 0, '乗ると、溜まった力が抜ける（ゲージが空）');
  assert.ok(t.c.finWait() > 0);
  assert.equal(t.c.imprintCount(), 1, '刷り込みが重なる');
  assert.ok(fall(t) > f0, '自分から乗った：堕ち度');
  assert.ok(t.c.hs.mp < mp0, '我慢が削れる');
  const ent = t.c.buffs.entries().find((b) => b.id === 'imprint');
  assert.ok(ent && ent.label.includes('×1'), '状態の欄に「刷り込み ×1」');
  // 次の満タン：くじに関係なく必ず来る。構えると、我慢が削れる
  g.choiceCooldown = 0;
  fill(t, B.heroFinisher.gaugeTurns + 1, 0.99);
  assert.equal(t.c.choice?.skillId, 'chargeAsk', '乗ったあとは、続けて来る');
  t.c.resolveChoice('resist');
  assert.equal(t.c.imprintCount(), 0, '断ると、刷り込みが薄れる');
  assert.equal(t.run.chargeTempt.streak, 0, '続けての誘いは、止まる');
  t.run.imprint = 2;
  const mp1 = t.c.hs.mp;
  press(t);
  assert.ok(t.c.hs.mp < mp1, '刷り込み：構えると、我慢が削れる');
}
{
  // 答えない：抜かれる（堕ち度は上がらない）
  const t = setup();
  put(t, 'kissDevil', 2, 0);
  fill(t, B.heroFinisher.gaugeTurns + 1, 0);
  const f0 = fall(t);
  t.c.resolveChoice('timeout');
  assert.equal(t.c.finGauge(), 0);
  assert.equal(fall(t), f0, '答えないのは、堕ち度にならない');
  assert.equal(t.c.imprintCount(), 1);
}
{
  // 遠い子は、誘わない
  const t = setup();
  put(t, 'kissDevil', B.heroFinisher.tempt.range + 1, 0);
  fill(t, B.heroFinisher.gaugeTurns + 2, 0);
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
