// File: tools/test-limit.mjs
// 2026-12-01：我慢の二重底「限界」（battle/combatLimit.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { Exploration } from '../src/dungeon/exploration.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createBasicHeroSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.map.explored?.fill(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const c = exp.combat;
  const logs = [];
  c.on('log', (k, p) => logs.push({ k, p }));
  return { save, exp, c, hero: exp.hero, run: save.currentRun, logs };
}
const play = (c) => { for (let i = 0; i < 400 && c.director.busy(); i++) c.director.update(0.05); };
const L = B.limit;

// 限界ゲージは下から 0 → 100。戦闘の mp をそのまま使い、通常の我慢の間は表示に残さない。
{
  const { c, run } = setup();
  c.hs.mp = 0;
  assert.equal(c.limitPct(), 0);
  c.enterLimit();
  assert.equal(c.limitPct(), 0);
  const e = { kind: 'enemy', name: '検証' };
  c.spillOtherOk = () => false;
  c.limitHoldLine = () => {};
  c.spillFrom = () => {};
  c.bound = { binders: [], spill: false };
  for (const pct of [0, 25, 50, 70, 100]) {
    c.hs.mp = c.hs.maxMp * (100 - pct) / 100;
    assert.equal(c.limitPct(), pct);
    assert.equal(c.limitReading(), pct);
    run.expDensity = 0;
    c.limitAfterSkill({ e });
    const scale = 1 + pct / L.densityStep;
    assert.equal(c.expDensity(), L.density * scale);
    run.expDensity = 0;
    run.limit.spillT = 0;
    c.limitUpdate(0.01);
    assert.equal(c.expDensity(), L.bindDensity * scale);
  }
  c.bound = null;
  c.hs.mp = c.hs.maxMp / 2 + 1;
  assert.equal(c.limitReading(), 49);
  assert.ok(!c.limitFinishReady());
  c.hs.mp--;
  assert.equal(c.limitReading(), 50);
  assert.ok(c.limitFinishReady());
  c.hs.mp = 1;
  assert.equal(c.limitReading(), 99);
  c.hs.mp = 0;
  assert.equal(c.limitReading(), 100);
}

