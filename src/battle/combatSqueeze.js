// File: src/battle/combatSqueeze.js
// Combat のメソッド群：絶頂の搾り取り。
//   MP が尽きて絶頂しかけると、拘束している子たちがそれを感じ取り、吸うのを一旦やめる（チャームポイントの絵はそのまま）。
//   1〜2 秒の「ため」のあと、拘束している全員が順に技を繰り出す。技を食らった瞬間に、まとめて大きく吸われる。
//   最初の一撃で絶頂し、絶頂の間も技を重ねて、少しでも多く経験値を吸い取ろうとする。
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { getSoftness, softnessEffects } from './softness.js';
import { enemyLevelDrainMul as lvMul } from './drainLevel.js';
import { recordSkillSeen } from './learning.js';

// 絶頂を感じ取ったとき（参考資料２の言い回しを、経験値・絶頂に置き換えて）
const SENSE_LINES = [
  'あ……今、びくってした♡ もうイきそうなんだ？',
  'ふふ、わかるよ？ ……もう限界でしょ♡',
  'ストップ♡ ……ここからは、みんなで一気に搾ってあげる',
  'まだ出しちゃだめ♡ ……せーので、ね？',
  'あと少しだったのにね♡ ……でも、ここからが本番',
  '止まったら、もっと欲しくなっちゃうでしょ？',
  'ぎりぎりのとこで、待っててね。みんなの準備ができるまで'
];
// 搾り取る一撃
const STRIKE_LINES = [
  'ほら、ぜ～んぶ出しちゃえ♡',
  '最後の一滴まで、ちょうだい♡',
  'ちまちま吸うより、一気に搾り取った方が早いもんね♡',
  'よしよし、がんばれがんばれ♡ ……ぜんぶ出して？',
  'ほら、イっちゃえ♡',
  '我慢してたぶん、ぜんぶまとめて、ね',
  'せーのっ……もう、止めなくていいよ'
];
// 絶頂の最中に、さらに
const DURING_LINES = [
  'イってる最中に、もう一回♡',
  'まだ出るでしょ？ ほら、もっと♡',
  '止まらないね♡ びゅー♡ びゅー♡',
  'こんなにいっぱい……♡ もっと吸わせて？',
  '今のうちに、ぜんぶもらっちゃお♡',
  '果ててる顔、みんなでよく見ておこうね',
  'びくびくしてるうちに、もう一回しぼってあげる'
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export const squeezeMethods = {
  // 絶頂を感じ取る：吸うのを止めて、ためる
  squeezeSense() {
    const bound = this.bound;
    if (!bound || bound.squeeze) return;
    const Q = this.B.squeeze;
    bound.squeeze = { phase: 'sense', t: 0, idx: 0, order: [...bound.binders], nextDuring: 0, turn: 0 };
    bound.edge = null;   // 焦らしは終わり（凝縮した分は bound.condense に残る）
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'callout', x: hb.x, y: hy - 96, text: 'あれ、止まった……って、ほっとした？♡', color: '#ffd6ec', size: 20, life: Q.senseSec + 0.2 });
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.18, mode: 'edge', life: Q.senseSec + 0.4, inSec: 0.3 });
    bound.binders.forEach((b, i) => {
      const u = b.unit;
      const th = this.theme(u);
      this.emit('boundSkillShow', { unit: u, title: '……感じ取った♡', sub: '吸うのを止めて、構えている', color: th.main, kind: 'sense' });
      this.fx({ type: 'flow', delay: 0.1 + i * 0.12, from: this.head(u), to: { x: hb.x, y: hy + 4 }, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 10, size: [4, 7], life: 0.9, glow: true });
      if (i === 0) this.speak(u, pick(SENSE_LINES));
    });
    this.emit('se', { id: 'temptPrelude', gain: 0.9 });
    this.emit('log', 'squeezeSense', {});
  },

  // 毎フレーム（拘束中）。吸うのを止めているあいだは true を返す
  updateSqueeze(dtSec) {
    const bound = this.bound;
    const sq = bound?.squeeze;
    if (!sq) return false;
    const Q = this.B.squeeze;
    sq.t += dtSec;
    if (sq.phase === 'sense') {
      if (sq.t < Q.senseSec) return true;
      sq.phase = 'strike';
      sq.t = 0;
    }
    if (sq.phase === 'strike') {
      // 全員が順に技を繰り出す。最初の一撃で絶頂する
      //   2026-12-07：絶頂の溜めが始まったら、残りの子は待つ（技と絶頂の演出が重ならないように。弾けたあとで、順に重ねてくる）
      while (sq.idx < sq.order.length && sq.t >= sq.idx * Q.strikeGapSec && !this.climax.isClimax()) {
        const b = sq.order[sq.idx];
        sq.idx += 1;
        if (!this.bound || !this.bound.binders.includes(b)) continue;
        this.squeezeStrike(b, { first: true });
        if (!this.bound) return true;
      }
      if (sq.idx < sq.order.length && !this.climax.isClimax()) return true;
      sq.phase = 'climax';
      sq.nextDuring = Q.duringEverySec;
      if (!this.climax.isClimax()) this.climax.tryStart({ bound: true, mp: this.hs.mp });
      return false;
    }
    // 絶頂の最中も、技を重ねてくる
    if (!this.climax.isClimax()) {
      bound.squeeze = null;
      return false;
    }
    // 2026-12-07：溜めのあいだ・最後の溜めと絞りのあいだ・弾けた直後は、技を重ねない（絶頂の演出を、ひとつずつ見せる）
    if (!this.squeezeDuringOk()) return false;
    sq.nextDuring -= dtSec;
    if (sq.nextDuring <= 0 && bound.binders.length) {
      sq.nextDuring += Q.duringEverySec;
      const b = bound.binders[sq.turn % bound.binders.length];
      sq.turn += 1;
      this.squeezeStrike(b, { during: true });
    }
    return false;
  },

  /** 絶頂の最中に、技を重ねてよいか：弾けてから quietAfterReleaseSec 秒たって、時間が止まっていない（2026-12-07） */
  squeezeDuringOk() {
    const c = this.climax;
    if (c.phase !== 'climax' || c.frozen) return false;
    return (c.elapsed ?? 0) >= (this.B.squeeze.quietAfterReleaseSec ?? 0);
  },

  // その子が繰り出す技（経験値を吸う特殊技 → 拘束技 → 通常技）
  squeezeSkillOf(u) {
    const def = ENEMIES_BY_ID[u.speciesId] ?? {};
    const sp = this.boundSpecialSkillOf(u);
    if (sp) return sp;
    const binds = (def.bindSkills ?? []).filter((id) => SKILL_DEFS[id]);
    if (binds.length) return binds[Math.floor(Math.random() * binds.length)];
    return def.normalSkill ?? null;
  },

  // 搾り取る一撃：食らった瞬間に、まとめて大きく吸われる
  squeezeStrike(b, { first = false, during = false } = {}) {
    const { B, p } = this;
    const Q = B.squeeze;
    const bound = this.bound;
    const u = b.unit;
    const sid = this.squeezeSkillOf(u);
    const th = this.theme(u);
    const soft = softnessEffects(getSoftness(u.speciesId, b.attr, B, p), B);
    const base = first ? Q.firstRate : during ? Q.duringRate * (bound.climaxMult ?? B.climax.drainMultStart) / B.climax.drainMultStart : Q.strikeRate;
    const rate = base * lvMul(u.level, B) * (soft.drainMul ?? 1) * this.buffs.mult('drainTaken') * (bound.choiceDrainMul ?? 1) * this.bindEscalation(bound)
      * this.condenseMul()   // 焦らして凝縮させた分
      * this.tasteExpMulOf(u)   // 好みの濃さなら、よく吸う
      * this.wallBindMul();   // 壁際
    this.drainSoft = getSoftness(u.speciesId, b.attr, B, p) / 100;
    const res = this.drainHeroExp(rate);
    const softV = this.drainSoft;
    this.drainSoft = null;
    this.gainDrainExperience(u, res.units * Q.shareMul);
    // 演出：技名をチャームポイントの絵の上に・主人公の目の前ではじける・吸い上げの流れ
    const title = sid ? this.skillLabel(sid, u) : '搾り取り';
    const cm = this.condenseMul();
    const sub = (first ? '絶頂の瞬間に、まともに……♡' : during ? 'イっている最中に、もっと……♡' : '続けざまに、搾り取られる……♡') + (cm > 1.01 ? `（凝縮 ×${cm.toFixed(1)}）` : '');
    this.emit('boundSkillShow', { unit: u, title, sub, color: th.main, kind: 'squeeze' });
    this.zeroRangeFx(u, sid ?? 'normalAttack', { speak: false });
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'flow', delay: 0.2, from: { x: hb.x, y: hb.y - 16 }, to: this.head(u), shapes: ['heart', 'heart', 'dot', 'heartLine'], colors: ['#ff2d86', th.main, '#ffd6ec'], count: first ? 34 : 22, size: [5, 11], life: 0.9, glow: true });
    if (first) this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 120, text: '搾り取られる……♡', color: '#ff2d86', size: 34, life: 1.4, wobble: 0.1 });
    this.emit('se', { id: SKILL_DEFS[sid]?.se ?? 'temptPrelude', tx: u.tx, ty: u.ty, params: { variant: `${u.speciesId}:${sid}` } });
    this.emit('drainPulse', { strength: 1 });
    this.emit('bindDrainPopup', { unit: u, exp: res.lost, mp: 0, pattern: 'squeeze', climax: during, pressing: bound.pressing, soft: softV ?? 0.5 });
    if (this.climax.isClimax()) this.climaxDrainHit?.(u, b.attr, res);   // 2026-12-04：絶頂中の搾り取りも（combatClimaxDrain.js）
    this.speak(u, pick(during ? DURING_LINES : STRIKE_LINES));
    if (sid) recordSkillSeen(p, u.speciesId, sid);
    this.emit('log', 'squeezeStrike', { name: u.name, skill: title, exp: res.lost });
    // 最初の一撃で、絶頂する
    if (first && this.bound && !this.climax.isClimax()) this.climax.tryStart({ bound: true, mp: this.hs.mp });
    this.emit('persist');
    return res;
  }
};
