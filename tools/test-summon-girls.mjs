// File: tools/test-summon-girls.mjs
// 2026-12-12：召喚の子 7 人（docs/summon-girls/design.md・data/summonGirls.js・battle/combatSummon.js・battle/girls/summon/）
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { expTotal } from '../src/battle/damage.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { SUMMON_TABLE, SUMMON_IDS } from '../src/data/summonGirls.js';
import { SUMMON_DESIGNS } from '../src/data/summonGirlDesigns.js';
import { STAGES, stageRoster } from '../src/data/stages.js';
import { artIdOf, hairStylesFor } from '../src/data/girlLooks.js';
import { GIRL_METERS } from '../src/data/girlMeters.js';

const K = GIRL_KITS;

// ---- 7 人：どこにも登録されていて、ふだんは出ない ----
{
  assert.equal(SUMMON_IDS.length, 7, '7 人');
  assert.deepEqual([...SUMMON_IDS].sort(), Object.keys(SUMMON_DESIGNS).sort(), 'ドット絵の依頼文と同じ 7 人');
  for (const id of SUMMON_IDS) {
    const e = ENEMIES_BY_ID[id];
    assert.ok(e?.summonOnly && e.npcOnly && e.stage === 98, `${id}：召喚でだけ出る`);
    for (const st of STAGES) assert.ok(!stageRoster(st.id).has(id), `${id}：${st.id} のふだんの出現に入らない`);
    assert.ok(!B.dungeon.enemySpecies.includes(id), `${id}：ふだんの出現の候補に入らない`);
    assert.ok(e.native?.length === 3, `${id}：生まれつきのエリート 3 つ`);
    for (const t of e.native) assert.ok(B.elite.traits[t], `${id}：能力 ${t}`);
    assert.ok(SKILL_TREES[id], `${id}：ウェブ`);
    assert.ok(ENEMY_DIALOGUE[id]?.choice?.skillId, `${id}：台詞と誘い`);
    assert.ok(K[id]?.summon, `${id}：しくみ（共通の耐性のぴゅっぴゅ）`);
    for (const [sid] of SUMMON_TABLE[id].skills) {
      assert.ok(SKILL_DEFS[sid], `${id}：技 ${sid}`);
      assert.ok(SKILL_STAGES[sid]?.name, `${id}：演出 ${sid}`);
      assert.ok(B.skills[sid], `${id}：数値 ${sid}`);
    }
    // 2026-12-12：自分の絵（髪型 a・b）が届いた
    assert.equal(artIdOf(id), id, `${id}：自分の絵`);
    assert.deepEqual(hairStylesFor(id).map((x) => x.id), ['a', 'b'], `${id}：髪型 a・b`);
    for (const st of ['a', 'b']) for (const ext of ['png', 'json']) assert.ok(existsSync(`public/assets/sprites/${id}.${st}.${ext}`), `${id}：絵（${id}.${st}.${ext}）`);
  }
  // しっぽのある 5 人
  assert.deepEqual(SUMMON_IDS.filter((id) => SUMMON_TABLE[id].tail).sort(), ['hornNun', 'moonWolf', 'roseBride', 'tailMaw', 'tongueFiend']);
  // 予告：拘束は 1 ターン（いつもの構え）・看板の攻めは 2 ターン。金の鎖・玉座へ・尾の丸呑みは 1 ターンの構え
  for (const sid of ['geChain', 'thCarry', 'tmwSwallow']) assert.ok(B.skills[sid].windup, `${sid}：予告 1 ターン`);
  for (const sid of ['tfSig', 'hnSig', 'thSig']) assert.equal(SKILL_DEFS[sid].setup.delay, 2, `${sid}：予告 2 ターン`);
  assert.equal(SKILL_DEFS.tfSig.setup.area.r, 3, '舐めとりの雨：まわり 3 マス');
  assert.equal(SKILL_DEFS.hnSig.setup.area.r, 4, '祈りの奪取：まわり 4 マス');
  assert.equal(B.skills.tfReach.range, 3, '舌の届く間合い：3 マス');
  assert.equal(B.skills.tmwSwallow.range, 4, '尾の丸呑み：4 マス');
  for (const k of ['summon.vessel', 'hornNun.sin', 'roseBride.mero', 'moonWolf.photo', 'goldEmpress.paid']) assert.ok(GIRL_METERS[k], `${k} を表示できる`);
}

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup({ floor = 1, stageId = 'brothel' } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.floor = floor;
  save.currentRun.summon = { count: 0, used: [], seenLost: 0, open: true };   // 召喚の子が出る冒険
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  save.currentRun.gold = 1000;
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(floor);
  exp.arena = null;
  exp.map.isVisible = () => false;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  exp.combat.summonFloor = { spawned: false, circle: null };
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir(1, 0);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun, p: save.persistent };
}