// 我慢が尽きると限界に入り、0 からたまる。
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.offerChoice = () => false;
  t.c.evadeChance = () => 0;
  t.c.hs.mp = 2;
  withRandom(0.5, () => t.c.useSkill(e, 'kissVacuum', {}));
  play(t.c);
  assert.ok(t.c.limitOn(), '限界に入った');
  assert.ok(!t.c.bound && !t.c.solo && !t.c.climax.isClimax(), 'すぐには果てない・捕まらない');
  assert.ok(t.c.hs.mp >= t.c.hs.maxMp * (1 - L.skillCap) - 1, '限界ゲージは 0 から（その技で少しだけ進む）');
  assert.ok(t.logs.some((l) => l.k === 'girlNote' && /限界/.test(l.p?.text)), '知らせ');
}
// ---- 限界：技 1 回で最大の 5% まで。拘束の外では、70 を越えない（女の子はとどめを刺せない）。どんな技でも、こぼれて濃くなる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.offerChoice = () => false;
  t.c.evadeChance = () => 0;
  t.c.enterLimit();
  const max = t.c.hs.maxMp;
  const d0 = t.c.expDensity?.() ?? 0;
  const s0 = t.c.spills().length;
  const mp0 = t.c.hs.mp;
  t.c.spillOtherOk = () => true;   // 2026-12-06：こぼれ技以外のこぼれは確率（spill.other.limit）。ここでは、通ったことにする
  withRandom(0.5, () => t.c.useSkill(e, 'kissVacuum', {}));   // 2026-12-06：こぼれ技以外のこぼれは確率（spill.other.limit）
  play(t.c);
  assert.ok(mp0 - t.c.hs.mp <= Math.round(max * L.skillCap) + 1, `技 1 回で 5% まで（${mp0 - t.c.hs.mp}）`);
  assert.ok(t.c.spills().length > s0, 'どんな技でも、こぼれる');
  assert.ok((t.c.expDensity?.() ?? 0) > d0, '濃くなる');
  for (let i = 0; i < 40; i++) { withRandom(0.5, () => t.c.useSkill(e, 'kissVacuum', {})); play(t.c); }
  assert.ok(t.c.hs.mp >= t.c.limitFloor(), '拘束の外では、70 を越えない');
  assert.ok(t.c.limitPct() <= 70);
  t.c.hs.mp = t.c.limitFloor();
  assert.equal(t.c.limitReading(), 70);
  assert.ok(t.c.limitPct() <= 70);
  assert.ok(!t.c.climax.isClimax() && !t.c.solo && !t.c.bound, 'とどめを刺せない');
  assert.equal(t.c.mpSpent(), false);
}
// ---- 拘束の中：焦らしながら、ゆっくり削る。0 で焦らし → 絶頂。絶頂で限界は終わる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.enterLimit();
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  assert.ok(t.c.bound);
  const mp0 = t.c.hs.mp;
  for (let i = 0; i < 20; i++) t.c.boundUpdate(0.1);   // 2 秒
  const took = mp0 - t.c.hs.mp;
  assert.ok(took <= t.c.hs.maxMp * (L.bindRatePerSec * 2 + L.bindBudgetMax) + 2, `ゆっくり（2 秒で ${took}）`);
  let sec = 0;
  for (; sec < 120 && !t.c.climax.isClimax(); sec += 0.1) t.c.boundUpdate(0.1);
  assert.ok(t.c.climax.isClimax(), `やがて果てる（${sec.toFixed(1)} 秒）`);
  assert.ok(sec > 15, 'なかなか果てさせてくれない');
  assert.ok(!t.c.limitOn() && !t.run.limit, '果てると、限界は終わる');
  assert.equal(t.c.limitPct(), 100, '演出中はてっぺんに保つ');
  t.c.climax.update(100);
  assert.equal(t.c.limitPct(), 0);
}
// ---- 拘束で我慢が尽きた：まず限界（限界ゲージは 0 から） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  t.c.hs.mp = 0;
  t.c.checkClimaxStart();
  assert.ok(t.c.limitOn() && t.c.hs.mp === t.c.hs.maxMp && !t.c.climax.isClimax(), '拘束で尽きても、まず限界');
}
// ---- 2026-12-02：焦らしは絶頂の直前だけ。我慢が少ないまま捕まっても、限界の前は焦らさない ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.stage.live = () => true;   // 演出が見えている扱い（焦らしは、演出が見えているときだけ）
  t.c.hs.mp = Math.round(t.c.hs.maxMp * 0.05);   // 我慢が少ない
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  t.c.updateEdge(0.1);
  assert.ok(!t.c.bound.edged, '限界の前は、焦らさない');
  t.c.bound.edged = true;   // 前に焦らしていても
  t.c.hs.mp = 0;
  t.c.checkClimaxStart();
  assert.ok(t.c.limitOn(), '我慢が尽きて、限界');
  assert.ok(!t.c.bound.edged && !t.c.bound.edge, '限界に入ると、焦らしはやり直し（最後の絶頂の前に焦らす）');
  t.c.hs.mp = Math.round(t.c.hs.maxMp * 0.05);   // 限界ゲージが満ちかけ
  t.c.updateEdge(0.1);
  assert.ok(t.c.bound.edged, '絶頂の直前（限界ゲージが満ちかけ）で、焦らす');
}
// ---- 2026-12-02：限界の中のこぼれ拘束は、限界ゲージを進めない（果てない拘束） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.enterLimit();
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  t.c.bound.spill = { by: e.id, skillId: 'kissHug', sec: 0, ticks: 0, nodes: 0 };
  const mp0 = t.c.hs.mp;
  for (let i = 0; i < 200; i++) t.c.limitUpdate(0.1);   // 20 秒
  assert.equal(t.c.hs.mp, mp0, 'もがけなくても、限界ゲージは進まない');
  assert.equal(t.c.limitCap(50), 0);
}
// ---- おねだり：目の前の子に、果てさせ方を選んでおねだりする ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  assert.equal(t.c.begTarget(), null, '限界でなければ、おねだりできない');
  t.c.enterLimit();
  t.hero.setDir(1, 0);
  assert.equal(t.c.begTarget(), e, '目の前の子');
  const opts = t.c.begOptions(e);
  assert.equal(opts.length, 3, 'おねだりの選択肢は 3 つ（2026-12-01）');
  assert.ok(opts[0].kind === 'bind' && opts[1].charm && opts[2].unique, '① 拘束で ② チャームポイントで ③ その子の固有');
  assert.match(opts[1].way, /^口で、イかせてほしい$/, 'キス小悪魔は、口で');
  const w0 = t.c.p.weak?.mouth ?? 0;
  { const r = Math.random; Math.random = () => 0.99; try { assert.ok(t.c.beg(e, opts.find((o) => o.kind === 'bind')), 'おねだりした（拘束）'); } finally { Math.random = r; } }   // 聞いてもらえない（refuse）が出ないように
  assert.ok(t.c.bound && t.run.limit.begged, '捕まえて、果てさせてくれる');
  assert.ok((t.c.p.weak?.mouth ?? 0) > w0, '受け入れると損：その部位に弱くなる');
  let sec = 0;
  for (; sec < 120 && !t.c.climax.isClimax(); sec += 0.1) t.c.boundUpdate(0.1);
  assert.ok(t.c.climax.isClimax(), '果てた');
  assert.ok(sec < 25, `おねだりすると、早く果てさせてくれる（${sec.toFixed(1)} 秒）`);
  // 見とれて：その子のシーン
  const u = setup();
  const g = u.exp.spawnEnemy('bustSuccubus', u.hero.tx + 1, u.hero.ty, 30);
  u.c.enterLimit();
  u.hero.setDir(1, 0);
  let scene = null;
  u.c.on('soloScene', (x) => { scene = x; });
  const charm = u.c.begOptions(g).find((o) => o.charm);
  const wb = u.c.p.weak?.bust ?? 0;
  assert.ok(u.c.beg(g, charm), 'おねだりした（チャームポイントで）');
  assert.ok(scene && u.c.solo, 'その子の胸で、果てるシーン');
  assert.ok((u.c.p.weak?.bust ?? 0) - wb >= B.limit.beg.weakPct * 2 - 1e-9, 'チャームポイントで、を選ぶと、その部位にとても弱くなる');
}
// ---- 聞いてもらえない子：こぼれ技を連発される・運ばれる（2026-12-01） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('smugAngel', t.hero.tx + 1, t.hero.ty, 30);
  t.c.enterLimit();
  t.hero.setDir(1, 0);
  const o = t.c.begOptions(e);
  assert.match(o[2].way, /ざこ認定/, '天使の固有のおねだり');
  const r = Math.random;
  Math.random = () => 0;
  try { assert.ok(t.c.beg(e, o[2])); } finally { Math.random = r; }
  assert.ok(!t.c.solo && !t.c.climax.isClimax(), '聞いてもらえず、果てない');
  assert.ok((e.begSpam ?? -1) >= t.exp.turnCount, 'こぼれ技を、連発される');
  const acts = [{ skillId: 'saRain', weight: 1, category: 'special' }, { skillId: 'saScore', weight: 1, category: 'special' }];
  t.c.begSpamWeights(e, acts);
  assert.ok(acts[0].weight > acts[1].weight * 10, 'こぼれ技ばかり選ぶ');
}
{
  const t = setup();
  t.exp.fountain = { x: t.hero.tx - 3, y: t.hero.ty, offered: 0 };
  const e = t.exp.spawnEnemy('tamer', t.hero.tx + 1, t.hero.ty, 30);
  t.c.enterLimit();
  t.hero.setDir(1, 0);
  const lv0 = t.save.currentRun.hero.level;
  const r = Math.random;
  Math.random = () => 0;
  try { t.c.beg(e, t.c.begOptions(e)[0]); } finally { Math.random = r; }
  assert.ok(!t.c.bound, '拘束してもらえず');
  assert.ok(t.exp.fountain.offered > 0 || t.save.currentRun.hero.level < lv0, '泉へ運ばれて、絞られた');
}
// ---- 限界のあいだの攻撃は、おねだりに ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.enterLimit();
  let req = null;
  t.exp.on('begRequest', (x) => { req = x; });
  const hp = e.hp;
  t.exp.doAttack(1, 0);
  assert.equal(req?.unit, e, '攻撃のかわりに、おねだりの画面');
  assert.equal(e.hp, hp, '叩かない');
}
// ---- 限界のあいだは、ほかの子のシーン（暴発など）では果てない ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.enterLimit();
  assert.equal(t.c.canSoloScene(), false, '限界のあいだは、おねだりのときだけ');
  assert.equal(t.c.startSoloScene([e], { kind: 'burst' }), false);
}
// ---- 限界：1 マス歩くのに 2 ターン ----
{
  const t = setup();
  const T0 = t.exp.turnCount ?? 0;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const d = dirs.find(([dx, dy]) => t.exp.walk(t.hero.tx + dx, t.hero.ty + dy));
  assert.ok(t.exp.doMove(d[0], d[1], false));
  const one = (t.exp.turnCount ?? 0) - T0;
  t.c.enterLimit();
  const T1 = t.exp.turnCount;
  const back = [-d[0], -d[1]];
  assert.ok(t.exp.doMove(back[0], back[1], false));
  assert.equal(t.exp.turnCount - T1, one * 2, `限界：1 マスに 2 ターン（${one} → ${t.exp.turnCount - T1}）`);
}
// ---- 限界：拘束されたら、もがけない（貢いでも抜けられない）。拘束されたままでも、おねだりできる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.enterLimit();
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  const p0 = t.c.bound.escapeProgress;
  for (let i = 0; i < 300; i++) t.c.struggle();
  assert.ok(t.c.bound && t.c.bound.escapeProgress === p0, 'もがけない');
  t.c.bound.escapeProgress = t.c.bound.requiredClicks;
  t.c.escapeBound();
  assert.ok(t.c.bound, '貢ぎなどで脱出が満ちても、抜けられない');
  assert.equal(t.c.begTarget(), e, '拘束している子に、おねだりできる');
  const o = t.c.begOptions(e);
  assert.equal(o.length, 1);
  assert.equal(o[0].kind, 'hurry');
  assert.ok(t.c.beg(e, o[0]) && t.run.limit.begged, 'このまま、果てさせて');
  let sec = 0;
  for (; sec < 60 && !t.c.climax.isClimax(); sec += 0.1) t.c.boundUpdate(0.1);
  assert.ok(t.c.climax.isClimax() && sec < 25, `早く果てる（${sec.toFixed(1)} 秒）`);
}
// ---- 限界：限界ゲージを進めない拘束でも、止まらない（しばらくすると、女の子が自分から削る） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.enterLimit();
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  t.c.limitCap = () => 0;   // 拘束のしくみでは、まったく削られない
  let sec = 0;
  for (; sec < 200 && !t.c.climax.isClimax(); sec += 0.1) t.c.boundUpdate(0.1);
  assert.ok(t.c.climax.isClimax(), `止まらずに、やがて果てる（${sec.toFixed(1)} 秒）`);
}
// ---- 拠点では、限界は解除（2026-12-02） ----
{
  const save = createBasicHeroSave();
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  exp.combat.enterLimit();
  assert.ok(save.currentRun.limit, '限界に入った');
  let off = false;
  exp.combat.on('limitChange', ({ on }) => { if (!on) off = true; });
  exp.startBase();
  assert.equal(save.currentRun.limit, null, '拠点では、限界は解除');
  assert.ok(off, '限界の曲・寄りも、もどる（limitChange）');
  assert.ok(!exp.combat.limitOn());
}
// ---- おねだりを断られて、抱え上げられる（2026-12-22）：0.6 秒のあいだに予告が取り消されても、落ちずに運ぶ。祭壇なら、その部位へ。自分の番で運んだあとは、二度運ばない ----
for (const mode of ['cleared', 'kept', 'acted']) {
  const t = setup();
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 1, t.hero.ty, 30);
  const target = { x: t.hero.tx + 3, y: t.hero.ty };
  t.c.enterLimit();
  t.c.begUniqueOf = () => ({ refuse: { chance: 1, mode: 'carry', line: '……' } });
  t.c.carryDestFor = () => ({ dest: 'altar', attr: 'bust', target });
  const went = [];
  t.c.carryDestAct = (u, tac) => went.push(tac);
  const wait = [];
  t.c.later = (sec, fn) => wait.push(fn);
  assert.ok(t.c.begRefuse(e, true));
  if (mode === 'cleared') { e.intent = null; t.c.tacticSync(); assert.equal(e.tactic, null, '予告が取り消された'); }
  if (mode === 'acted') { t.c.tacticAct(e, 1); assert.equal(went.length, 1, '自分の番で運んだ'); }
  for (const fn of wait) fn();
  assert.equal(went.length, 1, `${mode}：1 回だけ運ぶ`);
  assert.deepEqual([went[0].dest, went[0].attr], ['altar', 'bust'], '祭壇は、どの部位かも渡る');
  assert.equal(e.tactic, null);
}
console.log('test-limit: ok');
