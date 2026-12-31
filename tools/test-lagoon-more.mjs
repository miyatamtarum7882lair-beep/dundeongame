// File: tools/test-lagoon-more.mjs
// 2026-12-30：水の都の 15 人の、test-lagoon-girls.mjs が見ていない所（しくみを 1 つずつ止めても落ちなかった所）
//   誘いの答えの中身・そばで濃くなる・手当て・早足・はずかしがって離れる・舟が着く・自分も治る・かばう・階をまたがない・
//   看板のくじ（使える場面だけ・選びやすい・よけようのない所では使わない）・ウェブの「しくみの数値」のノードが、ぜんぶ本物の数値を動かす・
//   限界のとき（1 回の行動で 2 ターン進む）でも、光ったばかりの床は、もう 1 回動けてから弾ける
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { plainFloor } from './testFixtures.mjs';
import { Exploration } from '../src/dungeon/exploration.js';
import { DECO, TILE } from '../src/dungeon/tiles.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { LAGOON_IDS, LAGOON_TABLE, LAGOON_SIG_SETUP, LAGOON_GIRL_CFG } from '../src/data/lagoonGirls.js';
import { LAGOON_KITS } from '../src/battle/girls/lagoon/index.js';
import { SKILL_TREES, BRANCH_IDS } from '../src/data/skillTrees.js';
import { webCfg } from '../src/battle/skillTree.js';
import { ambushWaiting } from '../src/battle/enemyStyle.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const skillOf = (id, kind) => LAGOON_TABLE[id].skills.find((s) => s[3] === kind)[0];
const sigOf = (id) => skillOf(id, 'sig');
const K = (id) => LAGOON_GIRL_CFG[id].kit;

/** 平らな広い所（柱・段・橋・置き物・大広間の待ち伏せ halls なし。halls が残っていると、押された先で我慢が戻る・だれかが来る） */
function setup({ w = 61 } = {}) {
  const save = createBasicHeroSave();
  save.currentRun.stageId = 'dungeon';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  plainFloor(exp);
  const m = exp.map;
  Object.assign(m, { columns: null, posts: null, columnLinks: [], arches: [], height: null, landmarks: [], scenery: [], frames: null, stairMeta: null, under: null, rooms: [], district: null });
  m.w = w; m.h = w;
  for (const k of ['tiles', 'deco', 'explored', 'visible', 'edge']) m[k] = new Uint8Array(w * w);
  for (let y = 1; y < w - 1; y++) for (let x = 1; x < w - 1; x++) m.tiles[y * w + x] = TILE.FLOOR;
  m.stairs = { x: 1, y: 1 };
  m.tiles[w + 1] = TILE.STAIRS;
  m.computeEdges();
  Object.assign(exp, { pickups: [], floorTraps: [], traps: [], hazards: [], specialTiles: [], terrain: [], strikes: [], barriers: [], waveQueue: [], halls: [], district: null, brothel: null, night: null });
  m.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  exp.hero.moveTo(30, 30);
  exp.refresh();
  return { save, exp, c, hero: exp.hero, map: m, run: save.currentRun, p: save.persistent };
}
const girl = (t, id, dx = 1, dy = 0) => { const u = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); u.noticed = true; return u; };
const cast = (t, e, id = sigOf(e.speciesId)) => { t.c.castSetup(e, id); return t.c.strikes().filter((k) => k.owner === e.id); };
const pass = (t, n = 1) => { for (let i = 0; i < n; i++) { t.exp.turnCount += 1; t.c.sigTurn(); } };
const dist = (t, u) => chebyshev(u.tx, u.ty, t.hero.tx, t.hero.ty);
const dens = (t) => t.run.expDensity ?? 0;

// ---- 誘い：受けると、その子の中身が 1 つ起きる・断れば、何も起きない ----
{
  const snap = (t, e, mate) => JSON.stringify({ d: dens(t), lv: t.run.hero.level, x: Math.round(t.run.hero.exp), bound: Boolean(t.c.bound), wet: t.c.nailWet?.left ?? 0, mark: Boolean(t.c.rougeMark), roses: e.roses ?? 0, mate: [mate.tx, mate.ty], hero: [t.hero.tx, t.hero.ty] });
  for (const id of LAGOON_IDS) for (const [answer, changes] of [['accept', true], ['resist', false]]) {
    const t = setup(), e = girl(t, id, 2, 0), mate = girl(t, 'railingGal', 4, 4), kit = LAGOON_KITS[id];
    if (kit.drainMul) kit.drainMul.call(t.c, e);   // 薔薇の数を、先に決めておく
    const a = snap(t, e, mate);
    kit.choice.call(t.c, e, skillOf(id, 'ask'), answer);
    assert.equal(snap(t, e, mate) !== a, changes, `${id}：誘いに「${answer}」：${changes ? '何かが起きる' : '何も起きない'}`);
  }
}

