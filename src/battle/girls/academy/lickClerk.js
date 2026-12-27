// File: src/battle/girls/academy/lickClerk.js
// #8 舐めあげの購買部（docs/academy/design.md 2-7）　口・胸　経験値を絶頂なしで搾る型
//   看板「舐めあげ」：となりで、濃さの管を、いちばん下から上へ、長い舌で舐めあげる（lickEvery ターンに 1 回）。
//     舐めあげるたびに、中のとろみが舌に押されて上へ寄り、管の先からあふれる。あふれた雫を、舌が受けて舐めとる
//     （経験値が、その場で彼女へ。濃さが高いほど多い）。
//     舐めとった回数が増えるほど、舌が速く・長くなる（3 段。段ごとに、間隔が短く・量が多く）。
//     lickMax 回で、おなかいっぱい（舌をしまう）。
//   逃げ道：となりから離れると、舐められない（waitTurns ターン離れたままなら、あきらめる）。彼女を倒すと、終わる
//   HUD の演出は ui/lickUpFx.js（管を下から上へなぞる舌・先からあふれて舌にのる雫）
import { say, busy, waver, colorOf, hud, siphon, face, densityMul } from './common.js';
import { turnOf, distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'lickClerk';
const KEY = 'lickUp';
const MAX_STAGE = 3;

export const lickUpMech = {
  key: KEY, girl: ID, name: '舐めあげ',
  status: (st) => ({ label: `舐めあげ（速さ ${st.stage}）`, detail: `${st.licks} 回舐めた` }),
  turn(st, girl) {
    if (busy(this)) return;
    const C = kitOf(this, ID);
    if (distTo(this, girl) > 1) {
      st.idle += 1;
      if (st.idle > (C.waitTurns ?? 3)) { say(this, girl, 'away'); this.acaEnd(KEY, 'away'); } else if (st.idle === 1) hud(this, KEY, 'wait', { color: st.color });
      return;
    }
    st.idle = 0;
    const every = (C.lickEvery ?? [2, 2, 1])[st.stage - 1] ?? 1;
    if (turnOf(this) - st.lastAt >= every) this.lickUpLick(girl);
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'done') { note(this, '舌が、引っこんだ（おなかいっぱい）', '#cfc4dc', { size: 15 }); log(this, `${st.name}は、おなかいっぱい（${st.licks} 回舐めあげて、EXP −${st.total}）`); }
    if (why === 'away') { note(this, '舌が、届かなくなった', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、舐めあげが止まった（${st.licks} 回舐められた）`); }
    if (why === 'killed') log(this, `${st.name}が倒れて、舐めあげは止まった`);
  },
  methods: {
    /** 舐めあげが始まる（すぐ、ひと舐め）。もう始まっていれば、そのまま */
    lickUpStart(e) {
      if (!alive(this, e) || this.defeated) return null;
      const cur = this.aca(KEY);
      if (cur) return cur.by === e.id ? cur : null;   // ほかの子の舌が、もう舐めている
      const color = colorOf(this, e, '#ff6fb0');
      const st = this.acaStart(KEY, e, { stage: 1, licks: 0, lastAt: turnOf(this), idle: 0, total: 0 });
      face(this, e);
      hud(this, KEY, 'on', { color, stage: 1 });
      note(this, '舐めあげ……管の下から上へ。あふれたぶんを、舐めとられる', color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'lick');
      const C = kitOf(this, ID);
      log(this, `${e.name}が、濃さの管を下から舐めあげはじめた（となりにいるあいだ、${(C.lickEvery ?? [2])[0]} ターンに 1 回。あふれた経験値は、その場で彼女へ。濃いほど多い。となりから離れれば、舐められない）`);
      this.lickUpLick(e, { quiet: true });
      return this.aca(KEY) === st ? st : null;
    },

    /** ひと舐め：下から上へ。あふれた経験値を、舌が舐めとる。舐めとった経験値を返す */
    lickUpLick(e, { quiet = false } = {}) {
      if (!alive(this, e) || this.defeated) return 0;
      const st = this.aca(KEY);
      if (!st) return this.lickUpStart(e)?.total ?? 0;   // 始まっていなければ、始める（始めのひと舐めは、lickUpStart が済ませる）
      if (st.by !== e.id) return 0;
      const C = kitOf(this, ID);
      const stageMul = (C.stageMul ?? [1, 1.3, 1.6])[st.stage - 1] ?? 1;
      const dense = 1 + Math.min(C.densityCap ?? 1.5, Math.max(0, densityMul(this) - 1) * (C.densityK ?? 0.5));
      this.addDensity(C.lickDensity ?? 4, { noMpCut: true });
      const res = siphon(this, e, (C.lick ?? 0.3) * stageMul * dense);
      const lost = res.lost ?? 0;
      st.total += lost;
      st.licks += 1;
      st.lastAt = turnOf(this);
      face(this, e);
      hud(this, KEY, 'lick', { color: st.color, stage: st.stage, lost });
      this.emit('se', { id: 'lickUp', gain: 0.75 + 0.1 * st.stage });
      this.emit('se', { id: 'lickCatch', delay: 0.55 / st.stage + 0.25, gain: 0.8 });
      if (!quiet && Math.random() < 0.6) say(this, e, 'up');
      log(this, `${e.name}の舐めあげ：管の先からあふれた経験値を、舌で舐めとられた（EXP −${lost}）`);
      // 舐めるほど、舌が速く・長く
      const want = Math.min(MAX_STAGE, 1 + Math.floor(st.licks / Math.max(1, C.stageEvery ?? 2)));
      if (want > st.stage) {
        st.stage = want;
        hud(this, KEY, 'stage', { color: st.color, stage: want });
        note(this, `舌が、速くなった（速さ ${want}）`, st.color, { size: 16, delay: 0.5 });
        this.later(0.7, () => say(this, e, 'stage'));
      }
      if (st.licks >= (C.lickMax ?? 7)) { e.lickFullAt = turnOf(this); this.later(0.9, () => { if (this.aca(KEY) === st) { say(this, e, 'full'); this.acaEnd(KEY, 'done'); } }); }
      this.emit('persist');
      return lost;
    },

    /** 続けて n 回（味見の時間・誘い）。始まっていなければ、始めのひと舐めも 1 回に数える */
    lickUpMany(e, n) {
      let done = 0;
      let st = this.aca(KEY);
      if (!st) { st = this.lickUpStart(e); done = 1; }
      if (!st || st.by !== e.id) return;
      for (let i = done; i < n; i++) this.later(0.2 + 0.55 * i, () => { if (!this.defeated && this.aca(KEY) === st) this.lickUpLick(e, { quiet: i > 0 }); });
    }
  }
};

/** おなかいっぱいのあと、しばらくは舐めない */
const full = (c, e) => e.lickFullAt != null && turnOf(c) - e.lickFullAt < 5;

export const lickClerkKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'lcLick') this.lickUpStart(e);
    if (pl.skillId === 'lcBig') this.lickUpMany(e, kitOf(this, ID).bigLicks ?? 2);   // 味見の時間：続けて舐めあげる
  },
  /** 誘い：受けると、すぐ、続けて舐めあげる。断ると、舌を出したまま、首をかしげる */
  choice(e, skillId, answer) {
    if (skillId !== 'lcAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const n = kitOf(this, ID).askLicks ?? 2;
      this.lickUpMany(e, n);
      log(this, `舐めてほしいと、自分から（すぐ ${n} 回、舐めあげられる）`);
    } else if (answer === 'resist') {
      hud(this, KEY, 'tilt', { color: colorOf(this, e, '#ff6fb0') });
      note(this, '舌を出したまま、首をかしげる', '#ff6fb0', { size: 16 });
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
      if (a.skillId === 'lcLick') a.weight = st || full(this, e) ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // 舐めていなければ、まず舐めあげ
      if (a.skillId === 'lcBig') a.weight *= st && !mine ? 0 : full(this, e) ? 0.3 : mine ? 1.8 : 1;
      if (a.skillId === 'lcAsk') a.weight *= mine ? 1.8 : 0.8;
    }
  }
};
