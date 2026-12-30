// File: src/ui/view/frame.js
// DungeonView のメソッド：1 コマぶんの準備（drawPersp の、いちばん初め。2026-12-27 に drawPersp から分けた）
//   beginFrame が作る F（frame）を、あとの段（floorLayer.js・mapRows.js・finishLayers.js）へ渡す：
//     g 画面・exp・map・T マスの大きさ・PC 遠近の設定（balance.render.persp）・lw, lh 画面の大きさ・time 秒・p 1 歩の進み（0〜1）
//     camX, camY カメラ（キャラ・演出の座標）・camYt マスの絵のカメラ（半マス南）・cam { x: camX, y: camYt }
//     meadow・city（cityT 街区・outdoorCity 外）・mansion・brothel（garden 城門前・grand 大きな魔鏡）：どれも偽なら、ステージ 1 の石のダンジョン
//     isle 拠点の星空の浮島（2026-12-28。床・空・行は view/isleView.js）
//     A 天候・時刻・光（無ければ null）・openAir 外・skyOn 空が見える・RL マップの作りこみ（ui/dungeonRealism.js の realismOf）
//     hr 主人公のマス（なめらか）・cellarK 地下にいる度合い（0〜1）・RH 1 段の高さ・WH 壁の高さ・bd 床の絵の四角・xa…yb 描くマスのはんい
import { levelH, liftAt, stairAt, underAt } from '../../dungeon/levels.js';
import { tileFeet } from '../../dungeon/gridMath.js';
import { clamp01, smooth } from '../../core/util.js';
import { viewZoom } from '../viewZoom.js';
import { persp } from '../perspective.js';
import { glFx } from '../glScene.js';
import { districtIndoor } from '../districtView.js';
import { isAcademy } from '../academy3d.js';
import { isLagoon, lagoonWallH } from '../lagoon3d.js';
import { lagoonFrame } from '../lagoon/where.js';
import { atmosFrame, hazeRgb } from '../atmosphere.js';
import { setBreeze } from '../spriteLife.js';
import { realismOf } from '../dungeonRealism.js';
import { MELT_PROPS } from '../meltLayer.js';
import { THIN, meltAt, meltNear } from '../wallMelt.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { academyFrame } from '../academy/where.js';
import { setManorRooms } from '../voidStage4.js';
import { setCastleRooms } from '../voidStage5.js';
import { landOf } from '../landProfile.js';
import { cloudK } from '../life/where.js';

