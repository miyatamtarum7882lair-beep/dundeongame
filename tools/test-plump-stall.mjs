// File: tools/test-plump-stall.mjs
// 2026-11-21：むちむちギャルのリワーク（時間稼ぎ・「このままでいいの？」）と、冒険者が吸われている音
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ADVENTURERS_BY_ID } from '../src/data/adventurers.js';
import { stallTargets } from '../src/battle/girls/plumpGal.js';

const S = B.girls.plumpGal.stall;

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const ev = { texts: [], se: [], strikes: [] };
  exp.combat.on('fx', (f) => { if (f.type === 'callout') ev.texts.push(String(f.text)); });
  exp.combat.on('se', (s) => ev.se.push(s));
  exp.combat.on('charmStrike', (o) => ev.strikes.push(o));
  return { save, exp, c: exp.combat, hero: exp.hero, ev };
}
const put = (t, id, dx, dy) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// ---- 相手がいなければ、ふつうの長さ ----
{
  const t = setup();
  const plump = put(t, 'plumpGal', 1, 0);
  assert.equal(stallTargets(t.c).n, 0);
  const plan = t.c.strikePlan('plumpThigh', false, plump);
  assert.equal(plan.beats, B.charmStrike.skillBeats);
  assert.equal(t.c.stallMul(), 1);
}

// ---- こすり合わせている組がいる：拍が増え、責められているあいだ速く進む。「このままでいいの？」は時間の制限なし ----
{
  const t = setup();
  const plump = put(t, 'plumpGal', 1, 0);
  const a = put(t, 'kissDevil', -4, 0);
  const b = put(t, 'kissDevil', -5, 0);
  const pair = t.c.bonds.start(a, b);
  assert.ok(pair, 'こすり合わせが始まった');
  assert.equal(stallTargets(t.c).n, 1);
  const plan = t.c.strikePlan('plumpThigh', false, plump);
  assert.equal(plan.beats, B.charmStrike.skillBeats + S.perTarget, '相手 1 つにつき、拍が増える');
  const ev = t.c.strikePlan('plumpWatch', false, plump);
  assert.ok(ev.event && ev.beats === S.event.beats + S.event.perTarget && ev.gapSec === S.event.gapSec, '「このままでいいの？」');
  // 「このままでいいの？」を最後まで
  pair.elapsed = B.pairBond.durationSec - 0.1;   // もうすぐ完遂
  withRandom(0.99, () => t.c.useSkill(plump, 'plumpWatch', {}));
  assert.ok(t.ev.texts.includes('「このままでいいの？」'));
  assert.equal(t.c.rubUnlimited(), true, '時間の制限なし');
  assert.equal(t.c.stallMul(), S.event.speed, '相手の進みが速い');
  const e0 = pair.elapsed;
  t.c.bonds.update(1);
  assert.ok(t.c.bonds.active.includes(pair), '制限なし：完遂しないで、続く');
  assert.ok(pair.elapsed - e0 > 1.5, '速く進む');
  for (let i = 0; i < 6; i++) t.c.bonds.update(1);
  assert.ok((pair.overtimeBeats ?? 0) > 0, '延長が積み重なる');
  for (let i = 0; i < 400; i++) t.c.director.update(0.05);
  assert.equal(t.c.plumpStall, null, '終わった');
  assert.equal(t.c.rubUnlimited(), false);
  assert.ok(t.ev.texts.some((x) => x.startsWith('そのあいだに：')), '終わりに、どれだけ不利になったか');
  const st = t.ev.strikes.find((o) => o.speciesId === 'plumpGal');
  assert.equal(st.beats, S.event.beats + S.event.perTarget, '演出の拍 = 攻撃回数');
  t.c.bonds.update(0.1);
  assert.ok(!t.c.bonds.active.includes(pair), '制限が解けたら、完遂する');
}

// ---- 全身ホールドのあいだも、相手は速く進む。相手がいれば、見物はやめて詰める ----
{
  const t = setup();
  const plump = put(t, 'plumpGal', 1, 0);
  const a = put(t, 'kissDevil', -4, 0);
  const b = put(t, 'kissDevil', -5, 0);
  t.c.bonds.start(a, b);
  t.c.startBound(plump, 'plumpHold', true, { answer: 'resist', drainMul: 1 });
  assert.equal(t.c.stallMul(), S.bindSpeed);
}
{
  const t = setup();
  const plump = put(t, 'plumpGal', 4, 0);
  const a = put(t, 'kissDevil', -4, 0);
  const b = put(t, 'kissDevil', -5, 0);
  t.c.bonds.start(a, b);
  const x0 = plump.tx;
  assert.equal(t.c.girlHook('act', plump), true);
  assert.ok(plump.tx < x0, '主人公へ詰めてくる');
}

// ---- 時間稼ぎが実った：ときめき ----
{
  const t = setup();
  put(t, 'plumpGal', 3, 0);
  const a = put(t, 'kissDevil', -4, 0);
  const b = put(t, 'kissDevil', -5, 0);
  const pair = t.c.bonds.start(a, b);
  const th0 = t.c.meter('plumpGal.thrill');
  pair.elapsed = B.pairBond.durationSec + 1;
  t.c.bonds.update(0.1);
  assert.equal(t.c.meter('plumpGal.thrill'), th0 + S.paidThrill, 'こすり合わせが完遂した');
}

// ---- 冒険者が吸われている音：リアルタイムに「ちゅう……」、区切りに「ごくっ」 ----
{
  const t = setup();
  const npc = t.exp.spawnAdventurer(ADVENTURERS_BY_ID.npcWarrior, t.hero.tx + 5, t.hero.ty);
  npc.adv.met = true;
  const e = put(t, 'kissDevil', 6, 1);
  t.c.adventurerBind(e, npc, { force: true });
  assert.equal(stallTargets(t.c).npcs.length, 1, '吸われている冒険者も、時間稼ぎの相手');
  for (let i = 0; i < 30; i++) t.c.adventurerUpdate(0.1);
  const sucks = t.ev.se.filter((s) => s.id === 'npcSuck');
  assert.ok(sucks.length >= 4, `リアルタイムに吸われる音（${sucks.length} 回）`);
  assert.ok(sucks.every((s) => s.params?.attr), '部位ごとの音');
  for (let i = 0; i < 30; i++) t.c.adventurerUpdate(0.1);
  assert.ok(t.ev.se.some((s) => s.id === 'npcGulp'), '区切りに、ごくっ');
  assert.ok(!t.ev.se.some((s) => s.id === 'kissDrain'), '前の音（コテッ）は使わない');
}

console.log('plump stall: ok');
