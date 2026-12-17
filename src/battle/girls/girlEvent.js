// File: src/battle/girls/girlEvent.js
// 女の子の個別イベントで共通に使う部品（2026-11-21。docs/stage2/design.md 14 章）。c は Combat
//   流れ：見つける → その子の場（お店・舞台）を開く、または寄ってくる → 誘い（選択肢だけの技）
//         → 断らない・黙っている → 3 回つづけて責める（1・2 回目は焦らし、最後の回で果てる）→ 終わり
//   断ると、その場で終わる（ふつうの立ち回りに戻る）。どちらでも、その階ではもう起きない
//   e.gev = { phase: 'open' | 'beg' | 'run' | 'runEnd' | 'done', round, skill, away, wait, ... }
//     open：場を開いて待っている／beg：誘いの最中／run：責めの途中（次の回を待つ）／runEnd：最後の回のあと（絶頂が終わるのを待つ）
import { sayLater, pick } from './common.js';
// 責めのあいだは、おしりでハメハメと同じく、吸う量・上限・濃さが大きい（evBoost・evDensity。数値は各イベントの boost・density）
import { bfsDistances } from '../../dungeon/gridMath.js';
import { climbOk, reachOk } from '../../dungeon/levels.js';

export const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

/** (cx, cy) から r マス四方の、通れるマス（skip のマスは除く）。イベントの床 */
export function evZone(c, cx, cy, r, skip = []) {
  const out = [];
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (!c.exp.map.isWalkable(x, y) || skip.some((p) => p.x === x && p.y === y)) continue;
    out.push({ x, y });
  }
  return out;
}

/**
 * イベントの床（2026-11-23）：その子のいまの場所のまわり r マス（その子のマスは除く）。動けば、床もついてくる
 *   前は開いたときのマスのまま残っていて、その子が動くと、床だけがもとの場所に残っていた
 */
/** いまの床のマス（見た目・テスト用。walk：通れるマスか） */
export function zoneTiles(e, walk) {
  const z = e.eventZone;
  if (!z) return [];
  const r = z.r ?? 1;
  const out = [];
  for (let y = e.ty - r; y <= e.ty + r; y++) for (let x = e.tx - r; x <= e.tx + r; x++) {
    if ((x === e.tx && y === e.ty) || (walk && !walk(x, y))) continue;
    out.push({ x, y });
  }
  return out;
}

/** そのマスが、その子のイベントの床か（いまの場所のまわり） */
export const inZone = (e, x, y) => {
  const z = e.eventZone;
  if (!z) return false;
  if (z.r == null) return Boolean(z.tiles?.some((t) => t.x === x && t.y === y));
  return !(x === e.tx && y === e.ty) && Math.max(Math.abs(x - e.tx), Math.abs(y - e.ty)) <= z.r;
};

/** t へ 1 歩（ほかの子・主人公のマスは通らない）。動けたら true */
export function evStepTo(c, e, t, { dry = false } = {}) {
  if (e.tx === t.x && e.ty === t.y) return false;
  const w = c.exp.map.w;
  const walk = (x, y) => c.exp.walk(x, y) && (!c.exp.unitAt(x, y) || c.exp.unitAt(x, y) === e);
  const dist = c.exp.climbDistances ? c.exp.climbDistances(walk, t.x, t.y) : bfsDistances(w, c.exp.map.h, walk, t.x, t.y);   // 2026-12-12：段差は、段・梯子から
  let best = null;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = e.tx + dx;
    const y = e.ty + dy;
    const d = dist[y * w + x];
    if (d < 0 || !walk(x, y)) continue;
    if (dx && dy && (!c.exp.walk(e.tx + dx, e.ty) || !c.exp.walk(e.tx, e.ty + dy))) continue;   // 角を斜めに抜けない
    if (!climbOk(c.exp.map, e.tx, e.ty, x, y)) continue;   // 2026-12-12：段差をよじ登らない
    if (!best || d < best.d) best = { x, y, d };
  }
  if (!best || best.d >= dist[e.ty * w + e.tx]) return false;
  if (dry) return true;   // 2026-12-12：歩けるかを見るだけ（予告「こぼれを拾う」を決めるとき）
  e.moveTo(best.x, best.y);
  return true;
}

