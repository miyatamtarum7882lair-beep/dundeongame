// File: tools/test-face-parts.mjs
// 顔の部品（src/data/faceParts.js。2026-12-31）の決まり。依頼文だけに効く
//   全員に部品がある／同じ顔の子がいない／虹彩がつぶれない／眉尻が上がらない／性格・目の形の文とぶつからない／場面ごとの変わり方が、その絵の依頼文に入る
import assert from 'node:assert/strict';
import { BROW, FACE_PARTS, GAZE, LID, LID_LINE, LIP, LOW_LID, MOUTH, MOUTH_ADD, UNEVEN, eyeKey, irisShown, mouthKey, partText } from '../src/data/faceParts.js';
import { FACE_OF, FACE_TYPES, faceLines, faceOf, sceneLine, sceneOf } from '../src/data/faceTypes.js';
import { FACE_BASE } from '../src/data/faceSize.js';
import { EYE_RULES, PORTRAIT_EYES } from '../src/data/portraitLooks.js';
import { ENEMIES } from '../src/data/enemies.js';
import { placeOf, promptMotions, spriteEntry, spritePrompt } from './sprite-prompts.mjs';

const ids = Object.keys(FACE_OF), IRIS_MIN = 8;
assert.deepEqual(Object.keys(FACE_PARTS).sort(), [...ids].sort());
for (const id of ids) assert.ok(FACE_PARTS[id], `${id}：顔の部品が決まっている`);

// 1. 部品の名前・数字
const BAD = /見下|にらん|つり眉|頬|赤らめ|涙|汗|undefined|null|NaN|。。|、。/;
for (const [id, p] of Object.entries(FACE_PARTS)) {
  const hide = FACE_OF[id]?.[3]?.hide ?? {};
  assert.equal(p.lid === null, Boolean(hide.eyes), `${id}：目が見えない子だけ、目の部品が無い`);
  assert.equal(p.mouth === null, Boolean(hide.mouth), `${id}：口が見えない子だけ、口の部品が無い`);
  if (p.lid) {
    assert.ok(LID[p.lid] && LID_LINE[p.line] && LOW_LID[p.low] && GAZE[p.gaze] && (!p.uneven || UNEVEN[p.uneven]), `${id}：目の部品の名前`);
    assert.ok(irisShown(p) >= IRIS_MIN, `${id}：虹彩が ${irisShown(p)} 画素しか見えない（瞳の色が読めない）`);
  }
  if (p.mouth) assert.ok(MOUTH[p.mouth] && LIP[p.lip] && (!p.add || MOUTH_ADD[p.add]), `${id}：口の部品の名前`);
  assert.ok(BROW[p.brow], `${id}：眉の部品の名前`);
  assert.match(p.tilt, /^(0|[右左]([5-9]|10))引?$/, `${id}：首のかしげは 10 度まで`);
  for (const v of Object.values(partText(id))) if (typeof v === 'string') assert.ok(v && !BAD.test(v) && !/。$/.test(v), `${id}：${v}`);
}
for (const [k, v] of Object.entries(BROW)) assert.match(v, /下げ|下がる|低い/, `${k}：どの眉も、眉尻は下がる`);
for (const [, h] of Object.values(LID)) assert.ok(h < FACE_BASE.eyeH && h >= IRIS_MIN, '見える虹彩は、目の高さに収まる');

// 2. 同じ顔の子がいない：全員の中で、目と口の両方が同じ子はいない。同じ場所では、目も口も、それぞれ別
//    場所は 2 通りで見る：絵の組（描く順）と、ゲームで出る場所（出る場所は、あとから変わったことがある）
const all = new Map(), clash = [];
for (const id of ids) { const p = FACE_PARTS[id], k = `${eyeKey(p)}｜${mouthKey(p)}`; if (all.has(k)) clash.push(`全員の中で、目と口が同じ：${all.get(k)}・${id}（${k}）`); all.set(k, id); }
for (const by of [(id) => `絵の組 ${spriteEntry(id).group}`, placeOf]) for (const [g, list] of Map.groupBy(ids, by)) {
  for (const [what, key] of [['目', eyeKey], ['口', mouthKey]]) {
    const seen = new Map();
    for (const id of list) { const k = key(FACE_PARTS[id]); if (k === '隠') continue; if (seen.has(k)) clash.push(`${g}：${what}が同じ（${seen.get(k)}・${id}：${k}）`); seen.set(k, id); }
  }
  const cap = Math.max(2, Math.floor(list.length / 4));
  for (const [what, hit] of [['歯を見せる口', (p) => p.mouth && MOUTH[p.mouth][2]], ['舌先を出す口', (p) => p.add === '舌右']]) {
    const n = list.filter((id) => hit(FACE_PARTS[id])); if (n.length > cap) clash.push(`${g}：${what}が ${n.length} 人（${cap} 人まで。${n.join('・')}）`);
  }
}
assert.deepEqual([...new Set(clash)], [], '同じ場所の子は、顔を描き分ける');
// 型の中でも、使う口がかたよらない
for (const t of Object.keys(FACE_TYPES)) { const list = ids.filter((id) => FACE_OF[id][0] === t && FACE_PARTS[id].mouth), n = new Set(list.map((id) => FACE_PARTS[id].mouth)).size; assert.ok(n >= Math.min(3, list.length), `${FACE_TYPES[t].label}：口の形が ${n} 種類しかない`); }

