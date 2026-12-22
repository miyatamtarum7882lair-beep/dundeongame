// File: src/ui/webCard.js
// 図鑑のスキルウェブ：全体図（ui/webWorld.js）を、その子を真ん中にして切り抜いた表示。
//   ドラッグで動かし、ホイールで拡大縮小できる。隣り合う子との連携技のノードも見える。文字はカーソルを合わせたときだけ
import { el, card } from './uiKit.js';
import { CLIMAX_KINDS } from '../data/climaxKinds.js';
import { createWebViewer } from './webWorld.js';

/**
 * @param {object} view battle/skillTree.js の treeView
 * @param {{ save, B, id: string, title?: string, fill?: boolean, height?: number }} o
 *   fill（2026-12-15）：決まった高さにせず、親の残りの高さいっぱいに広がる（図鑑の 3 段組み）
 */
export function buildWebCard(view, { save, B, id, title = 'スキルウェブ', fill = false, height = 560 } = {}) {
  const box = card(view.complete ? `${title}（中央まで開いた）` : title);
  const area = el('div', '', fill
    ? { position: 'relative', flex: '1', minHeight: '280px', borderRadius: '12px', border: '1px solid #ffffff1a', overflow: 'hidden' }
    : { position: 'relative', height: `${height}px`, borderRadius: '12px', border: '1px solid #ffffff1a' });
  box.append(area);
  const tools = el('div', '', { display: 'flex', gap: '8px', alignItems: 'center', marginTop: '6px', fontSize: '12px', color: '#9c8aa3', flexWrap: 'wrap' });
  box.append(tools);
  const mk = (label, fn) => {
    const b = el('button', label, { padding: '3px 10px', borderRadius: '8px', border: '1px solid #6b5a75', background: 'linear-gradient(180deg, #362a3f, #231b2a)', color: '#fff', cursor: 'pointer', font: 'inherit' });
    b.addEventListener('click', fn);
    tools.append(b);
  };
  let viewer = null;
  // 外枠（半径 680）まで、ちょうど入る倍率（2026-12-20：形の外枠が付いて、ウェブが大きくなった）
  const fit = () => Math.max(0.3, Math.min(0.62, (Math.min(area.clientWidth, area.clientHeight) - 28) / 1400));
  // 図鑑の DOM に入ってから作る（大きさが決まってから）
  requestAnimationFrame(() => {
    viewer = createWebViewer({ save, B, container: area, focusId: id, zoom: fit() });
  });
  mk('＋', () => viewer?.zoomBy(1.3));
  mk('－', () => viewer?.zoomBy(1 / 1.3));
  mk('この子へ戻る', () => viewer?.focus(id, fit()));
  tools.append(el('span', 'ドラッグで動かす・ホイールで拡大縮小・カーソルを合わせると説明（となりの子との連携技も見られる）'));
  if (view.favorite?.length) {
    box.append(el('div', `得意な果て方：${view.favorite.map((k) => CLIMAX_KINDS[k]?.label ?? k).join('・')}（その果て方をすると、よく伸びる）`, { fontSize: '12px', color: '#ffb9dc', marginTop: '8px' }));
  }
  return box;
}
