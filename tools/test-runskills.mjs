// その冒険だけの技能（10体ごと）・魔法の矢・拠点の強化・堕ち度のアイテム・もちもちおしりのお姉さん
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import { RUN_SKILLS, ACTIVE_SKILLS, runSkillCandidates, runSkillDesc, activeSkillIds } from '../src/data/runSkills.js';
import { comboRateFor, attackPower, touchChanceAdd, expGainMul, drainTakenMul, densityGainMul } from '../src/battle/heroBonus.js';
import { corruptionPoints, corruptionState, shiftCorruption, corruptionBreakdown } from '../src/data/corruption.js';
import { BASE_UPGRADES, ITEMS } from '../src/data/shopCatalog.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { DEFEAT_SKILLS } from '../src/data/defeatSkills.js';

function setup(specs = [['kitten', 6, 5]]) {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 5, ty: 5 });
  const enemies = specs.map(([raceId, tx, ty], i) => new Unit({ id: 2 + i, kind: 'enemy', speciesId: raceId, name: raceId, tx, ty, level: 1, maxHp: 100 }));
  const units = [hero, ...enemies];
  const walk = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30;
  const exp = {
    hero, units, walk, turnCount: 0, map: { isWalkable: walk, isVisible: () => true },
    unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null, refresh: () => {}, removeUnit: (u) => units.splice(units.indexOf(u), 1), stepToward: () => false,
    enemyDist: (e) => Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty))
  };
  const save = createDefaultSave();
  const combat = new Combat(B, save, exp);
  const logs = [];
  combat.on('log', (kind) => logs.push(kind));
  return { combat, save, hero, enemies, logs, exp };
}

// 10体倒すごとに、技能を選べる（選ばないこともできる）
{
  const s = setup(Array.from({ length: 21 }, (_, i) => ['kitten', 6 + (i % 5), 5 + Math.floor(i / 5)]));
  const offers = [];
  s.combat.on('runSkillOffer', (o) => offers.push(o));
  for (let i = 0; i < 9; i++) s.combat.killEnemy(s.enemies[i], 0);
  assert.equal(offers.length, 0);
  s.combat.killEnemy(s.enemies[9], 0);
  assert.equal(offers.length, 1, '10体目で選べる');
  assert.equal(offers[0].options.length, B.runSkills.offer);
  assert.equal(new Set(offers[0].options).size, offers[0].options.length, '同じ技能は並ばない');
  assert.ok(s.combat.chooseRunSkill(offers[0].options[0]));
  assert.equal(s.save.currentRun.runSkills[offers[0].options[0]], 1);
  for (let i = 10; i < 20; i++) s.combat.killEnemy(s.enemies[i], 0);
  assert.equal(offers.length, 2, '20体目でも');
  assert.equal(s.combat.chooseRunSkill(null), false, '選ばない');
  assert.ok(s.logs.includes('runSkillSkip'));
}

// 技能の効き目
{
  const s = setup();
  const run = s.save.currentRun;
  const base = comboRateFor(s.save, B);
  run.runSkills = { swordCombo: 1, fistCombo: 1, attackCap: 1, drainGuard: 1, coolHead: 1, expBoost: 1, steadyHand: 1 };
  assert.ok(Math.abs(comboRateFor(s.save, B) - (base + B.runSkills.values.swordCombo)) < 1e-9, '剣の連撃率 +20%');
  assert.ok(attackPower(s.save, B) > B.weapons.sword.attack, '攻撃上限アップ');
  assert.ok(touchChanceAdd(s.save, B) < 0);
  assert.ok(expGainMul(s.save, B) > 1 && drainTakenMul(s.save, B) < 1 && densityGainMul(s.save, B) < 1);
  run.expDensity = 0;
  s.combat.hs.mp = 1;
  s.combat.addDensity(100);
  assert.equal(run.expDensity, 100 * densityGainMul(s.save, B), '濃くなりにくい');
  // 取り戻す：入ったときより下がったときだけ選べる
  run.entryHero = { level: 5, exp: 10, hpLevel: 5, maxHp: 100, maxMp: 300 };
  run.hero.level = 5;
  run.hero.exp = 10;
  assert.ok(!runSkillCandidates(run).some((x) => x.id === 'levelRestore'));
  run.hero.level = 3;
  assert.ok(runSkillCandidates(run).some((x) => x.id === 'levelRestore'));
  run.runSkillOffer = ['levelRestore'];
  s.combat.chooseRunSkill('levelRestore');
  assert.equal(run.hero.level, 5, 'レベルが戻る');
  assert.ok(!runSkillCandidates(run).some((x) => x.id === 'levelRestore'), '一度きり');
  // 魔力の泉：その冒険だけ最大MPが増える
  const mp0 = run.hero.maxMp;
  run.runSkillOffer = ['mpUp'];
  s.combat.chooseRunSkill('mpUp');
  assert.equal(run.hero.maxMp, mp0 + B.runSkills.values.mpUp);
  assert.equal(run.hero.tempMaxMp, B.runSkills.values.mpUp);
  assert.ok(RUN_SKILLS.every((x) => runSkillDesc(x, B).length > 4), '説明文');
}

