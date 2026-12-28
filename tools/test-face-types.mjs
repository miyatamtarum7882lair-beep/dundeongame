// File: tools/test-face-types.mjs
// 性格の型と表情（src/data/faceTypes.js。2026-12-28）の決まり。依頼文だけに効く
//   描き直す子は全員、型が決まっている／同じ顔の子がいない／前の表情の文が残っていない／見下ろす・頬の赤みを書かない／表が、いまのデータと同じ
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FACE_OF, FACE_TYPES, bindFaceLine, faceLines, faceOf } from '../src/data/faceTypes.js';
import { LASH_COLOR, LASH_MAX, PORTRAIT_EYES, lashLines } from '../src/data/portraitLooks.js';
import { allSpriteIds, faceTable, needsRedraw, promptMotions, spriteEntry, spritePrompt, spriteStyle2Prompt } from './sprite-prompts.mjs';
import { bindPrompt, isBindPack } from './sprite-pack.mjs';
import { posePrompt } from './idle-pose-docs.mjs';
import { motionsFor } from '../src/data/motions.js';

const ids = Object.keys(FACE_OF);
assert.deepEqual([...ids].sort(), allSpriteIds().filter(needsRedraw).sort(), '描き直す子は全員、性格の型が決まっている');
assert.equal(Object.keys(FACE_TYPES).length, 11, '型は 11（利用者が決めた）');
for (const t of Object.keys(FACE_TYPES)) assert.ok(ids.some((id) => FACE_OF[id][0] === t), `${t}：使う子がいる`);
assert.equal(FACE_OF.thiefChan[0], 'tease', 'シーフちゃんは、甘サドの顔（からかい好き）');

// 言葉の決まり・同じ顔の子がいない
const BAD = /見下|にらんで|にらむ目|つり眉|頬|赤らめ|undefined|。。|、。|。$/;
for (const [k, t] of Object.entries(FACE_TYPES)) for (const w of ['label', 'of', 'eyes', 'brows', 'mouth']) assert.ok(t[w] && !BAD.test(t[w]), `${k} ${w}：${t[w]}`);
const owns = new Map();
for (const id of ids) {
  const f = faceOf(id), [, , , over = {}] = FACE_OF[id];
  for (const w of ['nature', 'own', 'eyes', 'brows', 'mouth']) assert.ok(f[w] && !BAD.test(f[w]), `${id} ${w}：${f[w]}`);
  assert.ok(Object.keys(over).every((k) => ['eyes', 'brows', 'mouth', 'hide'].includes(k)), `${id}：項目の名前`);
  assert.ok(!owns.has(f.own), `くせが同じ（${owns.get(f.own)}・${id}：${f.own}）`); owns.set(f.own, id);
}
// 目の形の表には、開きぐあい・気分を書かない（型の文とぶつかる）
for (const [id, [shape, , mark]] of Object.entries(PORTRAIT_EYES)) assert.ok(!/まぶたを(少し)?下ろし|細め|見開|開いた|うるんだ|とろん|笑う|笑み|伏し目|横目|流し目|困り眉|涙|汗/.test(shape + mark), `${id}：目の形は、形だけ（${shape}／${mark}）`);

// 依頼文
for (const id of ids) {
  const lines = faceLines(id), f = faceOf(id);
  for (const mid of promptMotions(id)) {
    const p = spritePrompt(id, mid);
    assert.ok(lines.every((l) => p.includes(l)), `${id} ${mid}：この子の表情`);
    assert.ok(!/この子だけの表情|目つき:|どこか切なげで甘い顔にする|誘う・からかう・甘える・とろける|口を少し開けた形がいちばん|半分まぶたを下ろした、とろんとした目。眉は下げて/.test(p), `${id} ${mid}：前の表情の文が残っていない`);
  }
  for (const mid of motionsFor(id).filter(isBindPack)) if (mid !== 'bound') assert.ok(bindPrompt(id, mid).includes(bindFaceLine(id)), `${id} ${mid}：拘束の表情`);
  assert.ok(posePrompt(id, 'cute').includes(`眉は、${f.brows}`), `${id}：かわいいポーズでも、眉はこの子らしく`);
}
for (const id of allSpriteIds().filter((x) => !FACE_OF[x])) { assert.equal(faceOf(id), null); assert.ok(!spritePrompt(id, 'idle').includes('この子の表情（性格に合わせる'), `${spriteEntry(id).d.name}：型が無い子は、前のまま`); }
// かくれている所は、描かせない
for (const [id, w] of [['maskedNun', '口'], ['pressChemist', '口'], ['fallenDancer', '口'], ['veilDancer', '口'], ['throneHips', '目']]) assert.ok(faceLines(id).some((l) => l.startsWith(`  ・${w}: `) && l.includes('隠れる（描かない）')), `${id}：${w}は隠れている`);

// まつ毛に色のある子（2026-12-29。利用者：個性が出る。人数は少なめ）
const lash = Object.entries(LASH_COLOR), rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
assert.ok(lash.length >= 1 && lash.length <= LASH_MAX && LASH_MAX <= 6, 'まつ毛に色のある子は、少しだけ');
assert.equal(new Set(lash.map(([, c]) => c.name)).size, lash.length, '同じ色の子を作らない');
for (const [id, c] of lash) {
  assert.ok(FACE_OF[id] && !/隠れ/.test(PORTRAIT_EYES[id]?.[0] ?? ''), `${id}：両目が見える、これから描く子`);
  for (const [r, g, b] of [rgb(c.color), rgb(c.deep)]) assert.ok(!(g > r * 1.35 && g > b * 1.35) && !(r > 200 && g < 70 && b > 200), `${id}：髪の緑・背景のマゼンタとまぎれない`);
  assert.ok(rgb(c.deep).reduce((a, v) => a + v) < rgb(c.color).reduce((a, v) => a + v) - 120, `${id}：下のふちは、はっきり濃い（目の形がぼやけない）`);
  const [line] = lashLines(id);
  for (const mid of promptMotions(id)) assert.ok(spritePrompt(id, mid).includes(line), `${id} ${mid}：まつ毛の色`);
  for (const p of [posePrompt(id, 'stand_dirs'), posePrompt(id, 'cute'), spriteStyle2Prompt(id), ...motionsFor(id).filter(isBindPack).filter((m) => m !== 'bound').map((m) => bindPrompt(id, m))]) assert.ok(p.includes(line), `${id}：どの依頼文にも、まつ毛の色`);
}
for (const id of ids.filter((x) => !LASH_COLOR[x])) assert.ok(!spritePrompt(id, 'idle').includes('まつ毛の色（この子だけ）'), `${id}：ほかの子は、黒に近い色のまま`);

assert.equal(fs.readFileSync(new URL('../docs/face-table.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), faceTable(), 'docs/face-table.md は node tools/sprite-prompts.mjs で作り直す');
console.log(`test-face-types：OK（${ids.length} 人・${Object.keys(FACE_TYPES).length} の型）`);
