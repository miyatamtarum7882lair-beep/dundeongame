// File: src/battle/girls/academy/kneadKickSwimmer.js
// #18 ほぐし蹴りの水泳部（名前は仮。docs/academy/design.md 2-17）　手・足　こぼし型（もみほぐし・金的に特化）
//   いまの「もみほぐし」（battle/combatKnead.js・ui/kneadFx.js）と「金的」（battle/combatKick.js・ui/kickFx.js）を、この子がいちばん上手に使う：
//     もみほぐし：出やすさ 1.5 倍（data/kneadLines.js の KNEAD_CHANCE）・重ねられる数 +stackAdd（kneadStackAdd）。
//     金的：蹴り上げ・つま先ちょんちょん（data/kickLines.js の KICK_STYLES.swim）。間隔が短い（kickEvery。kickCooldown）。
//   看板「ほぐし蹴り」（この子だけの連携）：
//     彼女にもまれるたびに、オーブに「ほぐれ」の桃色のハートが 1 つ灯る（heartMax まで。heartTurns ターンで消える。もまれるたびに数え直し）。
//     ハートが灯っているときに、彼女に蹴られると、ハートがぜんぶはじけて、ハート 1 つにつき、こぼれる雫 +heartDrops（ノードの雫は、ハート nodeEvery つにつき +1）。
//     蹴ったあとの「じんじん」が acheAdd 歩ぶん長い。蹴ったあとは、すぐにまた、もみほぐしにもどる（もみほぐしの間隔を数え直す）。
//   技として：もみほぐし（ksKnead。となり）・蹴り上げ（ksKick。予告 1 ターン。離れれば空振り）・ほぐし蹴り（ksBig。もんで、すぐ蹴る）。模擬戦でも出る
//   逃げ道：いまの金的・もみほぐしと同じ（構えのあいだに離れれば空振り）。ハートは、ターンで消える。彼女を倒しても消える。雫は、自分で踏めば取り戻せる
//   HUD の演出は ui/loosenFx.js（オーブのふちで脈打つ、ほぐれのハート・蹴られた瞬間に、はじけて雫に）。手と脚は、いまのもみほぐし・金的の演出
import { say, busy, waver, colorOf, hud, pick } from './common.js';
import { turnOf, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'kneadKickSwimmer';
const KEY = 'loosen';

export const loosenMech = {
  key: KEY, girl: ID, name: 'ほぐれ',
  status(st) {
    return { label: `ほぐれ ♥${st.hearts}（あと ${Math.max(0, st.left)}）`, detail: `蹴られると、雫 +${st.hearts * (kitOf(this, ID).heartDrops ?? 1)}` };
  },
  turn(st, girl) {
    if (busy(this)) return;
    st.left -= 1;
    if (st.left <= 0) { say(this, girl, 'fade'); this.acaEnd(KEY, 'fade'); return; }
    hud(this, KEY, 'tick', { hearts: st.hearts, max: st.max, left: st.left });
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'fade') { note(this, 'ほぐれのハートが、消えた', '#cfc4dc', { size: 15 }); log(this, `ほぐれのハートが、消えた（${st.hearts} つ）`); }
    if (why === 'killed') log(this, `${st.name}が倒れて、ほぐれのハートが消えた`);
  },
  methods: {
    /** ほぐれのハートが灯る（彼女にもまれた） */
    loosenAdd(e, n = 1) {
      if (!alive(this, e) || this.defeated || e.speciesId !== ID) return null;
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff8fc8');
      const cur = this.aca(KEY);
      if (cur && cur.by !== e.id) { cur.by = e.id; cur.name = e.name; }   // ほかの水泳部がもんだ：ハートは、そのまま引きつぐ
      const st = cur ?? this.acaStart(KEY, e, { hearts: 0, max: C.heartMax ?? 4, left: 0 });
      st.max = C.heartMax ?? 4;
      const before = st.hearts;
      st.hearts = Math.min(st.max, st.hearts + Math.max(0, n));
      st.left = C.heartTurns ?? 6;
      const gained = st.hearts - before;
      hud(this, KEY, 'add', { color, hearts: st.hearts, max: st.max, gained, left: st.left });
      if (gained > 0) {
        this.emit('se', { id: 'loosenHeart', delay: 0.3, gain: 0.85 });
        note(this, `ほぐれ ♥${st.hearts}……蹴られると、ハートのぶん、多くこぼれる`, color, { size: 17, dy: 120, delay: 0.3, life: 2.0 });
        this.later(0.9, () => { if (this.aca(KEY) === st) say(this, e, 'loose'); });
        log(this, `${e.name}にもまれて、オーブに「ほぐれ」のハートが灯った（${st.hearts}/${st.max}。彼女に蹴られると、ハート 1 つにつき雫 +${C.heartDrops ?? 1}・${C.nodeEvery ?? 2} つにつきノードの雫 +1。${st.left} ターンで消える）`);
      }
      return st;
    },

    /** ほぐし蹴り：ハートが、ぜんぶはじける。金的の上乗せ { levels, nodes, ache, hearts } を返す（combatKick.kickHit から。ハートが無ければ null） */
    loosenBurst(e) {
      const st = this.aca(KEY);
      if (!st || !(st.hearts > 0) || e?.speciesId !== ID || !alive(this, e)) return null;
      const C = kitOf(this, ID);
      const h = st.hearts;
      const out = { levels: h * (C.heartDrops ?? 1), nodes: Math.floor(h / Math.max(1, C.nodeEvery ?? 2)), ache: C.acheAdd ?? 2, hearts: h };
      hud(this, KEY, 'burst', { color: st.color, hearts: h });
      this.emit('se', { id: 'heartBurstPop', gain: 1.0 });
      note(this, `ほぐし蹴り……ハート ${h} つが、はじけた（雫 +${out.levels}${out.nodes ? `・ノード +${out.nodes}` : ''}）`, st.color, { size: 19, dy: 130, life: 2.2 });
      this.later(0.7, () => say(this, e, 'burst'));
      log(this, `ほぐし蹴り：ほぐれのハート ${h} つが、はじけて雫になった（こぼれる雫 +${out.levels}${out.nodes ? `・ノードの雫 +${out.nodes}` : ''}・じんじん +${out.ache} 歩）`);
      this.acaEnd(KEY, 'burst');
      e.kneadAt = -Infinity;   // 蹴ったあとは、すぐにまた、もみほぐしにもどる
      return out;
    },

    /** もみほぐし（技として。いまのもみほぐしと同じもの：ハートは、kneaded のフックで灯る） */
    swimKnead(e, style = null) {
      if (!alive(this, e) || this.defeated) return false;
      e.kneadAt = turnOf(this);
      this.kneadStart(e, style);
      return true;
    },

    /** 蹴り上げ（技として。いまの金的と同じもの：ハートが灯っていれば、ほぐし蹴りになる） */
    swimKick(e, type = null) {
      if (!alive(this, e) || this.defeated) return null;
      e.kickAt = turnOf(this);
      const t = type ?? pick(['up', 'up', 'toe']);
      e.kickTypeNow = t;
      return this.kickHit(e, false, t);
    },

    /** ほぐし蹴り（得意技・誘い）：もんで、すぐ蹴る */
    swimCombo(e) {
      if (!this.swimKnead(e, 'rub')) return false;
      this.later(1.0, () => { if (alive(this, e) && !this.defeated) this.swimKick(e, 'up'); });
      return true;
    }
  }
};

