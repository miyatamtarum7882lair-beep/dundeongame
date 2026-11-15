// File: src/battle/combatRework.js
// Combat のメソッド群：技と能力をリワークした子（耐久はそのまま。攻めだけ強い）。数値は balance.js の rework
//   青髪ギャル
//     むちむち     … 技が当たるたびに積もる（最大 stackMax）。1 つにつき技 +stackPer。叩くと 1 つ剥がれる
//     狭い所       … 主人公のまわりの空きが crampedFree 以下（通路・角）だと、技 ×crampedMul
//     追いすがり   … 主人公が 2 マス離れると、むちむちの体でタックルして詰める（dashEvery ターンごと。dashPin で動けない）
//   ふわとろ女子大生
//     テク上達     … 技が当たるたびに、この階のあいだ上達（1 段 +techPer、最大 techMax 段）
//     とろけ狙い   … 主人公が「力が抜ける」「誘惑されている」間、技 ×meltMul
//   気まぐれ猫
//     飛びつき     … 2〜pounceRange マス先から、ぴょんと主人公の隣へ飛びつき、そのまま胸ですりすり吸う（pounceEvery ターンごと）
//     じゃれつき   … 主人公が「どきどき（flustered）」の間、技が当たるたびに、追いすがって胸を押しつけてくる（追加の吸収）
//   むちむち小悪魔
//     視線ロック   … gazeMax（3）で満ちると、動けない pinTurns ターン。その隙に、隣へ寄ってヒップアタック（combat.curvyLunge）
//     見とれ狙い   … 主人公が「目が離せない（gazeLocked）」の間、技の威力 ×lockedMul
import { chebyshev } from '../dungeon/gridMath.js';

