// File: src/battle/girls/academy/toeGymnast.js
// #13 足指の新体操部（docs/academy/design.md 2-13）　足　ウェブを搾る型
//   看板「足指つまみ」：ウェブのオーブの上から、白いタイツの足がのびてきて、足の指でノードをひとつ、きゅっとつまむ。
//     つまんだノードを、pullTurns ターンかけて、とろっと糸を引きながら引っぱり出す。抜けきると、ノードは彼女のもの。
//     pickMax つまで（pullTurns × pickMax ターン）。
//   逃げ道：彼女から leaveR マスより離れると、つままれたノードは、ぷるんとオーブへ戻る。彼女を倒すと、足は引っこむ
//   HUD の演出は ui/toePickFx.js（上からのびる足・ひとつずつ動く指・つままれて糸を引くノード）
import { say, busy, waver, colorOf, hud, face, orbHeld } from './common.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';
import { ownedHeroNodes } from '../../spill/common.js';

const ID = 'toeGymnast';
const KEY = 'toePick';

export const toePickMech = {
  key: KEY, girl: ID, name: '足指つまみ',
  status: (st) => ({ label: `足指つまみ ${st.taken}/${st.max}`, detail: `引っぱり ${st.pull}/${st.pullTurns}` }),
  turn(st, girl) {
    if (busy(this)) return;
    const C = kitOf(this, ID);
    if (distTo(this, girl) > (C.leaveR ?? 3)) { say(this, girl, 'snap'); this.acaEnd(KEY, 'snap'); return; }
    st.pull += 1;
    if (st.pull >= st.pullTurns) { this.toePickTake(girl); return; }
    hud(this, KEY, 'pull', { k: st.pull / st.pullTurns, color: st.color });
    this.emit('se', { id: 'toePull', gain: 0.8 });
    if (Math.random() < 0.6) say(this, girl, 'pull');
  },
  end(st, why) {
    if (why === 'snap' || why === 'killed') { hud(this, KEY, 'snap', { why }); this.emit('se', { id: 'toePinch', gain: 0.5 }); }
    hud(this, KEY, 'off', { why });
    if (why === 'snap') { note(this, 'つままれたノードが、ぷるんとオーブへ戻った', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、つままれたノードはオーブへ戻った（抜かれたのは ${st.taken} つ）`); }
    if (why === 'killed') { note(this, '足が、すうっと引っこんだ', '#cfc4dc', { size: 15 }); log(this, `${st.name}が倒れて、足は引っこんだ（抜かれたのは ${st.taken} つ）`); }
    if (why === 'done') log(this, `足指つまみが終わった（抜かれたのは ${st.taken} つ。拠点で戻せる）`);
    if (why === 'empty') log(this, 'もう、つまめるノードが無い');
  },
  methods: {
    /** 足の指で、ノードをひとつ、つまむ（もう つまんでいれば、そのまま） */
    toePickStart(e) {
      if (!alive(this, e) || this.defeated) return null;
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff8fc8');
      let st = this.aca(KEY);
      if (st) return st.by === e.id ? st : null;   // ほかの子の足が、もう つまんでいる
      if (orbHeld(this, 'web', KEY)) return null;   // ほかの子が、ウェブのオーブを押さえている（ストッキングの中・お尻の下）
      if (!ownedHeroNodes(this.p, this.save.currentRun).length) { note(this, '足の指が、オーブの上で空をつかむ（つまめるノードが無い）', '#cfc4dc', { size: 15 }); return null; }
      st = this.acaStart(KEY, e, { taken: 0, max: C.pickMax ?? 3, pull: 0, pullTurns: Math.max(1, C.pullTurns ?? 2) });
      face(this, e, 'attack');
      hud(this, KEY, 'pinch', { color, taken: 0, max: st.max });
      this.emit('se', { id: 'toePinch', gain: 0.95 });
      note(this, '足の指に、ウェブのノードをつままれた……引っぱり出される', color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'pinch');
      log(this, `${e.name}の足の指に、ウェブのオーブのノードをつままれた（${st.pullTurns} ターンで 1 つ抜かれる。${st.max} つまで。${C.leaveR ?? 3} マスより離れれば、つままれたノードは戻る）`);
      this.emit('persist');
      return st;
    },

    /** つまんだノードが、抜ける（彼女のものに）。つまんでいなければ、つまんで、すぐ抜く */
    toePickTake(e) {
      if (!alive(this, e) || this.defeated) return false;
      const st = this.aca(KEY) ?? this.toePickStart(e);
      if (!st || st.by !== e.id) return false;
      if (!ownedHeroNodes(this.p, this.save.currentRun).length) { this.acaEnd(KEY, 'empty'); return false; }
      const ok = Boolean(this.absorbHeroNode?.(e, { talk: 0 }));
      if (ok) {
        st.taken += 1;
        hud(this, KEY, 'pluck', { taken: st.taken, max: st.max, color: st.color });
        this.emit('se', { id: 'toePluck', gain: 1.0 });
        say(this, e, 'pluck');
      }
      st.pull = 0;
      if (st.taken >= st.max) { this.acaEnd(KEY, 'done'); return ok; }
      if (!ownedHeroNodes(this.p, this.save.currentRun).length) { this.acaEnd(KEY, 'empty'); return ok; }
      // 次のノードを、つまみ直す
      this.later(0.7, () => {
        if (this.defeated || this.aca(KEY) !== st) return;
        hud(this, KEY, 'pinch', { color: st.color, taken: st.taken, max: st.max });
        this.emit('se', { id: 'toePinch', gain: 0.7 });
      });
      this.emit('persist');
      return ok;
    }
  }
};

export const toeGymnastKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'tgPick') this.toePickStart(e);
    if (pl.skillId === 'tgBig') this.toePickTake(e);   // 足技の演技：すぐ 1 つ抜き取る
  },
  /** 誘い：受けると、すぐ 1 つ抜き取る。断ると、足の指をひらひらさせて、そっぽを向く */
  choice(e, skillId, answer) {
    if (skillId !== 'tgAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      if (this.toePickTake(e)) log(this, 'じっとして、足の指に、自分からとってもらった（ノードを 1 つ）');
    } else if (answer === 'resist') {
      hud(this, KEY, 'wave', { color: colorOf(this, e, '#ff8fc8') });
      note(this, '足の指を、ひらひらさせて、そっぽを向く', '#ff8fc8', { size: 16 });
      waver(this, e);
    }
  },
  killed(e) {
    this.academyKilled?.(e);
  },
  weights(e, actions, dist) {
    const st = this.aca(KEY);
    const mine = st?.by === e.id;
    const has = ownedHeroNodes(this.p, this.save.currentRun).length > 0;
    for (const a of actions) {
      if (a.skillId === 'tgPick') a.weight = st || !has ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // つまんでいなければ、まず つまむ
      if (a.skillId === 'tgBig') a.weight *= !has ? 0.3 : mine ? 2 : 1.2;
      if (a.skillId === 'tgAsk') a.weight *= !has ? 0.3 : mine ? 2 : 0.8;
    }
  }
};
