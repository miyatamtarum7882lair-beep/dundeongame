// File: src/battle/combatCombo.js
// Combat のメソッド群：組み合わせ技（二人の連携技）。ユナイト攻撃の代わり。
//   ・始まり：二人の一枚絵のカットイン（必殺技と同じ帯に、二人ぶん）と、掛け合いの台詞
//   ・連撃：二人が交互に、何度も責める。一撃ごとに MP・経験値を吸い、経験値を濃くする（必殺技と同じく、MP が多くても）
//   ・決め：状態がかかり、二人の蓄積デバフが進む。まとまりの技なら、そのまとまりの効果も
//   ・連携拘束：そのまま二人がかりで拘束し、数秒ごとに「せーの♡」で、二人そろって吸う（焦らしている間は、二人で煮詰める）
//   種類：固有（特定の二人）＞ まとまり（同じまとまり）＞ 汎用（こすり合わせた部位）。data/comboSkills.js
//   数値は balance.js の combo（脱出のクリック数は変えない）
import { COMBO_SHOWS } from './comboShows.js';
import { COMBO_STYLES, comboStyleOf } from './comboStyles.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { GENERIC_COMBOS, GROUP_COMBOS, uniqueComboOf } from '../data/comboSkills.js';
import { sharedGroup } from '../data/enemyGroups.js';
import { rubAttrsOf } from './pairBond.js';
import { conditionOfRace } from './economy.js';
import { unitsLevelDrainMul } from './drainLevel.js';

// 自分から二人の間に入ってきたときの、ひとこと（どの子が言ってもよい形）
const LURE_LINES = ['あはっ、自分から挟まりに来た♡ ……じゃあ、二人で本気ね', 'わざわざ、あいだに入ってくるなんて……ふたりじめ、されたいんだ？', 'いらっしゃい♡ ……前からも後ろからも、逃げ場なしだよ', '挟まれにきたの、わかってるよ。……いっせーの、で♡'];
import { playFinisherHit } from './finisherFx.js';
import { heroComboMul } from './heroUps.js';
import { pickLine } from '../core/util.js';

const FX_OF_ATTR = { mouth: 'kiss', bust: 'embrace', hip: 'hit', foot: 'stomp', hand: 'kiss' };
const KIND_LABEL = { unique: '固有組み合わせ技', group: '組み合わせ技', generic: '組み合わせ技' };

