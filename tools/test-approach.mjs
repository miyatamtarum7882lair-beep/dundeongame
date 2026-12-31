// File: tools/test-approach.mjs
// 2026-12-29：敵が動いてから攻める時のつなぎ（battle/combatApproach.js・data/approach.js・docs/enemy-approach.md）
//   ・体の動きは、とぎれない（前のマスから、いまのマスまで）　・当たり・光・音は、着いてから　・画面の無い所では、何も変えない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { RUSH, LUNGE, BLINK, rushAt, rushSec, rushPose, lungeAt } from '../src/data/approach.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { TILE } from '../src/dungeon/tiles.js';

// 時計は、テストの中で進める（本物の時計だと、PC が忙しいときに、体の動きが先に終わって落ちる。2026-12-29）
let clock = 1000;
performance.now = () => clock * 1000;

// ---- 式：始まりは 0・終わりは n・とぎれない・大きく戻らない ----
for (const how of Object.keys(RUSH)) {
  for (const n of [1, 2, 5]) {
    let last = rushAt(how, 0, n);
    assert.ok(Math.abs(last) < 1e-9, `${how}：始まりは、元のマス`);
    for (let i = 1; i <= 200; i++) {
      const v = rushAt(how, i / 200, n);
      assert.ok(v - last < 0.09 * n + 0.03 && v - last > -0.02, `${how}：とぎれない（${last}→${v}）`);
      assert.ok(v >= -0.13 && v <= n + 1e-9, `${how}：行きすぎない`);
      last = v;
    }
    assert.ok(Math.abs(last - n) < 1e-9, `${how}：終わりは、着いたマス`);
    assert.ok(rushSec(how, n) <= RUSH[how].max);
  }
  for (const sx of [-1, 0, 1]) { const a = rushPose(how, 0, sx), z = rushPose(how, 1, sx); for (const p of [a, z]) assert.ok(Math.abs(p.rot) < 1e-9 && Math.abs(p.x - 1) < 1e-9 && Math.abs(p.y - 1) < 1e-9, `${how}：始まりと終わりは、まっすぐ立つ`); }
}
for (const kind of Object.keys(LUNGE)) {
  const hits = kind === 'special' ? [0.6, 1.0, 1.4] : [0.125], end = hits.at(-1) + 0.12 + LUNGE[kind].back;
  assert.equal(lungeAt(kind, 0, hits) + 0, 0, `${kind}：踏みこみは 0 から`);
  let last = 0;
  for (let t = 0; t < end; t += 1 / 240) { const v = lungeAt(kind, t, hits); assert.ok(Math.abs(v - last) < 0.07, `${kind}：とぎれない（${t.toFixed(3)} 秒 ${last}→${v}）`); assert.ok(v < 0.5); last = v; }
  assert.ok(Math.abs(last) < 0.03, `${kind}：元の所へ戻る`);
  assert.equal(lungeAt(kind, end + 0.01, hits), null, `${kind}：終わりの印`);
  assert.ok(lungeAt(kind, hits[0], hits) > LUNGE[kind].reach * 0.9, `${kind}：当たる瞬間に、前へ出ている`);
}
// ふつうの攻撃は、攻撃の絵の 2 コマ目（1 秒 8 コマ）に当たる
assert.ok(B.stage.defaults.attack.hitAt >= 0.12, '構えの絵のうちに当たらない');

