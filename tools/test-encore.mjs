// File: tools/test-encore.mjs
// 絶頂のあとの「おかわりの誘い」（2026-12-27 の作り直し）：段・ふりきる回数・カーソル・止めた時間・答えの札・身の寄せ方
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import * as LINES from '../src/data/dialogue/encoreLines.js';

const E = B.encore;
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

/** おかわりの誘いが出たところ */
function setup({ scale = 1, count = 0 } = {}) {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 5, ty: 5 });
  const girls = [['kissDevil', 6, 5], ['thiefChan', 4, 5]].map(([sp, tx, ty], i) => new Unit({ id: 2 + i, kind: 'enemy', speciesId: sp, name: sp, tx, ty, level: 1, maxHp: 600 }));
  const units = [hero, ...girls];
  const walk = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30;
  const exp = {
    hero, units, walk, turnCount: 0, map: { isWalkable: walk, isVisible: () => true }, held: 0,
    unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null, refresh: () => {}, removeUnit: (u) => units.splice(units.indexOf(u), 1), stepToward: () => false,
    enemyDist: (e) => Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty)),
    holdBusy(sec) { this.held = sec; }
  };
  const save = createDefaultSave();
  save.settings.decisionTimerScale = scale;
  save.persistent.stats.encoreCount = count;
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 200, maxMp: 200 });
  const c = new Combat(B, save, exp);
  const said = [];
  const queue = [];
  c.speak = (u, line) => said.push(line);
  c.later = (sec, fn) => queue.push(fn);
  const ended = [];
  c.on('encoreEnd', (e) => ended.push(e));
  c.startEncore(girls, { taken: new Map([[girls[0], 1234]]), binders: [] });
  for (const fn of queue.splice(0)) fn();
  assert.ok(c.encore, '誘いが出る');
  assert.equal(c.encore.unit, girls[0], 'いちばん吸った子');
  return { c, hero, girls, said, queue, ended, save, exp };
}
const run = (c, sec) => { for (let t = 0; t < sec && c.encore; t += 0.05) c.encoreUpdate(0.05); };

// 段は 3 つ。離れるのに要る回数は、段が進むほど増える
{
  const { c } = setup();
  assert.equal(c.encoreNeed(), 1, 'はじめは、1 回で離れられる');
  run(c, E.timeoutSec * E.beatAt[0] + 0.1);
  assert.equal(c.encore.beat, 1);
  assert.equal(c.encoreNeed(), 2);
  run(c, E.timeoutSec * (E.beatAt[1] - E.beatAt[0]) + 0.1);
  assert.equal(c.encore.beat, 2);
  assert.equal(c.encoreNeed(), 3);
}
// すぐ断れば、1 回。何も減らない
{
  const { c, ended, girls } = setup();
  const mp = c.hs.mp;
  c.pressEncore('refuse');
  assert.equal(c.encore, null);
  assert.equal(ended[0].answer, 'refuse');
  assert.ok(ended[0].line, 'さいごのひとこと');
  assert.equal(c.hs.mp, mp, '我慢は、そのまま');
  assert.ok(!girls[0].lean, '身を寄せるのをやめる');
}
// とどめの段では、3 回ふりきる。途中は、つかまれて、少し時間を取りもどす
{
  const { c, ended, said } = setup();
  run(c, E.timeoutSec * E.beatAt[1] + 0.2);
  const age = c.encore.age;
  assert.equal(c.pressEncore('refuse'), false);
  assert.ok(c.encore && c.encore.age < age, '時間を取りもどす');
  assert.ok(LINES.ENCORE_CLING.includes(said.at(-1)), '袖をつかまれる');
  c.pressEncore('refuse');
  assert.ok(c.encore, 'まだ、離れられない');
  c.pressEncore('refuse');
  assert.equal(c.encore, null);
  assert.equal(ended[0].answer, 'refuse');
}
// 応じるのは、いつでも 1 回。我慢を差し出して、少しのあいだ動けない
{
  const { c, ended, exp, save } = setup();
  run(c, E.timeoutSec * E.beatAt[1] + 0.2);
  const mp = c.hs.mp;
  const stakes = c.encoreStakes();
  c.pressEncore('accept');
  assert.equal(ended[0].answer, 'accept');
  assert.equal(c.hs.mp, Math.round(mp * E.mpKeep));
  assert.ok(stakes.accept[0].includes(`→ ${c.hs.mp}`), '札に書いた数と、同じ');
  assert.equal(exp.held, E.joinSec);
  assert.equal(save.persistent.stats.encoreCount, 1);
}
// 答えないと、流される
{
  const { c, ended } = setup();
  run(c, E.timeoutSec + 1);
  assert.equal(ended[0]?.answer, 'timeout');
}
// 制限時間を止めていると、段は進むが、いつまでも待つ。迷っていても、我慢は減らない
{
  const { c, ended } = setup({ scale: 0 });
  const mp = c.hs.mp;
  run(c, 60);
  assert.equal(c.encore?.beat, 2, '段は、進む');
  assert.equal(ended.length, 0, '答えるまで、待つ');
  assert.equal(c.hs.mp, mp, '我慢は、減らない');
}
// カーソル：応じるほうは速く、離れるほうはゆっくり。行ったり来たりすると、気づかれる
{
  const at = (which) => { const { c } = setup(); c.encoreHover(which); run(c, 2); return c.encore.age; };
  assert.ok(at('accept') > at(null) && at(null) > at('refuse'));
  const { c, said } = setup();
  run(c, 1);
  for (const w of ['accept', 'refuse', 'accept', 'refuse', 'accept']) c.encoreHover(w);
  assert.ok(said.some((l) => LINES.ENCORE_WAVER.includes(l)), '迷っているのを、言い当てられる');
}
// 身を寄せるのは、見た目だけ（マスは動かない）。ふりきろうとすると、少し離れる
{
  const { c, girls } = setup();
  run(c, E.timeoutSec * E.beatAt[1] + 1);
  const [u] = girls;
  assert.deepEqual([u.tx, u.ty], [6, 5]);
  assert.ok(u.lean.x < -0.15 && u.lean.x > -0.4, `寄る：${u.lean.x}`);
  assert.ok(u.renderTile(1).x < 6);
}
// 前に応じたことがあると、その回数を言われる
{
  const { c } = withRandom(0, () => setup({ count: 4 }));
  assert.ok(LINES.ENCORE_INVITE_AGAIN.map((l) => l.replaceAll('{n}', '4')).includes(c.encore.line));
}
// 台詞に、置きかえ忘れがない
for (const [k, v] of Object.entries(LINES)) for (const l of v.flat()) assert.ok(!/\{(?!n\}|exp\})/.test(l), `${k}：${l}`);

console.log('test-encore ok');
