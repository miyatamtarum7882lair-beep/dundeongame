// File: src/app/windowEvents.js
// 窓の出来事（2026-12-27。src/main.js から切り出し）：ボタンの音・音の使い始め・窓を離れたら止める・全画面
import { flushSave, saveNow, scheduleSave } from '../core/storage.js';
import { onFullscreenChange, isApp, isFullscreen, setFullscreen } from '../core/shell.js';
import { audio, bgm, clock, save } from './core.js';

// 2026-12-11：画面のボタンを押した音。押した処理が自分で音を鳴らさなかったときだけ、小さく鳴らす（二重に鳴らない）
//   閉じる・戻る・やめる などは uiClose、ほかは uiTab
const UI_CLOSE_RE = /閉じる|もどる|戻る|やめる|キャンセル|とじる|^[×✕]$|^←/;
document.addEventListener('click', (ev) => {
  const b = ev.target?.closest?.('button');
  if (!b || b.disabled || b.dataset.silent) return;
  const n = audio.seCalls ?? 0;
  const label = (b.textContent ?? '').trim();
  setTimeout(() => { if ((audio.seCalls ?? 0) === n) audio.playSE(UI_CLOSE_RE.test(label) ? 'uiClose' : 'uiTab'); }, 0);
}, true);

// 最初のキー入力かクリックで、音を使えるようにする
const unlockAudio = () => {
  audio.unlock();
  bgm.sync();
};
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

// タブを離れたら自動でポーズし、閉じる前にセーブする
window.addEventListener('blur', () => clock.pause('blur'));
window.addEventListener('focus', () => clock.resume('blur'));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushSave(save);
});
window.addEventListener('beforeunload', () => saveNow(save));
// 全画面（2026-12-09）：アプリでは、前に全画面で遊んでいたら全画面で始める。切り替えたら（F11・設定）覚えておく
onFullscreenChange((on) => {
  if (save.settings.fullscreen === on) return;
  save.settings.fullscreen = on;
  scheduleSave(save);
});
if (isApp() && save.settings.fullscreen) isFullscreen().then((on) => { if (!on) setFullscreen(true); });
