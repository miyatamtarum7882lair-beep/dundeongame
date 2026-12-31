// File: tools/test-climax-pair.mjs
// 2026-12-22：絶頂のしかたを 2 つ重ねて名乗る（battle/climaxKind.js）・限界のとどめ（連携・最上位技・宣言）と、足したおねだり（battle/combatLimit.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { CLIMAX_KINDS, CLIMAX_SUB_ORDER, climaxLabel } from '../src/data/climaxKinds.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { climaxKindMethods } from '../src/battle/climaxKind.js';
import { addTreePoints, climaxPoints } from '../src/battle/skillTree.js';
import { GIRL_BEG } from '../src/data/girlBegs.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { setGauge } from './testFixtures.mjs';

const F = B.limit.finish;
const later = [];
function setup({ hold = false } = {}) {
  const save = createDefaultSave();
  save.currentRun.hero.level = 3000;
  setGauge(save, 800);
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  later.length = 0;
  exp.combat.on('later', ({ fn }) => (hold ? later.push(fn) : fn()));
  const ev = { kinds: [], texts: [], scenes: [] };
  exp.combat.on('climaxKind', (k) => ev.kinds.push(k));
  exp.combat.on('fx', (f) => { if (f.type === 'callout') ev.texts.push(f.text); });
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun, ev };
}
const put = (t, id, dx = 1, dy = 0) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const always = (v, f) => { const r = Math.random; Math.random = () => v; try { return f(); } finally { Math.random = r; } };
const gauge = (t, k) => { t.c.hs.mp = Math.round(t.c.hs.maxMp * k); };

// ---- 2 つめの選び方と、名乗り ----
{
  const make = ({ bound = null, solo = null, run = {}, turn = 10, declare = null } = {}) => ({ ...climaxKindMethods, B, bound, solo, lastDeclareFire: declare, save: { currentRun: { ...run } }, exp: { turnCount: turn }, expDensity: () => 0 });
  const bind = (n = 1, x = {}) => ({ binders: Array.from({ length: n }, () => ({})), ...x });
  const of = (o) => { const c = make(o).classifyClimax(); return [c.kind, c.sub]; };
  assert.deepEqual(of({ bound: bind() }), ['bind', null], '拘束だけ');
  assert.deepEqual(of({ bound: bind(1, { answer: 'accept' }) }), ['selfAccept', null], '「拘束で」は、重ねて言わない');
  assert.deepEqual(of({ bound: bind(3, { answer: 'accept', edgeRounds: 2 }) }), ['selfAccept', 'crowd'], '寸止めの決壊より、めずらしいほう');
  assert.deepEqual(of({ bound: bind(1, { answer: 'accept', edgeRounds: 2 }) }), ['selfAccept', 'edgeBreak']);
  assert.deepEqual(of({ bound: bind(3, { edgeRounds: 2 }), run: { afterglowTurns: 2 } }), ['edgeBreak', 'crowd']);
  assert.deepEqual(of({ solo: { kind: 'skill' }, run: { afterglowTurns: 2 } }), ['afterglow', 'skill']);
  assert.deepEqual(of({ solo: { kind: 'skill' } }), ['skill', null]);
  assert.deepEqual(of({ solo: { kind: 'combo' }, run: { afterglowTurns: 2 } }), ['combo', 'afterglow'], '連携は、追い絶頂の下に隠れない');
  assert.deepEqual(of({ solo: { kind: 'ultimate', begged: true } }), ['ultimate', 'selfAccept'], 'おねだりした最上位技');
  assert.deepEqual(of({ solo: { kind: 'gaze', begged: true } }), ['selfAccept', 'gaze']);
  assert.deepEqual(of({ solo: { kind: 'gaze' }, declare: 10 }), ['declared', 'gaze']);
  assert.deepEqual(of({ bound: bind(3, { answer: 'accept', edgeRounds: 2 }), run: { climaxShown: { crowd: 1 } } }), ['selfAccept', 'edgeBreak'], 'その冒険で、まだ名乗っていないほう');
  assert.deepEqual(of({ bound: bind(2, { combo: {} }) }), ['combo', null], '連携拘束のまま果てた');
  assert.equal(climaxLabel('skill'), '技で果てる', 'ひとつなら、今までどおり');
  assert.equal(climaxLabel('afterglow', 'skill'), '追い絶頂・技で');
  assert.equal(climaxLabel('ultimate', 'selfAccept'), '最上位技で・自分から');
  assert.deepEqual([...CLIMAX_SUB_ORDER].sort(), Object.keys(CLIMAX_KINDS).filter((k) => k !== 'bind').sort(), '「拘束で」のほかは、どれも重なれる');
}

