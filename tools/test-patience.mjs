// File: tools/test-patience.mjs
// 2026-11-27：我慢（もとの MP）のしくみ・子ごとの責め方・技で付いたデバフの出る所・溜めのあいだは吸わない
//   我慢は削られるだけで、敵には渡らない（我慢だけの技では、主人公の経験値は減らず、敵も育たない）
//   経験値を吸う技は、経験値を直接吸う
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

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
  const fx = [];
  exp.combat.on('fx', (f) => fx.push(f));
  return { save, exp, c: exp.combat, hero: exp.hero, fx };
}
const put = (t, id, dx = 1, dy = 0) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const xp = (c) => [c.hs.level, c.hs.exp];
const play = (t) => { for (let i = 0; i < 200 && t.c.director.busy(); i++) t.c.director.update(0.05); };
const quiet = (t) => { t.c.offerChoice = () => false; t.c.evadeChance = () => 0; };

// ---- 我慢だけの技：我慢が削れるだけ。経験値は減らず、敵も育たない ----
{
  const t = setup();
  quiet(t);
  const e = put(t, 'kissDevil');
  const [lv0, ex0] = xp(t.c);
  const mp0 = t.c.hs.mp;
  const eExp0 = e.exp;
  t.c.useSkill(e, 'kissTriple', {});
  play(t);
  assert.ok(t.c.hs.mp < mp0, '我慢が削れた');
  assert.deepEqual(xp(t.c), [lv0, ex0], '経験値は減らない');
  assert.equal(e.exp, eExp0, '敵も育たない（我慢は渡らない）');
  assert.ok(t.fx.some((f) => f.type === 'damage' && String(f.text).startsWith('我慢 -')), '「我慢 -」と出る');
  assert.ok(!t.fx.some((f) => String(f.text ?? '').includes('MP')), 'MP という言葉は出ない');
}

// ---- 経験値を吸う技：経験値を直接吸う（敵が育つ） ----
{
  const t = setup();
  quiet(t);
  const e = put(t, 'kissDevil');
  const [lv0, ex0] = xp(t.c);
  const eExp0 = e.exp + e.level * 1e9;
  t.c.useSkill(e, 'kissVacuum', {});
  play(t);
  const [lv1, ex1] = xp(t.c);
  assert.ok(lv1 < lv0 || ex1 < ex0, '経験値が直接吸われた');
  assert.ok(e.exp + e.level * 1e9 > eExp0, '吸った子は育つ');
}

// ---- 拘束の絶頂：溜めのあいだ（絶頂の瞬間・最後のドレイン）は、拘束役が吸わない ----
{
  const t = setup();
  const e = put(t, 'peachGal');
  t.c.startBound(e, 'peachCushion', true, { answer: 'resist', drainMul: 1 });
  t.c.climax.phase = 'charge';   // 絶頂の瞬間の溜め
  t.c.climax.chargeElapsed = 0;
  const before = xp(t.c);
  t.c.climaxPulses(5);
  assert.deepEqual(xp(t.c), before, '絶頂の溜めのあいだは、吸わない');
  t.c.climax.phase = 'climax';
  t.c.climax.frozen = true;      // 最後のドレインの溜め
  t.c.climaxPulses(5);
  assert.deepEqual(xp(t.c), before, '最後のドレインの溜めのあいだも、吸わない');
  t.c.climax.frozen = false;
  for (let i = 0; i < 20; i++) t.c.climaxPulses(0.5);
  const after = xp(t.c);
  assert.ok(after[0] < before[0] || after[1] < before[1], '弾けたあとは、また吸う');
}

