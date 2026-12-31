// File: src/ui/view/stageRows.js
// DungeonView のメソッド：草原（木・生け垣・草むら）と、町（建物・家具）の、1 行ぶん
import { drawGrassPersp, treeAt, drawHedgePersp, drawTreePersp } from '../meadow3d.js';
import { drawFlowersRow } from '../life/flowers.js';
import { gustAt } from '../life/gust.js';
import { persp } from '../perspective.js';
import { meadowSceneryAt, drawMeadowSceneryPersp, drawBramblePersp } from '../voidStage2.js';
import { glFx, glSceneActive, glSceneDebug } from '../glScene.js';
import { drawRiverBridgePersp } from '../span3d.js';
import { buildingAt, furnOf, isLowFurn, drawDistrictPersp } from '../district3d.js';
import { levelH, levelAt } from '../../dungeon/levels.js';
import { clipAboveSouth } from '../levels3d.js';
import { lowRows } from './pitRim.js';
import { drawCellarBarrels } from '../cellarProps.js';
import { drawFencePersp, roofThemeOf } from '../voidStage3.js';
import { districtIndoor } from '../districtView.js';
import { drawWindowRow } from '../windowLight.js';
import { isAcademy } from '../academy3d.js';
import { academyRow } from '../academy/life.js';
import { frontWall } from '../academy/rooms.js';
import { lampRow } from '../lampSources.js';
import { isEast } from '../east3d.js';
import { drawEastFixtures } from '../east/fixtures.js';
import { arcadeFrontRow, arcadeRoofRow } from '../arcade/roof.js';
import { roofEdgeRow, plankRopeRow } from '../rooftop/edge.js';
import { WOODS } from '../east/woods.js';
import { groveRow } from '../east/grove.js';
import { homeRow } from '../east/hut.js';
import { lanternRow } from '../east/stalls.js';
import { drawVoidRow } from '../voidScenery.js';
import { drawSpansRow } from '../street3d.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { drawWallPersp, drawBarsPersp } from '../stone/persp.js';
import { isLagoon, lagoonGlass } from '../lagoon3d.js';
import { lagoonWallFoot } from '../lagoon/wallFoot.js';

