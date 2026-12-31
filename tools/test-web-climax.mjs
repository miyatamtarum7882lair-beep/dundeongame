// File: tools/test-web-climax.mjs
// 2026-12-22：絶頂の拍ごとに、その子のスキルウェブが進む（ui/webClimax.js・ui/densityFeedFx.js・battle/combatTree.js）
//   ・拍ごとに進む・ノードは、点が届いたところで開く・終わったときは、本当のウェブと同じ・コマ数によらない・ウェブの点は変えない
//   ・果てた瞬間に、入る前の点が渡される・知らせ（webProgress）は、果て終わってから
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { addTreePoints, webPoints, treeView } from '../src/battle/skillTree.js';
import { webSnapshot } from '../src/battle/webProgress.js';

globalThis.Path2D ??= class { addPath() {} };   // 絵の形（ui/fxShapes.js）は、Node には無い。描かないので、空でよい
const { WebClimaxTrack } = await import('../src/ui/webClimax.js');
const { DensityFeedFx } = await import('../src/ui/densityFeedFx.js');

const SID = 'fallenSister';
const make = (pts = { charm: 0, cruel: 0, tease: 0 }) => ({ skillTrees: { [SID]: { pts: { ...pts }, complete: false } } });

// ---- 1 人ぶんの進み：拍ごとに進み、終わりは本物と同じ ----
function play({ fps, start, add, beats = 9, n = 9 }) {
  const p = make(start);
  const from = webPoints(p, SID);
  addTreePoints(p, SID, add, B);
  const real = JSON.stringify(p.skillTrees[SID].pts);
  const t = new WebClimaxTrack({ sid: SID, from, getP: () => p, B, beats });
  const sum = () => t.cur.charm + t.cur.cruel + t.cur.tease;
  const steps = [];
  const opened = [];
  let last = sum();
  for (let k = 0; k < n; k++) {
    const moved = t.beat(k === n - 1);
    const had = opened.length;
    for (let i = 0; i < fps; i++) opened.push(...t.update(1 / fps).map((o) => o.id));
    steps.push({ moved, d: sum() - last, open: opened.length - had });
    last = sum();
  }
  for (let i = 0; i < fps * 2; i++) t.update(1 / fps);
  assert.equal(JSON.stringify(p.skillTrees[SID].pts), real, '見せるだけ：本当の点は、変わらない');
  return { p, t, steps, opened };
}
{
  const r = play({ fps: 60, start: { charm: 12, cruel: 12, tease: 12 }, add: { charm: 9, cruel: 14, tease: 9 } });
  assert.ok(r.steps.every((s) => s.moved && s.d > 0), `どの拍でも進む：${r.steps.map((s) => s.d.toFixed(2))}`);
  assert.ok(r.steps.every((s, i) => i === 0 || s.open || r.steps[i - 1].open), `開かない拍は、続かない：${r.steps.map((s) => s.open)}`);
  assert.ok(r.opened.length >= 3, `ノードが開いた（${r.opened.length}）`);
  assert.equal(new Set(r.opened).size, r.opened.length, '同じノードは、1 回だけ');
  const real = webSnapshot(r.p, SID, B).ids;
  const was = webSnapshot(make({ charm: 12, cruel: 12, tease: 12 }), SID, B).ids;
  assert.deepEqual([...r.opened].sort(), real.filter((id) => !was.includes(id)).sort(), '開いたのは、本当に開いたノードだけ');
  assert.deepEqual([...r.t.got].sort(), [...real].sort(), '終わりは、本当のウェブと同じ');
  assert.ok(r.t.done(), '見せ終わる');
  assert.ok(r.t.next.every((f) => f.v >= 0 && f.v <= 1), '糸は、0〜1');
}
// 30 コマでも 120 コマでも、同じ拍で、同じノードが開く
{
  const a = play({ fps: 30, start: { charm: 3, cruel: 20, tease: 0 }, add: { charm: 10, cruel: 10, tease: 10 } });
  const b = play({ fps: 120, start: { charm: 3, cruel: 20, tease: 0 }, add: { charm: 10, cruel: 10, tease: 10 } });
  assert.deepEqual(a.opened, b.opened);
}
// 周の終わりをまたいでも、魔性・次の周の形で終わる。拍が多すぎても、少なすぎても、終わりは同じ
for (const n of [2, 9, 20]) {
  const r = play({ fps: 60, start: { charm: 78, cruel: 80, tease: 79 }, add: { charm: 30, cruel: 30, tease: 30 }, n });
  const view = treeView(r.p, SID, B);
  assert.equal(r.t.view.lap, view.lap, `周（拍 ${n}）`);
  assert.equal(r.t.complete, r.p.skillTrees[SID].complete);
  assert.deepEqual([...r.t.got].filter((id) => id !== 'c').sort(), [...webSnapshot(r.p, SID, B).ids].filter((id) => id !== 'c').sort());
}
// 入る点が無ければ、進まない
{
  const p = make({ charm: 5, cruel: 5, tease: 5 });
  const t = new WebClimaxTrack({ sid: SID, from: webPoints(p, SID), getP: () => p, B });
  assert.equal(t.beat(false), false);
  t.finish();
  for (let i = 0; i < 120; i++) t.update(1 / 60);
  assert.equal(t.count, 0);
  assert.ok(t.done());
}

