// File: src/ui/gameMenu.js
// メニューの画面（ひとつずつ独立。タブは無い）。拠点のそれぞれの置き物から開く（ステータスは ui/statusView.js）。
//   図鑑       … 出会った敵の一枚絵・チャームポイント・技（進化・上位技・その技で負けた回数）・負け癖・絆。デバッグ操作も兼ねる
//   回想部屋   … 負けた技の回想（再現）と、敵を選んでの模擬戦（結果は保存されない）。デバッグ操作
//   交換所     … 堕ち度の恩恵と、堕ちた者の交換所（勇者のウェブの画面から開く）
//   設定       … 音量（全体・BGM・効果音）など（オルゴール・タイトル）
import { ENEMIES } from '../data/enemies.js';
import { ensureEconomy } from '../battle/economy.js';
import { el, button, closeButton, fitPanel, uiScaleOf } from './uiKit.js';
import { createCodexPage } from './menu/codexPage.js';
import { createRecollectionPage } from './menu/recollectionPage.js';
import { createExchangePage } from './menu/exchangePage.js';
import { createSettingsPage } from './menu/settingsPage.js';
import { createKeysPage } from './menu/keysPage.js';
import { isKey } from '../data/keys.js';

/**
 * メニューの画面をひとつ開く（中身は menu/ の 4 ページ。ここは、外わく・見出し・開け閉め）
 * @param {object} o
 * @param {object} o.save
 * @param {object} o.B
 * @param {string} [o.tab]
 * @param {(id: string) => Promise<CanvasImageSource|null>} o.loadPortrait
 * @param {(volume: object) => void} o.onVolume
 * @param {() => void} o.onSettings 設定を変えた（保存など）
 * @param {(sec: string) => void} [o.onTestSe]
 * @param {(spec: object) => void} o.startRecollection 模擬戦・回想を始める
 * @param {(kind: string) => void} [o.startFxLab] 技の回想を始める（2026-12-18）
 * @param {() => boolean} o.inSandbox
 * @param {() => void} o.endRecollection
 * @param {(actionId: string, opts: object) => {ok:boolean, message:string}} o.runDebug
 * @param {() => void} [o.openDebugSettings]
 * @param {() => void} o.onClose
 */
export function openGameMenu(o) {
  const { save, B } = o;
  const p = ensureEconomy(save.persistent);
  let tab = o.tab ?? 'settings';
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '950', display: 'grid', placeItems: 'center',
    background: 'radial-gradient(ellipse at center, rgba(46,25,55,.9), rgba(6,5,12,.96))', color: '#fff',
    fontFamily: B.ui.fontFamily
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column',
    background: 'rgba(18,13,27,.96)', border: '1px solid #9d668d', borderRadius: '14px', overflow: 'hidden'
  });
  const tabs = el('div', '', { display: 'flex', gap: '14px', padding: '10px 14px 10px 18px', borderBottom: '1px solid #59435e', alignItems: 'center' });
  const body = el('div', '', { flex: '1', overflow: 'auto', padding: '14px 16px' });
  const { renderExchange } = createExchangePage({ o, B, p, save, body, render });   // 堕ちた者の交換所：堕ち度の恩恵と代償・交換できる品
  const { renderRecollection } = createRecollectionPage({ o, B, p, close, save, body, render });   // 回想部屋：負けた技の回想・敵を選んでの模擬戦
  const { renderCodex } = createCodexPage({ o, B, p, body, render });   // 図鑑：出会った子の一覧と、1 人ぶんのページ
  panel.append(tabs, body);
  root.append(panel);
  // 表示の大きさ（設定）に合わせて、パネルを丸ごと拡大する
  const fit = () => fitPanel(panel, { scale: uiScaleOf(save), w: 1040, h: 720 });
  const { renderSettings } = createSettingsPage({ o, B, fit, save, body, openKeys: () => { tab = 'keys'; render(); body.scrollTop = 0; }, render });   // 設定：音量・見た目・操作・セーブデータ
  const { renderKeys, takeKey, leave } = createKeysPage({ o, save, body, render });   // 設定の中の、キーの変更
  fit();

  const TITLES = { codex: '図鑑', recollection: '回想部屋', exchange: '堕ちた者の交換所', settings: '設定', keys: 'キーの変更' };
  if (!TITLES[tab]) tab = 'settings';
  function renderTabs() {
    tabs.replaceChildren();
    tabs.append(el('div', TITLES[tab], { fontSize: '20px', fontWeight: 'bold', color: '#ffd6ec' }));
    if (tab === 'codex') tabs.append(el('div', `出会った子 ${ENEMIES.filter((e) => p.codex.entries[e.id]?.seen).length} / ${ENEMIES.length}`, { fontSize: '14px', color: '#cbbbd0' }));
    if (tab === 'exchange') tabs.append(el('div', `雪辱ポイント ${p.rp ?? 0}`, { fontSize: '16px', fontWeight: 'bold', color: '#9fe3ff' }));
    if (tab === 'recollection') tabs.append(el('div', 'ここでの結果は保存されません', { fontSize: '14px', color: '#cbbbd0' }));
    tabs.append(el('div', '', { flex: '1' }));
    if (tab === 'keys') tabs.append(button('← 設定へ戻る', () => { leave(); tab = 'settings'; render(); body.scrollTop = 0; }, { small: true }));
    tabs.append(closeButton(close));
  }

  function render() {
    renderTabs();
    body.replaceChildren();
    if (tab === 'codex') renderCodex();
    else if (tab === 'recollection') renderRecollection();
    else if (tab === 'exchange') renderExchange();
    else if (tab === 'keys') renderKeys();
    else renderSettings();
  }

  function onKey(ev) {
    ev.stopPropagation();
    if (tab === 'keys' && takeKey(ev)) return;   // キーを待っている
    if (ev.key === 'Escape' || isKey('menu', ev.code)) {
      if (ev.target?.tagName === 'INPUT' && ev.key !== 'Escape') return;
      ev.preventDefault();
      close();
    }
  }
  window.addEventListener('keydown', onKey, true);

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    o.onClose?.();
  }

  render();
  document.body.append(root);
  return { close, isOpen: () => !closed };
}
