// File: tools/test-loss-events.mjs
// 2026-12-03：負けのきっかけ（battle/combatLossEvents.js）：高台から飛び降りる・ハーレムの輪・偽の SOS
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

const DIRS8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.fakeSos = null;
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// ---- 高台から飛び降りる ----
for (const stay of [true, false]) {
  const t = setup();
  const m = t.exp.map;
  m.height = new Int8Array(m.w * m.h);
  const e = t.exp.spawnEnemy('bustSuccubus', t.hero.tx + 2, t.hero.ty, 30);
  m.height[e.ty * m.w + e.tx] = 2;
  e.perch = true;
  assert.equal(t.c.diveRise(e), 2, '2 段上');
  const it = withRandom(0, () => t.c.diveIntent(e, 2));
  assert.equal(it?.kind, 'dive', '飛び降りる予告');
  assert.ok(t.c.activeWarnTiles().some((w) => w.x === t.hero.tx && w.y === t.hero.ty), '主人公のマスに印');
  if (!stay) t.hero.moveTo(t.hero.tx - 2, t.hero.ty);
  t.exp.turnCount = (t.exp.turnCount ?? 0) + 1;
  const mp0 = t.c.hs.mp;
  t.c.tacticAct(e, 2);
  assert.ok(!e.perch, '降りてきた');
  assert.equal(m.height[e.ty * m.w + e.tx], 0, '下の床へ');
  if (stay) {
    assert.ok(t.c.hs.mp < mp0, `のしかかられて、我慢が減る（${mp0} → ${t.c.hs.mp}）`);
    assert.ok(t.c.conditions.has?.('pinned') ?? true, '動けない');
    assert.equal(e.pendingSkill?.category, 'bind', '次の番、拘束');
  } else {
    assert.equal(t.c.hs.mp, mp0, '離れていれば、外れる');
    assert.ok(!e.pendingSkill);
  }
}
// 同じ高さなら、飛び降りない
{
  const t = setup();
  const e = t.exp.spawnEnemy('bustSuccubus', t.hero.tx + 2, t.hero.ty, 30);
  assert.equal(withRandom(0, () => t.c.diveIntent(e, 2)), null);
}

// ---- ハーレムの輪 ----
// 閉じかけ：となりに 3 人・すきま 5 → 呼ばない／すきま 3 → 近くの子が埋めに来る
{
  const t = setup();
  const H = t.hero;
  for (const [dx, dy] of DIRS8.slice(0, 5)) t.exp.spawnEnemy('kissDevil', H.tx + dx, H.ty + dy, 30);
  const far = [[3, 0], [3, 2], [-3, 2]].map(([dx, dy]) => t.exp.spawnEnemy('peachGal', H.tx + dx, H.ty + dy, 30));
  for (const u of t.exp.units) if (u.kind === 'enemy') { u.planned = true; u.intent = { kind: 'move' }; u.aware = true; }
  t.c.ringPlan();
  const slots = far.filter((u) => u.herdSlot?.ring);
  assert.equal(slots.length, 3, `すきまを埋めに来る（${slots.length}）`);
  assert.equal(new Set(slots.map((u) => `${u.herdSlot.x},${u.herdSlot.y}`)).size, 3, 'それぞれ別のすきまへ');
  assert.ok(slots.every((u) => u.intent.label === '輪を閉じる'));
}
// 閉じた → 数え下げ → 囲まれ絶頂（限界の外：我慢を溶かされて、限界へ）
{
  const t = setup();
  const H = t.hero;
  const girls = DIRS8.map(([dx, dy]) => t.exp.spawnEnemy('kissDevil', H.tx + dx, H.ty + dy, 30));
  t.c.ringCheck();
  assert.ok(t.run.ring, '輪が閉じた');
  const mp0 = t.c.hs.mp;
  const left = t.run.ring.left;
  for (let i = 0; i < left; i++) { t.exp.turnCount += 1; t.c.ringCheck(); }
  assert.ok(t.c.hs.mp <= mp0 * 0.55, `1 回目：我慢を深く溶かされた（${mp0} → ${t.c.hs.mp}）`);
  for (let k = 0; k < 4 && !t.run.limit; k++) { t.exp.turnCount += 1; t.c.ringCheck(); }
  assert.ok(t.run.limit, '2 回目：限界へ落ちた');
  assert.ok(t.run.ring, 'まだ閉じている：もう一度数え下げ');
  // 1 人いなくなると、ほどける
  t.exp.units.splice(t.exp.units.indexOf(girls[0]), 1);
  t.exp.turnCount += 1;
  t.c.ringCheck();
  assert.equal(t.run.ring, null, '輪がほどけた');
}
// 壁ぎわ：壁もふさぐ（3 人で閉じる）
{
  const t = setup();
  const H = t.hero;
  const blocked = new Set(DIRS8.slice(3).map(([dx, dy]) => `${H.tx + dx},${H.ty + dy}`));
  const walk0 = t.exp.walk;
  t.exp.walk = (x, y) => !blocked.has(`${x},${y}`) && walk0(x, y);
  for (const [dx, dy] of DIRS8.slice(0, 3)) t.exp.spawnEnemy('kissDevil', H.tx + dx, H.ty + dy, 30);
  t.c.ringCheck();
  assert.ok(t.run.ring, '壁と 3 人で、輪が閉じる');
}

