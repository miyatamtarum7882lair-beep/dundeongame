// File: src/battle/girls/lagoon/bridge.js
// 水の都の「橋の子」8 人のしくみ（2026-12-30。docs/new-girls-3/design.md 4 章・water-city.md 5 章）：橋と広場を、ふつうに歩く子
//   それぞれ、いつもの性質（1 つ）・看板の攻め（1 ターン前に床が光る）・誘いの答え。数値は data/lagoonGirls.js の LAGOON_GIRL_CFG（どれも仮）
import { canStep, chebyshev } from '../../../dungeon/gridMath.js';
import { climbOk } from '../../../dungeon/levels.js';
import { DECO } from '../../../dungeon/tiles.js';
import { behindHero } from '../common.js';
import { say, busy, waver, over, those, engaged, isleAt, turnOf, heroOf, distTo, kitOf, log, note, siphon, dirTo, rayTo, rayDir, rowOf, heroDir, canDodge, catchSoon, breakSig, restAfter, preferSig, openFor, leapTo, besideHero, OVER_WATER, markUnder } from './common.js';

/** 水か（この都の水は LAKE。灯籠・舟の下も） */
const WET = new Set([DECO.WATER, DECO.LAKE, DECO.FLOATLAMP, DECO.BOAT]);
/** 下が水の床か：橋・大きな葉・舟・渡し板と、水の上に咲いた花（島の上に開いた蜜室は、含めない） */
const overWater = (map, x, y) => { const d = map.decoAt(x, y); return OVER_WATER.has(d) || d === DECO.PLANK || ((d === DECO.DOMAIN || d === DECO.DOMDEEP) && isleAt(map, x, y) === 0); };
/** その子から、そのマスまで、あいだに壁が無いか（水・低い物は、越えてよい） */
const clearTo = (c, e, x, y) => { const n = Math.max(Math.abs(x - e.tx), Math.abs(y - e.ty)); return rayTo(c.exp.map, e, { tx: x, ty: y }, n).some((t) => t.x === x && t.y === y); };
const clearToHero = (c, e) => clearTo(c, e, heroOf(c).tx, heroOf(c).ty);
/** 合図・舟で、動かしてよい子か：岸の子と、持ち場・役目のある子、何かの途中の子は、動かさない */
export const callable = (c, u) => !u.shore && !engaged(c, u);

const yes = (answer) => answer === 'accept' || answer === 'timeout';
const onHero = (c, k) => k.hit ?? k.tiles.some((t) => t.x === heroOf(c).tx && t.y === heroOf(c).ty);   // hit：弾けたときに決まった当たり（signature/strikes.js の fireStrike）
/** 光った列を、まっすぐ駆けて行ける、いちばん先のマス（主人公・ほかの子・置き物があれば、その手前） */
function dashEnd(c, e, tiles) {
  const { map, walk } = c.exp;
  let at = { x: e.tx, y: e.ty }, end = null;
  for (const t of tiles) {
    if (!openFor(c, e, t.x, t.y) || !canStep(walk, at.x, at.y, t.x - at.x, t.y - at.y) || !climbOk(map, at.x, at.y, t.x, t.y)) break;
    end = at = t;
  }
  return end;
}

