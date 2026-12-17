// File: src/battle/combatCellar.js
// Combat のメソッド群：地下室の牢（2026-12-02。数値は balance.cellar。地下室の形は dungeon/terrainRelief.js の carveCellar）
//   パンストのお姉さん（hoseOnee。地下室の番人）の「地下室へご招待」：抱え上げて地下室まで運び、空いた牢に放りこむ
//   牢の中：lockTurns ターンたつと扉がひらく。それまでは、格子に体当たりして壊す（barHits 回）しかない
//     そのあいだ、格子のそばのお姉さんに、格子ごしに足の裏でこすられ（我慢・こぼれ）、寄ってきた子たちに見物される（我慢）
import { chebyshev } from '../dungeon/gridMath.js';
import { TILE, DECO } from '../dungeon/generate.js';
import { webCfg } from './skillTree.js';

const K = (c) => ({ ...(c.B.cellar ?? {}), ...(webCfg(c.p, 'hoseOnee', c.B)?.kit?.cellar ?? {}) });
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const DIRS4 = [[0, 1], [1, 0], [-1, 0], [0, -1]];
const LINES = {
  carry: ['下に、いいお部屋があるの♡ ……案内してあげる', 'ほら、暴れないの。……地下で、ゆっくりしよ？', 'お姉さんのお部屋、見せてあげる♡', '足置きのお部屋、地下にあるの♡ ……連れてってあげる', 'ぼく、地下室って入ったことある？ ……ふふ、これから入るの'],
  lock: ['はい、今日からここが、ぼくのお部屋♡ ……しばらく、出られないよ？', 'かちゃん。……鍵、かけちゃった♡', 'いい子にしてたら、出してあげるかも♡', 'しばらくしたら開けてあげる。……それまで、ここでいい子にね', '格子、ゆすっても無駄……かもね♡ 試してみる？'],
  rub: ['格子のすきまから……足、とどくね♡', 'ほら、足の裏。……顔、近づけて？', 'パンスト越しでも、感じちゃうんだ？', 'ほら、格子ごしでも、ちゃんと届くでしょ？', 'すりすり……♡ 牢の中じゃ、よけられないね', 'どこ見てるの、ぼく。……足の裏は、こっち♡'],
  watch: ['見て見て、つかまってる♡', 'かわいそ～♡ ……もっと近くで見よ', 'ねえ、こっち向いて？', 'ねえねえ、格子ごしに見られるの、どんな気分？', 'あとで、わたしにも遊ばせてね♡', '閉じこめられてるのに、ちょっとうれしそう'],
  open: ['あら、時間切れ。……また、遊びにおいで♡', 'はい、おしまい。……また、閉じこめられに来てね', '扉、ひらいちゃった。……もう少し、いてもよかったのに♡'],
  broke: ['……格子、壊しちゃったの？ ひどーい♡', 'もう、乱暴なんだから。……そんなに、出たかったの？', '格子、ゆがんじゃった……♡ ちゃんと、責任とってよね']
};