// ---- 子ごとの責め方：大きい胸の子はゆっくり押し当てる（回数はそのまま）・お尻の子は溜めが長い ----
{
  const t = setup();
  const CS = B.charmStrike;
  const succ = put(t, 'bustSuccubus');
  const p = t.c.strikePlan('succPafu', false, succ);
  assert.equal(p.style, 'press');
  assert.ok(p.gapSec >= CS.styles.press.gapMin, 'ゆっくり（拍の間が長い）');
  assert.equal(p.at.length, p.beats, '回数はそのまま');
  const sis = put(t, 'fallenSister', 0, 1);
  const base = t.c.strikePlan('sisterKneel', false, null);
  const h = t.c.strikePlan('sisterKneel', false, sis);
  assert.equal(h.style, 'charge');
  assert.equal(h.at.length, base.at.length, '溜めの長い子も、回数はそのまま');
  assert.ok(h.bloom.includes(0) && h.charge >= CS.styles.charge.chargeSec, '1 拍目の前に、長く溜める');
  assert.ok(h.lead > base.lead, '溜めのぶん、1 拍目が遅い');
  // お尻の子：上からゆっくり振り下ろし、落ちた瞬間が毎回「むわっ」
  const hip = put(t, 'hipOnee', 0, -1);
  const hb = t.c.strikePlan('hoShow', false, null);
  const s = t.c.strikePlan('hoShow', false, hip);
  assert.equal(s.style, 'slam');
  assert.equal(s.at.length, hb.pattern === 'steady' ? hb.beats : hb.at.length, '振り下ろす子も、回数はそのまま');
  assert.ok(s.gapSec >= CS.styles.slam.gapMin, '拍の間は、振り下ろせるだけ長い');
  assert.deepEqual(s.bloom, s.at.map((_, i) => i), '落ちた瞬間は、毎回むわっ');
  assert.equal(s.charge, CS.styles.slam.raiseSec, '振り下ろしているあいだが溜め');
  const st = t.c.strikeStage({ hits: {}, perHit: {} }, s, 'hip');
  assert.equal(st.se.filter((c) => c.id === 'muwa').length, s.at.length, 'むわっの音も、拍ごと');
  const kiss = put(t, 'kissDevil', -1, 0);
  assert.equal(t.c.strikePlan('kissTriple', false, kiss).style, undefined, '決めていない子は、いつもどおり');
}

// ---- ゆっくり押し当てられた：一時状態が付き、その名前はチャームポイントの絵の上に出る ----
{
  const t = setup();
  quiet(t);
  const succ = put(t, 'bustSuccubus');
  t.c.useSkill(succ, 'succAsk', {});
  play(t);
  assert.ok(t.c.conditions.has('limp'), '骨抜き（胸に沈められた）');
  const pop = t.fx.find((f) => f.type === 'callout' && f.text === '骨抜き');
  assert.ok(pop && pop.drain === succ.id && pop.hold, 'デバフは、その子のチャームポイントの絵の上に');
  assert.equal(t.c.debuffFrom, null, '技が終わったら、出す所は戻る');
}

// ---- 弱さ（永続デバフ）も、技で付いたら、その子の絵の上に ----
{
  const t = setup();
  const e = put(t, 'thighBunny');
  t.c.debuffFrom = e;
  t.c.gainWeakness('foot', 1, { delay: 0 });
  t.c.debuffFrom = null;
  const pop = t.fx.find((f) => f.type === 'callout' && String(f.text).startsWith('足に弱い +'));
  assert.ok(pop && pop.drain === e.id, '弱さも、その子の絵の上に');
}

// ---- イベントの責め：拍の間があいている（とくにセクシービーム） ----
{
  const G = B.girls;
  assert.ok(G.sexyBunny.event.roundGap.every((g) => g >= 0.34), 'ショータイムの光線は、間をたっぷり');
  for (const id of ['soleImp', 'traineeSuccubus', 'hipThief']) {
    const E = G[id].event ?? G[id].hame;
    if (E?.roundGap) assert.ok(E.roundGap.every((g) => g >= 0.24), `${id}：拍の間 0.24 秒以上`);
  }
}

console.log('test-patience: ok');
