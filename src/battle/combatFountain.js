// File: src/battle/combatFountain.js
// Combat のメソッド群：捧げの泉（2026-12-01。数値は balance.fountain）
//   女の子に捧げるための泉。主人公にとっては、損しかない置き物（調べても、得るものは無い）
//   ・吸い寄せ：泉のまわり pull マスの雫（こぼれた経験値・能力のかたまり）は、毎ターン 1 マスずつ、ずるずると泉へ這っていく
//   ・捧げもの：雫が泉に入ると、その階にいる女の子みんなのスキルウェブが進む（経験値の雫は大きさぶん。能力・スキル・ノードは、もう戻らない）
//   ・泉のそば：となりに立つと、毎ターン雫が 1 つぶん泉へしたたる。泉の中に立つと、もっとこぼれ、我慢も削られる
//   ・蹴り飛ばし（combatSpite）：泉が届く所にあれば、女の子は雫を泉へ蹴りこむ
//   ・泉へ運ぶ（combatTactics の抱えて運ぶ）：主人公を運べる子は、予告のあと、主人公を泉まで運び、泉の中で思いっきり絞る（fountainSqueeze）
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';

const F = (c) => c.B.fountain ?? {};
const DIRS8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const LINES = {
  offer: ['泉が、またひとくち飲んだ♡', 'ほら、あなたの分……みんなのものになったよ', 'いい音♡ ……泉が、喜んでる'],
  carry: ['泉まで、連れてってあげる♡', 'あそこで、ぜーんぶ絞ってあげる♡ ……暴れないで？', '泉に、ご奉仕しよっか♡'],
  squeeze: ['ほら、泉に注いで♡ ……もっと、もっと', 'ぎゅーっ♡ ……一滴も、残さないで', 'あなたの全部、泉に捧げようね♡', 'みんなのために、出しきって？'],
  done: ['からっぽ♡ ……泉は、いっぱい', 'ごちそうさま♡ みんな、強くなっちゃった', 'また連れてきてあげるね♡']
};

