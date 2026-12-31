// File: src/battle/girls/academy/thighSensei.js
// #16 太ももの古文教師（docs/academy/design.md 2-15）　足　ウェブを搾る型
//   看板「太ももではさむ」：左下の 2 つのオーブが、彼女の太もものあいだに、はさみこまれる（透けるタイツの太ももが左右から）。
//     となりにいるあいだ、pinchEvery ターンに 1 回、太ももを「きゅっ」と閉じる（pinchMax 回まで）：
//       2 つのオーブがむにゅっと寄せられてつぶれ、ウェブのオーブから、ノードがひとつ、太もものあいだへ押し出される（彼女のものに）。
//       レベルのオーブからは、経験値の雫がひとすじ、太ももを伝って流れる（その場で彼女へ。1 つぶんの trickle 倍）。
//     pinchMax 回で、ひざを開いて離す。
//   逃げ道：となり（leaveR マス）から離れると、ひざを開く。彼女を倒すと、ひざを開く
//   オーブを、ほかの子が押さえているときは、はさめない
//   HUD の演出は ui/thighPinchFx.js（左右からはさむ太もも・寄せられてつぶれるオーブ・押し出されるノード・伝う雫）
import { say, busy, waver, colorOf, hud, siphon, face, orbHeld } from './common.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';
import { ownedHeroNodes } from '../../spill/common.js';

const ID = 'thighSensei';
const KEY = 'thighPinch';

const free = (c) => !orbHeld(c, 'level', KEY) && !orbHeld(c, 'web', KEY);

export const thighPinchMech = {
  key: KEY, girl: ID, name: '太ももではさむ',
  status: (st) => ({ label: `太もも ${st.n}/${st.max}`, detail: `ノード ${st.nodes}` }),
  turn(st, girl) {
    if (busy(this) || st.done) return;
    const C = kitOf(this, ID);
    if (distTo(this, girl) > (C.leaveR ?? 1)) { say(this, girl, 'away'); this.acaEnd(KEY, 'away'); return; }
    st.wait += 1;
    if (st.wait >= (C.pinchEvery ?? 2)) this.thighPinchSqueeze(girl);
    else hud(this, KEY, 'hold', { color: st.color, k: st.wait / Math.max(1, C.pinchEvery ?? 2) });
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'away') { note(this, '太もものあいだから、抜け出した', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、太もものあいだから抜け出した`); }
    if (why === 'killed') log(this, `${st.name}が倒れて、ひざが開いた`);
    if (why === 'done') log(this, `${st.name}が、ひざを開いた（きゅっ ${st.n} 回・ノード ${st.nodes}）`);
  },
  methods: {
    /** はさむ：2 つのオーブを、太もものあいだに */
    thighPinchStart(e) {
      if (!alive(this, e) || this.defeated) return null;
      const cur = this.aca(KEY);
      if (cur) return cur.by === e.id ? cur : null;
      if (!free(this)) return null;   // オーブを、ほかの子が押さえている
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#e88fb0');
      face(this, e);
      const st = this.acaStart(KEY, e, { n: 0, max: C.pinchMax ?? 3, wait: 0, nodes: 0, done: false });
      hud(this, KEY, 'on', { color, n: 0, max: st.max });
      this.emit('se', { id: 'thighClamp', gain: 0.95 });
      this.emit('se', { id: 'tightsRub', delay: 0.2, gain: 0.7 });
      note(this, `太ももではさむ……${C.pinchEvery ?? 2} ターンに 1 回、きゅっ（${st.max} 回）`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'pinch');
      log(this, `${e.name}が、2 つのオーブを太もものあいだにはさんだ（${C.pinchEvery ?? 2} ターンに 1 回、きゅっ。そのたびに、ウェブのノードがひとつ彼女のものに・経験値がひとすじ彼女へ。${st.max} 回で開く。${C.leaveR ?? 1} マスより離れれば、抜け出せる）`);
      return st;
    },

    /** きゅっ：太ももを閉じる。{ node, lost } */
    thighPinchSqueeze(e) {
      if (!alive(this, e) || this.defeated) return { node: false, lost: 0 };
      const st = this.aca(KEY) ?? this.thighPinchStart(e);
      if (!st || st.by !== e.id || st.done) return { node: false, lost: 0 };
      const C = kitOf(this, ID);
      st.n += 1;
      st.wait = 0;
      const node = ownedHeroNodes(this.p, this.save.currentRun).length > 0 && Boolean(this.absorbHeroNode?.(e, { talk: 0 }));
      if (node) st.nodes += 1;
      const lost = siphon(this, e, C.trickle ?? 0.4).lost ?? 0;
      hud(this, KEY, 'squeeze', { color: st.color, n: st.n, max: st.max, node, lost });
      this.emit('se', { id: 'thighSqueeze', gain: 0.95 });
      this.emit('se', { id: 'orbSquish', delay: 0.08, gain: 0.7 });
      if (node) this.emit('se', { id: 'nodeOoze', delay: 0.3, gain: 0.85 });
      say(this, e, 'squeeze');
      log(this, `${e.name}が、太ももを、きゅっ（${st.n}/${st.max}）：${node ? 'ウェブのノードがひとつ、太もものあいだへ押し出された（彼女のものに）・' : ''}経験値がひとすじ、太ももを伝って彼女へ（EXP −${lost}）`);
      if (st.n >= st.max) {
        st.done = true;
        this.later(1.2, () => { if (this.aca(KEY) === st) { say(this, e, 'open'); this.acaEnd(KEY, 'done'); } });
      }
      this.emit('persist');
      return { node, lost };
    }
  }
};

export const thighSenseiKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'tsPinch') this.thighPinchStart(e);
    if (pl.skillId === 'tsBig') this.thighPinchSqueeze(e);   // 太ももの手習い：すぐ 1 回閉じる
  },
  /** 誘い：受けると、すぐ 1 回閉じて、もう 1 回ぶんのびる。断ると、ひざを少しだけ閉じて、くすっと笑う */
  choice(e, skillId, answer) {
    if (skillId !== 'tsAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const st0 = this.aca(KEY) ?? this.thighPinchStart(e);
      if (!st0 || st0.by !== e.id) return;
      const extra = kitOf(this, ID).askExtra ?? 1;
      if (!st0.done) st0.max += extra;
      this.thighPinchSqueeze(e);
      log(this, `はさんでほしいと、自分から（すぐ、きゅっ。もう ${extra} 回ぶん、のびる）`);
    } else if (answer === 'resist') {
      hud(this, KEY, 'tease', { color: colorOf(this, e, '#e88fb0') });
      note(this, 'ひざを少しだけ閉じて、くすっ、と笑う', '#e88fb0', { size: 16 });
      waver(this, e);
    }
  },
  killed(e) {
    this.academyKilled?.(e);
  },
  weights(e, actions, dist) {
    const st = this.aca(KEY);
    const mine = st?.by === e.id;
    const blocked = !st && !free(this);
    for (const a of actions) {
      if (a.skillId === 'tsPinch') a.weight = st || blocked ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // はさんでいなければ、まず はさむ
      if (a.skillId === 'tsBig') a.weight *= blocked || (st && (!mine || st.done)) ? 0 : mine ? 2 : 1.2;
      if (a.skillId === 'tsAsk') a.weight *= blocked || (st && !mine) ? 0.3 : mine && !st.done ? 2 : 0.8;
    }
  }
};
