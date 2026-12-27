// File: tools/test-kick.mjs
// 2026-12-15：金的（battle/combatKick.js・data/kickLines.js・ui/kickFx.js）
//   となりの足技の子だけが構える・構えは予告（印）→ 次の番に蹴る・離れていれば空振り・経験値とノードが床にこぼれる・
//   とどまったら堕ち度・同時に構えるのはひとり・cooldown・古い構えはやめる・階をまたがない・見た目は揺れて戻る
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { KICKERS, KICK_WINDUP_LINES, KICK_HIT_LINES, KICK_WHIFF_LINES, KICK_TYPES, KICK_STYLES } from '../src/data/kickLines.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { autoBuyHeroWeb } from '../src/battle/heroWeb.js';
import { KickFx } from '../src/ui/kickFx.js';
import { ownedHeroNodes } from '../src/battle/spill/common.js';

const K = B.kick;
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  save.currentRun.floor = 2;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  save.persistent.rp = 4000;
  autoBuyHeroWeb(save.persistent);
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(2);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const girl = (t, id, dx = 1, dy = 0) => { const u = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); u.noticed = true; return u; };
const listen = (c, name) => { const a = []; c.on(name, (ev) => a.push(ev)); return a; };
const nextTurn = (t) => { t.exp.turnCount = (t.exp.turnCount ?? 0) + 1; };

// データ：する子は、みんな実在して、言葉の型がある
for (const [id, kind] of Object.entries(KICKERS)) {
  assert.ok(ENEMIES_BY_ID[id], `金的の子 ${id} がいる`);
  assert.ok(KICK_WINDUP_LINES[kind]?.length && KICK_HIT_LINES[kind]?.length, `${id} の言葉の型 ${kind}`);
}
assert.ok(KICK_WHIFF_LINES.length);

// 構え：となりの足技の子だけ。印が出る。構えるのはひとりずつ
{
  const t = setup();
  const far = girl(t, 'hoseOnee', 3, 0);
  assert.equal(withRandom(0, () => t.c.kickAct(far)), false, '離れていると、構えない');
  const other = girl(t, 'sweetOnee', 0, 1);
  assert.equal(withRandom(0, () => t.c.kickAct(other)), false, '足技の子でなければ、構えない');
  const e = girl(t, 'hoseOnee', 1, 0);
  assert.equal(withRandom(0.99, () => t.c.kickAct(e)), false, '確率に外れると、ふつうに動く');
  assert.equal(withRandom(0, () => t.c.kickAct(e, true)), false, '拘束の番には、しない');
  const ups = listen(t.c, 'kickWindup');
  assert.equal(withRandom(0, () => t.c.kickAct(e)), true, 'となりの子が、構える');
  assert.equal(ups.length, 1);
  assert.equal(e.kickReady, t.exp.turnCount ?? 0);
  assert.ok(t.c.activeWarnTiles().some((w) => String(w.owner).startsWith('kick') && w.x === t.hero.tx && w.y === t.hero.ty), '主人公の足もとに印');
  const b = girl(t, 'jitoMaid', -1, 0);
  assert.equal(withRandom(0, () => t.c.kickAct(b)), false, '構えるのは、ひとりずつ');
}

// 蹴る：経験値とノードが床にこぼれる・とどまったら堕ち度・印は消える・すぐには構えない
{
  const t = setup();
  const e = girl(t, 'queenSucc', 1, 0);
  const nodes0 = ownedHeroNodes(t.save.persistent).length;
  assert.ok(nodes0 > 0, 'ノードを持っている');
  const lv0 = t.run.hero.level;
  let sting = 0;
  t.c.fallSting = (k) => { sting = k; };
  const kicks = listen(t.c, 'kick');
  const losses = listen(t.c, 'heroWebLoss');
  withRandom(0, () => t.c.kickAct(e));
  nextTurn(t);
  assert.equal(withRandom(0.5, () => t.c.kickAct(e)), true, '次の番に蹴る');
  assert.equal(kicks.length, 1, '蹴った（見た目へ）');
  assert.equal(e.kickReady, null);
  const drops = t.exp.spills.filter((s) => s.kind === 'exp');
  assert.ok(drops.length > 0, '経験値が床にこぼれる');
  assert.ok(t.run.hero.level < lv0 || drops.reduce((a, s) => a + (s.exp ?? 0), 0) > 0, 'こぼれた分、主人公から抜ける');
  assert.ok(ownedHeroNodes(t.save.persistent).length <= nodes0 - ((K.types[e.kickType ?? 'up'].nodes ?? 0) + (K.types[e.kickType ?? 'up'].lastNodes ?? 0)), 'ウェブのノードがこぼれる（その先のノードも、いっしょに外れることがある）');
  assert.ok(t.exp.spills.some((s) => s.kind === 'node'), 'ノードも床に');
  assert.ok(losses.some((l) => l.mode === 'spill'), '勇者のウェブの窓から、こぼれ落ちる');
  assert.equal(sting, K.stayFall, '印を見て、とどまった：堕ち度');
  assert.ok(!t.c.activeWarnTiles().some((w) => String(w.owner).startsWith('kick')), '印は消える');
  nextTurn(t);
  assert.equal(withRandom(0, () => t.c.kickAct(e)), false, '同じ子は、しばらく構えない（cooldown）');
}

