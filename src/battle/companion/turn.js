// File: src/battle/companion/turn.js
// 仲間の番：戦う・魔法・助太刀・待つ
import { CB, COMPANION_POWERS } from './common.js';
import { chebyshev, bfsDistances } from '../../dungeon/gridMath.js';
import { climbOk } from '../../dungeon/levels.js';
import { COMPANIONS, COMPANION_IDS, kegareStage, BULLY_LINES } from '../../data/companions.js';
import { BUFFS } from '../buffs.js';
import { pickSafe } from '../../core/util.js';
import { CAST_LINES } from '../../data/dialogue/companionEvents.js';

export const companionTurnMethods = {
  // ================= 番ごと（exploration.adventurersAct） =================
  companionTurn(a, skip = null) {
    const ex = this.exp;
    const hero = ex.hero;
    const st = a.adv;
    const id = st.companion;
    const s = this.companionState()?.[id];
    const B = CB(this);
    if (!s) return;
    const turn = ex.turnCount ?? 0;
    if (st.binders.length) { st.wasBound = true; return; }   // 捕まっている：もがくだけ（吸っている子を叩くと放す）。吸われるのはリアルタイム（companionHeldTick。2026-12-11）
    st.heldTurns = 0;   // 放された：数えなおし
    if (st.peakProg > 0) { this.companionKegareAdd(id, Math.round((CB(this).kegare?.perBind ?? 14) * st.peakProg * (st.loverTouched ? CB(this).lover?.kegareMul ?? 1.5 : 1)), st.loverTouched ? '女の子の弱いところを、知られてしまった' : '捕まって吸われた'); st.peakProg = 0; st.loverTouched = false; }   // 放された：吸われたぶん、穢れる
    if (st.rescue || s.status === 'RESCUE') { st.wasBound = false; this.companionRescued(a); }   // 救出の階：さらった子が放した
    else if (st.wasBound) { st.wasBound = false; this.companionSay(a, 'freed'); }
    if (st.stun > 0) { st.stun -= 1; return; }
    if (this.companionHypnoTurn?.(a)) return;   // 催眠の鐘（2026-12-07。combatPlot.js）：数ターン、女の子の側
    if (this.companionClingCheck?.(a)) return;
    if (this.companionWhisper?.(a)) return;   // 堕ちかけの囁き（2026-12-05）：捕まった勇者さまの気持ちを、代わりに囁く（助けない）   // 再会の罠（2026-12-05。combatCompanionEvents.js）：からだが勝手に、勇者さまを抱きとめる
    // 取り戻したあと（2026-12-03）：とろけていて、1 番おきにしか歩けない・加護も魔法もかけられない
    if ((s.weakUntil ?? -1) > turn) {
      if (turn % 2 === 0) { if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) ex.stepTowardUnit(a, hero); }
      else if (Math.random() < 0.2) this.companionSay(a, 'weak');
      return;
    }
    // 加護・魔法（一定ターンごと。主人公のそば）
    const P = B[id] ?? {};
    s.buffT = (s.buffT ?? 0) + 1;
    const kg = this.companionKegare(id) / 100;
    if (s.buffT >= (P.every ?? 8) + Math.round((CB(this).kegare?.everyAdd ?? 4) * kg) && chebyshev(a.tx, a.ty, hero.tx, hero.ty) <= (P.range ?? 3) && !this.defeated) {
      s.buffT = 0;
      this.companionCast(a);
      return;
    }
    // 女の子が近づいてきた
    const near = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, a.tx, a.ty) <= 3 && ex.map.isVisible(u.tx, u.ty));
    if (near.length && turn - (s.warnTurn ?? -99) >= (B.warnEvery ?? 10)) { s.warnTurn = turn; this.companionSay(a, 'warn'); }
    if (a === skip) return;   // 主人公と入れ替わった
    // 純白のサキュバスに清められた仲間（2026-12-05。battle/girls/stage5/）：彼女を「聖女さま」と慕って、ときどき、そばへ寄っていく（主人公から、はぐれる）
    const saint = s.saintOf ? ex.units.find((u) => u.kind === 'enemy' && u.hp > 0 && u.speciesId === s.saintOf && chebyshev(u.tx, u.ty, a.tx, a.ty) <= 8) : null;
    if (saint && Math.random() < (B.saintPull ?? 0.3)) {
      if (chebyshev(saint.tx, saint.ty, a.tx, a.ty) > 1) ex.stepTowardUnit(a, saint);
      this.emit('anim', { unit: a, tag: 'trance' });
      if (turn - (s.saintTurn ?? -99) >= 8) {
        s.saintTurn = turn;
        const b = this.body(a);
        this.fx({ type: 'callout', x: b.x, y: this.head(a).y - 30, text: '聖女さま……♡', color: '#f0f0ff', size: 15, life: 1.6, rise: 6 });
        this.emit('log', 'girlNote', { text: `${a.name}が、勇者さまのそばを離れて、${saint.name}のほうへ寄っていく……` });
      }
      return;
    }
    // 堕ちかけ（穢れ 80〜）：近くの女の子に見とれて、立ち止まる（主人公から、はぐれる）
    if (kg >= (CB(this).kegare?.dazeAt ?? 0.8) && near.length && Math.random() < (CB(this).kegare?.dazeChance ?? 0.3)) {
      this.emit('anim', { unit: a, tag: 'trance' });
      if (turn - (s.dazeTurn ?? -99) >= 6) { s.dazeTurn = turn; this.companionSay(a, 'dazed'); }
      return;
    }
    // ついて歩く（となりにいれば、その場。女の子がとなりなら、主人公の反対側へ）
    const d = chebyshev(a.tx, a.ty, hero.tx, hero.ty);
    if (d > 1) { ex.stepTowardUnit(a, hero); return; }
    const adj = near.filter((u) => chebyshev(u.tx, u.ty, a.tx, a.ty) === 1);
    if (adj.length && Math.random() < (B.dodgeStep ?? 0.5)) {
      const D8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
      const far = (x, y) => Math.min(...adj.map((u) => chebyshev(u.tx, u.ty, x, y)));
      const c = D8.map(([dx, dy]) => ({ x: a.tx + dx, y: a.ty + dy })).filter((p) => ex.walk(p.x, p.y) && !ex.unitAt(p.x, p.y) && chebyshev(p.x, p.y, hero.tx, hero.ty) === 1 && far(p.x, p.y) > far(a.tx, a.ty)
        && climbOk(ex.map, a.tx, a.ty, p.x, p.y))[0];   // 2026-12-12：段差をよじ登らない
      if (c) { a.moveTo(c.x, c.y); ex.emit('unitStep', a); return; }
    }
    this.companionIdleTurn(a);   // となりで止まっている：しぐさ・スキンシップ（2026-12-04）
  },

  /** 加護・魔法：主人公にバフ（攻撃には加わらない） */
  companionCast(a) {
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const P = CB(this)[id] ?? {};
    const hero = this.exp.hero;
    if (id === 'mage' && this.mageHijack?.(a)) return;   // 近くの魔女に横取りされた（2026-12-03）
    const tier = this.companionCastTier?.(id) ?? 'pure';   // 穢れで、技が甘く・堕ちかけに（2026-12-05）
    const buffId = this.companionCastBuffId?.(id, tier) ?? C.buff;
    this.buffs.items = this.buffs.items.filter((b) => b.id === buffId || !b.id.startsWith(C.buff));   // 段が変わったら、前の段の技は消える
    this.buffs.add(buffId, P.buffTurns ?? 6);
    const d = this.nextDelay?.() ?? 0;
    const hb = this.body(hero);
    const ab = this.body(a);
    this.emit('anim', { unit: a, tag: 'cast', delay: d });
    this.fx({ type: 'flow', delay: d + 0.1, from: { x: ab.x, y: ab.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, shapes: ['star', 'heart'], colors: [C.ring, '#ffffff', C.color], count: 14, size: [4, 8], life: 0.5, arc: 30, glow: true });
    this.fx({ type: 'ring', delay: d + 0.45, x: hb.x, y: hb.y - 10, r: 56, squash: 0.55, color: C.ring, width: 4, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'damage', delay: d + 0.55, x: hb.x, y: this.head(hero).y - 26, text: BUFFS[buffId]?.label ?? C.role, style: tier === 'pure' ? 'heal' : 'heart' });
    this.emit('se', { id: 'priestCast', tx: a.tx, ty: a.ty, delay: d + 0.2, ally: true });
    this.emit('se', { id: 'buffGain', delay: d + 0.6 });
    const touch = this.companionCastTouch?.(a, tier, d);
    const tl = tier === 'pure' ? null : pickSafe(CAST_LINES[id]?.[tier]);
    if (tl) this.speak(a, tl, { bubble: this.exp.map.isVisible(a.tx, a.ty) });
    else this.companionSay(a, 'buff');
    this.emit('log', 'girlNote', { text: tier === 'pure' ? `${C.name}：${C.role}（${P.buffTurns ?? 6} ターン）`
      : `${C.name}：${BUFFS[buffId]?.label}（${BUFFS[buffId]?.desc}・${P.buffTurns ?? 6} ターン）${touch?.got ? `・我慢 ${touch.got > 0 ? '+' : ''}${touch.got}` : ''}${touch?.seen ? `・見ていた女の子 ${touch.seen} 人が寄ってくる` : ''}` });
    this.emit('persist');
  },

  /** リアルタイム（adventurerUpdate のおわり）：主人公が捕まった・限界・果てた を見て、声をあげる */
  companionTick(dt = 0) {
    this.companionFallenTick?.(dt);   // 堕ちた仲間（2026-12-04）：見つけた・昔を思い出しながら責める
    const cs = this.companionState();
    if (!cs) return;
    this.companionGuiltTick?.(dt);   // 見せつけ・遠くから呼ぶ・ふたりの声（2026-12-03）
    for (const id of COMPANION_IDS) {
      const s = cs[id];
      const a = s?.status === 'ACTIVE' ? this.companionUnit(id) : null;
      if (!a || a.adv.binders.length || !this.exp.map.isVisible(a.tx, a.ty)) continue;
      if (this.bound && this.companionSeenBound?.[id] !== this.bound) { (this.companionSeenBound ??= {})[id] = this.bound;   // 2026-12-03：セーブに入れない（拘束はユニットを指していて、保存できない）
        this.companionMemo(id, 'boundSeen');
        this.emit('anim', { unit: a, tag: 'panic' }); if (Math.random() < 0.8) this.later(0.6 + Math.random() * 0.6, () => this.companionSay(a, 'heroBound')); }   // あわてる（動揺の絵）
      const lim = Boolean(this.limitOn?.());
      if (lim && !s.seenLimit) { s.seenLimit = true; this.later(0.4, () => this.companionSay(a, 'heroLimit')); }
      if (!lim) s.seenLimit = false;
      const cl = Boolean(this.climax?.isClimax?.());
      if (cl && !s.seenClimax) { s.seenClimax = true; this.companionMemo(id, 'climaxSeen'); if (id === 'priest') this.companionWardDefiled(); this.later(1.0 + Math.random(), () => this.companionSay(a, 'heroClimax')); this.companionKegareAdd(id, CB(this).kegare?.watchClimax ?? 3, '果てるところを、見てしまった'); }
      if (!cl) s.seenClimax = false;
    }
  },

  /** 通せんぼ（planIntents のおわり）：仲間が捕まっていると、手の空いた子が、主人公と仲間のあいだをふさぐ */
  companionBlockPlan() {
    const A = CB(this).ai ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    if (!hero || this.bound || this.solo || this.defeated) return;
    const caught = ex.units.filter((u) => u.adv?.companion && u.adv.binders.length && chebyshev(u.tx, u.ty, hero.tx, hero.ty) >= 3);
    if (!caught.length) return;
    const a = caught.sort((p, q) => chebyshev(p.tx, p.ty, hero.tx, hero.ty) - chebyshev(q.tx, q.ty, hero.tx, hero.ty))[0];
    const turn = ex.turnCount ?? 0;
    const dist = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), a.tx, a.ty);
    const dAt = (x, y) => dist[y * ex.map.w + x] ?? -1;
    const D8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    // 主人公から仲間への道すじの、主人公寄りのマス（2〜3 歩目）
    const path = [];
    let cx = hero.tx;
    let cy = hero.ty;
    for (let i = 0; i < 3; i++) {
      const nx = D8.map(([dx, dy]) => ({ x: cx + dx, y: cy + dy })).filter((p) => dAt(p.x, p.y) >= 0 && dAt(p.x, p.y) < dAt(cx, cy)).sort((p, q) => dAt(p.x, p.y) - dAt(q.x, q.y))[0];
      if (!nx) break;
      if (i >= 1) path.push(nx);
      cx = nx.x;
      cy = nx.y;
    }
    if (!path.length) return;
    const free = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && u.planned && !u.tactic && !u.pendingSkill && !u.npcHold && !u.herdSlot && !u.perch
      && (u.intent?.kind === 'move' || u.intent?.kind === 'attack' || u.intent?.kind === 'idle') && !u.intent?.hold && !this.kitBusy(u) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (A.blockRange ?? 6) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1);
    const C = COMPANIONS[a.adv.companion];
    let n = 0;
    for (const p of path.slice(0, A.blockers ?? 2)) {
      if (!free.length) break;
      free.sort((u, v) => chebyshev(u.tx, u.ty, p.x, p.y) - chebyshev(v.tx, v.ty, p.x, p.y));
      const g = free.shift();
      g.herdSlot = { x: p.x, y: p.y, turn, guard: true };
      g.intent = { ...g.intent, kind: 'move', label: '通せんぼ', showMove: true, sub: `${C.name}のところへ行かせない（あいだをふさぐ）` };
      n += 1;
    }
    if (n && this.companionBlockSaid !== this.floorKey?.()) {
      this.companionBlockSaid = this.floorKey?.();
      const g = ex.units.find((u) => u.herdSlot?.guard && u.intent?.label === '通せんぼ');
      if (g) this.later(0.3, () => { if (ex.units.includes(g)) this.speak(g, pickSafe(['だーめ♡ あの子のところには、行かせない', 'ここは、通せんぼ♡', 'ほら、あの子の声……聞こえる？ ……でも、行かせてあげない', '助けたいなら、わたしを押しのけてみる？ ……できるかな♡', 'あの子より、こっちを見て？ ……ほら、足が止まった♡'])); });
      this.emit('log', 'girlNote', { text: `女の子たちが、${C.name}のところへ行かせまいと、あいだをふさいでいる（通せんぼ）` });
    }
    return n;
  },

  // ================= 仲間から奪う力（2026-12-03） =================
  /** 吸っている子が、仲間の力を奪う（拘束の段：npcBindPhase から。n＝1〜4）。さらった子は、次の階でも持っている */
  companionStealPower(e, a, n) {
    const cid = a.adv.companion;
    const list = COMPANION_POWERS[cid] ?? [];
    const lover = a.adv.binders.some((b) => b.girlLover);
    const i = lover ? (n === 1 ? 0 : n === 3 ? 1 : -1) : n === 2 ? 0 : n >= 4 ? 1 : -1;   // 女の子の弱いところを知っている子は、早く奪う
    if (i < 0 || !list[i]) return null;
    return this.companionGrantPower(e, cid, i);
  },

  /** 力を与える（quiet：救出の階で、さらった子に付け直すとき） */
  companionGrantPower(e, cid, i, { quiet = false } = {}) {
    const pw = COMPANION_POWERS[cid]?.[i];
    const key = `${cid}:${i}`;
    if (!pw || !e || (e.companionPowers ?? []).includes(key)) return null;
    e.companionPowers = [...(e.companionPowers ?? []), key];
    if (pw.ability && !(e.absorbed ?? []).includes(pw.ability)) e.absorbed = [...(e.absorbed ?? []), pw.ability];
    if (pw.tough) e.toughMul = (e.toughMul ?? 1) / pw.tough;   // HP で硬くなる（toughMul は小さいほど硬い。HP ×1/toughMul。combatElite.syncToughHp。2026-12-03：向きを直した）
    if (pw.boost) e.girlBoost = (e.girlBoost ?? 1) * pw.boost;
    if (quiet) return pw;
    const C = COMPANIONS[cid];
    this.emit('log', 'girlNote', { text: `${e.name}が、${C.name}から力を奪った：「${pw.name}」（${pw.desc}）` });
    if (this.exp.map.isVisible(e.tx, e.ty)) {
      const b = this.body(e);
      const th = this.theme(e);
      this.fx({ type: 'callout', delay: 0.5, x: b.x, y: this.head(e).y - 80, text: `${C.name}の力を奪った：「${pw.name}」`, color: C.ring, size: 19, life: 2.4, rise: 6 });
      this.fx({ type: 'swirl', delay: 0.3, x: b.x, y: b.y - 20, shapes: ['star', 'heart'], colors: [C.ring, th.main, '#ffffff'], count: 18, r0: 80, r1: 8, turns: 1.3, life: 0.9, size: [4, 8], glow: true });
      this.emit('se', { id: 'grow', delay: 0.3, tx: e.tx, ty: e.ty, gain: 0.7 });
    }
    this.later(1.0, () => this.companionBully(e, { adv: { companion: cid } }, 'stolen'));
    return pw;
  },

  /** となりで止まっている（companionTurn から）：ときどき、しぐさ。穢れが濃いと、女の子や主人公を見つめる。武闘家ちゃんは、くっついてくる */
  companionIdleTurn(a) {
    const ex = this.exp;
    const hero = ex.hero;
    const id = a.adv.companion;
    const s = this.companionState()?.[id];
    if (!s || this.bound || this.defeated) return;
    const turn = ex.turnCount ?? 0;
    const G = CB(this).gesture ?? {};
    if (id === 'monk') {
      const M = CB(this).monk ?? {};
      if (turn - (s.skinT ?? -99) >= (M.skinEvery ?? 9) && Math.random() < (M.skinChance ?? 0.35) && chebyshev(a.tx, a.ty, hero.tx, hero.ty) === 1) {
        s.skinT = turn;
        this.companionSkinship(a);
        return;
      }
    }
    if (turn - (s.gestT ?? -99) < (G.every ?? 6) || Math.random() >= (G.chance ?? 0.3)) return;
    s.gestT = turn;
    const kg = this.companionKegare(id);
    const lewd = kg >= (G.lewdAt ?? 40);
    let target = null;
    if (lewd) {
      const girls = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, a.tx, a.ty) <= (G.gazeRange ?? 6) && ex.map.isVisible(u.tx, u.ty));
      target = girls.length && Math.random() < 0.6 ? girls[0] : hero;   // 女の子に見とれる・主人公を熱っぽく見つめる
    }
    if (target) a.setDir?.(Math.sign(target.tx - a.tx), Math.sign(target.ty - a.ty));
    else a.setDir?.(0, 1);
    this.emit('anim', { unit: a, tag: lewd ? 'gesture_lewd' : 'gesture_pure' });
    if (!ex.map.isVisible(a.tx, a.ty)) return;
    if (Math.random() < (G.lineChance ?? 0.4)) this.companionSay(a, lewd ? 'gestureLewd' : 'gesturePure');
    if (lewd && target) {   // 見つめる先へ、小さなハート（主人公には重ねない：手前で消える）
      const ab = this.body(a);
      const tb = this.body(target);
      const C = COMPANIONS[id];
      this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 40 }, to: { x: ab.x + (tb.x - ab.x) * 0.55, y: ab.y - 50 + (tb.y - ab.y) * 0.55 }, shapes: ['heart'], colors: [kegareStage(kg).color, C.ring, '#ffffff'], count: kg >= 80 ? 8 : 5, size: [3, 6], life: 0.8, arc: 20 });
    }
  },

  /** 武闘家ちゃんのスキンシップ：主人公にくっつく（我慢が少し戻る）。見ていた女の子は、やきもちを焼いて、武闘家ちゃんを狙う */
  companionSkinship(a) {
    const ex = this.exp;
    const hero = ex.hero;
    const M = CB(this).monk ?? {};
    const s = this.companionState()?.monk;
    const C = COMPANIONS.monk;
    a.setDir?.(Math.sign(hero.tx - a.tx), Math.sign(hero.ty - a.ty));
    this.emit('anim', { unit: a, tag: 'skinship' });
    const heal = Math.min(this.hs.maxMp - this.hs.mp, Math.round(this.hs.maxMp * (M.skinMp ?? 0.03)));
    const vis = ex.map.isVisible(a.tx, a.ty);
    if (heal > 0) this.hs.mp += heal;
    if (vis) {
      const ab = this.body(a);
      const hb = this.body(hero);
      this.fx({ type: 'burst', delay: 0.2, x: (ab.x + hb.x) / 2, y: (ab.y + hb.y) / 2 - 50, shapes: ['heart', 'star'], colors: [C.ring, '#ffd6ec', '#ffffff'], count: 12, speed: [40, 120], size: [3, 7], life: 0.8, gravity: -50 });
      if (heal > 0) this.fx({ type: 'damage', delay: 0.4, x: hb.x, y: this.head(hero).y - 26, text: `我慢 +${heal}`, style: 'heal' });
      this.emit('se', { id: 'heartPop', delay: 0.15, tx: a.tx, ty: a.ty, gain: 0.7 });
      this.companionSay(a, 'skinship');
    }
    this.emit('log', 'girlNote', { text: `${C.name}が、くっついてきた${heal > 0 ? `（我慢 +${heal}）` : ''}` });
    const seen = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.boss && chebyshev(u.tx, u.ty, a.tx, a.ty) <= (M.jealousRange ?? 6) && ex.map.isVisible(u.tx, u.ty));
    if (!seen.length || !s) return;
    s.jealousUntil = (ex.turnCount ?? 0) + (M.jealousTurns ?? 8);   // やきもち：しばらく、武闘家ちゃんが狙われやすい
    const e = seen[0];
    this.later(1.0, () => { if (ex.units.includes(e)) this.speak(e, pickSafe(BULLY_LINES.jealous)); });
    this.later(1.9, () => { if (ex.units.includes(a)) this.companionSay(a, 'jealous'); });
    this.emit('log', 'girlNote', { text: `${e.name}に、見られていた……やきもちを焼かれて、しばらく${C.name}が狙われやすい` });
  }
};
