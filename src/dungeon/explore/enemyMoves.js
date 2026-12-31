// File: src/dungeon/explore/enemyMoves.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：敵の番と、敵の歩き方
import { DIRS8, canStep, chebyshev } from '../gridMath.js';
import { climbOk, reachOk } from '../levels.js';
import { styleCfg } from '../../battle/enemyStyle.js';
import { EnemyPhase } from '../../battle/enemyPhase.js';

/** 敵の番と、敵の歩き方 */
export const enemyMoveMethods = {
  /** その子が、踏み出してはいけないマスか：蜜室の持ち主は、自分からは外へ出ない（2026-12-30）・水の都の岸の子は、水を渡らない・子ごとの苦手（noStep。水鏡の吸血鬼は、橋） */
  leashBlocked(unit, x, y) {
    return unit?.kind === 'enemy' && (Boolean(this.map?.domains && this.combat?.domainLeash?.(unit, x, y)) || Boolean(unit.shore && this.combat?.shoreLeash?.(unit, x, y)) || Boolean(this.combat?.girlHook?.('noStep', unit, x, y)) || Boolean(this.combat?.duetKeep?.(x, y)) || Boolean(this.combat?.kitRooted?.(unit)));   // 水の都：duetKeep＝重ね看板の、よけるための 1 マス・kitRooted＝着がえているあいだは、歩かない
  },

  // 歩数地図を使って、主人公へ1歩近づく。動けたら true
  stepToward(unit) {
    const w = this.map.w;
    const walkable = (x, y) => {
      if (!this.walk(x, y) || this.leashBlocked(unit, x, y)) return false;
      const other = this.unitAt(x, y);
      return !other || other === unit || other === this.hero;
    };
    const dist = this.climbDistances(walkable, this.hero.tx, this.hero.ty);   // 2026-12-11：段差は、段・梯子から（壁のような段差をよじ登らない）
    const currentDist = dist[unit.ty * w + unit.tx];
    if (currentDist <= 0) return false;
    let best = null;
    let bestDist = currentDist;
    for (const d of DIRS8) {
      const nx = unit.tx + d.dx;
      const ny = unit.ty + d.dy;
      if (!this.map.inBounds(nx, ny) || (nx === this.hero.tx && ny === this.hero.ty)) continue;   // となりまで来たら、主人公のマスへは入らない（2026-12-24）
      const nd = dist[ny * w + nx];
      if (nd < 0 || nd >= bestDist) continue;
      if (!canStep(walkable, unit.tx, unit.ty, d.dx, d.dy) || !climbOk(this.map, unit.tx, unit.ty, nx, ny)) continue;
      best = { x: nx, y: ny };
      bestDist = nd;
    }
    if (!best) return false;
    unit.moveTo(best.x, best.y);
    this.emit('unitStep', unit);
    return true;
  },

  // (tx, ty) のマスへ 1 歩近づく（背後取りが回り込むとき）。動けたら true
  stepTowardTile(unit, tx, ty) {
    const w = this.map.w;
    const walkable = (x, y) => {
      if (!this.walk(x, y) || this.leashBlocked(unit, x, y)) return false;
      const other = this.unitAt(x, y);
      return !other || other === unit;
    };
    const dist = this.climbDistances(walkable, tx, ty);
    const cur = dist[unit.ty * w + unit.tx];
    if (cur <= 0) return false;
    let best = null;
    let bestDist = cur;
    for (const d of DIRS8) {
      const nx = unit.tx + d.dx;
      const ny = unit.ty + d.dy;
      if (!this.map.inBounds(nx, ny) || (nx === this.hero.tx && ny === this.hero.ty)) continue;
      const nd = dist[ny * w + nx];
      if (nd < 0 || nd >= bestDist) continue;
      if (!canStep(walkable, unit.tx, unit.ty, d.dx, d.dy) || !climbOk(this.map, unit.tx, unit.ty, nx, ny)) continue;
      best = { x: nx, y: ny };
      bestDist = nd;
    }
    if (!best) return false;
    unit.moveTo(best.x, best.y);
    this.emit('unitStep', unit);
    return true;
  },

  /**
   * 主人公へ近づく 1 手（戦い方ごとの歩き方。battle/enemyStyle.js）
   *   どっしり：ときどき休む／気まぐれ：ふらつく／群れたがり：仲間のそばへ／背後取り：背中側へ回り込む／せっかち：2 歩
   */
  styleMove(e) {
    if (this.combat.herdMove?.(e)) return true;   // 追い込み漁・階段の見張り（2026-11-30。combatSpite.js）
    const S = styleCfg(this.B, e);
    const id = S?.id;
    const hero = this.hero;
    if (id === 'tank') {
      e.styleSteps = (e.styleSteps ?? 0) + 1;
      if (e.styleSteps % S.restEvery === 0) return false;   // ひと休み
    }
    if (id === 'tease' && Math.random() < S.driftChance) {
      this.wanderStep(e);
      return true;
    }
    if (id === 'pack' && this.enemyDist(e) > 2 && Math.random() < S.gatherChance) {
      const others = this.units.filter((u) => u !== e && u.kind === 'enemy' && u.hp > 0);
      if (!others.some((u) => chebyshev(u.tx, u.ty, e.tx, e.ty) <= S.gatherRange)) {
        const ally = others.filter((u) => chebyshev(u.tx, u.ty, e.tx, e.ty) <= 10)
          .sort((a, b) => chebyshev(a.tx, a.ty, e.tx, e.ty) - chebyshev(b.tx, b.ty, e.tx, e.ty))[0];
        if (ally && this.stepTowardUnit(e, ally)) return true;
      }
    }
    if (id === 'stalker' && chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= S.backRange) {
      const bx = hero.tx - (hero.dir?.dx ?? 0);
      const by = hero.ty - (hero.dir?.dy ?? 1);
      if (!(e.tx === bx && e.ty === by) && this.walk(bx, by) && !this.unitAt(bx, by) && this.stepTowardTile(e, bx, by)) return true;
    }
    const moved = this.stepToward(e);
    if (moved && this.combat.talentStep?.(e)) this.stepToward(e);   // 素質「速く動く」（2026-12-31。battle/combatTalents.js）
    if (this.hunterExtraStep(e)) return true;
    if (id === 'rush' && moved && chebyshev(e.tx, e.ty, hero.tx, hero.ty) >= S.extraStepFrom) this.stepToward(e);
    return moved;
  },

  /** 待ち伏せの子が飛び出す（主人公が近くに来た・叩かれた） */
  springAmbush(e) {
    const S = styleCfg(this.B, e);
    if (S?.id !== 'ambush' || e.ambushSprung) return false;
    e.ambushSprung = true;
    e.ambushPounce = true;   // 最初の一手は、捕まえにくる
    e.intent = null;         // 「様子見」の予告は取り消して、その場で決め直す
    const c = this.combat;
    if (this.map.isVisible(e.tx, e.ty)) {
      const th = c.theme(e);
      c.fx({ type: 'callout', x: c.body(e).x, y: c.head(e).y - 30, text: '！♡', color: th.main, size: 30, life: 1.0, rise: 14 });
      c.emit('se', { id: 'warning', tx: e.tx, ty: e.ty });
      c.emit('log', 'ambushSprung', { name: e.name });
    }
    for (let i = 0; i < (S.pounceSteps ?? 0); i++) if (this.enemyDist(e) > 1) this.stepToward(e);
    return true;
  },

  // 拘束を仕掛けられる前後左右のマスへ、壁と他ユニットを避けて近づく。
  stepTowardBindPosition(unit) {
    const hero = this.hero;
    const w = this.map.w;
    const h = this.map.h;
    const occupied = (x, y) => {
      const other = this.unitAt(x, y);
      return other && other !== unit;
    };
    const walkable = (x, y) => this.walk(x, y) && !occupied(x, y) && !this.leashBlocked(unit, x, y);
    let best = null;

    for (const d of [{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }]) {
      const tx = hero.tx + d.dx;
      const ty = hero.ty + d.dy;
      if (!this.map.inBounds(tx, ty) || !this.walk(tx, ty) || occupied(tx, ty)) continue;
      if (!reachOk(this.map, tx, ty, hero.tx, hero.ty)) continue;   // 2026-12-11：高さの上で触れ合えないマス（高台の上と下）からは、拘束できない

      const dist = this.climbDistances(walkable, tx, ty);
      const currentDist = dist[unit.ty * w + unit.tx];
      if (currentDist <= 0) continue;
      if (!best || currentDist < best.distance) best = { dist, distance: currentDist };
    }
    if (!best) return false;

    for (const d of DIRS8) {
      const nx = unit.tx + d.dx;
      const ny = unit.ty + d.dy;
      if (!this.map.inBounds(nx, ny) || occupied(nx, ny)) continue;
      if (!canStep(walkable, unit.tx, unit.ty, d.dx, d.dy) || !climbOk(this.map, unit.tx, unit.ty, nx, ny)) continue;
      if (best.dist[ny * w + nx] !== best.distance - 1) continue;
      unit.moveTo(nx, ny);
      this.emit('unitStep', unit);
      return true;
    }
    return false;
  },

  // 拘束と近接攻撃は前後左右の隣接だけを届く距離とする。
  enemyDist(e) {
    const hero = this.hero;
    const dx = Math.abs(e.tx - hero.tx);
    const dy = Math.abs(e.ty - hero.ty);
    // 2026-12-11：となりでも、高さの上で触れ合えない（高台の上と下・回廊と下の床）なら、触れる技は届かない（離れて使う技は、届く）
    if (dx <= 1 && dy <= 1 && !reachOk(this.map, e.tx, e.ty, hero.tx, hero.ty)) return 2;
    if (dx === 1 && dy === 1) return 1;
    if (dx + dy === 1) return canStep(this.walk, e.tx, e.ty, hero.tx - e.tx, hero.ty - e.ty) ? 1 : 2;
    return Math.max(dx, dy);
  },

  enemiesAct(boundPhase = false, onDone = null) {
    // おめかしした子は、しばらく 2 回ずつ動く（2026-12-30。着せかえの令嬢。battle/girls/lagoon/shore.js）。捕まっているあいだは、数えない
    //   ひるんでいる子は、1 回だけ（2 回ぶん数えると、1 回めでひるみが解けて、その番のうちに動いていた。2026-12-31）。「つづけざま」は、次の番まで残る
    const list = this.units.filter((u) => u.kind === 'enemy').flatMap((u) => { if (boundPhase) return [u]; const down = u.stunTurns > 0, twice = !down && this.combat.talentTwice?.(u); if (!(u.dressed > 0)) return twice ? [u, u] : [u]; u.dressed -= 1; return down ? [u] : [u, u]; });   // 素質「つづけざま」も 2 回（2026-12-31）
    this.combat.phaseSerial = (this.combat.phaseSerial ?? 0) + 1;   // 敵の番の通し番号（連携攻撃で動いた相方は、この番ではもう動かない）
    const began = new Map();   // その番の始めに、構えていた技（おめかしの 2 回目のため）
    this.enemyPhase = new EnemyPhase({
      units: list,
      isPresent: (enemy) => this.units.includes(enemy),
      act: (enemy) => {
        if (!began.has(enemy)) began.set(enemy, enemy.pendingSkill);
        else if (enemy.charging || (enemy.pendingSkill && enemy.pendingSkill !== began.get(enemy))) return;   // 2 回目：1 回目に構えた技・溜めている大技は、進めない（よける番が無くなる）
        this.combat.actBegin(enemy);   // 動いてから攻めたら、体の動きが先（2026-12-29。battle/combatApproach.js）
        this.actEnemy(enemy, boundPhase);
        this.combat.actEnd(enemy);
        if (this.map.domains) this.combat.syncGirlDomains();   // 蜜室の持ち主が、外へ出た（2026-12-30）
        this.applyHiding();   // 動いたあとも、隠れんぼの子は見えないまま
      },
      shouldStop: () => Boolean(this.combat.defeated) || (!boundPhase && Boolean(this.combat.bound)),
      isBusy: () => this.combat.director.busy() || Boolean(this.combat.choice) || Boolean(this.combat.solo) || Boolean(this.combat.sandwich) || this.combat.stage.blocksPhase(),
      onDone: () => {
        this.enemyPhase = null;
        onDone?.();
      }
    });
    this.enemyPhase.pump();
  },

  phaseBusy() {
    return Boolean(this.enemyPhase) || Boolean(this.defeatSeq) || Boolean(this.clearSeq) || Boolean(this.combat.rangedPull) || Boolean(this.combat.solo) || Boolean(this.combat.sandwich);   // 挟まれているあいだは、動けない
  },

  updatePhase() {
    this.enemyPhase?.pump();
  },

  // そのマスが、見えているマスから r マス以内か
  nearSight(x, y, r) {
    if (this.map.isVisible(x, y)) return true;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= this.map.w || ny >= this.map.h) continue;
        if (this.map.isVisible(nx, ny)) return true;
      }
    }
    return false;
  },

  wanderStep(e) {
    const d = DIRS8[Math.floor(Math.random() * DIRS8.length)];
    const nx = e.tx + d.dx;
    const ny = e.ty + d.dy;
    if (canStep(this.walk, e.tx, e.ty, d.dx, d.dy) && !this.unitAt(nx, ny) && climbOk(this.map, e.tx, e.ty, nx, ny) && !this.leashBlocked(e, nx, ny)) {   // 2026-12-11：段差は、段・梯子から
      e.moveTo(nx, ny);
      this.emit('unitStep', e);
    }
  }
};
