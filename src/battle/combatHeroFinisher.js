// File: src/battle/combatHeroFinisher.js
// Combat のメソッド群：主人公の必殺技・必殺魔法（溜め）と、溜めの最中の誘惑・刷り込み、ヒールの音の条件付け（2026-12-08。data/heroFinisher.js・docs/girls/finisher-imprint.md）
//   ・必殺：武器・スキルの命中と絶頂でたまり、満タンならすぐ放てる。
//   ・満タンのあいだ（ターンの終わり）：そばの子が誘ってくる（選択肢 chargeAsk）
//       乗る：ゲージが空になる。「刷り込み」が 1 つ重なり、次に満タンになっても必ず誘われる（続けて使われる）
//       断る：ゲージはそのまま、次の一撃の威力が上がる。しばらくは誘ってこない。刷り込みが 1 つ薄れる
//   ・刷り込み：構えるたびに、我慢が削れる（あの子の声がよみがえる）
//   ・ヒールの音：ヒールを履いた子に「足」で果てさせられると、ヒールの足音が聞こえるだけで我慢が削れる（app/wire/explore.js の足音から heelStepHeard）
import { chebyshev } from '../dungeon/gridMath.js';
import { CHARGE, FIN, HEEL, HEEL_GIRLS, finisherOf } from '../data/heroFinisher.js';
import { pick } from '../core/util.js';
import { alive } from './unitQuery.js';

// 役目のある子は、溜めの最中に誘ってこない
const BUSY_KEYS = ['caged', 'seated', 'dormant', 'perch', 'npcOnly', 'decoyOf', 'prop', 'sosHide', 'baitHide', 'bait', 'hungry', 'huntFleeing', 'npcHold', 'bonding', 'greeter', 'stairsGuard', 'rescueGuard', 'hiding'];

