// File: src/battle/combatLewdAllyMaid.js
// Combat のメソッド群：ご奉仕メイドちゃん（エロ味方。2026-12-11 強化。共通は combatLewdAlly.js・台詞は data/dialogue/lewdAllyMaid.js）
//   ・ご奉仕のフルコース：お世話の誘いは、受けるたびに次の段へ（あーん → 耳かき → ひざまくら → 添い寝 → ずっと、おそばに）
//     段ごとに、えさ（我慢の戻り）が増え、そのぶん重くなる。「ずっと、おそばに」のあとは、すぐに「帰りましょう」
//   ・やきもち：ほかの子の誘いに乗る・ほかの子に捕まる・ほかの子で果てると、たまる。たまりきると「上書きのお世話」（選べない）
//   ・帰りましょう：断られるほど、甘く、強く誘い直す（ウェブ「おうちに帰りましょう」が無くても、甘やかされがたまれば聞いてくる）
//   ・ほかの子で果てたら、お片付け（やきもち・甘やかされ）
import { chebyshev } from '../dungeon/gridMath.js';
import { LEWD_ALLIES, ALLY_COURSES } from '../data/lewdAllies.js';
import { pickSafe } from '../core/util.js';

const MB = (c) => c.B.lewdAllies?.sign?.maid ?? {};
const C = () => LEWD_ALLIES.maidAlly;

