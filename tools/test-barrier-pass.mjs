// 結界（2026-11-29）：主人公は通れない（ぶつかると叩く）。女の子は通り抜けられる。囲む結界はひとまわり大きく、中にいるかは中心と半径で見る
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

const save = createDefaultSave();
save.currentRun.stageId = 'district';
const exp = new Exploration(B, save);
exp.arena = { enemies: [] };
exp.startFloor(1);
exp.units = exp.units.filter((u) => u.kind === 'hero');
const c = exp.combat;
const hero = exp.hero;
// まわり 3 マスが床の、広い場所に主人公を置く
const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
let spot = null;
for (let y = 3; y < exp.map.h - 3 && !spot; y++) for (let x = 3; x < exp.map.w - 3 && !spot; x++) if (open(x, y)) spot = { x, y };
assert.ok(spot, '広い場所');
hero.moveTo(spot.x, spot.y);
hero.fromX = spot.x; hero.fromY = spot.y;
const e = exp.spawnEnemy('gooGirl', spot.x + 3, spot.y, 10);
assert.ok(c.placeBarrier(e, { shape: 'cage', r: 1, turns: 8, hp: 1, label: '粘液の檻' }), '結界');
const R = 1 + B.gimmick.cageRadiusAdd;
assert.ok(c.barrierAt(spot.x + R, spot.y), `輪の半径 ${R}（ひとまわり大きい）`);
assert.ok(c.insideCage(e.id, '粘液の檻'), '主人公は輪の内側');
// 女の子は、結界のマスを通って、中へ入ってくる
let crossed = false;
for (let i = 0; i < 6; i++) {
  exp.stepTowardTile(e, spot.x + 1, spot.y);
  if (c.barrierAt(e.tx, e.ty)) crossed = true;
}
assert.ok(crossed, '女の子は、結界のマスに入れる');
assert.ok(Math.max(Math.abs(e.tx - spot.x), Math.abs(e.ty - spot.y)) < R, '輪の内側まで入ってきた');
console.log('barrier pass: ok');
