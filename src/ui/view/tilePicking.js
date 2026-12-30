// File: src/ui/view/tilePicking.js
// DungeonView のメソッド：カーソルの下のマスを探す（高い床・壁の面・地下）
import { hasLevels, levelH, liftAt, standTop, stairAt, levelAt } from '../../dungeon/levels.js';
import { viewZoom } from '../viewZoom.js';
import { persp } from '../perspective.js';
import { meltAt } from '../wallMelt.js';
import { TILE } from '../../dungeon/tiles.js';

/** マスの中の点 (u, v)（0〜1）の、床の高さ。段は坂のとおり。flat：平らなマスの高さ */
function surfaceOf(map, x, y, flat, RH) {
  const st = stairAt(map, x, y);
  if (!st || st.ladder) return () => flat;
  return (u, v) => (st.top + (st.bot - st.top) * Math.max(0, Math.min(1, st.dx > 0 ? u : st.dx < 0 ? 1 - u : st.dy > 0 ? v : 1 - v))) * RH;
}

/** カーソルの下のマスを探す */
export const tilePickMethods = {
  /**
   * 画面の点 → マス（2026-12-03）：高い床・段の上面に当たるマスを、手前（画面の下）のものから選ぶ。高さの無い階は null（床の高さで選ぶ）
   */
  pickTilePersp(map, sx, sy, camX, camYt) {
    if (!map || !hasLevels(map)) return null;
    const T = this.B.tile.size;
    const PCq = this.B.render.persp;
    const x0 = viewZoom.k === 1 ? sx : (sx - viewZoom.cx) / viewZoom.k + viewZoom.cx;
    const y0 = viewZoom.k === 1 ? sy : (sy - viewZoom.cy) / viewZoom.k + viewZoom.cy;
    const floorAt = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.tiles[y * map.w + x] !== TILE.WALL;
    if ((this.cellarK ?? 0) > 0.5 && this.heroPos) return this.pickCellarTile(map, x0, y0, camX, camYt);   // 地下室にいる：上の階の台は見えない
    const hi = this.pickHighTile(map, x0, y0, camX, camYt);
    if (hi) return hi;
    const g0 = persp.fromScreen(x0, y0);
    if (!g0) return null;
    const bx = Math.floor((g0.x + camX) / T);
    const by = Math.floor((g0.y + camYt) / T);
    // 低い所（窪地・すり鉢・地下への階段）：視線が、地面の高さから下へ入った所から、奥の行へたどる（2026-12-29。前は、段を平らな板とみなしていた）
    if (!floorAt(bx, by) || liftAt(map, bx, by, PCq) < 0) {
      const low = this.marchTiles(map, x0, y0, camX, camYt, by, by - 10, (x, y) => floorAt(x, y) && liftAt(map, x, y, PCq) < 0);
      if (low) return { tx: low.x, ty: low.y };
    }
    return { tx: bx, ty: by };
  },

  /**
   * 視線を、手前の行 y0 から奥の行 y1 へたどり、はじめに当たった床・段のマス（2026-12-29）。ok(x, y)：選んでよいマス。無ければ null
   *   面の上から下へ抜けたら、当たり。マスに入ったとき、もう面より下なら、その段・台の前の面
   */
  marchTiles(map, px, py, camX, camYt, y0, y1, ok) {
    const T = this.B.tile.size, PCq = this.B.render.persp, RH = levelH(map, PCq);
    const { o, d } = persp.ray(px, py);
    if (d.y >= -1e-6) return null;
    const tOf = (y) => (y * T - camYt - o.y) / d.y;
    for (let y = Math.min(map.h - 1, y0); y >= Math.max(0, y1); y--) {
      const t0 = Math.max(40, tOf(y + 1)), t1 = tOf(y);   // 40：カメラのすぐ前は、描いていない
      if (t1 <= t0) continue;
      const xa = (o.x + d.x * t0 + camX) / T, xb = (o.x + d.x * t1 + camX) / T;
      const step = xb >= xa ? 1 : -1;
      for (let x = Math.floor(xa); step > 0 ? x <= Math.floor(xb) : x >= Math.floor(xb); x += step) {
        if (x < 0 || x >= map.w || !ok(x, y)) continue;
        const inAt = Math.abs(d.x) < 1e-6 ? t0 : Math.max(t0, (((step > 0 ? x : x + 1) * T) - camX - o.x) / d.x);
        const outAt = Math.abs(d.x) < 1e-6 ? t1 : Math.min(t1, (((step > 0 ? x + 1 : x) * T) - camX - o.x) / d.x);
        if (outAt < inAt) continue;
        const top = surfaceOf(map, x, y, liftAt(map, x, y, PCq), RH);
        if (o.h + d.h * outAt <= top((o.x + d.x * outAt + camX) / T - x, (o.y + d.y * outAt + camYt) / T - y) + 0.01) return { x, y };
      }
    }
    return null;
  },

  /**
   * 画面の点に見えている、高い床・段のマス（2026-12-25）：カメラからの視線を、手前の行から 1 マスずつたどり、台の面（前・横・上）に当たったマス。無ければ null
   *   前は、いちばん高い面で当たる点から探す行を決めていて、城の大階段・高い台のように、その面がカメラより高いと、床の 1 行しか探さず、ずっと奥のマスを選んでいた
   */
  pickHighTile(map, px, py, camX, camYt) {
    const T = this.B.tile.size;
    const PCq = this.B.render.persp;
    const { o, d } = persp.ray(px, py);
    if (d.y >= -1e-6) return null;
    const hp = this.heroPos;
    // カメラのすぐ手前（描いていない行）の台と、主人公を隠さないよう溶けている台（ui/wallMelt.js）は、選ばない：その向こうの床
    const south = hp ? Math.min(map.h - 1, Math.round(hp.y) + (persp.near ?? 3)) : map.h - 1;
    const heroTop = hp && map.heightAt ? standTop(map, Math.round(hp.x), Math.round(hp.y)) : 0;
    const faded = (x, y, top) => hp && y > hp.y + 0.2 && top > heroTop && meltAt(px, py, y, 1) < 0.5;
    const tOf = (y) => (y * T - camYt - o.y) / d.y;
    for (let y = south; y >= 0; y--) {
      const t0 = Math.max(40, tOf(y + 1));
      const t1 = tOf(y);
      if (t1 <= t0) continue;
      if (o.h + d.h * t0 <= 0) return null;   // もう、床に当たっている
      const xa = (o.x + d.x * t0 + camX) / T;
      const xb = (o.x + d.x * t1 + camX) / T;
      const step = xb >= xa ? 1 : -1;
      for (let x = Math.floor(xa); step > 0 ? x <= Math.floor(xb) : x >= Math.floor(xb); x += step) {
        if (x < 0 || x >= map.w || map.tiles[y * map.w + x] === TILE.WALL) continue;
        const h = liftAt(map, x, y, PCq);
        if (h <= 0) continue;
        const top = surfaceOf(map, x, y, h, levelH(map, PCq));   // その点の床の高さ（段は坂）
        const inAt = Math.abs(d.x) < 1e-6 ? t0 : Math.max(t0, (((step > 0 ? x : x + 1) * T) - camX - o.x) / d.x);
        const outAt = Math.abs(d.x) < 1e-6 ? t1 : Math.min(t1, (((step > 0 ? x + 1 : x) * T) - camX - o.x) / d.x);
        const over = (t) => o.h + d.h * t - top((o.x + d.x * t + camX) / T - x, (o.y + d.y * t + camYt) / T - y);
        if (outAt < inAt || over(outAt) > 0 || o.h + d.h * inAt < 0) continue;   // ずっと台の上・もう床より下
        if (!faded(x, y, stairAt(map, x, y)?.top ?? levelAt(map, x, y))) return { tx: x, ty: y };
      }
    }
    return null;
  },

  /**
   * 画面の点に、溶けていない壁が見えていれば、その壁のマス（2026-12-25）。床 floor より手前にある壁だけ
   *   手前（南）の行から：前の面・上面。主人公・女の子のまわりで溶けて、向こうが見えている所は、壁とみない（ui/wallMelt.js の meltAt）
   */
  pickWallPersp(map, sx, sy, camX, camYt, floor, wallTopAt, kindOf) {
    if (!map || !floor || (this.cellarK ?? 0) > 0.5) return null;
    const T = this.B.tile.size;
    const px = viewZoom.k === 1 ? sx : (sx - viewZoom.cx) / viewZoom.k + viewZoom.cx;
    const py = viewZoom.k === 1 ? sy : (sy - viewZoom.cy) / viewZoom.k + viewZoom.cy;
    const { o, d } = persp.ray(px, py);
    if (d.y >= -1e-6) return null;
    const hp = this.heroPos;
    const south = hp ? Math.round(hp.y) + (persp.near ?? 3) : map.h - 1;
    const tOf = (y) => (y * T - camYt - o.y) / d.y;   // 視線が、床の y の線（マス）を通る所
    const up = (t) => o.h + d.h * t - persp.landAt(o.y + d.y * t);   // 視線の、地面からの高さ（段々の地面。2026-12-30）
    // 手前の行から：視線がその行を横切るあいだに、壁の箱（高さ H）に入るか
    for (let y = Math.min(map.h - 1, south); y > floor.ty && y >= 0; y--) {
      const t0 = Math.max(40, tOf(y + 1));   // 40：カメラのすぐ前は、描いていない
      const t1 = tOf(y);
      if (t1 <= t0) continue;
      const xa = (o.x + d.x * t0 + camX) / T;
      const xb = (o.x + d.x * t1 + camX) / T;
      const step = xb >= xa ? 1 : -1;
      for (let x = Math.floor(xa); step > 0 ? x <= Math.floor(xb) : x >= Math.floor(xb); x += step) {
        if (x < 0 || x >= map.w) continue;
        const H = wallTopAt(x, y);
        if (!H) continue;
        // このマスの中にいるあいだの、視線の高さ（奥へ行くほど下がる）
        const inAt = Math.abs(d.x) < 1e-6 ? t0 : Math.max(t0, (((step > 0 ? x : x + 1) * T) - camX - o.x) / d.x);
        const outAt = Math.abs(d.x) < 1e-6 ? t1 : Math.min(t1, (((step > 0 ? x + 1 : x) * T) - camX - o.x) / d.x);
        if (outAt < inAt) continue;
        if (up(outAt) > H || up(inAt) < 0) continue;   // ずっと壁の上・もう床より下
        if (meltAt(px, py, y, kindOf(y * map.w + x)) > 0.55) return { x, y };
      }
    }
    return null;
  },

  /**
   * 地下にいるときの、画面の点 → マス（2026-12-18）：視線を手前の行からたどり、はじめに当たった床・段（marchTiles）。
   *   2026-12-29：前は、段を平らな板とみなしていて、段の上を押すと、4〜6 割が、別のマスになっていた。
   *   前は、マスの上面の四角で当てていて、カメラのすぐそば（地下から上る段）の四角が画面いっぱいの大きさになり、
   *   地下室の奥を押しても、手前の段が選ばれていた。選べるのは、地下の床・段・段の上の出口（上の階のほかの床は見えない）
   *   ステージ 2 以降の地下・窪地でも、そのまま使える（高さは liftAt）
   */
  pickCellarTile(map, sx, sy, camX, camYt) {
    const T = this.B.tile.size;
    const PCq = this.B.render.persp;
    const hp = this.heroPos;
    if (!hp) return null;
    const floorAt = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.tiles[y * map.w + x] !== TILE.WALL;
    const exitOf = (x, y) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => { const s = stairAt(map, x + dx, y + dy); return s && !s.ladder && s.dx === dx && s.dy === dy && s.top >= levelAt(map, x, y); });
    const shown = (x, y) => floorAt(x, y) && map.explored[y * map.w + x] && (levelAt(map, x, y) < 0 || stairAt(map, x, y) || exitOf(x, y));
    const hx = Math.round(hp.x);
    const hy = Math.round(hp.y);
    const heroH = liftAt(map, hx, hy, PCq);
    // 主人公より手前（南）で、主人公より高いマス（段・出口）は、土の中として薄く描いている（ghostRow）。
    //   カメラはその土の中にあるので、先に「薄くしていないマス」で当て、当たらなければ、薄いマスも含めて当てる
    const ghost = (x, y) => y > hy && liftAt(map, x, y, PCq) > heroH + 1;
    for (const pass of sy > persp.SY ? [0, 1] : [0]) {   // 薄い段は、主人公の足もとより下（手前）を押したときだけ
      const hit = this.marchTiles(map, sx, sy, camX, camYt, hy + 8, hy - 16, (x, y) => shown(x, y) && (pass || !ghost(x, y)));
      if (hit) return { tx: hit.x, ty: hit.y };
    }
    // どれにも当たらない（地下室の奥の壁・まわりの土）：主人公の床の高さで当たる所に、いちばん近い、地下の床
    //   2026-12-25：前は、当たったマスをそのまま返していて、そこが上の階の床だと、階段をのぼって、地下の外へ出ていった
    const g = persp.fromScreen(sx, sy, heroH);
    const gx = g ? (g.x + camX) / T - 0.5 : hx;
    const gy = g ? (g.y + camYt) / T - 0.5 : hy - 16;
    let best = null;
    for (let y = hy - 16; y <= hy + 8; y++) for (let x = hx - 12; x <= hx + 12; x++) {
      if (!shown(x, y) || levelAt(map, x, y) >= 0 || stairAt(map, x, y)) continue;
      const far = (x - gx) ** 2 + (y - gy) ** 2;
      if (!best || far < best.far) best = { x, y, far };
    }
    return { tx: best?.x ?? hx, ty: best?.y ?? hy, wall: true };
  }
};
