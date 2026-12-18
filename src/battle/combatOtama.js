// File: src/battle/combatOtama.js
// Combat のメソッド群：おたま肥大魔法（2026-12-15。数値は balance の otama・言葉は data/otamaLines.js）。
//   魔法を使う子（data/otamaLines.js の OTAMA_CASTERS）が、近くから、ときどき唱える。
//   濃さの管にぶら下がった、レベルの宝石と勇者のウェブ（左下の 2 つの玉）が、ふくらむ（重ねて最大 maxStacks。turns ターン。重ねると数え直し）：
//     ・金的（combatKick.js）：こぼれる経験値 +kickLevels × 重ね・重ねが kickNodeAt 以上で、ノードも +1
//     ・もみほぐし（combatKnead.js）：濃くなりやすさ ×(1 + kneadPerStack × 重ね)
//     ・歩くたびに、2 つの玉がこすれて、経験値が濃くなる（rubDensity × 重ね。我慢に余裕があっても）
//   見た目は、左下の 2 つの玉がむくむくとふくらみ、歩くたびに、すりっとこすれ合う（ui/otamaFx.js）。拠点には持ちこまない
import { chebyshev } from '../dungeon/gridMath.js';
import { OTAMA_CASTERS, OTAMA_CAST_LINES, OTAMA_RUB_LINES } from '../data/otamaLines.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const O = (c) => c.B.otama ?? {};

