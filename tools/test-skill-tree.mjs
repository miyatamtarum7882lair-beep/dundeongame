// File: tools/test-skill-tree.mjs
// スキルツリー（battle/skillTree.js）と、絶頂のしかた（battle/climaxKind.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { CLIMAX_KINDS } from '../src/data/climaxKinds.js';
import {
  stageOfPoints, addTreePoints, climaxPoints, defeatPoints, treeMul, treeSkillsOf, treeView, treeComplete, branchStage, wantBranch
} from '../src/battle/skillTree.js';
import { climaxKindMethods } from '../src/battle/climaxKind.js';

// ---- 段は点の累計で決まる（3・6・10・15・20） ----
{
  assert.equal(stageOfPoints(0, B).stage, 0);
  assert.equal(stageOfPoints(2.9, B).stage, 0);
  assert.equal(stageOfPoints(3, B).stage, 1);
  assert.equal(stageOfPoints(9, B).stage, 2);
  assert.equal(stageOfPoints(53, B).stage, 4);
  assert.equal(stageOfPoints(54, B).stage, 5);
  assert.equal(stageOfPoints(54, B).next, null, '5 段で止まる');
}

// ---- 絶頂のしかたごとの点。得意な絶頂は ×2、深い絶頂は ×1.5 ----
{
  for (const k of Object.keys(CLIMAX_KINDS)) assert.ok(B.climaxKinds[k], `${k} の数値がある`);
  assert.deepEqual(climaxPoints('thiefChan', 'edgeBreak', false, B), { tease: 3 });
  assert.deepEqual(climaxPoints('thiefChan', 'selfAccept', false, B), { charm: 6 }, 'シーフちゃんは「自分から」が得意（×2）');
  assert.deepEqual(defeatPoints('peachGal', 'giveUp', B), { charm: 6 }, 'ももちゃんは、あきらめると点が 2 倍（子ごとの points）');
  assert.deepEqual(climaxPoints('kissDevil', 'gaze', true, B), { charm: 2 * 2 * 1.5 }, '得意 × 深い');
  assert.deepEqual(defeatPoints('kissDevil', 'giveUp', B), { charm: 3 });
  assert.deepEqual(defeatPoints('kissDevil', 'exhausted', B), { cruel: 5 });
}

// ---- 点を入れると段が上がり、効果がひらく。3 本とも 5 段で完全体 ----
{
  const p = createDefaultSave().persistent;
  assert.deepEqual(p.skillTrees, {}, 'セーブにツリーの欄がある');
  assert.equal(treeMul(p, 'kissDevil', 'drain', B), 1, 'はじめは効果なし');
  let ev = addTreePoints(p, 'kissDevil', { charm: 3 }, B);
  assert.deepEqual(ev.map((e) => [e.kind, e.branch, e.stage]), [['treeStage', 'charm', 1]]);
  assert.deepEqual(treeSkillsOf(p, 'kissDevil', B), ['kissHoming'], 'キスの道 1 段：どこまでも追いかけキスを覚える');
  ev = addTreePoints(p, 'kissDevil', { charm: 7 }, B);
  assert.deepEqual(ev.map((e) => e.stage), [2], '1 回で 2 段目へ');
  assert.ok(Math.abs(treeMul(p, 'kissDevil', 'drain', B) - 1.1) < 1e-9, 'キスの道 2 段：吸う量 +10%');
  ev = addTreePoints(p, 'kissDevil', { cruel: 60 }, B);
  assert.equal(ev.length, 5, '一度に何段でも上がる');
  assert.equal(branchStage(p, 'kissDevil', 'cruel', B), 5);
  assert.equal(treeComplete(p, 'kissDevil'), false);
  addTreePoints(p, 'kissDevil', { charm: 60 }, B);
  ev = addTreePoints(p, 'kissDevil', { tease: 60 }, B);
  assert.ok(ev.some((e) => e.kind === 'treeComplete'), '3 本とも 5 段で完全体');
  assert.equal(treeComplete(p, 'kissDevil'), true);
  assert.equal(addTreePoints(p, 'kissDevil', { tease: 10 }, B).length, 0, '完全体は一度だけ');
  const v = treeView(p, 'kissDevil', B);
  assert.equal(v.complete, true);
  assert.ok(v.branches.every((b) => b.stage === 5 && b.nodes.every((n) => n.got)));
  assert.deepEqual(addTreePoints(p, 'npcWarrior', { charm: 10 }, B), [], 'ツリーの無い子は何もしない');
  assert.equal(treeView(p, 'npcWarrior', B), null);
}

