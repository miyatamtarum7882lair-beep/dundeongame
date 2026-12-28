// File: tools/test-leg-size.mjs
// 2026-12-28：横・斜めを向くコマの脚を太くしない決まり（src/data/legSize.js）
//   横向き・斜めのコマがある依頼文の全部に、脚の太さの決まりがある（男の人には無い）／組み込んだシーフちゃんの、横向きの脚が太くない
import assert from 'node:assert/strict';
import { LEG_EXTRA, LEG_ROWS, legLines } from '../src/data/legSize.js';
import { cutFrame, readSheet } from './sprite-eyes.mjs';
import { legWidths } from './sprite-legs.mjs';
import { bindPrompt } from './sprite-pack.mjs';
import { allSpriteIds, needsRedraw, promptMotions, spriteEntry, spritePrompt } from './sprite-prompts.mjs';
import { poseIds, posePrompt } from './idle-pose-docs.mjs';
import { diagIds, diagPrompt } from './walk8-docs.mjs';
import { motionsFor } from '../src/data/motions.js';

const SIDE = '横向きの脚を、太くしない', DIAG = '斜め向きの脚を、太くしない', BOTH = '横・斜め向きの脚を、太くしない', ONE = '1本の太い脚にまとめて描かない';
let n = 0;
for (const id of allSpriteIds()) {
  const man = spriteEntry(id).kind === 'man';
  for (const mid of promptMotions(id)) {
    const p = spritePrompt(id, mid), side = ['walk_side', 'attack_side', 'flee', 'skinship'].includes(mid);
    assert.equal(p.includes(SIDE) && p.includes(ONE), side && !man, `${id} ${mid}：横向きのコマだけに、脚の太さの決まり`);
    if (side && !man) { n++; for (const [name, , w] of LEG_ROWS) assert.ok(new RegExp(`${name}（[^）]*行目[^）]*）で${w}`).test(p), `${id} ${mid}：${name}の画素数`); }
    assert.equal(p.includes('奥の脚は、手前の脚にほとんど隠れる'), mid === 'walk_side' && !man, `${id} ${mid}：立ち姿のコマがあるときだけ、奥の脚の決まり`);
  }
  if (motionsFor(id).includes('bind_side')) { assert.equal(bindPrompt(id, 'bind_side').includes(ONE), !man, `${id}：拘束（横）`); n++; }
}
for (const id of poseIds()) { const p = posePrompt(id, 'stand_dirs'); assert.ok(p.includes(BOTH) && p.includes('奥の脚が、手前の脚に半分ほど隠れる'), `${id}：向きちがいの立ち姿`); assert.ok(!posePrompt(id, 'cute').includes(ONE), `${id}：かわいいポーズは、正面と斜め前だけ`); n++; }
for (const id of diagIds().filter((x) => needsRedraw(x))) for (const mid of ['walk_diag_down', 'walk_diag_up']) { const p = diagPrompt(id, mid); assert.ok(p.includes(DIAG) && !p.includes('ほとんど隠れる'), `${id} ${mid}：斜めの歩き`); n++; }
assert.ok(legLines('thiefChan', { front: '見本の' }).join('').length < 700, '決まりは短く');

// 組み込んだ絵：正面の脚 1 本と、横向きに立つ脚（縮めたときの丸めの分、横 1 画素・正面の半分 0.5 画素だけゆるく）
for (const st of ['straight', 'twin_tail']) {
  const sheet = await readSheet(`thiefChan.${st}`), { frameW: w, frameH: h, tags } = sheet.meta, px = (f) => { const { d } = cutFrame(sheet, f); return new Uint8Array(d.buffer, d.byteOffset, w * h * 4); };
  const rowsOf = (d) => Array.from({ length: h }, (_, y) => y).filter((y) => { for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 128) return true; return false; });
  const front = px(tags.idle.from), body = 184, one = legWidths(front, w, h, body).map((v) => v / 2);
  assert.ok(rowsOf(front).length > body * 0.9, 'シートの中の身長');
  const bind = st === 'straight' ? [tags.bind_side.from, tags.bind_side.from + 1] : [];   // ツインの拘束（横）は、奥の脚が、線で分けて手前に描いてある（2 本ぶんの幅になる。2026-12-28）
  for (const f of [tags.walk_side.from, tags.stand_side.from, ...bind]) legWidths(px(f), w, h, body).forEach((v, i) => assert.ok(v <= one[i] + LEG_EXTRA + 1.5, `thiefChan.${st} の ${f} コマ目：${LEG_ROWS[i][0]} ${v}（正面 ${one[i]}）`));
}
console.log(`leg size: ok（依頼文 ${n} 個・組み込んだ絵 6 コマ）`);
