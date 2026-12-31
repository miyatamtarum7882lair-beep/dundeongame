// File: tools/test-web-laps.mjs
// 2026-11-28：敵のスキルウェブの周回（2 周目・3 周目）。battle/skillTree.js・data/skillTrees.js の lapReward・data/girlWebs4.js の極み
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave, SAVE_VERSION } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_TREES, lapReward } from '../src/data/skillTrees.js';
import { addTreePoints, treeLap, lapsDone, treeEffects, treeMul, webOpenCount, webCfg, treeView, lapStart, treeFlag, stackMul, webPickMul, webSkillMul } from '../src/battle/skillTree.js';
import { migrate } from '../src/core/storage.js';

const L = B.skillTree.laps;
const ONE = B.skillTree.stageNeed.reduce((a, b) => a + b, 0);
const all = (n) => ({ charm: n, cruel: n, tease: n });

// ---- 周の点：2 周目は 1.5 倍、3 周目は 2 倍 ----
assert.equal(L.max, 10, '10 周まで（2026-11-29）');
assert.equal(lapStart(2, B), ONE);
assert.equal(lapStart(3, B), ONE + ONE * L.needMul[1]);

// ---- 周を回る：完全体 → 2 周目 → 3 周目 → 極み ----
{
  const p = createDefaultSave().persistent;
  addTreePoints(p, 'kissBunny', all(ONE), B);
  assert.deepEqual([lapsDone(p, 'kissBunny', B), treeLap(p, 'kissBunny', B)], [1, 2], '完全体で 1 周、いまは 2 周目');
  const open1 = webOpenCount(p, 'kissBunny', B);
  const drain1 = treeMul(p, 'kissBunny', 'drain', B);
  const ev = addTreePoints(p, 'kissBunny', all(ONE * L.needMul[1]), B);
  assert.equal(ev.filter((e) => e.kind === 'treeStage' && e.lap === 2).length, 18, '2 周目のノード（ゾーン 4 × 3 ＋ 外周 2 × 3）');
  assert.equal(ev.filter((e) => e.kind === 'webBridge' && e.lap === 2).length, 3, '2 周目のブリッジ');
  const lap2 = ev.find((e) => e.kind === 'lapComplete');
  assert.ok(lap2 && lap2.lap === 2 && lap2.node.name === '必殺技・改', '2 周目の中央：必殺技・改');
  assert.equal(webOpenCount(p, 'kissBunny', B), open1, '系統の強化・連携は、1 周目のぶんだけ数える');
  assert.ok(treeMul(p, 'kissBunny', 'drain', B) > drain1, '同じノードが、もう一段強くなる');
  assert.ok(treeFlag(p, 'kissBunny', 'lap.kai', B));
  addTreePoints(p, 'kissBunny', all(ONE * L.needMul[2]), B);
  assert.equal(lapsDone(p, 'kissBunny', B), 3);
  assert.equal(treeLap(p, 'kissBunny', B), 4, '3 周目のあとは 4 周目へ（2026-11-29：10 周まで）');
  assert.ok(treeEffects(p, 'kissBunny', B).some((e) => e.kind === 'meterDrain' && e.per === 0.3 && e.max === 5), '3 周目の中央：唇の極み');
  // 4 周目から：上乗せは少し低め（boostLate）・中央は「極み・◯段」
  const d3 = treeMul(p, 'kissBunny', 'drain', B);
  const ev4 = addTreePoints(p, 'kissBunny', all(ONE * L.needMul[3]), B);
  assert.ok(ev4.some((e) => e.kind === 'lapComplete' && e.lap === 4 && e.node.name === '極み・2段'), '4 周目の中央：極み・2段');
  assert.ok(treeMul(p, 'kissBunny', 'drain', B) > d3, '4 周目も強くなる');
  assert.ok(L.boostLate < L.boost, '4 周目からの上乗せは、少し低め');
  addTreePoints(p, 'kissBunny', all(99999), B);
  assert.equal(lapsDone(p, 'kissBunny', B), 10, '10 周で打ち止め');
  assert.equal(addTreePoints(p, 'kissBunny', all(500), B).length, 0, '10 周のあとは、もう進まない');
}

