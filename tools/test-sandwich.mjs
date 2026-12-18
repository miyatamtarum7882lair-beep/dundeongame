// こすり合わせ（2026-11-29。battle/pairBond.js・battle/combatSandwich.js）
//   組み合わせの二人のこすり合わせは、速く・強く。完遂しても、組み合わせ技（ユナイト）は覚えない
//   二人の間に「間に入る♡」の印。踏むとイベント「プレイヤーを挟んでこすり合わせ」：果てない・完遂して強くなる・組ごと／部位ごとの効果
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { rubComboOf } from '../src/battle/pairBond.js';
import { weakPct } from '../src/battle/weakness.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  c.on('later', ({ fn }) => fn());
  // まわりの広い床に主人公
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 3; y < exp.map.h - 3 && !s; y++) for (let x = 3; x < exp.map.w - 3 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  return { save, exp, c, hero: exp.hero, s };
}

// ---- 組み合わせの二人：強くなったこすり合わせ。間に入ると、挟まれる（果てない） ----
{
  const t = setup();
  assert.ok(rubComboOf('pleadBunny', 'loveBunny'), 'ハートの檻の二重奏は、組み合わせ');
  const a = t.exp.spawnEnemy('pleadBunny', t.s.x + 2, t.s.y - 1, 10);
  const b = t.exp.spawnEnemy('loveBunny', t.s.x + 2, t.s.y + 1, 10);
  const pair = t.c.bonds.start(a, b);
  assert.ok(pair.combo, '組み合わせのこすり合わせ');
  assert.ok(pair.fx.mp > 1.4, '見せつけの吸収も強い');
  const tile = t.c.sandwichTile(pair);
  assert.ok(tile, '間に入る印');
  assert.equal(Math.max(Math.abs(tile.x - a.tx), Math.abs(tile.y - a.ty)), 1);
  assert.equal(Math.max(Math.abs(tile.x - b.tx), Math.abs(tile.y - b.ty)), 1);
  const lv0 = a.level;
  t.hero.moveTo(tile.x, tile.y);
  t.c.hs.mp = t.c.hs.maxMp;
  assert.equal(t.c.sandwichStep(tile.x, tile.y), true, '踏むと、イベント');
  assert.ok(!t.c.sandwich, 'イベントが終わった');
  assert.ok(!t.c.climax.isClimax() && t.c.hs.mp >= Math.ceil(t.c.hs.maxMp * B.pairBond.sandwich.mpKeep), '果てない（我慢は残る）');
  assert.equal(t.c.bonds.active.length, 0, 'こすり合わせは完遂');
  assert.ok(a.level >= lv0 + B.pairBond.sandwich.levelGain, `二人が強くなった（Lv ${lv0} → ${a.level}）`);
  assert.equal(a.bondPartner, undefined, '組み合わせ技は覚えない');
  assert.ok(weakPct(t.save.persistent, 'tempt') > 0, '誘惑に弱い（自分から間に入った）');
}

// ---- 組み合わせでない二人：部位ごとの効果 ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('kissDevil', t.s.x + 2, t.s.y - 1, 10);
  const b = t.exp.spawnEnemy('kissDevil', t.s.x + 2, t.s.y + 1, 10);
  const pair = t.c.bonds.start(a, b);
  assert.ok(!pair.combo, '同じ子どうしは、組み合わせではない');
  const tile = t.c.sandwichTile(pair);
  t.hero.moveTo(tile.x, tile.y);
  assert.ok(t.c.sandwichStep(tile.x, tile.y));
  assert.ok(t.c.conditions.has('charmed'), '口どうし：魅了');
  assert.ok(weakPct(t.save.persistent, 'mouth') > 0, '口に弱い');
}

// ---- 印は、遠いと出ない・なめた擦り付けには出ない ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('pleadBunny', t.s.x + 2, t.s.y - 1, 10);
  const b = t.exp.spawnEnemy('loveBunny', t.s.x + 2, t.s.y + 1, 10);
  const pair = t.c.bonds.start(a, b, { mock: true });
  assert.equal(t.c.sandwichTile(pair), null, 'なめた擦り付けには、間に入る印は出ない');
}
console.log('sandwich: ok');
