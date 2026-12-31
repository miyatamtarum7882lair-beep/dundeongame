// File: src/dungeon/explore/heroActions.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：主人公の行動とターン（移動・攻撃・スキル・待つ・調べる・番の始めと終わり）
import { climbOk, ladderAt, reachOk } from '../levels.js';
import { bfsDistances, DIRS8, canStep, chebyshev } from '../gridMath.js';
import { tickFloorWaves } from '../floorWaves.js';
import { verticalMove, verticalSec } from '../climbTime.js';
import { DECO } from '../tiles.js';

/** 主人公の行動とターン（移動・攻撃・スキル・待つ・調べる・番の始めと終わり） */
export const heroActionMethods = {
  /**
   * 段差（2026-12-01。屋敷の高台・湯船）：高いほうへは、段（DECO.STEPS）からしか上れない。上れなければ true（知らせる）。
   *   低いほうへは、どこからでも飛び降りられる（飛び降りた、と知らせる）
   */
  heightBlock(x0, y0, x1, y1) {
    const m = this.map;
    if (!m.height) return false;
    const h0 = m.heightAt(x0, y0);
    const h1 = m.heightAt(x1, y1);
    // 2026-12-03：上れるかは dungeon/levels.js の climbOk（段は、その上の高さまで・梯子は、立てかけた台へ）
    if (!climbOk(m, x0, y0, x1, y1)) {
      const hb = this.combat.body(this.hero);
      this.combat.fx({ type: 'callout', x: hb.x, y: this.combat.head(this.hero).y - 60, text: '段差が高くて、上れない……（段・梯子から）', color: '#e8d8ff', size: 15, life: 1.0, rise: 6 });
      return true;
    }
    if (ladderAt(m, x0, y0) && h1 > h0) {   // 梯子を上りきった（2026-12-03）
      this.combat.emit('se', { id: 'heelStep', gain: 0.6 });
    }
    const steps = (x, y) => m.decoAt(x, y) === DECO.STEPS || m.decoAt(x, y) === DECO.LADDER;
    if (h1 < h0 && !steps(x1, y1) && !steps(x0, y0)) {
      const hb = this.combat.body(this.hero);
      this.combat.fx({ type: 'callout', x: hb.x, y: this.combat.head(this.hero).y - 60, text: '飛び降りた', color: '#e8d8ff', size: 14, life: 0.8, rise: 6 });
      if (!verticalMove(m, x0, y0, x1, y1)) this.combat.emit('se', { id: 'landLight', gain: 0.8, params: { k: 0.1 } });   // 2 段より高い所からは、落ちる動きが音を出す（app/wire/explore.js の onVert。2026-12-28）
    }
    return false;
  },

  /**
   * 目的地 (tx, ty) までの歩数（2026-12-03）：段差の決まり（climbOk）を守る。逆向きにたどる（a → b に進めるなら、b から a へ広げる）
   *   pass：通ってよいマス。行けないマスは -1
   */
  climbDistances(pass, tx, ty) {
    const m = this.map;
    const w = m.w;
    const h = m.h;
    if (!m.height) return bfsDistances(w, h, pass, tx, ty);
    // 同じマスを何度も聞くので、答えを覚えておく（2026-12-31。段のある階では、敵の数だけ流すので、いちばん重かった）
    const memo = new Int8Array(w * h), ask = pass;
    pass = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? ask(x, y) : (memo[y * w + x] ||= ask(x, y) ? 1 : -1) > 0);
    const dist = new Int16Array(w * h).fill(-1);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;
    dist[ty * w + tx] = 0;
    queue[tail++] = ty * w + tx;
    while (head < tail) {
      const idx = queue[head++];
      const bx = idx % w;
      const by = (idx - bx) / w;
      for (const d of DIRS8) {
        const ax = bx - d.dx;
        const ay = by - d.dy;
        if (ax < 0 || ay < 0 || ax >= w || ay >= h || dist[ay * w + ax] !== -1) continue;
        if (!pass(ax, ay) || !canStep(pass, ax, ay, d.dx, d.dy) || !climbOk(m, ax, ay, bx, by)) continue;
        dist[ay * w + ax] = dist[idx] + 1;
        queue[tail++] = ay * w + ax;
      }
    }
    return dist;
  },

  // ---- 主人公の行動 ----
  // noAttack：マウス（クリック・自動の歩き）の 1 歩。行き先に敵がいても、攻撃しない（向くだけ。2026-12-08：攻撃はフリック・攻撃準備だけ）
  //   流れ：進めるか（壁・段差・鏡・がれき）→ 体が言うことをきくか（転ぶ・リード・女の子に止められる）→ ぶつかった相手 → 1 マス進む
  doMove(dx, dy, shift, { noAttack = false } = {}) {
    if (!dx && !dy) return false;
    if (this.base) return this.baseStep(dx, dy, shift);
    const hero = this.hero;
    hero.setDir(dx, dy);
    this.combat.heroFaced?.();   // 背中を向けた（後ろを向いて♡）
    if (shift) return false;   // 向きだけ変える。ターンは進まない

    const wall = this.moveWalled(dx, dy);
    if (wall !== undefined) return wall;
    if (!this.unitAt(hero.tx + dx, hero.ty + dy)) {
      const held = this.moveHindered(dx, dy);
      if (typeof held === 'boolean') return held;
      if (held) { dx = held.dx; dy = held.dy; }   // 女の子に、行き先を変えられた
    }
    const nx = hero.tx + dx;
    const ny = hero.ty + dy;
    const other = this.unitAt(nx, ny);
    const bump = this.moveBump(other, nx, ny, dx, dy, noAttack);
    if (bump !== undefined) return bump;

    this.beginTurn();
    if (this.unitAt(nx, ny) !== other) { this.endHeroAction(null); return true; }   // 淫魔城：ふみ出す瞬間に、大階段・吹き抜けから来た子が、そのマスに着いた（2026-12-31。重ならないよう、その場で止まる）
    let swapped = null;
    if (other && (other.kind === 'ally' || other.kind === 'adventurer')) {
      swapped = other;
      other.moveTo(hero.tx, hero.ty);   // 位置を入れ替える
    }
    this.holdClimb(hero.tx, hero.ty, nx, ny, 1.05);
    hero.moveTo(nx, ny);
    this.emit('unitStep', hero);
    this.steppedOn(nx, ny, dx, dy);
    this.endHeroAction(swapped);
    return true;
  },

  /** 梯子・高い所から落ちる動きが終わるまで、次の行動を待つ（2026-12-28。長くても most 秒） */
  holdClimb(x0, y0, x1, y1, most) {
    const m = verticalMove(this.map, x0, y0, x1, y1);
    if (m) this.climbHold = Math.max(this.climbHold ?? 0, Math.min(most, verticalSec(m, this.B.render.persp.stepH ?? 30)));
  },

  /** 1 ターン使って、何かをする（まかせ歩きは止める） */
  spendTurn(why, act = null) {
    if (this.travel) this.stopTravel(why);
    this.beginTurn();
    act?.();
    this.endHeroAction(null);
    return true;
  },

  /** 進めないマス。戻り値：undefined＝進める・false＝ターンは進まない・true＝ターンを使った */
  moveWalled(dx, dy) {
    const hero = this.hero;
    const nx = hero.tx + dx, ny = hero.ty + dy;
    if (this.isMirrorPane(nx, ny)) return this.smashMirror(nx, ny);   // 鏡の迷宮：鏡の衝立に体当たりすると、割れて通れるようになる（音で、まわりの子が気づく）
    if ((!dx || !dy) && this.isRubble(nx, ny)) return this.smashRubble(nx, ny);   // スラム街：がれきの壁を叩く（2 回で崩れる。縦・横だけ）
    if (this.combat.cellLockBump?.(nx, ny)) return this.spendTurn('牢');   // 地下室の牢の中から、格子に体当たり（2026-12-02。combatCellar.js）
    if (!canStep(this.walk, hero.tx, hero.ty, dx, dy)) return false;   // 壁
    if (this.castleStairGuard?.(hero.tx, hero.ty, nx, ny)) {   // 淫魔城の大階段の見張り（2026-12-05）：引き止められて、ターンが過ぎる
      this.beginTurn();
      this.endHeroAction(null);
      return true;
    }
    if (this.heightBlock(hero.tx, hero.ty, nx, ny)) return false;   // 段差（2026-12-01）：上るのは段からだけ
    // 飢えた祭壇（2026-12-04。combatNpcRite.js）：踏みこむ前に、いちど止めて知らせる（もう一度で進む）
    if (!this.unitAt(nx, ny) && this.combat.riteStepGuard?.(nx, ny)) {
      if (this.travel) this.stopTravel('捧げの場');
      return false;
    }
    return undefined;
  },

  /** 体が言うことをきかない・止められる。戻り値：null＝進める・真偽＝ここで終わり・{ dx, dy }＝行き先が変わる */
  moveHindered(dx, dy) {
    if (this.combat.stumbleCheck()) return this.doWait();   // 踏みしだきの躾け：足がもつれて転ぶ（ターンを使う）
    // 介抱の罠・ハートの檻・下敷き・付けられ物（2026-12-01。combatGear.js：首輪とリード・太もものガーター）
    const gear = this.combat.nurseMoveCheck?.() ?? this.combat.schemeMoveCheck?.() ?? this.combat.trapMoveCheck?.() ?? this.combat.bodyMoveCheck?.() ?? this.combat.gearMoveCheck?.(dx, dy) ?? null;
    if (gear === 'wait') return this.doWait();
    if (gear === 'block') return false;
    // 女の子のしくみ（むちももバニー：離れようとすると、太ももでつかまえる）
    const gm = this.combat.girlMoveCheck?.(dx, dy) ?? null;
    if (gm === 'wait') return this.doWait();
    if (gm === 'block') return false;
    return gm?.dx != null ? { dx: gm.dx, dy: gm.dy } : null;
  },

  /** 進んだ先に、だれか・何かがいる。戻り値は moveWalled と同じ */
  moveBump(other, nx, ny, dx, dy, noAttack) {
    const hero = this.hero;
    const kind = other?.kind, prop = kind === 'prop' ? other.prop : null;
    // 2026-12-11：高さの上で触れ合えない子（高台の下・上）は、殴れない（ターンは進まない）
    if (kind === 'enemy' && !noAttack && !reachOk(this.map, hero.tx, hero.ty, nx, ny)) {
      this.combat.fx({ type: 'callout', x: this.combat.body(hero).x, y: this.combat.head(hero).y - 60, text: '高さが違って、手が届かない', color: '#bdeeff', size: 15, life: 1.0, rise: 6 });
      this.combat.emit('se', { id: 'missWhoosh', gain: 0.5 });
      if (this.travel) this.stopTravel('段差');
      return false;
    }
    if (prop?.casino) { this.emit('casinoTable', other); return false; }   // カジノの台（ターンは進まない）
    if (prop?.haven) return this.havenUse(other);   // セーフティルームの置き物（2026-12-30。haven.js。ターンは進まない）
    // 捧げの泉（2026-12-20：壊せない。歩いて入れる ＝ 泉の中で、搾られる。combatFountain.fountainTurn）。まかせ歩きは、泉の手前で止まる（知らずに入らない）
    const fo = this.fountain;
    if (fo && fo.x === nx && fo.y === ny && this.travel && !this.travel.ok?.has('捧げの泉')) { this.stopTravel('泉'); return false; }
    if (prop?.doll) return this.spendTurn('人形', () => { hero.setDir(dx, dy); this.combat.hitDoll(other); });   // 身代わり人形に体当たり（2026-12-02。combatMagic.js）
    if (prop?.camp) {   // 野営の焚き火で休む（2026-12-05。combatCompanionEvents.js）：女の子の気配がなければ
      if (this.travel) this.stopTravel('焚き火');
      return this.combat.campCanRest?.() ? this.spendTurn('焚き火', () => { hero.setDir(dx, dy); this.combat.campRest(other); }) : false;
    }
    if (prop?.kissStatue) return this.spendTurn('像', () => { hero.setDir(dx, dy); this.combat.hitKissStatue(other); });   // 口づけの像を叩く（2026-12-01。combatTrapHarvest.js）
    if (kind === 'npc') { this.emit('merchant', other); return false; }   // 行商ちゃんに話しかける（ターンは進まない）
    if (kind === 'enemy') {
      if (!noAttack) return this.doAttack(dx, dy);
      if (this.travel) this.stopTravel('enemy');
      return false;
    }
    if (!other && this.combat.barrierAt?.(nx, ny)) return this.spendTurn('結界', () => this.combat.hitBarrier(nx, ny));   // 強敵の結界：主人公だけを通さない。ぶつかると叩いて、ひびを入れる（combatGimmick.js）
    if (kind === 'adventurer' && (other.adv.binders.length || other.adv.down > 0)) return false;   // 捕まっている・倒れている冒険者とは、入れ替われない
    return undefined;
  },

  /** 踏んだマスで起きること */
  steppedOn(nx, ny, dx, dy) {
    if (this.haven) this.havenStep();   // 門に近づくと、ボスの声（2026-12-30）
    this.openRoomDoor(nx, ny, true);   // 大娼館：個室の扉を開けた
    this.ringBell(nx, ny);            // 大娼館：呼び鈴を鳴らした
    const trap = this.traps?.find((t) => t.x === nx && t.y === ny);
    if (trap) {
      this.traps = this.traps.filter((t) => t !== trap);
      this.combat.triggerTrap(trap);
    }
    this.combat.stepFloorTrap?.(nx, ny);   // 床のトラップ（踏むまで分からない）
    this.combat.heroSteppedOn?.(nx, ny);   // 誘いの印に、自分から乗った
    this.combat.sigHeroStepped?.(nx, ny, dx, dy);   // 看板の攻め：ぬるぬる床で滑る・ソファに座りこむ
    this.combat.floorStep(nx, ny);   // 特別な階のマス
    this.combat.densityAction?.('move');   // 歩くと、経験値の濃さが少し抜ける（2026-11-23。自然に減るのは、歩く・攻撃するときだけ）
    this.combat.kickAcheStep?.();   // 金的のあと、じんじん：歩くたびに濃くなる（2026-12-18。combatKick.js）
    this.combat.otamaStep?.();   // おたま肥大魔法：ふくらんだ玉が、歩くたびにこすれて濃くなる（2026-12-15。combatOtama.js）
    this.checkPickup(nx, ny);        // 床に落ちている物
    this.castleStepHall(nx, ny);     // 淫魔城：大階段を上りきる・下りきる
    this.combat.districtStep?.(nx, ny);   // 繁華街：水たまり
    this.checkGrassAmbush(nx, ny);   // 草原：草むらの待ち伏せ
    if (this.combat.limitOn?.() && !this.combat.bound) this.limitSlowPending = true;   // 限界（2026-12-01）：足がもつれて、1 マスに 2 ターン
    else if (!this.combat.bound && this.combat.domainSlow?.(nx, ny)) { this.limitSlowPending = true; this.slowByDomain = true; }   // 舞台の領域（2026-12-01）：見とれて、1 マスに 2 ターン
  },

  // その向きへ攻撃する（剣は正面と斜め前の 3 マス、拳は正面）。誰もいなければ向くだけ
  doAttack(dx, dy, aimed = false) {
    if (this.base) return false;
    const hero = this.hero;
    hero.setDir(dx, dy);
    this.faceArmed = false;
    // 限界のあいだは、攻撃のかわりに「おねだり」（2026-12-01。combatLimit.js）：目の前の子に、果てさせ方を選ぶ
    if (this.combat.limitOn?.() && !this.combat.bound) {
      const e = this.combat.begTarget?.();
      if (e) { this.emit('begRequest', { unit: e }); return false; }
      if (this.combat.attackTiles(dx, dy).some((t) => this.unitAt(t.tx, t.ty)?.kind === 'enemy')) { this.emit('magicFail', '限界……もう、手が出せない（となりの子に、おねだりするしか）'); return false; }
    }
    const hasTarget = this.combat.attackTiles(dx, dy).some((t) => this.unitAt(t.tx, t.ty)?.kind === 'enemy');
    const why = this.combat.attackBlocked();
    if (why) {
      this.emit('magicFail', why);
      return false;
    }
    if (!hasTarget) {   // 敵がいなくても振れる（空振り。ターンは使う。2026-12-08）
      this.beginTurn();
      this.combat.heroSwing(Math.sign(dx), Math.sign(dy));
      this.endHeroAction(null);
      return true;
    }
    this.beginTurn();
    const r = this.combat.heroAttackDir(dx, dy);
    this.combat.girlEach('heroSwing', Math.sign(dx), Math.sign(dy));   // だれかに当てた振りでも、先の床に残った物は切れる（空振りは heroSwing の中で）
    if (r.combo) {
      // 連撃：敵は動かず、もう一度自分のターン
      this.turnCount += 1;
      this.refresh();
      this.busyTotal = this.B.explore.combatSec;
      this.busySec = this.busyTotal;
      this.startHeroTurn(true, '連撃！ もう一度');
      return true;
    }
    this.endHeroAction(null);
    return true;
  },

  // 接敵しているか：見えている敵が、R 歩以内で、となりまで来られる
  //   2026-12-25：前は、まっすぐの距離だけを見ていて、上の階・下の階・壁や水の向こうの子でも、1 歩ごとに「自分のターン」の間（0.4 秒）が入っていた
  engaged() {
    const R = this.B.turn.engageRange;
    return this.units.some((u) => u.kind === 'enemy' && this.unitShown(u) && chebyshev(u.tx, u.ty, this.hero.tx, this.hero.ty) <= R && this.canReachSoon(u, R));
  },

  /** その子が、R 歩で主人公のとなり（触れられるマス）まで来られるか（段差・壁を守る。ほかの子は、よけるとみる） */
  canReachSoon(u, R) {
    const hero = this.hero;
    const touch = (x, y) => chebyshev(x, y, hero.tx, hero.ty) <= 1 && reachOk(this.map, x, y, hero.tx, hero.ty);
    let edge = [[u.tx, u.ty]];
    const seen = new Set([u.ty * this.map.w + u.tx]);
    for (let n = 0; n <= R; n++) {
      const next = [];
      for (const [x, y] of edge) {
        if (touch(x, y)) return true;
        for (const d of DIRS8) {
          const k = (y + d.dy) * this.map.w + x + d.dx;
          if (seen.has(k) || this.walkEdge(x, y, d.dx, d.dy) < 0) continue;
          seen.add(k);
          next.push([x + d.dx, y + d.dy]);
        }
      }
      edge = next;
    }
    return false;
  },

  // 自分のターンが来た：接敵中（または強制）なら表示して、直後の入力（連打の残り）を捨てる
  startHeroTurn(force = false, label = '自分のターン') {
    if (!force && !this.engaged()) return false;
    // 行動不能（魅了・転倒など）：このターンは動けないことを、はっきり見せてから流す
    const stunned = this.combat.stunTurns > 0 && !this.combat.encore;
    this.turnStun = stunned;
    // 2026-12-25：クリックで歩いている途中なら、止める理由（触られた・新しい子・となり・予告）が無いかぎり、歩きつづける
    //   前は、見えている子が 2 マス以内にいるだけで、1 歩ごとに歩きを消していた（離れていくときも、何度も押し直しになった）
    if (this.travel && !force && !stunned) {
      const why = this.travelBreak();
      if (!why) {
        this.turnLockSec = this.B.turn.walkLockSec;
        this.turnBannerSec = 0;
        this.buffer = null;
        this.heldKeys = null;
        return true;
      }
      this.stopTravel(why === 'aimed' ? why : null);
    }
    if (stunned) label = `動けない……（あと${this.combat.stunTurns}ターン）`;
    this.turnLockSec = this.B.turn.inputLockSec + (stunned ? this.B.turn.stunShowSec : 0);
    this.turnBannerSec = this.B.turn.bannerSec + (stunned ? this.B.turn.stunShowSec : 0);
    this.turnLabel = label;
    this.buffer = null;
    this.heldKeys = null;   // 前の番に押したキーは、持ちこさない
    this.travel = null;
    this.faceArmed = false;
    this.emit('heroTurn', { label, force });
    return true;
  },

  doWait() {
    if (this.base) return false;
    this.lastWaitTurn = this.turnCount ?? 0;   // 休んだ（2026-12-01：ゆりかごの領域が見る）
    this.beginTurn();
    this.endHeroAction(null);
    return true;
  },

  // 一枚絵のチャームポイントに触れてしまう（1ターン使う）
  doCharmTouch(unit, attr, opts = {}) {
    if (!this.units.includes(unit)) return false;
    this.travel = null;
    this.buffer = null;
    if (opts.invited) {
      // 見せつけの誘いに乗った：時間が止まったまま、続けて誘われる（ターンは進まない）
      this.combat.gaze.touch(unit, attr, opts);
      this.combat.continueInvite(unit);
      return true;
    }
    this.beginTurn();
    this.combat.gaze.touch(unit, attr, opts);
    this.endHeroAction(null);
    return true;
  },

  doGuard() {
    if (this.base) return false;
    this.beginTurn();
    this.combat.heroGuard();
    this.endHeroAction(null);
    return true;
  },

  // スキル（その冒険だけの技能）。使えないときは、理由を出してターンを使わない
  doSkill(id) {
    if (this.base) return false;
    const why = this.combat.skillBlocked(id);
    if (why) {
      this.emit('magicFail', why);
      return false;
    }
    this.beginTurn();
    this.combat.heroSkill(id);
    this.endHeroAction(null);
    return true;
  },

  // 必殺技・必殺魔法（2026-12-13。combatHeroFinisher.js）：必殺ゲージが満タンなら、押すと放つ（1 ターン）
  doFinisher() {
    if (this.base) return false;
    const why = this.combat.finBlocked();
    if (why) {
      this.emit('magicFail', why);
      return false;
    }
    this.beginTurn();
    this.combat.heroFinisher();
    this.endHeroAction(null);
    return true;
  },

  // おねだり（2026-12-01。combatLimit.js）：限界のあいだ、目の前の子に果てさせ方をおねだりする（1 ターン）
  doBeg(e, opt) {
    if (this.base || !this.combat.begTarget?.()) return false;
    if (this.combat.bound) return this.combat.beg(e, opt);   // 拘束の最中：ターンは使わない（時間は流れている）
    if (this.enemyPhase) return false;
    this.beginTurn();
    const ok = this.combat.beg(e, opt);
    this.endHeroAction(null);
    return ok;
  },

  // 左上のアイテムの枠：その場で使う（1ターン）
  doItem(id) {
    if (this.base) return false;
    const res = this.combat.eco.useItem(id);
    this.emit('itemUsed', res);
    if (!res.ok) return false;
    this.beginTurn();
    this.endHeroAction(null);
    return true;
  },

  doInteract() {
    if (this.base) {
      const u = this.baseFacing();
      if (u) this.emit('baseInteract', u);
      return true;
    }
    const near = this.havenFacing();   // セーフティルーム：向いている先の置き物・行商ちゃん（2026-12-30）
    if (this.onStairs) this.descend();
    else if (near) this.havenUse(near);
    else if (!this.combat.yieldStartNear?.()) this.emit('nothing');   // 隣の子に、身を委ねる（2026-12-08。combatYield.js）
    return true;
  },

  // 拘束中の1ターン（B.bound.tickSec ごと）。仲間が動き、状態異常やバフのターンが進む。
  // 敵の移動は boundMove が、もっと短い間隔で受け持つ
  boundTick() {
    if (!this.combat.bound || this.enemyPhase || this.combat.bound.defeatShow) return;
    for (const u of this.units) if (u.kind !== 'enemy') u.beginTurn();
    this.combat.beginTurn();
    this.alliesAct(null);
    this.combat.endTurn();
    this.combat.boundTurnElapsed();
    if (this.combat.defeated) this.handleDefeat();
    this.emit('turn', this.turnCount);
  },

  // 拘束中、まわりの敵が近づいて拘束に加わる（B.bound.moveSec ごと）
  boundMove() {
    if (!this.combat.bound || this.enemyPhase || this.combat.defeated) return;
    for (const u of this.units) if (u.kind === 'enemy') u.beginTurn();
    // 移動の見た目が、次の移動までに補間されるようにする
    this.busyTotal = this.B.bound.moveSec * 0.9;
    this.busySec = this.busyTotal;
    this.enemiesAct(true, null);
    // 拘束に加われない敵どうしが、そのあいだに絆を深める
    this.combat.bonds.tryStart(this.B.bound.moveSec);
  },

  beginTurn() {
    this.faceArmed = false;
    // 見せつけの誘いが出ているのに、触れずに別の行動をした：断った扱い
    if (this.onBeginTurn) this.onBeginTurn();
    for (const u of this.units) u.beginTurn();
    this.castleBelowTurn?.();   // 淫魔城の上の階：下の階の子も動く（2026-12-05）
    this.castleCrossTurn?.();   // 階をまたぐ子：大階段を上って追ってくる・吹き抜けから飛び降りてくる
    this.combat.beginTurn();
  },

  // 主人公の行動のあと、仲間 → 敵の順に動く
  endHeroAction(swappedAlly) {
    if (this.enemyPhase) return;
    if (this.travel) this.travel.at = { x: this.hero.tx, y: this.hero.ty };   // 自分で歩いて（滑って）着いたマス。相手の番のあとで違っていたら、動かされた（clickWalk.travelBreak）
    this.combat.earIdleReset?.();   // 耳拘束：動いた・攻撃した（耳キスで果てるまでの時間を、数え直す）
    this.turnCount += 1;
    if ((this.blindLeft ?? 0) > 0) this.blindLeft -= 1;   // 目隠しの手
    if (this.specialTiles?.some((t) => t.untilTurn != null)) this.specialTiles = this.specialTiles.filter((t) => t.untilTurn == null || t.untilTurn > this.turnCount);   // 魂の残り香が消える
    this.checkRevealStairs();
    this.checkAmbush();   // 挟み撃ちの通路（2026-12-02）
    this.refresh();
    this.busyTotal = this.combat.actedThisTurn ? this.B.explore.combatSec : this.B.explore.moveSec;
    this.busySec = this.busyTotal;
    this.alliesAct(swappedAlly);
    this.adventurersAct(swappedAlly);
    this.combat.stage.newTurn();
    this.enemiesAct(false, () => this.finishHeroTurn());
  },

  finishHeroTurn() {
    if (this.map.height) for (const u of this.units) if (u !== this.hero && u.kind !== 'prop' && !u.glide && this.map.isVisible(u.tx, u.ty)) this.holdClimb(u.fromX, u.fromY, u.tx, u.ty, 0.6);   // 見えている子が梯子を上り下りしているあいだも
    this.combat.endTurn();
    this.checkFloorPressure();
    this.tickPursuer();
    tickFloorWaves(this);   // 待っていた子が、段階的に入ってくる（2026-12-04）
    this.tickReinforce();
    this.tickNight();
    this.tickBossGate();   // ボスがいなくなっていたら、出口を開ける
    this.tickBrothel();   // 大娼館：扉を通った子・…
    this.combat.bonds.tryStart(1);
    this.emit('turn', this.turnCount);

    if (this.combat.defeated) this.handleDefeat();
    this.emit('heroTurnDone');
    this.turnStun = this.combat.stunTurns > 0;   // 接敵していなくて「自分のターン」を出さないときも、ここで決める
    if (!this.combat.bound && !this.combat.defeated) {
      this.combat.planIntents();   // 次の敵ターンの行動を決めて、頭上に予告する
      this.combat.comboChain = 0;
      // 限界（2026-12-01。combatLimit.js）：歩いたあとは、足がもつれて、もう 1 ターン（女の子だけが動く）
      if (this.limitSlowPending && (this.combat.limitOn?.() || this.slowByDomain) && !this.combat.solo) {
        this.limitSlowPending = false;
        if (this.slowByDomain) this.combat.domainSlowFx?.(); else this.combat.limitSlowFx?.();
        this.slowByDomain = false;
        for (const k of this.combat.strikes()) if (k.born === this.turnCount) k.born += 1;   // いま光ったばかりの床は、この続きの番では弾けない（どの看板も、主人公が 1 回動いてから。2026-12-30）
        this.endHeroAction(null);
        return;
      }
      this.limitSlowPending = false;
      this.slowByDomain = false;
      this.startHeroTurn(false);
    }
    this.limitSlowPending = false;
    this.slowByDomain = false;
  }
};
