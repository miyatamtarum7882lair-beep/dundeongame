// File: src/battle/combatWeakness.js
// Combat のメソッド群：永続デバフ「◯◯に弱い」（data/weaknesses.js・battle/weakness.js）。
//   付く：果てるたびに、その果て方と、果てさせた部位の弱さが step% ずつ（weaknessOnClimax）。負けたら、とどめの部位（weaknessOnDefeat）
//   効く：吸われる量 ×（部位の弱さ）×（いまの場面の弱さ）×（すべてのドレインの倍率）（weakDrainMul）
//   子ごとのしくみ・スキルウェブからは gainWeakness(id, pct) で足す（投げキッスが当たるたびに「唇に弱い」+3% など）
import { WEAKNESSES, CLIMAX_KIND_WEAKNESS } from '../data/weaknesses.js';
const BEAM_SKILLS = new Set(['bunnyBeam', 'bunnyWide', 'bunnyZero', 'bunnyUltFull', 'bunnyUltCenter']);   // セクシービーム（専用デバフ「セクシービームに弱い」）
import { addWeakness, attrWeakMul, weakMul, weakPct, globalWeakMul } from './weakness.js';
import { hasCharmAttr } from '../data/charmAttrs.js';
import { relicEff } from './heroBonus.js';
import { rareOn } from './rareSkill.js';