// ---- 偽の SOS ----
{
  const t = setup();
  const H = t.hero;
  const m = t.exp.map;
  m.isVisible = (x, y) => Math.max(Math.abs(x - H.tx), Math.abs(y - H.ty)) <= 3;
  // 見えない所に、女の子
  for (let i = 0; i < 3; i++) {
    const p = t.exp.freeNear(H.tx + 8 + i, H.ty) ?? t.exp.freeNear(H.tx - 8 - i, H.ty);
    if (p) t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  }
  const ok = withRandom(0.3, () => t.c.fakeSosStart());
  assert.ok(ok, '偽の SOS を仕掛けた');
  const f = t.exp.fakeSos;
  assert.ok(f && f.hiders.length >= 1, '隠れる子がいる');
  const hiders = f.hiders.map((id) => t.exp.units.find((u) => u.id === id));
  assert.ok(hiders.every((u) => u.sosHide && Math.max(Math.abs(u.tx - f.x), Math.abs(u.ty - f.y)) <= 2), '印のまわりに隠れる');
  t.exp.applyHiding();
  assert.ok(hiders.every((u) => u.hiding), '見えない');
  assert.ok(hiders.every((u) => t.c.fakeSosHold(u)), 'その場で待つ');
  // 近づく → 飛び出す
  const near = t.exp.freeNear(f.x, f.y);
  H.moveTo(near.x, near.y);
  t.c.fakeSosTurn();
  assert.equal(t.exp.fakeSos, null, '罠が発動した');
  assert.ok(hiders.every((u) => !u.sosHide && u.lured), '飛び出してきた');
}
// 時間切れ：声がやむ
{
  const t = setup();
  const H = t.hero;
  t.exp.map.isVisible = (x, y) => Math.max(Math.abs(x - H.tx), Math.abs(y - H.ty)) <= 3;
  const p = t.exp.freeNear(H.tx + 9, H.ty) ?? t.exp.freeNear(H.tx - 9, H.ty);
  t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  if (withRandom(0.3, () => t.c.fakeSosStart())) {
    const f = t.exp.fakeSos;
    t.exp.turnCount = f.until + 1;
    t.c.fakeSosTurn();
    assert.equal(t.exp.fakeSos, null, '時間切れ');
    assert.ok(t.exp.units.every((u) => !u.sosHide), '隠れていた子は、ふつうに戻る');
  }
}
console.log('loss-events: ok');
