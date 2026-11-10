// File: src/battle/combatLure.js
// Combat のメソッド群：誘いの印（行動予告の足元のマーク）。
//   ・必殺技（finisher）：敵の目の前のマスに印を出す。主人公が自分から印に移動したら「自分から食らいに行った」。
//     その一撃はとても強く、演出も大きい。その子は、それから必殺技を出しやすくなる（ゲームをまたいで残る）
//   ・後ろを向いて♡（backTease）：その子が、後ろから技を当てたくて「後ろを向いて♡」とお願いしてくる。
//     主人公が自分からその子に背中を向けたら（向きを変える・離れる向きに歩く）、その技を後ろから、とても強く受ける。
//     その子は、それからお願いしてきやすくなる。向かなければ、いつもどおり正面から技を使う
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { chebyshev, canStep } from '../dungeon/gridMath.js';
import { ULTIMATE_BY_RACE } from '../data/ultimateSkills.js';
import { conditionOfRace } from './economy.js';
import { finisherStyleOf } from '../data/finisherStyles.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const FINISHER_LINES = ['ふふ、自分から来たの？♡ ……いいよ、ぜんぶあげる', 'わかってて来たんだ♡ ……じゃあ、本気で', 'その顔……食らいたかったんだね♡'];
const BACK_LINES = ['あはっ♡ ほんとに後ろ向いてくれた……いい子♡', 'ありがと♡ ……じゃあ、後ろから、いっぱい', '背中、無防備……♡ もう、逃がさない'];
const BACK_ASK_LINES = ['ねえ……後ろ、向いて？♡ いいこと、してあげる', 'ちょっとだけ、背中見せて？♡ ……お願い', '後ろ向いてくれたら……すっごく気持ちよくしてあげる♡', 'ね、目つぶって、後ろ向いて？♡ ……こわくないよ'];
const BACK_SULK_LINES = ['……向いてくれないの？♡ じゃあ、正面から', 'ちぇ……後ろからが、いちばん効くのに♡', 'ふーん……警戒してるんだ♡'];
// 主人公から見て、その子が背中側にいるか
export function isBehindHero(hero, e) {
  return (e.tx - hero.tx) * hero.dir.dx + (e.ty - hero.ty) * hero.dir.dy < 0;
}

