// File: src/battle/combatLewdAllyLover.js
// Combat のメソッド群：恋人ねこちゃん（エロ味方・4 人目。2026-12-12。共通は combatLewdAlly.js・台詞は data/dialogue/lewdAllyLover.js）
//   魔性に堕ちた子が増えると、拠点の勇者のテントの前に現れる。勇者の「恋人」になりたがる。連れていっても、得は一つもない
//   ・恋人の段（受けるたびに次へ）：手つなぎ → 腕組み → ちゅー → 「すき」って言って → 恋人宣言
//     「すき」：見ていた仲間の穢れが上がる／恋人宣言：恋心がいちばん上・この冒険のあいだ、仲間の加護が大きく遅れ、仲間の心が離れていく
//   ・浮気のやきもち：ほかの子の誘いに乗ると、恋心が重くなる（すねて、次の胸が強い）
//   ・技：キスマーク（唇に弱く・見た子が燃える）・うしろからぎゅー（動けない・子が寄る）・泥棒猫（仲間を追い払う：仲間の穢れ・加護が遅れる）・デート（選択肢）
//   ・仲間への悪い影響：会ったあとは、連れていかなくても、拠点に戻るたびに残っている仲間の穢れが上がる（loverSettle）
//   主人公は話さない：気持ちは、この子が代わりに言う（心情代弁）。恋人になることは、勇者をやめること
import { chebyshev } from '../dungeon/gridMath.js';
import { LEWD_ALLIES, ALLY_COURSES, lewdAllyState, lewdAllyAvailable, lewdWebFx } from '../data/lewdAllies.js';
import { COMPANIONS } from '../data/companions.js';
import { pickSafe } from '../core/util.js';

const KB = (c) => c.B.lewdAllies?.sign?.lover ?? {};
const TB = (c) => c.B.lewdAllies?.tech?.lover ?? {};
const ID = 'loverAlly';
const C = () => LEWD_ALLIES.loverAlly;

