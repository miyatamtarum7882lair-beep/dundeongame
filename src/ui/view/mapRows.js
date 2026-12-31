// File: src/ui/view/mapRows.js
// DungeonView のメソッド：立つものの段（2026-12-27 に drawPersp から分けた）。奥の行から手前の行へ、1 行ずつ「段 → 壁・置き物（カメラから遠い列から）→ キャラ」。
//   drawRows：行をまわす。1 行の中身は、マップの種類ごと：meadowRow・cityRow・mansionRow・stoneRow（石のダンジョンと淫魔城）
//   壁は GPU にためて描く（ui/glScene.js）。gm は「2D で描く前に、ためた面を自動で先に貼る」画面。g にじかに描くときは、F.glFlush() を先に
import { tileFeet, depthRow } from '../../dungeon/gridMath.js';
import { floorAlong, levelAt, liftAt, stairAt, standTop } from '../../dungeon/levels.js';
import { persp } from '../perspective.js';
import { glSceneBegin, glSceneFlush, glSceneEnd, glLazy2D, glInBox, glFx, glUnder } from '../glScene.js';
import { meltBegin } from '../wallMelt.js';
import { cellBox } from '../cellBox.js';
import { wallTrimGL, trimOfStyle, WALL_TRIM } from '../relief/wallTrim.js';
import { lensSpecOf, lensRows } from '../../data/lens.js';
import { blurFar } from '../lens.js';
import { hazeRgb, drawUnitShadows } from '../atmosphere.js';
import { drawWindowRow } from '../windowLight.js';
import { treeAt } from '../meadow3d.js';
import { drawLandmarksRow } from '../landmarks3d.js';
import { drawThroneRow } from '../throne3d.js';
import { drawHearthRow } from '../fireplace3d.js';
import { drawCastleMarksRow } from '../castleMarks3d.js';
import { drawLowBedGL } from '../bed3d.js';
import { drawFloorGloss } from '../life/gloss.js';
import { drawWaterMirror } from '../life/mirror.js';
import { drawCampRow } from '../camp3d.js';
import { drawSpanFrontRow, drawRiverBridgePersp } from '../span3d.js';
import { stoneLookOf } from '../terrains/stoneLook.js';
import { hasCanal, drawFalls } from '../terrains/canal.js';
import { rockCornerGL } from '../terrains/shroom.js';
import { domainCovers } from '../domain/cover.js';
import { drawVoidRow, voidLights, voidThemeOf } from '../voidScenery.js';
import '../voidStage1.js';
import '../terrains/voids.js';
import { drawCellarBarrels } from '../cellarProps.js';
import { clipAboveSouth } from '../levels3d.js';
import { lowRows } from './pitRim.js';
import { drawMansionPersp, mansionSpriteAt, mansionWallGLAt, mansionTallAt } from '../mansion3d.js';
import { diningRoomAt, drawDiningTablePersp } from '../dining3d.js';
import { kitchenRoomAt, drawCounterPersp } from '../kitchen3d.js';
import { drawBrothelWallPersp, drawRoomDoorPersp, drawIvyScreenPersp } from '../brothel3d.js';
import { castleWallStyle } from '../castleView.js';
import { castlePropAt, drawCastlePropPersp } from '../castle3d.js';
import { drawRootGrillePersp } from '../stage1Craft.js';
import { drawCryptPropPersp } from '../crypt3d.js';
import { MANSION_BOX } from './unitRows.js';
import { SAKURA_BOX } from '../sakura3d.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { hasColumns, drawColumnsRow } from '../relief/columns.js';
import { archWallOf } from './archWall.js';
import { mirrorAt } from '../realism/places.js';
import { drawPuddleReflections } from '../realism/puddles.js';
import { shaftRowHas, drawShaftRow } from '../realism/shafts.js';
import { reflectMirrorUnits, drawMirrorPersp } from '../realism/mirrors.js';
import { drawWallPersp, drawBarsPersp, drawRailPersp } from '../stone/persp.js';
import { drawWallGL, STAIRWELL_PAL, drawStairsUpPersp, SHADE01 } from '../stone/gpu.js';
import { RISE, solidAt, sunkAt, overWater } from '../dungeon3d.js';
import { drawCutRow } from './cutRow.js';
import { clamp01 } from '../../core/util.js';
import { drawLifeFloor } from '../life/life.js';
import { lifeOf } from '../life/where.js';
import { leanShades } from '../life/lean.js';
import { meltLayer } from '../meltLayer.js';
import { isLagoon } from '../lagoon3d.js';
import { lagoonRowLife } from '../lagoon/rowLife.js';

const WALL_DIM = SHADE01(0.55);
const SOFT_WALLS = new Set(['hedge', 'flesh', 'womb']);   // 生け垣・肉・胎内の壁には、石の柱や回りぶちを付けない

