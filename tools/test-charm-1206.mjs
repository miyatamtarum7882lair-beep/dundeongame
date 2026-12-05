// 2026-12-06：チャームポイントの変更（風紀委員長 口・胸／満員のお姉さん 尻／桃色の聖女 胸・口／まねっこ小悪魔 口・胸）と、
//   まねっこ小悪魔の作り直し（まねっこのしくみを無くし、耳舐め魔法と、胸で見とれさせて口で吸う性能に。技を強く）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { STAGE5_TABLE, STAGE5_SKILL_NUMS } from '../src/data/stage5Girls.js';
import { EAR_LICKERS } from '../src/data/earLickers.js';
import { COMBO_BY_ID2 } from '../src/data/girlCombos.js';
import { STAGE5_TREES } from '../src/data/girlWebs6.js';
import { STAGE5_KITS } from '../src/battle/girls/stage5/index.js';

const WANT = { prefect: ['mouth', 'bust'], crowdOnee: ['hip'], pinkSaint: ['bust', 'mouth'], copyImp: ['mouth', 'bust'] };
for (const [id, parts] of Object.entries(WANT)) {
  assert.deepEqual(charmAttrsOf(id), parts, `${id}：チャームポイント`);
  assert.equal(ENEMIES_BY_ID[id].attr, parts[0], `${id}：主な部位`);
  for (const [sid, , attr] of STAGE5_TABLE[id].skills) {
    assert.ok(parts.includes(attr), `${id} の ${sid}：部位 ${attr} はチャームポイント`);
    assert.equal(SKILL_DEFS[sid]?.attr ?? attr, attr);
  }
  const W = STAGE5_TREES[id];
  assert.ok(W, `${id}：ウェブ`);
  assert.ok(!/脚|足|手の道|全身/.test(Object.values(W.branchNames).join()), `${id}：ウェブの道の名前`);
}

// まねっこ小悪魔：まねっこが無い・耳舐め魔法・強い技
const ci = STAGE5_TABLE.copyImp;
assert.ok(!ci.skills.some((s) => /まね/.test(`${s[1]}${JSON.stringify(s[4] ?? '')}${s[5] ?? ''}`)), 'まねっこの技は無い');
assert.ok(!/まね/.test(ci.sig));
assert.ok(EAR_LICKERS.copyImp, '耳舐め魔法を使う');
assert.ok(EAR_LICKERS.copyImp.lick.mpRate > EAR_LICKERS.nekoMaid.lick.mpRate, '耳舐め魔法も強め');
assert.ok(!COMBO_BY_ID2.hoardCopy.fx.some((f) => f.do === 'copy') && !/まね/.test(COMBO_BY_ID2.hoardCopy.name), '組からも、まねっこを無くした');
assert.ok(!/まね/.test(JSON.stringify(STAGE5_TREES.copyImp)), 'ウェブにも、まねっこは無い');
const avg = (kind) => {
  const ids = Object.entries(STAGE5_TABLE).filter(([g]) => g !== 'copyImp').flatMap(([, g]) => g.skills.filter((s) => s[3] === kind).map((s) => s[0]));
  return ids.reduce((a, id) => a + (STAGE5_SKILL_NUMS[id]?.mpRate ?? 0), 0) / ids.length;
};
for (const kind of ['atk', 'bind', 'big', 'ult', 'center']) {
  const id = ci.skills.find((s) => s[3] === kind)[0];
  assert.ok(STAGE5_SKILL_NUMS[id].mpRate > avg(kind) * 1.15, `${id}：ほかの子の ${kind} より強い（${STAGE5_SKILL_NUMS[id].mpRate} > ${avg(kind).toFixed(3)}）`);
}

// しくみ：胸の技で見とれる → 口の技が強い。耳をなめているあいだも強い
{
  const save = createDefaultSave();
  Object.assign(save.currentRun, { stageId: 'brothel', floor: 2, brothelTop: 10 });
  const exp = new Exploration(B, save);
  exp.combat.on('later', ({ fn }) => fn());
  exp.startFloor(2);
  const c = exp.combat;
  const spot = exp.freeNear(exp.hero.tx, exp.hero.ty);
  const e = exp.spawnEnemy('copyImp', spot.x, spot.y);
  const K = STAGE5_KITS.copyImp;
  assert.ok(!K.weights && !K.climaxStart, 'まねっこの覚え・重みは無い');
  const m0 = K.drainMul.call(c, e, 'ciCopy');
  assert.equal(m0, 1, 'ふだんは そのまま');
  assert.ok(!c.conditions.has('gazeLocked'));
  K.skillHit.call(c, e, { skillId: 'ciMirror' });
  assert.ok(c.conditions.has('gazeLocked'), '胸の技で、見とれる');
  const m1 = K.drainMul.call(c, e, 'ciCopy');
  assert.ok(m1 > 1.2, `見とれているあいだ、口の技が強い（${m1}）`);
  assert.equal(K.drainMul.call(c, e, 'ciHands'), 1, '胸の技は、そのまま');
  c.bmLick = { phase: 'lick', owner: e.id, side: 'R', species: 'copyImp' };
  const m2 = K.drainMul.call(c, e, 'ciWeak');
  assert.ok(m2 > m1 * 1.3, `耳をなめているあいだは、もっと（${m2}）`);
  c.bmLick = null;
}
console.log('charm 1206: ok');
