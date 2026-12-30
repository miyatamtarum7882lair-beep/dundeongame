// File: src/app/docks.js
// 画面の端のボタン（2026-12-27。src/main.js から切り出し）：マウスだけで遊ぶボタン・拠点の用事の帯・技の回想の操作盤
import { B } from '../data/balance.js';
import { MouseHud } from '../ui/mouseHud.js';
import { PauseView } from '../ui/pauseView.js';
import { keyNote } from '../data/keys.js';
import { saveNow } from '../core/storage.js';
import { isApp, quitGame } from '../core/shell.js';
import { BaseDock } from '../ui/baseDock.js';
import { FxLabPanel } from '../ui/fxLabPanel.js';
import { layers, save, audio, clock, combat, exploration, floatLog, fitScreen } from './core.js';
import { atBase } from './scene.js';
import { baseDockAction, baseDockState } from './camp.js';
import { openStatus, openMenu, openGuide } from './menus.js';
import { endRecollection } from './recollection.js';
import { pushExploreAction } from './playInput.js';

const refit = () => {
  fitScreen();
  mouseHud.fit();
  baseDock.fit();
  fxLabPanel.fit();
};

window.addEventListener('resize', refit);

// マウスだけで遊ぶための、画面上の操作ボタン
export const mouseHud = new MouseHud({
  container: layers.container,
  B,
  actions: {
    menu: () => { if (!atBase()) openStatus(); },   // 2026-12-15：押すと、すぐステータス
    interact: () => pushExploreAction({ action: 'interact', source: 'pointer' }),
    pause: () => { audio.playSE('uiTab'); clock.pause('esc'); }
  }
});

// Esc の一時停止の小窓（2026-12-28）。設定は、拘束の最中でも開ける
const unpause = () => { audio.playSE('uiTab'); clock.resume('esc'); };
export const pauseView = new PauseView({
  B, save,
  items: () => [
    { label: '再開（Esc）', act: unpause, primary: true },
    ...(atBase() || combat.bound ? [] : [{ label: `ステータス${keyNote('menu')}`, act: () => openStatus() }]),
    { label: '設定', act: () => openMenu('settings') },
    { label: '遊び方', act: () => openGuide() },
    ...(save.sandboxBackup && exploration.arena ? [{ label: exploration.exitWord, act: () => { unpause(); endRecollection(); }, note: '結果は残りません' }] : []),   // 2026-12-31：終え方が、左上の階段だけだった
    ...(isApp() ? [{ label: 'セーブして終了', act: () => { saveNow(save); quitGame(); }, note: quitNote() }] : [])
  ]
});
/** 終えると失うもの（いつも見えるところに。docs/ui-rules.md） */
function quitNote() {
  if (atBase()) return '';
  return save.sandboxBackup ? 'この回想は、残りません' : exploration.haven ? '次は、この部屋からになります' : '次は、この階の始めからになります';
}

// 拠点の用事の帯（2026-12-15）：拠点でできることを、右に並べる。押すと歩かずにすぐ開く
export const baseDock = new BaseDock({ container: layers.container, B, save, act: (k, arg) => baseDockAction(k, arg), state: () => baseDockState(), playSE: (id) => audio.playSE(id) });

// 技の回想の操作盤（2026-12-18。combat ができてから）
export const fxLabPanel = new FxLabPanel({ container: layers.container, B, combat, exploration, onEnd: () => { audio.playSE('uiClose'); endRecollection(); }, playSE: (id) => audio.playSE(id), note: (text) => floatLog.push({ text: `技の回想：${text}`, color: 'pink', mark: '✦' }) });
