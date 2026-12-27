// File: src/battle/companion/witch.js
// 魔女の仲間：共鳴・魔法の強め・乗っ取り
import { CB } from './common.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { pickSafe } from '../../core/util.js';
import { WITCH_LINES } from '../../data/companions.js';

export const companionWitchMethods = {
  // ================= 魔女と魔法使いちゃん（2026-12-03） =================
  isWitch(e) {
    return Boolean(e?.kind === 'enemy' && (CB(this).witch?.species ?? []).includes(e.speciesId));
  },

  /** 魔法使いちゃんのユニット（いれば。捕まっていても） */
  mageUnit() {
    const s = this.companionState()?.mage;
    return s && (s.status === 'ACTIVE' || s.status === 'RESCUE') ? this.companionUnit('mage') : null;
  },

  /** 共鳴：魔女が、魔法使いちゃんの近く（resRange マス）にいる。魔法使いちゃんを捕まえていれば、なおさら */
  witchResonant(e) {
    if (!this.isWitch(e) || e.hp <= 0) return false;
    const a = this.mageUnit();
    return Boolean(a && (a.adv.binders.includes(e) || chebyshev(a.tx, a.ty, e.tx, e.ty) <= (CB(this).witch?.resRange ?? 5)));
  },

  /** 共鳴の演出（番ごと）：魔女と魔法使いちゃんのあいだに、魔力の糸。はじめて共鳴した魔女は、知らせる */
  witchResonanceFx() {
    const ex = this.exp;
    const a = this.mageUnit();
    if (!a) return;
    const ab = this.body(a);
    for (const w of ex.units) {
      if (!this.witchResonant(w) || !ex.map.isVisible(w.tx, w.ty)) continue;
      const wb = this.body(w);
      this.fx({ type: 'beam', from: { x: ab.x, y: ab.y - 34 }, to: { x: wb.x, y: wb.y - 34 }, color: '#9b7bff', width: 3, life: 0.9 });
      this.fx({ type: 'burst', x: wb.x, y: wb.y - 40, shapes: ['star', 'dot'], colors: ['#9b7bff', '#e3d8ff'], count: 5, speed: [20, 60], size: [2, 5], life: 0.8, gravity: -40 });
      if (!w.resonated) {
        w.resonated = true;
        this.fx({ type: 'callout', x: wb.x, y: this.head(w).y - 70, text: '魔力が、共鳴している……', color: '#c9b8ff', size: 17, life: 1.8, rise: 6 });
        this.speak(w, pickSafe(['あら……いい魔力の匂い♡ あなた、魔法使いね？', 'ふふ、あなたのそばだと、魔法がよく通る♡', 'わたしの術式と、相性ばっちりね♡', 'その魔力、ちょっと分けてくれない？ ……ふふ、もらうけど♡']));
        this.emit('se', { id: 'chargeRise', tx: w.tx, ty: w.ty, gain: 0.5, params: { sec: 0.8 } });
        this.emit('log', 'girlNote', { text: `${w.name}と魔法使いちゃんの魔力が、共鳴している（${w.name}の魔法が強く・よく唱え・遠くまで届く。技も強い）` });
      }
    }
  },

  /** 魔女の魔法の伸び（combatMagic.magicIntent から）：{ chance 唱える確率 ×, range 射程 +, cdSkip 間をとばす確率 } */
  witchMagicBoost(e) {
    const W = CB(this).witch ?? {};
    let chance = 1;
    let range = 0;
    let cdSkip = 0;
    if (this.witchResonant(e)) { chance *= W.resMagicMul ?? 2; range += W.resRange2 ?? 2; cdSkip = Math.max(cdSkip, W.resCdSkip ?? 0.35); }
    if (e.mageLearned) { chance *= W.learnMagicMul ?? 1.6; range += 1; cdSkip = Math.max(cdSkip, W.learnCdSkip ?? 0.6); }
    return { chance, range, cdSkip };
  },

  /** 魔女の技の威力（combatGimmick.gimmickPowerMul から）：共鳴 ×resPower・吸い上げた魔力（manaSiphon） */
  witchPowerMul(e) {
    if (!this.isWitch(e)) return 1;
    const W = CB(this).witch ?? {};
    return (this.witchResonant(e) ? W.resPower ?? 1.3 : 1) * (e.manaSiphon ?? 1);
  },

  /** 横取り：魔法使いちゃんの力の魔法を、近くの魔女が奪う（companionCast から）。奪われたら true */
  mageHijack(a) {
    const W = CB(this).witch ?? {};
    const ex = this.exp;
    const k = this.companionKegare('mage') / 100;
    const w = ex.units.filter((u) => this.isWitch(u) && u.hp > 0 && chebyshev(u.tx, u.ty, a.tx, a.ty) <= (W.hijackRange ?? 4) && ex.map.isVisible(u.tx, u.ty))
      .sort((p, q) => chebyshev(p.tx, p.ty, a.tx, a.ty) - chebyshev(q.tx, q.ty, a.tx, a.ty))[0];
    if (!w || Math.random() >= Math.min(0.95, (W.hijackChance ?? 0.6) + 0.3 * k)) return false;
    w.hijacks = (w.hijacks ?? 0) + 1;
    if (w.hijacks <= (W.hijackMax ?? 2)) w.girlBoost = (w.girlBoost ?? 1) * (W.hijackBoost ?? 1.15);
    const ab = this.body(a);
    const wb = this.body(w);
    this.emit('anim', { unit: a, tag: 'cast' });
    // 演出（2026-12-03）：魔法使いちゃんの足もとの魔法陣から、光が魔女へ吸いこまれ、魔女の魔法陣が花ひらく
    this.fx({ type: 'glyph', x: ab.x, y: ab.y + 30, style: 'star', color: '#9b7bff', sub: '#e3d8ff', r: 60, life: 1.0, spin: 2 });
    this.fx({ type: 'beam', delay: 0.2, from: { x: ab.x, y: ab.y - 30 }, to: { x: wb.x, y: wb.y - 30 }, color: '#9b7bff', width: 8, life: 0.8 });
    this.fx({ type: 'flow', delay: 0.2, from: { x: ab.x, y: ab.y - 30 }, to: { x: wb.x, y: wb.y - 30 }, shapes: ['star', 'heart'], colors: ['#9b7bff', '#ff7ab8', '#ffffff'], count: 26, size: [4, 9], life: 0.7, arc: 50, glow: true });
    this.fx({ type: 'glyph', delay: 0.7, x: wb.x, y: wb.y + 30, style: 'heart', color: '#ff4fa3', sub: '#9b7bff', r: 80, life: 1.4, spin: 2.6 });
    this.fx({ type: 'swirl', delay: 0.7, x: wb.x, y: wb.y - 20, shapes: ['star', 'heart'], colors: ['#9b7bff', '#ff4fa3', '#ffffff'], count: 24, r0: 90, r1: 8, turns: 1.4, life: 1.0, size: [4, 8], glow: true });
    this.fx({ type: 'callout', delay: 0.6, x: wb.x, y: this.head(w).y - 60, text: `力の魔法を、横取りされた（${w.name} ×${(w.girlBoost ?? 1).toFixed(2)}）`, color: '#ff7ab8', size: 19, life: 2.0, wobble: 0.04 });
    this.emit('se', { id: 'grow', delay: 0.7, tx: w.tx, ty: w.ty, gain: 0.8 });
    this.companionSay(a, 'hijacked');
    this.later(1.0, () => { if (ex.units.includes(w)) this.speak(w, pickSafe(WITCH_LINES.hijack)); });
    this.companionKegareAdd('mage', W.hijackKegare ?? 2, '魔力を、魔女に横取りされた');
    this.emit('log', 'girlNote', { text: `魔法使いちゃんの力の魔法を、${w.name}に横取りされた（${w.name}が強くなった）` });
    return true;
  },

  /** 合わせ魔法：魔女が魔法使いちゃんを捕まえていると、その魔力で主人公に（予告のあと）。番ごと（planIntents のはじめ） */
  companionWitchTurn() {
    const W = CB(this).witch ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    this.witchResonanceFx?.();   // 共鳴：魔女と魔法使いちゃんのあいだの、魔力の糸（2026-12-03）
    const a = this.companionUnit('mage');
    const e = a?.adv.binders?.[0];
    if (!a || !e || !this.isWitch(e) || this.bound || this.solo || this.defeated) return;
    const turn = ex.turnCount ?? 0;
    if (e.jointTurn === turn) return;
    e.jointTurn = turn;
    // 魔力の吸い上げ（2026-12-03）：毎ターン、傷が癒え、強くなっていく（上限 siphonMax）
    {
      const heal = Math.round(e.maxHp * (W.siphonHeal ?? 0.05));
      if (heal > 0 && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + heal);
      const before = e.manaSiphon ?? 1;
      e.manaSiphon = Math.min(W.siphonMax ?? 1.6, before + (W.siphonPer ?? 0.05));
      if (ex.map.isVisible(e.tx, e.ty)) {
        const ab = this.body(a);
        const eb = this.body(e);
        this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 30 }, to: { x: eb.x, y: eb.y - 30 }, shapes: ['star', 'dot'], colors: ['#9b7bff', '#e3d8ff', '#ffffff'], count: 8, size: [3, 6], life: 0.5, arc: 20, glow: true });
        if (Math.floor(before * 20) !== Math.floor(e.manaSiphon * 20) && e.manaSiphon >= 1.2 && !e.siphonSaid) { e.siphonSaid = true; this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 70, text: `魔法使いちゃんの魔力を、吸い上げている（×${e.manaSiphon.toFixed(2)}）`, color: '#c9b8ff', size: 16, life: 1.8 }); }
      }
    }
    // 主人公が届く所にいるときだけ、唱える（遠くでは、ためない。2026-12-03：救出の階で、届かない詠唱がくり返されていた）
    if (chebyshev(hero.tx, hero.ty, e.tx, e.ty) > (W.jointRange ?? 7) || !ex.map.isVisible(e.tx, e.ty)) { e.jointT = 0; return; }
    e.jointT = (e.jointT ?? 0) + 1;
    const every = W.jointEvery ?? 4;
    if (e.jointT === every - 1) {
      this.warnTiles = [...(this.warnTiles ?? []), { x: hero.tx, y: hero.ty, until: turn + 1, color: '#9b7bff', label: '合わせ' }];
      const eb = this.body(e);
      if (ex.map.isVisible(e.tx, e.ty)) this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 60, text: '「合わせ魔法」詠唱中――次の番', color: '#9b7bff', size: 18, life: 1.8 });
      this.emit('se', { id: 'chargeRise', tx: e.tx, ty: e.ty, gain: 0.7, params: { sec: 1 } });
      this.emit('log', 'girlNote', { text: `${e.name}が、魔法使いちゃんの魔力で「合わせ魔法」を唱えている……次の番（${W.jointRange ?? 7} マスより離れれば届かない）` });
      return;
    }
    if (e.jointT < every) return;
    e.jointT = 0;
    if (chebyshev(hero.tx, hero.ty, e.tx, e.ty) > (W.jointRange ?? 7)) {
      this.emit('log', 'girlNote', { text: '合わせ魔法は、届かなかった' });
      return;
    }
    const ab = this.body(a);
    const eb = this.body(e);
    const hb = this.body(hero);
    // 演出（2026-12-03）：ふたりの足もとに魔法陣・魔力の糸がより合わさって、主人公へ。主人公のまわりに紫とピンクの輪、ふちが染まる
    this.fx({ type: 'glyph', x: ab.x, y: ab.y + 30, style: 'star', color: '#9b7bff', sub: '#e3d8ff', r: 70, life: 1.6, spin: 2 });
    this.fx({ type: 'glyph', x: eb.x, y: eb.y + 30, style: 'heart', color: '#ff4fa3', sub: '#9b7bff', r: 90, life: 1.6, spin: -2 });
    this.fx({ type: 'beam', from: { x: ab.x, y: ab.y - 30 }, to: { x: eb.x, y: eb.y - 30 }, color: '#9b7bff', width: 10, life: 0.8 });
    this.fx({ type: 'beam', delay: 0.35, from: { x: eb.x, y: eb.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, color: '#ff4fa3', width: 18, life: 0.9 });
    this.fx({ type: 'beam', delay: 0.4, from: { x: eb.x, y: eb.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, color: '#ffffff', width: 6, life: 0.8 });
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.6 + 0.12 * k, x: hb.x, y: hb.y - 10, r: 50 + 40 * k, squash: 0.55, color: k % 2 ? '#ff4fa3' : '#9b7bff', width: 5 - k, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'burst', delay: 0.6, x: hb.x, y: hb.y - 30, shapes: ['star', 'heart'], colors: ['#9b7bff', '#ff4fa3', '#ffffff'], count: 40, speed: [100, 260], size: [4, 10], life: 1.0, glow: true });
    this.fx({ type: 'wash', delay: 0.6, color: '#9b7bff', alpha: 0.2, mode: 'edge', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 140, text: '合わせ魔法――魔法使いちゃんの魔力で', color: '#c9b8ff', size: 22, life: 2.2, wobble: 0.04 });
    this.emit('se', { id: 'ultimateCharge', gain: 0.6 });
    this.emit('se', { id: 'heartBurst', delay: 0.6, gain: 1 });
    this.speak(e, pickSafe(WITCH_LINES.joint));
    this.later(0.6, () => {
      if (this.defeated) return;
      this.gimmickDrain(e, W.jointRate ?? 0.2, null, '合わせ魔法');
      this.handleEvents(this.conditions.addStatus('charmed', W.jointCharm ?? 2), e, null);
      const run = this.save.currentRun;
      run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, (ex.turnCount ?? 0) + (W.jointShrink ?? 3));   // 小さくされる
    });
    this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: 0.9, params: { k: 0.7, voice: 'mage', kind: 'gasp' } });
    this.companionKegareAdd('mage', W.jointKegare ?? 2, '魔力を、合わせ魔法に使われた');
  }
};