// 魔法の矢：覚えるまで使えない。覚えたら、離れた敵を撃てる（MP を使う）
{
  const s = setup([['kitten', 9, 5]]);
  assert.ok(s.combat.magicBlocked());
  s.save.currentRun.runSkills = { magic: 1 };
  assert.equal(s.combat.magicBlocked(), null);
  const mp0 = s.combat.hs.mp;
  const hp0 = s.enemies[0].hp;
  assert.equal(s.combat.heroMagic(), null);
  assert.ok(s.enemies[0].hp < hp0, '当たった');
  assert.equal(s.combat.hs.mp, mp0, 'MP は使わない');
  assert.ok(/ターン/.test(s.combat.magicBlocked()), '撃ったあとは、クールダウン');
  for (let i = 0; i < B.runSkills.values.magicCooldown; i++) s.combat.magicTick();
  assert.equal(s.combat.magicBlocked(), null, '10 ターンで、また撃てる');
  const far = setup([['kitten', 20, 5]]);
  far.save.currentRun.runSkills = { magic: 1 };
  assert.ok(far.combat.magicBlocked(), '遠すぎると撃てない');
}

// 拠点の強化：上限が増え、新しい強化がある
{
  assert.ok(Object.keys(BASE_UPGRADES).length >= 10);
  assert.ok(BASE_UPGRADES.maxMp.max >= 10);
  const s = setup();
  s.save.persistent.baseUpgrades = { expBonus: 1 };
  assert.ok(expGainMul(s.save, B) > 1);
  assert.ok(!BASE_UPGRADES.swordForm && !BASE_UPGRADES.fistForm, '剣の型・拳の型は、武器の熟練へ');
  s.save.persistent.baseUpgrades.startVial = 2;
  s.save.persistent.consumables.manaVial = 0;
  s.combat.eco.applyNewRun();
  assert.equal(s.save.persistent.consumables.manaVial, 2, '小瓶の持ち込み');
}

// 堕ち度：内訳・アイテムで上げ下げ（0 より下にはならない）
{
  const s = setup();
  const p = s.save.persistent;
  p.stats.defeatCount = 3;
  const pts0 = corruptionPoints(p);
  assert.equal(pts0, 9);
  assert.ok(corruptionBreakdown(p).some((r) => r.label === '敗北した' && r.pts === 9));
  p.consumables.fallNectar = 1;
  s.combat.hs.mp = 10;
  assert.ok(s.combat.eco.useItem('fallNectar').ok);
  assert.equal(corruptionPoints(p), pts0 + B.fallItems.nectarPts, '堕落の蜜で上がる');
  assert.ok(s.combat.hs.mp > 10, '甘さで MP が戻る');
  assert.equal(corruptionState(p).level, 2);
  p.consumables.purityWater = 3;
  for (let i = 0; i < 3; i++) s.combat.eco.useItem('purityWater');
  assert.equal(corruptionPoints(p), 0, '清めの聖水で下がる（0 まで）');
  p.stats.defeatCount = 4;
  assert.equal(corruptionPoints(p), 3, '下げすぎた分は持ち越さない');
  assert.equal(shiftCorruption(p, 5), 5);
  assert.ok(ITEMS.fallNectar && ITEMS.purityWater);
}

// もちもちおしりのお姉さん：宅配の要素がない
{
  const text = JSON.stringify([ENEMIES_BY_ID.yellowHip, ENEMY_DIALOGUE.yellowHip, ...['hipBumpDelivery', 'parcelHipHold', 'signHereOffer', 'expressHipDrop', 'cashOnDeliveryHip'].map((id) => DEFEAT_SKILLS[id])]);
  for (const w of ['配達', '宅配', 'お届け', '受領', 'サイン']) assert.ok(!text.includes(w), `「${w}」が残っている`);
  assert.equal(ENEMIES_BY_ID.yellowHip.name, 'もちもちおしりのお姉さん');
}
console.log('run skills / base upgrades / corruption items: ok');