// ---- 看板が当たると、我慢が減る（主人公に当たらない合図 mark の 3 人のほか） ----
for (const id of LAGOON_IDS) {
  if (LAGOON_SIG_SETUP[sigOf(id)].mark) continue;
  const far = { jewelSeer: 4, flowerWolf: 3, parasolSuccubus: 3, tapeCat: 3 }[id] ?? 1;
  const t = setup(), e = girl(t, id, far, 0);
  t.c.later = () => {};   // 抱きつく・引き入れるの続きは、ここでは見ない
  let took = 0;   // 押された先・引き寄せられた先のマスで、我慢が戻ることがあるので、吸った量そのものを見る
  const drain = t.c.gimmickDrain.bind(t.c);
  t.c.gimmickDrain = (...a) => { const n = drain(...a); took += n; return n; };
  assert.ok(cast(t, e).length, `${id}：床が光る`);
  pass(t);
  assert.ok(took > 0, `${id}：看板が当たると、我慢が減る`);
}

// ---- 看板のくじ：使える場面のときだけ、候補に出る。使えるときは、ほかの技より選びやすい ----
{
  const list = (t, e) => withRandom(0.5, () => t.c.enemyActions(e, dist(t, e), true).actions);
  const where = { shoeCat: 1, beddingOnee: 1, nailArtist: 1, railingGal: 1, sweetsBunny: 2, powderImp: 2, rougeVampire: 2, tapeCat: 2, roseWitch: 2, flowerWolf: 3, parasolSuccubus: 2, jewelSeer: 4, wrapBunny: 4, windupLady: 4, ferryCaptain: 6 };
  for (const id of LAGOON_IDS) {
    const t = setup(), e = girl(t, id, where[id], 0);
    if (id === 'windupLady' || id === 'ferryCaptain') girl(t, 'railingGal', where[id] + 1, 1);
    if (id === 'shoeCat') { const i = (t.hero.ty + 1) * t.map.w + t.hero.tx; t.map.tiles[i] = TILE.WALL; t.map.deco[i] = DECO.TABLE; }   // 主人公のとなりに、もぐりこめる低い台
    const acts = list(t, e), sig = acts.find((a) => a.skillId === sigOf(id)), rest = acts.filter((a) => a.category === 'special' && a !== sig && a.weight > 0);
    assert.ok(sig?.weight > 0, `${id}：使える場面では、看板が候補に出る`);
    if (rest.length) assert.ok(sig.weight > Math.max(...rest.map((a) => a.weight)), `${id}：看板は、ほかの技より選びやすい`);
  }
  // 使えない場面：候補に出ない
  const no = (id, at, before) => { const t = setup(), e = girl(t, id, ...at); before?.(t, e); assert.ok(!list(t, e).some((a) => a.skillId === sigOf(id) && a.weight > 0), `${id}：使えない場面では、候補に出ない`); };
  no('sweetsBunny', [2, 0], (t, e) => { e.cartOut = t.exp.turnCount + 3; });   // ワゴンが、まだ戻っていない
  no('tapeCat', [3, 1]);                                                        // まっすぐ並んでいない
  no('windupLady', [4, 0], (t, e) => { e.dressed = 2; });                       // まわりにだれもいなくて、自分は、もう 2 回ずつ動いている
  no('ferryCaptain', [6, 0]);
  no('flowerWolf', [1, 0]);                                                     // となりからは、跳ばない
  // よけようのない所（壁や水で、まわりがふさがった所）では、叩いて止められない子は使わない
  const boxed = (t) => { for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (y || x < 0) t.map.tiles[(t.hero.ty + y) * t.map.w + t.hero.tx + x] = TILE.WALL; t.map.computeEdges(); };   // その子のいる側（右）だけ、空いている
  for (const [id, at] of [['sweetsBunny', [2, 0]], ['tapeCat', [3, 0]], ['nailArtist', [2, 0]]]) no(id, at, boxed);
}

