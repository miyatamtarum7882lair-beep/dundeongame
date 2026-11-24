// その冒険だけの技能（everyKills 体ごと）・武器技・汎用スキル・拠点の強化・堕ち度のアイテム
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import { RUN_SKILLS, ACTIVE_SKILLS, runSkillCandidates, runSkillDesc, activeSkillIds, weaponTechIds } from '../src/data/runSkills.js';
import { comboRateFor, attackPower, touchChanceAdd, expGainMul, drainTakenMul, densityGainMul } from '../src/battle/heroBonus.js';
import { corruptionState, shiftCorruption, raiseFall, resetFall, bestFallLevel } from '../src/data/corruption.js';
import { BASE_UPGRADES, ITEMS } from '../src/data/shopCatalog.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { DEFEAT_SKILLS } from '../src/data/defeatSkills.js';

function setup(specs = [['kissDevil', 6, 5]]) {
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

// everyKills 体倒すごとに、技能を選べる（選ばないこともできる）
{
  const N = B.runSkills.everyKills;
  assert.equal(N, 15, '2026-11-24：10 → 15 体');
  const s = setup(Array.from({ length: N * 2 + 1 }, (_, i) => ['kissDevil', 6 + (i % 6), 5 + Math.floor(i / 6)]));
  const offers = [];
  s.combat.on('runSkillOffer', (o) => offers.push(o));
  for (let i = 0; i < N - 1; i++) s.combat.killEnemy(s.enemies[i], 0);
  assert.equal(offers.length, 0);
  s.combat.killEnemy(s.enemies[N - 1], 0);
  assert.equal(offers.length, 1, `${N}体目で選べる`);
  assert.equal(offers[0].options.length, B.runSkills.offer);
  assert.equal(new Set(offers[0].options).size, offers[0].options.length, '同じ技能は並ばない');
  assert.ok(s.combat.chooseRunSkill(offers[0].options[0]));
  assert.equal(s.save.currentRun.runSkills[offers[0].options[0]], 1);
  for (let i = N; i < N * 2; i++) s.combat.killEnemy(s.enemies[i], 0);
  assert.equal(offers.length, 2, `${N * 2}体目でも`);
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
  assert.ok(!RUN_SKILLS.some((x) => x.id === 'levelRestore'), '取り戻すは無くした（行商ちゃんの「力を呼び戻す」と重なる）');
  // 魔力の泉：その冒険だけ最大MPが増える
  const mp0 = run.hero.maxMp;
  run.relicOffer = ['mpUp'];
  s.combat.chooseRelic('mpUp');
  assert.equal(run.hero.maxMp, mp0 + B.runSkills.values.mpUp);
  assert.equal(run.hero.tempMaxMp, B.runSkills.values.mpUp);
  assert.ok(RUN_SKILLS.every((x) => runSkillDesc(x, B).length > 4), '説明文');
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
  shiftCorruption(p, 1);
  assert.equal(corruptionState(p).level, 1);
  p.consumables.purityWater = 3;
  for (let i = 0; i < 3; i++) s.combat.eco.useItem('purityWater');
  assert.equal(corruptionState(p).level, 0, '清めの聖水で下がる（0 まで）');
  assert.equal(shiftCorruption(p, 9), 5, '5 まで');
  assert.equal(raiseFall(p), 0, 'それ以上は上がらない');
  resetFall(p);
  assert.equal(corruptionState(p).level, 0, 'ダンジョンに入ると 0');
  assert.equal(bestFallLevel(p), 5, 'これまでの最高は残る');
  assert.ok(!ITEMS.fallNectar && ITEMS.purityWater, '堕落の蜜は削除');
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

// 負け癖は外した（docs/debuffs.md）。自分から選んでも、永続デバフは付かない（付くのは果てた・負けたときだけ）
{
  const { voluntaryLose } = await import('../src/battle/enemyTraits.js');
  const s = setup([['kissDevil', 6, 5]]);
  assert.equal(voluntaryLose(s.combat, s.enemies[0]), false);
  assert.deepEqual(s.save.persistent.weak ?? {}, {});
}
console.log('voluntary lose habit: ok');

// スキル（押して使う）：武器技 2 ＋ 汎用スキル 2 の 4 枠。強いものほどクールダウンが長い
{
  const A = B.runSkills.active;
  assert.ok(ACTIVE_SKILLS.every((x) => A[x.id]?.cooldown > 0), 'クールダウンがある');
  assert.equal(B.runSkills.maxActive, 4);
  assert.ok(!['magic', 'shockwave', 'cleanse', 'drainBack', 'focus', 'thornAura', 'comboStance', 'parry', 'barrage', 'kiai', 'hedge', 'pinShot', 'meditate', 'holyChain'].some((id) => RUN_SKILLS.find((x) => x.id === id)), '整理したスキルは無い');
  const general = ACTIVE_SKILLS.filter((x) => !x.weapon);
  assert.ok(general.filter((x) => x.move).length >= 5, '動きのスキルが多め');
  assert.ok(A.thunder.cooldown > A.whirl.cooldown && A.whirl.cooldown > A.lunge.cooldown, '強いものほど長い');
  // 武器ごとに、固有技と範囲技の 2 つ（拳は正拳と発勁）
  for (const w of ['sword', 'fist', 'spear', 'bow', 'staff']) assert.equal(weaponTechIds(w).length, 2, w);
  assert.deepEqual(weaponTechIds('fist'), ['seiken', 'hakkei']);
  // 候補には必ずスキルが入る
  for (let k = 0; k < 30; k++) {
    const s = setup();
    const picks = s.combat.offerRunSkill();
    assert.ok(picks.some((id) => RUN_SKILLS.find((x) => x.id === id).active), '必ずスキルを 1 つ');
  }
  // 入ったとき：武器技 2 つ（Lv1）と、汎用スキル 1 つ
  const s = setup();
  const run = s.save.currentRun;
  s.combat.grantEntrySkill();
  assert.equal(run.runSkills.lunge, 1);
  assert.equal(run.runSkills.whirl, 1);
  const ids = activeSkillIds(run);
  assert.equal(ids.length, 3);
  assert.deepEqual(ids.slice(0, 2), ['lunge', 'whirl'], '固有技・範囲技が前');
  // 汎用スキルの枠（2）が埋まったら、新しい汎用スキルは出ない
  const more = ACTIVE_SKILLS.find((x) => !x.weapon && !run.runSkills[x.id]);
  run.runSkillOffer = [more.id];
  s.combat.chooseRunSkill(more.id);
  assert.equal(activeSkillIds(run).length, 4);
  const cand = runSkillCandidates(run, B, s.save.persistent).filter((x) => x.active);
  assert.ok(cand.every((x) => run.runSkills[x.id] > 0), '4 枠まで（出るのは、持っているスキルのレベル上げだけ）');
  assert.ok(cand.some((x) => x.id === 'lunge'), '武器技のレベル上げは出る');
  // 熟練：武器技をはじめから高いレベルで
  const s2 = setup();
  s2.save.persistent.baseUpgrades.mastery_sword = 2;
  s2.combat.grantEntrySkill();
  assert.equal(s2.save.currentRun.runSkills.lunge, 3, '熟練 2 段：Lv3 から');
}

// スキルの効き目
{
  const learn = (s, id) => {
    s.save.currentRun.runSkillOffer = [id];
    s.combat.chooseRunSkill(id);
  };
  // 旋風斬り：まわりの敵すべて。使うとクールダウン、ターンごとに戻る
  {
    const s = setup([['kissDevil', 6, 5], ['kissDevil', 4, 4], ['kissDevil', 9, 9]]);
    assert.ok(s.combat.skillBlocked('whirl'), '持つまで使えない');
    learn(s, 'whirl');
    const hp = s.enemies.map((e) => e.hp);
    assert.equal(s.combat.heroSkill('whirl'), null);
    assert.ok(s.enemies[0].hp < hp[0] && s.enemies[1].hp < hp[1] && s.enemies[2].hp === hp[2]);
    assert.equal(s.combat.skillWait('whirl'), B.runSkills.active.whirl.cooldown);
    assert.ok(/ターン/.test(s.combat.skillBlocked('whirl')));
    for (let i = 0; i < B.runSkills.active.whirl.cooldown; i++) s.combat.skillTick();
    assert.equal(s.combat.skillWait('whirl'), 0);
  }
  // 武器技のレベル：Lv5 まで。威力が上がり、Lv3 で押し返しが付く
  {
    const s = setup([['kissDevil', 6, 5]]);
    const run = s.save.currentRun;
    learn(s, 'whirl');
    const m1 = s.combat.skillA('whirl').mul;
    const cd1 = s.combat.skillCooldown('whirl');
    for (let i = 0; i < 2; i++) learn(s, 'whirl');
    assert.equal(run.runSkills.whirl, 3);
    assert.ok(s.combat.skillA('whirl').mul > m1 && s.combat.skillCooldown('whirl') < cd1, 'Lv3：強く、早く');
    assert.equal(s.combat.skillA('whirl').push, 1, 'Lv3：押し返す');
    s.combat.heroSkill('whirl');
    assert.equal(s.enemies[0].tx, 7, '押し返した');
    for (let i = 0; i < 2; i++) learn(s, 'whirl');
    assert.equal(run.runSkills.whirl, B.runSkills.levels.weaponMax);
    assert.ok(!runSkillCandidates(run, B, s.save.persistent).some((x) => x.id === 'whirl'), '最大なら出ない');
    assert.equal(s.combat.skillA('sweep').mul, B.runSkills.active.sweep.mul, '倍率は切り捨てない');
  }
  // スキルレベル：汎用はもう一度選ぶと上がる（最大 levels.max）。枠の場所はそのまま
  {
    const s = setup([['kissDevil', 6, 5]]);
    const run = s.save.currentRun;
    for (const id of ['heal', 'flash']) learn(s, id);
    const cd1 = s.combat.skillCooldown('heal');
    const r1 = s.combat.skillA('heal').mpRate;
    learn(s, 'heal');
    assert.equal(run.runSkills.heal, 2);
    assert.deepEqual(activeSkillIds(run), ['heal', 'flash'], 'レベル上げで枠の場所は変わらない');
    assert.ok(s.combat.skillA('heal').mpRate > r1 && s.combat.skillCooldown('heal') < cd1, 'Lv2：強く、早く');
    learn(s, 'heal');
    assert.equal(run.runSkills.heal, B.runSkills.levels.max);
    assert.ok(!runSkillCandidates(run, B, s.save.persistent).some((x) => x.id === 'heal'), '最大なら出ない');
    assert.ok(/Lv|ターン/.test(runSkillDesc(ACTIVE_SKILLS.find((x) => x.id === 'heal'), B, 3)));
  }
  // 動きのスキル：入れ替わり・駆け抜け・跳躍・飛び退き
  {
    const s = setup([['kissDevil', 8, 5]]);
    learn(s, 'swap');
    assert.equal(s.combat.heroSkill('swap'), null);
    assert.equal(s.hero.tx, 8, '入れ替わった');
    assert.equal(s.enemies[0].tx, 5);
    assert.ok(s.enemies[0].stunTurns >= 1, '戸惑う');
    const t = setup([['kissDevil', 20, 20]]);
    t.hero.setDir?.(1, 0);
    t.hero.dir = { dx: 1, dy: 0 };
    learn(t, 'sprint');
    assert.equal(t.combat.heroSkill('sprint'), null);
    assert.equal(t.hero.tx, 5 + B.runSkills.active.sprint.dist, '駆け抜けた');
    const v = setup([['kissDevil', 6, 5]]);
    v.hero.dir = { dx: 1, dy: 0 };
    learn(v, 'vault');
    assert.equal(v.combat.heroSkill('vault'), null);
    assert.equal(v.hero.tx, 5 + B.runSkills.active.vault.dist, '敵を越えて跳んだ');
  }
  // 封印の印：技も拘束も使えず、ついてくるだけ。ターンが過ぎると解ける
  {
    const s = setup([['kissDevil', 6, 5]]);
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
    const s = setup([['kissDevil', 6, 5]]);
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
    const s = setup([['kissDevil', 6, 5]]);
    learn(s, 'steadfast');
    s.combat.conditions.addStatus('careless', 3);
    assert.ok(s.combat.conditions.has('careless'));
    s.combat.heroSkill('steadfast');
    assert.ok(!s.combat.conditions.has('careless'));
    s.combat.conditions.addStatus('careless', 3);
    assert.ok(!s.combat.conditions.has('careless'), 'かからない');
  }
  // 静かな呼吸・早い立ち直り
  {
    const s = setup([['kissDevil', 6, 5]]);
    learn(s, 'heal');
    const cd = s.combat.skillCooldown('heal');
    s.save.currentRun.runSkills.quickMind = 2;
    assert.ok(s.combat.skillCooldown('heal') < cd);
    s.save.currentRun.runSkills.calmBreath = 1;
    s.combat.hs.mp = 0;
    s.combat.skillTurnEnd();
    assert.ok(s.combat.hs.mp > 0);
  }
  // 癒し・冷や水・結界・気配消し（枠は 2 つなので、2 つずつ）
  {
    const s = setup([['kissDevil', 6, 5]]);
    for (const id of ['heal', 'coolSplash']) learn(s, id);
    s.combat.hs.mp = 10;
    s.save.currentRun.expDensity = 100;
    s.combat.heroSkill('heal');
    assert.ok(s.combat.hs.mp > 10);
    s.combat.heroSkill('coolSplash');
    assert.ok(s.save.currentRun.expDensity < 100);
    s.save.currentRun.skillSlots = [];
    s.save.currentRun.runSkills = {};
    for (const id of ['barrier', 'stealth']) learn(s, id);
    s.combat.heroSkill('barrier');
    assert.ok(s.combat.buffs.mult('drainTaken') < 1);
    s.combat.heroSkill('stealth');
    assert.ok(s.combat.buffs.has('stealth'));
    // 汎用スキルの枠（2）が埋まっていたら、新しい汎用スキルは候補に出ない（武器技は出る）
    const cand = runSkillCandidates(s.save.currentRun, B, s.save.persistent);
    assert.ok(!cand.some((x) => x.active && !x.weapon && !(s.save.currentRun.runSkills[x.id] > 0)), '新しいスキルは出ない（持っているもののレベル上げだけ）');
    assert.ok(cand.some((x) => x.active && x.weapon));
  }
  // 昔の「魔法」キーは、枠 1 のスキル
  {
    const s = setup([['kissDevil', 6, 5]]);
    learn(s, 'whirl');
    assert.equal(s.combat.heroMagic(), null);
    assert.ok(s.combat.skillWait('whirl') > 0);
  }
}
console.log('active skills: ok');
