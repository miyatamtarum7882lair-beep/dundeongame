// File: tools/test-otama.mjs
// 2026-12-15：おたま肥大魔法（battle/combatOtama.js・data/otamaLines.js・ui/otamaFx.js）と、濃さの管の体積・混ざったウェブ
//   魔法を使う子だけが、近くから唱える・重ねは最大まで・ターンでとける・歩くたびにこすれて濃くなる・
//   金的でよけいにこぼれる・もみほぐしがよく効く・拠点へ戻ったら濃さ 0 と魔法もとける・
//   濃いほど、次の絶頂で吸われるウェブが増える（最後のドレインで、その数だけノードが吸われる）・管の体積は 10 倍まで
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { OTAMA_CASTERS, OTAMA_CAST_LINES, OTAMA_RUB_LINES, OTAMA_HIT_LINES } from '../src/data/otamaLines.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { autoBuyHeroWeb } from '../src/battle/heroWeb.js';
import { OtamaFx } from '../src/ui/otamaFx.js';
import { DensityGauge, VOL_MAX, tubeScale } from '../src/ui/densityGauge.js';
import { ownedHeroNodes } from '../src/battle/spill/common.js';

const O = B.otama;
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  save.currentRun.floor = 2;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  save.persistent.rp = 4000;
  autoBuyHeroWeb(save.persistent);
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(2);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 6; y < exp.map.h - 6 && !s; y++) for (let x = 6; x < exp.map.w - 6 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const girl = (t, id, dx = 1, dy = 0) => { const u = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); u.noticed = true; return u; };
const listen = (c, name) => { const a = []; c.on(name, (ev) => a.push(ev)); return a; };
const nextTurns = (t, n) => { t.exp.turnCount = (t.exp.turnCount ?? 0) + n; };

// データ：唱える子は、みんな実在して、言葉の型がある
for (const [id, kind] of Object.entries(OTAMA_CASTERS)) {
  assert.ok(ENEMIES_BY_ID[id], `おたま肥大の子 ${id} がいる`);
  assert.ok(OTAMA_CAST_LINES[kind]?.length, `${id} の言葉の型 ${kind}`);
}
assert.ok(OTAMA_RUB_LINES.length && OTAMA_HIT_LINES.length);
const casterId = Object.keys(OTAMA_CASTERS)[0];

// 唱える：魔法を使う子だけ・近くから・重ねは最大まで
{
  const t = setup();
  const far = girl(t, casterId, O.range + 2, 0);
  assert.equal(withRandom(0, () => t.c.otamaAct(far)), false, '遠いと、唱えない');
  const other = girl(t, 'hoseOnee', 0, 1);
  assert.equal(withRandom(0, () => t.c.otamaAct(other)), false, '魔法を使う子でなければ、唱えない');
  const e = girl(t, casterId, 2, 0);
  assert.equal(withRandom(0.99, () => t.c.otamaAct(e)), false, '確率に外れると、ふつうに動く');
  assert.equal(withRandom(0, () => t.c.otamaAct(e, true)), false, '拘束の番には、しない');
  assert.equal(t.c.otamaSwell(), 1, 'はじめは、ふつうの大きさ');
  const casts = listen(t.c, 'otama');
  assert.equal(withRandom(0, () => t.c.otamaAct(e)), true, '近くの子が、唱える');
  assert.equal(casts.length, 1);
  assert.equal(casts[0].start, true);
  assert.equal(t.c.otamaStacks(), 1);
  assert.ok(t.c.otamaSwell() > 1, '玉がふくらむ');
  assert.equal(withRandom(0, () => t.c.otamaAct(e)), false, '同じ子は、すぐには唱えない（cooldown）');
  for (let i = 0; i < O.maxStacks + 2; i++) { nextTurns(t, O.cooldown); t.run.otama.turns = 1; withRandom(0, () => t.c.otamaAct(e)); }
  assert.equal(t.c.otamaStacks(), O.maxStacks, `重ねは ${O.maxStacks} まで`);
  assert.equal(t.run.otama.turns, O.turns, '重ねると、数え直し');
  nextTurns(t, O.cooldown);
  assert.equal(withRandom(0, () => t.c.otamaAct(e)), false, '最大で、まだ長く残っているうちは唱えない');
  assert.ok(Math.abs(t.c.otamaSwell() - (1 + O.swellPerStack * O.maxStacks)) < 1e-9);
}