/** その階で、まだそのイベントを起こしていないか */
export function evFree(c, key) {
  return (c.save.currentRun.girlEventFloors ?? {})[key] !== c.floorKey();
}

/** その階で、そのイベントを起こした */
export function evMark(c, key) {
  (c.save.currentRun.girlEventFloors ??= {})[key] = c.floorKey();
}

/** 見つけて、イベントを始めてよいか（1 階に 1 回・その子は 1 度だけ確率を振る） */
export function evCanStart(c, e, key, E) {
  if (e.gev || !evFree(c, key) || e.gevRoll != null || c.bound || c.climax.isClimax()) return false;
  if (!c.exp.map.isVisible?.(e.tx, e.ty) || cheb(e, c.exp.hero) > E.seeDist) return false;
  e.gevRoll = Math.random();
  return e.gevRoll < E.chance;
}

/** 責めの途中か（次の回・絶頂の終わりを待っている） */
export const evRunning = (e) => e?.gev?.phase === 'run' || e?.gev?.phase === 'runEnd';

/**
 * いま、イベントの最中の子（誘いの最中・責めの途中。お尻シーフのハメハメも）。いなければ null（2026-11-23）
 *   その子のイベントのあいだ、ほかの子は割りこまない（技・拘束・こすり合わせ・冒険者をつかまえる・床の予告）。加勢の子だけは別
 */
export function eventHostOf(c) {
  return c.exp?.units?.find((u) => u.kind === 'enemy' && u.hp > 0
    && (u.gev?.phase === 'beg' || evRunning(u) || u.hthHaming || u.hthEvent?.phase === 'hame' || u.hthEvent?.phase === 'hameEnd')) ?? null;
}

/** その子は、いまのイベントの外の子か（割りこませない子） */
export function evOutsider(c, e) {
  const host = eventHostOf(c);
  return Boolean(host && e !== host && e.assisting !== host.id);
}

/**
 * 主人公の隣で、その子のいまの場所にいちばん近い空きマス（舞台から降りてくる・向かい合う）。無ければ null
 */
export function evBesideHero(c, e) {
  const hero = c.exp.hero;
  let best = null;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = hero.tx + dx;
    const y = hero.ty + dy;
    const o = c.exp.unitAt(x, y);
    if (!c.exp.walk(x, y) || (o && o !== e)) continue;
    if (!reachOk(c.exp.map, hero.tx, hero.ty, x, y)) continue;   // 2026-12-12：高台の上と下には、降りてこない
    const d = Math.max(Math.abs(x - e.tx), Math.abs(y - e.ty)) * 10 + Math.abs(x - e.tx) + Math.abs(y - e.ty);
    if (!best || d < best.d) best = { x, y, d };
  }
  return best;
}

/** 追いかけてこない（anchor から boredDist マスより遠いまま boredTurns ターン）：やめる。やめたら true */
export function evBored(c, e, E, anchor, line) {
  const ev = e.gev;
  ev.away = cheb(anchor, c.exp.hero) > E.boredDist ? (ev.away ?? 0) + 1 : 0;
  if (ev.away < E.boredTurns) return false;
  evClose(c, e);
  if (c.exp.map.isVisible?.(e.tx, e.ty)) sayLater(c, e, 0.1, line);
  return true;
}

/** 場をしまう（印と床を消す。その子は、ふつうに戻る） */
export function evClose(c, e) {
  e.gev = { phase: 'done' };
  e.eventMark = null;
  e.eventZone = null;
  c.exp.refresh?.();
}

