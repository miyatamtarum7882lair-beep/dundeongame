// File: src/battle/girls/academy/flickRunner.js
// #20 でこぴんの陸上部（docs/academy/design.md 2-19）　手・口　こぼし型
//   看板「でこぴん」：となりで、左下のオーブを、指先で、ぴんっ、と弾く（1 ターンに 1 回。レベルとウェブを交互に）。
//     弾かれたオーブは、ぷるんと揺れて、弾かれた反対側から雫が飛ぶ（経験値の雫 flickDrops が、床へ。踏めば拾い戻せる）。
//     bigEvery 回目ごとに「本気のでこぴん」：大きく弾いて、雫 +1・ノードの雫も bigNodes。
//     弾くたびに、指のしなりが強くなる（3 段。段ごとに雫 +1）。flickMax 回で、指を振って、おしまい。
//   逃げ道：となりから離れると、届かない（waitTurns ターン離れたままなら、あきらめる）。雫は、自分で踏めば取り戻せる。彼女を倒すと、終わる
//   ほかの子が押さえているオーブ（谷間・口の中・足の指・ストッキング・お尻の下）は、弾かない（もう片方を弾く。両方なら、空振り）
//   HUD の演出は ui/flickFx.js（オーブのふちで引きしぼられる指・弾いた瞬間の小さな輪・ぷるんと揺れるオーブ・飛ぶ雫）
import { say, busy, waver, colorOf, hud, spillNodes, face, orbHeld } from './common.js';
import { turnOf, distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'flickRunner';
const KEY = 'flick';
const MAX_STAGE = 3;
const other = (which) => (which === 'level' ? 'web' : 'level');

export const flickMech = {
  key: KEY, girl: ID, name: 'でこぴん',
  status: (st) => ({ label: `でこぴん ${st.n}/${st.max}`, detail: `しなり ${st.stage}` }),
  turn(st, girl) {
    if (busy(this)) return;
    const C = kitOf(this, ID);
    if (distTo(this, girl) > 1) {
      st.idle += 1;
      if (st.idle > (C.waitTurns ?? 3)) { say(this, girl, 'away'); this.acaEnd(KEY, 'away'); } else if (st.idle === 1) hud(this, KEY, 'wait', { color: st.color });
      return;
    }
    st.idle = 0;
    this.flickOnce(girl);
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'done') { note(this, '指が、引っこんだ（弾き終えた）', '#cfc4dc', { size: 15 }); log(this, `${st.name}のでこぴんが終わった（${st.n} 回弾かれた）`); }
    if (why === 'away') { note(this, '指が、届かなくなった', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、でこぴんが止まった（${st.n} 回弾かれた）`); }
    if (why === 'killed') log(this, `${st.name}が倒れて、でこぴんは止まった`);
  },
  methods: {
    /** 指を引きしぼって、ねらう（すぐ、1 回弾く）。もう ねらっていれば、そのまま */
    flickStart(e) {
      if (!alive(this, e) || this.defeated) return null;
      const cur = this.aca(KEY);
      if (cur) return cur.by === e.id ? cur : null;   // ほかの子の指が、もう ねらっている
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff8fb8');
      const st = this.acaStart(KEY, e, { n: 0, max: C.flickMax ?? 6, stage: 1, which: 'level', idle: 0 });
      face(this, e, 'attack');
      hud(this, KEY, 'aim', { color, which: st.which, stage: 1, n: 0, max: st.max });
      this.emit('se', { id: 'flickDraw', gain: 0.8 });
      note(this, 'でこぴん……弾かれるたびに、こぼれる', color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'aim');
      log(this, `${e.name}が、オーブのふちで指を引きしぼった（となりにいるあいだ、1 ターンに 1 回弾かれて、経験値の雫が床に飛ぶ。${st.max} 回まで。となりから離れれば、届かない。雫は、踏めば拾い戻せる）`);
      this.flickOnce(e, { quiet: true });
      return this.aca(KEY) === st ? st : null;
    },

    /**
     * ぴんっ：オーブを弾く。弾かれた反対側から、雫が飛ぶ。big：本気のでこぴん（雫 +1・ノードの雫も）
     *   ねらっていないときの でこぴん（連続でこぴん・誘い）は、その場かぎり（solo）
     */
    flickOnce(e, { big = null, quiet = false } = {}) {
      if (!alive(this, e) || this.defeated) return { made: 0, nodes: 0 };
      const C = kitOf(this, ID);
      const st = this.aca(KEY)?.by === e.id ? this.aca(KEY) : null;
      const color = colorOf(this, e, '#ff8fb8');
      // どちらのオーブを弾くか：交互に。ほかの子が押さえているほうは、弾かない
      let which = st ? st.which : (Math.random() < 0.5 ? 'level' : 'web');
      if (orbHeld(this, which, KEY)) which = other(which);
      if (orbHeld(this, which, KEY)) { hud(this, KEY, 'whiff', { color }); return { made: 0, nodes: 0 }; }
      const stage = st?.stage ?? 1;
      const isBig = big ?? Boolean(st && (st.n + 1) % Math.max(1, C.bigEvery ?? 3) === 0);
      const [lo, hi] = C.flickDrops ?? [1, 2];
      const n = lo + Math.floor(Math.random() * (hi - lo + 1)) + (stage - 1) + (isBig ? 1 : 0);
      face(this, e, 'attack');
      hud(this, KEY, 'flick', { color, which, big: isBig, stage, solo: !st, n: (st?.n ?? 0) + 1, max: st?.max ?? 0 });
      this.emit('se', { id: 'flickSnap', gain: isBig ? 1.0 : 0.8 });
      this.emit('se', { id: 'orbWobble', delay: 0.06, gain: isBig ? 0.9 : 0.6 });
      const made = this.spillFrom(e, n, {
        label: isBig ? '本気のでこぴん……飛び散った' : 'でこぴん……こぼれた', noCallout: quiet,
        log: `${e.name}のでこぴん：${which === 'web' ? 'ウェブ' : 'レベル'}のオーブが弾かれて、経験値の雫が床に飛んだ（踏めば拾い戻せる。女の子に拾われると、その子が育つ）`
      }) ?? 0;
      const nodes = isBig ? spillNodes(this, e, C.bigNodes ?? 1) : 0;
      if (isBig && nodes) log(this, `本気のでこぴん：ウェブのノードも ${nodes} つ、床にこぼれた（拾われると、拠点まで戻らない）`);
      if (!quiet && Math.random() < (isBig ? 1 : 0.5)) say(this, e, isBig ? 'big' : 'flick');
      if (!st) return { made, nodes };
      st.n += 1;
      st.which = other(which);
      const want = Math.min(MAX_STAGE, 1 + Math.floor(st.n / Math.max(1, C.stageEvery ?? 2)));
      if (want > st.stage) { st.stage = want; note(this, `指のしなりが、強くなった（しなり ${want}）`, st.color, { size: 16, delay: 0.5 }); }
      if (st.n >= st.max) {
        e.flickDoneAt = turnOf(this);
        this.later(0.8, () => { if (this.aca(KEY) === st) { say(this, e, 'done'); this.acaEnd(KEY, 'done'); } });
        return { made, nodes };
      }
      // 次のオーブを、ねらい直す
      this.later(0.6, () => {
        if (this.defeated || this.aca(KEY) !== st) return;
        hud(this, KEY, 'aim', { color: st.color, which: st.which, stage: st.stage, n: st.n, max: st.max });
        this.emit('se', { id: 'flickDraw', gain: 0.5 });
      });
      return { made, nodes };
    }
  }
};

/** 弾き終えたあと、しばらくは弾かない */
const resting = (c, e) => e.flickDoneAt != null && turnOf(c) - e.flickDoneAt < 4;

export const flickRunnerKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'frFlick') this.flickStart(e);
    if (pl.skillId === 'frBig') {   // 連続でこぴん：続けて弾く（ねらっていれば、その回数に数える）
      const n = kitOf(this, ID).bigFlicks ?? 3;
      for (let i = 0; i < n; i++) this.later(0.1 + 0.4 * i, () => { if (!this.defeated && alive(this, e)) this.flickOnce(e, { quiet: i > 0 }); });
    }
  },
  /** 誘い：受けると、すぐ本気のでこぴん。断ると、指の輪をほどいて、舌をぺろっと出す */
  choice(e, skillId, answer) {
    if (skillId !== 'frAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const r = this.flickOnce(e, { big: true });
      if (r.made || r.nodes) log(this, 'もう一発と、自分から（本気のでこぴん）');
    } else if (answer === 'resist') {
      hud(this, KEY, 'open', { color: colorOf(this, e, '#ff8fb8') });
      note(this, '指の輪をほどいて、舌を、ぺろっと出す', '#ff8fb8', { size: 16 });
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
      if (a.skillId === 'frFlick') a.weight = st || resting(this, e) ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // ねらっていなければ、まず でこぴん
      if (a.skillId === 'frBig') a.weight *= resting(this, e) ? 0.4 : mine ? 1.6 : 1;
      if (a.skillId === 'frAsk') a.weight *= mine ? 1.8 : 0.9;
    }
  }
};
