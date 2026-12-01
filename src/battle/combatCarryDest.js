// File: src/battle/combatCarryDest.js
// Combat のメソッド群：運ばれる先（2026-12-01。数値は balance.carryDest）
//   運べる子（抱えて運ぶ子・泉の運び手）は、その階にある「運ぶ先」へ主人公を運ぶ。子ごとに好きな行き先がある（prefer）
//     fountain：捧げの泉（combatFountain.js。泉の中で絞られる）
//     horse：お仕置き部屋の木馬（夢見の屋敷）。乗せられて動けず、そのあいだ毎ターンこぼれる。すぐに、ハートの檻が降りる
//     cauldron：魔女の研究室の大釜（夢見の屋敷）。湯気で、体が変わるくじを続けて引かされ、小さくされて、こぼれる
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';
import { DECO } from '../dungeon/generate.js';
import { FLOOR_TRAPS } from '../data/floorTraps.js';

const D = (c) => c.B.carryDest ?? {};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const DIRS8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const LOOK = {
  horse: { color: '#ff4fa3', ready: '「お仕置きの時間♡」抱え上げる構え', sub: '次の番、お仕置き部屋の木馬まで運ばれ、乗せられる（動けず、毎ターンこぼれ、ハートの檻が降りる）',
    lines: ['お仕置き部屋へ、行きましょうね♡', '悪い子は、木馬の上♡', 'ほら、暴れないの……お仕置きなんだから'] },
  cauldron: { color: '#9b6bff', ready: '「お薬の時間よ♡」抱え上げる構え', sub: '次の番、魔女の大釜まで運ばれ、湯気で体を変えられる（くじを続けて引かされ、小さくされて、こぼれる）',
    lines: ['大釜の湯気、たっぷり浴びましょうね♡', 'お薬の時間よ……いい子にしてて', 'どんな体になるか、楽しみ♡'] }
};

