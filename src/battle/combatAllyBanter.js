// File: src/battle/combatAllyBanter.js
// Combat のメソッド群：エロ味方と仲間の掛け合い（2026-12-11。台詞は data/dialogue/allyBanter.js・数値は balance.lewdAllies.banter）
//   ・歩いているとき：ときどき、ふたりで言い合う（仲間の穢れが濃いと、仲間のほうが、エロ味方の側へ揺れる）
//   ・仲間が捕まった・吸われている：エロ味方がからかい、仲間が喘ぎながら言い返す
//   ・エロ味方が主人公を誘惑した・主人公が受け入れた・主人公が果てた：仲間が声をあげ、エロ味方が言い返す
//   主人公は話さない
import { chebyshev } from '../dungeon/gridMath.js';
import { LEWD_ALLIES } from '../data/lewdAllies.js';
import { COMPANIONS } from '../data/companions.js';
import { PAIR_BANTER, ALLY_ON_CAUGHT, CAUGHT_REPLY, COMP_ON_TEMPT, ALLY_RETORT, COMP_ON_CLIMAX } from '../data/dialogue/allyBanter.js';
import { pickSafe } from '../core/util.js';

const BB = (c) => c.B.lewdAllies?.banter ?? {};
const fill = (s, v) => String(s ?? '').replace(/\{(\w)\}/g, (_, k) => v[k] ?? '');

