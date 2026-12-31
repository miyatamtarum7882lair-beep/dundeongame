// File: tools/test-stage2-webs.mjs
// 2026-11-21：ステージ 2 のスキルウェブ（data/girlWebs3.js）。ノードが閉じていれば効かず、開くと効く
//   前半の 5 人：ねこみみメイド・あしうら小悪魔・セクシーバニー・見習いサキュバス・おっぱいお姉さん
//   後半の 5 人：お尻お姉さん・お尻シーフ・にぎにぎアイドル・むちももバニー・おひめさま
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { CLIMAX_KINDS } from '../src/data/climaxKinds.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { addTreePoints, treeFlag, treeSkillsOf, treeComplete } from '../src/battle/skillTree.js';
import { weakMul } from '../src/battle/weakness.js';

const FIRST = ['nekoMaid', 'soleImp', 'sexyBunny', 'traineeSuccubus', 'bustOnee', 'hipOnee', 'hipThief', 'nigiIdol', 'thighBunny', 'princess'];

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, p: save.persistent, exp, c: exp.combat, hero: exp.hero };
}
const put = (t, id, dx, dy) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const openAll = (t, id) => addTreePoints(t.p, id, { charm: 200, cruel: 200, tease: 200 }, B);
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const kit = (id) => GIRL_KITS[id];

// ---- 形：ゾーン 3 つ × 大きなノード 4 つ＋ブリッジ。数値だけのノードは無い。好きな果て方は、ある種類 ----
for (const id of FIRST) {
  const t = SKILL_TREES[id];
  for (const z of ['charm', 'cruel', 'tease']) {
    assert.equal(t[z].length, 5, `${id} ${z}：5 つ`);
    for (const n of t[z]) assert.ok(n.effects.some((e) => e.kind !== 'mul'), `${id} ${z}「${n.name}」：数値だけのノードではない`);
  }
  for (const k of t.favorite) assert.ok(CLIMAX_KINDS[k], `${id}：好きな果て方 ${k}`);
  const names = [...['charm', 'cruel', 'tease'].flatMap((z) => t[z].map((n) => n.name)), t.complete.name];
  assert.equal(new Set(names).size, names.length, `${id}：ノードの名前が重ならない`);
  const tt = setup();
  openAll(tt, id);
  assert.ok(treeComplete(tt.p, id), `${id}：点が入ると、中央まで開く`);
  for (const e of [t.charm[4], t.complete].flatMap((n) => n.effects)) if (e.kind === 'skill') assert.ok(treeSkillsOf(tt.p, id, B).includes(e.id), `${id}：${e.id} を覚える`);
}

// ---- ねこみみメイド ----
{
  const t = setup();
  const e = put(t, 'nekoMaid', 1, 0);
  // ざらざらの舌：舐められたあと、次の手の技 ×1.3（1 回だけ）
  kit('nekoMaid').skillHit.call(t.c, e, { skillId: 'nekoLick' });
  assert.equal(e.nekoTongue, undefined, '閉じていれば、効かない');
  openAll(t, 'nekoMaid');
  kit('nekoMaid').skillHit.call(t.c, e, { skillId: 'nekoLick' });
  const m1 = kit('nekoMaid').drainMul.call(t.c, e, 'nekoPunch');
  const m2 = kit('nekoMaid').drainMul.call(t.c, e, 'nekoPunch');
  assert.ok(Math.abs(m1 / m2 - 1.3) < 1e-9, 'ざらざらの舌：次の手の技 ×1.3、1 回だけ');
  // お給仕：抜け出した直後のねこパンチは、必ず盗む
  kit('nekoMaid').bindEnd.call(t.c, e, {}, 'escape');
  const mp0 = t.c.hs.mp;
  withRandom(0.99, () => kit('nekoMaid').skillHit.call(t.c, e, { skillId: 'nekoPunch' }));
  assert.ok(t.c.hs.mp < mp0 && e.nekoLootN > 0, 'お給仕：必ず盗む');
  // ぜんぶ、みゃーの：盗品の分だけ強い
  e.nekoLootN = 4;
  const g4 = kit('nekoMaid').drainMul.call(t.c, e, 'nekoRub');
  e.nekoLootN = 0;
  const g0 = kit('nekoMaid').drainMul.call(t.c, e, 'nekoRub');
  assert.ok(Math.abs(g4 / g0 - 1.2) < 1e-9, 'ぜんぶ、みゃーの：盗品 4 つで +20%');
  // しっぽの誘惑：叩かれると、見とれて、1 歩逃げる
  const x0 = Math.abs(e.tx - t.hero.tx) + Math.abs(e.ty - t.hero.ty);
  withRandom(0, () => kit('nekoMaid').damaged.call(t.c, e));
  assert.ok(t.c.conditions.has('gazeLocked'), 'しっぽの誘惑：目が離せない');
  assert.ok(Math.abs(e.tx - t.hero.tx) + Math.abs(e.ty - t.hero.ty) >= x0, '1 歩逃げる');
}

