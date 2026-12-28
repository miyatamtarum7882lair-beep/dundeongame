// File: tools/test-milk-bait.mjs
// 2026-12-08：ママのミルク（battle/combatMilk.js）・弱そうな子（battle/combatBait.js）。data/milkBait.js
//   ミルク：我慢が尽きかけると差し出す → のむと我慢が戻り、においが重なり、堕ち度。断れば何も起きない。
//     においがあると、ママから離れているあいだ我慢が削れる。満ちると、ママの隣で収穫（拘束）。階を移ると薄れる。名札には出さない（状態の欄）
//   弱そうな子：うその名札のレベル・少ない HP・仲間が巣に隠れる。見つかると逃げる（襲わない）。巣まで追うと正体（レベルが戻り、仲間が出て、レベルドレイン）。
//     巣の手前で倒すと、空振り
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { MILK_GIVERS, BAIT_GIRLS } from '../src/data/milkBait.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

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
const put = (t, id, dx = 1, dy = 0) => { const e = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); e.noticed = true; return e; };
const fall = (t) => Number(t.save.persistent.runFallPts) || 0;

// ---- データ ----
for (const id of [...MILK_GIVERS, ...BAIT_GIRLS]) assert.ok(ENEMIES_BY_ID[id], `いる子 ${id}`);
assert.ok(SKILL_DEFS.milkAsk?.eventOnly, '選択肢 milkAsk');
assert.ok(B.temptation.choiceSkills.includes('milkAsk'));
assert.ok(B.milkGift?.enabled && B.bait?.enabled, '数値');

// ================= ママのミルク =================
{
  const t = setup();
  const g = put(t, 'bustOnee', 1, 0);
  assert.ok(t.c.milkGiver(g), 'お姉さんは、ミルクをくれる');
  // 我慢に余裕があれば、差し出さない
  withRandom(0, () => t.c.milkTurn());
  assert.equal(t.c.choice, null, '我慢に余裕があるうちは、差し出さない');
  t.c.hs.mp = 200;
  withRandom(0, () => t.c.milkTurn());
  assert.equal(t.c.choice?.skillId, 'milkAsk', '我慢が尽きかけると、差し出す');
  const f0 = fall(t);
  t.c.resolveChoice('accept');
  assert.ok(t.c.hs.mp >= 200 + Math.round(1000 * B.milkGift.heal) - 1, `我慢が戻る（${t.c.hs.mp}）`);
  assert.equal(t.c.milkScent(), 1, 'においが重なる');
  assert.ok(fall(t) > f0, '自分から甘えた：堕ち度');
  const ent = t.c.buffs.entries().find((b) => b.id === 'mamaScent');
  assert.ok(ent && ent.label.includes('×1') && ent.turnsLeft == null, '状態の欄に「ママのにおい ×1」（ターンで消えない）');
  assert.equal(g.name, ENEMIES_BY_ID.bustOnee.name, '名札（名前）は、そのまま');
  // 同じ子は、しばらく差し出さない
  t.c.hs.mp = 100;
  withRandom(0, () => t.c.milkTurn());
  assert.equal(t.c.choice, null, '続けては、差し出さない');
}
{
  // 断る：何も起きない
  const t = setup();
  const g = put(t, 'milkMama', 1, 0);
  t.c.hs.mp = 100;
  assert.ok(t.c.milkOffer(g));
  const f0 = fall(t);
  t.c.resolveChoice('resist');
  assert.equal(t.c.hs.mp, 100, '断れば、我慢はそのまま');
  assert.equal(t.c.milkScent(), 0);
  assert.equal(fall(t), f0);
}
{
  // ママから離れると、恋しさで削れる。ほかの子は、くれない
  const t = setup();
  assert.equal(t.c.milkGiver(put(t, 'peachGal', 1, 0)), false, 'ママでない子は、くれない');
  const far = put(t, 'bustOnee', 0, 0 + 3);
  far.moveTo(t.hero.tx + 3, t.hero.ty + 3);
  t.c.milkSetScent(2);
  far.hp = 0;   // ママがいない
  t.exp.units = t.exp.units.filter((u) => u !== far);
  const mp0 = t.c.hs.mp;
  withRandom(0.99, () => t.c.milkTurn());
  assert.ok(t.c.hs.mp < mp0, 'ママのそばにいないと、我慢が削れる');
  assert.ok(t.c.hs.mp >= mp0 - Math.round(1000 * B.milkGift.missMp * 2) - 1, '少しずつ');
  // 階を移ると、薄れる
  t.c.milkFloorStart();
  assert.equal(t.c.milkScent(), 2 - B.milkGift.decayPerFloor, '階を移ると、薄れる');
}
{
  // 満ちる：ママの隣で、収穫（拘束）。においは消える
  const t = setup();
  const g = put(t, 'pamperOnee', 1, 0);
  t.c.milkSetScent(B.milkGift.maxScent);
  t.c.hs.mp = 100;
  withRandom(0, () => t.c.milkTurn());
  assert.ok(t.c.bound?.binders.some((b) => b.unit === g), '育てたぶんを、収穫される');
  assert.equal(t.c.milkScent(), 0, 'においは消える');
  assert.ok(!t.c.buffs.has('mamaScent'));
}

