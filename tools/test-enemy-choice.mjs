import assert from 'node:assert/strict';
import { B as B0 } from '../src/data/balance.js';
// この確認は、どの子の誘いにも選択肢が出る設定で行う（いまは B.temptation.choiceSkills の技だけ）
const B = { ...B0, temptation: { ...B0.temptation, choiceSkills: null } };
import { createDefaultSave } from '../src/data/saveSchema.js';
import { ENEMIES, ENEMIES_BY_ID } from '../src/data/enemies.js';
import { ENEMY_DIALOGUE, choiceFor } from '../src/data/enemyDialogue.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';

// スキルツリーで覚える技も、その子の技
const treeSkills = (id) => { const t = SKILL_TREES[id]; return t ? ['charm', 'cruel', 'tease'].flatMap((b) => t[b] ?? []).flatMap((n) => n.effects ?? []).filter((x) => x.kind === 'skill').map((x) => x.id) : []; };

// 選択肢は各敵ちょうど1技（v6）
for (const [raceId, entry] of Object.entries(ENEMY_DIALOGUE)) {
  const enemy = ENEMIES_BY_ID[raceId];
  assert.ok(enemy, `unknown enemy: ${raceId}`);
  if (!entry.choice) continue;
  // 選択肢を残した技（B.temptation.choiceSkills）だけ、その子が使える。ほかは技の刷新で外した
  if (B0.temptation.choiceSkills && !B0.temptation.choiceSkills.includes(entry.choice.skillId)) continue;
  assert.ok([...enemy.skills, ...enemy.bindSkills, ...treeSkills(raceId)].includes(entry.choice.skillId), `${raceId} cannot use ${entry.choice.skillId}`);
  assert.equal(choiceFor(raceId, entry.choice.skillId), entry.choice);
  assert.equal(choiceFor(raceId, enemy.normalSkill), null);
  if (enemy.choiceSkill) assert.equal(enemy.choiceSkill, entry.choice.skillId);
}
for (const enemy of ENEMIES) {
  if (!enemy.advancedSkill || !enemy.choiceSkill) continue;
  assert.equal(SKILL_DEFS[enemy.advancedSkill].advancedFrom, enemy.bindSkills[0], `${enemy.id}: 上位技の習得条件`);
}

const realRandom = Math.random;
const withRandom = (value, fn) => {
  Math.random = () => value;
  try {
    return fn();
  } finally {
    Math.random = realRandom;
  }
};

function setup(raceId, { walkable = () => true } = {}) {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 2, ty: 2 });
  const enemy = new Unit({ id: 2, kind: 'enemy', speciesId: raceId, name: raceId, tx: 3, ty: 2, level: 1, maxHp: 60 });
  const units = [hero, enemy];
  let refreshed = 0;
  const exp = {
    hero, units, walk: walkable, map: { isWalkable: walkable },
    unitAt: (x, y) => units.find((unit) => unit.tx === x && unit.ty === y) ?? null,
    refresh: () => { refreshed += 1; }
  };
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 20, hpLevel: 20 });   // 吸える経験値がある、ラン途中の主人公
  const combat = new Combat(B, save, exp);
  return { combat, save, hero, enemy, refreshed: () => refreshed };
}

const finishStage = (combat) => {
  for (let i = 0; i < 200 && combat.director.busy(); i++) combat.director.update(0.1);
};
const gauge = (save, id) => save.currentRun.heroStatus.gauges[id] ?? 0;
// 選択肢付きの技を使い、前置き（技名 → 誘惑）が終わって選択肢の画面が出るところまで進める
const offer = (combat, enemy, skillId) => {
  combat.useSkill(enemy, skillId, {});
  assert.ok(combat.choice?.prelude, '選択肢の前に前置きがある');
  let shown = null;
  combat.on('enemyChoiceStart', (info) => { shown = info; });
  finishStage(combat);
  assert.ok(shown, '前置きのあとに選択肢の画面が出る');
};

// 作り直し（docs/rework-plan.md）で子ごとの誘いは外した。選択肢のしくみは、仮の子（胸）の「桃色の吐息」で確かめる
const SKILL = 'thiefPeek';

// 避けるを選ぶと回避判定に上乗せ。成功すれば横へ避ける
{
  const { combat, hero, enemy, refreshed } = setup('thiefChan');
  offer(combat, enemy, SKILL);
  assert.ok(combat.choice);
  withRandom(0, () => combat.resolveChoice('resist'));
  assert.equal(combat.director.busy(), false);
  assert.notDeepEqual([hero.tx, hero.ty], [2, 2]);
  assert.equal(refreshed(), 1);
}

// 回避に失敗すると当たるが、受け入れの強化は付かない
{
  const { combat, enemy } = setup('thiefChan');
  offer(combat, enemy, SKILL);
  withRandom(0.99, () => combat.resolveChoice('resist'));
  assert.equal(combat.director.current.payload.choiceDrainMul, 1);
  finishStage(combat);
}

// 受け入れると、ドレインが強くなり、受け入れた回数が残る。続けて使っても、クールダウン中は選択肢が出ない
{
  const { combat, save, enemy } = setup('thiefChan');
  offer(combat, enemy, SKILL);
  combat.resolveChoice('accept');
  assert.equal(combat.director.current.payload.choiceDrainMul, B.temptation.acceptDrainMul);
  finishStage(combat);
  assert.equal(save.persistent.skillEvolution.thiefChan[SKILL].manual, 1);
  combat.useSkill(enemy, SKILL, {});
  assert.equal(combat.choice, null);
  combat.director.clear();
}

// 時間切れは、受け入れより強く吸われる
{
  const { combat, enemy } = setup('thiefChan');
  offer(combat, enemy, SKILL);
  combat.resolveChoice('timeout');
  assert.equal(combat.director.current.payload.choiceDrainMul, B.temptation.timeoutDrainMul);
  assert.ok(B.temptation.timeoutDrainMul > B.temptation.acceptDrainMul);
  finishStage(combat);
}

console.log('enemy choice: ok');
