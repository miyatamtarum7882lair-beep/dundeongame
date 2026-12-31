// File: src/battle/girls/four/lover.js
// 恋人ねこちゃん（東洋の町。2026-12-31。docs/four-girls.md）：「ダーリン」。一途で重い。となりは、わたしの席
//   看板「さみしい鈴」：離れているほうのマスが光る。鳴ると引き寄せられる。ねこちゃんのほうへ 1 歩近づけば外れる
//   やきもち：近くでほかの子に触れられるとたまって（3 つまで）、次の「うしろからぎゅー」が、そのぶん抜け出しにくい
//   泥棒猫！：主人公のとなりの子（仲間も）を追い払って、自分がそこへ入る。恋人になって？（誘い）：乗るたびに、恋人の段が進む
import { canStep, chebyshev } from '../../../dungeon/gridMath.js';
import { climbOk } from '../../../dungeon/levels.js';
import { say, waver, over, those, engaged, canDodge, drawNear, catchSoon, preferSig, heroOf, distTo, kitOf, yes, touched, weigh, sound, serveCourse } from './common.js';

const LA = 'loverAlly';
const STAGES = [
  { key: 'hand', label: '手つなぎ' },
  { key: 'arm', label: '腕組み' },
  { key: 'chu', label: 'ちゅー' },
  { key: 'confess', label: '「すき」って言って' },
  { key: 'vow', label: '恋人宣言' }
];
const mateId = (u) => u.adv?.companion ?? null;
/** いっしょに歩いている仲間（つかまっていない・倒れていない） */
const freeMate = (u) => Boolean(mateId(u)) && !u.adv.binders?.length && !(u.adv.down > 0) && !u.adv.rescue;

/** 追い払われた子の行き先：その子のとなりで、主人公から離れる、空いたマス */
function asideOf(c, u) {
  const h = heroOf(c), out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = u.tx + dx, y = u.ty + dy;
    if ((dx || dy) && chebyshev(x, y, h.tx, h.ty) >= 2 && c.sigFree(x, y) && canStep(c.exp.walk, u.tx, u.ty, dx, dy) && climbOk(c.exp.map, u.tx, u.ty, x, y)) out.push({ x, y });
  }
  return out.sort((a, b) => Math.hypot(b.x - h.tx, b.y - h.ty) - Math.hypot(a.x - h.tx, a.y - h.ty))[0] ?? null;
}
/** 泥棒猫：主人公のとなりにいる、仲間かほかの女の子（仲間を先に・近い順）。ほかのことの途中・持ち場のある子と、歩いて行けない所は、選ばない */
function rivalOf(c, e) {
  const h = heroOf(c), beside = c.exp.units.filter((u) => u !== e && u.speciesId !== LA && chebyshev(u.tx, u.ty, h.tx, h.ty) === 1 && (mateId(u) ? freeMate(u) : !engaged(c, u)));
  beside.sort((a, b) => (mateId(b) ? 1 : 0) - (mateId(a) ? 1 : 0) || chebyshev(a.tx, a.ty, e.tx, e.ty) - chebyshev(b.tx, b.ty, e.tx, e.ty));
  for (const u of beside) {
    const aside = asideOf(c, u), way = aside && c.walkPath(e, u.tx, u.ty, true);
    if (way && way.length <= 10) return { u, aside };
  }
  return null;
}
/** 光るマス：ねこちゃんから見て、主人公の立っている線と、その向こう側ぜんぶ（近づくほうへなら、ななめでも横でも、1 歩で外れる） */
function farSide(c, e) {
  const h = heroOf(c), dx = h.tx - e.tx, dy = h.ty - e.ty, line = dx * dx + dy * dy, r = Math.max(distTo(c, e) + 1, Math.round(kitOf(c, LA).bellLen)), out = [];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * dx + y * dy >= line) out.push({ x: e.tx + x, y: e.ty + y });
  return out;
}
/** ねこちゃんからの、まっすぐな距離 */
const farFrom = (e, x, y) => Math.hypot(x - e.tx, y - e.ty);
/** やきもちの数を、頭の上に */
const showJealous = (c, e) => { const max = Math.round(kitOf(c, LA).jealousMax); over(c, e, `${'♥'.repeat(e.jealousN)}${'♡'.repeat(Math.max(0, max - e.jealousN))}`, { size: 17, delay: 0.4 }); };

