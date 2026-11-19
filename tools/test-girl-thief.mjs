// File: tools/test-girl-thief.mjs
// シーフちゃん（docs/girls/thiefChan.md・battle/girls/thiefChan.js）のしくみ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { DEFEAT_SKILLS } from '../src/data/defeatSkills.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { addTreePoints, treeFlag, awakenLevel, treeSkillsOf } from '../src/battle/skillTree.js';
import { thiefKit } from '../src/battle/girls/thiefChan.js';

const T = B.girls.thiefChan;

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;   // 模擬戦ではない（ツリーが育つ）
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const near = (t, dx = 1, dy = 0) => {
  const e = t.exp.spawnEnemy('thiefChan', t.hero.tx + dx, t.hero.ty + dy, 30);
  e.setDir(t.hero.tx - e.tx, t.hero.ty - e.ty);
  return e;
};
const kamo = (c) => c.meter('thiefChan.kamo');

// ---- データがそろっている ----
{
  const d = ENEMIES_BY_ID.thiefChan;
  assert.ok(d, '敵ロスターにいる');
  assert.deepEqual(d.sourceAttrs, ['bust', 'mouth'], 'チャームポイントは胸（メイン）と口');
  for (const id of [d.normalSkill, ...d.bindSkills, ...d.skills, 'thiefShadow', 'thiefUltHold', 'thiefUltHeart']) {
    assert.ok(SKILL_DEFS[id], `${id} の技がある`);
    assert.ok(B.skills[id], `${id} の数値がある`);
    assert.ok(SKILL_STAGES[id]?.name, `${id} の名前がある`);
    assert.ok(DEFEAT_SKILLS[id], `${id} が「負けた技」に記録できる`);
  }
  assert.ok(B.temptation.choiceSkills.includes(d.choiceSkill), '誘いの技');
  assert.equal(ENEMY_DIALOGUE.thiefChan.choice.skillId, d.choiceSkill);
  assert.ok(B.fence.thieves.includes('thiefChan'), '盗んだ物を持ったまま（倒せば取り返せる）');
  const tree = SKILL_TREES.thiefChan;
  assert.deepEqual(tree.favorite, ['selfAccept', 'showTouch']);
  for (const b of ['charm', 'cruel', 'tease']) assert.equal(tree[b].length, 5, `${b} は 5 段`);
  assert.equal(tree.branchNames.cruel, '背中の道');
}

// ---- カモ度：上がる・下がる・100 で固定 ----
{
  const t = setup();
  const e = near(t);
  thiefKit.choice.call(t.c, e, 'thiefPeek', 'accept');
  assert.equal(kamo(t.c), T.kamo.gain.accept, '受け入れると上がる');
  thiefKit.choice.call(t.c, e, 'thiefPeek', 'resist');
  assert.equal(kamo(t.c), T.kamo.gain.accept - T.kamo.lose.resist, '断ると下がる');
  // 吸う量が増える
  t.c.setMeter('thiefChan.kamo', 0);
  const before = thiefKit.drainMul.call(t.c, e, 'thiefPick');
  t.c.setMeter('thiefChan.kamo', 99);
  thiefKit.choice.call(t.c, e, 'thiefPeek', 'accept');
  assert.equal(kamo(t.c), 100);
  assert.equal(t.c.meter('thiefChan.kamoLock'), 1, '100 でカモ確定');
  assert.ok(t.logs.some((l) => l.kind === 'girlNote'), 'カモ確定のログ');
  thiefKit.choice.call(t.c, e, 'thiefPeek', 'resist');
  thiefKit.killed.call(t.c, e);
  assert.equal(kamo(t.c), 100, 'カモ確定のあとは、もう下がらない');
  assert.ok(thiefKit.drainMul.call(t.c, e, 'thiefPick') > before * (1 + T.kamo.drainMax) * 0.99, 'カモ度 100 で、吸う量 +30%');
  // 「カモくん」
  assert.equal(thiefKit.voice.call(t.c, e, 'おにーさん、ひとり？'), 'カモくん、ひとり？');
}

// ---- カモの道（ウェブの固有ゾーン）：上がりやすく・下がりにくく・早く確定・カモほど吸う ----
{
  const t = setup();
  const e = near(t);
  const p = t.save.persistent;
  assert.equal(t.c.meter('thiefChan.vault'), 0, '胸元の金庫は無くなった');
  thiefKit.skillHit.call(t.c, e, { skillId: 'thiefKiss', flags: {}, total: { mp: 1, exp: 0 } });
  const k0 = kamo(t.c);
  t.c.setMeter('thiefChan.kamo', 0);
  t.save.currentRun.thiefLastHit = null;   // 同じ手に続けて、は数えない
  addTreePoints(p, 'thiefChan', { tease: 3 }, B);   // カモの目利き
  thiefKit.skillHit.call(t.c, e, { skillId: 'thiefKiss', flags: {}, total: { mp: 1, exp: 0 } });
  assert.ok(Math.abs(kamo(t.c) - k0 * T.kamo.fastMul) < 1e-9, 'カモの目利き：上がり方 ×1.5');
  // いいカモ発見：80 で確定
  addTreePoints(p, 'thiefChan', { tease: 20 }, B);
  t.c.setMeter('thiefChan.kamo', T.kamo.earlyLockAt - 1);
  thiefKit.choice.call(t.c, e, 'thiefPeek', 'accept');
  assert.ok(t.c.meter('thiefChan.kamoLock'), 'カモ度 80 で確定');
  // カモの搾り方：カモ度が高いほど吸う量が増える
  const q = setup();
  const qe = near(q);
  q.c.setMeter('thiefChan.kamo', 100);
  const m0 = thiefKit.drainMul.call(q.c, qe, 'thiefPick');
  addTreePoints(q.save.persistent, 'thiefChan', { tease: 40 }, B);
  assert.ok(Math.abs(thiefKit.drainMul.call(q.c, qe, 'thiefPick') / m0 - (1 + T.kamo.squeezeMax)) < 1e-9, 'カモの搾り方：カモ度 100 で +30%');
}

