// File: src/dungeon/floor/rooms.js
// 階を作る：部屋の重なりと形
export function overlaps(a, b, margin) {
  return (
    a.x - margin < b.x + b.w && a.x + a.w + margin > b.x &&
    a.y - margin < b.y + b.h && a.y + a.h + margin > b.y
  );
}

/**
 * 部屋の形（2026-12-03。屋敷の階の地形ごと：dungeon.roomShapes）。部屋の四角の中で、掘るマスか
 *   rect 四角・round 楕円・octagon 角を落とした八角・cross 十字・L 一つの角を欠いた L 字。どの形も、真ん中は床（通路は真ん中へつなぐ）
 */
export function inRoomShape(room, x, y) {
  const sh = room.shape ?? 'rect';
  if (sh === 'rect') return true;
  const u = x - room.x;
  const v = y - room.y;
  const iu = Math.min(u, room.w - 1 - u);
  const iv = Math.min(v, room.h - 1 - v);
  if (sh === 'round') {
    const dx = (x + 0.5 - (room.x + room.w / 2)) / (room.w / 2);
    const dy = (y + 0.5 - (room.y + room.h / 2)) / (room.h / 2);
    return dx * dx + dy * dy <= 1.12;
  }
  if (sh === 'octagon') return iu + iv >= Math.floor(Math.min(room.w, room.h) / 3.2);
  if (sh === 'cross') return iu >= Math.floor(room.w * 0.28) || iv >= Math.floor(room.h * 0.28);
  if (sh === 'L') {
    const cw = Math.floor(room.w * 0.42);
    const ch = Math.floor(room.h * 0.42);
    const q = room.cut ?? 0;
    const inX = q % 2 ? u >= room.w - cw : u < cw;
    const inY = q >= 2 ? v >= room.h - ch : v < ch;
    return !(inX && inY);
  }
  return true;
}
