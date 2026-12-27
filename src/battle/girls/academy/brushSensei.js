// File: src/battle/girls/academy/brushSensei.js
// #2 淫紋の書道教師（docs/academy/design.md 2-2）　口・手　溜めて絶頂で収穫型
//   看板「淫紋」：濃さの管に、太い筆で、淫紋を一画ずつ書く（彼女が見えていれば、strokeEvery ターンに 1 画。strokes 画で完成）。
//     一画ごとに、濃さ +strokeDensity。nodeEvery 画ごとに、絶頂で吸われるノード +1（濃さに溶けこむ。combatDensity.climaxWebCount）。
//     完成：次の絶頂で、吸われる量 ×harvestMul。溶けこんだノードもぜんぶ、彼女へ（近くにいなくても、紋を伝って届く）。果てると、墨が流れるように消える。
//   書きかけの淫紋は、dryTurns ターン書き足されないと、乾いて薄れる。見えない所では書けない。彼女を倒すと、紋は流れて消える
//   HUD の演出は ui/brushCrestFx.js（管をなぞる筆・一画ずつ増える紋・完成して脈打つ紋）
import { seen, say, busy, waver, colorOf, hud, face } from './common.js';
import { turnOf, distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'brushSensei';
const KEY = 'crest';

export const crestMech = {
  key: KEY, girl: ID, name: '淫紋',
  status: (st) => ({ label: st.done ? '淫紋（完成）' : `淫紋 ${st.strokes}/${st.max} 画`, detail: st.done ? '次の絶頂で収穫' : '' }),
  /** 絶頂で吸われるノードの上乗せ（combatDensity.climaxWebCount） */
  webMelt(st) {
    return Math.floor(st.strokes / Math.max(1, kitOf(this, ID).nodeEvery ?? 2));
  },
  /** 完成した紋の上で果てると、吸われる量が増える */
  climaxMul(st) {
    return st.done ? kitOf(this, ID).harvestMul ?? 1.5 : 1;
  },
  /** 完成した紋：溶けこんだノードは、ぜんぶ彼女へ */
  nodeTaker(st) {
    return st.done ? this.acaUnit(st) : null;
  },
  turn(st, girl) {
    const C = kitOf(this, ID);
    if (st.done || busy(this)) return;
    const turn = turnOf(this);
    // 見えていれば、strokeEvery ターンに 1 画（番は使わない。離れた所から、筆だけがのびてくる）
    if (seen(this, girl) && distTo(this, girl) <= (C.crestR ?? 6) && turn - st.lastAt >= (C.strokeEvery ?? 2)) { this.crestStroke(girl, 1); return; }
    if (turn - st.lastAt > (C.dryTurns ?? 12)) { say(this, girl, 'dry'); this.acaEnd(KEY, 'dry'); }
  },
  /** 果てた瞬間：完成した紋なら、紋が光って、彼女へ */
  climaxOpen(st) {
    if (!st.done) return;
    const girl = this.acaUnit(st);
    hud(this, KEY, 'harvest', { color: st.color });
    this.emit('se', { id: 'crestPulse', gain: 1.0 });
    note(this, '淫紋が光る……吸われる量が増えて、溶けたウェブも、紋を伝って', st.color, { size: 19, dy: 150, life: 2.4 });
    if (girl) this.later(0.6, () => say(this, girl, 'harvest'));
    log(this, `書き上がった淫紋の上で果てた（吸われる量 ×${kitOf(this, ID).harvestMul ?? 1.5}。濃さに溶けこんだウェブは、${st.name}へ）`);
  },
  /** 果て終わった：墨が流れて消える（書きかけも） */
  climaxEnd(st) {
    const girl = this.acaUnit(st);
    if (girl) say(this, girl, 'wash');
    this.acaEnd(KEY, 'wash');
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'wash' || why === 'killed') this.emit('se', { id: 'inkWash', gain: 0.8 });
    if (why === 'dry') { note(this, '書きかけの淫紋が、乾いて薄れた……', '#cfc4dc', { size: 15 }); log(this, '書きかけの淫紋が、乾いて消えた'); }
    if (why === 'killed') { note(this, '淫紋が、墨のように流れて消えた……', '#cfc4dc', { size: 16 }); log(this, `${st.name}が倒れて、淫紋は流れて消えた`); }
  },
  methods: {
    /** n 画書く（紋が無ければ、書きはじめる）。書いた画数を返す */
    crestStroke(e, n = 1) {
      if (!alive(this, e) || this.defeated) return 0;
      const C = kitOf(this, ID);
      const color = colorOf(this, e, '#ff6fa0');
      let st = this.aca(KEY);
      if (st && st.by !== e.id) return 0;   // ほかの先生の紋が、もうある
      if (!st) {
        st = this.acaStart(KEY, e, { strokes: 0, max: C.strokes ?? 5, lastAt: turnOf(this), done: false });
        log(this, `${e.name}が、濃さの管に淫紋を書きはじめた（見えていれば ${C.strokeEvery ?? 2} ターンに 1 画・${st.max} 画で完成。完成した紋の上で果てると、吸われる量が増え、溶けたウェブも彼女へ。見えない所では書けない）`);
      }
      if (st.done) return 0;
      face(this, e);
      let made = 0;
      for (let i = 0; i < n && st.strokes < st.max; i++) {
        st.strokes += 1;
        made += 1;
        const k = st.strokes;
        const at = 0.45 * i;
        this.later(at, () => {
          if (this.defeated || this.aca(KEY) !== st) return;
          hud(this, KEY, 'stroke', { color, strokes: k, max: st.max });
          this.emit('se', { id: 'brushStroke', gain: 0.9 });
          this.addDensity(C.strokeDensity ?? 8, { noMpCut: true });
        });
      }
      st.lastAt = turnOf(this);
      if (!made) return 0;
      if (st.strokes >= st.max) {
        st.done = true;
        this.later(0.45 * (made - 1) + 0.55, () => {
          if (this.defeated || this.aca(KEY) !== st) return;
          hud(this, KEY, 'done', { color });
          this.emit('se', { id: 'crestPulse', gain: 1.0 });
          note(this, `淫紋が、書き上がった……次の絶頂で、吸われる量 ×${C.harvestMul ?? 1.5}`, color, { size: 20, dy: 112, life: 2.4 });
          say(this, e, 'done');
          log(this, `淫紋が書き上がった（次に果てると、吸われる量 ×${C.harvestMul ?? 1.5}。溶けこんだウェブ ${crestMech.webMelt.call(this, st)} つも、${e.name}へ。果てるか、彼女を倒すまで消えない）`);
        });
      } else {
        if (Math.random() < 0.6) say(this, e, 'stroke');
        note(this, `淫紋 ${st.strokes}/${st.max} 画`, color, { size: 15, dy: 84, life: 1.3 });
      }
      this.emit('persist');
      return made;
    }
  }
};

