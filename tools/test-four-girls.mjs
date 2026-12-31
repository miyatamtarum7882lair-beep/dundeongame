// File: tools/test-four-girls.mjs
// 2026-12-31：もとは連れて歩ける仲間だった 4 人の敵（data/fourGirls.js・battle/girls/four/・docs/four-girls.md）
//   登録：敵の一覧・技・台詞・しくみ・系統・ウェブ・蜜室・コンビ・出るステージ・絵のコマ。仲間としては、もう出てこない
//   11 の技を、本物の流れで全部使う：例外が無い・触れない技は減らない・ほかの技は減る
//   看板（帰り道・写真の枠・足もと・鈴）：1 ターン前に光る・1 歩でよけられる・よければ何も残らない
//   持ち味：誘いのコース・やきもちと上書き・そそのかすと感度・気を渡す・ほぐす・泥棒猫・たまったやきもち
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { plainFloor } from './testFixtures.mjs';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/tiles.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { COMPANIONS } from '../src/data/companions.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { ENEMY_PROFILES } from '../src/data/enemyProfiles.js';
import { ENEMY_STYLES, STYLE_OF } from '../src/data/enemyStyles.js';
import { FOUR_ENEMY, FOUR_GIRL_CFG, FOUR_IDS, FOUR_SIG_SETUP, FOUR_TABLE } from '../src/data/fourGirls.js';
import { FOUR_DIALOGUE_SPEC, FOUR_MID } from '../src/data/dialogue/four.js';
import { FOUR_TREES } from '../src/data/girlWebsFour.js';
import { FOUR_COMBOS } from '../src/data/fourCombos.js';
import { COMBO_HOMES } from '../src/data/comboHome.js';
import { girlDomainOf } from '../src/data/girlDomains.js';
import { GIRL_TALENTS, isNumericNode } from '../src/data/girlTalents.js';
import { GIRL_LOOKS, artIdOf } from '../src/data/girlLooks.js';
import { GIRL5_TABLE, stage5Skills } from '../src/data/stage5Girls.js';
import { isIndirect } from '../src/data/indirectSkills.js';
import { lineageOf } from '../src/data/lineages.js';
import { GIRL_MOTIONS, SKILL_MOTIONS, withAliases } from '../src/data/motions.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { STAGE5_DIALOGUE } from '../src/data/dialogue/stage5.js';
import { STAGES, stageRoster } from '../src/data/stages.js';
import { FOUR_KITS } from '../src/battle/girls/four/index.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { kitOf } from '../src/battle/girls/common.js';
import { addTreePoints } from '../src/battle/skillTree.js';
import { weakPct } from '../src/battle/weakness.js';

const HOME = { maidAlly: 'mansion', gyaruAlly: 'district', chinaAlly: 'east', loverAlly: 'east' };
const CALLS = { maidAlly: 'ご主人様', gyaruAlly: 'おにーさん', chinaAlly: '勇者くん', loverAlly: 'ダーリン' };   // 仲間だったときと同じ呼び方
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const sigOf = (id) => FOUR_TABLE[id].skills.find((s) => s[3] === 'sig')[0];
const C = (id) => FOUR_GIRL_CFG[id].kit;
const at = (list, x, y) => list.some((q) => q.x === x && q.y === y);

/** 平らな広い所（柱・段・橋・置き物なし）。join：連れている仲間 */
function setup({ w = 41, join = [] } = {}) {
  const save = createBasicHeroSave();
  save.currentRun.stageId = 'dungeon';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  for (const id of join) save.persistent.companions[id].join = true;
  const exp = new Exploration(B, save);
  if (join.length) exp.combat.companionsStartRun();
  exp.startFloor(1);
  plainFloor(exp);
  const m = exp.map;
  Object.assign(m, { columns: null, columnLinks: [], arches: [], height: null, landmarks: [], scenery: [], frames: null, stairMeta: null, under: null, rooms: [], district: null, bridges: null, skyBridges: null, posts: null });
  m.w = w; m.h = w;
  for (const k of ['tiles', 'deco', 'explored', 'visible', 'edge']) m[k] = new Uint8Array(w * w);
  for (let y = 1; y < w - 1; y++) for (let x = 1; x < w - 1; x++) m.tiles[y * w + x] = TILE.FLOOR;
  m.stairs = { x: 1, y: 1 };
  m.tiles[w + 1] = TILE.STAIRS;
  m.computeEdges();
  Object.assign(exp, { pickups: [], floorTraps: [], traps: [], hazards: [], specialTiles: [], terrain: [], strikes: [], barriers: [], waveQueue: [], halls: [], district: null, brothel: null, night: null });
  m.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero' || u.adv?.companion);
  const c = exp.combat, said = [], fx = [];
  c.later = (_s, fn) => fn();
  c.offerChoice = () => false;
  c.on('fx', (f) => fx.push(f));
  const speak = c.speak.bind(c);
  c.speak = (u, text, ...a) => { said.push([u.speciesId ?? u.adv?.companion, typeof text === 'string' ? text : text?.text]); return speak(u, text, ...a); };
  exp.hero.moveTo(20, 20);
  exp.units.filter((u) => u.adv?.companion).forEach((u, i) => u.moveTo(18 - i, 18));
  exp.refresh();
  return { save, exp, c, hero: exp.hero, map: m, run: save.currentRun, said, fx };
}
const girl = (t, id, dx = 1, dy = 0) => { const u = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); u.noticed = true; u.maxHp = 1e9; u.hp = 5e8; return u; };
const cast = (t, e, id = sigOf(e.speciesId)) => { t.c.castSetup(e, id); return t.c.strikes().filter((k) => k.owner === e.id); };
const pass = (t, n = 1) => { for (let i = 0; i < n; i++) { t.exp.turnCount += 1; t.c.sigTurn(); } };
/** 主人公を歩かせる（来た道が残る。その前のターンの終わりに、いまのマスを覚えている） */
const walk = (t, dx, dy, n = 1) => { t.c.girlEach('turnEnd'); for (let i = 0; i < n; i++) { t.hero.moveTo(t.hero.tx + dx, t.hero.ty + dy); t.c.girlEach('heroStep', t.hero.tx, t.hero.ty); } };
/** 技の演出を、終わりまで回す */
const play = (c) => { for (let i = 0; i < 600 && (c.director.busy() || c.stage?.busy?.()); i++) { c.director.update(0.05); c.stage?.update?.(0.05); } };
const hitOf = (skillId, more = {}) => ({ skillId, total: { mp: 10, exp: 0 }, ...more });
const texts = (t) => t.fx.filter((f) => f.type === 'callout').map((f) => f.text);
/** しくみの台詞（sys.key）を、言ったか */
const spoke = (t, id, key) => t.said.some(([who, line]) => who === id && STAGE5_DIALOGUE[id].sys[key].includes(line));
const kitCall = (t, id, name, ...a) => FOUR_KITS[id][name].call(t.c, ...a);
const yesTo = (t, e) => kitCall(t, e.speciesId, 'choice', e, stage5Skills(e.speciesId).choiceSkill, 'accept');
const noTo = (t, e) => kitCall(t, e.speciesId, 'choice', e, stage5Skills(e.speciesId).choiceSkill, 'resist');
const weightOf = (t, e, skillId, dist) => { const list = [{ skillId, weight: 1 }]; kitCall(t, e.speciesId, 'weights', e, list, dist); return list[0].weight; };

