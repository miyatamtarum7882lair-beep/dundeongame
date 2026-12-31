// File: tools/test-lagoon-girls.mjs
// 2026-12-30：花ひらく水の都の 15 人（data/lagoonGirls.js・battle/combatLagoon.js・battle/girls/lagoon/）
//   登録・技の表・台詞・借りている絵。看板の攻めは、どれも「1 ターン前に光る・1 歩でよけられる（または叩けば止まる）・終わると何も残らない」。
//   それぞれの性質（ワゴン・くぐる・寝ぼけ・粉・宝石・紅の跡・採寸・おめかし・塗りたての爪・出航・薔薇・リボン・通せんぼ・飛びつき・手まねき）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { plainFloor } from './testFixtures.mjs';
import { Exploration } from '../src/dungeon/exploration.js';
import { DECO, TILE } from '../src/dungeon/tiles.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { LAGOON_IDS, LAGOON_TABLE, LAGOON_ENEMY, LAGOON_SIG_SETUP, LAGOON_GIRL_CFG, LAGOON_ART } from '../src/data/lagoonGirls.js';
import { LAGOON_DIALOGUE_SPEC, LAGOON_MID } from '../src/data/dialogue/lagoon.js';
import { LAGOON_SHORE, LAGOON_BRIDGE } from '../src/data/lagoonCast.js';
import { LAGOON_KITS } from '../src/battle/girls/lagoon/index.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { stage5Skills, GIRL5_TABLE } from '../src/data/stage5Girls.js';
import { STAGE5_DIALOGUE } from '../src/data/dialogue/stage5.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { GIRL_LOOKS } from '../src/data/girlLooks.js';
import { STYLE_OF, ENEMY_STYLES } from '../src/data/enemyStyles.js';
import { girlDomainOf } from '../src/data/girlDomains.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const sigOf = (id) => LAGOON_TABLE[id].skills.find((s) => s[3] === 'sig')[0];
const K = (id) => LAGOON_GIRL_CFG[id].kit;

/** 平らな広い所（柱・段・橋・置き物なし） */
function setup({ w = 41 } = {}) {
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
  Object.assign(exp, { pickups: [], floorTraps: [], traps: [], hazards: [], specialTiles: [], terrain: [], strikes: [], barriers: [], waveQueue: [], halls: [], district: null, brothel: null, night: null });   // halls（大広間の待ち伏せ）が残っていると、押された先で我慢が戻る・だれかが来る
  m.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  exp.hero.moveTo(20, 20);
  exp.refresh();
  return { save, exp, c, hero: exp.hero, map: m, run: save.currentRun };
}
const girl = (t, id, dx = 1, dy = 0) => { const u = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); u.noticed = true; return u; };
const cast = (t, e, id = sigOf(e.speciesId)) => { t.c.castSetup(e, id); return t.c.strikes().filter((k) => k.owner === e.id); };
/** 主人公が 1 回動いて、敵の番が終わったところまで（予告が進む） */
const pass = (t, n = 1) => { for (let i = 0; i < n; i++) { t.exp.turnCount += 1; t.c.sigTurn(); } };
const at = (list, x, y) => list.some((q) => q.x === x && q.y === y);

