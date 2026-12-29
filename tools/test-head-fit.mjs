// File: tools/test-head-fit.mjs
// 大きい頭だけを小さくするしくみ（tools/sprite-head-fit.mjs。2026-12-30）：縮めるだけ・背の高さは同じ・体の幅は同じ・表と絵が合っている
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HEAD_FIT, bodyStretch, headAt, movePoint, shrinkHead } from './sprite-head-fit.mjs';
import { cutFrame, HAIR, readSheet } from './sprite-eyes.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');

// 1. 表：小さくするだけ（大きくすると、上半身とのつり合いがくずれる：利用者の決定）
for (const [id, [k, size]] of Object.entries(HEAD_FIT)) assert.ok(k >= 0.8 && k < 1 && size > 35 && size < 70, `${id}：倍率 ${k}・頭 ${size}`);

// 2. 絵の JSON に書いた倍率と、表が同じ。縮め忘れ・表から消した子が無い
const sheets = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))]);
for (const [id, meta] of sheets) assert.equal(meta.headFit, HEAD_FIT[id]?.[0], `${id}：頭の倍率が、表と違う。node tools/sprite-head-fit.mjs ${id}（もう縮めた絵は、元の絵から build）`);

// 3. 棒人形（頭 40×40・体 24×120）：背の高さと体の幅はそのまま、頭だけ縮む。首は、なだらか
{
  const w = 100, h = 170, d = new Uint8ClampedArray(w * h * 4), box = (x0, x1, y0, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d.set([...c, 255], (y * w + x) * 4); };
  box(30, 70, 10, 50, [40, 200, 60]); box(38, 62, 50, 170, [200, 120, 120]);
  const at = headAt(d, w, h, 40); assert.equal(at.top, 10); assert.ok(Math.abs(at.cx - 49.5) < 0.6);
  for (const k of [0.86, 0.95]) {
    const b = bodyStretch(160, 40, k), p = { h, chin: 50, cx: at.cx, k, b }, o = shrinkHead(d, w, h, p);
    const span = (y) => { let n = 0; for (let x = 0; x < w; x++) if (o[(y * w + x) * 4 + 3]) n++; return n; };
    let top = 0; while (!span(top)) top++;
    assert.ok(Math.abs(top - 10) <= 1, `背の高さ：${top}`); assert.ok(span(h - 1) > 0, '足の裏は地面');
    assert.ok(Math.abs(span(25) - 40 * k) <= 1.5, `頭の幅 ${span(25)}`); assert.equal(span(120), 24, '体の幅'); assert.ok(b > 1 && b < 1.08, `体の伸び ${b}`);
    const [, y] = movePoint([50, 50], p); assert.ok(y < 50 && Math.abs(y - (10 + 40 * k)) < 0.01, 'あごは、頭が縮んだ分だけ上がる');
    assert.deepEqual(movePoint([50, h], p), [50, h], '足もとの点は動かない');
  }
}

// 4. 本物の絵：立ち姿の、髪のてっぺんは、全員ほぼ同じ高さ（縮めても、背が低くならない）
await Promise.all(sheets.filter(([, m]) => m.headFit).map(async ([id, m]) => {
  const s = await readSheet(id), f = cutFrame(s, m.tags.walk_down.from), at = headAt(f.d, f.w, f.h, 40, HAIR[id] ?? null), tall = m.frameH - at.top;
  assert.ok(tall > 150 && tall < 200, `${id}：髪のてっぺんから足まで ${tall}`);
}));
console.log(`頭の大きさ：縮めた絵 ${sheets.filter(([, m]) => m.headFit).length} 枚 OK`);