// ---- 登録：4 人とも、ふつうの敵と同じ所に、ぜんぶ書いてある。仲間としては、いない ----
{
  assert.deepEqual(FOUR_IDS, ['maidAlly', 'gyaruAlly', 'chinaAlly', 'loverAlly']);
  const used = new Set(Object.entries(GIRL5_TABLE).filter(([id]) => !FOUR_IDS.includes(id)).flatMap(([, d]) => d.skills.map((s) => s[0])));
  const names = new Set(Object.values(ENEMIES_BY_ID).filter((e) => !FOUR_IDS.includes(e.id)).map((e) => e.name));
  for (const id of FOUR_IDS) {
    const def = ENEMIES_BY_ID[id], D = STAGE5_DIALOGUE[id], sk = stage5Skills(id), sig = sigOf(id), kit = FOUR_KITS[id];
    assert.ok(def && def.name === FOUR_ENEMY[id][0] && def.stage === FOUR_ENEMY[id][3], `${id}：敵の一覧`);
    assert.ok(!names.has(def.name), `${id}：名前は、ほかの子と重ならない`);
    assert.ok(!COMPANIONS[id], `${id}：仲間の一覧には、いない`);
    assert.ok(stageRoster(HOME[id]).has(id), `${id}：${HOME[id]} に出る`);
    for (const s of STAGES) if (s.id !== HOME[id]) assert.ok(!stageRoster(s.id).has(id), `${id}：${s.id} には、住んでいない`);
    assert.equal(FOUR_TABLE[id].skills.length, 11, `${id}：技は 11`);
    for (const [sid, name] of FOUR_TABLE[id].skills) {
      assert.ok(SKILL_DEFS[sid] && B.skills[sid] && SKILL_STAGES[sid]?.name === name, `${sid}：技の定義・数値・名前`);
      assert.ok(!used.has(sid), `${sid}：技の ID は、ほかと重ならない`); used.add(sid);
    }
    assert.ok(sk.normalSkill && sk.bindSkills.length && sk.choiceSkill && sk.skills.includes(sig), `${id}：通常・拘束・誘い・看板`);
    assert.ok(GIRL_KITS[id] === kit && kit.id === id, `${id}：しくみ`);
    for (const k of ['skillHit', 'choice', 'killed', 'weights', 'strikeTiles', 'strikeHit']) assert.equal(typeof kit[k], 'function', `${id}：${k}`);
    const st = SKILL_DEFS[sig].setup;
    assert.ok(st?.kind === 'strike' && st.pattern === 'kit' && st.delay === 1 && st.hint === FOUR_SIG_SETUP[sig].hint, `${sig}：1 ターン前に光る床の予告`);
    assert.ok(ENEMY_STYLES[STYLE_OF[id]], `${id}：戦い方`);
    assert.ok(lineageOf(id), `${id}：系統`);
    assert.ok(ENEMY_PROFILES[id]?.heroCall === CALLS[id] && ENEMY_PROFILES[id].traits.length === 4, `${id}：図鑑の性格・呼び方`);
    // ウェブ：しくみの数値が育つ節は、そのまま残る。素質（data/girlTalents.js）に置きかわるのは、数が増えるだけの節
    const mine = FOUR_TREES[id], now = SKILL_TREES[id];
    for (const road of ['charm', 'cruel', 'tease']) mine[road].forEach((n, i) => assert.ok(now[road][i] === n || (now[road][i].talent && isNumericNode(n)), `${id}：ウェブ ${road} ${i}「${n.name}」`));
    assert.ok(GIRL_TALENTS[id].length >= 3, `${id}：素質`);
    assert.ok(girlDomainOf(id)?.name, `${id}：蜜室`);
    assert.ok(FOUR_COMBOS.some((E) => E.members.includes(id) && COMBO_HOMES[E.id].includes(HOME[id])), `${id}：自分のステージでそろう組み合わせ`);
    // 台詞：しくみが呼ぶ台詞が、ぜんぶある・呼び方が、仲間だったときのまま・連れて歩く言葉が無い
    const src = fs.readFileSync(new URL(`../src/battle/girls/four/${id.replace('Ally', '')}.js`, import.meta.url), 'utf8');
    const keys = [...src.matchAll(/say\((?:this|c), e, '(\w+)'\)/g)].map((m) => m[1]).concat([...src.matchAll(/\{ key: '(\w+)', label/g)].map((m) => m[1]), id === 'gyaruAlly' ? ['up', 'ears', 'all'] : []);
    assert.ok(keys.length >= 6, `${id}：しくみの台詞を呼んでいる（${keys.length}）`);
    for (const key of [...keys, 'waver', 'escape']) assert.ok(D.sys?.[key]?.length >= 4, `${id}：台詞 sys.${key}`);
    const all = JSON.stringify([FOUR_DIALOGUE_SPEC[id], FOUR_MID[id]]).match(/"([^"]{4,})"/g);
    assert.equal(new Set(all).size, all.length, `${id}：同じ台詞が 2 つある：${all.filter((x, i) => all.indexOf(x) !== i)}`);
    assert.ok(all.filter((x) => x.includes(CALLS[id])).length >= 4, `${id}：呼び方は「${CALLS[id]}」`);
    for (const x of all) { assert.ok(x.length <= 60, `${id}：台詞が長い：${x}`); assert.ok(!/連れて|拠点|東屋|お留守番|前の子|代わりに来/.test(x), `${id}：仲間の立場の言葉が残っている：${x}`); }
    assert.equal(ENEMY_DIALOGUE[id].choice.skillId, sk.choiceSkill, `${id}：誘いの台詞`);
    // 絵：髪型は 2 つ。どの技のコマも、その子の絵にある（無い動きは、いまある絵で補う）
    assert.equal(artIdOf(id), id, `${id}：自分の絵`);
    assert.equal(GIRL_LOOKS[id].styles.length, 2, `${id}：髪型は 2 つ`);
    for (const { id: h } of GIRL_LOOKS[id].styles) {
      const tags = withAliases(`${id}.${h}`, JSON.parse(fs.readFileSync(new URL(`../public/assets/sprites/${id}.${h}.json`, import.meta.url), 'utf8')).tags);
      for (const m of [...GIRL_MOTIONS, 'walk_diag_down', 'walk_diag_up']) assert.ok(tags[m], `${id}.${h}：${m}`);
      for (const [sid] of FOUR_TABLE[id].skills) if (SKILL_MOTIONS[sid]) assert.ok(tags[SKILL_MOTIONS[sid]], `${id}.${h}：${sid} のコマ（${SKILL_MOTIONS[sid]}）`);
    }
  }
}
console.log('登録 ok');

