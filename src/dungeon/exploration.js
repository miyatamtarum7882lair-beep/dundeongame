// File: src/dungeon/exploration.js
// 探索（TURN モード）の進行役。移動、ターン進行、戦闘への橋渡し、階の切り替えを受け持つ。画面には依存しない。
// 発行するイベント: floorStart / stairs / encounter / stunned / nothing / dungeonClear / turn / unitStep（足音）
//                   reinforce（敵が増えた） / lured（拘束の声を聞きつけて敵が来る）
//                   hallOmen（大広間の霧に気づいた） / ambush（大広間で待ち伏せされた）
import { Emitter, clamp } from '../core/util.js';
import { recordEncounter } from '../battle/learning.js';
import { Combat } from '../battle/combat.js';
import { reachOk, hasLevels } from './levels.js';
import { castleLevelMethods } from './castleLevels.js';
import { clickWalkMethods } from './clickWalk.js';
import { Camera } from './camera.js';
import { bfsDistances, chebyshev, tileFeet } from './gridMath.js';
import { stageDungeon } from '../data/stages.js';
import { eliteHas } from '../battle/combatElite.js';
import { floorStartMethods } from './explore/floorStart.js';
import { campMethods } from './explore/camp.js';
import { nextFloorMethods } from './explore/nextFloor.js';
import { spawnMethods } from './explore/spawns.js';
import { fixtureMethods } from './explore/fixtures.js';
import { spotMethods } from './explore/spots.js';
import { stageRuleMethods } from './explore/stageRules.js';
import { bossGateMethods } from './explore/bossGate.js';
import { havenMethods } from './explore/haven.js';
import { pressureMethods } from './explore/pressure.js';
import { heroInputMethods } from './explore/heroInput.js';
import { heroActionMethods } from './explore/heroActions.js';
import { enemyMoveMethods } from './explore/enemyMoves.js';
import { enemyTurnMethods } from './explore/enemyTurn.js';
import { allyMethods } from './explore/allies.js';
import { runEndMethods } from './explore/runEnd.js';
import { TILE } from './tiles.js';

export class Exploration extends Emitter {
  // いまのステージの地形・敵の設定（balance.dungeon に stages[id].dungeon を重ねたもの）
  get dcfg() {
    return this.map?.dcfg ?? stageDungeon(this.B, this.save.currentRun.stageId);
  }

  /** 回想の水晶・技の水盤から始めた部屋の名前（本物の冒険ではない。2026-12-31：「桃色の地下迷宮 1F」と出ていた） */
  get arenaName() { return !this.arena ? null : this.arena.fxLab ? '技の回想' : this.arena.replaySkill ? '回想' : '模擬戦'; }

  /** 階段に乗ったときの言葉。いつもの階段なら null（stairsVerb の「階段を降りる」など） */
  get exitWord() { return this.haven ? '門をくぐる' : this.arena ? `${this.arenaName}を終える` : null; }

  constructor(B, save) {
    super();
    this.B = B;
    this.save = save;
    this.camera = new Camera(B);
    this.combat = new Combat(B, save, this);
    this.map = null;
    this.units = [];
    this.hero = null;
    this.heroDist = null;
    this.walk = () => false;
    this.nextUnitId = 1;
    this.time = 0;
    this.busySec = 0;        // 見た目が終わるまでの残り時間
    this.busyTotal = B.explore.moveSec;
    this.turnCount = 0;
    this.buffer = null;      // 押されたキーの一時保存
    this.travel = null;      // マウスでクリックした目的地へ、1ターンずつ歩く { tx, ty, seen: Set }
    this.holdSec = 0;
    this.bannerSec = 0;
    this.onStairs = false;
    this.enemyPhase = null;
    this.reinforceTurns = 0;
    this.haven = null;       // ボス戦の前のセーフティルームにいる { next, bossId, boss, heard }（explore/haven.js）
    this.safeRoom = null;    // エロ味方がくつろぐ所 { x, y, w, h }（battle/combatSafeLounge.js）
    // 拘束されると、声を聞きつけた敵が来る
    this.combat.on('boundStart', () => this.callToBind());
  }

