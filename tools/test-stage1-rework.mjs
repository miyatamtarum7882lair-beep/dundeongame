// 2026-11-23：ステージ 1 の 10 人の作り直し（docs/stage1/design.md 3 章）。果てる流れ・出しきり・絶頂のあとの使い道
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { AFTERMATHS } from '../src/battle/girls/aftermath.js';
import { AFTER_LINES } from '../src/data/aftermathLines.js';
import { FLOW_TYPES, FLOW_LINES, FLOW_FRIENDS, flowFor } from '../src/data/climaxFlows.js';
import { RELEASE_LINES } from '../src/data/burstRelease.js';
import { STAGE1_REWORK_CFG } from '../src/data/stage1Rework.js';
import { auraRadius } from '../src/battle/girls/peachGal.js';
import { ENEMIES } from '../src/data/enemies.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const IDS = Object.keys(STAGE1_REWORK_CFG);
assert.deepEqual(new Set(IDS), new Set(ENEMIES.filter((e) => (e.homeStage ?? e.stage ?? 1) === 1).map((e) => e.id)), 'ステージ 1 で作った 10 人（2026-12-10：付け替えは homeStage）');

// ---- 台詞と型がそろっている ----
for (const id of IDS) {
  const cfg = B.girls[id];
  assert.ok(FLOW_TYPES[cfg.flow], `${id}：型`);
  assert.equal(FLOW_LINES[id].beats.length, FLOW_TYPES[cfg.flow].beats.length, `${id}：台詞は段と同じ数`);
  assert.equal(FLOW_LINES[id].sfx.length, FLOW_TYPES[cfg.flow].beats.length, `${id}：大きな言葉も段と同じ数`);
  const f = flowFor(id, B);
  assert.ok(f && f.steps.every((s) => s.text && s.sec > 0), `${id}：流れ`);
  assert.equal(RELEASE_LINES[id]?.beats.length, 3, `${id}：出しきりの誘い（焦らし直し 3 回）`);
  assert.ok(AFTER_LINES[id]?.take && AFTER_LINES[id]?.use, `${id}：絶頂のあとの台詞`);
  assert.ok(AFTERMATHS[id] && cfg.after?.chance > 0, `${id}：絶頂のあとの使い道`);
}
const types = new Set(IDS.map((id) => B.girls[id].flow));
assert.equal(types.size, 10, '10 人とも、ちがう型');
for (const [lead, fr] of Object.entries(FLOW_FRIENDS)) for (const f of Object.keys(fr)) assert.ok(FLOW_FRIENDS[f]?.[lead], `加勢は両思い：${lead} と ${f}`);

