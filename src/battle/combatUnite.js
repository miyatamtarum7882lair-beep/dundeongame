// File: src/battle/combatUnite.js
// Combat のメソッド群：ユナイト攻撃（二人の連携）・メイドの呼び出し。combat.js から Combat.prototype へ取り込む。
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { partnerReady, uniteTypeFor } from './pairBond.js';
import { ENEMY_GROUPS, sharedGroup } from '../data/enemyGroups.js';
import { conditionOfRace } from './economy.js';
import { unitsLevelDrainMul } from './drainLevel.js';
import { perkMul, perkMulMax } from './enemyPerks.js';

export const uniteMethods = {
  tryUnite(e) {
    if (!this.bound || this.bound.binders.length >= this.B.bound.maxBinders) return false;
    if (e.bonding) return false;
    const def = ENEMIES_BY_ID[e.speciesId];
    const SJ = this.B.sameAttrJoin;
    // いま責められている部位（いちばん多い部位）。同じ部位の拘束技を持つ子は加わりやすく、その部位で拘束してくる
    const main = this.charmTierOf().attr;
    const binds = def.bindSkills.filter((id) => SKILL_DEFS[id]);
    const sameSkill = main ? binds.find((id) => SKILL_DEFS[id].attr === main) : null;
    const skillId = sameSkill ?? binds[0];
    let attrOverride = null;
    if (main && !sameSkill && charmAttrsOf(e.speciesId).includes(main) && Math.random() < SJ.switchChance) attrOverride = main;
    const chance = this.B.bound.uniteChance * (sameSkill || attrOverride ? SJ.chanceMul : 1) * perkMul(this.p, e.speciesId, 'callFriends');
    // 絆を結んだ相方が拘束していれば、必ず息を合わせて加わる（ユナイト拘束）
    const partner = e.bondPartner && this.bound.binders.find((b) => b.unit === e.bondPartner);
    if (!skillId || (!partner && Math.random() >= chance)) return false;
    const ok = this.addBoundBinder(e, skillId, true, attrOverride);
    if (ok && partner) {
      const me = this.bound.binders.find((b) => b.unit === e);
      me.unite = true;
      partner.unite = true;
      this.uniteFlourish(partner.unit, e, true);
    }
    return ok;
  },

  // ---- ユナイト攻撃（二人の連携）----
  // 種類：同じまとまり（enemyGroups.js）の二人はそのまとまりの専用技、それ以外はこすり合わせた部位の技
  uniteType(a, b) {
    return uniteTypeFor(a, b, (x, y) => {
      const g = sharedGroup(x, y);
      return g ? ENEMY_GROUPS[g] : null;
    });
  },

  // 二人の見せ場の演出。bindJoin = 拘束中に相方が加わったとき
  uniteFlourish(a, b, bindJoin = false) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ta = this.theme(a);
    const tb = this.theme(b);
    const type = this.uniteType(a, b);
    const name = type.name;
    this.emit('skillName', { key: `unite:${a.id}:${b.id}`, title: `ユナイト：${name}`, sub: `${a.name} × ${b.name}${type.group ? `（${type.group}）` : ''}`, attr: (a.bondAttrs ?? [])[0], color: ta.main, holdSec: 1.4 });
    this.emit('se', { id: 'uniteStrike', tx: a.tx, ty: a.ty });
    for (const [u, th] of [[a, ta], [b, tb]]) {
      const ub = this.body(u);
      this.fx({ type: 'glyph', x: ub.x, y: ub.y + 42, style: 'heart', color: th.main, sub: th.glow, r: 48, life: 1.2, spin: 2 });
      this.fx({ type: 'flow', delay: 0.15, from: this.head(u), to: { x: hb.x, y: hb.y - 20 }, shapes: ['heart', 'heartLine'],
        colors: [th.main, th.glow, '#ffd6ec'], count: 16, life: 0.5, spanSec: 0.3, arc: 40, size: [6, 11], glow: true });
    }
    this.fx({ type: 'swirl', delay: 0.4, x: hb.x, y: hb.y - 20, shapes: ['heart', 'heart', 'heartLine'], colors: [ta.main, tb.main, '#ffd6ec'],
      count: 22, r0: 140, r1: 20, turns: 1.5, life: 0.9, size: [7, 12], glow: true });
    this.fx({ type: 'flash', delay: 0.45, color: ta.main, alpha: 0.35 });
    this.fx({ type: 'shake', delay: 0.45, power: 1.1 });
    this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 90, text: 'せーのっ♡', color: tb.main, size: 30, wobble: 0.1, life: 1.2 });
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 50, text: bindJoin ? 'ユナイト拘束♡' : `${name}♡`, color: ta.main, size: 32, wobble: 0.08, life: 1.6 });
    if (type.line) this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: hy - 130, text: type.line, color: tb.glow, size: 20, life: 2.0 });
    this.emit('drainPulse', { strength: 1, delay: 0.45 });
    return type;
  },

  // 二人同時の攻撃：大きく吸い、二人ぶんの蓄積デバフを進め、種類ごとの効果のあと、二人がかりで拘束する
  uniteAttack(a, b) {
    const { B, hs } = this;
    const U = B.unite;
    this.actedThisTurn = true;
    a.uniteReadyTurn = this.exp.turnCount + U.cooldownTurns;
    b.uniteReadyTurn = a.uniteReadyTurn;
    const type = this.uniteFlourish(a, b);
    this.emit('log', 'uniteAttack', { a: a.name, b: b.name, skill: type.name });
    const E = U.effects[type.effect] ?? {};
    this.later(0.55, () => {
      if (this.defeated) return;
      const scale = this.climax.drainScale() * this.buffs.mult('drainTaken') * this.conditions.mult('drainTaken')
        * (a.bondPower ?? 1) * (b.bondPower ?? 1) * (a.bondPartner === b ? 1 : U.groupPowerMul)
        * perkMulMax(this.p, [a, b], 'uniteBreath')   // 永続能力：二人の息
        * unitsLevelDrainMul([a, b], B);   // 敵のレベル
      const mp = Math.min(this.mpRoom(), Math.round(B.battle.mpDrainBase * U.mpRate * (E.mp ?? 1) * scale));
      hs.mp -= mp;
      const res = this.drainHeroExp(U.expRate * (E.exp ?? 1) * scale);
      const hb = this.body(this.exp.hero);
      const hy = this.head(this.exp.hero).y;
      if (mp > 0) this.fx({ type: 'damage', x: hb.x, y: hy - 26, text: `MP -${mp}`, style: 'mp', big: true });
      if (res.lost > 0) this.fx({ type: 'damage', x: hb.x, y: hy - 56, text: `EXP -${res.lost}`, style: 'exp', big: true });
      for (const u of [a, b]) {
        this.gainDrainExperience(u, (mp + res.lost) / 2);
        const condId = conditionOfRace(u.speciesId);
        if (condId) this.handleEvents(this.conditions.gain(condId, U.condGain * (E.cond ?? 1), { floorKey: this.floorKey() }), u, null);
      }
      this.uniteEffect(type, a, b);
      if (this.mpSpent()) this.emit('log', 'mpEmpty', {});
      this.emit('persist');
    });
    if (E.noBind) return;
    // 続けて、二人がかりで拘束する
    this.later(E.bindDelay ?? 1.2, () => {
      if (this.defeated || this.bound || this.climax.blocksBinding()) return;
      if (!this.exp.units.includes(a) || !this.exp.units.includes(b)) return;
      const bindA = ENEMIES_BY_ID[a.speciesId]?.bindSkills.find((id) => SKILL_DEFS[id]);
      const bindB = ENEMIES_BY_ID[b.speciesId]?.bindSkills.find((id) => SKILL_DEFS[id]);
      if (!bindA || !bindB) return;
      const hero = this.exp.hero;
      if (chebyshev(b.tx, b.ty, hero.tx, hero.ty) > 1) this.exp.stepToward?.(b);
      this.startBound(a, bindA, true, { answer: 'unite', drainMul: U.bindDrainMul * (E.bindDrain ?? 1) });
      if (!this.bound) return;
      this.bound.binders[0].unite = true;
      this.bound.surrenderRate = Math.min(1, this.bound.surrenderRate + (E.surrender ?? 0));
      if (chebyshev(b.tx, b.ty, hero.tx, hero.ty) <= 1 && this.addBoundBinder(b, bindB)) {
        const me = this.bound.binders.find((x) => x.unit === b);
        if (me) me.unite = true;
      }
      this.refreshBoundRequirement();
    });
  },

  // 連携攻撃の種類ごとの追加効果
  uniteEffect(type, a, b) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ta = this.theme(a);
    const add = (id, turns) => this.handleEvents(this.conditions.addStatus(id, turns), a, null);
    switch (type.effect) {
      case 'chorus':   // メイド隊：呼び鈴で仲間が集まり、声をそろえる
        this.callMaids(a);
        this.emit('se', { id: 'maidChorus', clear: true });
        add('exhausted', 3);
        break;
      case 'rush':     // バニーズ：左右から飛び込み、転ばせる
        add('tripped', 1);
        this.fx({ type: 'speedLines', x: hb.x, y: hb.y, color: ta.main, count: 70, alpha: 0.6 });
        break;
      case 'whisper':  // 小悪魔：左右の耳から囁き。音がこもり、集中が切れる
        add('unfocused', 4);
        this.emit('uniteWhisper', { sec: 3 });
        this.fx({ type: 'callout', x: hb.x - 110, y: hy - 10, text: 'びゅー……♡', color: ta.main, size: 22, life: 1.8 });
        this.fx({ type: 'callout', delay: 0.3, x: hb.x + 110, y: hy - 10, text: 'だしちゃえだしちゃえ……♡', color: this.theme(b).main, size: 20, life: 1.8 });
        this.fx({ type: 'wash', color: ta.main, alpha: 0.3, mode: 'edge', life: 2.4 });
        break;
      case 'doubleDrain':   // サキュバス：二重の吸精（経験値を大きく）
        this.fx({ type: 'swirl', x: hb.x, y: hy, shapes: ['dot', 'heart'], colors: ['#c08bff', ta.main], count: 30, r0: 120, r1: 10, turns: 2, life: 1.4, size: [4, 8], glow: true });
        break;
      case 'judgment':      // シスター：二人のカウントダウン
        ['ご', 'よん', 'さん', 'に', 'いち', 'ぜろ。'].forEach((t, i) => this.fx({ type: 'callout', delay: i * 0.3, x: hb.x, y: hy - 40, text: t, color: ta.main, size: 54, life: 0.32, wobble: 0 }));
        this.emit('se', { id: 'zeroDrop', delay: 1.6 });
        add('cowed', 3);
        break;
      case 'command':       // 高貴な二人：二重命令で服従
        add('obedient', 4);
        break;
      case 'capture':       // 追跡者：逃げ場を塞ぐ
        add('cornered', 4);
        break;
      case 'lullaby':       // 甘やかし：とろとろに寝かしつける
        add('asleep', 1);
        this.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['note', 'fluff'], colors: [ta.main, '#ffffff'], count: 14, speed: [20, 60], size: [6, 10], life: 1.4, gravity: -30 });
        break;
      case 'gaze':          // 視線包囲：視線ロックが一気に溜まる
        this.save.currentRun.gazeLock = this.B.traits.gazeMax - 1;
        add('pinned', 1);
        break;
      default:
        if (type.status) add(type.status, 2);
    }
  },

  // メイド連携追跡：呼び鈴で、階にいるメイドたちが集まってくる
  callMaids(caller) {
    const hero = this.exp.hero;
    let n = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u === caller || !ENEMIES_BY_ID[u.speciesId]?.maid) continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > this.B.memory.maidCallRange) continue;
      u.lured = true;
      n += 1;
      const b = this.body(u);
      this.fx({ type: 'callout', delay: 0.3 + n * 0.15, x: b.x, y: this.head(u).y - 30, text: 'はい、ただいま', color: this.theme(u).main, size: 18 });
      this.emit('se', { id: 'heelStep', tx: u.tx, ty: u.ty, delay: 0.3 + n * 0.15 });
    }
    if (n) this.emit('log', 'maidCall', { name: caller.name, count: n });
  },

  // メイドが2人以上で拘束していると、声をそろえて吸い上げる
  maidChorus(bound) {
    bound.chorusTimer = (bound.chorusTimer ?? 0) - 1;
    if (bound.chorusTimer > 0) return;
    bound.chorusTimer = 4;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: '「「経験値、だして……♡」」', color: '#ff7ab8', size: 30, wobble: 0.08, life: 1.6 });
    this.fx({ type: 'wash', color: '#ffd36b', alpha: 0.18, mode: 'edge', life: 1.2 });
    this.emit('se', { id: 'maidChorus', clear: true });
  },

  // この敵が、いまユナイト攻撃できる相方。絆を結んだ相手が最優先、いなければ近くにいる同じまとまりの仲間
  unitePartnerFor(e, dist) {
    const U = this.B.unite;
    if (dist > 1 || this.bound || this.climax.blocksBinding()) return null;
    if ((e.uniteReadyTurn ?? 0) > this.exp.turnCount) return null;
    const hero = this.exp.hero;
    const ok = (p) => p && p !== e && p.hp > 0 && !p.bonding && !(p.stunTurns > 0) && (p.uniteReadyTurn ?? 0) <= this.exp.turnCount
      && chebyshev(p.tx, p.ty, hero.tx, hero.ty) <= U.partnerRange;
    const bonded = partnerReady(e, this.exp.units);
    if (ok(bonded)) return Math.random() < U.chance ? bonded : null;
    const mates = this.exp.units.filter((u) => u.kind === 'enemy' && ok(u) && sharedGroup(e.speciesId, u.speciesId));
    if (!mates.length || Math.random() >= U.groupChance) return null;
    return mates[Math.floor(Math.random() * mates.length)];
  },
};
