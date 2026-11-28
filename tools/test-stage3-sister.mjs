// File: tools/test-stage3-sister.mjs
// 2026-11-27：清楚なシスター（docs/stage3/design.md 5-3）。催眠 → 自分から出す → 負けの証「押し付け自慰」
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { hasMark, addMark } from '../src/battle/defeatMarks.js';
import { hypnoOf, addHypno } from '../src/battle/girls/stage3/hypnoSister.js';

function setup(save = createDefaultSave()) {
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const kit = GIRL_KITS.hypnoSister;
const H = B.girls.hypnoSister.hypno;
const xp = (c) => [c.hs.level, c.hs.exp];

// ---- 胸の技・揺れるペンダント・暗示 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('hypnoSister', t.hero.tx + 1, t.hero.ty, 30);
  kit.skillHit.call(t.c, e, { skillId: 'hypHug' });
  assert.equal(hypnoOf(t.c), H.hit, '祈りの抱擁で、催眠が溜まる');
  kit.skillHit.call(t.c, e, { skillId: 'hypSway' });
  assert.ok(hypnoOf(t.c) >= H.hit + H.sway, '揺れるペンダント');
  addHypno(t.c, e, H.closeAt);
  kit.skillHit.call(t.c, e, { skillId: 'hypWhisper' });
  assert.ok(t.c.conditions.has('handLed') && t.c.conditions.has('dreamFog'), '暗示：力を抜いて・目を閉じて');
}

// ---- おっぱい催眠（2026-11-28）：催眠が大きく溜まる。かかりはじめていれば、力が抜ける ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('hypnoSister', t.hero.tx + 1, t.hero.ty, 30);
  kit.skillHit.call(t.c, e, { skillId: 'hypBustHypno' });
  assert.equal(hypnoOf(t.c), H.bustHypno, 'おっぱい催眠で、催眠が溜まる');
  assert.ok(H.bustHypno > H.hit, '抱擁より、ずっと溜まる');
  assert.ok(!t.c.conditions.has('handLed'), 'まだ、かかりはじめていない');
  kit.skillHit.call(t.c, e, { skillId: 'hypBustHypno' });
  assert.ok(t.c.conditions.has('handLed'), `催眠 ${hypnoOf(t.c)}：力が抜ける`);
}

// ---- リアルタイム：揺れている瞬間に見えていると、溜まる ----
{
  const t = setup();
  t.exp.spawnEnemy('hypnoSister', t.hero.tx + 3, t.hero.ty, 30);
  for (let i = 0; i < 32; i++) kit.realtime.call(t.c, 0.1);
  assert.ok(hypnoOf(t.c) > 0, '見ているだけで、催眠が溜まる');
}

// ---- 催眠 100：自分から出す → 負けの証「押し付け自慰」 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('hypnoSister', t.hero.tx + 1, t.hero.ty, 30);
  addHypno(t.c, e, 100);
  assert.equal(t.save.currentRun.hypnoEventPending, e.id, 'イベントが待っている');
  kit.turnEnd.call(t.c);   // その子のシーン（自分から出す）→ 果てる（場面の画面が無いので、そのまま進む）
  assert.ok(t.c.solo && t.c.climax.isClimax(), 'その子のシーンで果てる');
  assert.equal(t.save.currentRun.hypnoEventPending, null);
  assert.ok(hasMark(t.save.persistent, 'hypnoSister'), '負けの証');
  assert.equal(hypnoOf(t.c), 0, '催眠は 0 に戻る');
  assert.equal(t.save.currentRun.runSkills.pressSelf, 1, 'スキル「押し付け自慰」が、枠をふさぐ');
  assert.ok(t.c.skillSlotIds().includes('pressSelf'));
}

// ---- 押し付け自慰：隣にいるときだけ。押すと、自分から出して、彼女が強くなる ----
{
  const save = createDefaultSave();
  addMark(save.persistent, 'hypnoSister');
  const t = setup(save);
  t.c.grantWeaponTechs();
  assert.equal(t.save.currentRun.runSkills.pressSelf, 1, '証があれば、冒険のはじめから枠をふさぐ');
  assert.ok(t.c.skillBlocked('pressSelf'), 'シスターがいなければ押せない');
  const e = t.exp.spawnEnemy('hypnoSister', t.hero.tx + 1, t.hero.ty, 30);
  assert.equal(t.c.skillBlocked('pressSelf'), null, '隣にいれば押せる');
  const [lv0, ex0] = xp(t.c);
  const boost0 = e.girlBoost ?? 1;
  assert.equal(t.c.heroSkill('pressSelf'), null);
  const [lv1, ex1] = xp(t.c);
  assert.ok(lv1 < lv0 || ex1 < ex0, '経験値を自分から出してしまう');
  assert.ok(e.girlBoost > boost0, '彼女が汚れて、強くなる');
}

console.log('test-stage3-sister: ok');
