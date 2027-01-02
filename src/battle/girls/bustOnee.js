// File: src/battle/girls/bustOnee.js
// おっぱいお姉さん（docs/stage2/design.md 3-5）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   子守唄でうとうと（注意散漫）・深いねんねで眠り（動けない）。どちらも拘束の抜けにくさは変えない。眠っているあいだだけ「ぱふぱふ子守唄」
//   眠っている・うとうとしているあいだ、まわりのこすり合わせ・吸われている冒険者が速く進む（むちむちギャルと同じ時間稼ぎ）
//   甘え（主人公につく。0〜100）：高いと、彼女を叩こうとしても抱きついてしまう（触れてしまう）
//   数値は balance.js の girls.bustOnee（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の BO_DIALOGUE
import { BO_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT, STAGE2_ALLY_SKILL } from '../../data/stage2Girls.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';

const ID = 'bustOnee';
const K_AMAE = 'bustOnee.amae';
const SYS = BO_DIALOGUE.sys;
const PAFU = ['boPafu', 'boUltCradle'];

const cfg = (c) => webCfg(c.p, 'bustOnee', c.B) ?? c.B.girls.bustOnee;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `bo.${id}`, c.B);
export const amaeOf = (c) => c.meter(K_AMAE);
const turn = (c) => c.exp.turnCount ?? 0;
export const sleeping = (c) => (c.save.currentRun.boSleepUntil ?? -1) >= turn(c);
export const drowsy = (c) => sleeping(c) || (c.save.currentRun.boDrowsyUntil ?? -1) >= turn(c);

export function addAmae(c, n, e = null) {
  const A = cfg(c).amae;
  if (n > 0 && flag(c, 'fast')) n *= A.fastMul;
  if (n < 0 && flag(c, 'sticky')) n *= 0.5;
  const before = amaeOf(c);
  const after = addMeter(c, K_AMAE, n, { max: A.max, label: '甘え', color: '#ff88aa', popupAt: 5 });
  if (crossed(before, after, [A.hugAt]) != null) {
    const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
    if (who) c.emit('maidReaction', { unit: who, kind: 'cross' });
    if (who) c.charmGlimpse(who, 'bust', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.0, sec: 1.6 });
    c.emit('log', 'girlNote', { text: '甘え 50……おっぱいお姉さんを叩こうとしても、抱きついてしまうことがある（離れれば下がる）' });
  }
  return after;
}

/** 眠らせた（睡眠）：胸が、寝息に合わせてゆっくり上下する */
function lull(c, e) {
  c.save.currentRun.boSleepUntil = turn(c) + cfg(c).sleepTurns;
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'wash', color: '#ffb3d0', alpha: 0.25, mode: 'full', life: 1.8, inSec: 0.4 });
  c.fx({ type: 'callout', se: ['lullaby', 0.6], delay: 0.2, x: hb.x, y: c.head(c.exp.hero).y - 60, text: 'すぅ……すぅ……', color: '#ff88aa', size: 20, life: 1.8, rise: 6 });
  c.charmGlimpse(e, 'bust', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.05, sec: 2.2 });
  sayLater(c, e, 0.3, pick(SYS.sleep));
}