// ---- あしうら小悪魔 ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1, 0);
  const other = put(t, 'nekoMaid', -1, 0);
  withRandom(0, () => kit('soleImp').skillHit.call(t.c, e, { skillId: 'soleTap' }));
  assert.ok(!t.c.conditions.has('pinned'), '閉じていれば、つんつんでは転ばない');
  openAll(t, 'soleImp');
  other.lured = false;
  withRandom(0, () => kit('soleImp').skillHit.call(t.c, e, { skillId: 'soleTap' }));
  assert.ok(t.c.conditions.has('pinned'), 'つま先立ち：つんつんでも転ぶ');
  // 踏みこぼしのウェブ（2026-11-23）：こぼれやすい体・みんなで拾おっ（くわしくは test-sole-spill.mjs）
  t.c.setMeter?.('soleImp.loose', 80);
  if (t.c.meter('soleImp.loose') < 80) t.save.currentRun.girlMeters = { ...(t.save.currentRun.girlMeters ?? {}), 'soleImp.loose': 80 };
  const { spillCount } = await import('../src/battle/girls/soleImp.js');
  const sc = withRandom(0, () => spillCount(t.c, 'soleNyukko'));
  assert.ok(sc.n >= B.girls.soleImp.spill.perHit.soleNyukko + 3, `こぼれやすい体・足裏の主：にゅっこにゅっこで ${sc.n} 粒`);
  const l0 = t.c.meter('soleImp.loose');
  kit('soleImp').skillHit.call(t.c, e, { skillId: 'soleTrip' });
  assert.ok(t.c.meter('soleImp.loose') - l0 >= B.girls.soleImp.loose.trip + 10, 'ころばせ上手：転ばせるたびに、ほぐれ +10');
}

// ---- セクシーバニー ----
{
  const t = setup();
  const e = put(t, 'sexyBunny', 4, 0);
  const near = { tiles: [{ x: t.hero.tx + 1, y: t.hero.ty + 1 }], mpRate: 0.1 };
  let mp0 = t.c.hs.mp;
  kit('sexyBunny').strikePop.call(t.c, e, near);
  assert.equal(t.c.hs.mp, mp0, '閉じていれば、隣のマスでは当たらない');
  openAll(t, 'sexyBunny');
  kit('sexyBunny').strikePop.call(t.c, e, near);
  assert.ok(t.c.hs.mp < mp0, '照準の余波：線の隣でも、半分当たる');
  mp0 = t.c.hs.mp;
  kit('sexyBunny').strikePop.call(t.c, e, { tiles: [{ x: t.hero.tx, y: t.hero.ty }], mpRate: 0.1 });
  assert.equal(t.c.hs.mp, mp0, '真上なら、ふつうの当たり（ここでは吸わない）');
  const d0 = Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty));
  kit('sexyBunny').choice.call(t.c, e, 'bunnyAsk', 'resist');
  assert.ok(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) < d0, 'お席へご案内：断ると、引き寄せられる');
  mp0 = t.c.hs.mp;
  kit('sexyBunny').bindEnd.call(t.c, e, {}, 'escape');
  assert.ok(t.c.hs.mp < mp0, 'お見送り：抜け出した背中に、小さなビーム');
  const b = { skillId: 'bunnyEscort' };
  for (let i = 0; i < 3; i++) kit('sexyBunny').bindSecond.call(t.c, e, b);
  assert.equal(t.save.currentRun.girlClimaxTag?.kind, 'beamed', '接客の作法：3 秒ごとのゼロ距離ビーム');
}

