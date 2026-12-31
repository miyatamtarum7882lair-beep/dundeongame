// File: src/battle/combatAppear.js
// Combat のメソッド群：女の子が、途中から出てくる・高い所から降ってくる・仲間を呼ぶ（2026-12-17 作成。2026-12-28 作り直し）
//   出かたの表は data/entrances.js、体の動きは ui/view/enterMotion.js
//   ・出した側が、わけを書く：unit.enter = { how, from?: { x, y }, h?, say?, quiet? }（spawnEnemy の直後に。同じ番のうちに読む）
//   ・書いていなければ、召喚・分身・そのマップにある物（柱の陰・草・水・幕・鏡・ロッカー・天井……）から選ぶ（pickEnter）
//   ・見えていない所で出た子（隠れた場所から駆けつける子）には、出さない。階の始まり（置かれた子）にも出さない（dungeon/explore/spawns.js）
import { nowSec, pick } from '../core/util.js';
import { ENTERS, DROP_AT, LEAP_AT, CALL_WORDS, REPLY_WORDS, entersOf, mapLookOf } from '../data/entrances.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { levelAt, liftAt } from '../dungeon/levels.js';
const CLONE_LEASH = 10;   // 分身が、本体からこのマス数以上離れると消える（2026-12-17）

// ---- その場所にある物（出どころ）。返り値：出てくるマス（隣）か、その場（true）、無ければ null ----
const ROUND = [[0, -1], [-1, 0], [1, 0], [-1, -1], [1, -1], [0, 1], [-1, 1], [1, 1]];   // 奥（北）から
const WET = new Set([DECO.PUDDLE, DECO.ONSEN, DECO.WATER, DECO.LAKE, DECO.POOLW, DECO.TUB, DECO.FOUNTAIN, DECO.SLIME]);
const GREEN = new Set([DECO.GRASS, DECO.HEDGE, DECO.GROVE]);   // GROVE：竹林・杉林の、落ち葉の土（2026-12-31）
const BLOOMS = new Set([DECO.FLOWER, DECO.BLOOM, DECO.HEDGE, DECO.FLOWERBED, DECO.PETALS, DECO.SAKURA, DECO.VINE, DECO.LEAF, DECO.GRASS]);
const CLOSETS = new Set([DECO.LOCKER, DECO.BOOKCASE, DECO.WARDROBE, DECO.SHELF, DECO.KUSURI, DECO.BARREL]);
const MIRRORS = new Set([DECO.MIRROR, DECO.PORTRAIT]);
const DOORS = new Set([DECO.DOOR, DECO.ROOMDOOR]);
const near = (m, u, set) => { for (const [dx, dy] of ROUND) if (set.has(m.decoAt(u.tx + dx, u.ty + dy))) return { x: u.tx + dx, y: u.ty + dy }; return null; };
const solid = (m, x, y) => m.tileAt(x, y) === TILE.WALL;
/** 高い所（まわり 2 マス。この子の足もとより 1 段以上高い、歩ける床） */
function ledge(m, u) {
  if (!m.height) return null;
  const h = levelAt(m, u.tx, u.ty);
  let best = null;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = u.tx + dx, y = u.ty + dy;
    if ((!dx && !dy) || !m.isWalkable(x, y)) continue;
    const up = levelAt(m, x, y) - h;
    if (up >= 1 && (!best || up > best.up)) best = { x, y, up };
  }
  return best;
}
const PLACE = {
  shadow: (m, u) => { for (const [dx, dy] of ROUND) if (solid(m, u.tx + dx, u.ty + dy)) return { x: u.tx + dx, y: u.ty + dy }; return null; },
  door: (m, u) => near(m, u, DOORS),
  curtain: (m, u) => (solid(m, u.tx, u.ty - 1) ? { x: u.tx, y: u.ty - 1 } : null),
  grass: (m, u) => (GREEN.has(m.decoAt(u.tx, u.ty)) ? true : near(m, u, GREEN) ? true : null),
  bloom: (m, u) => (BLOOMS.has(m.decoAt(u.tx, u.ty)) || near(m, u, BLOOMS) || m.stageId === 'meadow' ? true : null),
  water: (m, u) => (WET.has(m.decoAt(u.tx, u.ty)) ? true : near(m, u, WET)),
  mirror: (m, u) => near(m, u, MIRRORS) ?? (solid(m, u.tx, u.ty - 1) ? { x: u.tx, y: u.ty - 1 } : null),
  locker: (m, u) => near(m, u, CLOSETS) ?? (solid(m, u.tx, u.ty - 1) ? { x: u.tx, y: u.ty - 1 } : null),
  drop: (m, u) => ledge(m, u) ?? true,
  mist: () => true
};

