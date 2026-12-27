// File: src/ui/view/reliefCells.js
// DungeonView のメソッド：高い床・階段・梯子の 1 マスを、材料の絵で GPU にためる（2026-12-27。作りは ui/relief/）
import { stairAt, levelAt, standTop } from '../../dungeon/levels.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { CASTLE_MAPS } from '../../data/castleMaps.js';
import { reliefStyleOf } from '../relief/styles.js';
import { raisedGL, faceOf } from '../relief/raised.js';
import { stairGL, ladderGL } from '../relief/stair.js';
import { glSnap } from '../glScene.js';
import { persp } from '../perspective.js';
import { tileHash } from '../mapRealism.js';
import { bathRoomAt } from '../bath3d.js';
import { shrineRoomAt } from '../shrine3d.js';
import { castleHallCell } from './castleVoid.js';
import { hasBalconyNear } from './groundKit.js';

const DIM = [0.5, 0.5, 0.5], LIT = [1, 1, 1];
const inside = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h;
const solid = (map, x, y) => !inside(map, x, y) || (map.tiles[y * map.w + x] === TILE.WALL && map.deco[y * map.w + x] !== DECO.RAIL);

/**
 * となり（dx, dy の向き）の床の高さ（段の数）。壁なら null
 *   段は、下の高さ（段が、こちらの面の下のほうを隠す）。ただし、こちらから下りていく段は、上の高さ（面は見えない）。
 *   梯子は、足もとの高さ（立てかけた壁の面を、ちゃんと描く。前は、梯子のうしろの壁に黒いすき間が空いていた）
 */
function floorBeside(map, x, y, dx, dy) {
  const nx = x + dx, ny = y + dy;
  if (solid(map, nx, ny)) return null;
  const st = stairAt(map, nx, ny);
  if (!st) return levelAt(map, nx, ny);
  return !st.ladder && st.dx === dx && st.dy === dy ? st.top : st.bot;
}
/** 段 st と、同じ向き・同じ高さの段が、となりに続くか */
function sameStair(map, st, x, y) {
  const n = inside(map, x, y) ? stairAt(map, x, y) : null;
  return Boolean(n && !n.ladder && n.dx === st.dx && n.dy === st.dy && n.top === st.top);
}

export const reliefCellMethods = {
  /** そのマスの、高い所の作り（材料と色） */
  reliefAt(map, exp, x, y, kind, RH) {
    const d = map.deco[y * map.w + x];
    const mansion = kind === 'mansion';
    const special = castleHallCell(map, x, y) ? 'hall'
      : d === DECO.BALCONY || d === DECO.RAIL || (kind === 'dungeon' && hasBalconyNear(map, x, y)) ? 'balcony'
        : mansion && shrineRoomAt(exp, x, y) ? 'shrine' : mansion && bathRoomAt(exp, x, y) ? 'bath' : null;
    const id = this._castle?.theme;
    return reliefStyleOf(map, kind, { special, look: this._real, theme: CASTLE_MAPS[id] ? { id, pal: CASTLE_MAPS[id].pal } : null, T: this.B.tile.size, RH });
  },

  /** 高い所のマスの面の絵（2D で描くとき用）。base：面の下のはしの高さ（px） */
  reliefFace2D(map, exp, x, y, kind, RH, H, base) {
    return H - base > 3 ? faceOf(this.reliefAt(map, exp, x, y, kind, RH), this.B.tile.size, H - base, Math.floor(tileHash(x, y, 7302) * 3), false) : null;
  },

  /** 高い所の箱 1 マスを GPU で（描けたら true） */
  raisedBoxGL(map, exp, x, y, camX, camY, kind, RH, capOf, alpha) {
    const T = this.B.tile.size;
    const i = y * map.w + x;
    const lv = levelAt(map, x, y);
    // 手すり・置き物の下：となりの床の絵を借りる
    let src = [x, y];
    if (map.deco[i] === DECO.RAIL || map.tiles[i] === TILE.WALL) {
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
        const k = (y + dy) * map.w + x + dx;
        if (inside(map, x + dx, y + dy) && map.tiles[k] !== TILE.WALL && levelAt(map, x + dx, y + dy) > 0) { src = [x + dx, y + dy]; break; }
      }
    }
    const c0 = capOf(x, src[0], src[1]);
    const cap = c0?.img ? c0 : glSnap(c0);   // 覚えた絵のページ（tileSlot）はそのまま。使い回しのキャンバスは、いまの中身を写す
    if (!cap) return false;
    const nb = (dx, dy) => { const h = floorBeside(map, x, y, dx, dy); return h != null && h < lv ? Math.max(0, h) * RH : null; };
    const corner = (dx) => !solid(map, x + dx, y + 1) && standTop(map, x + dx, y + 1) < lv;   // ななめ手前：段なら、段の上の高さで（段の上のふちに、石のかけらを置かない）
    const n = nb(0, -1), s = nb(0, 1), w = nb(-1, 0), e = nb(1, 0);
    return raisedGL(persp, x * T - camX, y * T - camY, T, lv * RH, this.reliefAt(map, exp, x, y, kind, RH), {
      cap, base: { s, w, e }, edge: { n: n != null, s: s != null, w: w != null, e: e != null, sw: corner(-1), se: corner(1) },
      v: Math.floor(tileHash(x, y, 7302) * 3), alpha, tint: map.visible[i] ? LIT : DIM, lift: 1 + Math.min(0.12, lv * 0.02)
    });
  },

  /** 階段・梯子の 1 マスを GPU で */
  stairCellGL(map, exp, x, y, camX, camY, kind, RH, st, alpha, noClip) {
    const T = this.B.tile.size;
    const x0 = x * T - camX, y0 = y * T - camY;
    const tint = map.visible[y * map.w + x] ? LIT : DIM;
    const style = this.reliefAt(map, exp, x, y, kind, RH);
    if (st.ladder) { ladderGL(persp, x0, y0, T, RH, st, style.ladder, { alpha, tint }); return; }
    const at = (dx, dy) => (sameStair(map, st, x + dx, y + dy) ? undefined : floorBeside(map, x, y, dx, dy));   // undefined：同じ段の続き
    const px = (h) => (h == null ? null : h * RH);
    const W = at(-1, 0), E = at(1, 0), N = at(0, -1), S = at(0, 1);
    const [l, r] = st.dy ? [W, E] : [N, S];
    const high = (h) => (h === undefined ? 0 : h === null ? Infinity : h * RH);
    stairGL(persp, x0, y0, T, RH, st, style, {
      low: { w: px(W), e: px(E), s: px(S) }, run: { l: l === undefined, r: r === undefined }, wall: { l: high(l), r: high(r) },
      v: Math.floor(tileHash(x, y, 7302) * 3), alpha, tint, noClip
    });
  }
};
