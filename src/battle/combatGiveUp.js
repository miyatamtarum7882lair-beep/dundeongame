// File: src/battle/combatGiveUp.js
// Combat のメソッド群：あきらめる（メニューの「あきらめる」）。
//   HP が 1 になり、近くの子たちに拘束される（いなければ、どこからか現れる）。もがけない。
//   経験値を思いっきり濃くされ（何度かに分けて、どろっと）、焦らされてから搾り取られ、絶頂で倒れる → 敗北・ゲームオーバー
//   数値は balance.js の giveUp
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { stageRoster } from '../data/stages.js';
import { shiftCorruption, CORRUPTION } from '../data/corruption.js';
import { ownedHeroNodes } from './combatSpill.js';
import { heroNodeDef } from './heroWeb.js';
import { reachOk } from '../dungeon/levels.js';
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// あきらめた・倒れたあとの拘束で、スキルウェブを吸い出すときの声
const WEB_DRAIN_LINES = [
  'あなたが育てたウェブ……ひとつずつ、ほどいてもらうね♡',
  'ここも、もらい♡ ……ほら、また糸が切れた',
  '抵抗しないから、するする抜けちゃう♡',
  'わたしのウェブに、あなたの力が咲いてく……♡',
  'これ、がんばって覚えたやつでしょ？ ……もらっちゃった♡',
  'ほら、また一本。あなたの冒険、軽くなってくね♡',
  'ほどけたところ、わたしの色で上書きしとくね'
];

const GIVE_UP_LINES = [
  'あきらめちゃった？♡ ……じゃあ、いちばん濃くしてから、ぜんぶもらうね',
  'ふふ、もう抵抗しないんだ♡ いい子……どろっどろにしてあげる',
  '自分から差し出すなんて……♡ 最後まで、たっぷり煮詰めてあげる',
  '負けたくなかったはずなのに……やめちゃうんだ？♡',
  'その顔、いちばん見たかったの。……ぜんぶ手放した顔♡',
  'いいよ、もう何もしなくて。あとは、わたしたちがするから♡'
];

export const giveUpMethods = {
  /** いま、あきらめられるか（理由の文字列、できるなら null） */
  giveUpBlocked() {
    if (this.defeated) return 'もう倒れている';
    if (this.bound?.defeatShow) return 'もう倒れている';
    if (this.bound?.giveUp) return 'もう、あきらめている';
    if (this.climax.isClimax()) return '絶頂の最中';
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
    // 余韻の守りも、自分から捨てる（2026-12-11：余韻のあいだでも、あきらめられる）
    if (this.climax.blocksBinding()) this.climax.afterglowLeft = 0;
    this.escapeInvulnTurns = 0;
    for (const u of this.exp.units) if (u.kind === 'enemy') u.bindImmune = false;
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
        if (ex.walk(x, y) && !ex.unitAt(x, y) && reachOk(ex.map, hero.tx, hero.ty, x, y)) free.push({ x, y });   // 2026-12-12：高台の上と下は、除く
      }
    }
    const max = Math.min(B.bound.maxBinders, B.giveUp.maxBinders);
    // 仲間を吸っている子は来ない（2026-12-11：来ると仲間が放されて、さらわれたはずの仲間が拠点に戻っていた）
    const units = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.npcHold).sort((a, b) => dist(a) - dist(b)).slice(0, max);
    const out = [];
    for (const u of units) {
      if (dist(u) <= 1 && reachOk(ex.map, hero.tx, hero.ty, u.tx, u.ty)) { out.push(u); continue; }   // 2026-12-12：隣でも、高台の上と下なら寄り直す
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

  /**
   * あきらめた・倒れたあとの拘束（2026-12-11）：拘束している子たちが、順番に主人公のスキルウェブのノードを吸い出す。
   *   吸われたノードは閉じ、その子のウェブの「奪った力の枠」に宿る（祭壇で取り返せる）。数値は balance の giveUp.webDrain
   *   boundUpdate から毎フレーム。最後のドレインの溜め・絞りのあいだは止める
   */
  lostWebDrainUpdate(dt) {
    const bound = this.bound;
    const W = this.B.giveUp?.webDrain;
    if (!bound || !W || !(bound.giveUp || bound.defeatShow) || this.climax.holding()) return;
    const st = (bound.webDrain ??= { t: W.firstSec ?? 1, n: 0, i: 0 });
    const max = bound.defeatShow ? W.defeatMax : W.max;
    if (st.n >= max) return;
    st.t -= dt;
    if (st.t > 0) return;
    st.t = bound.defeatShow ? W.defeatEverySec : W.everySec;
    const nodes = ownedHeroNodes(this.p);
    if (!nodes.length) { st.n = max; return; }
    const live = bound.binders.filter((b) => this.exp.units.includes(b.unit));
    if (!live.length) return;
    const u = live[st.i++ % live.length].unit;
    if (!this.absorbHeroNode(u, { points: W.points, talk: st.n === 0 ? 1 : 0.35 })) return;
    st.n += 1;
  },

  /**
   * 主人公のスキルウェブのノードを 1 つ、その子が吸い出す（2026-12-11）。ノードは閉じ、その子のウェブの「奪った力の枠」に宿る（祭壇で取り返せる）
   *   あきらめた・倒れたあとの拘束（lostWebDrainUpdate）と、拘束のドレインパルス（combatHarvest.pulseAbilityDrain）から
   * @returns {boolean} 吸い出せたか
   */
  absorbHeroNode(u, { points = { charm: 4, cruel: 4, tease: 4 }, talk = 0.35 } = {}) {
    const nodes = ownedHeroNodes(this.p);
    if (!u || !nodes.length) return false;
    const id = pick(nodes);
    const name = heroNodeDef(id)?.name ?? id;
    if (!this.closeHeroNode(id, { mode: 'absorb', by: u })) return false;
    this.girlSocketTake?.(u, { kind: 'node', id, name });
    this.treeGain?.(u, points, u);
    this.gainDrainExperience(u, this.B.rpDrain.expPerLevel, { fromHero: false });
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(u);
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: this.head(u), shapes: ['star', 'heart', 'dot'], colors: ['#7ff0ff', th.main, '#ffffff'], count: 18, size: [4, 9], life: 0.8, spread: 20, glow: true });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: `「${name}」を吸い出された……`, color: '#9fe3ff', size: 18, life: 1.6, rise: 12 });
    this.emit('se', { id: 'succubusSuck', tx: u.tx, ty: u.ty, gain: 0.7 });
    this.emit('log', 'girlNote', { text: `${u.name}に、スキルウェブの「${name}」を吸い出された（${u.name}のウェブの「奪った力の枠」に宿る。祭壇で取り返せる）` });
    if (Math.random() < talk) this.later(0.4, () => { if (this.exp.units.includes(u)) this.speak(u, pick(WEB_DRAIN_LINES)); });
    this.emit('persist');
    return true;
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
    if (u) this.speak(u, pick(['もっと濃く……♡', 'どろっどろ♡', 'まだまだ、煮詰めるよ♡', 'いちばん濃いの、ちょうだい♡', 'ほら、またとろみが増した♡', 'あきらめた人のは、濃いね♡']));
  }
};
