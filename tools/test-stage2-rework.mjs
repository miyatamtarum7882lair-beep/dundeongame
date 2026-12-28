// File: tools/test-stage2-rework.mjs
// 2026-11-22：ステージクリアの演出（演出のあいだは冒険を片付けない）・あしうら小悪魔とむちももバニーの差別化・
//   お尻お姉さんの構えの印・足で吸われる音（ドチュッ、ドチュッ）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { ENEMY_SYNTH } from '../src/core/enemySynth.js';
import { behindHero } from '../src/battle/girls/soleImp.js';
import { marksOf, holdChance } from '../src/battle/girls/thighBunny.js';
import { enterStance } from '../src/battle/girls/hipOnee.js';

const kit = (id) => GIRL_KITS[id];
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

function setup({ floor = 2, level = 3000 } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level, startLevel: level, hpLevel: level, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(floor);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.map.isVisible = () => true;
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero };
}

/** 主人公のまわりが開けた所（8 マスとも歩ける・同じ高さ。2026-12-04：名所の段差の前だと、歩けないことがあった）に、主人公を置く */
function openSpot(t) {
  const m = t.exp.map;
  for (let y = 2; y < m.h - 2; y++) for (let x = 2; x < m.w - 2; x++) {
    let ok = true;
    for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 3 && ok; dx++) if (Math.abs(dy) <= (dx === 3 ? 0 : 2)) if (!m.isWalkable(x + dx, y + dy) || (m.heightAt?.(x + dx, y + dy) ?? 0) !== (m.heightAt?.(x, y) ?? 0) || (t.exp.unitAt(x + dx, y + dy) && t.exp.unitAt(x + dx, y + dy) !== t.hero)) ok = false;
    if (ok) { t.hero.moveTo(x, y); return { x, y }; }
  }
  throw new Error('開けた所がない');
}

/** 開けた所のある階を作る（森などの地形では、開けた所が無いこともある：作り直す） */
function setupOpen(o) {
  for (let k = 0; k < 30; k++) {
    const t = setup(o);
    try { return { t, s: openSpot(t) }; } catch {}
  }
  throw new Error('開けた所のある階が作れない');
}

// ---- ステージクリア：演出のあいだは、冒険を片付けない（一瞬ワープしないように） ----
{
  const t = setup();
  let info = null;
  t.exp.on('dungeonClear', (x) => { info = x; });
  const stage = t.save.currentRun.stageId;
  t.exp.clearDungeon();
  assert.ok(info && typeof info.finish === 'function', '演出に、片付けを渡す');
  assert.equal(info.stageId, 'meadow');
  assert.ok(info.level > 0 && info.floors > 0 && info.rp >= 0, `持ち帰ったもの（Lv${info.level}・${info.floors} 階・+${info.rp}）`);
  assert.equal(t.save.currentRun.stageId, stage, '演出のあいだは、まだ同じステージ（見た目が変わらない）');
  assert.ok(t.exp.phaseBusy(), '演出のあいだは、動けない');
  t.exp.clearDungeon();
  assert.equal(t.save.persistent.stageClears.meadow, 1, '二度は数えない');
  info.finish();
  assert.ok(!t.exp.phaseBusy(), '片付けたら、動ける');
  assert.notEqual(t.save.currentRun.stageId, 'meadow', '片付けたら、冒険は新しく');
  assert.ok(SE_TABLE.stageClear && ENEMY_SYNTH.stageClear, 'クリアの音');
}

// ---- むちももバニー：離れようとすると、太ももでつかまえる ----
{
  const { t, s } = setupOpen();
  const e = t.exp.spawnEnemy('thighBunny', s.x + 1, s.y, 30);
  const m0 = marksOf(t.c);
  const p0 = holdChance(t.c, e);
  withRandom(0, () => t.exp.doMove(-1, 0, false));
  assert.deepEqual({ x: t.hero.tx, y: t.hero.ty }, s, '離れようとすると、つかまる');
  assert.equal(marksOf(t.c), m0 + 1, '刻み +1');
  t.exp.turnCount = e.tbHoldTurn + 1;   // 次のターン
  assert.ok(holdChance(t.c, e) < p0, '続けてつかまえるほど、抜けやすい');
  // 隣のまま動く（離れない向き）なら、つかまえない
  t.exp.turnCount += 5;
  t.c.conditions.run.statuses = [];   // 5 ターンたった（動けないは切れている。テストではターンを進めないので、ここで外す）
  const before = { x: t.hero.tx, y: t.hero.ty };
  withRandom(0, () => t.exp.doMove(0, 1, false));
  assert.notDeepEqual({ x: t.hero.tx, y: t.hero.ty }, before, '隣のままなら、歩ける');
  assert.ok(cheb(t.hero, e) <= 1);
  // 抜けられることもある
  t.hero.moveTo(s.x, s.y);
  e.moveTo(s.x + 1, s.y);   // 前の番に、この子が行き先のマスへ回り込んでいることがある（2026-12-29）
  t.exp.turnCount += 5;
  withRandom(0.99, () => t.exp.doMove(-1, 0, false));
  assert.equal(t.hero.tx, s.x - 1, '運がよければ、抜けられる');
}

