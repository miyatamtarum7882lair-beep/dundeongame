// File: src/battle/girls/soleImp.js
// あしうら小悪魔（docs/stage2/design.md 3-2）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   足払いで転ばせる（移動不能 1 ターン）→ 転んでいるあいだだけ、得意技「にゅっこにゅっこ按摩」（細かい拍がたくさん）
//   ほぐれ（主人公につく。0〜100）：足の技で上がる。花畑の上では ×1.5。高いほど、にゅっこにゅっこの拍と吸う量が増える
//   イベント「お花畑のあしうら按摩屋さん」（1 階に 1 回。docs/stage2/design.md 14 章）：見つかると、近くの花畑にお店を開く。
//     お店の床に入るか隣に来ると「寝ころんで？」。断らない・黙っていると、つんつん → ふみふみ → にゅっこにゅっこ特別コース（最後で果てる）
//   数値は balance.js の girls.soleImp（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の SOLE_DIALOGUE
import { SOLE_DIALOGUE } from '../../data/dialogue/stage2.js';
import { DECO } from '../../dungeon/generate.js';
import { treeFlag } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';
import { bfsDistances } from '../../dungeon/gridMath.js';
import { evCanStart, evMark, evRunning, evBored, evClose, evBeg, evAnswer, evRoundGate, evEdge, evRoundEnd, evStrikePlan, evRealtime, evStepTo, evZone, inZone, cheb as evCheb, evBoost, evDensity } from './girlEvent.js';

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
  e.eventZone = { tiles: evZone(c, e.tx, e.ty, ecfg(c).zoneR, [{ x: e.tx, y: e.ty }]), color: '#9966ff' };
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
  if (pin) c.handleEvents(c.conditions.addStatus('pinned', 1), e, null);
  sayLater(c, e, 0.3, pick(SYS.trip));
  const hero = c.exp.hero;
  const hb = c.body(hero);
  c.fx({ type: 'callout', delay: 0.2, x: hb.x, y: c.head(hero).y - 60, text: '転ばされた……（にゅっこにゅっこが来る）', color: '#9966ff', size: 17, life: 1.6 });
  if (!flag(c, 'giggle')) return;
  let n = 0;
  for (const u of c.exp.units) {
    if (u.kind !== 'enemy' || u === e || u.hp <= 0 || Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) > 8) continue;
    u.lured = true;
    n += 1;
  }
  if (n) c.emit('log', 'girlNote', { text: `あしうら小悪魔のくすくす笑いで、まわりの ${n} 人に居場所を知られた` });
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
      trip(this, e, false);
      addLoose(this, L.trip + (flag(this, 'trip') ? 10 : 0), e);   // ころばせ上手（ウェブ）
    } else if (skillId === 'soleShow') addLoose(this, L.show, e);
    else if (NYUKKO.includes(skillId)) addLoose(this, 4, e);
    else addLoose(this, L.hit, e);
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
          this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 70, text: 'お花の上に、寝ころんだ……', color: '#9966ff', size: 18, life: 1.6 });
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
  expBoost() {
    return evBoost(this, ID, ecfg(this));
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
        this.gainWeakness('foot', E.weakPct, { delay: 0.8 });
        this.treeGain(e, E.treePoints, e);
        this.emit('log', 'girlNote', { text: `あしうら按摩屋さんの特別コース……「足に弱い」+${E.weakPct}%。あしうら小悪魔のウェブが進む` });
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
    if (!flag(this, 'ai') || this.bound) return false;
    const hero = this.exp.hero;
    if (Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty)) > 1) return false;
    if (tripped(this)) { this.useSkill(e, 'soleNyukko', {}); return true; }
    return false;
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
      if (NYUKKO.includes(a.skillId)) a.weight = down && dist <= 1 ? a.weight * 10 : 0;   // 転んでいるときだけ
      if (a.skillId === 'soleTrip') a.weight *= down ? 0.2 : flag(this, 'trip') ? 2.2 : 1.6;
      if (a.skillId === 'soleUltCenter') a.weight *= 1.6;
    }
  }
};