/** 誘う（選択肢だけの技）。選択肢が出せなかったときは、黙っていたのと同じ */
export function evBeg(c, e, skillId) {
  e.gev.phase = 'beg';
  e.choiceCooldown = 0;
  c.useSkill(e, skillId, {});
}

/**
 * 誘いの答え（その子の skillGate から）。誘いの技そのものは、何もしない（false を返す）
 *   断った：onResist のあと、場をしまう／断らなかった：責めを始める（realtime が 1 回目を出す）
 */
export function evAnswer(c, e, flags, { E, skill, onResist, onStart }) {
  if (flags.resisted) {
    onResist?.();
    evClose(c, e);
    return false;
  }
  e.gev = { ...e.gev, phase: 'run', round: 0, rounds: E.rounds, skill, pulls: 0, wait: Math.max(0, E.chainDelay - 0.4) };
  e.evAssist = null;   // 加勢は、このイベントで新しく
  e.eventMark = null;
  holdHero(c, E);
  onStart?.();
  return false;
}

/** 責めの回が始まる（その回の技の skillGate から）。最後の回は、果てるところまで搾る */
export function evRoundGate(c, e, E) {
  const ev = e.gev;
  ev.round = (ev.round ?? 0) + 1;
  if (ev.round >= E.rounds) c.hs.mp = Math.min(c.hs.mp, c.mpFloor() + 1);
  return true;
}

/** 焦らすか（その子の edgeMode から）：1・2 回目は焦らし、最後の回は果てさせる。イベントの外は undefined */
export function evEdge(e, skillId) {
  if (!evRunning(e) || e.gev.skill !== skillId) return undefined;
  return (e.gev.round ?? 1) < (e.gev.rounds ?? 3);
}

/** 責めの回が終わった（その回の技の skillHit から）。次の回を待つ／最後なら、絶頂が終わるのを待つ */
export function evRoundEnd(c, e, E) {
  const ev = e.gev;
  ev.phase = ev.round >= E.rounds ? 'runEnd' : 'run';
  ev.wait = 0;
  holdHero(c, E);
}

/** 回のあいだは、主人公は動けない（その場で、次を待たされる） */
function holdHero(c, E) {
  if (c.exp) c.exp.busySec = Math.max(c.exp.busySec ?? 0, E.chainDelay + 0.4);
}

/**
 * エスカレート（2026-11-22）：責めが進むほど、吸う量が増えていく
 *   回ごと E.escalate.round[i] 倍 × 吸われるたび (1 + beat × 吸われた回数)（max まで）× extra（その子の上乗せ）
 *   n：いまの回（1〜）／pulls：このイベントで吸われた回数
 */
export function escalation(X, n, pulls, extra = 1) {
  if (!X) return extra;
  const r = X.round ?? [1];
  const roundMul = r[Math.max(0, Math.min(r.length - 1, n - 1))];
  const beatMul = Math.min(X.beatMax ?? Infinity, 1 + (X.beat ?? 0) * pulls);
  return roundMul * beatMul * extra;
}

/** エスカレートの、1 回の上限の倍率：回ごとの倍率 × 上乗せの √（吸われるたびには伸ばさない。最後のドレインの前に吸い尽くさないように） */
export function escalationCap(X, n, extra = 1) {
  if (!X) return 1;
  const r = X.round ?? [1];
  return Math.sqrt(r[Math.max(0, Math.min(r.length - 1, n - 1))] * extra);
}

/** イベントの責めのあいだ（その子の expBoost から）：経験値を吸う量・1 回の上限・拍の量が大きい（おしりでハメハメと同じ）。
 *   責めが進むほど、どんどん増える（escalation。extra：その子の上乗せ）。peek：数えない（見るだけ） */