// ---- 11 の技を、本物の流れで全部使う（ウェブが 0 の子と、よく育った子） ----
{
  const seen = {};
  for (const id of FOUR_IDS) for (const web of [0, 2]) for (const [sid, name, , kind] of FOUR_TABLE[id].skills) {
    const why = `${sid}（${name}・ウェブ ${web} 周）`, t = setup();
    if (web) addTreePoints(t.save.persistent, id, { charm: 82 * web, cruel: 82 * web, tease: 82 * web }, B);
    const e = girl(t, id, 9, 0);
    walk(t, 1, 0, 3);   // 来た道（帰りましょう）は、その子が階にいるときに覚える
    e.moveTo(t.hero.tx + 2, t.hero.ty);
    const mate = girl(t, HOME[id] === 'east' ? 'pandaMaid' : 'jitoMaid', 4, 3);
    const h = t.run.hero, mp0 = h.mp, lv0 = h.level, exp0 = h.exp;
    if (kind === 'sig' && FOUR_KITS[id].strikeReady.call(t.c, e) === false) e.moveTo(t.hero.tx + 1, t.hero.ty);   // 足払い：となりから
    if (kind === 'bind') { e.moveTo(t.hero.tx + 1, t.hero.ty); t.c.startBound(e, sid); assert.ok(t.c.bound, `${why}：捕まる`); }
    else withRandom(0.99, () => t.c.useSkill(e, sid, { choiceResolved: true, choiceAnswer: 'accept', choiceDrainMul: 1 }));   // 0.99：よけない
    withRandom(0.99, () => { play(t.c); if (kind === 'sig') { assert.equal(t.c.strikes().length, 1, `${why}：光る`); pass(t); play(t.c); } });
    const lost = h.mp < mp0 || h.level < lv0 || h.exp < exp0;
    if (isIndirect(sid)) assert.ok(!lost, `${why}：触れない技では、減らない`);
    else if (kind !== 'bind') assert.ok(lost, `${why}：当たると、減る`);
    assert.ok(t.exp.units.includes(e) && t.exp.units.includes(mate), `${why}：だれも消えない`);
    seen[sid] = true;
  }
  assert.equal(Object.keys(seen).length, 44, '4 人 × 11');
}
console.log('技 ok');

