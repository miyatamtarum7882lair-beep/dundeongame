// File: src/app/holdButtons.js
// 早送り・目を閉じる・おねだりのボタン（2026-12-27。src/main.js から切り出し）
import { B } from '../data/balance.js';
import { createBegTools } from '../ui/begTools.js';
import { uiScaleOf } from '../ui/uiKit.js';
import { keyNote } from '../data/keys.js';
import { app } from './state.js';
import { audio, exploration, clock, combat, input, floatLog, layers, save, timeMode } from './core.js';
import { atBase, canExplore } from './scene.js';
import { inputGate, recapView } from './battleViews.js';
import { effects, aim } from './mapViews.js';

// 演出の早送り：右下のボタンで入・切（2026-12-09：マウスだけでも）、または Ctrl を押している間（拘束・選択肢・敗北の回想の最中は等速）
let ffToggle = false;
const FF_H = 38;       // ボタンの高さと、画面のはしからのすき間（CSS の画素）
const FF_EDGE = 16;
const ffBadge = document.createElement('button');
ffBadge.type = 'button';
ffBadge.title = '早送り：押すたびに入・切（Ctrl を押している間も早送り）';
Object.assign(ffBadge.style, {
  position: 'fixed', right: `${FF_EDGE}px`, bottom: `${FF_EDGE}px`, height: `${FF_H}px`, boxSizing: 'border-box', zIndex: '960', padding: '0 14px', borderRadius: '12px', cursor: 'pointer',
  font: `bold 16px ${B.ui.fontFamily}`, display: 'none'
});
ffBadge.addEventListener('pointerdown', (ev) => ev.stopPropagation());
ffBadge.addEventListener('click', (ev) => {
  ev.stopPropagation();
  ffBadge.blur();   // スペースキーで押し直さないように
  ffToggle = !ffToggle;
  audio.playSE('tick', { gain: 0.4 });
});
/**
 * 右下の状態の印を、早送りのボタンの上へずらす高さ（論理画素。2026-12-28：印がボタンの下に隠れて、召喚の器などが読めなかった）。
 * ボタンは窓のかどに、印はゲームの画面のかどに付くので、黒い余白が広いときは重ならない
 */
export function ffBadgeLift() {
  const s = layers.scale || 1;
  const gapX = (window.innerWidth - B.render.logicalWidth * s) / 2;
  const gapY = (window.innerHeight - B.render.logicalHeight * s) / 2;
  if (gapX >= FF_EDGE + 120) return 0;   // 「▶▶ 早送り」の幅まで、余白に収まる
  return Math.max(0, (FF_EDGE + FF_H + 6 - gapY) / s - 16);
}
let ffLook = null;
function setFfLook(on, active) {
  const look = `${on}|${active}`;
  if (ffLook === look) return;
  ffLook = look;
  ffBadge.textContent = on ? '▶▶ 早送り' : '▶▶';
  Object.assign(ffBadge.style, on
    ? { color: '#2a1020', background: '#ffb9dc', border: '2px solid #ff6fb5', boxShadow: '0 0 14px rgba(255,111,181,.7)', opacity: active ? '1' : '0.55' }
    : { color: '#ffd6ec', background: 'rgba(42, 8, 32, 0.7)', border: '2px solid #7b4f74', boxShadow: 'none', opacity: '0.75' });
}
document.body.append(ffBadge);
// 敗北の「目を閉じる」：吸い尽くされる演出を、真っ暗なまま早回しで済ませる（音も止める）。
//   中身はそのまま進むので、吸われる量は最後まで見ていたときと同じ（敗北中はもがけないので、損も得もない）
let defeatSkip = false;
const eyesBtn = document.createElement('button');
eyesBtn.textContent = '目を閉じる（演出を飛ばす）';
Object.assign(eyesBtn.style, {
  position: 'fixed', left: '50%', bottom: '28px', transform: 'translateX(-50%)', zIndex: '960', padding: '10px 26px', borderRadius: '14px',
  font: `bold 18px ${B.ui.fontFamily}`, color: '#ffd6ec', background: 'rgba(42, 8, 32, 0.85)', border: '2px solid #ff6fb5',
  boxShadow: '0 0 16px rgba(255,111,181,.55)', cursor: 'pointer', display: 'none'
});
eyesBtn.title = '吸われる量は、最後まで見ていたときと同じです';
eyesBtn.addEventListener('click', () => startDefeatSkip());
document.body.append(eyesBtn);
function startDefeatSkip() {
  if (defeatSkip || !exploration.defeatSeq) return;
  defeatSkip = true;
  audio.setSeSilenced(true);
  Object.assign(effects.blackout, { target: 1, rate: Math.max(effects.blackout.rate, 2.5) });   // すぐに真っ暗に（回想へ進む合図は defeatFade のまま）
}
export function endDefeatSkip() {
  if (!defeatSkip) return;
  defeatSkip = false;
  audio.setSeSilenced(false);
}

// おねだり（2026-12-01）：限界のあいだ、目の前に女の子がいると出るボタン（B キーでも）。押すと、果てさせ方を選ぶ画面
const begBtn = document.createElement('button');
Object.assign(begBtn.style, {
  position: 'fixed', left: '50%', bottom: '240px', transform: 'translateX(-50%)', zIndex: '930', padding: '8px 22px', borderRadius: '14px',
  font: `bold 18px ${B.ui.fontFamily}`, color: '#fff0f8', background: 'linear-gradient(160deg, rgba(255,45,134,.85), rgba(90,10,60,.9))',
  border: '2px solid #ff8fc8', boxShadow: '0 0 18px rgba(255,45,134,.6)', cursor: 'pointer', display: 'none'
});
begBtn.title = '目の前の子に、果てさせ方をおねだりする（早く終わるが、濃く・その部位に弱くなる）';
document.body.append(begBtn);
// 深呼吸・おねだりの画面・B キー・ボタンの配線（ui/begTools.js。2026-12-23 に切り出し）
export const { tryBreath, begReady, openBegView } = createBegTools({
  B, uiScale: () => uiScaleOf(save), clock, combat, exploration, audio, input, floatLog, timeMode, inputGate, aim, recapView, begBtn, isTitleActive: () => app.titleActive, atBase, canExplore
});

exploration.on('begRequest', () => openBegView());   // 限界のあいだの攻撃は、おねだりに（2026-12-01）

export function updateFastForward() {
  const beg = begReady() ? 'block' : 'none';
  if (begBtn.style.display !== beg) { begBtn.style.display = beg; begBtn.textContent = `おねだり♡${keyNote('beg')}`; }
  eyesBtn.style.display = exploration.defeatSeq && !defeatSkip && !recapView.active() && !app.titleActive ? 'block' : 'none';
  if (defeatSkip) {
    clock.speed = B.defeatSkipSpeed ?? 8;
    ffBadge.style.display = 'none';
    return;
  }
  const can = !app.titleActive && timeMode.mode === 'TURN' && !recapView.active();
  const want = ffToggle || Boolean(input.ctrlHeld);
  const on = want && can && !clock.paused;
  clock.speed = on ? B.fastForward?.speed ?? 3 : 1;
  // ボタンはプレイ中ずっと出す（拘束・回想などで効かない間は、入れたままでも薄く）。
  //   2026-12-09：止まっている間（メニュー・画面を開いている・一時停止）は隠す（メニューの上に重なっていた）
  //   2026-12-24：拠点でも隠す（早送りする演出が無い。「拠点の用事」の帯に重なっていた）
  ffBadge.style.display = !app.titleActive && !recapView.active() && !clock.paused && !exploration.base ? 'block' : 'none';
  setFfLook(want, on);
}
