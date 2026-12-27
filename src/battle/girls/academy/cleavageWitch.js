// File: src/battle/girls/academy/cleavageWitch.js
// #6 谷間の魔女（docs/academy/design.md 2-5）　胸　濃くする型（2026-12-20：レベルのオーブを沈めて溶かす型から、管を谷間でこする型へ）
//   看板「谷間の夜」：左下の濃さの管が、彼女の胸の谷間に、とぷん、と沈められる（sinkTurns ターン。オーブには、さわらない）。
//     沈んでいるあいだ、毎ターン、谷間でむにゅっと締めつけられ、こすり上げられて、経験値が濃くなる（濃さ +rubDensity × levels[深さ]）。
//     ターンがたつほど深く沈む（3 段。deepEvery ターンごと）。深いほど、濃くなる。
//     終わると、ぷはっと、管が谷間から出る
//   逃げ道：彼女から見えない所にいると、管が谷間から出る。彼女を倒すと、すぐ出る
//   胸が、管の根もと（レベルのオーブの手前）をふさぐので、レベルのオーブを、ほかの子が押さえているときは、沈められない
//   HUD の演出は ui/cleavageFx.js（管を包む谷間・深さ・管をのぼるハート）
import { seen, say, busy, waver, colorOf, hud, face, orbHeld, rubMp } from './common.js';
import { kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'cleavageWitch';
const KEY = 'cleavage';
const MAX_DEPTH = 3;

export const cleavageMech = {
  key: KEY, girl: ID, name: '谷間の夜',
  status: (st) => ({ label: `谷間の夜（あと ${st.left}）`, detail: `深さ ${st.depth}` }),
  turn(st, girl) {
    if (busy(this)) return;
    if (!seen(this, girl)) { this.acaEnd(KEY, 'unseen'); return; }
    const C = kitOf(this, ID);
    // ターンがたつほど、深く
    st.n += 1;
    const want = Math.min(MAX_DEPTH, Math.max(st.depth, 1 + Math.floor((st.n - 1) / Math.max(1, C.deepEvery ?? 2)) + (st.push ?? 0)));
    if (want > st.depth) { st.depth = want; hud(this, KEY, 'deep', { depth: st.depth, color: st.color }); if (Math.random() < 0.6) say(this, girl, 'deep'); }
    this.cleavageSqueeze(girl);
    if (this.aca(KEY) !== st) return;
    st.left -= 1;
    if (st.left <= 0) this.acaEnd(KEY, 'done');
  },
  end(st, why) {
    const girl = this.acaUnit(st);
    hud(this, KEY, 'off', { why });
    if (why !== 'floor') this.emit('se', { id: 'cleavagePop', gain: 0.9 });
    if (why === 'done') { if (girl) say(this, girl, 'rise'); log(this, `濃さの管が、${st.name}の谷間から出た（谷間の夜で、濃さ +${Math.round(st.total)}）`); }
    if (why === 'unseen') { note(this, '管が、谷間から出た（彼女から、見えない）', '#cfc4dc', { size: 15 }); if (girl) say(this, girl, 'unseen'); log(this, `${st.name}から見えない所へ逃れて、管が谷間から出た`); }
    if (why === 'killed') { note(this, '管が、ぷはっと、谷間から出た', '#cfc4dc', { size: 15 }); log(this, `${st.name}が倒れて、管が谷間から出た`); }
  },
  methods: {
    /** 濃さの管が、谷間に沈む。depth：始めの深さ（1〜3）。もう沈んでいれば、その深さまで沈めて、ターンを数え直す */
    cleavageSink(e, depth = 1) {
      if (!alive(this, e) || this.defeated) return null;
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#b070ff');
      depth = Math.max(1, Math.min(MAX_DEPTH, depth));
      let st = this.aca(KEY);
      if (st && st.by !== e.id) return null;   // ほかの魔女の谷間に、もう沈んでいる
      if (!st && orbHeld(this, 'level', KEY)) return null;   // ほかの子が、管の根もと・レベルのオーブを押さえている（口の中・お尻の下・ほかの胸）
      face(this, e);
      if (st) {
        st.left = Math.max(st.left, C.sinkTurns ?? 5);
        if (depth > st.depth) { st.push = (st.push ?? 0) + (depth - st.depth); st.depth = depth; hud(this, KEY, 'deep', { depth, color }); this.emit('se', { id: 'cleavageSink', gain: 0.8 }); }
        return st;
      }
      st = this.acaStart(KEY, e, { left: C.sinkTurns ?? 5, depth, push: depth - 1, n: 0, total: 0 });
      hud(this, KEY, 'on', { color, depth, left: st.left });
      this.emit('se', { id: 'cleavageSink', gain: 1.0 });
      note(this, `谷間の夜（${st.left} ターン）……濃さの管が、谷間に沈む`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'sink');
      log(this, `${e.name}に、濃さの管を胸の谷間に沈められた（${st.left} ターン。毎ターン、谷間でこすられて、経験値が濃くなる。深く沈むほど、濃くなる。彼女から見えない所へ行けば、谷間から出る）`);
      return st;
    },

    /** 谷間で、むにゅっ、とこすり上げる：経験値が濃くなる。濃くなった量を返す */
    cleavageSqueeze(e) {
      const st = this.aca(KEY);
      if (!st || !alive(this, e) || this.defeated) return 0;
      const C = kitOf(this, ID);
      const k = (C.levels ?? [0.6, 1, 1.5])[st.depth - 1] ?? 1;
      const gain = this.addDensity((C.rubDensity ?? 8) * k, { noMpCut: true }) ?? 0;
      rubMp(this, C.rubMp ?? 2);   // こすられるたびに、我慢も少し減る（2026-12-23）
      st.total += gain;
      hud(this, KEY, 'squeeze', { depth: st.depth, gain, color: st.color, left: st.left });
      this.emit('se', { id: 'bustSqueeze', gain: 0.6 + 0.15 * st.depth });
      if (Math.random() < 0.5) say(this, e, 'squeeze');
      log(this, `${e.name}の谷間で、管をこすられて、経験値が濃くなった（濃さ +${Math.round(gain)}。深さ ${st.depth}）`);
      this.emit('persist');
      return gain;
    },

    /** もう一段、深く（夜の帳・誘い）。沈んでいなければ、その深さで沈める */
    cleavageDeeper(e, to = null) {
      const st = this.aca(KEY);
      if (!st) return this.cleavageSink(e, to ?? 2);
      if (st.by !== e.id) return null;
      const depth = Math.min(MAX_DEPTH, to ?? st.depth + 1);
      if (depth > st.depth) {
        st.push = (st.push ?? 0) + (depth - st.depth);
        st.depth = depth;
        hud(this, KEY, 'deep', { depth, color: st.color });
        this.emit('se', { id: 'cleavageSink', gain: 0.8 });
        say(this, e, 'deep');
      }
      return st;
    }
  }
};

export const cleavageWitchKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'cwSink') this.cleavageSink(e, 1);
    if (pl.skillId === 'cwBig') {   // 夜の帳：すぐ 1 段深く、ひと締め
      const st = this.cleavageDeeper(e);
      if (st) this.later(0.5, () => { if (!this.defeated && this.aca(KEY) === st) this.cleavageSqueeze(e); });
    }
  },
  /** 誘い：受けると、いちばん深くまで沈む。断ると、胸もとから指を離して「……残念」 */
  choice(e, skillId, answer) {
    if (skillId !== 'cwAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const st = this.cleavageDeeper(e, MAX_DEPTH);
      if (st) { note(this, 'いちばん奥まで、沈んだ……', colorOf(this, e, '#b070ff'), { size: 18 }); log(this, 'いちばん奥まで、自分から沈んだ（深さ 3：いちばん濃くなる）'); }
    } else if (answer === 'resist') {
      hud(this, KEY, 'tease', {});
      note(this, '胸もとから、指が離れる（「……残念」）', '#b070ff', { size: 16 });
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
      if (a.skillId === 'cwSink') a.weight = st ? 0 : a.weight * (dist <= 3 ? 6 : 2);   // 沈んでいなければ、まず沈める
      if (a.skillId === 'cwBig') a.weight *= mine && st.depth < MAX_DEPTH ? 2 : 1;
      if (a.skillId === 'cwAsk') a.weight *= mine && st.depth < MAX_DEPTH ? 2 : 0.8;
    }
  }
};