export const lureMethods = {
  // その子が、自分から食らいに行かれた回数（種族ごと・ゲームをまたいで残る）
  lureCount(raceId, kind) {
    return this.p.lured?.[raceId]?.[kind] ?? 0;
  },

  lureFreqMul(raceId, kind) {
    const L = this.B.lure;
    return Math.min(L.freqMax, 1 + L.freqPerLure * this.lureCount(raceId, kind));
  },

  // 必殺技：最上位技が使えるならそれ。なければ、その子のいちばん強い特殊技（上位技を含む）
  finisherSkillOf(e) {
    const B = this.B;
    if (this.ultimateReady(e) && (e.ultimateCdTurn ?? -1) <= this.exp.turnCount) return ULTIMATE_BY_RACE[e.speciesId]?.id ?? null;
    const def = ENEMIES_BY_ID[e.speciesId];
    const ids = [...(def?.skills ?? [])];
    if (e.advancedSkillUnlocked && e.advancedSkill) ids.push(e.advancedSkill);
    let best = null;
    for (const id of ids) {
      if (SKILL_DEFS[id]?.category !== 'special') continue;
      const n = B.skills[id] ?? {};
      const v = (n.mpRate ?? 0) + 2 * (n.expRate ?? 0) + (id === e.advancedSkill ? 0.5 : 0);
      if (!best || v > best.v) best = { id, v };
    }
    return best?.id ?? null;
  },

  // 印を置くマス：その子の隣で、主人公が「1歩で」乗れる空きマス（主人公の隣・壁の角は斜めに抜けない）。無ければ null
  lureMarkTile(e) {
    const ex = this.exp;
    const hero = ex.hero;
    let best = null;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const x = e.tx + dx;
        const y = e.ty + dy;
        if ((x === hero.tx && y === hero.ty) || !ex.walk(x, y) || ex.unitAt(x, y)) continue;
        if (chebyshev(x, y, hero.tx, hero.ty) !== 1 || !canStep(ex.walk, hero.tx, hero.ty, x - hero.tx, y - hero.ty)) continue;   // 1歩で乗れない印は、意味がない
        const d = Math.abs(dx) + Math.abs(dy) + 0.1 * (Math.abs(x - hero.tx) + Math.abs(y - hero.ty));
        if (!best || d < best.d) best = { x, y, d };
      }
    }
    return best ? { x: best.x, y: best.y } : null;
  },

  // 行動予告（rollIntent から）：必殺技・後ろを向いて♡
  rollLureIntent(e, dist, sees) {
    const L = this.B.lure;
    if (!L.enabled || !sees || dist > L.maxDist || this.bound || e.bonding) return null;
    const freq = this.tuning().showFreq;
    const fin = this.finisherSkillOf(e);
    if (fin && Math.random() < L.finisherChance * freq * this.lureFreqMul(e.speciesId, 'finisher')) {
      const mark = this.lureMarkTile(e);
      if (mark) return { kind: 'finisher', skillId: fin, mark };
    }
    // 後ろを向いて♡：いま正面にいて、後ろから当てたい技があるとき
    const backSkill = isBehindHero(this.exp.hero, e) ? null : this.backSkillOf(e, dist, sees);
    if (backSkill && Math.random() < L.backChance * freq * this.lureFreqMul(e.speciesId, 'back')) {
      if (this.exp.map.isVisible(e.tx, e.ty) && Math.random() < 0.7) this.speak(e, pick(BACK_ASK_LINES));
      return { kind: 'backTease', skillId: backSkill };
    }
    return null;
  },

  // 後ろから当てたい技：いまの距離で使える技（拘束技は除く）。特殊技があればそれ、なければ通常攻撃
  backSkillOf(e, dist, sees) {
    const { actions } = this.enemyActions(e, dist, sees);
    const usable = actions.filter((a) => a.skillId && a.category !== 'bind' && a.category !== 'move' && a.category !== 'idle');
    const special = usable.filter((a) => a.category === 'special').sort((a, b) => (this.B.skills[b.skillId]?.mpRate ?? 0) - (this.B.skills[a.skillId]?.mpRate ?? 0))[0];
    return (special ?? usable[0])?.skillId ?? null;
  },

  // 主人公が向きを変えた（探索から）。お願いされていた子に背中を向けたら、自分から向いたことになる
  heroFaced() {
    const hero = this.exp.hero;
    for (const e of this.exp.units) {
      const it = e.intent;
      if (e.kind !== 'enemy' || it?.kind !== 'backTease') continue;
      const behind = isBehindHero(hero, e);
      if (behind && !it.volunteered) {
        const hb = this.body(hero);
        const th = this.theme(e);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: '（お願いされて……背中を、向けてしまった♡）', color: '#ff7ac8', size: 20, life: 1.8, wobble: 0.08 });
        this.fx({ type: 'flow', from: this.head(e), to: { x: hb.x, y: hb.y }, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 12, size: [4, 8], life: 0.9, glow: true });
        this.emit('se', { id: 'heartPop', gain: 0.9 });
      }
      it.volunteered = behind;
    }
  },

  // 主人公が1歩動いた（探索から）。印に乗ったら、自分から食らいに行ったことになる
  heroSteppedOn(x, y) {
    for (const e of this.exp.units) {
      const it = e.intent;
      if (e.kind !== 'enemy' || !it?.mark || it.volunteered || it.mark.x !== x || it.mark.y !== y) continue;
      it.volunteered = true;
      const hb = this.body(this.exp.hero);
      const hy = this.head(this.exp.hero).y;
      const th = this.theme(e);
      const text = it.kind === 'finisher' ? '（自分から……必殺技の前に、立ってしまった♡）' : '（自分から……お尻のほうへ、近づいてしまった♡）';
      this.fx({ type: 'callout', x: hb.x, y: hy - 100, text, color: it.kind === 'finisher' ? '#ffd36b' : '#ff7ac8', size: 20, life: 1.8, wobble: 0.08 });
      this.fx({ type: 'flow', from: { x: hb.x, y: hy }, to: this.head(e), shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 14, size: [4, 8], life: 0.9, glow: true });
      this.emit('se', { id: 'heartPop', gain: 0.9 });
    }
  },

  /**
   * 予告どおりの誘いを実行する（enemyDecide から）。
   * @returns {null|'move'|undefined} undefined なら、いつもの流れ（必殺技を普通に使う）に任せる
   */
  resolveLure(e, intent, dist) {
    const hero = this.exp.hero;
    const on = intent.volunteered && intent.mark && hero.tx === intent.mark.x && hero.ty === intent.mark.y && dist <= 1;
    if (intent.kind === 'finisher') {
      if (!on || !intent.skillId) return undefined;
      this.lureFinisher(e, intent.skillId);
      return null;
    }
    if (intent.kind === 'backTease') {
      const range = this.B.skills[intent.skillId]?.range ?? 1;
      if (intent.volunteered && isBehindHero(hero, e) && intent.skillId && dist <= range && (dist <= 1 || this.exp.map.isVisible(e.tx, e.ty))) {
        this.lureBack(e, intent.skillId);
        return null;
      }
      if (this.exp.map.isVisible(e.tx, e.ty) && Math.random() < 0.5) this.speak(e, pick(BACK_SULK_LINES));
      return undefined;   // 向いてくれなかった：いつもどおり
    }
    return undefined;
  },

  addLure(e, kind) {
    this.p.lured ??= {};
    const r = (this.p.lured[e.speciesId] ??= {});
    r[kind] = (r[kind] ?? 0) + 1;
    this.emit('persist');
  },

  // 自分から、必殺技を食らいに行った
  lureFinisher(e, skillId) {
    const L = this.B.lure;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(e);
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    this.addLure(e, 'finisher');
    this.speak(e, pick(FINISHER_LINES));
    this.fx({ type: 'wash', color: '#ffd36b', alpha: 0.22, life: 1.4, inSec: 0.15 });
    this.fx({ type: 'shake', power: 1.3 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 160, color: '#ffd36b', width: 7, alpha: 0.9, life: 0.9 });
    this.fx({ type: 'ring', delay: 0.2, x: hb.x, y: hb.y, r: 240, color: th.main, width: 5, alpha: 0.7, life: 1.1 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['heart', 'star', 'heartLine'], colors: ['#ffd36b', th.main, '#ffffff'], count: 34, r0: 190, r1: 12, turns: 1.4, life: 1.1, size: [6, 11], glow: true });
    const style = finisherStyleOf(e.speciesId, SKILL_DEFS[skillId]);   // その子ならではの必殺技（回数・演出）
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 150, text: `自分から食らいに行った♡　${style.label}・威力 ×${L.finisherMul}`, color: '#ffd36b', size: 28, life: 2.2, wobble: 0.1 });
    this.emit('se', { id: 'ultimateCharge', tx: e.tx, ty: e.ty });
    this.emit('log', 'lureFinisher', { name: e.name, skill: this.skillLabel(skillId, e) });
    const cid = conditionOfRace(e.speciesId);
    if (cid && L.finisherCondGain) this.handleEvents(this.conditions.gain(cid, L.finisherCondGain, { floorKey: this.floorKey() }), e, null);
    this.raceGain(e, L.racePts ?? 0);
    this.useSkill(e, skillId, { choiceResolved: true, choiceAnswer: 'accept', lure: 'finisher', finisher: style });
  },

  // 必殺技の一撃ごとの演出（型ごとに違う）。最後の一撃は大きく
  finisherHitFx(pl, index, count) {
    const st = pl.lureStyle;
    const e = pl.e;
    const th = this.theme(e);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const last = index === count - 1;
    const ox = (Math.random() - 0.5) * 90;
    const oy = (Math.random() - 0.5) * 50;
    this.fx({ type: 'callout', x: hb.x + ox, y: hy - 30 + oy, text: st.texts[index % st.texts.length], color: th.main, size: 22 + (last ? 6 : 0), life: 0.9, rise: 14, wobble: 0.08 });
    this.fx({ type: 'burst', x: hb.x + ox * 0.5, y: hb.y - 10 + oy * 0.5, shapes: st.shapes, colors: [th.main, th.glow, '#ffffff'], count: 10 + 2 * index, speed: [60, 180], size: [5, 9], life: 0.8, gravity: -30, glow: true });
    if (st.ring) this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 80 + 22 * index, squash: 0.5, color: th.main, width: 5, alpha: 0.75, life: 0.5 });
    if (st.heavy) {
      this.fx({ type: 'flash', color: '#ffffff', alpha: 0.45, life: 0.22 });
      this.fx({ type: 'shake', power: 1.5 });
      this.fx({ type: 'speedLines', color: th.main, count: 40, alpha: 0.5 });
    } else {
      this.fx({ type: 'shake', power: 0.35 });
    }
    if (st.kissMark) this.fx({ type: 'kiss' });
    if (st.swirl) this.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: st.shapes, colors: [th.main, th.glow], count: 14, r0: 120, r1: 10, turns: 1.0, life: 0.8, size: [4, 8], glow: true });
    if (st.sparkle) this.fx({ type: 'sparkle', x: hb.x + ox * 0.4, y: hy + oy * 0.4 });
    if (last) {
      this.fx({ type: 'wash', color: th.main, alpha: 0.32, mode: 'full', life: 1.2, inSec: 0.1 });
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 220, color: th.main, width: 8, alpha: 0.9, life: 0.9 });
      this.fx({ type: 'hearts', x: hb.x, y: hy, count: 24, size: 1.4 });
      this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 140, text: st.finish, color: th.main, size: 30, life: 1.8, wobble: 0.1 });
      this.fx({ type: 'shake', power: 1.2 });
      this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, st.finish); });
    }
  },

  // お願いされて、自分から背中を向けた：後ろから、その技をとても強く受ける
  lureBack(e, skillId) {
    const L = this.B.lure;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(e);
    this.addLure(e, 'back');
    this.speak(e, pick(BACK_LINES));
    this.fx({ type: 'wash', color: '#ff7ac8', alpha: 0.2, life: 1.3, inSec: 0.15 });
    this.fx({ type: 'shake', power: 1.0 });
    this.fx({ type: 'hearts', x: hb.x, y: hy, count: 22, size: 1.3 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 10, shapes: ['heart', 'ribbon', 'heartLine'], colors: [th.main, '#ffd6ec', '#ff7ac8'], count: 28, r0: 170, r1: 10, turns: 1.3, life: 1.0, size: [6, 10], glow: true });
    this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 150, text: `自分から背中を向けた♡　後ろから ×${L.backMul}`, color: '#ff7ac8', size: 26, life: 2.2, wobble: 0.1 });
    this.emit('log', 'lureBack', { name: e.name, skill: this.skillLabel(skillId, e) });
    const cid = conditionOfRace(e.speciesId);
    if (cid && L.backCondGain) this.handleEvents(this.conditions.gain(cid, L.backCondGain, { floorKey: this.floorKey() }), e, null);
    this.raceGain(e, L.racePts ?? 0);
    this.useSkill(e, skillId, { choiceResolved: true, choiceAnswer: 'accept', lure: 'back' });
  }
};
