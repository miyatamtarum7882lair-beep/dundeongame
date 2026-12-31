// File: src/battle/girls/four/maid.js
// ご奉仕メイドちゃん（夢見の屋敷。2026-12-31。docs/four-girls.md）：ていねいにお世話をして、来た道を帰らせる
//   看板「帰りましょう」：主人公の来た道が光る。道の上にいると、手を引かれて、来た道をもどる（道の外へ 1 歩で外れる。前へ進んでもよい）
//   やきもち：近くでほかの子に触れられると、しばらく強くなる。「お世話の上書き」で晴れる
//   ご奉仕のフルコース（誘い）：乗るたびに、次のお世話へ。5 つめは、その場で手を引かれる
import { chebyshev } from '../../../dungeon/gridMath.js';
import { say, busy, waver, over, those, canDodge, catchSoon, besideHero, preferSig, turnOf, heroOf, distTo, kitOf, yes, touched, afflict, weigh, sound, serveCourse, callable, comeCloser } from './common.js';

const MA = 'maidAlly';
const COURSE = [
  { key: 'feed', label: 'お食事' },
  { key: 'ear', label: 'お耳のお手入れ' },
  { key: 'lap', label: 'ひざまくら' },
  { key: 'sleep', label: '添い寝' },
  { key: 'forever', label: 'ずっと、おそばに' }
];
const TRAIL_MAX = 12;

/** 主人公の来た道（新しい順。いまのマスは入れない）。階が変わる・飛ばされると、忘れる */
const trailOf = (c) => (c.heroTrail && c.heroTrail.map === c.exp.map ? c.heroTrail.list : []);
/** 来た道を覚える（歩くたび・ターンの終わり）。来た道をもどったら（手を引かれたときも）、そのぶん短くなる */
function track(c, x = heroOf(c).tx, y = heroOf(c).ty) {
  if (!c.heroTrail || c.heroTrail.map !== c.exp.map) c.heroTrail = { map: c.exp.map, at: { x, y }, list: [] };
  const t = c.heroTrail;
  if (t.at.x === x && t.at.y === y) return;
  const back = t.list.findIndex((p) => p.x === x && p.y === y);
  if (back >= 0) t.list = t.list.slice(back + 1);
  else t.list = chebyshev(t.at.x, t.at.y, x, y) === 1 ? [t.at, ...t.list] : [];
  t.at = { x, y };
  if (t.list.length > TRAIL_MAX) t.list.length = TRAIL_MAX;
}
/** 道の、いま通れる所まで（蜜室の置き物などが、来た道の上に、あとから立つことがある） */
const passable = (c, way) => { const i = way.findIndex((t, k) => k > 0 && !c.exp.walk(t.x, t.y)); return i < 0 ? way : way.slice(0, i); };
/** 帰り道：いまのマスと、来た道を wayLen マス */
const wayBack = (c) => { const h = heroOf(c); return passable(c, [{ x: h.tx, y: h.ty }, ...trailOf(c).slice(0, Math.round(kitOf(c, MA).wayLen))]); };

/** 手を引いて、帰り道（way：いまのマスから、古いほうへ）のいちばん奥まで、いっしょに歩く。歩けたら true */
function leadHome(c, e, way) {
  const h = heroOf(c), i = way.findIndex((t) => t.x === h.tx && t.y === h.ty);
  const to = i < 0 || busy(c) ? null : passable(c, way.slice(i)).slice(1).filter((t) => !c.exp.unitAt(t.x, t.y)).pop();
  if (!to) return false;
  const sec = c.walkUnitTo(h, to.x, to.y, { stepSec: 0.22, maxSec: 0.9 });
  const at = besideHero(c, e)[0];
  if (at) c.walkUnitTo(e, at.x, at.y, { stepSec: 0.22, maxSec: 1.0 });
  e.setDir?.(h.tx - e.tx, h.ty - e.ty);
  c.exp.turnLockSec = Math.max(c.exp.turnLockSec ?? 0, sec);   // 手を引かれているあいだは、歩けない
  c.emit('heroPulled', { toward: e });
  track(c);
  return true;
}

