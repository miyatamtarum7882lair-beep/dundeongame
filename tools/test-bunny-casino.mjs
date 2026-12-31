// File: tools/test-bunny-casino.mjs
// 2026-12-31：特別な階「バニーズのカジノ」：繁華街で、ほんとうに選ばれるか・バニーだけか・ルーレットのマスがあり、どの目が出ても止まらないか
//   前は、出る子の表が空で、一度も起きなかった（だれも気づかなかったので、ここで見張る）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { CASINO_BUNNIES, FLOOR_THEMES, FLOOR_THEME_IDS, pickFloorTheme } from '../src/data/floorThemes.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { spawnWeightsFor } from '../src/data/stages.js';

const STAGES = ['dungeon', 'meadow', 'district', 'mansion', 'east', 'academy', 'lagoon'];
const can = (stage) => { const w = spawnWeightsFor(createDefaultSave().persistent, B, stage); return (id) => (w[id] ?? 0) > 0; };
const seen = Object.fromEntries(STAGES.map((s) => [s, new Set()]));
for (const s of STAGES) { const ok = can(s); for (let i = 0; i < 1500; i++) { const t = pickFloorTheme(3, B, Math.random, null, s, ok); if (t) seen[s].add(t.id); } }
assert.ok(seen.district.has('bunnyCasino'), '繁華街で、カジノの階が起きる');
for (const s of STAGES) if (s !== 'district') assert.ok(!seen[s].has('bunnyCasino'), `${s} では起きない`);
// どの特別な階も、どこかのステージで起きる（出る子の表が空になったら、ここで気づく）
const any = new Set(STAGES.flatMap((s) => [...seen[s]]));
const lost = FLOOR_THEME_IDS.filter((id) => (B.floorThemes.weights[id] ?? 1) > 0 && !any.has(id));
assert.deepEqual(lost, [], `一度も起きない特別な階：${lost.map((id) => FLOOR_THEMES[id].name).join('・')}`);

for (const id of CASINO_BUNNIES) { assert.ok(ENEMIES_BY_ID[id] && !ENEMIES_BY_ID[id].boss, `${id} がいる`); assert.ok(can('district')(id), `${id} は、繁華街に出る`); }

const outcomes = B.floorThemes.themes.bunnyCasino.outcomes;
for (let k = 0; k < 6; k++) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: 'bunnyCasino' };
  freshDreamHero(save);
  save.currentRun.hero.level = 5000;
  const ex = new Exploration(B, save), c = ex.combat;
  ex.startFloor(2 + (k % 2));
  assert.equal(save.currentRun.floorTheme?.id, 'bunnyCasino');
  const girls = ex.units.filter((u) => u.kind === 'enemy');
  assert.ok(girls.length >= 3, '子がいる');
  const other = girls.filter((u) => !CASINO_BUNNIES.includes(u.speciesId) && !ENEMIES_BY_ID[u.speciesId]?.npcOnly);   // 召喚だけの子・堕ちた子は、別の出来事で来る
  assert.deepEqual(other.map((u) => u.speciesId), [], 'バニーだけ');
  for (let i = 0; i < 60; i++) assert.ok(CASINO_BUNNIES.includes(ex.randomSpecies()), '援軍も、バニーだけ');
  const wheels = ex.specialTiles.filter((t) => t.kind === 'roulette');
  assert.ok(wheels.length >= 5, `ルーレットのマスがある（${wheels.length}）`);
  for (const t of wheels) assert.ok(ex.map.isWalkable(t.x, t.y), '歩いて踏める');
  // 目を順に出す
  c.later = (_s, fn) => fn();
  const total = outcomes.reduce((s, o) => s + o.w, 0), rnd = Math.random;
  let at = 0;
  for (let i = 0; i < Math.min(outcomes.length, wheels.length); i++) {
    const mid = (at + outcomes[i].w / 2) / total; at += outcomes[i].w;
    let first = true;
    Math.random = () => { if (first) { first = false; return mid; } return rnd(); };
    const { x, y } = wheels[i], n = ex.specialTiles.length;
    try { c.floorStep(x, y); } finally { Math.random = rnd; }
    assert.equal(ex.specialTiles.length, n - 1, '踏んだマスは消える');
  }
}
// 「◯◯だけ」の階は、どのステージでも 3 種類から（2026-12-31：メイド屋敷が、メイドさん 1 人の種類だけの階だった）
for (const s of STAGES) {
  const ok = can(s);
  for (let i = 0; i < 2500; i++) {
    const t = pickFloorTheme(3, B, Math.random, null, s, ok), only = t && FLOOR_THEMES[t.id].species?.(t.attr).filter(ok);
    if (only) assert.ok(only.length >= B.floorThemes.minKinds, `${s} の「${FLOOR_THEMES[t.id].name}」${t.attr ?? ''}：${only.join('・')}`);
  }
}
assert.ok(seen.mansion.has('maidManor') && !seen.academy.has('maidManor'), 'メイド屋敷は、夢見の屋敷で');
// 「◯◯だけ」のほかの階も、相方と援軍まで、その子たちだけ
for (const [stage, id] of [['mansion', 'maidManor'], ['district', 'attrFloor']]) for (let k = 0; k < 4; k++) {
  const save = createDefaultSave();
  save.currentRun.stageId = stage;
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: id };
  freshDreamHero(save);
  const ex = new Exploration(B, save);
  ex.startFloor(2);
  const theme = save.currentRun.floorTheme, only = FLOOR_THEMES[id].species(theme.attr);
  for (let i = 0; i < 60; i++) { const sp = ex.randomSpecies(); assert.ok(only.includes(sp), `${FLOOR_THEMES[id].name}の援軍：${sp}`); }
}
console.log('bunny casino: ok');