export const lewdLoverMethods = {
  /** この冒険で動いている仲間（run の状態） */
  loverActiveMates() {
    return Object.entries(this.save.currentRun?.companions ?? {}).filter(([, c]) => c?.status === 'ACTIVE').map(([cid]) => cid);
  },

  /** 恋人の段の効果（lewdSignAnswer から）。戻り値：記録に足す文 */
  loverCourse(a, step, fx) {
    const K = KB(this);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const col = C();
    const course = ALLY_COURSES[ID][step];
    const notes = [];
    const pin = (n) => this.handleEvents?.(this.conditions.addStatus('pinned', n + (fx.signPin ?? 0)), null, null);
    switch (course.key) {
      case 'hand': {   // 手つなぎ：指をからめる
        this.emit('anim', { unit: a, tag: 'skinship' });
        this.emit('charmGlimpse', { speciesId: ID, attr: 'hand', kind: 'glimpse', tx: a.tx, ty: a.ty });
        this.fx({ type: 'flow', from: this.body(a), to: { x: hb.x, y: hb.y - 10 }, shapes: ['heartLine', 'heart'], colors: [col.ring, col.glow], count: 10, life: 0.6, spanSec: 0.4, arc: 10, size: [3, 6], glow: true });
        this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 70, text: 'ぎゅっ……♡', color: col.glow, size: 22, life: 1.4, rise: 8 });
        this.emit('se', { id: 'featherHug', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
        const t = (K.handTempt ?? 1) + (fx.signPin ?? 0);
        this.handleEvents?.(this.conditions.addStatus('tempted', t), null, null);
        notes.push(`${t} ターン、ぼうっとする`);
        break;
      }
      case 'arm': {   // 腕組み：胸を押しつけて、しがみつく
        this.emit('anim', { unit: a, tag: 'skinship' });
        this.emit('charmGlimpse', { speciesId: ID, attr: 'bust', kind: 'glimpse', tx: a.tx, ty: a.ty });
        this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'bubble'], colors: [col.ring, col.glow, '#ffffff'], count: 16, speed: [30, 90], size: [4, 8], life: 0.9, gravity: -30, glow: true });
        this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 70, text: 'むにゅ〜っ♡', color: col.glow, size: 22, life: 1.4, rise: 8 });
        this.emit('se', { id: 'muchiPress', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
        pin(K.armPin ?? 1);
        this.gainWeakness?.('bust', K.armWeak ?? 0.3, { quiet: true, delay: 0.8 });
        notes.push('少しのあいだ動けない・胸に弱くなる');
        break;
      }
      case 'kiss': {   // ちゅー：つま先立ちで
        this.emit('anim', { unit: a, tag: 'skinship' });
        this.emit('charmGlimpse', { speciesId: ID, attr: 'mouth', kind: 'strong', tx: a.tx, ty: a.ty });
        this.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['lips', 'heart'], colors: [col.ring, '#ffffff', col.glow], count: 18, speed: [30, 100], size: [5, 9], life: 1.0, glow: true });
        this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 70, text: 'ちゅっ……♡', color: '#ffffff', size: 24, life: 1.6, rise: 6 });
        this.emit('se', { id: 'kissLayer', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
        this.gainWeakness?.('mouth', K.kissWeak ?? 0.3, { quiet: true, delay: 0.8 });
        this.addDensity?.(K.kissDensity ?? 14);
        notes.push('唇に弱くなる・甘い濃さが上がる');
        break;
      }
      case 'confess': {   // 「すき」って言って：仲間が聞いている
        this.emit('anim', { unit: a, tag: 'cast' });
        this.fx({ type: 'glyph', x: hb.x, y: hb.y + 30, style: 'heart', color: col.ring, sub: col.glow, r: 62, life: 2.2, spin: 0.6 });
        this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 90, text: '「……すき」', color: '#ffffff', size: 26, life: 2.2, wobble: 0.05 });
        this.emit('se', { id: 'heartPop', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
        this.lewdStackAdd(ID, 1);
        this.fallSting?.(K.confessFall ?? 0.4);
        const k = (K.confessKegare ?? 3) + (fx.vowKegare ?? 0);
        const mates = this.loverActiveMates();
        for (const cid of mates) this.companionKegareAdd?.(cid, k, '勇者の「すき」を聞いた');
        notes.push(`恋心がもう 1 つ${mates.length ? `・聞いていた仲間の穢れ +${k}` : ''}`);
        break;
      }
      default: {   // 恋人宣言：恋心がいちばん上・この冒険のあいだ、仲間の心が離れていく
        this.emit('anim', { unit: a, tag: 'cast' });
        this.fx({ type: 'wash', color: col.ring, alpha: 0.26, mode: 'edge', life: 2.0, inSec: 0.2 });
        this.fx({ type: 'glyph', x: hb.x, y: hb.y + 32, style: 'heart', color: col.ring, sub: '#ffd36b', r: 72, life: 2.6, spin: -0.8 });
        this.fx({ type: 'swirl', x: hb.x, y: hy + 10, shapes: ['heart', 'heartLine', 'ribbon'], colors: [col.ring, col.glow, '#ffd36b'], count: 26, r0: 120, r1: 10, turns: 1.3, life: 1.4, size: [4, 9], glow: true });
        this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 100, text: '恋人宣言……♡', color: '#ffd36b', size: 28, life: 2.6, wobble: 0.05 });
        this.emit('se', { id: 'girlClaim', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
        this.lewdStackAdd(ID, 99);
        const run = this.save.currentRun;
        run.loverVow = true;
        const mates = this.loverActiveMates();
        const k = (K.vowKegare ?? 4) + (fx.vowKegare ?? 0);
        for (const cid of mates) {
          const c = run.companions[cid];
          c.buffT = (c.buffT ?? 0) - (K.vowBuffDelay ?? 3);
          this.companionKegareAdd?.(cid, k, '勇者の恋人宣言を見た');
        }
        const st = lewdAllyState(this.p, ID);
        st.vows = (st.vows ?? 0) + 1;
        notes.push(`恋心がいちばん上まで${mates.length ? `・仲間の穢れ +${k}・仲間の加護が遅れる` : ''}`);
      }
    }
    this.emit('skillName', { key: 'loverCourse', title: `恋人ごっこ「${course.name}」`, sub: `${col.name}（${step + 1}／${ALLY_COURSES[ID].length}）`, attr: course.key === 'kiss' || course.key === 'confess' ? 'mouth' : course.key === 'arm' ? 'bust' : 'hand', color: col.ring, holdSec: 1.3 });
    return notes.join('・');
  },

  /** 敵の子の誘いに答えた（lewdOnEnemyChoice から）：乗ったら浮気のやきもち（恋心が重くなる・すねる） */
  loverOnEnemyChoice(enemy, answer) {
    const a = this.lewdRun(ID) && this.lewdAllyUnit(ID);
    if (!a) return;
    const s = this.lewdRun(ID);
    if (answer === 'resist') {
      if (Math.random() < 0.5) this.later(0.8, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'enemyResist'); });
      return;
    }
    const fx = this.lewdFx(ID);
    s.pout = 2;
    const n = this.lewdStackAdd(ID, (KB(this).cheatStack ?? 1) + (fx.jealousStack ?? 0));
    const ab = this.body(a);
    this.fx({ type: 'callout', delay: 0.6, x: ab.x, y: this.head(a).y - 34, text: '……浮気', color: C().ring, size: 18, life: 1.6, rise: 6 });
    this.emit('se', { id: 'sulkySigh', delay: 0.6, tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
    this.later(0.9, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'jealousCheat'); });
    this.lewdWebPoint(a, { jealous: 1 });
    this.emit('log', 'girlNote', { text: `${C().name}が、${enemy?.name ?? 'ほかの子'}への浮気にやきもちを焼いた（恋心 +${n}・すねて、次の胸が強い）` });
  },

  /**
   * 冒険の終わり（lewdAllySettle から）：仲間の心を、少しずつ染める。会ったあとは、連れていかなくても
   *   戻り値：上がった穢れ（1 人あたり）
   */
  loverSettle(went = []) {
    const p = this.p;
    const st = p?.lewdAllies?.[ID];
    if (!st?.met || !lewdAllyAvailable(p, ID, this.B)) return 0;
    const L = this.B.lewdAllies?.lover ?? {};
    const fx = lewdWebFx(p, ID, this.B);
    const k = (L.homeKegare ?? 1) + (fx.homeKegare ?? 0) + (went.includes(ID) ? L.joinKegare ?? 1 : 0) + (this.save.currentRun?.loverVow ? L.vowKegare ?? 3 : 0);
    if (k <= 0) return 0;
    for (const c of Object.values(p.companions ?? {})) if (c && !c.lost) c.kegare = Math.min(100, (c.kegare ?? 0) + k);
    this.lastLoverInfluence = k;
    return k;
  },

  // ================= 技 =================
  /** キスマーク：首すじにしるし（唇に弱く）。見た子が「彼女持ち」に燃える */
  techKissMark(a, s, fx, girls, d) {
    if (d > 1) return false;
    const T = TB(this).kissMark ?? {};
    const hero = this.exp.hero;
    const col = C();
    const burn = girls.filter((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 7)).slice(0, (T.n ?? 2) + (fx.markAdd ?? 0));
    for (const g of burn) { g.girlBoost = (g.girlBoost ?? 1) * (T.boost ?? 1.05); g.noticed = true; g.choiceCooldown = 0; }
    this.gainWeakness?.('mouth', T.weak ?? 0.3, { quiet: true, delay: 0.8 });
    this.addDensity?.(T.density ?? 10);
    const hb = this.body(hero);
    const hh = this.head(hero);
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.emit('charmGlimpse', { speciesId: ID, attr: 'mouth', kind: 'glimpse', tx: a.tx, ty: a.ty });
    this.emit('skillName', { key: 'loverKissMark', title: 'キスマーク', sub: `${col.name}のしるし${burn.length ? `（${burn.map((g) => g.name).join('・')}が燃える）` : ''}`, attr: 'mouth', color: col.ring, holdSec: 1.1 });
    this.fx({ type: 'burst', x: hb.x + 10, y: hh.y + 18, shapes: ['lips'], colors: [col.ring, '#ff3f7f'], count: 6, speed: [5, 20], size: [7, 10], life: 1.6 });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hh.y - 60, text: 'ちゅ〜〜っ♡', color: '#ffffff', size: 22, life: 1.4, rise: 6 });
    this.emit('se', { id: 'kissLayer', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    for (const [i, g] of burn.entries()) {
      if (!this.exp.map.isVisible(g.tx, g.ty)) continue;
      const gb = this.body(g);
      this.fx({ type: 'flow', delay: 0.4 + i * 0.12, from: { x: hb.x, y: hh.y + 18 }, to: { x: gb.x, y: this.head(g).y }, shapes: ['heart', 'lips'], colors: [col.ring, this.theme(g).main], count: 8, life: 0.7, arc: 30, size: [4, 7], glow: true });
    }
    this.lewdSay(a, 'kissMark', { g: burn[0]?.name ?? 'みんな' });
    if (burn[0]) this.lewdGirlSay(burn[0], this.lewdLine(ID, 'kissMarkGirl'), 1.3);
    this.lewdHeroThought(ID, 'kissMarkHero', 1.0);
    this.emit('log', 'girlNote', { text: `${col.name}に、キスマークをつけられた（唇に弱くなる${burn.length ? `・${burn.map((g) => g.name).join('・')}が「彼女持ち」に燃えた（吸う量 ×${(T.boost ?? 1.05).toFixed(2)}）` : ''}）` });
    return true;
  },

  /** うしろからぎゅー：女の子が近いとき、抱きついて動けなくする */
  techHugBack(a, s, fx, girls, d) {
    if (d > 1) return false;
    const T = TB(this).hugBack ?? {};
    const hero = this.exp.hero;
    const g = girls.find((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 6) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1);
    if (!g) return false;
    const col = C();
    const pin = (T.pin ?? 1) + (fx.hugPin ?? 0);
    this.handleEvents?.(this.conditions.addStatus('pinned', pin), g, null);
    this.lewdPull(g, (T.steps ?? 2) + (fx.hugStep ?? 0));
    this.exp.refresh?.();
    const r = this.lewdErode(this.hs.maxMp * (T.mpPct ?? 0.02) * (fx.allMul ?? 1), { delay: 0.5 });
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.emit('charmGlimpse', { speciesId: ID, attr: 'bust', kind: 'glimpse', tx: a.tx, ty: a.ty });
    this.emit('skillName', { key: 'loverHug', title: 'うしろからぎゅー', sub: `${col.name}（${g.name}が寄ってくる）`, attr: 'bust', color: col.ring, holdSec: 1.0 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 46, squash: 0.55, color: col.ring, width: 5, alpha: 0.9, life: 0.8 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'bubble'], colors: [col.ring, col.glow], count: 12, speed: [20, 70], size: [4, 8], life: 0.9, gravity: -30 });
    this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 70, text: 'つかまえた♡', color: '#ffffff', size: 22, life: 1.4, rise: 6 });
    this.emit('se', { id: 'squeezeHug', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.lewdSay(a, 'hugBack', { g: g.name });
    this.lewdHeroThought(ID, 'hugBackHero', 1.0);
    this.emit('log', 'girlNote', { text: `${col.name}に、うしろから抱きつかれた（${pin} ターン動けない・我慢 -${r.mp}。そのあいだに${g.name}が寄ってきた）` });
    return true;
  },

  /** 泥棒猫：仲間が勇者のそばにいると、割りこんで追い払う（仲間の穢れ・加護が遅れる） */
  techShoo(a, s, fx) {
    const T = TB(this).shoo ?? {};
    const hero = this.exp.hero;
    const mates = (this.banterCompanions?.() ?? []).filter((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 2))
      .sort((p, q) => chebyshev(p.tx, p.ty, hero.tx, hero.ty) - chebyshev(q.tx, q.ty, hero.tx, hero.ty));
    const m = mates[0];
    if (!m) return false;
    const cid = m.adv.companion;
    const col = C();
    const name = COMPANIONS[cid]?.name ?? '仲間';
    const k = (T.kegare ?? 2) + (fx.shooKegare ?? 0);
    this.companionKegareAdd?.(cid, k, `${col.short}に「泥棒猫」と言われた`);
    const rc = this.save.currentRun?.companions?.[cid];
    if (rc) rc.buffT = (rc.buffT ?? 0) - (T.buffDelay ?? 2);
    a.setDir?.(m.tx - a.tx, m.ty - a.ty);
    const ab = this.body(a);
    const mb = this.body(m);
    this.emit('anim', { unit: a, tag: 'gesture_lewd' });
    this.emit('skillName', { key: 'loverShoo', title: '泥棒猫', sub: `${col.name} → ${name}`, attr: 'hand', color: col.ring, holdSec: 1.1 });
    this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 30 }, to: { x: mb.x, y: mb.y - 30 }, shapes: ['heartLine', 'dot'], colors: [col.ring, '#8a5a7a'], count: 10, life: 0.6, arc: 14, size: [3, 6] });
    this.fx({ type: 'callout', delay: 0.1, x: mb.x, y: this.head(m).y - 40, text: 'しっしっ', color: col.glow, size: 18, life: 1.2, rise: 8 });
    this.emit('se', { id: 'sulkySigh', tx: a.tx, ty: a.ty, gain: 0.7, ally: true });
    this.lewdSay(a, 'shoo', { c: name });
    this.lewdGirlSay(m, this.lewdLine(ID, 'shooReply'), 1.4);
    this.lewdHeroThought(ID, 'shooHero', 1.6);
    this.lewdWebPoint(a, { jealous: 1 });
    this.emit('log', 'girlNote', { text: `${col.name}が、${name}を「泥棒猫」と追い払った（${name}の穢れ +${k}・加護が ${T.buffDelay ?? 2} ターン遅れる）` });
    return true;
  },

  /** デート（選択肢）：女の子がそばにいないとき・となりで */
  techDate(a, s, fx, girls, d) {
    const hero = this.exp.hero;
    const T = TB(this).date ?? {};
    if (d > 1 || this.choice) return false;
    if (girls.some((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2)) return false;
    if (!girls.some((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 10))) return false;
    const lines = C().lines;
    const deep = this.lewdDeep(ID) && Math.random() < 0.5;
    return this.lewdAskOffer(a, 'allyDateAsk', {
      intro: pickSafe(deep ? lines.dateIntroDeep : lines.dateIntro), acceptLine: pickSafe(lines.dateAccept), resistLine: pickSafe(lines.dateResist), timeoutLine: pickSafe(lines.dateTimeout),
      acceptLabel: 'デートする', resistLabel: '断る'
    }, (res) => this.techDateAnswer(a, res));
  },
  techDateAnswer(a, { answer }) {
    const col = C();
    const T = TB(this).date ?? {};
    const fx = this.lewdFx(ID);
    const s = this.lewdRun(ID);
    const ex = this.exp;
    const hero = ex.hero;
    if (answer === 'resist') {
      this.speak(a, pickSafe(col.lines.dateResist), { bubble: true });
      if (s) s.pout = 2;
      this.emit('se', { id: 'sulkySigh', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
      this.lewdErode(this.hs.maxMp * 0.02, { delay: 0.5 });
      return;
    }
    this.speak(a, pickSafe(answer === 'timeout' ? col.lines.dateTimeout : col.lines.dateAccept), { bubble: true });
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.emit('skillName', { key: 'loverDate', title: 'デート', sub: `${col.name}とふたりきり（のつもり）`, attr: 'hand', color: col.ring, holdSec: 1.4 });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 34, style: 'heart', color: col.ring, sub: col.glow, r: 72, life: 2.6, spin: 0.3 });
    this.fx({ type: 'burst', delay: 0.3, x: hb.x, y: hy - 30, shapes: ['heart', 'heartLine', 'petal'], colors: [col.ring, col.glow, '#ffffff'], count: 20, speed: [20, 70], size: [4, 8], life: 1.6, gravity: 30 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 80, text: 'デートのはじまり♡', color: '#ffffff', size: 22, life: 2.0, rise: 6 });
    this.emit('se', { id: 'heartPop', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.emit('se', { id: 'featherHug', delay: 0.6, tx: a.tx, ty: a.ty, gain: 0.7, ally: true });
    const heal = this.lewdHeal((T.heal ?? 0.1) * (fx.dateHeal ?? 1));
    const pin = (T.pin ?? 2) + (fx.datePin ?? 0);
    this.handleEvents?.(this.conditions.addStatus('pinned', pin), null, null);
    this.addDensity?.(T.density ?? 18);
    const added = this.lewdStackAdd(ID, T.stack ?? 2);
    // 見せつけ：見えている女の子が寄ってくる（強くなる）
    const guests = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.allyRub && !u.bonding && !u.decoyOf && ex.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 10));
    for (const g of guests) {
      this.lewdPull(g, T.steps ?? 3);
      g.girlBoost = (g.girlBoost ?? 1) * (T.boost ?? 1.05);
    }
    ex.refresh?.();
    if (guests[0]) this.lewdGirlSay(guests[0], this.lewdLine(ID, 'dateGirl'), 1.4);
    if (fx.dateRub && guests[0] && s && !s.rub && this.lewdRubOk(guests[0])) s.rubTarget = guests[0].id;   // ウェブ「ダブルデート」
    if (answer === 'accept') this.fallSting?.(0.5);
    this.allyBanterOnTempt?.(a, 'accept');
    this.lewdTechAfter(a, fx, answer === 'accept' ? 2 : 1);
    this.emit('log', 'girlNote', { text: `${col.name}とデートを${answer === 'accept' ? 'した' : 'させられた'}（我慢 +${heal}・${pin} ターン立てない・恋心 +${added}・${guests.length} 人の女の子が見せつけられて寄ってきた）` });
  },

  /** デートの選択肢の説明（lewdTechNotes から） */
  loverTechNotes(a, skillId) {
    if (skillId !== 'allyDateAsk') return null;
    const T = TB(this).date ?? {};
    const fx = this.lewdFx(ID);
    return {
      skill: `${C().name}の技「デート」`,
      resist: '断る（泣きそうになって、我慢が少し削れる）',
      accept: `我慢が ${Math.round((T.heal ?? 0.1) * (fx.dateHeal ?? 1) * 100)}% 戻る。かわりに ${(T.pin ?? 2) + (fx.datePin ?? 0)} ターン立てず、恋心 +${T.stack ?? 2}、見えている女の子たちが見せつけられて寄ってくる（強くなる）。自分から座った：堕ち度が上がる`,
      deliberate: null,
      timeout: '答えないと、座らされる（堕ち度は上がらない）'
    };
  }
};
