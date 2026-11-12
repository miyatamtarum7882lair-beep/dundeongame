// 技で果てる「その子のシーン」：必殺技・連携技で MP が尽きたら、拘束ではなく、その子ひとりのシーンで絶頂する
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { ENEMIES } from '../src/data/enemies.js';
import { SOLO_SCENES, soloSceneFor } from '../src/data/soloScenes.js';
import { SOLO_GAZE, SOLO_BURST } from '../src/data/soloScenesCD.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';

const realRandom = Math.random;
const withRandom = (v, fn) => { Math.random = () => v; try { return fn(); } finally { Math.random = realRandom; } };

function setup(race = 'pinkSuccubus', { partner = null } = {}) {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 2, ty: 2 });
  const enemy = new Unit({ id: 2, kind: 'enemy', speciesId: race, name: race, tx: 3, ty: 2, level: 1, maxHp: 60 });
  const units = [hero, enemy];
  let other = null;
  if (partner) {
    other = new Unit({ id: 3, kind: 'enemy', speciesId: partner, name: partner, tx: 2, ty: 3, level: 1, maxHp: 60 });
    units.push(other);
  }
  const walk = () => true;
  const exp = {
    hero, units, walk, map: { isWalkable: walk },
    unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null,
    refresh: () => {}, turnCount: 0
  };
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000 });
  const combat = new Combat(B, save, exp);
  const logs = [];
  combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { combat, save, hero, enemy, other, logs };
}
const runClimax = (combat) => {
  for (let i = 0; i < 400 && combat.climax.isClimax(); i++) combat.climax.update(0.1);
};
const finishStage = (combat) => {
  for (let i = 0; i < 300 && combat.director.busy(); i++) combat.director.update(0.1);
};

// 台詞：全員ぶん（見抜き・責め 3 つ・絶頂・余韻）
{
  for (const e of ENEMIES) {
    const s = SOLO_SCENES[e.id];
    assert.ok(s, `${e.id} のシーンがある`);
    assert.ok(s.see && s.peak && s.after, `${e.id}：見抜き・絶頂・余韻`);
    assert.equal(s.tease.length, 3, `${e.id}：責めは 3 つ`);
  }
  assert.ok(soloSceneFor('nobody', 'bust').tease.length === 3, '台詞の無い子は、部位ごとの仮の台詞');
}

// 必殺技で MP が尽きた：拘束ではなく、その子のシーンで絶頂する（画面が無いときは、すぐ絶頂して閉じる）
{
  const t = setup();
  const { combat, save, enemy } = t;
  combat.hs.mp = 2;
  const hp0 = combat.hs.hp;
  const lv0 = combat.hs.level;
  const count0 = save.currentRun.climaxCount ?? 0;
  withRandom(0.5, () => combat.useSkill(enemy, 'manaPlunder', {}));
  finishStage(combat);
  assert.equal(combat.bound, null, '拘束はされない');
  assert.ok(t.logs.some((l) => l.kind === 'soloSceneStart'), 'シーンが始まる');
  assert.ok(combat.climax.isClimax(), '絶頂が始まる');
  runClimax(combat);
  assert.equal(combat.solo, null, '絶頂が終わると、シーンは閉じる');
  assert.equal(save.currentRun.climaxCount, count0 + 1, '絶頂の回数');
  assert.ok(combat.hs.hp < hp0, 'HP が減る');
  assert.ok(combat.hs.level < lv0, '経験値を大きく吸われて、レベルが下がる');
  assert.ok(save.persistent.soloClimax.pinkSuccubus.skill >= 1, 'その子の技で果てた回数を覚える');
  assert.equal(combat.hs.mp, combat.hs.maxMp, '絶頂のあとは MP が戻る（余韻）');
}

// 普通の攻撃で MP が尽きた：これまでどおり、捕まって拘束へ
{
  const t = setup();
  t.combat.hs.mp = 1;
  assert.equal(t.combat.soloFinisherSkill({ category: 'attack' }), false);
  assert.equal(t.combat.soloFinisherSkill({ category: 'bind' }), false);
  assert.equal(t.combat.soloFinisherSkill({ category: 'special' }), true);
}

// 画面があるとき：見抜き・責めの間は絶頂しない。画面が絶頂させ（soloPeak）、余韻のあとで閉じる（soloEnd）
{
  const t = setup();
  const { combat } = t;
  let shown = null;
  combat.on('soloScene', (info) => { shown = info; });
  let ended = false;
  combat.on('soloClimaxEnd', () => { ended = true; });
  assert.equal(combat.startSoloScene([t.enemy], { skillId: 'manaPlunder' }), true);
  assert.ok(shown && shown.lines.tease.length === 3 && shown.units[0] === t.enemy, '画面に台詞と子を渡す');
  assert.equal(combat.climax.isClimax(), false, '責めの間は、まだ絶頂しない');
  assert.equal(combat.startSoloScene([t.enemy], {}), false, '重ねては始まらない');
  combat.soloEnd();
  assert.ok(combat.solo, '絶頂する前には閉じない');
  assert.equal(combat.soloPeak(), true);
  combat.soloEnd();
  assert.ok(combat.solo, '絶頂の最中は閉じない');
  runClimax(combat);
  assert.ok(ended, '絶頂が終わったと知らせる');
  assert.ok(combat.solo, '余韻の間は、まだ開いている');
  combat.soloEnd();
  assert.equal(combat.solo, null, '余韻のあとで閉じる');
  assert.equal(combat.canSoloScene(), false, '余韻（絶頂のあと）の間は、次のシーンは始まらない');
}

