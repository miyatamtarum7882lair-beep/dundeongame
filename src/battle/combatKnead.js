// File: src/battle/combatKnead.js
// Combat のメソッド群：もみほぐし（2026-12-15。数値は balance の knead・言葉は data/kneadLines.js）。
//   となりにいる、手つきのやさしい子（data/kneadLines.js の KNEADERS）が、ときどき、襲うかわりに「もみほぐし」をする。
//   ほぐされているあいだ（turns ターン）は、経験値の濃さが上がりやすい（重ねると強く。最大 maxStacks）：
//     ・濃くなる量 ×(1 + densityPerStack × 重ね)
//     ・我慢に余裕があるときの「ほとんど濃くならない」がゆるむ（highMpMul まで）
//     ・毎ターン、もみもみされて、少しずつ濃くなる（perTurn × 重ね）
//   見た目は、左下のレベルの宝石と勇者のウェブを、両手でもみもみする（ui/kneadFx.js）。HP・我慢は減らない（ただ、ゆるむだけ）
//   2026-12-16：手つきが 2 つ（style）。squeeze 両側からぎゅーっ（かかった瞬間に、たくさん濃くなる）／rub もみもみ（毎ターン、よく濃くなる）。足でする子は foot
import { chebyshev } from '../dungeon/gridMath.js';
import { KNEADERS, KNEAD_LINES, KNEAD_TICK_LINES, KNEAD_CHANCE, KNEAD_SQUEEZE_CHANCE, KNEAD_SQUEEZE_LINES, KNEAD_SQUEEZE_TICK_LINES } from '../data/kneadLines.js';
import { pick } from '../core/util.js';
import { webArts } from './skillTree.js';
import { learnedStyle } from '../data/girlWebRim.js';

const K = (c) => c.B.knead ?? {};

