// File: src/battle/girls/academy/candyBunny.js
// #9 飴玉うさぎの飼育委員（docs/academy/design.md 2-8）　口・胸　レベルを搾る型
//   看板「飴玉」：となりで、レベルのオーブを、くちびるの奥へ、はむっ、とふくむ（candyTurns ターン）。
//     ふくんでいるあいだ、ほっぺの中で、飴玉のように、ころ、ころと転がす：転がすたびに、レベルが溶ける（その場で彼女へ）。
//     オーブは、つやつやになって、少しずつ小さくなる（見た目だけ）。
//     時間がたつと、ちゅぽっ、と口から出す（オーブは、しばらく小さく・つやつや。smallTurns ターンで元の大きさ）。
//   逃げ道：彼女から leaveR マスより離れると、ちゅぽっと出す。彼女を倒すと、すぐ出す
//   レベルのオーブを、ほかの子が押さえているとき（谷間・お尻の下）は、ふくめない
//   HUD の演出は ui/candyFx.js（オーブをくわえたくちびる・ふくらむほっぺ・溶けて口へ消える「Lv」の光）
import { say, busy, waver, colorOf, hud, siphon, face, orbHeld } from './common.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'candyBunny';
const KEY = 'candy';

export const candyMech = {
  key: KEY, girl: ID, name: '飴玉',
  status: (st) => ({ label: `飴玉（あと ${st.left}）`, detail: `ころころ ${st.n} 回・レベル −${st.total}` }),
  turn(st, girl) {
    if (busy(this)) return;
    const C = kitOf(this, ID);
    if (distTo(this, girl) > (C.leaveR ?? 3)) { say(this, girl, 'away'); this.acaEnd(KEY, 'away'); return; }
    this.candyRoll(girl);
    if (this.aca(KEY) !== st) return;
    st.left -= 1;
    if (st.left <= 0) this.acaEnd(KEY, 'done');
  },
  end(st, why) {
    const C = kitOf(this, ID);
    const girl = this.acaUnit(st);
    const small = why === 'floor' ? 0 : C.smallTurns ?? 8;
    hud(this, KEY, 'off', { why, small });
    if (small) { this.acaLinger(KEY, small); this.emit('se', { id: 'candyPop', gain: 0.95 }); }
    if (why === 'done') { if (girl) say(this, girl, 'out'); log(this, `レベルのオーブが、${st.name}の口から、ちゅぽっと出された（飴玉で、レベル −${st.total}）`); }
    if (why === 'away') { note(this, 'オーブが、ちゅぽっと口から出た（彼女から、離れた）', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、オーブが口から出た（レベル −${st.total}）`); }
    if (why === 'killed') { note(this, 'オーブが、ぽろっと口からこぼれた', '#cfc4dc', { size: 15 }); log(this, `${st.name}が倒れて、オーブが口から出た`); }
  },
  methods: {
    /** レベルのオーブを、口にふくむ（もう ふくんでいれば、のびる） */
    candyStart(e, turns = kitOf(this, ID).candyTurns ?? 4) {
      if (!alive(this, e) || this.defeated) return null;
      const color = colorOf(this, e, '#ff8fc8');
      let st = this.aca(KEY);
      if (st && st.by !== e.id) return null;   // ほかの子の口に、もう入っている
      face(this, e);
      if (st) { st.left += turns; hud(this, KEY, 'in', { color, left: st.left, extend: true }); return st; }
      if (orbHeld(this, 'level', KEY)) { note(this, 'くちびるが、空をはむ（オーブは、ほかの子の所）', '#cfc4dc', { size: 15 }); return null; }
      st = this.acaStart(KEY, e, { left: turns, n: 0, total: 0, side: 1 });
      this.acaLingerClear(KEY);
      hud(this, KEY, 'in', { color, left: turns });
      this.emit('se', { id: 'candyIn', gain: 1.0 });
      note(this, `飴玉（${turns} ターン）……レベルのオーブが、口の中で転がされる`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'in');
      log(this, `${e.name}に、レベルのオーブを口にふくまれた（${turns} ターン。転がすたびに、レベルが溶けとられる。${kitOf(this, ID).leaveR ?? 3} マスより離れれば、口から出る）`);
      return st;
    },

    /** ころん：ほっぺの中で転がす。レベルが溶ける（その場で彼女へ）。溶けた段数を返す */
    candyRoll(e, { quiet = false } = {}) {
      const st = this.aca(KEY);
      if (!st || st.by !== e?.id || !alive(this, e) || this.defeated) return 0;
      const C = kitOf(this, ID);
      const res = siphon(this, e, C.roll ?? 0.8, { focus: true });
      const lost = res.levelsLost ?? 0;
      st.total += lost;
      st.n += 1;
      st.side = -st.side;
      hud(this, KEY, 'roll', { color: st.color, side: st.side, lost, left: st.left, n: st.n });
      this.emit('se', { id: 'candyRoll', gain: 0.85 });
      if (!quiet && Math.random() < 0.55) say(this, e, 'roll');
      log(this, `${e.name}の口の中で、レベルが溶けた（−${lost}）`);
      this.emit('persist');
      return lost;
    }
  }
};

export const candyBunnyKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'cbCandy') this.candyStart(e);
    if (pl.skillId === 'cbBig') {   // おくちの中：ふくんで（ふくんでいれば そのまま）、続けて転がす
      const st = this.aca(KEY) ?? this.candyStart(e);
      if (!st || st.by !== e.id) return;
      const n = kitOf(this, ID).bigRolls ?? 2;
      for (let i = 0; i < n; i++) this.later(0.4 + 0.5 * i, () => { if (!this.defeated && this.aca(KEY) === st) this.candyRoll(e, { quiet: i > 0 }); });
    }
  },
  /** 誘い：受けると、のびる（ふくんでいなければ、ふくむ）。断ると、名残惜しそうに、くちびるを指でなぞる */
  choice(e, skillId, answer) {
    if (skillId !== 'cbAsk') return;
    const C = kitOf(this, ID);
    if (answer === 'accept' || answer === 'timeout') {
      const had = Boolean(this.aca(KEY));
      const st = this.candyStart(e, had ? C.askTurns ?? 2 : C.candyTurns ?? 4);
      if (st) log(this, had ? `もうちょっとだけ、と自分から（飴玉 +${C.askTurns ?? 2} ターン）` : 'もうちょっとだけ、と自分から（レベルのオーブを、口にふくまれた）');
    } else if (answer === 'resist') {
      hud(this, KEY, 'tease', { color: colorOf(this, e, '#ff8fc8') });
      note(this, '名残惜しそうに、くちびるを指でなぞる', '#ff8fc8', { size: 16 });
      waver(this, e);
    }
  },
  killed(e) {
    this.academyKilled?.(e);
  },
  weights(e, actions, dist) {
    const st = this.aca(KEY);
    const mine = st?.by === e.id;
    const blocked = !st && orbHeld(this, 'level', KEY);
    for (const a of actions) {
      if (a.skillId === 'cbCandy') a.weight = st || blocked ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // ふくんでいなければ、まず飴玉
      if (a.skillId === 'cbBig') a.weight *= (st && !mine) || blocked ? 0 : mine ? 2 : 1;
      if (a.skillId === 'cbAsk') a.weight *= (st && !mine) || blocked ? 0.2 : mine ? 2 : 0.8;
    }
  }
};
