// File: tools/test-skill-voice.mjs
// 2026-12-28：技のふし（data/skillSounds.js・core/synth/charm.js・battle/skillVoice.js）と、足りなかった音（core/synth/moments.js）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { B } from '../src/data/balance.js';
import { VOICE_IDS, skillSoundOf, girlTuneOf, HIT_POOLS, hitSoundOf } from '../src/data/skillSounds.js';
import { VOICE_NAMES, MOODS, FIGURES } from '../src/core/synth/charm.js';
import { MOMENT_SYNTH } from '../src/core/synth/moments.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { ENEMIES } from '../src/data/enemies.js';

assert.deepEqual([...VOICE_IDS].sort(), [...VOICE_NAMES].sort(), '音色の名前は、表と音で同じ');
const used = { voice: new Set(), mood: new Set() };
for (const id of new Set([...Object.keys(SKILL_DEFS), ...Object.keys(B.skills)])) {
  const s = skillSoundOf(id);
  assert.ok(VOICE_NAMES.includes(s.voice), `${id}：音色 ${s.voice}`);
  assert.ok(MOODS[s.mood], `${id}：気分 ${s.mood}`);
  used.voice.add(s.voice); used.mood.add(s.mood);
}
assert.ok(used.voice.size >= VOICE_NAMES.length - 1, `使われていない音色が多い（${VOICE_NAMES.filter((v) => !used.voice.has(v))}）`);
// 女の子ごとに、ふしが違う（同じ組は、少しだけ）
{
  const seen = new Map();
  for (const e of ENEMIES) { const t = girlTuneOf(e.id); assert.ok(t.fig >= 0 && t.fig < FIGURES.length && [-1, 0, 1].includes(t.reg) && t.pace >= 0 && t.pace <= 2); const k = JSON.stringify(t); seen.set(k, (seen.get(k) ?? 0) + 1); assert.deepEqual(t, girlTuneOf(e.id), 'いつも同じ'); }
  assert.ok(Math.max(...seen.values()) <= 8, 'ふしの重なり');
}
for (const [from, pool] of Object.entries(HIT_POOLS)) { assert.ok(SE_TABLE[from], from); for (const id of Array.isArray(pool) ? pool : Object.values(pool).flat()) assert.ok(SE_TABLE[id], `当たりの音 ${id}`); }
assert.ok(SE_TABLE[hitSoundOf('kissTriple', 'kissLayer')] || hitSoundOf('kissTriple', 'kissLayer') === 'kissLayer');
for (const id of Object.keys(MOMENT_SYNTH)) assert.ok(Object.values(SE_TABLE).some((t) => t.synth === id), `${id} が、表に無い`);
// 札に付けた音（se: 'id'・se: ['id', …]）は、ぜんぶ表にある
{
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]));
  let n = 0;
  for (const f of walk('src/battle')) for (const m of fs.readFileSync(f, 'utf8').matchAll(/type: 'callout',[^\n]*? se: \[?'(\w+)'/g)) { n += 1; assert.ok(SE_TABLE[m[1]], `${f}：音 ${m[1]} が、表に無い`); }
  assert.ok(n >= 60, `音の付いた札（${n}）`);
}
console.log('skill-voice: ok');
