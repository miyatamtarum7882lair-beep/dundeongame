// File: tools/test-lagoon-combos.mjs
// 2026-12-30：花ひらく水の都の組み合わせ「重ね看板」（data/lagoonCombos.js・battle/combatLagoonDuo.js・battle/girls/lagoon/duets.js。docs/new-girls-3/combos.md）
//   組の表・本拠地。どの組も、どこに立っていても：みんなの光が同じ番に出て、同じ番に弾ける／となりに、よけるマスがかならず 1 つある（ほかの子も入らない）／
//   よければ何も起きない／二人とも当たると、組の効果／だれか 1 人を叩けば、ぜんぶ消える。ほかのステージでは、いつもの組み合わせ技のまま
import assert from 'node:assert/strict';
import { plainFloor } from './testFixtures.mjs';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/tiles.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { LAGOON_IDS } from '../src/data/lagoonGirls.js';
import { LAGOON_COMBOS, DUET_BROKEN } from '../src/data/lagoonCombos.js';
import { GIRL_COMBOS, COMBO_BY_ID2 } from '../src/data/girlCombos.js';
import { COMBO_HOMES, comboFormsIn } from '../src/data/comboHome.js';
import { STAGE_GUESTS } from '../src/data/stageGuests.js';
import { STAGE5_DIALOGUE } from '../src/data/dialogue/stage5.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { duetSigOf } from '../src/battle/combatLagoonDuo.js';
import { duetPartOf } from '../src/battle/girls/lagoon/duets.js';

const D = B.stages.lagoon.duet;
const DUETS = GIRL_COMBOS.filter((E) => E.duet);   // 都の組と、2026-12-31 に移ってきた天使たちの組（ほかのステージでは、いつもの組み合わせ技）
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const rnd = (n) => Math.floor(Math.random() * n);

/** 平らな広い所。stage：'lagoon' なら水の都 */
function setup({ w = 41, stage = 'lagoon' } = {}) {
  const save = createDefaultSave();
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
  m.stageId = stage;
  save.currentRun.stageId = stage;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat, q = [], logs = [];
  c.later = (s, fn) => { q.push({ t: s, fn }); };
  /** 後まわしの処理を、時間の順に */
  const flush = () => { for (let guard = 0; q.length && guard < 400; guard++) { q.sort((a, b) => a.t - b.t); const x = q.shift(), n = q.length; x.fn(); for (const y of q.slice(n)) y.t += x.t; } };
  const emit = c.emit.bind(c);
  c.emit = (type, ...a) => { if (type === 'log') logs.push(a); return emit(type, ...a); };
  exp.hero.moveTo(20, 20);
  exp.refresh();
  return { save, exp, c, hero: exp.hero, map: m, run: save.currentRun, flush, logs };
}
const girl = (t, id, x, y) => { const u = t.exp.spawnEnemy(id, x, y, 30); u.noticed = true; u.hp = u.maxHp = 1e9; return u; };
/** 敵の番が終わったところまで（予告が進む） */
const pass = (t) => { t.exp.turnCount += 1; t.c.sigTurn(); t.flush(); };
const lights = (t) => t.c.strikes().filter((k) => k.duet);
const onLight = (t, x, y) => lights(t).some((k) => k.tiles.some((q) => q.x === x && q.y === y));
/** 予告のくじ（かならず当たる） */
const plan = (t) => { const p = { leaders: new Set(), partners: new Set() }; withRandom(0, () => t.c.duetPlan(p)); return p; };
const clear = (t) => {
  t.exp.units = t.exp.units.filter((u) => u.kind === 'hero');
  Object.assign(t.exp, { strikes: [], terrain: [], duet: null, duetRest: null });
  Object.assign(t.c, { bound: null, solo: null, choice: null, nailWet: null, rougeMark: null });
  t.c.bonds.active.length = 0;   // 前の場面の、いちゃいちゃ（残っていると、となりの子が加わる）
  t.hero.moveTo(20, 20); t.hero.dir = { dx: 0, dy: 1 };
  t.c.hs.mp = t.c.hs.maxMp;
  t.logs.length = 0;
};
/** 組の子を、主人公のまわりに置く。合図で動く組（船長と令嬢）は、詰めよる子も 3 人 */
function gather(t, E, place) {
  const units = E.members.map((id, i) => girl(t, id, ...place(i)));
  const crew = E.duet.twist === 'dress' ? ['railingGal', 'sweetsBunny', 'powderImp'].map((id, i) => girl(t, id, 20 + [-4, 4, 0][i], 20 + [3, 3, 5][i])) : [];
  return { units, crew };
}
/** その組が、重ねられる並びを探して、光らせる */
function light(t, E, tries = 400) {
  for (let k = 0; k < tries; k++) {
    clear(t);
    const used = new Set(['20,20']);
    const spot = () => { for (;;) { const x = 20 + rnd(7) - 3, y = 20 + rnd(7) - 3; if (!used.has(`${x},${y}`)) { used.add(`${x},${y}`); return [x, y]; } } };
    const { units, crew } = gather(t, E, spot);
    t.hero.dir = [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }][rnd(4)];
    if (units.some((u) => !t.c.duetReady(u, E, units))) continue;
    if (t.c.duetCast(E, units)) { t.flush(); return { units, crew }; }
  }
  return null;
}

