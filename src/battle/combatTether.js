// File: src/battle/combatTether.js
// 紐付け（2026-12-05。data/tether.js）：主人公の行動と、その子の快楽が結びつけられる。
//   その行動のたびに、いない子の囁きが字幕でよみがえり、我慢が削れて濃くなる（主人公はしゃべらない。心は、その子が代わりに言う）
import { TETHER, TETHER_GIRLS } from '../data/tether.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export const tetherMethods = {
  /** 結ばれている紐（run.tethers：{ id, name, color, action, left }） */
  tethers() {
    const run = this.save.currentRun;
    if (!run) return [];
    run.tethers ??= [];
    return run.tethers;
  },

  /** 女の子の技が当たり終わった（combatEnemy.onStageEndBody から）：くじで、紐付けられる */
  tetherTry(e) {
    const G = TETHER_GIRLS[e?.speciesId];
    if (!G || this.defeated || !(Math.random() < (TETHER.chance ?? 0.3))) return false;
    return this.tetherApply(e);
  },

  tetherApply(e) {
    const G = TETHER_GIRLS[e.speciesId];
    if (!G) return false;
    const list = this.tethers();
    const had = list.find((t) => t.id === e.speciesId);
    if (had) had.left = Math.min(TETHER.maxUses ?? 8, had.left + (TETHER.uses ?? 4));
    else {
      if (list.length >= (TETHER.max ?? 3)) list.shift();   // いちばん古い紐がほどける
      list.push({ id: e.speciesId, name: e.name, color: G.fx ?? this.theme(e).main, action: G.action, left: TETHER.uses ?? 4 });
    }
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const eb = this.body(e);
    this.fx({ type: 'flow', from: { x: eb.x, y: eb.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, shapes: ['heart', 'heartLine'], colors: [G.fx ?? '#ff8fc0', '#ffd6ec'], count: 10, size: [4, 7], life: 0.6, glow: true });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 70, text: `紐付けられた：${G.what}`, color: G.fx ?? '#ff8fc0', size: 18, life: 2.2 });
    this.skillSay(e, pick(G.apply), 3);
    this.emit('log', 'girlNote', { text: `${e.name}に紐付けられた。${G.what}、${e.name}の声がよみがえる（あと ${list.find((t) => t.id === e.speciesId).left} 回）` });
    this.emit('se', { id: 'heartPop', gain: 0.6 });
    return true;
  },

  /** 主人公が動いた（combatHero の攻撃・combatSkills の技から）。action：'attack' | 'skill' */
  tetherFire(action) {
    const list = this.tethers();
    if (!list.length || this.defeated) return;
    const t = list.find((q) => q.action === action && q.left > 0);
    if (!t) return;
    const G = TETHER_GIRLS[t.id];
    t.left -= 1;
    const hs = this.hs;
    const cut = Math.min(this.mpRoom(), this.afterglowCut?.(Math.round(hs.maxMp * (TETHER.mpRate ?? 0.035))) ?? Math.round(hs.maxMp * (TETHER.mpRate ?? 0.035)));
    if (cut > 0) hs.mp -= cut;
    const dg = this.addDensity?.(TETHER.density ?? 5) ?? 0;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    // いない子の声：字幕で（名前はその子。そばにいなくても）
    this.emit('skillLine', { name: t.name, line: pick(G.fire), color: t.color, holdSec: 2 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 36, shapes: ['heart', 'heartLine'], colors: [t.color, '#ffd6ec'], count: 9, speed: [20, 70], size: [3, 6], life: 0.8, gravity: -30 });
    if (cut > 0) this.fx({ type: 'damage', delay: 0.15, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${cut}`, style: 'mp' });
    this.densityPopup?.(dg, 1);
    this.emit('log', 'girlNote', { text: `${t.name}の声がよみがえった（紐付け・あと ${t.left} 回）` });
    if (t.left <= 0) {
      list.splice(list.indexOf(t), 1);
      this.emit('log', 'girlNote', { text: `${t.name}との紐付けが、ほどけた……` });
    }
  }
};
