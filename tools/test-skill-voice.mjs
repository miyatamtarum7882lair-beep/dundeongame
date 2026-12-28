// File: tools/test-skill-voice.mjs
// 技に重ねる音（data/skillSounds.js・core/synth/charm.js・battle/skillVoice.js）と、足りなかった音（core/synth/moments.js）
//   2026-12-29：敵の技・敵の側の音に、高さのちがう音の並び（テレレレ……）が無いことも見張る（調べ方は tools/se-notes.mjs）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { B } from '../src/data/balance.js';
import { skillSoundOf, girlBreathOf, HIT_POOLS, hitSoundOf } from '../src/data/skillSounds.js';
import { MOODS } from '../src/core/synth/charm.js';
import { MOMENT_SYNTH } from '../src/core/synth/moments.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { SE_LAYERS } from '../src/data/seLayers.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { ENEMIES } from '../src/data/enemies.js';
import { runOf } from './se-notes.mjs';

// ---- 気分と息づかい ----
const moods = new Set();
for (const id of new Set([...Object.keys(SKILL_DEFS), ...Object.keys(B.skills)])) {
  const s = skillSoundOf(id);
  assert.ok(MOODS[s.mood], `${id}：気分 ${s.mood}`);
  moods.add(s.mood);
}
assert.deepEqual([...moods].sort(), Object.keys(MOODS).sort(), 'どの気分も、使う技がある');
const breaths = [0, 0, 0];
for (const e of ENEMIES) { const b = girlBreathOf(e.id); assert.equal(b, girlBreathOf(e.id), 'いつも同じ'); breaths[b] += 1; }
assert.ok(Math.min(...breaths) >= ENEMIES.length / 6, `息づかいの偏り（${breaths}）`);

// ---- 音の ID が、表にある ----
for (const [from, pool] of Object.entries(HIT_POOLS)) { assert.ok(SE_TABLE[from], from); for (const id of pool) assert.ok(SE_TABLE[id], `当たりの音 ${id}`); }
assert.equal(hitSoundOf('kissTriple', 'kissLayer'), 'kissLayer');
for (const id of Object.keys(MOMENT_SYNTH)) assert.ok(Object.values(SE_TABLE).some((t) => t.synth === id), `${id} が、表に無い`);
// 札に付けた音（se: 'id'・se: ['id', …]）は、ぜんぶ表にある
{
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]));
  let n = 0;
  for (const f of walk('src/battle')) for (const m of fs.readFileSync(f, 'utf8').matchAll(/type: 'callout',[^\n]*? se: \[?'(\w+)'/g)) { n += 1; assert.ok(SE_TABLE[m[1]], `${f}：音 ${m[1]} が、表に無い`); }
  assert.ok(n >= 60, `音の付いた札（${n}）`);
}

// ---- 音の並び（3 音以上つづけて高さが変わる）を、敵の側に作らない ----
const show = (r) => r.notes.map((x) => Math.round(x.f)).join('→');
// 並びがあってよいのは、主人公・仲間のよい知らせと、場面の区切りだけ。新しい音をここに足すのは、敵の技・敵の側で鳴らないときだけ
const NOTES_OK = new Set([
  'stageClear', 'skillBuff', 'awakenUnlock', 'hs_levelUp', 'hs_blink', 'hs_heal', 'hs_flash', 'eventProgress', 'musicBox', 'padlockOpen', 'keyDrop', 'webRecap', 'webShatter',
  'sealBreak', 'sealTear', 'priestCast', 'snatchUse', 'contestWin', 'cageOpen', 'promiseGive', 'promiseShatter', 'uiGain', 'killBlow', 'irisOpen', 'begPlead', 'bindRelease',
  'conditionRecover', 'shopBell', 'weaponDrop'
]);
for (const id of Object.keys(SE_TABLE)) { const r = runOf(id, {}, NOTES_OK.has(id) ? 1 : 30); assert.ok(r.run < 3 || NOTES_OK.has(id), `${id}：音の並び（${show(r)}）。敵の側の音なら、息・水音・鼓動・鐘ひとつにする`); }
// 敵の技で鳴る音（当たり・予告・段階の合図・重ねる音）は、よい知らせの音も使わない
const used = new Set();
const add = (id) => { if (SE_TABLE[id]) used.add(id); };
for (const d of Object.values(SKILL_DEFS)) { add(d.se); add(d.windupSe); }
for (const pool of Object.values(HIT_POOLS)) pool.forEach(add);
for (const s of Object.values(SKILL_STAGES)) for (const q of s?.se ?? []) add(q.id);
for (const id of [...used]) for (const l of SE_LAYERS[id]?.layers ?? []) add(l[0]);
assert.ok(used.size >= 90, `技の音（${used.size}）`);
for (const id of used) { const r = runOf(id); assert.ok(r.run < 3, `技の音 ${id}：音の並び（${show(r)}）`); }
// 強さ・種類で変わる音は、どの場合も
const cases = [];
for (const m of Object.keys(MOODS)) for (const b of [0, 1, 2]) { cases.push(['skillTell', { m, b }]); for (const k of [0.2, 0.6, 1]) cases.push(['skillAura', { m, b, k }]); }
for (const k of [0, 0.5, 1]) for (const id of ['charmSink', 'drainFill', 'heroSweet', 'expDrained', 'patienceThread', 'patienceMelt', 'hpCrack', 'densityTier', 'densityThicken', 'enemyWebBloom', 'webRewrite']) cases.push([id, { k }]);
for (let step = 1; step <= 10; step++) cases.push(['enemyWebStep', { step }]);
for (const attr of ['mouth', 'hand', 'foot', 'hip', 'breast']) for (const big of [0, 1]) { cases.push(['expDrained', { attr, big }]); cases.push(['charmPose', { attr }]); }
for (const [id, p] of cases) { assert.ok(SE_TABLE[id], id); const r = runOf(id, p, 2); assert.ok(r.run < 3, `${id} ${JSON.stringify(p)}：音の並び（${show(r)}）`); }
console.log(`skill-voice: ok（技の音 ${used.size}・並びなし）`);
