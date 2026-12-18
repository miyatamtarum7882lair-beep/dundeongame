// File: tools/test-knead.mjs
// 2026-12-15：もみほぐし（battle/combatKnead.js・data/kneadLines.js・ui/kneadFx.js）
//   となりの、手つきのやさしい子だけがする・ほぐされているあいだは濃さが上がりやすい・重ねは上限まで・ターンで切れる・階をまたがない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { KNEADERS, KNEAD_LINES } from '../src/data/kneadLines.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { KneadFx } from '../src/ui/kneadFx.js';

const K = B.knead;
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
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
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const girl = (t, id, dx = 1, dy = 0) => { const u = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); u.noticed = true; return u; };

// データ：する子は、みんな実在して、言葉の型がある
for (const [id, kind] of Object.entries(KNEADERS)) {
  assert.ok(ENEMIES_BY_ID[id], `もみほぐしの子 ${id} がいる`);
  assert.ok(KNEAD_LINES[kind]?.length, `${id} の言葉の型 ${kind}`);
}

// となりにいる、する子だけ
{
  const t = setup();
  const far = girl(t, 'sweetOnee', 3, 0);
  assert.equal(withRandom(0, () => t.c.kneadAct(far)), false, '離れていると、もみほぐさない');
  const other = girl(t, 'kissDevil', 0, 1);
  assert.equal(withRandom(0, () => t.c.kneadAct(other)), false, 'する子でなければ、もみほぐさない');
  const e = girl(t, 'sweetOnee', 1, 0);
  assert.equal(withRandom(0.99, () => t.c.kneadAct(e)), false, '確率に外れると、ふつうに動く');
  assert.equal(withRandom(0, () => t.c.kneadAct(e, true)), false, '拘束の番には、しない');
  const events = [];
  t.c.on('knead', (ev) => events.push(ev));
  assert.equal(withRandom(0, () => t.c.kneadAct(e)), true, 'となりの子が、もみほぐす');
  assert.ok(t.c.kneadOn());
  assert.equal(events.length, 1);
  assert.equal(withRandom(0, () => t.c.kneadAct(e)), false, '同じ子は、しばらくしない（cooldown）');
}

// 手つき（2026-12-16）：両側からぎゅーっ（はじめにたくさん濃くなる）と、もみもみ（毎ターンよく濃くなる）
{
  const gains = {};
  for (const [r, style] of [[0, 'squeeze'], [0.98, 'rub']]) {
    const t = setup();
    const e = girl(t, 'sweetOnee', 1, 0);
    const ev = [];
    t.c.on('knead', (x) => ev.push(x));
    let calls = 0;
    const rnd = Math.random;
    Math.random = () => (calls++ === 0 ? 0 : r);   // 1 回目：する／2 回目から：手つき
    try { t.c.kneadAct(e); } finally { Math.random = rnd; }
    assert.equal(ev[0]?.style, style, `手つき ${style}`);
    assert.equal(t.c.knead.style, style);
  }
}

// 濃さが上がりやすい：倍率・我慢に余裕があっても濃くなる
{
  const t = setup();
  t.run.expDensity = 0;
  const before = t.c.addDensity(10);   // 我慢は満タン：ほとんど濃くならない
  t.run.expDensity = 0;
  const e = girl(t, 'nekoMaid', 1, 0);
  withRandom(0, () => t.c.kneadAct(e));
  assert.ok(t.run.expDensity > 0, 'もみほぐされた瞬間に、少し濃くなる');
  t.run.expDensity = 0;
  const after = t.c.addDensity(10);
  assert.ok(after > before * 3, `ほぐされていると、ずっと濃くなる（${before.toFixed(2)} → ${after.toFixed(2)}）`);
  assert.ok(Math.abs(t.c.kneadMul() - (1 + K.densityPerStack)) < 1e-9);
}

