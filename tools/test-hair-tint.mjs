// File: tools/test-hair-tint.mjs
// 髪の色の塗り替え（src/ui/hairTint.js）の確認
import assert from 'node:assert/strict';
import { isHairColor, tintPixels } from '../src/ui/hairTint.js';

const hex = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];

// 盗賊ちゃんのシートにあった色
for (const c of ['b0fb33', '7dec06', '1d5702', '103402', 'eefcaf', 'b0fb44']) assert.ok(isHairColor(...hex(c)), `髪: ${c}`);
for (const c of ['fcf104', 'f1d602', 'fde6c2', 'b96a40', 'ff5fa2', '000100', '030801', '010101', '3d3d3a', 'fafcd1']) {
  assert.ok(!isHairColor(...hex(c)), `髪ではない: ${c}`);
}

// 塗り替え: 髪だけが変わり、暗い髪は暗く、明るい髪は明るいまま
const px = ['1d5702', 'b0fb33', 'eefcaf', 'fcf104', 'fde6c2', '000100'].flatMap((c) => [...hex(c), 255]);
const data = Uint8ClampedArray.from(px);
assert.equal(tintPixels(data, '#ff6fb5'), 3);
const L = (i) => (Math.max(data[i], data[i + 1], data[i + 2]) + Math.min(data[i], data[i + 1], data[i + 2])) / 2;
assert.ok(L(0) < L(4) && L(4) < L(8), '濃淡の順が保たれる');
for (const i of [0, 4, 8]) assert.ok(data[i] > data[i + 1], 'ピンク寄りになる');
assert.deepEqual([...data.slice(12)], px.slice(12), '髪以外は変わらない');
console.log('hair tint: ok');
