// File: src/battle/companion/watch.js
// 仲間が見ている：誘惑に負けた・自分から負けた・気まずさ・指輪・ささやき
import { CB } from './common.js';
import { COMPANIONS, COMPANION_IDS } from '../../data/companions.js';
import { hasCharmAttr } from '../../data/charmAttrs.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { brainOf } from '../../data/girlBrains.js';
import { pickSafe } from '../../core/util.js';

export const companionWatchMethods = {
  /** 着いた：仲間が捧げられる（穢れ・早く吸われる・捧げ先の子たちが育つ） */
  companionOffered(e, a, dest) {
    const A = CB(this).ai ?? {};
    const cid = a.adv.companion;
    const C = COMPANIONS[cid];
    const st = a.adv;
    st.offered = true;
    this.companionMemo(cid, 'offered');
    this.npcRiteBegin?.(e, a, dest);   // 捧げの儀式（2026-12-04。combatNpcRite.js）：あと何ターンで、さらわれる
    st.drainSec = Math.max(8, (st.drainSec ?? 35) * (A.offerDrainMul ?? 0.6));
    this.companionKegareAdd(cid, CB(this).kegare?.offer ?? 12, `${dest.kind === 'altar' ? this.altarLook?.(dest.attr)?.label ?? '祭壇' : dest.kind === 'fountain' ? '捧げの泉' : '魔女の大釜'}に捧げられた`);
    const label = dest.kind === 'altar' ? this.altarLook?.(dest.attr)?.label ?? '祭壇' : dest.kind === 'fountain' ? '捧げの泉' : '魔女の大釜';
    const pts = this.B.fountain?.offerPts ?? { charm: 1, cruel: 1, tease: 1 };
    const seen = new Set();
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf != null || seen.has(u.speciesId)) continue;
      if (dest.kind === 'altar' && !hasCharmAttr(u.speciesId, dest.attr)) continue;
      seen.add(u.speciesId);
      this.treeGain?.(u, pts, u);
    }
    if (dest.kind === 'altar' && dest.altar) dest.altar.offered = (dest.altar.offered ?? 0) + 2;
    if (dest.kind === 'fountain') { const f = this.fountain?.(); if (f) f.offered = (f.offered ?? 0) + 2; }
    if (dest.kind === 'cauldron' && dest.spot) {
      const pot = this.cauldronPot?.(dest.spot);
      if (pot) { pot.exp += Math.round(pot.need * (A.offerCauldron ?? 0.25)); if (pot.exp >= pot.need) this.later(1.2, () => this.cauldronSummon?.(dest.spot, e)); }
    }
    this.emit('log', 'girlNote', { text: `${C.name}が、${e.name}に${label}へ連れていかれ、捧げられている……（穢れ・早く吸われる。${dest.kind === 'altar' ? 'その部位の子' : '女の子たち'}が育つ）` });
    this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: 1, params: { k: 0.8, voice: cid, kind: 'gasp' } });
    if (!this.exp.map.isVisible(a.tx, a.ty)) return;
    const T = this.B.tile.size;
    const ab = this.body(a);
    const dp = this.spot(dest.x, dest.y, 10);
    this.fx({ type: 'beam', from: { x: ab.x, y: ab.y - 30 }, to: dp, color: C.ring, width: 10, life: 1.2 });
    this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 30 }, to: dp, shapes: ['heart', 'star', 'drop'], colors: [C.ring, '#ff9fd0', '#ffffff'], count: 18, size: [4, 8], life: 0.6, arc: 50, glow: true });
    this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 110, text: `${C.name}が、${label}に捧げられている……！`, color: '#ff4fa3', size: 20, life: 2.4, wobble: 0.05 });
    this.later(0.4, () => this.companionBully(e, a, 'offer'));
  },

  /** ハーレムの輪（ringFinale から）：となりにいる仲間も、輪の子に捕まる */
  companionRingCatch(girls) {
    const ex = this.exp;
    const hero = ex.hero;
    for (const a of ex.units.filter((u) => u.adv?.companion && !u.adv.binders.length && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1)) {
      const e = [...girls.slice(2), ...girls.slice(0, 2)].find((g) => ex.units.includes(g) && !g.npcHold && !g.boss && chebyshev(g.tx, g.ty, a.tx, a.ty) <= 1);   // シーンの主役（先頭の 2 人）は、あとに
      if (!e) continue;
      this.adventurerBind(e, a, { force: true });
      this.companionKegareAdd(a.adv.companion, CB(this).kegare?.ring ?? 6, 'ハーレムの輪に、いっしょに閉じこめられた');
      this.later(0.5, () => this.companionBully(e, a, 'ring'));
    }
  },

  // ================= 背徳感（2026-12-03） =================
  /** 見えている・捕まっていない仲間（主人公から range マス以内） */
  companionsWatching(range = 7) {
    const ex = this.exp;
    const hero = ex.hero;
    const cs = this.companionState() ?? {};
    return ex.units.filter((u) => u.adv?.companion && cs[u.adv.companion]?.status === 'ACTIVE' && !u.adv.binders.length && ex.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= range);
  },

  /** 1 仲間の目の前で、誘いを受けた（resolveChoice から）：仲間の反応・穢れ・見られた恥ずかしさで我慢が削られる */
  companionSawTempt(enemy, answer) {
    const K = CB(this).guilt ?? {};
    const list = this.companionsWatching(K.seeRange ?? 7);
    if (!list.length) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    list.forEach((a, i) => {
      this.later(0.9 + 0.7 * i, () => {
        if (!this.exp.units.includes(a)) return;
        this.emit('anim', { unit: a, tag: Math.random() < 0.5 ? 'panic' : 'trance' });
        if (a.adv.selfLossTurn !== (this.exp.turnCount ?? 0)) this.companionSay(a, 'sawTempt');   // 同じ番に、もう声をあげていれば言わない（2026-12-06：companionSawSelfLoss）
        this.companionMemo(a.adv.companion, 'tempt');
        this.companionKegareAdd(a.adv.companion, K.sawTemptKegare ?? 2, '誘いに乗るところを、見てしまった');
      });
    });
    const cut = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (K.sawTemptMp ?? 0.04) * list.length * this.defMul({ soft: true })));
    if (cut > 0) {
      this.hs.mp -= cut;
      this.later(1.0, () => {
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `${list.map((a) => a.name).join('と')}に、見られていた……`, color: '#ffb9dc', size: 18, life: 1.8 });
        this.emit('se', { id: 'watchedShame', gain: 0.8 });   // 2026-12-11：仲間に見られていた（前は無音）
        this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${cut}`, style: 'mp' });
      });
    }
    this.emit('log', 'girlNote', { text: `${list.map((a) => a.name).join('と')}の目の前で、${enemy.name}の誘いに${answer === 'timeout' ? '答えられなかった' : '乗ってしまった'}……（見られた恥ずかしさで、我慢 -${cut}）` });
  },

  /**
   * 主人公が、自分から負けに向かうのを見た（2026-12-06。combatClimax.selfLoss から）：見ている仲間が声をあげる（いつも。前は誘いに乗ったときだけ）。
   *   kind：statue（像の投げキッスをよけない）・sandwich（こすり合わせの間に入った）・giveUp（身を任せた）・そのほか。
   *   何度も見ていると、あきれた・悲しい声（selfLossAgain）。見られた恥ずかしさで、我慢が少し削れる。仲間も、少し穢れる
   */
  companionSawSelfLoss(kind = 'choice', pts = 1) {
    const K = CB(this).selfLoss ?? {};
    const list = this.companionsWatching(K.seeRange ?? 11);
    if (!list.length) return 0;
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    const key = kind === 'statue' ? 'selfLossStatue' : kind === 'sandwich' ? 'selfLossSandwich' : kind === 'giveUp' ? 'selfLossGiveUp' : 'selfLoss';
    // 話すのは、まだこの番に話していない子（ふだんは 1 人。重いとき・何度目かは、ふたりとも）
    const fresh = list.filter((a) => a.adv.selfLossTurn !== turn);
    if (!fresh.length) return 0;
    run.selfLossSeen ??= {};
    const both = kind === 'giveUp' || kind === 'sandwich' || pts >= (K.bothAt ?? 2);
    const talkers = both ? fresh : [fresh[(run.selfLossRot = ((run.selfLossRot ?? 0) + 1)) % fresh.length]];
    const hero = this.exp.hero;
    talkers.forEach((a, i) => {
      const id = a.adv.companion;
      a.adv.selfLossTurn = turn;
      const n = (run.selfLossSeen[id] = (run.selfLossSeen[id] ?? 0) + 1);
      this.later(0.6 + 0.8 * i, () => {
        if (!this.exp.units.includes(a)) return;
        a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
        this.emit('anim', { unit: a, tag: Math.random() < 0.6 ? 'panic' : 'trance' });
        const again = n >= (K.againFrom ?? 3) && Math.random() < (K.againChance ?? 0.45);
        this.companionSay(a, again ? 'selfLossAgain' : key);
        this.companionMemo(id, 'selfLoss');
        this.companionKegareAdd(id, K.kegare ?? 1, '主人公が自分から負けに向かうのを、見てしまった');
      });
    });
    const cut = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (K.mp ?? 0.02) * talkers.length * this.defMul({ soft: true })));
    if (cut > 0) {
      this.hs.mp -= cut;
      const hb = this.body(hero);
      this.fx({ type: 'damage', delay: 1.0, x: hb.x, y: this.head(hero).y - 30, text: `見られていた……我慢 -${cut}`, style: 'mp' });
      this.emit('se', { id: 'watchedShame', delay: 0.9, gain: 0.7 });   // 2026-12-11（前は無音）
    }
    return talkers.length;
  },

  /** 仲間の吸われる速さ（adventurerUpdate から）：女の子の弱いところを知っている子・主人公と同時に吸われている */
  companionDrainMul(a) {
    const K = CB(this);
    let m = 1;
    if (a.adv.binders.some((b) => b.girlLover)) { m *= K.lover?.drainMul ?? 1.6; a.adv.loverTouched = true; }
    if (this.bound) m *= K.guilt?.bothBoundMul ?? 1.15;
    if (a.adv.companion === 'mage' && a.adv.binders.some((b) => this.isWitch(b))) m *= K.witch?.drainMul ?? 1.4;   // 魔女の魔力が、混ざる
    if (a.adv.schemeShow) m *= this.schemeCfg?.()?.show?.drainMul ?? 1;   // 見せつけ（2026-12-07。combatPlot.js）
    m *= this.schemeNpcPairMul?.(a) ?? 1;   // 組み合わせの二人で同じ子を
    return m;
  },

  /** 3・6・10（companionTick から。リアルタイム）：見せつけ・遠くから呼ぶ・ふたりの声が重なる・加護を穢す */
  companionGuiltTick(dt) {
    const K = CB(this).guilt ?? {};
    const cs = this.companionState();
    if (!cs || !(dt > 0)) return;
    const ex = this.exp;
    const hero = ex.hero;
    this.companionCallT ??= {};
    this.companionShown ??= {};
    for (const id of COMPANION_IDS) {
      const s = cs[id];
      const a = s?.status === 'ACTIVE' || s?.status === 'RESCUE' ? this.companionUnit(id) : null;
      if (!a) continue;
      const C = COMPANIONS[id];
      // 3 見せつけ：主人公を拘束している子が、仲間に見せつける（拘束ごとに 1 回）
      if (this.bound && !a.adv.binders.length && ex.map.isVisible(a.tx, a.ty) && this.companionShown[id] !== this.bound) {
        this.companionShown[id] = this.bound;
        const e = this.bound.binders?.[0]?.unit;
        if (e && ex.units.includes(e) && Math.random() < (K.showOffChance ?? 0.75)) {
          this.later(1.6, () => {
            if (!this.bound || !ex.units.includes(a)) return;
            this.companionBully(e, a, 'showOff');
            this.later(1.4, () => {
              if (!ex.units.includes(a)) return;
              this.emit('anim', { unit: a, tag: 'trance' });
              this.companionSay(a, 'watched');
              this.companionKegareAdd(id, K.watchedKegare ?? 2, '見せつけられた');
            });
          });
        }
      }
      // 6 遠くから呼ぶ：主人公が拘束されているあいだ、ときどき（見えていなくても、声は届く）
      if (this.bound && !a.adv.binders.length) {
        this.companionCallT[id] = (this.companionCallT[id] ?? (K.callFirstSec ?? 2.5)) - dt;
        if (this.companionCallT[id] <= 0) {
          this.companionCallT[id] = (K.callEverySec ?? 7) * (0.8 + 0.4 * Math.random());
          const line = this.companionLine(id, 'callHero');
          if (line) {
            const hb = this.body(hero);
            const ab = this.body(a);
            const dx = ab.x - hb.x;
            const far = !ex.map.isVisible(a.tx, a.ty) || Math.abs(dx) > 260;
            this.fx({ type: 'callout', x: hb.x + Math.max(-300, Math.min(300, far ? Math.sign(dx || 1) * 300 : dx)), y: this.head(hero).y - 60 - 20 * Math.random(), text: `「${line}」`, color: C.ring, size: 15, life: 1.8, rise: 6 });
            this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: 0.45, params: { k: 0.3, voice: id, kind: 'gasp' } });
            this.emit('log', 'girlNote', { text: `${C.name}「${line}」` });
          }
        }
      } else if (!this.bound) this.companionCallT[id] = null;
      // 6 ふたりの声が重なる：主人公と仲間が、同時に吸われている（拘束ごとに 1 回、知らせる）
      if (this.bound && a.adv.binders.length && this.companionShown[`both:${id}`] !== this.bound) {
        this.companionShown[`both:${id}`] = this.bound;
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 160, text: `（${C.name}の声と、自分の声が……重なる）`, color: '#ff9fd0', size: 17, life: 2.4 });
        this.emit('log', 'girlNote', { text: `${C.name}も、同じときに吸われている……ふたりの声が重なって、${C.name}は少し早く吸われる` });
      }
    }
  },

  /** 10 加護を穢す：僧侶ちゃんの加護のなかで、果てた（companionTick の「果てた」から） */
  companionWardDefiled() {
    if (!this.buffs?.items?.some((b) => b.id.startsWith('priestWard'))) return false;
    const s = this.companionState()?.priest;
    const a = s?.status === 'ACTIVE' ? this.companionUnit('priest') : null;
    if (!a) return false;
    const K = CB(this).guilt ?? {};
    this.buffs.items = this.buffs.items.filter((b) => !b.id.startsWith('priestWard'));
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.emit('se', { id: 'companionPeril', gain: 0.9, params: { k: 0.6 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 1.2, x: hb.x, y: this.head(hero).y - 150, text: '僧侶ちゃんの加護を……穢してしまった', color: '#ffe9a8', size: 22, life: 2.4, wobble: 0.04 });
    this.fx({ type: 'ring', delay: 1.2, x: hb.x, y: hb.y - 10, r: 90, squash: 0.55, color: '#ff9fd0', width: 5, alpha: 0.9, life: 0.8 });
    this.later(2.0, () => { if (this.exp.units.includes(a)) { this.emit('anim', { unit: a, tag: 'panic' }); this.companionSay(a, 'wardDefiled'); } });
    this.companionKegareAdd('priest', K.wardKegare ?? 6, '加護のなかで、果てられた');
    s.buffT = -(K.wardPenaltyTurns ?? 6);   // しばらく、加護をかけられない（落ちこんでいる）
    this.emit('log', 'girlNote', { text: '僧侶ちゃんの加護のなかで、果ててしまった……加護は甘く濁って消え、僧侶ちゃんは、しばらく加護をかけられない' });
    this.emit('persist');
    return true;
  },

  /** 9 仲間が捕まった瞬間、主人公のそばの子が誘ってくる（adventurerBind から）。受けると、動けず・仲間が早く吸われる */
  companionLureOffer(a, binder) {
    const L = CB(this).lure ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    if (this.bound || this.solo || this.choice || this.defeated || Math.random() >= (L.chance ?? 0.6)) return false;
    const e = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u !== binder && u.decoyOf == null && !u.npcHold && !u.boss && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (L.range ?? 2) && ex.map.isVisible(u.tx, u.ty))
      .sort((p, q) => chebyshev(p.tx, p.ty, hero.tx, hero.ty) - chebyshev(q.tx, q.ty, hero.tx, hero.ty))[0];
    if (!e) return false;
    this.companionLurePending = { name: a.name };
    const ok = this.offerChoice(e, 'companionLure', (res) => this.companionLureAnswer(e, a, res));
    if (!ok) this.companionLurePending = null;
    return ok;
  },

  companionLureAnswer(e, a, { answer }) {
    const L = CB(this).lure ?? {};
    this.companionLurePending = null;
    const ex = this.exp;
    const hero = ex.hero;
    const hb = this.body(hero);
    if (answer === 'resist') {
      if (ex.units.includes(e)) this.speak(e, 'ふーん……あの子のほうが、大事なんだ');
      this.emit('log', 'girlNote', { text: `${e.name}の誘いを振り払った（${a.name}を助けに向かう）` });
      return;
    }
    const turns = answer === 'timeout' ? L.timeoutTurns ?? 1 : L.acceptTurns ?? 2;
    this.handleEvents(this.conditions.addStatus('pinned', turns), e, null);
    if (ex.units.includes(a)) a.adv.drainSec = Math.max(8, (a.adv.drainSec ?? 35) * (L.drainMul ?? 0.75));
    if (a.adv?.companion) this.companionKegareAdd(a.adv.companion, L.kegare ?? 3, '勇者さまが、助けに来てくれなかった');
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: `見とれて、動けない……（${turns} ターン。そのあいだに、${a.name}が……）`, color: this.theme(e).main, size: 19, life: 2.4 });
    if (ex.units.includes(e)) this.speak(e, answer === 'timeout' ? 'ほら、迷ってるうちに……あの子、どんどん吸われてくよ？' : 'いい子♡ ……あの子の声、聞こえないふりしてようね');
    this.emit('log', 'girlNote', { text: `${e.name}に見とれて、${a.name}を助けに行けなかった（${turns} ターン動けない・${a.name}は早く吸われる）` });
  },

  // ================= 女の子の弱いところを知っている子（2026-12-03） =================
  /** 階の始まり（仲間がいる階）：女の子の弱いところを知っている子が、1 人いることがある */
  companionLoverSetup() {
    const K = CB(this).lover ?? {};
    const ex = this.exp;
    if (!ex.units.some((u) => u.adv?.companion) || Math.random() >= (K.floorChance ?? 0.6)) return null;
    const pool = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.boss && !u.girlLover);
    if (!pool.length) return null;
    const pref = pool.filter((u) => ['teaser', 'collector', 'trickster'].includes(brainOf(u.speciesId).role));
    const u = pickSafe(pref.length && Math.random() < 0.7 ? pref : pool);
    u.girlLover = true;
    this.emit('log', 'girlNote', { text: `この階の${u.name}は、女の子の弱いところを知っている……（✿：仲間を狙いやすく、早く吸い、早く力を奪う）` });
    return u;
  },

  /** 主人公が捕まっている・果てているのを、この仲間が見ている（頭の上に目の印。ui/adventurerLabels.js） */
  companionWatchingHero(a) {
    const id = a?.adv?.companion;
    const s = id && this.companionState()?.[id];
    if (!s || s.status !== 'ACTIVE' || a.adv.binders.length || !this.exp?.hero) return false;
    if (!this.bound && !this.climax?.isClimax?.()) return false;
    const hero = this.exp.hero;
    return this.exp.map.isVisible(a.tx, a.ty) && chebyshev(a.tx, a.ty, hero.tx, hero.ty) <= (CB(this).guilt?.seeRange ?? 7);
  }
};
