// File: src/ui/view/floorLayer.js
// DungeonView のメソッド：床の段（2026-12-27 に drawPersp から分けた）。床は、真上から裏の絵に描いてから、遠近で 1 行ずつ貼る。
//   drawFloorLayer：マスの絵 → 影・光だまり → 床の印。 drawGround：空・床・霧・吹き抜け
import { hasLevels, liftAt, inUnder } from '../../dungeon/levels.js';
import { persp } from '../perspective.js';
import { viewZoom } from '../viewZoom.js';
import { bathRoomAt, paintBathPool, bathPoolAnim } from '../bath3d.js';
import { drawRunes } from '../lab3d.js';
import { eastStill, isEast } from '../east3d.js';
import { academyStill, isAcademy } from '../academy3d.js';
import { academyWaterOf, academyWaterAnim, stillWaterCell, seaCell, seaFog } from '../academy/water.js';
import { isLagoon, lagoonSeeThrough, lagoonStill, LAGOON_WATER } from '../lagoon3d.js';
import { lagoonFog, lagoonWaterAnim } from '../lagoon/water.js';
import { riverAnim, riverEdges } from '../life/river.js';
import { hasCanal, paintCanal, canalAnim } from '../terrains/canal.js';
import { eastWaterAnim, lakeFog, paintEastWater } from '../east/water.js';
import { paintEastUnder } from '../east/ground.js';
import { lagoonEdge, paintLagoonWater, waterSig } from '../lagoon/shore.js';
import { drawPetalPaths, flowerAt, flowerNo, flowerSig, paintFlower } from '../lagoon/flower.js';
import { drawDistrictFloor, drawDistrictWall, drawDistrictUnder, drawSlime, slimeAnim } from '../districtView.js';
import { drawStreetTile, drawFurnGround, fogMud } from '../street3d.js';
import { buildingAt, furnOf } from '../district3d.js';
import { roofValley } from '../rooftop/valley.js';
import { glSceneReady } from '../glScene.js';
import { drawMeadowGround, meadowGroundSig, paintMeadowGround, drawMeadowSky, treeAt } from '../meadow3d.js';
import { drawVoidTile, drawCastleFloorAnim } from '../castleView.js';
import { castlePropAt } from '../castle3d.js';
import { drawFloorAtmos, drawSky, drawHaze, drawGroundMist, solidOf, fogTown, hazeRgb } from '../atmosphere.js';
import { windowsOf, drawWindowPools } from '../windowLight.js';
import { drawCryptPools } from '../crypt3d.js';
import { shadeUnder, levelShade, flatPlace } from './groundKit.js';
import { gardenFogFill, drawCastleSilhouette } from './castleAir.js';
import { drawAuraZones, drawEventZones } from './zones.js';
import { drawSpills, drawSenseInvite } from './spills.js';
import { drawKisses, drawShots } from './shots.js';
import { CITY_ANIM } from './floorTiles.js';
import { FloorRing } from './floorRing.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { mirrorAt } from '../realism/places.js';
import { drawPuddleFloor } from '../realism/puddles.js';
import { drawShaftPools } from '../realism/shafts.js';
import { WALL_FOOT, drawWallFoot, drawStoneFloor, drawFloorOcclusion } from '../stone/floor.js';
import { drawTorchPools } from '../stone/light.js';
import { paintPoolTile, poolAnim } from '../stone/props.js';
import { isPool } from '../poolWater.js';
import { shoreOver, landEdge, isWet } from '../relief/shore.js';
import { voidThemeOf, voidDeep, voidCapAt } from '../voidScenery.js';

/** 床の段 */
/** 草原の、まだ見ていない地面の色：暗い草に、もやの色 h（[r, g, b]）を 16 % */
const grassMist = (h) => { const k = 0.55 + 0.7 * (h[0] * 0.3 + h[1] * 0.59 + h[2] * 0.11) / 255; return [26, 52, 34].map((c, i) => Math.round(c * k + h[i] * 0.16)); };

