// File: src/battle/combatAftermath.js
// Combat のメソッド群：絶頂のあと「主人公の力が、女の子に移る」（2026-11-23）。数値は balance.js の aftermath と B.girls.<子>.after
//   共通の 3 拍：①吸い上げ（いまの最後のドレイン）②移る（主人公から、その子へ「勇者の光」が流れこむ。Lv a → b）
//                ③宿る（その子に、勇者の力の印。金の火の粉の輪。使うまで残る）
//   そのあと、その子ならではの使い道（girls/aftermath.js の AFTERMATHS）。起きるかどうかは、その子ごとの確率（after.chance）。
//   起きなかったとき・使い道の無い子は、いままでどおり（拘束で果てたなら、こすり合わせて分け合う）
//   拘束で果てた：拘束が解けたところで（combatBind の escapeBound）／技で果てた：その子のシーンが閉じたところで（soloEnd）
//   いちばん多く吸った子が、使う
import { AFTERMATHS } from './girls/aftermath.js';
import { afterLine } from '../data/aftermathLines.js';

const GOLD = '#ffd36b';

export const aftermathMethods = {
  /** 絶頂の始まり：吸った子と、そのときのレベルを覚える（onClimaxEvent の climaxStart から） */
  aftermathBegin() {
    const units = this.climaxBinders().map((b) => b.unit).filter(Boolean);
    this.afterState = { taken: new Map(), lv: new Map(units.map((u) => [u, u.level])), web: new Map(units.map((u) => [u, this.webNow?.(u.speciesId) ?? null])), units, shifted: null };
  },

  /** 吸った量を数える（gainDrainExperience から） */
  aftermathTrack(enemy, amount) {
    const st = this.afterState;
    if (!st || !(amount > 0) || !enemy) return;
    st.taken.set(enemy, (st.taken.get(enemy) ?? 0) + amount);
    if (!st.lv.has(enemy)) { st.lv.set(enemy, enemy.level); st.web?.set(enemy, this.webNow?.(enemy.speciesId)); }
  },

  /** いちばん多く吸った子（生きている子） */
  aftermathLead() {
    const st = this.afterState;
    if (!st) return null;
    let best = null;
    for (const [u, n] of st.taken) if (this.exp.units.includes(u) && u.hp > 0 && (!best || n > best.n)) best = { u, n };
    return best?.u ?? st.units.find((u) => this.exp.units.includes(u) && u.hp > 0) ?? null;
  },

  /** 使い道の強さ（0〜1）：その子が上がったレベルの数で */
  aftermathInfo(u, st = this.afterState) {
    const A = this.B.aftermath;
    const before = st?.lv.get(u) ?? u.level;
    const levels = Math.max(0, u.level - before);
    const k = Math.max(A.kMin, Math.min(1, levels / A.refLevels));
    return { taken: st?.taken.get(u) ?? 0, levels, before, after: u.level, k };
  },

  /**
   * ② 移る・③ 宿る：絶頂が終わったところ（onClimaxEvent の climaxEnd から）
   *   主人公から、その子のチャームポイントへ「勇者の光」。主人公は一瞬かげり、その子の横に「Lv a → b」。その子に勇者の力の印
   */
  aftermathShift() {
    const st = this.afterState;
    if (!st || st.shifted || this.defeated) return null;
    const u = this.aftermathLead();
    if (!u) return null;
    st.shifted = u;
    const A = this.B.aftermath;
    const info = this.aftermathInfo(u);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const eb = this.body(u);
    const eh = this.head(u);
    const th = this.theme(u);
    const d = A.shiftDelay;
    // 主人公がかげる：まわりが暗く沈み、主人公から光が抜けていく
    this.fx({ type: 'wash', delay: d, color: '#1a0614', alpha: 0.32, mode: 'edge', life: 1.6, inSec: 0.2 });
    this.fx({ type: 'ring', delay: d, x: hb.x, y: hb.y - 10, r: 120, color: '#ffffff', width: 5, alpha: 0.7, life: 0.6 });
    this.fx({ type: 'callout', delay: d + 0.1, x: hb.x, y: hy - 96, text: '（力が……抜けていく……）', color: '#d8c8e8', size: 18, life: 1.8, rise: -10 });
    // 移る：白と金の帯が、その子へ（3 つの波）
    for (let w = 0; w < 3; w++) {
      this.fx({ type: 'flow', delay: d + 0.15 + 0.28 * w, from: { x: hb.x, y: hy + 10 }, to: { x: eb.x, y: eh.y + 24 }, shapes: ['dot', 'star', 'heart'],
        colors: ['#ffffff', GOLD, '#fff3c4', th.main], count: 22 + 6 * w, size: [4, 9], life: 0.7, spread: 16 + 6 * w, arc: 40, glow: true });
    }
    // 宿る：その子が金に光り、Lv が上がる
    const t = d + 1.05;
    this.fx({ type: 'ring', delay: t, x: eb.x, y: eb.y + 20, r: 110, squash: 0.45, color: GOLD, width: 7, alpha: 0.95, life: 0.9 });
    this.fx({ type: 'burst', delay: t, x: eb.x, y: eh.y, shapes: ['star', 'heart', 'dot'], colors: [GOLD, '#ffffff', th.main], count: 30, speed: [60, 220], size: [4, 10], life: 1.1, glow: true });
    this.fx({ type: 'swirl', delay: t, x: eb.x, y: eb.y - 20, shapes: ['star', 'dot'], colors: [GOLD, '#fff3c4'], count: 16, r0: 70, r1: 30, turns: 1.4, life: 1.2, size: [3, 6], glow: true });
    // 2026-12-25：レベルではなく、この絶頂で、その子のウェブがどれだけ進んだか
    const web = this.webWord(u.speciesId, st.web?.get(u) ?? null);
    const lvText = web ? `勇者の力が、宿った♡ ${web}` : '勇者の力が、宿った';
    this.fx({ type: 'callout', delay: t + 0.1, x: eb.x, y: eh.y - 56, text: lvText, color: GOLD, size: 26 + Math.round(8 * info.k), wobble: 0.08, life: 2.2 });
    this.emit('se', { id: 'powerShift', delay: d, gain: 0.9 + 0.3 * info.k, params: { k: info.k } });
    const line = afterLine(u.speciesId, 'take');
    if (line) this.later(t + 0.3, () => { if (this.exp.units.includes(u)) this.speak(u, line); });
    u.heroPower = { left: A.auraTurns, k: info.k };   // 勇者の力の印（dungeonView が、金の火の粉の輪を描く）
    this.emit('log', 'girlNote', { text: `主人公の力が、${u.name}に移った……${web ? `（${web}）` : ''}` });
    return u;
  },

  /**
   * その子ならではの使い道（拘束が解けた・シーンが閉じたところで）。起きなければ、拘束ならこすり合わせ
   * @returns {boolean} 何かした
   */
  afterClimaxAct(bound = null) {
    const st = this.afterState;
    this.afterState = null;
    if (this.defeated) return false;
    const u = st?.shifted ?? null;
    const cfg = u ? this.B.girls?.[u.speciesId]?.after : null;
    const fn = u ? AFTERMATHS[u.speciesId] : null;
    if (u && cfg && fn && this.exp.units.includes(u) && u.hp > 0 && Math.random() < (cfg.chance ?? 1)) {
      const info = { ...this.aftermathInfo(u, st), bound };
      this.later(this.B.aftermath.useDelay, () => {
        if (this.defeated || !this.exp.units.includes(u) || u.hp <= 0) return;
        const ok = fn(this, u, info, cfg);
        if (ok) this.aftermathUsed(u);
        else if (bound) this.startAfterRub(bound);
      });
      return true;
    }
    return bound ? this.startAfterRub(bound).length > 0 : false;
  },

  /** 使った：印がはじけて、その子の決めの音 */
  aftermathUsed(u) {
    const b = this.body(u);
    this.fx({ type: 'burst', x: b.x, y: this.head(u).y, shapes: ['star', 'heart'], colors: [GOLD, '#ffffff', this.theme(u).main], count: 22, speed: [80, 240], size: [4, 9], life: 0.9, glow: true });
    this.fx({ type: 'ring', x: b.x, y: b.y + 20, r: 90, squash: 0.45, color: GOLD, width: 5, alpha: 0.8, life: 0.6 });
    this.emit('se', { id: 'powerUse', tx: u.tx, ty: u.ty });
    if (u.heroPower) u.heroPower.left = Math.min(u.heroPower.left, 1);   // 印は、もうすぐ消える
  },

  /** 使い道の続き：しばらく、その技を選びやすい（セクシーバニーの充填 など。enemyActions の重み） */
  aftermathWeights(e, actions) {
    const P = e.afterPrefer;
    if (!P) return;
    if ((this.exp.turnCount ?? 0) > P.until || !(e.afterCharge?.uses > 0)) { e.afterPrefer = null; return; }
    for (const a of actions) if (P.skills.includes(a.skillId)) a.weight *= P.mul;
  },

  /** 溜めた力：その子の次の予告の床は、主人公の力のぶん強い（placeStrike から。uses 回） */
  aftermathStrikeBoost(e, s) {
    const ch = e?.afterCharge;
    if (!(ch?.uses > 0)) return s;
    ch.uses -= 1;
    if (ch.uses <= 0) e.afterCharge = null;
    const b = this.body(e);
    this.fx({ type: 'ring', x: b.x, y: b.y - 20, r: 60, color: GOLD, width: 5, alpha: 0.9, life: 0.6 });
    const line = afterLine(e.speciesId, 'fire');
    if (line) this.later(0.2, () => { if (this.exp.units.includes(e)) this.speak(e, line); });
    return { ...s, mpRate: (s.mpRate ?? this.B.signature.strike.mpRate) * ch.mul, label: `${s.label ?? '予告'}（${ch.label}）` };
  },

  /** ターンの終わり：勇者の力の印が、少しずつ薄れる */
  aftermathTurn() {
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || !u.heroPower) continue;
      u.heroPower.left -= 1;
      if (u.heroPower.left <= 0) u.heroPower = null;
    }
  }
};