export const carryDestMethods = {
  /** その階の運ぶ先の候補：{ dest, target: {x,y}, at: {x,y}（置き物の場所） } */
  carryDestSpots(dest) {
    const ex = this.exp;
    const map = ex.map;
    if (dest === 'fountain') {
      const f = this.fountain?.();
      return f ? [{ dest, target: { x: f.x, y: f.y }, at: f }] : [];
    }
    const want = dest === 'horse' ? DECO.HORSE : dest === 'cauldron' ? DECO.CAULDRON : null;
    if (want == null || !ex.mansion) return [];
    const out = [];
    for (let k = 0; k < map.deco.length; k++) {
      if (map.deco[k] !== want) continue;
      const x = k % map.w;
      const y = (k - x) / map.w;
      const t = DIRS8.map(([dx, dy]) => ({ x: x + dx, y: y + dy })).find((p) => ex.walk(p.x, p.y) && !ex.unitAt(p.x, p.y));
      if (t) out.push({ dest, target: t, at: { x, y } });
    }
    return out;
  },

  /** その子が運ぶ先（好きな行き先があれば、それ。無ければ、その階にある先からくじ） */
  carryDestFor(e) {
    const C = D(this);
    const hero = this.exp.hero;
    const all = ['fountain', 'horse', 'cauldron'].flatMap((d) => this.carryDestSpots(d));
    const near = all.filter((s) => { const d = chebyshev(s.target.x, s.target.y, hero.tx, hero.ty); return d >= 1 && d <= (C.seek ?? 12); });
    if (!near.length) return null;
    const pref = C.prefer?.[e.speciesId];
    const mine = near.filter((s) => s.dest === pref);
    const list = mine.length ? mine : near;
    return list.sort((a, b) => chebyshev(a.target.x, a.target.y, hero.tx, hero.ty) - chebyshev(b.target.x, b.target.y, hero.tx, hero.ty))[0];
  },

  /** 予告（tacticIntent から。泉の予告もここから） */
  carryDestIntent(e, dist) {
    if (dist > 1 || !this.fountainCarrier?.(e) || this.fountain?.()?.squeezing) return null;
    const spot = this.carryDestFor(e);
    if (!spot) return null;
    if (spot.dest === 'fountain') return this.fountainCarryIntent?.(e, dist) ?? null;
    if (Math.random() >= (D(this).chance ?? 0.3)) return null;
    const L = LOOK[spot.dest];
    e.tactic = { kind: 'carry', dest: spot.dest, target: spot.target, at: (this.exp.turnCount ?? 0) + 1 };
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 50, text: L.ready, color: L.color, size: 18, life: 1.8, rise: 6 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
    return { kind: 'carry', sub: L.sub };
  },

  /** 実行（tacticAct から）：その先まで運ぶ。着いたら、その先のしくみ */
  carryDestAct(e, tac) {
    if (tac.dest === 'fountain') return this.fountainCarry(e);
    const spot = this.carryDestSpots(tac.dest).sort((a, b) => chebyshev(a.target.x, a.target.y, tac.target.x, tac.target.y) - chebyshev(b.target.x, b.target.y, tac.target.x, tac.target.y))[0];
    if (!spot) return this.carryHero?.(e);
    const L = LOOK[tac.dest];
    this.speak(e, pick(L.lines));
    return this.carryHeroTo(e, spot.target, { label: tac.dest === 'horse' ? 'お仕置き部屋へ' : '魔女の大釜へ', color: L.color, arrive: () => (tac.dest === 'horse' ? this.horseRide(e, spot) : this.cauldronBrew(e, spot)) });
  },

  /** 主人公を抱えて、target まで運ぶ（1 マスずつ。女の子がそばについて歩く）。着いたら arrive */
  carryHeroTo(e, target, { label = '', color = '#ff9fd0', arrive = null } = {}) {
    const C = D(this);
    const ex = this.exp;
    const hero = ex.hero;
    const free = (x, y) => ex.walk(x, y) && (!ex.unitAt(x, y) || ex.unitAt(x, y) === hero);
    const dist = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), target.x, target.y);
    const at = (x, y) => dist[y * ex.map.w + x];
    const path = [];
    let cx = hero.tx;
    let cy = hero.ty;
    for (let i = 0; i < (C.steps ?? 10) && at(cx, cy) > 0; i++) {
      let best = null;
      for (const [dx, dy] of DIRS8) {
        const nx = cx + dx;
        const ny = cy + dy;
        const d = at(nx, ny);
        if (d < 0 || !free(nx, ny) || (nx === e.tx && ny === e.ty) || d >= at(cx, cy)) continue;
        if (!best || d < best.d) best = { x: nx, y: ny, d };
      }
      if (!best) break;
      path.push(best);
      cx = best.x;
      cy = best.y;
    }
    const step = C.stepSec ?? 0.28;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `抱え上げられて……${label}運ばれていく`, color, size: 22, life: 1.4 + step * path.length });
    this.emit('se', { id: 'carryLift', gain: 0.9 });
    const done = () => {
      if (this.defeated || this.bound) return;
      ex.refresh?.();
      if (chebyshev(hero.tx, hero.ty, target.x, target.y) <= 1) arrive?.();
    };
    if (!path.length) { done(); return 0; }
    ex.busyTotal = step * path.length + 0.2;
    ex.busySec = ex.busyTotal;
    path.forEach((p, i) => {
      this.later(step * i, () => {
        if (this.defeated || this.bound) return;
        const fx0 = hero.tx;
        const fy0 = hero.ty;
        hero.fromX = fx0;
        hero.fromY = fy0;
        hero.moveTo(p.x, p.y);
        hero.glide = { fx: fx0, fy: fy0, at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: step };
        if (ex.walk(fx0, fy0) && !ex.unitAt(fx0, fy0)) {
          const ex0 = e.tx;
          const ey0 = e.ty;
          e.fromX = ex0;
          e.fromY = ey0;
          e.moveTo(fx0, fy0);
          e.glide = { fx: ex0, fy: ey0, at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: step };
        }
        e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
        this.emit('se', { id: 'heelStep', tx: e.tx, ty: e.ty, gain: 0.8 });
        if (i === path.length - 1) this.later(0.15, done);
      });
    });
    return path.length;
  },

  // ---------------- お仕置き部屋の木馬 ----------------
  /** 木馬に乗せられる：turns ターン動けず、そのあいだ毎ターンこぼれ、我慢を削られる。すぐに、ハートの檻が降りる */
  horseRide(e, spot) {
    const C = D(this).horse ?? {};
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const turns = C.turns ?? 4;
    run.horseRide = { by: e.id, until: (this.exp.turnCount ?? 0) + turns };
    this.handleEvents(this.conditions.addStatus('pinned', turns), e, null);
    const T = this.B.tile.size;
    const hp = { x: spot.at.x * T + T / 2, y: spot.at.y * T + T / 2 };
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: hp, shapes: ['heart'], colors: ['#ff4fa3', '#ffffff'], count: 10, size: [4, 8], life: 0.4, arc: 30 });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 40, style: 'heart', color: '#ff4fa3', sub: '#ffd6ec', r: 100, life: 1.8, spin: 2 });
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.15 * k, x: hb.x, y: hb.y + 10, r: 80 + 50 * k, squash: 0.5, color: k % 2 ? '#ffffff' : '#ff4fa3', width: 5 - k, alpha: 0.9, life: 1.0 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 160, text: 'お仕置き部屋の木馬に、乗せられた――', color: '#ff4fa3', size: 32, life: 2.4, wobble: 0.04 });
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 120, text: `${turns} ターン降りられない（毎ターンこぼれる）……そして、ハートの檻が降りてくる`, color: '#ffd6ec', size: 18, life: 2.8 });
    this.emit('se', { id: 'leashTug', gain: 1 });
    this.emit('se', { id: 'hipBounce', delay: 0.3, gain: 0.9 });
    this.charmStrike?.(e, this.exp.units.includes(e) ? (e.speciesId === 'hoseOnee' ? 'foot' : 'hip') : 'hip', { beats: 3, gapSec: 0.6, size: 460, firstBeat: 0.4, power: 3, motion: 'grind', sound: false });
    this.later(0.9, () => { if (!this.defeated) this.trapCageStart?.({ ...FLOOR_TRAPS.heartCage, label: 'ハートの檻（お仕置き）' }); });
    this.emit('log', 'girlNote', { text: `${e.name}に、お仕置き部屋の木馬まで運ばれて乗せられた（${turns} ターン動けず、毎ターンこぼれる。ハートの檻が降りた）` });
  },

  /** 木馬の上（1 ターンごと。mansionTurn から）：揺らされて、こぼれる */
  horseTurn() {
    const run = this.save.currentRun;
    const r = run.horseRide;
    if (!r) return;
    if ((this.exp.turnCount ?? 0) > r.until || this.defeated) { run.horseRide = null; return; }
    const C = D(this).horse ?? {};
    const e = this.exp.units.find((u) => u.id === r.by && u.hp > 0) ?? null;
    this.spillFrom?.(e, C.spill ?? 1, { near: true, noCallout: true, label: '木馬に揺らされて、こぼれた', log: '木馬の上で揺らされて、経験値がこぼれた' });
    if (e) this.gimmickDrain?.(e, C.mpRate ?? 0.04, 'hip', '木馬', { quiet: true });
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 60, text: pick(['ぎっこん……♡', 'ばったん……♡', 'ゆさっ、ゆさっ♡']), color: '#ff4fa3', size: 18, life: 0.9, rise: 10 });
    this.emit('se', { id: 'hipBounce', gain: 0.7 });
    if (e && Math.random() < 0.4) this.speak(e, pick(['ほら、もっと揺れて♡', 'お仕置き、まだ終わらないよ？', 'こぼれてる、こぼれてる♡']));
  },

  // ---------------- 魔女の大釜 ----------------
  /** 大釜の湯気を浴びせられる：まず小さくされ、体が変わるくじを rolls 回続けて引かされ、最後にこぼれる */
  cauldronBrew(e, spot) {
    const C = D(this).cauldron ?? {};
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const T = this.B.tile.size;
    const cp = { x: spot.at.x * T + T / 2, y: spot.at.y * T + T / 2 };
    const turn = this.exp.turnCount ?? 0;
    run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, turn + (C.shrinkTurns ?? 6));
    this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
    this.fx({ type: 'beam', from: { x: cp.x, y: cp.y }, to: { x: cp.x, y: cp.y - 260 }, color: '#9b6bff', width: 24, life: 1.2 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['bubble', 'star', 'heart'], colors: ['#9b6bff', '#c9a6ff', '#ff9fd0'], count: 36, r0: 200, r1: 10, turns: 1.6, life: 1.4, size: [5, 11], glow: true });
    this.fx({ type: 'wash', color: '#9b6bff', alpha: 0.3, mode: 'edge', life: 2.2, inSec: 0.2 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 160, text: '魔女の大釜の湯気を、浴びせられた――', color: '#c9a6ff', size: 32, life: 2.4, wobble: 0.04 });
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 120, text: `小さくされて（${C.shrinkTurns ?? 6} ターン）……体が変わるくじを ${C.rolls ?? 3} 回`, color: '#e8d8ff', size: 18, life: 2.8 });
    this.emit('se', { id: 'slimePlant', gain: 0.9 });
    this.emit('se', { id: 'shrinkDown', delay: 0.4, gain: 1 });
    this.charmStrike?.(e, 'bust', { beats: C.rolls ?? 3, gapSec: 0.7, size: 460, firstBeat: 0.5, power: 3, motion: 'hypno', sound: false });
    for (let i = 0; i < (C.rolls ?? 3); i++) {
      this.later(0.6 + 0.7 * i, () => {
        if (this.defeated) return;
        run.runeReady = -1;   // 大釜のくじは、続けて引かされる
        this.mansionRune?.(hero.tx, hero.ty);
        this.fx({ type: 'burst', x: cp.x, y: cp.y - 30, shapes: ['bubble', 'star'], colors: ['#9b6bff', '#c9a6ff', '#ffffff'], count: 20, speed: [60, 160], size: [4, 9], life: 1.0, gravity: -80, glow: true });
      });
    }
    this.later(0.8 + 0.7 * (C.rolls ?? 3), () => {
      if (this.defeated) return;
      this.spillFrom?.(e, C.spill ?? 3, { piece: true, label: '大釜の湯気で、とろけて……こぼれた', log: '魔女の大釜の湯気で、経験値と技能がこぼれた' });
      if (this.exp.units.includes(e)) this.speak(e, pick(['あら、ずいぶん素直な体になったわね♡', 'お薬、効いてきた？ ……こんなに、こぼして', 'ちいさくて、かわいい♡']));
    });
    this.emit('log', 'girlNote', { text: `${e.name}に、魔女の大釜まで運ばれて、湯気を浴びせられた（小さくされ、体が変わるくじを ${C.rolls ?? 3} 回引かされ、こぼれた）` });
  }
};
