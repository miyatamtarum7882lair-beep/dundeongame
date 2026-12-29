// File: tools/test-stage3-witch.mjs
// 2026-11-27：ウィッチサキュバス（docs/stage3/design.md 5-1）。こぼさせて、媚薬に変える
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { hasMark } from '../src/battle/defeatMarks.js';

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
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const put = (t, id, dx, dy) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const kit = GIRL_KITS.witchSuccubus;
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// ---- 胸の技でこぼれ、舌の呪文で媚薬入りに ----
{
  const t = setup();
  const w = put(t, 'witchSuccubus', 1, 0);
  withRandom(0, () => kit.skillHit.call(t.c, w, { skillId: 'wchHug' }));
  const drops = t.c.spills().filter((s) => s.kind === 'exp');
  assert.ok(drops.length >= B.girls.witchSuccubus.spill.units, '胸の技で、経験値がこぼれる');
  kit.skillHit.call(t.c, w, { skillId: 'wchLick' });
  assert.ok(t.c.spills().every((s) => s.kind !== 'exp' || s.potion), '舌の呪文で、雫がすべて媚薬入り');

  // 主人公が踏む：経験値は戻るが、媚薬が溜まる
  const max0 = t.c.hs.maxMp;
  const [lv0, ex0] = [t.c.hs.level, t.c.hs.exp];
  const s = t.c.spills()[0];
  t.c.spillPick(t.hero, s, { hero: true });
  assert.ok(t.c.hs.level > lv0 || t.c.hs.exp > ex0, '経験値は戻る');
  assert.equal(t.save.currentRun.aphro.stacks, 1, '媚薬が溜まる');
  assert.ok(t.c.hs.maxMp < max0 + 50, '我慢の最大値が下がる（戻ったレベルの分を除いて）');
  assert.ok(t.c.conditions.has('aphro'), '一時状態「媚薬」');

  // 媚薬が溜まったまま果てる：負けの証
  kit.climaxStart.call(t.c);
  assert.ok(hasMark(t.save.persistent, 'witchSuccubus'), '負けの証「媚薬漬け」');
  const maxBefore = t.c.hs.maxMp;
  t.c.aphroClear();
  assert.ok(t.c.hs.maxMp > maxBefore && !t.save.currentRun.aphro && !t.c.conditions.has('aphro'), '絶頂が終わると、媚薬が抜けて我慢の最大値が戻る');
}

// ---- リアルタイム：媚薬の雫から湯気が立ち（雫は残る）、湯気のそばで体が熱くなる（濃くなる。我慢は減らない。2026-12-29） ----
{
  const t = setup();
  const w = put(t, 'witchSuccubus', 3, 0);
  t.c.spills().push({ x: t.hero.tx + 1, y: t.hero.ty, kind: 'exp', exp: 10, units: 1, potion: true, potionAge: 0, born: 0 });
  const C = B.girls.witchSuccubus.potion;
  kit.realtime.call(t.c, C.steamSec + 0.1);
  assert.equal(t.c.spills().length, 1, '2026-11-29：雫は消えない（床に残る）');
  assert.ok(t.exp.witchSteam.length >= 1, '湯気が立つ');
  assert.equal(t.exp.witchSteam.length, 1);
  const mp0 = t.c.hs.mp, d0 = t.c.expDensity();
  for (let i = 0; i < 20; i++) kit.realtime.call(t.c, 0.25);
  assert.equal(t.c.hs.mp, mp0, '湯気のそばにいるだけでは、我慢は減らない');
  assert.ok(t.c.expDensity() > d0, '湯気のそばで、経験値が濃くなる');
  assert.ok(w);
}

// ---- 媚薬の通り道：媚薬の雫のある向きだけ空けて、結界で囲む（雫が無ければ、どこか 1 か所。こぼさせない） ----
for (const drop of [true, false]) {
  const t = setup();
  const w = put(t, 'witchSuccubus', 3, 0);
  // まわり 8 マスを床にする（結界を張れるように）
  const walk = t.exp.map.isWalkable.bind(t.exp.map);
  t.exp.map.isWalkable = (x, y) => (Math.abs(x - t.hero.tx) <= 2 && Math.abs(y - t.hero.ty) <= 2) || walk(x, y);
  t.exp.walk = (x, y) => t.exp.map.isWalkable(x, y);
  t.save.currentRun.spills = [];
  t.exp.spills = [];
  if (drop) t.c.spills().push({ x: t.hero.tx, y: t.hero.ty + 1, kind: 'exp', exp: 10, units: 1, born: 0 });
  const n0 = t.c.spills().length;
  kit.skillHit.call(t.c, w, { skillId: 'wchRoad' });
  const potions = t.c.spills().filter((s) => s.potion);
  assert.equal(t.c.spills().length, n0, 'こぼさせない');
  assert.equal(potions.length, drop ? 1 : 0, '近くの雫は、媚薬入りに');
  const bars = t.c.barriers();
  assert.ok(bars.length > 0, '結界で囲む');
  const r = bars[0].cr, on = (dx, dy) => bars.some((b) => b.x === t.hero.tx + dx * r && b.y === t.hero.ty + dy * r);
  if (drop) assert.ok(!on(0, 1), '雫のある向きは、空いている');
  const open = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].filter(([dx, dy]) => t.exp.map.isWalkable(t.hero.tx + dx * r, t.hero.ty + dy * r) && !t.exp.unitAt(t.hero.tx + dx * r, t.hero.ty + dy * r) && !on(dx, dy));
  assert.equal(open.length, 1, '空いているのは、1 か所');
}

console.log('test-stage3-witch: ok');
