// File: tools/test-climax-flows.mjs
// 2026-11-22：技で果てる流れの型（data/climaxFlows.js）。踏みつけ拍子（あしうら小悪魔）・寸止め往復（見習いサキュバス）・数える（にぎにぎアイドル）
//   ・段ごとに経験値が濃くなる（飛ばした段も、絶頂の前に濃くなる）
//   ・絶頂の吸い上げは短く（×climaxMul）、1 秒あたりは濃く
//   ・画面：段ごとに onBeat、拍に合わせて吸われる音、数える数字、止める段は鼓動
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { FLOW_TYPES, FLOW_LINES, FLOW_FRIENDS, flowFor } from '../src/data/climaxFlows.js';
import { ENEMY_SYNTH } from '../src/core/enemySynth.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { SoloSceneView } from '../src/ui/soloSceneView.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, startLevel: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero };
}

// ---- 型と台詞がそろっている（段と同じ数） ----
const GIRLS = { soleImp: 'stomp', traineeSuccubus: 'edgeLoop', nigiIdol: 'count', thighBunny: 'squeeze', princess: 'permit',
  bustOnee: 'lull', hipOnee: 'press', hipThief: 'sudden', sexyBunny: 'show', nekoMaid: 'whim' };
for (const [id, type] of Object.entries(GIRLS)) {
  assert.equal(B.girls[id].flow, type, `${id} の型`);
  assert.equal(FLOW_LINES[id].beats.length, FLOW_TYPES[type].beats.length, `${id}：台詞は段と同じ数`);
  const f = flowFor(id, B);
  assert.ok(f && f.steps.every((s) => s.kind === 'tease' && s.text && s.sec > 0), `${id}：段`);
  // 濃くしていく段のほうが長い（絶頂から最後のドレインまでより）
  const build = B.solo.sceneSec.see + f.steps.reduce((a, s) => a + s.sec, 0);
  assert.ok(build >= 12, `${id}：濃くしていく段 ${build.toFixed(1)} 秒`);
  assert.ok(f.steps.some((s) => s.hold), `${id}：止めて焦らす段がある`);
}
assert.ok(FLOW_TYPES.edgeLoop.beats.filter((b) => b.hold).length === 3, '寸止め往復：3 回止める');
assert.ok(FLOW_TYPES.count.beats.some((b) => b.back), '数える：途中で数を戻す');
assert.ok(FLOW_TYPES.stomp.beats.every((b, i, a) => !i || b.hold || (b.taps / b.sec) > (a[i - 1].taps / a[i - 1].sec)), '踏みつけ拍子：拍が、だんだん速くなる');
assert.equal(flowFor('kissDevil', B), null, '型の無い子は、いままでどおり');
assert.equal(flowFor('thighBunny', B).steps[0].tapAttr, 'thigh', 'むちももバニーの拍は、太ももの音');
// 加勢の相手は、どちらも仲がいい（片思いにしない）
for (const [lead, fr] of Object.entries(FLOW_FRIENDS)) for (const f of Object.keys(fr)) assert.ok(FLOW_FRIENDS[f]?.[lead], `${lead} と ${f}`);

