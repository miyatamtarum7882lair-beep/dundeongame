// File: src/ui/dungeonView.js
// ダンジョンの描画（ドット層）。床 → 壁とキャラ（奥の行から手前の行へ）の順に描く。
import { B } from '../data/balance.js';
import { WARP_OUT, WARP_IN } from '../dungeon/unit.js';
import { drawBaseProp, drawStatuePedestal } from './basePropsView.js';
import { drawCampRow } from './camp3d.js';
import { zoneTiles } from '../battle/girls/girlEvent.js';
import { SpriteActor } from './spriteActor.js';
import { drawHeroOutline } from './heroOutline.js';
import { lensSpecOf, lensRows } from '../data/lens.js';
import { blurFar, lampBloom } from './lens.js';   // 遠くのピントぼけ・灯りのにじみ（2026-12-24）
import { loadSpriteSheet } from './spriteSheet.js';
import { TILE, DECO } from '../dungeon/generate.js';
import { tileFeet, depthRow, visibleRange } from '../dungeon/gridMath.js';
import { treeComplete } from '../battle/skillTree.js';
import { drawFloorTexture, drawWallShadow, drawLighting, drawLightMap, tileHash } from './mapRealism.js';
import { shotDef } from '../data/girlShots.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { heightK } from '../data/spriteBody.js';
import { LINEAGES, lineageOf } from '../data/lineages.js';
import { viewZoom } from './viewZoom.js';
import { drawRiteMarks } from './npcRiteMarks.js';
import { persp } from './perspective.js';
import { glSceneBegin, glSceneFlush, glSceneEnd, glLazy2D, glRaw2D, glInBox, glInvalidate, glSceneActive, glSnap, glQuad, glFx, glUnder, glClipBelow, glSceneDebug } from './glScene.js';
import { drawCellarBarrels, drawCellarBarrelsGL, drawBarsGL, hangLampGL } from './cellarProps.js';   // 地下の樽・鉄格子（2026-12-25 に分けた）
import { drawPitGL, tint01 } from './pitGL.js';   // 地下の床・壁・水面を GPU で（2026-12-25）
import { MELT_PROPS } from './meltLayer.js';
import { MELT, THIN, meltBegin, meltHole, meltAt, meltNear } from './wallMelt.js';   // 手前の壁を、キャラのまわりだけ溶かす（2026-12-24）
import { cellBox, levelCellBox } from './cellBox.js';   // マスの絵が収まる四角（2026-12-23 に切り出し）
import { drawCryptPropPersp, drawCryptPools, drawCryptFloorDecor } from './crypt3d.js';
import { MANSION_SPAN, reflectMirrorUnits, realismOf, waterLights, underLampLights, underLampSpots, reliefFaceArt, drawPuddleFloor, drawPuddleCap, drawPuddleReflections, drawShaftPools, drawShaftRow, shaftRowHas, shaftLights, mirrorAt, drawMirrorPersp, waterCapArt, WATER_DROP } from './dungeonRealism.js';
import { drawMeadowGround, drawMeadowSky, drawTreePersp, drawHedgePersp, drawGrassPersp, treeAt , drawFirefliesPersp } from './meadow3d.js';
import { drawDistrictPersp, buildingAt, furnOf, isLowFurn, paintTile, drawBox, drawBoxGL, hexRgb as hexRgb01 } from './district3d.js';
import { drawMansionPersp, mansionSpriteAt, mansionWallGLAt, mansionTallAt } from './mansion3d.js';
import { shrineRooms, shrineRoomAt, shrineWallAt } from './shrine3d.js';
import { deskLampSpot } from './library3d.js';
import { bathRoomAt, drawBathPool } from './bath3d.js';
import { roomsOfKind, hash } from './room3dKit.js';
import { GLASS_COLS } from './chapel3d.js';
import { gardenLampSpot } from './garden3d.js';
import { ballroomSpots, ballroomFloorAnim } from './ballroom3d.js';
import { diningRoomAt, diningCandleAt, drawDiningTablePersp, DINING_TABLE_H } from './dining3d.js';
import { PIANO_GLOW_H, musicFloorAnim } from './music3d.js';
import { greenhouseFloorAnim } from './greenhouse3d.js';
import { runeCenterAt, CAULDRON_H } from './lab3d.js';
import { GCLOCK_FACE_H } from './clock3d.js';
import { kitchenRoomAt, kitchenStoveAt, drawCounterPersp, COUNTER_H } from './kitchen3d.js';
import { drawBrothelWallPersp, drawRoomDoorPersp, drawIvyScreenPersp, castleFaceImg } from './brothel3d.js';
import { drawCastleFloor, drawCastleFloorAnim, castleWallStyle, drawStairsUp, drawVoidTile } from './castleView.js';
import { castleBelowUnits } from '../dungeon/castleLevels.js';
import { castlePropAt, drawCastlePropPersp } from './castle3d.js';
import { CASTLE_MAPS } from '../data/castleMaps.js';
import { drawStairPersp, drawPitPersp, shadeBoxPersp, drawLadderPersp, paintLevelShade } from './levels3d.js';
import { caveWallArt, earthFaceArt } from './meadowCave.js';
import { drawLandmarksRow } from './landmarks3d.js';
import { spanAt, spanAbove, drawSpanPersp, drawSpanFrontRow, drawSpanDeck, drawRiverBridgePersp } from './span3d.js';
import { drawVoidRow, voidLights, voidThemeOf } from './voidScenery.js';
import './voidStage1.js';
import { drawRootCurtainPersp, chasmAt, drawChasmFloor, chasmGlowGL, stage1SpanStyle } from './stage1Craft.js';
import { meadowSceneryAt, drawMeadowSceneryPersp, drawVineCurtainPersp } from './voidStage2.js';
import { roofThemeOf, drawFencePersp } from './voidStage3.js';
import { setManorRooms } from './voidStage4.js';
import { setCastleRooms } from './voidStage5.js';
import { drawKissStatuePersp } from './statue3d.js';
import { drawHeroDollPersp, drawRitualCircle } from './magic3d.js';
import { hasLevels, levelAt, levelH, stairAt, liftAt, standTop } from '../dungeon/levels.js';
import { drawMansionFloor, drawMansionWall } from './mansionView.js';
import { manorNoTorch } from './manor3d.js';
import { drawStreetTile, drawRoofTile, drawSpansRow } from './street3d.js';
import { eastStill, isEast } from './east3d.js';
import { academyStill, academyFrame, isAcademy } from './academy3d.js';
import { drawDistrictFloor, drawDistrictWall, drawDistrictCeiling, drawDistrictUnder, drawDistrictOver, districtIndoor } from './districtView.js';
import { drawStoneFloor, drawWallFoot, WALL_FOOT, drawFloorOcclusion, drawStairsDown, drawWallBlock, drawTorchPools, drawBarsBlock, drawRailBlock, drawPoolTile, drawBalconyTile, drawStepsTile, drawTorchGlow, drawBalconyDrop, drawWallPersp, drawWallGL, drawBarsPersp, drawStairwellPersp, drawStairsUpPersp, STAIRWELL_PAL, drawRailPersp, drawTorchGlowPersp, solidAt, torchAt } from './dungeon3d.js';
import { MANSION_ROOMS } from '../data/mansionRooms.js';
import { setBreeze } from './spriteLife.js';   // まばたきと髪の揺れ（2026-12-25）
import { atmosFrame, drawFloorAtmos, drawSky, drawHaze, hazeRgb, drawGroundMist, drawUnitShadows, drawAir, drawRain, drawLightField, solidOf, fogTown } from './atmosphere.js';   // 天候・時刻・光（2026-12-24）
import { windowsOf, drawWindowPools, drawWindowRow, windowLights } from './windowLight.js';   // 窓から差す光（2026-12-24）
import { lampLights, lampRow, campLights } from './lampSources.js';   // 街灯・窓の灯り・提灯（2026-12-24）
import { gpuCache, gpuWeakCache, onGpuReset } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
// 屋敷の床の絵を覚えておく（2026-12-04。mansionFloorTile）：1 ページのマスの数（一辺）・ページの数まで・動く床（毎フレーム描く）の部屋と置き物
const FLOOR_PAGE = 8;
// 繁華街の、動く床（毎フレーム描く。ほかは覚えておく）
const CITY_ANIM = new Set([DECO.DANCE, DECO.CSTAGE, DECO.SLIME, DECO.PUDDLE]);
const FLOOR_PAGES = 64;
// 2026-12-04：動くのは置き物のマス（ANIM_DECOS）と、大浴場の湯の中だけ。ほかの床は、部屋ごと覚えておける
const ANIM_TILE = { bath: (map, i) => map.height?.[i] < 0 };
// 床の絵は覚えておいて、動くところだけ毎フレーム描く部屋（2026-12-04。時計塔は、振り子のマスだけ動く＝ANIM_DECOS）
const FLOOR_ANIM = { music: musicFloorAnim, greenhouse: greenhouseFloorAnim, ballroom: ballroomFloorAnim };
const ANIM_DECOS = new Set([DECO.STEAM, DECO.RUNE, DECO.PENDULUM, DECO.GLASS, DECO.TORII, DECO.DRESS, DECO.FLOWER]);

// 草原（ステージ2）の色
const MEADOW = {
  grassA: '#4f8f3e',
  grassB: '#4a883a',
  tuft: '#6fb04f',
  tuftDark: '#3c7230',
  path: '#9a7a4e',
  pathDark: '#86683f',
  pebble: '#b89a6c',
  tall: '#3f7d34',
  tallBlade: '#5fa646',
  tallTip: '#8fd06a',
  forest: '#1d3d1e',
  forestDark: '#163018',
  canopy: ['#2e6b2c', '#3a8036', '#4d9a43'],
  trunk: '#5a3b24',
  trunkDark: '#43291a',
  flowers: ['#ff9dcc', '#ffffff', '#fff07a', '#ffb0e0', '#ff6fa8'],
  water: '#3d7fb8', waterDeep: '#2f6aa0', waterShine: '#9fd6ff', bank: '#3a6b2e',
  bridge: '#a87a4a', bridgeDark: '#7a5432', bridgeRail: '#5a3b24',
  dim: 'rgba(0, 8, 0, 0.5)'
};
// 繁華街（ステージ3）の色：夜の路面と、桃色・紫のネオン
const CITY = {
  roadA: '#2b2238',
  roadB: '#271f33',
  roadLine: '#4a3a5e',
  roofA: '#17111f',
  roofB: '#1b1424',
  roofEdge: '#2a2036',
  face: '#251a32',
  faceLine: '#1a1224',
  neon: ['#ff5fd2', '#b46bff', '#ff8fe0', '#7f9cff', '#ffd36b'],
  dim: 'rgba(6, 0, 14, 0.55)'
};
// タイルごとに決まった乱数（毎フレーム同じ見た目にする）

const COLORS = {
  floorA: '#2a2540',
  floorB: '#241f38',
  wallTop: '#6a5a98',
  wallFace: '#3b3158',
  wallLine: '#2c2442',
  wallFlat: '#4a3f6e',
  wallFlatInner: '#54487a',
  dim: 'rgba(0, 0, 0, 0.55)'
};
const STAIR_SHADES = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];

/**
 * 地面の切り口を描くマス（2026-12-18。cellarCapRow）：地上（高さ 0 以上）のマスのうち、北の 8 行・左右 2 列のどこかに地下があるもの。地図ごとに 1 度だけ作る
 */
function cellarCapMask(map) {
  if (map._capMask && map._capMaskH === map.height) return map._capMask;
  const { w, h } = map;
  const under = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = Math.floor(i / w);
    if (map.height[i] < 0 || (stairAt(map, x, y)?.bot ?? 0) < 0) under[i] = 1;
  }
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (under[i]) continue;
    let near = false;
    for (let dy = 1; dy <= 8 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y - dy;
      if (nx >= 0 && ny >= 0 && nx < w && under[ny * w + nx]) { near = true; break; }
    }
    if (near) mask[i] = 1;
  }
  map._capMask = mask;
  map._capMaskH = map.height;
  return mask;
}

/** キャラの手もとの明かりの要る度合い（0〜1）：まわりが暗いほど要る（2026-12-24） */
const lightNeed = (A, cellarK) => { const m = (A.amb[0] + A.amb[1] + A.amb[2]) / 3; return Math.max(cellarK, A.indoor ? 0.75 : 0.08, Math.min(1, (214 - m) / 52)); };

/** 自分の足で歩いていない動き（足を出さない）：ワープ・床を滑る・主人公が、運ばれる・引き寄せられる・押しやられる（道すじに沿って歩くときは、足を出す） */
const carried = (u) => Boolean(u.warpFx || u.glide?.ease === 'out' || (u.kind === 'hero' && u.glide && !u.glide.path));

export class DungeonView {
  constructor(B) {
    this.B = B;
    this.views = new Map();   // ユニットID → SpriteActor
    this.fallen = [];         // 倒したが、まだ当たっていない・弾けている子（2026-12-22。addFallen）
    this.overlays = [];
    this.heroSpot = null;
    this.keepCaps = true;   // 確かめ用：false で、高い所・低い所の床の絵を、毎コマ描き直す（2026-12-25 より前。館のほか）
    // 2026-12-18：GPU が落ちて戻ったら、覚えた床のページ・吹き抜けの壁・地下の床の絵を作り直す（ui/gpuReset.js）
    onGpuReset(() => { this.mfCache = null; this._atriumWallImgs = null; this._belowFloorImgs = null; gardenFogCache.ctx = null; });
  }

  preload(ids) {
    return Promise.all(ids.map((id) => loadSpriteSheet(id)));
  }

  /** 横から拘束している子は、同じ行の相手より手前に描く（2026-12-07。絵を相手に重ねる） */
  bindFront(unit) {
    const tag = this.views.get(unit?.id)?.action?.tag;
    return tag === 'bind_side' || tag === 'bind_up' ? 0.5 : 0;
  }

  viewFor(unit) {
    let v = this.views.get(unit.id);
    if (!v) {
      // 先読みしていないキャラでも、初めて出たときに読み込む（読み終わるまでは色の四角）
      void loadSpriteSheet(unit.spriteId);
      v = new SpriteActor({ id: unit.spriteId, name: unit.name, x: 0, y: 0, speed: 0, color: unit.color });
      // 揺れ（2026-11-30）：女の子だけ。胸の子は胸を大きく、お尻の子はお尻を、ほかの子は胸を少し
      if (unit.kind === 'enemy') {
        const attr = ENEMIES_BY_ID[unit.speciesId]?.attr;
        v.jiggleK = attr === 'bust' ? 1 : attr === 'hip' ? 0.9 : 0.5;
        v.jiggleBand = attr === 'hip' ? [0.5, 0.57, 0.65] : [0.33, 0.42, 0.5];
        // 待機の揺れ（2026-12-22）：胸の子は大きめ。お尻の子は帯がお尻なので控えめ。ほかの子は胸の帯で控えめ
        v.idleSway = attr === 'bust' ? 1.1 : attr === 'hip' ? 0.3 : 0.5;
        v.heightK = heightK(unit.speciesId);   // 子ごとの身長の差（2026-12-08）
      } else {
        // 仲間 3 人（2026-12-22）：歩行・はずみの揺れ（jiggleK）は付けず、待機の揺れだけ。胸がチャームの僧侶・武闘家は大きめ、魔法使いは控えめ
        const cid = unit.adv?.companion ?? (unit.kind === 'buddy' ? unit.speciesId : null);
        const sway = { priest: 1.0, mage: 0.5, monk: 1.0 }[cid];
        if (sway) v.idleSway = sway;
      }
      v.still = unit.kind === 'statue';   // 像は、まばたきも、髪の揺れも無し（2026-12-25）
      this.views.set(unit.id, v);
    }
    return v;
  }

  /**
   * 倒した子の姿を、当たるまで残す（2026-12-22）。しくみの上では、倒した瞬間に、もういない（exp.units に無い）。
   *   スキルは順番に当たるので、前は、当たりの演出が届く前（最大 1.3 秒）に、消えていた。
   *   unit の写し（Object.create）を描く：場所はそのまま・予告は無し・HP は、当たるまで、前の値
   */
  addFallen(unit, hitAt = 0, was = 0) {
    if (!unit || unit.cloaked || this.isFallen(unit)) return;
    const u = Object.assign(Object.create(unit), {
      fromX: unit.tx, fromY: unit.ty, dir: { ...unit.dir }, intent: null, stanceMark: null, windupMark: null, timed: null, loan: null, bonding: false,
      glide: null, warpFx: null, appearFx: null, hp: Math.max(0, was), fallK: 0
    });
    this.fallen.push({ unit: u, t: 0, hit: hitAt, landed: false });
  }

  isFallen(unit) {
    return this.fallen.some((f) => f.unit.id === unit?.id);
  }

  updateFallen(dtSec, map) {
    if (this.fallenMap && this.fallenMap !== map) this.fallen = [];   // 階が変わった
    this.fallenMap = map;
    if (!this.fallen.length) return;
    const P = this.B.hitSquash ?? {};
    for (const f of this.fallen) {
      f.t += dtSec;
      if (f.t >= f.hit && !f.landed) { f.landed = true; f.unit.hp = 0; this.viewFor(f.unit).play('hit', { once: true }); }
      f.unit.fallK = Math.max(0, (f.t - f.hit - (P.popAt ?? 0.1)) / (P.popSec ?? 0.22));
    }
    this.fallen = this.fallen.filter((f) => f.unit.fallK < 1);
  }

  /** 描くキャラ：いる子と、弾けて消える途中の子 */
  drawnUnits(exp) {
    return this.fallen.length ? [...exp.units, ...this.fallen.map((f) => f.unit)] : exp.units;
  }

  // dtSec は共通タイマーの値（ポーズ中は 0）
  update(dtSec, exp) {
    this.updateFallen(dtSec, exp.map);
    const p = exp.progress();
    const alive = new Set(this.drawnUnits(exp).map((u) => u.id));
    for (const id of [...this.views.keys()]) {
      if (!alive.has(id)) this.views.delete(id);
    }
    for (const u of this.drawnUnits(exp)) {
      if (u.kind === 'prop') continue;   // 拠点の置き物は、絵ではなく basePropsView が描く
      const v = this.viewFor(u);
      // 歩き（2026-12-26）：見た目の場所が動いたぶんだけ、足を出す（前は「動いてから 0.1 秒」の印で、1 歩 0.12 秒の途中で切れて、足の出た絵が、ほとんど出なかった）
      const own = !carried(u);   // renderTile は、終わった動きの印を消すので、先に見る
      const at = u.renderTile(p);
      v.gaitStep(at.x, at.y, dtSec, own);
      v.face(u.dir.dx, u.dir.dy);
      const cid = u.adv?.companion ?? (u.kind === 'buddy' ? u.speciesId : null);   // 仲間の穢れ（2026-12-04）：濃いほど、待機の絵が乱れる
      if (cid) { const k = this.kegareOf?.(cid) ?? 0; v.idleTag = k >= 80 ? 'idle_k4' : k >= 40 ? 'idle_k2' : 'idle'; }
      // 拘束の姿のまま残らないように（2026-12-12）：もう拘束していない子は、拘束の姿をやめる（構えから技に入るまでの間は待つ）
      const a = v.action;
      if (a?.loop && u.kind === 'enemy' && /^bind_/.test(a.tag) && a.elapsed > 1.2 && this.bindPoseOk && !this.bindPoseOk(u)) v.action = null;
      v.update(dtSec);
      if (!v.action) this.holdPose?.(u, v);   // 被弾などが終わったら、続けているはずの姿（拘束・倒れ）へ戻す（main.js。2026-12-26）
    }
  }

  drawFloor(g, x, y, stairs) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = (x + y) % 2 === 0 ? COLORS.floorA : COLORS.floorB;
    g.fillRect(px, py, T, T);
    if (!stairs) return;
    for (let i = 0; i < STAIR_SHADES.length; i++) {
      g.fillStyle = STAIR_SHADES[i];
      g.fillRect(px + 8 + i * 3, py + 8 + i * 13, T - 16 - i * 6, 9);
    }
  }

  drawWall(g, x, y, face) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    if (face) {
      g.fillStyle = COLORS.wallFace;
      g.fillRect(px, py, T, T);
      g.fillStyle = COLORS.wallTop;
      g.fillRect(px, py, T, 18);
      g.fillStyle = COLORS.wallLine;
      g.fillRect(px, py + 18, T, 2);
      g.fillRect(px, py + 41, T, 2);
      g.fillRect(px + (y % 2 ? 20 : 42), py + 20, 2, 21);
      g.fillRect(px + (y % 2 ? 42 : 20), py + 43, 2, 21);
      // 2026-11-29：レンガ 1 つずつの濃淡・ところどころの苔・上のふちの光・足元の影
      const rows = [[20, 21, y % 2 ? 20 : 42], [43, 21, y % 2 ? 42 : 20]];
      rows.forEach(([ry, rh, cut], ri) => {
        for (const [bx, bw] of [[0, cut], [cut + 2, T - cut - 2]]) {
          const h = tileHash(x * 2 + (bx ? 1 : 0), y * 2 + ri, 5);
          g.fillStyle = h < 0.5 ? `rgba(0,0,0,${(0.05 + 0.12 * h).toFixed(3)})` : `rgba(255,235,255,${(0.02 + 0.05 * (h - 0.5)).toFixed(3)})`;
          g.fillRect(px + bx, py + ry, bw, rh);
          if (tileHash(x, y, 30 + ri) < 0.12) {   // 苔
            g.fillStyle = 'rgba(80,140,90,0.22)';
            g.fillRect(px + bx + 2, py + ry + rh - 5, Math.max(4, bw * 0.6), 4);
          }
        }
      });
      g.fillStyle = 'rgba(255,240,255,0.12)';
      g.fillRect(px, py, T, 2);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(px, py + T - 4, T, 4);
    } else {
      g.fillStyle = COLORS.wallFlat;
      g.fillRect(px, py, T, T);
      g.fillStyle = COLORS.wallFlatInner;
      g.fillRect(px + 4, py + 4, T - 8, T - 8);
    }
  }

  /** 淫魔城の上の階（2026-12-05）：吹き抜けの下（下の階）の子（2D の地図用） */
  castleLevelFrame(exp, map, brothel) {
    const below = brothel ? castleBelowUnits(exp) : [];
    this._below = below.length ? new Map(below.map((u) => [u.y * map.w + u.x, u])) : null;
  }

  /**
   * 淫魔城の上の階の吹き抜け（2026-12-05 作り直し 2）：穴の口の中だけに、はるか下（1 階ぶん = 大階段の 10 段）の下の階を描く。
   *   下の部屋の床（回廊の下まで続く）・奥の壁・柱（上の階の柱と同じ所）・下の階の子（いま動いている）・回廊の床板のふち
   */
  castleVoidPersp(g, exp, map, xa, xb, ya, yb, camX, camY, camYt, p, time) {
    const L = exp.castleLv;
    this._voidStat = { L: Boolean(L), lv: L?.level, at: L?.atrium?.length ?? 0 };
    if (!L || L.level !== 'upper' || !L.atrium?.length) return;
    const T = this.B.tile.size;
    // 見かけの深さ：ほんとうは 1 階ぶん（大階段の 10 段 = 300）だが、斜め上からのカメラでは、それだと穴の奥の壁しか見えない。
    //   下の部屋の床と子が見えるよう、浅めに描く（voidDepth。数値は仮。2026-12-06：壁の絵 2 段ぶん = 152）
    const H = this.B.render.persp.voidDepth ?? 152;
    const inside = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h;
    const isVoid = (x, y) => inside(x, y) && map.deco[y * map.w + x] === DECO.VOID;
    const cells = [];
    for (let y = Math.max(0, ya); y <= Math.min(map.h - 1, yb + 1); y++) for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
      if (isVoid(x, y) && map.explored[y * map.w + x]) cells.push({ x, y });
    }
    this._voidStat.cells = cells.length;
    if (!cells.length) return;
    const G = (wx, wy, h) => persp.ground(wx - camX, wy - camYt, h);
    const poly = (pts) => { g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let k = 1; k < pts.length; k++) g.lineTo(pts[k].x, pts[k].y); g.closePath(); };
    const quad = (pts, col) => { poly(pts); g.fillStyle = col; g.fill(); };
    const below = exp.castleBelow?.() ?? null;
    const bm = below?.map ?? null;
    const bc = below?.castle ?? null;
    g.save();
    // 穴の口（床の高さ）で切りぬく
    // 2026-12-08（軽量化）：マスごとではなく、行ごとの、つながった区間で（切りぬきの形が単純になる）
    g.beginPath();
    for (let k = 0; k < cells.length;) {
      const c = cells[k]; let e = k;
      while (e + 1 < cells.length && cells[e + 1].y === c.y && cells[e + 1].x === cells[e].x + 1) e++;
      const xe = cells[e].x + 1;
      const p0 = G(c.x * T, c.y * T, 0); const p1 = G(xe * T, c.y * T, 0); const p2 = G(xe * T, c.y * T + T, 0); const p3 = G(c.x * T, c.y * T + T, 0);
      g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.lineTo(p3.x, p3.y); g.closePath();
      k = e + 1;
    }
    g.clip();
    const lit = (x, y) => map.visible[y * map.w + x];
    for (const A of L.atrium) {
      const r = A.room;
      if (r.x > xb + 1 || r.x + r.w < xa - 1 || r.y > yb + 2 || r.y + r.h < ya - 1) continue;
      let roomLit = false;
      for (let y = A.y0; y <= A.y1 && !roomLit; y++) for (let x = A.x0; x <= A.x1; x++) if (isVoid(x, y) && lit(x, y)) { roomLit = true; break; }
      const x0 = r.x * T; const x1 = (r.x + r.w) * T; const y0 = r.y * T; const y1 = (r.y + r.h) * T;
      // 下の部屋の壁（2026-12-06）：下の階の、その部屋の壁の絵（2 段）。上のほうは、回廊の床の陰で暗い
      const style = bc && bm ? castleWallStyle(bc, bm, r.x + 1, r.y - 1) : 'stone';
      const face = castleFaceImg(T, Math.floor(tileHash(r.x, r.y, 61) * 4), style);
      const wallShade = (pts) => {   // 上（天井の際）ほど暗く、床の際も少し暗い
        const top = Math.min(pts[0].y, pts[1].y); const bot = Math.max(pts[2].y, pts[3].y);
        const gr = g.createLinearGradient(0, top, 0, bot);
        gr.addColorStop(0, 'rgba(14,2,14,0.78)'); gr.addColorStop(0.35, 'rgba(14,2,14,0.3)'); gr.addColorStop(0.85, 'rgba(14,2,14,0.12)'); gr.addColorStop(1, 'rgba(14,2,14,0.45)');
        quad(pts, gr);
      };
      // 奥の壁（y 一定 → 画面では長方形）。2026-12-08（軽量化）：部屋ごとに 1 枚の絵（壁の絵を並べ、陰も焼きこむ）にしまって、1 回で貼る
      const farImg = face ? this.castleAtriumWallImg(bm, face, r, T, 'far') : null;
      if (farImg) { const tl = G(x0, y0, 0); const br = G(x1, y0, -H); g.drawImage(farImg, tl.x, tl.y, br.x - tl.x + 0.6, br.y - tl.y + 0.6); }
      else { quad([G(x0, y0, 0), G(x1, y0, 0), G(x1, y0, -H), G(x0, y0, -H)], '#3c1834'); wallShade([G(x0, y0, 0), G(x1, y0, 0), G(x1, y0, -H), G(x0, y0, -H)]); }
      // 横の壁（見える側だけ）
      for (const [wx, show] of [[x0, persp.tx > x0 - camX], [x1, persp.tx < x1 - camX]]) {
        if (!show) continue;
        const sideImg = face ? this.castleAtriumWallImg(bm, face, r, T, 'side') : null;
        if (sideImg) persp.side(g, sideImg, wx - camX, y0 - camYt, y1 - camYt, 0, -H, { reps: 1, n: Math.max(4, r.h) });
        else { quad([G(wx, y0, 0), G(wx, y1, 0), G(wx, y1, -H), G(wx, y0, -H)], '#2e1229'); wallShade([G(wx, y0, 0), G(wx, y1, 0), G(wx, y1, -H), G(wx, y0, -H)]); }
      }
      // 下の部屋の床：下の階の床の絵（陰を焼きこんで、しまっておく）
      const floorImg = this.castleBelowFloorImg(bm, bc, map, r, T);
      if (floorImg) persp.flat(g, floorImg, 0, 0, floorImg.width, floorImg.height, x0 - camX, y0 - camYt, x1 - camX, y1 - camYt, -H, Math.max(8, r.h * 4), 3);   // 細切れを細かく（深くしたので、ふちのぎざぎざが見えた。2026-12-08）
      else for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) quad([G(x * T, y * T, -H), G(x * T + T, y * T, -H), G(x * T + T, y * T + T, -H), G(x * T, y * T + T, -H)], (x + y) % 2 ? '#7a3a68' : '#5e2a54');
      // 吹き抜けの真下は、上からの明かりで、ほんのり桃色（ゆっくり揺れる）
      {
        const c0 = G((A.x0 + A.x1 + 1) * T / 2, (A.y0 + A.y1 + 1) * T / 2, -H);
        const rad = Math.max(40, Math.abs(G((A.x1 + 1) * T, A.y0 * T, -H).x - G(A.x0 * T, A.y0 * T, -H).x) * 0.6);
        const gr = g.createRadialGradient(c0.x, c0.y, 0, c0.x, c0.y, rad);
        gr.addColorStop(0, `rgba(255,150,205,${(0.2 + 0.04 * Math.sin(time * 1.3)).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,150,205,0)');
        g.fillStyle = gr; g.fillRect(c0.x - rad, c0.y - rad, rad * 2, rad * 2);
      }
      // 行ごと：柱（下の床から上の階の床まで。丸みの陰と金の帯）→ 下の階の子
      const units = (below?.units ?? []).filter((u) => u.kind === 'enemy' && u.hp > 0 && u.tx >= r.x && u.tx < r.x + r.w && u.ty >= r.y && u.ty < r.y + r.h);
      for (let y = r.y; y < r.y + r.h; y++) {
        for (const q of r.pillars ?? []) {
          if (q.y !== y) continue;
          const px0 = q.x * T + 4; const px1 = (q.x + 1) * T - 4; const py0 = q.y * T + 4; const py1 = (q.y + 1) * T - 4;
          const fb = G(px0, py1, -H);   // 根もとの影
          g.fillStyle = 'rgba(10,0,12,0.4)'; g.beginPath(); g.ellipse(fb.x + (G(px1, py1, -H).x - fb.x) / 2, fb.y, (G(px1, py1, -H).x - fb.x) * 0.75, 7 * fb.s, 0, 0, Math.PI * 2); g.fill();
          if (persp.tx < px0 - camX) quad([G(px0, py0, 0), G(px0, py1, 0), G(px0, py1, -H), G(px0, py0, -H)], '#2c0f27');
          if (persp.tx > px1 - camX) quad([G(px1, py0, 0), G(px1, py1, 0), G(px1, py1, -H), G(px1, py0, -H)], '#2c0f27');
          const a0 = G(px0, py1, 0); const a1 = G(px1, py1, -H);
          const gr = g.createLinearGradient(a0.x, 0, a1.x, 0);
          gr.addColorStop(0, '#3a1534'); gr.addColorStop(0.3, '#7a3468'); gr.addColorStop(0.55, '#5a2250'); gr.addColorStop(1, '#2a0d25');
          quad([a0, G(px1, py1, 0), a1, G(px0, py1, -H)], gr);
          for (const hh of [-H + 10, -H + 16, -14, -8]) quad([G(px0 - 3, py1 + 1, hh), G(px1 + 3, py1 + 1, hh), G(px1 + 3, py1 + 1, hh - 3), G(px0 - 3, py1 + 1, hh - 3)], 'rgba(255,211,107,0.55)');   // 柱頭と台座の金の帯
          quad([G(px0, py1, 0), G(px1, py1, 0), G(px1, py1, -H * 0.4), G(px0, py1, -H * 0.4)], 'rgba(10,0,12,0.35)');   // 上は回廊の陰
        }
        if (!roomLit) continue;
        for (const u of units) {
          const rt = u.renderTile(p);
          if (Math.round(rt.y) !== y) continue;
          const feet = tileFeet(rt.x, rt.y, T);
          const q = persp.ground(feet.x - camX, feet.y - camY, -H);
          g.fillStyle = 'rgba(10,0,12,0.35)'; g.beginPath(); g.ellipse(q.x, q.y, 16 * q.s, 5 * q.s, 0, 0, Math.PI * 2); g.fill();   // 足もとの影
          const v = this.viewFor(u);
          v.x = q.x; v.y = q.y;
          g.save();
          g.translate(q.x, q.y); g.scale(q.s, q.s); g.translate(-q.x, -q.y);
          v.draw(g);
          g.restore();
        }
      }
      if (!roomLit) quad([G(x0, y0, -H), G(x1, y0, -H), G(x1, y1, -H), G(x0, y1, -H)], 'rgba(0,0,0,0.5)');
    }
    // 下の階は、少し暗く・奥ほど霞む
    {
      const top = G(0, -99999, 0).y;
      g.fillStyle = 'rgba(24,0,26,0.08)'; g.fillRect(-9999, top - 9999, 99999, 99999);
    }
    // 回廊の床板の断面（2026-12-06：厚く。上から金の縁・化粧の帯・歯飾り・下の陰）
    const SL = 34;
    const slab = (a, b, side) => {   // a・b：穴の口のふちの 2 点（床の高さ）
      const P = (h) => [G(a[0], a[1], h), G(b[0], b[1], h)];
      const band = (h0, h1, col) => { const [p0, p1] = P(h0); const [q1, q0] = [G(b[0], b[1], h1), G(a[0], a[1], h1)]; quad([p0, p1, q1, q0], col); };
      band(0, -SL, side ? '#22091d' : '#2e1028');
      band(-4, -13, side ? '#3a1532' : '#4c1c42');
      band(0, -3, '#ffd36b');
      band(-13, -15, 'rgba(255,211,107,0.55)');
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.round(len / 8));
      for (let k = 0; k < n; k += 1) {   // 歯飾り
        const t0 = (k + 0.2) / n; const t1 = (k + 0.65) / n;
        const u0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0]; const u1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        quad([G(u0[0], u0[1], -18), G(u1[0], u1[1], -18), G(u1[0], u1[1], -24), G(u0[0], u0[1], -24)], 'rgba(255,190,225,0.22)');
      }
      band(-28, -SL, 'rgba(8,0,10,0.55)');
    };
    for (const c of cells) {
      const X0 = c.x * T; const X1 = X0 + T; const Y0 = c.y * T; const Y1 = Y0 + T;
      if (!isVoid(c.x, c.y - 1)) slab([X0, Y0], [X1, Y0], false);
      if (!isVoid(c.x - 1, c.y) && persp.tx > X0 - camX) slab([X0, Y0], [X0, Y1], true);
      if (!isVoid(c.x + 1, c.y) && persp.tx < X1 - camX) slab([X1, Y0], [X1, Y1], true);
    }
    g.restore();
    // 吹き抜けのまわりの欄干（2026-12-06：台座・ずらりと並ぶ手すり子・笠木。穴のふちから少し内側）
    const RH = 30; const IN = 3;
    const rails = [];
    for (const c of cells) {
      const X0 = c.x * T; const X1 = X0 + T; const Y0 = c.y * T; const Y1 = Y0 + T;
      if (!isVoid(c.x, c.y - 1)) rails.push([[X0, Y0 - IN], [X1, Y0 - IN], 'far']);
      if (!isVoid(c.x - 1, c.y)) rails.push([[X0 - IN, Y0], [X0 - IN, Y1], 'side']);
      if (!isVoid(c.x + 1, c.y)) rails.push([[X1 + IN, Y0], [X1 + IN, Y1], 'side']);
      if (!isVoid(c.x, c.y + 1)) rails.push([[X0, Y1 + IN], [X1, Y1 + IN], 'near']);
    }
    // 2026-12-08（軽量化）：まっすぐ続く辺は 1 本にまとめ、手すり子は、組（奥・横・手前）ごとに 1 つの形にまとめて塗る
    const runs = [];
    {
      const key = (r) => r[2] + (r[2] === 'side' ? 'x' + r[0][0] : 'y' + r[0][1]);
      const byKey = new Map();
      for (const r of rails) { const k = key(r); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(r); }
      for (const list of byKey.values()) {
        const side = list[0][2] === 'side';
        list.sort((u, v) => side ? u[0][1] - v[0][1] : u[0][0] - v[0][0]);
        let cur = null;
        for (const r of list) {
          if (cur && (side ? cur[1][1] === r[0][1] : cur[1][0] === r[0][0])) cur[1] = r[1];
          else { cur = [r[0].slice(), r[1].slice(), r[2]]; runs.push(cur); }
        }
      }
    }
    const order = { far: 0, side: 1, near: 2 };
    runs.sort((u, v) => order[u[2]] - order[v[2]] || u[0][1] - v[0][1]);
    // 欄干は、1 本ずつ、しまっておいた絵（台座・手すり子・笠木）を貼る。奥・手前の辺は画面で長方形、横の辺は遠近の縦の面
    for (const [a, b, kind] of runs) {
      const near = kind === 'near';
      const nT = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / T));
      const img = castleRailImg(nT, near, T, RH);
      if (!img) continue;
      if (kind === 'side') persp.side(g, img, a[0] - camX, a[1] - camYt, b[1] - camYt, RH + 1, 0, { reps: 1, n: Math.max(2, nT) });
      else { const tl = G(a[0], a[1], RH + 1); const br = G(b[0], b[1], 0); g.drawImage(img, tl.x, tl.y, br.x - tl.x, br.y - tl.y); }
    }
    // 欄干の角の親柱
    const posts = new Set();
    for (const c of cells) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const gx = c.x + dx; const gy = c.y + dy;
      const n4 = [isVoid(gx - 1, gy - 1), isVoid(gx, gy - 1), isVoid(gx - 1, gy), isVoid(gx, gy)].filter(Boolean).length;
      if (n4 === 1 || n4 === 3) posts.add(gx + ',' + gy);
    }
    for (const k of posts) {
      const [gx, gy] = k.split(',').map(Number);
      const cx = gx * T; const cy = gy * T;
      const b0 = G(cx - 4, cy + 4, 0); const b1 = G(cx + 4, cy + 4, RH + 6);
      quad([b0, { x: b1.x, y: b0.y }, b1, { x: b0.x, y: b1.y }], '#7a2c64');
      quad([{ x: b0.x - 1, y: b1.y }, { x: b1.x + 1, y: b1.y }, { x: b1.x + 1, y: b1.y + 3 }, { x: b0.x - 1, y: b1.y + 3 }], '#ffd36b');
      const tip = G(cx, cy + 4, RH + 12);
      g.fillStyle = '#ff8fc0'; g.beginPath(); g.arc(tip.x, tip.y, 3 * tip.s, 0, Math.PI * 2); g.fill();
    }
  }

  /** 吹き抜けの下の部屋の壁の絵（2026-12-08）：壁の絵を横に並べ・縦に 2 段。上（天井の際）ほど暗い陰を焼きこむ。横の壁は、さらに暗く */
  castleAtriumWallImg(bm, face, r, T, kind) {
    if (typeof document === 'undefined') return null;
    this._atriumWallImgs ??= new WeakMap();
    const key = bm ?? this;
    let M = this._atriumWallImgs.get(key);
    if (!M) { M = new Map(); this._atriumWallImgs.set(key, M); }
    const id = r.x + ',' + r.y + ',' + r.w + ',' + r.h + ',' + kind;
    if (M.has(id)) return M.get(id);
    const n = kind === 'far' ? r.w : r.h;
    const fw = Math.max(8, Math.round(face.width / 2)); const fh = Math.max(8, Math.round(face.height / 2));
    const c = document.createElement('canvas');
    c.width = n * fw; c.height = fh * 2;
    const g = c.getContext('2d');
    for (let k = 0; k < n; k++) { g.drawImage(face, k * fw, 0, fw, fh); g.drawImage(face, k * fw, fh, fw, fh); }
    const gr = g.createLinearGradient(0, 0, 0, c.height);
    gr.addColorStop(0, 'rgba(14,2,14,0.78)'); gr.addColorStop(0.35, 'rgba(14,2,14,0.3)'); gr.addColorStop(0.85, 'rgba(14,2,14,0.12)'); gr.addColorStop(1, 'rgba(14,2,14,0.45)');
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    if (kind === 'side') { g.fillStyle = 'rgba(10,0,14,0.22)'; g.fillRect(0, 0, c.width, c.height); }   // 横の壁は、光が当たりにくい
    M.set(id, c);
    return c;
  }

  /**
   * 淫魔城の下の階の、吹き抜けのある広間（2026-12-08）：上の階の穴から落ちる、桃色がかった光。
   *   光の柱（少し斜め）・床の光だまり・ゆっくり降りる光の粒。キャラより先に描く（キャラの上には重ねない）
   */
  castleSkylightPersp(g, exp, map, xa, xb, ya, yb, camX, camYt, time) {
    const L = exp.castleLv;
    if (!L || L.level !== 'lower' || this._castle?.theme === 'garden') return;
    const T = this.B.tile.size;
    const G = (wx, wy, h) => persp.ground(wx - camX, wy - camYt, h);
    const TOP = 560;   // 光の柱の上の高さ（画面の上へ抜ける）
    const SX = -T * 1.2; const SY = -T * 0.9;   // 光の傾き（北西の高窓から）
    for (const r of map.rooms ?? []) {
      if (!r.openAbove) continue;
      const vx0 = r.x + 2; const vx1 = r.x + r.w - 3; const vy0 = r.y + 2; const vy1 = r.y + r.h - 3;
      if (vx1 < xa - 6 || vx0 > xb + 6 || vy1 < ya - 4 || vy0 > yb + 3) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const X0 = vx0 * T; const X1 = (vx1 + 1) * T; const Y0 = vy0 * T; const Y1 = (vy1 + 1) * T;
      g.save();
      g.globalCompositeOperation = 'lighter';
      // 床の光だまり（穴の形。ふちは、やわらかく）
      {
        const a = G(X0, Y0, 0); const b = G(X1, Y0, 0); const c = G(X1, Y1, 0); const d = G(X0, Y1, 0);
        const m = G((X0 + X1) / 2, (Y0 + Y1) / 2, 0);
        const rad = Math.max(Math.abs(c.x - d.x), Math.abs(b.x - a.x)) * 0.62;
        const gr = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, rad);
        const pulse = 0.13 + 0.02 * Math.sin(time * 0.9 + r.x);
        gr.addColorStop(0, `rgba(255,170,215,${pulse.toFixed(3)})`); gr.addColorStop(0.7, `rgba(255,150,205,${(pulse * 0.6).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,150,205,0)');
        g.fillStyle = gr;
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill();
      }
      // 光の柱：何本かの帯（上の穴のふち → 床）。ゆっくり明るさが揺れる
      const bands = Math.max(3, Math.min(7, Math.round((vx1 - vx0 + 1) / 2.5)));
      for (let k = 0; k < bands; k++) {
        const u0 = (k + 0.15) / bands; const u1 = (k + 0.85) / bands;
        const bx0 = X0 + (X1 - X0) * u0; const bx1 = X0 + (X1 - X0) * u1;
        const al = 0.045 + 0.035 * (0.5 + 0.5 * Math.sin(time * 0.55 + k * 1.9 + r.y));
        const fy = Y0 + (Y1 - Y0) * (0.25 + 0.5 * ((k * 0.37) % 1));   // 帯の床の奥行き（帯ごとに少しずらす）
        const p0 = G(bx0 + SX, fy + SY, TOP); const p1 = G(bx1 + SX, fy + SY, TOP);
        const q1 = G(bx1, fy, 0); const q0 = G(bx0, fy, 0);
        const gr = g.createLinearGradient(0, Math.min(p0.y, p1.y), 0, Math.max(q0.y, q1.y));
        gr.addColorStop(0, 'rgba(255,200,230,0)'); gr.addColorStop(0.35, `rgba(255,200,230,${al.toFixed(3)})`); gr.addColorStop(1, `rgba(255,170,215,${(al * 1.4).toFixed(3)})`);
        g.fillStyle = gr;
        g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.lineTo(q1.x, q1.y); g.lineTo(q0.x, q0.y); g.closePath(); g.fill();
      }
      // 光の粒（ゆっくり降りて、消える。ときどきハート）
      const nMote = Math.min(26, Math.round((vx1 - vx0 + 1) * (vy1 - vy0 + 1) / 6));
      for (let k = 0; k < nMote; k++) {
        const h0 = tileHash(r.x + k, r.y, 3101); const h1 = tileHash(r.y, r.x + k, 3102); const h2 = tileHash(k, r.x * 3 + r.y, 3103);
        const life = 9 + h2 * 6;
        const t = ((time + h0 * life) % life) / life;   // 0 → 1：上から床へ
        const hgt = TOP * 0.55 * (1 - t);
        const wx = X0 + (X1 - X0) * h0 + SX * (hgt / TOP) + Math.sin(time * 0.7 + k) * 6;
        const wy = Y0 + (Y1 - Y0) * h1 + SY * (hgt / TOP);
        const q = G(wx, wy, hgt);
        const fa = Math.sin(t * Math.PI) * 0.55;
        if (k % 7 === 0) { g.fillStyle = `rgba(255,160,210,${fa.toFixed(2)})`; heartAt(g, q.x, q.y, 3.2 * q.s); }
        else { g.fillStyle = `rgba(255,235,245,${fa.toFixed(2)})`; g.beginPath(); g.arc(q.x, q.y, Math.max(0.8, 1.5 * q.s), 0, Math.PI * 2); g.fill(); }
      }
      g.restore();
    }
  }

  /** 吹き抜けの下の部屋の床の絵（2026-12-06）：下の階の床の模様に、回廊の下の陰・壁ぎわの陰・置き物の暗がりを焼きこむ。下の地図ごとにしまう */
  castleBelowFloorImg(bm, bc, upMap, r, T) {
    if (!bm || !bc || typeof document === 'undefined') return null;
    this._belowFloorImgs ??= new WeakMap();
    let M = this._belowFloorImgs.get(bm);
    if (!M) { M = new Map(); this._belowFloorImgs.set(bm, M); }
    const key = r.x + ',' + r.y + ',' + r.w + ',' + r.h;
    if (M.has(key)) return M.get(key);
    const c = document.createElement('canvas');
    c.width = r.w * T; c.height = r.h * T;
    const g = c.getContext('2d');
    g.translate(-r.x * T, -r.y * T);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      drawCastleFloor(g, T, bc, bm, x, y, false);
      if (bm.tileAt(x, y) === TILE.WALL) { g.fillStyle = 'rgba(16,4,16,0.85)'; g.fillRect(x * T, y * T, T, T); }
      // 回廊（上の階の床）の真下：上からの明かりが届かない
      if (upMap.deco[y * upMap.w + x] !== DECO.VOID) { g.fillStyle = 'rgba(12,0,14,0.32)'; g.fillRect(x * T, y * T, T, T); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    // 壁ぎわの陰（4 辺）
    const E = T * 0.6;
    const edge = (x, y, w, h, x2, y2) => { const gr = g.createLinearGradient(x, y, x2, y2); gr.addColorStop(0, 'rgba(8,0,10,0.55)'); gr.addColorStop(1, 'rgba(8,0,10,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h); };
    edge(0, 0, c.width, E, 0, E); edge(0, c.height - E, c.width, E, 0, c.height - E < 0 ? 0 : c.height);
    edge(0, 0, E, c.height, E, 0); edge(c.width - E, 0, E, c.height, c.width, 0);
    // 回廊の陰のふちを、少しぼかす
    g.filter = 'blur(6px)'; g.globalAlpha = 0.6; g.drawImage(c, 0, 0); g.filter = 'none'; g.globalAlpha = 1;
    M.set(key, c);
    return c;
  }

  /** 淫魔城の床（2026-12-05：大娼館からリワーク）：紫がかった石畳。ところどころ、金の菱形の象嵌 */
  drawBrothelFloor(g, x, y, stairs) {
    const T = this.B.tile.size;
    if (this._castle && this._castleMap) { drawCastleFloor(g, T, this._castle, this._castleMap, x, y, stairs); return; }   // 淫魔城の部屋（2026-12-05。ui/castleView.js）
    const px = x * T;
    const py = y * T;
    const h0 = tileHash(x, y, 2201);
    g.fillStyle = h0 < 0.33 ? '#2e1c36' : h0 < 0.66 ? '#2a1932' : '#33203c';
    g.fillRect(px, py, T, T);
    // 石畳の目地（1 マスを 2 枚に。段ごとにずらす）
    g.fillStyle = 'rgba(0, 0, 0, 0.35)';
    g.fillRect(px, py, T, 1);
    g.fillRect(px + (y % 2 ? T / 2 : 0), py, 1, T);
    g.fillStyle = 'rgba(220, 170, 255, 0.05)';
    g.fillRect(px, py + 1, T, 1);
    // 金の菱形の象嵌（ところどころ）
    if ((x + y) % 4 === 0) {
      g.fillStyle = 'rgba(255, 143, 192, 0.18)';
      const cx = px + T / 2;
      const cy = py + T / 2;
      g.beginPath();
      g.moveTo(cx, cy - 10);
      g.lineTo(cx + 10, cy);
      g.lineTo(cx, cy + 10);
      g.lineTo(cx - 10, cy);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(255, 143, 192, 0.08)';
    g.fillRect(px, py, T, 2);
    if (stairs) drawStairsUp(g, T, px, py);   // 淫魔城は上へ（2026-12-05）
  }

  /** 個室の扉（閉じている）：桃色の両開きの扉と、金の取っ手 */
  drawRoomDoor(g, x, y) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = '#2a0818';
    g.fillRect(px + 4, py + 4, T - 8, T - 8);
    g.fillStyle = '#c2386f';
    g.fillRect(px + 7, py + 7, T / 2 - 9, T - 14);
    g.fillRect(px + T / 2 + 2, py + 7, T / 2 - 9, T - 14);
    g.fillStyle = '#ff8fc0';
    g.fillRect(px + 11, py + 12, T / 2 - 17, 3);
    g.fillRect(px + T / 2 + 6, py + 12, T / 2 - 17, 3);
    g.fillStyle = '#ffd36b';
    g.fillRect(px + T / 2 - 6, py + T / 2, 3, 6);
    g.fillRect(px + T / 2 + 3, py + T / 2, 3, 6);
  }

  /** 鏡張りの壁：いつもの壁に、金の枠の鏡がはまっている。大きな姿見は背が高い（どちらも割れる） */
  drawMirrorWall(g, x, y, face, time, grand = false) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    if (!grand) this.drawWall(g, x, y, face);
    else {
      g.fillStyle = 'rgba(10, 5, 20, 0.5)';
      g.fillRect(px + 4, py + T - 10, T - 8, 8);
    }
    const top = grand ? py - 30 : py + 6;
    const hgt = grand ? T + 22 : T - 14;
    g.fillStyle = '#ffd36b';
    g.fillRect(px + 6, top, T - 12, hgt);
    const gx = px + 10;
    const gy = top + 4;
    const gw = T - 20;
    const gh = hgt - 8;
    const grad = g.createLinearGradient(gx, gy, gx, gy + gh);
    grad.addColorStop(0, '#ffe6f3');
    grad.addColorStop(0.5, '#c9b8ff');
    grad.addColorStop(1, '#8f7fd8');
    g.fillStyle = grad;
    g.fillRect(gx, gy, gw, gh);
    const k = ((time * 0.35 + hash(x, y, 3)) % 1.6) - 0.3;
    g.save();
    g.beginPath();
    g.rect(gx, gy, gw, gh);
    g.clip();
    g.fillStyle = 'rgba(255, 255, 255, 0.45)';
    g.beginPath();
    const lx = gx + k * gw * 1.4;
    g.moveTo(lx, gy);
    g.lineTo(lx + 8, gy);
    g.lineTo(lx - 12, gy + gh);
    g.lineTo(lx - 20, gy + gh);
    g.closePath();
    g.fill();
    g.restore();
    if (grand) {
      g.fillStyle = '#ff4f9a';
      const hx = px + T / 2;
      g.fillRect(hx - 6, top - 6, 5, 5);
      g.fillRect(hx + 1, top - 6, 5, 5);
      g.fillRect(hx - 4, top - 1, 8, 4);
    }
  }

  /**
   * 屋敷の床 1 マス（2026-12-04：軽くする）。動かない床（湯・光・魔法陣などの無い部屋）は、真上から描いた絵を「ページ」（8 × 8 マスの絵）に覚えておいて、貼る。
   *   前は毎フレーム、マスごとに何十〜何百もの四角を描き直していた（肖像画の回廊・書庫・音楽室などで重かった）。
   *   ・ページを小さく分けるのは、描き足したページだけを、ブラウザが写し直せばよいように（大きな 1 枚だと、毎回まるごと写す）
   *   ・動く床の部屋は、これまでどおり毎フレーム描く。マスの中身（床・置き物）が変わったら描き直す。階が変わったら忘れる
   */
  mansionFloorTile(gf, map, exp, x, y, t, dk, time) {
    const key = y * map.w + x;
    const rid = this.mansionRidAt(exp, key);
    if (ANIM_TILE[rid]?.(map, key) || ANIM_DECOS.has(dk)) { this.paintMansionFloorTile(gf, map, exp, x, y, t, dk, time); return; }   // 2026-12-04：壁の下の床も、覚えておく
    const T = this.B.tile.size;
    // time < 0：動くところは描かない（下の FLOOR_ANIM で、毎フレーム）
    const e = this.tileSlot(map, key, t * 1000 + dk, x, y, (cg) => this.paintMansionFloorTile(cg, map, exp, x, y, t, dk, -1));
    if (!e) { this.paintMansionFloorTile(gf, map, exp, x, y, t, dk, time); return; }
    gf.drawImage(e.img, e.sx, e.sy, T, T, x * T, y * T, T, T);
    FLOOR_ANIM[rid]?.(gf, exp, map, x, y, T, time);
  }

  mansionRidAt(exp, key) {
    const k = exp.mansion?.kindMap?.[key] ?? 0;
    return k ? MANSION_ROOMS[k - 1]?.id : exp.mansion?.theme ?? null;
  }

  /** 屋敷の床の絵を覚えておけるか（湯・置き物の光など、マスまるごと動くなら false） */
  mansionStatic(map, exp, key) {
    const rid = this.mansionRidAt(exp, key);
    return !(ANIM_TILE[rid]?.(map, key) || ANIM_DECOS.has(map.deco[key]));
  }

  /** 高い所・低い所の床の絵を、覚えておけるか（館のほか。2026-12-25）：水・湯気・裂け目の底・踊り場の光など、動くものは false */
  capStill(map, kind, k) {
    const d = map.deco[k];
    if (d === DECO.WATER || d === DECO.STEAM || map.tiles[k] === TILE.STAIRS) return false;
    return kind === 'city' ? !CITY_ANIM.has(d) : !chasmAt(map, k % map.w, Math.floor(k / map.w));
  }

  /**
   * マスの絵を覚えておく場所（ページの 1 枠。{ img, sx, sy }）。key：枠の名前・sig：中身の印（変わったら描き直す）・
   *   paint(cg)：マス x, y の絵を、ワールドの座標で描く。枠が足りなければ null（そのときは、毎フレーム描く）
   */
  tileSlot(map, key, sig, x, y, paint) {
    const T = this.B.tile.size;
    let A = this.mfCache;
    if (!A || A.map !== map || A.T !== T) A = this.mfCache = { map, T, pages: [], slots: new Map(), n: 0 };
    let e = A.slots.get(key);
    if (!e) {
      if (A.n >= FLOOR_PAGE * FLOOR_PAGE * FLOOR_PAGES) return null;
      const p = Math.floor(A.n / (FLOOR_PAGE * FLOOR_PAGE));
      const q = A.n % (FLOOR_PAGE * FLOOR_PAGE);
      A.n += 1;
      if (!A.pages[p]) {
        const c = document.createElement('canvas');
        c.width = FLOOR_PAGE * T;
        c.height = FLOOR_PAGE * T;
        A.pages[p] = { c, g: c.getContext('2d', { alpha: false }) };
      }
      e = { pg: A.pages[p], img: A.pages[p].c, sx: (q % FLOOR_PAGE) * T, sy: Math.floor(q / FLOOR_PAGE) * T, sig: null };
      A.slots.set(key, e);
    }
    if (e.sig !== sig) {
      const cg = e.pg.g;
      cg.setTransform(1, 0, 0, 1, 0, 0);
      cg.fillStyle = '#000';
      cg.fillRect(e.sx, e.sy, T, T);
      cg.save();
      cg.beginPath();
      cg.rect(e.sx, e.sy, T, T);
      cg.clip();
      cg.imageSmoothingEnabled = false;
      cg.setTransform(1, 0, 0, 1, e.sx - x * T, e.sy - y * T);
      paint(cg);
      cg.restore();
      e.sig = sig;
      glInvalidate(e.img);   // GPU に送った絵も、送り直す（ui/glScene.js）
    }
    return e;
  }

  /** 屋敷の床 1 マスの絵（真上から）：部屋の床・段・段差の影 */
  paintMansionFloorTile(g, map, exp, x, y, t, dk, time) {
    const T = this.B.tile.size;
    if (t === TILE.WALL && dk === DECO.TABLE) { drawMansionFloor(this, g, map, exp, x, y, false, time, false); return; }   // お茶の席の下の床（席は、立体で）
    drawMansionFloor(this, g, map, exp, x, y, false, time, false);   // 立つ置き物は、あとで立てた絵で。出口の口と段も、遠近で立体に（stairwellRow。2026-12-15）
    if (dk === DECO.STEPS && t !== TILE.STAIRS && !stairAt(map, x, y)) this.drawSteps(g, x, y);
    shadeUnder(g, map, x, y, T);   // 高い所・段の下（上は、立体で）
    levelShade(g, map, x, y, T);   // となりの高い所の足もとの影（2026-12-03）
  }

  dim(g, x, y, meadow = false) {
    if (this._softDim) return;   // 2026-12-24：あとでまとめて、なめらかに（ui/atmosphere.js の drawFloorAtmos）
    const T = this.B.tile.size;
    g.fillStyle = meadow === 'city' ? CITY.dim : meadow ? MEADOW.dim : COLORS.dim;
    g.fillRect(x * T, y * T, T, T);
  }

  // 出口（本物も偽物も、同じに見える）：光の扉
  drawDreamExit(g, px, py, time) {
    const T = this.B.tile.size;
    g.globalAlpha = 0.55 + 0.3 * Math.sin(time * 3);
    g.fillStyle = '#fff6c8';
    g.fillRect(px + 6, py + 6, T - 12, T - 12);
    g.globalAlpha = 1;
    for (let i = 0; i < STAIR_SHADES.length; i++) {
      g.fillStyle = STAIR_SHADES[i];
      g.fillRect(px + 8 + i * 3, py + 8 + i * 13, T - 16 - i * 6, 9);
    }
  }

  // ---- 繁華街 ----
  // 建物：道に面した壁は、窓の灯りとネオン管。奥は屋上
  drawCityWall(g, x, y, face, time) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    if (face) {
      g.fillStyle = CITY.face;
      g.fillRect(px, py, T, T);
      g.fillStyle = CITY.faceLine;
      g.fillRect(px, py + T - 6, T, 6);
      // 窓（ついたり消えたり）
      for (let i = 0; i < 2; i++) {
        const on = hash(x, y, 20 + i) < 0.6;
        g.fillStyle = on ? (hash(x, y, 30 + i) < 0.5 ? '#ffb0e6' : '#c9a6ff') : '#140d1c';
        g.fillRect(px + 8 + i * (T / 2), py + 14, T / 2 - 16, 16);
      }
      // ネオン管（ゆらめく）
      if (hash(x, y, 40) < 0.45) {
        const c = CITY.neon[Math.floor(hash(x, y, 41) * CITY.neon.length)];
        g.globalAlpha = 0.75 + 0.25 * Math.sin(time * (2 + hash(x, y, 42) * 3) + x * 1.3);
        g.fillStyle = c;
        g.fillRect(px + 4, py + 4, T - 8, 3);
        g.fillRect(px + 4, py + 36, T - 8, 3);
        g.globalAlpha = 1;
      }
    } else this.drawRooftop(g, x, y, false, time);
  }

  // 屋上（見ていない所・地図の外も、街の屋根で埋める。黒くしない）
  drawRooftop(g, x, y, unseen, time = 0) {
    const T = this.B.tile.size;
    if (this._cityMap) { drawRoofTile(g, T, x, y, unseen, time, this._cityMap); return; }   // 2026-12-08：作りこんだ屋上（ui/street3d.js）
    const px = x * T;
    const py = y * T;
    g.fillStyle = (x + y) % 2 ? CITY.roofA : CITY.roofB;
    g.fillRect(px, py, T, T);
    g.fillStyle = CITY.roofEdge;
    g.fillRect(px, py, T, 2);
    g.fillRect(px, py, 2, T);
    const r = hash(x, y, 50);
    if (r < 0.12) {
      // 屋上の看板の灯り
      const c = CITY.neon[Math.floor(hash(x, y, 51) * CITY.neon.length)];
      g.globalAlpha = (unseen ? 0.35 : 0.7) * (0.7 + 0.3 * Math.sin(time * 2 + y));
      g.fillStyle = c;
      g.fillRect(px + 10, py + 22, T - 20, 6);
      g.globalAlpha = 1;
    } else if (r < 0.3) {
      g.fillStyle = '#2d2340';
      g.fillRect(px + 14, py + 14, 18, 14);
    }
    if (unseen) {
      g.fillStyle = 'rgba(4, 0, 10, 0.45)';
      g.fillRect(px, py, T, T);
    }
  }

  // ---- 草原 ----
  // 地面：芝・土の小道・草むら・花畑
  drawMeadowFloor(g, x, y, deco, stairs) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    if (deco === DECO.BRIDGE) {
      this.drawMeadowBridge(g, x, y);
    } else if (deco === DECO.PATH) {
      g.fillStyle = (x + y) % 2 === 0 ? MEADOW.path : MEADOW.pathDark;
      g.fillRect(px, py, T, T);
      g.fillStyle = MEADOW.pebble;
      for (let i = 0; i < 3; i++) g.fillRect(px + Math.floor(hash(x, y, i) * (T - 6)), py + Math.floor(hash(x, y, i + 9) * (T - 6)), 4, 3);
    } else {
      g.fillStyle = (x + y) % 2 === 0 ? MEADOW.grassA : MEADOW.grassB;
      g.fillRect(px, py, T, T);
      // 芝のふさ
      for (let i = 0; i < 4; i++) {
        const tx = px + 4 + Math.floor(hash(x, y, i) * (T - 12));
        const ty = py + 6 + Math.floor(hash(x, y, i + 5) * (T - 14));
        g.fillStyle = i % 2 ? MEADOW.tuft : MEADOW.tuftDark;
        g.fillRect(tx, ty, 2, 5);
        g.fillRect(tx + 3, ty + 1, 2, 4);
      }
      if (deco === DECO.GRASS) {
        // 草むら：背の高い草（奥の分。手前の葉先は、キャラの後に drawTallGrassFront で）
        g.fillStyle = MEADOW.tall;
        g.fillRect(px, py, T, T);
        for (let i = 0; i < 9; i++) {
          const bx = px + 2 + Math.floor((i / 9) * (T - 4) + hash(x, y, i) * 5);
          g.fillStyle = i % 3 ? MEADOW.tallBlade : MEADOW.tallTip;
          g.fillRect(bx, py + 6 + Math.floor(hash(x, y, i + 20) * 10), 3, T * 0.5);
        }
      } else if (deco === DECO.FLOWER) {
        for (let i = 0; i < 7; i++) {
          const fx = px + 4 + Math.floor(hash(x, y, i + 30) * (T - 10));
          const fy = py + 4 + Math.floor(hash(x, y, i + 40) * (T - 10));
          g.fillStyle = MEADOW.tuftDark;
          g.fillRect(fx + 2, fy + 4, 1, 4);
          g.fillStyle = MEADOW.flowers[Math.floor(hash(x, y, i + 50) * MEADOW.flowers.length)];
          g.fillRect(fx, fy, 2, 2);
          g.fillRect(fx + 3, fy, 2, 2);
          g.fillRect(fx + 1, fy - 2, 3, 2);
          g.fillRect(fx + 1, fy + 2, 3, 2);
          g.fillStyle = '#ffe36b';
          g.fillRect(fx + 2, fy + 1, 1, 1);
        }
      }
    }
    if (!stairs) return;
    // 出口：木の板の下り階段（草原でも同じ形）
    for (let i = 0; i < STAIR_SHADES.length; i++) {
      g.fillStyle = STAIR_SHADES[i];
      g.fillRect(px + 8 + i * 3, py + 8 + i * 13, T - 16 - i * 6, 9);
    }
  }

  // 川・堀：ゆらめく水面
  drawMeadowWater(g, x, y, time) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = (x + y) % 2 ? MEADOW.water : MEADOW.waterDeep;
    g.fillRect(px, py, T, T);
    for (let i = 0; i < 2; i++) {
      const sx = px + Math.floor(hash(x, y, 60 + i) * (T - 14)) + Math.round(Math.sin(time * 1.6 + x * 0.7 + i) * 3);
      const sy = py + 10 + i * 18 + Math.floor(hash(x, y, 62 + i) * 6);
      g.globalAlpha = 0.55 + 0.25 * Math.sin(time * 2 + y + i);
      g.fillStyle = MEADOW.waterShine;
      g.fillRect(sx, sy, 10, 2);
      g.globalAlpha = 1;
    }
  }

  // お花畑の生け垣：低い、丸く刈った茂みに、ピンクと白の花（向こうが見える高さ）
  drawMeadowHedge(g, x, y, time) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = (x + y) % 2 === 0 ? MEADOW.grassA : MEADOW.grassB;
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(0, 0, 0, 0.18)';
    g.fillRect(px + 2, py + T * 0.72, T - 4, T * 0.2);
    const blobs = [[0.28, 0.5, 0.3], [0.72, 0.5, 0.3], [0.5, 0.42, 0.34]];
    blobs.forEach(([bx, by, r], i) => {
      g.fillStyle = MEADOW.canopy[i];
      g.beginPath();
      g.arc(px + T * bx, py + T * by, T * r, 0, Math.PI * 2);
      g.fill();
    });
    const sway = Math.sin(time * 1.4 + x * 0.9 + y * 0.6) * 1.2;
    for (let i = 0; i < 6; i++) {
      const fx = px + 6 + Math.floor(hash(x, y, 70 + i) * (T - 14)) + sway;
      const fy = py + 6 + Math.floor(hash(x, y, 80 + i) * (T * 0.5));
      g.fillStyle = MEADOW.flowers[Math.floor(hash(x, y, 90 + i) * MEADOW.flowers.length)];
      g.beginPath();
      g.arc(fx, fy, 3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffe36b';
      g.fillRect(fx - 0.5, fy - 0.5, 1.5, 1.5);
    }
  }

  // ---- ステージ 1 の地形（2026-11-23。dungeon/dungeonTerrains.js）----
  // 2 階の回廊：明るい大理石。1 階より一段高い（ふちに光、手前に影）
  drawBalcony(g, x, y) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = (x + y) % 2 ? '#e9c9da' : '#e2bfd1';
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(255, 255, 255, 0.35)';
    g.fillRect(px, py, T, 2);
    g.fillStyle = 'rgba(120, 60, 90, 0.18)';
    g.fillRect(px, py + T - 3, T, 3);
    if (hash(x, y, 200) < 0.15) { g.fillStyle = '#ff9dcc'; g.fillRect(px + T / 2 - 3, py + T / 2 - 3, 6, 6); }   // ハートの象嵌のかわりの、小さな桃色の石
  }

  // 上がる階段：手前ほど暗い段
  drawSteps(g, x, y) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    for (let i = 0; i < 5; i++) {
      g.fillStyle = `rgb(${230 - i * 18}, ${195 - i * 18}, ${210 - i * 18})`;
      g.fillRect(px + 2, py + i * (T / 5), T - 4, T / 5 - 1);
    }
    g.fillStyle = '#ffd36b';
    g.font = 'bold 14px sans-serif';
    g.textAlign = 'center';
    g.fillText('▲', px + T / 2, py + T / 2 + 5);
  }

  // 回廊の手すり：桃色の石の柱が並ぶ。下（1 階の側）に、回廊の影が落ちる
  drawRail(g, x, y, balconySide) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    this.drawFloor(g, x, y, false);
    g.fillStyle = 'rgba(40, 10, 30, 0.35)';
    g.fillRect(px, py + T * 0.6, T, T * 0.4);
    g.fillStyle = '#c98aa8';
    g.fillRect(px, py + 4, T, 5);
    for (let i = 0; i < 3; i++) {
      const bx = px + 6 + i * ((T - 12) / 2) - 3;
      g.fillStyle = '#e8b6cc';
      g.fillRect(bx, py + 9, 6, T * 0.45);
      g.fillStyle = '#b06f8e';
      g.fillRect(bx + 4, py + 9, 2, T * 0.45);
    }
    if (balconySide) { g.fillStyle = 'rgba(255, 255, 255, 0.3)'; g.fillRect(px, py + 4, T, 1); }
  }

  // 湯気：床の上を、白い湯気がゆっくり流れる
  drawSteam(g, x, y, time) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    // 2026-12-24：湯気の玉を 1 枚の絵にして、マスをまたいで大きく（前は、マスの四角で切れて、床に格子の模様が出ていた）
    const im = steamPuff();
    g.save();
    g.imageSmoothingEnabled = true;
    for (let i = 0; i < 2; i++) {
      if (tileHash(x, y, 1201 + i) < 0.4) continue;
      const sx = px + T * (0.3 + 0.4 * i) + Math.sin(time * 0.4 + x * 1.3 + i * 2) * T * 0.3;
      const sy = py + T * 0.5 + Math.cos(time * 0.3 + y * 1.1 + i) * T * 0.2;
      const r = T * (0.8 + 0.5 * tileHash(y, x, 1203 + i));
      g.globalAlpha = 0.5 + 0.25 * Math.sin(time * 0.5 + x * 2.1 + y * 1.7 + i);
      g.drawImage(im, sx - r, sy - r * 0.62, r * 2, r * 1.24);
    }
    g.restore();
  }

  // 散らばった本
  drawBooks(g, x, y) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    const cols = ['#8a3b5a', '#3b5a8a', '#6a8a3b', '#a8744a'];
    for (let i = 0; i < 2; i++) {
      const bx = px + 6 + Math.floor(hash(x, y, 110 + i) * (T - 20));
      const by = py + 8 + Math.floor(hash(x, y, 120 + i) * (T - 18));
      g.fillStyle = cols[Math.floor(hash(x, y, 130 + i) * cols.length)];
      g.fillRect(bx, by, 12, 8);
      g.fillStyle = '#f3e6cf';
      g.fillRect(bx + 1, by + 1, 10, 2);
    }
  }

  // 本棚：木の枠に、色とりどりの背表紙（手前の面は棚板）
  drawShelf(g, x, y, face) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = '#4a2c1c';
    g.fillRect(px, py, T, T);
    g.fillStyle = '#6b4128';
    g.fillRect(px + 2, py + 2, T - 4, T - 4);
    const rows = face ? 3 : 2;
    const cols = ['#c2446f', '#4f6fc2', '#7fae4f', '#d4a24f', '#9c5fc2', '#e8e0d0'];
    for (let r = 0; r < rows; r++) {
      const ry = py + 4 + r * ((T - 8) / rows);
      const rh = (T - 8) / rows - 3;
      let bx = px + 4;
      let i = 0;
      while (bx < px + T - 6) {
        const bw = 3 + Math.floor(hash(x, y, 140 + r * 10 + i) * 4);
        g.fillStyle = cols[Math.floor(hash(x, y, 160 + r * 10 + i) * cols.length)];
        g.fillRect(bx, ry + (hash(x, y, 180 + i) < 0.2 ? 2 : 0), bw, rh);
        bx += bw + 1;
        i += 1;
      }
      g.fillStyle = '#3a2214';
      g.fillRect(px + 2, ry + rh, T - 4, 2);
    }
  }

  // 鉄格子：床の上に、黒い鉄の棒（向こうが見える）
  drawBars(g, x, y) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    this.drawFloor(g, x, y, false);
    g.fillStyle = '#2a2433';
    g.fillRect(px, py + 4, T, 4);
    g.fillRect(px, py + T - 8, T, 4);
    for (let i = 0; i < 5; i++) {
      const bx = px + 4 + i * ((T - 8) / 4) - 2;
      g.fillStyle = '#3a3346';
      g.fillRect(bx, py + 2, 4, T - 4);
      g.fillStyle = '#7a7090';
      g.fillRect(bx + 1, py + 2, 1, T - 4);
    }
  }

  // 湯船：桃色がかったお湯がゆらめく
  drawBathWater(g, x, y, time) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = (x + y) % 2 ? '#c76b9a' : '#b85d8c';
    g.fillRect(px, py, T, T);
    for (let i = 0; i < 2; i++) {
      const sx = px + Math.floor(hash(x, y, 60 + i) * (T - 14)) + Math.round(Math.sin(time * 1.6 + x * 0.7 + i) * 3);
      const sy = py + 10 + i * 18 + Math.floor(hash(x, y, 62 + i) * 6);
      g.globalAlpha = 0.5 + 0.25 * Math.sin(time * 2 + y + i);
      g.fillStyle = '#ffd6ec';
      g.fillRect(sx, sy, 10, 2);
      g.globalAlpha = 1;
    }
  }

  // 姫のお茶会の席：白いレースのクロスの丸テーブルに、ティーポットとカップ
  //   top（2026-12-02。遠近）：台の上面として描く（下の芝は描かず、白いクロスを敷く）
  drawTeaTable(g, x, y, time, top = false) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    const cx = px + T / 2;
    const cy = py + T * 0.55;
    g.fillStyle = top ? '#f4ecf0' : (x + y) % 2 === 0 ? MEADOW.grassA : MEADOW.grassB;
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(0, 0, 0, 0.2)';
    g.beginPath(); g.ellipse(cx, py + T * 0.88, T * 0.42, T * 0.1, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8c9d8';
    g.fillRect(cx - 3, cy, 6, T * 0.32);
    g.fillStyle = '#fff4fa';
    g.beginPath(); g.ellipse(cx, cy, T * 0.46, T * 0.24, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffb3d9';
    g.lineWidth = 2;
    g.beginPath(); g.ellipse(cx, cy + 2, T * 0.46, T * 0.24, 0, 0, Math.PI); g.stroke();
    // ティーポット
    g.fillStyle = '#ff9dcc';
    g.beginPath(); g.arc(cx - 4, cy - 8, 7, 0, Math.PI * 2); g.fill();
    g.fillRect(cx + 2, cy - 11, 7, 3);
    g.fillStyle = '#ffd36b';
    g.fillRect(cx - 5, cy - 17, 3, 3);
    // カップ
    for (const [ox, oy] of [[-T * 0.28, 2], [T * 0.28, 0], [T * 0.08, 6]]) {
      g.fillStyle = '#ffffff';
      g.fillRect(cx + ox - 4, cy + oy - 4, 8, 6);
      g.fillStyle = '#ff6fa8';
      g.fillRect(cx + ox - 4, cy + oy - 4, 8, 2);
    }
    // 湯気
    g.globalAlpha = 0.35 + 0.2 * Math.sin(time * 2 + x);
    g.fillStyle = '#ffffff';
    g.fillRect(cx - 4 + Math.sin(time * 1.5) * 2, cy - 26, 2, 6);
    g.globalAlpha = 1;
  }

  // 橋：木の板
  drawMeadowBridge(g, x, y) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = MEADOW.water;
    g.fillRect(px, py, T, T);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? MEADOW.bridge : MEADOW.bridgeDark;
      g.fillRect(px + 2, py + i * (T / 4), T - 4, T / 4 - 2);
    }
    g.fillStyle = MEADOW.bridgeRail;
    g.fillRect(px, py, 3, T);
    g.fillRect(px + T - 3, py, 3, T);
  }

  // 森：手前に地面があれば幹と丸い葉、なければ葉の茂み
  drawMeadowWall(g, x, y, face) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = MEADOW.forest;
    g.fillRect(px, py, T, T);
    const lean = Math.floor((hash(x, y, 3) - 0.5) * 8);
    if (face) {
      // 幹
      g.fillStyle = MEADOW.trunkDark;
      g.fillRect(px + T / 2 - 7 + lean, py + T * 0.55, 14, T * 0.45);
      g.fillStyle = MEADOW.trunk;
      g.fillRect(px + T / 2 - 5 + lean, py + T * 0.55, 8, T * 0.45);
    }
    // 葉：重ねた丸
    const blobs = face ? [[0.5, 0.36, 0.42], [0.3, 0.42, 0.28], [0.7, 0.42, 0.28], [0.5, 0.2, 0.26]] : [[0.3, 0.3, 0.34], [0.72, 0.36, 0.34], [0.48, 0.7, 0.36], [0.5, 0.42, 0.3]];
    blobs.forEach(([bx, by, r], i) => {
      g.fillStyle = MEADOW.canopy[Math.min(2, i === 3 ? 2 : i % 2)];
      g.beginPath();
      g.arc(px + T * bx + lean, py + T * by, T * r, 0, Math.PI * 2);
      g.fill();
    });
    // 葉の照り
    g.fillStyle = MEADOW.canopy[2];
    g.fillRect(px + T * 0.38 + lean, py + T * (face ? 0.12 : 0.22), 6, 3);
  }

  // 深い森：重なった梢を上から見たところ。まだ見ていない所は、少し暗く（霧がかかったように）
  drawDeepForest(g, x, y, unseen) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = (x + y) % 3 ? MEADOW.forest : MEADOW.forestDark;
    g.fillRect(px, py, T, T);
    const tones = ['#234a24', '#2a5a2a', '#1f4220'];
    for (let k = 0; k < 3; k++) {
      g.fillStyle = tones[Math.floor(hash(x, y, k + 80) * tones.length)];
      g.beginPath();
      g.arc(px + T * (0.2 + 0.6 * hash(x, y, k + 90)), py + T * (0.2 + 0.6 * hash(x, y, k + 95)), T * (0.28 + 0.14 * hash(x, y, k + 99)), 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#3a7536';
    g.fillRect(px + Math.floor(hash(x, y, 7) * (T - 8)), py + Math.floor(hash(x, y, 8) * (T - 6)), 5, 3);
    if (unseen) {
      g.fillStyle = 'rgba(4, 14, 6, 0.45)';
      g.fillRect(px, py, T, T);
    }
  }

  // 草むらの手前の葉先：キャラの足元を隠す（草むらの中にいるように見える）
  drawTallGrassFront(g, x, y) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    for (let i = 0; i < 7; i++) {
      const bx = px + 1 + Math.floor((i / 7) * (T - 3) + hash(x, y, i + 60) * 6);
      const h = 16 + Math.floor(hash(x, y, i + 70) * 12);
      g.fillStyle = i % 2 ? MEADOW.tallBlade : MEADOW.tall;
      g.fillRect(bx, py + T - h, 3, h);
      g.fillStyle = MEADOW.tallTip;
      g.fillRect(bx, py + T - h, 3, 3);
    }
  }

  // ドット層（gPixel）に描く。shake は BattleFx の画面の揺れ

  /** 立体（ステージ 1）の床 1 マス：鉄格子・手すりの下にも床を描く（向こうが見える） */
  /** 覚えた床の絵の印：マスとまわり 8 マスの中身（壁が崩れた などで、影が変わったら描き直す） */
  floorSig(map, x, y) {
    let h = map.tiles[y * map.w + x] * 1000 + map.deco[y * map.w + x];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const xx = x + dx, yy = y + dy;
      const v = xx < 0 || yy < 0 || xx >= map.w || yy >= map.h ? 7 : map.tiles[yy * map.w + xx] * 100 + map.deco[yy * map.w + xx];
      h = (h * 31 + v) | 0;
    }
    return h;
  }

  floor3d(g, map, x, y, time, persp3d = false, withDim = true) {
    const T = this.B.tile.size;
    const i = y * map.w + x;
    const t = map.tiles[i];
    const dk = map.deco[i];
    if (t === TILE.WALL && dk !== DECO.BARS && dk !== DECO.RAIL && !(dk === DECO.HEDGE && this._crypt)) { if (persp3d) drawWallFoot(g, map, x, y, T); return; }   // 根と蔦の帳の下は床（2026-12-10）
    const sp0 = this._crypt && map.height ? spanAt(map, x, y) : null;
    if (t === TILE.STAIRS && persp3d) drawStoneFloor(g, x, y, T);   // 遠近では、口と段を立体で（drawStairwellPersp。2026-12-15）
    else if (t === TILE.STAIRS) drawStairsDown(g, x, y, T, time);
    else if (sp0 && sp0.own === 0) drawSpanDeck(g, this.spanStyle(map), sp0, x, y, T);   // 裂け目を渡る橋の床（2026-12-10）
    else if (dk === DECO.BALCONY) drawBalconyTile(g, map, x, y, T);
    else if (dk === DECO.STEPS) drawStepsTile(g, x, y, T);
    else { drawStoneFloor(g, x, y, T); if (this._crypt && persp3d) drawCryptFloorDecor(g, map, x, y, T); }
    if (dk === DECO.STEAM) this.drawSteam(g, x, y, time);
    else if (dk === DECO.BOOKS) this.drawBooks(g, x, y);
    drawFloorOcclusion(g, map, x, y, T);
    if (!persp3d || !hasLevels(map)) drawBalconyDrop(g, map, x, y, T);   // 回廊の縁の段と影（遠近では、立体の段で）
    if (withDim && !map.visible[i]) this.dim(g, x, y, false);
  }

  /** キャラの体：オーラ・絵（透明化・残像・小さくされた主人公）・胸元の光。v.x, v.y は足もと（いまの座標） */
  drawUnitBody(g, d, v, exp, time) {
    const B = this.B;
    // 2026-12-20：捧げの泉の中・部位の祭壇の上の子は、ここでは描かない。泉・祭壇の絵（ui/worldOverlays.js。キャラの上の層）が、
    //   水に浸かった姿・寝台に乗った姿で、描き直す（ここでも描くと、二重に見える）
    if (exp && !d.unit.cloaked && exp.map?.isVisible?.(d.unit.tx, d.unit.ty)) {
      const fo = exp.fountain;
      if ((fo && fo.x === d.unit.tx && fo.y === d.unit.ty) || exp.partAltars?.some((p) => p.x === d.unit.tx && p.y === d.unit.ty)) return;
    }
    const fx = v.x;
    const fy = v.y;
    if (d.unit.fallK > 0) {   // 倒した子（2026-12-22）：横へふくらんで、白く光りながら、弾けて消える
      const k = Math.min(1, d.unit.fallK);
      const e = 1 - (1 - k) * (1 - k);
      g.save();
      g.translate(fx, fy);
      g.scale(1 + 0.3 * e, 1 + 0.16 * e);
      g.translate(-fx, -fy);
      g.globalAlpha *= 1 - e;
      v.draw(g);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha *= 0.8;
      v.draw(g);
      g.restore();
      return;
    }
    if (d.unit.kind === 'statue') drawStatuePedestal(g, fx, fy, d.unit.color);
    // 透明化しているあいだは、オーラも出さない（場所がばれないように）
    const elite = d.unit.kind === 'enemy' && d.unit.elite && !d.unit.cloaked;
    const complete = d.unit.kind === 'enemy' && !d.unit.cloaked && treeComplete(exp.save?.persistent, d.unit.speciesId);   // スキルウェブの中央まで開いた子
    if (complete) drawCompleteAura(g, fx, fy, B.tile.spriteH, time, d.unit.id, false);
    if (d.unit.kind === 'enemy' && d.unit.perfect && !d.unit.cloaked) drawPerfectAura(g, fx, fy, B.tile.spriteH, time, d.unit.id);   // 冒険者を吸収しきった完全体（2026-12-02）
    if (elite) drawEliteAura(g, fx, fy, B.tile.spriteH, time, d.unit.id, false, eliteTint(d.unit));
    // 強敵の分身：残像（ghost）は半透明
    if (d.unit.cloaked) {
      // 透明化（シーフちゃんの「ないしょの透明化」）：ほとんど見えない。空気のゆらぎだけ
      g.save();
      g.globalAlpha = 0.1 + 0.06 * Math.sin(time * 5 + d.unit.id);
      v.draw(g);
      g.restore();
    } else if (d.unit.decoyLook === 'ghost') {
      g.save();
      g.globalAlpha = 0.55 + 0.1 * Math.sin(time * 6 + d.unit.id);
      v.draw(g);
      g.restore();
    } else if (d.unit.kind === 'adventurer' && d.unit.adv?.absorb) {
      // 吸収されている冒険者（2026-12-02）：だんだん透けて、ゆらいでいく
      const ab = d.unit.adv.absorb;
      const k = Math.max(0, Math.min(1, (ab.sec ?? 0) / Math.max(0.01, ab.total ?? 1)));   // 2026-12-13：秒で進む
      g.save();
      g.globalAlpha = Math.max(0.2, 1 - 0.75 * k) * (0.85 + 0.15 * Math.sin(time * 9 + d.unit.id));
      v.draw(g);
      g.restore();
    } else if (d.unit.kind === 'hero' && this.heroShrinkK(exp) !== 1) {
      // 小さくする魔女：主人公が小さい（足元を中心に、0.6 倍）。ミルクのお姉さんのバブ度が高いと、もっと小さい（2026-12-02）
      const sc = this.heroShrinkK(exp);
      g.save();
      g.translate(fx, fy);
      g.scale(sc, sc);
      g.translate(-fx, -fy);
      v.draw(g);
      g.restore();
    } else v.draw(g);
    // お腹のドレインスライム（2026-12-02）：主人公のお腹に、育っていくゼリー（小さくされていれば、いっしょに小さく）
    if (d.unit.kind === 'hero') {
      const sl = exp.save?.currentRun?.drainSlime;
      if (sl && !sl.burst) {
        g.save();
        const sc = this.heroShrinkK(exp);
        if (sc !== 1) { g.translate(fx, fy); g.scale(sc, sc); g.translate(-fx, -fy); }
        drawBellySlime(g, fx, fy, sl, time);
        g.restore();
      }
      const run0 = exp.save?.currentRun;
      const lm = run0?.statueMark && run0.statueMark.floor === run0.floor ? run0.statueMark.n : 0;
      if (lm > 0) drawLipMarks(g, fx, fy, lm, time);   // 口づけの像の痕（2026-12-02）
    }
    if (d.unit.kind === 'enemy' && !d.unit.cloaked) drawGirlGlow(g, d.unit, fx, fy, exp.save?.currentRun, time, B);   // 胸元の金庫 など
    if (elite) drawEliteAura(g, fx, fy, B.tile.spriteH, time, d.unit.id, true, eliteTint(d.unit));
    if (complete) drawCompleteAura(g, fx, fy, B.tile.spriteH, time, d.unit.id, true);

  }

  /**
   * 遠近の見下ろし（2026-12-02。ui/perspective.js・balance.render.persp）：ステージ 1・拠点。
   *   床は、真上から裏の絵に描いてから、遠近で 1 行ずつ貼る。壁は高さのある箱、キャラは立てた絵（奥ほど小さい）
   */
  drawPersp(g, exp, shake) {
    const B = this.B;
    const T = B.tile.size;
    const PC = B.render.persp;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const map = exp.map;
    const camX = Math.round(exp.camera.x + shake.x);
    const camY = Math.round(exp.camera.y + shake.y);
    // 2026-12-03：マスの絵（床・壁・段）は、キャラの足もとの座標から半マス南へ（キャラはマスの南のふちが足もと → マスの真ん中に立つ）
    //   camYt：マスの絵のカメラ。キャラ・演出は camY のまま
    const camYt = camY - Math.round(T / 2);
    persp.tileShift = Math.round(T / 2);
    const cam = { x: camX, y: camYt };
    // 2026-12-10：マスの角 (X, Y) → 画面（床の高さ lift）。予告のマス（ui/intentBadges.js）を、実際のマップのマスに合わせて描く
    //   （前は、キャラの足もとから平らに T ずつずらしていて、遠近の奥・手前でマスとずれていた）
    this.tileCorner = (X, Y, lift = 0) => viewZoom.liftedAt(X * T - camX, Y * T - camY, lift);
    this.tileLift = (x, y) => (map.height ? liftAt(map, x, y, PC) : 0);
    const p = exp.progress();
    const time = performance.now() / 1000;
    const WH = (map.stageId === 'dungeon' && !map.look ? PC.dungeonWallH : null) ?? PC.wallH ?? 110;   // 2026-12-15：地下迷宮の壁は、人より高く（PC.dungeonWallH）
    const meadow = map.stageId === 'meadow' || map.look === 'camp';   // 草原（2026-12-02。ui/meadow3d.js）：木・生け垣・草むら・川。拠点の野営地も（2026-12-06）
    const city = map.dcfg?.layout === 'district';   // 繁華街（2026-12-02。ui/district3d.js）：建物・家具
    const cityT = city ? map.terrain : null;
    const outdoorCity = city && !districtIndoor(cityT);
    this._cityMap = outdoorCity ? map : null;   // 屋上の手すり（ui/street3d.drawRoofTile）
    if (city && isAcademy(cityT)) academyFrame(map, map.district ?? null);   // サキュバス学園（2026-12-19。ui/academy3d.js）：となりのマス・部屋の種類を見て描く
    this._fountain = city ? exp.district?.info?.fountain ?? null : null;   // 広場の噴水（立体。ui/street3d.drawFountainPersp）
    const mansion = map.dcfg?.layout === 'mansion' && Boolean(exp.mansion);   // 夢見の屋敷（2026-12-02。ui/mansion3d.js）
    const brothel = map.dcfg?.layout === 'brothel';   // 淫魔城（2026-12-05。もとは大娼館。ui/brothel3d.js）：石の壁・魔鏡・寝室の扉
    const grand = exp.brothel?.grandMirror ?? null;
    const garden = brothel && exp.brothelVariant?.id === 'gate';
    this._crypt = !meadow && !city && !mansion && !brothel && map.stageId !== 'castle';   // ステージ 1 の地下迷宮の飾り（2026-12-08。ui/crypt3d.js）   // 城門前（2026-12-06）：外。黒で埋めず、夜空と芝
    // 天候・時刻・光（2026-12-24。data/atmosphere.js・ui/atmosphere.js）：マップと階で決まる。表に無いマップは null（前の明かりのまま）
    const A = this._atmos = atmosFrame(map, exp.save?.currentRun?.floor ?? 1);
    setBreeze((this.cellarK ?? 0) >= 0.5 ? 0.1 : A?.indoor ? 0.2 : A?.wind);   // 髪の揺れ（2026-12-25。ui/spriteLife.js）：風のある所ほど大きい。地下・屋内は少しだけ
    const openAir = Boolean(A?.outdoor);
    const skyOn = openAir && (meadow || garden || outdoorCity);   // 空の見えるマップ（屋敷の中庭は、空は見えない）
    this._softDim = Boolean(A);   // 見えていない所の暗さは、あとでまとめて、なめらかに（drawFloorAtmos）
    this._real = this._crypt || (meadow && map.stageId === 'meadow') || (map.dcfg?.layout === 'district' && map.stageId === 'district') || (mansion && map.mansionLook) || (brothel && map.castleLook) ? realismOf(map) : null;   // 2026-12-18：ステージ 5（淫魔城）も   // 2026-12-18：ステージ 4（屋敷）も   // 2026-12-18：ステージ 3（繁華街）も   // 2026-12-18：ステージ 2（草原）も（地形ごと。水たまり・木漏れ月・地下の水）   // マップの作りこみ（2026-12-17。ui/dungeonRealism.js）：段の面の石積み・水たまり・光の差しこみ・古い鏡
    this._castle = brothel ? exp.brothel?.castle ?? null : null;   // 淫魔城の部屋（2026-12-05。ui/castleView.js）
    this._castleMap = map;
    this.castleLevelFrame(exp, map, brothel);   // 吹き抜け・落とし穴（2026-12-05）
    this.overlays = [];
    this.heroSpot = null;
    this.advOverlays = [];
    // カメラ：主人公の足もとを見る
    const hr = exp.hero ? exp.hero.renderTile(p) : { x: map.w / 2, y: map.h / 2 };
    // 2026-12-02：地下室・下り階段では、カメラも下りる（なめらかに）。cellar：地下室の見え方（上の階を透かす）
    const heroLift = exp.hero && map.height ? liftAt(map, exp.hero.tx, exp.hero.ty, PC) : 0;
    // 2026-12-18：高い塔・空中回廊の上（2 段より高い所）でも、見る先がついて上がる（前は、塔の上の主人公が画面の上の端で切れていた）。1 段の台はそのまま
    const RHc = map.height ? levelH(map, PC) : 0;
    const camLiftWant = heroLift < 0 || map.castleHalls ? heroLift : heroLift > RHc * 1.01 ? heroLift - RHc : 0;   // 淫魔城の大階段（2026-12-05）：上るときも、カメラがついて上がる
    this.camLift = this.camLift == null || this.camLiftMap !== map ? camLiftWant : this.camLift + (camLiftWant - this.camLift) * 0.12;
    this.camLiftMap = map;
    const cellar = exp.hero && map.height && !map.castleHalls ? map.heightAt(exp.hero.tx, exp.hero.ty) <= (this.B.relief?.basement?.viewAt ?? -2) : false;
    this.cellarK = (this.cellarK ?? 0) + ((cellar ? 1 : 0) - (this.cellarK ?? 0)) * 0.15;
    // 見る先を、沈んだ足もとが映る位置へ（カメラの高さは変えない。演出の位置 combat.body と同じ「高さ → 北への量」で）
    // 2026-12-03：地下室では、カメラを近く・低く（閉じこめられた感じ）。奥もあまり見えない。cellarK でなめらかに
    const CV = this.B.relief?.basement?.view;
    const ck = CV ? this.cellarK : 0;
    const mix = (k, d) => (PC[k] ?? d) + ((CV?.[k] ?? PC[k] ?? d) - (PC[k] ?? d)) * ck;
    const PCv = ck > 0.01 ? { ...PC, height: mix('height', 300), dist: mix('dist', 380), focal: mix('focal', 700), ahead: Math.round(mix('ahead', 12)), targetY: mix('targetY', 0.66) } : PC;
    persp.setup(PCv, lw, lh, hr.x * T + T / 2 - camX, hr.y * T + T * 0.6 - camY, T);
    // 下りた床へ：前は、カメラの高さは変えずに見る先を北へずらしていた。地下室の中（ck）では、カメラごと床まで下りる（近くなる）
    const liftK = map.castleHalls || this.camLift > 0 ? 1 : ck;   // 2026-12-18：高い所では、カメラごと上がる（見る先だけ上げると、主人公がカメラに近づいて大きく映った）   // 淫魔城の大階段（2026-12-05）：カメラごと、段の高さへ上がる・下がる
    if (Math.abs(this.camLift) > 0.5) persp.setup(PCv, lw, lh, hr.x * T + T / 2 - camX, hr.y * T + T * 0.6 - camY - ((1 - liftK) * this.camLift) / Math.max(0.2, persp.heightK()), T, liftK * this.camLift);
    this.heroPos = hr;   // 主人公のいる行・列（手前の木を透かす）
    this._heroBox = null;   // 主人公の姿の窓（主人公を描くときに決まる。heroWindowDraw）
    persp.on = true;
    const bd0 = persp.bounds(T);
    const bd = { x0: Math.floor(bd0.x0), y0: Math.floor(bd0.y0), x1: Math.ceil(bd0.x1), y1: Math.ceil(bd0.y1) };   // 整数に（マスの継ぎ目に、すき間が出ないように）
    const out = meadow || outdoorCity ? 3 : 0;   // 草原・外の街区は、マップの外にも森・建物を描く
    const xa = Math.max(-out, Math.floor((bd.x0 + camX) / T));
    const xb = Math.min(map.w - 1 + out, Math.floor((bd.x1 + camX) / T));
    const ya = Math.max(-out, Math.floor((bd.y0 + camYt) / T));
    const yb = Math.min(map.h - 1 + out, Math.floor((bd.y1 + camYt) / T));
    // 1. 床（裏の絵に、真上から）
    this.floorCanvas ??= document.createElement('canvas');
    const fc = this.floorCanvas;
    const fw = Math.ceil(bd.x1 - bd.x0);
    const fh = Math.ceil(bd.y1 - bd.y0);
    // 2026-12-14：引いていくあいだ、毎コマ少しずつ大きくなって、そのたびに作り直していた（止まる）。128 px きざみで広げる
    if (fc.width < fw || fc.height < fh) { fc.width = Math.max(fc.width, Math.ceil(fw / 128) * 128); fc.height = Math.max(fc.height, Math.ceil(fh / 128) * 128); }
    const gf = fc.getContext('2d');
    gf.setTransform(1, 0, 0, 1, 0, 0);
    gf.imageSmoothingEnabled = false;
    const fogRgb = skyOn ? (meadow ? [22, 40, 34] : garden ? [17, 34, 26] : [22, 16, 40]) : [0, 0, 0];   // まだ見ていない地面（2026-12-24：外は、黒く抜かず、暗い地面に）
    gf.fillStyle = `rgb(${fogRgb.join(',')})`;
    gf.fillRect(0, 0, fc.width, fc.height);
    gf.setTransform(1, 0, 0, 1, -(bd.x0 + camX), -(bd.y0 + camYt));
    if (skyOn && city) fogTown(gf, isEast(cityT) ? 'old' : isAcademy(cityT) ? 'campus' : 'city', bd.x0 + camX, bd.y0 + camYt, bd.x1 - bd.x0, bd.y1 - bd.y0);   // まだ見ていない街並み（2026-12-24）：屋根の並びが、もやの中にうっすら
    if (garden) gardenFogFill(gf, bd, camX, camYt, T);   // 2026-12-08：城門前の暗い芝は、模様で 1 回に（前は 1 マスずつ 7 回。毎コマ 2500 回ほど塗っていた）
    for (let y = ya; y <= yb; y++) {
      for (let x = xa; x <= xb; x++) {
        if (mansion) {
          const i = y * map.w + x;
          if (!map.explored[i]) continue;
          const t = map.tiles[i];
          const dk = map.deco[i];
          if (map.under && map.height?.[i] < 0 && (t !== TILE.WALL || dk === DECO.WATER)) { drawStoneFloor(gf, x, y, T); if (!map.visible[i]) this.dim(gf, x, y, false); continue; }   // 2026-12-18：屋敷の地下は石の床（部屋の床の絵ではなく。水は水面の絵が上に）
          if (t === TILE.WALL && dk === DECO.WATER) { (bathRoomAt(exp, x, y) ? drawBathPool : drawPoolTile)(gf, map, x, y, T, time, { dim: !A && !map.visible[i] }); continue; }   // 湯船：一段低い水面（大浴場は薔薇の湯。2026-12-03）
          this.mansionFloorTile(gf, map, exp, x, y, t, dk, time);   // 2026-12-04：動かない床は、覚えた絵を貼る（軽くする）
          if (!map.visible[i]) this.dim(gf, x, y, false);
          continue;
        }
        if (city) {
          const inside = x >= 0 && y >= 0 && x < map.w && y < map.h;
          const i = y * map.w + x;
          if (!inside || !map.explored[i]) continue;
          const dk = map.deco[i];
          if (map.tiles[i] === TILE.WALL && dk !== DECO.FOUNTAIN) {   // 家具の下（真上からの絵）
            if (eastStill(cityT, dk) || academyStill(cityT, dk)) {   // 東洋の町（2026-12-15）・サキュバス学園（2026-12-19）：瓦の屋根・置き物の下は動かない。覚えた絵を貼る（前は毎フレーム、屋根ごとに色の帯を 4 つ作って描いていた）
              const e = this.tileSlot(map, 'w' + i, dk, x, y, (cg) => drawDistrictWall(cg, T, x, y, dk, false, cityT, 0));
              if (e) { gf.drawImage(e.img, e.sx, e.sy, T, T, x * T, y * T, T, T); continue; }
            }
            drawDistrictWall(gf, T, x, y, dk, false, cityT, time);
            continue;
          }
          // 2026-12-08：動かない床（道・歩道・広場・土）は、覚えた絵を貼る（ui/street3d.js の作りこんだ道。前は毎フレーム描いていた）
          const st = false;   // 出口（TILE.STAIRS）の口と段は、遠近で立体に（stairwellRow。2026-12-15）。床はふつうの道の絵
          if (!st && !CITY_ANIM.has(dk)) {
            const info = exp.district?.info ?? null;
            const paint = (cg) => { if (!drawStreetTile(cg, map, T, x, y, dk, cityT, info)) drawDistrictFloor(cg, T, x, y, dk, cityT, false, 0); };
            const e = this.tileSlot(map, 's' + i, dk, x, y, paint);
            if (e) gf.drawImage(e.img, e.sx, e.sy, T, T, x * T, y * T, T, T);
            else paint(gf);
          } else drawDistrictFloor(gf, T, x, y, dk, cityT, st, time);
          if (!map.visible[i]) this.dim(gf, x, y, 'city');
          continue;
        }
        if (meadow) {
          drawMeadowGround(gf, map, x, y, T, time, this._softDim);
          continue;
        }
        const i = y * map.w + x;
        if (garden && !map.explored[i]) continue;   // 城門前：まだ見ていない所は、暗い芝（黒くしない）。2026-12-08：先に模様で一度に塗ってある（gardenFogFill）
        if (!map.explored[i]) continue;
        if (brothel) {
          if (map.under && map.height?.[i] < 0 && (map.tiles[i] !== TILE.WALL || map.deco[i] === DECO.WATER)) { drawStoneFloor(gf, x, y, T); if (!map.visible[i]) this.dim(gf, x, y, false); continue; }   // 2026-12-18：城の地下は石の床
          if (map.tiles[i] === TILE.WALL) {
            if (map.deco[i] === DECO.VOID) { drawVoidTile(gf, map, x, y, T, time, { dim: !A && !map.visible[i] }); continue; }   // 下の階は、あとで遠近で（castleVoidPersp）   // 上の階の吹き抜け（2026-12-05）
            if (map.deco[i] === DECO.WATER) { drawPoolTile(gf, map, x, y, T, time, { dim: !A && !map.visible[i] }); continue; }   // 淫魔の浴場の湯船（2026-12-05）
            if (!castlePropAt(map, x, y)) { drawWallFoot(gf, map, x, y, T, WALL_FOOT.brothel); continue; }   // 置き物の下の床は描く
          }
          // 2026-12-04：動かない床は、覚えた絵を貼る（屋敷と同じ tileSlot。前は毎フレーム描き直していた）
          const e = this.tileSlot(map, 'b' + i, this.floorSig(map, x, y), x, y, (cg) => { this.drawBrothelFloor(cg, x, y, false); drawFloorOcclusion(cg, map, x, y, T); });   // 出口の上り階段は、遠近で立体に（stairsUpRow。2026-12-15）
          if (e) gf.drawImage(e.img, e.sx, e.sy, T, T, x * T, y * T, T, T);
          else { this.drawBrothelFloor(gf, x, y, false); drawFloorOcclusion(gf, map, x, y, T); }
          if (this._castle) drawCastleFloorAnim(gf, T, this._castle, map, x, y, time);   // 胎内の脈・搾りの台・金貨
          if (!map.visible[i]) this.dim(gf, x, y, false);
          continue;
        }
        if (map.tiles[i] === TILE.WALL && map.deco[i] === DECO.WATER && map.height && map.height[i] < 0) continue;   // 地下の水路・水槽（2026-12-18）：地下の高さで、段といっしょに（levelCell2D）
        if (map.tiles[i] === TILE.WALL && map.deco[i] === DECO.WATER) { drawPoolTile(gf, map, x, y, T, time, { dim: !A && !map.visible[i] }); continue; }
        // 2026-12-04：動かない床（敷石・回廊・段の影）は、覚えた絵を貼る。下り階段（光がゆれる）・湯気・壁の下は、これまでどおり毎フレーム
        const t0 = map.tiles[i];
        const d0 = map.deco[i];
        const still = t0 !== TILE.STAIRS && t0 !== TILE.WALL && d0 !== DECO.STEAM;
        const e = still ? this.tileSlot(map, 'd' + i, this.floorSig(map, x, y), x, y, (cg) => {
          this.floor3d(cg, map, x, y, time, true, false);
          if (hasLevels(map)) { shadeUnder(cg, map, x, y, T); levelShade(cg, map, x, y, T); }
        }) : null;
        if (e) {
          gf.drawImage(e.img, e.sx, e.sy, T, T, x * T, y * T, T, T);
          if (!map.visible[i]) this.dim(gf, x, y, false);
          continue;
        }
        this.floor3d(gf, map, x, y, time, true);
        if (hasLevels(map)) { shadeUnder(gf, map, x, y, T); levelShade(gf, map, x, y, T); }   // 高い所・段の下（上は立体で）・となりの高い所の影（2026-12-03）
      }
    }
    // 影（太陽・月の向き）・雲の影・木漏れ・見えていない所の暗さ（2026-12-24）。灯りの光だまりは、この上に
    if (A) drawFloorAtmos(gf, A, { map, xa, xb, ya, yb, T, time, fog: fogRgb, outdoor: openAir && (this.cellarK ?? 0) < 0.5, solid: solidOf(map, { treeAt: meadow ? treeAt : null, furnOf: city ? furnOf : null }), orb: this._orb, scaleAt: (wy) => persp.scaleAtY(wy - camYt), cx: persp.tx + camX, sx: persp.SX, shade: meadow ? (i) => (map.tiles[i] === TILE.WALL && treeAt(map, i % map.w, Math.floor(i / map.w)) ? 0.5 : 0) : null });
    // 窓の光（2026-12-24。ui/windowLight.js）：北の壁の窓から、窓の形の光が床に落ちる
    const winL = this._wins = A && !A.outdoor && !meadow && (this.cellarK ?? 0) < 0.5 ? windowsOf(map, exp, { T, WH: city ? PC.cityWallH ?? 236 : mansion ? PC.mansionWallH ?? 184 : PC.brothelWallH ?? 184, mirrored: this._real ? (x, y) => mirrorAt(map, this._real, T, x, y) : null }) : null;
    if (winL) drawWindowPools(gf, map, A, winL, { T, xa, xb, ya, yb, time });
    const winRow = (y) => { if (winL?.rows.has(y)) drawWindowRow(g, map, A, winL, y, { T, P: persp, camX, camY: camYt, time, alphaOf: (i) => { fxWall(i, y); return wallA(i); } }); glFx(); };
    if (!meadow && !city && !mansion) drawTorchPools(gf, map, xa, xb, ya, yb, T, time);
    if (this._crypt) drawCryptPools(gf, map, xa, xb, ya, yb, T, time);   // 窪みのろうそく・水晶・扉の下の光（2026-12-08）
    if (this._real && (this.cellarK ?? 0) < 0.5) { drawPuddleFloor(gf, map, this._real, T, xa, xb, ya, yb); drawShaftPools(gf, map, this._real, T, xa, xb, ya, yb, time); }   // 水たまりのぬれ・光だまり（2026-12-17）
    if ((meadow || city || brothel) && hasLevels(map)) {   // 高台・段の下（上は立体で。2026-12-02）
      for (let y = Math.max(0, ya); y <= Math.min(map.h - 1, yb); y++) for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) { shadeUnder(gf, map, x, y, T); if (map.explored[y * map.w + x]) levelShade(gf, map, x, y, T); }
    }
    if (city) drawDistrictUnder(gf, exp, T, time);   // スポットライト・賭けのイベントの印
    drawAuraZones(gf, exp, T, time);
    drawEventZones(gf, exp, T, time);
    drawSafeRoom(gf, exp, T, time);
    drawSpills(gf, exp, T, time, 'ground', { xa, xb, ya, yb, skip: hasLevels(map) ? (sp) => liftAt(map, sp.x, sp.y, PC) !== 0 : null });   // こぼれ：床の水たまりだけ（本体は、立つものとして行ごとに）。画面の外は描かない（2026-12-08）。高さのある床（地下室・窪地・高台）の水たまりは、その床の高さで行ごとに（2026-12-17：前は、高さ 0 の床に描いて、地下室では上に浮いて見えた）
    drawSenseInvite(gf, exp, T, time);
    {
      const liftG = hasLevels(map) ? (x, y) => liftAt(map, x, y, this.B.render.persp) : null;   // 高い床の上の印は、宙の層で（2026-12-03）
      drawKisses(gf, exp, T, time, 'ground', flatPlace, liftG);   // 投げキッス・弾：床には落ちる先の印だけ（飛んでいるものは、あとで宙に）
      drawShots(gf, exp, T, time, 'ground', flatPlace, liftG);
    }
    g.save();
    if (viewZoom.k !== 1) { g.translate(viewZoom.cx, viewZoom.cy); g.scale(viewZoom.k, viewZoom.k); g.translate(-viewZoom.cx, -viewZoom.cy); }
    g.imageSmoothingEnabled = true;
    const hzY = Math.max(0, persp.ground(persp.tx, persp.ty - persp.far * T).y);   // 地平（床の奥の端）の画面の高さ
    // 床の終わりの色（2026-12-24）：外は、その時刻のもや。中は、奥の闇。奥の数行の壁・木・建物は、この色へ溶ける
    const fogC = (c) => c.map((v, n) => (v + ([4, 0, 8][n] - v) * (this.cellarK ?? 0)) / 255);   // 地下にいるときは、闇へ
    const farRgb = skyOn ? hazeRgb(A) : meadow || garden ? [106, 60, 110] : city ? [6, 0, 14] : mansion || brothel ? [10, 2, 10] : [4, 1, 10];
    let orb = null;
    if (!skyOn) this._orb = null;
    if (skyOn) {
      // 外のマップ（2026-12-24）：時刻と天候の空・遠くの景色・地平のもや（前は、草原と城門前のほかは、黒だった）
      orb = drawSky(g, A, lw, hzY, camX, time, { silhouette: !garden });
      if (garden) drawCastleSilhouette(g, lw, hzY, camX, time);
      persp.projectGround(g, fc, bd.x0, bd.y0, 1, lw, lh, { fade: null });
      drawHaze(g, A, lw, lh, hzY);
      this._orb = orb;   // 次のコマの水面の光の道（ui/atmosphere.js の waterLight）
    } else if (meadow || garden) {
      // 草原（2026-12-02）・城門前（2026-12-06）：奥を黒で埋めない。夜空・遠い森・地平のもや（城門前は、見上げる城の影も）
      const top = persp.ground(persp.tx, persp.ty - persp.far * T).y;
      drawMeadowSky(g, lw, top, camX, time);
      if (garden) drawCastleSilhouette(g, lw, top, camX, time);
      persp.projectGround(g, fc, bd.x0, bd.y0, 1, lw, lh, { fade: null });
      const hz = Math.max(0, top);
      const mist = g.createLinearGradient(0, hz, 0, hz + (lh - hz) * 0.4);
      mist.addColorStop(0, 'rgba(106,60,110,0.75)');
      mist.addColorStop(1, 'rgba(106,60,110,0)');
      g.fillStyle = mist;
      g.fillRect(0, hz, lw, (lh - hz) * 0.4);
    } else persp.projectGround(g, fc, bd.x0, bd.y0, 1, lw, lh, { fade: `rgba(${farRgb.join(',')},1)` });
    g.imageSmoothingEnabled = false;
    if (this.cellarK > 0.02) {   // 地下室にいる：上の階の床を、暗く沈める（地下室の床は、あとで上に描く）
      g.fillStyle = `rgba(4,0,8,${(0.85 * this.cellarK).toFixed(3)})`;
      g.fillRect(-lw, -lh, lw * 3, lh * 3);
    }

    if (A && (this.cellarK ?? 0) < 0.5) drawGroundMist(g, A, { P: persp, hero: hr, camX, camY: camYt, T, time });   // 低い霧・湯気（キャラの下）

    if (brothel) this.castleVoidPersp(g, exp, map, xa, xb, ya, yb, camX, camY, camYt, p, time);   // 淫魔城の上の階：吹き抜けから、下の階（2026-12-05 作り直し 2）
    if (brothel) this.castleSkylightPersp(g, exp, map, xa, xb, ya, yb, camX, camYt, time);   // 淫魔城の下の階：吹き抜けから落ちる光（2026-12-08）

    // 2. キャラを、足もとの行ごとに
    const rows = new Map();
    this._drawn = [];   // このコマで描いたキャラ（奥 → 手前。主人公の輪郭。2026-12-22）
    for (const u of this.drawnUnits(exp)) {
      const seen = (u.kind !== 'enemy' && u.kind !== 'adventurer') || map.isVisible(u.tx, u.ty) || map.isVisible(u.fromX, u.fromY);
      if (!seen) continue;
      const r = u.renderTile(p);
      const feet = tileFeet(r.x, r.y, T);
      const row = depthRow(feet.y, T);
      if (row < ya - 1 || row > yb + 1) continue;
      if (!rows.has(row)) rows.set(row, []);
      rows.get(row).push({ unit: u, feet });
    }
    if (openAir && (this.cellarK ?? 0) < 0.5) {   // キャラの長い影（日・月の向き。2026-12-24）
      const sh = [];
      for (const list of rows.values()) for (const d of list) {
        if (d.unit.kind === 'prop') continue;
        const hf = map.height ? liftAt(map, d.unit.tx, d.unit.ty, PC) : 0;
        if (hf === 0) sh.push({ fx: d.feet.x - camX, fy: d.feet.y - camY, h: 0 });
      }
      drawUnitShadows(g, A, sh, persp, T);
    }
    // 手前の壁（2026-12-24。ui/wallMelt.js）：壁・木・建物は不透明のまま描き、主人公・女の子の姿のまわりの楕円の中だけを、点ごとに溶かす。
    //   前は、壁のマスごとに薄くしていた（となりのマスとの境目が四角く切れ、画面の端まで続く手前の壁や木が、行ごと透けていた）
    const cellarK = this.cellarK ?? 0;
    // 2026-12-06：遠くの端の数行は、立つもの（壁・木・建物・キャラ・飾り）を薄く。描くはんいの端で、一気に現れないように（奥から霞の中に浮かぶ）
    //   見る先から奥へ何マスか（主人公の歩きに合わせて、なめらかに変わる）。端（far）で 0、端から farFade 行手前で 1
    // 2026-12-24：GPU で描く壁は、薄くせずに、もやの色へ溶かす（farFog。薄いと、向こうの空が透けて、床がそこで終わって見えた）。消えるのは、いちばん端の 1 行だけ（farCut）
    const FF = PC.farFade ?? 3;
    const endOf = (y) => persp.far + 0.5 - (persp.ty - (y * T + T / 2 - camYt)) / T;   // 描くはんいの端まで、何行か
    const farFade = (y) => Math.max(0, Math.min(1, endOf(y) / FF));
    const farCut = (y) => Math.max(0, Math.min(1, endOf(y)));
    const farFog = (y) => 1 - Math.max(0, Math.min(1, (endOf(y) - 0.6) / (FF + 0.6)));
    this._farFade = farFade;
    this._farFog = farFog;
    this._farCut = farCut;
    /** 薄い壁か（すぐ裏の 1〜2 行に床がある・本棚の列）：主人公のすぐ奥では、向こうの床が見えるように、半分溶ける */
    const kindOf = (i) => {
      if (map.tiles[i] !== TILE.WALL) return 0;
      const y = Math.floor(i / map.w);
      return map.deco[i] === DECO.SHELF || (y > 0 && map.tiles[i - map.w] !== TILE.WALL) || (y > 1 && map.tiles[i - map.w * 2] !== TILE.WALL) ? THIN : 0;
    };
    const topK = 0.55;   // 2D で描く壁の、濃さを決める点の高さ（壁の高さの割合）
    // 2026-12-17：地下室・下りる階段のとなりの壁（上の階の高さ）：地下室にいても消さない（前は、階段の両脇の壁が消えて、まわりが真っ暗だった）
    const cellarRim = (i) => {
      if (!map.height || map.tiles[i] !== TILE.WALL) return false;
      const x = i % map.w;
      const y = Math.floor(i / map.w);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
        const k = ny * map.w + nx;
        if (map.tiles[k] === TILE.WALL) continue;
        if (map.height[k] < 0 || (stairAt(map, nx, ny)?.bot ?? 0) < 0) return true;
      }
      return false;
    };
    const cellarA = (i) => (cellarK > 0.02 && !(map.height && map.height[i] < 0) && !cellarRim(i) ? Math.max(0, 1 - cellarK) : 1);   // 地下室：上の階の壁は透ける（2026-12-02。下りきると見えない）。地下室・階段のまわりの壁は残す（2026-12-17）
    let glOn = false;   // 壁を GPU で描くか（glSceneBegin のあとで決まる）
    const wallHs = mansion ? PC.mansionWallH ?? 184 : brothel ? PC.brothelWallH ?? 184 : city ? (PC.cityWallH ?? 128) * (outdoorCity ? 1 : 0.85) : WH;
    // 濃さは、描き方ごとに 3 つ（2026-12-24）
    //   solidA：2D で描く背の高い物（肖像画の壁・鏡・本棚・蔦の帳・フェンス）。穴の濃さを、その物のまん中で 1 回だけ見る
    //   propA：2D で描く置き物（椅子・燭台・像…）。主人公・女の子の体にかかるときだけ
    //   wallA：GPU で描く壁・木・建物・箱。穴は、シェーダーが点ごとに溶かす（glFx で、行と種類を先に決める）
    const solidA = (i, H = wallHs) => {
      const x = i % map.w, y = Math.floor(i / map.w);
      const q = persp.ground((x + 0.5) * T - camX, (y + 1) * T - camYt, H * topK);
      return cellarA(i) * farFade(y) * (q.z > 1 ? meltAt(q.x, q.y, y, kindOf(i)) : 1);
    };
    const propA = (i) => {
      const x = i % map.w, y = Math.floor(i / map.w);
      const a = persp.ground((x + 0.5) * T - camX, (y + 0.7) * T - camYt, 26);
      const b = persp.ground((x + 0.5) * T - camX, (y + 0.7) * T - camYt, 62);
      return cellarA(i) * farFade(y) * (a.z > 1 && !MELT_PROPS.has(map.deco[i]) ? Math.min(meltAt(a.x, a.y, y, 1), meltAt(b.x, b.y, y, 1)) : 1);
    };
    const flatA = (i) => {   // WebGL が無いとき：その壁・木が主人公にかかっていたら、丸ごと薄く（点ごとには溶かせない）
      const x = i % map.w, y = Math.floor(i / map.w);
      const q = persp.ground((x + 0.5) * T - camX, (y + 1) * T - camYt, 0), top = persp.ground((x + 0.5) * T - camX, (y + 1) * T - camYt, wallHs);
      const hw = T * (meadow ? 1.1 : 0.5) * q.s;
      return cellarA(i) * farFade(y) * (q.z > 1 ? meltNear([q.x - hw, top.y, q.x + hw, q.y], y, kindOf(i)) : 1);
    };
    const wallA = (i) => (glOn ? cellarA(i) * farCut(Math.floor(i / map.w)) : flatA(i));
    const fxWall = (i, y) => glFx(y, kindOf(i), farFog(y));
    const fxLow = (y) => glFx(y, 1, farFog(y));
    const AL = this._alphas = { wallA, solidA, propA, fxWall, fxLow, kindOf };   // 行ごとの描き方（meadowRowPersp・cityRowPersp）でも使う

    // 2026-12-17：水たまりの映りこみ（ui/dungeonRealism.js）：床を貼ったあと、壁・キャラの前に。映る子の一覧は、壁の鏡でも使う
    const realUnits = [];
    const RL = this._real;
    const RLunder = cellarK >= 0.5;   // 2026-12-18：主人公が地下にいる：地下の水・光だけ（地上の鏡・光の柱は見えない）
    const RHr = levelH(map, PC);
    if (RL) {
      for (const u of exp.units) {
        if (u.kind === 'prop' || u.cloaked) continue;
        if ((u.kind === 'enemy' || u.kind === 'adventurer') && !map.isVisible(u.tx, u.ty)) continue;
        const hf = map.height ? liftAt(map, u.tx, u.ty, PC) : 0;
        if (RLunder ? hf >= 0 : hf < 0) continue;
        const r = u.renderTile(p);
        const feet = tileFeet(r.x, r.y, T);
        const fx = feet.x - camX;
        const fy = feet.y - camY;
        const q = persp.ground(fx, fy, hf);
        if (q.z != null && q.z <= 1) continue;
        realUnits.push({ unit: u, v: this.viewFor(u), q, fx, fy, hf });
      }
      drawPuddleReflections(g, { map, look: RL, P: persp, T, RH: RHr, camX, camY, camYt, time, WH, units: realUnits, under: RLunder, fade: farFade, treeAt: meadow ? treeAt : null });   // 草原の水たまりには、木の影も（2026-12-18）
    }
    const mirrorOn = (x, y, i, dim) => {
      const m = RL && !RLunder ? mirrorAt(map, RL, T, x, y) : null;
      if (!m) return;
      glFlush();
      drawMirrorPersp(g, { P: persp, T, camX, camYt, time, units: realUnits, alpha: solidA(i), dim }, m);
    };
    this._mirrorOn = mirrorOn;   // 2026-12-18：繁華街の店の中（クラブ・酒場・カジノ）の壁の鏡も（cityRowPersp）

    // 3. 奥の行から手前の行へ：壁（カメラから遠い列から）→ キャラ
    // 2026-12-04：ダンジョン・大娼館の壁は GPU にためて描く（ui/glScene.js）。2D で何か描く行の前でだけ、ためた壁を画面へ貼る（glFlush）
    const glWalls = glOn = Boolean(persp.useGL && !persp.glWallsOff && glSceneBegin(g, lw, lh));   // glWallsOff：確かめ用（壁だけ 2D で。2026-12-08）
    meltBegin(this.meltHoles(map, rows, camX, camY), { gpu: glWalls, fog: { rgb: fogC(farRgb), top: fogC(skyOn ? hazeRgb(A, A.sky[1]) : farRgb), up: fogC(skyOn ? hazeRgb(A, A.sky[0]) : farRgb), y0: hzY + 6, y1: (hzY + 6) * 0.55 } });   // 穴ともやの色（2026-12-24）
    const gm = glWalls ? glLazy2D(g) : g;   // 2D で描くときに、ためた面を自動で先に貼る（段・置き物・キャラ）   // 屋敷：2D の置き物・キャラを描くときに、ためた壁を自動で先に貼る
    // 2026-12-19：ダンジョン・大娼館も、キャラ・雫・シャンデリア・地下の橋は、包んだ画面（gm）へ描く。
    //   前は、それらのある行ごとに、重なっていなくても貼っていた（1 コマ 4〜5 回）。いまは、ためた壁が重なるときだけ（キャラは unitBox）。
    //   確かめ用の eager（前の描き方）では、包みが、触れただけで貼る
    const glFlush = () => { if (glWalls) glSceneFlush(g); };
    const lmOn = Boolean(map.landmarks?.length || map.scenery?.length || map.camp);
    const lmRow = (gg, y) => {
      if (!lmOn) return;   // 名所も野営地も無いマップ：何もしない（2026-12-19）
      const ff = farFade(y);
      if (ff <= 0) return;
      gg.save();
      gg.globalAlpha *= ff;
      if (map.landmarks?.length || map.scenery?.length) drawLandmarksRow(gg, persp, map, y, camX, camYt, T, levelH(map, PC), time, this.heroPos);
      if (map.camp) drawCampRow(gg, persp, map, y, camX, camYt, T, time, this.heroPos);   // 拠点の野営地・魔法陣（2026-12-06。ui/camp3d.js）
      gg.restore();
    };   // ステージの名所の飾り（2026-12-04。ui/landmarks3d.js）
    // 2026-12-10：マップの外・部屋のあいだの景色（ui/voidScenery.js）。描くはんいは、マップの外まで（床の絵の範囲と同じ）
    voidLights.length = 0;
    setManorRooms(mansion ? exp.mansion : null);
    setCastleRooms(brothel ? exp.brothel?.castle : null);   // 城の屋根の種類（部屋ごと。ui/voidStage5.js）   // 屋敷の屋根の種類（部屋ごと。ui/voidStage4.js）
    const vTheme = cellarK > 0.98 ? null : voidThemeOf(map);
    const vxa = Math.floor((bd.x0 + camX) / T) - 1, vxb = Math.floor((bd.x1 + camX) / T) + 1;
    const vya = Math.floor((bd.y0 + camYt) / T), vyb = Math.floor((bd.y1 + camYt) / T) + 1;
    const voidRow = (gg, yy) => {
      if (!vTheme) return;
      const ff = glWalls ? farCut(yy) : farFade(yy);
      if (ff <= 0) return;
      glFx(yy, 0, farFog(yy));
      drawVoidRow(gg, { map, y: yy, xa: vxa, xb: vxb, T, P: persp, cam, WH: this.voidWH(map, PC, WH, mansion, brothel), time, gl: Boolean(glWalls), hero: this.heroPos, fade: ff * (1 - cellarK), theme: vTheme });
      glFx();
    };
    // 遠くのピントぼけ（2026-12-24。ui/lens.js）：境目の行を描く直前に、それまでの絵（奥の行）だけをぼかす。地下にいるあいだは、しない
    const lens = this._lens = exp.save?.settings?.mapLens !== false ? lensSpecOf(map) : null;
    const lensK = lens && exp.hero ? Math.max(0, 1 - cellarK * 2) : 0;
    const lensAt = new Map(lensK > 0.01 ? lensRows(lens, hr.y) : []);
    // 2026-12-25：カメラが止まっているか（ui/lens.js の rests）。寄り・ゆれは、g の変形に入っている
    const lensM = g.getTransform();
    this._lensTick = (this._lensTick ?? 0) + (this._lensMap === map ? 1 : 2);   // マップが変わったら、番号をとばす（前のマップの絵を使わない）
    this._lensMap = map;
    const lensCam = { tick: this._lensTick, key: [camX, camYt, persp.tx, persp.ty, persp.H, persp.D, persp.F, persp.th, lensM.a, lensM.e, lensM.f, lensK].join() };
    const lensRow = (y) => {
      if (!lensAt.has(y)) return;
      glFlush();
      blurFar(g, lens, persp.ground(persp.tx, y * T - camYt).y, lensAt.get(y) * lensK, this._drawn, B.tile, lensAt.size === 1 ? lensCam : null);
    };
    for (let y = vya; y < ya; y++) { lensRow(y); voidRow(gm, y); }   // マップより奥の行
    for (let y = ya; y <= yb + 1; y++) {
      lensRow(y);
      voidRow(gm, y);
      if (cellarK >= 0.5 && map.height) this.cellarCapRow(gm, map, y, xa, xb, camX, camYt, meadow);   // 2026-12-18：地下にいる：手前の地面の切り口
      if (meadow) { this.levelsRowPersp(gm, map, exp, y, xa, xb, camX, camYt, time, 'meadow'); this.stairwellRow(gm, map, y, xa, xb, camX, camYt, time, STAIRWELL_PAL.meadow); lmRow(gm, y); this.meadowRowPersp(gm, map, exp, y, xa, xb, rows.get(y), cam, time, camX, camY, AL); if (map.under?.bridges?.length) this.underBridgesRow(gm, map, y, xa, xb, cam, 'front'); if (RL && shaftRowHas(map, RL, T, y, RLunder)) { drawShaftRow(g, { hero: this.heroPos, map, look: RL, P: persp, T, RH: RHr, camX, camYt, time, WH, under: RLunder, fade: farFade }, y); } if (map.height) drawSpanFrontRow(gm, persp, map, y, xa, xb, T, cam, levelH(map, PC), () => this.spanStyle(map, 'meadow'), () => this._farFade?.(y) ?? 1); continue; }   // 高台・窪地（2026-12-02）
      if (city) { this.levelsRowPersp(gm, map, exp, y, xa, xb, camX, camYt, time, 'city', cityT); if (cellarK < 0.5) this.stairwellRow(gm, map, y, xa, xb, camX, camYt, time, STAIRWELL_PAL.city); lmRow(gm, y); this.cityRowPersp(gm, map, exp, y, xa, xb, rows.get(y), cam, time, camX, camY, AL, cityT); if (map.under?.bridges?.length) this.underBridgesRow(gm, map, y, xa, xb, cam, 'front'); if (RL?.lamp && RLunder) this.underLampsRow(gm, map, y, camX, camYt, time); if (RL && shaftRowHas(map, RL, T, y, RLunder)) { drawShaftRow(g, { hero: this.heroPos, map, look: RL, P: persp, T, RH: RHr, camX, camYt, time, WH, under: RLunder, fade: farFade }, y); } if (map.height) drawSpanFrontRow(gm, persp, map, y, xa, xb, T, cam, levelH(map, PC), () => this.spanStyle(map, 'city'), () => this._farFade?.(y) ?? 1); continue; }
      if (mansion) {
        // 屋敷：壁・置き物（カメラから遠い列から）→ こぼれ・キャラ
        // 高い床（回廊・高台。2026-12-02）：一段上がった床の箱。手前と横（低い側）に段の面
        this.levelsRowPersp(gm, map, exp, y, xa, xb, camX, camYt, time, 'mansion');
        if (cellarK < 0.5) this.stairwellRow(gm, map, y, xa, xb, camX, camYt, time, STAIRWELL_PAL.mansion);   // 出口の階段（2026-12-15）
        const ms = [];
        for (let x = xa; x <= xb; x++) {
          const i = y * map.w + x;
          if (y >= map.h || !map.explored[i]) continue;
          if (mansionSpriteAt(map, x, y) || (map.tiles[i] === TILE.WALL && (map.edge[i] || map.deco[i])) || map.deco[i] === DECO.CONFESS || map.deco[i] === DECO.ARCH || (map.tiles[i] === TILE.WALL && y + 1 < map.h && map.deco[i + map.w] === DECO.TABLE && map.tiles[i + map.w] === TILE.WALL)) ms.push(x);   // 告解室・薔薇のアーチは、床の上に立つ立体（2026-12-03）
        }
        const camCol0 = (persp.tx + camX) / T - 0.5;
        ms.sort((a, b) => Math.abs(b - camCol0) - Math.abs(a - camCol0));
        for (const x of ms) {
          const i = y * map.w + x;
          if (map.height && map.height[i] < 0 && map.tiles[i] === TILE.WALL) {   // 地下室の格子・仕切り（2026-12-02）
            const wb = map.height[i] * levelH(map, PC);
            if (map.deco[i] === DECO.WATER) continue;   // 地下の水（水面は床の絵。2026-12-18）
            if (glWalls && this.underWallGL(map, x, y, cam, wb, { alpha: farCut(y), dim: !map.visible[i], time, shelf: false, WH: map.deco[i] === DECO.SHELF ? Math.min(WH, -wb) * (PC.shelfK ?? 0.6) : WH })) continue;
            gm.save();
            if (cellarK < 0.5) clipBelowFloor(gm, persp, x * T - camX, y * T - camYt, T);   // 2026-12-03：上の階からは、床の下に隠れる（部屋の床に、格子が透けて見えていた）
            const Pw = { ...persp, ground: (wx, wy, hh = 0) => persp.ground(wx, wy, hh + wb) };
            if (cellarK >= 0.5 && this._heroBox && y > this._heroBox.row) gm.globalAlpha *= 0.35;   // 地下にいる：主人公より手前の柱・樽は薄く（2026-12-18）
            if (map.deco[i] === DECO.BARS) drawBarsPersp(gm, map, x, y, T, persp, cam, { dim: !map.visible[i], base: wb });
            else if (map.deco[i] === DECO.BARREL) drawCellarBarrels(gm, Pw, x * T - camX, y * T - camYt, T, !map.visible[i], x * 31 + y * 17);   // 酒蔵・湯沸かしの湯桶・食料庫（2026-12-18）
            else drawWallPersp(gm, map, x, y, T, Pw, cam, { time, dim: !map.visible[i], WH: Math.min(WH, -wb) * (map.deco[i] === DECO.SHELF ? PC.shelfK ?? 0.6 : 1) });
            gm.restore();
            continue;
          }
          if (cellarA(i) <= 0.01) continue;   // 地下室にいる：上の階の壁は描かない
          const glw = glWalls && mansionWallGLAt(map, exp, x, y);   // 壁紙の壁（GPU）。ほかは 2D：背の高い壁の仲間（肖像画・本棚・生け垣）と、置き物
          const mA = glw ? wallA(i) : map.tiles[i] === TILE.WALL && mansionTallAt(map, exp, x, y) ? solidA(i) : propA(i);
          if (glw) fxWall(i, y); else glFx();
          if (cellarK >= 0.5 && map.tiles[i] === TILE.WALL && !map.deco[i] && cellarRim(i) && glUnder()) { fxWall(i, y); const ok = drawWallGL(map, x, y, T, persp, cam, { time, alpha: wallA(i), dim: !map.visible[i], WH: PC.mansionWallH ?? 184, torch: false }); glFx(); if (ok) continue; }
          if (cellarK >= 0.5 && map.tiles[i] === TILE.WALL && !map.deco[i] && cellarRim(i)) { drawWallPersp(gm, map, x, y, T, persp, cam, { time, alpha: solidA(i), dim: !map.visible[i], WH: PC.mansionWallH ?? 184, torch: false }); continue; }   // 2026-12-18：地下にいる：地下のまわりの壁は、石の壁（部屋の壁紙ではなく）
          // 2026-12-19：部屋の置き物（2D の椅子・寝台・衣装だんす・手すり・卓）は、そのマスのまわり（MANSION_BOX）に収まる。
          //   ためた壁が、そこにかかっていなければ、貼らずに描く（ui/glScene.js の glInBox。前は、置き物のある行ごとに貼っていた）
          const baseM = levelAt(map, x, y) > 0 ? levelH(map, PC) : 0;
          const boxM = cellBox(persp, x, y, T, camX, camYt, { ...MANSION_BOX, h0: -T * 0.25, h1: baseM + (PC.mansionWallH ?? 184) + T });
          if (map.deco[i] === DECO.TABLE && diningRoomAt(exp, x, y)) { glInBox(boxM, () => drawDiningTablePersp(gm, map, x, y, T, persp, cam, time, { alpha: mA, dim: !map.visible[i] })); continue; }   // 大食堂の長いテーブル（2026-12-03）
          if (map.deco[i] === DECO.TABLE && kitchenRoomAt(exp, x, y)) { glInBox(boxM, () => drawCounterPersp(gm, map, x, y, T, persp, cam, time, { alpha: mA, dim: !map.visible[i] })); continue; }   // 厨房の調理台（2026-12-03）
          if (map.deco[i] === DECO.TABLE) { glInBox(boxM, () => this.teaTablePersp(gm, map, x, y, cam, time, mA, !map.visible[i])); continue; }
          glInBox(boxM, () => drawMansionPersp(this, gm, map, exp, x, y, T, persp, cam, { time, alpha: mA, dim: !map.visible[i], WH: PC.mansionWallH ?? 120, base: baseM }));
          if (RL?.mirror && map.tiles[i] === TILE.WALL && !map.deco[i]) mirrorOn(x, y, i, !map.visible[i]);   // 屋敷の鏡（2026-12-18）
        }
        glFx();
        winRow(y);   // 窓の光（2026-12-24）
        lmRow(gm, y);
        if (map.under?.bridges?.length) this.underBridgesRow(gm, map, y, xa, xb, cam, 'front');   // 2026-12-18：地下の橋
        if (RL?.lamp && RLunder) this.underLampsRow(gm, map, y, camX, camYt, time);   // 地下の吊り灯
        this.unitsPersp(gm, exp, rows.get(y), camX, camY, time, y);
        if (RL && shaftRowHas(map, RL, T, y, RLunder)) { drawShaftRow(g, { hero: this.heroPos, map, look: RL, P: persp, T, RH: RHr, camX, camYt, time, WH: PC.mansionWallH ?? 184, under: RLunder, fade: farFade }, y); }   // 光の柱（礼拝堂のステンドグラス など）
        if (map.height) drawSpanFrontRow(gm, persp, map, y, xa, xb, T, cam, levelH(map, PC), () => this.spanStyle(map, 'mansion'), () => this._farFade?.(y) ?? 1);
        this.chandelierPersp(gm, map, y, camX, camYt, time, PC.mansionWallH ?? 184);   // 部屋のシャンデリア（2026-12-03）
        continue;
      }
      this.levelsRowPersp(gm, map, exp, y, xa, xb, camX, camYt, time, brothel ? 'brothel' : 'dungeon');   // 回廊・階段（吹き抜けの大広間）・高台・窪地
      if (!brothel && cellarK < 0.5) this.stairwellRow(gm, map, y, xa, xb, camX, camYt, time, null);   // 下り階段の口（2026-12-15）
      if (brothel && cellarK < 0.5 && y >= 0 && y < map.h) for (let x = xa; x <= xb; x++) { const i = y * map.w + x; if (map.explored[i] && map.tiles[i] === TILE.STAIRS && !stairAt(map, x, y)) drawStairsUpPersp(gm, persp, x * T - camX, y * T - camYt, T, time, { dim: !map.visible[i], seed: x * 31 + y, base: Math.max(0, standTop(map, x, y)) * levelH(map, PC) }); }   // 淫魔城の上り階段（2026-12-15）
      const walls = [];
      for (let x = xa; x <= xb; x++) {
        const i = y * map.w + x;
        if (y >= map.h || !map.explored[i] || map.tiles[i] !== TILE.WALL || (!map.edge[i] && !(brothel && castlePropAt(map, x, y))) || (map.deco[i] === DECO.WATER && (!(brothel && this._castle) || map.height?.[i] < 0)) || map.deco[i] === DECO.VOID) continue;   // 2026-12-18：地下の水（城の地下）も、水面は床の絵
        walls.push(x);
      }
      const camCol = (persp.tx + camX) / T - 0.5;
      walls.sort((a, b) => Math.abs(b - camCol) - Math.abs(a - camCol));
      for (const x of walls) {
        const i = y * map.w + x;
        const dk = map.deco[i];
        const dim = !map.visible[i];
        if (cellarK > 0.98 && !(map.height && map.height[i] < 0) && !cellarRim(i)) continue;   // 地下室にいる：上の階の壁は描かない
        const tallK = map.tallMask?.[i] ? this.B.relief?.tall?.wallMul ?? 1.9 : 1;   // 天井の高い広間（2026-12-02）
        const under = Boolean(map.height && map.height[i] < 0);   // 地下室・窪地の中の格子・仕切り（2026-12-05：淫魔城でも、地下の高さに描く。前は地上に城の壁として立っていた）
        if (brothel && !under && this._castle && (castlePropAt(map, x, y) || dk === DECO.WATER)) { glFlush(); if (drawCastlePropPersp(this, g, map, x, y, T, persp, cam, { time, alpha: propA(i), dim, WH: PC.brothelWallH ?? 184 })) continue; }   // 淫魔城の置き物（2026-12-05。ui/castle3d.js）
        if (brothel && !under && dk === DECO.HEDGE) { glFx(); drawIvyScreenPersp(g, map, x, y, T, persp, cam, { alpha: solidA(i), dim, WH: (PC.brothelWallH ?? 120) * tallK }); continue; }   // 城門前の生け垣のすき間（2026-12-06）：壁と同じ高さの蔦の格子。葉のすき間から奥が見える
        if (brothel && !under) { if (dk === DECO.MIRROR) glFx(-1000, 0, farFog(y)); else fxWall(i, y); drawBrothelWallPersp(g, map, x, y, T, persp, cam, { time, alpha: dk === DECO.MIRROR ? solidA(i) : wallA(i), dim, WH: (PC.brothelWallH ?? 120) * tallK, grand: Boolean(grand && grand.x === x && grand.y === y), style: castleWallStyle(this._castle, map, x, y), reflect: RL && !RLunder && dk === DECO.MIRROR ? (gg, q) => reflectMirrorUnits(gg, { P: persp, T, camX, camYt, units: realUnits }, x, y, q) : null }); glFx(); continue; }   // 2026-12-18：魔鏡に、前のキャラが映る
        if (this._crypt && dk === DECO.HEDGE) { glFx(); drawRootCurtainPersp(g, map, x, y, T, persp, cam, { alpha: solidA(i), dim, WH: WH * tallK }); continue; }   // 根と蔦の帳（2026-12-10）
        const wb = map.height && map.height[i] < 0 ? map.height[i] * levelH(map, PC) : 0;   // 地下室の中の格子・仕切り
        const shelfK = dk === DECO.SHELF ? PC.shelfK ?? 0.6 : 1;   // 2026-12-10：本棚の列は、壁より低く（狭い通路の奥が見えるように）
        const cutW = cellarK > 0.5 && this._heroBox && y > this._heroBox.row;   // 2026-12-18：地下にいる：主人公より手前の壁は、主人公の姿の所をくり抜く（2D で描く。heroWindowDraw）
        if (glWalls && (wb || dk === DECO.BARS) && this.underWallGL(map, x, y, cam, wb, { alpha: wallA(i), dim, time, WH: WH * shelfK })) continue;   // 2026-12-25：地下の壁・格子・樽も GPU で（手前の壁は、地上と同じように、主人公のまわりだけ溶ける）
        fxWall(i, y);
        if (glWalls && (!cutW || glUnder()) && dk !== DECO.BARS && !wb && dk !== DECO.RAIL && drawWallGL(map, x, y, T, persp, cam, { time, dim, shelf: dk === DECO.SHELF, alpha: wallA(i), WH: WH * tallK * shelfK })) { glFx(); if (this._crypt) drawCryptPropPersp(g, map, x, y, T, persp, cam, { alpha: solidA(i, WH), dim, time }); mirrorOn(x, y, i, dim); continue; }
        glFx();
        glFlush();
        const wA = dk === DECO.RAIL || dk === DECO.BARREL ? propA(i) : solidA(i, WH * tallK * shelfK);
        const wall2D = (k) => {
          const al = wA * k;
          if (dk === DECO.BARS) { g.save(); if (al < 1) g.globalAlpha = al; if (wb && cellarK < 0.5) clipBelowFloor(g, persp, x * T - camX, y * T - camYt, T); drawBarsPersp(g, map, x, y, T, persp, cam, { dim, base: wb }); g.restore(); }
          else if (wb && dk === DECO.BARREL) { g.save(); if (al < 1) g.globalAlpha = al; if (cellarK < 0.5) clipBelowFloor(g, persp, x * T - camX, y * T - camYt, T); drawCellarBarrels(g, { ...persp, ground: (wx, wy, hh = 0) => persp.ground(wx, wy, hh + wb) }, x * T - camX, y * T - camYt, T, dim, x * 31 + y * 17); g.restore(); }   // 地下の樽（2026-12-18 淫魔城の食料庫）
          else if (wb) { g.save(); if (cellarK < 0.5) clipBelowFloor(g, persp, x * T - camX, y * T - camYt, T); drawWallPersp(g, map, x, y, T, { ...persp, ground: (wx, wy, hh = 0) => persp.ground(wx, wy, hh + wb) }, cam, { time, dim, alpha: al, shelf: dk === DECO.SHELF, WH: Math.min(WH * shelfK, -wb) }); g.restore(); }   // 地下の本棚（書庫の地下。2026-12-18）も本棚の絵で
          else if (dk === DECO.RAIL) { g.save(); if (al < 1) g.globalAlpha = al; drawRailPersp(g, map, x, y, T, persp, cam, { dim, base: levelAt(map, x, y) > 0 ? levelH(map, PC) : 0 }); g.restore(); }
          else { drawWallPersp(g, map, x, y, T, persp, cam, { time, dim, shelf: dk === DECO.SHELF, alpha: al, WH: WH * tallK * shelfK }); if (this._crypt) drawCryptPropPersp(g, map, x, y, T, persp, cam, { alpha: al, dim, time }); if (k === 1) mirrorOn(x, y, i, dim); }
        };
        if (cutW) this.heroWindowDraw(g, wall2D);
        else wall2D(1);
      }
      if (brothel) {
        for (let x = xa; x <= xb; x++) {
          const i = y * map.w + x;
          if (y < map.h && map.explored[i] && map.tiles[i] !== TILE.WALL && map.deco[i] === DECO.ROOMDOOR) glFlush(), drawRoomDoorPersp(g, x, y, T, persp, cam, { alpha: solidA(i), dim: !map.visible[i] });
        }
      }
      winRow(y);   // 窓の光（2026-12-24）
      if (RL && shaftRowHas(map, RL, T, y, RLunder)) { drawShaftRow(g, { hero: this.heroPos, map, look: RL, P: persp, T, RH: RHr, camX, camYt, time, WH, under: RLunder, fade: farFade }, y); }   // 天井の割れ目からの光の柱（2026-12-17）
      lmRow(gm, y);
      this.unitsPersp(gm, exp, rows.get(y), camX, camY, time, y);
      if (map.height) drawSpanFrontRow(gm, persp, map, y, xa, xb, T, cam, levelH(map, PC), () => this.spanStyle(map, brothel ? 'brothel' : 'dungeon'), () => this._farFade?.(y) ?? 1);   // 橋の手前の手すり（2026-12-10）
      if (map.under?.bridges?.length) this.underBridgesRow(gm, map, y, xa, xb, cam, 'front');   // 地下水路の石橋の手前の手すり（2026-12-18）
      this.chandelierPersp(gm, map, y, camX, camYt, time, WH);   // 天井の高い広間のシャンデリア（2026-12-02）
    }
    for (let y = yb + 2; y <= vyb; y++) voidRow(gm, y);   // マップより手前の行
    if (glWalls) this.glFlushes = glSceneEnd(g);
    if (!meadow && !city && !mansion && cellarK < 0.5) drawTorchGlowPersp(g, map, xa, xb, ya, yb, T, persp, cam, time, wallHs, (tx, ty) => {
      if (brothel && this._castle && castleWallStyle(this._castle, map, tx, ty) === 'hedge') return 0;
      const q = persp.ground((tx + 0.5) * T - camX, (ty + 1) * T - camYt, Math.min(wallHs * 0.62, 112));
      return farFade(ty) * meltAt(q.x, q.y, ty, 0);
    });   // 生け垣には燭台が無い（2026-12-15）   // 地下室では、上の階の燭台は見えない
    // 飛んでいる弾・投げキッス：宙の高さに、奥ほど小さく（壁より手前に描く）
    {
      // 2026-12-07：カメラの近く（主人公より手前）を通る弾は、奥行きの拡大が際限なく大きくなり、画面を覆って見えなくなっていた。
      //   大きさは、主人公の所の何倍まで（balance.render.shotScaleMax）
      const sMax = persp.ground(hr.x * T + T / 2 - camX, hr.y * T + T / 2 - camYt, AIR_H).s * (this.B.render.shotScaleMax ?? 1.4);
      const place = (wx, wy, h) => { const q = persp.ground(wx - camX, wy - camYt, h); if (q.s > sMax) q.s = sMax; return q; };   // マスの真ん中から（2026-12-03：マスの絵と同じカメラ）
      const liftOf = hasLevels(map) ? (x, y) => liftAt(map, x, y, this.B.render.persp) : null;   // 高台から撃つ・高台へ撃つ（2026-12-03）
      drawKisses(g, exp, T, time, 'air', place, liftOf);
      drawShots(g, exp, T, time, 'air', place, liftOf);
    }
    if (city && (this.cellarK ?? 0) < 0.5) drawDistrictOver(g, exp, T, 0, 0, lw, lh, time);   // 雨の裏通り：雨（画面の座標で）。地下にいるときは降らない（2026-12-18）
    if (A && (this.cellarK ?? 0) < 0.5) {   // 舞うもの・雨（2026-12-24）
      if (openAir) drawRain(g, A, { P: persp, hero: hr, camX, camY: camYt, T, time, lw, lh });
      drawAir(g, A, { P: persp, hero: hr, camX, camY: camYt, T, time });
    }
    if (!A && meadow && map.look !== 'camp' && (this.cellarK ?? 0) < 0.5) drawFirefliesPersp(g, persp, hr, camX, camYt, T, time);   // 2026-12-18：地下（ほら穴）では蛍を出さない   // 草原の蛍（2026-12-08。ui/meadow3d.js）
    // 重ね描き（拾える物・床のトラップ）：手前の高い壁に隠れるマス（その壁が透けていないとき）
    viewZoom.pickTile = (sx, sy) => this.pickTilePersp(map, sx, sy, camX, camYt);
    // その壁の高さ（向こうの床を隠す、背の高い壁だけ。低い置き物・水・格子は 0）：壁を押したら、裏の床ではなく、その壁（2026-12-25）
    const wallTopAt = (x, y) => {
      const i = y * map.w + x;
      if (!map.explored[i] || !(map.edge[i] || map.deco[i]) || !solidAt(map, x, y) || (map.height && map.height[i] < 0)) return 0;
      const d = map.deco[i];
      if (meadow) return d === DECO.HEDGE ? (map.terrain === 'forest' ? 110 : T * 0.62) : treeAt(map, x, y) ? 170 : 0;
      if (city) return furnOf(d) || d === DECO.HEDGE ? 0 : wallHs;
      if (d === DECO.SHELF) return wallHs * (PC.shelfK ?? 0.6);
      if (mansion) return !d || mansionTallAt(map, exp, x, y) ? wallHs : 0;
      return d && d !== DECO.MIRROR && d !== DECO.HEDGE ? 0 : wallHs * (map.tallMask?.[i] ? this.B.relief?.tall?.wallMul ?? 1.9 : 1);
    };
    viewZoom.pickWall = (sx, sy, floor) => this.pickWallPersp(map, sx, sy, camX, camYt, floor, wallTopAt, kindOf);
    viewZoom.hiddenAt = (tx, ty) => {
      if ((this.cellarK ?? 0) > 0.5 && !(map.height && map.heightAt(tx, ty) < 0)) return true;   // 地下室にいる：上の階の物は見えない（2026-12-02）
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
    const unitM = g.getTransform?.();   // キャラを描いたときの変換
    g.restore();
    // 明かり（2026-12-24）：まわりの明るさ × 灯りの色（ui/atmosphere.js の光の場）
    if (A && exp.hero) {
      const ck2 = this.cellarK ?? 0;
      const WHa = mansion ? PC.mansionWallH ?? 184 : brothel ? PC.brothelWallH ?? 184 : WH;
      const lights = this.lightsPersp(map, exp, xa, xb, ya, yb, camX, camYt, WHa, time);
      if (city && ck2 < 0.5) for (const L of lampLights(map, cityT, { T, xa, xb, ya, yb, camX, camY: camYt, P: persp, zoom: (q) => viewZoom.zoomOnly(q), k: viewZoom.k, time, A, WH: PC.cityWallH ?? 128, view: this, hero: this.heroPos, fadeY: (y) => this._farFade?.(y) ?? 1 })) lights.push(L);
      this.unitLights(exp, rows, camX, camY, lights, A);
      const UN = meadow ? [120, 118, 150] : [98, 88, 134];   // 地下の明るさ（外の光は届かない）
      drawLightField(g, A, lights, lw, lh, time, { amb: A.amb.map((v, i) => v + (UN[i] - v) * ck2), orb: skyOn && ck2 < 0.5 ? orb : null });
      if (ck2 < 0.5) {   // 光るもの（蛍・光の中のほこり）は、明かりのあとに
        g.save();
        viewZoom.transform(g);
        drawAir(g, A, { P: persp, hero: hr, camX, camY: camYt, T, time, glow: true });
        g.restore();
      }
    } else if (exp.hero && ((!meadow && !city) || (city && (this.cellarK ?? 0) >= 0.5))) {   // 2026-12-18：街の地下は、明かりの地図で（吊り灯・水面・格子の光だけが明るい）
      // 2026-12-03：明かりの地図。部屋は暗く、燭台・シャンデリア・主人公の手もとだけが明るい
      const WHl = mansion ? PC.mansionWallH ?? 184 : brothel ? PC.brothelWallH ?? 184 : WH;
      drawLightMap(g, mansion ? 'mansion' : brothel ? 'brothel' : 'dungeon', this.lightsPersp(map, exp, xa, xb, ya, yb, camX, camYt, WHl, time), lw, lh, time);
    } else if (exp.hero) {
      const lc = viewZoom.apply({ x: persp.tx, y: persp.ty - T * 0.4 });
      drawLighting(g, meadow ? 'meadow' : city ? 'city' : mansion || brothel ? 'brothel' : 'dungeon', lc.x, lc.y, lw, lh, T, time);
    }
    if (lensK > 0.01) lampBloom(g, lens, this._drawn, unitM, B.tile, lensK, A?.amb, lensCam);   // 灯りのにじみ（2026-12-24）
    this.heroOutlinePass(g, exp, unitM);
    drawChaseMarkers(g, exp, camX, camY, lw, lh, T, time);
    // 捕まっている冒険者の居場所（2026-12-02）。遠近：描いている範囲（手前 near・奥 far）の外は、画面の外として、ふちに矢印
    const sosProj = (u) => {
      const hero = exp.hero;
      const dy = u.ty - (hero?.ty ?? u.ty);
      const q = persp.ground(u.tx * T + T / 2 - camX, u.ty * T + T / 2 - camYt);
      const o = viewZoom.zoomOnly(q);
      const within = dy >= -persp.far && dy <= persp.near && q.z > 1;
      return { x: o.x, y: o.y, within, dx: u.tx - (hero?.tx ?? u.tx), dy };
    };
    drawRiteMarks(g, exp, camX, camY, lw, lh, T, time, sosProj);   // 捧げの儀式の行き先（2026-12-04。ui/npcRiteMarks.js）
    drawNpcSos(g, exp, camX, camY, lw, lh, T, time, sosProj);
    layoutOverlays(this.overlays, B, this.heroSpot);
  }

  /** キャラのまわりの、やわらかい明かり（2026-12-24）：どんな時刻・場所でも、キャラの姿と顔が、闇に沈まない */
  unitLights(exp, rows, camX, camY, out, A) {
    const T = this.B.tile.size;
    const PCq = this.B.render.persp;
    const map = exp.map;
    const k = viewZoom.k;
    const need = lightNeed(A, this.cellarK ?? 0);
    for (const list of rows.values()) for (const d of list) {
      if (d.unit === exp.hero || d.unit.kind === 'prop') continue;
      const hf = map.height ? liftAt(map, d.unit.tx, d.unit.ty, PCq) : 0;
      const q = viewZoom.zoomOnly(persp.ground(d.feet.x - camX, d.feet.y - camY, hf + 46));
      out.push({ x: q.x, y: q.y, r: T * 1.15 * q.s * k, ry: T * 1.35 * q.s * k, i: (A.outdoor ? 0.5 : 0.56) * need, col: '255,234,240', glow: 0 });
    }
  }

  /** 手前の子に隠れた主人公の、輪郭（2026-12-22。ui/heroOutline.js）。拘束・シーンの最中は出さない（わざと重ねて描いている） */
  heroOutlinePass(g, exp, unitM) {
    const c = exp.combat;
    if (!unitM || !exp.hero || c?.bound || c?.solo || c?.defeated || c?.sandwich) return;
    const d = this._drawn?.find((x) => x.unit === exp.hero);
    if (!d) return;
    g.save();
    g.setTransform(unitM);
    drawHeroOutline(g, { ...d, k: this.heroShrinkK(exp) }, this._drawn, this.B);
    g.restore();
  }

  /** 小さくされた主人公の倍率（小さくする魔女・ミルクのお姉さん）。ふつうは 1 */
  heroShrinkK(exp) {
    if (!((exp.save?.currentRun?.shrinkUntil ?? -1) >= (exp.turnCount ?? 0))) return 1;
    const baby = exp.save?.currentRun?.girlMeters?.['milkMama.baby'] ?? 0;
    const MK = this.B.girls?.milkMama?.kit ?? {};
    return MK.smallScale?.[baby >= (MK.fallAt ?? 100) ? 2 : baby >= (MK.toddleAt ?? 60) ? 1 : 0] ?? 0.6;
  }

  /**
   * 画面の点 → マス（2026-12-03）：高い床・段の上面に当たるマスを、手前（画面の下）のものから選ぶ。高さの無い階は null（床の高さで選ぶ）
   */
  pickTilePersp(map, sx, sy, camX, camYt) {
    if (!map || !hasLevels(map)) return null;
    const T = this.B.tile.size;
    const PCq = this.B.render.persp;
    const x0 = viewZoom.k === 1 ? sx : (sx - viewZoom.cx) / viewZoom.k + viewZoom.cx;
    const y0 = viewZoom.k === 1 ? sy : (sy - viewZoom.cy) / viewZoom.k + viewZoom.cy;
    const inside = (q, pts) => {
      let c = false;
      for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
        if ((pts[a].y > q.y) !== (pts[b].y > q.y) && q.x < ((pts[b].x - pts[a].x) * (q.y - pts[a].y)) / (pts[b].y - pts[a].y) + pts[a].x) c = !c;
      }
      return c;
    };
    const floorAt = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.tiles[y * map.w + x] !== TILE.WALL;
    const q = { x: x0, y: y0 };
    const quad = (x, y, h) => [[0, 0], [T, 0], [T, T], [0, T]].map(([ax, ay]) => persp.ground(x * T + ax - camX, y * T + ay - camYt, h));
    const near = (pts) => pts.some((pt) => pt.z < 40);
    if ((this.cellarK ?? 0) > 0.5 && this.heroPos) return this.pickCellarTile(map, x0, y0, camX, camYt);   // 地下室にいる：上の階の台は見えない
    const hi = this.pickHighTile(map, x0, y0, camX, camYt);
    if (hi) return hi;
    const g0 = persp.fromScreen(x0, y0);
    if (!g0) return null;
    const bx = Math.floor((g0.x + camX) / T);
    const by = Math.floor((g0.y + camYt) / T);
    // 低い所（窪地・地下室）：床の高さで当たったマスの奥の、沈んだ床
    //   2026-12-03：前は「床の高さで当たったマスが低いとき」だけ探していて、地下室では 2〜3 マス南のマス（上の階の床・壁）になっていた。
    //   地下室にいる（上の階は見えない）・当たったマスが床でない・低い：沈んだ床を、手前（南）の行から探す
    if (!floorAt(bx, by) || liftAt(map, bx, by, PCq) < 0) {
      for (let y = by + 2; y >= by - 10; y--) {
        for (const dx of [0, -1, 1, -2, 2, -3, 3]) {
          const x = bx + dx;
          if (!floorAt(x, y)) continue;
          const h = liftAt(map, x, y, PCq);
          if (h >= 0) continue;
          const tq = quad(x, y, h);
          if (!near(tq) && inside(q, tq)) return { tx: x, ty: y };   // 2026-12-18：カメラのすぐ近く・後ろのマス（画面いっぱいに大きく映る計算になる）は選ばない
        }
      }
    }
    return { tx: bx, ty: by };
  }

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
        const inAt = Math.abs(d.x) < 1e-6 ? t0 : Math.max(t0, (((step > 0 ? x : x + 1) * T) - camX - o.x) / d.x);
        const outAt = Math.abs(d.x) < 1e-6 ? t1 : Math.min(t1, (((step > 0 ? x + 1 : x) * T) - camX - o.x) / d.x);
        if (outAt < inAt || o.h + d.h * outAt > h || o.h + d.h * inAt < 0) continue;   // ずっと台の上・もう床より下
        if (!faded(x, y, stairAt(map, x, y)?.top ?? levelAt(map, x, y))) return { tx: x, ty: y };
      }
    }
    return null;
  }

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
        if (o.h + d.h * outAt > H || o.h + d.h * inAt < 0) continue;   // ずっと壁の上・もう床より下
        if (meltAt(px, py, y, kindOf(y * map.w + x)) > 0.55) return { x, y };
      }
    }
    return null;
  }

  /**
   * 地下にいるときの、画面の点 → マス（2026-12-18）：視線を、高い面から順に、その高さの平面と交わらせ、
   *   当たったマスがちょうどその高さなら、そのマス（カメラに近い・高い面が先に当たる＝手前のものが選ばれる）。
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
    const hs = new Set();
    for (let y = hy - 16; y <= hy + 8; y++) for (let x = hx - 12; x <= hx + 12; x++) if (shown(x, y)) hs.add(liftAt(map, x, y, PCq));
    const heroH = liftAt(map, hx, hy, PCq);
    // 主人公より手前（南）で、主人公より高いマス（段・出口）は、土の中として薄く描いている（ghostRow）。
    //   カメラはその土の中にあるので、先に「薄くしていないマス」で当て、当たらなければ、薄いマスも含めて当てる
    const ghost = (x, y) => y > hy && liftAt(map, x, y, PCq) > heroH + 1;
    const heights = [...hs].sort((a, b) => b - a);
    for (const pass of sy > persp.SY ? [0, 1] : [0]) {   // 薄い段は、主人公の足もとより下（手前）を押したときだけ
      for (const h of heights) {
        const g = persp.fromScreen(sx, sy, h);
        if (!g) continue;
        const tx = Math.floor((g.x + camX) / T);
        const ty = Math.floor((g.y + camYt) / T);
        if (shown(tx, ty) && Math.abs(liftAt(map, tx, ty, PCq) - h) < 0.5 && (pass || !ghost(tx, ty))) return { tx, ty };
      }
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

  /**
   * 遠近：その行の床の高低（2026-12-02。dungeon/levels.js）。カメラの列から遠いマスから
   *   高い床（回廊・高台・手すりの台）：一段上がった箱。低い側に段の面
   *   階段：段ごとの踏み面と蹴上げ（ui/levels3d.js）
   *   低い床（湯船の通り道）：沈んだ床と内側の壁
   */
  /** 景色の上面の高さ（壁の天板と同じ） */
  voidWH(map, PC, WH, mansion, brothel) {
    if (map.dcfg?.layout === 'district') return (PC.cityWallH ?? 128) * 0.85;   // 繁華街の屋内（天井の高さ。ui/district3d.js）
    return mansion ? PC.mansionWallH ?? 184 : brothel ? PC.brothelWallH ?? 184 : WH;
  }

  /** 橋の形（2026-12-10。ui/span3d.js）：ステージ・マップごと */
  spanStyle(map, kind = null) {
    const k = kind ?? (map.stageId === 'meadow' ? 'meadow' : map.dcfg?.layout === 'district' ? 'city' : map.dcfg?.layout === 'mansion' ? 'mansion' : map.dcfg?.layout === 'brothel' ? 'brothel' : 'dungeon');
    if (k === 'meadow') return 'rope';
    if (k === 'city') return 'steel';
    if (k === 'mansion') return MANSION_SPAN[map.mansionLook] ?? 'marble';   // 2026-12-18：書庫は木・時計塔は鉄・社は朱塗り
    if (k === 'brothel') return 'rose';
    return stage1SpanStyle(map);
  }

  levelsRowPersp(g, map, exp, y, xa, xb, camX, camY, time, kind = 'dungeon', cityT = null) {
    if (!hasLevels(map) || y < 0 || y >= map.h) return;
    const mansion = kind === 'mansion';
    const PAL = (kind === 'brothel' && CASTLE_MAPS[this._castle?.theme]?.pal) || (RELIEF_PAL[kind] ?? RELIEF_PAL.dungeon);   // 淫魔城の 2〜6 階：マップごとの段の色（2026-12-05）
    const T = this.B.tile.size;
    const RH = levelH(map, this.B.render.persp);
    const inside = (x, yy) => x >= 0 && yy >= 0 && x < map.w && yy < map.h;
    const solid = (x, yy) => !inside(x, yy) || (map.tiles[yy * map.w + x] === TILE.WALL && map.deco[yy * map.w + x] !== DECO.RAIL);
    // 真上から描いた床の絵（sx, sy のマスの床を、x, y のマスの絵として）
    // 2026-12-04（軽量化）：屋敷の動かない床は、絵を覚えておく（前は、段の上のマスごとに、毎フレーム描き直していた）
    const capOf = (x, sx = x, sy = y) => {
      const k = sy * map.w + sx;
      if (mansion && this.mansionStatic(map, exp, k)) {
        const an = FLOOR_ANIM[this.mansionRidAt(exp, k)];   // 動くところ（音楽室のハート・舞踏室のスポットなど）は、覚えた絵の上に毎フレーム
        const e = this.tileSlot(map, `c${y * map.w + x}:${k}`, map.tiles[k] * 1000 + map.deco[k], x, y, (gs) => paintCap(gs, an ? -1 : time));
        if (e && !an) return e;
        if (e) return paintTile(T, x, y, (gs) => { gs.drawImage(e.img, e.sx, e.sy, T, T, x * T, y * T, T, T); gs.translate((x - sx) * T, (y - sy) * T); an(gs, exp, map, sx, sy, T, time); }, 'raised');
      }
      const glow = under && kind === 'dungeon' && chasmAt(map, sx, sy);   // 奈落の裂け目の底：動く光は、GPU で別に重ねる（chasmGlowGL）。絵は覚えておける
      if (!mansion && this.keepCaps && (glow || this.capStill(map, kind, k))) {   // 2026-12-25：城・迷宮・草原・街の、動かない高台と地下の床も（前は、見えている段のマスを 1 コマに 30 枚ほど描き直して、GPU へ送り直していた）
        const seen = kind === 'meadow' ? `:${map.explored[k]}${map.visible[k]}${map.camp?.invasion ?? 0}` : '';   // 草原は、見えていない所の暗さまで、床の絵に入っている
        const e = this.tileSlot(map, `c${y * map.w + x}:${k}`, this.floorSig(map, sx, sy) + seen, x, y, (gs) => paintCap(gs, glow ? null : 0));
        if (e) return e;
      }
      return paintTile(T, x, y, (gs) => paintCap(gs, time), 'raised');
      function paintCap(gs, time) {
        gs.translate((x - sx) * T, (y - sy) * T);
        if ((mansion || kind === 'brothel') && map.under && map.height?.[k] < 0) { if (map.deco[k] === DECO.BRIDGE) drawSpanDeck(gs, self._real?.bridge === 'wood' ? 'wood' : 'stone', { dir: map.deco[k - 1] === DECO.WATER || map.deco[k + 1] === DECO.WATER ? 'ns' : 'ew' }, sx, sy, T); else drawStoneFloor(gs, sx, sy, T); }   // 2026-12-18：屋敷の地下は石の床・地下の橋
        else if (mansion) drawMansionFloor(self, gs, map, exp, sx, sy, false, time, false);
        else if (map.deco[k] === DECO.BALCONY) drawBalconyTile(gs, map, sx, sy, T);
        else if (kind === 'meadow') drawMeadowGround(gs, map, sx, sy, T, time);
        else if (kind === 'city') drawDistrictFloor(gs, T, sx, sy, map.deco[k], cityT, map.tiles[k] === TILE.STAIRS, time);
        else if (kind === 'brothel') self.drawBrothelFloor(gs, sx, sy, false);
        else if (map.deco[k] === DECO.BRIDGE && map.height?.[k] < 0) drawSpanDeck(gs, 'stone', { dir: map.deco[k - 1] === DECO.WATER || map.deco[k + 1] === DECO.WATER ? 'ns' : 'ew' }, sx, sy, T);   // 地下水路の石橋（2026-12-18）
        else { const cf = chasmAt(map, sx, sy); if (cf) drawChasmFloor(gs, map, sx, sy, T, time, cf); else drawStoneFloor(gs, sx, sy, T); }   // 奈落の裂け目の底（2026-12-10）
        if (self._real && map.height?.[k] < 0) drawPuddleCap(gs, map, self._real, T, sx, sy);   // 地下の通路の水たまりのぬれ（2026-12-18）
        if (map.height || hasLevels(map)) levelShade(gs, map, sx, sy, T);   // となりの、もっと高い所の足もとの影（2026-12-03）
      }
    };
    const self = this;
    const xs = [];
    for (let x = xa; x <= xb; x++) {
      const i = y * map.w + x;
      if (!inside(x, y) || !map.explored[i]) continue;
      if (map.tiles[i] === TILE.WALL && map.deco[i] !== DECO.RAIL && !(map.height?.[i] > 0) && !(map.deco[i] === DECO.WATER && map.height?.[i] < 0) && !(kind === 'meadow' && map.height?.[i] < 0 && map.deco[i] === DECO.NONE)) continue;   // 2026-12-18：草原の地下の、土と岩の柱・太い根も   // 2026-12-03：高台の上の置き物（壁）の下にも台。2026-12-18：地下の水路・水槽も
      if (levelAt(map, x, y) !== 0 || stairAt(map, x, y) || spanAt(map, x, y)) xs.push(x);
    }
    const camCol = (persp.tx + camX) / T - 0.5;
    xs.sort((a, b) => Math.abs(b - camCol) - Math.abs(a - camCol));
    // 2026-12-02：地下室にいる：主人公より手前（南）の行の段・穴は、土の中なので薄く（主人公を隠さない）
    const ghostRow = (this.cellarK ?? 0) > 0.5 && this.heroPos && y > Math.round(this.heroPos.y);
    const heroLv = exp.hero ? levelAt(map, exp.hero.tx, exp.hero.ty) : 0;
    // 2026-12-03：主人公より手前（南）の、主人公より高い台・段は、主人公を隠さないよう透ける（1 階ぶんの高さになったので）
    const hp = this.heroPos;
    const heroTop = exp.hero ? standTop(map, exp.hero.tx, exp.hero.ty) : 0;
    const fadeFront = (x, top) => hp && y > hp.y + 0.2 && y <= hp.y + 1 + Math.max(1, (top - heroTop) / 2) && Math.abs(x - hp.x) <= 1.6 + (top - heroTop) / 3 && top > heroTop;
    // 2026-12-04：高い所の箱は、GPU が使えれば GPU にためる（ui/glScene.js）。段・穴・梯子は 2D（g が包まれていれば、ためた面を先に貼ってから）
    const onGpu = glSceneActive(), under = glUnder();
    for (const x of xs) {
      const i = y * map.w + x;
      const pillar = kind === 'meadow' && map.tiles[i] === TILE.WALL && map.deco[i] === DECO.NONE && map.height?.[i] < 0;   // 草原の地下の柱（上は地面の高さ）
      const top0 = pillar ? 0 : stairAt(map, x, y)?.top ?? levelAt(map, x, y);
      const ghost = ghostRow && top0 > heroLv;
      // 2026-12-24：主人公より手前の高い台・段も、不透明のまま。GPU の箱は、主人公の体のまわりだけ溶ける（ui/wallMelt.js）。2D の段は、姿の所をくり抜く
      if (onGpu && (!ghost || under) && !spanAt(map, x, y) && !stairAt(map, x, y) && levelAt(map, x, y) > 0) {
        glFx(y, 1, this._farFog?.(y) ?? 0);
        const done = this.raisedBoxGL(map, exp, x, y, camX, camY, kind, PAL, RH, solid, inside, capOf, (ghost ? 0.22 : 1) * (this._farCut?.(y) ?? 1));
        glFx();
        if (done) continue;
      }
      const al = (ghost ? (stairAt(map, x, y) ? 0.12 : 0.22) : !onGpu && fadeFront(x, top0) ? 0.32 : 1) * (this._farFade?.(y) ?? 1);   // 2026-12-18：手前の段は、もっと薄く（前は、白っぽい段の塊が画面の下をふさいでいた）   // 主人公より高いものだけ。遠くの端は薄く（2026-12-06）
      const cut = ghost || fadeFront(x, top0);   // 2026-12-18：透かす段・台は、主人公の姿の所をくり抜く（薄くても、足や体に段の面が重なっていた）
      if (under && !spanAt(map, x, y) && !stairAt(map, x, y) && levelAt(map, x, y) < 0) {   // 2026-12-25：地下の床・壁・水・土の柱も、GPU の面で（前は 2D。地下の 1 コマの半分が、ここだった）
        if (cut) glFx(y, 1, this._farFog?.(y) ?? 0); else glFx(-1000, 0, this._farFog?.(y) ?? 0);   // くり抜くのは、透かす行だけ
        this.levelCell2D(g, map, exp, x, y, i, camX, camY, kind, mansion, PAL, RH, solid, inside, capOf, (ghost ? 0.22 : 1) * (this._farCut?.(y) ?? 1), time);
        glFx();
        continue;
      }
      if (spanAt(map, x, y)) {   // 立体の橋（2026-12-10。ui/span3d.js）：箱ではなく、アーチの橋と手すり
        g.save();
        g.globalAlpha *= al;
        drawSpanPersp(g, persp, map, x, y, T, { x: camX, y: camY }, RH, { style: this.spanStyle(map, kind), dim: !map.visible[i], fill: chasmAt(map, x, y - 1) ?? chasmAt(map, x, y + 1), time });
        g.restore();
        continue;
      }
      const cell2D = (k) => {
        g.save();
        g.globalAlpha = al * k;
        this.levelCell2D(g, map, exp, x, y, i, camX, camY, kind, mansion, PAL, RH, solid, inside, capOf);
        g.restore();
      };
      // 2026-12-19：段・穴の 1 マスは、そのマスのまわり 1 マス・上下 1 段ぶんに収まる。ためた壁が、そこにかかっていなければ、貼らずに描く（ui/glScene.js の glInBox）
      const box = levelCellBox(persp, map, x, y, T, camX, camY, RH);
      glInBox(box, () => {
        if (cut) this.heroWindowDraw(g, cell2D);
        else cell2D(1);
      });
    }
  }

  /** 街の地下の吊り灯（2026-12-18）：通路の北の壁に、腕金と小さなランタン（光は underLampLights） */
  underLampsRow(g, map, y, camX, camYt, time) {
    const T = this.B.tile.size;
    const RHl = levelH(map, this.B.render.persp);
    const lv = -(map.under?.depth ?? 6) * RHl;
    const col = this._real.lamp;
    for (const q of underLampSpots(map, this._real)) {
      if (q.y !== y || !map.explored[q.y * map.w + q.x]) continue;
      const a = persp.ground((q.x + 0.5) * T - camX, q.y * T + 1 - camYt, lv + 84);
      const b = persp.ground((q.x + 0.5) * T - camX, q.y * T + 6 - camYt, lv + 84);
      const c = persp.ground((q.x + 0.5) * T - camX, q.y * T + 6 - camYt, lv + 66);
      if (a.z != null && a.z <= 1) continue;
      const s = c.s;
      const flick = 0.85 + 0.15 * Math.sin(time * 7 + q.x * 13);
      if (glUnder()) { hangLampGL(a, b, c, flick, col, this._farFade?.(y) ?? 1); continue; }
      g.save();
      g.globalAlpha *= this._farFade?.(y) ?? 1;
      g.strokeStyle = '#2a1e18';
      g.lineWidth = Math.max(1, 2 * s);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y - 6 * s); g.stroke();
      const gl = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, 18 * s);
      gl.addColorStop(0, `rgba(${col},${(0.55 * flick).toFixed(3)})`);
      gl.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gl;
      g.fillRect(c.x - 18 * s, c.y - 18 * s, 36 * s, 36 * s);
      g.fillStyle = '#3a2a20';
      g.fillRect(c.x - 4 * s, c.y - 7 * s, 8 * s, 2 * s);
      g.fillStyle = `rgba(${col},${(0.9 * flick).toFixed(3)})`;
      g.beginPath(); g.ellipse(c.x, c.y, 3.2 * s, 4.6 * s, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3a2a20';
      g.fillRect(c.x - 4 * s, c.y + 4 * s, 8 * s, 2 * s);
      g.restore();
    }
  }

  /**
   * 地面の切り口（2026-12-18）：地下にいるとき、地下より手前（南）の地上のマスに、高さ 0 の暗い土の面（ふた）を描く。
   *   床の絵は 1 枚で先に描くので、前は、手前の地面に隠れるはずの地下の床・壁が透けて、階段の壁のわきにすき間が見えていた。
   *   行の順（奥から手前）に描くので、奥の地下は、手前の地面の陰に正しく隠れる。地下のふちには、切り口の線。主人公より手前の行は描かない（切りとった断面）
   */
  cellarCapRow(g, map, y, xa, xb, camX, camYt, meadow) {
    if (y < 0 || y >= map.h) return;
    if (this.heroPos && y > Math.round(this.heroPos.y)) return;   // 主人公より手前（カメラとのあいだ）の地面は、切りとって描かない（地下の中が見えるように。カメラのすぐ下の面は、画面いっぱいに広がっていた）
    const mask = cellarCapMask(map);
    const T = this.B.tile.size;
    let any = false;
    for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) if (mask[y * map.w + x]) { any = true; break; }
    if (!any) return;
    const k = Math.min(1, ((this.cellarK ?? 0) - 0.5) * 4);
    const city = map.dcfg?.layout === 'district';
    const fill = meadow ? '#15110b' : city ? '#110c18' : '#120c1a';
    const lip = meadow ? 'rgba(120, 160, 84, 0.45)' : city ? 'rgba(255, 120, 200, 0.35)' : 'rgba(150, 128, 190, 0.4)';   // 街：歩道のふちに、ネオンの照り返し
    const low = (x, yy) => x >= 0 && yy >= 0 && x < map.w && yy < map.h && !mask[yy * map.w + x] && (map.height[yy * map.w + x] < 0 || (stairAt(map, x, yy)?.bot ?? 0) < 0);
    if (glUnder()) {   // 2026-12-25：GPU の面で（前は、1 行ごとに 2D で描くので、そのたびに、ためた面を貼っていた）
      const al = k * 0.88 * (this._farFade?.(y) ?? 1);
      const cells = [];
      for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) if (mask[y * map.w + x]) cells.push(x);
      const at = (x) => { const x0 = x * T - camX, y0 = y * T - camYt; return [persp.ground(x0, y0, 0), persp.ground(x0 + T, y0, 0), persp.ground(x0 + T, y0 + T, 0), persp.ground(x0, y0 + T, 0)]; };
      const F = tint01(fill, al), L = tint01(lip, al);
      for (const x of cells) glQuad(null, ...at(x), 0, 0, 0, 0, F);
      const line = (p, q, dx, dy) => glQuad(null, { x: p.x - dx, y: p.y - dy }, { x: (dx ? p : q).x + dx, y: (dx ? p : q).y - dy }, { x: q.x + dx, y: q.y + dy }, { x: (dx ? q : p).x - dx, y: (dx ? q : p).y + dy }, 0, 0, 0, 0, L);   // 太さ 1.5 の線（横は上下に、縦は左右に広げる）
      for (const x of cells) {
        const [A, B, C, D] = at(x);
        if (low(x, y - 1)) line(A, B, 0, 0.75);
        if (low(x - 1, y)) line(A, D, 0.75, 0);
        if (low(x + 1, y)) line(B, C, 0.75, 0);
      }
      return;
    }
    const draw = (a) => {
      g.save();
      g.globalAlpha *= a * k * 0.88 * (this._farFade?.(y) ?? 1);   // 少しだけ透かす：奥の地下が、土ごしにうっすら分かる（下りる先の見当がつく）
      g.fillStyle = fill;
      g.strokeStyle = fill;
      g.lineWidth = 1;
      for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
        if (!mask[y * map.w + x]) continue;
        const x0 = x * T - camX;
        const y0 = y * T - camYt;
        const A = persp.ground(x0, y0, 0), B = persp.ground(x0 + T, y0, 0), C = persp.ground(x0 + T, y0 + T, 0), D = persp.ground(x0, y0 + T, 0);
        g.beginPath();
        g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.lineTo(C.x, C.y); g.lineTo(D.x, D.y); g.closePath();
        g.fill();
        g.stroke();   // 継ぎ目のすき間を埋める
      }
      g.strokeStyle = lip;
      g.lineWidth = 1.5;
      g.beginPath();
      for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
        if (!mask[y * map.w + x]) continue;
        const x0 = x * T - camX;
        const y0 = y * T - camYt;
        const A = persp.ground(x0, y0, 0), B = persp.ground(x0 + T, y0, 0), C = persp.ground(x0 + T, y0 + T, 0), D = persp.ground(x0, y0 + T, 0);
        if (low(x, y - 1)) { g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); }
        if (low(x - 1, y)) { g.moveTo(A.x, A.y); g.lineTo(D.x, D.y); }
        if (low(x + 1, y)) { g.moveTo(B.x, B.y); g.lineTo(C.x, C.y); }
      }
      g.stroke();
      g.restore();
    };
    draw(1);
  }

  /**
   * 主人公の姿の窓（2026-12-18）：主人公より手前（カメラ側）に描く段・台・壁から、主人公の姿の所をくり抜く（clip。g.save の中で呼ぶ）。
   *   地下室・階段で、カメラが土の中にあるとき、手前の段・壁の面が主人公に重なって見えなくなっていた。ステージ 2 以降の地下・高低差でも使う
   */
  heroWindowDraw(g, draw) {
    const b = this._heroBox;
    if (!b) { draw(1); return; }
    const w = this.B.tile.spriteW * b.s * 0.4;   // 姿をちょうど包む楕円（足もとから頭の上まで）
    const h = this.B.tile.spriteH * b.s * 1.04;
    const cx = b.x;
    const cy = b.y - h * 0.47;
    // ふちをぼかす：姿の楕円の外がわに、だんだん薄くなる輪（くっきりした穴にすると、暗い楕円が目立った）。姿の楕円の中は描かない
    const S = [1.4, 1.2, 1];
    const K = [1, 0.55, 0.25];
    const ell = (sc) => { g.moveTo(cx + w * sc, cy); g.ellipse(cx, cy, w * sc, h * 0.56 * sc, 0, 0, Math.PI * 2); g.closePath(); };
    for (let r = 0; r < S.length; r++) {
      g.save();
      g.beginPath();
      if (r === 0) { g.rect(-4000, -4000, 12000, 12000); ell(S[0]); } else { ell(S[r - 1]); ell(S[r]); }
      g.clip('evenodd');
      draw(K[r]);
      g.restore();
    }
  }

  /** 穴 1 マス（levels3d の drawPitPersp と同じ引数）。glA：GPU にためるときの濃さ（null なら 2D） */
  pit(g, P, x0, y0, T, D, opts, glA = null) {
    if (glA == null) { drawPitPersp(g, P, x0, y0, T, D, opts); return; }
    if (drawPitGL(P, x0, y0, T, D, opts, glA)) return;
    g.save();   // 床の絵が、アトラスに入りきらない：2D で
    g.globalAlpha = glA;
    drawPitPersp(g, P, x0, y0, T, D, opts.water ? { ...opts, cap: waterCapArt(opts.water.look, T, opts.water.x, opts.water.y, opts.water.time) } : opts);
    g.restore();
  }

  /** 段・高い所・穴の 1 マス（2D）。glA：GPU にためるときの濃さ（低い床・水・草原の地下の柱だけ。null なら 2D） */
  levelCell2D(g, map, exp, x, y, i, camX, camY, kind, mansion, PAL, RH, solid, inside, capOf, glA = null, time = 0) {
    const T = this.B.tile.size;
    const hall = castleHallCell(map, x, y);   // 淫魔城の大階段（2026-12-05）：どの階でも赤い絨毯の段。カメラが段の中まで下りるので、穴の口で切らない
    if (hall) PAL = RELIEF_PAL.brothel;
    {
      const x0 = x * T - camX;
      const y0 = y * T - camY;
      const dim = !map.visible[i];
      if (kind === 'meadow' && map.tiles[i] === TILE.WALL && map.deco[i] === DECO.NONE && map.height?.[i] < 0) { this.cavePillar2D(g, map, x, y, i, x0, y0, T, RH, PAL, inside, capOf, dim, glA); return; }
      const st = stairAt(map, x, y);
      if (st && st.bot < 0) {   // 下る段（窪地・地下室への階段）：穴の内側の壁を先に
        const higherS = (dx, dy) => { const nx = x + dx; const ny = y + dy; if (!inside(nx, ny)) return true; return map.tiles[ny * map.w + nx] === TILE.WALL || levelAt(map, nx, ny) > st.bot; };
        drawPitPersp(g, persp, x0, y0, T, -st.bot * RH, { walls: { n: higherS(0, -1) && !stairAt(map, x, y - 1) && !spanAbove(map, x, y), w: higherS(-1, 0) && !stairAt(map, x - 1, y), e: higherS(1, 0) && !stairAt(map, x + 1, y) }, dim, wallCol: (mansion && bathRoomAt(exp, x, y) ? RELIEF_PAL.bath : PAL).pitWall, northCol: (mansion && bathRoomAt(exp, x, y) ? RELIEF_PAL.bath : PAL).pitNorth, lipCol: (mansion && bathRoomAt(exp, x, y) ? RELIEF_PAL.bath : PAL).edge, noClip: hall || (this.cellarK ?? 0) > 0.5, masonry: kind !== 'meadow', wallArt: kind === 'meadow' ? caveWallArt(map.terrain, T, -st.bot * RH, Math.floor(tileHash(x, y, 7301) * 3)) : null });
      }
      if (st?.ladder) {   // 梯子（2026-12-03）：高い台の壁に立てかける。床は、ふつうの床の絵（裏の絵）
        drawLadderPersp(g, persp, x0, y0, T, RH, st, { dim, ...(mansion ? { rail: '#7a3a2a', rung: '#d8a060' } : kind === 'meadow' ? { rail: '#6a4a2a', rung: '#a8804a' } : {}) });
        return;
      }
      if (st) {
        const pink = hasBalconyNear(map, x, y);   // 大広間・屋敷の回廊は、桃色の大理石
        drawStairPersp(g, persp, x0, y0, T, RH, st, { dim, open: { w: !solid(x - 1, y), e: !solid(x + 1, y), s: !solid(x, y + 1) }, noClip: hall || (this.cellarK ?? 0) > 0.5, ...(mansion && shrineRoomAt(exp, x, y) ? RELIEF_PAL.shrine.stair : mansion && bathRoomAt(exp, x, y) ? RELIEF_PAL.bath.stair : pink || mansion ? {} : PAL.stair) });   // 狐の社：石段（2026-12-03）
        return;
      }
      const lv = levelAt(map, x, y);
      if (lv > 0) {
        const low = (dx, dy) => !solid(x + dx, y + dy) && standTop(map, x + dx, y + dy) < lv;   // 2026-12-03：となりの段より高ければ、段の上の高さまで面を見せる
        // 手すりの台：となりの回廊の床の絵を借りる
        let src = [x, y];
        if (map.deco[i] === DECO.RAIL || map.tiles[i] === TILE.WALL) {
          for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
            const k = (y + dy) * map.w + x + dx;
            if (inside(x + dx, y + dy) && map.tiles[k] !== TILE.WALL && levelAt(map, x + dx, y + dy) > 0) { src = [x + dx, y + dy]; break; }
          }
        }
        const cap = capOf(x, src[0], src[1]);
        const H = lv * RH;
        const P2 = map.deco[i] === DECO.BALCONY || map.deco[i] === DECO.RAIL ? RELIEF_PAL.balcony : mansion && shrineRoomAt(exp, x, y) ? RELIEF_PAL.shrine : PAL;   // 狐の社の高台：石垣（2026-12-03）
        // 2026-12-03：横・手前の面は、となりの床の高さまで（重なった段で、下の段の上面を塗りつぶさない）
        const nbH = (dx, dy) => (solid(x + dx, y + dy) ? 0 : Math.max(0, standTop(map, x + dx, y + dy)) * RH);
        const baseW = nbH(-1, 0);
        const baseE = nbH(1, 0);
        const baseS = nbH(0, 1);
        const rf = kind === 'dungeon' && P2 === PAL && this._real ? reliefFaceArt(this._real, T, RH) : null;   // 段の面の石積み（2026-12-17）
        const ef = kind === 'meadow' && this._real ? earthFaceArt(map.terrain, T, RH, lv, Math.floor(tileHash(x, y, 7302) * 3)) : null;   // 草原の段の面：草のふち・土・岩（2026-12-18）
        drawBox(g, persp, x0, y0, T, H, { cap, faceColor: P2.face, sideColor: P2.side, showW: low(-1, 0), showE: low(1, 0), showS: low(0, 1), baseW, baseE, baseS, ...(rf ? { face: rf, sideImg: rf, stories: lv / 2, lit: true } : ef ? { face: ef, sideImg: ef, stories: 1, lit: true } : {}) });
        if (low(0, 1)) { const a = persp.ground(x0, y0 + T, H); const b = persp.ground(x0 + T, y0 + T, H); g.fillStyle = P2.edge; g.fillRect(a.x, a.y, b.x - a.x, Math.max(1, (kind === 'meadow' ? 4 : 2) * a.s)); }
        if (dim) shadeBoxPersp(g, persp, x0, y0, x0 + T, y0 + T, Math.min(baseW, baseE, baseS), H, 'rgba(0,0,0,0.5)');   // 2026-12-03：箱の輪郭で（前は画面の四角で、まわりの床まで暗くなっていた）
        return;
      }
      // 低い床
      const higher = (dx, dy) => {
        const nx = x + dx;
        const ny = y + dy;
        if (!inside(nx, ny)) return true;
        const s2 = stairAt(map, nx, ny);
        const k2 = ny * map.w + nx;
        if (map.tiles[k2] === TILE.WALL && map.deco[k2] === DECO.WATER && map.height?.[k2] < 0) return false;   // 地下の水路・水槽（2026-12-18）：水面は通路より低い
        return s2 ? s2.bot > lv : levelAt(map, nx, ny) > lv || map.tiles[ny * map.w + nx] === TILE.WALL;
      };
      if (map.tiles[i] === TILE.WALL && map.deco[i] === DECO.WATER) { this.canalCell2D(g, map, x, y, i, lv, x0, y0, T, RH, PAL, higher, inside, kind, glA); return; }
      const cf = glA != null && kind === 'dungeon' ? chasmAt(map, x, y) : null;
      this.pit(g, persp, x0, y0, T, -lv * RH, { cap: capOf(x), over: cf ? (h, a) => chasmGlowGL(persp, x0, y0, T, h, { x, y, time, fill: cf }, a) : null, walls: { n: higher(0, -1) && !(map.height[(y - 1) * map.w + x] < 0 && map.tiles[(y - 1) * map.w + x] === TILE.WALL) && !spanAbove(map, x, y), w: higher(-1, 0), e: higher(1, 0) }, dim, wallCol: PAL.pitWall, northCol: PAL.pitNorth, lipCol: PAL.edge, noClip: hall || (this.cellarK ?? 0) > 0.5 || (inside(x, y + 1) && map.tiles[(y + 1) * map.w + x] !== TILE.WALL && (stairAt(map, x, y + 1) ? stairAt(map, x, y + 1).bot <= lv : levelAt(map, x, y + 1) <= lv)), wallsAlpha: (this.cellarK ?? 0) > 0.5 && this.heroPos && y > Math.round(this.heroPos.y) ? 0.18 : 1, masonry: kind !== 'meadow', wallArt: kind === 'meadow' ? caveWallArt(map.terrain, T, -lv * RH, Math.floor(tileHash(x, y, 7301) * 3)) : null }, glA);   // 2026-12-15：石積みの目地   // 2026-12-03：南も同じ低さ（縦に続く溝）なら、手前のふちで切らない（前は、細い溝の底が見えず真っ黒）
      if (map.deco[i] === DECO.BRIDGE && lv < 0) this.underBridgesRow(g, map, y, x, x, { x: camX, y: camY }, 'back');   // 地下水路の石橋（2026-12-18）：アーチと奥の手すり
    }
  }

  /**
   * 地下の壁・本棚・鉄格子・樽の 1 マスを、GPU で（2026-12-25）。ためられたら true（false なら、呼んだ所が 2D で描く）
   *   wb：地下の床の高さ（0 なら地上。地上の鉄格子も、ここで）。地上から見るとき（cellarK < 0.5）は、手前の床のふちより下を描かない
   *   前は、主人公より手前の壁を、姿の所をくり抜くために、2D で 3 回重ねて描いていた（heroWindowDraw）。GPU なら、点ごとに溶ける
   */
  underWallGL(map, x, y, cam, wb, { alpha = 1, dim = false, time = 0, WH = 110, h = null, shelf = map.deco[y * map.w + x] === DECO.SHELF } = {}) {
    if (!glUnder()) return false;
    const T = this.B.tile.size;
    const i = y * map.w + x;
    const dk = map.deco[i];
    const x0 = x * T - cam.x, y0 = y * T - cam.y;
    const P = wb ? { ...persp, ground: (wx, wy, hh = 0) => persp.ground(wx, wy, hh + wb) } : persp;
    const thing = dk === DECO.BARS || dk === DECO.BARREL;
    glFx(y, thing ? 1 : this._alphas?.kindOf(i) ?? 0, this._farFog?.(y) ?? 0);
    if (wb && (this.cellarK ?? 0) < 0.5) glClipBelow(persp.ground(x0, y0 + T, 0).y);
    const ok = dk === DECO.BARS ? drawBarsGL(map, x, y, T, P, cam, { dim, alpha, h })
      : dk === DECO.BARREL ? drawCellarBarrelsGL(P, x0, y0, T, x * 31 + y * 17, { dim, alpha })
      : drawWallGL(map, x, y, T, P, cam, { time, dim, shelf, alpha, WH: wb ? Math.min(WH, -wb) : WH });
    glClipBelow();
    glFx();
    return ok;
  }

  /** 草原の地下の柱（2026-12-18）：ほら穴の中の、土と岩の柱・根のトンネルの太い根の柱。地下の床から地面の高さまで（上は草） */
  cavePillar2D(g, map, x, y, i, x0, y0, T, RH, PAL, inside, capOf, dim, glA = null) {
    const base = map.height[i] * RH;
    const P2 = Object.create(persp);
    P2.ground = (wx, wy, hh = 0) => persp.ground(wx, wy, hh + base);
    const open = (dx, dy) => { const nx = x + dx, ny = y + dy; if (!inside(nx, ny)) return false; const k = ny * map.w + nx; return (map.tiles[k] !== TILE.WALL || map.deco[k] === DECO.WATER) && map.height[k] < 0; };
    const ef = earthFaceArt(map.terrain, T, RH, -map.height[i], Math.floor(tileHash(x, y, 7302) * 3));
    const c0 = capOf(x);
    const opts = { cap: c0, faceColor: PAL.face, sideColor: PAL.side, showW: open(-1, 0), showE: open(1, 0), showS: open(0, 1), ...(ef ? { face: ef, sideImg: ef, stories: 1, lit: true } : {}) };
    if (glA != null) {
      const cap = c0?.img ? c0 : glSnap(c0);   // 覚えた絵のページ（tileSlot）はそのまま。使い回しのキャンバスは、いまの中身を写す
      if (cap && drawBoxGL(P2, x0, y0, T, -base, { ...opts, cap }, { alpha: glA, tint: dim ? [0.5, 0.5, 0.5] : null })) return;
      g.save();
      g.globalAlpha = glA;
      this.cavePillar2D(g, map, x, y, i, x0, y0, T, RH, PAL, inside, capOf, dim);
      g.restore();
      return;
    }
    drawBox(g, P2, x0, y0, T, -base, opts);
    if (dim) shadeBoxPersp(g, P2, x0, y0, x0 + T, y0 + T, 0, -base, 'rgba(0,0,0,0.5)');
  }

  /**
   * 地下の水路・水槽の 1 マス（2026-12-18）：通路の高さまでの穴（まわりの岩の面）→ その底から、さらに WATER_DROP 低い水面（水路のふちの石の面）
   */
  canalCell2D(g, map, x, y, i, lv, x0, y0, T, RH, PAL, higher, inside, kind = 'dungeon', glA = null) {
    const dim = !map.visible[i];
    const D0 = -lv * RH;
    const rockAt = (dx, dy) => { const nx = x + dx, ny = y + dy; if (!inside(nx, ny)) return true; const k = ny * map.w + nx; return map.tiles[k] === TILE.WALL && map.deco[k] !== DECO.WATER; };
    const waterAt = (dx, dy) => { const nx = x + dx, ny = y + dy; if (!inside(nx, ny)) return false; const k = ny * map.w + nx; return map.tiles[k] === TILE.WALL && map.deco[k] === DECO.WATER; };
    const cellar = (this.cellarK ?? 0) > 0.5;
    this.pit(g, persp, x0, y0, T, D0, { walls: { n: rockAt(0, -1) && !(map.height[(y - 1) * map.w + x] < 0), w: rockAt(-1, 0), e: rockAt(1, 0) }, dim, wallCol: PAL.pitWall, northCol: PAL.pitNorth, lipCol: PAL.edge, noClip: cellar || waterAt(0, 1) || !rockAt(0, 1), wallsAlpha: cellar && this.heroPos && y > Math.round(this.heroPos.y) ? 0.18 : 1, masonry: kind !== 'meadow', wallArt: kind === 'meadow' ? caveWallArt(map.terrain, T, D0, Math.floor(tileHash(x, y, 7301) * 3)) : null }, glA);   // 2026-12-18：草原の地下の水は、土と岩の壁
    const P2 = Object.create(persp);
    P2.ground = (wx, wy, hh = 0) => persp.ground(wx, wy, hh - D0);
    const time = performance.now() / 1000;
    const water = glA != null && this._real ? { look: this._real, x, y, time } : null;   // GPU：水の絵を毎コマ送らない（ui/pitGL.js の waterGL）
    const cap = !water && this._real ? waterCapArt(this._real, T, x, y, time) : null;
    this.pit(g, P2, x0, y0, T, WATER_DROP, { cap, water, walls: { n: !waterAt(0, -1), w: !waterAt(-1, 0), e: !waterAt(1, 0) }, dim, wallCol: this._real?.canalWall ?? '#4a3c64', northCol: this._real?.canalNorth ?? '#5a4a78', lipCol: 'rgba(230,214,255,0.55)', noClip: waterAt(0, 1), masonry: false }, glA);
    void higher;
  }

  /** 地下水路の石橋（2026-12-18）：part 'back'（アーチ・奥の手すり。床のあと）／'front'（手前の手すり。キャラのあと）。橋の床の高さで */
  underBridgesRow(g, map, y, xa, xb, cam, part) {
    if (y < 0 || y >= map.h) return;
    const T = this.B.tile.size;
    const RH = levelH(map, this.B.render.persp);
    for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
      const i = y * map.w + x;
      if (map.deco[i] !== DECO.BRIDGE || !(map.height?.[i] < 0) || !map.explored[i]) continue;
      if (part === 'front' && (this.cellarK ?? 0) < 0.5) continue;
      const base = map.height[i] * RH;
      const P2 = Object.create(persp);
      P2.ground = (wx, wy, hh = 0) => persp.ground(wx, wy, hh + base);
      drawRiverBridgePersp(g, P2, map, x, y, T, cam, { part, dim: !map.visible[i], style: this._real?.bridge ?? 'stone', alpha: this._farFade?.(y) ?? 1 });   // 橋の形はマップごと（石橋・鉄の格子橋・朱塗りの橋）
    }
  }

  /** 高い所の箱 1 マスを GPU で（描けたら true） */
  raisedBoxGL(map, exp, x, y, camX, camY, kind, PAL, RH, solid, inside, capOf, al) {
    if (castleHallCell(map, x, y)) PAL = RELIEF_PAL.brothel;
    const T = this.B.tile.size;
    const i = y * map.w + x;
    const lv = levelAt(map, x, y);
    const low = (dx, dy) => !solid(x + dx, y + dy) && standTop(map, x + dx, y + dy) < lv;
    let src = [x, y];
    if (map.deco[i] === DECO.RAIL || map.tiles[i] === TILE.WALL) {
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
        const k = (y + dy) * map.w + x + dx;
        if (inside(x + dx, y + dy) && map.tiles[k] !== TILE.WALL && levelAt(map, x + dx, y + dy) > 0) { src = [x + dx, y + dy]; break; }
      }
    }
    const c0 = capOf(x, src[0], src[1]);
    const cap = c0?.img ? c0 : glSnap(c0);   // 覚えた絵のページ（tileSlot）はそのまま。使い回しのキャンバスは、いまの中身を写す
    if (!cap) return false;
    const H = lv * RH;
    const mansion = kind === 'mansion';
    const P2 = map.deco[i] === DECO.BALCONY || map.deco[i] === DECO.RAIL ? RELIEF_PAL.balcony : mansion && shrineRoomAt(exp, x, y) ? RELIEF_PAL.shrine : PAL;
    const nbH = (dx, dy) => (solid(x + dx, y + dy) ? 0 : Math.max(0, standTop(map, x + dx, y + dy)) * RH);
    const x0 = x * T - camX;
    const y0 = y * T - camY;
    const tint = map.visible[i] ? [1, 1, 1] : [0.5, 0.5, 0.5];
    const rf = kind === 'dungeon' && P2 === PAL && this._real ? reliefFaceArt(this._real, T, RH) : null;   // 段の面の石積み（2026-12-17）
    const ef = kind === 'meadow' && this._real ? earthFaceArt(map.terrain, T, RH, lv, Math.floor(tileHash(x, y, 7302) * 3)) : null;   // 草原の段の面（2026-12-18）
    if (!drawBoxGL(persp, x0, y0, T, H, { cap, faceColor: P2.face, sideColor: P2.side, showW: low(-1, 0), showE: low(1, 0), showS: low(0, 1), baseW: nbH(-1, 0), baseE: nbH(1, 0), baseS: nbH(0, 1), ...(rf ? { face: rf, sideImg: rf, stories: lv / 2, lit: true } : ef ? { face: ef, sideImg: ef, stories: 1, lit: true } : {}) }, { alpha: al, tint })) return false;
    if (low(0, 1)) {
      const a = persp.ground(x0, y0 + T, H);
      const b = persp.ground(x0 + T, y0 + T, H);
      const h = Math.max(1, (kind === 'meadow' ? 4 : 2) * a.s);
      const c = hexRgb01(P2.edge);
      glQuad(null, a, b, { x: b.x, y: a.y + h }, { x: a.x, y: a.y + h }, 0, 0, 0, 0, [c[0] * tint[0], c[1] * tint[1], c[2] * tint[2], al]);
    }
    return true;
  }

  /**
   * 天井の高い広間のシャンデリア（2026-12-02）：広間のまん中の上、高い所に吊る金の輪と桃色の灯。鎖は上へ（画面の外へ）のびる。
   *   床に、やわらかな桃色の光の輪
   */
  /**
   * 明かり（2026-12-03。ui/mapRealism.drawLightMap）：画面の座標の明かりの一覧
   *   壁の燭台（床に横長の光だまり＋壁を照らす光）・シャンデリア（部屋いっぱいの光）・主人公の手もと（小さな明かり）
   */
  lightsPersp(map, exp, xa, xb, ya, yb, camX, camYt, WH, time) {
    const T = this.B.tile.size;
    const out = [];
    const at = (wx, wy, h = 0) => viewZoom.zoomOnly(persp.ground(wx - camX, wy - camYt, h));
    const k = viewZoom.k;
    const noTorch = map.dcfg?.layout === 'district' || map.stageId === 'meadow' || map.look === 'camp';   // 街・草原の壁には、燭台は無い
    const tCol = this._atmos?.torch ?? '255,140,200';   // 燭台の光の色（マップごと。2026-12-24）
    for (let y = Math.max(0, ya - 2); y <= Math.min(map.h - 1, yb + 1); y++) {
      for (let x = Math.max(0, xa - 2); x <= Math.min(map.w - 1, xb + 2); x++) {
        const i = y * map.w + x;
        if (noTorch || !map.explored[i] || !torchAt(map, x, y) || shrineWallAt(exp, map, x, y) || manorNoTorch(exp, map, x, y)) continue;   // 狐の社の土塀には、燭台が無い（2026-12-03）。屋敷の窓・扉の上も（2026-12-08）
        const flick = 1 + 0.06 * Math.sin(time * 9 + x * 31 + y) + 0.04 * Math.sin(time * 15.3 + x * 7);
        const mt = persp.ground(x * T + T / 2 - camX, (y + 1) * T - camYt, Math.min(WH * 0.6, 110));
        const melt = meltAt(mt.x, mt.y, y, 0);   // 2026-12-24：主人公の手前で溶けている壁の燭台は、光も弱く（光だけが宙に浮かない）
        const dim = (map.visible[i] ? 1 : 0.6) * melt;
        const dimF = (map.visible[i] ? 1 : 0.6) * (0.45 + 0.55 * melt);
        const f = at(x * T + T / 2, (y + 1) * T + T * 0.6);   // 床の光だまり
        out.push({ x: f.x, y: f.y, r: T * 3.0 * f.s * k * flick, ry: T * 1.5 * f.s * k * flick, i: 0.95 * dimF, col: tCol, glow: 0.16 * dimF });
        const w = at(x * T + T / 2, (y + 1) * T, Math.min(WH * 0.6, 110));   // 燭台のまわりの壁
        out.push({ x: w.x, y: w.y, r: T * 1.7 * w.s * k * flick, i: 0.9 * dim, col: tCol, glow: 0.2 * dim });
      }
    }
    // 2026-12-10：景色の灯（水晶・篝火・ろうそく。ui/voidScenery.js）・橋の親柱の灯・裂け目の底の光
    for (const L of voidLights) { const q = viewZoom.zoomOnly(L); out.push({ x: q.x, y: q.y, r: L.r * k, i: L.i, col: L.col, glow: L.glow }); }
    if (this._real && (this.cellarK ?? 0) >= 0.5) for (const L of waterLights(map, this._real, T, xa, xb, ya, yb, at, k, levelH(map, this.B.render.persp))) out.push(L);
    if (this._real?.lamp && (this.cellarK ?? 0) >= 0.5) for (const L of underLampLights(map, this._real, T, xa, xb, ya, yb, at, k, levelH(map, this.B.render.persp), time)) out.push(L);   // 街の地下の吊り灯（2026-12-18）   // 地下の水面の明かり（2026-12-18）
    if (this._real) for (const L of shaftLights(map, this._real, T, xa, xb, ya, yb, at, k, WH, (this.cellarK ?? 0) >= 0.5, levelH(map, this.B.render.persp))) out.push(L);   // 光の差しこみ（2026-12-17。地下は格子から：2026-12-18）
    if (map.height) {
      const RHl = levelH(map, this.B.render.persp);
      for (let y = Math.max(0, ya - 1); y <= Math.min(map.h - 1, yb + 1); y++) for (let x = Math.max(0, xa - 1); x <= Math.min(map.w - 1, xb + 1); x++) {
        const i = y * map.w + x;
        if (!map.explored[i]) continue;
        const sp = spanAt(map, x, y);
        if (sp) {
          const endA = sp.dir === 'ew' ? !spanAt(map, x - 1, y) : !spanAt(map, x, y - 1);
          const endB = sp.dir === 'ew' ? !spanAt(map, x + 1, y) : !spanAt(map, x, y + 1);
          if (endA || endB) {
            const q = at(x * T + T / 2, y * T + T / 2, sp.own * RHl + 36);
            out.push({ x: q.x, y: q.y, r: T * 1.6 * q.s * k, i: 0.55, col: '255,150,205', glow: 0.12 });
          }
          continue;
        }
        const cf = (x + y) % 2 === 0 ? chasmAt(map, x, y) : null;
        if (cf === 'abyss' || cf === 'spring') {
          const q = at(x * T + T / 2, y * T + T / 2, levelAt(map, x, y) * RHl);
          out.push({ x: q.x, y: q.y, r: T * 1.4 * q.s * k, ry: T * 0.9 * q.s * k, i: cf === 'spring' ? 0.55 : 0.45, col: cf === 'spring' ? '255,170,210' : '255,90,180', glow: 0.1 });
        }
      }
    }
    // 屋敷の高窓（2026-12-08。dungeon/mansionRooms.mansionFloorDecor）：窓の手前の床に、青白い月の光
    const mw = this._atmos ? null : exp?.mansion?.decor?.windows;   // 2026-12-24：窓の光は windowLights が、時刻の色で
    if (map.camp && this._atmos) for (const L of campLights(map, { T, at, k, time })) out.push(L);   // 野営地の焚き火・ランタン（2026-12-24）
    if (this._wins) for (const L of windowLights(map, this._atmos, this._wins, { T, xa, xb, ya, yb, at, k })) out.push(L);
    if (mw?.size) for (const wi of mw) {
      const x = wi % map.w; const y = Math.floor(wi / map.w);
      if (x < xa - 2 || x > xb + 2 || y < ya - 2 || y > yb + 1 || !map.explored[wi]) continue;
      const dim = map.visible[wi] ? 1 : 0.6;
      const f = at(x * T + T / 2, (y + 2) * T);
      out.push({ x: f.x, y: f.y, r: T * 2.1 * f.s * k, ry: T * 1.6 * f.s * k, i: 0.85 * dim, col: '170,180,255', glow: 0.1 * dim });
      const wg = at(x * T + T / 2, (y + 1) * T, Math.min(WH * 0.55, 100));   // 窓のまわりの壁
      out.push({ x: wg.x, y: wg.y, r: T * 1.3 * wg.s * k, i: 0.6 * dim, col: '180,190,255', glow: 0.12 * dim });
    }
    // 狐の社（中庭。2026-12-03）：月の明かり（部屋ぜんぶを淡く）・石灯籠の灯・鳥居の足もとの朱の光
    for (const r of shrineRooms(exp)) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = T * Math.max(r.w, r.h) * 0.62 * m.s * k;
      out.push({ x: m.x, y: m.y, r: R, ry: R * 0.62, i: 0.75, col: '205,220,255', glow: 0.06 });
    }
    for (let y = Math.max(0, ya - 2); y <= Math.min(map.h - 1, yb + 1); y++) {
      for (let x = Math.max(0, xa - 3); x <= Math.min(map.w - 1, xb + 3); x++) {
        const i = y * map.w + x;
        const d = map.deco[i];
        if (!map.explored[i] || (d !== DECO.LANTERN && d !== DECO.TORII)) continue;
        if (d === DECO.TORII && !shrineRoomAt(exp, x, y)) continue;
        const dim = map.visible[i] ? 1 : 0.6;
        const flick = 1 + 0.07 * Math.sin(time * 7 + x * 13 + y);
        const lift = Math.max(0, liftAt(map, x, y, this.B.render.persp));   // 2026-12-03：高台の上の石灯籠は、自分のマスに高さがある
        const f = at(x * T + T / 2, y * T + T / 2, lift);
        if (d === DECO.LANTERN) {
          out.push({ x: f.x, y: f.y, r: T * 2.4 * f.s * k * flick, ry: T * 1.3 * f.s * k * flick, i: 0.9 * dim, col: '255,170,100', glow: 0.14 * dim });
          const w = at(x * T + T / 2, y * T + T / 2, lift + 72);
          out.push({ x: w.x, y: w.y, r: T * 1.2 * w.s * k * flick, i: 0.8 * dim, col: '255,200,130', glow: 0.22 * dim });
        } else out.push({ x: f.x, y: f.y, r: T * 2.2 * f.s * k, ry: T * 1.0 * f.s * k, i: 0.7 * dim, col: '255,130,100', glow: 0.1 * dim });
      }
    }
    // 書庫（2026-12-03）：読書机の緑のランプ（暖かい光）・本棚の列のあいだの、うすい暖色
    for (let y = Math.max(0, ya - 2); y <= Math.min(map.h - 1, yb + 1); y++) {
      for (let x = Math.max(0, xa - 3); x <= Math.min(map.w - 1, xb + 3); x++) {
        const i = y * map.w + x;
        if (!map.explored[i] || map.deco[i] !== DECO.DESK) continue;
        const dim = map.visible[i] ? 1 : 0.6;
        const L = deskLampSpot(x, y, T);
        const f = at(x * T + T / 2, y * T + T / 2);
        out.push({ x: f.x, y: f.y, r: T * 3.4 * f.s * k, ry: T * 2.0 * f.s * k, i: 1 * dim, col: '255,200,130', glow: 0.16 * dim });
        const w = at(L.wx, L.wy, L.h);
        out.push({ x: w.x, y: w.y, r: T * 1.4 * w.s * k, i: 0.85 * dim, col: '255,220,160', glow: 0.24 * dim });
      }
    }
    for (const r of roomsOfKind(exp, 'library')) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = T * Math.max(r.w, r.h) * 0.5 * m.s * k;
      out.push({ x: m.x, y: m.y, r: R, ry: R * 0.6, i: 0.55, col: '255,190,140', glow: 0.04 });
    }
    // 大浴場（2026-12-03）：湯の桃色の光（部屋ぜんぶ）と、湯船のところどころの揺らめき
    for (const r of roomsOfKind(exp, 'bath')) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = T * Math.max(r.w, r.h) * 0.6 * m.s * k;
      out.push({ x: m.x, y: m.y, r: R, ry: R * 0.62, i: 0.85, col: '255,170,215', glow: 0.1 });
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const i = y * map.w + x;
        if (map.deco[i] !== DECO.WATER || map.tiles[i] !== TILE.WALL || (x * 7 + y * 3) % 5 !== 0 || !map.explored[i]) continue;
        const sh = 1 + 0.12 * Math.sin(time * 1.7 + x * 1.3 + y);
        const f = at(x * T + T / 2, y * T + T / 2);
        out.push({ x: f.x, y: f.y, r: T * 1.5 * f.s * k * sh, ry: T * 0.9 * f.s * k * sh, i: 0.55 * (map.visible[i] ? 1 : 0.6), col: '255,150,205', glow: 0.12 });
      }
    }
    // 礼拝堂（2026-12-03）：ステンドグラスの色の光（床）・祭壇の灯・部屋の、うすい青紫
    // 庭園（2026-12-03）：月の明かり（部屋ぜんぶ）・街灯の暖かい灯
    for (const kind of ['chapel', 'garden', 'greenhouse']) for (const r of roomsOfKind(exp, kind)) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = T * Math.max(r.w, r.h) * 0.6 * m.s * k;
      out.push({ x: m.x, y: m.y, r: R, ry: R * 0.62, i: kind === 'chapel' ? 0.6 : 0.8, col: kind === 'garden' ? '200,215,255' : kind === 'greenhouse' ? '200,240,220' : '190,170,255', glow: kind === 'greenhouse' ? 0.08 : 0.05 });
    }
    for (let y = Math.max(0, ya - 2); y <= Math.min(map.h - 1, yb + 1); y++) {
      for (let x = Math.max(0, xa - 3); x <= Math.min(map.w - 1, xb + 3); x++) {
        const i = y * map.w + x;
        const d = map.deco[i];
        if (!map.explored[i] || (d !== DECO.GLASS && d !== DECO.ALTAR && d !== DECO.GLAMP && d !== DECO.CANDELA)) continue;
        const dim = map.visible[i] ? 1 : 0.6;
        const f = at(x * T + T / 2, y * T + T / 2);
        if (d === DECO.GLASS) {
          const col = GLASS_COLS[(x * 7 + y * 3) % GLASS_COLS.length];
          out.push({ x: f.x, y: f.y, r: T * 1.3 * f.s * k, ry: T * 0.9 * f.s * k, i: 0.5 * dim, col, glow: 0.14 * dim });
        } else if (d === DECO.CANDELA) {
          out.push({ x: f.x, y: f.y, r: T * 3.0 * f.s * k, ry: T * 1.8 * f.s * k, i: 0.95 * dim, col: '255,200,140', glow: 0.14 * dim });
          const w = at(x * T + T / 2, y * T + T / 2, 110);
          out.push({ x: w.x, y: w.y, r: T * 1.4 * w.s * k, i: 0.85 * dim, col: '255,220,170', glow: 0.24 * dim });
        } else if (d === DECO.ALTAR) {
          out.push({ x: f.x, y: f.y, r: T * 3.2 * f.s * k, ry: T * 1.8 * f.s * k, i: 0.95 * dim, col: '255,170,210', glow: 0.16 * dim });
          const w = at(x * T + T / 2, y * T + 28, 74);
          out.push({ x: w.x, y: w.y, r: T * 1.3 * w.s * k, i: 0.8 * dim, col: '255,150,200', glow: 0.22 * dim });
        } else {
          const L = gardenLampSpot(x, y, T);
          out.push({ x: f.x, y: f.y, r: T * 3.4 * f.s * k, ry: T * 2.0 * f.s * k, i: 0.95 * dim, col: '255,200,140', glow: 0.14 * dim });
          const w = at(L.wx, L.wy, L.h);
          out.push({ x: w.x, y: w.y, r: T * 1.3 * w.s * k, i: 0.85 * dim, col: '255,220,160', glow: 0.24 * dim });
        }
      }
    }
    // 音楽室（2026-12-03）：月の青紫の光（部屋ぜんぶ）・ピアノのまわりの桃色の灯
    // 大食堂（2026-12-03）：テーブルの燭台の暖かい灯（部屋ぜんぶに、うすい暖色）
    // 厨房（2026-12-03）：かまどの火の灯・部屋の暖かい白。洗濯場：窓からの昼の光
    // 研究室（2026-12-03）：大釜の火・魔法陣の光・うすい紫。時計塔：琥珀色の灯と、柱時計の文字盤
    // 肖像画の回廊（2026-12-03）：額ごとの、上からの絵の灯。メイドの寮：あたたかい桃色の灯
    for (const kind of ['music', 'dining', 'kitchen', 'laundry', 'lab', 'clock', 'portrait', 'dorm', 'punish']) for (const r of roomsOfKind(exp, kind)) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = T * Math.max(r.w, r.h) * 0.6 * m.s * k;
      out.push({ x: m.x, y: m.y, r: R, ry: R * 0.62, i: kind === 'music' ? 0.6 : kind === 'kitchen' ? 0.85 : kind === 'laundry' ? 0.95 : kind === 'lab' ? 0.55 : kind === 'clock' ? 0.65 : kind === 'portrait' ? 0.35 : kind === 'dorm' ? 0.85 : kind === 'punish' ? 0.6 : 0.5, col: kind === 'music' ? '180,160,255' : kind === 'kitchen' ? '255,225,200' : kind === 'laundry' ? '225,240,255' : kind === 'lab' ? '190,150,255' : kind === 'clock' ? '255,200,130' : kind === 'dorm' ? '255,200,210' : kind === 'punish' ? '255,90,170' : '255,190,150', glow: kind === 'laundry' ? 0.08 : 0.05 });
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const i = y * map.w + x;
        if (kind === 'lab' && map.explored[i] && map.deco[i] === DECO.RUNE && runeCenterAt(map, x, y)) {
          const f = at(x * T + T / 2, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 2.4 * f.s * k, ry: T * 1.5 * f.s * k, i: 0.8 * (map.visible[i] ? 1 : 0.6), col: '220,140,255', glow: 0.16 });
        }
        if (!map.explored[i] || map.tiles[i] !== TILE.WALL) continue;
        const dim = map.visible[i] ? 1 : 0.6;
        if (kind === 'lab' && map.deco[i] === DECO.CAULDRON) {
          const f = at(x * T + T / 2, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 2.8 * f.s * k, ry: T * 1.7 * f.s * k, i: 0.9 * dim, col: '255,140,190', glow: 0.16 * dim });
          const w = at(x * T + T / 2, y * T + T / 2, CAULDRON_H + 10);
          out.push({ x: w.x, y: w.y, r: T * 1.2 * w.s * k, i: 0.6 * dim, col: '255,170,220', glow: 0.2 * dim });
          continue;
        }
        if (kind === 'portrait' && map.deco[i] === DECO.PORTRAIT && y + 1 < map.h && map.tiles[i + map.w] !== TILE.WALL) {
          const f = at(x * T + T / 2, (y + 1) * T + T * 0.4);
          out.push({ x: f.x, y: f.y, r: T * 1.6 * f.s * k, ry: T * 1.0 * f.s * k, i: 0.75 * dim, col: '255,215,170', glow: 0.12 * dim });
          continue;
        }
        if (kind === 'punish' && map.deco[i] === DECO.HCAGE) {
          const f = at(x * T + T / 2, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 2.2 * f.s * k, ry: T * 1.3 * f.s * k, i: 0.7 * dim, col: '255,120,190', glow: 0.14 * dim });
          continue;
        }
        if (kind === 'clock' && map.deco[i] === DECO.GCLOCK) {
          const w = at(x * T + T / 2, y * T + T / 2 + 6, GCLOCK_FACE_H);
          out.push({ x: w.x, y: w.y, r: T * 1.0 * w.s * k, i: 0.6 * dim, col: '255,220,160', glow: 0.18 * dim });
          continue;
        }
        if (kind === 'music' && map.deco[i] === DECO.PIANO && map.decoAt?.(x - 1, y) !== DECO.PIANO) {
          const pr = map.decoAt?.(x + 1, y) === DECO.PIANO;
          const f = at((x + (pr ? 1 : 0.5)) * T, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 3 * f.s * k, ry: T * 1.8 * f.s * k, i: 0.8 * dim, col: '255,150,210', glow: 0.14 * dim });
          const w = at((x + (pr ? 1 : 0.5)) * T, y * T + T / 2, PIANO_GLOW_H);
          out.push({ x: w.x, y: w.y, r: T * 1.4 * w.s * k, i: 0.6 * dim, col: '230,190,255', glow: 0.2 * dim });
        } else if (kind === 'music' && map.deco[i] === DECO.HARP) {
          const f = at(x * T + T / 2, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 2 * f.s * k, ry: T * 1.2 * f.s * k, i: 0.6 * dim, col: '255,200,230', glow: 0.12 * dim });
        } else if (kind === 'kitchen' && kitchenStoveAt(map, x, y)) {
          const f = at(x * T + T / 2, y * T + T);
          out.push({ x: f.x, y: f.y, r: T * 2.6 * f.s * k, ry: T * 1.5 * f.s * k, i: 0.9 * dim, col: '255,150,110', glow: 0.16 * dim });
          const w = at(x * T + T / 2, y * T + T / 2, COUNTER_H + 20);
          out.push({ x: w.x, y: w.y, r: T * 1.2 * w.s * k, i: 0.6 * dim, col: '255,170,200', glow: 0.18 * dim });
        } else if (kind === 'dining' && diningCandleAt(map, x, y)) {
          const f = at(x * T + T / 2, y * T + T / 2);
          out.push({ x: f.x, y: f.y, r: T * 3 * f.s * k, ry: T * 1.8 * f.s * k, i: 0.9 * dim, col: '255,200,140', glow: 0.14 * dim });
          const w = at(x * T + T / 2, y * T + T / 2, DINING_TABLE_H + 40);
          out.push({ x: w.x, y: w.y, r: T * 1.3 * w.s * k, i: 0.85 * dim, col: '255,220,170', glow: 0.24 * dim });
        }
      }
    }
    // 舞踏室（2026-12-03）：床を巡る、桃色と白のスポット
    for (const r of roomsOfKind(exp, 'ballroom')) {
      if (r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      if (!map.explored[(r.y + (r.h >> 1)) * map.w + r.x + (r.w >> 1)]) continue;
      for (const s of ballroomSpots(r, T, time)) {
        const f = at(s.x, s.y);
        out.push({ x: f.x, y: f.y, r: T * 1.1 * f.s * k, ry: T * 0.75 * f.s * k, i: 0.7, col: s.col, glow: 0.18 });
      }
    }
    for (const ch of noTorch && this._atmos ? [] : chandeliersOf(map, Boolean(this._crypt))) {   // 街・草原には、シャンデリアは無い（部屋のまん中に、光だけが出ていた。2026-12-24）
      if (ch.cy < ya - 2 || ch.cy > yb + 2 || ch.cx < xa - 4 || ch.cx > xb + 4 || !map.explored[ch.cy * map.w + ch.cx]) continue;
      const fH = ch.atrium === 'upper' && ch.H(WH) < 0 ? -(this.B.render.persp.voidDepth ?? 152) : 0;   // 吹き抜けの大シャンデリア：下の階の床を照らす（2026-12-08）
      const f = at(ch.cx * T + T / 2, ch.cy * T + T / 2, fH);
      const R = T * (ch.big ? 7 : ch.hall ? 5.2 : 4.2) * f.s * k;
      const lampC = this._atmos?.lamp ?? '255,190,215';   // シャンデリアの光の色（マップごと。2026-12-24）
      out.push({ x: f.x, y: f.y, r: R, ry: R * 0.55, i: 1, col: lampC, glow: 0.14 });
      const c = at(ch.cx * T + T / 2, ch.cy * T + T / 2, ch.H(WH) * 0.8);
      out.push({ x: c.x, y: c.y, r: R * 0.55, i: 0.85, col: lampC, glow: 0.18 });
    }
    // 淫魔城の下の階：吹き抜けの真下は、上からの光で明るい（2026-12-08）
    if (exp.castleLv?.level === 'lower') for (const r of map.rooms ?? []) {
      if (!r.openAbove || r.y + r.h < ya - 2 || r.y > yb + 2 || r.x + r.w < xa - 4 || r.x > xb + 4) continue;
      const a = at((r.x + 2) * T, (r.y + r.h / 2) * T); const b = at((r.x + r.w - 2) * T, (r.y + r.h / 2) * T);
      const m = at((r.x + r.w / 2) * T, (r.y + r.h / 2) * T);
      const R = Math.abs(b.x - a.x) * 0.62;
      const ry = Math.abs(at((r.x + r.w / 2) * T, (r.y + r.h - 2) * T).y - at((r.x + r.w / 2) * T, (r.y + 2) * T).y) * 0.62 + 1;
      out.push({ x: m.x, y: m.y, r: R, ry: Math.max(ry, R * 0.3), i: 0.8, col: '255,185,220', glow: 0.08 });
    }
    // 主人公の手もと（小さな明かり。足もとが見えるくらい）
    if (exp.hero) {
      const p = this.heroPos ?? { x: exp.hero.tx, y: exp.hero.ty };
      const At = this._atmos;
      const hl = At && map.height ? Math.max(liftAt(map, exp.hero.tx, exp.hero.ty, this.B.render.persp), -9999) : 0;   // 2026-12-24：高い所・地下でも、主人公の所に
      const h = at(p.x * T + T / 2, p.y * T + T * 0.6, hl);
      if (At) {
        const ck3 = this.cellarK ?? 0;
        const out2 = At.outdoor && ck3 < 0.5;
        const need = lightNeed(At, ck3);   // 明るい時刻（西日・朝）の外では、手もとの明かりは要らない（白い丸に見えてしまう）
        out.push({ x: h.x, y: h.y - T * 0.3 * h.s * k, r: T * 2.9 * h.s * k, ry: T * 2.0 * h.s * k, i: (out2 ? 0.13 : 0.5) * need, col: '255,214,196', glow: out2 ? 0 : 0.035 * need });
        out.push({ x: h.x, y: h.y - T * 0.85 * h.s * k, r: T * 1.2 * h.s * k, ry: T * 1.5 * h.s * k, i: 0.6 * need, col: '255,236,232', glow: 0 });   // 主人公の姿
      } else out.push({ x: h.x, y: h.y - T * 0.4 * h.s * k, r: T * 2.6 * h.s * k, ry: T * 2.0 * h.s * k, i: 0.8, col: '255,200,180', glow: 0.05 });
    }
    return out;
  }

  /** 下り階段の口（2026-12-15）：その行の出口のマスに、立体の口と段 */
  stairwellRow(g, map, y, xa, xb, camX, camY, time, pal) {
    if (y < 0 || y >= map.h) return;
    const T = this.B.tile.size;
    for (let x = xa; x <= xb; x++) {
      const i = y * map.w + x;
      if (map.explored[i] && map.tiles[i] === TILE.STAIRS && !stairAt(map, x, y)) drawStairwellPersp(g, persp, x * T - camX, y * T - camY, T, time, { dim: !map.visible[i], seed: x * 31 + y, pal });
    }
  }

  chandelierPersp(g, map, row, camX, camY, time, WH) {
    if (this._castle?.theme === 'garden') return;   // 城門前（外の庭）には、シャンデリアは無い（2026-12-05）
    const list = chandeliersOf(map, Boolean(this._crypt));
    if (!list.length) return;
    const T = this.B.tile.size;
    const hero = this.heroPos;
    for (const hl of list) {
      if (hl.cy !== row || !map.explored[hl.cy * map.w + hl.cx]) continue;
      const wx = hl.cx * T + T / 2 - camX;
      const wy = hl.cy * T + T / 2 - camY;
      const H = hl.H(WH);
      const sway = Math.sin(time * 0.7 + hl.cx) * 3;
      const top = persp.ground(wx + sway, wy, H);
      // 主人公と画面で重なるときは、うすく（姿を隠さない。2026-12-08：大シャンデリアは大きいので、画面の重なりで決める）
      //   2026-12-24：重なりに近づくほど、なめらかに薄く（前は、急に切り替わった）。大シャンデリアは、輪が体をまたぐので、もっと薄く
      let nearK = 0;
      if (hero) {
        const k = hl.big ? 1.75 : 1;
        const hf = persp.ground(hero.x * T + T / 2 - camX, hero.y * T + T - camY, 0); const hh = persp.ground(hero.x * T + T / 2 - camX, hero.y * T + T - camY, 80);
        const bx = 56 * top.s * k; const byT = top.y - 30 * top.s * k; const byB = top.y + 50 * top.s * k;
        const gap = Math.max(Math.abs(hf.x - top.x) - bx - 18 * hf.s, hh.y - byB, byT - hf.y);   // 主人公と、輪のあき（0 より小さければ、重なっている）
        nearK = Math.max(0, Math.min(1, 1 - gap / (48 * hf.s)));
      }
      const floorH = hl.atrium === 'upper' && H < 0 ? -(this.B.render.persp.voidDepth ?? 152) : 0;   // 吹き抜けの大シャンデリア：光は、下の階の床に
      const floor = persp.ground(wx, wy, floorH);
      const s = top.s * (hl.big ? 1.75 : 1);   // 大シャンデリア（2026-12-08）
      g.save();
      if (nearK > 0) g.globalAlpha *= 1 - nearK * (hl.big ? 0.82 : 0.6);
      // 床の光
      g.globalCompositeOperation = 'lighter';
      const gl = g.createRadialGradient(floor.x, floor.y, 4, floor.x, floor.y, T * 2.2 * floor.s);
      gl.addColorStop(0, 'rgba(255,120,180,0.22)');
      gl.addColorStop(1, 'rgba(255,120,180,0)');
      g.fillStyle = gl;
      g.beginPath(); g.ellipse(floor.x, floor.y, T * 2.2 * floor.s, T * 0.8 * floor.s, 0, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = 'source-over';
      // 鎖
      g.strokeStyle = 'rgba(201,162,74,0.85)';
      g.lineWidth = Math.max(1, 2 * s);
      g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(top.x, top.y - (hl.big ? 600 : 200) * s); g.stroke();
      if (hl.big) this.grandChandelierTier(g, top, s, time);
      // 輪（楕円・二重）
      g.strokeStyle = '#e0b85a';
      g.lineWidth = Math.max(1.5, 4 * s);
      g.beginPath(); g.ellipse(top.x, top.y + 10 * s, 46 * s, 12 * s, 0, 0, Math.PI * 2); g.stroke();
      g.lineWidth = Math.max(1, 2 * s);
      g.beginPath(); g.ellipse(top.x, top.y + 22 * s, 28 * s, 7 * s, 0, 0, Math.PI * 2); g.stroke();
      // 灯（ろうそくと、ゆらぐ桃色の炎）
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + time * 0.1;
        const cx = top.x + Math.cos(a) * 46 * s;
        const cy = top.y + 10 * s + Math.sin(a) * 12 * s;
        g.fillStyle = '#fff0f6';
        g.fillRect(cx - 1.5 * s, cy - 8 * s, 3 * s, 8 * s);
        const fl = 0.8 + 0.2 * Math.sin(time * 9 + k * 1.7);
        const fg = g.createRadialGradient(cx, cy - 11 * s, 0, cx, cy - 11 * s, 9 * s);
        fg.addColorStop(0, `rgba(255,240,200,${fl.toFixed(2)})`);
        fg.addColorStop(0.4, 'rgba(255,110,170,0.7)');
        fg.addColorStop(1, 'rgba(255,110,170,0)');
        g.fillStyle = fg;
        g.beginPath(); g.arc(cx, cy - 11 * s, 9 * s, 0, Math.PI * 2); g.fill();
      }
      // 下のハートの飾り
      g.fillStyle = '#ff4f9a';
      g.beginPath();
      const hx = top.x;
      const hy = top.y + 34 * s;
      g.moveTo(hx, hy + 6 * s);
      g.bezierCurveTo(hx - 8 * s, hy, hx - 5 * s, hy - 6 * s, hx, hy - 2 * s);
      g.bezierCurveTo(hx + 5 * s, hy - 6 * s, hx + 8 * s, hy, hx, hy + 6 * s);
      g.fill();
      g.restore();
    }
  }

  /** 大シャンデリアの上の段と、ガラスの雫（2026-12-08。吹き抜けに吊るもの）：上に小さな輪・下へ垂れる雫の列（ゆらりと光る） */
  grandChandelierTier(g, top, s, time) {
    g.strokeStyle = '#e0b85a';
    g.lineWidth = Math.max(1, 3 * s);
    g.beginPath(); g.ellipse(top.x, top.y - 22 * s, 30 * s, 8 * s, 0, 0, Math.PI * 2); g.stroke();
    g.lineWidth = Math.max(1, 1.2 * s);
    for (let k = 0; k < 6; k++) {   // 上の輪から、下の輪への吊り金具
      const a = (k / 6) * Math.PI * 2;
      g.beginPath(); g.moveTo(top.x + Math.cos(a) * 30 * s, top.y - 22 * s + Math.sin(a) * 8 * s); g.lineTo(top.x + Math.cos(a) * 46 * s, top.y + 10 * s + Math.sin(a) * 12 * s); g.stroke();
    }
    for (let k = 0; k < 6; k++) {   // 上の段の灯
      const a = (k / 6) * Math.PI * 2 + 0.5 + time * 0.1;
      const cx = top.x + Math.cos(a) * 30 * s; const cy = top.y - 22 * s + Math.sin(a) * 8 * s;
      g.fillStyle = '#fff0f6'; g.fillRect(cx - 1.2 * s, cy - 6 * s, 2.4 * s, 6 * s);
      g.fillStyle = 'rgba(255,170,210,0.75)'; g.beginPath(); g.arc(cx, cy - 8 * s, 3.5 * s, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 14; k++) {   // ガラスの雫（下の輪から垂れる）
      const a = (k / 14) * Math.PI * 2;
      const cx = top.x + Math.cos(a) * 44 * s; const cy = top.y + 12 * s + Math.sin(a) * 11 * s;
      const len = (8 + (k % 3) * 5) * s;
      const tw = 0.45 + 0.4 * Math.max(0, Math.sin(time * 2.3 + k * 1.9));
      g.strokeStyle = `rgba(255,220,240,${(tw * 0.6).toFixed(2)})`;
      g.lineWidth = Math.max(1, 0.8 * s);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + len); g.stroke();
      g.fillStyle = `rgba(255,235,250,${tw.toFixed(2)})`;
      g.beginPath(); g.moveTo(cx, cy + len - 2 * s); g.lineTo(cx + 2 * s, cy + len + 1.5 * s); g.lineTo(cx, cy + len + 5 * s); g.lineTo(cx - 2 * s, cy + len + 1.5 * s); g.closePath(); g.fill();
    }
  }

  /**
   * 挟み撃ちの通路の予告（2026-12-02。exploration.checkAmbush）：主人公が近くにいるあいだ、通路の両端に、桃色の影がちらつく。
   *   影は立った人の形（奥ほど小さい）。ときどき消える（気のせいかもしれない、くらいに）
   */
  ambushShadowsPersp(g, exp, row, camX, camY, time) {
    const list = exp.ambushes;
    const h = exp.hero;
    if (!list?.length || !h) return;
    const T = this.B.tile.size;
    const tell = this.B.relief?.ambush?.tell ?? 7;
    for (const [k, a] of list.entries()) {
      if (!a.armed) continue;
      if (!a.tiles.some((t) => Math.max(Math.abs(t.x - h.tx), Math.abs(t.y - h.ty)) <= tell)) continue;
      for (const [j, e] of [a.a, a.b].entries()) {
        if (e.y !== row || !exp.map.explored?.[e.y * exp.map.w + e.x]) continue;
        const flick = Math.sin(time * 5.3 + k * 2 + j * 3.1) + Math.sin(time * 2.1 + j);
        if (flick < 0.2) continue;
        const al = Math.min(0.55, (flick - 0.2) * 0.5);
        const q = persp.ground(e.x * T + T / 2 - camX + Math.sin(time * 1.7 + j) * 6, e.y * T + T * 0.75 - camY);
        const sc = q.s;
        g.save();
        g.globalAlpha = al;
        g.fillStyle = '#3a0a2a';
        g.beginPath(); g.ellipse(q.x, q.y, 16 * sc, 5 * sc, 0, 0, Math.PI * 2); g.fill();
        const grd = g.createLinearGradient(0, q.y - 96 * sc, 0, q.y);
        grd.addColorStop(0, 'rgba(255,79,163,0.9)');
        grd.addColorStop(1, 'rgba(60,8,40,0.95)');
        g.fillStyle = grd;
        g.beginPath();   // 体（裾の広がった影）と頭・髪
        g.moveTo(q.x - 14 * sc, q.y);
        g.quadraticCurveTo(q.x - 12 * sc, q.y - 50 * sc, q.x - 7 * sc, q.y - 70 * sc);
        g.lineTo(q.x + 7 * sc, q.y - 70 * sc);
        g.quadraticCurveTo(q.x + 12 * sc, q.y - 50 * sc, q.x + 14 * sc, q.y);
        g.closePath();
        g.fill();
        g.beginPath(); g.arc(q.x, q.y - 80 * sc, 11 * sc, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,170,210,0.9)';   // 目の光
        g.fillRect(q.x - 5 * sc, q.y - 82 * sc, 2.5 * sc, 2 * sc);
        g.fillRect(q.x + 2.5 * sc, q.y - 82 * sc, 2.5 * sc, 2 * sc);
        g.restore();
      }
    }
  }

  /** 遠近：その行のこぼれ（経験値の雫・ドレインスライム）の本体を、立つものとして描く（2026-12-02）。奥ほど小さい */
  spillBodiesPersp(gg, exp, row, camX, camY, time) {
    const list = exp.spills ?? [];
    if (!list.length) return;
    const T = this.B.tile.size;
    for (const [i, s] of list.entries()) {
      if (s.y !== row || !exp.map.explored?.[s.y * exp.map.w + s.x]) continue;
      const ax = s.x * T + T / 2;
      const ay = s.y * T + T * 0.7;
      const lift = liftAt(exp.map, s.x, s.y, this.B.render.persp);   // 高い床・段・低い床の上のこぼれ
      const q = persp.ground(ax - camX, ay - camY, lift);
      // 2026-12-19：雫は、線と塗りを何十回も重ねる。包み（glLazy2D）を外して、じかに描く。
      //   ためた壁が、雫の四角（spillBox）にかかっているときだけ、先に貼る（前は、雫のある行ごとに貼っていた。大娼館の乱戦で 1 コマ 6 回）
      const g = glRaw2D(gg, spillBox(q, T, lift !== 0));
      if (lift !== 0) {   // 2026-12-17：高さのある床の水たまり：その床の高さに、寝かせて描く（床の絵の層は高さ 0 なので、そこには描かない）
        const q1 = persp.ground(ax - camX, ay - 1 - camY, lift);
        const ky = Math.max(0.05, (q.y - q1.y) / Math.max(0.001, q.s));
        g.save();
        g.translate(q.x, q.y);
        g.scale(q.s, q.s * ky);
        g.translate(-ax, -ay);
        drawSpillGround(g, s, T, time, i);
        g.restore();
      }
      g.save();
      g.translate(q.x, q.y);
      g.scale(q.s, q.s);
      g.translate(-ax, -ay);
      drawGoo(g, s, T, time, i, 'body');
      if (s.slime) drawSlimeSpill(g, s, T, time, i, 'body');
      g.restore();
    }
  }

  /** 遠近：姫のお茶会の席（2026-12-02）。白いクロスの低い台。上面は、いままでの真上からの絵（ティーポットとカップ） */
  teaTablePersp(g, map, x, y, cam, time, alpha = 1, dim = false) {
    const T = this.B.tile.size;
    const cap = paintTile(T, x, y, (gs) => this.drawTeaTable(gs, x, y, time, true), 'cap');
    const same = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.TABLE && map.tileAt(x + dx, y + dy) === TILE.WALL;
    g.save();
    if (alpha < 1) g.globalAlpha = alpha;
    drawBox(g, persp, x * T - cam.x, y * T - cam.y, T, T * 0.48, { cap, faceColor: '#f4ecf0', sideColor: '#d6c6d0', showW: !same(-1, 0), showE: !same(1, 0), showS: !same(0, 1), inset: 3 });
    if (dim) {
      const a = persp.ground(x * T - cam.x, y * T - cam.y, T * 0.48);
      const b = persp.ground((x + 1) * T - cam.x, (y + 1) * T - cam.y, 0);
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    }
    g.restore();
  }

  /** キャラの足もとの高さ（2026-12-03）：歩いているあいだは、前のマスと次のマスの高さのあいだを、なめらかに。d：{ unit, feet } */
  unitLift(map, d) {
    const u0 = d.unit;
    const T0 = this.B.tile.size;
    const PCq = this.B.render.persp;
    const rx = d.feet.x / T0 - 0.5;
    const ry = d.feet.y / T0 - 1;
    if (u0.fromX == null || (u0.fromX === u0.tx && u0.fromY === u0.ty) || !map.height) return liftAt(map, Math.round(rx), Math.round(ry), PCq);
    const ddx = u0.tx - u0.fromX;
    const ddy = u0.ty - u0.fromY;
    const k = Math.max(0, Math.min(1, ((rx - u0.fromX) * ddx + (ry - u0.fromY) * ddy) / (ddx * ddx + ddy * ddy)));
    const l0 = liftAt(map, u0.fromX, u0.fromY, PCq);
    const l1 = liftAt(map, u0.tx, u0.ty, PCq);
    return l1 >= l0 ? l0 + (l1 - l0) * Math.min(1, k * 1.6) : l0 + (l1 - l0) * k * k;   // 上るときは早めに、飛び降りるときは落ちるように
  }

  /**
   * 手前の壁の穴（2026-12-24。ui/wallMelt.js）：主人公のまわり（広く）・主人公の体（台や置き物は、体にかかる所だけ）・
   *   すぐ奥の薄い壁・見えている女の子や仲間（主人公に近い順）。姿をくらましている子には、開けない（居場所が分かってしまう）
   */
  meltHoles(map, rows, camX, camY) {
    const T = this.B.tile.size;
    const out = [];
    const units = [];
    let hero = null;
    for (const list of rows.values()) for (const d of list) {
      if (d.unit.kind === 'prop' || d.unit.cloaked) continue;
      const at = persp.ground(d.feet.x - camX, d.feet.y - camY, map.height ? this.unitLift(map, d) : 0);
      if (!(at.z > 40)) continue;
      const h = { at, row: d.feet.y / T - 1 };
      if (d.unit.kind === 'hero') hero = h;
      else units.push(h);
    }
    if (hero) out.push(meltHole(MELT.hero, hero.at, hero.row, 0), meltHole(MELT.body, hero.at, hero.row, 2), meltHole(MELT.ahead, hero.at, hero.row - 4, 3));
    const c = hero?.at ?? { x: persp.SX, y: persp.SY };
    units.sort((a, b) => Math.hypot(a.at.x - c.x, a.at.y - c.y) - Math.hypot(b.at.x - c.x, b.at.y - c.y));
    for (const u of units) out.push(meltHole(MELT.unit, u.at, u.row, 2));
    return out;
  }

  /** 遠近：その行のキャラ・置き物を描く（奥から手前へ）。名札の位置も集める */
  /** その行のキャラ（2026-12-06：遠くの端の行は、薄く。drawPersp の farFade） */
  unitsPersp(g, exp, list, camX, camY, time, row = null) {
    glFx();   // キャラは、手前の壁の穴を受けない
    const ff = row != null ? this._farFade?.(row) ?? 1 : 1;
    if (ff >= 1) return this.unitsPersp0(g, exp, list, camX, camY, time, row);
    if (ff <= 0) return undefined;
    g.save();
    g.globalAlpha *= ff;
    try { return this.unitsPersp0(g, exp, list, camX, camY, time, row); } finally { g.restore(); }
  }

  unitsPersp0(g, exp, list, camX, camY, time, row = null) {
    const camYt = camY - (persp.tileShift ?? 0);   // マスの絵のカメラ（2026-12-03：こぼれ・影は、マスの真ん中に）
    if (row != null) this.spillBodiesPersp(g, exp, row, camX, camYt, time);
    if (row != null) this.ambushShadowsPersp(g, exp, row, camX, camYt, time);   // 挟み撃ちの通路の予告（2026-12-02）
    if (!list) return;
    list.sort((a2, b2) => a2.feet.y + this.bindFront(a2.unit) - (b2.feet.y + this.bindFront(b2.unit)));
    const map = exp.map;
    const PCq = this.B.render.persp;
    // 2026-12-11：高さの違う床にいる子は、足もとに枠と、名札に「▼下・▲上」（高い所から見ると、下の床の子が同じ床に立って見えた）。
    //   拘束している子は、主人公と同じ高さに描く（自分のマスの高さのままだと、主人公に重なる絵が浮いたり沈んだりした）
    const levels = hasLevels(map);
    const heroLift = levels && exp.hero ? liftAt(map, exp.hero.tx, exp.hero.ty, PCq) : 0;
    const RH = levels ? levelH(map, PCq) : 1;
    const binders = exp.combat?.bound?.binders;
    for (const d of list) {
      // 高い床・段・低い床の上に立つ。2026-12-03：歩いているあいだは、前のマスと次のマスの高さのあいだを、なめらかに（段の途中で、ぱっと跳ねない）
      const u0 = d.unit;
      let lift = this.unitLift(map, d);
      const bindLink = levels && Boolean(binders?.some((b) => b.unit === u0));
      if (bindLink) lift = heroLift;
      const lvD = levels && u0.kind === 'enemy' && !bindLink ? (liftAt(map, u0.tx, u0.ty, PCq) - heroLift) / RH : 0;
      const lvDiff = Math.abs(lvD) < 0.75 ? 0 : Math.sign(lvD) * Math.round(Math.abs(lvD));   // 段の途中（半段）は、同じ床とみる
      const q = persp.ground(d.feet.x - camX, d.feet.y - camY, lift);
      // 2026-12-09：高台の上の子が手前（カメラの近く）へ来ると、遠近で大きくなりすぎて画面をふさぐ：大きさに上限・近いほど少し透ける
      let nearFade = 1;
      if (lift > 0 && u0 !== exp.hero) {
        const sRef = persp.F / persp.L;   // 主人公の足もと（見る先）の大きさ
        const k = q.s / sRef;
        const from = PCq.nearFadeFrom ?? 1.1;
        const capK = PCq.nearScaleMax ?? 1.25;
        if (k > from) nearFade = 1 - (1 - (PCq.nearFadeAlpha ?? 0.5)) * Math.min(1, (k - from) / Math.max(0.05, capK + 0.35 - from));
        if (k > capK) q.s = sRef * capK;
      }
      if (d.unit.kind === 'prop' && d.unit.prop?.doll) {   // 身代わり人形（2026-12-02。ui/magic3d.js）
        const u = d.unit;
        if (!map.explored?.[u.ty * map.w + u.tx]) continue;
        drawHeroDollPersp(g, q, time, { hp: u.prop.hp, maxHp: this.B.magic?.doll?.hp ?? 2, visible: map.isVisible(u.tx, u.ty) });
        continue;
      }
      if (d.unit.ritual || d.unit.rescueRitual) {   // 堕落の儀式・救出の儀式（2026-12-03）の魔法陣（足もと）
        const r = d.unit.ritual ?? d.unit.rescueRitual;
        drawRitualCircle(g, persp, d.feet.x - camX, d.feet.y - camY - this.B.tile.size * 0.25, this.B.tile.size, 1 - r.left / Math.max(1, r.total), time, lift);
      }
      if (d.unit.kind === 'prop' && d.unit.prop?.kissStatue) {   // 口づけの像：台座と柱の立体（2026-12-02。ui/statue3d.js）
        const T = this.B.tile.size;
        const u = d.unit;
        if (!map.explored?.[u.ty * map.w + u.tx]) continue;
        drawKissStatuePersp(g, persp, u, u.tx * T + T / 2 - camX, u.ty * T + T / 2 - camYt, T, time, { lift, visible: map.isVisible(u.tx, u.ty), maxHp: this.B.trapHarvest?.statue?.hp ?? 5 });
        continue;
      }
      if (d.unit.kind === 'prop' && map.camp && d.unit.prop?.fx3d) continue;   // 拠点の置き物は、立体で（2026-12-11。ui/baseFixtures3d.js。camp3d が行ごとに描く）
      if (d.unit.kind === 'prop') {
        g.save();
        g.translate(q.x, q.y); g.scale(q.s, q.s); g.translate(-q.x, -q.y);
        drawBaseProp(g, d.unit, q.x, q.y, exp.save.persistent, time);
        g.restore();
        continue;
      }
      const v = this.viewFor(d.unit);
      v.x = q.x;
      v.y = q.y;
      this._drawn?.push({ unit: u0, v, q: { x: q.x, y: q.y, s: q.s } });
      if (u0 === exp.hero) this._heroBox = { x: q.x, y: q.y, s: q.s, row: Math.round(d.feet.y / this.B.tile.size - 1), lift };   // 2026-12-18：主人公の姿の窓（手前の行の段・壁が隠さないように。heroWindowDraw）
      if (lvDiff && !d.unit.cloaked && map.isVisible(d.unit.tx, d.unit.ty)) glInBox(unitBox(d.unit, q, this.B), () => drawLevelMark(g, q, lvDiff, time, this.B.tile.size));
      // 2026-12-04：ワープ（光に溶けて消える → 光から現れる）・滑る床（体が後ろへ傾く）の見た目
      const wf = d.unit.warpFx;
      const nowS = (globalThis.performance?.now?.() ?? Date.now()) / 1000;
      const wk = wf ? (nowS - wf.at) / wf.dur : -1;
      const gl = d.unit.glide?.slide ? d.unit.glide : null;
      const sk = gl ? (nowS - gl.at) / gl.dur : -1;
      // 2026-12-17：いきなり現れた子（分身・召喚など。battle/combatAppear.js）：光の柱が立ち、柱の中で、細い姿から、ふわっと結ばれる（約 2 秒）
      const af = d.unit.appearFx;
      const ak = af ? (nowS - af.at) / af.dur : -1;
      if (af && ak >= 1) d.unit.appearFx = null;
      if (ak >= 0 && ak < 1 && af.kind === 'split') {
        // 2026-12-17：分身（battle/combatAppear.js）：本体の足もとから、残像を引きながら、となりのマスへすべり出て、ぽんっと着地する
        const T1 = this.B.tile.size;
        const fo = tileFeet(af.from.x, af.from.y, T1);
        const q0 = persp.ground(fo.x - camX, fo.y - camY, liftAt(map, af.from.x, af.from.y, PCq));
        const mv = Math.max(0, Math.min(1, (ak - 0.04) / 0.74));
        const ease = (u) => 1 - (1 - u) ** 3;
        const at = (u) => { const e2 = ease(u); return { x: q0.x + (q.x - q0.x) * e2, y: q0.y + (q.y - q0.y) * e2 - 16 * Math.sin(Math.PI * e2), s: q0.s + (q.s - q0.s) * e2 }; };
        const solid = Math.max(0, Math.min(1, (ak - 0.55) / 0.35));
        // 残像（うしろほど薄い）
        for (let i = 3; i >= 1; i--) {
          const u = Math.max(0, mv - 0.09 * i);
          if (mv >= 1 && ak > 0.9) break;
          const p2 = at(u);
          g.save();
          g.globalAlpha *= (0.26 - 0.06 * i) * (1 - solid) * nearFade;
          g.globalCompositeOperation = 'lighter';
          g.translate(p2.x, p2.y); g.scale(p2.s, p2.s); g.translate(-q.x, -q.y);
          this.drawUnitBody(g, d, v, exp, time);
          g.restore();
        }
        const p1 = at(mv);
        g.save();
        g.globalAlpha *= (0.45 + 0.55 * solid) * nearFade;
        g.translate(p1.x, p1.y); g.scale(p1.s, p1.s); g.translate(-q.x, -q.y);
        this.drawUnitBody(g, d, v, exp, time);
        if (solid < 1) {   // 分かれたばかりは、本体の色の光をまとう
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = 0.35 * (1 - solid) * nearFade;
          this.drawUnitBody(g, d, v, exp, time);
        }
        g.restore();
      } else if (ak >= 0 && ak < 1) {
        const colM = Math.min(1, Math.max(0, (ak - 0.08) / 0.25)) * Math.min(1, (1 - ak) / 0.3);
        drawWarpColumn(g, q, af.color ?? '#ff9fd0', colM, time);
        const e = Math.max(0, Math.min(1, (ak - 0.38) / 0.4));
        if (e > 0) {
          const es = 1 - (1 - e) * (1 - e);
          g.save();
          g.globalAlpha *= e * nearFade;
          g.translate(q.x, q.y); g.scale(q.s * (0.08 + 0.92 * es), q.s * (1 + 0.3 * (1 - es))); g.translate(-q.x, -q.y - 26 * (1 - es));
          this.drawUnitBody(g, d, v, exp, time);
          if (e < 1) {   // 結ばれるまでは、光をまとう（足し合わせで、白っぽく光る）
            g.globalCompositeOperation = 'lighter';
            g.globalAlpha = 0.55 * (1 - e) * nearFade;
            this.drawUnitBody(g, d, v, exp, time);
          }
          g.restore();
        }
      } else if (wk >= 0 && wk < 1) {
        // 2026-12-13：〜WARP_OUT：細く・薄く・浮きあがって消える／あいだ：光の玉になって飛ぶ（ハートの尾）／WARP_IN〜：光の柱の中から、細い姿が戻る
        const fly = wk >= WARP_OUT && wk < WARP_IN;
        const m = fly ? 1 : wk < WARP_OUT ? Math.min(1, wk / (WARP_OUT * 0.9)) : Math.min(1, (1 - wk) / ((1 - WARP_IN) * 0.85));
        if (fly) drawWarpOrb(g, q, wf.color ?? '#ff9fd0', (wk - WARP_OUT) / (WARP_IN - WARP_OUT), time);
        else drawWarpColumn(g, q, wf.color ?? '#ff9fd0', m, time);
        if (m < 1 && !fly) {
          g.save();
          g.globalAlpha *= Math.max(0, 1 - m);
          g.translate(q.x, q.y); g.scale(q.s * Math.max(0.02, 1 - m * m), q.s * (1 + 0.35 * m)); g.translate(-q.x, -q.y - 26 * m);
          this.drawUnitBody(g, d, v, exp, time);
          g.restore();
        }
      } else glInBox(unitBox(d.unit, q, this.B), () => {
        // 2026-12-19：ふつうに立っている・歩いている姿は、決まった四角（unitBox）に収まる。GPU にためた壁・木が、そこにかかっていなければ、貼らずに描く（ui/glScene.js の glInBox）
        g.save();
        if (nearFade < 1) g.globalAlpha *= nearFade;
        g.translate(q.x, q.y); g.scale(q.s, q.s);
        if (sk >= 0 && sk < 1) {
          const lean = (1 - sk) * (1 - sk);   // 速いうちほど、大きく傾く
          g.rotate(-Math.sign(gl.slide.dx) * 0.28 * lean);
          if (gl.slide.dy && !gl.slide.dx) g.scale(1 + 0.06 * lean, 1 - 0.08 * lean);   // 縦に滑る：少し沈みこむ
        }
        g.translate(-q.x, -q.y);
        this.drawUnitBody(g, d, v, exp, time);
        g.restore();
        // 2026-12-17：分身の術（battle/combatSkillOwn.js）：本体の姿が、ゆらっと左右にぶれる（薄い姿が 2 つ、ずれては戻る）
        const sh = d.unit.cloneShimmer;
        const shk = sh ? (nowS - sh.at) / sh.dur : 1;
        if (sh && shk >= 1) d.unit.cloneShimmer = null;
        if (shk >= 0 && shk < 1) {
          const amp = 14 * Math.sin(Math.PI * shk) * q.s;
          for (const side of [-1, 1]) {
            g.save();
            g.globalAlpha *= 0.32 * Math.sin(Math.PI * shk) * nearFade;
            g.globalCompositeOperation = 'lighter';
            g.translate(q.x + side * amp * (0.7 + 0.3 * Math.sin(time * 9 + side)), q.y); g.scale(q.s, q.s); g.translate(-q.x, -q.y);
            this.drawUnitBody(g, d, v, exp, time);
            g.restore();
          }
        }
      });
      const o = lift ? viewZoom.zoomOnly(q) : viewZoom.apply({ x: d.feet.x - camX, y: d.feet.y - camY });   // 高い床の上：名札も持ち上げる
      const oh = this.B.tile.spriteH * q.s * (viewZoom.k ?? 1);   // 2026-12-06：画面での背の高さ（遠近で、奥の子は小さい。前は、どの子も同じ高さで札を置いていて、奥の子・手前の子の札がずれていた）
      if (d.unit.kind === 'enemy' && !d.unit.cloaked && !(d.unit.fallK > 0)) this.overlays.push({ unit: d.unit, x: o.x, y: o.y, s: q.s, h: oh, lvDiff });   // lvDiff：主人公から見た床の高さの差（段。名札の「▼下・▲上」）・s：遠近の大きさ（ui/spriteClear.js）
      else if (d.unit.kind === 'adventurer') this.advOverlays.push({ unit: d.unit, x: o.x, y: o.y, s: q.s, h: oh });
      else if (d.unit.kind === 'hero') this.heroSpot = { x: o.x, y: o.y, h: oh };   // 名札が、主人公の顔にかからないように（layoutOverlays。2026-12-22）
    }
  }

  /**
   * 遠近の草原の 1 行（2026-12-02。ui/meadow3d.js）：草むらの奥の葉 → 木・生け垣（カメラから遠い列から）→ キャラ → 草むらの手前の葉（足もとを隠す）
   */
  meadowRowPersp(g, map, exp, y, xa, xb, list, cam, time, camX, camY, AL) {
    const T = this.B.tile.size;
    const inside = (x) => x >= 0 && y >= 0 && x < map.w && y < map.h;
    // 2026-12-18：地下（ほら穴・洞窟）にいるあいだは、地上の木・生け垣・草むら・景色を消す（土の中なので見えない。地上の床は暗く沈めてある）
    const up = Math.max(0, 1 - (this.cellarK ?? 0) * 1.4);
    const grassAt = (x) => up > 0.05 && inside(x) && map.explored[y * map.w + x] && map.tiles[y * map.w + x] !== TILE.WALL && map.deco[y * map.w + x] === DECO.GRASS;
    for (let x = xa; x <= xb; x++) if (grassAt(x)) drawGrassPersp(g, x, y, T, persp, cam, false, time);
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
      const in2D = t.kind === 'table' || (t.kind === 'hedge' && map.terrain === 'forest');   // 2D で描く物
      const alpha = (t.kind === 'table' ? AL.propA(i) : in2D ? AL.solidA(i) : AL.wallA(i)) * up;
      if (in2D) glFx(); else if (inside(t.x)) AL.fxWall(i, y); else glFx(y, 0, this._farFog?.(y) ?? 0);
      const dim = !inside(t.x) || !map.visible[i];
      if (t.kind === 'scenery') drawMeadowSceneryPersp(g, t.sc, t.x, y, T, persp, cam, { alpha, dim, time });
      else if (t.kind === 'hedge' && map.terrain === 'forest') drawVineCurtainPersp(g, map, t.x, y, T, persp, cam, { alpha, dim });   // 森の蔦の帳（2026-12-10）
      else if (t.kind === 'hedge') drawHedgePersp(g, map, t.x, y, T, persp, cam, { alpha, dim });
      else if (t.kind === 'table') this.teaTablePersp(g, map, t.x, y, cam, time, alpha, dim);
      else drawTreePersp(g, map, t.x, y, T, persp, cam, { alpha, dim, time });
    }
    glFx();
    // 川の橋（2026-12-10。ui/span3d.js）：奥の手すり・橋の面 → キャラ → 手前の手すり
    const bridgeAt = (x) => inside(x) && map.explored[y * map.w + x] && map.deco[y * map.w + x] === DECO.BRIDGE && !(map.height?.[y * map.w + x] < 0);   // 地下の小川の橋は、地下の高さで（underBridgesRow）
    for (let x = xa; x <= xb; x++) if (bridgeAt(x)) drawRiverBridgePersp(g, persp, map, x, y, T, cam, { part: 'back', dim: !map.visible[y * map.w + x], style: 'wood', alpha: this._farFade?.(y) ?? 1 });
    this.unitsPersp(g, exp, list, camX, camY, time, y);
    for (let x = xa; x <= xb; x++) if (bridgeAt(x)) drawRiverBridgePersp(g, persp, map, x, y, T, cam, { part: 'front', dim: !map.visible[y * map.w + x], style: 'wood', alpha: this._farFade?.(y) ?? 1 });
    for (let x = xa; x <= xb; x++) if (grassAt(x)) drawGrassPersp(g, x, y, T, persp, cam, true, time);
  }

  /** 遠近の繁華街の 1 行（2026-12-02。ui/district3d.js）：建物・家具（カメラから遠い列から）→ こぼれ・キャラ */
  cityRowPersp(g, map, exp, y, xa, xb, list, cam, time, camX, camY, AL, terrain) {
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
      // 2026-12-18 ステージ 3：街の地下の中の柱・格子・樽（地下の床の高さに）。地上からは、床の下に隠れる
      if (inside(x) && map.height?.[i] < 0 && map.tiles[i] === TILE.WALL) {
        if (map.deco[i] === DECO.WATER) continue;   // 地下の水（levelsRowPersp）
        const wb = map.height[i] * RHc;
        const Pb = { ...persp, ground: (wx, wy, hh = 0) => persp.ground(wx, wy, hh + wb) };
        const dim = !map.visible[i];
        const al = cellarK > 0.5 && this.heroPos && y > Math.round(this.heroPos.y) + 0.5 ? 0.35 : 1;
        if (this.underWallGL(map, x, y, cam, wb, { alpha: this._farCut?.(y) ?? 1, dim, time, shelf: false, WH: -wb })) continue;
        g.save();
        if (cellarK < 0.5) clipBelowFloor(g, persp, x * T - cam.x, y * T - cam.y, T);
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
      if (inside(x) && map.deco[i] === DECO.HEDGE) { drawFencePersp(g, map, x, y, T, persp, cam, { alpha: Math.max(AL.solidA(i, 90), 0.4), dim: !map.visible[i], terrain }); continue; }   // 金網のフェンス（2026-12-10。ui/voidStage3.js）
      drawDistrictPersp(this, g, map, x, y, T, persp, cam, { time, alpha, dim: !inside(x) || !map.visible[i], terrain, WH });
      if (inside(x) && districtIndoor(terrain) && this._real?.mirror) this._mirrorOn?.(x, y, i, !map.visible[i]);   // 店の中の壁の鏡（2026-12-18）
    }
    const lampO = this._atmos && (this.cellarK ?? 0) < 0.5 ? { T, P: persp, camX: cam.x, camY: cam.y, hero: this.heroPos, fade: this._farFade?.(y) ?? 1 } : null;   // 足した灯り（2026-12-24。ui/lampSources.js）：壁の街灯はキャラの前に、卓の上の吊り灯はあとに
    if (this._wins?.rows.has(y)) drawWindowRow(g, map, this._atmos, this._wins, y, { T, P: persp, camX: cam.x, camY: cam.y, time, alphaOf: (i) => { AL.fxWall(i, y); return AL.wallA(i); } });   // 教室・宿の窓の光（2026-12-24）
    if (lampO) lampRow(g, map, terrain, y, { ...lampO, wall: true });
    this.unitsPersp(g, exp, list, camX, camY, time, y);
    if (lampO) lampRow(g, map, terrain, y, { ...lampO, wall: false });
    glFx(y, 0, this._farFog?.(y) ?? 0);   // 屋上の飾りも、建物と同じ穴・もやを受ける
    const roofTh = (this.cellarK ?? 0) > 0.5 ? null : roofThemeOf(map);   // 屋上の飾り（2026-12-10。ui/voidStage3.js）：建物の箱のあと。地下にいるときは描かない（2026-12-18）
    // 2026-12-19：屋上の飾りも GPU にためる（前は 2D で、飾りのある行ごとに、ためた壁を貼っていた。広場で 1 コマに 3〜4 回）
    if (roofTh) drawVoidRow(g, { map, y, xa: xa - 3, xb: xb + 3, T, P: persp, cam, WH, time, gl: glSceneActive() && !glSceneDebug.eager, hero: this.heroPos, fade: (glSceneActive() ? this._farCut?.(y) : this._farFade?.(y)) ?? 1, theme: roofTh });
    glFx();
    if (!districtIndoor(terrain) && (this.cellarK ?? 0) < 0.5) drawSpansRow(g, map, terrain, y, T, persp, cam.x, cam.y, time, hp, WH);   // 細い通りの上の、提灯の綱（2026-12-08）
  }

  draw(g, exp, shake = { x: 0, y: 0 }) {
    const B = this.B;
    // 遠近の見下ろし（2026-12-02。すべてのステージ）。persp.on が false なら、前の傾きの描き方
    {
      this.tileCorner = null;
      if (B.render.persp?.on && exp.map) { this.drawPersp(g, exp, shake); return; }   // 2026-12-02：どのステージも遠近
      persp.on = false;
      viewZoom.hiddenAt = null;
    }
    const T = B.tile.size;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const map = exp.map;
    const camX = Math.round(exp.camera.x + shake.x);
    const camY = Math.round(exp.camera.y + shake.y);
    const { x0, x1 } = visibleRange(camX, camY, lw, lh, T, map.w, map.h);
    // 半 3D の傾き（2026-12-02。ui/viewZoom.js）：縦に多く見える。立体の壁の天板のぶん、下にもう 2 行
    const [spanA, spanB] = viewZoom.worldSpanY(lh);
    const y0 = Math.max(0, Math.floor((camY + spanA) / T));
    const y1 = Math.min(map.h - 1, Math.floor((camY + spanB - 1) / T) + 2);
    const p = exp.progress();
    this.overlays = [];
    this.heroSpot = null;
    this.advOverlays = [];   // 冒険者の頭上の表示（ui/adventurerLabels.js）

    g.save();
    viewZoom.transform(g);   // 限界の寄り（2026-12-01。ui/viewZoom.js）
    g.translate(-camX, -camY);

    // 1. 床と階段（草原は、芝・小道・草むら・花畑）
    const city = map.dcfg?.layout === 'district';
    this._cityMap = city ? map : null;
    const brothel = map.dcfg?.layout === 'brothel';
    const mansion = map.dcfg?.layout === 'mansion' && Boolean(exp.mansion);   // 夢見の屋敷（2026-12-01。ui/mansionView.js）
    const grand = exp.brothel?.grandMirror ?? null;
    this._castle = brothel ? exp.brothel?.castle ?? null : null;
    this._castleMap = map;
    this.castleLevelFrame(exp, map, brothel);
    const meadow = map.stageId === 'meadow' || map.look === 'camp';
    const time = performance.now() / 1000;
    const dimKind = city ? 'city' : meadow;
    const cityT = city ? map.terrain : null;   // 繁華街の街区（districtTerrains.js）
    const indoor = city && districtIndoor(cityT);
    const texKind = city ? 'city' : meadow ? 'grass' : mansion ? 'carpet' : 'stone';   // 淫魔城（brothel）は石畳   // 床の質感の種類
    const d3 = !city && !meadow && !brothel && !mansion;   // ステージ 1・拠点：立体で描く（2026-12-02。ui/dungeon3d.js）
    // 草原：歩けない所・まだ見ていない所・地図の外は、深い森の梢（黒くしない）。繁華街は、街の屋根
    if (meadow || city) {
      const fx0 = Math.floor(camX / T) - 1;
      const fy0 = Math.floor((camY + spanA) / T) - 1;
      const fx1 = Math.ceil((camX + lw) / T) + 1;
      const fy1 = Math.ceil((camY + spanB) / T) + 1;
      for (let y = fy0; y <= fy1; y++) {
        for (let x = fx0; x <= fx1; x++) {
          const inside = x >= 0 && y >= 0 && x < map.w && y < map.h;
          const i = y * map.w + x;
          if (inside && map.explored[i] && (map.tiles[i] !== TILE.WALL || map.edge[i])) continue;
          if (indoor) drawDistrictCeiling(g, T, x, y, cityT, !inside || !map.explored[i]);
          else if (city) this.drawRooftop(g, x, y, !inside || !map.explored[i], time);
          else this.drawDeepForest(g, x, y, !inside || !map.explored[i]);
        }
      }
    }
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * map.w + x;
        if (!map.explored[i]) continue;
        const t = map.tiles[i];
        if (d3) {
          this.floor3d(g, map, x, y, time);
          continue;
        }
        if (t === TILE.WALL && !(city && map.deco[i] === DECO.HEDGE)) continue;   // 金網のフェンスの下は道（2026-12-10）
        if (mansion) {
          drawMansionFloor(this, g, map, exp, x, y, t === TILE.STAIRS, time);
          if (map.deco[i] === DECO.STEPS && t !== TILE.STAIRS) this.drawSteps(g, x, y);   // 回廊・高台・湯船の段（2026-12-01）
        }
        else if (city) drawDistrictFloor(g, T, x, y, map.deco[i] === DECO.HEDGE ? DECO.NONE : map.deco[i], cityT, t === TILE.STAIRS, time);
        else if (meadow) this.drawMeadowFloor(g, x, y, map.deco[i], t === TILE.STAIRS);
        else if (brothel) {
          this.drawBrothelFloor(g, x, y, t === TILE.STAIRS);
          if (this._castle) drawCastleFloorAnim(g, this.B.tile.size, this._castle, map, x, y, time);
          if (map.deco[i] === DECO.ROOMDOOR) this.drawRoomDoor(g, x, y);
        }
        else {
          this.drawFloor(g, x, y, t === TILE.STAIRS);
          if (map.deco[i] === DECO.STEAM) this.drawSteam(g, x, y, time);        // 霧の浴場の湯気（ステージ 1）
          else if (map.deco[i] === DECO.BALCONY) this.drawBalcony(g, x, y);     // 吹き抜けの大広間の、2 階の回廊
          else if (map.deco[i] === DECO.STEPS) this.drawSteps(g, x, y);         // 上がる階段
          else if (map.deco[i] === DECO.BOOKS) this.drawBooks(g, x, y);        // 崩れた書庫の、散らばった本
        }
        // 2026-11-29：リアルに（床の質感・壁ぎわの影。ui/mapRealism.js）
        if (t !== TILE.STAIRS) drawFloorTexture(g, texKind, x, y, T);
        drawWallShadow(g, map, x, y, T, meadow ? 0.28 : 0.5);
        if (map.height) drawHeight(g, map, x, y, T);   // 高さ（2026-12-01。屋敷の回廊・高台・湯船）
        if (!map.visible[i]) this.dim(g, x, y, dimKind);
      }
    }
    if (d3) drawTorchPools(g, map, x0, x1, y0, y1, T, time);   // 燭台の光だまり
    drawAuraZones(g, exp, T, time);    // ももちゃんの甘い匂いの床（その子についてまわる）
    drawEventZones(g, exp, T, time);   // 女の子のイベントの床（セクシーバニーの舞台・あしうら小悪魔のお店）
    drawSafeRoom(g, exp, T, time);     // セーフティルームの結界（2026-12-12）
    drawSpills(g, exp, T, time);       // 踏みこぼし：床に落ちた、こぼれ経験値・こぼれた加護
    drawSenseInvite(g, exp, T, time);  // 感覚共有の誘いの印（2026-11-30。combatSenseShare.js）
    drawKisses(g, exp, T, time);       // 投げキッスのバニー：飛んでいるキス・床に残ったキス
    drawShots(g, exp, T, time);        // リアルタイムの遠距離攻撃（2026-11-29。combatShots.js）
    if (city) drawDistrictUnder(g, exp, T, time);   // 繁華街：スポットライト・賭けのイベントの印

    // 2. キャラを、足元の行ごとに分ける
    const rows = new Map();
    for (const u of this.drawnUnits(exp)) {
      // 敵と冒険者は、見えているときだけ
      const seen = (u.kind !== 'enemy' && u.kind !== 'adventurer') || map.isVisible(u.tx, u.ty) || map.isVisible(u.fromX, u.fromY);
      if (!seen) continue;
      const r = u.renderTile(p);
      const feet = tileFeet(r.x, r.y, T);
      const row = depthRow(feet.y, T);
      if (!rows.has(row)) rows.set(row, []);
      rows.get(row).push({ unit: u, feet });
    }

    // 高い壁の透過（2026-12-02）：主人公・女の子が、壁の後ろ（奥の 1〜2 行）にいると、その壁がなめらかに透ける
    const near = new Set();
    if (d3) {
      for (const [row, list] of rows) for (const d of list) {
        const cx = d.feet.x / T - 0.5;
        const reach = d.unit.kind === 'hero' ? 2 : 1;
        for (let dy = 1; dy <= 2; dy++) for (let dx = -reach; dx <= reach; dx++) {
          near.add((row + dy) * map.w + Math.floor(cx) + dx);
          near.add((row + dy) * map.w + Math.ceil(cx) + dx);
        }
      }
    }
    const fadeDt = Math.min(0.1, Math.max(0, time - (this.fadeTime ?? time)));
    this.fadeTime = time;
    this.wallFade ??= new Map();
    if (this.wallFadeMap !== map) { this.wallFade.clear(); this.wallFadeMap = map; }
    const wallAlpha = (i) => {
      const target = near.has(i) ? 0.3 : 1;
      let a = this.wallFade.get(i) ?? 1;
      a += (target - a) * Math.min(1, fadeDt * 9);
      if (Math.abs(a - 1) < 0.01 && target === 1) { this.wallFade.delete(i); return 1; }
      this.wallFade.set(i, a);
      return a;
    };
    // 3. 奥の行から手前の行へ。各行で、壁 → キャラの順に描く（立体の壁は、天板が 1 つ奥の行にかかる）
    for (let y = y0; y <= y1 + (d3 ? 1 : 0); y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * map.w + x;
        if (y >= map.h || !map.explored[i] || map.tiles[i] !== TILE.WALL || !map.edge[i]) continue;
        if (map.deco[i] === DECO.VOID) { drawVoidTile(g, map, x, y, T, time, { dim: !map.visible[i], below: this._below?.get(i) ?? null }); continue; }   // 吹き抜け（2026-12-05）
        if (d3) {
          const dk = map.deco[i];
          const dim = !map.visible[i];
          if (dk === DECO.WATER) drawPoolTile(g, map, x, y, T, time, { dim });
          else if (dk === DECO.BARS) drawBarsBlock(g, map, x, y, T, { dim });
          else if (dk === DECO.RAIL) drawRailBlock(g, map, x, y, T, { dim });
          else if (dk === DECO.TABLE) { this.drawTeaTable(g, x, y, time); if (dim) this.dim(g, x, y, dimKind); }
          else drawWallBlock(g, map, x, y, T, { time, dim, shelf: dk === DECO.SHELF, alpha: wallAlpha(i) });
          continue;
        }
        if (brothel && map.deco[i] === DECO.MIRROR) this.drawMirrorWall(g, x, y, map.tileAt(x, y + 1) !== TILE.WALL, time, Boolean(grand && grand.x === x && grand.y === y));
        else if (mansion && map.deco[i] !== DECO.WATER && map.deco[i] !== DECO.SHELF && map.deco[i] !== DECO.TABLE && map.deco[i] !== DECO.RAIL) drawMansionWall(this, g, map, x, y, map.tileAt(x, y + 1) !== TILE.WALL, time);
        else if (city) { if (!drawDistrictWall(g, T, x, y, map.deco[i], map.tileAt(x, y + 1) !== TILE.WALL, cityT, time)) this.drawCityWall(g, x, y, map.tileAt(x, y + 1) !== TILE.WALL, time); }
        else if (meadow && map.deco[i] === DECO.WATER) this.drawMeadowWater(g, x, y, time);   // 川辺の川・庭園の堀
        else if (meadow && map.deco[i] === DECO.HEDGE) this.drawMeadowHedge(g, x, y, time);   // お花畑の生け垣
        else if (map.deco[i] === DECO.TABLE) this.drawTeaTable(g, x, y, time);   // 姫のお茶会の席
        else if (meadow) this.drawMeadowWall(g, x, y, map.tileAt(x, y + 1) !== TILE.WALL);
        else if (map.deco[i] === DECO.SHELF) this.drawShelf(g, x, y, map.tileAt(x, y + 1) !== TILE.WALL);   // 崩れた書庫の本棚（ステージ 1）
        else if (map.deco[i] === DECO.BARS) this.drawBars(g, x, y);                                       // 牢の鉄格子
        else if (map.deco[i] === DECO.RAIL) this.drawRail(g, x, y, map.decoAt(x, y - 1) === DECO.BALCONY || map.decoAt(x - 1, y) === DECO.BALCONY || map.decoAt(x + 1, y) === DECO.BALCONY);   // 回廊の手すり
        else if (map.deco[i] === DECO.WATER) this.drawBathWater(g, x, y, time);                           // 浴場の湯船
        else this.drawWall(g, x, y, map.tileAt(x, y + 1) !== TILE.WALL);
        if (!map.visible[i]) this.dim(g, x, y, dimKind);
      }
      const list = rows.get(y);
      // 草むらの葉先は、その行のキャラより手前に
      const grassFront = () => {
        if (!meadow) return;
        for (let x = x0; x <= x1; x++) {
          const i = y * map.w + x;
          if (!map.explored[i] || map.deco[i] !== DECO.GRASS || map.tiles[i] === TILE.WALL) continue;
          this.drawTallGrassFront(g, x, y);
          if (!map.visible[i]) this.dim(g, x, y, true);
        }
      };
      if (!list) {
        grassFront();
        continue;
      }
      list.sort((a, b) => a.feet.y + this.bindFront(a.unit) - (b.feet.y + this.bindFront(b.unit)));
      for (const d of list) {
        if (d.unit.kind === 'prop') {
          g.save();
          viewZoom.upright(g, d.feet.x, d.feet.y);   // 立っているものは、傾きの縮みを打ち消す
          drawBaseProp(g, d.unit, d.feet.x, d.feet.y, exp.save.persistent, time);
          g.restore();
          continue;
        }
        g.save();
        viewZoom.upright(g, d.feet.x, d.feet.y);   // キャラは、傾きの縮みを打ち消して立ったまま（2026-12-02）
        const v = this.viewFor(d.unit);
        v.x = d.feet.x;
        v.y = d.feet.y;
        { const af = d.unit.appearFx; const ak = af ? ((globalThis.performance?.now?.() ?? Date.now()) / 1000 - af.at) / af.dur : 1; if (ak < 1) g.globalAlpha *= Math.max(0, Math.min(1, (ak - 0.38) / 0.4)); }   // 2026-12-17：いきなり現れた子は、ふわっと
        this.drawUnitBody(g, d, v, exp, time);
        g.restore();
        if (d.unit.kind === 'enemy' && !d.unit.cloaked) {
          { const o = viewZoom.apply({ x: d.feet.x - camX, y: d.feet.y - camY }); this.overlays.push({ unit: d.unit, x: o.x, y: o.y, h: this.B.tile.spriteH * (viewZoom.k ?? 1) }); }
        } else if (d.unit.kind === 'adventurer') {
          { const o = viewZoom.apply({ x: d.feet.x - camX, y: d.feet.y - camY }); this.advOverlays.push({ unit: d.unit, x: o.x, y: o.y, h: this.B.tile.spriteH * (viewZoom.k ?? 1) }); }
        }
      }
      grassFront();
    }
    if (d3) drawTorchGlow(g, map, x0, x1, y0, y1, T, time);   // 燭台の明かり：壁の面・近くのキャラを照らす
    drawSenseThread(g, exp, T, p, time, B.tile.spriteH);   // 感覚共有：主人公と冒険者をつなぐ桃色の糸（2026-11-30）
    if (city) drawDistrictOver(g, exp, T, camX, camY, lw, lh, time);   // 雨の裏通り：雨
    g.restore();
    // 明かり（2026-11-29）：主人公のまわりは暖かく明るく、遠くほど暗い
    if (exp.hero) {
      const hr = exp.hero.renderTile(p);
      const lc = viewZoom.apply({ x: hr.x * T + T / 2 - camX, y: hr.y * T + T * 0.2 - camY });
      drawLighting(g, city ? 'city' : meadow ? 'meadow' : brothel || mansion ? 'brothel' : 'dungeon', lc.x, lc.y, lw, lh, T, time);
    }
    drawChaseMarkers(g, exp, camX, camY, lw, lh, T, time);   // 追いかけている子（お尻シーフのイベント）の居場所
    drawRiteMarks(g, exp, camX, camY, lw, lh, T, time);   // 捧げの儀式の行き先（2026-12-04）
    drawNpcSos(g, exp, camX, camY, lw, lh, T, time);   // 捕まっている冒険者の居場所（2026-12-02）
    layoutOverlays(this.overlays, B);
  }
}

/** 追いかけっこの子（お尻シーフ「お尻を追いかけて」）・イベント中の子（eventMark）：見えていなくても居場所に印。画面の外なら、ふちに矢印 */
export function chaseUnits(exp) {
  return (exp.units ?? []).filter((u) => u.kind === 'enemy' && u.hp > 0 && (u.hthEvent?.phase === 'flee' || u.hthEvent?.phase === 'wait' || u.eventMark));
}

/**
 * 踏みこぼし（2026-11-23。combatSpill.js）：床に落ちた、こぼれ経験値（ピンクのしずく）・こぼれた加護（青いかけら）。
 *   ふわふわ揺れて光る。見えたことのあるマスだけ
 */
const SPILL_RGB = { exp: '255,122,184', skill: '255,211,107', node: '127,216,255', rare: '127,240,255', rp: '184,245,216', mpMax: '201,160,255', guard: '255,179,138', resist: '214,220,239', npc: '159,227,255' };
function drawSpills(g, exp, T, time, part = 'all', view = null) {
  // 黒い粘液の子の沼（2026-11-29）：黒紫の、ぬらっとした水面。泡がぷくっと上がる
  for (const m of exp.gooSwamp ?? []) {
    if (!exp.map.explored?.[m.y * exp.map.w + m.x]) continue;
    const cx = m.x * T + T / 2;
    const cy = m.y * T + T * 0.6;
    const left = Math.max(0, Math.min(1, ((m.until ?? 0) - (exp.turnCount ?? 0)) / 3));
    g.save();
    g.globalAlpha = 0.55 + 0.35 * left;
    const grad = g.createRadialGradient(cx, cy, 2, cx, cy, T * 0.55);
    grad.addColorStop(0, 'rgba(20,6,28,0.95)');
    grad.addColorStop(0.7, 'rgba(58,32,72,0.85)');
    grad.addColorStop(1, 'rgba(58,32,72,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(cx, cy, T * 0.55, T * 0.32, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(184,154,208,0.35)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(cx - T * 0.08, cy - T * 0.05, T * 0.3, T * 0.1, 0, Math.PI * 1.1, Math.PI * 1.8);
    g.stroke();
    for (let k = 0; k < 2; k++) {
      const u = (time * (0.5 + 0.2 * k) + m.x * 0.3 + m.y * 0.7 + k * 0.5) % 1;
      g.strokeStyle = `rgba(184,154,208,${(0.6 * (1 - u)).toFixed(3)})`;
      g.beginPath();
      g.arc(cx + (k ? 8 : -6), cy - u * 6, 2 + u * 3, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }
  // 媚薬の湯気（ウィッチサキュバス）：桃色のもやが、ゆっくり立ちのぼる
  for (const m of exp.witchSteam ?? []) {
    if (!exp.map.explored?.[m.y * exp.map.w + m.x]) continue;
    const cx = m.x * T + T / 2;
    const cy = m.y * T + T / 2;
    const a = Math.min(1, m.sec / 2);
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, T * 1.6);
    grad.addColorStop(0, `rgba(255,120,200,${(0.38 * a).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255,120,200,0)');
    g.fillStyle = grad;
    g.fillRect(cx - T * 1.6, cy - T * 1.6, T * 3.2, T * 3.2);
    for (let k = 0; k < 3; k++) {
      const up = ((time * 0.5 + k / 3 + m.x * 0.1) % 1);
      g.fillStyle = `rgba(255,200,235,${(0.35 * a * (1 - up)).toFixed(3)})`;
      g.beginPath();
      g.arc(cx + Math.sin(time + k * 2) * T * 0.3, cy - up * T * 1.2, T * (0.18 + 0.2 * up), 0, Math.PI * 2);
      g.fill();
    }
  }
  const list = exp.spills ?? [];
  if (!list.length) return;
  if (part !== 'body') markGooLite(list, exp);   // 床を描くとき（コマのはじめ）に、そのコマの軽く描く雫を決める
  g.save();
  for (const [i, s] of list.entries()) {
    if (!exp.map.explored?.[s.y * exp.map.w + s.x]) continue;
    if (view && (s.x < view.xa - 2 || s.x > view.xb + 2 || s.y < view.ya - 2 || s.y > view.yb + 2)) continue;
    if (view?.skip?.(s)) continue;
    drawGoo(g, s, T, time, i, part);
    if (s.slime) drawSlimeSpill(g, s, T, time, i, part);   // ドレインスライムの大噴出（2026-12-01）
  }
  g.restore();
}

/** 感覚共有の誘いの印（2026-11-30）：冒険者のそばの床に、脈打つ桃色のハート。乗れば、つながる */
function drawSenseInvite(g, exp, T, time) {
  const inv = exp.save?.currentRun?.senseInvite;
  if (!inv || !exp.map.explored?.[inv.y * exp.map.w + inv.x]) return;
  const cx = inv.x * T + T / 2;
  const cy = inv.y * T + T * 0.62;
  const beat = 0.5 + 0.5 * Math.sin(time * 4);
  g.save();
  const grad = g.createRadialGradient(cx, cy, 2, cx, cy, T * 0.7);
  grad.addColorStop(0, `rgba(255,110,190,${(0.28 + 0.2 * beat).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(255,110,190,0)');
  g.fillStyle = grad;
  g.fillRect(cx - T * 0.7, cy - T * 0.7, T * 1.4, T * 1.4);
  g.strokeStyle = `rgba(255,120,200,${(0.6 + 0.35 * beat).toFixed(3)})`;
  g.lineWidth = 2.5;
  const r = T * (0.26 + 0.04 * beat);
  g.beginPath();
  g.moveTo(cx, cy + r * 0.9);
  g.bezierCurveTo(cx - r * 1.6, cy - r * 0.2, cx - r * 0.7, cy - r * 1.3, cx, cy - r * 0.45);
  g.bezierCurveTo(cx + r * 0.7, cy - r * 1.3, cx + r * 1.6, cy - r * 0.2, cx, cy + r * 0.9);
  g.stroke();
  g.restore();
}

/** 感覚共有の糸（2026-11-30）：主人公の胸と、つながった冒険者の胸を結ぶ、たわんだ桃色の糸。冒険者から主人公へ、小さなハートが流れてくる */
/** 高台・段・窪地の色（2026-12-02。ステージごと）：face 手前の面・side 横の面・edge ふちの光・stair 段・pit* 窪地の内側 */
/** 淫魔城の大階段のマスか（踊り場とまわりの壁も） */
function castleHallCell(map, x, y) {
  return Boolean(map.castleHalls?.some((sh) => x >= sh.x0 - 1 && x <= sh.x1 + 1 && y >= sh.yTop - 1 && y <= sh.yBot + 1));
}
const RELIEF_PAL = {
  dungeon: { face: '#4a3c5e', side: '#382c4a', edge: '#b8a2d8', stair: { tread: '#9a8ab4', riser: '#5c4c76', side: '#43365a' }, pitWall: '#3e3252', pitNorth: '#54466c' },
  balcony: { face: '#9a5c7e', side: '#7a4766', edge: '#f9dbe8' },
  shrine: { face: '#8a8478', side: '#6b665f', edge: '#7fb85a', stair: { tread: '#bdb7ab', riser: '#857f77', side: '#6b665f' } },   // 狐の社（中庭）の石垣と石段
  mansion: { face: '#5a2a48', side: '#45203a', edge: '#c9a24a', pitWall: '#8a5a78', pitNorth: '#b0789a' },
  bath: { face: '#cfc4d2', side: '#a898ac', edge: '#d9b45a', pitWall: '#b4a2b8', pitNorth: '#e6dce8', stair: { tread: '#e6dde8', riser: '#b8a8bc', side: '#9a8a9e' } },   // 大浴場（2026-12-03）：大理石の湯船の中の通り道
  meadow: { face: '#6b4a2c', side: '#4e3520', edge: '#7ec850', stair: { tread: '#c8b894', riser: '#7a6a50', side: '#5a4a36' }, pitWall: '#5a4028', pitNorth: '#6b4a2c' },
  city: { face: '#5c5670', side: '#46405a', edge: '#d0c8ea', stair: { tread: '#aaa4be', riser: '#6c6684', side: '#504a64' }, pitWall: '#3e3a52', pitNorth: '#5c5670' },
  brothel: { face: '#5a1830', side: '#3e1022', edge: '#ffd36b', stair: { tread: '#c0305a', riser: '#7a1838', side: '#4a1024' }, pitWall: '#4a1024', pitNorth: '#6a1c3a' }
};
/** 床の裏の絵：高い所・段の下は暗く、低い所（窪地・地下室）と下りる段は、ほぼ黒（すき間から平らな絵が見えないように。2026-12-02） */
function shadeUnder(gf, map, x, y, T) {
  const st = stairAt(map, x, y);
  const lv = levelAt(map, x, y);
  if (lv < 0 || (st && st.bot < 0)) { gf.fillStyle = 'rgba(6,2,10,0.95)'; gf.fillRect(x * T, y * T, T, T); return; }
  if (lv > 0 || st) { gf.fillStyle = 'rgba(10,0,10,0.6)'; gf.fillRect(x * T, y * T, T, T); }
}
/**
 * シャンデリアの場所（2026-12-03。マップごとに 1 度だけ）：天井の高い広間（map.halls）と、ある程度広い部屋（map.rooms）のまん中。
 *   H(WH)：吊る高さ（壁の高さから。カメラの高さを越えない）
 */
/**
 * ワープの光の柱（2026-12-04）：足もと q から立ちのぼる桃色の光。m：0〜1（1 で、いちばん強い＝姿が消えきったとき）
 *   ゆっくり流れる帯と、昇るハート。点滅はさせない
 */
/** ワープの途中（2026-12-13）：光の玉（中に白いハート）と、うしろに伸びる光の尾 */
function drawWarpOrb(g, q, color, t, time) {
  const s = q.s;
  const n = parseInt(String(color).slice(1, 7), 16);
  const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  const y = q.y - 70 * s - Math.sin(Math.PI * t) * 40 * s;   // 山なりに
  const R = (22 + 4 * Math.sin(time * 18)) * s;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gl = g.createRadialGradient(q.x, y, 1, q.x, y, R * 2.6);
  gl.addColorStop(0, 'rgba(255,250,253,0.95)');
  gl.addColorStop(0.35, `rgba(${rgb},0.8)`);
  gl.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gl;
  g.beginPath(); g.arc(q.x, y, R * 2.6, 0, Math.PI * 2); g.fill();
  // 足もとの影（どこを飛んでいるか、床でもわかるように）
  g.fillStyle = `rgba(${rgb},0.35)`;
  g.beginPath(); g.ellipse(q.x, q.y, 26 * s, 9 * s, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  // 白いハート
  g.save();
  g.translate(q.x, y); g.scale(R / 14, R / 14);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-12, -3, -6, -13, 0, -6); g.bezierCurveTo(6, -13, 12, -3, 0, 5); g.fill();
  g.restore();
}

function drawWarpColumn(g, q, color, m, time) {
  if (m <= 0.01) return;
  const s = q.s;
  const H = 230 * s;
  const W = (26 + 30 * m) * s;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const n = parseInt(String(color).slice(1, 7), 16);
  const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  // 床の輪
  const fl = g.createRadialGradient(q.x, q.y, 2, q.x, q.y, W * 2);
  fl.addColorStop(0, `rgba(${rgb},${0.55 * m})`);
  fl.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = fl;
  g.beginPath(); g.ellipse(q.x, q.y, W * 2, W * 0.7, 0, 0, Math.PI * 2); g.fill();
  // 柱（横に、まん中が明るい）
  const col = g.createLinearGradient(q.x - W, 0, q.x + W, 0);
  col.addColorStop(0, `rgba(${rgb},0)`);
  col.addColorStop(0.35, `rgba(${rgb},${0.45 * m})`);
  col.addColorStop(0.5, `rgba(255,245,252,${0.75 * m})`);
  col.addColorStop(0.65, `rgba(${rgb},${0.45 * m})`);
  col.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = col;
  g.fillRect(q.x - W, q.y - H, W * 2, H);
  // 上へ流れる帯
  for (let k = 0; k < 3; k++) {
    const u = (time * 0.8 + k / 3) % 1;
    const y = q.y - u * H;
    g.fillStyle = `rgba(255,240,250,${0.35 * m * (1 - u)})`;
    g.beginPath(); g.ellipse(q.x, y, W * 0.9, W * 0.22, 0, 0, Math.PI * 2); g.fill();
  }
  // 昇るハート
  g.fillStyle = `rgba(255,190,225,${0.85 * m})`;
  for (let k = 0; k < 5; k++) {
    const u = (time * 0.6 + k / 5) % 1;
    const hx = q.x + Math.sin(time * 2 + k * 1.9) * W * 0.6;
    const hy = q.y - u * H * 0.9;
    const r = (3 + 3 * (1 - u)) * s;
    g.beginPath();
    g.moveTo(hx, hy + r);
    g.bezierCurveTo(hx - r * 1.3, hy, hx - r * 0.7, hy - r, hx, hy - r * 0.35);
    g.bezierCurveTo(hx + r * 0.7, hy - r, hx + r * 1.3, hy, hx, hy + r);
    g.fill();
  }
  g.restore();
}

const chandelierCache = gpuWeakCache();
function chandeliersOf(map, towers = false) {
  let list = chandelierCache.get(map);
  if (list) return list;
  list = [];
  // 2026-12-18：高い塔・空中回廊（5 段より高い所・橋）のそばには吊らない（前は、橋の床より低いシャンデリアの鎖が、橋と塔の上の主人公の前を貫いていた）
  const high = (cx, cy, rad = 2) => {
    if (!towers || !hasLevels(map)) return false;   // ダンジョン（ステージ 1 の作りこみの地形）だけ。屋敷・淫魔城の回廊のシャンデリアは、そのまま
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      if (levelAt(map, x, y) >= 5 || spanAt(map, x, y)) return true;
    }
    return false;
  };
  for (const hl of map.halls ?? []) if (!high(hl.cx, hl.cy, 7)) list.push({ cx: hl.cx, cy: hl.cy, hall: true, H: (WH) => Math.min(WH * 1.35, 250) });
  // 淫魔城の吹き抜け（2026-12-08）：上の階の天井から、吹き抜けを貫いて吊る大シャンデリア。
  //   下の階からは高く（天井の無い広間の、はるか上）、上の階からは、回廊の床より少し下（穴の中に下がっている）に見える
  for (const r of map.rooms ?? []) {
    if (!r.openAbove) continue;
    const cx = r.x + Math.floor(r.w / 2);
    const cy = r.y + Math.floor(r.h / 2);
    if (cx < 0 || cy < 0 || cx >= map.w || cy >= map.h) continue;
    if (Math.min(r.w, r.h) - 4 < 4) continue;   // 細い吹き抜けには吊らない（穴が小さく、シャンデリアで埋まる）。下の階は、ふつうのシャンデリア（下の繰り返し）
    if (r.atrium) list.push({ cx, cy, hall: true, big: true, atrium: 'upper', H: r.atriumBridge ? (WH) => Math.min(WH * 1.2, 220) : () => -26 });
    else if (map.tiles[cy * map.w + cx] !== TILE.WALL) list.push({ cx, cy, hall: true, big: true, atrium: 'lower', H: (WH) => Math.min(WH * 1.6, 290) });
  }
  for (const r of map.rooms ?? []) {
    if (r.openAbove && Math.min(r.w, r.h) - 4 >= 4) continue;
    if (r.atrium) continue;   // 上の階の細い吹き抜け：まん中は穴
    if (!(r.w >= 5 && r.h >= 4) || r.mansionKind === 'shrine' || r.mansionKind === 'library' || r.mansionKind === 'bath' || r.mansionKind === 'chapel' || r.mansionKind === 'garden' || r.mansionKind === 'greenhouse' || r.mansionKind === 'music' || r.mansionKind === 'kitchen' || r.mansionKind === 'laundry' || r.mansionKind === 'lab' || r.mansionKind === 'clock' || r.mansionKind === 'dorm' || r.mansionKind === 'punish') continue;   // 狐の社は中庭（空）・書庫はランプ・大浴場は湯の光：シャンデリアは無い（2026-12-03）
    const cx = Math.floor(r.x + r.w / 2);
    const cy = Math.floor(r.y + r.h / 2);
    if (cx < 0 || cy < 0 || cx >= map.w || cy >= map.h || map.tiles[cy * map.w + cx] === TILE.WALL) continue;
    if (list.some((o) => Math.abs(o.cx - cx) + Math.abs(o.cy - cy) < 5) || high(cx, cy, Math.ceil(Math.max(r.w, r.h) / 2))) continue;   // 部屋の中に塔・橋があれば吊らない
    list.push({ cx, cy, hall: false, H: (WH) => Math.min(WH * 1.08, 210) });
  }
  chandelierCache.set(map, list);
  return list;
}
/** 段差の影（2026-12-03）：となりの、もっと高い所（台・段）の足もとに、影を落とす（真上から描いた床の絵に） */
function levelShade(g, map, x, y, T) {
  if (!hasLevels(map) || x < 0 || y < 0 || x >= map.w || y >= map.h) return;
  const i = y * map.w + x;
  if (map.tiles[i] === TILE.WALL || stairAt(map, x, y)) return;
  const lv = levelAt(map, x, y);
  g.save();
  g.globalCompositeOperation = 'multiply';   // 2026-12-03：乗算の影
  paintLevelShade(g, x * T, y * T, T, lv, (dx, dy) => {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || map.tiles[ny * map.w + nx] === TILE.WALL) return null;
    return standTop(map, nx, ny);
  });
  g.restore();
}
/** 地下室の中の物（2026-12-03）：上の階にいるときは、そのマスの手前のふち（床の高さ）より上だけに描く（床の下に隠れる） */
function clipBelowFloor(g, P, x0, y0, T) {
  const a = P.ground(x0 - T * 3, y0 + T, 0);
  const b = P.ground(x0 + T * 4, y0 + T, 0);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.lineTo(b.x, -99999);
  g.lineTo(a.x, -99999);
  g.closePath();
  g.clip();
}
function hasBalconyNear(map, x, y) {
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const d = map.decoAt?.(x + dx, y + dy);
    if (d === DECO.BALCONY || d === DECO.RAIL) return true;
  }
  return false;
}

/**
 * 高さ（2026-12-01）：高い床は少し明るく、南と横の段差の縁に影（落ちる側が暗い）。低い床は暗く沈める。点滅はさせない
 */
function drawHeight(g, map, x, y, T) {
  const hh = map.heightAt(x, y);
  const px = x * T;
  const py = y * T;
  if (hh > 0) {
    g.fillStyle = 'rgba(255, 240, 250, 0.10)';
    g.fillRect(px, py, T, T);
    // 下（南）が低い：段差の縁。濃い影の帯
    if (map.isWalkable(x, y + 1) && map.heightAt(x, y + 1) < hh) {
      g.fillStyle = 'rgba(40, 10, 30, 0.45)';
      g.fillRect(px, py + T - 10, T, 10);
      g.fillStyle = 'rgba(255, 220, 240, 0.35)';
      g.fillRect(px, py + T - 11, T, 2);
    }
    for (const sx of [-1, 1]) {
      if (map.isWalkable(x + sx, y) && map.heightAt(x + sx, y) < hh) {
        g.fillStyle = 'rgba(40, 10, 30, 0.30)';
        g.fillRect(sx < 0 ? px : px + T - 5, py, 5, T);
      }
    }
  } else if (hh < 0) {
    g.fillStyle = 'rgba(20, 30, 60, 0.30)';
    g.fillRect(px, py, T, T);
    if (map.isWalkable(x, y - 1) && map.heightAt(x, y - 1) > hh) {
      g.fillStyle = 'rgba(10, 10, 30, 0.40)';
      g.fillRect(px, py, T, 8);
    }
  }
}

function drawSenseThread(g, exp, T, p, time, spriteH) {
  const th = exp.combat?.senseThread?.();
  const hero = exp.hero;
  if (!th || !hero) return;
  const a = th.a;
  const seen = exp.map.isVisible(a.tx, a.ty);   // 2026-12-01：見えなくても、つながっていれば糸は見える（薄く）
  const hf = tileFeet(hero.renderTile(p).x, hero.renderTile(p).y, T);
  const af = tileFeet(a.renderTile(p).x, a.renderTile(p).y, T);
  const x0 = hf.x; const y0 = hf.y - spriteH * 0.45;
  const x1 = af.x; const y1 = af.y - spriteH * 0.45;
  const sag = 26 + 10 * Math.sin(time * 1.6);
  const mx = (x0 + x1) / 2; const my = (y0 + y1) / 2 + sag;
  const at = (t) => ({ x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1, y: (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1 });
  const k = Math.max(0, Math.min(1, th.k ?? 0));
  const pulse = 0.55 + 0.45 * Math.sin(time * (3 + 4 * k));
  g.save();
  g.globalAlpha = seen ? 1 : 0.45;
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = th.color ?? '#ff7ab8';
  g.shadowColor = th.color ?? '#ff7ab8';
  g.shadowBlur = 10 + 8 * pulse;
  g.globalAlpha = 0.35 + 0.35 * pulse;
  g.lineWidth = 3 + 2 * k;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(mx, my, x1, y1);
  g.stroke();
  g.shadowBlur = 0;
  g.globalAlpha = 0.8;
  g.strokeStyle = '#ffe3f2';
  g.lineWidth = 1;
  g.stroke();
  g.globalCompositeOperation = 'source-over';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = 3 + Math.round(3 * k);
  for (let i = 0; i < n; i++) {
    const t = 1 - ((time * (0.35 + 0.4 * k) + i / n) % 1);   // 冒険者（t=1）→ 主人公（t=0）
    const q = at(t);
    g.globalAlpha = Math.min(1, Math.sin(t * Math.PI) * 1.4);
    g.fillStyle = th.color ?? '#ff7ab8';
    g.font = `bold ${Math.round(T * (0.2 + 0.08 * k))}px sans-serif`;
    g.fillText('♥', q.x, q.y);
  }
  g.restore();
}

/** リアルタイムの遠距離攻撃（2026-11-29。data/girlShots.js）：弧を描いて飛ぶ（ビームはまっすぐ）。うしろに軌跡。落ちる先に印 */
// part（2026-12-02。遠近）：'ground' 落ちる先の印だけ／'air' 飛んでいる弾だけ（place(wx, wy, h)：ワールドの床の点と高さ → 画面の点と大きさ）
const AIR_H = 46;   // 弾が飛ぶ高さ（胸のあたり。ワールドの量）
const flatPlace = (wx, wy, h) => ({ x: wx, y: wy - h, s: 1 });
/** 床の高さ h の楕円（高い床・段の上の、落ちる先の印。2026-12-03：床の層に描くと、台の下に隠れていた） */
function liftedEllipse(g, place, cx, cy, h, rx, ry) {
  g.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const p = place(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, h);   // 床の層の印と同じ大きさ（遠近で縮む）
    if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
  }
}
/**
 * 2026-12-03：弾の立体感。床に落ちる影（高いほど小さく薄い）・影と弾をつなぐ細い線・飛ぶ向きに伸びる光の筋・玉の光。
 *   撃った子と主人公の床の高さ（高台・段・地下）で、弾道も上下する（liftOf(x, y)：その床の高さ）
 */
function shotShadow(g, sh, r, k, color = '40, 0, 30') {
  g.save();
  g.globalAlpha = 1;
  const grd = g.createRadialGradient(sh.x, sh.y, 0, sh.x, sh.y, r);
  grd.addColorStop(0, `rgba(${color}, ${(0.42 * k).toFixed(3)})`);
  grd.addColorStop(1, `rgba(${color}, 0)`);
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(sh.x, sh.y, r, r * 0.42, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
function shotStreak(g, pts, color, width) {
  if (pts.length < 2) return;
  g.save();
  g.lineCap = 'round';
  for (let i = 1; i < pts.length; i++) {
    const k = i / (pts.length - 1);
    g.globalAlpha = 0.08 + 0.5 * k;
    g.strokeStyle = color;
    g.lineWidth = Math.max(1, width * (0.25 + 0.75 * k));
    g.beginPath();
    g.moveTo(pts[i - 1].x, pts[i - 1].y);
    g.lineTo(pts[i].x, pts[i].y);
    g.stroke();
  }
  g.restore();
}
function drawShots(g, exp, T, time, part = 'all', place = flatPlace, liftOf = null) {
  const list = exp.shots ?? [];
  if (!list.length) return;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const s of list) {
    const D = shotDef(s.sp);
    if (!D) continue;
    const L = { ...D.look, size: Math.min(B.render.shotSizeMax ?? 3, (D.look.size ?? 1) * (s.size ?? 1)) };   // 育って大きくなった弾（2026-12-07：大きくなりすぎない）
    const u = Math.min(1, s.t / Math.max(0.01, s.dur));
    const arc = D.kind === 'beam' ? 0 : D.kind === 'breath' ? 0.25 : 0.8;
    const l0 = liftOf ? liftOf(s.fx, s.fy) : 0;
    const l1 = liftOf ? liftOf(s.tx, s.ty) : 0;
    // 2026-12-03：像・肖像画の弾は、唇の高さ（h0）・位置（fdy：マスの真ん中から南へ）から飛び出し、胸の高さへ下りてくる
    const fy0 = s.fy + (s.fdy ?? 0);
    const h0 = part === 'all' ? 0 : s.h0 ?? AIR_H;
    const gx = (v) => (s.fx + (s.tx - s.fx) * v) * T + T / 2;
    const gy = (v) => (fy0 + (s.ty - fy0) * v) * T + T / 2;
    const floorH = (v) => l0 + (l1 - l0) * v;
    const airH = (v) => (part === 'all' ? 0 : h0 + (AIR_H - h0) * v) + Math.sin(v * Math.PI) * T * arc;
    // 床の点（マスの真ん中）と、高さ（弧＋床の高さ）。平らな絵では、高さのぶん上にずらす
    const pos = (v) => place(gx(v), gy(v), floorH(v) + airH(v));
    const ground = (v) => (part === 'all' ? { x: gx(v), y: gy(v) + T * 0.25, s: 1 } : place(gx(v), gy(v), floorH(v)));
    // 落ちる先の印。高い床・段の上なら、宙の層で、その高さに（2026-12-03）
    if (part === 'all' || (part === 'ground' ? !l1 : l1)) {
    g.strokeStyle = `${L.color}${Math.round((0.35 + 0.45 * u) * 255).toString(16).padStart(2, '0')}`;
    g.lineWidth = 2;
    const rx = T * (0.3 + 0.8 * (s.area ?? D.area ?? 0)) * (L.size ?? 1) ** 0.5;
    const ry = T * (0.12 + 0.25 * (s.area ?? D.area ?? 0));
    if (part === 'air') liftedEllipse(g, place, s.tx * T + T / 2, s.ty * T + T / 2, l1, rx, ry);
    else { g.beginPath(); g.ellipse(s.tx * T + T / 2, s.ty * T + (part === 'all' ? T * 0.75 : T / 2), rx, ry, 0, 0, Math.PI * 2); }
    g.stroke();
    }
    if (part === 'ground') continue;
    const hNow = airH(u);
    const hk = Math.max(0, Math.min(1, hNow / (AIR_H + T * 0.8)));   // 0 床〜1 いちばん高い
    if (D.kind === 'beam') {
      const v0 = Math.max(0, u - 0.5);
      const a = pos(v0);
      const b = pos(u);
      // 床に落ちる光の線（ビームの影）
      const ga = ground(v0);
      const gb = ground(u);
      g.save();
      g.globalAlpha = 0.35;
      g.strokeStyle = L.color;
      g.lineWidth = 10 * gb.s;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(ga.x, ga.y); g.lineTo(gb.x, gb.y); g.stroke();
      g.restore();
      // 光の管：外の光・中の色・白い芯（奥ほど細く）
      g.save();
      g.lineCap = 'round';
      g.globalCompositeOperation = 'lighter';
      const grad = g.createLinearGradient(a.x, a.y, b.x, b.y);
      grad.addColorStop(0, `${L.color}00`);
      grad.addColorStop(1, L.color);
      g.strokeStyle = grad;
      for (const [w, al] of [[20, 0.25], [11, 0.55]]) {
        g.globalAlpha = al;
        g.lineWidth = w * b.s;
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
      g.globalAlpha = 1;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3 * b.s;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      // 先の玉
      const head = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, 16 * b.s);
      head.addColorStop(0, 'rgba(255,255,255,0.95)');
      head.addColorStop(0.4, L.color);
      head.addColorStop(1, `${L.color}00`);
      g.fillStyle = head;
      g.beginPath(); g.arc(b.x, b.y, 16 * b.s, 0, Math.PI * 2); g.fill();
      g.restore();
      continue;
    }
    // 床の影と、影から弾へ下りる細い線（どの高さにあるか、分かるように）
    const sh = ground(u);
    const p0 = pos(u);
    shotShadow(g, sh, T * 0.3 * Math.sqrt(L.size ?? 1) * sh.s * (1 - 0.45 * hk), 1 - 0.55 * hk);
    g.save();
    g.globalAlpha = 0.16;
    g.strokeStyle = L.color;
    g.lineWidth = 1;
    g.setLineDash([3, 4]);
    g.beginPath(); g.moveTo(sh.x, sh.y); g.lineTo(p0.x, p0.y); g.stroke();
    g.restore();
    // 飛ぶ向きに伸びる光の筋（速さ）
    const streak = [];
    for (let j = 8; j >= 0; j--) streak.push(pos(Math.max(0, u - j * 0.018)));
    shotStreak(g, streak, L.trail ?? L.color, T * 0.16 * (L.size ?? 1) * p0.s);
    for (let j = 1; j <= 5; j++) {
      const p = pos(Math.max(0, u - j * 0.05));
      g.fillStyle = `${L.trail}${Math.round((0.5 - j * 0.09) * 255).toString(16).padStart(2, '0')}`;
      if (D.kind === 'breath') { g.beginPath(); g.arc(p.x, p.y, T * 0.12 * (L.size ?? 1) * (1 + j * 0.15) * p.s, 0, Math.PI * 2); g.fill(); continue; }
      g.font = `bold ${Math.max(4, Math.round(T * (0.36 - j * 0.04) * (L.size ?? 1) * p.s))}px sans-serif`;
      g.fillText('♥', p.x, p.y);
    }
    const p = pos(u);
    const pb = pos(Math.max(0, u - 0.03));
    const ang = Math.atan2(p.y - pb.y, p.x - pb.x);
    // 玉の光（立体の球のように、上が明るい）
    const R = T * 0.34 * (L.size ?? 1) * (1 + 0.25 * u) * p.s;
    const orb = g.createRadialGradient(p.x - R * 0.25, p.y - R * 0.3, R * 0.05, p.x, p.y, R);
    orb.addColorStop(0, 'rgba(255,255,255,0.55)');
    orb.addColorStop(0.45, `${L.color}66`);
    orb.addColorStop(1, `${L.color}00`);
    g.fillStyle = orb;
    g.beginPath(); g.arc(p.x, p.y, R, 0, Math.PI * 2); g.fill();
    g.shadowColor = L.color;
    g.shadowBlur = 10 + 8 * u;
    g.fillStyle = L.color;
    if (D.kind === 'breath') {
      // 膨らみながら流れる、柔らかい雲（3 つの塊）
      for (let k = 0; k < 3; k++) {
        const ph = time * 2.2 + k * 2.1;
        const cx = p.x + Math.cos(ph) * R * 0.35;
        const cy = p.y + Math.sin(ph) * R * 0.2;
        const rr = T * 0.18 * (L.size ?? 1) * (1 + 0.35 * u) * p.s * (0.8 + 0.25 * k);
        const cl = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
        cl.addColorStop(0, `${L.color}cc`);
        cl.addColorStop(1, `${L.color}00`);
        g.fillStyle = cl;
        g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(Math.max(-0.6, Math.min(0.6, Math.sin(ang) * 0.5)) + Math.sin(time * 9 + s.t * 7) * 0.12);   // 進む向きに傾き、ふるえる
      g.font = `bold ${Math.max(4, Math.round(T * 0.45 * (L.size ?? 1) * (1 + 0.25 * u) * p.s))}px sans-serif`;
      g.fillText(L.glyph, 0, 0);
      g.restore();
    }
    g.shadowBlur = 0;
  }
  g.restore();
}

/** 投げキッス（2026-11-27。battle/girls/stage3/kissBunny.js）：ハートが弧を描いて飛ぶ。床に残ったキスは、唇の形にほんのり光る */
function drawKisses(g, exp, T, time, part = 'all', place = flatPlace, liftOf = null) {
  const lips = exp.kbLips ?? [];
  const flying = exp.kbKisses ?? [];
  if (!lips.length && !flying.length) return;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (part !== 'air') for (const l of lips) {
    if (!exp.map.explored?.[l.y * exp.map.w + l.x]) continue;
    if (part === 'ground' && liftOf?.(l.x, l.y)) continue;   // 高い床の上のキスは、宙の層で（下）
    const cx = l.x * T + T / 2;
    const cy = l.y * T + T * 0.62;
    g.fillStyle = `rgba(255,79,122,${(0.55 + 0.25 * Math.sin(time * 3 + l.x)).toFixed(3)})`;
    g.font = `bold ${Math.round(T * 0.45)}px sans-serif`;
    g.fillText('💋', cx, cy);
  }
  if (part === 'air' && liftOf) for (const l of lips) {   // 高い床・段の上に残ったキス（2026-12-03）
    const lh = liftOf(l.x, l.y);
    if (!lh || !exp.map.explored?.[l.y * exp.map.w + l.x]) continue;
    const p = place(l.x * T + T / 2, l.y * T + T / 2, lh + 4);
    g.fillStyle = `rgba(255,79,122,${(0.55 + 0.25 * Math.sin(time * 3 + l.x)).toFixed(3)})`;
    g.font = `bold ${Math.max(4, Math.round(T * 0.45 * p.s))}px sans-serif`;
    g.fillText('💋', p.x, p.y);
  }
  const kl = (k, v) => (liftOf ? liftOf(k.fx, k.fy) + (liftOf(k.tx, k.ty) - liftOf(k.fx, k.fy)) * v : 0);   // 床の高さ（2026-12-03）
  const kpos = (k, v) => place((k.fx + (k.tx - k.fx) * v) * T + T / 2, (k.fy + (k.ty - k.fy) * v) * T + T / 2, kl(k, v) + (part === 'all' ? 0 : AIR_H) + Math.sin(v * Math.PI) * T * 0.8);
  const kground = (k, v) => (part === 'all' ? { x: (k.fx + (k.tx - k.fx) * v) * T + T / 2, y: (k.fy + (k.ty - k.fy) * v) * T + T * 0.75, s: 1 } : place((k.fx + (k.tx - k.fx) * v) * T + T / 2, (k.fy + (k.ty - k.fy) * v) * T + T / 2, kl(k, v)));
  for (const k of flying) {
    const u = Math.min(1, k.t / Math.max(0.01, k.dur));
    // 落ちる先の印（よけられるように）。高い床・段の上なら、宙の層で、その高さに（2026-12-03）
    const lt = liftOf ? liftOf(k.tx, k.ty) : 0;
    if (part === 'all' || (part === 'ground' ? !lt : lt)) {
      g.strokeStyle = `rgba(255,79,122,${(0.35 + 0.4 * u).toFixed(3)})`;
      g.lineWidth = 2;
      if (part === 'air') liftedEllipse(g, place, k.tx * T + T / 2, k.ty * T + T / 2, lt, T * 0.32, T * 0.12);
      else { g.beginPath(); g.ellipse(k.tx * T + T / 2, k.ty * T + (part === 'all' ? T * 0.75 : T / 2), T * 0.32, T * 0.12, 0, 0, Math.PI * 2); }
      g.stroke();
    }
    if (part === 'ground') continue;
    { const sh = kground(k, u); shotShadow(g, sh, T * 0.3 * sh.s * (1 - 0.4 * Math.sin(u * Math.PI)), 1 - 0.5 * Math.sin(u * Math.PI)); }   // 床の影（2026-12-03）
    // 2026-11-29：飛んでくる軌跡（うしろに、薄れていく桃色のハート）。近づくほど大きく
    for (let j = 1; j <= 5; j++) {
      const p2 = kpos(k, Math.max(0, u - j * 0.05));
      g.fillStyle = `rgba(255,143,192,${(0.45 - j * 0.08).toFixed(3)})`;
      g.font = `bold ${Math.max(4, Math.round(T * (0.42 - j * 0.04) * p2.s))}px sans-serif`;
      g.fillText('♥', p2.x, p2.y);
    }
    const p = kpos(k, u);
    g.shadowColor = '#ff4f7a';
    g.shadowBlur = 10 + 8 * u;
    g.fillStyle = '#ff4f7a';
    g.font = `bold ${Math.max(4, Math.round(T * (0.45 + 0.2 * u) * (k.size ?? 1) * p.s))}px sans-serif`;   // 連続ヒット（2026-12-01）：大きいキス
    g.fillText('💋', p.x, p.y);
    g.shadowBlur = 0;
  }
  g.restore();
}

/**
 * とろっとした粘り気のあるかたまり（スライムのよう）：床に広がった水たまり・ぷるぷる揺れる本体（ふちがうねる）・垂れる糸・つや。
 *   スキル・ノードは大きく、中に印（★・◆）が透けて見える
 */
/** ドレインスライム（大噴出で、まき散らされた）：紫と黄緑のゼリーが、ぷるぷる脈打ち、まわりに光の輪。小さな目 */
function drawSlimeSpill(g, s, T, time, i, part = 'all') {
  const cx = s.x * T + T / 2;
  const cy = s.y * T + T * 0.62;
  const beat = 0.5 + 0.5 * Math.sin(time * 3 + i);
  g.save();
  if (part !== 'body') {
  const aura = g.createRadialGradient(cx, cy, 4, cx, cy, T * 0.9);
  aura.addColorStop(0, `rgba(201, 255, 159, ${(0.25 + 0.15 * beat).toFixed(3)})`);
  aura.addColorStop(0.6, 'rgba(155, 107, 255, 0.18)');
  aura.addColorStop(1, 'rgba(155, 107, 255, 0)');
  g.fillStyle = aura;
  g.fillRect(cx - T, cy - T, T * 2, T * 2);
  }
  if (part === 'ground') { g.restore(); return; }
  const w = T * (0.34 + 0.04 * beat);
  const h = T * (0.26 - 0.03 * beat);
  const body = g.createLinearGradient(cx, cy - h * 1.6, cx, cy + h * 0.6);
  body.addColorStop(0, 'rgba(201, 255, 159, 0.95)');
  body.addColorStop(1, 'rgba(140, 80, 230, 0.95)');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(cx - w, cy + h * 0.5);
  g.quadraticCurveTo(cx - w, cy - h * 1.6, cx, cy - h * 1.8);
  g.quadraticCurveTo(cx + w, cy - h * 1.6, cx + w, cy + h * 0.5);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.55)';
  g.beginPath();
  g.ellipse(cx - w * 0.35, cy - h * 1.1, w * 0.18, h * 0.3, -0.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2a1040';
  g.fillRect(cx - 6, cy - h * 0.6, 3, 4);
  g.fillRect(cx + 3, cy - h * 0.6, 3, 4);
  const u = (time * 0.6 + i * 0.37) % 1;
  g.strokeStyle = `rgba(201, 255, 159, ${(0.7 * (1 - u)).toFixed(3)})`;
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(cx, cy + h * 0.4, w * (1 + u), h * (0.6 + 0.6 * u), 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

// part（2026-12-02。遠近）：'ground' 床の水たまり・しぶき・光／'body' 立つ本体（ぷるぷるの山・糸・つや・印）／'all' 両方
/**
 * お腹のドレインスライム（2026-12-02。battle/combatDrainSlime.js）：主人公のお腹に貼りついた、紫と黄緑のゼリー。
 *   育つ（残りのターンが減る）ほど大きく・ためこんだ経験値が多いほど、中の泡が多い。大噴出が近い（あと 10 ターン）と、速く脈打って桃色に光る
 */
/** 口づけの痕：頬・首・胸・お腹・太ももに、桃色の唇の形（増えるほど、上から順に） */
const LIP_SPOTS = [[-9, -80], [10, -66], [-6, -54], [9, -42], [-10, -30], [6, -18]];
function drawLipMarks(g, fx, fy, n, time) {
  g.save();
  for (let k = 0; k < Math.min(n, LIP_SPOTS.length); k++) {
    const [dx, dy] = LIP_SPOTS[k];
    const x = fx + dx;
    const y = fy + dy;
    const a = 0.75 + 0.2 * Math.sin(time * 2.2 + k);
    g.save();
    g.translate(x, y); g.scale(1.8, 1.8); g.translate(-x, -y);   // 遠くからでも見える大きさ
    g.shadowColor = '#ff2d6a'; g.shadowBlur = 4;
    g.fillStyle = `rgba(255,45,106,${a.toFixed(3)})`;
    g.beginPath();   // 上唇（ふたつの山）と下唇
    g.moveTo(x - 5, y);
    g.quadraticCurveTo(x - 3, y - 3.5, x, y - 1.2);
    g.quadraticCurveTo(x + 3, y - 3.5, x + 5, y);
    g.quadraticCurveTo(x, y + 4.5, x - 5, y);
    g.fill();
    g.strokeStyle = 'rgba(255,220,235,0.7)';
    g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(x - 4, y + 0.2); g.lineTo(x + 4, y + 0.2); g.stroke();
    g.restore();
  }
  g.restore();
}

function drawBellySlime(g, fx, fy, sl, time) {
  const grow = Math.max(0, Math.min(1, 1 - (sl.left ?? 0) / Math.max(1, sl.total ?? 100)));
  const near = (sl.left ?? 99) <= 10;
  const beat = 0.5 + 0.5 * Math.sin(time * (near ? 9 : 3));
  const cx = fx + 2 + (near ? Math.sin(time * 31) * 1.2 : 0);
  const cy = fy - 40;
  const w = 7 + 11 * grow + beat * (near ? 2 : 0.8);
  const h = 6 + 9 * grow - beat * 0.6;
  g.save();
  // まわりの光
  g.globalCompositeOperation = 'lighter';
  const halo = g.createRadialGradient(cx, cy, 2, cx, cy, w * 2.2);
  halo.addColorStop(0, near ? `rgba(255,79,163,${(0.25 + 0.25 * beat).toFixed(3)})` : `rgba(201,255,159,${(0.12 + 0.08 * beat).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(155,107,255,0)');
  g.fillStyle = halo;
  g.fillRect(cx - w * 2.2, cy - w * 2.2, w * 4.4, w * 4.4);
  g.globalCompositeOperation = 'source-over';
  // 本体：ぷるぷる（ふちがうねる）
  const body = g.createLinearGradient(cx, cy - h, cx, cy + h);
  body.addColorStop(0, 'rgba(201,255,159,0.82)');
  body.addColorStop(1, 'rgba(140,80,230,0.88)');
  g.fillStyle = body;
  g.beginPath();
  for (let k = 0; k <= 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    const r = 1 + 0.08 * Math.sin(a * 3 + time * 4) + 0.05 * Math.sin(a * 5 - time * 3);
    const px = cx + Math.cos(a) * w * r;
    const py = cy + Math.sin(a) * h * r;
    if (k) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
  g.fill();
  // 垂れる糸（育つほど）
  const drips = 1 + Math.floor(grow * 3);
  for (let k = 0; k < drips; k++) {
    const u = (time * (0.5 + 0.2 * k) + k * 0.37) % 1;
    const sx = cx + (k - (drips - 1) / 2) * w * 0.55;
    g.strokeStyle = `rgba(170,120,240,${(0.8 * (1 - u)).toFixed(3)})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(sx, cy + h * 0.7);
    g.lineTo(sx, cy + h * 0.7 + u * 10);
    g.stroke();
  }
  // 中の泡（ためこんだ経験値が多いほど）
  const bubbles = Math.min(6, 1 + Math.floor((sl.exp ?? 0) > 0 ? Math.log10((sl.exp ?? 0) + 1) : 0) + (sl.stats?.length ?? 0));
  for (let k = 0; k < bubbles; k++) {
    const u = (time * (0.3 + 0.1 * k) + k * 0.29) % 1;
    g.strokeStyle = `rgba(255,255,255,${(0.55 * (1 - u)).toFixed(3)})`;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx + Math.sin(k * 2.3) * w * 0.5, cy + h * 0.4 - u * h * 1.1, 1.2 + (k % 2), 0, Math.PI * 2);
    g.stroke();
  }
  // つや・小さな目
  g.fillStyle = 'rgba(255,255,255,0.65)';
  g.beginPath();
  g.ellipse(cx - w * 0.35, cy - h * 0.45, w * 0.22, h * 0.2, -0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2a1040';
  g.fillRect(cx - 4, cy - 1, 2, 3);
  g.fillRect(cx + 2, cy - 1, 2, 3);
  if (near) {
    g.strokeStyle = `rgba(255,79,163,${(0.5 + 0.4 * beat).toFixed(3)})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(cx, cy, w + 3, h + 3, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

// こぼれの雫が多いとき（2026-12-08）：主人公に近い GOO_DETAIL 個だけ、ていねいに（ぼかし・しぶき・泡・垂れる糸）。
//   それより遠い雫は軽く描く（形・色・つやだけ）。こぼれ技が重なると、雫 1 つで 20〜40 回描いていて、重くなっていた
const GOO_DETAIL = 8;
let gooLite = new Set();
function markGooLite(list, exp) {
  if (list.length <= GOO_DETAIL) { gooLite = new Set(); return; }
  const h = exp.hero;
  const d = (s) => (h ? Math.abs(s.x - h.tx) + Math.abs(s.y - h.ty) : 0);
  gooLite = new Set([...list].sort((a, b) => d(a) - d(b)).slice(GOO_DETAIL));
}

function drawGoo(g, s, T, time, i, part = 'all') {
  const lite = gooLite.has(s);
  const big = s.kind !== 'exp' && s.kind !== 'npc';
  const seed = s.seed ?? i;
  // 2026-11-29：生々しく・1 粒ずつ違う。形（ふくらみの数・かたより・背の高さ）・色（乳白・桃・濃い桃・肌色）・粘り（垂れる糸の数）・まわりのしぶき
  const rnd = (k) => tileHash(Math.floor(seed * 1000), k, 91);
  const TINTS = [[255, 122, 184], [255, 190, 218], [236, 72, 150], [255, 150, 165], [250, 105, 170]];
  const nodeRgb = s.kind === 'node' && /^#[0-9a-f]{6}$/i.test(s.color ?? '') ? [1, 3, 5].map((k) => parseInt(s.color.slice(k, k + 2), 16)) : null;   // こぼれたノード：その色分けの色（2026-12-16）
  const base = s.potion ? [255, 60, 170] : nodeRgb ?? (s.kind === 'exp' ? TINTS[Math.floor(rnd(4) * TINTS.length)] : (SPILL_RGB[s.kind] ?? SPILL_RGB.exp).split(',').map(Number));
  const rgb = base.join(',');
  const deep = base.map((v) => Math.round(v * 0.55)).join(',');
  const cx = s.x * T + T / 2 + (rnd(7) - 0.5) * T * 0.18;
  const floorY = s.y * T + T * 0.72 + (rnd(8) - 0.5) * T * 0.1;
  const lobes = 3 + Math.floor(rnd(1) * 4);
  const skew = (rnd(2) - 0.5) * 0.5;
  const tall = 0.75 + rnd(3) * 0.6;
  const visc = Math.floor(rnd(5) * 4);
  const sizeJ = 0.85 + rnd(6) * 0.35;
  // 落ちた直後は、べちゃっと広がっていく（はじめて描いたときから 1.2 秒）
  s.drawT0 ??= time;
  const settle = Math.min(1, (time - s.drawT0) / 1.2);
  const ease = 1 - (1 - settle) ** 3;
  const wob = Math.sin(time * (2 + rnd(9)) + seed) * 0.07 + (1 - ease) * 0.25 * Math.sin(time * 18);
  const huge = !big && (s.size ?? 1) >= 4;   // 特大（2026-11-29）
  const R = T * (big ? 0.34 : [0.17, 0.26, 0.36, 0.5][Math.min(4, s.size ?? 2) - 1]) * sizeJ;   // 経験値の雫：重なるほど大きく（小・中・大・特大）
  const pr = R * (1.05 + 0.35 * ease);
  if (part !== 'body') {
  if (huge) {   // 特大：まわりが桃色に脈打って光る（どこにあるか、遠くから分かる）
    const beat = 0.5 + 0.5 * Math.sin(time * 3 + seed);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const halo = g.createRadialGradient(cx, floorY - R * 0.4, 2, cx, floorY - R * 0.4, R * 2.2);
    halo.addColorStop(0, `rgba(255,79,163,${(0.25 + 0.2 * beat).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(255,79,163,0)');
    g.fillStyle = halo;
    g.fillRect(cx - R * 2.2, floorY - R * 2.6, R * 4.4, R * 4.4);
    g.restore();
  }
  // 床に広がった水たまり：ふくらみのある、ぬれた形。ふちにつや
  g.fillStyle = `rgba(${deep},0.32)`;
  g.beginPath();
  const nPts = lite ? 10 : 20;   // 軽く描く雫は、ふちの点を半分に（2026-12-08）
  for (let k = 0; k <= nPts; k++) {
    const a = (k / nPts) * Math.PI * 2;
    const r = pr * (1 + 0.16 * Math.sin(a * lobes + seed) + 0.08 * Math.sin(a * 2 + time * 0.8 + seed));
    const px = cx + Math.cos(a) * r * (1 + skew * Math.cos(a) * 0.4);
    const py = floorY + Math.sin(a) * r * 0.32;
    if (k) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.ellipse(cx - pr * 0.15, floorY - pr * 0.05, pr * 0.7, pr * 0.18, 0, Math.PI * 1.1, Math.PI * 1.75);
  g.stroke();
  // まわりに飛んだしぶき（小さな粒）。軽く描く雫は、なし
  const sat = lite ? 0 : 2 + Math.floor(rnd(10) * 4);
  for (let k = 0; k < sat; k++) {
    const a = rnd(20 + k) * Math.PI * 2;
    const d = pr * (1.3 + rnd(30 + k) * 0.9) * (0.5 + 0.5 * ease);
    const sr = Math.max(1.2, R * (0.08 + rnd(40 + k) * 0.12));
    const sx0 = cx + Math.cos(a) * d;
    const sy0 = floorY + Math.sin(a) * d * 0.35;
    g.fillStyle = `rgba(${rgb},0.75)`;
    g.beginPath();
    g.ellipse(sx0, sy0, sr, sr * 0.6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillRect(sx0 - sr * 0.4, sy0 - sr * 0.4, 1, 1);
  }
  }
  if (part === 'ground') return;
  // 本体：ぷるぷる（上下に伸び縮み）。ふくらみが不ぞろいな、ねばった山。広がるほど、低く平たく
  const sy = (1 + wob) * tall * (1.35 - 0.35 * ease);
  const sx = (1 - wob * 0.6) * (0.8 + 0.2 * ease);
  const top = floorY - R * 1.5 * sy;
  g.shadowColor = `rgba(${rgb},0.8)`;
  g.shadowBlur = lite ? 0 : 6;   // ぼかしは重い。遠い雫は、なし
  const grad = g.createRadialGradient(cx - R * 0.3 + skew * R, top + R * 0.5, 2, cx, floorY - R * 0.3, R * 1.5);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.3, `rgba(${rgb},0.92)`);
  grad.addColorStop(0.8, `rgba(${rgb},0.82)`);
  grad.addColorStop(1, `rgba(${deep},0.85)`);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(cx - R * sx, floorY);
  for (let k = 0; k <= 16; k++) {
    const u = k / 16;
    const a = Math.PI + u * Math.PI;   // 左 → 上 → 右
    const ripple = 1 + 0.06 * Math.sin(u * Math.PI * 5 + time * 4 + seed) + 0.1 * Math.sin(u * Math.PI * lobes + seed);
    const lean = skew * Math.sin(u * Math.PI) * R * 0.5;
    const px = cx + Math.cos(a) * R * sx * ripple + lean;
    const py = floorY - R * 0.2 + Math.sin(a) * R * 1.3 * sy * ripple;
    g.lineTo(px, py);
  }
  g.lineTo(cx + R * sx, floorY);
  g.quadraticCurveTo(cx, floorY + R * 0.25, cx - R * sx, floorY);
  g.fill();
  g.shadowBlur = 0;
  // 中の濃いところ（透けて見える奥行き）と、泡
  const core = g.createRadialGradient(cx + skew * R * 0.3, floorY - R * 0.35 * sy, 1, cx, floorY - R * 0.4 * sy, R * 0.8);
  core.addColorStop(0, `rgba(${deep},0.35)`);
  core.addColorStop(1, `rgba(${deep},0)`);
  g.fillStyle = core;
  g.beginPath();
  g.ellipse(cx, floorY - R * 0.45 * sy, R * 0.75 * sx, R * 0.7 * sy, 0, 0, Math.PI * 2);
  g.fill();
  const bubbles = lite ? 0 : Math.floor(rnd(11) * 3);
  for (let k = 0; k < bubbles; k++) {
    const up = (time * (0.15 + rnd(50 + k) * 0.2) + rnd(60 + k)) % 1;
    const bx = cx + (rnd(70 + k) - 0.5) * R * sx;
    const by = floorY - R * 0.2 - up * R * 1.1 * sy;
    g.strokeStyle = `rgba(255,255,255,${(0.45 * (1 - up)).toFixed(3)})`;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(bx, by, Math.max(1, R * (0.06 + rnd(80 + k) * 0.06)), 0, Math.PI * 2);
    g.stroke();
  }
  // つや：大きな光と、小さな点
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.ellipse(cx - R * 0.32 * sx + skew * R * 0.3, top + R * 0.55 * sy, R * 0.22, R * 0.12, -0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(cx + R * 0.25 * sx, top + R * 0.9 * sy, 2, 2);
  // 垂れる糸：粘り気のぶん（0〜3 本）。本体のわきから、ゆっくり伸びて切れる
  for (let k = 0; k < (lite ? 0 : Math.max(1, visc) + (huge ? 2 : 0)); k++) {   // 特大：糸が多い。軽く描く雫は、なし
    const drip = (time * (0.4 + rnd(90 + k) * 0.4) + seed + k * 0.37) % 1;
    const side = (k % 2 ? -1 : 1) * (0.45 + rnd(100 + k) * 0.3);
    g.strokeStyle = `rgba(${rgb},${(0.85 * (1 - drip)).toFixed(3)})`;
    g.lineWidth = 1.5 + rnd(110 + k) * 1.5;
    g.beginPath();
    g.moveTo(cx + R * side * sx, floorY - R * 0.5 * sy);
    g.quadraticCurveTo(cx + R * (side + 0.2 * Math.sign(side)) * sx, floorY - R * 0.15, cx + R * (side + 0.12 * Math.sign(side)) * sx, floorY + drip * R * 0.6);
    g.stroke();
    // 糸の先の、ふくらんだ雫
    g.fillStyle = `rgba(${rgb},${(0.85 * (1 - drip)).toFixed(3)})`;
    g.beginPath();
    g.arc(cx + R * (side + 0.12 * Math.sign(side)) * sx, floorY + drip * R * 0.6, 1.5 + drip * 1.5, 0, Math.PI * 2);
    g.fill();
  }
  // 特大：中にハートが透けて、ゆっくり脈打つ（ふちにも、桃色の照り）
  if (huge && !s.potion) {
    const beat = 0.5 + 0.5 * Math.sin(time * 3 + seed);
    g.fillStyle = `rgba(255,255,255,${(0.35 + 0.3 * beat).toFixed(3)})`;
    g.font = `bold ${Math.round(R * 0.7)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♥', cx, floorY - R * 0.65 * sy);
    g.strokeStyle = `rgba(255,79,163,${(0.4 + 0.4 * beat).toFixed(3)})`;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(cx, floorY, pr * (1.1 + 0.08 * beat), pr * 0.38, 0, 0, Math.PI * 2);
    g.stroke();
  }
  // 媚薬入り：中にハートが透けて見え、ゆっくり脈打つ
  if (s.potion) {
    g.fillStyle = `rgba(255,255,255,${(0.55 + 0.35 * Math.sin(time * 5 + seed)).toFixed(3)})`;
    g.font = `bold ${Math.round(R * 0.9)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♥', cx, floorY - R * 0.7 * sy);
  }
  // レアスキル（2026-11-29）：虹色の光の柱が立ちのぼる（遠くからでも、どこに落ちたか分かる）
  if (s.kind === 'rare') {
    const hue = (time * 90 + seed * 40) % 360;
    const grad = g.createLinearGradient(cx, floorY, cx, floorY - T * 2.6);
    grad.addColorStop(0, `hsla(${hue}, 100%, 75%, 0.55)`);
    grad.addColorStop(1, `hsla(${(hue + 120) % 360}, 100%, 75%, 0)`);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = grad;
    g.fillRect(cx - T * 0.22, floorY - T * 2.6, T * 0.44, T * 2.6);
    g.restore();
  }
  // 中の印（スキル ★・ノード ◆・レアスキル ✦・雪辱ポイント 雪・我慢の最大値 我・部位への抵抗 守）
  if (big) {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.font = `bold ${Math.round(R * 0.95)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(s.kind === 'skill' ? '★' : s.kind === 'rare' ? '✦' : s.kind === 'rp' ? '雪' : s.kind === 'mpMax' ? '我' : s.kind === 'guard' ? '守' : s.kind === 'resist' ? '耐' : '◆', cx, floorY - R * 0.75 * sy);
  }
  if ((s.kind === 'node' || s.kind === 'rare') && !lite) drawSpilledNodeCrystal(g, s, cx, floorY - R * 1.5 * sy, R, time, seed, rgb);
}

/**
 * こぼれたスキルウェブのノード（2026-12-11）：雫の上に、ウェブのかけら（小さなくもの巣を閉じこめた結晶）が浮かんで、ゆっくり回る。
 *   結晶から雫へ、ちぎれた糸が 3 本たれ下がり、まわりを小さな光が回る。「自分のウェブが、ここに落ちている」と分かるように
 */
function drawSpilledNodeCrystal(g, s, cx, topY, R, time, seed, rgb) {
  const bob = Math.sin(time * 2.2 + seed) * R * 0.12;
  const y = topY - R * 0.9 + bob;
  const r = R * 0.62;
  const spin = time * 0.6 + seed;
  g.save();
  // ちぎれた糸（結晶から雫へ、ゆれながら）
  g.strokeStyle = `rgba(${rgb},0.7)`;
  g.lineWidth = 1;
  for (let k = 0; k < 3; k++) {
    const a = spin + (k / 3) * Math.PI * 2;
    const sx = cx + Math.cos(a) * r * 0.8;
    const sy2 = y + Math.sin(a) * r * 0.35;
    g.beginPath();
    g.moveTo(sx, sy2);
    g.quadraticCurveTo(sx + Math.sin(time * 3 + k) * 4, (sy2 + topY) / 2 + 4, cx + (k - 1) * R * 0.3, topY + R * 0.2);
    g.stroke();
  }
  // うしろの光
  g.globalCompositeOperation = 'lighter';
  const halo = g.createRadialGradient(cx, y, 1, cx, y, r * 2.2);
  halo.addColorStop(0, `rgba(${rgb},0.45)`);
  halo.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = halo;
  g.fillRect(cx - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
  g.globalCompositeOperation = 'source-over';
  // 結晶：六角形（横に回る＝幅が伸び縮み）
  const w = Math.abs(Math.cos(spin)) * 0.55 + 0.45;
  g.translate(cx, y);
  g.scale(w, 1);
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
    if (k) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fillStyle = 'rgba(20,10,34,0.75)';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = `rgba(${rgb},0.95)`;
  g.stroke();
  // 中の小さなくもの巣：6 本の糸と 2 重の輪（中央が赤く脈打つ＝もとは、あなたのノード）
  g.strokeStyle = `rgba(${rgb},0.6)`;
  g.lineWidth = 0.8;
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
  }
  for (const rr of [0.35, 0.65]) {
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
      if (k) g.lineTo(Math.cos(a) * r * rr, Math.sin(a) * r * rr); else g.moveTo(Math.cos(a) * r * rr, Math.sin(a) * r * rr);
    }
  }
  g.stroke();
  const beat = 0.5 + 0.5 * Math.sin(time * 4 + seed);
  g.fillStyle = `rgba(255,42,61,${(0.55 + 0.4 * beat).toFixed(3)})`;
  g.beginPath();
  g.arc(0, 0, r * (0.18 + 0.05 * beat), 0, Math.PI * 2);
  g.fill();
  // つや
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillRect(-r * 0.55, -r * 0.6, r * 0.3, r * 0.08);
  g.restore();
  // まわりを回る小さな光
  g.save();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  for (let k = 0; k < 3; k++) {
    const a = time * 1.8 + seed + (k / 3) * Math.PI * 2;
    g.globalAlpha = 0.4 + 0.4 * Math.sin(time * 3 + k);
    g.beginPath();
    g.arc(cx + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 0.5, 1.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/**
 * 高さの違う床にいる子の足もとの枠（2026-12-11）：下の床は水色・上の床は金。点線の楕円がゆっくり回り、内側をうっすら塗る（点滅はしない）
 *   q：足もとの画面の点（persp.ground。s は遠近の大きさ）
 */
function drawLevelMark(g, q, diff, time, T) {
  const col = diff < 0 ? '127,216,255' : '255,211,107';
  const rx = T * 0.44 * q.s;
  const ry = rx * 0.36;
  g.save();
  g.fillStyle = `rgba(${col},0.16)`;
  g.beginPath();
  g.ellipse(q.x, q.y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = `rgba(${col},0.85)`;
  g.lineWidth = Math.max(1.2, 2 * q.s);
  g.setLineDash([6 * q.s, 4 * q.s]);
  g.lineDashOffset = -time * 10;
  g.stroke();
  g.setLineDash([]);
  // 段の数だけ、小さな山形（▼ 下・▲ 上）を枠の手前に
  const n = Math.min(3, Math.abs(diff));
  g.fillStyle = `rgba(${col},0.9)`;
  for (let i = 0; i < n; i++) {
    const cx = q.x + (i - (n - 1) / 2) * 9 * q.s;
    const cy = q.y + ry + 7 * q.s;
    const h = 5 * q.s;
    g.beginPath();
    if (diff < 0) { g.moveTo(cx - h, cy - h * 0.6); g.lineTo(cx + h, cy - h * 0.6); g.lineTo(cx, cy + h * 0.6); }
    else { g.moveTo(cx - h, cy + h * 0.6); g.lineTo(cx + h, cy + h * 0.6); g.lineTo(cx, cy - h * 0.6); }
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** イベントの床（u.eventZone = { tiles, color }）：脈打つ光のマスと、ふちのハート */
/** その子についてまわる床（ももちゃんの甘い匂い。u.auraZone = { r, color }）：やわらかく光るマス */
function drawAuraZones(g, exp, T, time) {
  for (const u of exp.units ?? []) {
    const z = u.auraZone;
    if (!z || u.hp <= 0 || !exp.map.isVisible(u.tx, u.ty)) continue;
    const beat = 0.5 + 0.5 * Math.sin(time * 1.8 + u.id);
    g.save();
    for (let y = u.ty - z.r; y <= u.ty + z.r; y++) for (let x = u.tx - z.r; x <= u.tx + z.r; x++) {
      if (!exp.map.isWalkable(x, y) || !exp.map.explored?.[y * exp.map.w + x]) continue;
      const edge = Math.max(Math.abs(x - u.tx), Math.abs(y - u.ty)) === z.r;
      g.globalAlpha = (edge ? 0.16 : 0.24) * (0.7 + 0.3 * beat);
      g.fillStyle = z.color;
      g.fillRect(x * T + 1, y * T + 1, T - 2, T - 2);
    }
    g.restore();
  }
}

/** セーフティルーム（2026-12-12。dungeon/safeRoom.js）：やわらかい金色の床と、脈打つ結界の線・ふちに浮かぶハート */
function drawSafeRoom(g, exp, T, time) {
  const r = exp.safeRoom;
  const m = exp.map;
  if (!r || !m) return;
  let seen = false;
  for (let y = r.y; y < r.y + r.h && !seen; y++) for (let x = r.x; x < r.x + r.w; x++) if (m.explored?.[y * m.w + x]) { seen = true; break; }
  if (!seen) return;
  const beat = 0.5 + 0.5 * Math.sin(time * 2.2);
  const x0 = r.x * T;
  const y0 = r.y * T;
  const W = r.w * T;
  const H = r.h * T;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(x0 + W / 2, y0 + H / 2, T * 0.5, x0 + W / 2, y0 + H / 2, W * 0.75);
  gr.addColorStop(0, '#fff2c844');
  gr.addColorStop(0.7, '#ffd6e622');
  gr.addColorStop(1, '#ffd6e600');
  g.globalAlpha = 0.7 + 0.3 * beat;
  g.fillStyle = gr;
  g.fillRect(x0, y0, W, H);
  // 結界の線（二重。外は桃色・内は金色）
  g.globalAlpha = 0.55 + 0.35 * beat;
  g.strokeStyle = '#ff9ec8';
  g.lineWidth = 3;
  g.setLineDash([10, 6]);
  g.lineDashOffset = -time * 18;
  g.strokeRect(x0 + 2, y0 + 2, W - 4, H - 4);
  g.setLineDash([]);
  g.strokeStyle = '#fff2c8';
  g.lineWidth = 1.5;
  g.strokeRect(x0 + 7, y0 + 7, W - 14, H - 14);
  // ふちを回るハート
  g.fillStyle = '#ffc4de';
  const per = 2 * (W + H);
  for (let i = 0; i < 6; i++) {
    let d = ((time * 22 + (i * per) / 6) % per);
    let hx;
    let hy;
    if (d < W) { hx = x0 + d; hy = y0; } else if ((d -= W) < H) { hx = x0 + W; hy = y0 + d; } else if ((d -= H) < W) { hx = x0 + W - d; hy = y0 + H; } else { d -= W; hx = x0; hy = y0 + H - d; }
    g.globalAlpha = 0.5 + 0.4 * Math.sin(time * 3 + i);
    const s = 4;
    g.beginPath();
    g.moveTo(hx, hy + s);
    g.bezierCurveTo(hx - s * 1.6, hy - s * 0.2, hx - s * 0.6, hy - s * 1.6, hx, hy - s * 0.4);
    g.bezierCurveTo(hx + s * 0.6, hy - s * 1.6, hx + s * 1.6, hy - s * 0.2, hx, hy + s);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.85;
  g.fillStyle = '#fff2c8';
  g.font = 'bold 13px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.fillText('セーフティルーム', x0 + W / 2, y0 - 2);
  g.restore();
}

function drawEventZones(g, exp, T, time) {
  for (const u of exp.units ?? []) {
    const z = u.eventZone;
    if (!z || u.hp <= 0) continue;
    // いまの場所のまわり（その子が動けば、床もついてくる）。r の無い古い床は、そのマス
    const tiles = z.r != null ? zoneTiles(u, (x, y) => exp.map.isWalkable(x, y)) : z.tiles ?? [];
    if (!tiles.length) continue;
    const beat = 0.5 + 0.5 * Math.sin(time * 3 + u.id);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const t of tiles) {
      if (!exp.map.explored?.[t.y * exp.map.w + t.x]) continue;
      const x = t.x * T;
      const y = t.y * T;
      const gr = g.createRadialGradient(x + T / 2, y + T / 2, 2, x + T / 2, y + T / 2, T * 0.75);
      gr.addColorStop(0, `${z.color}88`);
      gr.addColorStop(1, `${z.color}00`);
      g.globalAlpha = 0.45 + 0.35 * beat;
      g.fillStyle = gr;
      g.fillRect(x, y, T, T);
      g.globalAlpha = 0.5 + 0.3 * beat;
      g.strokeStyle = z.color;
      g.lineWidth = 2;
      g.strokeRect(x + 3, y + 3, T - 6, T - 6);
    }
    g.globalAlpha = 0.8;
    g.fillStyle = z.color;
    g.font = 'bold 16px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const n = tiles.length;
    for (let i = 0; i < n; i += 3) {
      const t = tiles[(i + Math.floor(time * 2)) % n];
      g.fillText('♥', t.x * T + T / 2, t.y * T + T / 2 - 4 * beat);
    }
    g.restore();
  }
  // 組み合わせ技の余韻の床（2026-12-04。combatComboScene.js）：泡・粘液・踏み跡・膝枕。ゆっくり脈打つ（点滅させない）
  for (const af of exp.comboAfters ?? []) {
    if (!af.tiles?.length) continue;
    const beat = 0.5 + 0.5 * Math.sin(time * 1.6);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const t of af.tiles) {
      if (!exp.map.explored?.[t.y * exp.map.w + t.x]) continue;
      const x = t.x * T;
      const y = t.y * T;
      const gr = g.createRadialGradient(x + T / 2, y + T / 2, 2, x + T / 2, y + T / 2, T * 0.8);
      gr.addColorStop(0, `${af.color}77`);
      gr.addColorStop(1, `${af.color}00`);
      g.globalAlpha = 0.5 + 0.25 * beat;
      g.fillStyle = gr;
      g.fillRect(x, y, T, T);
    }
    g.globalAlpha = 0.7;
    g.fillStyle = af.color;
    g.font = 'bold 14px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < af.tiles.length; i += 2) {
      const t = af.tiles[i];
      g.fillText('♥', t.x * T + T / 2 + 10 * Math.sin(time + i), t.y * T + T / 2 - 3 * beat);
    }
    g.restore();
  }
}

function drawChaseMarkers(g, exp, camX, camY, lw, lh, T, time) {
  const list = chaseUnits(exp);
  if (!list.length) return;
  for (const u of list) {
    const color = u.eventMark?.color ?? '#ff9933';
    const sp = viewZoom.apply({ x: u.tx * T + T / 2 - camX, y: u.ty * T + T / 2 - camY });   // 寄り・傾き（2026-12-02）
    const sx = sp.x;
    const sy = sp.y;
    const beat = 0.5 + 0.5 * Math.sin(time * 5);
    const m = 30;
    const inside = sx >= m && sy >= m && sx <= lw - m && sy <= lh - m;
    g.save();
    g.shadowColor = color;
    g.shadowBlur = 10 + 8 * beat;
    if (inside) {
      if (!exp.map.isVisible(u.tx, u.ty)) {
        // 見えていない所：脈打つ輪とハート
        g.globalAlpha = 0.6 + 0.35 * beat;
        g.strokeStyle = color;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(sx, sy, 16 + 6 * beat, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = color;
        g.font = 'bold 22px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('♥', sx, sy);
      }
      // 札（2026-11-30）：大事な知らせなので、揺らさず・光らせず、暗い札に白い文字で（頭と名札より上）
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      const label = u.eventMark?.text ?? (u.hthEvent?.phase === 'wait' ? 'ここで待ってる♡' : 'お尻シーフ');
      g.font = 'bold 15px sans-serif';
      const tw = g.measureText(label).width;
      const bw = tw + 18;
      const bh = 24;
      const by = sy - T * 2.0 - bh / 2;   // 名札より上
      g.beginPath();
      if (g.roundRect) g.roundRect(sx - bw / 2, by, bw, bh, 8);
      else g.rect(sx - bw / 2, by, bw, bh);
      g.fillStyle = 'rgba(20, 8, 26, 0.9)';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = color;
      g.stroke();
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, sx, by + bh / 2 + 1);
    } else {
      // 画面の外：ふちに矢印
      const cx = lw / 2;
      const cy = lh / 2;
      const ang = Math.atan2(sy - cy, sx - cx);
      const k = Math.min((lw / 2 - m) / Math.max(1e-6, Math.abs(Math.cos(ang))), (lh / 2 - m) / Math.max(1e-6, Math.abs(Math.sin(ang))));
      const ax = cx + Math.cos(ang) * k;
      const ay = cy + Math.sin(ang) * k;
      g.translate(ax, ay);
      g.rotate(ang);
      g.globalAlpha = 0.75 + 0.25 * beat;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(16, 0);
      g.lineTo(-8, -11);
      g.lineTo(-3, 0);
      g.lineTo(-8, 11);
      g.closePath();
      g.fill();
      g.rotate(-ang);
      g.font = 'bold 13px sans-serif';
      g.textAlign = 'center';
      g.fillText(u.eventMark?.name ?? 'お尻シーフ', -Math.cos(ang) * 30, -Math.sin(ang) * 22);
    }
    g.restore();
  }
}

/**
 * 捕まっている・吸収されている冒険者（2026-12-02）：画面の外なら、ふちに桃色の矢印と「名前 吸われ具合」。
 *   画面の中でも見えていない所なら、脈打つ輪。見えていれば何も出さない（頭上の表示がある）
 */
function drawNpcSos(g, exp, camX, camY, lw, lh, T, time, proj = null) {
  // 偽の SOS（2026-12-03。combatLossEvents.js）：本物と同じ印。見えるところに来ても、印だけが残る（捕まっている冒険者は、いない）
  const fake = exp.fakeSos ? [{ kind: 'adventurer', fake: true, tx: exp.fakeSos.x, ty: exp.fakeSos.y, name: exp.fakeSos.name, adv: { binders: [1], vigor: exp.fakeSos.vigor } }] : [];
  for (const u of [...(exp.units ?? []), ...fake]) {
    const st = u.adv;
    if (u.kind !== 'adventurer' || !st || !(st.binders?.length || st.absorb)) continue;
    const absorb = Boolean(st.absorb);
    const color = absorb ? '#ff2d6a' : '#ff4fa3';
    const pj = proj?.(u);
    const sp = pj ?? viewZoom.apply({ x: u.tx * T + T / 2 - camX, y: u.ty * T + T / 2 - camY });
    const m = 30;
    const inside = (pj ? pj.within : true) && sp.x >= m && sp.y >= m && sp.x <= lw - m && sp.y <= lh - m;
    if (inside && exp.map.isVisible(u.tx, u.ty) && !u.fake) continue;
    const beat = 0.5 + 0.5 * Math.sin(time * (absorb ? 8 : 5));
    const text = absorb ? `${u.name} 吸収 あと${st.absorb.left}` : `${u.name} ${Math.round((1 - (st.vigor ?? 1)) * 100)}%`;
    g.save();
    g.shadowColor = color;
    g.shadowBlur = 8 + 8 * beat;
    if (inside) {
      g.globalAlpha = 0.6 + 0.35 * beat;
      g.strokeStyle = color;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(sp.x, sp.y, 14 + 6 * beat, 0, Math.PI * 2);
      g.stroke();
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      g.font = 'bold 12px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30, 0, 14, 0.9)';
      g.strokeText(`SOS ${text}`, sp.x, sp.y - 26);
      g.fillStyle = '#ffe3f2';
      g.fillText(`SOS ${text}`, sp.x, sp.y - 26);
    } else {
      const cx = lw / 2;
      const cy = lh / 2;
      const ang = pj && !pj.within ? Math.atan2(pj.dy, pj.dx) : Math.atan2(sp.y - cy, sp.x - cx);   // 遠近で範囲の外：マスの向きで
      const k = Math.min((lw / 2 - m) / Math.max(1e-6, Math.abs(Math.cos(ang))), (lh / 2 - m) / Math.max(1e-6, Math.abs(Math.sin(ang))));
      const ax = cx + Math.cos(ang) * k;
      const ay = Math.max(150, cy + Math.sin(ang) * k);   // 上のふちは HUD と重ならないように
      g.translate(ax, ay);
      g.rotate(ang);
      g.globalAlpha = 0.75 + 0.25 * beat;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(16, 0);
      g.lineTo(-8, -11);
      g.lineTo(-3, 0);
      g.lineTo(-8, 11);
      g.closePath();
      g.fill();
      g.rotate(-ang);
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      g.font = 'bold 12px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30, 0, 14, 0.9)';
      const lx = -Math.cos(ang) * 46;
      const ly = -Math.sin(ang) * 24;
      g.strokeText(`SOS ${text}`, lx, ly);
      g.fillStyle = '#ffe3f2';
      g.fillText(`SOS ${text}`, lx, ly);
    }
    g.restore();
  }
}

/** 完全体（冒険者を吸収しきった子。2026-12-02）：足もとに金と桃色の二重の冠の輪・体のまわりに立ちのぼる光 */
const MANSION_BOX = { mx: 1.25, back: 1.25, front: 1.25 };   // 屋敷の置き物：となりのマスへ少しはみ出す影・脚・布まで

/**
 * ふつうに描くキャラ（drawUnitBody：影・絵・オーラ・胸元の光・分身のぶれ）が収まる四角（画面の座標。ui/glScene.js の glInBox）。2026-12-19
 *   絵は、いちばん大きい子で 幅 115・高さ 128（× 身長の倍率）。拘束で相手へ寄る（0.45 マス）・滑る床で傾く・オーラは高さの 1.35 倍まで。
 *   足もとから、左右 2.5 マス・上 3.6 マス・下 1.2 マス（その子の遠近の大きさで）。
 *   これより外まで描く光を足したら、ここも広げること（いまは、ももちゃんの甘い匂いのもや：半径 aura.r + 0.5 マス）
 */
/**
 * こぼれた雫・ドレインスライム（drawGoo・drawSlimeSpill）が収まる四角（画面の座標）。2026-12-19
 *   body：立つ本体だけ（平らな床。水たまり・しぶきは、床の絵の層に描く）。雫の半径は 0.6 マスまで・ふちのうねりと糸で 0.8 マス・
 *     落ちた直後は上へ 2.3 マスまで伸びる・レアスキルの光の柱は 2.6 マス。
 *   ground：高さのある床（段・台・窪地）の雫。水たまり・しぶき（2 マス先まで）・特大の光（1.4 マス）も、ここで描く。
 *   足もとから、左右 rx・上 up・下 down マス（その雫の遠近の大きさで）。tools/smoke-spill-box.js が、描いた範囲と比べる。
 *   雫の絵を大きくしたら、ここも広げること
 */
export const SPILL_BOX = { body: { rx: 1.25, up: 3.1, down: 0.8 }, ground: { rx: 2.1, up: 3.1, down: 1.3 } };
export function spillBox(q, T, ground = false) {
  const k = T * q.s;
  const m = ground ? SPILL_BOX.ground : SPILL_BOX.body;
  return [q.x - m.rx * k, q.y - m.up * k, q.x + m.rx * k, q.y + m.down * k];
}
/** 雫の、床の部分だけ（水たまり・しぶき・光）。高さのある床の雫と、確かめ（tools/smoke-spill-box.js）が使う */
export function drawSpillGround(g, s, T, time, i) {
  drawGoo(g, s, T, time, i, 'ground');
  if (s.slime) drawSlimeSpill(g, s, T, time, i, 'ground');
}

export function unitBox(unit, q, B) {
  const T = B.tile.size * q.s;
  let rx = 2.5, up = 3.6, down = 1.2;
  if (unit.speciesId === 'peachGal') { const r = (B.girls?.peachGal?.aura?.r ?? 2) + 1; rx = Math.max(rx, r); up = Math.max(up, r); down = Math.max(down, r); }
  return [q.x - rx * T, q.y - up * T, q.x + rx * T, q.y + down * T];
}

function drawPerfectAura(g, x, y, h, time, seed) {
  g.save();
  const beat = 0.5 + 0.5 * Math.sin(time * 3 + seed);
  for (const [r, col, dir] of [[34 + 4 * beat, '#ffd36b', 1], [26 + 3 * beat, '#ff4fa3', -1]]) {
    g.strokeStyle = col;
    g.globalAlpha = 0.75;
    g.lineWidth = 2.5;
    g.setLineDash([6, 4]);
    g.lineDashOffset = dir * time * 30;
    g.beginPath();
    g.ellipse(x, y - 2, r, r * 0.38, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.setLineDash([]);
  for (let i = 0; i < 6; i++) {
    const u = (time * 0.5 + i / 6) % 1;
    const px = x + Math.sin(i * 2.1 + time) * 18;
    const py = y - 6 - u * h * 0.9;
    g.globalAlpha = 0.8 * Math.sin(Math.PI * u);
    g.fillStyle = i % 2 ? '#ffd36b' : '#ff9fd0';
    g.beginPath();
    g.arc(px, py, 2.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/**
 * 女の子ごとの見た目の印。ももちゃん：まわりの甘い匂いのもや
 */
function drawGirlGlow(g, unit, x, y, run, time, B) {
  if (unit.heroPower) drawHeroPower(g, unit.heroPower, x, y, time, B, unit.id);
  if (unit.harvestCrown) drawHarvestCrown(g, x, y, time, B, unit.id);   // 収穫祭の女王
  if (unit.plumpWatching) drawWatchEye(g, x, y, time, B, unit.id);      // むちむちギャルの見物
  if (unit.stanceMark) drawStanceMark(g, unit.stanceMark, x, y, time, B);
  // 2026-12-10：強い技の予告（windupMark）は、足もとの赤い輪を出さない（プレイヤーの番に、敵の下に赤い丸が出て紛らわしい）。頭の上の札だけで知らせる
  if (unit.unique) {
    // ユニーク：足元に金の輪（ゆっくり回る、二重の輪）
    const T = B.tile.size;
    g.save();
    g.globalAlpha = 0.7 + 0.2 * Math.sin(time * 2.4 + unit.id);
    g.strokeStyle = '#ffd36b';
    g.lineWidth = 2.5;
    g.setLineDash([6, 4]);
    g.lineDashOffset = -time * 14;
    g.beginPath();
    g.ellipse(x, y - 4, T * 0.46, T * 0.2, 0, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha *= 0.6;
    g.beginPath();
    g.ellipse(x, y - 4, T * 0.36, T * 0.15, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
  if (unit.speciesId === 'peachGal') {
    // ももちゃん：まわりに、いつも甘い匂いのもや（ピンク）
    const T = B.tile.size;
    const r = (B.girls.peachGal.aura.r + 0.5) * T;
    g.save();
    const grad = g.createRadialGradient(x, y - 10, T * 0.3, x, y - 10, r);
    grad.addColorStop(0, 'rgba(255,159,200,0.28)');
    grad.addColorStop(1, 'rgba(255,159,200,0)');
    g.globalAlpha = 0.75 + 0.25 * Math.sin(time * 1.6 + unit.id);
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y - 10, r, r * 0.7, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    return;
  }
  void run;
}

/**
 * 勇者の力の印（2026-11-23。combatAftermath）：主人公から移った力が、その子に宿っている。足元の金の輪と、まわりを回る金の火の粉
 *   p = { left：残りのターン, k：強さ }
 */
/** むちむちギャルの見物：頭の上の、ハートの瞳の目（見ているあいだ） */
function drawWatchEye(g, x, y, time, B, seed = 0) {
  const T = B.tile.size;
  const cx = x;
  const cy = y - T * 1.5 + Math.sin(time * 2 + seed) * 2;
  const open = 0.75 + 0.25 * Math.sin(time * 1.3 + seed);
  g.save();
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#ff7ac8';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(cx, cy, 11, 7 * open, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // ハートの瞳
  g.fillStyle = '#ff4f9a';
  g.beginPath();
  g.moveTo(cx, cy + 3);
  g.bezierCurveTo(cx - 6, cy - 1, cx - 3, cy - 6, cx, cy - 2.5);
  g.bezierCurveTo(cx + 3, cy - 6, cx + 6, cy - 1, cx, cy + 3);
  g.fill();
  g.restore();
}

/** 収穫祭の女王：頭の上の金の王冠（ゆれる・きらめく） */
function drawHarvestCrown(g, x, y, time, B, seed = 0) {
  const T = B.tile.size;
  const cx = x;
  const cy = y - T * 1.45 + Math.sin(time * 2.2 + seed) * 2;
  g.save();
  g.shadowColor = '#ffd36b';
  g.shadowBlur = 8;
  g.fillStyle = '#ffd36b';
  g.beginPath();
  g.moveTo(cx - 10, cy + 6);
  g.lineTo(cx - 10, cy - 3);
  g.lineTo(cx - 5, cy + 1);
  g.lineTo(cx, cy - 7);
  g.lineTo(cx + 5, cy + 1);
  g.lineTo(cx + 10, cy - 3);
  g.lineTo(cx + 10, cy + 6);
  g.closePath();
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = '#ff6fa8';
  g.beginPath(); g.arc(cx, cy + 2, 2, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 0.5 + 0.5 * Math.sin(time * 5 + seed);
  g.fillStyle = '#ffffff';
  g.fillRect(cx + 6, cy - 6, 2, 2);
  g.restore();
}

function drawHeroPower(g, p, x, y, time, B, seed = 0) {
  const T = B.tile.size;
  const fade = Math.min(1, p.left / 2);
  const k = 0.6 + 0.4 * (p.k ?? 0.5);
  g.save();
  g.globalAlpha = (0.55 + 0.25 * Math.sin(time * 3 + seed)) * fade;
  g.strokeStyle = '#ffd36b';
  g.lineWidth = 2.5;
  g.shadowColor = '#ffd36b';
  g.shadowBlur = 10;
  g.beginPath();
  g.ellipse(x, y - 4, T * 0.5 * k, T * 0.21 * k, 0, 0, Math.PI * 2);
  g.stroke();
  const n = 5 + Math.round(3 * (p.k ?? 0.5));
  for (let i = 0; i < n; i++) {
    const a = time * 1.8 + (i / n) * Math.PI * 2 + seed;
    const r = T * 0.48 * k;
    const px = x + Math.cos(a) * r;
    const py = y - 10 - B.tile.spriteH * 0.35 + Math.sin(a) * r * 0.45 - ((time * 26 + i * 13) % 30);
    g.globalAlpha = (0.5 + 0.5 * Math.sin(time * 6 + i)) * fade;
    g.fillStyle = i % 2 ? '#fff3c4' : '#ffd36b';
    g.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3);
  }
  g.restore();
}

/**
 * 構えの印（2026-11-22。お尻お姉さん）：足元に脈打つ紫の盾の輪、頭の上に「構え」の札と、残りのターン・返された回数。
 *   mark = { color, title, sub, left, count, max, warn }。warn：主人公が隣にいる（いま叩くと、返される）
 */
function drawStanceMark(g, m, x, y, time, B) {
  const T = B.tile.size;
  const beat = 0.5 + 0.5 * Math.sin(time * (m.warn ? 9 : 4));
  g.save();
  // 足元：二重の輪と、内側の光
  const grad = g.createRadialGradient(x, y - 6, 2, x, y - 6, T * 0.62);
  grad.addColorStop(0, `${m.color}55`);
  grad.addColorStop(1, `${m.color}00`);
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(x, y - 6, T * 0.62, T * 0.28, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = m.warn ? '#ff3d6e' : m.color;
  g.lineWidth = 3 + 2 * beat;
  g.globalAlpha = 0.65 + 0.35 * beat;
  g.beginPath();
  g.ellipse(x, y - 6, T * (0.5 + 0.06 * beat), T * (0.22 + 0.03 * beat), 0, 0, Math.PI * 2);
  g.stroke();
  // 頭の上の札は、ui/intentBadges.js の drawStanceCards（名前・予告の札の上に、重ならないように）
  g.restore();
}

/**
 * エリート個体のオーラ。front=false：体の後ろに立ちのぼる炎（足元の輪と、縦長の光）。front=true：手前を舞い上がる火の粉
 */
// 小さなドットのハート（5×4）
function pixelHeart(g, x, y, s) {
  const rows = ['.X.X.', 'XXXXX', '.XXX.', '..X..'];
  rows.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === 'X') g.fillRect(Math.round(x + (i - 2) * s), Math.round(y + (j - 2) * s), s, s); });
}

// スキルツリーの魔性：ピンクと金の二重の輪、立ちのぼる光、まわりを回るハート
function drawCompleteAura(g, x, y, h, time, seed, front) {
  g.save();
  const beat = 0.5 + 0.5 * Math.sin(time * 2.6 + seed);
  if (!front) {
    for (const [r, color, w] of [[30 + 5 * beat, 'rgba(255, 79, 163, ', 3], [22 + 3 * beat, 'rgba(255, 211, 107, ', 2]]) {
      g.save();
      g.translate(x, y - 2);
      g.scale(1, 0.36);
      g.strokeStyle = color + (0.6 + 0.35 * beat).toFixed(3) + ')';
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    const grad = g.createLinearGradient(0, y, 0, y - h * (1.25 + 0.1 * beat));
    grad.addColorStop(0, 'rgba(255, 79, 163, 0.55)');
    grad.addColorStop(0.5, 'rgba(184, 92, 255, 0.28)');
    grad.addColorStop(1, 'rgba(255, 79, 163, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y - h * 0.5, 38 + 4 * beat, h * 0.66, 0, 0, Math.PI * 2);
    g.fill();
  } else {
    // まわりを回るハート（手前の半周だけ、キャラの前に）
    for (let i = 0; i < 4; i++) {
      const a = time * 1.4 + (i / 4) * Math.PI * 2 + seed;
      if (Math.sin(a) < 0) continue;
      g.globalAlpha = 0.85;
      g.fillStyle = i % 2 ? '#ffd36b' : '#ff4fa3';
      pixelHeart(g, x + Math.cos(a) * 30, y - h * 0.45 + Math.sin(a) * 9, 2);
    }
    // 立ちのぼるハートの粒
    for (let i = 0; i < 6; i++) {
      const ph = (time * 0.45 + i / 6 + seed * 0.17) % 1;
      g.globalAlpha = (1 - ph) * 0.8;
      g.fillStyle = i % 2 ? '#ffd6ec' : '#ff7ac0';
      pixelHeart(g, x + Math.sin(i * 2.3 + time * 2) * (10 + 12 * (1 - ph)), y - 6 - ph * h * 1.15, 1);
    }
  }
  g.restore();
}

/** 生まれつきのエリート（最後のステージ。全員にオーラがある）は、系統の色のオーラ（docs/final-girls/design.md 1 章）。ほかは null（金色） */
function eliteTint(u) {
  if (!u.elite?.native) return null;
  const m = /^#([0-9a-f]{6})$/i.exec(LINEAGES[lineageOf(u.speciesId)]?.color ?? '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, hex: '#' + m[1] };
}

function drawEliteAura(g, x, y, h, time, seed, front, tint = null) {
  const rgba = (a) => (tint ? `rgba(${tint.r}, ${tint.g}, ${tint.b}, ${a})` : null);
  g.save();
  const beat = 0.5 + 0.5 * Math.sin(time * 3.2 + seed);
  if (!front) {
    // 足元の輪
    g.save();
    g.translate(x, y - 2);
    g.scale(1, 0.36);
    g.strokeStyle = rgba((0.55 + 0.35 * beat).toFixed(3)) ?? `rgba(255, 211, 107, ${(0.55 + 0.35 * beat).toFixed(3)})`;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, 26 + 4 * beat, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    // 立ちのぼる光（下ほど濃い）
    for (let i = 0; i < 2; i++) {
      const w = (i ? 24 : 34) + 3 * beat;
      const grad = g.createLinearGradient(0, y, 0, y - h * (1.15 + 0.1 * beat));
      grad.addColorStop(0, i ? 'rgba(255, 120, 200, 0.7)' : rgba(0.7) ?? 'rgba(255, 211, 107, 0.7)');
      grad.addColorStop(0.6, i ? 'rgba(255, 79, 163, 0.32)' : rgba(0.3) ?? 'rgba(255, 190, 90, 0.3)');
      grad.addColorStop(1, 'rgba(255, 79, 163, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(x, y - h * 0.5, w, h * 0.62, 0, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    // 火の粉：足元から頭の上へ、ゆらめきながら
    for (let i = 0; i < 9; i++) {
      const ph = (time * 0.55 + i / 9 + seed * 0.13) % 1;
      const px = x + Math.sin(i * 2.1 + time * 2.4) * (12 + 10 * (1 - ph));
      const py = y - 4 - ph * h * 1.1;
      g.globalAlpha = (1 - ph) * 0.85;
      g.fillStyle = i % 3 ? tint?.hex ?? '#ffd36b' : '#ff7ac0';
      const s = i % 3 ? 2 : 3;
      g.fillRect(Math.round(px), Math.round(py), s, s);
    }
  }
  g.restore();
}

/**
 * 敵の頭上の札（名前・HP・予告）が重ならないように、上へずらす量（o.ly）を決める。
 * 手前（画面の下）の子から順に置き、先に置いた札と重なる札は、重ならなくなるまで上へ。
 * 幅は名前の長さからの目安（描く前なので測れない）。ずれた札には、enemyLabels が体まで細い線を引く
 * hero：主人公の足もとの画面座標と背の高さ { x, y, h }。すぐ手前の子の札は、主人公の顔にかかるので、その子の足もとへ下ろす（2026-12-22。render.faceClear）
 */
export function layoutOverlays(overlays, B, hero = null) {
  const placed = [];
  const F = B.render?.faceClear;
  const sorted = [...overlays].sort((a, b) => b.y - a.y);
  for (const o of sorted) {
    const u = o.unit;
    const intent = Boolean(u.intent) && !(u.intent.kind === 'move' && !u.intent.showMove && B.intent?.hideMove) && !u.bonding;
    const nameW = (u.name?.length ?? 4) * 14 + 64;
    const w = Math.max(nameW, intent ? 150 : 0);
    const bottom = o.y - (o.h ?? B.tile.spriteH) + 6;           // HP バーの下（2026-12-06：その子の画面での背の高さ）
    const stance = Boolean(u.stanceMark || (u.windupMark && u.pendingSkill?.skillId === u.windupMark.skillId));
    const height = (intent ? 74 : 36) + (u.elite ? 16 : 0) + (stance ? 50 : 0);   // 名前と HP（＋予告の札・エリートの印・構えの札）
    const box = { x0: o.x - w / 2, x1: o.x + w / 2, y0: bottom - height, y1: bottom };
    let ly = 0;
    if (F?.enabled && hero && o.y > hero.y + 1 && Math.abs(o.x - hero.x) < hero.h * (F.near + (u.labelLow ? F.keep : 0)) && box.y1 > hero.y - hero.h && box.y0 < hero.y - hero.h * F.chin) {
      ly = o.y + F.below - box.y0;   // 足もとの下へ。ほかの札に当たるなら、いつもの所（頭の上）のまま
      if (placed.some((p) => box.x0 < p.x1 && box.x1 > p.x0 && box.y0 + ly < p.y1 && box.y1 + ly > p.y0)) ly = 0;
    }
    u.labelLow = ly > 0;
    for (let guard = 0; guard < 12 && ly <= 0; guard++) {
      const hit = placed.find((p) => box.x0 < p.x1 && box.x1 > p.x0 && box.y0 + ly < p.y1 && box.y1 + ly > p.y0);
      if (!hit) break;
      ly -= (box.y1 + ly) - hit.y0 + 2;                 // 重なった札の上へ
    }
    o.ly = ly;
    o.box = { x0: box.x0, x1: box.x1, y0: box.y0 + ly, y1: box.y1 + ly };   // 文字の並べ直しで、よける相手（battleFx.layoutText。2026-12-04）
    placed.push(o.box);
  }
}
/** 城門前の、まだ見ていない所・マップの外（2026-12-06）：黒ではなく、夜の暗い芝（形は出さない） */
// 城門前の暗い芝（2026-12-08）：8×8 マスの絵を 1 枚作って、模様（パターン）で、床の絵ぜんぶを 1 回で塗る。
//   マップの外・まだ見ていない所は、その上に何も描かない（見えている所は、ふつうの床がその上に描かれる）
const gardenFogCache = { T: 0, pat: null, ctx: null };
/** 湯気の玉（2026-12-24） */
const steamCache = gpuCache(new Map());
function steamPuff() {
  let c = steamCache.get('puff');
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 48;
  const cg = c.getContext('2d');
  const gr = cg.createRadialGradient(24, 24, 1, 24, 24, 24);
  gr.addColorStop(0, 'rgba(255, 226, 240, 0.34)');
  gr.addColorStop(0.5, 'rgba(255, 226, 240, 0.16)');
  gr.addColorStop(1, 'rgba(255, 226, 240, 0)');
  cg.fillStyle = gr;
  cg.fillRect(0, 0, 48, 48);
  steamCache.set('puff', c);
  return c;
}

function gardenFogFill(g, bd, camX, camY, T) {
  if (gardenFogCache.T !== T || gardenFogCache.ctx !== g) {
    const N = 8;
    const c = document.createElement('canvas');
    c.width = N * T;
    c.height = N * T;
    const cg = c.getContext('2d');
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) drawGardenFog(cg, x, y, T);
    Object.assign(gardenFogCache, { T, ctx: g, pat: g.createPattern(c, 'repeat') });
  }
  g.save();
  g.fillStyle = gardenFogCache.pat;
  g.fillRect(bd.x0 + camX, bd.y0 + camY, bd.x1 - bd.x0, bd.y1 - bd.y0);
  g.restore();
}

function drawGardenFog(g, x, y, T) {
  const px = x * T; const py = y * T;
  g.fillStyle = tileHash(x, y, 4101) < 0.5 ? '#13261a' : '#11231a';
  g.fillRect(px, py, T, T);
  for (let k = 0; k < 6; k++) {
    g.fillStyle = k % 2 ? 'rgba(80,140,90,0.10)' : 'rgba(0,0,0,0.18)';
    g.fillRect(px + Math.floor(tileHash(x + k, y, 4102) * (T - 3)), py + Math.floor(tileHash(x, y + k, 4103) * (T - 3)), 3, 2);
  }
}

/** 城門前の空（2026-12-06）：見上げると、淫魔の城の影。窓に桃色の灯り。いちばん上の塔の先に、ハート */
function drawCastleSilhouette(g, lw, top, camX, time) {
  const hz = Math.max(0, top);
  if (hz < 20) return;
  const cx = lw * 0.5 - camX * 0.04;
  const base = hz + 4;
  const H = Math.min(hz * 0.95, 220);
  g.save();
  g.fillStyle = 'rgba(30,14,42,0.92)';
  const tower = (x, w, h, roof) => {
    g.fillRect(x - w / 2, base - h, w, h);
    g.beginPath(); g.moveTo(x - w / 2 - 3, base - h); g.lineTo(x, base - h - roof); g.lineTo(x + w / 2 + 3, base - h); g.closePath(); g.fill();
  };
  g.fillRect(cx - H * 0.9, base - H * 0.32, H * 1.8, H * 0.32);   // 城壁
  for (const [dx, w, h, r] of [[-0.8, 0.16, 0.5, 0.18], [-0.45, 0.2, 0.68, 0.22], [0, 0.26, 0.92, 0.3], [0.45, 0.2, 0.68, 0.22], [0.8, 0.16, 0.5, 0.18]]) tower(cx + dx * H, w * H, h * H, r * H);
  for (let k = 0; k < 16; k++) {   // 窓の灯り（ゆっくりまたたく）
    const wx = cx + (tileHash(k, 1, 4111) - 0.5) * H * 1.5;
    const wy = base - H * (0.12 + tileHash(k, 2, 4112) * 0.5);
    const a = 0.45 + 0.35 * Math.sin(time * (0.8 + tileHash(k, 3, 4113)) + k);
    g.fillStyle = `rgba(255,120,190,${a.toFixed(2)})`;
    g.fillRect(wx, wy, 2, 3);
  }
  const hy = base - H * 1.22 - 8;   // 塔の先のハート
  const pulse = 1 + 0.12 * Math.sin(time * 2.2);
  g.translate(cx, hy); g.scale(pulse, pulse);
  g.fillStyle = '#ff5fb0';
  g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-8, -2, -4, -8, 0, -3); g.bezierCurveTo(4, -8, 8, -2, 0, 5); g.fill();
  g.restore();
  const mist = g.createLinearGradient(0, base - 30, 0, base + 4);   // 城の足もとの、桃色のもや
  mist.addColorStop(0, 'rgba(255,120,190,0)'); mist.addColorStop(1, 'rgba(255,120,190,0.18)');
  g.fillStyle = mist;
  g.fillRect(0, base - 30, lw, 34);
}

/** 小さなハート（2026-12-08：吹き抜けの光の粒） */
function heartAt(g, x, y, r) {
  g.beginPath();
  g.moveTo(x, y + r);
  g.bezierCurveTo(x - r * 1.4, y, x - r * 0.9, y - r * 1.2, x, y - r * 0.4);
  g.bezierCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.4, y, x, y + r);
  g.fill();
}

/** 吹き抜けの欄干の絵（2026-12-08）：nT マスぶん。高さ 0 → RH+1 を、絵の下 → 上に（2 倍の細かさ）。手すり子は 7 ごと */
const railImgs = gpuCache(new Map());
function castleRailImg(nT, near, T, RH) {
  const key = nT + (near ? 'n' : 'f');
  if (railImgs.has(key)) return railImgs.get(key);
  if (typeof document === 'undefined') return null;
  const K = 2;
  const c = document.createElement('canvas');
  c.width = nT * T * K; c.height = (RH + 1) * K;
  const g = c.getContext('2d');
  const Y = (h) => (RH + 1 - h) * K;
  const band = (h0, h1, col) => { g.fillStyle = col; g.fillRect(0, Y(Math.max(h0, h1)), c.width, Math.abs(h1 - h0) * K); };
  band(5, 0, near ? '#5a2050' : '#4a1a42');   // 台座
  band(7, 5, '#ffd36b');
  const n = Math.max(2, Math.round((nT * T) / 7));
  for (let k = 0; k < n; k++) {   // 手すり子（壺の形）
    const x = ((k + 0.5) / n) * c.width; const w = 2.2 * K;
    const y0 = Y(7); const y1 = Y(RH - 4);
    g.fillStyle = near ? '#e88ab8' : '#c46a9a';
    g.beginPath(); g.moveTo(x - w * 0.8, y0); g.lineTo(x + w * 0.8, y0);
    g.quadraticCurveTo(x + w * 1.6, y0 * 0.6 + y1 * 0.4, x + w * 0.6, y1); g.lineTo(x - w * 0.6, y1);
    g.quadraticCurveTo(x - w * 1.6, y0 * 0.6 + y1 * 0.4, x - w * 0.8, y0); g.fill();
    g.fillStyle = 'rgba(255,230,245,0.45)'; g.fillRect(x - w * 0.5, y1 + 2, Math.max(1, w * 0.5), y0 - y1 - 4);
  }
  band(RH, RH - 4, near ? '#d0659c' : '#a84c80');   // 笠木
  band(RH + 1, RH, '#ffd36b');
  band(RH - 4, RH - 5, 'rgba(40,0,30,0.5)');
  railImgs.set(key, c);
  return c;
}
