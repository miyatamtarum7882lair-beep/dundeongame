// File: src/battle/girls/academy/heartbeatLibrarian.js
// #17 心音の図書委員（docs/academy/design.md 2-16）　胸　経験値を絶頂なしで搾る型
//   看板「心音のポンプ」：左上の堕ち度のハートの横に、彼女の胸の鼓動のハート（大きな桃色のハート）が出て、とくん、とくんと脈打つ。
//     主人公の堕ち度のハートが、彼女の鼓動にだんだん合わされていく（syncTurns ターンで、ぴったり重なる）。
//     重なっているあいだ（beatTurns ターン）、ひと打ちごとに、堕ち度のハートがポンプのようにしぼんでふくらみ、
//       EXP から経験値をくみ出して、細い桃色の脈で彼女の胸へ送る（その場で彼女へ。1 つぶんの beat 倍）。
//     堕ち度が高いほど、ひと打ちでくむ量が多い（堕ち度のハート 1 つにつき ×fallMul）。
//   逃げ道：彼女から見えない所（beatR マスより遠く）にいると、鼓動がずれていく（driftTurns ターンで外れる）。彼女を倒すと、すぐ外れる
//   拘束（ニットの抱きしめ）：鼓動が、すぐ重なる
//   HUD の演出は ui/heartbeatFx.js（彼女の鼓動のハート・重なっていく堕ち度のハートの輪・EXP からハートへ、ハートから彼女へ流れる脈）
import { seen, say, busy, waver, colorOf, hud, siphon, face } from './common.js';
import { fallLevelOf } from '../../../data/corruption.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'heartbeatLibrarian';
const KEY = 'heartbeat';

export const heartbeatMech = {
  key: KEY, girl: ID, name: '心音のポンプ',
  status(st) {
    if (!st.synced) return { label: `心音（重なるまで ${Math.max(0, st.need - st.sync)}）`, detail: st.drift > 0 ? `ずれ ${st.drift}` : '' };
    return { label: `心音のポンプ（あと ${Math.max(0, st.left)}）`, detail: `${st.beats} 打ち${st.drift > 0 ? `・ずれ ${st.drift}` : ''}` };
  },
  turn(st, girl) {
    const C = kitOf(this, ID);
    const reach = seen(this, girl) && distTo(this, girl) <= (C.beatR ?? 6);
    if (!reach) { this.heartbeatDrift(girl); return; }   // 見えない所：鼓動が、ずれていく
    if (st.drift > 0) { st.drift = 0; hud(this, KEY, 'back', { color: st.color, synced: st.synced }); }
    if (busy(this)) return;
    if (!st.synced) {
      st.sync += 1;
      if (st.sync >= st.need) this.heartbeatSync(girl);
      else { hud(this, KEY, 'sync', { color: st.color, k: st.sync / Math.max(1, st.need) }); this.emit('se', { id: 'heartThump', gain: 0.7 }); }
      return;
    }
    this.heartbeatBeat(girl);
    if (this.aca(KEY) !== st) return;
    st.left -= 1;
    if (st.left <= 0) { say(this, girl, 'off'); this.acaEnd(KEY, 'done'); }
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'unseen') { note(this, '鼓動が、外れた', '#cfc4dc', { size: 15 }); log(this, `${st.name}から見えない所にいて、鼓動が外れた（${st.beats} 打ち）`); }
    if (why === 'killed') { note(this, '鼓動が、外れた', '#cfc4dc', { size: 15 }); log(this, `${st.name}が倒れて、鼓動が外れた`); }
    if (why === 'done') log(this, `${st.name}の鼓動が、離れた（${st.beats} 打ち・EXP −${st.total}）`);
  },
  methods: {
    /** 聴かせる：彼女の鼓動のハートが出る。instant：すぐ重なる。extra：重なっているターンをのばす */
    heartbeatStart(e, { instant = false, extra = 0 } = {}) {
      if (!alive(this, e) || this.defeated) return null;
      const C = kitOf(this, ID);
      let st = this.aca(KEY);
      if (st && st.by !== e.id) return null;   // ほかの図書委員の鼓動に、もう合わされている
      if (!st) {
        const color = colorOf(this, e, '#ff8fc0');
        face(this, e);
        st = this.acaStart(KEY, e, { sync: 0, need: C.syncTurns ?? 2, left: C.beatTurns ?? 6, drift: 0, beats: 0, synced: false, total: 0 });
        hud(this, KEY, 'on', { color, need: st.need, left: st.left, fall: fallLevelOf(this.p) });
        this.emit('se', { id: 'knitRub', gain: 0.7 });
        this.emit('se', { id: 'heartThump', delay: 0.25, gain: 0.9 });
        note(this, `心音……${st.need} ターンで、鼓動が重なる`, color, { size: 19, dy: 110, life: 2.2 });
        say(this, e, 'listen');
        log(this, `${e.name}の鼓動が、聴こえはじめた（${st.need} ターンで、堕ち度のハートと重なる。重なっているあいだ ${st.left} ターン、ひと打ちごとに経験値が彼女へ。堕ち度のハート 1 つにつき ×${C.fallMul ?? 1.15}。彼女から見えない所に ${C.driftTurns ?? 2} ターンいれば、外れる）`);
      }
      if (extra > 0) st.left += extra;
      if (instant && !st.synced) this.heartbeatSync(e);
      return st;
    },

    /** 重なる：堕ち度のハートが、彼女の鼓動と、ぴったり同じに */
    heartbeatSync(e) {
      const st = this.aca(KEY);
      if (!st || st.by !== e?.id || st.synced) return false;
      st.synced = true;
      st.sync = st.need;
      st.drift = 0;
      hud(this, KEY, 'synced', { color: st.color, left: st.left, fall: fallLevelOf(this.p) });
      this.emit('se', { id: 'heartThump', gain: 1.0 });
      this.emit('se', { id: 'heartThump', delay: 0.32, gain: 0.85 });
      note(this, '鼓動が、重なった……ひと打ちごとに、経験値が彼女へ', st.color, { size: 18 });
      say(this, e, 'sync');
      log(this, `堕ち度のハートが、${e.name}の鼓動と重なった（あと ${st.left} ターン、ひと打ちごとに経験値が彼女へ）`);
      return true;
    },

    /** ひと打ち：堕ち度のハートがポンプになって、経験値をくみ出す。くみ出した経験値を返す */
    heartbeatBeat(e, { quiet = false } = {}) {
      if (!alive(this, e) || this.defeated) return 0;
      const st = this.aca(KEY) ?? this.heartbeatStart(e, { instant: true });
      if (!st || st.by !== e.id) return 0;
      if (!st.synced) this.heartbeatSync(e);
      const C = kitOf(this, ID);
      const fall = fallLevelOf(this.p);
      const lost = siphon(this, e, (C.beat ?? 0.3) * Math.pow(C.fallMul ?? 1.15, fall)).lost ?? 0;
      st.beats += 1;
      st.total += lost;
      hud(this, KEY, 'beat', { color: st.color, lost, fall, left: st.left, beats: st.beats });
      this.emit('se', { id: 'heartThump', gain: 0.95 });
      this.emit('se', { id: 'pulseFlow', delay: 0.12, gain: 0.75 });
      if (!quiet && Math.random() < 0.45) say(this, e, 'beat');
      log(this, `とくん：堕ち度のハートが、経験値をくみ出して、${e.name}の胸へ（EXP −${lost}${fall > 0 ? `・堕ち度 ${fall} で ×${Math.pow(C.fallMul ?? 1.15, fall).toFixed(2)}` : ''}）`);
      this.emit('persist');
      return lost;
    },

    /** ずれる：見えない所にいる。driftTurns ターンで、外れる */
    heartbeatDrift(e) {
      const st = this.aca(KEY);
      if (!st || (e && st.by !== e.id)) return false;
      const need = kitOf(this, ID).driftTurns ?? 2;
      st.drift += 1;
      if (st.drift >= need) { this.acaEnd(KEY, 'unseen'); return true; }
      hud(this, KEY, 'drift', { color: st.color, k: st.drift / Math.max(1, need) });
      if (st.drift === 1) {
        note(this, `鼓動が、ずれていく（あと ${need - st.drift} ターンで外れる）`, '#cfc4dc', { size: 15 });
        if (alive(this, e)) say(this, e, 'drift');
      }
      return true;
    }
  }
};

