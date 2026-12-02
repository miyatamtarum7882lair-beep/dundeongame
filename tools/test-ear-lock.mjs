// File: tools/test-ear-lock.mjs
// 2026-11-28：耳拘束（battle/combatEarLock.js）。真横から口の技 → 耳に吸い付く・ついて来る・キスし直し（我慢だけ）・
//   振り向いて振りほどく・両耳（左右交互）・長く吸い付かれると「耳が弱い」・我慢が尽きると拘束・吸いつく投げキッス・バキューム
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { weakPct } from '../src/battle/weakness.js';
import { LAYERED_KISS, KISS_SE } from '../src/data/kissSounds.js';

function setup(stageId = 'district') {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const ses = [];
  exp.combat.on('se', (x) => ses.push(x));
  const marks = [];
  exp.combat.on('earKissMark', (x) => marks.push(x));
  const hero = exp.hero;
  // まわりが広い床の上に
  for (let y = 1; y < exp.map.h - 1; y++) for (let x = 1; x < exp.map.w - 1; x++) {
    if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [3, 0], [-3, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].every(([dx, dy]) => exp.walk(x + dx, y + dy))) { hero.moveTo(x, y); hero.fromX = x; hero.fromY = y; y = 1e9; break; }
  }
  hero.setDir(0, 1);   // 下向き：右耳は左のマス（-1, 0）、左耳は右のマス（+1, 0）
  return { save, exp, c: exp.combat, hero, ses, marks };
}
const tick = (t, sec) => { for (let i = 0; i < Math.round(sec / 0.1); i++) t.c.earLockRealtime(0.1); };
const at = (t, id, dx, dy) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const C = B.earLock;

// ---- 真横からだけ吸い付く。正面・背後・拘束を持たない子は、いつもどおり ----
{
  const t = setup();
  const front = at(t, 'kissBunny', 0, 1);
  assert.equal(t.c.earLockTry(front, { skillId: 'kbPeck' }), false, '正面からは吸い付かない');
  const r = at(t, 'kissBunny', -1, 0);
  assert.equal(t.c.earSideOf(r), 'R');
  assert.equal(t.c.earLockTry(r, { skillId: 'kbBind' }), false, '拘束技では吸い付かない（いつもの拘束）');
  const imp = at(t, 'pinkBreathImp', 1, 0);
  assert.equal(t.c.earLockTry(imp, { skillId: 'impPuff' }), false, '耳拘束を持たない子');
  assert.ok(t.c.earLockTry(r, { skillId: 'kbPeck' }), '真横から口の技：右耳に吸い付く');
  assert.ok(t.c.earLockActs(r), '吸い付いている子は、自分の番に何もしない');
  assert.equal(t.c.earLockTry(r, { skillId: 'kbPeck' }), false, '二度は吸い付かない');
}

// ---- ついて来る・キスし直し（我慢だけ）・キスマークと音は、その耳の側 ----
{
  const t = setup();
  const r = at(t, 'kissBunny', -1, 0);
  t.c.earLockTry(r, { skillId: 'kbPeck' });
  // 主人公が 1 歩下へ：右耳の側（左のマス）について来る
  const nx = t.hero.tx;
  const ny = t.hero.ty + 1;
  if (t.exp.walk(nx, ny)) {
    t.hero.moveTo(nx, ny);
    t.c.sigHeroStepped(nx, ny);
    assert.deepEqual([r.tx, r.ty], [t.hero.tx - 1, t.hero.ty], '耳の側について来る');
  }
  const mp0 = t.c.hs.mp;
  const lv0 = [t.c.hs.level, t.c.hs.exp];
  t.ses.length = 0;
  tick(t, 3);
  assert.ok(t.c.hs.mp < mp0, 'キスで我慢が削れる');
  assert.deepEqual([t.c.hs.level, t.c.hs.exp], lv0, '経験値は吸わない（我慢だけ）');
  assert.ok(t.ses.some((x) => x.id === 'kissLayer'), 'キスの音（重ねたキス）');
  assert.ok(t.ses.filter((x) => x.id === 'kissLayer').every((x) => x.pan < 0), '右耳（下を向いているので、画面の左に見える）：音は見えている左から（2026-11-29）');
  assert.ok(t.marks.length > 0 && t.marks.every((m) => m.side === 'L' && m.ear === 'R'), 'キスマークは、見えている左の側（右耳）');
}

