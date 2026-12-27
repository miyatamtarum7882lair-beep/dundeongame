// File: src/ui/spriteStore.js
// ドット絵のシートの置き場（2026-12-27）。前は、起動のときに全員分・髪型ぜんぶを読み、一度も捨てなかった（257 枚・ほどくと 1.2GB。色を替えた写しも 0.6GB）。
//   いまは、使うときに読み、しばらく使っていない物から捨てる。捨てた絵も、次に使うときに、また読む（1 枚 300KB ほど。すぐ読める）。
//   ここは、置いておく・捨てるの決まりだけ（画像は触らない。tools/test-sprite-store.mjs）

export const STORE = {
  max: 40,       // 置いておくシートの数（いちばん子の多いステージ 23 人＋主人公・仲間・行商ちゃんで、32 枚ほど）
  restMs: 8000   // これより最近に使った物は、数を超えていても捨てない（同じ画面で、捨てては読むのを、くり返さないように）
};

export class SheetStore {
  /** pins()：捨てない ID（Set）。clock()：いまの時刻（ミリ秒） */
  constructor({ clock = () => globalThis.performance?.now?.() ?? 0, pins = () => null } = {}) {
    this.items = new Map();   // シートID → { sheet（null：絵が無い）, at：最後に使った時刻 }
    this.clock = clock;
    this.pins = pins;
    this.dropped = 0;         // 捨てた数（確かめ用）
  }

  has(id) { return this.items.has(id); }

  /** 使う。まだ読んでいなければ undefined、絵が無い子は null */
  get(id) {
    const it = this.items.get(id);
    if (!it) return undefined;
    it.at = this.clock();
    return it.sheet;
  }

  set(id, sheet) {
    this.items.set(id, { sheet, at: this.clock() });
    this.trim();
  }

  /** 絵のあるシートの数 */
  get size() {
    let n = 0;
    for (const it of this.items.values()) if (it.sheet) n++;
    return n;
  }

  /** 多すぎる分を、長く使っていない物から捨てる。絵が無いと分かった子（null）は、覚えたまま（何度も探しに行かない） */
  trim() {
    const over = this.size - STORE.max;
    if (over <= 0) return;
    const pins = this.pins(), now = this.clock();
    const old = [...this.items].filter(([id, it]) => it.sheet && now - it.at > STORE.restMs && !pins?.has(id)).sort((a, b) => a[1].at - b[1].at);
    for (const [id] of old.slice(0, over)) { this.items.delete(id); this.dropped++; }
  }
}
