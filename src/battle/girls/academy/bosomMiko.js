// File: src/battle/girls/academy/bosomMiko.js
// #20 懐であたためる狐巫女（docs/academy/design.md 2-20）　胸　溜めて絶頂で収穫型
//   看板「懐のぬくもり」：となりで、左下のウェブのオーブを、巫女装束の懐（胸もと）へ、すぽっと抱き入れる。大きな胸が、両側からオーブを包む。
//     抱かれているあいだ（bosomTurns ターン）、オーブがあたためられて、ほんのり桃色にとろける：
//       meltEvery ターンに 1 つ、ウェブのノードが溶けて、枝管を通って濃さの管へ流れこむ（絶頂で吸われるノード +1。meltMax まで。combatDensity.climaxWebCount）。
//       懐の上で、小さなお守りのハートが、ぽっ、ぽっと灯る（溶けたノードの数）。**その場では、取られない**。
//   果てたとき：溶けこんだノードは、ぜんぶ彼女へ（どこにいても）。吸われる量 ×harvestMul。そのあと、懐から出る。
//   逃げ道：leaveR マスより離れると、懐から出る（溶けこんだぶんは、keepTurns ターン残って、果てなければ、元に戻る）。彼女を倒すと、すぐ戻る
//   ウェブのオーブを、ほかの子が押さえているときは、抱き入れられない
//   HUD の演出は ui/bosomFx.js（オーブを包む褐色の胸と、白い上衣のふち・とろけるオーブ・枝管を流れる青いノード・お守りのハート）
import { say, busy, waver, colorOf, hud, face, orbHeld } from './common.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';
import { ownedHeroNodes } from '../../spill/common.js';

const ID = 'bosomMiko';
const KEY = 'bosom';

const free = (c) => !orbHeld(c, 'web', KEY);
const mulOf = (c) => kitOf(c, ID).harvestMul ?? 1.2;

