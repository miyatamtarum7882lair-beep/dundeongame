// File: src/battle/combatLewdAllyChina.js
// Combat のメソッド群：黒チャイナのおねえさん（エロ味方。2026-12-11 強化。共通は combatLewdAlly.js・台詞は data/dialogue/lewdAllyChina.js）
//   ・マッサージのコース：受けるたびに次の段へ（肩もみ → ツボ押し → 足つぼ → 全身ほぐし → 骨抜き）
//     ツボ押し：しばらく、振りほどく回数がもっと増える／骨抜き：次に捕まると、はじめから、あきらめに傾く
//   ・点穴：女の子が近いとき、首すじを突いて動けなくする（ウェブ「関節技ごっこ」で長く）
//   ・雑あつかい：断る・振りほどくたびに、からかう（ほぐれているほど、言い方がひどい）
//   ・ほぐしっこをした子は、勇者くんのツボを教わっている：その子に捕まると、振りほどく回数が増える
import { chebyshev } from '../dungeon/gridMath.js';
import { LEWD_ALLIES, ALLY_COURSES } from '../data/lewdAllies.js';

const pick = (a) => a?.[Math.floor(Math.random() * a.length)];
const KB = (c) => c.B.lewdAllies?.sign?.china ?? {};
const C = () => LEWD_ALLIES.chinaAlly;

