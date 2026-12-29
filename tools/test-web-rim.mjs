// File: tools/test-web-rim.mjs
// 2026-12-20：スキルウェブの形・尖り・縁（data/webShapes.js・data/girlWebRim.js・battle/skillTree.js・ui/webDraw.js）
//   形：子ごとに決まる・外枠は、内がわのくもの巣にかぶらない／尖り・縁：1 人 21 個・開く点・効果／習得：遠隔耳舐め魔法・金的・もみほぐしを、使えるようになる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { SHAPE_IDS, shapeRadius, shapeRot, shapeStretch, webShapeOf, RIM_MAX, MIN_F } from '../src/data/webShapes.js';
import { rimNodes, focusOf, nativeArt, learnedStyle, EDGE_SIZE, RIM_SIZE, FOCUS_NAMES } from '../src/data/girlWebRim.js';
import { addTreePoints, treeView, treeEffects, webOpenCount, WEB_NODE_TOTAL, webArts, webLearned, edgeOpen, rimOpen, treeMul, lapsDone } from '../src/battle/skillTree.js';
import { nodeRadius, edgeNeighbors } from '../src/ui/webDraw.js';
import { layoutFor, webNodeInfo } from '../src/data/webLayout.js';
import { isEarLicker } from '../src/battle/girls/stage4/earLick.js';
import { kickMethods } from '../src/battle/combatKick.js';
import { kneadMethods } from '../src/battle/combatKnead.js';
import { KICK_STYLES } from '../src/data/kickLines.js';
import { KNEAD_LINES } from '../src/data/kneadLines.js';

const GIRLS = Object.keys(SKILL_TREES).filter((id) => ENEMIES_BY_ID[id]);
const all = (n) => ({ charm: n, cruel: n, tease: n });

// ---- 形 ----
for (const s of SHAPE_IDS) {
  const rs = Array.from({ length: 360 }, (_, d) => shapeRadius(s, d));
  assert.ok(Math.max(...rs) <= RIM_MAX + 1e-6 && Math.min(...rs) >= RIM_MAX * MIN_F - 1e-6, `${s}：外枠は ${Math.round(RIM_MAX * MIN_F)}〜${RIM_MAX} のあいだ`);
  assert.ok(Math.min(...rs) > 440, `${s}：内がわのくもの巣（外周 1 ＝ 368・ブリッジ 380）に、かぶらない`);
  assert.ok(Math.abs(shapeRot(s)) <= 12, `${s}：回すのは 12 度まで`);
}
{
  const used = new Set(GIRLS.map(webShapeOf));
  assert.ok(used.size >= 10, `形は 10 種類より多く使われる（${used.size}）`);
  assert.ok(!used.has('round'), '子の一覧にいる子は、まる以外の形');
  assert.equal(webShapeOf('kissDevil'), 'heart');
  assert.equal(webShapeOf('nigiIdol'), 'star');
  assert.equal(webShapeOf('noSuchGirl'), 'round', '知らない ID は、まる');
  assert.equal(webShapeOf('kissDevil'), webShapeOf('kissDevil'), 'いつも同じ形');
}

