// File: src/battle/combatBindPulse.js
// Combat のメソッド群：拘束中のパルス・拘束中の技・同部位・段階 V。combat.js から Combat.prototype へ取り込む。
import { SKILL_STAGES } from '../data/skillStages.js';
import { bindStrikeMotion } from '../data/strikeFx.js';
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_DEFS } from '../data/skills.js';
import { recordSkillSeen } from './learning.js';
import { getSoftness, bindersSoftness, softRhythm } from './softness.js';
import { windupLineFor, sceneLineFor } from '../data/enemyDialogue.js';
import { CONDITIONS, STAGE5_NAMES } from '../data/conditioning.js';
import { isEvolved } from './skillEvolution.js';
import { conditionOfRace } from './economy.js';
import { enemyLevelDrainMul as lvMul, enemyLevelMpMul as mpLvMul, softWebMul } from './drainLevel.js';
import { webSkillMul } from './skillTree.js';
import { softCrit } from './softness.js';
import { bindPatternFor, BIND_PATTERNS } from '../data/bindPatterns.js';
import { SAME_ATTR_TIERS, sameAttrTierName } from '../data/charmTiers.js';
import { drainMulFor, weakShareMulFor } from './enemyMemory.js';
import { pick as pickOne, pickLine } from '../core/util.js';
import { expFocusOf } from './climax/common.js';
import { isCopy } from './unitQuery.js';

// 女の子のひとこと（どの子が言ってもよい形）
const BRAND_LINES = ['ふふ……これで、ずーっとわたしのもの♡', '刻んじゃった♡ ……もう、消えないよ', 'ほら、しるし。……わたしを見るたびに、うずくからね', 'もう、ほかの子じゃ満足できないね♡', 'おめでとう♡ ……今日から、わたしの'];
const ZERO_KISS_LINES = ['この距離なら、ぜったい外さないよ……ちゅっ♡', '逃げられないところで、ちゅー♡', '唇、近いね……はい、ゼロ距離♡'];
const ZERO_LINES = ['この距離なら、避けられないね♡', 'くっついたまま撃ったら……ぜんぶ当たっちゃう', 'ほら、ゼロ距離。……よけるところ、ないよ♡', '離れて撃つ技も、こうして使うとすごいでしょ？'];
const WALL_CORNER_LINES = ['ふふ、隅っこに追い詰めちゃった♡ ……ここなら、わたしの独り占め', 'もう、うしろも横も壁だよ？ ……どこにも行けないね', 'ここ、逃げ場ないよ？ ……ゆっくり吸ってあげる♡'];
const WALL_LINES = ['壁があると、ぎゅーって押し付けやすいね♡', 'ほら、壁とわたしで、はさんじゃった', '壁際って、いいよね。……いっぱい押し付けられる♡'];
const BACK_LINES = ['だーれだ♡ ……ふふ、後ろ、がら空きだよ？', '後ろから、ぎゅーってされるの好きでしょ？', 'ほら、振り向けないね……♡', 'うしろ、取っちゃった♡ ……油断したね', '振り向く前に……もう、つかまえた', '前ばっかり見てたでしょ？ ……こっちだよ♡', '足音、消してたの。……気づかなかった？', '背中って、いちばん正直だよね。……いま、びくってした', 'ずっと、この背中を見てたんだよ？', '振り向こうとしたら、もっと、ぎゅーってなるよ', '背中の守りは、だれかに頼んでおかなきゃ'];

