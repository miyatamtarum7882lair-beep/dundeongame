// File: src/battle/girls/stage3/hypnoSister.js
// 清楚なシスター（docs/stage3/design.md 5-3。ユニーク）のしくみ。
//   胸とささやきの催眠（hypnoSister.hypno。0〜100、主人公につく）：
//     ・胸の技で溜まる（祈りの抱擁 +hit・胸の中のお祈り 拘束の 1 秒ごと +bind・揺れるペンダント +sway・誘いを受けた +ask）
//     ・リアルタイム：3 秒ごとにペンダントが揺れる。その瞬間、彼女が見えていて 5 マス以内なら +seeingPerSec × 3
//     ・祈りの結界（揺れるペンダントのあと、主人公を 2 マスの輪で囲む）の中では、溜まる量 ×2。負けの証「催眠の残り香」で ×1.5
//   おっぱい催眠（hypBustHypno。2026-11-28）：胸をゆっくり揺らして、催眠 +bustHypno。weakAt 以上なら「力を抜いて」
//   口のささやき（耳元の暗示）：段に応じた暗示。weakAt 以上「力を抜いて」（一時状態「脱力」：攻撃が弱い）・closeAt 以上「目を閉じて」（夢の霧）
//   eventAt で、イベント「自分から出す」：我慢が尽き、自分から胸を押し付けて出してしまう（その子のシーン）。
//     終わると、負けの証「押し付け自慰」（スキル欄の 1 枠をふさぐ、外せないスキル。彼女が隣にいれば押せる。押すと彼女が汚れて強くなる）
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg, treeFlag } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { addMeter, crossed, sayLater, pick } from '../common.js';

const ID = 'hypnoSister';
const K = 'hypnoSister.hypno';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).hypno;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）
const SWAY_SEC = 3;

export const hypnoOf = (c) => c.meter(K);

/** 主人公が、彼女の祈りの結界の中にいるか（結界の輪の内側） */
function inPrayer(c, e) {
  const hero = c.exp.hero;
  if (c.insideCage) return c.insideCage(e.id, '祈りの結界');
  return c.barriers().some((b) => b.owner === e.id && b.label === '祈りの結界' && chebyshev(b.x, b.y, hero.tx, hero.ty) <= 2);
}

/** 催眠を溜める。しきい値を越えたら、暗示・イベント */
//   hold：イベントの手前で止める（結界を張っただけで、果てさせない。2026-12-29）
export function addHypno(c, e, n, { hold = false } = {}) {
  const mul = c.markMul?.('hypnoGain') ?? 1;
  const before = hypnoOf(c);
  // イベント「自分から出す」は、1 つの階で 1 回まで（そのあとは 99 で止まる。何度も果てさせられないように）。
  //   ウェブの 3 周目「催眠の極み」（hyp.kiwami）で、2 回まで
  const done = eventsThisFloor(c) >= (treeFlag(c.p, ID, 'hyp.kiwami', c.B) ? 2 : 1);
  const after = addMeter(c, K, n * mul * (e && inPrayer(c, e) ? 2 : 1), { max: hold ? Math.max(before, Math.min(99, cfg(c).eventAt - 1)) : done ? 99 : 100, label: '催眠', color: '#d9b8ff', popupAt: 5 });
  const C = cfg(c);
  const hit = crossed(before, after, [C.weakAt, C.closeAt, C.eventAt]);
  if (hit === C.eventAt && e) c.save.currentRun.hypnoEventPending = e.id;
  else if (hit != null && e && c.exp.units.includes(e)) sayLater(c, e, 0.3, hit === C.weakAt ? '力を、抜いて……そう、いい子ですね' : 'まぶたが、重たくなってきましたね');
  return after;
}

/** この階で「自分から出す」が起きた回数 */
function eventsThisFloor(c) {
  const run = c.save.currentRun;
  const key = c.floorKey?.();
  if (run.hypnoEventCount?.key === key) return run.hypnoEventCount.n;
  return run.hypnoEventFloor === key ? 1 : 0;   // 前の版の記録（1 回）
}

/** イベント「自分から出す」：我慢が尽きて、自分から胸を押し付ける（その子のシーン） */
function selfOffer(c, e) {
  if (!c.canSoloScene?.()) return false;
  c.save.currentRun.hypnoEventPending = null;
  const key = c.floorKey?.();
  c.save.currentRun.hypnoEventCount = { key, n: eventsThisFloor(c) + 1 };   // この階で起きた回数（上限まで来たら、もう起きない）
  c.save.currentRun.hypnoEventFloor = key;
  c.hs.mp = c.mpFloor();
  e.hypnoEvent = true;
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'wash', color: '#d9b8ff', alpha: 0.4, mode: 'full', life: 1.6, inSec: 0.3 });
  c.fx({ type: 'callout', se: ['thoughtDrift', 1.1], x: hb.x, y: c.head(c.exp.hero).y - 120, text: '催眠 100……自分から、胸を押し付けてしまう', color: '#d9b8ff', size: 24, wobble: 0.08, life: 2.4 });
  c.emit('log', 'girlNote', { text: `${e.name}の催眠に、完全にかかった……自分から胸を押し付けて、出してしまう` });
  const ok = c.startSoloScene([e], { skillId: 'hypBig', skillName: '自分から出す', kind: 'skill' });
  if (!ok) e.hypnoEvent = false;
  return ok;
}