// ---- 組の表：15 組。都の 15 人は、みんな、どれかに入っている ----
{
  assert.equal(LAGOON_COMBOS.length, 15);
  for (const id of LAGOON_IDS) assert.ok(LAGOON_COMBOS.some((E) => E.members.includes(id)), `${id}：組がある`);
  assert.equal(DUETS.length, 17);
  assert.deepEqual(DUETS.filter((E) => E.guest === 'lagoon').map((E) => E.id).sort(), [...STAGE_GUESTS.lagoon.combos].sort(), '遊びに来た子との組');
  for (const E of DUETS) {
    const at = `${E.id}：`;
    assert.ok(E.duet?.twist && E.duet.hint && E.duet.hint.length <= 32, `${at}重なり方と、よけ方のひとこと`);
    assert.equal(E.intro.length, E.members.length, `${at}始まりの台詞は、人数ぶん`);
    assert.ok(E.texts.length >= 5 && E.chant.length >= 3 && E.finish, `${at}台詞`);
    assert.equal(Boolean(E.climax), Boolean(E.event && E.mark), `${at}果てる組だけ、専用イベントと癖がある`);
    assert.deepEqual(COMBO_HOMES[E.id], ['lagoon', 'brothel'], `${at}そろうのは、水の都（と、だれでも来る淫魔城）`);
    assert.ok(E.members.some((id) => ENEMIES_BY_ID[id].stage === 8), `${at}都の子がいる`);
    for (const id of E.members) {
      assert.ok(ENEMIES_BY_ID[id], `${at}${id}`);
      assert.equal(SKILL_DEFS[duetSigOf(id)]?.setup?.kind, 'strike', `${at}${id} の看板は、床の光`);
      assert.ok(STAGE5_DIALOGUE[id]?.sys?.broken || DUET_BROKEN[id]?.length >= 2, `${at}${id} の、止められたときの台詞`);
    }
    for (const [id, x] of [['wrapBunny', 'ribbons'], ['windupLady', 'dress'], ['flowerWolf', 'far'], ['roseWitch', 'bands'], ['rougeVampire', 'bite'], ['beddingOnee', 'veil']]) if (E.duet.twist === x) assert.ok(E.members.includes(id) && duetPartOf(E.duet, id), `${at}${x} で変わる子がいる`);
  }
  const lines = LAGOON_COMBOS.flatMap((E) => [...E.intro, ...E.texts, ...E.chant, E.finish, ...(E.event ? [E.event.see, ...E.event.tease, E.event.after] : [])]).concat(Object.values(DUET_BROKEN).flat());
  for (const l of lines) assert.ok(l.length <= 60, `台詞が長い：${l}`);
  const dup = lines.filter((l, i) => l.length >= 8 && lines.indexOf(l) !== i);
  assert.deepEqual(dup, [], '同じ台詞を、2 回使わない');
}