const jealous = (c, e) => (e.jealousUntil ?? -1) >= turnOf(c);

export const maidAllyKit = {
  id: MA,
  heroStep(x, y) { track(this, x, y); },
  turnEnd() { track(this); },
  // ---- 看板「帰りましょう」 ----
  strikeReady() { const way = wayBack(this); return way.length > 1 && canDodge(this, way); },
  strikeTiles() { return wayBack(this); },
  strikePop(e, k) { if (!k.hit) say(this, e, 'homeMiss'); },
  strikeHit(e, k) { sound(this, e, 'maidBell', 0.7); say(this, e, 'home'); leadHome(this, e, k.tiles); },
  // ---- やきもち ----
  otherHit(_o, pl) {
    if (!touched(pl)) return;
    const C = kitOf(this, MA);
    for (const e of those(this, MA)) {
      if (!e.noticed || distTo(this, e) > C.jealousR) continue;
      const fresh = !jealous(this, e);
      e.jealousUntil = turnOf(this) + Math.round(C.jealousTurns);
      if (!fresh) continue;
      over(this, e, 'むぅ……', { delay: 0.5 });
      sound(this, e, 'sulkySigh', 0.7, 0.5);
      say(this, e, 'jealous');
    }
  },
  drainMul(e) { return jealous(this, e) ? kitOf(this, MA).jealousMul : 1; },
  // ---- 技 ----
  skillHit(e, pl) {
    const C = kitOf(this, MA);
    if (pl.skillId === 'mdaBlind') {   // 目をふさいでいるあいだに、ほかの子が近づく
      afflict(this, e, 'dreamFog', C.blindTurns, pl.skillId);
      comeCloser(this, e, { r: C.bellR, n: 1, steps: C.blindSteps });
      say(this, e, 'blind');
    } else if (pl.skillId === 'mdaBell') {
      sound(this, e, 'maidBell', 1);
      comeCloser(this, e, { r: C.bellR, n: C.bellN, steps: C.bellSteps, lure: true });
    } else if ((pl.skillId === 'mdaBig' || pl.skillId === 'mdaUlt') && jealous(this, e)) {
      e.jealousUntil = -1;
      say(this, e, 'overwrite');
    }
  },
  // ---- ご奉仕のフルコース ----
  choice(e, skillId, answer) {
    if (skillId !== 'mdaAsk') return;
    if (answer === 'resist') { waver(this, e); return; }
    if (!yes(answer)) return;
    const C = kitOf(this, MA), step = serveCourse(this, e, { key: `${MA}.course`, steps: COURSE, n: C.courseStep, density: C.courseDensity }).key;
    if (step === 'feed') sound(this, e, 'teaPour');
    else if (step === 'ear') { sound(this, e, 'sweetWhisper'); afflict(this, e, 'limp', 1); }
    else if (step === 'lap') { sound(this, e, 'pamperHum'); comeCloser(this, e, { r: C.bellR, n: C.bellN, steps: C.blindSteps }); }
    else if (step === 'sleep') { sound(this, e, 'lullaby'); catchSoon(this, e, 'mdaHold', 0.6); }
    else { sound(this, e, 'maidBell', 0.9); this.later(0.6, () => { if (this.exp.units.includes(e) && e.hp > 0) leadHome(this, e, wayBack(this)); }); }
  },
  bindEnd(e, _b, why) { if (why === 'escape') say(this, e, 'escape'); },
  killed(e) { e.jealousUntil = -1; },
  weights(e, actions, dist) {
    const C = kitOf(this, MA);
    if (!callable(this, e, C.bellR).length) weigh(actions, 'mdaBell', 0);   // 呼べる子がいない
    if (jealous(this, e)) weigh(actions, 'mdaBig', 3);
    if (dist <= 2) preferSig(actions, 'mdaSig', 4);
  }
};
