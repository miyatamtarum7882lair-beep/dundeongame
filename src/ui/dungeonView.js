// File: src/ui/dungeonView.js
// ダンジョンの描画（ドット層）。このファイルは、キャラの姿（SpriteActor）の出し入れと、1 コマの段の順（draw）だけ。
//   それぞれの段は、ui/view/*.js に分けてある（2026-12-27。前は、この 1 ファイルで 5,600 行だった）。末尾で DungeonView.prototype へ取り込む
import { SpriteActor } from './spriteActor.js';
import { lampBloom } from './lens.js';   // 遠くのピントぼけ・灯りのにじみ（2026-12-24）
import { loadSpriteSheet } from './spriteSheet.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { heightK } from '../data/spriteBody.js';
import { underMask } from '../dungeon/levels.js';
import { viewZoom } from './viewZoom.js';
import { onGpuReset } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { gardenFogCache } from './view/castleAir.js';
import { floorTileMethods } from './view/floorTiles.js';
import { castleVoidMethods } from './view/castleVoid.js';
import { tilePickMethods } from './view/tilePicking.js';
import { levelRowMethods } from './view/levelRows.js';
import { reliefCellMethods } from './view/reliefCells.js';
import { lightMethods } from './view/lights.js';
import { unitRowMethods } from './view/unitRows.js';
import { stageRowMethods } from './view/stageRows.js';
import { frameMethods } from './view/frame.js';
import { floorLayerMethods } from './view/floorLayer.js';
import { isleViewMethods } from './view/isleView.js';
import { mapRowMethods } from './view/mapRows.js';
import { finishLayerMethods } from './view/finishLayers.js';
import { vertMotionMethods } from './view/vertMotion.js';
import { enterMotionMethods } from './view/enterMotion.js';
import { rushMotionMethods } from './view/rushMotion.js';
import { aimEyes } from './view/lookAt.js';
import { domainLayerMethods } from './domain/layer.js';
import { paintLagoonMarks } from './lagoon/marks.js';

