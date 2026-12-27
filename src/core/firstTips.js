// File: src/core/firstTips.js
// はじめての案内の仕組み（2026-12-28）：いまの様子（s）から、出す札を 1 つ決める。札の表は data/firstTips.js
//   覚えておくもの：save.settings.tips = { on, seen: { 札の id: true } }（前から遊んでいる人は seen.all。core/storage.js の migrate）
//   セーブの「設定」の側に置く：冒険の続き（core/runKeep.js）で階の始めに戻しても、読んだ札は、もう出ない
import { FIRST_TIPS } from '../data/firstTips.js';

/** 前の札を閉じてから、つぎの札を出すまで（秒） */
const REST_SEC = 2;

export class FirstTips {
  /** @param {{ store: () => { on: boolean, seen: object }, tips?: object[] }} o */
  constructor({ store, tips = FIRST_TIPS }) {
    this.store = store;
    this.tips = tips;
    this.cur = null;
    this.age = 0;    // いまの札を出してからの秒
    this.rest = 0;
  }

  get on() { const st = this.store(); return st.on !== false && !st.seen.all; }
  wants(id) { return this.on && !this.store().seen[id]; }

  /** いまの札を、読んだことにする */
  close() { if (this.cur) this.mark(this.cur); }

  mark(t) {
    this.store().seen[t.id] = true;
    if (this.cur === t) { this.cur = null; this.rest = REST_SEC; }
  }

  /**
   * @param {object} s いまの様子（data/firstTips.js の when・done が見る値と、base・busy：止めない札を出せない・halted：ほかの理由で時間が止まっている）
   * @returns {object|null} 出す札
   */
  update(s, dt) {
    if (!this.on) return (this.cur = null);
    for (const t of this.tips) if (t.done && this.wants(t.id) && t.done(s)) this.mark(t);
    if (this.cur && !this.wants(this.cur.id)) this.cur = null;
    const cur = this.cur;
    if (cur?.stop) return cur;   // 止めているあいだは、「わかった」まで
    if (cur) {
      this.age += dt;
      if (cur.sec && this.age >= cur.sec) this.mark(cur);
      else if (s.busy || !this.here(cur, s)) this.cur = null;   // まだ読んだことにはしない。場面が落ち着いたら、また出す
    }
    const stop = s.halted ? null : this.pick(s, true);
    if (stop) return this.show(stop);
    this.rest = Math.max(0, this.rest - dt);
    if (!this.cur && !s.busy && !this.rest) this.show(this.pick(s, false));
    return this.cur;
  }

  here(t, s) { return (t.where === 'base') === Boolean(s.base); }
  pick(s, stop) { return this.tips.find((t) => Boolean(t.stop) === stop && this.here(t, s) && this.wants(t.id) && t.when(s)) ?? null; }
  show(t) { this.cur = t; this.age = 0; return t; }
}