// ---- 重なったときの、点・吸う量・弱さ ----
{
  const t = setup();
  const pts = t.c.climaxPairPoints('kissDevil', { kind: 'edgeBreak', sub: 'crowd', deep: false }, ['edgeBreak', 'crowd', 'bind']);
  const a = climaxPoints('kissDevil', 'edgeBreak', false, B);
  const b = climaxPoints('kissDevil', 'crowd', false, B);
  for (const k of ['charm', 'cruel', 'tease']) assert.ok(Math.abs((pts[k] ?? 0) - (a[k] ?? 0) - (b[k] ?? 0) * B.climaxPair.points) < 1e-9, `${k}：2 つめは半分`);
  // 得意な果て方（kissDevil は「見とれて」）が 3 つめに隠れていても、半分は入る
  const hid = t.c.climaxPairPoints('kissDevil', { kind: 'edgeBreak', sub: 'crowd', deep: false }, ['edgeBreak', 'crowd', 'gaze']);
  assert.ok((hid.charm ?? 0) > (pts.charm ?? 0), '隠れた得意も、生きる');
  t.c.climaxBinders = () => [];
  t.c.climaxKind = { kind: 'edgeBreak', sub: 'afterglow', deep: false };
  assert.equal(t.c.climaxKindDrainMul(), Math.max(B.climaxKinds.edgeBreak.drainMul, B.climaxKinds.afterglow.drainMul), '吸う量は、強いほう');
}

// ---- 限界のとどめ：連携。絶頂ゲージが半分を切る前は果てず、切ってからは果てる ----
{
  const t = setup();
  const a = put(t, 'plumpGal', 1, 0);
  const b = put(t, 'bustSuccubus', -1, 0);
  t.c.enterLimit();
  t.c.comboAttack(a, b);
  assert.equal(t.ev.kinds.length, 0, '限界に入ってすぐの連携では、果てない（収穫の時間）');
  assert.ok(t.c.limitOn(), '限界のまま');
}
{
  const t = setup();
  const a = put(t, 'plumpGal', 1, 0);
  const b = put(t, 'bustSuccubus', -1, 0);
  t.c.enterLimit();
  gauge(t, F.at - 0.05);
  t.c.girlRealtime(0.016);
  assert.ok(t.run.limit.brink && t.ev.texts.some((x) => /ひと押し/.test(x)), '半分を切ったことを、知らせる');
  t.c.comboAttack(a, b);
  assert.equal(t.ev.kinds[0]?.kind, 'combo', '連携で果てる');
  assert.ok(!t.c.limitOn(), '限界は、果てて終わる');
}
// ---- 果てない組は、とどめにならない ----
{
  const t = setup();
  const a = put(t, 'sweetOnee', 1, 0);
  const b = put(t, 'pinkBreathImp', -1, 0);
  t.c.enterLimit();
  gauge(t, 0.4);
  t.c.comboAttack(a, b);
  assert.equal(t.ev.kinds.length, 0, '果てない組は、寸前で止める');
}

