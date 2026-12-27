// File: src/battle/girls/academy/stringSensei.js
// #19 糸引きの数学教師（docs/academy/design.md 2-18）　口・手　経験値を絶頂なしで搾る型
//   看板「糸引き」：となりで、素手になった指先で、濃さの管の先を、ちょんとつまむ（濃さ +slurpDensity）。
//     そのまま、ゆっくり指を離していくと、管の先から白いとろみが、糸を引いて長くのびる（stringEvery ターン）。
//     のびきった糸を、口もとへたぐり寄せて、ちゅるん、とすする（経験値が、その場で彼女へ。1 つぶんの slurp 倍。濃さが高いほど、糸が太くて多い）。
//     stringEvery ターンに 1 本。pullTurns ターンで、手袋をはめなおす。
//     「授業」：糸の長さ（cm）を、黒板に書きこむ（3 本目からは「前回より長い♡」）。
//   逃げ道：snapR マス離れると、糸がぷつんと切れて、管に戻る（のびていたぶんは、取られない）。彼女を倒すと、手袋をはめなおす
//   HUD の演出は ui/stringPullFx.js（管の先をつまむ指・長くのびる白い糸・すする口もと・黒板の数字）
import { say, busy, waver, colorOf, hud, siphon, face, densityMul } from './common.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'stringSensei';
const KEY = 'stringPull';
const WHITE = '#fff4fa';

/** 濃さで、糸が太くなる（×1.00 から） */
const fatOf = (c) => {
  const C = kitOf(c, ID);
  return 1 + Math.min(C.densityCap ?? 1.5, Math.max(0, densityMul(c) - 1) * (C.densityK ?? 0.5));
};

