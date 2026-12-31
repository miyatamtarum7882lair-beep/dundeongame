// File: src/battle/girls/four/china.js
// 黒チャイナのおねえさん（東洋の町。2026-12-31。docs/four-girls.md）：雑にからかいながら、ツボと気で、力を抜いていく
//   看板「足もと、お留守」：彼女のまわりが光る。となりにいると足を払われて、1 ターン動けない（うしろへ 1 歩で外れる）
//   ほぐす：力が抜けている（脱力・骨抜き）あいだ、彼女の技がよく効く
//   気の吸い出し：吸った気を、近くの子に渡す。マッサージ（誘い）：乗るたびに、次のツボへ
import { chebyshev } from '../../../dungeon/gridMath.js';
import { say, waver, healGirl, matesNear, canDodge, catchSoon, preferSig, heroOf, distTo, kitOf, yes, afflict, weigh, sound, serveCourse, comeCloser, cheer } from './common.js';

const CA = 'chinaAlly';
const COURSE = [
  { key: 'shoulder', label: '肩もみ' },
  { key: 'point', label: 'ツボ押し' },
  { key: 'foot', label: '足つぼ' },
  { key: 'body', label: '全身ほぐし' },
  { key: 'boneless', label: '骨抜き' }
];
/** 力が抜けているか */
const loose = (c) => c.conditions.has('limp') || c.conditions.has('handLed');
/** 足の届く所：まわり 1 マス */
const sweepOf = (e) => { const out = []; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y) out.push({ x: e.tx + x, y: e.ty + y }); return out; };

/** 吸った気を渡す：近くの子（いなければ、自分）が、少し治って、元気になる */
function passQi(c, e) {
  const C = kitOf(c, CA), h = heroOf(c);
  const near = matesNear(c, e, C.qiR).filter((u) => c.exp.map.isVisible(u.tx, u.ty)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || distTo(c, a) - distTo(c, b)).slice(0, Math.round(C.qiN));
  const list = near.length ? near : [e];
  sound(c, e, 'qiFlow', 0.9);
  c.fx({ type: 'flow', from: c.body(h), to: c.body(e), shapes: ['dot', 'heartLine'], colors: [c.theme(e).main, '#ffffff'], count: 14, life: 0.6, spanSec: 0.4, arc: 14, size: [3, 6], glow: true });
  for (const u of list) {
    if (u !== e) c.fx({ type: 'flow', delay: 0.5, from: c.body(e), to: c.body(u), shapes: ['dot', 'star'], colors: [c.theme(e).main, '#ffffff'], count: 12, life: 0.6, spanSec: 0.3, arc: 30, size: [3, 6], glow: true });
    healGirl(c, u, C.qiHeal);
    cheer(c, u, C.qiTurns);
  }
  say(c, e, 'qi');
}

export const chinaAllyKit = {
  id: CA,
  // ---- 看板「足もと、お留守」 ----
  strikeReady(e) { return chebyshev(e.tx, e.ty, heroOf(this).tx, heroOf(this).ty) <= 1 && canDodge(this, sweepOf(e)); },
  strikeTiles(e) { return sweepOf(e); },
  strikePop(e, k) { if (!k.hit) say(this, e, 'sweepMiss'); },
  /** ころんだところへ、近くの子が寄ってくる（動けない 1 ターンは、技の表の status） */
  strikeHit(e) {
    const C = kitOf(this, CA);
    sound(this, e, 'sweepTrip', 1);
    say(this, e, 'sweep');
    comeCloser(this, e, { r: C.qiR, n: 2, steps: C.sweepSteps });
  },
  // ---- ほぐす ----
  drainMul() { return loose(this) ? kitOf(this, CA).looseMul : 1; },
  skillHit(e, pl) {
    const C = kitOf(this, CA);
    if (pl.skillId === 'chnTsubo') {
      afflict(this, e, 'handLed', C.tsuboTurns, pl.skillId);
      afflict(this, e, 'limp', C.tsuboTurns, pl.skillId);
      sound(this, e, 'chinaGong', 0.6);
      say(this, e, 'limp');
    } else if (pl.skillId === 'chnQi') passQi(this, e);
  },
  // ---- マッサージのコース ----
  choice(e, skillId, answer) {
    if (skillId !== 'chnAsk') return;
    if (answer === 'resist') { waver(this, e); return; }
    if (!yes(answer)) return;
    const C = kitOf(this, CA), step = serveCourse(this, e, { key: `${CA}.course`, steps: COURSE, n: C.courseStep, density: C.courseDensity }).key;
    sound(this, e, step === 'boneless' ? 'chinaGong' : 'stroke', 0.9);
    if (step === 'shoulder') afflict(this, e, 'handLed', 1);
    else if (step === 'point') afflict(this, e, 'limp', 2);
    else if (step === 'foot') afflict(this, e, 'footTamed', 1);
    else if (step === 'body') catchSoon(this, e, 'chnHold', 0.6);
    else { afflict(this, e, 'limp', 3); afflict(this, e, 'weakExposed', 2); }
  },
  bindEnd(e, _b, why) { if (why === 'escape') say(this, e, 'escape'); },
  killed() {},
  weights(e, actions, dist) {
    if (dist <= 1) preferSig(actions, 'chnSig', 3);
    if (loose(this)) { weigh(actions, 'chnTsubo', 0.3); weigh(actions, 'chnHold', 1.6); weigh(actions, 'chnBig', 1.6); }   // ほぐれたら、仕上げに
  }
};
