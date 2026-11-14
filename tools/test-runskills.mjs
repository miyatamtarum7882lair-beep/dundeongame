// その冒険だけの技能（10体ごと）・魔法の矢・拠点の強化・堕ち度のアイテム・もちもちおしりのお姉さん
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import { RUN_SKILLS, ACTIVE_SKILLS, runSkillCandidates, runSkillDesc, activeSkillIds } from '../src/data/runSkills.js';
import { comboRateFor, attackPower, touchChanceAdd, expGainMul, drainTakenMul, densityGainMul } from '../src/battle/heroBonus.js';
import { corruptionState, shiftCorruption, raiseFall, resetFall, bestFallLevel } from '../src/data/corruption.js';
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
  run.runSkills = { swordCombo: 1, fistCombo: 1, attackCap: 1, drainGuard: 1, coolHead: 1, steadyHand: 1 };
  assert.ok(Math.abs(comboRateFor(s.save, B) - (base + B.runSkills.values.swordCombo)) < 1e-9, '剣の連撃率 +20%');
  assert.ok(attackPower(s.save, B) > B.weapons.sword.attack, '攻撃上限アップ');
  assert.ok(touchChanceAdd(s.save, B) < 0);
  assert.ok(expGainMul(s.save, B) === 1, '経験の糧は無くなった');
  assert.ok(drainTakenMul(s.save, B) < 1 && densityGainMul(s.save, B) < 1);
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

// 堕ち度：その冒険だけ（0〜5）。絶頂で 1 段上がる。アイテムで 1 段上げ下げ（0 より下・5 より上にはならない）
{
  const s = setup();
  const p = s.save.persistent;
  assert.equal(corruptionState(p).level, 0);
  p.stats.defeatCount = 30;
  assert.equal(corruptionState(p).level, 0, '負けた記録では上がらない');
  p.consumables.fallNectar = 1;
  s.combat.hs.mp = 10;
  assert.ok(s.combat.eco.useItem('fallNectar').ok);
  assert.equal(corruptionState(p).level, 1, '堕落の蜜で 1 段');
  assert.ok(s.combat.hs.mp > 10, '甘さで MP が戻る');
  p.consumables.purityWater = 3;
  for (let i = 0; i < 3; i++) s.combat.eco.useItem('purityWater');
  assert.equal(corruptionState(p).level, 0, '清めの聖水で下がる（0 まで）');
  assert.equal(shiftCorruption(p, 9), 5, '5 まで');
  assert.equal(raiseFall(p), 0, 'それ以上は上がらない');
  resetFall(p);
  assert.equal(corruptionState(p).level, 0, 'ダンジョンに入ると 0');
  assert.equal(bestFallLevel(p), 5, 'これまでの最高は残る');
  assert.ok(ITEMS.fallNectar && ITEMS.purityWater);
}

// もちもちおしりのお姉さん：宅配の要素がない
{
  const text = JSON.stringify([ENEMIES_BY_ID.yellowHip, ENEMY_DIALOGUE.yellowHip, ...['hipBumpDelivery', 'parcelHipHold', 'signHereOffer', 'expressHipDrop', 'cashOnDeliveryHip'].map((id) => DEFEAT_SKILLS[id])]);
  for (const w of ['配達', '宅配', 'お届け', '受領', 'サイン']) assert.ok(!text.includes(w), `「${w}」が残っている`);
  assert.equal(ENEMIES_BY_ID.yellowHip.name, 'もちもちおしりのお姉さん');
}
console.log('run skills / base upgrades / corruption items: ok');

