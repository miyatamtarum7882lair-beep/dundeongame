// File: tools/test-girl-kiss-peach.mjs
// キス小悪魔（battle/girls/kissDevil.js）と、ももちゃん（battle/girls/peachGal.js）のしくみ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { DEFEAT_SKILLS } from '../src/data/defeatSkills.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { addTreePoints, treeSkillsOf } from '../src/battle/skillTree.js';
import { kissKit } from '../src/battle/girls/kissDevil.js';
import { peachKit } from '../src/battle/girls/peachGal.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const spawn = (t, id, dx, dy = 0) => {
  const e = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
  e.setDir(t.hero.tx - e.tx, t.hero.ty - e.ty);
  return e;
};

// ---- データ ----
for (const id of ['kissDevil', 'peachGal']) {
  const d = ENEMIES_BY_ID[id];
  assert.ok(d, `${id} がロスターにいる`);
  const tree = SKILL_TREES[id];
  const all = [d.normalSkill, ...d.bindSkills, ...d.skills, ...['charm', 'cruel', 'tease'].flatMap((b) => tree[b]).flatMap((n) => n.effects).filter((x) => x.kind === 'skill').map((x) => x.id)];
  for (const s of all) {
    assert.ok(SKILL_DEFS[s] && B.skills[s] && SKILL_STAGES[s]?.name && DEFEAT_SKILLS[s], `${id}：${s} がそろっている`);
  }
  assert.ok(B.temptation.choiceSkills.includes(d.choiceSkill), `${id} の誘い`);
}
assert.equal(ENEMIES_BY_ID.kissDevil.attr, 'mouth');
assert.equal(ENEMIES_BY_ID.peachGal.attr, 'hip');

// ---- キス小悪魔：印が溜まると動けなくなり、そこにバキュームキス ----
{
  const t = setup();
  const e = spawn(t, 'kissDevil', 3);
  const M = B.girls.kissDevil.mark;
  const hit = (skillId) => kissKit.skillHit.call(t.c, e, { skillId, flags: {}, total: { mp: 1 } });
  // 動けないうちは、バキュームキスは使わない
  const acts = () => [{ skillId: 'kissVacuum', category: 'special', weight: 1 }, { skillId: 'kissTriple', category: 'special', weight: 1 }];
  let a = acts();
  kissKit.weights.call(t.c, e, a, 1);
  assert.equal(a[0].weight, 0, '動ける主人公には、バキュームキスは使わない');
  for (let i = 0; i < M.pinAt; i++) hit('kissPeck');
  assert.equal(t.c.meter('kissDevil.mark'), M.pinAt, 'キスが当たるたびに印');
  assert.ok(t.c.conditions.has('pinned'), '印 5 で、動けない');
  a = acts();
  kissKit.weights.call(t.c, e, a, 1);
  assert.ok(a[0].weight > a[1].weight * 5, '動けないところに、バキュームキス');
  assert.ok(kissKit.drainMul.call(t.c, e, 'kissVacuum') > 1.3, '印が多いほど強い');
  hit('kissVacuum');
  assert.equal(t.c.meter('kissDevil.mark'), M.afterPin, '吸い終わると、印は戻る');
  assert.ok(!t.c.conditions.has('pinned'));
  // 彼女に攻撃を当てると減る
  kissKit.damaged.call(t.c, e, 5);
  assert.equal(t.c.meter('kissDevil.mark'), M.afterPin - M.hitDown);
  // 印 3：視線が、彼女に固定される
  t.c.setMeter('kissDevil.mark', 3);
  t.save.currentRun.kissLastMark = t.exp.turnCount;
  t.hero.setDir(-1, 0);
  kissKit.turnEnd.call(t.c);
  assert.equal(t.hero.dir.dx, 1, '印 3 で、彼女のほうを向かされる');
  // ウェブで、くちびるの檻（印の道の 4 つ目）
  addTreePoints(t.save.persistent, 'kissDevil', { tease: 40 }, B);
  assert.ok(treeSkillsOf(t.save.persistent, 'kissDevil', B).includes('kissPrison'));
  // 取り囲みキス（ブリッジ：小悪魔 × 印）：印が少ないうちは離れる
  addTreePoints(t.save.persistent, 'kissDevil', { cruel: 60, tease: 60 }, B);
  t.c.setMeter('kissDevil.mark', 0);
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  const before = Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty));
  assert.equal(before, 1);
  assert.ok(kissKit.act.call(t.c, e), '印が少ないうちは、離れる');
  assert.ok(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) > before);
  // くちびるの女王（ブリッジ：印 × くちびる）：印が 6 まで
  addTreePoints(t.save.persistent, 'kissDevil', { charm: 60 }, B);
  t.c.setMeter('kissDevil.mark', 9);
  assert.ok(B.girls.kissDevil.mark.maxComplete === 6);
}

// ---- ももちゃん：もやの中で、とろけが溜まる。仲良し度で「ダーリン」 ----
{
  const t = setup();
  const e = spawn(t, 'peachGal', 2);
  const A = B.girls.peachGal.aura;
  peachKit.turnEnd.call(t.c);
  assert.equal(t.c.meter('peachGal.melt'), A.gain, 'もやの中で、とろけが溜まる');
  e.moveTo(t.hero.tx + 6, t.hero.ty);
  peachKit.turnEnd.call(t.c);
  assert.equal(t.c.meter('peachGal.melt'), 0, 'もやの外へ出ると、減る');
  const d0 = peachKit.drainMul.call(t.c, e, 'peachRub');
  peachKit.choice.call(t.c, e, 'peachBeg', 'accept');
  peachKit.choice.call(t.c, e, 'peachBeg', 'accept');
  peachKit.choice.call(t.c, e, 'peachBeg', 'accept');
  peachKit.choice.call(t.c, e, 'peachBeg', 'accept');
  assert.ok(t.c.meter('peachGal.friend') >= B.girls.peachGal.friend.callAt, '受け入れるほど、仲良し度');
  assert.ok(peachKit.drainMul.call(t.c, e, 'peachRub') > d0, '仲良し度・とろけで、吸う量が増える（受け入れるのは損しかない）');
  assert.equal(peachKit.voice.call(t.c, e, 'おにーさん、遊ぼ？'), 'ダーリン、遊ぼ？');
  peachKit.killed.call(t.c, e);
  assert.ok(t.c.meter('peachGal.friend') < 60, '倒すと下がる');
  // あきらめると、ツリーの点が 2 倍
  assert.deepEqual(SKILL_TREES.peachGal.points.giveUp, { charm: B.skillTree.defeat.giveUp.charm * 2 });
}

console.log('girl kissDevil / peachGal: ok');