export const loverAllyKit = {
  id: LA,
  // ---- 看板「さみしい鈴」 ----
  sigRange(_e, skillId) { return skillId === 'lvrSig' ? kitOf(this, LA).bellLen : undefined; },   // 鈴の届くマスは、ウェブで育つ
  strikeReady(e) { const n = distTo(this, e); return n >= 2 && n <= kitOf(this, LA).bellLen && canDodge(this, farSide(this, e)); },
  strikeTiles(e) { return farSide(this, e); },
  strikePop(e, k) {
    sound(this, e, 'heroBell', 0.8);
    const h = heroOf(this);
    if (!k.hit && farFrom(e, h.tx, h.ty) < Math.min(...k.tiles.map((t) => farFrom(e, t.x, t.y)))) say(this, e, 'near');   // 自分から、来てくれた
  },
  strikeHit(e) { say(this, e, 'bell'); drawNear(this, e, Math.round(kitOf(this, LA).bellPull)); },
  // ---- やきもち ----
  otherHit(_o, pl) {
    if (!touched(pl)) return;
    const C = kitOf(this, LA);
    for (const e of those(this, LA)) {
      if (!e.noticed || distTo(this, e) > C.jealousR || (e.jealousN ?? 0) >= C.jealousMax) continue;
      e.jealousN = (e.jealousN ?? 0) + 1;
      showJealous(this, e);
      sound(this, e, 'sulkySigh', 0.7, 0.4);
      say(this, e, 'jealous');
    }
  },
  /** たまったやきもちのぶん、きつく抱きしめる */
  bindStart(e) {
    if (!this.bound || !(e.jealousN > 0)) return;
    this.bound.styleEscapeMul = (this.bound.styleEscapeMul ?? 1) * (1 + kitOf(this, LA).escapePer * e.jealousN);
    this.refreshBoundRequirement();
    over(this, e, 'もう、はなさない♡', { size: 18, delay: 0.3 });
    e.jealousN = 0;
  },
  // ---- 技 ----
  skillHit(e, pl) {
    if (pl.skillId === 'lvrShoo') {   // となりの子に、どいてもらって、自分が入る（どちらも、歩いて動く）
      const r = rivalOf(this, e);
      if (!r) return;
      const seat = { x: r.u.tx, y: r.u.ty };
      over(this, r.u, '！', { size: 20, life: 0.8 });
      this.walkUnitTo(r.u, r.aside.x, r.aside.y, { maxSec: 0.4 });
      this.walkUnitTo(e, seat.x, seat.y, { stepSec: 0.12, maxSec: 0.7 });
      const h = heroOf(this), id = mateId(r.u);
      e.setDir?.(h.tx - e.tx, h.ty - e.ty);
      if (id) this.companionKegareAdd(id, kitOf(this, LA).shooKegare, `${e.name}に追い払われた`);
      say(this, e, 'shoo');
    } else if (pl.skillId === 'lvrAlt') {
      this.gainWeakness('mouth', kitOf(this, LA).stageWeak, { quiet: true });
      say(this, e, 'mark');
    }
  },
  // ---- 恋人の段 ----
  choice(e, skillId, answer) {
    if (skillId !== 'lvrAsk') return;
    if (answer === 'resist') { waver(this, e); return; }
    if (!yes(answer)) return;
    const C = kitOf(this, LA), step = serveCourse(this, e, { key: `${LA}.stage`, steps: STAGES, n: C.stageStep, density: C.stageDensity }).key;
    if (step === 'hand') { sound(this, e, 'featherHug'); drawNear(this, e, 2); }
    else if (step === 'arm') { sound(this, e, 'muchiPress'); this.gainWeakness('bust', C.stageWeak, { quiet: true }); }
    else if (step === 'chu') { sound(this, e, 'kissLayer'); this.gainWeakness('mouth', C.stageWeak, { quiet: true }); }
    else if (step === 'confess') {   // 主人公は話さない。言ったことにされて、仲間が聞いている
      sound(this, e, 'heartPop');
      this.fallSting(0.4);
      for (const u of this.exp.units) if (freeMate(u)) this.companionKegareAdd(mateId(u), C.shooKegare, '勇者の「すき」を聞いた');
    } else { sound(this, e, 'girlClaim'); drawNear(this, e, 2); catchSoon(this, e, 'lvrHug', 0.7); }
  },
  bindEnd(e, _b, why) { if (why === 'escape') say(this, e, 'escape'); },
  killed(e) { e.jealousN = 0; },
  weights(e, actions, dist) {
    const C = kitOf(this, LA);
    weigh(actions, 'lvrShoo', dist > 1 && rivalOf(this, e) ? 2.5 : 0);   // 席があいていれば、いらない
    if (dist >= 2 && dist <= C.bellLen) preferSig(actions, 'lvrSig', 4);
    if (e.jealousN > 0) weigh(actions, 'lvrHug', 1 + 0.6 * e.jealousN);
  }
};
