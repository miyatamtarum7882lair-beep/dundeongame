// File: tools/test-se-motifs.mjs
// 2026-12-07：耳に刻まれる音（core/girlMotifSynth.js）・仲間の危機の音（combatCompanion.companionPerilSe）・音の足りなかった場面
//   ・新しい音が表にあり、合成音がある
//   ・捕まった・誘いに乗った・自分から負けた に、合図が重なる（data/seLayers.js）
//   ・仲間が捕まる → 遠くても聞こえる警報。深くなるほど短い間隔・果てる寸前に一度
//   ・合成音の部品は、始まる前は無音（初期値 1 のままだと、プチッと鳴る）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { SE_LAYERS } from '../src/data/seLayers.js';
import { SYNTH } from '../src/core/audio.js';
import { tone, noise, hum, bubble, vib } from '../src/core/synthParts.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

// ---- 表と合成音 ----
const NEW = ['grow', 'girlClaim', 'girlMock', 'incenseHuff', 'snareSnap', 'huntTurnback', 'girlLie', 'nurseCoo', 'hungryAwake', 'promiseGive', 'promiseShatter', 'companionPeril', 'companionSlurp'];
for (const id of NEW) {
  assert.ok(SE_TABLE[id], `表に ${id}`);
  assert.equal(typeof SYNTH[SE_TABLE[id].synth], 'function', `合成音 ${id}`);
}
assert.ok(SE_LAYERS.bind.layers.some(([id]) => id === 'girlClaim'), '捕まった瞬間に、合図');
assert.ok(SE_LAYERS.temptAccept.layers.some(([id]) => id === 'girlClaim'), '誘いに乗ると、合図');
assert.ok(SE_LAYERS.fallSting.layers.some(([id]) => id === 'girlMock'), '自分から負けると、くすくす');
for (const L of Object.values(SE_LAYERS)) for (const [id] of L.layers ?? []) assert.ok(SE_TABLE[id], `重ねる音 ${id}`);

// コードで鳴らしている音は、すべて表にある
const ids = new Set();
const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = `${d}/${f.name}`; if (f.isDirectory()) walk(p); else if (p.endsWith('.js')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/emit\('se', \{ id: '([A-Za-z0-9_]+)'/g)) ids.add(m[1]); } };
walk('src');
for (const id of ids) assert.ok(SE_TABLE[id] || id === 'kissLayer', `鳴らしている音が表にある：${id}`);

// ---- 合成音の部品：始まる前は無音 ----
{
  const gains = [];
  const param = () => { const p = { value: 1, auto: false, setValueAtTime() { p.auto = true; }, linearRampToValueAtTime() { p.auto = true; }, exponentialRampToValueAtTime() { p.auto = true; } }; return p; };
  const node = () => ({ connect: (x) => x, start() {}, stop() {}, gain: param(), frequency: param(), Q: param(), type: '' });
  const ctx = { createOscillator: node, createBufferSource: () => ({ ...node(), buffer: null, loop: false }), createBiquadFilter: node,
    createGain: () => { const g = node(); gains.push(g); return g; } };
  const rig = { ctx, out: node(), t0: 0.5, rate: 1, noiseBuffer: { duration: 1 }, sources: [], end: 0, params: {} };
  tone(rig, { f0: 440, dur: 0.1 });
  noise(rig, { dur: 0.1 });
  bubble(rig, {});
  vib(rig, { f0: 300, dur: 0.2 });
  hum(rig, { dur: 0.2, breathy: 0 });
  const env = gains.filter((g) => g.gain.auto);   // 時間で動かす音量（エンベロープ）。LFO の深さ・声の響きの配合（定数）は除く
  assert.ok(env.length >= 5 && env.every((g) => g.gain.value === 0), `エンベロープの初期値は 0（${env.map((g) => g.gain.value).join(',')}）`);
}

// ---- 仲間の危機 ----
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
  save.persistent.companions.priest.join = true;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.companionsStartRun();
  c.later = (_s, fn) => fn();
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  const se = [];
  c.on('se', (e) => se.push(e));
  return { save, exp, c, se };
}
{
  const t = setup();
  const a = t.exp.units.find((u) => u.adv?.companion === 'priest');
  assert.ok(a, '仲間がいる');
  const free = t.exp.freeNear(a.tx, a.ty);
  const e = t.exp.spawnEnemy('peachGal', free.x, free.y, 10);
  t.c.adventurerBind(e, a, { force: true });
  const caught = t.se.find((s) => s.id === 'companionPeril');
  assert.equal(caught?.params?.kind, 'caught', '捕まった瞬間、呼ぶ声');
  assert.ok(caught.maxDist > 0, '遠くても聞こえる');
  // 浅いうちは鳴らない → 深くなると鳴る
  t.se.length = 0;
  t.c.companionPerilTick(a, 0.2, 10);
  assert.ok(!t.se.some((s) => s.id === 'companionPeril'), '浅いうちは、警報なし');
  t.c.companionPerilTick(a, 0.6, 0.01);
  assert.equal(t.se.filter((s) => s.id === 'companionPeril' && s.params.kind === 'pulse').length, 1, '深くなると、すぐ警報');
  t.c.companionPerilTick(a, 0.6, 0.5);
  assert.equal(t.se.filter((s) => s.id === 'companionPeril').length, 1, '次の警報までは、間をあける');
  assert.ok(t.se.some((s) => s.id === 'companionSlurp'), '吸っている子の、ちゅるっ');
  const lo = a.adv.perilT;
  t.c.companionPerilTick(a, 0.79, 10);
  assert.ok(a.adv.perilT < lo, '深いほど、間隔が短い');
  t.se.length = 0;
  t.c.companionPerilTick(a, 0.85, 0.01);
  t.c.companionPerilTick(a, 0.9, 0.01);
  assert.equal(t.se.filter((s) => s.params?.kind === 'brink').length, 1, '果てる寸前は、一度だけ');
  // 喘ぎも、危機では大きく・遠くても聞こえる
  t.se.length = 0;
  a.adv.moanT = 0;
  t.c.companionBoundTick(a, 0.9, 0.01);
  const moan = t.se.find((s) => s.id === 'companionMoan');
  assert.ok(moan?.maxDist > 0, '危機の喘ぎは、遠くても聞こえる');
}

// ---- 誘惑して狩る：専用の音 ----
{
  const t = setup();
  t.save.currentRun.floorTheme = { id: 'huntedNight' };
  t.c.huntNightStart();
  t.c.huntSnareTrigger();
  t.c.buffs.items.find((b) => b.id === 'huntIncense').turnsLeft = 0;
  t.c.huntExpire();
  for (const id of ['incenseHuff', 'snareSnap', 'huntTurnback']) assert.ok(t.se.some((s) => s.id === id), `鳴った：${id}`);
}

console.log('se motifs ok');
