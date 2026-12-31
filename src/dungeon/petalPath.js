// File: src/dungeon/petalPath.js
// 水の都の「花びらの道」（2026-12-31。docs/new-girls-3/water-city.md 2 章）：岸の子が水路に渡す、幅 3 マスの道。しくみは battle/combatShoreBloom.js・絵は ui/lagoon/flower.js
//   前は、岸に立っただけで、水路のまん中に大きな花（蜜室）が咲いていた。主人公はいつも花のはしにいて、開く所がおかしく見えた（利用者）
//   いまは、先にこの道だけを渡す。道を歩いて水のまん中まで来た人の足もとに、蜜室の花が咲く
//   道は、水のマスだけを床に変える（岸はさわらない）。沈めると、もとの水に戻る。幅 1 では、咲いた花から岸へ戻る道が、その子にふさがれる
import { TILE, DECO } from './tiles.js';

const HALF = 1;    // まん中の列から、両わきへ
const REACH = 8;   // 花のまん中から、岸をさがす遠さ

/**
 * 道になるマス。S：岸の子の持ち場 { x, y, cx, cy }（花のまん中を通って、両岸へ）。岸に届かなければ null
 * @returns {{ cells: { x, y, n }[], flowers: { cx, cy, r }[], len: number } | null} n：その子の岸からの遠さ・flowers：道に咲く、小さな花のまん中（その子の岸から順に）
 */
export function surveyPath(map, S) {
  const D = map.district, isle = (p) => D?.isleOf?.[p.y * map.w + p.x] ?? 0;
  if (!D?.lagoon) return null;
  const s = (D.north ? Math.sign(S.cy - S.y) : Math.sign(S.cx - S.x)) || 1;   // その子の岸から、向こう岸への向き
  const at = (k, q) => (D.north ? { x: S.cx + q, y: S.cy + s * k } : { x: S.cx + s * k, y: S.cy + q });
  const bank = (d) => { for (let k = 0; k <= REACH; k++) { const p = at(d * k, 0); if (!map.inBounds(p.x, p.y)) return null; if (isle(p)) return d * k; } return null; };
  const a = bank(-1), b = bank(1);
  if (a == null || b == null || b - a < 2) return null;
  const len = b - a - 1, cells = [];
  for (let n = 0; n < len; n++) for (let q = -HALF; q <= HALF; q++) {
    const p = at(a + 1 + n, q), i = p.y * map.w + p.x;
    if (map.tiles[i] === TILE.WALL && map.deco[i] === DECO.LAKE) cells.push({ ...p, n });
  }
  // 小さな花（3×3）を、岸から岸まで並べる。幅 4 の水路では、両はしの花びらが、岸に少しかぶさる
  const first = len <= 4 ? 0 : 1, last = len - 1 - first, m = Math.max(2, Math.ceil((last - first) / 3) + 1);
  const flowers = Array.from({ length: m }, (_, j) => { const p = at(a + 1 + Math.round(first + ((last - first) * j) / (m - 1)), 0); return { cx: p.x, cy: p.y, r: HALF }; });
  return { cells, flowers, len };
}

/** 道を渡す。info：{ owner, species, at（秒） }。渡せなければ null */
export function openPetalPath(map, S, info = {}) {
  const plan = surveyPath(map, S);
  if (!plan?.cells.length) return null;
  const on = new Set();
  for (const c of plan.cells) {
    const i = c.y * map.w + c.x;
    map.tiles[i] = TILE.FLOOR;
    map.deco[i] = DECO.PETALBR;
    map.explored[i] = 1;
    on.add(i);
  }
  const P = { ...info, cx: S.cx, cy: S.cy, isle: S.isle, live: true, on, len: plan.len, flowers: plan.flowers.map((f) => ({ ...f, species: info.species })) };
  map.petalPaths = [...(map.petalPaths ?? []), P];
  map.computeEdges();
  return P;
}

/** 道を沈めて、もとの水に戻す。ほかのしくみが、あとから変えたマスは、そのまま。@returns {{ x, y }[]} 水に戻ったマス */
export function closePetalPath(map, P) {
  if (!P?.live) return [];
  P.live = false;
  const kept = new Set((map.petalBridges ?? []).flatMap((b) => [...b.cells])), shut = [];
  for (const i of P.on) {
    if (kept.has(i) || map.tiles[i] !== TILE.FLOOR || map.deco[i] !== DECO.PETALBR) continue;
    map.tiles[i] = TILE.WALL;
    map.deco[i] = DECO.LAKE;
    shut.push({ x: i % map.w, y: Math.floor(i / map.w) });
  }
  map.computeEdges();
  return shut;
}

/** そのマスを通っている、いまある道（無ければ null） */
export const petalPathAt = (map, x, y) => map?.petalPaths?.find((P) => P.live && P.on.has(y * map.w + x)) ?? null;
/** 沈み終えた道を捨てる */
export function sweepPaths(map, now, sec = 2) {
  if (map.petalPaths?.some((P) => !P.live && now > (P.end ?? 0) + sec)) map.petalPaths = map.petalPaths.filter((P) => P.live || now <= (P.end ?? 0) + sec);
}
