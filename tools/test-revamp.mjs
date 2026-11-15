// 技の刷新（data/skillRevamp.js・battle/skillTypes.js）：62 体。必殺技は 2 つ・技の型・戦い方の強み
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { STYLE_OF } from '../src/data/enemyStyles.js';
import { REVAMP_ROSTER } from '../src/data/skillRevamp.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const finish = (c) => { for (let i = 0; i < 400 && c.director.busy(); i++) c.director.update(0.1); };
const spawn = (t, sp, dx, dy) => {
  const e = t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, 10);
  e.setDir(t.hero.tx - e.tx, t.hero.ty - e.ty);
  return e;
};

// 62 体：必殺技は 2 つ。選択肢を出す技は、残した誘いだけ。戦い方の枠に合っている
{
  const keep = new Set(B.temptation.choiceSkills);
  assert.equal(Object.keys(REVAMP_ROSTER).length, 62, '全員');
  for (const [id, skills] of Object.entries(REVAMP_ROSTER)) {
    const e = ENEMIES_BY_ID[id];
    // 看板の攻め（skillsSignature.js）：時限の技しか当てる技が残らない子は、当てる技も残して 3 つ
    const timedOnly = e.skills.length === 3 && e.skills.some((x) => SKILL_DEFS[x]?.timed) && e.skills.some((x) => SKILL_DEFS[x]?.setup);
    assert.equal(e.skills.length, timedOnly ? 3 : 2, `${id}：必殺技は 2 つ`);
    for (const s of e.skills) {
      assert.ok(SKILL_DEFS[s] && B.skills[s], `${id}：${s} が定義されている`);
      if (!keep.has(s)) assert.ok(!SKILL_DEFS[s].resist && !SKILL_DEFS[s].acceptStatus, `${id}：${s} は選択肢を出さない`);
    }
    const style = STYLE_OF[id];
    const defs = skills.map((s) => ({ def: SKILL_DEFS[s], range: B.skills[s].range ?? 1 }));
    if (style === 'tank') assert.ok(defs.every(({ def, range }) => range <= 2 || def.pullHero), `${id}：どっしりは遠くから撃たない`);
    if (style === 'rush') assert.ok(defs.some(({ def }) => def.pull || def.chargeBind), `${id}：せっかちは突進する`);
    if (style === 'stalker') assert.ok(defs.some(({ def }) => def.backSkill), `${id}：背後取りは背後技を持つ`);
  }
}

// 背後技：背後からだと大きく化け、正面からは弱い
{
  const drain = (behind) => {
    const t = setup();
    const e = spawn(t, 'mischievousDevil', 1, 0);
    t.hero.dir = behind ? { dx: -1, dy: 0 } : { dx: 1, dy: 0 };   // 背を向けている／向き合っている
    let mul = null;
    t.c.director.start = (o) => { mul = o.payload.mpMul; };
    withRandom(0.99, () => t.c.useSkill(e, 'weakPointDrain', {}));
    return mul;
  };
  const back = drain(true);
  const front = drain(false);
  assert.ok(back > front * 2, `背後からは強い（${back.toFixed(2)} > ${front.toFixed(2)}）`);
}

// すり抜け：主人公の背中側へ回り込んでから当てる
{
  const t = setup();
  t.hero.dir = { dx: 1, dy: 0 };
  const e = spawn(t, 'kissHunter', 3, 0);
  withRandom(0.99, () => t.c.useSkill(e, 'hunterDrainKiss', {}));
  assert.equal(e.tx, t.hero.tx - 1, '背中側へ回り込んだ');
  assert.equal(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty), 1);
}

// 引き寄せ：主人公が、その子のほうへ引き寄せられる。怪力バニーは、そのまま抱きしめる
{
  const t = setup();
  const e = spawn(t, 'blondeBunny', 3, 0);
  withRandom(0.99, () => t.c.useSkill(e, 'bunnyCleavageCall', {}));
  assert.equal(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty), 1, '谷間へ引き寄せられた');
  const u = setup();
  const p = spawn(u, 'powerBunny', 3, 0);
  withRandom(0.99, () => u.c.useSkill(p, 'powerBunnyGrab', {}));
  finish(u.c);
  assert.ok(u.c.bound, '引き寄せて、そのまま拘束');
  assert.equal(u.c.bound.styleEscapeMul, B.enemyStyle.tank.bindEscapeMul, 'どっしりの拘束は抜けにくい');
}

// その気が深まる：誘い上手の技を続けて受けると、残りターンが積み重なる
{
  const t = setup();
  const e = spawn(t, 'kitten', 1, 0);
  withRandom(0.99, () => t.c.useSkill(e, 'kittenDare', {}));
  finish(t.c);
  const st = () => t.save.currentRun.heroStatus.statuses.find((s) => s.id === 'tempted')?.turns ?? 0;
  const first = st();
  assert.ok(first > 0, 'その気にさせられた');
  withRandom(0.99, () => t.c.useSkill(e, 'kittenDare', {}));
  finish(t.c);
  assert.ok(st() > first, `深まった（${first} → ${st()}）`);
  assert.ok(st() <= B.skillTypes.deepen.maxTurns);
}

// 待ち伏せの飛びつき：飛びついて始まった拘束は抜けにくい
{
  const t = setup();
  const e = spawn(t, 'pleadingBunny', 2, 0);
  withRandom(0.99, () => t.c.useSkill(e, 'sneakyTaste', {}));
  finish(t.c);
  assert.ok(t.c.bound, '飛びついて拘束');
  assert.equal(t.c.bound.styleEscapeMul, B.enemyStyle.ambush.pounceEscapeMul);
}