export const bosomMech = {
  key: KEY, girl: ID, name: '懐のぬくもり',
  status(st) {
    return { label: st.active ? `懐のぬくもり（あと ${Math.max(0, st.left)}）` : `ぬくもりの残り（あと ${Math.max(0, st.keep)}）`, detail: `溶けたノード ${st.melt}・絶頂 ×${mulOf(this).toFixed(2)}` };
  },
  /** 絶頂で吸われるノードの上乗せ（combatDensity.climaxWebCount） */
  webMelt(st) {
    return st.melt;
  },
  climaxMul() {
    return mulOf(this);
  },
  nodeTaker(st) {
    return st.melt > 0 ? this.acaUnit(st) : null;
  },
  turn(st, girl) {
    const C = kitOf(this, ID);
    if (!st.active) {   // 懐から出たあと：溶けこんだぶんは、しばらく残る
      st.keep -= 1;
      if (st.keep <= 0) { say(this, girl, 'fade'); this.acaEnd(KEY, 'fade'); return; }
      hud(this, KEY, 'keep', { keep: st.keep, melt: st.melt });
      return;
    }
    if (busy(this)) return;
    if (distTo(this, girl) > (C.leaveR ?? 3)) { say(this, girl, 'out'); this.bosomStop(st, 'away'); return; }
    if (st.left <= 0) { say(this, girl, 'stop'); this.bosomStop(st, 'done'); return; }
    st.t += 1;
    st.left -= 1;
    if (st.t % Math.max(1, C.meltEvery ?? 2) === 0 && this.bosomMelt(girl, 1) > 0) return;
    hud(this, KEY, 'warm', { color: st.color, left: st.left, melt: st.melt });
    if (Math.random() < 0.4) say(this, girl, 'warm');
  },
  /** 果てた瞬間：溶けこんだノードは、ぜんぶ彼女へ */
  climaxOpen(st) {
    const girl = this.acaUnit(st);
    hud(this, KEY, 'harvest', { color: st.color, melt: st.melt });
    this.emit('se', { id: 'omamoriBell', gain: 0.9 });
    this.emit('se', { id: 'pipeFlow', delay: 0.15, gain: 0.9 });
    note(this, st.melt > 0 ? `懐で溶けたノード ${st.melt} つが、ぜんぶ彼女へ……吸われる量 ×${mulOf(this).toFixed(2)}` : `懐のぬくもりの中で果てた……吸われる量 ×${mulOf(this).toFixed(2)}`, st.color, { size: 19, dy: 150, life: 2.4 });
    if (girl) this.later(0.6, () => say(this, girl, 'harvest'));
    log(this, `懐のぬくもりの中で果てた（吸われる量 ×${mulOf(this).toFixed(2)}・溶けこんだノード ${st.melt}。ノードは、ぜんぶ、${st.name}へ）`);
  },
  climaxEnd() {
    this.acaEnd(KEY, 'harvest');
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'fade') { note(this, '溶けたぶんが、ウェブのオーブへ戻った', '#cfc4dc', { size: 15 }); log(this, `懐のぬくもりで溶けたぶんが、元に戻った（ノード ${st.melt}）`); }
    if (why === 'killed') { note(this, '溶けたぶんが、ウェブのオーブへ戻った', '#cfc4dc', { size: 15 }); log(this, `${st.name}が倒れて、溶けたぶんは、元に戻った`); }
  },
  methods: {
    /** 懐に入れる（出たあとなら、もう一度。溶けたぶんは、つづきから） */
    bosomStart(e, turns = kitOf(this, ID).bosomTurns ?? 6) {
      if (!alive(this, e) || this.defeated) return null;
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff8fb0');
      const cur = this.aca(KEY);
      if (cur && cur.by !== e.id) return null;   // ほかの巫女が、もう抱いている
      if (cur?.active) return cur;
      if (!free(this)) return null;   // ウェブのオーブを、ほかの子が押さえている
      face(this, e);
      const st = cur ?? this.acaStart(KEY, e, { left: turns, t: 0, melt: 0, active: true, keep: 0 });
      st.active = true;
      st.left = turns;
      hud(this, KEY, 'on', { color, left: st.left, melt: st.melt, max: C.meltMax ?? 3 });
      this.emit('se', { id: 'bosomTuck', gain: 0.95 });
      note(this, `懐のぬくもり（${turns} ターン）……溶けたノードは、果てたときに、ぜんぶ彼女へ`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'bosom');
      log(this, `${e.name}が、ウェブのオーブを、懐に抱き入れた（${turns} ターン。${C.meltEvery ?? 2} ターンに 1 つ、ノードが溶けて、濃さの管へ流れこむ。${C.meltMax ?? 3} つまで。その場では取られないが、果てると、ぜんぶ彼女へ・吸われる量 ×${mulOf(this).toFixed(2)}。${C.leaveR ?? 3} マスより離れれば、懐から出る）`);
      return st;
    },

    /** ノードが、n つ溶ける（抱いていなければ、抱き入れてから）。溶けた数 */
    bosomMelt(e, n = 1) {
      if (!alive(this, e) || this.defeated) return 0;
      const st = this.aca(KEY)?.active ? this.aca(KEY) : this.bosomStart(e);
      if (!st || st.by !== e.id) return 0;
      const C = kitOf(this, ID);
      let made = 0;
      for (let i = 0; i < n; i++) {
        if (st.melt >= (C.meltMax ?? 3) || ownedHeroNodes(this.p, this.save.currentRun).length <= st.melt) break;
        st.melt += 1;
        made += 1;
      }
      if (!made) return 0;
      hud(this, KEY, 'melt', { color: st.color, melt: st.melt, max: C.meltMax ?? 3, made, left: st.left });
      this.emit('se', { id: 'bosomMelt', gain: 0.9 });
      this.emit('se', { id: 'omamoriBell', delay: 0.35, gain: 0.7 });
      note(this, `ウェブのノードが、懐で溶けた（${st.melt}）`, '#8fd8ff', { size: 15, delay: 0.3 });
      if (Math.random() < 0.7) say(this, e, 'melt');
      log(this, `懐のぬくもり：ウェブのノードが${made > 1 ? ` ${made} つ` : 'ひとつ'}、溶けて、濃さの管へ流れこんだ（果てると、彼女へ。${st.melt}/${C.meltMax ?? 3}）`);
      this.emit('persist');
      return made;
    },

    /** 懐から出る：溶けこんだぶんは、keepTurns ターン残る（溶けていなければ、そのまま終わる） */
    bosomStop(st, why = 'done') {
      if (!st || this.aca(KEY) !== st || !st.active) return;
      if (!(st.melt > 0)) { this.acaEnd(KEY, why); return; }
      const C = kitOf(this, ID);
      st.active = false;
      st.keep = C.keepTurns ?? 8;
      hud(this, KEY, 'stop', { color: st.color, why, keep: st.keep, melt: st.melt });
      this.emit('se', { id: 'bosomTuck', gain: 0.6 });
      note(this, `懐から、出た（溶けたぶんは、あと ${st.keep} ターン残る）`, '#cfc4dc', { size: 15 });
      log(this, `ウェブのオーブが、${st.name}の懐から出た（溶けたノード ${st.melt} つは、あと ${st.keep} ターン残る。そのあいだに果てると、ぜんぶ彼女へ）`);
    }
  }
};

export const bosomMikoKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'bmkBosom') this.bosomStart(e);
    if (pl.skillId === 'bmkBig') this.bosomMelt(e, kitOf(this, ID).bigMelt ?? 1);   // ありがたい抱擁：すぐ 1 つ溶かす
  },
  /** 誘い：受けると、すぐ 2 つ溶ける。断ると、胸もとを閉じて、目をそらす */
  choice(e, skillId, answer) {
    if (skillId !== 'bmkAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const n = kitOf(this, ID).askMelt ?? 2;
      if (this.bosomMelt(e, n)) log(this, `自分から、懐の奥へ入った（すぐ、ノードが ${n} つ溶ける）`);
    } else if (answer === 'resist') {
      hud(this, KEY, 'close', { color: colorOf(this, e, '#ff8fb0') });
      note(this, '胸もとを閉じて、目をそらす', '#ff9fd0', { size: 16 });
      waver(this, e);
    }
  },
  killed(e) {
    this.academyKilled?.(e);
  },
  weights(e, actions, dist) {
    const st = this.aca(KEY);
    const mine = st?.by === e.id;
    const on = Boolean(st?.active);
    const blocked = !on && !free(this);
    for (const a of actions) {
      if (a.skillId === 'bmkBosom') a.weight = on || blocked || (st && !mine) ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // 抱いていなければ、まず抱き入れる
      if (a.skillId === 'bmkBig') a.weight *= blocked || (st && !mine) ? 0 : on ? 2 : 1.2;
      if (a.skillId === 'bmkAsk') a.weight *= blocked || (st && !mine) ? 0.3 : on ? 2 : 0.8;
    }
  }
};
