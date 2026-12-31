// File: src/battle/girls/academy/stockingHonor.js
// #15 ストッキングの魔法薬学の優等生（docs/academy/design.md 2-14）　胸・足　ウェブを搾る型
//   看板「ストッキングでこす」：黒いストッキングの足先の袋に、ウェブのオーブが、するんと包まれる。
//     彼女がストッキングの両はしを持って、ねじるように絞る（wringEvery ターンに 1 回。wringMax 回まで）。
//     絞るたびに、オーブがストッキングの中でくびれて、細かい網目から、ノードがひとつ、にゅるっとこし出される（彼女のものに。拠点で戻せる）。
//     絞り終えたら、ストッキングをはきなおす。
//   逃げ道：彼女から leaveR マスより離れると、ストッキングがほどけて、オーブが戻る。彼女を倒すと、ほどける
//   ウェブのオーブを、ほかの子が押さえているとき（足の指・お尻の下）は、包めない
//   HUD の演出は ui/stockingFx.js（ストッキングに包まれたオーブ・ねじれ・網目からこし出される青いノード）
import { say, busy, waver, colorOf, hud, face, orbHeld } from './common.js';
import { distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';
import { ownedHeroNodes } from '../../spill/common.js';

const ID = 'stockingHonor';
const KEY = 'stocking';

export const stockingMech = {
  key: KEY, girl: ID, name: 'ストッキングでこす',
  status: (st) => ({ label: `ストッキング ${st.taken}/${st.max}`, detail: `ねじり ${st.wait}/${st.every}` }),
  turn(st, girl) {
    if (busy(this)) return;
    const C = kitOf(this, ID);
    if (distTo(this, girl) > (C.leaveR ?? 4)) { say(this, girl, 'away'); this.acaEnd(KEY, 'away'); return; }
    st.wait += 1;
    if (st.wait >= st.every) { this.stockingWring(girl); return; }
    hud(this, KEY, 'twist', { k: st.wait / st.every, color: st.color });
    this.emit('se', { id: 'stockingSlip', gain: 0.5 });
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    this.emit('se', { id: 'stockingSlip', gain: 0.7 });
    if (why === 'away') { note(this, 'ストッキングが、ほどけた（オーブが戻る）', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、ストッキングがほどけた（こし出されたのは ${st.taken} つ）`); }
    if (why === 'killed') { note(this, 'ストッキングが、はらりとほどけた', '#cfc4dc', { size: 15 }); log(this, `${st.name}が倒れて、ストッキングはほどけた（こし出されたのは ${st.taken} つ）`); }
    if (why === 'done') log(this, `${st.name}が、ストッキングをはきなおした（こし出されたのは ${st.taken} つ。拠点で戻せる）`);
    if (why === 'empty') log(this, 'もう、こし出せるノードが無い');
  },
  methods: {
    /** ウェブのオーブを、ストッキングで包む（もう包んでいれば、そのまま） */
    stockingStart(e) {
      if (!alive(this, e) || this.defeated) return null;
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff7ab8');
      let st = this.aca(KEY);
      if (st) return st.by === e.id ? st : null;   // ほかの子のストッキングに、もう包まれている
      if (orbHeld(this, 'web', KEY)) return null;   // ほかの子が、ウェブのオーブを押さえている
      if (!ownedHeroNodes(this.p, this.save.currentRun).length) { note(this, 'ストッキングが、空のオーブをなでる（こせるノードが無い）', '#cfc4dc', { size: 15 }); return null; }
      st = this.acaStart(KEY, e, { taken: 0, max: C.wringMax ?? 3, wait: 0, every: Math.max(1, C.wringEvery ?? 2) });
      face(this, e, 'attack');
      hud(this, KEY, 'wrap', { color, taken: 0, max: st.max });
      this.emit('se', { id: 'stockingSlip', gain: 1.0 });
      note(this, 'ウェブのオーブが、ストッキングに包まれた……網目から、こし出される', color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'wrap');
      log(this, `${e.name}のストッキングに、ウェブのオーブを包まれた（${st.every} ターンに 1 回絞られて、ノードが 1 つこし出される。${st.max} 回まで。${C.leaveR ?? 4} マスより離れれば、ほどける）`);
      this.emit('persist');
      return st;
    },

    /** ぎゅう：ねじって絞る。網目から、ノードがひとつ、こし出される（彼女のものに）。包んでいなければ、包んで、すぐ絞る */
    stockingWring(e) {
      if (!alive(this, e) || this.defeated) return false;
      const st = this.aca(KEY) ?? this.stockingStart(e);
      if (!st || st.by !== e.id) return false;
      if (!ownedHeroNodes(this.p, this.save.currentRun).length) { this.acaEnd(KEY, 'empty'); return false; }
      this.emit('se', { id: 'stockingWring', gain: 0.95 });
      const ok = Boolean(this.absorbHeroNode?.(e, { talk: 0 }));
      st.wait = 0;
      if (ok) {
        st.taken += 1;
        hud(this, KEY, 'wring', { taken: st.taken, max: st.max, color: st.color });
        this.emit('se', { id: 'nodeOoze', delay: 0.35, gain: 0.9 });
        say(this, e, 'wring');
      }
      if (st.taken >= st.max) { this.later(1.1, () => { if (this.aca(KEY) === st) { say(this, e, 'done'); this.acaEnd(KEY, 'done'); } }); return ok; }
      if (!ownedHeroNodes(this.p, this.save.currentRun).length) { this.later(1.1, () => { if (this.aca(KEY) === st) this.acaEnd(KEY, 'empty'); }); return ok; }
      this.emit('persist');
      return ok;
    }
  }
};

export const stockingHonorKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'shWrap') this.stockingStart(e);
    if (pl.skillId === 'shBig') this.stockingWring(e);   // 秘伝のこし：すぐ 1 回絞る
  },
  /** 誘い：受けると、すぐ 1 回絞る。断ると、ストッキングを指にくるくる巻いて、ふん、と笑う */
  choice(e, skillId, answer) {
    if (skillId !== 'shAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      if (this.stockingWring(e)) log(this, 'ストッキングに、自分から入った（すぐ絞られて、ノードを 1 つ）');
    } else if (answer === 'resist') {
      hud(this, KEY, 'twirl', { color: colorOf(this, e, '#ff7ab8') });
      note(this, 'ストッキングを、指にくるくる巻いて、ふん、と笑う', '#ff7ab8', { size: 16 });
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
    const blocked = !st && orbHeld(this, 'web', KEY);
    for (const a of actions) {
      if (a.skillId === 'shWrap') a.weight = st || !has || blocked ? 0 : a.weight * (dist <= 3 ? 6 : 2);   // 包んでいなければ、まず包む
      if (a.skillId === 'shBig') a.weight *= !has || blocked || (st && !mine) ? 0.3 : mine ? 2 : 1.2;
      if (a.skillId === 'shAsk') a.weight *= !has || blocked || (st && !mine) ? 0.3 : mine ? 2 : 0.8;
    }
  }
};
