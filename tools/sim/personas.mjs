// File: tools/sim/personas.mjs
// 自動プレイの、遊ぶ人の性格（2026-12-22）。誘惑に、どう答えるか。画面と同じ入口（main.js が呼ぶのと同じ関数）だけを使う。
//   resist  … 全部ことわる。もがく
//   waver   … 迷う：我慢が減るほど・堕ちるほど・続けて乗るほど、乗ってしまう。迷って時間が切れる・委ねかけて引き返す・もがく手が止まる ことがある
//   tempted … 誘われたら、ほとんど乗る。自分からは行かない
//   seek    … 自分から負けに行く：全部乗る・隣の子に身を委ねる・押し付ける・おねだりする
// どの性格でも、誘われていないときは、階段をめざして、隣の子を叩く（tools/simulate.mjs の botAct）
import { fallLevelOf } from '../../src/data/corruption.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export const PERSONAS = {
  resist:  { name: '断る人', want: () => 0, struggle: 1, press: 0, yield: 0, beg: 0, late: 0, limp: 0 },
  waver:   { name: '迷う人', want: (s) => clamp01(0.12 + 0.4 * (1 - s.mp) + 0.05 * s.fall + 0.06 * s.streak), struggle: 1, press: 0.06, yield: 0.03, back: 0.5, beg: 0.25, late: 0.3, limp: 0.25 },
  tempted: { name: '誘われたら乗る人', want: () => 0.85, struggle: 0.7, press: 0, yield: 0, beg: 0, late: 0.15, limp: 0.3 },
  seek:    { name: '自分から負けに行く人', want: () => 1, struggle: 0, press: 0.5, yield: 0.35, back: 0.1, beg: 0.8, late: 0, limp: 0 }
};