export const lewdMaidMethods = {
  /** ご奉仕の段の効果（lewdSignAnswer から。受けた・黙っていた）。戻り値：記録に足す文 */
  maidCourse(a, step, fx) {
    const M = MB(this);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ah = this.head(a);
    const col = C();
    const course = ALLY_COURSES.maidAlly[step];
    const notes = [];
    switch (course.key) {
      case 'feed': {   // あーん：スプーンで、ハートを口もとへ
        this.emit('anim', { unit: a, tag: 'cast' });
        this.fx({ type: 'flow', from: { x: ah.x, y: ah.y + 20 }, to: { x: hb.x, y: hy + 6 }, shapes: ['heart', 'dot'], colors: ['#ffffff', col.ring, '#ffd6ec'], count: 12, life: 0.6, spanSec: 0.7, arc: -30, size: [4, 8], glow: true });
        this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 70, text: 'はい、あーん♡', color: '#ffffff', size: 24, life: 1.4, rise: 10 });
        this.emit('se', { id: 'teacupClink', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
        this.addDensity?.((M.density ?? 10) * (fx.careDensity ?? 1));
        notes.push('甘い濃さ +');
        break;
      }
      case 'ear': {   // 耳かき：耳もとへ、白いリボンの流れ
        this.emit('anim', { unit: a, tag: 'skinship' });
        this.fx({ type: 'flow', from: ah, to: { x: hb.x + 10, y: hy - 2 }, shapes: ['ribbon', 'heartLine'], colors: ['#ffffff', col.ring], count: 10, life: 0.7, spanSec: 0.8, arc: 16, size: [4, 7], glow: true });
        this.fx({ type: 'callout', delay: 0.3, x: hb.x + 30, y: hy - 60, text: 'かり、かり……ふーっ♡', color: '#ffe0ee', size: 20, life: 1.6, rise: 8 });
        this.emit('se', { id: 'sweetWhisper', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
        this.handleEvents?.(this.conditions.addStatus('tempted', 1 + (fx.temptAdd ?? 0)), null, null);
        this.gainWeakness?.('ear', M.earWeak ?? 0.3, { quiet: true });
        notes.push('ぼうっとする・耳が弱くなる');
        break;
      }
      case 'lap': {   // ひざまくら：足もとにリボンの印・花びら。女の子たちが寄ってくる
        this.emit('anim', { unit: a, tag: 'cast' });
        this.fx({ type: 'glyph', x: hb.x, y: hb.y + 34, style: 'ribbon', color: col.ring, sub: '#ffffff', r: 54, life: 2.2, spin: 0.5 });
        this.fx({ type: 'burst', x: hb.x, y: hy - 40, shapes: ['petal', 'heart'], colors: ['#ffd6ec', col.ring, '#ffffff'], count: 20, speed: [20, 70], size: [4, 8], life: 1.6, gravity: 30 });
        this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 70, text: 'いい子、いい子……♡', color: '#ffffff', size: 22, life: 1.8, rise: 6 });
        this.emit('se', { id: 'pamperHum', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
        const pin = (M.lapPin ?? 2) + (fx.signPin ?? 0);
        this.handleEvents?.(this.conditions.addStatus('pinned', pin), null, null);
        const n = this.maidLure(M.lapLure ?? 2);
        notes.push(`${pin} ターン起き上がれない${n ? `・女の子 ${n} 人が寄ってきた` : ''}`);
        break;
      }
      case 'sleep': {   // 添い寝：桃色のもや・寝息
        this.emit('anim', { unit: a, tag: 'skinship' });
        this.fx({ type: 'cloud', from: { x: hb.x, y: hy + 10 }, colors: ['#ffb8d8', '#ffe0ee'], count: 14, r: [20, 60], life: 2.4, spread: 30, lift: 12, alpha: 0.5 });
        this.fx({ type: 'wash', color: '#ff9fc8', alpha: 0.16, mode: 'full', life: 2.0, inSec: 0.4 });
        this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 70, text: 'すぅ……すぅ……♡', color: '#ffe0ee', size: 22, life: 2.2, rise: 4 });
        this.fx({ type: 'callout', delay: 1.0, x: this.body(a).x, y: ah.y - 40, text: 'とん、とん……♡', color: col.ring, size: 18, life: 1.6, rise: 4 });
        this.emit('se', { id: 'lullaby', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
        const pin = (M.sleepPin ?? 2) + (fx.signPin ?? 0);
        this.handleEvents?.(this.conditions.addStatus('pinned', pin), null, null);
        this.addDensity?.((M.sleepDensity ?? 25) * (fx.careDensity ?? 1));
        this.lewdStackAdd('maidAlly', 1);
        notes.push(`${pin} ターン、うとうと動けない・甘い濃さ ++・甘やかされ +1`);
        break;
      }
      default: {   // ずっと、おそばに：甘やかされがいちばん上まで。すぐに「帰りましょう」
        this.emit('anim', { unit: a, tag: 'skinship' });
        this.fx({ type: 'swirl', x: hb.x, y: hy, shapes: ['ribbon', 'heart', 'petal'], colors: ['#ffffff', col.ring, '#ffd6ec'], count: 34, r0: 160, r1: 10, turns: 1.6, life: 1.6, size: [5, 10], glow: true });
        this.fx({ type: 'wash', color: col.ring, alpha: 0.24, mode: 'edge', life: 2.2, inSec: 0.2 });
        this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 90, text: 'ずっと、おそばに……♡', color: '#ffffff', size: 26, life: 2.4, wobble: 0.04 });
        this.emit('se', { id: 'maidBell', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
        this.lewdStackAdd('maidAlly', 99);
        const s = this.lewdRun('maidAlly');
        if (s) s.homeForce = true;
        this.later(2.6, () => { if (this.exp.units.includes(a)) this.maidHomeAsk(a, { force: true }); });
        notes.push('甘やかされがいちばん上まで・「帰りましょう」が来る');
      }
    }
    this.emit('skillName', { key: 'maidCourse', title: `ご奉仕「${course.name}」`, sub: `${col.name}のお世話（${step + 1}／${ALLY_COURSES.maidAlly.length}）`, attr: 'hand', color: col.ring, holdSec: 1.3 });
    return notes.join('・');
  },

  /** ひざまくらのあいだに、見えている女の子たちが寄ってくる（steps 歩）。戻り値：寄ってきた人数 */
  maidLure(steps = 2) {
    const ex = this.exp;
    const hero = ex.hero;
    let n = 0;
    for (const g of ex.units) {
      if (g.kind !== 'enemy' || g.hp <= 0 || g.allyRub || g.bonding || !ex.map.isVisible(g.tx, g.ty)) continue;
      const d0 = chebyshev(g.tx, g.ty, hero.tx, hero.ty);
      if (d0 <= 1 || d0 > 8) continue;
      for (let i = 0; i < steps && chebyshev(g.tx, g.ty, hero.tx, hero.ty) > 1; i++) ex.stepTowardUnit(g, hero);
      if (chebyshev(g.tx, g.ty, hero.tx, hero.ty) < d0) { n += 1; g.noticed = true; }
    }
    if (n) this.exp.refresh?.();
    return n;
  },

  // ================= やきもち =================
  /** やきもちを足す（ほかの子の誘いに乗った・捕まった・果てた）。たまりきると、上書きのお世話 */
  maidJealous(n = 1, reason = '') {
    const s = this.lewdRun('maidAlly');
    const a = this.lewdAllyUnit('maidAlly');
    if (!s || !a) return;
    s.jealous = (s.jealous ?? 0) + n;
    const max = MB(this).jealousMax ?? 3;
    const ab = this.body(a);
    this.fx({ type: 'callout', delay: 0.5, x: ab.x, y: this.head(a).y - 34, text: `むぅ……${'♥'.repeat(Math.min(max, s.jealous))}${'♡'.repeat(Math.max(0, max - s.jealous))}`, color: '#ff4f9a', size: 16, life: 1.6, rise: 8 });
    if (s.jealous >= max) s.jealousPending = true;
    else this.later(0.9, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'jealous'); });
    if (reason) this.emit('log', 'girlNote', { text: `${C().name}のやきもち（${reason}）：${Math.min(max, s.jealous)}／${max}${s.jealous >= max ? '……上書きのお世話が来る' : ''}` });
  },

  /** 上書きのお世話：選べない。ほかの子の匂いを、甘やかしで上書きする */
  maidJealousBurst(a) {
    const s = this.lewdRun('maidAlly');
    if (!s) return false;
    const M = MB(this);
    const ex = this.exp;
    const hero = ex.hero;
    s.jealous = 0;
    s.jealousPending = false;
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) {
      const spot = ex.freeNear(hero.tx, hero.ty);
      if (spot && !(spot.x === hero.tx && spot.y === hero.ty)) this.walkUnitTo?.(a, spot.x, spot.y, { stepSec: 0.12, maxSec: 0.5 });
    }
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    const col = C();
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.emit('skillName', { key: 'maidJealous', title: '上書きのお世話', sub: `${col.name}のやきもち`, attr: 'hand', color: '#ff4f9a', holdSec: 1.4 });
    this.fx({ type: 'wash', color: '#ff4f9a', alpha: 0.22, mode: 'edge', life: 1.6, inSec: 0.1 });
    this.fx({ type: 'swirl', x: hb.x, y: hy, shapes: ['heart', 'ribbon'], colors: ['#ff4f9a', '#ffffff', col.ring], count: 26, r0: 40, r1: 130, turns: 1.2, life: 1.2, size: [5, 10], glow: true });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 96, text: 'ほかの子の匂い、上書きです……♡', color: '#ffe0ee', size: 20, life: 2.0, rise: 6 });
    this.emit('se', { id: 'sulkySigh', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.emit('se', { id: 'featherHug', delay: 0.5, tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
    this.speak(a, pickSafe(col.lines.jealousBurst), { bubble: true });
    const added = this.lewdStackAdd('maidAlly', 1);
    this.addDensity?.(M.jealousDensity ?? 15);
    this.handleEvents?.(this.conditions.addStatus('pinned', M.jealousPin ?? 1), null, null);
    const r = this.lewdErode(this.hs.maxMp * 0.03, { delay: 0.6 });
    this.lewdWebPoint(a, { doting: 1 });
    this.emit('log', 'girlNote', { text: `${col.name}の、上書きのお世話（選べない。甘やかされ +${added}・${M.jealousPin ?? 1} ターン動けない・我慢 -${r.mp}）` });
    return true;
  },

  // ================= 帰りましょう =================
  /** 「帰りましょう」（受けると、冒険をやめて拠点へ）。force：「ずっと、おそばに」のあと */
  maidHomeAsk(a, { force = false } = {}) {
    const fx = this.lewdFx('maidAlly');
    const H = this.B.lewdAllies?.home ?? {};
    const s = this.lewdRun('maidAlly');
    if (!s || !this.lewdCanTease()) return false;
    const need = fx.homeAsk ? (H.need ?? 2) : (MB(this).homeNeedBase ?? 4);
    if (!force && ((this.lewdStacks().doting ?? 0) < need || Math.random() >= (H.chance ?? 0.5))) return false;
    const lines = C().lines;
    const k = s.homeRefused ?? 0;
    const intro = pickSafe(k >= 2 ? lines.homeIntro3 : k >= 1 ? lines.homeIntro2 : lines.homeIntro);
    a.choiceCooldown = 0;
    this.lewdAskPending = { skillId: 'allyHomeAsk', allyId: 'maidAlly', intro, acceptLine: pickSafe(lines.homeAccept), resistLine: pickSafe(lines.homeResist), timeoutLine: pickSafe(lines.homeResist) };
    if (!this.offerChoice(a, 'allyHomeAsk', (res) => this.maidHomeAnswer(a, res))) { this.lewdAskPending = null; return false; }
    s.homeForce = false;
    return true;
  },
  maidHomeAnswer(a, { answer }) {
    this.lewdAskPending = null;
    const col = C();
    const s = this.lewdRun('maidAlly');
    if (answer !== 'accept') {
      if (s) { s.homeRefused = (s.homeRefused ?? 0) + 1; s.pout = 2; }
      this.speak(a, pickSafe(col.lines.homeResist), { bubble: true });
      this.emit('se', { id: 'sulkySigh', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
      this.lewdErode(this.hs.maxMp * 0.02, { delay: 0.5 });   // 断るのも、しみる
      return;
    }
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.speak(a, pickSafe(col.lines.homeAccept), { bubble: true });
    this.fx({ type: 'wash', color: col.ring, alpha: 0.3, mode: 'full', life: 1.8, inSec: 0.6 });
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 90, text: '手を引かれて……冒険を、やめた', color: '#ffe0ee', size: 22, life: 2.0, rise: 6 });
    this.emit('se', { id: 'maidBell', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.fallSting?.(0.8);
    this.lewdWebPoint(a, { doting: 2 });
    this.emit('log', 'girlNote', { text: `${col.name}に手を引かれて、冒険をやめて帰った` });
    this.later(1.8, () => { if (!this.exp.base) this.exp.retreatToBase?.(); });
  },

  /** ほかの子で果てた：お片付け（やきもち +2・甘やかされ +1） */
  maidCleanUp(a) {
    const col = C();
    this.lewdSay(a, 'cleanUp');
    const added = this.lewdStackAdd('maidAlly', 1);
    this.maidJealous(2, 'ほかの子で果てた');
    const ab = this.body(a);
    this.fx({ type: 'burst', delay: 0.4, x: ab.x, y: this.head(a).y, shapes: ['bubble', 'heart'], colors: ['#ffffff', col.ring], count: 12, speed: [20, 60], size: [4, 8], life: 1.2, gravity: -20 });
    if (added) this.emit('log', 'girlNote', { text: `${col.name}の、お片付け（甘やかされ +${added}）` });
  }
};
