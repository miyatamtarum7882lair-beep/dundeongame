// File: src/ui/webCard.js
// 図鑑の、その子のウェブ：全体図（ui/webWorld.js）を、その子を真ん中にして切り抜いた表示。
//   ドラッグで動かし、ホイールで拡大縮小できる。隣り合う子との連携技のノードも見える。文字はカーソルを合わせたときだけ
import { el, button, card } from './uiKit.js';
import { CLIMAX_KINDS } from '../data/climaxKinds.js';
import { createWebViewer } from './webWorld.js';

/**
 * @param {object} view battle/skillTree.js の treeView
 * @param {{ save, B, id: string, title?: string, fill?: boolean, height?: number }} o
 *   fill（2026-12-15）：決まった高さにせず、親の残りの高さいっぱいに広がる（図鑑の 3 段組み）
 */
export function buildWebCard(view, { save, B, id, title = 'ウェブ', fill = false, height = 560 } = {}) {
  const box = card(view.complete ? `${title}（中央まで開いた）` : title, { help: 'ドラッグで動かし、ホイールで拡大・縮小します。ノードにカーソルを合わせると、効き目が出ます。となりの子との連携技も見られます。' });
  const area = el('div', '', fill
    ? { position: 'relative', flex: '1', minHeight: '280px', borderRadius: '12px', border: '1px solid #ffffff1a', overflow: 'hidden' }
    : { position: 'relative', height: `${height}px`, borderRadius: '12px', border: '1px solid #ffffff1a' });
  box.append(area);
  const tools = el('div', '', { display: 'flex', gap: '8px', alignItems: 'center', marginTop: '8px', flexWrap: 'wrap' });
  box.append(tools);
  const mk = (label, fn) => {
    tools.append(button(label, fn, { small: true }));
  };
  let viewer = null;
  // 外枠（半径 680）まで、ちょうど入る倍率（2026-12-20：形の外枠が付いて、ウェブが大きくなった。小さな枠でも、上下が切れない。倍率が小さいと、顔の層に替わるので、開くとき・戻るときは、ウェブの層に決める：2026-12-25）
  const fit = () => Math.max(0.16, Math.min(0.62, (Math.min(area.clientWidth, area.clientHeight) - 28) / 1400));
  // 図鑑の DOM に入ってから作る（大きさが決まってから）
  requestAnimationFrame(() => {
    viewer = createWebViewer({ save, B, container: area, focusId: id, zoom: fit() });
    viewer.showLayer(2);
  });
  mk('拡大', () => viewer?.zoomBy(1.3));
  mk('縮小', () => viewer?.zoomBy(1 / 1.3));
  mk('この子へ戻る', () => { viewer?.focus(id, fit()); viewer?.showLayer(2); });
  if (view.favorite?.length) {
    box.append(el('div', `得意な果て方：${view.favorite.map((k) => CLIMAX_KINDS[k]?.label ?? k).join('・')}（その果て方をすると、よく伸びる）`, { fontSize: '13px', color: '#ffb9dc', marginTop: '8px' }));
  }
  return box;
}
