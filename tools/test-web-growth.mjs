// File: tools/test-web-growth.mjs
// 2026-12-31：女の子のウェブの育ち方。「果て方が、育ち方を決める」ように、果てさせた点が主役で、こぼれを拾う点は脇役（docs/skill-web.md 1 章「育ち方」）。
//   前は、拾う点が 5〜8 割・果て方が 4% ほどで、1 回の冒険で何周も進んでいた
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_TREES, BRANCH_IDS } from '../src/data/skillTrees.js';
import { climaxPoints, lapStart, lapsDone, branchStage } from '../src/battle/skillTree.js';
import { plainFloor } from './testFixtures.mjs';

const LAP = lapStart(2, B) * BRANCH_IDS.length;   // 1 周ぶんの点（3 ゾーンの合計）
const sum = (o) => Object.values(o ?? {}).reduce((a, b) => a + (b > 0 ? b : 0), 0);
/** 1 回の絶頂で、その子に入る点（climaxKind.js と同じ組み立て：果て方 × climaxMul ＋ climaxBonus） */
const gain = (id, kind, deep) => { const pts = climaxPoints(id, kind, deep, B); for (const k of Object.keys(pts)) pts[k] *= B.web.climaxMul; for (const [k, n] of Object.entries(B.web.climaxBonus)) pts[k] = (pts[k] ?? 0) + n; return pts; };

// ---- 1 回の絶頂：1 周目の 1 割は進む。1 回で 1 周を終えることは無い ----
for (const id of Object.keys(SKILL_TREES)) for (const kind of Object.keys(B.climaxKinds)) {
  if (!sum(B.climaxKinds[kind].points)) continue;
  const low = sum(gain(id, kind, false)), high = sum(gain(id, kind, true));
  assert.ok(low >= LAP * 0.1, `${id}・${kind}：1 回の絶頂で、1 周目の 1 割は進む（${low} / ${LAP}）`);
  assert.ok(high < LAP * 0.75, `${id}・${kind}：深い絶頂でも、1 回で 1 周の 4 分の 3 には届かない（${high} / ${LAP}）`);
}

// ---- 果て方が、ゾーンを決める：いちばん伸びるゾーンに、入る点の半分より多く ----
for (const kind of ['bind', 'gaze', 'burst', 'edgeBreak', 'selfAccept']) {
  const pts = gain('hornNun', kind, false), top = Math.max(...Object.values(pts));
  assert.ok(top > sum(pts) * 0.5, `${kind}：主なゾーンに、半分より多く入る（${JSON.stringify(pts)}）`);
}

// ---- こぼれを拾う：経験値の 1 粒は、絶頂 1 回の 1 割より、ずっと小さい。力の札は、大きい ----
const pick = B.girls.soleImp.spill.pick;
assert.ok(sum(pick.points) * 10 <= sum(gain('hornNun', 'bind', false)), `1 粒 ${sum(pick.points)} 点は、絶頂 1 回の 1 割まで`);
assert.ok(sum(pick.webPoints) >= 20 * sum(pick.points), '力の札は、粒とは桁が違う');

// ---- 実際の戦闘で：拘束で果てさせた子は、系統のゾーンから育つ。となりで見ていた子は、育たない ----
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  plainFloor(exp);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat, h = exp.hero;
  const e = exp.spawnEnemy('hornNun', h.tx + 1, h.ty, 30), other = exp.spawnEnemy('kissBunny', h.tx - 1, h.ty, 30);
  c.climaxBinders = () => [{ unit: e, attr: 'foot' }];
  c.climaxKindMatches = () => ['bind'];
  c.climaxKindStart();
  const p = save.persistent, pts = p.skillTrees.hornNun.pts;
  assert.ok(pts.cruel > pts.charm && pts.cruel > pts.tease, `系統のゾーンが、いちばん伸びる（${JSON.stringify(pts)}）`);
  assert.ok(branchStage(p, 'hornNun', 'cruel', B) >= 2, '1 回で、ノードがいくつも開く');
  assert.equal(lapsDone(p, 'hornNun', B), 0, '1 回では、1 周を終えない');
  assert.ok(!sum(p.skillTrees[other.speciesId]?.pts), '見ていただけの子には、入らない');
}

console.log('test-web-growth: ok');