// ---- 看板：どこに立っていても、1 歩でよけられる。主人公のマスは、かならず光る ----
{
  const t = setup(), { hero, c } = t;
  for (const id of FOUR_IDS) {
    const kit = FOUR_KITS[id];
    let seen = 0;
    for (const trail of [[1, 0, 4], [0, 1, 4], [1, 1, 3], [-1, 1, 5]]) {
      hero.moveTo(20, 20); c.heroTrail = null; c.girlEach('turnEnd');
      c.heroTrail = { map: t.exp.map, at: { x: 20, y: 20 }, list: [] };
      for (let i = 0; i < trail[2]; i++) { hero.moveTo(hero.tx + trail[0], hero.ty + trail[1]); FOUR_KITS.maidAlly.heroStep.call(c, hero.tx, hero.ty); }
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
        if (!dx && !dy) continue;
        t.exp.units = [hero]; t.exp.strikes = [];
        const e = girl(t, id, dx, dy);
        if (kit.strikeReady.call(c, e) === false) continue;
        const tiles = kit.strikeTiles.call(c, e).filter((q) => t.map.isWalkable(q.x, q.y));
        seen += 1;
        assert.ok(at(tiles, hero.tx, hero.ty), `${id}（${dx}, ${dy}）：主人公のマスが光る`);
        const out = [];
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if ((x || y) && !at(tiles, hero.tx + x, hero.ty + y) && !t.exp.unitAt(hero.tx + x, hero.ty + y)) out.push([x, y]);
        assert.ok(out.length >= 2, `${id}（${dx}, ${dy}）：1 歩でよけられる所が 2 つ以上（${out.length}）`);
      }
    }
    assert.ok(seen > 20, `${id}：使える場面がある（${seen}）`);
  }
}
/** 看板を光らせた場面 */
const sigScene = (id) => { const t = setup(), e = girl(t, id, 10, 0); walk(t, 1, 0, 4); e.moveTo(t.hero.tx + (id === 'chinaAlly' ? 1 : 3), t.hero.ty); return { ...t, e, list: cast(t, e) }; };
for (const id of FOUR_IDS) {
  // 光る → 光っているあいだは動かない → 1 歩ずれれば外れる → 何も残らない
  const t = sigScene(id), D = STAGE5_DIALOGUE[id].sys;
  assert.equal(t.list.length, 1, `${id}：看板が光る`);
  assert.ok(t.c.girlOtherAct(t.e), `${id}：光っているあいだは、動かない`);
  const mp0 = t.run.hero.mp, free = [[0, 1], [0, -1], [-1, 1], [1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0]].find(([x, y]) => !at(t.list[0].tiles, t.hero.tx + x, t.hero.ty + y) && !t.exp.unitAt(t.hero.tx + x, t.hero.ty + y));
  t.hero.moveTo(t.hero.tx + free[0], t.hero.ty + free[1]);
  const x0 = t.hero.tx, y0 = t.hero.ty;
  pass(t);
  assert.equal(t.c.strikes().length, 0, `${id}：次のターンに終わる`);
  assert.equal(t.run.hero.mp, mp0, `${id}：よければ、我慢は減らない`);
  assert.deepEqual([t.hero.tx, t.hero.ty], [x0, y0], `${id}：よければ、動かされない`);
  assert.ok(!t.c.bound && !t.c.conditions.has('charmed'), `${id}：よければ、何も付かない`);
  assert.equal(t.c.girlOtherAct(t.e), false, `${id}：終わったら、また動ける`);
  // 当たると、我慢が減る
  const u = sigScene(id), mp1 = u.run.hero.mp;
  withRandom(0.5, () => pass(u));
  assert.ok(u.run.hero.mp < mp1, `${id}：当たると、我慢が減る`);
  assert.equal(u.c.strikes().length, 0);
  assert.ok(D, id);
}
console.log('看板 ok');

