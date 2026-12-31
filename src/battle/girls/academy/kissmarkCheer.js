// File: src/battle/girls/academy/kissmarkCheer.js
// #7 キスマークの応援団長（docs/academy/design.md 2-6）　口・胸　経験値を絶頂なしで搾る型
//   看板「吸い口」：となりで（投げキッスなら 4 マスまで）、左下のオーブに、ちゅっ。桃色のキスマークが残る（2 つのオーブに markMax つまで。1 つのオーブに半分まで）。
//     キスマークは、毎ターン、唇がすぼまるように動いて、ちゅっ、ちゅっと吸う：
//       レベルのオーブの跡：経験値が少しずつ、彼女へ（1 つにつき、こぼれの 1 つぶん × suck）
//       ウェブのオーブの跡：nodeEvery ターンに 1 回、ノードが 1 つ、唇に吸い上げられて彼女へ
//     キスマークは fadeTurns ターンで薄れて消える
//   逃げ道：ターンで消える。彼女を倒すと、ぜんぶ消える
//   HUD の演出は ui/kissSuckFx.js（オーブの上のキスマーク・すぼまる唇・吸い上げられるハートと青いノード）
import { say, busy, waver, colorOf, hud, siphon, face } from './common.js';
import { turnOf, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';
import { ownedHeroNodes } from '../../spill/common.js';

const ID = 'kissmarkCheer';
const KEY = 'kissMark';
const count = (st, which) => st.marks.filter((m) => m.which === which).length;

export const kissMarkMech = {
  key: KEY, girl: ID, name: '吸い口',
  status: (st) => ({ label: `キスマーク ${st.marks.length}`, detail: `レベル ${count(st, 'level')}・ウェブ ${count(st, 'web')}` }),
  turn(st, girl) {
    const C = kitOf(this, ID);
    const turn = turnOf(this);
    // 薄れて消える
    for (const m of st.marks.filter((x) => turn - x.born >= (C.fadeTurns ?? 8))) {
      st.marks.splice(st.marks.indexOf(m), 1);
      hud(this, KEY, 'fade', { id: m.id });
    }
    if (!st.marks.length) { if (Math.random() < 0.6) say(this, girl, 'fade'); this.acaEnd(KEY, 'fade'); return; }
    if (busy(this)) return;
    this.kissMarkSuck(girl);
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'killed') { note(this, 'キスマークが、ぜんぶ消えた……', '#cfc4dc', { size: 15 }); log(this, `${st.name}が倒れて、オーブのキスマークは消えた`); }
    if (why === 'fade') log(this, 'オーブのキスマークが、薄れて消えた');
  },
  methods: {
    /**
     * オーブに、ちゅっ：キスマークが n つ残る。which：'level'・'web'（決めなければ、少ないほう。同じなら、レベル）
     *   いっぱいのときは、いちばん古い跡を、つけ直す（消えるまでのターンを、数え直す）
     */
    kissMarkAdd(e, n = 1, which = null) {
      if (!alive(this, e) || this.defeated) return 0;
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff5fa8');
      const max = C.markMax ?? 4;
      const per = Math.ceil(max / 2);
      let st = this.aca(KEY);
      if (st && st.by !== e.id) return 0;   // ほかの団長の跡が、もうある
      if (!st) {
        st = this.acaStart(KEY, e, { marks: [], seq: 0 });
        log(this, `${e.name}に、オーブへキスマークを付けられた（毎ターン、跡が吸う：レベルのオーブの跡は経験値を、ウェブのオーブの跡は ${C.nodeEvery ?? 4} ターンに 1 つノードを。${C.fadeTurns ?? 8} ターンで消える。彼女を倒せば、ぜんぶ消える）`);
      }
      face(this, e, 'attack');
      let made = 0;
      for (let i = 0; i < n; i++) {
        const turn = turnOf(this);
        let w = which;
        if (w && count(st, w) >= per) w = null;
        if (!w) {
          const lv = count(st, 'level');
          const wb = count(st, 'web');
          if (lv + wb >= max) {
            // いっぱい：いちばん古い跡を、つけ直す
            const old = st.marks.reduce((a, b) => (b.born < a.born ? b : a), st.marks[0]);
            old.born = turn;
            this.later(0.3 * i, () => { hud(this, KEY, 'kiss', { id: old.id, which: old.which, slot: old.slot, color, again: true }); this.emit('se', { id: 'vacuumKiss', gain: 0.7 }); });
            continue;
          }
          w = wb < lv ? 'web' : 'level';
        }
        const used = new Set(st.marks.filter((m) => m.which === w).map((m) => m.slot));
        let slot = 0;
        while (used.has(slot)) slot += 1;
        const m = { id: ++st.seq, which: w, slot, born: turn, webAt: turn };
        st.marks.push(m);
        made += 1;
        this.later(0.3 * i, () => {
          if (this.defeated) return;
          hud(this, KEY, 'kiss', { id: m.id, which: w, slot, color });
          this.emit('se', { id: 'vacuumKiss', gain: 0.85 });
        });
      }
      note(this, `ちゅっ♡ オーブに、吸い口（${st.marks.length}）`, color, { size: 18, dy: 104, life: 1.8 });
      if (Math.random() < 0.7) say(this, e, 'kiss');
      this.emit('persist');
      return made;
    },

    /** 跡が、ちゅっ、ちゅっと吸う（1 ターンぶん） */
    kissMarkSuck(e) {
      const st = this.aca(KEY);
      if (!st || !alive(this, e) || this.defeated) return { lost: 0, nodes: 0 };
      const C = kitOf(this, ID);
      const turn = turnOf(this);
      const lv = st.marks.filter((m) => m.which === 'level');
      const res = lv.length ? siphon(this, e, (C.suck ?? 0.2) * lv.length) : { lost: 0 };
      // ウェブのオーブの跡：nodeEvery ターンに 1 つ
      const took = [];
      for (const m of st.marks.filter((x) => x.which === 'web')) {
        if (turn - m.webAt < (C.nodeEvery ?? 4)) continue;
        m.webAt = turn;
        if (!ownedHeroNodes(this.p, this.save.currentRun).length) continue;
        if (this.absorbHeroNode?.(e, { talk: 0 })) took.push(m.id);
      }
      hud(this, KEY, 'suck', { ids: st.marks.map((m) => m.id), nodeIds: took, lost: res.lost ?? 0 });
      this.emit('se', { id: 'kissSuck', gain: Math.min(1, 0.45 + 0.12 * st.marks.length) });
      if (took.length) { say(this, e, 'node'); log(this, `ウェブのオーブのキスマークに、ノードを ${took.length} つ吸い上げられた（${e.name}へ）`); }
      else if (Math.random() < 0.3) say(this, e, 'suck');
      if (res.lost > 0) {
        const h = this.exp.hero;
        this.fx({ type: 'damage', x: this.body(h).x - 22, y: this.head(h).y - 6, text: `EXP -${res.lost}`, style: 'exp' });
      }
      return { lost: res.lost ?? 0, nodes: took.length };
    }
  }
};