/** 開けた所に主人公と、(dx, dy) に 1 人。live：画面のある遊び */
function setup(dx, dy, { live = true, id = 'jitoMaid' } = {}) {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { hp: 9999, maxHp: 9999, mp: 9999, maxMp: 9999 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  const m = exp.map, spot = { x: Math.floor(m.w / 2), y: Math.floor(m.h / 2) };
  for (let j = -4; j <= 4; j++) for (let i = -7; i <= 7; i++) { const n = (spot.y + j) * m.w + spot.x + i; m.tiles[n] = TILE.FLOOR; m.deco[n] = 0; if (m.height) m.height[n] = 0; }   // 開けた床を作る
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  Object.assign(m, { columns: null, posts: null, columnLinks: null, stairMeta: null, arches: null, bridges: null, skyBridges: null });   // もとの階の柱・段・橋が残っていると、まっすぐ寄れない（2026-12-29）
  exp.traps = [];
  exp.hero.moveTo(spot.x, spot.y);
  exp.hero.beginTurn();
  m.isVisible = () => true;
  const e = exp.spawnEnemy(ENEMIES_BY_ID[id] ? id : 'thiefChan', spot.x + dx, spot.y + dy, 30);
  e.appearFx = null;
  e.hp = e.maxHp = 1e9;
  exp.refresh();
  const c = exp.combat, out = [], timers = [];
  let now = 0;
  c.on('later', ({ sec, fn }) => { if (sec > 0) timers.push({ at: now + sec, fn }); else fn(); });
  for (const k2 of ['fx', 'se', 'anim', 'skillFlash']) c.on(k2, (o) => out.push({ k: k2, o, at: now }));
  if (live) c.viewPoint = (x, y, h = 0, up = 0) => ({ x, y: y - h - up });
  const hitAt = [];
  const hit0 = c.director.onHit;
  c.director.onHit = (p, i) => { hitAt.push(now); hit0(p, i); };
  const run = (sec) => { for (let t = 0; t < sec; t += 0.02) { now += 0.02; clock += 0.02; for (const q of timers.filter((z) => z.at <= now)) { timers.splice(timers.indexOf(q), 1); q.fn(); } c.director.update(0.02); } };
  /** その子の番に、act をさせる */
  const turn = (act) => { exp.actEnemy = (u) => { if (u === e) act(); }; exp.beginTurn(); exp.enemiesAct(false, () => {}); delete exp.actEnemy; };
  return { exp, c, e, hero: exp.hero, out, hitAt, run, turn };
}
const ATK = { choiceResolved: true };

// ---- 動かずに攻める：遅れは無い ----
{
  const t = setup(1, 0);
  t.turn(() => t.c.useSkill(t.e, 'normalAttack', ATK));
  assert.ok(t.out.some((q) => q.k === 'anim' && q.o.tag === 'attack_side' && q.at === 0), 'すぐ、攻撃の姿');
  assert.ok(t.e.lunge, '踏みこむ');
  t.run(1);
  assert.ok(Math.abs(t.hitAt[0] - 0.125) < 0.03, `すぐ当たる（${t.hitAt[0]}）`);
}
// ---- 斜めの隣から回りこんで攻める：着いてから ----
{
  const t = setup(1, 1);
  const x0 = t.e.tx, y0 = t.e.ty;
  t.turn(() => t.exp.slideToBind(t.e, () => t.c.useSkill(t.e, 'normalAttack', ATK)));
  assert.ok(t.e.glide?.rush, '体が、走る');
  assert.deepEqual(t.e.glide.path[0], { x: x0, y: y0 }, '元のマスから');
  const sec = t.e.glide.dur;
  const r = t.e.renderTile(1);
  assert.ok(Math.hypot(r.x - x0, r.y - y0) < 0.3, '見た目は、まだ元のマスのそば');
  assert.ok(!t.out.some((q) => q.k === 'anim'), '攻撃の姿は、まだ');
  t.run(1.5);
  const an = t.out.find((q) => q.k === 'anim' && q.o.unit === t.e);
  assert.ok(an.at >= sec - 0.03, `攻撃の姿は、着いてから（${an.at} ≥ ${sec}）`);
  assert.ok(t.hitAt[0] >= sec + 0.1, `当たりも、着いてから（${t.hitAt[0]}）`);
  assert.equal(t.c.leadSec, 0, '遅れは、残らない');
}
// ---- 連携で 1 歩寄ってから攻める子・技の中で詰める子（にじり寄り・突進・すり抜け） ----
for (const [name, dx, dy, act] of [
  ['1 歩寄って', 2, 0, (t) => { t.exp.stepToward(t.e); t.c.useSkill(t.e, 'normalAttack', ATK); }],
  ['引き寄せの技', 4, 0, (t) => t.c.useSkill(t.e, 'maidTrip', ATK)],
  ['突進', 4, 0, (t) => { t.c.pullToward(t.e, true); t.c.useSkill(t.e, 'normalAttack', ATK); }],
  ['すり抜け', 1, 0, (t) => { t.hero.setDir(1, 0); t.c.blinkBehind(t.e); t.c.useSkill(t.e, 'normalAttack', ATK); }]
]) {
  const t = setup(dx, dy);
  t.c.evadeChance = () => 0;
  const x0 = t.e.tx, y0 = t.e.ty;
  t.turn(() => act(t));
  const move = t.e.warpFx ?? t.e.glide;
  assert.ok(move, `${name}：動いて見える`);
  const r = t.e.renderTile(1);
  assert.ok(Math.hypot(r.x - x0, r.y - y0) < 0.35, `${name}：見た目は、元のマスから（${r.x - x0}・${r.y - y0}）`);
  const arrive = move.dur * (t.e.warpFx ? BLINK.land : 1);
  assert.equal(t.e.dir.dx, Math.sign(t.hero.tx - t.e.tx), `${name}：相手のほうを向く`);
  t.run(3);
  assert.ok(t.hitAt[0] >= arrive - 0.03, `${name}：当たりは、着いてから（${t.hitAt[0]} ≥ ${arrive}）`);
}
// ---- 動いてから抱きつく：抱きつく姿・うなだれる姿は、着いてから ----
{
  const t = setup(1, 1);
  const bind = ENEMIES_BY_ID[t.e.speciesId].bindSkills[0];
  t.turn(() => t.exp.slideToBind(t.e, () => t.c.startBound(t.e, bind, true, { answer: 'x', drainMul: 1 })));
  assert.ok(t.c.bound, 'しくみは、すぐ');
  assert.equal(t.c.holdTag(t.hero), null, '主人公は、まだ捕まった姿にならない');
  assert.equal(t.c.holdTag(t.e), null);
  t.c.bound.arriveAt = 0; t.e.glide = null;
  assert.equal(t.c.holdTag(t.hero), 'bound');
  assert.match(t.c.holdTag(t.e), /^bind_/);
}
// ---- 主人公が引っぱられる：体がすべって、つづく攻めは、着いてから ----
{
  const t = setup(3, 0);
  t.turn(() => { t.c.pullHeroToward(t.e, 2); t.c.useSkill(t.e, 'normalAttack', ATK); });
  assert.ok(t.hero.glide?.slide, 'すべっていく');
  const sec = t.hero.glide.dur;
  t.run(1.5);
  assert.ok(t.hitAt[0] >= sec, `当たりは、着いてから（${t.hitAt[0]} ≥ ${sec}）`);
}
// ---- 攻めずに 2 マス動く：走る（角を突っ切らない道すじ）・1 マスなら、ふつうの歩き ----
{
  const t = setup(4, 0);
  t.turn(() => { t.exp.stepToward(t.e); t.exp.stepToward(t.e); });
  assert.equal(t.e.glide?.rush, 'run');
  assert.equal(t.e.glide.path.length, 3);
  const q = setup(4, 0);
  q.turn(() => q.exp.stepToward(q.e));
  assert.equal(q.e.glide, null, '1 マスは、番の歩きのまま');
  assert.notEqual(q.e.fromX, q.e.tx);
}
// ---- 画面の無い所（シミュレーター）：動きも遅れも付けない ----
{
  const t = setup(1, 1, { live: false });
  t.turn(() => t.exp.slideToBind(t.e, () => t.c.useSkill(t.e, 'normalAttack', ATK)));
  assert.equal(t.e.glide, null);
  assert.ok(!t.e.lunge);
  t.run(1);
  assert.ok(Math.abs(t.hitAt[0] - 0.125) < 0.03, `遅れない（${t.hitAt[0]}）`);
}
console.log('test-approach：動き → 着く → 攻める（回りこみ・1 歩・にじり寄り・突進・すり抜け・抱きつき・引き寄せ・走り）');
