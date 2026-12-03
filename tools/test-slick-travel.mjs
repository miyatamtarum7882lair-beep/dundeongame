// 2026-12-03：滑る床と、クリックの自動の歩き。目的地を通り過ぎて、戻って、また滑る……を繰り返さない（dungeon/exploration.js の travelStep）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

const save = createDefaultSave();
save.currentRun.stageId = 'dungeon';
Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
const exp = new Exploration(B, save);
exp.arena = { enemies: [] };
exp.startFloor(1);
exp.arena = null;
exp.units = exp.units.filter((u) => u.kind === 'hero');
exp.combat.on('later', ({ fn }) => fn());
exp.combat.later = (_s, fn) => fn();
const m = exp.map;
// 横に 8 マス、床だけが続くところ
let s = null;
for (let y = 2; y < m.h - 2 && !s; y++) for (let x = 2; x < m.w - 10 && !s; x++) {
  let ok = true;
  for (let k = 0; k <= 7 && ok; k++) ok = m.isWalkable(x + k, y) && !(m.heightAt?.(x + k, y));
  if (ok) s = { x, y };
}
assert.ok(s, '横に続く床がある');
for (let i = 0; i < m.explored.length; i++) m.explored[i] = 1;
exp.hero.moveTo(s.x, s.y);
// 目的地（+2）のまわりが、ずっと滑る床
exp.terrain = [];
for (let k = 1; k <= 6; k++) exp.terrain.push({ kind: 'slick', owner: null, x: s.x + k, y: s.y, turns: 999, born: 0, label: 'ぬるぬるの床', color: '#9fe3ff', ready: 0 });
exp.clickTile(s.x + 2, s.y);
assert.ok(exp.travel, '歩きはじめる');
let steps = 0;
while (exp.travel && steps < 40) { exp.travelStep(); steps += 1; }
assert.ok(steps < 10, `往復を繰り返さずに止まる（${steps} 歩）`);
assert.equal(exp.travel, null);
console.log(`test-slick-travel: ok（${steps} 歩で止まった。いま ${exp.hero.tx - s.x} マス目）`);
