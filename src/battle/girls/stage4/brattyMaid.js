// File: src/battle/girls/stage4/brattyMaid.js
// 生意気なネコメイドのしくみ（2026-12-02：遠隔耳舐め魔法を中心に作り直し。前はご主人様ランク・横取り・おあずけ）。なめきって、耳をなめる
//   遠隔耳舐め魔法（girls/stage4/earLick.js）：見えていれば、遠くからずっと耳をなめ続ける。途切れても、かけ直す
//   耳とろけ（girlMeters 'brattyMaid.ear'。0〜100）：耳をなめられるほど、たまる。彼女の口の技・耳なめおさえこみでも、たまる
//     なめられていないと、ターンごとに decay ずつ戻る（彼女が見えないところにいれば、もっと早く）
//     limpAt（30）：骨抜き（拘束から抜けにくい）
//     bothAt（50）：両耳なめ（我慢が多く削られる）
//     zakoAt（70）：ざこ実況「このざこ、耳よわよわ～」。その階の子みんなに居場所を知られる。主人公の攻撃を、ひらりとよける
//     100（耳イキ）：我慢が尽きると、耳だけで果てる。得意技「耳イキさせ」が来る
//   吸う量：耳とろけ 1 ごとに +earDrain
//   力が抜ける：その階でなめられた秒数だけ、主人公の攻撃力が下がる（earLick.js の lickAttackMul。彼女がいる階のあいだ。次の階で戻る）
//   技：耳かして？（すぐに魔法が届く）・両耳なめ（もう片方の耳にも）・耳そうじの誘い（乗ると、両耳とも、すぐ）
//   2026-12-03：チャームポイントは口と胸だけ。お尻シーフのように、間合いを保つ（kit.keep）
//     見えていて近い（keep.min より近い）と下がる・離れる（keep.max より遠い）と寄る・あいだでは、その場で技（耳舐めの魔法は遠くから届く）
//     ときどき（teaseChance）立ち止まって、胸を見せてからかう（追いつくすき）
//     追いつめて叩こうとすると、胸でためらわせる（kit.hesit。ダメージなし・我慢が削れる・続けるほど効きにくい）。そのあと slip マス下がる
//   毛糸玉の罠（kit.yarn）：下がるとき、ときどき元いたマスに毛糸玉を置いていく（床の「毛」）。踏むと足がからまって動けず、
//     いちばん近いネコメイドが飛びこんできて、胸を押しつけ（むにゅっと押しつけ）、両耳をなめる
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { pick } from '../common.js';
import { lickRealtime, lickEnd, lickAim, lickBoth, earOf, earUp, EAR, lickAttackMul } from './earLick.js';
import { DIRS8, canStep, chebyshev } from '../../../dungeon/gridMath.js';
import { ATTR_WEAKNESS } from '../../../data/weaknesses.js';

const ID = 'brattyMaid';
const SYS = STAGE4_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B)?.kit ?? {};   // スキルウェブの cfg を重ねた数値
const say = (c, e, key) => { if (SYS[key] && c.exp.units.includes(e)) c.speak(e, pick(SYS[key])); };

/** ざこ実況：その階の子みんなに知らせる（1 つの階で 1 回） */
function zakoCall(c, e) {
  const run = c.save.currentRun;
  if (run.bmZakoFloor === run.floor) return;
  run.bmZakoFloor = run.floor;
  for (const u of c.exp.units) if (u.kind === 'enemy' && u.hp > 0) { u.noticed = true; u.lured = true; }
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 110, text: '「みんなー、このざこ、耳よわよわだよ～♡」', color: '#ff5fa8', size: 19, life: 2.4, wobble: 0.06 });
  c.emit('se', { id: 'smugBuzz', gain: 0.9 });
  if (e) say(c, e, 'zako');
  c.emit('log', 'girlNote', { text: `${e?.name ?? '生意気なネコメイド'}に、耳がよわよわだと言いふらされた。その階の子みんなに、居場所を知られた` });
}

/** 耳とろけを足して、ざこ実況を見る */
function soften(c, e, n) {
  const before = earOf(c);
  earUp(c, n);
  if (before < (cfg(c).zakoAt ?? 70) && earOf(c) >= (cfg(c).zakoAt ?? 70)) zakoCall(c, e);
}

/** 耳そうじ・耳かして？：すぐに魔法が届く（両耳なら、そのまま両耳に） */
function lickNow(c, e, { both = false } = {}) {
  const cur = c.bmLick;
  if (cur?.phase === 'lick') {
    if (both || cur.owner !== e.id) lickBoth(c, c.exp.units.find((u) => u.id === cur.owner) ?? e);
    return;
  }
  lickAim(c, e, { fast: true });
  if (both) c.bmLick.wantBoth = true;
}

