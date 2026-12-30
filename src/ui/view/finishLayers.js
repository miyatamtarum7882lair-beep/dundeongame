// File: src/ui/view/finishLayers.js
// DungeonView のメソッド：行を描き終わったあとの段（2026-12-27 に drawPersp から分けた）：宙を飛ぶ物 → カーソルの下のマスの探し方 → 明かり → 画面のふちの印
import { hasLevels, liftAt, underAt } from '../../dungeon/levels.js';
import { viewZoom } from '../viewZoom.js';
import { persp } from '../perspective.js';
import { meltAt } from '../wallMelt.js';
import { solidAt } from '../dungeon3d.js';
import { castleWallStyle } from '../castleView.js';
import { drawDistrictOver } from '../districtView.js';
import { furnOf } from '../district3d.js';
import { lagoonWallH } from '../lagoon3d.js';
import { mansionTallAt } from '../mansion3d.js';
import { GAP_BASE_H } from '../gapBase.js';
import { gardenRoomAt, gardenTopAt, gardenVoidH } from '../garden3d.js';
import { drawFirefliesPersp, treeAt } from '../meadow3d.js';
import { drawAir, drawRain, drawLightField } from '../atmosphere.js';
import { drawLighting, drawLightMap } from '../mapRealism.js';
import { lampLights } from '../lampSources.js';
import { drawRiteMarks } from '../npcRiteMarks.js';
import { AIR_H } from './groundKit.js';
import { drawKisses, drawShots } from './shots.js';
import { drawChaseMarkers, drawNpcSos } from './zones.js';
import { layoutOverlays } from './overlayLayout.js';
import { DECO } from '../../dungeon/tiles.js';
import { drawTorchGlowPersp } from '../stone/persp.js';

