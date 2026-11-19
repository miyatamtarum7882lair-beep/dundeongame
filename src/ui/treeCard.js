// File: src/ui/treeCard.js
// スキルツリーの見え方（図鑑・ステータス画面）。中身は battle/skillTree.js の treeView
import { el, card } from './uiKit.js';
import { BRANCHES, ZONES } from '../data/skillTrees.js';
import { CLIMAX_KINDS } from '../data/climaxKinds.js';

/** 図鑑：枝 3 本を横に並べ、段ごとに名前と効果。下に完全体 */
export function buildTreeCard(view) {
  const box = card(view.complete ? 'スキルツリー（完全体）' : 'スキルツリー');
  const cols = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' });
  for (const b of view.branches) {
    const br = BRANCHES[b.id];
    const col = el('div', '', { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '0' });
    col.append(el('div', `${b.label ?? br.label}　${b.stage} / ${b.nodes.length} 段`, { fontWeight: 'bold', color: br.color, fontSize: '14px' }));
    const span = b.next == null ? 1 : Math.max(1e-9, b.next - b.from);
    const ratio = b.next == null ? 1 : Math.min(1, (b.pts - b.from) / span);
    const bar = el('div', '', { height: '6px', borderRadius: '3px', background: 'rgba(255,255,255,.12)', overflow: 'hidden' });
    bar.append(el('div', '', { width: `${Math.round(ratio * 100)}%`, height: '100%', background: br.color }));
    col.append(bar);
    col.append(el('div', b.next == null ? '最後の段まで伸びた' : `次の段まで ${Math.max(0, Math.ceil((b.next - b.pts) * 10) / 10)} 点`, { fontSize: '11px', color: '#cbbbd0' }));
    b.nodes.forEach((n, i) => {
      const row = el('div', '', { padding: '4px 6px', borderRadius: '8px', background: n.got ? `${br.color}26` : 'rgba(255,255,255,.03)', border: `1px solid ${n.got ? br.color : '#ffffff1a'}` });
      row.append(el('div', `${n.got ? '♥' : '♡'} ${i + 1}段　${n.name}`, { fontSize: '12px', fontWeight: 'bold', color: n.got ? '#fff0f7' : '#9c8aa3' }));
      row.append(el('div', n.desc ?? '', { fontSize: '11px', color: n.got ? '#ffd6ec' : '#7d6f84', lineHeight: '1.4' }));
      col.append(row);
    });
    cols.append(col);
  }
  box.append(cols);
  if (view.completeNode) {
    const c = view.completeNode;
    const done = view.complete;
    const row = el('div', '', { marginTop: '10px', padding: '8px 10px', borderRadius: '10px', background: done ? '#ff4fa333' : 'rgba(255,255,255,.03)', border: `1px solid ${done ? '#ff4fa3' : '#ffffff1a'}` });
    row.append(el('div', `${done ? '★' : '☆'} 完全体　${c.name}`, { fontWeight: 'bold', color: done ? '#ffd36b' : '#9c8aa3', fontSize: '13px' }));
    row.append(el('div', `${c.desc ?? ''}${done ? '' : '（3 本とも最後の段まで伸びると、ひらく）'}`, { fontSize: '11px', color: done ? '#ffd6ec' : '#7d6f84' }));
    box.append(row);
  }
  if (view.favorite?.length) {
    box.append(el('div', `得意な絶頂：${view.favorite.map((k) => CLIMAX_KINDS[k]?.label ?? k).join('・')}（その絶頂で果てさせると、よく伸びる）`, { fontSize: '12px', color: '#ffb9dc', marginTop: '8px' }));
  }
  return box;
}

/** ステータス画面：子ごとに 1 行（名前と、枝ごとの段） */
export function buildTreeSummaryRow(name, color, view) {
  const row = el('div', '', { padding: '6px 10px', borderRadius: '10px', background: 'rgba(255,255,255,.04)', border: `1px solid ${color}55`, display: 'flex', flexWrap: 'wrap', gap: '4px 12px', alignItems: 'baseline' });
  row.append(el('span', `${view.complete ? '★ ' : ''}${name}`, { fontWeight: 'bold', color, fontSize: '13px' }));
  for (const b of view.branches) row.append(el('span', `${ZONES[b.id].label} ${b.zoneStage ?? b.stage}/4`, { fontSize: '12px', color: ZONES[b.id].color }));
  const nb = (view.bridges ?? []).filter((x) => x.open).length;
  row.append(el('span', `ブリッジ ${nb}/3${view.complete ? '・中央' : ''}`, { fontSize: '12px', color: '#ffd36b' }));
  return row;
}
