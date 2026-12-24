// File: src/battle/combatDensity.js
// Combat のメソッド群：経験値の濃さと、味の好み。
//   ・濃さ（上限なし）：MP が少ない（30% 以下）ときに敵の技を受けると、経験値が濃くなっていく。
//     キス・ぱふぱふ・投げキッス・遠くから届く技ほど、よく濃くなる。焦らし（寸止め）の間も濃くなる
//   ・濃いほど、吸われる経験値が多い（drainHeroExp）。絶頂で、ほとんど搾り出される
//   ・味の好み（data/expTaste.js）：子によって好きな濃さが違い、焦らし方が変わる
import { densityGainMul } from './heroBonus.js';
import { tasteOf, tasteExpMul } from '../data/expTaste.js';
import { edgeLevelOf, edgeMasteryMul } from './edgeMastery.js';
import { heroDensityMul } from './heroUps.js';
import { treeMul } from './skillTree.js';
import { ownedHeroNodes } from './combatSpill.js';

// 最後のドレイン：溜めの台詞と、絞るときの言葉（部位ごと）
const FINAL_LINES = {
  bust: ['まだ出るでしょ？ ……胸で挟んで、最後の一滴まで搾ってあげる♡', 'おっぱいの中に、ぜんぶ置いていって。……ほら、ぎゅーっ', '谷間で、残ってるぶんまで、しぼり出してあげるね', 'まだ濃いの、残ってる。……胸でつぶして、ぜんぶもらうね♡'],
  mouth: ['ちゅ……まだ残ってる。最後の一滴まで、吸い出してあげる♡', '奥に残ってるの、ちゅーって……吸い上げてあげる', 'ごっくんするまで、離さないよ。……ほら、もう少し', 'いちばん濃いの、まだでしょ？ ……くちびるで、ぜんぶ♡'],
  hand: ['ほら、ぎゅーって……最後の一滴まで、この手で搾り取ってあげる♡', '手のひらで包んで……残ってるぶん、ぜんぶしぼるね', '指で、きゅうって。……まだ出るの、知ってるよ♡', 'もう出ないって顔してる。……でも、この手はごまかせないよ'],
  hip: ['逃がさないよ……お尻で押し潰して、最後の一滴まで搾り出してあげる♡', 'ずっしり座って……残ってるの、ぜんぶ押し出してあげる', 'お尻の下で、ぺしゃんこ。……まだ、出せるでしょ？', '重たいでしょ？ ……この重さで、最後までしぼるね♡'],
  foot: ['まだ残ってるの？ ……足で踏んで、最後の一滴まで搾ってあげる♡', '足の裏で、ぐりぐり……残ってるぶん、踏み出してあげる', '踏まれて出しちゃうんだ？ ……ほら、もうひと踏み♡', 'つま先で、きゅっ。……最後まで、ちゃんと出しきってね']
};
const pickLine = (a) => (Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a);
const DENSE_BIND_LINES = {
  top: ['うわ……こんなに濃いの、はじめて♡ ぜーんぶ、いただくね', 'こんなに溜めこんで……わたしに捕まるの、待ってたの？', 'とろっとろ♡ ……これ、ひとりじめしていいんだよね'],
  ripe: ['すっごい濃い匂い……♡ 捕まえちゃった、もう離さない', 'いい感じに熟れてる♡ ……いちばんおいしいところで、つかまえた', '溜めすぎだよ？ ……そのぶん、たっぷり吸ってあげる']
};
const SQUEEZE_WORDS = {
  bust: ['むにゅっ……', 'ぎゅうっ……', 'むぎゅうう……', '最後の一滴まで……♡'],
  mouth: ['ちゅうっ……', 'じゅるっ……', 'ちゅううう……', '最後の一滴まで……♡'],
  hand: ['ぎゅっ……', 'ぎゅうっ……', 'ぎゅううう……', '最後の一滴まで……♡'],
  hip: ['ぐりっ……', 'ぐにゅうっ……', 'ずっしり……', '最後の一滴まで……♡'],
  foot: ['ぐっ……', 'ぐりぐりっ……', 'ぎゅうう……', '最後の一滴まで……♡']
};

