// File: src/battle/combatNpcAbsorb.js
// 2026-12-02：NPC（冒険者）を守る――拘束の段階・吸収・完全体。Combat に mixin で取り込む。
//   拘束の段階（npcBindPhase）：吸われた割合が phases を越えるたび、演出が一段激しくなる（冒険者がもがく・叫ぶ・吸っている子が育つ）。
//   吸収（npcAbsorbStart〜Done）：絞り切られた冒険者は、すぐには消えない。吸っていた子が absorbSec 秒かけて（リアルタイム。2026-12-13）、まるごと吸収する。
//     その子を breakHits 回叩くと止まり、冒険者は少しだけ持ち直す（まだ助けられる）。止められないと、冒険者は消え、その子は「完全体」に。
//   完全体（npcPerfect）：レベル・HP・吸う力が大きく上がり、スキルウェブに大きく点が入る。そのあとも、その子のウェブの伸びは webMul 倍。
//   感覚共有（combatSenseShare.js）とのかねあい：つながっている冒険者が吸収されるあいだ、つながりはほどけない。
//     吸収のたびに、主人公の我慢が減り・その部位に弱くなり・こぼれる。吸収しきられると、感覚ごと持っていかれる（大きく弱くなる）。
import { bindTag } from './combatShared.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { enemyLevelUp } from './enemyStats.js';
import { advRank } from '../data/adventurers.js';
import { ATTR_WEAKNESS } from '../data/weaknesses.js';
import { syncToughHp } from './combatElite.js';
import { pick } from '../core/util.js';

const NA = (c) => c.B.npcAbsorb;
const SWALLOW_COVER = 0.85;   // 丸呑みの口が、足もとまで覆いきる（秒。ui/swallowFx.js の SWALLOW.cover と同じ）
const SWALLOW_GULP = 1.0;     // ごくん

// 冒険者の声（冒険者は話す。主人公は話さない）
const PLEA = {
  man: ['くっ……離れ、ろ……！', 'だ、だれか……助けてくれ……！', '力が……抜けて、いく……', 'やめ……っ、もう、吸わないで……', 'そこの君……頼む、この子を……！'],
  girl: ['いや……っ、だれか……！', 'からだが……とけちゃう……', 'お願い、助けて……！', 'もう……だめ、かも……']
};
const COMPANION_PHASE_TEXT = ['吸われ方が、激しくなった……！', 'もう、半分も吸われた……！', 'もう、ほとんど残っていない……！', 'もう、もたない――さらわれる！'];   // 仲間（2026-12-03）
const PHASE_TEXT = ['吸われ方が、激しくなった……！', 'もう、半分も吸われた……！', '経験値が、ほとんど残っていない……！', 'もう、もたない――吸収が始まる！'];
const ABSORB_LINES = [
  'ふふ……ぜんぶ、わたしの中に溶けていくね♡',
  '見てて？ この人、まるごと、いただくから♡',
  'あと少し……もうすぐ、わたし、完全になれる♡',
  '止めないの？ ……じゃあ、遠慮なく♡',
  'この人の力、ひとつずつ、わたしの中に並べていくね♡',
  '見てるだけ？ ……ふふ、あなたの顔、この人より、とろけてる'
];
const PERFECT_LINES = [
  'はぁ……♡ これが、完全なわたし……♡ 次は、あなたの番',
  'ごちそうさま♡ ……ふふ、もう誰にも止められないよ',
  '力が、あふれてくる……♡ あなたも、こうなりたい？',
  'この人、ぜんぶ、わたしになっちゃった♡ ……ねえ、くらべてみる？'
];
const STOP_LINES = ['いったぁ……あと少しだったのに', 'もう……せっかく、とけかけてたのに♡', 'ふふ、そんなに、この人が大事？', 'じゃまするなら……代わりに、あなたが溶けてくれる？', 'ちぇっ……おいしいところだったのに♡'];
const SAVED_LINES = { man: ['た、助かった……のか……？', 'すまない……もう少しで、消えるところだった'], girl: ['……あ、れ……わたし、まだ……', 'ありがとう……こわかった……'] };