// 3. 性格・目の形の文とぶつからない
const FIT = {
  cool: (p) => !p.mouth || MOUTH[p.mouth][1] !== '開', drowsy: (p) => p.lid <= 2, friendly: (p) => p.lid >= 3 && !['一字', '結び', 'む口'].includes(p.mouth), queen: (p) => p.lid <= 3,
  shy: (p) => ['八', 'つまみ'].includes(p.brow), clingy: (p) => ['八', 'つまみ'].includes(p.brow), gentle: (p) => p.brow !== '片上' && !(p.mouth && MOUTH[p.mouth][2]), proper: (p) => !(p.mouth && MOUTH[p.mouth][2])
};
for (const id of ids) {
  const p = FACE_PARTS[id], d = spriteEntry(id).d, shape = PORTRAIT_EYES[id]?.[0] ?? d.eyes ?? '', attr = ENEMIES.find((e) => e.id === id)?.attr;
  assert.ok(FIT[FACE_OF[id][0]]?.(p) ?? true, `${id}：${FACE_TYPES[FACE_OF[id][0]].label}の顔に見えない（${eyeKey(p)}／${p.brow}／${mouthKey(p)}）`);
  if (p.lid) {
    if (/たれ/.test(shape)) assert.notEqual(p.line, '猫', `${id}：たれ目の子（${shape}）`);
    if (/つり/.test(shape) && !/たれ/.test(shape)) assert.ok(!['たれ', 'とろ'].includes(p.line), `${id}：つり目の子（${shape}）`);
    if (/半目/.test(shape)) assert.ok(irisShown(p) <= 9, `${id}：半目の子（${shape}）`);
  }
  if (attr === 'mouth' && p.lip) assert.notEqual(p.lip, '薄', `${id}：口もとが見せ場の子の唇は、うすくしない`);
}

// 4. 場面ごとの変わり方
for (const [k, t] of Object.entries(FACE_TYPES)) for (const s of ['aim', 'lure', 'hurt']) { assert.equal(t.scenes[s].length, 3, `${k} ${s}`); for (const v of t.scenes[s]) assert.ok(v && !/見下|にらん|頬|赤らめ|。$/.test(v), `${k} ${s}：${v}`); }
assert.deepEqual(['idle', 'walk_down', 'attack_side', 'skill_signature', 'charm', 'hit', 'beg', 'bind_side'].map(sceneOf), [null, null, 'aim', 'aim', 'lure', 'hurt', 'hurt', null]);
for (const id of ids) for (const mid of promptMotions(id)) {
  const p = spritePrompt(id, mid), line = sceneLine(id, mid);
  assert.ok(faceLines(id, mid).every((l) => p.includes(l)), `${id} ${mid}：顔の作り`);
  assert.equal(p.includes('この絵の場面では'), Boolean(line), `${id} ${mid}：場面の行は、動きのある絵だけ`);
  assert.ok(!/ぽってりした(ピンク|厚め)|(目の下|下まぶた)に、?(濃い)?赤み/.test(p), `${id} ${mid}：全員同じ唇・目の下の赤みの文が残っていない`);
}
assert.ok(!sceneLine('throneHips', 'hit').includes('【目と眉】') && !sceneLine('maskedNun', 'hit').includes('【口】'), 'かくれている所の変わり方は書かない');
assert.ok(EYE_RULES.some((l) => l.includes('横10×縦13画素')) && EYE_RULES.some((l) => l.includes('髪の上へ重ねて描く')), '虹彩の大きさ・前髪にかかる眉の決まり');

for (const id of ['collarImp', 'rainOnee', 'peachHorn', 'whiteSucc', 'clawFiend']) assert.ok(!/(?<![重の])歯を見せて|舌を少し出して/.test(promptMotions(id).map((m) => spritePrompt(id, m)).join('')), `${id}：前の絵の口の文が残っていない`);
assert.equal(faceOf('hero'), null);
console.log(`test-face-parts：OK（${ids.length} 人・目 ${new Set(ids.map((id) => eyeKey(FACE_PARTS[id]))).size} 通り・口 ${new Set(ids.map((id) => mouthKey(FACE_PARTS[id]))).size} 通り）`);
