// File: src/battle/girls/academy/thighClampAdventurer.js
// #21 太もも挟みの冒険部（名前は仮。docs/academy/design.md 2-21）　足　溜めて絶頂で収穫型
//   看板「太もも挟み」：となりで、左下の濃さの管（約 13cm）を、太ももが左右から、むにっとはさみこむ。
//     となりにいるあいだ、1 ターンに 1 回、太ももを「きゅっ」と締める（clampTurns ターン）：
//       締めるたびに、濃さ +clampDensity。stageEvery 回ごとに、締めつけが 1 段強くなる（stageMax 段。段ごとに、濃さ ×stageMul）。
//       締めるたびに、果てたときの上乗せ +clampMul（mulCap まで）。
//   果てたとき：太もものあいだで果てる。その絶頂で吸われた量の「上乗せのぶん」（×(倍率 − 1)）が、さらに吸われて、彼女へ（どこにいても）。そのあと、ひらく。
//   ほかの「はさむ」技との見分け：太ももの古文教師は、2 つのオーブをはさんで、ノードを押し出す。この子は、濃さの管を締めて、濃くする
//   逃げ道：leaveR マスより離れると、太ももをひらく（上がった濃さは、そのまま）。彼女を倒すと、ひらく。clampTurns ターンで、ひらく
//   HUD の演出は ui/thighClampFx.js（管を左右からはさむ太もも・黒い短パンのすそ・ニーハイの食いこみ・締まるたびに細くなる管・押し上がる液面・火照る色）
import { say, busy, waver, colorOf, hud, face } from './common.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'thighClampAdventurer';
const KEY = 'thighClamp';

/** 果てたときの上乗せの倍率（1 〜 1 + mulCap） */
const mulOf = (c, st) => 1 + Math.min(kitOf(c, ID).mulCap ?? 0.3, st.n * (kitOf(c, ID).clampMul ?? 0.04));