// ---- 登録：15 人とも、敵・技・台詞・しくみ・数値・見た目・蜜室 ----
{
  assert.equal(LAGOON_IDS.length, 15);
  assert.deepEqual([...LAGOON_SHORE, ...LAGOON_BRIDGE].sort(), [...LAGOON_IDS].sort(), '岸の子と橋の子で、15 人');
  const skillIds = new Set(), others = new Set(Object.entries(GIRL5_TABLE).filter(([id]) => !LAGOON_IDS.includes(id)).flatMap(([, d]) => d.skills.map((s) => s[0])));
  const names = new Set();
  for (const id of LAGOON_IDS) {
    const def = ENEMIES_BY_ID[id], D = STAGE5_DIALOGUE[id], sk = stage5Skills(id), sig = sigOf(id);
    assert.ok(def && def.stage === 8 && def.name === LAGOON_ENEMY[id][0], `${id}：敵の一覧（水の都）`);
    assert.ok(def.name.length <= 13 && !names.has(def.name), `${id}：名前`); names.add(def.name);
    for (const s of LAGOON_TABLE[id].skills) { assert.ok(!skillIds.has(s[0]) && !others.has(s[0]), `${s[0]}：技の ID は、ほかと重ならない`); skillIds.add(s[0]); assert.ok(SKILL_DEFS[s[0]], `${s[0]}：技の定義`); }
    assert.ok(sk.normalSkill && sk.bindSkills.length && sk.choiceSkill && sk.skills.includes(sig), `${id}：通常・拘束・誘い・看板`);
    const st = SKILL_DEFS[sig].setup;
    assert.ok(st?.kind === 'strike' && st.pattern === 'kit' && st.delay === 1 && st.hint, `${sig}：1 ターン前に光る床の予告`);
    assert.ok(GIRL_KITS[id] === LAGOON_KITS[id] && LAGOON_KITS[id].id === id, `${id}：しくみ`);
    for (const k of ['skillHit', 'choice', 'killed', 'weights', 'strikeTiles']) assert.equal(typeof LAGOON_KITS[id][k], 'function', `${id}：${k}`);
    // 絵：2 つの髪型とも、自分の絵が、全部の動きぶんある（2026-12-31 に、借りるのをやめた）
    assert.ok(!LAGOON_ART[id] && GIRL_LOOKS[id].styles.length === 2, `${id}：自分の絵`);
    for (const { id: h } of GIRL_LOOKS[id].styles) { const { tags } = JSON.parse(fs.readFileSync(new URL(`../public/assets/sprites/${id}.${h}.json`, import.meta.url), 'utf8')); for (const t of ['idle', 'walk_down', 'walk_up', 'walk_side', 'walk_diag_down', 'walk_diag_up', 'attack_down', 'attack_side', 'attack_up', 'bind_down', 'bind_side', 'bind_up', 'charm', 'beg', 'hit', 'down', 'skill_tell', 'skill_signature']) assert.ok(tags[t], `${id}.${h}：${t} の絵`); }
    assert.ok(ENEMY_STYLES[STYLE_OF[id]], `${id}：戦い方`);
    assert.ok(girlDomainOf(id)?.name, `${id}：蜜室`);
    // 台詞：呼ぶ台詞が、ぜんぶある・同じ言葉を 2 回使わない・長すぎない
    const src = LAGOON_KITS[id] && Object.values(LAGOON_KITS[id]).filter((f) => typeof f === 'function').map(String).join('\n');
    for (const [, key] of src.matchAll(/say\([^,]+,\s*e,\s*'(\w+)'\)/g)) assert.ok(D.sys?.[key]?.length, `${id}：台詞 sys.${key}`);
    if (/breakSig/.test(src)) assert.ok(D.sys.broken?.length, `${id}：止められたときの台詞`);
    assert.ok(D.sys.waver.length >= 3, `${id}：ためらいの台詞`);
    const all = JSON.stringify([LAGOON_DIALOGUE_SPEC[id], LAGOON_MID[id]]).match(/"([^"]{4,})"/g);
    assert.equal(new Set(all).size, all.length, `${id}：同じ台詞が 2 つある：${all.filter((x, i) => all.indexOf(x) !== i)}`);
    for (const x of all) assert.ok(x.length <= 48, `${id}：台詞が長い：${x}`);
  }
  assert.deepEqual(Object.keys(LAGOON_SIG_SETUP).sort(), LAGOON_IDS.map(sigOf).sort());
}

