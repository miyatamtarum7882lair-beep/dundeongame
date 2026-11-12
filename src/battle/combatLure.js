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
import { ATTRS } from '../data/enemies.js';
import { loseHeroExp } from './expDrain.js';
import { expNeeded, expScale } from './damage.js';
import { charmAttrsOf } from '../data/charmAttrs.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const FINISHER_LINES = ['ふふ、自分から来たの？♡ ……いいよ、ぜんぶあげる', 'わかってて来たんだ♡ ……じゃあ、本気で', 'その顔……食らいたかったんだね♡'];
// 吸い取ったときの台詞
const STEAL_LINES = {
  rp: 'その悔しさ、おいしい……♡ 次はもっと、悔しがらせてあげる',
  upgrade: 'あなたが積み上げたもの、ぜーんぶ、わたしのものになっていくね♡',
  resist: 'ここ、もう守れないね♡ ……わたしの中で、ずっと溶かしてあげる',
  levels: 'ん……レベル、ごちそうさま♡ あなたの強さ、ちゃーんと覚えたよ'
};
const BACK_LINES = ['あはっ♡ ほんとに後ろ向いてくれた……いい子♡', 'ありがと♡ ……じゃあ、後ろから、いっぱい', '背中、無防備……♡ もう、逃がさない'];
const BACK_ASK_LINES = ['ねえ……後ろ、向いて？♡ いいこと、してあげる', 'ちょっとだけ、背中見せて？♡ ……お願い', '後ろ向いてくれたら……すっごく気持ちよくしてあげる♡', 'ね、目つぶって、後ろ向いて？♡ ……こわくないよ'];
const BACK_SULK_LINES = ['……向いてくれないの？♡ じゃあ、正面から', 'ちぇ……後ろからが、いちばん効くのに♡', 'ふーん……警戒してるんだ♡'];
// 主人公から見て、その子が背中側にいるか
export function isBehindHero(hero, e) {
  return (e.tx - hero.tx) * hero.dir.dx + (e.ty - hero.ty) * hero.dir.dy < 0;
}

