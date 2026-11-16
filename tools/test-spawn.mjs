// 出現率（data/stages.js の spawnWeightsFor・spawnBalanceMuls、dungeon/generate.js）：満遍なく出る
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { spawnWeightsFor, spawnBalanceMuls } from '../src/data/stages.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { Exploration } from '../src/dungeon/exploration.js';

const all = B.dungeon.enemySpecies;
const regular = all.filter((s) => !ENEMIES_BY_ID[s].strong);
const strong = all.filter((s) => ENEMIES_BY_ID[s].strong);

// ---- まだ誰にも会っていなければ、補正は無い ----
{
  const m = spawnBalanceMuls({}, B, all);
  assert.ok(all.every((s) => m[s] === 1), 'はじめは、みな同じ');
}
// ---- 出会いの少ない子ほど出やすく、多い子ほど出にくい（同じ格の中で比べる） ----
{
  const seen = {};
  for (const s of regular) seen[s] = 20;
  for (const s of strong) seen[s] = 5;   // 強敵は上限があって少ないが、強敵どうしでは平均どおり
  seen[regular[0]] = 0;
  seen[regular[1]] = 200;
  const m = spawnBalanceMuls({ spawnSeen: seen }, B, all);
  assert.ok(m[regular[0]] > 1.5, '会っていない子は出やすい');
  assert.ok(m[regular[1]] < 0.5, '会いすぎた子は出にくい');
  assert.ok(Math.abs(m[strong[0]] - 1) < 0.05, '強敵は、強敵の平均と比べる（ふつうの子と比べて増やさない）');
  const S = B.dungeon.spawnBalance;
  assert.ok(Object.values(m).every((v) => v >= S.min && v <= S.max), '倍率は min〜max');
  // 重みに入る
  const w = spawnWeightsFor({ spawnSeen: seen }, B, 'dungeon');
  assert.ok(w[regular[0]] > w[regular[2]] && w[regular[2]] > w[regular[1]]);
}
// ---- デバッグで決めた重みは、そのまま（0 は出ない） ----
{
  const p = { spawnSeen: { [regular[0]]: 0, [regular[1]]: 999 }, debugSettings: { enemySpawnWeights: { [regular[3]]: 0 }, stageSpawnWeights: { dungeon: { [regular[1]]: 5 } } } };
  const w = spawnWeightsFor(p, B, 'dungeon');
  assert.equal(w[regular[3]], 0, '0% は出ない');
  assert.equal(w[regular[1]], 5, 'ステージごとに決めた重みは、補正しない');
}
// ---- ステージのよく出る子は ×2（ほかの子が出なくならない） ----
{
  for (const st of ['district', 'brothel']) assert.equal(B.stages[st].spawnBias.mul, 2, `${st} のよく出る子`);
}
// ---- 出会った回数を数える（階の始め。双子の相方・分身・練習は数えない） ----
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  save.currentRun.floor = 1;
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  const seen = save.persistent.spawnSeen ?? {};
  const n = Object.values(seen).reduce((a, b) => a + b, 0);
  const onFloor = exp.units.filter((u) => u.kind === 'enemy' && u.decoyOf == null && !u.pairSpawned).length;
  assert.equal(n, onFloor, '階にいる子の数だけ数えた');
  // 練習（アリーナ）では数えない
  const save2 = createDefaultSave();
  const exp2 = new Exploration(B, save2);
  exp2.arena = { enemies: ['kitten'] };
  exp2.startFloor(1);
  assert.equal(Object.keys(save2.persistent.spawnSeen ?? {}).length, 0, '練習では数えない');
}
// ---- 遊ぶうちに、ふつうの子は満遍なく出る（ばらつき 0.2 未満） ----
{
  const save = createDefaultSave();
  const seenTotal = {};
  for (let r = 0; r < 24; r++) {
    for (const st of ['dungeon', 'meadow', 'district', 'brothel']) {
      save.currentRun.stageId = st;
      save.currentRun.speciesUsed = {};
      save.currentRun.seed = (r * 977 + st.length * 31) >>> 0;
      const exp = new Exploration(B, save);
      for (let f = 1; f <= 3; f++) {
        save.currentRun.floor = f;
        exp.startFloor(f);
        for (const u of exp.units) if (u.kind === 'enemy' && u.decoyOf == null && !u.pairSpawned) seenTotal[u.speciesId] = (seenTotal[u.speciesId] ?? 0) + 1;
      }
    }
  }
  const v = regular.map((s) => seenTotal[s] ?? 0);
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const cv = Math.sqrt(v.reduce((a, x) => a + (x - mean) ** 2, 0) / v.length) / mean;
  assert.ok(cv < 0.25, `ふつうの子のばらつき ${cv.toFixed(2)}`);
  assert.ok(Math.min(...v) > 0, 'ふつうの子は、みな一度は出る');
}
console.log('spawn balance: ok');