export const fountainMethods = {
  /** この階の泉（無ければ null） */
  fountain() {
    return this.exp?.fountain ?? null;
  },

  /** 泉までの距離（無ければ Infinity） */
  fountainDist(x, y) {
    const f = this.fountain();
    return f ? chebyshev(x, y, f.x, f.y) : Infinity;
  },

  /** 泉の水面の、画面の座標 */
  fountainPoint() {
    const f = this.fountain();
    const T = this.B.tile.size;
    return f ? { x: f.x * T + T / 2, y: f.y * T + T / 2 } : null;
  },

  /**
   * 雫を泉に捧げる：床から消え、その階にいる女の子みんなのウェブが進む。
   *   経験値の雫は大きさぶん（offerPts × size）。能力・スキル・ノード・レアスキルは、もう戻らない（pieceMul・statMul 倍）
   *   delay：雫が泉へ飛びこむまでの秒（演出だけ）
   */
  fountainOffer(list, { delay = 0, quiet = false } = {}) {
    const f = this.fountain();
    const all = this.spills?.() ?? [];
    const take = (list ?? []).filter((s) => all.includes(s));
    if (!f || !take.length) return 0;
    const C = F(this);
    let mul = 0;
    for (const s of take) {
      all.splice(all.indexOf(s), 1);
      if (s.kind === 'exp' || s.kind === 'npc') mul += Math.max(1, s.size ?? 1);
      else {
        this.spillForget?.(s);   // もう戻らない
        mul += ['rp', 'mpMax', 'guard', 'resist'].includes(s.kind) ? C.statMul ?? 4 : C.pieceMul ?? 6;
        if (!quiet) this.emit('log', 'girlNote', { text: `「${s.name ?? 'こぼれたもの'}」が、泉に捧げられた（もう戻らない）` });
      }
    }
    f.offered = (f.offered ?? 0) + mul;
    const girls = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf);
    const pts = {};
    for (const [k, v] of Object.entries(C.offerPts ?? { charm: 1, cruel: 1, tease: 1 })) pts[k] = v * mul;
    const seen = new Set();
    for (const u of girls) {
      if (seen.has(u.speciesId)) continue;   // 同じ子が何人いても、その子のウェブは 1 回
      seen.add(u.speciesId);
      this.treeGain?.(u, pts, u);
    }
    // 演出：雫が泉へ飛びこみ、水面が揺れて、ハートがみんなへ流れていく
    const at = this.fountainPoint();
    const T = this.B.tile.size;
    for (const s of take) {
      const from = { x: s.x * T + T / 2, y: s.y * T + T / 2 };
      if (s.x !== f.x || s.y !== f.y) this.fx({ type: 'flow', delay, from, to: at, shapes: ['dot', 'bubble', 'heart'], colors: ['#ff7ab8', '#ffffff', '#ffd6ec'], count: 8, size: [3, 7], life: 0.4, arc: 50, glow: true });
    }
    this.later(delay + 0.35, () => {
      if (this.fountain() !== f) return;
      this.fx({ type: 'ring', x: at.x, y: at.y + 6, r: 30 + 4 * Math.min(8, mul), squash: 0.5, color: '#ff9fd0', width: 3, alpha: 0.85, life: 0.7 });
      this.fx({ type: 'burst', x: at.x, y: at.y - 6, shapes: ['bubble', 'heart', 'dot'], colors: ['#ffd6ec', '#ff7ab8', '#ffffff'], count: 8 + Math.min(16, 2 * mul), speed: [40, 120], size: [3, 7], life: 0.7, gravity: 160, glow: true });
      this.emit('se', { id: 'fountainOffer', tx: f.x, ty: f.y, gain: 0.7 + 0.05 * Math.min(6, mul) });
      for (const u of girls.slice(0, 6)) {
        if (!this.exp.map.isVisible?.(u.tx, u.ty)) continue;
        this.fx({ type: 'flow', delay: 0.15, from: at, to: { x: this.body(u).x, y: this.head(u).y + 10 }, shapes: ['heart'], colors: [this.theme(u).main, '#ffffff'], count: 5, size: [3, 6], life: 0.6, arc: 70, glow: true });
      }
      if (!quiet) {
        const sum = Object.values(pts).reduce((a, b) => a + b, 0);
        this.fx({ type: 'callout', x: at.x, y: at.y - 64, text: `泉に捧げられた……（女の子 ${seen.size} 人のウェブ +${Math.round(sum)}）`, color: '#ff9fd0', size: 16, life: 1.6, rise: 8 });
        const near = girls.filter((u) => this.exp.map.isVisible?.(u.tx, u.ty));
        if (near.length && Math.random() < 0.35) this.speak(pick(near), pick(LINES.offer));
      }
      this.exp.refresh?.();
    });
    if (!quiet) this.emit('log', 'girlNote', { text: `泉に、雫 ${take.length} つが捧げられた（この階の女の子 ${seen.size} 人のスキルウェブが進んだ）` });
    return mul;
  },

  /**
   * 1 ターンごと（planIntents から）：雫が泉へ這う・泉に入った雫を捧げる・そばにいる主人公から、したたる
   */
  fountainTurn() {
    const f = this.fountain();
    if (!f || this.defeated || this.solo) return;
    const C = F(this);
    const ex = this.exp;
    const list = this.spills?.() ?? [];
    // 吸い寄せ：泉のまわりの雫が、1 マス這う（太ももの間の雫など、持ち主のいる雫は動かない）
    const T = this.B.tile.size;
    let crawled = 0;
    for (const s of [...list]) {
      if (this.spillLocked?.(s)) continue;
      const d = chebyshev(s.x, s.y, f.x, f.y);
      if (d === 0 || d > (C.pull ?? 3)) continue;
      const sx = Math.sign(f.x - s.x);
      const sy = Math.sign(f.y - s.y);
      const tries = [[sx, sy], [sx, 0], [0, sy]].filter(([a, b]) => a || b);
      const step = tries.find(([a, b]) => ex.walk(s.x + a, s.y + b));
      if (!step) continue;
      const from = { x: s.x * T + T / 2, y: s.y * T + T / 2 };
      s.x += step[0];
      s.y += step[1];
      crawled += 1;
      if (ex.map.isVisible?.(s.x, s.y)) this.fx({ type: 'flow', from, to: { x: s.x * T + T / 2, y: s.y * T + T / 2 }, shapes: ['dot', 'bubble'], colors: ['#ff7ab8', '#ffd6ec'], count: 4, size: [2, 4], life: 0.35, arc: 0 });
    }
    if (crawled && ex.map.isVisible?.(f.x, f.y)) this.emit('se', { id: 'slimeCrawl', tx: f.x, ty: f.y, gain: 0.5 + 0.1 * Math.min(4, crawled) });
    // 泉の中の雫：捧げられる（主人公が泉の中に立っていれば、拾い戻すより先に、泉が飲む）
    const inside = list.filter((s) => s.x === f.x && s.y === f.y && !this.spillLocked?.(s));
    if (inside.length) this.fountainOffer(inside);
    // 泉のそばの主人公：したたる（拘束中・運ばれているあいだは、絞りのほうで）
    const hero = ex.hero;
    if (this.bound || f.squeezing) return;
    const d = chebyshev(hero.tx, hero.ty, f.x, f.y);
    if (d > 1) { f.warned = false; return; }
    const on = d === 0;
    const n = on ? C.onDrip ?? 2 : C.nearDrip ?? 1;
    const hb = this.body(hero);
    if (!f.warned) {
      f.warned = true;
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 96, text: on ? '泉に浸かってしまった……（こぼれた分は、泉が飲む）' : '泉のそばで、体からしたたる……（離れないと、泉に捧げてしまう）', color: '#ff9fd0', size: 17, life: 2.0 });
      this.emit('log', 'girlNote', { text: '捧げの泉：そばにいると、毎ターン経験値が泉へしたたる。泉の中に立つと、もっとこぼれて、我慢も削られる（主人公には、損しかない）' });
    }
    this.fountainDrain(null, n, { quiet: true });
    if (on && (C.onMpRate ?? 0) > 0) {
      const owner = ex.units.find((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf);
      if (owner) this.gimmickDrain?.(owner, C.onMpRate, 'all', '泉に浸かった', { quiet: true });
    }
    this.emit('se', { id: 'fountainDrip', gain: on ? 0.9 : 0.6 });
  },

  /**
   * 主人公から n つぶんこぼし、こぼれた雫を、そのまま泉へ（能力の雫も）。stat：能力も、ひとかたまり絞り出す
   * @returns {number} 捧げた重さ
   */
  fountainDrain(e, n, { quiet = true, stat = false, delay = 0.45 } = {}) {
    if (!this.fountain()) return 0;
    const before = new Set(this.spills?.() ?? []);
    this.spillFrom?.(e, n, { near: true, quiet, label: '泉に、絞り出された', log: '泉に、経験値を絞り出された' });
    if (stat) this.fountainStatDrop();
    const made = (this.spills?.() ?? []).filter((s) => !before.has(s));
    return this.fountainOffer(made, { delay, quiet: true });
  },

  /** 能力を、ひとかたまり床へ（泉の絞り）。残りがいちばん多い能力から（squeeze.stat の量） */
  fountainStatDrop() {
    const S = F(this).squeeze?.stat;
    const list = (this.harvestInspect?.() ?? []).filter((x) => ['rp', 'mpMax', 'guard', 'resist'].includes(x.kind));
    const x = list[0];
    if (!x || !S) return null;
    const amt = this.harvestAmount?.(x.kind, x.attr, S) ?? 0;
    return amt > 0 ? this.spillStatDrop?.(x.kind, x.attr, amt, { quiet: true, near: true }) : null;
  },

  // ---------------- 泉へ運ぶ（抱えて運ぶ の泉版） ----------------
  /** 運べる子か（抱えて運ぶ子・泉の運び手） */
  fountainCarrier(e) {
    return Boolean(this.B.girlTactics?.carry?.species?.includes(e?.speciesId) || F(this).carriers?.includes(e?.speciesId));
  },

  /** 予告（tacticIntent から）：となりにいて、泉が遠すぎない */
  fountainCarryIntent(e, dist) {
    const f = this.fountain();
    const C = F(this);
    if (!f || f.squeezing || dist > 1 || !this.fountainCarrier(e)) return null;
    const d = this.fountainDist(this.exp.hero.tx, this.exp.hero.ty);
    if (d < 1 || d > (C.seek ?? 10) || Math.random() >= (C.carryChance ?? 0.3)) return null;
    e.tactic = { kind: 'carry', fountain: true, at: (this.exp.turnCount ?? 0) + 1 };
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 50, text: '「泉まで、連れてってあげる♡」抱え上げる構え', color: this.theme(e).main, size: 18, life: 1.8, rise: 6 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
    return { kind: 'carry', sub: '次の番、抱えて泉まで運ばれ、泉の中で絞られる（経験値も能力も、女の子みんなのものに）' };
  },

  /** 主人公を抱えて、泉の中まで運ぶ。着いたら、絞る */
  fountainCarry(e) {
    const f = this.fountain();
    const C = F(this);
    const ex = this.exp;
    const hero = ex.hero;
    if (!f) return 0;
    const free = (x, y) => ex.walk(x, y) && (!ex.unitAt(x, y) || ex.unitAt(x, y) === hero);
    const dist = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), f.x, f.y);
    const at = (x, y) => dist[y * ex.map.w + x];
    const path = [];
    let cx = hero.tx;
    let cy = hero.ty;
    for (let i = 0; i < (C.steps ?? 8) && at(cx, cy) > 0; i++) {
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
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: '抱え上げられて……泉へ運ばれていく', color: this.theme(e).main, size: 22, life: 1.4 + step * path.length });
    this.emit('se', { id: 'carryLift', gain: 0.9 });
    this.speak(e, pick(LINES.carry));
    const arrive = () => {
      if (this.defeated || this.bound) return;
      ex.refresh?.();
      if (chebyshev(hero.tx, hero.ty, f.x, f.y) <= 1) this.fountainSqueeze(e);
    };
    if (!path.length) { arrive(); return 0; }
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
        if (ex.walk(fx0, fy0) && !ex.unitAt(fx0, fy0)) {   // 女の子は、そばについて歩く
          const ex0 = e.tx;
          const ey0 = e.ty;
          e.fromX = ex0;
          e.fromY = ey0;
          e.moveTo(fx0, fy0);
          e.glide = { fx: ex0, fy: ey0, at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: step };
        }
        e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
        this.emit('se', { id: 'heelStep', tx: e.tx, ty: e.ty, gain: 0.8 });
        if (i === path.length - 1) this.later(0.15, arrive);
      });
    });
    return path.length;
  },

  /**
   * 泉の絞り（運ばれてきた／泉の運び手の技）：泉の中で、何度も絞られる。こぼれたものは、ぜんぶ泉へ。
   *   拍ごとに：経験値 drops つぶん（そのまま泉へ）・我慢を mpRate。最後の拍で、能力もひとかたまり
   */
  fountainSqueeze(e) {
    const f = this.fountain();
    const S = F(this).squeeze ?? {};
    if (!f || f.squeezing || this.defeated) return;
    const ex = this.exp;
    const hero = ex.hero;
    const pulses = S.pulses ?? 4;
    const gap = S.gap ?? 0.55;
    f.squeezing = true;
    this.later(0.6 + gap * pulses, () => { f.squeezing = false; });   // 途中で終わっても（倒した・果てた）、戻す
    ex.busyTotal = pulses * gap + 0.8;
    ex.busySec = ex.busyTotal;
    const hb = this.body(hero);
    const at = this.fountainPoint();
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: '泉の中で……絞られる', color: '#ff4fa3', size: 26, life: 1.6 + pulses * gap, wobble: 0.06 });
    this.fx({ type: 'ring', x: at.x, y: at.y + 6, r: 70, squash: 0.5, color: '#ff4fa3', width: 4, alpha: 0.9, life: 0.9 });
    this.emit('se', { id: 'fountainPlunge', gain: 1 });
    this.emit('anim', { unit: e, tag: 'skill_signature' });
    this.emit('log', 'girlNote', { text: `${e.name}に泉まで運ばれ、泉の中で絞られた（こぼれた経験値も能力も、ぜんぶ泉へ。女の子みんなのウェブが進む）` });
    let total = 0;
    for (let i = 0; i < pulses; i++) {
      this.later(0.4 + gap * i, () => {
        if (this.defeated || !ex.units.includes(e)) return;
        const last = i === pulses - 1;
        this.emit('anim', { unit: hero, tag: 'hit' });
        this.emit('se', { id: 'fountainSqueeze', gain: 0.8 + 0.1 * i, params: { progress: i / Math.max(1, pulses - 1) } });
        this.fx({ type: 'burst', x: at.x, y: at.y - 10, shapes: ['bubble', 'heart', 'drop'], colors: ['#ff7ab8', '#ffffff', '#ffd6ec'], count: 10 + 3 * i, speed: [60, 150], size: [3, 7], life: 0.6, gravity: 260, glow: true });
        total += this.fountainDrain(e, S.drops ?? 2, { quiet: true, stat: last, delay: 0.3 });
        if ((S.mpRate ?? 0) > 0) this.gimmickDrain?.(e, S.mpRate, 'all', '泉の絞り', { quiet: true });
        if (i % 2 === 0) this.speak(e, pick(LINES.squeeze));
        if (last) {
          this.later(0.6, () => {
            if (ex.units.includes(e)) this.speak(e, pick(LINES.done));
            this.fx({ type: 'callout', x: at.x, y: at.y - 90, text: `泉が、満ちていく……（捧げもの ${Math.round(total)}）`, color: '#ff9fd0', size: 20, life: 2.0 });
            ex.refresh?.();
          });
        }
      });
    }
  }
};
