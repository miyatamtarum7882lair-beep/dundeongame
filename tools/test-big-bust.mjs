// File: tools/test-big-bust.mjs
// 2026-12-03：爆乳サキュバス（id は secretarySucc のまま。battle/girls/stage4/bigBust.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { STAGE4_TABLE } from '../src/data/stage4Girls.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

const ID = 'secretarySucc';
const K = GIRL_KITS[ID];
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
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
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -5; dx <= 5; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 6; x < exp.map.w - 6 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir(1, 0);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const hyp = (c) => c.meter(`${ID}.hypno`);

// ---- 秘書の要素は無い・名前・胸だけ ----
assert.equal(ENEMIES_BY_ID[ID].name, '爆乳サキュバス');
const names = STAGE4_TABLE[ID].skills.map((s) => s[1]).join('');
for (const w of ['秘書', '書類', '机', '押印', '残業', '転送', '契約', 'ラブレター', '社長', '重役']) assert.ok(!names.includes(w), `秘書の要素「${w}」は無い`);
assert.ok(STAGE4_TABLE[ID].skills.every((s) => s[2] === 'bust'), '技はぜんぶ胸');
assert.ok(names.includes('おっぱい催眠') && names.includes('おっぱい封印'), 'おっぱい催眠・おっぱい封印');
assert.ok(!K.drainMul, '吸う量の倍率は、かけない');
assert.ok(!(B.girls?.[ID]?.hpMul), 'HP の倍率は、かけない');

// ---- おっぱい催眠：たまる・見とれ・満ちたら胸へ歩いていく ----
{
  const t = setup();
  const e = t.exp.spawnEnemy(ID, t.hero.tx + 4, t.hero.ty, 30);
  K.skillHit.call(t.c, e, { skillId: 'scOvertime' });
  assert.ok(hyp(t.c) >= 20, 'おっぱい催眠で、たまる');
  e.moveTo(t.hero.tx + 2, t.hero.ty);
  const h0 = hyp(t.c);
  K.turnEnd.call(t.c);
  assert.ok(hyp(t.c) > h0, '目の前で揺れていると、たまる');
  // 見とれ：叩こうとすると手が止まる・離れようとすると足が止まる
  t.c.setMeter(`${ID}.hypno`, 70);
  assert.ok(withRandom(0, () => K.defendSelf.call(t.c, e))?.dodge, '見とれて手が止まる');
  assert.equal(withRandom(0, () => K.heroMoveCheck.call(t.c, -1, 0)), 'wait', '離れようとすると、足が止まる');
  assert.equal(withRandom(0, () => K.heroMoveCheck.call(t.c, 1, 0)), null, '近づくのは止めない');
  t.c.setMeter(`${ID}.hypno`, 10);
  assert.equal(withRandom(0, () => K.defendSelf.call(t.c, e)), null, '浅いうちは、ふつうに叩ける');
  // 満ちる：胸のほうへ
  e.moveTo(t.hero.tx + 5, t.hero.ty);
  t.exp.refresh();
  const d0 = chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty);
  t.c.setMeter(`${ID}.hypno`, 95);
  K.skillHit.call(t.c, e, { skillId: 'scOvertime' });
  assert.ok(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) < d0, '胸のほうへ、歩いていった');
  assert.equal(hyp(t.c), B.girls[ID].kit.hypno.keep, '満ちたあとは、少し戻る');
  assert.ok(e.bbFollow != null, '次の番は、埋める');
}
// ---- おっぱい封印：スキルを封じる。深いとアイテムも ----
{
  const t = setup();
  const e = t.exp.spawnEnemy(ID, t.hero.tx + 2, t.hero.ty, 30);
  K.skillHit.call(t.c, e, { skillId: 'scSend' });
  assert.ok(t.c.heroSealed() > 0, 'スキルを封じた');
  assert.equal(t.c.heroSealed({ items: true }), 0, '浅いと、アイテムは封じない');
  t.run.heroSeal = null;
  t.c.setMeter(`${ID}.hypno`, 70);
  K.skillHit.call(t.c, e, { skillId: 'scSend' });
  assert.ok(t.c.heroSealed({ items: true }) > 0, '乳催眠が深いと、アイテムも');
  assert.equal(t.run.heroSeal.label, 'おっぱい封印');
}
// ---- 谷間の呼び声：引き寄せ ----
{
  const t = setup();
  const e = t.exp.spawnEnemy(ID, t.hero.tx + 5, t.hero.ty, 30);
  const d0 = chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty);
  K.skillHit.call(t.c, e, { skillId: 'scCall' });
  assert.ok(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) < d0, '引き寄せられた');
}
// ---- 谷間のハート（弾）：乳催眠がたまる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy(ID, t.hero.tx + 3, t.hero.ty, 30);
  K.shotHit.call(t.c, e);
  assert.ok(hyp(t.c) > 0);
}
console.log('big bust: ok');