export const boKit = {
  id: ID,

  voice(e, line) {
    this.emit('maidReaction', { unit: e, kind: 'line', line });
    return line;
  },

  drainMul(e, skillId) {
    let m = 1;
    if (PAFU.includes(skillId) && flag(this, 'pafuUp')) m *= 1.3;
    if (drowsy(this)) m *= 1.15;
    if (flag(this, 'mother') && this.hs.level <= this.B.battle.heroLevelMax * 0.5) m *= 1.3;   // 母性（ウェブ）
    return m;
  },

  bindMul(e, b) {
    let m = b.skillId === 'boPillow' && flag(this, 'pillow') ? 1.3 : 1;
    if (flag(this, 'mother') && this.hs.level <= this.B.battle.heroLevelMax * 0.5) m *= 1.3;   // 母性（ウェブ）
    return m;
  },

  /** 時間稼ぎ：眠っている・うとうとしているあいだ、まわりの進みが速い */
  stallMul() {
    if (!drowsy(this)) return 1;
    return flag(this, 'all') ? cfg(this).sleepStallUp : cfg(this).sleepStall;
  },

  /** ぱふぱふ子守唄：ゆっくり大きな拍 */
  strikePlan(e, skillId, plan) {
    if (!PAFU.includes(skillId)) return plan;
    return { ...plan, beats: Math.max(plan.beats, 5), gapSec: 0.62, pattern: 'steady' };
  },

  skillHit(e, pl) {
    const A = cfg(this).amae;
    const { skillId } = pl;
    this.emit('maidReaction', { unit: e, kind: 'hit', skillId });
    if (skillId === 'boLullaby') {
      this.save.currentRun.boDrowsyUntil = turn(this) + cfg(this).drowsyTurns;
      addAmae(this, A.lullaby, e);
      // いいのよ（ウェブ）：甘え 30 から、子守唄で眠ってしまう
      if (flag(this, 'deep') && amaeOf(this) >= A.deepAt) {
        this.handleEvents(this.conditions.addStatus('pinned', 2), e, skillId);
        lull(this, e);
      }
    } else if (skillId === 'boDeep') {
      lull(this, e);
    } else {
      addAmae(this, A.hit, e);
      // 包みこむ胸（ウェブ）：よしよしで、1 ターンうとうと
      if (skillId === 'boPat' && flag(this, 'wrap')) this.save.currentRun.boDrowsyUntil = Math.max(this.save.currentRun.boDrowsyUntil ?? -1, turn(this) + 1);
    }
    if (skillId === 'boPat' && flag(this, 'soft') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addAmae(this, cfg(this).amae.accept, e);
  },

  /** 甘え 50 から：叩こうとしても、抱きついてしまう */
  forceTouch(e) {
    const A = cfg(this).amae;
    if (amaeOf(this) < A.hugAt) return null;
    if (!(Math.random() < A.hugChance * (flag(this, 'cling') ? 2 : 1))) return null;
    if (Math.random() < 0.6) sayLater(this, e, 0.3, pick(SYS.hug));
    addAmae(this, 5, e);
    this.emit('maidReaction', { unit: e, kind: 'hug' });
    return 'bust';
  },

  damaged(e) {
    if (flag(this, 'calm')) addAmae(this, 3, e);   // お姉さんの余裕（ウェブ）：叩いた手を、なでる
    else addAmae(this, -cfg(this).amae.hitDown, e);
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 彼女で果てた：甘えはいったん落ちつく（おかえりなさい：下がらない） */
  climaxStart(units) {
    if (!(units ?? []).some((u) => u?.speciesId === ID) || flag(this, 'home')) return;
    this.setMeter(K_AMAE, amaeOf(this) * 0.5);
  },

  turnEnd() {
    const near = nearestOf(this, ID);
    if (!near) { if (amaeOf(this) > 0) addAmae(this, -cfg(this).amae.awayDown); return; }
    if (near.dist >= 6) addAmae(this, -cfg(this).amae.awayDown);
  },

  /** 寝かしつけ（ウェブのブリッジ）：うとうとしていれば、抱きしめに来る */
  act(e) {
    if (!flag(this, 'ai') || this.bound || !drowsy(this)) return false;
    if (e.planned && e.intent && e.intent.kind !== 'move') return false;   // 2026-11-30：予告を守る（技・様子見などを予告した番は、立ち回りで動かない）
    const hero = this.exp.hero;
    if (Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty)) <= 1) return false;
    this.exp.stepTowardUnit?.(e, hero);
    return true;
  },

  /** 連携：眠っている・うとうとしているあいだ、ほかの子も抱きつきに来る */
  allyWeights(e, actions) {
    if (e.speciesId === ID || !drowsy(this)) return;
    for (const a of actions) if (a.category === 'special') a.weight *= STAGE2_ALLY_SKILL;
  },

  weights(e, actions, dist) {
    const asleep = sleeping(this);
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (PAFU.includes(a.skillId)) a.weight = asleep && dist <= 1 ? a.weight * 10 : 0;   // 眠っているときだけ
      if (a.skillId === 'boLullaby') a.weight *= drowsy(this) ? 0.3 : 1.6;
      if (a.skillId === 'boDeep') a.weight *= drowsy(this) && !asleep ? 2.4 : 0.4;
      if (a.skillId === 'boUltCenter') a.weight *= 1.6;
    }
  }
};