// HP が尽きる絶頂：その子に負けたことになり、シーンは閉じる
{
  const t = setup();
  const { combat } = t;
  combat.hs.hp = 1;
  let closed = null;
  combat.on('soloSceneEnd', (p) => { closed = p; });
  combat.startSoloScene([t.enemy], { skillId: 'manaPlunder' });
  assert.ok(combat.defeated, '負ける');
  assert.equal(combat.defeated.raceId, 'pinkSuccubus', '負けた相手はシーンの子');
  assert.equal(combat.solo, null);
  assert.ok(closed?.defeated);
}

// 連携技で MP が尽きた：二人のシーン
{
  const t = setup('kitten', { partner: 'mikuGirl' });
  const { combat } = t;
  combat.hs.mp = 1;
  let shown = null;
  combat.on('soloScene', (info) => { shown = info; });
  assert.equal(combat.soloAfterCombo({ a: t.enemy, b: t.other, def: { name: 'テスト連携' } }), true);
  assert.equal(shown.units.length, 2, '二人');
  assert.equal(shown.kind, 'combo');
  assert.equal(shown.lines.after, SOLO_SCENES.mikuGirl.after, '余韻は、もう一人の子');
  combat.hs.mp = 200;
  combat.solo = null;
  assert.equal(combat.soloAfterCombo({ a: t.enemy, b: t.other, def: { name: 'x' } }), false, 'MP が残っていれば、シーンにならない');
}

// シーンの最中は、拘束されない（わざと受けたあとの連鎖・MP 切れの捕獲・ほかの子の拘束技）
{
  const t = setup('kitten', { partner: 'mikuGirl' });
  const { combat } = t;
  let shown = false;
  combat.on('soloScene', () => { shown = true; });
  assert.equal(combat.startSoloScene([t.enemy], { skillId: 'kittenTease' }), true);
  assert.ok(shown);
  combat.startBound(t.other, 'levelDrainKiss', true, { answer: 'accept', drainMul: 1 });
  assert.equal(combat.bound, null, 'ほかの子の拘束技でも、捕まらない');
  assert.equal(combat.mpZeroCapture(t.other), false, 'MP 切れの捕獲も起きない');
  combat.deliberateApproach(t.other, 'kittenTease', 0);
  assert.equal(combat.bound, null, 'わざと受けたあとの捕獲も起きない');
  combat.soloPeak();
  runClimax(combat);
  combat.soloEnd();
  assert.equal(combat.solo, null);
}

// C・D の台詞：全員ぶん
for (const e of ENEMIES) {
  assert.equal(SOLO_GAZE[e.id]?.length, 2, `${e.id}：見とれて果てる`);
  assert.equal(SOLO_BURST[e.id]?.length, 2, `${e.id}：暴発`);
}

// 果て方の分け方：攻撃とも言えない誘い（gentle）→ C、ほかの必殺技 → B
{
  const t = setup();
  assert.equal(t.combat.soloKindOf('mikuBlowKiss'), 'gaze', '投げキッスで果てる → 見とれて果てる');
  assert.equal(SKILL_DEFS.manaPlunder.gentle, undefined);
  assert.equal(t.combat.soloKindOf('manaPlunder'), 'skill', '必殺技 → その子のシーン');
}

// C：見とれて果てる。責めは無く、いきなり果てる
{
  const t = setup('mikuGirl');
  let shown = null;
  t.combat.on('soloScene', (info) => { shown = info; });
  assert.equal(t.combat.startSoloScene([t.enemy], { skillId: 'mikuBlowKiss', kind: 'gaze' }), true);
  assert.equal(shown.kind, 'gaze');
  assert.equal(shown.lines.tease, undefined, '責めは無い');
  assert.equal(shown.lines.peak, SOLO_GAZE.mikuGirl[0], '「こんな攻撃で……」');
  t.combat.soloPeak();
  runClimax(t.combat);
  t.combat.soloEnd();
  assert.equal(t.save.persistent.soloClimax.mikuGirl.gaze, 1, '見とれて果てた回数を覚える');
}

