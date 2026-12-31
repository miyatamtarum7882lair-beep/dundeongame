// File: tools/test-stage5-girls.mjs
// 2026-12-05：最後のステージの 23 人（docs/final-girls/design.md。data/stage5Girls.js・battle/girls/stage5/）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { STAGE5_TABLE } from '../src/data/stage5Girls.js';
import { FINAL_IDS } from '../src/data/finalGirlDesigns.js';
import { lineageOf, LINEAGES } from '../src/data/lineages.js';
import { STAGES, stageRoster } from '../src/data/stages.js';
import { artIdOf, hairStylesFor } from '../src/data/girlLooks.js';
import { isShooter } from '../src/data/girlShots.js';
import { FORCED_GEAR, GEAR_BY_GIRL } from '../src/data/forcedGear.js';
import { existsSync } from 'node:fs';

const IDS = Object.keys(STAGE5_TABLE);
const K = GIRL_KITS;

// ---- 23 人：どこにも登録されている ----
{
  assert.equal(IDS.length, 23, '23 人');
  assert.deepEqual([...IDS].sort(), [...FINAL_IDS].sort(), 'ドット絵の依頼文と同じ 23 人');
  const at = Object.fromEntries(STAGES.map((s) => [s.no, stageRoster(s.id)]));
  for (const id of IDS) {
    const e = ENEMIES_BY_ID[id];
    assert.ok(e && (e.homeStage ?? e.stage) === 5, `${id}：ステージ 5 で作った子`);
    assert.ok(e.stage === 5 ? e.boss : at[e.stage]?.has(id), `${id}：出るステージ（2026-12-31：淫魔城に残るのは、城の主だけ。ほかの子は、移った先）`);
    assert.ok(e.native?.length >= 2, `${id}：生まれつきのエリート`);
    for (const t of e.native) assert.ok(B.elite.traits[t], `${id}：能力 ${t}`);
    assert.ok(lineageOf(id), `${id}：系統`);
    assert.ok(SKILL_TREES[id], `${id}：ウェブ`);
    assert.ok(ENEMY_DIALOGUE[id]?.choice?.skillId, `${id}：台詞と誘い`);
    assert.ok(K[id], `${id}：しくみ`);
    for (const [sid] of STAGE5_TABLE[id].skills) {
      assert.ok(SKILL_DEFS[sid], `${id}：技 ${sid}`);
      assert.ok(SKILL_STAGES[sid]?.name, `${id}：演出 ${sid}`);
      assert.ok(B.skills[sid], `${id}：数値 ${sid}`);
    }
    // 2026-12-05：自分の絵（髪型 a・b の 2 枚）が届いた。もう借りていない
    assert.equal(artIdOf(id), id, `${id}：自分の絵`);
    assert.deepEqual(hairStylesFor(id).map((x) => x.id), ['a', 'b'], `${id}：髪型 a・b`);
    for (const st of ['a', 'b']) for (const ext of ['png', 'json']) assert.ok(existsSync(`public/assets/sprites/${id}.${st}.${ext}`), `${id}：絵（${id}.${st}.${ext}）`);
  }
  // 系統：学園（新）と、最終ボス
  assert.equal(LINEAGES.school.boss, 'seniorWitch', '学園の系統のボスは、上級生');
  assert.equal(LINEAGES.succubus.boss, 'pinkSaint', 'サキュバスの系統の最終ボスは、慈愛の聖女');
  assert.ok(ENEMIES_BY_ID.pinkSaint.boss && !ENEMIES_BY_ID.seniorWitch.boss, 'ステージのボスは、慈愛の聖女だけ');
  assert.ok(!ENEMIES_BY_ID.dragonMiko.unique && ENEMIES_BY_ID.dragonMiko.wasUnique && ENEMIES_BY_ID.clawFiend.wasUnique, 'ユニークは一度やめた（2026-12-10。元は竜娘と爪の大悪魔）');
  // リアルタイムの遠距離攻撃（design.md 4-24）
  for (const id of ['dragonMiko', 'lickOnee', 'crestGal', 'bellGirl', 'rainOnee', 'peachHorn', 'pinkSaint']) assert.ok(isShooter(id), `${id}：遠距離攻撃`);
  // 付けられ物
  for (const [id, gear] of [['crestGal', 'lewdCrest'], ['bellGirl', 'bellCollar'], ['collarImp', 'petCollar']]) assert.ok(FORCED_GEAR[gear] && GEAR_BY_GIRL[id]?.gear === gear, `${id}：${gear}`);
}

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  save.currentRun.gold = 1000;
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir(1, 0);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}

