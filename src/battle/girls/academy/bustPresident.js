// File: src/battle/girls/academy/bustPresident.js
// #9 胸の天秤の生徒会長【ボス】（docs/academy/design.md 2-9）　胸・手　濃くする型（重いほうを没収。2026-12-20：オーブを胸に乗せる型から、管を胸でこする型へ）
//   看板「胸の天秤」：見える所（scaleR マス）から、左下の濃さの管を、左右の胸のあいだに、はさむ（オーブには、さわらない。左の胸がレベル、右の胸がウェブの皿）。
//     重さ：レベル ＝ いまのレベル ÷ 冒険を始めたレベル／ウェブ ＝ いま持っているノード ÷ はさんだときに持っていたノード（冒険の始めのほうが多ければ、そちら）。
//     重いほうの胸が、ゆっくり下がる。seizeEvery ターンごとに「没収」：谷間で、むぎゅっ、と、管をしごき上げる。
//       レベルが重い：経験値が、ぐっと濃くなる（濃さ +seizeDensity）／ウェブが重い：ノードが 1 つ、谷間に吸いこまれて、彼女へ／
//       釣り合っている（差が evenBand より小さい）：両方から、少しずつ（濃さは evenK 倍・ノードは 2 回に 1 つ）。
//     没収するたびに、腕組みの締めつけが 1 段強くなる（tightMax 段。段ごとに、濃くなる量 ×tightMul）。seizeMax 回で、おろす。
//   ボスとして（e.boss）：体力が半分を切ると、没収の間隔が rageEvery ターンになり、おろさない（倒すまで続く）
//   逃げ道：彼女から見えない所では、量れない（没収が止まる。unseenTurns ターン見えなければ、おろす）。彼女を倒すと、天秤は消える。階を移っても消える
//   胸が、管の根もと（2 つのオーブの手前）をふさぐので、オーブを、ほかの子が押さえているときは、はさめない
//   HUD の演出は ui/bustScaleFx.js（管を包む、白と紺の制服の胸・下がる側・しごき上げ・管をのぼるハート）
import { seen, say, busy, waver, colorOf, hud, face, orbHeld, rubMp } from './common.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';
import { ownedHeroNodes } from '../../spill/common.js';

const ID = 'bustPresident';
const KEY = 'scale';

const free = (c) => !orbHeld(c, 'level', KEY) && !orbHeld(c, 'web', KEY);
const HEAVY_NAME = { level: 'レベル', web: 'ウェブ', even: '釣り合い' };

/** 量る：{ lv, web（割合）, heavy：'level'・'web'・'even', tilt：-1（ウェブが重い）〜 1（レベルが重い）} */
function weigh(c, st) {
  const C = kitOf(c, ID);
  const lv = c.hs.level / Math.max(1, st.lv0);
  const own = ownedHeroNodes(c.p, c.save.currentRun).length;
  const web = own / Math.max(1, st.web0);
  const d = lv - web;
  const band = C.evenBand ?? 0.06;
  const heavy = Math.abs(d) <= band ? 'even' : d > 0 ? 'level' : 'web';
  return { lv, web, own, heavy, tilt: Math.max(-1, Math.min(1, d / 0.3)) };
}