// ---- 絶頂のしかたの決め方（上から順） ----
{
  const make = ({ bound = null, solo = null, density = 0, run = {}, turn = 10, declare = null } = {}) => ({
    ...climaxKindMethods,
    B,
    bound,
    solo,
    lastDeclareFire: declare,
    save: { currentRun: { ...run } },
    exp: { turnCount: turn },
    expDensity: () => density
  });
  const bind = (n = 1, extra = {}) => ({ binders: Array.from({ length: n }, () => ({})), ...extra });
  assert.deepEqual(make({ bound: bind() }).classifyClimax(), { kind: 'bind', deep: false });
  assert.equal(make({ solo: { kind: 'gaze' } }).classifyClimax().kind, 'gaze');
  assert.equal(make({ solo: { kind: 'burst' } }).classifyClimax().kind, 'burst');
  assert.equal(make({ bound: bind(1, { answer: 'accept' }) }).classifyClimax().kind, 'selfAccept', '誘惑を受け入れて捕まった');
  assert.equal(make({ bound: bind(1, { giveUp: true }) }).classifyClimax().kind, 'selfAccept', 'あきらめた');
  assert.equal(make({ bound: bind(1, { condense: B.climaxKinds.edgeBreak.condenseAt }) }).classifyClimax().kind, 'edgeBreak');
  assert.equal(make({ bound: bind(), declare: 10 }).classifyClimax().kind, 'declared');
  assert.equal(make({ bound: bind(), declare: 5 }).classifyClimax().kind, 'bind', '宣言から時間が経っている');
  assert.equal(make({ bound: bind(), run: { afterglowTurns: 2 } }).classifyClimax().kind, 'afterglow');
  assert.equal(make({ bound: bind(), run: { lastClimaxEndTurn: 10 - B.climax.chainTurns } }).classifyClimax().kind, 'afterglow', '解放されてすぐ、また');
  assert.equal(make({ bound: bind(), run: { lastClimaxEndTurn: 9 - B.climax.chainTurns } }).classifyClimax().kind, 'bind');
  assert.equal(make({ bound: bind(B.climaxKinds.crowd.binders) }).classifyClimax().kind, 'crowd');
  assert.equal(make({ bound: bind(), run: { lastShowTouchTurn: 9 } }).classifyClimax().kind, 'showTouch');
  assert.equal(make({ bound: bind(B.climaxKinds.crowd.binders, { answer: 'accept' }) }).classifyClimax().kind, 'selfAccept', '自分からが、いちばん先');
  // 深い絶頂は、どの種類にも重なる
  assert.deepEqual(make({ bound: bind(1, { answer: 'accept' }), density: B.deepClimax.densityAt }).classifyClimax(), { kind: 'selfAccept', deep: true });
  assert.equal(make({ solo: { kind: 'skill' }, density: B.deepClimax.densityAt - 1 }).classifyClimax().deep, false);
  // 吸い上げの倍率
  const c = make({ bound: bind(1) });
  c.p = createDefaultSave().persistent;
  c.climaxBinders = () => [];
  c.climaxKind = { kind: 'selfAccept', deep: true };
  assert.ok(Math.abs(c.climaxKindDrainMul() - B.climaxKinds.selfAccept.drainMul * B.deepClimax.drainMul) < 1e-9);
  // 受け入れるのは、損しかない：「自分から」「追い絶頂」がいちばん重い
  const muls = Object.values(B.climaxKinds).map((k) => k.drainMul);
  assert.equal(B.climaxKinds.selfAccept.drainMul, Math.max(...muls));
}

// ---- 育ちたがる：次の段にいちばん近い枝を伸ばしたい ----
{
  const p = createDefaultSave().persistent;
  assert.equal(wantBranch(p, 'npcWarrior', B), null, 'ツリーの無い子');
  assert.equal(wantBranch(p, 'kissDevil', B), 'charm', 'みな 0 点なら、最初の枝');
  addTreePoints(p, 'kissDevil', { tease: 2 }, B);
  assert.equal(wantBranch(p, 'kissDevil', B), 'tease', 'あと 1 点で 1 段目');
  addTreePoints(p, 'kissDevil', { tease: 1.5, cruel: 8 }, B);
  assert.equal(wantBranch(p, 'kissDevil', B), 'cruel', '凶悪は 2 段目まであと 1 点（割合でいちばん近い）');
  addTreePoints(p, 'kissDevil', { charm: 60, cruel: 60, tease: 60 }, B);
  assert.equal(wantBranch(p, 'kissDevil', B), null, '完全体は、もう伸ばさない');
  for (const b of ['charm', 'cruel', 'tease']) assert.ok(B.skillTree.want[b], b);
  assert.ok(B.skillTree.want.cruel.bind > 1 && B.skillTree.want.charm.showOff > 1 && B.skillTree.want.tease.edgeSec > 1);
}

console.log('skill tree / climax kinds: ok');
