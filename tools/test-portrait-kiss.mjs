// 2026-12-14：肖像画のキス（battle/combatPortraitKiss.js）
//   肖像画の投げキッスをわざと受け続ける → 絵の正面へ吸い寄せられ、直接キス → 離れれば振りほどける／夢中なら、うしろから本人が来て果てる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  const c = exp.combat;
  // 肖像画（主人公の 3 マス北。正面は 2 マス北）
  const p = { tx: s.x, ty: s.y - 3, kind: 'portrait', prop: { kissStatue: true, portrait: true, girl: 'secretarySucc', hp: Infinity, t: 0, aim: null } };
  exp.mansion = { ...(exp.mansion ?? {}), portraitUnits: [p] };
  const scenes = [];
  c.startSoloScene = (units, o) => { scenes.push({ units, o, begging: c.begging }); return true; };
  return { save, exp, c, hero: exp.hero, p, scenes };
}
const C = B.portraitKiss;
const shot = (t, self = 'still') => ({ sp: 'statueKiss', src: { x: t.p.tx, y: t.p.ty }, self });
const tick = (t, sec, paused = false) => { for (let i = 0; i < Math.ceil(sec / 0.1); i++) t.c.portraitKissRealtime(0.1, paused); };
const pull = (t) => { for (let i = 0; i < C.need; i++) t.c.portraitKissNote(shot(t)); };

// ---- 数値 ----
{
  assert.ok(C && C.need >= 2 && C.kissSec > 0 && C.tickSec > 0 && C.maxSec > C.pullSec + C.kissSec + C.behindSec, 'balance.portraitKiss');
}

// ---- わざとでなければ、数えない・回数が足りなければ、まだ ----
{
  const t = setup();
  for (let i = 0; i < 5; i++) t.c.portraitKissNote(shot(t, null));
  assert.equal(t.c.portraitKiss ?? null, null, 'よけようとして当たった：吸い寄せられない');
  for (let i = 0; i < C.need - 1; i++) t.c.portraitKissNote(shot(t));
  assert.equal(t.c.portraitKiss ?? null, null, 'まだ足りない');
  // 古いもの（windowTurns より前）は数えない
  t.exp.turnCount = (t.exp.turnCount ?? 0) + C.windowTurns + 1;
  t.c.portraitKissNote(shot(t));
  assert.equal(t.c.portraitKiss ?? null, null, '古い分は流れる');
}

// ---- 吸い寄せ → キス（我慢が削れる）→ 離れれば、振りほどける ----
{
  const t = setup();
  const fall0 = t.save.currentRun.fall ?? 0;
  pull(t);
  const k = t.c.portraitKiss;
  assert.ok(k, '吸い寄せられた');
  assert.deepEqual([t.hero.tx, t.hero.ty], [t.p.tx, t.p.ty + 1], '絵の正面へ');
  assert.ok(t.exp.turnLockSec > 0, '吸い寄せのあいだは動けない');
  tick(t, C.pullSec + 0.2);
  assert.equal(k.phase, 'kiss');
  const mp0 = t.c.hs.mp;
  tick(t, C.tickSec * 3);
  assert.ok(t.c.hs.mp < mp0, 'キスのあいだ、我慢が削れる');
  t.hero.moveTo(t.hero.tx, t.hero.ty + 1);
  tick(t, 0.1);
  assert.equal(t.c.portraitKiss, null, '離れたら、振りほどけた');
  assert.equal(t.scenes.length, 0, 'シーンにはならない');
  void fall0;
}

// ---- 夢中 → うしろから本人 → シーン（限界の決まりの外） ----
{
  const t = setup();
  pull(t);
  tick(t, C.pullSec + C.kissSec + 0.4);
  const k = t.c.portraitKiss;
  assert.ok(k && k.phase === 'behind', 'うしろから来る');
  const g = k.girl;
  assert.equal(g.speciesId, 'secretarySucc', '絵の子、本人');
  assert.ok(Math.max(Math.abs(g.tx - t.hero.tx), Math.abs(g.ty - t.hero.ty)) <= 1, 'すぐうしろ');
  tick(t, C.behindSec + 0.2);
  assert.equal(t.c.portraitKiss, null);
  assert.equal(t.scenes.length, 1, 'そのまま果てる');
  assert.equal(t.scenes[0].units[0], g);
  assert.equal(t.scenes[0].begging, true, '限界の決まりの外');
  assert.ok(!t.c.begging, 'begging は戻る');
}

// ---- 拘束・選択肢のあいだは始めない・始まっていたら、ほどける・必ず終わる ----
{
  const t = setup();
  t.c.bound = { fake: true };
  pull(t);
  assert.equal(t.c.portraitKiss ?? null, null, '拘束中は始めない');
  t.c.bound = null;
  pull(t);
  assert.ok(t.c.portraitKiss);
  t.c.choice = { fake: true };
  tick(t, 0.2);
  assert.equal(t.c.portraitKiss, null, '選択肢が出たら、ほどける');
  t.c.choice = null;
  pull(t);
  tick(t, C.maxSec * 3 + 1, true);   // ずっと止まっていても
  assert.equal(t.c.portraitKiss, null, '必ず終わる');
  pull(t);
  t.exp.mansion.portraitUnits = [];
  tick(t, 0.2);
  assert.equal(t.c.portraitKiss, null, '絵が無くなった（階が変わった）');
}

console.log('test-portrait-kiss ok');
