// File: tools/test-hair-plan.mjs
// 描き直しの髪型（src/data/hairPlan.js）と、顔の大きさ（src/data/faceSize.js）の決まり（2026-12-27）。どちらも、依頼文だけに効く
import assert from 'node:assert/strict';
import { FACE_BASE, FACE_SHAPES, faceShape, faceSize, sizeLines } from '../src/data/faceSize.js';
import { HAIR_BANGS, HAIR_KINDS, HAIR_PLAN, KEEP_BOB, KEEP_HAIR, keepsHair } from '../src/data/hairPlan.js';
import { heightK } from '../src/data/spriteBody.js';
import { EYE_RULES } from '../src/data/portraitLooks.js';
import { HAIR_KEY, HAIR_PAINT_RULES, HAIR_SHAPE_RULES } from '../src/data/spriteStyle.js';
import { allSpriteIds, needsRedraw, placeOf, promptMotions, spriteEntry, spritePrompt, spriteStyle2Prompt } from './sprite-prompts.mjs';

// 1. 髪型：敵の女の子は全員決まっている。同じステージで、かぶらない
const girls = allSpriteIds().filter((id) => spriteEntry(id).kind === 'girl');
assert.deepEqual([...Object.keys(HAIR_PLAN), ...KEEP_HAIR].sort(), [...girls].sort(), '敵の女の子は、全員、髪型が決まっている（いまのまま、の子のほか）');
for (const id of allSpriteIds()) assert.equal(keepsHair(id), !HAIR_PLAN[id], `${id}：いまの髪型のままの子`);
const groups = Map.groupBy(Object.keys(HAIR_PLAN), (id) => spriteEntry(id).group);
for (const [g, ids] of groups) {
  const first = new Map(), kinds = {}, looks = new Map();
  for (const id of ids) for (const k of ['a', 'b']) {
    const h = HAIR_PLAN[id][k];
    assert.ok(HAIR_KINDS[h.kind] && HAIR_BANGS[h.bangs], `${id} ${k}：形・前髪の名前`);
    assert.ok(!/ショート|外はね|外へはね|アホ毛|無造作|えり足|刈り上げ|undefined|。。/.test(h.text), `${id} ${k}：短い髪・ばさばさの髪にしない（${h.text}）`);
    if (k === 'b' && KEEP_BOB.has(id)) continue;   // 2 つ目は、いまの丸いボブのまま（利用者の指定）
    if (k === 'a') { assert.ok(!first.has(h.kind), `${g}：1 つ目の髪型の形が同じ（${first.get(h.kind)}・${id}：${h.label}）`); first.set(h.kind, id); }
    (kinds[h.kind] ??= []).push(id);
    const look = `${h.kind} ${h.bangs}`;
    assert.ok(!looks.has(look), `${g}：形と前髪の組が同じ（${looks.get(look)}・${id}：${h.label}）`); looks.set(look, id);
  }
  for (const [kind, list] of Object.entries(kinds)) assert.ok(list.length <= 3, `${g}：「${HAIR_KINDS[kind][0]}」が ${list.length} 人（${list.join('・')}）`);
}
// ゲームで出る場所でも、1 つ目の髪型の形は 1 人だけ（出る場所は、あとから変わったことがある。2026-12-31）
const DRAWN = new Set(['nekoMaid', 'jitoMaid', 'headMaid']);   // 屋敷の、丸いボブの 3 人。新しい絵ができたあとなので、そのまま
for (const [g, ids] of Map.groupBy(Object.keys(HAIR_PLAN).filter((id) => !DRAWN.has(id)), placeOf)) {
  const first = new Map();
  for (const id of ids) { const h = HAIR_PLAN[id].a; assert.ok(!first.has(h.kind), `${g}：1 つ目の髪型の形が同じ（${first.get(h.kind)}・${id}：${h.label}）`); first.set(h.kind, id); }
}

// 2. 顔の大きさ：身長の倍率を掛けると、全員同じ。顔の形で変わるのは、2 画素まで
for (const id of allSpriteIds()) {
  const s = faceSize(id), k = heightK(id), [, , dh, dw] = FACE_SHAPES[faceShape(id)];
  for (const [v, want] of [[s.head, FACE_BASE.head + dh], [s.width, FACE_BASE.width + dw], [s.eyeGap, FACE_BASE.eyeGap], [s.eyeW, FACE_BASE.eyeW], [s.eyeH, FACE_BASE.eyeH]]) assert.ok(Math.abs(v * k - want) <= 0.6, `${id}：ゲームに出たときの大きさ ${(v * k).toFixed(1)}（${want}）`);
  assert.ok(Math.abs(dh) <= 2 && Math.abs(dw) <= 2 && s.body === 227 && s.top + s.body === s.feet, `${id}：身長は全員同じ`);
}

// 3. 依頼文：大きさの数字は、主人公のほか全員・全コマに。髪と目の描きこみは、女の子の全コマに
for (const id of allSpriteIds()) for (const mid of promptMotions(id)) {
  const p = spritePrompt(id, mid), man = spriteEntry(id).kind === 'man';
  assert.equal(p.includes(sizeLines(id, { man })[2]), id !== 'hero', `${id} ${mid}：頭の高さの数字`);
  if (man) continue;
  assert.ok(p.includes(`顔が少し小さく見えてよい：頭の高さは${faceSize(id).turned}〜${faceSize(id).head}。`), `${id} ${mid}：ふり返るコマの顔は、少し小さくてよい`);
  assert.ok(HAIR_PAINT_RULES.every((x) => p.includes(x)) && EYE_RULES.every((x) => p.includes(x)), `${id} ${mid}：髪と目の描きこみ`);
  assert.equal(p.includes(HAIR_SHAPE_RULES[0]), Boolean(HAIR_PLAN[id]), `${id} ${mid}：髪型の決まり`);
  if (HAIR_PLAN[id]) assert.ok(p.includes(`- 髪: ${HAIR_PLAN[id].a.text}`), `${id} ${mid}：決めた髪型`);
  assert.ok(!/約 ?3\.6頭身（見本|体重をかけて腰を少しひねる|忠実でなくてよい|次の3色の緑/.test(p), `${id} ${mid}：前の決まりが残っていない`);
}
for (const id of Object.keys(HAIR_PLAN)) {
  const p = spriteStyle2Prompt(id);
  assert.equal(p.includes(HAIR_PLAN[id].b.text), !KEEP_BOB.has(id), `${id}：2 つ目の髪型`);
  assert.ok(p.includes(HAIR_KEY[0]) && p.includes('1-base.png'), `${id}：2 つ目の髪型の決まり`);
}
assert.ok(needsRedraw('crowdOnee') && !HAIR_PLAN.crowdOnee, '満員のお姉さんは、髪型だけ、いまのまま（顔の大きさ・目はそろえる）');
console.log(`test-hair-plan：OK（髪型 ${Object.keys(HAIR_PLAN).length} 人・形 ${Object.keys(HAIR_KINDS).length} 種類・顔の大きさ ${allSpriteIds().length} 人）`);
