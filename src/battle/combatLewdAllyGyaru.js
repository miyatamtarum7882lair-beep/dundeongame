// File: src/battle/combatLewdAllyGyaru.js
// Combat のメソッド群：おっぱいギャルちゃん（エロ味方。2026-12-11 強化。共通は combatLewdAlly.js・台詞は data/dialogue/lewdAllyGyaru.js）
//   ・おっぱいの誘い：受けるたびに次の段へ（腕にむにゅ → 谷間に顔うずめ → ぱふぱふ → おっぱい魔法）
//   ・感度の魔法：敏感の数で段が変わる（感度あーっぷ → 耳ぞわぞわ → 全身びんかん：しばらく、吸われる量 ×hotMul）
//   ・悪い選択へのそそのかし：敵の子の誘いの画面に「受けちゃえ♡」が出る。受けると甘い濃さ（ウェブで敏感も）、断るとすねて、次の胸が強い
//   ・敏感が重なると、ウェブが無くても、ささやきが弱い耳なめになる
import { chebyshev } from '../dungeon/gridMath.js';
import { LEWD_ALLIES, ALLY_COURSES, GYARU_MAGIC } from '../data/lewdAllies.js';

const pick = (a) => a?.[Math.floor(Math.random() * a.length)];
const GB = (c) => c.B.lewdAllies?.sign?.gyaru ?? {};
const C = () => LEWD_ALLIES.gyaruAlly;

