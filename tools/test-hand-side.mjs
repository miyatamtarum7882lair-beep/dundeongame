// File: tools/test-hand-side.mjs
// 使う手の、左右のかたより直し（2026-12-30。src/data/handSide.js）：ステージごとに左右が同じくらい・双子は左右対称・反転するのは正面と背中のコマだけ
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COMPANIONS } from '../src/data/companions.js';
import { LEWD_ALLIES } from '../src/data/lewdAllies.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { DRAWN_HAND, MIRRORED, handOf, mirrorFrames } from '../src/data/handSide.js';

// 1. 表：いる子だけ・反転するのは、片手だけを使う子
const ids = Object.keys(DRAWN_HAND);
for (const id of ids) assert.ok(ENEMIES_BY_ID[id] || COMPANIONS[id] || LEWD_ALLIES[id] || id === 'gyousyoumaid', `${id}：いない子`);
for (const id of MIRRORED) assert.ok(DRAWN_HAND[id], `${id}：片手を使う子ではない`);

// 2. ステージごとに、左と右の数の差は 1 人まで。全体でも、ほぼ半分ずつ
const groups = Map.groupBy(ids, (id) => { const e = ENEMIES_BY_ID[id]; return !e ? '仲間' : e.summonOnly ? '召喚' : `ステージ ${e.stage}`; });
const count = (list) => { const l = list.filter((id) => handOf(id) === 'left').length; return [l, list.length - l]; };
for (const [g, list] of groups) { const [l, r] = count(list); assert.ok(Math.abs(l - r) <= 1, `${g}：左 ${l} 人・右 ${r} 人`); }
const all = count(ids);
assert.ok(Math.abs(all[0] - all[1]) <= ids.length * 0.1, `全体：左 ${all[0]} 人・右 ${all[1]} 人`);

// 3. 双子と、寝室の姉妹は、左右対称（片方が左手、もう片方が右手）
for (const [a, b] of [['twinAngel', 'twinDevil'], ['peachHorn', 'violetHorn']]) assert.deepEqual(new Set([handOf(a), handOf(b)]), new Set(['left', 'right']), `${a}・${b}：左右対称`);

// 4. 反転するコマ：正面と背中だけ。横・斜め・逃げる絵は、向きで反転するしくみがあるので、触らない
const files = fs.readdirSync(new URL('../public/assets/sprites/', import.meta.url)).filter((f) => f.endsWith('.json'));
let sheets = 0;
for (const f of files) {
  const sheetId = f.replace(/\.json$/, ''), id = sheetId.split('.')[0], { tags, frameCount } = JSON.parse(fs.readFileSync(new URL(`../public/assets/sprites/${f}`, import.meta.url), 'utf8'));
  const m = mirrorFrames(sheetId, tags);
  assert.equal(Boolean(m), MIRRORED.has(id), sheetId);
  if (!m) continue;
  sheets++;
  const has = (t) => { const r = tags[t]; return r && Array.from({ length: r.to - r.from + 1 }, (_, i) => m.has(r.from + i)); };
  for (const t of Object.keys(tags)) assert.ok(has(t).every((v) => v === !/_side$|_diag|^flee$/.test(t)), `${sheetId} ${t}：1 つの動きの中で、反転が混ざらない・横と斜めは反転しない`);
  assert.ok([...m].every((n) => n < frameCount), sheetId);
}
assert.ok(sheets >= MIRRORED.size, `反転する子の絵がある（${sheets} 枚）`);

// 5. 描くところ：反転する子の正面は、左右が返る。左を向く指定（flip）と重なったら、元に戻る。横向きは、いままでどおり
globalThis.fetch = async (url) => ({ ok: true, headers: new Map([['content-type', 'application/json']]), json: async () => JSON.parse(fs.readFileSync(new URL(`../public/${url.split('?')[0]}`, import.meta.url), 'utf8')) });
globalThis.Image = class { set src(v) { this.url = v; setTimeout(() => this.onload(), 1); } };
const { drawFrame, isMirrored, loadSpriteSheet } = await import('../src/ui/spriteSheet.js');
const flipped = (sheet, tag, flip) => { let sx = 1; drawFrame({ save() {}, restore() {}, translate() {}, scale: (x) => { sx *= x; }, transform() {}, drawImage() {}, getTransform: () => ({ a: 1, b: 0 }) }, sheet, sheet.meta.tags[tag].from, 50, 100, { flip }); return sx < 0; };
for (const [id, on] of [['twinAngel', false], ['twinDevil', true]]) {
  const sheet = await loadSpriteSheet(id);
  assert.equal(isMirrored(sheet, sheet.meta.tags.idle.from), on, `${id}：立ち姿`);
  for (const [tag, turn] of [['idle', on], ['walk_down', on], ['walk_up', on], ['charm', on], ['walk_side', false], ['bind_side', false]]) {
    assert.equal(flipped(sheet, tag, false), turn, `${id} ${tag}`);
    assert.equal(flipped(sheet, tag, true), !turn, `${id} ${tag}：左を向く`);
  }
}
console.log(`使う手の左右：左 ${all[0]} 人・右 ${all[1]} 人（反転 ${MIRRORED.size} 人・${sheets} 枚） ok`);
process.exit(0);
