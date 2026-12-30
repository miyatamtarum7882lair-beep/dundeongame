// File: src/battle/enemy/push.js
// 敵の技が、体を動かす・床に置く：押し出し・引き寄せ・罠・こぼれた経験値
import { climbOk, reachOk } from '../../dungeon/levels.js';
import { chebyshev, slideStep } from '../../dungeon/gridMath.js';
import { clamp } from '../../core/util.js';
import { CONDITIONS, PERMANENT_STAGE_NAMES, STAGE5_NAMES, condStageLabel, STATUSES } from '../../data/conditioning.js';
import { sceneLineFor } from '../../data/enemyDialogue.js';
import { recordEvoProgress } from '../skillEvolution.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { RESIST_COLORS } from '../../data/enemyThemes.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';

export const enemyPushMethods = {
  // 主人公を、敵から離れる向きに n マス押し飛ばす
  knockHero(e, n) {
    const hero = this.exp.hero;
    const dx = Math.sign(hero.tx - e.tx);
    const dy = Math.sign(hero.ty - e.ty);
    if (!dx && !dy) return;
    const from = this.body(hero);
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const map = this.exp.map;
      const to = slideStep((x, y) => map.isWalkable(x, y), (x, y) => !this.exp.unitAt(x, y) && climbOk(map, hero.tx, hero.ty, x, y), hero.tx, hero.ty, dx, dy);   // 2026-12-12：段差の上へは、押し飛ばさない（下へは落ちる）
      if (!to) break;
      hero.moveTo(to.x, to.y);
      moved += 1;
    }
    hero.setDir(-dx, -dy);
    if (!moved) return;
    hero.fromX = hero.tx;
    hero.fromY = hero.ty;
    this.exp.refresh();
    const to = this.body(hero);
    this.fx({ type: 'flow', from, to, shape: 'streak', colors: ['#ffffff', this.theme(e).main], count: 8, life: 0.25, spanSec: 0.1, arc: 0, wobble: 4, size: [6, 10] });
    this.fx({ type: 'burst', x: to.x, y: to.y + 36, shape: 'fluff', colors: ['#ffc2dc', '#ffe3f2'], count: 8, speed: [40, 120], size: [8, 14], life: 0.6, gravity: -20 });
  },

  // 魔力漏出で漏れた分を、まとめて回収する
  collectLeaked(e, mul) {
    const hs = this.hs;
    const run = this.conditions.run;
    const leaked = run.leaked ?? 0;
    const amount = Math.min(this.mpRoom(), this.afterglowCut(Math.round(leaked * mul * this.defMul({ e }))));
    run.leaked = 0;
    const hb = this.body(this.exp.hero);
    const eb = this.body(e);
    const theme = this.theme(e);
    if (amount <= 0) {
      this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 30, text: '回収するものがありませんね', color: theme.glow, size: 18 });
      return;
    }
    hs.mp -= amount;
    this.gainDrainExperience(e, amount);
    this.emit('log', 'manaCollected', { name: e.name, amount });
    // まわりに散った魔力が、すべてメイドの手元へ吸い寄せられる
    this.fx({ type: 'swirl', x: eb.x, y: eb.y - 20, shapes: ['dot', 'heart'], colors: ['#c9a6ff', theme.main, '#ffffff'], count: 24, r0: 220, r1: 6, turns: 0.8, life: 0.9, size: [3, 6], glow: true });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x, y: eb.y - 20 }, shapes: ['dot', 'heart'], colors: ['#c9a6ff', theme.main], count: 16, life: 0.5, spanSec: 0.3, arc: 30, size: [3, 6], glow: true });
    this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 20, text: `我慢 -${amount}`, style: 'mp', big: true });
    this.emit('se', { id: 'girlMock', gain: 0.8, params: { k: 0.5 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 0.5, x: eb.x, y: this.head(e).y - 34, text: '回収完了です', color: theme.main, size: 22 });
  },

  // 主人公のまわりに罠を仕掛ける（踏むと転倒して体勢を崩す）
  placeTraps(e, n) {
    const T = this.B.traps;
    const hero = this.exp.hero;
    const traps = (this.exp.traps ??= []);
    const cells = [];
    for (let dy = -T.radius; dy <= T.radius; dy++) {
      for (let dx = -T.radius; dx <= T.radius; dx++) {
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if ((!dx && !dy) || !this.exp.map.isWalkable(x, y) || this.exp.unitAt(x, y)) continue;
        if (traps.some((t) => t.x === x && t.y === y) || this.exp.fixtureAt?.(x, y)) continue;
        cells.push({ x, y });
      }
    }
    const theme = this.theme(e);
    let placed = 0;
    for (let i = 0; i < n && cells.length && traps.length < T.max; i++) {
      const c = cells.splice(Math.floor(Math.random() * cells.length), 1)[0];
      traps.push({ x: c.x, y: c.y, species: e.speciesId, turns: T.lifeTurns, color: theme.main });
      const p = this.body({ tx: c.x, ty: c.y });
      this.fx({ type: 'glyph', delay: 0.15 * i, x: p.x, y: p.y + 42, style: 'heart', color: theme.main, sub: theme.sub, r: 30, life: 0.8 });
      placed += 1;
    }
    if (placed) this.emit('log', 'trapsSet', { name: e.name, count: placed });
  },

  // 罠を踏んだ
  triggerTrap(trap) {
    const T = this.B.traps;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const owner = this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === trap.species) ?? null;
    this.emit('se', { id: 'trapSpring', tx: hero.tx, ty: hero.ty });
    this.emit('log', 'trapTriggered', {});
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 42, style: 'heart', color: trap.color, sub: '#ffffff', r: 50, life: 0.7, spin: 4 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y + 20, shapes: ['heart', 'heartLine'], colors: [trap.color, '#ffd6ec'], count: 16, speed: [120, 260], size: [5, 9], life: 0.7, angle: -Math.PI / 2, spread: Math.PI });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 30, text: 'ひっかかった♡', color: trap.color, size: 30, wobble: 0.12 });
    this.fx({ type: 'shake', power: 0.6 });
    this.emit('anim', { unit: hero, tag: 'hit' });

    this.handleEvents(this.conditions.gain('trapHabit', T.condGain, { floorKey: this.floorKey() }), owner, 'footTrap');
    this.handleEvents(this.conditions.addStatus('offBalance', 2), owner, 'footTrap');
    this.handleEvents(this.conditions.addStatus('tripped', 1), owner, 'footTrap');
    this.emit('persist');
  },

  // 主人公の隣（前後左右）の、敵にいちばん近い空きマスへ一気に詰める（charge: 突進の見た目・'warp'：光にほどけて現れる）
  pullToward(e, charge = false) {
    const hero = this.exp.hero;
    if (Math.abs(e.tx - hero.tx) + Math.abs(e.ty - hero.ty) <= 1 && this.bindReachOk?.(e) !== false) return;
    // 2026-12-12：高台の上と下（主人公に届かないマス）には、詰めない
    const spots = [[0, -1], [1, 0], [0, 1], [-1, 0]]
      .map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy }))
      .filter(({ x, y }) => this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y) && reachOk(this.exp.map, hero.tx, hero.ty, x, y))
      .sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty));
    if (!spots.length) return;
    const x0 = e.tx, y0 = e.ty;
    e.moveTo(spots[0].x, spots[0].y);
    e.fromX = e.tx;
    e.fromY = e.ty;
    // 体の動き（2026-12-29。combatApproach.js）：突進・にじり寄り。攻めは、着いてから。前は、演出だけが先に着いていた
    const sec = this.enemyRush(e, x0, y0, charge === 'warp' ? 'warp' : charge ? 'dash' : 'slink');
    const theme = this.theme(e);
    const to = this.spot(e.tx, e.ty, 20);
    if (charge !== 'warp') this.unled(() => {
      if (charge) this.fx({ type: 'burst', delay: sec * 0.3, x: this.spot(x0, y0, 8).x, y: this.spot(x0, y0, 8).y, shape: 'fluff', colors: ['#ffc2dc', '#ffe3f2'], count: 10, speed: [60, 160], size: [10, 16], life: 0.6, gravity: -20 });
      this.fx({ type: 'burst', delay: sec * 0.92, x: to.x, y: to.y, shapes: ['heart', 'heartLine'], colors: [theme.main, theme.glow], count: 8, speed: [60, 140], size: [5, 8], life: 0.5 });
    });
    this.exp.refresh();
  },

  // 力比べ。勝てば押し返して、相手を1ターンひるませる
  rollContest(e) {
    const { B, hs } = this;
    const c = B.contest;
    let chance = c.base + (1 - e.level) * c.perLevel;   // 主人公のレベルは見ない
    if (this.conditions.has('offBalance')) chance -= c.offBalancePenalty;
    chance -= this.conditions.value('hipPressure') * c.perGauge;
    const win = Math.random() < clamp(chance, c.min, c.max);
    if (!win) {
      this.emit('log', 'contestLose', { name: e.name });
      return false;
    }
    const hero = this.exp.hero;
    const x = e.tx + Math.sign(e.tx - hero.tx);
    const y = e.ty + Math.sign(e.ty - hero.ty);
    if (this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y) && climbOk(this.exp.map, e.tx, e.ty, x, y)) { e.moveTo(x, y); this.domainShoved(e); }   // 2026-12-12：段差の上へは、押し返せない
    e.stunTurns = 1;
    this.emit('log', 'contestWin', { name: e.name });
    this.handleEvents(this.conditions.recordResist('hipPressure'), e, 'foxPushContest');
    return true;
  },

  /** 技を当てた子のチャームポイントの絵の上に出す印（src/app が絵の位置へ動かし、絵を少し長く残す）。絵が無ければ、いつもの所 */
  debuffAnchor() {
    const e = this.debuffFrom;
    return e ? { drain: e.id, hold: true } : {};
  },

  // 蓄積デバフ・状態・進化のイベントを、ログ・音・演出にする
  handleEvents(events, e, skillId) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hh = this.head(hero);
    for (const ev of events ?? []) {
      const cond = CONDITIONS[ev.id];
      switch (ev.kind) {
        case 'condWarn':
          this.emit('log', 'condWarn', { cond: cond.name, hint: cond.hint });
          this.emit('se', { id: 'conditionWarn', delay: 0.1 });
          this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hh.y - 46, text: `${cond.name} 前兆`, color: cond.color, size: 22, ...this.debuffAnchor() });
          this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hb.y, r: 60, color: cond.color, width: 3, alpha: 0.6 });
          break;
        case 'condOnset':
          this.emit('log', 'condOnset', { cond: cond.name });
          this.later(0.4, () => this.chainOnset(ev.id));   // 連鎖発症：ほかの子の蓄積ゲージも溜まる
          this.emit('se', { id: 'conditionOnset', delay: 0.1 });
          this.fx({ type: 'swirl', delay: 0.1, x: hb.x, y: hb.y - 10, shape: 'heartLine', colors: [cond.color, '#ffffff'], count: 10, r0: 30, r1: 90, turns: 0.6, life: 0.9, size: [7, 11] });
          this.fx({ type: 'wash', delay: 0.1, color: cond.color, alpha: 0.22, life: 1.0 });
          this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hh.y - 46, text: `${cond.name} 発症`, color: cond.color, size: 28, ...this.debuffAnchor() });
          break;
        case 'condDanger':
          this.emit('log', 'condDanger', { cond: cond.name });
          this.emit('se', { id: 'conditionDanger', delay: 0.2 });
          if (e && this.exp.units.includes(e)) this.speak(e, sceneLineFor(e.speciesId, 'danger'));
          this.fx({ type: 'wash', delay: 0.2, color: cond.color, alpha: 0.3, mode: 'full', life: 1.2 });
          break;
        case 'condMax':
          if (!e) break;
          this.handleEvents(recordEvoProgress(this.p, e.speciesId, skillId, SKILL_DEFS[skillId], 'debuff_max'), e, skillId);
          break;
        case 'condPermanent':
          this.emit('log', ev.stage >= 5 ? 'condStage5' : 'condPermanent', { cond: cond.name, stage: PERMANENT_STAGE_NAMES[ev.stage], special: STAGE5_NAMES[ev.id] ?? '' });
          this.deepenDebuff(`cond:${ev.id}`, condStageLabel(ev.id, ev.stage));
          if (ev.stage >= 5) this.stage5Fx(ev.id, e);
          this.emit('se', { id: 'conditionPermanent', delay: 0.3 });
          this.fx({ type: 'flash', delay: 0.3, color: cond.color, alpha: 0.35, life: 0.5 });
          this.fx({ type: 'glyph', delay: 0.3, x: hb.x, y: hb.y + 42, style: 'heart', color: cond.color, sub: '#ffffff', r: 80, life: 1.8 });
          break;
        case 'condRecoverProgress':
          this.emit('log', 'condRecoverProgress', { cond: cond.name, progress: ev.progress, need: ev.need });
          break;
        case 'condRecover':
          this.emit('log', 'condRecover', { cond: cond.name, stage: PERMANENT_STAGE_NAMES[ev.stage] || 'なし' });
          this.emit('se', { id: 'conditionRecover' });
          this.fx({ type: 'sparkle', x: hb.x, y: hh.y, color: RESIST_COLORS.main });
          break;
        case 'statusAdd': {
          const st = STATUSES[ev.id];
          this.emit('log', 'statusAdd', { status: st.name, turns: ev.turns });
          if (Date.now() - (this.statusSeAt ?? 0) > 1200) { this.statusSeAt = Date.now(); this.emit('se', { id: 'statusAfflict', delay: 0.3, gain: 0.8, params: { id: ev.id } }); }   // 2026-12-11：状態異常が付いた音（前は無音。core/lossSynth.js）
          this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: hh.y - 70, text: st.name, color: st.color, size: 22, ...this.debuffAnchor() });
          if (st.mult?.attack < 1 && e?.kind === 'enemy') {   // 攻撃力を下げる状態（脱力）：攻撃力のゲージを搾り取る演出（2026-12-12。ui/statSqueezeFx.js）
            const part = SKILL_DEFS[skillId]?.attr && SKILL_DEFS[skillId].attr !== 'all' ? SKILL_DEFS[skillId].attr : ENEMIES_BY_ID[e.speciesId]?.attr;
            const tier = st.mult.attack <= 0.6 ? 'big' : st.mult.attack <= 0.8 ? 'mid' : 'small';   // 下がり方で、大・中・小（2026-12-13）
            this.emit('statSqueeze', { kind: 'atk', part, before: 1, after: st.mult.attack, by: e, tier });
          }
          // 行動を失う状態：拘束中・絶頂中に付いた分は、解放後のターンへ持ち越さない
          if (ev.stun && !this.bound && !this.climax.isClimax()) this.stunTurns += ev.stun;
          break;
        }
        case 'statusLeak': {
          const hs = this.hs;
          const leak = Math.min(this.mpRoom(), this.afterglowCut(Math.max(1, Math.round(this.B.battle.mpDrainBase * ev.rate * this.defMul({ soft: true })))));
          if (leak <= 0) break;
          hs.mp -= leak;
          this.conditions.run.leaked = (this.conditions.run.leaked ?? 0) + leak;
          this.fx({ type: 'damage', x: hb.x, y: hh.y - 30, text: `我慢 -${leak}`, style: 'mp' });
          this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['heart', 'dot'], colors: ['#c08bff', '#ffc6e2'],
            count: 6, speed: [30, 80], size: [3, 6], life: 0.9, gravity: 140 });
          break;
        }
        case 'statusEnd':
          this.emit('log', 'statusEnd', { status: STATUSES[ev.id]?.name ?? ev.id });
          if (!this.bound && Date.now() - (this.statusLiftAt ?? 0) > 1500) { this.statusLiftAt = Date.now(); this.emit('se', { id: 'statusLift', delay: 0.15, gain: 0.8 }); }   // ほうっと、息をつく（2026-12-29）
          break;
        case 'skillEvolved': {
          const unit = e && e.speciesId === ev.raceId ? e : null;
          this.emit('log', 'skillEvolved', { name: ENEMIES_BY_ID[ev.raceId]?.name ?? ev.raceId, skill: this.skillLabel(ev.skillId) });
          this.emit('se', { id: 'skillEvolve', tx: unit?.tx, ty: unit?.ty, delay: 0.3 });
          const line = sceneLineFor(ev.raceId, 'evolved');
          if (unit) {
            this.celebrateEnemy(unit, '技が進化！');
            if (line) this.speak(unit, line);
          }
          break;
        }
        default:
          break;
      }
    }
  }
};
