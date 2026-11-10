// File: tools/build-enemy-profiles.mjs
// 敵の性格（mdungeon_pack/enemies/*.yaml と追加18体の concept.yaml）から、src/data/enemyProfiles.js を作る。
//   node tools/build-enemy-profiles.mjs
// 読むのは personality（archetype・traits・speech の firstPerson / heroCall / tone）と concept だけ。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = [];
const pack = path.join(root, 'mdungeon_pack', 'enemies');
if (fs.existsSync(pack)) for (const f of fs.readdirSync(pack)) if (f.endsWith('.yaml')) files.push(path.join(pack, f));
const extra = path.join(root, 'M_dangeon_additional_18_enemies_merchant', 'M_dangeon_additional', 'additional_enemies');
if (fs.existsSync(extra)) for (const d of fs.readdirSync(extra)) {
  const f = path.join(extra, d, 'concept.yaml');
  if (fs.existsSync(f)) files.push(f);
}

const unq = (v) => v.trim().replace(/^["'「]+|["'」]+$/g, '').trim();

// とても小さな読み取り（必要な項目だけ。インデントで親子を見る）
function readProfile(text) {
  const lines = text.split(/\r?\n/);
  const out = { id: null, concept: '', archetype: '', traits: [], firstPerson: '', heroCall: '', tone: '' };
  let inPersonality = false;
  let inTraits = false;
  for (const raw of lines) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const indent = raw.match(/^ */)[0].length;
    const line = raw.trim();
    if (indent === 0) {
      inPersonality = line.startsWith('personality:');
      inTraits = false;
      const m = line.match(/^(id|concept):\s*(.+)$/);
      if (m) out[m[1]] = unq(m[2]);
      continue;
    }
    if (!inPersonality) continue;
    if (inTraits) {
      if (line.startsWith('- ') && indent >= 2) { out.traits.push(unq(line.slice(2))); continue; }
      inTraits = false;
    }
    let m;
    if ((m = line.match(/^archetype:\s*(.+)$/))) out.archetype = unq(m[1]);
    else if (line === 'traits:') inTraits = true;
    else if ((m = line.match(/^firstPerson:\s*(.+)$/))) out.firstPerson = unq(m[1]);
    else if ((m = line.match(/^heroCall:\s*(.+)$/))) out.heroCall = unq(m[1]);
    else if ((m = line.match(/^tone:\s*(.+)$/))) out.tone = unq(m[1]);
  }
  return out;
}

const profiles = {};
for (const f of files) {
  const p = readProfile(fs.readFileSync(f, 'utf8'));
  if (!p.id || (!p.archetype && !p.traits.length)) continue;
  const { id, ...rest } = p;
  profiles[id] = rest;
}
const ids = Object.keys(profiles).sort();
const body = ids.map((id) => `  ${id}: ${JSON.stringify(profiles[id])}`).join(',\n');
const out = `// File: src/data/enemyProfiles.js
// 敵の性格（自動生成：node tools/build-enemy-profiles.mjs）。元は mdungeon_pack/enemies/*.yaml と追加18体の concept.yaml。
// { concept, archetype, traits[], firstPerson, heroCall, tone }
export const ENEMY_PROFILES = {
${body}
};
`;
fs.writeFileSync(path.join(root, 'src', 'data', 'enemyProfiles.js'), out);
console.log(`${ids.length} profiles`);
