// File: tools/test-stage2-girls.mjs
// 2026-11-21：ステージ 2 の 10 人（docs/stage2/design.md）のしくみと、ステージごとの出現・ボス・新しい果て方
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { spawnWeightsFor, stageRoster } from '../src/data/stages.js';
import { ENEMIES } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { weakMul } from '../src/battle/weakness.js';
import { beamMul } from '../src/battle/girls/sexyBunny.js';
import { swapWithHero } from '../src/battle/girls/hipThief.js';
import { makeBoss } from '../src/battle/girls/princess.js';

const STAGE2 = ['nekoMaid', 'soleImp', 'sexyBunny', 'traineeSuccubus', 'bustOnee', 'hipOnee', 'hipThief', 'nigiIdol', 'thighBunny', 'princess'];

function setup(stageId = 'meadow') {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const ev = { texts: [], se: [] };
  exp.combat.on('fx', (f) => { if (f.type === 'callout') ev.texts.push(String(f.text)); });
  exp.combat.on('se', (s) => ev.se.push(s));
  return { save, exp, c: exp.combat, hero: exp.hero, ev };
}
const put = (t, id, dx, dy) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const kit = (id) => GIRL_KITS[id];

// ---- データがそろっている ----
for (const id of STAGE2) {
  const def = ENEMIES.find((e) => e.id === id);
  assert.ok(def && (def.homeStage ?? def.stage) === 2, `${id}：ステージ 2 で作った子`);
  assert.ok(kit(id), `${id}：しくみ`);
  assert.ok(SKILL_TREES[id], `${id}：スキルウェブ`);
  assert.ok(ENEMY_DIALOGUE[id]?.sys, `${id}：台詞`);
  assert.ok(B.girls[id], `${id}：しくみの数値`);
  for (const s of [def.normalSkill, ...def.bindSkills, ...def.skills]) {
    assert.ok(SKILL_DEFS[s], `${s}：技の定義`);
    assert.ok(SKILL_STAGES[s]?.name, `${s}：技の名前`);
    assert.ok(B.skills[s], `${s}：技の数値`);
  }
  for (const z of ['charm', 'cruel', 'tease']) for (const n of SKILL_TREES[id][z]) for (const eff of n.effects) if (eff.kind === 'skill') assert.ok(SKILL_DEFS[eff.id] && SKILL_STAGES[eff.id], `${eff.id}：ウェブで覚える技`);
}

// ---- ステージごとの出現：ほとんどはそのステージの子。ほかのエリアの子は少しだけ（2026-11-23。guestShare）。ボスは迷いこまない ----
{
  const p = createDefaultSave().persistent;
  const w2 = spawnWeightsFor(p, B, 'meadow');
  const w1 = spawnWeightsFor(p, B, 'dungeon');
  for (const e of ENEMIES) {
    if (e.npcOnly) continue;
    if (e.stage === 2) { assert.ok(w2[e.id] > 0, `${e.id} はステージ 2 に出る`); assert.ok(e.boss ? w1[e.id] === 0 : w1[e.id] < 0.5, `${e.id} はステージ 1 には少しだけ`); }
    else { assert.ok(w2[e.id] < 0.5, `${e.id} はステージ 2 には少しだけ`); }
  }
  assert.ok(w2.princess < w2.soleImp, 'おひめさま（分身）は少し出にくい');   // 2026-12-10：ねこみみメイドは屋敷へ移った
  assert.ok(stageRoster('mansion').has('headMaid') && !stageRoster('mansion').has('thiefChan'), 'ステージ 4（屋敷）は、ステージ 4 の子（2026-12-01）');
  assert.ok(stageRoster('brothel').has('pinkSaint') && !stageRoster('brothel').has('thiefChan') && !stageRoster('brothel').has('headMaid'), '大娼館は、最後のステージの 23 人（2026-12-05）');
  assert.ok(stageRoster('district').has('witchSuccubus') && !stageRoster('district').has('nekoMaid'), 'ステージ 3 は、ステージ 3 の子（2026-11-27）');
}