export const heartbeatLibrarianKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'hlBeat') this.heartbeatStart(e);
    if (pl.skillId === 'hlKnit') this.heartbeatStart(e, { instant: true });   // ニットの抱きしめ：鼓動が、すぐ重なる
    if (pl.skillId === 'hlBig') {   // 閉館まで：ふた打ちぶん
      const n = kitOf(this, ID).bigBeats ?? 2;
      const st = this.heartbeatStart(e, { instant: true });
      if (!st) return;
      for (let i = 0; i < n; i++) this.later(0.2 + 0.75 * i, () => { if (!this.defeated && this.aca(KEY) === st) this.heartbeatBeat(e, { quiet: i > 0 }); });
    }
  },
  /** 誘い：受けると、すぐ鼓動が重なって、askTurns ターンのびる。断ると、胸もとから手を離して、本で顔をかくす */
  choice(e, skillId, answer) {
    if (skillId !== 'hlAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const n = kitOf(this, ID).askTurns ?? 3;
      const st = this.heartbeatStart(e, { instant: true, extra: n });
      if (st) log(this, `自分から、胸に耳をあてた（鼓動が、すぐ重なる。${n} ターンのびる）`);
    } else if (answer === 'resist') {
      hud(this, KEY, 'hide', { color: colorOf(this, e, '#ff8fc0') });
      note(this, '胸もとから手を離して、本で顔をかくす', '#c8a8f0', { size: 16 });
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
      if (a.skillId === 'hlBeat') a.weight = st ? 0 : a.weight * (dist <= 5 ? 7 : 2);   // 聴かせていなければ、まず聴かせる
      if (a.skillId === 'hlBig') a.weight *= st && !mine ? 0 : mine ? 2 : 1.2;
      if (a.skillId === 'hlKnit') a.weight *= st && !mine ? 1 : mine && !st.synced ? 2 : 1;
      if (a.skillId === 'hlAsk') a.weight *= st && !mine ? 0.3 : mine ? 1.8 : 0.8;
    }
  }
};