// 堕ち度は、次の階・クリア・拠点に戻るたびに 1 段下がる
{
  const { decayCorruption, CORRUPTION } = await import('../src/data/corruption.js');
  const p = createDefaultSave().persistent;
  p.stats.defeatCount = 15;   // 45 点 → 溺れ（3）
  assert.equal(corruptionState(p).level, 3);
  decayCorruption(p);
  assert.equal(corruptionState(p).level, 2, '1 段下がる');
  decayCorruption(p); decayCorruption(p);
  assert.equal(corruptionState(p).level, 0);
  decayCorruption(p);
  assert.equal(corruptionPoints(p), 0, '0 点まで');
  p.stats.defeatCount = 100;   // 最大を超えていても
  p.corruptionShift = 0;
  decayCorruption(p);
  assert.equal(corruptionState(p).level, 4, '堕落 → 虜');
  assert.ok(CORRUPTION.thresholds.length === 6);
}

// MP が半分以上なら、濃さはほとんど上がらない
{
  const s = setup();
  s.combat.hs.mp = s.combat.hs.maxMp;
  const hi = s.combat.addDensity(100);
  s.combat.hs.mp = Math.round(s.combat.hs.maxMp * 0.3);
  const lo = s.combat.addDensity(100);
  assert.ok(hi < lo * 0.3, 'MP が多いと、ほとんど濃くならない');
}

// 拘束中の焦らしは、MP 10% ほどから（好みや焦らさせ癖があっても 14% まで）
{
  assert.ok(B.scent.edgeAt <= 0.1 && B.scent.edgeAtMax <= 0.15);
  for (const t of Object.values(B.expDensity.tastes)) assert.ok((t.edgeAtAdd ?? 0) <= 0.05);
}

// 負け癖：手を出した子だけ。上限 10。こすり合わせで共有しない
{
  assert.equal(B.habit.loseMax, 10);
  assert.equal(B.teach.loseCatchUpChance, 0);
}

// 一時状態・蓄積デバフのゲージは、次の階でリセット
{
  assert.equal(B.conditioning.floorCarry, 0);
}
console.log('fall decay / density / edge / lose habit: ok');

// 負け癖：自分から選んだときだけ（受け入れた・印に乗った・見とれ続けた・あきらめた）
{
  const { voluntaryLose } = await import('../src/battle/enemyTraits.js');
  const s = setup([['kitten', 6, 5]]);
  const lose = s.save.persistent.debuffs.loseHabit.byRace;
  const r = Math.random;
  Math.random = () => 0;
  try {
    s.combat.useSkill(s.enemies[0], 'kittenTouch', {});
    for (let i = 0; i < 40 && s.combat.director.busy(); i++) s.combat.director.update(0.1);
    assert.ok(!(lose.kitten > 0), 'ふつうに技を受けただけでは上がらない');
  } finally {
    Math.random = r;
  }
  assert.ok(voluntaryLose(s.combat, s.enemies[0]));
  assert.equal(lose.kitten, 1);
  lose.kitten = B.habit.loseMax;
  assert.equal(voluntaryLose(s.combat, s.enemies[0]), false, '上限 10');
  // 擦り付け合いに見とれ続けると、その二人に 1 段（1 回だけ）
  const g = setup([['kitten', 8, 5], ['mikuGirl', 9, 5]]);
  const pair = g.combat.bonds.start(g.enemies[0], g.enemies[1]);
  for (let i = 0; i < Math.ceil(B.habit.loseOn.gazeSec / 0.1) + 5; i++) g.combat.bonds.gazeTick(pair, 1, 0.1);
  const gl = g.save.persistent.debuffs.loseHabit.byRace;
  assert.equal(gl.kitten, 1);
  assert.equal(gl.mikuGirl, 1);
  for (let i = 0; i < 200; i++) g.combat.bonds.gazeTick(pair, 1, 0.1);
  assert.equal(gl.kitten, 1, '組ごとに 1 回');
}
console.log('voluntary lose habit: ok');

