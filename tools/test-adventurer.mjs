// 冒険者（味方の NPC）：女の子には無力。見えているときに捕まると、リアルタイムで吸われる（離れても・主人公が拘束されても続く）。
// 逃げる・追いつかれたら殴る・付いてくる。吸っている子に攻撃すると放させられる。吸い尽くされると、男は去り、女の子は堕ちて敵になる。
// 見入ると速く吸われる。堕ちた女の子は固有の技と、特別な能力（元・冒険者＋堕天の祝福／ファンサービス／狩猟本能）を持つ。
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ADVENTURERS, ADVENTURERS_BY_ID } from '../src/data/adventurers.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { DEFEAT_SKILLS } from '../src/data/defeatSkills.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { CONDITIONS, STATUSES } from '../src/data/conditioning.js';
import { ULTIMATE_BY_RACE } from '../src/data/ultimateSkills.js';
import { expNeeded } from '../src/battle/damage.js';
import { toughMulOf, syncToughHp } from '../src/battle/combatElite.js';

// 吸い尽くされるまで、時間を進める（1 秒ずつ）
const runUntil = (c, cond, maxSec = 200) => { let s = 0; for (; s < maxSec && !cond(); s++) c.adventurerUpdate(1); return s; };

const R = B.adventurer;

// ひと部屋のアリーナ（x 3〜18, y 2〜12。主人公は (6, 7)）に、冒険者と敵を置く
function setup({ adv = 'npcWarrior', advAt = [12, 7], enemyAt = [13, 7], species = 'kitten', visible = true } = {}) {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.map.isVisible = () => visible;
  exp.combat.on('later', ({ fn }) => fn());   // 演出の遅れは、すぐ実行
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  const a = exp.spawnAdventurer(ADVENTURERS_BY_ID[adv], advAt[0], advAt[1]);
  a.adv.met = true;
  const e = enemyAt ? exp.spawnEnemy(species, enemyAt[0], enemyAt[1], 10) : null;
  exp.refresh();
  return { save, exp, c: exp.combat, a, e, logs };
}
const withRandom = (v, fn) => {
  const r = Math.random;
  Math.random = () => v;
  try { return fn(); } finally { Math.random = r; }
};

// データ：男 9 人・女の子 3 人。女の子は堕ちると、同じ ID の敵になる（ふだんは出てこない）
{
  assert.equal(ADVENTURERS.filter((a) => a.sex === 'man').length, 9);
  const girls = ADVENTURERS.filter((a) => a.sex === 'girl');
  assert.equal(girls.length, 3);
  for (const g of girls) {
    const def = ENEMIES_BY_ID[g.fallenId];
    assert.ok(def?.npcOnly, `${g.id}: 堕ちた姿の敵がいる`);
    assert.ok(!B.dungeon.enemySpecies.includes(g.fallenId), `${g.id}: ふだんは出てこない`);
  }
}

// 隣の冒険者を捕まえる（主人公より近い）。捕まえたら、リアルタイムで吸う
{
  const t = setup();
  const { exp, c, a, e } = t;
  withRandom(0, () => assert.ok(exp.huntAdventurer(e, false), '狙って動いた'));
  assert.equal(e.npcHold, a, '捕まえた');
  assert.deepEqual(a.adv.binders, [e]);
  assert.ok(t.logs.some((l) => l.kind === 'advCaught'));
  const v0 = a.adv.vigor;
  exp.huntAdventurer(e, false);
  assert.equal(a.adv.vigor, v0, '敵のターンでは吸わない（吸うのはリアルタイム）');
  const lv0 = e.exp + e.level * 1e6;
  c.adventurerUpdate(3);
  assert.ok(a.adv.vigor < v0, 'リアルタイムで吸われる');
  assert.ok(e.exp + e.level * 1e6 > lv0, '吸った子が育つ');
  // 見えなくなっても（離れても）、続く
  exp.map.isVisible = () => false;
  const v = a.adv.vigor;
  c.adventurerUpdate(3);
  assert.ok(a.adv.vigor < v, '離れても吸われ続ける');
  assert.equal(e.npcHold, a, '放しはしない');
  // 吸っている子をこすり合わせには誘わない
  assert.equal(c.bonds.eligible(e), false);
}

