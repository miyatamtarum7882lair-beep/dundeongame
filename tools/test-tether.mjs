// File: tools/test-tether.mjs
// 2026-12-05：紐付け（battle/combatTether.js・data/tether.js）と、技の最中の台詞の字幕（skillLine）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TETHER, TETHER_GIRLS } from '../src/data/tether.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { ENEMY_DIALOGUE, midLineFor } from '../src/data/enemyDialogue.js';
import { STAGE5_TABLE } from '../src/data/stage5Girls.js';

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
  exp.map.explored?.fill(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (exp.map.isWalkable(x, y) && exp.map.isWalkable(x + 1, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const lines = [];
  exp.combat.on('skillLine', (l) => lines.push(l));
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun, lines };
}
const put = (t, id, dx = 1, dy = 0) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const play = (t) => { for (let i = 0; i < 400 && t.c.director.busy(); i++) t.c.director.update(0.05); };

// ---- 表 ----
for (const [id, G] of Object.entries(TETHER_GIRLS)) {
  assert.ok(ENEMIES_BY_ID[id], `${id} がいる`);
  assert.ok(['attack', 'skill'].includes(G.action) && G.apply.length && G.fire.length && G.what, `${id} の紐付け`);
}
// ---- 城の 23 人：技の最中の言葉責め（mid）がある ----
for (const id of Object.keys(STAGE5_TABLE)) {
  assert.ok(ENEMY_DIALOGUE[id]?.lines?.mid?.length >= 3, `${id}：技の最中の台詞`);
  assert.ok(midLineFor(id, null), `${id}：まん中のひとこと`);
}
// ---- 紐付けられる → 剣を振るたびに、声がよみがえる・我慢が削れる・濃くなる ----
{
  const t = setup();
  const e = put(t, 'hushCat');
  assert.ok(t.c.tetherApply(e), '紐付けられた');
  assert.equal(t.c.tethers().length, 1);
  assert.ok(t.lines.some((l) => l.name === e.name), '結ばれたときの台詞（字幕）');
  // その子がいなくなっても、声はよみがえる
  t.exp.units = t.exp.units.filter((u) => u !== e);
  const mp0 = t.c.hs.mp;
  const d0 = t.run.expDensity ?? 0;
  t.lines.length = 0;
  t.c.tetherFire('skill');
  assert.equal(t.lines.length, 0, '技では、よみがえらない（剣の紐）');
  t.c.tetherFire('attack');
  assert.ok(t.lines.length === 1 && t.lines[0].name === e.name, 'いない子の声が、字幕で');
  assert.ok(t.c.hs.mp < mp0, '我慢が削れる');
  assert.ok((t.run.expDensity ?? 0) > d0, '濃くなる');
  // 回数でほどける
  for (let i = 0; i < 10; i++) t.c.tetherFire('attack');
  assert.equal(t.c.tethers().length, 0, `${TETHER.uses} 回でほどける`);
}
// ---- 重ねがけ・上限 ----
{
  const t = setup();
  const e = put(t, 'bellGirl');
  t.c.tetherApply(e);
  t.c.tetherApply(e);
  assert.equal(t.c.tethers()[0].left, Math.min(TETHER.maxUses, TETHER.uses * 2), '同じ子は、回数が足される');
  for (const id of ['hushCat', 'scentBunny', 'lickOnee']) t.c.tetherApply(put(t, id, 0, 1));
  assert.equal(t.c.tethers().length, TETHER.max, '同時に結ばれるのは上限まで');
}
// ---- 剣を振ると、よみがえる（combatHero.heroAttackDir から） ----
{
  const t = setup();
  const e = put(t, 'scentBunny');
  t.c.tetherApply(e);
  const left = t.c.tethers()[0].left;
  t.c.heroAttackDir(1, 0);
  assert.equal(t.c.tethers()[0]?.left ?? 0, left - 1, '剣を振ると、1 回よみがえる');
}
// ---- 女の子の技：台詞は画面の下の字幕（skillLine）で ----
{
  const t = setup();
  const e = put(t, 'hushCat');
  t.lines.length = 0;
  withRandom(0.99, () => t.c.useSkill(e, 'hcLick', {}));
  play(t);
  assert.ok(t.lines.some((l) => l.name === e.name), '技の台詞が字幕に出る');
}
console.log('tether: ok');
