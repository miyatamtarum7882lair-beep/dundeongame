// File: src/battle/girls/stage3/backBunny.js
// 背後のバニー（docs/stage3/design.md 5-9）のしくみ。背中に胸、力が抜けたら手で（負けの証は付けない）
//   背後からの技が、とても強い（×back.mul）。すり抜け（bkSlip）で、主人公の背中側へ回り込む
//   二段構え：胸の技を背後から当てると「脱力」。脱力しているところへ手の技は ×back.limpMul
//   リアルタイム：彼女が背後のすぐ後ろにいると、頭の上に「うしろ！」と warnSec 秒の時間制限。振り向かないと、胸を押し当てられる（脱力）
//   またね（bkWave）：手を振って、するりと離れる
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { behindHero, sayLater, pick } from '../common.js';

const ID = 'backBunny';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).back;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）
const BUST = ['bkPress', 'bkBind', 'bkUlt', 'bkCenter'];
const HAND = ['bkStroke', 'bkBig'];

/** 背中に胸を押し当てて、力を抜く */
function pressBack(c, e) {
  c.handleEvents(c.conditions.addStatus('handLed', 2), e, 'bkPress');
  const hero = c.exp.hero;
  const hb = c.body(hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 70, text: '背中に、やわらかいのが……力が抜ける', color: '#e6e6ff', size: 18, life: 1.6 });
  c.gimmickDrain(e, 0.04, 'bust', '背中に、ぴとっ');
}

export const backBunnyKit = {
  id: ID,

  drainMul(e, skillId) {
    let m = behindHero(this, e) ? cfg(this).mul : 1;
    if (HAND.includes(skillId) && this.conditions.has('handLed')) m *= cfg(this).limpMul;
    return m;
  },

  skillHit(e, pl) {
    const { skillId } = pl;
    if (BUST.includes(skillId) && behindHero(this, e)) this.handleEvents(this.conditions.addStatus('handLed', 2), e, skillId);
    if (skillId === 'bkSlip') this.blinkBehind(e);
    if (skillId === 'bkWave') {
      for (let i = 0; i < 2; i++) this.exp.fleeStep?.(e, [this.exp.hero]);
      sayLater(this, e, 0.2, pick(SYS.bye));
    }
  },

  /** リアルタイム：背後にいると、時間制限つきの「うしろ！」 */
  realtime(dt) {
    const hero = this.exp.hero;
    if (!hero || this.bound || this.solo || this.defeated || this.choice || this.climax.isClimax()) return;
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0) continue;
      const behind = chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1 && behindHero(this, e);
      if (!behind) { e.bkWarn = null; continue; }
      if (e.bkWarn == null) {
        e.bkWarn = cfg(this).warnSec;
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: `うしろ！（${cfg(this).warnSec} 秒）`, color: '#e6e6ff', size: 22, life: cfg(this).warnSec, wobble: 0.06 });
        this.emit('se', { id: 'warning', gain: 0.6 });
        if (Math.random() < 0.5) this.speak(e, pick(SYS.behind));
        continue;
      }
      e.bkWarn -= dt;
      if (e.bkWarn > 0) continue;
      e.bkWarn = 99;   // 押し当ては、背後にいるあいだ 1 回だけ
      pressBack(this, e);
    }
  },

  weights(e, actions, dist) {
    const behind = behindHero(this, e);
    for (const a of actions) {
      if (a.skillId === 'bkSlip') a.weight *= behind ? 0.2 : 2.5;
      if (HAND.includes(a.skillId)) a.weight *= this.conditions.has('handLed') ? 3 : 0.5;
      if (a.skillId === 'bkBig') a.weight = this.conditions.has('handLed') && dist <= 1 ? a.weight * 2 : 0;
      if (a.category === 'bind') a.weight *= behind ? 2 : 0.3;
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};