// D：焦らされたまま逃げると「凝縮」が残る。何かが当たると、焦らしていた子の前で暴発する
{
  const t = setup('kitten', { partner: 'mikuGirl' });
  const { combat } = t;
  combat.condenseAfterEscape({ edged: false, binders: [{ unit: t.enemy }] });
  assert.equal(combat.conditions.has('condensed'), false, '焦らされていなければ、何も残らない');
  combat.condenseAfterEscape({ edged: true, binders: [{ unit: t.enemy }] });
  assert.ok(combat.conditions.has('condensed'), '凝縮が残る');
  assert.ok(t.logs.some((l) => l.kind === 'condensedEscape'));
  let shown = null;
  combat.on('soloScene', (info) => { shown = info; });
  assert.equal(combat.tryBurst(t.other, 'mikuBlowKiss'), true, '当たったら暴発');
  assert.equal(shown.kind, 'burst');
  assert.equal(shown.units[0], t.enemy, '暴発のシーンは、焦らしていた子');
  assert.equal(shown.lines.peak, SOLO_BURST.kitten[0]);
  assert.equal(combat.conditions.has('condensed'), false, '凝縮は消える');
  assert.equal(combat.tryBurst(t.other), false, '凝縮していなければ、暴発しない');
  t.save.currentRun.expDensity = 400;
  combat.soloPeak();
  runClimax(combat);
  // 出し切れなかった：濃さは半分残り、MP は半分しか戻らない
  assert.equal(Math.round(t.save.currentRun.expDensity), 400 * B.solo.burstKeep.density, '濃さは半分残る');
  assert.equal(combat.hs.mp, Math.round(combat.hs.maxMp * B.solo.burstKeep.mp), 'MP は半分しか戻らない');
  assert.ok(t.logs.some((l) => l.kind === 'densityHalfSpent'));
  combat.soloEnd();
  // 焦らしていた子がいなければ、当てた子の前で
  const u = setup('kitten', { partner: 'mikuGirl' });
  u.combat.condenseAfterEscape({ edged: true, binders: [{ unit: { speciesId: 'nobody' } }] });
  let s2 = null;
  u.combat.on('soloScene', (info) => { s2 = info; });
  u.combat.tryBurst(u.other);
  assert.equal(s2.units[0], u.other);
}

// 1 回のパルスで失うのは、レベル 10 段ぶんまで
{
  const t = setup();
  Object.assign(t.combat.hs, { level: 5000, hpLevel: 5000, exp: 0 });
  const r = t.combat.drainHeroExp(100000);
  assert.ok(r.levelsLost <= B.battle.drainPulseMaxLevels, 'どんなに大きくても、10 段まで（' + r.levelsLost + '）');
  assert.ok(t.combat.hs.level >= 5000 - B.battle.drainPulseMaxLevels);
  t.combat.hs.exp = 100000;
  const small = t.combat.drainHeroExp(0.01);
  assert.equal(small.levelsLost, 0, '小さな吸い上げは、そのまま');
}

// パルスの上限は、間隔に応じて（尻の重い責め 3.6 秒なら 20 段・バキュームキス 0.4 秒なら少し）
{
  const t = setup();
  const lv = (sec) => {
    Object.assign(t.combat.hs, { level: 5000, hpLevel: 5000, exp: 0 });
    return t.combat.drainHeroExp(1e9, { pulseSec: sec }).levelsLost;
  };
  assert.equal(lv(3.6), 20, '重い責め（3.6 秒ごと）は 20 段まで');
  assert.equal(lv(B.battle.drainPulseRefSec), B.battle.drainPulseMaxLevels, '基準の間隔は 10 段');
  assert.equal(lv(0.4), B.battle.drainPulseLevelsRange[0], 'バキュームキス（0.4 秒ごと）は、いちばん少なく');
  Object.assign(t.combat.hs, { level: 5000, hpLevel: 5000, exp: 0 });
  assert.equal(t.combat.drainHeroExp(1e9).levelsLost, B.battle.drainPulseMaxLevels, '間隔の無い吸い上げは 10 段');
}

// 予告：受けても MP が尽きない技は（焦らし）
{
  const t = setup();
  const e = t.enemy;
  e.intent = { kind: 'special', skillId: 'manaPlunder' };
  t.combat.hs.mp = t.combat.hs.maxMp;
  t.combat.markIntentEdge(e);
  assert.equal(e.intent.edge, true, 'MP が十分あれば、焦らし');
  t.combat.hs.mp = 2;
  t.combat.markIntentEdge(e);
  assert.equal(e.intent.edge, false, 'MP が尽きるなら、果てる');
  e.intent = { kind: 'bind', skillId: 'levelDrainKiss' };
  t.combat.markIntentEdge(e);
  assert.equal(e.intent.edge, undefined, '拘束の予告は、そのまま');
}

// 絶頂の最中は、パルスの上限が大きい（たくさん吸われる）
{
  const t = setup();
  t.combat.climax.isClimax = () => true;
  const lv = (sec) => {
    Object.assign(t.combat.hs, { level: 5000, hpLevel: 5000, exp: 0 });
    return t.combat.drainHeroExp(1e12, sec ? { pulseSec: sec } : {}).levelsLost;
  };
  assert.equal(lv(0.5), Math.round(3 * B.battle.drainPulseClimaxMul), '技で果てるシーン（0.5 秒ごと）：3 段 → 12 段');
  assert.equal(lv(3.6), B.battle.drainPulseClimaxMax, '重い責め：20 段 → 上限の 60 段');
  assert.equal(lv(null), Math.round(B.battle.drainPulseMaxLevels * B.battle.drainPulseClimaxMul), '間隔の無い吸い上げ：10 段 → 40 段');
}

console.log('solo scene: ok');