// ---- どの組も、よけるマスが 1 つある・よければ何も起きない ----
const t = setup();
for (const E of DUETS) {
  for (let n = 0; n < 12; n++) {
    const r = light(t, COMBO_BY_ID2[E.id]);
    assert.ok(r, `${E.id}：重ねられる並びが見つかる`);
    const ks = lights(t), d = t.exp.duet;
    assert.equal(new Set(ks.map((k) => k.owner)).size, E.members.length, `${E.id}：みんなの光が出る`);
    assert.ok(ks.every((k) => k.delay === 1 && k.tiles.length > 0) && new Set(ks.map((k) => k.duet)).size === 1, `${E.id}：同じ番に弾ける`);
    const { x, y } = d.exit;
    assert.ok(chebyshev(x, y, 20, 20) === 1 && t.c.sigFree(x, y) && !onLight(t, x, y), `${E.id}：となりに、光っていないマスがある`);
    // ほかの子は、よけるマスへ入ってふさがない・光を足さない・構えている子は動かない
    const other = girl(t, 'railingGal', x + Math.sign(x - 20) * 2, y + Math.sign(y - 20) * 2);
    assert.ok(t.exp.leashBlocked(other, x, y), `${E.id}：よけるマスは、空けておく`);
    assert.ok(t.c.sigSetupBlocked(other, SKILL_DEFS.rlgSig.setup), `${E.id}：ほかの子は、光を足さない`);
    for (const u of r.units) assert.ok(t.c.kitStrikeHold(u), `${E.id}：${u.speciesId} は、構えたまま`);
    // 光った番の終わりには、弾けない
    t.c.sigTurn();
    assert.equal(lights(t).length, ks.length, `${E.id}：主人公が 1 回動くまで、弾けない`);
    t.exp.units = t.exp.units.filter((u) => u !== other);
    t.hero.moveTo(x, y);
    t.logs.length = 0;
    pass(t);
    assert.equal(lights(t).length, 0, `${E.id}：弾けて、消える`);
    assert.equal(t.exp.duet, null, `${E.id}：何も残らない`);
    if (E.duet.twist !== 'dress') {
      assert.equal(t.logs.filter((l) => l[0] === 'sigStrikeDodged').length, 1, `${E.id}：「よけた」は 1 回`);
      assert.ok(!t.logs.some((l) => l[0] === 'sigStrikeHit') && !t.c.bound, `${E.id}：当たらない`);
    }
  }
}

// ---- 二人とも当たると、組の効果と絆。叩けば、ぜんぶ消える ----
for (const E0 of LAGOON_COMBOS) {
  const E = COMBO_BY_ID2[E0.id];
  let r = light(t, E);
  const was = t.save.persistent.comboBonds?.[E.id] ?? 0, hitAll = lights(t).every((k) => k.mark || k.tiles.some((q) => q.x === 20 && q.y === 20)), mp = t.c.hs.mp;
  pass(t);
  assert.equal(t.exp.duet, null);
  // 合図だけの組（船長と令嬢）は、おめかしした子が、となりまで来たら
  const won = E.duet.twist === 'dress' ? r.crew.some((u) => u.dressed && chebyshev(u.tx, u.ty, t.hero.tx, t.hero.ty) <= 1) : hitAll;
  if (won) assert.ok((t.save.persistent.comboBonds?.[E.id] ?? 0) > was, `${E.id}：決まると、組の絆が深まる`);
  if (hitAll && !['dress', 'ribbons'].includes(E.duet.twist)) assert.ok(t.c.hs.mp < mp, `${E.id}：我慢が削れる`);
  // 次の重ね看板まで、休む
  t.c.bound = null;
  assert.ok((t.exp.duetRest ?? 0) > t.exp.turnCount, `${E.id}：続けては出ない`);
  assert.equal(plan(t).leaders.size, 0);
  // 1 人を叩く
  r = light(t, E);
  const k0 = lights(t).length, u = r.units[rnd(r.units.length)];
  assert.ok(k0 >= E.members.length);
  t.c.onEnemyDamaged(u, 10);
  assert.equal(lights(t).length, 0, `${E.id}：1 人を叩けば、みんなの光が消える`);
  assert.equal(t.exp.duet, null);
  for (const o of r.units) assert.ok(o.stunTurns >= 1, `${E.id}：1 ターンの隙`);
  // 倒れても、消える
  r = light(t, E);
  r.units[0].hp = 0;
  t.c.sigOnKill(r.units[0]);
  assert.equal(lights(t).length, 0, `${E.id}：1 人が倒れても、みんなの光が消える`);
}

