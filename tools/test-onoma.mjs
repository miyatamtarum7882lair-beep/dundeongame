// File: tools/test-onoma.mjs
// 2026-12-16：オノマトペと書体（ui/fonts.js・ui/onoma.js・data/onomatopoeia.js）・もみほぐしの手つき（squeeze／rub）
//   強い言葉（絶頂・ぴゅっぴゅ）を見分ける・オノマトペを見分ける・技の動きごとの言葉・ぴゅっぴゅの強さ・文字の層は数をしぼる
import assert from 'node:assert/strict';
import { FONT, isStrongText, isOnomaText } from '../src/ui/fonts.js';
import { ONOMA_BY_MOTION, onomaForStrike, onomaForSpurt } from '../src/data/onomatopoeia.js';
import { OnomaLayer, drawOnoma } from '../src/ui/onoma.js';
import { KneadFx } from '../src/ui/kneadFx.js';

assert.ok(FONT.sfx.includes('Mochiy') && FONT.strong.includes('Dela') && FONT.speech.includes('Zen Maru'), '書体の役割');
for (const s of ['もう、イっちゃう……♡', '絶頂', 'ぴゅっぴゅ', 'ぜんぶ出して♡', '限界']) assert.ok(isStrongText(s), `強い言葉：${s}`);
for (const s of ['こんにちは', 'もみもみ', '階段を見つけた']) assert.ok(!isStrongText(s), `ふつう：${s}`);
for (const s of ['ちゅっ♡', 'むにゅっ♡', 'ぎゅ〜っ♡']) assert.ok(isOnomaText(s), `オノマトペ：${s}`);
for (const s of ['経験値がこぼれた', 'すごく長いひらがなのぶんしょうです']) assert.ok(!isOnomaText(s), `オノマトペではない：${s}`);
for (const m of Object.keys(ONOMA_BY_MOTION)) assert.ok(ONOMA_BY_MOTION[m].length && onomaForStrike(m), `${m} の言葉`);
assert.ok(onomaForStrike('nothing', 'bust'), '動きが分からなくても、部位から');
assert.ok(onomaForStrike(null, null), 'どちらも無くても、何か出る');
assert.equal(onomaForSpurt(10).lv, 0);
assert.equal(onomaForSpurt(200).lv, 2, '大きなぴゅっぴゅは、強い言葉');
assert.ok(isStrongText(onomaForSpurt(200).text), 'ぴゅっぴゅの言葉は、大きく表示');

const g = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
drawOnoma(g, 'ちゅっ♡', 10, 10, { size: 20 });
const L = new OnomaLayer();
for (let i = 0; i < 40; i++) L.push({ text: `ぽ${i}♡`, x: i * 40, y: 0 });
assert.ok(L.items.length <= 14, '出しすぎない');
for (let i = 0; i < 200; i++) L.update(1 / 30);
L.draw(g);
assert.equal(L.items.length, 0, 'やがて消える');

// もみほぐしの手つき（2026-12-18：大きな手ににぎりこまれる）：どちらも横が締まって縦へ。ぎゅーっのほうが強い
const minByStyle = {};
for (const [style, wide] of [['squeeze', false], ['rub', false]]) {
  const fx = new KneadFx();
  fx.start({ stacks: 2, style });
  let minSx = 9, maxSx = 0;
  const circles = [{ which: 'level', x: 60, y: 600, r: 42, angles: [-2.2, -0.9] }, { which: 'web', x: 180, y: 600, r: 48, angles: [-2.2, -0.9] }];
  for (let i = 0; i < 240; i++) { fx.update(1 / 60, true); fx.draw(g, { circles, label: { x: 100, y: 400, turns: 3 } }); const q = fx.squash('level'); minSx = Math.min(minSx, q.sx); maxSx = Math.max(maxSx, q.sx); }
  minByStyle[style] = minSx;
  if (wide) assert.ok(maxSx > 1.02, `${style}：横へむにゅっ`);
  else assert.ok(minSx < 0.95, `${style}：にぎりこまれる（${minSx.toFixed(3)}）`);
  assert.ok(fx.words.length + fx.hearts.length > 0 || fx.marks.length > 0, `${style}：言葉・ハート・指のあと`);
}
assert.ok(minByStyle.squeeze < minByStyle.rub, 'ぎゅーっは、もみもみより強くにぎる');
console.log('onoma: ok');