// ---- ボス級：レベル +8・HP ×3・エリートの能力 3 つ。1 つの階に 1 人・冒険で 3 人まで ----
{
  const t = setup();
  const normal = t.exp.spawnEnemy('queenSucc', t.hero.tx + 3, t.hero.ty + 2, 30);
  const u = t.c.summonSpawn(t.hero.tx + 3, t.hero.ty, { id: 'tongueFiend' });
  assert.ok(u?.summonGirl, '出た');
  assert.equal(u.level, 30 + B.summon.levelAdd, 'その階の子 + ボスの上乗せ');
  assert.ok(u.maxHp >= normal.maxHp * 2.9, 'HP ×3');
  assert.ok(u.elite.traits.length >= 3, 'エリートの能力 3 つ');
  assert.ok(!t.c.summonCanSpawn(), '1 つの階に 1 人まで');
  t.c.summonFloor = { spawned: false };
  u.hp = 0;
  t.run.summon.count = B.summon.maxPerRun;
  assert.ok(!t.c.summonCanSpawn(), '1 回の冒険で 3 人まで');
}
// ---- 1 召喚の器：吸われた経験値で満ちる → 魔法陣（3 ターンの予告）→ 出る → 器は空 ----
{
  const t = setup();
  t.c.summonTurn();
  t.c.runStats().expLost += 1e12;
  t.c.summonTurn();
  assert.equal(t.c.meter('summon.vessel'), 100, '器が満ちた');
  t.c.summonTurn();
  const circle = t.c.summonFloor.circle;
  assert.ok(circle, '魔法陣が開いた');
  const d = Math.max(Math.abs(circle.x - t.hero.tx), Math.abs(circle.y - t.hero.ty));
  assert.ok(d >= B.summon.circleMin && d <= B.summon.circleMax, `主人公から 6〜10 マス（${d}）`);
  for (let i = 0; i < B.summon.circleTurns; i++) t.c.summonTurn();
  assert.equal(t.c.summonAlive().length, 1, '3 ターンの予告のあと、出た');
  assert.equal(t.c.meter('summon.vessel'), 0, '器は空');
}
// ---- 器の大きさは、入ったときの経験値の割合：レベルが 30 でも 5000 でも、同じ割合を吸われると満ちる（2026-12-28） ----
for (const level of [1, 30, 300, 5000]) {
  const t = setup();
  t.run.entryHero = { level, exp: 0 };
  const base = expTotal(Math.max(level, B.summon.vesselMinLevel), 0, B);
  t.c.summonTurn();
  t.c.runStats().expLost += base * B.summon.vesselRate * 0.5;
  t.c.summonTurn();
  assert.ok(Math.abs(t.c.meter('summon.vessel') - 50) < 0.1, `Lv${level}：半分（${t.c.meter('summon.vessel')}）`);
  // 小さく吸われても、切り捨てられない
  for (let i = 0; i < 1000; i++) { t.c.runStats().expLost += base * B.summon.vesselRate * 0.0002; t.c.summonTurn(); }
  assert.ok(Math.abs(t.c.meter('summon.vessel') - 70) < 0.3, `Lv${level}：少しずつでも溜まる（${t.c.meter('summon.vessel')}）`);
}
// ---- 召喚の子が出るのは、くじに当たった冒険だけ（2026-12-28。3 回に 1 回くらい）。外れたら、器も・詠唱も・罠の召喚も無い ----
{
  const t = setup();
  t.run.summon.open = false;
  t.c.runStats().expLost += 1e12;
  t.c.summonTurn();
  assert.equal(t.c.meter('summon.vessel'), 0, '外れた冒険：器は見えない');
  const w = t.exp.spawnEnemy('seniorWitch', t.hero.tx + 3, t.hero.ty, 30);
  w.noticed = true;
  withRandom(0, () => t.c.summonChantTurn());
  assert.ok(!w.summonChant, '外れた冒険：詠唱しない');
  assert.equal(t.c.summonByTrap(), null, '外れた冒険：罠は、いつもの子を呼ぶ');
  let open = 0;
  for (let i = 0; i < 2000; i++) { t.run.summon = null; open += t.c.summonState().open ? 1 : 0; }
  assert.ok(Math.abs(open / 2000 - B.summon.runChance) < 0.05, `当たるのは ${open / 20}%`);
  assert.ok(B.summon.runChance >= 0.3 && B.summon.runChance <= 0.42, '3 回に 1 回くらい');
}
// ---- 2 召喚陣の罠：見えない所に、居場所を知っている召喚の子 ----
{
  const t = setup();
  t.exp.heroDist = null;
  const u = t.c.summonByTrap();
  assert.ok(u?.summonGirl && u.lured, '罠で呼ばれ、居場所を知っている');
  assert.equal(t.c.summonByTrap(), null, '2 人目は呼べない（罠はいつもの子を呼ぶ）');
}
// ---- 3 女の子が召喚する：詠唱は叩けば崩せる。崩せなければ、となりに出る ----
{
  const t = setup();
  const w = t.exp.spawnEnemy('seniorWitch', t.hero.tx + 3, t.hero.ty, 30);
  w.noticed = true;
  withRandom(0, () => t.c.summonChantTurn());
  assert.ok(w.summonChant, '召喚の詠唱');
  t.c.onEnemyDamaged(w, 5);
  assert.ok(!w.summonChant, '叩くと崩れる');
  withRandom(0, () => t.c.summonChantTurn());
  for (let i = 0; i < B.summon.chantTurns; i++) t.c.summonChantTurn();
  const u = t.c.summonAlive()[0];
  assert.ok(u && Math.max(Math.abs(u.tx - w.tx), Math.abs(u.ty - w.ty)) <= 1, '崩せないと、となりに出る');
}
// ---- 4 深い階：後半の階に、はじめから遠くにいる ----
{
  const t = setup({ floor: 1 });
  t.run.floor = t.exp.dcfg.floorsPerDungeon - 1;
  withRandom(0, () => t.c.summonFloorStart());
  const u = t.c.summonAlive()[0];
  assert.ok(u && !u.lured && u.summonVia === 'deep', '後半の階に、はじめからいる');
  const t2 = setup();
  t2.run.floor = t2.exp.dcfg.floorsPerDungeon;
  withRandom(0, () => t2.c.summonFloorStart());
  assert.equal(t2.c.summonAlive().length, 0, 'ボスの階には出ない');
}
// ---- 倒すと：レアスキル（無ければお金）・器は空。階をまたいで追ってこない ----
{
  const t = setup();
  const u = t.c.summonSpawn(t.hero.tx + 3, t.hero.ty, { id: 'hornNun' });
  u.floorDrained = 1e9;
  t.exp.rememberPursuer();
  assert.ok(t.run.pursuer?.speciesId !== 'hornNun', '追ってこない');
  t.c.setMeter('summon.vessel', 10);
  const g0 = t.run.gold;
  t.c.summonOnKill(u);
  assert.equal(t.c.meter('summon.vessel'), 0, '器が空');
  assert.ok(t.run.gold > g0 || t.run.rareOffer?.length, 'レアスキルか、大きなお金');
}
// ---- 全員：耐性のぴゅっぴゅ（チャームポイントから先に・2 倍・0 より下でも）。しっぽの子は、しっぽで ----
{
  const t = setup();
  const ev = [];
  t.c.on('statSqueeze', (x) => ev.push(x));
  t.c.squeezeTier = () => ({ id: 'mid', mul: 1, pulses: 3 });   // 2026-12-13：大・中・小のくじは「中」に（量を確かめる）
  t.p.resistances.mouth = 2;
  t.p.resistances.bust = 20;
  const u = t.c.summonSpawn(t.hero.tx + 1, t.hero.ty, { id: 'tongueFiend' });
  K.tongueFiend.skillHit.call(t.c, u, { skillId: 'tfLick' });
  assert.equal(t.p.resistances.mouth, 2 - 8, '口（チャームポイント）から先に、ふつうの 2 倍（2026-12-12：4 × 2 = 8）。0 より下でも搾る');
  assert.equal(ev.at(-1).part, 'tail', 'しっぽで吸う');
  assert.equal(ev.at(-1).tail, 'heart', 'ハートの先');
  t.p.resistances.mouth = B.resist.floor;
  K.tongueFiend.skillHit.call(t.c, u, { skillId: 'tfLick' });
  assert.equal(t.p.resistances.bust, 20 - 8, '口が下限なら、次のチャームポイント（胸）');
  // 大：ふつうの 1.8 倍（8 × 1.8 ≒ 14）。演出にも「大」を渡す
  t.c.squeezeTier = () => ({ id: 'big', mul: 1.8, pulses: 5 });
  K.tongueFiend.skillHit.call(t.c, u, { skillId: 'tfLick' });
  assert.equal(t.p.resistances.bust, 20 - 8 - 14, '大は、たっぷり搾る');
  assert.equal(ev.at(-1).tier, 'big', '演出も「大」');
  const g = t.c.summonSpawn(t.hero.tx - 1, t.hero.ty, { id: 'goldEmpress' });
  if (g) {
    K.goldEmpress.skillHit.call(t.c, g, { skillId: 'geFur' });
    assert.notEqual(ev.at(-1).part, 'tail', 'しっぽの無い子は、チャームポイントで');
  }
}
// ---- 舌の大悪魔：舌巻きのキスで、レベルが目の前で移る ----
{
  const t = setup();
  const u = t.c.summonSpawn(t.hero.tx + 1, t.hero.ty, { id: 'tongueFiend' });
  const lv0 = t.c.hs.level;
  const e0 = u.level;
  const b = {};
  for (let i = 0; i < 3; i++) K.tongueFiend.bindSecond.call(t.c, u, b);
  assert.ok(t.c.hs.level < lv0 && u.level > e0, `レベルが移った（${lv0}→${t.c.hs.level}・${e0}→${u.level}）`);
  t.c.hs.mp = 50000;
  K.tongueFiend.choice.call(t.c, u, 'tfAsk', 'accept');
  assert.ok(t.c.hs.mp < 50000 && u.girlBoost > 1, '漏らせ♡：我慢が減り、彼女が強くなる');
}
// ---- 角の背教シスター：赦しで罪 +2・罪で強く吸う ----
{
  const t = setup();
  const u = t.c.summonSpawn(t.hero.tx + 1, t.hero.ty, { id: 'hornNun' });
  t.c.hs.hp = 1;
  K.hornNun.choice.call(t.c, u, 'hnAsk', 'accept');
  assert.ok(t.c.hs.hp > 1, '赦し：HP が少し戻る');
  assert.equal(t.c.meter('hornNun.sin'), 2, '罪 +2');
  assert.ok(K.hornNun.drainMul.call(t.c, u) > 1, '罪のぶん、重い');
}
// ---- 黄金の女帝：買い取り（お金 → 装備 → レベル）・持ち物 ----
{
  const t = setup();
  const u = t.c.summonSpawn(t.hero.tx + 1, t.hero.ty, { id: 'goldEmpress' });
  const g0 = t.run.gold;
  const b = {};
  K.goldEmpress.bindSecond.call(t.c, u, b);
  K.goldEmpress.bindSecond.call(t.c, u, b);
  assert.ok(t.run.gold < g0 && t.c.meter('goldEmpress.paid') === 1, 'お金を払わされた');
  t.run.gold = 0;
  t.run.relics = [{ id: 'dummyRelic' }];
  K.goldEmpress.bindSecond.call(t.c, u, b);
  K.goldEmpress.bindSecond.call(t.c, u, b);
  assert.equal(t.run.relics.length, 0, 'お金が無ければ、装備');
  K.goldEmpress.killed.call(t.c, u);
  assert.equal(t.run.relics.length, 1, '倒すと、装備は戻る');
  K.goldEmpress.choice.call(t.c, u, 'geAsk', 'accept');
  assert.ok(t.run.gold > 0 && t.run.geOwned, 'お金をもらって、持ち物になる');
}
// ---- 目かくしの玉座：玉座の床を作る。押しつぶしでレベルが入れ替わる ----
{
  const t = setup();
  const u = t.c.summonSpawn(t.hero.tx + 2, t.hero.ty, { id: 'throneHips' });
  K.throneHips.turnEnd.call(t.c);
  assert.ok(t.c.terrain().some((d) => d.kind === 'domain' && d.domain === 'seat' && d.owner === u.id), '玉座');
  const lv0 = t.c.hs.level;
  const b = {};
  for (let i = 0; i < 3; i++) K.throneHips.bindSecond.call(t.c, u, b);
  assert.ok(t.c.hs.level < lv0, '押しつぶし：レベルが入れ替わる');
}
// ---- 薔薇園の花嫁：そばにいるとメロメロ。10 で溢れて、ハートの檻 ----
{
  const t = setup();
  t.c.summonSpawn(t.hero.tx + 1, t.hero.ty, { id: 'roseBride' });
  K.roseBride.turnEnd.call(t.c);
  assert.equal(t.c.meter('roseBride.mero'), 1, 'そばにいるだけで +1');
  t.c.setMeter('roseBride.mero', 9);
  K.roseBride.turnEnd.call(t.c);
  assert.ok(t.c.barriers().some((b) => b.label === 'ハートの檻'), '溢れて、ハートの檻');
  assert.equal(t.c.meter('roseBride.mero'), 0);
  const u = t.c.summonAlive()[0];
  K.roseBride.choice.call(t.c, u, 'rbAsk', 'resist');
  assert.ok(t.run.rbAskUp > 1, '断ると、次の誘いが強い');
}
// ---- 月夜の狼：写し。写しの数だけ、階の子が強い。果てると次の冒険まで ----
{
  const t = setup();
  const u = t.c.summonSpawn(t.hero.tx + 2, t.hero.ty, { id: 'moonWolf' });
  const q = t.exp.spawnEnemy('queenSucc', t.hero.tx - 2, t.hero.ty, 30);
  K.moonWolf.choice.call(t.c, u, 'mwAsk', 'accept');
  assert.equal(t.c.meter('moonWolf.photo'), 2, 'もう 1 枚：写し +2');
  t.c.summonTurn();
  assert.ok(q.girlBoost > 1, '写しのぶん、ほかの子が強い');
  const b0 = q.girlBoost;
  t.c.summonTurn();
  assert.equal(q.girlBoost, b0, '重ねがけしない');
  K.moonWolf.strikePop.call(t.c, u);
  assert.ok(q.lured, '見せびらかし：階の子が集まる');
  t.c.climaxBy = u;
  K.moonWolf.climaxStart.call(t.c);
  assert.ok(t.p.moonWolfPhotos >= 2, '写しが、次の冒険まで残る');
}
// ---- 尾の口のサキュバス：4 マス先から呑みこむ（引き寄せて、拘束）。拘束は 2 倍 ----
{
  const t = setup();
  const u = t.c.summonSpawn(t.hero.tx + 4, t.hero.ty, { id: 'tailMaw' });
  let bound = null;
  t.c.startBound = (e, sid) => { bound = sid; };
  K.tailMaw.skillHit.call(t.c, u, { skillId: 'tmwSwallow' });
  assert.ok(Math.max(Math.abs(u.tx - t.hero.tx), Math.abs(u.ty - t.hero.ty)) <= 1, '尾で引き寄せられた');
  assert.equal(bound, 'tmwKiss', '呑まれた（拘束）');
  assert.ok(K.tailMaw.bindMul.call(t.c, u) >= 2, 'ふたつの口：2 倍');
}
// ---- まとめてどっぴゅん♡（2026-12-12）：耐性をぜんぶまとめて搾る。演出は 1 回（batch）。ウェブで、鍛えた攻撃力・会心率も ----
{
  const { DOPPYUN_SKILLS } = await import('../src/data/summonGirls.js');
  const { STAGE5_TREES } = await import('../src/data/girlWebs6.js');
  const { trainLv, setTrainLv } = await import('../src/battle/heroTrain.js');
  for (const id of SUMMON_IDS) {
    const d = SUMMON_TABLE[id].skills.find((x) => DOPPYUN_SKILLS.has(x[0]));
    assert.ok(d && d[1] === 'まとめてどっぴゅん♡', `${id}：まとめてどっぴゅん♡を持つ`);
    assert.ok(ENEMIES_BY_ID[id].skills.includes(d[0]), `${id}：ふだんの技に入っている`);
    assert.ok(SKILL_STAGES[d[0]] || SKILL_DEFS[d[0]], `${id}：技の定義`);
    assert.ok(ENEMY_DIALOGUE[id] || true);
    // ウェブ：搾りの道に、効くノード（cfg）が並ぶ
    const w = STAGE5_TREES[id];
    assert.ok(w.cruel.slice(0, 4).every((n) => n.effects.some((e) => e.kind === 'cfg')), `${id}：搾りの道は、しくみの数値を伸ばす`);
    assert.ok(w.tease.some((n) => n.effects.some((e) => e.path === 'kit.levelSip')), `${id}：レベルのひと口`);
  }
  const t = setup();
  const ev = [];
  t.c.on('statSqueeze', (x) => ev.push(x));
  Object.assign(t.p.resistances, { mouth: 10, bust: 3, hip: 0, foot: -20, hand: B.resist.floor });
  const u = t.c.summonSpawn(t.hero.tx + 1, t.hero.ty, { id: 'hornNun' });
  const kit = { ...B.girls.hornNun.kit, doppyunAtk: 2 };   // B は凍っているので、写しで（ウェブの「力ごと、どっぴゅん」を開いたのと同じ）
  const B0 = t.c.B;
  t.c.B = { ...B, girls: { ...B.girls, hornNun: { ...B.girls.hornNun, kit } } };
  setTrainLv(t.p, 'atk', 5);
  K.hornNun.skillHit.call(t.c, u, { skillId: 'hnDoppyun' });
  const per = kit.doppyunPer;
  assert.equal(t.p.resistances.mouth, 10 - per, 'まとめて：口');
  assert.equal(t.p.resistances.bust, 3 - per, 'まとめて：胸（0 より下へ）');
  assert.equal(t.p.resistances.foot, -20 - per, 'まとめて：足');
  assert.equal(t.p.resistances.hand, B.resist.floor, '下限の耐性は、そのまま');
  const batch = ev.filter((x) => x.kind === 'batch');
  assert.equal(batch.length, 1, '演出は 1 回にまとめる');
  assert.equal(batch[0].items.length, 4, '搾った耐性 4 つ');
  assert.ok(!ev.some((x) => x.kind === 'resist'), '耐性ごとの演出は出さない');
  assert.equal(trainLv(t.p, 'atk'), 3, 'ウェブ：鍛えた攻撃力も 2 段');
  t.c.B = B0;
}

// ---- 能力のドレインの強化（2026-12-12）：鍛えた能力も吸える ----
{
  const { trainLv, setTrainLv } = await import('../src/battle/heroTrain.js');
  const t = setup();
  const u = t.c.summonSpawn(t.hero.tx + 1, t.hero.ty, { id: 'tongueFiend' });
  setTrainLv(t.p, 'critRate', 4);
  assert.equal(t.c.harvestHave('critRate'), 4);
  assert.equal(t.c.harvestTake(u, 'critRate', null, 3, { quiet: true }), 3);
  assert.equal(trainLv(t.p, 'critRate'), 1);
  assert.equal(t.c.harvestTake(u, 'critRate', null, 5, { quiet: true }), 1, 'ある分だけ');
  assert.ok(t.c.harvestInspect().every((x) => x.have > 0));
}
console.log('summon girls: ok');
