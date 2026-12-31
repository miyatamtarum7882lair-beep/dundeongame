// File: src/battle/combatApproach.js
// Combat のメソッド群：敵が動いてから攻める時の、つなぎ（2026-12-29。決まりは docs/enemy-approach.md・数は data/approach.js）
//   しくみの上では、敵は 1 つの番のうちに、動いて（すぐ、着いたマスにいる）、攻めはじめる。前は、体がすべって着く前から、当たる音・光・数字が出ていた
//   ・体の動き（enemyRush）：となりへ回りこむ・続けて走る・にじり寄る・突進・すり抜け。足もとの土ぼこり、着いた音も
//   ・着いてから攻める（leading）：動く秒だけ、その子の攻めの見た目（光・音・姿・当たり）を、まとめて遅らせる。強さや乱数は、変えない
//   ・踏みこみ（lungeFor）：となりの相手へ、当たる瞬間に体ごと前へ出る
//   画面の無い所（テスト・シミュレーター。viewPoint が無い）では、何もしない（遅れ 0）
import { nowSec } from '../core/util.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { DECO } from '../dungeon/tiles.js';
import { BLINK, RUSH, RUSH_FAR, dragSec, rushSec } from '../data/approach.js';

/** 遅らせるもの（攻めの見た目と音）。記録・ログ・拘束の始まりなどの、しくみの知らせは、すぐ出す */
export const LED = new Set(['fx', 'se', 'anim', 'skillFlash', 'skillName', 'skillLine', 'kissSound', 'charmStrike', 'charmGlimpse', 'flashbackStart', 'sealTag', 'syringe', 'statSqueeze', 'breathPuff', 'kick', 'kickWindup', 'hop', 'hitSquash', 'aca', 'duoPinch', 'ringStroke', 'screenKissMark', 'bindFormation', 'drainPulse']);
const WET = new Set([DECO.PUDDLE, DECO.ONSEN, DECO.WATER, DECO.LAKE, DECO.POOLW, DECO.TUB, DECO.FOUNTAIN, DECO.SLIME]);
const GREEN = new Set([DECO.GRASS, DECO.FLOWER, DECO.LEAF, DECO.PETALS, DECO.BLOOM, DECO.GROVE]);

