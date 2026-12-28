// File: src/battle/girls/academy/padlockMaid.js
// #23 南京錠の地雷メイド（docs/academy/design.md 2-23）　胸・手　溜めて絶頂で収穫型（絶頂ロック）
//   看板「愛の南京錠」：濃さの管の先に、ハートの南京錠が、かちゃん、とかかる（lockTurns ターン。おあずけの札と同じ場所。札とは重ならない）。
//     ・絶頂できない（我慢が尽きれば「限界」には入る。止まるのは絶頂だけ）。濃さは下がらない
//     ・鍵を少しだけ回す：彼女が leakR マス以内にいると、leakEvery ターンに 1 回、すきまから とろみが ちょろっと漏れて、そのぶんの経験値が彼女へ
//     ・鍵をあけるのは、彼女だけ：誘いを受ける・ターンがたつ・拘束の中で底についたまま heldSec 秒。あいた瞬間、溜まった濃さで果てる。収穫は、ぜんぶ彼女へ
//   逃げ道：彼女を倒すと、鍵が落ちて、錠はひとりでに外れる（果てずに済む。濃さはそのまま）。錠は、かならず外れる（ターンでもあく）
//   HUD の演出は ui/padlockFx.js（管の先のハートの南京錠・回る鍵・すきまから漏れる細い筋・あく瞬間のハート）
import { say, busy, waver, colorOf, hud, siphon, face } from './common.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { turnOf, distTo, kitOf, log, note } from '../common.js';
import { alive } from '../../unitQuery.js';

const ID = 'padlockMaid';
const KEY = 'padlock';
const climaxing = (c) => Boolean(c.climax?.isClimax?.());