// ---- 看板の攻めは、どこに立っていても、1 歩でよけられる（または、叩けば止まる）。光っているあいだ、その子は動かない ----
const MARK = ['windupLady', 'ferryCaptain', 'wrapBunny'];   // 主人公には当たらない合図
{
  const t = setup(), { hero, map, c } = t;
  for (const id of LAGOON_IDS) {
    const kit = LAGOON_KITS[id], stop = /breakSig/.test(String(kit.damaged));
    let seen = 0;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) for (const dir of [{ dx: 1, dy: 0 }, { dx: 0, dy: -1 }, { dx: -1, dy: 1 }]) {
      if (!dx && !dy) continue;
      t.exp.units = [hero]; t.exp.strikes = []; t.exp.terrain = [];
      const e = girl(t, id, dx, dy);
      hero.setDir?.(dir.dx, dir.dy); hero.dir = { ...dir };
      if (id === 'roseWitch') e.roses = 5;
      if (kit.strikeReady && kit.strikeReady.call(c, e) === false) continue;
      const tiles = kit.strikeTiles.call(c, e).filter((q) => map.isWalkable(q.x, q.y));
      if (!tiles.length) continue;
      seen += 1;
      if (MARK.includes(id)) { assert.ok(!at(tiles, hero.tx, hero.ty), `${id}：主人公のマスは光らない`); continue; }
      const out = [];
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if ((x || y) && !at(tiles, hero.tx + x, hero.ty + y) && !(e.tx === hero.tx + x && e.ty === hero.ty + y)) out.push([x, y]);
      assert.ok(out.length >= 2 || (stop && chebyshev(dx, dy, 0, 0) <= 1), `${id}（${dx}, ${dy}）：1 歩でよけられる所がある（${out.length}）。無いのは、となりにいて、叩けば止まるときだけ`);
      assert.ok(at(tiles, hero.tx, hero.ty), `${id}（${dx}, ${dy}）：主人公のマスが光る`);
    }
    if (id !== 'windupLady' && id !== 'ferryCaptain') assert.ok(seen > 0, `${id}：使える場面がある`);
    if (stop) assert.ok(STAGE5_DIALOGUE[id].sys.broken.length, id);
  }
}
{
  // 実際に光る → 光っているあいだは動かない → 1 歩ずれれば外れる → 何も残らない
  for (const id of LAGOON_IDS.filter((x) => !MARK.includes(x) && x !== 'shoeCat')) {
    const t = setup(), e = girl(t, id, id === 'flowerWolf' || id === 'jewelSeer' ? 3 : 1, 0);
    const list = cast(t, e);
    assert.equal(list.length, 1, `${id}：看板が光る`);
    assert.ok(at(list[0].tiles, t.hero.tx, t.hero.ty), `${id}：主人公のマスも光る`);
    assert.ok(t.c.girlOtherAct(e), `${id}：光っているあいだは、動かない`);
    const mp0 = t.run.hero.mp;
    const free = [[0, 1], [0, -1], [-1, 0], [-1, 1], [-1, -1], [1, 1], [1, -1]].find(([x, y]) => !at(list[0].tiles, t.hero.tx + x, t.hero.ty + y));
    t.hero.moveTo(t.hero.tx + free[0], t.hero.ty + free[1]);
    pass(t);
    assert.equal(t.c.strikes().length, 0, `${id}：次のターンに終わる`);
    assert.equal(t.run.hero.mp, mp0, `${id}：よければ、我慢は減らない`);
    assert.ok(!t.c.bound, `${id}：よければ、捕まらない`);
    assert.equal(t.c.girlOtherAct(e), false, `${id}：終わったら、また動ける`);
  }
}
{
  // 当たると、我慢が減る（当たる子ぜんぶ）
  for (const id of LAGOON_IDS.filter((x) => !MARK.includes(x))) {
    const t = setup(), e = girl(t, id, id === 'flowerWolf' || id === 'jewelSeer' ? 3 : 1, 0);
    assert.equal(cast(t, e).length, 1, `${id}：看板が光る`);
    const mp0 = t.run.hero.mp;
    withRandom(0.5, () => pass(t));
    assert.ok(t.run.hero.mp < mp0 || t.c.bound, `${id}：当たると、我慢が減る`);
    assert.equal(t.c.strikes().length, 0);
  }
}
{
  // 叩けば止まる子：主人公が叩くと、光が消えて、1 ターンの隙
  for (const id of ['beddingOnee', 'nailArtist', 'parasolSuccubus', 'shoeCat', 'powderImp', 'railingGal']) {
    const t = setup(), e = girl(t, id, 1, 0);
    assert.equal(cast(t, e).length, 1);
    withRandom(0.99, () => t.c.heroAttack(e, { noTouch: true }));
    assert.equal(t.c.strikes().length, 0, `${id}：叩くと、看板が止まる`);
    assert.ok(e.hp <= 0 || e.stunTurns >= 1, `${id}：1 ターンの隙`);
  }
}

// ---- 1 菓子舟のバニー：ワゴンごしは半分。すべらせたあとは、前からも通る ----
{
  const t = setup(), e = girl(t, 'sweetsBunny', 1, 0), kit = LAGOON_KITS.sweetsBunny;
  e.setDir(-1, 0);
  assert.equal(kit.defendSelf.call(t.c, e)?.mul, K('sweetsBunny').cartMul, '前からは、ワゴンごし');
  e.setDir(1, 0);
  assert.equal(kit.defendSelf.call(t.c, e), null, 'うしろからは、ふつうに通る');
  e.setDir(-1, 0);
  const den0 = t.run.expDensity ?? 0, x0 = t.hero.tx;
  cast(t, e); pass(t);
  assert.ok((t.run.expDensity ?? 0) > den0, 'ワゴンに当たると、濃くなる');
  assert.equal(t.hero.tx, x0 - 1, '1 マス押される');
  assert.equal(kit.defendSelf.call(t.c, e), null, 'ワゴンが戻るまでは、前からも通る');
  assert.equal(kit.strikeReady.call(t.c, e), false, '戻るまでは、もう一度は使えない');
  t.exp.turnCount += K('sweetsBunny').cartBack + 2;
  assert.ok(kit.strikeReady.call(t.c, e), 'ワゴンが戻ってくる');
}

