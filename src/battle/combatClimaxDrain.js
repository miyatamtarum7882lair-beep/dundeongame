// File: src/battle/combatClimaxDrain.js
// 絶頂のドレイン 1 回ごとの「直接吸われている」演出と、デバフ・能力のドレイン（2026-12-04。数値は balance.climaxDrain）
//   呼ぶところ：拘束の絶頂（combatBindPulse.climaxPulses）・技で果てたシーン（combatSolo.soloClimaxSecond）・絶頂中の搾り取り（combatSqueeze）
//   演出は、チャームポイント（吸う部位）× 女の子（系統の形・その子の色・その子の言葉）で変える：
//     口：主人公の口から、その子の唇へ吸い上げる（唇の粒・吸いこむ渦・ときどき画面にキスマーク）
//     胸：胸の谷間へ沈めて、搾り取る（やわらかく潰れる輪・泡）
//     尻：上から重く打ちつけて、押し出す（揺れ・沈む輪・桃）
//     足：足の裏で踏みにじって、床へ搾り出す（足裏の粒・下へ流れる）
//     手：指で絞り上げる（手の粒・上へ扱き上げる）
//   毎回、主人公とその子の部位を光の帯（beam）でつなぎ、主人公の部位から経験値の粒が帯を伝ってその子へ流れこむ。
//   ポップアップ：吸われるたびに、その部位の「◯◯に弱い +x%」（デバフ）。能力は statPerPulse ずつ貯まり、1 を越えた回に、その子が好きな能力を吸う（「我慢の最大値 -1」など）
import { lineageOf } from '../data/lineages.js';
import { WEAKNESSES } from '../data/weaknesses.js';

/** 部位ごとの動き：shapes（粒）・words（擬音）・part（その子の体の高さ。0 足もと 〜 1 頭）・heroPart（主人公の、吸われる所） */
const CHARM = {
  mouth: { shapes: ['lips', 'heart', 'drop'], words: ['ちゅるるっ♡', 'じゅぞぞっ', 'ちゅぱっ♡', 'んむぅ……♡', 'ずずっ', 'ちゅうぅ♡'], part: 0.92, heroPart: 0.92, motion: 'suck', se: 'climaxDrainSuck' },
  bust: { shapes: ['heart', 'bubble', 'fluff'], words: ['むにゅうっ♡', 'ぎゅむぅ', 'たぷんっ', 'ぱふぱふ♡', 'うずもれて……', 'しぼってあげる♡'], part: 0.66, heroPart: 0.78, motion: 'smother', se: 'climaxDrainSmother' },
  hip: { shapes: ['peach', 'heart', 'heartLine'], words: ['どすんっ♡', 'ずぷっ', 'ぱんっ♡', 'ぐりぐりっ', 'のしっ', 'おしりで、ぜんぶ♡'], part: 0.42, heroPart: 0.45, motion: 'pound', se: 'climaxDrainPound' },
  foot: { shapes: ['sole', 'heart', 'drop'], words: ['ぐりぐり♡', 'すりすり', 'ぎゅうっ', 'ふみふみ♡', 'ほら、足で♡', 'にじにじ'], part: 0.05, heroPart: 0.4, motion: 'grind', se: 'climaxDrainGrind' },
  hand: { shapes: ['hand', 'heart', 'dot'], words: ['しこしこ♡', 'きゅっきゅっ', 'にぎにぎ', 'しぼって♡', 'さきっぽまで♡', 'しゅっしゅっ'], part: 0.55, heroPart: 0.45, motion: 'milk', se: 'climaxDrainMilk' },
  all: { shapes: ['heart', 'star', 'heartLine'], words: ['じゅるるっ♡', 'ぜんぶ、ちょうだい♡', 'ごくっ', 'ちゅうぅ♡', 'まだ出るね♡', 'とろぉ……'], part: 0.6, heroPart: 0.6, motion: 'suck', se: 'climaxDrainSuck' }
};
/** 系統ごとに、粒の形を 1 つ足す（女の子ごとに見た目が変わる） */
const LINEAGE_SHAPE = { thief: 'coin', imp: 'fang', maid: 'ribbon', succubus: 'bat', gal: 'star', onee: 'rose', fallen: 'cross', idol: 'note', bunny: 'card', monster: 'flame' };

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const round1 = (v) => Math.round(v * 10) / 10;

