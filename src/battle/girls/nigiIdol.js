// File: src/battle/girls/nigiIdol.js
// にぎにぎアイドル（docs/stage2/design.md 3-8）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   恋人つなぎ：3 ターン、手をつないだまま。主人公が離れると、彼女もついてくる（離れられない）
//   耳元の囁き：次の手の技の拍 +2。観察 +10
//   観察（主人公につく。0〜100）：主人公の MP が減っているほど（余裕がないほど）上がる。高いほど吸う量が増え、80 で「ファンサの握手会」
//   数値は balance.js の girls.nigiIdol（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の IDOL_DIALOGUE
import { IDOL_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT, STAGE2_ALLY_SKILL } from '../../data/stage2Girls.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';

const ID = 'nigiIdol';
const K_WATCH = 'nigiIdol.watch';
const SYS = IDOL_DIALOGUE.sys;
const FANSA = ['idolFansa', 'idolUltLive'];
const HAND = ['idolShake', 'idolFansa', 'idolUltLive', 'idolUltCenter', 'idolSig'];

const cfg = (c) => webCfg(c.p, 'nigiIdol', c.B) ?? c.B.girls.nigiIdol;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `idol.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
const turn = (c) => c.exp.turnCount ?? 0;
export const watchOf = (c) => c.meter(K_WATCH);
export const fansaAt = (c) => (flag(c, 'early') ? 60 : cfg(c).watch.fansaAt);
export const holding = (c, e) => (e.idolHoldUntil ?? -1) >= turn(c);

export function addWatch(c, n, e = null) {
  const W = cfg(c).watch;
  if (n > 0 && flag(c, 'fast')) n *= W.fastMul;
  if (n < 0 && flag(c, 'sticky')) n *= 0.5;
  const before = watchOf(c);
  const after = addMeter(c, K_WATCH, n, { max: W.max, label: '観察', color: '#33ccff', popupAt: 6 });
  if (crossed(before, after, [fansaAt(c)]) != null) {
    const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
    if (who) {
      c.charmGlimpse(who, 'hand', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.15, sec: 1.8 });
      sayLater(c, who, 0.3, SYS.watch);
    }
    c.emit('log', 'girlNote', { text: `観察 ${fansaAt(c)}……にぎにぎアイドルの「ファンサの握手会」が来る（叩くか、離れて）` });
    c.emit('se', { id: 'warning', gain: 0.7 });
  }
  return after;
}

export const idolKit = {
  id: ID,

  drainMul(e, skillId) {
    const W = cfg(this).watch;
    let m = 1 + Math.min(1, watchOf(this) / W.max) * W.drainMax;
    if (FANSA.includes(skillId) && flag(this, 'fansaUp')) m *= 1.3;
    if (flag(this, 'low') && this.hs.mp <= this.hs.maxMp * 0.3) m *= 1.3;
    return m;
  },

  bindMul() {
    const W = cfg(this).watch;
    return 1 + Math.min(1, watchOf(this) / W.max) * W.drainMax * 0.5;
  },

  /** 囁きのあとの手の技：拍が増える。ファンサの握手会は、だんだん速く */
  strikePlan(e, skillId, plan) {
    if (FANSA.includes(skillId)) return { ...plan, pattern: 'build' };
    if (HAND.includes(skillId) && e.idolWhispered) {
      e.idolWhispered = false;
      const add = cfg(this).hold.whisperBeats + (flag(this, 'ear') ? 2 : 0);
      return { ...plan, beats: plan.beats + add, pattern: 'steady' };
    }
    return plan;
  },

  skillHit(e, pl) {
    const H = cfg(this).hold;
    const { skillId } = pl;
    if (skillId === 'idolHold') {
      e.idolHoldUntil = turn(this) + (flag(this, 'long') ? H.turnsLong : H.turns);
      sayLater(this, e, 0.2, pick(SYS.hold));
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 60, text: '手をつながれた（離れても、ついてくる）', color: '#33ccff', size: 17, life: 1.8 });
      this.charmGlimpse(e, 'hand', 'glimpse', { key: ID, gap: 0, force: true, scale: 0.95, sec: 1.6 });
    } else if (skillId === 'idolWhisper') {
      e.idolWhispered = true;
      if (flag(this, 'face') && watchOf(this) >= 50) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);   // 推しの顔（ウェブ）
      addWatch(this, cfg(this).watch.whisper, e);
      sayLater(this, e, 0.2, pick(SYS.whisper));
      this.charmGlimpse(e, 'mouth', 'glimpse', { key: ID, gap: 2, scale: 0.8, sec: 1.0 });
    }
    if (skillId === 'idolWink' && flag(this, 'face') && watchOf(this) >= 50) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
    if (skillId === 'idolShake' && flag(this, 'smooth') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') e.idolHoldUntil = turn(this) + cfg(this).hold.turns * 2;
    else if (answer === 'resist' && flag(this, 'smile') && !holding(this, e)) {   // 営業スマイル（ウェブ）
      e.idolHoldUntil = turn(this) + cfg(this).hold.turns;
      sayLater(this, e, 0.2, pick(['じゃあ、握手だけ♡', 'ざんねん。……でも、握手は別腹だよね？', '手、ほどいちゃった？ じゃあもう一回、握手から♡']));
    }
  },

  damaged(e) {
    addWatch(this, -cfg(this).watch.hitDown, e);
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  climaxStart(units) {
    if (!(units ?? []).some((u) => u?.speciesId === ID)) return;
    this.setMeter(K_WATCH, flag(this, 'keep') ? Math.min(watchOf(this), 50) : 0);
  },

  /** 観察：主人公の余裕がないほど（MP が減っているほど）上がる */
  turnEnd() {
    const W = cfg(this).watch;
    const near = nearestOf(this, ID, { visible: true });
    if (!near || near.dist > W.seeDist || this.bound) return;
    const room = 1 - Math.max(0, Math.min(1, this.hs.mp / Math.max(1, this.hs.maxMp)));
    if (room > 0.3) addWatch(this, W.perTurn * room * 1.5, near.unit);
    if (flag(this, 'finger') && holding(this, near.unit)) addWatch(this, 5, near.unit);   // 細い指（ウェブ）
  },

  /** 手つなぎ：離れたら、ついてくる。距離感ゼロ（ウェブのブリッジ）：つないだら、囁きつづける */
  act(e) {
    if (this.bound) return false;
    const hero = this.exp.hero;
    if (holding(this, e) && cheb(e, hero) > 1) {
      this.exp.stepTowardUnit?.(e, hero);
      if (cheb(e, hero) > 1) this.exp.stepTowardUnit?.(e, hero);
      return true;
    }
    if (flag(this, 'ai') && holding(this, e) && cheb(e, hero) <= 1 && !e.idolWhispered && Math.random() < 0.5) {
      this.useSkill(e, 'idolWhisper', {});
      return true;
    }
    return false;
  },

  /** 連携：手をつないでいるあいだ（離れられない）、ほかの子も捕まえに来る */
  allyWeights(e, actions) {
    if (e.speciesId === ID || !this.exp.units.some((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0 && holding(this, u))) return;
    for (const a of actions) if (a.category === 'special') a.weight *= STAGE2_ALLY_SKILL;
  },

  weights(e, actions, dist) {
    const fansa = watchOf(this) >= fansaAt(this);
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (FANSA.includes(a.skillId)) a.weight = fansa && dist <= 1 ? a.weight * 8 : 0;
      if (a.skillId === 'idolHold') a.weight *= holding(this, e) ? 0 : 1.8;
      if (a.skillId === 'idolWhisper') a.weight *= holding(this, e) ? 2 : 0.6;
      if (a.skillId === 'idolUltCenter') a.weight *= 1.6;
    }
  }
};