// ---- 生まれつきのエリート：出た瞬間からエリートで、決まった能力を持つ ----
{
  const t = setup();
  const e = withRandom(0.99, () => t.exp.spawnEnemy('queenSucc', t.hero.tx + 3, t.hero.ty, 30));
  assert.ok(e.elite?.native, 'エリートとして出る');
  for (const id of ENEMIES_BY_ID.queenSucc.native) assert.ok(e.elite.traits.includes(id), `生まれつき：${id}`);
  const u = withRandom(0.99, () => t.exp.spawnEnemy('dragonMiko', t.hero.tx - 3, t.hero.ty, 30));
  assert.equal(u.elite.traits.length, 3, 'ユニークは 3 つ');
}
// ---- 女王さま：命令に背くと鞭と「足に弱い」。守りきると従順 +1。従順 5 で玉座 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('queenSucc', t.hero.tx + 2, t.hero.ty, 30);
  K.queenSucc.skillHit.call(t.c, e, { skillId: 'qsOrder' });
  const mp0 = t.run.hero.mp;
  K.queenSucc.heroStep.call(t.c);
  assert.ok(t.run.hero.mp < mp0, '背くと、鞭');
  assert.ok(!t.run.qsOrder, '命令は消える');
  K.queenSucc.skillHit.call(t.c, e, { skillId: 'qsOrder' });
  t.exp.turnCount = (t.exp.turnCount ?? 0) + 5;
  K.queenSucc.turnEnd.call(t.c);
  assert.equal(t.c.meter('queenSucc.obey'), 1, '守りきると、従順');
  const acts = [{ skillId: 'qsBig', weight: 1 }];
  K.queenSucc.weights.call(t.c, e, acts, 1);
  assert.equal(acts[0].weight, 0, '従順が足りないうちは、玉座は来ない');
  t.c.setMeter('queenSucc.obey', 5);
  acts[0].weight = 1;
  K.queenSucc.weights.call(t.c, e, acts, 1);
  assert.ok(acts[0].weight > 0, '従順 5 で、玉座');
  assert.ok(K.queenSucc.drainMul.call(t.c, e) > 1.4, '従順ごとに、強く吸う');
}
// ---- 竜娘：巣ができる。息でこぼれ、宝物庫が育つ。倒すと宝物庫が弾ける ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('dragonMiko', t.hero.tx + 3, t.hero.ty, 30);
  K.dragonMiko.turnEnd.call(t.c);
  assert.ok(t.c.terrain().some((d) => d.kind === 'domain' && d.domain === 'nest' && d.owner === e.id), '竜の巣');
  K.dragonMiko.shotHit.call(t.c, e);
  K.dragonMiko.shotHit.call(t.c, e);
  assert.equal(t.c.meter('dragonMiko.hoard'), 2, '宝物庫');
  assert.ok(K.dragonMiko.drainMul.call(t.c, e, 'dmBig') > K.dragonMiko.drainMul.call(t.c, e, 'dmTail'), '宝物庫の分、竜の抱擁が強い');
  K.dragonMiko.killed.call(t.c, e);
  assert.equal(t.c.meter('dragonMiko.hoard'), 0, '倒すと弾ける');
}
// ---- 見せなめ：想像がたまり、10 ごとに口に弱くなる。20 で答え合わせ ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('lickOnee', t.hero.tx + 4, t.hero.ty, 30);
  const w0 = t.save.persistent.weak?.mouth ?? 0;
  for (let i = 0; i < 10; i++) K.lickOnee.shotHit.call(t.c, e);
  assert.ok((t.save.persistent.weak?.mouth ?? 0) > w0, '想像 10 で、口に弱くなる');
  const acts = [{ skillId: 'loBig', weight: 1 }];
  K.lickOnee.weights.call(t.c, e, acts, 1);
  assert.equal(acts[0].weight, 0, '20 までは来ない');
  for (let i = 0; i < 10; i++) K.lickOnee.shotHit.call(t.c, e);
  acts[0].weight = 1;
  K.lickOnee.weights.call(t.c, e, acts, 1);
  assert.ok(acts[0].weight > 1, '想像 20 で、答え合わせ');
}
// ---- 天使：施しで我慢が戻り、借りがたまる。たまると取り立て（堕天） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('fallingAngel', t.hero.tx + 1, t.hero.ty, 30);
  t.run.hero.mp = 10000;
  K.fallingAngel.choice.call(t.c, e, 'faAsk', 'accept');
  assert.ok(t.run.hero.mp > 10000, '我慢が戻る');
  assert.ok(t.c.meter('fallingAngel.debt') > 0, '借りがたまる');
  K.fallingAngel.choice.call(t.c, e, 'faAsk', 'accept');
  K.fallingAngel.choice.call(t.c, e, 'faAsk', 'accept');
  K.fallingAngel.turnEnd.call(t.c);
  assert.ok(e.fallenAngel, '3 回で、取り立て');
  assert.ok(K.fallingAngel.drainMul.call(t.c, e, 'faBig') > 2, '借りの分、強く吸う');
}
// ---- 風紀委員長：見られているあいだに 3 歩つづけて歩くと違反。3 つで居残り（結界と反省文） ----
{
  const t = setup();
  t.exp.spawnEnemy('prefect', t.hero.tx + 3, t.hero.ty, 30);
  for (let i = 0; i < 9; i++) { t.exp.turnCount = (t.exp.turnCount ?? 0) + 1; K.prefect.heroStep.call(t.c); K.prefect.turnEnd.call(t.c); }
  assert.equal(t.c.meter('prefect.violation'), 3, '違反 3 つ');
  assert.ok(t.c.barriers().length > 0, '居残りの結界');
  assert.ok(t.run.heroSeal, '反省文（封印）');
  // 立ち止まると、数え直し
  t.run.prSteps = 0;
  t.exp.turnCount += 1; K.prefect.heroStep.call(t.c); K.prefect.turnEnd.call(t.c);
  t.exp.turnCount += 1; K.prefect.turnEnd.call(t.c);
  assert.equal(t.run.prSteps, 0, '止まったら、走ったことにならない');
}
// ---- 風紀委員長：ほかの子を叩いても違反。階段へ向かうのも違反（その階で 1 回） ----
{
  const t = setup();
  t.exp.spawnEnemy('prefect', t.hero.tx + 3, t.hero.ty, 30);
  const other = t.exp.spawnEnemy('queenSucc', t.hero.tx + 1, t.hero.ty, 30);
  t.c.onEnemyDamaged(other, 5);
  assert.equal(t.c.meter('prefect.violation'), 1, 'ほかの子を叩いた');
  t.exp.map.stairs = { x: t.hero.tx, y: t.hero.ty + 1 };
  K.prefect.heroStep.call(t.c, t.hero.tx, t.hero.ty);
  K.prefect.heroStep.call(t.c, t.hero.tx, t.hero.ty);
  assert.equal(t.c.meter('prefect.violation'), 2, '階段へ向かった（1 回だけ）');
}
// ---- 女海賊：奪って積み荷に。身代金で 1 つ返す。倒すと、ぜんぶ戻る ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('pirate', t.hero.tx + 1, t.hero.ty, 30);
  t.run.relics = [{ id: 'dummyRelic' }];
  withRandom(0.1, () => K.pirate.skillHit.call(t.c, e, { skillId: 'piBig' }));
  assert.equal(t.c.meter('pirate.cargo'), 3, '総取り：3 つ');
  assert.ok(!t.run.relics.some((r) => r.id === 'dummyRelic'), 'レリックも積み荷に');
  assert.ok(e.forcePursue, '積み荷があると、追ってくる');
  K.pirate.choice.call(t.c, e, 'piAsk', 'accept');
  assert.equal(t.c.meter('pirate.cargo'), 2, '身代金で 1 つ');
  K.pirate.killed.call(t.c, e);
  assert.equal(t.c.meter('pirate.cargo'), 0, '倒すと、ぜんぶ戻る');
}
// ---- 女海賊：積み荷があると階段へ逃げ、着いたら次の階へ持ち去る（次の階で追ってくる） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('pirate', t.hero.tx + 4, t.hero.ty, 30);
  t.exp.map.stairs = { x: t.hero.tx + 4, y: t.hero.ty + 3 };
  assert.ok(!K.pirate.act.call(t.c, e), '積み荷が無ければ、逃げない');
  t.run.pirateCargo = [{ gold: 50 }, { gold: 50 }];
  const d0 = Math.max(Math.abs(e.tx - t.exp.map.stairs.x), Math.abs(e.ty - t.exp.map.stairs.y));
  assert.ok(K.pirate.act.call(t.c, e), '階段へ向かう');
  assert.ok(Math.max(Math.abs(e.tx - t.exp.map.stairs.x), Math.abs(e.ty - t.exp.map.stairs.y)) < d0, '階段に近づいた');
  for (let i = 0; i < 6 && t.exp.units.includes(e); i++) K.pirate.act.call(t.c, e);
  assert.ok(!t.exp.units.includes(e), '階段から降りていった');
  t.exp.rememberPursuer();
  assert.equal(t.run.pursuer?.speciesId, 'pirate', '次の階で、追ってくる');
  assert.equal(t.run.pirateCargo.length, 2, '積み荷は持ったまま');
}
// ---- 魔法学園の上級生：補習でスキルを 1 つ取り上げる。階を移っても戻らず、倒すと戻る ----
{
  const t = setup();
  t.run.runSkills = { flash: 1 };
  t.run.skillSlots = ['flash'];
  const w = t.exp.spawnEnemy('seniorWitch', t.hero.tx + 2, t.hero.ty, 30);
  assert.ok(!t.run.skillTaken.flash);
  K.seniorWitch.skillHit.call(t.c, w, { skillId: 'swRemedial' });
  assert.ok(t.run.skillTaken.flash, '取り上げられた');
  assert.match(t.c.heroSkill('flash'), /取り上げ/, '使えない');
  assert.match(t.c.skillBlocked('flash'), /取り上げ/, '理由');
  for (let i = 0; i < 20; i++) t.c.magicTick();
  assert.ok(t.run.skillTaken.flash, '時間では戻らない');
  K.seniorWitch.killed.call(t.c, w);
  assert.ok(!t.run.skillTaken.flash && !t.c.manaBlocked('flash'), '倒すと戻る');
}
// ---- 爪の大悪魔：玉座（中は歩くのに 2 ターン）・献上で HP が育つ・玉座の前では足裏で削る ----
{
  const t = setup();
  const f = t.exp.spawnEnemy('clawFiend', t.hero.tx + 1, t.hero.ty, 30);
  const other = t.exp.spawnEnemy('queenSucc', t.hero.tx - 2, t.hero.ty, 30);
  K.clawFiend.turnEnd.call(t.c);
  assert.ok(t.c.heroDomain('throne'), '玉座の領域');
  assert.ok(t.c.domainSlow(t.hero.tx, t.hero.ty), '玉座の中は、足が鈍る');
  const mp0 = t.c.hs.mp;
  K.clawFiend.turnEnd.call(t.c);
  assert.ok(t.c.hs.mp < mp0, '玉座の前で、足裏の下賜');
  const hp0 = f.maxHp;
  K.clawFiend.otherHit.call(t.c, other, { skillId: 'qsHeel' });
  assert.ok(f.maxHp > hp0 && t.c.meter('clawFiend.tribute') === 1, '献上で、HP が育つ');
}
// ---- 雨宿りのお姉さん：傘から出ると、濡れる（濃さが上がる） ----
{
  const t = setup();
  const r = t.exp.spawnEnemy('rainOnee', t.hero.tx + 2, t.hero.ty, 30);
  t.c.domainPlace(r, 'umbrella', { r: 1, turns: 8, label: '傘', at: { x: t.hero.tx, y: t.hero.ty }, attr: 'bust' });
  K.rainOnee.heroStep.call(t.c, t.hero.tx, t.hero.ty);
  assert.ok(t.run.roUnder, '傘の下');
  K.rainOnee.heroStep.call(t.c, t.hero.tx - 3, t.hero.ty);
  assert.equal(t.run.roWet, 3, '外へ出て、濡れた');
  const d0 = t.c.expDensity();
  K.rainOnee.turnEnd.call(t.c);
  assert.ok(t.c.expDensity() > d0 && t.run.roWet === 2, '濡れているあいだ、濃くなる');
}
// ---- いじめっ子：果てるとあだ名（次の冒険でも覚えている）。あだ名の分、強く吸う ----
{
  const t = setup();
  const b = t.exp.spawnEnemy('bully', t.hero.tx + 2, t.hero.ty, 30);
  const q = t.exp.spawnEnemy('queenSucc', t.hero.tx - 1, t.hero.ty, 30);
  K.bully.climaxStart.call(t.c, [{ unit: q }]);
  assert.deepEqual(t.save.persistent.bullyNicks, ['踏まれたいくん'], '果て方から、あだ名');
  assert.ok(K.bully.drainMul.call(t.c, b) > 1, 'あだ名の分、強く吸う');
  const acts = [{ skillId: 'byLock', category: 'bind', weight: 1 }];
  t.c.bound = { binders: [{ unit: q }] };
  K.bully.weights.call(t.c, b, acts, 1);
  assert.equal(acts[0].weight, 0, 'ほかの子の拘束には加わらない（ひとりじめ）');
  t.c.bound = null;
}
// ---- 慈愛の聖女：HP で段が変わる。告解で、台帳の子の幻を呼ぶ。洗礼で聖堂 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('pinkSaint', t.hero.tx + 3, t.hero.ty, 30);
  t.run.lossLedger = { girls: { queenSucc: { name: '女王さまサキュバス', exp: 100, climaxes: 2 }, hushCat: { name: 'ないしょの猫娘', exp: 50, climaxes: 1 } }, weak: {}, stats: {} };
  e.hp = Math.floor(e.maxHp * 0.6);
  K.pinkSaint.turnEnd.call(t.c);
  assert.equal(e.saintPhase, 2, '2 段目：告解');
  assert.equal(t.exp.units.filter((u) => u.shadeOf === e.id).length, 2, '台帳の子の幻');
  e.hp = Math.floor(e.maxHp * 0.3);
  K.pinkSaint.turnEnd.call(t.c);
  assert.ok(t.c.terrain().some((d) => d.domain === 'chapel'), '3 段目：聖堂');
  assert.ok(K.pinkSaint.drainMul.call(t.c, e, 'psTouch') > 1.1, '台帳の分、強く吸う');
}
// ---- 満員のお姉さん：人混み（分身）で前後をふさぐと、満員 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('crowdOnee', t.hero.tx + 2, t.hero.ty, 30);
  K.crowdOnee.skillHit.call(t.c, e, { skillId: 'coCrowd' });
  assert.ok(t.exp.units.filter((u) => u.crowdOf === e.id).length >= 2, '人混み');
  assert.ok(K.crowdOnee.drainMul.call(t.c, e) > 1, '満員');
  const before = [t.run.kills, t.run.gold, t.c.hs.exp];
  K.crowdOnee.killed.call(t.c, e);
  assert.deepEqual([t.run.kills, t.run.gold, t.c.hs.exp], before, '人混みが消えても討伐報酬は増えない');
  assert.equal(t.exp.units.filter((u) => u.crowdOf === e.id).length, 0, '本人を倒すと、人混みも消える');
}
console.log('stage5 girls: ok');
