// File: src/battle/combatYield.js
// 身を委ねる（2026-12-08）：自分から負けに行く。ダンジョンで、隣にいる女の子に E。
//   すぐには委ねない。迷いの時間（B.yieldTo.hesitateSec 秒・実時間）がある。そのあいだに動けば、引き返せる
//     （「いくじなし♡」とからかわれて、我慢が少し削れる）。何もしなければ、そのまま委ねる。
//   委ねる → その子の拘束（誘惑に乗ったのと同じ代償：抜け出しにくく、深く吸われる）＋堕ち度（fallSting）。
//     このランで迷って引き返した回数ぶん、堕ち度が少し多い。「さっきは逃げたのに」と言われる。
//   数：run.yielded（委ねた）・run.yieldBacked（いまの迷いの前に引き返した回数。委ねると 0 に）・run.yieldBackedTotal（このランの合計）。
//     persistent.yieldStats = { yielded, backed }（ずっと）。回想（defeatRecapView）が、勝った子の台詞を変える
//   入口：exploration.doInteract → yieldStartNear。毎フレーム：exploration.update → yieldTick
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { YIELD_LINES, YIELD_TEXT } from '../data/yieldLines.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
// 委ねられない子：檻の中・置き物・眠っている・分身・話すだけの子
const NO_YIELD = ['caged', 'npcOnly', 'prop', 'dormant', 'seated', 'perch', 'decoyOf', 'sosHide', 'baitHide'];

