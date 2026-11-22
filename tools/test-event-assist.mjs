// File: tools/test-event-assist.mjs
// 2026-11-22：イベントの加勢（girls/girlEvent.js の EVENT_FRIENDS）。乗っ取りはしない：加勢した子は押さえ役で、技は使わない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { EVENT_FRIENDS, evAssist, evBoost, evDensity, evAssistHolding } from '../src/battle/girls/girlEvent.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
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
  const logs = [];
  exp.combat.on('log', (k, p) => logs.push({ k, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}

// 組：イベントを持つ子と、その仲のいい子（流れの型の加勢と同じ組）
assert.deepEqual(Object.fromEntries(Object.entries(EVENT_FRIENDS).map(([k, v]) => [k, Object.keys(v)])),
  { soleImp: ['nigiIdol'], sexyBunny: ['thighBunny'], traineeSuccubus: ['bustOnee'], hipThief: ['hipOnee'] });

// ---- 2 回目の始まりに、仲のいい子が駆け寄って加勢 ----
for (const [host, friends] of Object.entries(EVENT_FRIENDS)) {
  if (host === 'hipThief') continue;
  const t = setup();
  const e = t.exp.spawnEnemy(host, t.hero.tx + 1, t.hero.ty, 30);
  const fid = Object.keys(friends)[0];
  const f = t.exp.spawnEnemy(fid, t.hero.tx + 5, t.hero.ty, 30);
  const E = B.girls[host].event;
  e.gev = { phase: 'run', round: 2, rounds: 3, skill: 'x', pulls: 0 };
  e.evAssist = null;
  const base = evBoost(t.c, host, E, { peek: true });
  const said = [];
  const sp = t.c.speak.bind(t.c);
  t.c.speak = (u, line) => { said.push({ u, line }); return sp(u, line); };
  assert.ok(withRandom(0, () => evAssist(t.c, e)), `${host}：${fid} が加勢`);
  assert.ok(cheb(f, t.hero) <= 1, '駆け寄ってきた');
  assert.ok(said.some((x) => x.u === f && x.line === friends[fid].join), '主役を立てる台詞');
  assert.ok(t.logs.some((l) => l.p?.text?.includes('加勢')));
  const boosted = evBoost(t.c, host, E, { peek: true });
  assert.ok(Math.abs(boosted.esc / base.esc - B.eventAssist.mul) < 1e-9, `吸う量のエスカレート ×${B.eventAssist.mul}`);
  if (E.density) {
    const d = evDensity(e, 'x', E);
    e.evAssist = { ...e.evAssist, dens: 1 };
    const d0 = evDensity(e, 'x', E);
    assert.ok(Math.abs(d.flat / d0.flat - B.eventAssist.densMul) < 1e-9, '濃くなる量も');
    e.evAssist = { ...e.evAssist, dens: B.eventAssist.densMul };
  }
  // 押さえ役：技は使わない（乗っ取らない）
  const used = [];
  t.c.useSkill = (u, id) => used.push(id);
  t.c.startBound = (u, id) => used.push(id);
  assert.equal(t.c.enemyDecide(f, { dist: 1, sees: true }), null);
  assert.deepEqual(used, [], '加勢した子は、何もしない');
  // イベントが終わったら、ふつうに戻る
  e.gev = { phase: 'done' };
  assert.equal(evAssistHolding(t.c, f), false);
  assert.equal(f.assisting, null);
  // 一度振ったら、同じイベントでは振り直さない
  assert.ok(evAssist(t.c, e));
}

// ---- 確率が外れたら・遠ければ、来ない ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('soleImp', t.hero.tx + 1, t.hero.ty, 30);
  const f = t.exp.spawnEnemy('nigiIdol', t.hero.tx + 3, t.hero.ty, 30);
  e.gev = { phase: 'run', round: 2, rounds: 3, skill: 'x', pulls: 0 };
  e.evAssist = null;
  assert.equal(withRandom(0.99, () => evAssist(t.c, e)), false, 'ふだんは、その子ひとり');
  assert.equal(withRandom(0, () => evAssist(t.c, e)), false, '同じイベントでは、振り直さない');
  assert.equal(f.assisting, undefined);
  const t2 = setup();
  const e2 = t2.exp.spawnEnemy('soleImp', t2.hero.tx + 1, t2.hero.ty, 30);
  const far = t2.exp.freeNear(t2.hero.tx + B.eventAssist.dist + 3, t2.hero.ty) ?? { x: t2.hero.tx + 12, y: t2.hero.ty };
  const f2 = t2.exp.spawnEnemy('nigiIdol', far.x, far.y, 30);
  e2.gev = { phase: 'run', round: 2, rounds: 3, skill: 'x', pulls: 0 };
  e2.evAssist = null;
  if (cheb(f2, t2.hero) > B.eventAssist.dist) assert.equal(withRandom(0, () => evAssist(t2.c, e2)), false, '遠くの子は、来ない');
}

// ---- お尻シーフのハメハメ：2 回目に、お尻お姉さんが加勢 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('hipThief', t.hero.tx + 1, t.hero.ty, 30);
  const f = t.exp.spawnEnemy('hipOnee', t.hero.tx - 4, t.hero.ty, 30);
  const gate = GIRL_KITS.hipThief.skillGate;
  e.hthSwapped = true;
  gate.call(t.c, e, 'hthHame', {});
  assert.equal(e.hthRound, 1);
  const b1 = GIRL_KITS.hipThief.expBoost.call(t.c, { peek: true });
  withRandom(0, () => gate.call(t.c, e, 'hthHame', {}));
  assert.ok(e.evAssist?.friend === f.id && f.assisting === e.id, 'お尻お姉さんが加勢');
  assert.ok(evAssistHolding(t.c, f), 'ハメハメのあいだは、押さえ役');
  const b2 = GIRL_KITS.hipThief.expBoost.call(t.c, { peek: true });
  assert.ok(b2.esc > b1.esc * B.eventAssist.mul, '加勢のぶん、さらに吸われる');
  e.hthHaming = false;
  assert.equal(evAssistHolding(t.c, f), false, '終われば、ふつうに');
}
console.log('event assist: ok');
