// File: tools/test-sprite-eyes.mjs
// まばたき用の、目の場所（シートの JSON の eyes・face・hair。tools/sprite-eyes.mjs。2026-12-25）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eyesOfSheet, fillIris, fromModel, readSheet, sheetJson } from './sprite-eyes.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');
const ids = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((id) => fs.existsSync(path.join(DIR, `${id}.png`)));
// 目隠し・眼鏡の子（まばたき無しでよい）と、使っていない前の絵。ここに無い子の目が、見つからなくなったら、失敗
const NO_IDLE = ['throneHips.a', 'throneHips.b', 'heartbeatLibrarian.a', 'heartbeatLibrarian.b', 'stringSensei.a', 'stringSensei.b', 'npcScholar', 'hero', 'mage', 'priest', 'gyousyoumaid'];

let blinking = 0;
async function check(id) {
  const sheet = await readSheet(id);
  const { eyes = {}, face, hair, ...meta } = sheet.meta;
  // JSON は、いまの絵から見つけた通り（絵を作り直すと npm run sprite が書く。手で直したら node tools/sprite-eyes.mjs）。立体から書き出した絵は、書き出すときに入れてある（tools/test-model-sheet.mjs）
  if (!fromModel(sheet.meta)) assert.equal(sheetJson({ ...meta, ...eyesOfSheet({ ...sheet, meta }) }), fs.readFileSync(path.join(DIR, `${id}.json`), 'utf8').replace(/\r\n/g, '\n'), `${id}：目の場所が、絵と合わない。node tools/sprite-eyes.mjs ${id}`);
  if (!fromModel(sheet.meta)) assert.equal(fillIris(sheet, eyes), 0, `${id}：瞳が透けている`);
  if (Object.keys(eyes).length) assert.ok(Array.isArray(face) && face.length === 3, `${id}：顔の肌の色`);
  if (eyes[meta.tags.idle?.from]) blinking++; else if (meta.tags.idle) assert.ok(NO_IDLE.includes(id), `${id}：待機の目が見つからない（tools/sprite-eyes.mjs の HINT に書く）`);
  for (const [f, boxes] of Object.entries(eyes)) for (const [x0, y0, x1, y1] of boxes) assert.ok(x0 >= 0 && y0 >= 0 && x1 < meta.frameW && x1 > x0 && y1 > y0 && y1 < meta.frameH * 0.7, `${id} ${f}：枠 ${[x0, y0, x1, y1]}`);
}
const left = [...ids];
await Promise.all(Array.from({ length: 4 }, async () => { while (left.length) await check(left.pop()); }));
console.log(`目の場所：${ids.length} 枚（まばたきする子 ${blinking}）OK`);