// ---- 絶頂のあとの使い道：10 人とも、何かする ----
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  Object.assign(save.currentRun.hero, { level: 3000, startLevel: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.later = (_s, fn) => fn();
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const put = (t, id, dx = 1) => { const p = t.exp.freeNear(t.hero.tx + dx, t.hero.ty); return t.exp.spawnEnemy(id, p.x, p.y, 30); };
const info = { taken: 500, levels: 10, k: 0.8, bound: null };

for (const id of IDS) {
  const t = setup();
  const e = put(t, id);
  const ok = AFTERMATHS[id](t.c, e, info, B.girls[id].after);
  assert.equal(ok, true, `${id}：使い道が起きた`);
}
{
  // シーフちゃん：カモ度が上がって、その階のあいだ下がらない
  const t = setup();
  const e = put(t, 'thiefChan');
  AFTERMATHS.thiefChan(t.c, e, info, B.girls.thiefChan.after);
  const k = t.c.meter('thiefChan.kamo');
  assert.ok(k > 0);
  t.c.setMeter('thiefChan.kamo', 0);
  assert.equal(t.c.meter('thiefChan.kamo'), k, 'カモ度は下がらない');
  t.save.currentRun.floor += 1;
  t.c.setMeter('thiefChan.kamo', 0);
  assert.equal(t.c.meter('thiefChan.kamo'), 0, '次の階では、ふつうに戻る');
}
{
  // ももちゃん：もやが広がる
  const t = setup();
  const e = put(t, 'peachGal');
  const r0 = auraRadius(t.c);
  AFTERMATHS.peachGal(t.c, e, info, B.girls.peachGal.after);
  assert.equal(auraRadius(t.c), r0 + B.girls.peachGal.after.rAdd, 'もやが広い');
}
{
  // メイドさん：果てた部位を記録して、そこを突く
  const t = setup();
  const e = put(t, 'jitoMaid');
  t.c.drainAttr = 'foot';
  const m0 = t.c.girlHook('drainMul', e, 'maidStepOn', {}) ?? 1;
  AFTERMATHS.jitoMaid(t.c, e, info, B.girls.jitoMaid.after);
  assert.equal(t.save.currentRun.maidRecord.attr, 'foot');
  assert.ok((t.c.girlHook('drainMul', e, 'maidStepOn', {}) ?? 1) > m0, '記録した部位の攻めが強い');
}
{
  // シスター：審判が近づく
  const t = setup();
  const e = put(t, 'fallenSister');
  AFTERMATHS.fallenSister(t.c, e, info, B.girls.fallenSister.after);
  assert.equal(t.c.meter('fallenSister.count'), B.girls.fallenSister.count.start - B.girls.fallenSister.after.cut);
}
{
  // 踊り子：まわりの子が声援で強くなる
  const t = setup();
  const e = put(t, 'fallenDancer');
  const o = put(t, 'kissDevil', 2);
  AFTERMATHS.fallenDancer(t.c, e, info, B.girls.fallenDancer.after);
  assert.ok(t.c.girlUnitMul(o) > 1 && t.c.girlUnitMul(e) > 1, '声援');
}
{
  // 桃色吐息小悪魔：まわりにもや
  const t = setup();
  const e = put(t, 'pinkBreathImp');
  AFTERMATHS.pinkBreathImp(t.c, e, info, B.girls.pinkBreathImp.after);
  assert.ok(t.c.terrain().filter((x) => x.kind === 'mist').length >= 5, 'もやがたまる');
}
{
  // むちむちギャル：まわりの子が強くなる
  const t = setup();
  const e = put(t, 'plumpGal');
  const o = put(t, 'peachGal', 2);
  AFTERMATHS.plumpGal(t.c, e, info, B.girls.plumpGal.after);
  assert.ok((o.girlBoost ?? 1) > 1, 'ときめきが移る');
}
{
  // 本番の流れ：シーフちゃんで果てると、使い道
  const t = setup();
  const e = put(t, 'thiefChan');
  t.c.climaxBinders = () => [{ unit: e }];
  t.c.aftermathBegin();
  t.c.aftermathTrack(e, 300);
  e.level += 10;
  t.c.aftermathShift?.();
  withRandom(0, () => t.c.afterClimaxAct({ binders: [] }));
  assert.ok(t.c.meter('thiefChan.kamo') > 0, '絶頂のあと、カモ度が上がった');
}
console.log('stage1 rework: ok');
{
  // 持ち味が満ちた：その子のウェブが育つ（1 階に 1 回）
  const t = setup();
  const e = put(t, 'kissDevil');
  const got = [];
  t.c.treeGain = (u, pts) => { got.push([u, pts]); return []; };
  t.c.setMeter('kissDevil.mark', 4);
  assert.equal(got.length, 0);
  t.c.setMeter('kissDevil.mark', B.girls.kissDevil.mark.pinAt);
  assert.equal(got.length, 1, '印 5：ウェブが育つ');
  assert.equal(got[0][0], e);
  t.c.setMeter('kissDevil.mark', 0);
  t.c.setMeter('kissDevil.mark', 5);
  assert.equal(got.length, 1, '1 階に 1 回');
  // 審判：0 まで下がったとき
  const s = put(t, 'fallenSister', 2);
  t.c.setMeter('fallenSister.count', 1);
  t.c.setMeter('fallenSister.count', 0);
  assert.equal(got.at(-1)[0], s, '審判のとき、シスターのウェブが育つ');
}
console.log('stage1 milestones: ok');

// ---- 一人ずつの直し（2026-11-23） ----
import { mistLink } from '../src/battle/girls/pinkBreathImp.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
{
  // シーフちゃん：背中のマスが光る → 次のターン、背中を向けたままなら抱きつく
  const t = setup();
  t.c.p.tree = t.c.p.tree ?? {};
  const kit = GIRL_KITS.thiefChan;
  t.hero.setDir(1, 0);
  const e = put(t, 'thiefChan', 1);
  e.thiefBackPlan = null;
  // 予告を直接（目覚め 4 などの条件は、くじなので）
  const x = t.hero.tx - 1;
  const y = t.hero.ty;
  if (t.exp.map.isWalkable(x, y) && !t.exp.unitAt(x, y)) {
    e.thiefBackPlan = { x, y, hx: t.hero.tx, hy: t.hero.ty, dx: 1, dy: 0, turn: t.exp.turnCount };
    t.c.warnTile({ x, y, color: '#ff9933', label: 'うしろ', owner: e.id, turns: 1 });
    assert.equal(t.c.activeWarnTiles().length, 1, '背中のマスが光る');
    assert.equal(kit.act.call(t.c, e), true, '予告したターンは待つ');
    t.exp.turnCount += 1;
    kit.act.call(t.c, e);
    assert.ok(t.c.bound?.binders.some((b) => b.unit === e), '背中を向けたまま：背後から抱きつかれた');
    assert.equal(t.c.activeWarnTiles().length, 0, '印は消える');
  }
}
{
  const t = setup();
  const kit = GIRL_KITS.thiefChan;
  t.hero.setDir(1, 0);
  const e = put(t, 'thiefChan', 2);
  e.thiefBackPlan = { x: t.hero.tx - 1, y: t.hero.ty, hx: t.hero.tx, hy: t.hero.ty, dx: 1, dy: 0, turn: t.exp.turnCount };
  t.hero.setDir(-1, 0);   // 振り向いた
  t.exp.turnCount += 1;
  kit.act.call(t.c, e);
  assert.ok(!t.c.bound, '振り向けば防げる');
}
{
  // シスター：審判で果てると、数え直しは 3 から
  const t = setup();
  const e = put(t, 'fallenSister', 1);
  t.save.currentRun.sisterJudgeTurn = t.exp.turnCount;
  t.c.setMeter('fallenSister.count', 5);
  GIRL_KITS.fallenSister.climaxStart.call(t.c);
  assert.equal(t.c.meter('fallenSister.count'), B.girls.fallenSister.count.afterJudgeClimax);
}
{
  // 桃色吐息小悪魔：もやがつながると、濃い
  const t = setup();
  const e = put(t, 'pinkBreathImp', 2);
  const kit = GIRL_KITS.pinkBreathImp;
  const h = t.hero;
  const m1 = (() => { t.c.terrain().push({ kind: 'mist', owner: e.id, x: h.tx, y: h.ty, turns: 5 }); return kit.drainMul.call(t.c, e, 'impPuff'); })();
  for (let i = 1; i <= 4; i++) t.c.terrain().push({ kind: 'mist', owner: e.id, x: h.tx, y: h.ty + i, turns: 5 });
  for (let i = 1; i <= 4; i++) t.c.terrain().push({ kind: 'mist', owner: e.id, x: h.tx, y: h.ty - i, turns: 5 });
  assert.ok(mistLink(t.c) >= 5, `つながったもや ${mistLink(t.c)}`);
  assert.ok(kit.drainMul.call(t.c, e, 'impPuff') > m1, 'つながると、濃い');
}
{
  // ももちゃん：もやの床
  const t = setup();
  const e = put(t, 'peachGal', 2);
  GIRL_KITS.peachGal.turnEnd.call(t.c);
  assert.equal(e.auraZone?.r, auraRadius(t.c), '床の広さ');
}
console.log('stage1 tweaks: ok');