// ---- シーン：段ごとに濃くなる ----
for (const id of Object.keys(GIRLS)) {
  const t = setup();
  const e = t.exp.spawnEnemy(id, t.hero.tx + 1, t.hero.ty, 30);
  const shown = [];
  t.c.on('soloScene', (info) => shown.push(info));
  t.save.currentRun.expDensity = 100;
  assert.ok(t.c.startSoloScene([e], { skillId: null, kind: 'skill' }));
  const info = shown[0];
  assert.ok(info.steps?.length >= FLOW_TYPES[GIRLS[id]].beats.length, '流れの段が画面へ');
  assert.equal(info.lines.see, FLOW_LINES[id].see, 'その子の台詞');
  assert.ok(info.lines.drain?.length >= 3, '絶頂の最中の言葉責めは、その子のもの');
  const d0 = t.c.expDensity();
  const r1 = t.c.soloFlowBeat(0);
  assert.ok(r1.gain > 0 && t.c.expDensity() > d0, `1 段目で濃くなる（+${Math.round(r1.gain)}）`);
  assert.equal(t.c.soloFlowBeat(0), null, '同じ段では、二度は濃くならない');
  const d1 = t.c.expDensity();
  // 残りの段を飛ばして絶頂しても、濃くしてから
  assert.ok(t.c.soloPeak());
  assert.ok(t.c.expDensity() > d1 || t.c.climaxPool?.start > d1, '飛ばした段の分も、濃くなった');
  const total = FLOW_TYPES[GIRLS[id]].beats.reduce((a, b) => a + (b.dens ?? 0), 0) * B.expDensity.hitGain;
  assert.ok(t.c.climaxPool.start >= d0 + total * 0.9, `段の合計（技 ${Math.round(total / B.expDensity.hitGain)} 回分）`);
  assert.ok(t.c.climax.duration >= B.solo.flow.minSec, `絶頂は、短くても ${B.solo.flow.minSec} 秒（${t.c.climax.duration} 秒）`);
}

// ---- 型の無い子：いままでの長さ ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.on('soloScene', () => {});
  assert.ok(t.c.startSoloScene([e], { skillId: null, kind: 'skill' }));
  assert.equal(t.c.solo.flow, null);
  t.c.soloPeak();
  assert.ok(t.c.climax.duration >= B.climax.drainSec, 'いままでどおりの長さ');
}

// ---- 絶頂の長さ：何度も果てて長くなったら、短くする（下限 minSec）。吸う量は 1 秒あたりで補う ----
{
  const t = setup();
  t.save.persistent.stats = t.save.persistent.stats ?? {};
  const e = t.exp.spawnEnemy('soleImp', t.hero.tx + 1, t.hero.ty, 30);
  t.c.on('soloScene', () => {});
  t.c.climax.getCount = () => 5;   // 5 回果てたあと：ふつうなら 15 秒
  assert.ok(t.c.startSoloScene([e], { skillId: null, kind: 'skill' }));
  t.c.soloPeak();
  assert.ok(t.c.climax.duration < 15 && t.c.climax.duration >= B.solo.flow.minSec, `短くなる（${t.c.climax.duration} 秒）`);
  assert.ok(t.c.solo.flow.fm < 1 && t.c.solo.flow.fm > 0.4, `1 秒あたりを ×${(1 / t.c.solo.flow.fm).toFixed(2)}`);
}

// ---- 加勢（まれ）：仲のいい子がそばにいると、最後の段の前に加わる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('sexyBunny', t.hero.tx + 1, t.hero.ty, 30);
  const fr = t.exp.spawnEnemy('thighBunny', t.hero.tx + 4, t.hero.ty, 30);
  const shown = [];
  t.c.on('soloScene', (info) => shown.push(info));
  const r = Math.random;
  Math.random = () => 0;
  try { assert.ok(t.c.startSoloScene([e], { skillId: null, kind: 'skill' })); } finally { Math.random = r; }
  const steps = shown[0].steps;
  const a = steps.findIndex((s) => s.assist);
  assert.equal(a, steps.length - 2, '最後の段の前に、加勢');
  assert.equal(steps[a].speaker, fr.name, '話すのは、加勢した子');
  assert.ok(steps[a].text.includes('せんぱい'), '主役を立てる台詞');
  assert.ok(Math.max(Math.abs(fr.tx - t.hero.tx), Math.abs(fr.ty - t.hero.ty)) <= 1, '駆け寄ってくる');
  assert.deepEqual(steps.map((s) => s.flowIndex), steps.map((_, i) => i), '段の番号');
  // 確率が外れれば、来ない
  const t2 = setup();
  const e2 = t2.exp.spawnEnemy('sexyBunny', t2.hero.tx + 1, t2.hero.ty, 30);
  t2.exp.spawnEnemy('thighBunny', t2.hero.tx + 3, t2.hero.ty, 30);
  const shown2 = [];
  t2.c.on('soloScene', (info) => shown2.push(info));
  Math.random = () => 0.99;
  try { t2.c.startSoloScene([e2], { skillId: null, kind: 'skill' }); } finally { Math.random = r; }
  assert.ok(!shown2[0].steps.some((s) => s.assist), 'ふだんは、その子ひとり');
}