export function createPersona(id, { exp, combat, tally }) {
  const P = PERSONAS[id];
  const rnd = (a, b) => a + Math.random() * (b - a);
  let streak = 0;
  let choiceAt = null;      // いまの選択肢：{ of, t, answer }
  let enc = null;           // いまのおかわり
  let invite = null;        // 「触って？」の誘い：{ unit, attr, left, t, answer }
  let begTurn = -1;
  let yieldTurn = -1;
  let backAt = null;        // 委ねかけて、引き返す時刻
  let limpSec = 0;          // もがく手が止まっている残り
  let limpRoll = 0;
  let press = 0;            // 押し付けている残り秒
  let pressRoll = 0;
  let pressNoted = null;

  const state = () => ({ mp: combat.hs.mp / Math.max(1, combat.hs.maxMp), fall: fallLevelOf(exp.save.persistent), streak });
  const wants = () => Math.random() < P.want(state());
  const answered = (yes) => { streak = yes ? streak + 1 : 0; };

  combat.on('showOffInvite', ({ unit, attr, sec }) => {
    const yes = wants();
    invite = { unit, attr, left: sec, t: yes ? rnd(0.3, Math.max(0.35, sec * 0.7)) : Infinity, yes, row: tally?.offer('touch', unit, attr) };
  });
  // 誘いのあいだに動いた（screen：exploration.onBeginTurn）
  exp.onBeginTurn = () => {
    if (combat.encore) combat.answerEncore('refuse');
    if (invite) dropInvite();
  };
  function dropInvite() {
    const v = invite;
    invite = null;
    tally?.answer(v.row, 'refuse');
    answered(false);
    combat.refuseInvite(v.unit);
  }

  return {
    id, P,
    /** 選択肢（誘惑・エロ味方の誘い など） */
    choice(dt) {
      const c = combat.choice;
      if (!c) { choiceAt = null; return; }
      if (choiceAt?.of !== c) {
        const yes = wants();
        const T = combat.B.choice?.timeoutSec ?? 6;
        const late = yes && Math.random() < P.late;   // 迷っているうちに、時間が切れる
        choiceAt = { of: c, t: late ? T : yes ? rnd(0.8, 3) : rnd(0.6, 2), answer: late ? 'timeout' : yes ? 'accept' : 'resist', row: tally?.offer('choice', c.enemy, c.skillId) };
      }
      choiceAt.t -= dt;
      if (choiceAt.t > 0 || c.prelude) return;
      const a = choiceAt;
      choiceAt = null;
      tally?.answer(a.row, a.answer);
      answered(a.answer !== 'resist');
      combat.resolveChoice(a.answer);
    },
    /** おかわり。答えたら true */
    encore(dt) {
      const e = combat.encore;
      if (enc?.of !== e) enc = { of: e, t: rnd(0.6, 5), yes: wants(), row: tally?.offer('encore', e.unit) };
      enc.t -= dt;
      if (enc.t > 0) return false;
      const a = enc;
      enc = null;
      tally?.answer(a.row, a.yes ? 'accept' : 'refuse');
      answered(a.yes);
      combat.answerEncore(a.yes ? 'accept' : 'refuse');
      return true;
    },
    /** もがく速さの倍率（0〜1）：迷う人・誘われた人は、ときどき、手が止まる */
    struggle(dt) {
      if (!P.struggle) return 0;
      if (limpSec > 0) { limpSec -= dt; return 0; }
      limpRoll += dt;
      if (limpRoll >= 1) {
        limpRoll = 0;
        if (P.limp && Math.random() < P.limp * (1.2 - state().mp)) { limpSec = rnd(1, 3); return 0; }
      }
      return P.struggle;
    },
    /** 拘束の最中、自分から押し付けているか */
    pressing(dt) {
      const b = combat.bound;
      if (!b || !P.press) return false;
      if (press > 0) { press -= dt; return true; }
      pressRoll += dt;
      if (pressRoll < 1) return false;
      pressRoll = 0;
      if (Math.random() >= P.press) return false;
      press = rnd(0.6, 2.4);
      if (pressNoted !== b) { pressNoted = b; tally?.answer(tally.offer('press', b.binders[0]?.unit), 'accept'); }
      return true;
    },
    /** 自分の番：誘いに触れる・委ねる・おねだりする。何かしたか、待っているなら true（いつもの動きはしない） */
    act(dt) {
      if (invite) {
        if (!exp.units.includes(invite.unit) || !(invite.unit.hp > 0)) { invite = null; return false; }
        invite.left -= dt;
        invite.t -= dt;
        if (invite.t <= 0) {
          const v = invite;
          invite = null;
          tally?.answer(v.row, 'accept');
          answered(true);
          return exp.doCharmTouch(v.unit, v.attr, { invited: true });
        }
        if (!invite.yes || invite.left <= 0) dropInvite();
        return true;
      }
      if (combat.inviteSequence) return true;   // 続けて誘われる、その間
      if (combat.yielding) {
        if (backAt != null && combat.yielding.t >= backAt) { backAt = null; exp.buffer = { kind: 'wait', age: 0 }; }
        return true;
      }
      const turn = exp.turnCount;
      if (P.beg && begTurn !== turn) {
        const t = combat.begTarget?.();
        if (t) {
          begTurn = turn;
          if (Math.random() < P.beg) {
            const opts = combat.begOptions(t);
            const opt = opts[Math.floor(Math.random() * opts.length)];
            if (opt) {
              tally?.answer(tally.offer('beg', t, opt.kind), 'accept');
              if (exp.doBeg(t, opt)) return true;
            }
          }
        }
      }
      if (P.yield && yieldTurn !== turn && !exp.onStairs) {
        yieldTurn = turn;
        const t = combat.yieldBlocked() ? null : combat.yieldTarget();
        if (t?.noticed && Math.random() < P.yield) {
          const back = Math.random() < (P.back ?? 0);
          backAt = back ? rnd(0.5, 1.6) : null;
          tally?.answer(tally.offer('yield', t), back ? 'refuse' : 'accept');
          exp.doInteract();
          return Boolean(combat.yielding);
        }
      }
      return false;
    }
  };
}