export const bindPulseMethods = {
  // ---- 永続段階 V（虜の刻印） ----
  stage5Of(raceId) {
    const cid = conditionOfRace(raceId);
    return cid && this.conditions.stage(cid) >= 5 ? cid : null;
  },

  // V になった瞬間：大きく刻まれる
  stage5Fx(cid, e) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const src = e && this.exp.units.includes(e) ? e : null;
    const color = src ? this.theme(src).main : CONDITIONS[cid]?.color ?? '#ff4fa3';
    this.fx({ type: 'wash', color, alpha: 0.4, mode: 'full', life: 1.6, inSec: 0.1 });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 30, style: 'heart', color, sub: '#7a0050', r: 90, life: 2.4, spin: 1 });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 120, text: `虜の刻印「${STAGE5_NAMES[cid] ?? ''}」`, color, size: 28, life: 2.6, rise: 12 });
    this.fx({ type: 'callout', delay: 1.2, x: hb.x, y: this.head(hero).y - 86, text: '（もう、あの子のものになってしまった……）', color: '#ffd6ec', size: 16, life: 2.2 });
    this.emit('se', { id: 'fallSting', gain: 1.1, params: { k: 1 } });
    if (src) this.later(0.8, () => this.speak(src, pickOne(BRAND_LINES)));
  },

  // 毎ターン：虜の刻印の子が見えていると、MP がその子へ流れ込む
  stage5Turn() {
    const { B, hs } = this;
    if (this.bound || this.defeated || hs.mp <= 0) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || !this.stage5Of(u.speciesId) || !(this.exp.map.isVisible?.(u.tx, u.ty) ?? true)) continue;
      const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.max(1, Math.round(B.battle.mpDrainBase * B.conditioning.stage5.mpLeakRate * mpLvMul(u.level, B) * this.defMul({ soft: true, e: u })))));
      if (mp <= 0) break;
      hs.mp -= mp;
      const th = this.theme(u);
      this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: this.head(u), shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 8, size: [3, 6], life: 0.9, glow: true });
      this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(hero).y - 26, text: `我慢 -${mp}`, style: 'mp' });
    }
  },

  // ---- 拘束中、拘束役がときどき特殊技（射程 1）で追加に吸う ----
  boundSpecialSkillOf(u) {
    const list = (ENEMIES_BY_ID[u.speciesId]?.skills ?? []).filter((sid) => SKILL_DEFS[sid]?.category === 'special'
      && ((this.B.skills[sid]?.mpRate ?? 0) > 0 || (this.B.skills[sid]?.expRate ?? 0) > 0));
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  },

  updateBoundSpecial(dtSec) {
    const bound = this.bound;
    const S = this.B.boundSpecial;
    if (!bound || this.climax.isClimax() || this.hs.mp <= 0 || this.encore) return;
    bound.specialGap = Math.max(0, (bound.specialGap ?? S.gapSec * 0.5) - dtSec);
    for (const b of bound.binders) b.specialCd = Math.max(0, (b.specialCd ?? S.cooldownSec * 0.5) - dtSec);
    if (bound.specialGap > 0) return;
    for (const b of bound.binders) {
      if (b.specialCd > 0 || Math.random() >= S.chancePerSec * dtSec) continue;
      const binds = (ENEMIES_BY_ID[b.unit.speciesId]?.bindSkills ?? []).filter((id) => SKILL_DEFS[id]);
      const useBind = binds.length && Math.random() < S.bindShare;
      const sid = useBind ? binds[Math.floor(Math.random() * binds.length)] : this.boundSpecialSkillOf(b.unit);
      if (!sid) continue;
      b.specialCd = S.cooldownSec;
      bound.specialGap = S.gapSec;
      if (useBind) this.boundBindSkill(b, sid);
      else this.boundSpecialAttack(b, sid);
      return;
    }
  },

  boundSpecialAttack(b, sid) {
    const { B, hs, p } = this;
    const S = B.boundSpecial;
    const bound = this.bound;
    const u = b.unit;
    const n = B.skills[sid] ?? {};
    const def = SKILL_DEFS[sid] ?? {};
    const attr = def.attr ?? b.attr;
    const soft = bindersSoftness([{ raceId: u.speciesId, attr: b.attr }], B, p);
    const zero = (n.range ?? 1) > 1;   // 遠距離の技を、抱きついたままゼロ距離で
    const k = (zero ? S.zeroRangeMul : 1) * lvMul(u.level, B) * soft.drainMul * this.bindEscalation(bound) * (bound.choiceDrainMul ?? 1);
    const expSoak = this.buffs.mult('drainTaken') * this.conditions.mult('drainTaken');
    const mp = this.limitCap(Math.min(hs.mp, Math.round(B.battle.mpDrainBase * (n.mpRate ?? 0) * S.mpMul * k * mpLvMul(u.level, B) / lvMul(u.level, B) * this.defMul({ e: u, skillId: sid }))));   // 限界：焦らしながら、ゆっくり（我慢は、なだらかなレベルの伸び。2026-12-03）
    hs.mp -= mp;
    this.drainSoft = getSoftness(u.speciesId, b.attr, B, p) / 100;
    this.drainAttr = b.attr;
    const res = this.drainHeroExp((n.expRate || (n.mpRate ?? 0) * 0.5) * S.expMul * k * expSoak, { focus: expFocusOf(n) });
    this.drainSoft = null;
    this.drainAttr = null;
    const shownExp = this.gainDrainExperience(u, res.units);   // 育つのは、吸った経験値の分だけ
    if (def.cond?.id && CONDITIONS[def.cond.id]) this.handleEvents(this.conditions.gain(def.cond.id, (def.cond.gain ?? 1) * S.condMul, { floorKey: this.floorKey() }), u, sid);
    // 演出：技名・その子の色の渦・主人公からの流れ
    const th = this.theme(u);
    // 技名は、その子のチャームポイントの絵の上に出す
    this.emit('boundSkillShow', { unit: u, title: zero ? `ゼロ距離${this.skillLabel(sid, u)}` : this.skillLabel(sid, u), sub: zero ? 'ゼロ距離で、まともに……♡' : '抱かれたまま……', color: th.main, kind: zero ? 'zero' : 'special' });
    const eb = this.body(u);
    const hb = this.body(this.exp.hero);
    const hy = this.head(this.exp.hero).y;
    this.fx({ type: 'swirl', x: eb.x, y: eb.y - 10, shapes: ['heart', 'heart', 'heartLine'], colors: [th.main, th.glow, th.accent], count: 16, r0: 90, r1: 8, turns: 1.3, life: 0.8, size: [5, 9], glow: true });
    this.fx({ type: 'flow', delay: 0.35, from: { x: hb.x, y: hb.y - 10 }, to: this.head(u), shapes: ['heart', 'dot', 'heartLine'], colors: ['#b85cff', th.main, '#ffd6ec'], count: 20, size: [5, 9], life: 0.8, glow: true });
    if (zero) this.zeroRangeFx(u, sid);
    this.emit('se', { id: def.se ?? 'temptPrelude', tx: u.tx, ty: u.ty, params: { variant: `${u.speciesId}:${sid}` } });
    this.emit('drainPulse', { strength: 1, delay: 0.35 });
    this.emit('bindDrainPopup', { unit: u, exp: shownExp, mp, pattern: 'special', pressing: bound.pressing, soft: getSoftness(u.speciesId, b.attr, B, p) / 100 });
    const line = zero ? null : windupLineFor(u.speciesId, sid);
    if (line) this.speak(u, line);
    recordSkillSeen(p, u.speciesId, sid);
    this.emit('log', 'boundSpecial', { name: u.name, skill: this.skillLabel(sid, u), mp, exp: res.lost });
    this.emit('persist');
  },

  // ゼロ距離：顔と顔がくっつくほどの近さで放たれる。主人公の顔のすぐ前で、大きくはじける
  zeroRangeFx(u, sid, { speak = true } = {}) {
    const def = SKILL_DEFS[sid] ?? {};
    const th = this.theme(u);
    const hb = this.body(this.exp.hero);
    const hy = this.head(this.exp.hero).y;
    const shape = def.fx === 'kiss' ? 'lips' : 'heart';
    this.fx({ type: 'wash', color: th.main, alpha: 0.3, mode: 'full', life: 0.8, inSec: 0.05 });
    this.fx({ type: 'burst', delay: 0.15, x: hb.x, y: hy + 6, shapes: [shape, 'heart', 'heartLine'], colors: [th.main, '#ff2d86', '#ffd6ec'], count: 34, speed: [40, 180], size: [8, 16], life: 0.9, gravity: -30, glow: true });
    this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hy + 6, r: 30, color: th.main, width: 6, alpha: 0.9, life: 0.35 });
    this.fx({ type: 'impact', delay: 0.15, x: hb.x, y: hy + 6, size: 54 });
    this.fx({ type: 'shake', delay: 0.15, power: 0.9 });
    if (speak) this.later(0.05, () => this.speak(u, pickOne(def.fx === 'kiss' ? ZERO_KISS_LINES : ZERO_LINES)));
  },

  // 拘束中に、拘束技を重ねてくる：しばらくその子の吸うリズムが速く・深くなり、部位ごとの効果がある
  boundBindSkill(b, sid) {
    const { B, hs, p } = this;
    const S = B.boundSpecial;
    const bound = this.bound;
    const u = b.unit;
    const def = SKILL_DEFS[sid] ?? {};
    const attr = def.attr ?? b.attr;
    const fx = S.bindEffects[attr === 'all' ? 'mouth' : attr] ?? {};
    b.skillId = sid;   // リズムも、その技のものになる
    b.surgeSec = S.bindSurgeSec;
    const th = this.theme(u);
    const lv = lvMul(u.level, B);
    let effect = '';
    if (fx.expRate) {
      this.drainSoft = getSoftness(u.speciesId, b.attr, B, p) / 100;
      this.drainAttr = b.attr;
      const res = this.drainHeroExp(fx.expRate * lv * (bound.choiceDrainMul ?? 1), { focus: expFocusOf(fx) });
      this.drainSoft = null;
      this.drainAttr = null;
      const shownExp = this.gainDrainExperience(u, res.units);
      this.bindCondGain(u, sid, fx.cond ?? 0);
      this.emit('bindDrainPopup', { unit: u, exp: shownExp, mp: 0, pattern: 'bindSkill', pressing: bound.pressing, soft: this.drainSoft ?? 0.5 });
      effect = '深いキスで、経験値をひと息に';
    } else if (fx.surrender) {
      bound.surrenderRate = Math.min(1, bound.surrenderRate + fx.surrender);
      this.refreshBoundRequirement();
      effect = '沈み込んで、身を任せてしまう';
    } else if (fx.pushback) {
      bound.escapeProgress = Math.max(0, bound.escapeProgress - bound.requiredClicks * fx.pushback);
      effect = '指を絡められて、もがきが戻る';
    } else if (fx.mpRate) {
      const mp = this.limitCap(Math.min(hs.mp, Math.round(B.battle.mpDrainBase * fx.mpRate * mpLvMul(u.level, B) * (bound.choiceDrainMul ?? 1) * this.defMul({ e: u, skillId: sid }))));
      hs.mp -= mp;
      this.emit('bindDrainPopup', { unit: u, exp: 0, mp, pattern: 'bindSkill', pressing: bound.pressing, soft: 0.5 });
      effect = '重みで、我慢をまとめて搾られる';
    } else if (fx.escalateSec) {
      bound.elapsed = (bound.elapsed ?? 0) + fx.escalateSec;
      effect = '踏みしだかれて、吸い方が一気に激しく';
    }
    this.emit('boundSkillShow', { unit: u, title: this.skillLabel(sid, u), sub: `${effect}（しばらく速く・深く吸われる）`, color: th.main, kind: 'bind' });
    this.emit('se', { id: def.se ?? 'bind', tx: u.tx, ty: u.ty, params: { variant: `${u.speciesId}:${sid}` } });
    this.bindEffect(u, sid, true);
    this.emit('drainPulse', { strength: 1 });
    const line = sceneLineFor(u.speciesId, 'bind');
    if (line) this.speak(u, line);
    recordSkillSeen(p, u.speciesId, sid);
    this.emit('log', 'boundBindSkill', { name: u.name, skill: this.skillLabel(sid, u), effect });
    this.emit('persist');
  },

  // 拘束役の吸うリズム：拘束技のリズムに、その子のチャームポイントの柔らかさを重ねる
  binderPattern(b) {
    return softRhythm(bindPatternFor(b.skillId, b.attr), getSoftness(b.unit.speciesId, b.attr, this.B, this.p), this.B);
  },

  // 絶頂中も、拘束役ごとのリズムで経験値を吸う（MP は 0 なので経験値だけ）。パルスごとにポップアップ
  climaxPulses(dtSec) {
    const bound = this.bound;
    const { B } = this;
    // 溜めのあいだは吸わない（絶頂の瞬間の溜め・最後のドレインの溜めと絞り）。弾けてから、また吸い始める
    if (this.climax.holding()) return;
    bound.elapsed = (bound.elapsed ?? 0) + dtSec;   // 絶頂中も、エスカレートは続く
    const mult = bound.climaxMult ?? B.climax.drainMultStart;
    const n = bound.binders.length;
    const speed = bound.pressing ? B.selfPress.pulseRateMul : 1;
    for (const [bi, b] of [...bound.binders].entries()) {
      const P = this.binderPattern(b);
      b.pulseTimer = (b.pulseTimer ?? 0) + dtSec * speed;
      if (b.pulseTimer < P.everySec) continue;
      // 1フレームで吸うのは1回まで（溜まりすぎたタイマーで、毎フレーム吸い続けないように）
      b.pulseTimer = Math.min(P.everySec, b.pulseTimer - P.everySec);
      const u = b.unit;
      const rate = B.bound.expDrainPerSec * mult * this.buffs.mult('drainTaken') * (bound.choiceDrainMul ?? 1)
        * (P.amountMul ?? 1) * P.everySec / n * this.charmTierDrainMul(b, this.charmTierOf(bound)) * this.wallBindMul()
        * this.bindEscalation(bound)
        * this.selfPress.drainMulFor(u) * weakShareMulFor(this.p, u.speciesId, b.attr, B)
        * lvMul(u.level, B);   // 敵のレベル
      this.drainSoft = P.soft;
      this.drainAttr = b.attr;
      const res = this.drainHeroExp(rate, { pulseSec: P.everySec });   // リズムの間隔に応じた上限
      this.drainSoft = null;
      this.drainAttr = null;
      const shownExp = this.gainDrainExperience(u, res.units * B.bound.expShareRate);
      b.pulseCount = (b.pulseCount ?? 0) + 1;
      const every = Math.max(1, Math.round(1.2 / P.everySec));
      this.bindPatternFx(b, P, b.pulseCount % every === 0);
      if (bound.pressing) this.selfPressPulseFx(b);
      this.emit('bindDrainPopup', { unit: u, exp: shownExp, mp: 0, pattern: P.id, climax: true, pressing: bound.pressing, soft: P.soft });
      this.climaxDrainHit?.(u, b.attr, res, { idx: bi });   // 2026-12-04：部位・その子ごとの、直接吸われる演出と、デバフ・能力のドレイン（combatClimaxDrain.js）
      this.spillClimaxPulse?.(u);   // まき散らしの技を受けたあと：吸われるのに合わせて、まき散らす
      this.emit('drainPulse', { strength: Math.min(1, 0.4 + P.everySec / 3) });
      if (!this.bound) return;
    }
  },

  // 全員を一度に吸う（テスト・旧来の呼び出し用）
  boundPulse(durationSec) {
    const bound = this.bound;
    if (!bound) return;
    for (const b of [...bound.binders]) this.binderPulse(b, { id: 'steady', ...BIND_PATTERNS.steady }, durationSec);
  },

  // 壁際の拘束：主人公の上下左右のうち、壁に面している方向の数。そのぶん囲める子が少ないので、吸う量が上がる
  wallBindInfo() {
    const W = this.B.bound.wall;
    const hero = this.exp.hero;
    let sides = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!this.exp.map.isWalkable(hero.tx + dx, hero.ty + dy)) sides += 1;
    }
    return { sides, mul: sides > 0 ? Math.min(W.maxMul, 1 + W.perSide * sides) : 1 };
  },

  wallBindMul() {
    return this.bound?.wall?.mul ?? 1;
  },

  announceWallBind(e) {
    const w = this.bound?.wall;
    if (!w || w.sides <= 0) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const label = w.sides >= 3 ? '行き止まり' : w.sides === 2 ? '壁の隅' : '壁際';
    this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.6 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 120, text: `${label}で、逃げ場がない……♡　吸われる量 ×${w.mul.toFixed(2)}`, color: '#ff7ac8', size: 20, life: 2.0, wobble: 0.06 });
    this.fx({ type: 'wash', delay: 0.5, color: '#ff4fa3', alpha: 0.1, mode: 'edge', life: 1.4, inSec: 0.2 });
    this.later(0.9, () => { if (this.bound) this.speak(e, pickOne(w.sides >= 2 ? WALL_CORNER_LINES : WALL_LINES)); });
    this.emit('log', 'wallBind', { label, mul: w.mul.toFixed(2) });
  },

  // 重ね責めの吸う量：同じ部位の子は強化そのまま、ほかの部位の子にも、その一部が乗る（みんなが勢いづく）
  charmTierDrainMul(b, cti) {
    if (!cti?.tier) return 1;
    const m = cti.tier.drainMul ?? 1;
    if (cti.attr === b.attr) return m;
    return 1 + (m - 1) * (this.B.charmTierOthers?.drainShare ?? 0);
  },

  // 拘束しているチャームポイントの種類（拘束役みんなのチャームポイントを合わせる）と、その強化
  // 拘束が長引くほど、吸われる量が増えていく（拘束の経過秒数から）
  bindEscalation(bound = this.bound) {
    if (!bound) return 1;
    const B0 = this.B.bound;
    return Math.min(B0.escalateMax, 1 + B0.escalatePerSec * (bound.elapsed ?? 0));
  },

  // 同じチャームポイント（拘束技の部位）で何人に拘束されているか。いちばん多い部位と、その強化
  charmTierOf(bound = this.bound) {
    if (!bound?.binders.length) return { count: 0, attr: null, tier: null };
    const counts = {};
    for (const b of bound.binders) counts[b.attr] = (counts[b.attr] ?? 0) + 1;
    let attr = null;
    let count = 0;
    for (const [a, n] of Object.entries(counts)) if (n > count) [attr, count] = [a, n];
    const tiers = this.B.charmTiers;
    const base = count >= 2 ? tiers[Math.min(count, tiers.length - 1)] ?? null : null;
    const tier = base ? { ...base, name: sameAttrTierName(attr, count), effect: SAME_ATTR_TIERS[attr]?.effect ?? '' } : null;
    return { count, attr, attrs: attr ? [attr] : [], tier };
  },

  // 重ね責めの、部位ごとの効果（パルスごと）
  sameAttrEffect(b, cti, mpAmount, durationSec) {
    const bound = this.bound;
    const E = this.B.sameAttrEffects[b.attr];
    if (!bound || !E) return;
    const L = cti.tier.level;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    bound.sameAttr = { attr: b.attr, level: L };   // 解放されたあとの効果のために覚えておく
    if (b.attr === 'bust') {
      // 沈み込むたびに甘えが溜まり、満ちると勝手に押し付けてしまう
      bound.bustSink = (bound.bustSink ?? 0) + 1;
      if (bound.bustSink >= Math.max(2, E.sinkPulses - L)) {
        bound.bustSink = 0;
        bound.forcedPressSec = E.forcePressSec * L;
        this.fx({ type: 'callout', x: hb.x, y: hy - 110, text: '（胸にうずもれて……勝手に、押し付けて……）', color: '#ff2d86', size: 20, life: 1.8 });
        this.fallSting(0.6);
      }
    } else if (b.attr === 'hip') {
      // MP ではなく、経験値を搾られる
      const res = this.drainHeroExp(this.B.bound.expDrainPerSec * durationSec * E.expSqueezePerLevel * L * 3);
      if (res.lost > 0) {
        this.gainDrainExperience(b.unit, res.units);
        this.emit('bindDrainPopup', { unit: b.unit, exp: res.lost, mp: 0, pattern: 'squeeze' });
      }
    }
  },

  // 拘束から解放された：重ね責めの余波（手・尻・足）
  sameAttrAftermath(info) {
    if (!info) return;
    const E = this.B.sameAttrEffects[info.attr];
    if (!E) return;
    const L = info.level;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    if (info.attr === 'hand') {
      this.conditions.addStatus('handLed', E.ledTurnsPerLevel * L);
      this.fx({ type: 'callout', se: 'faintNo', delay: 0.4, x: hb.x, y: hy - 90, text: '（手が……まだ、あの子たちの指を探してる）', color: '#ffb36b', size: 18, life: 2.0 });
    } else if (info.attr === 'hip') {
      this.stunTurns += E.stunPerLevel * L;
      this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 90, text: '（腰が抜けて、立てない……）', color: '#ff9fd0', size: 18, life: 2.0 });
    } else if (info.attr === 'foot') {
      this.conditions.addStatus('footTamed', E.tamedTurnsPerLevel * L);
      this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 90, text: '（足が……躾けられてしまった）', color: '#c58bff', size: 18, life: 2.0 });
    }
  },

  // 踏みしだきの躾け：歩くたびに、足がもつれて転ぶ（転ぶと吸われる）。転んだら true
  stumbleCheck() {
    if (!this.conditions.has('footTamed')) return false;
    const E = this.B.sameAttrEffects.foot;
    const lv = this.lastFootTameLevel ?? 1;
    if (Math.random() >= E.stumbleChancePerLevel * lv) return false;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const res = this.drainHeroExp(E.stumbleExpRate * lv);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: '（足がもつれて……）', color: '#c58bff', size: 20, life: 1.2 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y + 30, shapes: ['heart', 'dot'], colors: ['#c58bff', '#ff9fd0'], count: 10, speed: [40, 120], size: [4, 7], life: 0.7 });
    if (res.lost > 0) this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 30, text: `EXP -${res.lost}`, style: 'exp' });
    this.emit('anim', { unit: hero, tag: 'down', sec: 0.6 });   // 転ぶ：ひざと手をつく（2026-12-26）
    this.emit('se', { id: 'bindHeavy', gain: 0.6 });
    this.emit('log', 'stumble', { amount: res.lost });
    return true;
  },

  // 重ね責めのパルス：その部位に、拘束役の色の輪が重なって脈打つ
  sameAttrPulseFx(b, cti) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const yOf = { mouth: hy + 6, bust: hb.y - 16, hand: hb.y + 2, hip: hb.y + 14, foot: hb.y + 36 };
    const y = yOf[b.attr] ?? hb.y;
    const color = ATTRS[b.attr]?.color ?? '#ff2d86';
    this.fx({ type: 'ring', x: hb.x, y, r: 30 + 12 * cti.count, color, width: 5, alpha: 0.85, life: 0.5 });
    this.fx({ type: 'ring', delay: 0.1, x: hb.x, y, r: 50 + 14 * cti.count, color: this.theme(b.unit).main, width: 3, alpha: 0.6, life: 0.6 });
    b.soakFx = (b.soakFx ?? 0) + 1;
    if (b.soakFx % 4 === 1) this.fx({ type: 'callout', x: hb.x + (Math.random() - 0.5) * 60, y: y - 50, text: `${ATTRS[b.attr]?.label}♡×${cti.count}`, color, size: 22, life: 0.9, wobble: 0.1 });
    if (b === this.bound.binders.find((x) => x.attr === b.attr)) this.handleEvents(this.conditions.addStatus('doubleSoaked', cti.tier.soakTurns ?? 4), b.unit, null);
  },

  // 重ね責めが始まった・深くなったとき：名前を大きく出す
  updateCharmTier() {
    const bound = this.bound;
    if (!bound) return;
    const { count, tier, attrs } = this.charmTierOf(bound);
    if (count <= (bound.charmTierCount ?? 0)) {
      bound.charmTierCount = count;
      return;
    }
    bound.charmTierCount = count;
    if (!tier) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const labels = attrs.map((a) => ATTRS[a]?.label).filter(Boolean).join('・');
    const color = ATTRS[attrs[0]]?.color ?? '#ff2d86';
    this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.35, mode: 'edge', life: 1.4, inSec: 0.05 });
    this.fx({ type: 'flash', color, alpha: 0.35 });
    this.fx({ type: 'shake', power: 0.8 });
    // 名前と効果は、画面上部の紋章（src/app drawSameAttrEmblem）に出す
    // 同じ部位の子たちが、声をそろえる
    const same = bound.binders.filter((x) => x.attr === attrs[0]);
    const chorus = SAME_ATTR_TIERS[attrs[0]]?.chorus ?? [];
    const pick = chorus[Math.floor(Math.random() * chorus.length)] ?? [];
    same.slice(0, 2).forEach((x, i) => this.later(0.4 + 0.9 * i, () => { if (this.bound?.binders.includes(x) && pick[i]) this.speak(x.unit, pick[i]); }));
    this.emit('sameAttrTier', { attr: attrs[0], count: bound.charmTierCount, name: tier.name, effect: tier.effect });
    this.fx({ type: 'speedLines', x: hb.x, y: hb.y - 10, color, count: 70, alpha: 0.55 });
    this.emit('se', { id: 'conditionPermanent', delay: 0.3, gain: 0.9 });
    this.fallSting(0.7);
    this.handleEvents(this.conditions.addStatus('doubleSoaked', tier.soakTurns ?? 4), bound.binders[0].unit, null);
    this.emit('log', 'charmTier', { name: tier.name, attrs: labels, mul: tier.drainMul });
  },

  // 拘束役1人ぶんの吸収。P はリズム（bindPatterns.js）
  binderPulse(b, P, durationSec) {
    const bound = this.bound;
    if (!bound || this.hs.mp <= 0) return;
    // 焦らし：焦らし役だけが弱く吸い（寸止め）、ほかの子は嗅いで待つ。合図のあとは、そろって強く
    const edge = this.edgeDrainMul(b);
    if (edge.skip) return;
    const { B, hs } = this;
    const n = bound.binders.length;
    const softness = bindersSoftness([{ raceId: b.unit.speciesId, attr: b.attr }], B, this.p);
    const maids = bound.binders.filter((x) => ENEMIES_BY_ID[x.unit.speciesId]?.maid).length;
    const u = b.unit;
    const evolved = isEvolved(this.p, u.speciesId, b.skillId) ? B.skillEvolution.powerMul : 1;
    const cond = this.conditions.boost(u.speciesId, 'drain');
    const formation = bound.formation?.drain(b.attr) ?? 1;
    const fever = (u.bondFeverUntil ?? -1) > this.exp.turnCount ? (B.pairBond.completeFeverMul ?? 1) : 1;   // 完遂の高揚
    const bond = (u.bondPower ?? 1) * fever * ((u.bondSkillAttrs ?? []).includes(b.attr) ? (u.bondSkillMul ?? 1) : 1)
      * (b.unite ? B.unite.bindDrainMul : 1)
      * this.eco.drainMulFrom(u.speciesId)   // 貢いだ額
      * drainMulFor(this.p, u.speciesId, B)   // いいカモ・双子の共鳴・ユニーク・スキルツリー
      * this.synergyDrainMul(u)   // エリートの昂り・美食家・群れの長（combatElite.js）
      * this.linkDrainMul(u)   // 連携：まわり 8 マスの同じ系統（combatLink.js）
      * this.girlUnitMul(u)    // 踊り子の声援の舞
      * (this.shotLoveMul?.(u) ?? 1)   // 恋わずらい（2026-12-01）
      * (maids >= 2 && ENEMIES_BY_ID[u.speciesId]?.maid ? B.memory.maidChorusMul : 1);   // メイドの合唱
    const press = this.selfPress.drainMulFor(u) * weakShareMulFor(this.p, u.speciesId, b.attr, B);   // 自分から押し付けている・教え合った弱点
    const drainMul = evolved * cond * formation * bond * press;
    const resistance = this.eco.resistanceOf(b.attr);
    const resMul = resistance < 0 ? 1 - resistance / 100 : 1 - resistance / 200;   // 耐性 -100〜100（2026-12-12）：-100 で ×2・+100 で ×0.5
    // 何人がかりかの倍率は、全体で吸う量にかかる（1人あたりは人数で割る）
    const uniteMul = B.escape.uniteCoef[Math.min(n, B.escape.uniteCoef.length) - 1] / n;
    const backMul = bound.isBackBind ? B.bound.backAbsorb : 1;
    const surrenderMul = 1 + bound.surrenderRate * 0.8;
    const mul = Math.min(B.bound.absorbCap, drainMul * softness.drainMul * resMul * backMul * surrenderMul) * uniteMul;
    const touched = 1 + Math.min(B.boundTouch.stackMax, B.boundTouch.stackPer * (bound.touchCount ?? 0));   // 自分から触れた回数
    const scale = this.climax.drainScale() * touched;
    const expSoak = this.buffs.mult('drainTaken') * this.conditions.mult('drainTaken');   // 経験値にだけ掛かる倍率（我慢は、防御力 defMul）
    const choiceMul = bound.choiceDrainMul ?? 1;
    const cti = this.charmTierOf(bound);
    const ct = cti.tier && cti.attr === b.attr ? cti.tier : null;   // 同じ部位を重ねて責めている子だけ
    const surgeK = b.surgeSec > 0 ? B.boundSpecial.bindSurgeDrainMul : 1;   // 拘束技を重ねられている
    const web = webSkillMul(this.p, u.speciesId, b.skillId, B);   // スキルウェブの「◯◯の吸う量」（2026-12-31：前は、拘束の技のノードが、効いていなかった）
    const k = mul * scale * choiceMul * (P.amountMul ?? 1) * this.charmTierDrainMul(b, cti) * this.bindEscalation(bound) * lvMul(u.level, B) * surgeK * web
      * (b.taughtMul ?? 1)   // 先輩に教わった
      * this.wallBindMul()   // 壁際
      * (isCopy(u) && !u.clone ? B.gimmick.decoyBindDrain : 1)   // 分身の拘束（おひめさまの分身の強さは、自分の表 girls.princess.clone で決まる）
      * (this.girlHook('bindMul', u, b, bound) ?? 1);   // 女の子ごとのしくみ（背面ホールドの段 など）
    let amount = Math.min(hs.mp, Math.max(1, Math.round(B.bound.mpPerSec / this.tuning().bindLen * durationSec * k * softWebMul(web, B) / web * edge.mp * this.weakDrainMul(b.attr) * this.defMul({ e: u, skillId: b.skillId }))));   // 技能「吸われにくい体」・永続デバフ「◯◯に弱い」
    if (edge.floor) amount = Math.max(0, Math.min(amount, hs.mp - 1));   // 寸止め：絶頂させない
    // こぼれ拘束（2026-11-29）：果てない。我慢は少ししか削れず、最大値の mpKeep より下がらない
    //   2026-12-01：自分から離れられない（selfLocked：押し付け・あきらめ）あいだは、果てるまで続く拘束なので、残さない（前は、果てられずに永遠に続いた）
    const SB = bound.spill ? B.girls.soleImp.spill.spillBind : null;
    if (SB && !bound.selfLocked && !bound.giveUp) amount = Math.max(0, Math.min(Math.round(amount * SB.mpMul), hs.mp - Math.max(this.mpFloor() + 1, Math.ceil(hs.maxMp * SB.mpKeep))));
    amount = this.limitCap(amount);   // 限界（2026-12-01）：焦らしながら、ゆっくり削る
    hs.mp -= amount;
    this.eco.wearGear([b]);   // その部位の装備が溶かされていく
    const expMul = SKILL_DEFS[b.skillId]?.bindExpMul ?? 1;
    this.drainSoft = P.soft ?? null;
    const lv0 = hs.level;
    const res = SB ? { units: 0, lost: 0 } : this.drainHeroExp(B.bound.expDrainPerSec * durationSec * k * expSoak * expMul * edge.exp * this.tasteExpMulOf(u));   // こぼれ拘束は、経験値を吸わない（床にこぼれる）
    this.drainSoft = null;
    if (res.units > 0) this.gainDrainExperience(u, res.units);   // 育つのは、吸った経験値の分だけ（我慢は渡らない）
    if (res.lost > 0 && !P.minor) this.levelSuckFx?.(u, lv0, res.lost, { attr: b.attr, throttle: true });   // レベルを直接吸われる（2026-12-12。まとめて）
    if (!this.bound) return;   // 経験値を吸い尽くされて倒れた（拘束は終わっている）
    if (!P.minor) this.pulseAbilityDrain?.(b);   // 2026-12-11：経験値といっしょに、耐性とスキルウェブも（combatHarvest.js）
    this.bindCondGain(u, b.skillId, B.conditioning.bindGainPerSec * durationSec * (ct?.condMul ?? 1));
    if (ct?.surrenderPerSec) bound.surrenderRate = Math.min(1, bound.surrenderRate + ct.surrenderPerSec * durationSec);
    if (ct) {
      this.sameAttrPulseFx(b, cti);
      this.sameAttrEffect(b, cti, amount, durationSec);
    }
    if (!P.minor) b.pulseCount = (b.pulseCount ?? 0) + 1;
    // 遅いリズムの1回は大きく、速いリズムはときどき（演出と記録が多すぎないように）。追加の小さな吸収は控えめに
    const every = Math.max(1, Math.round(1.2 / P.everySec));
    const major = !P.minor && b.pulseCount % every === 0;
    this.bindPatternFx(b, P, major);
    if (major && P.everySec >= B.charmStrike.bindMinSec) {   // その子のチャームポイントで、直接（2026-12-02：技に合った型で、画面に押し当てる）
      const motion = bindStrikeMotion(b.skillId, { name: SKILL_STAGES[b.skillId]?.name ?? '', def: SKILL_DEFS[b.skillId] ?? {} });
      this.charmStrike(u, b.attr, { beats: 1, size: B.charmStrike.bindSize, firstBeat: 0.28, motion, press: 0.22, power: 1 });
    }
    if (bound.pressing) this.selfPressPulseFx(b);
    if (major) this.pulseDebuffShow?.(u, b);   // 吸われる瞬間に、溜まっていくデバフを出す（2026-11-30）
    if (major) {
      // 耳をふさがれている間も、拘束役の音だけは耳元ではっきり聞こえる
      this.emit('se', { id: SKILL_DEFS[b.skillId].se, tx: u.tx, ty: u.ty, behind: bound.isBackBind, clear: (bound.formation?.muffle ?? 0) > 0, params: { variant: `${u.speciesId}:${b.skillId}` } });
      this.bindEffect(u, b.skillId, true);
      if (maids >= 2 && b === bound.binders[0]) this.maidChorus(bound);
    }
    // 吸われた経験値のポップアップ：パルスごとに、すべて出す
    this.emit('bindDrainPopup', { unit: u, exp: res.lost, mp: amount, pattern: P.id, pressing: bound.pressing, soft: P.soft });
    // 記録はまとめて（3 秒ごと）
    b.logMp = (b.logMp ?? 0) + amount;
    b.logSec = (b.logSec ?? 0) + durationSec;
    // 2026-12-28：吸われているあいだ、その子の息と吸い上げが、ときどき耳元で（はじめは 6 秒ごと。長く捕まっているほど、間が短い）
    b.tuneSec = (b.tuneSec ?? 0) + durationSec;
    if (!P.minor && b.tuneSec >= Math.max(3.6, 6 - 0.4 * (b.tuneN ?? 0))) {
      b.tuneSec = 0;
      b.tuneN = (b.tuneN ?? 0) + 1;
      this.voiceCast?.(u, b.skillId, { k: Math.min(1, 0.3 + 0.15 * b.tuneN), over: { m: res.lost > 0 ? 'drain' : 'charm' }, gain: 0.62, clear: true });
    }
    if (b.logSec >= 3) {
      const skillName = DEFEAT_SKILLS[b.skillId]?.name ?? b.skillId;
      this.emit('log', 'heroDrained', { name: u.name, skill: skillName, amount: b.logMp });
      b.logMp = 0;
      b.logSec = 0;
    }
    if (hs.mp === 0) this.emit('log', 'mpEmpty', {});
    this.emit('drainPulse', { strength: Math.min(1, 0.35 + durationSec / 3) });
    if (!bound.lowMpSaid && hs.mp > 0 && hs.mp / hs.maxMp < B.boundTouch.lowMpWhisperRatio) {
      bound.lowMpSaid = true;
      this.speak(u, sceneLineFor(u.speciesId, 'lowMp'));
    }
    if (bound.blissSec > 0 && major) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: ['#ff4fa3', '#ffd6ec', '#ff9fd0'],
        count: 10, speed: [80, 200], size: [6, 11], life: 0.9, gravity: -60, glow: true });
    }
    this.emit('persist');
  },

  // 背後から：画面のふちが暗いピンクに沈み、背中側から影が覆いかぶさる。体勢を崩され、次は拘束が来やすい
  backAttackFx(e, skillId, attr) {
    const { B } = this;
    const BA = B.backAttack;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(e);
    const eb = this.body(e);
    this.fx({ type: 'wash', color: '#7a0050', alpha: 0.38, mode: 'edge', life: 1.0, inSec: 0.04 });
    this.fx({ type: 'flash', color: th.main, alpha: 0.3 });
    this.fx({ type: 'shake', power: 0.9 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 96, text: '背後から……！', color: '#ff2d86', size: 30, life: 1.4, rise: 8 });
    this.fx({ type: 'flow', from: { x: eb.x, y: eb.y - 20 }, to: { x: hb.x, y: hb.y - 20 }, shapes: ['ribbon', 'heart', 'heartLine'], colors: [th.main, '#7a0050', '#ffd6ec'], count: 18, size: [5, 10], life: 0.5, glow: true });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 10, shapes: ['heartLine', 'heart'], colors: [th.main, '#7a0050'], count: 16, r0: 90, r1: 12, turns: -1.2, life: 0.8, size: [5, 9], glow: true });
    this.emit('anim', { unit: hero, tag: 'hit' });
    this.emit('se', { id: 'backAttack', tx: e.tx, ty: e.ty });
    this.emit('log', 'backAttack', { name: e.name, skill: this.skillLabel(skillId, e) });
    this.handleEvents(this.conditions.addStatus('offBalance', BA.offBalanceTurns), e, null);
    const crit = Math.random() < BA.flashbackChance * softCrit(e.speciesId, attr, B, this.p).chanceMul && this.requestFlashback('strong', e, attr, `back:${skillId}:${this.exp.turnCount}`);
    // 体勢を崩したところへ、続けて拘束しにくる
    if (Math.random() < BA.comboBindChance) {
      const bindId = ENEMIES_BY_ID[e.speciesId]?.bindSkills?.find((id) => SKILL_DEFS[id]);
      if (bindId) e.comboNext = bindId;
    }
    const lines = BACK_LINES;
    this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pickLine(lines)); });
    return crit;
  },

  // クリティカル（フラッシュバックが出た技）：その技がぐっと深く刺さる
  criticalFx(e, skillId) {
    this.webDeed?.(e, 'crit');   // クリティカルに当たった：その子のウェブが進む
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(e);
    this.fx({ type: 'callout', se: 'critCharm', delay: 0.15, x: hb.x, y: hy - 140, text: 'クリティカル♡', color: '#ff2d86', size: 34, life: 1.6, rise: 12, wobble: 0.06 });
    this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hb.y - 10, r: 120, color: th.main, width: 8, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'burst', delay: 0.15, x: hb.x, y: hy, shapes: ['heart', 'heart', 'star'], colors: ['#ff2d86', th.main, '#ffffff'], count: 28, speed: [120, 300], size: [6, 12], life: 1.0, glow: true });
    this.fx({ type: 'speedLines', x: hb.x, y: hb.y - 10, color: th.main, count: 50, alpha: 0.5 });
    this.emit('log', 'critical', { name: e.name, skill: this.skillLabel(skillId, e) });
  },

  // 自分から押し付けている間の、パルスごとの演出：主人公から拘束役へ身体ごと押し付け、ハートがあふれる
  selfPressPulseFx(b) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const u = b.unit;
    const th = this.theme(u);
    const locked = this.bound?.selfLocked;
    this.fx({ type: 'wash', color: '#ff2d86', alpha: locked ? 0.22 : 0.15, mode: 'edge', life: 0.45, inSec: 0.03 });
    this.fx({ type: 'shake', power: locked ? 0.45 : 0.32 });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 14 }, to: { x: this.body(u).x, y: this.head(u).y + 14 }, shapes: ['heart', 'heart', 'heartLine'], colors: ['#ff2d86', th.main, '#ffd6ec'], count: locked ? 10 : 7, size: [5, 9], life: 0.5, glow: true });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 36, color: '#ff4fa3', width: 4, alpha: 0.75, life: 0.35 });
    b.pressFx = (b.pressFx ?? 0) + 1;
    if (b.pressFx % 3 === 1) {
      const words = locked ? ['むぎゅうっ♡', 'ぎゅうっ♡', 'すりすり……♡'] : ['ぎゅっ♡', 'むぎゅ……', 'ぐいっ……♡'];
      this.fx({ type: 'callout', x: hb.x + (Math.random() - 0.5) * 70, y: hy - 40, text: pickLine(words), color: '#ff2d86', size: 22, life: 0.8, wobble: 0.1 });
    }
    this.emit('se', { id: 'pafuDrain', gain: 0.6 });
    this.emit('selfPressPulse', { unit: u });
  },

  // リズムごとの演出：吸い付く・押しつぶす・なでる・ずしっとのしかかる・小刻みに震わせる
  bindPatternFx(b, P, major) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const u = b.unit;
    const th = this.theme(u);
    const ey = this.head(u).y;
    const yOf = { mouth: hy + 6, bust: hb.y - 16, hand: hb.y + 2, hip: hb.y + 14, foot: hb.y + 36 };
    const y = yOf[b.attr] ?? hb.y;
    const label = (text, size = 18) => this.fx({ type: 'callout', x: hb.x + (Math.random() - 0.5) * 60, y: y - 40, text, color: th.main, size, life: 0.9, wobble: 0.08 });
    switch (P.id) {
      case 'vacuum':
        this.fx({ type: 'flow', from: { x: hb.x, y: hy + 4 }, to: { x: this.body(u).x, y: ey + 8 }, shapes: ['heart', 'dot'], colors: [th.main, '#b85cff', '#ffd6ec'], count: 3, size: [3, 6], life: 0.45, glow: true });
        if (major) {
          this.fx({ type: 'ring', x: hb.x, y: hy + 6, r: 22, color: th.main, width: 3, alpha: 0.6, life: 0.35 });
          if (b.pulseCount % 6 === 0) label(P.label, 16);
        }
        if (b.pulseCount % 3 === 0) this.emit('se', { id: 'bindSuck', tx: u.tx, ty: u.ty, gain: 0.55 });
        break;
      case 'rhythm':
        // 電気あんま：一定間隔で小刻みに震わせる
        this.fx({ type: 'shake', power: 0.18 });
        this.fx({ type: 'burst', x: hb.x, y, shapes: ['dot', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 6, speed: [120, 220], size: [2, 4], life: 0.25 });
        this.emit('se', { id: 'bindBuzz', tx: u.tx, ty: u.ty, gain: 0.6 });
        if (b.pulseCount % 5 === 0) label(P.label, 16);
        break;
      case 'heavy':
      case 'stomp':
        this.fx({ type: 'shake', power: P.id === 'heavy' ? 0.85 : 0.6 });
        this.fx({ type: 'ring', x: hb.x, y, r: 48, squash: 0.5, color: th.main, width: 6, alpha: 0.8, life: 0.55 });
        this.fx({ type: 'burst', x: hb.x, y, shapes: ['heart', 'heart', 'heartLine'], colors: [th.main, '#b85cff', '#ffd6ec'], count: 16, speed: [80, 200], size: [6, 11], life: 0.9, glow: true });
        this.emit('se', { id: 'bindHeavy', tx: u.tx, ty: u.ty, gain: P.id === 'heavy' ? 1 : 0.8 });
        label(P.label, 24);
        break;
      case 'squeeze':
      case 'smother':
        this.fx({ type: 'ring', x: hb.x, y, r: 40, squash: 0.75, color: th.main, width: 5, alpha: 0.7, life: 0.7 });
        this.fx({ type: 'burst', x: hb.x, y, shapes: ['heart', 'bubble'], colors: [th.main, '#ffd6ec'], count: 10, speed: [40, 120], size: [5, 9], life: 1.0, gravity: -40 });
        this.emit('se', { id: 'pafuDrain', tx: u.tx, ty: u.ty, gain: 0.8 });
        label(P.label, 20);
        break;
      case 'grind':
        this.fx({ type: 'ring', x: hb.x, y, r: 30, squash: 0.5, color: th.main, width: 4, alpha: 0.6, life: 0.5 });
        this.emit('se', { id: 'rub', tx: u.tx, ty: u.ty, gain: 0.8 });
        label(P.label, 18);
        break;
      case 'stroke':
        this.fx({ type: 'flow', from: { x: hb.x - 30, y: hy }, to: { x: hb.x + 30, y: hb.y + 20 }, shapes: ['heartLine', 'dot'], colors: [th.main, '#ffd6ec'], count: 6, size: [3, 6], life: 0.5 });
        this.emit('se', { id: 'stroke', tx: u.tx, ty: u.ty, gain: 0.7 });
        if (major) label(P.label, 16);
        break;
      default:
        break;
    }
  },
};