// べったりの追いすがり：抜け出された直後に捕まえ直すと、長く抜けにくい
{
  const t = setup();
  const e = spawn(t, 'mikuGirl', 1, 0);
  t.c.startBound(e, ENEMIES_BY_ID.mikuGirl.bindSkills[0], true, { answer: 'resist', drainMul: 1 });
  const need0 = t.c.bound.requiredClicks;
  t.c.escapeBound('escape');
  assert.ok(e.escapedAt != null, '抜け出されたことを覚えている');
  e.bindImmune = false;
  t.c.escapeInvulnTurns = 0;
  t.c.startBound(e, ENEMIES_BY_ID.mikuGirl.bindSkills[0], true, { answer: 'resist', drainMul: 1 });
  assert.ok(t.c.bound.recatch, '追いすがりの拘束');
  assert.ok(t.c.bound.requiredClicks > need0, `抜けにくい（${need0} → ${t.c.bound.requiredClicks}）`);
  assert.ok(t.logs.some((l) => l.kind === 'clingRecatch'));
}

// せっかちの突進：隣まで詰めて当て、次の一手は捕まえにくる
{
  const t = setup();
  const e = spawn(t, 'pinkFox', 3, 0);
  withRandom(0.99, () => t.c.useSkill(e, 'foxHipAttack', {}));
  assert.equal(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty), 1, '突進で隣へ');
  finish(t.c);
  assert.ok(e.rushPrimed, '次は捕まえにくる');
  const acts = t.c.enemyActions(e, 1, true).actions;
  const bind = acts.filter((a) => a.category === 'bind').reduce((s, a) => s + a.weight, 0);
  assert.ok(bind > B.battle.baseWeights.bind * 3, '拘束の重みが大きい');
}

// 視界を奪う：ふわふわドリームで、夢の霧
{
  const t = setup();
  const e = spawn(t, 'dreamLady', 3, 0);
  withRandom(0.99, () => t.c.useSkill(e, 'fluffyDream', {}));
  finish(t.c);
  assert.ok(t.c.conditions.has('dreamFog'), '夢の霧');
}

// 合図：無言の催促で、近くのメイドが集まってくる
{
  const t = setup();
  const e = spawn(t, 'blondeMaid', 2, 0);
  const other = spawn(t, 'blondeMaid', 8, 3);
  withRandom(0.99, () => t.c.useSkill(e, 'silentUrge', {}));
  finish(t.c);
  assert.ok(other.lured, '呼ばれたメイドは、主人公を追ってくる');
  assert.ok(t.c.conditions.has('exhausted'), '当たれば疲弊');
}

// 術師：技で溜まる蓄積デバフが多い
{
  const t = setup();
  const e = spawn(t, 'angelGirl', 3, 0);
  withRandom(0.99, () => t.c.useSkill(e, 'holyLullaby', {}));
  finish(t.c);
  const g = t.save.currentRun.heroStatus.gauges.falseRelief;
  const base = SKILL_DEFS.holyLullaby.cond.gain;
  assert.ok(g >= base * B.enemyStyle.caster.condMul - 1e-9, `術師の蓄積デバフ（${g} ≥ ${base} × ${B.enemyStyle.caster.condMul}）`);
}

// 偽りの予告：頭上には「様子見」と出して、技を出す
{
  const t = setup();
  const e = spawn(t, 'backlessBeauty', 2, 0);
  e.intent = { kind: 'idle', feint: 'chainSwayTease' };
  let used = null;
  t.c.useSkill = (u, id) => { used = id; };
  t.c.prepareSkill = (u, id) => { used = id; };
  withRandom(0.5, () => t.c.enemyDecide(e, { dist: 2, sees: true }));
  assert.equal(used, 'chainSwayTease', '様子見のはずが、技を出した');
  // 予告を作るときも、偽りの技は「様子見」に見せる
  const u = setup();
  const f = spawn(u, 'backlessBeauty', 2, 0);
  let feinted = false;
  for (let i = 0; i < 200 && !feinted; i++) feinted = Boolean(u.c.rollIntent(f)?.feint);
  assert.ok(feinted, '偽りの予告が出ることがある');
}

// 貸し付け：回復してくれて、あとで取り立てる。払えなければ捕まる
{
  const t = setup();
  const e = spawn(t, 'nurse', 1, 0);
  t.c.hs.mp = 100;
  withRandom(0.99, () => t.c.useSkill(e, 'healingHands', {}));
  finish(t.c);
  assert.ok(t.c.hs.mp > 100 && e.loan, '回復して、貸しが付く');
  t.c.hs.mp = 2;
  t.exp.turnCount = e.loan.dueTurn;
  assert.equal(t.c.collectLoan(e), true);
  finish(t.c);
  assert.ok(t.c.bound, '払えなければ、そのまま捕まる');
  assert.ok(t.logs.some((l) => l.kind === 'loanCollected'));
}

// 祈り：まわりの仲間の HP を癒やす
{
  const t = setup();
  const e = spawn(t, 'angelSister', 2, 0);
  const ally = spawn(t, 'kitten', 2, 1);
  ally.hp = Math.round(ally.maxHp * 0.5);
  const hp = ally.hp;
  withRandom(0.99, () => t.c.useSkill(e, 'prayTogetherOffer', {}));
  finish(t.c);
  assert.ok(ally.hp > hp, '仲間が癒やされた');
}

// 写真のフラッシュ：目がくらむ
{
  const t = setup();
  const e = spawn(t, 'tia', 2, 0);
  withRandom(0.99, () => t.c.useSkill(e, 'selfieOffer', {}));
  finish(t.c);
  assert.ok(t.c.conditions.has('dazzled'), '目がくらむ');
}

console.log('skill revamp (62): ok');