export const otamaMethods = {
  /** ふくらんでいる（副作用なし） */
  otamaOn() {
    const o = this.save.currentRun?.otama;
    return Boolean(o && o.turns > 0 && o.stacks > 0);
  },

  /** 重ね（ふくらんでいなければ 0） */
  otamaStacks() {
    return this.otamaOn() ? this.save.currentRun.otama.stacks : 0;
  },

  /** 玉の大きさ（半径の倍率） */
  otamaSwell() {
    return 1 + (O(this).swellPerStack ?? 0.13) * this.otamaStacks();
  },

  /** 金的で、よけいにこぼれる分 */
  otamaKickBonus() {
    const s = this.otamaStacks();
    const C = O(this);
    return { levels: (C.kickLevels ?? 1) * s, nodes: s >= (C.kickNodeAt ?? 2) ? 1 : 0 };
  },

  /** もみほぐしの効きの倍率 */
  otamaKneadMul() {
    return 1 + (O(this).kneadPerStack ?? 0.3) * this.otamaStacks();
  },

  /** その子が、おたま肥大魔法を唱える子か */
  otamaCaster(e) {
    return Boolean(e && e.kind === 'enemy' && OTAMA_CASTERS[e.speciesId]);
  },

  // ================= 敵の番（exploration.actEnemy から）。唱えたら true =================
  otamaAct(e, boundPhase = false) {
    if (boundPhase || !this.otamaCaster(e) || e.hp <= 0) return false;
    if (this.bound || this.solo || this.defeated || this.choice || this.encore || this.climax?.isClimax?.() || this.exp?.arena) return false;
    if (e.greeter && !e.greeterFree) return false;
    if (e.intent?.skillId) return false;   // 予告した技は、そのまま使う
    const C = O(this);
    const turn = this.exp?.turnCount ?? 0;
    if ((e.otamaAt ?? -Infinity) + (C.cooldown ?? 12) > turn) return false;
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > (C.range ?? 4)) return false;
    if (!e.noticed || this.exp.map?.isVisible?.(e.tx, e.ty) === false) return false;
    if (this.otamaStacks() >= (C.maxStacks ?? 3) && this.save.currentRun.otama.turns > (C.turns ?? 12) / 2) return false;   // もう最大まで：しばらくは唱えない
    if (Math.random() >= (C.chance ?? 0.16)) return false;
    e.otamaAt = turn;
    this.otamaCast(e);
    return true;
  },

  /** 唱える：2 つの玉が、ふくらむ */
  otamaCast(e) {
    const C = O(this);
    const run = this.save.currentRun;
    const prev = this.otamaStacks();
    const stacks = Math.min(C.maxStacks ?? 3, prev + 1);
    const color = this.theme(e)?.main ?? '#ff6fb5';
    run.otama = { stacks, turns: C.turns ?? 12, by: e.id, name: e.name, color };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const eb = this.body(e);
    e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
    this.emit('anim', { unit: e, tag: 'charm' });
    this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 70, text: stacks > 1 ? `おたま肥大の魔法 ×${stacks}♡` : 'おたま肥大の魔法♡', color, size: 21, life: 1.7, wobble: 0.05 });
    // 杖の先から、桃色の光が主人公の腰へ。足もとに、魔法陣の輪
    this.fx({ type: 'flow', from: { x: eb.x, y: this.head(e).y + 10 }, to: { x: hb.x, y: hb.y + 6 }, shapes: ['star', 'heart', 'dot'], colors: [color, '#ffffff', '#ffd6ec'], count: 16, size: [3, 7], life: 0.6, spread: 16, glow: true });
    this.fx({ type: 'ring', delay: 0.45, x: hb.x, y: hb.y + 30, r: 52, squash: 0.4, color, width: 3, alpha: 0.9, life: 0.9 });
    this.fx({ type: 'ring', delay: 0.6, x: hb.x, y: hb.y + 30, r: 34, squash: 0.4, color: '#ffffff', width: 2, alpha: 0.7, life: 0.7 });
    this.fx({ type: 'burst', delay: 0.55, x: hb.x, y: hb.y + 8, shapes: ['heart', 'dot'], colors: [color, '#ffd6ec', '#ffffff'], count: 12, speed: [40, 110], size: [3, 7], life: 0.9, gravity: -40 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x + 40, y: this.head(hero).y - 40, text: 'むくむくっ……♡', color: '#ff9fd0', size: 17, life: 1.3, rise: 10 });
    this.speak?.(e, pick(OTAMA_CAST_LINES[OTAMA_CASTERS[e.speciesId]] ?? OTAMA_CAST_LINES.witch));
    this.emit('se', { id: 'otamaCast', gain: 0.9 });
    this.emit('se', { id: 'otamaSwell', delay: 0.5, gain: 0.85 });
    const b = this.otamaKickBonus();
    this.emit('log', 'girlNote', { text: `${e.name}に、おたま肥大の魔法をかけられた……（${run.otama.turns} ターン、レベルとウェブのオーブがふくらむ${stacks > 1 ? `・×${stacks}` : ''}。金的でこぼれる量 +${b.levels}${b.nodes ? '・ノード +1' : ''}・もみほぐし ×${this.otamaKneadMul().toFixed(1)}・歩くたびに、こすれて濃くなる）` });
    this.emit('otama', { stacks, color, name: e.name, start: !prev, swell: this.otamaSwell() });
    this.emit('persist');
  },

  // ================= 主人公が 1 歩あるいた（exploration.tryMove から） =================
  otamaStep() {
    if (!this.otamaOn() || this.bound || this.defeated || this.climax?.isClimax?.()) return 0;
    const C = O(this);
    const s = this.otamaStacks();
    const gain = this.addDensity((C.rubDensity ?? 2.5) * s, { noMpCut: true });
    this.emit('otamaRub', { stacks: s, gain, color: this.save.currentRun.otama.color });
    this.emit('se', { id: 'otamaRub', gain: 0.35 + 0.12 * s });
    // ときどき、近くの子が、こすれていることを言う
    const run = this.save.currentRun;
    run.otama.rubTalk = (run.otama.rubTalk ?? 0) + 1;
    if (run.otama.rubTalk >= (C.talkEvery ?? 6)) {
      const hero = this.exp.hero;
      const near = this.exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && u.noticed && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 3);
      if (near) {
        run.otama.rubTalk = 0;
        this.speak?.(near, pick(OTAMA_RUB_LINES));
      }
    }
    return gain;
  },

  // ================= 主人公のターンの終わり（combat.endTurn から） =================
  otamaTurn() {
    if (!this.otamaOn()) return;
    const o = this.save.currentRun.otama;
    o.turns -= 1;
    if (o.turns <= 0) {
      this.save.currentRun.otama = null;
      this.emit('otamaEnd', {});
      this.emit('log', 'girlNote', { text: 'おたま肥大の魔法が、とけた……（玉が、もとの大きさに）' });
    }
  },

  /** 拠点に戻った：とく */
  otamaClear() {
    if (this.save.currentRun?.otama) this.emit('otamaEnd', { quiet: true });
    if (this.save.currentRun) this.save.currentRun.otama = null;
  }
};
