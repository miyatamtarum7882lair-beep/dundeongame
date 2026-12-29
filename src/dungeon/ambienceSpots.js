// File: src/dungeon/ambienceSpots.js
// 環境音の「鳴る場所」（2026-12-29。docs/ambience.md「音の向き」）：噴水の水は噴水から、本のページは本棚から聞こえる
//   どの録音が、マップの何から鳴るかは data/ambience.js の AMB_FROM。ここは、その階の、いちばん合う場所を探して、左右・遠さ・こもりを決める
//   左右は、画面の左右（目に見えている噴水の側から聞こえる。効果音は、主人公の向きの左右）。数値は balance.audio.ambience.place
//   マップを読むだけ。ゲームの乱数は使わない
import { AMB_FROM } from '../data/ambience.js';
import { DECO, TILE } from './tiles.js';
import { underAt } from './levels.js';

const cache = new WeakMap();   // map → Map(録音 → [{ x, y }])
const hash = (x, y) => { let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** となりに床のある壁を、まばらに（こずえの鳥・草むらの虫・窓・床のきしむ壁ぎわ）。場所は、階ごとに決まっている */
function edges(map) {
  const out = [];
  for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
    const i = y * map.w + x;
    if (map.tiles[i] !== TILE.WALL || hash(x, y) > 0.045) continue;
    if ([1, -1, map.w, -map.w].some((d) => map.tiles[i + d] !== TILE.WALL)) out.push({ x, y });
  }
  return out;
}

/** 置き物のマス。まとまりは 3 マスごとに 1 つに間引く（川や湯船は、岸に沿って並ぶ） */
function decos(map, names) {
  const want = new Set(names.map((n) => DECO[n])), seen = new Set(), out = [];
  for (let i = 0; i < map.deco.length; i++) {
    if (!want.has(map.deco[i])) continue;
    const x = i % map.w, y = Math.floor(i / map.w), cell = Math.floor(y / 3) * 1000 + Math.floor(x / 3);
    if (!seen.has(cell)) { seen.add(cell); out.push({ x, y }); }
  }
  return out;
}

/** その録音の、鳴る場所の一覧。無ければ []（どこからともなく聞こえる） */
export function ambienceSpots(map, id) {
  const F = AMB_FROM[id];
  if (!F || !map?.deco) return [];
  let m = cache.get(map);
  if (!m) cache.set(map, m = new Map());
  if (!m.has(id)) {
    const at = [];
    if (F.fire && map.camp?.fire) at.push(map.camp.fire);
    if (F.of) at.push(...decos(map, F.of));
    if (F.of?.includes('FOUNTAIN')) for (const p of [map.fountain, map.mansion?.fountain]) if (p) at.push({ x: p.x, y: p.y });
    if (!at.length && F.edge) at.push(...edges(map));
    m.set(id, at);
  }
  return m.get(id);
}

const side = (dx, dy, C) => (dx / Math.hypot(dx, dy, C.soft)) * C.pan;

/**
 * 流し続ける録音の、いまの聞こえ方。場所が無ければ null（どこからともなく）
 * @returns {{ pan: number, k: number, lp: number } | null} pan −1〜1・k 大きさの倍率・lp こもり（Hz）
 */
export function bedPlace(map, id, x, y, C) {
  const F = AMB_FROM[id], under = underAt(map, x, y);
  const spots = ambienceSpots(map, id);
  const sky = under && F?.sky;   // 地下では、地上の音（鳥・虫・人ごえ）が遠い
  if (!spots.length) return sky ? { pan: 0, k: C.underMul, lp: C.underHz } : null;
  let best = 0, sum = 0, pan = 0, near = null;
  for (const p of spots) {
    const dx = p.x - x, dy = p.y - y, w = 1 / (1 + (dx * dx + dy * dy) / (C.ref * C.ref)), q = w ** C.near;
    if (w > best) { best = w; near = p; }
    sum += q;
    pan += q * side(dx, dy, C);
  }
  const wide = F.wide ?? C.wide;
  const seen = near && (map.visible?.[near.y * map.w + near.x] || Math.hypot(near.x - x, near.y - y) < 2.5);   // 見えない所（壁の向こう）の音は、少しこもる
  return {
    pan: (pan / sum) * (1 - wide / 2),
    k: (wide + (1 - wide) * best * C.peak) * (sky ? C.underMul : 1),
    lp: sky ? C.underHz : seen ? 20000 : C.hideHz
  };
}

/** ときどき鳴る音を、どこで鳴らすか：近い所ほど選ばれやすい。無ければ null（左右はくじ） */
export function shotPlace(map, id, x, y, C, rand) {
  const F = AMB_FROM[id], sky = F?.sky && underAt(map, x, y);
  const near = ambienceSpots(map, id).map((p) => ({ p, d: Math.hypot(p.x - x, p.y - y) })).filter((q) => q.d <= C.shotRange && q.d >= 1.5);
  if (!near.length) return sky ? { pan: 0, k: C.underMul, lp: C.underHz } : null;
  let r = rand() * near.reduce((n, q) => n + 1 / (q.d + 2), 0), hit = near[0];
  for (const q of near) { r -= 1 / (q.d + 2); if (r <= 0) { hit = q; break; } }
  const { p, d } = hit;
  return {
    pan: side(p.x - x, p.y - y, C), k: (C.shotFar + (1 - C.shotFar) / (1 + (d / C.ref) ** 2)) * C.shotPeak * (sky ? C.underMul : 1),
    lp: sky ? C.underHz : map.visible?.[p.y * map.w + p.x] ? 20000 : C.hideHz
  };
}