// ---- 叩く・倒すほかに：おめかし中の子を叩く・だれか 1 人をひるませる・1 人が階から去る。どれでも、みんなの光が消える ----
{
  let r = light(t, COMBO_BY_ID2.dressedVoyage);
  const lady = r.units.find((u) => u.speciesId === 'windupLady'), mate = r.crew.find((u) => lady.dressing.includes(u.id));
  assert.ok(mate && t.c.kitRooted(mate), 'おめかし中の子は、歩かない');
  t.c.onEnemyDamaged(mate, 10);
  assert.ok(lights(t).length === 0 && t.exp.duet === null && r.units.every((u) => u.stunTurns >= 1), 'おめかし中の子を叩いても、みんなの光が消える');
  r = light(t, COMBO_BY_ID2.galEvening);   // 遊びに来た子（光は pattern 'kit' ではない）をひるませても
  t.c.kitBreak(r.units.find((u) => u.speciesId === 'goldBikini'));
  assert.ok(lights(t).length === 0 && t.exp.duet === null, 'ひるませても、みんなの光が消える');
  r = light(t, COMBO_BY_ID2.lightAndLegs);
  t.exp.removeUnit(r.units[1]);
  assert.ok(lights(t).length === 0 && t.exp.duet === null, '1 人が階から去っても、みんなの光が消える');
}

// ---- 重なったときの、変わり方 ----
{
  // 贈り物の仕上げ：リボンが 2 本
  light(t, COMBO_BY_ID2.giftFinish);
  assert.equal(new Set(lights(t).find((k) => k.species === 'wrapBunny').tiles.map((q) => q.line)).size, 2, 'リボンが 2 本');
  // おめかしして、ご乗船：合図で詰めよる子が、みんなおめかし
  const r = light(t, COMBO_BY_ID2.dressedVoyage);
  assert.equal(r.crew.length, 3);
  pass(t);
  assert.equal(r.crew.filter((u) => u.dressed).length, Math.min(3, D.dressN), 'みんな、おめかし');
  assert.ok(r.crew.some((u) => chebyshev(u.tx, u.ty, 20, 20) <= 3), '詰めよってくる');
  // 粉と花びら：帯が 3 本で、粉も残る
  light(t, COMBO_BY_ID2.powderPetal);
  assert.ok(lights(t).find((k) => k.species === 'roseWitch').tiles.length > 4, '花びらの帯が 3 本');
  pass(t);
  assert.ok(t.c.terrain().some((q) => q.kind === 'powder'), '粉が残る');
  // ワゴンの踏み台：狼が、6 マス先から跳んでくる
  clear(t);
  const far = [girl(t, 'sweetsBunny', 23, 20), girl(t, 'flowerWolf', 20, 26)];
  assert.ok(t.c.duetCast(COMBO_BY_ID2.wagonLeap, far));
  t.flush();
  pass(t);
  assert.ok(chebyshev(far[1].tx, far[1].ty, 20, 20) <= 1, '6 マス先から、となりへ');
  // 夜会のしたく：引き寄せた先に、吸血鬼が来て、紅の跡
  clear(t);
  const eve = [girl(t, 'parasolSuccubus', 23, 20), girl(t, 'rougeVampire', 20, 15)];
  assert.ok(t.c.duetCast(COMBO_BY_ID2.eveningDress, eve));
  t.flush();
  pass(t);
  assert.ok(chebyshev(t.hero.tx, t.hero.ty, 23, 20) === 1, '手まねきで、となりまで');
  assert.ok(chebyshev(eve[1].tx, eve[1].ty, t.hero.tx, t.hero.ty) === 1 && t.c.rougeMark?.id === eve[1].id, '吸血鬼が来て、紅の跡');
}

