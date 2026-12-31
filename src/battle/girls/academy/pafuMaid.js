// File: src/battle/girls/academy/pafuMaid.js
// #12 ぱふぱふのメイド喫茶（docs/academy/design.md 2-12）　胸　溜めて絶頂で収穫型
//   看板「ぱふぱふ」：となりで、左下の 2 つのオーブに、大きな胸が交互に、ぱふっ、ぱふっと弾むように押しあてられる（1 ターンに perTurn 回。左右交互）。
//     ぱふっとされるたびに、オーブの中身が枝管へ押し出されて、濃さの管に溶けこむ：
//       濃さ +pafuDensity／果てたときの吸われる量 +pafuMul（mulCap まで）／nodeEvery 回に 1 つ、ウェブのノードが溶けこむ（nodeMax まで。combatDensity.climaxWebCount）。
//     続けるほど、リズムが速くなる。pafuTurns ターンで、やめる。
//   果てたとき：溶けこんだぶんは、ぜんぶ彼女へ（どこにいても）。そのあと、溶けこんだぶんは空になる。
//   逃げ道：となり（leaveR マス）から離れると、やめる。溶けこんだぶんは、keepTurns ターン残って、果てなければ、元に戻る。彼女を倒すと、すぐ戻る
//   オーブを、ほかの子が押さえているときは、始められない
//   HUD の演出は ui/pafuFx.js（左右のオーブに交互に弾む胸・沈むオーブ・枝管を流れる白と青）
import { say, busy, waver, colorOf, hud, face, orbHeld, rubMp } from './common.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';
import { ownedHeroNodes } from '../../spill/common.js';

const ID = 'pafuMaid';
const KEY = 'pafu';

const free = (c) => !orbHeld(c, 'level', KEY) && !orbHeld(c, 'web', KEY);
/** 果てたときの、吸われる量の倍率 */
const mulOf = (c, st) => 1 + Math.min(kitOf(c, ID).mulCap ?? 0.6, st.n * (kitOf(c, ID).pafuMul ?? 0.03));
/** リズムの速さ（1〜3） */
const speedOf = (st) => Math.min(3, 1 + Math.floor(st.n / 6));

