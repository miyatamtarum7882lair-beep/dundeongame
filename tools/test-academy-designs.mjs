// File: tools/test-academy-designs.mjs
// 2026-12-18：サキュバス学園の子 23 人の、ドット絵の依頼文（src/data/academyGirlDesigns.js → docs/girls/prompts/academy/）
//   23 人そろっている・全員が成人・髪のほかに緑を使わない・脱ぐ形や見下ろす顔が無い
//   その子のポーズが、コマの数どおりにあり、依頼文にそのまま出る（攻撃のコマが、打撃として置き換えられていない）
//   拘束の部位はその子の attr／技のコマ（skill_*）と見出しの技の名前（labels）がそろう／設計書の表と同じ ID
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ACADEMY_DESIGNS } from '../src/data/academyGirlDesigns.js';
import { fixHairWords } from '../src/data/hairPlan.js';   // 髪型を替えた子は、ポーズの中の髪型の名前も言いかえる（2026-12-27）
import { spritePrompt, spriteEntry, promptMotions, saveDir, backIdle, allSpriteIds } from './sprite-prompts.mjs';
import { bindPartOf } from './sprite-pack.mjs';
import { MOTIONS_BY_ID, GIRL_SKILL_MOTIONS } from '../src/data/motions.js';
import * as S from '../src/data/spriteStyle.js';

const ids = Object.keys(ACADEMY_DESIGNS);
assert.equal(ids.length, 23, '学園の子は 23 人');
for (const id of ids) assert.ok(allSpriteIds().includes(id) && spriteEntry(id).group === 'academy', `${id}：学園のグループ`);

// 設計書の表の ID と同じ
const design = fs.readFileSync(new URL('../docs/academy/design.md', import.meta.url), 'utf8');
for (const id of ids) assert.ok(new RegExp(`\\| ${id} \\|`).test(design), `${id}：設計書の表にある`);

const NO_WALK = ['walk_down', 'walk_up', 'walk_side', 'attack_up'];   // 全員共通の文で出すコマ
const attrs = {};
for (const id of ids) {
  const d = ACADEMY_DESIGNS[id];
  attrs[d.attr] = (attrs[d.attr] ?? 0) + 1;
  const text = JSON.stringify({ ...d, name: '' });
  assert.match(d.who, /^成人の女性（20代/, `${id}：成人の女性`);
  assert.ok(!/緑/.test(text), `${id}：髪のほかに緑を使わない`);
  assert.ok(!/見下|高慢/.test(text) && !/ピース/.test(text.replace(/ワンピース/g, '')), `${id}：見下ろす顔・ピースサインが無い`);
  assert.ok(!/生徒|女子|少女|幼|子ども|制服/.test(text), `${id}：年を下に見せる言葉が無い`);
  assert.ok(!/脱い|脱ぐ|はだけ|ずらし|ずらす/.test(JSON.stringify(d.poses)), `${id}：脱ぐ・はだける・ずらすポーズが無い`);
  assert.ok(d.sourceAttrs.includes(d.attr), `${id}：attr はチャームポイントのどれか`);
  assert.equal(bindPartOf(id), d.attr, `${id}：拘束の部位`);
  assert.ok(!backIdle(id), `${id}：待機は正面（ほかのコマの見本になる）`);
  assert.deepEqual([saveDir(id, 'a'), saveDir(id, 'b')], [`${id}/a`, `${id}/b`], `${id}：絵の置き場所`);
  assert.ok(d.hair.a.label !== d.hair.b.label, `${id}：髪型 2 つ`);
  for (const k of d.emphasis) assert.ok(S.EMPHASIS[k], `${id}：強調 ${k}`);
  assert.ok(GIRL_SKILL_MOTIONS[id], `${id}：技のコマの表にある`);

  const mids = promptMotions(id);
  for (const mid of [...Object.keys(d.poses), ...Object.keys(d.labels)]) assert.ok(mids.includes(mid), `${id}：${mid} は使うコマ`);
  for (const mid of GIRL_SKILL_MOTIONS[id]) assert.ok(d.poses[mid] && d.labels[mid], `${id}：${mid} のポーズと技の名前`);
  assert.ok(d.labels.skill_tell && d.labels.skill_signature, `${id}：予告と看板の技の名前`);
  for (const mid of mids) {
    const own = d.poses[mid];
    const m = MOTIONS_BY_ID[mid];
    if (!own) { assert.ok(NO_WALK.includes(mid), `${id}：${mid} のポーズがある`); continue; }
    assert.equal(own.length, m.draw, `${id}：${mid} は ${m.draw} コマ`);
    const p = spritePrompt(id, mid);
    for (const t of own) assert.ok(p.includes(fixHairWords(id, t)), `${id}：${mid} のポーズが、依頼文にそのまま出る（${t.slice(0, 20)}…）`);
    assert.ok(!/undefined/.test(p), `${id}：${mid} に undefined が無い`);
  }
}
assert.deepEqual(attrs, { hip: 2, mouth: 5, hand: 5, bust: 6, foot: 5 }, '部位の数（お尻 2・口 5・手 5・胸 6・足 5）');

// 待機の立ち姿は、23 人ともちがう
const idles = ids.map((id) => ACADEMY_DESIGNS[id].poses.idle[0]);
assert.equal(new Set(idles).size, idles.length, '待機のポーズは子ごとにちがう');
const sigs = ids.map((id) => ACADEMY_DESIGNS[id].poses.skill_signature.join('／'));
assert.equal(new Set(sigs).size, sigs.length, '看板の技のポーズは子ごとにちがう');

// 依頼文の見出しに、その子の技の名前
const nurse = fs.readFileSync(new URL('../docs/girls/prompts/academy/hipDropNurse.md', import.meta.url), 'utf8');
assert.ok(nurse.includes('必殺技＝看板「ヒップドロップ」') && nurse.includes('お尻で迫る＝お尻でどーん'), '見出しに技の名前');
for (const id of ids) assert.ok(fs.existsSync(new URL(`../docs/girls/prompts/academy/${id}.md`, import.meta.url)), `${id}：依頼文のファイル`);
console.log(`academy designs: ok（${ids.length} 人・${Object.entries(attrs).map(([k, n]) => `${k} ${n}`).join('・')}）`);
