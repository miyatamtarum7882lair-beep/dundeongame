// File: src/battle/combatLimit.js
// 2026-12-01：我慢の二重底「限界」（docs/limit.md・数値は balance.limit）。Combat に mixin で取り込む。
//   我慢が尽きると「限界」に入る。内部の mp は最大から減り、見える限界ゲージは 0 から 100 まで増える。
//     ・BGM が限界の曲に変わり、画面が少し寄る（src/app：combat.limitOn() を見る）
//     ・どんな技でも、経験値が濃くなり、こぼれる（収穫の時間）。リアルタイムの遠距離攻撃も、限界のあいだだけこぼれる
//     ・拘束の外では通常 70 まで。技 1 回で進む量は最大の skillCap まで
//       例外（limitFinish）：50 からは、連携・最上位技・宣言が決まると、拘束の外でも果てる
//     ・拘束の中では、焦らしながら、ゆっくり削る（1 秒に最大の bindRatePerSec まで）。0 になると、いつもの焦らし → 絶頂へ
//     ・女の子は、なかなか果てさせてくれない（すぐ果てると、収穫の時間が短くなるから）
//   おねだり（beg*）：限界のあいだ、目の前の子に「果てさせ方」をおねだりできる（拘束で・その子の技で・見とれて・最上位技で・ふたりで・数えて）。
//     受けると、その子が承知して、そのやり方で果てさせてくれる（早く終わるが、濃く・その部位に弱くなる。受け入れると損）
//   絶頂が始まると、限界は終わる（絶頂のあと、我慢は満タンに戻る：climaxController.restoreMp）
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { isIndirect } from '../data/indirectSkills.js';
import { ATTR_WEAKNESS } from '../data/weaknesses.js';
import { ULTIMATE_BY_RACE } from '../data/ultimateSkills.js';
import { evRunning, eventHostOf } from './girls/girlEvent.js';
import { GIRL_BEG, LINEAGE_BEG, DEFAULT_BEG } from '../data/girlBegs.js';
import { lineageOf } from '../data/lineages.js';
import { treeSkillsOf } from './skillTree.js';
import { isSpillSkill } from '../data/spillSkills.js';
import { spawnFoxClone } from './girls/stage4/foxClones.js';
import { pick, nowSec } from '../core/util.js';

const L = (c) => c.B.limit;
const ENTER_LINES = [
  'もう、限界でしょ？ ……でも、まだイかせてあげない♡',
  'ふふ、我慢、なくなっちゃったね♡ ……ここからが、いちばん美味しいの',
  'いま果てたら、もったいないよ？ ……もっと、こぼしてから♡',
  '限界の顔……♡ そのまま、ずっと、ぎりぎりでいてね',
  'ほら、もう我慢、残ってないよ？ ……ここから先は、わたしたち次第',
  '負けちゃったね♡ ……でも、果てるのは、もうちょっと先'
];
// 限界ゲージがとどめの線に届いた。
const BRINK_LINES = [
  'もう、あとひと押しだね♡ ……だれが、押してあげよっか',
  'びくびくしてる……♡ つぎに、すごいのが来たら、終わっちゃうね',
  'まだ逃げるの？ ……それとも、逃げてるふり？♡',
  'ここから先は、ふたりで来たら、もう無理だよね♡',
  '果てたくないなら、いま離れないと……♡ 足、動く？'
];
const HOLD_LINES = [
  'まだだめ♡ ……もうちょっと、こぼしてから',
  'イきたい？ ……ふふ、知ってる。でも、まだ♡',
  'ぎりぎりのところ、ずっと続けてあげる♡',
  'ほら、またこぼれた……♡ もったいないね',
  'こぼれるたびに、顔がとろけてく♡',
  'イかせてあげないけど、離してもあげない♡',
  '早く終わらせたいなら……おねだり、してみる？'
];
// {way} は主人公の頼み（選択肢の言葉）。女の子が『』で言い直す
const BEG_LINES = [
  'いま……『{way}』って、おねだりしたよね？♡ ……いいよ',
  '『{way}』、だって♡ ……しかたないなあ。叶えてあげる',
  'ちゃんと言えたね♡ 『{way}』……そのとおりに、果てさせてあげる',
  'おねだり、かわいい♡ ……『{way}』が、いいんだ？',
  '負けたくなかったはずなのに……『{way}』、なんてね',
  '自分から『{way}』って言っちゃった♡ ……もう、取り消せないよ'
];

// 2026-12-14：おねだりの会話（app/holdButtons.js の画面）。主人公は話さない：女の子が、主人公の気持ちを代弁する
export const BEG_OPEN = [
  'イきたいって、顔に書いてある……♡ ねえ、どうしてほしいの？',
  'ふふ、もう限界なんだ♡ ……どうやって果てたいか、言ってごらん？',
  'そんな目で見て……おねだり、したいんでしょ？♡',
  '我慢、できないんだね♡ ……どうしてほしいか、ちゃんと選んで？',
  'ねえ、どうやって負けたい？ ……選ばせてあげる♡',
  '我慢したぶん、ごほうびほしいでしょ？ ……言ってみて'
];
export const BEG_THINK = [
  'へえ……『{way}』がいいんだ♡ ……どうしよっかなあ',
  'ふーん、『{way}』……♡ そんなに、ほしいの？',
  '『{way}』、ねえ……♡ ……ちょっと、考えちゃう',
  'かわいいおねだり……♡ 『{way}』、かあ',
  'あんなに我慢してたのに、『{way}』なんて言うんだ？',
  '『{way}』……ほんとに、それでいいの？ ……ふふ'
];

