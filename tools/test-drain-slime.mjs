// File: tools/test-drain-slime.mjs
// 2026-12-01：ドレインスライムの呪文（battle/combatDrainSlime.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  save.persistent.rp = 500;
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 7; y < exp.map.h - 7 && !s; y++) for (let x = 7; x < exp.map.w - 7 && !s; x++) if (open(x, y)) s = { x, y };
  if (s) exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const C = B.drainSlime;

// ---- 予告して、植えつける ----
{
  const t = setup();
  const w = t.exp.spawnEnemy('witchSuccubus', t.hero.tx + 2, t.hero.ty, 30);
  const r = Math.random;
  Math.random = () => 0;
  let it;
  try { it = t.c.drainSlimeIntent(w, 2); } finally { Math.random = r; }
  assert.equal(it?.kind, 'slimeCurse', '呪文の予告');
  t.c.tacticAct(w, 2);
  assert.ok(t.c.drainSlime(), '体内にスライム');
  assert.equal(t.c.drainSlime().left, C.turns);
  assert.equal(t.c.drainSlimeIntent(w, 2), null, '二重には植えない');
}
// ---- 毎ターン吸う・10 ターンごとに能力 → 倒せば戻る ----
{
  const t = setup();
  const w = t.exp.spawnEnemy('witchSuccubus', t.hero.tx + 3, t.hero.ty, 30);
  t.c.drainSlimePlant(w);
  const lv0 = t.save.currentRun.hero.level;
  const rp0 = t.save.persistent.rp;
  for (let i = 0; i < C.everyStat; i++) t.c.drainSlimeTurn();
  const sl = t.c.drainSlime();
  assert.ok(sl.exp > 0, '経験値をためこむ');
  assert.ok(t.save.currentRun.hero.level < lv0, 'レベルが下がる');
  assert.ok(sl.stats.length >= 1 && t.save.persistent.rp < rp0, '能力も吸われる');
  // 倒すと、解けて戻る
  t.c.drainSlimeOnKill(w);
  assert.equal(t.c.drainSlime(), null, '倒すと解ける');
  assert.equal(t.save.persistent.rp, rp0, '能力が戻る');
}
// ---- 100 ターンで大噴出：特大のスライムがまき散らされ、動けない。スライムは女の子へ這う ----
{
  const t = setup();
  const w = t.exp.spawnEnemy('witchSuccubus', t.hero.tx + 5, t.hero.ty + 5, 30);
  t.c.drainSlimePlant(w);
  t.c.drainSlime().left = 1;
  t.c.drainSlime().exp = 5000;
  t.c.drainSlimeTurn();
  const sl = t.c.drainSlime();
  assert.ok(sl.burst, '大噴出した');
  const slimes = t.c.spills().filter((s) => s.slime);
  assert.ok(slimes.length >= 6, `特大のスライム（${slimes.length}）`);
  assert.ok(slimes.every((s) => s.kind !== 'exp' || s.size === 4), '特大');
  assert.ok(t.c.conditions.has('pinned'), '動けない');
  assert.ok((w.girlBoost ?? 1) > 1, '女の子が強くなる');
  const far = slimes.reduce((m, s) => Math.max(m, Math.max(Math.abs(s.x - w.tx), Math.abs(s.y - w.ty))), 0);
  t.c.drainSlimeTurn();
  const far2 = t.c.spills().filter((s) => s.slime).reduce((m, s) => Math.max(m, Math.max(Math.abs(s.x - w.tx), Math.abs(s.y - w.ty))), 0);
  assert.ok(far2 <= far, 'スライムは、女の子のほうへ這う');
}
// ---- 育つのが早まる（2026-12-01）：吸われる・果てる・誘いに乗る・魔女のそば ----
{
  const t = setup();
  const w = t.exp.spawnEnemy('witchSuccubus', t.hero.tx + 6, t.hero.ty, 30);
  t.c.drainSlimePlant(w);
  const sl = t.c.drainSlime();
  const F = C.feed;
  t.c.drainSlimeFeed('hit');
  assert.equal(sl.left, C.turns - F.hit, '技で吸われると、早まる');
  t.c.drainSlimeFeed('climax');
  assert.equal(sl.left, C.turns - F.hit - F.climax, '果てると、ぐんと早まる');
  t.c.drainSlimeFeed('accept');
  assert.equal(sl.left, C.turns - F.hit - F.climax - F.accept, '誘いに乗ると、早まる');
  // 遠いと、1 ターンに 1 だけ
  let before = sl.left;
  t.c.drainSlimeTurn();
  assert.equal(sl.left, before - 1, '魔女から遠いと、ふつう');
  // 魔女のそばだと、よけいに
  w.moveTo(t.hero.tx + 2, t.hero.ty);
  before = sl.left;
  t.c.drainSlimeTurn();
  assert.equal(sl.left, before - 1 - F.nearCaster, '魔女のそばだと、早まる');
  // 大噴出は、ターンの区切りで（早まっても、残りは 1 まで）
  sl.left = 3;
  t.c.drainSlimeFeed('climax');
  assert.equal(sl.left, 1, '残りは 1 より下がらない');
  assert.ok(!sl.burst);
  t.c.drainSlimeTurn();
  assert.ok(sl.burst, '次のターンで大噴出');
}
// ---- スライムで果てる（2026-12-02）：限界のあいだ、お腹のスライムが絶頂ゲージを削り、底まで来ると、植えつけた魔女のシーン ----
{
  const t = setup();
  const w = t.exp.spawnEnemy('witchSuccubus', t.hero.tx + 3, t.hero.ty, 30);
  t.c.drainSlimePlant(w);
  const scenes = [];
  t.c.startSoloScene = (units, o) => { scenes.push({ units, o }); return true; };
  t.c.drainSlimeTurn();
  assert.equal(scenes.length, 0, '限界でなければ、スライムでは果てない');
  t.c.hs.mp = t.c.mpFloor?.() ?? 0;
  t.c.mpSpent();
  assert.ok(t.c.limitOn(), '限界に入った');
  const g0 = t.c.hs.mp;
  t.c.drainSlimeTurn();
  assert.ok(t.c.hs.mp < g0, 'お腹のスライムが、絶頂ゲージを削る');
  for (let i = 0; i < 40 && !scenes.length; i++) t.c.drainSlimeTurn();
  assert.equal(scenes.length, 1, 'ゲージの底で、スライムだけで果てる');
  assert.equal(scenes[0].units[0], w, '植えつけた魔女のシーン');
  t.c.drainSlimeTurn();
  assert.equal(scenes.length, 1, '続けては果てない（cdTurns）');
}
console.log('drain slime: ok');