/** 自分の足で歩いていない動き（足を出さない）：ワープ・踏みこみ・床を滑る・主人公が、運ばれる・引き寄せられる・押しやられる（道すじに沿って歩くときは、足を出す） */
const carried = (u) => Boolean(u.warpFx || (u.lunge && !u.glide) || u.glide?.ease === 'out' || (u.kind === 'hero' && u.glide && !u.glide.path));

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
      // 先読みしていないキャラでも、初めて描くときに読み込む（ui/spriteSheet.js の getSpriteSheet）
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
      this.vertTick(u, v, exp.map, dtSec, p);   // 梯子・高い所から落ちる（2026-12-28。view/vertMotion.js）
      const at = this.poseOf(u, p, exp.map);
      this.trailTick(u, v, at);   // 走る・突進の残像（2026-12-29。view/rushMotion.js）
      v.climb = at.grip || at.air ? { rung: at.rung, air: Boolean(at.air) } : null;
      v.gaitStep(at.x, at.y, dtSec, own && !v.climb, Boolean(u.glide?.rush));
      v.face(at.face?.dx ?? u.dir.dx, at.face?.dy ?? u.dir.dy);
      const cid = u.adv?.companion ?? (u.kind === 'buddy' ? u.speciesId : null);   // 仲間の穢れ（2026-12-04）：濃いほど、待機の絵が乱れる
      if (cid) { const k = this.kegareOf?.(cid) ?? 0; v.idleTag = k >= 80 ? 'idle_k4' : k >= 40 ? 'idle_k2' : 'idle'; }
      // 拘束の姿のまま残らないように（2026-12-12）：もう拘束していない子は、拘束の姿をやめる（構えから技に入るまでの間は待つ）
      const a = v.action;
      if (a?.loop && u.kind === 'enemy' && /^bind_/.test(a.tag) && a.elapsed > 1.2 && this.bindPoseOk && !this.bindPoseOk(u)) v.action = null;
      v.update(dtSec);
      v.spot = at;
      this.holdPose?.(u, v);   // 被弾などが終わったら、続けているはずの姿（拘束・倒れ）へ戻す。もう続けないなら、やめる（src/app。2026-12-26）
    }
    aimEyes(this, exp);   // だれを見るか（2026-12-31。view/lookAt.js）
  }

  /**
   * 1 コマを描く（ドット層 gPixel に。shake は BattleFx の画面の揺れ）。遠近の見下ろし（2026-12-02。ui/perspective.js・balance.render.persp）：
   *   床は、真上から裏の絵に描いてから、遠近で 1 行ずつ貼る。壁は高さのある箱、キャラは立てた絵（奥ほど小さい）
   *   段の順：準備（view/frame.js）→ 床・空（view/floorLayer.js）→ 奥の行から手前へ、壁とキャラ（view/mapRows.js）→ 宙・明かり・印（view/finishLayers.js）
   */
  draw(g, exp, shake = { x: 0, y: 0 }) {
    const back = this.domainFrame(exp.map);   // 女の子の蜜室（2026-12-30。ui/domain/layer.js）：広がっている途中のマスは、描くあいだだけ、もとの地図に見せる
    try { this.drawFrame(g, exp, shake); } finally { back?.(); }
  }

  /**
   * 地上にいるあいだは、掘った地下（入口の段のほか）を、まだ見ていない所として描く（2026-12-31）。返り値：もとに戻す関数（地下が無い・地下にいるときは null）
   *   前は、いちど下りたことのある地下の床・壁が、地上の床の上に切れはしのまま出ていた。まだ見ていない地下は、真っ黒な穴に見えた
   */
  hideUnder(map) {
    const U = (this.cellarK ?? 0) < 0.02 ? underMask(map) : null;
    if (!U) return null;
    const keep = [];
    for (const i of U.cells) if (map.explored[i] || map.visible[i]) { keep.push(i, map.explored[i], map.visible[i]); map.explored[i] = 0; map.visible[i] = 0; }
    map.roofed = U.mask;   // 景色（ui/voidScenery.js）：岩としてふさぐ
    return () => { map.roofed = null; for (let k = 0; k < keep.length; k += 3) { map.explored[keep[k]] = keep[k + 1]; map.visible[keep[k]] = keep[k + 2]; } };
  }

  drawFrame(g, exp, shake) {
    const F = this.beginFrame(g, exp, shake);
    const back = this.hideUnder(exp.map);
    try { this.paintFrame(F, g, exp); } finally { back?.(); }
  }

  paintFrame(F, g, exp) {
    this.drawFloorLayer(F);
    g.save();
    if (viewZoom.k !== 1) { g.translate(viewZoom.cx, viewZoom.cy); g.scale(viewZoom.k, viewZoom.k); g.translate(-viewZoom.cx, -viewZoom.cy); }
    this.drawGround(F);
    if (!F.isle) paintLagoonMarks(F);   // 床に残ったリボン・粉（水の都。2026-12-30）：影・柱・欄干・キャラの下
    this.groupUnits(F);
    this.wallAlphas(F);
    this.drawReflections(F);
    this.drawRows(F);
    this.drawAirLayer(F);
    this.bindPicking(F);
    const unitM = g.getTransform?.();   // キャラを描いたときの変換
    g.restore();
    this.drawLightLayer(F);
    this.domainAir(F);
    if (F.lensK > 0.01) lampBloom(g, F.lens, this._drawn, unitM, this.B.tile, F.lensK, F.A?.amb, F.lensCam);   // 灯りのにじみ（2026-12-24）
    this.heroOutlinePass(g, exp, unitM);
    this.drawScreenMarks(F);
  }
}

Object.assign(DungeonView.prototype, frameMethods);   // 1 コマぶんの準備
Object.assign(DungeonView.prototype, floorLayerMethods);   // 床の段
Object.assign(DungeonView.prototype, isleViewMethods);   // 拠点の星空の浮島（床・空・行）
Object.assign(DungeonView.prototype, mapRowMethods);   // 立つものの段（行ごと）
Object.assign(DungeonView.prototype, domainLayerMethods);   // 女の子の蜜室（床・壁・置き物・光）
Object.assign(DungeonView.prototype, finishLayerMethods);   // 行を描き終わったあとの段
Object.assign(DungeonView.prototype, floorTileMethods);   // 床 1 マスずつの絵と、覚えておくしくみ
Object.assign(DungeonView.prototype, castleVoidMethods);   // 城の吹き抜けと、天窓
Object.assign(DungeonView.prototype, tilePickMethods);   // カーソルの下のマスを探す
Object.assign(DungeonView.prototype, reliefCellMethods);   // 高い床・階段・梯子の 1 マス
Object.assign(DungeonView.prototype, levelRowMethods);   // 高い床・段・地下の、面と天板
Object.assign(DungeonView.prototype, lightMethods);   // 明かり・シャンデリア・階段の光
Object.assign(DungeonView.prototype, unitRowMethods);   // キャラと、体のまわりの物
Object.assign(DungeonView.prototype, enterMotionMethods);   // 女の子が、途中から出てくる
Object.assign(DungeonView.prototype, rushMotionMethods);   // 走る・突進の、前のめりと残像
Object.assign(DungeonView.prototype, vertMotionMethods);   // 梯子の上り下り・高い所から落ちる動き
Object.assign(DungeonView.prototype, stageRowMethods);   // 草原と町の、壁と置き物の行