  // イベントの受け取り側をつないだあとに呼ぶ
  start() {
    this.startFloor(this.save.currentRun.floor || 1);
  }

  /** 階段を降りた：頭が少し冷えて、経験値の濃さが下がる */
  coolDensity() {
    const run = this.save.currentRun;
    const before = run.expDensity ?? 0;
    if (before <= 0) return;
    run.expDensity = Math.round(before * (this.B.expDensity.floorKeep ?? 1));
    this.combat.emit('expDensity', { gain: run.expDensity - before, total: run.expDensity, before, cooled: true });
  }

  removeUnit(unit) {
    this.units = this.units.filter((u) => u !== unit);
    if (unit.kind === 'enemy') this.combat.lagoonGone(unit);   // 水の都の子：床の光と、主人公に残した印を消す（2026-12-30）
    if (unit.keyHolder) this.revealDistrictExit(unit);   // 繁華街：鍵を持っていた子がいなくなった（倒れた・去った）
    if (unit.boss) this.openBossGate(unit);   // ボスを倒した：出口の階段が現れる（2026-12-28）
    // 模擬戦で敵を全員倒したら、回想を終える
    if (this.arena && !this.arena.fxLab && unit.kind === 'enemy' && this.enemyCount() === 0) this.emit('arenaExit', { reason: 'clear' });   // 技の回想は、倒しても終わらない（2026-12-18）
  }

  unitAt(x, y) {
    return this.units.find((u) => u.tx === x && u.ty === y) ?? null;
  }