export const lewdChinaMethods = {
  /** マッサージの段の効果（lewdSignAnswer から）。戻り値：記録に足す文 */
  chinaCourse(a, step, fx) {
    const K = KB(this);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const col = C();
    const course = ALLY_COURSES.chinaAlly[step];
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    const notes = [];
    this.emit('charmGlimpse', { speciesId: 'chinaAlly', attr: 'hand', kind: 'glimpse', tx: a.tx, ty: a.ty });
    switch (course.key) {
      case 'shoulder': {   // 肩もみ
        this.emit('anim', { unit: a, tag: 'skinship' });
        for (let i = 0; i < 3; i++) this.fx({ type: 'callout', delay: 0.2 + i * 0.4, x: hb.x + (i % 2 ? 26 : -26), y: hy - 10, text: 'もみ♡', color: col.color, size: 18, life: 0.8, rise: 12 });
        this.fx({ type: 'burst', x: hb.x, y: hy + 10, shapes: ['heart', 'dot'], colors: [col.ring, col.glow], count: 12, speed: [20, 60], size: [3, 7], life: 1.0, gravity: -20 });
        this.emit('se', { id: 'stroke', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
        notes.push('肩の力が抜ける');
        break;
      }
      case 'point': {   // ツボ押し：首すじに、紫の波紋
        this.emit('anim', { unit: a, tag: 'cast' });
        this.fx({ type: 'ring', x: hb.x, y: hy + 6, r: 30, color: col.ring, width: 4, alpha: 0.9, life: 0.6 });
        this.fx({ type: 'ring', delay: 0.2, x: hb.x, y: hy + 6, r: 60, color: col.glow, width: 3, alpha: 0.7, life: 0.8 });
        this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 60, text: 'ぐ〜っ♡', color: col.color, size: 24, life: 1.4, rise: 8 });
        this.emit('se', { id: 'chinaGong', tx: a.tx, ty: a.ty, gain: 0.6, ally: true });
        run.chinaPointUntil = turn + (K.pointTurns ?? 8);
        notes.push(`${K.pointTurns ?? 8} ターン、振りほどく回数 +${K.pointEscape ?? 2}`);
        break;
      }
      case 'foot': {   // 足つぼ
        this.emit('anim', { unit: a, tag: 'cast' });
        this.fx({ type: 'burst', x: hb.x, y: hb.y + 20, shapes: ['star', 'heart'], colors: [col.ring, col.color, '#ffffff'], count: 16, speed: [30, 90], size: [4, 8], life: 0.9, glow: true });
        this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hb.y - 10, text: 'ぐりぐり〜♡', color: col.color, size: 22, life: 1.4, rise: 10 });
        this.emit('se', { id: 'soleStep', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
        this.handleEvents?.(this.conditions.addStatus('pinned', (K.footPin ?? 1) + (fx.signPin ?? 0)), null, null);
        this.gainWeakness?.('foot', K.footWeak ?? 0.3, { quiet: true, delay: 0.8 });
        notes.push('少しのあいだ動けない・足に弱くなる');
        break;
      }
      case 'body': {   // 全身ほぐし：紫のもや
        this.emit('anim', { unit: a, tag: 'skinship' });
        this.fx({ type: 'cloud', from: { x: hb.x, y: hb.y - 10 }, colors: [col.ring, col.glow], count: 14, r: [18, 56], life: 2.0, spread: 30, lift: 14, alpha: 0.45 });
        this.fx({ type: 'swirl', x: hb.x, y: hy + 20, shapes: ['heart', 'dot'], colors: [col.ring, col.glow, '#ffffff'], count: 22, r0: 100, r1: 10, turns: 1.2, life: 1.2, size: [3, 7], glow: true });
        this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 70, text: 'とろ〜ん……♡', color: col.glow, size: 22, life: 1.8, rise: 4 });
        this.emit('se', { id: 'stroke', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
        const pin = (K.bodyPin ?? 2) + (fx.signPin ?? 0);
        this.handleEvents?.(this.conditions.addStatus('pinned', pin), null, null);
        this.lewdStackAdd('chinaAlly', 1);
        notes.push(`${pin} ターン動けない・ほぐれ +1`);
        break;
      }
      default: {   // 骨抜き：次に捕まると、はじめからあきらめに傾く
        this.emit('anim', { unit: a, tag: 'cast' });
        this.fx({ type: 'glyph', x: hb.x, y: hb.y + 32, style: 'star', color: col.ring, sub: col.glow, r: 66, life: 2.2, spin: -1.2 });
        this.fx({ type: 'wash', color: col.ring, alpha: 0.26, mode: 'edge', life: 2.0, inSec: 0.2 });
        this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 90, text: '骨抜き、完了〜♡', color: col.glow, size: 26, life: 2.2, wobble: 0.05 });
        this.emit('se', { id: 'chinaGong', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
        this.lewdStackAdd('chinaAlly', 99);
        run.chinaBoneless = true;
        notes.push('ほぐれがいちばん上まで・次に捕まると、はじめからあきらめに傾く');
      }
    }
    this.emit('skillName', { key: 'chinaCourse', title: `マッサージ「${course.name}」`, sub: `${col.name}のほぐし（${step + 1}／${ALLY_COURSES.chinaAlly.length}）`, attr: 'hand', color: col.ring, holdSec: 1.3 });
    return notes.join('・');
  },

  /** 振りほどく回数に足す分（lewdEscapeAdd から）：ツボ押しの最中・ほぐしっこした子に捕まっている */
  chinaEscapeExtra() {
    const K = KB(this);
    let n = 0;
    if ((this.save.currentRun?.chinaPointUntil ?? -1) >= (this.exp?.turnCount ?? 0)) n += K.pointEscape ?? 2;
    if (this.bound?.binders?.some((b) => b.unit?.allyBlessed === 'chinaAlly')) n += K.blessedEscape ?? 2;
    return n;
  },

  /** 骨抜きのからだで、捕まった（lewdAllyTick から。1 回だけ） */
  chinaBonelessBind(bound) {
    const run = this.save.currentRun;
    if (!run?.chinaBoneless || !bound) return false;
    run.chinaBoneless = false;
    bound.surrenderRate = Math.min(1, (bound.surrenderRate ?? 0) + (KB(this).bonelessSurrender ?? 0.2));
    this.refreshBoundRequirement?.();
    const a = this.lewdAllyUnit('chinaAlly');
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 120, text: '骨抜きのからだ……はじめから、力が入らない', color: C().glow, size: 18, life: 2.0, rise: 6 });
    if (a) this.later(1.0, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'boneless'); });
    this.emit('log', 'girlNote', { text: `骨抜きにされたからだ：捕まった瞬間から、あきらめに傾いている（+${Math.round((KB(this).bonelessSurrender ?? 0.2) * 100)}%）` });
    return true;
  },

  // ================= 点穴 =================
  /** 女の子が近いとき、首すじを突いて動けなくする（lewdCollude から）。戻り値：突いたか */
  chinaTenketsu(a, near, fx) {
    const K = KB(this);
    const hero = this.exp.hero;
    if (!near || chebyshev(near.tx, near.ty, hero.tx, hero.ty) > 2 || chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) return false;
    if (!fx.hold && Math.random() >= (K.tenketsuChance ?? 0.35)) return false;
    const col = C();
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const turns = (K.tenketsuPin ?? 1) + (fx.hold ? 1 : 0);
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.emit('anim', { unit: a, tag: 'cast' });
    this.emit('skillName', { key: 'chinaTenketsu', title: '点穴', sub: `${col.name}（${near.name}が来る）`, attr: 'hand', color: col.ring, holdSec: 1.1 });
    this.fx({ type: 'burst', x: hb.x, y: hy + 4, shapes: ['star'], colors: ['#ffffff', col.glow], count: 10, speed: [60, 160], size: [3, 6], life: 0.5, glow: true });
    for (let i = 0; i < 3; i++) this.fx({ type: 'ring', delay: i * 0.15, x: hb.x, y: hy + 4, r: 24 + i * 22, color: i ? col.glow : col.ring, width: 4 - i, alpha: 0.9 - i * 0.2, life: 0.6 });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 70, text: 'とんっ。', color: '#ffffff', size: 26, life: 1.2, rise: 6 });
    this.emit('se', { id: 'chinaGong', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.handleEvents?.(this.conditions.addStatus('pinned', turns), near, null);
    const added = this.lewdStackAdd('chinaAlly', 1);
    this.later(0.4, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'tenketsu'); });
    this.emit('log', 'girlNote', { text: `${col.name}の点穴（${turns} ターン動けない・ほぐれ +${added}。${near.name}が来る）` });
    return true;
  },

  // ================= 雑あつかい =================
  /** 断った・抵抗したのを、雑にからかう（ほぐれているほど、ひどい） */
  chinaTaunt(a, { key = null, pct = null } = {}) {
    const K = KB(this);
    const fx = this.lewdFx('chinaAlly');
    const relax = this.lewdStacks().relax ?? 0;
    const r = this.lewdErode(this.hs.maxMp * (pct ?? K.tauntMpPct ?? 0.02) * (fx.tauntMul ?? 1) * (fx.allMul ?? 1) * (1 + relax * 0.1), { delay: 0.6 });
    const ab = this.body(a);
    this.fx({ type: 'callout', delay: 0.5, x: ab.x, y: this.head(a).y - 30, text: 'はいはい笑', color: C().glow, size: 16, life: 1.2, rise: 8 });
    this.emit('se', { id: 'insultGiggle', delay: 0.5, tx: a.tx, ty: a.ty, gain: 0.7, ally: true });
    this.later(0.9, () => { if (this.exp.units.includes(a)) this.lewdSay(a, key ?? (relax >= 3 ? 'tauntRelax' : 'taunt')); });
    const rl = fx.tauntRelax ? this.lewdStackAdd('chinaAlly', fx.tauntRelax) : 0;   // ウェブ「ざぁこ♡」
    this.lewdWebPoint(a, { tease: 1 });
    this.emit('log', 'girlNote', { text: `${C().name}に、雑にからかわれた（我慢 -${r.mp}${rl ? `・ほぐれ +${rl}` : ''}）` });
  },

  /** 拘束から抜けた（combatBind.escapeBound から） */
  chinaOnEscape() {
    const a = this.lewdRun('chinaAlly') && this.lewdAllyUnit('chinaAlly');
    if (a) this.chinaTaunt(a, { key: 'heroEscape', pct: KB(this).escapeTauntMpPct ?? 0.03 });
  }
};
