// File: src/dungeon/ambienceSpots.js
// 環境音の「鳴る場所」（2026-12-29。docs/ambience.md「音の向き」）：噴水の水は噴水から、本のページは本棚から聞こえる
//   どの録音が、マップの何から鳴るかは data/ambience.js の AMB_FROM。ここは、その階の、いちばん合う場所を探して、左右・遠さ・こもりを決める
//   左右は、画面の左右（目に見えている噴水の側から聞こえる。効果音は、主人公の向きの左右）。数値は balance.audio.ambience.place
//   マップを読むだけ。ゲームの乱数は使わない
import { AMB_FROM } from '../data/ambience.js';
import { DECO, TILE } from './tiles.js';
import { underAt, inUnder, levelAt } from './levels.js';
import { drumSpots } from './hearths.js';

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

/** 水の都の、段々の滝の足もと（2026-12-31）：石段の行の、すぐ下の水。横に 3 マスごと */
function stepFalls(map) {
  const out = [], lake = (x, y) => map.deco[y * map.w + x] === DECO.LAKE && map.tiles[y * map.w + x] === TILE.WALL;
  for (const s of map.district?.land ?? []) {
    const y = s.y + s.rows;
    if (y >= map.h) continue;
    for (let x = 1; x < map.w - 1; x += 3) if (lake(x, y) && lake(x, y - 1)) out.push({ x, y });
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
    if (F.fire) at.push(...drumSpots(map));   // スラムの、ドラム缶の火（2026-12-31）
    if (F.pavilion) for (const s of map.camp?.structures ?? []) if (s.kind === 'pavilion') at.push({ x: s.x + (s.w >> 1), y: s.y + (s.h >> 1) });   // 風鈴は、東屋の軒から（2026-12-31）
    const falls = F.fall ? (map.landmarks ?? []).filter((o) => o.kind === 'cliff' && o.pond).map((o) => ({ x: o.pond.x + (o.pond.w >> 1), y: o.pond.y })) : [];   // 滝のある階は、滝つぼだけから
    if (F.steps) falls.push(...stepFalls(map));
    at.push(...falls);
    const jets = F.of?.includes('WFOUNT') ? decos(map, ['WFOUNT']) : [];   // 噴水の宮：水の落ちる音は、岸からではなく、噴水から（2026-12-31）
    if (jets.length) at.push(...jets); else if (F.of && !falls.length) at.push(...decos(map, F.only?.[map.terrain] ?? F.of));
    if (F.of?.includes('FOUNTAIN')) for (const p of [map.fountain, map.mansion?.fountain]) if (p) at.push({ x: p.x, y: p.y });
    if (F.fireplace && map.hearths?.length) { at.length = 0; at.push(...map.hearths.map((h) => ({ x: h.x, y: h.y + 1 }))); }   // 暖炉のある階は、暖炉から（2026-12-31）
    if (!at.length && F.edge) at.push(...edges(map));
    m.set(id, at);
  }
  return m.get(id);
}

/** 夢の門の音が届く広さ（マス）。ボス戦の前の部屋は、門が 1 つだけなので、広く */
const GATE_RANGE = 4, HAVEN_RANGE = 7;
/** 拠点・ボス戦の前の部屋で、いちばん近い夢の門（届く広さの中だけ）。無ければ null */
export function gateNear(map, x, y) {
  if (map?.look !== 'isle') return null;
  const haven = Boolean(map.camp?.mood), range = haven ? HAVEN_RANGE : GATE_RANGE;
  let best = null, bd = range + 0.5;
  for (const f of map.camp?.fixtures ?? []) {
    if (f.kind !== 'door' || !f.stageId) continue;
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bd) { bd = d; best = f; }
  }
  return best && { stage: best.stageId, x: best.x, y: best.y, haven, range, key: `gate-${best.stageId}` };
}
/** その門の音の、いまの聞こえ方 */
export function gatePlace(at, x, y, C) {
  const dx = at.x - x, dy = at.y - y, d = Math.hypot(dx, dy);
  return { pan: (dx / Math.hypot(dx, dy, C.soft)) * C.pan, k: Math.max(0, 1 - d / (at.range + 1)) ** 0.7, lp: 20000 };
}

