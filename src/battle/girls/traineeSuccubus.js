// File: src/battle/girls/traineeSuccubus.js
// 見習いサキュバス（docs/stage2/design.md 3-4）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   自信（この冒険のあいだ。0〜100）：吸う・果てさせると上がる。控えめ（〜39）→ 慣れてきた（40〜79）→ 大胆（80〜）
//     控えめのうちは吸う量 ×0.8、大胆で ×1.3。「はじめての本気」は大胆のときだけ
//   見よう見まね：5 マス以内でほかの子の技が当たると覚えて、6 ターンのうちに、弱めに（×0.6。サキュバス系統の技は ×1）まねる
//   イベント「実習のお願い」（1 階に 1 回。docs/stage2/design.md 14 章）：見つかると、隣まで来て「練習させてください」。
//     断らない・黙っていると、もともと持っている技で 3 回練習（最後で果てる）。終わると、その技が永続で強くなる（p.trnMastery）
//   数値は balance.js の girls.traineeSuccubus（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の TRN_DIALOGUE
import { TRN_DIALOGUE } from '../../data/dialogue/stage2.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { lineageOf } from '../../data/lineages.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';
import { evCanStart, evMark, evRunning, evBored, evClose, evBeg, evAnswer, evRoundGate, evEdge, evRoundEnd, evStrikePlan, evRealtime, evStepTo, evZone, inZone, cheb as evCheb, evBoost, evDensity } from './girlEvent.js';

const ID = 'traineeSuccubus';
const K_CONF = 'traineeSuccubus.conf';
const SYS = TRN_DIALOGUE.sys;
const FIRST = ['trnFirst'];

const cfg = (c) => webCfg(c.p, 'traineeSuccubus', c.B) ?? c.B.girls.traineeSuccubus;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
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

// ---------- イベント「実習のお願い」 ----------
const EV = 'trnLesson';
const ecfg = (c) => cfg(c).event;
const LESSON = { text: '実習のお願い♡', name: '見習いサキュバス', color: '#ff5577' };

/** 練習を終えた回数（永続。ゲームをまたいで残る） */
export const masteryOf = (c, skillId) => c.p?.trnMastery?.[skillId] ?? 0;
/** ものにした回数（上限まで） */
const masteredN = (c, skillId) => (skillId ? Math.min(ecfg(c).masteryMax, masteryOf(c, skillId)) : 0);
/** ものにした技を使った回数（永続）。使うたびに育つ */
export const masterUsesOf = (c, skillId) => c.p?.trnMasterUses?.[skillId] ?? 0;
/** 練習を終えた技の、吸う量の倍率（ものにした回数 × masteryMul。使うたびに +masterGrow、masterGrowMax 倍まで） */
export const masteryMul = (c, skillId) => {
  const E = ecfg(c);
  const n = Math.min(E.masteryMax, masteryOf(c, skillId));
  if (!n) return 1;
  return (1 + E.masteryMul * n) * Math.min(E.masterGrowMax ?? 1, 1 + (E.masterGrow ?? 0) * masterUsesOf(c, skillId));
};
/** 実習を終えた数（すべての技の合計） */
const lessonsDone = (c) => Object.values(c.p?.trnMastery ?? {}).reduce((a, b) => a + b, 0);
/** 実習のエスカレートの上乗せ：終えた数ごとに +lesson（lessonMax 倍まで） */
const lessonEsc = (c) => { const X = ecfg(c).escalate ?? {}; return Math.min(X.lessonMax ?? 1, 1 + (X.lesson ?? 0) * lessonsDone(c)); };

/** 練習する技：もともと持っている技のうち、いちばん練習していないもの（同じなら、くじ） */
function pickPractice(c) {
  const list = [...ecfg(c).practice].sort(() => Math.random() - 0.5);
  return list.sort((a, b) => Math.min(ecfg(c).masteryMax, masteryOf(c, a)) - Math.min(ecfg(c).masteryMax, masteryOf(c, b)))[0];
}

