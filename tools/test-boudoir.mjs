// ステージ4「夢魔の寝室」：移ろう通路・目覚めのしるし・夢の深さ・偽の出口・甘い思い出・目を覚ます
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor, TILE } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { STAGES_BY_ID, stageUnlocked, spawnWeightsFor } from '../src/data/stages.js';

const SC = B.stages.boudoir;
function enter() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'boudoir';
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  const r = Math.random;
  let first = true;
  Math.random = () => { if (first) { first = false; return 0.999; } return r(); };
  try { exp.startFloor(1); } finally { Math.random = r; }
  return { save, exp, c: exp.combat };
}

// 解放：繁華街をクリアすると入れる
{
  assert.equal(STAGES_BY_ID.boudoir.no, 5);
  assert.ok(!stageUnlocked({ stageClears: { meadow: 1 }, debugSettings: {} }, 'boudoir'));
  assert.ok(!stageUnlocked({ stageClears: { district: 1 }, debugSettings: {} }, 'boudoir'), '大娼館を抜けるまで入れない');
  assert.ok(stageUnlocked({ stageClears: { brothel: 1 }, debugSettings: {} }, 'boudoir'));
}

// 通路は 2 組。どちらの組だけでも、全部の部屋・しるしにたどり着ける
for (let s = 1; s <= 30; s++) {
  const g = generateFloor(s * 611, 1 + (s % 3), B, {}, {}, null, 'boudoir');
  for (const ph of [0, 1]) {
    const t = Uint8Array.from(g.tiles, (v, k) => (g.shift.roomMask[k] || g.shift.masks[ph][k] ? TILE.FLOOR : TILE.WALL));
    const walk = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && t[y * g.w + x] !== TILE.WALL;
    const d = bfsDistances(g.w, g.h, walk, g.start.x, g.start.y);
    for (let k = 0; k < t.length; k++) if (g.shift.roomMask[k]) assert.ok(d[k] >= 0, '部屋はいつもつながっている');
  }
  assert.ok(g.specialTiles.filter((t) => t.kind === 'wake').length >= SC.wake.need, 'しるしは足りる');
  assert.ok(g.specialTiles.some((t) => t.kind === 'fakeExit'), '偽の出口');
}

// 出口は、しるしを need 個踏むまで無い。夢が深いほど遠くに灯る。多く踏むと近くへ
{
  const { exp, c, save } = enter();
  assert.equal(exp.map.tileAt(exp.map.stairs.x, exp.map.stairs.y), TILE.FLOOR, '始めは出口が無い');
  const wakes = exp.specialTiles.filter((t) => t.kind === 'wake');
  for (let i = 0; i < SC.wake.need - 1; i++) c.floorStep(wakes[i].x, wakes[i].y);
  assert.equal(exp.dream.exit, null);
  save.currentRun.expDensity = 0;
  c.floorStep(wakes[SC.wake.need - 1].x, wakes[SC.wake.need - 1].y);
  const e = exp.dream.exit;
  assert.ok(e && exp.map.tileAt(e.x, e.y) === TILE.STAIRS, 'しるしが揃うと出口が灯る');
  const near = exp.heroDist[e.y * exp.map.w + e.x];
  save.currentRun.expDensity = SC.depth.depthDensity;
  assert.equal(exp.dreamDepth(), 1);
  exp.placeDreamExit();
  const far = exp.heroDist[exp.dream.exit.y * exp.map.w + exp.dream.exit.x];
  assert.ok(far > near, `夢が深いと遠い（${near} → ${far}）`);
  assert.equal(exp.map.tileAt(e.x, e.y) === TILE.STAIRS && (e.x !== exp.dream.exit.x || e.y !== exp.dream.exit.y), false, '出口は 1 つだけ');
}

// 通路が移ろう：片方の組が消え、閉じた通路にいた子は押し出される。また両方開く
{
  const { exp } = enter();
  const d = exp.dream;
  const only0 = [];
  for (let k = 0; k < d.roomMask.length; k++) if (!d.roomMask[k] && d.masks[1][k] && !d.masks[0][k]) only0.push(k);
  assert.ok(only0.length > 0);
  const k0 = only0[0];
  const x = k0 % exp.map.w;
  const y = (k0 - x) / exp.map.w;
  const u = exp.units.find((v) => v.kind === 'enemy');
  u.tx = x; u.ty = y;
  for (let i = 0; i < SC.shiftEvery; i++) exp.tickDream();
  assert.equal(d.phase, 1);
  assert.equal(exp.map.tileAt(x, y), TILE.WALL, '組 1 の通路が消えた');
  assert.ok(exp.map.isWalkable(u.tx, u.ty), '閉じた通路の子は押し出される');
  for (let i = 0; i < SC.closeTurns; i++) exp.tickDream();
  assert.equal(d.phase, 2);
  assert.equal(exp.map.tileAt(x, y), TILE.FLOOR, 'また開く');
}

// 偽の出口：遠くへ戻され、囲まれる
{
  const { exp, c } = enter();
  const f = exp.specialTiles.find((t) => t.kind === 'fakeExit');
  const n0 = exp.units.filter((u) => u.kind === 'enemy').length;
  const seen = [];
  exp.on('fakeExit', (e) => seen.push(e));
  exp.hero.tx = f.x; exp.hero.ty = f.y;
  exp.refresh();
  c.floorStep(f.x, f.y);
  assert.equal(seen.length, 1);
  assert.ok(exp.units.filter((u) => u.kind === 'enemy').length > n0, '囲まれる');
  assert.ok(!(exp.hero.tx === f.x && exp.hero.ty === f.y), '別の場所へ');
  assert.ok(!exp.specialTiles.includes(f), '一度きり');
}

// 甘い思い出：主人公が弱い子ほど出やすい（弱さの段：唇に弱い 28% → キス小悪魔に 4 段）
{
  const p = createDefaultSave().persistent;
  p.weak = { mouth: 28 };
  const w = spawnWeightsFor(p, B, 'boudoir');
  const { weakStageTo } = await import('../src/battle/weakness.js');
  const k = weakStageTo(p, 'kissDevil', B);
  assert.ok(k >= 4);
  assert.equal(weakStageTo(p, 'peachGal', B), 0);
  assert.ok(Math.abs(w.kissDevil / w.peachGal - (1 + SC.memoryBias * k)) < 1e-9);
}

// 寝室を抜けると、目を覚ます
{
  const { exp, save } = enter();
  const seen = [];
  exp.on('awaken', (e) => seen.push(e));
  exp.clearDungeon();
  assert.equal(seen[0]?.count, 1);
  assert.equal(save.persistent.awakenings, 1);
}
console.log('boudoir: ok');
