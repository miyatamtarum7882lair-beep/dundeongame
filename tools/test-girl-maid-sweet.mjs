// File: tools/test-girl-maid-sweet.mjs
// メイドさん（battle/girls/jitoMaid.js）と、甘やかしお姉さん（battle/girls/sweetOnee.js）のしくみ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { DEFEAT_SKILLS } from '../src/data/defeatSkills.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { maidKit, weakAttrOf } from '../src/battle/girls/jitoMaid.js';
import { sweetKit } from '../src/battle/girls/sweetOnee.js';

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
for (const id of ['jitoMaid', 'sweetOnee']) {
  const d = ENEMIES_BY_ID[id];
  assert.ok(d, `${id} がロスターにいる`);
  const tree = SKILL_TREES[id];
  const all = [d.normalSkill, ...d.bindSkills, ...d.skills, ...['charm', 'cruel', 'tease'].flatMap((b) => tree[b]).flatMap((n) => n.effects).filter((x) => x.kind === 'skill').map((x) => x.id)];
  for (const s of all) assert.ok(SKILL_DEFS[s] && B.skills[s] && SKILL_STAGES[s]?.name && DEFEAT_SKILLS[s], `${id}：${s} がそろっている`);
  assert.ok(B.temptation.choiceSkills.includes(d.choiceSkill), `${id} の誘い`);
}
assert.deepEqual(ENEMIES_BY_ID.jitoMaid.sourceAttrs, ['foot', 'bust'], 'メイドさんは足（メイン）と胸');
assert.equal(ENEMIES_BY_ID.sweetOnee.attr, 'hand');

// ---- メイドさん：弱点を記録から読み、観察が進むほど的確に突く ----
{
  const t = setup();
  const p = t.save.persistent;
  assert.equal(weakAttrOf(p), 'foot', '記録が無ければ足');
  p.stats.climaxByAttr = { bust: 3, mouth: 1 };
  assert.equal(weakAttrOf(p), 'bust', 'いちばん多く果てた部位');
  const e = spawn(t, 'jitoMaid', 3);
  const W = B.girls.jitoMaid.watch;
  const before = maidKit.drainMul.call(t.c, e, 'maidReport');   // 胸の技
  t.c.setMeter('jitoMaid.watch', W.aimAt);
  assert.ok(maidKit.drainMul.call(t.c, e, 'maidReport') > before, '観察 2：弱点（胸）の技が強い');
  // 観察 4 から：果てる宣言・焦らし
  const acts = () => [{ skillId: 'maidDeclare', category: 'special', weight: 1 }];
  let a = acts();
  maidKit.weights.call(t.c, e, a, 3);
  assert.equal(a[0].weight, 0, '観察 2 では、まだ宣言しない');
  t.c.setMeter('jitoMaid.watch', W.edgeAt);
  a = acts();
  maidKit.weights.call(t.c, e, a, 3);
  assert.ok(a[0].weight > 0, '観察 4：宣言する');
  assert.ok(maidKit.edgeSecMul.call(t.c, e) > 1, '観察 4：焦らしが長い');
  maidKit.damaged.call(t.c, e, 5);
  assert.equal(t.c.meter('jitoMaid.watch'), W.edgeAt - W.hitDown, '攻撃を当てると、観察が下がる');
  // 膝ぐりぐり：時間がたつほど強い
  t.c.startBound(spawn(t, 'jitoMaid', 1), 'maidKnee');
  const b = t.c.bound.binders[0];
  t.c.bound.elapsed = 0;
  const m1 = maidKit.bindMul.call(t.c, b.unit, b, t.c.bound);
  t.c.bound.elapsed = B.girls.jitoMaid.knee.grindSec;
  const m3 = maidKit.bindMul.call(t.c, b.unit, b, t.c.bound);
  assert.ok(m3 > m1 * 2, '「ぐりぃっ」は「そっと」より、ずっと強い');
}

// ---- 甘やかしお姉さん：安心させて、付け込む ----
{
  const t = setup();
  const e = spawn(t, 'sweetOnee', 1);
  const R = B.girls.sweetOnee.relief;
  const acts = () => [{ skillId: 'sweetDrain', category: 'special', weight: 1 }, { skillId: 'sweetHold', category: 'bind', weight: 1 }];
  let a = acts();
  sweetKit.weights.call(t.c, e, a, 1);
  assert.equal(a[0].weight, 0, '安心していないうちは、甘やかしドレインは来ない');
  assert.ok(a[1].weight < 1, 'はじめは、襲わない');
  sweetKit.skillHit.call(t.c, e, { skillId: 'sweetPat', flags: {}, total: {} });
  assert.equal(t.c.meter('sweetOnee.relief'), R.pat, 'なでられると、安心');
  sweetKit.choice.call(t.c, e, 'sweetRest', 'accept');
  sweetKit.choice.call(t.c, e, 'sweetRest', 'accept');
  sweetKit.choice.call(t.c, e, 'sweetRest', 'accept');
  assert.ok(t.c.meter('sweetOnee.relief') >= R.exploitAt, '受け入れるほど、安心');
  a = acts();
  sweetKit.weights.call(t.c, e, a, 1);
  assert.ok(a[0].weight > 1 && a[1].weight > 1, '安心 80：付け込み');
  assert.ok(sweetKit.drainMul.call(t.c, e, 'sweetDrain') > 1.4, '安心が高いほど、甘やかしドレインが重い（受け入れるのは損しかない）');
  // ほかの子に吸われると、慰めて安心が上がる
  const before = t.c.meter('sweetOnee.relief');
  const other = spawn(t, 'thiefChan', -1);
  t.c.girlOtherHit(other, { skillId: 'thiefPick', flags: {}, total: { mp: 1 } });
  assert.ok(t.c.meter('sweetOnee.relief') > before, 'ほかの子に吸われると、慰められる');
  sweetKit.damaged.call(t.c, e, 5);
  assert.ok(t.c.meter('sweetOnee.relief') < before + 20, '攻撃を当てると、安心が下がる');
}

console.log('girl jitoMaid / sweetOnee: ok');