// 歩くたびに、こすれて濃くなる・ターンでとける
{
  const t = setup();
  const e = girl(t, casterId, 2, 0);
  assert.equal(t.c.otamaStep(), 0, 'ふくらんでいなければ、何もない');
  withRandom(0, () => t.c.otamaAct(e));
  const rubs = listen(t.c, 'otamaRub');
  const d0 = t.c.expDensity();
  const g = t.c.otamaStep();
  assert.ok(g > 0 && t.c.expDensity() > d0, `こすれて濃くなる（+${g}）`);
  assert.equal(rubs.length, 1, '見た目へ');
  // 実際に 1 歩あるいても、こすれる
  const d1 = t.c.expDensity();
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let moved = false;
  for (const [dx, dy] of dirs) {
    const x = t.hero.tx + dx; const y = t.hero.ty + dy;
    if (!t.exp.map.isWalkable(x, y) || t.exp.units.some((u) => u !== t.hero && u.tx === x && u.ty === y)) continue;
    t.exp.doMove(dx, dy, false);
    moved = true;
    break;
  }
  assert.ok(moved, '動ける所がある');
  assert.ok(rubs.length >= 2 && t.c.expDensity() > d1, '1 歩あるくと、こすれる');
  const ends = listen(t.c, 'otamaEnd');
  t.run.otama.turns = 2;
  t.c.otamaTurn();
  assert.ok(t.c.otamaOn());
  t.c.otamaTurn();
  assert.equal(t.c.otamaOn(), false, 'ターンでとける');
  assert.equal(t.run.otama, null);
  assert.equal(ends.length, 1);
  assert.equal(t.c.otamaSwell(), 1, 'もとの大きさ');
}

// 金的でよけいにこぼれる・もみほぐしがよく効く
{
  const t = setup();
  assert.deepEqual(t.c.otamaKickBonus(), { levels: 0, nodes: 0 });
  assert.equal(t.c.otamaKneadMul(), 1);
  t.run.otama = { stacks: 1, turns: 5, color: '#ff6fb5' };
  assert.deepEqual(t.c.otamaKickBonus(), { levels: O.kickLevels, nodes: O.kickNodeAt <= 1 ? 1 : 0 });
  t.run.otama.stacks = O.kickNodeAt;
  assert.equal(t.c.otamaKickBonus().nodes, 1, `重ね ${O.kickNodeAt} から、ノードも +1`);
  assert.ok(Math.abs(t.c.otamaKneadMul() - (1 + O.kneadPerStack * O.kickNodeAt)) < 1e-9);
  // 金的が当たると、ふだんより多くノードがこぼれる
  const e = girl(t, 'hoseOnee', 1, 0);
  const nodes0 = ownedHeroNodes(t.save.persistent).length;
  t.c.fallSting = () => {};
  withRandom(0, () => t.c.kickAct(e));
  nextTurns(t, 1);
  withRandom(0.5, () => t.c.kickAct(e));
  assert.equal(t.exp.spills.filter((s) => s.kind === 'node').length, B.kick.nodes + 1, 'ふくらんだ玉からは、ノードがよけいにこぼれる');
  assert.ok(ownedHeroNodes(t.save.persistent).length <= nodes0 - B.kick.nodes - 1);
  assert.ok(t.exp.spills.filter((s) => s.kind === 'exp').length >= B.kick.levels, '経験値もこぼれる');
}

