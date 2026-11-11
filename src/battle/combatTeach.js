// File: src/battle/combatTeach.js
// Combat のメソッド群：敵どうしの教え合いと、絶頂のあとのこすり合わせ。
//   ・追いつき：種族レベルや負け癖が、まわり（この階）の子より低い子は、伸びが速い（すぐ追いつく）
//   ・教える：種族レベル・負け癖が高い子（先輩）が、低い子（後輩）に、拘束中やこすり合わせの最中に教える。
//     後輩は種族レベルが伸び、その拘束では吸う量が上がり、負け癖も先輩に近づいていく
//   ・絶頂のあとのこすり合わせ：拘束していた子たちが、そのまま二人ずつこすり合わせて、
//     拘束で吸った経験値を分け合う（口移しのような演出つき）
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { raceLevelOf } from './enemyPerks.js';
import { apprenticeTaught } from './enemyTraits.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const TEACH_BIND = [
  'ここはね、こうやって吸うの♡ 見てて',
  'ほら、この人……ここが弱いの♡ 覚えて？',
  'もっとゆっくり……そう、上手♡',
  '焦らすのはね、こうやって……♡ ね？',
  '力を抜かせてから、一気に……♡ やってみて'
];
const LEARN_BIND = ['こ、こう……？♡', 'わぁ……すごい、いっぱい出てくる♡', 'おぼえた♡ ……つぎ、ひとりでやってみる', 'せんぱい、すごい……♡', 'ほんとだ……ここ、弱いんだ♡'];
const TEACH_RUB = ['こうやって、こすりつけるの♡', 'あの人はね、これに弱いんだよ♡', '負けさせ方、教えてあげる♡', 'わたしの真似して……♡ ほら'];
const LEARN_RUB = ['あ……わかってきた♡', 'こう？ ……こう？♡', 'せんぱいの、すごくあったかい……♡', 'もっと教えて……♡'];
const SHARE_LINES = [
  'ん……♡ さっき吸ったの、分けてあげる',
  'ちゅ……♡ 口移し、だよ',
  'あまい……♡ あの人の経験値、半分こ',
  'まだ温かい……♡ ほら、あなたにも',
  'こんなにいっぱい……♡ ふたりで、とろけちゃお'
];