// 空振り：となりから離れれば、よけられる（何もこぼれない・堕ち度もない）
{
  const t = setup();
  const e = girl(t, 'soleImp', 1, 0);
  let sting = 0;
  t.c.fallSting = (k) => { sting = k; };
  const whiffs = listen(t.c, 'kickWhiff');
  withRandom(0, () => t.c.kickAct(e));
  t.hero.moveTo(t.hero.tx - 3, t.hero.ty);
  nextTurn(t);
  assert.equal(withRandom(0.5, () => t.c.kickAct(e)), true, '構えたあとの番は、その子の行動');
  assert.equal(whiffs.length, 1, '空振り');
  assert.equal((t.exp.spills ?? []).length, 0, '何もこぼれない');
  assert.equal(sting, 0);
}

// となりのまま、別のマスへ動いた：蹴られるが、堕ち度はつかない
{
  const t = setup();
  const e = girl(t, 'skirtMaid', 1, 0);
  let sting = 0;
  t.c.fallSting = (k) => { sting = k; };
  withRandom(0, () => t.c.kickAct(e));
  t.hero.moveTo(t.hero.tx, t.hero.ty + 1);
  nextTurn(t);
  withRandom(0.5, () => t.c.kickAct(e));
  assert.ok(t.exp.spills.length > 0, 'となりなら、蹴られる');
  assert.equal(sting, 0, '動いたなら、自分から蹴られにいったことにはしない');
}

// 古い構えはやめる・階をまたがない
{
  const t = setup();
  const e = girl(t, 'thighBunny', 1, 0);
  const cancels = listen(t.c, 'kickCancel');
  withRandom(0, () => t.c.kickAct(e));
  t.exp.turnCount = (t.exp.turnCount ?? 0) + K.staleTurns + 1;
  withRandom(0.99, () => t.c.kickAct(e));
  assert.equal(e.kickReady, null, '古い構えは、やめる');
  assert.equal((t.exp.spills ?? []).length, 0);
  t.exp.turnCount += 100;
  withRandom(0, () => t.c.kickAct(e));
  assert.ok(e.kickReady != null);
  t.c.kickFloorStart();
  assert.equal(e.kickReady, null, '階をまたがない');
  assert.equal(cancels.length, 2);
}

// 金的の種類（2026-12-16）：蹴り上げ・膝ぐりぐり・つま先ちょんちょん（3 回）・かかとでぎゅむっ。どれも経験値がこぼれ、濃さも上がる
{
  for (const style of Object.values(KICKERS)) assert.ok(KICK_STYLES[style]?.length, `型 ${style} の金的がある`);
  for (const type of Object.keys(K.types)) {
    assert.ok(KICK_TYPES[type]?.name, `${type} の名前`);
    const t = setup();
    const e = girl(t, 'queenSucc', 1, 0);
    const lands = listen(t.c, 'kickLanded');
    const d0 = t.c.expDensity?.() ?? t.run.expDensity ?? 0;
    withRandom(0.5, () => t.c.kickHit(e, false, type));
    assert.equal(lands.length, 1, `${type}：当たった`);
    assert.ok(t.exp.spills.some((sp) => sp.kind === 'exp'), `${type}：経験値がこぼれる`);
    if (K.types[type].hits > 1) assert.ok(t.exp.spills.filter((sp) => sp.kind === 'exp').length >= 2, `${type}：何度もこぼれる`);
  }
  const fx = new KickFx();
  const geo = { lx: 66, wx: 182, y: 635, r: 42, wr: 48, tx: 124, oy: 704, labelY: 380 };
  const g = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
  for (const type of Object.keys(K.types)) {
    fx.kick('#ff6fb5', type);
    let moved = 0;
    for (let i = 0; i < 120; i++) { fx.update(1 / 60, geo); fx.draw(g); moved = Math.max(moved, Math.abs(fx.offset('level').dy), Math.abs(fx.offset('web').dy)); }
    assert.ok(moved > 3, `${type}：宝石とウェブが動く（${moved.toFixed(1)}）`);
    for (let i = 0; i < 400; i++) fx.update(1 / 60, geo);
  }
}