/** 立つものの段（行ごと） */
export const mapRowMethods = {
  /** 描くキャラを、足もとの行ごとに分ける。外では、日・月の向きの長い影も */
  groupUnits(F) {
    const { g, exp, map, T, camX, camY, ya, yb, p } = F;
    const rows = F.rows = new Map();
    this._drawn = [];   // このコマで描いたキャラ（奥 → 手前。主人公の輪郭。2026-12-22）
    for (const u of this.drawnUnits(exp)) {
      // 2026-12-31：行商ちゃん・像・置き物は、いちど見たマスだけ（前は、まだ見ていない部屋の行商ちゃんが、暗がりに立って見えた）
      const seen = u.kind === 'hero' || u.kind === 'ally' || exp.base || map.isVisible(u.tx, u.ty) || (u.kind === 'enemy' || u.kind === 'adventurer' ? map.isVisible(u.fromX, u.fromY) : Boolean(map.explored[u.ty * map.w + u.tx]));
      if (!seen) continue;
      const r = this.poseOf(u, p, map);
      const feet = tileFeet(r.x, r.y, T);
      const row = r.row ?? depthRow(feet.y, T);
      if (row < ya - 1 || row > yb + 1) continue;
      if (!rows.has(row)) rows.set(row, []);
      rows.get(row).push(r.lift != null ? { unit: u, feet, pose: r } : { unit: u, feet });
    }
    if (!F.openAir || F.under) {   // 屋内：灯りの反対へ（2026-12-31。ui/life/lean.js）
      const k = F.A && !F.isle && this._lamps?.length ? lifeOf(map, F.under).lean : 0, us = [];
      if (k) for (const list of rows.values()) for (const d of list) if (d.unit.kind !== 'prop') us.push({ unit: d.unit, fx: d.feet.x - camX, fy: d.feet.y - camY, h: map.height ? this.unitLift(map, d) : 0 });
      if (us.length) drawUnitShadows(g, F.A, leanShades(this._lamps, us, k, F.time), persp, T);
      return;
    }
    const sh = [];
    for (const list of rows.values()) for (const d of list) {
      if (d.unit.kind === 'prop') continue;
      const hf = map.height ? liftAt(map, d.unit.tx, d.unit.ty, F.PC) : 0;
      if (hf === 0) sh.push({ fx: d.feet.x - camX, fy: d.feet.y - camY, h: 0 });
    }
    drawUnitShadows(g, F.A, sh, persp, T);
  },

  /** 水たまりの映りこみ（2026-12-17。ui/dungeonRealism.js）：床を貼ったあと、壁・キャラの前に。映る子の一覧は、壁の鏡でも使う */
  drawReflections(F) {
    const { g, exp, map, T, PC, camX, camY, camYt, time, RL, under } = F;
    F.realUnits = [];
    const mirror = under ? 0 : lifeOf(map).mirror ?? 0;   // 広い水面の映りこみ（2026-12-31。ui/life/mirror.js）
    const gloss = under ? 0 : lifeOf(map).gloss ?? 0;   // 磨いた床の映りこみ（2026-12-31。ui/life/gloss.js）
    if (RL || mirror || gloss) {
      for (const u of exp.units) {
        if (u.kind === 'prop' || u.cloaked) continue;
        if ((u.kind === 'enemy' || u.kind === 'adventurer') && !map.isVisible(u.tx, u.ty)) continue;
        const hf = map.height ? liftAt(map, u.tx, u.ty, PC) : 0;
        if (under ? hf >= 0 : hf < 0) continue;
        const r = u.renderTile(F.p);
        const feet = tileFeet(r.x, r.y, T);
        const fx = feet.x - camX;
        const fy = feet.y - camY;
        const q = persp.ground(fx, fy, hf);
        if (q.z != null && q.z <= 1) continue;
        F.realUnits.push({ unit: u, v: this.viewFor(u), q, fx, fy, hf });
      }
      if (mirror) drawWaterMirror(F, mirror, F.realUnits);
      if (gloss) drawFloorGloss(F, gloss, F.realUnits);
      if (RL) drawPuddleReflections(g, { map, look: RL, P: persp, T, RH: F.RH, camX, camY, camYt, time, WH: F.WH, units: F.realUnits, under, fade: F.farFade, treeAt: F.meadow ? treeAt : null, A: F.A });   // 草原の水たまりには、木の影も（2026-12-18）
    }
    drawLifeFloor(F);   // しずくの輪・ぬれた足あと（2026-12-31。ui/life/）
    this._mirrorOn = F.mirrorOn = (x, y, i, dim) => {   // 壁の古い鏡。2026-12-18：繁華街の店の中（クラブ・酒場・カジノ）の壁の鏡も（cityRowPersp）
      const m = RL && !under ? mirrorAt(map, RL, T, x, y) : null;
      if (!m) return;
      F.glFlush();
      drawMirrorPersp(g, { P: persp, T, camX, camYt, time, units: F.realUnits, alpha: F.solidA(i), dim }, m);
    };
  },

  drawRows(F) {
    const { g, exp, map, lw, lh, T, ya, yb, bd, camX, camYt, A, skyOn, hzY, fogC, farRgb } = F;
    // 2026-12-04：壁は GPU にためて描く。2D で何か描く所の前でだけ、ためた壁を画面へ貼る（glFlush）
    F.gl = Boolean(!F.isle && persp.useGL && !persp.glWallsOff && glSceneBegin(g, lw, lh));   // glWallsOff：確かめ用（壁だけ 2D で。2026-12-08）。拠点の浮島には、壁が無い（2026-12-28）
    const skyRgb = (k) => fogC(skyOn ? hazeRgb(A, A.sky[k]) : farRgb);
    meltBegin(this.meltHoles(map, F.rows, camX, F.camY), { gpu: F.gl, fog: { rgb: fogC(farRgb), top: skyRgb(1), up: skyRgb(0), y0: hzY + 6, y1: (hzY + 6) * 0.55 } });   // 穴ともやの色（2026-12-24）
    // 2026-12-19：キャラ・雫・シャンデリア・置き物は、包んだ画面（gm）へ描く。前は、それらのある行ごとに、重なっていなくても貼っていた（1 コマ 4〜5 回）。
    //   いまは、ためた壁が重なるときだけ（キャラは unitBox）。確かめ用の eager（前の描き方）では、包みが、触れただけで貼る
    F.gm = F.gl ? glLazy2D(g) : g;
    F.glFlush = () => { if (F.gl) glSceneFlush(g); };
    const row = F.isle ? this.isleRow : F.meadow ? this.meadowRow : F.city ? this.cityRow : F.mansion ? this.mansionRow : this.stoneRow;
    const lensRow = this.farBlur(F);
    const voidRow = this.outerScenery(F);
    const vya = Math.floor((bd.y0 + camYt) / T), vyb = Math.floor((bd.y1 + camYt) / T) + 1, near = this.nearRow(F, vyb);
    for (let y = vya; y < ya; y++) { lensRow(y); voidRow(y); }   // マップより奥の行
    const last = Math.max(yb + 1, Math.min(near, map.h + (F.outdoorCity ? 5 : 0)));   // 外の街区は、マップの外にも建物がつづく
    for (let y = ya; y <= last; y++) {
      lensRow(y);
      voidRow(y);
      if (F.under && map.height) this.cellarCapRow(F.gm, map, y, F.xa, F.xb, camX, camYt, F.meadow);   // 2026-12-18：地下にいる：手前の地面の切り口
      row.call(this, F, y);
    }
    for (let y = last + 1; y <= near; y++) voidRow(y);   // マップより手前の行
    if (F.gl) this.glFlushes = glSceneEnd(g);
  },

  /**
   * いちばん手前の行（2026-12-28）：床が画面から出る行 yb より手前でも、背の高い壁の天板は、まだ画面の下のはしに入っている
   *   前は床の行までしか描かず、壁の天板が画面の下で途切れて、黒い帯が出ていた。カメラの高さを超える壁は、天板が見えないので関係ない
   */
  nearRow(F, yb) {
    if (F.isle || F.meadow || F.under) return yb;
    const { T, camYt, lh } = F, H = Math.max(F.wallHs, F.WH);
    let y = yb;
    for (let n = 0; n < 3; n++) {
      const a = persp.ground(persp.tx, (y + 1) * T - camYt, H), b = persp.ground(persp.tx, (y + 2) * T - camYt, H);
      if (a.y >= lh || b.z < 24) break;
      y++;
    }
    return y;
  },

  /** 遠くのピントぼけ（2026-12-24。ui/lens.js）：境目の行を描く直前に、それまでの絵（奥の行）だけをぼかす。地下にいるあいだは、しない */
  farBlur(F) {
    const { g, exp, map, T, camX, camYt } = F;
    const lens = this._lens = F.lens = exp.save?.settings?.mapLens !== false ? lensSpecOf(map) : null;
    const lensK = F.lensK = lens && exp.hero ? Math.max(0, 1 - F.cellarK * 2) : 0;
    const at = new Map(lensK > 0.01 ? lensRows(lens, F.hr.y) : []);
    // 2026-12-25：カメラが止まっているか（ui/lens.js の rests）。寄り・ゆれは、g の変形に入っている
    const m = g.getTransform();
    this._lensTick = (this._lensTick ?? 0) + (this._lensMap === map ? 1 : 2);   // マップが変わったら、番号をとばす（前のマップの絵を使わない）
    this._lensMap = map;
    const cam = F.lensCam = { tick: this._lensTick, key: [camX, camYt, persp.tx, persp.ty, persp.H, persp.D, persp.F, persp.th, m.a, m.e, m.f, lensK].join() };
    return (y) => {
      if (!at.has(y)) return;
      F.glFlush();
      blurFar(g, lens, persp.ground(persp.tx, y * T - camYt).y, at.get(y) * lensK, this._drawn, this.B.tile, at.size === 1 ? cam : null);
    };
  },

  /** マップの外・部屋のあいだの景色（2026-12-10。ui/voidScenery.js）。描くはんいは、マップの外まで（床の絵の範囲と同じ） */
  outerScenery(F) {
    const { exp, map, T, PC, WH, bd, camX, cam, time, cellarK, mansion, brothel, gm } = F;
    voidLights.length = 0;
    const theme = cellarK > 0.98 || F.isle ? null : voidThemeOf(map);
    const xa = Math.floor((bd.x0 + camX) / T) - 1, xb = Math.floor((bd.x1 + camX) / T) + 1;
    return (y) => {
      if (!theme) return;
      const ff = F.gl ? F.farCut(y) : F.farFade(y);
      if (ff <= 0) return;
      glFx(y, 0, F.farFog(y));
      drawVoidRow(gm, { map, y, xa, xb, T, P: persp, cam, WH: this.voidWH(map, PC, WH, mansion, brothel, exp), time, gl: F.gl, hero: this.heroPos, fade: ff * (1 - cellarK), theme });
      glFx();
    };
  },

  // ---------------- どの種類の行でも使う、行の部品 ----------------
  /** ステージの名所の飾り（2026-12-04。ui/landmarks3d.js）と、拠点の飾り・置き物・魔法陣（2026-12-06。ui/camp3d.js） */
  landmarkRow(F, y) {
    const { map, gm, T, camX, camYt, time } = F;
    if (map.throne?.y === y) drawThroneRow(F, y);
    if (map.hearths?.length && !F.city) drawHearthRow(F, y);   // 街（酒場）では、壁のあとに（cityRow）
    if (this._castle) drawCastleMarksRow(F, this._castle, y);   // 淫魔城の低い家具（2026-12-31。ui/castleMarks3d.js）
    const marks = map.landmarks?.length || map.scenery?.length;
    if (!marks && !map.camp) return;   // 名所も拠点の飾りも無いマップ：何もしない（2026-12-19）
    const ff = F.farFade(y);
    if (ff <= 0) return;
    gm.save();
    gm.globalAlpha *= ff;
    if (marks) drawLandmarksRow(gm, persp, map, y, camX, camYt, T, F.RH, time);
    if (map.camp) drawCampRow(gm, persp, map, y, camX, camYt, T, time, this.heroPos);
    gm.restore();
  },
  /** 地下の橋の手前の手すり（2026-12-18） */
  underBridges(F, y) {
    if (F.map.under?.bridges?.length) this.underBridgesRow(F.gm, F.map, y, F.xa, F.xb, F.cam, 'front');
  },
  /** 光の柱：天井の割れ目・ステンドグラスから（2026-12-17） */
  shaftRow(F, y, WH = F.WH) {
    const { g, map, RL, T, under } = F;
    if (RL && shaftRowHas(map, RL, T, y, under)) drawShaftRow(g, { hero: this.heroPos, map, look: RL, P: persp, T, RH: F.RH, camX: F.camX, camYt: F.camYt, time: F.time, WH, under, fade: F.farFade }, y);
  },
  /** 橋の手前の手すり（2026-12-10） */
  spanFront(F, y, style) {
    if (F.map.height) drawSpanFrontRow(F.gm, persp, F.map, y, F.xa, F.xb, F.T, F.cam, F.RH, () => this.spanStyle(F.map, style), () => F.farFade(y));
  },
  /** 窓の光（2026-12-24） */
  windowRow(F, y) {
    if (F.winL?.rows.has(y)) drawWindowRow(F.g, F.map, F.A, F.winL, y, { T: F.T, P: persp, camX: F.camX, camY: F.camYt, time: F.time, alphaOf: (i) => { F.fxWall(i, y); return F.wallA(i); } });
    glFx();
  },
  /** 柱と、柱のあいだ・通路に渡すアーチ（2026-12-28。ui/relief/columns.js）。壁のあと・キャラの前に */
  columnsRow(F, y) {
    const { map } = F;
    this.domainRow(F, y);   // 女の子の蜜室の置き物・沈む壁（2026-12-30。ui/domain/layer.js）
    if (!hasColumns(map) || y < 0 || y >= map.h) return;
    if (F.over === undefined) F.over = archWallOf(this, F);   // アーチの上の壁（2026-12-31）
    drawColumnsRow(map, y, { over: F.over, P: persp, T: F.T, camX: F.camX, camYt: F.camYt, RH: F.RH, time: F.time, xa: F.xa, xb: F.xb, alphaOf: F.wallA, fx: (i) => F.fxWall(i, y), fxNS: (i, yy) => glFx(yy, F.kindOf(i), F.farFog(y)), fxCol: isLagoon(F.cityT) ? () => F.AL.fxLow(y) : null, dim: WALL_DIM });   // 水の都の細い柱：体に重なる所だけ、すかす（2026-12-31。丸ごと溶けると、床に四角い影だけが残って見えた）
    glFx();
  },
  /** 列の並びを、カメラから遠い順に（同じ行の中で、手前の側の壁があとに重なるように） */
  farFirst(F, xs) {
    const c = (persp.tx + F.camX) / F.T - 0.5;
    return xs.sort((a, b) => Math.abs(b - c) - Math.abs(a - c));
  },
  /** 地下の高さ wb から描く写し方（地下の柱・樽・本棚を、2D で描くとき） */
  sunkPersp: (wb) => ({ ...persp, ground: (wx, wy, h = 0) => persp.ground(wx, wy, h + wb) }),

  // ---------------- 草原・町 ----------------
  meadowRow(F, y) {
    const { gm, exp, map, xa, xb, camX, camY, camYt, cam, time } = F;
    this.levelsRowPersp(gm, map, exp, y, xa, xb, camX, camYt, time, 'meadow');   // 高台・窪地（2026-12-02）
    this.stairwellRow(gm, map, y, xa, xb, camX, camYt, time, STAIRWELL_PAL.meadow);
    this.landmarkRow(F, y);
    this.meadowRowPersp(gm, map, exp, y, xa, xb, F.rows.get(y), cam, time, camX, camY, F.AL, () => this.columnsRow(F, y));
    this.underBridges(F, y);
    this.shaftRow(F, y);
    this.reliefFrontRow(F, y, 'meadow');
    this.spanFront(F, y, 'meadow');
  },
  cityRow(F, y) {
    const { gm, exp, map, xa, xb, camX, camY, camYt, cam, time, cityT, under } = F;
    this.levelsRowPersp(gm, map, exp, y, xa, xb, camX, camYt, time, 'city', cityT);
    if (!under) this.stairwellRow(gm, map, y, xa, xb, camX, camYt, time, STAIRWELL_PAL.city);
    this.landmarkRow(F, y);
    this.cityRowPersp(gm, map, exp, y, xa, xb, F.rows.get(y), cam, time, camX, camY, F.AL, cityT, () => { drawCutRow(this, F, y); if (map.hearths?.length) drawHearthRow(F, y); if (isLagoon(cityT)) lagoonRowLife(F, y, this.heroPos); this.columnsRow(F, y); }, F);
    this.underBridges(F, y);
    if (F.RL?.lamp && under) this.underLampsRow(gm, map, y, camX, camYt, time);
    this.shaftRow(F, y);
    this.reliefFrontRow(F, y, 'city');
    this.spanFront(F, y, 'city');
  },

  // ---------------- 屋敷 ----------------
  mansionRow(F, y) {
    const { gm, exp, map, PC, xa, xb, camX, camY, camYt, time, under } = F;
    this.levelsRowPersp(gm, map, exp, y, xa, xb, camX, camYt, time, 'mansion');   // 高い床（回廊・高台。2026-12-02）：一段上がった床の箱。手前と横（低い側）に段の面
    if (!under) this.stairwellRow(gm, map, y, xa, xb, camX, camYt, time, STAIRWELL_PAL.mansion);   // 出口の階段（2026-12-15）
    if (y < map.h) {
      const wall = (i) => map.tiles[i] === TILE.WALL;
      const xs = [];
      for (let x = xa; x <= xb; x++) {
        const i = y * map.w + x;
        if (!map.explored[i]) continue;
        const dk = map.deco[i];
        const stands = mansionSpriteAt(map, x, y) || (wall(i) && (map.edge[i] || dk)) || dk === DECO.CONFESS || dk === DECO.ARCH   // 告解室・薔薇のアーチは、床の上に立つ立体（2026-12-03）
          || (wall(i) && y + 1 < map.h && map.deco[i + map.w] === DECO.TABLE && wall(i + map.w))
          || dk === DECO.BED;   // 客室の低いベッド（2026-12-31。ui/bed3d.js）
        if (stands) xs.push(x);
      }
      for (const x of this.farFirst(F, xs)) this.domainOver(F, x, y, this.mansionStand);
      drawCutRow(this, F, y);
    }
    glFx();
    this.windowRow(F, y);
    this.landmarkRow(F, y);
    this.underBridges(F, y);
    if (F.RL?.lamp && under) this.underLampsRow(gm, map, y, camX, camYt, time);   // 地下の吊り灯
    this.columnsRow(F, y);
    this.unitsPersp(gm, exp, F.rows.get(y), camX, camY, time, y);
    this.shaftRow(F, y, PC.mansionWallH ?? 184);   // 礼拝堂のステンドグラス など
    this.reliefFrontRow(F, y, 'mansion');
    this.spanFront(F, y, 'mansion');
    this.chandelierPersp(gm, map, y, camX, camYt, time, PC.mansionWallH ?? 184);   // 部屋のシャンデリア（2026-12-03）
  },
  /** 屋敷の壁・置き物 1 マス */
  mansionStand(F, x, y) {
    const { gm, exp, map, T, PC, WH, cam, camX, camYt, time, cellarK, under } = F;
    const i = y * map.w + x;
    const dk = map.deco[i];
    const dim = !map.visible[i];
    const isWall = map.tiles[i] === TILE.WALL;
    if (map.height && map.height[i] < 0 && isWall) { this.mansionUnderStand(F, x, y, i); return; }
    if (F.cellarA(i) <= 0.01) return;   // 地下室にいる：上の階の壁は描かない
    if (dk === DECO.BED && !isWall) { glFx(y - 0.5, 1, F.farFog(y)); drawLowBedGL(persp, x * T - camX, y * T - camYt, T, y, { alpha: F.cellarA(i) * F.farCut(y), dim }); glFx(); return; }
    const mWH = PC.mansionWallH ?? 184;
    const glw = F.gl && mansionWallGLAt(map, exp, x, y);   // 壁紙の壁（GPU）。ほかは 2D：背の高い壁の仲間（肖像画・本棚・生け垣）と、置き物
    const alpha = glw ? F.wallA(i) : isWall && mansionTallAt(map, exp, x, y) ? F.solidA(i) : F.propA(i);
    if (glw) F.fxWall(i, y); else glFx();
    if (under && isWall && !dk && F.cellarRim(i)) {   // 2026-12-18：地下にいる：地下のまわりの壁は、石の壁（部屋の壁紙ではなく）
      if (glUnder()) {
        F.fxWall(i, y);
        const ok = drawWallGL(map, x, y, T, persp, cam, { time, alpha: F.wallA(i), dim, WH: mWH, torch: false });
        glFx();
        if (ok) return;
      }
      drawWallPersp(gm, map, x, y, T, persp, cam, { time, alpha: F.solidA(i), dim, WH: mWH, torch: false });
      return;
    }
    // 2026-12-19：部屋の置き物（2D の椅子・寝台・衣装だんす・手すり・卓）は、そのマスのまわり（MANSION_BOX）に収まる。
    //   ためた壁が、そこにかかっていなければ、貼らずに描く（ui/glScene.js の glInBox。前は、置き物のある行ごとに貼っていた）
    const base = levelAt(map, x, y) > 0 ? F.RH : 0;
    const box = cellBox(persp, x, y, T, camX, camYt, { ...(dk === DECO.SAKURA ? SAKURA_BOX : MANSION_BOX), h0: -T * 0.25, h1: base + mWH + T });
    if (dk === DECO.TABLE) {
      if (diningRoomAt(exp, x, y)) glInBox(box, () => drawDiningTablePersp(gm, map, x, y, T, persp, cam, time, { alpha, dim }));   // 大食堂の長いテーブル（2026-12-03）
      else if (kitchenRoomAt(exp, x, y)) glInBox(box, () => drawCounterPersp(gm, map, x, y, T, persp, cam, time, { alpha, dim }));   // 厨房の調理台（2026-12-03）
      else glInBox(box, () => this.teaTablePersp(gm, map, x, y, cam, time, alpha, dim));
      return;
    }
    glInBox(box, () => drawMansionPersp(this, gm, map, exp, x, y, T, persp, cam, { time, alpha, dim, WH: PC.mansionWallH ?? 120, base }));
    if (F.RL?.mirror && isWall && !dk) F.mirrorOn(x, y, i, dim);   // 屋敷の鏡（2026-12-18）
  },
  /** 屋敷の地下の格子・仕切り・樽 1 マス（2026-12-02） */
  mansionUnderStand(F, x, y, i) {
    const { gm, map, T, PC, WH, cam, camX, camYt, time, under } = F;
    const dk = map.deco[i];
    const dim = !map.visible[i];
    const shelfK = dk === DECO.SHELF ? PC.shelfK ?? 0.6 : 1;
    const wb = map.height[i] * F.RH;
    if (dk === DECO.WATER) return;   // 地下の水（水面は床の絵。2026-12-18）
    if (F.gl && this.underWallGL(map, x, y, cam, wb, { alpha: F.farCut(y), dim, time, WH: dk === DECO.SHELF ? Math.min(WH, -wb) * shelfK : WH })) return;
    const px = x * T - camX, py = y * T - camYt;
    gm.save();
    if (!under) clipAboveSouth(gm, persp, px, py, T);   // 2026-12-03：上の階からは、床の下に隠れる（部屋の床に、格子が透けて見えていた）
    if (under && this._heroBox && y > this._heroBox.row) gm.globalAlpha *= 0.35;   // 地下にいる：主人公より手前の柱・樽は薄く（2026-12-18）
    if (dk === DECO.BARS) drawBarsPersp(gm, map, x, y, T, persp, cam, { dim, base: wb });
    else if (dk === DECO.BARREL) drawCellarBarrels(gm, this.sunkPersp(wb), px, py, T, dim, x * 31 + y * 17);   // 酒蔵・湯沸かしの湯桶・食料庫（2026-12-18）
    else drawWallPersp(gm, map, x, y, T, this.sunkPersp(wb), cam, { time, dim, WH: Math.min(WH, -wb) * shelfK });
    gm.restore();
  },

  // ---------------- 石のダンジョン・淫魔城 ----------------
  stoneRow(F, y) {
    const { g, gm, exp, map, T, WH, xa, xb, camX, camY, camYt, cam, time, brothel, under } = F;
    this.levelsRowPersp(gm, map, exp, y, xa, xb, camX, camYt, time, brothel ? 'brothel' : 'dungeon');   // 回廊・階段（吹き抜けの大広間）・高台・窪地
    if (!brothel && !under) this.stairwellRow(gm, map, y, xa, xb, camX, camYt, time, null);   // 下り階段の口（2026-12-15）
    if (y < map.h) {
      F.topAt ??= this.stoneTops(F);
      this._look = brothel ? null : stoneLookOf(map);
      if (brothel && !under && y >= 0) this.castleStairsUp(F, y);
      const xs = [];
      for (let x = xa; x <= xb; x++) {
        const i = y * map.w + x;
        const dk = map.deco[i];
        if (!map.explored[i] || map.tiles[i] !== TILE.WALL || dk === DECO.VOID) continue;
        if (!map.edge[i] && !(brothel && castlePropAt(map, x, y))) continue;
        if (dk === DECO.WATER && (!(brothel && this._castle) || map.height?.[i] < 0)) continue;   // 水面は床の絵。2026-12-18：地下の水（城の地下）も
        xs.push(x);
      }
      for (const x of this.farFirst(F, xs)) this.domainOver(F, x, y, this.stoneStand);
      drawCutRow(this, F, y);
      if (brothel) for (let x = xa; x <= xb; x++) {
        const i = y * map.w + x;
        if (map.explored[i] && map.tiles[i] !== TILE.WALL && map.deco[i] === DECO.ROOMDOOR) { F.glFlush(); const side = (dy) => map.tiles[i + dy * map.w] === TILE.WALL || map.deco[i + dy * map.w] === DECO.ROOMDOOR; drawRoomDoorPersp(g, x, y, T, persp, cam, { alpha: F.solidA(i), dim: !map.visible[i], ew: !(side(-1) && side(1)) }); }
      }
    }
    this.windowRow(F, y);
    if (!brothel && !under) { drawFalls(F, y); this.canalBridges(F, y, 'back'); }   // 地下水路の、壁の口から落ちる水と、石橋（2026-12-31）
    this.shaftRow(F, y);   // 天井の割れ目からの光の柱
    this.landmarkRow(F, y);
    this.columnsRow(F, y);
    this.unitsPersp(gm, exp, F.rows.get(y), camX, camY, time, y);
    if (!brothel && !under) this.canalBridges(F, y, 'front');
    this.reliefFrontRow(F, y, brothel ? 'brothel' : 'dungeon');
    this.spanFront(F, y, brothel ? 'brothel' : 'dungeon');
    this.underBridges(F, y);   // 地下水路の石橋の手前の手すり
    this.chandelierPersp(gm, map, y, camX, camYt, time, WH);   // 天井の高い広間のシャンデリア（2026-12-02）
  },
  /** 地下水路の石橋（2026-12-31）：奥の手すりと桁（back）→ キャラ → 手前の手すり（front）。地下の橋は、地下の高さで（underBridges） */
  canalBridges(F, y, part) {
    const { map, T, xa, xb, cam } = F;
    if (!hasCanal(map) || y < 0 || y >= map.h) return;
    for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
      const i = y * map.w + x;
      if (map.deco[i] !== DECO.BRIDGE || !map.explored[i] || map.height?.[i] < 0 || domainCovers(map, x, y)) continue;
      F.glFlush();
      drawRiverBridgePersp(F.g, persp, map, x, y, T, cam, { part, dim: !map.visible[i], style: this.spanStyle(map), alpha: F.farFade(y) });
    }
  },
  /** 淫魔城の上り階段（2026-12-15） */
  castleStairsUp(F, y) {
    const { gm, map, T, xa, xb, camX, camYt, time } = F;
    for (let x = xa; x <= xb; x++) {
      const i = y * map.w + x;
      if (map.explored[i] && map.tiles[i] === TILE.STAIRS && !stairAt(map, x, y)) drawStairsUpPersp(gm, persp, x * T - camX, y * T - camYt, T, time, { dim: !map.visible[i], seed: x * 31 + y, base: Math.max(0, standTop(map, x, y)) * F.RH });
    }
  },
  /** 天井の高い広間（2026-12-02）の壁の、高さの倍率。主人公より手前の行は、ふつうの高さまで、なめらかに下げる
   *    （2026-12-31：カメラより高い壁が、画面の左右の半分をふさいでいた） */
  tallWallK(map, i, y) {
    if (!map.tallMask?.[i]) return 1;
    return 1 + ((this.B.relief?.tall?.wallMul ?? 1.9) - 1) * (this.heroPos ? clamp01(1 - (y - this.heroPos.y)) : 1);
  },
  /** 石のダンジョン・淫魔城の、壁の上面の高さ（まだ見ていない所・マップの外は、景色の上面＝ふつうの壁の高さ） */
  stoneTops(F) {
    const { map, WH, PC, brothel } = F, H = brothel ? PC.brothelWallH ?? 184 : WH;
    return (x, y) => {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) return H;
      const i = y * map.w + x;
      return !map.explored[i] || !map.edge[i] ? H : H * this.tallWallK(map, i, y) * (!brothel && map.deco[i] === DECO.SHELF ? PC.shelfK ?? 0.6 : 1);
    };
  },
  /** 地下水路・きのこの洞の、壁と上面の絵（2026-12-31。ui/terrains/stoneLook.js）。ほかの地形は、いつもの石積み */
  stoneArt(F, x, y, skip, H) {
    const look = this._look;
    if (!look || skip) return null;
    return { faceImg: look.face(x, y, F.T, Math.max(1, Math.round(H / RISE))), capImg: look.cap(x, y, F.T), whole: true, rim: look.rim, torch: !look.bare };
  },
  /** きのこの洞：まわりに出っぱった角を、でこぼこの岩でかくす（四角い箱に見えないように。2026-12-31） */
  rockCorners(F, x, y, H, i) {
    const { map, T, camX, camYt } = F, open = (dx, dy) => !solidAt(map, x + dx, y + dy), seen = (dx, dy) => { const j = (y + dy) * map.w + x + dx; return map.explored[j] === 1; }, x0 = x * T - camX, y0 = y * T - camYt;
    F.fxWall(i, y);
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (!open(dx, 0) || !open(0, dy) || !(seen(dx, 0) || seen(0, dy))) continue;
      rockCornerGL(persp, x0 + (dx > 0 ? T - 7 : 7), y0 + (dy > 0 ? T - 7 : 7), H, x * 7 + y * 13 + dx * 3 + dy, { alpha: F.wallA(i), tint: map.visible[i] ? null : WALL_DIM }, this._look.face(x, y, T, 3));
    }
    glFx();
  },
  /** 石のダンジョン・淫魔城の壁・置き物 1 マス */
  stoneStand(F, x, y) {
    const { g, map, T, PC, WH, cam, camX, camYt, time, cellarK, brothel } = F;
    const i = y * map.w + x;
    const dk = map.deco[i];
    const dim = !map.visible[i];
    const under = Boolean(map.height && map.height[i] < 0);   // 地下室・窪地の中の格子・仕切り（2026-12-05：淫魔城でも、地下の高さに描く。前は地上に城の壁として立っていた）
    if (cellarK > 0.98 && !under && !F.cellarRim(i)) return;   // 地下室にいる：上の階の壁は描かない
    const tallK = this.tallWallK(map, i, y);
    if (brothel && !under) { this.castleStand(F, x, y, i, tallK); return; }
    if (this._crypt && dk === DECO.HEDGE) { if (F.gl) F.AL.fxLow(y); else glFx(); drawRootGrillePersp(g, map, x, y, T, persp, cam, { alpha: F.gl ? F.wallA(i) : F.propA(i), screenAlpha: F.solidA(i), dim, WH: WH * tallK }); glFx(); return; }   // 石垣と、根と蔦の格子（2026-12-10。2026-12-29：通れないと分かる形に）
    const wb = under ? map.height[i] * F.RH : 0;   // 地下室の中の格子・仕切り
    const shelf = dk === DECO.SHELF;
    const shelfK = shelf ? PC.shelfK ?? 0.6 : 1;   // 2026-12-10：本棚の列は、壁より低く（狭い通路の奥が見えるように）
    if (dk === DECO.RAIL && !wb) {   // 手すり：うしろの子の体の所だけ溶ける（2026-12-31：前は、すぐ手前の手すりが、マスごと消えた）
      const base = levelAt(map, x, y) > 0 ? F.RH : 0;
      F.glFlush();
      meltLayer(g, cellBox(persp, x, y, T, camX, camYt, { mx: 0.2, back: 0.1, front: 0.1, h0: base, h1: base + T * 0.65 }), y, F.railA(i), (gg, a) => { gg.save(); if (a < 1) gg.globalAlpha *= a; drawRailPersp(gg, map, x, y, T, persp, cam, { dim, base }); gg.restore(); }, 0, 1);
      return;
    }
    const cutW = cellarK > 0.5 && this._heroBox && y > this._heroBox.row;   // 2026-12-18：地下にいる：主人公より手前の壁は、主人公の姿の所をくり抜く（2D で描く。heroWindowDraw）
    if (F.gl && (wb || dk === DECO.BARS) && this.underWallGL(map, x, y, cam, wb, { alpha: F.wallA(i), dim, time, WH: WH * shelfK })) return;   // 2026-12-25：地下の壁・格子・樽も GPU で（手前の壁は、地上と同じように、主人公のまわりだけ溶ける）
    F.fxWall(i, y);
    const gl = F.gl && (!cutW || glUnder()) && dk !== DECO.BARS && dk !== DECO.RAIL && !wb && drawWallGL(map, x, y, T, persp, cam, { time, dim, shelf, alpha: F.wallA(i), WH: WH * tallK * shelfK, topAt: under ? null : F.topAt, trim: shelf || under || this._look?.bare ? null : () => this.wallTrims(F, x, y, WH * tallK, F.wallA(i)), ...this.stoneArt(F, x, y, shelf || under, WH * tallK) });
    glFx();
    if (gl) {
      if (this._look?.bare && !shelf) this.rockCorners(F, x, y, WH * tallK, i);
      if (this._crypt) { F.fxWall(i, y); drawCryptPropPersp(g, map, x, y, T, persp, cam, { alpha: F.wallA(i), dim, time }); glFx(); }   // 2026-12-29：壁の飾りも、壁と同じ穴で溶ける（前は、壁だけが溶けて、蔦や旗が宙に残っていた）
      F.mirrorOn(x, y, i, dim);
      return;
    }
    F.glFlush();
    const alpha = dk === DECO.BARREL ? F.propA(i) : F.solidA(i, WH * tallK * shelfK);
    const draw = (k) => this.stoneStand2D(F, x, y, i, { alpha: alpha * k, whole: k === 1, wb, shelf, shelfK, tallK });
    if (cutW) this.heroWindowDraw(g, draw); else draw(1);
  },
  /** 同じ物を 2D で（GPU で描けない物・WebGL が無いとき）。alpha：濃さ・whole：くり抜かずに描く */
  stoneStand2D(F, x, y, i, { alpha, whole, wb, shelf, shelfK, tallK }) {
    const { g, map, T, WH, cam, camX, camYt, time, cellarK } = F;
    const dk = map.deco[i];
    const dim = !map.visible[i];
    const px = x * T - camX, py = y * T - camYt;
    const sunk = () => { if (cellarK < 0.5) clipAboveSouth(g, persp, px, py + lowRows(map, x, y) * T, T); };   // 上の階からは、床の下に隠れる
    if (dk !== DECO.BARS && dk !== DECO.RAIL && !wb) {
      drawWallPersp(g, map, x, y, T, persp, cam, { time, dim, shelf, alpha, WH: WH * tallK * shelfK, ...this.stoneArt(F, x, y, shelf, WH * tallK) });
      if (this._crypt) drawCryptPropPersp(g, map, x, y, T, persp, cam, { alpha, dim, time });
      if (whole) F.mirrorOn(x, y, i, dim);
      return;
    }
    g.save();
    if ((dk === DECO.BARS || dk === (wb ? DECO.BARREL : DECO.RAIL)) && alpha < 1) g.globalAlpha = alpha;   // 地下の本棚と仕切りは、描き手が alpha を受け取る
    if (dk === DECO.BARS) { if (wb) sunk(); drawBarsPersp(g, map, x, y, T, persp, cam, { dim, base: wb }); }
    else if (wb && dk === DECO.BARREL) { sunk(); drawCellarBarrels(g, this.sunkPersp(wb), px, py, T, dim, x * 31 + y * 17); }   // 地下の樽（2026-12-18 淫魔城の食料庫）
    else if (wb) { sunk(); drawWallPersp(g, map, x, y, T, this.sunkPersp(wb), cam, { time, dim, alpha, shelf, WH: Math.min(WH * shelfK, -wb) }); }   // 地下の本棚（書庫の地下。2026-12-18）も本棚の絵で
    else drawRailPersp(g, map, x, y, T, persp, cam, { dim, base: levelAt(map, x, y) > 0 ? F.RH : 0 });
    g.restore();
  },
  /** 壁の回りぶち・控え柱・帯・土台を、出っぱらせる（2026-12-27。ui/relief/wallTrim.js。GPU で描くときだけ。色は、そのマップのふち石に合わせる） */
  wallTrims(F, x, y, H, alpha) {
    const { map, T, camX, camYt } = F;
    const kind = F.brothel ? 'brothel' : 'dungeon';
    const sunk = (dx, dy) => sunkAt(map, x + dx, y + dy);
    const open = { n: !solidAt(map, x, y - 1) || sunk(0, -1), s: (map.openAt ? map.openAt(x, y + 1) : map.tileAt(x, y + 1) !== TILE.WALL) || sunk(0, 1) || overWater(map, x, y + 1), w: !solidAt(map, x - 1, y) || sunk(-1, 0), e: !solidAt(map, x + 1, y) || sunk(1, 0) };
    const i = y * map.w + x, trim = trimOfStyle(this.reliefAt(map, F.exp, x, y, kind, F.RH), WALL_TRIM[kind]);
    const lower = (dx, dy, o) => !o && F.topAt(x + dx, y + dy) < H - 1;
    const low = { n: lower(0, -1, open.n), s: lower(0, 1, open.s), w: lower(-1, 0, open.w), e: lower(1, 0, open.e) };
    if (trim && (low.s || low.w || low.e)) wallTrimGL(persp, x * T - camX, y * T - camYt, T, H, { roof: trim.roof }, low, { x, y }, { alpha, tint: map.visible[i] ? undefined : WALL_DIM });   // となりが低い壁の側：上のはしだけ
    wallTrimGL(persp, x * T - camX, y * T - camYt, T, H, trim, open, { x, y, fw: floorAlong(map, x - 1, y).map((v) => v * F.RH), fe: floorAlong(map, x + 1, y).map((v) => v * F.RH) }, { stories: F.brothel ? 1 : Math.max(1, Math.round(H / RISE)), alpha, tint: map.visible[i] ? undefined : WALL_DIM });
  },
  /** 淫魔城の、地上の壁・置き物 1 マス */
  castleStand(F, x, y, i, tallK) {
    const { g, map, T, PC, cam, camX, camYt, time, grand } = F;
    const dk = map.deco[i];
    const dim = !map.visible[i];
    if (this._castle && (castlePropAt(map, x, y) || dk === DECO.WATER)) {   // 置き物（2026-12-05。ui/castle3d.js）
      F.glFlush();
      if (drawCastlePropPersp(this, g, map, x, y, T, persp, cam, { time, alpha: F.propA(i), dim, WH: PC.brothelWallH ?? 184 })) return;
    }
    const wallH = (PC.brothelWallH ?? 120) * tallK;
    if (dk === DECO.HEDGE) { if (F.gl) F.AL.fxLow(y); else glFx(); drawIvyScreenPersp(g, map, x, y, T, persp, cam, { alpha: F.gl ? F.wallA(i) : F.propA(i), screenAlpha: F.solidA(i), dim, WH: wallH }); glFx(); return; }   // 城門前の生け垣のすき間（2026-12-06）：壁と同じ高さの蔦の格子。葉のすき間から奥が見える
    const mirror = dk === DECO.MIRROR;
    const style = castleWallStyle(this._castle, map, x, y);
    if (mirror) glFx(-1000, 0, F.farFog(y)); else F.fxWall(i, y);
    drawBrothelWallPersp(g, map, x, y, T, persp, cam, {
      time, alpha: mirror ? F.solidA(i) : F.wallA(i), dim, WH: wallH, topAt: F.topAt, grand: Boolean(grand && grand.x === x && grand.y === y), style, trim: SOFT_WALLS.has(style) ? null : () => this.wallTrims(F, x, y, wallH, mirror ? F.solidA(i) : F.wallA(i)),
      reflect: F.RL && !F.under && mirror ? (gg, q) => reflectMirrorUnits(gg, { P: persp, T, camX, camYt, units: F.realUnits }, x, y, q) : null   // 2026-12-18：魔鏡に、前のキャラが映る
    });
    glFx();
  }
};