export const kneadMethods = {
  /** ほぐされている（副作用なし） */
  kneadOn() {
    return Boolean(this.knead && this.knead.turns > 0);
  },

  /** 濃くなる量の倍率（combatDensity.addDensity から） */
  kneadMul() {
    return this.kneadOn() ? 1 + (K(this).densityPerStack ?? 0.35) * this.knead.stacks * (this.otamaKneadMul?.() ?? 1) : 1;   // おたま肥大魔法でふくらんでいると、よく効く
  },

  /** 我慢に余裕があるときの倍率を、ここまでゆるめる（null：ゆるめない） */
  kneadHighMpMul() {
    return this.kneadOn() ? K(this).highMpMul ?? 0.6 : null;
  },

  /** その子が、もみほぐしをする子か */
  kneader(e) {
    return Boolean(e && e.kind === 'enemy' && (KNEADERS[e.speciesId] || webArts(this.p, e.speciesId, this.B).learned.has('knead')));   // 2026-12-20：スキルウェブの縁で、習った子も
  },

  /** スキルウェブの「もみほぐし」の強さ（効き目 power・出やすさ speed） */
  kneadArt(e) {
    return e ? webArts(this.p, e.speciesId, this.B).knead : { power: 1, speed: 1 };
  },

  // ================= 敵の番（exploration.actEnemy から）。もみほぐしたら true =================
  kneadAct(e, boundPhase = false) {
    if (boundPhase || !this.kneader(e)) return false;
    if (this.bound || this.solo || this.defeated || this.choice || this.encore || this.climax?.isClimax?.() || this.exp?.arena) return false;
    if (e.hp <= 0 || e.greeter && !e.greeterFree) return false;
    if (e.intent?.skillId) return false;   // 予告した技は、そのまま使う（予告をうそにしない）
    const C = K(this);
    const turn = this.exp?.turnCount ?? 0;
    if ((e.kneadAt ?? -Infinity) + (C.cooldown ?? 7) > turn) return false;
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return false;
    if (Math.random() >= (KNEAD_CHANCE[e.speciesId] ?? C.chance ?? 0.22) * this.kneadArt(e).speed) return false;   // 看板にしている子は、よく来る（東洋の町。2026-12-15）
    e.kneadAt = turn;
    this.kneadStart(e);
    return true;
  },

  /** forceStyle：技の回想で、手つきを決めて出す（2026-12-18） */
  kneadStart(e, forceStyle = null) {
    const C = K(this);
    const prev = this.kneadOn() ? this.knead : null;
    const stacks = Math.min((C.maxStacks ?? 3) + (this.girlHook?.('kneadStackAdd', e) ?? 0), (prev?.stacks ?? 0) + 1);   // 水泳部は、もう 1 つ重ねられる（2026-12-19）
    const color = this.theme(e)?.main ?? '#ff8fc8';
    const kind = KNEADERS[e.speciesId] ?? learnedStyle(e.speciesId, 'knead');
    const style = ['squeeze', 'rub', 'foot'].includes(forceStyle) ? forceStyle : kind === 'foot' ? 'foot' : Math.random() < (KNEAD_SQUEEZE_CHANCE[kind] ?? 0.5) ? 'squeeze' : 'rub';
    this.knead = { stacks, turns: C.turns ?? 5, by: e.id, name: e.name, color, kind, style, power: this.kneadArt(e).power };
    e.setDir?.(Math.sign(this.exp.hero.tx - e.tx), Math.sign(this.exp.hero.ty - e.ty));
    const hb = this.body(this.exp.hero);
    const word = style === 'squeeze' ? (kind === 'gal' ? 'たまたま、ぎゅーっ' : '両側から、ぎゅーっ') : ({ foot: '足裏ふみふみ', gal: 'たまたまもみもみ' }[kind] ?? 'もみもみ');   // 東洋の町の子（2026-12-15）・手つき（2026-12-16）
    this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 70, text: stacks > 1 ? `${word} ×${stacks}♡` : `${word}♡`, color, size: 22, life: 1.6, wobble: 0.04 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['heart', 'dot'], colors: [color, '#ffd6ec'], count: 8, speed: [30, 90], size: [3, 7], life: 1.0, gravity: -30 });
    this.speak?.(e, pick(style === 'squeeze' && Math.random() < 0.6 ? KNEAD_SQUEEZE_LINES : KNEAD_LINES[kind] ?? KNEAD_LINES.hand));
    this.emit('se', { id: 'expSquish', gain: 0.9 });
    this.emit('se', { id: 'muchiPress', delay: 0.25, gain: 0.7 });
    this.emit('log', 'girlNote', { text: `${e.name}に、${word}……（${C.turns ?? 5} ターン、経験値の濃さが上がりやすい${stacks > 1 ? `・×${stacks}` : ''}）` });
    this.emit('knead', { stacks, color, name: e.name, kind, style, start: !prev });
    this.addDensity((C.density ?? 10) * stacks * (style === 'squeeze' ? C.squeezeBurst ?? 1 : 1) * this.knead.power, { noMpCut: true });
    this.girlHook?.('kneaded', e, this.knead);   // その子のしくみ（水泳部：ほぐれのハートが灯る。2026-12-19）
  },

  // ================= 主人公のターンの終わり（combat.endTurn から） =================
  kneadTurn() {
    if (!this.kneadOn()) return;
    const k = this.knead;
    const by = this.exp?.units.find((u) => u.id === k.by && u.hp > 0) ?? null;
    if (!this.bound && !this.solo) {
      const C = K(this);
      const sm = k.style === 'squeeze' ? C.squeezeTurn ?? 1 : k.style === 'rub' ? C.rubTurn ?? 1 : 1;
      const g = this.addDensity((C.perTurn ?? 3) * k.stacks * sm * (this.otamaKneadMul?.() ?? 1) * (k.power ?? 1), { noMpCut: true });
      this.emit('kneadTick', { gain: g, stacks: k.stacks, color: k.color, style: k.style });
      if (by && Math.random() < 0.35) this.speak?.(by, pick(k.style === 'squeeze' ? KNEAD_SQUEEZE_TICK_LINES : KNEAD_TICK_LINES));
    }
    k.turns -= 1;
    if (k.turns <= 0) {
      this.knead = null;
      this.emit('kneadEnd', {});
    }
  },

  /** 階をまたがない */
  kneadFloorStart() {
    if (this.knead) this.emit('kneadEnd', {});
    this.knead = null;
  }
};