export function evBoost(c, id, E, { peek = false, extra = 1 } = {}) {
  const u = c.exp.units.find((x) => x.kind === 'enemy' && x.speciesId === id && x.hp > 0 && evRunning(x));
  if (!u || !E.boost) return null;
  const ev = u.gev;
  const f = escalation(E.escalate, ev.round ?? 1, ev.pulls ?? 0, extra * (u.evAssist?.mul ?? 1));   // 加勢のぶん、さらに
  if (!peek) ev.pulls = (ev.pulls ?? 0) + 1;
  const g = escalationCap(E.escalate, ev.round ?? 1, extra);
  //   拍：f 倍（どんどん増える）・上限 g 倍／絶頂の吸い上げ：g 倍だけ（上限はそのまま。絶頂は長いので、最後のドレインの前に吸い尽くさないように）
  return { mul: (E.boost.drainMul ?? 1) * f, capMul: (E.boost.capMul ?? 1) * g, beatMul: E.boost.beatMul ?? 1, climaxMul: (E.boost.drainMul ?? 1) * g, climaxCapMul: E.boost.capMul ?? 1, esc: f };
}

/** イベントの責めの技：一気に濃くなる（その子の densityBurst から。{ flat, pct }）。回を追うごとに E.escalate.density[i] 倍 */
export function evDensity(e, skillId, E) {
  if (!(evRunning(e) && e.gev.skill === skillId) || !E.density) return undefined;
  const d = E.escalate?.density;
  const m = (d ? d[Math.max(0, Math.min(d.length - 1, (e.gev.round ?? 1) - 1))] : 1) * (e.evAssist?.dens ?? 1);
  return { flat: E.density.flat * m, pct: E.density.pct * m };
}

/** 回の拍・間・絵の大きさ（回を追うごとに、多く・速く・大きく） */
export function evStrikePlan(e, skillId, plan, E) {
  if (!evRunning(e) || e.gev.skill !== skillId) return null;
  const i = Math.max(0, Math.min(E.rounds - 1, (e.gev.round ?? 1) - 1));
  return { ...plan, beats: E.roundBeats[i], gapSec: E.roundGap[i], pattern: 'steady', event: true, size: Math.round((plan.size ?? 440) * (1.05 + 0.15 * i)) };
}

/**
 * つづけて責める（その子の realtime から）。演出・絶頂が終わったら、chainDelay 秒で次の回
 * @param {{ id: string, E: object, skillOf?: (e) => string, call?: string[], tease?: string[], onRound?: (e, n) => void, onDone: (e) => void, near?: boolean }} o
 *   call：回の始まりの台詞（回ごと）／tease：焦らしたあとの台詞／near：隣に寄ってから（届く技なら false）
 */
export function evRealtime(c, dt, o) {
  for (const e of c.exp.units) {
    if (e.kind !== 'enemy' || e.speciesId !== o.id || e.hp <= 0 || !evRunning(e)) continue;
    const ev = e.gev;
    if (c.solo || c.bound || c.choice || c.defeated || c.climax.isClimax() || c.director.busy()) { ev.wait = 0; continue; }
    ev.wait = (ev.wait ?? 0) + dt;
    if (ev.wait < o.E.chainDelay) continue;
    ev.wait = 0;
    if (ev.phase === 'runEnd') {
      ev.phase = 'done';
      e.eventZone = null;
      e.eventMark = null;
      o.onDone(e);
      continue;
    }
    c.climax.afterglowLeft = 0;   // 余韻の守りで、次の回が止まらないように
    const hero = c.exp.hero;
    if (o.near !== false && (cheb(e, hero) > 1 || c.bindReachOk?.(e) === false)) {   // 2026-12-12：隣でも、高台の上と下なら寄り直す
      const p = c.exp.freeNear(hero.tx, hero.ty);
      if (p) e.moveTo(p.x, p.y);
    }
    const n = (ev.round ?? 0) + 1;
    const hb = c.body(hero);
    if (n === 2) evAssist(c, e);   // 加勢（仲のいい子が、そばにいれば）
    else if (n > 2) evAssistLast(c, e);
    if (n > 1) {
      c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 120, text: `${n} 回目……♡`, color: c.theme(e).main, size: 28 + 4 * n, wobble: 0.08, life: 1.6 });
      escalateFx(c, e, n, escalation(o.E.escalate, n, ev.pulls ?? 0, (o.extra?.(e) ?? 1) * (e.evAssist?.mul ?? 1)));
    }
    if (n > 1 && o.tease?.length) sayLater(c, e, 0.05, o.tease[Math.min(o.tease.length - 1, n - 2)]);
    if (o.call?.length) sayLater(c, e, n > 1 ? 0.9 : 0.1, o.call[Math.min(o.call.length - 1, n - 1)]);
    o.onRound?.(e, n);
    const skillId = o.skillOf ? o.skillOf(e, n) : ev.skill;
    ev.skill = skillId;
    c.useSkill(e, skillId, { choiceResolved: true, choiceAnswer: 'timeout', deliberate: true });   // deliberate：離れていても、主人公は歩いて寄らない（席に着いたまま）
  }
}

