// File: src/ui/webMapView.js
// 女の子のウェブの全体図（docs/skill-web.md 2 章）。画面いっぱいに ui/webWorld.js の世界を表示する。
//   2 層（2026-12-12）：縮めると 1 層目（子の顔と、種族どうしのノード）、広げると 2 層目（子ごとのウェブ）。1 層目で子を押すと、その子へ寄る
//   ドラッグで動かす・ホイール（＋－）で拡大縮小・カーソルを合わせると説明。ウェブを押すと、その子の図鑑を開く
import { el, button, closeButton, helpTip, fitBar, uiScaleOf } from './uiKit.js';
import { registerWorldCover } from './worldCover.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { webOpenCount, WEB_NODE_TOTAL } from '../battle/skillTree.js';
import { createWebViewer, WEB_WORLD } from './webWorld.js';
import { drawIcon } from './webDraw.js';
import { ICON_LABEL } from '../data/webLayout.js';
import { ZONES, WEB_GROW_HINT } from '../data/skillTrees.js';
import { hasCharmSetup } from './girlCodexView.js';

export function openWebMap({ save, B, onPick, onClose }) {
  const p = save.persistent;
  const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '1000', display: 'flex', flexDirection: 'column', background: '#0b0810', color: '#fff', fontSize: '14px' });
  const top = el('div', '', { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 16px', borderBottom: '1px solid #ffffff22', whiteSpace: 'nowrap' });
  top.append(el('div', '女の子のウェブ 全体図', { fontSize: '22px', fontWeight: 'bold', color: '#ffb9dc' }));
  const placed = WEB_WORLD.places.filter((s) => s.id && (s.kind ?? 'girl') === 'girl' && ENEMIES_BY_ID[s.id]);
  const sum = placed.reduce((n, s) => n + webOpenCount(p, s.id, B), 0);
  top.append(el('div', `ノード ${sum} / ${placed.length * WEB_NODE_TOTAL}`, { color: '#e6d8ea', fontSize: '14px' }), el('div', '', { flex: '1' }));
  // 見方（「？」に入れる）：動かし方・アイコン・進む条件
  const guide = () => {
    const box = el('div', '', { display: 'flex', flexDirection: 'column', gap: '10px' });
    box.append(el('div', 'ドラッグで動かす・ホイールで拡大\n顔を押すと寄る。ウェブを押すと図鑑'), el('div', '♛：淫魔城に来る子（ウェブの育った順）', { color: '#ffd34d' }), legend, grow);
    return box;
  };
  const legend = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(4, auto)', justifyContent: 'start', gap: '4px 14px', alignItems: 'center' });
  for (const k of ['skill', 'ult', 'talent', 'passive', 'debuff', 'stat', 'core', 'link', 'lineage']) {
    const c = el('canvas', '', { width: '18px', height: '18px' });
    c.width = 36; c.height = 36;
    drawIcon(c.getContext('2d'), k, 18, 18, 14, '#ff9fd0');
    const item = el('span', '', { display: 'inline-flex', alignItems: 'center', gap: '3px' });
    item.append(c, ICON_LABEL[k]);
    legend.append(item);
  }
  // 2026-12-14：進む条件（ゾーンの色・ひとこと）。果てるのが、いちばん大きい
  const grow = el('div', '', { display: 'flex', flexDirection: 'column', gap: '2px' });
  grow.append(el('div', 'あなたが果てると、いちばん進む。ほかに：'));
  for (const [z, hint] of Object.entries(WEB_GROW_HINT)) grow.append(el('div', `${ZONES[z].label}：${hint}`, { color: ZONES[z].color }));
  root.append(top);
  const wrap = el('div', '', { flex: '1', position: 'relative' });
  root.append(wrap);
  document.body.append(root);
  registerWorldCover(root);   // 透けない・画面いっぱい：下のマップを描かない（2026-12-19）

  const viewer = createWebViewer({
    save, B, container: wrap,
    onOpenGirl: (id, place, layer) => {
      if (layer === 1) { viewer.flyFocus(id); return; }
      if ((place?.kind ?? 'girl') !== 'girl' || !hasCharmSetup(p, id)) return;
      close();
      onPick?.(id);
    }
  });
  const btn = (label, fn) => {
    top.append(button(label, fn, { small: true }));
  };
  btn('拡大', () => viewer.zoomBy(1.3));
  btn('縮小', () => viewer.zoomBy(1 / 1.3));
  btn('全体', () => viewer.fitAll());
  top.append(helpTip(guide, { label: '全体図の見方', width: 460 }), closeButton(() => { close(); onClose?.(); }));
  fitBar(top, uiScaleOf(save));

  const onKey = (ev) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopPropagation();   // ゲームの操作まで届くと、閉じたあとに、ポーズが開いてしまう
    close();
    onClose?.();
  };
  function close() {
    window.removeEventListener('keydown', onKey, true);
    viewer.destroy();
    root.remove();
  }
  window.addEventListener('keydown', onKey, true);
  return { close, viewer };
}