  freeNear(x, y) {
    // 2026-12-12：高さのある階では、(x, y) と高さの上で触れ合えるマスを先に（高台の上と下に、すぐ隣のつもりで置かない）
    // 2026-12-31：主人公から歩いて行ける所を先に（呼ばれた相方や召喚の子が、閉じた牢の中に現れて、出られなくなっていた）
    const passes = [];
    for (const near of this.heroDist ? [true, false] : [false]) for (const same of hasLevels(this.map) ? [true, false] : [false]) passes.push({ near, same });
    for (const { near, same } of passes) {
      for (let r = 1; r <= 3; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (this.map.tileAt(nx, ny) === TILE.FLOOR && !this.unitAt(nx, ny) && (!near || this.walkableFromHero(nx, ny)) && (!same || reachOk(this.map, x, y, nx, ny))) return { x: nx, y: ny };
          }
        }
      }
    }
    return { x, y };
  }

  /** 主人公が、いまの場所から歩いて行けるマスか（女の子が立っていても、よい）。飛ばす先に使う：閉じた牢の中へ飛ばされて、出られなくなっていた（2026-12-28） */
  walkableFromHero(x, y) {
    return !this.heroDist || this.heroDist[y * this.map.w + x] >= 0;
  }

  // 主人公が動いたあとに呼ぶ。視界・歩数地図・階段の判定・図鑑への登録を更新する
  refresh() {
    const h = this.hero;
    const p = this.save.persistent;
    this.combat?.syncGirlDomains?.();   // 女の子の蜜室（2026-12-30）：持ち主が外へ出たら閉じる・主人公が中なら効く
    this.map.blindR = (this.blindLeft ?? 0) > 0 ? this.B.elite.traits.blindfold.radius : null;   // 目隠しの手
    this.map.updateVisibility(h.tx, h.ty, this.B);
    for (const s of this.castleLv?.halls ?? []) this.map.exploreWhole?.(s.x0 - 1, s.yTop, s.x1 + 1, s.yBot);   // 大階段：1 マスでも見えたら、全部（2026-12-31：上のほうだけ欠けて見えた）
    this.hiddenTiles = [];
    this.applyHiding();   // 隠れんぼ：離れている子は見えない
    this.heroDist = bfsDistances(this.map.w, this.map.h, this.walk, h.tx, h.ty);

    for (const u of this.units) {
      if (u.kind === 'enemy' && !u.encountered && this.map.isVisible(u.tx, u.ty)) {
        u.encountered = true;
        recordEncounter(p, u.speciesId, p.runCount);
        this.emit('encounter', u);
      }
    }

    this.checkHalls();

    const on = this.map.tileAt(h.tx, h.ty) === TILE.STAIRS;
    if (on && !this.onStairs) {
      this.emit('stairs', { isExit: this.save.currentRun.floor >= this.dcfg.floorsPerDungeon, grand: false, haven: this.haven?.boss ?? null });
    }
    this.onStairs = on;
  }

  /**
   * ターンの外で、見た目の進み具合を巻き戻す（運ばれる・大釜・泉など。busySec を張り直す）前に：みんなをいまのマスに留める（2026-12-01）
   *   留めないと、そのターンに歩いた子が「前のマス」へ戻って、場面のあいだ、ゆっくり滑り直して見えた
   */
  holdBusy(sec) {
    for (const u of [this.hero, ...this.units]) { if (u && !u.glide) { u.fromX = u.tx; u.fromY = u.ty; } }
    this.busyTotal = sec;
    this.busySec = sec;
  }

  // 見た目の進み具合（0〜1）
  progress() {
    const t = this.busyTotal;
    return t > 0 ? clamp(1 - this.busySec / t, 0, 1) : 1;
  }

  heroFeet() {
    const r = this.hero.renderTile(this.progress());
    return tileFeet(r.x, r.y, this.B.tile.size);
  }

  // dtSec は共通タイマーの値（ポーズ中は 0）。enabled: TURN モードで、大イベント中でないとき
  update(dtSec, input, enabled) {
    const E = this.B.explore;
    this.time += dtSec;
    this.turnBannerSec = Math.max(0, (this.turnBannerSec ?? 0) - dtSec);
    if (this.turnLockSec > 0) {
      // 自分のターンになった直後：連打の残りを捨てる
      this.turnLockSec = Math.max(0, this.turnLockSec - dtSec);
      // 2026-12-21：連打を捨てているあいだも、動きの残り時間は減らす。前は止まっていたので、相手が動かないとき、捨てる時間（0.4 秒）と動きの残り（0.22 秒）が足し算になり、
      //   取っておいたクリック・フリック（heldPointer）も、明けたあとの 0.2 秒の期限に、0.02 秒とどかずに捨てられていた
      this.busySec = Math.max(0, this.busySec - dtSec);
      this.buffer = null;
      this.holdSec = 0;
      this.camera.update(dtSec, this.heroFeet(), this.map);
      return;
    }
    const wasBusy = this.busySec > 0 || this.climbHold > 0;
    this.busySec = Math.max(0, this.busySec - dtSec);
    this.climbHold = Math.max(0, (this.climbHold ?? 0) - dtSec);   // 梯子の上り下り・落ちているあいだは、次の行動を待つ（2026-12-28）
    this.bannerSec = Math.max(0, this.bannerSec - dtSec);
    if (this.castlePending) this.castleTick();   // 淫魔城：落とし穴・吹き抜けの縁から、下の階へ（2026-12-05）

    if (this.buffer) {
      this.buffer.age += Math.min(dtSec, E.tapWindowSec / 2);   // 2026-12-31：1 コマが長いとき（早送り・重い PC）に、押した 1 回が、見られる前に消えないように
      // 2026-12-25：クリックの 1 歩は、動きの残り（0.22 秒）のあいだ、待つ。前は 0.2 秒で消えて、押したのに動かないことがあった
      if (this.buffer.age > E.tapWindowSec && !(this.buffer.pointer && wasBusy && this.buffer.age < (E.pointerHoldSec ?? 1.2))) this.buffer = null;
    }

    const held = this.heldVector(input);
    this.holdSec = enabled && (held.dx || held.dy) ? this.holdSec + dtSec : 0;
    // 身を委ねる迷いの最中（2026-12-08。combatYield.js）：動く・攻撃・待つ などを押したら、引き返す。押さなければ、そのまま委ねる
    if (this.combat.yielding) {
      const moved = enabled && Boolean(held.dx || held.dy || (this.buffer && this.buffer.kind !== 'interact') || this.travel);
      this.buffer = null;
      this.travel = null;
      if (this.combat.yieldTick(dtSec, moved)) {
        this.holdSec = 0;
        this.camera.update(dtSec, this.heroFeet(), this.map);
        return;
      }
    }

    if (enabled && this.busySec <= 0 && this.climbHold <= 0) this.tryAct(held);
    this.camera.update(dtSec, this.heroFeet(), this.map);
  }

  /** 隠れんぼ（エリート）：離れている子のいるマスは見えない（minimap にも映らない：u.hiding） */
  applyHiding() {
    const m = this.map;
    if (!m?.visible) return;
    for (const i of this.hiddenTiles ?? []) m.visible[i] = 1;
    this.hiddenTiles = [];
    const R = this.B.elite.traits.hide.range;
    const h = this.hero;
    for (const u of this.units) {
      if (u.kind !== 'enemy') continue;
      u.hiding = u.hp > 0 && ((u.sosHide && this.fakeSos) || (u.baitHide && this.baitPlan) || (eliteHas(u, 'hide') && chebyshev(u.tx, u.ty, h.tx, h.ty) > R));   // sosHide：偽の SOS の罠に隠れている（2026-12-03）
      if (!u.hiding) continue;
      for (const [x, y] of [[u.tx, u.ty], [u.fromX ?? u.tx, u.fromY ?? u.ty]]) {
        const i = y * m.w + x;
        const other = this.units.some((o) => o !== u && o.tx === x && o.ty === y);   // ほかの子・主人公のいるマスまで隠さない
        if (m.visible[i] && !other) {
          m.visible[i] = 0;
          this.hiddenTiles.push(i);
        }
      }
    }
  }
}