// ---- おひめさま：ふつうの階では分身。最後の階に本体 ----
{
  const t = setup();
  const u = put(t, 'princess', 2, 0);
  assert.ok(u.clone && !u.boss && u.decoyLook === 'ghost', 'ふつうは分身（半透明）');
  const t2 = setup();
  const v = put(t2, 'princess', 2, 0);
  const hp1 = v.maxHp / B.girls.princess.clone.hpMul;
  t2.save.currentRun.himeFavor = 2;
  t2.save.currentRun.himeCloneKills = 3;
  const w = t2.exp.spawnEnemy('nekoMaid', t2.hero.tx + 3, t2.hero.ty, 30);
  makeBoss(B, w, t2.save.currentRun);
  assert.ok(w.boss && Math.abs(w.girlBoost - 1.2) < 1e-9, '寵愛 2：吸う量 +20%');
  assert.ok(hp1 > 0);
  const t3 = setup();
  t3.save.currentRun.floor = t3.exp.dcfg.floorsPerDungeon;
  const boss = t3.exp.placeStageBoss(t3.exp.dcfg.floorsPerDungeon);
  assert.ok(boss?.boss && boss.speciesId === 'princess', '最後の階に、本体');
  assert.equal(t3.exp.placeStageBoss(t3.exp.dcfg.floorsPerDungeon), null, '本体は 1 体だけ');
  assert.equal(setup().exp.placeStageBoss(1), null, '最後の階でなければ、出ない');
  // 分身に果てさせられた：寵愛 +1
  const clone = put(t3, 'princess', 1, 0);
  const f0 = t3.save.currentRun.himeFavor ?? 0;
  kit('princess').climaxStart.call(t3.c, [clone]);
  assert.equal(t3.save.currentRun.himeFavor, f0 + 1, '寵愛 +1');
  assert.ok(Math.abs(boss.girlBoost - (1 + B.girls.princess.favor.perFavor * (f0 + 1))) < 1e-9, '本体が強くなる');
  assert.ok(Math.abs(t3.c.girlUnitMul(boss) - boss.girlBoost) < 1e-9, '吸う量に効く');
  // 本体の HP が減ると、仮面舞踏会（くわしくは test-stage2-events.mjs）
  const n0 = t3.exp.units.filter((u2) => u2.clone).length;
  boss.hp = Math.floor(boss.maxHp * 0.45);
  kit('princess').damaged.call(t3.c, boss);
  assert.ok(t3.exp.units.filter((u2) => u2.clone).length > n0, 'HP 50% を切ると、仮面舞踏会（分身がそろう）');
}

// ---- ねこみみメイド：経験値を直接つまみ食いする（我慢＝MP は盗まない。倒しても返らない）。シーフが近いと分け前を渡す ----
{
  const xpBelow = (c, lv, ex) => c.hs.level < lv || (c.hs.level === lv && c.hs.exp < ex);   // 経験値が減った
  const t = setup();
  const neko = put(t, 'nekoMaid', 1, 0);
  const mp0 = t.c.hs.mp;
  const [lv0, ex0] = [t.c.hs.level, t.c.hs.exp];
  const { steal } = await import('../src/battle/girls/nekoMaid.js');
  steal(t.c, neko, true);
  assert.ok(xpBelow(t.c, lv0, ex0) && neko.nekoLootN === 1, 'つまみ食いされた（経験値）');
  assert.equal(t.c.hs.mp, Math.min(mp0, t.c.hs.maxMp), '我慢は盗まない（レベルが下がった分、最大が下がるだけ）');
  assert.ok(t.c.meter('nekoMaid.snack') > 0, 'つまみ食い');
  const t2 = setup();
  const n2 = put(t2, 'nekoMaid', 1, 0);
  const th = put(t2, 'hipThief', 2, 1);
  steal(t2.c, n2, true);
  assert.equal(n2.nekoLootN, 0, 'シーフに渡した');
  assert.ok(th.nekoLootN > 0 && th.girlBoost > 1, 'もらった子が強くなる');
}

// ---- あしうら小悪魔：転ばせたら、にゅっこにゅっこ（細かい拍がたくさん） ----
{
  const t = setup();
  const sole = put(t, 'soleImp', 1, 0);
  const acts = () => [{ skillId: 'soleNyukko', weight: 1 }, { skillId: 'soleTrip', weight: 1 }];
  let a = acts();
  kit('soleImp').weights.call(t.c, sole, a, 1);
  assert.equal(a[0].weight, 0, '転んでいなければ、にゅっこにゅっこは来ない');
  kit('soleImp').skillHit.call(t.c, sole, { skillId: 'soleTrip' });
  a = acts();
  kit('soleImp').weights.call(t.c, sole, a, 1);
  assert.ok(a[0].weight > 1, '転んだら、にゅっこにゅっこ');
  const plan = t.c.strikePlan('soleNyukko', false, sole);
  assert.ok(plan.beats >= 8, `拍がたくさん（${plan.beats}）`);
}