// ---- 2 橋下の猫メイド：低い物をくぐって、近づく。背中から吸う量が増える ----
{
  const t = setup(), { map, hero } = t, e = girl(t, 'shoeCat', 3, 0), kit = LAGOON_KITS.shoeCat;
  map.tiles[hero.ty * map.w + hero.tx + 2] = TILE.WALL;   // 主人公の 2 マス先に、低い台
  map.deco[hero.ty * map.w + hero.tx + 2] = DECO.TABLE;
  const opaque = map.isOpaque(hero.tx + 2, hero.ty);
  hero.dir = { dx: 1, dy: 0 };
  t.exp.refresh();
  if (!opaque) {
    assert.ok(kit.act.call(t.c, e), 'くぐる');
    assert.equal(chebyshev(e.tx, e.ty, hero.tx, hero.ty), 1, '台の下から、となりへ');
    assert.equal(kit.act.call(t.c, e), false, '続けては、くぐらない');
  }
  e.moveTo(hero.tx - 1, hero.ty);
  assert.equal(kit.drainMul.call(t.c, e), K('shoeCat').backMul, '背中からは、たくさん吸う');
  e.moveTo(hero.tx + 1, hero.ty);
  assert.equal(kit.drainMul.call(t.c, e), 1);
}

// ---- 3 天蓋舟のお姉さん：当たると、引き入れて抱っこ。最初の 1 回は、寝ぼけていて、よく効く ----
{
  const t = setup(), e = girl(t, 'beddingOnee', 1, 0), kit = LAGOON_KITS.beddingOnee;
  assert.equal(kit.defendSelf.call(t.c, e)?.mul, K('beddingOnee').firstMul);
  cast(t, e); pass(t);
  assert.ok(t.c.bound, '当たると、抱っこ');
  const u = setup(), d = girl(u, 'beddingOnee', 1, 0);
  withRandom(0.99, () => u.c.heroAttack(d, { noTouch: true }));
  assert.equal(kit.defendSelf.call(u.c, d), null, '2 回目からは、ふつう');
}

// ---- 4 おしろいの小悪魔：粉は、1 ターンだけ残って、ふむと濃くなる ----
{
  const t = setup(), e = girl(t, 'powderImp', 3, 0);
  const list = cast(t, e), tiles = list[0].tiles;
  t.hero.moveTo(t.hero.tx - 1, t.hero.ty + 1);
  pass(t);
  const marks = t.c.terrain().filter((q) => q.kind === 'powder');
  assert.ok(marks.length >= 3 && marks.every((q) => at(tiles, q.x, q.y)), '弾けた所に、粉が残る');
  const den0 = t.run.expDensity ?? 0;
  t.c.girlEach('heroStep', marks[0].x, marks[0].y);
  assert.ok(t.run.expDensity > den0, 'ふむと、濃くなる');
  pass(t, 2);
  assert.equal(t.c.terrain().filter((q) => q.kind === 'powder').length, 0, '粉は、すぐに消える');
}

// ---- 5 星読みの占い師：向いている先に落ちる。当たると、経験値 ----
{
  const t = setup(), e = girl(t, 'jewelSeer', 0, 4), { hero } = t;
  hero.dir = { dx: 1, dy: 0 };
  const list = cast(t, e)[0].tiles;
  assert.ok(at(list, hero.tx + 1, hero.ty) && at(list, hero.tx + 2, hero.ty) && !at(list, hero.tx, hero.ty + 1), '進む先のマス');
  const lv = t.run.hero.level, x0 = t.run.hero.exp;
  pass(t);
  assert.ok(t.run.hero.level < lv || t.run.hero.exp < x0, '宝石に、経験値が吸いこまれる');
}

// ---- 6 水鏡の吸血鬼：紅の跡があるあいだ、だれに吸われても治る。跡は、切れる・倒すと消える ----
{
  const t = setup(), e = girl(t, 'rougeVampire', 1, 0), kit = LAGOON_KITS.rougeVampire;
  cast(t, e); pass(t);
  assert.equal(t.c.rougeMark?.id, e.id, '当たると、跡がつく');
  assert.ok(t.c.lagoonStatus().some((r) => r.label === '紅の跡'), '画面の右下に、印が出る');
  e.hp = Math.round(e.maxHp / 2);
  const o = girl(t, 'nailArtist', 0, 3), hp = e.hp;
  t.c.girlOtherHit?.(o, { total: { mp: 10, exp: 0 } });
  kit.otherHit.call(t.c, o, { total: { mp: 10, exp: 0 } });
  assert.ok(e.hp > hp, 'ほかの子に吸われても、治る');
  t.exp.turnCount += K('rougeVampire').markTurns + 1;
  const hp2 = e.hp;
  kit.otherHit.call(t.c, o, { total: { mp: 10, exp: 0 } });
  assert.equal(e.hp, hp2, '跡は、時間で切れる');
  kit.killed.call(t.c, e);
  assert.equal(t.c.rougeMark, null);
  // 橋には、踏み出さない（橋の上にいるときは、降りられる）
  const { map } = t, i = (x, y) => y * map.w + x;
  map.district = { isleOf: new Uint8Array(map.w * map.h).fill(1) };
  map.deco[i(e.tx + 1, e.ty)] = DECO.BRIDGE; map.district.isleOf[i(e.tx + 1, e.ty)] = 0;
  assert.ok(t.exp.leashBlocked(e, e.tx + 1, e.ty), '島から、橋へは出ない');
  assert.ok(!t.exp.leashBlocked(e, e.tx - 1, e.ty), '島の中は、歩ける');
}