export const heroFinisherMethods = {
  finCfg() {
    return this.B.heroFinisher ?? {};
  },

  /** いまの武器の必殺（名前・色） */
  finDef() {
    return finisherOf(this.save.currentRun?.hero?.weapon ?? 'sword');
  },

  /** 勇者のウェブの必殺のノード（2026-12-16。拠点の強化 finPower など）：段 × balance.baseUpgradeValues の値 */
  finUp(id) {
    return (this.save.persistent?.baseUpgrades?.[id] ?? 0) * (this.B.baseUpgradeValues?.[id] ?? 0);
  },

  finNeed() {
    return this.finCfg().max;
  },

  /** 冒険の始めは、備えの構えのぶん溜まっている */
  finGauge() {
    const need = this.finNeed();
    const start = Math.round(need * Math.min(1, this.finUp('finStart')));
    return Math.min(need, Math.max(0, this.save.currentRun?.finGauge ?? start));
  },

  /** 満タンまでに必要な量（0 なら撃てる） */
  finWait() {
    return Math.max(0, this.finNeed() - this.finGauge());
  },

  /** 撃てないなら、その理由 */
  finBlocked() {
    const F = this.finCfg();
    if (!F.enabled || !this.exp || this.exp.base) return '使えない';
    if (!this.p.baseUpgrades?.finForm) return '必殺の型を失っている';
    if (this.bound || this.defeated || this.solo || this.yielding) return FIN.blockedBound;
    const sealed = this.heroSealed?.() ?? 0;
    if (sealed) return `${this.save.currentRun.heroSeal.label}で、撃てない（あと ${sealed} ターン）`;
    const wait = this.finWait();
    if (wait > 0) return FIN.wait(wait);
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
  //   2026-12-13：溜め（3 回押す）をやめて、必殺ゲージに。満タンなら、1 回押すだけで放つ
  heroFinisher() {
    const why = this.finBlocked();
    if (why) return why;
    this.actedThisTurn = true;
    this.imprintOnStart();   // 刷り込み：構えた瞬間、あの子の声がよみがえる
    this.finFire();
    return null;
  },

  // 当てる人数の上限を先に適用する。HUD にもいまの補正を含んだ量を出す。
  finGainFor(kind, hits = 1) {
    const run = this.save.currentRun;
    const g = this.finCfg().gain;
    const base = kind === 'skill' ? Math.min(g.skillMax, hits * g.skill) : g[kind];
    const hitMul = kind === 'climax' ? 1 : 1 + this.finUp('finCharge');
    // 絶頂開始の時点では limitOn() はもう false。限界を抜ける直前の記録を見る。
    const limitMul = run.limit && run.runSkills?.limitFin ? this.B.runSkills.values.limitFin : 1;
    return Math.round(base * hitMul * limitMul * 100) / 100;
  },

  // 端数は次の命中へ繰り越す。+10% が小さな当たりで消えないようにする。
  finGain(kind, hits = 1) {
    const run = this.save.currentRun;
    const F = this.finCfg();
    if (!run || !F.enabled || !this.p.baseUpgrades?.finForm || this.exp?.base || this.exp?.haven || !hits) return;
    const before = this.finGauge();
    if (before >= F.max) return;
    const amount = Math.round(this.finGainFor(kind, hits) * 100) + (run.finFraction ?? 0);
    run.finGauge = Math.min(F.max, before + Math.floor(amount / 100));
    run.finFraction = run.finGauge === F.max ? 0 : amount % 100;
    if (run.finGauge === F.max) this.finReadyFx();
  },

  /** ターンの終わりは、満タンのあいだの誘いだけ。 */
  finTurn() {
    const run = this.save.currentRun;
    if (!run || !this.finCfg().enabled || !this.exp || this.exp.base || this.exp.haven) return;
    if (!this.p.baseUpgrades?.finForm || this.finWait() > 0) return;
    if (this.bound || this.defeated || this.solo || this.yielding || run.finTempted) return;
    this.finTemptTry();
  },

  /** ゲージが満タンになった：主人公のまわりに光・知らせ・音 */
  finReadyFx() {
    const f = this.finDef();
    const hero = this.exp?.hero;
    this.save.currentRun.finTempted = false;
    this.emit('log', 'girlNote', { text: FIN.readyLog(f) });
    this.emit('se', { id: 'ultimateCharge', gain: 0.75 });
    if (!hero) return;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 26, style: 'star', color: f.color, sub: '#ffffff', r: 70, life: 1.4, spin: 2.4 });
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.1 * k, x: hb.x, y: hb.y - 10, r: 50 + 30 * k, color: k === 1 ? '#ffffff' : f.color, width: 5 - k, alpha: 0.85, life: 0.6 });
    this.fx({ type: 'beam', from: { x: hb.x, y: hb.y + 20 }, to: { x: hb.x, y: hy - 90 }, color: f.color, width: 18, life: 0.6 });
    this.fx({ type: 'burst', delay: 0.1, x: hb.x, y: hy, shapes: ['star', 'dot'], colors: [f.color, '#ffffff'], count: 22, speed: [80, 220], size: [3, 7], life: 0.8, gravity: -40, glow: true });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 70, text: FIN.ready(f), color: f.color, size: 22, life: 1.8, wobble: 0.05 });
  },

  /** 放つ：range マス以内の、見えている子すべてへ。ゲージは空に */
  finFire() {
    const F = this.finCfg();
    const f = this.finDef();
    const run = this.save.currentRun;
    const bonus = run.finBonus ?? 0;
    run.finGauge = Math.round(this.finNeed() * Math.min(0.75, this.finUp('finKeep')));   // 残り火（2026-12-16）
    const kept = run.finGauge;
    run.finBonus = 0;
    run.finTempted = false;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const R = (F.range ?? 3) + this.finUp('finRange');   // 必殺の間合い（2026-12-16）
    const targets = this.visibleEnemies().filter((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= R);
    this.finFireFx?.(f, targets, R);   // 演出（2026-12-13。heroSkillFx.js）
    this.fx({ type: 'callout', x: hb.x, y: hy - 80, text: FIN.fire(f), color: f.color, size: 30, life: 1.8, wobble: 0.06 });
    if (bonus > 0) this.fx({ type: 'callout', delay: 0.25, x: hb.x, y: hy - 46, text: `振り切った力 +${Math.round(bonus * 100)}%`, color: '#ffffff', size: 15, life: 1.4 });
    this.emit('se', { id: 'ultimateBoom', gain: 0.95 });
    const mul = (F.mul ?? 4.5) * (1 + bonus) * (1 + this.finUp('finPower'));   // 必殺の心得・冴え（2026-12-16）
    if (kept > 0) this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 22, text: `残り火 ${Math.round((kept / this.finNeed()) * 100)}%`, color: '#ffd23f', size: 14, life: 1.4 });
    this.hitStopAt(0.45, 'finisher');
    this.skillSeq = 0;   // 必殺技も、ひとりずつ順番に当たる（2026-12-21。combatSkills.js の skillHit）
    try { for (const u of targets) this.skillHit(u, this.weaponSkillDmg(mul), 0.45, f.color); } finally { this.skillSeq = null; }
    this.emit('log', 'girlNote', { text: FIN.log(f, targets.length) });
    this.emit('persist');
  },

  /** 刷り込み：構えると、我慢が削れる */
  imprintOnStart() {
    const n = this.imprintCount();
    if (n <= 0) return 0;
    const T = this.finCfg().tempt ?? {};
    const hs = this.hs;
    const cut = Math.min(Math.max(0, hs.mp - 1), Math.round(hs.maxMp * (T.startMp ?? 0.03) * n * this.defMul({ soft: true })));
    if (cut <= 0) return 0;
    hs.mp -= cut;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'damage', delay: 0.4, x: hb.x, y: this.head(hero).y - 24, text: `我慢 -${cut}`, style: 'mp' });
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 96, text: pick(CHARGE.imprintStart), color: '#ffc2e2', size: 14, life: 1.6 });
    this.emit('se', { id: 'whisperPosho', gain: 0.5, delay: 0.3 });
    return cut;
  },

  // ================= 満タンのあいだの誘惑（finTurn から） =================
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

  /** 満タンのあいだの誘い：断ったあとは、しばらく来ない。乗ったあとは、続けて来る */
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
    if (this.finWait() > 0) return false;
    const run = this.save.currentRun;
    const st = run.chargeTempt;
    g.choiceCooldown = 0;
    g.setDir?.(this.exp.hero.tx - g.tx, this.exp.hero.ty - g.ty);
    this.chargePending = { intro: pick(st.streak > 0 || this.imprintCount() > 0 ? CHARGE.again : CHARGE.intro) };
    if (!this.offerChoice(g, 'chargeAsk', (res) => this.finTemptAnswer(g, res))) { this.chargePending = null; return false; }
    run.finTempted = true;   // 答えが出るまで、重ねて誘わない（振り切ったら、resistCd のあと、また来る）
    this.emit('log', 'girlNote', { text: CHARGE.log(g.name) });
    this.huntNote?.('溜め:誘い');
    return true;
  },

  finTemptAnswer(g, { answer }) {
    const T = this.finCfg().tempt ?? {};
    const run = this.save.currentRun;
    const st = (run.chargeTempt ??= { cdUntil: 0, streak: 0 });
    const now = this.exp.turnCount ?? 0;
    this.chargePending = null;
    this.huntNote?.(`溜め:${answer}`);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    if (answer === 'resist') {
      // 振り切った：ゲージはそのまま、次の一撃の威力が上がる。しばらく来ない。刷り込みが 1 つ薄れる
      st.streak = 0;
      st.cdUntil = now + (T.resistCd ?? 30);
      run.finTempted = false;   // 2026-12-13：しばらく（resistCd）たてば、満タンのあいだに、また誘いに来る（振り切るたびに、威力が上がる）
      run.finBonus = Math.min((T.maxBonus ?? 1) + this.finUp('finResist') * 2, (run.finBonus ?? 0) + (T.resistBonus ?? 0.25) + this.finUp('finResist'));   // 振り切る心（2026-12-16）
      if (run.imprint > 0) run.imprint -= 1;
      this.finBuffSync();
      if (alive(this, g)) this.skillSay(g, CHARGE.resistLine, 2.4);
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 70, text: CHARGE.resistFree, color: this.finDef().color, size: 16, life: 1.6 });
      this.emit('log', 'girlNote', { text: CHARGE.resistLog(T.resistCd ?? 30) });
      return;
    }
    // 乗った（答えないのは、抜かれた。堕ち度は上がらない）：ゲージが空になる。刷り込みが重なり、次に満タンになると、また来る
    run.finGauge = 0;
    run.finBonus = 0;
    run.finTempted = false;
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
   * ヒールの足音が聞こえた（app/wire/explore.js の足音から。敵の 1 歩ごと）：印があれば、1 ターンに 1 回、我慢が削れる。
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
    const cut = Math.min(Math.max(0, hs.mp - 1), Math.round(hs.maxMp * (H.mpPerMark ?? 0.008) * n * this.defMul({ soft: true })));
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
