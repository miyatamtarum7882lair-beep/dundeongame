// File: src/battle/combatEarLock.js
// Combat のメソッド群：耳拘束（2026-11-28。数値は balance.js の earLock、子ごとは girls[子の ID].ear）
//   耳拘束を持つ子（girls[ID].ear がある子：キス小悪魔・投げキッスのバニー・ささやきの双子）の口の技が、真横から当たると、その耳に吸い付く。
//     真横：主人公のいまの向きに対して、右か左のとなりのマス。正面・背後からの技は、いつもの技のまま
//     投げキッスのバニーの「吸いつく投げキッス」は、遠くから当たっても吸い付く（彼女が、あいている耳の側へ飛んでくる）
//   吸い付いたら：拘束ではない（主人公は動ける・ほかの子とも戦える）。主人公が歩いても向きを変えても、その耳の側のマスについて来る
//     リアルタイムで every 秒ごとにキスし直す（我慢だけ削れる。キスの音は、その耳の側から。画面のその側にキスマーク）
//     吸い付かれたまま weakAfterSec 秒をこえると、キスのたびに永続デバフ「耳が弱い」+weakPct%
//     バキューム（キス小悪魔）：キスし直さずに吸い付いたまま、1 回ごとに吸う力が強くなる。振りほどきに 1 回多く要る
//   振りほどく：彼女のいる側へ振り向く（向きを変える）と 1 回。shake 回で、はじき飛ばす。振り向かないと decaySec ごとに 1 回ぶん戻る
//   両耳：左右とも吸い付かれると、左右交互に振り向かないと数えない。方向つきの予告の音から、左右の向きが消える（src/app）。画面の両端が紫
//   我慢が尽きても、すぐには果てない（キスし続けるが、それ以上は削れない）。吸い付かれたまま、主人公の番に何もせず
//     climaxIdleSec 秒（20 秒）たつと、イベント「耳キスで果てる」（その子のシーン）。主人公の番のときだけ数える
//     （女の子の技の最中・敵の番は数えない）。動く・攻撃する・向きを変えると 0 に戻る
import { webCfg } from './skillTree.js';
import { weakMul } from './weakness.js';
import { SKILL_DEFS } from '../data/skills.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { earClimaxLines } from '../data/earClimaxLines.js';
import { pickLine } from '../core/util.js';

const SIDE_NAME = { L: '左耳', R: '右耳' };
const sgn = (v) => Math.sign(v || 0);

