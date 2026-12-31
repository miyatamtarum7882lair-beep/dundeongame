// File: src/ui/view/reliefCells.js
// DungeonView のメソッド：高い床・階段・梯子の 1 マスを、材料の絵で GPU にためる（2026-12-27。作りは ui/relief/）
import { stairAt, levelAt, standTop } from '../../dungeon/levels.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { CASTLE_MAPS } from '../../data/castleMaps.js';
import { reliefStyleOf } from '../relief/styles.js';
import { raisedGL, faceOf } from '../relief/raised.js';
import { stairGL, ladderGL } from '../relief/stair.js';
import { dressBoxGL, stairRailGL } from '../relief/dress.js';
import { frameCellGL, frameRoofGL } from '../relief/frameDeck.js';
import { frameStyleOf } from '../../data/reliefDress.js';
import { glSnap, glFx, glQuad, glSceneActive } from '../glScene.js';
import { persp } from '../perspective.js';
import { tileHash } from '../mapRealism.js';
import { seenDist } from '../voidScenery.js';
import { bathRoomAt } from '../bath3d.js';
import { shrineRoomAt } from '../shrine3d.js';
import { castleHallCell } from './castleVoid.js';
import { rimRows } from './pitRim.js';
import { hasBalconyNear } from './groundKit.js';

const DIM = [0.5, 0.5, 0.5], LIT = [1, 1, 1];
/** まだ見ていない高い床の暗さ：見た所から遠いほど、闇に沈む（2026-12-28） */
const VEILED = [0.72, 0.72, 0.72];   // 草原：遠いほど暗くするのは、もやの色（veilBox）のほうで。草の絵は残す（2026-12-31。両方で暗くすると、草も土も消えて、平らな板に見えた）
const unseenTint = (map, x, y) => { const k = 0.5 * Math.max(0.12, 1 - (seenDist(map, x, y) - 1) * 0.3); return [k, k, k]; };
const inside = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h;
const solid = (map, x, y) => !inside(map, x, y) || (map.tiles[y * map.w + x] === TILE.WALL && map.deco[y * map.w + x] !== DECO.RAIL);

/**
 * となり（dx, dy の向き）の床の高さ（段の数）。壁なら null（草原の木・生け垣・柵は、壁とちがって向こうが見えるので、その足もとの高さ。2026-12-31：木のうしろの丘の面が描かれず、暗い板に見えた）
 *   段は、下の高さ（段が、こちらの面の下のほうを隠す）。ただし、こちらから下りていく段は、上の高さ（面は見えない）。
 *   梯子は、足もとの高さ（立てかけた壁の面を、ちゃんと描く。前は、梯子のうしろの壁に黒いすき間が空いていた）
 */
export function floorBeside(map, x, y, dx, dy) {
  const nx = x + dx, ny = y + dy;
  if (solid(map, nx, ny)) return map.stageId === 'meadow' && inside(map, nx, ny) && !(map.height?.[ny * map.w + nx] < 0) ? map.height?.[ny * map.w + nx] ?? 0 : null;
  const st = stairAt(map, nx, ny);
  if (!st) return levelAt(map, nx, ny);
  return !st.ladder && st.dx === dx && st.dy === dy ? st.top : st.bot;
}
/** 段 st と、同じ向き・同じ高さの段が、となりに続くか */
function sameStair(map, st, x, y) {
  const n = inside(map, x, y) ? stairAt(map, x, y) : null;
  return Boolean(n && !n.ladder && n.dx === st.dx && n.dy === st.dy && n.top === st.top);
}

/** 続いている段の、いちばん上・いちばん下か（head・foot）と、ぜんぶの高さ（段の数） */
function flightOf(map, st, x, y) {
  let top = st.top, bot = st.bot, up = 0, down = 0;
  for (let k = 1; k < 12; k++) { const n = inside(map, x - st.dx * k, y - st.dy * k) ? stairAt(map, x - st.dx * k, y - st.dy * k) : null; if (!n || n.ladder || n.dx !== st.dx || n.dy !== st.dy || n.bot !== top) break; top = n.top; up++; }
  for (let k = 1; k < 12; k++) { const n = inside(map, x + st.dx * k, y + st.dy * k) ? stairAt(map, x + st.dx * k, y + st.dy * k) : null; if (!n || n.ladder || n.dx !== st.dx || n.dy !== st.dy || n.top !== bot) break; bot = n.bot; down++; }
  return { head: !up, foot: !down, rise: top - bot };
}
/** 段の片がわに、手すりを付けるか：となりが、段より低い床（壁・高い床・段の続きなら、付けない） */
function railSide(map, st, x, y, dx, dy) {
  if (sameStair(map, st, x + dx, y + dy)) return false;
  const h = floorBeside(map, x, y, dx, dy);
  return h != null && h <= st.bot;
}