// ---- ご奉仕メイドちゃん ----
{
  // 帰りましょう：来た道を、3 マスもどされる。前へ 1 歩でも、外れる。もどった道は、もう覚えていない
  const t = setup(), id = 'maidAlly', e = girl(t, id, 7, 0);
  walk(t, 1, 0, 5);   // (20,20) → (25,20)
  const list = cast(t, e);
  assert.deepEqual(list[0].tiles.map((q) => q.x).sort(), [22, 23, 24, 25], '来た道が、いまのマスから 3 マスぶん光る');
  pass(t);
  assert.deepEqual([t.hero.tx, t.hero.ty], [22, 20], '来た道を、3 マスもどされる');
  assert.equal(chebyshev(e.tx, e.ty, 22, 20), 1, '手を引く子も、となりへ来る');
  assert.ok(spoke(t, id, 'home'));
  assert.equal(t.c.heroTrail.list.length, 2, 'もどったぶん、道は短くなる');
  pass(t); assert.equal(cast(t, e)[0].tiles.length, 3, '残りの道は、2 マス');
  walk(t, 1, 0, 1); pass(t);
  assert.deepEqual([t.hero.tx, t.hero.ty], [23, 20], '前へ進めば、外れる');
  assert.ok(spoke(t, id, 'homeMiss'));
  const s = setup(), f = girl(s, id, 1, 0);
  assert.equal(kitCall(s, id, 'strikeReady', f), false, '来た道が無ければ、使わない');
}
{
  // 来た道の上に、あとから物が立ったら（蜜室の置き物など）、その手前まで。床が光ったあとに立っても、中へは連れていかない
  const t = setup(), id = 'maidAlly', e = girl(t, id, 7, 0), block = (x) => { t.map.tiles[20 * t.map.w + x] = TILE.WALL; };
  walk(t, 1, 0, 5);
  block(22);
  assert.deepEqual(cast(t, e)[0].tiles.map((q) => q.x).sort(), [23, 24, 25], '光るのは、いま通れる所まで');
  block(23);
  pass(t);
  assert.deepEqual([t.hero.tx, t.hero.ty], [24, 20], '立った物の、手前で止まる');
  assert.equal(kitCall(t, id, 'strikeReady', e), false, '道がふさがっていれば、使わない');
}
{
  // やきもち：近くで、ほかの子に触れられると、吸う量が増える。上書きで晴れる。触れない技・遠くでは、やかない
  const t = setup(), id = 'maidAlly', e = girl(t, id, 3, 0), o = girl(t, 'jitoMaid', 1, 0);
  assert.equal(kitCall(t, id, 'drainMul', e), 1);
  t.c.girlOtherHit(o, { skillId: 'maidReport', total: { mp: 0, exp: 0 } });
  assert.equal(kitCall(t, id, 'drainMul', e), 1, '何も減らない技では、やかない');
  t.c.girlOtherHit(o, hitOf('maidKnee'));
  assert.equal(kitCall(t, id, 'drainMul', e), C(id).jealousMul, 'ほかの子に触れられて、むくれる');
  assert.ok(texts(t).includes('むぅ……') && spoke(t, id, 'jealous'), '見て分かる');
  assert.ok(weightOf(t, e, 'mdaBig', 1) > 1, '上書きしたがる');
  kitCall(t, id, 'skillHit', e, hitOf('mdaBig'));
  assert.equal(kitCall(t, id, 'drainMul', e), 1, '上書きして、晴れる');
  t.c.girlOtherHit(o, hitOf('maidKnee')); t.exp.turnCount += C(id).jealousTurns + 1;
  assert.equal(kitCall(t, id, 'drainMul', e), 1, '時間でも、晴れる');
  const s = setup(), f = girl(s, id, C(id).jealousR + 1, 0);
  s.c.girlOtherHit(girl(s, 'jitoMaid', 1, 0), hitOf('maidKnee'));
  assert.equal(kitCall(s, id, 'drainMul', f), 1, '遠くでは、気づかない');
}
{
  // ベルとだーれだ：ほかの子が、歩いて寄ってくる。呼べる子がいなければ、鳴らさない
  const t = setup(), id = 'maidAlly', e = girl(t, id, 3, 0);
  assert.equal(weightOf(t, e, 'mdaBell', 3), 0, '呼べる子がいない');
  const a = girl(t, 'jitoMaid', 6, 0), b = girl(t, 'brattyMaid', 0, 6), far = girl(t, 'skirtMaid', -8, -8);
  assert.equal(weightOf(t, e, 'mdaBell', 3), 1);
  kitCall(t, id, 'skillHit', e, { skillId: 'mdaBell' });
  assert.equal(chebyshev(a.tx, a.ty, 20, 20), 6 - C(id).bellSteps, `${C(id).bellSteps} 歩寄ってくる`);
  assert.equal(chebyshev(b.tx, b.ty, 20, 20), 6 - C(id).bellSteps);
  assert.deepEqual([far.tx, far.ty], [12, 12], '遠い子には、聞こえない');
  kitCall(t, id, 'skillHit', e, hitOf('mdaBlind'));
  assert.ok(t.c.conditions.has('dreamFog') && spoke(t, id, 'blind'), '目をふさがれる');
}
{
  // フルコース：乗るたびに、次のお世話へ。断れば進まない。5 つめで、来た道をもどされて、また 1 品めから
  const t = setup(), id = 'maidAlly', M = (k) => t.c.meter(`${id}.${k}`);
  const e = girl(t, id, 6, 0);
  walk(t, 1, 0, 5);
  noTo(t, e);
  assert.equal(M('course'), 0, '断れば、進まない');
  assert.ok(spoke(t, id, 'waver'), 'ためらいを、代わりに言う');
  const den = [t.run.expDensity ?? 0];
  for (const [n, key] of [[1, 'feed'], [2, 'ear'], [3, 'lap'], [4, 'sleep'], [5, 'forever']]) {
    t.said.length = 0;
    yesTo(t, e);
    assert.equal(M('course'), n);
    assert.ok(spoke(t, id, key), `${n} 品め：${key}`);
    den.push(t.run.expDensity ?? 0);
    if (key === 'ear') assert.ok(t.c.conditions.has('limp'), 'お耳：力が抜ける');
    if (key === 'sleep') { assert.ok(t.c.bound, '添い寝：抱っこ'); t.c.releaseBound?.('test'); t.c.bound = null; }
  }
  assert.ok(den.every((d, i) => !i || d >= den[i - 1]) && den.at(-1) > den[0], '受けるほど、濃くなる');
  assert.ok(texts(t).some((x) => x?.includes('ずっと、おそばに（5／5）')), '段の名前が、頭の上に出る');
  assert.deepEqual([t.hero.tx, t.hero.ty], [22, 20], '最後の品は、そのまま帰り道');
  yesTo(t, e);
  assert.equal(M('course'), 1, 'また、1 品めから');
}
console.log('ご奉仕メイドちゃん ok');

