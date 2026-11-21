// File: src/battle/girls/soleImp.js
// あしうら小悪魔（docs/stage2/design.md 3-2）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   足払いで転ばせる（移動不能 1 ターン）→ 転んでいるあいだだけ、得意技「にゅっこにゅっこ按摩」（細かい拍がたくさん）
//   ほぐれ（主人公につく。0〜100）：足の技で上がる。花畑の上では ×1.5。高いほど、にゅっこにゅっこの拍と吸う量が増える
//   数値は balance.js の girls.soleImp（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の SOLE_DIALOGUE
import { SOLE_DIALOGUE } from '../../data/dialogue/stage2.js';
import { DECO } from '../../dungeon/generate.js';
import { treeFlag } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';

const ID = 'soleImp';
const K_LOOSE = 'soleImp.loose';
const SYS = SOLE_DIALOGUE.sys;
const NYUKKO = ['soleNyukko', 'soleUltMassage'];

const cfg = (c) => c.B.girls.soleImp;
const flag = (c, id) => treeFlag(c.p, ID, `sole.${id}`, c.B);
export const looseOf = (c) => c.meter(K_LOOSE);

const onFlower = (c) => {
  const h = c.exp.hero;
  return Boolean(c.exp.map?.decoAt && c.exp.map.decoAt(h.tx, h.ty) === DECO.FLOWER);
};

/** 転んでいる（足払いのすぐあと・移動不能のあいだ） */
export function tripped(c) {
  const run = c.save.currentRun;
  const within = cfg(c).nyukko.pinnedWithin + (flag(c, 'keep') ? 1 : 0);
  return c.conditions.has('pinned') || (c.exp.turnCount ?? 0) - (run.soleTripTurn ?? -99) <= within;
}

export function addLoose(c, n, e = null) {
  const L = cfg(c).loose;
  if (n > 0) {
    if (flag(c, 'fast')) n *= 1.5;
    if (onFlower(c)) n *= flag(c, 'flower') ? 2 : L.flowerMul;
  }
  if (n < 0 && flag(c, 'sticky')) n *= 0.5;
  const before = looseOf(c);
  const after = addMeter(c, K_LOOSE, n, { max: L.max, label: 'ほぐれ', color: '#9966ff', popupAt: 6 });
  if (crossed(before, after, [50, 100]) != null) {
    const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
    if (who) {
      c.charmGlimpse(who, 'foot', 'glimpse', { key: ID, gap: 0, force: true, scale: after >= 100 ? 1.25 : 0.95, sec: after >= 100 ? 2.2 : 1.4 });
      sayLater(c, who, 0.3, SYS.loose);
    }
  }
  return after;
}

export const soleKit = {
  id: ID,

  drainMul(e, skillId) {
    const L = cfg(this).loose;
    let m = 1;
    m *= 1 + Math.min(1, looseOf(this) / L.max) * L.drainMax;
    if (NYUKKO.includes(skillId) && flag(this, 'nyukkoUp')) m *= 1.3;
    if (flag(this, 'only') && looseOf(this) >= 50) m *= 1.2;
    return m;
  },

  bindMul() {
    const L = cfg(this).loose;
    return 1 + Math.min(1, looseOf(this) / L.max) * L.drainMax * 0.5;
  },

  /** にゅっこにゅっこ：細かい拍がたくさん。ほぐれの分だけ増える */
  strikePlan(e, skillId, plan) {
    if (!NYUKKO.includes(skillId)) return plan;
    const L = cfg(this).loose;
    const beats = 8 + Math.floor(looseOf(this) / L.beatsPer) + (flag(this, 'endless') ? 3 : 0);
    return { ...plan, beats, gapSec: 0.16, pattern: 'steady' };
  },

  skillHit(e, pl) {
    const L = cfg(this).loose;
    const { skillId } = pl;
    if (skillId === 'soleTrip') {
      this.save.currentRun.soleTripTurn = this.exp.turnCount;
      addLoose(this, L.trip, e);
      sayLater(this, e, 0.3, pick(SYS.trip));
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 60, text: '転ばされた……（にゅっこにゅっこが来る）', color: '#9966ff', size: 17, life: 1.6 });
    } else if (skillId === 'soleShow') addLoose(this, L.show, e);
    else if (NYUKKO.includes(skillId)) addLoose(this, 4, e);
    else addLoose(this, L.hit, e);
    if (skillId === 'soleTap' && flag(this, 'soft') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
  },

  choice(e, skillId, answer) {
    if (answer !== 'accept') return;
    this.save.currentRun.soleTripTurn = this.exp.turnCount;   // 自分から寝ころんだ
    this.handleEvents(this.conditions.addStatus('pinned', 1), e, skillId);
    addLoose(this, 15, e);
  },

  damaged(e) {
    addLoose(this, -cfg(this).loose.hitDown, e);
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 足もとねらい（ウェブのブリッジ）：隣にいれば、まず足払い。転んでいれば、にゅっこにゅっこ */
  act(e) {
    if (!flag(this, 'ai') || this.bound) return false;
    const hero = this.exp.hero;
    if (Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty)) > 1) return false;
    if (tripped(this)) { this.useSkill(e, 'soleNyukko', {}); return true; }
    return false;
  },

  weights(e, actions, dist) {
    const down = tripped(this);
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (NYUKKO.includes(a.skillId)) a.weight = down && dist <= 1 ? a.weight * 10 : 0;   // 転んでいるときだけ
      if (a.skillId === 'soleTrip') a.weight *= down ? 0.2 : flag(this, 'trip') ? 2.2 : 1.6;
      if (a.skillId === 'soleUltCenter') a.weight *= 1.6;
    }
  }
};
