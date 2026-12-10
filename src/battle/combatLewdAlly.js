// File: src/battle/combatLewdAlly.js
// Combat のメソッド群：淫魔のおねえさん（2026-12-09。data/lewdAlly.js・数値は balance.lewdAlly）
//   冒険者のしくみ（kind 'adventurer'・adv.lewdAlly）で、主人公のそばについて歩く。女の子には狙われない（あちら側だから）。
//   戦いでは助けない。every ターンごとに、ひとつ誘惑する：
//     ・胸を当てる（となりにいるとき）：我慢が削れる・甘い濃さ。ただし自分では果てさせない（我慢を minMpPct までしか削らない＝生殺し）
//     ・耳元でささやく：我慢が削れる・ぼうっとする
//     ・女の子と組む（女の子が近いとき）：弱点を教える（その子の吸う量）・呼び寄せる・羽交い締め（動けない）
//     ・捕まったとき：後ろから押さえる（もがいた分が抜ける・あきらめに傾く・締めつけ）
//   誘惑するたびに、おねえさんのウェブ（data/lewdAlly.js）に点が入り、冒険をまたいで育つ（育つほど、連れていく損が大きい）
import { chebyshev } from '../dungeon/gridMath.js';
import { LEWD_ALLY, LEWD_ALLY_ID, LEWD_ALLY_LINES, lewdAllyAvailable, lewdAllyState, lewdWebAdd, lewdWebFx } from '../data/lewdAlly.js';

const LB = (c) => c.B.lewdAlly ?? {};
const pick = (a) => a?.[Math.floor(Math.random() * a.length)];