// ---- 1 人ずつの、いつもの性質 ----
{   // おしろいの小悪魔：2 マス以内にいるだけで、濃くなる
  const t = setup(), e = girl(t, 'powderImp', 2, 0), kit = LAGOON_KITS.powderImp, d0 = dens(t);
  kit.turnEnd.call(t.c);
  assert.ok(dens(t) > d0, 'おしろいの小悪魔：そばにいるだけで、濃くなる');
  e.moveTo(t.hero.tx + 3, t.hero.ty);
  const d1 = dens(t);
  kit.turnEnd.call(t.c);
  assert.equal(dens(t), d1, 'おしろいの小悪魔：3 マス離れれば、濃くならない');
}
{   // 爪塗りのお姉さん：となりの子を、毎ターン少し治す
  const t = setup(); girl(t, 'nailArtist', 3, 0);
  const near = girl(t, 'railingGal', 4, 0), far = girl(t, 'sweetsBunny', 6, 0);
  near.hp = 1; far.hp = 1;
  LAGOON_KITS.nailArtist.turnEnd.call(t.c);
  assert.ok(near.hp > 1 && far.hp === 1, '爪塗りのお姉さん：となりの子だけを、手当てする');
}
{   // 水鏡の吸血鬼：噛むと治る・ふつうの技で吸っても治る
  const t = setup(), e = girl(t, 'rougeVampire', 2, 0), kit = LAGOON_KITS.rougeVampire;
  e.hp = 1; cast(t, e); pass(t);
  assert.ok(e.hp > 1, '水鏡の吸血鬼：噛むと、治る');
  e.hp = 1; kit.skillHit.call(t.c, e, { skillId: 'rgvNibble', total: { mp: 5, exp: 0 } });
  assert.ok(e.hp > 1, '水鏡の吸血鬼：吸うと、治る');
}
{   // 着せかえの令嬢：となりの子は、傷がつきにくい（自分は、ふつう）
  const t = setup(), e = girl(t, 'windupLady', 3, 0), near = girl(t, 'railingGal', 4, 0), far = girl(t, 'sweetsBunny', 6, 0), of = (u) => LAGOON_KITS.windupLady.defendOther.call(t.c, u)?.mul ?? 1;
  assert.deepEqual([of(near), of(far), of(e)], [K('windupLady').guardMul, 1, 1], '着せかえの令嬢：となりの子を、かばう');
}
{   // 渡し場の船長：捕まえると、となりの島の子が、舟で着く
  const t = setup(), { map, hero } = t, i = (x, y) => y * map.w + x;
  map.district = { isleOf: new Uint8Array(map.w * map.h).fill(1), info: {} };
  for (let y = 1; y < map.h - 1; y++) for (let x = hero.tx + 8; x < map.w - 1; x++) map.district.isleOf[i(x, y)] = 2;
  for (let y = 1; y < map.h - 1; y++) for (const x of [hero.tx - 3, hero.tx + 7]) { map.tiles[i(x, y)] = TILE.WALL; map.deco[i(x, y)] = DECO.WATER; map.district.isleOf[i(x, y)] = 0; }
  const e = girl(t, 'ferryCaptain', 1, 0), mate = girl(t, 'railingGal', 12, 0);
  t.exp.refresh();
  t.c.startBound(e, 'frcMoor');
  assert.ok(t.c.bound && dist(t, mate) <= 4, '渡し場の船長：捕まえると、となりの島の子が、舟で着く');
}
{   // 花束のバニー：弱ると、1 歩離れる。続けては逃げない・元気なうちは逃げない
  const t = setup(), e = girl(t, 'wrapBunny', 2, 0), kit = LAGOON_KITS.wrapBunny;
  assert.equal(kit.act.call(t.c, e), false, '花束のバニー：元気なうちは、逃げない');
  e.hp = Math.round(e.maxHp * 0.3);
  assert.ok(kit.act.call(t.c, e) && dist(t, e) > 2, '花束のバニー：弱ると、離れる');
  e.moveTo(t.hero.tx + 2, t.hero.ty);
  t.exp.turnCount += 1;
  assert.equal(kit.act.call(t.c, e), false, '花束のバニー：続けては、逃げない');
}
{   // 欄干のギャル：前の横 3 × 奥 2 マス
  const t = setup(), e = girl(t, 'railingGal', 1, 0), tiles = cast(t, e)[0].tiles;
  assert.equal(tiles.length, (K('railingGal').rowHalf * 2 + 1) * K('railingGal').rowDeep, '欄干のギャル：横 3 × 奥 2 マスを、脚でふさぐ');
  assert.ok(!LAGOON_KITS.railingGal.strikeReady.call(t.c, (e.moveTo(t.hero.tx + 2, t.hero.ty + 2), e)), '欄干のギャル：ななめ 2 マス先には、届かない');
}
{   // 花冠の狼：主人公が濃いと、1 マス多く進む
  const t = setup(), e = girl(t, 'flowerWolf', 8, 0), kit = LAGOON_KITS.flowerWolf;
  t.exp.heroDist = null; t.exp.refresh();
  t.run.expDensity = K('flowerWolf').keenDensity - 1;
  kit.act.call(t.c, e);
  assert.equal(dist(t, e), 8, '花冠の狼：濃くなければ、いつもの速さ');
  t.run.expDensity = K('flowerWolf').keenDensity;
  kit.act.call(t.c, e);
  assert.equal(dist(t, e), 8 - K('flowerWolf').keenSteps, '花冠の狼：濃いと、もう 1 マス');
}
{   // 月傘のサキュバス：落ち着いているあいだは 2 ターンに 1 歩・半分まで傷つくと早足
  const t = setup(), e = girl(t, 'parasolSuccubus', 9, 0), kit = LAGOON_KITS.parasolSuccubus;
  const rest = [0, 1, 2, 3].map(() => { t.exp.turnCount += 1; return kit.act.call(t.c, e); });
  assert.equal(rest.filter(Boolean).length, 2, '月傘のサキュバス：2 ターンに 1 回、休む');
  assert.equal(kit.drainMul.call(t.c, e), K('parasolSuccubus').calmMul);
  e.hp = Math.round(e.maxHp * 0.4);
  const d0 = dist(t, e);
  assert.equal(kit.act.call(t.c, e), false);
  assert.equal(dist(t, e), d0 - (K('parasolSuccubus').fastSteps - 1), '月傘のサキュバス：傷つくと、早足');
  assert.equal(kit.drainMul.call(t.c, e), 1);
}

