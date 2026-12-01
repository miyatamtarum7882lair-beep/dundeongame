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

  /**
   * 主人公から target までの、歩いた道のり（運ぶときと同じ数え方）。届かなければ Infinity
   *   2026-12-01：選ぶときは直線距離、運ぶときは道なりだったので、壁を回りこむと歩数が足りず、途中で降ろされて何も起きなかった
   */
  carryWalkDist(target) {
    const ex = this.exp;
    const hero = ex.hero;
    const dist = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), target.x, target.y);
    const d = dist[hero.ty * ex.map.w + hero.tx];
    return d >= 0 ? d : Infinity;
  },

  /** その子が運ぶ先（好きな行き先があれば、それ。無ければ、その階にある先からくじ）。運べる歩数（steps）で着ける先だけ */
  carryDestFor(e) {
    const C = D(this);
    const hero = this.exp.hero;
    const all = ['fountain', 'horse', 'cauldron'].flatMap((d) => this.carryDestSpots(d));
    const near = all.filter((s) => { const d = chebyshev(s.target.x, s.target.y, hero.tx, hero.ty); return d >= 1 && d <= (C.seek ?? Infinity) && this.carryWalkDist(s.target) <= (C.steps ?? Infinity) + 1; });   // 2026-12-01：距離の上限は無し（道のつながった先なら、どこへでも）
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
    for (let i = 0; i < (C.steps ?? Infinity) && at(cx, cy) > 0; i++) {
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
    const step = Math.min(C.stepSec ?? 0.28, (C.maxSec ?? 4) / Math.max(1, path.length));
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `抱え上げられて……${label}運ばれていく`, color, size: 22, life: 1.4 + step * path.length });
    this.emit('se', { id: 'carryLift', gain: 0.9 });
    const done = () => {
      if (this.defeated || this.bound) return;
      // 2026-12-01：途中で、ついて歩けなかった（主人公のいたマスがふさがっていた）なら、主人公のとなりへ寄せる
      if (ex.units.includes(e) && chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) {
        const c = DIRS8.map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy })).filter((q) => ex.walk(q.x, q.y) && !ex.unitAt(q.x, q.y))
          .sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];
        if (c) { e.moveTo(c.x, c.y); e.fromX = c.x; e.fromY = c.y; }
      }
      if (ex.units.includes(e)) e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
      ex.refresh?.();
      if (chebyshev(hero.tx, hero.ty, target.x, target.y) <= 1) arrive?.();
    };
    if (!path.length) { done(); return 0; }
    ex.holdBusy(step * path.length + 0.2);
    path.forEach((p, i) => {
      this.later(step * i, () => {
        if (this.defeated || this.bound) return;
        const fx0 = hero.tx;
        const fy0 = hero.ty;
        hero.fromX = p.x;   // 見た目は glide で（終わったら、いまのマスに留まる）
        hero.fromY = p.y;
        hero.moveTo(p.x, p.y);
        hero.glide = { fx: fx0, fy: fy0, at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: step };
        if (ex.walk(fx0, fy0) && !ex.unitAt(fx0, fy0)) {
          const ex0 = e.tx;
          const ey0 = e.ty;
          e.fromX = fx0;
          e.fromY = fy0;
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
  /**
   * 大釜に浸けられる（2026-12-01 に作り直し。前は床の魔法陣のくじを流用していた）
   *   ①ぽちゃん：大釜に浸けられ、泡が立ちのぼりつづける
   *   ②材料：魔女がかき混ぜながら、材料をひとつずつ入れる（rolls 回。同じ材料は続けない）。材料の色の湯気が主人公にかかり、体が変わる
   *   ③できあがり：湯気がはじけ、とろけて、こぼれる。場面のあいだ、主人公は動けない
   */
  cauldronBrew(e, spot) {
    const C = D(this).cauldron ?? {};
    const run = this.save.currentRun;
    const ex = this.exp;
    const hero = ex.hero;
    const T = this.B.tile.size;
    const cp = { x: spot.at.x * T + T / 2, y: spot.at.y * T + T / 2 };
    const turn = ex.turnCount ?? 0;
    const rolls = C.rolls ?? 3;
    const gap = C.gapSec ?? 1.1;
    const total = 1.0 + gap * rolls + 1.2;
    const alive = () => !this.defeated && ex.units.includes(e);
    const say = (list) => { if (alive()) this.speak(e, pick(list)); };
    const hb = () => this.body(hero);
    const hy = () => this.head(hero).y;
    run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, turn + (C.shrinkTurns ?? 6));
    this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
    ex.holdBusy(total);   // 場面のあいだは、動けない（みんなを、いまのマスに留めて）
    // ①ぽちゃん
    this.fx({ type: 'ring', x: cp.x, y: cp.y - 10, r: 70, squash: 0.45, color: '#c9a6ff', width: 5, alpha: 0.9, life: 0.6 });
    this.fx({ type: 'burst', x: cp.x, y: cp.y - 20, shapes: ['bubble', 'dot'], colors: ['#9b6bff', '#c9a6ff', '#ffffff'], count: 26, speed: [80, 200], size: [4, 9], life: 0.8, gravity: 240 });
    this.fx({ type: 'callout', x: hb().x, y: hy() - 150, text: 'ぽちゃん……魔女の大釜に、浸けられた', color: '#c9a6ff', size: 28, life: 2.2, wobble: 0.04 });
    this.fx({ type: 'callout', delay: 0.45, x: hb().x, y: hy() - 116, text: `材料を ${rolls} つ入れられて、体を変えられる（小さくされて ${C.shrinkTurns ?? 6} ターン）`, color: '#e8d8ff', size: 16, life: 2.6 });
    this.emit('se', { id: 'slimePlant', gain: 0.9 });
    this.emit('se', { id: 'shrinkDown', delay: 0.4, gain: 0.9 });
    this.later(0.3, () => say(['はい、肩までつかって♡', 'あったかいでしょう？ ……お薬のお風呂よ', 'じっとしてて。……煮えるまで♡']));
    // 泡が、ずっと立ちのぼる（ぐつぐつ）
    for (let k = 0; k * 0.3 < total; k++) {
      this.later(0.2 + 0.3 * k, () => {
        if (this.defeated) return;
        this.fx({ type: 'burst', x: cp.x + (Math.random() - 0.5) * 30, y: cp.y - 24, shapes: ['bubble', 'heart'], colors: ['#9b6bff', '#c9a6ff', '#ff9fd0'], count: 4, speed: [20, 60], size: [3, 7], life: 1.1, gravity: -90 });
      });
    }
    // ②材料
    const ING = [
      { name: 'ちいさくなる茸', color: '#ffb36b', text: 'ちぢんでいく……', fn: () => { run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, turn + (C.shrinkTurns ?? 6) + 2); } },
      { name: '惚れ薬', color: '#ff4fa3', text: 'くらっ……彼女から、目が離せない', fn: () => this.handleEvents(this.conditions.addStatus('charmed', 1), e, null) },
      { name: '弱点の見える露', color: '#ff3fa0', text: '弱いところが、透けて見える……', fn: () => this.handleEvents(this.conditions.addStatus('weakExposed', 4), e, null) },
      { name: '我慢ほどきの粉', color: '#c9a6ff', text: '我慢が、ほどけていく……', fn: () => this.handleEvents(this.conditions.addStatus('manaLeak', 4), e, null) },
      { name: 'とろける花蜜', color: '#ffd36b', text: '経験値が、とろとろに濃くなる……', fn: () => this.addDensity?.(C.density ?? 80, { full: true }) }
    ].sort(() => Math.random() - 0.5);
    for (let i = 0; i < rolls; i++) {
      const g = ING[i % ING.length];
      this.later(1.0 + gap * i, () => {
        if (this.defeated) return;
        // かき混ぜる
        this.fx({ type: 'swirl', x: cp.x, y: cp.y - 16, shapes: ['bubble', 'star'], colors: [g.color, '#ffffff', '#9b6bff'], count: 18, r0: 60, r1: 14, turns: 1.2, life: 0.8, size: [3, 7], glow: true });
        this.fx({ type: 'callout', x: cp.x, y: cp.y - 70, text: `「${g.name}」をひとつまみ`, color: g.color, size: 17, life: 1.3, rise: 10 });
        this.emit('se', { id: 'slimeCrawl', gain: 0.6 });
        // 湯気が、主人公へ
        this.later(0.35, () => {
          if (this.defeated) return;
          const h = hb();
          this.fx({ type: 'flow', from: { x: cp.x, y: cp.y - 30 }, to: { x: h.x, y: h.y - 30 }, shapes: ['bubble', 'heart'], colors: [g.color, '#ffffff'], count: 14, size: [4, 9], life: 0.5, arc: 50, glow: true });
          this.fx({ type: 'burst', delay: 0.4, x: h.x, y: h.y - 30, shapes: ['heart', 'bubble'], colors: [g.color, '#ffd6ec', '#ffffff'], count: 16, speed: [40, 120], size: [3, 8], life: 0.8, gravity: -50 });
          this.fx({ type: 'callout', delay: 0.4, x: h.x, y: hy() - 96 - 22 * (i % 2), text: g.text, color: g.color, size: 19, life: 1.4, wobble: 0.05 });
          this.emit('se', { id: 'shrinkDown', delay: 0.4, gain: 0.6 });
          this.later(0.4, () => { if (!this.defeated) g.fn(); });
        });
        if (i === 0) this.later(0.5, () => say(['まずは、これ♡', 'ひとつめ……どこが変わるかしら♡']));
        else if (i === rolls - 1) this.later(0.5, () => say(['仕上げに、これ♡', '最後のひとつまみ……♡']));
      });
    }
    // ③できあがり
    this.later(1.0 + gap * rolls + 0.3, () => {
      if (this.defeated) return;
      const h = hb();
      this.fx({ type: 'burst', x: cp.x, y: cp.y - 30, shapes: ['bubble', 'heart', 'star'], colors: ['#9b6bff', '#ff9fd0', '#ffffff'], count: 40, speed: [100, 260], size: [4, 11], life: 1.1, gravity: -60, glow: true });
      this.fx({ type: 'wash', color: '#9b6bff', alpha: 0.22, mode: 'edge', life: 1.6, inSec: 0.15 });
      this.fx({ type: 'callout', x: h.x, y: hy() - 150, text: 'ぐつぐつ……できあがり♡', color: '#ff9fd0', size: 30, life: 2.0, wobble: 0.05 });
      this.emit('se', { id: 'heartBurst', gain: 0.9 });
      this.spillFrom?.(e, C.spill ?? 3, { piece: true, label: '大釜で、とろけて……こぼれた', log: '魔女の大釜で煮られて、経験値と技能がこぼれた' });
      this.later(0.5, () => say(['あら、ずいぶん素直な体になったわね♡', 'よく煮えました♡ ……こんなに、こぼして', 'ちいさくて、とろとろ。……かわいい♡']));
    });
    this.emit('log', 'girlNote', { text: `${e.name}に、魔女の大釜まで運ばれて、浸けられた（小さくされ、材料を ${rolls} つ入れられて体を変えられ、こぼれた）` });
  }
};
