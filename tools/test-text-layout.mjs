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

// ---- 吹き出し 2 つと大きな文字 1 つを、同じ場所に：吹き出しは、その子の頭の上のまま（少し透ける）。大きな文字は、吹き出しをよける（2026-12-06） ----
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
  const bs = its.filter((it) => it.kind === 'bubble');
  for (const b of bs) { assert.equal(b.layDy, 0, `${b.text} は、上へずれない`); assert.ok(b.layDim < 1 && b.layDim >= 0.6, '少し透ける'); }
  const co = its.find((it) => it.kind === 'callout');
  for (const b of bs) assert.ok(!overlap(rect(fx, co), rect(fx, b)), `大きな文字は、${b.text} をよける`);
}
// ---- 吹き出しは、敵の名札をよけない（その子の頭の上に、少し透けて重なる。2026-12-06） ----
{
  const label = { x0: 540, x1: 660, y0: 340, y1: 400 };
  const fx = make({ labels: [label] });
  fx.fire({ type: 'bubble', x: 600, y: 420, text: 'もっと近くに来て♡' });
  for (let i = 0; i < 40; i++) fx.layoutText();
  const it = fx.items.find((x) => x.kind === 'bubble');
  assert.equal(it.layDy, 0, '名札をよけて上へ行かない');
  assert.ok(it.layDim < 1, '少し透けて、名札も見える');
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
  fx.fire({ type: 'bubble', x: 600, y: 120, text: '上は、ふさがってる' });
  for (let i = 0; i < 40; i++) fx.layoutText();
  const r = rect(fx, fx.items.find((x) => x.kind === 'bubble'));
  assert.ok(r.y0 >= 100, 'HUD の下');
}
// ---- 順番待ち（2026-12-07）：同じあたりに大きな文字が一度に来ると（絶頂が弾けた瞬間など）、2 つずつ・間をあけて順に出す ----
{
  const fx = make();
  const words = ['びゅー♡', '〈寸止めの決壊〉', 'イけ♡', '焦らしが上手くなった', 'お尻に弱い +7%', '── 刻まれた ──'];
  for (const [i, t] of words.entries()) fx.fire({ type: 'callout', x: 600 + 20 * i, y: 300, text: t, size: 24 });
  const shown = () => fx.items.filter((it) => it.kind === 'callout').length;
  assert.equal(shown(), 2, '一度に出るのは 2 つまで');
  assert.equal(fx.calloutWait.length, 4, '残りは順番を待つ');
  let maxLive = 0;
  for (let t = 0; t < 4; t += 0.05) { fx.update(0.05); maxLive = Math.max(maxLive, fx.items.filter((it) => it.kind === 'callout' && it.age < it.life * 0.85).length); }
  assert.equal(fx.calloutWait.length, 0, 'やがて、ぜんぶ出る');
  assert.ok(maxLive <= 3, `同じあたりに同時に見えるのは 3 つまで（消えかけを除く。${maxLive}）`);
  // 離れた場所の文字は待たない・pace: false は待たない
  fx.fire({ type: 'callout', x: 600, y: 300, text: 'A', size: 24 });
  fx.fire({ type: 'callout', x: 600, y: 300, text: 'B', size: 24 });
  fx.fire({ type: 'callout', x: 600, y: 300, text: 'C', size: 24 });
  fx.fire({ type: 'callout', x: 1200, y: 600, text: '遠く', size: 24 });
  fx.fire({ type: 'callout', x: 600, y: 300, text: '3', size: 60, pace: false });
  assert.ok(fx.items.some((it) => it.text === '遠く') && fx.items.some((it) => it.text === '3'), '離れた文字・数え上げの数字は、すぐ出る');
  assert.ok(fx.calloutWait.some((w) => w.e.text === 'C'), '同じあたりの 3 つめは待つ');
  // 待ちすぎたものは捨てる
  fx.calloutWait.push({ e: { type: 'callout', x: 600, y: 300, text: '古い', size: 24 }, wait: 99 });
  fx.update(0.01);
  assert.ok(!fx.calloutWait.some((w) => w.e.text === '古い'), '待ちすぎたものは出さない');
}
// ---- 吹き出しに重なった記録の行は、そのあいだ薄くなる（2026-12-31。手前の子の言葉が、記録の字の下で読めなかった） ----
{
  const { FloatLog } = await import('../src/ui/floatLog.js');
  const log = new FloatLog(B);
  const alphas = {};
  const g = { save() {}, restore() {}, measureText: (t) => ({ width: t.length * 16 }), strokeText() {}, fillText(t) { alphas[t] = this.globalAlpha; } };
  const area = { x: 280, y: 0, w: 700, h: 720 };
  log.push({ text: '重なる行' });
  log.push({ text: 'はなれた行' });
  const frame = (boxes, n = 60) => { for (let i = 0; i < n; i++) { log.update(1 / 60); log.draw(g, area, boxes); } };
  frame([]);
  const [a0, b0] = [alphas['重なる行'], alphas['はなれた行']];
  assert.ok(a0 > 0.7 && b0 > 0.7, 'ふだんは、くっきり');
  const y = area.h - B.floatLog.bottomMarginPx - log.lines[0].y;   // 上の行の、字の下のはし
  const box = { x0: 310, x1: 400, y0: y - 14, y1: y - 4 };
  frame([box], 30);
  assert.ok(alphas['重なる行'] < a0 * 0.3, '重なった行は、薄くなる');
  assert.ok(alphas['はなれた行'] > b0 * 0.9, 'ほかの行は、そのまま');
  frame([{ ...box, x0: 800, x1: 900 }], 60);
  assert.ok(alphas['重なる行'] > a0 * 0.9, '文字の右はしより先なら、重なっていない。離れると、もどる');
  // 文字の並べ直しが、その四角を渡す
  const fx = make();
  fx.layoutText();
  assert.deepEqual(fx.textBoxes, [], '何も出ていなければ、空');
  fx.fire({ type: 'bubble', x: 600, y: 640, text: 'こっち♡' });
  fx.layoutText();
  assert.equal(fx.textBoxes.length, 1);
  assert.ok(fx.textBoxes[0].x0 < 600 && fx.textBoxes[0].x1 > 600 && fx.textBoxes[0].y1 < 640, '吹き出しの四角');
}
console.log('text layout: ok');
