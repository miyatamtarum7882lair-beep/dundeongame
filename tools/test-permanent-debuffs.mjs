// 永続デバフ「◯◯に弱い」（data/weaknesses.js・battle/weakness.js・battle/combatWeakness.js・battle/permanentDebuffs.js）
//   果てる・負けるたびに、その果て方・部位の弱さが step%（7%）ずつ増える。上限なし。
//   弱さの % は、その攻めで吸われる量の倍率。step 増えるたびに、すべてのドレインも +globalPer%（1%）
//   負け癖・部位の耐性・蓄積デバフ・重なる堕落・前の癖は外した（docs/debuffs.md）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { Exploration } from '../src/dungeon/exploration.js';
import { WEAKNESSES, CLIMAX_KIND_WEAKNESS } from '../src/data/weaknesses.js';
import { addWeakness, easeWeakness, weakPct, weakMul, globalWeakMul, weakTo, weakStageTo, attrWeakMul } from '../src/battle/weakness.js';
import { listPermanentDebuffs, easePermanentDebuff, erasePermanentDebuff } from '../src/battle/permanentDebuffs.js';
import { collectDebuffs } from '../src/ui/debuffPanel.js';
import { STATUSES, CONDITIONS } from '../src/data/conditioning.js';
import { CLIMAX_KINDS } from '../src/data/climaxKinds.js';

const W = B.weakness;
assert.equal(W.step, 7, '1 回 +7%');
assert.equal(W.globalPer, 1, '7% ごとに、すべてのドレイン +1%');

// ---- 計算 ----
{
  const p = createBasicHeroSave().persistent;
  assert.deepEqual(p.weak, {}, 'はじめは何も無い');
  assert.equal(p.debuffs.loseHabit, undefined, '負け癖は外した');
  assert.deepEqual(CONDITIONS, {}, '蓄積デバフは外した');
  for (let i = 0; i < 3; i++) addWeakness(p, B, 'bust');
  assert.equal(weakPct(p, 'bust'), 21, '付与されるたびに 7% → 14% → 21%');
  assert.ok(Math.abs(weakMul(p, 'bust') - 1.21) < 1e-9, '胸属性の攻めで吸われる量 ×1.21');
  assert.equal(attrWeakMul(p, 'bust'), weakMul(p, 'bust'));
  assert.equal(attrWeakMul(p, 'all'), 1);
  for (let i = 0; i < 30; i++) addWeakness(p, B, 'bust');
  assert.equal(weakPct(p, 'bust'), 231, '上限なし');
  addWeakness(p, B, 'mouth', 3);   // 子ごとの技（スキルウェブ）：少しずつ
  assert.equal(weakPct(p, 'mouth'), 3);
  assert.ok(Math.abs(globalWeakMul(p, B) - (1 + (234 / 7) / 100)) < 1e-9, '弱さの合計 7% ごとに、すべてのドレイン +1%');
  assert.equal(addWeakness(p, B, 'nope'), null);
  // その子への弱さ：チャームポイントの部位と、得意な果て方
  const q = createBasicHeroSave().persistent;
  addWeakness(q, B, 'mouth'); addWeakness(q, B, 'mouth');
  assert.ok(Math.abs(weakTo(q, 'kissDevil') - 1.14) < 1e-9, 'キス小悪魔（唇）への弱さ');
  assert.equal(weakTo(q, 'peachGal'), 1, 'ももちゃん（お尻）には弱くない');
  assert.equal(weakStageTo(q, 'kissDevil', B), 2, '7% ごとに 1 段');
  addWeakness(q, B, 'finisher');   // キス小悪魔の得意な果て方：必殺技
  assert.ok(weakTo(q, 'kissDevil') > 1.14);
  // 浅くする・消す
  assert.ok(easeWeakness(q, 'mouth', 7));
  assert.equal(weakPct(q, 'mouth'), 7);
  assert.ok(easeWeakness(q, 'mouth', Infinity));
  assert.equal(q.weak.mouth, undefined);
  assert.equal(easeWeakness(q, 'mouth', 7), false);
}

// ---- 果て方の表：すべての果て方の弱さがある ----
for (const [kind, id] of Object.entries(CLIMAX_KIND_WEAKNESS)) {
  assert.ok(CLIMAX_KINDS[kind], `果て方 ${kind}`);
  assert.ok(WEAKNESSES[id], `弱さ ${id}`);
}
assert.deepEqual([...new Set(Object.values(CLIMAX_KIND_WEAKNESS))].sort(), ['afterglow', 'count', 'crowd', 'edge', 'finisher', 'gaze', 'tempt', 'trap'].sort(), '果て方の弱さは 8 つ');

// ---- 台帳と欄 ----
{
  const p = createBasicHeroSave().persistent;
  p.weak = { hip: 14, edge: 7 };
  const list = listPermanentDebuffs(p, B);
  assert.deepEqual(list.map((e) => e.id), ['weak:hip', 'weak:edge'], '大きい順');
  assert.equal(list[0].stage, 2);
  assert.ok(list.every((e) => e.erasable));
  const panel = collectDebuffs(p, { ...B, debuffPanel: { ...B.debuffPanel, maxRows: Infinity } });
  assert.ok(panel.find((d) => d.id === 'weak:hip').label.includes('お尻に弱い +14%'));
  assert.ok(panel.find((d) => d.id === 'weakAll'), 'すべてのドレインの倍率も出る');
  assert.ok(easePermanentDebuff(p, B, 'weak:hip'));
  assert.equal(p.weak.hip, 7, '1 段 = 7%');
  assert.equal(easePermanentDebuff(p, B, 'weakAll'), false, '合計の行は消せない');
  for (const e of listPermanentDebuffs(p, B)) assert.ok(erasePermanentDebuff(p, B, e.id));
  assert.deepEqual(p.weak, {});
}