const split = new WeakMap();   // 場所の一覧 → { top 地上, low 地下 }
/**
 * いまいる所（地上・地下）から聞こえる、音の場所（2026-12-31）。above：地下にいて、音は上から（遠くなる）
 *   前は、地下水路の水が地上でも足もとから鳴り、地上の食器の音が地下でも目の前で鳴っていた
 *   deep：その地下で鳴っている音（data/ambience.js の UNDER_AMB）。上からの音にはしない
 */
function spotsHere(map, id, under, deep) {
  const all = ambienceSpots(map, id), sky = Boolean(AMB_FROM[id]?.sky) && !deep;
  if (!map.under) return { spots: all, above: false };
  let s = split.get(all);
  if (!s) split.set(all, s = { top: all.filter((p) => !inUnder(map, p.x, p.y)), low: all.filter((p) => inUnder(map, p.x, p.y)) });
  if (!under) return { spots: s.top, above: false };
  if (sky) return { spots: s.top, above: true };
  return deep || s.low.length || !s.top.length ? { spots: s.low, above: false } : { spots: s.top, above: true };
}
/** 地下にどれだけ下りているか（0 地上 〜 1 いちばん下。入口の段の上では、あいだ） */
export function deepK(map, x, y) {
  return underAt(map, x, y) ? Math.max(0.2, Math.min(1, -levelAt(map, x, y) / (map.under.depth ?? 6))) : 0;
}
const OPEN = 20000;
/** 上からの音の、小ささとこもり */
const farOf = (above, f, C) => (above ? { mul: 1 + (C.underMul - 1) * f, hz: OPEN * (C.underHz / OPEN) ** f } : { mul: 1, hz: OPEN });

const side = (dx, dy, C) => (dx / Math.hypot(dx, dy, C.soft)) * C.pan;

/**
 * 流し続ける録音の、いまの聞こえ方。場所が無ければ null（どこからともなく）
 * @param {boolean} [deep] その地下で鳴っている音か
 * @returns {{ pan: number, k: number, lp: number } | null} pan −1〜1・k 大きさの倍率・lp こもり（Hz）
 */
export function bedPlace(map, id, x, y, C, deep = false) {
  const F = AMB_FROM[id], f = deepK(map, x, y);
  const { spots, above } = spotsHere(map, id, f > 0, deep);
  const far = farOf(above, f, C);   // 地下では、地上の音（雨・鳥・人ごえ）が遠い
  if (!spots.length) return above ? { pan: 0, k: far.mul, lp: far.hz } : null;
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
    k: (wide + (1 - wide) * best * C.peak) * far.mul,
    lp: Math.min(far.hz, above || seen ? OPEN : C.hideHz)
  };
}

/** ときどき鳴る音を、どこで鳴らすか：近い所ほど選ばれやすい。無ければ null（左右はくじ） */
export function shotPlace(map, id, x, y, C, rand) {
  const f = deepK(map, x, y), { spots, above } = spotsHere(map, id, f > 0, false), far = farOf(above, f, C);
  const near = spots.map((p) => ({ p, d: Math.hypot(p.x - x, p.y - y) })).filter((q) => q.d <= C.shotRange && q.d >= 1.5);
  if (!near.length) return above ? { pan: 0, k: far.mul, lp: far.hz } : null;
  let r = rand() * near.reduce((n, q) => n + 1 / (q.d + 2), 0), hit = near[0];
  for (const q of near) { r -= 1 / (q.d + 2); if (r <= 0) { hit = q; break; } }
  const { p, d } = hit;
  return {
    pan: side(p.x - x, p.y - y, C), k: (C.shotFar + (1 - C.shotFar) / (1 + (d / C.ref) ** 2)) * C.shotPeak * far.mul,
    lp: Math.min(far.hz, above || map.visible?.[p.y * map.w + p.x] ? OPEN : C.hideHz)
  };
}