// 吸い尽くされるまで、40〜60 秒（冒険者の vigor を掛ける）。見入ると速くなる
{
  for (let i = 0; i < 6; i++) {
    const t = setup({ adv: 'npcThief' });   // vigor 0.9
    withRandom(0, () => t.exp.huntAdventurer(t.e, false));
    const sec = runUntil(t.c, () => t.a.adv.down > 0);
    const v = ADVENTURERS_BY_ID.npcThief.vigor;
    assert.ok(sec >= Math.floor(R.drainSec[0] * v) && sec <= Math.ceil(R.drainSec[1] * v) + 1, `吸い尽くされるまで ${sec} 秒`);
  }
  const t = setup({ adv: 'npcThief' });
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  t.a.adv.drainSec = 50;
  let s = 0;
  for (; s < 200 && !(t.a.adv.down > 0); s++) {
    t.c.adventurerWatchTick(t.a, 1, 1);
    t.c.adventurerUpdate(1);
  }
  assert.ok(s <= Math.ceil(50 / R.watch.speedMul) + 1, `見入ると速い（${s} 秒）`);
}

// 主人公が拘束されても、冒険者を吸っている子は放さない（主人公の拘束にも加わらない）
{
  const t = setup({ enemyAt: [13, 7] });
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  t.c.bound = { binders: [], escapeProgress: 0, requiredClicks: 10 };
  assert.equal(t.c.addBoundBinder(t.e, ENEMIES_BY_ID.kitten.bindSkills[0]), false, '主人公の拘束に加わらない');
  assert.ok(t.exp.huntAdventurer(t.e, true), '拘束中の敵の番でも、吸い続ける');
  const v = t.a.adv.vigor;
  t.c.adventurerUpdate(2);
  assert.ok(t.a.adv.vigor < v, '主人公が拘束されていても吸われる');
  assert.equal(t.c.unitePartnerFor?.(t.e, 1), null);
  t.c.bound = null;
}

// 見えていない冒険者は狙わない
{
  const t = setup({ visible: false });
  withRandom(0, () => assert.equal(t.c.adventurerTargetOf(t.e), null));
  withRandom(0, () => assert.equal(t.exp.huntAdventurer(t.e, false), false));
}

// 主人公が隣にいれば、主人公が先。主人公への予告があれば、冒険者は狙わない
{
  const t = setup({ advAt: [9, 7], enemyAt: [7, 7] });
  withRandom(0, () => assert.equal(t.c.adventurerTargetOf(t.e), null, '主人公の隣'));
  const u = setup();
  u.e.intent = { kind: 'attack' };
  withRandom(0, () => assert.equal(u.exp.huntAdventurer(u.e, false), false, '予告どおり主人公へ'));
}

// 予告：冒険者を狙う子には「冒険者を狙う」、吸っている子には「冒険者を吸う」
{
  const t = setup({ enemyAt: [12, 9] });
  withRandom(0, () => t.c.planIntents());
  assert.equal(t.e.intent?.kind, 'npcHunt');
  assert.equal(t.e.intent.advId, t.a.id);
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));   // 予告どおり近づく
  assert.equal(chebyshev(t.e.tx, t.e.ty, t.a.tx, t.a.ty), 1, '近づいた');
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  assert.equal(t.e.npcHold, t.a);
  withRandom(0, () => t.c.planIntents());
  assert.equal(t.e.intent?.kind, 'npcDrain');
}

// 吸っている子に攻撃が当たると、放す。冒険者はふらつく
{
  const t = setup();
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  t.e.hp -= 1;
  t.exp.adventurersAct();
  assert.equal(t.e.npcHold, null, '放した');
  assert.equal(t.a.adv.binders.length, 0);
  assert.equal(t.a.adv.stun, R.stunAfterRelease - 1, 'ふらついて動けない（このターンのぶん減った）');
  assert.ok(t.logs.some((l) => l.kind === 'advFreed'));
  // 倒されても放す
  const u = setup();
  withRandom(0, () => u.exp.huntAdventurer(u.e, false));
  u.exp.removeUnit(u.e);
  u.exp.adventurersAct();
  assert.equal(u.a.adv.binders.length, 0);
}

// 男の冒険者：吸い尽くされると倒れ、downTurns ターンで去る
{
  const t = setup({ adv: 'npcNoble' });
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  runUntil(t.c, () => t.a.adv.down > 0);
  assert.equal(t.a.adv.vigor, 0);
  assert.equal(t.a.adv.down, R.downTurns, '倒れた');
  assert.equal(t.e.npcHold, null, '吸い尽くしたら放す');
  assert.ok(t.logs.some((l) => l.kind === 'advEmptied'));
  for (let i = 0; i < R.downTurns; i++) t.exp.adventurersAct();
  assert.ok(!t.exp.units.includes(t.a), '去った');
  assert.ok(t.logs.some((l) => l.kind === 'advGone'));
}