// 拠点へ戻ったら：濃さ 0・魔法もとける
{
  const t = setup();
  t.run.expDensity = 420;
  t.run.otama = { stacks: 2, turns: 6, color: '#ff6fb5' };
  const evs = listen(t.c, 'expDensity');
  const ends = listen(t.c, 'otamaEnd');
  t.c.baseReset();
  assert.equal(t.run.expDensity, 0, '濃さは 0');
  assert.equal(t.run.otama, null, '魔法もとける');
  assert.ok(evs.some((ev) => ev.reset && ev.total === 0));
  assert.equal(ends.length, 1);
  assert.equal(ends[0].quiet, true, '拠点では、しゅるる……を出さない');
}

// 混ざったウェブ：濃いほど、次の絶頂で吸われるノードが増える（最大まで・持っている分まで）
{
  const t = setup();
  const W = B.expDensity.webMix;
  const per = B.expDensity.expPer;
  assert.equal(t.c.climaxWebCount(0), 0);
  assert.equal(t.c.climaxWebCount((W.perMul - 0.01) / per), 0, '倍率が少し上がっただけでは、混ざらない');
  assert.equal(t.c.climaxWebCount(W.perMul / per + 0.001), 1, `×${1 + W.perMul} で 1 つ`);
  assert.equal(t.c.climaxWebCount(9 / per), Math.min(W.max, Math.floor(9 / W.perMul)), '×10 で最大');
  assert.equal(t.c.climaxWebCount(1e6), W.max, '最大より多くは混ざらない');
  // 最後のドレイン：その数だけ、拘束している子に吸われる
  const e = girl(t, casterId, 1, 0);
  const nodes0 = ownedHeroNodes(t.save.persistent).length;
  const drains = listen(t.c, 'climaxWebDrain');
  const absorb = t.c.absorbHeroNode.bind(t.c);
  let absorbed = 0;
  t.c.absorbHeroNode = (u, o) => { const r = absorb(u, o); if (r) absorbed += 1; return r; };
  const n = t.c.climaxWebDrain({ webN: 3 }, [{ unit: e }]);
  assert.equal(n, 3);
  assert.equal(drains.length, 1);
  assert.equal(absorbed, 3, '混ざっていた 3 つのノードが吸われる');
  assert.ok(ownedHeroNodes(t.save.persistent).length <= nodes0 - 3);
  assert.equal(t.c.climaxWebDrain({ webN: 0 }, [{ unit: e }]), 0, '混ざっていなければ、何もない');
  assert.equal(t.c.climaxWebDrain({ webN: 2 }, []), 0, '吸う子がいなければ、何もない');
}

// 濃さの管の体積：濃いほど大きく、10 倍まで
{
  const gauge = new DensityGauge(B);
  assert.equal(gauge.volume(), 1);
  gauge.shown = 300;
  assert.ok(Math.abs(gauge.volume() - (1 + 300 * B.expDensity.expPer)) < 1e-9);
  gauge.shown = 1e6;
  assert.equal(gauge.volume(), VOL_MAX, '10 倍まで');
  const a = tubeScale(1);
  const z = tubeScale(VOL_MAX);
  assert.equal(a.w * a.w * a.h, 1);
  // 2026-12-20：いちばん大きいとき、長さは 1.3 倍ほど・太さは 1.7 倍ほど（ふくれ具合は、ひかえめ）
  assert.ok(z.h > 1.15 && z.h < 1.35, `いちばん大きいときの長さ（×${z.h.toFixed(2)}）`);
  assert.ok(z.w > 1.6 && z.w < 1.85, `いちばん大きいときの太さ（×${z.w.toFixed(2)}）`);
  { const m = tubeScale(4); assert.ok(m.w > a.w && m.w < z.w && m.h > a.h && m.h < z.h, '濃いほど、太く・長く'); }
  gauge.webMix = 3;
  gauge.frags = [{}, {}, {}];
  gauge.resetLevel();
  assert.equal(gauge.shown, 0);
  assert.equal(gauge.volume(), 1, '拠点へ戻ったら、すぐ細く');
  assert.equal(gauge.frags.length, 0);
}

