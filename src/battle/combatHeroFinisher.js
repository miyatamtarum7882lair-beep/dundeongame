// File: src/battle/combatHeroFinisher.js
// Combat のメソッド群：主人公の必殺技・必殺魔法（溜め）と、溜めの最中の誘惑・刷り込み、ヒールの音の条件付け（2026-12-08。data/heroFinisher.js・docs/girls/finisher-imprint.md）
//   ・必殺：T キー（HUD の ★ の枠）を押すたびに溜まる。chargeTurns 回で放つ。ほかの行動をすると、ほどける（休む・ひるみは、ほどけない）
//   ・溜めの最中（ターンの終わり）：そばの子が誘ってくる（選択肢 chargeAsk）
//       乗る：溜めた力が抜けて、必殺はクールダウンへ。「刷り込み」が 1 つ重なり、次の溜めでも必ず誘われる（続けて使われる）
//       断る：溜めを続けられ、威力が上がる。しばらくは、溜めの最中に誘ってこない。刷り込みが 1 つ薄れる
//   ・刷り込み：溜めはじめるたびに、我慢が削れる（あの子の声がよみがえる）
//   ・ヒールの音：ヒールを履いた子に「足」で果てさせられると、ヒールの足音が聞こえるだけで我慢が削れる（main.js の足音から heelStepHeard）
import { chebyshev } from '../dungeon/gridMath.js';
import { CHARGE, FIN, HEEL, HEEL_GIRLS, finisherOf, pick } from '../data/heroFinisher.js';

// 役目のある子は、溜めの最中に誘ってこない
const BUSY_KEYS = ['caged', 'seated', 'dormant', 'perch', 'npcOnly', 'decoyOf', 'prop', 'sosHide', 'baitHide', 'bait', 'hungry', 'huntFleeing', 'npcHold', 'bonding', 'greeter', 'stairsGuard', 'rescueGuard', 'hiding'];
const alive = (c, u) => u && u.kind === 'enemy' && u.hp > 0 && c.exp.units.includes(u);

