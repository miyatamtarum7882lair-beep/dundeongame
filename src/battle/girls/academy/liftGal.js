// File: src/battle/girls/academy/liftGal.js
// #22 リフティングの臨海ギャル（docs/academy/design.md 2-22）　足・胸　こぼし型
//   看板「リフティング」：となりで、左下のオーブ（レベル・ウェブを交互に）を、素足の甲に乗せて、ビーチボールのように、ぽーん、ぽーんと蹴り上げる（1 ターンに perTurn 回）。
//     はずむたびに、オーブが、ぷるんとゆがんで、雫が飛ぶ（1 回に bounceDrops つぶん、床へ）。
//     続くほど、高く上がる（stageEvery 回ごとに 1 段。3 段まで）：1 段目は足の甲・2 段目はひざ・3 段目は、胸でトラップして「ぽよん」。
//     はじめて 3 段目に届いたとき：ノードの雫も trapNodes つ。
//     liftTurns ターンで、オーブを、足の甲で HUD の席へ、ぽんと返す。
//   金的とは、蹴るのではなく「はずませて遊ぶ」ことで見分ける（当たりは軽い。数が多い。濃さは上がらない）
//   逃げ道：leaveR マスより離れると、オーブを返す。彼女を倒しても返る。雫は、自分で踏めば取り戻せる
//   オーブを、ほかの子が押さえているときは、はずませられない
//   HUD の演出は ui/liftFx.js（オーブを受ける素足の甲・ひざ・胸・はずむ弧・飛ぶ雫）
import { say, busy, waver, colorOf, hud, face, orbHeld, spillNodes } from './common.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'liftGal';
const KEY = 'lift';

const free = (c) => !orbHeld(c, 'level', KEY) && !orbHeld(c, 'web', KEY);
const stageOf = (c, st) => Math.min(3, 1 + Math.floor(st.n / Math.max(1, kitOf(c, ID).stageEvery ?? 4)));
const PART = { 1: 'foot', 2: 'knee', 3: 'chest' };