// ---- 戦闘：果てると付く・吸われる量が増える ----
function setup() {
  const save = createBasicHeroSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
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
{
  // 拘束で果てた：部位の弱さだけ（拘束で果てる、に付く果て方の弱さは無い）
  const t = setup();
  const e = t.exp.spawnEnemy('peachGal', t.hero.tx + 1, t.hero.ty, 10);
  t.c.startBound(e, 'peachCushion', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  assert.ok(t.c.climax.tryStart({ bound: true, mp: 0 }));
  assert.equal(t.c.climaxKind.kind, 'bind');
  // 2026-12-04：絶頂のドレインごとにも、その部位の弱さが少し（balance.climaxDrain.weakPct。テストでは later がすぐ動くので、絶頂の瞬間の吸い上げの分が乗る）
  assert.deepEqual(Object.keys(t.save.persistent.weak), ['hip'], 'お尻の子に拘束されて果てた：お尻だけ');
  assert.ok(t.save.persistent.weak.hip >= 7 && t.save.persistent.weak.hip <= 7 + B.climaxDrain.weakPct * 3 + 1e-9, `お尻に弱い +7%（と、吸われた分 ${t.save.persistent.weak.hip}）`);
  assert.ok(!t.logs.some((l) => l.kind === 'weaknessUp'), '溜めのあいだは、まだ見せない');
  t.c.climax.update(B.climax.chargeSec + 0.1);   // 弾けた瞬間に
  assert.ok(t.logs.some((l) => l.kind === 'weaknessUp'));
}
{
  // 二人に拘束されて果てた：囲まれると弱い ＋ 二人の部位
  const t = setup();
  const a = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10);
  const b = t.exp.spawnEnemy('jitoMaid', t.hero.tx - 1, t.hero.ty, 10);
  t.c.startBound(a, 'kissHug', true, { answer: 'resist', drainMul: 1 });
  t.c.addBinder?.(b, 'maidKnee') ?? t.c.bound.binders.push({ unit: b, skillId: 'maidKnee', attr: 'foot' });
  t.c.hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  assert.equal(t.c.climaxKind.kind, 'bind', '二人なら、果て方は「拘束で果てる」');
  const w = t.save.persistent.weak;
  assert.equal(w.crowd, 7);
  // 部位は +7% と、絶頂の吸い上げの分（balance.climaxDrain.weakPct）
  const near7 = (v) => v >= 7 && v <= 7 + B.climaxDrain.weakPct * 3 + 1e-9;
  assert.ok(near7(w.mouth), `唇に弱い ${w.mouth}`);
  assert.ok(near7(w.foot), `足に弱い ${w.foot}`);
}
{
  // 吸われる量：部位の弱さ・場面の弱さ・すべてのドレイン
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10);
  assert.equal(t.c.weakDrainMul('mouth'), 1, '弱さが無ければ ×1');
  t.save.persistent.weak = { mouth: 21, crowd: 70 };
  const g = 1 + (91 / 7) / 100;
  assert.ok(Math.abs(t.c.weakDrainMul('mouth') - 1.21 * g) < 1e-9, '唇の攻め ×1.21 × すべてのドレイン');
  assert.ok(Math.abs(t.c.weakDrainMul('bust') - g) < 1e-9, 'ほかの部位は、すべてのドレインだけ');
  t.c.startBound(e, 'kissHug', true, { answer: 'resist', drainMul: 1 });
  assert.ok(Math.abs(t.c.weakDrainMul('mouth') - 1.21 * g) < 1e-9, '一人の拘束では、囲まれていない');
  t.c.bound.binders.push({ unit: t.exp.spawnEnemy('thiefChan', t.hero.tx - 1, t.hero.ty, 10), skillId: 'thiefBackHold', attr: 'bust' });
  assert.ok(Math.abs(t.c.weakDrainMul('mouth') - 1.21 * 1.7 * g) < 1e-9, '二人に拘束されると ×1.7（囲まれると弱い 70%）');
  // 経験値のドレインにも効く
  t.c.bound = null;
  t.save.persistent.weak = {};
  t.c.hs.exp = 1e9;
  t.c.drainAttr = 'mouth';
  const r0 = t.c.drainHeroExp(0.2);
  t.save.persistent.weak = { mouth: 70 };
  const r1 = t.c.drainHeroExp(0.2);
  t.c.drainAttr = null;
  const expect = 1.7 * (1 + 10 / 100);
  assert.ok(Math.abs(r1.lost / r0.lost - expect) < 0.02, `経験値も ×\${expect}（\${r1.lost} / \${r0.lost}）`);
}
{
  // 負けた：とどめの部位。あきらめて身を任せたなら、誘いにも
  const t = setup();
  t.c.defeated = { raceId: 'sweetOnee', skillId: 'sweetHold', attr: 'hand', name: '甘やかしお姉さん' };
  t.save.currentRun.gaveUp = true;
  t.c.finalizeDefeat();
  assert.equal(t.save.persistent.weak.hand, 7);
  assert.equal(t.save.persistent.weak.tempt, 7);
}

// ---- 状態異常：どこからも付かない 14 種は外した ----
for (const id of ['backExposed', 'bitten', 'corrupted', 'exposed', 'falseBlessing', 'flinch', 'flowerMark', 'hesitant', 'marked', 'oshi', 'preyMarked', 'treated', 'vowed', 'whipped']) {
  assert.equal(STATUSES[id], undefined, `${id} は外した`);
}

console.log('permanent debuffs (weakness): ok');