// 見た目：むくむくっとふくらみ、こすれ、とけて戻る
{
  const fx = new OtamaFx();
  const geo = { lx: 66, ly: 635, lr: 42, wx: 182, wy: 635, wr: 48, labelLeft: 150, labelY: 380, turns: 5 };
  const g = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
  assert.equal(fx.active(), false);
  fx.cast({ color: '#ff6fb5', stacks: 2 });
  const target = 1 + 2 * O.swellPerStack;
  let peak = 1;
  for (let i = 0; i < 40; i++) { fx.update(1 / 60, target); fx.draw(g, geo); peak = Math.max(peak, fx.swell()); }
  assert.ok(peak > target, `少し行きすぎる（${peak.toFixed(3)} > ${target.toFixed(3)}）`);
  assert.ok(peak < target + 0.15, '行きすぎすぎない');
  for (let i = 0; i < 4; i++) fx.update(0.5, target);   // ヘッドレスの遅いコマでも、ばねが暴れない
  assert.ok(Math.abs(fx.swell() - target) < 0.01, 'ふくらんだまま落ち着く');
  assert.ok(fx.throb() >= 1);
  fx.rub();
  assert.ok(fx.sparks.length > 0 && fx.pops.length > 0, 'こすれた光と言葉');
  fx.end();
  for (let i = 0; i < 400; i++) { fx.update(1 / 60, 1); fx.draw(g, geo); }
  assert.ok(Math.abs(fx.swell() - 1) < 0.001, 'もとの大きさへ');
  assert.equal(fx.active(), false, '終われば消える');
}
// 2026-12-18：ふくらむのはオーブだけ。ふくらんだ 2 つは内側へ寄って押し合い（ふれた側が平たく）、こすれるたびに上下にすれ違う
{
  const fx = new OtamaFx({});
  const geo = (s) => ({ lx: 66, ly: 600, lr: 49 * s, wx: 182, wy: 600, wr: 51 * s });
  const none = fx.press(geo(1));
  assert.deepEqual(none.level, { dx: 0, dy: 0, sx: 1, sy: 1 }, 'ふくらんでいなければ、そのまま');
  for (let i = 0; i < 300; i++) fx.update(1 / 60, 1.13);
  const p1 = fx.press(geo(fx.swell()));
  const G1 = geo(fx.swell());
  const right = G1.lx + p1.level.dx + G1.lr * p1.level.sx;
  const left = G1.wx + p1.web.dx - G1.wr * p1.web.sx;
  assert.ok(Math.abs(right - left) < 0.01, `1 段でも、ふれ合う（${right.toFixed(1)} と ${left.toFixed(1)}）`);
  assert.ok(p1.level.sx < 1 && p1.web.sx < 1 && p1.level.sy > 1, 'ふれた側が平たくつぶれて、縦に張る');
  assert.ok(Math.abs((G1.lx + p1.level.dx - G1.lr * p1.level.sx) - (G1.lx - G1.lr)) < 16.01, '外側のふちは、大きく動かない');
  for (let i = 0; i < 300; i++) fx.update(1 / 60, 1.39);
  const p3 = fx.press(geo(fx.swell()));
  assert.ok(p3.level.sx < p1.level.sx, 'ふくらむほど、深く押し合う');
  fx.rub();
  for (let i = 0; i < 16; i++) fx.update(1 / 60, 1.39);
  const a = fx.press(geo(fx.swell()));
  assert.ok(Math.sign(a.level.dy) === -Math.sign(a.web.dy) && Math.abs(a.level.dy) > 2, 'こすれると、上下にすれ違う');
  fx.rub();
  for (let i = 0; i < 16; i++) fx.update(1 / 60, 1.39);
  const b = fx.press(geo(fx.swell()));
  assert.ok(Math.sign(b.level.dy) !== Math.sign(a.level.dy), '次は逆へ');
  assert.ok(fx.contact(), 'ふれ合う所がある（こすれた光・言葉の出る所）');
}
console.log('otama: ok');