// 女の子の冒険者：吸い尽くされると、堕ちて敵になる（吸った子のレベル＋fallLevelAdd）
{
  const t = setup({ adv: 'pinkCat' });
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  runUntil(t.c, () => t.a.adv.down > 0);
  const { tx, ty } = t.a;
  const lv = t.e.level;
  for (let i = 0; i < R.downTurns; i++) t.exp.adventurersAct();
  const fallen = t.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === 'pinkCat');
  assert.ok(fallen, '敵として現れた');
  assert.deepEqual([fallen.tx, fallen.ty], [tx, ty], '倒れていた場所に');
  assert.equal(fallen.level, lv + R.fallLevelAdd);
  assert.ok(t.logs.some((l) => l.kind === 'advFallen'));
  assert.ok(t.logs.some((l) => l.kind === 'advAbility'), '特別な能力を得た');
}

// 冒険者は女の子に無力：殴ってもかすり傷で、倒せない（HP は 1 残る）
{
  const t = setup({ adv: 'npcTank' });
  t.e.hp = 3;
  for (let i = 0; i < 30; i++) t.c.adventurerAttack(t.a, t.e);
  assert.equal(t.e.hp, 1, '倒せない');
  t.e.hp = t.e.maxHp;
  t.c.adventurerAttack(t.a, t.e);
  assert.equal(t.e.hp, t.e.maxHp - Math.round(t.e.maxHp * B.adventurer.hitShare), '当たれば 1 割削る');
  assert.ok(t.logs.some((l) => l.kind === 'advHit'));
}

// 追いつかれたら殴る。女の子が近いと逃げる（勇気が無ければ）
{
  const t = setup({ adv: 'npcScholar', advAt: [12, 7], enemyAt: [13, 7] });
  const hp = t.e.hp;
  withRandom(0, () => t.exp.adventurersAct());   // 0 < 0.55：殴りかかる
  assert.ok(t.e.hp < hp, '追いつかれたら殴る');
  const u = setup({ adv: 'npcScholar', advAt: [12, 7], enemyAt: [14, 7] });
  withRandom(0.99, () => u.exp.adventurersAct());   // 勇気が出ない：逃げる
  assert.ok(chebyshev(u.a.tx, u.a.ty, u.e.tx, u.e.ty) > 2, '離れた');
  // 女の子がいなければ、主人公に付いてくる
  const w = setup({ advAt: [16, 7], enemyAt: null });
  const d0 = chebyshev(w.a.tx, w.a.ty, w.exp.hero.tx, w.exp.hero.ty);
  w.exp.adventurersAct();
  assert.ok(chebyshev(w.a.tx, w.a.ty, w.exp.hero.tx, w.exp.hero.ty) < d0, '付いてくる');
  // まだ出会っていない冒険者は、その場にいる
  const m = setup({ advAt: [16, 7], enemyAt: null, visible: false });
  m.a.adv.met = false;
  m.exp.adventurersAct();
  assert.deepEqual([m.a.tx, m.a.ty], [16, 7]);
}

// 主人公は、冒険者と入れ替われる。捕まっている冒険者とは入れ替われない
{
  const t = setup({ advAt: [7, 7], enemyAt: null });
  assert.ok(t.exp.doMove(1, 0, false), '入れ替わる');
  assert.deepEqual([t.exp.hero.tx, t.a.tx], [7, 6]);
  const u = setup({ advAt: [7, 7], enemyAt: [8, 7] });
  withRandom(0, () => u.exp.huntAdventurer(u.e, false));
  assert.equal(u.exp.doMove(1, 0, false), false, '捕まっている冒険者は動かせない');
}