// ---- 限界のとどめ：最上位技 ----
{
  const ult = 'kissSoul';
  assert.ok(SKILL_DEFS[ult].ultimate && !SKILL_DEFS[ult].setup);
  const run = (k, skillId) => {
    const t = setup();
    const e = put(t, 'kissDevil');
    t.c.enterLimit();
    gauge(t, k);
    const mp0 = t.c.hs.mp;
    always(0.99, () => { t.c.useSkill(e, skillId, { choiceResolved: true }); for (let i = 0; i < 400 && t.c.director.busy?.() !== false; i++) t.c.director.update(0.05); });
    return { t, took: mp0 - t.c.hs.mp };
  };
  const hi = run(1, ult);
  assert.equal(hi.t.ev.kinds.length, 0, 'ゲージがたっぷりなら、最上位技でも果てない');
  assert.ok(hi.took > hi.t.c.hs.maxMp * B.limit.skillCap + 1 && hi.took <= hi.t.c.hs.maxMp * F.ultCap + 1, `最上位技は、ふつうの技より大きく削る（${hi.took}）`);
  const lo = run(F.at - 0.05, ult);
  assert.equal(lo.t.ev.kinds[0]?.kind, 'ultimate', '半分を切っていれば、最上位技で果てる');
  const plain = run(F.at - 0.05, 'kissTriple');
  assert.equal(plain.t.ev.kinds.length, 0, 'ふつうの技では、果てない');
}
// ---- 予告の札「受けると、果てる」は、本当に果てるものにだけ付く ----
{
  const t = setup();
  const [a, b] = [put(t, 'plumpGal', 1, 0), put(t, 'bustSuccubus', -1, 0)];      // 果てる組
  const [c, d] = [put(t, 'sweetOnee', 0, 1), put(t, 'pinkBreathImp', 0, -1)];   // 果てない組
  const mark = (e, it) => { e.intent = it; t.c.markIntentEdge(e); return Boolean(e.intent.finish); };
  const all = () => [mark(a, { kind: 'combo', partnerId: b.id }), mark(c, { kind: 'combo', partnerId: d.id }), mark(a, { kind: 'combo', partnerId: -1 }),
    ...['kissSoul', 'maidUltKnee', 'maidUltReport', 'kissTriple'].map((id) => mark(a, { kind: 'special', skillId: id }))];
  t.c.enterLimit();
  assert.ok(all().every((x) => !x), 'ゲージがたっぷりなら、どれにも付かない');
  gauge(t, F.at - 0.05);
  assert.deepEqual(all(), [true, false, false, true, false, false, false], '果てる組・その場で決まる最上位技だけ（果てない組・相方がいない・捕まえる・仕込む・ふつうの技には、付かない）');
}
// ---- おあずけ（南京錠・札・鍵）のあいだは、とどめも刺せない ----
{
  const t = setup();
  t.c.enterLimit();
  gauge(t, 0.3);
  assert.ok(t.c.limitFinishReady());
  t.c.lockOn = () => true;
  assert.ok(!t.c.limitFinishReady(), 'おあずけのあいだは、だめ');
}

// ---- おねだり：最上位技で・ふたりで ----
{
  const t = setup();
  const e = put(t, 'kissDevil');
  t.c.enterLimit();
  t.hero.setDir(1, 0);
  assert.ok(!t.c.begOptions(e).some((o) => o.ult), '覚えていなければ、選べない');
  addTreePoints(t.save.persistent, 'kissDevil', { charm: 60, cruel: 60, tease: 60 }, B);
  const o = t.c.begOptions(e).find((x) => x.ult);
  assert.ok(o && SKILL_DEFS[o.skillId].ultimate, 'ウェブで覚えた最上位技を、選べる');
  assert.ok(always(0.99, () => t.c.beg(e, o)));
  assert.deepEqual([t.ev.kinds[0]?.kind, t.ev.kinds[0]?.sub], ['ultimate', 'selfAccept'], '〈最上位技で・自分から〉');
  assert.match(t.ev.kinds[0].label, /^最上位技で・自分から$/);
}
for (const [a, b, name] of [['plumpGal', 'bustSuccubus', '果てる組'], ['sweetOnee', 'pinkBreathImp', '果てない組でも、おねだりなら']]) {
  const t = setup();
  const e = put(t, a, 1, 0);
  const m = put(t, b, -1, 0);
  t.c.enterLimit();
  t.hero.setDir(1, 0);
  const o = t.c.begOptions(e).find((x) => x.kind === 'combo');
  assert.ok(o && o.mateId === m.id, `${name}：ふたりで、を選べる`);
  assert.ok(t.c.begOptions(e).length <= 5, '選択肢は、多くて 5 つ');
  assert.ok(always(0.99, () => t.c.beg(e, o)));
  assert.deepEqual([t.ev.kinds[0]?.kind, t.ev.kinds[0]?.sub], ['combo', 'selfAccept'], `${name}：〈連携で・自分から〉`);
  assert.ok(!t.ev.texts.some((x) => /寸前で、止められた/.test(x)), `${name}：止められた、とは出さない`);
}
{
  const t = setup();
  const e = put(t, 'kissDevil');
  t.c.enterLimit();
  assert.ok(!t.c.begOptions(e).some((o) => o.kind === 'combo'), '相方がいなければ、ふたりでは、出ない');
}