export const earLockMethods = {
  earLocks() {
    this.earLockList ??= [];
    return this.earLockList;
  },

  /** その子の耳拘束の数値（balance.earLock に、子ごと・スキルウェブの値を重ねる）。耳拘束を持たない子は null */
  earCfgOf(e) {
    const own = webCfg(this.p, e?.speciesId, this.B)?.ear;
    if (!own) return null;
    const C = { ...this.B.earLock, ...own };
    if (C.style === 'vacuum') C.shake += (C.vacuum ?? this.B.earLock.vacuum).shakeAdd;
    C.vacuum = C.vacuum ?? this.B.earLock.vacuum;
    return C;
  },

  /** 主人公の右・左のとなりへの向き（向きに対して直角。斜めを向いていれば斜め） */
  earSideVec(side) {
    const d = this.exp.hero.dir ?? { dx: 0, dy: 1 };
    const dx = sgn(d.dx);
    const dy = sgn(d.dy);
    return side === 'R' ? { x: -dy, y: dx } : { x: dy, y: -dx };
  },

  /** その子が、主人公の真横（右か左のとなり）にいれば 'R'・'L'。いなければ null */
  earSideOf(e) {
    const hero = this.exp.hero;
    if (!e || chebyshev(e.tx, e.ty, hero.tx, hero.ty) !== 1) return null;
    for (const side of ['R', 'L']) {
      const v = this.earSideVec(side);
      if (e.tx === hero.tx + v.x && e.ty === hero.ty + v.y) return side;
    }
    // 2026-11-29：斜め横（前寄り・後ろ寄り）からでも、その側の耳
    const R = this.earSideVec('R');
    const dot = (e.tx - hero.tx) * R.x + (e.ty - hero.ty) * R.y;
    return dot > 0 ? 'R' : dot < 0 ? 'L' : null;
  },

  /** その耳の側が、画面の左右のどちらに見えるか（音・文字の向き。-1 左・1 右。真上・真下なら、主人公の向きの左右で弱め） */
  //   2026-11-29 直し：真上・真下のときは ±0.5 だった → 双子が両耳にいると、二人とも真ん中寄りで、どちらがどちらか分からなかった。±1（その耳の側）に
  earScreenSide(side, unit = null) {
    const hero = this.exp.hero;
    const x = unit ? unit.tx - hero.tx : this.earSideVec(side).x;
    if (x) return Math.sign(x);
    return side === 'R' ? 1 : -1;
  },

  /**
   * そのマスに、耳に吸い付いている子がいれば、その耳の左右（-0.9〜0.9）。いなければ null（app/core.js の spatialAudioOptions から）。
   *   2026-11-29：吸い付いている子の技・声の音は、マスの位置ではなく、キスの音と同じ耳から（両耳をふさがれていても）
   */
  earPanAt(tx, ty) {
    const L = this.earLocks?.() ?? [];
    for (const l of L) {
      const u = this.exp.units.find((x) => x.id === l.id);
      if (u && u.tx === tx && u.ty === ty) return 0.9 * this.earScreenSide(l.side, u);
    }
    return null;
  },

  bothEarsLocked() {
    const L = this.earLocks();
    return L.some((l) => l.side === 'L') && L.some((l) => l.side === 'R');
  },

  /** 吸い付いている子は、自分の番に何もしない（キスし続けている。exploration の敵の番） */
  earLockActs(e) {
    return this.earLocks().some((l) => l.id === e.id);
  },

  /**
   * 技が当たった（onStageEnd）：耳拘束を持つ子の口の技が、真横から当たったら、吸い付く。
   *   force：遠くからでも（吸いつく投げキッス）。あいている耳の側へ飛んでくる
   */
  earLockTry(e, pl, { force = false } = {}) {
    const C = this.earCfgOf(e);
    if (!C || this.bound || this.solo || this.defeated || this.climax.isClimax()) return false;
    const def = pl?.def ?? SKILL_DEFS[pl?.skillId];
    if (def?.attr !== 'mouth' || def.category === 'bind') return false;
    const L = this.earLocks();
    if (L.some((l) => l.id === e.id) || (e.earLockCooldown ?? -1) > (this.earClock ?? 0)) return false;
    let side = this.earSideOf(e);
    if (force && !side) {
      const order = [C.prefer, C.prefer === 'L' ? 'R' : 'L'].filter(Boolean);
      side = [...order, 'R', 'L'].find((s) => !L.some((l) => l.side === s) && this.earTileFree(s, e));
      if (!side) return false;
    }
    if (!side || L.some((l) => l.side === side)) return false;
    return this.earLockStart(e, side, C);
  },

  /** その耳の側のマスに、その子が入れるか */
  earTileFree(side, e) {
    const hero = this.exp.hero;
    const v = this.earSideVec(side);
    const x = hero.tx + v.x;
    const y = hero.ty + v.y;
    const u = this.exp.unitAt(x, y);
    return this.exp.walk(x, y) && (!u || u === e);
  },

  earLockStart(e, side, C) {
    const lock = { id: e.id, side, style: C.style, timer: 0.35, sec: 0, kisses: 0, shake: 0, idle: 0 };
    this.earLocks().push(lock);
    this.earLockPlace(lock);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(e);
    this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.6 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', x: hb.x + 70 * this.earScreenSide(side, e), y: this.head(hero).y - 70, text: `${SIDE_NAME[side]}に、吸い付かれた……`, color: th.main, size: 20, life: 2.0, wobble: 0.06, drain: e.id });
    this.fx({ type: 'wash', color: th.main, alpha: 0.2, mode: 'edge', life: 1.0, inSec: 0.05 });
    this.emit('log', 'girlNote', { text: `${e.name}が${SIDE_NAME[side]}に吸い付いた（離れない。${SIDE_NAME[side]}の側へ ${C.shake} 回振り向くと、振りほどける）` });
    if (lock.style === 'vacuum') this.emit('earLockSound', { phase: 'start', id: e.id, side, pan: 0.9 * this.earScreenSide(side, e) });   // 見えている側から
    { const L = side === 'R' ? ['こっちの耳、もーらい♡', 'ちゅうっ……右の耳、吸いついちゃった♡', '振りほどきたかったら、こっちを向いてみる？'] : ['ふふ……耳、弱いでしょ？', '左の耳、いただき♡ ……音、ぜんぶ聞こえる？', 'ちゅぅ……こっちを向かないと、離れてあげないよ？']; this.speak(e, pickLine(L)); }
    if (this.bothEarsLocked()) this.earBothStart();
    this.exp.refresh?.();
    return true;
  },

  /** 両耳をふさがれた：知らせる（方向つきの音から左右の向きが消える：src/app が bothEarsLocked を見る） */
  earBothStart() {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: '両耳を、ふさがれた……（左右交互に振り向かないと、ほどけない）', color: '#c070ff', size: 22, life: 2.6, wobble: 0.05 });
    this.fx({ type: 'wash', color: '#8a3dff', alpha: 0.32, mode: 'edge', life: 1.8, inSec: 0.1 });
    this.emit('log', 'girlNote', { text: '両耳をふさがれた：予告の音が、どちらから来るか分からない。左右交互に振り向かないと、ほどけない' });
    this.emit('se', { id: 'debuffDeepen', gain: 0.8 });
  },

  /** その耳の側のマスへ置き直す（主人公が動いた・向きを変えた）。入れなければ、となりのままなら、そのまま。離れたら、ほどける */
  earLockPlace(lock) {
    const e = this.exp.units.find((u) => u.id === lock.id);
    if (!e) return false;
    const hero = this.exp.hero;
    const v = this.earSideVec(lock.side);
    const d = this.exp.hero.dir ?? { dx: 0, dy: 1 };
    const cands = [{ x: hero.tx + v.x, y: hero.ty + v.y }, { x: hero.tx + v.x - sgn(d.dx), y: hero.ty + v.y - sgn(d.dy) }, { x: hero.tx + v.x + sgn(d.dx), y: hero.ty + v.y + sgn(d.dy) }]
      .filter((p) => chebyshev(p.x, p.y, hero.tx, hero.ty) === 1 && reachOk(this.exp.map, hero.tx, hero.ty, p.x, p.y));   // 2026-12-12：高台の上と下からは、耳に届かない
    for (const p of cands) {
      const u = this.exp.unitAt(p.x, p.y);
      if (!this.exp.walk(p.x, p.y) || (u && u !== e)) continue;
      if (e.tx !== p.x || e.ty !== p.y) {
        e.fromX = e.tx;
        e.fromY = e.ty;
        e.moveTo(p.x, p.y);
      }
      e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
      return true;
    }
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1 && this.bindReachOk?.(e) !== false) return true;   // 2026-12-12：高台の上と下に分かれたら、ほどける
    this.earLockRelease(lock, { knock: false });
    return false;
  },

  /** 主人公が動いた・向きを変えた：ついて来る */
  //   2026-11-29 直し：両耳（双子など）で振り向くと、二人の行き先が、たがいの今のマスで、ふさがって入れかわれなかった
  //     （吸い付いた耳と、立っている側が食い違い、音が反対の耳から聞こえた）→ 二人の行き先があいていれば、そろって入れかわる
  earLockFollow() {
    const L = this.earLocks();
    if (L.length === 2) {
      const hero = this.exp.hero;
      const us = L.map((l) => this.exp.units.find((u) => u.id === l.id));
      const to = L.map((l) => { const v = this.earSideVec(l.side); return { x: hero.tx + v.x, y: hero.ty + v.y }; });
      const ok = us.every(Boolean) && to.every((p) => { const u = this.exp.unitAt(p.x, p.y); return this.exp.walk(p.x, p.y) && (!u || us.includes(u)) && reachOk(this.exp.map, hero.tx, hero.ty, p.x, p.y); });   // 2026-12-12：高台の上と下へは、ついていかない
      if (ok && us.some((u, i) => u.tx !== to[i].x || u.ty !== to[i].y)) {
        us.forEach((u, i) => {
          if (u.tx === to[i].x && u.ty === to[i].y) return;
          u.fromX = u.tx;
          u.fromY = u.ty;
          u.moveTo(to[i].x, to[i].y);
        });
        us.forEach((u) => u.setDir?.(hero.tx - u.tx, hero.ty - u.ty));
      }
    }
    for (const lock of [...this.earLocks()]) this.earLockPlace(lock);
    // バキュームの録音：吸い付いた子の、いまの側から（向きを変えると、動く）
    for (const lock of this.earLocks()) {
      if (lock.style !== 'vacuum') continue;
      const u = this.exp.units.find((x) => x.id === lock.id);
      if (u) this.emit('earLockSound', { phase: 'pan', id: lock.id, pan: 0.9 * this.earScreenSide(lock.side, u) });
    }
  },

  /** 主人公が向きを変えた（heroFaced）：吸い付いている子の側へ振り向いたら、振りほどきが 1 回進む */
  earLockFaced() {
    const L = this.earLocks();
    if (!L.length || this.bound || this.climax.isClimax()) return;
    this.earIdleReset();   // 向きを変えた：何もしない時間を数え直す
    const hero = this.exp.hero;
    const d = hero.dir ?? { dx: 0, dy: 1 };
    const both = this.bothEarsLocked();
    for (const lock of [...L]) {
      const e = this.exp.units.find((u) => u.id === lock.id);
      if (!e) continue;
      const toward = (e.tx - hero.tx) * sgn(d.dx) + (e.ty - hero.ty) * sgn(d.dy) > 0;
      if (!toward) continue;
      if (both && this.earLastShake === lock.side) {   // 両耳：同じ側へ続けて振り向いても、数えない
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 96, text: '反対の耳も……！', color: '#c070ff', size: 16, life: 1.0, rise: 8 });
        continue;
      }
      const C = this.earCfgOf(e);
      lock.shake += 1;
      lock.idle = 0;
      this.earLastShake = lock.side;
      const b = this.body(e);
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 30, text: `振りほどく ${lock.shake} / ${C.shake}`, color: '#9fe3ff', size: 15, life: 1.0, rise: 10 });
      this.emit('se', { id: 'tick', gain: 0.7 });
      if (lock.shake >= C.shake) this.earLockRelease(lock, { knock: true });
      break;   // 1 回の振り向きで、1 人ぶん
    }
    this.earLockFollow();
  },

  /**
   * 耳拘束をほどく。knock：はじき飛ばす（振りほどいた）。またしばらく吸い付けない
   */
  earLockRelease(lock, { knock = false } = {}) {
    const L = this.earLocks();
    const i = L.indexOf(lock);
    if (i < 0) return;
    L.splice(i, 1);
    const e = this.exp.units.find((u) => u.id === lock.id);
    if (lock.style === 'vacuum') this.emit('earLockSound', { phase: 'end', id: lock.id });
    if (!L.length) this.earLastShake = null;
    if (!e) return;
    const C = this.earCfgOf(e) ?? this.B.earLock;
    e.earLockCooldown = (this.earClock ?? 0) + C.cooldownSec;
    if (knock) {
      const hero = this.exp.hero;
      const vx = sgn(e.tx - hero.tx);
      const vy = sgn(e.ty - hero.ty);
      for (let k = C.knock; k >= 1; k--) {
        const x = hero.tx + vx * (k + 1);
        const y = hero.ty + vy * (k + 1);
        if (this.exp.walk(x, y) && !this.exp.unitAt(x, y) && climbOk(this.exp.map, e.tx, e.ty, x, y)) { e.fromX = e.tx; e.fromY = e.ty; e.moveTo(x, y); break; }   // 2026-12-12：段差の上へは、はじき飛ばさない
      }
      e.stunTurns = Math.max(e.stunTurns ?? 0, 1);
      const b = this.body(e);
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: '振りほどいた！', color: '#9fe3ff', size: 18, life: 1.4, rise: 12 });
      this.fx({ type: 'burst', x: b.x, y: b.y - 10, shapes: ['heart', 'dot'], colors: [this.theme(e).main, '#ffffff'], count: 12, speed: [60, 160], size: [3, 7], life: 0.7, gravity: 120 });
      this.emit('se', { id: 'heartPop', gain: 0.8 });
      this.emit('log', 'girlNote', { text: `${e.name}を、${SIDE_NAME[lock.side]}から振りほどいた` });
      this.speak(e, pickLine(['あん……もうちょっと、吸ってたかったのに', 'ちぇっ……耳、まだ赤いままだよ？', 'ふりほどかれちゃった。……また、吸いにいくね']));
    }
    this.exp.refresh?.();
  },

  /** リアルタイム（main の girlRealtime から）：キスし直し・振りほどきの戻り・両耳の知らせ */
  earLockRealtime(dt) {
    this.earClock = (this.earClock ?? 0) + dt;
    const L = this.earLocks();
    if (!L.length) { this.earBothSec = 0; return; }
    if (this.defeated) { this.earLockClearAll(); return; }
    if (this.bound || this.solo || this.climax.isClimax()) { this.earLockClearAll(); return; }
    if (this.choice) return;
    for (const lock of [...L]) {
      const e = this.exp.units.find((u) => u.id === lock.id && u.hp > 0);
      if (!e || chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1) { this.earLockRelease(lock, { knock: false }); continue; }
      const C = this.earCfgOf(e);
      lock.sec += dt;
      lock.idle += dt;
      if (lock.shake > 0 && lock.idle >= C.decaySec) { lock.shake -= 1; lock.idle = 0; }   // 振り向かないと、少しずつ戻る
      lock.timer -= dt;
      if (lock.timer <= 0) {
        this.earLockKiss(lock, e, C);
        if (!this.earLocks().includes(lock)) continue;
        lock.timer = (lock.style === 'vacuum' ? C.vacuum.every : C.every[0] + Math.random() * (C.every[1] - C.every[0])) * (C.everyMul ?? 1);
      }
    }
    this.earIdleTick(dt);
    // 両耳：画面の両端が、ときどき紫に脈打つ
    if (this.bothEarsLocked()) {
      this.earBothSec = (this.earBothSec ?? 0) + dt;
      if (this.earBothSec >= this.B.earLock.bothEdgeSec) {
        this.earBothSec = 0;
        this.fx({ type: 'wash', color: '#8a3dff', alpha: 0.22, mode: 'edge', life: this.B.earLock.bothEdgeSec, inSec: 0.3 });
      }
    }
  },

  /** 1 回のキス（バキュームは、1 回の吸い上げ）。我慢だけ削れる。長く吸い付かれていると「耳が弱い」 */
  earLockKiss(lock, e, C) {
    const hs = this.hs;
    const hero = this.exp.hero;
    lock.kisses += 1;
    const suction = lock.style === 'vacuum' ? Math.min(C.vacuum.max, 1 + C.vacuum.ramp * (lock.kisses - 1)) : 1;
    const raw = hs.maxMp * C.mpRate * suction * weakMul(this.p, 'ear') * this.weakDrainMul('mouth') * (this.girlUnitMul?.(e) ?? 1) * this.defMul({ e });
    const lose = Math.min(this.mpRoom(), this.afterglowCut(Math.max(1, Math.round(raw))));
    if (lose > 0) hs.mp -= lose;
    const hb = this.body(hero);
    const sx = this.earScreenSide(lock.side, this.exp.units.find((u) => u.id === lock.id));   // 見えている側から（2026-11-29）
    this.fx({ type: 'damage', x: hb.x + sx * 34, y: this.head(hero).y - 20, text: `我慢 -${lose}`, style: 'mp' });
    this.fx({ type: 'burst', x: hb.x + sx * 16, y: this.head(hero).y + 4, shapes: ['heart'], colors: [this.theme(e).main, '#ffd6ec'], count: 4, speed: [20, 60], size: [4, 7], life: 0.7, gravity: -40, glow: true });
    // 音：その耳の側から（キス小悪魔のバキュームは、吸い付いたままの録音が鳴り続けている）
    if (lock.style !== 'vacuum') this.emit('se', { id: 'kissLayer', pan: sx * 0.9, params: { double: lock.kisses > 1 || lock.style === 'lick' } });
    else if (suction >= C.vacuum.max) this.emit('se', { id: 'kissLayer', pan: sx * 0.9, params: { double: true } });   // 吸い上げきった：強く
    this.emit('earKissMark', { side: sx < 0 ? 'L' : 'R', ear: lock.side });   // 画面の、見えている側に、キスマーク（2026-11-29）
    this.emit('drainPulse', { strength: 0.35 });
    // 長く吸い付かれている：キスのたびに「耳が弱い」
    if (lock.sec >= C.weakAfterSec) {
      const ev = this.gainWeakness('ear', C.weakPct, { quiet: true });
      if (ev) this.fx({ type: 'callout', x: hb.x + sx * 60, y: this.head(hero).y - 44, text: `耳が弱い +${C.weakPct}%`, color: '#d9a0ff', size: 14, life: 1.1, rise: 10, drain: e.id });
    }
    this.girlHook?.('earKiss', e, lock);
    this.emit('persist');
  },

  /**
   * 我慢が尽きたまま、吸い付かれている：主人公の番に何もしない時間を数える（女の子の技の最中・敵の番・演出の最中は数えない）。
   *   climaxIdleSec をこえたら、イベント「耳キスで果てる」
   */
  earIdleTick(dt) {
    if (!this.earLocks().length || !(this.limitAtFloor?.() || this.mpSpent())) { this.earIdleSec = 0; this.earIdleWarned = false; return; }   // 限界のあいだは、限界ゲージが通常の上限まで来たら（2026-12-01）
    const exp = this.exp;
    const own = !exp.enemyPhase && !(exp.busySec > 0) && !this.director?.busy?.() && !exp.phaseBusy?.() && !this.choice && !exp.buffer;
    if (!this.earIdleWarned) {
      this.earIdleWarned = true;
      const hb = this.body(exp.hero);
      this.fx({ type: 'callout', se: ['conditionWarn', 0.7], x: hb.x, y: this.head(exp.hero).y - 140, text: `我慢が尽きた……何もしないでいると、耳キスだけで果ててしまう（${this.earIdleLimitSec()} 秒）`, color: '#ff5fd2', size: 20, life: 3.0, wobble: 0.05 });
      this.emit('log', 'girlNote', { text: `我慢が尽きた。耳に吸い付かれたまま何もしないで ${this.earIdleLimitSec()} 秒たつと、耳キスで果ててしまう（動く・振り向くと、数え直し）` });
    }
    if (!own) return;
    this.earIdleSec = (this.earIdleSec ?? 0) + dt;
    if (this.earIdleSec >= this.earIdleLimitSec()) {
      // 何もしないでいることを選んだ：限界の決まりを外して、耳キスで果てる（2026-12-01）
      const prev = this.limitBypass;
      this.limitBypass = true;
      try { this.earClimax(); } finally { this.limitBypass = prev; }
    }
  },

  /** 主人公が動いた・攻撃した・向きを変えた：何もしない時間を、数え直す */
  earIdleReset() {
    this.earIdleSec = 0;
  },

  /** 耳キスで果てるまで、あと何秒（数えていなければ null。画面の表示） */
  earClimaxLeft() {
    if (!this.earLocks().length || !(this.limitAtFloor?.() || this.mpSpent())) return null;
    return Math.max(0, this.earIdleLimitSec() - (this.earIdleSec ?? 0));
  },

  /** 耳キスで果てるまでの秒（限界のあいだは長い。2026-12-02） */
  earIdleLimitSec() {
    const C = this.B.earLock;
    return this.limitOn?.() ? C.limitIdleSec ?? C.climaxIdleSec : C.climaxIdleSec;
  },

  /** イベント「耳キスで果てる」：吸い付いている子たちのシーン。果てると「耳が弱い」が大きく */
  earClimax() {
    const girls = this.earLocks().map((l) => this.exp.units.find((u) => u.id === l.id)).filter((u) => u && u.hp > 0);
    this.earIdleSec = 0;
    if (!girls.length || !this.canSoloScene?.()) return false;
    const both = this.bothEarsLocked();
    this.earLockClearAll();
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: '#ff5fd2', alpha: 0.42, mode: 'full', life: 1.8, inSec: 0.3 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: both ? '両耳へのキスだけで……果ててしまう' : '耳へのキスだけで……果ててしまう', color: '#ff5fd2', size: 26, life: 3.0, wobble: 0.06 });
    this.emit('log', 'girlNote', { text: `耳に吸い付かれたまま、何もできずに……${girls.map((u) => u.name).join('と')}の耳キスだけで果ててしまう` });
    this.gainWeakness('ear', this.B.earLock.climaxWeakPct, { delay: 1.2 });
    // 2026-11-28：台詞は、吸い付いていた子ごと（data/earClimaxLines.js）
    const ok = this.startSoloScene(girls, { skillName: both ? '両耳キス' : '耳キス', kind: 'skill', lines: earClimaxLines(girls), caption: both ? '両耳へのキスだけで' : '耳へのキスだけで' });
    return ok;
  },

  earLockClearAll() {
    for (const lock of [...this.earLocks()]) this.earLockRelease(lock, { knock: false });
    this.earBothSec = 0;
  },

  /** 階を移る：ほどける */
  earLockFloorStart() {
    for (const lock of this.earLocks()) if (lock.style === 'vacuum') this.emit('earLockSound', { phase: 'end', id: lock.id });
    this.earLockList = [];
    this.earLastShake = null;
  }
};