// 見入る：MP が抜け、経験値が濃くなる
{
  const t = setup();
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  const mp0 = t.c.hs.mp;
  const d0 = t.c.expDensity();
  for (let i = 0; i < 10; i++) t.c.adventurerWatchTick(t.a, 1, 0.4);
  assert.ok(t.c.hs.mp < mp0, 'MP が抜ける');
  assert.ok(t.c.expDensity() > d0, '経験値が濃くなる');
  assert.ok(t.a.adv.watchK > 0, '見入っている');
  t.c.adventurerWatchTick(null, 0, 0.1);
  assert.equal(t.a.adv.watchK, 0, '目を離すと、ふつうの速さ');
  assert.ok(t.logs.some((l) => l.kind === 'advWatch'));
  // 捕まっていない冒険者には、見入らない
  const u = setup();
  const mp1 = u.c.hs.mp;
  u.c.adventurerWatchTick(u.a, 1, 1);
  assert.equal(u.c.hs.mp, mp1);
}

// 階の始まり：ときどき、敵が複数いる所のそばに居合わせる（主人公からは離れて）
{
  let spawned = 0;
  for (let i = 0; i < 40; i++) {
    const save = createDefaultSave();
    save.currentRun.seed = 1000 + i;
    const exp = new Exploration(B, save);
    exp.startFloor(1);
    const list = exp.units.filter((u) => u.kind === 'adventurer');
    if (list.length) spawned += 1;
    for (const a of list) {
      assert.ok(exp.heroDist[a.ty * exp.map.w + a.tx] >= R.minHeroDist, '主人公から離れている');
      assert.ok(exp.units.some((u) => u.kind === 'enemy' && chebyshev(u.tx, u.ty, a.tx, a.ty) <= 4), '敵のそば');
    }
  }
  assert.ok(spawned >= 24, `よく居合わせる（${spawned}/40）`);
}
{
  // 最大 3 人
  let max = 0;
  for (let i = 0; i < 60; i++) {
    const save = createDefaultSave();
    save.currentRun.seed = 5000 + i;
    const exp = new Exploration(B, save);
    exp.startFloor(2);
    max = Math.max(max, exp.units.filter((u) => u.kind === 'adventurer').length);
  }
  assert.ok(max <= 3 && max >= 2, `最大 3 人（${max}）`);
}

// 堕ちた女の子の固有の技：技・名前・演出・台詞・蓄積デバフ・状態・最上位技がそろっている
{
  for (const id of ['angelSister', 'indigoIdol', 'pinkCat']) {
    const def = ENEMIES_BY_ID[id];
    assert.ok(!def.kitFrom, `${id}: 借り物の技ではない`);
    for (const sk of [def.normalSkill, ...def.bindSkills, ...def.skills, def.advancedSkill]) {
      assert.ok(SKILL_DEFS[sk] && B.skills[sk] && SKILL_STAGES[sk] && DEFEAT_SKILLS[sk]?.name, `${id}: 技 ${sk}`);
    }
    const d = ENEMY_DIALOGUE[id];
    assert.ok(d?.choice?.skillId === def.choiceSkill && d.speech && d.lines.bind && d.lines.defeat, `${id}: 台詞`);
    const cond = Object.values(CONDITIONS).find((c) => c.source === id);
    assert.ok(cond && STATUSES[cond.onsetStatus], `${id}: 蓄積デバフと状態`);
    assert.equal(ULTIMATE_BY_RACE[id]?.raceId, id, `${id}: 自分の最上位技`);
    assert.ok(def.fallenAbility, `${id}: 特別な能力`);
  }
}

// 元・冒険者：冒険者をまっさきに狙い、速く吸う
{
  const t = setup({ species: 'angelSister', advAt: [12, 7], enemyAt: [13, 7] });
  withRandom(0.99, () => assert.equal(t.c.adventurerTargetOf(t.e), t.a, '確率にかかわらず狙う'));
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  t.a.adv.drainSec = 50;
  const sec = runUntil(t.c, () => t.a.adv.down > 0);
  assert.ok(sec <= Math.ceil(50 / R.fallenMul) + 1, `速く吸う（${sec} 秒）`);
}

// 堕天の祝福：数ターンごとに、まわりの女の子の傷を癒やす
{
  const t = setup({ species: 'angelSister', advAt: [16, 11], enemyAt: [10, 7] });
  const other = t.exp.spawnEnemy('kitten', 11, 7, 10);
  other.hp = Math.round(other.maxHp / 2);
  const hp = other.hp;
  for (let i = 1; i < B.fallenAbility.blessing.everyTurns; i++) t.c.fallenAbilityTurn(t.e);
  assert.equal(other.hp, hp, 'まだ癒やさない（頻度は少なめ）');
  t.c.fallenAbilityTurn(t.e);
  assert.ok(other.hp > hp, '癒やした');
}

