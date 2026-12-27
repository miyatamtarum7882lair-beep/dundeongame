// File: tools/test-aim.mjs
// 2026-12-08：攻撃準備（battle/combatAim.js・ui/aimMode.js の dir8）・フリックの攻撃（exploration の attackDir）・
//   クリックは移動だけ（隣の敵をクリックしても、攻撃しない）・スキルの向き（skill の dir）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { dir8 } from '../src/ui/aim/dir8.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup(weapon = 'sword') {
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000, weapon });
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let k = 0; k < 30 && !s; k++) {
    save.currentRun.seed = 3100 + k * 7919;
    withRandom(0.99, () => exp.startFloor(1));
    for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  }
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.floorTraps = [];
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c, hero: exp.hero };
}

// ---- 画面の向き → 8 方向 ----
assert.deepEqual(dir8(10, 0), { dx: 1, dy: 0 });
assert.deepEqual(dir8(0, -10), { dx: 0, dy: -1 });
assert.deepEqual(dir8(-7, 7), { dx: -1, dy: 1 });
assert.deepEqual(dir8(10, 3), { dx: 1, dy: 0 }, '少しずれても、まっすぐ');
assert.equal(dir8(0, 0), null);

// ---- 攻撃の見せ方：剣は前 3 マス。当たる子・届かない向き ----
{
  const t = setup('sword');
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  const pv = t.c.aimPreview(null, 1, 0);
  assert.equal(pv.tiles.length, 3, '剣：前 3 マス');
  assert.deepEqual(pv.targets, [e], '右の子に当たる');
  assert.equal(pv.why, null);
  const pv2 = t.c.aimPreview(null, -1, 0);
  assert.equal(pv2.targets.length, 0);
  assert.equal(pv2.why, null, '誰もいない向きにも、振れる（空振り）');
  const d0 = { ...t.hero.dir };
  t.c.aimPreview(null, 0, -1);
  assert.deepEqual(t.hero.dir, d0, '見せるだけでは、向きは変わらない');
}
// ---- 弓：直線（最初の子まで） ----
{
  const t = setup('bow');
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 3, t.hero.ty, 30);
  const pv = t.c.aimPreview(null, 1, 0);
  assert.equal(pv.tiles.length, 3, '弓：その子まで');
  assert.deepEqual(pv.targets, [e]);
}
// ---- スキル：旋風斬りはまわり 8 マス・向きで変わるスキル ----
{
  const t = setup('sword');
  t.save.currentRun.runSkills = { lunge: 1, whirl: 1 };
  t.save.currentRun.skillSlots = ['lunge', 'whirl'];
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx - 1, t.hero.ty + 1, 30);
  const w = t.c.aimPreview('whirl', 1, 0);
  assert.equal(w.tiles.length, 8, '旋風斬り：まわり 8 マス');
  assert.deepEqual(w.targets, [e]);
  const l = t.c.aimPreview('lunge', 1, 0);
  assert.ok(l.move, '踏み込み斬り：行き先');
  assert.ok(l.tiles.length >= 3);
}

// ---- 探索：フリック（attackDir）で攻撃・隣の敵をクリックしても攻撃しない ----
{
  const t = setup('sword');
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  e.hp = e.maxHp = 1e9;
  t.exp.clickTile(e.tx, e.ty);
  assert.equal(t.exp.buffer, null, 'クリックでは攻撃しない（向くだけ）');
  assert.deepEqual([t.hero.dir.dx, t.hero.dir.dy], [1, 0], '向く');
  t.exp.handleEvents([{ action: 'attackDir', dx: 1, dy: 0 }], true);
  assert.equal(t.exp.buffer?.kind, 'attack', 'フリック：その向きへ攻撃');
  t.exp.handleEvents([{ action: 'skill', skillId: 'whirl', dir: { dx: -1, dy: 0 } }], true);
  assert.deepEqual(t.exp.buffer?.dir, { dx: -1, dy: 0 }, 'スキルは、選んだ向きを持つ');
}
// ---- クリックの 1 歩・自動の歩き・右クリック：女の子が隣にいても、攻撃にならない（2026-12-08） ----
{
  const t = setup('sword');
  const hp0 = 1e9;
  // 隣の空きマスをクリック → その間に女の子が入ってきた
  t.exp.clickTile(t.hero.tx + 1, t.hero.ty);
  assert.equal(t.exp.buffer?.kind, 'move');
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  e.hp = e.maxHp = hp0;
  const b = t.exp.buffer; t.exp.buffer = null;
  const acted = t.exp.doMove(b.dx, b.dy, false, { noAttack: Boolean(b.pointer) });
  assert.equal(acted, false, 'クリックの 1 歩は、攻撃にならない');
  assert.equal(e.hp, hp0, '女の子は叩かれない');
  // キーの 1 歩は、これまでどおり（ぶつかれば攻撃）
  assert.equal(t.exp.doMove(1, 0, false), true, 'キーでぶつかると攻撃');
  // 右クリックを同じ向きへ 2 回：向くだけ
  const t2 = setup('sword');
  const e2 = t2.exp.spawnEnemy('kissDevil', t2.hero.tx, t2.hero.ty - 1, 30);
  t2.exp.handleEvents([{ action: 'faceTile', tx: e2.tx, ty: e2.ty }], true);
  t2.exp.handleEvents([{ action: 'faceTile', tx: e2.tx, ty: e2.ty }], true);
  assert.notEqual(t2.exp.buffer?.kind, 'attack', '右クリック 2 回でも、攻撃しない');
  assert.deepEqual([t2.hero.dir.dx, t2.hero.dir.dy], [0, -1]);
}
// ---- 空振り：敵がいなくても攻撃できる（ターンを使う・振る音） ----
for (const w of ['sword', 'spear', 'fist', 'bow', 'staff']) {
  const t = setup(w);
  const se = [];
  t.c.on?.('se', (e) => se.push(e.id));
  const n0 = t.exp.turnCount;
  const ok = t.exp.doAttack(0, -1, true);
  assert.equal(ok, true, w + '：空振りできる');
  assert.ok(t.exp.turnCount > n0 || t.exp.busySec > 0 || t.c.actedThisTurn, w + '：ターンを使う');
  assert.deepEqual([t.hero.dir.dx, t.hero.dir.dy], [0, -1], w + '：その向きを向く');
  if (t.c.on) assert.ok(se.some((id) => /^(swing|bowLoose|staffFizzle)/.test(id)), w + '：振る音 ' + se.join(','));
}
console.log('test-aim: ok');