/** 行を描き終わったあとの段 */
export const finishLayerMethods = {
  /** 宙：燭台の明かり・飛んでいる弾とキス・雨・舞うもの */
  drawAirLayer(F) {
    const { g, exp, map, A, T, PC, lw, lh, time, hr, camX, camYt, xa, xb, ya, yb, isle, meadow, city, mansion, brothel, wallHs, under } = F;
    if (!isle && !meadow && !city && !mansion && !under) drawTorchGlowPersp(g, map, xa, xb, ya, yb, T, persp, F.cam, time, wallHs, (tx, ty) => {   // 地下室では、上の階の燭台は見えない
      if (brothel && this._castle && castleWallStyle(this._castle, map, tx, ty) === 'hedge') return 0;   // 生け垣には燭台が無い（2026-12-15）
      const q = persp.ground((tx + 0.5) * T - camX, (ty + 1) * T - camYt, Math.min(wallHs * 0.62, 112));
      return F.farFade(ty) * meltAt(q.x, q.y, ty, 0);
    });
    // 飛んでいる弾・投げキッス：宙の高さに、奥ほど小さく（壁より手前に描く）
    //   2026-12-07：カメラの近く（主人公より手前）を通る弾は、奥行きの拡大が際限なく大きくなり、画面を覆って見えなくなっていた。大きさは、主人公の所の何倍まで（balance.render.shotScaleMax）
    const sMax = persp.ground(hr.x * T + T / 2 - camX, hr.y * T + T / 2 - camYt, viewZoom.base + AIR_H).s * (this.B.render.shotScaleMax ?? 1.4);
    const place = (wx, wy, h) => { const q = persp.ground(wx - camX, wy - camYt, h); if (q.s > sMax) q.s = sMax; return q; };   // マスの真ん中から（2026-12-03：マスの絵と同じカメラ）
    const liftOf = hasLevels(map) ? (x, y) => liftAt(map, x, y, PC) : null;   // 高台から撃つ・高台へ撃つ（2026-12-03）
    drawKisses(g, exp, T, time, 'air', place, liftOf);
    drawShots(g, exp, T, time, 'air', place, liftOf);
    if (under) return;   // 地下にいるときは、雨も蛍も無い（2026-12-18）
    if (city) drawDistrictOver(g, exp, T, 0, 0, lw, lh, time);   // 雨の裏通り：雨（画面の座標で）
    if (A) {   // 舞うもの・雨（2026-12-24）
      const o = { P: persp, hero: hr, camX, camY: camYt, T, time, lw, lh };
      if (F.openAir) drawRain(g, A, o);
      drawAir(g, A, o);
    } else if (meadow) drawFirefliesPersp(g, persp, hr, camX, camYt, T, time);   // 草原の蛍（2026-12-08。ui/meadow3d.js）
  },

  /** カーソルの下のマス・壁の探し方と、「手前の壁に隠れているか」を、このコマのカメラで決める（ui/viewZoom.js・ui/tilePick.js が使う） */
  bindPicking(F) {
    const { exp, map, T, PC, camX, camYt, meadow, city, mansion, wallHs, kindOf } = F;
    viewZoom.pickTile = (sx, sy) => this.pickTilePersp(map, sx, sy, camX, camYt);
    // その壁の高さ（向こうの床を隠す、背の高い壁だけ。低い置き物・水・格子は 0）：壁を押したら、裏の床ではなく、その壁（2026-12-25）
    const wallTopAt = (x, y) => {
      if (F.isle) return 0;   // 拠点の浮島：壁は無い
      const i = y * map.w + x;
      if (!map.explored[i] || !(map.edge[i] || map.deco[i]) || !solidAt(map, x, y) || (map.height && map.height[i] < 0)) return 0;
      const d = map.deco[i];
      if (d === DECO.DOMPROP) return 0;   // 女の子の蜜室の置き物
      if (meadow) return d === DECO.HEDGE ? (map.terrain === 'forest' ? GAP_BASE_H.forest : T * 0.62) : treeAt(map, x, y) ? 170 : 0;
      if (city) return furnOf(d) || d === DECO.HEDGE ? 0 : wallHs;
      if (d === DECO.SHELF) return wallHs * (PC.shelfK ?? 0.6);
      if (mansion) return !d || mansionTallAt(map, exp, x, y) ? (gardenRoomAt(exp, x, y) || gardenVoidH(exp) != null ? gardenTopAt(exp, map, x, y, wallHs) : wallHs) : 0;   // 庭園の生け垣は、塀より低い（2026-12-28）
      return d && d !== DECO.MIRROR && d !== DECO.HEDGE ? 0 : wallHs * (map.tallMask?.[i] ? this.B.relief?.tall?.wallMul ?? 1.9 : 1);
    };
    viewZoom.pickWall = (sx, sy, floor) => this.pickWallPersp(map, sx, sy, camX, camYt, floor, wallTopAt, kindOf);
    // 重ね描き（拾える物・床のトラップ）：手前の高い壁に隠れるマス（その壁が透けていないとき）
    viewZoom.hiddenAt = (tx, ty) => {
      if (F.isle) return false;
      if ((this.cellarK ?? 0) > 0.5 && !(map.height && map.heightAt(tx, ty) < 0)) return true;   // 地下室にいる：上の階の物は見えない（2026-12-02）
      if (this.cellarK < 0.3 && underAt(map, tx, ty) && map.heightAt(tx, ty) < -2) return true;   // 地上にいる：地下の物は、床を突き抜けて見えない（2026-12-29）
      for (let dy = 1; dy <= 2; dy++) {
        const yy = ty + dy;
        if (yy >= map.h || !solidAt(map, tx, yy)) continue;
        const k = yy * map.w + tx;
        // 2026-12-20：低い置き物（机・ベッド・ベンチ…）は、向こうを隠さない。
        //   前は、ここで「透けていない壁」と数えられて、机の 2 マス北までの祭壇・泉・拾える物・罠が、描かれなかった
        if (city && (furnOf(map.deco[k])?.h ?? 9) <= 0.62) continue;
        if (!map.explored[k] || !map.edge[k]) continue;
        const q = persp.ground((tx + 0.5) * T - camX, (ty + 0.5) * T - camYt, 12);   // その物の所で、手前の壁が溶けていれば見える（2026-12-24）
        if (meltAt(q.x, q.y, yy, kindOf(k)) > 0.55) return true;
      }
      return false;
    };
  },

  /** 明かり：まわりの明るさ × 灯りの色（2026-12-24。ui/atmosphere.js の光の場）。天候の表に無いマップは、明かりの地図 */
  drawLightLayer(F) {
    const { g, exp, map, A, T, PC, lw, lh, time, camX, camY, camYt, xa, xb, ya, yb, meadow, city, mansion, brothel, cellarK, under } = F;
    if (!exp.hero) return;
    const roofH = mansion ? PC.mansionWallH ?? 184 : brothel ? PC.brothelWallH ?? 184 : F.WH;
    const spots = () => this.lightsPersp(map, exp, xa, xb, ya, yb, camX, camYt, roofH, time);
    if (A) {
      const lights = spots();
      if (city && !under) for (const L of lampLights(map, F.cityT, { T, xa, xb, ya, yb, camX, camY: camYt, P: persp, zoom: (q) => viewZoom.zoomOnly(q), k: viewZoom.k, time, A, WH: lagoonWallH(F.cityT, PC.cityWallH ?? 128), view: this, hero: this.heroPos, fadeY: F.farFade })) lights.push(L);
      this.unitLights(exp, F.rows, camX, camY, lights, A);
      const UN = meadow ? [120, 118, 150] : [98, 88, 134];   // 地下の明るさ（外の光は届かない）
      drawLightField(g, A, lights, lw, lh, time, { amb: A.amb.map((v, i) => v + (UN[i] - v) * cellarK), orb: F.skyOn && !under ? F.orb : null, vig: F.isle ? 0.3 : 1 });   // 浮島：月と空が沈まないように、ふちは暗くしない
      if (under) return;
      g.save();   // 光るもの（蛍・光の中のほこり）は、明かりのあとに
      viewZoom.transform(g);
      drawAir(g, A, { P: persp, hero: F.hr, camX, camY: camYt, T, time, glow: true });
      g.restore();
    } else if ((!meadow && !city) || (city && under)) {   // 2026-12-18：街の地下は、明かりの地図で（吊り灯・水面・格子の光だけが明るい）
      // 2026-12-03：明かりの地図。部屋は暗く、燭台・シャンデリア・主人公の手もとだけが明るい
      drawLightMap(g, mansion ? 'mansion' : brothel ? 'brothel' : 'dungeon', spots(), lw, lh, time);
    } else {
      const lc = viewZoom.apply({ x: persp.tx, y: persp.ty - T * 0.4 });
      drawLighting(g, meadow ? 'meadow' : 'city', lc.x, lc.y, lw, lh, T, time);
    }
  },

  /** 画面のふちの印：追いかけている子・儀式の行き先・捕まっている冒険者。さいごに、頭の上の表示を並べる */
  drawScreenMarks(F) {
    const { g, exp, T, lw, lh, camX, camY, camYt, time } = F;
    drawChaseMarkers(g, exp, camX, camY, lw, lh, T, time);
    // 描いている範囲（手前 near・奥 far）の外は、画面の外として、ふちに矢印
    const project = (u) => {
      const hero = exp.hero;
      const dy = u.ty - (hero?.ty ?? u.ty);
      const q = persp.ground(u.tx * T + T / 2 - camX, u.ty * T + T / 2 - camYt);
      const o = viewZoom.zoomOnly(q);
      const within = dy >= -persp.far && dy <= persp.near && q.z > 1;
      return { x: o.x, y: o.y, within, dx: u.tx - (hero?.tx ?? u.tx), dy };
    };
    drawRiteMarks(g, exp, camX, camY, lw, lh, T, time, project);   // 捧げの儀式の行き先（2026-12-04。ui/npcRiteMarks.js）
    drawNpcSos(g, exp, camX, camY, lw, lh, T, time, project);   // 捕まっている冒険者の居場所（2026-12-02）
    layoutOverlays(this.overlays, this.B, this.heroSpot);
  }
};
