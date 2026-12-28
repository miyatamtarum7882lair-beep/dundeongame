// File: src/battle/skillTypes.js
// Combat のメソッド群：技の型（技の定義の type）と、戦い方の強み（data/enemyStyles.js）。数値は balance.js の skillTypes・enemyStyle。
//   すり抜け（blink）・引き寄せ（pullHero）・時限の印（timed）・背後技（backSkill）・その気が深まる（deepen）
//   戦い方の強み：どっしりの拘束・待ち伏せの飛びつき拘束・べったりの追いすがり拘束・間合い取りの弱い拘束・
//                術師の蓄積デバフ・恥ずかしがりの遠くからの技・気まぐれの焼き付き中の技・せっかちの突進のあとの拘束
import { chebyshev } from '../dungeon/gridMath.js';
import { healShare } from './enemyStats.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { styleIdOf } from './enemyStyle.js';
import { SKILL_DEFS } from '../data/skills.js';
import { pick } from '../core/util.js';

export const skillTypeMethods = {
  /** すり抜け：主人公の背中側のマスへ一瞬で回り込む（空いていなければ、隣の空きマスへ） */
  blinkBehind(e) {
    const hero = this.exp.hero;
    const d = hero.dir ?? { dx: 0, dy: 1 };
    const cands = [[-d.dx, -d.dy], [-d.dx, 0], [0, -d.dy], [d.dy, -d.dx], [-d.dy, d.dx]]
      .filter(([dx, dy]) => dx || dy)
      .map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy }))
      .filter(({ x, y }) => (x !== e.tx || y !== e.ty) && this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y)
        && reachOk(this.exp.map, hero.tx, hero.ty, x, y));   // 2026-12-12：高台の上と下（主人公に届かないマス）へは、回り込まない
    if (!cands.length) return false;
    const from = this.body(e);
    e.moveTo(cands[0].x, cands[0].y);
    e.fromX = e.tx;
    e.fromY = e.ty;
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    const to = this.body(e);
    const th = this.theme(e);
    this.fx({ type: 'burst', x: from.x, y: from.y - 20, shapes: ['heart', 'dot'], colors: [th.main, th.glow], count: 12, speed: [40, 120], size: [4, 8], life: 0.5 });
    this.fx({ type: 'burst', x: to.x, y: to.y - 20, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffffff'], count: 14, speed: [60, 160], size: [5, 9], life: 0.6, glow: true });
    this.fx({ type: 'callout', x: to.x, y: this.head(e).y - 30, text: 'うしろ♡', color: th.main, size: 22, life: 1.0, rise: 10 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
    this.exp.refresh();
    return true;
  },

  /** 引き寄せ：主人公を、その子のほうへ n マス引き寄せる（隣で止まる。壁・ほかの子があれば止まる） */
  pullHeroToward(e, n) {
    const hero = this.exp.hero;
    let moved = 0;
    for (let i = 0; i < n; i++) {
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1) break;
      const nx = hero.tx + Math.sign(e.tx - hero.tx);
      const ny = hero.ty + Math.sign(e.ty - hero.ty);
      if (!this.exp.map.isWalkable(nx, ny) || this.exp.unitAt(nx, ny)) break;
      if (!climbOk(this.exp.map, hero.tx, hero.ty, nx, ny)) break;   // 2026-12-12：段差の上へは、引き上げない（下へは落ちる）
      hero.moveTo(nx, ny);
      moved += 1;
    }
    if (!moved) return 0;
    hero.setDir(Math.sign(e.tx - hero.tx), Math.sign(e.ty - hero.ty));
    this.exp.refresh();
    this.emit('heroPulled', { toward: e });
    const th = this.theme(e);
    const hb = this.body(hero);
    this.fx({ type: 'flow', from: this.body(e), to: hb, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow], count: 12, size: [5, 9], life: 0.5, glow: true });
    this.fx({ type: 'callout', se: ['chainTug', 0.8], x: hb.x, y: this.head(hero).y - 50, text: '――引き寄せられる', color: '#ffd6ec', size: 18, life: 1.2 });
    return moved;
  },

  /** 時限の印：使うと印だけを付ける。turns ターン後に発動（exploration.actEnemy → fireTimed） */
  armTimed(e, skillId) {
    const T = SKILL_DEFS[skillId]?.timed;
    e.timed = { skillId, fireTurn: this.exp.turnCount + T.turns, radius: T.radius, left: T.turns };
    this.actedThisTurn = true;
    const th = this.theme(e);
    const hb = this.body(this.exp.hero);
    this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
    this.fx({ type: 'ring', x: hb.x, y: hb.y + 30, r: 46, squash: 0.45, color: th.main, width: 4, alpha: 0.85, life: 1.0 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 60, text: `${T.turns} ターン後に……♡`, color: th.main, size: 20, life: 1.6, rise: 8 });
    this.emitSkillName(e, skillId, 0.9);
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty });
    this.emit('log', 'timedArmed', { name: e.name, skill: this.skillLabel(skillId, e), turns: T.turns, radius: T.radius });
    return true;
  },

  /** 時限の印が発動する番か。発動したら true（その子の番は、それで終わり） */
  fireTimed(e) {
    const t = e.timed;
    if (!t || this.exp.turnCount < t.fireTurn || this.bound || this.defeated) return false;
    e.timed = null;
    const hero = this.exp.hero;
    // sight：発動のとき、その子から見えていなければ外れる（物陰に隠れる。角の女帝さまの号令）
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > t.radius || (SKILL_DEFS[t.skillId]?.timed?.sight && !this.exp.map.isVisible(e.tx, e.ty))) {
      this.emit('log', 'timedMissed', { name: e.name, skill: this.skillLabel(t.skillId, e) });
      if (this.exp.map.isVisible?.(e.tx, e.ty)) this.speak(e, pick(['あら……離れちゃった', 'ちぇ、届かなかった。印、ちゃんと見てたんだ？', 'ふーん、逃げるの上手だね♡ 次はもっと近くで', 'せっかく溜めてたのに……もう、いじわる', 'よけられちゃった♡ でも、ちょっと残念そうな顔してない？']));
      return false;
    }
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    this.useSkill(e, t.skillId, { timedFire: true, preFlashed: true });
    return true;
  },

  /** 貸し付け：回復してくれた分を、turns ターン後に mul 倍で取り立てる（exploration.actEnemy → collectLoan） */
  openLoan(e, healed, L) {
    const amount = Math.round(healed * L.mul);
    e.loan = { amount, dueTurn: this.exp.turnCount + L.turns, left: L.turns };
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', se: ['coinTribute', 0.7], delay: 0.9, x: hb.x, y: this.head(this.exp.hero).y - 90, text: `貸しね♡ ${L.turns} ターン後に、我慢 ${amount} で返してもらう`, color: this.theme(e).main, size: 18, life: 2.2 });
    this.emit('log', 'loanOpened', { name: e.name, amount, turns: L.turns });
  },

  /** 貸し付けの取り立て：払えるだけ MP を吸い、払えなければ、そのまま捕まえる。取り立てたら true（その子の番は終わり） */
  collectLoan(e) {
    const L = e.loan;
    if (!L || this.exp.turnCount < L.dueTurn || this.bound || this.defeated || this.solo) return false;
    e.loan = null;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(e);
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
    const pay = Math.min(this.mpRoom(), this.afterglowCut(L.amount));
    this.hs.mp -= pay;
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: this.head(e), shapes: ['heart', 'dot'], colors: [th.main, '#ffd6ec'], count: 22, size: [5, 9], life: 0.8, glow: true });
    this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: hy - 40, text: `取り立て我慢 -${pay}`, style: 'mp', big: true });
    this.later(0.2, () => this.speak(e, pay >= L.amount ? pick(['ちゃんと返してくれて、えらいね♡', 'はい、返済完了♡ ……また貸してあげるね？', '利子つきで、きっちり。いい子だね', 'ふふ、借りたら返す。……払うとき、ちょっと嬉しそうだったよ？']) : pick(['足りないの？ ……じゃあ、体で払ってもらおうかな♡', 'あれ、足りないね。残りは、捕まえて取り立てるね', '返せないなら、しかたないよね？ 抱きしめて回収♡', '借りたのに払えないの？ ……ふふ、逃がさないよ'])));
    this.emit('log', 'loanCollected', { name: e.name, amount: pay, short: pay < L.amount });
    // 払いきれない（または MP が尽きた）：その子に捕まる
    if (pay < L.amount || this.mpSpent()) this.mpZeroCapture(e);
    this.actedThisTurn = true;
    this.emit('persist');
    return true;
  },

  /** 祈り：まわりの仲間（自分も）の HP を癒やす */
  healAlliesBy(e, H) {
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.hp >= u.maxHp || chebyshev(u.tx, u.ty, e.tx, e.ty) > H.range) continue;
      const n = Math.min(u.maxHp - u.hp, Math.round(u.maxHp * H.rate * healShare(u, this.B)));
      u.hp += n;
      const b = this.body(u);
      this.fx({ type: 'damage', delay: 0.4, x: b.x, y: this.head(u).y - 10, text: `HP +${n}`, style: 'heal' });
      this.fx({ type: 'burst', delay: 0.3, x: b.x, y: b.y - 24, shapes: ['heart', 'star'], colors: ['#fff6c8', this.theme(u).main], count: 8, speed: [30, 90], size: [4, 7], life: 0.8, gravity: -50 });
    }
  },

  /** その気が深まる：同じ状態が付いているところに当たると、残りターンが積み重なる（上限 maxTurns） */
  deepenStatus(def) {
    if (!def.deepen || !def.status) return false;
    const st = this.conditions.run.statuses.find((s) => s.id === def.status.id);
    if (!st) return false;
    const max = this.B.skillTypes.deepen.maxTurns;
    const before = st.turns;
    st.turns = Math.min(max, st.turns + def.status.turns);
    if (st.turns <= before) return false;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', se: ['debuffDeepen', 0.7], delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 80, text: `もっと、その気に……（あと ${st.turns} ターン）`, color: '#ff7ac8', size: 18, life: 1.4 });
    return true;
  },

  /** 技の威力に掛かる、技の型と戦い方の倍率 */
  skillTypeMul(e, def, flags) {
    const { B } = this;
    let mul = 1;
    if (def.backSkill) mul *= flags.backstab ? B.skillTypes.back.backMul : B.skillTypes.back.frontMul;
    const style = styleIdOf(e.speciesId);
    const S = B.enemyStyle[style] ?? {};
    const hero = this.exp.hero;
    if (style === 'shy' && chebyshev(e.tx, e.ty, hero.tx, hero.ty) >= S.farFrom) mul *= S.farMul;
    if (style === 'tease' && this.save.currentRun.charmBurn?.speciesId === e.speciesId && this.conditions.has('charmBurn')) mul *= S.burnSkillMul;
    return mul;
  },

  /** 技で溜まる蓄積デバフの倍率（術師） */
  styleCondMul(e) {
    const S = this.B.enemyStyle[styleIdOf(e.speciesId)];
    return S?.condMul ?? 1;
  },

  /** 技の射程（間合い取りは、離れて使う技の射程が伸びる） */
  styleRangeAdd(e, range) {
    const S = this.B.enemyStyle[styleIdOf(e.speciesId)];
    return range >= 2 ? S?.rangeAdd ?? 0 : 0;
  },

  /**
   * 拘束が始まったとき：戦い方の強み
   *   どっしり：抜けにくく、よく吸う／間合い取り：吸う力が弱い／待ち伏せ：飛びついて始まった拘束は抜けにくい
   *   べったり：抜け出された直後に捕まえ直した「追いすがり」の拘束は、長く抜けにくい
   */
  applyBindStyle(e, choiceResult) {
    const bound = this.bound;
    if (!bound) return;
    const style = styleIdOf(e.speciesId);
    const S = this.B.enemyStyle[style] ?? {};
    let esc = S.bindEscapeMul ?? 1;
    const drain = S.bindDrainMul ?? 1;
    const hb = this.body(this.exp.hero);
    const th = this.theme(e);
    if (style === 'ambush' && choiceResult?.answer === 'charge') {
      esc *= S.pounceEscapeMul;
      this.fx({ type: 'callout', se: ['landLight', 1], delay: 0.4, x: hb.x, y: this.head(this.exp.hero).y - 120, text: '飛びつかれて、がっちり捕まった', color: th.main, size: 20, life: 1.6 });
    }
    if (style === 'cling' && e.escapedAt != null && this.exp.turnCount - e.escapedAt <= S.recatchTurns) {
      esc *= S.recatchEscapeMul;
      bound.recatch = true;
      this.later(0.5, () => this.speak(e, pick(['ほら、捕まえた♡ ……今度は、離してあげない', 'ふりほどいたって、すぐ追いつくよ？', 'おかえり♡ 離れてたの、ほんのちょっとだったね', 'また捕まった。……ほんとは、待ってたでしょ？', 'さっきより、ぎゅーってしてあげる♡'])));
      this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(this.exp.hero).y - 120, text: '追いすがられて、捕まえ直された', color: th.main, size: 20, life: 1.6 });
      this.emit('log', 'clingRecatch', { name: e.name });
    }
    bound.styleEscapeMul = esc;
    bound.choiceDrainMul = (bound.choiceDrainMul ?? 1) * drain;
  },

  /** 拘束から抜け出した：べったりの子は、それを覚えている（追いすがり） */
  onBindEscaped(bound) {
    for (const b of bound?.binders ?? []) b.unit.escapedAt = this.exp.turnCount;
  }
};