// ---- 見習いサキュバス ----
{
  const t = setup();
  const e = put(t, 'traineeSuccubus', 1, 0);
  put(t, 'bustSuccubus', 2, 0);   // サキュバス系統の先輩（ステージ 1 の子だが、テストでは置ける）
  const { addConf, stageOf } = await import('../src/battle/girls/traineeSuccubus.js');
  addConf(t.c, 10, e);
  assert.equal(t.c.meter('traineeSuccubus.conf'), 10, '閉じていれば、ふつうの上がり方');
  openAll(t, 'traineeSuccubus');
  t.c.setMeter('traineeSuccubus.conf', 0);
  addConf(t.c, 10, e);
  assert.ok(t.c.meter('traineeSuccubus.conf') >= 10 * 2 * B.girls.traineeSuccubus.conf.fastMul - 1e-9, '淫魔の血：先輩が近いと ×2（覚えが早い ×1.5 も）');
  // 覚醒：ほかの子に果てるのを見た
  t.c.setMeter('traineeSuccubus.conf', 0);   // 2026-12-20：尖りで溜まり方が増えて、上限に届いていることがあるので、数え直してから見る
  const c0 = t.c.meter('traineeSuccubus.conf');
  const other = put(t, 'nekoMaid', -1, 0);
  kit('traineeSuccubus').climaxStart.call(t.c, [other]);
  assert.ok(t.c.meter('traineeSuccubus.conf') > c0, '覚醒：近くで果てるのを見て、自信が上がる');
  // 育ちざかり：大胆になってからの見せつけで「胸に弱い」+1%（1 階に 1 回）
  addConf(t.c, 100, e);
  assert.equal(stageOf(t.c), 2);
  const w0 = weakMul(t.p, 'bust');
  kit('traineeSuccubus').skillHit.call(t.c, e, { skillId: 'trnShow' });
  const w1 = weakMul(t.p, 'bust');
  kit('traineeSuccubus').skillHit.call(t.c, e, { skillId: 'trnShow' });
  assert.ok(w1 > w0 && weakMul(t.p, 'bust') === w1, '育ちざかり：1 階に 1 回');
  // よく見てる：届かなければ、詰める
  e.mimicSeen = { skillId: 'nekoLick', from: 'nekoMaid', turn: t.exp.turnCount };
  e.moveTo(t.hero.tx + 4, t.hero.ty);
  const dx0 = Math.abs(e.tx - t.hero.tx);
  e.gevRoll = 1;   // イベント「実習のお願い」は起こさない（ここでは、よく見てる）
  withRandom(0, () => kit('traineeSuccubus').act.call(t.c, e));
  assert.ok(Math.abs(e.tx - t.hero.tx) < dx0, 'よく見てる：詰めてくる');
}

// ---- おっぱいお姉さん ----
{
  const t = setup();
  const e = put(t, 'bustOnee', 1, 0);
  kit('bustOnee').skillHit.call(t.c, e, { skillId: 'boPat' });
  assert.equal(t.c.stallMul(), 1, '閉じていれば、よしよしでは、うとうとしない');
  openAll(t, 'bustOnee');
  kit('bustOnee').skillHit.call(t.c, e, { skillId: 'boPat' });
  assert.ok(t.c.stallMul() > 1, '包みこむ胸：うとうと（時間稼ぎ）');
  const a0 = t.c.meter('bustOnee.amae');
  kit('bustOnee').damaged.call(t.c, e);
  assert.ok(t.c.meter('bustOnee.amae') > a0, 'お姉さんの余裕：叩かれても、甘えが上がる');
  t.c.hs.level = B.battle.heroLevelMax;
  const full = kit('bustOnee').drainMul.call(t.c, e, 'boPat');
  t.c.hs.level = Math.floor(B.battle.heroLevelMax * 0.4);
  assert.ok(Math.abs(kit('bustOnee').drainMul.call(t.c, e, 'boPat') / full - 1.3) < 1e-9, '母性：レベルが半分以下なら ×1.3');
}

