// File: tools/test-ideal-docs.mjs
// 体つきの見本（docs/girls/prompts/ideal/）が、いまのゲームの絵と同じ版か・頭身の決まり（2026-12-30。約 4 頭身、上限 4.4）
//   前の見本は、絵を描き直したあとも古い版のままで、だれも気づかなかった
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { faceSize } from '../src/data/faceSize.js';
import { IDEAL_CHART, IDEAL_DIR, IDEAL_REFS } from '../src/data/spriteStyle.js';
import { headsOf, idealImage, LINES } from './ideal-docs.mjs';
import { GIRLS } from './remake-docs.mjs';
import { allSpriteIds, spriteEntry } from './sprite-prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (f) => path.join(ROOT, f), raw = (f) => sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const again = '（node tools/ideal-docs.mjs で作り直す）';
// 1. 見本の絵は、いまのゲームの絵のまま。前の子の絵が残っていない
assert.deepEqual(fs.readdirSync(at(IDEAL_DIR)).sort(), [...IDEAL_REFS.map((r) => `${r.id}.png`), path.basename(IDEAL_CHART)].sort(), `見本のフォルダは、いまの子と図だけ${again}`);
await Promise.all(IDEAL_REFS.map(async (r) => {
  assert.equal(r.name, spriteEntry(r.id).d.name, `${r.id}：名前`);
  const [a, b] = await Promise.all([raw(at(r.file)), raw(await idealImage(r))]);
  assert.deepEqual([a.info.width, a.info.height], [b.info.width, b.info.height], `${r.name}：絵の大きさが、ゲームの絵とちがう${again}`);
  assert.ok(a.data.equals(b.data), `${r.name}：見本が、ゲームの絵とちがう版${again}`);
  const L = LINES[r.id]; assert.ok(L.top > L.chin && L.chin > L.waist && L.waist > L.knee && headsOf(r.id) >= 3.6 && headsOf(r.id) <= 4.1, `${r.name}：線の高さ・頭の大きすぎる子（3.6 より下）、小さすぎる子（4.1 より上）を見本にしない（${headsOf(r.id).toFixed(1)}）`);
  assert.ok(!GIRLS[r.id], `${r.name}：描き直す子を、見本にしない`);
}));
// 2. 頼む頭身は約 4。どの子も 3.7 より下（ちびキャラ）・4.4 より上にならない
const heads = allSpriteIds().filter((id) => id !== 'hero').map((id) => [id, faceSize(id).body / faceSize(id).head]);
for (const [id, h] of heads) assert.ok(h >= 3.7 && h <= 4.4, `${id}：${h.toFixed(2)} 頭身`);
const mid = heads.map((x) => x[1]).sort((a, b) => a - b)[heads.length >> 1]; assert.ok(Math.abs(mid - 4) < 0.1, `まん中の子は 4 頭身（${mid.toFixed(2)}）`);
// 3. 依頼文に、前の見本と前の頭身が残っていない
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));
for (const f of walk(at('docs/girls/prompts'))) { const t = fs.readFileSync(f, 'utf8'), m = t.match(/約 ?3\.6 ?頭身|3\.4〜3\.8|身長の約28%|身長の約30%|ideal\/(?:skirtMaid|oldFox|tamer)/); assert.ok(!m, `${path.relative(ROOT, f)}：前の決まり「${m?.[0]}」が残っている`); }
console.log(`体つきの見本：${IDEAL_REFS.map((r) => r.name).join('・')} ok`);