// ---- 振りほどく：彼女の側へ振り向く。振り向かないと戻る ----
{
  const t = setup();
  const r = at(t, 'kissBunny', -1, 0);
  t.c.earLockTry(r, { skillId: 'kbPeck' });
  const need = t.c.earCfgOf(r).shake;
  const turnToHer = () => { t.hero.setDir(Math.sign(r.tx - t.hero.tx), Math.sign(r.ty - t.hero.ty)); t.c.earLockFaced(); };
  turnToHer();
  assert.equal(t.c.earLocks()[0].shake, 1);
  assert.equal(t.c.earSideOf(r), 'R', '振り向いても、また右耳の側へ回りこむ');
  tick(t, C.decaySec + 0.1);
  assert.equal(t.c.earLocks()[0].shake, 0, '振り向かないと、戻る');
  for (let i = 0; i < need; i++) turnToHer();
  assert.equal(t.c.earLocks().length, 0, `${need} 回振り向いて、振りほどいた`);
  assert.ok(Math.max(Math.abs(r.tx - t.hero.tx), Math.abs(r.ty - t.hero.ty)) >= 2, 'はじき飛ばす');
  assert.equal(t.c.earLockTry(r, { skillId: 'kbPeck' }), false, 'しばらくは、また吸い付けない');
}

// ---- 両耳：左右交互でないと数えない ----
{
  const t = setup();
  const r = at(t, 'twinDevil', -1, 0);
  const l = at(t, 'twinAngel', 1, 0);
  t.c.earLockTry(r, { skillId: 'twdBite' });
  t.c.earLockTry(l, { skillId: 'twaBlow' });
  assert.ok(t.c.bothEarsLocked(), '両耳');
  const face = (u) => { t.hero.setDir(Math.sign(u.tx - t.hero.tx), Math.sign(u.ty - t.hero.ty)); t.c.earLockFaced(); };
  face(r);
  const rl = t.c.earLocks().find((x) => x.id === r.id);
  assert.equal(rl.shake, 1);
  face(r);
  assert.equal(rl.shake, 1, '同じ側へ続けて振り向いても、数えない');
  face(l);
  assert.equal(t.c.earLocks().find((x) => x.id === l.id).shake, 1, '反対の耳');
}

// ---- 長く吸い付かれていると、キスのたびに「耳が弱い」。耳の技にも効く ----
{
  const t = setup();
  const r = at(t, 'kissBunny', -1, 0);
  t.c.earLockTry(r, { skillId: 'kbPeck' });
  tick(t, C.weakAfterSec - 0.5);
  assert.equal(weakPct(t.c.p, 'ear'), 0, 'はじめのうちは、付かない');
  tick(t, 6);
  assert.ok(weakPct(t.c.p, 'ear') > 0, `耳が弱い ${weakPct(t.c.p, 'ear')}%`);
  assert.ok(t.c.weakDrainMul('mouth', { skillId: 'twdLick' }) > t.c.weakDrainMul('mouth', { skillId: 'kbPeck' }), '耳の技は、もっと削れる');
}

// ---- 我慢が尽きても、すぐには果てない。主人公の番に何もせず 20 秒で「耳キスで果てる」（動く・振り向くと数え直し・技の最中は数えない） ----
{
  const t = setup();
  const r = at(t, 'kissBunny', -1, 0);
  t.c.earLockTry(r, { skillId: 'kbPeck' });
  t.c.hs.mp = t.c.mpFloor();
  t.c.mpSpent();   // 尽きた：限界へ（2026-12-01）
  t.c.hs.mp = t.c.limitFloor();   // 絶頂ゲージも、拘束の外で削れるところまで
  const solos = [];
  t.c.startSoloScene = (units, o) => { solos.push({ units, o }); return true; };
  tick(t, 10);
  assert.ok(!t.c.bound && !solos.length && t.c.earLocks().length === 1, 'すぐには果てない');
  const IDLE = C.limitIdleSec ?? C.climaxIdleSec;   // 2026-12-02：限界のあいだは長い
  assert.ok(Math.abs(t.c.earClimaxLeft() - (IDLE - 10)) < 0.2, `あと ${t.c.earClimaxLeft()} 秒`);
  t.c.earIdleReset();   // 動いた
  assert.equal(t.c.earClimaxLeft(), IDLE, '動くと、数え直し');
  // 女の子の技の最中は、数えない
  const busy = t.c.director.busy;
  t.c.director.busy = () => true;
  tick(t, 30);
  assert.equal(solos.length, 0, '技の最中は数えない');
  t.c.director.busy = busy;
  tick(t, IDLE + 0.2);
  assert.equal(solos.length, 1, '限界のあいだは limitIdleSec 秒で、耳キスで果てる');
  assert.equal(solos[0].units[0], r);
  assert.equal(t.c.earLocks().length, 0);
  assert.ok(weakPct(t.c.p, 'ear') >= C.climaxWeakPct, '耳が弱い が大きく');
}

