// File: tools/test-height-reach.mjs
// 2026-12-09：高さのある所（高台・回廊・段）での、こすり合わせ・冒険者の拘束・引きずり
//   ・となりでも、高台の上と下（1 階ぶん）では、こすり合わせない・冒険者を捕まえない
//   ・1 段の差（段の上と下）なら、触れ合える
//   ・こすり合わせの途中で、段差で上と下に分かれたら終わる
//   ・こすり合わせに寄っていく 1 歩は、段差をよじ登らない
//   ・高台の上で手前に来た子の、大きさの上限（balance.render.persp.nearScaleMax）がある
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ADVENTURERS_BY_ID } from '../src/data/adventurers.js';
import { reachOk, climbOk } from '../src/dungeon/levels.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const m = exp.map;
  m.height = new Int8Array(m.w * m.h);   // 高さのある階にする（はじめは、すべて 0）
  m.stairMeta = new Map();
  return { save, exp, c: exp.combat, m, hero: exp.hero };
}
const setH = (m, x, y, h) => { m.height[y * m.w + x] = h; };
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// ---- reachOk ----
{
  const { m, hero } = setup();
  const x = hero.tx + 4;
  const y = hero.ty;
  assert.ok(reachOk(m, x, y, x + 1, y), '同じ高さ');
  setH(m, x + 1, y, 1);
  assert.ok(reachOk(m, x, y, x + 1, y), '1 段の差は触れ合える');
  setH(m, x + 1, y, 4);
  assert.ok(!reachOk(m, x, y, x + 1, y), '1 階ぶん（4 段）の差は触れ合えない');
  assert.ok(!climbOk(m, x, y, x + 1, y), '段差はよじ登れない');
  assert.ok(climbOk(m, x + 1, y, x, y), '飛び降りられる');
}

// ---- こすり合わせ：高台の上と下では始まらない・分かれたら終わる ----
{
  const t = setup();
  const { exp, c, m, hero } = t;
  const x = hero.tx + 4;
  const y = hero.ty;
  const a = exp.spawnEnemy('kissDevil', x, y, 10);
  const b = exp.spawnEnemy('kissDevil', x + 1, y, 10);
  setH(m, x + 1, y, 4);
  for (let i = 0; i < 30; i++) withRandom(0, () => c.bonds.tryStart(1000));
  assert.equal(c.bonds.active.length, 0, '高台の上と下では、こすり合わせない');
  setH(m, x + 1, y, 0);
  withRandom(0, () => c.bonds.tryStart(1000));
  assert.equal(c.bonds.active.length, 1, '同じ高さなら始まる');
  setH(m, x + 1, y, 4);   // 片方が高台の上に（運ばれた・地形が変わった）
  c.bonds.update?.(0.1);
  assert.equal(c.bonds.active.length, 0, '上と下に分かれたら、終わる');
  assert.ok(a && b);
}

// ---- こすり合わせに寄る 1 歩：段差をよじ登らない ----
{
  const t = setup();
  const { exp, c, m, hero } = t;
  const x = hero.tx + 4;
  const y = hero.ty;
  const a = exp.spawnEnemy('kissDevil', x, y, 10);
  const b = exp.spawnEnemy('kissDevil', x + 3, y, 10);
  for (let yy = y - 1; yy <= y + 1; yy++) setH(m, x + 1, yy, 4);   // a の東どなりの列が、高い壁のような台
  const moved = c.bonds.stepCloser(a, b);
  assert.ok(!moved || m.heightAt(a.tx, a.ty) === 0, '高い台へは、よじ登らない');
}

// ---- 冒険者：高台の上と下からは捕まえない ----
{
  const t = setup();
  const { exp, c, m, hero } = t;
  const x = hero.tx + 5;
  const y = hero.ty;
  const adv = exp.spawnAdventurer(ADVENTURERS_BY_ID.npcWarrior, x, y);
  adv.adv.met = true;
  const e = exp.spawnEnemy('kissDevil', x + 1, y, 10);
  exp.refresh();
  setH(m, x + 1, y, 4);
  e.intent = { advId: adv.id };
  withRandom(0, () => exp.huntAdventurer(e, false));
  assert.ok(!e.npcHold, '高台の上から、下の冒険者は捕まえない');
  assert.equal(adv.adv.binders.length, 0);
  setH(m, x + 1, y, 0);
  e.intent = { advId: adv.id };
  const bind0 = c.adventurerBind.bind(c);
  c.adventurerBind = (en, ad, o = {}) => bind0(en, ad, { force: true, ...o });
  withRandom(0, () => exp.huntAdventurer(e, false));
  assert.equal(e.npcHold, adv, '同じ高さなら捕まえる');
}

// ---- 手前に来た高台の子の大きさの上限 ----
{
  const P = B.render.persp;
  assert.ok(P.nearScaleMax > 1 && P.nearScaleMax < 2, '大きさの上限');
  assert.ok(P.nearFadeAlpha > 0 && P.nearFadeAlpha < 1, '近いほど、すこし透ける');
}

console.log('height reach: ok');