export const scaleMech = {
  key: KEY, girl: ID, name: '胸の天秤',
  status(st) {
    return { label: `胸の天秤（没収 ${st.n}${st.rage ? '' : `/${st.max}`}）`, detail: `締めつけ ${st.tight}・重いほう：${HEAVY_NAME[st.heavy] ?? '—'}${st.rage ? '・本気' : ''}` };
  },
  turn(st, girl) {
    const C = kitOf(this, ID);
    if (busy(this)) return;
    if (st.done) return;
    // 見えない所では、量れない
    if (!seen(this, girl) || distTo(this, girl) > (C.scaleR ?? 6)) {
      st.unseen += 1;
      if (st.unseen >= (C.unseenTurns ?? 4)) { this.acaEnd(KEY, 'unseen'); return; }
      if (st.unseen === 1) { hud(this, KEY, 'pause', { color: st.color }); say(this, girl, 'unseen'); }
      return;
    }
    st.unseen = 0;
    if (!st.rage && girl.boss && girl.hp < girl.maxHp / 2) this.scaleRage(girl);   // ボス：体力が半分を切ると、本気
    st.wait += 1;
    if (st.wait >= st.every) { this.scaleSeize(girl); return; }
    const w = weigh(this, st);
    hud(this, KEY, 'weigh', { color: st.color, heavy: w.heavy, tilt: w.tilt, k: st.wait / Math.max(1, st.every), n: st.n, max: st.max, tight: st.tight });
    if (w.heavy !== st.heavy) say(this, girl, w.heavy === 'level' ? 'heavyLevel' : w.heavy === 'web' ? 'heavyWeb' : 'even');
    st.heavy = w.heavy;
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'unseen') { note(this, '見えない所で、天秤からおろされた', '#cfc4dc', { size: 15 }); log(this, `${st.name}から見えない所にいて、天秤からおろされた（没収 ${st.n} 回）`); }
    if (why === 'killed') log(this, `${st.name}が倒れて、天秤が消えた`);
    if (why === 'done') log(this, `${st.name}が、濃さの管を、天秤からおろした（没収 ${st.n} 回）`);
  },
  methods: {
    /** かける：濃さの管を、左右の胸のあいだに、はさむ（オーブには、さわらない） */
    scaleStart(e) {
      if (!alive(this, e) || this.defeated) return null;
      const cur = this.aca(KEY);
      if (cur) return cur.by === e.id ? cur : null;
      if (!free(this)) return null;   // 管の根もとを、ほかの子がふさいでいる
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff8fc0');
      face(this, e);
      const own = ownedHeroNodes(this.p, this.save.currentRun).length;
      const st = this.acaStart(KEY, e, {
        n: 0, max: C.seizeMax ?? 3, wait: 0, every: C.seizeEvery ?? 3, tight: 0, evenN: 0, unseen: 0, rage: false, done: false, heavy: null,
        lv0: Math.max(1, this.heroStartLv?.() ?? this.hs.level), web0: Math.max(1, own, this.save?.currentRun?.heroWebStart?.length ?? 0)
      });
      const w = weigh(this, st);
      st.heavy = w.heavy;
      hud(this, KEY, 'on', { color, heavy: w.heavy, tilt: w.tilt, n: 0, max: st.max, tight: 0 });
      this.emit('se', { id: 'scaleSet', gain: 0.95 });
      note(this, `胸の天秤……${st.every} ターンごとに、重いほうを、管へしごき出す（${st.max} 回）`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'scale');
      this.later(0.9, () => { if (this.aca(KEY) === st) say(this, e, w.heavy === 'level' ? 'heavyLevel' : w.heavy === 'web' ? 'heavyWeb' : 'even'); });
      log(this, `${e.name}が、濃さの管を、左右の胸のあいだにはさんだ（${st.every} ターンごとに、重いほうを、谷間でしごき上げて没収：レベルが重ければ、経験値が、ぐっと濃くなる・ウェブが重ければ、ノードが 1 つ彼女へ・釣り合っていれば、少し濃くなって、ノードも、ときどき。没収のたびに、締めつけが強くなる。${st.max} 回で、おろす。彼女から見えない所へ行けば、量れない）`);
      return st;
    },

    /**
     * 没収：重いほうを、谷間で、むぎゅっ、としごき上げる。{ heavy, gain（濃くなった量）, node }
     *   force：'level'・'web'（誘いを受けた：両方を 1 回ずつ）。extra：回数に数えない（誘い）
     */
    scaleSeize(e, { force = null, extra = false } = {}) {
      const none = { heavy: null, gain: 0, node: false };
      if (!alive(this, e) || this.defeated) return none;
      const st = this.aca(KEY) ?? this.scaleStart(e);
      if (!st || st.by !== e.id || st.done) return none;
      const C = kitOf(this, ID);
      let heavy = force ?? weigh(this, st).heavy;
      if (heavy === 'web' && !ownedHeroNodes(this.p, this.save.currentRun).length) heavy = 'level';   // はさむノードが、もう無い
      const mul = (C.tightMul ?? 1.25) ** st.tight;
      let gain = 0;
      let node = false;
      const rub = (k) => this.addDensity((C.seizeDensity ?? 30) * k * mul, { noMpCut: true }) ?? 0;
      if (heavy === 'level') gain = rub(1);
      else if (heavy === 'web') node = Boolean(this.absorbHeroNode?.(e, { talk: 0 }));
      else {
        gain = rub(C.evenK ?? 0.5);
        st.evenN += 1;
        if (st.evenN % 2 === 1 && ownedHeroNodes(this.p, this.save.currentRun).length) node = Boolean(this.absorbHeroNode?.(e, { talk: 0 }));
      }
      rubMp(this, C.seizeMp ?? 3);   // しごき上げるたびに、我慢も少し減る（2026-12-23）
      if (!extra) { st.n += 1; st.wait = 0; }
      const tight0 = st.tight;
      st.tight = Math.min(C.tightMax ?? 3, st.tight + 1);
      st.heavy = heavy;
      hud(this, KEY, 'seize', { color: st.color, heavy, n: st.n, max: st.rage ? 0 : st.max, tight: st.tight, node, gain, rage: st.rage });
      this.emit('se', { id: 'bustSeize', gain: 1.0 });
      this.emit('se', { id: 'seizeSnap', delay: 0.42, gain: 0.85 });
      if (node) this.emit('se', { id: 'nodeOoze', delay: 0.3, gain: 0.85 });
      note(this, heavy === 'even' ? '没収……両方から、少しずつ' : heavy === 'level' ? '没収……レベルの重さを、管へ、しごき出す' : '没収……ウェブのノードを、谷間で、むぎゅっ', st.color, { size: 19, dy: 110, life: 2.0 });
      say(this, e, 'seize');
      if (st.tight > tight0) this.later(1.0, () => { if (this.aca(KEY) === st) say(this, e, 'tight'); });
      log(this, `${e.name}の没収（${st.n}${st.rage ? '' : `/${st.max}`}）：${heavy === 'even' ? '釣り合っていたので、両方から' : `重いほうの${HEAVY_NAME[heavy]}を`}、谷間で、しごき上げられた（${[gain > 0 ? `濃さ +${Math.round(gain)}` : '', node ? 'ノード 1 つ' : ''].filter(Boolean).join('・') || '何もとられなかった'}。締めつけ ${st.tight}）`);
      if (!extra && !st.rage && st.n >= st.max) {
        st.done = true;
        this.later(1.3, () => { if (this.aca(KEY) === st && st.done) { say(this, e, 'lower'); this.acaEnd(KEY, 'done'); } });
      }
      this.emit('persist');
      return { heavy, gain, node };
    },

    /** 腕組みの締めつけを、1 段強く（技の回想） */
    scaleTighten(e) {
      const st = this.aca(KEY);
      if (!st || st.by !== e?.id) return null;
      st.tight = Math.min(kitOf(this, ID).tightMax ?? 3, st.tight + 1);
      hud(this, KEY, 'tight', { color: st.color, tight: st.tight, n: st.n, max: st.rage ? 0 : st.max });
      this.emit('se', { id: 'latexSqueak', gain: 0.5 });
      say(this, e, 'tight');
      return st;
    },

    /** 本気（ボス。体力が半分を切った）：没収の間隔が短くなって、おろさない */
    scaleRage(e) {
      const st = this.aca(KEY);
      if (!st || st.by !== e?.id || st.rage) return null;
      const C = kitOf(this, ID);
      st.rage = true;
      st.done = false;
      st.every = Math.min(st.every, C.rageEvery ?? 2);
      hud(this, KEY, 'rage', { color: st.color, n: st.n, max: 0, tight: st.tight });
      this.emit('se', { id: 'scaleSet', gain: 0.8 });
      note(this, `本気……${st.every} ターンごとに没収。倒すまで、おろさない`, st.color, { size: 19, dy: 130, life: 2.4 });
      say(this, e, 'rage');
      log(this, `${e.name}が、本気になった（没収は ${st.every} ターンごと。倒すまで、天秤からおろさない。彼女から見えない所へ行けば、止まる）`);
      return st;
    }
  }
};

