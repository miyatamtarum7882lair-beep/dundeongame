// File: src/dungeon/explore/heroInput.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：入力を、主人公の行動へ（押しっぱなし・取り置き）
import { ACTION_DIRS } from '../gridMath.js';
import { clamp } from '../../core/util.js';

// 敵の番のあいだに取っておく、マウスの操作（handleEvents。2026-12-09）
// 自分の番の始め（連打を捨てる 0.4 秒）に押したキーのうち、取っておくもの（2026-12-23）。方向キーは ACTION_DIRS
const HOLD_KEYS = /^(wait|guard|magic|skill[1-5]|interact|weaponSwitch|finisher)$/;
const HOLD_POINTER = new Set(['clickTile', 'attackDir', 'skill', 'finisher']);

/** 入力を、主人公の行動へ（押しっぱなし・取り置き） */
export const heroInputMethods = {
  // ---- 入力 ----
  // events: input.drain() の結果のうち、探索用のもの。enabled が false のときは捨てる
  /**
   * @param {boolean} enabled 今、行動を受け付けるか
   * @param {{ soon?: boolean }} [o] soon：敵の番・演出の最中で、もうすぐ受け付ける（マウスの操作を、少しのあいだ取っておく）
   */
  handleEvents(events, enabled, { soon = false } = {}) {
    const now = globalThis.performance?.now?.() ?? Date.now();
    const lastPointer = (evs) => [...evs].reverse().find((e) => e.source === 'pointer' && HOLD_POINTER.has(e.action));
    if (!enabled || this.turnLockSec > 0) {
      this.buffer = null;
      // 2026-12-09：敵の番・自分の番の始めにしたクリック・フリックは、捨てずに最後の 1 つを取っておく（マウスは押しっぱなしで繰り返さないので、消えると「動かない」になる）
      if (soon || enabled) {
        const ev = lastPointer(events);
        if (ev) { this.heldPointer = { ev, at: now }; this.heldKeys = null; }
      } else this.heldPointer = null;   // 選択肢・シーンなど：取っておかない
      // 2026-12-23：キーも、自分の番になってから押した最後の 1 つは、捨てる時間が明けた瞬間に使う（敵の番に押した分は、今までどおり捨てる）
      if (enabled && !this.turnStun) this.holdKeys(events, now); else this.heldKeys = null;
      return;
    }
    if (this.heldKeys) {
      const hk = this.heldKeys;
      this.heldKeys = null;
      const fresh = events.some((e) => !e.repeat && (e.source === 'key' || e.source === 'pointer'));
      if (now - hk.at <= (this.B.explore.keyHoldSec ?? 0.6) * 1000 && !fresh) events = [...hk.evs, ...events];
    }
    if (this.heldPointer) {
      const hp = this.heldPointer;
      this.heldPointer = null;
      if (now - hp.at <= (this.B.explore.pointerHoldSec ?? 1.2) * 1000 && !lastPointer(events)) events = [hp.ev, ...events];
    }
    for (const ev of events) {
      const vec = ACTION_DIRS[ev.action];
      if (vec) {
        if (!ev.repeat) this.pushMove(vec, ev.shift);
      } else if (ev.action === 'wait') {
        this.buffer = { kind: 'wait', age: 0 };
      } else if (ev.action === 'guard') {
        this.buffer = { kind: 'guard', age: 0 };
      } else if (ev.action === 'magic' || ev.action === 'skill' || /^skill[1-5]$/.test(ev.action)) {
        // スキル：枠の番号（skill1〜5）か、ID（クリック）。昔の「魔法」キーは枠 1
        const slots = this.combat.skillSlotIds();
        const id = ev.action === 'skill' ? ev.skillId : slots[ev.action === 'magic' ? 0 : Number(ev.action.slice(5)) - 1];
        if (id) this.buffer = { kind: 'skill', id, age: 0, dir: ev.dir ?? null };   // dir：攻撃準備で選んだ向き（2026-12-08）
      } else if (ev.action === 'attackDir') {
        // フリック・攻撃準備（2026-12-08。ui/aimMode.js）：その向きへ攻撃
        if (ev.dx || ev.dy) this.buffer = { kind: 'attack', dx: ev.dx, dy: ev.dy, age: 0, aimed: true };
      } else if (ev.action === 'finisher') {
        this.buffer = { kind: 'finisher', age: 0 };   // 必殺の溜め（2026-12-08。combatHeroFinisher.js）
      } else if (ev.action === 'item') {
        this.buffer = { kind: 'item', id: ev.itemId, age: 0 };
      } else if (ev.action === 'interact') {
        this.buffer = { kind: 'interact', age: 0 };
      } else if (ev.action === 'weaponSwitch') {
        // Q：向いている方向へ攻撃（弓・杖は直線の先まで届く）。武器は、ステージに入る前に選ぶ（持ち替えは無い）
        const d = this.hero.dir ?? { dx: 0, dy: 1 };
        if (d.dx || d.dy) this.buffer = { kind: 'attack', dx: Math.sign(d.dx), dy: Math.sign(d.dy), age: 0, aimed: true };
      } else if (ev.action === 'clickTile') {
        this.clickTile(ev.tx, ev.ty, { wall: ev.wall, unitId: ev.unitId ?? null, heroAt: ev.heroAt ?? null });
      } else if (ev.action === 'faceTile') {
        this.travel = null;
        const dx = Math.sign(ev.tx - this.hero.tx);
        const dy = Math.sign(ev.ty - this.hero.ty);
        if (!dx && !dy) continue;
        // 右クリック：その方向を向くだけ（2026-12-08：もう一度押しても攻撃しない。攻撃はフリック・攻撃準備）
        this.hero.setDir(dx, dy);   // 向きだけ変える。ターンは進まない
        this.combat.heroFaced?.();   // 背中を向けた（後ろを向いて♡）
      }
      if (ev.source === 'key') this.travel = null;   // キーを押したら、自動の歩きは止める
    }
  },

  /** 捨てる時間に押されたキー：最後の 1 つだけ覚える。続けて押した 2 つの方向キーは、斜めになるよう 2 つとも */
  holdKeys(events, now) {
    for (const ev of events) {
      if (ev.source !== 'key' || ev.repeat) continue;
      const dir = Boolean(ACTION_DIRS[ev.action]);
      if (!dir && !HOLD_KEYS.test(ev.action)) continue;
      const hk = this.heldKeys;
      const pair = dir && hk?.evs.length === 1 && ACTION_DIRS[hk.evs[0].action] && now - hk.at < this.B.explore.mergeSec * 1000;
      this.heldKeys = { evs: pair ? [hk.evs[0], ev] : [ev], at: now };
      this.heldPointer = null;   // あとから押したほうを使う
    }
  },

  // 短い間隔で押された2つの方向キーは、斜め1つにまとめる
  pushMove(vec, shift) {
    const b = this.buffer;
    if (b && b.kind === 'move' && b.age < this.B.explore.mergeSec) {
      b.dx = clamp(b.dx + vec[0], -1, 1);
      b.dy = clamp(b.dy + vec[1], -1, 1);
      b.shift = b.shift || shift;
      b.pointer = false;   // キーで足した：キーの 1 歩（ぶつかれば攻撃）
    } else {
      this.buffer = { kind: 'move', dx: vec[0], dy: vec[1], shift, age: 0 };
    }
  },

  heldVector(input) {
    let dx = 0;
    let dy = 0;
    for (const [action, [ax, ay]] of Object.entries(ACTION_DIRS)) {
      if (input.isDown(action)) {
        dx += ax;
        dy += ay;
      }
    }
    return {
      dx: clamp(dx, -1, 1),
      dy: clamp(dy, -1, 1),
      shift: input.heldCodes.has('ShiftLeft') || input.heldCodes.has('ShiftRight')
    };
  },

  tryAct(held) {
    // おかわりの誘いに答えるまでは、行動不能でも勝手にターンを進めない（誘いを断ったことにしない）
    if (this.combat.encore && this.combat.stunTurns > 0) return false;
    // 行動不能（拳の接触ペナルティ・魅了など）。次の1ターンを自動で消費する。
    // ターンが始まったあとに付いた分（遅れて届いた技の効果）は、このターンではなく次のターンに回す
    if (this.combat.stunTurns > 0 && this.turnStun !== false) {
      this.combat.stunTurns -= 1;
      this.combat.autoTurn = true;   // 自分で動いたターンではない（余韻は、これだけでは終わらない）
      this.buffer = null;
      this.emit('stunned');
      return this.doWait();
    }

    const grace = this.B.explore.diagonalGraceSec;
    const b = this.buffer;
    if (b && (b.kind !== 'move' || b.age >= grace)) {
      this.buffer = null;
      if (b.kind === 'wait') return this.doWait();
      if (b.kind === 'guard') return this.doGuard();
      if (b.kind === 'skill') { if (b.dir && (b.dir.dx || b.dir.dy)) this.hero.setDir(b.dir.dx, b.dir.dy); return this.doSkill(b.id); }
      if (b.kind === 'finisher') return this.doFinisher();
      if (b.kind === 'item') return this.doItem(b.id);
      if (b.kind === 'interact') return this.doInteract();
      if (b.kind === 'attack') return this.doAttack(b.dx, b.dy, b.aimed);
      const vec = held.dx || held.dy ? held : b;   // 押したままなら、いまの押下状態を優先
      return this.doMove(vec.dx, vec.dy, held.shift || b.shift, { noAttack: Boolean(b.pointer) && vec === b });   // クリックの 1 歩：その間に女の子が入ってきても、攻撃にしない
    }
    if ((held.dx || held.dy) && this.holdSec >= grace) {
      this.travel = null;
      return this.doMove(held.dx, held.dy, held.shift);
    }
    if (this.travel) return this.travelStep();
    return false;
  }
};
