// File: tools/test-bangs-docs.mjs
// 片目を隠す前髪をやめる（2026-12-30）：直しの依頼書（tools/bangs-docs.mjs）と、これから描く絵の決まり
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { HAIR_BANGS, HAIR_PLAN } from '../src/data/hairPlan.js';
import { FIRST, GIRLS, REL, idlePrompt, motionPrompt, rowsOf } from './bangs-docs.mjs';
import { idlePrompt as remakeIdle, GIRLS as REMAKE } from './remake-docs.mjs';
import { allSpriteIds, promptMotions, spriteEntry, spritePrompt, spriteStyle2Prompt } from './sprite-prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, REL), ids = Object.keys(GIRLS);
const read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');

// 1. 前髪の種類に、目を隠す形が無い
for (const [k, [name, text]] of Object.entries(HAIR_BANGS)) assert.ok(!/片目かくし|目を隠す$|片目を/.test(name + text), `${k}：${name}`);
// 2. これから描く絵の依頼文に、片目を隠す指定が無い。目を見せる決まりは、全員に入る（髪型がいまのままの子のほか）
const HIDE = /片目(は|が|を)前髪|前髪(で|が|に)片目|片目にかか|見えている片目|見えている目を/;
for (const id of allSpriteIds()) {
  if (spriteEntry(id).kind === 'man') continue;
  for (const p of [...promptMotions(id).slice(0, 2).map((m) => spritePrompt(id, m)), ...(HAIR_PLAN[id] ? [spriteStyle2Prompt(id)] : [])]) {
    assert.ok(!HIDE.test(p), `${id}：片目を隠す指定が残っている（${p.match(HIDE)?.[0]}）`);
    if (HAIR_PLAN[id]) assert.ok(p.includes('前髪で、目を隠さない'), `${id}：目を見せる決まり`);
  }
}
for (const id of Object.keys(REMAKE)) assert.ok(remakeIdle(id).includes('前髪で、目を隠さない'), `${id}：描き直しの依頼書にも`);

// 3. 依頼書は、道具の文のまま（道具だけ直して、書き出し忘れない）
assert.deepEqual(fs.readdirSync(DIR).filter((f) => f.endsWith('.md') && f !== 'README.md').sort(), ids.map((id) => `${id}.md`).sort(), '1 人に 1 枚');
for (const id of ids) {
  assert.ok(!REMAKE[id], `${id}：描き直しの依頼書と、二重に頼まない`);
  const doc = read(`${id}.md`), { height: h, width: w } = await sharp(path.join(DIR, 'img', `${id}-a.png`)).metadata();
  assert.equal(Math.round(h * 216 / 324), w, `${id}：立ち姿は 1 コマ`);
  for (const [n, p] of [['①', idlePrompt(id, h)], ['②', idlePrompt(id, h, true)], ['③', motionPrompt(id)]]) {
    assert.ok(doc.includes(p), `${id}：${n} の文が古い（node tools/bangs-docs.mjs で書き出す）`);
    for (const s of ['大人の女性の顔のまま', '#ff00ff', '#66ff66', '頬の赤み', HAIR_BANGS[HAIR_PLAN[id].a.bangs][1]]) assert.ok(p.includes(s), `${id}${n}：「${s}」が無い`);
    assert.ok(!/undefined|NaN|\*\*|。。/.test(p), `${id}${n}：残してはいけない文字`);
  }
  assert.equal(HAIR_PLAN[id].a.bangs, HAIR_PLAN[id].b.bangs, `${id}：2 つの髪型で、前髪は同じ（1 つの文で頼む）`);
  assert.ok(/大人の女性/.test(GIRLS[id].who), `${id}：大人だと書く`);
  for (const [m, , , f] of [...rowsOf(id, 'a'), ...rowsOf(id, 'b')]) assert.ok(doc.includes(`\`${f}\``) && !/_up$/.test(m), `${id}：${m}`);
}
assert.ok(FIRST.length === 2 && FIRST.every((id) => GIRLS[id]) && new Set(FIRST.map((id) => HAIR_PLAN[id].a.bangs)).size === 2, 'はじめの 2 人は、前髪の形がちがう子');
assert.ok(read('README.md').includes('利用者の返事を待つ') && fs.readFileSync(path.join(DIR, '..', 'README.md'), 'utf8').includes('bangs/README.md'), '進めかた・依頼文の目次から行ける');
console.log(`前髪の直し：${ids.length} 人 ok`);