// ---- 管の上の窓：拍（ぴゅっ）でだけ進む・途中の描き直しに、先を越されない・終わったら、ふつうの窓に戻る ----
{
  const p = make({ charm: 12, cruel: 12, tease: 12 });
  const F = new DensityFeedFx({ getP: () => p, getB: () => B });
  const se = [];
  F.playSE = (id) => se.push(id);
  const at = { x: 200, y: 300, r: 90 };
  const step = (sec) => { for (let i = 0; i < sec * 60; i++) { F.setHost(SID, at, 'シスター'); F.update(1 / 60); } };
  step(0.2);
  const from = { [SID]: webPoints(p, SID) };
  F.beginClimax({ from, sec: 11 });
  addTreePoints(p, SID, { charm: 9, cruel: 14, tease: 9 }, B);
  F.refresh(SID);
  step(1);
  const T = F.panel.track;
  assert.ok(T, '拍ごとに進む窓');
  assert.ok(T.cur.charm === 12 && T.complete === false, '果てる直前の形から');
  assert.equal(T.count, 0, '拍が来るまでは、開かない');
  assert.ok(F.panelBox(at).r > at.r, '少し大きい');
  assert.ok(Math.abs((F.panelBox(at).y + F.panelBox(at).r) - (at.y + at.r)) < 1e-6, '下のふちは、動かない');
  for (let k = 0; k < 8; k++) { F.launch({ x: 200, y: 450 }, { k: 0.5, sid: SID, panelAt: at }); step(0.9); }
  const mid = T.count;
  assert.ok(mid > 0, '拍で開いた');
  assert.ok(se.includes('enemyWebStep'));
  F.endClimax();
  F.endClimax();
  step(3);
  assert.ok(!F.climax && !F.panel.track, 'ふつうの窓に戻る');
  assert.deepEqual(F.panel.at, webPoints(p, SID), '窓は、いまの形');
  assert.equal(F.panelBox(at).r, at.r, 'もとの大きさ');
  assert.equal(F.takeClimaxSeen(SID), true, '右上の知らせは、いらない');
  assert.equal(F.takeClimaxSeen(SID), false, '次からは、出す');
  F.clear();
}

// ---- 途中から加わった子が正面に来ても、窓は、果てさせた子のまま（加わった子には点が入らないので、進まないウェブが出ていた。2026-12-31） ----
{
  const p = make({ charm: 12, cruel: 12, tease: 12 }), JOIN = 'thiefChan';
  const F = new DensityFeedFx({ getP: () => p, getB: () => B });
  const at = { x: 200, y: 300, r: 90 };
  const step = (sid, name, sec) => { for (let i = 0; i < sec * 60; i++) { F.setHost(sid, at, name); F.update(1 / 60); } };
  F.beginClimax({ from: { [SID]: webPoints(p, SID) }, names: { [SID]: 'シスター' }, sec: 11 });
  addTreePoints(p, SID, { charm: 9, cruel: 14, tease: 9 }, B);
  for (let k = 0; k < 8; k++) { F.launch({ x: 200, y: 450 }, { k: 0.5, sid: JOIN, panelAt: at }); step(JOIN, 'シーフちゃん', 0.9); assert.equal(F.panel.sid, SID, '窓は、進んでいる子'); }
  assert.ok(F.panel.track.count > 0, '拍で開いた');
  assert.equal(F.names[SID], 'シスター', '名前も、その子');
  F.endClimax();
  step(JOIN, 'シーフちゃん', 3);
  assert.equal(F.climax, null);
  assert.equal(F.panel.sid, JOIN, '見せ終わったら、いま相手をしている子に戻る');
  F.clear();
}

// ---- 戦闘：果てた瞬間に、入る前の点が渡される。知らせは、果て終わってから ----
{
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, hp: 9999, maxHp: 9999, mp: 0, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  const q = [];
  c.on('later', ({ sec, fn }) => q.push({ sec, fn }));
  const flush = () => { for (const x of q.splice(0)) x.fn(); };
  const got = [];
  const prog = [];
  c.on('climaxWebFrom', (o) => got.push(o));
  c.on('webProgress', (o) => prog.push(o));
  const e = exp.spawnEnemy(SID, exp.hero.tx + 1, exp.hero.ty, 1);
  c.climaxBinders = () => [{ unit: e, attr: null }];
  const before = webPoints(save.persistent, SID);
  let on = true;
  c.climax.isClimax = () => on;
  c.climaxKindStart();
  assert.equal(got.length, 1);
  assert.deepEqual(got[0].from[SID], before, '入る前の点');
  assert.equal(got[0].names[SID], e.name, 'その子の名前も');
  assert.notDeepEqual(webPoints(save.persistent, SID).pts, before.pts, '点は、すぐ入っている');
  flush();
  assert.equal(prog.length, 0, '果てているあいだは、知らせない');
  assert.ok(c.webFlushHeld);
  on = false;
  c.webFlushAfterClimax();
  flush();
  assert.ok(prog.some((o) => o.speciesId === SID), '果て終わってから、知らせる');
  assert.ok(!c.webFlushHeld && !c.webFlushSet);
  // 途中で打ち切られても（climaxEnd が来ない）、次に進んだとき、まとめて出る
  prog.length = 0;
  on = true;
  c.treeGain(e, { charm: 20, cruel: 20, tease: 20 }, e);
  flush();
  assert.equal(prog.length, 0);
  on = false;
  c.treeGain(e, { charm: 20, cruel: 20, tease: 20 }, e);
  flush();
  assert.equal(prog.length, 1, 'ためたままにならない');
}
console.log('test-web-climax: ok');