// ---- 階を出ると、塗りたての爪・紅の跡は消える（消す関数ではなく、本物の階の始めから） ----
{
  const t = setup(), a = girl(t, 'nailArtist', 1, 0), b = girl(t, 'rougeVampire', 0, 1);
  cast(t, a); cast(t, b); pass(t);
  assert.ok(t.c.nailWet && t.c.rougeMark);
  t.exp.startFloor(2);
  assert.ok(!t.c.nailWet && !t.c.rougeMark && t.c.lagoonStatus().length === 0, '塗りたて・紅の跡は、階をまたがない');
}

// ---- ウェブ：「しくみの数値」のノードは、どれも本物の数値（LAGOON_GIRL_CFG）の行き先を指し、値を動かし、上限を超えない ----
for (const id of LAGOON_IDS) {
  const nodes = BRANCH_IDS.flatMap((b) => SKILL_TREES[id][b]), base = B.girls[id], get = (o, path) => path.split('.').reduce((x, k) => x?.[k], o);
  const effs = nodes.flatMap((n) => (n.effects ?? []).filter((x) => x.kind === 'cfg' && x.path.startsWith('kit.')).map((x) => ({ n, x })));
  assert.ok(effs.length >= 2, `${id}：しくみの数値のノードがある`);
  const p = createBasicHeroSave().persistent, keep = SKILL_TREES[id];
  for (const { n, x } of effs) {
    assert.equal(typeof get(base, x.path), 'number', `${id}「${n.name}」：${x.path} という数値は無い（書きまちがい）`);
    SKILL_TREES[id] = { ...keep, charm: [n], cruel: [], tease: [], laps: {} };
    p.skillTrees = { [id]: { pts: { charm: 3, cruel: 0, tease: 0 }, complete: false } };
    try {
      const v = get(webCfg(p, id, B), x.path);
      assert.notEqual(v, get(base, x.path), `${id}「${n.name}」：値が変わる`);
      assert.ok(v <= (x.max ?? Infinity) && v >= (x.min ?? -Infinity), `${id}「${n.name}」：上限の中`);
    } finally { SKILL_TREES[id] = keep; }
  }
}
{   // 星読みの占い師：宝石のノードを取ると、光るマスが増える
  const t = setup(), e = girl(t, 'jewelSeer', 0, 4), kit = LAGOON_KITS.jewelSeer, id = 'jewelSeer', keep = SKILL_TREES[id];
  t.hero.dir = { dx: 1, dy: 0 };
  const n0 = kit.strikeTiles.call(t.c, e).length, node = BRANCH_IDS.flatMap((b) => keep[b]).find((n) => n.effects?.some((x) => x.path === 'kit.gems'));
  SKILL_TREES[id] = { ...keep, charm: [node], cruel: [], tease: [], laps: {} };
  t.p.skillTrees = { [id]: { pts: { charm: 3, cruel: 0, tease: 0 }, complete: false } };
  try { assert.ok(kit.strikeTiles.call(t.c, e).length > n0, `星読みの占い師「${node.name}」：光るマスが増える`); } finally { SKILL_TREES[id] = keep; }
}

