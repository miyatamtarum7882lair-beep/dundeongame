// File: tools/test-domain-multi.mjs
// 蜜室を開ける子が、何人もいるとき（2026-12-30。battle/combatDomainMulti.js・docs/girl-domains.md）：
//   予告を出すのは 1 人だけ・仲よしなら重ねる・ちがえば奪い合う・どちらも、終われば地図も効き目も、もとに戻る
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { DECO } from '../src/dungeon/tiles.js';
import { DOM, domainKinds } from '../src/dungeon/domainGround.js';
import { girlDomainOf } from '../src/data/girlDomains.js';
import { DOMAIN_INTENTS, domainFriends } from '../src/battle/combatDomainMulti.js';
import { webFieldOf } from '../src/battle/skillTree.js';
import { always, awake, room } from './domain-fixture.mjs';

const G = B.girlDomain;
const snap = (m) => ({ tiles: [...m.tiles], deco: [...m.deco] });
const plan = (t) => always(() => { for (const u of t.exp.units) { u.intent = null; u.tactic = null; u.pendingSkill = null; } t.c.planIntents(); return t.exp.units.filter((u) => DOMAIN_INTENTS.has(u.intent?.kind)); });
/** 二人のいる部屋。both：二人とも魔性。half：部屋の半分の広さ */
function pair(a, b, { both = true } = {}) {
  const t = room(a, { half: 3 });
  t.f = t.exp.spawnEnemy(b, t.cx, t.cx + 2, 30);
  t.f.noticed = true;
  awake(t);
  if (both) awake(t, t.f);
  t.before = snap(t.map);
  t.exp.refresh();
  return t;
}
/** a の蜜室に、b が入っているところまで */
function opened(a, b) {
  const t = pair(a, b);
  t.z = t.c.girlDomainOpen(t.e);
  assert.ok(t.z, `${a}：開けない`);
  if (Math.max(Math.abs(t.f.tx - t.z.cx), Math.abs(t.f.ty - t.z.cy)) > t.z.r) t.f.moveTo(...[[0, 2], [1, 2], [-1, 2], [0, -2]].map(([x, y]) => [t.z.cx + x, t.z.cy + y]).find(([x, y]) => t.map.isWalkable(x, y) && !t.exp.unitAt(x, y)));   // 5×5 で開く子：中に入れる
  t.exp.refresh();
  t.exp.turnCount += G.guest.wait;
  return t;
}
const act = (t, u) => t.c.resolveDomainIntent(u, u.intent, 2);

// ---- 仲よしの決まり ----
assert.ok(domainFriends('gooGirl', 'gooGirl') && domainFriends('gooGirl', 'thiefChan') === domainFriends('thiefChan', 'gooGirl'));
const CANDIDATES = ['gooGirl', 'thiefChan', 'peachGal', 'kissDevil', 'hipOnee', 'milkMama', 'loveBunny', 'sweetOnee', 'nekoMaid', 'casinoBunny', 'queenSucc'];
const find = (ok) => { for (const a of CANDIDATES) for (const b of CANDIDATES) if (a !== b && ok(a, b)) return [a, b]; return null; };
const mates = find((a, b) => domainFriends(a, b)), foes = find((a, b) => !domainFriends(a, b));
assert.ok(mates && foes, `仲よしの組と、そうでない組がある`);

// ---- まだ開いていないとき：予告を出すのは、いちばん強い 1 人だけ。開いているあいだは、だれも新しく開かない ----
{
  const t = pair(...foes);
  t.f.level = 90;
  let list = plan(t);
  assert.deepEqual(list.map((u) => u.id), [t.f.id], '強いほうが、1 人だけ');
  assert.equal(list[0].intent.kind, 'domain');
  t.f.level = 30; t.e.level = 90;
  list = plan(t);
  assert.deepEqual(list.map((u) => u.id), [t.e.id]);
  t.e.noticed = false; t.e.moveTo(t.cx + 3, t.cx - 3);
  if (B.threat?.notice) { list = plan(t); assert.ok(!list.includes(t.e), 'まだ気づいていない子は、予告しない'); }
  t.e.noticed = true; t.e.moveTo(t.cx + 1, t.cx);
  const z = t.c.girlDomainOpen(t.e);
  assert.ok(z && !t.c.canOpenDomain(t.f) && !t.c.girlDomainOpen(t.f), '蜜室は、階に 1 つだけ');
  assert.equal(plan(t).length, 0, '開いてすぐは、割りこまない');
  t.c.girlDomainDrop();
  assert.equal(plan(t).length, 0, '消えたあとは、しばらくだれも開かない');
  t.exp.turnCount += G.rest;
  assert.deepEqual(plan(t).map((u) => u.id), [t.f.id], '間が空くと、休んでいない子が開く');
}

