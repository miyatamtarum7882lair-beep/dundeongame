// File: tools/test-fin-suck.mjs
// 2026-12-16：必殺ゲージに吸いつく（battle/combatFinSuck.js）・必殺ゲージの見た目（ui/finGauge.js）・濃さの管の先端のふくらみ（ui/densityGauge.js）
//   口の子だけ・となりだけ・ゲージが少ないと吸わない・吸うたびに減る・turns 回で離れる・離れれば外れる・とどまると堕ち度・階をまたがない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { FinGauge } from '../src/ui/finGauge.js';
import { tubePath, tubeHalfAt, tubeBulge } from '../src/ui/densityGauge.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { HeroWebHud } from '../src/ui/heroWebHud.js';
import { drawMeltNode } from '../src/ui/meltNode.js';

const S = B.finSuck;
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup(gauge = 100) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  save.currentRun.floor = 2;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(2);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  save.currentRun.finGauge = gauge;
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const girl = (t, id, dx = 1, dy = 0) => { const u = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); u.noticed = true; return u; };
const listen = (c, name) => { const a = []; c.on(name, (ev) => a.push(ev)); return a; };
const nextTurn = (t) => { t.exp.turnCount = (t.exp.turnCount ?? 0) + 1; };

assert.ok(SE_TABLE.statVacuum && SE_TABLE.statVacuumGulp, 'ちゅうちゅうの音');

// 口の子だけ・となりだけ・ゲージが少ないとしない
{
  const t = setup();
  const far = girl(t, 'kissDevil', 3, 0);
  assert.equal(withRandom(0, () => t.c.finSuckAct(far)), false, '離れていると、吸わない');
  const other = girl(t, 'hoseOnee', 0, 1);
  assert.equal(withRandom(0, () => t.c.finSuckAct(other)), false, '口の子でなければ、吸わない');
  const t2 = setup(5);
  const e2 = girl(t2, 'kissDevil', 1, 0);
  assert.equal(withRandom(0, () => t2.c.finSuckAct(e2)), false, 'ゲージが少ないと、吸わない');
}

// 吸いつく → 吸うたびに減る → turns 回で離れる。その子が強くなる・濃さが上がる・とどまると堕ち度
{
  const t = setup(B.heroFinisher.max);
  const e = girl(t, 'kissDevil', 1, 0);
  const ev = listen(t.c, 'finSuck');
  let sting = 0;
  t.c.fallSting = (k) => { sting += k; };
  const b0 = e.girlBoost ?? 1;
  assert.equal(withRandom(0, () => t.c.finSuckAct(e)), true, '吸いつく');
  assert.ok(t.c.finSuckState, '吸いついている');
  assert.ok(t.run.finGauge < B.heroFinisher.max, '最初のひと吸い');
  assert.equal(sting, 0, '最初のひと吸いでは、堕ち度はつかない');
  const other = girl(t, 'kissBunny', 0, 1);
  assert.equal(withRandom(0, () => t.c.finSuckAct(other)), false, '吸いつくのは、ひとりずつ');
  let g = t.run.finGauge;
  for (let i = 1; i < S.turns; i++) {
    nextTurn(t);
    assert.equal(withRandom(0.5, () => t.c.finSuckAct(e)), true, '次の番も吸う');
    assert.ok(t.run.finGauge < g, '吸うたびに減る');
    g = t.run.finGauge;
  }
  assert.equal(t.c.finSuckState, null, `${S.turns} 回で離れる`);
  assert.ok(ev.some((x) => x.phase === 'end' && x.done), 'ちゅぽんっ');
  assert.ok((e.girlBoost ?? 1) > b0, '吸った力は、その子のもの');
  assert.ok(sting > 0, '吸われているのに、とどまった：堕ち度');
}

// 離れれば外れる（何も吸われない）
{
  const t = setup(B.heroFinisher.max);
  const e = girl(t, 'kissDevil', 1, 0);
  withRandom(0, () => t.c.finSuckAct(e));
  const g = t.run.finGauge;
  t.hero.moveTo(t.hero.tx - 3, t.hero.ty);
  nextTurn(t);
  withRandom(0.5, () => t.c.finSuckAct(e));
  assert.equal(t.c.finSuckState, null, '離れれば、外れる');
  assert.equal(t.run.finGauge, g, '外れたら、もう吸われない');
}

// 階をまたがない
{
  const t = setup(B.heroFinisher.max);
  const e = girl(t, 'kissDevil', 1, 0);
  withRandom(0, () => t.c.finSuckAct(e));
  t.c.finSuckFloorStart();
  assert.equal(t.c.finSuckState, null);
}

// 見た目：ゲージは吸われるとゆっくり減る・くちびるが出て、離れると消える
{
  const g = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
  const fg = new FinGauge();
  const fin = { icon: '⚔', color: '#ffd36b' };
  let time = 0;
  const step = (k, n = 1) => { for (let i = 0; i < n; i++) { time += 1 / 30; fg.draw(g, 100, 54, 168, 28, { fin, k, ready: k >= 1, hover: false, sealed: 0, time }); } };
  step(1, 5);
  fg.event({ phase: 'latch', color: '#ff6fb5' });
  fg.event({ phase: 'pulse' });
  step(0.6, 3);
  assert.ok(fg.shown > 0.6 && fg.shown < 1, 'ゆっくり減っていく');
  assert.ok(fg.lips && fg.lips.k > 0, 'くちびるが吸いついている');
  fg.event({ phase: 'end', done: true });
  step(0.6, 90);
  assert.ok(Math.abs(fg.shown - 0.6) < 0.01, '追いつく');
  assert.equal(fg.lips, null, '離れたら消える');

  // 管の先端：少しふくらむ
  const w = 22;
  const b = tubeBulge(w);
  assert.ok(b > 0 && b < w * 0.3, '少しだけ');
  assert.ok(tubeHalfAt(0, 0, w, 300, b, 12) > w / 2 + b * 0.5, '先端は太い');
  assert.equal(tubeHalfAt(0, 0, w, 300, b, 200), w / 2, '胴は、もとの太さ');
  tubePath(g, 0, 0, w, 300, 10, b);
}
// 濃さの 1 周は 1000（2026-12-16：10 倍）
assert.equal(B.expDensity.layer, 1000);
assert.ok(SE_TABLE.webMelt, 'とろける音');
// ウェブのノードが、濃さにとろけて管へ届く（ui/heroWebHud.js meltNodes）：届いたら onArrive。途中も描ける
{
  const g = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
  const p = createDefaultSave().persistent;
  const hud = new HeroWebHud({ getP: () => p });
  hud.place({ cx: 200, cy: 600, r: 48, mouthA: -2.3, join: { x: 124, y: 540 } });
  let got = 0;
  hud.meltNodes(2, () => { got += 1; });
  assert.ok(hud.meltBusy());
  for (let i = 0; i < 60 * 8; i++) { hud.update(1 / 60); hud.drawMelts(g, i / 60); }
  assert.equal(got, 2, '2 つとも、管に届いた');
  assert.equal(hud.meltBusy(), false, 'とけた跡も、やがて消える');
  drawMeltNode(g, 10, 10, 5, { t: 1, melt: 1, seed: 3, dir: 0.5, speed: 1 });
}
console.log('fin suck: ok');
