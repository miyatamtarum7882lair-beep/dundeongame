// File: src/battle/combatEast.js
// Combat のメソッド群：東洋の町の子 6 人（2026-12-15。docs/new-girls-2/design.md）の、ほかのしくみに差しこむところ。
//   子ごとの手口（技が当たった・番・誘い）は battle/girls/east/index.js。数値は balance の girls[子].kit（data/eastGirls.js の EAST_GIRL_CFG）
//
//   おあずけの札（仙女）：濃さの管の先に「禁」の札。札のあいだ：
//     ・我慢が 0 になったら、いつもどおり「限界」に入る（combat.mpSpent のまま）。止めるのは、絶頂だけ（拘束の中でも、技のとどめでも）
//     ・濃さは下がらない（歩いても）。濃くなる量 ×sealMul
//     ・はがれた瞬間（ターン切れ・札はがし・拘束の中で底についたまま heldSec 秒）、溜まった濃さで一気に果てる
//       （拘束の中ならそのまま・限界ならその場でその子のシーン・どちらでもなければ、我慢がどっと削れる）
//     ・ずっと果てられない、を作らない：札は ①決まったターン ②階を移る ③拘束の中で底についたまま heldSec 秒 ④負け・拠点 で必ず外れる
//     ・彼女を倒すと、札は灰になって消える（果てずに済む）
//   鈴の札（仙女）：背中に鈴の札。歩くたびに鳴って、まわりの子が寄ってくる（立ち止まれば鳴らない）
//   おくすり（ナース）：勇者のウェブへの注射。girlMeters 'nurseImp.dose'（階をまたいで残る・拠点で消える）。
//     次の絶頂で、濃さに溶けこむノードが +おくすりの数（上限も同じだけ上がる。combatDensity.climaxWebCount）。果てたら消える
//   堕ちるおくすり（ナース）：堕ち度のハートへの注射。fallTurns ターン、堕ち度の効き目（吸われる量の上乗せ・自分から負けたときの堕ち度）×fallMul
//     2026-12-18：注射すると、堕ち度そのものが fallInject 段上がる（ハートが下から満ちる）。もう堕ち度が いっぱい（CORRUPTION.max）なら、
//     ハートが肥大する（run.nurseFallSwell。fallSwellMax まで重なる。1 つごとに効き目 ×(1 + fallSwellMul)。おくすりが切れると、しぼむ）
//   指わっか（聖騎士）：離れた所から、指の輪で濃さの管をしごく（重なるほど濃い。ui/ringStrokeFx.js）
import { webCfg } from './skillTree.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { STAGE5_DIALOGUE } from '../data/dialogue/stage5.js';
import { CORRUPTION, fallLevelOf, shiftCorruption } from '../data/corruption.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const turnOf = (c) => c.exp?.turnCount ?? 0;
const kitOf = (c, id) => webCfg(c.p, id, c.B)?.kit ?? {};
const alive = (c, u) => Boolean(u && u.kind === 'enemy' && u.hp > 0 && c.exp?.units.includes(u));
const sysOf = (id, key) => STAGE5_DIALOGUE[id]?.sys?.[key] ?? null;
const say = (c, e, key) => { const l = sysOf(e?.speciesId, key); if (l && alive(c, e)) c.speak(e, pick(l)); };
const unitById = (c, id) => c.exp?.units.find((u) => u.id === id && u.hp > 0) ?? null;
const SN = 'sealNymph';
const NI = 'nurseImp';
const FP = 'fallenPaladin';
const DOSE = `${NI}.dose`;

