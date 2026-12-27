// File: src/battle/girls/academy/heartHandsMaid.js
// #3 ハートのお手々のメイド（docs/academy/design.md 2-3）　胸・手　溜めて絶頂で収穫型
//   看板「ハートのお手々」：濃さの管の先を、ハートの形に合わせた両手が、器のように包んで待つ（handsTurns ターン）。
//     待っているあいだ、毎ターン、指さきで管の先を、ちょん、とつつく（濃さ +）。
//     そのあいだに果てたら：出たぶんを、手のひらでぜんぶ受け止める（吸われる量 ×catchMul。どこにいても、経験値も溶けたウェブも、ぜんぶ彼女へ）。
//     受け止めたら、手のひらを口もとへ運んで、こく、こく、と飲みほす。
//   逃げ道：handsTurns ターン果てずにいれば、手はほどける。彼女を倒しても、ほどける
//   拘束・シーンのあいだは、手は数えずに待つ（そこで果てれば、受け止める）
//   HUD の演出は ui/heartHandsFx.js（管の先を包むハートの両手・手のひらに溜まる白いとろみ・飲みほすときに傾く手）
import { say, busy, waver, colorOf, hud, face } from './common.js';
import { kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'heartHandsMaid';
const KEY = 'heartHands';

export const heartHandsMech = {
  key: KEY, girl: ID, name: 'ハートのお手々',
  status: (st) => ({ label: `ハートのお手々（あと ${st.left}）`, detail: `ちょん ${st.pokes} 回` }),
  /** 手の中で果てると、吸われる量が増える */
  climaxMul() {
    return kitOf(this, ID).catchMul ?? 1.4;
  },
  /** 出たぶんは、どこにいても、ぜんぶ彼女の手のひらへ（経験値も、溶けたウェブも） */
  harvester(st) {
    return this.acaUnit(st);
  },
  nodeTaker(st) {
    return this.acaUnit(st);
  },
  turn(st, girl) {
    if (busy(this)) return;   // 拘束・シーンのあいだは、手は待つ
    this.heartHandsPoke(girl);
    if (this.aca(KEY) !== st) return;
    st.left -= 1;
    if (st.left <= 0) { say(this, girl, 'undo'); this.acaEnd(KEY, 'done'); } else hud(this, KEY, 'tick', { left: st.left });
  },
  /** 果てた瞬間：手のひらで、ぜんぶ受け止める */
  climaxOpen(st) {
    const girl = this.acaUnit(st);
    st.caught = true;
    hud(this, KEY, 'catch', { color: st.color });
    this.emit('se', { id: 'handsCatch', gain: 1.0 });
    note(this, `ハートのお手々に、ぜんぶ受け止められた……（吸われる量 ×${kitOf(this, ID).catchMul ?? 1.4}）`, st.color, { size: 19, dy: 150, life: 2.4 });
    if (girl) this.later(0.6, () => say(this, girl, 'catch'));
    log(this, `ハートのお手々の中で果てた（吸われる量 ×${kitOf(this, ID).catchMul ?? 1.4}。出たぶんは、どこにいても、ぜんぶ${st.name}へ）`);
  },
  /** 果て終わった：手のひらを口もとへ運んで、飲みほす */
  climaxEnd(st) {
    const girl = this.acaUnit(st);
    if (girl) say(this, girl, 'drink');
    this.acaEnd(KEY, 'drink');
  },
  end(st, why) {
    if (why === 'drink') { hud(this, KEY, 'drink', { color: st.color }); this.emit('se', { id: 'handsGulp', gain: 0.9 }); }
    hud(this, KEY, 'off', { why });
    if (why === 'done') { note(this, 'ハートのお手々が、ほどけた（果てずに、しのいだ）', '#cfc4dc', { size: 15 }); log(this, `${st.name}のハートのお手々が、ほどけた（${st.pokes} 回つつかれた）`); }
    if (why === 'killed') { note(this, 'お手々が、ほどけて消えた', '#cfc4dc', { size: 15 }); log(this, `${st.name}が倒れて、ハートのお手々は消えた`); }
    if (why === 'drink') log(this, `${st.name}が、手のひらに受け止めたぶんを、こく、こく、と飲みほした`);
  },
  methods: {
    /** ハートの両手が、管の先を包む（もう包んでいれば、のびる） */
    heartHandsStart(e, turns = kitOf(this, ID).handsTurns ?? 6) {
      if (!alive(this, e) || this.defeated) return null;
      const color = colorOf(this, e, '#ff8fc0');
      const cur = this.aca(KEY);
      if (cur && cur.by !== e.id) return null;   // ほかのメイドの手が、もう包んでいる
      face(this, e);
      if (cur) { cur.left += turns; hud(this, KEY, 'on', { color, left: cur.left, extend: true }); return cur; }
      const st = this.acaStart(KEY, e, { left: turns, pokes: 0, caught: false });
      hud(this, KEY, 'on', { color, left: turns });
      this.emit('se', { id: 'handsCup', gain: 0.9 });
      note(this, `ハートのお手々（${turns} ターン）……この中で果てると、ぜんぶ受け止められる`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'hands');
      log(this, `${e.name}のハートの両手が、濃さの管の先を包んだ（${turns} ターン。毎ターン、つつかれて濃くなる。そのあいだに果てると、吸われる量 ×${kitOf(this, ID).catchMul ?? 1.4}・ぜんぶ彼女へ。果てずにいれば、ほどける）`);
      return st;
    },

    /** 指さきで、管の先を、ちょん（濃さ +）。上がった濃さを返す */
    heartHandsPoke(e, { quiet = false } = {}) {
      const st = this.aca(KEY);
      if (!st || st.by !== e?.id || !alive(this, e) || this.defeated) return 0;
      const C = kitOf(this, ID);
      const gain = this.addDensity(C.pokeDensity ?? 6, { noMpCut: true }) ?? 0;
      st.pokes += 1;
      hud(this, KEY, 'poke', { color: st.color, left: st.left });
      this.emit('se', { id: 'fingerPoke', gain: 0.8 });
      if (!quiet && Math.random() < 0.6) say(this, e, 'poke');
      return gain;
    }
  }
};

export const heartHandsMaidKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'hhHands') this.heartHandsStart(e);
    if (pl.skillId === 'hhBig') {   // お手々でご奉仕：手を出して（出ていれば そのまま）、続けて つつく
      const st = this.aca(KEY) ?? this.heartHandsStart(e);
      if (!st || st.by !== e.id) return;
      const n = kitOf(this, ID).bigPokes ?? 2;
      for (let i = 0; i < n; i++) this.later(0.3 + 0.35 * i, () => { if (!this.defeated && this.aca(KEY) === st) this.heartHandsPoke(e, { quiet: i > 0 }); });
    }
  },
  /** 誘い：受けると、手がのびて（出ていなければ、出して）、濃さが大きく上がる。断ると、ハートの手のまま、ちょっとしょんぼり */
  choice(e, skillId, answer) {
    if (skillId !== 'hhAsk') return;
    const C = kitOf(this, ID);
    if (answer === 'accept' || answer === 'timeout') {
      const st = this.heartHandsStart(e, this.aca(KEY) ? C.askTurns ?? 4 : (C.handsTurns ?? 6) + (C.askTurns ?? 4));
      if (!st) return;
      this.addDensity(C.askDensity ?? 20, { noMpCut: true });
      hud(this, KEY, 'poke', { color: st.color, left: st.left });
      note(this, 'お手々に出すと、自分から……（濃さが、大きく上がる）', colorOf(this, e, '#ff8fc0'), { size: 18 });
      log(this, `お手々に出すと、自分から（ハートのお手々 +${C.askTurns ?? 4} ターン・濃さが大きく上がった）`);
    } else if (answer === 'resist') {
      hud(this, KEY, 'sad', { color: colorOf(this, e, '#ff8fc0') });
      note(this, 'ハートの手のまま、ちょっと、しょんぼり', '#ff8fc0', { size: 16 });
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
      if (a.skillId === 'hhHands') a.weight = st ? 0 : a.weight * (dist <= 3 ? 6 : 2);   // 手が出ていなければ、まず手を出す
      if (a.skillId === 'hhBig') a.weight *= mine ? 2 : 1;
      if (a.skillId === 'hhAsk') a.weight *= mine ? 2 : 0.8;
    }
  }
};
