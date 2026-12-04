// File: tools/test-text-layout.mjs
// 2026-12-04：大きな文字・吹き出しの並べ直し（ui/battleFx.js の layoutText）
//   重ならない（文字どうし・吹き出しどうし・文字と吹き出し）・敵の名札をよける・女の子の体に重なると薄い・同じ台詞はまとめる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
globalThis.Path2D ??= class { constructor() {} addPath() {} };
const { BattleFx } = await import('../src/ui/battleFx.js');
const { viewZoom } = await import('../src/ui/viewZoom.js');
viewZoom.persp.on = false;

function make(obstacles = {}) {
  const fx = new BattleFx(B, { hearts: null, kissMarks: null, getCam: () => ({ x: 0, y: 0 }), getSettings: () => ({ flashback: 'full' }) });
  fx.getObstacles = () => obstacles;
  return fx;
}
/** 画面の四角（layoutText と同じ測り方。位置の確かめ用） */
function rect(fx, it) {
  const p = fx.toScreen(it.x, it.y);
  const y = p.y + (it.layDy ?? 0);
  if (it.kind === 'bubble') return { x0: p.x - it.w / 2, x1: p.x + it.w / 2, y0: y - 46, y1: y - 12 };
  const cy = y - it.rise * (1 - Math.pow(1 - it.age / it.life, 2));
  return { x0: p.x - it.w / 2, x1: p.x + it.w / 2, y0: cy - it.size * 0.6, y1: cy + it.size * 0.6 };
}
const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const age = (fx, sec) => { for (const it of fx.items) it.age += sec; };

// ---- 吹き出し 2 つと大きな文字 1 つを、同じ場所に：重ならない ----
{
  const fx = make();
  fx.fire({ type: 'bubble', x: 600, y: 400, text: 'ふふ、つかまえた♡' });
  age(fx, 0.1);
  fx.fire({ type: 'bubble', x: 610, y: 402, text: 'こっちも見て？' });
  age(fx, 0.1);
  fx.fire({ type: 'callout', x: 600, y: 370, text: '捕まった――！', size: 24, rise: 0 });
  for (let i = 0; i < 40; i++) fx.layoutText();
  const its = fx.items.filter((it) => it.kind === 'bubble' || it.kind === 'callout');
  assert.equal(its.length, 3);
  for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++) assert.ok(!overlap(rect(fx, its[i]), rect(fx, its[j])), `${its[i].text} と ${its[j].text} が重ならない`);
}
// ---- 敵の名札をよける ----
{
  const label = { x0: 540, x1: 660, y0: 340, y1: 400 };
  const fx = make({ labels: [label] });
  fx.fire({ type: 'bubble', x: 600, y: 420, text: 'もっと近くに来て♡' });
  for (let i = 0; i < 40; i++) fx.layoutText();
  const it = fx.items.find((x) => x.kind === 'bubble');
  assert.ok(!overlap(rect(fx, it), label), '名札と重ならない');
}
// ---- 女の子の体に重なる文字は薄く ----
{
  const fx = make({ girls: [{ x: 600, y: 400, s: 1 }] });
  fx.fire({ type: 'callout', x: 600, y: 360, text: '吸われていく……', size: 20, rise: 0 });
  fx.layoutText();
  assert.ok(fx.items.find((x) => x.kind === 'callout').layDim < 1, '女の子の体の上は薄い');
  const fx2 = make({ girls: [{ x: 200, y: 400, s: 1 }] });
  fx2.fire({ type: 'callout', x: 600, y: 360, text: '吸われていく……', size: 20, rise: 0 });
  fx2.layoutText();
  assert.equal(fx2.items.find((x) => x.kind === 'callout').layDim, 1, '離れていれば、そのまま');
}
// ---- 同じ台詞は、まとめる ----
{
  const fx = make();
  fx.fire({ type: 'bubble', x: 300, y: 300, text: 'ごちそうさま♡' });
  fx.fire({ type: 'bubble', x: 700, y: 300, text: 'ごちそうさま♡' });
  assert.equal(fx.items.filter((x) => x.kind === 'bubble').length, 1);
}
// ---- 上の HUD にはかからない（上が詰まっていれば下へ） ----
{
  const fx = make({ labels: [{ x0: 500, x1: 700, y0: 40, y1: 120 }] });
  fx.fire({ type: 'bubble', x: 600, y: 150, text: '上は、ふさがってる' });
  for (let i = 0; i < 40; i++) fx.layoutText();
  const r = rect(fx, fx.items.find((x) => x.kind === 'bubble'));
  assert.ok(r.y0 >= 100, 'HUD の下');
  assert.ok(r.y0 >= 120, '名札の下へよけた');
}
console.log('text layout: ok');