// ---------------- 間合い（2026-12-03） ----------------
const cheb = (a, b) => chebyshev(a.tx, a.ty, b.tx, b.ty);
const turnOf = (c) => c.exp.turnCount ?? 0;

/** まわりの通れるマスの数（ひらけているほど、逃げ道が多い） */
function openAt(c, x, y) {
  let n = 0;
  for (const d of DIRS8) if (c.exp.walk(x + d.dx, y + d.dy)) n += 1;
  return n;
}

/** 主人公から離れる 1 歩（下がれなければ false）。耳舐めの魔法が届く所・見える所・ひらけた所を選ぶ */
function retreatStep(c, e, { dropYarn = true } = {}) {
  const hero = c.exp.hero;
  const now = cheb(e, hero);
  const range = cfg(c).lick?.range ?? 6;
  const walk = (x, y) => c.exp.walk(x, y) && !c.exp.unitAt(x, y);
  let best = null;
  for (const d of DIRS8) {
    const nx = e.tx + d.dx;
    const ny = e.ty + d.dy;
    if (!walk(nx, ny) || !canStep((x, y) => c.exp.walk(x, y), e.tx, e.ty, d.dx, d.dy)) continue;
    const f = chebyshev(nx, ny, hero.tx, hero.ty);
    if (f <= now) continue;
    const score = f * 10 + openAt(c, nx, ny) * 2 + (c.exp.map.isVisible(nx, ny) ? 4 : 0) - (f > range ? 30 : 0);
    if (!best || score > best.score) best = { x: nx, y: ny, score };
  }
  if (!best) return false;
  const from = { x: e.tx, y: e.ty };
  e.moveTo(best.x, best.y);
  c.exp.emit?.('unitStep', e);
  if (dropYarn) maybeDropYarn(c, e, from);
  return true;
}

/** 毛糸玉の罠を置く（下がったあとの、元のマス） */
function maybeDropYarn(c, e, at) {
  const Y = cfg(c).yarn ?? {};
  if (!(Math.random() < (Y.chance ?? 0.3))) return;
  const pk = (c.exp.pickups ??= []);
  if (pk.filter((p) => p.kind === 'catYarn').length >= (Y.max ?? 2)) return;
  if (pk.some((p) => p.x === at.x && p.y === at.y)) return;
  const st = c.exp.map.stairs;
  if (st && st.x === at.x && st.y === at.y) return;
  pk.push({ x: at.x, y: at.y, kind: 'catYarn', by: e.id });
  if (c.exp.map.isVisible(at.x, at.y)) {
    const T = c.B.tile.size;
    c.fx({ type: 'burst', x: at.x * T + T / 2, y: (at.y + 1) * T - 10, shapes: ['heart', 'dot'], colors: ['#ff5fa8', '#ffd6ec'], count: 6, speed: [20, 50], size: [3, 5], life: 0.5, gravity: 40 });
  }
  c.exp.refresh?.();
}

/** 間合いを保つ（act から）。true なら、その番はおしまい */
function keepDistance(c, e) {
  const K = cfg(c).keep ?? {};
  const hero = c.exp.hero;
  if (c.bound || c.climax?.isClimax?.() || c.defeated) return false;
  if (!c.exp.map.isVisible(e.tx, e.ty)) return false;   // 見えないうちは、ふつうに近づいてくる
  const d = cheb(e, hero);
  if (d > (K.notice ?? 8)) return false;
  // ときどき、立ち止まって胸を見せる（追いつくすき）
  if (d >= 2 && Math.random() < (K.teaseChance ?? 0.18)) {
    c.charmGlimpse(e, 'bust', 'glimpse', { key: ID, gap: 3, scale: 0.85, sec: 0.9 });
    say(c, e, 'tease');
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    return true;
  }
  if (d < (K.min ?? 3)) {
    if (retreatStep(c, e)) {
      if (Math.random() < 0.3) say(c, e, 'keep');
      return true;
    }
    return false;   // 追いつめられた：ふつうに（となりなら、技・拘束。叩かれると胸でためらわせる）
  }
  if (d > (K.max ?? 4)) return Boolean(c.exp.stepTowardUnit?.(e, hero));
  // ちょうどいい間合い：その場で、届く技を使う（歩く答えは、無視）
  e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
  c.enemyDecide(e, { dist: d, sees: true });
  return true;
}

