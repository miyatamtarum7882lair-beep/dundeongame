// File: src/battle/girls/traineeSuccubus.js
// 見習いサキュバス（docs/stage2/design.md 3-4）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   自信（この冒険のあいだ。0〜100）：吸う・果てさせると上がる。控えめ（〜39）→ 慣れてきた（40〜79）→ 大胆（80〜）
//     控えめのうちは吸う量 ×0.8、大胆で ×1.3。「はじめての本気」は大胆のときだけ
//   見よう見まね：5 マス以内でほかの子の技が当たると覚えて、6 ターンのうちに、弱めに（×0.6。サキュバス系統の技は ×1）まねる
//   数値は balance.js の girls.traineeSuccubus（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の TRN_DIALOGUE
import { TRN_DIALOGUE } from '../../data/dialogue/stage2.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { lineageOf } from '../../data/lineages.js';
import { treeFlag } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';

const ID = 'traineeSuccubus';
const K_CONF = 'traineeSuccubus.conf';
const SYS = TRN_DIALOGUE.sys;
const FIRST = ['trnFirst'];

const cfg = (c) => c.B.girls.traineeSuccubus;
const flag = (c, id) => treeFlag(c.p, ID, `trn.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
export const confOf = (c) => c.meter(K_CONF);
export const boldAt = (c) => (flag(c, 'early') ? 60 : cfg(c).conf.boldAt);
/** 段：0 控えめ・1 慣れてきた・2 大胆 */
export const stageOf = (c) => (confOf(c) >= boldAt(c) ? 2 : confOf(c) >= cfg(c).conf.shyAt ? 1 : 0);

export function addConf(c, n, e = null) {
  const C = cfg(c).conf;
  if (n > 0 && flag(c, 'fast')) n *= C.fastMul;
  // 淫魔の血（ウェブ）：サキュバス系統の子が近いと、自信の上がり方 ×2
  if (n > 0 && flag(c, 'blood') && e && c.exp.units.some((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && u.speciesId !== ID && lineageOf(u.speciesId) === 'succubus' && cheb(u, e) <= 5)) n *= 2;
  if (n < 0 && flag(c, 'sticky')) return confOf(c);
  const before = confOf(c);
  const after = addMeter(c, K_CONF, n, { max: C.max, label: '見習いの自信', color: '#ff5577', popupAt: 8 });
  const t = crossed(before, after, [C.shyAt, boldAt(c)]);
  if (t == null) return after;
  const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
  const bold = t === boldAt(c);
  // 段が上がった：手 → 胸の絵（「……もう、恥ずかしくないです」）
  if (who) {
    c.charmGlimpse(who, bold ? 'bust' : 'hand', 'glimpse', { key: ID, gap: 0, force: true, scale: bold ? 1.2 : 0.9, sec: bold ? 2.0 : 1.3 });
    sayLater(c, who, 0.3, bold ? pick(SYS.bold) : SYS.used);
  }
  c.emit('log', 'girlNote', { text: bold ? '見習いサキュバスが、大胆になった……（「はじめての本気」が来る）' : '見習いサキュバスが、慣れてきた……' });
  if (bold) c.emit('se', { id: 'warning', gain: 0.7 });
  return after;
}

/** まねてよい技（拘束・誘い・仕掛け・大技・最上位技は、まねない） */
function copyable(c, skillId) {
  const d = SKILL_DEFS[skillId];
  const n = c.B.skills[skillId] ?? {};
  return Boolean(d && (d.category === 'attack' || d.category === 'special') && !d.setup && !d.resist && !d.ultimate && !n.expRate && !d.timed);
}

export const trnKit = {
  id: ID,

  drainMul(e, skillId) {
    const C = cfg(this).conf;
    const st = stageOf(this);
    let m = st === 0 ? C.shyMul : st === 2 ? C.boldMul * (flag(this, 'full') ? 1.5 : 1) : 1;
    if (FIRST.includes(skillId) && flag(this, 'firstUp')) m *= 1.3;
    if (e.mimicking === skillId) {
      const M = cfg(this).mimic;
      const succ = lineageOf(e.mimicFrom) === 'succubus';
      m *= succ || flag(this, 'copy') ? M.lineageMul : M.mul;
    }
    return m;
  },

  bindMul() {
    return stageOf(this) === 2 ? 1.2 : stageOf(this) === 0 ? 0.85 : 1;
  },

  skillHit(e, pl) {
    const C = cfg(this).conf;
    const { skillId } = pl;
    if (e.mimicking === skillId) {
      e.mimicking = null;
      addConf(this, 6, e);
      return;
    }
    // 育ちざかり（ウェブ）：大胆になってからの見せつけで「胸に弱い」+1%（1 階に 1 回）
    if (skillId === 'trnShow' && flag(this, 'grow') && stageOf(this) === 2 && this.save.currentRun.trnGrowFloor !== this.floorKey()) {
      this.save.currentRun.trnGrowFloor = this.floorKey();
      this.gainWeakness('bust', 1, { delay: 1.0 });
    }
    if (skillId === 'trnStudy' && flag(this, 'note')) this.handleEvents(this.conditions.addStatus('weakExposed', 1), e, skillId);
    if (skillId === 'trnTouch' && flag(this, 'soft') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
    addConf(this, C.hit, e);
    if (stageOf(this) === 0 && Math.random() < 0.3) sayLater(this, e, 0.3, pick(SYS.shy));
  },

  bindSecond(e, b) {
    if (Math.random() < 0.3) addConf(this, cfg(this).conf.bind, e);
  },

  /** ほかの子の技が当たった：近くで見ていれば、覚える */
  otherHit(other, pl) {
    if (!other || other.speciesId === ID || !copyable(this, pl?.skillId)) return;
    const me = this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0 && cheb(u, other) <= cfg(this).mimic.dist);
    if (!me) return;
    me.mimicSeen = { skillId: pl.skillId, from: other.speciesId, turn: this.exp.turnCount ?? 0 };
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addConf(this, cfg(this).conf.accept, e);
  },

  damaged(e) {
    addConf(this, -cfg(this).conf.hitDown, e);
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 彼女で果てた：自信がつく（あなたで覚えた：さらに +15） */
  climaxStart(units) {
    const her = (units ?? []).find((u) => u?.speciesId === ID);
    // 覚醒（ウェブ）：近くで、ほかの子に果てるところを見た
    if (!her && flag(this, 'wake')) {
      const me = nearestOf(this, ID);
      if (me && me.dist <= 6) addConf(this, 10, me.unit);
    }
    if (!her) return;
    addConf(this, cfg(this).conf.climax + (flag(this, 'learn') ? 15 : 0), her);
  },

  /** 見よう見まね：覚えた技を、隣でまねる */
  act(e) {
    if (this.bound) return false;
    const M = cfg(this).mimic;
    const seen = e.mimicSeen;
    if (!seen || (this.exp.turnCount ?? 0) - seen.turn > M.withinTurns) return false;
    const hero = this.exp.hero;
    if (cheb(e, hero) > Math.max(1, this.B.skills[seen.skillId]?.range ?? 1)) {
      if (!flag(this, 'ai')) return false;
      this.exp.stepTowardUnit?.(e, hero);   // よく見てる（ウェブ）：届かなければ、詰める
      return true;
    }
    if (!(Math.random() < (flag(this, 'ai') ? M.chance * 1.6 : M.chance))) return false;
    e.mimicSeen = null;
    e.mimicking = seen.skillId;
    e.mimicFrom = seen.from;
    sayLater(this, e, 0.1, pick(SYS.mimic));
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: '見よう見まね', color: '#ff5577', size: 17, life: 1.3 });
    this.useSkill(e, seen.skillId, {});
    return true;
  },

  weights(e, actions, dist) {
    const st = stageOf(this);
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (FIRST.includes(a.skillId)) a.weight = st === 2 && dist <= 1 ? a.weight * 8 : 0;   // 大胆のときだけ
      if (a.skillId === 'trnBold') a.weight = st >= 1 ? a.weight * 1.5 : 0;
      if (a.skillId === 'trnStudy') a.weight *= st === 0 ? 1.6 : 0.8;
      if (['trnUltGrad', 'trnUltCenter'].includes(a.skillId)) a.weight = st === 2 ? a.weight * 1.6 : a.weight * 0.3;
    }
  }
};