// ---- 重ねる：二人ぶんの効き目。抜けると、その子の分だけ消える ----
{
  const t = opened(...mates), { c, z } = t, [a, b] = mates;
  const own = [...z.traits], list = plan(t);
  assert.deepEqual([list.length, list[0]?.id, list[0]?.intent.kind], [1, t.f.id, 'domainJoin'], `${b}が、${a}の蜜室に重ねる`);
  act(t, t.f);
  assert.equal(z.guest?.species, b);
  assert.deepEqual([...z.traits].sort(), [...new Set([...own, ...girlDomainOf(b).traits])].sort(), '効き目は、二人ぶん');
  t.exp.refresh();
  assert.ok(c.domainOf(t.f) === z && c.domainOn(t.f) === z && c.domainOn(t.e) === z, '二人とも、自分の蜜室');
  assert.equal(webFieldOf(c.p, a), G.webBoost);
  assert.equal(webFieldOf(c.p, b), G.webBoost, '重ねた子も、強くなる');
  assert.ok(t.exp.leashBlocked(t.f, z.cx - z.r - 1, z.cy), '重ねた子も、外へは出ない');
  assert.equal(plan(t).length, 0, '重ねるのは、1 つの蜜室に 1 回だけ');
  // 重ねた子だけが、押し出される
  t.f.moveTo(z.cx + z.r + 1, t.cx);
  t.c.domainShoved(t.f);
  t.exp.refresh();
  assert.ok(z.live && z.guest.end != null && !c.domainOf(t.f), '蜜室は残る');
  assert.deepEqual(z.traits, own, '効き目は、もとの子の分だけに');
  assert.equal(webFieldOf(c.p, b), null);
  assert.equal(t.exp.terrain.filter((x) => x.kind === 'domain').length, 1);
  // 持ち主が押し出されると、ぜんぶ消える
  t.e.moveTo(z.cx - z.r - 1, t.cx);
  t.c.domainShoved(t.e);
  t.exp.refresh();
  assert.ok(!z.live && webFieldOf(c.p, a) == null);
  assert.deepEqual(snap(t.map), t.before, 'もとの地図');
}
{ // 重ねたまま、持ち主が倒れる：どちらの分も消える
  const t = opened(...mates);
  plan(t);
  act(t, t.f);
  t.c.killEnemy(t.e);
  t.exp.refresh();
  assert.ok(!t.z.live && !t.c.domainOf(t.f) && webFieldOf(t.c.p, mates[1]) == null);
  assert.ok(!t.exp.terrain.some((x) => x.kind === 'domain'));
  assert.deepEqual(snap(t.map), t.before);
}

// ---- 奪い合い：強いほうが残る。負けた子は動けない ----
for (const taker of [false, true]) {
  const t = opened(...foes), { c, z, exp, map } = t, [a, b] = foes;
  t.e.level = taker ? 5 : 200;
  t.f.level = taker ? 200 : 5;
  const kinds = [...domainKinds(z).kinds].map((k) => k !== DOM.NONE && k !== DOM.WALL), list = plan(t);
  assert.deepEqual([list.length, list[0]?.id, list[0]?.intent.kind], [1, t.f.id, 'domainClash'], `${b}が、${a}の蜜室を奪いに来る`);
  const hp = [c.hs.mp, c.hs.exp, c.hs.level];
  act(t, t.f);
  const now = c.liveDomains(), win = taker ? t.f : t.e, lose = taker ? t.e : t.f;
  assert.equal(now.length, 1, '残るのは、1 つ');
  assert.equal(now[0].owner, win.id);
  assert.equal(now[0].species, win.speciesId);
  assert.ok(lose.stunTurns >= G.clash.stun && !(win.stunTurns > 0), '負けた子だけ、動けない');
  assert.deepEqual([c.hs.mp, c.hs.exp, c.hs.level], hp, '主人公は、何も減らない');
  exp.refresh();
  assert.equal(webFieldOf(c.p, win.speciesId), G.webBoost);
  assert.equal(webFieldOf(c.p, lose.speciesId), null);
  assert.deepEqual(exp.terrain.filter((x) => x.kind === 'domain').map((x) => x.owner), [win.id]);
  if (taker) {
    assert.deepEqual([now[0].cx, now[0].cy], [z.cx, z.cy], '同じ場所が、塗りかわる');
    assert.deepEqual([...domainKinds(now[0]).kinds].map((k) => k !== DOM.NONE && k !== DOM.WALL), kinds, '変わるマスも、同じ');
    assert.ok(!z.live && now[0].over === z);
  }
  for (const u of exp.units) assert.ok(map.isWalkable(u.tx, u.ty), `${u.name ?? '主人公'}は、床の上`);
  assert.equal(plan(t).filter((u) => u.intent.kind !== 'domain').length, 0, '奪い合いも、1 回だけ');
  c.girlDomainDrop();
  assert.deepEqual(snap(map), t.before, '奪ったあとでも、もとの地図に戻る');
  assert.ok(!map.deco.includes(DECO.DOMAIN));
}

