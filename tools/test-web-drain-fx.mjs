// File: tools/test-web-drain-fx.mjs
// 勇者のウェブを吸われる見せ場（2026-12-31。battle/combatWebDrain.js・ui/fx/webDrain.js）
//   合図：段が上がる・間があくと 1 段から・負けの最後の拍で満開・見えない子は見せない・拾われたときは主人公の側を鳴らさない
//   絵：窓はいつも 1 つ・ほかの子が吸うと、その子のうしろへ移る・名前は、宝石が着いた順に替わる・いつかは必ず消える
import assert from 'node:assert/strict';
import { plainFloor } from './testFixtures.mjs';
import { B } from '../src/data/balance.js';
import { createDefaultSave, newRunHero } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/tiles.js';
import { webDrainItems, levelRadius, gemSeat, webDrainSpot, WEB_DRAIN } from '../src/ui/fx/webDrain.js';
import { WEB_DRAIN_SYNTH } from '../src/core/webDrainSynth.js';
import { SE_TABLE } from '../src/data/seTable.js';

let clock = 5000;
performance.now = () => clock;

function setup() {
  const save = createDefaultSave();
  const run = save.currentRun;
  run.stageId = 'dungeon';
  run.hero = newRunHero(save.persistent, B.battle.levelUp, 9999);
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  plainFloor(exp);
  exp.arena = null;
  const m = exp.map, x = Math.floor(m.w / 2), y = Math.floor(m.h / 2);
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
    const n = (y + j) * m.w + x + i;
    m.tiles[n] = TILE.FLOOR; m.deco[n] = 0;
    if (m.height) m.height[n] = 0;
  }
  Object.assign(m, { columns: null, posts: null, columnLinks: null, stairMeta: null, arches: null, bridges: null, skyBridges: null });
  let seen = true;
  m.isVisible = () => seen;
  exp.traps = []; exp.units = [exp.hero];
  exp.hero.moveTo(x, y); exp.hero.beginTurn();
  const girl = (key, dx) => { const e = exp.spawnEnemy(key, x + dx, y, 30); e.appearFx = null; return e; };
  const a = girl('kissDevil', 1), b = girl('kissDevil', -1);
  exp.refresh();
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  const got = { fx: [], se: [], loss: [] };
  c.on('fx', (e) => { if (e.type === 'webDrain') got.fx.push(e); });
  c.on('se', (e) => got.se.push(e));
  c.on('heroWebLoss', (e) => got.loss.push(e));
  const clear = () => { got.fx.length = got.se.length = got.loss.length = 0; };
  return { c, exp, a, b, got, clear, hide: (v) => { seen = !v; } };
}

const points = { points: { charm: 4, cruel: 4, tease: 4 }, talk: 1 };

// ---- 合図：吸うたびに段が上がり、間があくと 1 段から ----
{
  const { c, a, got, clear, hide } = setup();
  assert.ok(c.absorbHeroNode(a, points), 'ノードを 1 つ吸える');
  assert.equal(got.fx.length, 1, '見せ場は 1 回');
  const e = got.fx[0];
  assert.equal(e.n, 1);
  assert.equal(e.nodes.length, 1);
  assert.ok(e.title && !/[:]/.test(e.title), `名前が出る（${e.title}）`);
  assert.equal(e.label, `${e.title}……`);
  assert.ok(Math.hypot(e.from.x - e.to.x, e.from.y - e.to.y) > 20, '主人公の側と、女の子の側は、別の場所');
  const feast = got.se.filter((s) => s.id === 'webFeast');
  assert.equal(feast.length, 1);
  assert.deepEqual([feast[0].tx, feast[0].ty], [a.tx, a.ty], '満ちる音は、その子の場所から');
  assert.equal(feast[0].params.more, false);
  assert.equal(got.se.filter((s) => s.id === 'webWither').length, 1);
  assert.equal(got.se.find((s) => s.id === 'webWither').tx, undefined, 'しぼむ音は、まん中から');
  assert.equal(got.loss.length, 1);
  assert.equal(got.loss[0].shown, true, '見せ場を見せたら、前からの音は重ねない');

  for (const want of [2, 3, 4, 5, 6, 6]) { clock += 1000; clear(); c.absorbHeroNode(a, points); assert.equal(got.fx[0].n, want, `続けて吸うと ${want} 段`); }
  assert.equal(got.se.find((s) => s.id === 'webFeast').params.k, 1);
  assert.equal(got.se.find((s) => s.id === 'webFeast').params.more, true);
  clock += B.heroWebFx.drain.chainSec * 1000 + 50;
  clear(); c.absorbHeroNode(a, points);
  assert.equal(got.fx[0].n, 1, '間があくと、1 段から');

  // 見えない子は、見せない（前からの音だけ）
  hide(true); clear(); clock += 5000;
  c.absorbHeroNode(a, points);
  assert.equal(got.fx.length, 0);
  assert.equal(got.se.filter((s) => s.id === 'webFeast').length, 0);
  assert.equal(got.loss[0]?.shown, false);
}

