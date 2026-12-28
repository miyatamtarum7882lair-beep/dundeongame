// File: src/battle/girls/soleImp.js
// あしうら小悪魔（docs/stage2/design.md 3-2）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   足払いで転ばせる（移動不能 1 ターン）→ 転んでいるあいだだけ、得意技「にゅっこにゅっこ按摩」（細かい拍がたくさん）
//   ほぐれ（主人公につく。0〜100）：足の技で上がる。花畑の上では ×1.5。高いほど、にゅっこにゅっこの拍と吸う量が増える
//   イベント「お花畑のあしうら按摩屋さん」（1 階に 1 回。docs/stage2/design.md 14 章）：見つかると、近くの花畑にお店を開く。
//     お店の床に入るか隣に来ると「寝ころんで？」。断らない・黙っていると、つんつん → ふみふみ → にゅっこにゅっこ特別コース（最後で果てる）
//   ちょこまか（2026-11-22）：足で当てるたびに、主人公のまわりの別のマスへぴょんと回りこむ（背中側を好む）。
//     背中から足払い：転ぶのが長い。2 マス先からスライディングの足払い。転んだら、離れていても飛びついて、にゅっこにゅっこ
//   踏みこぼし（2026-11-23。battle/combatSpill.js）：足の技でほぐされると、主人公の経験値（ときどき加護）がこぼれて床に落ちる。
//     スキル・スキルウェブのノードもこぼれる。踏めば拾う（主人公も拾い戻せる）。女の子が拾うと、その子が育つ（経験値・スキルウェブ）
//   数値は balance.js の girls.soleImp（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の SOLE_DIALOGUE
import { SOLE_DIALOGUE } from '../../data/dialogue/stage2.js';
import { weakPct } from '../weakness.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';
import { bfsDistances, NEAR8 } from '../../dungeon/gridMath.js';
import { reachOk } from '../../dungeon/levels.js';
import { evCanStart, evMark, evRunning, evBored, evClose, evBeg, evAnswer, evRoundGate, evEdge, evRoundEnd, evStrikePlan, evRealtime, evStepTo, evZone, inZone, cheb as evCheb, evBoost, evDensity } from './girlEvent.js';
import { DECO } from '../../dungeon/tiles.js';

const ID = 'soleImp';
const K_LOOSE = 'soleImp.loose';
const SYS = SOLE_DIALOGUE.sys;
const NYUKKO = ['soleNyukko', 'soleUltMassage'];

const cfg = (c) => webCfg(c.p, 'soleImp', c.B) ?? c.B.girls.soleImp;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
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

/**
 * にゅっこにゅっこを使えるか（2026-11-23）：自分の足払いで転ばせたあとに、一度だけ（寝かせたまま：二度）。
 *   前は「転んでいる（移動不能）あいだ」ずっとだったので、ほかの子に動けなくされていると、隣で毎ターン使っていた
 */
export function nyukkoReady(c) {
  const run = c.save.currentRun;
  const within = cfg(c).nyukko.pinnedWithin + (flag(c, 'keep') ? 1 : 0);
  if ((c.exp.turnCount ?? 0) - (run.soleTripTurn ?? -99) > within) return false;
  return (run.soleNyukkoUses ?? 0) < 1 + (flag(c, 'keep') ? 1 : 0);
}

// ---------- イベント「お花畑のあしうら按摩屋さん」 ----------
const EV = 'soleSalon';
const COURSES = ['soleCourse1', 'soleCourse2', 'soleCourse3'];
const ecfg = (c) => cfg(c).event;
const SHOP = { text: 'あしうら按摩屋さん♡', name: 'あしうら小悪魔', color: '#9966ff' };

/** お店を開く所：歩いて shopDist 歩以内の、いちばん近い花畑（無ければ、その場） */
function shopSpot(c, e) {
  const E = ecfg(c);
  const m = c.exp.map;
  const dist = bfsDistances(m.w, m.h, c.exp.walk, e.tx, e.ty);
  let best = null;
  for (let i = 0; i < dist.length; i++) {
    const d = dist[i];
    if (d < 0 || d > E.shopDist) continue;
    const x = i % m.w;
    const y = Math.floor(i / m.w);
    if (m.decoAt?.(x, y) !== DECO.FLOWER) continue;
    const u = c.exp.unitAt(x, y);
    if (u && u !== e) continue;
    if (!best || d < best.d) best = { x, y, d };
  }
  return best ?? { x: e.tx, y: e.ty, d: 0 };
}