// ---- お尻お姉さん ----
{
  const t = setup();
  const e = put(t, 'hipOnee', 1, 0);
  const { counters, inStance, enterStance } = await import('../src/battle/girls/hipOnee.js');
  kit('hipOnee').choice.call(t.c, e, 'hoAsk', 'resist');
  assert.ok(!t.c.heroSealed(), '閉じていれば、断っても封印しない');
  t.save.currentRun.hoCounters = 2;
  t.save.currentRun.hoFloor = t.c.floorKey();
  assert.equal(counters(t.c), 2, '同じ階なら、そのまま');
  t.save.currentRun.hoFloor = 'よその階';
  assert.equal(counters(t.c), 0, '返した回数は、階ごとに 0 に戻る');
  openAll(t, 'hipOnee');
  t.save.currentRun.hoCounters = 4;
  t.save.currentRun.hoFloor = 'よその階';
  assert.equal(counters(t.c), 2, '覚えておきなさい：半分残る');
  kit('hipOnee').choice.call(t.c, e, 'hoAsk', 'resist');
  assert.ok(t.c.heroSealed() > 0, '冷たい笑み：断ると、おしりでふういん♡（2026-11-23）');
  enterStance(t.c, e);   // 構えは、ここから（誘い受けを確かめる）
  let used = null;
  t.c.useSkill = (u, id) => { used = id; };
  t.c.conditions.addStatus('gazeLocked', 2);   // 見とれている（大人の余裕は、2026-11-23 に封印の道へ入れ替え）
  withRandom(0, () => kit('hipOnee').turnEnd.call(t.c));
  assert.equal(used, 'hoCounter', '誘い受け：つい手が伸びて、お尻カウンター');
  kit('hipOnee').skillHit.call(t.c, e, { skillId: 'hoCounter' });
  assert.ok(t.c.conditions.has('pinned'), '重いお尻：押しつぶされて、動けない');
  // 待ちの構え：離れると、見せつけて誘う
  e.moveTo(t.hero.tx + 3, t.hero.ty);
  e.hoStance = -1;
  used = null;
  kit('hipOnee').act.call(t.c, e);
  assert.equal(used, 'hoShow', '待ちの構え：3 マス離れると、見せつける');
}

// ---- お尻シーフ ----
{
  const t = setup();
  const e = put(t, 'hipThief', 1, 0);
  const h0 = t.hero.tx;
  kit('hipThief').skillHit.call(t.c, e, { skillId: 'hthPush' });
  assert.equal(t.hero.tx, h0, '閉じていれば、押し返さない');
  openAll(t, 'hipThief');
  kit('hipThief').skillHit.call(t.c, e, { skillId: 'hthPush' });
  assert.equal(t.hero.tx, h0 - 1, '弾むお尻：1 マス押し返す');
  // 盗賊の手口：入れ替えたあと、罠
  const { swapWithHero } = await import('../src/battle/girls/hipThief.js');
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  const n0 = (t.exp.floorTraps ?? []).length;
  swapWithHero(t.c, e);
  assert.ok((t.exp.floorTraps ?? []).length > n0, '盗賊の手口：罠を仕掛ける');
  // ぜんぶ盗っちゃう：壁ぎわで当てると、盗む
  const walk = t.exp.map.isWalkable.bind(t.exp.map);
  t.exp.map.isWalkable = (x, y) => (Math.abs(x - t.hero.tx) <= 1 && Math.abs(y - t.hero.ty) <= 1 && y !== t.hero.ty - 1 ? walk(x, y) : false);
  const [lv0, ex0] = [t.c.hs.level, t.c.hs.exp];
  kit('hipThief').skillHit.call(t.c, e, { skillId: 'hthLure' });
  assert.ok(t.c.hs.level < lv0 || (t.c.hs.level === lv0 && t.c.hs.exp < ex0), 'ぜんぶ盗っちゃう：壁ぎわで、経験値を盗む');
  // 袋の口：行き止まりで隣にいると、ほかの子も技を狙う
  const t2 = setup();
  openAll(t2, 'hipThief');
  put(t2, 'hipThief', 1, 0);
  const o = put(t2, 'nekoMaid', -1, 0);
  t2.exp.map.isWalkable = () => false;
  const acts = [{ category: 'special', skillId: 'nekoLick', weight: 1 }];
  t2.c.girlAllyWeights(o, acts, 1);
  assert.ok(acts[0].weight >= 2 * 1.5 - 1e-9, '袋の口：×1.5（連携の ×2 に重ねて）');
}

// ---- にぎにぎアイドル ----
{
  const t = setup();
  const e = put(t, 'nigiIdol', 1, 0);
  kit('nigiIdol').choice.call(t.c, e, 'idolAsk', 'resist');
  const { holding } = await import('../src/battle/girls/nigiIdol.js');
  assert.ok(!holding(t.c, e), '閉じていれば、断ったら手は離れる');
  openAll(t, 'nigiIdol');
  kit('nigiIdol').choice.call(t.c, e, 'idolAsk', 'resist');
  assert.ok(holding(t.c, e), '営業スマイル：じゃあ、握手だけ');
  const w0 = t.c.meter('nigiIdol.watch');
  kit('nigiIdol').turnEnd.call(t.c);
  assert.ok(t.c.meter('nigiIdol.watch') >= w0 + 5 - 1e-9, '細い指：手つなぎのあいだ、観察 +5');
  t.c.setMeter('nigiIdol.watch', 55);
  kit('nigiIdol').skillHit.call(t.c, e, { skillId: 'idolWink' });
  assert.ok(t.c.conditions.has('gazeLocked'), '推しの顔：観察 50 から、ウインクで見とれる');
}