export const brushSenseiKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'brCrest') this.crestStroke(e, 1);
    if (pl.skillId === 'brBig') this.crestStroke(e, kitOf(this, ID).bigStrokes ?? 2);
  },
  /** 誘い：受けると、すぐ一画。断ると、筆先で、宙に「ざこ」と書いて消す */
  choice(e, skillId, answer) {
    if (skillId !== 'brAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      this.crestStroke(e, 1);
      log(this, '最後の一画を、自分からお願いした（淫紋 +1 画）');
    } else if (answer === 'resist') {
      hud(this, KEY, 'air', { color: colorOf(this, e, '#ff6fa0'), text: 'ざこ' });
      this.emit('se', { id: 'brushStroke', gain: 0.6 });
      note(this, '筆先が、宙に「ざこ」と書いて、消した', '#ff6fa0', { size: 16 });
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
      if (a.skillId === 'brCrest') a.weight = st && (!mine || st.done) ? 0 : a.weight * (mine ? 2 : dist <= 4 ? 6 : 2);   // 紋が無ければ、まず書きはじめる
      if (a.skillId === 'brBig') a.weight *= mine && !st.done ? 2 : 1;
      if (a.skillId === 'brAsk') a.weight *= mine && !st.done && st.strokes >= st.max - 2 ? 2.5 : 0.8;   // あと少しで書き上がるとき
    }
  }
};
