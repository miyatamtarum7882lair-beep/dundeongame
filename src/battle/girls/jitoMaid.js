// File: src/battle/girls/jitoMaid.js
// メイドさん（docs/girls/jitoMaid.md）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   観察（0〜5。その冒険のあいだ）：彼女に見られているあいだに進む。
//     1 いちばん弱い部位を知る／2 そこを突く／3 避ける先を読む／4 果てる宣言・焦らし／5 記録、完了
//   弱点の読み方：セーブの記録（どの部位の子に果てたか・負け癖）。足か胸ならそのまま突き、ほかなら足で「上書き」する
//   膝ぐりぐり：そっと → ぐりぐり → ぐりぃっ（拘束の経過で進む。身を任せると、すぐ 3 段目）
//   数値は balance.js の girls.jitoMaid、台詞は data/dialogue/jitoMaid.js の sys
import { MAID_DIALOGUE } from '../../data/dialogue/jitoMaid.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { charmAttrsOf } from '../../data/charmAttrs.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';

const ID = 'jitoMaid';
const K_WATCH = 'jitoMaid.watch';
const SYS = MAID_DIALOGUE.sys;
const ATTR_NAME = { mouth: '口', bust: '胸', hip: 'お尻', foot: '足', hand: '手' };
const OWN = ['foot', 'bust'];

const cfg = (c) => webCfg(c.p, 'jitoMaid', c.B) ?? c.B.girls.jitoMaid;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `maid.${id}`, c.B);
const watchOf = (c) => c.meter(K_WATCH);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
/** 主人公の正面（次に殴られるマス）にいるか */
const inFront = (c, e) => {
  const h = c.exp.hero;
  const d = h.dir ?? { dx: 0, dy: 1 };
  return e.tx - h.tx === d.dx && e.ty - h.ty === d.dy;
};
const fill = (line, attr) => line.replace('{attr}', ATTR_NAME[attr] ?? attr);

/** 主人公のいちばん弱い部位（セーブの記録から。記録が無ければ足） */
export function weakAttrOf(p) {
  const score = {};
  for (const [attr, n] of Object.entries(p?.stats?.climaxByAttr ?? {})) score[attr] = (score[attr] ?? 0) + n * 2;
  for (const [attr, pct] of Object.entries(p?.weak ?? {})) if (ATTR_NAME[attr]) score[attr] = (score[attr] ?? 0) + pct / 7;   // 永続デバフ「◯◯に弱い」
  let best = 'foot';
  let bs = 0;
  for (const [attr, n] of Object.entries(score)) if (ATTR_NAME[attr] && n > bs) { bs = n; best = attr; }
  return best;
}

function addWatch(c, n, e = null) {
  const W = cfg(c).watch;
  const before = watchOf(c);
  const after = addMeter(c, K_WATCH, n > 0 && flag(c, 'fastWatch') ? n * W.fastMul : n, { max: W.max });
  const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
  if (!who || after <= before) return;
  const hero = c.exp.hero;
  const hb = c.body(hero);
  c.fx({ type: 'callout', x: hb.x - 50, y: c.head(hero).y - 20, text: `📓×${Math.floor(after)}`, color: '#8fa3c8', size: 15, life: 1.0, rise: 10 });
  const t = crossed(before, after, [W.weakAt, W.doneAt]);
  const run = c.save.currentRun;
  if (t === W.weakAt && !run.maidWeakSaid) {
    run.maidWeakSaid = true;
    const weak = weakAttrOf(c.p);
    recordStamp(c, who, `記録：${ATTR_NAME[weak]}が弱い`, 0);
    sayLater(c, who, 0.4, fill(OWN.includes(weak) ? SYS.weak : SYS.overwrite, weak));
    c.emit('log', 'girlNote', { text: `メイドさんに、弱点（${ATTR_NAME[weak]}）を知られた` });
  } else if (t === W.doneAt && !run.maidDoneSaid) {
    run.maidDoneSaid = true;
    recordStamp(c, who, '記録完了', 1);
    sayLater(c, who, 0.4, SYS.done);
    c.emit('log', 'girlNote', { text: 'メイドさん：記録、完了。弱点を突く技が、すべて重くなる' });
  } else if (Math.floor(after) > Math.floor(before) && Math.random() < 0.4) sayLater(c, who, 0.4, SYS.watch);
}

/**
 * 記録の頁（チャームポイントのイベント）：黒タイツの脚のアップに、判が押される（弱点を知られた・記録完了）
 */
function recordStamp(c, who, text, step) {
  if (!who) return;
  c.charmGlimpse(who, 'foot', 'glimpse', { key: ID, gap: c.B.charmGlimpse.maid.gap, scale: 0.9 + 0.12 * step, sec: 1.6 + 0.4 * step });
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const y = c.head(hero).y - 150;
  c.fx({ type: 'callout', delay: 0.45, x: hb.x, y, text: `【${text}】`, color: '#c2d0ea', size: 26 + 6 * step, wobble: 0.02, life: 1.8 + 0.4 * step, rise: 0 });
  c.fx({ type: 'ring', delay: 0.45, x: hb.x, y, r: 90 + 20 * step, squash: 0.35, color: '#8fa3c8', width: 5, alpha: 0.9, life: 0.5 });
  c.emit('se', { id: 'maidBell', delay: 0.45, gain: 0.9 });
}

