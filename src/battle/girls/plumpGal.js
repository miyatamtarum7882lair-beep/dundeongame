// File: src/battle/girls/plumpGal.js
// むちむちギャル（docs/girls/plumpGal.md。ユニーク）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   全身ホールド：胸から吸う拘束だが、足の弱さも重なる（胸と足の両方）
//   見物：ほかの子が主人公を拘束していると、攻撃せずに 2 マスまで寄って眺める。見られているあいだは「見とれ癖」が効く
//   ときめき（彼女につく。0〜100）：主人公が彼女の見える所で果てると +25（誰が果てさせても）。ホールド中もたまる
//     40：果てるところを見ると、彼女も吸う（おこぼれ）　70：特等席の観賞　100：全身ホールドが強くなる
//   時間稼ぎ（2026-11-21 のリワーク）：階でこすり合わせている子・吸われている冒険者（相手）がいると、わざと攻めを長くする
//     チャームポイントで直接の拍が相手ごとに増え（吸う量は同じ）、彼女に責められているあいだは相手の進みが速い。相手がいれば見物をやめて詰めてくる
//     専用イベント「このままでいいの？」（特等席の観賞・必殺技）：長い直接の責めのあいだ、相手がどんどん強くなっていくのを見せつける。こすり合わせは時間の制限なし
//   数値は balance.js の girls.plumpGal（data/stage1Girls.js）、台詞は data/dialogue/plumpGal.js の sys
import { PLUMP_DIALOGUE } from '../../data/dialogue/plumpGal.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { attrWeakMul } from '../weakness.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { treeSkillsOf } from '../skillTree.js';

const ID = 'plumpGal';
const K_THRILL = 'plumpGal.thrill';
const SYS = PLUMP_DIALOGUE.sys;
const WATCHES = ['plumpWatch'];