export const heroFinisherMethods = {
  finCfg() {
    return this.B.heroFinisher ?? {};
  },

  /** いまの武器の必殺（名前・色） */
  finDef() {
    return finisherOf(this.save.currentRun?.hero?.weapon ?? 'sword');
  },

  /** 次に溜められるまで、あと何ターン（0 なら溜められる） */
  finWait() {
    const run = this.save.currentRun;
    const now = this.exp?.turnCount ?? 0;
    return Math.max(0, (run?.finReadyT ?? 0) - now);
  },

  /** 溜められないなら、その理由（溜めの続きは、いつでも押せる） */
  finBlocked() {
    const F = this.finCfg();
    if (!F.enabled || !this.exp || this.exp.base) return '使えない';
    if (this.bound || this.defeated || this.solo || this.yielding) return FIN.blockedBound;
    if (this.heroCharge) return null;
    const sealed = this.heroSealed?.() ?? 0;
    if (sealed) return `${this.save.currentRun.heroSeal.label}で、溜められない（あと ${sealed} ターン）`;
    const wait = this.finWait();
    if (wait > 0) return `${this.finDef().kind}は、${FIN.wait(wait)}`;
    return null;
  },

  /** 刷り込みの数（この冒険のあいだ） */
  imprintCount() {
    return this.save.currentRun?.imprint ?? 0;
  },

  /** 状態の欄の「刷り込み ×n」「ヒールの音 ×n」（本体は run.imprint・run.heelMark） */
  finBuffSync() {
    const run = this.save.currentRun;
    if (!run) return;
    const set = (id, n, label) => {
      const cur = this.buffs.items.find((b) => b.id === id);
      if (n > 0) {
        if (cur) cur.label = label;
        else this.buffs.items.push({ id, turnsLeft: 999, keep: true, label });
      } else if (cur) this.buffs.items = this.buffs.items.filter((b) => b.id !== id);
    };
    set('imprint', this.imprintCount(), CHARGE.imprintLabel(this.imprintCount()));
    set('heelMark', run.heelMark?.n ?? 0, HEEL.markLabel(run.heelMark?.n ?? 0));
    run.buffs = this.buffs.serialize();
  },

  // ================= 必殺：押した（exploration.doFinisher から。ターンは exploration が進める） =================
  heroFinisher() {
    const why = this.finBlocked();
    if (why) return why;
    const F = this.finCfg();
    const f = this.finDef();
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.actedThisTurn = true;
    const c = this.heroCharge;
    if (!c) {
      const need = Math.max(2, F.chargeTurns ?? 3);
      this.heroCharge = { n: 1, need, bonus: 0, tempted: false, turn: this.exp.turnCount ?? 0 };
      this.fx({ type: 'callout', x: hb.x, y: hy - 60, text: FIN.start(f), color: f.color, size: 20, life: 1.3, wobble: 0.05 });
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 46, color: f.color, width: 4, alpha: 0.75, life: 0.6 });
      this.emit('se', { id: 'ultimateCharge', tx: hero.tx, ty: hero.ty, gain: 0.55 });
      this.emit('log', 'girlNote', { text: FIN.startLog(f, need) });
      this.imprintOnStart();
      return null;
    }
    c.n += 1;
    c.turn = this.exp.turnCount ?? 0;
    if (c.n >= c.need) {
      this.finFire();
      return null;
    }
    this.fx({ type: 'callout', x: hb.x, y: hy - 60, text: FIN.charge(c.n, c.need), color: f.color, size: 18, life: 1.0 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 46 + 18 * c.n, color: f.color, width: 4 + c.n, alpha: 0.8, life: 0.6 });
    this.emit('se', { id: 'ultimateCharge', tx: hero.tx, ty: hero.ty, gain: 0.6 + 0.15 * c.n });
    return null;
  },

  /** 溜めがほどけた（ほかの行動・拘束など）。quiet：何も出さない */
  finCancel(quiet = false) {
    if (!this.heroCharge) return false;
    this.heroCharge = null;
    if (!quiet && this.exp?.hero) {
      const hero = this.exp.hero;
      this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 56, text: FIN.cancel, color: '#c9c3d9', size: 14, life: 1.0 });
    }
    return true;
  },

  /** ターンの始め（combat.beginTurn から）：溜めの続き・休む以外をしたら、ほどける */
  finBeginTurn() {
    if (!this.heroCharge) return;
    if (this.finPressing) return;
    const ex = this.exp;
    if (ex && ex.lastWaitTurn === ex.turnCount) return;   // 休む・ひるみ：そのまま
    this.finCancel();
  },

  /** 放つ：range マス以内の、見えている子すべてへ */
  finFire() {
    const F = this.finCfg();
    const f = this.finDef();
    const c = this.heroCharge;
    this.heroCharge = null;
    const run = this.save.currentRun;
    run.finReadyT = (this.exp.turnCount ?? 0) + (F.cooldown ?? 24);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const targets = this.visibleEnemies().filter((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (F.range ?? 3));
    this.fx({ type: 'wash', color: f.color, alpha: 0.22, mode: 'full', life: 0.7, inSec: 0.05 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 60 + 40 * (F.range ?? 3), color: f.color, width: 8, alpha: 0.9, life: 0.8 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['star', 'heart', 'dot'], colors: [f.color, '#ffffff', '#ff9bd0'], count: 34, speed: [120, 320], size: [5, 10], life: 1.0, glow: true });
    this.fx({ type: 'callout', x: hb.x, y: hy - 80, text: FIN.fire(f), color: f.color, size: 28, life: 1.6, wobble: 0.06 });
    this.emit('se', { id: 'ultimateBoom', gain: 0.9 });
    const mul = (F.mul ?? 4.5) * (1 + (c?.bonus ?? 0));
    for (const [i, u] of targets.entries()) this.skillHit(u, this.weaponSkillDmg(mul), 0.3 + i * 0.06, f.color);
    this.emit('log', 'girlNote', { text: FIN.log(f, targets.length) });
    this.emit('persist');
  },

  /** 刷り込み：溜めはじめると、我慢が削れる */
  imprintOnStart() {
    const n = this.imprintCount();
    if (n <= 0) return 0;
    const T = this.finCfg().tempt ?? {};
    const hs = this.hs;
    const cut = Math.min(Math.max(0, hs.mp - 1), Math.round(hs.maxMp * (T.startMp ?? 0.03) * n));
    if (cut <= 0) return 0;
    hs.mp -= cut;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'damage', delay: 0.4, x: hb.x, y: this.head(hero).y - 24, text: `我慢 -${cut}`, style: 'mp' });
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 96, text: pick(CHARGE.imprintStart), color: '#ffc2e2', size: 14, life: 1.6 });
    this.emit('se', { id: 'whisperPosho', gain: 0.5, delay: 0.3 });
    return cut;
  },

  // ================= 溜めの最中の誘惑（combat.endTurn から） =================
  finTurn() {
    const c = this.heroCharge;
    if (!c) return;
    if (this.bound || this.defeated || this.solo || this.yielding) { this.finCancel(true); return; }
    if (c.tempted) return;
    this.finTemptTry();
  },

  /** 誘う子を選ぶ：range マス以内の、見えている子（いちばん近い子） */
  finTempter() {
    const T = this.finCfg().tempt ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    return ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.stunTurns
      && !BUSY_KEYS.some((k) => u[k] != null && u[k] !== false)
      && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 5) && ex.map.isVisible(u.tx, u.ty))
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0] ?? null;
  },

  /** 溜めの最中の誘い：断ったあとは、しばらく来ない。乗ったあとは、続けて来る */
  finTemptTry() {
    const T = this.finCfg().tempt ?? {};
    const run = this.save.currentRun;
    const now = this.exp.turnCount ?? 0;
    const st = (run.chargeTempt ??= { cdUntil: 0, streak: 0 });
    if (now < st.cdUntil || !this.stage.canStart('choice')) return false;
    const chance = st.streak > 0 ? 1 : Math.min(1, (T.chance ?? 0.45) + (T.perImprint ?? 0.1) * this.imprintCount());
    if (!(Math.random() < chance)) return false;
    const g = this.finTempter();
    if (!g) return false;
    return this.finTempt(g);
  },

  finTempt(g) {
    const c = this.heroCharge;
    if (!c) return false;
    const st = this.save.currentRun.chargeTempt;
    g.choiceCooldown = 0;
    g.setDir?.(this.exp.hero.tx - g.tx, this.exp.hero.ty - g.ty);
    this.chargePending = { intro: pick(st.streak > 0 || this.imprintCount() > 0 ? CHARGE.again : CHARGE.intro) };
    if (!this.offerChoice(g, 'chargeAsk', (res) => this.finTemptAnswer(g, res))) { this.chargePending = null; return false; }
    c.tempted = true;
    this.emit('log', 'girlNote', { text: CHARGE.log(g.name) });
    this.huntNote?.('溜め:誘い');
    return true;
  },

  finTemptAnswer(g, { answer }) {
    const T = this.finCfg().tempt ?? {};
    const F = this.finCfg();
    const run = this.save.currentRun;
    const st = (run.chargeTempt ??= { cdUntil: 0, streak: 0 });
    const now = this.exp.turnCount ?? 0;
    this.chargePending = null;
    this.huntNote?.(`溜め:${answer}`);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    if (answer === 'resist') {
      // 振り切った：溜めは続き、威力が上がる。しばらく来ない。刷り込みが 1 つ薄れる
      st.streak = 0;
      st.cdUntil = now + (T.resistCd ?? 30);
      if (this.heroCharge) this.heroCharge.bonus += T.resistBonus ?? 0.25;
      if (run.imprint > 0) run.imprint -= 1;
      this.finBuffSync();
      if (alive(this, g)) this.skillSay(g, CHARGE.resistLine, 2.4);
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 70, text: CHARGE.resistFree, color: this.finDef().color, size: 16, life: 1.6 });
      this.emit('log', 'girlNote', { text: CHARGE.resistLog(T.resistCd ?? 30) });
      return;
    }
    // 乗った（答えないのは、抜かれた。堕ち度は上がらない）：溜めは抜け、必殺はクールダウンへ。刷り込みが重なり、次も来る
    this.heroCharge = null;
    run.finReadyT = now + (F.cooldown ?? 24);
    st.streak = (st.streak ?? 0) + 1;
    st.cdUntil = 0;
    run.imprint = Math.min(T.maxImprint ?? 5, (run.imprint ?? 0) + 1);
    this.finBuffSync();
    if (answer === 'accept') this.fallSting(T.fall ?? 0.5, 'giveUp');
    const hs = this.hs;
    const cut = Math.min(Math.max(0, hs.mp - 1), Math.round(hs.maxMp * (T.leakMp ?? 0.08)));
    hs.mp -= cut;
    if (alive(this, g)) {
      this.skillSay(g, answer === 'timeout' ? CHARGE.timeoutLine : CHARGE.acceptLine, 2.6);
      const th = this.theme(g);
      this.fx({ type: 'flow', delay: 0.2, from: { x: hb.x, y: hb.y - 20 }, to: { x: this.body(g).x, y: this.head(g).y + 20 }, shapes: ['star', 'heart', 'dot'], colors: [this.finDef().color, th.main, '#ffd6ec'], count: 20, size: [4, 8], life: 0.9, spread: 20, glow: true });
      this.fx({ type: 'ring', delay: 0.9, x: this.body(g).x, y: this.body(g).y, r: 56, color: th.main, width: 5, alpha: 0.8, life: 0.5 });
      this.emit('se', { id: 'whisperPosho', tx: g.tx, ty: g.ty, delay: 0.1, gain: 0.8 });
    }
    this.emit('se', { id: 'temptAccept', delay: 0.5 });
    if (cut > 0) this.fx({ type: 'damage', delay: 0.6, x: hb.x, y: hy - 24, text: `我慢 -${cut}`, style: 'mp' });
    this.fx({ type: 'callout', delay: 0.7, x: hb.x, y: hy - 90, text: CHARGE.leakCallout, color: '#ffc2e2', size: 16, life: 1.8 });
    this.emit('log', 'girlNote', { text: CHARGE.acceptLog(g.name, run.imprint) });
  },

  // ================= ヒールの音 =================
  /** 絶頂の瞬間（combatClimax.climaxStartDrain から）：ヒールの子に「足」で果てさせられたら、印が 1 つ */
  heelClimaxCheck(binders) {
    const H = this.B.heelCond ?? {};
    if (!H.enabled || !binders?.length) return false;
    const hit = binders.find((b, i) => HEEL_GIRLS.has(b.unit?.speciesId)
      && (b.attr ?? this.solo?.attrs?.[i] ?? this.attrOf(b.unit.speciesId)) === 'foot');
    if (!hit) return false;
    const run = this.save.currentRun;
    const n = Math.min(H.maxMarks ?? 3, (run.heelMark?.n ?? 0) + 1);
    run.heelMark = { n, floor: run.floor ?? 1 };
    this.finBuffSync();
    const g = hit.unit;
    this.later?.(2.2, () => {
      if (alive(this, g)) this.speak(g, pick(HEEL.gain));
      const hero = this.exp?.hero;
      if (hero) this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 100, text: HEEL.gainCallout, color: '#ffc2e2', size: 14, life: 2.0 });
    });
    this.emit('log', 'girlNote', { text: HEEL.gainLog(g.name, n) });
    return true;
  },

  /** 階の始め：decayFloors 階ごとに、印が 1 つ薄れる */
  heelFloorStart() {
    const H = this.B.heelCond ?? {};
    const run = this.save.currentRun;
    const m = run?.heelMark;
    if (!m?.n) { this.finBuffSync(); return; }
    if ((run.floor ?? 1) - (m.floor ?? 1) >= (H.decayFloors ?? 2)) {
      m.n -= 1;
      m.floor = run.floor ?? 1;
      if (m.n <= 0) run.heelMark = null;
      this.emit('log', 'girlNote', { text: HEEL.fadeLog });
    }
    this.finBuffSync();
  },

  /**
   * ヒールの足音が聞こえた（main.js の足音から。敵の 1 歩ごと）：印があれば、1 ターンに 1 回、我慢が削れる。
   *   削れたら true（足音を少し大きく鳴らす）
   */
  heelStepHeard(u) {
    const H = this.B.heelCond ?? {};
    const run = this.save.currentRun;
    const n = run?.heelMark?.n ?? 0;
    const ex = this.exp;
    if (!H.enabled || n <= 0 || !ex || !u || !HEEL_GIRLS.has(u.speciesId) || this.bound || this.defeated || this.solo) return false;
    const turn = ex.turnCount ?? 0;
    if (ex.heelHeardTurn === turn) return false;
    ex.heelHeardTurn = turn;
    const hs = this.hs;
    const cut = Math.min(Math.max(0, hs.mp - 1), Math.round(hs.maxMp * (H.mpPerMark ?? 0.008) * n));
    if (cut <= 0) return false;
    hs.mp -= cut;
    ex.heelHeardN = (ex.heelHeardN ?? 0) + 1;
    const hero = ex.hero;
    const hb = this.body(hero);
    this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 20, text: `我慢 -${cut}`, style: 'mp' });
    if (ex.heelHeardN % (H.calloutEvery ?? 4) === 1) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: `${pick(HEEL.heard)}${HEEL.heardThought}`, color: '#ffc2e2', size: 14, life: 1.6 });
      this.emit('log', 'girlNote', { text: HEEL.heardLog(cut) });
    }
    return true;
  }
};
