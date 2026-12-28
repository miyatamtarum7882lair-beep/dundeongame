// File: src/battle/girls/peachGal.js
// ももちゃん（docs/girls/peachGal.md）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   いつもの匂い：まわり（2 マス）に甘いもや。中にいると「とろけ」（0〜100）が溜まり、外に出ると減る
//     30 おねだりが出やすい／60 心が揺れる／90「あきらめる」が目立つ（選ぶのはプレイヤー。断るは、いつでも押せる）
//   仲良し度（0〜100）：受け入れる・もやの中に長くいる・振りほどかないと上がる。高いほど吸う量が増え、「ダーリン」と呼ぶ
//   数値は balance.js の girls.peachGal、台詞は data/dialogue/peachGal.js の sys
import { chebyshev } from '../../dungeon/gridMath.js';
import { PEACH_DIALOGUE } from '../../data/dialogue/peachGal.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';

const ID = 'peachGal';
const K_MELT = 'peachGal.melt';
const K_FRIEND = 'peachGal.friend';
const SYS = PEACH_DIALOGUE.sys;

const cfg = (c) => webCfg(c.p, 'peachGal', c.B) ?? c.B.girls.peachGal;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `peach.${id}`, c.B);
const meltK = (c) => Math.min(1, c.meter(K_MELT) / cfg(c).melt.max);
const friendK = (c) => Math.min(1, c.meter(K_FRIEND) / cfg(c).friend.max);

/** もやの広さ（マス） */
export function auraRadius(c) {
  const A = cfg(c).aura;
  const wide = (c.save?.currentRun?.peachWideUntil ?? -1) >= (c.exp?.turnCount ?? 0) ? (cfg(c).after?.rAdd ?? 1) : 0;   // 絶頂のあと、主人公の力で広がった
  return (flag(c, 'wide') ? A.rWide : A.r) + wide;
}

/** とろけを動かす。しきい値を越えたら、ひとこと */
function addMelt(c, n, e = null) {
  const M = cfg(c).melt;
  const before = c.meter(K_MELT);
  const after = addMeter(c, K_MELT, n, { max: M.max, label: 'とろけ', color: '#ff9fd0', popupAt: 10 });
  const t = crossed(before, after, [M.temptAt, M.swayAt, M.giveUpAt]);
  if (t == null) return;
  const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
  const line = t === M.temptAt ? SYS.melt30 : t === M.swayAt ? SYS.melt60 : SYS.melt90;
  if (who) sayLater(c, who, 0.4, line);
  // 匂いの一枚絵（チャームポイントのイベント）：甘い匂いで、お尻が頭に浮かぶ。とろけるほど大きく、長く
  const step = t === M.temptAt ? 0 : t === M.swayAt ? 1 : 2;
  if (who) c.charmGlimpse(who, 'hip', 'glimpse', { key: ID, gap: c.B.charmGlimpse.peach.gap, scale: 0.8 + 0.15 * step, sec: 1.2 + 0.4 * step });
  if (t === M.giveUpAt) {
    const hero = c.exp.hero;
    const hb = c.body(hero);
    c.fx({ type: 'wash', color: '#ffb3c8', alpha: 0.3, mode: 'full', life: 2.0, inSec: 0.3 });
    c.fx({ type: 'callout', se: 'thoughtDrift', delay: 0.3, x: hb.x, y: c.head(hero).y - 120, text: '「あきらめちゃお？」……甘い声が、頭から離れない', color: '#ffb3c8', size: 22, life: 2.4 });
    c.emit('log', 'girlNote', { text: 'とろけ 90：甘い匂いで、頭がぼんやりする（「あきらめる」は、選ばなければ大丈夫）' });
    if (who && flag(c, 'giveUp')) sayLater(c, who, 1.4, 'ね、あきらめちゃお？ うちが、ぜんぶ受けとめてあげる♡');
  }
}

function addFriend(c, n) {
  const F = cfg(c).friend;
  const k = n > 0 && flag(c, 'friendUp') ? F.friendUp : 1;
  addMeter(c, K_FRIEND, n * k, { max: F.max, label: '仲良し度', color: '#ffb3c8', popupAt: 10 });
}

/** お尻で、ほかの子のいるほうへ 1 マス押しやる（その向きの scan マス先に、ほかの子がいるとき） */
function shove(c, e) {
  const T = c.B.tactics.peachShove;
  if (c.bound || Math.random() >= T.chance) return;
  const hero = c.exp.hero;
  const dx = Math.sign(hero.tx - e.tx);
  const dy = Math.sign(hero.ty - e.ty);
  if (!dx && !dy) return;
  const target = c.exp.units.find((u) => u.kind === 'enemy' && u !== e && u.hp > 0
    && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= T.scan && (u.tx - hero.tx) * dx + (u.ty - hero.ty) * dy > 0);
  if (!target) return;
  c.knockHero(e, 1);
  c.fx({ type: 'callout', se: ['pafuBounce', 1], x: c.body(hero).x, y: c.head(hero).y - 60, text: `ぽよんっ……${target.name}のほうへ`, color: '#ff7ab8', size: 17 });
  sayLater(c, e, 0.2, 'はい、パス〜♡');
}