// ---- 尖り・縁：どの子にも 21 個。効果がある。名前がかぶらない ----
for (const id of GIRLS) {
  const R = rimNodes(id);
  assert.ok(R, `${id}：尖りと縁がある`);
  assert.ok(FOCUS_NAMES[focusOf(id)], `${id}：持ち味が決まる`);
  const names = [];
  for (const z of ['charm', 'cruel', 'tease']) {
    assert.equal(R[z].edges.length, EDGE_SIZE, `${id} ${z}：尖り 3`);
    assert.equal(R[z].rims.length, RIM_SIZE, `${id} ${z}：縁 4`);
    for (const n of [...R[z].edges, ...R[z].rims]) {
      assert.ok(n.name && n.desc && n.effects.length, `${id} ${z}「${n.name}」：中身がある`);
      assert.ok(!/null|undefined|NaN/.test(n.name + n.desc), `${id} ${z}「${n.name}」：文が崩れていない（${n.desc}）`);
      for (const e of n.effects) if (e.kind === 'skillMul') assert.ok(e.skills.length, `${id} ${z}「${n.name}」：技がある`);
      names.push(n.name);
    }
    const far = R[z].rims[RIM_SIZE - 1];
    const art = { charm: 'lick', cruel: 'kick', tease: 'knead' }[z];
    if (nativeArt(id, art)) { assert.equal(far.effects[0].kind, 'art', `${id} ${z}：もとから使える子は、その技の極み`); assert.equal(far.effects[0].art, art); }
    assert.ok(![...R[z].edges, ...R[z].rims].some((n) => n.effects.some((x) => x.kind === 'learn')), `${id} ${z}：技の習得は、無い（2026-12-21）`);
  }
  assert.equal(new Set(names).size, names.length, `${id}：名前がかぶらない（${names.join('・')}）`);
}

// ---- 開く点：尖りは、輪のあいだ・縁は、外周 1 と外周 2 のあいだ。1 周は 82 点のまま ----
{
  assert.equal(WEB_NODE_TOTAL, 55);
  assert.equal(B.skillTree.stageNeed.reduce((a, b) => a + b, 0), 82, '段は変えていない');
  assert.deepEqual([0, 11.5, 23, 39].map((p) => edgeOpen(p, B)), [0, 1, 2, 3]);
  assert.deepEqual([66, 70, 74, 77, 80].map((p) => rimOpen(p, B)), [0, 1, 2, 3, 4]);
  const p = createDefaultSave().persistent;
  let ev = addTreePoints(p, 'kissDevil', all(69), B);
  assert.equal(ev.filter((e) => e.rim).length, 9, '69 点：尖り 9 つが開いた知らせ');
  ev = addTreePoints(p, 'kissDevil', all(11), B);
  assert.equal(ev.filter((e) => e.rim).length, 12, '80 点：縁 12 個');
  assert.equal(webLearned(p, 'kissDevil', 'kick', B), false, '縁の果てでも、金的は習わない（2026-12-21）');
  assert.equal(webLearned(p, 'kissDevil', 'knead', B), false);
  assert.ok(Math.abs(webArts(p, 'kissDevil', B).lick.power - 1.5) < 1e-9, '耳舐め魔法の極み：効き目 ×1.5（もとから使える子は、大きく伸びる）');
  assert.ok(Math.abs(treeMul(p, 'kissDevil', 'density', B) - 1.1 * 1.1 * 1.2) < 1e-9, '濃くする腕 2 つと、戯れの果て');
  assert.equal(webOpenCount(p, 'kissDevil', B), 55 - 3, '80 点：外周 2 の 3 つだけ、まだ');
  const v = treeView(p, 'kissDevil', B);
  assert.ok(v.branches.every((b) => b.edges.length === 3 && b.rims.length === 4 && b.edges.every((n) => n.got) && b.rims.every((n) => n.got)), '画面にも');
}

// ---- 縁を開ききっても、もとから使えない子は、技を使わない ----
{
  const p = createDefaultSave().persistent;
  const c = { p, B, ...kickMethods, ...kneadMethods };
  const e = { kind: 'enemy', speciesId: 'peachGal', hp: 10 };
  addTreePoints(p, 'peachGal', all(82), B);
  assert.equal(c.kicker(e), false, '金的は、もとから使う子だけ');
  assert.equal(c.kneader(e), false);
  assert.equal(isEarLicker(e, c), false, '耳舐め魔法は、割り当てられた子だけ（data/earLickers.js）');
  assert.equal(isEarLicker({ kind: 'enemy', speciesId: 'tongueFiend', hp: 1 }, c), true, '舌の大悪魔は、耳舐め魔法を使う（2026-12-21）');
  assert.equal(isEarLicker({ kind: 'enemy', speciesId: 'pinkBreathImp', hp: 1 }, c), true);
  // もとから使う子は、そのまま
  assert.equal(c.kicker({ kind: 'enemy', speciesId: 'soleImp', hp: 1 }), true);
}