function openShop(c, e) {
  const t = shopSpot(c, e);
  evMark(c, EV);
  e.gev = { phase: 'go', shop: { x: t.x, y: t.y } };
  e.eventMark = { ...SHOP, text: 'お店の準備中……♡' };
  sayLater(c, e, 0.2, pick(SYS.shopOpen));
  c.emit('log', 'girlNote', { text: 'あしうら小悪魔が、お花畑で「あしうら按摩屋さん」を開くらしい……（寝ころぶと、ほぐされる）' });
  if (t.d === 0) shopReady(c, e);
}

/** 開店：お店の床（まわりのマス）が光る */
function shopReady(c, e) {
  e.gev.phase = 'open';
  e.eventMark = { ...SHOP };
  e.eventZone = { r: ecfg(c).zoneR, color: '#9966ff', tiles: evZone(c, e.tx, e.ty, ecfg(c).zoneR, [{ x: e.tx, y: e.ty }]) };   // お店はその子のまわり（動けば、ついてくる）
  const b = c.body(e);
  c.fx({ type: 'callout', x: b.x, y: c.head(e).y - 50, text: '開店〜♡', color: '#9966ff', size: 22, wobble: 0.06, life: 1.6 });
  c.fx({ type: 'burst', x: b.x, y: b.y, shapes: ['heart', 'star'], colors: ['#9966ff', '#ffd6ec', '#ffffff'], count: 16, speed: [40, 140], size: [4, 8], life: 0.9, glow: true });
  c.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 0.7 });
  c.exp.refresh?.();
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

/** 転ばせた（足払い・つま先立ち）。くすくす笑い（ウェブ）：まわりの子に居場所が伝わる */
export function trip(c, e, pin = true) {
  c.save.currentRun.soleTripTurn = c.exp.turnCount;
  c.save.currentRun.soleNyukkoUses = 0;   // この足払いのあと、にゅっこにゅっこを使える回数を数え直す
  if (pin) c.handleEvents(c.conditions.addStatus('pinned', 1), e, null);
  sayLater(c, e, 0.3, pick(SYS.trip));
  const hero = c.exp.hero;
  const hb = c.body(hero);
  c.fx({ type: 'callout', se: 'tumble', delay: 0.2, x: hb.x, y: c.head(hero).y - 60, text: '転ばされた……（にゅっこにゅっこが来る）', color: '#9966ff', size: 17, life: 1.6 });
  if (!flag(c, 'giggle')) return;
  let n = 0;
  for (const u of c.exp.units) {
    if (u.kind !== 'enemy' || u === e || u.hp <= 0 || Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) > 8) continue;
    u.lured = true;
    n += 1;
  }
  if (n) c.emit('log', 'girlNote', { text: `あしうら小悪魔のくすくす笑いで、まわりの ${n} 人に居場所を知られた` });
}

/**
 * 踏みこぼし：その技で、何粒こぼれるか（ほぐれが高いほど多い）。加護もこぼれるか。少し遅れて（当たりに合わせて）こぼす
 *   course：按摩屋さんのコース（0〜2）／last：最後のコース（加護がこぼれる）
 */
export function spillCount(c, skillId, { course = null, last = false } = {}) {
  const SP = cfg(c).spill;
  let n = course != null ? SP.course[course] ?? 0 : SP.perHit[skillId] ?? 0;
  const habit = weakPct(c.p, 'spillHabit') > 0;   // 専用デバフ「こぼれ癖」（按摩屋さん）
  if (course == null && !habit && SP.chance[skillId] != null && Math.random() >= SP.chance[skillId]) n = 0;   // こぼれ癖：必ずこぼれる
  if (n <= 0) return { n: 0, web: false };
  if (habit) n += 1;
  const L = looseOf(c);
  n += SP.looseBonus.filter((at) => L >= at).length;
  if (flag(c, 'leaky')) n += SP.leakyAt.filter((at) => L >= at).length;   // こぼれやすい体（ウェブ）
  if (NYUKKO.includes(skillId) && flag(c, 'nyukkoUp')) n += 1;   // 足裏の主（ウェブ）
  const W = SP.web;
  const webChance = last ? W.course : skillId === 'soleUltMassage' ? W.ult : skillId === 'soleNyukko' && flag(c, 'blessing') ? W.nyukko : 0;
  return { n, web: Math.random() < webChance * (habit ? 2 : 1) };   // web：スキルかノードも、ひとつこぼれる（こぼれ癖：×2）
}

