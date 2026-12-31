// File: tools/test-girl-stage1b.mjs
// ステージ 1 の後半の 5 人（docs/girls/<ID>.md・battle/girls/<ID>.js）と、ユニーク（docs/girls/unique.md）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { DEFEAT_SKILLS } from '../src/data/defeatSkills.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { ENEMY_THEMES } from '../src/data/enemyThemes.js';
import { GIRL_METERS } from '../src/data/girlMeters.js';
import { lineageOf } from '../src/data/lineages.js';
import { motionsFor, GIRL_MOTIONS } from '../src/data/motions.js';
import { sheetIdFor } from '../src/data/girlLooks.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';
import { spawnWeightsFor } from '../src/data/stages.js';
import { drainMulFor } from '../src/battle/enemyMemory.js';
import { addTreePoints, treeSkillsOf } from '../src/battle/skillTree.js';
import { weakPct } from '../src/battle/weakness.js';
import { sisterKit, countOf, counting } from '../src/battle/girls/fallenSister.js';
import { dancerKit, feverOf } from '../src/battle/girls/fallenDancer.js';
import { impKit, heroOnMist, placeMist } from '../src/battle/girls/pinkBreathImp.js';
import { succKit, addictOf } from '../src/battle/girls/bustSuccubus.js';
import { plumpKit, thrillOf } from '../src/battle/girls/plumpGal.js';
import { thiefKit } from '../src/battle/girls/thiefChan.js';
import { kissKit } from '../src/battle/girls/kissDevil.js';
import { maidKit } from '../src/battle/girls/jitoMaid.js';
import { sweetKit } from '../src/battle/girls/sweetOnee.js';
import { treeFlag } from '../src/battle/skillTree.js';
import { listWeaknesses } from '../src/battle/weakness.js';

const NEW = ['fallenSister', 'fallenDancer', 'pinkBreathImp', 'bustSuccubus', 'plumpGal'];