// スキル（押して使う）：十数種類。強いものほどクールダウンが長い。左上は 5 枠まで。10 体ごとの候補に必ず 1 つ
{
  assert.ok(ACTIVE_SKILLS.length >= 12, '十数種類');
  const A = B.runSkills.active;
  assert.ok(ACTIVE_SKILLS.every((x) => A[x.id]?.cooldown > 0), 'クールダウンがある');
  assert.ok(A.timeStop.cooldown > A.thunder.cooldown && A.thunder.cooldown > A.whirl.cooldown && A.whirl.cooldown > A.shockwave.cooldown, '強いものほど長い');
  // 候補には必ずスキルが入る
  for (let k = 0; k < 30; k++) {
    const s = setup();
    const picks = s.combat.offerRunSkill();
    assert.ok(picks.some((id) => RUN_SKILLS.find((x) => x.id === id).active), '必ずスキルを 1 つ');
  }
  // 武器のスキル 2 枠・ほかのスキル 3 枠。埋まったら、新しいスキルは候補に出ない（武器のスキルが前）
  const s = setup();
  const run = s.save.currentRun;
  const five = ['heal', 'whirl', 'flash', 'lunge', 'focus'];
  for (const id of five) {
    run.runSkillOffer = [id];
    s.combat.chooseRunSkill(id);
  }
  assert.deepEqual(activeSkillIds(run), ['whirl', 'lunge', 'heal', 'flash', 'focus'], '武器のスキルが前、それぞれ覚えた順');
  assert.ok(!runSkillCandidates(run, B, s.save.persistent).some((x) => x.active), '5 枠まで');
  const picks = s.combat.offerRunSkill();
  assert.ok(picks.every((id) => !RUN_SKILLS.find((x) => x.id === id).active));
}

// スキルの効き目
{
  const learn = (s, id) => {
    s.save.currentRun.runSkillOffer = [id];
    s.combat.chooseRunSkill(id);
  };
  // 旋風斬り：まわりの敵すべて。使うとクールダウン、ターンごとに戻る
  {
    const s = setup([['kitten', 6, 5], ['kitten', 4, 4], ['kitten', 9, 9]]);
    assert.ok(s.combat.skillBlocked('whirl'), '覚えるまで使えない');
    learn(s, 'whirl');
    const hp = s.enemies.map((e) => e.hp);
    assert.equal(s.combat.heroSkill('whirl'), null);
    assert.ok(s.enemies[0].hp < hp[0] && s.enemies[1].hp < hp[1] && s.enemies[2].hp === hp[2]);
    assert.equal(s.combat.skillWait('whirl'), B.runSkills.active.whirl.cooldown);
    assert.ok(/ターン/.test(s.combat.skillBlocked('whirl')));
    for (let i = 0; i < B.runSkills.active.whirl.cooldown; i++) s.combat.skillTick();
    assert.equal(s.combat.skillWait('whirl'), 0);
  }
  // 衝撃波：押し返してひるませる
  {
    const s = setup([['kitten', 6, 5]]);
    learn(s, 'shockwave');
    s.combat.heroSkill('shockwave');
    assert.equal(s.enemies[0].tx, 6 + B.runSkills.active.shockwave.push);
    assert.ok(s.enemies[0].stunTurns >= 1);
  }
  // 時止め・閃光：ひるむ
  {
    const s = setup([['kitten', 6, 5], ['kitten', 20, 20]]);
    learn(s, 'timeStop');
    s.combat.heroSkill('timeStop');
    assert.ok(s.enemies.every((e) => e.stunTurns >= B.runSkills.active.timeStop.turns), '階の敵すべて');
  }
  // 癒し・冷や水・集中・結界・気配消し
  {
    const s = setup([['kitten', 6, 5]]);
    for (const id of ['heal', 'coolSplash', 'focus', 'barrier', 'stealth']) learn(s, id);
    s.combat.hs.mp = 10;
    s.save.currentRun.expDensity = 100;
    s.combat.heroSkill('heal');
    assert.ok(s.combat.hs.mp > 10);
    s.combat.heroSkill('coolSplash');
    assert.ok(s.save.currentRun.expDensity < 100);
    const d0 = s.combat.buffs.mult('damage');
    s.combat.heroSkill('focus');
    assert.ok(s.combat.buffs.mult('damage') > d0);
    s.combat.heroSkill('barrier');
    assert.ok(s.combat.buffs.mult('drainTaken') < 1);
    s.combat.heroSkill('stealth');
    assert.ok(s.combat.buffs.has('stealth'));
    // ほかのスキルの枠（3）が埋まっていたら、ほかのスキルは候補に出ない（武器のスキルは出る）
    const cand = runSkillCandidates(s.save.currentRun, B, s.save.persistent);
    assert.ok(!cand.some((x) => x.active && !x.weapon));
    assert.ok(cand.some((x) => x.active && x.weapon));
  }
  // 魔法の矢の古い呼び方も、そのまま使える
  {
    const s = setup([['kitten', 9, 5]]);
    learn(s, 'magic');
    assert.equal(s.combat.heroMagic(), null);
    assert.ok(s.combat.skillWait('magic') > 0);
  }
}
console.log('active skills: ok');
