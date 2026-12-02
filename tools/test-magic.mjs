// File: tools/test-magic.mjs
// 2026-12-02：女の子の魔法（battle/combatMagic.js）：身代わり人形・ちいさくなあれ・堕落の儀式
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { weakPct } from '../src/battle/weakness.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 6; y < exp.map.h - 6 && !s; y++) for (let x = 6; x < exp.map.w - 6 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const always = (fn) => { const r = Math.random; Math.random = () => 0; try { return fn(); } finally { Math.random = r; } };

// ---- 身代わり人形：作られる・撫でられると我慢が削れる・体当たりで壊れる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('witchSuccubus', t.hero.tx + 3, t.hero.ty, 20);   // 儀式を使わない子（人形が先）
  const it = always(() => t.c.magicIntent(e, 3));
  assert.equal(it?.kind, 'doll', '人形の予告');
  t.c.magicAct(e, e.tactic, 3);
  const d = t.c.dollUnit();
  assert.ok(d, '人形ができた');
  const mp0 = t.c.hs.mp;
  t.c.dollTurn();
  assert.ok(t.c.hs.mp < mp0, '撫でられると、我慢が削れる');
  for (let i = 0; i < B.magic.doll.hp; i++) t.c.hitDoll(d);
  assert.equal(t.c.dollUnit(), null, '体当たりで壊れた');
}
// ---- 術者を倒すと、人形は崩れる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('maskedNun', t.hero.tx + 3, t.hero.ty, 20);
  t.c.dollMake(e);
  assert.ok(t.c.dollUnit());
  t.c.magicOnKill(e);
  assert.equal(t.c.dollUnit(), null, '術者がいないと崩れる');
}
// ---- ちいさくなあれ：当たると小さくなる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('smugAngel', t.hero.tx + 4, t.hero.ty, 20);
  const it = always(() => t.c.magicIntent(e, 4));
  assert.equal(it?.kind, 'shrinkOrb', '縮める玉の予告');
  t.c.magicAct(e, e.tactic, 4);
  assert.ok((t.exp.shots ?? []).some((s) => s.sp === 'shrinkOrb'), '玉が飛ぶ');
  for (let i = 0; i < 40; i++) t.c.shotsUpdate(0.1);
  assert.ok(t.c.shrunk(), '当たって、小さくなった');
}
// ---- 堕落の儀式：詠唱しきると永続デバフ・叩けば途切れる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('oldFox', t.hero.tx + 4, t.hero.ty, 20);
  const it = always(() => t.c.magicIntent(e, 4));
  assert.equal(it?.kind, 'ritual', '儀式の予告');
  t.c.magicAct(e, e.tactic, 4);
  assert.ok(e.ritual, '詠唱がはじまった');
  const w0 = weakPct(t.c.p, 'bust');
  for (let i = 0; i < B.magic.ritual.chantTurns; i++) t.c.magicAct(e, e.tactic, 4);
  assert.equal(e.ritual, null, '完成した');
  assert.ok(weakPct(t.c.p, 'bust') >= w0 + B.magic.ritual.weakPct - 1e-9, 'その子の部位の弱さが、大きく刻まれる');
  // もう一度：叩いて止める
  e.magicCd = -1;
  t.c.ritualStart(e);
  t.c.onEnemyDamaged(e, 10);
  assert.equal(e.ritual, null, '叩くと途切れる');
}
console.log('magic: ok');