/** 近づいて叩こうとした：胸でためらわせる（defendSelf から）。ためらわせたら true */
function hesitate(c, e) {
  const Hc = cfg(c).hesit ?? {};
  const hero = c.exp.hero;
  if (cheb(e, hero) > 1 || c.bound) return false;
  const turn = turnOf(c);
  if (turn - (e.bmHesitTurn ?? -99) > 4) e.bmHesitN = 0;   // しばらく空けば、また効く
  const limp = earOf(c) >= (cfg(c).limpAt ?? 30) ? Hc.limpBonus ?? 0.15 : 0;
  const chance = Math.max(Hc.min ?? 0.2, (Hc.chance ?? 0.6) + limp - (Hc.fall ?? 0.2) * (e.bmHesitN ?? 0));
  if (!(Math.random() < chance)) return false;
  e.bmHesitN = (e.bmHesitN ?? 0) + 1;
  e.bmHesitTurn = turn;
  const run = c.save.currentRun;
  run.bmHesitAll = (run.bmHesitAll ?? 0) + 1;
  const b = c.body(e);
  const hb = c.body(hero);
  c.charmGlimpse(e, 'bust', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.15, sec: 1.4 });
  c.fx({ type: 'burst', delay: 0.1, x: (b.x + hb.x) / 2, y: b.y - 30, shapes: ['heart', 'heartLine'], colors: ['#ff5fa8', '#ffd6ec', '#ffffff'], count: 18, speed: [40, 130], size: [4, 9], life: 0.8, gravity: -30, glow: true });
  c.fx({ type: 'callout', delay: 0.15, x: hb.x, y: c.head(hero).y - 70, text: '胸を突き出されて、手が止まった……', color: '#ff5fa8', size: 18, life: 1.6, wobble: 0.05 });
  c.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 0.9 });
  c.later(0.2, () => say(c, e, 'hesit'));
  c.later(0.3, () => c.gimmickDrain?.(e, Hc.mp ?? 0.03, 'bust', '胸でためらわせる', { noFinish: true, quiet: true }));
  if ((Hc.weakEvery ?? 3) > 0 && run.bmHesitAll % (Hc.weakEvery ?? 3) === 0) c.gainWeakness?.(ATTR_WEAKNESS?.bust ?? 'bust', undefined, { delay: 1.0 });
  c.emit('log', 'girlNote', { text: `${e.name}の胸に、手が止まった（ダメージなし・我慢が削れる。続けて叩くほど、ためらいにくい）` });
  // そのあと、するりと下がる（間合いに戻る）
  c.later(0.45, () => {
    if (!c.exp.units.includes(e) || e.hp <= 0 || c.bound) return;
    let n = 0;
    for (let i = 0; i < (Hc.slip ?? 2); i++) if (retreatStep(c, e, { dropYarn: i === 0 })) n += 1;
    if (n) { e.fromX = e.tx; e.fromY = e.ty; c.exp.refresh?.(); say(c, e, 'slip'); }
  });
  return true;
}

/** 毛糸玉の罠を踏んだ（exploration.checkPickup から） */
export function pickCatYarn(c, pk) {
  const Y = cfg(c).yarn ?? {};
  const hero = c.exp.hero;
  const maids = c.exp.units.filter((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0 && !u.dormant);
  const e = maids.find((u) => u.id === pk.by && cheb(u, hero) <= 10) ?? maids.sort((a, b) => cheb(a, hero) - cheb(b, hero)).find((u) => cheb(u, hero) <= 10) ?? null;
  c.trapCaughtFx?.({ label: '毛糸玉の罠', icon: '毛', color: '#ff5fa8' }, e ? '足に毛糸がからまった……ネコメイドが、飛びこんでくる' : '足に毛糸がからまった……動けない');
  c.handleEvents?.(c.conditions.addStatus('pinned', Y.pinTurns ?? 1), null, null);
  c.emit('log', 'girlNote', { text: e ? `毛糸玉の罠：足がからまった。${e.name}が飛びこんできて、胸を押しつけ、両耳をなめる` : '毛糸玉の罠：足に毛糸がからまって、動けない' });
  if (!e || c.bound) return;
  e.lured = true;
  c.later(0.45, () => {
    if (!c.exp.units.includes(e) || e.hp <= 0 || c.bound) return;
    if (cheb(e, hero) > 1) {
      const spot = (c.freeTilesAround?.(hero.tx, hero.ty, 1, 1, true) ?? []).sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];
      if (!spot) return;
      const b0 = c.body(e);
      e.moveTo(spot.x, spot.y);
      e.fromX = e.tx; e.fromY = e.ty;
      c.exp.refresh?.();
      const b1 = c.body(e);
      c.fx({ type: 'flow', from: { x: b0.x, y: b0.y - 20 }, to: { x: b1.x, y: b1.y - 20 }, shapes: ['heart', 'dot'], colors: ['#ff5fa8', '#ffffff'], count: 14, size: [3, 6], life: 0.3, spread: 6 });
    }
    say(c, e, 'yarn');
    earUp(c, Y.ear ?? 15);
    c.useSkill(e, 'bmPlay', {});
    c.later(0.6, () => { if (c.exp.units.includes(e) && e.hp > 0) lickNow(c, e, { both: true }); });
  });
}

