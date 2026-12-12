// File: tools/test-height-rules.mjs
// 2026-12-12：段差まわりの直し（引き寄せ・押し飛ばし・回り込み・入れ替え・隣に置く）
//   ・主人公を引き寄せる・押し飛ばすとき、段差の上へは動かさない（下へは落ちる）
//   ・背中へ回り込む・隣に置く子は、主人公と高さの上で触れ合えるマスへ
//   ・高台の上と下では、入れ替えない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { reachOk } from '../src/dungeon/levels.js';
import { swapWithHero } from '../src/battle/girls/hipThief.js';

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
  m.height = new Int8Array(m.w * m.h);
  m.stairMeta = new Map();
  return { exp, c: exp.combat, m, hero: exp.hero };
}
const setH = (m, x, y, h) => { m.height[y * m.w + x] = h; };
/** 主人公のまわり 7×7 が床の所を探す */
function openSpot(exp) {
  const m = exp.map;
  for (let y = 4; y < m.h - 4; y++) for (let x = 4; x < m.w - 4; x++) {
    let ok = true;
    for (let dy = -3; dy <= 3 && ok; dy++) for (let dx = -3; dx <= 3 && ok; dx++) if (!m.isWalkable(x + dx, y + dy) || exp.unitAt(x + dx, y + dy)) ok = false;
    if (ok) return { x, y };
  }
  throw new Error('ひらけた床が無い');
}
function place(t) {
  const p = openSpot(t.exp);
  t.hero.moveTo(p.x, p.y);
  t.exp.refresh();
  return p;
}

// ---- 引き寄せ：段差の上へは、引き上げない ----
{
  const t = setup();
  const p = place(t);
  const e = t.exp.spawnEnemy('kissDevil', p.x + 3, p.y, 10);
  for (let yy = p.y - 3; yy <= p.y + 3; yy++) for (let xx = p.x + 1; xx <= p.x + 3; xx++) setH(t.m, xx, yy, 4);   // 東側が高台
  const n = t.c.pullHeroToward(e, 2);
  assert.equal(n, 0, '高台の上へは、引き寄せられない');
  assert.deepEqual([t.hero.tx, t.hero.ty], [p.x, p.y]);
  for (let yy = p.y - 3; yy <= p.y + 3; yy++) for (let xx = p.x + 1; xx <= p.x + 3; xx++) setH(t.m, xx, yy, 0);
  assert.ok(t.c.pullHeroToward(e, 2) > 0, '同じ高さなら、引き寄せられる');
}

// ---- 押し飛ばし：段差の上へは、押し上げない。下へは落ちる ----
{
  const t = setup();
  const p = place(t);
  const e = t.exp.spawnEnemy('kissDevil', p.x - 1, p.y, 10);
  setH(t.m, p.x + 1, p.y, 4);
  t.c.knockHero(e, 2);
  assert.deepEqual([t.hero.tx, t.hero.ty], [p.x, p.y], '段差の上へは、押し飛ばされない');
  setH(t.m, p.x + 1, p.y, -4);
  setH(t.m, p.x + 2, p.y, -4);
  t.c.knockHero(e, 2);
  assert.deepEqual([t.hero.tx, t.hero.ty], [p.x + 2, p.y], '下へは、落ちる');
}

// ---- 背中へ回り込む：高台の上と下には回り込まない ----
{
  const t = setup();
  const p = place(t);
  t.hero.setDir(1, 0);   // 東を向く：背中は西
  for (let yy = p.y - 1; yy <= p.y + 1; yy++) setH(t.m, p.x - 1, yy, 4);
  setH(t.m, p.x, p.y - 1, 4);
  const e = t.exp.spawnEnemy('kissDevil', p.x + 3, p.y, 10);
  const ok = t.c.blinkBehind(e);
  if (ok) assert.ok(reachOk(t.m, e.tx, e.ty, t.hero.tx, t.hero.ty), '回り込んだ先は、主人公に届くマス');
}

// ---- 隣の空きマス（freeNear）：高さの上で触れ合えるマスを先に ----
{
  const t = setup();
  const p = place(t);
  for (let yy = p.y - 3; yy <= p.y + 3; yy++) for (let xx = p.x - 3; xx <= p.x + 3; xx++) if (xx !== p.x || yy !== p.y) setH(t.m, xx, yy, 4);
  setH(t.m, p.x + 1, p.y + 1, 0);   // 1 マスだけ、同じ高さ
  const q = t.exp.freeNear(p.x, p.y);
  assert.deepEqual([q.x, q.y], [p.x + 1, p.y + 1], '同じ高さのマスを選ぶ');
}

// ---- 入れ替え（お尻シーフ）：高台の上と下では、入れ替えない ----
{
  const t = setup();
  const p = place(t);
  const e = t.exp.spawnEnemy('kissDevil', p.x + 1, p.y, 10);
  setH(t.m, p.x + 1, p.y, 4);
  assert.equal(swapWithHero(t.c, e), false, '高台の上の子とは、入れ替わらない');
  assert.deepEqual([t.hero.tx, t.hero.ty], [p.x, p.y]);
}

// ---- 平らな階：これまでどおり ----
{
  const t = setup();
  const p = place(t);
  t.m.height = null;
  const e = t.exp.spawnEnemy('kissDevil', p.x - 1, p.y, 10);
  t.c.knockHero(e, 2);
  assert.deepEqual([t.hero.tx, t.hero.ty], [p.x + 2, p.y], '平らな階は、押し飛ばされる');
}

console.log('height rules: ok');