export const npcAbsorbMethods = {
  // ---- 拘束の段階 ----
  /** 吸われた割合（prog）が phases を越えたら、一段ずつ激しく（adventurerUpdate から、毎フレーム） */
  npcBindPhaseCheck(a, prog) {
    const A = NA(this);
    if (!A) return;
    const st = a.adv;
    const list = A.phases ?? [];
    while ((st.phase ?? 0) < list.length && prog >= list[st.phase ?? 0]) {
      st.phase = (st.phase ?? 0) + 1;
      this.npcBindPhase(a, st.phase);
    }
  },

  npcBindPhase(a, n) {
    const A = NA(this);
    const st = a.adv;
    const e = st.binders[0];
    if (!e) return;
    // 吸っている子が育つ（ウェブに点）
    for (const [i, b] of st.binders.entries()) this.treeGain(b, scale(A.phaseWeb, i ? this.B.adventurer.joinMul : 1), b);
    const last = n >= (A.phases?.length ?? 4);
    if (st.companion) {   // 仲間（2026-12-03）：さらわれる前ぶれ
      const t = COMPANION_PHASE_TEXT[Math.min(n, 4) - 1];
      this.emit('log', 'girlNote', { text: `${a.name}：${t}${last ? `　吸い尽くされると、${e.name}にさらわれる。${e.name}を叩けば放す` : ''}` });
      this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: 0.9, params: { k: Math.min(1, n / 4), voice: st.companion, kind: 'gasp' } });
      if (!this.exp.map.isVisible(a.tx, a.ty)) { if (last) this.emit('se', { id: 'warning', gain: 0.6 }); this.companionStealPower?.(e, a, n); return; }
      const ab = this.body(a);
      this.emit('anim', { unit: a, tag: 'hit' });
      this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 150, text: t, color: last ? '#ff2d6a' : '#ff7ab8', size: last ? 22 : 18, life: 1.8, wobble: last ? 0.08 : 0.04 });
      for (let k = 0; k < 2 + n; k++) this.fx({ type: 'ring', delay: 0.08 * k, x: ab.x, y: ab.y + 6, r: 50 + 22 * k, squash: 0.45, color: k % 2 ? '#ffffff' : '#ff7ab8', width: 4, alpha: 0.8, life: 0.55 });
      this.companionSay?.(a, 'plea');
      this.companionStealPower?.(e, a, n);   // 吸っている子が、仲間の力を奪う（2026-12-03）
      return;
    }
    this.emit('log', 'girlNote', { text: `${a.name}：${PHASE_TEXT[Math.min(n, PHASE_TEXT.length) - 1]}（${Math.round((A.phases[n - 1] ?? 1) * 100)}%）${last ? `　吸い尽くされると、${e.name}が約 ${A.absorbSec} 秒かけて吸収する。止めるには、${e.name}を ${A.breakHits} 回叩く` : ''}` });
    if (last && !this.exp.map.isVisible(a.tx, a.ty)) this.emit('se', { id: 'warning', gain: 0.5 });
    if (!this.exp.map.isVisible(a.tx, a.ty)) return;
    const th = this.theme(e);
    const ab = this.body(a);
    const hy = this.head(a).y;
    this.emit('anim', { unit: a, tag: 'hit' });
    this.fx({ type: 'callout', x: ab.x, y: hy - 150, text: PHASE_TEXT[Math.min(n, PHASE_TEXT.length) - 1], color: last ? '#ff2d6a' : th.main, size: last ? 22 : 18, life: 1.8, wobble: last ? 0.08 : 0.04 });
    for (let k = 0; k < 2 + n; k++) this.fx({ type: 'ring', delay: 0.08 * k, x: ab.x, y: ab.y + 6, r: 50 + 22 * k, squash: 0.45, color: k % 2 ? '#ffffff' : th.main, width: 4, alpha: 0.8, life: 0.55 });
    this.fx({ type: 'burst', x: ab.x, y: ab.y - 30, shapes: ['heart', 'heartLine', 'dot'], colors: [th.main, '#9fe3ff', '#ffffff'], count: 14 + 6 * n, speed: [80, 200], size: [4, 8], life: 0.8, gravity: -30, glow: true });
    for (const b of st.binders) {
      const bb = this.body(b);
      this.fx({ type: 'glyph', x: bb.x, y: bb.y + 26, style: 'heart', color: this.theme(b).main, sub: '#ffd6ec', r: 40 + 8 * n, life: 1.0, spin: 2.6 });
    }
    this.emit('se', { id: last ? 'warning' : 'drainPulse', tx: a.tx, ty: a.ty, gain: last ? 0.8 : 0.6 });
    this.speak(a, pick(PLEA[st.def.sex] ?? PLEA.man));
  },

  /** 捕まっている冒険者の、助けを呼ぶ声（adventurerUpdate の一言の番に、ときどき） */
  npcPlea(a) {
    if (a.adv?.companion) { this.companionSay?.(a, 'plea'); return; }   // 仲間（2026-12-03）
    this.speak(a, pick(PLEA[a.adv?.def?.sex] ?? PLEA.man));
  },

  // ---- 吸収 ----
  /** 吸い尽くされた（adventurerEmptied から）：吸っていた子が、吸収を始める。始めたら true */
  npcAbsorbStart(a, e) {
    const A = NA(this);
    if (!A || !e || !this.exp.units.includes(e) || e.hp <= 0) return false;
    const st = a.adv;
    st.absorb = { by: e, sec: 0, total: A.absorbSec ?? 14, tickT: A.tickSec ?? 1.4, flowT: 0, hits: 0, warned: false };   // 2026-12-13：秒で進む（npcAbsorbTick）
    st.down = 1;   // 倒れている（吸収のあいだは、数え下げない。adventurersAct）
    e.npcHold = a;
    e.npcAbsorb = a;
    this.emit('anim', { unit: e, tag: bindTag(a.tx - e.tx, a.ty - e.ty) });
    this.emit('log', 'girlNote', { text: `吸収：${e.name}が、絞り切った${a.name}を 約 ${A.absorbSec} 秒かけて吸収しはじめた。吸収しきると、${e.name}は「完全体」になる。止めるには、${e.name}を ${A.breakHits} 回叩く` });
    if (!this.exp.map.isVisible(a.tx, a.ty)) { this.emit('se', { id: 'warning', gain: 0.6 }); return true; }
    const th = this.theme(e);
    const ab = this.body(a);
    const eb = this.body(e);
    this.fx({ type: 'callout', delay: 0.4, x: ab.x, y: this.head(a).y - 120, text: `吸収が、始まった……！（あと約 ${A.absorbSec} 秒）`, color: '#ff2d6a', size: 22, life: 2.4, wobble: 0.06 });
    this.fx({ type: 'callout', delay: 0.9, x: eb.x, y: this.head(e).y - 70, text: `${A.breakHits} 回叩けば、止まる`, color: '#ffd36b', size: 16, life: 2.4 });
    this.fx({ type: 'glyph', delay: 0.3, x: ab.x, y: ab.y + 30, style: 'heart', color: '#ff2d6a', sub: th.main, r: 100, life: 2.0, spin: 1.2 });
    this.emit('se', { id: 'demonAbsorb', delay: 0.3, tx: e.tx, ty: e.ty, gain: 0.8 });
    this.later(1.2, () => { if (this.exp.units.includes(e)) this.speak(e, pick(ABSORB_LINES)); });
    return true;
  },

  /**
   * 吸収（2026-12-13：リアルタイム。adventurerUpdate から毎フレーム）：秒が進み、tickSec ごとに 1 回、育つ・こぼれる（npcAbsorbPulse）。
   *   absorbSec 秒で吸収しきると完全体。そのあいだ、冒険者から吸っている子へ、細い光が流れ続ける
   */
  npcAbsorbTick(a, dt) {
    const A = NA(this);
    const ab = a.adv?.absorb;
    if (!ab) return;
    const e = ab.by;
    if (!this.exp.units.includes(e) || e.hp <= 0 || e.npcAbsorb !== a || chebyshev(e.tx, e.ty, a.tx, a.ty) > 1) { this.npcAbsorbStop(a, 'gone'); return; }
    ab.sec += dt;
    const k = Math.min(1, ab.sec / ab.total);
    const seen = this.exp.map.isVisible(a.tx, a.ty);
    // 流れ続ける光（吸われているのが、いつでも分かるように）
    ab.flowT -= dt;
    if (seen && ab.flowT <= 0) {
      ab.flowT = 0.32 - 0.14 * k;
      const abd = this.body(a);
      this.fx({ type: 'flow', from: { x: abd.x, y: abd.y - 24 }, to: { x: this.body(e).x, y: this.head(e).y + 10 }, shapes: ['heart', 'dot'], colors: [this.theme(e).main, '#9fe3ff', '#ffffff'], count: 2 + Math.round(4 * k), size: [3, 6], life: 0.5, glow: true });
    }
    if (!ab.warned && ab.total - ab.sec <= 3) { ab.warned = true; this.emit('se', { id: 'warning', gain: 0.6 }); }
    ab.tickT -= dt;
    while (ab.tickT <= 0 && a.adv?.absorb === ab) {
      ab.tickT += A.tickSec ?? 1.4;
      ab.pulses = (ab.pulses ?? 0) + 1;
      this.npcAbsorbPulse(a, k);
    }
    if (a.adv?.absorb === ab && ab.sec >= ab.total - 1e-6) this.npcAbsorbDone(a);
  },

  /** 吸収の 1 回（tickSec ごと）：その子が育つ・冒険者からこぼれる・つながっていれば主人公にも */
  npcAbsorbPulse(a, k) {
    const A = NA(this);
    const st = a.adv;
    const ab = st.absorb;
    const e = ab.by;
    const left = Math.max(0, Math.ceil(ab.total - ab.sec));
    const rank = advRank(st.def, this.B);
    // その子が育つ：レベル・ウェブ
    enemyLevelUp(e, Math.max(1, Math.round(st.level0 * A.levelPerTurn * (rank.levelMul ?? 1))), this.B);
    this.treeGain(e, scale(A.turnWeb, rank.growMul ?? 1), e);
    // まき散らし：吸収のたびに、冒険者からこぼれる
    const linked = this.senseLinked?.() === a;
    const made = this.npcSpill?.(a, A.spillPerTurn) ?? 0;
    if (linked) this.npcAbsorbLinkTurn(a, e, k, made);
    if (this.exp.map.isVisible(a.tx, a.ty)) {
      const th = this.theme(e);
      const abd = this.body(a);
      const eb = this.body(e);
      this.fx({ type: 'beam', from: { x: abd.x, y: abd.y - 26 }, to: { x: eb.x, y: eb.y - 30 }, color: '#9fe3ff', width: 6 + 10 * k, life: 0.6 });
      this.fx({ type: 'beam', delay: 0.05, from: { x: abd.x, y: abd.y - 26 }, to: { x: eb.x, y: eb.y - 30 }, color: th.main, width: 3 + 5 * k, life: 0.7 });
      this.fx({ type: 'swirl', x: eb.x, y: eb.y - 24, shapes: ['heart', 'dot', 'star'], colors: [th.main, '#9fe3ff', '#ffffff'], count: 12 + Math.round(16 * k), r0: 70 + 30 * k, r1: 6, turns: 1.2, life: 0.8, size: [3, 7], glow: true });
      // 残りの秒は、頭上の表示（ui/npcBindView.js）と上の帯に出す（ここでは数字を出さない）
      this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
      this.emit('se', { id: 'npcGulp', tx: a.tx, ty: a.ty, gain: 0.6 + 0.5 * k, params: { attr: e.npcAttr, k } });
      if (ab.pulses % 3 === 1 && left > 0) this.speak(e, pick(ABSORB_LINES));
    }
    return true;
  },

  /** 感覚共有でつながっている冒険者が吸収されている：主人公にも伝わる */
  npcAbsorbLinkTurn(a, e, k, spilled) {
    const L = NA(this).link;
    const hero = this.exp.hero;
    const hs = this.hs;
    const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.round(hs.maxMp * L.mpRate * (0.6 + 0.8 * k) * this.defMul({ soft: true }))));
    const hb = this.body(hero);
    if (mp > 0) {
      hs.mp -= mp;
      this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 10, text: `我慢 -${mp}`, style: 'mp' });
    }
    const wid = ATTR_WEAKNESS[e.npcAttr];
    const run = this.save.currentRun;
    const Lk = run.senseLink;
    if (wid && Lk) {
      Lk.absorbCarry = (Lk.absorbCarry ?? 0) + L.weakPct;
      const n = Math.floor(Lk.absorbCarry);
      if (n > 0) { Lk.absorbCarry -= n; this.gainWeakness(wid, n); }
    }
    if (L.heroSpill && spilled) this.spillFrom?.(null, L.heroSpill, { label: '感覚共有……いっしょに、吸われていく', log: `感覚共有：${a.name}が吸収されるのといっしょに、主人公からも経験値がこぼれた` });
    const side = a.tx < hero.tx ? 'L' : 'R';
    this.emit('se', { id: 'npcSuck', ear: side, gain: 0.5 + 0.4 * k, params: { attr: e.npcAttr, k } });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 24 }, to: { x: this.body(e).x, y: this.body(e).y - 30 }, shapes: ['heart', 'dot'], colors: [this.theme(e).main, '#ffffff'], count: 6 + Math.round(8 * k), size: [3, 6], life: 0.7, glow: true });
  },

  /** 吸収を叩いた（onEnemyDamaged から）：breakHits 回で止まる */
  npcAbsorbDamaged(e) {
    const a = e?.npcAbsorb;
    if (!a || !a.adv?.absorb || a.adv.absorb.by !== e) return;
    const A = NA(this);
    const ab = a.adv.absorb;
    ab.hits += 1;
    const left = A.breakHits - ab.hits;
    if (left <= 0) { this.npcAbsorbStop(a, 'hit'); return; }
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 64, text: `吸収を止めるまで あと ${left} 回！`, color: '#ffd36b', size: 18, life: 1.3, rise: 10 });
    this.fx({ type: 'ring', x: b.x, y: b.y + 20, r: 50, squash: 0.45, color: '#ffd36b', width: 4, alpha: 0.9, life: 0.45 });
  },

  /** 吸収が止まった。why：hit（主人公が止めた）・gone（その子がいない・離れた）。冒険者は少し持ち直す（まだ助けられる） */
  npcAbsorbStop(a, why) {
    const A = NA(this);
    const st = a.adv;
    const e = st.absorb?.by;
    st.absorb = null;
    st.down = 0;
    st.phase = Math.max(0, (A.phases?.length ?? 4) - 2);
    const R = this.B.adventurer;
    const drainSec = Math.max(1, st.drainSec ?? 50);
    st.elapsed = drainSec * Math.pow(1 - A.rescueVigor, 1 / (R.escalatePow ?? 1));
    st.vigor = A.rescueVigor;
    st.shownLevel = this.adventurerLevel(a);
    st.stun = Math.max(st.stun ?? 0, A.stunAfterStop ?? 1);
    st.danger = true;
    st.safe = 0;
    if (e) {
      if (e.npcHold === a) e.npcHold = null;
      if (e.npcAbsorb === a) e.npcAbsorb = null;
      if (this.exp.units.includes(e)) {
        this.emit('anim', { unit: e, tag: 'stop' });
        if (why === 'hit') {
          e.stunTurns = Math.max(e.stunTurns ?? 0, A.stunGirl ?? 1);
          this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, pick(STOP_LINES)); });
        }
      }
    }
    this.emit('anim', { unit: a, tag: 'hit' });
    this.emit('log', 'girlNote', { text: why === 'hit' ? `吸収を止めた！ ${a.name}は、まだ消えていない（少しだけ持ち直した。そばで守れば、助けられる）` : `吸収が途切れた。${a.name}は、少しだけ持ち直した` });
    if (!this.exp.map.isVisible(a.tx, a.ty)) return;
    const b = this.body(a);
    this.fx({ type: 'callout', x: b.x, y: this.head(a).y - 110, text: why === 'hit' ? '吸収を、止めた！' : '吸収が、途切れた', color: '#9fe3ff', size: 24, life: 2.0 });
    this.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['star', 'dot'], colors: ['#9fe3ff', '#ffffff', '#ffd36b'], count: 20, speed: [60, 180], size: [3, 7], life: 0.9, glow: true });
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.1 * k, x: b.x, y: b.y + 6, r: 40 + 30 * k, squash: 0.45, color: '#9fe3ff', width: 4, alpha: 0.85, life: 0.5 });
    this.emit('se', { id: 'buffGain', gain: 0.8 });
    this.later(0.7, () => { if (this.exp.units.includes(a)) this.speak(a, pick(SAVED_LINES[st.def.sex] ?? SAVED_LINES.man)); });
  },

  /** 吸収しきった：冒険者は消え、その子は完全体に */
  npcAbsorbDone(a) {
    const st = a.adv;
    const e = st.absorb?.by;
    st.absorb = null;
    const { tx, ty } = a;
    const ab = this.body(a);
    const linked = this.save.currentRun.senseLink?.advId === a.id;
    if (linked) this.npcAbsorbLinkFinal(a, e);
    if (e) {
      e.npcHold = null;
      e.npcAbsorb = null;
      this.adventurerAbsorb(e, a);   // その冒険者に応じた能力
      this.npcPerfect(e, a);
    }
    this.emit('log', 'girlNote', { text: `${a.name}は、${e?.name ?? '女の子'}に吸収されて、消えてしまった……` });
    this.runStats().npcAbsorbed = (this.runStats().npcAbsorbed ?? 0) + 1;
    // 2026-12-17：丸呑み（ui/swallowFx.js）：頭の上の魔法陣から触手が下りて、上から覆いかぶさり、ごくん。
    //   冒険者は、口が足もとまで覆いきったところで消す（それまでは、口に入った所から隠れていく）
    const seen = this.exp.map.isVisible(tx, ty);
    const gone = () => {
      if (this.exp.units.includes(a)) this.exp.removeUnit(a);
      this.exp.refresh?.();
      this.emit('persist');
    };
    if (seen) {
      const fy = this.feetY(a);
      const hy = this.head(a).y;
      const color = e ? this.theme(e).main : '#ff6fb8';
      this.fx({ type: 'swallow', x: this.feetAt(a).x, y: fy,   // 2026-12-21：横の位置も、足もとの点で（腰の高さの点 ab.x は、遠近で、画面の端ほど外へずれる。触手が、冒険者の横に下りていた）
        h: Math.max(60, fy - hy + 22), color });
      this.emit('se', { id: 'tentacleOut', delay: 0.15, gain: 0.8 });
      this.emit('se', { id: 'tentacleGupo', delay: SWALLOW_COVER, gain: 0.9 });
      this.emit('se', { id: 'npcGulp', delay: SWALLOW_GULP, tx, ty, gain: 1.0, params: { attr: e?.npcAttr, k: 1 } });
      this.fx({ type: 'onoma', delay: SWALLOW_COVER, x: ab.x + 34, y: hy - 30, text: 'ぐぽっ♡', size: 24 });
      this.fx({ type: 'onoma', delay: SWALLOW_GULP + 0.05, x: ab.x - 30, y: hy - 70, text: 'ごくんっ♡', size: 28, strong: true });
      this.fx({ type: 'burst', delay: SWALLOW_GULP, x: ab.x, y: ab.y - 20, shapes: ['heart', 'dot', 'bubble'], colors: ['#ff9fd0', '#ffffff', '#9fe3ff'], count: 18, speed: [40, 140], size: [3, 7], life: 0.9, gravity: -60, glow: true });
      this.later(SWALLOW_COVER, gone);
    } else gone();
  },

  /** つながっていた冒険者が吸収しきられた：感覚ごと持っていかれる */
  npcAbsorbLinkFinal(a, e) {
    const L = NA(this).link;
    const hs = this.hs;
    const hero = this.exp.hero;
    const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.round(hs.maxMp * L.finalMpRate * this.defMul({ soft: true }))));
    if (mp > 0) hs.mp -= mp;
    const wid = ATTR_WEAKNESS[e?.npcAttr];
    if (wid) this.gainWeakness(wid, L.finalWeak);
    if (L.finalEar > 0) this.gainWeakness('ear', L.finalEar);
    if (L.finalSpill) this.spillFrom?.(null, L.finalSpill, { label: '感覚ごと、吸い込まれた……', log: `感覚共有：${a.name}といっしょに、主人公の感覚まで吸い込まれた（経験値が ${L.finalSpill} つぶんこぼれた）` });
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: '感覚ごと、吸い込まれた……♡', color: '#ff2d6a', size: 22, life: 2.2, wobble: 0.08 });
    if (mp > 0) this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(hero).y - 20, text: `我慢 -${mp}`, style: 'mp', big: true });
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.22, mode: 'edge', life: 1.2, inSec: 0.08 });
    this.emit('se', { id: 'senseBreak', gain: 0.9 });
    this.save.currentRun.senseLink = null;
    this.emit('log', 'girlNote', { text: `感覚共有：${a.name}が吸収されて、つながりが途切れた。感覚ごと持っていかれて、我慢が ${mp} 減り${wid ? `、その部位に ${L.finalWeak}% 弱くなった` : ''}` });
  },

  /** 完全体になる（冒険者を吸収しきった子） */
  npcPerfect(e, a) {
    const P = NA(this).perfect;
    const rank = advRank(a.adv.def, this.B);
    const first = !e.perfect;
    e.perfect = true;
    e.perfectFrom = [...(e.perfectFrom ?? []), a.name];
    enemyLevelUp(e, Math.max(1, Math.round(e.level * (P.levelMul - 1))), this.B);
    e.maxHp = Math.round(e.maxHp * P.hpMul);
    e.hp = e.maxHp;
    e.bondPower = (e.bondPower ?? 1) * P.powerMul;
    e.bondSkillMul = Math.max(e.bondSkillMul ?? 1, P.skillMul);
    e.bondSkillAttrs = [...new Set([...(e.bondSkillAttrs ?? []), e.npcAttr ?? this.attrOf(e.speciesId)])];
    syncToughHp(this, e);
    // スキルウェブ：大きく進む（完全体の子は、このあとも webMul 倍で伸びる：combatTree.treeGain）
    const pts = scale(P.web, (rank.growMul ?? 1) * (first ? 1 : P.againMul));
    const web0 = this.webNow(e.speciesId);
    e.perfectWebBusy = true;   // この一回は、webMul を掛けない
    this.treeGain(e, pts, e);
    e.perfectWebBusy = false;
    this.emit('log', 'girlNote', { text: `${e.name}は、${a.name}を吸収して「完全体」になった（HP・吸う力が大きく上がり、${this.webWord(e.speciesId, web0) || 'ウェブ'}と、大きく進んだ。このあとも、ウェブの伸びが ${P.webMul} 倍）` });
    if (!this.exp.map.isVisible(e.tx, e.ty)) { this.emit('se', { id: 'webCore', gain: 0.6 }); return; }
    const th = this.theme(e);
    const b = this.body(e);
    const h = this.head(e).y;
    this.fx({ type: 'swirl', x: b.x, y: b.y - 24, shapes: ['heart', 'star', 'heartLine'], colors: [th.main, '#ffd36b', '#ffffff'], count: 40, r0: 140, r1: 8, turns: 2, life: 1.2, size: [4, 10], glow: true });
    this.fx({ type: 'glyph', delay: 0.4, x: b.x, y: b.y + 30, style: 'heart', color: '#ffd36b', sub: th.main, r: 110, life: 2.2, spin: 2 });
    for (let k = 0; k < 4; k++) this.fx({ type: 'ring', delay: 0.5 + 0.12 * k, x: b.x, y: b.y + 20, r: 60 + 35 * k, squash: 0.45, color: k % 2 ? '#ffd36b' : th.main, width: 5, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'callout', delay: 0.7, x: b.x, y: h - 90, text: '完全体――♡', color: '#ffd36b', size: 34, life: 2.6, wobble: 0.1 });
    this.fx({ type: 'callout', delay: 1.2, x: b.x, y: h - 56, text: this.webWord(e.speciesId, web0) || '大きく、強くなった', color: '#ffd6ec', size: 16, life: 2.4 });
    this.fx({ type: 'burst', delay: 0.7, x: b.x, y: h, shapes: ['heart', 'star'], colors: [th.main, '#ffd36b', '#ffffff'], count: 36, speed: [80, 260], size: [5, 11], life: 1.3, gravity: -40, glow: true });
    this.fx({ type: 'wash', delay: 0.6, color: '#ffd36b', alpha: 0.18, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.emit('anim', { unit: e, tag: 'skill_sexyPose', delay: 0.6 });
    this.emit('se', { id: 'ultimateBoom', delay: 0.6, tx: e.tx, ty: e.ty, gain: 0.8 });
    this.emit('se', { id: 'enemyGrow', delay: 0.9, tx: e.tx, ty: e.ty, gain: 0.9 });
    this.later(1.6, () => { if (this.exp.units.includes(e)) this.speak(e, pick(PERFECT_LINES)); });
  },

  /** 完全体の子のウェブの伸び（combatTree.treeGain から） */
  perfectWebMul(who) {
    return who && typeof who === 'object' && who.perfect && !who.perfectWebBusy ? (NA(this)?.perfect?.webMul ?? 1) : 1;
  }
};

function scale(pts, mul) {
  const out = {};
  for (const [k, v] of Object.entries(pts ?? {})) out[k] = v * mul;
  return out;
}