// ---- 賽の目・濃い床の子が、重ねる：そのときに振る・その子の側だけ、濃い床になる。抜けると、もとに戻る。広がる子でも、重ねた分は広がらない ----
for (const guest of ['casinoBunny', 'glassSaint', 'gooGirl']) {
  const t = opened('peachGal', guest), { c, z, map } = t, deep = () => map.deco.filter((d) => d === DECO.DOMDEEP).length;
  assert.ok(!z.dice && deep() === 0 && !z.swell);
  t.exp.refresh();
  c.domainJoin(t.f, z, t.e);
  const D = girlDomainOf(guest);
  if (D.traits.includes('dice')) { const m = z.dice.mul; assert.ok(G.traits.dice.mul.includes(m)); assert.equal(c.domainMul(z), m + G.guest.add, '出た目が倍率に。重ねた分は、足す'); } else assert.equal(c.domainMul(z), G.power + G.guest.add, '重ねると、その分だけ増える');
  if (D.traits.includes('mire')) {
    assert.ok(deep() >= 3, '濃い床ができる');
    for (let i = 0; i < map.deco.length; i++) if (map.deco[i] === DECO.DOMDEEP) assert.ok((i % map.w - z.cx) * z.guest.dir.x + (Math.floor(i / map.w) - z.cy) * z.guest.dir.y > 0, '重ねた子の側だけ');
  }
  assert.ok(!z.traits.includes('swell') && !c.domainResize(z, 2), '重ねても、広がらない');
  t.f.moveTo(1, t.cx);
  c.domainShoved(t.f);
  t.exp.refresh();
  assert.ok(z.live && !z.dice && deep() === 0, '抜けると、その子の分は消える');
  c.girlDomainDrop();
  assert.deepEqual(snap(map), t.before);
}
// ---- 広がる子の蜜室を奪う・広がる子が奪う：大きさはそのまま。広がる子なら、そこから広がれる ----
for (const [a, b] of [['gooGirl', 'jitoMaid'], ['jitoMaid', 'gooGirl']]) {
  const t = opened(a, b), { c, z } = t;
  t.f.moveTo(z.cx + 1, z.cy + 2);
  const n = c.domainTake(t.f, z);
  assert.ok(n?.live && !z.live && n.r === z.r && n.owner === t.f.id);
  assert.equal(n.R, b === 'gooGirl' ? G.traits.swell.to : z.r);
  t.exp.refresh();
  if (b === 'gooGirl') { assert.ok(c.domainResize(n, 1) && n.r === 5); assert.ok(c.domainResize(n, -1) && n.r === 4); } else assert.ok(!n.swell);
  c.girlDomainDrop();
  assert.deepEqual(snap(t.map), t.before);
}

// ---- 叩けば止まる・場所が外れたら、何もしない ----
{
  const t = opened(...foes);
  const [u] = plan(t);
  u.intentBroken = true;
  act(t, u);
  assert.ok(t.z.live && !t.z.met && !t.c.domainFree(u), '叩くと、奪い合いは起きない。しばらく、この子は出さない');
  u.intentBroken = false;
  t.exp.turnCount += G.broken;
  const [v] = plan(t);
  assert.equal(v?.id, u.id);
  t.c.girlDomainDrop();
  act(t, v);
  assert.ok(!t.c.liveDomains().length, 'もう無い蜜室は、奪えない');
}
// ---- 予告した子は、気づかれにくい所にいても・企みに誘われても、予告どおりに開く。ひるんだら、ほどける ----
{
  for (const stun of [false, true]) {
    const t = pair(...foes);
    t.f.level = 5; t.e.level = 90;
    assert.deepEqual(plan(t).map((u) => u.id), [t.e.id]);
    const A = t.e.intent.area;   // 主人公は、光るマスの中にいるまま、離れる
    t.hero.moveTo(...[[-1, -1], [-1, 1], [0, -1], [1, -1]].map(([x, y]) => [A.cx + x, A.cy + y]).find(([x, y]) => t.map.isWalkable(x, y) && !t.exp.unitAt(x, y)));
    if (stun) t.e.stunTurns = 1;
    t.exp.actEnemy(t.e, false);
    for (let i = 0; i < 400 && t.c.director.busy(); i++) t.c.director.update(0.05);
    assert.equal(Boolean(t.c.domainOf(t.e)), !stun, stun ? 'ひるむと、開かない' : '予告どおりに開く');
    assert.ok(!t.e.intent, '札は消える');
    assert.equal(t.e.stunTurns ?? 0, 0);
  }
}
// ---- 魔性でない子は、中にいても、何もしない ----
{
  const t = pair(...foes, { both: false });
  t.z = t.c.girlDomainOpen(t.e);
  t.exp.turnCount += G.guest.wait;
  assert.equal(plan(t).length, 0);
}
console.log(`domain-multi: ok（重ねる ${mates.join('＋')}・奪い合い ${foes.join(' × ')}）`);