const cfg = (c) => webCfg(c.p, 'plumpGal', c.B) ?? c.B.girls.plumpGal;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `plump.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
export const thrillOf = (c) => c.meter(K_THRILL);
const watchDist = (c) => (flag(c, 'far') ? cfg(c).watchDistFar : cfg(c).watchDist);
/** ほかの子が主人公を拘束している（彼女は見物に回る） */
const boundByOthers = (c, e) => Boolean(c.bound && !c.bound.binders.some((b) => b.unit === e));
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => String(o[k] ?? ''));

/** 時間稼ぎの相手：こすり合わせている組・吸われている冒険者（その階の） */
export function stallTargets(c) {
  const pairs = (c.bonds?.active ?? []).filter((p) => c.exp.units.includes(p.a) && c.exp.units.includes(p.b));
  const npcs = (c.adventurers?.() ?? []).filter((a) => a.adv?.binders?.length && !(a.adv.down > 0));
  return { pairs, npcs, n: pairs.length + npcs.length };
}

/** いま、相手の進みを速めている時間稼ぎ（直接の責め・「このままでいいの？」） */
const stallOf = (c) => (c.plumpStall && c.exp.units.includes(c.plumpStall.unit) ? c.plumpStall : null);

/** 相手の進みぐあいを、頭上に出す（こすり合わせ：%・延長／冒険者：残りのレベル） */
function showTargets(c, T) {
  for (const p of T.pairs) {
    if (!c.exp.map.isVisible?.(p.a.tx, p.a.ty)) continue;
    const m = c.bonds.mid(p);
    const pct = Math.round(100 * Math.min(1, p.elapsed / c.bonds.durOf(p)));
    const text = p.overtimeBeats > 0 ? `延長 ${p.overtimeBeats}♡` : `${pct}%↑`;
    c.fx({ type: 'callout', x: m.x, y: m.y - 96, text, color: '#ff2d86', size: 18, life: 0.9, rise: 14 });
  }
  for (const a of T.npcs) {
    if (!c.exp.map.isVisible?.(a.tx, a.ty)) continue;
    const b = c.body(a);
    c.fx({ type: 'callout', x: b.x, y: c.head(a).y - 60, text: `Lv ${c.adventurerLevel(a)}↓`, color: '#9fe3ff', size: 16, life: 0.9, rise: 12 });
  }
}

/** 「このままでいいの？」：相手を名指しで、どんどん不利になっていくのを見せつける */
function eventLine(c, T) {
  const r = Math.random();
  if (T.pairs.length && r < 0.45) {
    const p = pick(T.pairs);
    const pct = Math.round(100 * Math.min(1, p.elapsed / c.bonds.durOf(p)));
    return fill(pick(SYS.eventPair), { a: p.a.name, b: p.b.name, pct });
  }
  if (T.npcs.length && r < 0.75) return fill(pick(SYS.eventNpc), { lv: c.adventurerLevel(pick(T.npcs)) });
  return pick(SYS.eventAny);
}

/** 「このままでいいの？」を始めてよいか（拘束・絶頂・ほかの技の演出・選択肢の最中は待つ） */
function plumpEventReady(c) {
  return !c.bound && !c.defeated && !c.choice && !c.encore && !c.solo && !c.climax.isClimax() && !c.director.busy() && !c.plumpStall;
}

/**
 * 「このままでいいの？」：主人公の隣へ詰めて（遠ければ飛んでくる）、特等席の観賞（覚えていれば必殺技）を、避けられない形で
 */
function plumpEvent(c, u, { force = false } = {}) {
  if (!c.exp.units.includes(u) || u.hp <= 0) return false;
  const hero = c.exp.hero;
  if (cheb(u, hero) > 1) {
    const from = c.body(u);
    c.pullToward(u, true);
    if (cheb(u, hero) > 1) return false;
    const to = c.body(u);
    c.fx({ type: 'flow', from, to, shapes: ['heart', 'dot'], colors: ['#ff6f9f', '#ffd36b', '#ffffff'], count: 18, size: [4, 8], life: 0.5, glow: true });
    c.emit('se', { id: 'heartPop', tx: u.tx, ty: u.ty });
  }
  if (u.bonding) c.bonds.interrupt?.(u);
  if (u.npcHold) c.adventurerRelease?.(u.npcHold);
  const own = [...(ENEMIES_BY_ID[ID]?.skills ?? []), ...treeSkillsOf(c.p, ID, c.B)];   // 覚えた必殺技も
  const skill = ['plumpUltSeat', 'plumpUltWrap'].find((id) => own.includes(id)) ?? 'plumpWatch';
  sayLater(c, u, 0.1, force ? 'あ、終わっちゃった？ ……ううん、まだだよ♡ みんな、これからだもん' : pick(SYS.hunt));
  c.useSkill(u, skill, { chargedUp: true, plumpEvent: true });
  return true;
}

/** 時間稼ぎが実った：ときめきと、ひとこと（見えていれば） */
function stallPaid(c) {
  const near = nearestOf(c, ID);
  if (!near) return;
  addThrill(c, cfg(c).stall.paidThrill, near.unit);
  if (c.exp.map.isVisible?.(near.unit.tx, near.unit.ty) && Math.random() < 0.6) sayLater(c, near.unit, 0.5, pick(SYS.paid));
}

export function addThrill(c, n, e = null) {
  const T = cfg(c).thrill;
  if (n > 0 && flag(c, 'fast')) n *= T.fastMul;
  const before = thrillOf(c);
  const after = addMeter(c, K_THRILL, n, { max: T.max, label: 'ときめき', color: '#ff6f9f', popupAt: 8 });
  const t = crossed(before, after, [T.watchAt, T.bestAt]);
  if (t == null) return after;
  const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
  if (t === T.bestAt) {
    if (who) sayLater(c, who, 0.3, SYS.best);
    c.emit('log', 'girlNote', { text: 'むちむちギャルのときめきが最高潮……全身ホールドが強くなった' });
  } else c.emit('log', 'girlNote', { text: 'むちむちギャルが、目を輝かせている……（特等席の観賞が来る）' });
  return after;
}

export const plumpKit = {
  id: ID,

  // ---- 時間稼ぎ ----
  // 彼女は、こすり合わせにも、冒険者を吸うのにも加わらない（時間を稼ぐ側）
  noRub: true,
  noNpc: true,

  /**
   * リアルタイム（ターンを待たない）：相手が出てきたら、詰めて「このままでいいの？」（cooldownSec 秒に 1 回）。
   *   force：必ず（おかわりを断って、絶頂のあとのこすり合わせが始まったとき）
   */
  realtime(dt) {
    const R = cfg(this).stall.realtime;
    this.plumpRt ??= { t: 0, cd: R.firstSec };
    const rt = this.plumpRt;
    rt.cd -= dt;
    rt.t -= dt;
    if (rt.t > 0) return;
    rt.t = R.checkSec;
    if (rt.cd > 0 || !plumpEventReady(this)) return;
    if (!stallTargets(this).n) return;
    const near = nearestOf(this, ID, { visible: true });
    if (!near || near.dist > R.dist) return;
    if (plumpEvent(this, near.unit)) rt.cd = R.cooldownSec;
  },

  /** 絶頂のあとのこすり合わせが始まった（おかわりを断った）：必ず「このままでいいの？」 */
  afterRubStarted() {
    const R = cfg(this).stall.realtime;
    this.later(R.afterRubDelay, () => {
      const near = nearestOf(this, ID);
      if (!near || near.dist > R.forceDist || !plumpEventReady(this)) return;
      if (plumpEvent(this, near.unit, { force: true })) {
        this.plumpRt ??= { t: 0, cd: 0 };
        this.plumpRt.cd = R.cooldownSec;
      }
    });
  },

  /** チャームポイントで直接の拍：相手ごとに増える。特等席の観賞・必殺技は「このままでいいの？」 */
  strikePlan(e, skillId, plan) {
    const S = cfg(this).stall;
    const T = stallTargets(this);
    const per = S.perTarget + (flag(this, 'longer') ? 1 : 0);
    if (S.event.skills.includes(skillId)) {
      const beats = Math.min(S.event.maxBeats, S.event.beats + (S.event.perTarget + (flag(this, 'longer') ? 1 : 0)) * T.n);
      return { ...plan, beats, gapSec: S.event.gapSec, event: true, targets: T.n, pattern: 'steady', drainMul: S.event.drainMul };
    }
    if (!T.n) return plan;
    return { ...plan, beats: plan.beats + Math.min(S.maxExtra, per * T.n), targets: T.n, pattern: 'steady' };
  },

  strikeStart(e, perf) {
    const plan = perf.payload.strike;
    const T = stallTargets(this);
    if (!plan.event && !T.n) return;
    this.plumpStall = {
      unit: e, event: Boolean(plan.event),
      pairs0: new Map(T.pairs.map((p) => [p, { elapsed: p.elapsed, beats: p.overtimeBeats ?? 0 }])),
      npcs0: new Map(T.npcs.map((a) => [a, this.adventurerLevel(a)]))
    };
    if (!plan.event) {
      sayLater(this, e, 0.3, pick(SYS.stall));
      return;
    }
    // 「このままでいいの？」：画面が桃色に沈み、彼女が問いかける
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: '#5a0f3f', alpha: 0.35, mode: 'edge', life: plan.beats * plan.gapSec + 0.8, inSec: 0.4 });
    this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: this.head(hero).y - 170, text: '「このままでいいの？」', color: '#ff6f9f', size: 34, wobble: 0.05, life: 2.4 });
    this.emit('se', { id: 'temptPrelude', gain: 0.9 });
    sayLater(this, e, 0.4, SYS.eventStart);
    this.emit('log', 'girlNote', { text: `むちむちギャルの「このままでいいの？」……ウチに責められているあいだ、こすり合わせ・冒険者の吸い上げがどんどん進む（こすり合わせは、時間の制限なし）` });
  },

  strikeBeat(e, index, count) {
    const s = stallOf(this);
    if (!s) return;
    const T = stallTargets(this);
    if (T.n) showTargets(this, T);
    if (s.event && index > 0 && index % cfg(this).stall.event.lineEvery === 0 && index < count - 1) this.speak(e, eventLine(this, T));
  },

  strikeEnd(e) {
    const s = stallOf(this) ?? this.plumpStall;
    this.plumpStall = null;
    if (!s?.event || !this.exp.units.includes(e)) return;
    // 終わり：あいだに、どれだけ不利になったか
    let pct = 0;
    let beats = 0;
    for (const [p, v] of s.pairs0) {
      if (!this.bonds.active.includes(p)) continue;
      pct += Math.round(100 * (p.elapsed - v.elapsed) / this.bonds.durOf(p));
      beats += (p.overtimeBeats ?? 0) - v.beats;
    }
    let lv = 0;
    for (const [a, l0] of s.npcs0) lv += Math.max(0, l0 - this.adventurerLevel(a));
    const parts = [pct > 0 && `こすり合わせ +${pct}%`, beats > 0 && `延長 +${beats}`, lv > 0 && `冒険者 −${lv} Lv`].filter(Boolean);
    sayLater(this, e, 0.2, SYS.eventEnd);
    if (parts.length) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(this.exp.hero).y - 140, text: `そのあいだに：${parts.join('・')}`, color: '#ffd6ec', size: 18, life: 2.6 });
    }
  },

  /** 彼女に責められているあいだ（直接の責め・全身ホールド）、相手の進みが速い */
  stallMul() {
    const S = cfg(this).stall;
    const hype = flag(this, 'hype');
    const s = stallOf(this);
    if (s) return s.event ? (hype ? S.event.hypeSpeed : S.event.speed) : (hype ? S.hypeSpeed : S.speed);
    if (this.bound?.binders.some((b) => b.unit.speciesId === ID)) return hype ? S.hypeSpeed : S.bindSpeed;
    return 1;
  },

  /** 「このままでいいの？」のあいだ、こすり合わせは時間の制限なし */
  rubUnlimited() {
    return Boolean(stallOf(this)?.event);
  },

  /** 時間稼ぎが実った：こすり合わせが完遂した・冒険者を吸い尽くした */
  rubComplete() { stallPaid(this); },
  npcEmptied() { stallPaid(this); },

  /** 見物している（主人公が見える所で） */
  watching() {
    const near = nearestOf(this, ID, { visible: true });
    return Boolean(near && near.dist <= watchDist(this));
  },

  drainMul(e, skillId) {
    return WATCHES.includes(skillId) && flag(this, 'hold') ? 1.3 : 1;
  },

  /** 全身ホールド：胸と足の両方（足の弱さも重なる） */
  bindMul(e, b) {
    if (b.skillId !== 'plumpHold') return 1;
    let m = attrWeakMul(this.p, 'foot');
    if (flag(this, 'bust')) m *= 1.2;
    if (flag(this, 'hold')) m *= 1.3;
    if (thrillOf(this) >= cfg(this).thrill.bestAt) m *= cfg(this).bestBindMul;
    return m;
  },

  skillHit(e, pl) {
    const { skillId } = pl;
    if (skillId === 'plumpThigh') this.handleEvents(this.conditions.addStatus('pinned', flag(this, 'sandwich2') ? 2 : 1), e, skillId);
    else if (skillId === 'plumpCome') this.handleEvents(this.conditions.addStatus('gazeLocked', flag(this, 'appeal') ? 2 : 1), e, skillId);
  },

  /** むちむちプレス：隣に降りてきたら、そのまま全身ホールド */
  strikeHit(e) {
    if (this.bound || cheb(e, this.exp.hero) > 1) {
      this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
      return;
    }
    this.startBound?.(e, 'plumpHold');
  },

  bindStart(e) {
    if (!this.bound?.binders.some((b) => b.unit === e) || !flag(this, 'call')) return;
    for (const u of this.exp.units) if (u.kind === 'enemy' && u !== e) u.lured = true;   // 呼びこみ：階の子が寄ってくる
    this.emit('log', 'girlNote', { text: 'むちむちギャルの声で、階の子たちが集まってくる……' });
  },

  bindSecond(e, b) {
    if (b.skillId !== 'plumpHold') return;
    b.plumpSec = (b.plumpSec ?? 0) + 1;
    if (b.plumpSec < cfg(this).thrill.holdEvery) return;
    b.plumpSec = 0;
    addThrill(this, cfg(this).thrill.hold * (flag(this, 'together') ? 2 : 1), e);
  },

  damaged(e) {
    addThrill(this, -cfg(this).thrill.hitDown, e);
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 主人公が果てた：見える所にいれば、ときめく（誰が果てさせても）。40 からは、おこぼれを吸う */
  climaxStart() {
    const near = nearestOf(this, ID, { visible: true });
    if (!near || near.dist > watchDist(this)) return;
    const C = cfg(this);
    this.save.currentRun.plumpLastSeen = this.exp.turnCount;
    addThrill(this, C.thrill.watch, near.unit);
    if (thrillOf(this) >= C.thrill.leechAt) this.gimmickDrain(near.unit, flag(this, 'leech') ? C.leechUp : C.leech, 'bust', 'おこぼれ');
    if (flag(this, 'seen')) this.gainWeakness('gaze', C.seenWeak, { delay: 1.4 });
    sayLater(this, near.unit, 1.0, SYS.seen);
    // 見ーちゃった♡（チャームポイントのイベント）：果てさせた子の絵のあとに、彼女の胸と脚が大きく映る
    const G = this.B.charmGlimpse.plump;
    const u = near.unit;
    this.later(G.seenDelay, () => {
      if (!this.exp.units.includes(u)) return;
      this.charmGlimpse(u, 'bust', 'climax', { key: ID, scale: 1.1, sec: 1.6 });
      const h = this.head(u);
      this.fx({ type: 'callout', x: h.x, y: h.y - 40, text: '見ーちゃった♡', color: '#ff6f9f', size: 26, wobble: 0.1, life: 1.8, rise: 10 });
      this.emit('se', { id: 'gazeLock', gain: 0.8 });
    });
  },

  turnEnd() {
    const near = nearestOf(this, ID);
    if (!near) return;
    const r = this.save.currentRun;
    // 特等席（チャームポイントのイベント）：見物を始めたら、画面の右上から小さく見ている（見物のあいだ）
    const watch = plumpKit.watching.call(this);
    const seer0 = watch ? nearestOf(this, ID, { visible: true })?.unit : null;
    for (const u of this.exp.units) if (u.speciesId === ID) u.plumpWatching = u === seer0 && Boolean(this.bound || this.climax?.isClimax?.());   // 見物の目（ほかの子に搾られているのを、眺めている）
    if (watch && !r.plumpDockShown) {
      const seer = nearestOf(this, ID, { visible: true })?.unit;
      if (seer) this.emit('charmDock', { slot: 'plump', unit: seer, attr: 'bust' });
    }
    r.plumpDockShown = watch;
    const T = cfg(this).thrill;
    r.plumpLastSeen ??= this.exp.turnCount;
    if (this.exp.turnCount - r.plumpLastSeen >= T.boredTurns) {   // 果てるところを見ないまま：冷める
      r.plumpLastSeen = this.exp.turnCount;
      addThrill(this, -T.bored);
    }
  },

  /** 見物：ほかの子が拘束していると、2 マスまで寄って眺める。見物上手（ブリッジ）：主人公が弱るまでは、自分から詰めない
   *   時間稼ぎ：相手（こすり合わせ・吸われている冒険者）がいれば、見物はやめて、主人公に詰めてくる */
  act(e) {
    const hero = this.exp.hero;
    const d = cheb(e, hero);
    if (!this.bound && stallTargets(this).n) {
      if (d > 1) {
        this.exp.stepTowardUnit?.(e, hero);
        if (e.plumpHuntSaid !== this.floorKey() && this.exp.map.isVisible?.(e.tx, e.ty)) {
          e.plumpHuntSaid = this.floorKey();
          sayLater(this, e, 0.3, pick(SYS.hunt));
        }
        return true;
      }
      return false;   // 隣：攻める（長い直接の責めで、時間を稼ぐ）
    }
    if (boundByOthers(this, e)) {
      if (d > cfg(this).watchStand) this.exp.stepTowardUnit?.(e, hero);
      if (e.plumpWatchKey !== this.bound) {
        e.plumpWatchKey = this.bound;
        if (this.exp.map.isVisible?.(e.tx, e.ty)) sayLater(this, e, 0.4, pick(SYS.watch));
      }
      return true;   // 見物（攻撃しない）
    }
    return false;
  },

  weights(e, actions, dist) {
    const T = cfg(this).thrill;
    const lowMp = this.hs.mp <= this.hs.maxMp * cfg(this).ai.lowMp;
    for (const a of actions) {
      if (WATCHES.includes(a.skillId)) a.weight = thrillOf(this) >= T.watchAt && dist <= 1 ? a.weight * 8 : 0;   // ときめき 70 から
      if (flag(this, 'ai') && !lowMp && a.category === 'bind') a.weight *= 0.3;   // 見物上手：弱るまで待つ
      if (flag(this, 'ai') && lowMp && a.category === 'bind') a.weight *= 2;
      if (['plumpUltWrap', 'plumpUltSeat'].includes(a.skillId)) a.weight *= 1.6;
    }
    // 時間稼ぎ：相手がいれば、長くなる技（チャームポイントで直接）を選びやすい。果てさせると時間稼ぎが終わるので、拘束は控える（bindMul）
    //   「このままでいいの？」は、ときめきが足りなくても。余韻のあいだ（果てたばかり）も、拘束は控える
    const S = cfg(this).stall;
    const stalling = stallTargets(this).n > 0;
    const afterglow = this.climax?.isAfterglow?.();
    for (const a of actions) {
      if (stalling && S.event.skills.includes(a.skillId) && dist <= 1) a.weight = Math.max(a.weight, 1) * S.huntMul * 2;
      else if (stalling && a.category === 'special') a.weight *= S.huntMul;
      if (a.category === 'bind' && (stalling || afterglow)) a.weight *= S.bindMul;
    }
  }
};