/** 練習を終えた：その技が、永続で強くなる */
function master(c, e, skillId) {
  const E = ecfg(c);
  const name = c.skillLabel(skillId);
  if (!c.save.sandboxBackup && !c.exp?.arena) {
    c.p.trnMastery ??= {};
    c.p.trnMastery[skillId] = Math.min(E.masteryMax, masteryOf(c, skillId) + 1);
  }
  addConf(c, E.confGain, e);
  c.treeGain(e, E.treePoints, e);
  sayLater(c, e, 0.1, SYS.practiceDone);
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const mul = Math.round(masteryMul(c, skillId) * 10) / 10;
  c.fx({ type: 'wash', delay: 0.4, color: '#ff5577', alpha: 0.3, mode: 'edge', life: 1.8, inSec: 0.1 });
  c.fx({ type: 'callout', delay: 0.5, x: hb.x, y: c.head(hero).y - 150, text: `「${name}」を、ものにされた……（ずっと、吸う量 ×${mul}）`, color: '#ff5577', size: 22, wobble: 0.05, life: 3.0 });
  const b = c.body(e);
  c.fx({ type: 'burst', delay: 0.5, x: b.x, y: c.head(e).y, shapes: ['heart', 'star'], colors: ['#ff5577', '#ffd36b', '#ffffff'], count: 26, speed: [60, 200], size: [4, 9], life: 1.2, glow: true });
  c.emit('se', { id: 'webBridge', delay: 0.5 });
  c.emit('log', 'girlNote', { text: `見習いサキュバスが「${name}」をものにした……（この先ずっと、吸う量 ×${mul}）` });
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
    m *= masteryMul(this, skillId);   // 実習で、ものにした技（永続）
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
    // 実習の練習：自信がつく。次の回へ
    if (evRunning(e) && skillId === e.gev.skill) {
      addConf(this, 8, e);
      const i = Math.max(0, (e.gev.round ?? 1) - 1);
      this.charmGlimpse(e, i >= 2 ? 'bust' : 'hand', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.0 + 0.15 * i, sec: 1.4 + 0.3 * i });
      evRoundEnd(this, e, ecfg(this));
      return;
    }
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
    if (skillId === EV) return;
    if (answer === 'accept') addConf(this, cfg(this).conf.accept, e);
  },

  /** 実習のお願い：答え／練習の始まり */
  skillGate(e, skillId, flags) {
    const E = ecfg(this);
    if (skillId === EV) {
      const practice = e.gev?.skill ?? pickPractice(this);
      return evAnswer(this, e, flags, {
        E, skill: practice,
        onResist: () => this.speak(e, SYS.lessonRefused),
        onStart: () => {
          const hb = this.body(this.exp.hero);
          this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 70, text: `「${this.skillLabel(practice, e)}」の練習台に……`, color: '#ff5577', size: 18, life: 1.8 });
          this.emit('log', 'girlNote', { text: `見習いサキュバスの実習に、付き合ってしまった……（「${this.skillLabel(practice, e)}」を 3 回）` });
        }
      });
    }
    if (evRunning(e) && skillId === e.gev.skill) return evRoundGate(this, e, E);
    return true;
  },

  /** 練習の 1・2 回目は焦らし（まだ果てちゃだめ）。3 回目の本番で果てさせる */
  edgeMode(e, skillId) {
    return evEdge(e, skillId);
  },

  /** イベントの責めのあいだ：吸う量・上限が大きい（おしりでハメハメと同じ） */
  expBoost(o = {}) {
    return evBoost(this, ID, ecfg(this), { ...o, extra: lessonEsc(this) });   // 実習を終えた数だけ、次の実習はもっと激しい
  },


  /** 練習：回を追うごとに、多く・速く。ものにした技：拍が多く・速く・絵が大きく・強さの段が上がる（演出が派手） */
  strikePlan(e, skillId, plan) {
    const ev = evStrikePlan(e, skillId, plan, ecfg(this));
    if (ev) return ev;
    const n = masteredN(this, skillId);
    if (!n) return plan;
    const E = ecfg(this);
    // 決まった型（溜めてむわっ など）は、拍を重ねる型に（拍の数が効くように）。最後の拍は strikeBeat で大きく
    return { ...plan, pattern: 'steady', beats: Math.max(3, plan.beats ?? 3) + E.masterBeats * n, gapSec: (plan.gapSec ?? 0.3) * (1 - E.masterGap * n), size: Math.round((plan.size ?? 440) * (1 + E.masterSize * n)), power: Math.min(4, (plan.power ?? 1) + n) };
  },

  /** ものにした技の始まり：金色の光と、きらめく音・名前 */
  strikeStart(e, perf) {
    const id = perf?.payload?.skillId;
    const n = masteredN(this, id);
    if (!n || evRunning(e)) return;
    if (!this.save.sandboxBackup && !this.exp?.arena) {
      this.p.trnMasterUses ??= {};
      this.p.trnMasterUses[id] = masterUsesOf(this, id) + 1;
    }
    const b = this.body(e);
    const hb = this.body(this.exp.hero);
    this.emit('se', { id: 'masteredSkill', params: { n }, gain: 0.8 + 0.15 * n });
    this.fx({ type: 'ring', x: b.x, y: b.y + 20, r: 70 + 20 * n, squash: 0.45, color: '#ffd36b', width: 5 + n, alpha: 0.9, life: 1.0 });
    this.fx({ type: 'swirl', x: b.x, y: b.y - 20, shapes: ['heart', 'star'], colors: ['#ffd36b', '#ff5577', '#ffffff'], count: 16 + 8 * n, r0: 120, r1: 10, turns: 1.2, life: 0.9, size: [4, 9], glow: true });
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 150, text: `${this.skillLabel(id, e)}`, color: '#ffd36b', size: 24 + 3 * n, wobble: 0.06, life: 1.8 });
    this.charmGlimpse(e, 'bust', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.0 + 0.12 * n, sec: 1.4 });
  },

  /** ものにした技の拍：金のハートが弾けて、最後の拍で大きく */
  strikeBeat(e, index, count, perf) {
    const id = perf?.payload?.skillId;
    const n = masteredN(this, id);
    if (!n || evRunning(e)) return;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['heart', 'star'], colors: ['#ffd36b', '#ff5577'], count: 4 + 2 * n, speed: [60, 160], size: [4, 8], life: 0.6, glow: true });
    if (index >= count - 1) {
      this.fx({ type: 'flash', color: '#fff3c4', alpha: 0.3 + 0.1 * n, life: 0.3 });
      this.fx({ type: 'shake', power: 0.8 + 0.4 * n });
      this.emit('se', { id: 'muwa', gain: 0.8 + 0.1 * n });
    }
  },

  /** 濃さ：イベントの責めのあいだ。ものにした技も、一気に濃くする */
  densityBurst(e, skillId) {
    const ev = evDensity(e, skillId, ecfg(this));
    if (ev) return ev;
    const n = masteredN(this, skillId);
    if (!n) return undefined;
    const D = ecfg(this).masterDensity;
    return { flat: D.flat * n, pct: D.pct * n };
  },

  /** 次の練習へ。終わったら、その技をものにする */
  realtime(dt) {
    evRealtime(this, dt, { id: ID, E: ecfg(this), extra: () => lessonEsc(this), call: SYS.practiceCall, tease: SYS.practiceTease, onDone: (e) => master(this, e, e.gev.skill) });
  },

  /** 本番で果てたときの台詞 */
  soloLines(e) {
    return e.gev?.phase === 'runEnd' ? { ...SYS.practiceScene, drain: SYS.practiceDrain } : null;
  },

  /** 技の名前の後ろ（実習で、ものにした技） */
  skillTag(e, skillId) {
    const n = Math.min(ecfg(this).masteryMax, masteryOf(this, skillId));
    return n > 0 ? `実習済み${n > 1 ? `×${n}` : ''}` : null;
  },

  damaged(e) {
    if (e.gev?.phase === 'come') {   // お願いする前に叩かれた
      evClose(this, e);
      this.speak(e, SYS.lessonRefused);
    }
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
    // ---- イベント「実習のお願い」 ----
    const E = ecfg(this);
    const ev = e.gev;
    if (evRunning(e) || ev?.phase === 'beg') return true;
    if (!ev && evCanStart(this, e, EV, E)) {
      evMark(this, EV);
      e.gev = { phase: 'come', skill: pickPractice(this) };
      e.eventMark = { ...LESSON };
      sayLater(this, e, 0.2, pick(SYS.lessonCome));
      this.emit('log', 'girlNote', { text: '見習いサキュバスが、なにかお願いしたそうに寄ってくる……' });
      return true;
    }
    if (ev?.phase === 'come') {
      if (evCheb(e, this.exp.hero) <= 1) { evBeg(this, e, EV); return true; }
      if (evBored(this, e, E, e, SYS.lessonBored)) return false;
      this.exp.stepTowardUnit?.(e, this.exp.hero);
      return true;
    }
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
