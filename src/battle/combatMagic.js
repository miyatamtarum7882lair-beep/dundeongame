// File: src/battle/combatMagic.js
// Combat のメソッド群：女の子の魔法（2026-12-02。数値は balance.magic）。どれも予告してから（強い技は、はっきり見せる）
//   身代わり人形（doll）：主人公そっくりの人形を作って、床に置く。人形があるあいだ、術者はどこからでも人形を撫でて、主人公を感じさせる
//     （毎ターン我慢・限界ではこぼれ）。人形に体当たりで壊せる（hp 回）。術者を倒しても崩れる。maxTurns で消える
//   ちいさくなあれ（shrink）：遠くから、縮める魔法の玉（弾。落ちる先に印。よけられる）。当たると shrinkTurns ターン小さくなる
//   堕落の儀式（ritual）：その場で魔法陣を描き、chantTurns ターン詠唱する（動かない）。叩くと途切れる。完成すると、永続デバフが大きく刻まれる
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { ATTR_WEAKNESS } from '../data/weaknesses.js';

const M = (c) => c.B.magic ?? {};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const has = (list, e) => Boolean(list?.includes(e?.speciesId));
const LINES = {
  dollCast: ['あなたの人形、作ってあげる♡', 'ほら……そっくりでしょ？', 'この子を撫でたら、あなたも感じるのよ♡', 'はい、もうひとりのあなた。……大事にしてあげる', '髪も顔も、そっくり。ほら、もう離れてても平気'],
  dollStroke: ['よしよし♡ ……遠くても、感じてる？', 'ほら、人形のここ……撫でちゃう♡', 'どこにいても、わたしの手の中♡', '人形のほっぺ、つんつん。……今、びくってしたでしょ', '逃げても無駄だよ？ この子は、ここにいるもん', 'ふふ、人形のほうが素直だね'],
  dollBroken: ['あっ……わたしの人形が……', 'ひどーい、せっかく作ったのに♡', '自分を壊すなんて……そんなに感じたくなかった？', 'もう……もう一回、作っちゃおうかな', '体当たりで壊すなんて、乱暴なんだから'],
  shrink: ['ちいさくなあれ♡', 'はい、ちっちゃくなーれ♡', 'もっと、かわいくしてあげる♡', 'ほら、当たったら小さくなっちゃうよ？', 'よけないの？ じゃあ、ちっちゃくしちゃう'],
  ritualStart: ['……堕落の儀式を、はじめます', 'じっとしてて。……すぐ、終わるから', 'この陣が光りきったら……もう、戻れないわ', '止めたいなら、叩きにおいで？ ……できるなら', '見てるだけ？ ふふ、それも答えだよね'],
  ritualBroken: ['きゃっ……儀式が……！', 'じゃましないでよ……！', 'あと少しだったのに……っ', '叩くなんて、ひどい……せっかくの陣が', 'ちぇ、ちゃんと止めに来たんだ'],
  ritualDone: ['完成♡ ……もう、ずっと、そのままよ', 'ふふ……刻まれちゃったね♡', '見てるだけだったね？ ほんとは、刻まれたかったんでしょ', 'これでもう、前より負けやすい体だね', 'その印、消えないよ？ ずっと、ね']
};

