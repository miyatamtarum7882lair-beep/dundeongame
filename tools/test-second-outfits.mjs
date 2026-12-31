// File: tools/test-second-outfits.mjs
// 2 つ目の髪型の着がえ（src/data/secondOutfits.js。2026-12-31）の決まり。依頼文だけに効く
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HAIR_PLAN, KEEP_HAIR } from '../src/data/hairPlan.js';
import { OUTFIT2, OUTFIT_PARTS, outfit2Lines, style2What } from '../src/data/secondOutfits.js';
import { allSpriteIds, needsRedraw, placeOf, promptMotions, spriteEntry, spritePrompt, spriteStyle2Prompt } from './sprite-prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), ids = Object.keys(OUTFIT2);
const names = new Set(), colors = new Map();
for (const id of ids) {
  const o = OUTFIT2[id], text = o.wear.join('。');
  assert.ok(HAIR_PLAN[id] && !KEEP_HAIR.has(id) && needsRedraw(id), `${id}：これから描き直す、髪型が 2 つある子`);
  // 1. 首から靴まで、全部書いてある（書かない所は、前の服のまま描かれる）
  assert.deepEqual(o.wear.map((l) => l.split(':')[0]), OUTFIT_PARTS, `${id}：首・上・袖・下・脚・靴を、この順に`);
  assert.ok(o.keep && !names.has(o.name), `${id}：残す物・着がえの名前`); names.add(o.name);
  // 2. 使わない形・色・言葉
  assert.doesNotMatch(text, /緑|黄緑|マゼンタ|undefined|。。/, `${id}：髪・背景と同じ色`);
  assert.doesNotMatch(text, /素肌|素足|谷間|下着|水着|ビキニ|透け|へそ/, `${id}：肌の見える所をふやさない`);
  assert.doesNotMatch(text, /ふくらんだ袖|肩当て|肩章|ケープ|マント|片側|片方|左右で/, `${id}：肩を広く見せる物・片側だけの形`);
  // 3. 同じ場所の子は、いちばん広い面の色がちがう
  const k = `${placeOf(id)}｜${o.main}`; assert.ok(!colors.has(k), `${k}：${colors.get(k)}・${id}`); colors.set(k, id);
  // 4. 2 つ目の依頼文に入り、1 つ目には入らない
  const p = spriteStyle2Prompt(id);
  for (const l of outfit2Lines(id).filter(Boolean)) assert.ok(p.includes(l), `${id}：${l}`);
  assert.ok(p.includes('髪型と服を、下の') && !p.includes('髪型だけを') && !/・服・コマの数/.test(p), `${id}：服も変えると書く`);
  assert.ok(promptMotions(id).every((m) => !spritePrompt(id, m).includes('【新しい服】')), `${id}：1 つ目は、一枚絵と同じ服のまま`);
  // 5. 3 つの書類のどれでも、横と後ろの服の見本を渡す
  for (const f of [`${spriteEntry(id).group}/${id}.md`, `idle-pose/${id}.md`, `walk8/${id}.md`]) { const doc = fs.readFileSync(path.join(ROOT, 'docs/girls/prompts', f), 'utf8'); assert.ok(doc.includes(p) && doc.includes('3-dirs.png'), `${f}：着がえの文と、見本`); assert.ok(!doc.includes('**髪だけ**'), `${f}：「髪だけ」と書かない`); }
}
// ポーズの手がさわる物は、着がえても残す
for (const [id, w] of [['collarImp', '首輪'], ['bellGirl', '鈴'], ['dropoutMage', '杖'], ['pirate', '長い上着'], ['seniorWitch', 'ローブ'], ['prefect', '腕章'], ['queenSucc', '鞭']]) assert.ok(OUTFIT2[id].keep.includes(w), `${id}：${w}を残す`);
assert.match(OUTFIT2.dragonMiko.wear.join(), /はだし/, 'はだしの竜娘は、はだしのまま');
for (const id of allSpriteIds().filter((x) => HAIR_PLAN[x] && !OUTFIT2[x])) { const p = spriteStyle2Prompt(id); assert.ok(p.includes('髪型だけを') && !p.includes('【新しい服】') && style2What(id) === '髪だけ', `${id}：着がえない子は、髪だけ`); }
console.log(`test-second-outfits：OK（着がえ ${ids.length} 人）`);
