// File: tools/test-skill-tree.mjs
// スキルツリー（battle/skillTree.js）と、絶頂のしかた（battle/climaxKind.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { CLIMAX_KINDS } from '../src/data/climaxKinds.js';
import {
  stageOfPoints, addTreePoints, climaxPoints, defeatPoints, treeMul, treeSkillsOf, treeView, treeComplete, branchStage, wantBranch, openBridges, webOpenCount
} from '../src/battle/skillTree.js';
import { climaxKindMethods } from '../src/battle/climaxKind.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';

// ---- 段は点の累計で決まる（3・6・10・15・20） ----
{
  assert.equal(stageOfPoints(0, B).stage, 0);
  assert.equal(stageOfPoints(2.9, B).stage, 0);
  assert.equal(stageOfPoints(3, B).stage, 1);
  assert.equal(stageOfPoints(9, B).stage, 2);
  assert.equal(stageOfPoints(53, B).stage, 4);
  assert.equal(stageOfPoints(54, B).stage, 5);
  assert.ok(stageOfPoints(54, B).next != null, '5 段の先に外周');
  assert.equal(stageOfPoints(82, B).stage, 7, '外周 2 つで 7 段');
  assert.equal(stageOfPoints(82, B).next, null, '7 段で止まる');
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
  assert.ok(Math.abs(treeMul(p, 'kissDevil', 'climaxDrain', B) - 1.2) < 1e-9, 'くちびるの道 2 つ目：寸止めキス（絶頂の瞬間 +20%）');
  { const { minorsOf, webSkillMul } = await import('../src/battle/skillTree.js'); const m = minorsOf('kissDevil').charm[0].effects[0];
    assert.equal(m.kind, 'skillMul', '間の小さなノード 1 つ：その子の誘いの技が伸びる（2026-12-11：全員おなじ +2% はやめた）');
    assert.ok(Math.abs(webSkillMul(p, 'kissDevil', m.skills[0], B) - m.value) < 1e-9); }
  ev = addTreePoints(p, 'kissDevil', { cruel: 60 }, B);
  assert.equal(ev.filter((e) => !e.lap && !e.rim).length, 4, '一度に何段でも上がる（ゾーンは 4 つまで）');
  assert.equal(ev.filter((e) => e.rim).length, 3, '2026-12-20：あいだの尖り 3 つも開く');
  assert.equal(ev.filter((e) => e.lap === 2).length, 0, '外周（段 6・7）を開くまで、2 周目には行かない（2026-11-29）');
  assert.equal(branchStage(p, 'kissDevil', 'cruel', B), 5);
  assert.equal(treeComplete(p, 'kissDevil'), false);
  assert.deepEqual(openBridges(p, 'kissDevil', B), [], '隣のゾーンが伸びきっていなければ、ブリッジは開かない');
  const ultCruel = SKILL_TREES.kissDevil.cruel[4].effects.find((e) => e.kind === 'skill')?.id;
  if (ultCruel) assert.ok(!treeSkillsOf(p, 'kissDevil', B).includes(ultCruel), '5 段目（ブリッジ）の技は、まだ覚えない');
  ev = addTreePoints(p, 'kissDevil', { charm: 60 }, B);
  assert.deepEqual(ev.filter((e) => e.kind === 'webBridge').map((e) => e.bridge), ['charm'], 'チャームポイント × 系統 のブリッジが開く');
  ev = addTreePoints(p, 'kissDevil', { tease: 60 }, B);
  assert.deepEqual(ev.filter((e) => e.kind === 'webBridge').map((e) => e.bridge).sort(), ['cruel', 'tease'], '残りのブリッジ 2 つ');
  assert.ok(ev.some((e) => e.kind === 'treeComplete'), 'ブリッジが 3 つとも開くと、中央（完全体）');
  assert.ok(webOpenCount(p, 'kissDevil', B) >= 28, 'ゾーン 24（大 12・小 12）・ブリッジ 3・中央 1（＋開いた外周）');
  assert.equal(treeComplete(p, 'kissDevil'), true);
  assert.equal(addTreePoints(p, 'kissDevil', { charm: 30, cruel: 30, tease: 30 }, B).filter((e) => e.kind === 'treeComplete').length, 0, '完全体は一度だけ（そのあとの点は、外周 → 2 周目へ）');
  const v = treeView(p, 'kissDevil', B);
  assert.equal(v.complete, true);
  // 完全体のあとは、2 周目の進みを見せる（2026-11-28。周回は test-web-laps.mjs）
  assert.equal(v.lap, 2);
  assert.ok(v.branches.every((b) => b.nodes.length === 4) && v.bridges.length === 3 && v.bridges.every((x) => x.node && !x.open), '2 周目は、はじめから');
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
  assert.deepEqual(make({ bound: bind() }).classifyClimax(), { kind: 'bind', sub: null, deep: false });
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
  assert.deepEqual(make({ bound: bind(1, { answer: 'accept' }), density: B.deepClimax.densityAt }).classifyClimax(), { kind: 'selfAccept', sub: null, deep: true });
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
  assert.ok(wantBranch(p, 'kissDevil', B), '完全体のあとも、2 周目を伸ばしたがる（2026-11-28）');
  addTreePoints(p, 'kissDevil', { charm: 9999, cruel: 9999, tease: 9999 }, B);   // 10 周ぶん（2026-11-29）
  assert.equal(wantBranch(p, 'kissDevil', B), null, '最後の周を回り終えたら、もう伸ばさない');
  for (const b of ['charm', 'cruel', 'tease']) assert.ok(B.skillTree.want[b], b);
  assert.ok(B.skillTree.want.cruel.bind > 1 && B.skillTree.want.charm.showOff > 1 && B.skillTree.want.tease.edgeSec > 1);
}

