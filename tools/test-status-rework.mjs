// 2026-11-24：状態異常の作り直し（10 種類・攻撃力の下限・抜け出す回数の上限）と、永続デバフの見せ方・イベントの専用デバフ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { STATUSES, ATTACK_FLOOR, statusIdOf } from '../src/data/conditioning.js';
import { HeroConditions } from '../src/battle/conditioning.js';
import { addWeakness, weakPct, weakTotal } from '../src/battle/weakness.js';
import { collectDebuffs } from '../src/ui/debuffPanel.js';
import { spillCount } from '../src/battle/girls/soleImp.js';
import { besideHero } from './testFixtures.mjs';

// ---- 10 種類以内。まとめた名前でも付く ----
assert.ok(Object.keys(STATUSES).length <= 10);
for (const [from, to] of [['asleep', 'charmed'], ['pinned', 'charmed'], ['offBalance', 'footTamed'], ['careless', 'gazeLocked'], ['unfocused', 'limp'], ['tempted', 'weakExposed']]) {
  assert.equal(statusIdOf(from), to, `${from} → ${to}`);
}
{
  const save = createDefaultSave();
  const hc = new HeroConditions(B, () => save);
  hc.addStatus('handLed', 3);
  assert.ok(hc.mult('attack') < 1, '脱力：攻撃力が下がる');
  assert.ok(Math.max(ATTACK_FLOOR, hc.mult('attack') * 0.1) >= 0.5, '攻撃力は半分より下がらない');
  assert.ok(hc.entries().some((r) => r.label === '脱力'));
}

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  return { save, exp, c: exp.combat };
}
// ---- 抜け出す回数：+50% まで ----
{
  const t = setup();
  const p = besideHero(t.exp);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  t.c.startBound(e, 'kissHug');
  const base = t.c.bound.requiredClicks;
  t.c.escapeBound?.('escape');
  t.c.conditions.run.statuses = [{ id: 'limp', turns: 9 }];
  for (let i = 0; i < 6; i++) t.c.conditions.run.statuses.push({ id: 'limp', turns: 9 });   // 重ねても
  t.c.bound = null;
  t.c.startBound(e, 'kissHug');
  assert.ok(t.c.bound.requiredClicks <= Math.ceil(base * B.escape.maxMul) + 1, `+50% まで（${base} → ${t.c.bound.requiredClicks}）`);
}
// ---- 封印も、状態の欄に ----
{
  const t = setup();
  t.c.sealHero({ turns: 3 });
  assert.ok(t.c.conditions.entries().some((r) => r.id === 'seal' && r.label === '封印'));
}

// ---- 永続デバフ：ハート 1 つ = step%。端数は満ちる。5 つを超えたら周回 ----
{
  const p = createDefaultSave().persistent;
  addWeakness(p, B, 'bust', 1);
  let it = collectDebuffs(p, B).find((x) => x.weakId === 'bust');
  assert.equal(it.stage, 0, '+1% はハート 0 個');
  assert.ok(it.partial > 0.1 && it.partial < 0.2, '端数が少し満ちる');
  addWeakness(p, B, 'bust', B.weakness.step * 6);
  it = collectDebuffs(p, B).find((x) => x.weakId === 'bust');
  assert.equal(it.lap, 2, '5 つを超えたら ×2');
}
// ---- 専用デバフ：溜まらない・特別な枠・すべてのドレインに数えない ----
{
  const p = createDefaultSave().persistent;
  addWeakness(p, B, 'hipHame', 2);
  addWeakness(p, B, 'hipHame', 2);
  addWeakness(p, B, 'hipHame', 2);
  assert.equal(weakPct(p, 'hipHame'), 40, '一度で 40%。もう溜まらない');
  assert.equal(weakTotal(p), 0, 'すべてのドレインには数えない');
  const list = collectDebuffs(p, B);
  assert.ok(list[0].special && list[0].weakId === 'hipHame', 'いちばん前に、特別な枠');
}
{
  // セクシービームに弱い：ビームの技だけ
  const t = setup();
  addWeakness(t.c.p, B, 'showBeam', 1);
  const beam = t.c.weakDrainMul('bust', { skillId: 'bunnyBeam' });
  const bow = t.c.weakDrainMul('bust', { skillId: 'bunnyBow' });
  assert.ok(beam > bow * 1.7, `ビームだけ、ひどく弱い（${beam.toFixed(2)} / ${bow.toFixed(2)}）`);
}
{
  // こぼれ癖：踏みこぼしが 1 つ多く、必ずこぼれる
  const t = setup();
  const r = Math.random;
  Math.random = () => 0.999;   // ふだんなら、こぼれないくじ
  try {
    assert.equal(spillCount(t.c, 'soleTap').n, 0, 'ふだんは、こぼれないこともある');
    addWeakness(t.c.p, B, 'spillHabit', 1);
    assert.equal(spillCount(t.c, 'soleTap').n, B.girls.soleImp.spill.perHit.soleTap + 1, 'こぼれ癖：必ず・1 つ多く');
  } finally { Math.random = r; }
}
console.log('status rework: ok');
