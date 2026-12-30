// File: src/ui/academy/where.js
// サキュバス学園の見た目：いまの地図（となりのマス・部屋の種類を見る）
import { TILE, DECO } from '../../dungeon/tiles.js';

export let M = null;      // いまの地図
export let INFO = null;   // 区画の作り（体育館・トラック・プール・部屋の種類。dungeon/academyTerrains.js の info。地図の district に入っている）
/** 毎フレーム、描く前に（dungeonView.draw） */
export function academyFrame(map, info) { M = map; INFO = info ?? null; }
/** 床だけを描くとき（試し描き・テスト）も、地図を覚える */
export function lookAt(map, info) { M = map; INFO = map.district ?? info ?? INFO; }
export const dAt = (x, y) => (M && x >= 0 && y >= 0 && x < M.w && y < M.h ? M.deco[y * M.w + x] : -1);
const floorAtM = (x, y) => Boolean(M && x >= 0 && y >= 0 && x < M.w && y < M.h && M.tiles[y * M.w + x] !== TILE.WALL);
export const zoneKind = (x, y) => INFO?.zones?.find((z) => x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h)?.kind ?? null;
/** 区画の地面（置き物の下・飾りの無い床） */
export const GROUND_OF = { classWing: DECO.HALLWAY, clinicLab: DECO.HALLWAY, canteen: DECO.HALLWAY, bookMusic: DECO.HALLWAY, councilRoom: DECO.HALLWAY, gymField: DECO.GROUND, poolBeach: DECO.PAVE, dormShrine: DECO.MOSS };
/** 階段のマスか（地図が分かっているとき） */
export const stairsAtM = (x, y) => Boolean(M?.stairs) && M.stairs.x === x && M.stairs.y === y;

/** 床の上に置いた物（机・本棚・ピアノ・はしご）のマスで、その下の床が d か */
export function onDeco(x, y, d) {
  if (!M || x < 0 || y < 0 || x >= M.w || y >= M.h) return false;
  const i = y * M.w + x, q = M.deco[i];
  if (M.tiles[i] === TILE.WALL ? !q || q === DECO.BBOARD : q !== DECO.LADDER && q !== DECO.STEPS) return false;
  return underDeco(x, y, M.terrain) === d;
}

/** 置き物の下の床：となりの床と同じ（南 → 北 → 西 → 東） */
export function underDeco(x, y, terrain) {
  for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) if (floorAtM(x + dx, y + dy)) { const d = dAt(x + dx, y + dy); if (d > 0 && d !== DECO.BED && d !== DECO.BRIDGE) return d; }
  return GROUND_OF[terrain] ?? DECO.HALLWAY;
}
