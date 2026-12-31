// File: tools/test-stage-gate.mjs
// ステージの選び方（2026-12-30。docs/stage-select.md）：通常ステージ 7 つは、はじめから好きな順に。過半数を抜けると、淫魔城の門が開く
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { STAGES, NORMAL_STAGES, FINAL_STAGE_ID, FINAL_NEED, stageUnlocked, finalGate, gateAfterClear, gateAfterDefeat } from '../src/data/stages.js';
import { dockStages } from '../src/ui/baseDock.js';
import { guideTopics } from '../src/data/guide.js';

const P = (ids, extra = {}) => ({ stageClears: Object.fromEntries(ids.map((id) => [id, 1])), debugSettings: {}, ...extra });
const N = NORMAL_STAGES.map((s) => s.id);

// ---- 決まり ----
assert.deepEqual([N.length, FINAL_NEED, FINAL_STAGE_ID, STAGES.at(-1).id], [7, 4, 'brothel', 'brothel'], '通常 7 つ・要るのは 4 つ・最後は淫魔城');
assert.ok(FINAL_NEED * 2 > N.length && (FINAL_NEED - 1) * 2 <= N.length, '過半数');
for (const id of N) assert.ok(stageUnlocked(P([]), id), `${id}：はじめから入れる`);
// どの 4 つでも開く・3 つでは開かない（組み合わせを全部）
for (let m = 0; m < 1 << N.length; m++) {
  const ids = N.filter((_, i) => m & (1 << i)), p = P(ids), G = finalGate(p);
  assert.equal(stageUnlocked(p, FINAL_STAGE_ID), ids.length >= 4, `抜けた ${ids.join('・')}`);
  assert.deepEqual([G.n, G.left, G.total], [Math.min(4, ids.length), Math.max(0, 4 - ids.length), ids.length]);
  assert.equal(G.pips, '♥'.repeat(G.n) + '♡'.repeat(G.left));
  assert.equal(G.why === '', ids.length >= 4);
}
assert.ok(!stageUnlocked({ stageClears: { dungeon: 9 }, debugSettings: {} }, FINAL_STAGE_ID), '同じステージを何度抜けても、1 つ');
assert.ok(stageUnlocked(P([FINAL_STAGE_ID]), FINAL_STAGE_ID), '前に淫魔城を抜けた記録があれば、開いたまま');
assert.ok(stageUnlocked({ debugSettings: { allStages: true } }, FINAL_STAGE_ID), 'デバッグなら選べる');
assert.ok(stageUnlocked(P(['dungeon', 'meadow', 'district', 'mansion']), FINAL_STAGE_ID), '前の順番で屋敷まで抜けていたセーブは、そのまま淫魔城へ行ける');
assert.ok(!stageUnlocked(P(N), 'stage4') && !stageUnlocked(undefined, FINAL_STAGE_ID), '無いステージ・記録が無い');

// ---- はじめて抜けた直後の知らせ ----
assert.deepEqual([gateAfterClear(P(N.slice(0, 1)), N[0]).pips, gateAfterClear(P(N.slice(0, 1)), N[0]).opened], ['♥♡♡♡', false]);
assert.equal(gateAfterClear(P(N.slice(0, 4)), N[3]).opened, true, '4 つ目で開く');
assert.equal(gateAfterClear(P(N.slice(0, 5)), N[4]), null, '5 つ目からは、もう開いている');
assert.equal(gateAfterClear(P([FINAL_STAGE_ID]), FINAL_STAGE_ID), null);
assert.equal(gateAfterClear(P([N[0], FINAL_STAGE_ID]), N[0]), null, '前に淫魔城を抜けていれば、出さない');

// ---- 出撃の小窓 ----
{
  const p = P(N.slice(0, 2));
  const list = dockStages((id) => stageUnlocked(p, id), (id) => (p.stageClears[id] ?? 0) > 0, finalGate(p));
  const last = list.at(-1);
  assert.deepEqual([last.id, last.open, last.pips, last.why], [FINAL_STAGE_ID, false, 'クリア ♥♥♡♡\n負け 0 / 10', 'あと 2 つクリア、または 10 回負けると開く']);
  assert.ok(list.slice(0, -1).every((s) => s.open && !s.why && !s.pips && s.color), 'ほかは、どれも開いている');
}