// ---- 看板が使えるいちばん遠い所でも、くじに出る（ウェブのノードを全部取った状態） ----
{
  for (const id of ['beddingOnee', 'powderImp', 'rougeVampire', 'tapeCat', 'roseWitch', 'flowerWolf', 'parasolSuccubus']) {
    const t = setup();
    t.p.skillTrees = { [id]: { pts: Object.fromEntries(BRANCH_IDS.map((b) => [b, 40])), complete: true } };
    const e = girl(t, id, 1, 0);
    let far = 0;
    for (let d = 1; d <= 10; d++) { e.moveTo(t.hero.tx + d, t.hero.ty); if (LAGOON_KITS[id].strikeReady.call(t.c, e)) far = d; }
    e.moveTo(t.hero.tx + far, t.hero.ty);
    assert.ok(t.c.enemyActions(e, far, true).actions.some((a) => a.skillId === sigOf(id) && a.weight > 0), `${id}：${far} マス先から、看板を使える`);
  }
}

// ---- 限界のとき：歩くと、女の子だけもう 1 ターン動く。その 1 ターンめに光った床が、主人公が動けないまま弾けてはいけない ----
{
  const t = setup(), e = girl(t, 'roseWitch', 3, 0);
  t.c.limitOn = () => true;
  t.exp.enemiesAct = (_b, done) => { if (!t.exp.cast1) { t.exp.cast1 = true; t.c.castSetup(e, sigOf('roseWitch')); } done?.(); };
  const mp0 = t.run.hero.mp, n0 = t.exp.turnCount;
  t.exp.doMove(-1, 0);
  assert.equal(t.exp.turnCount, n0 + 2, '1 歩で、2 ターン進む');
  assert.equal(t.c.strikes().length, 1, '光は、まだ弾けていない');
  assert.equal(t.run.hero.mp, mp0);
}