// ---- おっぱいギャルちゃん ----
{
  // 感度の魔法：当たるたびに 1 段。3 段めで、全身びんかん（吸われやすい）になって、また 1 段めから
  const t = setup(), id = 'gyaruAlly', e = girl(t, id, 2, 0), S = () => t.c.meter(`${id}.sense`);
  kitCall(t, id, 'skillHit', e, hitOf('gyaMagic')); assert.equal(S(), 1);
  assert.equal(weightOf(t, e, 'gyaMagic', 2), 1);
  kitCall(t, id, 'skillHit', e, hitOf('gyaMagic')); assert.equal(S(), 2);
  assert.ok(t.c.conditions.has('gazeLocked') && spoke(t, id, 'ears'), '2 段め：耳');
  assert.ok(weightOf(t, e, 'gyaMagic', 2) > 1, 'あと 1 段で、仕上げたがる');
  kitCall(t, id, 'skillHit', e, hitOf('gyaMagic')); assert.equal(S(), 0, '3 段めのあとは、また 1 段めから');
  assert.ok(t.c.conditions.has('weakExposed') && spoke(t, id, 'all') && texts(t).includes('全身びんかん！'));
  // 受けちゃえ♡：近くで、ほかの子の誘いに乗ると、感度が 1 段。断れば、何も起きない。誘いでない技・遠くでも、起きない
  const o = girl(t, 'kissBunny', 1, 1), ask = ENEMIES_BY_ID.kissBunny.choiceSkill;
  t.c.girlOtherHit(o, hitOf(ENEMIES_BY_ID.kissBunny.normalSkill)); assert.equal(S(), 0, '誘いでない技');
  t.c.girlOtherHit(o, hitOf(ask, { ctx: { choiceAnswer: 'resist' } })); assert.equal(S(), 0, '断った誘い');
  t.c.girlOtherHit(o, hitOf(ask)); assert.equal(S(), 1, '乗った誘い');
  assert.ok(texts(t).includes('受けちゃえ♡') && spoke(t, id, 'urge'));
  const w = [{ skillId: ask, weight: 1 }, { skillId: 'x', weight: 1 }];
  t.c.girlAllyWeights(o, w, 1);
  assert.ok(w[0].weight > 1 && w[1].weight === 1, 'そばの子は、誘いたがる');
  e.moveTo(20 + C(id).urgeR + 1, 20);
  t.c.girlOtherHit(o, hitOf(ask)); assert.equal(S(), 1, '遠くでは、そそのかさない');
}
{
  // じゃんけん：かならず負けて、引き寄せられて、感度が上がる。断れば、何も起きない
  const t = setup(), id = 'gyaruAlly', e = girl(t, id, 4, 0), S = () => t.c.meter(`${id}.sense`);
  noTo(t, e); assert.equal(S(), 0); assert.equal(t.hero.tx, 20);
  yesTo(t, e);
  assert.ok(texts(t).includes('じゃんけん……負け！') && spoke(t, id, 'cheat'));
  assert.equal(S(), 1); assert.ok(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) < 4, '引き寄せられる');
}
{
  // はい、チーズ：主人公は、枠のふちにいる。写ると、近くの子が元気になって、しばらく多く吸う
  const t = setup(), id = 'gyaruAlly', e = girl(t, id, 3, 0), o = girl(t, 'kissBunny', 0, -2), far = girl(t, 'kissBunny', 0, 12);
  const tiles = cast(t, e)[0].tiles;
  assert.equal(tiles.length, 9);
  assert.ok(at(tiles, o.tx, o.ty), '見物の子がいるほうへ、枠が広がる');
  assert.ok(!at(tiles, 20, 21) && !at(tiles, 19, 21) && !at(tiles, 21, 21), 'うしろへ 1 歩で、外');
  const before = t.c.girlUnitMul(o);
  withRandom(0.5, () => pass(t));
  assert.ok(spoke(t, id, 'photo') && t.c.girlUnitMul(o) > before && t.c.girlUnitMul(e) > 1, '見た子が、元気になる');
  assert.equal(t.c.girlUnitMul(far), 1, '遠くの子は、見ていない');
  t.exp.turnCount += C(id).photoTurns + 1;
  assert.equal(t.c.girlUnitMul(o), before, '時間で切れる');
}
{
  // ハート目：見とれているあいだに、ほかの子が 2 歩近づく
  const t = setup(), id = 'gyaruAlly', e = girl(t, id, 3, 0), o = girl(t, 'kissBunny', 0, 5);
  kitCall(t, id, 'skillHit', e, hitOf('gyaHeart'));
  assert.ok(t.c.conditions.has('gazeLocked') && spoke(t, id, 'heart'));
  assert.equal(chebyshev(o.tx, o.ty, 20, 20), 5 - C(id).heartSteps);
}
console.log('おっぱいギャルちゃん ok');

// ---- 黒チャイナのおねえさん ----
{
  // 足払い：となりにいるときだけ。ころぶと、1 ターン動けず、近くの子が寄ってくる
  const t = setup(), id = 'chinaAlly', e = girl(t, id, 1, 0), o = girl(t, 'pandaMaid', 0, 5);
  assert.equal(kitCall(t, id, 'strikeReady', girl(t, id, 3, 3)), false, 'となりにいなければ、使わない');
  assert.equal(cast(t, e)[0].tiles.length, 8, 'まわり 1 マス');
  withRandom(0.5, () => pass(t));
  assert.ok(t.c.conditions.has('charmed'), 'ころぶ：動けない');
  assert.ok(spoke(t, id, 'sweep'));
  assert.equal(chebyshev(o.tx, o.ty, 20, 20), 5 - C(id).sweepSteps, '寄ってくる');
}
{
  // ほぐす：力が抜けているあいだ、よく効く
  const t = setup(), id = 'chinaAlly', e = girl(t, id, 1, 0);
  assert.equal(kitCall(t, id, 'drainMul', e), 1);
  kitCall(t, id, 'skillHit', e, hitOf('chnTsubo'));
  assert.ok(t.c.conditions.has('limp') && t.c.conditions.has('handLed') && spoke(t, id, 'limp'));
  assert.equal(kitCall(t, id, 'drainMul', e), C(id).looseMul);
  assert.ok(weightOf(t, e, 'chnBig', 1) > 1 && weightOf(t, e, 'chnTsubo', 1) < 1, 'ほぐれたら、仕上げに');
}
{
  // 気の吸い出し：近くの、いちばん弱っている子へ渡す。だれもいなければ、自分が治る
  const t = setup(), id = 'chinaAlly', e = girl(t, id, 1, 0), a = girl(t, 'pandaMaid', 3, 1), b = girl(t, 'yuFox', 3, -1);
  a.hp = a.maxHp * 0.9; b.hp = b.maxHp * 0.4; const hp = [a.hp, b.hp, e.hp];
  kitCall(t, id, 'skillHit', e, hitOf('chnQi'));
  assert.ok(b.hp > hp[1] && a.hp === hp[0] && e.hp === hp[2], '弱っている子が、治る');
  assert.ok(t.c.girlUnitMul(b) > t.c.girlUnitMul(a) && spoke(t, id, 'qi'), '元気になる');
  const s = setup(), f = girl(s, id, 1, 0), hp0 = f.hp;
  kitCall(s, id, 'skillHit', f, hitOf('chnQi'));
  assert.ok(f.hp > hp0, 'ひとりなら、自分');
}
{
  // マッサージ：乗るたびに、次のツボへ。最後は、骨抜き
  const t = setup(), id = 'chinaAlly', e = girl(t, id, 1, 0), has = (s) => t.c.conditions.has(s);
  noTo(t, e); assert.equal(t.c.meter(`${id}.course`), 0);
  for (const [n, key, ok] of [[1, 'shoulder', () => has('handLed')], [2, 'point', () => has('limp')], [3, 'foot', () => has('footTamed')], [4, 'body', () => t.c.bound], [5, 'boneless', () => has('weakExposed')]]) {
    yesTo(t, e);
    assert.ok(t.c.meter(`${id}.course`) === n && spoke(t, id, key) && ok(), `${n} つめ：${key}`);
    t.c.bound = null;
  }
  yesTo(t, e); assert.equal(t.c.meter(`${id}.course`), 1, 'また、肩から');
}
console.log('黒チャイナのおねえさん ok');