export const liftMech = {
  key: KEY, girl: ID, name: 'リフティング',
  status(st) {
    return { label: `リフティング（あと ${Math.max(0, st.left)}）`, detail: `${st.n} 回・${st.stage} 段目・雫 ${st.drops}` };
  },
  turn(st, girl) {
    const C = kitOf(this, ID);
    if (busy(this)) return;
    if (distTo(this, girl) > (C.leaveR ?? 1)) { say(this, girl, 'away'); this.acaEnd(KEY, 'away'); return; }
    if (st.left <= 0) { say(this, girl, 'back'); this.acaEnd(KEY, 'done'); return; }
    this.liftMany(girl, C.perTurn ?? 2, { quiet: true });
    st.left -= 1;
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why !== 'floor' && why !== 'replace') this.emit('se', { id: 'barefootPat', gain: 0.7 });
    if (why === 'away') { note(this, 'オーブが、返ってきた', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、オーブを返してもらった（${st.n} 回はずんで、雫 ${st.drops}）`); }
    if (why === 'killed') log(this, `${st.name}が倒れて、オーブが、席へ戻った`);
    if (why === 'done') log(this, `${st.name}が、オーブを、足の甲で、ぽんと返した（${st.n} 回はずんで、雫 ${st.drops}）`);
  },
  methods: {
    /** リフティングを始める：オーブを、足の甲に乗せる */
    liftStart(e, turns = kitOf(this, ID).liftTurns ?? 6) {
      if (!alive(this, e) || this.defeated) return null;
      const cur = this.aca(KEY);
      if (cur) return cur.by === e.id ? cur : null;
      if (!free(this)) return null;   // オーブを、ほかの子が押さえている
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff8fc0');
      face(this, e);
      const st = this.acaStart(KEY, e, { left: turns, n: 0, stage: 1, side: 1, drops: 0, trapped: false });
      hud(this, KEY, 'on', { color, left: st.left, n: 0, stage: 1 });
      this.emit('se', { id: 'barefootPat', gain: 0.85 });
      note(this, `リフティング（${turns} ターン）……はずむたびに、雫が飛ぶ`, color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'lift');
      log(this, `${e.name}が、オーブを、素足の甲に乗せた（${turns} ターン。1 ターンに ${C.perTurn ?? 2} 回、レベルとウェブのオーブを交互にはずませる。はずむたびに、経験値の雫が床へ。${C.stageEvery ?? 4} 回ごとに高くなって、3 段目は胸でトラップ：ノードの雫も。${C.leaveR ?? 1} マスより離れれば、返してもらえる）`);
      return st;
    },

    /**
     * ぽーん、1 回。{ made, nodes, part }
     *   which：'level'・'web'（無ければ、交互）。stage：その段まで、いっきに上げる（誘い・技の回想）
     */
    liftBounce(e, { which = null, stage = null, first = true } = {}) {
      const none = { made: 0, nodes: 0, part: 'foot' };
      if (!alive(this, e) || this.defeated) return none;
      const st = this.aca(KEY) ?? this.liftStart(e);
      if (!st || st.by !== e.id) return none;
      const C = kitOf(this, ID);
      const w = which === 'level' || which === 'web' ? which : st.side > 0 ? 'level' : 'web';
      st.side = w === 'level' ? -1 : 1;
      st.n += 1;
      const stage0 = st.stage;
      st.stage = Math.max(st.stage, Math.min(3, stage ?? stageOf(this, st)));
      const part = PART[st.stage] ?? 'foot';
      const name = part === 'chest' ? '胸でトラップ' : part === 'knee' ? 'ひざで、とん' : 'ぽーん';
      const made = this.spillFrom(e, C.bounceDrops ?? 1, {
        label: `${name}……こぼれた`, noCallout: !first,
        log: first ? `${e.name}のリフティング：オーブがはずんで、経験値の雫が床に飛んだ（踏めば拾い戻せる。女の子に拾われると、その子が育つ）` : null
      }) ?? 0;
      st.drops += made;
      // はじめて 3 段目（胸でトラップ）：ノードの雫も
      let nodes = 0;
      if (st.stage >= 3 && !st.trapped) {
        st.trapped = true;
        nodes = spillNodes(this, e, C.trapNodes ?? 1);
        if (nodes) log(this, `胸でトラップ：ウェブのノードも ${nodes} つ、床に飛んだ（拾われると、拠点まで戻らない）`);
      }
      hud(this, KEY, 'bounce', { color: st.color, which: w, n: st.n, stage: st.stage, part, made, node: nodes > 0, left: st.left, up: st.stage > stage0 });
      this.emit('se', { id: part === 'chest' ? 'liftPoyon' : 'liftPon', gain: 0.8 + 0.07 * st.stage });
      if (part !== 'chest') this.emit('se', { id: 'barefootPat', gain: 0.5 });
      if (st.stage > stage0) this.later(0.4, () => say(this, e, st.stage >= 3 ? 'trap' : 'higher'));
      else if (first && Math.random() < 0.5) say(this, e, 'bounce');
      return { made, nodes, part };
    },

    /** 続けて n 回（始まっていなければ、始める）。はずんだ回数 */
    liftMany(e, n, { quiet = false, stage = null } = {}) {
      const st = this.aca(KEY) ?? this.liftStart(e);
      if (!st || st.by !== e?.id) return 0;
      for (let i = 0; i < n; i++) {
        if (i === 0) this.liftBounce(e, { stage });
        else this.later(0.5 * i, () => { if (!this.defeated && this.aca(KEY) === st) this.liftBounce(e, { stage, first: false }); });
      }
      if (!quiet) log(this, `${e.name}のリフティング：${n} 回（はずむたびに、雫が飛ぶ）`);
      this.emit('persist');
      return n;
    }
  }
};

export const liftGalKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'lgLift') this.liftStart(e);
    if (pl.skillId === 'lgBig') this.liftMany(e, kitOf(this, ID).bigBounces ?? 4);   // ビーチリフティング：4 回はずませる
  },
  /** 誘い：受けると、3 段目までいっきに。断ると、つま先でオーブをちょんとつついて「つまんな～」 */
  choice(e, skillId, answer) {
    if (skillId !== 'lgAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const st = this.aca(KEY) ?? this.liftStart(e);
      if (!st || st.by !== e.id) return;
      this.liftBounce(e, { stage: 2 });
      this.later(0.55, () => { if (!this.defeated && this.aca(KEY) === st) this.liftBounce(e, { stage: 3, first: false }); });
      log(this, '自分から、もっと遊んでもらった（いっきに、胸でトラップの高さまで）');
    } else if (answer === 'resist') {
      hud(this, KEY, 'tease', { color: colorOf(this, e, '#ff8fc0') });
      this.emit('se', { id: 'barefootPat', gain: 0.6 });
      note(this, 'つま先で、オーブを、ちょん', '#ff9fd0', { size: 16 });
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
      if (a.skillId === 'lgLift') a.weight = st || blocked ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // はずませていなければ、まず始める
      if (a.skillId === 'lgBig') a.weight *= blocked || (st && !mine) ? 0 : mine ? 2 : 1.2;
      if (a.skillId === 'lgAsk') a.weight *= blocked || (st && !mine) ? 0.3 : mine ? 2 : 0.8;
    }
  }
};
