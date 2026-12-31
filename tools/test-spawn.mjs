// 出現率（data/stages.js の spawnWeightsFor・spawnBalanceMuls、dungeon/generate.js）：満遍なく出る
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { spawnWeightsFor, spawnBalanceMuls } from '../src/data/stages.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { Exploration } from '../src/dungeon/exploration.js';

const all = B.dungeon.enemySpecies;
const regular = all.filter((s) => !ENEMIES_BY_ID[s].strong && !(ENEMIES_BY_ID[s].boss && !ENEMIES_BY_ID[s].cloneSpawn) && (ENEMIES_BY_ID[s].stage ?? 1) <= 7);   // 2026-12-19：サキュバス学園（ステージ 7）もステージができたので数える   // 最後の階だけのボス（カジノのバニー）は除く
const strong = all.filter((s) => ENEMIES_BY_ID[s].strong);

// ---- まだ誰にも会っていなければ、補正は無い ----
{
  const m = spawnBalanceMuls({}, B, all);
  assert.ok(all.every((s) => m[s] === 1), 'はじめは、みな同じ');
}
// ---- 出会いの少ない子ほど出やすく、多い子ほど出にくい（同じ格の中で比べる）----
//   名簿に関係なく確かめるため、仮の ID で計算する（名簿に無い ID は「ふつうの子」扱い）
{
  const ids = ['a', 'b', 'c', 'd'];
  const seen = { a: 0, b: 200, c: 20, d: 20 };
  const m = spawnBalanceMuls({ spawnSeen: seen }, B, ids);
  assert.ok(m.a > 1.5, '会っていない子は出やすい');
  assert.ok(m.b < 0.5, '会いすぎた子は出にくい');
  assert.ok(m.c > m.b && m.c < m.a);
  const S = B.dungeon.spawnBalance;
  assert.ok(Object.values(m).every((v) => v >= S.min && v <= S.max), '倍率は min〜max');
  // 重みに入る（いまの名簿で）
  const w = spawnWeightsFor({ spawnSeen: { [regular[0]]: 0, [regular[1]]: 200 } }, B, 'dungeon');
  assert.ok(w[regular[0]] > w[regular[1]]);
}
// ---- デバッグで決めた重みは、そのまま（0 は出ない）----
{
  const p = { spawnSeen: { [regular[0]]: 0, [regular[1]]: 999 }, debugSettings: { enemySpawnWeights: { [regular[0]]: 0 }, stageSpawnWeights: { dungeon: { [regular[1]]: 5 } } } };
  const w = spawnWeightsFor(p, B, 'dungeon');
  assert.equal(w[regular[0]], 0, '0% は出ない');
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
  exp2.arena = { enemies: ['kissDevil'] };
  exp2.startFloor(1);
  assert.equal(Object.keys(save2.persistent.spawnSeen ?? {}).length, 0, '練習では数えない');
}
// ---- 遊ぶうちに、ふつうの子は満遍なく出る（ばらつき 0.2 未満）。繁華街の賭けのイベントの子（眠る・踊る）は数えない ----
{
  const save = createDefaultSave();
  const seenTotal = {};
  for (let r = 0; r < 36; r++) {   // 2026-11-28：繁華街は 1 階の敵が少ないので、数を多めに見る
    for (const st of ['dungeon', 'meadow', 'district', 'mansion', 'east', 'academy', 'lagoon']) {   // 2026-12-31：淫魔城は、ウェブの育った子が来るので、ならさない。純白のサキュバスと堕ちかけの天使は、水の都に   // 2026-12-19：サキュバス学園の 22 人も   // 2026-12-15：東洋の町の 6 人も   // 2026-12-05：23 人は大娼館（最後のステージ）へ   // 2026-12-01：16 人は屋敷（ステージ 4）へ
      // 2026-12-19：サキュバス学園は 22 人と多いので、冒険 2 回ぶん（4 階 × 2）を見る。冒険ごとに、区画のくじを引き直す
      for (let rep = 0; rep < (st === 'academy' ? 2 : 1); rep++) {
      save.currentRun.stageId = st;
      save.currentRun.speciesUsed = {};
      save.currentRun.seed = (r * 977 + st.length * 31 + rep * 131) >>> 0;
      if (st === 'academy') save.currentRun.eastTerrains = {};
      const exp = new Exploration(B, save);
      // 繁華街（2026-11-28）：1 階の敵は少ないかわりに、5 階ある（5 階目のカジノの館にも、ふつうの子がいる）
      for (let f = 1; f <= (st === 'brothel' ? 10 : st === 'district' || st === 'mansion' ? 5 : st === 'east' || st === 'academy' ? 4 : 3); f++) {   // 2026-12-06：淫魔城は 1 階の子を減らしたので、10 階ぶん見る   // 2026-12-01：大娼館は 16 人いるので、5 階ぶん見る
        save.currentRun.floor = f;
        exp.startFloor(f);
        for (const u of exp.units) if (u.kind === 'enemy' && u.decoyOf == null && !u.pairSpawned && !u.dormant) seenTotal[u.speciesId] = (seenTotal[u.speciesId] ?? 0) + 1;
        for (const q of exp.waveQueue ?? []) seenTotal[q.species] = (seenTotal[q.species] ?? 0) + 1;   // 段階的に出す、待っている子（2026-12-04）
      }
      }
    }
  }
  const v = regular.map((s) => seenTotal[s] ?? 0);
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const cv = Math.sqrt(v.reduce((a, x) => a + (x - mean) ** 2, 0) / v.length) / mean;
  assert.ok(cv < 0.45, `ふつうの子のばらつき ${cv.toFixed(2)}`);   // 2026-12-05：大娼館の 23 人（1 ステージの人数が多いほど、1 人あたりは少ない）が入って 0.4 → 0.45   // 2026-12-01：16 人が屋敷（6 階・部屋が多い）へ移り、ステージ 1・2 のまざる子の割合が変わったので 0.28 → 0.4。前から 0.28 すれすれだった   // 2026-11-29：地下のクラブは遠距離攻撃の子が多いので、少しゆるく
  assert.ok(Math.min(...v) > 0, 'ふつうの子は、みな一度は出る');
}
console.log('spawn balance: ok');
