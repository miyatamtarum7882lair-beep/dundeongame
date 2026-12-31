// File: src/battle/combatElite.js
// エリート個体：ときどき現れる、オーラをまとった強い子。どの種族でもなりうる（種族の格ではなく、その個体だけ）。
// みなタフ（主人公から受けるダメージが減る）で、さらに厄介な能力を 1〜3 つ持つ（balance.js の elite.traits。深い階ほど多い）。
// 硬さは重なっても elite.minDamageMul より下がらない（倒せなくならないように）。
// 見た目はオーラ（ui/dungeonView.js）と頭上の札（ui/enemyLabels.js）、ミニマップでは、見えていなくても場所が分かる（ui/minimap.js）。
// あわせて、敵の HP の回復は「主人公が絶頂したとき、絶頂させた子が最大 HP の半分」だけ（enemyClimaxHeal）。
import { chebyshev } from '../dungeon/gridMath.js';
import { healShare } from './enemyStats.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { hasAbility } from './combatAdventurer.js';
import { conditionOfRace } from './economy.js';
import { styleToughMul } from './enemyStyle.js';
import { stageCfg } from '../data/stages.js';
import { pickLine } from '../core/util.js';
import { isCopy } from './unitQuery.js';

// 階段番が引き止めるときの、ひとこと（どの子が言ってもよい形）
const TOLL_LINES = ['だーめ♡ ここを通るなら、通行料をもらわないと', 'もう次の階？ ……払うもの、払ってからね♡', '階段は、わたしの前を通らないと行けないよ？', 'ただで通れると思った？ ……ひとくち、ちょうだい'];

export const isElite = (u) => Boolean(u?.elite);
export const eliteHas = (u, trait) => Boolean(u?.elite) && (u.elite.traits ?? [u.elite.trait]).includes(trait);
/** その子のエリート能力（並び） */
export const eliteTraitsOf = (u) => (u?.elite ? (u.elite.traits ?? [u.elite.trait]).filter(Boolean) : []);
/** 能力の名前（「・」でつなぐ） */
export function eliteTraitNames(B, u) {
  return eliteTraitsOf(u).map((id) => B.elite.traits[id]?.name ?? id).join('・');
}

/**
 * 硬さ（もとは「受けるダメージの倍率」だったもの）。いまは受けるダメージを減らさず、その逆数だけ HP を増やす（syncToughHp）
 *   エリート・しぶとさ・鉄壁・戦士の体力・戦い方・強敵の守り・相乗効果のかばいあい・エリートの守護・女中頭・先輩など
 */
export function toughMulOf(c, u) {
  const B = c.B;
  let mul = u.toughMul ?? 1;
  if (isElite(u)) mul *= B.elite.toughMul;
  if (hasAbility(u, 'ironWall')) mul *= B.fallenAbility.ironWall.damageMul;
  if (hasAbility(u, 'vigorous')) mul *= B.fallenAbility.vigorous.damageMul;
  mul *= styleToughMul(c, u);   // 戦い方（どっしり・群れたがり など）
  mul *= c.gimmickShieldMul?.(u) ?? 1;   // 強敵の守り（谷間ドーム・むちむち）
  mul *= c.synergyGuardMul?.(u) ?? 1;    // 相乗効果：かばいあい
  // まわりの子を守る：エリートの「守護」（自分には効かない）
  let guard = 1;
  for (const o of c.exp.units) {
    if (o === u || o.kind !== 'enemy' || o.hp <= 0) continue;
    const d = chebyshev(o.tx, o.ty, u.tx, u.ty);
    if (eliteHas(o, 'guardian') && d <= B.elite.traits.guardian.range) guard = Math.min(guard, B.elite.traits.guardian.damageMul);
  }
  // どれだけ重なっても、ここより硬くはならない（エリート・鉄壁・守護・しぶとさ・戦い方が重なって、倒せなくなるのを防ぐ）
  return Math.max(B.elite.minDamageMul ?? 0, mul * guard);
}