// ファンサービス：男の冒険者は見とれて寄っていく（逃げない）。見つめると、すぐ目が離せなくなる
{
  const t = setup({ adv: 'npcScholar', species: 'indigoIdol', advAt: [12, 7], enemyAt: [15, 7] });
  const d0 = chebyshev(t.a.tx, t.a.ty, t.e.tx, t.e.ty);
  withRandom(0.99, () => t.exp.adventurersAct());
  assert.ok(chebyshev(t.a.tx, t.a.ty, t.e.tx, t.e.ty) < d0, '寄っていく');
  assert.ok(t.logs.some((l) => l.kind === 'advFan'));
  const G = B.gaze;
  t.c.gaze.update(G.startSec * B.fallenAbility.fanService.gazeStartMul + 0.01, t.e);
  assert.ok(t.c.gaze.locked, 'すぐ目が離せなくなる');
  const u = setup({ adv: 'npcScholar', species: 'kitten', enemyAt: [15, 7] });
  u.c.gaze.update(G.startSec * B.fallenAbility.fanService.gazeStartMul + 0.01, u.e);
  assert.ok(!u.c.gaze.locked, 'ふつうの子では、まだ');
}

// 狩猟本能：獲物が離れていれば、1 ターンに 2 歩
{
  const t = setup({ species: 'pinkCat', advAt: [16, 7], enemyAt: [11, 7] });
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  assert.equal(t.e.tx, 13, '2 歩近づいた');
  const u = setup({ species: 'kitten', advAt: [16, 7], enemyAt: [11, 7] });
  withRandom(0, () => u.exp.huntAdventurer(u.e, false));
  assert.equal(u.e.tx, 12, 'ふつうの子は 1 歩');
}

// レベルは 100〜999
{
  for (let i = 0; i < 30; i++) {
    const t = setup({ enemyAt: null });
    assert.ok(t.a.adv.level0 >= R.level[0] && t.a.adv.level0 <= R.level[1], `レベル ${t.a.adv.level0}`);
  }
}

// だんだん激しくなる：前半より後半のほうが、たくさん吸われる
{
  const t = setup({ adv: 'npcWarrior' });
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  t.a.adv.drainSec = 40;
  t.c.adventurerUpdate(10);
  const first = 1 - t.a.adv.vigor;
  t.c.adventurerUpdate(10);
  const second = (1 - t.a.adv.vigor) - first;
  t.c.adventurerUpdate(10);
  const third = (1 - t.a.adv.vigor) - first - second;
  assert.ok(second > first * 1.5 && third > second, `エスカレート（${first.toFixed(3)} → ${second.toFixed(3)} → ${third.toFixed(3)}）`);
}

// こすり合わせ：冒険者を吸っている子は、なめた擦り付けの相方に呼ばれない。こすり合わせを始めたら、冒険者を放す
{
  const t = setup({ advAt: [12, 7], enemyAt: [13, 7] });
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  const other = t.exp.spawnEnemy('mikuGirl', 9, 7, 10);
  assert.equal(t.c.mockRubPartner(other, true), null, '吸っている子は呼ばれない');
  assert.deepEqual([t.e.tx, t.e.ty], [13, 7], '動かされない');
  // 何かの拍子にこすり合わせになっても、冒険者は放される（吸い続けたまま動かない、を起こさない）
  t.e.bonding = { a: t.e, b: other };
  t.c.adventurerUpdate(1);
  assert.equal(t.e.npcHold, null, '放した');
  assert.equal(t.a.adv.binders.length, 0);
  t.e.bonding = null;
}

// 敵がまとめて湧くと、冒険者もそのそばに居合わせることがある（いる冒険者は maxAlive まで）
{
  const t = setup({ enemyAt: null });
  t.exp.arena = null;   // 回想の模擬戦（アリーナ）では来ない
  const crowd = [t.exp.spawnEnemy('kitten', 15, 4, 10), t.exp.spawnEnemy('mikuGirl', 15, 10, 10)];
  const out = withRandom(0, () => t.exp.adventurersWithCrowd(crowd));
  assert.ok(out.length >= 1, '冒険者も来た');
  for (const a of out) assert.ok(crowd.some((e) => chebyshev(e.tx, e.ty, a.tx, a.ty) <= 3), '敵のそば');
  assert.equal(withRandom(0, () => t.exp.adventurersWithCrowd([crowd[0]])).length, 0, '1 体だけなら来ない');
  for (let i = 0; i < 5; i++) withRandom(0, () => t.exp.adventurersWithCrowd(crowd));
  assert.ok(t.exp.units.filter((u) => u.kind === 'adventurer').length <= R.maxAlive, '多すぎない');
}

