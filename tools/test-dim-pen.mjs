// File: tools/test-dim-pen.mjs
// 2026-12-27：見えていない置き物を暗く描くペン（ui/dimPen.js）
//   1. 色の計算（明るさ 0.55 倍。透け具合はそのまま） 2. グラデーション・入れ子の保存と戻し 3. 絵は、暗くした写しを 1 回だけ作って貼る
//   4. マップを描くファイルが、g.filter で暗くしていない（1 筆ごとに GPU の層ができて、1 コマ 60〜160 ms になった）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { dimPen, dimColor, DIM_K } from '../src/ui/dimPen.js';

// ---- 1. 色 ----
const k = (v) => Math.round(v * DIM_K);
assert.equal(dimColor('#ffffff'), `rgb(${k(255)},${k(255)},${k(255)})`);
assert.equal(dimColor('#fff'), dimColor('#ffffff'), '短い書き方も同じ');
assert.equal(dimColor('rgba(10, 20, 30, 0.4)'), `rgba(${k(10)},${k(20)},${k(30)},0.4)`, '透け具合は変えない');
assert.equal(dimColor('#ff000080'), `rgba(${k(255)},0,0,${128 / 255})`);
assert.equal(dimColor('rgba(255,255,255,1e-7)'), `rgba(${k(255)},${k(255)},${k(255)},1e-7)`, 'とても小さい数の書き方');

// ---- 偽の画面：塗りの色と、呼んだ名前を覚える ----
function fake() {
  const log = [];
  const stack = [];
  const t = {
    canvas: {}, fillStyle: '#000000', strokeStyle: '#000000', filter: 'none', globalAlpha: 1, lineWidth: 1, log,
    save() { stack.push({ fillStyle: t.fillStyle, strokeStyle: t.strokeStyle, filter: t.filter, globalAlpha: t.globalAlpha }); },
    restore() { Object.assign(t, stack.pop()); },
    beginPath() {}, arc() {},
    fill() { log.push(['fill', t.fillStyle, t.filter]); },
    fillRect() { log.push(['fillRect', t.fillStyle, t.filter]); },
    stroke() { log.push(['stroke', t.strokeStyle, t.filter]); },
    drawImage() { log.push(['drawImage', '', t.filter]); },
    createLinearGradient() { const stops = []; return { stops, addColorStop(o, c) { stops.push([o, c]); } }; }
  };
  return t;
}

// ---- 2. 塗り・線・グラデーション・保存と戻し ----
{
  const t = fake();
  let g = t;
  g.save();
  g = dimPen(g);
  g.globalAlpha *= 0.5;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 1, 1);
  g.save();
  g.fillStyle = '#804020';
  g.beginPath(); g.arc(0, 0, 1, 0, 1); g.fill();
  g.restore();
  g.fillRect(0, 0, 1, 1);
  g.strokeStyle = 'rgba(200,100,50,0.5)';
  g.stroke();
  const gr = g.createLinearGradient(0, 0, 1, 1);
  gr.addColorStop(0, '#ffffff');
  assert.deepEqual(gr.stops, [[0, dimColor('#ffffff')]], 'グラデーションの色も暗く');
  g.fillStyle = gr;
  assert.equal(t.fillStyle, gr);
  g.restore();
  assert.deepEqual(t.log.map((l) => l[1]), [dimColor('#ffffff'), dimColor('#804020'), dimColor('#ffffff'), dimColor('rgba(200,100,50,0.5)')]);
  assert.ok(t.log.every((l) => l[2] === 'none'), 'フィルターは使わない');
  assert.equal(t.globalAlpha, 1, 'はじめの状態に戻る');
  assert.equal(t.fillStyle, '#000000');
}

// ---- 3. 絵の写し・同じ画面には同じペン・二重に暗くしない・明るさごとに別のペン ----
{
  let made = 0;
  globalThis.document = { createElement: () => { made += 1; const c = { width: 0, height: 0 }; c.getContext = () => fake(); return c; } };
  const t = fake();
  const got = [];
  t.drawImage = (img) => got.push(img);
  const img = { width: 8, height: 8 };
  const p = dimPen(t);
  p.drawImage(img, 0, 0);
  p.drawImage(img, 5, 5);
  assert.equal(made, 1, '写しは 1 枚だけ作る');
  assert.ok(got[0] !== img && got[0] === got[1] && got[0].width === 8);
  dimPen(t, 0.6).drawImage(img, 0, 0);
  assert.equal(made, 2, '明るさがちがえば、別の写し');
  assert.equal(t.filter, 'none');
  assert.equal(dimPen(t), p);
  assert.notEqual(dimPen(t, 0.6), p);
  assert.equal(dimPen(p), p, 'ペンを渡しても、もう一度は暗くしない');
  assert.equal(dimColor('#646464', 0.6), 'rgb(60,60,60)');
  delete globalThis.document;
}

// ---- 4. マップを描くファイルは、明るさのフィルターを使わない ----
{
  const bad = [];
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.js$/.test(f.name)) look(p); } };
  const look = (p) => {
    const at = p.replaceAll('\\', '/');
    if (at.endsWith('dimPen.js') || at.endsWith('enemyChoiceView.js')) return;   // 選択の画面の背景は、小さな絵に 1 回だけ
    for (const [i, line] of fs.readFileSync(p, 'utf8').split(/\r?\n/).entries()) {
      if (/^\s*(\/\/|\*)/.test(line)) continue;
      if (/\b\w+\.filter\s*=\s*[`'"][^`'"]*brightness/.test(line) && !/style\.filter/.test(line)) bad.push(`${at}:${i + 1}`);
    }
  };
  walk('src/ui');
  assert.deepEqual(bad, [], '暗くするのは dimPen で（フィルターは、塗り 1 回ごとに GPU の層を作る）');
}
console.log('test-dim-pen: ok');
