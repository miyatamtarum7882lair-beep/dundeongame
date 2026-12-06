// File: src/battle/combatGiveUp.js
// Combat のメソッド群：あきらめる（メニューの「あきらめる」）。
//   HP が 1 になり、近くの子たちに拘束される（いなければ、どこからか現れる）。もがけない。
//   経験値を思いっきり濃くされ（何度かに分けて、どろっと）、焦らされてから搾り取られ、絶頂で倒れる → 敗北・ゲームオーバー
//   数値は balance.js の giveUp
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { stageRoster } from '../data/stages.js';
import { shiftCorruption, CORRUPTION } from '../data/corruption.js';
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const GIVE_UP_LINES = [
  'あきらめちゃった？♡ ……じゃあ、いちばん濃くしてから、ぜんぶもらうね',
  'ふふ、もう抵抗しないんだ♡ いい子……どろっどろにしてあげる',
  '自分から差し出すなんて……♡ 最後まで、たっぷり煮詰めてあげる'
];

export const giveUpMethods = {
  /** いま、あきらめられるか（理由の文字列、できるなら null） */
  giveUpBlocked() {
    if (this.defeated) return 'もう倒れている';
    if (this.bound?.defeatShow) return 'もう倒れている';
    if (this.bound?.giveUp) return 'もう、あきらめている';
    if (this.climax.isClimax()) return '絶頂の最中';
    if (!this.bound && this.climax.blocksBinding()) return '絶頂の余韻で、まだ捕まえてもらえない';
    return null;
  },

  /** あきらめる。始まったら true */
  giveUp() {
    if (this.giveUpBlocked()) return false;
    this.save.currentRun.gaveUp = true;   // 自分からあきらめた（負け癖は、このときだけ負けで上がる）
    const { B, hs } = this;
    const G = B.giveUp;
    const hero = this.exp.hero;
    hs.hp = 1;
    shiftCorruption(this.p, CORRUPTION.max);   // 身を任せた：堕ちきる（この拘束の絶頂で、ちょうど HP 0。bound.giveUp）
    this.companionSawSelfLoss?.('giveUp', 10);   // 2026-12-06：仲間が見ている
    this.emit('persist');
    hs.mp = Math.min(hs.mp, Math.max(1, Math.round(hs.maxMp * G.mpKeep)));   // すぐに焦らしへ
    this.clearChoice?.();
    this.clearIntents?.();
    // 拘束されていなければ：近くの子たちが寄ってきて、抱きすくめる
    if (!this.bound) {
      const units = this.giveUpGather();
      if (!units.length) return false;
      const first = units[0];
      const skillOf = (u) => ENEMIES_BY_ID[u.speciesId]?.bindSkills?.[0] ?? ENEMIES_BY_ID[u.speciesId]?.normalSkill;
      this.startBound(first, skillOf(first), false, { answer: 'accept', drainMul: G.drainMul, deliberate: true });
      if (!this.bound) return false;
      for (const u of units.slice(1)) this.addBoundBinder(u, skillOf(u));
    }
    const bound = this.bound;
    bound.giveUp = true;
    bound.selfLocked = true;   // もがけない
    bound.choiceDrainMul = Math.max(bound.choiceDrainMul ?? 1, G.drainMul);
    const lead = bound.binders[0]?.unit;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'wash', color: '#3a0030', alpha: 0.4, mode: 'full', life: 1.6, inSec: 0.2 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 130, text: 'あきらめた……　HP 1', color: '#ff4fa3', size: 34, life: 2.2, rise: 10 });
    this.emit('se', { id: 'temptPrelude', gain: 0.9 });
    this.emit('log', 'giveUp', { names: bound.binders.map((b) => b.unit.name).join('・') });
    if (lead) this.later(0.5, () => { if (this.bound?.giveUp) this.speak(lead, pick(GIVE_UP_LINES)); });
    // 思いっきり濃くされる：何度かに分けて、どろっと
    for (let w = 0; w < G.densityWaves; w++) {
      this.later(G.firstWaveSec + w * G.waveGapSec, () => this.giveUpDensityWave(w));
    }
    this.emit('persist');
    return true;
  },

  // 近くの子を、主人公のまわりへ（いなければ、どこからか現れる）
  giveUpGather() {
    const { B } = this;
    const hero = this.exp.hero;
    const ex = this.exp;
    const dist = (u) => Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty));
    const free = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (ex.walk(x, y) && !ex.unitAt(x, y)) free.push({ x, y });
      }
    }
    const max = Math.min(B.bound.maxBinders, B.giveUp.maxBinders);
    const units = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0).sort((a, b) => dist(a) - dist(b)).slice(0, max);
    const out = [];
    for (const u of units) {
      if (dist(u) <= 1) { out.push(u); continue; }
      const spot = free.shift();
      if (!spot) continue;
      u.moveTo(spot.x, spot.y);
      out.push(u);
    }
    if (!out.length) {
      // 誰もいない：どこからか、ひとり現れる
      const spot = free.shift() ?? ex.freeNear(hero.tx, hero.ty);
      const roster = stageRoster(this.save.currentRun.stageId);   // そのステージの子だけ
      const ids = B.dungeon.enemySpecies.filter((id) => roster.has(id));
      const u = spot ? ex.spawnEnemy(ids[Math.floor(Math.random() * ids.length)], spot.x, spot.y) : null;
      if (u) {
        ex.refresh?.();
        out.push(u);
      }
    }
    return out;
  },

  // 濃くされる1回ぶん
  giveUpDensityWave(w) {
    const bound = this.bound;
    if (!bound?.giveUp) return;
    const G = this.B.giveUp;
    const g = this.addDensity(G.densityFlat + G.densityPct * this.expDensity());
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const u = bound.binders[w % Math.max(1, bound.binders.length)]?.unit;
    const th = u ? this.theme(u) : { main: '#ff4fa3', glow: '#ffd6ec' };
    this.fx({ type: 'cloud', from: { x: hb.x, y: hb.y - 10 }, to: { x: hb.x, y: hb.y - 40 }, colors: ['#ffb347', th.main], count: 12, r: [12, 40], life: 1.2, spread: 36, lift: 20 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['heart', 'bubble'], colors: [th.main, '#ffb347'], count: 14, r0: 120, r1: 10, turns: 1.0, life: 0.8, size: [4, 8], glow: true });
    this.fx({ type: 'callout', x: hb.x, y: hy - 70 - 14 * w, text: `経験値を、思いっきり濃くされる……♡ +${Math.round(g)}`, color: '#ffb347', size: 20 + 2 * w, life: 1.3, rise: 12, wobble: 0.08 });
    this.fx({ type: 'shake', power: 0.5 + 0.15 * w });
    this.emit('se', { id: 'heartPop', gain: 0.9 });
    if (u) this.speak(u, pick(['もっと濃く……♡', 'どろっどろ♡', 'まだまだ、煮詰めるよ♡', 'いちばん濃いの、ちょうだい♡']));
  }
};