// 吸っている間、秒数ごとに吸っている子が強くなる（レベル → 吸う力 → 体力 → 部位の技）
{
  const t = setup({ adv: 'npcTank' });
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  t.a.adv.drainSec = 200;
  const lv0 = t.e.level;
  t.c.adventurerUpdate(R.stageEverySec + 0.1);
  assert.equal(t.a.adv.stage, 1);
  assert.equal(t.e.level, lv0 + R.stageBoosts[0].gain, '1 段目：レベル');
  t.c.adventurerUpdate(R.stageEverySec);
  assert.ok(t.e.bondPower > 1, '2 段目：吸う力');
  t.c.adventurerUpdate(R.stageEverySec);
  assert.ok(t.e.toughMul < 1, '3 段目：体が硬くなる');
  t.c.adventurerUpdate(R.stageEverySec);
  assert.ok(t.e.bondSkillMul > 1 && t.e.bondSkillAttrs.includes(t.e.npcAttr), '4 段目：部位の技');
  assert.ok(t.logs.filter((l) => l.kind === 'advStage').length >= 4);
}

// 経験値のポップアップ：主人公の経験値の単位。いちばん激しいときが、主人公のレベル 3 段分（それ以上にはならない）
{
  const t = setup();
  const L = t.c.hs.level;
  let three = 0;
  for (let k = 0; k < R.popupLevels; k++) three += expNeeded(L - k, B);
  assert.equal(t.c.adventurerPopupExp(1), three, 'いちばん激しいとき（吸い尽くす直前）');
  assert.ok(t.c.adventurerPopupExp(0.2) < three * 0.3, 'はじめは少し');
  assert.ok(t.c.adventurerPopupExp(1.5) <= three, '上限');
  // 冒険者の頭上の表示の上に、主人公の単位の量が 1 つだけ出る（吸っている子の頭上には出さない）
  const shown = [];
  const enemyShown = [];
  t.c.on('fx', (e) => { if (e.type === 'damage' && /EXP$/.test(e.text ?? '')) shown.push(Number(e.text.replace(/[^0-9]/g, ''))); });
  t.c.on('enemyExperience', (p) => enemyShown.push(p.shown));
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  t.a.adv.drainSec = 40;
  for (let i = 0; i < 40; i++) t.c.adventurerUpdate(1);
  const big = Math.max(...shown);
  assert.ok(big > three * 0.8 && big <= three, `ポップアップ ${big} / ${three}`);
  assert.ok(enemyShown.every((v) => !(v > 0)), '吸っている子の頭上には出さない');
}

// 吸い尽くすと、その冒険者に応じた能力を得る
{
  const cases = { npcWarrior: 'vigorous', npcThief: 'evasive', npcTank: 'ironWall', npcArcher: 'longReach', npcScholar: 'scholar', npcNoble: 'noble', npcCleric: 'blessing', npcMartialArtist: 'hunter', npcPerformer: 'fanService', pinkCat: 'hunter' };
  for (const [adv, ab] of Object.entries(cases)) {
    const t = setup({ adv });
    withRandom(0, () => t.exp.huntAdventurer(t.e, false));
    const lv0 = t.e.level;
    runUntil(t.c, () => t.a.adv.down > 0);
    assert.ok(t.e.absorbed?.includes(ab), `${adv}: ${ab}`);
    assert.ok(t.logs.some((l) => l.kind === 'advAbsorb'), `${adv}: ログ`);
    if (ab === 'vigorous') assert.ok(toughMulOf(t.c, t.e) <= B.fallenAbility.vigorous.damageMul + 1e-9, '戦士の体力：硬い（HP が増える）');
    if (ab === 'scholar') assert.ok(t.e.advancedSkillUnlocked, '上位技を覚えた');
    if (ab === 'noble') assert.ok(t.e.level >= Math.floor(lv0 * 1.2), '高貴な血');
  }
}