export const allyBanterMethods = {
  /** 階にいて、動ける仲間（捕まっていない・倒れていない） */
  banterCompanions({ free = true } = {}) {
    return (this.exp?.units ?? []).filter((u) => u.kind === 'adventurer' && u.adv?.companion && !(u.adv.down > 0) && (!free || !u.adv.binders?.length));
  },

  /** そのエロ味方のそばの、動ける仲間（range マス以内・見えている） */
  banterMateOf(a, range = BB(this).range ?? 5) {
    const vis = (u) => this.exp.map.isVisible(u.tx, u.ty);
    return this.banterCompanions().filter((c) => chebyshev(c.tx, c.ty, a.tx, a.ty) <= range && (vis(c) || vis(a)))
      .sort((p, q) => chebyshev(p.tx, p.ty, a.tx, a.ty) - chebyshev(q.tx, q.ty, a.tx, a.ty))[0] ?? null;
  },

  banterNames(a, c, g = null) {
    return { a: LEWD_ALLIES[a?.adv?.lewdAlly]?.short ?? '', c: COMPANIONS[c?.adv?.companion]?.name ?? '', g: g?.name ?? '' };
  },

  /** ひとこと。いなくなっていたら言わない */
  banterSay(u, line) {
    if (!u || !line || !this.exp?.units?.includes(u)) return;
    this.speak(u, line);   // 吹き出しとログ（combat.speak）
  },

  /** 台詞の並びを、間をあけて順に（[['a'|'c', 台詞], ...]） */
  banterPlay(a, c, seq, { gap = BB(this).gapSec ?? 1.7, delay = 0 } = {}) {
    const v = this.banterNames(a, c);
    seq.forEach(([who, line], i) => this.later(delay + i * gap, () => this.banterSay(who === 'a' ? a : c, fill(line, v))));
    return delay + seq.length * gap;
  },

  /** 仲間の穢れが濃い（エロ味方の側へ揺れている） */
  banterFallen(c) {
    return (this.companionKegare?.(c.adv.companion) ?? 0) >= (BB(this).fallenAt ?? 60);
  },

  /** 歩いているときの掛け合い（lewdAllyTurn から。番ごと） */
  allyBanterTurn(a) {
    const run = this.save.currentRun;
    const K = BB(this);
    if (!run || !this.lewdCanTease?.()) return false;
    const turn = this.exp.turnCount ?? 0;
    if (turn < (run.banterNext ?? 0)) return false;
    const c = this.banterMateOf(a);
    if (!c || Math.random() >= (K.walkChance ?? 0.45)) return false;
    const set = PAIR_BANTER[a.adv.lewdAlly]?.[c.adv.companion];
    if (!set) return false;
    const pool = this.banterFallen(c) && set.walkFallen?.length && Math.random() < 0.7 ? set.walkFallen : set.walk;
    // 同じ掛け合いを続けない
    run.banterSeen ??= {};
    const key = `${a.adv.lewdAlly}.${c.adv.companion}`;
    const seen = (run.banterSeen[key] ??= []);
    let idx = pool.map((_, i) => i).filter((i) => !seen.includes(`${pool === set.walk ? 'w' : 'f'}${i}`));
    if (!idx.length) { run.banterSeen[key] = []; idx = pool.map((_, i) => i); }
    const i = pickSafe(idx);
    run.banterSeen[key].push(`${pool === set.walk ? 'w' : 'f'}${i}`);
    run.banterNext = turn + (K.everyTurns ?? 7);
    this.banterPlay(a, c, pool[i]);
    if (pool === set.walkFallen) this.companionKegareAdd?.(c.adv.companion, K.fallenKegare ?? 1, `${LEWD_ALLIES[a.adv.lewdAlly]?.short}に、そそのかされた`);
    return true;
  },

  /** 仲間が吸われている（companionBoundTick の喘ぎから。リアルタイム）：エロ味方がからかい、仲間が言い返す */
  allyBanterOnDrain(c, stage) {
    const st = c.adv;
    const allies = this.lewdAllyUnits?.() ?? [];
    if (!allies.length || st.rescue) return;
    const K = BB(this);
    const a = allies.filter((u) => chebyshev(u.tx, u.ty, c.tx, c.ty) <= (K.watchRange ?? 7)).sort((p, q) => chebyshev(p.tx, p.ty, c.tx, c.ty) - chebyshev(q.tx, q.ty, c.tx, c.ty))[0];
    if (!a) return;
    const id = a.adv.lewdAlly;
    const g = st.binders?.[0] ?? null;
    const v = this.banterNames(a, c, g);
    const L = ALLY_ON_CAUGHT[id];
    // 捕まった：はじめの 1 回
    if (st.banterBind !== g) {
      st.banterBind = g;
      st.banterN = 0;
      st.banterBrink = false;
      this.later(0.6, () => this.banterSay(a, fill(pickSafe(L?.caught), v)));
      return;
    }
    st.banterN = (st.banterN ?? 0) + 1;
    // 果てる寸前：一度だけ
    if (stage >= 3 && !st.banterBrink) {
      st.banterBrink = true;
      this.later(0.4, () => this.banterSay(a, fill(pickSafe(L?.brink), v)));
      return;
    }
    // 吸われているあいだ：喘ぎ moanEvery 回に 1 回、からかい → 仲間の言い返し
    if (st.banterN % (K.moanEvery ?? 4) !== 0) return;
    this.later(0.5, () => this.banterSay(a, fill(pickSafe(L?.drain), v)));
    const R = CAUGHT_REPLY[st.companion];
    if (R && Math.random() < (K.replyChance ?? 0.75)) this.later(0.5 + (K.gapSec ?? 1.7), () => { if (c.adv.binders?.length) this.banterSay(c, fill(pickSafe(stage >= 2 ? R.late : R.early), v)); });
  },

  /** エロ味方が主人公を誘惑した（tempt）・主人公が受け入れた（accept）：そばの仲間が声をあげ、エロ味方が言い返す */
  allyBanterOnTempt(a, kind = 'tempt') {
    const K = BB(this);
    if (Math.random() >= (kind === 'accept' ? K.acceptChance ?? 0.8 : K.temptChance ?? 0.4)) return;
    const c = this.banterMateOf(a, K.seeRange ?? 7);
    if (!c) return;
    const T = COMP_ON_TEMPT[c.adv.companion];
    const fallen = this.banterFallen(c);
    const line = pickSafe(T?.[fallen ? `${kind}Fallen` : kind] ?? T?.[kind]);
    if (!line) return;
    const v = this.banterNames(a, c);
    const d = kind === 'accept' ? 1.4 : 1.0;
    this.later(d, () => this.banterSay(c, fill(line, v)));
    if (!fallen && Math.random() < (K.retortChance ?? 0.6)) this.later(d + (K.gapSec ?? 1.7), () => this.banterSay(a, fill(pickSafe(ALLY_RETORT[a.adv.lewdAlly]?.[kind]), v)));
    // 主人公が受け入れたのを見るほど、仲間は揺れる
    if (kind === 'accept') this.companionKegareAdd?.(c.adv.companion, K.acceptKegare ?? 1, `${LEWD_ALLIES[a.adv.lewdAlly]?.short}のお世話を受ける勇者を見た`);
  },

  /** 主人公が果てた（lewdAllyTick から）：仲間がつぶやき、エロ味方が追い打ち */
  allyBanterOnClimax(a) {
    const K = BB(this);
    const c = this.banterMateOf(a, K.seeRange ?? 7);
    if (!c) return;
    const v = this.banterNames(a, c);
    this.later(2.6, () => this.banterSay(c, fill(pickSafe(COMP_ON_CLIMAX[c.adv.companion]), v)));
    this.later(2.6 + (K.gapSec ?? 1.7), () => this.banterSay(a, fill(pickSafe(ALLY_RETORT[a.adv.lewdAlly]?.climax), v)));
  }
};
