// File: src/ui/webCard.js
// 図鑑のスキルウェブ：全体図（ui/webWorld.js）を、その子を真ん中にして切り抜いた表示。
//   ドラッグで動かし、ホイールで拡大縮小できる。隣り合う子との連携技のノードも見える。文字はカーソルを合わせたときだけ
import { el, card } from './uiKit.js';
import { CLIMAX_KINDS } from '../data/climaxKinds.js';
import { createWebViewer } from './webWorld.js';

/**
 * @param {object} view battle/skillTree.js の treeView
 * @param {{ save, B, id: string, title?: string }} o
 */
export function buildWebCard(view, { save, B, id, title = 'スキルウェブ' } = {}) {
  const box = card(view.complete ? `${title}（中央まで開いた）` : title);
  const area = el('div', '', { position: 'relative', height: '560px', borderRadius: '12px', border: '1px solid #ffffff1a' });
  box.append(area);
  const tools = el('div', '', { display: 'flex', gap: '8px', alignItems: 'center', marginTop: '6px', fontSize: '12px', color: '#9c8aa3', flexWrap: 'wrap' });
  box.append(tools);
  const mk = (label, fn) => {
    const b = el('button', label, { padding: '3px 10px', borderRadius: '8px', border: '1px solid #6b5a75', background: '#2a2030', color: '#fff', cursor: 'pointer', font: 'inherit' });
    b.addEventListener('click', fn);
    tools.append(b);
  };
  let viewer = null;
  // 図鑑の DOM に入ってから作る（大きさが決まってから）
  requestAnimationFrame(() => {
    viewer = createWebViewer({ save, B, container: area, focusId: id, zoom: 0.62 });
  });
  mk('＋', () => viewer?.zoomBy(1.3));
  mk('－', () => viewer?.zoomBy(1 / 1.3));
  mk('この子へ戻る', () => viewer?.focus(id, 0.62));
  tools.append(el('span', 'ドラッグで動かす・ホイールで拡大縮小・カーソルを合わせると説明（となりの子との連携技も見られる）'));
  if (view.favorite?.length) {
    box.append(el('div', `得意な果て方：${view.favorite.map((k) => CLIMAX_KINDS[k]?.label ?? k).join('・')}（その果て方をすると、よく伸びる）`, { fontSize: '12px', color: '#ffb9dc', marginTop: '8px' }));
  }
  return box;
}