// 吸い取った能力の効き目：鉄壁（ダメージ半分）・身のこなし（かわす）・遠間の狙い（射程）・疾風（2 歩）
{
  const t = setup({ enemyAt: [7, 7], advAt: [16, 11] });
  t.e.maxHp = t.e.hp = 100000;
  const hit = () => { const hp = t.e.hp; withRandom(0.5, () => t.c.heroAttack(t.e)); return hp - t.e.hp; };
  t.c.hs.weapon = 'sword';
  const plain = hit();
  const hp0 = t.e.maxHp;
  t.e.absorbed = ['ironWall'];
  syncToughHp(t.c, t.e);
  assert.equal(t.e.maxHp, Math.round(hp0 / B.fallenAbility.ironWall.damageMul), '鉄壁：HP が 2 倍');
  const walled = hit();
  assert.ok(walled >= plain * 0.8, `鉄壁でも、受けるダメージは減らない ${plain} → ${walled}`);
  t.e.absorbed = ['evasive'];
  syncToughHp(t.c, t.e);   // 鉄壁が外れて、HP がもとに戻る
  const hp = t.e.hp;
  withRandom(0, () => t.c.heroAttack(t.e));
  assert.equal(t.e.hp, hp, 'ひらりとかわす');
  t.e.absorbed = ['longReach'];
  const ranged = Object.keys(B.skills).find((id) => (B.skills[id].range ?? 1) >= 2);
  assert.equal(t.c.skillRangeOf(t.e, ranged), B.skills[ranged].range + B.fallenAbility.longReach.rangeAdd);
  const melee = Object.keys(B.skills).find((id) => (B.skills[id].range ?? 1) === 1);
  assert.equal(t.c.skillRangeOf(t.e, melee), 1, '近くの技は変わらない');
  const u = setup({ advAt: [16, 7], enemyAt: [11, 7] });
  u.e.absorbed = ['hunter'];
  withRandom(0, () => u.exp.huntAdventurer(u.e, false));
  assert.equal(u.e.tx, 13, '疾風の足さばき：2 歩');
}

// 吸ったレベルの分だけ、吸った子のレベルが上がる（Lv500 を吸い尽くすと +50 前後。段階の強化とは別に）
{
  const t = setup({ adv: 'npcWarrior' });
  t.a.adv.level0 = 500;
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  t.a.adv.drainSec = 30;
  const lv0 = t.e.level;
  const stagesGain = () => {
    let g = 0;
    for (let n = 1; n <= (t.a.adv.stage ?? 0); n++) { const S = R.stageBoosts[Math.min(n, R.stageBoosts.length) - 1]; if (S.kind === 'level') g += S.gain; }
    return g;
  };
  t.c.adventurerUpdate(10);
  assert.ok(t.e.level > lv0 + stagesGain(), '吸っている最中から上がる');
  runUntil(t.c, () => t.a.adv.down > 0);
  const fromDrain = t.e.level - lv0 - stagesGain();
  assert.ok(fromDrain >= 500 * R.levelPerNpcLevel * 0.9, `吸ったレベルの分 +${fromDrain}`);
}

// 冒険者が捕まっている間、その冒険者を狙っている子は、ターンを待たずに群がってくる（狙っていない子は来ない）
{
  const t = setup({ adv: 'npcTank', advAt: [12, 7], enemyAt: [13, 7] });
  withRandom(0, () => t.exp.huntAdventurer(t.e, false));
  t.a.adv.drainSec = 500;
  const hunter = t.exp.spawnEnemy('mikuGirl', 16, 10, 10);
  hunter.npcTarget = t.a;
  const other = t.exp.spawnEnemy('pinkFox', 8, 3, 10);
  for (let i = 0; i < 20 && !hunter.npcHold; i++) t.c.adventurerUpdate(R.swarmStepSec);
  assert.equal(hunter.npcHold, t.a, '狙っていた子は、ターンを待たずに群がった');
  assert.equal(t.a.adv.binders.length, 2);
  assert.deepEqual([other.tx, other.ty], [8, 3], '狙っていない子は来ない');
  assert.ok(!other.npcHold);
  // 群がれるのは maxBinders まで
  const more = [t.exp.spawnEnemy('kitten', 10, 9, 10), t.exp.spawnEnemy('blackRibbon', 14, 4, 10)];
  for (const m of more) m.npcTarget = t.a;
  for (let i = 0; i < 30; i++) t.c.adventurerUpdate(R.swarmStepSec);
  assert.equal(t.a.adv.binders.length, R.maxBinders, `${R.maxBinders} 人まで`);
}

console.log('adventurer: ok');