// ---- 背面ホールド：いつも背後から。脱力で 3 段に進む ----
{
  const t = setup();
  const e = near(t, 1, 0);
  t.hero.setDir?.(1, 0);   // 彼女のほうを向いていても
  t.c.startBound(e, 'thiefBackHold');
  assert.ok(t.c.bound, '捕まった');
  assert.equal(t.c.bound.isBackBind, true, '背面ホールドは、いつも背後から');
  const b = t.c.bound.binders[0];
  t.c.bound.surrenderRate = 0;
  const m1 = thiefKit.bindMul.call(t.c, e, b, t.c.bound);
  t.c.bound.surrenderRate = T.hold.phase3;
  b.thiefBeat = 0;
  const m3 = thiefKit.bindMul.call(t.c, e, b, t.c.bound);
  assert.ok(m3 > m1 * 1.5, '「出させる」は「ぎゅっ」よりずっと強い');
  // 身を任せる：脱力が速く溜まり、カモ度が上がる
  t.c.bound.surrenderRate = 0;
  t.c.bound.pressing = true;
  thiefKit.bindSecond.call(t.c, e, b, t.c.bound);
  assert.ok(t.c.bound.surrenderRate >= T.hold.pressSurrenderPerSec, '身を任せると、脱力が溜まる');
  assert.ok(kamo(t.c) > 0, '身を任せると、カモ度が上がる');
}

// ---- スキルウェブ：ゾーンでしくみが開く。透明化はブリッジ（離れると消え、1 マスまで近づくと現れる） ----
{
  const t = setup();
  const p = t.save.persistent;
  assert.equal(awakenLevel(p, 'thiefChan', B), 0);
  addTreePoints(p, 'thiefChan', { cruel: 3 }, B);
  assert.ok(treeSkillsOf(p, 'thiefChan', B).includes('thiefShadow'), '背中の道 1 つ目：忍び足の背後取りを覚える');
  assert.equal(awakenLevel(p, 'thiefChan', B), 1);
  addTreePoints(p, 'thiefChan', { tease: 60 }, B);
  assert.equal(treeFlag(p, 'thiefChan', 'thief.cloak', B), false, 'カモの道が伸びきっても、チャームポイントが伸びるまでは透明化しない');
  addTreePoints(p, 'thiefChan', { charm: 60 }, B);
  assert.ok(treeFlag(p, 'thiefChan', 'thief.cloak', B), 'ブリッジ「ないしょの透明化」');
  assert.ok(!treeSkillsOf(p, 'thiefChan', B).includes('thiefUltHold'), 'チャームポイント × 系統 のブリッジは、系統が伸びるまで開かない');
  assert.ok(!treeSkillsOf(p, 'thiefChan', B).includes('thiefUltHeart'), '中央の技は、まだ');
  // 離れると消える（オーラも出さない）
  const e = near(t, T.cloak.hideDist, 0);
  thiefKit.turnEnd.call(t.c);
  assert.equal(e.cloaked, true, '離れていると、姿を消す');
  // 1 マスまで近づくと現れる
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  thiefKit.turnEnd.call(t.c);
  assert.equal(e.cloaked, false, '1 マスまで近づくと、姿を現す');
  e.moveTo(t.hero.tx + T.cloak.hideDist, t.hero.ty);
  thiefKit.turnEnd.call(t.c);
  assert.equal(e.cloaked, true, '離れると、また消える');
  thiefKit.damaged.call(t.c, e, 5);
  assert.equal(e.cloaked, false, '攻撃が当たると、姿を現す');
  // 中央：大怪盗のハート泥棒
  addTreePoints(p, 'thiefChan', { cruel: 60 }, B);
  assert.ok(treeSkillsOf(p, 'thiefChan', B).includes('thiefUltHeart'), '中央：新しい技「大怪盗のハート泥棒」');
  assert.ok(treeFlag(p, 'thiefChan', 'thief.ai', B), 'ブリッジ「隙うかがい」');
  assert.ok(treeSkillsOf(p, 'thiefChan', B).includes('thiefUltHold'), 'ブリッジ「全搾りの背面ホールド」');
}

// ---- 盗んだら離れる（目覚め 0〜1） ----
{
  const t = setup();
  const e = near(t);
  thiefKit.skillHit.call(t.c, e, { skillId: 'thiefPick', flags: {}, total: { mp: 1, exp: 0 } });
  assert.ok((e.thiefFleeUntil ?? -1) > t.exp.turnCount, '盗んだら、しばらく離れる');
  const before = { x: e.tx, y: e.ty };
  assert.equal(thiefKit.act.call(t.c, e), true, 'その番は、離れるだけ');
  assert.ok(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) >= Math.max(Math.abs(before.x - t.hero.tx), Math.abs(before.y - t.hero.ty)), '主人公から離れる');
}

console.log('girl thiefChan: ok');