export const comboMethods = {
  /** 二人の組み合わせ技（固有 ＞ まとまり ＞ 汎用）。a・b は技の言い手の順に並べ直す */
  comboOf(a, b, third = null) {
    const C = this.B.combo;
    // 3 人組（data/girlCombos.js）：third が来ていれば
    if (third?.entry) return { kind: 'unique', def: third.entry, entry: third.entry, a, b, c: third.unit, mul: C.uniqueMul * (this.B.girlCombo?.trioMul ?? 1), tag: '♥ 3 人組の組み合わせ技 ♥' };
    const uq = uniqueComboOf(a.speciesId, b.speciesId);
    if (uq) {
      const [x, y] = uq.members[0] === a.speciesId ? [a, b] : [b, a];
      return { kind: 'unique', def: uq, a: x, b: y, mul: C.uniqueMul, tag: '♥ 固有組み合わせ技 ♥' };
    }
    const g = sharedGroup(a.speciesId, b.speciesId);
    if (g && GROUP_COMBOS[g]) return { kind: 'group', group: g, def: GROUP_COMBOS[g], a, b, mul: C.groupMul, tag: '♥ 組み合わせ技 ♥' };
    const attrs = a.bondAttrs ?? rubAttrsOf(a.speciesId, b.speciesId);
    const key = attrs[0] === attrs[1] && GENERIC_COMBOS[attrs[0]] ? attrs[0] : 'mixed';
    return { kind: 'generic', def: GENERIC_COMBOS[key], a, b, mul: C.genericMul, tag: '♥ 組み合わせ技 ♥' };
  },

  // 経験値にだけ掛かる倍率（加護・状態異常）。我慢は、防御力（defMul）
  comboExpSoak() {
    return this.buffs.mult('drainTaken') * this.conditions.mult('drainTaken');
  },

  // 吸う量の倍率（絶頂・絆の強さ・永続能力・敵のレベル）
  comboScale(combo) {
    const { a, b } = combo;
    return this.climax.drainScale()
      * (a.bondPower ?? 1) * (b.bondPower ?? 1)
      * unitsLevelDrainMul([a, b], this.B)
      * (this.comboExtraMul?.(combo) ?? 1) * (this.girlUnitMul?.(a) ?? 1)
      * heroComboMul(this.save, this.B);   // レアスキル「組み破り」   // 組の癖・「組み合わせ技に弱い」・その子の強さ（浴びた・嫉妬）
  },

  /**
   * 組み合わせ技。joined：拘束中に相方が加わったとき（連撃は短く、そのまま連携拘束になる）
   * @returns {number} 演出の長さ（秒）
   */
  comboAttack(a0, b0, { joined = false, lure = false, third = null, boost = 1, boostTag = null } = {}) {
    const { B } = this;
    const C = B.combo;
    const combo = this.comboOf(a0, b0, third);
    if (lure) {
      combo.mul *= C.lureMul;   // 自分から食らいに行った
      combo.tag = '♥ 自分から組み合わせ技 ♥';
    }
    // 連携行動の段取り（data/duoPlays.js）：固有・まとまりの技でなければ、部位の組み合わせごとの段取りで動く
    if (combo.kind === 'generic') {
      const duo = this.duoPlayFor(combo.a, combo.b);
      if (duo) {
        Object.assign(combo, duo);
        combo.def = { ...combo.def, name: duo.play.name, attr: duo.play.attr, shapes: duo.play.shapes, texts: duo.play.texts, finish: duo.play.finish };
        combo.mul *= 1 + (B.duo?.samePer ?? 0) * this.duoMarkStage(duo.play.id);   // 同じ段取りを刻まれているほど、効く
        combo.tag = '♥ 連携行動 ♥';
      }
    }
    if (boost !== 1) combo.mul *= boost;   // 連携の企み（2026-12-07。combatPlot.js）：追い込んだぶん、強い
    if (boostTag) combo.tag = boostTag;
    const { def, a, b } = combo;
    // 二人（3 人組なら三人）とも、この敵の番では、もう自分の行動をしない
    for (const u of [a, b, combo.c].filter(Boolean)) {
      u.actedPhase = this.phaseSerial;
      u.uniteReadyTurn = this.exp.turnCount + B.unite.cooldownTurns;
    }
    combo.gaugeFrom = this.hs.mp;   // 限界のとどめ（2026-12-22。combatLimit.limitFinishReady）：始まったときの内部の mp で決める
    this.comboRoomBonus?.(combo);   // 部屋の地の利（2026-12-04。屋敷で、その組の部屋なら）
    this.comboFx?.(combo, 'start');   // 女の子の組：連撃の前の効果（ハートの檻・目隠し・小さくする など）
    combo.show = COMBO_SHOWS[this.comboEntry?.(combo)?.show] ?? null;   // 組ごとの固有の演出（2026-12-01。battle/comboShows.js）
    combo.style = COMBO_STYLES[comboStyleOf(combo, combo.show)];   // 動きの型（2026-12-02。battle/comboStyles.js）：組ごとに違う見せ方
    combo.style?.start?.(this, combo);
    combo.show?.start?.(this, combo);
    this.comboSceneStart?.(combo);   // 組ごとの場面（2026-12-04。数と掛け合い）
    if (!joined) this.actedThisTurn = true;
    const ta = this.theme(a);
    const tb = this.theme(b);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    // 二人の一枚絵のカットイン
    this.emit('skillName', {
      key: `combo:${a.id}:${b.id}`, title: def.name, sub: [a, b, combo.c].filter(Boolean).map((u) => u.name).join(' × '), attr: def.attr, color: ta.main,
      holdSec: joined ? 2.4 : 3.2, ultimate: true, raceId: a.speciesId, raceId2: b.speciesId, tag: combo.tag
    });
    this.emit('se', { id: 'ultimateCharge', tx: a.tx, ty: a.ty });
    this.emit('log', 'uniteAttack', { a: a.name, b: b.name, skill: def.name, label: KIND_LABEL[combo.kind] });
    // 二人が光って、主人公へ向かう
    for (const [u, th] of [[a, ta], [b, tb], ...(combo.c ? [[combo.c, this.theme(combo.c)]] : [])]) {
      const ub = this.body(u);
      this.fx({ type: 'glyph', x: ub.x, y: ub.y + 42, style: 'heart', color: th.main, sub: th.glow, r: 54, life: 1.6, spin: 2 });
      this.fx({ type: 'flow', delay: 0.2, from: this.head(u), to: { x: hb.x, y: hb.y - 20 }, shapes: def.shapes, colors: [th.main, th.glow, '#ffd6ec'], count: 18, life: 0.6, spanSec: 0.4, arc: 40, size: [6, 11], glow: true });
    }
    this.fx({ type: 'wash', color: ta.main, alpha: 0.25, mode: 'edge', life: 1.4, inSec: 0.2 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 120, text: combo.style?.word ?? 'せーのっ♡', color: tb.main, size: 32, wobble: 0.1, life: 1.2 });
    // 段取り（気を引いて、その隙に）。段取りが無いときは、掛け合いの台詞
    const pre = combo.play && !joined ? this.duoPrelude(combo) : 0;
    if (!combo.play) {
      this.later(0.25, () => { if (this.exp.units.includes(a)) this.speak(a, def.intro[0]); });
      this.later(0.85, () => { if (this.exp.units.includes(b)) this.speak(b, def.intro[1]); });
      if (combo.c && def.intro[2]) this.later(1.45, () => { if (this.exp.units.includes(combo.c)) this.speak(combo.c, def.intro[2]); });
    }
    // 連撃
    const n = joined ? C.joinHits : Math.max(C.minHits, def.texts.length);
    const start = (joined ? 0.7 : C.firstHitSec) + pre;
    if (pre > 0 && this.stage.current?.kind === 'unite') this.stage.current.left = Math.min(this.stage.cfg.maxSec, this.stage.current.left + pre);   // 段取りの分、見せ場を長く
    const gap = (joined ? C.joinSpreadSec : C.spreadSec) / Math.max(1, n - 1);
    const total = { mp: 0, exp: 0, density: 0 };
    for (let i = 0; i < n; i++) this.later(start + i * gap, () => this.comboHit(combo, i, n, total));
    const end = start + (n - 1) * gap;
    this.later(end + 0.4, () => this.comboFinish(combo, total));
    if (!joined) this.later(end + C.bindDelaySec, () => this.comboBind(combo));
    return end + C.bindDelaySec + 0.4;
  },

  // 一撃（二人が交互に）
  comboHit(combo, i, n, total) {
    if (this.defeated) return;
    const { B, hs } = this;
    const C = B.combo;
    const { def, a, b, mul } = combo;
    // 段取りのある連携は、順番どおり（L：気を引く役／S：本命）。無ければ交互に
    const role = combo.play ? combo.play.order[i % combo.play.order.length] : null;
    const u = role ? (role === 'L' ? combo.lead : combo.strike) : combo.c ? [a, b, combo.c][i % 3] : i % 2 === 0 ? a : b;
    if (!this.exp.units.includes(u)) return;
    const th = this.theme(u);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const side = Math.sign(this.body(u).x - hb.x) || (i % 2 === 0 ? -1 : 1);
    const last = i === n - 1;
    const scale = this.comboScale(combo);
    const mpBefore = hs.mp;
    const keep = this.comboKeepsMp?.(combo) ? Math.max(0, hs.mp - 1) : Infinity;   // 果てない組み合わせ技：我慢 1 で止まる
    const mpLoss = Math.min(this.bound ? hs.mp : this.mpRoom(), keep, Math.round(B.battle.mpDrainBase * C.mpRate * (def.mp ?? 1) * mul * scale * this.defMul() / n));
    hs.mp -= mpLoss;
    const res = this.drainHeroExp(C.expRate * (def.exp ?? 1) * mul * scale * this.comboExpSoak() / n);
    // 経験値の濃さ：必殺技と同じく、MP が多くても濃くなる
    let dg = this.densityOnHit('combo', { fx: FX_OF_ATTR[def.attr], category: 'special' }, n, mpBefore, u, { finisher: true });
    const extra = dg * ((def.density ?? 1) * C.densityMul - 1);
    if (extra > 0) dg += this.addDensity(extra);
    total.mp += mpLoss;
    total.exp += res.lost;
    total.density += dg;
    this.gainDrainExperience(combo.expTo && this.exp.units.includes(combo.expTo) ? combo.expTo : u, res.units);   // 後ろで搾って、前を汚す：前の子が浴びる
    this.comboFx?.(combo, 'hit', i);
    this.spillComboHit?.(combo, u, i);   // まき散らし（2026-11-29。combatSpill.js）
    // 演出
    const ox = side * (40 + Math.random() * 40);
    const oy = (Math.random() - 0.5) * 50;
    this.fx({ type: 'callout', delay: 0.1, x: hb.x + ox, y: hy - 30 + oy, text: def.texts[i % def.texts.length], color: th.main, size: 24 + (last ? 8 : 0), life: 0.9, rise: 14, wobble: 0.08 });
    combo.style?.hit?.(this, combo, i, n, u);   // 動きの型（2026-12-02）
    this.comboSceneHit?.(combo, i);   // 組ごとの場面（2026-12-04。数が増える・掛け合い）
    if (combo.show) combo.show.hit?.(this, combo, i, n, u);   // 固有の演出（揺らさない）
    else if (!combo.style) {
      this.fx({ type: 'flow', from: this.head(u), to: { x: hb.x, y: hb.y - 16 }, shapes: def.shapes, colors: [th.main, th.glow], count: 8, life: 0.35, size: [5, 9], glow: true });
      this.fx({ type: 'burst', delay: 0.1, x: hb.x + ox * 0.4, y: hb.y - 10 + oy * 0.4, shapes: def.shapes, colors: [th.main, th.glow, '#ffffff'], count: 12 + 2 * i, speed: [60, 190], size: [5, 10], life: 0.8, gravity: -30, glow: true });
      this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hb.y, r: 70 + 18 * i, squash: 0.5, color: th.main, width: 5, alpha: 0.75, life: 0.5 });
      this.fx({ type: 'shake', delay: 0.1, power: last ? 1.2 : 0.45 });
    }
    if (mpLoss > 0) this.fx({ type: 'damage', delay: 0.2, x: hb.x + side * 30, y: hy - 10, text: `我慢 -${mpLoss}`, style: 'mp' });
    if (res.lost > 0) this.fx({ type: 'damage', delay: 0.3, x: hb.x - side * 30, y: hy - 40, text: `EXP -${res.lost}`, style: 'exp' });
    this.emit('se', { id: 'uniteStrike', tx: u.tx, ty: u.ty, gain: 0.6 + 0.5 * (i / Math.max(1, n - 1)) });
    this.emit('drainPulse', { strength: last ? 1 : 0.6 });
    if (combo.play) {
      // その役の責め方（必殺技の演出の型）を重ねる
      const motif = role === 'L' ? combo.play.motif.lead : combo.play.motif.strike;
      playFinisherHit(this, { e: u, lureStyle: { motif, texts: def.texts, finish: def.finish, shapes: def.shapes, colors: [th.main, th.glow, '#ffffff'], spread: 1 } }, i, n, { quiet: true, open: false, fin: false });
    }
  },

  // 決め：状態・蓄積デバフ・まとまりの効果
  comboFinish(combo, total) {
    if (this.defeated) return;
    const { B } = this;
    const C = B.combo;
    const { def, a, b, kind } = combo;
    const ta = this.theme(a);
    const tb = this.theme(b);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'wash', color: ta.main, alpha: 0.34, mode: 'full', life: 1.2, inSec: 0.1 });
    this.fx({ type: 'wash', delay: 0.18, color: tb.main, alpha: 0.24, mode: 'full', life: 1.0, inSec: 0.1 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 240, color: ta.main, width: 9, alpha: 0.9, life: 0.9 });
    this.fx({ type: 'ring', delay: 0.15, x: hb.x, y: hb.y - 10, r: 180, color: tb.main, width: 7, alpha: 0.85, life: 0.8 });
    this.fx({ type: 'hearts', x: hb.x, y: hy, count: 30, size: 1.5 });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 150, text: def.finish, color: ta.main, size: 30, life: 2.0, wobble: 0.1 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: hy - 112, text: `二人がかりで　我慢 -${Math.round(total.mp)}　EXP -${Math.round(total.exp)}　濃さ +${Math.round(total.density)}`, color: '#ffd36b', size: 17, life: 2.0 });
    combo.style?.finish?.(this, combo);   // 動きの型（2026-12-02。揺らさない）
    this.comboSceneFinish?.(combo);   // 余韻のイベント（2026-12-04）
    if (combo.show) combo.show.finish?.(this, combo);   // 固有の演出（揺らさない）
    else if (!combo.style) this.fx({ type: 'shake', power: 1.4 });
    this.emit('se', { id: 'ultimateBoom' });
    this.later(0.3, () => { if (this.exp.units.includes(a)) this.speak(a, def.finish); });
    const add = (id, turns) => this.handleEvents(this.conditions.addStatus(id, turns), a, null);
    if (def.status) add(def.status.id, def.status.turns);
    this.comboFx?.(combo, 'finish');   // 女の子の組：決めの効果（デバフ・まき散らし・盗む など）
    this.spillComboFinish?.(combo);   // まき散らし（2026-11-29。どの組み合わせ技でも。こぼせる子がいると多い）
    if (this.comboEntry?.(combo)) this.comboBondGain(this.comboEntry(combo), 'finish', this.comboUnits(combo));   // 組の絆・組の子のウェブ
    for (const u of [a, b, combo.c].filter(Boolean)) {
      const condId = conditionOfRace(u.speciesId);
      if (condId) this.handleEvents(this.conditions.gain(condId, B.unite.condGain * C.condMul * (kind === 'unique' ? C.uniqueMul : 1), { floorKey: this.floorKey() }), u, null);
    }
    if (kind === 'group' && def.effect) this.uniteEffect({ effect: def.effect, status: def.status?.id }, a, b);
    if (combo.play) this.duoMarkUp(combo.play);   // 連携行動を成功させられた：その段取りの永続デバフ
    // 固有技の追加の効果：治療（MP 回復）・盗み・見習いの授業
    if (def.heal) this.mpHealBy(b, def.heal);
    this.emit('log', 'comboFinish', { skill: def.name, mp: Math.round(total.mp), exp: Math.round(total.exp), density: Math.round(total.density) });
    if (this.mpSpent()) this.emit('log', 'mpEmpty', {});
    // 限界のあいだ、おねだりした組み合わせ技（2026-12-01。combatLimit.js）：限界の決まりを外して、二人で果てさせてもらう
    //   2026-12-22：おねだりでなくても、限界ゲージが 50 に届いてから始まった組み合わせ技は、とどめになる（果てない組は、寸前で止める）
    const begged = this.limitBegCombo?.(combo);
    const finish = !begged && !this.comboKeepsMp?.(combo) && this.limitFinishReady?.(combo.gaugeFrom);
    const after = () => (this.comboAfterFinish ? this.comboAfterFinish(combo) : this.soloAfterCombo(combo));   // 女の子の組：果てるなら専用のイベント／果てないなら、我慢 1 で止まる。ほかは二人のシーン（連携で果てる）
    if (this.bound) {
      const prevB = this.limitBypass;
      if (begged) { this.limitBypass = true; this.hs.mp = Math.min(this.hs.mp, 1); }
      try { this.checkClimaxStart(); } finally { this.limitBypass = prevB; }
    } else if (begged) {
      this.begScene(() => this.limitFinish(() => (!this.comboKeepsMp?.(combo) && after()) || this.soloAfterCombo(combo)));   // おねだり：果てない組でも、叶えてくれる（2026-12-22：前は、寸前で止められたままだった）
    } else if (finish) {
      if (this.limitFinish(after)) this.emit('log', 'girlNote', { text: `限界のとどめ：${a.name}と${b.name}の組み合わせ技「${def.name}」で、果てさせられた` });
    } else after();
    this.emit('persist');
  },

  // 連撃のあと：そのまま二人がかりで拘束する（連携拘束）
  comboBind(combo) {
    const { B } = this;
    const { a, b, mul } = combo;
    if (this.defeated || this.bound || this.solo || this.climax.isClimax() || this.climax.blocksBinding()) return;
    if (!this.exp.units.includes(a) || !this.exp.units.includes(b)) return;
    if (a.npcHold || b.npcHold) return;
    if (this.escapeInvulnTurns > 0 || a.bindImmune || b.bindImmune) return;   // 抜け出した直後（2026-12-31）
    if (this.comboKeepsMp?.(combo)) return;   // 果てない組み合わせ技（女の子の組）：連携拘束はしない。我慢 1 のまま、焦らして離れる   // 連撃の間に、どちらかが冒険者に群がった：二人がかりの拘束はしない
    const bindA = ENEMIES_BY_ID[a.speciesId]?.bindSkills.find((id) => SKILL_DEFS[id]);
    const bindB = ENEMIES_BY_ID[b.speciesId]?.bindSkills.find((id) => SKILL_DEFS[id]);
    if (!bindA || !bindB) return;
    const hero = this.exp.hero;
    for (const u of [a, b]) if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) this.exp.stepToward?.(u);
    const first = chebyshev(a.tx, a.ty, hero.tx, hero.ty) <= 1 ? a : b;
    const second = first === a ? b : a;
    this.startBound(first, first === a ? bindA : bindB, true, { answer: 'unite', drainMul: B.unite.bindDrainMul * B.combo.bindDrainMul * mul });
    if (!this.bound) return;
    this.bound.binders[0].unite = true;
    if (chebyshev(second.tx, second.ty, hero.tx, hero.ty) <= 1 && this.addBoundBinder(second, second === a ? bindA : bindB)) {
      const me = this.bound.binders.find((x) => x.unit === second);
      if (me) me.unite = true;
    }
    // 3 人組：三人目も加わる
    const c = combo.c;
    const bindC = c ? ENEMIES_BY_ID[c.speciesId]?.bindSkills.find((id) => SKILL_DEFS[id]) : null;
    if (c && bindC && this.exp.units.includes(c)) {
      if (chebyshev(c.tx, c.ty, hero.tx, hero.ty) > 1) this.exp.stepToward?.(c);
      if (chebyshev(c.tx, c.ty, hero.tx, hero.ty) <= 1 && this.addBoundBinder(c, bindC)) {
        const me = this.bound.binders.find((x) => x.unit === c);
        if (me) me.unite = true;
      }
    }
    this.bound.combo = this.comboBindState(combo);
    this.refreshBoundRequirement();
  },

  // ---- 行動予告：組み合わせ技（印に自分から乗ると、強く食らう） ----
  // 組める相方：固有の二人 ＞ 絆の相方 ＞ 同じまとまり。主人公から range マス以内で、動ける子
  comboPartnerOf(e, range) {
    const hero = this.exp.hero;
    const ok = (p) => p && p !== e && p.kind === 'enemy' && p.hp > 0 && !p.bonding && !(p.stunTurns > 0)
      && (p.uniteReadyTurn ?? 0) <= this.exp.turnCount && chebyshev(p.tx, p.ty, hero.tx, hero.ty) <= range;
    const cands = this.exp.units.filter(ok);
    return cands.find((p) => uniqueComboOf(e.speciesId, p.speciesId))
      ?? cands.find((p) => p === e.bondPartner)
      ?? cands.find((p) => sharedGroup(e.speciesId, p.speciesId))
      ?? null;
  },

  // 予告を出すか（rollIntent から）
  rollComboIntent(e, dist, sees) {
    if (this.duetCfg?.()) return null;   // 水の都：床の光が重なる「重ね看板」だけ（2026-12-30。combatLagoonDuo.js の duetPlan）
    const C = this.B.combo;
    if (!sees || dist > C.intentMaxDist || this.bound || e.bonding || this.climax.blocksBinding()) return null;
    if ((e.uniteReadyTurn ?? 0) > this.exp.turnCount) return null;
    // 3 人組（data/girlCombos.js）：三人とも近くにいれば、こちらが先
    const nar = this.comboNarrow?.();   // 狭い場所（2026-11-29）：列の後ろの相方とも組める・予告しやすい
    const range = nar ? Math.max(C.intentPartnerRange, nar.partnerRange) : C.intentPartnerRange;
    const trio = this.trioReady?.(e, range);
    if (trio && Math.random() < (this.B.girlCombo?.trioChance ?? 0.5)) {
      return { kind: 'combo', partnerId: trio.p.id, thirdId: trio.q.id, trioId: trio.entry.id, mark: this.comboMarkTile(e, trio.p), comboName: trio.entry.name, unique: true };
    }
    const p = this.comboPartnerOf(e, range);
    if (!p) return null;
    const ent = uniqueComboOf(e.speciesId, p.speciesId);
    const bondMul = ent && this.comboBond?.(ent.id) >= 3 ? this.B.girlCombo.bond.intentMul : 1;   // 組の絆 3 段：構えやすい
    const chance = C.intentChance * bondMul * (nar?.intentMul ?? 1) * this.tuning().showFreq * this.lureFreqMul(e.speciesId, 'combo') * (this.floorCfg().comboMul ?? 1);
    if (Math.random() >= chance) return null;
    const combo = this.comboOf(e, p);
    return { kind: 'combo', partnerId: p.id, mark: this.comboMarkTile(e, p), comboName: combo.def.name, unique: combo.kind === 'unique' };
  },

  /**
   * 「二人の間に入る」印のマス（2026-11-30）。前は、構えた子の隣で、主人公から 1 歩で乗れるマスだけだったので、
   *   その子が 2 マス以上離れていると、印が出なかった。いまは二人の間（二人ともの隣）のマスを選ぶ：
   *   ① 主人公から 1 歩で乗れる、二人ともの隣 ② 主人公から 1 歩で乗れる、どちらかの隣 ③ 二人の真ん中に近い空いた床（乗れなくても、印は見せる）
   */
  comboMarkTile(e, p) {
    const ex = this.exp;
    const hero = ex.hero;
    if (!p) return this.lureMarkTile(e);
    const free = (x, y) => ex.walk(x, y) && !ex.unitAt(x, y) && !(x === hero.tx && y === hero.ty);
    const oneStep = (x, y) => chebyshev(x, y, hero.tx, hero.ty) === 1;
    const near = (x, y, u) => chebyshev(x, y, u.tx, u.ty) <= 1;
    const mx = (e.tx + p.tx) / 2;
    const my = (e.ty + p.ty) / 2;
    let best = null;
    const R = Math.max(2, Math.ceil(chebyshev(e.tx, e.ty, p.tx, p.ty) / 2) + 1);
    for (let y = Math.floor(my) - R; y <= Math.ceil(my) + R; y++) for (let x = Math.floor(mx) - R; x <= Math.ceil(mx) + R; x++) {
      if (!free(x, y)) continue;
      const both = near(x, y, e) && near(x, y, p);
      const either = near(x, y, e) || near(x, y, p);
      const rank = (both && oneStep(x, y) ? 0 : either && oneStep(x, y) ? 1 : both ? 2 : 3);
      const d = rank * 100 + Math.hypot(x - mx, y - my) + 0.1 * chebyshev(x, y, hero.tx, hero.ty);
      if (!best || d < best.d) best = { x, y, d };
    }
    return best ? { x: best.x, y: best.y } : this.lureMarkTile(e);
  },

  /**
   * 予告どおりに組み合わせ技（enemyDecide から）。印に乗っていれば、自分から食らう（強い）
   * @returns {null|undefined} undefined なら、いつもの流れ
   */
  resolveComboIntent(e, intent, dist) {
    if (intent.duet) return this.resolveDuet(e, intent);
    const hero = this.exp.hero;
    const p = this.exp.units.find((u) => u.id === intent.partnerId && u.hp > 0 && !u.bonding);
    if (!p || !this.stage.canStart('unite') || this.climax.blocksBinding()) return undefined;
    const q = intent.thirdId != null ? this.exp.units.find((u) => u.id === intent.thirdId && u.hp > 0 && !u.bonding) : null;
    const trio = q && intent.trioId ? { entry: this.comboEntry({ def: { id: intent.trioId } }), unit: q } : null;
    const on = intent.volunteered && intent.mark && hero.tx === intent.mark.x && hero.ty === intent.mark.y && dist <= 1;
    const nar = this.comboNarrow?.();
    const pr = nar ? Math.max(this.B.unite.partnerRange, nar.partnerRange) : this.B.unite.partnerRange;
    const reach = dist <= 1 && chebyshev(p.tx, p.ty, hero.tx, hero.ty) <= pr;
    if (!on && !reach) return undefined;
    if (nar) for (const u of [p, q].filter(Boolean)) this.comboSqueezeIn?.(u, e);   // 狭い場所：列の後ろの子が、主人公のそばへすべりこむ
    this.stage.begin('unite', { sec: this.B.combo.stageSec });
    if (on) this.lureCombo(e, p, trio);
    else this.comboAttack(e, p, { third: trio?.entry ? trio : null });
    return null;
  },

  // 自分から、二人の間に飛び込んだ
  lureCombo(e, p, trio = null) {
    const C = this.B.combo;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.addLure(e, 'combo');
    this.addLure(p, 'combo');
    this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.7 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'wash', color: '#ffd36b', alpha: 0.22, life: 1.4, inSec: 0.15 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 170, color: '#ffd36b', width: 7, alpha: 0.9, life: 0.9 });
    this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 165, text: `自分から、二人の間に……♡　威力 ×${C.lureMul}`, color: '#ffd36b', size: 26, life: 2.2, wobble: 0.1 });
    this.later(0.2, () => { if (this.exp.units.includes(e)) this.speak(e, pickLine(LURE_LINES)); });
    this.emit('log', 'lureCombo', { a: e.name, b: p.name });
    this.comboAttack(e, p, { lure: true, third: trio?.entry ? trio : null });
  },

  comboBindState(combo) {
    return { ...combo, chantT: this.B.combo.chantFirstSec, count: 0 };
  },

  // 拘束中に、絆の相方が加わった：短い連撃のあと、連携拘束になる
  comboJoin(partner, joiner) {
    if (!this.bound || this.bound.combo || this.bound.defeatShow) return;
    const combo = this.comboOf(partner, joiner);
    this.bound.combo = this.comboBindState(combo);
    this.comboAttack(partner, joiner, { joined: true });
  },

  // 拘束中（毎フレーム）：連携拘束の「せーの♡」
  updateComboBind(dtSec) {
    const bound = this.bound;
    const cb = bound?.combo;
    if (!cb || bound.defeatShow || bound.squeeze || this.climax.isClimax()) return;
    if (!bound.binders.some((x) => x.unit === cb.a) || !bound.binders.some((x) => x.unit === cb.b)) {
      bound.combo = null;
      return;
    }
    cb.chantT -= dtSec;
    if (cb.chantT > 0) return;
    cb.chantT = this.B.combo.chantEverySec;
    cb.count += 1;
    this.comboChant(cb);
  },

  // 「せーの♡」：二人そろって吸う。焦らしている間は、二人で煮詰める（吸わずに、濃くするだけ）
  comboChant(cb) {
    const { B, hs } = this;
    const C = B.combo;
    const { def, a, b, mul } = cb;
    const edging = this.bound.edge?.phase === 'edge';
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ta = this.theme(a);
    const tb = this.theme(b);
    const line = def.chant[(cb.count - 1) % def.chant.length];
    const speaker = cb.count % 2 ? a : b;
    this.speak(speaker, line);
    for (const [u, th] of [[a, ta], [b, tb]]) {
      this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 16 }, to: this.head(u), shapes: def.shapes, colors: [th.main, th.glow, '#ffd6ec'], count: 10, life: 0.6, size: [4, 8], glow: true });
      this.emit('boundSkillShow', { unit: u, title: def.name, sub: edging ? '二人で焦らして、経験値を煮詰めている' : '二人で息を合わせて、搾り取る', color: th.main, kind: edging ? 'edge' : 'cue' });
    }
    this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 120, squash: 0.5, color: ta.main, width: 6, alpha: 0.8, life: 0.6 });
    this.fx({ type: 'ring', delay: 0.12, x: hb.x, y: hb.y, r: 90, squash: 0.5, color: tb.main, width: 5, alpha: 0.8, life: 0.6 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 120, text: line, color: ta.main, size: 26, life: 1.3, wobble: 0.08 });
    this.fx({ type: 'wash', color: tb.main, alpha: 0.16, mode: 'edge', life: 0.8, inSec: 0.05 });
    this.fx({ type: 'shake', power: 0.6 });
    this.emit('se', { id: 'uniteStrike', tx: a.tx, ty: a.ty, gain: 0.8 });
    this.emit('drainPulse', { strength: 1 });
    const dg = this.addDensity(C.chantDensity * mul * (def.density ?? 1) * (edging ? C.chantEdgeDensityMul : 1));
    this.densityPopup(dg, 2.5);
    if (edging) return;
    const scale = this.comboScale(cb);
    const keep = this.comboKeepsMp?.(cb) ? Math.max(0, hs.mp - 1) : hs.mp;   // 果てない組み合わせ技：連携拘束でも、我慢 1 で止まる
    const mpLoss = Math.min(hs.mp, keep, Math.round(B.battle.mpDrainBase * C.chantMpRate * mul * scale * this.defMul()));
    hs.mp -= mpLoss;
    const res = this.drainHeroExp(C.chantExpRate * mul * scale * this.comboExpSoak());
    if (mpLoss > 0) this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: hy - 20, text: `我慢 -${mpLoss}`, style: 'mp', big: true });
    if (res.lost > 0) this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: hy - 50, text: `EXP -${res.lost}`, style: 'exp', big: false });
    for (const u of [a, b]) this.gainDrainExperience(u, res.units / 2);
  }
};
