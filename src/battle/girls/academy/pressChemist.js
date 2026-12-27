// File: src/battle/girls/academy/pressChemist.js
// #11 のしかかりの化学部長（docs/academy/design.md 2-11）　胸　濃くする型（2026-12-20：オーブに乗せて雫を押し出す型から、管をこする型へ）
//   看板「乳圧」：ラテックスに包まれた大きな胸が、左下の濃さの管を、左右から包んで、こすり上げる（オーブには、乗せない）。
//     ターンごとに、1 段ずつ強くなる（stages 段）。段ごとに、管の中身が濃くなる（濃さ +pressDensity × 段）。
//     最後の段は、ぎゅうっと、しごききる（濃さ ×finalMul）。そのあと、ふっと持ち上がって離れる。次にはさむまで pressEvery ターン。
//   逃げ道：となり（leaveR マス）から離れると、持ち上がる。彼女を倒すと、どく
//   胸が、管の根もと（2 つのオーブの手前）をふさぐので、オーブを、ほかの子が押さえているときは、はさめない
//   HUD の演出は ui/bustPressFx.js（管を包む胸・こすり上げ・管をのぼるハート）
import { say, busy, waver, colorOf, hud, face, orbHeld, rubMp } from './common.js';
import { turnOf, distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'pressChemist';
const KEY = 'bustPress';

const free = (c) => !orbHeld(c, 'level', KEY) && !orbHeld(c, 'web', KEY);

export const bustPressMech = {
  key: KEY, girl: ID, name: '乳圧',
  status: (st) => ({ label: `乳圧 ${st.stage}/${st.max} 段`, detail: `濃さ +${Math.round(st.gain)}` }),
  turn(st, girl) {
    if (busy(this) || st.done) return;
    if (distTo(this, girl) > (kitOf(this, ID).leaveR ?? 1)) { say(this, girl, 'away'); this.acaEnd(KEY, 'away'); return; }
    this.bustPressAdd(girl, 1);
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'away') { note(this, '胸のあいだから、抜け出した', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、胸のあいだから抜け出した`); }
    if (why === 'killed') log(this, `${st.name}が倒れて、胸がどいた`);
    if (why === 'done') log(this, `${st.name}が、胸を持ち上げた（${st.stage} 段・濃さ +${Math.round(st.gain)}）`);
  },
  methods: {
    /** はさむ：濃さの管を、胸が、左右から包む（まだ、こすっていない） */
    bustPressStart(e) {
      if (!alive(this, e) || this.defeated) return null;
      const cur = this.aca(KEY);
      if (cur) return cur.by === e.id ? cur : null;
      if (!free(this)) return null;   // 管の根もとを、ほかの子がふさいでいる
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff5f8f');
      face(this, e, 'attack');
      e.pressAt = turnOf(this);
      const st = this.acaStart(KEY, e, { stage: 0, max: C.stages ?? 3, gain: 0, done: false });
      hud(this, KEY, 'on', { color, stage: 0, max: st.max });
      this.emit('se', { id: 'bustLand', gain: 1.0 });
      this.emit('se', { id: 'latexSqueak', delay: 0.3, gain: 0.7 });
      note(this, '乳圧……ターンごとに、強くこすられて、濃くなる', color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'press');
      log(this, `${e.name}の胸に、濃さの管をはさまれた（ターンごとに 1 段。段が進むほど、強くこすられて、経験値が濃くなる。${st.max} 段目は、しごききられる。${C.leaveR ?? 1} マスより離れれば、抜け出せる）`);
      return st;
    },

    /** こする：n 段。濃くなった量を返す */
    bustPressAdd(e, n = 1) {
      if (!alive(this, e) || this.defeated) return 0;
      const st = this.aca(KEY) ?? this.bustPressStart(e);
      if (!st || st.by !== e.id || st.done) return 0;
      const C = kitOf(this, ID);
      let total = 0;
      for (let i = 0; i < n && st.stage < st.max; i++) {
        st.stage += 1;
        const final = st.stage >= st.max;
        const gain = this.addDensity((C.pressDensity ?? 8) * st.stage * (final ? C.finalMul ?? 1.5 : 1), { noMpCut: true }) ?? 0;
        rubMp(this, C.pressMp ?? 2);   // こすられるたびに、我慢も少し減る（2026-12-23）
        total += gain;
        st.gain += gain;
        hud(this, KEY, 'stage', { color: st.color, stage: st.stage, max: st.max, final, gain });
        this.emit('se', { id: 'latexSqueak', delay: 0.25 * i, gain: 0.8 + 0.1 * st.stage });
        this.emit('se', { id: 'expSquish', delay: 0.1 + 0.25 * i, gain: 0.5 + 0.1 * st.stage });
        if (i === 0) note(this, final ? '最大荷重……しごききられた' : `乳圧 ${st.stage} 段……こすられて、濃くなる`, st.color, { size: 17 });
        log(this, `${e.name}の乳圧（${st.stage}/${st.max} 段）：胸のあいだで、管をこすり上げられて、経験値が濃くなった（濃さ +${Math.round(gain)}）`);
      }
      if (st.stage >= st.max) {
        st.done = true;
        e.pressAt = turnOf(this);
        say(this, e, 'final');
        this.later(1.3, () => { if (this.aca(KEY) === st) { say(this, e, 'lift'); this.acaEnd(KEY, 'done'); } });
      } else if (Math.random() < 0.7) say(this, e, 'stage');
      this.emit('persist');
      return total;
    }
  }
};

/** 次にはさむまで、まだ間がある */
const cooling = (c, e) => e.pressAt != null && turnOf(c) - e.pressAt < (kitOf(c, ID).pressEvery ?? 5);

export const pressChemistKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'pcPress') this.bustPressStart(e);
    if (pl.skillId === 'pcBig') this.bustPressAdd(e, kitOf(this, ID).bigStages ?? 2);   // 最大荷重：すぐ 2 段ぶん、こする
  },
  /** 誘い：受けると、すぐ 1 段、こすられる。断ると、胸から手を離して、マスクの奥で笑う */
  choice(e, skillId, answer) {
    if (skillId !== 'pcAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      if (this.bustPressAdd(e, 1) || this.aca(KEY)?.by === e.id) log(this, 'うなずいて、自分から、胸のあいだへ（すぐ 1 段）');
    } else if (answer === 'resist') {
      hud(this, KEY, 'tease', { color: colorOf(this, e, '#ff5f8f') });
      note(this, '胸から手を離して、マスクの奥で笑う', '#ff5f8f', { size: 16 });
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
      if (a.skillId === 'pcPress') a.weight = st || blocked || cooling(this, e) ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // 間があいたら、まず、はさむ
      if (a.skillId === 'pcBig') a.weight *= blocked || (st && !mine) ? 0 : mine ? 2 : cooling(this, e) ? 0.4 : 1.2;
      if (a.skillId === 'pcAsk') a.weight *= blocked || (st && !mine) ? 0.3 : mine ? 2 : 0.8;
    }
  }
};