/** おあずけの雫（前のしくみ。2026-12-02 に無くした）：置かれたままの雫は、ふつうに戻る */
export function pickBrattyBait(c, pk) {
  if (pk.exp > 0) c.heroRegainExp?.(pk.exp);
}

export const brattyMaidKit = {
  id: ID,

  /** 間合いを保つ（2026-12-03） */
  act(e) {
    return keepDistance(this, e);
  },

  /** リアルタイム：遠隔耳舐め魔法（なめるたびに、耳とろけ。ざこ実況を見る） */
  realtime(dt) {
    lickRealtime(this, dt, (c, e) => {
      if (c.bmLick?.wantBoth) { c.bmLick.wantBoth = false; lickBoth(c, e); }
      if (earOf(c) >= (cfg(c).zakoAt ?? 70)) zakoCall(c, e);
    });
  },

  skillHit(e, pl) {
    const C = cfg(this);
    const n = C.earHit?.[pl.skillId] ?? 0;
    if (n > 0) soften(this, e, n);
    if (pl.skillId === 'bmBait') lickNow(this, e);
    if (pl.skillId === 'bmTail' || pl.skillId === 'bmUlt' || pl.skillId === 'bmCenter') lickNow(this, e, { both: true });
    if (pl.skillId === 'bmBig') {
      // 耳イキさせ：耳とろけを使い切る（そのあと、少しだけ残る）
      if (earOf(this) > (C.bigKeep ?? 40)) this.setMeter(EAR, C.bigKeep ?? 40);
    }
  },

  /** 誘い（耳そうじ、してあげよっか？）に乗った：耳とろけが大きくたまり、両耳とも、すぐになめられる */
  choice(e, skillId, answer) {
    if (answer !== 'accept') return;
    soften(this, e, cfg(this).askEar ?? 30);
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 96, text: '耳を、差し出してしまった……', color: '#ff5fa8', size: 19, life: 1.8, wobble: 0.05 });
    this.later(0.5, () => { if (this.exp.units.includes(e)) lickNow(this, e, { both: true }); });
    this.later(0.7, () => say(this, e, 'askYes'));
  },

  /** 耳なめおさえこみ：拘束のあいだ、1 秒ごとに耳とろけ */
  bindSecond(e, b) {
    if (b?.skillId === 'bmPin') soften(this, e, cfg(this).bindEar ?? 4);
  },

  /** 叩かれた：耳舐めの魔法は途切れる（またかけ直してくる） */
  damaged(e) {
    if (this.bmLick?.owner === e.id) lickEnd(this, e, 'hit');
  },

  killed(e) {
    if (this.bmLick?.owner === e.id) lickEnd(this, e, 'hit');
  },

  /** なめられていないと、耳とろけが戻る */
  turnEnd() {
    if (this.bmLick?.phase === 'lick' || earOf(this) <= 0) return;
    const seen = this.exp.units.some((u) => u.speciesId === ID && u.hp > 0 && this.exp.map.isVisible(u.tx, u.ty));
    earUp(this, -(cfg(this).decay ?? 3) * (seen ? 1 : 2));
  },

  /** 耳とろけ zakoAt から：主人公の攻撃を、ひらりとよける */
  defendSelf(e) {
    if (hesitate(this, e)) return { dodge: true, press: true };   // 2026-12-03：胸でためらわせる
    const C = cfg(this);
    const soft = earOf(this);
    if (soft < (C.zakoAt ?? 70) || Math.random() >= (C.dodge ?? 0.3)) return null;
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: pick(['耳とろとろで、当たんないよ～ｗ', 'よけた～♡', 'ふらふらじゃん、ざこ♡']), color: '#ff5fa8', size: 18, life: 1.0, rise: 12 });
    return { dodge: true };
  },

  /** 力が抜ける：耳をなめられた秒数だけ、だれを叩いても弱い（彼女がいる階のあいだ） */
  defendOther() {
    const m = lickAttackMul(this);
    return m < 1 ? { mul: m } : null;
  },

  /** 耳とろけが高いほど、吸う量が増える */
  drainMul() {
    return 1 + (cfg(this).earDrain ?? 0.006) * earOf(this);
  },

  weights(e, actions, dist) {
    const soft = earOf(this);
    const licking = this.bmLick?.phase === 'lick';
    for (const a of actions) {
      if (a.skillId === 'bmBait') a.weight = licking ? 0 : a.weight * (dist >= 2 ? 4 : 1);
      if (a.skillId === 'bmSnatch') a.weight *= licking ? 2 : 1;
      if (a.skillId === 'bmBig') a.weight = soft >= 100 ? a.weight * 6 : soft >= 80 ? a.weight : 0;
    }
  }
};
