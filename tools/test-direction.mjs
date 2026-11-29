// File: tools/test-direction.mjs
// 2026-11-29：攻撃の向き（combatDirection.js・data/girlDirs.js）。部位 × 向きの効果・得意な向き（吸う量・必ず強く・ウェブで伸びる）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { DIR_TABLE, favDir } from '../src/data/girlDirs.js';
import { ENEMIES } from '../src/data/enemies.js';
import { weakPct } from '../src/battle/weakness.js';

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
  exp.hero.setDir(0, 1);   // 下を向く：下＝正面・上＝背後・左右＝横
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const pl = (attr) => ({ skillId: 'x', attr, def: { category: 'attack', attr } });

// 表：すべての部位に、3 つの向き。文言に、特定のふるまい（顔の上に座る・頬・目隠し）が無い
for (const [attr, row] of Object.entries(DIR_TABLE)) {
  for (const d of ['front', 'side', 'back']) {
    assert.ok(row[d]?.kind && row[d].label, `${attr} ${d}`);
    assert.ok(!/顔の上|頬|目隠し/.test(row[d].label), `${attr} ${d}：どの子でも合う文言`);
  }
}
// 得意な向き：すべての子にある
for (const e of ENEMIES) assert.ok(['front', 'side', 'back'].includes(favDir(e.id)), e.id);
assert.equal(favDir('thiefChan'), 'back');
assert.equal(favDir('kissDevil'), 'side');

// 向き：正面・横・背後
{
  const t = setup();
  const f = t.exp.spawnEnemy('kissDevil', t.hero.tx, t.hero.ty + 1, 30);
  const s = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  const b = t.exp.spawnEnemy('kissDevil', t.hero.tx, t.hero.ty - 1, 30);
  assert.deepEqual([f, s, b].map((u) => t.c.dirClassOf(u)), ['front', 'side', 'back']);
  // 横（キス小悪魔の得意な向き）：耳が弱くなる・必ず・強く。吸う量も大きい
  const w0 = weakPct(t.save.persistent, 'ear');
  const r = withRandom(0.99, () => t.c.dirSkillFx(s, pl('mouth')));
  assert.ok(r?.fav && r.kind === 'weak' && weakPct(t.save.persistent, 'ear') > w0, '得意な向き：必ず出る');
  assert.ok(t.c.dirDrainMul(s) > 1 && t.c.dirDrainMul(f) === 1, '得意な向きだけ、吸う量が大きい');
  // 得意でない向きは、chance のときだけ
  assert.equal(withRandom(0.99, () => t.c.dirSkillFx(f, pl('mouth'))), null, '得意でない向き：確率');
  assert.ok(withRandom(0, () => t.c.dirSkillFx(f, pl('mouth')))?.kind === 'mp', '正面の唇：我慢');
  // 背後の口：こぼれる
  const n0 = t.c.spills().length;
  withRandom(0, () => t.c.dirSkillFx(b, pl('mouth')));
  assert.ok(t.c.spills().length > n0, '背後の唇：こぼれる');
  // 背中に胸：次のターン、拘束されやすい
  withRandom(0, () => t.c.dirSkillFx(b, pl('bust')));
  const acts = [{ category: 'bind', weight: 1 }, { category: 'attack', weight: 1 }];
  t.c.dirWeights(b, acts);
  assert.ok(acts[0].weight > 1 && acts[1].weight === 1, '背中に胸：拘束されやすい');
  // 正面の胸：見とれ
  withRandom(0, () => t.c.dirSkillFx(f, pl('bust')));
  assert.ok(t.c.conditions.has('gazeLocked'), '目の前で胸：見とれ');
  // 拘束の技には出ない
  assert.equal(withRandom(0, () => t.c.dirSkillFx(f, { skillId: 'y', attr: 'bust', def: { category: 'bind' } })), null);
  // 名前の札
  assert.deepEqual(t.c.dirTagOf(s), { dir: 'side', now: true });
}
// スキルウェブが進むほど、得意な向きの吸う量が大きい
{
  const t = setup();
  const m0 = t.c.dirFavMulOf('kissDevil');
  (t.save.persistent.skillTrees ??= {}).kissDevil = { pts: { charm: 999, cruel: 999, tease: 999 }, complete: true };
  assert.ok(t.c.dirFavMulOf('kissDevil') > m0, `ウェブで伸びる（${m0} → ${t.c.dirFavMulOf('kissDevil').toFixed(2)}）`);
  assert.ok(t.c.dirFavMulOf('kissDevil') <= B.dirSkill.favMul + B.dirSkill.favWebMax + 1e-9, '上限');
}
console.log('test-direction: ok');