export const magicMethods = {
  // ================= 予告（tacticIntent から） =================
  magicIntent(e, dist) {
    const C = M(this);
    const turn = this.exp.turnCount ?? 0;
    // 魔女と魔法使いちゃん（2026-12-03。combatCompanion.js）：共鳴している・術式を覚えた魔女は、魔法の間が短く、よく唱え、遠くまで届く。覚えた魔女は、どの魔法も使える
    const wb = this.witchMagicBoost?.(e) ?? { chance: 1, range: 0, cdSkip: 0 };
    if ((e.magicCd ?? -1) > turn && Math.random() < wb.cdSkip) e.magicCd = turn;
    const learned = Boolean(e.mageLearned);
    if ((e.magicCd ?? -1) > turn) return null;
    const sees = this.exp.map.isVisible?.(e.tx, e.ty);
    if (!sees) return null;
    const run = this.save.currentRun;
    // 堕落の儀式
    const R = C.ritual ?? {};
    if ((has(R.species, e) || learned) && dist >= 2 && dist <= (R.range ?? 7) + wb.range && !this.exp.units.some((u) => u.ritual || u.tactic?.kind === 'ritual') && Math.random() < (R.chance ?? 0.15) * wb.chance) {
      e.tactic = { kind: 'ritual' };
      const b = this.body(e);
      this.fx({ type: 'glyph', x: b.x, y: b.y + 40, style: 'star', color: '#c2006b', sub: '#ffd36b', r: 80, life: 1.6, spin: 1 });
      this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 52, text: '「堕落の儀式」を、はじめようとしている', color: '#ff4fa3', size: 18, life: 1.8, rise: 6 });
      this.emit('se', { id: 'chargeRise', tx: e.tx, ty: e.ty, gain: 0.7, params: { sec: 1 } });
      return { kind: 'ritual', sub: `次の番から ${R.chantTurns ?? 5} ターン詠唱して、完成すると永続デバフが大きく刻まれる（叩くと途切れる）` };
    }
    // 身代わり人形
    const D = C.doll ?? {};
    if ((has(D.species, e) || learned) && dist <= (D.range ?? 5) + wb.range && !this.dollUnit() && Math.random() < (D.chance ?? 0.2) * wb.chance) {
      e.tactic = { kind: 'doll' };
      const b = this.body(e);
      this.fx({ type: 'glyph', x: b.x, y: b.y + 40, style: 'heart', color: '#b46bff', sub: '#ffd6ec', r: 60, life: 1.6, spin: 2 });
      this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 52, text: '「身代わり人形」詠唱中', color: '#b46bff', size: 18, life: 1.8, rise: 6 });
      this.emit('se', { id: 'chargeRise', tx: e.tx, ty: e.ty, gain: 0.6, params: { sec: 1 } });
      return { kind: 'doll', sub: '次の番、主人公そっくりの人形を作られる（人形を撫でられると、どこにいても感じる。人形に体当たりで壊せる）' };
    }
    // ちいさくなあれ
    const S = C.shrink ?? {};
    if ((has(S.species, e) || learned) && dist >= 2 && dist <= (S.range ?? 6) + wb.range && (run.shrinkUntil ?? -1) < turn && Math.random() < (S.chance ?? 0.25) * wb.chance) {
      const hero = this.exp.hero;
      e.tactic = { kind: 'shrinkOrb', to: { x: hero.tx, y: hero.ty } };
      const b = this.body(e);
      const T = this.B.tile.size;
      this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 52, text: '「ちいさくなあれ」詠唱中', color: '#ffb36b', size: 18, life: 1.8, rise: 6 });
      this.fx({ type: 'tileMark', ...this.spot(hero.tx, hero.ty), color: '#ffb36b', life: 1.6 });
      this.emit('se', { id: 'chargeRise', tx: e.tx, ty: e.ty, gain: 0.5, params: { sec: 0.8 } });
      return { kind: 'shrinkOrb', sub: '次の番、縮める魔法の玉が飛んでくる（印のマスから動けば、よけられる）' };
    }
    return null;
  },

  // ================= 実行（tacticAct から） =================
  magicAct(e, tac, dist) {
    const C = M(this);
    const turn = this.exp.turnCount ?? 0;
    if (tac.kind === 'doll') {
      e.magicCd = turn + (C.doll?.cdTurns ?? 14);
      this.dollMake(e);
      this.actedThisTurn = true;
      return null;
    }
    if (tac.kind === 'shrinkOrb') {
      e.magicCd = turn + (C.shrink?.cdTurns ?? 10);
      this.shrinkFire(e, tac.to);
      this.actedThisTurn = true;
      return null;
    }
    if (tac.kind === 'ritual') {
      if (!e.ritual) this.ritualStart(e);
      else this.ritualTick(e);
      this.actedThisTurn = true;
      return null;
    }
    return null;
  },

  // ================= 身代わり人形 =================
  dollUnit() {
    return this.exp.units.find((u) => u.kind === 'prop' && u.prop?.doll && u.prop.hp > 0) ?? null;
  },

  dollMake(e) {
    const D = M(this).doll ?? {};
    const ex = this.exp;
    const spot = this.freeTilesAround?.(e.tx, e.ty, 1, 2, true)?.[0];
    if (!spot) return false;
    const u = ex.spawn({ kind: 'prop', speciesId: 'heroDoll', name: '身代わり人形', spriteId: null, color: '#b46bff' }, spot.x, spot.y);
    u.prop = { kind: 'heroDoll', doll: true, by: e.id, hp: D.hp ?? 2, until: (ex.turnCount ?? 0) + (D.maxTurns ?? 20), t: 0 };
    const T = this.B.tile.size;
    const eb = this.body(e);
    const p = this.spot(spot.x, spot.y);
    this.fx({ type: 'flow', from: { x: eb.x, y: eb.y - 30 }, to: p, shapes: ['heart', 'star'], colors: ['#b46bff', '#ffd6ec', '#ffffff'], count: 16, size: [3, 7], life: 0.6, arc: 30, glow: true });
    this.fx({ type: 'burst', delay: 0.4, x: p.x, y: p.y - 20, shapes: ['heart', 'star'], colors: ['#b46bff', '#ffffff'], count: 20, speed: [40, 120], size: [4, 8], life: 0.8, glow: true });
    const hero = ex.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 130, text: '自分そっくりの人形を、作られた……', color: '#b46bff', size: 24, life: 2.4, wobble: 0.05 });
    this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: this.head(hero).y - 98, text: '人形を撫でられるたび、どこにいても感じてしまう（人形に体当たりで壊せる）', color: '#ffd6ec', size: 15, life: 2.8 });
    this.emit('se', { id: 'slimePlant', gain: 0.7 });
    this.emit('log', 'girlNote', { text: `${e.name}に、身代わり人形を作られた。人形を撫でられるたび、どこにいても我慢が削れる（人形に ${D.hp ?? 2} 回体当たりするか、${e.name}を倒すと止まる）` });
    this.later(0.5, () => { if (ex.units.includes(e)) this.speak(e, pick(LINES.dollCast)); });
    ex.refresh?.();
    return true;
  },

  /** 毎ターン（planIntents から）：術者が人形を撫でる */
  dollTurn() {
    const d = this.dollUnit();
    if (!d) return;
    const ex = this.exp;
    const P = d.prop;
    const D = M(this).doll ?? {};
    const by = ex.units.find((u) => u.id === P.by && u.hp > 0);
    if (!by || (ex.turnCount ?? 0) >= P.until) { this.dollBreak(d, by ? 'time' : 'caster'); return; }
    if (this.bound || this.solo || this.defeated) return;
    this.gimmickDrain(by, D.mpRate ?? 0.03, 'all', '身代わり人形を撫でられて', { noFinish: true, quiet: true });
    if (this.limitOn?.() || Math.random() < (D.spillChance ?? 0.2)) this.spillFrom?.(by, 1, { near: true, noCallout: true, quiet: true, label: '人形を撫でられて……こぼれた' });
    const hero = ex.hero;
    const hb = this.body(hero);
    const spots = [[0, -60], [-14, -40], [12, -30], [0, -20]];
    const [ox, oy] = pick(spots);
    this.fx({ type: 'burst', x: hb.x + ox, y: hb.y + oy, shapes: ['heart', 'heartLine'], colors: ['#b46bff', '#ffd6ec'], count: 8, speed: [10, 50], size: [3, 7], life: 0.7, gravity: -30, glow: true });
    this.fx({ type: 'callout', x: hb.x + 40, y: this.head(hero).y - 30, text: '（人形を、撫でられている……）', color: '#d9b0ff', size: 13, life: 1.0, rise: 8 });
    const T = this.B.tile.size;
    if (ex.map.isVisible?.(d.tx, d.ty)) this.fx({ type: 'burst', ...this.spot(d.tx, d.ty, 30), shapes: ['heart'], colors: ['#b46bff', '#ffffff'], count: 5, speed: [10, 40], size: [3, 6], life: 0.6, gravity: -20 });
    this.emit('se', { id: 'kissLayer', gain: 0.35 });
    if (Math.random() < 0.2 && ex.map.isVisible?.(by.tx, by.ty)) this.speak(by, pick(LINES.dollStroke));
  },

  /** 人形に体当たり（exploration.doMove から） */
  hitDoll(d) {
    d.prop.hp -= 1;
    const T = this.B.tile.size;
    const p = this.spot(d.tx, d.ty, 20);
    this.fx({ type: 'burst', x: p.x, y: p.y, shapes: ['dot', 'heart'], colors: ['#d9b0ff', '#ffffff'], count: 12, speed: [50, 140], size: [3, 6], life: 0.6, gravity: 260 });
    this.emit('se', { id: 'statueCrack', tx: d.tx, ty: d.ty, gain: 0.8 });
    if (d.prop.hp > 0) {
      this.fx({ type: 'callout', x: p.x, y: p.y - 40, text: `人形がほつれた（あと ${d.prop.hp}）`, color: '#d9b0ff', size: 15, life: 1.2 });
      return;
    }
    this.dollBreak(d, 'hit');
  },

  dollBreak(d, why) {
    const ex = this.exp;
    ex.units = ex.units.filter((u) => u !== d);
    d.prop.hp = 0;
    const T = this.B.tile.size;
    const p = this.spot(d.tx, d.ty, 20);
    this.fx({ type: 'burst', x: p.x, y: p.y, shapes: ['heart', 'dot', 'star'], colors: ['#b46bff', '#ffffff', '#ffd6ec'], count: 26, speed: [60, 200], size: [3, 8], life: 1.0, gravity: 220 });
    this.fx({ type: 'callout', x: p.x, y: p.y - 50, text: why === 'hit' ? '身代わり人形を、壊した' : why === 'caster' ? '身代わり人形が、崩れた（術者がいない）' : '身代わり人形の魔法が、とけた', color: '#9fe3ff', size: 18, life: 1.6 });
    if (why !== 'hit') this.emit('se', { id: 'bubblePop', tx: d.tx, ty: d.ty, gain: 0.8 });   // 2026-12-11：SE（前は無音）（壊したときは statueCrack が鳴る）
    this.emit('log', 'girlNote', { text: '身代わり人形が、なくなった（もう撫でられない）' });
    const by = ex.units.find((u) => u.id === d.prop.by && u.hp > 0);
    if (by && why === 'hit') this.later(0.3, () => { if (ex.units.includes(by)) this.speak(by, pick(LINES.dollBroken)); });
    ex.refresh?.();
  },

  // ================= ちいさくなあれ（遠隔） =================
  shrinkFire(e, to) {
    const S = M(this).shrink ?? {};
    const t = to ?? { x: this.exp.hero.tx, y: this.exp.hero.ty };
    const dist = Math.max(1, Math.hypot(t.x - e.tx, t.y - e.ty));
    (this.exp.shots ??= []).push({ owner: e.id, sp: 'shrinkOrb', fx: e.tx, fy: e.ty, tx: t.x, ty: t.y, t: 0, dur: dist / (S.speed ?? 4), power: 1, grow: 0, style: null, size: 1.2, area: 0, streakK: 0, src: { x: e.tx, y: e.ty } });
    this.speak(e, pick(LINES.shrink));
    this.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 0.8 });
  },

  /** 当たった（combatShots.shotHit から） */
  shrinkOrbHit(e) {
    const S = M(this).shrink ?? {};
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, turn + (S.shrinkTurns ?? 5));
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: `ちいさくされた……（${S.shrinkTurns ?? 5} ターン）`, color: '#ffb36b', size: 22, life: 2.0, wobble: 0.08 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['star', 'heart', 'dot'], colors: ['#ffb36b', '#ffd6ec', '#ffffff'], count: 24, r0: 90, r1: 6, turns: 1.2, life: 0.9, size: [3, 7], glow: true });
    this.emit('log', 'girlNote', { text: `${e?.name ?? '女の子'}の「ちいさくなあれ」が当たって、小さくされた（${S.shrinkTurns ?? 5} ターン。小さいあいだは、吸われやすい）` });
    // ミルクのお姉さん（2026-12-02）：遠くからの玉でも、彼女自身の「ちいさくなあれ」と同じく、バブ度がたまる
    if (e?.speciesId === 'milkMama' && this.exp.units.includes(e)) this.girlHook?.('skillHit', e, { skillId: 'mmShrink' });
  },

  // ================= 堕落の儀式 =================
  ritualStart(e) {
    const R = M(this).ritual ?? {};
    e.ritual = { left: R.chantTurns ?? 5, total: R.chantTurns ?? 5 };
    e.tactic = { kind: 'ritual' };
    const b = this.body(e);
    this.fx({ type: 'glyph', x: b.x, y: b.y + 40, style: 'star', color: '#c2006b', sub: '#ffd36b', r: 110, life: 2.4, spin: 1 });
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 60, text: `堕落の儀式（あと ${e.ritual.left} ターン。叩けば途切れる）`, color: '#ff4fa3', size: 20, life: 2.4, wobble: 0.05 });
    this.emit('se', { id: 'sigAwake', tx: e.tx, ty: e.ty, gain: 0.9 });
    this.emit('log', 'girlNote', { text: `${e.name}が、堕落の儀式をはじめた。${e.ritual.left} ターン詠唱すると、永続デバフが大きく刻まれる（叩けば途切れる）` });
    this.speak(e, pick(LINES.ritualStart));
  },

  ritualTick(e) {
    const r = e.ritual;
    r.left -= 1;
    const b = this.body(e);
    const k = 1 - r.left / r.total;
    this.fx({ type: 'glyph', x: b.x, y: b.y + 40, style: 'star', color: '#c2006b', sub: '#ffd36b', r: 110 + 40 * k, life: 1.4, spin: 1 + 2 * k });
    this.fx({ type: 'ring', x: b.x, y: b.y + 40, r: 120 + 50 * k, squash: 0.45, color: '#ff4fa3', width: 3 + 3 * k, alpha: 0.6 + 0.3 * k, life: 1.0 });
    if (r.left > 0) {
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 60, text: `堕落の儀式　あと ${r.left}`, color: r.left <= 1 ? '#ff2d6a' : '#ff4fa3', size: r.left <= 1 ? 24 : 19, life: 1.4, wobble: 0.05 });
      this.emit('se', { id: 'chargeRise', tx: e.tx, ty: e.ty, gain: 0.5 + 0.1 * k, params: { sec: 0.8 } });
      return;
    }
    this.ritualDone(e);
  },

  ritualDone(e) {
    const R = M(this).ritual ?? {};
    e.ritual = null;
    e.tactic = null;
    e.magicCd = (this.exp.turnCount ?? 0) + (R.cdTurns ?? 30);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const attr = ENEMIES_BY_ID[e.speciesId]?.attr;
    const weak = ATTR_WEAKNESS[attr] ?? 'mouth';
    this.fx({ type: 'wash', color: '#5a0f3f', alpha: 0.45, mode: 'full', life: 2.2, inSec: 0.2 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['star', 'heart', 'heartLine'], colors: ['#c2006b', '#ffd36b', '#ff9fd0'], count: 48, r0: 260, r1: 8, turns: 1.6, life: 1.6, size: [5, 11], glow: true });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 150, text: '堕落の儀式が、完成した……', color: '#ff2d6a', size: 28, life: 2.8, wobble: 0.06 });
    this.emit('se', { id: 'debuffDeepen', gain: 1.2 });
    this.later(0.6, () => { this.gainWeakness?.(weak, R.weakPct ?? 5, { delay: 0.2 }); });
    if ((R.allPct ?? 0) > 0) this.later(1.0, () => { this.gainWeakness?.('crowd', R.allPct, { delay: 0.2 }); });
    this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pick(LINES.ritualDone)); });
    this.emit('log', 'girlNote', { text: `${e.name}の堕落の儀式が完成した（永続デバフが大きく刻まれた）` });
  },

  /** 叩かれた（onEnemyDamaged から）：儀式が途切れる */
  ritualDamaged(e) {
    if (!e?.ritual) return;
    const R = M(this).ritual ?? {};
    e.ritual = null;
    e.tactic = null;
    e.magicCd = (this.exp.turnCount ?? 0) + Math.round((R.cdTurns ?? 30) / 2);
    const b = this.body(e);
    this.fx({ type: 'burst', x: b.x, y: b.y + 30, shapes: ['star', 'dot'], colors: ['#ffd36b', '#ffffff'], count: 24, speed: [80, 220], size: [3, 7], life: 0.8 });
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 60, text: '堕落の儀式が、途切れた', color: '#9fe3ff', size: 20, life: 1.6 });
    this.emit('se', { id: 'cageOpen', tx: e.tx, ty: e.ty, gain: 0.8 });
    this.emit('log', 'girlNote', { text: `${e.name}の堕落の儀式を、止めた` });
    this.later(0.2, () => { if (this.exp.units.includes(e)) this.speak(e, pick(LINES.ritualBroken)); });
  },

  /** 儀式のあいだの予告札（tacticIntent から） */
  ritualIntent(e) {
    if (!e.ritual) return null;
    return { kind: 'ritual', sub: `堕落の儀式：あと ${e.ritual.left} ターンで完成（叩けば途切れる）` };
  },

  /** 術者が倒れた：人形は崩れる（killEnemy から） */
  magicOnKill(enemy) {
    const d = this.dollUnit();
    if (d && d.prop.by === enemy.id) this.dollBreak(d, 'caster');
  }
};