// ---- 合図：床の物を拾われた・まとめて吸われた・負けの最後の拍 ----
{
  const { c, a, got, clear } = setup();
  assert.equal(c.webDrainFx(['charmMinor1'], a, 'taken'), true);
  assert.equal(got.fx[0].taken, true);
  assert.equal(got.se.filter((s) => s.id === 'webWither').length, 0, '拾われたときは、主人公の側は鳴らない（落としたときに、もう鳴った）');
  clear(); clock += 5000;
  c.webDrainFx(['charmZ5', 'cruelZ5', 'teaseZ5'], a, 'absorb', { done: true });
  assert.equal(got.fx[0].n, B.heroWebFx.drain.max, '最後の拍は、満開');
  assert.match(got.fx[0].title, /　ほか 2$/);
  assert.equal(got.fx[0].label, '3 個、失った');
  assert.equal(c.webDrainFx([], a, 'absorb'), false);
  assert.equal(c.webDrainFx(['charmZ5'], null, 'absorb'), false);
}

// ---- 絵：窓は 1 つ・次の子へ移る・名前は着いた順・必ず消える ----
{
  const fx = { items: [], toScreen: (x, y) => ({ x, y }), scaleAt: () => 1 };
  const add = (over = {}) => {
    const e = { key: 1, from: { x: 0, y: 0 }, to: { x: 90, y: 0 }, color: '#ff66aa', nodes: [{ color: '#ffcc66' }], title: '踏み込み斬り', label: '踏み込み斬り……', n: 1, seed: 3, ...over };
    fx.items.push(...webDrainItems(e, fx));
    return e;
  };
  const step = (sec) => {
    for (let t = 0; t < sec - 1e-9; t += 1 / 60) {
      for (const it of fx.items) { it.age += 1 / 60; it.step?.(it, 1 / 60); }
      fx.items = fx.items.filter((it) => it.age < it.life);
    }
  };
  const bloom = () => fx.items.filter((it) => it.kind === 'webBloom');
  add();
  assert.equal(bloom().length, 1);
  assert.equal(fx.items.filter((it) => it.kind === 'webGem').length, 1);
  assert.equal(fx.items.filter((it) => it.kind === 'webCrest').length, 1);
  assert.equal(webDrainSpot(fx), null, '開く前は、明るい丸も無い');
  step(1.2);
  assert.ok(webDrainSpot(fx).r > levelRadius(1), '開いた窓のまわりを、明るく残す');
  // 同じ子が続けて吸う：窓は同じ・段が上がる
  const e2 = add({ n: 2, title: '旋風斬り' });
  assert.equal(e2.level, 2);
  assert.equal(bloom().length, 1);
  // 着くまでは、前の名前のまま。着いたら替わる
  const title = () => bloom()[0].hits.filter((h) => h.at <= bloom()[0].age).at(-1).title;
  step(0.5); assert.equal(title(), '踏み込み斬り');
  step(0.7); assert.equal(title(), '旋風斬り');
  // ほかの子が吸う：窓は増えず、その子のうしろへ移って、色も替わる
  add({ key: 2, to: { x: -120, y: 10 }, color: '#aa66ff', n: 3, title: '入れ替わり' });
  assert.equal(bloom().length, 1);
  step(WEB_DRAIN.land + 0.3);
  assert.deepEqual([bloom()[0].x, bloom()[0].y].map(Math.round), [-120, 10]);
  assert.equal(bloom()[0].color, '#aa66ff');
  assert.ok(Math.abs(bloom()[0].r - levelRadius(3)) < 12, '窓は、段の大きさへ');
  // 段は、6 で止まる。宝石は 12 まで
  for (let i = 0; i < 20; i++) { add({ n: 9 }); step(0.2); }
  assert.equal(bloom().length, 1);
  assert.equal(bloom()[0].level, 6);
  assert.ok(bloom()[0].gems.length <= 12);
  step(WEB_DRAIN.land + WEB_DRAIN.hold + WEB_DRAIN.fold + 0.5);
  assert.equal(fx.items.length, 0, 'ぜんぶ消える');
  // 冠の席は、重ならない
  const seats = Array.from({ length: 12 }, (_, i) => gemSeat(i, 100));
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) assert.ok(Math.hypot(seats[i].x - seats[j].x, seats[i].y - seats[j].y) > 20, `${i} と ${j} の席`);
}

// ---- 音 ----
for (const id of ['webFeast', 'webWither']) { assert.ok(SE_TABLE[id], `${id} が音の表にある`); assert.equal(typeof WEB_DRAIN_SYNTH[id], 'function'); }

console.log('test-web-drain-fx: OK');