// ---- あしうら小悪魔：ちょこまか・すべりこみの足払い・飛びつき ----
{
  const { t, s } = setupOpen();
  t.hero.setDir(1, 0);   // 右を向いている
  const e = t.exp.spawnEnemy('soleImp', s.x + 2, s.y, 30);
  e.gevRoll = 1;   // イベントは起こさない
  const used = [];
  const use0 = t.c.useSkill.bind(t.c);
  t.c.useSkill = (u, id, ctx) => { used.push(id); return id === 'soleTrip' || id === 'soleNyukko' ? null : use0(u, id, ctx); };
  kit('soleImp').act.call(t.c, e);
  assert.equal(used.at(-1), 'soleTrip', '2 マス先から、すべりこみの足払い');
  // 当たると、隣へすべりこむ
  kit('soleImp').skillHit.call(t.c, e, { skillId: 'soleTrip' });
  assert.ok(cheb(e, t.hero) <= 1, 'すべりこんで、隣に');
  // 転ばせたので、隣なら にゅっこにゅっこ
  kit('soleImp').act.call(t.c, e);
  assert.equal(used.at(-1), 'soleNyukko', '転んでいれば、にゅっこにゅっこ');
  // 離れていても、飛びつく
  t.c.conditions.consume('pinned');
  t.save.currentRun.soleTripTurn = t.exp.turnCount;
  e.moveTo(s.x + 3, s.y);
  kit('soleImp').act.call(t.c, e);
  assert.ok(cheb(e, t.hero) <= 1 && used.at(-1) === 'soleNyukko', '転んでいたら、3 マス先から飛びつく');
  // ちょこまか：つんつんを当てたら、主人公のまわりの別のマスへ（背中側を好む）
  t.save.currentRun.soleTripTurn = -99;
  t.c.conditions.consume('pinned');
  t.exp.units.filter((u) => u.kind === 'enemy' && u !== e).forEach((u) => t.exp.removeUnit(u));
  e.moveTo(s.x + 1, s.y);   // 正面
  assert.ok(!t.c.conditions.has('pinned'));
  {
    const from = { x: e.tx, y: e.ty };
    withRandom(0, () => kit('soleImp').skillHit.call(t.c, e, { skillId: 'soleTap' }));
    assert.notDeepEqual({ x: e.tx, y: e.ty }, from, 'ぴょんと回りこむ');
    assert.ok(cheb(e, t.hero) <= 1, '隣のまま');
    assert.ok(behindHero(t.c, e), '背中側へ');
  }
}

// ---- お尻お姉さん：構えの印（残りのターン・隣なら警告・解けたら知らせる） ----
{
  const { t, s } = setupOpen();
  const e = t.exp.spawnEnemy('hipOnee', s.x + 2, s.y, 30);
  enterStance(t.c, e);
  assert.ok(e.stanceMark, '構えの印');
  assert.ok(e.stanceMark.left >= 2, `残りのターン（${e.stanceMark.left}）`);
  assert.equal(e.stanceMark.warn, false, '離れていれば、警告しない');
  assert.equal(e.stanceMark.max, B.girls.hipOnee.stance.punishAt, '返された回数の上限（お仕置き）');
  e.moveTo(s.x + 1, s.y);
  const callouts = [];
  t.c.on('fx', (f) => { if (f.type === 'callout') callouts.push(f.text); });
  kit('hipOnee').turnEnd.call(t.c);
  assert.equal(e.stanceMark.warn, true, '隣に来たら、警告');
  assert.ok(callouts.some((x) => x.includes('返される')), '「いま叩くと、返される！」');
  t.exp.turnCount += 10;
  kit('hipOnee').turnEnd.call(t.c);
  assert.equal(e.stanceMark, null, '構えが解けた');
  assert.ok(callouts.some((x) => x.includes('解けた')), '「構えが解けた（いまなら、叩ける）」');
}