// 重ねは上限まで・ターンで切れる・階をまたがない
{
  const t = setup();
  const a = girl(t, 'headMaid', 1, 0);
  const b = girl(t, 'pirate', -1, 0);
  const c2 = girl(t, 'nigiIdol', 0, 1);
  const d = girl(t, 'milkMama', 0, -1);
  for (const u of [a, b, c2, d]) withRandom(0, () => t.c.kneadAct(u));
  assert.equal(t.c.knead.stacks, K.maxStacks, '重ねは上限まで');
  let ended = 0;
  t.c.on('kneadEnd', () => { ended += 1; });
  for (let i = 0; i < K.turns; i++) t.c.kneadTurn();
  assert.equal(t.c.kneadOn(), false, 'ターンで切れる');
  assert.equal(t.c.kneadMul(), 1);
  assert.equal(ended, 1);
  t.exp.turnCount = (t.exp.turnCount ?? 0) + 100;
  withRandom(0, () => t.c.kneadAct(a));
  assert.ok(t.c.kneadOn());
  t.c.kneadFloorStart();
  assert.equal(t.c.kneadOn(), false, '階をまたがない');
}

// 見た目：押しきると、管へ雫を送る・つぶれは小さい（2026-12-18：大きな手ににぎりこまれて、横が締まり、縦にむにゅっ）
{
  const sent = [];
  const fx = new KneadFx({ onPress: (w) => sent.push(w) });
  fx.start({ stacks: 2, color: '#ff8fc8' });
  const g = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
  for (let i = 0; i < 120; i++) {
    fx.update(1 / 30, true);
    fx.draw(g, { circles: [{ which: 'level', x: 66, y: 600, r: 46, angles: [-2.55, -1.5] }, { which: 'web', x: 180, y: 600, r: 48, angles: [Math.PI + 1.5, Math.PI + 2.55] }], label: { x: 120, y: 380, turns: 3 } });
    const s = fx.squash('level');
    assert.ok(s.sx <= 1 && s.sx > 0.84 && s.sy >= 1 && s.sy < 1.12, 'つぶれは小さい');
    assert.ok(s.dx >= 0 && fx.squash('web').dx <= 0, '外から押しこまれて、内へ寄る（2026-12-18（2））');
    fx.drawBack(g, { which: 'level', x: 66, y: 600, r: 46 });   // にぎる手の後ろ（絵が無くても、こわれない）
  }
  assert.ok(sent.includes('level') && sent.includes('web'), '宝石とウェブの両方から、管へ送る');
  for (let i = 0; i < 60; i++) fx.update(1 / 30, false);
  assert.equal(fx.active(), false, '切れたら消える');
  assert.deepEqual(fx.squash('web'), { sx: 1, sy: 1, dx: 0 });
}
// 2026-12-18：手は、オーブ 1 つに 1 つ（卵を持つくらいの大きさ）。ぎゅーっは、もみもみより強くにぎる
{
  const fx = new KneadFx({});
  const g = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
  const hands = [];
  const orig = fx.drawGrip.bind(fx);
  fx.drawGrip = (gg, c, p, layer) => { hands.push({ which: c.which, layer }); return orig(gg, c, p, layer); };
  fx.start({ stacks: 1, style: 'rub' });
  let rub = 1;
  for (let i = 0; i < 90; i++) {
    fx.update(1 / 30, true);
    hands.length = 0;
    fx.draw(g, { circles: [{ which: 'level', x: 66, y: 600, r: 46, angles: [-2.55, -1.5] }, { which: 'web', x: 180, y: 600, r: 48, angles: [Math.PI + 1.5, Math.PI + 2.55] }] });
    assert.deepEqual(hands.map((h) => h.which).sort(), ['level', 'web'], 'オーブ 1 つに、手が 1 つ');
    rub = Math.min(rub, fx.squash('level').sx);
  }
  fx.start({ stacks: 1, style: 'squeeze' });
  let sq = 1;
  for (let i = 0; i < 90; i++) { fx.update(1 / 30, true); fx.draw(g, { circles: [{ which: 'level', x: 66, y: 600, r: 46, angles: [] }, { which: 'web', x: 180, y: 600, r: 48, angles: [] }] }); sq = Math.min(sq, fx.squash('level').sx); }
  assert.ok(sq < rub, 'ぎゅーっは、もみもみより強くにぎる');
  // 2026-12-18（2）：もみもみは、左右の手が交互に押しこむ（揉みしだく）
  fx.start({ stacks: 1, style: 'rub' });
  let apart = 0;
  for (let i = 0; i < 90; i++) { fx.update(1 / 30, true); apart = Math.max(apart, Math.abs(fx.press('level', 0) - fx.press('web', 0))); }
  assert.ok(apart > 0.5, '左右は交互');
}
console.log('knead: ok');