/** その子の声の高さ（0 低い 〜 1 高い。種類ごとに、いつも同じ。先に作っておく音の数を増やさないように、4 通り） */
const voicePitch = (u) => { let h = 7; for (const c of String(u.speciesId ?? '')) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return (h % 4) / 3; };

export const appearMethods = {
  /** 途中で出てきた子（exploration.spawnEnemy から）。呼んだ側が、わけ（unit.enter）や分身・召喚の印をつけ終わってから、出かたを選ぶ */
  girlAppear(u) {
    if (!u || this.exp?.base) return;
    u.appearFx = { at: nowSec(), dur: 1.2, color: '#ff7ac0', kind: 'mist' };   // 選ぶまでのあいだ（同じコマのうち）
    queueMicrotask(() => this.girlAppearFx(u));
  },

  girlAppearFx(u) {
    const ex = this.exp;
    const want = u?.enter ?? null;
    if (u) u.enter = null;
    if (!ex?.units?.includes(u) || !(u.hp > 0)) { if (u) u.appearFx = null; return; }
    if (u.cloaked || u.lurking || want?.how === 'none' || u.glide?.path || !ex.map?.isVisible?.(u.tx, u.ty)) { u.appearFx = null; return; }   // 見えない所・歩いて来る：ふつうに
    // 分身（2026-12-17）：本体の足もとから、残像を引いて分かれ出る
    const oid = u.foxCloneOf ?? u.decoyOf ?? null;
    const origin = oid != null ? ex.units.find((x) => x.id === oid && x.hp > 0) : null;
    const from = origin ? { x: origin.tx, y: origin.ty } : u.cloneFrom ?? null;
    if (from && (from.x !== u.tx || from.y !== u.ty)) { this.cloneSplitFx(u, from, this.theme(u)?.main ?? '#ff7ac0', origin); return; }
    if (want) this.girlEnter(u, want);
    else if (u.summonGirl || u.summoned) this.girlEnter(u, { how: 'magic', quiet: Boolean(u.summonGirl) });   // 召喚の子は、召喚の演出が名前を出す
    else if (oid != null) this.girlEnter(u, { how: 'mist', say: '分身♡' });
    else this.girlEnter(u, this.pickEnter(u));
  },

  /** わけの書かれていない子の、出かた：そのマップの表（data/entrances.js）を、前から順に。同じ所で、いつも同じにならないように、ときどき次へ */
  pickEnter(u) {
    const m = this.exp.map;
    const list = entersOf(m.stageId, mapLookOf(m));
    let last = null;
    let seed = (Math.imul((u.id ?? 1) + 11, 0x9e37) ^ Math.imul((this.exp.turnCount ?? 0) + 3, 0x51ab)) >>> 0;
    for (const how of list) {
      const at = PLACE[how]?.(m, u);
      if (!at) continue;
      last = { how, from: at === true ? null : { x: at.x, y: at.y } };
      if (how === 'drop' && at !== true) Object.assign(last, { how: 'leap', say: `上から、${u.name}が♡` });   // すぐそばの高い所に、立っていた
      seed = Math.imul(seed ^ (seed >>> 7), 0x2545f491) >>> 0;
      if (seed % 10 < 7) return last;
    }
    return last ?? { how: 'mist' };
  },

  /**
   * 出てくる（見えている子に）。how は data/entrances.js の ENTERS・from は出てくるマス・h はそこの高さの差（px。書かなければ、床の高さから）
   *   say：札（'' なら出さない）・quiet：札を出さない・mute：音を出さない。返り値は、出終わるまでの秒
   */
  girlEnter(u, { how = 'mist', from = null, h = null, say = null, quiet = false, mute = false } = {}) {
    const ex = this.exp, m = ex.map;
    const E = ENTERS[how] ?? ENTERS.mist;
    const th = this.theme(u);
    const color = th?.main ?? '#ff7ac0';
    const cfg = this.B.render?.persp;
    if (from && h == null) h = m.height ? liftAt(m, from.x, from.y, cfg) - liftAt(m, u.tx, u.ty, cfg) : 0;
    if (how === 'stairs' && !h) h = 46;   // 1 つ上の階から、下りてくる
    const o = { x: from ? Math.max(-3, Math.min(3, from.x - u.tx)) : 0, y: from ? Math.max(-3, Math.min(3, from.y - u.ty)) : 0, h: h ?? 0 };
    if (how === 'leap' && from) { o.x = from.x - u.tx; o.y = from.y - u.ty; }
    // 物の陰・幕・鏡は、出てくるマスが分からなければ、奥（北）から
    if (!from && ['shadow', 'door', 'curtain', 'mirror', 'locker', 'stairs'].includes(how)) { o.x = 0; o.y = -1; }
    u.glide = null;
    u.warpFx = null;
    u.appearFx = { at: nowSec(), dur: E.sec, color, kind: how, o, wood: m.stageId !== 'academy' };   // wood：ロッカーの代わりに、木の隠し戸
    this.enterFx(u, how, E.sec, color, o);
    const text = say ?? E.say.replace('{n}', u.name);
    if (text && !quiet) {
      const t = how === 'drop' ? E.sec * DROP_AT.land : how === 'magic' ? 0.35 : E.sec * 0.4;
      this.fx({ type: 'callout', delay: t, x: this.head(u).x, y: this.head(u).y - 46, text, color, size: text.length <= 5 ? 24 : 19, life: 1.7, wobble: 0.04, pace: false });
    }
    if (!mute) for (const [id, at = 0, gain = 1, params = null] of E.se) this.emit('se', { id, tx: u.tx, ty: u.ty, gain, ...(at ? { delay: at } : {}), ...(params ? { params } : {}) });
    return E.sec;
  },

  /** 出かたごとの、まわりの物（葉・しぶき・花びら・ほこり・霧） */
  enterFx(u, how, sec, color, o) {
    const at = (up) => this.upAt(u, up);   // 体の、その高さの点（画面の上で、ちょうど体に重なる）
    const rp = at(0), mid = at(46), floor = rp.y;
    const fx = (e) => this.fx(e);
    const dust = (delay, n = 14, r = 74) => {
      fx({ type: 'ring', delay, x: rp.x, y: floor, r, squash: 0.45, color: '#ffe6f2', width: 5, alpha: 0.7, life: 0.45 });
      fx({ type: 'burst', delay, x: rp.x, y: floor, shapes: ['dot', 'dot', 'heart'], colors: ['#d9c6d2', '#f3e4ec', color], count: n, speed: [50, 160], size: [2, 5], life: 0.55, gravity: 90 });
    };
    if (how === 'magic') {
      // 床の魔法陣（はじめから）と、外から内へすぼまる輪・柱を上るハート・結ばれた瞬間の、ぽわん♡
      fx({ type: 'glyph', x: rp.x, y: floor, style: 'heart', color, sub: '#ffd6ec', r: 50, life: sec, spin: 1.6, alpha: 0.8 });
      for (let k = 0; k < 3; k++) fx({ type: 'ring', delay: 0.1 + 0.28 * k, x: rp.x, y: floor, r: 84, r1: 20, shrink: true, squash: 0.45, color: k % 2 ? '#ffd6ec' : color, width: 4, alpha: 0.75, life: 0.55 });
      fx({ type: 'swirl', delay: 0.25, x: mid.x, y: mid.y + 16, shapes: ['heart', 'heartLine'], colors: [color, '#ffd6ec', '#ffffff'], count: 18, r0: 120, r1: 6, turns: 1.1, life: 0.9, size: [4, 8], glow: true });
      fx({ type: 'heartBurst', delay: 1.15, x: mid.x, y: mid.y, size: 140, life: 0.8, alpha: 0.85 });
      fx({ type: 'sparkle', delay: 1.2, x: mid.x, y: mid.y, color });
      fx({ type: 'ring', delay: 1.15, x: rp.x, y: floor, r: 90, squash: 0.45, color, width: 5, alpha: 0.7, life: 0.6 });
    } else if (how === 'drop') {
      // 前ぶれ：上から、ほこりがぱらぱら → 影が濃くなる（ui/view/enterMotion.js）→ 着地のほこり
      fx({ type: 'burst', x: at(230).x, y: at(230).y, shapes: ['dot', 'petal'], colors: ['#d9c6d2', '#ffd6ec'], count: 9, speed: [10, 50], size: [2, 4], life: 0.8, gravity: 420 });
      dust(sec * DROP_AT.land, 20, 92);
    } else if (how === 'leap') {
      if (o.x || o.y) { const f = this.spot(u.tx + o.x, u.ty + o.y); fx({ type: 'burst', x: f.x, y: f.y, shapes: ['dot'], colors: ['#d9c6d2', '#f3e4ec'], count: 7, speed: [30, 90], size: [2, 4], life: 0.4 }); }
      dust(sec * LEAP_AT.land);
    } else if (how === 'grass') {
      const leaf = ['#5fa646', '#8fd06a', '#3f7d33', color];
      fx({ type: 'burst', x: rp.x, y: floor - 8, shapes: ['petal'], colors: leaf, count: 7, speed: [30, 90], size: [3, 6], life: 0.5, gravity: 90 });
      fx({ type: 'burst', delay: sec * 0.24, x: rp.x, y: floor - 14, shapes: ['petal', 'petal', 'heart'], colors: leaf, count: 20, speed: [70, 230], size: [4, 8], life: 0.8, gravity: 160 });
    } else if (how === 'bloom') {
      fx({ type: 'burst', delay: sec * 0.32, x: rp.x, y: floor - 20, shapes: ['petal', 'heart'], colors: [color, '#ffd6ec', '#ffffff'], count: 20, speed: [40, 150], size: [4, 9], life: 1.1, gravity: 40, glow: true });
    } else if (how === 'water') {
      const w = o.x || o.y ? this.spot(u.tx + o.x, u.ty + o.y) : rp;   // 水のあるマス
      for (let k = 0; k < 3; k++) fx({ type: 'ring', delay: 0.06 + 0.2 * k, x: w.x, y: w.y, r: 44 + 20 * k, squash: 0.45, color: k % 2 ? '#ffd6ec' : '#bfe9f6', width: 3, alpha: 0.7, life: 0.6 });
      fx({ type: 'burst', delay: 0.18, x: w.x, y: w.y - 10, shapes: ['drop', 'bubble', 'drop'], colors: ['#bfe9f6', '#ffffff', '#ffc4e0'], count: 22, speed: [80, 230], size: [3, 7], life: 0.75, gravity: 320 });
      if (w !== rp) fx({ type: 'burst', delay: sec * 0.92, x: rp.x, y: floor, shapes: ['drop'], colors: ['#bfe9f6', '#ffffff'], count: 9, speed: [30, 90], size: [2, 4], life: 0.45, gravity: 200 });
    } else if (how === 'mist') {
      const c = mid;
      fx({ type: 'cloud', from: c, to: c, colors: ['#ff9fd0', '#ffd6ec', color], count: 9, r: [16, 46], life: sec, spread: 40, lift: 16, alpha: 0.45 });
      fx({ type: 'swirl', x: mid.x, y: mid.y + 10, shapes: ['heart', 'dot'], colors: [color, '#ffd6ec', '#ffffff'], count: 15, r0: 92, r1: 8, turns: 0.8, life: sec * 0.65, size: [3, 7], glow: true });
      fx({ type: 'ring', delay: sec * 0.66, x: rp.x, y: floor, r: 70, squash: 0.45, color, width: 4, alpha: 0.6, life: 0.5 });
    } else if (how === 'mirror') {
      fx({ type: 'sparkle', delay: 0.15, x: at(80).x + 14, y: at(80).y, color: '#ffffff' });
      fx({ type: 'burst', delay: sec * 0.36, x: mid.x, y: mid.y, shapes: ['star', 'heart'], colors: ['#ffffff', '#e4dcff', color], count: 15, speed: [40, 140], size: [3, 7], life: 0.7, glow: true });
    } else if (how === 'locker') {
      fx({ type: 'burst', delay: sec * 0.12, x: mid.x, y: mid.y + 26, shapes: ['dot', 'heart'], colors: ['#d9c6d2', '#f3e4ec', color], count: 12, speed: [40, 130], size: [2, 5], life: 0.55, gravity: 60 });
      dust(sec * 0.68, 8, 54);
    } else if (how === 'shadow' || how === 'door' || how === 'curtain') {
      fx({ type: 'burst', delay: sec * 0.62, x: mid.x, y: mid.y, shapes: ['heart', 'heartLine'], colors: [color, '#ffd6ec'], count: 8, speed: [30, 90], size: [3, 6], life: 0.6, glow: true });
    } else if (how === 'stairs') {
      fx({ type: 'burst', delay: sec * 0.94, x: mid.x, y: mid.y, shapes: ['heart', 'heartLine', 'star'], colors: [color, '#ffd6ec', '#ffffff'], count: 14, speed: [50, 150], size: [4, 8], life: 0.7, glow: true });
    }
  },

  /** 見えない所から、(x, y) まで走ってくる（呼ばれた子。2026-12-28）。隠れた床が無ければ、その場の物の陰から。返り値：{ u, sec } */
  girlRunIn(speciesId, x, y, level = null, { min = 5, max = 14, maxSec = 1.7 } = {}) {
    const ex = this.exp;
    const at = ex.map?.isVisible?.(x, y) ? ex.hiddenSpawnCell?.(min, max) ?? null : null;
    const u = ex.spawnEnemy(speciesId, at?.x ?? x, at?.y ?? y, level);
    if (!u) return null;
    if (!at) return { u, sec: 0.8 };
    const sec = this.walkUnitTo(u, x, y, { stepSec: 0.13, maxSec });
    if (!sec) return { u, sec: 0.8 };   // 道が無かった（その場に置いた）：物の陰から
    this.emit('se', { id: 'gatherSteps', tx: at.x, ty: at.y, gain: 0.9, params: { k: Math.min(1, sec / 1.6) } });
    return { u, sec };
  },

  /**
   * 仲間を呼ぶ（2026-12-28）：口もとから、声の輪が、呼ぶ先へ広がる → すこし遅れて、呼ばれた子が、その方向から返事をする → 足音
   *   girls：呼ばれた子（見えない所の子でもよい）。word：呼ぶ子の札（'' なら出さない）
   */
  callOutFx(e, girls = [], { word = null, reply = true, delay = 0 } = {}) {
    const ex = this.exp;
    if (!e || !ex?.units?.includes(e)) return 0;
    const th = this.theme(e);
    const mouth = { x: this.head(e).x ?? this.body(e).x, y: this.head(e).y + 16 };
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: delay + 0.13 * k, x: mouth.x, y: mouth.y, r: 34 + 22 * k, color: k % 2 ? '#ffd6ec' : th.main, width: 4 - k, alpha: 0.85 - 0.18 * k, life: 0.55 });
    if (word !== '') this.fx({ type: 'callout', delay, x: mouth.x, y: this.head(e).y - 44, text: word ?? pick(CALL_WORDS), color: th.main, size: 20, life: 1.3, wobble: 0.05, pace: false });
    this.emit('se', { id: 'callGirl', tx: e.tx, ty: e.ty, gain: 1, delay, params: { p: voicePitch(e) } });
    const list = girls.filter((u) => u && u !== e && u.hp > 0).slice(0, 3);
    if (list[0]) e.setDir?.(list[0].tx - e.tx, list[0].ty - e.ty);
    if (!reply) return delay + 0.5;
    list.forEach((u, i) => this.callReplyFx(u, delay + 0.62 + 0.24 * i));
    return delay + 0.62 + 0.24 * list.length;
  },

  /** 呼ばれた子の返事：見えていれば、その子の頭の上。見えていなければ、その子のいる向きの、画面の端のほうから */
  callReplyFx(u, delay = 0) {
    const ex = this.exp, hero = ex.hero;
    const th = this.theme(u);
    const T = this.B.tile.size;
    const seen = ex.map.isVisible(u.tx, u.ty) && !u.cloaked && !u.lurking;
    let at;
    if (seen) at = { x: this.body(u).x, y: this.head(u).y - 40 };
    else {
      const dx = u.tx - hero.tx, dy = u.ty - hero.ty, d = Math.max(1, Math.hypot(dx, dy)), r = Math.min(d, 4.2);
      const hb = this.body(hero);
      at = { x: hb.x + (dx / d) * r * T, y: hb.y + (dy / d) * r * T * 0.8 - 40 };
    }
    this.fx({ type: 'callout', delay, x: at.x, y: at.y, text: pick(REPLY_WORDS), color: th.main, size: seen ? 18 : 16, alpha: seen ? 1 : 0.85, life: 1.3, rise: 14, pace: false });
    this.fx({ type: 'ring', delay, x: at.x, y: at.y + 10, r: 26, color: th.main, width: 3, alpha: 0.6, life: 0.5 });
    this.emit('se', { id: 'callReply', tx: u.tx, ty: u.ty, gain: 1, delay, params: { p: voicePitch(u) }, maxDist: 6 });
    this.emit('se', { id: 'gatherSteps', tx: u.tx, ty: u.ty, gain: seen ? 0.6 : 0.9, delay: delay + 0.35, maxDist: 7 });
  },

  /** 跳んでくる（2026-12-28）：(x0, y0) から、いまのマスへ、弧を描いて。床の影と、着地のほこり。もう動かしたあとで呼ぶ。返り値：足がつくまでの秒 */
  girlLeap(u, x0, y0, { sec = null, mute = false } = {}) {
    if (!u || (u.tx === x0 && u.ty === y0)) return 0;
    u.fromX = u.tx;
    u.fromY = u.ty;
    this.girlEnter(u, { how: 'leap', from: { x: x0, y: y0 }, quiet: true, mute: true });
    const dur = sec ?? ENTERS.leap.sec;
    u.appearFx.dur = dur;
    if (!mute) for (const [id, at = 0, gain = 1, params = null] of ENTERS.leap.se) this.emit('se', { id, tx: u.tx, ty: u.ty, gain, delay: at * (dur / ENTERS.leap.sec), ...(params ? { params } : {}) });
    return dur * LEAP_AT.land;
  },

  /**
   * ふたりの場所を入れ替える（身代わり・影武者・めくらまし。2026-12-28）：そっくりな子どうしなので、すべって動くと、どちらが動いたか分かってしまう。
   *   ふたりとも、同じ光に、ふっと包まれるだけ（どちらが本物かは、見た目では分からない）
   */
  girlSwap(a, b) {
    const at = { x: a.tx, y: a.ty };
    a.moveTo(b.tx, b.ty);
    b.moveTo(at.x, at.y);
    for (const u of [a, b]) {
      u.fromX = u.tx;
      u.fromY = u.ty;
      u.appearFx = { at: nowSec(), dur: 0.45, color: '#ffd6ec', kind: 'morph', o: { x: 0, y: 0, h: 0 } };
      const p = this.upAt(u, 40);
      this.fx({ type: 'burst', x: p.x, y: p.y, shapes: ['dot', 'heart'], colors: ['#ffffff', '#ffd6ec'], count: 8, speed: [30, 90], size: [2, 5], life: 0.4 });
    }
    this.emit('se', { id: 'clonePuff', tx: a.tx, ty: a.ty, gain: 0.7 });
    this.exp.refresh?.();
  },

  /**
   * 離れた所から、わけもなく（歩く・跳ぶ・ワープの見た目なしで）置き直された子（ui/view/vertMotion.js の slip が、すべらせられなかった子）。
   *   道なりに近ければ、駆けてくる。遠い・道が無いなら、そこにある物の陰から出てくる。x0, y0：前に見えていたマス
   */
  girlArrive(u, x0, y0) {
    if (u.kind !== 'enemy' || !(u.hp > 0) || u.cloaked || u.lurking || this.bound || this.solo || !this.exp.map?.isVisible?.(u.tx, u.ty)) return null;
    const path = this.walkPath({ tx: Math.round(x0), ty: Math.round(y0) }, u.tx, u.ty, false);
    if (path && path.length > 1 && path.length <= 12) {
      u.fromX = u.tx;
      u.fromY = u.ty;
      u.glide = { path, fx: path[0].x, fy: path[0].y, at: nowSec(), dur: Math.min(0.55, 0.075 * (path.length - 1)) };
      return 'run';
    }
    this.girlEnter(u, { ...this.pickEnter(u), quiet: true });
    u.appearFx.dur *= 0.7;   // 番のとちゅうなので、手短に
    return 'enter';
  },

  /**
   * 分身が、本体から分かれ出る（約 0.9 秒）：残像を引いて、となりのマスへすべり出る → 着地で、ぽんっ（輪・ハート・「分身♡」）。
   *   本体が分身の術を使っていれば（battle/combatSkillOwn.js）、本体がぶれる演出と音は、もう出ている
   */
  cloneSplitFx(u, from, color, origin = null) {
    const dur = ENTERS.split.sec;
    u.appearFx = { at: nowSec(), dur, color, kind: 'split', from };
    const rp = this.spot(u.tx, u.ty);
    const land = dur * 0.78;
    this.fx({ type: 'ring', delay: land, x: rp.x, y: rp.y, r: 70, squash: 0.45, color, width: 4, alpha: 0.75, life: 0.5 });
    this.fx({ type: 'burst', delay: land, x: rp.x, y: rp.y - 30, shapes: ['heart', 'star'], colors: [color, '#ffd6ec', '#ffffff'], count: 10, speed: [30, 90], size: [3, 7], life: 0.6 });
    this.fx({ type: 'callout', delay: land, x: rp.x, y: this.head(u).y - 40, text: '分身♡', color, size: 20, life: 1.2, wobble: 0.04, pace: false });
    const shimmering = origin?.cloneShimmer && nowSec() - origin.cloneShimmer.at < 0.5;
    if (!shimmering) {
      if (origin) origin.cloneShimmer = { at: nowSec(), dur: 0.7 };
      this.emit('se', { id: 'cloneSplit', tx: u.tx, ty: u.ty, gain: 0.9 });
    }
  },

  /**
   * 分身のつなぎ（2026-12-17）：本体から CLONE_LEASH マス以上離れた分身は、ふっと消える（毎ターンの終わり。combat.endTurn）。
   *   分身：狐・東洋の町の子の分身（u.foxCloneOf）と、ボスの階のおひめさまの分身（本体がいる階だけ）。本体のいない分身は、そのまま
   *   主人公を拘束している分身は、拘束が終わるまで消さない
   */
  cloneLeash() {
    const ex = this.exp;
    if (!ex?.units || ex.base) return 0;
    const R = this.B.clones?.leash ?? CLONE_LEASH;
    const binders = new Set((this.bound?.binders ?? []).map((b) => b.unit));
    const gone = [];
    for (const u of ex.units) {
      if (u.kind !== 'enemy' || !(u.hp > 0) || binders.has(u)) continue;
      let main = null;
      if (u.foxCloneOf != null) main = ex.units.find((x) => x.id === u.foxCloneOf && x.hp > 0) ?? null;
      else if (u.clone && u.speciesId === 'princess') main = ex.units.find((x) => x.kind === 'enemy' && x.speciesId === 'princess' && !x.clone && x.hp > 0) ?? null;
      if (!main) continue;
      if (Math.max(Math.abs(u.tx - main.tx), Math.abs(u.ty - main.ty)) >= R) gone.push({ u, main });
    }
    for (const { u, main } of gone) {
      if (ex.map?.isVisible?.(u.tx, u.ty)) {
        const b = this.body(u);
        const col = this.theme(main)?.main ?? '#ff7ac0';
        this.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['heart', 'dot'], colors: [col, '#ffffff'], count: 10, speed: [30, 90], size: [3, 6], life: 0.6 });
        this.fx({ type: 'callout', se: 'clonePuff', x: b.x, y: this.head(u).y - 30, text: 'ふっ……', color: col, size: 15, life: 0.9, rise: 14 });
      }
      u.hp = 0;
      ex.removeUnit(u);
    }
    if (gone.length) {
      const names = [...new Set(gone.map((g) => g.main.name))].join('・');
      this.emit('log', 'girlNote', { text: `${names}の分身が、本体から離れすぎて消えた（${gone.length} 体）` });
      ex.refresh?.();
    }
    return gone.length;
  }
};