function setup() {
  const save = createBasicHeroSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const put = (t, id, dx = 1, dy = 0) => {
  const e = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
  e.setDir?.(t.hero.tx - e.tx, t.hero.ty - e.ty);
  return e;
};
const hit = (kit, t, e, skillId) => kit.skillHit.call(t.c, e, { skillId, flags: {}, total: { mp: 1, exp: 0 } });

// ---- データがそろっている ----
for (const id of NEW) {
  const d = ENEMIES_BY_ID[id];
  assert.ok(d && d.stage === 1, `${id}：ステージ 1 にいる`);
  const tree = SKILL_TREES[id];
  const treeSkills = ['charm', 'cruel', 'tease'].flatMap((b) => tree[b].flatMap((n) => n.effects.filter((x) => x.kind === 'skill').map((x) => x.id)));
  const center = tree.complete.effects.filter((x) => x.kind === 'skill').map((x) => x.id);
  for (const s of [d.normalSkill, ...d.bindSkills, ...d.skills, ...treeSkills, ...center]) {
    assert.ok(SKILL_DEFS[s], `${s} の技がある`);
    assert.ok(B.skills[s], `${s} の数値がある`);
    assert.ok(SKILL_STAGES[s]?.name, `${s} の名前がある`);
    assert.ok(DEFEAT_SKILLS[s], `${s} が「負けた技」に記録できる`);
  }
  assert.ok(B.temptation.choiceSkills.includes(d.choiceSkill), `${id}：誘いの技`);
  assert.equal(ENEMY_DIALOGUE[id].choice.skillId, d.choiceSkill);
  for (const b of ['charm', 'cruel', 'tease']) assert.equal(tree[b].length, 5, `${id} ${b} は 5 段`);
  assert.equal(tree.favorite.length, 2);
  assert.ok(ENEMY_THEMES[id], `${id}：テーマ色`);
  assert.ok(lineageOf(id), `${id}：系統`);
  for (const mid of GIRL_MOTIONS) assert.ok(motionsFor(id).includes(mid), `${id}：${mid}`);   // 2026-12-08：上向きの攻撃・技の予告・技ごとのコマを足した（数は子ごとに違う）
  assert.ok(sheetIdFor(id).includes('.'), `${id}：絵（届くまでは借りる）`);
}
assert.equal(lineageOf('fallenSister'), 'fallen');
assert.equal(lineageOf('bustSuccubus'), 'succubus');
assert.deepEqual(charmAttrsOf('plumpGal'), ['bust', 'foot'], 'むちむちギャルは胸と足');
for (const k of ['fallenSister.count', 'fallenDancer.fever', 'bustSuccubus.addict', 'plumpGal.thrill']) assert.ok(GIRL_METERS[k], `${k} を表示できる`);

// ---- ユニーク：出にくい・HP・吸う量・倒すと雪辱ポイント ----
{
  const p = createBasicHeroSave().persistent;
  const w = spawnWeightsFor(p, B, 'dungeon');
  // 2026-12-10：ユニークは一度やめた（data/enemies.js の UNIQUE_ON）。出やすさ・HP・吸う量・雪辱ポイントは、ほかの子と同じ
  assert.ok(!ENEMIES_BY_ID.bustSuccubus.unique && ENEMIES_BY_ID.bustSuccubus.wasUnique && ENEMIES_BY_ID.plumpGal.wasUnique);
  assert.ok(Math.abs(w.bustSuccubus / w.kissDevil - 1) < 1e-9, 'ほかの子と同じ出やすさ');
  assert.ok(Math.abs(drainMulFor(p, 'plumpGal', B) / drainMulFor(p, 'peachGal', B) - 1) < 1e-9, '吸う量もほかの子と同じ');
  const t = setup();
  const u = put(t, 'bustSuccubus');
  const n = put(t, 'kissDevil', -1, 0);
  assert.ok(!u.unique);
  assert.equal(u.maxHp, n.maxHp, 'HP もほかの子と同じ');
  const rp = t.save.persistent.rp ?? 0;
  t.c.uniqueOnKill(u);
  assert.equal(t.save.persistent.rp ?? 0, rp, '倒しても、雪辱ポイントは無い');
  t.c.uniqueFloorNotice();
  assert.ok(!t.logs.some((l) => l.kind === 'uniqueHere'), 'ユニークはいないので、知らせない');
}

// ---- 堕ちたシスター：審判のカウント ----
{
  const t = setup();
  const C = B.girls.fallenSister.count;
  const e = put(t, 'fallenSister');
  assert.equal(counting(t.c), false);
  sisterKit.turnEnd.call(t.c);
  assert.ok(counting(t.c), '出会うと刻まれる');
  assert.equal(countOf(t.c), C.start);
  hit(sisterKit, t, e, 'sisterStep');
  assert.equal(countOf(t.c), C.start - 1, '技が当たると 1 つ減る');
  hit(sisterKit, t, e, 'sisterDecree');
  assert.equal(countOf(t.c), C.start - 1 - C.decree, '宣告で 2 つ');
  sisterKit.damaged.call(t.c, e, 5);
  assert.equal(countOf(t.c), C.start - C.decree, '叩くと 1 戻る');
  // 離れていると止まる
  e.moveTo(t.hero.tx + C.freezeDist + 1, t.hero.ty);
  hit(sisterKit, t, e, 'sisterStep');
  assert.equal(countOf(t.c), C.start - C.decree, '離れていると止まる');
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  // 審判：0 のときだけ
  const acts = () => [{ skillId: 'sisterJudge', category: 'special', weight: 1 }, { skillId: 'sisterStep', category: 'attack', weight: 1 }];
  let a = acts();
  sisterKit.weights.call(t.c, e, a, 1);
  assert.equal(a[0].weight, 0, 'カウントが残っているうちは、審判は無い');
  t.c.setMeter('fallenSister.count', 2);
  hit(sisterKit, t, e, 'sisterStep');
  assert.ok(t.logs.some((l) => l.kind === 'girlNote' && /あと 1/.test(l.p.text)), '1 で鐘');
  hit(sisterKit, t, e, 'sisterStep');
  assert.equal(countOf(t.c), 0);
  a = acts();
  sisterKit.weights.call(t.c, e, a, 1);
  assert.ok(a[0].weight > 1 && a[1].weight < 1, '0 になると、審判の踏みしめ');
  e.moveTo(t.hero.tx + 3, t.hero.ty);
  assert.equal(sisterKit.act.call(t.c, e), true, '0 なら歩み寄る');
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  hit(sisterKit, t, e, 'sisterJudge');
  assert.equal(countOf(t.c), C.afterJudge, '審判のあと、また 5 から');
  sisterKit.damaged.call(t.c, e, 5);
  assert.equal(countOf(t.c), C.afterJudge, '5 より上には戻らない');
}

// ---- 堕ちた踊り子：熱狂（選択肢は増やさない。見とれと引き寄せ） ----
{
  const t = setup();
  const F = B.girls.fallenDancer.fever;
  const e = put(t, 'fallenDancer', 3, 0);
  dancerKit.turnEnd.call(t.c);
  assert.equal(feverOf(t.c), F.perTurn, '見える所で踊ると上がる');
  hit(dancerKit, t, e, 'dancerTurn');
  assert.equal(feverOf(t.c), F.perTurn + F.turn);
  dancerKit.damaged.call(t.c, e, 3);
  assert.equal(feverOf(t.c), F.perTurn + F.turn - F.hitDown, '叩くと下がる');
  const acts = [{ skillId: 'dancerShow', category: 'special', weight: 1 }, { skillId: 'dancerAsk', category: 'special', weight: 1 }];
  dancerKit.weights.call(t.c, e, acts, 1);
  assert.equal(acts[0].weight, 0, '熱狂 70 までは、腰振り搾りの舞は無い');
  assert.equal(acts[1].weight, 1, '誘いの選択肢は、ふつうの頻度のまま');
  // 40：勝手に見とれる
  t.c.setMeter('fallenDancer.fever', F.dazzleAt + 1);
  const rnd = Math.random;
  Math.random = () => 0;
  dancerKit.turnEnd.call(t.c);
  Math.random = rnd;
  assert.ok(t.c.conditions.has('gazeLocked'), '目を奪われる');
  // 100：自分から歩み寄る
  t.c.conditions.clear?.();
  const before = { x: t.hero.tx, y: t.hero.ty };
  t.c.setMeter('fallenDancer.fever', F.max);
  let pulled = 0;
  const orig = t.c.pullHeroToward.bind(t.c);
  t.c.pullHeroToward = (u, n) => { pulled += n; return orig(u, n); };
  dancerKit.turnEnd.call(t.c);
  assert.equal(pulled, 1, '虜の舞台：1 マス歩み寄る');
  void before;
  // 彼女で果てると冷める
  dancerKit.climaxStart.call(t.c, [e]);
  assert.equal(feverOf(t.c), 0);
}

// ---- 桃色吐息小悪魔：桃色のもや ----
{
  const t = setup();
  const M = B.girls.pinkBreathImp.mist;
  const e = put(t, 'pinkBreathImp', 3, 0);
  assert.equal(heroOnMist(t.c), false);
  const d0 = impKit.drainMul.call(t.c, e, 'impPuff');
  impKit.strikePop.call(t.c, e, { tiles: [{ x: t.hero.tx, y: t.hero.ty }, { x: t.hero.tx + 1, y: t.hero.ty }], label: '桃色の霧雨' });
  assert.ok(heroOnMist(t.c), '弾けたマスに、もやが残る（当たっても外れても）');
  assert.ok(Math.abs(impKit.drainMul.call(t.c, e, 'impPuff') / d0 - M.drainMul) < 1e-9, 'もやの上では吸われる量 ×1.3');
  const acts = [{ skillId: 'impOcean', category: 'special', weight: 1 }];
  impKit.weights.call(t.c, e, acts, 3);
  assert.ok(acts[0].weight > 1, 'もやの上にいると、とろとろ吐息の海');
  for (let i = 0; i < M.gazeAfter; i++) impKit.turnEnd.call(t.c);
  assert.ok(t.c.conditions.has('gazeLocked'), 'もやの上に 3 ターンで見とれる');
  // 時間で消える・倒すと消える
  t.c.sigOnKill(e);
  assert.equal(heroOnMist(t.c), false, '彼女が倒れると、もやも消える');
  placeMist(t.c, e, [{ x: t.hero.tx, y: t.hero.ty }]);
  assert.equal(t.c.terrain().find((x) => x.kind === 'mist').turns, M.turns);
}

// ---- おっぱいサキュバス：おっぱい中毒・胸に弱い ----
{
  const t = setup();
  const A = B.girls.bustSuccubus.addict;
  const p = t.save.persistent;
  const e = put(t, 'bustSuccubus');
  hit(succKit, t, e, 'succPafu');
  assert.equal(addictOf(t.c), A.hit, '胸の技で中毒が上がる');
  assert.equal(succKit.forceTouch.call(t.c, e), null, '中毒が低いうちは、触れない');
  t.c.setMeter('bustSuccubus.addict', A.max);
  assert.equal(succKit.forceTouch.call(t.c, e), 'bust', 'おっぱい負け：必ず胸に触れる');
  const w0 = weakPct(p, 'bust');
  succKit.climaxStart.call(t.c, [e]);
  assert.equal(weakPct(p, 'bust'), w0 + B.girls.bustSuccubus.climaxWeak, '彼女で果てると「胸に弱い」が深く刻まれる');
  // 胸の技を 5 回で +1%
  const w1 = weakPct(p, 'bust');
  t.save.currentRun.succHits = 0;
  for (let i = 0; i < B.girls.bustSuccubus.hitWeakEvery; i++) hit(succKit, t, e, 'succPafu');
  assert.equal(weakPct(p, 'bust'), w1 + 1, '胸の技 5 回で +1%');
  // 叩いたら胸に触れる（攻撃の流れ）
  const before = e.hp;
  t.c.setMeter('bustSuccubus.addict', A.max);
  t.c.heroAttack(e);
  assert.equal(e.hp, before, '触れてしまって、ダメージが無い');
  assert.equal(t.c.touchAttr, 'bust');
}

// ---- むちむちギャル：見物・ときめき・全身ホールド ----
{
  const t = setup();
  const T = B.girls.plumpGal.thrill;
  const p = t.save.persistent;
  const g = put(t, 'plumpGal', 3, 0);
  assert.equal(plumpKit.watching.call(t.c), true, '見える所にいると、見物している');
  plumpKit.climaxStart.call(t.c, []);
  assert.equal(thrillOf(t.c), T.watch, '果てるところを見ると、ときめく（誰が果てさせても）');
  // 見られていると、見とれ癖が効く
  p.weak = { gaze: 14 };
  const watched = t.c.weakDrainMul(null);
  g.moveTo(t.hero.tx + 8, t.hero.ty);
  const alone = t.c.weakDrainMul(null);
  assert.ok(watched > alone, '見られていると、見とれ癖が効く');
  g.moveTo(t.hero.tx + 3, t.hero.ty);
  // 全身ホールド：足の弱さも重なる
  p.weak = { foot: 21 };
  assert.ok(Math.abs(plumpKit.bindMul.call(t.c, g, { skillId: 'plumpHold' }) - 1.21) < 1e-9, '全身ホールドは、足の弱さも効く');
  // ほかの子が拘束していると、見物（攻撃しない）
  const k = put(t, 'kissDevil', -1, 0);
  t.c.bound = { binders: [{ unit: k }] };
  assert.equal(plumpKit.act.call(t.c, g), true, '見物に回る');
  assert.ok(Math.max(Math.abs(g.tx - t.hero.tx), Math.abs(g.ty - t.hero.ty)) <= 2, '2 マスまで寄る');
  t.c.bound = null;
  // 特等席の観賞は、ときめき 70 から
  const acts = () => [{ skillId: 'plumpWatch', category: 'special', weight: 1 }];
  let a = acts();
  plumpKit.weights.call(t.c, g, a, 1);
  assert.equal(a[0].weight, 0);
  t.c.setMeter('plumpGal.thrill', T.watchAt);
  a = acts();
  plumpKit.weights.call(t.c, g, a, 1);
  assert.ok(a[0].weight > 1);
}

// ---- おっぱいサキュバス：専用の永続デバフ「おっぱいに逆らえない」・だれの胸にも弱くなる ----
{
  const t = setup();
  const p = t.save.persistent;
  const e = put(t, 'bustSuccubus');
  const S = B.girls.bustSuccubus;
  // おっぱい中毒は、だれの胸の攻めにも効く（彼女がいなくても）
  const m0 = t.c.weakDrainMul('bust');
  t.c.setMeter('bustSuccubus.addict', 100);
  assert.ok(Math.abs(t.c.weakDrainMul('bust') / m0 - (1 + S.bustAll)) < 1e-9, '中毒 100：だれの胸の攻めでも +50%');
  t.c.setMeter('bustSuccubus.addict', 0);
  // ウェブ「おっぱいの刻印」で、果てるたびに専用の永続デバフ
  succKit.climaxStart.call(t.c, [e]);
  assert.equal(weakPct(p, 'bustSlave'), 0, 'ノードが無いうちは付かない');
  addTreePoints(p, 'bustSuccubus', { tease: 20 }, B);
  assert.ok(treeFlag(p, 'bustSuccubus', 'succ.brand', B), '固有ゾーン 3：おっぱいの刻印');
  succKit.climaxStart.call(t.c, [e]);
  assert.equal(weakPct(p, 'bustSlave'), S.brandPct, '「おっぱいに逆らえない」+5%');
  assert.ok(listWeaknesses(p).some((w) => w.id === 'bustSlave'), '永続デバフの一覧に出る（祭壇で消せる）');
  const b0 = t.c.weakDrainMul('bust');
  p.weak.bustSlave = 0;
  assert.ok(b0 > t.c.weakDrainMul('bust'), 'だれの胸の攻めでも吸われる量が増える');
  // 胸の子を叩くと、胸に触れてしまう（ほかの子でも）
  p.weak.bustSlave = 100;
  const rnd = Math.random;
  Math.random = () => 0.1;
  assert.equal(t.c.weakTouch(put(t, 'thiefChan', -1, 0)), 'bust', 'シーフちゃん（胸）を叩いても、胸に触れる');
  assert.equal(t.c.weakTouch(put(t, 'kissDevil', 0, 1)), null, '胸の子でなければ触れない');
  Math.random = rnd;
}

// ---- 立ち回り：ひとりずつ違う役割 ----
{
  // 踊り子：声援の舞（まわりの子を強くする）
  const t = setup();
  const d = put(t, 'fallenDancer', 3, 0);
  const k = put(t, 'kissDevil', 3, 1);
  assert.equal(t.c.girlUnitMul(k), 1);
  assert.equal(dancerKit.act.call(t.c, d), true, '声援の舞を踊る');
  assert.equal(t.c.girlUnitMul(k), B.tactics.dancerCheer.mul, 'まわりの子の吸う量が増える');
  assert.equal(t.c.girlUnitMul(d), 1, '自分は強くならない');
  assert.equal(dancerKit.act.call(t.c, d), false, '続けては踊らない');
}
{
  // シーフちゃん：ほかの子が拘束していると、スリに回る
  const t = setup();
  const th = put(t, 'thiefChan', 1, 0);
  const k = put(t, 'kissDevil', -1, 0);
  t.c.bound = { binders: [{ unit: k }] };
  let stolen = 0;
  t.c.eco.steal = () => { stolen++; };
  assert.equal(thiefKit.act.call(t.c, th), true);
  assert.equal(stolen, 1, '拘束中のスリ');
  thiefKit.act.call(t.c, th);
  assert.equal(stolen, 1, '続けては盗まない');
  t.c.bound = null;
}
{
  // キス小悪魔：印 3 で、階の子みんなに居場所を知らせる
  const t = setup();
  put(t, 'kissDevil', 3, 0);
  const far = put(t, 'jitoMaid', 6, 0);
  far.lured = false;
  t.c.setMeter('kissDevil.mark', B.tactics.kissSignal.at);
  kissKit.turnEnd.call(t.c);
  assert.equal(far.lured, true, '合図で、居場所を知られる');
}
{
  // メイドさん：弱点を、ほかの子に教える
  const t = setup();
  put(t, 'jitoMaid', 3, 0);
  const k = put(t, 'kissDevil', -1, 0);
  t.save.persistent.stats.climaxByAttr = { mouth: 5 };
  t.c.setMeter('jitoMaid.watch', B.tactics.maidCoach.at);
  const acts = [{ skillId: 'kissPeck', category: 'attack', weight: 1 }];
  t.c.girlAllyWeights(k, acts, 1);
  assert.equal(acts[0].weight, B.tactics.maidCoach.mul, '弱点の部位の技を選びやすい');
}
{
  // 甘やかしお姉さん：安心 60 から、そばにいると力が抜けていく
  const t = setup();
  put(t, 'sweetOnee', 1, 0);
  t.c.setMeter('sweetOnee.relief', B.tactics.sweetNap.at);
  sweetKit.turnEnd.call(t.c);
  assert.ok(t.c.conditions.has('manaLeak'), '魔力漏出');
}
{
  // 堕ちたシスター：そばで、ほかの子の技が当たっても数える
  const t = setup();
  const s = put(t, 'fallenSister', 2, 0);
  const k = put(t, 'kissDevil', -1, 0);
  sisterKit.turnEnd.call(t.c);
  const n = countOf(t.c);
  sisterKit.otherHit.call(t.c, k);
  assert.equal(countOf(t.c), n - 1, 'ほかの子の技でも、カウントが減る');
  sisterKit.otherHit.call(t.c, k);
  assert.equal(countOf(t.c), n - 1, '1 ターンに 1 回');
  void s;
}
{
  // 桃色吐息小悪魔：ほかの子が拘束していると、離れて範囲の吐息で援護
  const t = setup();
  const i = put(t, 'pinkBreathImp', 3, 0);
  const k = put(t, 'kissDevil', -1, 0);
  t.c.bound = { binders: [{ unit: k }] };
  const acts = [{ skillId: 'impRain', category: 'special', weight: 1 }, { skillId: 'impKiss', category: 'bind', weight: 1 }];
  impKit.weights.call(t.c, i, acts, 3);
  assert.ok(acts[0].weight >= B.tactics.impSupport.mul && acts[1].weight === 0, '援護：範囲の吐息だけ');
  t.c.bound = null;
}

// ---- ウェブ：中央で新しい技 ----
{
  const p = createBasicHeroSave().persistent;
  for (const id of NEW) {
    addTreePoints(p, id, { charm: 60, cruel: 60, tease: 60 }, B);
    const center = SKILL_TREES[id].complete.effects.find((x) => x.kind === 'skill').id;
    assert.ok(treeSkillsOf(p, id, B).includes(center), `${id}：中央の技`);
  }
}

console.log('girls stage 1b: ok');