export const eastMethods = {
  // ================= おあずけの札 =================
  /** 札が貼られているか（副作用なし。mpFloor・mpSpent・canSoloScene から呼ぶ）：切れた・階が違う・負けた なら false */
  sealOn() {
    const S = this.seal;
    if (!S || this.defeated) return false;
    if (turnOf(this) > S.until) return false;
    return (this.save.currentRun.floor ?? 1) === S.floor;
  },

  /** 札のあいだ、濃くなる量の倍率（combatDensity.addDensity から） */
  sealDensityMul() {
    return this.sealOn() ? kitOf(this, SN).sealMul ?? 1.4 : 1;
  },

  sealLeft() {
    return this.sealOn() ? Math.max(0, this.seal.until - turnOf(this)) : 0;
  },

  sealStart(e, turns = kitOf(this, SN).sealTurns ?? 8) {
    const color = this.theme(e)?.main ?? '#ff8fd8';
    this.seal = { id: e.id, name: e.name, color, until: turnOf(this) + turns, floor: this.save.currentRun.floor ?? 1, stuck: 0, at: turnOf(this) };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: `おあずけの札（${turns} ターン）……果てられない`, color, size: 20, life: 2.2, wobble: 0.05 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'petal'], colors: [color, '#fff0f8'], count: 10, speed: [30, 90], size: [3, 7], life: 0.9, gravity: -20 });
    this.emit('se', { id: 'talismanSlap', gain: 1.0 });
    this.emit('sealTag', { phase: 'on', color, turns });
    say(this, e, 'seal');
    this.emit('log', 'girlNote', { text: `${e.name}に、経験値の濃さの管の先へ「禁」の札を貼られた（${turns} ターン。我慢が尽きれば限界にはなるが、果てられない。濃さは下がらず、溜まりつづける。はがれた瞬間、まとめて）` });
  },

  /** 札をのばす（無ければ貼る） */
  sealExtend(e, n) {
    if (!this.sealOn()) { this.sealStart(e, n); return; }
    this.seal.until += n;
    this.emit('sealTag', { phase: 'extend', color: this.seal.color, turns: this.sealLeft() });
    const hero = this.exp.hero;
    this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 100, text: `おあずけ +${n} ターン♡`, color: this.seal.color, size: 18, life: 1.6 });
    this.emit('se', { id: 'talismanSlap', gain: 0.7 });
  },

  /**
   * 札が外れる（why：expire ターン切れ・peel はがされた・ash 彼女が倒れた・floor 階を移った・climax ほかで果てた・base 拠点）
   *   expire・peel：はがれた瞬間、溜まった濃さで一気に果てる（sealRelease）
   */
  sealClear(why, by = null) {
    const S = this.seal;
    if (!S) return;
    this.seal = null;
    if (why === 'climax' || why === 'base' || why === 'floor') { this.emit('sealTag', { phase: 'off' }); return; }
    const hero = this.exp?.hero;
    if (why === 'ash') {
      this.emit('sealTag', { phase: 'ash' });
      if (hero) this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 100, text: 'おあずけの札が、灰になって消えた……', color: '#d8c8b8', size: 18, life: 2.0 });
      this.emit('se', { id: 'missWhoosh', gain: 0.6 });
      this.emit('log', 'girlNote', { text: `${S.name}が倒れて、おあずけの札は灰になった（果てずに済んだ。濃さと限界は、そのまま）` });
      return;
    }
    this.emit('sealTag', { phase: 'tear', color: S.color });
    this.emit('se', { id: 'sealTear', gain: 1.0 });
    this.emit('se', { id: 'bellAttach', delay: 0.2, gain: 0.9 });
    const sealer = unitById(this, S.id);
    const girl = by && alive(this, by) ? by : sealer;
    if (girl) say(this, girl, 'peel');
    this.sealRelease(girl, why);
  },

  /** はがれた瞬間：溜まったぶん、一気に */
  sealRelease(girl, why) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: why === 'peel' ? '札が、はがされた……！' : '札が、はがれた……！', color: '#ff4fa3', size: 24, life: 2.0, wobble: 0.08 });
    this.fx({ type: 'heartBurst', x: hb.x, y: hb.y - 30, size: 240, life: 1.0 });
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.28, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.emit('huntEvent', { k: '札' });
    if (this.bound) {
      // 拘束の中：底についていれば、そのまま果てる（次の確かめで）
      if (this.hs.mp <= Math.max(1, Math.round(this.hs.maxMp * 0.1))) this.hs.mp = 0;
      this.emit('log', 'girlNote', { text: 'おあずけの札がはがれた。溜まっていたぶんが、どっとあふれる' });
      return;
    }
    if (this.limitOn?.()) {
      // 限界：止められていた絶頂が、その場で（その子のシーン）
      const near = girl ?? this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null)
        .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0];
      if (near) {
        this.later(0.5, () => {
          if (this.bound || this.solo || this.defeated || !alive(this, near)) return;
          const prev = this.begging;
          this.begging = true;   // 限界の決まりの外（札がはがれて、止められていたぶん）
          try { this.startSoloScene([near], { skillName: 'おあずけの札', kind: 'skill', caption: 'おあずけの札がはがれて、溜まっていたぶんが一気に' }); } finally { this.begging = prev; }
        });
        this.emit('log', 'girlNote', { text: 'おあずけの札がはがれた。止められていた絶頂が、溜まった濃さのまま、一気に' });
        return;
      }
    }
    // まだ我慢が残っている：どっと削れる（濃さもあふれる）
    const cut = Math.round(this.hs.maxMp * 0.3);
    const room = this.mpRoom();
    this.hs.mp -= Math.min(room, cut);
    this.addDensity(20, { noMpCut: true });
    this.fx({ type: 'damage', delay: 0.3, x: hb.x + 24, y: this.head(hero).y - 20, text: `我慢 -${Math.min(room, cut)}`, style: 'mp' });
    this.emit('log', 'girlNote', { text: 'おあずけの札がはがれた。溜まっていたぶんが押しよせて、我慢がどっと削れた' });
    this.mpSpent?.();   // 尽きたら、いつもどおり限界へ
  },

  /** 主人公のターンの終わり：ターン切れ・残りの知らせ */
  sealTurn() {
    const S = this.seal;
    if (!S) return;
    if ((this.save.currentRun.floor ?? 1) !== S.floor) { this.sealClear('floor'); return; }
    if (!this.sealOn()) { if (!this.bound && !this.solo && !this.climax?.isClimax?.()) this.sealClear('expire'); return; }
    const left = this.sealLeft();
    this.emit('sealTag', { phase: 'tick', color: S.color, turns: left });
    if (!this.bound && [3, 1].includes(left)) {
      const hero = this.exp.hero;
      this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 70, text: `「禁」の札 あと ${left}`, color: S.color, size: 15, life: 1.2 });
    }
  },

  /** 拘束の 1 秒（combatBind.boundSecond から）：札の下で濃さが溜まる。底についたまま heldSec 秒たつと、はがされる */
  sealBindSecond() {
    if (!this.seal || !this.bound || this.climax?.isClimax?.()) return;
    if (!this.sealOn()) { this.sealClear('expire'); return; }
    const C = kitOf(this, SN);
    const S = this.seal;
    this.addDensity(C.heldDensity ?? 3, { noMpCut: true });
    if (this.hs.mp <= this.mpFloor()) {
      S.stuck = (S.stuck ?? 0) + 1;
      this.emit('sealTag', { phase: 'strain', color: S.color, k: Math.min(1, S.stuck / (C.heldSec ?? 8)) });
      const sealer = unitById(this, S.id);
      const talker = sealer ?? this.bound.binders?.[0]?.unit ?? null;
      if (S.stuck % 3 === 1 && talker) say(this, talker, 'held');
      if (S.stuck >= (C.heldSec ?? 8)) this.sealClear('peel', sealer ?? this.bound.binders?.[0]?.unit ?? null);
    } else S.stuck = 0;
  },

  // ================= 鈴の札 =================
  bellTagOn() {
    return (this.save.currentRun.bellTagUntil ?? -1) >= turnOf(this);
  },

  bellTagStart(e) {
    const n = kitOf(this, SN).bellTurns ?? 6;
    this.save.currentRun.bellTagUntil = turnOf(this) + n;
    const hero = this.exp.hero;
    this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 96, text: `背中に鈴の札（${n} ターン。歩くと鳴る）`, color: '#ffd36b', size: 18, life: 2.0 });
    this.emit('se', { id: 'bellAttach', gain: 0.9 });
    this.emit('bellTag', { on: true });
    say(this, e, 'bell');
    this.emit('log', 'girlNote', { text: `${e.name}に、背中へ鈴の札を貼られた（${n} ターン。歩くたびに鳴って、まわりの子が寄ってくる。立ち止まれば鳴らない）` });
  },

  /** 歩いた（女の子のしくみの heroStep から）：鈴が鳴る。まわりの子が寄ってくる */
  bellTagStep() {
    if (!this.bellTagOn()) return 0;
    const r = kitOf(this, SN).bellR ?? 7;
    const hero = this.exp.hero;
    let n = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || chebyshev(u.tx, u.ty, hero.tx, hero.ty) > r) continue;
      u.noticed = true;
      u.lured = true;
      n += 1;
    }
    this.emit('se', { id: 'heroBell', gain: 0.9 });
    this.emit('bellTag', { ring: true });
    this.fx({ type: 'callout', x: this.body(hero).x + 18, y: this.head(hero).y - 30, text: 'ちりん♪', color: '#ffd36b', size: 13, life: 0.8, rise: 10 });
    return n;
  },

  // ================= ナースのおくすり =================
  /** 勇者のウェブに入ったおくすり（次の絶頂で、溶けこむノードが増える） */
  eastDose() {
    return this.meter(DOSE);
  },

  doseAdd(e, n = 1) {
    const max = kitOf(this, NI).doseMax ?? 3;
    const before = this.eastDose();
    const now = Math.min(max, before + n);
    this.setMeter(DOSE, now);
    const color = this.theme(e)?.main ?? '#e060d0';
    this.emit('syringe', { target: 'web', dose: now, add: now - before, color });
    this.emit('se', { id: 'needlePrick', delay: 0.58, gain: 1.0 });   // 2026-12-17：針が刺さる瞬間（ui/syringeFx.js の 0.6 秒）に
    this.emit('se', { id: 'plungerPush', delay: 0.85, gain: 0.8 });
    const hero = this.exp.hero;
    this.fx({ type: 'callout', delay: 0.3, x: this.body(hero).x, y: this.head(hero).y - 100, text: `ちくっ♡ ウェブにおくすり（${now}）……次の絶頂で、ノード +${now}`, color, size: 18, life: 2.0 });
    say(this, e, 'shot');
    this.emit('log', 'girlNote', { text: `${e.name}に、勇者のウェブへ注射された（おくすり ${now}。次に果てたとき、濃さに溶けこんで吸われるノードが +${now}。拠点へ戻るか、果てると消える）` });
    this.emit('persist');
    return now - before;
  },

  /** 絶頂の溜めを開いた（combatDensity.openClimaxPool）：おくすりは使いきる */
  doseSpent() {
    if (!this.eastDose()) return;
    this.setMeter(DOSE, 0);
    this.emit('syringe', { target: 'web', dose: 0, spent: true });
  },

  /** 堕ちるおくすりが効いているか */
  fallBoostOn() {
    return (this.save.currentRun.nurseFallUntil ?? -1) >= turnOf(this);
  },

  /** 堕ち度の効き目の倍率（combatClimax の吸う量・selfLoss から） */
  fallBoostMul() {
    if (!this.fallBoostOn()) return 1;
    const K = kitOf(this, NI);
    return (K.fallMul ?? 1.5) * (1 + (K.fallSwellMul ?? 0.2) * (this.save.currentRun.nurseFallSwell ?? 0));   // 肥大したハート（2026-12-18）
  },

  /** 堕ち度のハートの肥大（0〜fallSwellMax。2026-12-18） */
  fallSwell() {
    return this.fallBoostOn() ? this.save.currentRun.nurseFallSwell ?? 0 : 0;
  },

  fallBoostStart(e) {
    const K = kitOf(this, NI);
    const n = K.fallTurns ?? 6;
    const run = this.save.currentRun;
    if (!this.fallBoostOn()) run.nurseFallSwell = 0;
    run.nurseFallUntil = turnOf(this) + n;
    const color = this.theme(e)?.main ?? '#e060d0';
    // 2026-12-18：堕ち度そのものを上げる。いっぱいなら、ハートが肥大する
    const before = fallLevelOf(this.p);
    const up = before < CORRUPTION.max ? shiftCorruption(this.p, K.fallInject ?? 1) : 0;
    const swellMax = K.fallSwellMax ?? 3;
    const swelled = up === 0 && before >= CORRUPTION.max && (run.nurseFallSwell ?? 0) < swellMax;
    if (swelled) run.nurseFallSwell = (run.nurseFallSwell ?? 0) + 1;
    const at = up > 0 ? before : CORRUPTION.max - 1;   // 針を刺すハート（満ちていくハート・肥大するなら、いちばん上）
    this.emit('syringe', { target: 'fall', turns: n, color, at, from: before, up, swell: this.fallSwell(), swelled });
    this.emit('se', { id: 'needlePrick', delay: 0.58, gain: 1.0 });   // 2026-12-17：針が刺さる瞬間（ui/syringeFx.js の 0.6 秒）に
    this.emit('se', { id: 'plungerPush', delay: 0.85, gain: 0.8 });
    this.emit('se', { id: 'fallSting', delay: 0.7, gain: 0.5, params: { k: 0.4 } });
    const hero = this.exp.hero;
    this.fx({ type: 'callout', delay: 0.3, x: this.body(hero).x, y: this.head(hero).y - 100, text: `堕ちるおくすり（${n} ターン）……堕ち度の効き目 ×${kitOf(this, NI).fallMul ?? 1.5}`, color: '#c2006b', size: 18, life: 2.0 });
    say(this, e, 'fall');
    this.emit('log', 'girlNote', { text: `${e.name}に、堕ち度のハートへ注射された（${n} ターン、堕ち度の効き目が強くなる：吸われる量の上乗せ・自分から負けたときの堕ち度）` });
    if (up > 0) {
      const lv = fallLevelOf(this.p);
      this.emit('fallUp', { level: lv, name: CORRUPTION.names[lv], by: 'syringe' });
      this.fx({ type: 'callout', delay: 1.5, x: this.body(hero).x, y: this.head(hero).y - 128, text: `堕ち度 ${lv}「${CORRUPTION.names[lv]}」……おくすりで、堕とされた`, color: '#c2006b', size: 20, life: 2.2, rise: 6 });
      this.emit('log', 'girlNote', { text: `おくすりが、堕ち度のハートに満ちていく……堕ち度が ${lv}「${CORRUPTION.names[lv]}」に上がった` });
      this.emit('persist');
    } else if (swelled) {
      const sw = run.nurseFallSwell;
      this.emit('se', { id: 'expSquish', delay: 1.0, gain: 0.7 });
      this.fx({ type: 'callout', delay: 1.4, x: this.body(hero).x, y: this.head(hero).y - 128, text: `もう堕ちきっているのに……ハートが、ぱんぱんに肥大する${sw > 1 ? ` ×${sw}` : ''}`, color: '#c2006b', size: 19, life: 2.2, rise: 6 });
      this.emit('log', 'girlNote', { text: `堕ち度はもういっぱい……注射されたハートが肥大した（肥大 ${sw}。堕ち度の効き目 ×${this.fallBoostMul().toFixed(2)}。おくすりが切れるまで）` });
    }
  },

  // ================= 指わっか =================
  ringOn() {
    return Boolean(this.ring && turnOf(this) - this.ring.at <= 3);
  },

  /** 聖騎士が、離れた所から、指の輪で濃さの管をしごく */
  ringStroke(e) {
    const C = kitOf(this, FP);
    const prev = this.ringOn() ? this.ring.stacks : 0;
    const stacks = Math.min(C.ringMax ?? 4, prev + 1);
    const color = this.theme(e)?.main ?? '#ffd36b';
    this.ring = { stacks, at: turnOf(this), by: e.id, color };
    const gain = this.addDensity((C.ringDensity ?? 9) * (1 + (C.ringStackAdd ?? 0.5) * (stacks - 1)), { noMpCut: true });
    const mul = this.densityExpMul?.() ?? 1;
    const thin = mul < 2;
    e.setDir?.(Math.sign(this.exp.hero.tx - e.tx), Math.sign(this.exp.hero.ty - e.ty));
    this.emit('anim', { unit: e, tag: 'charm' });
    this.emit('ringStroke', { stacks, color, gain, thin });
    this.emit('se', { id: 'ringStroke', gain: 0.9 });
    this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 60, text: thin ? 'ちっちゃ♡' : 'ふと……♡', color, size: 18, life: 1.4, wobble: 0.04 });
    if (Math.random() < 0.6) say(this, e, thin ? 'ringSmall' : 'ringBig');
    this.emit('log', 'girlNote', { text: `${e.name}が、離れた所から、指の輪で濃さの管をしごく（濃さ +${Math.round(gain)}${stacks > 1 ? `・重なり ${stacks}` : ''}。見えない所へ離れれば止まる）` });
    return gain;
  },

  // ================= 主人公のターンの終わり・階・果てた・拠点 =================
  eastTurn() {
    this.sealTurn();
    if (this.ring && !this.ringOn()) { this.ring = null; this.emit('ringStroke', { end: true }); }
    if (this.save.currentRun.bellTagUntil != null && !this.bellTagOn()) { this.save.currentRun.bellTagUntil = null; this.emit('bellTag', { on: false }); }
    if (this.save.currentRun.nurseFallUntil != null && !this.fallBoostOn()) { this.save.currentRun.nurseFallUntil = null; this.save.currentRun.nurseFallSwell = 0; this.emit('syringe', { target: 'fall', end: true }); }
  },

  eastFloorStart() {
    if (this.seal) this.sealClear('floor');
    this.ring = null;
    this.emit('ringStroke', { end: true });
    const run = this.save.currentRun;
    run.bellTagUntil = null;
    this.emit('bellTag', { on: false });
    if (run.nurseFallUntil != null) { run.nurseFallUntil = null; run.nurseFallSwell = 0; this.emit('syringe', { target: 'fall', end: true }); }
  },

  /** 果てた（combatRefTricks.refOnClimax から）：札は外れる */
  eastOnClimax() {
    if (this.seal) this.sealClear('climax');
  },

  /** 拠点（combatGirls.baseReset から）：ぜんぶ持ちこまない（おくすりは girlMeters といっしょに消える） */
  eastBaseReset() {
    this.seal = null;
    this.ring = null;
    const run = this.save.currentRun;
    run.bellTagUntil = null;
    run.nurseFallUntil = null;
    run.nurseFallSwell = 0;
    this.emit('sealTag', { phase: 'off' });
    this.emit('ringStroke', { end: true });
    this.emit('syringe', { clear: true });
    this.emit('bellTag', { on: false });
  }
};