/** まだ見ていない台に、地面と同じ、もやの中の草の色を重ねる（2026-12-31。草原）。上の面は明るめ、横の面は暗めで、すそは地面の色へ（ぜんぶ同じ色だと、宙に浮いた 1 枚の板に見えた） */
function veilBox(x0, y0, T, H, { s, w, e }, { rgb, k }, alpha) {
  const c = (m) => [(rgb[0] / 255) * m, (rgb[1] / 255) * m, (rgb[2] / 255) * m, k * alpha], G = (x, y, h) => persp.ground(x, y, h), x1 = x0 + T, y1 = y0 + T;
  const q = (m, foot, ...p) => { if (p.every((o) => o.z == null || o.z > 1)) glQuad(null, ...p, 0, 0, 0, 0, [c(m), c(m), c(foot), c(foot)]); };
  q(1.16, 1.16, G(x0, y0, H), G(x1, y0, H), G(x1, y1, H), G(x0, y1, H));
  if (w != null && persp.tx < x0) q(0.6, 0.94, G(x0, y0, H), G(x0, y1, H), G(x0, y1, w), G(x0, y0, w));
  if (e != null && persp.tx > x1) q(0.6, 0.94, G(x1, y1, H), G(x1, y0, H), G(x1, y0, e), G(x1, y1, e));
  if (s != null) q(0.74, 0.94, G(x0, y1, H), G(x1, y1, H), G(x1, y1, s), G(x0, y1, s));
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
  raisedBoxGL(map, exp, x, y, camX, camY, kind, RH, capOf, alpha, veil = null) {
    const T = this.B.tile.size;
    const i = y * map.w + x;
    const lv = levelAt(map, x, y);
    const fr = map.frames?.get(i);
    if (fr) return this.frameBoxGL(map, fr, x, y, camX, camY, RH, alpha);   // 骨組みの台（櫓・見張り台。2026-12-28）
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
    // 下りの段が、まだ見えていなくて描かれないとき（levelRows の stairSeen）：足もとの地面まで、面を描く（2026-12-31：段の所だけ、台の面に穴が空いて、向こうの地面が見えていた）
    const bare = (dx, dy) => { const nx = x + dx, ny = y + dy; return inside(map, nx, ny) && !map.explored[ny * map.w + nx] && Boolean(stairAt(map, nx, ny)) && !this.stairSeen(map, nx, ny); };
    const nb = (dx, dy) => { const h = bare(dx, dy) ? 0 : floorBeside(map, x, y, dx, dy); return h != null && h < lv ? Math.max(0, h) * RH : null; };
    const corner = (dx) => !solid(map, x + dx, y + 1) && standTop(map, x + dx, y + 1) < lv;   // ななめ手前：段なら、段の上の高さで（段の上のふちに、石のかけらを置かない）
    const n = nb(0, -1), s = nb(0, 1), w = nb(-1, 0), e = nb(1, 0);
    const style = this.reliefAt(map, exp, x, y, kind, RH), tint = map.visible[i] ? LIT : map.explored[i] ? DIM : veil ? VEILED : unseenTint(map, x, y);
    const edge = { n: n != null, s: s != null, w: w != null, e: e != null, sw: corner(-1), se: corner(1) };
    const ok = raisedGL(persp, x * T - camX, y * T - camY, T, lv * RH, style, {
      cap, base: { s, w, e }, edge, v: Math.floor(tileHash(x, y, 7302) * 3), alpha, tint, lift: 1 + Math.min(0.12, lv * 0.02)
    });
    if (!map.explored[i]) { if (veil && ok) veilBox(x * T - camX, y * T - camY, T, lv * RH, { s, w, e }, veil, alpha); return true; }
    if (!ok || !style.dress || alpha < 0.5 || lv <= 0 || map.deco[i] === DECO.RAIL) return ok;
    // 仕上げ（2026-12-28。ui/relief/dress.js）：柱形・くぼみ・ふちの囲い。梯子の付く所は、開けておく
    const lad = (dx, dy) => Boolean(inside(map, x + dx, y + dy) && stairAt(map, x + dx, y + dy)?.ladder);
    const south = inside(map, x, y + 1) ? stairAt(map, x, y + 1) : null;
    const goes = (dx) => !solid(map, x + dx, y) && !stairAt(map, x + dx, y) && levelAt(map, x + dx, y) === lv && (floorBeside(map, x + dx, y, 0, 1) ?? 99) < lv;
    dressBoxGL(persp, x * T - camX, y * T - camY, T, lv * RH, style, style.dress, {
      edge, base: { s: s ?? 0, w: w ?? 0, e: e ?? 0 }, open: { n: lad(0, -1), s: lad(0, 1), w: lad(-1, 0), e: lad(1, 0), face: Boolean(south) }, run: { w: goes(-1), e: goes(1) }, tx: x, ty: y, lv, RH, alpha, tint
    });
    return ok;
  },

  /** 骨組みの台 1 マス（ui/relief/frameDeck.js） */
  frameBoxGL(map, fr, x, y, camX, camY, RH, alpha) {
    const T = this.B.tile.size, i = y * map.w + x;
    const cam = (persp.tx + camX) / T - 0.5;
    let lead = x;
    for (let q = fr.x; q < fr.x + fr.w; q++) if (map.explored[y * map.w + q] && Math.abs(q - cam) > Math.abs(lead - cam)) lead = q;
    const lad = (dx, dy) => Boolean(inside(map, x + dx, y + dy) && stairAt(map, x + dx, y + dy)?.ladder);
    frameCellGL(persp, x * T - camX, y * T - camY, T, fr.top * RH, frameStyleOf(map.terrain ?? map.castleLook), {
      x0: fr.x * T - camX, x1: (fr.x + fr.w) * T - camX, y0: fr.y * T - camY, y1: (fr.y + fr.h) * T - camY,
      first: y === fr.y, last: y === fr.y + fr.h - 1, lead: x === lead, open: { n: lad(0, -1), s: lad(0, 1), w: lad(-1, 0), e: lad(1, 0) }
    }, { alpha, tint: map.visible[i] ? LIT : DIM, seed: fr.x * 7 + fr.y * 3 + x });
    return true;
  },

  /** 立つ子のあとに描くもの（2026-12-28）：東西の階段の手前の手すり・骨組みの台の屋根と手前の柱 */
  reliefFrontRow(F, y, kind) {
    const { map, exp, T, camX, camYt, RH, time } = F;
    if (!map.height || y < 0 || y >= map.h || !glSceneActive() || (this.cellarK ?? 0) > 0.5) return;
    const alpha = this._farCut?.(y) ?? 1, fog = this._farFog?.(y) ?? 0;
    if (alpha <= 0.02) return;
    for (let x = Math.max(0, F.xa); x <= Math.min(map.w - 1, F.xb); x++) {
      const i = y * map.w + x;
      if (!map.explored[i]) continue;
      const tint = map.visible[i] ? LIT : DIM;
      const st = map.deco[i] === DECO.STEPS ? stairAt(map, x, y) : null;
      if (st && st.dx && st.bot >= 0 && railSide(map, st, x, y, 0, 1)) {
        const D = this.reliefAt(map, exp, x, y, kind, RH).dress;
        if (D?.rail) { glFx(y + 0.5, 1, fog); stairRailGL(persp, x * T - camX, y * T - camYt, T, RH, st, D, 'r', { ...flightOf(map, st, x, y), alpha, tint }); glFx(); }
      }
      const fr = map.frames?.get(i);
      if (fr && y === fr.y + fr.h - 1 && (x === fr.x || !map.explored[y * map.w + fr.x])) {
        glFx(y + 1.6, 1, fog);
        frameRoofGL(persp, { x0: fr.x * T - camX, x1: (fr.x + fr.w) * T - camX, y0: fr.y * T - camYt, y1: (fr.y + fr.h) * T - camYt }, T, fr.top * RH, frameStyleOf(map.terrain ?? map.castleLook), { alpha, tint, time });
        glFx();
      }
    }
  },

  /** 階段・梯子の 1 マスを GPU で */
  stairCellGL(map, exp, x, y, camX, camY, kind, RH, st, alpha, noClip) {
    const T = this.B.tile.size;
    const x0 = x * T - camX, y0 = y * T - camY;
    const tint = map.visible[y * map.w + x] ? LIT : DIM;
    const style = this.reliefAt(map, exp, x, y, kind, RH);
    if (st.ladder) { this._ladderKind = style.ladder.kind; ladderGL(persp, x0, y0, T, RH, st, style.ladder, { alpha, tint }); return; }
    const at = (dx, dy) => (sameStair(map, st, x + dx, y + dy) ? undefined : floorBeside(map, x, y, dx, dy));   // undefined：同じ段の続き
    const px = (h) => (h == null ? null : h * RH);
    const W = at(-1, 0), E = at(1, 0), N = at(0, -1), S = at(0, 1);
    const [l, r] = st.dy ? [W, E] : [N, S];
    const high = (h) => (h === undefined ? 0 : h === null ? Infinity : h * RH);
    stairGL(persp, x0, y0, T, RH, st, style, {
      low: { w: px(W), e: px(E), s: px(S) }, run: { l: l === undefined, r: r === undefined }, wall: { l: high(l), r: high(r) },
      v: Math.floor(tileHash(x, y, 7302) * 3), alpha, tint, noClip, rim: st.bot < 0 && !noClip ? rimRows(map, x, y) * T : 0
    });
    if (!style.dress?.rail || alpha < 0.5 || st.bot < 0) return;
    // 手すり（2026-12-28）：東西の段の手前がわは、段に立つ子のあとに（reliefFrontRow）
    const o = { ...flightOf(map, st, x, y), alpha, tint };
    if (st.dy) { const [a, b] = persp.tx < x0 + T / 2 ? ['r', 'l'] : ['l', 'r']; for (const s of [a, b]) if (railSide(map, st, x, y, s === 'l' ? -1 : 1, 0)) stairRailGL(persp, x0, y0, T, RH, st, style.dress, s, o); } else if (railSide(map, st, x, y, 0, -1)) stairRailGL(persp, x0, y0, T, RH, st, style.dress, 'l', o);
  }
};