Object.assign(Exploration.prototype, clickWalkMethods);   // クリックで歩く（2026-12-25。dungeon/clickWalk.js）
Object.assign(Exploration.prototype, castleLevelMethods);   // 淫魔城の 2 枚の地図（2026-12-05）
Object.assign(Exploration.prototype, floorStartMethods);   // 階を始める
Object.assign(Exploration.prototype, campMethods);   // 拠点（浮島・面影の間）を作る・歩く
Object.assign(Exploration.prototype, nextFloorMethods);   // 次の階のマップえらび
Object.assign(Exploration.prototype, spawnMethods);   // 敵を置く・足す（階の始めの顔ぶれ・待ち伏せ・援軍・強敵の上限）
Object.assign(Exploration.prototype, spotMethods);   // 物を置いてよいマスか（2026-12-31）
Object.assign(Exploration.prototype, fixtureMethods);   // 階の仕掛けを置く（高低差・吹き抜け・泉・祭壇・像・カジノ・牢）
Object.assign(Exploration.prototype, stageRuleMethods);   // ステージごとの決まり（娼館の部屋と鏡・歓楽街の夜と隠れ家・瓦礫）
Object.assign(Exploration.prototype, bossGateMethods);   // ボスが出口を守る（2026-12-28）
Object.assign(Exploration.prototype, havenMethods);   // ボス戦の前のセーフティルーム（2026-12-30）
Object.assign(Exploration.prototype, pressureMethods);   // 長居への圧（大広間の霧・草むら・階段の気配・大物・追っ手）
Object.assign(Exploration.prototype, heroInputMethods);   // 入力を、主人公の行動へ（押しっぱなし・取り置き）
Object.assign(Exploration.prototype, heroActionMethods);   // 主人公の行動とターン（移動・攻撃・スキル・待つ・調べる・番の始めと終わり）
Object.assign(Exploration.prototype, enemyMoveMethods);   // 敵の番の進め方と、歩き方
Object.assign(Exploration.prototype, enemyTurnMethods);   // 敵 1 人の番（何をするかを決める）
Object.assign(Exploration.prototype, allyMethods);   // 味方と、冒険者の番
Object.assign(Exploration.prototype, runEndMethods);   // 拾いもの・換金と、冒険の終わり（降りる・撤退・敗北・クリア）