export const padlockMech = {
  key: KEY, girl: ID, name: '愛の南京錠',
  status(st) {
    return st.opened ? { label: '南京錠（あいた）', detail: '収穫は、ぜんぶ彼女へ' } : { label: `愛の南京錠（あと ${Math.max(0, st.until - turnOf(this))}）`, detail: '果てられない' };
  },
  /** あけてもらって果てる：収穫は、ぜんぶ彼女へ（combatAcademy.academyHarvester） */
  harvester(st) {
    return st.opened ? this.acaUnit(st) : null;
  },
  nodeTaker(st) {
    return st.opened ? this.acaUnit(st) : null;
  },
  turn(st, girl) {
    const turn = turnOf(this);
    if (st.opened) {
      // あいたあと：果てなかった（我慢が残っていた）なら、錠は外れて終わり
      if (turn > st.openedAt + 1 && !busy(this)) this.acaEnd(KEY, 'open');
      return;
    }
    if (turn > st.until) { if (!this.solo && !climaxing(this) && !this.defeated) this.padlockOpen(girl, 'expire'); return; }
    const C = kitOf(this, ID);
    const left = st.until - turn;
    hud(this, KEY, 'tick', { turns: left, color: st.color });
    if (!this.bound && [3, 1].includes(left)) note(this, `ハートの南京錠 あと ${left}`, st.color, { size: 15, dy: 70, life: 1.2 });
    if (busy(this)) return;
    if (distTo(this, girl) <= (C.leakR ?? 4) && turn - st.leakAt >= (C.leakEvery ?? 2)) this.padlockLeak(girl);
  },
  /** ほかで果てた（イベント・おねだり）：あけてもらっていない錠は、外れる */
  climaxOpen(st) {
    if (st.opened) {
      const girl = this.acaUnit(st);
      note(this, 'あいた錠から、ぜんぶ……鍵を持つ彼女へ', st.color, { size: 20, dy: 150, life: 2.4 });
      log(this, `ハートの南京錠をあけてもらって果てた（収穫は、どこにいても、ぜんぶ${girl?.name ?? st.name}へ）`);
      return;
    }
    this.acaEnd(KEY, 'climax');
  },
  climaxEnd(st) {
    this.acaEnd(KEY, 'harvest');
  },
  end(st, why) {
    if (why === 'killed') {
      hud(this, KEY, 'drop', { color: st.color });
      this.emit('se', { id: 'keyDrop', gain: 0.9 });
      note(this, '鍵が落ちて……ハートの南京錠が、ひとりでに外れた', '#d8c8b8', { size: 18, dy: 100, life: 2.0 });
      log(this, `${st.name}が倒れて、鍵が落ち、ハートの南京錠は外れた（果てずに済んだ。濃さと限界は、そのまま）`);
      return;
    }
    hud(this, KEY, 'off', { why });
  },
  methods: {
    /** 錠がかかっているか（副作用なし。mpFloor・mpSpent・canSoloScene・densityAction から）：あいた・切れた・階が違う・負けた なら false */
    padlockOn() {
      const st = this.aca?.(KEY);
      if (!st || st.opened || this.defeated) return false;
      if (turnOf(this) > st.until) return false;
      return (this.save.currentRun.floor ?? 1) === st.floor;
    },

    padlockLeft() {
      return this.padlockOn() ? Math.max(0, this.aca(KEY).until - turnOf(this)) : 0;
    },

    /** 濃さの管の先に、ハートの南京錠がかかる（札が貼られているあいだは、かけない） */
    padlockStart(e, turns = kitOf(this, ID).lockTurns ?? 10) {
      if (!alive(this, e) || this.defeated || this.sealOn?.() || this.lockOn?.()) return null;
      const color = colorOf(this, e, '#ff7ab8');
      let st = this.aca(KEY);
      if (st) return st.by === e.id && !st.opened ? st : null;
      st = this.acaStart(KEY, e, { until: turnOf(this) + turns, leakAt: turnOf(this), stuck: 0, opened: false, openedAt: 0, leaked: 0 });
      face(this, e);
      hud(this, KEY, 'on', { color, turns });
      this.emit('se', { id: 'padlockClick', gain: 1.0 });
      const hero = this.exp.hero;
      this.fx({ type: 'burst', x: this.body(hero).x, y: this.body(hero).y - 30, shapes: ['heart'], colors: [color, '#fff0f8'], count: 10, speed: [30, 90], size: [3, 7], life: 0.9, gravity: -20 });
      note(this, `愛の南京錠（${turns} ターン）……果てられない`, color, { size: 20, dy: 110, life: 2.2 });
      say(this, e, 'lock');
      log(this, `${e.name}に、経験値の濃さの管の先へ、ハートの南京錠をかけられた（${turns} ターン。我慢が尽きれば限界にはなるが、果てられない。濃さは下がらない。鍵をあけるのは彼女だけで、あいた瞬間の収穫は、ぜんぶ彼女へ。彼女を倒せば、果てずに外れる）`);
      this.emit('persist');
      return st;
    },

    /** 鍵を、少しだけ回す：すきまから とろみが漏れて、そのぶんの経験値が彼女へ（絶頂なしの、おあずけの搾り取り） */
    padlockLeak(e) {
      const st = this.aca(KEY);
      if (!st || st.opened || st.by !== e?.id || !alive(this, e) || this.defeated) return 0;
      const C = kitOf(this, ID);
      st.leakAt = turnOf(this);
      face(this, e);
      const res = siphon(this, e, C.leak ?? 0.5);
      st.leaked += res.lost ?? 0;
      this.addDensity(C.leakDensity ?? 6, { noMpCut: true });
      hud(this, KEY, 'leak', { color: st.color, lost: res.lost ?? 0 });
      this.emit('se', { id: 'keyTurn', gain: 0.9 });
      if (Math.random() < 0.6) say(this, e, 'leak');
      if (res.lost > 0) {
        const h = this.exp.hero;
        this.fx({ type: 'damage', x: this.body(h).x - 22, y: this.head(h).y - 6, text: `EXP -${res.lost}`, style: 'exp' });
      }
      log(this, `${e.name}が、鍵を少しだけ回した（錠のすきまから漏れたぶんの経験値は、彼女へ。濃さ +${C.leakDensity ?? 6}）`);
      return res.lost ?? 0;
    },

    /** 拘束の 1 秒（combatBind.boundSecond から）：錠の下で濃さが溜まる。底についたまま heldSec 秒たつと、彼女があけにくる */
    padlockBindSecond() {
      const st = this.aca?.(KEY);
      if (!st || st.opened || !this.bound || climaxing(this)) return;
      const girl = this.acaUnit(st);
      if (!girl) return;   // 倒れている：academyTurn・academyKilled が片づける
      if (!this.padlockOn()) { this.padlockOpen(girl, 'expire'); return; }
      const C = kitOf(this, ID);
      this.addDensity(C.heldDensity ?? 3, { noMpCut: true });
      if (this.hs.mp <= this.mpFloor()) {
        st.stuck = (st.stuck ?? 0) + 1;
        hud(this, KEY, 'strain', { color: st.color, k: Math.min(1, st.stuck / (C.heldSec ?? 8)) });
        if (st.stuck % 3 === 1) say(this, girl, 'held');
        if (st.stuck >= (C.heldSec ?? 8)) this.padlockOpen(girl, 'held');
      } else st.stuck = 0;
    },

    /**
     * 彼女が、鍵をあける（why：ask 誘いを受けた・expire ターンがたった・held 拘束の中で、底についたまま）。
     *   あいた瞬間、溜まった濃さで果てる。収穫は、ぜんぶ彼女へ（harvester）。我慢が残っていれば、どっと削れる
     */
    padlockOpen(e, why = 'expire') {
      const st = this.aca(KEY);
      if (!st || st.opened || this.defeated) return false;
      const girl = alive(this, e) ? e : this.acaUnit(st);
      if (!girl) { this.acaEnd(KEY, 'killed'); return false; }
      st.opened = true;
      st.openedAt = turnOf(this);
      const hero = this.exp.hero;
      const hb = this.body(hero);
      hud(this, KEY, 'open', { color: st.color });
      this.emit('se', { id: 'padlockOpen', gain: 1.0 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: why === 'ask' ? '鍵を、あけてもらった……！' : '鍵が、あいた……！', color: '#ff4fa3', size: 24, life: 2.0, wobble: 0.08 });
      this.fx({ type: 'heartBurst', x: hb.x, y: hb.y - 30, size: 240, life: 1.0 });
      this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.28, mode: 'edge', life: 1.2, inSec: 0.1 });
      say(this, girl, 'open');
      this.emit('persist');
      if (this.bound) {
        // 拘束の中：底についていれば、そのまま果てる（次の確かめで）。収穫は、拘束している子ではなく、鍵の彼女へ
        if (this.hs.mp <= Math.max(1, Math.round(this.hs.maxMp * 0.1))) this.hs.mp = 0;
        log(this, `${girl.name}が、ハートの南京錠をあけた。溜まっていたぶんが、どっとあふれる（収穫は、ぜんぶ彼女へ）`);
        return true;
      }
      if (this.limitOn?.() || why === 'ask') {
        // 限界（か、自分から頼んだ）：止められていた絶頂が、その場で、彼女のシーンに
        this.later(0.5, () => {
          if (this.bound || this.solo || this.defeated || !alive(this, girl) || this.aca(KEY) !== st) return;
          const prev = this.begging;
          this.begging = true;   // 限界の決まりの外（錠があいて、止められていたぶん）
          try { this.startSoloScene([girl], { skillName: '愛の南京錠', kind: 'skill', caption: 'ハートの南京錠があいて、溜まっていたぶんが、ぜんぶ彼女へ' }); } finally { this.begging = prev; }
        });
        log(this, `${girl.name}が、ハートの南京錠をあけた。止められていた絶頂が、溜まった濃さのまま、彼女の前で`);
        return true;
      }
      // まだ我慢が残っている：どっと削れる（濃さもあふれる）
      const cut = Math.round(this.hs.maxMp * 0.3 * this.defMul({ e: girl ?? null }));
      const room = this.mpRoom();
      this.hs.mp -= Math.min(room, cut);
      this.addDensity(20, { noMpCut: true });
      this.fx({ type: 'damage', delay: 0.3, x: hb.x + 24, y: this.head(hero).y - 20, text: `我慢 -${Math.min(room, cut)}`, style: 'mp' });
      log(this, `${girl.name}が、ハートの南京錠をあけた。溜まっていたぶんが押しよせて、我慢がどっと削れた`);
      this.mpSpent?.();   // 尽きたら、いつもどおり限界へ
      return true;
    }
  }
};

