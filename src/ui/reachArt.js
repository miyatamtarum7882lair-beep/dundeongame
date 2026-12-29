// File: src/ui/reachArt.js
// 武器の届くマスの図（2026-12-29）：下のまん中が主人公、上が前。文字の説明の代わり（data/weapons.js の cells）
import { el } from './uiKit.js';

const COLS = 5, ROWS = 4;

/** 当たるマスの強さ（0 なし・0.5 まわりに弾ける・1 当たる）。x：横（0 がまん中）・y：前へ何マス */
export function reachAt({ near = 0, far = false, line = false, splash = false } = {}, x, y) {
  if (line) return x === 0 ? 1 : splash && y >= 2 && Math.abs(x) === 1 ? 0.5 : 0;
  if (y === 1) return Math.abs(x) <= (near - 1) / 2 ? 1 : 0;
  return far && y === 2 && x === 0 ? 1 : 0;
}

export function reachArt(info, { cell = 13 } = {}) {
  const box = el('div', '', { display: 'grid', gridTemplateColumns: `repeat(${COLS}, ${cell}px)`, gap: '2px', justifyContent: 'center', margin: '2px 0' });
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `届く範囲：${info.reach}`);
  box.title = info.reach;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const x = c - 2, y = ROWS - 1 - r, me = y === 0 && x === 0, k = y > 0 ? reachAt(info.cells, x, y) : 0;
    const q = el('div', me ? '●' : k === 1 && info.cells.line && y === ROWS - 1 ? '↑' : '', { width: `${cell}px`, height: `${cell}px`, boxSizing: 'border-box', borderRadius: '3px', display: 'grid', placeItems: 'center', fontSize: '9px', lineHeight: '1', fontWeight: 'bold', color: me ? '#fff0f7' : '#1c1024' });
    Object.assign(q.style, k === 1 ? { background: info.color } : k ? { border: `2px solid ${info.color}` } : { background: 'rgba(255,255,255,.06)' });
    box.append(q);
  }
  return box;
}
