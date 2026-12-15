// File: src/ui/castle3d.js
// 淫魔城の 2〜6 階の立体の置き物（2026-12-05。data/castleMaps.js の props・carve）。屋敷の部屋の立体（ui/*3d.js）を使い回す
//   大燭台・衣装棚・胸像・金の鳥籠・香炉（大釜）・桶・机・本棚・鉄格子。湯船（水面）は床の絵で、湯気だけ立てる
//   壁のマスの置き物なので、dungeonView の壁の行から呼ぶ。描いたら true（ふつうの壁は描かない）
import { TILE, DECO } from '../dungeon/generate.js';
import { drawCandelabraPersp } from './ballroom3d.js';
import { drawWardrobePersp } from './dorm3d.js';
import { drawBustPersp } from './portrait3d.js';
import { drawHeartCagePersp } from './punish3d.js';
import { drawCauldronPersp } from './lab3d.js';
import { drawTubPersp } from './laundry3d.js';
import { drawDeskPersp, drawBookcasePersp } from './library3d.js';
import { drawBarsPersp } from './dungeon3d.js';
import { drawBathSteamPersp } from './bath3d.js';

/** 淫魔城の置き物のマスか（壁のマスで、床の上に立つもの）。下の床も描く */
export const CASTLE_PROP_DECO = new Set([DECO.CANDELA, DECO.WARDROBE, DECO.BUST, DECO.HCAGE, DECO.CAULDRON, DECO.TUB, DECO.DESK, DECO.SHELF, DECO.BARS]);

export function castlePropAt(map, x, y) {
  const i = y * map.w + x;
  return map.tiles[i] === TILE.WALL && CASTLE_PROP_DECO.has(map.deco[i]);
}

/** 置き物 1 つ。描いたら true */
export function drawCastlePropPersp(view, g, map, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, WH = 184 } = {}) {
  const i = y * map.w + x;
  if (map.tiles[i] !== TILE.WALL) return false;
  const d = map.deco[i];
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  // 主人公が後ろ（北）にいると、背の高いものは透ける
  const hp = view.heroPos;
  const fade = Boolean(hp && Math.abs(hp.x - x) <= 1.2 && hp.y <= y - 0.2 && hp.y >= y - 2.5);
  switch (d) {
    case DECO.CANDELA: drawCandelabraPersp(g, P, x0, y0, T, time, { alpha, dim }); return true;
    case DECO.WARDROBE: drawWardrobePersp(g, P, x0, y0, T, time, { alpha, dim, fade }); return true;
    case DECO.BUST: drawBustPersp(g, P, x0, y0, T, time, x + y, { alpha, dim, fade }); return true;
    case DECO.HCAGE: drawHeartCagePersp(g, P, x0, y0, T, time, { alpha, dim }); return true;
    case DECO.CAULDRON: drawCauldronPersp(g, P, x0, y0, T, time, x * 7 + y * 3, { alpha, dim }); return true;
    case DECO.TUB: drawTubPersp(g, P, x0, y0, T, time, { alpha, dim }); return true;
    case DECO.DESK: drawDeskPersp(g, P, x0, y0, T, time, { alpha, dim }); return true;
    case DECO.SHELF: drawBookcasePersp(g, map, x, y, T, P, cam, { alpha, dim, WH: WH * 0.85 }); return true;
    case DECO.BARS: g.save(); if (alpha < 1) g.globalAlpha = alpha; drawBarsPersp(g, map, x, y, T, P, cam, { dim, h: T * 2.75 }); g.restore(); return true;
    case DECO.WATER: drawBathSteamPersp(g, map, x, y, T, P, cam, time, { alpha, dim }); return true;
    default: return false;
  }
}