// ---- 数える音：どくん、どくん（数が減るほど、強く速く） ----
{
  assert.ok(SE_TABLE.countHeart && ENEMY_SYNTH.countHeart);
  const bad = [];
  const param = () => ({ value: 0, setValueAtTime(v) { if (!(v > 0)) bad.push(v); }, linearRampToValueAtTime(v) { if (!(v >= 0)) bad.push(v); }, exponentialRampToValueAtTime(v) { if (!(v > 0)) bad.push(v); } });
  const node = () => ({ connect: (x) => x, start() {}, stop() {}, frequency: param(), gain: param(), Q: param(), type: '' });
  for (const n of [10, 5, 1, 0]) for (const back of [false, true]) {
    const rig = { ctx: { createOscillator: node, createGain: node, createBiquadFilter: node, createBufferSource: node }, out: node(), t0: 0, rate: 1, sources: [], end: 0, noiseBuffer: {}, params: { n, back } };
    ENEMY_SYNTH.countHeart(rig);
    assert.ok(rig.sources.length >= 8);
  }
  assert.deepEqual(bad, [], '音の数値が正しい');
}

// ---- 画面：段ごとに onBeat、拍に合わせて鳴る、数える ----
function runView(id) {
  const se = [];
  const beats = [];
  const view = new SoloSceneView({
    B, loadPortrait: () => Promise.resolve(null), onPeak: () => {}, onEnd: () => {},
    playSE: (sid, o) => se.push({ sid, o }), onBeat: (i) => { beats.push(i); return { gain: 20, mul: 3 }; }
  });
  const f = flowFor(id, B);
  view.show({ units: [{ speciesId: id, name: id }], kind: 'skill', attr: B.girls[id] ? (id === 'nigiIdol' || id === 'traineeSuccubus' ? 'hand' : 'foot') : 'foot',
    lines: { ...f.lines, drain: ['♡'] }, steps: f.steps, theme: null });
  const counts = [];
  for (let i = 0; i < 2400 && view.cur?.steps[view.cur.index]?.kind !== 'peak'; i++) {
    view.update(1 / 60);
    const c = view.cur;
    if (c?.sfx?.count && counts.at(-1) !== c.sfx.text) counts.push(c.sfx.text);
  }
  return { se, beats, counts, view, f };
}
{
  const r = runView('soleImp');
  assert.deepEqual(r.beats, [0, 1, 2, 3, 4], '段ごとに、濃くなる');
  const taps = FLOW_TYPES.stomp.beats.reduce((a, b) => a + (b.taps ?? 0), 0);
  assert.equal(r.se.filter((x) => x.sid === 'expSquish').length, taps, `拍に合わせて、吸われる音（${taps} 回）`);
  assert.ok(r.se.filter((x) => x.sid === 'expSquish').every((x) => x.o.params.attr === 'foot'), '足の音（ドチュッ）');
  assert.equal(r.view.cur.steps[r.view.cur.index].kind, 'peak', '段が終わったら、絶頂へ');
}
{
  const r = runView('nigiIdol');
  assert.ok(r.counts[0] === '10' && r.counts.includes('1'), `数える（${r.counts.join('・')}）`);
  assert.ok(r.counts.some((x) => x.startsWith('10♡')), '途中で、数を戻す');
  assert.ok(r.se.filter((x) => x.sid === 'countHeart').length >= 15, '数えるたびに、どくん');
}
{
  const r = runView('traineeSuccubus');
  assert.ok(r.se.filter((x) => x.sid === 'lowMpHeartbeat').length >= 9, '止めているあいだ、鼓動');
  assert.equal(r.beats.length, 6);
}
for (const id of Object.keys(GIRLS)) {
  const r = runView(id);
  assert.equal(r.beats.length, r.f.steps.length, `${id}：どの段も通る`);
  assert.equal(r.view.cur.steps[r.view.cur.index].kind, 'peak', `${id}：絶頂へ`);
}
console.log('climax flows: ok');