/** 重みつきのくじ（{ id, w } の並び） */
function pickByWeight(list) {
  const total = list.reduce((a, x) => a + x.w, 0);
  if (!(total > 0)) return null;
  let r = Math.random() * total;
  for (const x of list) if ((r -= x.w) <= 0) return x;
  return list[list.length - 1];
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
    // 上位技を覚えていれば、それ。ほかは 2 つの必殺技から、強さに応じたくじで（いつも同じ技にならないように）
    if (e.advancedSkillUnlocked && e.advancedSkill && SKILL_DEFS[e.advancedSkill]?.category === 'special') return e.advancedSkill;
    const cands = ids.filter((id) => SKILL_DEFS[id]?.category === 'special' && !SKILL_DEFS[id]?.timed).map((id) => {
      const n = B.skills[id] ?? {};
      return { id, w: 0.05 + (n.mpRate ?? 0) + 2 * (n.expRate ?? 0) };
    });
    return pickByWeight(cands)?.id ?? null;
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
    if (backSkill && Math.random() < L.backChance * freq * this.lureFreqMul(e.speciesId, 'back') * (this.floorCfg().backMul ?? 1)) {
      if (this.exp.map.isVisible(e.tx, e.ty) && Math.random() < 0.7) this.speak(e, pick(BACK_ASK_LINES));
      return { kind: 'backTease', skillId: backSkill };
    }
    return null;
  },

  // 後ろから当てたい技：いまの距離で使える技（拘束技は除く）。特殊技があればそれ、なければ通常攻撃
  backSkillOf(e, dist, sees) {
    const { actions } = this.enemyActions(e, dist, sees);
    const usable = actions.filter((a) => a.skillId && a.category !== 'bind' && a.category !== 'move' && a.category !== 'idle');
    // 使える必殺技から、くじで（いつも同じ技にならないように）
    const specials = usable.filter((a) => a.category === 'special' && !SKILL_DEFS[a.skillId]?.timed).map((a) => ({ id: a.skillId, w: 0.05 + (this.B.skills[a.skillId]?.mpRate ?? 0) }));
    return pickByWeight(specials)?.id ?? usable[0]?.skillId ?? null;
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
      const text = it.kind === 'finisher' ? '（自分から……必殺技の前に、立ってしまった♡）' : it.kind === 'combo' ? '（自分から……二人の間に、入ってしまった♡）' : '（自分から……お尻のほうへ、近づいてしまった♡）';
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
    if (st.densify) {
      // 煮詰め：一撃ごとに、経験値がどろっと濃くなる（MP に関係なく）
      const g = this.addDensity(st.densify * (1 + 0.25 * index));
      this.fx({ type: 'cloud', from: { x: hb.x, y: hb.y - 10 }, to: { x: hb.x, y: hb.y - 40 }, colors: ['#ffb347', th.main], count: 8, r: [10, 34], life: 1.0, spread: 30, lift: 18 });
      this.fx({ type: 'callout', x: hb.x - 80, y: hy - 60 - 10 * index, text: `経験値が煮詰まる +${Math.round(g)}（濃さ ${Math.round(this.expDensity())}）`, color: '#ffb347', size: 15 + index, life: 1.0, rise: 10 });
    }
    if (last) {
      this.fx({ type: 'wash', color: th.main, alpha: 0.32, mode: 'full', life: 1.2, inSec: 0.1 });
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 220, color: th.main, width: 8, alpha: 0.9, life: 0.9 });
      this.fx({ type: 'hearts', x: hb.x, y: hy, count: 24, size: 1.4 });
      this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 140, text: st.finish, color: th.main, size: 30, life: 1.8, wobble: 0.1 });
      this.fx({ type: 'shake', power: 1.2 });
      this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, st.finish); });
      if (pl.ctx?.lure === 'finisher') this.later(0.9, () => this.finisherSteal(e));   // 何かを吸い取って、自分の力にする
    }
  },

  // ---- 必殺技の吸い取り：主人公の何かを吸い取って、その子の力にする ----
  finisherSteal(e) {
    if (!e || !this.exp.units.includes(e) || this.defeated) return [];
    const S = this.B.lure.steal;
    const pool = this.stealOptions(e);
    const took = [];
    const pickOne = () => {
      const left = pool.filter((o) => !took.includes(o.id));
      const total = left.reduce((t, o) => t + o.w, 0);
      let r = Math.random() * total;
      for (const o of left) { r -= o.w; if (r <= 0) return o; }
      return left[left.length - 1] ?? null;
    };
    const first = pickOne();
    if (!first) return [];
    took.push(first.id);
    const second = Math.random() < S.extraChance ? pickOne() : null;
    if (second) took.push(second.id);
    this.emit('se', { id: 'demonSteal' });
    [first, second].filter(Boolean).forEach((o, i) => this.later(i * 1.3, () => this.stealDo(e, o.id, i)));
    return took;
  },

  // いま吸い取れるもの
  stealOptions(e) {
    const S = this.B.lure.steal;
    const p = this.p;
    const out = [];
    if ((p.rp ?? 0) > 0) out.push({ id: 'rp', w: S.weights.rp });
    if (Object.values(p.baseUpgrades ?? {}).some((v) => v > 0)) out.push({ id: 'upgrade', w: S.weights.upgrade });
    if (this.stealResistAttr(e)) out.push({ id: 'resist', w: S.weights.resist });
    if (this.hs.level > (this.B.bound.expDrainMinLevel ?? 1)) out.push({ id: 'levels', w: S.weights.levels });
    return out;
  },

  stealResistAttr(e) {
    const attrs = charmAttrsOf(e.speciesId);
    return attrs.find((a) => this.p.resistances[a] !== undefined && this.p.resistances[a] > this.B.resist.floor) ?? null;
  },

  stealDo(e, id, i) {
    if (!this.exp.units.includes(e)) return;
    const S = this.B.lure.steal;
    const p = this.p;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const eh = this.head(e);
    const th = this.theme(e);
    let lost = '';
    let gained = '';
    let color = '#b06bff';
    if (id === 'rp') {
      const n = Math.min(p.rp, Math.max(S.rpMin, Math.round(p.rp * S.rpRate)));
      p.rp -= n;
      this.raceGain(e, n * S.rpRacePts);
      lost = `雪辱ポイント -${n}`;
      gained = `雪辱を喰らって、種族の糧に`;
      color = '#9fe3ff';
    } else if (id === 'upgrade') {
      const r = this.eco.drainBaseUpgrade(e);
      if (!r) return;
      lost = '拠点の加護';
      gained = '加護を、わたしの力に';
      color = '#9fe3ff';
    } else if (id === 'resist') {
      const a = this.stealResistAttr(e);
      if (!a) return;
      const cur = p.resistances[a];
      p.resistances[a] = Math.max(this.B.resist.floor, cur - S.resist);
      this.emit('log', 'resistDown', { attr: ATTRS[a]?.label ?? a, from: cur, to: p.resistances[a] });
      this.growPerkOf(e);
      lost = `${ATTRS[a]?.label ?? a}の耐性 ${cur} → ${p.resistances[a]}`;
      gained = '耐性を吸って、永続能力が深まる';
      color = '#ff6fd0';
    } else if (id === 'levels') {
      const hs = this.hs;
      const minLv = this.B.bound.expDrainMinLevel ?? 1;
      const n = Math.min(S.levels, hs.level - minLv);
      if (n <= 0) return;
      let amount = hs.exp;
      for (let k = 1; k < n; k++) amount += expNeeded(hs.level - k, this.B) - 1;   // 下がった段は「必要値 - 1」から始まる
      amount += 1;   // ちょうど n 段下がるところまで
      const res = loseHeroExp(hs, amount, { needFn: (lv) => expNeeded(lv, this.B), levelUp: this.B.battle.levelUp, minLevel: minLv, keepHp: true });
      this.runStats().expLost += res.lost;
      this.gainDrainExperience(e, res.lost / expScale(hs.level + res.levelsLost, this.B));
      this.emit('heroExpDrained', { amount: res.lost, levelsLost: res.levelsLost, level: hs.level });
      lost = `レベル -${res.levelsLost}`;
      gained = `レベル ${res.levelsLost} 段ぶんの経験値を、自分のものに`;
      color = '#ffd36b';
    }
    // 演出：主人公から黒紫の靄が抜け、その子へ吸い込まれて、その子が光る
    this.fx({ type: 'wash', color: '#3a0040', alpha: 0.35, mode: 'full', life: 1.3, inSec: 0.2 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 90, color: '#7a2bff', width: 6, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: eh, shapes: ['dot', 'star', 'heart', 'fluff'], colors: ['#2a0033', '#7a2bff', color, th.main], count: 40, size: [5, 11], life: 1.0, glow: true });
    this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 110 - i * 30, text: `吸い取られた……　${lost}`, color, size: 22, life: 2.2, rise: 10, wobble: 0.06 });
    this.fx({ type: 'burst', delay: 0.9, x: this.body(e).x, y: eh.y, shapes: ['star', 'heart'], colors: ['#7a2bff', th.main, '#ffffff'], count: 26, speed: [60, 200], size: [5, 10], life: 1.1, gravity: -40, glow: true });
    this.fx({ type: 'ring', delay: 0.9, x: this.body(e).x, y: this.body(e).y, r: 110, color: '#7a2bff', width: 6, alpha: 0.8, life: 0.8 });
    this.fx({ type: 'callout', delay: 1.0, x: this.body(e).x, y: eh.y - 70, text: `${gained}♡`, color: th.main, size: 18, life: 2.0, rise: 12 });
    this.emit('se', { id: 'demonAbsorb', delay: 0.8 });
    this.emit('anim', { unit: e, tag: 'skill_sexyPose', delay: 0.9 });
    this.later(1.1, () => { if (this.exp.units.includes(e)) this.speak(e, STEAL_LINES[id] ?? 'ふふ……もらっちゃった♡'); });
    this.emit('log', 'finisherSteal', { name: e.name, lost, gained });
    this.emit('persist');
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