export const approachMethods = {
  /** 画面があって、体の動きを見せられるか */
  staged() { return Boolean(this.viewPoint && this.handlers.get('later')?.size && !this.exp?.base); },

  /** 番の始めに、いる所を覚える（exploration.enemiesAct）。あとで動いていたら、ここからの動きとして見せる */
  actBegin(e) {
    const p = this.actLast, again = p?.e === e && p.serial === this.phaseSerial && !p.shown;   // おめかしで 2 回動く子の 2 回目：1 回目の動きをまだ見せていなければ、1 回目に立っていたマスからの動きにする（2026-12-31）
    this.actFrom = this.actLast = { e, x: again ? p.x : e.tx, y: again ? p.y : e.ty, shown: false, serial: this.phaseSerial };
    this.rushLead = 0;
  },

  /** 番の終わり：攻めずに 2 マス以上動いた子は、走って見せる（前は、0.12 秒で 2 マス、角を突っ切って移っていた） */
  actEnd(e) {
    const a = this.actFrom;
    this.actFrom = null;
    this.rushLead = 0;
    if (!a || a.shown || a.e !== e || !this.staged() || !this.exp.units.includes(e)) return;
    if (chebyshev(e.tx, e.ty, a.x, a.y) >= 2 && !this.motionLeft(e)) this.enemyRush(e, a.x, a.y, 'run');
  },

  /** その子の、いまの動き（走る・ワープ・跳ぶ）が終わるまでの秒 */
  motionLeft(u) {
    const now = nowSec();
    const left = (m, k = 1) => (m ? Math.max(0, m.at + m.dur * k - now) : 0);
    return Math.max(left(u.glide), left(u.warpFx, BLINK.land), u.appearFx?.kind === 'leap' ? left(u.appearFx, 0.8) : 0);
  },

  /** 動いてきたぶんの遅れ（秒）。動きがまだ見せられていなければ、ここで付ける */
  takeLead(e) {
    if (!this.staged() || !e) return 0;
    const a = this.actFrom;
    if (a?.e === e && !a.shown && (e.tx !== a.x || e.ty !== a.y)) {
      const own = this.motionLeft(e);   // 技のほうで、もう動きを付けている（跳ぶ・ワープ）
      if (own) { a.shown = true; this.rushLead = Math.max(this.rushLead ?? 0, own); } else this.enemyRush(e, a.x, a.y);
    }
    const s = this.rushLead ?? 0;
    this.rushLead = 0;
    return s;
  },

  /** e の攻め（fn）を、着いてから始まるように見せる。fn の中で、さらに動いたら（にじり寄る技など）relead を呼ぶ */
  leading(e, fn) {
    if (this.leadSec > 0) return fn();
    const prev = this.leadSec ?? 0;
    this.leadSec = this.takeLead(e);
    try { return fn(); } finally { this.leadSec = prev; }
  },

  /** 攻めの途中で、体が動いた（skillApproach）：ここから先の見た目を、着くまで遅らせる */
  relead(e) {
    const s = this.takeLead(e);
    if (s > 0) this.leadSec = Math.max(this.leadSec ?? 0, s);
  },

  /** 遅らせずに出す（動きそのものの、音と土ぼこり） */
  unled(fn) {
    const prev = this.leadSec;
    this.leadSec = 0;
    try { return fn(); } finally { this.leadSec = prev; }
  },

  /**
   * もう動いた子（いまのマスにいる）の体を、(x0, y0) から動かして見せる。how：data/approach.js の RUSH の型・'blink'・'warp'。書かなければ、1 マスは step・ほかは run
   *   返り値：着くまでの秒（つづく攻めは、このぶん遅れる）
   */
  enemyRush(e, x0, y0, how = null) {
    const ex = this.exp;
    const a = this.actFrom?.e === e ? this.actFrom : null;
    if (a) { a.shown = true; x0 = a.x; y0 = a.y; }   // 同じ番のうちに、先に 1 歩動いていたら、そこから
    e.fromX = e.tx;
    e.fromY = e.ty;
    if (!this.staged() || (e.tx === x0 && e.ty === y0) || e.cloaked || e.lurking || !ex.map?.isVisible?.(e.tx, e.ty)) return 0;
    const color = this.theme(e).main;
    const path = how === 'blink' || how === 'warp' ? null : this.walkPath({ tx: x0, ty: y0 }, e.tx, e.ty, false);
    const tiles = path ? path.length - 1 : 0;
    return this.unled(() => {
      let sec;
      if (!path || tiles > RUSH_FAR) sec = this.blinkFx(e, x0, y0, color, how === 'blink' ? BLINK.sec : 0.72);
      else {
        const kind = how ?? (tiles <= 1 ? 'step' : 'run');
        sec = rushSec(kind, tiles);
        e.warpFx = null;
        e.lunge = null;
        e.glide = { path, fx: path[0].x, fy: path[0].y, at: nowSec(), dur: sec, rush: kind };
        this.rushFx(e, x0, y0, kind, tiles, sec, color);
      }
      this.rushLead = Math.max(this.rushLead ?? 0, sec);
      if (!a) queueMicrotask(() => { if (!this.actFrom) this.rushLead = 0; });   // 番の外：すぐつづく拘束・技にだけ、効く
      return sec;
    });
  },

  /** すり抜け：光にほどけて、わきを回りこんで、現れる */
  blinkFx(e, x0, y0, color, dur) {
    const hero = this.exp.hero;
    const from = this.spot(x0, y0, 44);
    e.glide = null;
    e.lunge = null;
    this.warpVisual(e, x0, y0, from, { color, dur });
    // 主人公をはさんで、向こう側へ：体を突き抜けず、わきを回る
    const mx = (x0 + e.tx) / 2, my = (y0 + e.ty) / 2;
    if (Math.max(Math.abs(hero.tx - mx), Math.abs(hero.ty - my)) < 0.6) e.warpFx.arc = BLINK.arc * ((e.id ?? 0) % 2 ? 1 : -1);
    this.emit('se', { id: 'mistForm', tx: x0, ty: y0, gain: 0.6 });
    this.emit('se', { id: 'clonePuff', tx: e.tx, ty: e.ty, gain: 0.6, delay: dur * 0.62 });
    return dur * BLINK.land;
  },

  /** 走る・突進の、足もとと音 */
  rushFx(e, x0, y0, kind, tiles, sec, color) {
    const R = RUSH[kind], go = sec * R.wind;
    this.groundPuff(x0, y0, { k: R.dust, delay: go });
    if (kind !== 'step') this.groundPuff(e.tx, e.ty, { k: R.dust, delay: sec * 0.9, ring: kind === 'dash', color });
    if (kind === 'slink') {
      const p = this.spot(x0, y0, 40), q = this.spot(e.tx, e.ty, 40);
      this.fx({ type: 'flow', from: p, to: q, shapes: ['heart', 'heartLine'], colors: [color, '#ffd6ec'], count: 8, size: [4, 7], life: sec, spanSec: sec * 0.7, arc: 10, glow: true });
    }
    const at = { tx: e.tx, ty: e.ty };
    if (kind === 'dash') {
      this.emit('se', { id: 'missWhoosh', ...at, gain: 0.55, delay: go });
      this.emit('se', { id: 'landLight', ...at, gain: 0.7, delay: sec * 0.92, params: { k: 0 } });
    } else if (tiles >= 2) this.emit('se', { id: 'gatherSteps', ...at, gain: 0.4 });
  },

  /** 足もとの、けむり：土ぼこり・水しぶき・草と花びら（そのマスの床に合わせて） */
  groundPuff(x, y, { k = 1, delay = 0, ring = false, color = '#ffd6ec' } = {}) {
    const map = this.exp.map;
    if (!map?.isVisible?.(x, y)) return;
    const p = this.spot(x, y), d = map.decoAt?.(x, y) ?? 0, n = Math.max(3, Math.round(11 * k));
    if (WET.has(d)) {
      this.fx({ type: 'ring', delay, x: p.x, y: p.y, r: 40, squash: 0.45, color: '#bfe9f6', width: 2, alpha: 0.6, life: 0.45 });
      this.fx({ type: 'burst', delay, x: p.x, y: p.y - 4, shapes: ['drop'], colors: ['#bfe9f6', '#ffffff'], count: n, speed: [40, 130], size: [2, 4], life: 0.4, gravity: 260 });
    } else if (GREEN.has(d) || map.stageId === 'meadow') {
      this.fx({ type: 'burst', delay, x: p.x, y: p.y - 4, shapes: ['petal'], colors: ['#8fd06a', '#5fa646', '#ffd6ec'], count: n, speed: [30, 110], size: [2, 5], life: 0.5, gravity: 120 });
    } else this.fx({ type: 'burst', delay, x: p.x, y: p.y - 2, shapes: ['dot'], colors: ['#d9c6d2', '#f3e4ec'], count: n, speed: [30, 60 + 70 * k], size: [2, 5], life: 0.42, gravity: 60 });
    if (ring) this.fx({ type: 'ring', delay, x: p.x, y: p.y, r: 58, squash: 0.45, color, width: 4, alpha: 0.6, life: 0.35 });
  },

  /** わけもなく置き直された子が、短くすべって移る（ui/view/vertMotion.js の slip）：足もとの土ぼこりだけ添える */
  slipFx(u, x0, y0, sec) {
    if (!this.staged() || u.kind !== 'enemy' || u.cloaked || u.lurking) return;
    this.unled(() => { this.groundPuff(Math.round(x0), Math.round(y0), { k: 0.5 }); this.groundPuff(u.tx, u.ty, { k: 0.6, delay: sec * 0.85 }); });
  },

  /** 主人公が、引っぱられた（もう動いたあと）：足をとられて、うしろへ傾いたまま、すべっていく。つづく攻めは、着いてから */
  heroDrag(x0, y0) {
    const hero = this.exp.hero, n = chebyshev(x0, y0, hero.tx, hero.ty);
    if (!this.staged() || !n) return 0;
    const dur = dragSec(n);
    hero.fromX = hero.tx;
    hero.fromY = hero.ty;
    hero.glide = { fx: x0, fy: y0, at: nowSec(), dur, ease: 'out', slide: { dx: Math.sign(hero.tx - x0), dy: Math.sign(hero.ty - y0) } };
    this.unled(() => { this.groundPuff(x0, y0, { k: 0.5 }); this.groundPuff(hero.tx, hero.ty, { k: 0.6, delay: dur * 0.8 }); });
    this.rushLead = Math.max(this.rushLead ?? 0, dur);
    if (!this.actFrom) queueMicrotask(() => { if (!this.actFrom) this.rushLead = 0; });
    return dur;
  },

  /** 踏みこみ：となりの主人公へ。hits：当たる時刻（いまからの秒） */
  lungeFor(e, kind, hits) {
    const hero = this.exp.hero, dx = hero.tx - e.tx, dy = hero.ty - e.ty;
    if (!this.staged() || !hits?.length || this.bound || Math.max(Math.abs(dx), Math.abs(dy)) !== 1 || this.bindReachOk?.(e) === false) return;
    const l = Math.hypot(dx, dy);
    const s = this.leadSec ?? 0;   // 着いてから、踏みこむ
    e.lunge = { kind, at: nowSec() + s, hits: hits.map((t) => t - s), dx: dx / l, dy: dy / l };
  }
};