/** 膝ぐりぐりの段（1〜3） */
function kneeStage(c, b, bound) {
  const K = cfg(c).knee;
  if (b.skillId === 'maidUltKnee' || bound.pressing) return 3;
  const t = bound.elapsed ?? 0;
  if (t >= K.grindSec || (flag(c, 'grind3') && t >= K.softSec)) return 3;
  return t >= K.softSec ? 2 : 1;
}

export const maidKit = {
  id: ID,

  /** 弱点の共有：観察 2 から、ほかの子が主人公の弱点の部位の技を選びやすくなる */
  allyWeights(e, actions) {
    const T = this.B.tactics.maidCoach;
    if (watchOf(this) < T.at) return;
    const weak = weakAttrOf(this.p);
    if (!weak) return;
    let any = false;
    for (const a of actions) if (a.skillId && SKILL_DEFS[a.skillId]?.attr === weak) { a.weight *= T.mul; any = true; }
    const run = this.save.currentRun;
    if (any && run.maidCoachFloor !== this.floorKey()) {
      run.maidCoachFloor = this.floorKey();
      const me = nearestOf(this, ID);
      if (me) sayLater(this, me.unit, 0.3, '皆さま。……この方の弱点は、こちらです');
      this.emit('log', 'girlNote', { text: 'メイドさんが、主人公の弱点をほかの子に教えている……（その部位の攻めが増える）' });
    }
  },

  drainMul(e, skillId) {
    const C = cfg(this);
    const W = C.watch;
    const w = watchOf(this);
    const attr = SKILL_DEFS[skillId]?.attr;
    const weak = weakAttrOf(this.p);
    const onWeak = attr === weak;
    const overwrite = !OWN.includes(weak) && attr === 'foot';
    let m = 1;
    if (w >= W.aimAt && (onWeak || overwrite)) m *= (onWeak ? C.weakMul : C.overwriteMul) * (flag(this, 'weakUp') ? C.weakUpMul : 1);
    if (w >= W.readAt && (this.B.skills[skillId]?.range ?? 1) > 1) m *= C.readMul;   // 避ける先を読む
    if (w >= W.doneAt && (onWeak || overwrite)) m *= C.doneMul;
    if (skillId === 'maidZone' && flag(this, 'legs')) m *= 1.5;
    if (skillId === 'maidReport' && flag(this, 'notebook')) m *= 1.4;
    const rec = this.save.currentRun.maidRecord;   // 絶頂のあとの記録：その部位を、正確に突く
    if (rec && attr === rec.attr) m *= rec.mul;
    return m;
  },

  bindMul(e, b, bound) {
    const C = cfg(this);
    const K = C.knee;
    const stage = kneeStage(this, b, bound);
    if (stage > (b.maidStage ?? 1)) {
      b.maidStage = stage;
      const hero = this.exp.hero;
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: stage === 3 ? 'ぐりぃっ' : 'ぐり、ぐり……', color: stage === 3 ? '#ff6fa8' : '#8fa3c8', size: stage === 3 ? 28 : 22, wobble: 0.06, life: 1.4 });
      this.speak(e, bound.pressing && stage === 3 ? SYS.pressed : stage === 3 ? SYS.knee3 : SYS.knee2, { bubble: false });
    }
    let m = K.mul[stage - 1] * (flag(this, 'grind') && stage >= 2 ? K.grindUp : 1) * (bound.pressing ? K.pressUp : 1);
    if (b.skillId === 'maidUltKnee') m *= 1.6;
    const weak = weakAttrOf(this.p);
    if (watchOf(this) >= C.watch.aimAt && (weak === 'foot' || !OWN.includes(weak))) m *= weak === 'foot' ? C.weakMul : C.overwriteMul;
    return m;
  },

  /** 焦らしの長さ（観察 4・膝の道 4 段）：寸止めの決壊を狙う */
  edgeSecMul() {
    return flag(this, 'edge') || watchOf(this) >= cfg(this).watch.edgeAt ? cfg(this).edgeMul : 1;
  },

  skillHit(e, pl) {
    const C = cfg(this);
    const { skillId } = pl;
    if (skillId === 'maidReport') {
      this.handleEvents(this.conditions.addStatus('weakExposed', C.reportTurns), e, skillId);
      const weak = weakAttrOf(this.p);
      const n = this.p.stats?.climaxByAttr?.[weak] ?? 0;
      sayLater(this, e, 0.5, n > 0 ? `ご主人様は、${ATTR_NAME[weak]}に ${n} 回負けておられます` : fill(SYS.weak, weak));
    }
    if (skillId === 'maidZone' || skillId === 'maidUltLeg') {
      if (flag(this, 'gaze')) this.handleEvents(this.conditions.addStatus('gazeLocked', 2), e, skillId);
      if (flag(this, 'gazeWatch')) addWatch(this, 1, e);
    }
    if (skillId === 'maidTrip') {
      this.handleEvents(this.conditions.addStatus('offBalance', 1), e, skillId);
      e.comboNext = 'maidKnee';
    }
  },

  choice(e, skillId, answer) {
    if (answer === 'accept' || answer === 'timeout') addWatch(this, 1, e);   // 見た：記録しておきます
  },

  climaxStart() {
    const near = nearestOf(this, ID, { visible: true });
    if (near && near.dist <= cfg(this).watch.sight) addWatch(this, cfg(this).watch.climaxGain, near.unit);
  },

  bindEnd(e) {
    if (flag(this, 'cling')) e.clingUntil = this.exp.turnCount + cfg(this).cling.turns;
  },

  damaged(e) {
    if (watchOf(this) > 0) addMeter(this, K_WATCH, -cfg(this).watch.hitDown, { max: cfg(this).watch.max });
    if (Math.random() < 0.3) this.speak(e, pick(SYS.dodge));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  turnEnd() {
    {
      const h = this.exp.hero;
      const run = this.save.currentRun;
      if (h?.dir && flag(this, 'ai')) {
        run.maidDirCounts ??= {};
        const k = `${h.dir.dx},${h.dir.dy}`;
        run.maidDirCounts[k] = (run.maidDirCounts[k] ?? 0) + 1;
      }
    }
    const W = cfg(this).watch;
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    // 完璧な専属メイド：観察が、冒険をまたいで残る（観察 2 から）
    if (flag(this, 'perfect') && !run.maidInit) {
      run.maidInit = true;
      if (watchOf(this) < W.perfectStart) this.setMeter(K_WATCH, W.perfectStart);
      const n = nearestOf(this, ID, { visible: true });
      if (n) sayLater(this, n.unit, 0.5, SYS.perfect);
    }
    // 避け方の癖：同じ向きに続けて動くと読まれる。いつもと違う向きなら、読みが外れる
    const pos = `${hero.tx},${hero.ty}`;
    const dir = `${hero.dir?.dx ?? 0},${hero.dir?.dy ?? 0}`;
    if (run.maidLastPos && run.maidLastPos !== pos) {
      if (dir === run.maidLastDir) run.maidStreak = (run.maidStreak ?? 0) + 1;
      else {
        if ((run.maidStreak ?? 0) >= 1 && watchOf(this) > 0) addMeter(this, K_WATCH, -1, { max: W.max });
        run.maidStreak = 0;
      }
      run.maidLastDir = dir;
    }
    run.maidLastPos = pos;
    const near = nearestOf(this, ID, { visible: true });
    if (!near || near.dist > W.sight) {
      run.maidAway = (run.maidAway ?? 0) + 1;
      if (run.maidAway >= W.awayTurns && watchOf(this) > 0) {
        run.maidAway = 0;
        addMeter(this, K_WATCH, -1, { max: W.max });
      }
      return;
    }
    run.maidAway = 0;
    if ((run.maidStreak ?? 0) >= 2) {
      run.maidStreak = 0;
      addWatch(this, W.habitGain, near.unit);
    }
    run.maidSeen = (run.maidSeen ?? 0) + 1;
    if (run.maidSeen % W.everyTurns === 0) addWatch(this, 1, near.unit);
  },

  /** 先読み（ウェブのブリッジ）：主人公のよく向く方向を覚えて、その先に立つ。正面（殴られるマス）からは外れる */
  act(e) {
    if (!flag(this, 'ai') || this.bound) return false;
    if (e.planned && e.intent && e.intent.kind !== 'move') return false;   // 2026-11-30：予告を守る（技・様子見などを予告した番は、立ち回りで動かない）
    const hero = this.exp.hero;
    const run = this.save.currentRun;
    const A = cfg(this).ai;
    if (inFront(this, e) && Math.random() < A.sidestepChance) return Boolean(this.exp.fleeStep?.(e, [hero]));
    const d = cheb(e, hero);
    if (d < 2 || d > A.readRange) return false;
    const counts = run.maidDirCounts ?? {};
    const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    if (!best) return false;
    const [dx, dy] = best[0].split(',').map(Number);
    this.exp.stepTowardUnit?.(e, { tx: hero.tx + dx * 2, ty: hero.ty + dy * 2 });
    return true;
  },

  weights(e, actions, dist) {
    const C = cfg(this);
    const w = watchOf(this);
    const turn = this.exp.turnCount;
    for (const a of actions) {
      if (a.skillId === 'maidDeclare') a.weight = w >= (flag(this, 'earlyDeclare') ? C.watch.readAt : C.watch.edgeAt) ? a.weight * 1.5 : 0;   // 観察 4 から
      if (a.skillId === 'maidReport') a.weight *= w >= C.watch.weakAt ? 0.8 : 0.3;
      if (a.category === 'bind' && (e.clingUntil ?? -1) >= turn) a.weight *= C.cling.bindMul;
      if (['maidUltLeg', 'maidUltKnee', 'maidUltReport'].includes(a.skillId)) a.weight *= 1.6;
    }
  }
};
