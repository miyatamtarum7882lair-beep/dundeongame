// File: src/app/docks.js
// 画面の端のボタン（2026-12-27。src/main.js から切り出し）：マウスだけで遊ぶボタン・拠点の用事の帯・技の回想の操作盤
import { fitLayers } from '../core/renderScale.js';
import { B } from '../data/balance.js';
import { MouseHud } from '../ui/mouseHud.js';
import { BaseDock } from '../ui/baseDock.js';
import { FxLabPanel } from '../ui/fxLabPanel.js';
import { layers, save, audio, clock, combat, exploration, floatLog } from './core.js';
import { atBase } from './scene.js';
import { baseDockAction, baseDockState } from './camp.js';
import { openStatus } from './menus.js';
import { endRecollection } from './recollection.js';
import { pushExploreAction } from './playInput.js';

const refit = () => {
  fitLayers(layers, B, save.settings.integerScaleOnly);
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
    pause: () => { audio.playSE('uiTab'); if (clock.reasons.has('esc')) clock.togglePause('esc'); }
  }
});

// 拠点の用事の帯（2026-12-15）：拠点でできることを、右に並べる。押すと歩かずにすぐ開く
export const baseDock = new BaseDock({ container: layers.container, B, save, act: (k, arg) => baseDockAction(k, arg), state: () => baseDockState(), playSE: (id) => audio.playSE(id) });

// 技の回想の操作盤（2026-12-18。combat ができてから）
export const fxLabPanel = new FxLabPanel({ container: layers.container, B, combat, exploration, onEnd: () => { audio.playSE('uiClose'); endRecollection(); }, playSE: (id) => audio.playSE(id), note: (text) => floatLog.push({ text: `技の回想：${text}`, color: 'pink', mark: '✦' }) });