// ---- セクシーバニー：距離で倍率。隣で撃ち抜かれると「撃ち抜かれて果てる」 ----
{
  const t = setup();
  assert.equal(beamMul(t.c, 1), B.girls.sexyBunny.beam.zeroMul);
  assert.equal(beamMul(t.c, 3), B.girls.sexyBunny.beam.nearMul);
  assert.equal(beamMul(t.c, 6), 1);
  const bunny = put(t, 'sexyBunny', 1, 0);
  const mp0 = t.c.hs.mp;
  kit('sexyBunny').strikeHit.call(t.c, bunny, { mpRate: 0.07, label: 'セクシービーム' });
  assert.ok(t.c.hs.mp < mp0, 'ゼロ距離で、さらに吸う');
  assert.equal(t.save.currentRun.girlClimaxTag?.kind, 'beamed');
  t.c.climaxBinders = () => [{ unit: bunny }];
  assert.equal(t.c.girlTagKind(), 'beamed', '撃ち抜かれて果てる');
  t.exp.turnCount += 3;
  assert.equal(t.c.girlTagKind(), null, '時間がたつと、ふつうの果て方');
}

// ---- 見習いサキュバス：自信で大胆に。近くの技をまねる ----
{
  const t = setup();
  const trn = put(t, 'traineeSuccubus', 1, 0);
  const { stageOf, addConf } = await import('../src/battle/girls/traineeSuccubus.js');
  assert.equal(stageOf(t.c), 0, 'はじめは控えめ');
  assert.ok(kit('traineeSuccubus').drainMul.call(t.c, trn, 'trnTouch') < 1, '控えめ：吸う量が少ない');
  addConf(t.c, 90, trn);
  assert.equal(stageOf(t.c), 2, '大胆');
  assert.ok(kit('traineeSuccubus').drainMul.call(t.c, trn, 'trnTouch') > 1, '大胆：吸う量が多い');
  const neko = put(t, 'nekoMaid', 2, 0);
  kit('traineeSuccubus').otherHit.call(t.c, neko, { skillId: 'nekoLick' });
  assert.equal(trn.mimicSeen?.skillId, 'nekoLick', 'ほかの子の技を覚えた');
  kit('traineeSuccubus').otherHit.call(t.c, neko, { skillId: 'nekoAll' });
  assert.equal(trn.mimicSeen?.skillId, 'nekoLick', '大技は、まねない');
  let used = null;
  t.c.useSkill = (e, id) => { used = id; };
  trn.gevRoll = 1;   // イベント「実習のお願い」は起こさない（ここでは見よう見まね）
  withRandom(0, () => kit('traineeSuccubus').act.call(t.c, trn));
  assert.equal(used, 'nekoLick', '見よう見まね');
  assert.ok(Math.abs(kit('traineeSuccubus').drainMul.call(t.c, trn, 'nekoLick') - B.girls.traineeSuccubus.conf.boldMul * B.girls.traineeSuccubus.mimic.mul) < 1e-9, 'まねた技は、弱め');
}

// ---- おっぱいお姉さん：眠っているあいだ、まわりが速く進む。甘えが高いと、抱きついてしまう ----
{
  const t = setup();
  const bo = put(t, 'bustOnee', 1, 0);
  assert.equal(t.c.stallMul(), 1);
  kit('bustOnee').skillHit.call(t.c, bo, { skillId: 'boDeep' });
  assert.ok(t.c.stallMul() > 1, '眠っているあいだ、時間稼ぎ');
  const acts = [{ skillId: 'boPafu', weight: 1 }];
  kit('bustOnee').weights.call(t.c, bo, acts, 1);
  assert.ok(acts[0].weight > 1, '眠っているときだけ、ぱふぱふ子守唄');
  assert.equal(withRandom(0, () => kit('bustOnee').forceTouch.call(t.c, bo)), null, '甘えが低いうちは、ふつうに叩ける');
  t.c.setMeter('bustOnee.amae', 60);
  assert.equal(withRandom(0, () => kit('bustOnee').forceTouch.call(t.c, bo)), 'bust', '甘え 50 から、抱きついてしまう');
  assert.ok(!['asleep', 'careless'].includes(SKILL_DEFS.boDeep.status.id) && !['asleep', 'careless'].includes(SKILL_DEFS.boLullaby.status.id), '拘束の抜けにくさを変える状態は使わない');
}