// ---- おねだり：その子ならではの果て方 ----
for (const [id, kind] of [['sexyBunny', 'beamed'], ['hipOnee', 'countered'], ['hipThief', 'cornered'], ['princess', 'cloned']]) {
  assert.ok(ENEMIES_BY_ID[id] && SKILL_DEFS[GIRL_BEG[id].skillId], `${id}：技がある`);
  const t = setup();
  const e = put(t, id);
  t.c.enterLimit();
  t.hero.setDir(1, 0);
  const o = t.c.begOptions(e).find((x) => x.unique);
  assert.equal(o.tag, kind);
  assert.ok(always(0.99, () => t.c.beg(e, o)), id);
  assert.deepEqual([t.ev.kinds[0]?.kind, t.ev.kinds[0]?.sub], [kind, 'selfAccept'], `${id}：${climaxLabel(kind, 'selfAccept')}`);
}

// ---- おねだり：数えて（宣言）。すぐには果てず、3 回めで果てる。離れて耐えれば、取り消せる ----
for (const id of Object.keys(GIRL_BEG).filter((k) => GIRL_BEG[k].kind === 'declare')) {
  const t = setup();
  const e = put(t, id);
  t.c.enterLimit();
  t.hero.setDir(1, 0);
  const o = t.c.begOptions(e).find((x) => x.unique);
  assert.equal(o.kind, 'declare');
  assert.ok(always(0.99, () => t.c.beg(e, o)));
  assert.equal(t.ev.kinds.length, 0, `${id}：その場では果てない`);
  assert.equal(t.c.declare?.left, B.limit.beg.declareCount);
  for (let i = 0; i < B.limit.beg.declareCount; i++) t.c.declareTick(e);
  assert.deepEqual([t.ev.kinds[0]?.kind, t.ev.kinds[0]?.sub], ['declared', 'selfAccept'], `${id}：宣言どおり（ゲージが残っていても、頼んだとおりに）`);
}
{
  const t = setup();
  const e = put(t, 'jitoMaid');
  t.c.enterLimit();
  t.hero.setDir(1, 0);
  always(0.99, () => t.c.beg(e, t.c.begOptions(e).find((x) => x.unique)));
  for (let i = 0; i < B.signature.declare.resistNeed; i++) t.c.declareResist('離れた');
  assert.equal(t.c.declare, null, '離れて耐えれば、まだ取り消せる');
  assert.equal(t.ev.kinds.length, 0);
}
// ---- 宣言のとどめ（おねだりでなく） ----
for (const [k, want] of [[1, 0], [F.at - 0.05, 1]]) {
  const t = setup();
  const e = put(t, 'jitoMaid');
  t.c.enterLimit();
  gauge(t, k);
  t.c.startDeclare(e, { count: 1 });
  t.c.declareTick(e);
  assert.equal(t.ev.kinds.length, want, want ? '半分を切っていれば、宣言どおりに果てる' : 'たっぷりなら、果てない');
  if (want) assert.equal(t.ev.kinds[0].kind, 'declared');
}
// ---- 限界の決まりの外（begging）だけでは、「自分から」にならない（耳・お腹のスライムなど、女の子が果てさせるもの） ----
{
  const t = setup();
  const e = put(t, 'kissDevil');
  t.c.enterLimit();
  t.c.begging = true;
  try { assert.ok(t.c.startSoloScene([e], { kind: 'skill', skillName: 'お腹のスライム' })); } finally { t.c.begging = false; }
  assert.deepEqual([t.ev.kinds[0]?.kind, t.ev.kinds[0]?.sub], ['skill', null]);
  assert.ok(!t.c.begWish && !t.c.begging, '印は、残らない');
}
// ---- 拘束のおねだり：「自分から」が重なる ----
{
  const t = setup();
  const e = put(t, 'kissDevil');
  t.c.enterLimit();
  t.c.startBound(e, 'kissHug', true, { answer: 'resist', drainMul: 1 });
  always(0.99, () => t.c.beg(e, t.c.begOptions(e)[0]));
  assert.ok(t.c.bound.begged);
  assert.ok(t.c.climaxKindMatches().includes('selfAccept'));
}
// ---- 寸止めの決壊：果てる寸前で、2 回以上止められてから（人が多いだけでは、ならない） ----
{
  const A = B.scent.again;
  const start = (n, taste) => {
    const t = setup();
    const e = put(t, 'kissDevil');
    t.c.stage.live = () => true;
    t.c.enterLimit();
    t.c.startBound(e, 'kissHug', true, { answer: 'resist', drainMul: 1 });
    for (let i = 1; i < n; i++) t.c.bound.binders.push({ ...t.c.bound.binders[0], unit: put(t, 'kissDevil', 0, i % 2 ? 1 : -1) });
    t.c.startEdge();
    t.c.bound.edge.taste = { ...t.c.bound.edge.taste, id: taste };
    return t;
  };
  const p = (n, taste) => {   // もう一度、止められる割合（境目の乱数を、二分で探す）
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; const t = start(n, taste); if (always(m, () => t.c.edgeAgain())) lo = m; else hi = m; }
    return lo;
  };
  assert.ok(Math.abs(p(1, 'rich') - p(4, 'rich')) < 1e-3, '囲む人数には、よらない');
  assert.ok(p(1, 'rich') > p(1, 'aged') && p(1, 'aged') > p(1, 'sweet') && p(1, 'sweet') > p(1, 'fresh'), '濃いめ好きほど、止める');
  assert.ok(p(1, 'rich') < 0.5, '止められないことのほうが多い');

  const t = start(4, 'rich');
  t.c.bound.condense = B.scent.condenseMax;
  assert.ok(!t.c.climaxKindMatches().includes('edgeBreak'), '4 人に囲まれて、凝縮が上限でも、1 回だけなら、決壊ではない');
  const ed = t.c.bound.edge;
  const dur = ed.dur;
  ed.t = dur;
  assert.ok(always(0, () => t.c.edgeAgain()), '合図の瞬間に、また止められる');
  assert.ok(ed.phase === 'edge' && ed.t === 0 && Math.abs(ed.dur - dur * A.secMul) < 1e-9, '2 回めは、短い');
  assert.ok(t.ev.texts.some((x) => /もう一度、寸止め.*2 回め/.test(x)));
  assert.ok(t.c.climaxKindMatches().includes('edgeBreak'), '2 回止められてからなら、決壊');
  assert.ok(always(0, () => t.c.edgeAgain()), '3 回めまでは、ある');
  assert.ok(Math.abs(ed.dur - dur * A.secMul) < 1e-9, '3 回めは、2 回めと同じ長さ');
  assert.ok(!always(0, () => t.c.edgeAgain()), `${A.max} 回で、おしまい（いつまでも止められない）`);
}
console.log('climax-pair: all ok');