export const densityMethods = {
  expDensity() {
    return Math.max(0, this.save.currentRun.expDensity ?? 0);
  },

  // 吸われる経験値の倍率（濃さ）
  densityExpMul() {
    return 1 + this.expDensity() * (this.B.expDensity.expPer ?? 0);
  },

  // その技で、どれだけ濃くなりやすいか
  densifyMulOf(skillId, def) {
    const D = this.B.expDensity;
    if (def?.densify != null) return def.densify;
    if (def?.fx === 'blowKiss' || /blowKiss/i.test(skillId)) return D.blowKissMul;
    const ranged = (this.B.skills?.[skillId]?.range ?? 1) > 1;
    let m = 1;
    if (def?.fx === 'kiss' || /kiss|chu/i.test(skillId)) m = Math.max(m, D.kissMul);
    if (def?.fx === 'embrace' || /pafu/i.test(skillId)) m = Math.max(m, D.pafuMul);
    if (def?.fx === 'breath') m = Math.max(m, D.breathMul);
    if (ranged) m = Math.max(m, D.rangedMul);
    if (m === 1 && def?.category === 'special') m = D.specialMul;
    return m;
  },

  /**
   * 技を1段受けた。MP が少なければ、経験値が濃くなる
   * @returns {number} 濃くなった量
   */
  densityOnHit(skillId, def, hitCount, mpBefore, unit = null, { finisher = false, edge = false } = {}) {
    const { hs } = this;
    const D = this.B.expDensity;
    const r = mpBefore / Math.max(1, hs.maxMp);
    const sp = this.densitySpecialist(unit);   // 濃くする専門の子は、MP がいくつでも濃くする
    const mpAt = edge ? 1 : Math.max(sp?.mpAt ?? D.mpAt, finisher ? (D.finisherMpAt ?? D.mpAt) : 0);   // 必殺技・焦らしの技は、MP が多くても濃くする
    if (r > mpAt) return 0;
    const low = (1 + (D.lowMpBonus ?? 0) * (1 - r / Math.max(0.01, mpAt))) * (sp?.hitMul ?? 1);
    const skill = unit ? edgeMasteryMul(edgeLevelOf(this.p, unit.speciesId), this.B).hitDensity : 1;   // 焦らしの上手な子ほど、よく濃くする
    const fin = finisher ? (D.finisherMul ?? 1) : 1;
    const ed = edge ? (D.edgeHitMul ?? 1) : 1;   // 焦らしの技：しっかり濃くなる
    const web = unit?.speciesId ? treeMul(this.p, unit.speciesId, 'density', this.B) : 1;   // 2026-12-20：スキルウェブの縁「濃くする腕」
    const gain = (D.hitGain * this.densifyMulOf(skillId, def) * low * skill * fin * ed * web) / Math.max(1, hitCount);
    return this.addDensity(gain, { full: edge });
  },

  /** 濃くする専門の子なら、その数値（balance.expDensity.specialists） */
  densitySpecialist(unit) {
    return unit ? this.B.expDensity.specialists?.[unit.speciesId] ?? null : null;
  },

  /**
   * 一気に煮詰める技（技の定義の densityBurst）：MP に関係なく、決まった量 ＋ いまの濃さの割合だけ濃くなる。
   * イライラしていると、さらに煮詰まる（fretMul）。多段の技は、段に分けて
   */
  densityBurstOnHit(def, hitCount) {
    const db = def?.densityBurst;
    if (!db) return 0;
    const fret = this.conditions?.has?.('fretful') ? (db.fretMul ?? 1) : 1;
    const gain = ((db.flat ?? 0) + (db.pct ?? 0) * this.expDensity()) * fret / Math.max(1, hitCount);
    return this.addDensity(gain);
  },

  addDensity(gain, { full = false, noMpCut = false } = {}) {
    if (!(gain > 0)) return 0;
    gain *= densityGainMul(this.save, this.B);   // 技能「冷静な頭」
    gain *= heroDensityMul(this.p, this.B);   // 勇者のウェブの外周「濃さの手綱」
    gain *= this.kneadMul?.() ?? 1;   // もみほぐされている（2026-12-15。combatKnead.js）
    gain *= this.sealDensityMul?.() ?? 1;   // おあずけの札（2026-12-15。combatEast.js）
    const D = this.B.expDensity;
    if (!full && !noMpCut && this.hs.mp / Math.max(1, this.hs.maxMp) >= (D.highMpAt ?? 2)) gain *= Math.max(D.highMpMul ?? 1, this.kneadHighMpMul?.() ?? 0);   // ほぐされていると、ゆるむ   // noMpCut：リアルタイムの遠距離攻撃（2026-12-13）
    if (full || this.bound?.edge) gain *= this.weakEdgeMul?.() ?? 1;   // 永続デバフ「焦らしに弱い」：焦らしの間に濃くなる量   // MP が半分以上なら、ほとんど濃くならない（焦らしの技は別）
    const run = this.save.currentRun;
    const before = run.expDensity ?? 0;
    gain = this.softCapDensityGain(before, gain);   // ×40 を超えたところは、濃くなりにくい
    run.expDensity = before + gain;
    this.emit('expDensity', { gain, total: run.expDensity, before });
    return gain;
  },

  /** 濃くなる量：倍率が ×softCapMul を超えた分は、softCapGainMul 倍しか濃くならない（またぐときは、超えた分だけ） */
  softCapDensityGain(before, gain) {
    const D = this.B.expDensity;
    if (!D.softCapMul || !(gain > 0)) return gain;
    const cap = (D.softCapMul - 1) / D.expPer;
    const below = Math.max(0, Math.min(gain, cap - before));
    return below + (gain - below) * (D.softCapGainMul ?? 1);
  },

  /** 時間では、もう減らない（2026-11-23。densityAction を使う）。古い呼び出しのために残す */
  densityDecay() {},

  /**
   * 歩いた・攻撃した（kind：'move' / 'attack'）：濃さが少し抜ける（2026-11-23。自然に減るのは、これだけ）。
   *   濃さの actionRate の割合。×decayAboveMul を超えた分は、さらに aboveRate の割合
   */
  densityAction(kind) {
    const D = this.B.expDensity;
    const run = this.save.currentRun;
    const now = run?.expDensity ?? 0;
    if (!(now > 0) || this.bound || this.climax?.isClimax?.()) return;
    if (this.sealOn?.() || this.padlockOn?.()) return;   // おあずけの札・愛の南京錠のあいだは、歩いても減らない（2026-12-15・12-18）
    const cap = (D.decayAboveMul - 1) / D.expPer;
    const above = Math.max(0, now - cap);
    const next = Math.max(0, now - now * (D.actionRate?.[kind] ?? 0) - above * (D.aboveRate?.[kind] ?? 0));
    if (next >= now) return;
    run.expDensity = next;
    this.densityDecayAcc = (this.densityDecayAcc ?? 0) + (now - next);
    if (this.densityDecayAcc >= 1) {
      this.emit('expDensity', { gain: -this.densityDecayAcc, total: next, before: next + this.densityDecayAcc, decay: true });
      this.densityDecayAcc = 0;
    }
  },

  // 濃い（熟れごろ以上の）まま捕まった：その場で宣言される
  densityBindWarn(e) {
    const A = this.B.densityAura;
    const d = this.expDensity();
    const tier = A.tiers.filter((t) => d >= t.at).length;
    if (!e || tier < A.dangerTier) return;
    const info = A.tiers[tier - 1];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'wash', color: info.color, alpha: 0.35, mode: 'full', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 150, text: tier > A.dangerTier ? '食べごろの経験値、つかまえた……♡' : '熟れごろの経験値、つかまえた……♡', color: info.color, size: 30, life: 2.0, wobble: 0.1 });
    this.fx({ type: 'callout', delay: 0.7, x: hb.x, y: hy - 112, text: `（濃さ ${Math.round(d)}……ぜんぶ、吸われる）`, color: '#ffd6ec', size: 18, life: 2.0 });
    this.fx({ type: 'shake', delay: 0.3, power: 1.0 });
    this.emit('se', { id: 'temptPrelude', gain: 1.0 });
    this.later(0.9, () => { if (this.exp.units.includes(e)) this.speak(e, pickLine(tier > A.dangerTier ? DENSE_BIND_LINES.top : DENSE_BIND_LINES.ripe)); });
    this.emit('log', 'densityBound', { name: e.name, density: Math.round(d), label: info.label });
  },

  // 濃くなったことを、主人公の上に出す（技1回ぶんをまとめて）
  densityPopup(gain, mul = 1) {
    if (!(gain >= (this.B.expDensity.popupMin ?? 0))) return;
    const hb = this.body(this.exp.hero);
    const y = this.head(this.exp.hero).y;
    const big = mul >= 2.5;
    this.fx({ type: 'callout', delay: 0.3, x: hb.x - 70, y: y - 54, text: `${big ? 'とろっ……♡ ' : ''}経験値が濃くなる +${Math.round(gain)}`, color: big ? '#ff2d86' : '#ffb347', size: big ? 18 : 15, life: 1.3, rise: 12 });
    this.fx({ type: 'hearts', delay: 0.3, x: hb.x, y: y - 10, count: big ? 6 : 3, size: 0.8 });
  },

  /**
   * 濃さに混ざったウェブ（2026-12-15。balance.expDensity.webMix）：この濃さで果てると、最後のドレインで吸われるノードの数。
   *   倍率が perMul 上がるごとに 1 つ（max まで・持っているノードまで）。濃さの管の中に、溶けたノードとして見えている
   */
  climaxWebCount(density = this.expDensity()) {
    const W = this.B.expDensity.webMix;
    const dose = (this.eastDose?.() ?? 0) + (this.tentacleWeb?.() ?? 0) + (this.academyWebMelt?.() ?? 0);   // 淫紋の画数ぶんも（2026-12-18。combatAcademy.js）   // 注射の小悪魔ナースのおくすり（2026-12-15）・触手の吸いつき（2026-12-17）：1 つにつき、溶けこむノード +1・上限も +1
    if (!W || (!(density > 0) && !dose)) return 0;
    const mul = 1 + Math.max(0, density) * (this.B.expDensity.expPer ?? 0);
    const n = Math.floor((mul - 1) / Math.max(0.01, W.perMul ?? 1.5)) + dose;
    return Math.max(0, Math.min((W.max ?? 6) + dose, n, ownedHeroNodes(this.p).length));
  },

  // ---- 絶頂の溜め：絶頂した瞬間の濃さ（とその倍率）。絶頂の間のドレインは、すべてこの倍率で ----
  openClimaxPool() {
    const start = this.expDensity();
    this.climaxPool = { start, mul: this.densityExpMul(), burst: this.solo?.kind === 'burst', webN: this.climaxWebCount(start) };
    this.academyClimaxOpen?.(this.climaxPool);   // 学園の子：淫紋の収穫（倍率）・あいた南京錠（ぜんぶ彼女へ）（2026-12-18）
    this.doseSpent?.();
    this.tentacleWebSpent?.();   // 触手でウェブに吸いつかれた分も（2026-12-17。combatTentacle.js）   // おくすりは、この絶頂で使いきる（2026-12-15。combatEast.js）
  },

  /** 最後のドレインで、濃さに混ざっていたウェブも、いっしょに吸われる（拘束している子へ、順に） */
  climaxWebDrain(pool, binders) {
    const n = pool?.webN ?? 0;
    const taker = pool?.nodeTaker && this.exp.units.includes(pool.nodeTaker) && pool.nodeTaker.hp > 0 ? pool.nodeTaker : null;   // 淫紋・南京錠：溶けたウェブは、ぜんぶその子へ（2026-12-18）
    const live = taker ? [{ unit: taker }] : binders.filter((b) => b.unit && this.exp.units.includes(b.unit));
    if (!(n > 0) || !live.length || this.save.sandboxBackup) return 0;
    const W = this.B.expDensity.webMix ?? {};
    const hero = this.exp.hero;
    this.fx({ type: 'callout', delay: 0.5, x: this.body(hero).x, y: this.head(hero).y - 150, text: n > 1 ? `混ざっていたウェブも、${n} つ……♡` : '混ざっていたウェブも、いっしょに……♡', color: '#9fe3ff', size: 22, life: 1.8, wobble: 0.08 });
    this.emit('climaxWebDrain', { n });
    for (let i = 0; i < n; i++) {
      this.later(0.6 + 0.32 * i, () => {
        const u = live[i % live.length].unit;
        if (this.defeated || !this.exp.units.includes(u)) return;
        this.absorbHeroNode?.(u, { points: W.points, talk: i === 0 ? 0.5 : 0 });
      });
    }
    this.emit('log', 'girlNote', { text: `濃さに混ざっていた勇者のウェブのノードが、${n} つ、いっしょに吸われた（そのノードは閉じる。吸った子のウェブの「奪った力の枠」に宿る）` });
    return n;
  },

  /**
   * 吸われるたびに、溜めから濃さを使う。
   *   ふつうの絶頂：絶頂の時間に合わせて、最後のドレインの直前に「残す分（finalReserve）」へ届くよう、なめらかに減らす
   *   （前は 1 回ごとに一定量を使っていたので、途中で残す分まで減りきって、そのあと止まったまま吸われていた）
   *   暴発：1 回ごとに climaxPulseUse ずつ（最後のドレインが無い）
   */
  useClimaxPool() {
    const pool = this.climaxPool;
    const run = this.save.currentRun;
    const before = run.expDensity ?? 0;
    if (!pool || !(pool.start > 0) || before <= 0) return;
    const D = this.B.expDensity;
    let use;
    if (pool.burst) use = Math.min(before, pool.start * (D.climaxPulseUse ?? 0));
    else {
      const floor = pool.start * (D.finalReserve ?? 0);
      const c = this.climax;
      const span = Math.max(1, (c.duration ?? 1) - (D.finalLeadSec ?? 0));
      const k = Math.min(1, Math.max(0, ((c.elapsed ?? 0) + 1) / (span + 1)));   // 絶頂の瞬間の吸い上げで、もう少し減る
      const target = floor + (pool.start - floor) * (1 - k);
      use = Math.max(0, before - Math.max(floor, target));
    }
    if (!(use > 0)) return;
    run.expDensity = before - use;
    this.emit('expDensity', { gain: -use, total: run.expDensity, before, spent: true });
  },

  /**
   * 絶頂の残りが finalLeadSec になったら、最後のドレインを始める。絶頂の時間は止めて待つ：
   *   溜め（finalChargeSec。その子の台詞・鼓動・チャームポイントへ集まる光）
   *   → 絞り（finalSqueezes 回、finalSqueezeGapSec ごと。最後の 1 回で、残りの濃さを特大で吸う）
   *   → 余韻（finalAfterSec）→ 絶頂を終える
   */
  climaxFinalCheck(info) {
    const pool = this.climaxPool;
    const D = this.B.expDensity;
    if (!pool || pool.burst || pool.finalStarted || this.defeated) return;
    if (info.remainingSec > D.finalLeadSec + 1e-9) return;   // 濃さが無くても、最後のドレインは起きる（最低 finalMinDensity 分）
    pool.finalStarted = true;
    if (this.holdFinalDrain?.()) return;   // つづけて果てさせる途中（お尻シーフのハメハメ）：最後のドレインは、最後の絶頂だけ
    this.climax.freeze(true);
    const charge = D.finalChargeSec * (this.solo?.flow && this.solo.kind !== 'release' ? this.B.solo.flow.finalChargeMul ?? 1 : 1);   // 出しきりは、溜めもたっぷり   // 流れの型：濃くする段に時間を使ったので、最後の溜めは短く
    this.climaxFinalChargeFx(charge);
    this.later(charge, () => this.climaxFinalSqueeze(pool));
  },

  /** 最後のドレインの台詞と部位（いちばん前で絞っている子） */
  finalDrainLead() {
    const b = this.climaxBinders()[0];
    const unit = b?.unit ?? null;
    const attr = b?.attr ?? this.solo?.attr ?? (unit ? this.attrOf(unit.speciesId) : 'mouth');
    return { unit, attr, line: pickLine(FINAL_LINES[attr] ?? FINAL_LINES.mouth), squeeze: SQUEEZE_WORDS[attr] ?? SQUEEZE_WORDS.mouth };
  },

  /** 最後のドレインの溜め：台詞のあと、鼓動が早まり、光とハートがチャームポイントへ集まっていく */
  climaxFinalChargeFx(sec) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const { unit, attr, line } = this.finalDrainLead();
    this.fx({ type: 'wash', color: '#2a0420', alpha: 0.35, mode: 'edge', life: sec + 0.6, inSec: sec * 0.5 });
    this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.18, mode: 'edge', life: sec + 0.4, inSec: sec * 0.9 });
    // 鼓動：だんだん早く・強く
    const beats = 6;
    for (let i = 0; i < beats; i++) this.emit('se', { id: 'lowMpHeartbeat', delay: sec * (1 - Math.pow(1 - i / beats, 1.6)), gain: 0.55 + 0.1 * i });
    // 吸い上げのうねりが、だんだん近づいてくる
    for (let i = 0; i < 3; i++) this.emit('se', { id: 'suctionSwell', delay: sec * (0.25 + 0.25 * i), gain: 0.5 + 0.25 * i, layered: true });
    this.fx({ type: 'speedLines', delay: sec * 0.6, color: '#ffd6ec', count: 40, alpha: 0.35, x: hb.x, y: hy, life: sec * 0.5 });
    // 技のシーン（一枚絵）では、台詞と光はシーンの画面が出す。マップの上には重ねない
    if (unit && this.exp.units.includes(unit) && !this.solo) {
      this.speak(unit, line);
      const eb = this.body(unit);
      // その子のチャームポイントへ、主人公から光が集まっていく（まだ吸わない：ためる）
      this.fx({ type: 'swirl', delay: 0.5, x: eb.x, y: this.head(unit).y + 10, shapes: ['heart', 'dot', 'heartLine'], colors: [this.theme(unit).main, '#ffd6ec', '#b85cff'], count: 30, r0: 160, r1: 10, turns: 1.4, life: sec - 0.4, size: [5, 10], glow: true });
      this.fx({ type: 'flow', delay: 0.6, from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x, y: this.head(unit).y + 20 }, shapes: ['dot', 'heart'], colors: ['#ffd6ec', this.theme(unit).main], count: 14, size: [3, 6], life: sec - 0.5, spread: 20, glow: true });
    }
    if (!this.solo) this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 100, text: 'まだ、濃いのが残ってる……♡', color: '#ff7ab8', size: 26, wobble: 0.1, life: sec });
    this.emit('finalDrainCharge', { sec, unit, attr, line, solo: Boolean(this.solo) });
    this.emit('log', 'densityFinalCharge', {});
  },

  /** 絞り：チャームポイントで、ぎゅっ、ぎゅうっ……と。最後の 1 回で、残りの濃さを特大で吸う */
  climaxFinalSqueeze(pool) {
    const D = this.B.expDensity;
    const n = Math.max(1, D.finalSqueezes ?? 4);
    const gap = D.finalSqueezeGapSec ?? 0.55;
    const alive = () => this.climaxPool === pool && this.climax.isClimax() && !this.defeated;
    if (!alive()) {
      this.climax.freeze(false);
      return;
    }
    const { unit, attr, squeeze } = this.finalDrainLead();
    for (let i = 0; i < n; i++) {
      this.later(i * gap, () => {
        if (!alive()) return;
        const last = i === n - 1;
        this.emit('finalSqueeze', { i, n, last, unit, attr, word: squeeze[Math.min(i, squeeze.length - 1)] });
        if (last) {
          this.climaxFinalDrain();
          // 2026-12-11：絶頂を終える（拘束を解く）のは、最後のドレインの演出がぜんぶ終わってから
          //   （能力の吸い取り：0.5 + 0.35 秒 × 人数、吸った子のハートの弾け：1.2 秒 + 1 秒）
          const tail = Math.max(D.finalAfterSec ?? 0.9, D.finalReleaseSec ?? 2.4, 1.3 + 0.35 * Math.max(0, this.climaxBinders().length - 1) + 0.8);
          this.later(tail, () => {
            if (this.climaxPool !== pool) return;
            this.climax.finishNow();
          });
          return;
        }
        const k = (i + 1) / n;
        this.emit('drainPulse', { strength: 0.5 + 0.4 * k });
        this.emit('se', { id: 'bindSuck', gain: 0.6 + 0.4 * k });
        this.emit('se', { id: 'drainGulp', gain: 0.7 + 0.4 * k });   // ごくっ
        this.emit('se', { id: 'lowMpHeartbeat', gain: 0.8 + 0.3 * k });
        this.fx({ type: 'shake', power: 0.6 + 0.8 * k });
        this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.1 + 0.12 * k, mode: 'edge', life: 0.4, inSec: 0.03 });
        const hero = this.exp.hero;
        const hb = this.body(hero);
        if (unit && this.exp.units.includes(unit) && !this.solo) {
          const eb = this.body(unit);
          this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x, y: this.head(unit).y + 20 }, shapes: ['heart', 'dot'], colors: ['#ff2d86', this.theme(unit).main], count: 10 + 8 * i, size: [4, 9], life: 0.55, spread: 18, glow: true });
          this.fx({ type: 'callout', x: eb.x + 50, y: this.head(unit).y - 30 - 12 * i, text: squeeze[Math.min(i, squeeze.length - 1)], color: this.theme(unit).main, size: 22 + 4 * i, life: 0.9, rise: 10 });
        }
        if (this.solo) this.emit('soloPulse', { progress: 0.95, lost: 0, levelsLost: 0 });
      });
    }
    // 出し切った余韻のあとで、絶頂を終える（残りの秒の吸い上げは、もう無い）：上の最後の 1 回から（2026-12-11）
  },

  /** 最後のドレイン：絶頂の終わりに濃さが残っていれば、0 にして特大で吸う（暴発では起きない） */
  climaxFinalDrain() {
    const pool = this.climaxPool;
    const run = this.save.currentRun;
    const left = run.expDensity ?? 0;
    if (!pool || pool.burst || pool.finalDone || this.defeated) return null;
    pool.finalDone = true;
    const binders = this.climaxBinders();
    if (!binders.length) return null;
    run.expDensity = 0;   // 先に 0 に（このドレインでは、もう使わない）
    this.lastLevelDownSeAt = Date.now() / 1000;   // レベルが下がったときの射精音は、ここでは鳴らさない（下で 2 回鳴らす）
    if (left > 0) this.emit('expDensity', { gain: -left, total: 0, before: left, spent: true });
    // 最後のドレイン（2026-11-22）：冒険を始めたレベルの finalLevelRate（5%）の段数を、まとめて搾り取る（濃さ・倍率には寄らない）
    const releaseMul = this.solo?.kind === 'release' ? this.B.burst.release.finalMul : 1;   // 出しきりの誘い：暴発で使い残した分まで、ぜんぶ
    const levels = Math.max(1, Math.round(this.heroStartLv() * (this.B.expDensity.finalLevelRate ?? 0.05) * releaseMul));
    const res = this.drainHeroExp(0, { focus: true, exact: this.expForLevels(levels) });
    this.expLedger = Math.max(0, (this.expLedger ?? 0) - (res.lost ?? 0));   // 帳簿からも外す（あとの吸い上げで、余分に合わせない）
    this.finalHarvest?.(binders);   // 2026-11-30：レベルは 3 分の 1 にして、かわりに、それぞれの子が好きな能力も吸う（combatHarvest.js）
    this.climaxWebDrain(pool, binders);   // 2026-12-15：濃さに混ざっていたウェブも
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const n = binders.length;
    this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.4, mode: 'full', life: 1.4, inSec: 0.08 });
    if (!this.solo) this.fx({ type: 'callout', x: hb.x, y: hy - 120, text: '濃いの、ぜんぶ……♡', color: '#ff2d86', size: 40, wobble: 0.12, life: 1.8 });
    this.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['heart', 'heart', 'heartLine', 'dot'], colors: ['#ff2d86', '#b85cff', '#ffd6ec'], count: 60, speed: [160, 420], size: [7, 15], life: 1.3, gravity: 60, glow: true });
    this.emit('se', { id: 'expDrained', gain: 1.4 });
    this.emit('se', { id: 'megaDrain', gain: 1.2 });   // 大量に吸われる：ごくっ、ごくっ……と飲み下されて、甘く沈む
    // 大量に吸われる見た目：画面が大きく揺れて白く光り、主人公から全員へ、光とハートの奔流
    this.fx({ type: 'shake', power: 3 });
    this.later(0.5, () => this.fx({ type: 'shake', power: 2.2 }));
    this.later(1.0, () => this.fx({ type: 'shake', power: 1.6 }));
    this.fx({ type: 'flash', color: '#ffffff', alpha: 0.55, life: 0.35 });
    this.fx({ type: 'speedLines', color: '#ff9fd0', count: 70, alpha: 0.6, x: hb.x, y: hy, life: 1.2 });
    this.fx({ type: 'ring', x: hb.x, y: hy, r: 260, color: '#ff2d86', width: 10, alpha: 0.8, life: 0.9 });
    this.fx({ type: 'ring', delay: 0.25, x: hb.x, y: hy, r: 380, color: '#b85cff', width: 8, alpha: 0.6, life: 1.1 });
    for (const [bi, { unit }] of binders.entries()) {
      if (!unit || !this.exp.units.includes(unit)) continue;
      const eb = this.body(unit);
      for (let w = 0; w < 4; w++) {
        this.fx({ type: 'flow', delay: 0.05 + 0.28 * w + 0.06 * bi, from: { x: hb.x, y: hy + 10 }, to: { x: eb.x, y: this.head(unit).y + 20 }, shapes: ['heart', 'heartLine', 'dot', 'star'], colors: ['#ff2d86', '#ffd6ec', '#b85cff', this.theme(unit).main], count: 26, size: [5, 12], life: 0.7, spread: 30, arc: 50, glow: true });
      }
      this.fx({ type: 'burst', delay: 1.2, x: eb.x, y: this.head(unit).y, shapes: ['heart', 'star'], colors: [this.theme(unit).main, '#ffffff'], count: 30, speed: [80, 260], size: [6, 12], life: 1.0, glow: true });
    }
    // 射精音を 2 回：搾り出される、どくん、どくん
    const gap = this.B.expDensity.finalCumGapSec ?? 0.55;
    this.emit('se', { id: 'climaxLevelDown', exact: true });
    this.emit('se', { id: 'climaxLevelDown', exact: true, delay: gap });
    this.emit('drainPulse', { strength: 1 });
    if (res.lost > 0) {
      for (const { unit } of binders) {
        const share = res.units * this.B.bound.expShareRate / n;
        // 失う量は、ちょうど決まった段数（主人公から、帳尻合わせで余分に吸わない）
        this.later(0.3, () => this.gainDrainExperience(unit, share, { shown: Math.round(res.lost / n) }));
        const eb = this.body(unit);
        this.fx({ type: 'flow', delay: 0.15, from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x, y: this.head(unit).y + 20 },
          shapes: ['heart', 'dot', 'heart'], colors: ['#ff2d86', this.theme(unit).main, '#ffd6ec'], count: 40, size: [6, 12], life: 1.0, spread: 30, glow: true });
      }
      if (this.solo) {
        for (const { unit } of binders) this.emit('soloDrainPopup', { unit, amount: Math.round(res.lost / n), delay: 0.2 });
        this.emit('soloPulse', { progress: 1, lost: res.lost * 3, levelsLost: res.levelsLost });
      } else this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: hy - 80, text: `EXP -${res.lost}`, style: 'exp', big: true });
    }
    this.emit('log', 'densityFinalDrain', { density: Math.round(left), amount: res.lost });
    return res;
  },

  // 絶頂の終わり：溜めをしまう。暴発（D）は最後のドレインが無いので、残りの濃さはそのまま
  densityClimaxSpend() {
    const pool = this.climaxPool;
    this.climaxPool = null;
    const run = this.save.currentRun;
    const now = run.expDensity ?? 0;
    if (!pool || !(pool.start > 0)) return;
    if (pool.burst) {
      this.emit('log', 'densityHalfSpent', { from: Math.round(pool.start), to: Math.round(now) });
      return;
    }
    if (now > 0) {
      run.expDensity = 0;
      this.emit('expDensity', { gain: -now, total: 0, before: now, spent: true });
    }
    this.emit('log', 'densitySpent', { from: Math.round(pool.start), to: 0 });
  },

  // その子が、いまの濃さで吸う経験値の倍率
  tasteExpMulOf(u) {
    return tasteExpMul(this.B, tasteOf(u?.speciesId), this.expDensity());
  }
};