// ---- 7 採寸の猫メイド：まっすぐ並んだときだけ。終わると、1 ターンの隙 ----
{
  const t = setup(), e = girl(t, 'tapeCat', 3, 0), kit = LAGOON_KITS.tapeCat;
  assert.ok(kit.strikeReady.call(t.c, e));
  e.moveTo(t.hero.tx + 3, t.hero.ty + 1);
  assert.equal(kit.strikeReady.call(t.c, e), false, 'ずれていれば、使わない');
  e.moveTo(t.hero.tx + 3, t.hero.ty);
  cast(t, e);
  t.hero.moveTo(t.hero.tx, t.hero.ty + 1);
  pass(t);
  assert.ok(chebyshev(e.tx, e.ty, t.hero.tx + 3, t.hero.ty - 1) >= 3, '駆けぬける');
  assert.ok(e.stunTurns >= 1, '駆けぬけたあとは、隙');
}

// ---- 8 着せかえの令嬢：おめかしした子は、2 ターンのあいだ、2 回ずつ動く。光った子か令嬢を叩けば止まる ----
{
  const t = setup(), w = girl(t, 'windupLady', 5, 0), o = girl(t, 'railingGal', 6, 1), kit = LAGOON_KITS.windupLady, n = K('windupLady').dressTurns;
  assert.ok(kit.strikeReady.call(t.c, w));
  const list = cast(t, w);
  assert.ok(at(list[0].tiles, o.tx, o.ty), '味方のマスが光る');
  assert.ok(t.c.kitRooted(o) && t.exp.leashBlocked(o, o.tx - 1, o.ty) && !t.c.girlOtherAct(o), '着がえているあいだは、歩かない（届く技は使える）');
  pass(t);
  assert.equal(o.dressed, n);
  assert.ok(!t.c.kitRooted(o) && !t.exp.leashBlocked(o, o.tx - 1, o.ty), '終わったら、歩ける');
  const acts = [], round = (bound = false) => { acts.length = 0; t.exp.enemyPhase = null; t.exp.enemiesAct(bound); t.exp.enemyPhase?.pump(); return acts.filter((u) => u === o).length; };
  t.exp.actEnemy = (u) => acts.push(u);
  assert.equal(round(true), 1, '捕まっているあいだは、数えない');
  for (let i = 0; i < n; i++) { assert.equal(round(), 2, `${i + 1} ターンめは、2 回`); assert.equal(acts.filter((u) => u === w).length, 1); }
  assert.equal(round(), 1, 'そのあとは、ふつう');
  // 光ったマスから、どかされた子は、着がえられない・ひとりなら、自分が着がえる・着がえている最中は、もう一度しない
  const m = setup(), a0 = girl(m, 'windupLady', 5, 0), b0 = girl(m, 'railingGal', 6, 1);
  assert.equal(cast(m, a0).length, 1);
  b0.moveTo(b0.tx + 1, b0.ty);
  pass(m);
  assert.ok(!b0.dressed, 'どかされた子は、着がえられない');
  const s = setup(), only = girl(s, 'windupLady', 5, 0);
  assert.ok(at(cast(s, only)[0].tiles, only.tx, only.ty), 'だれもいなければ、自分');
  pass(s);
  assert.equal(only.dressed, n);
  assert.equal(kit.strikeReady.call(s.c, only), false, '2 回ずつ動いているあいだは、使わない');
  for (const who of ['令嬢', '光った子']) {
    const v = setup(), a = girl(v, 'windupLady', 1, 0), b = girl(v, 'railingGal', 0, 1);
    assert.equal(cast(v, a).length, 1);
    withRandom(0.99, () => v.c.heroAttack(who === '令嬢' ? a : b, { noTouch: true }));
    assert.equal(v.c.strikes().length, 0, `${who}を叩けば止まる`);
    pass(v);
    assert.ok(!b.dressed);
  }
}

