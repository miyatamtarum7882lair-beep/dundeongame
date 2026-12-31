// File: src/battle/girls/academy/hipSwayDancer.js
// #1 腰振りの舞姫（docs/academy/design.md 2-1）　お尻　こぼし型
//   看板「腰振り」：濃さの管の横で、お尻がゆらり、ゆらりと揺れる（swayTurns ターン）。管は振り子のように揺れて、
//     揺れの端にくるたび（1 ターンに 1 回）、とろみが雫になって振り出される（経験値の雫が、床へ。踏めば拾い戻せる）。
//     最後のターンは「決めの一振り」：大きく振って、ウェブのノードの雫も。
//   逃げ道：彼女から swayR マスより離れると、揺れが止まる。彼女を倒しても止まる
//   HUD の演出は ui/hipSwayFx.js（揺れるお尻のシルエット・振り子の管・飛ぶ雫）
import { say, busy, waver, colorOf, hud, spillNodes, face } from './common.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'hipSwayDancer';
const KEY = 'hipSway';

export const hipSwayMech = {
  key: KEY, girl: ID, name: '腰振り',
  status: (st) => ({ label: `腰振り（あと ${st.left}）`, detail: `${st.n} 回振った` }),
  /** 主人公のターンの終わり：揺れの端で、ひと振り */
  turn(st, girl) {
    if (busy(this)) return;
    const C = kitOf(this, ID);
    if (distTo(this, girl) > (C.swayR ?? 4)) { say(this, girl, 'away'); this.acaEnd(KEY, 'away'); return; }
    this.hipSwaySwing(girl, { final: st.left <= 1 });
    st.left -= 1;
    if (st.left <= 0) this.acaEnd(KEY, 'done');
    else hud(this, KEY, 'tick', { left: st.left });
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'away') { note(this, '腰振りが、止まった……（管の揺れも、おさまる）', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、腰振りが止まった`); }
    if (why === 'killed') log(this, `${st.name}が倒れて、腰振りが止まった`);
  },
  methods: {
    /** 腰振りが始まる（もう揺れていれば、のびる） */
    hipSwayStart(e, turns = kitOf(this, ID).swayTurns ?? 4) {
      const color = colorOf(this, e, '#f0b040');
      const cur = this.aca(KEY);
      if (cur && cur.by === e.id) { cur.left += turns; hud(this, KEY, 'on', { color, left: cur.left, extend: true }); return cur; }
      const st = this.acaStart(KEY, e, { left: turns, n: 0, side: 1 });
      face(this, e);
      hud(this, KEY, 'on', { color, left: turns });
      this.emit('se', { id: 'hipSway', gain: 0.9 });
      this.emit('se', { id: 'bangleJingle', delay: 0.15, gain: 0.7 });
      note(this, `腰振りの舞（${turns} ターン）……揺れるたびに、こぼれる`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'sway');
      log(this, `${e.name}が、濃さの管の横で腰を振りはじめた（${turns} ターン。揺れの端にくるたび、経験値の雫が床に振り出される。${kitOf(this, ID).swayR ?? 4} マスより離れれば止まる。雫は、踏めば拾い戻せる）`);
      return st;
    },

    /**
     * ひと振り：管が大きく揺れて、とろみが雫になって振り出される。final：決めの一振り（ノードの雫も）
     *   揺れていないときの ひと振り（腰の一振り・艶舞）は、その場かぎり（solo）
     */
    hipSwaySwing(e, { final = false, quiet = false } = {}) {
      if (!alive(this, e) || this.defeated) return { made: 0, nodes: 0 };
      const C = kitOf(this, ID);
      const st = this.aca(KEY);
      const color = colorOf(this, e, '#f0b040');
      const side = st ? (st.side = -st.side) : (Math.random() < 0.5 ? 1 : -1);
      const [lo, hi] = C.swayDrops ?? [1, 2];
      const n = final ? C.finalDrops ?? 2 : lo + Math.floor(Math.random() * (hi - lo + 1));
      face(this, e);
      hud(this, KEY, 'swing', { color, side, final, solo: !st, left: st?.left ?? 0 });
      this.emit('se', { id: 'hipSway', gain: final ? 1.0 : 0.8 });
      this.emit('se', { id: 'bangleJingle', delay: 0.1, gain: final ? 0.8 : 0.5 });
      const made = this.spillFrom(e, n, {
        label: final ? '決めの一振り……振り出された' : '腰振り……振り出された', noCallout: quiet,
        log: `${e.name}の腰振り：管が揺れて、経験値の雫が床に振り出された（踏めば拾い戻せる。女の子に拾われると、その子が育つ）`
      }) ?? 0;
      const nodes = final ? spillNodes(this, e, C.finalNodes ?? 1) : 0;
      if (st) st.n += 1;
      if (!quiet && Math.random() < (final ? 1 : 0.45)) say(this, e, final ? 'final' : 'swing');
      if (final && nodes) log(this, `決めの一振り：ウェブのノードも ${nodes} つ、床にこぼれた（拾われると、拠点まで戻らない）`);
      return { made, nodes };
    }
  }
};

export const hipSwayDancerKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'hdSway') this.hipSwayStart(e);
    if (pl.skillId === 'hdOnce') this.hipSwaySwing(e);
    if (pl.skillId === 'hdBig') {   // 艶舞：すぐ、ふた振り
      this.hipSwaySwing(e);
      this.later(0.55, () => { if (!this.defeated) this.hipSwaySwing(e, { quiet: true }); });
    }
  },
  /** 誘い：受けると、揺れがのびて（揺れていなければ始まって）、すぐ 1 回振る。断ると、腰をくいっと止めて、肩越しに笑う */
  choice(e, skillId, answer) {
    if (skillId !== 'hdAsk') return;
    const C = kitOf(this, ID);
    if (answer === 'accept' || answer === 'timeout') {
      this.hipSwayStart(e, this.aca(KEY) ? C.askTurns ?? 2 : (C.swayTurns ?? 4) + (C.askTurns ?? 2));
      this.later(0.5, () => { if (!this.defeated) this.hipSwaySwing(e); });
      log(this, `近くで見たいと、自分から（腰振り +${C.askTurns ?? 2} ターン・すぐ、ひと振り）`);
    } else if (answer === 'resist') {
      hud(this, KEY, 'pause', {});
      note(this, '腰が、くいっと止まる（肩越しに、笑っている）', '#f0b040', { size: 16 });
      waver(this, e);
    }
  },
  killed(e) {
    this.academyKilled?.(e);
  },
  weights(e, actions, dist) {
    const on = this.aca(KEY)?.by === e.id;
    const taken = Boolean(this.aca(KEY)) && !on;   // ほかの舞姫が、もう振っている
    for (const a of actions) {
      if (a.skillId === 'hdSway') a.weight = on || taken ? 0 : a.weight * (dist <= 3 ? 6 : 2);   // 揺れていなければ、まず腰振り
      if (a.skillId === 'hdOnce') a.weight *= on ? 0.6 : 1.4;
      if (a.skillId === 'hdAsk') a.weight *= on ? 1.8 : 0.8;
      if (a.skillId === 'hdBig') a.weight *= on ? 1.5 : 1;
    }
  }
};