// ---- 並び：1 人 58 個（55 ＋ 奪った力の枠 3）。縁と外周 2 は、外枠の線の上 ----
{
  const L = layoutFor('kissDevil');
  assert.equal(L.nodes.length, 58);
  assert.equal(L.shape, 'heart');
  const rim = L.nodes.filter((n) => n.onRim);
  assert.equal(rim.length, 15, '外枠の上に 15 個（縁 12・外周 2 が 3）');
  for (const n of rim) {
    const deg = (Math.atan2(n.y, n.x) * 180) / Math.PI;
    assert.ok(Math.abs(Math.hypot(n.x, n.y) - shapeRadius('heart', deg)) < 1.5, `${n.id}：外枠の線の上`);
  }
  // ノードどうしが、重ならない（2026-12-25：みんな）
  for (const id of GIRLS) {
    const N = layoutFor(id).nodes;
    for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) assert.ok(Math.hypot(N[i].x - N[j].x, N[i].y - N[j].y) > Math.max(34, nodeRadius(N[i].kind) + nodeRadius(N[j].kind) - 6), `${id}：${N[i].id} と ${N[j].id} が、近すぎない`);
  }
  for (const id of L.nodes.map((n) => n.id)) assert.ok(webNodeInfo(null, id, 'kissDevil'), `${id}：中身を引ける`);
  const p = createDefaultSave().persistent;
  addTreePoints(p, 'kissDevil', all(80), B);
  const v = treeView(p, 'kissDevil', B);
  assert.equal(webNodeInfo(v, 'cruelR3', 'kissDevil').node.name, '非情の果て');
  assert.equal(webNodeInfo(v, 'charmE0', 'kissDevil').icon, 'edge');
  assert.ok(webNodeInfo(v, 'charmE0', 'kissDevil').got);
  assert.equal(layoutFor('hero').nodes.some((n) => n.kind === 'rim' || n.kind === 'edge'), false, '勇者のウェブは、変えていない');
}

// ---- 外枠と、内がわのあいだ（2026-12-25）：内がわのくもの巣も、外枠の形に広がる。どの子も、空きすぎない・くっつかない ----
{
  for (const s of SHAPE_IDS) for (let d = 0; d < 360; d += 3) {
    const k = shapeStretch(s, d);
    assert.ok(k >= 1 - 1e-9 && k <= 1 / MIN_F + 1e-9, `${s} ${d} 度：広げる倍率 ${k.toFixed(2)}`);
    assert.ok(k * RIM_MAX * MIN_F <= shapeRadius(s, d) + 1e-6, `${s} ${d} 度：外枠を越えない`);
  }
  for (const id of GIRLS) {
    const L = layoutFor(id);
    const gaps = [];
    for (const n of L.nodes) {
      if (n.onRim || n.kind === 'center') continue;
      const gap = shapeRadius(L.shape, (Math.atan2(n.y, n.x) * 180) / Math.PI) - Math.hypot(n.x, n.y);
      assert.ok(gap > nodeRadius(n.kind) + 4, `${id}：${n.id} が、外枠に近すぎる（${gap.toFixed(0)}）`);
      if (n.kind === 'bridge' || n.kind === 'outer') gaps.push(gap);   // 内がわの、いちばん外の 6 つ
    }
    const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    assert.ok(avg < 190, `${id}（${L.shape}）：外枠とのあいだが、空きすぎない（平均 ${avg.toFixed(0)}。前は 295 の子がいた）`);
    for (const n of L.nodes) if (n.kind === 'rim' || n.kind === 'rimKey') assert.ok(edgeNeighbors(id, n.id).length, `${id}：${n.id} が、内がわと糸でつながる`);
  }
}
console.log('web rim: ok');