export const padlockMaidKit = {
  id: ID,
  skillHit(e, pl) {
    if (pl.skillId === 'pkLock') this.padlockStart(e);
    if (pl.skillId === 'pkBig') {   // ずっといっしょ：鍵を、少し回す（錠が無ければ、かける）
      const st = this.aca(KEY);
      if (st?.by === e.id && !st.opened) this.padlockLeak(e);
      else if (!st) this.padlockStart(e);
    }
  },
  /** 誘い：受けると、その場で鍵があく（自分から。堕ち度が大きい）。断ると、鍵をぎゅっと握って、笑顔のまま黙る */
  choice(e, skillId, answer) {
    if (skillId !== 'pkAsk') return;
    const st = this.aca(KEY);
    const mine = st?.by === e.id && !st.opened;
    if (answer === 'accept' || answer === 'timeout') {
      if (!mine) { this.padlockStart(e); return; }   // 錠が無い：まず、かけてもらう
      this.fallSting?.(kitOf(this, ID).askFall ?? 0.5);
      log(this, 'あけてほしいと、自分から頼んだ（彼女の前で）');
      this.padlockOpen(e, 'ask');
    } else if (answer === 'resist') {
      if (mine) hud(this, KEY, 'waver', { color: st.color });
      note(this, '鍵をぎゅっと握って、笑顔のまま黙る', '#ff7ab8', { size: 16 });
      waver(this, e);
    }
  },
  killed(e) {
    this.academyKilled?.(e);
  },
  weights(e, actions, dist) {
    const st = this.aca(KEY);
    const mine = st?.by === e.id && !st.opened;
    const blocked = Boolean(st) || Boolean(this.sealOn?.()) || Boolean(this.lockOn?.());
    const hero = this.exp.hero;
    const near = chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 4;
    for (const a of actions) {
      if (a.skillId === 'pkLock') a.weight = blocked ? 0 : a.weight * (dist <= 3 ? 6 : 2);   // 錠が無ければ、まず かける
      if (a.skillId === 'pkBig') a.weight *= mine ? 2 : blocked ? 0.4 : 1;
      if (a.skillId === 'pkAsk') a.weight *= mine && near ? 2.2 : 0.6;
    }
  }
};
