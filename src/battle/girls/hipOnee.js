// File: src/battle/girls/hipOnee.js
// お尻お姉さん（docs/stage2/design.md 3-6。ユニーク）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   構え（2 ターン。頭の上に印）：構えている彼女を叩くと、ダメージは入らず、お尻カウンター（お尻で押しつぶして吸う）
//   容赦がない：同じ冒険で返されるたびに、カウンターが ×1.3 ずつ強くなる（3 倍まで）。3 回たまると「お仕置き尻圧」
//   返されて果てる：カウンター・お仕置きのすぐあとに果てた（climaxKind.js の girlTag）
//   数値は balance.js の girls.hipOnee（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の HO_DIALOGUE
import { HO_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { sayLater, pick } from './common.js';

const ID = 'hipOnee';
const SYS = HO_DIALOGUE.sys;
const PUNISH = ['hoPunish', 'hoUltCrush'];

const cfg = (c) => c.B.girls.hipOnee;
const flag = (c, id) => treeFlag(c.p, ID, `ho.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
const turn = (c) => c.exp.turnCount ?? 0;
/** 返した回数（ふつうは階ごとに 0 に戻る。覚えておきなさい：半分残る） */
export function counters(c) {
  const run = c.save.currentRun;
  const key = c.floorKey?.() ?? null;
  if (run.hoFloor !== key) {
    run.hoFloor = key;
    run.hoCounters = flag(c, 'remember') ? Math.floor((run.hoCounters ?? 0) / 2) : 0;
  }
  return run.hoCounters ?? 0;
}
export const punishAt = (c) => (flag(c, 'early') ? 2 : cfg(c).stance.punishAt);
export const inStance = (c, e) => (e.hoStance ?? -1) >= turn(c);

function tag(c) {
  c.save.currentRun.girlClimaxTag = { kind: 'countered', turn: turn(c), by: ID };
}

/**
 * 構えの印（2026-11-22：分かりやすく）。構えているあいだずっと、足元の紫の輪と、頭の上の札（残りのターン・返された回数）。
 *   主人公が隣にいると、札が赤く脈打って「いま叩くと、返される！」
 */
export function updateStanceMark(c, e) {
  if (!inStance(c, e)) { e.stanceMark = null; return; }
  e.stanceMark = {
    color: '#7755ff', title: '構え', sub: '叩くと、お尻で返される',
    left: Math.max(1, e.hoStance - turn(c) + 1), count: Math.min(punishAt(c), counters(c)), max: punishAt(c),
    warn: cheb(e, c.exp.hero) <= 1
  };
}

/** 構えに入る */
export function enterStance(c, e) {
  e.hoStance = turn(c) + (flag(c, 'long') ? cfg(c).stance.turnsLong : cfg(c).stance.turns);
  e.hoWarned = false;
  updateStanceMark(c, e);
  const hb = c.body(c.exp.hero);
  const b = c.body(e);
  c.fx({ type: 'callout', delay: 0.3, x: hb.x, y: c.head(c.exp.hero).y - 70, text: `構えた！ ${e.stanceMark.left} ターンのあいだ、叩くとお尻で返される`, color: '#7755ff', size: 18, life: 2.2 });
  c.fx({ type: 'ring', delay: 0.2, x: b.x, y: b.y + 10, r: 70, squash: 0.45, color: '#7755ff', width: 6, alpha: 0.9, life: 0.8 });
  c.emit('se', { id: 'tick', tx: e.tx, ty: e.ty, gain: 0.7 });
  c.emit('log', 'girlNote', { text: `お尻お姉さんが構えた（${e.stanceMark.left} ターン）。構えているあいだに叩くと、ダメージは入らず、お尻で返される。構えが解けるのを待つか、離れて` });
}

export const hoKit = {
  id: ID,

  drainMul(e, skillId) {
    const S = cfg(this).stance;
    let m = 1;
    if (skillId === 'hoCounter') {
      m *= Math.min(S.maxMul, Math.pow(flag(this, 'grow') ? S.growUp : S.grow, Math.max(0, counters(this) - 1)));
      tag(this);
    }
    if (PUNISH.includes(skillId)) {
      if (flag(this, 'punishUp')) m *= 1.3;
      tag(this);
    }
    return m;
  },

  bindMul(e, b) {
    return b.skillId === 'hoSit' && flag(this, 'sit') ? 1.3 : 1;
  },

  /** 構えている彼女を叩いた：受け止めて（ダメージなし）、お尻カウンター */
  defendSelf(e) {
    if (!inStance(this, e) || this.bound || this.climax.isClimax()) return null;
    const run = this.save.currentRun;
    run.hoCounters = counters(this) + 1;
    e.hoStance = -1;   // 構えは解ける
    e.stanceMark = null;
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.15, x: b.x, y: this.head(e).y - 40, text: 'お尻で、受け止められた', color: '#7755ff', size: 18, life: 1.3 });
    this.fx({ type: 'ring', delay: 0.15, x: b.x, y: b.y + 10, r: 60, squash: 0.5, color: '#7755ff', width: 6, alpha: 0.85, life: 0.6 });
    this.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.15, sec: 1.4 });
    sayLater(this, e, 0.2, pick(SYS.counter));
    if (flag(this, 'mark')) this.gainWeakness('hip', 1, { delay: 1.2 });
    this.later(cfg(this).stance.counterDelay, () => {
      if (!this.exp.units.includes(e) || e.hp <= 0 || this.bound || this.climax.isClimax() || this.defeated) return;
      if (cheb(e, this.exp.hero) > 1) return;
      this.useSkill(e, 'hoCounter', {});
    });
    this.emit('log', 'girlNote', { text: `お尻お姉さんの構えに、手を出した……お尻カウンター（${counters(this)} 回目。返されるほど強くなる）` });
    return { dodge: true };
  },

  setupCast() {},

  skillHit(e, pl) {
    const { skillId } = pl;
    if (skillId === 'hoStance') {
      enterStance(this, e);
      sayLater(this, e, 0.2, pick(SYS.stance));
    } else if (skillId === 'hoCounter') {
      this.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.25, sec: 1.4 });
      if (flag(this, 'heavy')) this.handleEvents(this.conditions.addStatus('pinned', 1), e, skillId);   // 重いお尻（ウェブ）
    } else if (PUNISH.includes(skillId)) {
      this.save.currentRun.hoCounters = 0;
    }
    if ((skillId === 'hoShow' || skillId === 'hoTease') && flag(this, 'lure')) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
    if (skillId === 'hoBump' && flag(this, 'round') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
  },

  /** 冷たい笑み（ウェブ）：誘いを断ると、構えに入る */
  choice(e, skillId, answer) {
    if (answer !== 'resist' || !flag(this, 'cold') || inStance(this, e)) return;
    enterStance(this, e);
    sayLater(this, e, 0.2, 'そう。……じゃあ、どうぞ？');
  },

  /** 誘い受け・大人の余裕（ウェブ）：構えている彼女を見ていると */
  turnEnd() {
    // 構えの印：残りのターン・隣かどうか。解けたら「いまなら叩ける」
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0) continue;
      const had = Boolean(e.stanceMark);
      updateStanceMark(this, e);
      if (had && !e.stanceMark && this.exp.map.isVisible?.(e.tx, e.ty)) {
        const b = this.body(e);
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: '構えが解けた（いまなら、叩ける）', color: '#ffd36b', size: 17, life: 1.6 });
        this.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 0.5 });
      }
      if (e.stanceMark?.warn && !e.hoWarned) {
        e.hoWarned = true;
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: 'いま叩くと、お尻で返される！（待つか、離れて）', color: '#ff3d6e', size: 18, wobble: 0.05, life: 1.8 });
      }
    }
    if (this.bound || this.climax.isClimax()) return;
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0 || !inStance(this, e)) continue;
      if (!this.exp.map.isVisible?.(e.tx, e.ty)) continue;
      if (flag(this, 'poise') && !this.conditions.has('gazeLocked') && Math.random() < 0.4) {
        this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, null);
        this.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 2, scale: 0.8, sec: 1.0 });
      }
      if (flag(this, 'lure') && this.conditions.has('gazeLocked') && cheb(e, this.exp.hero) <= 1 && Math.random() < 0.5) {
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 60, text: 'つい、手が伸びた……', color: '#7755ff', size: 17, life: 1.4 });
        hoKit.defendSelf.call(this, e);
        return;
      }
    }
  },

  damaged(e) {
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
    const run = this.save.currentRun;
    run.hoCounters = flag(this, 'remember') ? Math.floor(counters(this) / 2) : 0;   // 覚えておきなさい（ウェブ）
  },

  /** 待ちの構え（ウェブのブリッジ）：近いと構えて待つ */
  act(e) {
    if (!flag(this, 'ai') || this.bound || inStance(this, e)) return false;
    const d = cheb(e, this.exp.hero);
    if (d <= 2 && (e.hoReady ?? -99) <= turn(this)) {
      e.hoReady = turn(this) + cfg(this).stance.cooldown;
      this.useSkill(e, 'hoStance', {});
      return true;
    }
    // 離れると、お尻を見せつけて誘う
    if (d >= 3 && d <= 4 && (e.hoShowReady ?? -99) <= turn(this)) {
      e.hoShowReady = turn(this) + cfg(this).stance.cooldown;
      this.useSkill(e, 'hoShow', {});
      return true;
    }
    return false;
  },

  weights(e, actions, dist) {
    const ready = counters(this) >= punishAt(this);
    const stance = inStance(this, e);
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (PUNISH.includes(a.skillId)) a.weight = ready && dist <= 1 ? a.weight * 8 : 0;
      if (a.skillId === 'hoCounter') a.weight = 0;   // 返すときだけ（defendSelf）
      if (a.skillId === 'hoStance') a.weight = stance ? 0 : a.weight * (dist <= 2 ? 2 : 0.6);
      if (stance && a.skillId !== 'hoShow' && a.skillId !== 'hoTease') a.weight *= 0.2;   // 構えているあいだは、待つ
      if (['hoUltCrush', 'hoUltCenter'].includes(a.skillId)) a.weight *= 1.6;
    }
  }
};