// ---- 9 爪塗りのお姉さん：塗りたては 2 回、力が半分。叩くたびに乾く・階をまたがない ----
{
  const t = setup(), e = girl(t, 'nailArtist', 1, 0), kit = LAGOON_KITS.nailArtist;
  cast(t, e); pass(t);
  assert.equal(t.c.nailWet?.left, K('nailArtist').wetHits);
  assert.ok(t.c.lagoonStatus().some((r) => r.label === '塗りたて' && r.detail.includes('2')), '画面の右下に、印が出る');
  const o = girl(t, 'railingGal', 0, 1);
  assert.equal(kit.defendOther.call(t.c, o)?.mul, K('nailArtist').wetMul, 'ほかの子を叩いても、力が入らない');
  assert.equal(t.c.lagoonSoft(o), K('nailArtist').wetMul, 'スキルも、力が入らない');
  const hit = () => withRandom(0.99, () => t.c.heroAttack(o, { noTouch: true }));
  hit(); hit(); hit();
  assert.equal(t.c.nailWet.left, K('nailArtist').wetHits - 1, '1 回の行動で、何人（何回）に当てても、乾くのは 1 回ぶん');
  for (let i = 1; i < K('nailArtist').wetHits; i++) { t.exp.turnCount += 1; hit(); }
  assert.equal(t.c.nailMod()?.mul, K('nailArtist').wetMul, '乾ききった行動の、残りの当たりは、まだ弱い');
  t.exp.turnCount += 1;
  assert.equal(t.c.nailMod(), null, '叩くうちに、乾く');
  cast(t, e); pass(t); assert.ok(t.c.nailWet);
  t.c.lagoonReset(); assert.equal(t.c.nailWet, null, '階をまたがない');
}

// ---- 10 渡し場の船長：合図で、みんなが詰めよる。叩けば止まる ----
{
  const t = setup(), e = girl(t, 'ferryCaptain', 6, 0), o = girl(t, 'railingGal', 6, 3), d0 = chebyshev(o.tx, o.ty, t.hero.tx, t.hero.ty);
  cast(t, e); pass(t);
  assert.equal(chebyshev(o.tx, o.ty, t.hero.tx, t.hero.ty), d0 - K('ferryCaptain').callSteps, '2 マス詰めよる');
  const v = setup(), a = girl(v, 'ferryCaptain', 1, 0); girl(v, 'railingGal', 6, 3);
  assert.equal(cast(v, a).length, 1);
  withRandom(0.99, () => v.c.heroAttack(a, { noTouch: true }));
  assert.equal(v.c.strikes().length, 0, '船長を叩けば止まる');
}

// ---- 11 薔薇流しの魔女：だれに吸われても咲く。満開なら帯が 3 本、放つと散る ----
{
  const t = setup(), e = girl(t, 'roseWitch', 3, 0), o = girl(t, 'railingGal', 0, 1), kit = LAGOON_KITS.roseWitch;
  const one = kit.strikeTiles.call(t.c, e).length;
  for (let i = 0; i < 9; i++) kit.otherHit.call(t.c, o, { total: { mp: 5, exp: 0 } });
  assert.equal(e.roses, K('roseWitch').roseMax, '咲く数には、上限がある');
  assert.ok(kit.drainMul.call(t.c, e) > 1, '咲いた数だけ、吸う力が増える');
  assert.ok(kit.strikeTiles.call(t.c, e).length > one, '満開なら、帯がふえる');
  cast(t, e);
  assert.equal(e.roses, 0, '放つと、散る');
}

// ---- 12 花束のバニー：リボンは、叩けば切れる（だれかに当てた振りでも）。通ると、からまって消える（通れなくはならない） ----
{
  const t = setup(), e = girl(t, 'wrapBunny', 6, 3), { hero } = t;
  hero.dir = { dx: 1, dy: 0 };
  cast(t, e); pass(t);
  const rib = () => t.c.terrain().filter((q) => q.kind === 'ribbon');
  assert.equal(rib().length, 7, '進む先を横切る帯');
  assert.ok(rib().every((q) => q.x === hero.tx + K('wrapBunny').ribbonAhead && t.map.isWalkable(q.x, q.y)));
  const den0 = t.run.expDensity ?? 0, r = rib()[0];
  t.c.girlEach('heroStep', r.x, r.y);
  assert.equal(rib().length, 0, 'からまると、ほどけて消える');
  assert.ok(t.run.expDensity > den0);
  t.exp.turnCount += 5; cast(t, e); pass(t);
  assert.ok(rib().length);
  hero.moveTo(rib()[0].x - 1, hero.ty);
  t.c.heroSwing(1, 0);
  assert.equal(rib().length, 0, '叩けば、切れる');
  t.exp.turnCount += 5; cast(t, e); pass(t, 1 + K('wrapBunny').ribbonTurns + 1);
  assert.equal(rib().length, 0, '時間でも、ほどける');
  // クリックで歩くとき：からまる床として、通る前に聞く／南へ歩いているときは、1 マス近くに張る（画面の下の外に、張らない）
  t.exp.turnCount += 5; cast(t, e); pass(t);
  assert.equal(t.exp.walkHazardAt(rib()[0].x, rib()[0].y), rib()[0].label, 'クリックで歩くとき、リボンは踏みたくない床');
  assert.ok(t.exp.hazardTiles().some(([x, y]) => x === rib()[0].x && y === rib()[0].y));
  t.exp.terrain = []; hero.dir = { dx: 0, dy: 1 };
  assert.ok(LAGOON_KITS.wrapBunny.strikeTiles.call(t.c, e).every((q) => q.y === hero.ty + K('wrapBunny').ribbonAhead - 1), '手前へ歩いているときは、1 マス近く');
}