// ---- 恋人ねこちゃん ----
{
  // さみしい鈴：離れていると光る。当たると引き寄せられる。近づけば外れて、よろこぶ
  const t = setup(), id = 'loverAlly', e = girl(t, id, 5, 0);
  assert.equal(kitCall(t, id, 'strikeReady', girl(t, id, 1, 1)), false, 'となりにいれば、使わない');
  const tiles = cast(t, e)[0].tiles;
  assert.ok(at(tiles, 19, 20) && !at(tiles, 21, 20) && !at(tiles, 21, 19), '離れているほうだけ、光る');
  withRandom(0.5, () => pass(t));
  assert.equal(t.hero.tx, 20 + C(id).bellPull, `${C(id).bellPull} マス、引き寄せられる`);
  assert.ok(spoke(t, id, 'bell'));
  const s = setup(), f = girl(s, id, 4, 0);
  cast(s, f); s.hero.moveTo(21, 21); pass(s);
  assert.ok(spoke(s, id, 'near') && s.hero.tx === 21, '自分から近づくと、よろこぶ（引き寄せられない）');
}
{
  // 泥棒猫：となりの仲間を追い払って、そこへ入る。仲間の穢れが増える。となりがあいていれば、使わない
  const t = setup({ join: ['priest'] }), id = 'loverAlly', p = t.exp.units.find((u) => u.adv?.companion === 'priest');
  assert.ok(p, '仲間がいる');
  p.moveTo(21, 20);
  const e = girl(t, id, 4, 0), k0 = t.save.persistent.companions.priest.kegare ?? 0;
  assert.ok(weightOf(t, e, 'lvrShoo', 4) > 1, 'となりに、だれかいる');
  kitCall(t, id, 'skillHit', e, { skillId: 'lvrShoo' });
  assert.deepEqual([e.tx, e.ty], [21, 20], '自分が、そこへ入る');
  assert.ok(chebyshev(p.tx, p.ty, 20, 20) >= 2, '仲間は、離される');
  assert.equal((t.save.persistent.companions.priest.kegare ?? 0) - k0, C(id).shooKegare, '仲間の穢れ');
  assert.ok(spoke(t, id, 'shoo'));
  assert.equal(weightOf(t, e, 'lvrShoo', 1), 0, 'もう、となりにいる');
  // 仲間がいなければ、ほかの女の子。看板を構えている子・おなじ恋人ねこちゃんは、どかさない
  const s = setup(), f = girl(s, id, 4, 0), o = girl(s, 'pandaMaid', 1, 0);
  kitCall(s, id, 'skillHit', f, { skillId: 'lvrShoo' });
  assert.ok(f.tx === 21 && chebyshev(o.tx, o.ty, 20, 20) >= 2, 'ほかの女の子も、どかす');
  const u = setup(), g = girl(u, id, 4, 0);
  assert.equal(weightOf(u, g, 'lvrShoo', 4), 0, 'となりがあいていれば、使わない');
  girl(u, id, 1, 0);
  assert.equal(weightOf(u, g, 'lvrShoo', 4), 0, 'おなじ子は、どかさない');
}
{
  // やきもち：3 つまでたまって、次の「うしろからぎゅー」が、そのぶん抜け出しにくい
  const need = (n) => {
    const t = setup(), id = 'loverAlly', e = girl(t, id, 1, 0), o = girl(t, 'pandaMaid', 0, 1);
    for (let i = 0; i < n; i++) t.c.girlOtherHit(o, hitOf('pdPunch'));
    const had = e.jealousN ?? 0;
    withRandom(0.5, () => t.c.startBound(e, 'lvrHug'));
    assert.ok(t.c.bound, '抱きしめる');
    return { had, left: e.jealousN ?? 0, mul: t.c.bound.styleEscapeMul ?? 1, said: spoke(t, id, 'jealous') };
  };
  const [a, b, c] = [need(0), need(2), need(5)];
  assert.deepEqual([a.had, b.had, c.had], [0, 2, C('loverAlly').jealousMax], '3 つまで');
  assert.ok(a.mul < b.mul && b.mul < c.mul, `たまったぶん、抜け出しにくい（${a.mul}・${b.mul}・${c.mul}）`);
  assert.ok(!b.left && !c.left && b.said, '抱きしめたら、おさまる');
}
{
  // 恋人の段：手つなぎ → 腕組み → ちゅー → 「すき」 → 恋人宣言
  const t = setup({ join: ['priest'] }), id = 'loverAlly', p = t.exp.units.find((u) => u.adv?.companion === 'priest');
  p.moveTo(18, 18);
  const e = girl(t, id, 1, 0), P = () => t.save.persistent, w = (k) => weakPct(P(), k), kg = () => P().companions.priest.kegare ?? 0;
  noTo(t, e); assert.equal(t.c.meter(`${id}.stage`), 0);
  const seen = [];
  for (const [n, key] of [[1, 'hand'], [2, 'arm'], [3, 'chu'], [4, 'confess'], [5, 'vow']]) {
    const b0 = w('bust'), m0 = w('mouth'), k0 = kg();
    yesTo(t, e);
    assert.ok(t.c.meter(`${id}.stage`) === n && spoke(t, id, key), `${n} つめ：${key}`);
    seen.push([w('bust') - b0, w('mouth') - m0]);
    if (key === 'confess') assert.ok(kg() - k0 >= C(id).shooKegare, '「すき」を、仲間が聞いている（負けを選んだのを見たぶんも、足される）');
    if (key === 'vow') assert.ok(t.c.bound, '恋人宣言：抱きしめられる');
  }
  assert.ok(seen[1][0] > 0 && seen[2][1] > 0, '腕組みで胸に、ちゅーで唇に弱くなる');
  // 首すじの跡：唇に弱くなる
  t.c.bound = null;
  const m1 = w('mouth');
  kitCall(t, id, 'skillHit', e, hitOf('lvrAlt'));
  assert.ok(w('mouth') > m1 && spoke(t, id, 'mark'));
}
console.log('恋人ねこちゃん ok');