/** 1 コマぶんの準備 */
export const frameMethods = {
  /** このコマの値を、ひとまとめに作る（カメラ・マップの種類・天候・描くはんい） */
  beginFrame(g, exp, shake) {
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
    // 2026-12-10：マスの角 (X, Y) → 画面（床の高さ lift）。予告のマス（ui/intentBadges.js）を、実際のマップのマスに合わせて描く
    //   （前は、キャラの足もとから平らに T ずつずらしていて、遠近の奥・手前でマスとずれていた）
    this.tileCorner = (X, Y, lift = 0) => viewZoom.liftedAt(X * T - camX, Y * T - camY, lift);
    this.tileLift = (x, y) => (map.height ? liftAt(map, x, y, PC) : 0);
    const F = {
      g, exp, map, B, T, PC, lw, lh, camX, camY, camYt, cam: { x: camX, y: camYt },
      p: exp.progress(), time: performance.now() / 1000,
      WH: (map.stageId === 'dungeon' && !map.look ? PC.dungeonWallH : null) ?? PC.wallH ?? 110   // 2026-12-15：地下迷宮の壁は、人より高く（PC.dungeonWallH）
    };
    this.frameKind(F);
    this.frameSky(F);
    this.overlays = [];
    this.heroSpot = null;
    this.advOverlays = [];
    this.followHero(F);
    this.frameRange(F);
    return F;
  },

  /** どの描き方のマップか。その部屋・街区の作りこみも、ここで決める */
  frameKind(F) {
    const { exp, map } = F;
    const layout = map.dcfg?.layout;
    F.isle = map.look === 'isle';   // 拠点：星空の浮島（2026-12-28。ui/view/isleView.js）
    F.meadow = map.stageId === 'meadow';   // 草原（2026-12-02。ui/meadow3d.js）：木・生け垣・草むら・川
    F.city = layout === 'district';   // 繁華街（2026-12-02。ui/district3d.js）：建物・家具。東洋の町・サキュバス学園も
    F.cityT = F.city ? map.terrain : null;
    F.outdoorCity = F.city && !districtIndoor(F.cityT);
    F.mansion = layout === 'mansion' && Boolean(exp.mansion);   // 夢見の屋敷（2026-12-02。ui/mansion3d.js）
    F.brothel = layout === 'brothel';   // 淫魔城（2026-12-05。もとは大娼館。ui/brothel3d.js）：石の壁・魔鏡・寝室の扉
    F.grand = exp.brothel?.grandMirror ?? null;
    F.garden = F.brothel && exp.brothelVariant?.id === 'gate';   // 城門前（2026-12-06）：外。黒で埋めず、夜空と芝
    if (F.city && isAcademy(F.cityT)) academyFrame(map, map.district ?? null);   // サキュバス学園（2026-12-19。ui/academy3d.js）：となりのマス・部屋の種類を見て描く
    if (F.city && isLagoon(F.cityT)) lagoonFrame(map);   // 花ひらく水の都（2026-12-30。ui/lagoon3d.js）：となりのマスを見て描く
    this._cityMap = F.outdoorCity ? map : null;   // 屋上の手すり（ui/street3d.drawRoofTile）
    this._fountain = F.city ? exp.district?.info?.fountain ?? null : null;   // 広場の噴水（立体。ui/street3d.drawFountainPersp）
    this._crypt = !F.isle && !F.meadow && !F.city && !F.mansion && !F.brothel && map.stageId !== 'castle';   // ステージ 1 の地下迷宮の飾り（2026-12-08。ui/crypt3d.js）
    this._castle = F.brothel ? exp.brothel?.castle ?? null : null;   // 淫魔城の部屋（2026-12-05。ui/castleView.js）
    this._castleMap = map;
    this.castleLevelFrame(exp, map, F.brothel);   // 吹き抜け・落とし穴（2026-12-05）
    // マップの作りこみ（2026-12-17。ui/dungeonRealism.js）：段の面の石積み・水たまり・光の差しこみ・古い鏡。どのステージも、地形ごと（2026-12-18）
    this._real = F.RL = this._crypt || (F.meadow && map.stageId === 'meadow') || F.city || (F.mansion && map.mansionLook) || (F.brothel && map.castleLook) ? realismOf(map) : null;
  },

  /** 天候・時刻・光（2026-12-24。data/atmosphere.js・ui/atmosphere.js）：マップと階で決まる。表に無いマップは null（前の明かりのまま） */
  frameSky(F) {
    const A = this._atmos = F.A = atmosFrame(F.map, F.exp.save?.currentRun?.floor ?? 1);
    if (A) { A.cloudK = cloudK(F.map, F.time); if (F.map.light) F.map.light.k = A.cloudK; }   // 雲のかげり（2026-12-31。ui/life/life.js）：窓・天窓の光が、ゆっくり弱まって、もどる
    setBreeze((this.cellarK ?? 0) >= 0.5 ? 0.1 : A?.indoor ? 0.2 : A?.wind);   // 髪の揺れ（2026-12-25。ui/spriteLife.js）：風のある所ほど大きい。地下・屋内は少しだけ
    F.openAir = Boolean(A?.outdoor);
    F.roofSky = Boolean((F.mansion || (F.brothel && !F.garden)) && A);   // 屋敷と城の中：空は、屋根の上にだけ見える
    F.skyOn = (F.openAir && (F.isle || F.meadow || F.garden || F.outdoorCity)) || F.roofSky;   // 空の見えるマップ。屋敷と城は、屋根の上に（2026-12-31：前は、朝の部屋も夕焼けの部屋も、屋根の上が真っ黒だった）
    this._softDim = Boolean(A);   // 見えていない所の暗さは、あとでまとめて、なめらかに（drawFloorAtmos）
  },

  /**
   * カメラ：主人公の足もとを、いつも同じ近さ・同じ角度で見る。高い所・地下では、カメラごと上下する（2026-12-29 作り直し）
   *   前は、地下だけカメラを近く・低くしていて、下りるあいだに、主人公と物の大きさが 2 倍に変わっていた。台の上でも、1 段ぶんだけカメラが遅れていた。
   *   見た目の高さ（段の坂・梯子・落下の途中。unitLift）についていくので、マスの境目で跳ねない。追いつく速さは秒で決める（コマ数で変わらない）
   */
  followHero(F) {
    const { exp, map, T, PC, lw, lh, camX, camY, p } = F;
    const hero = exp.hero;
    const hr = F.hr = hero ? this.poseOf(hero, p, map) : { x: map.w / 2, y: map.h / 2 };
    const lift = this.heroLift = hero && map.height ? this.unitLift(map, { unit: hero, feet: tileFeet(hr.x, hr.y, T), ...(hr.lift != null ? { pose: hr } : {}) }) : 0;
    const cut = this.camLift == null || this.camLiftMap !== map;   // 階が変わった：すぐに、その高さへ
    const dt = cut ? 0 : Math.min(0.1, Math.max(0, F.time - (this.camLiftAt ?? F.time)));
    const near = (now, to, sec) => (cut ? to : now + (to - now) * (1 - Math.exp(-dt / sec)));
    this.camLift = near(this.camLift, lift, PC.liftFollowSec ?? 0.07);
    this.camLiftMap = map;
    this.camLiftAt = F.time;
    // 地下にいる度合い（0〜1）：上の階を、下りた深さのぶんだけ透かす。掘った地下（map.under）だけ。すり鉢・窪地は、まわりが見えたまま
    const [from, to] = PC.underFade ?? [0.4, 4];   // 何段下りたら、透けはじめる・すっかり地下になるか
    const deep = hero && underAt(map, Math.round(hr.x), Math.round(hr.y)) ? smooth(clamp01((-lift / levelH(map, PC) - from) / (to - from))) : 0;
    this.cellarK = F.cellarK = near(this.cellarK ?? 0, deep, deep > (this.cellarK ?? 0) ? PC.underInSec ?? 0.22 : PC.liftFollowSec ?? 0.07);   // 下りるときは、ゆっくり暗く（2026-12-31：前は 0.16 秒で、木と空がいっぺんに消えた）
    const lookX = hr.x * T + T / 2 - camX, lookY = hr.y * T + T * 0.6 - camY;
    const PCv = F.isle ? { ...PC, ahead: Math.max(PC.ahead ?? 12, map.h) } : PC;   // 浮島：島の端まで、いつも見渡せる
    viewZoom.base = Math.abs(this.camLift) > 0.01 ? this.camLift : 0;
    viewZoom.underK = this.cellarK;
    persp.land = landOf(map, T, PC.landRise ?? 30);   // 段々の地面（2026-12-30。水の都）：カメラも、主人公の足もとの坂といっしょに上がる
    persp.oy = F.camYt;
    persp.setup(PCv, lw, lh, lookX, lookY, T, viewZoom.base + persp.landAt(tileFeet(hr.x, hr.y, T).y - camY));
    this.heroPos = hr;   // 主人公のいる行・列（手前の木を透かす）
    this._heroBox = null;   // 主人公の姿の窓（主人公を描くときに決まる。heroWindowDraw）
    persp.on = true;
  },

  /** 描くはんい（bd：床の絵の四角・xa…yb：マス）と、壁の高さ */
  frameRange(F) {
    const { map, T, PC, camX, camYt } = F;
    const b = persp.bounds(T);
    const bd = F.bd = { x0: Math.floor(b.x0), y0: Math.floor(b.y0), x1: Math.ceil(b.x1), y1: Math.ceil(b.y1) };   // 整数に（マスの継ぎ目に、すき間が出ないように）
    const out = F.meadow || F.outdoorCity ? 3 : 0;   // 草原・外の街区は、マップの外にも森・建物を描く
    F.xa = Math.max(-out, Math.floor((bd.x0 + camX) / T));
    F.xb = Math.min(map.w - 1 + out, Math.floor((bd.x1 + camX) / T));
    F.ya = Math.max(-out, Math.floor((bd.y0 + camYt) / T));
    F.yb = Math.min(map.h - 1 + out, Math.floor((bd.y1 + camYt) / T));
    F.RH = levelH(map, PC);
    F.wallHs = F.mansion ? PC.mansionWallH ?? 184 : F.brothel ? PC.brothelWallH ?? 184 : F.city ? lagoonWallH(F.cityT, PC.cityWallH ?? 128) * (F.outdoorCity ? 1 : 0.85) : F.WH;
    setManorRooms(F.mansion ? F.exp.mansion : null);   // 部屋のあいだの屋根の種類（部屋ごと。ui/voidStage4.js・voidStage5.js）。床（deepCell）でも使うので、描く前に決める
    setCastleRooms(F.brothel ? F.exp.brothel?.castle : null);
    F.under = F.cellarK >= 0.5;   // 2026-12-18：主人公が地下にいる：地下の水・光だけ（地上の鏡・光の柱は見えない）
    this.farFades(F);
  },

  /**
   * 遠くの端（2026-12-06）：立つもの（壁・木・建物・キャラ・飾り）を、端の数行で薄く。描くはんいの端で、一気に現れないように（奥から霞の中に浮かぶ）
   *   見る先から奥へ何マスか（主人公の歩きに合わせて、なめらかに変わる）。端（far）で 0、端から farFade 行手前で 1
   *   2026-12-24：GPU で描く壁は、薄くせずに、もやの色へ溶かす（farFog。薄いと、向こうの空が透けて、床がそこで終わって見えた）。消えるのは、いちばん端の 1 行だけ（farCut）
   */
  farFades(F) {
    const { T, PC, camYt } = F;
    const FF = PC.farFade ?? 3;
    const endOf = (y) => persp.far + 0.5 - (persp.ty - (y * T + T / 2 - camYt)) / T;   // 描くはんいの端まで、何行か
    this._farFade = F.farFade = (y) => Math.max(0, Math.min(1, endOf(y) / FF));
    this._farCut = F.farCut = (y) => Math.max(0, Math.min(1, endOf(y)));
    this._farFog = F.farFog = (y) => 1 - Math.max(0, Math.min(1, (endOf(y) - 0.6) / (FF + 0.6)));
    // 床の終わりの色（2026-12-24）：外は、その時刻のもや。中は、奥の闇。奥の数行の壁・木・建物は、この色へ溶ける
    F.farRgb = F.skyOn ? hazeRgb(F.A) : F.meadow || F.garden ? [106, 60, 110] : F.city ? [6, 0, 14] : F.mansion || F.brothel ? [10, 2, 10] : [4, 1, 10];
    F.fogC = (c) => c.map((v, n) => (v + ([4, 0, 8][n] - v) * F.cellarK) / 255);   // 地下にいるときは、闇へ
  },

  /**
   * 手前の壁の濃さ（2026-12-24。ui/wallMelt.js）：壁・木・建物は不透明のまま描き、主人公・女の子の姿のまわりの楕円の中だけを、点ごとに溶かす。
   *   前は、壁のマスごとに薄くしていた（となりのマスとの境目が四角く切れ、画面の端まで続く手前の壁や木が、行ごと透けていた）。描き方ごとに 3 つ：
   *     solidA：2D で描く背の高い物（肖像画の壁・鏡・本棚・蔦の帳・フェンス）。穴の濃さを、その物のまん中で 1 回だけ見る
   *     propA：2D で描く置き物（椅子・燭台・像…）。主人公・女の子の体にかかるときだけ
   *     wallA：GPU で描く壁・木・建物・箱。穴は、シェーダーが点ごとに溶かす（fxWall・fxLow で、行と種類を先に決める）
   */
  wallAlphas(F) {
    const { map, T, camX, camYt, cellarK, farFade, farCut, farFog, meadow, wallHs } = F;
    /** 薄い壁か（すぐ裏の 1〜2 行に、もう見た床がある・本棚の列）：主人公のすぐ奥では、向こうの床が見えるように、半分溶ける（まだ見ていない裏は、黒い穴になるだけなので溶かさない。2026-12-31） */
    const floorAt = (i) => map.tiles[i] !== TILE.WALL && Boolean(map.explored[i]);
    const kindOf = (i) => {
      if (map.tiles[i] !== TILE.WALL) return 0;
      const y = Math.floor(i / map.w);
      return map.deco[i] === DECO.SHELF || (y > 0 && floorAt(i - map.w)) || (y > 1 && floorAt(i - map.w * 2)) ? THIN : 0;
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
    const at = (x, y, dy, h) => persp.ground((x + 0.5) * T - camX, (y + dy) * T - camYt, h);
    const solidA = (i, H = wallHs) => {
      const x = i % map.w, y = Math.floor(i / map.w);
      const q = at(x, y, 1, H * topK);
      return cellarA(i) * farFade(y) * (q.z > 1 ? meltAt(q.x, q.y, y, kindOf(i)) : 1);
    };
    const propA = (i) => {
      const x = i % map.w, y = Math.floor(i / map.w);
      const a = at(x, y, 0.7, 26);
      const b = at(x, y, 0.7, 62);
      const c = map.deco[i] === DECO.CANDELA ? at(x, y, 0.5, 112) : b;   // 大燭台：広い腕と炎は、上のほう（2026-12-31）
      return cellarA(i) * farFade(y) * (a.z > 1 && !MELT_PROPS.has(map.deco[i]) ? Math.min(meltAt(a.x, a.y, y, 1), meltAt(b.x, b.y, y, 1), c === b ? 1 : meltAt(c.x, c.y, y, 1)) : 1);
    };
    const flatA = (i) => {   // WebGL が無いとき：その壁・木が主人公にかかっていたら、丸ごと薄く（点ごとには溶かせない）
      const x = i % map.w, y = Math.floor(i / map.w);
      const q = at(x, y, 1, 0), top = at(x, y, 1, wallHs);
      const hw = T * (meadow ? 1.1 : 0.5) * q.s;
      return cellarA(i) * farFade(y) * (q.z > 1 ? meltNear([q.x - hw, top.y, q.x + hw, q.y], y, kindOf(i)) : 1);
    };
    const wallA = (i) => (F.gl ? cellarA(i) * farCut(Math.floor(i / map.w)) : flatA(i));
    const fxWall = (i, y) => glFx(y, kindOf(i), farFog(y));
    const fxLow = (y) => glFx(y, 1, farFog(y));
    const railA = (i) => cellarA(i) * farFade(Math.floor(i / map.w));   // 手すり：穴は、描く側が、点ごとにあける（meltLayer）
    Object.assign(F, { kindOf, cellarRim, cellarA, solidA, propA, railA, wallA, fxWall });
    F.AL = this._alphas = { wallA, solidA, propA, fxWall, fxLow, kindOf };   // 行ごとの描き方（meadowRowPersp・cityRowPersp）でも使う
  }
};
