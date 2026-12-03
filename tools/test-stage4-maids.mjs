// File: tools/test-stage4-maids.mjs
// 2026-12-01：ステージ 4 のメイドの 3 人（battle/girls/stage4/）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { weaponGone } from '../src/battle/heroBonus.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir(1, 0);
  exp.refresh();
  const c = exp.combat;
  c.offerChoice = () => false;
  c.evadeChance = () => 0;
  c.telegraphDodged = () => false;
  return { save, exp, c, hero: exp.hero, run: save.currentRun };
}
const play = (c) => { for (let i = 0; i < 600 && c.director.busy(); i++) c.director.update(0.05); };

// ---- ネコメイド（2026-12-02：遠隔耳舐め魔法が中心。くわしくは test-ear-lick.mjs）：耳とろけ・耳そうじの誘い・ざこ実況・ひらり。武器は奪わない ----
{
  const t = setup();
  const K = GIRL_KITS.brattyMaid;
  const e = t.exp.spawnEnemy('brattyMaid', t.hero.tx + 1, t.hero.ty, 30);
  K.skillHit.call(t.c, e, { skillId: 'bmSnatch' });
  assert.ok(t.c.meter('brattyMaid.ear') > 0, '耳打ちで、耳とろけがたまる');
  assert.ok(!weaponGone(t.save), '武器は奪わない');
  assert.equal(withRandom(0.99, () => K.defendSelf.call(t.c, e)), null, '耳とろけが低いと、よけない');
  // 2026-12-03：となりで叩こうとすると、胸でためらわせて（ダメージなし）、そのあと下がる
  const hz = withRandom(0, () => K.defendSelf.call(t.c, e));
  assert.ok(hz?.dodge && hz.press, '胸でためらわせる');
  assert.ok(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) > 1, 'ためらわせたあと、下がる');
  // 耳そうじの誘いに乗る：耳とろけが大きくたまり、すぐに魔法が来る
  K.choice.call(t.c, e, 'bmAsk', 'accept');
  assert.ok(t.c.meter('brattyMaid.ear') >= 30, '耳そうじ：大きくたまる');
  assert.ok(t.c.bmLick, 'すぐに、耳舐めの魔法');
  // 耳とろけ 70：ざこ実況・ひらり
  const other = t.exp.spawnEnemy('wetMaid', t.hero.tx + 6, t.hero.ty, 30);
  other.noticed = false;
  K.skillHit.call(t.c, e, { skillId: 'bmUlt' });
  K.skillHit.call(t.c, e, { skillId: 'bmTail' });
  assert.ok(t.c.meter('brattyMaid.ear') >= 70);
  assert.ok(other.noticed || t.run.bmZakoFloor === t.run.floor, 'ざこ実況');
  assert.ok(withRandom(0, () => K.defendSelf.call(t.c, e))?.dodge, 'ひらりとよける');
  assert.ok(K.drainMul.call(t.c, e) > 1.3, '耳とろけが高いほど、吸われる');
  let w = [{ skillId: 'bmBig', weight: 1 }];
  K.weights.call(t.c, e, w, 1);
  assert.equal(w[0].weight, 0, '耳とろけ 80 までは、耳イキさせは来ない');
  t.c.setMeter('brattyMaid.ear', 100);
  w = [{ skillId: 'bmBig', weight: 1 }];
  K.weights.call(t.c, e, w, 1);
  assert.ok(w[0].weight > 1, '耳イキ：耳イキさせが来る');
}
// ---- 濡れたメイド：投げキッスの落ちたマスが濡れる。絞り終わると、濡れ度のぶんこぼれる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('wetMaid', t.hero.tx + 3, t.hero.ty, 30);
  GIRL_KITS.wetMaid.shotLand.call(t.c, e, { sp: 'wetMaid', tx: t.hero.tx, ty: t.hero.ty + 1 });
  assert.ok(t.c.terrainAt(t.hero.tx, t.hero.ty + 1, 'slick').length, '落ちたマスが濡れた床になる');
  for (let i = 0; i < 8; i++) GIRL_KITS.wetMaid.shotHit.call(t.c, e);
  assert.ok(t.c.meter('wetMaid.wet') >= 60, '当たるたびに濡れる');
  assert.ok(GIRL_KITS.wetMaid.bindMul.call(t.c, e, { skillId: 'wmSqueeze' }) > 1.5, '絞りは、濡れ度のぶん強い');
  const s0 = t.c.spills().length;
  GIRL_KITS.wetMaid.bindEnd.call(t.c, e, { skillId: 'wmSqueeze' }, 'escape');
  assert.ok(t.c.spills().length > s0 && t.c.meter('wetMaid.wet') === 0, '絞り終わると、こぼれて濡れ度は 0');
}
// ---- たくし上げのメイド：太ももの間に落ちた雫は拾えない。倒すと拾える ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('skirtMaid', t.hero.tx + 1, t.hero.ty, 30);
  for (let i = 0; i < 2; i++) GIRL_KITS.skirtMaid.skillHit.call(t.c, e, { skillId: 'smPeek' });
  assert.ok(t.c.meter('skirtMaid.peek') >= 30 && t.c.conditions.has('gazeLocked'), 'たくし上げが高いと、見とれる');
  t.c.spillFrom(e, 2, { near: true, noCallout: true });
  GIRL_KITS.skirtMaid.bindSecond.call(t.c, e, { skillId: 'smThigh' });
  const locked = t.c.spills().filter((s) => s.lockedBy === e.id);
  assert.ok(locked.length > 0, '太ももの間に落ちた');
  const s = locked[0];
  assert.equal(t.c.spillHeroStep(s.x, s.y), false, '主人公は拾えない');
  e.hp = 0;
  GIRL_KITS.skirtMaid.killed.call(t.c, e);
  assert.ok(t.c.spillHeroStep(s.x, s.y), '倒すと、拾える');
}
// ---- ネコメイド（2026-12-03）：チャームポイントは口と胸だけ・間合いを保つ・毛糸玉の罠 ----
{
  const { charmAttrsOf } = await import('../src/data/charmAttrs.js');
  assert.deepEqual(charmAttrsOf('brattyMaid'), ['mouth', 'bust'], 'チャームポイントは口と胸だけ');
  const t = setup();
  const K = GIRL_KITS.brattyMaid;
  const e = t.exp.spawnEnemy('brattyMaid', t.hero.tx + 1, t.hero.ty, 30);
  const d = () => Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty));
  // 近いと下がる（毛糸玉を置いていく：乱数 0.5 は、からかい 0.18 より大きく、毛糸玉 0.3 より大きい → 置かない）
  assert.equal(withRandom(0.5, () => K.act.call(t.c, e)), true);
  assert.equal(d(), 2, '近いと、下がる');
  withRandom(0.5, () => K.act.call(t.c, e));
  assert.equal(d(), 3, 'まだ近いと、もう 1 歩');
  // ちょうどいい間合い（4）では、その場から。離れすぎ（6）なら、寄る
  e.moveTo(t.hero.tx + 4, t.hero.ty);
  withRandom(0.5, () => K.act.call(t.c, e));
  assert.equal(d(), 4, 'ちょうどいい間合いでは、その場から');
  e.moveTo(t.hero.tx + 6, t.hero.ty);
  withRandom(0.5, () => K.act.call(t.c, e));
  assert.equal(d(), 5, '離れすぎると、寄る');
  // 下がるとき、毛糸玉を置いていく（乱数 0.25：からかい 0.18 より大きく、毛糸玉 0.3 より小さい）
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  t.exp.pickups = [];
  const at = { x: e.tx, y: e.ty };
  withRandom(0.25, () => K.act.call(t.c, e));
  const yarn = t.exp.pickups.find((p) => p.kind === 'catYarn');
  assert.ok(yarn && yarn.x === at.x && yarn.y === at.y, '下がったあとに、毛糸玉の罠');
  // 踏む：足がからまり、彼女が飛びこんできて、胸を押しつける（技）・両耳
  let used = null;
  t.c.useSkill = (u, id) => { used = { u, id }; };
  t.exp.hero.moveTo(yarn.x, yarn.y);
  t.exp.checkPickup(yarn.x, yarn.y);
  assert.ok(!t.exp.pickups.includes(yarn), '踏むと消える');
  assert.ok(t.c.conditions.has('pinned'), '足がからまって、動けない');
  assert.equal(used?.id, 'bmPlay', '飛びこんで、胸を押しつける');
  assert.ok(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) <= 1, 'となりへ飛びこむ');
  assert.ok(t.c.meter('brattyMaid.ear') >= 15, '耳とろけがたまる');
}
console.log('test-stage4-maids: ok');
