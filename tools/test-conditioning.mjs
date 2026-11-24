import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { HeroConditions } from '../src/battle/conditioning.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { STAGE_FX } from '../src/battle/stageFx.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { CONDITIONS, STATUSES } from '../src/data/conditioning.js';
import { formationFor } from '../src/data/bindFormations.js';

const C = B.conditioning;
const kinds = (events) => events.map((e) => e.kind);

// 子ごとの蓄積デバフ（ゲージ）は外した（docs/debuffs.md）。ゲージを足しても何も起きない
{
  const save = createDefaultSave();
  const hc = new HeroConditions(B, () => save);
  assert.deepEqual(CONDITIONS, {}, '蓄積デバフは無い');
  assert.deepEqual(hc.gain('kissLinger', 5), [], 'ゲージは増えない');
  assert.equal(hc.boost('kissDevil', 'drain'), 1);
}

// 一時状態：付く・切れたら少しの間は再発しない・階をまたぐと消える
{
  const save = createDefaultSave();
  const hc = new HeroConditions(B, () => save);
  assert.ok(hc.addStatus('charmed', 1).some((e) => e.kind === 'statusAdd' && e.stun === 1));
  hc.tickTurn(new Set());
  assert.equal(hc.has('charmed'), false);
  assert.deepEqual(hc.addStatus('charmed', 1), [], '切れたあと、少しの間は再発しない');
  hc.addStatus('careless', 3);
  hc.addStatus('offBalance', 2);
  assert.ok(hc.backBind('hip'), '体勢崩しの間は、尻の拘束が背面になる');
  assert.equal(hc.backBind('mouth'), false);
  hc.onFloorStart();
  assert.equal(hc.has('careless'), false);
  assert.equal(hc.has('offBalance'), false);
}

// 一時状態は、10 種類以内に絞った（2026-11-24。封印は状態の欄だけ）。外した名前で付けても、まとめ先になる
{
  const { STATUS_ALIAS, statusIdOf } = await import('../src/data/conditioning.js');
  assert.ok(Object.keys(STATUSES).length <= 10, `${Object.keys(STATUSES).length} 種類`);
  for (const [from, to] of Object.entries(STATUS_ALIAS)) {
    assert.equal(STATUSES[from], undefined, `${from} は外した`);
    if (to) assert.ok(STATUSES[to], `${from} → ${to}`);
  }
  const save = createDefaultSave();
  const hc = new HeroConditions(B, () => save);
  hc.addStatus('cornered', 2);
  assert.ok(hc.has('limp') && hc.has('cornered'), '圧迫 → 骨抜き');
  assert.deepEqual(hc.addStatus('leashed', 2), [], '予備の無いものは付かない');
  assert.equal(hc.has('leashed'), false);
  assert.equal(statusIdOf('nope'), null);
}

// 台本の検査：存在する演出・SE・状態だけを参照している
for (const [skillId, stage] of Object.entries(SKILL_STAGES)) {
  const cues = [
    ...(stage.fx ?? []), ...(stage.windup ?? []),
    ...(stage.bind?.start ?? []), ...(stage.bind?.pulse ?? [])
  ];
  for (const cue of cues) assert.ok(STAGE_FX[cue.id], `${skillId}: 演出 ${cue.id} が無い`);
  // テーマ色（'$main' など）が、どの部品でも実際の色に置き換わっている
  const ctx = {
    hero: { body: { x: 0, y: 0 }, head: { x: 0, y: -50 } }, enemy: { body: { x: 64, y: 0 }, head: { x: 64, y: -50 } },
    dir: { dx: 1, dy: 0 }, def: SKILL_DEFS[skillId] ?? {}, attr: 'mouth', index: 0, count: 1, progress: 0,
    hpLoss: 0, mpLoss: 0, expLost: 0, theme: { main: '#ff0000', sub: '#00ff00', glow: '#0000ff', accent: '#ffff00' }
  };
  for (const cue of cues) {
    const json = JSON.stringify(STAGE_FX[cue.id]({ ...ctx, opts: cue }));
    assert.ok(!json.includes('"$'), `${skillId}: 演出 ${cue.id} でテーマ色が置き換わっていない`);
  }
  for (const cue of stage.se ?? []) {
    const id = cue.id === '$skill' ? SKILL_DEFS[skillId]?.se : cue.id;
    assert.ok(SE_TABLE[id], `${skillId}: SE ${id} が無い`);
  }
}
for (const [skillId, def] of Object.entries(SKILL_DEFS)) {
  assert.ok(SE_TABLE[def.se], `${skillId}: SE ${def.se} が無い`);
  if (def.windupSe) assert.ok(SE_TABLE[def.windupSe], `${skillId}: SE ${def.windupSe} が無い`);
  if (def.cond) assert.ok(CONDITIONS[def.cond.id], `${skillId}: 蓄積 ${def.cond.id} が無い`);
  const { statusIdOf: sid } = await import('../src/data/conditioning.js');
  for (const s of [def.status, def.acceptStatus]) if (s) assert.ok(STATUSES[sid(s.id)], `${skillId}: 状態 ${s.id} が無い`);   // まとめた名前でも（まとめ先に付く）
}

// 複数方向の拘束の陣形
{
  const one = formationFor(['front']);
  assert.deepEqual(one.ids, []);
  assert.equal(one.drain('mouth'), 1);
  const ears = formationFor(['left', 'right']);
  assert.deepEqual(ears.ids, ['earsBlocked']);
  assert.ok(ears.drain('mouth') > 1 && ears.drain('hip') === 1 && ears.muffle > 0);
  const sandwich = formationFor(['front', 'back', 'back']);
  assert.deepEqual(sandwich.ids, ['sandwich']);
  assert.equal(sandwich.muffle, 0);
  assert.ok(formationFor(['front', 'left', 'right']).ids.includes('surrounded'));
  const all = formationFor(['front', 'back', 'left', 'right']);
  assert.deepEqual(all.ids, ['earsBlocked', 'sandwich', 'surrounded', 'fullSurround']);
  assert.ok(all.drain('mouth') <= 2.5 && all.escape <= 2.2, '倍率には上限がある');
  assert.deepEqual(new Set(all.edges), new Set(['left', 'right', 'top', 'bottom']));
}

console.log('conditioning: all checks passed');