export const lewdAllyMethods = {
  /** この冒険に、ついてきているか */
  lewdAllyRun() {
    const s = this.save.currentRun?.lewdAlly;
    return s?.status === 'ACTIVE' ? s : null;
  },

  /** 階にいる、おねえさん */
  lewdAllyUnit() {
    return this.exp?.units?.find((u) => u.kind === 'adventurer' && u.adv?.lewdAlly) ?? null;
  },

  /** ウェブで開いた効果 */
  lewdFx() {
    return lewdWebFx(this.p, this.B);
  },

  lewdSay(a, key) {
    const line = pick(LEWD_ALLY_LINES[key]);
    if (line && a) this.speak(a, line, { bubble: this.exp.map.isVisible(a.tx, a.ty) });
    return line;
  },

  // ================= 冒険の始まり・階の始まり・終わり =================
  /** 冒険に入る（main.enterStage）：連れていくなら、ついてくる */
  lewdAllyStartRun() {
    const run = this.save.currentRun;
    run.lewdAlly = null;
    const p = this.p;
    if (!lewdAllyAvailable(p)) return false;
    const s = lewdAllyState(p);
    if (!s.join) return false;
    run.lewdAlly = { status: 'ACTIVE', t: 0 };
    s.runs += 1;
    return true;
  },

  /** 階の始まり（exploration.startFloor）：主人公のとなりに出る */
  lewdAllyFloorStart() {
    const ex = this.exp;
    if (!this.lewdAllyRun() || ex.base || ex.arena || !ex.hero) return null;
    const spot = ex.freeNear(ex.hero.tx, ex.hero.ty);
    if (!spot || (spot.x === ex.hero.tx && spot.y === ex.hero.ty)) return null;
    const a = this.lewdAllySpawn(spot.x, spot.y);
    if (a && Math.random() < 0.6) this.later(0.9, () => { if (ex.units.includes(a)) this.lewdSay(a, 'floor'); });
    return a;
  },

  lewdAllySpawn(x, y) {
    const def = { id: LEWD_ALLY_ID, name: LEWD_ALLY.name, sex: 'girl', rank: 'companion', vigor: 1, lewdAlly: true };
    const a = this.exp.spawnAdventurer(def, x, y);
    if (!a) return null;
    a.spriteId = LEWD_ALLY.spriteId;
    a.color = LEWD_ALLY.color;
    a.adv.lewdAlly = true;
    a.adv.met = true;
    a.setDir?.(0, 1);
    return a;
  },

  /** 冒険の終わり（拠点に戻る）。戻り値：ついてきていたか */
  lewdAllySettle() {
    const run = this.save.currentRun;
    const went = Boolean(run?.lewdAlly);
    if (run) run.lewdAlly = null;
    this.lewdBoundSeen = null;
    return went;
  },

  // ================= 番ごと（exploration.adventurersAct） =================
  lewdAllyTurn(a, skip = null) {
    const ex = this.exp;
    const hero = ex.hero;
    const s = this.lewdAllyRun();
    if (!s || !hero) return;
    const L = LB(this);
    const fx = this.lewdFx();
    const turn = ex.turnCount ?? 0;
    s.t = (s.t ?? 0) + 1;
    const every = Math.max(1, (L.every ?? 4) - fx.everyCut);
    const d = chebyshev(a.tx, a.ty, hero.tx, hero.ty);
    const C = L.collude ?? {};
    const girls = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.hiding && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (C.range ?? 5) && ex.map.isVisible(u.tx, u.ty))
      .sort((p, q) => chebyshev(p.tx, p.ty, hero.tx, hero.ty) - chebyshev(q.tx, q.ty, hero.tx, hero.ty));
    if (s.t >= every && this.lewdCanTease()) {
      let branch = null;
      if ((girls.length || fx.lure) && Math.random() < (C.chance ?? 0.55)) branch = this.lewdCollude(a, girls, fx);   // 呼び寄せ（ウェブ）は、近くに子がいないときこそ
      if (!branch && d <= 1) branch = this.lewdPress(a, girls, fx);
      if (!branch && d <= (L.whisper?.range ?? 2)) branch = this.lewdWhisper(a, girls, fx);
      if (branch) {
        s.t = 0;
        this.lewdWebPoint(a, { [branch]: 1 });
        if (d <= 1 || a === skip) return;   // 誘惑した番は、その場（離れていたら、寄ってくる）
      }
    }
    if (a === skip) return;   // 主人公と入れ替わった
    if (d > 1) { ex.stepTowardUnit(a, hero); return; }
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    if (Math.random() < 0.12 && turn - (s.idleTurn ?? -99) >= 8) { s.idleTurn = turn; this.lewdSay(a, 'idle'); }
  },

  /** 誘惑できるときか（主人公が捕まっている・果てている・シーンの最中・負けた は、しない） */
  lewdCanTease() {
    return !this.defeated && !this.bound && !this.solo && !this.encore && !this.climax?.isClimax?.() && !this.exp.defeatSeq;
  },

  /**
   * 我慢を削る（吸わない。消えるだけ）。自分では果てさせない：minMpPct までしか削らない（生殺し）
   *   戻り値 { mp, edge }：edge は、ぎりぎりで止めた（もっと削れたのに止めた・もう削れない）
   */
  lewdErode(amount, { delay = 0.4 } = {}) {
    const hs = this.hs;
    const floor = Math.max(1, Math.round(hs.maxMp * (LB(this).minMpPct ?? 0.02)));
    const want = Math.max(0, Math.round(amount));
    const room = Math.max(0, hs.mp - floor);
    const mp = Math.min(want, room);
    const hero = this.exp.hero;
    if (mp > 0) {
      hs.mp -= mp;
      const hb = this.body(hero);
      this.fx({ type: 'damage', delay, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${mp}`, style: 'mp' });
      this.emit('drainPulse', { strength: 0.35 });
    }
    return { mp, edge: want > room };
  },

  /** 胸を当てる（わざとらしく）。戻り値：ウェブの枝 */
  lewdPress(a, girls, fx) {
    const L = LB(this);
    const P = L.press ?? {};
    const hero = this.exp.hero;
    const hs = this.hs;
    const sandwich = Boolean(fx.sandwich && girls.some((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1));
    const mul = (fx.pressMul ?? 1) * (fx.allMul ?? 1) * (sandwich ? L.sandwichMul ?? 1.5 : 1);
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.emit('anim', { unit: a, tag: 'skinship' });
    const ab = this.body(a);
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'burst', x: (ab.x + hb.x) / 2, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: [LEWD_ALLY.ring, LEWD_ALLY.glow, '#ffffff'], count: 14, speed: [30, 90], size: [4, 8], life: 0.9, gravity: -30, glow: true });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 96, text: sandwich ? '（前と後ろから、やわらかいのが……♡）' : '（むにゅ……っ♡ 腕に、やわらかいのが……）', color: LEWD_ALLY.color, size: 18, life: 1.6, rise: 8 });
    this.emit('se', { id: 'muchiPress', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.emit('charmGlimpse', { speciesId: LEWD_ALLY_ID, attr: 'bust', kind: 'glimpse', tx: a.tx, ty: a.ty });
    const r = this.lewdErode(hs.maxMp * (P.mpPct ?? 0.05) * mul);
    if (P.density) this.addDensity?.(P.density * (fx.pressDensity ?? 1));
    if (fx.edgeLock && hs.mp <= hs.maxMp * 0.3) this.handleEvents?.(this.conditions.addStatus('gazeLocked', 2), null, null);
    this.later(0.35, () => { if (this.exp.units.includes(a)) this.lewdSay(a, r.edge ? 'pressEdge' : 'press'); });
    this.emit('log', 'girlNote', { text: `${LEWD_ALLY.name}が、わざとらしく胸を当ててきた${sandwich ? '（女の子と、はさみ撃ち）' : ''}（我慢 -${r.mp}${r.edge ? '・ぎりぎりで止められた' : ''}）` });
    return 'cling';
  },

  /** 耳元でささやく */
  lewdWhisper(a, girls, fx) {
    const L = LB(this);
    const W = L.whisper ?? {};
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.fx({ type: 'flow', from: this.head(a), to: { x: hb.x, y: hy - 4 }, shapes: ['heartLine', 'dot'], colors: [LEWD_ALLY.ring, LEWD_ALLY.glow], count: 10, life: 0.6, spanSec: 0.4, arc: 20, size: [3, 6], glow: true });
    this.emit('se', { id: 'whisperPosho', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
    this.emit('charmGlimpse', { speciesId: LEWD_ALLY_ID, attr: 'mouth', kind: 'glimpse', tx: a.tx, ty: a.ty });
    const r = this.lewdErode(this.hs.maxMp * (W.mpPct ?? 0.03) * (fx.whisperMul ?? 1) * (fx.allMul ?? 1));
    const turns = (W.temptTurns ?? 1) + (fx.temptAdd ?? 0);
    if (turns > 0) this.handleEvents?.(this.conditions.addStatus('tempted', turns), null, null);
    const voice = fx.voice && Math.random() < 0.5;
    this.later(0.2, () => { if (this.exp.units.includes(a)) this.lewdSay(a, voice ? 'voice' : 'whisper'); });
    if (voice) this.addDensity?.((L.press?.density ?? 6));
    let told = null;
    if (fx.tellWeak && girls.length) {
      told = girls[0];
      told.girlBoost = (told.girlBoost ?? 1) * (L.collude?.boostMul ?? 1.1);
      const tb = this.body(told);
      this.fx({ type: 'flow', delay: 0.5, from: this.head(a), to: { x: tb.x, y: tb.y - 30 }, shapes: ['heart'], colors: [LEWD_ALLY.ring, '#ffffff'], count: 8, life: 0.5, arc: 30, size: [4, 7], glow: true });
    }
    this.emit('log', 'girlNote', { text: `${LEWD_ALLY.name}が、耳元でささやいてくる（我慢 -${r.mp}・ぼうっとする ${turns} ターン${told ? `・${told.name}に弱点を教えた` : ''}）` });
    return 'whisper';
  },

  /** 女の子と組む：羽交い締め・呼び寄せ・弱点を教える。戻り値：ウェブの枝（何もしなければ null） */
  lewdCollude(a, girls, fx) {
    const ex = this.exp;
    const hero = ex.hero;
    const L = LB(this);
    const C = L.collude ?? {};
    const near = girls[0];
    const dHero = chebyshev(a.tx, a.ty, hero.tx, hero.ty);
    const nearD = near ? chebyshev(near.tx, near.ty, hero.tx, hero.ty) : 99;
    const ab = this.body(a);
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    // 羽交い締め：女の子がすぐそば・自分は主人公のとなり
    if (fx.hold && near && nearD <= 2 && dHero <= 1) {
      this.emit('anim', { unit: a, tag: 'skinship' });
      this.handleEvents?.(this.conditions.addStatus('pinned', C.holdTurns ?? 1), near, null);
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 48, squash: 0.55, color: LEWD_ALLY.ring, width: 5, alpha: 0.9, life: 0.7 });
      this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 100, text: '（うしろから、ぎゅっと……動けない……）', color: LEWD_ALLY.color, size: 18, life: 1.6, rise: 8 });
      this.emit('se', { id: 'squeezeHug', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
      this.later(0.3, () => { if (ex.units.includes(a)) this.lewdSay(a, 'hold'); });
      this.emit('log', 'girlNote', { text: `${LEWD_ALLY.name}に、後ろから羽交い締めにされた（${C.holdTurns ?? 1} ターン動けない。${near.name}が来る）` });
      return 'collude';
    }
    // 呼び寄せ：近くに女の子がいないとき、離れた子を呼ぶ
    if (fx.lure && nearD > 2) {
      const far = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.dormant && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 12);
      if (far.length) {
        for (const u of far) { u.lured = true; if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) ex.stepTowardUnit(u, hero); }
        this.fx({ type: 'ring', x: ab.x, y: ab.y - 30, r: 120, color: LEWD_ALLY.ring, width: 4, alpha: 0.7, life: 1.0 });
        this.emit('se', { id: 'insultGiggle', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
        this.lewdSay(a, 'lure');
        this.emit('log', 'girlNote', { text: `${LEWD_ALLY.name}が、大きな声で女の子たちを呼び寄せた（${far.length} 人が寄ってくる）` });
        return 'collude';
      }
    }
    // 弱点を教える：いちばん近い子が、強くなる・次は見せつけてくる
    if (!near) return null;
    near.girlBoost = (near.girlBoost ?? 1) * (C.boostMul ?? 1.1);
    this.showOffPriority = true;
    const nb = this.body(near);
    this.fx({ type: 'flow', from: this.head(a), to: { x: nb.x, y: nb.y - 30 }, shapes: ['heart', 'heartLine'], colors: [LEWD_ALLY.ring, '#ffffff'], count: 12, life: 0.6, arc: 36, size: [4, 8], glow: true });
    this.emit('se', { id: 'insultGiggle', tx: a.tx, ty: a.ty, gain: 0.7, ally: true });
    this.lewdSay(a, 'collude');
    this.emit('log', 'girlNote', { text: `${LEWD_ALLY.name}が、${near.name}に勇者くんの弱いところを教えた（${near.name}の吸う量 ×${(C.boostMul ?? 1.1).toFixed(2)}・次は見せつけてくる）` });
    return 'collude';
  },

  /** 誘惑したぶん、ウェブに点。新しい段が開いたら知らせる */
  lewdWebPoint(a, points) {
    const p = this.p;
    lewdAllyState(p).teases += 1;
    const opened = lewdWebAdd(p, points, this.B);
    if (!opened.length) return opened;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    for (const [i, x] of opened.entries()) {
      this.fx({ type: 'callout', delay: 1.0 + i * 0.8, x: hb.x, y: this.head(hero).y - 140, text: `♥ ${LEWD_ALLY.name}のウェブ：「${x.node.name}」 ♥`, color: LEWD_ALLY.ring, size: 20, life: 2.2, wobble: 0.04 });
      this.emit('log', 'girlNote', { text: `${LEWD_ALLY.name}のウェブが育った：「${x.node.name}」（${x.node.desc}）` });
    }
    if (a && this.exp.units.includes(a)) this.later(1.4, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'webGrow'); });
    this.emit('persist');
    return opened;
  },

  // ================= リアルタイム（adventurerUpdate のおわり） =================
  /** 主人公が捕まった：後ろから押さえる（1 回の拘束に 1 度）。果てた：見ていて、からかう */
  lewdAllyTick() {
    const s = this.lewdAllyRun();
    if (!s) return;
    const a = this.lewdAllyUnit();
    if (!a) return;
    const bound = this.bound;
    if (bound && this.lewdBoundSeen !== bound && !bound.defeatShow && !this.climax?.isClimax?.() && !this.defeated) {
      this.lewdBoundSeen = bound;
      this.later(0.8, () => { if (this.bound === bound && this.exp.units.includes(a)) this.lewdBoundJoin(a, bound); });
    }
    if (!bound) this.lewdBoundSeen = null;
    const cl = Boolean(this.climax?.isClimax?.());
    if (cl && !s.seenClimax) {
      s.seenClimax = true;
      this.later(1.2 + Math.random() * 0.6, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'heroClimax'); });
      const n = LB(this).climaxPts ?? 1;
      this.lewdWebPoint(a, { cling: n, whisper: n, collude: n });
    }
    if (!cl) s.seenClimax = false;
  },

  /** 捕まった主人公を、後ろから押さえる */
  lewdBoundJoin(a, bound) {
    const L = LB(this);
    const J = L.boundJoin ?? {};
    const fx = this.lewdFx();
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    bound.escapeProgress = Math.floor((bound.escapeProgress ?? 0) * (fx.boundMore ? J.escapeKeepMore ?? 0.3 : J.escapeKeep ?? 0.6));
    bound.surrenderRate = Math.min(1, (bound.surrenderRate ?? 0) + (J.surrender ?? 0.06) * (fx.allMul ?? 1));
    for (const b of bound.binders ?? []) b.surgeSec = Math.max(b.surgeSec ?? 0, J.surgeSec ?? 2);
    this.refreshBoundRequirement?.();
    const r = this.lewdErode(this.hs.maxMp * (J.mpPct ?? 0.04) * (fx.allMul ?? 1), { delay: 0.3 });
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.fx({ type: 'swirl', x: hb.x, y: hy - 4, shapes: ['heart', 'dot'], colors: [LEWD_ALLY.ring, '#ffffff'], count: 16, r0: 80, r1: 6, turns: 1.0, life: 0.8, size: [3, 7], glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 110, text: '（うしろからも……ふたりがかりで、押さえられて……）', color: LEWD_ALLY.color, size: 18, life: 1.8, rise: 8 });
    this.emit('se', { id: 'squeezeHug', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
    this.lewdSay(a, 'boundJoin');
    this.emit('log', 'girlNote', { text: `${LEWD_ALLY.name}が、後ろから押さえてくる（もがいた分が抜けた・我慢 -${r.mp}）` });
    this.lewdWebPoint(a, { collude: 1 });
  }
};