export const stringPullMech = {
  key: KEY, girl: ID, name: '糸引き',
  status: (st) => ({ label: `糸引き（あと ${Math.max(0, st.left)}）`, detail: `${st.n} 本${st.best > 0 ? `・いちばん長い ${st.best}cm` : ''}` }),
  turn(st, girl) {
    if (busy(this)) return;
    const C = kitOf(this, ID);
    if (distTo(this, girl) >= (C.snapR ?? 3)) { this.stringPullSnap(girl); return; }   // 離れた：糸が、ぷつん
    st.t += 1;
    const every = Math.max(1, C.stringEvery ?? 2);
    if (st.t >= every) this.stringPullSlurp(girl);
    else {
      hud(this, KEY, 'stretch', { color: st.color, k: st.t / every, fat: fatOf(this) });
      this.emit('se', { id: 'stringStretch', gain: 0.8 });
      if (Math.random() < 0.5) say(this, girl, 'stretch');
    }
    if (this.aca(KEY) !== st) return;
    st.left -= 1;
    if (st.left <= 0) { say(this, girl, 'glove'); this.acaEnd(KEY, 'done'); }
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'snap') log(this, `${st.name}から離れて、糸が切れた（のびていたぶんは、管に戻った。すすられたのは ${st.n} 本）`);
    if (why === 'killed') log(this, `${st.name}が倒れて、糸が切れた`);
    if (why === 'done') log(this, `${st.name}が、手袋をはめなおした（${st.n} 本・EXP −${st.total}${st.best > 0 ? `・いちばん長い糸 ${st.best}cm` : ''}）`);
  },
  methods: {
    /** つまむ：素手の指先が、管の先を、ちょん */
    stringPullStart(e) {
      if (!alive(this, e) || this.defeated) return null;
      const cur = this.aca(KEY);
      if (cur) return cur.by === e.id ? cur : null;
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff9fd0');
      face(this, e);
      const st = this.acaStart(KEY, e, { left: C.pullTurns ?? 8, t: 0, n: 0, best: 0, last: 0, total: 0 });
      this.addDensity(C.slurpDensity ?? 5, { noMpCut: true });
      hud(this, KEY, 'pinch', { color, left: st.left, fat: fatOf(this) });
      this.emit('se', { id: 'stringPinch', gain: 0.9 });
      this.emit('se', { id: 'stringStretch', delay: 0.3, gain: 0.7 });
      note(this, `糸引き……${C.stringEvery ?? 2} ターンに 1 本、のびきった糸を、すすられる`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'pinch');
      log(this, `${e.name}が、濃さの管の先をつまんだ（${C.stringEvery ?? 2} ターンで、糸がのびきる。のびきった糸は、すすられて、経験値が彼女へ。濃いほど、糸が太い。${st.left} ターンで手袋をはめなおす。${C.snapR ?? 3} マス離れれば、糸は切れて、管に戻る）`);
      return st;
    },

    /** のばす（技の回想）：1 ターンぶん、指を離していく */
    stringPullStretch(e) {
      const st = this.aca(KEY) ?? this.stringPullStart(e);
      if (!st || st.by !== e?.id) return false;
      const every = Math.max(1, kitOf(this, ID).stringEvery ?? 2);
      st.t = Math.min(every, st.t + 1);
      hud(this, KEY, 'stretch', { color: st.color, k: st.t / every, fat: fatOf(this) });
      this.emit('se', { id: 'stringStretch', gain: 0.8 });
      return true;
    },

    /** すする：のびきった糸を、ちゅるん。mul：太い糸。すすった経験値を返す */
    stringPullSlurp(e, { mul = 1 } = {}) {
      if (!alive(this, e) || this.defeated) return 0;
      const st = this.aca(KEY) ?? this.stringPullStart(e);
      if (!st || st.by !== e.id) return 0;
      const C = kitOf(this, ID);
      const fat = fatOf(this) * mul;
      const lost = siphon(this, e, (C.slurp ?? 0.5) * fat).lost ?? 0;
      // 糸の長さ（cm）：濃いほど・本数が進むほど、長い。3 本目からは、かならず前より長い
      let len = Math.round(12 + st.n * 3 + (fat - 1) * 14 + Math.random() * 4);
      const longer = st.n >= 2;
      if (longer && len <= st.last) len = st.last + 1 + Math.floor(Math.random() * 3);
      st.n += 1;
      st.t = 0;
      st.total += lost;
      st.last = len;
      st.best = Math.max(st.best, len);
      hud(this, KEY, 'slurp', { color: st.color, lost, len, n: st.n, longer, fat, thick: mul > 1 });
      this.emit('se', { id: 'stringStretch', gain: 0.6 });
      this.emit('se', { id: 'stringSlurp', delay: 0.35, gain: 0.95 });
      note(this, `${len}cm${longer ? '（前回より長い♡）' : ''}`, WHITE, { size: 18, delay: 0.5 });
      this.later(0.7, () => say(this, e, longer ? 'longer' : 'slurp'));
      log(this, `${e.name}が、${len}cm の糸を、ちゅるん、とすすった（EXP −${lost}${fat > 1.01 ? `・糸の太さ ×${fat.toFixed(2)}` : ''}${longer ? '・前回より長い' : ''}）`);
      this.emit('persist');
      return lost;
    },

    /** 切れる：糸が、ぷつんと切れて、管に戻る */
    stringPullSnap(e) {
      const st = this.aca(KEY);
      if (!st || (e && st.by !== e.id)) return false;
      hud(this, KEY, 'snap', { color: st.color, k: st.t / Math.max(1, kitOf(this, ID).stringEvery ?? 2) });
      this.emit('se', { id: 'stringPinch', gain: 0.7 });
      note(this, '糸が、ぷつんと切れて、管に戻った', '#cfc4dc', { size: 15 });
      if (alive(this, e)) say(this, e, 'snap');
      this.acaEnd(KEY, 'snap');
      return true;
    }
  }
};

export const stringSenseiKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'ssString') this.stringPullStart(e);
    if (pl.skillId === 'ssBig') this.stringPullSlurp(e);   // 特別授業：すぐ 1 本すする
  },
  /** 誘い：受けると、太い糸を 1 本すする。断ると、指先をくちびるにあてて、カウベルが、からん */
  choice(e, skillId, answer) {
    if (skillId !== 'ssAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const mul = kitOf(this, ID).askMul ?? 1.6;
      const lost = this.stringPullSlurp(e, { mul });
      if (lost > 0) log(this, `自分から、解いてみせた（太い糸を 1 本。×${mul}）`);
    } else if (answer === 'resist') {
      hud(this, KEY, 'shh', { color: colorOf(this, e, '#ff9fd0') });
      this.emit('se', { id: 'cowbell', gain: 0.8 });
      note(this, '指先をくちびるにあてて、カウベルが、からん', '#ff9fd0', { size: 16 });
      waver(this, e);
    }
  },
  killed(e) {
    this.academyKilled?.(e);
  },
  weights(e, actions, dist) {
    const st = this.aca(KEY);
    const mine = st?.by === e.id;
    for (const a of actions) {
      if (a.skillId === 'ssString') a.weight = st ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // つまんでいなければ、まず つまむ
      if (a.skillId === 'ssBig') a.weight *= st && !mine ? 0 : mine ? 2 : 1.2;
      if (a.skillId === 'ssAsk') a.weight *= st && !mine ? 0.3 : mine ? 1.8 : 0.8;
    }
  }
};
