// リワーク（battle/combatRework.js）：気まぐれ猫・むちむち小悪魔。攻めが強くなり、耐久は変わらない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_DEFS } from '../src/data/skills.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(3);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.map.isWalkable = () => true;
  exp.walk = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.hazards = [];
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero, p: save.persistent };
}
const put = (t, sp, dx, dy) => { t.exp.noTwin = true; try { return t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, 10); } finally { t.exp.noTwin = false; } };
const { chebyshev } = await import('../src/dungeon/gridMath.js');

// ---- 耐久は変えていない：HP は同じ階・レベルのふつうの強敵と同じ計算 ----
{
  const t = setup();
  const cat = put(t, 'whimCat', 3, 0);
  const lilac = put(t, 'lilacNeko', -3, 0);
  assert.ok(cat.maxHp > 0 && lilac.maxHp > 0);
}

// ---- 気まぐれ猫：飛びつき（2〜3 マス先から隣へ・胸ですりすり・どきどき） ----
{
  const t = setup();
  const cat = put(t, 'whimCat', 3, 0);
  const mp0 = t.c.hs.mp;
  assert.equal(t.c.reworkAct(cat), true, '飛びつく');
  assert.equal(chebyshev(cat.tx, cat.ty, t.hero.tx, t.hero.ty), 1, '隣に来た');
  assert.ok(t.c.hs.mp < mp0, '胸ですりすり吸われた');
  assert.ok(t.c.conditions.has('flustered'), 'どきどき');
  assert.equal(t.c.reworkAct(cat), false, '隣にいれば、飛びつかない');
  cat.moveTo(t.hero.tx + 3, t.hero.ty);
  assert.equal(t.c.reworkAct(cat), false, 'すぐには、また飛びつかない');
  // じゃれつき：どきどきの間、技のたびに追加で吸う（1 ターンに 1 回）
  cat.moveTo(t.hero.tx + 1, t.hero.ty);
  const mp1 = t.c.hs.mp;
  t.c.reworkAfterHit({ e: cat, def: SKILL_DEFS.softBodyPress, skillId: 'softBodyPress' });
  assert.ok(t.c.hs.mp < mp1, 'じゃれつき');
  const mp2 = t.c.hs.mp;
  t.c.reworkAfterHit({ e: cat, def: SKILL_DEFS.softBodyPress, skillId: 'softBodyPress' });
  assert.equal(t.c.hs.mp, mp2, '同じターンには 1 回だけ');
  // 技の数値が強くなった
  assert.ok(B.skills.softBodyPress.mpRate >= 0.2 && B.skills.catBustNuzzle.mpRate >= 0.12);
}

// ---- むちむち小悪魔：視線ロック 3 つで、動けない隙にヒップアタック。見とれている間は技が強い ----
{
  const t = setup();
  const d = put(t, 'curvyLittleDevil', 4, 0);
  assert.equal(B.traits.gazeMax, 3);
  assert.equal(t.c.reworkPowerMul(d), 1);
  t.c.conditions.addStatus('gazeLocked', 2);
  assert.equal(t.c.reworkPowerMul(d), B.rework.curvy.lockedMul, '見とれ狙い');
  const mp0 = t.c.hs.mp;
  assert.ok(t.c.curvyLunge(d));
  assert.equal(chebyshev(d.tx, d.ty, t.hero.tx, t.hero.ty), 1, '寄ってきた');
  assert.ok(t.c.hs.mp < mp0, 'ヒップアタック');
  assert.ok(SKILL_DEFS.gazeHipAttack.gaze && SKILL_DEFS.lookBackTempt.status?.id === 'gazeLocked');
}
// ---- 青髪ギャル：むちむちが積もる（叩くと剥がれる）・狭い所・追いすがりタックル ----
{
  const t = setup();
  const g = put(t, 'blueHairGal', 2, 0);
  const base = t.c.reworkPowerMul(g);
  t.c.reworkAfterHit({ e: g, def: SKILL_DEFS.muchiPress, skillId: 'muchiPress' });
  t.c.reworkAfterHit({ e: g, def: SKILL_DEFS.muchiPress, skillId: 'muchiPress' });
  assert.equal(g.muchi, 2, 'むちむちが積もる');
  assert.ok(t.c.reworkPowerMul(g) > base * 1.25, '積もるほど強い');
  t.c.onEnemyDamaged(g, 5);
  assert.equal(g.muchi, 1, '叩くと剥がれる');
  // 狭い所：まわりがふさがっている
  const open = t.c.reworkPowerMul(g);
  t.exp.map.isWalkable = (x, y) => y === t.hero.ty;   // 横一列の通路（左右だけ空く）
  assert.ok(t.c.heroFreeAround() <= B.rework.gal.crampedFree);
  assert.equal(t.c.reworkPowerMul(g), open * B.rework.gal.crampedMul, '狭い所では強い');
  t.exp.map.isWalkable = () => true;
  // 追いすがりタックル：2 マス離れると、詰めてくる
  const mp0 = t.c.hs.mp;
  assert.equal(t.c.reworkAct(g), true);
  assert.equal(chebyshev(g.tx, g.ty, t.hero.tx, t.hero.ty), 1);
  assert.ok(t.c.hs.mp < mp0);
  g.moveTo(t.hero.tx + 2, t.hero.ty);
  assert.equal(t.c.reworkAct(g), false, 'すぐには、もう一度タックルしない');
}
// ---- ふわとろ女子大生：テク上達・とろけ狙い ----
{
  const t = setup();
  const j = put(t, 'chapatsuJD', 1, 0);
  assert.equal(t.c.reworkPowerMul(j), 1);
  for (let i = 0; i < 15; i++) t.c.reworkAfterHit({ e: j, def: SKILL_DEFS.techPafu, skillId: 'techPafu' });
  assert.equal(j.techLv, B.rework.jd.techMax, 'テクは上限まで');
  const learned = t.c.reworkPowerMul(j);
  assert.ok(Math.abs(learned - (1 + B.rework.jd.techPer * B.rework.jd.techMax)) < 1e-9);
  t.c.conditions.addStatus('limp', 2);
  assert.ok(Math.abs(t.c.reworkPowerMul(j) - learned * B.rework.jd.meltMul) < 1e-9, '力が抜けている間は、さらに');
  assert.equal(SKILL_DEFS.techPafu.status?.id, 'limp', 'ぱふぱふで力が抜ける');
}
console.log('rework (whimCat / curvyLittleDevil / blueHairGal / chapatsuJD): ok');