export const pafuMech = {
  key: KEY, girl: ID, name: 'ぱふぱふ',
  status(st) {
    const mul = mulOf(this, st);
    return { label: st.active ? `ぱふぱふ（あと ${Math.max(0, st.left)}）` : `ぱふぱふの溶けこみ（あと ${Math.max(0, st.keep)}）`, detail: `${st.n} 回・絶頂 ×${mul.toFixed(2)}・ノード ${st.melt}` };
  },
  /** 絶頂で吸われるノードの上乗せ（combatDensity.climaxWebCount） */
  webMelt(st) {
    return st.melt;
  },
  climaxMul(st) {
    return mulOf(this, st);
  },
  nodeTaker(st) {
    return this.acaUnit(st);
  },
  harvester(st) {
    return this.acaUnit(st);
  },
  turn(st, girl) {
    const C = kitOf(this, ID);
    if (!st.active) {   // やめたあと：溶けこんだぶんは、しばらく残る
      st.keep -= 1;
      if (st.keep <= 0) { say(this, girl, 'fade'); this.acaEnd(KEY, 'fade'); }
      return;
    }
    if (busy(this)) return;
    if (distTo(this, girl) > (C.leaveR ?? 1)) { say(this, girl, 'away'); this.pafuStop(st, 'away'); return; }
    if (st.left <= 0) { say(this, girl, 'stop'); this.pafuStop(st, 'done'); return; }
    this.pafuMany(girl, C.perTurn ?? 2, { quiet: true });
    if (Math.random() < 0.5) say(this, girl, 'beat');
    st.left -= 1;
  },
  /** 果てた瞬間：溶けこんだぶんは、ぜんぶ彼女へ */
  climaxOpen(st) {
    const girl = this.acaUnit(st);
    hud(this, KEY, 'harvest', { color: st.color });
    this.emit('se', { id: 'pipeFlow', gain: 1.0 });
    note(this, `ぱふぱふで溶けたぶんが、ぜんぶ彼女へ……吸われる量 ×${mulOf(this, st).toFixed(2)}`, st.color, { size: 19, dy: 150, life: 2.4 });
    if (girl) this.later(0.6, () => say(this, girl, 'harvest'));
    log(this, `ぱふぱふで溶けこんだまま果てた（吸われる量 ×${mulOf(this, st).toFixed(2)}・溶けこんだノード ${st.melt}。ぜんぶ、${st.name}へ）`);
  },
  climaxEnd() {
    this.acaEnd(KEY, 'harvest');
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'fade') { note(this, '溶けこんだぶんが、オーブへ戻った', '#cfc4dc', { size: 15 }); log(this, `ぱふぱふで溶けこんだぶんが、元に戻った（${st.n} 回ぶん）`); }
    if (why === 'killed') { note(this, '溶けこんだぶんが、オーブへ戻った', '#cfc4dc', { size: 15 }); log(this, `${st.name}が倒れて、溶けこんだぶんは、元に戻った`); }
  },
  methods: {
    /** ぱふぱふを始める（やめたあとなら、続きから） */
    pafuStart(e, turns = kitOf(this, ID).pafuTurns ?? 8) {
      if (!alive(this, e) || this.defeated) return null;
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff9fd0');
      const cur = this.aca(KEY);
      if (cur && cur.by !== e.id) return null;   // ほかのメイドが、もう ぱふぱふしている
      if (cur?.active) return cur;
      if (!free(this)) return null;   // オーブを、ほかの子が押さえている
      face(this, e);
      const st = cur ?? this.acaStart(KEY, e, { left: turns, n: 0, melt: 0, active: true, keep: 0, side: 1 });
      st.active = true;
      st.left = turns;
      hud(this, KEY, 'on', { color, left: st.left, n: st.n, melt: st.melt, mul: mulOf(this, st), speed: speedOf(st) });
      note(this, `ぱふぱふ（${turns} ターン）……溶けこんだまま果てると、ぜんぶ彼女へ`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'pafu');
      log(this, `${e.name}のぱふぱふが始まった（${turns} ターン。1 ターンに ${C.perTurn ?? 2} 回、2 つのオーブに交互に。そのたびに濃くなって、果てたときの吸われる量が増える。${C.nodeEvery ?? 6} 回に 1 つ、ノードも溶けこむ。溶けこんだまま果てると、ぜんぶ彼女へ。${C.leaveR ?? 1} マスより離れれば、やめる）`);
      return st;
    },

    /** ぱふっ、1 回。which：'level'・'web'（無ければ、左右交互） */
    pafuOnce(e, { which = null } = {}) {
      const st = this.aca(KEY);
      if (!st || st.by !== e?.id || !alive(this, e) || this.defeated) return false;
      const C = kitOf(this, ID);
      const w = which === 'level' || which === 'web' ? which : st.side > 0 ? 'level' : 'web';
      st.side = w === 'level' ? -1 : 1;
      const speed0 = speedOf(st);
      st.n += 1;
      this.addDensity(C.pafuDensity ?? 3, { noMpCut: true });
      rubMp(this, C.pafuMp ?? 1);   // ぱふっ、のたびに、我慢も少し減る（2026-12-23）
      let node = false;
      if (st.n % Math.max(1, C.nodeEvery ?? 6) === 0 && st.melt < (C.nodeMax ?? 3) && ownedHeroNodes(this.p, this.save.currentRun).length > st.melt) { st.melt += 1; node = true; }
      hud(this, KEY, 'pafu', { color: st.color, which: w, n: st.n, melt: st.melt, node, mul: mulOf(this, st), speed: speedOf(st), left: st.left });
      this.emit('se', { id: 'pafu', gain: 0.9 });
      this.emit('se', { id: 'softSink', delay: 0.08, gain: 0.7 });
      if (node) {
        this.emit('se', { id: 'pipeFlow', delay: 0.2, gain: 0.8 });
        note(this, `ウェブのノードが、管に溶けこんだ（${st.melt}）`, '#8fd8ff', { size: 15, delay: 0.3 });
        log(this, `ぱふぱふ：ウェブのノードがひとつ、濃さの管に溶けこんだ（果てると、彼女へ。${st.melt}/${C.nodeMax ?? 3}）`);
      }
      if (speedOf(st) > speed0) {
        hud(this, KEY, 'fast', { color: st.color, speed: speedOf(st) });
        this.later(0.5, () => say(this, e, 'fast'));
      }
      return true;
    },

    /** 続けて n 回（始まっていなければ、始める） */
    pafuMany(e, n, { quiet = false } = {}) {
      const st = this.aca(KEY)?.active ? this.aca(KEY) : this.pafuStart(e);
      if (!st || st.by !== e?.id) return 0;
      const gap = 0.55 / speedOf(st) + 0.15;   // 2026-12-23：上下のテンポを落として、ドレイン感を出す
      for (let i = 0; i < n; i++) {
        if (i === 0) this.pafuOnce(e);
        else this.later(gap * i, () => { if (!this.defeated && this.aca(KEY) === st) this.pafuOnce(e); });
      }
      if (!quiet) log(this, `${e.name}のぱふぱふ：${n} 回（濃さが上がって、果てたときの吸われる量が増える）`);
      this.emit('persist');
      return n;
    },

    /** やめる：溶けこんだぶんは、keepTurns ターン残る */
    pafuStop(st, why = 'done') {
      if (!st || this.aca(KEY) !== st || !st.active) return;
      const C = kitOf(this, ID);
      st.active = false;
      st.keep = C.keepTurns ?? 8;
      hud(this, KEY, 'stop', { color: st.color, why, keep: st.keep, mul: mulOf(this, st), melt: st.melt });
      note(this, why === 'away' ? `ぱふぱふが、やんだ（溶けこんだぶんは、あと ${st.keep} ターン残る）` : `ぱふぱふ、おしまい（溶けこんだぶんは、あと ${st.keep} ターン残る）`, '#cfc4dc', { size: 15 });
      log(this, `${st.name}のぱふぱふが、やんだ（${st.n} 回。溶けこんだぶんは、あと ${st.keep} ターン残る。そのあいだに果てると、ぜんぶ彼女へ）`);
    }
  }
};