// ---- 1 周目の効果が、周ごとにもう一段（boost 倍ぶん） ----
{
  const p = createDefaultSave().persistent;
  addTreePoints(p, 'kissBunny', all(ONE), B);
  const c1 = webCfg(p, 'kissBunny', B).marksMax;
  addTreePoints(p, 'kissBunny', all(ONE * L.needMul[1]), B);
  assert.equal(webCfg(p, 'kissBunny', B).marksMax, c1 + 1 * L.boost, '唇の跡の上限 +1 → 2 周目で +0.5');
  // 範囲：周回で何度重なっても、遊べる範囲から出ない（背後のバニーの振り向く時間）
  const q = createDefaultSave().persistent;
  addTreePoints(q, 'backBunny', all(ONE + ONE * L.needMul[1] + ONE * L.needMul[2]), B);
  assert.equal(webCfg(q, 'backBunny', B).back.warnSec, 0.8, '振り向く時間は 0.8 秒より短くならない');
}

// ---- 2026-12-31：周の上乗せは、足し合わせる（前は掛け合わせていて、10 周で最大 978 倍。よく育った子ほど、速く育った） ----
{
  const all1 = () => true;
  assert.ok(Math.abs(stackMul([{ value: 2 }, { value: 1.5 }], all1) - 3) < 1e-9, '1 周目どうしは、掛け合わせる');
  assert.ok(Math.abs(stackMul([{ value: 2 }, { value: 1.5, up: true }, { value: 1.5, up: true }], all1) - 4) < 1e-9, '上乗せは、足し合わせて 1 回だけ掛ける');
  assert.ok(stackMul([{ value: 0.5, up: true }, { value: 0.5, up: true }, { value: 0.5, up: true }], all1) > 0, '小さくなる倍率は、0 を下回らない');
  const at = (id, lap) => ({ skillTrees: { [id]: { pts: all(lapStart(lap + 1, B)), complete: true } } });
  for (const id of Object.keys(SKILL_TREES)) {
    for (const [what, f] of [['吸う量', (p) => treeMul(p, id, 'drain', B)], ['絶頂の瞬間', (p) => treeMul(p, id, 'climaxDrain', B)], ['拾って育つ量', (p) => webPickMul(p, id, B)]]) {
      const v = [1, 2, 3, 5, 10].map((lap) => f(at(id, lap)));
      for (let i = 1; i < v.length; i++) assert.ok(v[i] >= v[i - 1], `${id}：${what}は、周を重ねて弱くならない（${v.map((x) => x.toFixed(2)).join(' → ')}）`);
      assert.ok(v[4] <= v[0] * 12, `${id}：${what}が、周を重ねてふくらみすぎない（1 周 ×${v[0].toFixed(2)} → 10 周 ×${v[4].toFixed(1)}）`);
    }
  }
}

// ---- 2 周目「必殺技・改」：必殺技の吸う量・名前・演出 ----
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  const e = exp.spawnEnemy('kissBunny', exp.hero.tx + 1, exp.hero.ty, 30);
  const before = c.webDrainMul(e, 'kbUlt');
  const p0 = c.strikePlan('kbUlt', false, e).power;
  addTreePoints(save.persistent, 'kissBunny', all(ONE + ONE * L.needMul[1]), B);
  assert.ok(Math.abs(c.webDrainMul(e, 'kbUlt') / before - 1.4) < 1e-6 || c.webDrainMul(e, 'kbUlt') > before * 1.39, '必殺技の吸う量 ×1.4');
  assert.match(c.skillLabel('kbUlt', e), /・改$/, '名前に「・改」');
  assert.doesNotMatch(c.skillLabel('kbLick', e), /・改$/, '必殺技でない技には付かない');
  assert.equal(c.strikePlan('kbUlt', false, e).power, Math.min(4, p0 + 1), '演出が一段派手');
}

