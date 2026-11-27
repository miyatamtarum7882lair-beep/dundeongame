// File: src/ui/treeCard.js
// スキルツリーの見え方（図鑑・ステータス画面）。中身は battle/skillTree.js の treeView
import { el, card } from './uiKit.js';
import { BRANCHES, ZONES } from '../data/skillTrees.js';
import { CLIMAX_KINDS } from '../data/climaxKinds.js';

/** ステータス画面：子ごとに 1 行（名前と、枝ごとの段） */
export function buildTreeSummaryRow(name, color, view) {
  const row = el('div', '', { padding: '6px 10px', borderRadius: '10px', background: 'rgba(255,255,255,.04)', border: `1px solid ${color}55`, display: 'flex', flexWrap: 'wrap', gap: '4px 12px', alignItems: 'baseline' });
  row.append(el('span', `${view.complete ? '★ ' : ''}${name}`, { fontWeight: 'bold', color, fontSize: '13px' }));
  for (const b of view.branches) row.append(el('span', `${ZONES[b.id].label} ${b.zoneStage ?? b.stage}/4`, { fontSize: '12px', color: ZONES[b.id].color }));
  const nb = (view.bridges ?? []).filter((x) => x.open).length;
  row.append(el('span', `ブリッジ ${nb}/3${view.complete ? '・中央' : ''}`, { fontSize: '12px', color: '#ffd36b' }));
  return row;
}