export const cellarMethods = {
  /** その階の地下室（無ければ null） */
  cellarInfo() {
    return this.exp?.cellar ?? null;
  },

  /** 空いている牢（壊れていない・だれもいない） */
  cellarFreeCell() {
    const bm = this.cellarInfo();
    if (!bm?.cells?.length) return null;
    const ex = this.exp;
    return bm.cells.find((c) => !c.broken && !c.open && c.inside.every((p) => !ex.unitAt(p.x, p.y) || ex.unitAt(p.x, p.y) === ex.hero)) ?? null;
  },

  /** 牢の前の床（格子のとなりの、地下室の床） */
  cellarFront(cell) {
    const ex = this.exp;
    const inside = new Set(cell.inside.map((p) => `${p.x},${p.y}`));
    for (const b of cell.bars) {
      for (const [dx, dy] of DIRS4) {
        const x = b.x + dx;
        const y = b.y + dy;
        if (inside.has(`${x},${y}`) || !ex.walk(x, y)) continue;
        return { x, y };
      }
    }
    return null;
  },

  /** 主人公が、牢に閉じこめられている（その牢） */
  cellLocked() {
    const lock = this.save.currentRun?.cellLock;
    if (!lock || lock.floor !== this.save.currentRun.floor) return null;
    const cell = this.cellarInfo()?.cells?.[lock.cell];
    const h = this.exp?.hero;
    if (!cell || !h || !cell.inside.some((p) => p.x === h.tx && p.y === h.ty)) return null;
    return { lock, cell };
  },

  /** 運べるか（予告・技から）：空いた牢があり、牢の前まで道がある */
  cellarCanCarry() {
    if (this.cellLocked() || this.bound || this.solo) return false;
    const cell = this.cellarFreeCell();
    return Boolean(cell && this.cellarFront(cell));
  },

  /** 地下室へ運んで、牢に放りこむ（パンストのお姉さんの「地下室へご招待」） */
  cellarCarry(e) {
    const cell = this.cellarFreeCell();
    const front = cell ? this.cellarFront(cell) : null;
    if (!cell || !front) return 0;
    this.speak(e, pick(LINES.carry));
    const T = this.B.tile.size;
    const destAt = { x: cell.inside[0].x * T + T / 2, y: cell.inside[0].y * T + T / 2 };
    return this.carryHeroTo(e, front, { label: '地下室の牢へ', color: '#ff6fa8', destAt, limit: false, scene: 'cellar', arrive: () => this.cellLock(e, cell) });
  },

  /** 牢に放りこむ・鍵をかける */
  cellLock(e, cell) {
    const ex = this.exp;
    const hero = ex.hero;
    const spot = cell.inside.find((p) => !ex.unitAt(p.x, p.y)) ?? cell.inside[0];
    const fx0 = hero.tx;
    const fy0 = hero.ty;
    hero.moveTo(spot.x, spot.y);
    hero.glide = { fx: fx0, fy: fy0, at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: 0.25 };
    const C = K(this);
    const run = this.save.currentRun;
    const bm = this.cellarInfo();
    run.cellLock = { cell: bm.cells.indexOf(cell), by: e.id, until: (ex.turnCount ?? 0) + (C.lockTurns ?? 8), hits: 0, floor: run.floor };
    ex.refresh?.();
    const T = this.B.tile.size;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'callout', x: hb.x, y: hy - 140, text: '牢に、放りこまれた――', color: '#ff6fa8', size: 28, life: 2.2, wobble: 0.06 });
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 106, text: `扉がひらくまで ${C.lockTurns ?? 8} ターン（格子に体当たりすれば、壊せる）`, color: '#ffd6ec', size: 16, life: 2.6 });
    this.fx({ type: 'wash', color: '#2a0620', alpha: 0.35, mode: 'edge', life: 1.6, inSec: 0.1 });
    for (const b of cell.bars) this.fx({ type: 'burst', ...this.spot(b.x, b.y, 20), shapes: ['dot', 'star'], colors: ['#c9c0d0', '#ffffff'], count: 8, speed: [30, 90], size: [2, 5], life: 0.5 });
    this.emit('se', { id: 'cageLock', gain: 1 });
    this.emit('log', 'girlNote', { text: `${e.name}に、地下室の牢へ放りこまれた（${C.lockTurns ?? 8} ターンで扉がひらく。格子に ${C.barHits ?? 3} 回体当たりすると壊せる）` });
    this.later(0.6, () => { if (ex.units.includes(e)) this.speak(e, pick(LINES.lock)); });
    // 見物：近くの子が、牢の前に集まってくる
    const girls = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u !== e && !u.decoyOf && !u.dormant)
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty));
    girls.slice(0, C.watchers ?? 3).forEach((u) => { u.lured = true; });
    e.lured = true;
  },

  /** 毎ターン（planIntents から）：扉の残り・格子ごしの足裏・見物 */
  cellLockTurn() {
    const L = this.cellLocked();
    if (!L || this.bound || this.solo || this.defeated) return;
    const { lock, cell } = L;
    const C = K(this);
    const ex = this.exp;
    const hero = ex.hero;
    const hb = this.body(hero);
    if ((ex.turnCount ?? 0) >= lock.until) { this.cellOpen(cell, 'time'); return; }
    const nearBars = (u) => cell.bars.some((b) => chebyshev(b.x, b.y, u.tx, u.ty) <= 1);
    const owner = ex.units.find((u) => u.id === lock.by && u.hp > 0);
    // 格子ごしに、足の裏でこすられる
    if (owner && nearBars(owner)) {
      this.gimmickDrain(owner, C.rubMpRate ?? 0.04, 'foot', '格子ごしの足裏', { noFinish: true, quiet: true });
      if (this.limitOn?.() || Math.random() < (C.rubSpill ?? 0.35)) this.spillFrom?.(owner, 1, { near: true, noCallout: true, quiet: true, label: '格子ごしに、足の裏でこすられて……' });
      this.fx({ type: 'callout', x: hb.x + 30, y: this.head(hero).y - 30, text: 'すりっ……（格子のすきまから、足の裏）', color: '#ff6fa8', size: 13, life: 0.9, rise: 8 });
      this.emit('se', { id: 'soleStep' });
      if (Math.random() < 0.3) this.speak(owner, pick(LINES.rub));
    }
    // 見物される
    const watchers = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u !== owner && !u.decoyOf && nearBars(u));
    if (watchers.length) {
      for (const u of watchers) this.gimmickDrain(u, C.watchMpRate ?? 0.015, 'all', '牢の外から見物されて', { noFinish: true, quiet: true });
      if (!lock.watchTold) {
        lock.watchTold = true;
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 96, text: `牢の外から、${watchers.length} 人に見物されている……`, color: '#ff9fd0', size: 17, life: 1.8 });
      }
      if (Math.random() < 0.25) this.speak(pick(watchers), pick(LINES.watch));
    }
    const left = lock.until - (ex.turnCount ?? 0);
    if (left === 3 || left === 1) this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `牢の扉がひらくまで、あと ${left} ターン`, color: '#ffd6ec', size: 15, life: 1.2 });
  },

  /**
   * 牢の中から、格子に体当たり（exploration.doMove から）：barHits 回で壊れて出られる。
   * @returns {boolean} 格子を叩いた
   */
  cellLockBump(x, y) {
    const L = this.cellLocked();
    if (!L) return false;
    const { lock, cell } = L;
    if (!cell.bars.some((b) => b.x === x && b.y === y)) return false;
    const C = K(this);
    lock.hits = (lock.hits ?? 0) + 1;
    const T = this.B.tile.size;
    this.fx({ type: 'burst', x: x * T + T / 2, y: y * T + T / 2 - 24, shapes: ['dot', 'star'], colors: ['#c9c0d0', '#ffffff', '#ff9fd0'], count: 12, speed: [50, 140], size: [3, 6], life: 0.6, gravity: 260 });
    this.emit('se', { id: 'statueCrack', tx: x, ty: y, gain: 0.95 });
    if (lock.hits < (C.barHits ?? 3)) {
      this.fx({ type: 'callout', x: x * T + T / 2, y: y * T - 30, text: `格子がゆがんだ（あと ${(C.barHits ?? 3) - lock.hits}）`, color: '#ffd6ec', size: 15, life: 1.2 });
      return true;
    }
    // 壊れた：その格子のマスが、床になる
    const map = this.exp.map;
    const k = y * map.w + x;
    map.tiles[k] = TILE.FLOOR;
    map.deco[k] = DECO.NONE;
    cell.broken = true;
    this.cellOpen(cell, 'broke');
    return true;
  },

  /** 牢が開く（time：時間切れ／broke：壊した） */
  cellOpen(cell, how) {
    const run = this.save.currentRun;
    const lock = run.cellLock;
    run.cellLock = null;
    const ex = this.exp;
    if (how === 'time' && !cell.broken) {
      // 扉（いちばん手前の格子）がひらく
      const b = cell.bars[0];
      const k = b.y * ex.map.w + b.x;
      ex.map.tiles[k] = TILE.FLOOR;
      ex.map.deco[k] = DECO.NONE;
      cell.open = true;
    }
    ex.refresh?.();
    const hero = ex.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: how === 'broke' ? '格子を壊して、牢から出た' : '牢の扉が、ひらいた', color: '#9fe3ff', size: 20, life: 1.8 });
    this.emit('se', { id: 'cageOpen', gain: 0.9 });
    const owner = lock ? ex.units.find((u) => u.id === lock.by && u.hp > 0) : null;
    if (owner) this.later(0.4, () => { if (ex.units.includes(owner)) this.speak(owner, pick(how === 'broke' ? LINES.broke : LINES.open)); });
  },

  /** その子が地下室の床にいる（地下室の番人の強さ） */
  inCellar(u) {
    const bm = this.cellarInfo();
    const m = this.exp?.map;
    return Boolean(bm && u && m?.height && m.heightAt(u.tx, u.ty) <= -(bm.depth ?? 6) + 1);
  }
};