/** 草原と町の、壁と置き物の行 */
export const stageRowMethods = {
  /**
   * 遠近の草原の 1 行（2026-12-02。ui/meadow3d.js）：草むらの奥の葉 → 木・生け垣（カメラから遠い列から）→ キャラ → 草むらの手前の葉（足もとを隠す）
   */
  meadowRowPersp(g, map, exp, y, xa, xb, list, cam, time, camX, camY, AL, columns = null) {
    const T = this.B.tile.size;
    const inside = (x) => x >= 0 && y >= 0 && x < map.w && y < map.h;
    // 2026-12-18：地下（ほら穴・洞窟）にいるあいだは、地上の木・生け垣・草むら・景色を消す（土の中なので見えない。地上の床は暗く沈めてある）
    const up = Math.max(0, 1 - (this.cellarK ?? 0) * 1.4);
    const grassAt = (x) => up > 0.05 && inside(x) && map.explored[y * map.w + x] && map.tiles[y * map.w + x] !== TILE.WALL && map.deco[y * map.w + x] === DECO.GRASS;
    const lvH = map.height ? levelH(map, this.B.render.persp) : 0, grassH = (x) => (lvH ? Math.max(0, levelAt(map, x, y)) * lvH : 0);
    for (let x = xa; x <= xb; x++) if (grassAt(x)) drawGrassPersp(g, x, y, T, persp, cam, false, time, gustAt(map, x, y, time), map.terrain === 'windmill', grassH(x));
    const camCol = (persp.tx + camX) / T - 0.5;
    const things = [];
    for (let x = xa; x <= xb && up > 0.05; x++) {
      const i = y * map.w + x;
      if (inside(x) && map.explored[i] && map.tiles[i] === TILE.WALL && map.deco[i] === DECO.HEDGE) things.push({ x, kind: 'hedge' });
      else if (inside(x) && map.explored[i] && map.tiles[i] === TILE.WALL && map.deco[i] === DECO.TABLE) things.push({ x, kind: 'table' });
      else if (treeAt(map, x, y)) { const sc = meadowSceneryAt(map, x, y); things.push(sc ? { x, kind: 'scenery', sc } : { x, kind: 'tree' }); }   // 2026-12-10：森の奥・マップの外は、ところどころマップごとの景色（ui/voidStage2.js）
    }
    things.sort((a, b) => Math.abs(b.x - camCol) - Math.abs(a.x - camCol));
    // 主人公より手前（カメラの側）の木も、不透明のまま。主人公のまわりだけ、点ごとに溶ける（ui/wallMelt.js。2026-12-24）
    for (const t of things) {
      const i = y * map.w + t.x;
      const bush = t.kind === 'hedge' && map.terrain === 'forest';
      const alpha = (t.kind === 'table' ? AL.propA(i) : AL.wallA(i)) * up;
      if (t.kind === 'table') glFx(); else if (bush) AL.fxLow(y); else if (inside(t.x)) AL.fxWall(i, y); else glFx(y, 0, this._farFog?.(y) ?? 0);
      const dim = !inside(t.x) || !map.visible[i];
      if (t.kind === 'scenery') drawMeadowSceneryPersp(g, t.sc, t.x, y, T, persp, cam, { alpha, dim, time });
      else if (bush) drawBramblePersp(g, map, t.x, y, T, persp, cam, { alpha, screenAlpha: AL.solidA(i) * up, dim });   // 森の茨の茂み（2026-12-29）
      else if (t.kind === 'hedge') drawHedgePersp(g, map, t.x, y, T, persp, cam, { alpha, dim });
      else if (t.kind === 'table') this.teaTablePersp(g, map, t.x, y, cam, time, alpha, dim);
      else drawTreePersp(g, map, t.x, y, T, persp, cam, { alpha, dim, time });
    }
    glFx();
    // 川の橋（2026-12-10。ui/span3d.js）：奥の手すり・橋の面 → キャラ → 手前の手すり
    const bridgeAt = (x) => inside(x) && map.explored[y * map.w + x] && map.deco[y * map.w + x] === DECO.BRIDGE && !(map.height?.[y * map.w + x] < 0);   // 地下の小川の橋は、地下の高さで（underBridgesRow）
    for (let x = xa; x <= xb; x++) if (bridgeAt(x)) drawRiverBridgePersp(g, persp, map, x, y, T, cam, { part: 'back', dim: !map.visible[y * map.w + x], style: 'wood', alpha: this._farFade?.(y) ?? 1 });
    columns?.();   // 遺跡の柱・藤棚（2026-12-28）
    const bloom = { xa, xb, T, P: persp, cam, time, hero: up > 0.95 ? this.heroPos : null };   // 立って咲く花（2026-12-31。ui/life/flowers.js）
    drawFlowersRow(g, map, y, { ...bloom, front: false });
    this.unitsPersp(g, exp, list, camX, camY, time, y);
    drawFlowersRow(g, map, y, { ...bloom, front: true });
    for (let x = xa; x <= xb; x++) if (bridgeAt(x)) drawRiverBridgePersp(g, persp, map, x, y, T, cam, { part: 'front', dim: !map.visible[y * map.w + x], style: 'wood', alpha: this._farFade?.(y) ?? 1 });
    for (let x = xa; x <= xb; x++) if (grassAt(x)) drawGrassPersp(g, x, y, T, persp, cam, true, time, gustAt(map, x, y, time), map.terrain === 'windmill', grassH(x));
  },

  /** 遠近の繁華街の 1 行（2026-12-02。ui/district3d.js）：建物・家具（カメラから遠い列から）→ こぼれ・キャラ */
  cityRowPersp(g, map, exp, y, xa, xb, list, cam, time, camX, camY, AL, terrain, columns = null, frame = null) {
    const T = this.B.tile.size;
    const inside = (x) => x >= 0 && y >= 0 && x < map.w && y < map.h;
    const camCol = (persp.tx + camX) / T - 0.5;
    const hp = this.heroPos ?? { x: 0, y: -999 };
    const xs = [];
    for (let x = xa; x <= xb; x++) {
      const i = y * map.w + x;
      const furn = inside(x) && map.explored[i] && map.tiles[i] === TILE.WALL && (map.edge[i] || map.deco[i]);
      if (furn || (!(inside(x) && map.height?.[i] < 0) && buildingAt(map, x, y, terrain))) xs.push(x);
    }
    xs.sort((a, b) => Math.abs(b - camCol) - Math.abs(a - camCol));
    const WH = this.B.render.persp?.cityWallH ?? 128;
    const cellarK = this.cellarK ?? 0;
    const RHc = levelH(map, this.B.render.persp);
    for (const x of xs) {
      const i = y * map.w + x;
      const skin = this._dom && frame ? this.domainSkin(frame, x, y) : null;   // 女の子の蜜室の壁（2026-12-30）
      if (skin?.k >= 1) { if (!skin.prop) this.domainWall(frame, x, y, skin); continue; }
      // 2026-12-18 ステージ 3：街の地下の中の柱・格子・樽（地下の床の高さに）。地上からは、床の下に隠れる
      if (inside(x) && map.height?.[i] < 0 && map.tiles[i] === TILE.WALL) {
        if (map.deco[i] === DECO.WATER) continue;   // 地下の水（levelsRowPersp）
        const wb = map.height[i] * RHc;
        const Pb = { ...persp, ground: (wx, wy, hh = 0) => persp.ground(wx, wy, hh + wb) };
        const dim = !map.visible[i];
        const al = cellarK > 0.5 && this.heroPos && y > Math.round(this.heroPos.y) + 0.5 ? 0.35 : 1;
        if (this.underWallGL(map, x, y, cam, wb, { alpha: this._farCut?.(y) ?? 1, dim, time, shelf: false, WH: -wb })) continue;
        g.save();
        if (cellarK < 0.5) clipAboveSouth(g, persp, x * T - cam.x, (y + lowRows(map, x, y)) * T - cam.y, T);
        if (al < 1) g.globalAlpha *= al;
        if (map.deco[i] === DECO.BARS) drawBarsPersp(g, map, x, y, T, persp, cam, { dim, base: wb });
        else if (map.deco[i] === DECO.BARREL) drawCellarBarrels(g, Pb, x * T - cam.x, y * T - cam.y, T, dim, x * 31 + y * 17);   // 酒蔵の樽（2026-12-18）
        else drawWallPersp(g, map, x, y, T, Pb, cam, { time, dim, WH: -wb });
        g.restore();
        continue;
      }
      // 2026-12-24：建物・置き物は、不透明のまま。主人公のまわりだけ、点ごとに溶ける（ui/wallMelt.js）。低い置き物は、体にかかる所だけ
      const F = inside(x) ? furnOf(map.deco[i]) : null;
      const prop = Boolean(F && (F.prop || map.deco[i] === DECO.FOUNTAIN));   // 2D の立体の置き物
      const alpha = prop ? AL.propA(i) : AL.wallA(i);
      if (cellarK > 0.5 && alpha <= 0.01) continue;   // 地下にいる：地上の建物は見えない
      if (prop) glFx(); else if (isLowFurn(F)) AL.fxLow(y); else if (inside(x)) AL.fxWall(i, y); else glFx(y, 0, this._farFog?.(y) ?? 0);
      if (inside(x) && map.deco[i] === DECO.HEDGE) { AL.fxLow(y); drawFencePersp(g, map, x, y, T, persp, cam, { alpha, screenAlpha: Math.max(AL.solidA(i, 90), 0.4) * alpha, dim: !map.visible[i], terrain }); continue; }   // 低い塀と金網のフェンス（2026-12-10。ui/voidStage3.js）
      if (isLagoon(terrain) && inside(x) && !map.deco[i] && glSceneActive() && (lagoonGlass(terrain) || y > hp.y - 1)) { AL.fxLow(y); lagoonWallFoot(persp, map, x, y, T, x * T - cam.x, y * T - cam.y, terrain, { alpha, tint: map.visible[i] ? null : [0.5, 0.5, 0.5] }); AL.fxWall(i, y); }   // 水の都の壁の根もと：壁が溶けても残る（2026-12-31）
      drawDistrictPersp(this, g, map, x, y, T, persp, cam, { time, alpha, dim: !inside(x) || !map.visible[i], terrain, WH });
      if (skin) this.domainWall(frame, x, y, skin);
      if (inside(x) && districtIndoor(terrain) && this._real?.mirror) this._mirrorOn?.(x, y, i, !map.visible[i]);   // 店の中の壁の鏡（2026-12-18）
    }
    const lampO = this._atmos && (this.cellarK ?? 0) < 0.5 ? { T, P: persp, camX: cam.x, camY: cam.y, hero: this.heroPos, fade: this._farFade?.(y) ?? 1 } : null;   // 足した灯り（2026-12-24。ui/lampSources.js）：壁の街灯はキャラの前に、卓の上の吊り灯はあとに
    if (this._wins?.rows.has(y)) drawWindowRow(g, map, this._atmos, this._wins, y, { T, P: persp, camX: cam.x, camY: cam.y, time, alphaOf: (i) => { AL.fxWall(i, y); return AL.wallA(i) * (isAcademy(terrain) ? 1 - frontWall(y, this.heroPos) : 1); } });   // 教室・宿の窓の光（2026-12-24）
    columns?.();   // 柱とアーチ（2026-12-28）
    if (lampO) lampRow(g, map, terrain, y, { ...lampO, wall: true, time });
    if (isAcademy(terrain) && (this.cellarK ?? 0) < 0.5) academyRow(map, y, { T, P: persp, camX: cam.x, camY: cam.y, time, xa, xb, AL, hero: this.heroPos });   // 学園：窓のカーテン・舞台の幕・机の上の物（2026-12-31）
    if (lampO && isEast(terrain)) drawEastFixtures(g, map, terrain, y, { ...lampO, time, xa, xb });   // 七輪・風鈴・湯のみの湯気・桟橋の杭と小舟（2026-12-31。ui/east/fixtures.js）
    const ropes = terrain === 'rooftop' ? { T, P: persp, camX: cam.x, camY: cam.y, xa, xb, hero: this.heroPos, fade: this._farFade?.(y) ?? 1 } : null;   // 屋上のネオン（2026-12-31）：谷のふちの塀・渡り板の灯りの綱
    if (ropes) { roofEdgeRow(map, y, { ...ropes, AL }); plankRopeRow(map, y, { ...ropes, front: false }); }
    if (terrain === 'arcade') arcadeFrontRow(map, y, { T, P: persp, camX: cam.x, camY: cam.y, xa, xb, AL });   // アーケード通りの、口の上の壁・日よけ・看板（2026-12-31）
    const woods = WOODS.has(terrain) && (this.cellarK ?? 0) < 0.5 ? { T, P: persp, camX: cam.x, camY: cam.y, xa, xb, AL, hero: this.heroPos, time, fade: this._farFade?.(y) ?? 1, fogOf: (r) => this._farFog?.(r) ?? 0, buildingAt } : null;   // 竹林の小道・縁日の参道（2026-12-31）：葉のかたまり・茅の軒と社の屋根・提灯の列
    if (woods) { homeRow(map, y, woods); groveRow(map, y, woods); lanternRow(map, y, woods); }
    this.unitsPersp(g, exp, list, camX, camY, time, y);
    if (ropes) plankRopeRow(map, y, { ...ropes, front: true });
    if (terrain === 'arcade' && (this.cellarK ?? 0) < 0.5) arcadeRoofRow(map, y, { T, P: persp, camX: cam.x, camY: cam.y, xa, xb, hero: this.heroPos, fade: this._farFade?.(y) ?? 1, time });   // ガラス屋根
    if (lampO) lampRow(g, map, terrain, y, { ...lampO, wall: false });
    glFx(y, 0, this._farFog?.(y) ?? 0);   // 屋上の飾りも、建物と同じ穴・もやを受ける
    const roofTh = (this.cellarK ?? 0) > 0.5 ? null : roofThemeOf(map);   // 屋上の飾り（2026-12-10。ui/voidStage3.js）：建物の箱のあと。地下にいるときは描かない（2026-12-18）
    // 2026-12-19：屋上の飾りも GPU にためる（前は 2D で、飾りのある行ごとに、ためた壁を貼っていた。広場で 1 コマに 3〜4 回）
    if (roofTh) drawVoidRow(g, { map, y, xa: xa - 3, xb: xb + 3, T, P: persp, cam, WH, time, gl: glSceneActive() && !glSceneDebug.eager, hero: this.heroPos, fade: (glSceneActive() ? this._farCut?.(y) : this._farFade?.(y)) ?? 1, theme: roofTh });
    glFx();
    if (!districtIndoor(terrain) && (this.cellarK ?? 0) < 0.5) drawSpansRow(g, map, terrain, y, T, persp, cam.x, cam.y, time, hp, WH);   // 細い通りの上の、提灯の綱（2026-12-08）
  }
};