// ---- 投げキッスのバニーのリアルタイムの投げキッス：我慢が尽きても、果てない ----
{
  const t = setup();
  const k = at(t, 'kissBunny', 0, 3);
  t.c.hs.mp = t.c.mpFloor() + 1;
  let finished = false;
  t.c.gimmickFinish = () => { finished = true; return true; };
  t.c.gimmickDrain(k, 1, 'mouth', '投げキッス', { noFinish: true });
  assert.ok(!finished && (t.c.mpSpent() || t.c.limitOn()), '投げキッスでは果てない（尽きたら、限界へ）');
}

// ---- 吸いつく投げキッス：遠くから当たっても、耳の側へ飛んできて吸い付く ----
{
  const t = setup();
  const k = at(t, 'kissBunny', 0, 3);
  assert.ok(t.c.earLockTry(k, { skillId: 'kbLatch' }, { force: true }));
  assert.ok(t.c.earSideOf(k), '耳の側へ飛んできた');
  assert.ok(B.skills.kbLatch.range >= 3, '遠くから届く');
}

// ---- キス小悪魔：バキューム（吸い付いたまま、だんだん強く。振りほどきに 1 回多く） ----
{
  const t = setup('meadow');
  const k = at(t, 'kissDevil', -1, 0);
  const sounds = [];
  t.c.on('earLockSound', (x) => sounds.push(x.phase));
  t.c.earLockTry(k, { skillId: 'kissPeck' });
  assert.equal(t.c.earCfgOf(k).shake, B.earLock.shake + B.earLock.vacuum.shakeAdd);
  const drops = [];
  for (let i = 0; i < 4; i++) { const m0 = t.c.hs.mp; tick(t, B.earLock.vacuum.every + 0.05); drops.push(m0 - t.c.hs.mp); }
  assert.ok(drops.at(-1) > drops[0], `だんだん強く吸う（${drops.join('→')}）`);
  assert.deepEqual(sounds, ['start'], '吸い付いているあいだ、録音が鳴り続ける');
  t.c.earLockFloorStart();
  assert.equal(t.c.earLocks().length, 0, '階を移ると、ほどける');
}

// ---- 重ねたキスの音を使う技：台本のキスの音は鳴らさない ----
assert.ok(Object.keys(LAYERED_KISS).length >= 10);
assert.ok(KISS_SE.has('kissLayer'));

// ---- スキルウェブ：耳拘束が強くなる（投げキッスのバニー・キス小悪魔）。投げキッスの演出・キスマークの段 ----
{
  const { treeState } = await import('../src/battle/skillTree.js');
  const { throwFxTier } = await import('../src/battle/girls/stage3/kissBunny.js');
  const t = setup();
  const k = at(t, 'kissBunny', -1, 0);
  const c0 = t.c.earCfgOf(k);
  assert.equal(throwFxTier(t.c), 0);
  const st = treeState(t.c.p, 'kissBunny');
  st.pts = { charm: 54, cruel: 54, tease: 54 };
  st.complete = true;
  const c1 = t.c.earCfgOf(k);
  assert.ok(c1.mpRate > c0.mpRate && c1.everyMul < 1 && c1.shake === c0.shake + 1, '耳拘束が強くなる');
  assert.equal(throwFxTier(t.c), 2, 'ぷるぷる唇・キスマークのしるし');
  const marks = [];
  t.c.on('screenKissMark', (x) => marks.push(x.n));
  const r = Math.random;
  t.c.exp.kbKisses = [{ owner: k.id, fx: k.tx, fy: k.ty, tx: t.hero.tx, ty: t.hero.ty, t: 0, dur: 0.01 }];
  (await import('../src/battle/girls/index.js')).GIRL_KITS.kissBunny.realtime.call(t.c, 0.05);
  Math.random = r;
  assert.deepEqual(marks, [2], '投げキッスが当たると、キスマークが 2 つ');
  const t2 = setup('meadow');
  const d = at(t2, 'kissDevil', -1, 0);
  const v0 = t2.c.earCfgOf(d).vacuum;
  const s2 = treeState(t2.c.p, 'kissDevil');
  s2.pts = { charm: 54, cruel: 54, tease: 54 };
  s2.complete = true;
  const v1 = t2.c.earCfgOf(d).vacuum;
  assert.ok(v1.every < v0.every && v1.ramp > v0.ramp && v1.max > v0.max, 'キス小悪魔：耳のバキュームが強くなる');
}

console.log('test-ear-lock: ok');