// ---- ほかのしくみとの重なり（2026-12-31） ----
{   // 襲ってこない役目の子（お腹を空かせた子など）は、蜜室を開かない・攻める札を出さない・連携の相手にも選ばない
  const t = setup(), e = girl(t, 'railingGal', 2, 0);
  e.domainLearned = true;
  assert.ok(t.c.domainFree(e), '役目が無ければ、開ける');
  e.hungry = { asks: 0, t: 0, awake: false, gaveUp: false };
  assert.ok(!t.c.domainFree(e), 'お腹を空かせた子は、開かない');
  t.c.planIntents();
  assert.ok(e.intent?.hold && e.intent.kind === 'move', '襲ってこない子に、攻める札を出さない');
  e.hungry = null; e.stunTurns = 1;
  t.c.planIntents();
  assert.ok(e.intent?.hold, '動けない子に、攻める札を出さない');
}
{   // 待ち伏せの子（天蓋舟のお姉さん）：蜜室を開いたら、もう隠れない
  const t = setup(), e = girl(t, 'beddingOnee', 2, 0);
  e.domainLearned = true;
  assert.ok(ambushWaiting(B, e, 9), '開くまでは、離れていれば、じっとしている');
  assert.ok(t.c.girlDomainOpen(e), '蜜室が開く');
  assert.ok(!ambushWaiting(B, e, 9), '開いたあとは、離れていても動く');
}
{   // 花束のバニー：「逃げようとしている」も、自分のしくみも、合わせて 1 ターンおき
  const t = setup(), e = girl(t, 'wrapBunny', 1, 0), kit = LAGOON_KITS.wrapBunny, ran = [];
  e.hp = Math.round(e.maxHp * 0.2);
  for (let i = 0; i < 8; i++) {
    const plan = t.c.rollPlusIntent(e, 1, true)?.kind === 'flee';   // 主人公の番の始めの予告
    t.exp.turnCount += 1;
    ran.push(plan || kit.act.call(t.c, e));
    e.moveTo(t.hero.tx + 1, t.hero.ty);
  }
  assert.ok(ran.some(Boolean) && ran.every((v, i) => !v || !ran[i + 1]), `花束のバニー：続けては、逃げない（${ran.map(Number).join('')}）`);
}
{   // おめかしで 2 回動く子：1 回目に構えた技・溜めはじめた大技を、同じ番の 2 回目で出さない。動きは、1 回目に立っていたマスから見せる
  const acts = (first) => {
    const t = setup(), e = girl(t, 'railingGal', 3, 0), seen = [];
    e.dressed = 2;
    t.exp.actEnemy = (u) => { if (u !== e) return; seen.push(t.c.actFrom.x - t.hero.tx); if (seen.length === 1) first(e, t); };
    t.exp.enemiesAct();
    return seen;
  };
  assert.deepEqual(acts((e, t) => e.moveTo(t.hero.tx + 2, t.hero.ty)), [3, 3], '2 回目の動きは、1 回目に立っていたマスから');
  assert.deepEqual(acts((e) => { e.pendingSkill = { skillId: 'rlgHold', category: 'bind' }; }), [3], '1 回目に構えた技は、進めない');
  assert.deepEqual(acts((e) => { e.charging = { skillId: 'rlgSig', left: 2, dealt: 0, need: 9 }; }), [3], '溜めはじめた技も、進めない');
}
{   // 岸の子：逃げる・下がるときも、自分の島から出ない。島から出ないと届かない冒険者は、狙わない
  const t = setup(), { map, hero } = t, e = girl(t, 'nailArtist', 2, 0);
  map.district = { isleOf: new Uint8Array(map.w * map.h).fill(1), info: {} };
  for (let y = 1; y < map.h - 1; y++) for (let x = hero.tx + 3; x < map.w - 1; x++) map.district.isleOf[y * map.w + x] = 2;
  e.shore = { isle: 1, x: e.tx, y: e.ty, cx: e.tx, cy: e.ty, said: {} };
  t.exp.heroDist = null; t.exp.refresh();
  for (let i = 0; i < 4; i++) t.exp.fleeStep(e, [hero]);
  assert.ok(map.district.isleOf[e.ty * map.w + e.tx] === 1, '岸の子は、逃げるときも、自分の島から出ない');
  const adv = (x) => ({ kind: 'adventurer', id: 900 + x, tx: hero.tx + x, ty: hero.ty, adv: { binders: [], down: 0 } }), far = adv(6), near = adv(-2);
  withRandom(0, () => {
    t.exp.units.push(far);
    assert.equal(t.c.adventurerTargetOf(e), null, 'よその島の冒険者は、狙わない');
    t.exp.units.push(near);
    assert.equal(t.c.adventurerTargetOf(e), near, '同じ島の冒険者は、狙う');
  });
}
{   // クリックで歩く：光っている床（次に弾けるもの）は、よける。味方への合図・まだ先のものは、よけない
  const t = setup(), { hero } = t, light = (o) => { t.exp.strikes = [{ owner: 1, delay: 1, tiles: [-1, 0, 1].map((k) => ({ x: hero.tx + 2, y: hero.ty + k })), ...o }]; t.exp.turnCount += 1; };
  const hits = () => t.exp.planWalk(hero.tx + 5, hero.ty).path.some((p) => t.exp.strikes[0].tiles.some((k) => k.x === p.x && k.y === p.y));
  light({});
  assert.ok(!hits(), '光っている床を、よけて歩く');
  assert.ok(t.exp.aimedAt(hero.tx + 2, hero.ty) && !t.exp.aimedAt(hero.tx + 3, hero.ty));
  for (const o of [{ mark: true }, { fake: true }, { delay: 2 }]) { light(o); assert.ok(hits(), `よけない：${JSON.stringify(o)}`); }
}

console.log('水の都の 15 人（しくみの残り）：OK');
