// File: src/battle/combatLevelSuck.js
// Combat のメソッド群：レベルを、直接吸われる演出（2026-12-12）。
//   経験値を吸う技（ドレイン技）・拘束の吸い上げで、主人公の頭から「Lv ◯◯」の玉が抜け出し、その子の部位（口・胸・お尻・足・手）へ吸いこまれていく。
//   下がったレベルは、その数字を 1 つずつ（3012 → 3011 → 3010 …）。レベルが下がらなかった分は「EXP」の玉が 1 つ。
//   吸いこみ終わると、その子の部位で、ハートが弾ける（ごくっ）。拘束の吸い上げは、まとめて間をおいて出す
const PART_Y = { mouth: -6, bust: 22, hip: 44, foot: 62, hand: 30 };   // 頭からの下がり（その子の部位のあたり）

export const levelSuckMethods = {
  /** その子の部位の、画面の点 */
  levelSuckTarget(e, attr) {
    const h = this.head(e);
    const a = attr && attr !== 'all' ? attr : this.attrOf?.(e.speciesId) ?? 'mouth';
    return { x: h.x, y: h.y + (PART_Y[a] ?? 10) };
  },

  /**
   * e：吸った子・lv0：吸われる前の主人公のレベル・lost：吸われた経験値。throttle：拘束の吸い上げ（短い間隔のものは、まとめる）
   */
  levelSuckFx(e, lv0, lost, { attr = null, throttle = false } = {}) {
    if (!e || !(lost > 0) || !this.exp?.hero || !this.exp.units.includes(e)) return;
    const hs = this.hs;
    const now = Date.now();
    const down = Math.max(0, lv0 - hs.level);
    if (throttle) {
      e.lvSuckPend = (e.lvSuckPend ?? 0) + down;
      e.lvSuckTop ??= lv0;
      if (now - (e.lvSuckAt ?? 0) < (e.lvSuckPend > 0 ? 700 : 1600)) {
        // 拘束が終わって後が来なくても、溜まった分は最後に 1 回見せる
        if (e.lvSuckPend > 0 && !e.lvSuckFlush && this.later) {
          e.lvSuckFlush = true;
          this.later(1.7, () => { e.lvSuckFlush = false; if (e.lvSuckPend > 0) this.levelSuckFx(e, this.hs.level, 1, { attr, throttle: true }); });
        }
        return;
      }
    }
    const top = throttle ? e.lvSuckTop : lv0;
    const n = throttle ? e.lvSuckPend : down;
    e.lvSuckAt = now;
    e.lvSuckPend = 0;
    e.lvSuckTop = null;
    const hero = this.exp.hero;
    const from = { x: this.body(hero).x, y: this.head(hero).y - 6 };
    const to = this.levelSuckTarget(e, attr);
    const th = this.theme(e);
    const shown = Math.min(8, n);
    // 下がった分の数字（多いときは、間を飛ばして最後まで見せる）
    const levels = [];
    for (let i = 0; i < shown; i++) levels.push(top - Math.round((i * n) / shown));
    const gap = shown >= 5 ? 0.09 : 0.13;
    this.fx({ type: 'levelSuck', from, to, levels, color: th.main, gap, label: 'EXP' });
    const arrive = 0.28 + 0.55 + Math.max(0, shown - 1) * gap;
    if (n > 0) {
      this.fx({ type: 'heartBurst', delay: arrive - 0.05, x: to.x, y: to.y, size: Math.min(220, 90 + 18 * shown), life: 0.8 });
      this.fx({ type: 'callout', delay: arrive, x: to.x + 34, y: to.y - 30, text: n >= 3 ? `ごくっ♡ ${this.webWord?.(e.speciesId) ?? ''}`.trim() : 'ごくっ♡', color: th.main, size: n >= 3 ? 18 : 15, life: 1.1, rise: 16 });
      this.emit('se', { id: 'spillGulp', delay: arrive, tx: e.tx, ty: e.ty, gain: 0.55 });
    } else {
      this.fx({ type: 'burst', delay: arrive, x: to.x, y: to.y, shapes: ['heart'], colors: [th.main, '#ffd6ec'], count: 5, speed: [30, 80], size: [3, 6], life: 0.6, gravity: -60, glow: true });
    }
  }
};
