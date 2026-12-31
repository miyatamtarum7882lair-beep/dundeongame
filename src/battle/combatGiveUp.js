// File: src/battle/combatGiveUp.js
// Combat のメソッド群：あきらめる（メニューの「あきらめる」）。
//   近くの子たちに拘束され、最後の拍で残った経験値を渡す。
//   経験値を思いっきり濃くされ（何度かに分けて、どろっと）、焦らされてから搾り取られ、絶頂で倒れる → 敗北・ゲームオーバー
//   数値は balance.js の giveUp
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { stageRoster } from '../data/stages.js';
import { shiftCorruption, CORRUPTION } from '../data/corruption.js';
import { heroNodeDef, heroWebView } from './heroWeb.js';
import { reachOk } from '../dungeon/levels.js';
import { pick } from '../core/util.js';
import { heroNodePick, ownedHeroNodes } from './spill/common.js';
import { socketTake } from './girlSockets.js';

const socketSource = (id) => ({
  kind: id.startsWith('s:') ? 'skill' : id.startsWith('r:') ? 'rare' : 'node',
  id: /^[sr]:/.test(id) ? id.slice(2) : id, name: heroNodeDef(id)?.name ?? id
});

// あきらめた・倒れたあとの拘束で、スキルウェブを吸い出すときの声
const WEB_DRAIN_LINES = [
  'あなたのウェブ……ひとつずつ、ほどいてもらうね♡',
  'ここも、もらい♡ ……ほら、また糸が切れた',
  '抵抗しないから、するする抜けちゃう♡',
  'わたしのウェブに、あなたの力が咲いてく……♡',
  'これ、いちばん頼りにしてたやつでしょ？ ……もらっちゃった♡',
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
    if (this.solo) return 'その子のシーンの最中';
    if (this.exp.haven) return 'セーフティルームの中';   // 女の子が出ないので、始まらない
    return null;
  },

  /** あきらめる。始まったら true */
  giveUp() {
    if (this.giveUpBlocked()) return false;
    // 寄ってくる子を、先に決める。だれも来られないなら、何も払わない（2026-12-31。前は、我慢と堕ち度を先に払って、そのあとで「あきらめられなかった」になっていた）
    const units = this.bound ? null : this.giveUpGather();
    if (units && !units.length) return false;
    this.save.currentRun.gaveUp = true;   // 自分からあきらめた（負け癖は、このときだけ負けで上がる）
    this.keepRpTerms();
    const { B, hs } = this;
    const G = B.giveUp;
    const hero = this.exp.hero;
    shiftCorruption(this.p, CORRUPTION.max);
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
    if (units) {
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
    this.fx({ type: 'callout', x: hb.x, y: hy - 130, text: 'あきらめた……', color: '#ff4fa3', size: 34, life: 2.2, rise: 10 });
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
      const cast = ex.castWeights, roster = stageRoster(this.save.currentRun.stageId, this.save.persistent);   // そのステージの子だけ（淫魔城は、その地図の顔ぶれだけ）
      const ids = B.dungeon.enemySpecies.filter((id) => (cast ? cast[id] > 0 : roster.has(id)));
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
   *   吸われたノードは閉じ、その子のウェブの「奪った力の枠」に宿る。数値は balance の giveUp.webDrain
   *   boundUpdate から毎フレーム。最後のドレインの溜め・絞りのあいだは止める
   */
  lostWebDrainUpdate(dt) {
    const bound = this.bound;
    const W = this.B.giveUp?.webDrain;
    if (!bound || !W || !(bound.giveUp || bound.defeatShow) || this.climax.holding()) return;
    const st = (bound.webDrain ??= { t: W.firstSec ?? 1, n: 0, i: 0 });
    if (st.empty) return;
    st.t -= dt;
    if (st.t > 0) return;
    st.t = bound.defeatShow ? W.defeatEverySec : W.everySec;
    const live = bound.binders.filter((b) => this.exp.units.includes(b.unit));
    if (!live.length) return;
    const u = live[st.i++ % live.length].unit;
    if (bound.defeatShow) {
      this.drainDefeatWeb(u, Math.max(1, W.defeatBeats - st.n));
      st.n++;
      st.empty = !ownedHeroNodes(this.p, this.save.currentRun).length;
    } else if (this.absorbHeroNode(u, { points: W.points, talk: st.n === 0 ? 1 : 0.35 })) st.n++;
  },

  // 演出の長さを保つため、残りの拍で分ける。最後の拍はスキルの残り段を含めて全て渡す。
  drainDefeatWeb(u, beats = 1) {
    if (this.save.sandboxBackup) return 0;
    const run = this.save.currentRun;
    const left = ownedHeroNodes(this.p, run);
    if (!left.length) return 0;
    const before = heroWebView(this.p, { run });
    const count = beats > 1 ? Math.ceil(left.length / beats) : Infinity;
    const ids = [];
    while (ids.length < count) {
      const id = heroNodePick(this.p, run);
      if (!id || !this.closeHeroNode(id, { mode: 'absorb', by: u, batch: true })) break;
      ids.push(id);
      if (u) socketTake(this.p, u.speciesId, socketSource(id), undefined, { keep: true });
    }
    if (!ids.length) return 0;
    this.eco.syncCapacity(['maxMp', 'maxMana'], 0, { quiet: true });
    this.heroWebLoss(ids, before, 'absorb', u, { done: beats <= 1 });
    if (u) this.webDrainGrow(u, ids.length, this.B.giveUp.webDrain.points, beats);
    this.emit('persist');
    return ids.length;
  },

  /** 負けで吸い出したノードで、その子が育つ。1 回の負けで growMax 個ぶんまで（残りの拍で分ける） */
  webDrainGrow(u, n, points, beats = 1) {
    const left = Math.max(0, (this.B.giveUp.webDrain.growMax ?? n) - (this.webDrainGrown ?? 0));
    const k = Math.min(n, Math.ceil(left / Math.max(1, beats)));
    if (!(k > 0)) return 0;
    this.webDrainGrown = (this.webDrainGrown ?? 0) + k;
    this.treeGain?.(u, Object.fromEntries(Object.entries(points).map(([key, v]) => [key, v * k])), u);
    this.gainDrainExperience(u, this.B.rpDrain.expPerLevel * k, { fromHero: false });
    return k;
  },

  /**
   * 主人公のスキルウェブのノードを 1 つ、その子が吸い出す（2026-12-11）。ノードは閉じ、その子のウェブの「奪った力の枠」に宿る
   *   あきらめた・倒れたあとの拘束（lostWebDrainUpdate）と、拘束のドレインパルス（combatHarvest.pulseAbilityDrain）から
   * @returns {boolean} 吸い出せたか
   */
  absorbHeroNode(u, { points = { charm: 4, cruel: 4, tease: 4 }, talk = 0.35 } = {}) {
    const id = heroNodePick(this.p, this.save.currentRun);
    if (!u || !id) return false;
    const name = heroNodeDef(id)?.name ?? id;
    if (!this.closeHeroNode(id, { mode: 'absorb', by: u })) return false;
    this.girlSocketTake?.(u, socketSource(id));
    if (this.bound?.giveUp) this.webDrainGrow(u, 1, points);   // あきらめたあとも、1 回の負けの上限に数える
    else {
      this.treeGain?.(u, points, u);
      this.gainDrainExperience(u, this.B.rpDrain.expPerLevel, { fromHero: false });
    }
    this.emit('se', { id: 'succubusSuck', tx: u.tx, ty: u.ty, gain: 0.7 });
    const star = id.startsWith('s:');   // 冒険中に覚えたスキル（1 段ずつ。拠点で戻すものではない）
    const left = star ? this.save.currentRun.runSkills?.[id.slice(2)] ?? 0 : 0;
    const what = !star ? `勇者のウェブの「${name}」` : left ? `スキル「${name}」の 1 段（Lv${left} に）` : `スキル「${name}」`;
    this.emit('log', 'girlNote', { text: `${u.name}に、${what}を吸い出された（${u.name}のウェブの「奪った力の枠」に宿る${star ? '' : '。拠点で戻せる'}）` });
    if (Math.random() < talk) this.later(1.3, () => { if (this.exp.units.includes(u)) this.speak(u, pick(WEB_DRAIN_LINES)); });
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