// ---- 予告から：近くにそろっていれば、二人とも「重ね看板」の札。始める子の番に、いっしょに寄る ----
{
  const E = COMBO_BY_ID2.lightAndLegs;
  clear(t);
  const [a, b] = [girl(t, 'jewelSeer', 22, 20), girl(t, 'railingGal', 20, 23)];
  assert.ok(t.c.duetFind(a)?.E === E && t.c.duetFind(b)?.E === E);
  const quiet = { domainPlanStart() { this.domainNext = null; }, domainIntent: () => null, squeezeIntent: () => null, tacticIntent: () => null, diveIntent: () => null, rollPlusIntent: () => null, mockRubReady: () => false, planPlusIntents: () => {} };   // ほかの予告は、出さない
  Object.assign(t.c, quiet);
  withRandom(0, () => t.c.planIntents());
  for (const k of Object.keys(quiet)) delete t.c[k];
  const lead = [a, b].find((u) => u.intent?.kind === 'combo'), mate = lead === a ? b : a;
  assert.ok(lead && lead.intent.duet && lead.intent.label === '重ね看板' && lead.intent.sub === E.name && !lead.intent.mark, `札は、重ね看板と、組の名前（${JSON.stringify([a.intent, b.intent])}）`);
  assert.ok(mate.intent?.kind === 'comboPartner' && mate.intent.duet && mate.intent.label === '重ね看板', '相方にも、同じ札');
  assert.equal(t.c.enemyDecide(mate, { dist: 3, sees: true }), null, '相方は、自分の番には動かない');
  assert.equal(t.c.enemyDecide(lead, { dist: 2, sees: true }), null);
  assert.ok(lights(t).length === 0 && chebyshev(b.tx, b.ty, 20, 20) === 2 || lights(t).length === 2, '届かない子は、1 歩寄る（届いたら、そのまま光る）');
  // 気づいていない・動けない・蜜室で待っている子とは、組まない
  clear(t);
  const [p, q] = [girl(t, 'jewelSeer', 22, 20), girl(t, 'railingGal', 20, 22)];
  for (const [k, v] of [['noticed', false], ['stunTurns', 2], ['sealTurns', 2], ['charging', {}], ['tactic', {}], ['caged', true]]) {
    const old = q[k]; q[k] = v;
    assert.equal(t.c.duetFind(p), null, `${k} のときは、組まない`);
    q[k] = old;
  }
  assert.ok(t.c.duetFind(p));
  // 月傘のサキュバス：次の番に「ひと休み」するなら組まない。光らせる番には、その次の番の「ひと休み」を気にしない
  {
    const s = setup(), E2 = COMBO_BY_ID2.eveningDress, [m, v] = [girl(s, 'parasolSuccubus', 25, 20), girl(s, 'rougeVampire', 20, 23)];
    s.exp.turnCount = 10;
    assert.equal(s.c.duetFind(v), null, '次の番に休む子とは、組まない');
    assert.equal(s.c.girlStateIntent(m)?.label, 'ひと休み');
    s.exp.turnCount = 11;
    assert.ok(s.c.duetFind(v)?.E === E2, '休まない番なら、組める');
    s.exp.turnCount = 12;   // 予告どおりに、光らせる番：まだ 5 マス先なので、寄ってから
    s.c.resolveDuet(m, { kind: 'combo', duet: true, comboId: E2.id, partnerId: v.id });
    assert.ok(chebyshev(m.tx, m.ty, 20, 20) < 5 && lights(s).length === 2, '寄ってきて、いっしょに光る');
  }
  // 二人で、いちゃいちゃの最中なら：やめて、そのまま息を合わせる。ほかの子とのときは、組まない
  t.c.bonds.start(p, q);
  assert.ok(p.bonding && t.c.duetFind(p), '二人の、いちゃいちゃの最中でも、組める');
  assert.equal(plan(t).leaders.size, 1);
  assert.ok(!p.bonding && !q.bonding && p.intent.duet && q.intent.duet, 'いちゃいちゃをやめて、二人とも札が出る');
  p.intent = q.intent = null;
  t.c.bonds.start(p, girl(t, 'sweetsBunny', 23, 21));
  assert.equal(t.c.duetFind(p), null, 'ほかの子との、いちゃいちゃの最中は、組まない');
  // 近くで組める二人は、いちゃいちゃを始めない
  clear(t);
  const [m, n] = [girl(t, 'jewelSeer', 22, 20), girl(t, 'railingGal', 22, 21)];
  assert.ok(t.c.duetPair(m, n));
  for (let k = 0; k < 20; k++) withRandom(0, () => t.c.bonds.tryStart(1));
  assert.ok(!m.bonding && !n.bonding, 'いちゃいちゃより、重ね看板');
}