export const kissmarkCheerKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'kcMark') this.kissMarkAdd(e, 1);
    if (pl.skillId === 'kcBig') this.kissMarkAdd(e, kitOf(this, ID).bigMarks ?? 2);   // キスの雨
  },
  /** 誘い：受けると、すぐキスマークが 2 つ。断ると、唇をとがらせて、ぷいっ */
  choice(e, skillId, answer) {
    if (skillId !== 'kcAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const n = kitOf(this, ID).askMarks ?? 2;
      this.kissMarkAdd(e, n);
      log(this, `ちゅーを、自分からねだった（キスマーク +${n}）`);
    } else if (answer === 'resist') {
      note(this, '唇をとがらせて、ぷいっ', '#ff5fa8', { size: 16 });
      waver(this, e);
    }
  },
  killed(e) {
    this.academyKilled?.(e);
  },
  weights(e, actions, dist) {
    const st = this.aca(KEY);
    const mine = st?.by === e.id;
    const n = mine ? st.marks.length : 0;
    const max = kitOf(this, ID).markMax ?? 4;
    for (const a of actions) {
      if (a.skillId === 'kcMark') a.weight = st && !mine ? 0 : a.weight * (n >= max ? 0.3 : dist <= 4 ? (n ? 3 : 6) : 1);   // 跡が無ければ、まず吸い口
      if (a.skillId === 'kcBig') a.weight *= n < max ? 1.5 : 0.8;
      if (a.skillId === 'kcAsk') a.weight *= n < max ? 1.5 : 0.6;
    }
  }
};