/**
 * イベントの加勢（2026-11-22）：仲のいい子（EVENT_FRIENDS）が、2 回目の始まりに駆け寄ってくる（まれ。B.eventAssist）。
 *   その子は主役を立てる台詞を言い、主人公を押さえる役（技は使わない。イベントを乗っ取らない）。
 *   加勢のあいだ、吸う量のエスカレートは ×mul・濃くなる量は ×dens
 */
export const EVENT_FRIENDS = {
  soleImp: { nigiIdol: {
    join: 'あ、按摩屋さん、手伝うね♡ ……この子の足の裏、すごいでしょ？ わたしが手を握って、逃げられないようにしてあげる',
    last: 'ほら、いちばん気持ちいいコースだよ♡ ぎゅって握ってるから、ぜんぶ踏んでもらお？' } },
  sexyBunny: { thighBunny: {
    join: 'せんぱいのショー、特等席で見せてあげるね♡ ……太ももで、お席に押さえておくから',
    last: 'ほら、せんぱいのクライマックスだよ〜♡ 目、そらしちゃだめ' } },
  traineeSuccubus: { bustOnee: {
    join: 'あらあら、実習中？ お姉さんが、見本のお手伝いをしてあげる♡ ……ほら、この子、上手になったでしょう？',
    last: 'さあ、最後の実習よ。お姉さんがうしろから抱っこしていてあげるから……この子に、ぜんぶ教えてあげて♡' } },
  hipThief: { hipOnee: {
    join: '……あの子のお尻、私が仕込んだのよ。逃げ道は、私のお尻でふさいでおくわ',
    last: '最後まで、あの子のお尻で反省なさい。……私の弟子、悪くないでしょう？' } }
};

/** 加勢する子の候補：主役と仲がよく、そばにいて、自分のイベントの最中でない子 */
function evFriendNear(c, e) {
  const A = c.B.eventAssist;
  const ids = Object.keys(EVENT_FRIENDS[e.speciesId] ?? {});
  const hero = c.exp.hero;
  return c.exp.units.find((u) => u.kind === 'enemy' && u !== e && u.hp > 0 && ids.includes(u.speciesId) && !u.decoyOf && !evRunning(u) && !u.hthHaming
    && cheb(u, hero) <= A.dist) ?? null;
}

