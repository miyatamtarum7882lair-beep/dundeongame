// File: src/battle/girls/lagoon/shore.js
// 水の都の「岸の子」7 人のしくみ（2026-12-30。docs/new-girls-3/design.md 4 章・water-city.md 5 章）：水路のそばで待ち、花を咲かせる子
//   それぞれ、いつもの性質（1 つ）・看板の攻め（1 ターン前に床が光る）・誘いの答え。数値は data/lagoonGirls.js の LAGOON_GIRL_CFG（どれも仮）
import { chebyshev } from '../../../dungeon/gridMath.js';
import { DECO } from '../../../dungeon/tiles.js';
import { LAGOON_SHOT_FX as SHOT_FX } from '../../../data/lagoonShots.js';
import { say, busy, waver, over, those, matesNear, engaged, isleAt, healGirl, turnOf, heroOf, distTo, kitOf, note, siphon, rayTo, halfOf, arcOf, heroDir, canDodge, drawNear, catchSoon, breakSig, preferSig, openFor, leapTo, besideHero } from './common.js';

const yes = (answer) => answer === 'accept' || answer === 'timeout';

// ---------------- 3 天蓋舟のお姉さん：カーテンの中から、引き入れる ----------------
const BD = 'beddingOnee';
export const beddingOneeKit = {
  id: BD,
  sigRange(_e, skillId) { return skillId === 'bdoSig' ? kitOf(this, BD).reach : undefined; },
  /** となりなら、叩けば止まる。2 マス先（ウェブが育ったとき）は、よけ道があるときだけ */
  strikeReady(e) { const n = distTo(this, e); return n <= 1 || (n <= kitOf(this, BD).reach && canDodge(this, halfOf(e, heroOf(this), kitOf(this, BD).reach))); },
  strikeTiles(e) { return halfOf(e, heroOf(this), kitOf(this, BD).reach); },
  strikeHit(e) { say(this, e, 'pull'); drawNear(this, e); catchSoon(this, e, 'bdoHug', 0.35); },
  /** 寝ぼけている：最初の 1 回は、よく効く */
  defendSelf(e) { return e.bedUp ? null : { mul: kitOf(this, BD).firstMul }; },
  damaged(e) {
    if (!e.bedUp) { e.bedUp = true; over(this, e, '寝ぼけていた！'); }
    breakSig(this, e);
  },
  skillHit(e, pl) { if (pl.skillId === 'bdoLull') this.addDensity(kitOf(this, BD).lullDensity, { noMpCut: true }); },
  choice(e, skillId, answer) {
    if (skillId !== 'bdoAsk') return;
    if (yes(answer)) { say(this, e, 'lap'); drawNear(this, e); catchSoon(this, e, 'bdoHug', 0.5); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions, dist) { if (dist <= kitOf(this, BD).reach) preferSig(actions, 'bdoSig', 5); }
};

// ---------------- 5 星読みの占い師：進む先のマスに、宝石を落とす ----------------
const JS = 'jewelSeer';
export const jewelSeerKit = {
  id: JS,
  /** 主人公のいるマスと、向いている先の 2 マス。育つと、ななめ前の 2 マスも。横へ 1 歩で外れる */
  strikeTiles() {
    const h = heroOf(this), d = heroDir(h), at = (x, y) => ({ x: h.tx + x, y: h.ty + y });
    const out = [at(0, 0), at(d.dx, d.dy), at(d.dx * 2, d.dy * 2)];
    if (kitOf(this, JS).gems >= 5) out.push(at(d.dx - d.dy, d.dy + d.dx), at(d.dx + d.dy, d.dy - d.dx));
    return out;
  },
  strikeHit(e) {
    const r = siphon(this, e, kitOf(this, JS).levels);
    if (r.lost > 0) note(this, '宝石に、経験値が吸いこまれた', this.theme(e).main);
    say(this, e, 'gem');
  },
  skillHit() {},
  choice(e, skillId, answer) {
    if (skillId !== 'jwsAsk') return;
    if (yes(answer)) { siphon(this, e, kitOf(this, JS).askLevels); say(this, e, 'fortune'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions, dist) { if (dist >= 2) preferSig(actions, 'jwsSig', 4 * ((e.seerUntil ?? -1) >= turnOf(this) ? SHOT_FX.jewelSeer.sigMul : 1)); }   // 宝石の光で照らしたあとは、選びやすい（shots.js）
};

// ---------------- 6 水鏡の吸血鬼：ひと噛みの跡から、元気をもらう ----------------
const RV = 'rougeVampire';
/** 紅の跡をつける・のばす（もう付いていて、そちらが長ければ、そのまま） */
export const setRouge = (c, e, turns) => { const until = turnOf(c) + turns; if (!(c.rougeMark?.id === e.id && c.rougeMark.until >= until)) c.rougeMark = { id: e.id, until }; };
const marked = (c, e) => c.rougeMark?.id === e.id && c.rougeMark.until >= turnOf(c);
export const nearMirror = (map, x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const d = map.decoAt(x + dx, y + dy); return d === DECO.VANITY || d === DECO.MIRROR; });
export const rougeVampireKit = {
  id: RV,
  sigRange(_e, skillId) { return skillId === 'rgvSig' ? kitOf(this, RV).flyLen : undefined; },
  /** 流れる水を、こわがる：島の上にいるあいだ、橋へは踏み出さない（花の床の上は、歩ける） */
  noStep(e, x, y) {
    const map = this.exp.map;
    return isleAt(map, e.tx, e.ty) > 0 && isleAt(map, x, y) === 0 && map.decoAt(x, y) === DECO.BRIDGE;
  },
  strikeReady(e) { return distTo(this, e) <= kitOf(this, RV).flyLen; },
  /** まっすぐ飛んで、噛む。水鏡のとなりのマスは、自分が映らないのをいやがって、避ける */
  strikeTiles(e) { return rayTo(this.exp.map, e, heroOf(this), kitOf(this, RV).flyLen).filter((t) => !nearMirror(this.exp.map, t.x, t.y)); },
  strikePop(e, k) {
    if (k.twist === 'bite') { const at = k.hit && besideHero(this, e)[0]; if (at) leapTo(this, e, at.x, at.y, 0.38); return; }   // 重ね看板「夜会のしたく」：手まねきで引き寄せられた先へ（duets.js）
    const h = heroOf(this), way = [...k.tiles].sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty)), stop = way.findIndex((t) => t.x === h.tx && t.y === h.ty);
    const to = (stop >= 0 ? way.slice(0, stop) : way).filter((t) => openFor(this, e, t.x, t.y)).pop();
    if (to) leapTo(this, e, to.x, to.y, 0.38);
  },
  strikeHit(e) {
    const C = kitOf(this, RV), n = Math.round(C.markTurns);   // ウェブの周回・蜜室の中では、数が割り切れない
    this.rougeMark = { id: e.id, until: turnOf(this) + n };
    healGirl(this, e, C.biteHeal);
    note(this, `紅の跡がついた（${n} ターン）`, this.theme(e).main);
    say(this, e, 'mark');
  },
  skillHit(e, pl) { if ((pl.total?.mp ?? 0) > 0 || (pl.total?.exp ?? 0) > 0) healGirl(this, e, kitOf(this, RV).selfHeal); },
  /** 跡のあるあいだ、だれに吸われても、彼女が治る */
  otherHit(_o, pl) {
    if (!((pl.total?.mp ?? 0) > 0 || (pl.total?.exp ?? 0) > 0)) return;
    for (const e of those(this, RV)) if (marked(this, e) && healGirl(this, e, kitOf(this, RV).markHeal)) over(this, e, '紅の跡から♡', { size: 14 });
  },
  choice(e, skillId, answer) {
    if (skillId !== 'rgvAsk') return;
    if (yes(answer)) { this.rougeMark = { id: e.id, until: Math.max(this.rougeMark?.id === e.id ? this.rougeMark.until : 0, turnOf(this) + Math.round(kitOf(this, RV).askTurns)) }; say(this, e, 'mark'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed(e) { if (this.rougeMark?.id === e.id) this.rougeMark = null; },
  weights(e, actions, dist) { if (dist >= 2) preferSig(actions, 'rgvSig', marked(this, e) ? 2 : 5); }
};

// ---------------- 8 着せかえの令嬢：おめかしした子が、2 ターンのあいだ、2 回ずつ動く ----------------
const WD = 'windupLady';
/** おめかしできる子：近くにいて、気づいている、ふつうに動ける子（持ち場で待つ岸の子・ほかのことの途中の子は、選ばない）。主人公に近い順 */
const dressable = (c, e) => matesNear(c, e, kitOf(c, WD).dressR).filter((u) => u.speciesId !== WD && u.noticed && !u.dressed && !engaged(c, u) && !c.shoreHolds(u))
  .sort((a, b) => distTo(c, a) - distTo(c, b));
/** だれを着がえさせるか：近くの子。だれもいなければ、自分（岸に、一人で立つことが多い） */
const dressList = (c, e) => { const list = dressable(c, e).slice(0, kitOf(c, WD).dressN); return list.length ? list : e.dressed ? [] : [e]; };
export const windupLadyKit = {
  id: WD,
  strikeReady(e) { return dressList(this, e).length > 0; },
  strikeTiles(e) {
    const list = dressList(this, e);
    e.dressing = list.map((u) => u.id);
    return list.map((u) => ({ x: u.tx, y: u.ty }));
  },
  /** 着がえているあいだ、相手の子は歩かない（combatLagoon.kitRooted）。光ったマスから動かされた子は、着がえられない */
  strikePop(e, k) {
    const list = this.exp.units.filter((u) => u.hp > 0 && e.dressing?.includes(u.id) && k.tiles.some((t) => t.x === u.tx && t.y === u.ty)), turns = Math.round(kitOf(this, WD).dressTurns);
    e.dressing = null;
    for (const u of list) {
      u.dressed = turns;
      over(this, u, `おめかし完了（${turns} ターン、2 回ずつ動く）`, { size: 17, life: 1.8 });
      const b = this.body(u);
      this.fx({ type: 'swirl', x: b.x, y: b.y - 14, shapes: ['ribbon', 'star', 'heart'], colors: [this.theme(e).main, '#ffffff', '#ffd6ec'], count: 16, r0: 70, r1: 14, turns: 0.9, life: 0.8, size: [4, 8] });
    }
    if (list.length) say(this, e, list[0] === e ? 'self' : 'send');
  },
  damaged(e) { breakSig(this, e); },
  /** 光っている子を叩いても、止まる */
  otherDamaged(u) { for (const e of those(this, WD)) if (e.dressing?.includes(u.id)) breakSig(this, e); },
  /** となりの子は、傷がつきにくい */
  defendOther(target) { return target.speciesId !== WD && those(this, WD).some((e) => chebyshev(e.tx, e.ty, target.tx, target.ty) <= 1) ? { mul: kitOf(this, WD).guardMul } : null; },
  skillHit() {},
  choice(e, skillId, answer) {
    if (skillId !== 'wdlAsk') return;
    if (yes(answer)) { siphon(this, e, kitOf(this, WD).askLevels); say(this, e, 'doll'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed(e) { e.dressing = null; },
  weights(e, actions) { preferSig(actions, 'wdlSig', dressable(this, e).length ? 7 : 3); }
};

// ---------------- 9 爪塗りのお姉さん：手を取って、乾くまで力を抜かせる ----------------
const NA = 'nailArtist';
export const paint = (c, e, n) => {
  const C = kitOf(c, NA);
  c.nailWet = { id: e.id, left: Math.max(c.nailWet?.left ?? 0, Math.round(n)), mul: C.wetMul };
  note(c, `塗りたて：あと ${c.nailWet.left} 回、力が入らない`, c.theme(e).main);
};
export const nailArtistKit = {
  id: NA,
  /** となりなら、叩けば止まる。2 マス先からは、よけ道があるときだけ */
  strikeReady(e) { const n = distTo(this, e); return n <= 1 || (n <= kitOf(this, NA).reach && canDodge(this, halfOf(e, heroOf(this), kitOf(this, NA).reach))); },
  strikeTiles(e) { return halfOf(e, heroOf(this), kitOf(this, NA).reach); },
  strikeHit(e) { paint(this, e, kitOf(this, NA).wetHits); say(this, e, 'paint'); },
  defendSelf() { return this.nailMod(); },
  defendOther(target) { return target.speciesId === NA ? null : this.nailMod(); },
  damaged(e) { breakSig(this, e); this.nailUse(); },
  otherDamaged() { this.nailUse(); },
  /** となりの子を、少しずつ手当てする */
  turnEnd() { for (const e of those(this, NA)) for (const u of matesNear(this, e, 1)) healGirl(this, u, kitOf(this, NA).tendHeal); },
  skillHit() {},
  choice(e, skillId, answer) {
    if (skillId !== 'nlaAsk') return;
    if (yes(answer)) { paint(this, e, kitOf(this, NA).wetHits + kitOf(this, NA).askHits); say(this, e, 'paint'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed(e) { if (this.nailWet?.id === e.id) this.nailWet = null; },
  weights(e, actions, dist) { if (dist <= kitOf(this, NA).reach) preferSig(actions, 'nlaSig', this.nailWet ? 0.3 : 5); }
};

// ---------------- 11 薔薇流しの魔女：主人公が吸われるたびに、薔薇が咲く ----------------
const RW = 'roseWitch';
export const rosesOf = (c, e) => (e.roses ??= Math.round(kitOf(c, RW).roseStart));
export function bloom(c, e, n = 1) {
  const max = kitOf(c, RW).roseMax, was = rosesOf(c, e);
  e.roses = Math.min(max, was + n);
  if (e.roses === was || !c.exp.map.isVisible(e.tx, e.ty)) return;
  over(c, e, e.roses >= max ? '薔薇が、満開♡' : `薔薇 ${e.roses} 輪`, { size: e.roses >= max ? 19 : 14, delay: 0.4 });
  if (e.roses >= max) say(c, e, 'full');
}
export const roseWitchKit = {
  id: RW,
  sigRange(_e, skillId) { return skillId === 'rswSig' ? kitOf(this, RW).petalLen : undefined; },
  drainMul(e) { return 1 + kitOf(this, RW).rosePer * rosesOf(this, e); },
  otherHit(_o, pl) { if ((pl.total?.mp ?? 0) > 0 || (pl.total?.exp ?? 0) > 0) for (const e of those(this, RW)) bloom(this, e); },
  skillHit(e, pl) { if ((pl.total?.mp ?? 0) > 0 || (pl.total?.exp ?? 0) > 0) bloom(this, e); },
  strikeReady(e) { return distTo(this, e) <= kitOf(this, RW).petalLen; },
  /** 花びらの帯。満開なら 3 本（あいだは 1 マスずつ空くので、横へ 1 歩で外れる） */
  strikeTiles(e) {
    const C = kitOf(this, RW), map = this.exp.map, h = heroOf(this), main = rayTo(map, e, h, C.petalLen);
    if (rosesOf(this, e) < C.roseMax) return main;
    // 横へ 2 マスずらした、同じ形の帯（まっすぐでも、ななめでも、平行になる）
    const flat = Math.abs(h.tx - e.tx) >= Math.abs(h.ty - e.ty), at = new Set(main.map((t) => `${t.x},${t.y}`));
    const side = [-2, 2].flatMap((k) => main.map((t) => (flat ? { x: t.x, y: t.y + k } : { x: t.x + k, y: t.y }))).filter((t) => map.inBounds(t.x, t.y) && !at.has(`${t.x},${t.y}`));
    return [...main, ...side];
  },
  setupCast(e, skillId, ok) { if (ok && skillId === 'rswSig' && rosesOf(this, e) >= kitOf(this, RW).roseMax) { e.roses = 0; say(this, e, 'scatter'); return 'said'; } },
  strikeHit(e) { bloom(this, e); say(this, e, 'petal'); },
  choice(e, skillId, answer) {
    if (skillId !== 'rswAsk') return;
    if (yes(answer)) { bloom(this, e, kitOf(this, RW).askRoses); say(this, e, 'gift'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions, dist) { if (dist <= kitOf(this, RW).petalLen) preferSig(actions, 'rswSig', rosesOf(this, e) >= kitOf(this, RW).roseMax ? 9 : 3); }
};

// ---------------- 15 月傘のサキュバス：ゆっくり近づいて、手まねきで引き寄せる ----------------
const PS = 'parasolSuccubus';
const calm = (e) => e.hp > e.maxHp * 0.5;
/** 落ち着いているあいだは、離れていると 2 ターンに 1 歩：その番は、休む番か */
const restsAt = (c, e, turn) => e.noticed && calm(e) && distTo(c, e) > kitOf(c, PS).beckonR && turn % 2 === 1;
export const parasolSuccubusKit = {
  id: PS,
  sigRange(_e, skillId) { return skillId === 'prsSig' ? kitOf(this, PS).beckonR : undefined; },
  drainMul(e) { return calm(e) ? kitOf(this, PS).calmMul : 1; },
  /** 休む番は、頭の上の札に出す（出したら、近くへ来られても休む） */
  stateIntent(e) { return restsAt(this, e, turnOf(this) + 1) ? { kind: 'idle', label: 'ひと休み', sub: 'この番は、歩かない', rest: true } : null; },
  /** 落ち着いているあいだは、離れていると 2 ターンに 1 歩。半分まで傷つくと、早足になる */
  act(e) {
    const dist = distTo(this, e), C = kitOf(this, PS);
    if (busy(this) || !e.noticed) return false;
    if (e.intent?.rest) return true;
    if (dist <= 1) return false;
    if (calm(e)) return !e.planned && restsAt(this, e, turnOf(this));   // 札を出していない（見えていない）ときだけ、ここで決める
    if (!e.hurried) { e.hurried = true; say(this, e, 'hurry'); }
    for (let k = 1; k < C.fastSteps && distTo(this, e) > 2; k++) if (!this.exp.stepToward(e)) break;
    return false;
  },
  strikeReady(e) { return distTo(this, e) <= kitOf(this, PS).beckonR; },
  strikeTiles(e) { return arcOf(e, heroOf(this)); },
  strikeHit(e) { drawNear(this, e); say(this, e, 'beckon'); },
  damaged(e) { breakSig(this, e); },
  skillHit() {},
  choice(e, skillId, answer) {
    if (skillId !== 'prsAsk') return;
    if (yes(answer)) { this.pullHeroToward(e, kitOf(this, PS).askPull); say(this, e, 'beckon'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions, dist) { if (dist >= 2 && dist <= kitOf(this, PS).beckonR) preferSig(actions, 'prsSig', 5); }
};
