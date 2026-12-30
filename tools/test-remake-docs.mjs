// File: tools/test-remake-docs.mjs
// 4 頭身に近づける描き直しの依頼書（2026-12-30。tools/remake-docs.mjs）：書類と道具の文が同じか・大きさの数字・書いてはいけない言葉
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SOURCE_FRAME } from '../src/data/characterDesigns.js';
import { IDEAL_REFS } from '../src/data/spriteStyle.js';
import { BACK_REF, BALANCE_CELL, FIRST, GIRLS, HEAD, HEAD_BACK, REL, hairPrompt, idlePrompt, motionPrompt } from './remake-docs.mjs';
import { allSpriteIds } from './sprite-prompts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, REL), ids = Object.keys(GIRLS), known = new Set(allSpriteIds());
const read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');

// 1. 書類は、道具の文のまま（道具だけ直して、書き出し忘れない）
assert.deepEqual(fs.readdirSync(DIR).filter((f) => f.endsWith('.md') && f !== 'README.md').sort(), ids.map((id) => `${id}.md`).sort(), '1 人に 1 枚');
const readme = read('README.md');
for (const id of ids) {
  assert.ok(known.has(id), `${id}：いる子`);
  const doc = read(`${id}.md`);
  for (const [n, p] of [['①', idlePrompt(id)], ['②', hairPrompt(id)], ['③', motionPrompt(id)]]) {
    assert.ok(doc.includes(p), `${id}：${n} の文が古い（node tools/remake-docs.mjs で書き出す）`);
    // 2. どの文にも、頭の高さ・足の裏の行・大人の顔・髪の緑と背景の色
    const [, chin] = p.match(/あごの先は、(\d+)行目/), [, top] = p.match(/は(\d+)行目。身長227/), [, h] = p.match(/頭の高さは(\d+)（/);
    assert.equal(chin - top, Number(h), `${id}${n}：頭の行と高さが合う`);
    const back = GIRLS[id].back && n !== '③', base = back ? HEAD_BACK : HEAD;
    assert.ok(Math.abs(h - base.px) <= 1 && 227 / base.min <= 4.3 && 227 / base.max >= 3.7 && p.includes(`${base.max}の間に入れる`), `${id}${n}：4 頭身くらい（${(227 / h).toFixed(2)}）`);
    for (const w of ['大人の女性の顔のまま', '#ff00ff', '#66ff66', '頬の赤み']) assert.ok(p.includes(w), `${id}${n}：「${w}」が無い`);
    // 3. 前の試作で体がちびになった数字・太字の印・決めていない値を、文に残さない
    assert.ok(!/3\.[3-6]〜|3\.6頭身|3\.4|\*\*|undefined|NaN/.test(p), `${id}${n}：残してはいけない文字`);
  }
  assert.ok(/大人の女性/.test(GIRLS[id].who) && /[23]\d代|30歳/.test(GIRLS[id].who), `${id}：大人だと書く`);
  assert.equal(Boolean(GIRLS[id].face), GIRLS[id].part === 'face', `${id}：顔の指定は、顔を描き直す子だけ`);
  assert.equal(Boolean(GIRLS[id].bangs), GIRLS[id].part === 'face', `${id}：前髪を変えるのも、その子だけ`);
  assert.ok(readme.includes(`(${id}.md)`), `${id}：README の表`);
  for (const st of ['a', 'b']) { const m = await sharp(path.join(DIR, 'img', `${id}-${st}.png`)).metadata(); assert.deepEqual([m.width, m.height], [SOURCE_FRAME.w, SOURCE_FRAME.h], `${id}.${st}：見本は 1 コマ`); }
}
// 4. 添付の絵は、この依頼書のフォルダと work/ の元絵だけ
for (const id of ids) {
  const doc = read(`${id}.md`), attach = doc.split('\n').filter((l) => l.includes('添付：'));
  assert.equal(attach.length, 3, `${id}：添付の行は ①②③`);
  for (const l of attach) for (const [, f] of l.matchAll(/`(docs\/[^`]+)`/g)) assert.ok(f.startsWith(`${REL}/img/`) && fs.existsSync(path.join(ROOT, f)), `${id}：${f}`);
}
// 5. はじめは 4 人だけ。体の代表（頭飾りの無い子・ある子）・顔の代表・後ろ向きの代表
assert.deepEqual(FIRST.map((id) => (GIRLS[id].back ? 'back' : GIRLS[id].part)), ['body', 'body', 'face', 'back']);
for (const id of ids) assert.equal(read(`${id}.md`).includes('3-front.png'), Boolean(GIRLS[id].back), `${id}：正面の絵を添えるのは、後ろ向きの子だけ`);
assert.ok(readme.includes('利用者の返事を待つ') && readme.includes('work/codex/remake/'), '進めかた');
assert.equal((await sharp(path.join(DIR, 'img', 'balance.png')).metadata()).width, BALANCE_CELL.w * IDEAL_REFS.length, 'つり合いの見本は、体つきの見本と同じ子');
// 6. 後ろ向きの子の見本は、後ろ向きの子。見本にした子は、描き直さない
assert.ok(!GIRLS[BACK_REF.id] && IDEAL_REFS.every((r) => !GIRLS[r.id]), '見本の子を、描き直しに入れない');
assert.equal((await sharp(path.join(DIR, 'img', 'balance-back.png')).metadata()).width, BALANCE_CELL.w);
for (const id of ids) assert.equal(read(`${id}.md`).includes('balance-back.png'), Boolean(GIRLS[id].back), `${id}：つり合いの見本の向き`);
assert.ok(fs.readFileSync(path.join(DIR, '..', 'README.md'), 'utf8').includes('remake/README.md'), '依頼文の目次から行ける');
console.log(`4 頭身の描き直しの依頼書：${ids.length} 人（体 ${ids.filter((i) => GIRLS[i].part === 'body').length}・顔 ${ids.filter((i) => GIRLS[i].part === 'face').length}） ok`);