export const teachMethods = {
  // 先輩度：種族レベル ＋ 負け癖（1段 = 種族レベル loseWeight ぶん）
  seniority(raceId) {
    const T = this.B.teach;
    return raceLevelOf(this.p, raceId) + T.loseWeight * (this.p.debuffs.loseHabit.byRace[raceId] ?? 0);
  },

  // この階にいる、ほかの子の先輩度のいちばん高いもの
  peerTop(raceId, key = 'seniority') {
    let top = -Infinity;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.speciesId === raceId) continue;
      const v = key === 'lose' ? (this.p.debuffs.loseHabit.byRace[u.speciesId] ?? 0) : raceLevelOf(this.p, u.speciesId);
      if (v > top) top = v;
    }
    return top;
  },

  // 追いつき：種族レベルが、まわりの子より低いほど伸びが速い
  teachCatchUpMul(raceId) {
    const T = this.B.teach;
    const top = this.peerTop(raceId, 'race');
    if (!Number.isFinite(top)) return 1;
    const gap = top - raceLevelOf(this.p, raceId);
    if (gap < T.minGap) return 1;
    return Math.min(T.catchUpMax, 1 + T.catchUpPer * gap);
  },

  // 負け癖が上がった（どこから上がっても）：まわりの子より低ければ、追いつくように、もう1段上がることがある
  teachOnLog(kind, params) {
    if (!(this.B.teach.loseCatchUpChance > 0)) return;   // 負け癖は、手を出した子だけが上がる（追いつきはしない）
    if (kind !== 'loseHabitUp' || this.teachCatching) return;
    const T = this.B.teach;
    const raceId = this.exp.units.find((u) => u.kind === 'enemy' && u.name === params?.name)?.speciesId
      ?? Object.entries(ENEMIES_BY_ID).find(([, d]) => d.name === params?.name)?.[0];
    if (!raceId) return;
    const byRace = this.p.debuffs.loseHabit.byRace;
    const mine = byRace[raceId] ?? 0;
    const top = this.peerTop(raceId, 'lose');
    if (!Number.isFinite(top) || mine >= top || mine >= this.B.habit.loseMax) return;
    if (Math.random() >= Math.min(1, T.loseCatchUpChance * (top - mine))) return;
    this.teachCatching = true;
    try {
      byRace[raceId] = mine + 1;
      this.emit('log', 'loseHabitCatchUp', { name: params.name, stage: mine + 1 });
    } finally {
      this.teachCatching = false;
    }
  },

  // 先輩と後輩の組（差がいちばん大きいもの）。差が minGap 未満なら null
  teachPairOf(units) {
    const T = this.B.teach;
    let best = null;
    for (const s of units) {
      for (const j of units) {
        if (s === j || s.speciesId === j.speciesId) continue;
        const gap = this.seniority(s.speciesId) - this.seniority(j.speciesId);
        if (gap >= T.minGap && (!best || gap > best.gap)) best = { senior: s, junior: j, gap };
      }
    }
    return best;
  },

  // 教えた結果：後輩の種族レベルが伸び、負け癖も先輩に近づく
  teachEffect(senior, junior, gap, pts, loseChance) {
    const T = this.B.teach;
    const k = Math.min(T.gapKMax, 1 + gap / T.gapKPer);
    this.raceGain(junior, pts * k);
    apprenticeTaught(this, junior, k);   // 見習いサキュバスは、教わるほど自信がつく
    const byRace = this.p.debuffs.loseHabit.byRace;
    const sj = byRace[junior.speciesId] ?? 0;
    if (loseChance > 0 && sj < (byRace[senior.speciesId] ?? 0) && sj < this.B.habit.loseMax && Math.random() < loseChance) {
      this.teachCatching = true;
      try {
        byRace[junior.speciesId] = sj + 1;
        this.emit('log', 'loseHabitTaught', { a: senior.name, b: junior.name, stage: sj + 1 });
      } finally {
        this.teachCatching = false;
      }
    }
    return k;
  },

  // 拘束中（boundUpdate から）：先輩が後輩に、吸い方を教える
  updateTeachBind(dtSec) {
    const T = this.B.teach;
    const bound = this.bound;
    if (!bound || bound.defeatShow || bound.binders.length < 2) return;
    if ((bound.teachN ?? 0) >= T.bindMaxPer) return;
    bound.teachT = (bound.teachT ?? T.bindFirstSec) - dtSec;
    if (bound.teachT > 0) return;
    bound.teachT = T.bindEverySec;
    const tp = this.teachPairOf(bound.binders.map((b) => b.unit));
    if (!tp) return;
    bound.teachN = (bound.teachN ?? 0) + 1;
    const { senior, junior, gap } = tp;
    const jb = bound.binders.find((b) => b.unit === junior);
    const k = this.teachEffect(senior, junior, gap, T.bindPts, T.bindLoseChance);
    if (jb) jb.taughtMul = Math.min(T.bindDrainCap, (jb.taughtMul ?? 1) + T.bindDrainUp * k);
    const ts = this.theme(senior);
    const tj = this.theme(junior);
    this.emit('boundSkillShow', { unit: senior, title: '教えてあげる♡', sub: `${junior.name}に、吸い方を`, color: ts.main, kind: 'edge' });
    this.later(0.5, () => {
      if (!this.bound) return;
      this.emit('boundSkillShow', { unit: junior, title: '教わっている♡', sub: `吸う量 ×${(jb?.taughtMul ?? 1).toFixed(2)}`, color: tj.main, kind: 'edge' });
    });
    this.fx({ type: 'flow', from: this.head(senior), to: this.head(junior), shapes: ['heart', 'star', 'heartLine'], colors: [ts.main, '#ffd36b', tj.main], count: 14, size: [4, 8], life: 0.9, glow: true });
    this.speak(senior, pick(TEACH_BIND));
    this.later(0.9, () => { if (this.exp.units.includes(junior)) this.speak(junior, pick(LEARN_BIND)); });
    this.emit('log', 'teachBind', { a: senior.name, b: junior.name });
    this.emit('se', { id: 'heartPop', gain: 0.6 });
  },

  // こすり合わせの最中（pairBond の rubPulse から）：先輩が後輩に、こすり付け方・負けさせ方を教える
  teachRub(pair) {
    const T = this.B.teach;
    const units = [pair.a, pair.b, ...(pair.extra ?? [])].filter((u) => this.exp.units.includes(u));
    const tp = this.teachPairOf(units);
    if (!tp || Math.random() >= T.rubChance) return false;
    const { senior, junior, gap } = tp;
    this.teachEffect(senior, junior, gap, T.rubPts, T.rubLoseChance);
    const ts = this.theme(senior);
    const tj = this.theme(junior);
    const hs = this.head(senior);
    const hj = this.head(junior);
    this.fx({ type: 'flow', from: hs, to: hj, shapes: ['heart', 'star'], colors: [ts.main, '#ffd36b'], count: 12, size: [4, 7], life: 0.9, glow: true });
    this.fx({ type: 'callout', x: (hs.x + hj.x) / 2, y: Math.max(hs.y, hj.y) + 150, text: `${senior.name}が、${junior.name}に教えている……♡`, color: '#ffd36b', size: 16, life: 1.8, rise: 8 });
    this.speak(senior, pick(TEACH_RUB));
    this.later(0.9, () => { if (this.exp.units.includes(junior)) this.speak(junior, pick(LEARN_RUB)); });
    this.emit('log', 'teachRub', { a: senior.name, b: junior.name });
    return true;
  },

  // ---- 絶頂のあとの、こすり合わせ ----
  // 拘束していた子たちが、二人ずつ組になってこすり合わせ、吸った経験値を分け合う。組になった子を返す
  startAfterRub(bound) {
    const A = this.B.afterRub;
    if (!A?.enabled || !bound) return [];
    const units = bound.binders.map((b) => b.unit).filter((u) => this.exp.units.includes(u) && u.hp > 0 && !u.bonding);
    if (units.length < 2) return [];
    const taken = bound.taken ?? new Map();
    const used = [];
    const rest = [...units];
    while (rest.length >= 2) {
      const a = rest.shift();
      // いちばん近い子と組む
      rest.sort((x, y) => chebyshev(x.tx, x.ty, a.tx, a.ty) - chebyshev(y.tx, y.ty, a.tx, a.ty));
      const b = rest[0];
      if (chebyshev(a.tx, a.ty, b.tx, b.ty) > A.maxDist) continue;
      rest.shift();
      // 寄り添う：隣り合うまで、お互いに歩み寄る
      for (let i = 0; i < 4 && chebyshev(a.tx, a.ty, b.tx, b.ty) > 1; i++) {
        if (!this.bonds.stepCloser(i % 2 ? a : b, i % 2 ? b : a, true)) this.bonds.stepCloser(i % 2 ? b : a, i % 2 ? a : b, true);
      }
      const pair = this.bonds.start(a, b, { afterglow: true, extraSec: A.sec - this.B.pairBond.durationSec });
      pair.afterShare = { a: Math.max(A.minShare, taken.get(a) ?? 0), b: Math.max(A.minShare, taken.get(b) ?? 0), given: 0, n: 0 };
      used.push(a, b);
      this.later(A.firstShareSec, () => { if (this.bonds.active.includes(pair)) this.afterRubShare(pair); });
    }
    if (used.length) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(this.exp.hero).y - 140, text: '絶頂の余韻で……吸った経験値を、分け合いはじめた♡', color: '#ffd36b', size: 22, life: 2.4, wobble: 0.06 });
      this.emit('log', 'afterRubStart', { names: used.map((u) => u.name).join('・') });
    }
    return used;
  },

  // 分け合う1回（始まりと、こすり合わせの深まるたびに）
  afterRubShare(pair) {
    const A = this.B.afterRub;
    const S = pair.afterShare;
    if (!S || S.n >= A.shares) return;
    S.n += 1;
    const { a, b } = pair;
    const toA = S.b * A.shareRate;   // 相方が吸った分から
    const toB = S.a * A.shareRate;
    this.gainDrainExperience(a, toA, { shared: true });
    this.gainDrainExperience(b, toB, { shared: true });
    S.given += toA + toB;
    this.raceGain(a, A.racePts);
    this.raceGain(b, A.racePts);
    const ha = this.head(a);
    const hbb = this.head(b);
    const ta = this.theme(a);
    const tb = this.theme(b);
    const mid = { x: (ha.x + hbb.x) / 2, y: Math.min(ha.y, hbb.y) };
    // 口移し：金色の雫とハートが、二人のあいだを行き来する
    this.fx({ type: 'flow', from: ha, to: hbb, shapes: ['heart', 'dot', 'heartLine'], colors: ['#ffd36b', ta.main, '#fff3c4'], count: 16, size: [4, 8], life: 0.9, glow: true });
    this.fx({ type: 'flow', delay: 0.35, from: hbb, to: ha, shapes: ['heart', 'dot', 'heartLine'], colors: ['#ffd36b', tb.main, '#fff3c4'], count: 16, size: [4, 8], life: 0.9, glow: true });
    this.fx({ type: 'ring', delay: 0.5, x: mid.x, y: mid.y + 10, r: 70, color: '#ffd36b', width: 4, alpha: 0.8, life: 0.7 });
    this.fx({ type: 'hearts', delay: 0.5, x: mid.x, y: mid.y, count: 10, size: 1.0 });
    this.fx({ type: 'callout', delay: 0.6, x: mid.x, y: mid.y + 108, text: `経験値を分け合っている♡　EXP +${Math.round(toA + toB)}`, color: '#ffd36b', size: 20, life: 1.8, rise: 10, wobble: 0.06 });
    this.speak(S.n % 2 ? a : b, pick(SHARE_LINES));
    this.emit('se', { id: 'heartPop', gain: 0.8 });
    if (S.n === 1) this.emit('log', 'afterRubShare', { a: a.name, b: b.name });
  }
};