export const bustPresidentKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'bpScale') this.scaleStart(e);
    if (pl.skillId === 'bpBig') this.scaleSeize(e);   // 生徒会の決定：すぐ没収
  },
  /** 誘い：受けると、両方を 1 回ずつ没収。断ると、腕組みをほどいて「……次は、お願いしますね」 */
  choice(e, skillId, answer) {
    if (skillId !== 'bpAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const st = this.aca(KEY) ?? this.scaleStart(e);
      if (!st || st.by !== e.id) return;
      this.scaleSeize(e, { force: 'level', extra: true });
      this.later(0.9, () => { if (this.aca(KEY) === st && !this.defeated) this.scaleSeize(e, { force: 'web', extra: true }); });
      log(this, '同意して、自分から、両方を差し出した（レベルのぶんと、ウェブのぶんを、1 回ずつ没収）');
    } else if (answer === 'resist') {
      hud(this, KEY, 'tease', { color: colorOf(this, e, '#ff8fc0') });
      note(this, '腕組みを、ほどく', '#ff9fd0', { size: 16 });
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
    const reach = dist <= (kitOf(this, ID).scaleR ?? 6);
    for (const a of actions) {
      if (a.skillId === 'bpScale') a.weight = st || blocked ? 0 : a.weight * (reach ? 6 : 1);   // はさんでいなければ、まず、はさむ
      if (a.skillId === 'bpBig') a.weight *= blocked || (st && !mine) || st?.done ? 0 : mine ? 2 : 1.2;
      if (a.skillId === 'bpAsk') a.weight *= blocked || (st && !mine) || st?.done ? 0.3 : mine ? 2 : 0.8;
    }
  }
};