export const thighClampMech = {
  key: KEY, girl: ID, name: '太もも挟み',
  status(st) {
    return { label: `太もも挟み（あと ${Math.max(0, st.left)}）`, detail: `きゅっ ${st.n} 回・締め ${st.stage} 段・果てたら上乗せ ×${mulOf(this, st).toFixed(2)}` };
  },
  turn(st, girl) {
    const C = kitOf(this, ID);
    if (busy(this)) return;
    if (distTo(this, girl) > (C.leaveR ?? 1)) { say(this, girl, 'away'); this.acaEnd(KEY, 'away'); return; }
    if (st.left <= 0) { say(this, girl, 'open'); this.acaEnd(KEY, 'done'); return; }
    this.thighClampSqueeze(girl, { quiet: true });
    st.left -= 1;
  },
  /** 果てた瞬間：ここから吸われた量を、数えはじめる */
  climaxOpen(st) {
    const girl = this.acaUnit(st);
    st.lost0 = this.runStats?.().expLost ?? null;
    hud(this, KEY, 'harvest', { color: st.color, mul: mulOf(this, st) });
    this.emit('se', { id: 'thighSqueeze', gain: 1.0 });
    note(this, `太もものあいだで果てた……上乗せ ×${mulOf(this, st).toFixed(2)} は、彼女へ`, st.color, { size: 19, dy: 150, life: 2.4 });
    if (girl) this.later(0.6, () => say(this, girl, 'harvest'));
  },
  /** 果て終わった：上乗せのぶんを、彼女へ。そのあと、ひらく */
  climaxEnd(st) {
    const girl = this.acaUnit(st);
    const lost = st.lost0 == null ? 0 : Math.max(0, (this.runStats?.().expLost ?? 0) - st.lost0);
    const extra = Math.round(lost * (mulOf(this, st) - 1));
    if (girl && extra > 0 && !this.defeated) {
      const res = this.drainHeroExp(0, { exact: extra, quiet: true });
      if (res?.lost > 0) {
        this.gainDrainExperience?.(girl, res.units ?? res.lost);
        log(this, `太もものあいだで果てた（締めつけの上乗せ ×${mulOf(this, st).toFixed(2)}：EXP −${res.lost} が、${st.name}へ）`);
      }
    }
    this.acaEnd(KEY, 'harvest');
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'away') { note(this, '太もものあいだから、抜け出した（濃さは、そのまま）', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、太もものあいだから抜け出した（上がった濃さは、そのまま）`); }
    if (why === 'killed') log(this, `${st.name}が倒れて、太ももがひらいた`);
    if (why === 'done') log(this, `${st.name}が、太ももをひらいた（きゅっ ${st.n} 回・締め ${st.stage} 段。上がった濃さは、そのまま）`);
  },
  methods: {
    /** はさむ：濃さの管を、太ももが左右から */
    thighClampStart(e, turns = kitOf(this, ID).clampTurns ?? 8) {
      if (!alive(this, e) || this.defeated) return null;
      const cur = this.aca(KEY);
      if (cur) return cur.by === e.id ? cur : null;
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff8fb8');
      face(this, e);
      const st = this.acaStart(KEY, e, { left: turns, n: 0, stage: 1, lost0: null });
      hud(this, KEY, 'on', { color, left: st.left, n: 0, stage: 1, mul: 1 });
      this.emit('se', { id: 'thighClamp', gain: 0.95 });
      this.emit('se', { id: 'sockRub', delay: 0.2, gain: 0.7 });
      note(this, `太もも挟み（${turns} ターン）……締められるたびに、濃くなる`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'clamp');
      log(this, `${e.name}の太ももが、濃さの管を左右からはさんだ（${turns} ターン。となりにいるあいだ、1 ターンに 1 回締められて、濃くなる。${C.stageEvery ?? 3} 回ごとに、締めつけが強くなる。はさまれたまま果てると、上乗せ（最大 ×${(1 + (C.mulCap ?? 0.3)).toFixed(1)}）のぶんが、彼女へ。${C.leaveR ?? 1} マスより離れれば、抜け出せる）`);
      return st;
    },

    /** きゅっ：太ももを締める。上がった濃さを返す */
    thighClampSqueeze(e, { quiet = false } = {}) {
      if (!alive(this, e) || this.defeated) return 0;
      const st = this.aca(KEY) ?? this.thighClampStart(e);
      if (!st || st.by !== e.id) return 0;
      const C = kitOf(this, ID);
      st.n += 1;
      const stage0 = st.stage;
      st.stage = Math.min(C.stageMax ?? 3, Math.max(st.stage, 1 + Math.floor(st.n / Math.max(1, C.stageEvery ?? 3))));
      const up = st.stage > stage0;
      const gain = this.addDensity((C.clampDensity ?? 6) * (C.stageMul ?? 1.25) ** (st.stage - 1), { noMpCut: true }) ?? 0;
      hud(this, KEY, 'squeeze', { color: st.color, n: st.n, stage: st.stage, mul: mulOf(this, st), left: st.left, up });
      this.emit('se', { id: 'thighSqueeze', gain: 0.85 + 0.08 * st.stage });
      this.emit('se', { id: 'tubeSurge', delay: 0.12, gain: 0.8 });
      if (up) {
        this.emit('se', { id: 'sockRub', delay: 0.3, gain: 0.8 });
        note(this, `締めつけが、${st.stage} 段目に`, st.color, { size: 16, delay: 0.3 });
        this.later(0.5, () => say(this, e, 'tighter'));
      } else if (Math.random() < 0.55) say(this, e, st.n % 3 === 2 ? 'rub' : 'squeeze');
      if (!quiet) log(this, `${e.name}が、太ももを、きゅっ（${st.n} 回目・締め ${st.stage} 段）：濃さが上がった`);
      this.emit('persist');
      return gain;
    },

    /** 締めつけを、1 段強く（誘い・技の回想） */
    thighClampTighten(e) {
      const st = this.aca(KEY) ?? this.thighClampStart(e);
      if (!st || st.by !== e?.id) return null;
      const C = kitOf(this, ID);
      if (st.stage < (C.stageMax ?? 3)) {
        st.stage += 1;
        hud(this, KEY, 'tight', { color: st.color, stage: st.stage, n: st.n, mul: mulOf(this, st), left: st.left });
        this.emit('se', { id: 'sockRub', gain: 0.8 });
        note(this, `締めつけが、${st.stage} 段目に`, st.color, { size: 16 });
        say(this, e, 'tighter');
      }
      return st;
    }
  }
};

export const thighClampAdventurerKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'taClamp') this.thighClampStart(e);
    if (pl.skillId === 'taBig') {   // 締めつけ：すぐ 2 回締める
      const n = kitOf(this, ID).bigClamps ?? 2;
      for (let i = 0; i < n; i++) {
        if (i === 0) this.thighClampSqueeze(e);
        else this.later(0.55 * i, () => { if (alive(this, e) && !this.defeated) this.thighClampSqueeze(e, { quiet: true }); });
      }
    }
  },
  /** 誘い：受けると、すぐ 1 段強くして 2 回締める。断ると、マントをばさっと払って、ふっと笑う */
  choice(e, skillId, answer) {
    if (skillId !== 'taAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      if (!this.thighClampTighten(e)) return;
      const n = kitOf(this, ID).askClamps ?? 2;
      for (let i = 0; i < n; i++) this.later(0.5 + 0.55 * i, () => { if (alive(this, e) && !this.defeated) this.thighClampSqueeze(e, { quiet: true }); });
      log(this, `自分から、きつく締めてもらった（1 段強くして、${n} 回）`);
    } else if (answer === 'resist') {
      hud(this, KEY, 'tease', { color: colorOf(this, e, '#ff8fb8') });
      note(this, 'マントを、ばさっと払う', '#ff9fd0', { size: 16 });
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
      if (a.skillId === 'taClamp') a.weight = st ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // はさんでいなければ、まずはさむ
      if (a.skillId === 'taBig') a.weight *= st && !mine ? 0 : mine ? 2 : 1.2;
      if (a.skillId === 'taAsk') a.weight *= st && !mine ? 0.3 : mine ? 2 : 0.8;
    }
  }
};
