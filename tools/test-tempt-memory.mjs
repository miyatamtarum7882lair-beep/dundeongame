// 迷ったら負け（前置きの間に動けば振り払える）・体が覚える（受け入れた子ほどしつこく、振り払われ続けた子はすねる）
import assert from 'node:assert/strict';
import { B as B0 } from '../src/data/balance.js';
// この確認は、どの子の誘いにも選択肢が出る設定で行う（いまは B.temptation.choiceSkills の技だけ）
const B = { ...B0, temptation: { ...B0.temptation, choiceSkills: null } };
import { createDefaultSave } from '../src/data/saveSchema.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';

const RACE = 'sakuraEnchantress';
const SKILL = ENEMIES_BY_ID[RACE].choiceSkill;
const M = B.temptation.memory;

function setup() {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 2, ty: 2 });
  const enemy = new Unit({ id: 2, kind: 'enemy', speciesId: RACE, name: '見返りの妖女', tx: 3, ty: 2, level: 1, maxHp: 60 });
  const units = [hero, enemy];
  const walk = () => true;
  const exp = {
    hero, units, walk, map: { isWalkable: walk },
    unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null,
    refresh: () => {}
  };
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000 });
  const combat = new Combat(B, save, exp);
  const logs = [];
  combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { combat, save, enemy, logs };
}
const finishStage = (combat) => {
  for (let i = 0; i < 300 && combat.director.busy(); i++) combat.director.update(0.1);
};
const runPrelude = (combat) => {
  for (let i = 0; i < 100 && combat.choice?.prelude; i++) combat.director.update(0.1);
};
const startTempt = (t) => {
  t.enemy.choiceCooldown = 0;
  t.combat.stage.end?.('choice');
  t.combat.useSkill(t.enemy, SKILL, {});
  assert.ok(t.combat.choice?.prelude, '前置きが始まる');
};

// 迷ったら負け：前置きの間に動けば、選択肢の画面を出さずに振り払う
{
  const t = setup();
  let shown = false;
  t.combat.on('enemyChoiceStart', () => { shown = true; });
  startTempt(t);
  t.combat.director.update(0.5);
  assert.equal(t.combat.quickResist(), true);
  assert.equal(t.combat.choice, null, '選択肢は終わる');
  finishStage(t.combat);
  assert.equal(shown, false, '選択肢の画面は出ない');
  assert.ok(t.logs.some((l) => l.kind === 'choiceShrugged'));
  assert.equal(t.combat.temptMemory(RACE).refuse, 1, '振り払ったと覚える');
  assert.equal(t.combat.quickResist(), false, '前置きでなければ何もしない');
}

// 前置きの間に移動したら、その方向へ 1 歩離れて、技は撃たれない（MP も減らない）
{
  const t = setup();
  const hero = t.combat.exp.hero;
  const mp = t.combat.hs.mp;
  startTempt(t);
  t.combat.director.update(0.5);
  assert.equal(t.combat.quickResist('left'), true);
  finishStage(t.combat);
  assert.deepEqual([hero.tx, hero.ty], [1, 2], '左へ 1 歩離れた');
  assert.equal(t.combat.hs.mp, mp, '技は撃たれず、MP は減らない');
  assert.equal(t.combat.choice, null);
  assert.equal(t.combat.director.busy(), false, '演出は残らない');
}

// 手が止まったら（前置きが終わったら）、選択肢の画面が開く
{
  const t = setup();
  let shown = null;
  t.combat.on('enemyChoiceStart', (info) => { shown = info; });
  startTempt(t);
  runPrelude(t.combat);
  assert.ok(shown, '選択肢の画面が開く');
  assert.equal(t.combat.quickResist(), false, '画面が開いたあとは、画面で選ぶ');
}

// 体が覚える：受け入れた子は、早く・しつこく・見透かす台詞で誘ってくる
{
  const t = setup();
  const base = t.combat.temptWeightMul(RACE);
  assert.equal(base, 1);
  let shown = null;
  t.combat.on('enemyChoiceStart', (info) => { shown = info; });
  startTempt(t);
  const firstIntro = t.combat.choice.info.choice.intro;
  runPrelude(t.combat);
  t.combat.resolveChoice('accept');
  finishStage(t.combat);
  assert.equal(t.combat.temptMemory(RACE).accept, 1);
  assert.ok(t.combat.temptWeightMul(RACE) > 1, '誘いの技の重みが上がる');
  // 次の誘いは早い（cooldown が短い）・台詞が変わる
  t.combat.stage.end?.('choice');
  t.enemy.choiceCooldown = 0;
  shown = null;
  t.combat.useSkill(t.enemy, SKILL, {});
  assert.ok(t.combat.choice?.prelude);
  assert.equal(t.enemy.choiceCooldown, Math.max(1, Math.round(B.temptation.cooldownTurns * M.acceptCooldownMul)), '次の誘いまでが短い');
  assert.notEqual(t.combat.choice.info.choice.intro, firstIntro, '迷いを見透かす台詞に変わる');
  // しつこさには上限がある
  t.combat.temptMemory(RACE).accept = 99;
  assert.equal(t.combat.temptWeightMul(RACE), 1 + M.weightPerAccept * M.maxStack);
}

// 一度も受け入れずに振り払われ続けた子は、すねて、もう誘ってこない
{
  const t = setup();
  for (let i = 0; i < M.sulkAfter; i++) {
    startTempt(t);
    t.combat.director.update(0.5);
    t.combat.quickResist();
    finishStage(t.combat);
  }
  const mem = t.combat.temptMemory(RACE);
  assert.equal(mem.sulk, true, 'すねる');
  assert.ok(t.logs.some((l) => l.kind === 'temptSulk'));
  t.enemy.choiceCooldown = 0;
  t.combat.stage.end?.('choice');
  assert.equal(t.combat.offerChoice(t.enemy, SKILL, () => {}), false, 'もう誘ってこない');
  assert.equal(t.combat.temptWeightMul(RACE), 1);
  // 冒険が変われば、覚えていない
  t.save.currentRun.temptMemory = {};
  assert.equal(t.combat.temptMemory(RACE).sulk, false);
}

// 一度でも受け入れた子は、何度振り払っても、すねない
{
  const t = setup();
  t.combat.temptMemory(RACE).accept = 1;
  for (let i = 0; i < M.sulkAfter + 2; i++) t.combat.rememberTempt(t.enemy, 'resist');
  assert.equal(t.combat.temptMemory(RACE).sulk, false);
}

console.log('tempt memory / shrug: ok');