// ================= 弱そうな子 =================
const baitSetup = () => {
  for (let k = 0; k < 20; k++) {
    const t = setup();
    // 巣が見えない所にあるように：主人公のまわりだけ見える
    t.exp.map.isVisible = (x, y) => chebyshev(x, y, t.hero.tx, t.hero.ty) <= 7;
    const b = put(t, 'kissDevil', 3, 0);
    const others = [];
    for (let i = 0; i < 8; i++) {
      const p = t.exp.freeNear?.(t.hero.tx + 12 + i, t.hero.ty);
      if (p) others.push(t.exp.spawnEnemy('peachGal', p.x, p.y, 30));
    }
    if (withRandom(0, () => t.c.baitStart())) return { ...t, b };
  }
  return null;
};
{
  const t = baitSetup();
  assert.ok(t, '囮と巣が決まる');
  const { b, c, exp, hero } = t;
  const plan = exp.baitPlan;
  assert.ok(plan.id === b.id && plan.crew.length > 0, '仲間が隠れる');
  assert.ok(b.fakeLevel <= B.bait.fakeLevel[1] && b.fakeLevel <= b.level, `名札は、うそのレベル（Lv${b.fakeLevel}）`);
  const crew = c.baitCrew();
  assert.ok(crew.every((u) => u.baitHide && u.hiding), '仲間は見えない');
  assert.ok(crew.every((u) => chebyshev(u.tx, u.ty, plan.nest.x, plan.nest.y) <= 2), '巣のまわり');
  assert.ok(c.huntQuiet(b), '囮は撃たない');
  // 見つかる → 逃げる
  c.baitAct(b);
  assert.equal(b.bait.state, 'flee', '見つかると、逃げる');
  const d0 = chebyshev(b.tx, b.ty, plan.nest.x, plan.nest.y);
  for (let i = 0; i < 4 && chebyshev(b.tx, b.ty, plan.nest.x, plan.nest.y) >= d0; i++) c.baitAct(b);   // 柱や角をよけて、はじめの 1 歩が横へ出ることがある
  assert.ok(chebyshev(b.tx, b.ty, plan.nest.x, plan.nest.y) < d0, `巣のほうへ（${d0} → ${chebyshev(b.tx, b.ty, plan.nest.x, plan.nest.y)}）`);
  // 隠れている子は動かない
  const at = crew.map((u) => `${u.tx},${u.ty}`).join(' ');
  for (const u of crew) assert.equal(exp.combat.baitHidden(u), true);
  assert.equal(crew.map((u) => `${u.tx},${u.ty}`).join(' '), at);
  // 巣まで追いかけた：正体
  const lv0 = c.hs.level;
  const p = exp.freeNear(plan.nest.x, plan.nest.y);
  hero.moveTo(p.x, p.y);
  exp.refresh();
  c.baitTurn();
  assert.equal(exp.baitPlan, null, '罠が閉じた');
  assert.ok(b.fakeLevel == null && !b.bait, '名札のレベルが、本当に戻る');
  assert.ok(crew.every((u) => !u.baitHide && !u.hiding && u.lured), '仲間が飛び出す');
  assert.ok(c.hs.level < lv0, `レベルドレイン（Lv${lv0} → Lv${c.hs.level}）`);
}
{
  // 巣の手前で倒す：空振り
  const t = baitSetup();
  const { b, c, exp } = t;
  const crew = c.baitCrew();
  b.hp = 0;
  const lv0 = c.hs.level;
  c.baitTurn();
  assert.equal(exp.baitPlan, null);
  assert.ok(crew.every((u) => !u.baitHide && !u.hiding), '隠れていた子は、ふつうに出てくる');
  assert.equal(c.hs.level, lv0, 'レベルは吸われない');
}

console.log('milk & bait ok');
