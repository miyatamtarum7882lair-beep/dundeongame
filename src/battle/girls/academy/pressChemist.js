// File: src/battle/girls/academy/pressChemist.js
// #11 のしかかりの化学部長（docs/academy/design.md 2-11）　胸　こぼし型
//   看板「乳圧」：左下の濃さの管と 2 つのオーブの上に、ラテックスに包まれた大きな胸が、上からずっしりと乗る。
//     ターンごとに、少しずつ体重をかけていく（stages 段）。段ごとに、オーブがむにゅっと押しつぶされて、雫が押し出される（経験値の雫が、段の数だけ床へ。踏めば拾い戻せる）。
//     最後の段は、ぎゅうっと押しきって、ノードの雫も finalNodes。そのあと、ふっと持ち上がって離れる。次に乗せるまで pressEvery ターン。
//   逃げ道：となり（leaveR マス）から離れると、持ち上がる。彼女を倒すと、どく
//   オーブを、ほかの子が押さえているときは、乗せられない
//   HUD の演出は ui/bustPressFx.js（上からかぶさる胸・押しつぶされるオーブ・押し出される雫）
import { cfg, turnOf, distTo, alive, say, note, log, busy, waver, colorOf, hud, spillNodes, face, orbHeld } from './common.js';

const ID = 'pressChemist';
const KEY = 'bustPress';

const free = (c) => !orbHeld(c, 'level', KEY) && !orbHeld(c, 'web', KEY);

export const bustPressMech = {
  key: KEY, girl: ID, name: '乳圧',
  status: (st) => ({ label: `乳圧 ${st.stage}/${st.max} 段`, detail: `雫 ${st.drops}` }),
  turn(st, girl) {
    if (busy(this) || st.done) return;
    if (distTo(this, girl) > (cfg(this, ID).leaveR ?? 1)) { say(this, girl, 'away'); this.acaEnd(KEY, 'away'); return; }
    this.bustPressAdd(girl, 1);
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'away') { note(this, '胸の下から、抜け出した', '#cfc4dc', { size: 15 }); log(this, `${st.name}から離れて、胸の下から抜け出した`); }
    if (why === 'killed') log(this, `${st.name}が倒れて、胸がどいた`);
    if (why === 'done') log(this, `${st.name}が、胸を持ち上げた（${st.stage} 段・雫 ${st.drops}）`);
  },
  methods: {
    /** 乗せる：管と 2 つのオーブの上に、胸が、ずっしり（まだ、体重はかけていない） */
    bustPressStart(e) {
      if (!alive(this, e) || this.defeated) return null;
      const cur = this.aca(KEY);
      if (cur) return cur.by === e.id ? cur : null;
      if (!free(this)) return null;   // オーブを、ほかの子が押さえている
      const C = cfg(this, ID);
      const color = colorOf(this, e, '#ff5f8f');
      face(this, e, 'attack');
      e.pressAt = turnOf(this);
      const st = this.acaStart(KEY, e, { stage: 0, max: C.stages ?? 3, drops: 0, done: false });
      hud(this, KEY, 'on', { color, stage: 0, max: st.max });
      this.emit('se', { id: 'bustLand', gain: 1.0 });
      this.emit('se', { id: 'latexSqueak', delay: 0.3, gain: 0.7 });
      note(this, '乳圧……ターンごとに、体重がかかって、雫が押し出される', color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'press');
      log(this, `${e.name}の胸が、濃さの管と 2 つのオーブの上に乗った（ターンごとに 1 段。段の数だけ、経験値の雫が床へ押し出される。${st.max} 段目は、ノードの雫も。${C.leaveR ?? 1} マスより離れれば、抜け出せる）`);
      return st;
    },

    /** 体重をかける：n 段。押し出された雫の数を返す */
    bustPressAdd(e, n = 1) {
      if (!alive(this, e) || this.defeated) return 0;
      const st = this.aca(KEY) ?? this.bustPressStart(e);
      if (!st || st.by !== e.id || st.done) return 0;
      const C = cfg(this, ID);
      let total = 0;
      for (let i = 0; i < n && st.stage < st.max; i++) {
        st.stage += 1;
        const final = st.stage >= st.max;
        const made = this.spillFrom(e, st.stage, {
          label: final ? '最大荷重……押しきられた' : `乳圧 ${st.stage} 段……押し出された`, noCallout: i > 0,
          log: `${e.name}の乳圧（${st.stage}/${st.max} 段）：オーブが押しつぶされて、経験値の雫が床に押し出された（踏めば拾い戻せる。女の子に拾われると、その子が育つ）`
        }) ?? 0;
        total += made;
        st.drops += made;
        let nodes = 0;
        if (final) {
          nodes = spillNodes(this, e, C.finalNodes ?? 1);
          if (nodes) log(this, `最大荷重：ウェブのノードも ${nodes} つ、床に押し出された（拾われると戻らない）`);
        }
        hud(this, KEY, 'stage', { color: st.color, stage: st.stage, max: st.max, final, nodes });
        this.emit('se', { id: 'latexSqueak', delay: 0.25 * i, gain: 0.8 + 0.1 * st.stage });
        this.emit('se', { id: 'orbSquish', delay: 0.1 + 0.25 * i, gain: 0.7 + 0.1 * st.stage });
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

/** 次に乗せるまで、まだ間がある */
const cooling = (c, e) => e.pressAt != null && turnOf(c) - e.pressAt < (cfg(c, ID).pressEvery ?? 5);

export const pressChemistKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'pcPress') this.bustPressStart(e);
    if (pl.skillId === 'pcBig') this.bustPressAdd(e, cfg(this, ID).bigStages ?? 2);   // 最大荷重：すぐ 2 段
  },
  /** 誘い：受けると、すぐ 1 段。断ると、胸から手を離して、マスクの奥で笑う */
  choice(e, skillId, answer) {
    if (skillId !== 'pcAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      if (this.bustPressAdd(e, 1) || this.aca(KEY)?.by === e.id) log(this, 'うなずいて、自分から、胸の下へ（すぐ 1 段）');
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
      if (a.skillId === 'pcPress') a.weight = st || blocked || cooling(this, e) ? 0 : a.weight * (dist <= 1 ? 7 : 2);   // 間があいたら、まず乗せる
      if (a.skillId === 'pcBig') a.weight *= blocked || (st && !mine) ? 0 : mine ? 2 : cooling(this, e) ? 0.4 : 1.2;
      if (a.skillId === 'pcAsk') a.weight *= blocked || (st && !mine) ? 0.3 : mine ? 2 : 0.8;
    }
  }
};