// ---- むちももバニー ----
{
  const t = setup();
  const e = put(t, 'thighBunny', 1, 0);
  kit('thighBunny').damaged.call(t.c, e);
  assert.equal(t.c.meter('thighBunny.mark'), 0, '閉じていれば、叩いても刻まれない');
  openAll(t, 'thighBunny');
  kit('thighBunny').damaged.call(t.c, e);
  assert.ok(t.c.meter('thighBunny.mark') >= 1 || t.save.currentRun.tbN >= 1, 'おっとり：叩いても、刻み +1（外周・尖りで溜まりやすい。いっぱいになって、刻まれることもある）');
  kit('thighBunny').skillHit.call(t.c, e, { skillId: 'tbSqueeze' });
  assert.ok(t.c.conditions.has('pinned'), 'やわらかい太もも：挟まれて、動けない');
  t.c.setMeter('thighBunny.mark', 0);
  t.c.hs.level = Math.floor(B.battle.heroLevelMax * 0.4);
  { const r0 = Math.random; Math.random = () => 0.99; kit('thighBunny').skillHit.call(t.c, e, { skillId: 'tbTouch' }); Math.random = r0; }   // 2026-12-11：1 つずつ数える刻みは、溜まり方の端数を確率で足す（ここでは足さない）
  assert.ok(t.c.meter('thighBunny.mark') >= 2 || t.save.currentRun.tbN >= 1, 'やさしさ：レベルが半分以下なら、刻みが 1 つ多い（2026-12-20：尖りで、いっぱいになって刻まれることもある）');
}

// ---- おひめさま ----
{
  const t = setup();
  t.save.currentRun.floor = t.exp.dcfg.floorsPerDungeon;
  const boss = t.exp.placeStageBoss(t.exp.dcfg.floorsPerDungeon);
  boss.moveTo(t.hero.tx + 1, t.hero.ty);
  const c1 = put(t, 'princess', 4, 0);
  assert.equal(withRandom(0, () => t.c.girlDefendMod(boss)), null, '閉じていれば、入れ替わらない');
  openAll(t, 'princess');
  const at = { x: boss.tx, y: boss.ty };
  assert.ok(withRandom(0, () => t.c.girlDefendMod(boss))?.dodge, '影武者：叩くと、分身と入れ替わっていて空振り');
  assert.deepEqual({ x: c1.tx, y: c1.ty }, at, '分身が、本体のいたマスに');
  // 王家の血：分身が倒されると、本体が強くなる
  const b0 = boss.girlBoost ?? 1;
  kit('princess').killed.call(t.c, c1);
  assert.ok(boss.girlBoost > b0, '王家の血：分身が倒されるたびに強くなる');
  // 高貴な微笑み：分身に果てると、分身がもう 1 体
  const c2 = put(t, 'princess', 3, 0);
  const n0 = t.exp.units.filter((u) => u.clone).length;
  kit('princess').climaxStart.call(t.c, [c2]);
  assert.equal(t.exp.units.filter((u) => u.clone).length, n0 + 1, '高貴な微笑み：分身が増える');
  // 気品ある胸元：抱擁のあいだ、分身が近づく
  const far = t.exp.units.find((u) => u.clone && Math.max(Math.abs(u.tx - t.hero.tx), Math.abs(u.ty - t.hero.ty)) > 1);
  const d0 = Math.max(Math.abs(far.tx - t.hero.tx), Math.abs(far.ty - t.hero.ty));
  const b = { skillId: 'himeEmbrace' };
  kit('princess').bindSecond.call(t.c, boss, b);
  kit('princess').bindSecond.call(t.c, boss, b);
  assert.ok(Math.max(Math.abs(far.tx - t.hero.tx), Math.abs(far.ty - t.hero.ty)) < d0, '気品ある胸元：分身が近づいてくる');
}

console.log('stage2 webs: ok');

