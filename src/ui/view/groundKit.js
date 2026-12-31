// File: src/ui/view/groundKit.js
// 床・宙に描く絵の、共通の小道具（dungeonView.js から分けた。2026-12-27）
import { stairAt, levelAt, hasLevels, standTop } from '../../dungeon/levels.js';
import { paintLevelShade } from '../levels3d.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { artCache } from '../drawKit.js';

const art = artCache();
/** 見張り台・はしごの下の、ふちのやわらかい影（2026-12-31：前は、ふちのかたい黒い四角）。open：となりが同じ台でない側（西 1・東 2・北 4・南 8） */
const softShade = (T, open) => art(`soft:${T}:${open}`, T, T, (g) => {
  const N = 16, c = T / N, ease = (d) => { const t = Math.max(0, Math.min(1, d / 0.44)); return t * t * (3 - 2 * t); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N, v = (j + 0.5) / N;
    const k = (open & 1 ? ease(u) : 1) * (open & 2 ? ease(1 - u) : 1) * (open & 4 ? ease(v) : 1) * (open & 8 ? ease(1 - v) : 1);
    g.fillStyle = `rgba(8,2,14,${(0.42 * k).toFixed(3)})`;
    g.fillRect(i * c, j * c, c, c);
  }
});

/** 床の裏の絵：高い所・段の下は暗く、低い所（窪地・地下室）と下りる段は、ほぼ黒（すき間から平らな絵が見えないように。2026-12-02） */
export function shadeUnder(gf, map, x, y, T) {
  const st = stairAt(map, x, y);
  const lv = levelAt(map, x, y);
  if (lv < 0 || (st && st.bot < 0)) { gf.fillStyle = 'rgba(6,2,10,0.95)'; gf.fillRect(x * T, y * T, T, T); return; }
  const see = (dx, dy) => Boolean(map.frames?.has((y + dy) * map.w + x + dx));   // 骨組みの台（下が見える）
  if (see(0, 0) || st?.ladder) {
    const same = st?.ladder ? () => false : see;
    gf.drawImage(softShade(T, (same(-1, 0) ? 0 : 1) | (same(1, 0) ? 0 : 2) | (same(0, -1) ? 0 : 4) | (same(0, 1) ? 0 : 8)), x * T, y * T);
    return;
  }
  if (lv > 0 || st) { gf.fillStyle = 'rgba(10,0,10,0.6)'; gf.fillRect(x * T, y * T, T, T); }
}

/** 段差の影（2026-12-03）：となりの、もっと高い所（台・段）の足もとに、影を落とす（真上から描いた床の絵に） */
export function levelShade(g, map, x, y, T) {
  if (!hasLevels(map) || x < 0 || y < 0 || x >= map.w || y >= map.h) return;
  const i = y * map.w + x;
  const st = stairAt(map, x, y);
  if (map.tiles[i] === TILE.WALL || (st && !st.ladder)) return;
  const lv = st ? st.bot : levelAt(map, x, y);   // 梯子の足もとにも、台の影（2026-12-31：そこだけ、明るい四角に抜けていた）
  g.save();
  g.globalCompositeOperation = 'multiply';   // 2026-12-03：乗算の影
  paintLevelShade(g, x * T, y * T, T, lv, (dx, dy) => {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || map.tiles[ny * map.w + nx] === TILE.WALL) return null;
    const nst = stairAt(map, nx, ny);
    return nst?.ladder ? nst.bot : standTop(map, nx, ny);   // 梯子は、影を落とす台ではない（2026-12-31：梯子の左右と手前まで、暗くなっていた）
  });
  g.restore();
}
export function hasBalconyNear(map, x, y) {
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const d = map.decoAt?.(x + dx, y + dy);
    if (d === DECO.BALCONY || d === DECO.RAIL) return true;
  }
  return false;
}

/** リアルタイムの遠距離攻撃（2026-11-29。data/girlShots.js）：弧を描いて飛ぶ（ビームはまっすぐ）。うしろに軌跡。落ちる先に印 */
// part（2026-12-02。遠近）：'ground' 落ちる先の印だけ／'air' 飛んでいる弾だけ（place(wx, wy, h)：ワールドの床の点と高さ → 画面の点と大きさ）
export const AIR_H = 46;   // 弾が飛ぶ高さ（胸のあたり。ワールドの量）
export const flatPlace = (wx, wy, h) => ({ x: wx, y: wy - h, s: 1 });
/** 床の高さ h の楕円（高い床・段の上の、落ちる先の印。2026-12-03：床の層に描くと、台の下に隠れていた） */
export function liftedEllipse(g, place, cx, cy, h, rx, ry) {
  g.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const p = place(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, h);   // 床の層の印と同じ大きさ（遠近で縮む）
    if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
  }
}

/**
 * エリート個体のオーラ。front=false：体の後ろに立ちのぼる炎（足元の輪と、縦長の光）。front=true：手前を舞い上がる火の粉
 */
// 小さなドットのハート（5×4）
export function pixelHeart(g, x, y, s) {
  const rows = ['.X.X.', 'XXXXX', '.XXX.', '..X..'];
  rows.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === 'X') g.fillRect(Math.round(x + (i - 2) * s), Math.round(y + (j - 2) * s), s, s); });
}

/** 小さなハート（2026-12-08：吹き抜けの光の粒） */
export function heartAt(g, x, y, r) {
  g.beginPath();
  g.moveTo(x, y + r);
  g.bezierCurveTo(x - r * 1.4, y, x - r * 0.9, y - r * 1.2, x, y - r * 0.4);
  g.bezierCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.4, y, x, y + r);
  g.fill();
}