// ---- 3 周目の極み：どの子も、その子だけ ----
for (const id of ['witchSuccubus', 'kissBunny', 'hypnoSister', 'twinAngel', 'twinDevil', 'meltBunny', 'bigHipBunny', 'pleadBunny', 'backBunny', 'loveBunny', 'pamperOnee', 'shrinkWitch', 'gooGirl', 'clingBunny', 'casinoBunny']) {
  const r = lapReward(id, 3);
  assert.ok(r && /の極み$/.test(r.name) && r.effects.length >= 2, `${id}：${r?.name}`);
}
// 2026-11-28：ステージ 1・2 の子も、その子だけの極み（data/kiwami12.js）。どの極みにも「組み合わせ技 ×1.25」
assert.equal(lapReward('thiefChan', 3).name, 'カモの極み');
for (const id of Object.keys(SKILL_TREES)) {
  const r = lapReward(id, 3);
  assert.ok(/の極み$/.test(r.name), `${id}：${r.name}`);
  assert.ok(r.effects.some((e) => e.kind === 'mul' && e.key === 'combo'), `${id}：極みに組み合わせ技`);
}

// ---- 催眠の極み：「自分から出す」が、1 つの階で 2 回まで ----
{
  const { addHypno } = await import('../src/battle/girls/stage3/hypnoSister.js');
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  const e = exp.spawnEnemy('hypnoSister', exp.hero.tx + 1, exp.hero.ty, 30);
  save.currentRun.hypnoEventCount = { key: c.floorKey(), n: 1 };
  c.setMeter('hypnoSister.hypno', 90);
  assert.equal(addHypno(c, e, 50), 99, '極みが無ければ、1 回まで（99 で止まる）');
  addTreePoints(save.persistent, 'hypnoSister', all(ONE + ONE * L.needMul[1] + ONE * L.needMul[2]), B);
  c.setMeter('hypnoSister.hypno', 90);
  assert.equal(addHypno(c, e, 50), 100, '極み：2 回目も起きる');
}

// ---- 「たまっていくものが多いほど吸う」・必殺技・改も、周の上乗せは足し合わせ（2026-12-31。ここだけ掛け合わせたままで、10 周の子が 40〜50 倍になっていた） ----
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  const c = exp.combat, p = c.p, all10 = lapStart(11, B), late = {};
  const mul = (id, n) => {
    p.skillTrees = { [id]: { pts: all(n), complete: true } };
    for (const x of treeEffects(p, id, B)) if (x.kind === 'meterDrain') c.setMeter(x.meter, x.max ?? 100);
    return c.webDrainMul({ speciesId: id }, 'normalAttack') / webSkillMul(p, id, 'normalAttack', B);
  };
  for (const id of Object.keys(SKILL_TREES)) {
    p.skillTrees = { [id]: { pts: all(all10), complete: true } };
    if (!treeEffects(p, id, B).some((x) => x.kind === 'meterDrain')) continue;
    late[id] = [1, 4, 7, 10].map((k) => mul(id, lapStart(k + 1, B)));
    assert.ok(late[id][3] <= 20, `${id}：10 周で ×${late[id][3].toFixed(1)}`);
    assert.ok(late[id][3] - late[id][2] <= (late[id][2] - late[id][1]) * 1.05 + 1e-6, `${id}：周が進んでも、伸びる幅はふえない`);
  }
  assert.ok(Object.keys(late).length >= 40);
}

// ---- 画面：いまの周と色 ----
{
  const p = createDefaultSave().persistent;
  addTreePoints(p, 'meltBunny', all(ONE + 10), B);
  const v = treeView(p, 'meltBunny', B);
  assert.deepEqual([v.lap, v.lapsDone, v.complete], [2, 1, true], '2 周目。1 周目の完全体はそのまま');
  assert.ok(v.lapColor && v.lapColor !== '#ff2a3d', '2 周目の色');
  assert.ok(v.branches.some((b) => b.nodes.some((n) => n.got)) && v.centerNode?.name === '必殺技・改');
}

// ---- セーブの版 17：前の版で 1 周目を超えて貯まっていた点は、上限までにそろえる ----
{
  const old = createDefaultSave();
  old.version = 16;
  old.persistent.skillTrees = { kissBunny: { pts: { charm: 400, cruel: 20, tease: ONE }, complete: false } };
  const m = migrate(structuredClone(old));
  assert.equal(m.version, SAVE_VERSION);
  assert.deepEqual(m.persistent.skillTrees.kissBunny.pts, { charm: ONE, cruel: 20, tease: ONE }, 'いきなり 2 周目・3 周目にならない');
}

console.log('test-web-laps: ok');
