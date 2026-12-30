// File: src/battle/girls/academy/hipDropNurse.js
// #4 ヒップドロップの保健の先生（docs/academy/design.md 2-4）　胸・お尻　濃くする型（2026-12-20：オーブに座って雫をこぼす型から、管にこすりつける型へ）
//   看板「ヒップドロップ」：白いナース服のお尻が、上から、どすん、と落ちてきて、左下の濃さの管を、画面へ押しつける（オーブには、座らない）。
//     落ちた瞬間：管が、お尻に、むぎゅっと押しつけられて、経験値が濃くなる（濃さ +dropDensity）。
//     そのあと sitTurns ターン、お尻を管に押しつけたまま、ぐりぐりと、こすりつける（そのたびに、濃さ +grindDensity）。終わったら、立つ。
//     次のどすんまで dropEvery ターン。雫・ノードは、こぼれない。
//   逃げ道：予告のあいだに離れれば、空振り（床にしりもち。1 ターン動けない）。こすりつけられているあいだに leaveR マスより離れれば、抜ける
//   お尻が、管の根もと（2 つのオーブの手前）をふさぐ。オーブを、ほかの子が押さえているとき（谷間・口の中・足の指・ストッキング）は、居すわらずに、ぶつかるだけ（濃くはなる）
//   HUD の演出は ui/hipDropFx.js（落ちてくるお尻・押しつけられる管・こすりつけ・管をのぼるハート）
import { say, busy, waver, colorOf, hud, face, orbHeld } from './common.js';
import { turnOf, distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'hipDropNurse';
const KEY = 'hipDrop';

export const hipDropMech = {
  key: KEY, girl: ID, name: 'ヒップドロップ',
  status: (st) => ({ label: `ヒップドロップ（あと ${Math.max(0, st.left)}）`, detail: `ぐりぐり ${st.n} 回・濃さ +${Math.round(st.gain ?? 0)}` }),
  turn(st, girl) {
    if (busy(this)) return;
    const C = kitOf(this, ID);
    if (distTo(this, girl) > (C.leaveR ?? 1)) { say(this, girl, 'away'); this.acaEnd(KEY, 'away'); return; }
    if (st.left <= 0) { say(this, girl, 'off'); this.acaEnd(KEY, 'done'); return; }
    this.hipDropGrind(girl);
    st.left -= 1;
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'away') { note(this, 'お尻から、抜け出した', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、押しつけられたお尻から抜け出した`); }
    if (why === 'killed') log(this, `${st.name}が倒れて、お尻がどいた`);
    if (why === 'done') log(this, `${st.name}が、お尻を離した（ぐりぐり ${st.n} 回・濃さ +${Math.round(st.gain ?? 0)}）`);
  },
  methods: {
    /** どすん：お尻が落ちてきて、濃さの管を押しつける。経験値が濃くなる。{ gain, sat }（sat：そのまま、居すわった） */
    hipDropLand(e) {
      if (!alive(this, e) || this.defeated) return { gain: 0, sat: false };
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff8fc0');
      const cur = this.aca(KEY);
      if (cur && cur.by !== e.id) return { gain: 0, sat: false };   // ほかの先生が、もう押しつけている
      const free = !orbHeld(this, 'level', KEY) && !orbHeld(this, 'web', KEY);
      face(this, e, 'attack');
      e.hipDropAt = turnOf(this);
      let st = cur;
      if (st) st.left = Math.max(st.left, C.sitTurns ?? 2);   // 押しつけたまま、もう一回 はずむ
      else if (free) st = this.acaStart(KEY, e, { left: C.sitTurns ?? 2, n: 0, gain: 0 });
      hud(this, KEY, 'drop', { color, left: st?.left ?? 0, sit: Boolean(st), again: Boolean(cur) });
      this.emit('se', { id: 'hipDrop', gain: 1.0 });
      this.emit('se', { id: 'expSquish', delay: 0.5, gain: 0.8 });
      const gain = this.addDensity(C.dropDensity ?? 20, { noMpCut: true }) ?? 0;
      if (st) st.gain = (st.gain ?? 0) + gain;
      note(this, 'ヒップドロップ……押しつけられて、濃くなる', color, { size: 18 });
      say(this, e, 'drop');
      log(this, `${e.name}のヒップドロップ：濃さの管が、お尻に、むぎゅっと押しつけられて、経験値が濃くなった（濃さ +${Math.round(gain)}）`);
      if (st && !cur) log(this, `${e.name}が、お尻を、管に押しつけたまま、居すわった（${st.left} ターン。ぐりぐりと、こすりつけられるたびに、濃くなる。${C.leaveR ?? 1} マスより離れれば、抜け出せる）`);
      this.emit('persist');
      return { gain, sat: Boolean(st) };
    },

    /** ぐりぐり：お尻を、管にこすりつける。濃くなった量を返す */
    hipDropGrind(e) {
      const st = this.aca(KEY);
      if (!st || st.by !== e?.id || !alive(this, e) || this.defeated) return 0;
      const C = kitOf(this, ID);
      st.n += 1;
      const gain = this.addDensity(C.grindDensity ?? 8, { noMpCut: true }) ?? 0;
      st.gain = (st.gain ?? 0) + gain;
      hud(this, KEY, 'grind', { color: st.color, left: st.left, gain });
      this.emit('se', { id: 'expSquish', gain: 0.6 });
      if (Math.random() < 0.55) say(this, e, 'grind');
      log(this, `${e.name}が、お尻を、管に、ぐりぐりと、こすりつけた（濃さ +${Math.round(gain)}）`);
      return gain;
    },

    /** 空振り：予告のあいだに離れられた。床に、しりもち（1 ターン動けない） */
    hipDropMiss(e) {
      if (!alive(this, e)) return;
      e.hipDropAt = turnOf(this);
      e.stunTurns = Math.max(e.stunTurns ?? 0, 1);
      hud(this, KEY, 'miss', { color: colorOf(this, e, '#ff8fc0') });
      this.emit('se', { id: 'hipDrop', gain: 0.6 });
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 40, text: '空振り（しりもち）', color: '#b9a8c4', size: 20, life: 1.2 });
      say(this, e, 'miss');
      log(this, `${e.name}のヒップドロップは、空振り（離れてよけた。床にしりもちをついて、1 ターン動けない）`);
    }
  }
};

/** 次のどすんまで、まだ間がある */
const cooling = (c, e) => e.hipDropAt != null && turnOf(c) - e.hipDropAt < (kitOf(c, ID).dropEvery ?? 4);

export const hipDropNurseKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'hdnDrop' || pl.skillId === 'hdnBig') this.hipDropLand(e);
  },
  skillMiss(e, skillId) {
    if (skillId === 'hdnDrop') this.hipDropMiss(e);
  },
  /** 誘い：受けると、すぐヒップドロップ。断ると、腰に手をあてて、ちょっと残念そうに笑う */
  choice(e, skillId, answer) {
    if (skillId !== 'hdnAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const r = this.hipDropLand(e);
      if (r.gain || r.sat) log(this, 'お願いして、自分から、お尻へ（すぐ、ヒップドロップ）');
    } else if (answer === 'resist') {
      note(this, '腰に手をあてて、ちょっと残念そうに笑う', '#ff8fc0', { size: 16 });
      waver(this, e);
    }
  },
  killed(e) {
    this.academyKilled?.(e);
  },
  weights(e, actions, dist) {
    const st = this.aca(KEY);
    const wait = Boolean(st) || cooling(this, e);
    for (const a of actions) {
      if (a.skillId === 'hdnDrop') a.weight = wait ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // 間があいたら、まず どすん
      if (a.skillId === 'hdnBig') a.weight *= st && st.by !== e.id ? 0 : cooling(this, e) ? 0.4 : 1.4;
      if (a.skillId === 'hdnAsk') a.weight *= st ? 0.5 : 1.2;
    }
  }
};