// ---- 14 花冠の狼：外すと隙・当たると抱きつく ----
{
  const t = setup(), e = girl(t, 'flowerWolf', 4, 0), at0 = { x: t.hero.tx, y: t.hero.ty };
  cast(t, e);
  t.hero.moveTo(at0.x, at0.y + 1);
  pass(t);
  assert.deepEqual([e.tx, e.ty], [at0.x, at0.y], '光ったマスに、降りる');
  assert.ok(e.stunTurns >= 1, '外すと、隙');
  const u = setup(), d = girl(u, 'flowerWolf', 4, 0);
  cast(u, d); pass(u);
  assert.ok(u.c.bound && chebyshev(d.tx, d.ty, u.hero.tx, u.hero.ty) === 1, '当たると、抱きつく');
  // 抜け出した直後の「捕まらないターン」には、抱きつかない・着く所が無ければ、当たらない
  const v = setup(), f = girl(v, 'flowerWolf', 4, 0);
  v.c.escapeInvulnTurns = 2;
  cast(v, f); pass(v);
  assert.ok(!v.c.bound, '抜け出した直後は、捕まらない');
  const w = setup(), g0 = girl(w, 'flowerWolf', 3, 0), mp = w.run.hero.mp;
  cast(w, g0);
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y) w.map.tiles[(w.hero.ty + y) * w.map.w + w.hero.tx + x] = TILE.WALL;
  pass(w);
  assert.ok(!w.c.bound && w.run.hero.mp === mp, '着く所が無ければ、当たらない');
}

// ---- 15 月傘のサキュバス：手まねきで、となりへ（3 マスまで） ----
{
  const t = setup(), e = girl(t, 'parasolSuccubus', 3, 0), x0 = t.hero.tx;
  cast(t, e); pass(t);
  assert.ok(t.hero.tx > x0 && t.hero.tx - x0 <= 3 && chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) === 1, '引き寄せられる');
}

// ---- 構えている・着がえの途中の子は、ほかのしくみに連れていかれない。ひるみ・封印で止まる。動かされたら、光は弾けない ----
{
  const t = setup(), e = girl(t, 'roseWitch', 3, 0), o = girl(t, 'railingGal', 3, 1);
  assert.equal(t.c.kitBusy(e), false);
  cast(t, e);
  assert.ok(t.c.kitBusy(e) && !t.c.kitBusy(o) && !t.c.domainFree(e, 3), '構えているあいだは、蜜室・いちゃいちゃ・仲間を呼ぶ相手に選ばれない');
  t.c.skillStun(e, 1);
  assert.equal(t.c.strikes().length, 0, 'ひるめば、止まる');
  e.stunTurns = 0; cast(t, e);
  const mp0 = t.run.hero.mp;
  e.moveTo(e.tx, e.ty + 2);
  pass(t);
  assert.ok(t.run.hero.mp === mp0 && t.c.strikes().length === 0, '構えた所から動かされたら、光は弾けずに消える');
  // 階からいなくなった（契約・逃げきった など）ら、光と印も消える
  const n = girl(t, 'nailArtist', 1, 0);
  cast(t, n); pass(t); cast(t, n);
  assert.ok(t.c.nailWet && t.c.strikes().length === 1);
  t.exp.removeUnit(n);
  assert.ok(!t.c.nailWet && t.c.strikes().length === 0, 'いなくなった子の光と、残した印は、消える');
  // 1 つめの光で捕まったら、同じターンの 2 つめは当たらない
  const v = setup(), a = girl(v, 'beddingOnee', 1, 0), b = girl(v, 'roseWitch', -3, 0);
  cast(v, a); cast(v, b);
  let hits = 0; const drain = v.c.gimmickDrain.bind(v.c); v.c.gimmickDrain = (who, ...r) => { hits += who === b ? 1 : 0; return drain(who, ...r); };
  pass(v);
  assert.ok(v.c.bound && hits === 0, '先に弾けた光で捕まったら、残りは当たらない');
  // 限界のとき（1 回の行動で 2 ターン進む）でも、いま光ったばかりの床は、もう 1 回動けてから弾ける：exploration の続きの番が、born をずらす
}

