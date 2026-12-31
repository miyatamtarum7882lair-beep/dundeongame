// File: src/ui/statBars.js
// 装備を替えると、いまの値からどれだけ伸びるか・減るかの、横棒のグラフ（2026-12-29）。文字の説明の代わりに見せる（docs/ui-rules.md 4）
//   灰色：いまの値のうち残る分／緑（塗り）：伸びる分／ピンク（枠だけ）：減る分。右に ▲▼ と、替えたあとの値。色だけで伝えない
//   棒の長さは、そのステータスの中での割合。変わりが小さいときに大げさに見えないよう、floor までは目盛りを縮めない
//   耐性は、5 つの部位の平均で 1 本（部位ごとの値は、カーソルを合わせると出る）
import { ATTRS } from '../data/enemies.js';
import { PARTS } from '../data/equipment.js';

export const UP = '#9fffb0', DOWN = '#ff7aa8', KEEP = '#a996b8';

/** 5 部位の耐性の平均（小数 1 けた） */
export const resistAvg = (resist) => Math.round((PARTS.reduce((n, a) => n + (resist?.[a] ?? 0), 0) / PARTS.length) * 10) / 10;
/** 部位ごとの耐性の 1 行（カーソルを合わせたとき） */
export const resistLine = (resist, before = null) => PARTS.map((a) => `${ATTRS[a].label} ${before && before[a] !== resist[a] ? `${before[a]}→` : ''}${resist[a]}`).join('　');

/** 比べるステータス（snapshot の値）：low：下がるほうが良い */
export const STAT_ROWS = [
  { id: 'attack', label: '攻撃力', get: (s) => s.attack },
  { id: 'combo', label: '連撃率', get: (s) => s.combo, unit: '%', floor: 60 },
  { id: 'touch', label: 'さわり率', get: (s) => s.touch, unit: '%', floor: 60, low: true },
  { id: 'defense', label: '防御力', get: (s) => s.defense, floor: 60 },
  { id: 'maxMana', label: '最大魔力', get: (s) => s.maxMana },
  { id: 'maxMp', label: '最大の我慢', get: (s) => s.maxMp },
  { id: 'resist', label: '耐性（平均）', get: (s) => resistAvg(s.resist), floor: 20, tip: (a, b) => resistLine(b.resist, a.resist) }
];

/** 変わるステータス：[{ id, label, from, to, unit, floor, low, tip }]。all：変わらないものも */
export function statDiffs(before, after, { all = false } = {}) {
  return STAT_ROWS.map(({ get, tip, ...r }) => ({ ...r, from: get(before) ?? 0, to: get(after) ?? 0, tip: tip?.(before, after) ?? '' })).filter((r) => all || r.from !== r.to);
}

function node(tag, style = {}, text = '') {
  const n = document.createElement(tag);
  if (text !== '') n.textContent = text;
  Object.assign(n.style, style);
  return n;
}

/** 棒 1 本。from → to。floor：目盛りの下限・low：下がるほうが良い・h：太さ */
export function deltaBar({ from, to, floor = 1, low = false }, { h = '10px' } = {}) {
  const lo = Math.min(0, from, to), hi = Math.max(0, from, to, floor + lo);
  const at = (v) => ((v - lo) / (hi - lo)) * 100;
  const track = node('div', { position: 'relative', height: h, borderRadius: '5px', background: 'rgba(0,0,0,.45)', overflow: 'hidden', minWidth: '0' });
  const seg = (a, b, style, min = 0) => {   // min：小さすぎて見えない変わりも、これだけは見せる（%）
    const w = Math.max(min, Math.abs(at(a) - at(b))), l = Math.min(at(a), at(b), 100 - w);
    if (w > 0.2) track.append(node('div', { position: 'absolute', top: '0', bottom: '0', left: `${l}%`, width: `${w}%`, boxSizing: 'border-box', borderRadius: '4px', ...style }));
  };
  const same = from >= 0 === to >= 0 ? (Math.abs(from) < Math.abs(to) ? from : to) : 0;   // 0 から、変わらない所まで
  seg(0, same, { background: KEEP });
  if (from !== to) {
    const good = to > from !== low, color = good ? UP : DOWN;
    seg(from, to, to > from ? { background: color, borderLeft: '2px solid #1c1024' } : { border: `2px solid ${color}`, background: `repeating-linear-gradient(45deg, ${color}55 0 3px, transparent 3px 7px)` }, 2);
  }
  if (lo < 0) track.append(node('div', { position: 'absolute', top: '0', bottom: '0', left: `calc(${at(0)}% - 1px)`, width: '2px', background: '#fff0f7' }));
  return track;
}

const num = (v, unit = '') => `${v}${unit}`;
/** 「▲ 20」：伸びる・減る量 */
export function deltaMark({ from, to, unit = '', low = false }) {
  const d = Math.round((to - from) * 10) / 10;
  return node('span', { color: d > 0 !== low ? UP : DOWN, fontWeight: 'bold', whiteSpace: 'nowrap' }, `${d > 0 ? '▲' : '▼'}${num(Math.abs(d), unit)}`);
}

/**
 * 変わるステータスの棒グラフ。変わらなければ「いまと同じ」
 * @param {ReturnType<typeof statDiffs>} rows
 * @param {{ u?: string, size?: number, compact?: boolean }} [o] u：1px ぶんの単位（offerCards は var(--u)）・compact：名前と量だけの行の下に棒（せまいカード用）
 */
export function statBars(rows, { u = '1px', size = 14, compact = false } = {}) {
  const px = (n) => `calc(${u} * ${n})`;
  if (!rows.length) return node('div', { fontSize: px(size), color: '#cbbbd0' }, 'いまと同じ');
  const grid = node('div', { display: 'grid', gridTemplateColumns: compact ? '1fr auto' : 'auto minmax(0, 1fr) auto auto', gap: compact ? `${px(3)} ${px(8)}` : `${px(8)} ${px(12)}`, alignItems: 'center', fontSize: px(size), color: '#fff0f7' });
  grid.className = 'stat-bars';
  for (const r of rows) {
    const label = node('div', { color: '#e6d8ea', whiteSpace: 'nowrap' }, r.label), bar = deltaBar(r, { h: px(compact ? 7 : 10) });
    const value = node('div', { fontWeight: 'bold', textAlign: 'right', whiteSpace: 'nowrap' }, num(r.to, r.unit));
    if (r.tip) for (const n of [label, bar, value]) n.title = r.tip;
    if (compact) {
      const right = node('div', { display: 'flex', gap: px(6), justifyContent: 'flex-end' });
      right.append(value, ...(r.from !== r.to ? [deltaMark(r)] : []));
      bar.style.gridColumn = '1 / -1';
      grid.append(label, right, bar);
    } else grid.append(label, bar, value, r.from !== r.to ? deltaMark(r) : node('span'));
  }
  return grid;
}