export const yieldMethods = {
  yieldCfg() {
    return this.B.yieldTo ?? {};
  },

  /** 委ねられる子か */
  yieldable(u) {
    if (!u || u.kind !== 'enemy' || !(u.hp > 0) || !this.exp.units.includes(u)) return false;
    if (NO_YIELD.some((k) => u[k] != null && u[k] !== false)) return false;
    const def = ENEMIES_BY_ID[u.speciesId];
    if (!def || def.boss) return false;
    return Boolean((def.bindSkills ?? []).find((id) => SKILL_DEFS[id]));
  },

  /** 隣で委ねられる子（向いている方向の子を先に） */
  yieldTarget() {
    const ex = this.exp;
    const hero = ex.hero;
    if (!hero || ex.base || ex.arena) return null;
    const near = ex.units.filter((u) => this.yieldable(u) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) === 1);
    if (!near.length) return null;
    const d = hero.dir ?? { dx: 0, dy: 1 };
    return near.find((u) => u.tx - hero.tx === Math.sign(d.dx) && u.ty - hero.ty === Math.sign(d.dy)) ?? near[0];
  },

  yieldBlocked() {
    return Boolean(this.defeated || this.bound || this.solo || this.choice || this.encore || this.climax?.isClimax?.() || this.yielding);
  },

  /** E：隣の子に、委ねはじめる。始めたら true */
  yieldStartNear() {
    if (this.yieldCfg().enabled === false || this.yieldBlocked()) return false;
    const e = this.yieldTarget();
    if (!e) return false;
    const Y = this.yieldCfg();
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    const sec = (Y.hesitateSec ?? 2.4) * (run.yieldBacked > 0 ? (Y.againMul ?? 0.8) : 1);
    this.yielding = { e, t: 0, sec, beat: 0 };
    hero.setDir?.(Math.sign(e.tx - hero.tx), Math.sign(e.ty - hero.ty));
    e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
    const th = this.theme(e);
    const hb = this.body(hero);
    this.speak(e, pick(YIELD_LINES.beckon));
    this.emit('se', { id: 'girlLie', tx: e.tx, ty: e.ty, gain: 0.7, params: { k: 0.4 } });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 96, text: YIELD_TEXT.start, color: th.glow ?? '#ffd6ec', size: 17, life: Math.min(2.4, sec) });
    this.fx({ type: 'flow', from: this.head(e), to: { x: hb.x, y: hb.y - 20 }, shapes: ['heart', 'heartLine'],
      colors: [th.main, th.glow], count: 8, life: 0.8, spanSec: sec * 0.9, arc: 30, wobble: 10, size: [4, 7], glow: true });
    this.emit('log', 'girlNote', { text: `${e.name}に、身を委ねようとしている……（動けば、引き返せる）` });
    return true;
  },

  /**
   * 迷いの時間（毎フレーム。exploration.update から）。moved：動く・攻撃・待つなどの入力があった → 引き返す
   *   返り値：迷いのあいだは true（そのフレームの行動を止める）
   */
  yieldTick(dt, moved) {
    const y = this.yielding;
    if (!y) return false;
    const e = y.e;
    if (this.defeated || this.bound || this.choice || this.climax?.isClimax?.() || !this.exp.units.includes(e) || !(e.hp > 0)
      || chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1) {
      this.yielding = null;   // 何かが起きた：迷いは消える（からかいも、堕ち度も無し）
      return false;
    }
    if (moved) {
      this.yieldBack();
      return true;
    }
    y.t += dt;
    // 鼓動が速くなる・揺さぶりの台詞（半分のところで 1 回）
    const beats = Math.floor((y.t / y.sec) * 4);
    if (beats > y.beat) {
      y.beat = beats;
      this.emit('se', { id: 'lowMpHeartbeat', gain: 0.5 + 0.15 * beats });
      if (beats === 2) this.speak(e, pick(YIELD_LINES.sway));
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 64, text: '♥'.repeat(beats) + '♡'.repeat(Math.max(0, 4 - beats)), color: this.theme(e).main, size: 18, life: 0.7 });
    }
    if (y.t >= y.sec) this.yieldCommit();
    return true;
  },

  /** 動かなかった：委ねる */
  yieldCommit() {
    const y = this.yielding;
    this.yielding = null;
    if (!y) return false;
    const e = y.e;
    const Y = this.yieldCfg();
    const run = this.save.currentRun;
    const backed = run.yieldBacked ?? 0;
    const ok = this.temptCapture(e, { line: pick(backed > 0 ? YIELD_LINES.afterBack : YIELD_LINES.take), text: YIELD_TEXT.commit });
    if (!ok) return false;
    run.yielded = (run.yielded ?? 0) + 1;
    run.yieldBacked = 0;
    const st = (this.p.yieldStats ??= { yielded: 0, backed: 0 });
    st.yielded += 1;
    // 自分から来たぶん：堕ち度（temptCapture の fallSting に、迷って引き返したぶんを足す）
    const extra = (Y.fallExtra ?? 0.5) + (Y.perBack ?? 0.5) * Math.min(backed, Y.backCap ?? 4);
    if (extra > 0) this.selfLoss(extra * (this.B.fall?.selfPts ?? 2), 'choice');
    if (this.bound) this.bound.yielded = true;
    this.emit('log', 'girlNote', { text: backed > 0 ? `${e.name}に、自分から身を委ねた……（さっき迷って逃げたぶん、深く堕ちる）` : `${e.name}に、自分から身を委ねた……` });
    this.emit('persist');
    return true;
  },

  /** 動いた：引き返す。からかわれて、我慢が少し削れる */
  yieldBack() {
    const y = this.yielding;
    this.yielding = null;
    if (!y) return;
    const e = y.e;
    const Y = this.yieldCfg();
    const run = this.save.currentRun;
    run.yieldBacked = (run.yieldBacked ?? 0) + 1;
    run.yieldBackedTotal = (run.yieldBackedTotal ?? 0) + 1;
    const st = (this.p.yieldStats ??= { yielded: 0, backed: 0 });
    st.backed += 1;
    this.speak(e, pick(YIELD_LINES.backOut));
    this.emit('se', { id: 'girlMock', tx: e.tx, ty: e.ty, gain: 0.9, params: { k: 0.6 } });
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: YIELD_TEXT.back, color: '#ffb9dc', size: 16, life: 1.6 });
    const cut = Math.min(this.mpRoom(), Math.round(this.hs.maxMp * (Y.backMp ?? 0.03)));
    if (cut > 0) {
      this.hs.mp -= cut;
      this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${cut}`, style: 'mp' });
    }
    this.emit('log', 'girlNote', { text: `${e.name}から、引き返した……（からかわれて、我慢 -${cut}）` });
    this.emit('persist');
  },

  /** 隣に委ねられる子がいる、最初の 1 回だけ：やり方を見せる（ランごと） */
  yieldHintTurn() {
    const run = this.save.currentRun;
    if (run.yieldHinted || this.yieldCfg().enabled === false || this.yieldBlocked()) return;
    const e = this.yieldTarget();
    if (!e || !e.noticed) return;
    run.yieldHinted = true;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(this.exp.hero).y - 110, text: YIELD_TEXT.hint, color: '#ffd6ec', size: 15, life: 3.2 });
    this.emit('log', 'girlNote', { text: YIELD_TEXT.hint });
  }
};
