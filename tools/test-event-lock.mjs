// File: tools/test-event-lock.mjs
// 2026-11-23：イベントの最中は、ほかの子が割りこまない（技・拘束・こすり合わせ・行動の予告・床の予告・冒険者をつかまえる）。
//   ショータイムのフィナーレは、舞台の側から主人公の目の前へ降りてくる（背中側へ回らない）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { eventHostOf, evOutsider, evBesideHero } from '../src/battle/girls/girlEvent.js';
import { reachOk } from '../src/dungeon/levels.js';

const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, startLevel: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const near = (t, dx, dy = 0) => t.exp.freeNear(t.hero.tx + dx, t.hero.ty + dy);

// ---- フィナーレ：舞台の側から、目の前へ ----
{
  const t = setup();
  const p = near(t, 3, 2);
  const e = t.exp.spawnEnemy('sexyBunny', p.x, p.y, 30);
  const before = { tx: e.tx, ty: e.ty };
  const q = evBesideHero(t.c, e);
  assert.ok(q && Math.max(Math.abs(q.x - t.hero.tx), Math.abs(q.y - t.hero.ty)) === 1, '主人公の隣');
  // どの隣のマスより、舞台（いまの場所）に近い
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = t.hero.tx + dx;
    const y = t.hero.ty + dy;
    if ((!dx && !dy) || !t.exp.walk(x, y) || t.exp.unitAt(x, y) || !reachOk(t.exp.map, t.hero.tx, t.hero.ty, x, y)) continue;   // 高さのちがうマスには、降りてこない（段々の丘。2026-12-31）
    assert.ok(Math.max(Math.abs(q.x - before.tx), Math.abs(q.y - before.ty)) <= Math.max(Math.abs(x - before.tx), Math.abs(y - before.ty)), '舞台の側（背中側へ回らない）');
  }
  // フィナーレの回の始まり（evRealtime の onRound）
  e.gev = { phase: 'run', round: 2, rounds: 3, skill: 'bunnyAct2', pulls: 0, wait: 99 };
  const used = [];
  t.c.useSkill = (u, id) => used.push(id);
  GIRL_KITS.sexyBunny.realtime.call(t.c, 1);
  assert.deepEqual(used, ['bunnyAct3'], 'フィナーレ');
  assert.deepEqual({ x: e.tx, y: e.ty }, { x: q.x, y: q.y }, '舞台の側の隣へ降りた');
  assert.deepEqual([t.hero.dir.dx, t.hero.dir.dy].join(), [Math.sign(e.tx - t.hero.tx), Math.sign(e.ty - t.hero.ty)].join(), '向かい合う');
}

// ---- イベントの最中：ほかの子は割りこまない ----
{
  const t = setup();
  const host = t.exp.spawnEnemy('soleImp', near(t, 1).x, near(t, 1).y, 30);
  const other = t.exp.spawnEnemy('hipOnee', near(t, -1).x, near(t, -1).y, 30);
  const p3 = near(t, 0, 1);
  const third = t.exp.spawnEnemy('nekoMaid', p3.x, p3.y, 30);
  assert.equal(eventHostOf(t.c), null, 'ふだんは、イベントなし');
  const used = [];
  const bound = [];
  t.c.useSkill = (u, id) => used.push([u.speciesId, id]);
  t.c.startBound = (u, id) => bound.push([u.speciesId, id]);
  t.c.prepareSkill = (u, id) => used.push([u.speciesId, `prep:${id}`]);
  t.c.bonds.start = () => { throw new Error('こすり合わせ'); };
  host.gev = { phase: 'run', round: 1, rounds: 3, skill: 'soleCourse1', pulls: 0 };
  assert.equal(eventHostOf(t.c), host);
  assert.ok(evOutsider(t.c, other) && !evOutsider(t.c, host), 'イベントの外の子');
  for (let i = 0; i < 30; i++) {
    assert.equal(t.c.enemyDecide(other, { dist: 1, sees: true }), null);
    t.c.enemyDecide(third, { dist: 1, sees: true });
  }
  assert.deepEqual(used, [], `技を使わない（${JSON.stringify(used)}）`);
  assert.deepEqual(bound, [], '拘束しない');
  // 行動の予告もしない
  t.c.planIntents();
  assert.ok(!other.intent && !third.intent, '予告しない');
  // 確率で選び直す追加の予告も同じ。挟み撃ちの相方が隣にいる状態を作る。
  const random = Math.random;
  try {
    Math.random = () => 0;
    host.intent = null;
    t.c.planPlusIntents();
    assert.ok(!other.intent && !third.intent, 'イベントの外から連携に加わらない');
  } finally { Math.random = random; }
  // 床の予告：ほかの子のものは止まって待つ（主役のものは進む）
  t.exp.strikes = [{ owner: other.id, tiles: [{ x: t.hero.tx, y: t.hero.ty }], delay: 1, total: 1, born: -5, group: 1 }];
  t.c.sigTurn();
  assert.equal(t.exp.strikes.length, 1, 'ほかの子の床の予告は、弾けない');
  assert.equal(t.exp.strikes[0].delay, 1, '数えない');
  // 加勢の子は別（押さえ役）
  third.assisting = host.id;
  assert.ok(!evOutsider(t.c, third));
  // 誘いの最中（beg）も、割りこまない
  host.gev = { phase: 'beg' };
  assert.ok(evOutsider(t.c, other));
  // イベントが終われば、ふつうに
  host.gev = { phase: 'done' };
  third.assisting = null;
  assert.equal(eventHostOf(t.c), null);
  let acted = false;
  for (let i = 0; i < 40 && !acted; i++) {
    t.c.actedPhase = null;
    other.actedPhase = null;
    t.c.enemyDecide(other, { dist: 1, sees: true });
    acted = used.length + bound.length > 0;
  }
  assert.ok(acted, 'イベントが終われば、また攻めてくる');
}

// ---- お尻シーフのハメハメの最中も ----
{
  const t = setup();
  const host = t.exp.spawnEnemy('hipThief', near(t, 1).x, near(t, 1).y, 30);
  const other = t.exp.spawnEnemy('nigiIdol', near(t, -1).x, near(t, -1).y, 30);
  host.hthHaming = true;
  assert.ok(evOutsider(t.c, other), 'ハメハメの最中');
  const used = [];
  t.c.useSkill = (u, id) => used.push(id);
  t.c.startBound = (u, id) => used.push(id);
  for (let i = 0; i < 20; i++) t.c.enemyDecide(other, { dist: 1, sees: true });
  assert.deepEqual(used, []);
}

// ---- 冒険者（NPC）を、つかまえない ----
{
  const t = setup();
  const host = t.exp.spawnEnemy('soleImp', near(t, 1).x, near(t, 1).y, 30);
  host.gev = { phase: 'run', round: 1, rounds: 3, skill: 'x', pulls: 0 };
  let caught = 0;
  t.c.adventurerBind = () => { caught += 1; };
  const a = { adv: { binders: [], swarmT: 0 }, tx: t.hero.tx + 5, ty: t.hero.ty };
  const e = t.exp.spawnEnemy('nekoMaid', near(t, 4).x, near(t, 4).y, 30);
  e.npcTarget = a;
  t.c.adventurerSwarm(a, 10);
  assert.equal(caught, 0, 'イベントの最中は、冒険者をつかまえない');
}
console.log('event lock: ok');