export const limitMethods = {
  /** 限界のあいだか（絶頂の最中は、もう限界ではない） */
  limitOn() {
    return Boolean(L(this)?.enabled && this.save.currentRun.limit) && !this.climax?.isClimax?.() && !this.limitBypass && !this.limitEventHost();
  },

  /** 我慢の mp と魔力の mana は別。絶頂開始で run.limit が消えた後も、演出の最後まで 100 を保つ。 */
  limitPct() {
    if (this.climax?.isClimax?.()) return 100;
    if (!this.limitOn()) return 0;
    const { mp, maxMp } = this.hs;
    return Math.min(100, Math.max(0, (maxMp - mp) * 100 / Math.max(1, maxMp)));
  },

  // 内部で残り 1 のまま焦らす間、まだ 100 と表示しない。とどめの目盛りも先取りしない。
  limitReading() {
    const pct = this.limitPct();
    const at = Math.round((1 - L(this).finish.at) * 100);
    if (pct >= 100) return 100;
    return Math.min(pct < at ? at - 1 : 99, Math.round(pct));
  },

  limitGainText(amount) {
    const n = Math.round(amount * 1000 / Math.max(1, this.hs.maxMp)) / 10;
    return n > 0 ? `限界ゲージ +${n}` : '限界ゲージ ↑';
  },

  // 限界に入ったときの mp の入れ直しを「我慢が多い」と判定して、濃さを割り引かない。
  addLimitDensity(base) {
    this.addDensity?.(base * (1 + this.limitPct() / L(this).densityStep), { noMpCut: true });
  },

  /** 女の子のイベント（主人公が受けたもの）の最中か：そのあいだは、どの経路で削られても、今までどおり（光線・仕掛けで削るイベントも） */
  limitEventHost() {
    const h = eventHostOf(this);
    return Boolean(h && (evRunning(h) || h.gev?.phase === 'beg' || h.hthHaming || h.hthEvent?.phase === 'hame' || h.hthEvent?.phase === 'hameEnd'));
  },

  /**
   * 限界の決まりを外す相手か：主人公が自分から受けたもの（女の子のイベントの最中・ハメハメ・おねだり）。
   *   そのあいだは、今までどおり果てられる（女の子の「とどめ」ではないので）
   */
  limitBypassFor(e) {
    return Boolean(this.begging || (e && (e.hthHaming || evRunning(e) || e.gev?.phase === 'beg')));
  },

  /** 拘束の外で通常の限界ゲージの上限に届いたか。 */
  limitAtFloor() {
    return this.limitOn() && !this.bound && this.hs.mp <= this.limitFloor();
  },

  /** 限界に入る（我慢が尽きた。mpSpent・checkClimaxStart から） */
  enterLimit() {
    const C = L(this);
    const run = this.save.currentRun;
    if (!C?.enabled || run.limit || this.defeated || this.climax?.isClimax?.() || this.solo) return false;
    const hs = this.hs;
    run.limit = { since: this.exp?.turnCount ?? 0, budget: 0, spillT: C.bindSpillSec, holdT: C.holdLineSec, begs: 0, begged: false };
    hs.mp = hs.maxMp;   // 限界 0 から始める
    this.shotHeat = 0;   // 2026-12-14：遠距離攻撃の当たりすぎの熱も、0 から（combatShots.shotHeatAdd）
    // 拘束されたまま限界に入った（2026-12-02）：焦らしは、ここから先の「絶頂の直前」にやり直す（前の焦らしが残っていると、最後に焦らされなかった）
    if (this.bound && !this.bound.giveUp) { this.bound.edge = null; this.bound.edged = false; this.bound.edgeRounds = 0; }
    const hero = this.exp?.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.35, mode: 'full', life: 1.4, inSec: 0.08 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: '限界……我慢が、尽きた', color: '#ff2d86', size: 30, life: 2.4, wobble: 0.08 });
      this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 96, text: '限界ゲージが 100 で絶頂', color: '#ffd6ec', size: 17, life: 2.6 });
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 160, color: '#ff2d86', width: 8, alpha: 0.9, life: 0.9 });
      this.fx({ type: 'shake', power: 1.4 });
    }
    this.emit('se', { id: 'limitEnter', gain: 1 });
    this.emit('limitChange', { on: true });
    this.emit('log', 'girlNote', { text: '我慢が尽きた。限界ゲージが 100 で絶頂。拘束の外では通常 70 まで。目の前の子に「おねだり」もできる' });
    const g = this.limitSpeaker();
    if (g) this.later(0.7, () => { if (this.exp.units.includes(g)) this.speak(g, pick(ENTER_LINES)); });
    this.emit('persist');
    return true;
  },

  /**
   * 焦らしを待つか（2026-12-02）：限界がある冒険で、まだ限界に入っていない拘束は、焦らさない。
   *   焦らすのは「絶頂の直前」＝限界ゲージが満ちかけたときだけ（前は、我慢が少ないまま捕まると、すぐ焦らされ、
   *   合図で我慢が尽きてから限界に入り、最後の絶頂の前には焦らしが無かった）。
   *   自分から受けたもの（あきらめ・おねだり・女の子のイベント）・負けの見せ場・搾り取り・こぼれ拘束は、いままでどおり
   */
  edgeHeldForLimit() {
    const C = L(this);
    const b = this.bound;
    if (!C?.enabled || !b || this.save.currentRun.limit) return false;
    if (b.giveUp || b.defeatShow || b.squeeze || b.spill || this.solo || this.limitBypass || this.begging || this.limitEventHost?.()) return false;
    return true;
  },

  /**
   * 限界のとどめ（2026-12-22）：拘束の外でも、強いもの（連携・最上位技・宣言）なら果てさせられるか。
   *   from：その技が始まったときの内部の mp。最大の finish.at 以下から始まった技だけ（限界に入ってすぐは、今までどおり果てない＝収穫の時間）
   *   おあずけ（鍵・札・南京錠）のあいだは、だめ
   */
  limitFinishReady(from = this.hs.mp) {
    const F = L(this).finish;
    return Boolean(F?.enabled && this.limitOn() && !this.bound && !this.solo && !this.defeated && from <= this.hs.maxMp * F.at
      && !this.lockOn?.() && !this.sealOn?.() && !this.padlockOn?.());
  },

  /** その最上位技は、とどめになる種類か（捕まえる技・仕込みの技は、ならない） */
  limitUltKind(def) {
    return Boolean(def?.ultimate && def.category !== 'bind' && !def.setup);
  },

  /** その予告を受けると、果てるか（予告の札「受けると、果てる」。果てさせない組・捕まえる最上位技には、付けない） */
  limitIntentFinishes(e, it) {
    if (!it || !this.limitFinishReady()) return false;
    if (it.kind !== 'combo') return this.limitUltKind(SKILL_DEFS[it.skillId]);
    if (it.duet) return !this.comboKeepsMp({ def: { id: it.comboId } });   // 重ね看板（水の都）
    const p = this.exp.units.find((u) => u.id === it.partnerId && u.hp > 0);
    return Boolean(p && !this.comboKeepsMp?.(this.comboOf(e, p)));
  },

  /** とどめを刺す：限界の決まりを外して go（シーンを始める）を呼ぶ。始まらなければ、ゲージを元に戻す @returns {boolean} 果てる */
  limitFinish(go) {
    const prev = this.limitBypass;
    const mp = this.hs.mp;
    this.limitBypass = true;
    this.hs.mp = Math.min(mp, 1);
    let ok = false;
    try { ok = Boolean(go()); } finally { this.limitBypass = prev; }
    if (!ok) this.hs.mp = mp;
    return ok;
  },

  /**
   * 自分から頼んで果てるシーン（おねだり・肖像画のキス など）：限界の決まりを外し、「自分から」の印を付ける。
   *   begging だけなら「限界の決まりの外」の意味（耳・お腹のスライムなど、女の子が果てさせるものも使う）なので、分けてある（2026-12-22）
   */
  begScene(go) {
    const prev = [this.begging, this.begWish];
    this.begging = true;
    this.begWish = true;
    try { return go(); } finally { [this.begging, this.begWish] = prev; }
  },

  /** 最上位技が決まった（onStageEnd から）：とどめ */
  limitUltFinish(e, pl) {
    if (!this.limitUltKind(pl?.def) || !this.limitFinishReady(pl.limitStart ?? this.hs.mp)) return false;
    const lead = e.decoyOf != null ? this.exp.units.find((u) => u.id === e.decoyOf) ?? e : e;
    if (!this.limitFinish(() => this.startSoloScene([lead], { skillId: pl.skillId, kind: 'ultimate' }))) return false;
    this.emit('log', 'girlNote', { text: `限界のとどめ：${e.name}の最上位技「${this.skillLabel(pl.skillId, e)}」で、果てさせられた` });
    return true;
  },

  /** 限界ゲージがとどめの線に届いた：1 度だけ知らせる（girlRealtime から。limitUpdate は、拘束の最中しか回らない） */
  limitBrink() {
    const run = this.save.currentRun.limit;
    if (!run || run.brink || !this.limitFinishReady()) return;
    run.brink = true;
    const hero = this.exp?.hero;
    if (!hero) return;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 118, text: 'あと、ひと押し……', color: '#ff2d86', size: 26, life: 2.2, wobble: 0.08 });
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 88, text: 'つぎに連携・最上位技・宣言を受けると、果てる', color: '#ffd6ec', size: 16, life: 2.8 });
    this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.22, mode: 'edge', life: 1.4, inSec: 0.08 });
    this.emit('se', { id: 'limitEnter', gain: 0.5 });
    this.emit('log', 'girlNote', { text: '限界ゲージが 50 に届いた。ここからは、組み合わせ技・最上位技・宣言どおりの一撃を受けると、拘束されていなくても果てる' });
    const g = this.limitSpeaker();
    if (g) this.later(0.7, () => { if (this.exp.units.includes(g)) this.speak(g, pick(BRINK_LINES)); });
  },

  /** 限界が終わる（絶頂が始まった） */
  exitLimit() {
    const run = this.save.currentRun;
    if (!run.limit) return;
    run.limit = null;
    this.emit('limitChange', { on: false });
  },

  /** 近くで見えている子（一言を言う子） */
  limitSpeaker() {
    const hero = this.exp?.hero;
    if (!hero) return null;
    const b = this.bound?.binders?.[0]?.unit;
    if (b) return b;
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && this.exp.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 6)
      .sort((a, c) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(c.tx, c.ty, hero.tx, hero.ty))[0] ?? null;
  },

  /** 拘束の外で残す mp の下限（通常は限界 70 まで） */
  limitFloor() {
    return Math.max(1, Math.ceil(this.hs.maxMp * (L(this).floorRate ?? 0.3)));
  },

  /**
   * 技の最中の底（mpFloor から）：その技が始まったときの内部の mpから、最大の skillCap まで。
   *   技に付いてくる効果（攻撃の向き・永続デバフ など）も mpRoom を通るので、技 1 回で skillCap を超えない
   */
  limitSkillFloor() {
    const base = this.limitFloor();
    const pl = this.limitPl;
    if (!pl) return base;
    pl.limitStart ??= this.hs.mp;
    return Math.max(base, pl.limitStart - Math.round(this.hs.maxMp * this.limitCapRate(pl)));
  },

  /** 技 1 回で削られる上限（最大の割合）。最上位技は、ふつうの技より大きい（2026-12-22） */
  limitCapRate(pl) {
    const C = L(this);
    return pl?.def?.ultimate && C.finish?.enabled ? C.finish.ultCap : C.skillCap ?? 0.05;
  },

  /** 拘束の中で削ってよい量（1 秒あたりの持ち分。焦らしながら、ゆっくり） */
  limitCap(n) {
    if (!(n > 0) || !this.limitOn() || !this.bound || this.bound.giveUp) return n;   // あきらめて身を任せた：自分から受けたので、いつもどおり
    if (this.bound.spill) return 0;   // こぼれ拘束（2026-12-02）：果てない拘束。限界でも限界ゲージは進まず、こぼれ続けるだけ
    const run = this.save.currentRun.limit;
    const take = Math.max(0, Math.min(n, Math.floor(run.budget)));
    run.budget -= take;
    return take;
  },

  /** 女の子の技 1 回で削られる量（拘束の外。stageHitBody から） */
  limitSkillLoss(pl, mpLoss) {
    if (!(mpLoss > 0) || !this.limitOn() || this.bound) return mpLoss;
    pl.limitStart ??= this.hs.mp;
    const cap = Math.round(this.hs.maxMp * this.limitCapRate(pl)) - (pl.limitMp ?? 0);
    const n = Math.max(0, Math.min(mpLoss, cap));
    pl.limitMp = (pl.limitMp ?? 0) + n;
    return n;
  },

  /** 技が終わった（onStageEnd から）：どんな技でも、濃くなり、こぼれる */
  limitAfterSkill(pl) {
    const C = L(this);
    const e = pl?.e;
    if (!this.limitOn() || !e || e.kind !== 'enemy' || pl.blocked || this.defeated) return;
    this.addLimitDensity(C.density);
    if (this.spillOtherOk?.('limit') !== false) this.spillFrom?.(e, C.spill, { label: '限界……こぼれた', log: `限界：${e.name}の技で、経験値がこぼれた` });
    this.limitHoldLine(e);
  },

  /** 毎フレーム（girlRealtime から）：拘束の中の持ち分・こぼれ・焦らしの一言 */
  limitUpdate(dt) {
    if (!this.limitOn() || !(dt > 0) || this.defeated) return;
    const C = L(this);
    const run = this.save.currentRun.limit;
    if (!this.bound) { run.budget = 0; return; }
    if (this.bound.spill) {   // こぼれ拘束（2026-12-02）：果てない拘束。限界ゲージは進めない
      run.budget = 0;
      run.stallT = 0;
      run.lastGauge = this.hs.mp;
      return;
    }
    if (run.begged && this.beggedBind !== this.bound) { run.begged = false; this.beggedBind = null; }   // おねだりした拘束が終わった（2026-12-01）
    const hs = this.hs;
    const rate = C.bindRatePerSec * (run.begged ? C.beg.rateMul : 1);
    run.budget = Math.min(hs.maxMp * C.bindBudgetMax, run.budget + hs.maxMp * rate * dt);
    // 止まらないように（2026-12-01）：もがけないので、限界ゲージが stallSec 秒進まなければ自動で進む（果ても抜けもしないまま、止まらない）
    if (hs.mp < (run.lastGauge ?? Infinity)) run.stallT = 0;
    else run.stallT = (run.stallT ?? 0) + dt;
    if (run.stallT >= C.stallSec && hs.mp > 0) {
      run.stallCarry = (run.stallCarry ?? 0) + Math.max(1, hs.maxMp * C.stallDrainPerSec) * dt;   // 少なくとも 1 秒に 1（2026-12-31。我慢の最大が 1 まで下がると、50 秒に 1 しか進まなかった）
      const k = Math.min(hs.mp, Math.floor(run.stallCarry));
      if (k > 0) { run.stallCarry -= k; hs.mp -= k; }
    }
    run.lastGauge = hs.mp;
    // おねだりした：その子が、自分から果てさせてくれる（1 秒に最大の beg.drainPerSec ずつ。最後は、いつもの焦らし → 絶頂）
    if (run.begged && hs.mp > 0) {
      run.begCarry = (run.begCarry ?? 0) + hs.maxMp * C.beg.drainPerSec * dt;
      const n = Math.min(hs.mp, Math.floor(run.begCarry));
      if (n > 0) { run.begCarry -= n; hs.mp -= n; }
    }
    // 拘束のあいだも、どんどんこぼれる（どの技でも）
    run.spillT = (run.spillT ?? C.bindSpillSec) - dt;
    if (run.spillT <= 0) {
      run.spillT = C.bindSpillSec;
      const e = this.bound.binders[0]?.unit;
      this.addLimitDensity(C.bindDensity);
      this.spillFrom?.(e ?? null, 1, { near: true, quiet: false, label: '限界……こぼれる', log: '限界：拘束されたまま、経験値がこぼれた' });
    }
    run.holdT = (run.holdT ?? C.holdLineSec) - dt;
    if (run.holdT <= 0 && !run.begged) {
      run.holdT = C.holdLineSec;
      const e = this.bound.binders[0]?.unit;
      if (e) this.speak(e, pick(HOLD_LINES));
    }
  },

  /** なかなか果てさせてくれない：ときどき一言 */
  limitHoldLine(e) {
    const run = this.save.currentRun.limit;
    if (!run || run.begged || Math.random() >= (L(this).holdLineChance ?? 0.25)) return;
    this.later(0.5, () => { if (this.exp.units.includes(e)) this.speak(e, pick(HOLD_LINES)); });
  },

  /** 歩いた：足がもつれて、もう 1 ターン（exploration.finishHeroTurn から） */
  limitSlowFx() {
    const hero = this.exp?.hero;
    if (!hero) return;
    const hb = this.body(hero);
    this.fx({ type: 'callout', se: 'legTangle', x: hb.x, y: this.head(hero).y - 70, text: '足が、もつれる……（もう 1 ターン）', color: '#ff8fc8', size: 16, life: 1.0, rise: 8 });
    this.emit('anim', { unit: hero, tag: 'bound', delay: this.B.explore.combatSec, sec: 0.45 });   // 1 歩のあと、うなだれて足が止まる（2026-12-26）
    const run = this.save.currentRun.limit;
    if (run && !run.slowNoted) {
      run.slowNoted = true;
      this.emit('log', 'girlNote', { text: '限界：足がもつれて、1 マス歩くのに 2 ターンかかる' });
    }
  },

  /** もがこうとした：力が入らない（限界）。知らせは、ときどき */
  limitNoStruggleFx() {
    const run = this.save.currentRun.limit;
    const now = nowSec();
    if (run && now - (run.noStruggleAt ?? -9) < 1.6) return;
    if (run) run.noStruggleAt = now;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', se: 'faintNo', x: hb.x, y: this.head(hero).y - 80, text: 'もがけない……力が、入らない', color: '#ff9fd0', size: 16, life: 0.9, rise: 8 });
    if (run && !run.noStruggleNoted) {
      run.noStruggleNoted = true;
      this.emit('log', 'girlNote', { text: '限界：拘束されると、もがけない。果てるまで、吸われてこぼし続ける（早く終わらせるには、おねだり）' });
      const e = this.bound?.binders?.[0]?.unit;
      if (e) this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['もがいても、むだだよ♡ ……もう、力、入らないでしょ？', 'じたばたしても、ほどけないよ。……ほら、また、こぼれた', 'もう、腕に力、入らないね♡ ……早く終わらせたいなら、おねだりして？'])); });
    }
  },

  // ---------------- おねだり ----------------
  /** おねだりできる相手（限界のあいだ・拘束されていない・目の前の子。向いている子が先） */
  begTarget() {
    if (!this.limitOn() || this.solo || this.defeated || this.choice || this.encore || this.climax.isAfterglow?.()) return null;
    const hero = this.exp?.hero;
    if (!hero) return null;
    // 拘束されているとき：拘束している子に（まだおねだりしていなければ）
    if (this.bound) return this.save.currentRun.limit?.begged || this.bound.giveUp || this.bound.spill ? null : this.bound.binders[0]?.unit ?? null;
    const near = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.dormant && !u.bonding && !u.seated
      && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1 && this.exp.map.isVisible(u.tx, u.ty));
    if (!near.length) return null;
    const front = near.find((u) => u.tx === hero.tx + hero.dir.dx && u.ty === hero.ty + hero.dir.dy);
    return front ?? near[0];
  },

  /** 締めの組み合わせ技が、おねだりしたものか（combatCombo の締めから。1 度だけ） */
  limitBegCombo(combo) {
    const run = this.save.currentRun.limit;
    const bc = run?.begCombo;
    if (!bc) return false;
    const ids = [combo?.a?.id, combo?.b?.id];
    if (!ids.includes(bc.a) || !ids.includes(bc.b)) return false;
    run.begCombo = null;
    return true;
  },

  /** その子への、おねだりの選び方（拘束で・その子の大技で・見とれて） */
  begOptions(e) {
    if (!e) return [];
    // 拘束されているとき：このまま、早く果てさせてもらう
    if (this.bound) {
      const b = this.bound.binders.find((x) => x.unit === e) ?? this.bound.binders[0];
      return [{ kind: 'hurry', skillId: b?.skillId ?? null, way: 'このまま、果てさせて', desc: '拘束したまま、限界ゲージを早く満たしてくれる', attr: b?.attr ?? this.attrOf(e.speciesId) }];
    }
    // 2026-12-01：選択肢は 3 つ（① 拘束で ② チャームポイントでイかせてほしい ③ その子の固有。data/girlBegs.js）
    // 2026-12-22：できるときだけ、④ 最上位技で（ウェブで覚えていれば） ⑤ ふたりで（組める相方が、そばにいれば）
    const def = ENEMIES_BY_ID[e.speciesId];
    const out = [];
    const attrName = (a) => ATTRS[a]?.label ?? '';
    const valid = (id) => id && SKILL_DEFS[id];
    // ① 拘束で
    const bindId = (def?.bindSkills ?? []).find(valid);
    if (bindId) {
      const a = SKILL_DEFS[bindId].attr ?? this.attrOf(e.speciesId);
      out.push({ kind: 'bind', skillId: bindId, way: `捕まえて（${this.skillLabel(bindId, e)}）`, desc: `${attrName(a)}で捕まえられて、焦らされながら果てる（拘束）`, attr: a });
    }
    // ② チャームポイントで：その子の部位の技（部位が合う大技があれば、それ）
    const charm = def?.attr && def.attr !== 'all' ? def.attr : pick(def?.sourceAttrs ?? ['bust']);
    const skills = [...(def?.skills ?? []).filter((s) => /Big$/.test(s)), ...(def?.skills ?? [])].filter(valid).filter((s) => SKILL_DEFS[s].category !== 'bind');
    const charmSkill = skills.find((s) => SKILL_DEFS[s].attr === charm) ?? skills[0] ?? null;
    out.push({ kind: charmSkill ? 'skill' : 'gaze', skillId: charmSkill, way: `${attrName(charm)}で、イかせてほしい`, desc: `その子の${attrName(charm)}で、責められて果てる（${attrName(charm)}に、とても弱くなる）`, attr: charm, charm: true });
    // ③ その子の固有
    const U = this.begUniqueOf(e);
    if (U) {
      const uSkill = U.kind === 'skill' ? (valid(U.skillId) ? U.skillId : skills.find((s) => /Big$/.test(s)) ?? skills[0] ?? null) : U.kind === 'bind' ? (valid(U.skillId) ? U.skillId : bindId) : null;
      const kind = U.kind === 'skill' && !uSkill ? 'gaze' : U.kind === 'bind' && !uSkill ? 'gaze' : U.kind === 'declare' && this.declare ? 'gaze' : U.kind;   // もう宣言されている：見とれて
      const a = uSkill ? SKILL_DEFS[uSkill].attr ?? charm : charm;
      out.push({ kind, skillId: uSkill, way: U.label, desc: U.desc, attr: a, unique: true, pre: U.pre ?? [], tag: U.tag ?? null });
    }
    // ④ 最上位技で
    const ult = this.begUltOf(e);
    if (ult) {
      const a = SKILL_DEFS[ult].attr ?? charm;
      out.push({ kind: 'skill', ult: true, skillId: ult, way: `最上位技で（${this.skillLabel(ult, e)}）`, desc: 'その子のいちばん強い技で、ひと息に搾り尽くされて果てる（いちばん濃くなる）', attr: a });
    }
    // ⑤ ふたりで
    const mate = this.comboPartnerOf?.(e, L(this).beg.comboRange ?? 3);
    if (mate) {
      const combo = this.comboOf(e, mate);
      out.push({ kind: 'combo', skillId: null, mateId: mate.id, way: `ふたりで（${mate.name}と「${combo.def.name}」）`, desc: `${mate.name}も呼んで、組み合わせ技で、いっしょに果てさせてもらう（ふたりの部位に弱くなる）`, attr: this.attrOf(e.speciesId), attr2: this.attrOf(mate.speciesId) });
    }
    return out;
  },

  /** その子がウェブで覚えた最上位技（拘束でない、その場で決まるもの。いちばん奥で覚えたもの）。無ければ null（2026-12-22：前は、空の古い表だけを見ていて、選べなかった） */
  begUltOf(e) {
    const known = treeSkillsOf(this.p, e?.speciesId, this.B).filter((id) => SKILL_DEFS[id]?.ultimate && SKILL_DEFS[id].category === 'special' && !SKILL_DEFS[id].setup && !isIndirect(id));
    const race = ULTIMATE_BY_RACE[e?.speciesId]?.id ?? null;
    return known.at(-1) ?? (isIndirect(race) ? null : race);
  },

  /** その子の固有のおねだり（data/girlBegs.js。無ければ系統の・ふつうの） */
  begUniqueOf(e) {
    return GIRL_BEG[e?.speciesId] ?? LINEAGE_BEG[lineageOf(e?.speciesId)] ?? DEFAULT_BEG;
  },

  /** おねだりの前に起きる損（固有の選択肢の pre） */
  begPre(e, list = []) {
    const run = this.save.currentRun;
    for (const f of list) {
      if (f.do === 'shrink') run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, (this.exp.turnCount ?? 0) + (f.turns ?? 4));
      else if (f.do === 'meter') { const v = this.meter?.(f.key) ?? 0; this.setMeter?.(f.key, Math.min(f.max ?? 100, Math.max(v, f.n))); }
      else if (f.do === 'gear') this.gearPut?.(e, f.id);
      else if (f.do === 'clone') for (let k = 0; k < (f.n ?? 1); k++) spawnFoxClone(this, e, { hpMul: 0.3, max: 3 });
      else if (f.do === 'gold') {
        const g = Math.floor((run.gold ?? 0) * (f.pct ?? 0.2));
        if (g > 0) { run.gold -= g; const hb = this.body(this.exp.hero); this.fx({ type: 'damage', delay: 0.4, x: hb.x, y: this.head(this.exp.hero).y - 60, text: `-${g}G`, style: 'mp' }); }
      }
    }
  },

  /**
   * おねだりしても、聞いてもらえない（data/girlBegs.js の refuse）：運ばれる・こぼれ技を連発される。
   *   @returns {boolean} 聞いてもらえなかった
   */
  /** おねだりを聞いてもらえないか（2026-12-14：画面で答えを見せるため、先に決める。beg の opt.refused に入れて渡す） */
  begWillRefuse(e, opt) {
    const R = this.begUniqueOf(e)?.refuse;
    return Boolean(R && !this.bound && opt?.kind !== 'hurry' && Math.random() < R.chance);
  },

  begRefuse(e, forced = null) {
    const R = this.begUniqueOf(e)?.refuse;
    if (!R || this.bound || (forced == null ? Math.random() >= R.chance : !forced)) return false;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(e);
    this.speak(e, R.line);
    this.begRefuseFx(e);
    let mode = R.mode;
    if (mode === 'carry') {
      const spot = this.carryDestFor?.(e);   // 運ぶ先（泉・大釜。combatCarryDest.js）
      if (spot) {
        this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 106, text: 'そのまま、抱え上げられて……', color: th.main, size: 18, life: 2.0 });
        // 2026-12-22：運ぶまでの 0.6 秒のあいだに、予告の取り消し（tacticSync）で e.tactic が消えて、落ちていた。手は、ここで持っておく。
        //   そのあいだに自分の番で運んだなら（tac.done）、二度は運ばない。部位の祭壇は、どの部位かも渡す（前は、祭壇へ運ばれなかった）
        const tac = spot.dest === 'fountain' ? { kind: 'carry', fountain: true } : { kind: 'carry', dest: spot.dest, attr: spot.attr, target: spot.target };
        e.tactic = tac;
        this.later(0.6, () => {
          if (tac.done || !this.exp.units.includes(e) || this.bound || this.defeated) return;
          if (e.tactic === tac) e.tactic = null;
          if (spot.dest === 'fountain') this.fountainCarry?.(e);
          else this.carryDestAct?.(e, tac);
        });
        this.emit('log', 'girlNote', { text: `${e.name}に、おねだりを聞いてもらえなかった……そのまま、${spot.dest === 'fountain' ? '捧げの泉' : spot.dest === 'altar' ? this.altarLook(spot.attr).label : '魔女の大釜'}へ運ばれる` });
        return true;
      }
      mode = 'spill';   // 運ぶ先が無い：こぼれ技の連発に
    }
    // こぼれ技を連発される（begSpamTurns ターン、こぼれ技ばかり選ぶ。いますぐ 1 回）
    const C = L(this).beg ?? {};
    e.begSpam = (this.exp.turnCount ?? 0) + (C.spamTurns ?? 3);
    const spill = (ENEMIES_BY_ID[e.speciesId]?.skills ?? []).filter((s) => SKILL_DEFS[s] && isSpillSkill(s));
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 106, text: `こぼれ技を、連発される……（${C.spamTurns ?? 3} ターン）`, color: th.main, size: 18, life: 2.0 });
    this.later(0.5, () => {
      if (!this.exp.units.includes(e) || this.bound || this.defeated) return;
      if (spill.length) this.useSkill(e, pick(spill), { choiceResolved: true });
      else this.spillFrom?.(e, C.refuseSpill ?? 2, { label: 'おねだりを笑われて……こぼれた' });
    });
    this.emit('log', 'girlNote', { text: `${e.name}に、おねだりを聞いてもらえなかった……こぼれ技を、続けざまに浴びせられる` });
    return true;
  },

  /**
   * おねだりを断られた演出（2026-12-02）：ひと目で「断られた」と分かるように。
   *   主人公：割れたハート（灰色にくすむ）と、大きな「おねだり、断られた」。画面のふちが暗く沈む
   *   その子：頭の上に「だーめ♡」の札と、×のハート。笑う声
   */
  begRefuseFx(e) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(e);
    const b = this.body(e);
    const ey = this.head(e).y;
    this.fx({ type: 'wash', color: '#2a0620', alpha: 0.42, mode: 'edge', life: 1.8, inSec: 0.08 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 150, text: '💔 おねだり、断られた', color: '#c9b8c8', size: 32, life: 2.6, wobble: 0.1 });
    this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: hy - 112, text: '……聞いてもらえなかった', color: '#ff9fd0', size: 18, life: 2.2 });
    // 割れたハート：主人公の胸から、くすんだ欠片が落ちる
    this.fx({ type: 'burst', x: hb.x, y: hy + 10, shapes: ['heartLine', 'heart', 'dot'], colors: ['#8a7a8a', '#c9b8c8', '#5a3a50'], count: 22, speed: [40, 140], size: [5, 10], life: 1.2, gravity: 320 });
    this.fx({ type: 'ring', x: hb.x, y: hy + 10, r: 70, color: '#8a7a8a', width: 4, alpha: 0.8, life: 0.7 });
    this.fx({ type: 'ring', delay: 0.15, x: hb.x, y: hb.y + 20, r: 60, squash: 0.45, color: '#5a3a50', width: 5, alpha: 0.8, life: 0.9 });
    // その子：だーめ♡
    this.fx({ type: 'callout', delay: 0.2, x: b.x, y: ey - 56, text: '✕ だーめ♡', color: th.main, size: 24, life: 2.0, rise: 16, wobble: 0.12 });
    this.fx({ type: 'burst', delay: 0.2, x: b.x, y: ey, shapes: ['heartLine', 'star'], colors: [th.main, '#ffffff'], count: 14, speed: [40, 120], size: [4, 8], life: 0.9, gravity: -30, glow: true });
    this.emit('anim', { unit: e, tag: 'skill_sexyPose', delay: 0.1 });
    this.emit('se', { id: 'smugBuzz', gain: 0.9 });
    this.emit('se', { id: 'insultGiggle', tx: e.tx, ty: e.ty, delay: 0.3, gain: 0.85 });
  },

  /** おねだりを聞いてもらえた（2026-12-14）：ひと目で分かるように。その子の頭の上に「いいよ♡」・主人公のまわりにハート */
  begAcceptFx(e) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(e);
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.1, x: b.x, y: this.head(e).y - 56, text: '♡ いいよ♡', color: th.main, size: 24, life: 1.8, rise: 16, wobble: 0.1 });
    this.fx({ type: 'hearts', delay: 0.2, x: hb.x, y: this.head(hero).y - 10, count: 8, size: 1.1 });
    this.fx({ type: 'wash', color: th.main, alpha: 0.16, mode: 'edge', life: 1.2, inSec: 0.08 });
    this.emit('se', { id: 'heartPop', gain: 0.8 });
  },

  /** 聞いてもらえなかった子は、しばらく、こぼれ技ばかり選ぶ（combatEnemy の重み） */
  begSpamWeights(e, actions) {
    if (!((e.begSpam ?? -1) >= (this.exp.turnCount ?? 0))) return;
    for (const a of actions) {
      if (a.skillId && isSpillSkill(a.skillId)) a.weight *= 12;
      else if (a.category !== 'move') a.weight *= 0.15;
    }
  },

  /**
   * おねだりする（app/holdButtons.js の画面から）。受け入れると損：早く果てるが、濃く・その部位に弱くなる
   * @returns {boolean} 始まった
   */
  beg(e, opt) {
    const C = L(this).beg;
    if (!opt || e !== this.begTarget()) return false;
    const run = this.save.currentRun.limit;
    run.begs = (run.begs ?? 0) + 1;
    this.p.begCount = (this.p.begCount ?? 0) + 1;
    const hero = this.exp.hero;
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    hero.setDir?.(e.tx - hero.tx, e.ty - hero.ty);
    const hb = this.body(hero);
    const th = this.theme(e);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: `おねだり……「${opt.way}」`, color: '#ff2d86', size: 24, life: 2.0, wobble: 0.08 });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: { x: this.body(e).x, y: this.head(e).y + 10 }, shapes: ['heart', 'heartLine'], colors: ['#ff2d86', th.main, '#ffffff'], count: 18, size: [4, 8], life: 0.7, glow: true });
    this.emit('se', { id: 'begPlead', gain: 0.9 });
    // 受け入れると損：濃くなり、その部位に弱くなる（チャームポイントで、を選ぶと、とても弱く）
    this.addDensity?.(C.density * (opt.ult ? C.ultDensityMul ?? 2 : 1));
    const wid = ATTR_WEAKNESS[opt.attr];
    if (wid) this.gainWeakness(wid, C.weakPct * (opt.charm ? C.charmWeakMul ?? 2 : 1), { delay: 0.9 });
    const wid2 = ATTR_WEAKNESS[opt.attr2];   // ふたりで：相方の部位にも
    if (wid2 && wid2 !== wid) this.gainWeakness(wid2, C.weakPct, { delay: 1.2 });
    // 聞いてもらえない子（2026-12-01）：運ばれる・こぼれ技を連発される
    if (opt.kind !== 'hurry' && this.begRefuse(e, opt.refused ?? null)) {
      this.actedThisTurn = true;
      this.emit('persist');
      return true;
    }
    if (!opt.shown) this.speak(e, pick(BEG_LINES).replace('{way}', opt.way));   // 画面で会話を見せたとき（opt.shown）は、くり返さない
    else this.begAcceptFx(e);
    if (opt.pre?.length) this.begPre(e, opt.pre);   // 固有の選択肢：先に起きる損
    this.drainSlimeFeed?.('accept');   // おねだりした：ドレインスライムが育つ（2026-12-01）
    this.emit('log', 'girlNote', { text: `おねだり：${e.name}に「${opt.way}」をおねだりした（${e.name}が承知した。早く果てるが、濃く・${ATTRS[opt.attr]?.label ?? ''}に弱くなる）` });
    this.actedThisTurn = true;
    if (opt.tag) this.save.currentRun.girlClimaxTag = { kind: opt.tag, turn: this.exp.turnCount ?? 0, by: e.speciesId };   // その子ならではの果て方（撃ち抜かれて・返されて・追いつめられて・分身に）
    let ok = false;
    if (opt.kind === 'hurry') {
      run.begged = true;   // 拘束したまま、その子が自分から削っていく（limitUpdate）
      ok = Boolean(this.bound);
    } else if (opt.kind === 'bind') {
      run.begged = true;
      this.startBound(e, opt.skillId);
      ok = Boolean(this.bound);
    } else if (opt.kind === 'declare') {
      // 数えて（2026-12-22）：その場では果てない。その子の攻めが declareCount 回決まると、限界でも果てる。離れて耐えれば、まだ取り消せる
      ok = Boolean(this.startDeclare(e, { count: C.declareCount ?? 3, label: '数えて、果てさせて' }));
      if (ok) this.declare.begged = true;
    } else if (opt.kind === 'combo') {
      const m = this.exp.units.find((u) => u.id === opt.mateId && u.hp > 0);
      if (m) {
        run.begCombo = { a: e.id, b: m.id };
        this.stage?.begin?.('unite', { sec: this.B.combo?.stageSec ?? 2 });
        this.comboAttack(e, m);
        ok = true;
      }
    } else {
      ok = this.begScene(() => this.startSoloScene([e], opt.kind === 'gaze' ? { kind: 'gaze' } : { skillId: opt.skillId, kind: opt.ult ? 'ultimate' : 'skill' }));
    }
    if (!ok) run.begged = false;
    this.beggedBind = run.begged ? this.bound : null;   // 拘束そのものは、セーブ（currentRun）に入れない（2026-12-24）
    if (this.beggedBind) this.bound.begged = true;   // 絶頂のしかたに「自分から」が重なる（climaxKind.js）
    this.emit('persist');
    return ok;
  }
};