export const pafuMaidKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'paPafu') this.pafuStart(e);
    if (pl.skillId === 'paBig') this.pafuMany(e, kitOf(this, ID).bigPafu ?? 4);   // 特製ぱふぱふ：すぐ 4 回
  },
  /** 誘い：受けると、すぐ 4 回ぱふっ。断ると、胸を持ったまま「……ご主人さまの、けち」 */
  choice(e, skillId, answer) {
    if (skillId !== 'paAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const n = kitOf(this, ID).askPafu ?? 4;
      if (this.pafuMany(e, n, { quiet: true })) log(this, `おかわりを、自分からたのんだ（すぐ ${n} 回、ぱふぱふ）`);
    } else if (answer === 'resist') {
      hud(this, KEY, 'pout', { color: colorOf(this, e, '#ff9fd0') });
      note(this, '胸を持ったまま、ぷくっ、とふくれる', '#ff9fd0', { size: 16 });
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
      if (a.skillId === 'paPafu') a.weight = on || blocked || (st && !mine) ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // ぱふぱふしていなければ、まず始める
      if (a.skillId === 'paBig') a.weight *= blocked || (st && !mine) ? 0 : on ? 2 : 1.2;
      if (a.skillId === 'paAsk') a.weight *= blocked || (st && !mine) ? 0.3 : on ? 2 : 0.8;
    }
  }
};
