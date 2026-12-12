// File: tools/test-choice-block.mjs
// 2026-12-13：選択肢を出さない場面
//   ・拘束されているあいだ・運ばれているあいだは、誘いの選択肢を出さない
//   ・前置きのあいだに捕まった・運ばれはじめたら、選択肢の画面は出さずに取りやめる（答えは数えない）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES } from '../src/data/enemies.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  return { exp, c: exp.combat, hero: exp.hero };
}
function openSpot(exp) {
  const m = exp.map;
  for (let y = 4; y < m.h - 4; y++) for (let x = 4; x < m.w - 4; x++) {
    let ok = true;
    for (let dy = -3; dy <= 3 && ok; dy++) for (let dx = -3; dx <= 3 && ok; dx++) if (!m.isWalkable(x + dx, y + dy) || exp.unitAt(x + dx, y + dy)) ok = false;
    if (ok) return { x, y };
  }
  throw new Error('ひらけた床が無い');
}

// 選択肢を出す技を持つ子を探す
const t0 = setup();
let pair = null;
for (const sp of ENEMIES) {
  for (const id of B.temptation.choiceSkills ?? []) if (t0.c.activeChoiceFor(sp.id, id)) { pair = { sp: sp.id, id }; break; }
  if (pair) break;
}
assert.ok(pair, '選択肢を出す技が見つからない');

function girl() {
  const t = setup();
  const p = openSpot(t.exp);
  t.hero.moveTo(p.x, p.y);
  const e = t.exp.spawnEnemy(pair.sp, p.x + 1, p.y, 10);
  t.exp.refresh?.();
  const shown = [];
  t.c.on('enemyChoiceStart', (info) => shown.push(info));
  return { ...t, e, shown };
}

// ふだんは出せる
{
  const t = girl();
  assert.equal(t.c.offerChoice(t.e, pair.id, () => {}), true, 'ふだんは、選択肢を出せる');
}
// 拘束されているあいだは出さない
{
  const t = girl();
  t.c.bound = { binders: [], fake: true };
  assert.equal(t.c.offerChoice(t.e, pair.id, () => {}), false, '拘束のあいだは、選択肢を出さない');
  t.c.bound = null;
}
// 運ばれているあいだは出さない（運び終えたら、また出せる）
{
  const t = girl();
  t.c.heroCarry(5);
  assert.equal(t.c.heroCarried(), true);
  assert.equal(t.c.offerChoice(t.e, pair.id, () => {}), false, '運ばれているあいだは、選択肢を出さない');
  t.c.carryUntil = 0;
  assert.equal(t.c.offerChoice(t.e, pair.id, () => {}), true, '運び終えたら、出せる');
}
// 前置きのあいだに捕まった：画面は出さずに取りやめ。答えは数えない
{
  const t = girl();
  let answered = null;
  t.c.milkPending = { x: 1 };
  assert.equal(t.c.offerChoice(t.e, pair.id, (r) => { answered = r; }), true);
  const active = t.c.choice;
  t.c.bound = { binders: [], fake: true };
  t.c.endChoicePrelude({ active });
  t.c.bound = null;
  assert.equal(t.shown.length, 0, '捕まったら、選択肢の画面は出さない');
  assert.equal(t.c.choice, null, '誘いは取りやめ');
  assert.equal(answered, null, '答えは数えない');
  assert.equal(t.c.milkPending, null, '待っていた誘いも、取りやめ');
  assert.equal(t.e.choiceCooldown, 0, '次の機会には、また誘える');
}
// 前置きが何事もなく終われば、画面が出る
{
  const t = girl();
  assert.equal(t.c.offerChoice(t.e, pair.id, () => {}), true);
  t.c.endChoicePrelude({ active: t.c.choice });
  assert.equal(t.shown.length, 1, '前置きが終われば、選択肢の画面が出る');
}
console.log('test-choice-block ok', pair);