// ---- 拠点の門：淫魔城は、着く場所のまん前のすぐ右。ハートの数・開いたか ----
const camp = (persistent) => {
  const save = createDefaultSave();
  Object.assign(save.persistent, persistent);
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  exp.startBase();
  return exp;
};
for (const [ids, lit, open] of [[[], 0, false], [N.slice(0, 3), 3, false], [N.slice(3), 4, true], [N, 4, true]]) {
  const exp = camp({ stageClears: P(ids).stageClears, lastStageId: open ? FINAL_STAGE_ID : 'dungeon' });
  const gates = exp.map.camp.fixtures.filter((f) => f.kind === 'door' && !f.retry);
  const last = gates.filter((f) => f.final);
  assert.deepEqual([gates.length, last.length, last[0].stageId], [8, 1, FINAL_STAGE_ID]);
  assert.deepEqual([last[0].lit, last[0].need, last[0].open], [lit, 4, open], `抜けた数 ${ids.length}`);
  assert.ok(last[0].x > exp.hero.tx && last[0].x - exp.hero.tx <= 3, '着いた所から、いつも見える');
  assert.deepEqual(gates.filter((f) => !f.final).sort((a, b) => a.x - b.x).map((f) => f.stageId), N, 'ほかの門は、表の順に並ぶ');
  assert.ok(gates.filter((f) => !f.final).every((f) => f.open), 'ほかの門は、全部開いている');
  const retry = exp.map.camp.fixtures.find((f) => f.retry);
  assert.ok(retry && !retry.final, 'もう一度の門は、ふつうの大きさ（うしろを隠さない）');
}

// ---- 抜けたとき：冒険の終わりから、記録と門まで ----
{
  const save = createDefaultSave();
  save.persistent.stageClears = P(N.slice(0, 3)).stageClears;
  freshDreamHero(save);
  save.currentRun.stageId = N[6];
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  const got = [];
  exp.on('stageClear', (e) => got.push(gateAfterClear(save.persistent, e.stageId)?.opened));
  exp.on('awaken', () => got.push('目を覚ました'));
  exp.clearDungeon();
  assert.deepEqual(got, [true], '4 つ目を抜けた瞬間に開く。目を覚ますのは、淫魔城だけ');
}

// ---- 画面の文：番号・エクストラは出さない。数は決まりから ----
{
  const save = createDefaultSave(), p = save.persistent;
  p.stats.defeatCount = B.finalGate.defeats - 1;
  assert.equal(finalGate(p).defeatLeft, 1);
  assert.equal(finalGate(p).by, null);
  assert.ok(!stageUnlocked(p, FINAL_STAGE_ID));
  const exp = new Exploration(B, save);
  freshDreamHero(save);
  exp.startFloor(1);
  const c = exp.combat;
  let recap;
  c.on('defeatRecap', (info) => { recap = info; });
  p.rp = 300;
  save.currentRun.gold = 150;
  c.defeated = { raceId: 'peachGal', skillId: 'nekoLick' };
  c.finalizeDefeat(() => exp.cashOutGold('defeat'));
  assert.equal(recap.rpGain, p.rp - 300);
  assert.ok(recap.rpGain >= 150 / B.pickups.goldPerRp + B.baseCamp.rpOnDefeat.base);
  assert.equal(p.stats.defeatCount, 10);
  assert.equal(finalGate(p).by, 'defeat');
  assert.ok(gateAfterDefeat(p).opened && stageUnlocked(p, FINAL_STAGE_ID));
  p.stats.defeatCount++;
  assert.equal(gateAfterDefeat(p), null);
  assert.equal(gateAfterClear(p, N[0]), null);
  const events = [];
  for (const key of ['awaken', 'dreamGoesOn']) exp.on(key, (e) => events.push([key, e.count]));
  const clear = (id) => { save.currentRun.stageId = id; exp.clearDungeon(); };
  clear(FINAL_STAGE_ID);
  assert.deepEqual(events, [['dreamGoesOn', 1]]);
  for (const id of N.slice(0, 4)) clear(id);
  assert.equal(finalGate(p).by, 'clear');
  assert.equal(gateAfterClear(p, N[3]), null, '開いた知らせを繰り返さない');
  clear(FINAL_STAGE_ID);
  assert.deepEqual(events, [['dreamGoesOn', 1], ['awaken', 1]]);
  assert.deepEqual([p.awakenings, p.dreamLoops], [1, 1]);
}

const guide = guideTopics(B).flatMap((t) => [t.q, ...t.a]).join('\n');
assert.match(guide, /4 つクリアすると、淫魔城の門が開く/);
assert.ok(!/ステージ ?\d|エクストラ/.test(guide), '遊び方に、番号が残っていない');
for (const s of STAGES) assert.ok(!/ステージ ?\d|エクストラ/.test(`${s.name}${s.short}${s.desc}`), s.id);
console.log('test-stage-gate: ok');
process.exit(0);
