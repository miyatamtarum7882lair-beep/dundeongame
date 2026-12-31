// File: tools/test-copies.mjs
// 分身・幻（battle/unitQuery.js の isCopy）：狐の分身・満員のお姉さんの人混み・聖女の幻・舞踏会のおひめさまの分身。
//   前は、もう無い分身の印（decoyOf）だけを見る決まりが残っていて、いまの分身には、どれも効いていなかった（2026-12-31）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { isCopy } from '../src/battle/unitQuery.js';
import { damageTakenMul } from '../src/battle/combatElite.js';
import { spawnFoxClone } from '../src/battle/girls/stage4/foxClones.js';
import { makeClone } from '../src/battle/girls/princess.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { always, awake, room } from './domain-fixture.mjs';

performance.now = () => 1000;
const near = (t, id, dx, dy = 0) => t.exp.spawnEnemy(id, t.cx + dx, t.cx + dy, 30);

{ // 狐の分身：本物だけが、魔性の力・企み・仕掛けを持つ。★ も付かない
  const t = room('oldFox', { half: 5, w: 41 }), { c, e, exp } = t;
  awake(t);
  c.makeElite(e, ['tough']);
  const u = spawnFoxClone(c, e, { hpMul: 0.3 });
  assert.ok(isCopy(u) && !isCopy(e));
  assert.equal(u.elite, null);
  assert.ok(c.webCoreOf(e), '本物は、魔性の力を持つ');
  assert.equal(c.webCoreOf(u), null);
  assert.equal(c.gimmickSkillBlocked(u, 'ofSig'), true, '分身は、得意技を使わない');
  assert.equal(c.gimmickSkillBlocked(e, 'ofSig'), false);
  assert.equal(c.schemeAct(u), false);
  assert.equal(c.synergyOk(u), false);
  assert.equal(c.synergyOk(e), true);
  // HP は、本体の 3 割のまま（硬さを、もう一度掛けない・外さない）
  const hp = u.maxHp;
  assert.equal(hp, Math.round(e.maxHp * 0.3));
  damageTakenMul(c, u);
  assert.equal(u.maxHp, hp);
  // 倒しても、「撃破で魔力」は戻らない。本物なら、戻る
  const run = t.save.currentRun, h = run.hero;
  run.runSkills = { ...(run.runSkills ?? {}), victoryMana: 1 };
  h.maxMana = 100; h.mana = 10;
  u.hp = 0; c.killEnemy(u, 0, 5);
  assert.equal(h.mana, 10, '分身を倒した');
  e.hp = 0; c.killEnemy(e, 0, 5);
  assert.equal(h.mana, 10 + B.runSkills.values.victoryMana, '本物を倒した');
}

{ // 淫魔城：来た子は全員が生まれつきのエリート。分身は、ちがう
  const t = room('bustFox', { half: 5, w: 41 }), { c, exp } = t;
  t.save.currentRun.stageId = 'brothel';
  const e = near(t, 'bustFox', 3);
  assert.ok(e.elite?.native, '本物は ★');
  const u = spawnFoxClone(c, e, {});
  assert.equal(u.elite, null, '分身は、★ でない');
  assert.ok(exp.units.includes(u));
}

{ // 分身に捕まったとき：本体の 6 割。人混みも同じ。おひめさまの分身は、自分の表の強さ
  const t = room('oldFox', { half: 5, w: 41 }), { c, e } = t, h = t.save.currentRun.hero;
  const [real, fox, crowd, hime, again] = always(() => {
    c.startBound(e, 'ofTail', true, {});   // 誘いを挟まず、すぐ捕まる
    const b = c.bound.binders.find((x) => x.unit === e);
    return [{}, { foxCloneOf: 1 }, { crowdOf: 1 }, { clone: true }, {}].map((mark) => {   // 同じ場面で、印だけを付けかえる
      Object.assign(h, { mp: 50000, maxMp: 50000 });
      Object.assign(e, { foxCloneOf: undefined, crowdOf: undefined, clone: undefined }, mark);
      c.binderPulse(b, { ...c.binderPattern(b), minor: true }, 50);   // 端数が効かないよう、長く
      return 50000 - h.mp;
    });
  }, 0.5);
  assert.ok(real > 0 && Math.abs(again / real - 1) < 0.05, `続けて吸っても、同じ量（${real} → ${again}）`);
  const share = (x) => x / ((real + again) / 2), want = B.gimmick.decoyBindDrain;
  assert.ok(Math.abs(share(fox) - want) < 0.04, `狐の分身 ${fox}/${real}`);
  assert.ok(Math.abs(share(crowd) - want) < 0.04, `人混み ${crowd}/${real}`);
  assert.ok(Math.abs(share(hime) - 1) < 0.04, `舞踏会のおひめさまの分身 ${hime}/${real}`);
}

{ // 人混みは、人混みを呼ばない
  const t = room('crowdOnee', { half: 5, w: 41 }), { c, e, exp } = t, kit = GIRL_KITS.crowdOnee;
  const crowd = () => exp.units.filter((u) => u.crowdOf != null);
  kit.skillHit.call(c, e, { skillId: 'coCrowd' });
  const n = crowd().length;
  assert.ok(n > 0 && crowd().every(isCopy));
  kit.skillHit.call(c, crowd()[0], { skillId: 'coCrowd' });
  assert.equal(crowd().length, n);
  const acts = ['coCrowd', 'coBig', 'coRail'].map((skillId) => ({ skillId, weight: 1 }));
  kit.weights.call(c, crowd()[0], acts, 1);
  assert.deepEqual(acts.map((a) => a.weight), [0, 0, 1]);
  e.hp = 0; kit.killed.call(c, e);
  assert.equal(crowd().length, 0, '本体が倒れると、みんな消える');
}

{ // ふつうの階のおひめさまは、分身の姿でも、本人
  const t = room('princess', { half: 5, w: 41 }), { c, e } = t;
  assert.ok(e.fieldClone && !isCopy(e));
  delete e.clone;
  makeClone(B, e, null, { field: false });
  assert.ok(isCopy(e) && !c.synergyOk(e));
}
console.log('分身・幻のテスト：OK');