console.log('skill tree / climax kinds: ok');

// ---- スキルウェブの全体図（2026-11-28）：系統の人数は自由。席・段の目安・陣形は、members から。ウェブは重ならない ----
{
  const L = await import('../src/data/lineages.js');
  const { WEB_SLOTS, LINEAGES, lineageOf, lineageMates, lineageSize, formationSize, LINEAGE_CORES } = L;
  const { ENEMIES } = await import('../src/data/enemies.js');
  for (const e of ENEMIES.filter((x) => !x.npcOnly)) assert.ok(lineageOf(e.id), `${e.id} に系統がある`);   // 堕ちた仲間（npcOnly。2026-12-04）は、系統を持たない
  assert.equal(WEB_SLOTS.filter((s) => s.id).length, ENEMIES.filter((e) => lineageOf(e.id)).length, 'いる子は、みんな席がある');
  assert.equal(new Set(WEB_SLOTS.filter((s) => s.id).map((s) => s.id)).size, WEB_SLOTS.filter((s) => s.id).length, '同じ子が 2 つの系統にいない');
  assert.equal(WEB_SLOTS.filter((s) => s.role === 'final').length, 0, '2026-12-05：最終ボスの空き席は、桃色の聖女で埋まった');
  assert.equal(WEB_SLOTS.find((s) => s.role === 'boss' && s.lineage === 'succubus').id, 'pinkSaint', '桃色の聖女は、サキュバスの系統のボス（最終ボス）');
  assert.equal(WEB_SLOTS.find((s) => s.role === 'boss' && s.lineage === 'school').id, 'seniorWitch', '学園の系統のボスは、魔法学園の上級生');
  assert.equal(WEB_SLOTS.find((s) => s.role === 'boss' && s.lineage === 'idol').id, 'princess');
  assert.equal(WEB_SLOTS.find((s) => s.role === 'boss' && s.lineage === 'maid').id, 'headMaid', 'メイド長は、メイドの系統のボス（2026-12-01：ステージ 4 で入った）');
  assert.equal(WEB_SLOTS.filter((s) => s.lineage === 'monster').at(-1).id, 'oldFox', '魔物娘の系統のボスは、千年の狐');
  const bunny = WEB_SLOTS.filter((s) => s.lineage === 'bunny');
  assert.equal(bunny.at(-1).id, 'casinoBunny', 'ボスは、系統の最後の席');
  assert.deepEqual(lineageMates('thiefChan'), ['hipThief', 'pirate'], 'シーフ：シーフちゃん・お尻シーフ・女海賊（2026-12-05）');
  // 人数から：段の目安・陣形
  for (const lin of Object.keys(LINEAGES)) {
    const n = lineageSize(lin);
    assert.equal(LINEAGE_CORES[lin].at.length, 4);
    assert.ok(LINEAGE_CORES[lin].at.every((a, k, arr) => !k || a > arr[k - 1]), `${lin}：段の目安が増えていく`);
    assert.equal(formationSize(lin), Math.max(2, Math.min(8, n)));
  }
  assert.ok(LINEAGE_CORES.bunny.at[0] > LINEAGE_CORES.thief.at[0], '人数の多い系統ほど、段の目安が大きい');
  // 系統に子を足す・消すと、それだけで席・段・陣形が変わる（ほかは書き直さない）
  const { WEB_WORLD, buildWebWorld } = await import('../src/ui/webWorld.js');
  const gap = (P) => { let m = Infinity; for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) m = Math.min(m, Math.hypot(P[a].x - P[b].x, P[a].y - P[b].y)); return m; };
  // 全体図：ウェブどうしが重ならない（ウェブの半径はおよそ 410）
  assert.ok(gap(WEB_WORLD.places) > 850, `ウェブの間 ${Math.round(gap(WEB_WORLD.places))}`);
  const { worldSlots } = await import('../src/battle/webWorldLayout.js');
  assert.equal(WEB_WORLD.places.length, worldSlots().length, '全体図の席＝系統の席＋系統の外の区画（召喚の子・堕ちた仲間・エロ仲間）');
  assert.ok(worldSlots().length > WEB_SLOTS.length);
  // 子を足す・消す：members を変えるだけで、席・段の目安・陣形・全体図が作り直される（ほかは書き直さない）
  const keepThief = [...LINEAGES.thief.members];
  const keepBunny = [...LINEAGES.bunny.members];
  const at0 = LINEAGE_CORES.bunny.at[0];
  LINEAGES.bunny.members.push('meltBunny', 'clingBunny', 'loveBunny', 'pleadBunny', 'nobodyYet');   // 1 つの系統に 13 人（いない ID は飛ばす）
  LINEAGES.gal.members = LINEAGES.gal.members.filter((id) => id !== 'meltBunny' && id !== 'clingBunny');
  LINEAGES.idol.members = LINEAGES.idol.members.filter((id) => id !== 'loveBunny' && id !== 'pleadBunny');
  LINEAGES.thief.members = ['hipThief'];   // 1 人だけの系統
  L.rebuildLineages();
  assert.equal(lineageSize('bunny'), keepBunny.length + 4);   // 足した 4 人ぶん増える（いない ID は数えない）。もとの人数は、子が増えるたびに変わる（2026-12-19：飴玉うさぎの飼育委員で 9 人）
  assert.equal(WEB_SLOTS.filter((s) => s.lineage === 'bunny').at(-1).id, 'casinoBunny', 'ボスは、足しても最後の席');
  assert.ok(LINEAGE_CORES.bunny.at[0] > at0, '人数が増えると、段の目安も大きく');
  assert.equal(formationSize('bunny'), 8, '陣形は 8 人まで');
  assert.equal(lineageOf('meltBunny'), 'bunny');
  const W2 = buildWebWorld();
  assert.ok(gap(W2.places) > 850, `13 人の系統でも、重ならない（${Math.round(gap(W2.places))}）`);
  assert.equal(W2.places.filter((x) => x.lineage === 'thief').length, 1);
  // もとに戻す
  LINEAGES.thief.members = keepThief;
  LINEAGES.bunny.members = keepBunny;
  LINEAGES.gal.members = ['peachGal', 'plumpGal', 'meltBunny', 'clingBunny'];
  LINEAGES.idol.members = ['nigiIdol', 'loveBunny', 'pleadBunny', 'princess'];
  L.rebuildLineages();
  assert.equal(lineageOf('meltBunny'), 'gal');
}