/**
 * 踏みこぼしの拍（2026-11-23）：攻撃の音が鳴る拍に合わせて、1 つずつこぼれる。n つなら、拍を等間隔に n か所選ぶ。
 *   拍が n より少ない技（1 拍の技など）は、最初の拍から spill.gapSec ごとに、等間隔で。スキル・ノードは最後の 1 つと一緒に
 */
function spillBeat(c, e, pl, index, count) {
  if (index === 0 || !pl.spillPlan) {
    const ev = e.gev;
    const course = evRunning(e) && pl.skillId === ev?.skill ? Math.max(0, Math.min(ecfg(c).rounds, ev.round ?? 1) - 1) : null;
    const { n, web } = spillCount(c, pl.skillId, course != null ? { course, last: course >= ecfg(c).rounds - 1 } : {});
    pl.spillPlan = { n, web, done: 0, beats: n > 0 && count >= n ? Array.from({ length: n }, (_, k) => Math.floor((k * count) / n)) : null };
    if (n > 0 && Math.random() < 0.4) sayLater(c, e, 0.3, pick(SYS.spill));
  }
  const P = pl.spillPlan;
  if (!(P.n > 0) || P.done >= P.n) return;
  const one = (k) => {
    if (!c.exp.units.includes(e) || c.defeated) return;
    c.spillFrom?.(e, 1, { piece: P.web && k === P.n - 1, seq: [k + 1, P.n] });
  };
  if (P.beats) {
    while (P.done < P.n && P.beats[P.done] === index) one(P.done++);
    return;
  }
  // 拍が足りない：この拍から、等間隔に
  const gap = cfg(c).spill.gapSec;
  for (let k = P.done; k < P.n; k++) c.later((k - P.done) * gap, () => one(k));
  P.done = P.n;
}

const chebU = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

/** 主人公の背中側にいるか（主人公の向きと、反対の側） */
export function behindHero(c, e) {
  const h = c.exp.hero;
  const d = h.dir ?? { dx: 0, dy: 1 };
  return chebU(e, h) <= 1 && (e.tx - h.tx) * d.dx + (e.ty - h.ty) * d.dy < 0;
}

/** 主人公の隣の空いたマス。背中側から順に（同じなら、くじ） */
function spotsAroundHero(c, e) {
  const h = c.exp.hero;
  const d = h.dir ?? { dx: 0, dy: 1 };
  const list = [];
  for (const [dx, dy] of NEAR8) {
    const x = h.tx + dx;
    const y = h.ty + dy;
    if (!c.exp.map.isWalkable(x, y) || (x === e.tx && y === e.ty)) continue;
    if (!reachOk(c.exp.map, h.tx, h.ty, x, y)) continue;   // 2026-12-12：高台の上と下（主人公に届かないマス）へは、跳ばない
    const u = c.exp.unitAt(x, y);
    if (u && u !== e) continue;
    list.push({ x, y, score: dx * d.dx + dy * d.dy + Math.random() * 0.5 });
  }
  return list.sort((a, b) => a.score - b.score);
}

/** ちょこまか：ぴょんと、主人公のまわりの別のマスへ（背中側を好む） */
export function dart(c, e) {
  const p = spotsAroundHero(c, e)[0];
  if (!p) return false;
  c.later(cfg(c).dart.delay, () => {
    if (!c.exp.units.includes(e) || e.hp <= 0 || c.bound || c.solo || c.climax.isClimax() || c.exp.unitAt(p.x, p.y)) return;
    if (chebU(e, c.exp.hero) > 1) return;   // そのあいだに離れた
    const b0 = c.body(e), x0 = e.tx, y0 = e.ty;
    e.moveTo(p.x, p.y);
    c.girlLeap(e, x0, y0, { sec: 0.34, mute: true });   // ぴょんっ（2026-12-28。前は、ぱっと移っていた）
    c.exp.refresh?.();
    const b = c.body(e);
    c.fx({ type: 'burst', x: b0.x, y: b0.y - 10, shapes: ['heart', 'star'], colors: ['#9966ff', '#ffd6ec'], count: 6, speed: [30, 90], size: [3, 6], life: 0.5, glow: true });
    c.fx({ type: 'callout', x: b.x, y: c.head(e).y - 30, text: 'ぴょんっ♡', color: '#9966ff', size: 16, life: 0.9 });
    c.emit('se', { id: 'heelStep', tx: p.x, ty: p.y, gain: 0.7 });
    if (Math.random() < 0.5) sayLater(c, e, 0.1, pick(SYS.dart));
  });
  return true;
}