export const peachKit = {
  id: ID,

  drainMul() {
    const C = cfg(this);
    return (1 + meltK(this) * C.melt.drainMax) * (1 + friendK(this) * C.friend.drainMax);
  },

  bindMul(e, b) {
    const C = cfg(this);
    let m = (1 + meltK(this) * C.melt.drainMax) * (1 + friendK(this) * C.friend.drainMax);
    if (b.skillId === 'peachCushion' && flag(this, 'cushion')) m *= C.cushionUp;
    if (flag(this, 'hug')) m *= C.hugUp;
    return m;
  },

  skillHit(e, pl) {
    const M = cfg(this).melt;
    const { skillId } = pl;
    if (skillId === 'peachRub') shove(this, e);   // お尻で、ほかの子のほうへ押しやる
    if (skillId === 'peachRub') addMelt(this, flag(this, 'rubUp') ? M.rubUp : M.rub, e);
    else if (skillId === 'peachSwing' || skillId === 'peachDive') {
      addMelt(this, M.swing, e);
      if (flag(this, 'gaze')) this.handleEvents(this.conditions.addStatus('gazeLocked', 2), e, skillId);
    } else if (skillId === 'peachBeg' || skillId === 'peachTogether') addMelt(this, M.swing, e);
  },

  choice(e, skillId, answer) {
    const F = cfg(this).friend;
    if (answer === 'accept') {
      addFriend(this, F.gain.accept);
      addMelt(this, 10, e);
      return;
    }
    if (answer !== 'resist') return;
    addFriend(this, -F.lose.resist);
    // 断られた：「ぷいっ」と背を向けるけど、お尻はこっちに向いたまま（チャームポイントのイベント）
    if (this.exp.units.includes(e)) {
      const h = this.head(e);
      this.fx({ type: 'callout', delay: 0.3, x: h.x, y: h.y - 30, text: 'ぷいっ', color: '#ff9fc8', size: 20, life: 1.2, rise: 10, wobble: 0.1 });
      this.later(0.5, () => { if (this.exp.units.includes(e)) this.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, scale: 0.75, sec: 1.0 }); });
      sayLater(this, e, 1.2, pick(SYS.sulkBack));
    }
    // すねる：少し吸う（おねだりの道 1 段）
    if (flag(this, 'sulk')) {
      sayLater(this, e, 0.6, SYS.sulk);
      this.later(0.9, () => { if (this.exp.units.includes(e) && !this.bound) this.gimmickDrain(e, cfg(this).sulk.mpRate, 'hip', 'すねすね', { soft: true }); });
    }
    // 聞き直す：もう一度だけ（その階で 1 回）
    if (flag(this, 'reask') && e.peachReask !== this.floorKey()) {
      e.peachReask = this.floorKey();
      e.choiceCooldown = 0;
      sayLater(this, e, 1.2, SYS.reask);
    }
  },

  bindSecond(e, b, bound) {
    addMelt(this, cfg(this).melt.cushionPerSec, e);
    // 振りほどかない（連打しない）
    if (bound.idleSec >= 3 && !b.peachIdleSaid) {
      b.peachIdleSaid = true;
      addFriend(this, cfg(this).friend.gain.noStruggle);
    }
  },

  damaged(e) {
    addFriend(this, -cfg(this).friend.lose.hit);
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    addFriend(this, -cfg(this).friend.lose.kill);
    this.speak(e, SYS.killed);
  },

  turnEnd() {
    const C = cfg(this);
    const hero = this.exp.hero;
    if (!hero) return;
    const ar = auraRadius(this);
    for (const u of this.exp.units) if (u.speciesId === ID) u.auraZone = { r: ar, color: '#ff9fd0' };   // 床の見せ方（dungeonView の drawAuraZones）
    const r = auraRadius(this);
    const inside = this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= r);
    if (inside) {
      addMelt(this, C.aura.gain * (flag(this, 'wide') ? C.aura.gainWideMul : 1), inside);
      addFriend(this, C.friend.gain.auraPerTurn);
    } else if (flag(this, 'everywhere')) {
      addMelt(this, C.aura.completeGain);   // ずっとなかよしの香り：階のどこにいても
    } else if (!this.bound) {
      addMelt(this, -C.aura.outside);
    }
  },

  /** すり寄りの間合い（ウェブのブリッジ）：もやの中に主人公を入れ続ける。離れると、主人公の行く先へ先回りする */
  act(e) {
    if (!flag(this, 'ai') || this.bound) return false;
    if (e.planned && e.intent && e.intent.kind !== 'move') return false;   // 2026-11-30：予告を守る（技などを予告した番は、先回りしない）
    const hero = this.exp.hero;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    if (d <= auraRadius(this) - 1) return false;
    const dir = hero.dir ?? { dx: 0, dy: 1 };
    const ahead = { tx: hero.tx + dir.dx * 2, ty: hero.ty + dir.dy * 2 };
    this.exp.stepTowardUnit?.(e, ahead);
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > auraRadius(this)) this.exp.stepTowardUnit?.(e, ahead);   // 離れすぎていたら、もう 1 歩
    return true;
  },

  weights(e, actions) {
    const M = cfg(this).melt;
    const melt = this.meter(K_MELT);
    for (const a of actions) {
      if (a.skillId === 'peachBeg' && melt >= M.temptAt) a.weight *= flag(this, 'beg') ? M.temptMul * 2 : M.temptMul;
      if (['peachDive', 'peachTempest', 'peachTogether'].includes(a.skillId)) a.weight *= 1.6;
      if (a.skillId === 'peachTogether' && melt < M.swayAt) a.weight *= 0.3;   // とろけてから
    }
  },

  /** 台詞：仲良し度が高いと「ダーリン」 */
  voice(e, line) {
    return this.meter(K_FRIEND) >= cfg(this).friend.callAt ? line.replaceAll('おにーさん', 'ダーリン') : line;
  }
};