export const reworkMethods = {
  /** 敵の番（exploration.actEnemy から）。動いたら true */
  reworkAct(e) {
    if (e.speciesId === 'whimCat') return this.whimPounce(e);
    if (e.speciesId === 'blueHairGal') return this.galDash(e);
    return false;
  },

  /** 主人公のまわりの、空いている床の数（8 方向）。少ないほど、逃げ場が無い */
  heroFreeAround() {
    const hero = this.exp.hero;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && this.exp.map.isWalkable(hero.tx + dx, hero.ty + dy) && !this.exp.unitAt(hero.tx + dx, hero.ty + dy)) n += 1;
    }
    return n;
  },

  /** 青髪ギャル：追いすがりタックル（離れた主人公に、むちむちの体でぶつかって詰める） */
  galDash(e) {
    const R = this.B.rework.gal;
    const hero = this.exp.hero;
    const turn = this.exp.turnCount;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) !== 2 || (e.dashReady ?? -Infinity) > turn || this.bound || this.defeated) return false;
    if (!this.exp.map.isVisible?.(e.tx, e.ty)) return false;
    const spot = this.defeatJoinSpot?.(e);
    if (!spot) return false;
    e.dashReady = turn + R.dashEvery;
    e.moveTo(spot.x, spot.y);
    e.fromX = spot.x; e.fromY = spot.y;
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    this.exp.refresh?.();
    const th = this.theme(e);
    this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 34, text: 'にがさないよ♡ むちむちタックル！', color: th.main, size: 19 });
    this.fx({ type: 'shake', power: 0.6 });
    this.emit('se', { id: 'muchiPress', tx: e.tx, ty: e.ty, gain: 0.9 });
    this.gimmickDrain(e, R.dashMpRate, 'bust', '追いすがりタックル');
    if (Math.random() < R.dashPin) this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
    this.galStack(e, 1);
    return true;
  },

  /** 青髪ギャル：むちむちが積もる（n）。マイナスで剥がれる */
  galStack(e, n) {
    const R = this.B.rework.gal;
    const before = e.muchi ?? 0;
    e.muchi = Math.max(0, Math.min(R.stackMax, before + n));
    if (e.muchi > before && this.exp.map.isVisible?.(e.tx, e.ty)) this.fx({ type: 'callout', delay: 0.3, x: this.body(e).x, y: this.head(e).y - 50, text: `むちむち ${'●'.repeat(e.muchi)}${'○'.repeat(R.stackMax - e.muchi)}`, color: this.theme(e).main, size: 15 });
  },

  /** ふわとろ女子大生：テク上達（この階のあいだ） */
  jdLearn(e) {
    const R = this.B.rework.jd;
    if ((e.techLv ?? 0) >= R.techMax) return;
    e.techLv = (e.techLv ?? 0) + 1;
    if (e.techLv % 2 === 0 && this.exp.map.isVisible?.(e.tx, e.ty)) {
      this.fx({ type: 'callout', delay: 0.4, x: this.body(e).x, y: this.head(e).y - 50, text: `コツ、つかんできちゃった♡ テク Lv${e.techLv}`, color: this.theme(e).main, size: 16 });
    }
  },

  /**
   * 気まぐれ猫：武器をくわえている間は、2 ターンに 1 回しか動かない（取り返しやすい）。休む番なら true
   *   行商ちゃんへ売りに行くとき（combatFence.fenceAct）も同じ
   */
  whimRests(e) {
    if (e?.speciesId !== 'whimCat' || this.save.currentRun.hero?.stolenBy !== e.id) return false;
    const turn = this.exp.turnCount;
    if (e.restTurn === turn) return true;
    if ((e.lastCarryMove ?? -Infinity) >= turn - (this.B.rework.whimCat.carryMoveEvery - 1)) {
      e.restTurn = turn;
      if (Math.random() < 0.35 && this.exp.map.isVisible?.(e.tx, e.ty)) this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 30, text: 'ふみふみ……（ひと休み）', color: this.theme(e).main, size: 15 });
      return true;
    }
    e.lastCarryMove = turn;
    return false;
  },

  /** 気まぐれ猫：飛びつき */
  whimPounce(e) {
    const R = this.B.rework.whimCat;
    const hero = this.exp.hero;
    const turn = this.exp.turnCount;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    if (d < 2 || d > R.pounceRange || (e.pounceReady ?? -Infinity) > turn || this.bound || this.defeated) return false;
    if (this.save.currentRun.hero?.stolenBy === e.id) return false;   // 武器を持っている間は、逃げる
    if (!this.exp.map.isVisible?.(e.tx, e.ty)) return false;
    const spot = this.defeatJoinSpot?.(e);
    if (!spot) return false;
    e.pounceReady = turn + R.pounceEvery;
    const from = this.body(e);
    e.moveTo(spot.x, spot.y);
    e.fromX = spot.x; e.fromY = spot.y;
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    const to = this.body(e);
    const th = this.theme(e);
    this.fx({ type: 'flow', from: { x: from.x, y: from.y - 30 }, to: { x: to.x, y: to.y - 30 }, shapes: ['paw', 'heart'], colors: [th.main, '#ffffff'], count: 12, size: [5, 9], life: 0.35, glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: to.x, y: this.head(e).y - 34, text: 'にゃっ♡ とびつき！', color: th.main, size: 20 });
    this.emit('se', { id: 'catPurr', tx: e.tx, ty: e.ty, gain: 0.9 });
    this.emit('anim', { unit: e, tag: 'skill_sexyPose', delay: 0.2 });
    this.exp.refresh?.();
    this.gimmickDrain(e, R.pounceMpRate, 'bust', 'とびつき・胸ですりすり');
    this.handleEvents(this.conditions.addStatus('flustered', R.flusterTurns), e, null);
    this.speak(e, ['つかまえたにゃ♡ ……ほら、やわらかいでしょ？', 'すりすり……♡ 逃げちゃだめにゃ', 'にゃーん♡ ぎゅーってしてあげる'][Math.floor(Math.random() * 3)]);
    return true;
  },

  /** 技が当たったあと（gimmickAfterHit から）：気まぐれ猫のじゃれつき */
  reworkAfterHit(pl) {
    const { e, def } = pl;
    if (!e || !def || pl.blocked || this.defeated) return;
    if (e.speciesId === 'blueHairGal') this.galStack(e, 1);   // むちむちが積もる
    if (e.speciesId === 'chapatsuJD') this.jdLearn(e);        // テク上達
    if (this.bound) return;
    if (e.speciesId !== 'whimCat' || def.category === 'bind' || pl.ctx?.whimChain) return;
    if (!this.conditions.has('flustered')) return;
    const turn = this.exp.turnCount;
    if (e.whimChainTurn === turn) return;   // 1 ターンに 1 回
    e.whimChainTurn = turn;
    const R = this.B.rework.whimCat;
    this.later(0.6, () => {
      if (!this.exp.units.includes(e) || this.bound || this.defeated) return;
      if (chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1) return;
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 30, text: 'じゃれつき♡', color: this.theme(e).main, size: 18 });
      this.gimmickDrain(e, R.chainMpRate, 'bust', 'じゃれついて、胸を押しつけられた');
    });
  },

  /** 技の威力（gimmickPowerMul から）：むちむち小悪魔の見とれ狙い */
  reworkPowerMul(e) {
    const R = this.B.rework;
    if (e?.speciesId === 'curvyLittleDevil' && this.conditions.has('gazeLocked')) return R.curvy.lockedMul;
    if (e?.speciesId === 'blueHairGal') {
      // むちむちが積もるほど・逃げ場の無い所ほど
      const cramped = this.heroFreeAround() <= R.gal.crampedFree ? R.gal.crampedMul : 1;
      return (1 + R.gal.stackPer * (e.muchi ?? 0)) * cramped;
    }
    if (e?.speciesId === 'chapatsuJD') {
      const melt = this.conditions.has('limp') || this.conditions.has('tempted') ? R.jd.meltMul : 1;
      return (1 + R.jd.techPer * (e.techLv ?? 0)) * melt;
    }
    return 1;
  },

  /** 叩かれた（onEnemyDamaged から）：青髪ギャルのむちむちが 1 つ剥がれる */
  reworkDamaged(e) {
    if (e?.speciesId === 'blueHairGal' && (e.muchi ?? 0) > 0) e.muchi -= 1;
  },

  /** むちむち小悪魔：視線ロックが満ちた。動けない隙に、隣へ寄ってヒップアタック（enemyTraits の視線ロックから） */
  curvyLunge(e) {
    const R = this.B.rework.curvy;
    if (!e || !this.exp.units.includes(e) || this.bound || this.defeated) return false;
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) {
      const spot = this.defeatJoinSpot?.(e);
      if (!spot) return false;
      e.moveTo(spot.x, spot.y);
      e.fromX = spot.x; e.fromY = spot.y;
      this.exp.refresh?.();
    }
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    const b = this.body(e);
    const th = this.theme(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: '見とれてる隙に……ヒップアタック♡', color: th.main, size: 20, life: 1.6 });
    this.fx({ type: 'shake', power: 0.9 });
    this.emit('se', { id: 'dokkan', tx: e.tx, ty: e.ty, gain: 0.9 });
    this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
    this.gimmickDrain(e, R.lungeMpRate, 'hip', '視線の隙のヒップアタック');
    return true;
  }
};