// ---- 中央が開くと、同じステージの子（同じ系統の子は多め）のウェブも進む ----
{
  const { Exploration } = await import('../src/dungeon/exploration.js');
  const save = createDefaultSave();
  const exp = new Exploration(B, save);
  exp.arena = null;
  exp.startFloor(1);
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  exp.combat.treeGain('kissDevil', { charm: 60, cruel: 60, tease: 60 });
  assert.equal(treeComplete(save.persistent, 'kissDevil'), true);
  const st = save.persistent.skillTrees.thiefChan;
  assert.ok(st && st.pts.charm === B.web.spreadStage && st.pts.tease === B.web.spreadStage, '同じステージのシーフちゃんにも伝わる');
  assert.ok(logs.some((l) => l.kind === 'webSpreadMany'), '伝わった先は 1 行にまとめる');
  assert.equal(save.persistent.skillTrees.kissDevil.complete, true);
}
// 小さなノード：大きなノードの間で開く。吸う量が少し増える
{
  const { minorNeed, minorOpenCount, lineageCoreLevel, treeEffects } = await import('../src/battle/skillTree.js');
  const q = createDefaultSave().persistent;
  addTreePoints(q, 'peachGal', { charm: minorNeed(0, B) - 0.5 }, B);
  assert.equal(minorOpenCount(q.skillTrees.peachGal.pts.charm, B), 0);
  const d0 = treeMul(q, 'peachGal', 'drain', B);
  addTreePoints(q, 'peachGal', { charm: 1 }, B);
  assert.equal(minorOpenCount(q.skillTrees.peachGal.pts.charm, B), 1, '大きなノード 1 と 2 の間で、小さなノード 1');
  assert.ok(treeEffects(q, 'peachGal', B).length > 0 && d0 >= 1, 'その子の技が少し伸びる');
  assert.equal(treeView(q, 'peachGal', B).branches[0].minors.filter((m) => m.got).length, 1);
  // 6 人の系統の中央：メイドの開いたノードの合計で段が開き、メイド全員の吸う量が増える
  assert.equal(lineageCoreLevel(q, 'maid', B).level, 0);
  assert.equal(lineageCoreLevel(q, 'gal', B).max, 4, '4 人の系統にも中央がある');
  const m0 = treeMul(q, 'jitoMaid', 'drain', B);
  addTreePoints(q, 'jitoMaid', { charm: 60, cruel: 60, tease: 30 }, B);
  addTreePoints(q, 'nekoMaid', { charm: 30, cruel: 30, tease: 30 }, B);   // 2026-12-19：メイドが 11 人（ハートのお手々・ぱふぱふ）になって、また上がった（tease も）   // 2026-12-18：メイドが 9 人（南京錠の地雷メイド）になって、また上がった   // 2026-12-15：メイドが 8 人になって、段の目安が上がった
  const lv = lineageCoreLevel(q, 'maid', B);
  assert.ok(lv.level >= 1, `メイドの誓い ${lv.level} 段（${lv.total}）`);
  assert.ok(treeMul(q, 'jitoMaid', 'drain', B) > m0);
}
console.log('skill web: ok');
