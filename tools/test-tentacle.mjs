// File: tools/test-tentacle.mjs
// 2026-12-17：触手（data/tentacles.js・battle/combatTentacle.js）：10 種・使う子・宝石とウェブに吸いつく・ぐぽっ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TENTACLES, TENTACLE_OF, TIP_SHAPES, tentacleOf } from '../src/data/tentacles.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { ONOMA_TENTACLE } from '../src/data/onomatopoeia.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { tentacleVariant } from '../src/ui/statSqueezeFx.js';

// ---- 型と、使う子 ----
assert.equal(Object.keys(TENTACLES).length, 10, '触手は 10 種');
assert.ok(new Set(Object.values(TENTACLES).map((t) => t.tipShape)).size >= 5, '先端の形が、いくつもある');
for (const t of Object.values(TENTACLES)) assert.ok(TIP_SHAPES.includes(t.tipShape));
assert.equal(Object.keys(TENTACLE_OF).length, 10, '使う子は 10 人');
for (const [id, t] of Object.entries(TENTACLE_OF)) {
  assert.ok(ENEMIES_BY_ID[id], `${id} がいる`);
  assert.ok(TENTACLES[t], `${id} の型`);
}
assert.equal(tentacleOf('gooGirl'), 'goo');
assert.equal(tentacleOf('thiefChan'), null);
assert.ok(ONOMA_TENTACLE.some((w) => w.startsWith('ぐぽ')) && ONOMA_TENTACLE.some((w) => w.startsWith('くぽぽ')), 'ぐぽっ・くぽぽっ');
assert.ok(SE_TABLE.tentacleGupo && SE_TABLE.tentacleOut, '触手の音');
{ const a = tentacleVariant(() => 0); const b = tentacleVariant(() => 0.99); assert.ok(b.thick > a.thick && b.tipK > a.tipK, '1 本ごとの個体差'); }

function setup(id = 'gooGirl') {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  c.hs.level = 200;
  c.hs.exp = 0;
  const ev = [];
  c.on('tentacle', (e) => ev.push(e));
  const hero = exp.hero;
  let e = null;
  for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
    if (!e && exp.map.isWalkable(hero.tx + dx, hero.ty + dy)) e = exp.spawnEnemy(id, hero.tx + dx, hero.ty + dy, 10);
  }
  assert.ok(e, '触手の子が出た');
  return { exp, c, hero, e, ev };
}

// 宝石：構え → 吸いつく（レベルが吸われる）→ ひと吸いごと → 吸いきる
{
  const { c, e, ev } = setup();
  c.tentacleWindup(e, 'level');
  assert.equal(c.tentacleView().phase, 'windup', '構え（魔法陣が開く）');
  assert.equal(ev.at(-1).phase, 'windup');
  const lv0 = c.hs.level;
  assert.ok(c.tentacleAct(e), '次の番に吸いつく');
  assert.equal(c.tentacleView().phase, 'latch');
  assert.ok(c.hs.level < lv0, 'レベルが吸われた');
  assert.ok(ev.some((x) => x.phase === 'pulse'), 'ぐぽっ（ひと吸い）');
  for (let i = 0; i < 5 && c.tentacleState; i++) { c.exp.hero.tx += 0; c.tentacleAct(e); }
  assert.equal(c.tentacleState, null, '吸いきって、離れた');
  assert.equal(ev.at(-1).phase, 'end');
}
// 離れていれば、届かない
{
  const { c, e, hero } = setup();
  c.tentacleWindup(e, 'level');
  e.tx = hero.tx + 6; e.ty = hero.ty;
  const lv0 = c.hs.level;
  c.tentacleAct(e);
  assert.equal(c.tentacleState, null, '届かなかった');
  assert.equal(c.hs.level, lv0, '吸われない');
}
// ウェブ：次の絶頂で溶けこむノードが増える。拠点で消える
{
  const { c, e } = setup('tailMaw');
  const n0 = c.tentacleWeb();
  c.tentacleWindup(e, 'web');
  c.tentacleAct(e);
  assert.ok(c.tentacleWeb() > n0, 'ウェブに吸いつかれた分');
  c.tentacleWebSpent();
  assert.equal(c.tentacleWeb(), 0, '果てたら使いきる');
}
console.log('tentacle: ok');