export const lewdGyaruMethods = {
  /** おっぱいの段の効果（lewdSignAnswer から）。戻り値：記録に足す文 */
  gyaruCourse(a, step, fx) {
    const G = GB(this);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ab = this.body(a);
    const col = C();
    const course = ALLY_COURSES.gyaruAlly[step];
    const notes = [];
    this.emit('charmGlimpse', { speciesId: 'gyaruAlly', attr: 'bust', kind: step >= 2 ? 'strong' : 'glimpse', tx: a.tx, ty: a.ty });
    switch (course.key) {
      case 'arm': {   // 腕にむにゅ
        this.emit('anim', { unit: a, tag: 'skinship' });
        this.fx({ type: 'burst', x: (ab.x + hb.x) / 2, y: hb.y - 30, shapes: ['heart', 'bubble'], colors: [col.ring, col.color, '#ffffff'], count: 16, speed: [30, 90], size: [5, 9], life: 1.0, gravity: -30, glow: true });
        this.fx({ type: 'callout', delay: 0.2, x: (ab.x + hb.x) / 2, y: hy - 60, text: 'むにゅ〜♡', color: col.color, size: 24, life: 1.4, rise: 10 });
        this.emit('se', { id: 'pafuBounce', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
        this.handleEvents?.(this.conditions.addStatus('tempted', G.temptTurns ?? 1), null, null);
        this.addDensity?.(G.bustDensity ?? 12);
        notes.push('ぼうっとする・甘い濃さ +');
        break;
      }
      case 'face': {   // 谷間に顔うずめ
        this.emit('anim', { unit: a, tag: 'charm' });
        this.fx({ type: 'swirl', x: hb.x, y: hy, shapes: ['heart', 'bubble'], colors: [col.ring, '#ffd6ec', col.color], count: 22, r0: 110, r1: 6, turns: 1.2, life: 1.1, size: [5, 10], glow: true });
        this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 70, text: 'むぎゅ〜っ♡', color: col.color, size: 26, life: 1.6, wobble: 0.05 });
        this.emit('se', { id: 'boobDive', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
        this.handleEvents?.(this.conditions.addStatus('gazeLocked', G.faceGaze ?? 2), null, null);
        this.addDensity?.(Math.round((G.bustDensity ?? 12) * 1.5));
        notes.push(`${G.faceGaze ?? 2} ターン目が離せない・甘い濃さ ++`);
        break;
      }
      case 'pafu': {   // ぱふぱふ：左右から
        this.emit('anim', { unit: a, tag: 'skinship' });
        for (let i = 0; i < 3; i++) {
          const side = i % 2 ? 1 : -1;
          this.fx({ type: 'callout', delay: 0.25 + i * 0.45, x: hb.x + side * 36, y: hy - 30 - i * 8, text: 'ぱふっ♡', color: i % 2 ? col.color : col.ring, size: 22, life: 0.9, rise: 12 });
          this.fx({ type: 'burst', delay: 0.25 + i * 0.45, x: hb.x + side * 26, y: hy, shapes: ['heart', 'bubble'], colors: [col.ring, '#ffffff'], count: 8, speed: [30, 80], size: [4, 8], life: 0.7, glow: true });
          this.emit('se', { id: 'pafuBounce', delay: 0.25 + i * 0.45, tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
        }
        this.fx({ type: 'wash', delay: 0.3, color: col.ring, alpha: 0.18, mode: 'edge', life: 1.6, inSec: 0.2 });
        this.handleEvents?.(this.conditions.addStatus('gazeLocked', G.pafuGaze ?? 2), null, null);
        this.gainWeakness?.('bust', G.pafuBustWeak ?? 0.3, { quiet: true, delay: 1.4 });
        this.lewdStackAdd('gyaruAlly', 1);
        notes.push(`${G.pafuGaze ?? 2} ターン目が離せない・胸に弱くなる・敏感 +1`);
        break;
      }
      default: {   // おっぱい魔法：胸の中で、感度の魔法
        this.emit('anim', { unit: a, tag: 'cast' });
        this.fx({ type: 'glyph', x: hb.x, y: hb.y + 32, style: 'star', color: col.color, sub: col.ring, r: 64, life: 2.2, spin: 1.4 });
        this.fx({ type: 'glyph', delay: 0.2, x: hb.x, y: hb.y + 32, style: 'heart', color: col.ring, sub: '#ffffff', r: 40, life: 2.0, spin: -1 });
        this.fx({ type: 'swirl', x: hb.x, y: hy, shapes: ['star', 'heart'], colors: [col.color, col.ring, '#ffffff'], count: 32, r0: 20, r1: 150, turns: 1.4, life: 1.4, size: [5, 10], glow: true });
        this.fx({ type: 'wash', color: col.ring, alpha: 0.26, mode: 'edge', life: 2.0, inSec: 0.2 });
        this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 90, text: 'おっぱい魔法、完成〜♡', color: col.color, size: 26, life: 2.2, wobble: 0.05 });
        this.emit('se', { id: 'idolSparkle', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
        this.lewdStackAdd('gyaruAlly', 99);
        this.gainWeakness?.('bust', G.magicBustWeak ?? 0.5, { quiet: true, delay: 1.2 });
        this.gainWeakness?.('ear', G.magicEarWeak ?? 0.5, { quiet: true, delay: 1.5 });
        notes.push('敏感がいちばん上まで・胸と耳に弱くなる');
      }
    }
    this.emit('skillName', { key: 'gyaruCourse', title: `おっぱい「${course.name}」`, sub: `${col.name}の誘惑（${step + 1}／${ALLY_COURSES.gyaruAlly.length}）`, attr: 'bust', color: col.ring, holdSec: 1.3 });
    return notes.join('・');
  },

  // ================= 感度の魔法 =================
  /** 勝手にかかる。敏感の数で段が変わる */
  gyaruMagic(a, fx) {
    const G = GB(this);
    const col = C();
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const sense = this.lewdStacks().sense ?? 0;
    const [t1, t2] = G.tiers ?? [2, 4];
    const tier = sense >= t2 ? 2 : sense >= t1 ? 1 : 0;
    const M = GYARU_MAGIC[tier];
    const added = this.lewdStackAdd('gyaruAlly', 1);
    this.emit('anim', { unit: a, tag: 'cast' });
    this.emit('skillName', { key: 'gyaruMagic', title: `感度の魔法「${M.name}」`, sub: col.name, attr: 'mouth', color: col.ring, holdSec: 1.1 });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 30, style: tier === 2 ? 'star' : 'heart', color: col.ring, sub: col.color, r: 46 + tier * 14, life: 1.2 + tier * 0.4, spin: 1 + tier * 0.4 });
    this.fx({ type: 'flow', from: this.head(a), to: { x: hb.x + (tier === 1 ? 12 : 0), y: hy }, shapes: ['heart', 'star'], colors: [col.ring, col.color, '#ffffff'], count: 14 + tier * 8, life: 0.7, spanSec: 0.5, arc: 40, size: [4, 8], glow: true });
    this.emit('se', { id: tier === 2 ? 'idolSparkle' : 'temptPrelude', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
    this.speak(a, pick(M.lines), { bubble: this.exp.map.isVisible(a.tx, a.ty) });
    let extra = '';
    if (tier >= 1) {   // 耳ぞわぞわ：耳が弱くなる・ぼうっとする
      this.gainWeakness?.('ear', (G.earWeak ?? 0.3) + (fx.earWeak ?? 0), { quiet: true, delay: 0.9 });
      this.handleEvents?.(this.conditions.addStatus('tempted', 1), null, null);
      this.fx({ type: 'callout', delay: 0.5, x: hb.x + 34, y: hy - 30, text: 'ぞわぞわ……♡', color: col.color, size: 18, life: 1.2, rise: 8 });
      extra += '・耳が弱くなる・ぼうっとする';
    } else if (fx.earWeak) {
      this.gainWeakness?.('ear', fx.earWeak, { quiet: true, delay: 0.9 });
      extra += '・耳が弱くなる';
    }
    if (tier === 2) {   // 全身びんかん：しばらく、吸われる量 ×hotMul
      const run = this.save.currentRun;
      run.senseHotUntil = (this.exp.turnCount ?? 0) + (G.hotTurns ?? 3) + (fx.hotAdd ?? 0);
      this.addDensity?.(G.hotDensity ?? 20);
      this.fx({ type: 'wash', color: col.ring, alpha: 0.24, mode: 'edge', life: 1.6, inSec: 0.1 });
      this.fx({ type: 'speedLines', delay: 0.2, x: hb.x, y: hb.y, color: col.ring, count: 40, alpha: 0.35 });
      this.later(1.2, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'senseHot'); });
      extra += `・全身びんかん（${(G.hotTurns ?? 3) + (fx.hotAdd ?? 0)} ターン、吸われる量 ×${G.hotMul ?? 1.3}）`;
    }
    const mul = this.lewdDrainMul();
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 118, text: `敏感 ${this.lewdStacks().sense}・吸われる量 ×${mul.toFixed(2)}`, color: col.ring, size: 17, life: 1.8, rise: 8 });
    this.lewdWebPoint(a, { sense: 1 });
    this.emit('log', 'girlNote', { text: `${col.name}の感度の魔法「${M.name}」（敏感 +${added}${extra}）` });
  },

  /** 全身びんかんの最中か */
  gyaruHot() {
    return (this.save.currentRun?.senseHotUntil ?? -1) >= (this.exp?.turnCount ?? 0);
  },

  // ================= 悪い選択へのそそのかし =================
  /** 敵の子の誘いが出た（combatChoice.offerChoice から）：そばにいれば「受けちゃえ♡」。選択肢の説明にも書く */
  gyaruChoiceOffered(enemy, info) {
    const a = this.lewdRun('gyaruAlly') && this.lewdAllyUnit('gyaruAlly');
    if (!a || enemy?.adv?.lewdAlly || !info?.notes) return;
    const hero = this.exp.hero;
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 4) return;
    const urge = this.lewdFx('gyaruAlly').urge;
    info.notes = {
      ...info.notes,
      accept: `${info.notes.accept ?? ''}　♥ギャルちゃん「受けちゃえ♡」：甘い濃さ +${urge ? '・敏感 +1' : ''}`,
      resist: `${info.notes.resist ?? ''}　ギャルちゃんがすねて、次の胸が強くなる`
    };
    this.later(0.6, () => {
      if (!this.exp.units.includes(a)) return;
      const ab = this.body(a);
      this.fx({ type: 'bubble', x: ab.x, y: this.head(a).y - 26, text: pick(C().lines.urgePrelude), color: C().ring, life: 2.0 });
      this.emit('anim', { unit: a, tag: 'charm' });
    });
  },

  /** 敵の子の誘いに答えた：受けた＝ごほうび（甘い濃さ・ウェブで敏感）・断った＝すねる */
  gyaruOnEnemyChoice(answer) {
    const a = this.lewdRun('gyaruAlly') && this.lewdAllyUnit('gyaruAlly');
    if (!a) return;
    const G = GB(this);
    const s = this.lewdRun('gyaruAlly');
    if (answer === 'resist') {
      s.pout = G.poutTurns ?? 2;
      this.later(0.6, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'poutResist'); });
      return;
    }
    this.addDensity?.(G.urgeDensity ?? 8);
    const n = this.lewdFx('gyaruAlly').urge ? this.lewdStackAdd('gyaruAlly', 1) : 0;
    const ab = this.body(a);
    this.fx({ type: 'burst', delay: 0.5, x: ab.x, y: this.head(a).y, shapes: ['heart', 'star'], colors: [C().ring, C().color], count: 12, speed: [40, 100], size: [4, 8], life: 0.9, glow: true });
    this.later(0.6, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'urge'); });
    this.emit('log', 'girlNote', { text: `${C().name}に「受けちゃえ」と押された（甘い濃さ +${n ? '・敏感 +1' : ''}）` });
  }
};
