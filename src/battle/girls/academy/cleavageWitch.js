// File: src/battle/girls/academy/cleavageWitch.js
// #6 谷間の魔女（docs/academy/design.md 2-5）　胸　レベルを搾る型
//   看板「谷間の夜」：レベルのオーブが、彼女の胸の谷間に、とぷん、と沈められる（sinkTurns ターン）。
//     沈んでいるあいだ、毎ターン、谷間でむにゅっと締めつけられて、レベルが少しずつ溶けとられる（その場で彼女へ）。
//     ターンがたつほど深く沈む（3 段。deepEvery ターンごと）。深いほど多く溶ける（levels[深さ]。こぼれの 1 つぶんの何倍か）。
//     終わると、ぷはっと浮かび上がる。オーブは、しばらく少し小さく見える（見た目だけ。smallTurns ターン）
//   逃げ道：彼女から見えない所にいると、オーブが浮かび上がる。彼女を倒すと、すぐ浮かぶ
//   HUD の演出は ui/cleavageFx.js（谷間・沈んでいくオーブ・谷間へ吸いこまれる「Lv」の光）
import { cfg, alive, seen, say, note, log, busy, waver, colorOf, hud, siphon, face, orbHeld } from './common.js';

const ID = 'cleavageWitch';
const KEY = 'cleavage';
const MAX_DEPTH = 3;

export const cleavageMech = {
  key: KEY, girl: ID, name: '谷間の夜',
  status: (st) => ({ label: `谷間の夜（あと ${st.left}）`, detail: `深さ ${st.depth}` }),
  turn(st, girl) {
    if (busy(this)) return;
    if (!seen(this, girl)) { this.acaEnd(KEY, 'unseen'); return; }
    const C = cfg(this, ID);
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
    const C = cfg(this, ID);
    const girl = this.acaUnit(st);
    hud(this, KEY, 'off', { why, small: why === 'floor' ? 0 : C.smallTurns ?? 8 });
    if (why !== 'floor') { this.acaLinger(KEY, C.smallTurns ?? 8); this.emit('se', { id: 'cleavagePop', gain: 0.9 }); }
    if (why === 'done') { if (girl) say(this, girl, 'rise'); log(this, `レベルのオーブが、${st.name}の谷間から浮かび上がった（谷間の夜で、レベル −${st.total}）`); }
    if (why === 'unseen') { note(this, 'オーブが、谷間から浮かび上がった（彼女から、見えない）', '#cfc4dc', { size: 15 }); if (girl) say(this, girl, 'unseen'); log(this, `${st.name}から見えない所へ逃れて、オーブが浮かび上がった`); }
    if (why === 'killed') { note(this, 'オーブが、ぷはっと浮かび上がった', '#cfc4dc', { size: 15 }); log(this, `${st.name}が倒れて、オーブが谷間から浮かび上がった`); }
  },
  methods: {
    /** レベルのオーブが、谷間に沈む。depth：始めの深さ（1〜3）。もう沈んでいれば、その深さまで沈めて、ターンを数え直す */
    cleavageSink(e, depth = 1) {
      if (!alive(this, e) || this.defeated) return null;
      const C = cfg(this, ID);
      const color = colorOf(this, e, '#b070ff');
      depth = Math.max(1, Math.min(MAX_DEPTH, depth));
      let st = this.aca(KEY);
      if (st && st.by !== e.id) return null;   // ほかの魔女の谷間に、もう沈んでいる
      if (!st && orbHeld(this, 'level', KEY)) return null;   // ほかの子が、レベルのオーブを押さえている（口の中・お尻の下）
      face(this, e);
      if (st) {
        st.left = Math.max(st.left, C.sinkTurns ?? 5);
        if (depth > st.depth) { st.push = (st.push ?? 0) + (depth - st.depth); st.depth = depth; hud(this, KEY, 'deep', { depth, color }); this.emit('se', { id: 'cleavageSink', gain: 0.8 }); }
        return st;
      }
      st = this.acaStart(KEY, e, { left: C.sinkTurns ?? 5, depth, push: depth - 1, n: 0, total: 0 });
      this.acaLingerClear(KEY);
      hud(this, KEY, 'on', { color, depth, left: st.left });
      this.emit('se', { id: 'cleavageSink', gain: 1.0 });
      note(this, `谷間の夜（${st.left} ターン）……レベルのオーブが、谷間に沈む`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'sink');
      log(this, `${e.name}に、レベルのオーブを胸の谷間に沈められた（${st.left} ターン。毎ターン、レベルが溶けとられる。深く沈むほど多い。彼女から見えない所へ行けば、浮かび上がる）`);
      return st;
    },

    /** 谷間で、むにゅっ：レベルが溶けとられる（その場で彼女へ）。溶けた段数を返す */
    cleavageSqueeze(e) {
      const st = this.aca(KEY);
      if (!st || !alive(this, e) || this.defeated) return 0;
      const C = cfg(this, ID);
      const k = (C.levels ?? [0.6, 1, 1.5])[st.depth - 1] ?? 1;
      const res = siphon(this, e, k, { focus: true });
      const lost = res.levelsLost ?? 0;
      st.total += lost;
      hud(this, KEY, 'squeeze', { depth: st.depth, lost, color: st.color, left: st.left });
      this.emit('se', { id: 'bustSqueeze', gain: 0.6 + 0.15 * st.depth });
      if (Math.random() < 0.5) say(this, e, 'squeeze');
      log(this, `${e.name}の谷間で、レベルが溶けた（−${lost}。深さ ${st.depth}）`);
      this.emit('persist');
      return lost;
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
      if (st) { note(this, 'いちばん奥まで、沈んだ……', colorOf(this, e, '#b070ff'), { size: 18 }); log(this, 'いちばん奥まで、自分から沈んだ（深さ 3：いちばん多く溶ける）'); }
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
