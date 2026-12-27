// File: src/battle/girls/academy/fanserviceIdol.js
// #10 ファンサの軽音部アイドル（docs/academy/design.md 2-10）　胸・手　経験値を絶頂なしで搾る型
//   看板「手招き」：彼女が見えていると、fanEvery ターンに 1 回、主人公に向けて「ファンサ」（ハートの手・手招き・指さし のどれか）。番は使わない。
//     ファンサのたびに、EXP が小さなハートになって浮かび上がり、彼女の手のひらへ吸い寄せられる（その場で彼女へ）。
//     受けるほど「推し度」がたまる（oshiMax まで）。推し度 1 つにつき、吸い寄せる量 ×oshiMul。
//     推し度がいっぱい「ガチ恋」：手招きされると、ハートが 2 列で飛ぶ（量 2 倍）。
//   逃げ道：見えない所（fanR マスより遠く）にいれば、ファンサは届かない。推し度は、coolEvery ターンに 1 つ冷める。
//     推し度が 0 で、しばらく見えなければ、終わる。彼女を倒すと、ぜんぶ冷める
//   BGM は変えない・止めない
//   HUD の演出は ui/fanServiceFx.js（画面のはしから差しのべられる手・EXP から流れるハート・推し度の星）
import { seen, say, busy, waver, colorOf, hud, siphon, face } from './common.js';
import { turnOf, distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'fanserviceIdol';
const KEY = 'fanService';
const KINDS = ['heart', 'beckon', 'point'];
const KIND_NAME = { heart: 'ハートの手', beckon: '手招き', point: '指さし' };
const HIDE_TURNS = 3;   // 推し度 0 のまま、これだけ見えなければ、終わる

export const fanServiceMech = {
  key: KEY, girl: ID, name: 'ファンサ',
  status: (st) => ({ label: `推し度 ${st.oshi}/${st.max}${st.oshi >= st.max ? '（ガチ恋）' : ''}`, detail: `ファンサ ${st.n} 回` }),
  turn(st, girl) {
    const C = kitOf(this, ID);
    const turn = turnOf(this);
    // 冷める：coolEvery ターンに 1 つ
    if (st.oshi > 0 && turn - st.coolAt >= (C.coolEvery ?? 8)) {
      st.oshi -= 1;
      st.coolAt = turn;
      hud(this, KEY, 'cool', { color: st.color, oshi: st.oshi, max: st.max });
      if (Math.random() < 0.5) say(this, girl, 'cool');
    }
    const reach = seen(this, girl) && distTo(this, girl) <= (C.fanR ?? 7);
    if (!reach) {
      st.hidden += 1;
      if (st.oshi <= 0 && st.hidden >= HIDE_TURNS) this.acaEnd(KEY, 'unseen');
      return;
    }
    st.hidden = 0;
    if (busy(this)) return;
    if (turn - st.lastAt >= (C.fanEvery ?? 2)) this.fanService(girl);
  },
  end(st, why) {
    hud(this, KEY, 'off', { why });
    if (why === 'unseen') log(this, `${st.name}のファンサが、届かなくなった（推し度は、冷めきった）`);
    if (why === 'killed') { note(this, '推し度が、すうっと冷めた', '#cfc4dc', { size: 15 }); log(this, `${st.name}が倒れて、推し度は、ぜんぶ冷めた`); }
  },
  methods: {
    /** ファンサを始める（始めの 1 回も。kind：そのファンサの種類） */
    fanServiceStart(e, { kind = null } = {}) {
      if (!alive(this, e) || this.defeated) return null;
      const cur = this.aca(KEY);
      if (cur) { if (cur.by === e.id) this.fanService(e, { kind }); return cur.by === e.id ? cur : null; }
      const C = kitOf(this, ID);
      const turn = turnOf(this);
      const st = this.acaStart(KEY, e, { oshi: 0, max: C.oshiMax ?? 5, n: 0, lastAt: turn - 99, coolAt: turn, hidden: 0 });
      hud(this, KEY, 'on', { color: st.color, oshi: 0, max: st.max });
      note(this, 'ファンサ……見えているあいだ、EXP が、ハートになって吸い寄せられる', st.color, { size: 19, dy: 110, life: 2.2 });
      say(this, e, 'call');
      log(this, `${e.name}のファンサが始まった（見えていれば ${C.fanEvery ?? 2} ターンに 1 回。そのたびに、経験値が彼女へ。受けるほど「推し度」がたまって、量が増える（1 つで ×${C.oshiMul ?? 1.2}・${st.max} まで）。見えない所にいれば届かず、${C.coolEvery ?? 8} ターンに 1 つ冷める）`);
      this.fanService(e, { kind, quiet: true });
      return this.aca(KEY) === st ? st : null;
    },

    /** ファンサ 1 回。kind：heart・beckon・point（無ければ、順ぐり）。吸い寄せた経験値を返す */
    fanService(e, { kind = null, quiet = false } = {}) {
      if (!alive(this, e) || this.defeated) return 0;
      const st = this.aca(KEY);
      if (!st) return this.fanServiceStart(e, { kind }) ? this.aca(KEY)?.last ?? 0 : 0;
      if (st.by !== e.id) return 0;
      const C = kitOf(this, ID);
      const k = KINDS.includes(kind) ? kind : KINDS[st.n % KINDS.length];
      const gachi = st.oshi >= st.max;
      const rows = gachi && k === 'beckon' ? 2 : 1;   // ガチ恋：手招きで、ハートが 2 列
      const res = siphon(this, e, (C.fan ?? 0.25) * Math.pow(C.oshiMul ?? 1.2, st.oshi) * rows);
      const lost = res.lost ?? 0;
      st.n += 1;
      st.last = lost;
      st.lastAt = turnOf(this);
      st.coolAt = st.lastAt;
      const before = st.oshi;
      st.oshi = Math.min(st.max, st.oshi + 1);
      face(this, e);
      hud(this, KEY, 'fan', { color: st.color, kind: k, oshi: st.oshi, max: st.max, rows, lost });
      this.emit('se', { id: 'fanSparkle', gain: 0.85 });
      this.emit('se', { id: 'heartFloat', delay: 0.25, gain: 0.8 });
      if (!quiet) say(this, e, k);
      if (st.oshi > before) {
        if (st.oshi >= st.max) {
          note(this, 'ガチ恋……手招きで、ハートが 2 列', st.color, { size: 18, delay: 0.5 });
          this.later(0.9, () => say(this, e, 'gachi'));
        } else if (!quiet && Math.random() < 0.4) this.later(0.9, () => say(this, e, 'oshi'));
      }
      log(this, `${e.name}のファンサ（${KIND_NAME[k]}）：経験値が、ハートになって吸い寄せられた（EXP −${lost}・推し度 ${st.oshi}/${st.max}）`);
      this.emit('persist');
      return lost;
    },

    /** 推し度を n 上げる（誘いを受けた）・下げる（技の回想） */
    fanServiceOshi(e, n) {
      const st = this.aca(KEY) ?? this.fanServiceStart(e);
      if (!st || st.by !== e?.id) return 0;
      st.oshi = Math.max(0, Math.min(st.max, st.oshi + n));
      st.coolAt = turnOf(this);
      hud(this, KEY, n >= 0 ? 'oshi' : 'cool', { color: st.color, oshi: st.oshi, max: st.max });
      if (n > 0) this.emit('se', { id: 'fanSparkle', gain: 0.9 });
      return st.oshi;
    }
  }
};

export const fanserviceIdolKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'fiCall') this.fanServiceStart(e);
    if (pl.skillId === 'fiBig') {   // アンコール：すぐ、続けてファンサ
      const n = kitOf(this, ID).bigFans ?? 2;
      const st = this.fanServiceStart(e);   // ここで 1 回
      if (!st) return;
      for (let i = 1; i < n; i++) this.later(0.3 + 0.7 * i, () => { if (!this.defeated && this.aca(KEY) === st) this.fanService(e, { quiet: i > 0 }); });
    }
  },
  /** 誘い：受けると、推し度 +askOshi。断ると、ウインクしたまま固まって、ちょっと泣きそうに笑う */
  choice(e, skillId, answer) {
    if (skillId !== 'fiAsk') return;
    if (answer === 'accept' || answer === 'timeout') {
      const n = kitOf(this, ID).askOshi ?? 2;
      const now = this.fanServiceOshi(e, n);
      note(this, `最前列へ……推し度 +${n}`, colorOf(this, e, '#ff8fc0'), { size: 18 });
      log(this, `自分から、最前列へ（推し度 +${n} → ${now}）`);
    } else if (answer === 'resist') {
      hud(this, KEY, 'wink', { color: colorOf(this, e, '#ff8fc0') });
      note(this, 'ウインクしたまま固まって、ちょっと泣きそうに笑う', '#ff8fc0', { size: 16 });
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
      if (a.skillId === 'fiCall') a.weight = st ? (mine ? a.weight * 0.3 : 0) : a.weight * (dist <= 6 ? 7 : 2);   // 始まっていなければ、まず手招き（始まれば、番を使わずに続く）
      if (a.skillId === 'fiBig') a.weight *= st && !mine ? 0 : mine && st.oshi >= 3 ? 2 : 1;
      if (a.skillId === 'fiAsk') a.weight *= st && !mine ? 0.3 : mine && st.oshi < st.max ? 1.8 : 0.8;
    }
  }
};
