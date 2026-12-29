// 女の子のスキルウェブの外周（2026-11-29。data/girlOuter.js・battle/skillTree.js）
//   1 人 6 つ（ゾーンごとに 2 つ・段 6・7）。こぼれ技を覚える／こぼし上手・拾い（まき散らし）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { outerNodes, OUTER_NAMES, spillSkillsOfGirl } from '../src/data/girlOuter.js';
import { layoutFor } from '../src/data/webLayout.js';
import { addTreePoints, webOpenCount, WEB_NODE_TOTAL, lapsDone, treeView, webSpillSkills, webSpillAdd, webPickMul, webPickReach } from '../src/battle/skillTree.js';

const ONE = B.skillTree.stageNeed.reduce((a, b) => a + b, 0);
const all = (n) => ({ charm: n, cruel: n, tease: n });

// ---- データ：ウェブのある子は、みんな外周 6 つ ----
{
  assert.equal(WEB_NODE_TOTAL, 55, 'ノード 28 → 34 → 55（2026-12-20：尖り 9・縁 12）');
  for (const id of Object.keys(SKILL_TREES)) {
    const o = outerNodes(id);
    assert.ok(o && OUTER_NAMES[id], `${id}：外周`);
    const nodes = ['charm', 'cruel', 'tease'].flatMap((z) => o[z]);
    assert.equal(nodes.length, 6, `${id}：6 つ`);
    assert.equal(new Set(nodes.map((n) => n.name)).size, 6, `${id}：名前が重ならない`);
    for (const n of nodes) {
      assert.ok(n.desc && n.effects.length, `${id}：${n.name}`);
      for (const e of n.effects) if (e.skills) for (const s of e.skills) assert.ok(SKILL_DEFS[s], `${id}：${n.name} の技 ${s}`);
    }
    const spill = o.charm[1].effects[0];
    assert.equal(spill.kind, spillSkillsOfGirl(id).length ? 'spillAdd' : 'spillSkill', `${id}：こぼれのノード`);
    assert.equal(o.tease[1].effects[0].kind, 'pickMul', `${id}：拾いのノード`);
    const L = layoutFor(id);
    assert.equal(L.nodes.filter((n) => n.kind === 'outer').length, 6, `${id}：形にも外周 6 つ`);
  }
}

// ---- 開く順：ブリッジ（段 5）の先で、段 6・7。外周まで開くと 1 周 ----
{
  const p = createDefaultSave().persistent;
  addTreePoints(p, 'kissDevil', all(54), B);
  assert.equal(webOpenCount(p, 'kissDevil', B), 37, '段 5 まで：外周は、まだ（28 ＋ 尖り 9。縁は、外周 1 の先）');
  assert.equal(lapsDone(p, 'kissDevil', B), 0, '外周を開くまで、1 周目のまま');
  const ev = addTreePoints(p, 'kissDevil', all(ONE - 54), B);
  assert.equal(ev.filter((e) => e.outer).length, 6, '外周 6 つが開いた知らせ');
  assert.equal(webOpenCount(p, 'kissDevil', B), 55, '55 ぜんぶ');
  assert.equal(lapsDone(p, 'kissDevil', B), 1, '外周まで開いて、1 周');
  const v = treeView(p, 'kissDevil', B);
  assert.ok(v.branches.every((b) => b.outers.length === 2), '画面にも外周');
}

// ---- こぼれ：こぼれ技を持たない子は、技を 1 つ覚える。持つ子は、こぼれる量 +1。拾いは ×1.5・3 マス ----
{
  const p = createDefaultSave().persistent;
  const learn = outerNodes('kissDevil').charm[1].effects[0].skills[0];
  assert.equal(webSpillSkills(p, 'kissDevil', B).has(learn), false);
  addTreePoints(p, 'kissDevil', { charm: 82, tease: 82 }, B);
  assert.ok(webSpillSkills(p, 'kissDevil', B).has(learn), `「${learn}」がこぼれ技になった`);
  assert.ok(Math.abs(webPickMul(p, 'kissDevil', B) - 1.5 * 1.15) < 1e-9, '拾い ×1.5（2026-12-20：縁「拾い上手」×1.15 も）');
  assert.equal(webPickReach(p, 'kissDevil', B), 4, '3 マス（2026-12-20：縁「鼻のきく縁」+1 も）');
  addTreePoints(p, 'soleImp', { charm: 82 }, B);
  assert.equal(webSpillAdd(p, 'soleImp', B), 1, 'あしうら小悪魔：こぼし上手 +1');
}

// ---- 戦闘：覚えたこぼれ技は、我慢 3% まで・必ずこぼれる・予告に（こぼれ）。拾うと ×1.5 で育つ ----
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, startLevel: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  const learn = outerNodes('kissDevil').charm[1].effects[0].skills[0];
  const q = exp.freeNear(exp.hero.tx + 1, exp.hero.ty);
  const e = exp.spawnEnemy('kissDevil', q.x, q.y, 30);
  assert.equal(c.spillSkillOf(e, learn), false, '開くまでは、ふつうの技');
  addTreePoints(save.persistent, 'kissDevil', { charm: 82 }, B);
  assert.equal(c.spillSkillOf(e, learn), true, '開くと、こぼれ技');
  c.hs.mp = c.hs.maxMp;
  const n0 = c.spills().length;
  const rnd = Math.random;
  Math.random = () => 0.5;   // 避けない（避けたら、こぼれないのが正しい）
  try {
    c.useSkill(e, learn, { choiceResolved: true });
    for (let i = 0; i < 400 && (c.director.busy() || c.stage.busy?.()); i++) { c.director.update(0.1); c.stage.update?.(0.1); }
  } finally { Math.random = rnd; }
  assert.ok(c.hs.maxMp - c.hs.mp <= Math.round(c.hs.maxMp * 0.03) * 1.5 + 2, `我慢は 3% まで（-${c.hs.maxMp - c.hs.mp}）`);
  assert.ok(c.spills().length > n0, '必ずこぼれる');
}

console.log('girl outer: ok');