/** 2 回目の始まり：仲のいい子が、駆け寄って加勢する（一度だけ振る） */
export function evAssist(c, e) {
  if (e.evAssist !== undefined && e.evAssist !== null) return e.evAssist;
  const A = c.B.eventAssist;
  const f = evFriendNear(c, e);
  if (!f || Math.random() >= A.chance) { e.evAssist = false; return false; }
  const L = EVENT_FRIENDS[e.speciesId][f.speciesId];
  const hero = c.exp.hero;
  if (cheb(f, hero) > 1 || c.bindReachOk?.(f) === false) {   // 2026-12-12：隣でも、高台の上と下なら寄り直す
    const p = c.exp.freeNear(hero.tx, hero.ty);
    if (p) {
      const from = c.body(f);
      f.moveTo(p.x, p.y);
      const to = c.body(f);
      c.fx({ type: 'flow', from: { x: from.x, y: from.y - 20 }, to: { x: to.x, y: to.y - 20 }, shapes: ['heart', 'dot'], colors: [c.theme(f).main, '#ffd6ec'], count: 14, size: [4, 8], life: 0.45, glow: true });
    }
  }
  f.setDir?.(hero.tx - f.tx, hero.ty - f.ty);
  f.assisting = e.id;
  f.lured = true;
  e.evAssist = { friend: f.id, mul: A.mul, dens: A.densMul };
  const fh = c.head(f);
  c.fx({ type: 'callout', delay: 0.2, x: fh.x, y: fh.y - 40, text: `${f.name}が加勢！`, color: c.theme(f).main, size: 22, wobble: 0.1, life: 1.8 });
  c.fx({ type: 'burst', delay: 0.2, x: fh.x, y: fh.y, shapes: ['heart', 'star'], colors: [c.theme(f).main, c.theme(e).main, '#ffffff'], count: 18, speed: [60, 180], size: [4, 8], life: 0.9, glow: true });
  c.emit('se', { id: 'bindJoin', tx: f.tx, ty: f.ty, gain: 0.9 });
  sayLater(c, f, 0.35, L.join);
  c.emit('log', 'girlNote', { text: `${f.name}が、${e.name}に加勢してきた……！（吸われる量のエスカレート ×${A.mul}）` });
  return e.evAssist;
}

/** 最後の回：加勢した子の、もう一言 */
export function evAssistLast(c, e) {
  const a = e.evAssist;
  const f = a ? c.exp.units.find((u) => u.id === a.friend && u.hp > 0) : null;
  if (!f || a.lastSaid) return;
  a.lastSaid = true;
  const L = EVENT_FRIENDS[e.speciesId]?.[f.speciesId];
  if (L?.last) sayLater(c, f, 0.4, L.last);
}

/** 加勢した子が、まだ押さえ役か（主役のイベントが続いているあいだ）。終わったら、ふつうに戻す */
export function evAssistHolding(c, f) {
  if (f.assisting == null) return false;
  const host = c.exp.units.find((u) => u.id === f.assisting && u.hp > 0);
  if (host && (evRunning(host) || host.hthHaming)) return true;
  f.assisting = null;
  return false;
}

/** エスカレートの演出：吸う量の倍率と、ピンクの波・ハート（回を追うほど大きく） */
export function escalateFx(c, e, n, f) {
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const shown = f >= 10 ? Math.round(f) : Math.round(f * 10) / 10;
  c.fx({ type: 'callout', delay: 0.35, x: hb.x, y: c.head(hero).y - 160, text: `吸われる量 ×${shown}♡`, color: '#ff3d8b', size: 22 + 3 * n, wobble: 0.1, life: 1.8 });
  c.fx({ type: 'wash', delay: 0.3, color: '#ff5fa2', alpha: Math.min(0.5, 0.18 + 0.08 * n), mode: 'edge', life: 1.2, inSec: 0.1 });
  c.fx({ type: 'swirl', delay: 0.3, x: hb.x, y: hb.y - 20, shapes: ['heart'], colors: ['#ff5fa2', '#ff3d8b', '#ffffff'], count: 10 + 6 * n, r0: 140, r1: 12, turns: 1, life: 0.9, size: [4, 8], glow: true });
  c.emit('se', { id: 'heartBurst', delay: 0.3, gain: 0.6 + 0.15 * n });
  c.emit('log', 'girlNote', { text: `責めが、どんどん激しくなる……（吸われる量 ×${shown}）` });
}

export { sayLater, pick };