// ---- 果てる組：限界のときに決まると、専用イベント。果てない組は、我慢 1 で止まる ----
{
  const scene = [];
  t.c.startSoloScene = (units, o) => { scene.push({ units, o }); return false; };
  const lim = t.c.limitFinishReady, fin = t.c.limitFinish;
  t.c.limitFinishReady = () => true;
  t.c.limitFinish = (go) => { t.c.mpSpent = () => true; try { return go(); } finally { delete t.c.mpSpent; } };
  for (const id of ['eveningDress', 'lightAndLegs']) {
    scene.length = 0;
    for (let k = 0; k < 60; k++) { light(t, COMBO_BY_ID2[id]); if (lights(t).every((s) => s.tiles.some((q) => q.x === 20 && q.y === 20))) break; }
    pass(t);
    if (COMBO_BY_ID2[id].climax) assert.ok(scene.some((s) => s.o.skillName === COMBO_BY_ID2[id].event.title && s.o.kind === 'combo'), `${id}：専用イベント`);
    else assert.equal(scene.length, 0, `${id}：果てさせない`);
  }
  Object.assign(t.c, { limitFinishReady: lim, limitFinish: fin });
  delete t.c.startSoloScene;
}

// ---- 拘束に相方が加わったとき（連携拘束）は、ほかの組と同じ流れ・階の始めに、相方を連れてくる ----
for (const E0 of LAGOON_COMBOS) {
  const E = COMBO_BY_ID2[E0.id];
  clear(t);
  const units = E.members.map((id, i) => girl(t, id, 20 + [1, -1, 0][i], 20 + [0, 0, 1][i])), third = units[2] ? { entry: E, unit: units[2] } : null;
  assert.equal(t.c.comboEntry(t.c.comboOf(units[0], units[1], third))?.id, E.id, `${E.id}：組として選ばれる`);
  const weak = JSON.stringify(t.save.persistent.weak ?? {});
  t.c.comboAttack(units[0], units[1], { third });
  t.flush();
  assert.notEqual(JSON.stringify(t.save.persistent.weak ?? {}), weak, `${E.id}：弱さが進む`);
}
{
  const o = setup();
  o.exp.castWeights = null;   // 「◯◯だけ」の特別な階に当たる種では、その子たちのほかは来ない（それは正しい）。ここは、ふつうの階で確かめる
  for (const E of LAGOON_COMBOS.filter((x) => x.members.length === 2)) {
    const host = E.members.find((m) => LAGOON_IDS.includes(m)), mate = E.members.find((m) => m !== host);
    clear(o);
    girl(o, host, 23, 20);
    withRandom(0, () => o.c.synergyInvite());
    const came = o.exp.units.filter((u) => u.kind === 'enemy' && u.speciesId !== host).map((u) => u.speciesId);
    assert.ok(came.length && came.every((id) => GIRL_COMBOS.some((x) => x.duet && x.members.includes(id) && x.members.includes(host))), `${host} が、組の相方を連れてきた（${came}）`);
    assert.ok(mate);
  }
}

// ---- ほかのステージ・試合場では、いつもの組み合わせ技のまま ----
{
  const o = setup({ stage: 'meadow' });
  assert.equal(o.c.duetCfg(), null);
  assert.ok(!GIRL_COMBOS.some((E) => E.duet && comboFormsIn(E, 'meadow')), '水の都の組は、ほかでは組まない');
  const [a, b] = [girl(o, 'jewelSeer', 21, 20), girl(o, 'railingGal', 19, 20)];
  const it = withRandom(0, () => o.c.rollComboIntent(a, 1, true));
  assert.ok(!it?.duet, '重ね看板には、ならない');
  assert.ok(b);
}
console.log('test-lagoon-combos: OK');
