// File: src/ui/webMapView.js
// スキルウェブの全体図（docs/skill-web.md 2 章）。画面いっぱいに ui/webWorld.js の世界を表示する。
//   2 層（2026-12-12）：縮めると 1 層目（子の顔と、種族どうしのノード）、広げると 2 層目（子ごとのウェブ）。1 層目で子を押すと、その子へ寄る
//   ドラッグで動かす・ホイール（＋－）で拡大縮小・カーソルを合わせると説明。ウェブを押すと、その子の図鑑を開く
import { el } from './uiKit.js';
import { registerWorldCover } from './worldCover.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { webOpenCount, WEB_NODE_TOTAL } from '../battle/skillTree.js';
import { createWebViewer, WEB_WORLD } from './webWorld.js';
import { ICON_LABEL, drawIcon } from './webDraw.js';
import { ZONES, WEB_GROW_HINT } from '../data/skillTrees.js';
import { hasCharmSetup } from './girlCodexView.js';

export function openWebMap({ save, B, onPick, onClose }) {
  const p = save.persistent;
  const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '1000', display: 'flex', flexDirection: 'column', background: '#0b0810', color: '#fff', fontSize: '14px' });
  const top = el('div', '', { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 16px', borderBottom: '2px solid #8a6bb066', flexWrap: 'wrap' });
  top.append(el('div', 'スキルウェブ 全体図', { fontSize: '22px', fontWeight: 'bold', color: '#ffb9dc' }));
  const placed = WEB_WORLD.places.filter((s) => s.id && (s.kind ?? 'girl') === 'girl' && ENEMIES_BY_ID[s.id]);
  const sum = placed.reduce((n, s) => n + webOpenCount(p, s.id, B), 0);
  top.append(el('div', `いる子 ${placed.length} / ${WEB_WORLD.places.filter((s) => (s.kind ?? 'girl') === 'girl').length} 人（ほかに堕ちた仲間・エロ仲間）・開いたノード ${sum} / ${placed.length * WEB_NODE_TOTAL}`, { color: '#d9c4e0', fontSize: '13px' }));
  // アイコンの見方
  const legend = el('div', '', { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', fontSize: '12px', color: '#d9c4e0' });
  for (const k of ['skill', 'ult', 'passive', 'debuff', 'stat', 'core', 'link', 'lineage']) {
    const c = el('canvas', '', { width: '18px', height: '18px' });
    c.width = 36; c.height = 36;
    drawIcon(c.getContext('2d'), k, 18, 18, 14, '#ff9fd0');
    const item = el('span', '', { display: 'inline-flex', alignItems: 'center', gap: '3px' });
    item.append(c, ICON_LABEL[k]);
    legend.append(item);
  }
  top.append(legend);
  // 2026-12-14：進む条件（ゾーンの色・ひとこと）。果てるのが、いちばん大きい
  const grow = el('div', '', { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', fontSize: '12px', color: '#d9c4e0', width: '100%' });
  grow.append(el('span', '進む：◎ 果てる', { color: '#ffb9dc', fontWeight: 'bold' }));
  for (const [z, hint] of Object.entries(WEB_GROW_HINT)) grow.append(el('span', `● ${ZONES[z].label}　${hint}`, { color: ZONES[z].color }));
  top.append(grow);
  top.append(el('div', '', { flex: '1' }));
  root.append(top);
  const wrap = el('div', '', { flex: '1', position: 'relative' });
  root.append(wrap);
  root.append(el('div', 'ドラッグで動かす・ホイールで拡大縮小（縮めると顔と種族どうしのノード、広げるとウェブ）・顔を押すと、その子へ寄る・ウェブを押すと、その子の図鑑を開く', { padding: '6px 16px', color: '#9c8aa3', fontSize: '12px', borderTop: '1px solid #ffffff14' }));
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
    const b = el('button', label, { padding: '6px 12px', borderRadius: '10px', border: '1px solid #6b5a75', background: '#2a2030', color: '#fff', cursor: 'pointer', font: 'inherit' });
    b.addEventListener('click', fn);
    top.append(b);
  };
  btn('＋', () => viewer.zoomBy(1.3));
  btn('－', () => viewer.zoomBy(1 / 1.3));
  btn('全体', () => viewer.fitAll());
  btn('閉じる（Esc）', () => { close(); onClose?.(); });

  const onKey = (ev) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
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