// ---- 部位ごとの吸われる音（口 ちゅぽっ・胸 むにゅうっ・尻 ドスン・足 ドチュッ・手 しこっ・太もも ぎゅうっ） ----
//   にせの AudioContext で鳴らして、音の部品の数と、周波数・音量が正しい数か（0 や NaN だと、本物は例外を投げる）を見る
function fakeRig(params) {
  const bad = [];
  const param = () => ({
    value: 0,
    setValueAtTime(v) { if (!(v > 0) || !Number.isFinite(v)) bad.push(v); },
    linearRampToValueAtTime(v) { if (!(v >= 0) || !Number.isFinite(v)) bad.push(v); },
    exponentialRampToValueAtTime(v) { if (!(v > 0) || !Number.isFinite(v)) bad.push(v); }
  });
  const node = () => ({ connect: (x) => x, start() {}, stop() {}, frequency: param(), gain: param(), Q: param(), type: '' });
  const ctx = { createOscillator: node, createGain: node, createBiquadFilter: node, createBufferSource: node };
  return { rig: { ctx, out: node(), t0: 0, rate: 1, sources: [], end: 0, noiseBuffer: {}, params }, bad };
}
{
  const counts = {};
  for (const attr of ['mouth', 'bust', 'hip', 'foot', 'hand', 'thigh']) {
    for (const soft of [0, 0.5, 1]) {
      const { rig, bad } = fakeRig({ attr, soft });
      ENEMY_SYNTH.expSquish(rig);
      assert.deepEqual(bad, [], `${attr}（柔らかさ ${soft}）：音の数値が正しい`);
      assert.ok(rig.sources.length >= 10, `${attr}：湿った粒を重ねた、生々しい音（部品 ${rig.sources.length}）`);
      assert.ok(rig.end > 0.15 && rig.end < 1.2, `${attr}：長さ ${rig.end.toFixed(2)} 秒`);
      counts[attr] = rig.sources.length;
    }
  }
  // 冒険者が吸われる音・吸われきった音も、部位ごとに鳴る（専用の音を足しても壊れない）
  for (const attr of ['mouth', 'bust', 'hip', 'foot', 'hand', 'thigh']) {
    for (const id of ['npcSuck', 'expDrained']) {
      const { rig, bad } = fakeRig({ attr, k: 0.5 });
      ENEMY_SYNTH[id](rig);
      assert.deepEqual(bad, [], `${id} ${attr}`);
    }
  }
  assert.equal(B.girls.thighBunny.drainSound, 'thigh', 'むちももバニーは、太ももの音');
}

// ---- むちももバニーに吸われると、太ももの音（ぎゅうっ）。ほかの足の子は ドチュッ ----
{
  const { t, s } = setupOpen();
  const e = t.exp.spawnEnemy('thighBunny', s.x + 1, s.y, 30);
  const heard = [];
  t.c.on('heroExpDrained', (x) => heard.push(x));
  t.c.solo = { units: [e], attr: 'foot', kind: 'skill', phase: 'drain' };
  t.c.drainHeroExp(0.01, { exact: 50 });
  assert.equal(heard.at(-1)?.sound, 'thigh', 'むちももバニー：ぎゅうっ');
  const imp = t.exp.spawnEnemy('soleImp', s.x - 1, s.y, 30);
  t.c.solo = { units: [imp], attr: 'foot', kind: 'skill', phase: 'drain' };
  t.c.drainHeroExp(0.01, { exact: 50 });
  assert.equal(heard.at(-1)?.sound, null, 'あしうら小悪魔：ふつうの足の音（ドチュッ）');
  t.c.solo = null;
}

// ---- 予告の札：強い技（必殺技・奥義）だけ ----
{
  const { t, s } = setupOpen();
  const e = t.exp.spawnEnemy('hipOnee', s.x + 1, s.y, 30);
  t.c.prepareSkill(e, 'hoUltCrush', {});
  assert.ok(e.windupMark && e.windupMark.skillId === 'hoUltCrush', '奥義には、予告の札');
  assert.ok(e.windupMark.title.startsWith('奥義：'), e.windupMark.title);
  assert.ok(e.windupMark.sub.includes('離れれば'), '避け方も書く');
  const e2 = t.exp.spawnEnemy('soleImp', s.x - 1, s.y, 30);
  t.c.prepareSkill(e2, 'soleClamp', {});
  assert.ok(!e2.windupMark, '拘束（ふつうの技）には、札を出さない');
}
console.log('stage2 rework: ok');
