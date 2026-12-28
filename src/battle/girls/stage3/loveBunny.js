// File: src/battle/girls/stage3/loveBunny.js
// 両想いのバニー（docs/stage3/design.md 5-10）のしくみ。恋心で、叩けなくなる
//   恋心（loveBunny.love。0〜100、主人公につく）：ぎゅー +hit・ハートのポーズ +heart・照れ笑い +5・誘いを受けた +ask。
//     リアルタイム：3 秒ごとに胸の前でハートを作る。その瞬間、彼女が見えていて 6 マス以内なら +seePerSec × 3
//   恋心が高いほど、彼女への攻撃が弱い（100 で ×(1 - attackCut)）。叩くと胸が痛んで、我慢が削れる（hurtMp × 恋心）
//   恋心 confessAt で、イベント「告白」（選択肢）：
//     受け入れる：負けの証「彼女：両想いのバニー」（ステータス欄・名前の横のハート）。その冒険のあいだ、彼女は隣について来る
//     断る：失恋で、我慢が大きく削れる。恋心は rejectBack に戻る
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { addMeter, crossed, pick } from '../common.js';

const ID = 'loveBunny';
const K = 'loveBunny.love';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).love;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）
const POSE_SEC = 3;

export const loveOf = (c) => c.meter(K);

export function addLove(c, e, n) {
  const before = loveOf(c);
  const after = addMeter(c, K, n, { max: 100, label: '恋心', color: '#ff6fb8', popupAt: 5 });
  if (crossed(before, after, [cfg(c).confessAt]) != null && e) c.save.currentRun.loveConfess = e.id;
  return after;
}

/** 告白：イベントの選択肢（技 lvConfess。受け入れる・黙っている＝負けの証「彼女」／断る＝失恋） */
function confess(c, e) {
  c.save.currentRun.loveConfess = null;
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', se: ['heartFloat', 1], x: hb.x, y: c.head(c.exp.hero).y - 120, text: '告白される……♡', color: '#ff6fb8', size: 26, wobble: 0.08, life: 2.0 });
  e.choiceCooldown = 0;
  c.useSkill(e, 'lvConfess', {});
}

/** 告白の答え */
function confessAnswer(c, e, answer) {
  const hb = c.body(c.exp.hero);
  if (answer === 'resist') {
    const lose = Math.min(c.mpRoom(), Math.round(c.hs.maxMp * 0.25 * c.defMul({ soft: true, e })));
    c.hs.mp -= lose;
    c.fx({ type: 'damage', x: hb.x, y: c.head(c.exp.hero).y - 26, text: `我慢 -${lose}`, style: 'mp', big: true });
    c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 90, text: '失恋させた……胸が、苦しい', color: '#ff9fd0', size: 20, life: 1.8 });
    c.setMeter(K, cfg(c).rejectBack);
    c.speak(e, pick(SYS.rejected));
    c.emit('log', 'girlNote', { text: '両想いのバニーの告白を断った……失恋させて、胸が苦しい（我慢が大きく削れた）' });
    return;
  }
  e.loveSteady = true;   // 恋人：その冒険のあいだ、そばにいたがる
  c.gainMark('loveBunny', 1, { delay: 0.6 });
  c.speak(e, 'えへへ……両想い、だね♡ ……ずっと、いっしょだよ');
}

export const loveBunnyKit = {
  id: ID,
  rangedRealtime: true,   // 2026-12-03：技を受けているあいだは止まる（combatGirls.girlRealtime）

  skillHit(e, pl) {
    const C = cfg(this);
    const add = { lvHug: C.hit, lvHeart: C.heart, lvBlush: 5, lvBig: 10, lvUlt: 10, lvAsk: 15 }[pl.skillId];
    if (add) addLove(this, e, add);
  },

  choice(e, skillId, answer) {
    if (skillId === 'lvConfess') { confessAnswer(this, e, answer); return; }
    if (answer === 'accept') addLove(this, e, cfg(this).ask);
  },

  /** 告白は、選択肢だけ（技そのものは何もしない） */
  skillGate(e, skillId) {
    return skillId === 'lvConfess' ? false : undefined;
  },

  /** 主人公の攻撃：恋心が高いほど弱い（girlDefendMod） */
  defendSelf(e) {
    const n = loveOf(this);
    if (!(n > 0)) return null;
    const cut = cfg(this).attackCut * n / 100;
    return { mul: Math.max(0.1, (1 - cut) * (this.markMul?.('loveAttack') ?? 1)) };
  },

  /** 叩いた：胸が痛んで、我慢が削れる */
  damaged(e) {
    const n = loveOf(this) / 100 + (this.markMul?.('loveAttack') < 1 ? 0.5 : 0);
    if (!(n > 0)) return;
    const lose = Math.min(this.mpRoom(), Math.round(this.hs.maxMp * cfg(this).hurtMp * n * this.defMul({ soft: true, e })));
    if (lose <= 0) return;
    this.hs.mp -= lose;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 26, text: `我慢 -${lose}`, style: 'mp' });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 60, text: '胸が、痛い……', color: '#ff6fb8', size: 16, life: 1.0 });
    if (Math.random() < 0.5) this.speak(e, pick(SYS.hit));
  },

  /** リアルタイム：ハートのポーズの瞬間に見ていると、恋心 */
  realtime(dt) {
    const hero = this.exp.hero;
    if (!hero || this.bound || this.solo || this.defeated || this.climax.isClimax()) return;
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0) continue;
      e.lvPose = (e.lvPose ?? 0) + dt;
      if (e.lvPose < POSE_SEC) continue;
      e.lvPose = 0;
      if (!this.exp.map.isVisible(e.tx, e.ty) || chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 6) continue;
      const b = this.body(e);
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 20, text: '♡', color: '#ff6fb8', size: 26, life: 0.9, rise: 12 });
      addLove(this, e, cfg(this).seePerSec * POSE_SEC);
    }
  },

  /** ターンの終わり：告白（できるときに）。恋人は、そばへ来る */
  turnEnd() {
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0 || !e.loveSteady || !hero || this.bound) continue;
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1 && this.bindReachOk?.(e) !== false) continue;   // 2026-12-12：隣でも、高台の上と下なら寄り直す
      const spot = this.defeatJoinSpot?.(e);
      if (spot) { e.moveTo(spot.x, spot.y); e.fromX = spot.x; e.fromY = spot.y; this.exp.refresh?.(); }
    }
    if (run.loveConfess != null && !this.bound && !this.solo && !this.choice && !this.climax.isClimax()) {
      const e = this.exp.units.find((u) => u.id === run.loveConfess && u.hp > 0);
      if (e) confess(this, e); else run.loveConfess = null;
    }
  },

  weights(e, actions, dist) {
    const n = loveOf(this);
    for (const a of actions) {
      if (a.skillId === 'lvBig') a.weight = n >= 80 && dist <= 1 ? a.weight * 4 : 0;
      if (a.skillId === 'lvHeart') a.weight *= n < 80 ? 1.8 : 0.6;
      if (a.skillId === 'lvGaze') a.weight *= n >= 40 ? 1.6 : 0.6;
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};