/** すべりこむ：主人公の隣へ（スライディングの足払いが当たった） */
function slideIn(c, e) {
  if (chebU(e, c.exp.hero) <= 1) return;
  const near = spotsAroundHero(c, e).sort((a, b) => Math.max(Math.abs(a.x - e.tx), Math.abs(a.y - e.ty)) - Math.max(Math.abs(b.x - e.tx), Math.abs(b.y - e.ty)))[0];
  if (!near) return;
  e.moveTo(near.x, near.y);
  c.exp.refresh?.();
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

  /** にゅっこにゅっこ：細かい拍がたくさん。ほぐれの分だけ増える。按摩屋さんのコース：回を追うごとに、多く・速く */
  strikePlan(e, skillId, plan) {
    const course = evStrikePlan(e, skillId, plan, ecfg(this));
    if (course) return course;
    if (!NYUKKO.includes(skillId)) return plan;
    const L = cfg(this).loose;
    const beats = 8 + Math.floor(looseOf(this) / L.beatsPer) + (flag(this, 'endless') ? 3 : 0);
    return { ...plan, beats, gapSec: 0.16, pattern: 'steady' };
  },

  /** 拍ごと（攻撃の音が鳴る瞬間）：踏みこぼし */
  skillBeat(e, pl, index, count) {
    if (pl.blocked || pl.flags?.gentle) return;
    spillBeat(this, e, pl, index, count);
  },

  skillHit(e, pl) {
    const L = cfg(this).loose;
    const { skillId } = pl;
    // 按摩屋さんのコース：ほぐれが一気に。次のコースへ
    if (evRunning(e) && skillId === e.gev.skill) {
      const E = ecfg(this);
      const i = Math.max(0, Math.min(E.rounds, e.gev.round) - 1);
      addLoose(this, E.looseGain[i], e);
      this.charmGlimpse(e, 'foot', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.1 + 0.15 * i, sec: 1.6 + 0.3 * i });
      evRoundEnd(this, e, E);
      return;
    }
    if (skillId === 'soleTrip') {
      const back = behindHero(this, e);
      const far = chebU(e, this.exp.hero) > 1;
      if (far) { slideIn(this, e); sayLater(this, e, 0.1, pick(SYS.slide)); }
      trip(this, e, false);
      addLoose(this, L.trip + (flag(this, 'trip') ? 10 : 0) + (back ? cfg(this).dart.behindLoose : 0), e);   // ころばせ上手（ウェブ）
      if (back) {   // 背中から：長く転ぶ
        this.handleEvents(this.conditions.addStatus('pinned', 1 + cfg(this).dart.behindPin), e, skillId);
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(this.exp.hero).y - 90, text: 'うしろから……ころーん（長く転ぶ）', color: '#9966ff', size: 18, life: 1.6 });
        sayLater(this, e, 0.6, SYS.behind[0]);
      }
    } else if (skillId === 'soleShow') addLoose(this, L.show, e);
    else if (NYUKKO.includes(skillId)) {
      addLoose(this, 4, e);
      this.save.currentRun.soleNyukkoUses = (this.save.currentRun.soleNyukkoUses ?? 0) + 1;   // 一度使った
    }
    else addLoose(this, L.hit, e);
    // ちょこまか：足で当てたら、ぴょんと回りこむ（転ばせたあとは、そのまま乗る）
    if (!NYUKKO.includes(skillId) && skillId !== 'soleTrip' && !tripped(this) && chebU(e, this.exp.hero) <= 1) dart(this, e);
    if (skillId === 'soleTap' && flag(this, 'soft') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
    // つま先立ち（ウェブ）：つんつんでも、ときどき転ぶ
    if (skillId === 'soleTap' && flag(this, 'toe') && !tripped(this) && Math.random() < 0.15) trip(this, e);
  },

  /** 按摩屋さん：「寝ころんで？」の答え／コースの始まり */
  skillGate(e, skillId, flags) {
    const E = ecfg(this);
    if (skillId === EV) {
      return evAnswer(this, e, flags, {
        E, skill: COURSES[0],
        onResist: () => this.speak(e, SYS.shopClosed),
        onStart: () => {
          // お店のお花の上に、寝ころぶ
          const hero = this.exp.hero;
          if (evCheb(e, hero) > 1) {
            const p = this.exp.freeNear(e.tx, e.ty);
            if (p) hero.moveTo(p.x, p.y);
            this.exp.refresh?.();
          }
          this.save.currentRun.soleTripTurn = this.exp.turnCount;
          this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
          const hb = this.body(hero);
          this.fx({ type: 'callout', se: ['bloomOut', 0.8], delay: 0.2, x: hb.x, y: this.head(hero).y - 70, text: 'お花の上に、寝ころんだ……', color: '#9966ff', size: 18, life: 1.6 });
          this.emit('log', 'girlNote', { text: 'あしうら按摩屋さんに、寝ころんでしまった……（3 つのコース）' });
        }
      });
    }
    if (evRunning(e) && skillId === e.gev.skill) return evRoundGate(this, e, E);
    return true;
  },

  /** コースの 1・2 つ目は焦らし（イかせない）。特別コースで果てさせる */
  edgeMode(e, skillId) {
    return evEdge(e, skillId);
  },

  /** イベントの責めのあいだ：吸う量・上限が大きい（おしりでハメハメと同じ） */
  expBoost(o = {}) {
    return evBoost(this, ID, ecfg(this), o);   // 責めが進むほど、どんどん増える
  },

  /** イベントの責めの技：一気に濃くなる */
  densityBurst(e, skillId) {
    return evDensity(e, skillId, ecfg(this));
  },

  /** 次のコースへ（演出・絶頂が終わったら） */
  realtime(dt) {
    const E = ecfg(this);
    evRealtime(this, dt, {
      id: ID, E, skillOf: (e, n) => COURSES[Math.min(COURSES.length - 1, n - 1)], call: SYS.courseCall, tease: SYS.courseTease,
      onDone: (e) => {
        sayLater(this, e, 0.1, SYS.courseDone);
        this.gainWeakness('spillHabit', 1, { delay: 0.8 });   // 2026-11-24：専用デバフ「こぼれ癖」（前は「足に弱い」+4%）
        this.treeGain(e, E.treePoints, e);
        this.emit('log', 'girlNote', { text: 'あしうら按摩屋さんの特別コース……あしうら小悪魔のウェブが進む' });
      }
    });
  },

  /** 特別コースで果てたときの台詞 */
  soloLines(e) {
    return e.gev?.phase === 'runEnd' ? { ...SYS.courseScene, drain: SYS.courseDrain } : null;
  },

  choice(e, skillId, answer) {
    if (skillId === EV) return;
    if (answer !== 'accept') return;
    this.save.currentRun.soleTripTurn = this.exp.turnCount;   // 自分から寝ころんだ
    this.handleEvents(this.conditions.addStatus('pinned', 1), e, skillId);
    addLoose(this, 15, e);
  },

  damaged(e) {
    if (e.gev?.phase === 'go' || e.gev?.phase === 'open') {   // お店の前で叩かれた：閉店
      evClose(this, e);
      this.speak(e, SYS.shopClosed);
    }
    addLoose(this, -cfg(this).loose.hitDown, e);
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 足もとねらい（ウェブのブリッジ）：隣にいれば、まず足払い。転んでいれば、にゅっこにゅっこ */
  act(e) {
    // ---- イベント「お花畑のあしうら按摩屋さん」 ----
    const E = ecfg(this);
    const ev = e.gev;
    if (evRunning(e) || ev?.phase === 'beg') return true;
    if (!ev && evCanStart(this, e, EV, E)) { openShop(this, e); return true; }
    if (ev?.phase === 'go') {
      if (evBored(this, e, E, e, SYS.shopBored)) return false;
      let moved = false;
      for (let i = 0; i < 2 && !(e.tx === ev.shop.x && e.ty === ev.shop.y); i++) moved = evStepTo(this, e, ev.shop) || moved;
      if ((e.tx === ev.shop.x && e.ty === ev.shop.y) || !moved) shopReady(this, e);   // 着いた（行けなければ、その場で開く）
      return true;
    }
    if (ev?.phase === 'open') {
      const h = this.exp.hero;
      if (inZone(e, h.tx, h.ty) || evCheb(e, h) <= 1) { evBeg(this, e, EV); return true; }
      if (evBored(this, e, E, e, SYS.shopBored)) return false;
      if (Math.random() < 0.3 && this.exp.map.isVisible?.(e.tx, e.ty)) sayLater(this, e, 0.1, pick(SYS.shopCall));
      return true;
    }
    if (this.bound) return false;
    const C = cfg(this).chase;
    const hero = this.exp.hero;
    const d = chebU(e, hero);
    const turnNow = this.exp.turnCount ?? 0;
    // 転ばせた：隣ならにゅっこにゅっこ。離れていても、pounce マスから飛びついて（足払いのあとに一度だけ）
    if (nyukkoReady(this)) {
      if (d <= 1) { this.useSkill(e, 'soleNyukko', {}); return true; }
      if (d <= (flag(this, 'ai') ? C.pounceUp : C.pounce) && this.exp.map.isVisible?.(e.tx, e.ty)) {
        const p = spotsAroundHero(this, e)[0];
        if (p) {
          const b0 = this.body(e), x0 = e.tx, y0 = e.ty;
          e.moveTo(p.x, p.y);
          this.girlLeap(e, x0, y0, { sec: 0.4 });
          this.exp.refresh?.();
          const b = this.body(e);
          this.fx({ type: 'swirl', x: b0.x, y: b0.y - 20, shapes: ['heart'], colors: ['#9966ff', '#ffd6ec'], count: 10, r0: 60, r1: 6, turns: 0.8, life: 0.5, size: [3, 6], glow: true });
          this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 30, text: 'とぉっ♡（飛びつかれた）', color: '#9966ff', size: 18, life: 1.2 });
          this.emit('se', { id: 'footPress', tx: p.x, ty: p.y, gain: 0.8 });
          sayLater(this, e, 0.05, pick(SYS.pounce));
          this.useSkill(e, 'soleNyukko', {});
          return true;
        }
      }
    }
    // すべりこみの足払い：slideDist マスから（足もとねらい：隣でも、まず足払い）
    const planOk = !e.planned || !e.intent || e.intent.kind === 'move' || e.intent.skillId === 'soleTrip';   // 2026-11-30：予告を守る（ほかの技を予告した番は、すべりこまない）
    if (!tripped(this) && (e.soleTripReady ?? -99) <= turnNow && (d === C.slideDist || (d <= 1 && flag(this, 'ai'))) && this.exp.map.isVisible?.(e.tx, e.ty) && planOk) {
      e.soleTripReady = turnNow + C.tripCooldown;
      this.useSkill(e, 'soleTrip', {});
      return true;
    }
    return false;
  },

  /** 予告（2026-11-30。combatTactics.girlStateIntent から）：転ばせたあと、飛びつける所にいれば「にゅっこ」 */
  stateIntent(e) {
    if (this.bound || !nyukkoReady(this)) return null;
    const C = cfg(this).chase;
    const d = chebU(e, this.exp.hero);
    if (d > (flag(this, 'ai') ? C.pounceUp : C.pounce)) return null;
    return { kind: 'special', skillId: 'soleNyukko', label: '飛びついて、にゅっこ', sub: '転ばせたあとの追い打ち' };
  },

  /** いたずら心（ウェブ）：転んでいるあいだ、まわりの子も技を狙ってくる */
  allyWeights(e, actions) {
    if (e.speciesId === ID || !flag(this, 'prank') || !tripped(this)) return;
    for (const a of actions) if (a.category === 'special') a.weight *= 1.5;
  },

  weights(e, actions, dist) {
    const down = tripped(this);
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (NYUKKO.includes(a.skillId)) a.weight = nyukkoReady(this) && dist <= 1 ? a.weight * 10 : 0;   // 自分の足払いのあとに一度だけ
      if (a.skillId === 'soleTrip') a.weight *= down ? 0.2 : flag(this, 'trip') ? 2.2 : 1.6;
      if (a.skillId === 'soleUltCenter') a.weight *= 1.6;
    }
  }
};