// ---- 頭の上の札と、すること：岸の子は「手まねき」・構えている子は「構えている」・着がえている子は「おめかし中」・月傘は「ひと休み」 ----
{
  const t = setup(), { map, hero } = t, S = { isle: 2, x: hero.tx + 6, y: hero.ty, cx: hero.tx + 5, cy: hero.ty, said: {} };
  map.district = { isleOf: new Uint8Array(map.w * map.h).fill(1), info: {} };
  for (let y = 1; y < map.h - 1; y++) for (let x = hero.tx + 4; x < map.w - 1; x++) map.district.isleOf[y * map.w + x] = 2;
  const e = girl(t, 'jewelSeer', 6, 0);
  e.shore = S;
  t.c.planIntents();
  assert.ok(t.c.shoreHolds(e) && e.intent?.label === '手まねきしている' && t.c.shoreAct(e), '岸の子：札も行動も、持ち場で手まねき');
  e.charging = { skillId: 'x', left: 1 };
  t.c.shoreAct(e);
  assert.equal(e.charging, null, '溜めの途中で、固まらない');
  const p = setup(), q = girl(p, 'parasolSuccubus', 7, 0);
  let same = 0;
  for (let i = 0; i < 6; i++) {
    p.c.planIntents();
    const x0 = q.tx, label = q.intent?.label;
    p.exp.turnCount += 1;
    const rests = LAGOON_KITS.parasolSuccubus.act.call(p.c, q);
    assert.equal(rests, label === 'ひと休み', '月傘のサキュバス：札が「ひと休み」の番だけ、休む');
    if (rests) same += 1; else q.moveTo(x0 - 0, q.ty);
  }
  assert.equal(same, 3, '2 ターンに 1 回、休む');
  const w = setup(), lady = girl(w, 'windupLady', 5, 0), mate = girl(w, 'railingGal', 6, 1);
  cast(w, lady);
  w.c.planIntents();
  assert.equal(lady.intent?.label, '構えている');
  assert.ok(!['move', 'spillPick'].includes(mate.intent?.kind), '着がえている子に、「接近」とは出さない');
}

// ---- 床の光・拘束で吸われても、紅の跡（吸血鬼が治る）と薔薇（魔女が咲かせる）が働く ----
{
  const t = setup(), v = girl(t, 'rougeVampire', 1, 0), w = girl(t, 'roseWitch', 0, 6), o = girl(t, 'railingGal', 0, 1);
  cast(t, v); pass(t);
  v.hp = 1;
  const roses = w.roses ?? 0;
  cast(t, o); pass(t);
  assert.ok(v.hp > 1, '床の光で吸われても、紅の跡から治る');
  assert.ok((w.roses ?? 0) > roses, '床の光で吸われても、薔薇が咲く');
  v.hp = 1;
  t.c.startBound(o, 'rlgHold');
  assert.ok(t.c.bound);
  t.c.boundTurnElapsed();
  assert.ok(v.hp > 1, '拘束で吸われているあいだも、治る');
}

// ---- 蜜室が閉じたとき、水や壁に戻ったマスの、床に残った物と光は消える ----
{
  const t = setup(), { map, hero } = t, e = girl(t, 'wrapBunny', 3, 0), i = (x, y) => y * map.w + x;
  t.c.lagoonMark(e, 'ribbon', [{ x: hero.tx + 2, y: hero.ty }, { x: hero.tx + 2, y: hero.ty + 1 }], 5);
  t.exp.strikes = [{ id: 1, group: 'x', owner: e.id, pattern: 'kit', tiles: [{ x: hero.tx + 2, y: hero.ty }], delay: 1, born: t.exp.turnCount }];
  map.tiles[i(hero.tx + 2, hero.ty)] = TILE.WALL;
  t.c.domainSettle({ home: { x: hero.tx, y: hero.ty }, cx: hero.tx + 2, cy: hero.ty, r: 1, live: false, owner: e.id }, [{ x: hero.tx + 2, y: hero.ty }]);
  assert.deepEqual(t.c.terrain().map((q) => [q.x, q.y]), [[hero.tx + 2, hero.ty + 1]], '水や壁に戻ったマスのリボンだけ、消える');
  assert.equal(t.c.strikes().length, 0, '床の光も、消える');
}

// ---- 誘い：断ると「ためらい」だけ・受けると、その子の中身 ----
for (const id of LAGOON_IDS) {
  const ask = LAGOON_TABLE[id].skills.find((s) => s[3] === 'ask')[0];
  for (const answer of ['resist', 'accept', 'timeout']) {
    const t = setup(), e = girl(t, id, 2, 0), mp0 = t.run.hero.mp;
    LAGOON_KITS[id].choice.call(t.c, e, ask, answer);
    if (answer === 'resist') assert.ok(!t.c.bound && t.run.hero.mp === mp0 && !t.c.nailWet && !t.c.rougeMark, `${id}：断れば、何も失わない`);
  }
}

// ---- はじめから、蜜室を開ける ----
{
  const t = setup();
  for (const id of LAGOON_IDS) { t.exp.units = [t.hero]; assert.ok(t.c.domainKnown(girl(t, id, 2, 0)), `${id}：はじめから蜜室を覚えている`); }
}

console.log('水の都の 15 人：OK');
