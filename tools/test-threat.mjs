// File: tools/test-threat.mjs
// 2026-11-29：緊迫感（battle/combatThreat.js・ui/offscreenCues.js・ui/drainFxMath.js の threat・core/bgm.js の緊張の層）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { edgeAlpha } from '../src/ui/drainFxMath.js';
import { createOffscreenCues } from '../src/ui/offscreenCues.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  return { save, exp, c: exp.combat, hero: exp.hero };
}

const spawnAt = (t, id, x, y) => { const p = t.exp.freeNear(x, y) ?? { x, y }; return t.exp.spawnEnemy(id, p.x, p.y, 30); };
// ---- 見つかった瞬間 ----
{
  const t = setup();
  const e = spawnAt(t, 'nekoMaid', t.hero.tx + 5, t.hero.ty);
  const fx = [];
  const se = [];
  t.c.on('fx', (x) => fx.push(x));
  t.c.on('se', (x) => se.push(x));
  assert.equal(t.c.noticeCheck(e, { aware: true, seen: true, dist: 5 }), true, '初めて気づいた：止まる');
  assert.ok(e.noticed);
  assert.ok(fx.some((x) => x.type === 'callout' && x.text === '♡！'), '♡！');
  assert.equal(se.filter((x) => x.id === 'noticeSting').length, 1, '刺しの音');
  assert.equal(t.c.noticeCheck(e, { aware: true, seen: true, dist: 4 }), false, '2 回目は止まらない');
  // 同じターンに、もう 1 人：音は 1 回だけ
  const e2 = spawnAt(t, 'kissDevil', t.hero.tx - 5, t.hero.ty);
  t.c.noticeCheck(e2, { aware: true, seen: true, dist: 5 });
  assert.equal(se.filter((x) => x.id === 'noticeSting').length, 1, '同じターンの音は 1 回');
  // すぐそば・見えていない・いいカモ：止まらない
  const e3 = spawnAt(t, 'loveBunny', t.hero.tx + 2, t.hero.ty + 2);
  assert.equal(t.c.noticeCheck(e3, { aware: true, seen: true, dist: 2 }), false, 'すぐそばでは止まらない');
  assert.ok(e3.noticed);
  const e4 = spawnAt(t, 'sexyBunny', t.hero.tx, t.hero.ty + 5);
  assert.equal(t.c.noticeCheck(e4, { aware: true, seen: false, dist: 5 }), false, '見えていなければ止まらない');
  const e5 = spawnAt(t, 'twinAngel', t.hero.tx, t.hero.ty - 5);
  assert.equal(t.c.noticeCheck(e5, { aware: true, seen: true, dist: 5, kamo: true }), false, 'いいカモは自分の知らせ');
  // 気づかないまま forgetTurns ターン：また見つかる
  for (let i = 0; i < B.threat.notice.forgetTurns; i++) t.c.noticeCheck(e, { aware: false });
  assert.ok(!e.noticed, '見失う');
  t.exp.turnCount = (t.exp.turnCount ?? 0) + 1;
  assert.equal(t.c.noticeCheck(e, { aware: true, seen: true, dist: 6 }), true, 'また見つかる');
}
// ---- 敵の番で：見つかった番は、動かない ----
{
  const t = setup();
  const e = spawnAt(t, 'nekoMaid', t.hero.tx + 4, t.hero.ty);
  t.exp.refresh();
  const before = { x: e.tx, y: e.ty };
  withRandom(0.5, () => t.exp.actEnemy(e, false));
  assert.ok(e.noticed, '気づいた');
  assert.deepEqual({ x: e.tx, y: e.ty }, before, '見つかった番は、止まる');
  withRandom(0.5, () => t.exp.actEnemy(e, false));
  assert.ok(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) < 4 || e.intent, '次の番から、迫ってくる');
}
// ---- 危険度 ----
{
  const t = setup();
  assert.equal(t.c.threatTarget(), 0, 'だれもいない');
  const far = spawnAt(t, 'nekoMaid', t.hero.tx + 8, t.hero.ty);
  far.noticed = true;
  const a1 = t.c.threatTarget();
  const near = spawnAt(t, 'kissDevil', t.hero.tx + 2, t.hero.ty);
  near.noticed = true;
  const a2 = t.c.threatTarget();
  assert.ok(a1 > 0 && a2 - a1 > a1, `近いほど危ない（${a1.toFixed(2)} → ${a2.toFixed(2)}）`);
  far.shotAim = 0.5;
  assert.ok(t.c.threatTarget() > a2, '構えていると、もっと');
  t.c.hs.mp = t.c.hs.maxMp * 0.05;
  const a3 = t.c.threatTarget();
  assert.ok(a3 > a2 && a3 <= 1, '我慢が少ないと、もっと（1 まで）');
  t.c.bound = { binders: [] };
  assert.equal(t.c.threatTarget(), 0, '拘束中は 0（拘束の演出と重ねない）');
  t.c.bound = null;
  near.hiding = true;
  far.shotAim = null;
  t.c.hs.mp = t.c.hs.maxMp;
  assert.ok(t.c.threatTarget() < a1 + 1e-9, '隠れている子は数えない');
}
// ---- 画面のふち：危険度で濃くなる（上限は同じ） ----
{
  const e = B.drainFx.edge;
  const base = { mpRatio: 1, time: 0.3, membrane: 0, climaxProgress: null, mode: 'full' };
  const a0 = edgeAlpha(base, e);
  const a1 = edgeAlpha({ ...base, threat: 1 }, e);
  assert.ok(a1 > a0, 'ふちが濃くなる');
  assert.ok(edgeAlpha({ ...base, mpRatio: 0, threat: 1 }, e) <= e.capAlpha + 1e-9, '上限は同じ');
}
// ---- BGM の緊張の層 ----
{
  const { BgmPlayer } = await import('../src/core/bgm.js');
  globalThis.window ??= { setInterval: () => 1, clearInterval: () => {} };
  const bgm = new BgmPlayer({ audio: {}, B });
  bgm.layers.threat = 0.1;
  assert.ok(!bgm.layerActive());
  bgm.layers.threat = 0.5;
  assert.ok(bgm.layerActive(), '危険度が高いと、緊張の層');
}
// ---- 画面の外の気配 ----
{
  const t = setup();
  const e = spawnAt(t, 'loveBunny', t.hero.tx + 9, t.hero.ty);
  const hb = t.c.body(t.hero);
  // 主人公を画面の真ん中に置く変換
  const toScreen = (x, y) => ({ x: x - hb.x + B.render.logicalWidth / 2, y: y - hb.y + 30 + B.render.logicalHeight / 2 });
  const cues = createOffscreenCues({ B, combat: t.c, exploration: t.exp, toScreen });
  let fills = 0;
  const anyFn = () => {};
  const g = new Proxy({}, { get: (o, k) => (k === 'fill' ? () => { fills += 1; } : k === 'createRadialGradient' ? () => ({ addColorStop: anyFn }) : k in o ? o[k] : anyFn), set: (o, k, v) => { o[k] = v; return true; } });
  cues.draw(g);
  assert.equal(fills, 0, '気づいていない子は出さない');
  e.noticed = true;
  const p = toScreen(t.c.body(e).x, t.c.body(e).y - 30);
  cues.draw(g);
  if (p.x > B.render.logicalWidth - B.threat.cue.margin) assert.ok(fills > 0, '画面の外の、気づいた子：矢印');
  fills = 0;
  e.hiding = true;
  cues.draw(g);
  assert.equal(fills, 0, '隠れている子は出さない');
  e.hiding = false;
  t.c.bound = { binders: [] };
  fills = 0;
  cues.draw(g);
  assert.equal(fills, 0, '拘束中は出さない');
}
console.log('test-threat: ok');
