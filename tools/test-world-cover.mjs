// File: tools/test-world-cover.mjs
// 透けない・画面いっぱいの画面の下では、マップを描かない（2026-12-19。ui/worldCover.js）：
//   登録した根が body に付いていて、濃さが 1 のあいだだけ「隠れている」・出てくる途中（濃さ < 1）は隠れていない・
//   外れた根は忘れる・確かめ用のスイッチ・app/render.js が、マップの入れかわりを見てから描くのをやめている
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerWorldCover, worldCovered, worldCoverCount, worldCoverDebug } from '../src/ui/worldCover.js';

const fake = (style = {}) => ({ isConnected: true, style: { display: '', visibility: '', opacity: '', ...style } });

// 1. 何も登録していなければ、隠れていない
assert.equal(worldCovered(), false);

// 2. 付いている・濃さ 1（何も書いていない）：隠れている
const a = registerWorldCover(fake());
assert.equal(worldCovered(), true);
assert.equal(worldCoverDebug.skipped, 1, '描かなかったコマを数える');

// 3. 出てくる途中（濃さ 0）・見えない：隠れていない
a.style.opacity = '0';
assert.equal(worldCovered(), false);
a.style.opacity = '1';
assert.equal(worldCovered(), true);
a.style.display = 'none';
assert.equal(worldCovered(), false);
a.style.display = '';
a.style.visibility = 'hidden';
assert.equal(worldCovered(), false);
a.style.visibility = '';

// 4. スイッチ：off のあいだは、隠れていても描く
worldCoverDebug.off = true;
assert.equal(worldCovered(), false);
worldCoverDebug.off = false;
assert.equal(worldCovered(), true);

// 5. body から外れた根は、忘れる
a.isConnected = false;
assert.equal(worldCovered(), false);
assert.equal(worldCoverCount(), 0);

// 6. ブラウザ：計算された濃さで決める（transition の途中は、style.opacity が 1 でも、まだ薄い）
{
  const b = registerWorldCover(fake({ opacity: '1' }));
  let computed = { display: 'flex', visibility: 'visible', opacity: '0.4' };
  globalThis.getComputedStyle = () => computed;
  assert.equal(worldCovered(), false, '濃さが 1 になるまでは、マップを描く');
  computed = { display: 'flex', visibility: 'visible', opacity: '1' };
  assert.equal(worldCovered(), true);
  computed = { display: 'none', visibility: 'visible', opacity: '1' };
  assert.equal(worldCovered(), false);
  delete globalThis.getComputedStyle;
  b.isConnected = false;
  assert.equal(worldCovered(), false);
}

// 7. 登録している画面：どれも、根の背景が透けない（rgba・blur が無い）
for (const [file, bg] of [
  ['src/ui/heroWebView.js', "background: 'radial-gradient(ellipse at center, #141a3a 0%, #07080f 75%)'"],
  ['src/ui/webMapView.js', "background: '#0b0810'"],
  ['src/ui/webRecapView.js', "background: '#0b0810'"],
  ['src/ui/titleScreen.js', "background: 'radial-gradient(ellipse at 50% 38%, #3a1640 0%, #1a0b22 55%, #07040b 100%)'"],
  ['src/ui/enemyChoiceView.js', "background: '#180d26'"]
]) {
  const src = fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  assert.ok(src.includes('registerWorldCover(root)'), `${file} は登録している`);
  assert.ok(src.includes(bg), `${file} の根の背景は透けない色`);
  const at = src.indexOf("position: 'fixed', inset: '0'");
  assert.ok(at >= 0 && src.indexOf(bg) - at < 400 && src.indexOf(bg) > at, `${file}：その色は、画面いっぱいの根のもの`);
}
// 半分透ける画面は、登録しない
for (const file of ['src/ui/girlCodexView.js', 'src/ui/companionView.js', 'src/ui/campBoardView.js', 'src/ui/webAltarView.js', 'src/ui/statusView.js']) {
  assert.ok(!fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').includes('registerWorldCover'), `${file} は登録しない`);
}

// 8. app/render.js：マップが入れかわったコマは、隠れていても描く
{
  const src = fs.readFileSync(new URL('../src/app/render.js', import.meta.url), 'utf8');
  assert.ok(src.includes('if (drawnMap !== exploration.map || !worldCovered()) {'), '描くかどうかの条件');
  assert.ok(src.includes('drawnMap = exploration.map;'));
}

console.log('test-world-cover: ok');