export const hypnoSisterKit = {
  id: ID,
  rangedRealtime: true,   // 2026-12-03：技を受けているあいだは止まる（combatGirls.girlRealtime）

  skillHit(e, pl) {
    const C = cfg(this);
    const { skillId } = pl;
    if (skillId === 'hypHug') addHypno(this, e, C.hit);
    // おっぱい催眠：揺れる胸を見つめさせて、催眠を大きく溜める。かかりはじめていれば、力が抜ける
    if (skillId === 'hypBustHypno') {
      addHypno(this, e, C.bustHypno ?? 20);
      if (hypnoOf(this) >= C.weakAt) this.handleEvents(this.conditions.addStatus('handLed', 2), e, skillId);
      sayLater(this, e, 0.4, pick(['ゆーら、ゆーら……', 'ほら、もう目が離せませんね', 'いい子……そのまま、見ていてくださいね', 'わたしの胸だけ、見ていればいいんですよ', 'まばたきも、忘れてしまいましたね……ふふ']));
    }
    if (skillId === 'hypAsk') addHypno(this, e, C.ask / 2);   // 「お祈りの時間です」が当たった
    if (skillId === 'hypSway') {
      addHypno(this, e, C.sway, { hold: true });
      // 祈りの結界：主人公を 2 マスの輪で囲む（中にいると、催眠が 2 倍）
      if (!this.bound && !this.barriers().some((b) => b.owner === e.id)) this.placeBarrier(e, { shape: 'cage', r: 2, turns: 8, hp: 2, label: '祈りの結界' });
    }
    if (skillId === 'hypWhisper' || skillId === 'hypSleep') {
      const n = hypnoOf(this);
      if (n >= C.weakAt) this.handleEvents(this.conditions.addStatus('handLed', 3), e, skillId);
      if (n >= C.closeAt) this.handleEvents(this.conditions.addStatus('dreamFog', 3), e, skillId);
      addHypno(this, e, C.hit);
    }
  },

  /** 拘束（胸の中のお祈り）の 1 秒ごと */
  bindSecond(e) {
    addHypno(this, e, cfg(this).bind);
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addHypno(this, e, cfg(this).ask);
  },

  /** リアルタイム：ペンダントが揺れる瞬間に見えていると、催眠が溜まる */
  realtime(dt) {
    const hero = this.exp.hero;
    if (!hero || this.bound || this.solo || this.defeated || this.climax.isClimax()) return;
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0) continue;
      e.hypSway = (e.hypSway ?? 0) + dt;
      if (e.hypSway < SWAY_SEC) continue;
      e.hypSway = 0;
      if (!this.exp.map.isVisible(e.tx, e.ty) || chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 5) continue;
      const b = this.body(e);
      this.fx({ type: 'ring', x: b.x, y: b.y - 8, r: 18, color: '#ffd36b', width: 2, alpha: 0.8, life: 0.8 });
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 20, text: '……ゆらり', color: '#d9b8ff', size: 13, life: 0.8, rise: 8 });
      addHypno(this, e, cfg(this).seeingPerSec * SWAY_SEC);
    }
  },

  /** ターンの終わり：催眠 100 のイベント（できるときに）。押し付け自慰の誘い */
  turnEnd() {
    const run = this.save.currentRun;
    if (run.hypnoEventPending != null) {
      const e = this.exp.units.find((u) => u.id === run.hypnoEventPending && u.hp > 0);
      if (!e) run.hypnoEventPending = null;
      else if (!this.bound && !this.choice && !this.climax.isClimax()) selfOffer(this, e);
    }
    if ((run.runSkills?.pressSelf ?? 0) > 0) {
      const hero = this.exp.hero;
      const e = this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1);
      if (e && Math.random() < 0.35) this.speak(e, pick(['押していいんですよ……？', 'ほら、いつものように……', 'わたしの胸、汚してもいいんですよ？', 'わたしは何もしていませんよ？ ……あなたが、自分から', 'また、ここに来てしまったんですね♡']));
    }
  },

  /** イベントの台詞（その子のシーン） */
  soloLines(e) {
    if (!e.hypnoEvent) return null;
    return { see: 'あら……自分から、来てしまったのですね', tease: SYS.event, peak: 'さあ……ぜんぶ、出してしまいましょうね', after: 'わたしは、何もしていませんよ？ ……ふふ' };
  },

  /** イベントで果てた：負けの証「押し付け自慰」 */
  climaxStart() {
    const e = this.climaxBinders?.().map((b) => b.unit).find((u) => u?.speciesId === ID && u.hypnoEvent);
    if (!e) return;
    e.hypnoEvent = false;
    this.setMeter(K, 0);
    this.gainMark('hypnoSister', 1, { delay: 1.4 });
    this.grantPressSelf?.();
  },

  weights(e, actions, dist) {
    const n = hypnoOf(this);
    for (const a of actions) {
      if (a.skillId === 'hypBig') a.weight = n >= cfg(this).closeAt && dist <= 1 ? a.weight * 4 : 0;
      if (a.skillId === 'hypSway') a.weight *= this.barriers().some((b) => b.owner === e.id) ? 1 : 1.8;
      if (a.skillId === 'hypWhisper') a.weight *= n >= cfg(this).weakAt ? 1.6 : 0.6;
      if (a.skillId === 'hypBustHypno') a.weight *= n < cfg(this).closeAt ? 1.4 : 0.8;   // かかる前ほど、よく使う
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};