export const climaxDrainMethods = {
  /** その子の、絶頂のドレインの見た目（部位・形・色・言葉） */
  climaxDrainStyle(u, attr) {
    const c = CHARM[attr] ?? CHARM.all;
    const th = this.theme(u);
    const own = this.B.girls?.[u.speciesId]?.climaxDrain ?? null;   // その子だけの言葉・形（balance.girls.<id>.climaxDrain）
    const lin = LINEAGE_SHAPE[lineageOf(u.speciesId)];
    return {
      ...c,
      shapes: own?.shapes ?? (lin ? [...c.shapes, lin] : c.shapes),
      words: own?.words ?? c.words,
      se: own?.se ?? c.se,
      main: th.main,
      accent: th.accent ?? th.sub ?? '#ffd6ec'
    };
  },

  /**
   * 絶頂のドレイン 1 回（吸われたあとに呼ぶ）。u：吸った子・attr：吸った部位・res：drainHeroExp の結果
   *   idx：同じ瞬間に吸った何人目か（演出をずらす）
   */
  climaxDrainHit(u, attr, res, { idx = 0, loss = true } = {}) {
    const C = this.B.climaxDrain;
    const hero = this.exp?.hero;
    if (!C || !hero || !u || !this.exp.units.includes(u) || !(res?.lost > 0)) return;
    const st = this.climaxDrainStyle(u, attr);
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const hf = this.feetY(hero);
    const eb = this.body(u);
    const ey = this.head(u).y;
    const ef = this.feetY(u);
    const at = (top, foot, k) => foot + (top - foot) * k;
    const from = { x: hb.x, y: at(hy, hf, st.heroPart) };
    const to = { x: eb.x, y: at(ey, ef, st.part) };
    const big = Math.min(1, (res.levelsLost ?? 0) / 3 + 0.35);   // 吸われた多さ（レベルが下がるほど派手に）
    const d = 0.06 * idx;
    u.climaxDrainN = (u.climaxDrainN ?? 0) + 1;
    const n = u.climaxDrainN;
    // ---- つながり：主人公の部位とその子の部位を、光の帯でつなぎ、経験値の粒が流れこむ ----
    this.fx({ type: 'beam', delay: d, from, to, color: st.main, width: 6 + 8 * big, life: 0.42 });
    this.fx({ type: 'beam', delay: d + 0.03, from, to, color: '#ffffff', width: 2 + 2 * big, life: 0.3 });
    this.fx({ type: 'flow', delay: d, from, to, shapes: [...st.shapes, 'dot'], colors: [st.main, '#9fe3ff', '#ffffff', st.accent], count: 10 + Math.round(10 * big), size: [4, 9], life: 0.42, spanSec: 0.3, arc: 18, spread: 10, glow: true });
    // 主人公の部位から、抜けていく
    this.fx({ type: 'burst', delay: d, x: from.x, y: from.y, shapes: ['dot', 'heart'], colors: ['#9fe3ff', '#ffffff', st.main], count: 6 + Math.round(6 * big), speed: [30, 90], size: [3, 6], life: 0.4, gravity: -30 });
    // その子の部位へ、吸いこまれる（内へすぼまる渦）
    this.fx({ type: 'swirl', delay: d + 0.15, x: to.x, y: to.y, shapes: st.shapes, colors: [st.main, '#ffffff', st.accent], count: 10 + Math.round(8 * big), r0: 70 + 30 * big, r1: 4, turns: 0.9, life: 0.55, size: [4, 8], glow: true });
    // ---- 部位ごとの動き ----
    switch (st.motion) {
      case 'suck':
        this.fx({ type: 'ring', delay: d + 0.1, x: from.x, y: from.y, r: 26, color: st.main, width: 3, alpha: 0.8, life: 0.35 });
        if (n % (C.kissMarkEvery ?? 3) === 0) this.emit('bodyMark', { attr: 'mouth', power: 1 + big, motion: 'suck' });
        break;
      case 'smother':
        this.fx({ type: 'ring', delay: d, x: from.x, y: from.y, r: 46 + 20 * big, squash: 0.7, color: st.main, width: 6, alpha: 0.75, life: 0.6 });
        this.fx({ type: 'ring', delay: d + 0.12, x: from.x, y: from.y, r: 30, squash: 0.7, color: '#ffffff', width: 3, alpha: 0.6, life: 0.45 });
        this.fx({ type: 'shake', delay: d, power: 0.25 + 0.2 * big });
        break;
      case 'pound':
        this.fx({ type: 'ring', delay: d, x: hb.x, y: hf - 4, r: 54 + 26 * big, squash: 0.4, color: st.main, width: 7, alpha: 0.85, life: 0.55 });
        this.fx({ type: 'impact', delay: d, x: from.x, y: from.y, size: 36 + 20 * big });
        this.fx({ type: 'shake', delay: d, power: 0.6 + 0.5 * big });
        break;
      case 'grind':
        this.fx({ type: 'flow', delay: d + 0.05, from: { x: hb.x, y: hb.y }, to: { x: hb.x + (Math.random() - 0.5) * 40, y: hf + 6 }, shapes: ['drop', 'dot'], colors: ['#9fe3ff', st.main], count: 6, size: [3, 6], life: 0.35, arc: 0 });
        this.fx({ type: 'ring', delay: d, x: hb.x, y: hf - 2, r: 40, squash: 0.35, color: st.main, width: 5, alpha: 0.8, life: 0.5 });
        this.fx({ type: 'shake', delay: d, power: 0.2 });
        break;
      case 'milk':
        for (let k = 0; k < 3; k++) this.fx({ type: 'beam', delay: d + 0.08 * k, from: { x: from.x - 8 + 8 * k, y: from.y + 22 }, to: { x: from.x - 8 + 8 * k, y: from.y - 26 }, color: k === 1 ? '#ffffff' : st.main, width: 3, life: 0.22 });
        this.fx({ type: 'shake', delay: d, power: 0.15 });
        break;
      default:
        break;
    }
    // 音：部位ごとの当たり → 吸い出される流れ → その子が飲みこむ（その子の位置から）
    if (st.se) this.emit('se', { id: st.se, tx: u.tx, ty: u.ty, delay: d, gain: 0.8 + 0.3 * big, params: { big } });
    this.emit('anim', { unit: hero, tag: 'hit' });
    if (n % 2 === 1 || big >= 1) {
      this.fx({ type: 'callout', delay: d + 0.05, x: to.x + (Math.random() - 0.5) * 50, y: ey - 30 - Math.random() * 20, text: pick(st.words), color: st.main, size: 20 + 8 * big, life: 0.85, rise: 14, wobble: 0.1 });
    }
    // ---- デバフ・能力のドレイン（ポップアップ） ----
    if (!loss) return;   // 連携技の相方：演出だけ（デバフ・能力は、1 回に 1 つ）
    this.climaxDrainDebuff(u, attr, d);
    this.climaxDrainStat(u, d);
  },

  /** その部位の弱さを、少し刻む（毎回）。ポップアップ「唇に弱い +0.3%（42.1%）」 */
  climaxDrainDebuff(u, attr, d = 0) {
    const C = this.B.climaxDrain;
    const id = WEAKNESSES[attr] ? attr : null;
    if (!id || !(C.weakPct > 0)) return null;
    const ev = this.gainWeakness?.(id, C.weakPct, { quiet: true });
    if (!ev) return null;
    // 同じ瞬間（mergeSec のうち）に何人も吸ったら、部位ごとに 1 行へまとめる（数字が重なって読めなくならないように）
    const now = Date.now();
    const bag = this.climaxPopBag && now - this.climaxPopBag.at < 2000 ? this.climaxPopBag : (this.climaxPopBag = { at: now, items: {}, open: false });
    const it = (bag.items[id] ??= { gain: 0, after: 0, n: 0 });
    it.gain += ev.after - ev.before;
    it.after = ev.after;
    it.n += 1;
    if (!bag.open) {
      bag.open = true;
      bag.at = now;
      this.later(C.popupMergeSec ?? 0.2, () => this.climaxDrainFlush(bag, d));
    }
    return ev;
  },

  /** まとめた弱さのポップアップを出す（部位ごとに 1 行・縦に並べる） */
  climaxDrainFlush(bag, d = 0) {
    if (this.climaxPopBag === bag) this.climaxPopBag = null;
    const hero = this.exp?.hero;
    if (!hero) return;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    Object.entries(bag.items).forEach(([id, it], k) => {
      const def = WEAKNESSES[id];
      const times = it.n > 1 ? ` ×${it.n}` : '';
      this.fx({ type: 'damage', delay: d + 0.18 + 0.1 * k, x: hb.x - 56, y: hy - 20 - 34 * k, text: `${def.label} +${round1(it.gain)}%${times}（${round1(it.after)}%）`, color: def.color, style: 'weakGain' });
    });
  },

  /** 能力：statPerPulse ずつ貯まり、1 を越えたら、その子が好きな能力を少し吸う（戻らない。ポップアップは harvestTake の lossPopup） */
  climaxDrainStat(u, d = 0) {
    const C = this.B.climaxDrain;
    if (!(C.statPerPulse > 0)) return 0;
    u.climaxStatCarry = (u.climaxStatCarry ?? 0) + C.statPerPulse;
    if (u.climaxStatCarry < 1) return 0;
    u.climaxStatCarry -= 1;
    const pk = this.harvestPick?.(u);
    if (!pk) return 0;
    const amt = this.harvestAmount?.(pk.kind, pk.attr, C.stat) ?? 0;
    if (!(amt > 0)) return 0;
    return this.harvestTake?.(u, pk.kind, pk.attr, amt, { quiet: true, delay: d + 0.32 }) ?? 0;
  }
};