export const weaknessMethods = {
  /**
   * 弱さを足す。pct（%）が無ければ step。見せる：quiet でなければ、頭上とログに出す
   * @returns {{ id, before, after }|null}
   */
  gainWeakness(id, pct = this.B.weakness.step, { quiet = false, delay = 0.6 } = {}) {
    const ev = addWeakness(this.p, this.B, id, pct);
    if (!ev) return null;
    const def = WEAKNESSES[id];
    this.debuffEpoch = (this.debuffEpoch ?? 0) + 1;
    if (ev.special) {   // イベントの専用デバフ：刻まれる（大きく・金の縁）
      const hero = this.exp.hero;
      if (hero) {
        const hb = this.body(hero);
        this.fx({ type: 'callout', delay, x: hb.x, y: this.head(hero).y - 150, text: `【専用】${def.label}が刻まれた`, color: '#ffd36b', size: 26, life: 3.0, wobble: 0.06, ...(this.debuffAnchor?.() ?? {}) });
        this.fx({ type: 'wash', delay, color: def.color, alpha: 0.3, mode: 'edge', life: 1.6, inSec: 0.1 });
      }
      this.deepenDebuff?.(`weak:${id}`, `【専用】${def.label}`);
      this.emit('se', { id: 'debuffDeepen', delay, gain: 1.1 });
      this.emit('log', 'girlNote', { text: `専用の永続デバフ「${def.label}」が刻まれた（${def.desc} +${ev.after}%）` });
      this.emit('persist');
      return ev;
    }
    this.deepenDebuff?.(`weak:${id}`, `${def.label} +${Math.round(ev.after)}%`);
    const marked = !quiet && this.climaxMark?.(`${def.label} +${round1(ev.after - ev.before)}%（${round1(ev.after)}%）`, def.color);
    if (!quiet) {
      const hero = this.exp.hero;
      if (hero && !marked) {
        const hb = this.body(hero);
        this.fx({ type: 'callout', delay, x: hb.x + 60, y: this.head(hero).y - 140, text: `${def.label} +${round1(ev.after - ev.before)}%（${round1(ev.after)}%）`, color: def.color, size: 18, life: 2.0, rise: 14, ...(this.debuffAnchor?.() ?? {}) });
      }
      this.emit('log', 'weaknessUp', { label: def.label, add: round1(ev.after - ev.before), pct: round1(ev.after) });
    }
    this.emit('persist');
    return ev;
  },

  /** 果てた：その果て方の弱さと、果てさせた子たちの部位の弱さ（同じ部位は 1 回） */
  weaknessOnClimax(ck) {
    const out = [];
    let kindWeak = CLIMAX_KIND_WEAKNESS[ck?.kind];
    // 二人以上に拘束されて果てた：果て方が「拘束で果てる」でも、囲まれると弱い
    if (!kindWeak && (this.bound?.binders?.length ?? 0) >= 2) kindWeak = 'crowd';
    if (kindWeak) out.push(this.gainWeakness(kindWeak, undefined, { delay: 0.8 }));
    const attrs = new Set();
    for (const b of this.climaxBinders()) {
      const a = b.attr === 'all' ? null : (b.attr ?? this.solo?.attr ?? null);
      if (a && WEAKNESSES[a]) attrs.add(a);
    }
    let i = 0;
    for (const a of attrs) out.push(this.gainWeakness(a, undefined, { delay: 1.1 + 0.3 * i++ }));
    return out.filter(Boolean);
  },

  /** 負けた：とどめの部位。あきらめて身を任せたなら、誘いの弱さも */
  weaknessOnDefeat(d) {
    const out = [];
    const a = d?.attr === 'all' ? 'mouth' : d?.attr;
    if (a && WEAKNESSES[a]) out.push(this.gainWeakness(a, undefined, { quiet: true }));
    if (this.save.currentRun.gaveUp) out.push(this.gainWeakness('tempt', undefined, { quiet: true }));
    return out.filter(Boolean);
  },

  /**
   * 吸われる量の倍率（MP・経験値の両方）：部位の弱さ × いまの場面の弱さ × すべてのドレインの倍率。
   * attr：吸っている部位（無ければ 1）。pl：技の当たり（誘いを受けた・必殺技か を見る）
   */
  weakDrainMul(attr = null, pl = null) {
    const p = this.p;
    let m = globalWeakMul(p, this.B);
    if (attr) m *= attrWeakMul(p, attr);
    if (attr === 'bust') m *= weakMul(p, 'bustSlave') * this.bustAddictMul();   // おっぱいサキュバス：専用の永続デバフ・おっぱい中毒
    if (pl?.skillId && BEAM_SKILLS.has(pl.skillId)) m *= weakMul(p, 'showBeam');   // セクシーバニー：専用の永続デバフ「セクシービームに弱い」
    if (attr === 'hip') {   // お尻シーフ：専用の永続デバフ「お尻にハメられ癖」（壁ぎわ・行き止まりでは倍）
      const hm = weakMul(p, 'hipHame');
      m *= hm > 1 && this.heroAtWall?.() ? 1 + (hm - 1) * 2 : hm;
    }
    if (this.bound?.binders?.length >= 2) m *= weakMul(p, 'crowd');
    if (this.climax?.isAfterglow?.()) m *= weakMul(p, 'afterglow');
    const run = this.save.currentRun;
    const CK = this.B.climaxKinds;
    if (run.sisterCounting && (this.meter?.('fallenSister.count') ?? 99) <= CK.counted.weakAt) m *= weakMul(p, 'count');   // 数えられると弱い
    if (run.trapCaught && (this.exp?.turnCount ?? 0) - run.trapCaught.turn <= CK.trapped.withinTurns) m *= weakMul(p, 'trap');   // 罠に弱い
    const finisher = Boolean(this.solo) || Boolean(pl?.lureStyle) || pl?.ctx?.lure === 'finisher';
    if (finisher) m *= weakMul(p, 'finisher');
    const tempt = Boolean(pl?.flags?.accepted) || Boolean(this.bound?.giveUp) || Boolean(this.bound?.pressing);
    if (tempt) m *= weakMul(p, 'tempt');
    const gazing = Boolean(this.gaze?.target) || this.solo?.kind === 'gaze' || Boolean(this.girlAny?.('watching'));   // むちむちギャルに見物されている
    if (gazing) m *= weakMul(p, 'gaze');
    const seal = rareOn(this.save, 'rareSeal') ? this.B.rareSkills.sealMul : 1;   // レアスキル「弱さの封印」：弱さで増えた分が半分
    const reason = rareOn(this.save, 'rareReason') ? this.B.rareSkills.reasonMul : 1;   // レアスキル「鋼の理性」
    return (1 + (m - 1) * relicEff(this.save).debuffMul * seal) * reason;   // 呪い「堕落の烙印」：弱さで増えた分が ×1.5
  },

  /** おっぱい中毒（その冒険のあいだ）：だれの胸の攻めでも、中毒 100 で +50%（彼女がいない階でも） */
  bustAddictMul() {
    const n = this.meter?.('bustSuccubus.addict') ?? 0;
    return 1 + Math.min(1, n / 100) * (this.B.girls.bustSuccubus?.bustAll ?? 0);
  },

  /** 「おっぱいに逆らえない」：胸の子を叩くと、% の半分の確率で胸に触れてしまう（無ければ null） */
  weakTouch(enemy) {
    if (!enemy || !hasCharmAttr(enemy.speciesId, 'bust')) return null;
    const chance = Math.min(0.5, weakPct(this.p, 'bustSlave') / 200);
    return chance > 0 && Math.random() < chance ? 'bust' : null;
  },

  /** 焦らしの間に濃くなる量の倍率 */
  weakEdgeMul() {
    return weakMul(this.p, 'edge');
  }
};

function round1(v) {
  return Math.round(v * 10) / 10;
}
