// File: src/battle/companion/held.js
// つかまった仲間：穢れ・時間・危ない目・運ばれる・搾られるセリフ
import { kegareStage, COMPANIONS, BULLY_LINES, WITCH_LINES } from '../../data/companions.js';
import { CB } from './common.js';
import { COMPANION_MOANS } from '../../data/dialogue/companionMoans.js';
import { pickSafe } from '../../core/util.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { brainOf } from '../../data/girlBrains.js';
import { hasCharmAttr } from '../../data/charmAttrs.js';

export const companionHeldMethods = {
  // ================= 穢れ（2026-12-03） =================
  companionKegare(id) {
    return Math.max(0, Math.min(100, this.p.companions?.[id]?.kegare ?? 0));
  },

  /** 穢れが増える（段が上がったら知らせる） */
  companionKegareAdd(id, n, why = '') {
    if (!(n > 0)) return 0;
    const p = this.p;
    p.companions ??= {};
    const st = (p.companions[id] ??= { join: false, lost: false });
    const before = st.kegare ?? 0;
    st.kegare = Math.min(100, before + n);
    const s0 = kegareStage(before);
    const s1 = kegareStage(st.kegare);
    const C = COMPANIONS[id];
    if (s1 !== s0) {
      const a = this.companionUnit(id);
      if (a && this.exp.map.isVisible(a.tx, a.ty)) {
        const ab = this.body(a);
        this.fx({ type: 'callout', delay: 0.4, x: ab.x, y: this.head(a).y - 60, text: `穢れ：${s1.label}`, color: s1.color, size: 18, life: 2.0, rise: 8 });
        this.emit('se', { id: 'debuffDeepen', delay: 0.4, tx: a.tx, ty: a.ty, gain: 0.6, ally: true });   // 2026-12-11：SE（前は無音）
        this.fx({ type: 'burst', delay: 0.4, x: ab.x, y: ab.y - 30, shapes: ['heart', 'drop'], colors: [s1.color, '#ffffff'], count: 12, speed: [40, 110], size: [3, 7], life: 0.8, gravity: -40 });
      }
      this.emit('log', 'girlNote', { text: `${C.name}の穢れが「${s1.label}」になった（${why}）` });
    }
    this.emit('persist');
    return st.kegare - before;
  },

  /** 吸い尽くされるまでの秒（穢れが濃いほど、早い） */
  /** ターンに直した 1 秒（2026-12-11：仲間のドレインはリアルタイム。heldSecPerTurn 秒で 1 ターンぶん進む） */
  companionSecPerTurn() {
    return Math.max(0.2, CB(this).heldSecPerTurn ?? 1.2);
  },

  /**
   * 捕まって吸われているあいだ（adventurerUpdate から。リアルタイム。2026-12-11：前はターンごと）：
   *   climaxTurns ターンぶん（× heldSecPerTurn 秒）で果てさせられる。そのあいだも、レベルが少しずつ吸われる。魔女・✿の子・穢れで速まる（救出の儀式は別）
   */
  companionHeldTick(a, dt) {
    const st = a.adv;
    if (st.rescue || st.down > 0 || st.abducting) return;
    const e = st.binders[0];
    if (!e) return;
    const k = this.companionKegare(st.companion) / 100;
    const speed = (this.companionDrainMul?.(a) ?? 1) / Math.max(0.3, 1 - (CB(this).kegare?.drainCut ?? 0.45) * k);
    const step = (speed * dt) / this.companionSecPerTurn();   // この dt で進むターン
    st.heldTurns = (st.heldTurns ?? 0) + step;
    st.heldSpeed = speed;   // あと何ターンか（ui/npcTurnBanner.js）
    // 2026-12-06：捕まっているあいだ、毎ターン少しずつレベルが吸われる（前は果てるまで減らず、減っていないように見えた）。捧げの儀式の最中は ×riteMul
    const K = CB(this).climax ?? {};
    const id = st.companion;
    const s = this.companionState()?.[id];
    if (s && (K.turnLevel ?? 0) > 0) {
      // 端数はためておいて、まとめて減らす（数字は showSec 秒ごとに、まとめて出す）
      st.lvAcc = (st.lvAcc ?? 0) + K.turnLevel * step * (st.rite?.phase === 'rite' ? K.riteMul ?? 2 : 1);
      const before = this.companionLevel(id);
      const drop = Math.min(before - 2, Math.floor(st.lvAcc));
      if (drop > 0) {
        st.lvAcc -= drop;
        s.level = before - drop;
        st.level0 = s.level;
        st.lvShown = (st.lvShown ?? 0) + drop;
      }
      st.lvShowT = (st.lvShowT ?? 0) - dt;
      if (st.lvShowT <= 0 && st.lvShown > 0) {
        st.lvShowT = K.showSec ?? 1.0;
        if (this.exp.map.isVisible(a.tx, a.ty)) {
          this.fx({ type: 'damage', x: this.body(a).x + (Math.random() - 0.5) * 30, y: this.head(a).y - 40, text: `Lv -${st.lvShown}`, style: 'mp' });
          this.emit('se', { id: 'drainGulp', tx: a.tx, ty: a.ty, gain: 0.35, ally: true });   // 2026-12-11：仲間のレベルが吸われる、こくっ（数字といっしょに）
        }
        st.lvShown = 0;
      }
    }
    if (st.heldTurns >= this.companionClimaxTurns()) {
      st.heldTurns = 0;
      this.companionClimax(a, e);
    }
  },

  /**
   * 仲間の危機の音（2026-12-07。core/girlMotifSynth.companionPeril）：kind 'caught' | 'pulse' | 'brink' | 'fall' | 'taken'。
   *   遠くにいても maxDist マスより遠くには聞こえない（向きはそのまま）。吸っている子の「ちゅるっ」も重ねる
   */
  companionPerilSe(a, kind, k, { delay = 0, by = null } = {}) {
    const PR = this.B.audio?.companionPeril ?? {};
    const voice = a?.adv?.companion;
    this.emit('se', { id: 'companionPeril', delay, tx: a.tx, ty: a.ty, gain: PR.gain ?? 1, params: { k, voice, kind }, maxDist: PR.maxDist ?? 3 });
    const e = by ?? a.adv?.binders?.[0];
    if (e && (kind === 'pulse' || kind === 'brink')) this.emit('se', { id: 'companionSlurp', delay: delay + 0.25, tx: e.tx, ty: e.ty, gain: 0.8 + 0.4 * k, params: { k }, maxDist: (PR.maxDist ?? 3) + 1 });
  },

  /** 吸われ続けているあいだ（companionBoundTick から。リアルタイム）：深くなるほど、短い間隔で警報。果てる寸前に一度、強く */
  companionPerilTick(a, p, dt) {
    const PR = this.B.audio?.companionPeril ?? {};
    const st = a.adv;
    if (p < (PR.from ?? 0.45) || st.rescue) { st.perilT = 0; return; }
    if (p >= (PR.brinkAt ?? 0.8) && !st.perilBrink) {
      st.perilBrink = true;
      st.perilT = PR.everySec ?? 3.4;
      this.companionPerilSe(a, 'brink', p);
      return;
    }
    st.perilT = (st.perilT ?? 0) - dt;
    if (st.perilT > 0) return;
    const from = PR.from ?? 0.45;
    const u = Math.min(1, (p - from) / Math.max(0.01, 1 - from));
    st.perilT = (PR.everySec ?? 3.4) - ((PR.everySec ?? 3.4) - (PR.minSec ?? 1.6)) * u;
    this.companionPerilSe(a, 'pulse', p);
  },

  /** 果てさせられるまでのターン数 */
  companionClimaxTurns() {
    return Math.max(1, CB(this).climaxTurns ?? 50);
  },

  companionDrainSec(id, sec) {
    const k = this.companionKegare(id) / 100;
    return Math.max(8, sec * (1 - (CB(this).kegare?.drainCut ?? 0.45) * k));
  },

  /** 捕まって吸われているあいだ（adventurerUpdate から。リアルタイム）：喘ぎ（息と声・浮かぶ言葉）。穢れが濃いほど、早く甘く */
  companionBoundTick(a, prog, dt) {
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const st = a.adv;
    st.peakProg = Math.max(st.peakProg ?? 0, prog);
    const kg = this.companionKegare(id) / 100;
    const p = Math.min(1, prog + 0.3 * kg);   // 穢れが濃いほど、先の段へ
    this.companionPerilTick(a, p, dt);   // 仲間の危機の音（2026-12-07）
    st.moanT = (st.moanT ?? 0.6) - dt;
    if (st.moanT > 0) return;
    const M = CB(this).moan ?? {};
    st.moanT = ((M.slowSec ?? 3.0) - ((M.slowSec ?? 3.0) - (M.fastSec ?? 1.0)) * p) * (0.8 + 0.4 * Math.random());
    const stage = Math.min(3, Math.floor(p * 4));
    const kind = stage === 0 ? (Math.random() < 0.7 ? 'pant' : 'moan') : Math.random() < 0.35 + 0.15 * stage ? 'moan' : 'pant';
    const PR = this.B.audio?.companionPeril ?? {};
    const peril = p >= (PR.from ?? 0.45);
    this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: (M.gain ?? 0.8) * (0.7 + 0.5 * p) * (peril ? 1 + (PR.moanBoost ?? 0.9) * p : 1), params: { k: p, voice: id, kind }, maxDist: peril ? PR.maxDist ?? 3 : null });   // 危機：大きく・遠くても聞こえる（2026-12-07）
    const MO = COMPANION_MOANS[id];
    st.moanN = (st.moanN ?? 0) + 1;
    if (!this.exp.map.isVisible(a.tx, a.ty)) {   // 見えないところ（2026-12-11）：ときどき、ログに遠くの声
      if (MO?.far && Math.random() < (M.farChance ?? 0.22)) this.emit('log', 'girlNote', { text: pickSafe(MO.far) });
      return;
    }
    const witched = id === 'mage' && st.binders.some((b) => this.isWitch(b)) && Math.random() < 0.4;
    // 吸っている子の部位の喘ぎ（2026-12-11）：その子が何をしているかで、声が変わる
    const g = st.binders[0];
    let attr = ENEMIES_BY_ID[g?.speciesId]?.attr ?? g?.npcAttr ?? null;
    if (attr === 'all' || !MO?.attr?.[attr]) attr = pickSafe(Object.keys(MO?.attr ?? {}));
    const attrLines = MO?.attr?.[attr]?.[stage >= 2 ? 'late' : 'early'];
    const pool = Math.random() < (M.attrChance ?? 0.45) && attrLines?.length ? attrLines : [...(C.moan?.[stage] ?? []), ...(MO?.stage?.[stage] ?? [])];
    const text = st.rescue && Math.random() < 0.35 ? pickSafe(C.lines.ritualMoan) : witched ? pickSafe(C.lines.witchBound) : pickSafe(pool);
    if (!text) return;
    // ト書き（からだの様子）：narrEvery 回に 1 回。吹き出しの下に小さく・ログにも
    if (MO?.narr && st.moanN % (M.narrEvery ?? 3) === 0) {
      const narr = pickSafe(MO.narr[stage]);
      if (narr) {
        this.fx({ type: 'callout', delay: 0.35, x: this.body(a).x, y: this.body(a).y + 26, text: narr, color: '#ffd6ec', size: 13, life: 2.2, rise: 4 });
        this.emit('log', 'girlNote', { text: narr });
      }
    }
    const ab = this.body(a);
    const side = Math.random() < 0.5 ? -1 : 1;
    this.fx({ type: 'callout', x: ab.x + side * (70 + 40 * Math.random()), y: this.head(a).y - 10 - 40 * Math.random(), text, color: stage >= 2 ? '#ff7ab8' : C.ring, size: 14 + 3 * stage, life: 1.2 + 0.2 * stage, rise: 14, wobble: 0.02 + 0.03 * stage });
    if (stage >= 2 && Math.random() < 0.5) this.fx({ type: 'burst', x: ab.x, y: ab.y - 36, shapes: ['heart', 'drop'], colors: ['#ff9fd0', '#ffffff'], count: 3 + stage, speed: [20, 60], size: [3, 6], life: 0.7, gravity: -30 });
    if (Math.random() < (M.logChance ?? 0.45)) this.emit('log', 'girlNote', { text: `${C.name}「${text}」` });
    this.allyBanterOnDrain?.(a, stage);   // エロ味方が、吸われている仲間をからかう（2026-12-11。combatAllyBanter.js）
  },

  // ================= 女の子の AI（2026-12-03） =================
  /** その子が、仲間を狙う確率（adventurerTargetOf から） */
  companionHuntChance(e, a, dist, heroD) {
    const A = CB(this).ai ?? {};
    if (e.boss || e.decoyOf != null) return 0;   // ボス・分身は、仲間を狙わない（2026-12-03）
    if (e.girlLover) return Math.min(0.95, (A.base ?? 0.3) * (CB(this).lover?.huntMul ?? 2.5) * (this.bound ? A.heroBoundMul ?? 2.2 : 1));   // 女の子の弱いところを知っている子
    const hero = this.exp.hero;
    let c = A.base ?? 0.3;
    if (this.bound) c *= A.heroBoundMul ?? 2.2;                                                  // 主人公が捕まっている：いまのうち
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) >= 2) c *= A.strayMul ?? 1.6;                  // はぐれている
    c *= 1 + (A.kegareMul ?? 1) * (this.companionKegare(a.adv.companion) / 100);               // 穢れが濃い：甘い匂い
    const role = brainOf(e.speciesId).role;
    if (role === 'collector' || role === 'trickster' || role === 'teaser') c *= A.roleMul ?? 1.4;   // 拾い屋・くせ者・焦らし役は、横取りが好き
    if (this.exp.units.some((u) => u !== e && u.npcTarget === a && !u.npcHold)) c *= A.sharedMul ?? 0.5;   // もう狙っている子がいる
    if (dist < heroD) c *= 1.3;
    const s = this.companionState()?.[a.adv.companion];
    if ((s?.weakUntil ?? -1) > (this.exp.turnCount ?? 0)) c *= (CB(this).rescue?.weakHuntMul ?? 2);   // 取り戻したばかりで、とろけている
    if (a.adv.companion === 'mage' && this.isWitch(e)) c *= (CB(this).witch?.huntMul ?? 2) * (e.resonated ? 1.3 : 1);   // 魔女は、魔法使いちゃんが好き（共鳴したら、なおさら）
    if ((s?.jealousUntil ?? -1) > (this.exp.turnCount ?? 0)) c *= CB(this).monk?.jealousHuntMul ?? 1.8;   // スキンシップを見せつけた：やきもち（2026-12-04）
    if (e.fallenCompanion) c *= CB(this).fallen?.huntMul ?? 1.6;   // 堕ちた仲間は、いまの仲間も、こっちへ誘う
    return Math.min(0.9, c);
  },

  /** 引き離し（exploration.huntAdventurer から。敵の番）：捕まえた仲間を、主人公から引きずっていく。動いたら true */
  companionDrag(e, a) {
    const A = CB(this).ai ?? {};
    const ex = this.exp;
    const st = a.adv;
    if (st.rite?.phase === 'rite') return false;   // 捧げの儀式の最中（2026-12-04。combatNpcRite.js）：その場から動かない
    if (!st.companion || st.binders[0] !== e || (st.dragged ?? 0) >= (st.dragDest ? A.destMax ?? 12 : A.dragMax ?? 5) || Math.random() >= (st.dragDest ? A.destChance ?? 0.8 : A.dragChance ?? 0.55)) return false;
    // 捧げ先（泉・大釜・その子の部位の祭壇）があれば、そちらへ。着いたら捧げる（2026-12-03）
    if (st.dragDest === undefined) st.dragDest = this.companionDragDest(e);
    const dest = st.offered ? null : st.dragDest;
    if (dest && !st.rite) this.npcRiteMark?.(e, a, dest);   // 行き先を地図に（2026-12-04）
    if (dest && (chebyshev(a.tx, a.ty, dest.x, dest.y) <= 1 || chebyshev(e.tx, e.ty, dest.x, dest.y) <= 1)) { this.companionOffered(e, a, dest); return false; }
    // 吸っている子が先に立って、捧げ先へ近づく（無ければ主人公から離れる）。仲間は、あとから引きずられる（combatNpcRite.npcDragStep）
    if (!this.npcDragStep(e, a, dest)) return false;
    st.dragged = (st.dragged ?? 0) + 1;
    if (st.dragged === 1) {
      const C = COMPANIONS[st.companion];
      this.emit('log', 'girlNote', { text: st.dragDest ? `${e.name}が、${C.name}を${st.dragDest.kind === 'altar' ? this.altarLook?.(st.dragDest.attr)?.label ?? '祭壇' : st.dragDest.kind === 'fountain' ? '捧げの泉' : '魔女の大釜'}へ連れていく……着いたら、捧げられる（${e.name}を叩けば放す）` : `${e.name}が、${C.name}を主人公から引き離していく……（追いかけて、${e.name}を叩けば放す）` });
      if (ex.map.isVisible(a.tx, a.ty)) {
        const ab = this.body(a);
        this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 90, text: `${C.name}が、引きずられていく……！`, color: '#ff4fa3', size: 18, life: 1.6 });
        this.emit('se', { id: 'leashTug', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });   // 2026-12-11：SE（前は無音）
        this.speak(e, pickSafe(['こっち、来て♡ ……勇者さまには、見えないところで', 'ふふ、ふたりきりになろ？', 'ほら、勇者さまから離れちゃった♡', 'ここなら、声を出しても、勇者さまには届かないよ？', 'もっと奥へ……♡ だれにも見られないところで、ね']));
      }
    }
    return true;
  },

  // ================= いじめる台詞（2026-12-03） =================
  /** 女の子が、仲間をいじめる（見えていれば吹き出し） */
  companionBully(e, a, key) {
    const id = a?.adv?.companion;
    const L = BULLY_LINES[key];
    const line = pickSafe(Array.isArray(L) ? L : L?.[id]);
    if (!line || !this.exp.units.includes(e)) return;
    this.speak(e, line, { bubble: this.exp.map.isVisible(e.tx, e.ty) });
  },

  /** 仲間が吸われているあいだ（adventurerUpdate の台詞の番）：吸っている子がいじめる・ほかの子が主人公にささやく */
  companionDrainLine(a, e) {
    if (e.girlLover && Math.random() < 0.5) { this.companionBully(e, a, 'lover'); return; }
    if (Math.random() < 0.35) {
      const hero = this.exp.hero;
      const near = this.exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && u !== e && !u.npcHold && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2);
      if (near) { this.companionBully(near, a, 'toHero'); return; }
    }
    if ((this.companionKegare(a.adv.companion) >= 60) && Math.random() < 0.3) { this.companionBully(e, a, 'kegare'); return; }
    this.companionBully(e, a, 'drain');
  },

  // ================= 捧げる（泉・大釜・部位の祭壇。2026-12-03） =================
  /** 引き離す先：その子の部位の祭壇・泉・大釜のうち、近いもの（無ければ null。主人公から離れるだけ） */
  companionDragDest(e) {
    const A = CB(this).ai ?? {};
    const ex = this.exp;
    const out = [];
    for (const al of this.partAltars?.() ?? []) out.push({ kind: 'altar', x: al.x, y: al.y, attr: al.attr, altar: al, mine: hasCharmAttr(e.speciesId, al.attr) });
    const f = this.fountain?.();
    if (f) out.push({ kind: 'fountain', x: f.x, y: f.y, mine: true });
    for (const sp of this.carryDestSpots?.('cauldron') ?? []) out.push({ kind: 'cauldron', x: sp.at.x, y: sp.at.y, spot: sp, mine: true });
    const near = out.filter((d) => chebyshev(d.x, d.y, e.tx, e.ty) <= (A.destRange ?? 12)).sort((p, q) => (q.mine - p.mine) || chebyshev(p.x, p.y, e.tx, e.ty) - chebyshev(q.x, q.y, e.tx, e.ty));
    return near[0] ?? null;
  },

  /**
   * 吸い尽くされた（adventurerEmptied から）：果てる。レベルが levelLoss 下がり、まわりに雫をまき散らす。
   *   レベルが 1 になったら、吸っていた子にさらわれる（救出の階なら、もう戻らない）。まだ残っていれば、そのまま吸われ続ける（はじめから）
   */
  companionClimax(a, e, { loss = null, rite = false } = {}) {
    const K = CB(this).climax ?? {};
    const ex = this.exp;
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const cs = this.companionState() ?? {};
    const s = cs[id] ?? (cs[id] = { status: 'ACTIVE' });
    const st = a.adv;
    if (st.abducting) return true;   // もう連れ去られるところ（2026-12-03：同じ絶頂を、毎フレーム繰り返さない）
    const before = this.companionLevel(id);
    const after = Math.max(1, before - (loss ?? K.levelLoss ?? 1000));   // 捧げの絶頂（2026-12-06：儀式の終わり）は loss
    s.level = after;
    st.level0 = after;
    s.climaxes = (s.climaxes ?? 0) + 1;
    this.companionMemo(id, 'selfClimax');
    const vis = ex.map.isVisible(a.tx, a.ty);
    const ab = this.body(a);
    const th = this.theme(e);
    // 演出：主人公の絶頂と同じ流れ（白くはじける・ハートの輪・鼓動・レベルが落ちる・言葉）。画面全体は覆わない（ふちだけ）
    this.emit('anim', { unit: a, tag: 'hit' });
    this.later(0.5, () => { if (ex.units.includes(a)) this.emit('anim', { unit: a, tag: 'bound' }); });
    this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: 1.1, params: { k: 1, voice: id, kind: 'gasp' } });
    this.emit('se', { id: 'climaxPulse', delay: 0.15, tx: a.tx, ty: a.ty, gain: 0.95 });
    this.emit('se', { id: 'companionMoan', delay: 0.5, tx: a.tx, ty: a.ty, gain: 1.1, params: { k: 1, voice: id, kind: 'moan' } });
    this.emit('se', { id: 'lowMpHeartbeat', delay: 0.4, gain: 0.8 });
    this.companionPerilSe(a, 'fall', 1, { delay: 0.3, by: e });   // 仲間の危機（2026-12-07）：果てた。遠くても聞こえる
    st.perilBrink = false;
    if (vis) {
      this.fx({ type: 'wash', color: C.ring, alpha: 0.2, mode: 'edge', life: 1.6, inSec: 0.05 });
      this.fx({ type: 'wash', delay: 0.3, color: '#ff4fa3', alpha: 0.16, mode: 'edge', life: 1.4, inSec: 0.1 });
      for (let k = 0; k < 4; k++) this.fx({ type: 'ring', delay: 0.1 * k, x: ab.x, y: ab.y - 20, r: 60 + 40 * k, squash: 0.6, color: k % 2 ? '#ffffff' : C.ring, width: 6 - k, alpha: 0.9, life: 0.7 });
      this.fx({ type: 'burst', x: ab.x, y: ab.y - 30, shapes: ['heart', 'heartLine', 'drop', 'star'], colors: [C.ring, '#ff9fd0', '#ffffff', '#9fe3ff'], count: 46, speed: [120, 320], size: [4, 11], life: 1.2, gravity: 160, glow: true });
      this.fx({ type: 'glyph', x: ab.x, y: ab.y + 30, style: 'heart', color: '#ff4fa3', sub: C.ring, r: 90, life: 1.6, spin: 2.4 });
      this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 120, text: rite ? `${C.name}……捧げの絶頂――` : `${C.name}……絶頂――`, color: '#ff2d86', size: 28, life: 2.4, wobble: 0.07 });
      this.fx({ type: 'damage', delay: 0.5, x: ab.x, y: this.head(a).y - 70, text: `Lv${before} → Lv${after}`, style: 'mp' });
      this.later(0.6, () => { if (ex.units.includes(a)) this.speak(a, pickSafe(C.lines.climax ?? C.lines.plea)); });
      this.later(1.4, () => { if (ex.units.includes(e)) this.speak(e, pickSafe(BULLY_LINES.climax ?? BULLY_LINES.kegare)); });
    }
    // まき散らし：仲間のまわりに、雫（主人公が拾うと、仲間に戻る。女の子が拾うと育つ）
    this.later(0.45, () => { if (ex.units.includes(a)) this.npcSpill?.(a, K.spill ?? 6); });
    // 吸っていた子が育つ・仲間が穢れる
    for (const b of st.binders) if (ex.units.includes(b)) this.treeGain?.(b, K.webPts ?? { charm: 2, cruel: 2, tease: 2 }, b);
    this.companionKegareAdd(id, K.kegare ?? 10, '果てさせられた');
    if (id === 'mage' && this.isWitch(e) && !e.mageLearned) {   // 魔女が、魔法使いちゃんの術式を覚えた（2026-12-03）：強くなり、魔法の間が短くなる
      e.mageLearned = true;
      e.girlBoost = (e.girlBoost ?? 1) * (CB(this).witch?.learnBoost ?? 1.4);
      e.toughMul = (e.toughMul ?? 1) / (CB(this).witch?.learnTough ?? 1.3);   // 打たれ強く（HP ×）
      this.later(1.8, () => { if (ex.units.includes(e)) this.speak(e, pickSafe(WITCH_LINES.learned)); });
      // 演出：魔女の頭上に星の冠・足もとに大きな魔法陣・光の柱
      this.later(1.2, () => {
        if (!ex.units.includes(e) || !ex.map.isVisible(e.tx, e.ty)) return;
        const eb = this.body(e);
        this.fx({ type: 'glyph', x: eb.x, y: eb.y + 30, style: 'star', color: '#9b7bff', sub: '#ffd36b', r: 120, life: 2.2, spin: 1.6 });
        this.fx({ type: 'beam', from: { x: eb.x, y: eb.y + 20 }, to: { x: eb.x, y: eb.y - 280 }, color: '#9b7bff', width: 30, life: 1.4 });
        this.fx({ type: 'burst', x: eb.x, y: this.head(e).y - 20, shapes: ['star'], colors: ['#ffd36b', '#9b7bff', '#ffffff'], count: 30, speed: [60, 200], size: [4, 10], life: 1.2, gravity: -40, glow: true });
        this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 90, text: `${e.name}が、魔法使いちゃんの術式を覚えた――`, color: '#c9b8ff', size: 22, life: 2.6, wobble: 0.05 });
        this.emit('se', { id: 'ultimateCharge', tx: e.tx, ty: e.ty, gain: 0.8 });
      });
      this.emit('log', 'girlNote', { text: `${e.name}が、魔法使いちゃんの術式を覚えた（ずっと強く、打たれ強くなり、身代わり人形・ちいさくなあれ・堕落の儀式のすべてを、よく唱えるようになった）` });
    }
    this.emit('log', 'girlNote', { text: `${C.name}が、${e.name}に${rite ? '捧げの儀式で' : ''}果てさせられた（Lv${before} → Lv${after}・まわりに雫がこぼれた）${after <= 1 ? '……もう、力が残っていない。さらわれる' : `。Lv1 になると、さらわれる`}` });
    // 仲間が果てるのを見た主人公も、少し我慢が溶ける
    const cut = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (K.heroMp ?? 0.03) * this.defMul({ soft: true })));
    if (cut > 0 && vis) { this.hs.mp -= cut; const hb = this.body(ex.hero); this.fx({ type: 'damage', delay: 0.8, x: hb.x, y: this.head(ex.hero).y - 30, text: `我慢 -${cut}`, style: 'mp' }); }
    // レベル 1：さらわれる（救出の階なら、もう戻らない）
    if (after <= 1) {
      st.abducting = true;
      st.down = 99;   // 吸われるのは止まる（adventurerUpdate は倒れた冒険者を飛ばす）。連れ去られるまで、そのまま
      this.later(1.6, () => { if (ex.units.includes(a)) { st.down = 0; this.companionAbducted(a, e); } });
      return true;
    }
    // まだ残っている：吸われ続ける（はじめから。段・節目も、はじめから）
    st.vigor = 1;
    st.elapsed = 0;
    st.heldTurns = 0;
    st.phase = 0;
    st.stage = 0;
    st.peakProg = 0;
    this.emit('persist');
    return true;
  }
};