export const kneadKickSwimmerKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'ksKnead') this.swimKnead(e);
    if (pl.skillId === 'ksKick') { say(this, e, 'kick'); this.swimKick(e); }
    if (pl.skillId === 'ksBig') this.swimCombo(e);
  },
  /** 予告のあいだに離れられた：空振り */
  skillMiss(e, skill) {
    const id = typeof skill === 'string' ? skill : skill?.skillId;
    if (id !== 'ksKick' || !alive(this, e)) return;
    e.kickAt = turnOf(this);
    this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 70, text: 'すかっ……', color: '#cfc4dc', size: 18, life: 1.2 });
    this.emit('se', { id: 'missWhoosh', gain: 0.8 });
    this.emit('kickWhiff', { by: e.id, type: 'up' });
    say(this, e, 'whiff');
    log(this, `${e.name}の蹴り上げを、よけた`);
  },
  // ---- いまのもみほぐし・金的からのフック（combatKnead.js・combatKick.js） ----
  /** 彼女がもんだ：ほぐれのハートが灯る */
  kneaded(e) {
    this.loosenAdd(e, 1);
  },
  /** もみほぐしを、もう stackAdd つ重ねられる */
  kneadStackAdd() {
    return kitOf(this, ID).stackAdd ?? 1;
  },
  /** 金的の間隔（ふつうの子より短い） */
  kickCooldown() {
    return kitOf(this, ID).kickEvery ?? 4;
  },
  /** 彼女が蹴った：ほぐれのハートが、はじける */
  kickBonus(e) {
    return this.loosenBurst(e);
  },
  /** 誘い：受けると、すぐほぐし蹴り（自分から。堕ち度）。断ると、脚をぶらぶらさせて「ちぇ～」 */
  choice(e, skillId, answer) {
    if (skillId !== 'ksAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      if (this.swimCombo(e)) {
        this.fallSting?.(kitOf(this, ID).askFall ?? 0.4, 'choice');
        log(this, 'うなずいて、自分から、ほぐし蹴りをねだった（もんで、すぐ蹴られる）');
      }
    } else if (answer === 'resist') {
      hud(this, KEY, 'tease', { color: colorOf(this, e, '#ff8fc8') });
      note(this, '脚を、ぶらぶら', '#ff9fd0', { size: 16 });
      waver(this, e);
    }
  },
  killed(e) {
    this.academyKilled?.(e);
  },
  weights(e, actions, dist) {
    const C = kitOf(this, ID);
    const st = this.aca(KEY);
    const hearts = st?.hearts ?? 0;
    const full = hearts >= (C.heartMax ?? 4);
    const kickWait = turnOf(this) - (e.kickAt ?? -Infinity) < (C.kickEvery ?? 4);
    const near = dist <= 1;
    for (const a of actions) {
      if (a.skillId === 'ksKnead') a.weight *= !near ? 1 : full ? 0.3 : hearts > 0 ? 3 : 5;        // まず、ほぐす
      if (a.skillId === 'ksKick') a.weight *= kickWait ? 0 : hearts >= 2 ? 5 : hearts > 0 ? 1.5 : 0.6;   // ほぐれたところを、蹴る
      if (a.skillId === 'ksBig') a.weight *= kickWait ? 0.3 : hearts > 0 ? 1.6 : 1;
      if (a.skillId === 'ksAsk') a.weight *= hearts > 0 ? 2 : 0.4;
    }
  }
};