export const floorLayerMethods = {
  drawFloorLayer(F) {
    const { map, xa, xb, ya, yb } = F;
    if (F.isle) return;   // 拠点の浮島：床は 1 枚の絵（view/isleView.js）
    const gf = this.floorPaper(F);
    const moving = F.moving = { rose: [], pool: [], runes: [], lagoon: [], slime: [], river: [], acaPond: [], acaPool: [], east: [], canal: [] };   // 動く所を、あとでまとめて描くマス（屋敷の大浴場・ほかの湯船・魔法陣。[x, y, x, y, …]）
    const cell = F.mansion ? this.mansionFloorCell : F.city ? this.cityFloorCell : F.meadow ? null : F.brothel ? this.castleFloorCell : this.stoneFloorCell;
    const deep = F.deep = (!F.skyOn || F.roofSky) && !F.garden && !F.under && voidThemeOf(map);
    (this.floorRing ??= new FloorRing()).begin(gf, map, F.T, xa, xb, ya, yb);   // 前のコマと同じ床を、まとめて写す（2026-12-27）
    for (let y = ya; y <= yb; y++) {
      for (let x = xa; x <= xb; x++) {
        if (!cell) { this.meadowFloorCell(F, gf, x, y); continue; }
        if (F.city && (x < 0 || y < 0 || x >= map.w || y >= map.h)) continue;
        const i = y * map.w + x;
        if (map.explored[i]) cell.call(this, F, gf, x, y, i);
        else if (deep) this.deepCell(gf, map, x, y);   // 城門前のまだ見ていない所は、暗い芝（先に模様で一度に塗ってある。gardenFogFill）
      }
    }
    if (this.floorRing) this.floorRing.gf = null;
    if (moving.rose.length) bathPoolAnim(gf, map, moving.rose, F.T, F.time);
    if (moving.pool.length) poolAnim(gf, map, moving.pool, F.T, F.time);
    if (moving.lagoon.length) lagoonWaterAnim(gf, map, moving.lagoon, F.T, F.time, { hero: this.heroPos, moon: F.cityT === 'moonPalace' && this._orb ? this.moonSpot(F) : null });   // 水の都（2026-12-30）：さざ波は、水のマスぜんぶに 1 回で
    if (F.city && map.petalPaths?.length) drawPetalPaths(gf, map);   // 水の都の花びらの道：開くとちゅう・沈むとちゅう（2026-12-31。ui/lagoon/flower.js）
    if (F.city && isAcademy(F.cityT)) academyWaterAnim(gf, F);   // 学園の海・池・プール（2026-12-31。ui/academy/water.js）
    if (moving.river.length) riverAnim(gf, map, moving.river, F.T, F.time, F.A?.rain);   // 草原の川と堀（2026-12-31。ui/life/river.js）
    if (moving.canal.length) canalAnim(gf, map, moving.canal, F.T, F.time);   // 地下水路と、洞の泉（2026-12-31。ui/terrains/canal.js）
    if (moving.east.length) eastWaterAnim(gf, map, moving.east, F.T, F.time, F.cityT, F.A);   // 東洋の町の湖・池・湯（2026-12-31。ui/east/water.js）
    if (moving.runes.length) drawRunes(gf, map, moving.runes, F.T, F.time);
    if (moving.slime.length) slimeAnim(gf, map, moving.slime, F.T, F.time);   // 雨の裏通りの粘液の照りと泡（2026-12-31）
    this.floorLight(F, gf);
    this.domainFloor(F, gf);   // 女の子の蜜室（ui/domain/layer.js。2026-12-30）
    this.floorMarks(F, gf);
  },

  /** 月の水殿の池に、満月の映る所：主人公の 4.4 マス先の、空の月の真下（ui/lagoon/splash.js の moonOnWater。2026-12-31） */
  moonSpot(F) {
    const y = persp.ty - F.T * 4.4, s = (v) => Math.max(0.2, persp.scaleAtY(v)), s0 = s(y);
    return [y + F.camYt, (wy) => { const k = s(wy - F.camYt); return [persp.tx + F.camX + (this._orb.x - persp.SX) / k, s0 / k]; }];
  },

  /**
   * まだ見ていない所の地面（2026-12-28）：その景色（ui/voidScenery.js）の岩・屋根・植え込みを、暗く。
   *   前は真っ黒で、主人公の手前で壁が溶けた所と、まだ見ていない通路が、床に空いた四角い穴に見えた
   */
  deepCell(gf, map, x, y) {
    const T = this.B.tile.size, k = voidDeep(map, x, y);
    if (!k) return;
    const paint = (g) => { g.drawImage(voidCapAt(map, x, y, T), x * T, y * T, T, T); g.fillStyle = `rgba(4,1,8,${(1 - k / 100).toFixed(2)})`; g.fillRect(x * T, y * T, T, T); };
    if (!(this.floorRing.gf === gf && this.floorRing.draw(x, y, 1e6 + k, paint))) paint(gf);
  },

  /** 床を描く裏の絵（まだ見ていない地面の色で塗ってある） */
  floorPaper(F) {
    const { T, bd, camX, camYt, skyOn, meadow, garden, city, cityT } = F;
    this.floorCanvas ??= document.createElement('canvas');
    const fc = this.floorCanvas;
    const fw = Math.ceil(bd.x1 - bd.x0);
    const fh = Math.ceil(bd.y1 - bd.y0);
    // 2026-12-14：引いていくあいだ、毎コマ少しずつ大きくなって、そのたびに作り直していた（止まる）。128 px きざみで広げる
    if (fc.width < fw || fc.height < fh) { fc.width = Math.max(fc.width, Math.ceil(fw / 128) * 128); fc.height = Math.max(fc.height, Math.ceil(fh / 128) * 128); }
    const gf = fc.getContext('2d');
    gf.setTransform(1, 0, 0, 1, 0, 0);
    gf.imageSmoothingEnabled = false;
    F.fogRgb = skyOn ? (meadow ? [22, 40, 34] : garden ? [17, 34, 26] : isLagoon(cityT) ? [22, 24, 66] : F.roofSky ? (F.mansion ? [9, 5, 14] : [11, 3, 13]) : [22, 16, 40]) : [0, 0, 0];   // まだ見ていない地面（2026-12-24：外は、黒く抜かず、暗い地面に）
    gf.fillStyle = `rgb(${F.fogRgb.join(',')})`;
    gf.fillRect(0, 0, fc.width, fc.height);
    gf.setTransform(1, 0, 0, 1, -(bd.x0 + camX), -(bd.y0 + camYt));
    if (skyOn && isLagoon(cityT)) lagoonFog(gf, bd.x0 + camX, bd.y0 + camYt, bd.x1 - bd.x0, bd.y1 - bd.y0, F.map, T);   // 水の都：見えていない所も、ずっと水
    else if (skyOn && cityT === 'slum') fogMud(gf, bd.x0 + camX, bd.y0 + camYt, bd.x1 - bd.x0, bd.y1 - bd.y0);   // 貧民街は、土の地面（2026-12-31）
    else if (skyOn && city) fogTown(gf, isEast(cityT) ? 'old' : isAcademy(cityT) ? 'campus' : 'city', bd.x0 + camX, bd.y0 + camYt, bd.x1 - bd.x0, bd.y1 - bd.y0);   // まだ見ていない街並み（2026-12-24）：屋根の並びが、もやの中にうっすら
    if (skyOn && cityT === 'poolBeach') seaFog(gf, F.map, T, bd.x0 + camX, bd.y0 + camYt, bd.x1 - bd.x0, bd.y1 - bd.y0);   // 臨海の浜の海は、地図の外まで（2026-12-31）
    if (skyOn && cityT === 'lakeside') lakeFog(gf, F.map, T, bd.x0 + camX, bd.y0 + camYt, bd.x1 - bd.x0, bd.y1 - bd.y0, F.time);   // 湖のほとり：北は、向こうまで水（2026-12-31）
    if (garden) gardenFogFill(gf, bd, camX, camYt, T);   // 2026-12-08：城門前の暗い芝は、模様で 1 回に（前は 1 マスずつ 7 回。毎コマ 2500 回ほど塗っていた）
    return gf;
  },

  /** 覚えた床の絵 e を、マス (x, y) へ貼る（前のコマと同じなら、もう写っている。view/floorRing.js） */
  pasteTile(gf, e, x, y) {
    if (this.floorRing?.gf === gf && this.floorRing.put(e, x, y)) return;
    const T = this.B.tile.size;
    gf.drawImage(e.img, e.sx, e.sy, T, T, x * T, y * T, T, T);
  },

  /** 湯船 1 マス（一段低い水面）：動かない所は覚えた絵を貼り、動く所は、あとでまとめて描く（2026-12-27）。rose：屋敷の大浴場の、薔薇の湯 */
  poolCell(F, gf, x, y, i, rose = false) {
    const { map, T } = F;
    const paint = rose ? paintBathPool : paintPoolTile;
    const rims = (isPool(map, x, y - 1) ? 1 : 0) + (isPool(map, x, y + 1) ? 2 : 0) + (isPool(map, x - 1, y) ? 4 : 0) + (isPool(map, x + 1, y) ? 8 : 0);
    const e = this.tileSlot(map, 'p' + i, rims, x, y, (cg) => paint(cg, map, x, y, T));
    if (e) this.pasteTile(gf, e, x, y); else paint(gf, map, x, y, T);
    if (!F.A && !map.visible[i]) { this.dim(gf, x, y, false); return; }
    F.moving[rose ? 'rose' : 'pool'].push(x, y);
  },

  /** 地下の石の床（屋敷・城。2026-12-18：部屋の床の絵ではなく） */
  underStoneCell(F, gf, x, y, i) {
    drawStoneFloor(gf, x, y, F.T);
    if (!F.map.visible[i]) this.dim(gf, x, y, false);
  },

  /** 草原の床 1 マス（地図の外の森も） */
  meadowFloorCell(F, gf, x, y) {
    const { map, T, time } = F;
    const soft = this._softDim, i = y * map.w + x;
    if (x >= 0 && y >= 0 && x < map.w && y < map.h && map.deco[i] === DECO.WATER && map.explored[i] && !(map.height?.[i] < 0)) F.moving.river.push(x, y);
    const sig = this.floorRing.gf === gf ? meadowGroundSig(map, x, y, soft) : -1;
    if (sig < 0) { drawMeadowGround(gf, map, x, y, T, time, soft); return; }
    if (!this.floorRing.draw(x, y, sig, (g) => paintMeadowGround(g, map, x, y, T, soft))) paintMeadowGround(gf, map, x, y, T, soft);
  },

  /** 屋敷の床 1 マス */
  mansionFloorCell(F, gf, x, y, i) {
    const { exp, map, T, time } = F;
    const t = map.tiles[i];
    const dk = map.deco[i];
    if (map.height?.[i] < 0 && inUnder(map, x, y) && (t !== TILE.WALL || dk === DECO.WATER)) { this.underStoneCell(F, gf, x, y, i); return; }   // 水は、水面の絵が上に
    if (t === TILE.WALL && dk === DECO.WATER) { this.poolCell(F, gf, x, y, i, bathRoomAt(exp, x, y)); return; }   // 大浴場は薔薇の湯（2026-12-03）
    if (dk === DECO.RUNE && this.mansionRidAt(exp, i) === 'lab') F.moving.runes.push(x, y);
    this.mansionFloorTile(gf, map, exp, x, y, t, dk, time);   // 2026-12-04：動かない床は、覚えた絵を貼る（軽くする）
    if (!map.visible[i]) this.dim(gf, x, y, false);
  },

  /** 町（繁華街・東洋の町・学園）の床 1 マス */
  cityFloorCell(F, gf, x, y, i) {
    const { exp, map, T, cityT, time } = F;
    const dk = map.deco[i];
    const lag = isLagoon(cityT);
    if (lag && map.tiles[i] === TILE.WALL && LAGOON_WATER.has(dk)) {   // 水の都の水：止まった水と岸を覚えて、さざ波は、あとでまとめて
      const paint = (cg) => { paintLagoonWater(cg, map, T, x, y); paintFlower(cg, map, x, y); };
      if (!(this.floorRing.gf === gf && this.floorRing.draw(x, y, waterSig(map, x, y) + flowerNo(map, x, y), paint))) paint(gf);
      if (!flowerAt(map, x, y)) F.moving.lagoon.push(x, y);   // 花びらのかぶさる水には、波を流さない
      return;
    }
    const aq = map.tiles[i] === TILE.WALL && isAcademy(cityT) ? academyWaterOf(cityT, dk) : null;
    if (aq) {   // 学園の水（2026-12-31）：止まった水と岸を覚えて、さざ波・空の色・寄せる波は、あとでまとめて
      const paint = (cg) => { if (aq === 'sea') seaCell(cg, map, T, x, y); else if (aq === 'pond') { stillWaterCell(cg, T, x, y, aq); shoreOver(cg, map, T, x, y, dk, cityT); } else drawDistrictWall(cg, T, x, y, dk, false, cityT, 0); };
      const e = this.tileSlot(map, 'w' + i, dk, x, y, paint);
      if (e) this.pasteTile(gf, e, x, y); else paint(gf);
      if (aq !== 'sea') F.moving[aq === 'pond' ? 'acaPond' : 'acaPool'].push(x, y);
      return;
    }
    if (isEast(cityT) && map.tiles[i] === TILE.WALL && (dk === DECO.LAKE || dk === DECO.ONSEN)) {   // 東洋の町の水（2026-12-31）：止まった水と岸を覚えて、さざ波は、あとでまとめて
      const paint = (cg) => paintEastWater(cg, map, T, x, y, cityT, dk, F.A);
      const e = this.tileSlot(map, 'ew' + i, dk, x, y, paint);
      if (e) this.pasteTile(gf, e, x, y); else paint(gf);
      F.moving.east.push(x, y);
      return;
    }
    if (isEast(cityT) && map.tiles[i] === TILE.WALL && dk !== DECO.NONE && furnOf(dk)) {   // 東洋の町の置き物の下（2026-12-31）：まわりと同じ床と、足もとの影（前は、砂利の庭の灯籠の下に、畳が 1 枚あった）
      const paint = (cg) => paintEastUnder(cg, map, T, x, y, cityT, (d) => drawStreetTile(cg, map, T, x, y, d, cityT, null));
      const e = this.tileSlot(map, 'ef' + i, dk, x, y, paint);
      if (e) this.pasteTile(gf, e, x, y); else paint(gf);
      if (!map.visible[i]) this.dim(gf, x, y, 'city');
      return;
    }
    if (map.tiles[i] === TILE.WALL && dk !== DECO.FOUNTAIN) {   // 家具の下（真上からの絵）
      if (eastStill(cityT, dk) || academyStill(cityT, dk) || lagoonStill(cityT, dk)) {   // 東洋の町（2026-12-15）・サキュバス学園（2026-12-19）：瓦の屋根・置き物の下は動かない。覚えた絵を貼る（前は毎フレーム、屋根ごとに色の帯を 4 つ作って描いていた）
        const e = this.tileSlot(map, 'w' + i, dk, x, y, (cg) => drawDistrictWall(cg, T, x, y, dk, false, cityT, 0));
        if (e) { this.pasteTile(gf, e, x, y); return; }
      }
      if (dk !== DECO.NONE && !isEast(cityT) && !isAcademy(cityT) && !lag && furnOf(dk) && glSceneReady() && persp.useGL && !persp.glWallsOff) {   // 繁華街の立体の置き物の下（2026-12-31）：まわりと同じ床と、足もとの影（glSceneActive は、床を描くときは、いつも false だった）
        const info = exp.district?.info ?? null;
        const paint = (cg) => drawFurnGround(cg, map, T, x, y, cityT, info, (d) => drawDistrictFloor(cg, T, x, y, d, cityT, false, 0, map));
        const e = this.tileSlot(map, 'f' + i, dk, x, y, paint);
        if (e) this.pasteTile(gf, e, x, y); else paint(gf);
        if (!map.visible[i]) this.dim(gf, x, y, 'city');
        return;
      }
      drawDistrictWall(gf, T, x, y, dk, false, cityT, time);
      if (isWet(dk)) shoreOver(gf, map, T, x, y, dk, cityT);   // 岸（ui/relief/shore.js。2026-12-27）
      return;
    }
    // 2026-12-08：動かない床（道・歩道・広場・土）は、覚えた絵を貼る（ui/street3d.js の作りこんだ道。前は毎フレーム描いていた）
    //   出口（TILE.STAIRS）の口と段は、遠近で立体に（stairwellRow。2026-12-15）。床はふつうの道の絵
    if (CITY_ANIM.has(dk)) drawDistrictFloor(gf, T, x, y, dk, cityT, false, time, map);
    else {
      const info = exp.district?.info ?? null, slime = dk === DECO.SLIME;
      if (slime) F.moving.slime.push(x, y);
      const paint = (cg) => { if (!drawStreetTile(cg, map, T, x, y, slime ? DECO.ROAD : dk, cityT, info)) drawDistrictFloor(cg, T, x, y, dk, cityT, false, 0, map); if (slime) drawSlime(cg, map, T, x, y); if (lag) { lagoonEdge(cg, map, T, x, y, dk); paintFlower(cg, map, x, y); } else landEdge(cg, map, T, x, y, dk, cityT); };
      const e = this.tileSlot(map, 's' + i, lag ? `${dk}${flowerSig(map, x, y)}` : dk, x, y, paint);
      if (e) this.pasteTile(gf, e, x, y); else paint(gf);
      if (dk === DECO.LILYPAD && lag && !flowerAt(map, x, y)) F.moving.lagoon.push(x, y);   // 丸い葉の、マスの角の水にも、さざ波（葉は、あとでもう 1 度上に：ui/atmosphere.js。2026-12-31）
    }
    if (!map.visible[i]) this.dim(gf, x, y, 'city');
  },

  /** 淫魔城の床 1 マス */
  castleFloorCell(F, gf, x, y, i) {
    const { map, T, time, A } = F;
    if (map.height?.[i] < 0 && inUnder(map, x, y) && (map.tiles[i] !== TILE.WALL || map.deco[i] === DECO.WATER)) { this.underStoneCell(F, gf, x, y, i); return; }
    if (map.tiles[i] === TILE.WALL) {
      if (map.deco[i] === DECO.VOID) { drawVoidTile(gf, map, x, y, T, time, { dim: !A && !map.visible[i] }); return; }   // 上の階の吹き抜け（2026-12-05）。下の階は、あとで遠近で（castleVoidPersp）
      if (map.deco[i] === DECO.WATER) { this.poolCell(F, gf, x, y, i); return; }   // 淫魔の浴場の湯船（2026-12-05）
      if (!castlePropAt(map, x, y)) { drawWallFoot(gf, map, x, y, T, WALL_FOOT.brothel); return; }   // 置き物の下の床は描く
    }
    // 2026-12-04：動かない床は、覚えた絵を貼る（屋敷と同じ tileSlot。前は毎フレーム描き直していた）。出口の上り階段は、遠近で立体に（2026-12-15）
    const paint = (cg) => { this.drawBrothelFloor(cg, x, y, false); drawFloorOcclusion(cg, map, x, y, T); };
    const e = this.tileSlot(map, 'b' + i, this.floorSig(map, x, y), x, y, paint);
    if (e) this.pasteTile(gf, e, x, y); else paint(gf);
    if (this._castle) drawCastleFloorAnim(gf, T, this._castle, map, x, y, time);   // 胎内の脈・搾りの台・金貨
    if (!map.visible[i]) this.dim(gf, x, y, false);
  },

  /** 石のダンジョン（ステージ 1）の床 1 マス */
  stoneFloorCell(F, gf, x, y, i) {
    const { map, T, time } = F;
    const t = map.tiles[i], dk = map.deco[i];
    if (t === TILE.WALL && dk === DECO.WATER) {
      if (map.height && map.height[i] < 0) return;   // 地下の水路・水槽（2026-12-18）：地下の高さで、段といっしょに（levelCell2D）
      if (hasCanal(map)) {   // 地下水路と、洞の泉（2026-12-31）：止まった水と岸を覚えて、流れは、あとでまとめて
        const paint = (cg) => paintCanal(cg, map, x, y, T), e = this.tileSlot(map, 'c' + i, riverEdges(map, x, y), x, y, paint);
        if (e) this.pasteTile(gf, e, x, y); else paint(gf);
        F.moving.canal.push(x, y);
        return;
      }
      this.poolCell(F, gf, x, y, i);
      return;
    }
    // 2026-12-04：動かない床（敷石・回廊・段の影）は、覚えた絵を貼る。下り階段（光がゆれる）・湯気・壁の下は、これまでどおり毎フレーム
    const shades = (cg) => { if (hasLevels(map)) { shadeUnder(cg, map, x, y, T); levelShade(cg, map, x, y, T); } };   // 高い所・段の下（上は立体で）・となりの高い所の影（2026-12-03）
    const still = t !== TILE.STAIRS && t !== TILE.WALL && dk !== DECO.STEAM;
    const e = still ? this.tileSlot(map, 'd' + i, this.floorSig(map, x, y), x, y, (cg) => { this.floor3d(cg, map, x, y, time, true, false); shades(cg); }) : null;
    if (e) {
      this.pasteTile(gf, e, x, y);
      if (!map.visible[i]) this.dim(gf, x, y, false);
      return;
    }
    this.floor3d(gf, map, x, y, time, true);
    shades(gf);
  },

  /** 床に落ちる影と光：太陽・月の影・窓の光・燭台・水たまりのぬれ */
  floorLight(F, gf) {
    const { exp, map, A, T, PC, time, xa, xb, ya, yb, camX, camYt, meadow, city, mansion, brothel, under, RL } = F;
    // 影（太陽・月の向き）・雲の影・木漏れ・見えていない所の暗さ（2026-12-24）。灯りの光だまりは、この上に
    //   草原：まだ見ていない所は、暗い草の色に、その時刻のもやの色を少しだけ（2026-12-31。もやの色を強くすると、夕焼けの階で、土の地面に見えた）
    const mist = meadow && A && !under ? grassMist(hazeRgb(A)) : F.fogRgb;
    this._mist = meadow && A && !under ? mist : null;   // まだ見ていない台にも、同じ色（view/reliefCells.js の veilBox）
    if (A) drawFloorAtmos(gf, A, { unseen: F.deep ? 0.62 : isLagoon(F.cityT) || F.cityT === 'poolBeach' ? 0.6 : meadow && !under ? 0.92 : 1, map, xa, xb, ya, yb, T, time, fog: mist, outdoor: F.openAir && !under, solid: solidOf(map, { treeAt: meadow ? treeAt : null, furnOf: city ? furnOf : null }), orb: this._orb, scaleAt: (wy) => persp.scaleAtY(wy - camYt), cx: persp.tx + camX, sx: persp.SX, shade: meadow ? (i) => (map.tiles[i] === TILE.WALL && treeAt(map, i % map.w, Math.floor(i / map.w)) ? 0.5 : 0) : null });
    // 窓の光（2026-12-24。ui/windowLight.js）：北の壁の窓から、窓の形の光が床に落ちる
    this._wins = F.winL = A && !A.outdoor && !meadow && !under ? windowsOf(map, exp, { T, WH: city ? PC.cityWallH ?? 236 : mansion ? PC.mansionWallH ?? 184 : PC.brothelWallH ?? 184, mirrored: RL ? (x, y) => mirrorAt(map, RL, T, x, y) : null }) : null;
    if (F.winL) drawWindowPools(gf, map, A, F.winL, { T, xa, xb, ya, yb, time });
    if (!meadow && !city && !mansion) drawTorchPools(gf, map, xa, xb, ya, yb, T, time);
    if (this._crypt) drawCryptPools(gf, map, xa, xb, ya, yb, T, time);   // 窪みのろうそく・水晶・扉の下の光（2026-12-08）
    if (RL && !under) { drawPuddleFloor(gf, map, RL, T, xa, xb, ya, yb); drawShaftPools(gf, map, RL, T, xa, xb, ya, yb, time); }   // 水たまりのぬれ・光だまり（2026-12-17）
    if ((meadow || city || brothel) && hasLevels(map)) {   // 高台・段の下（上は立体で。2026-12-02）
      for (let y = Math.max(0, ya); y <= Math.min(map.h - 1, yb); y++) for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
        const seen = map.explored[y * map.w + x];
        if (seen || this.unseenTop(map, x, y) || this.stairSeen(map, x, y)) shadeUnder(gf, map, x, y, T);   // まだ見ていない所は、上に台や段を描くときだけ（2026-12-31：低い所は真っ黒な穴に、描いていない段の下は、黒い帯に見えた）
        if (seen) levelShade(gf, map, x, y, T);
      }
    }
  },

  /** 床の印：区域・こぼれた物の水たまり・弾の落ちる先 */
  floorMarks(F, gf) {
    const { exp, map, T, PC, time, xa, xb, ya, yb } = F;
    if (F.city) drawDistrictUnder(gf, exp, T, time);   // スポットライト・賭けのイベントの印
    drawAuraZones(gf, exp, T, time);
    drawEventZones(gf, exp, T, time);
    const liftG = hasLevels(map) ? (x, y) => liftAt(map, x, y, PC) : null;
    // こぼれ：床の水たまりだけ（本体は、立つものとして行ごとに）。画面の外は描かない（2026-12-08）。
    //   高さのある床（地下室・窪地・高台）の水たまりは、その床の高さで行ごとに（2026-12-17：前は、高さ 0 の床に描いて、地下室では上に浮いて見えた）
    drawSpills(gf, exp, T, time, 'ground', { xa, xb, ya, yb, skip: liftG ? (sp) => liftG(sp.x, sp.y) !== 0 : null });
    drawSenseInvite(gf, exp, T, time);
    // 投げキッス・弾：床には落ちる先の印だけ（飛んでいるものは、あとで宙に）。高い床の上の印は、宙の層で（2026-12-03）
    drawKisses(gf, exp, T, time, 'ground', flatPlace, liftG);
    drawShots(gf, exp, T, time, 'ground', flatPlace, liftG);
  },

  /**
   * 外の街区の、建物の中の地面を暗く（2026-12-28）：主人公のまわりで手前の建物が溶けた所から、遠くのもやと夕焼けが見えて、建物に穴が空いて見えた
   */
  insideBuildings(F) {
    const { g, map, T, camX, camYt, xa, xb, ya, yb, cityT } = F;
    g.beginPath();
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      if (!buildingAt(map, x, y, cityT)) continue;
      const x0 = x;
      while (x < xb && buildingAt(map, x + 1, y, cityT)) x++;
      [[x0, y], [x + 1, y], [x + 1, y + 1], [x0, y + 1]].forEach(([a, b], k) => { const p = persp.ground(a * T - camX, b * T - camYt); if (k) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); });
      g.closePath();
    }
    g.fillStyle = isLagoon(cityT) ? 'rgba(58,54,92,0.94)' : 'rgba(13,8,24,0.84)';   // 水の都：白い石の家の中の、影の色（2026-12-31：黒い穴に見えた）
    g.fill();
  },

  /** 空と、遠近で貼った床。そのあとに、低い霧・城の吹き抜け */
  drawGround(F) {
    const { g, exp, map, A, T, lw, lh, camX, camY, camYt, time, bd, skyOn, meadow, garden, cellarK, under, xa, xb, ya, yb } = F;
    if (F.isle) { this.isleGround(F); return; }
    const paste = (fade) => persp.projectGround(g, this.floorCanvas, bd.x0, bd.y0, 1, lw, lh, { fade });
    g.imageSmoothingEnabled = true;
    const top = persp.ground(persp.tx, persp.ty - persp.far * T).y;
    const hzY = F.hzY = Math.max(0, top);   // 地平（床の奥の端）の画面の高さ
    this._orb = F.orb = null;
    const hc = F.farRgb;
    this._skyline = skyOn && !under ? { y: viewZoom.zoomOnly({ x: 0, y: hzY, s: 1 }).y, lum: (hc[0] * 0.3 + hc[1] * 0.59 + hc[2] * 0.11) / 255 } : null;   // 空の明るさ（遠くの灯りの弱まり。view/lights.js）
    if (skyOn) {
      // 外のマップ（2026-12-24）：時刻と天候の空・遠くの景色・地平のもや（前は、草原と城門前のほかは、黒だった）
      this._orb = F.orb = drawSky(g, A, lw, hzY, camX, time, { silhouette: !garden });   // _orb：次のコマの水面の光の道（ui/atmosphere.js の waterLight）
      if (garden) drawCastleSilhouette(g, lw, hzY, camX, time);
      paste(F.roofSky ? `rgba(${F.farRgb.join(',')},1)` : null);
      drawHaze(g, A, lw, lh, hzY, F.roofSky ? 0.55 : 1);
      if (F.outdoorCity && cellarK < 0.5 && !lagoonSeeThrough(F.cityT)) this.insideBuildings(F);
    } else if (meadow || garden) {
      // 草原（2026-12-02）・城門前（2026-12-06）：奥を黒で埋めない。夜空・遠い森・地平のもや（城門前は、見上げる城の影も）
      drawMeadowSky(g, lw, top, camX, time);
      if (garden) drawCastleSilhouette(g, lw, top, camX, time);
      paste(null);
      const mist = g.createLinearGradient(0, hzY, 0, hzY + (lh - hzY) * 0.4);
      mist.addColorStop(0, 'rgba(106,60,110,0.75)');
      mist.addColorStop(1, 'rgba(106,60,110,0)');
      g.fillStyle = mist;
      g.fillRect(0, hzY, lw, (lh - hzY) * 0.4);
    } else paste(`rgba(${F.farRgb.join(',')},1)`);
    g.imageSmoothingEnabled = false;
    if (cellarK > 0.02) {   // 地下室にいる：上の階の床を、暗く沈める（地下室の床は、あとで上に描く）
      g.fillStyle = `rgba(4,0,8,${(0.85 * cellarK).toFixed(3)})`;
      g.fillRect(-lw, -lh, lw * 3, lh * 3);
    }
    if (A && !under) drawGroundMist(g, A, { P: persp, hero: F.hr, camX, camY: camYt, T, time });   // 低い霧・湯気（キャラの下）
    if (F.cityT === 'rooftop') roofValley(g, F);   // 屋上のネオン（2026-12-31）：ビルの谷間から、下の夜の通り
    if (F.brothel) {
      this.castleVoidPersp(g, exp, map, xa, xb, ya, yb, camX, camY, camYt, F.p, time, lh);   // 淫魔城の上の階：吹き抜けから、下の階（2026-12-05 作り直し 2）
      this.castleSkylightPersp(g, exp, map, xa, xb, ya, yb, camX, camYt, time);   // 淫魔城の下の階：吹き抜けから落ちる光（2026-12-08）
    }
  }
};