// ---- ウェブ：固有のノードで、しくみの数値が育つ。動かされるマスは、育っても 3 まで。育ちきっても、看板は 1 歩でよけられる ----
{
  const t = setup();
  for (const id of FOUR_IDS) {
    const before = { ...kitOf(t.c, id) };
    addTreePoints(t.save.persistent, id, { charm: 400, cruel: 400, tease: 400 }, B);
    const after = kitOf(t.c, id), grown = Object.keys(after).filter((k) => after[k] !== before[k]);
    assert.ok(grown.length >= 3, `${id}：しくみの数値が育つ（${grown.join('・')}）`);
    for (const k of grown) assert.ok(after[k] > before[k], `${id}：${k} は、増える`);
    for (const k of ['wayLen', 'bellPull']) if (before[k]) assert.ok(after[k] <= 3, `${id}：動かされるのは、3 マスまで`);
  }
  // よく育った鈴は、遠くまで届く（使えるマスも、いっしょにのびる）
  const e = girl(t, 'loverAlly', kitOf(t.c, 'loverAlly').bellLen, 0);
  assert.ok(kitOf(t.c, 'loverAlly').bellLen > C('loverAlly').bellLen && kitCall(t, 'loverAlly', 'sigRange', e, 'lvrSig') === kitOf(t.c, 'loverAlly').bellLen);
  assert.ok(kitCall(t, 'loverAlly', 'strikeReady', e), '届くマスのはしでも、使える');
  const tiles = cast(t, e)[0].tiles;
  assert.ok(at(tiles, 19, 20) && at(tiles, 19, 21) && !at(tiles, 21, 19), '離れても外れない・近づけば外れる');
}
console.log('ウェブ ok');

// ---- 4 人といっしょに、本物のターンを続ける：例外が出ない・同じマスに重ならない・歩けない所に入らない・いろいろな技を使う ----
for (const id of FOUR_IDS) {
  const used = new Set(), pal = { maidAlly: 'jitoMaid', gyaruAlly: 'kissBunny', chinaAlly: 'pandaMaid', loverAlly: 'yuFox' }[id];
  // 2 場面。くじの運で技がかたよったときは、4 つ使うまで場面を足す（どうしても使えない技があれば、8 場面でも足りずに落ちる）
  for (let scene = 0; scene < 2 || (used.size < 4 && scene < 8); scene++) {
    const t = setup({ join: id === 'loverAlly' ? ['priest'] : [] }), { exp, c, hero, map } = t, timers = [];
    c.later = (sec, fn) => timers.push({ sec, fn });   // 待ちは、時間で進める（その場で呼ぶと、「空くまで待つ」処理がくり返しになる）
    const run = (sec) => {
      for (let s = 0; s < sec; s += 0.1) {
        for (const q of timers.splice(0)) { q.sec -= 0.1; if (q.sec <= 0) q.fn(); else timers.push(q); }
        c.director.update(0.1); c.stage.update(0.1); c.bonds.update(0.1); exp.enemyPhase?.pump?.();
      }
    };
    girl(t, id, 4, 0); girl(t, pal, -4, 2); girl(t, id, 0, 5);
    for (const name of ['useSkill', 'castSetup', 'startBound']) { const f = c[name].bind(c); c[name] = (e, sk, ...a) => { if (e?.speciesId === id) used.add(sk); return f(e, sk, ...a); }; }
    for (let i = 0; i < 60 && !c.defeated; i++) {
      t.run.hero.mp = t.run.hero.maxMp;
      const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][Math.floor(i / 5) % 4];
      if (i % 3 && !c.bound && exp.walk(hero.tx + dx, hero.ty + dy) && !exp.unitAt(hero.tx + dx, hero.ty + dy)) { hero.moveTo(hero.tx + dx, hero.ty + dy); c.girlEach('heroStep', hero.tx, hero.ty); }
      exp.doWait();
      run(3);
      if (c.bound) { c.bound = null; for (const u of exp.units) u.binding = null; }
      for (const u of exp.units) assert.ok(map.isWalkable(u.tx, u.ty), `${id}：${u.speciesId ?? u.kind} が、歩けない所にいる`);
      const cells = exp.units.map((u) => `${u.tx},${u.ty}`);
      assert.equal(new Set(cells).size, cells.length, `${id}：同じマスに 2 人いる（${i} ターンめ）`);
    }
  }
  if (process.env.SHOW) console.log(id, [...used].join('・'));
  assert.ok(used.size >= 4, `${id}：いろいろな技を使う（${[...used].join('・')}）`);
}
console.log('4 人の敵（ご奉仕メイドちゃん・おっぱいギャルちゃん・黒チャイナのおねえさん・恋人ねこちゃん） ok');
process.exit(0);