// 堕ち度は、次の階・クリアで醒めない（ダンジョンに入るときだけ 0 に戻る）
{
  const { decayCorruption, CORRUPTION } = await import('../src/data/corruption.js');
  const p = createDefaultSave().persistent;
  shiftCorruption(p, 3);
  assert.equal(decayCorruption(p), 0);
  assert.equal(corruptionState(p).level, 3, '醒めない');
  assert.equal(CORRUPTION.max, 5);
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
  assert.ok(!A.timeStop && !RUN_SKILLS.some((x) => x.id === 'timeStop' || x.id === 'expBoost'), '時止め・経験の糧は無い');
  assert.ok(A.thunder.cooldown > A.whirl.cooldown && A.whirl.cooldown > A.shockwave.cooldown, '強いものほど長い');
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
  const cand5 = runSkillCandidates(run, B, s.save.persistent).filter((x) => x.active);
  assert.ok(cand5.every((x) => run.runSkills[x.id] > 0 && !x.weapon), '5 枠まで（出るのは、持っているスキルのレベル上げだけ）');
  const picks = s.combat.offerRunSkill();
  assert.ok(picks.every((id) => !RUN_SKILLS.find((x) => x.id === id).active || run.runSkills[id] > 0));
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
  // スキルレベル：もう一度選ぶと上がる（最大 levels.max）。強くなり、クールダウンが縮む。枠の場所はそのまま
  {
    const s = setup([['kitten', 6, 5]]);
    const run = s.save.currentRun;
    for (const id of ['heal', 'flash', 'focus']) learn(s, id);
    const cd1 = s.combat.skillCooldown('heal');
    const r1 = s.combat.skillA('heal').mpRate;
    learn(s, 'heal');
    assert.equal(run.runSkills.heal, 2);
    assert.deepEqual(activeSkillIds(run), ['heal', 'flash', 'focus'], 'レベル上げで枠の場所は変わらない');
    assert.ok(s.combat.skillA('heal').mpRate > r1 && s.combat.skillCooldown('heal') < cd1, 'Lv2：強く、早く');
    assert.ok(runSkillCandidates(run, B, s.save.persistent).some((x) => x.id === 'heal'), 'Lv3 まで候補に出る');
    learn(s, 'heal');
    assert.equal(run.runSkills.heal, B.runSkills.levels.max);
    assert.ok(!runSkillCandidates(run, B, s.save.persistent).some((x) => x.id === 'heal'), '最大なら出ない');
    assert.ok(/Lv|ターン/.test(runSkillDesc(ACTIVE_SKILLS.find((x) => x.id === 'heal'), B, 3)));
    // 武器のスキルは、1 回きり
    learn(s, 'whirl');
    assert.ok(!runSkillCandidates(run, B, s.save.persistent).some((x) => x.id === 'whirl'));
    // 集中のバフも、レベルの倍率
    learn(s, 'focus');
    s.combat.heroSkill('focus');
    assert.ok(Math.abs(s.combat.buffs.mult('damage') - (B.runSkills.active.focus.damageMul + B.runSkills.levels.grow.focus.damageMul)) < 1e-9);
  }
  // 封印の印：技も拘束も使えず、ついてくるだけ。ターンが過ぎると解ける
  {
    const s = setup([['kitten', 6, 5]]);
    learn(s, 'seal');
    assert.equal(s.combat.heroSkill('seal'), null);
    const e = s.enemies[0];
    assert.ok(e.sealTurns > 0);
    assert.equal(s.combat.enemyDecide(e, { dist: 1, sees: true }), 'move', '封印中は動くだけ');
    for (let i = 0; i < 10; i++) s.combat.skillTurnEnd();
    assert.equal(e.sealTurns, 0);
  }
  // 見切り・見切りの目：避けやすい
  {
    const s = setup([['kitten', 6, 5]]);
    const e0 = s.combat.evadeChance({ evade: 0.1 });
    learn(s, 'mikiri');
    s.combat.heroSkill('mikiri');
    const e1 = s.combat.evadeChance({ evade: 0.1 });
    assert.ok(e1 > e0 + 0.2 - 1e-9, `見切り ${e0} → ${e1}`);
    s.save.currentRun.runSkills.keenEye = 2;
    assert.ok(s.combat.evadeChance({ evade: 0 }) > 0, '見切りの目：もとは避けられない技でも');
  }
  // 不動の心：いまの状態異常を消し、しばらく新しくかからない
  {
    const s = setup([['kitten', 6, 5]]);
    learn(s, 'steadfast');
    s.combat.conditions.addStatus('careless', 3);
    assert.ok(s.combat.conditions.has('careless'));
    s.combat.heroSkill('steadfast');
    assert.ok(!s.combat.conditions.has('careless'));
    s.combat.conditions.addStatus('careless', 3);
    assert.ok(!s.combat.conditions.has('careless'), 'かからない');
  }
  // 聖なる棘：技を当ててきた子に、敵のターンのあとに返す
  {
    const s = setup([['kitten', 6, 5]]);
    learn(s, 'thornAura');
    s.combat.heroSkill('thornAura');
    const e = s.enemies[0];
    const hp = e.hp;
    s.combat.thornAuraMark(e);
    s.combat.thornStrike();
    assert.ok(e.hp < hp, '返した');
  }
  // 静かな呼吸・早い立ち直り
  {
    const s = setup([['kitten', 6, 5]]);
    learn(s, 'heal');
    const cd = s.combat.skillCooldown('heal');
    s.save.currentRun.runSkills.quickMind = 2;
    assert.ok(s.combat.skillCooldown('heal') < cd);
    s.save.currentRun.runSkills.calmBreath = 1;
    s.combat.hs.mp = 0;
    s.combat.skillTurnEnd();
    assert.ok(s.combat.hs.mp > 0);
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
    assert.ok(!cand.some((x) => x.active && !x.weapon && !(s.save.currentRun.runSkills[x.id] > 0)), '新しいスキルは出ない（持っているもののレベル上げだけ）');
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