// ---------------- 1 菓子舟のバニー：お菓子のワゴンを押してくる ----------------
const SB = 'sweetsBunny';
const hasCart = (c, e) => (e.cartOut ?? -Infinity) <= turnOf(c);
/** 主人公が、ワゴンのある前の側（その子の向いている方）にいるか */
const cartFront = (c, e) => { const h = heroOf(c), d = e.dir ?? {}; return (h.tx - e.tx) * (d.dx ?? 0) + (h.ty - e.ty) * (d.dy ?? 0) > 0; };
export const sweetsBunnyKit = {
  id: SB,
  strikeReady(e) { return hasCart(this, e) && distTo(this, e) <= kitOf(this, SB).cartLen && clearToHero(this, e) && canDodge(this, this.girlHook('strikeTiles', e)); },
  strikeTiles(e) { return rayTo(this.exp.map, e, heroOf(this), kitOf(this, SB).cartLen); },
  /** ワゴンが、すべっていく。戻ってくるまでは、前から叩いても、よく効く */
  strikePop(e, k) {
    const C = kitOf(this, SB), last = k.tiles[k.tiles.length - 1];
    e.cartOut = turnOf(this) + C.cartBack + 1;
    if (last) this.fx({ type: 'flow', from: this.body(e), to: this.body({ tx: last.x, ty: last.y }), shapes: ['heart', 'star', 'petal'], colors: ['#fff0d8', this.theme(e).main, '#ffffff'], count: 18, life: 0.5, spanSec: 0.25, arc: 0, size: [5, 10] });
    if (C.scentTurns > 0) this.lagoonMark(e, 'sweet', k.tiles, C.scentTurns);
  },
  strikeHit(e) { this.addDensity(kitOf(this, SB).cartDensity, { noMpCut: true }); say(this, e, 'cart'); },
  /** ワゴンごしだと、半分しか通らない */
  defendSelf(e) { return hasCart(this, e) && cartFront(this, e) ? { mul: kitOf(this, SB).cartMul } : null; },
  damaged(e) { if (hasCart(this, e) && cartFront(this, e)) over(this, e, 'ワゴンごし（半分）', { size: 14 }); },
  heroStep(x, y) { if (markUnder(this, 'sweet', x, y)) this.addDensity(kitOf(this, SB).scentDensity, { noMpCut: true }); },
  skillHit(e, pl) { if (pl.skillId === 'swbTaste') this.addDensity(kitOf(this, SB).tasteDensity, { noMpCut: true }); },
  choice(e, skillId, answer) {
    if (skillId !== 'swbAsk') return;
    if (yes(answer)) { this.addDensity(kitOf(this, SB).askDensity, { noMpCut: true }); say(this, e, 'feed'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions, dist) { if (dist <= kitOf(this, SB).cartLen) preferSig(actions, 'swbSig', 4); }
};

// ---------------- 2 橋下の猫メイド・7 採寸の猫メイド：同じ島にいると、二人とも足が速い ----------------
const SC = 'shoeCat', TC = 'tapeCat';
/** 二人組：同じ島（どちらも橋の上なら、8 マスまで）に相手がいれば、もう 1 マス進む */
function duoStep(c, e, other) {
  if (!e.noticed || busy(c) || distTo(c, e) <= 2) return;
  const map = c.exp.map, here = isleAt(map, e.tx, e.ty);
  const mate = those(c, other).find((u) => isleAt(map, u.tx, u.ty) === here && chebyshev(u.tx, u.ty, e.tx, e.ty) <= 8);
  if (!mate) return;
  for (let k = 0; k < kitOf(c, TC).duoSteps; k++) c.exp.stepToward(e);
  if (!e.duoSaid) { e.duoSaid = true; say(c, e, 'duo'); }
}
/** くぐって出られるマス：①橋や花の上の主人公の下を通って、反対がわへ ②低い物・水を、まっすぐ 1〜dive マスくぐって、主人公のそばへ */
function diveSpot(c, e) {
  const map = c.exp.map, h = heroOf(c), dist = distTo(c, e), n = kitOf(c, SC).dive, ok = (x, y) => openFor(c, e, x, y) && climbOk(map, e.tx, e.ty, x, y);
  if (overWater(map, h.tx, h.ty) && dist <= 1 + n && clearToHero(c, e)) {
    const d = dirTo(e, h), x = h.tx + d.dx, y = h.ty + d.dy;
    if (ok(x, y)) return { x, y, water: true };
  }
  if (dist < 2) return null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let k = 1, water = false;
    while (k <= n && map.inBounds(e.tx + dx * k, e.ty + dy * k) && !map.isWalkable(e.tx + dx * k, e.ty + dy * k) && !map.isOpaque(e.tx + dx * k, e.ty + dy * k)) { water ||= WET.has(map.decoAt(e.tx + dx * k, e.ty + dy * k)); k += 1; }
    if (k === 1) continue;
    const x = e.tx + dx * k, y = e.ty + dy * k;
    if (ok(x, y) && chebyshev(x, y, h.tx, h.ty) < dist) return { x, y, water };
  }
  return null;
}
/** 主人公のとなりの、もぐりこめる物（低い置き物・水） */
const hideNear = (c) => {
  const map = c.exp.map, h = heroOf(c);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = h.tx + dx, y = h.ty + dy;
    if (map.inBounds(x, y) && !map.isWalkable(x, y) && !map.isOpaque(x, y)) return { x, y };
  }
  return null;
};
export const shoeCatKit = {
  id: SC,
  /** 背中から：吸う量が増える */
  drainMul(e) { return distTo(this, e) <= 1 && behindHero(this, e) ? kitOf(this, SC).backMul : 1; },
  act(e) {
    const C = kitOf(this, SC);
    if (e.noticed && !busy(this) && !e.pendingSkill && !['bind', 'special', 'ranged', 'tempt'].includes(e.intent?.kind) && distTo(this, e) <= 8 && !behindHero(this, e) && (e.divedAt ?? -Infinity) + C.diveEvery <= turnOf(this)) {
      const at = diveSpot(this, e);
      if (at) {
        const from = { x: e.tx, y: e.ty }, h = heroOf(this);
        e.divedAt = turnOf(this);
        e.moveTo(at.x, at.y);
        e.fromX = at.x; e.fromY = at.y;
        this.girlEnter(e, { how: at.water ? 'water' : 'shadow', from, say: '下から♡' });
        e.setDir?.(h.tx - at.x, h.ty - at.y);
        this.exp.refresh?.();
        say(this, e, 'dive');
        return true;
      }
    }
    duoStep(this, e, TC);
    return false;
  },
  strikeReady(e) { return distTo(this, e) <= 3 && clearToHero(this, e) && (distTo(this, e) <= 1 || Boolean(hideNear(this))); },
  /** となりの物（無ければ、その子の足もと）から、足首へ。主人公のマスと、その物のまわり */
  strikeTiles(e) {
    const h = heroOf(this), at = hideNear(this) ?? { x: e.tx, y: e.ty }, out = [{ x: h.tx, y: h.ty }];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && Math.abs(dx) + Math.abs(dy) === 1) out.push({ x: at.x + dx, y: at.y + dy });
    return out;
  },
  strikeHit(e) { say(this, e, 'grab'); },
  damaged(e) { breakSig(this, e); },
  skillHit(e, pl) { if (pl.skillId === 'shcLace' && distTo(this, e) <= 1) this.handleEvents(this.conditions.addStatus('footTamed', kitOf(this, SC).laceTurns), e, pl.skillId); },
  choice(e, skillId, answer) {
    if (skillId !== 'shcAsk') return;
    if (yes(answer)) { this.addDensity(kitOf(this, SC).askDensity, { noMpCut: true }); say(this, e, 'under'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions) { preferSig(actions, 'shcSig', hideNear(this) ? 4 : 1.5); }
};
export const tapeCatKit = {
  id: TC,
  sigRange(_e, skillId) { return skillId === 'tpcSig' ? kitOf(this, TC).dashLen : undefined; },
  act(e) { duoStep(this, e, SC); return false; },
  /** まっすぐ（縦・横・ななめ）に並んだときだけ */
  strikeReady(e) {
    const h = heroOf(this), dx = Math.abs(h.tx - e.tx), dy = Math.abs(h.ty - e.ty);
    return (!dx || !dy || dx === dy) && Math.max(dx, dy) <= kitOf(this, TC).dashLen && this.bounceRay(e.tx, e.ty, h.tx, h.ty, kitOf(this, TC).dashLen, 0).some((t) => t.x === h.tx && t.y === h.ty) && canDodge(this, this.girlHook('strikeTiles', e));
  },
  strikeTiles(e) {
    const C = kitOf(this, TC), h = heroOf(this);
    return this.bounceRay(e.tx, e.ty, h.tx, h.ty, C.dashLen + (C.bounces > 0 ? 3 : 0), C.bounces);
  },
  strikePop(e, k) {
    const to = dashEnd(this, e, k.tiles.filter((t) => !t.reflected));
    if (to) this.walkUnitTo(e, to.x, to.y, { stepSec: 0.05, maxSec: 0.35 });
    restAfter(e, kitOf(this, TC).gapTurns);
  },
  strikeHit(e) { this.spillFrom(e, kitOf(this, TC).spill, { near: true, label: '駆けぬけられて、こぼれた', log: `${e.name}に駆けぬけられて、経験値がこぼれた（踏めば拾い戻せる）` }); say(this, e, 'measure'); },
  skillHit() {},
  choice(e, skillId, answer) {
    if (skillId !== 'tpcAsk') return;
    if (yes(answer)) { this.addDensity(kitOf(this, TC).askDensity, { noMpCut: true }); say(this, e, 'fit'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions) { preferSig(actions, 'tpcSig', 5); }
};

// ---------------- 4 おしろいの小悪魔：そばにいるだけで濃くなる。粉は、前へ扇に広がる ----------------
const PI = 'powderImp';
export const powderImpKit = {
  id: PI,
  sigRange(_e, skillId) { return skillId === 'pwiSig' ? kitOf(this, PI).fanLen : undefined; },
  turnEnd() {
    if (busy(this)) return;
    const C = kitOf(this, PI);
    if (those(this, PI).some((e) => e.noticed && distTo(this, e) <= C.auraR)) this.addDensity(C.auraDensity, { noMpCut: true });
  },
  strikeReady(e) { return distTo(this, e) <= kitOf(this, PI).fanLen && clearToHero(this, e); },
  /** 前と、ななめ前の 3 方向へ。橋の上では、横へ逃げないぶん、まっすぐ 2 マス長い */
  strikeTiles(e) {
    const map = this.exp.map, C = kitOf(this, PI), d = dirTo(e, heroOf(this)), long = overWater(map, e.tx, e.ty) && map.decoAt(e.tx, e.ty) !== DECO.BOATDECK ? 2 : 0;
    const turn = (s) => { const a = Math.atan2(d.dy, d.dx) + (s * Math.PI) / 4; return { dx: Math.round(Math.cos(a)), dy: Math.round(Math.sin(a)) }; };
    const list = [...rayDir(map, e.tx, e.ty, d, C.fanLen + long), ...rayDir(map, e.tx, e.ty, turn(1), C.fanLen), ...rayDir(map, e.tx, e.ty, turn(-1), C.fanLen)];
    const h = heroOf(this);
    return list.some((t) => t.x === h.tx && t.y === h.ty) ? list : [...list, { x: h.tx, y: h.ty }];
  },
  strikePop(e, k) { this.lagoonMark(e, 'powder', k.tiles, kitOf(this, PI).dustTurns); },
  strikeHit(e) { this.spillFrom(e, kitOf(this, PI).spill, { near: true, label: '粉にまみれて、こぼれた', log: `${e.name}の粉にまみれて、経験値がこぼれた（踏めば拾い戻せる）` }); say(this, e, 'dust'); },
  /** 残った粉をふむと、濃くなる */
  heroStep(x, y) { if (markUnder(this, 'powder', x, y)) this.addDensity(kitOf(this, PI).dustDensity, { noMpCut: true }); },
  damaged(e) { breakSig(this, e); },
  skillHit() {},
  choice(e, skillId, answer) {
    if (skillId !== 'pwiAsk') return;
    if (yes(answer)) { this.addDensity(kitOf(this, PI).askDensity, { noMpCut: true }); say(this, e, 'makeup'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions, dist) { if (dist <= kitOf(this, PI).fanLen) preferSig(actions, 'pwiSig', 4); }
};

// ---------------- 10 渡し場の船長：合図で、みんなが詰めよる。捕まえると、舟が着く ----------------
const FC = 'ferryCaptain';
/** 合図の届く子：同じ島と、橋の上の子（水の都のほかの地図では、まわりの子） */
export const crew = (c, e) => {
  const map = c.exp.map, here = isleAt(map, e.tx, e.ty);
  return c.exp.units.filter((u) => {
    if (u === e || !callable(c, u) || chebyshev(u.tx, u.ty, e.tx, e.ty) > kitOf(c, FC).callR) return false;
    const at = isleAt(map, u.tx, u.ty);
    return at === here || at === 0 || here === 0;
  });
};
/** 合図の届く子が、steps 歩ずつ詰めよる。most：近い順に、何人まで。戻り値：動いた人数 */
export const callCrew = (c, e, steps, most = Infinity) => {
  let n = 0;
  for (const u of crew(c, e).sort((a, b) => distTo(c, a) - distTo(c, b))) {
    if (n >= most) break;
    let moved = false;
    for (let k = 0; k < steps && distTo(c, u) > 1; k++) moved = c.exp.stepToward(u) || moved;
    if (moved) { u.noticed = true; n += 1; }
  }
  return n;
};
/** となりの島の子が 1 人、舟で着く：主人公のそばの、水ぎわのマスへ */
function boatArrive(c, e) {
  const { map, hero } = c.exp, C = kitOf(c, FC), here = isleAt(map, hero.tx, hero.ty), water = (x, y) => WET.has(map.decoAt(x, y)) && !map.isWalkable(x, y);
  const list = c.exp.units.filter((o) => o !== e && callable(c, o) && !o.elite && distTo(c, o) > C.boatFar && distTo(c, o) <= C.boatR && (!here || isleAt(map, o.tx, o.ty) !== here))
    .sort((a, b) => distTo(c, a) - distTo(c, b));
  const near = (t) => (here && isleAt(map, t.x, t.y) !== here ? 1 : 0), spots = c.freeTilesAround(hero.tx, hero.ty, 1, 4, true).sort((a, b) => near(a) - near(b));   // 同じ島の岸を、先に
  for (const u of list) for (const t of spots) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!water(t.x + dx, t.y + dy) || !openFor(c, u, t.x, t.y)) continue;
    u.moveTo(t.x, t.y);
    u.noticed = true;
    c.girlLeap(u, t.x + dx, t.y + dy, { sec: 0.55 });
    u.setDir?.(hero.tx - t.x, hero.ty - t.y);
    over(c, u, `${u.name}が、舟で着いた♡`, { size: 19, life: 1.9 });
    c.exp.refresh?.();
    return true;
  }
  return false;
}
export const ferryCaptainKit = {
  id: FC,
  strikeReady(e) { return crew(this, e).some((u) => distTo(this, u) > 1); },
  /** 光るのは、船長の足もとだけ（主人公には当たらない合図） */
  strikeTiles(e) { return [{ x: e.tx, y: e.ty }]; },
  strikePop(e) {
    const n = callCrew(this, e, kitOf(this, FC).callSteps);
    if (n) { say(this, e, 'depart'); log(this, `${e.name}の合図で、${n} 人が詰めよってきた`); }
  },
  bindStart(e) { this.later(0.8, () => { if (e.hp > 0 && this.bound && boatArrive(this, e)) say(this, e, 'boat'); }); },
  damaged(e) { breakSig(this, e); },
  skillHit() {},
  choice(e, skillId, answer) {
    if (skillId !== 'frcAsk') return;
    if (yes(answer)) { callCrew(this, e, kitOf(this, FC).askSteps); say(this, e, 'aboard'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions) { preferSig(actions, 'frcSig', Math.min(8, 2 * crew(this, e).filter((u) => distTo(this, u) > 1).length)); }
};

// ---------------- 12 花束のバニー：進む先に、リボンを張る ----------------
const WB = 'wrapBunny';
/** 主人公の進む先を横切る帯。k 本目は、2 マスずつ先 */
export function ribbonLine(c, k) {
  const map = c.exp.map, h = heroOf(c), d0 = heroDir(h), run = (d, n) => rayDir(map, h.tx, h.ty, d, n).filter((t) => map.isWalkable(t.x, t.y));
  const d = d0.dx && d0.dy ? [{ dx: d0.dx, dy: 0 }, { dx: 0, dy: d0.dy }].sort((a, b) => run(b, 5).length - run(a, 5).length)[0] : d0;   // ななめを向いているときは、床が長く続く方
  const far = kitOf(c, WB).ribbonAhead - (d.dy > 0 ? 1 : 0) + 2 * k, way = run(d, far), at = way[far - 1] ?? way[way.length - 1];   // 手前へ歩いているときは、1 マス近く（画面の下の外に、張らない）
  if (!at || chebyshev(at.x, at.y, h.tx, h.ty) < 2) return [];
  const p = { dx: Math.abs(d.dy), dy: Math.abs(d.dx) }, out = [{ ...at, ...p, line: k }];
  for (const s of [-1, 1]) for (let w = 1; w <= 3; w++) {
    const x = at.x + p.dx * s * w, y = at.y + p.dy * s * w;
    if (!map.isWalkable(x, y)) break;
    out.push({ x, y, ...p, line: k });
  }
  return out;
}
export const wrapBunnyKit = {
  id: WB,
  /** 弱ると、はずかしがって離れる（続けては逃げないので、追いつける） */
  act(e) {
    if (busy(this) || !e.noticed || e.hp > e.maxHp * kitOf(this, WB).shyHp || distTo(this, e) > 2 || (e.fleeAt ?? -9) >= turnOf(this) - 2) return false;   // fleeAt：「逃げようとしている」（combatIntents.js）を予告したターン。どちらも合わせて、1 ターンおき
    e.fleeAt = turnOf(this) - 1;
    if (!this.exp.fleeStep(e, [heroOf(this)])) return false;
    say(this, e, 'shy');
    return true;
  },
  strikeReady() { return ribbonLine(this, 0).length > 0 && !this.terrain().some((t) => t.kind === 'ribbon'); },
  strikeTiles() { return Array.from({ length: kitOf(this, WB).ribbonN }, (_, k) => ribbonLine(this, k)).flat(); },
  strikePop(e, k) {
    const turns = kitOf(this, WB).ribbonTurns;
    for (const line of new Set(k.tiles.map((t) => t.line))) this.lagoonMark(e, 'ribbon', k.tiles.filter((t) => t.line === line), turns);
    say(this, e, 'ribbon');
  },
  /** 通ると、からまる（通れなくはならない）。からまったリボンは、ほどけて消える */
  heroStep(x, y) {
    const t = markUnder(this, 'ribbon', x, y), e = t && this.ownerOf(t.owner);
    if (!e) return;
    const C = kitOf(this, WB);
    this.lagoonUnmark(t.group);
    this.addDensity(C.ribbonDensity, { noMpCut: true });
    siphon(this, e, C.ribbonLevels);
    note(this, 'リボンが、からまった', this.theme(e).main);
    this.emit('se', { id: 'curtainOut', tx: x, ty: y, gain: 0.8 });
    this.exp.stopTravel?.('リボン');
    say(this, e, 'tangle');
  },
  /** 振った先にあれば、切れる（空振りでも、だれかに当てた振りでも） */
  heroSwing(dx, dy) {
    const h = heroOf(this), far = ['bow', 'staff'].includes(this.heroWeaponId()) ? 4 : 1, at = this.attackTiles(dx, dy).map((t) => [t.tx, t.ty]);   // 弓・杖は、向いている方の 4 マス先まで（だれかに当たれば、そこまで）
    for (let k = 1; k <= far; k++) { at.push([h.tx + dx * k, h.ty + dy * k]); if (this.exp.unitAt(h.tx + dx * k, h.ty + dy * k)) break; }
    const cut = new Set(at.map(([x, y]) => markUnder(this, 'ribbon', x, y)?.group).filter(Boolean));
    for (const g of cut) this.lagoonUnmark(g);
    if (cut.size) { note(this, 'リボンを、切った', '#9fe3ff'); this.emit('se', { id: 'senseBreak', gain: 0.6 }); }
  },
  skillHit() {},
  choice(e, skillId, answer) {
    if (skillId !== 'wrbAsk') return;
    if (yes(answer)) { siphon(this, e, kitOf(this, WB).askLevels); say(this, e, 'gift'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions, dist) { if (dist >= 2) preferSig(actions, 'wrbSig', 5); }
};

// ---------------- 13 欄干のギャル：座ったまま、脚で通せんぼ ----------------
const RG = 'railingGal';
export const railingGalKit = {
  id: RG,
  /** 脚の届く帯に、主人公がいるときだけ（ななめ 2 マス先には、届かない） */
  strikeReady(e) { const C = kitOf(this, RG), h = heroOf(this); return distTo(this, e) <= C.rowDeep && clearToHero(this, e) && rowOf(e, h, C.rowHalf, C.rowDeep).some((t) => t.x === h.tx && t.y === h.ty); },
  strikeTiles(e) { const C = kitOf(this, RG); return rowOf(e, heroOf(this), C.rowHalf, C.rowDeep).filter((t) => clearTo(this, e, t.x, t.y)); },
  strikeHit(e) { this.spillFrom(e, kitOf(this, RG).spill, { near: true, label: '脚に当たって、こぼれた', log: `${e.name}の脚に当たって、経験値がこぼれた（踏めば拾い戻せる）` }); say(this, e, 'legs'); },
  damaged(e) { breakSig(this, e); },
  skillHit(e, pl) { if (pl.skillId === 'rlgDrip') this.addDensity(kitOf(this, RG).dripDensity, { noMpCut: true }); },
  choice(e, skillId, answer) {
    if (skillId !== 'rlgAsk') return;
    if (yes(answer)) { this.addDensity(kitOf(this, RG).askDensity, { noMpCut: true }); say(this, e, 'sit'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions, dist) { if (dist <= kitOf(this, RG).rowDeep) preferSig(actions, 'rlgSig', 5); }
};

// ---------------- 14 花冠の狼：匂いにつられて、物も水路も跳びこえる ----------------
const FW = 'flowerWolf';
export const flowerWolfKit = {
  id: FW,
  sigRange(_e, skillId) { return skillId === 'fwfSig' ? kitOf(this, FW).leapLen : undefined; },
  /** 主人公が濃くなっている・匂いがついていると、もう 1 マス進む */
  act(e) {
    const C = kitOf(this, FW);
    const keen = (this.save.currentRun.expDensity ?? 0) >= C.keenDensity || (e.keenUntil ?? -1) >= turnOf(this);   // keenUntil：花まりが当たって、匂いがついた（shots.js）
    if (busy(this) || !e.noticed || !keen || distTo(this, e) <= 2) return false;
    if (!e.keen) { e.keen = true; say(this, e, 'sniff'); }
    for (let k = 0; k < C.keenSteps && distTo(this, e) > 2; k++) this.exp.stepToward(e);
    return false;
  },
  strikeReady(e) { const d = distTo(this, e); return d >= 2 && d <= kitOf(this, FW).leapLen && clearToHero(this, e); },
  strikeTiles() { const h = heroOf(this); return [{ x: h.tx, y: h.ty }]; },
  strikePop(e, k) {
    const hit = onHero(this, k), t = k.tiles[0], near = hit ? besideHero(this, e) : [], to = hit ? near.find((s) => clearTo(this, e, s.x, s.y)) ?? near[0] : openFor(this, e, t.x, t.y) ? t : null;
    if (to) leapTo(this, e, to.x, to.y, 0.45);
    else if (hit) k.noLand = true;
    if (!hit) { restAfter(e, kitOf(this, FW).missGap); if (kitOf(this, FW).missGap > 0) say(this, e, 'miss'); }
  },
  strikeHit(e) { if (distTo(this, e) > 1) return; say(this, e, 'catch'); catchSoon(this, e, 'fwfHold', 0.5); },
  skillHit(e, pl) { if (pl.skillId === 'fwfSniff') this.addDensity(kitOf(this, FW).sniffDensity, { noMpCut: true }); },
  choice(e, skillId, answer) {
    if (skillId !== 'fwfAsk') return;
    if (yes(answer)) { this.addDensity(kitOf(this, FW).askDensity, { noMpCut: true }); say(this, e, 'pet'); }
    else if (answer === 'resist') waver(this, e);
  },
  killed() {},
  weights(e, actions) { preferSig(actions, 'fwfSig', 6); }
};