// 見た目：構え → 蹴り上げで跳ね上がる → 揺れて、もとへ戻る
{
  const fx = new KickFx();
  const geo = { lx: 66, wx: 182, y: 635, r: 42, wr: 48, tx: 124, oy: 704, labelY: 380 };
  const g = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
  fx.windup('#ff6fb5');
  for (let i = 0; i < 20; i++) { fx.update(1 / 30, geo); fx.draw(g); }
  assert.ok(fx.active(), '構えが見える');
  assert.deepEqual(fx.offset('level'), { dx: 0, dy: 0, sx: 1, sy: 1 }, '構えでは、まだ揺れない');
  fx.kick('#ff6fb5');
  let minY = 0;
  let squash = 1;
  for (let i = 0; i < 30; i++) {
    fx.update(1 / 60, geo);
    fx.draw(g);
    minY = Math.min(minY, fx.offset('level').dy, fx.offset('web').dy);
    squash = Math.min(squash, fx.offset('web').sy);
  }
  assert.ok(minY < -15, `跳ね上がる（${minY.toFixed(1)}）`);
  assert.ok(minY > -90, '跳ね上がりすぎない');
  assert.ok(squash < 0.95, 'つぶれる');
  for (let i = 0; i < 300; i++) { fx.update(1 / 60, geo); fx.draw(g); }
  const o = fx.offset('level');
  assert.ok(Math.abs(o.dx) < 0.5 && Math.abs(o.dy) < 0.5, '揺れは、収まる');
  assert.equal(fx.active(), false, '終われば消える');
}
// 2026-12-18（2）：当たったあと、じんじん。歩くたびに濃くなって、ache.steps 歩で消える（膝は長い）。拠点・次の階へは持ちこまない
{
  const A = K.ache;
  assert.ok(A?.steps > 0 && A.density > 0, 'じんじんの数値');
  const t = setup();
  const e = girl(t, 'queenSucc', 1, 0);
  const aches = listen(t.c, 'kickAche');
  withRandom(0.5, () => t.c.kickHit(e, false, 'up'));
  assert.equal(t.run.kickAche?.steps, A.steps, '当たると、じんじんが始まる');
  assert.ok(aches.some((a) => a.start));
  t.run.expDensity = 0;
  const gain = t.c.kickAcheStep();
  assert.ok(gain > 0 && (t.run.expDensity ?? 0) > 0, '歩くと、濃くなる');
  assert.equal(t.run.kickAche.steps, A.steps - 1);
  for (let i = 0; i < A.steps; i++) t.c.kickAcheStep();
  assert.equal(t.run.kickAche, null, 'ache.steps 歩で消える');
  assert.ok(aches.some((a) => a.end));
  withRandom(0.5, () => t.c.kickHit(e, false, 'knee'));
  assert.equal(t.run.kickAche.steps, Math.round(A.steps * A.kneeMul), '膝は、じんじんが長い');
  t.c.kickFloorStart();
  assert.equal(t.run.kickAche, null, '次の階へは持ちこまない');
  // 強化：どの種類も、前より多くこぼれて濃くなる（2026-12-18（2））
  for (const [type, T] of Object.entries(K.types)) assert.ok(T.levels * (T.hits ?? 1) >= 5 && T.density >= 12, `${type} は強い`);
}

// 2026-12-18（2）：脚は下から出さない。蹴り上げ・つま先・膝は右から（画面の下のふちより上）・かかとは上から
{
  const fx = new KickFx();
  const geo = { lx: 66, wx: 182, y: 635, r: 42, wr: 48, tx: 124, oy: 704, labelY: 380 };
  fx.update(0, geo);
  for (const type of ['up', 'toe', 'knee', 'heel']) {
    fx.type = type;
    const c = fx.contact();
    for (let u = 0; u <= 1.0001; u += 0.05) {
      const p = fx.pose(type, u);
      assert.ok(p.y < geo.oy, `${type}：画面の下のふちより上（u=${u.toFixed(2)}・y=${p.y.toFixed(0)}）`);
      if (u < 0.5) assert.ok(p.x > c.x + 40, `${type}：構えは右から（u=${u.toFixed(2)}）`);
    }
    const hit = fx.pose(type, 1);
    assert.ok(Math.hypot(hit.x - c.x, hit.y - c.y) < 2, `${type}：当たる所へ届く`);
  }
  assert.ok(fx.pose('heel', 0).y < geo.y - geo.r, 'かかとは上から');
}
console.log('kick: ok');