// ---- お尻お姉さん：構えている彼女を叩くと、受け止められて、お尻カウンター ----
{
  const t = setup();
  const ho = put(t, 'hipOnee', 1, 0);
  assert.equal(t.c.girlDefendMod(ho), null, '構えていなければ、ふつう');
  kit('hipOnee').skillHit.call(t.c, ho, { skillId: 'hoStance' });
  let used = null;
  t.c.useSkill = (e, id) => { used = id; };
  const mod = t.c.girlDefendMod(ho);
  assert.ok(mod?.dodge, '受け止められた（ダメージなし）');
  assert.equal(used, 'hoCounter', 'お尻カウンター');
  assert.equal(t.save.currentRun.hoCounters, 1);
  assert.equal(t.c.girlDefendMod(ho), null, '構えは解けた');
  t.save.currentRun.hoCounters = 3;
  assert.ok(kit('hipOnee').drainMul.call(t.c, ho, 'hoCounter') > 1.5, '返されるほど強い');
  assert.equal(t.save.currentRun.girlClimaxTag?.kind, 'countered');
}

// ---- お尻シーフ：入れ替え ----
{
  const t = setup();
  const th = put(t, 'hipThief', 1, 0);
  const h0 = { x: t.hero.tx, y: t.hero.ty };
  const e0 = { x: th.tx, y: th.ty };
  assert.ok(swapWithHero(t.c, th), '入れ替えた');
  assert.deepEqual({ x: t.hero.tx, y: t.hero.ty }, e0);
  assert.deepEqual({ x: th.tx, y: th.ty }, h0);
  const acts = [{ skillId: 'hthWall', weight: 1 }];
  t.c.exp.map.isWalkable = () => false;   // まわりが壁（行き止まり）
  kit('hipThief').weights.call(t.c, th, acts, 1);
  assert.ok(acts[0].weight > 1, '行き止まりで、壁ぎわお尻ばさみ');
  assert.ok(kit('hipThief').drainMul.call(t.c, th, 'hthPush') >= B.girls.hipThief.wall.wallMul, '壁ぎわでは吸う量が多い');
  assert.equal(t.save.currentRun.girlClimaxTag?.kind, 'cornered');
}

// ---- にぎにぎアイドル：手つなぎでついてくる。余裕がないと観察が上がる。囁きで拍が増える ----
{
  const t = setup();
  const idol = put(t, 'nigiIdol', 1, 0);
  kit('nigiIdol').skillHit.call(t.c, idol, { skillId: 'idolHold' });
  t.hero.moveTo(t.hero.tx - 3, t.hero.ty);
  const d0 = Math.abs(idol.tx - t.hero.tx);
  assert.equal(kit('nigiIdol').act.call(t.c, idol), true, '手をつないだまま、ついてくる');
  assert.ok(Math.abs(idol.tx - t.hero.tx) < d0);
  t.hero.moveTo(idol.tx - 1, idol.ty);
  t.c.hs.mp = Math.round(t.c.hs.maxMp * 0.2);
  const w0 = t.c.meter('nigiIdol.watch');
  kit('nigiIdol').turnEnd.call(t.c);
  assert.ok(t.c.meter('nigiIdol.watch') > w0, '余裕のない顔を見て、観察が上がる');
  const p0 = t.c.strikePlan('idolShake', false, idol).beats;
  kit('nigiIdol').skillHit.call(t.c, idol, { skillId: 'idolWhisper' });
  const p1 = t.c.strikePlan('idolShake', false, idol).beats;
  assert.equal(p1, p0 + B.girls.nigiIdol.hold.whisperBeats, '囁きのあとは、拍が増える（その技のパルスの拍から）');
  assert.ok(p1 > p0);
  assert.equal(t.c.strikePlan('idolShake', false, idol).beats, p0, '1 回だけ');
}

// ---- むちももバニー：刻みが 5 つで「足に弱い」+1% ----
{
  const t = setup();
  const tb = put(t, 'thighBunny', 1, 0);
  const w0 = weakMul(t.c.p, 'foot');
  for (let i = 0; i < 5; i++) kit('thighBunny').skillHit.call(t.c, tb, { skillId: 'tbTouch' });
  assert.ok(weakMul(t.c.p, 'foot') > w0, '刻まれた');
  assert.equal(t.c.meter('thighBunny.mark'), 0, '刻みは 0 に戻る');
  assert.ok(kit('thighBunny').drainMul.call(t.c, tb, 'tbTouch') < 1, '吸う量は少なめ');
}

console.log('stage2 girls: ok');
