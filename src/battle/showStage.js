// File: src/battle/showStage.js
// 大きな演出の交通整理。見せつけ・おかわり・選択肢・最上位技などは、同時に1つだけ舞台に上げる。
// ・舞台に上がっている間（busy）、敵のフェーズは次の敵へ進まない
// ・敵の1ターンに上がれる大きな演出は perTurn 回まで（おかわり・誘いの連鎖は数えない）
// ・あとから来た演出は、優先度の高い順に並んで待ち、舞台が空いたら出る（request）
// こすり合わせは、ここを通さず、いつでも裏で進む。
// テスト（later が即時に動くとき）は live() が false になり、ここは何も止めない。

export const SHOW_PRIORITY = {
  defeat: 200,
  encore: 100,     // 拘束解除 → おかわり
  invite: 90,      // 見せつけの誘いの連鎖
  showOff: 80,     // → 見せつけ
  ultimate: 70,
  choice: 60,      // → そのほかの行動
  tempt: 60,
  unite: 50,
  mockRub: 30
};
// 主人公の答えを待つ演出：敵のフェーズは止めない（止めると主人公が動けず、答えられない）
const WAITS_HERO = new Set(['encore', 'invite']);
// 1ターンの回数に数えない（決まった順番の流れの続き）
const FREE_KINDS = new Set(['defeat', 'encore', 'invite', 'tempt']);

export class ShowStage {
  /**
   * @param {object} B balance
   * @param {{ live?: () => boolean }} [o]
   */
  constructor(B, { live = () => true } = {}) {
    this.B = B;
    this.live = live;
    this.current = null;    // { kind, prio, left, hold }
    this.queue = [];        // { kind, prio, fn, valid, opts }
    this.count = 0;         // この敵ターンに上がった大きな演出
    this.gap = 0;           // 演出と演出のあいだの、ひと呼吸
  }

  get cfg() { return this.B.showStage; }

  busy() {
    if (!this.live()) return false;
    return Boolean(this.current) || this.gap > 0;
  }

  /** 敵のフェーズを待たせるか（主人公の答えを待つ演出では待たせない） */
  blocksPhase() {
    if (!this.live()) return false;
    if (this.current) return !WAITS_HERO.has(this.current.kind);
    return this.gap > 0;
  }

  /** 新しい敵ターン（主人公のターンが終わるたび） */
  newTurn() { this.count = 0; }

  /** いま、この種類の演出を始めてよいか */
  canStart(kind) {
    if (!this.live()) return true;
    if (this.current && (SHOW_PRIORITY[kind] ?? 0) <= this.current.prio) return false;
    if (!FREE_KINDS.has(kind) && this.count >= this.perTurn()) return false;
    return true;
  }

  perTurn() {
    const n = this.cfg.perTurn * (this.freqMul?.() ?? 1);
    return Math.max(1, Math.round(n));
  }

  /** 舞台に上げる。sec 秒で降りる（hold なら end() まで。maxSec で必ず降りる） */
  begin(kind, { sec = null, hold = false } = {}) {
    if (!this.live()) return;
    if (!FREE_KINDS.has(kind)) this.count += 1;
    this.current = {
      kind,
      prio: SHOW_PRIORITY[kind] ?? 0,
      left: hold ? this.cfg.maxSec : Math.min(this.cfg.maxSec, sec ?? this.cfg.defaultSec),
      hold
    };
  }

  /** 舞台には上げないが、1ターンの回数には数える（技の演出で止まるもの：最上位技など） */
  note(kind) {
    if (this.live() && !FREE_KINDS.has(kind)) this.count += 1;
  }

  /** その種類の演出が終わった */
  end(kind) {
    if (!this.current || (kind && this.current.kind !== kind)) return;
    this.current = null;
    this.gap = this.cfg.gapSec;
  }

  /**
   * 空いていればすぐに、ふさがっていれば並んで待つ。
   * valid() が false になったら（状況が変わったら）出さずに捨てる。
   */
  request(kind, fn, { valid = () => true } = {}) {
    if (!this.live() || (!this.current && this.gap <= 0)) {
      if (valid()) fn();
      return;
    }
    this.queue.push({ kind, prio: SHOW_PRIORITY[kind] ?? 0, fn, valid, at: this.queue.length });
  }

  update(dt) {
    if (this.current) {
      this.current.left -= dt;
      if (this.current.left <= 0) this.end();
    } else if (this.gap > 0) {
      this.gap -= dt;
    }
    if (this.current || this.gap > 0 || !this.queue.length) return;
    this.queue.sort((a, b) => b.prio - a.prio || a.at - b.at);
    while (this.queue.length && !this.current) {
      const next = this.queue.shift();
      if (next.valid()) next.fn();
    }
  }

  /** 敗北などで、並んでいた演出をすべて取りやめる */
  clear() {
    this.current = null;
    this.queue = [];
    this.gap = 0;
  }
}