/**
 * 硬さを HP に置き換える：硬さ ×0.5 なら HP ×2。硬さが変わったら（エリートになった・守りが切れた など）、残りの割合を保ったまま HP を合わせる
 * 狐の分身・人混み・幻は、本体の HP（硬さの入った数）を写すので、合わせない
 */
export function syncToughHp(c, u) {
  if (!u || u.kind !== 'enemy' || (isCopy(u) && !u.clone)) return;
  const f = 1 / toughMulOf(c, u);
  const cur = u.hpToughF ?? 1;
  if (Math.abs(f - cur) < 1e-6) return;
  const k = f / cur;
  u.maxHp = Math.max(1, Math.round(u.maxHp * k));
  if (u.hp > 0) u.hp = Math.min(u.maxHp, Math.max(1, Math.round(u.hp * k)));
  u.hpToughF = f;
}

/** 主人公から受けるダメージの倍率：もう減らさない（硬さは HP で出す。呼ばれたときに HP を合わせる） */
export function damageTakenMul(c, u) {
  syncToughHp(c, u);
  return c.talentGuardMul?.(u) ?? 1;   // 素質「攻撃が通りにくい」：はじめの何回か（2026-12-31。combatTalents.js）
}

export const eliteMethods = {
  /**
   * この子をエリートにする。trait：能力の id（1 つ・並び）。省くと、階に応じて 1〜3 つをランダムに
   * すでにエリートなら、能力を足す
   */
  makeElite(e, trait = null) {
    const list = Array.isArray(trait) ? trait : trait ? [trait] : null;
    e.elite ??= { trait: null, traits: [], called: false };
    e.elite.traits ??= e.elite.trait ? [e.elite.trait] : [];
    const n = list ? 0 : this.eliteTraitCount();
    for (const id of list ?? []) this.addEliteTrait(e, id);
    for (let i = 0; i < n; i++) this.addEliteTrait(e);
    syncToughHp(this, e);   // エリートの硬さは、HP で
    return e;
  },

  /** エリートの能力の数（深い階ほど、2 つ目・3 つ目がつきやすい） */
  eliteTraitCount() {
    const C = this.B.elite.traitCount;
    const floor = this.save.currentRun?.floor ?? 1;
    let n = 1;
    if (Math.random() < C.second + C.perFloor * (floor - 1)) {
      n += 1;
      if (Math.random() < C.third + C.perFloor * (floor - 1)) n += 1;
    }
    return n;
  },

  /** 能力を 1 つ足す（id を省くと、まだ持っていない能力からランダム）。足した id を返す */
  addEliteTrait(e, id = null) {
    const T = this.B.elite.traits;
    e.elite ??= { trait: null, traits: [], called: false };
    e.elite.traits ??= e.elite.trait ? [e.elite.trait] : [];
    const have = e.elite.traits;
    if (!id) {
      const left = Object.keys(T).filter((k) => !have.includes(k) && !(k === 'stairGuard' && (e.lured || e.pursuer)));
      if (!left.length) return null;
      id = left[Math.floor(Math.random() * left.length)];
    }
    if (have.includes(id) || !T[id]) return null;
    have.push(id);
    e.elite.trait = have[0];
    if (id === 'leech') e.bondPower = (e.bondPower ?? 1) * T.leech.mul;   // 吸精：吸う力が強い（拘束・技）
    return id;
  },

  /** エリート能力による、その子の吸う量の倍率（昂り・美食家・群れの長） */
  eliteDrainMul(u) {
    const T = this.B.elite.traits;
    let mul = 1;
    if (eliteHas(u, 'frenzy') && u.hp <= u.maxHp * T.frenzy.below) mul *= T.frenzy.mul;
    if (eliteHas(u, 'gourmet')) mul *= Math.min(T.gourmet.max, 1 + T.gourmet.per * Math.floor(this.expDensity() / T.gourmet.step));
    for (const o of this.exp?.units ?? []) {
      if (o === u || o.hp <= 0 || !eliteHas(o, 'packLeader')) continue;
      if (chebyshev(o.tx, o.ty, u.tx, u.ty) <= T.packLeader.range) { mul *= T.packLeader.mul; break; }
    }
    return mul;
  },

  /** エリートの出やすさ（2026-12-28：ステージごとに、balance.stages[id].elite で floorChance・perFloor・secondMul・maxPerFloor・reinforceChance を上書き） */
  eliteFloorCfg() {
    const boss = this.exp.bossFloorCfg?.();   // ボスの階：エリートは elites 人まで（2026-12-28）
    return { ...this.B.elite, ...(stageCfg(this.B, this.save.currentRun?.stageId)?.elite ?? {}), ...(boss ? { maxPerFloor: boss.elites } : {}) };
  },

  /** 階の始まり：出た子のなかから、ときどきエリートを選ぶ（深い階ほど出やすい） */
  rollFloorElites(enemies) {
    const E = this.eliteFloorCfg();
    const floor = this.save.currentRun?.floor ?? 1;
    const pool = enemies.filter((e) => e && !e.elite && !e.dojoRole && !e.comboId);
    let n = 0;
    for (let i = 0; i < E.maxPerFloor && pool.length; i++) {
      const chance = (E.floorChance + E.perFloor * (floor - 1)) * (i ? E.secondMul : 1);
      if (Math.random() >= chance) break;
      const e = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      this.makeElite(e);
      n += 1;
    }
    return n;
  },

  /** 援軍・声を聞きつけた子：まれにエリート（階の上限まで） */
  rollReinforceElite(e) {
    const E = this.eliteFloorCfg();
    if (!e || e.elite) return false;
    const now = this.exp.units.filter((u) => u.kind === 'enemy' && u.elite).length;
    if (now >= E.maxPerFloor || Math.random() >= E.reinforceChance) return false;
    this.makeElite(e);
    if (this.exp.map.isVisible(e.tx, e.ty)) this.eliteNotice(e);
    return true;
  },

  /** 主人公がはじめてエリートを見た：知らせる */
  eliteNotice(e) {
    if (!e.elite || e.elite.noticed) return;
    e.elite.noticed = true;
    const T = this.B.elite.traits;
    const ids = eliteTraitsOf(e);
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: `エリート・${eliteTraitNames(this.B, e)}`, color: '#ffd36b', size: 22, life: 1.6 });
    this.fx({ type: 'ring', x: b.x, y: b.y + 30, r: 70, squash: 0.45, color: '#ffd36b', width: 4, alpha: 0.8, life: 0.6 });
    this.emit('se', { id: 'pairStage', tx: e.tx, ty: e.ty, gain: 0.6 });
    for (const id of ids) this.emit('log', 'eliteSeen', { name: e.name, trait: T[id]?.name ?? id, desc: T[id]?.desc ?? '' });
  },

  /** エリートの、ターンごとの能力（exploration.actEnemy の始めに） */
  eliteTurn(e) {
    if (!e.elite || e.hp <= 0) return;
    const E = this.B.elite;
    const hero = this.exp.hero;
    const seen = this.exp.map.isVisible(e.tx, e.ty);
    if (seen) this.eliteNotice(e);
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    if (eliteHas(e, 'allure') && d <= E.traits.allure.range && !this.defeated && !this.climax.isClimax()) {
      // 魅惑の香：近くにいるだけで、MP が漏れ、その子の蓄積デバフが溜まる
      const A = E.traits.allure;
      const lose = Math.min(this.mpRoom(), this.afterglowCut(Math.max(1, Math.round(this.hs.maxMp * A.mpRate * this.defMul({ soft: true })))));
      if (lose > 0) {
        this.hs.mp -= lose;
        const hb = this.body(hero);
        const th = this.theme(e);
        this.fx({ type: 'flow', from: { x: hb.x, y: this.head(hero).y + 6 }, to: this.head(e), shapes: ['heart', 'dot'], colors: [th.main, '#ffd36b'], count: 6, size: [3, 6], life: 0.7, glow: true });
        this.fx({ type: 'damage', delay: 0.1, x: hb.x + 20, y: this.head(hero).y - 14, text: `我慢 -${lose}`, style: 'mp' });
      }
      const cid = conditionOfRace(e.speciesId);
      if (cid) this.handleEvents(this.conditions.gain(cid, A.cond, { floorKey: this.floorKey() }), e, null);
    }
    if (eliteHas(e, 'regen')) {
      // 再生：数ターンごとに少し回復
      const R = E.traits.regen;
      e.elite.regenT = (e.elite.regenT ?? 0) + 1;
      if (e.elite.regenT >= R.everyTurns && e.hp < e.maxHp) {
        e.elite.regenT = 0;
        const heal = Math.min(e.maxHp - e.hp, Math.max(1, Math.round(e.maxHp * R.rate * healShare(e, this.B))));
        e.hp += heal;
        if (seen) {
          const b = this.body(e);
          this.fx({ type: 'damage', delay: 0.1, x: b.x + 22, y: this.head(e).y - 6, text: `HP +${heal}`, style: 'heal' });
          this.fx({ type: 'burst', x: b.x, y: b.y - 24, shapes: ['heart', 'dot'], colors: ['#9dffb0', '#ffd36b'], count: 8, speed: [30, 80], size: [4, 7], life: 0.8, gravity: -50 });
        }
      }
    }
    if (eliteHas(e, 'gaze') && seen && d <= E.traits.gaze.range && !this.bound && !this.defeated && !this.climax.isClimax()) {
      // 魅了の眼：目が合うと、ときどき魅了される
      const G = E.traits.gaze;
      if ((e.elite.gazeCd ?? 0) > 0) e.elite.gazeCd -= 1;
      else if (Math.random() < G.chance && !this.conditions.has('charmed')) {
        e.elite.gazeCd = G.cooldown;
        const b = this.body(e);
        const th = this.theme(e);
        this.fx({ type: 'flow', from: this.head(e), to: this.head(hero), shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd36b'], count: 10, size: [4, 7], life: 0.6, glow: true });
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: '……こっち、見て♡', color: th.main, size: 20, life: 1.3 });
        this.handleEvents(this.conditions.addStatus('charmed', 1), e, null);
        this.emit('log', 'eliteGaze', { name: e.name });
      }
    }
    this.eliteTurnMore(e, d, seen);
    if (eliteHas(e, 'caller') && !e.elite.called && seen && d <= E.traits.caller.sightRange) {
      // 呼び声：主人公を見つけると、仲間を呼ぶ（1 回だけ）
      e.elite.called = true;
      const come = this.exp.eliteCall?.(e, E.traits.caller.count) ?? 0;
      const b = this.body(e);
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: 'みんなー、こっちこっち♡', color: this.theme(e).main, size: 20, life: 1.5 });
      this.fx({ type: 'ring', x: b.x, y: b.y - 20, r: 120, color: '#ffd36b', width: 3, alpha: 0.6, life: 0.8 });
      this.emit('se', { id: 'holyChime', tx: e.tx, ty: e.ty, gain: 0.6 });
      if (come > 0) this.emit('log', 'eliteCall', { name: e.name, count: come });
    }
  },

  /** 追加の能力（手招き・投げキッスの雨・耳もとの囁き・神出鬼没・影縫い・目隠しの手・女王蜂） */
  eliteTurnMore(e, d, seen) {
    const T = this.B.elite.traits;
    const hero = this.exp.hero;
    const busy = this.bound || this.defeated || this.climax.isClimax();
    const th = this.theme(e);
    const b = this.body(e);
    const behind = (u) => (u.tx - hero.tx) * hero.dir.dx + (u.ty - hero.ty) * hero.dir.dy < 0;
    if (eliteHas(e, 'shadowStep') && !busy && d === 1 && !behind(e) && Math.random() < T.shadowStep.chance) {
      // 影縫い：主人公の背後へ、すっと回り込む
      const x = hero.tx - hero.dir.dx;
      const y = hero.ty - hero.dir.dy;
      if ((hero.dir.dx || hero.dir.dy) && this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y) && reachOk(this.exp.map, hero.tx, hero.ty, x, y)) {   // 2026-12-12：高台の上と下には回り込まない
        const from = this.body(e);
        e.moveTo(x, y);
        e.fromX = e.tx;
        e.fromY = e.ty;
        e.setDir(hero.tx - e.tx, hero.ty - e.ty);
        this.exp.refresh();
        this.fx({ type: 'flow', from, to: this.body(e), shape: 'streak', colors: ['#2a0820', th.main], count: 10, life: 0.3, spanSec: 0.12, arc: 30, size: [6, 10] });
        this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 34, text: 'うしろ、もらった♡', color: th.main, size: 20, life: 1.2 });
        this.emit('log', 'eliteShadowStep', { name: e.name });
      }
    }
    if (eliteHas(e, 'blindfold') && !busy && d <= 1 && behind(e) && !((this.exp.blindLeft ?? 0) > 0)) {
      // 目隠しの手：背後から目をふさがれ、まわりしか見えなくなる
      if ((e.elite.blindCd ?? 0) > 0) e.elite.blindCd -= 1;
      else if (Math.random() < T.blindfold.chance) {
        e.elite.blindCd = T.blindfold.cooldown;
        this.exp.blindLeft = T.blindfold.turns + 1;   // 次の主人公の番の終わりから数える
        this.exp.refresh();
        this.fx({ type: 'wash', color: '#12000c', alpha: 0.5, mode: 'full', life: 1.2, inSec: 0.15 });
        this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 60, text: 'だーれだ♡', color: th.main, size: 30, life: 1.6, wobble: 0.08 });
        this.emit('se', { id: 'whisperPosho', tx: e.tx, ty: e.ty, gain: 0.7 });
        this.emit('log', 'eliteBlindfold', { name: e.name, turns: T.blindfold.turns });
      }
    }
    if (eliteHas(e, 'queenBee')) {
      // 女王蜂：この子がいる間、ほかの子が少しずつ回復する
      e.elite.queenT = (e.elite.queenT ?? 0) + 1;
      if (e.elite.queenT >= T.queenBee.everyTurns) {
        e.elite.queenT = 0;
        let healed = 0;
        for (const u of this.exp.units) {
          if (u === e || u.kind !== 'enemy' || u.hp <= 0 || u.hp >= u.maxHp) continue;
          const heal = Math.min(u.maxHp - u.hp, Math.max(1, Math.round(u.maxHp * T.queenBee.rate * healShare(u, this.B))));
          u.hp += heal;
          healed += 1;
          if (this.exp.map.isVisible(u.tx, u.ty)) {
            const ub = this.body(u);
            this.fx({ type: 'damage', delay: 0.1, x: ub.x + 22, y: this.head(u).y - 6, text: `HP +${heal}`, style: 'heal' });
            this.fx({ type: 'flow', from: this.head(e), to: this.head(u), shapes: ['heart', 'dot'], colors: ['#ffd36b', '#9dffb0'], count: 5, size: [3, 6], life: 0.6, glow: true });
          }
        }
        if (healed && seen) this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: 'みんな、がんばって♡', color: '#ffd36b', size: 18, life: 1.2 });
      }
    }
    if (eliteHas(e, 'beckon') && seen && !busy && d >= 2 && d <= T.beckon.range) {
      // 手招き：主人公が、その子のほうへ 1 歩引き寄せられる
      if ((e.elite.beckonCd ?? 0) > 0) e.elite.beckonCd -= 1;
      else if (Math.random() < T.beckon.chance) {
        const x = hero.tx + Math.sign(e.tx - hero.tx);
        const y = hero.ty + Math.sign(e.ty - hero.ty);
        if (this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y) && climbOk(this.exp.map, hero.tx, hero.ty, x, y)) {   // 2026-12-12：段差の上へは、引き上げない
          e.elite.beckonCd = T.beckon.cooldown;
          const from = this.body(hero);
          hero.moveTo(x, y);
          hero.fromX = hero.tx;
          hero.fromY = hero.ty;
          this.exp.refresh();
          this.fx({ type: 'flow', from, to: this.body(hero), shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd36b'], count: 8, life: 0.4, spanSec: 0.15, arc: 0, size: [4, 7] });
          this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: 'おいで、おいで♡', color: th.main, size: 20, life: 1.3 });
          this.emit('log', 'eliteBeckon', { name: e.name });
        }
      }
    }
    if (eliteHas(e, 'blowKiss') && seen && !busy && d <= T.blowKiss.range) {
      // 投げキッスの雨：離れていても、MP を吸われる
      e.elite.kissT = (e.elite.kissT ?? 0) + 1;
      if (e.elite.kissT >= T.blowKiss.everyTurns) {
        e.elite.kissT = 0;
        const lose = Math.min(this.mpRoom(), this.afterglowCut(Math.max(1, Math.round(this.hs.maxMp * T.blowKiss.mpRate * this.defMul({ soft: true })))));
        this.fx({ type: 'heartProjectile', from: this.head(e), to: this.head(hero), durSec: 0.6, arcPx: 60, size: 1.1 });
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: 'ちゅっ♡', color: th.main, size: 20, life: 1.0 });
        if (lose > 0) {
          this.hs.mp -= lose;
          const hb = this.body(hero);
          this.fx({ type: 'damage', delay: 0.6, x: hb.x, y: this.head(hero).y - 14, text: `我慢 -${lose}`, style: 'mp' });
        }
        this.emit('se', { id: 'kissAir', tx: e.tx, ty: e.ty, gain: 0.6 });
      }
    }
    if (eliteHas(e, 'whisper') && !busy && d <= T.whisper.range) {
      // 耳もとの囁き：近くにいるだけで、経験値が濃くなる
      const g = this.addDensity(T.whisper.density);
      if (g > 0 && seen) this.fx({ type: 'callout', x: this.body(hero).x + 30, y: this.head(hero).y - 30, text: 'ぽしょ……♡', color: '#c8a2ff', size: 14, life: 0.9, rise: 6 });
    }
    if (eliteHas(e, 'warp') && !busy && d >= T.warp.minDist) {
      // 神出鬼没：離れていると、ときどき、すぐそばへ現れる
      e.elite.warpT = (e.elite.warpT ?? 0) + 1;
      if (e.elite.warpT >= T.warp.everyTurns) {
        e.elite.warpT = 0;
        const x0 = e.tx, y0 = e.ty;
        this.pullToward(e, 'warp');   // 2026-12-28：光に溶けて、すぐそばの光から現れる。つづく攻めは、現れてから（2026-12-29。combatApproach.js）
        const come = e.tx !== x0 || e.ty !== y0 ? 0.45 : 0;
        this.fx({ type: 'callout', delay: come, x: this.spot(e.tx, e.ty).x, y: this.spot(e.tx, e.ty, 118).y, text: 'ばぁ♡', color: th.main, size: 22, life: 1.2 });
        this.emit('log', 'eliteWarp', { name: e.name });
      }
    }
  },

  /** 幻惑の身のこなし：通常攻撃をかわすか／甘いヴェール：最初の 1 回だけ受け流す */
  eliteDodges(e) {
    if (eliteHas(e, 'veil') && !e.elite.veilUsed) {
      e.elite.veilUsed = true;
      const b = this.body(e);
      this.emit('se', { id: 'girlMock', gain: 0.7, params: { k: 0.2 } });   // 2026-12-07：音の足りなかった場面
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: 'ふわっ……♡ 残念', color: '#ffd36b', size: 20, life: 1.2 });
      this.fx({ type: 'ring', x: b.x, y: b.y - 20, r: 50, color: '#ffe9b0', width: 4, fill: true, alpha: 0.4, life: 0.5 });
      return true;
    }
    return eliteHas(e, 'elusive') && Math.random() < this.B.elite.traits.elusive.dodge;
  },

  /** 通常攻撃を当てた：甘い棘（MP を吸い返される）・メロメロボディ（ときどきメロメロに） */
  eliteThorns(e, delay = 0) {
    if (e.hp <= 0) return;
    if (eliteHas(e, 'meromero') && !this.conditions.has('charmed') && Math.random() < this.B.elite.traits.meromero.chance) {
      // メロメロボディ：触れた体が甘くて、メロメロになる（魅了）
      const b = this.body(e);
      this.fx({ type: 'hearts', delay: delay + 0.1, x: this.body(this.exp.hero).x, y: this.head(this.exp.hero).y, count: 12, size: 1.1 });
      this.fx({ type: 'callout', se: ['heartFloat', 1], delay: delay + 0.1, x: b.x, y: this.head(e).y - 34, text: 'さわっちゃったね……♡ メロメロ♡', color: this.theme(e).main, size: 20, life: 1.4 });
      this.handleEvents(this.conditions.addStatus('charmed', this.B.elite.traits.meromero.turns), e, null);
      this.emit('log', 'eliteMeromero', { name: e.name });
    }
    if (!eliteHas(e, 'thorns')) return;
    const T = this.B.elite.traits.thorns;
    const hero = this.exp.hero;
    const back = Math.min(this.mpRoom(), this.afterglowCut(Math.max(1, Math.round(this.hs.maxMp * T.mpRate * this.defMul()))));
    if (back > 0) {
      this.hs.mp -= back;
      const hb = this.body(hero);
      this.fx({ type: 'flow', delay: delay + 0.15, from: { x: hb.x, y: this.head(hero).y + 6 }, to: this.head(e), shapes: ['heart', 'dot'], colors: [this.theme(e).main, '#ffd36b'], count: 6, size: [3, 6], life: 0.5, glow: true });
      this.fx({ type: 'damage', delay: delay + 0.25, x: hb.x - 20, y: this.head(hero).y - 30, text: `我慢 -${back}`, style: 'mp' });
    }
    const cid = conditionOfRace(e.speciesId);
    if (cid) this.handleEvents(this.conditions.gain(cid, T.cond, { floorKey: this.floorKey() }), e, null);
  },

  /** 魂の残り香：倒れた場所のまわりに、甘い香りが残る（exploration.specialTiles の soulScent） */
  eliteSoulScent(e) {
    const S = this.B.elite.traits.soulScent;
    const ex = this.exp;
    ex.specialTiles ??= [];
    let n = 0;
    for (let dy = -S.radius; dy <= S.radius; dy++) {
      for (let dx = -S.radius; dx <= S.radius; dx++) {
        const x = e.tx + dx;
        const y = e.ty + dy;
        if (!ex.map.isWalkable(x, y) || ex.specialTiles.some((t) => t.x === x && t.y === y)) continue;
        ex.specialTiles.push({ x, y, kind: 'soulScent', raceId: e.speciesId, name: e.name, color: this.theme(e).main, untilTurn: (ex.turnCount ?? 0) + S.turns });
        n += 1;
      }
    }
    if (n) this.emit('log', 'eliteSoulScent', { name: e.name, turns: S.turns });
  },

  /** 魂の残り香を踏んだ */
  soulScentStep(tile) {
    const S = this.B.elite.traits.soulScent;
    if ((tile.untilTurn ?? Infinity) <= (this.exp.turnCount ?? 0)) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const lose = Math.min(this.mpRoom(), this.afterglowCut(Math.max(1, Math.round(this.hs.maxMp * S.mpRate * this.defMul({ soft: true })))));
    if (lose > 0) {
      this.hs.mp -= lose;
      this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(hero).y - 14, text: `我慢 -${lose}`, style: 'mp' });
    }
    this.fx({ type: 'cloud', from: { x: hb.x, y: hb.y + 20 }, to: { x: hb.x, y: hb.y - 30 }, colors: [tile.color ?? '#ff7ac0', '#ffd6ec'], count: 10, r: [12, 36], life: 1.1, spread: 26, lift: 20 });
    this.fx({ type: 'callout', se: ['breathScent', 0.6], x: hb.x, y: this.head(hero).y - 50, text: `（${tile.name}の香りが……まだ残ってる）`, color: tile.color ?? '#ff7ac0', size: 17, life: 1.6 });
    const cid = conditionOfRace(tile.raceId);
    if (cid) this.handleEvents(this.conditions.gain(cid, S.cond, { floorKey: this.floorKey() }), null, null);
    this.emit('log', 'soulScentStep', { name: tile.name, mp: lose });
  },

  /** 階段番：降りようとしたら、一度だけ引き止めて技を使う（引き止めたら true。降りるのは、もう一度） */
  stairToll() {
    if (this.bound || this.defeated || this.climax.isClimax()) return false;
    const G = this.B.elite.traits.stairGuard;
    const hero = this.exp.hero;
    const e = this.exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && eliteHas(u, 'stairGuard') && !u.elite.tollDone
      && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= G.guardRange);
    if (!e) return false;
    e.elite.tollDone = true;
    this.pullToward(e, true);
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    this.speak(e, pickLine(TOLL_LINES));
    this.emit('log', 'eliteStairToll', { name: e.name });
    const sk = this.finisherSkillOf?.(e);
    if (sk) this.useSkill(e, sk, { choiceResolved: true });
    return true;
  },

  /** 置き土産：エリートを倒すと、甘い香りが弾ける */
  eliteDeath(e, delay = 0) {
    if (eliteHas(e, 'soulScent')) this.eliteSoulScent(e);
    if (!eliteHas(e, 'lastWish')) return;
    const T = this.B.elite.traits.lastWish;
    const hero = this.exp.hero;
    const lose = Math.min(this.mpRoom(), this.afterglowCut(Math.max(1, Math.round(this.hs.maxMp * T.mpRate * this.defMul({ soft: true })))));
    this.hs.mp -= lose;
    const gain = this.addDensity(T.density);
    const b = this.body(e);
    const hb = this.body(hero);
    const th = this.theme(e);
    this.fx({ type: 'cloud', delay, from: b, to: hb, colors: [th.main, '#ffd36b', '#ffd6ec'], count: 16, r: [20, 70], life: 1.4, spread: 70, lift: 16 });
    this.fx({ type: 'callout', se: ['kissDrift', 0.8], delay, x: b.x, y: this.head(e).y - 30, text: 'おみやげ、あげる……♡', color: th.main, size: 20, life: 1.4 });
    if (lose > 0) this.fx({ type: 'damage', delay: delay + 0.4, x: hb.x, y: this.head(hero).y - 20, text: `我慢 -${lose}`, style: 'mp' });
    if (gain > 0) this.densityPopup(gain, 2);
    this.emit('log', 'eliteLastWish', { name: e.name, mp: lose, density: Math.round(gain) });
  },

  /** 主人公が絶頂した：絶頂させた子たちの HP が、最大 HP の半分だけ戻る（敵の HP が戻るのは、このときだけ） */
  enemyClimaxHeal() {
    const rate = this.B.enemy.climaxHealRate;
    for (const { unit } of this.climaxBinders()) {
      if (!unit || unit.hp <= 0 || unit.hp >= unit.maxHp) continue;
      const heal = Math.min(unit.maxHp - unit.hp, Math.max(1, Math.round(unit.maxHp * rate * healShare(unit, this.B))));
      unit.hp += heal;
      if (!this.exp.units.includes(unit)) continue;
      const b = this.body(unit);
      this.fx({ type: 'damage', delay: 0.5, x: b.x + 22, y: this.head(unit).y - 6, text: `HP +${heal}`, style: 'heal' });
      this.fx({ type: 'burst', delay: 0.5, x: b.x, y: b.y - 24, shapes: ['heart', 'dot'], colors: [this.theme(unit).main, '#9dffb0'], count: 8, speed: [30, 90], size: [4, 7], life: 0.8, gravity: -50 });
    }
  }
};
