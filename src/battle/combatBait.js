// File: src/battle/combatBait.js
// Combat のメソッド群：弱そうな子（2026-12-08。data/milkBait.js・docs/girls/milk-bait.md）
//   階の始めに確率で、小さな子ひとりが「囮」になる。名札のレベルは低いうそ（fakeLevel）、HP も本当に少ない。
//   勇者に見つかると、怯えて逃げる（襲わない・撃たない）。逃げる先は「巣」：仲間が隠れて待っている（見えない。偽の SOS と同じ隠れ方）。
//   巣のそばまで追いかけると、正体を明かす：名札のレベルが本当に戻り、仲間が飛び出し、ママに教わったレベルドレイン。
//   巣に着く前に倒せば、罠は空振り（隠れていた子は、ふつうに出てくる）。追いかけなければ、そのうち諦める
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { BAIT, BAIT_GIRLS, pick } from '../data/milkBait.js';

const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const alive = (c, u) => u && u.kind === 'enemy' && u.hp > 0 && c.exp.units.includes(u);
// 役目のある子は、囮・隠れ役にしない
const ROLE_KEYS = ['caged', 'seated', 'dormant', 'perch', 'chief', 'dojoRole', 'comboId', 'greeter', 'vip', 'watchPost', 'sosHide', 'sniper', 'pursuer',
  'lurking', 'keyHolder', 'castleClimb', 'ambushPounce', 'eventMark', 'prop', 'stairsGuard', 'rescueGuard', 'huntFleeing', 'npcOnly', 'decoyOf', 'pairSpawned',
  'hungry', 'npcHold', 'bonding', 'elite', 'bait', 'baitHide'];
const free = (u) => u.kind === 'enemy' && u.hp > 0 && !ENEMIES_BY_ID[u.speciesId]?.boss && !ENEMIES_BY_ID[u.speciesId]?.unique && !ROLE_KEYS.some((k) => u[k] != null && u[k] !== false);

export const baitMethods = {
  baitCfg() {
    return this.B.bait ?? {};
  },

  baitGirl() {
    const b = this.exp?.baitPlan;
    return b ? this.exp.units.find((u) => u.id === b.id) ?? null : null;
  },

  baitCrew() {
    const b = this.exp?.baitPlan;
    return b ? b.crew.map((id) => this.exp.units.find((u) => u.id === id)).filter((u) => alive(this, u)) : [];
  },

  // ================= 階の始め（combatHunt.huntFloorLate から。役目がそろってから） =================
  baitFloorLate() {
    const C = this.baitCfg();
    const ex = this.exp;
    ex.baitPlan = null;
    if (!C.enabled || ex.arena || ex.huntNight || !(Math.random() < (C.chance ?? 0.3))) return false;
    return this.baitStart();
  },

  baitStart() {
    const C = this.baitCfg();
    const ex = this.exp;
    const map = ex.map;
    const hero = ex.hero;
    // 冒険者のそばの子（冒険者を狙っている）は、動かさない
    const advs = ex.units.filter((u) => u.kind === 'adventurer' && !u.adv?.lewdAlly);
    const ok = (u) => free(u) && !advs.some((a) => chebyshev(a.tx, a.ty, u.tx, u.ty) <= 6);
    const bait = ex.units.filter((u) => ok(u) && BAIT_GIRLS.includes(u.speciesId)).sort(() => Math.random() - 0.5)[0];
    if (!bait) return false;
    // 巣：勇者から歩いて minDist〜maxDist、見えない、開けた所
    const dist = bfsDistances(map.w, map.h, (x, y) => ex.walk(x, y), hero.tx, hero.ty);
    const cands = [];
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
      const d = dist[y * map.w + x];
      if (!(d >= (C.nestMin ?? 9) && d <= (C.nestMax ?? 22)) || map.isVisible(x, y) || ex.unitAt(x, y) || !ex.walk(x, y)) continue;
      let open = 0;
      for (const [dx, dy] of DIRS8) if (ex.walk(x + dx, y + dy) && !ex.unitAt(x + dx, y + dy)) open += 1;
      if (open >= 5) cands.push({ x, y });
    }
    if (!cands.length) return false;
    const nest = cands[Math.floor(Math.random() * cands.length)];
    // 隠れ役：巣のまわり 1〜2 マス（見えない所）。巣にいちばん近い、役目の無い子から
    const hideAt = [];
    for (let r = 1; r <= 2; r++) for (const [dx, dy] of DIRS8) {
      const x = nest.x + dx * r;
      const y = nest.y + dy * r;
      if (ex.walk(x, y) && !ex.unitAt(x, y) && !map.isVisible(x, y) && !hideAt.some((p) => p.x === x && p.y === y)) hideAt.push({ x, y });
    }
    const others = ex.units.filter((u) => u !== bait && ok(u) && !map.isVisible(u.tx, u.ty))
      .sort((a, b) => chebyshev(a.tx, a.ty, nest.x, nest.y) - chebyshev(b.tx, b.ty, nest.x, nest.y)).slice(0, C.crew ?? 2);
    const crew = [];
    for (const u of others) {
      const p = hideAt.shift();
      if (!p) break;
      u.moveTo(p.x, p.y);
      u.fromX = p.x;
      u.fromY = p.y;
      u.baitHide = true;
      u.intent = null;
      crew.push(u.id);
    }
    if (!crew.length) return false;
    // 囮：弱そうな名札（うそのレベル）と、本当に少ない HP
    const [lo, hi] = C.fakeLevel ?? [2, 5];
    bait.fakeLevel = Math.min(bait.level, lo + Math.floor(Math.random() * (hi - lo + 1)));
    bait.maxHp = Math.max(1, Math.round(bait.maxHp * (C.hpMul ?? 0.45)));
    bait.hp = Math.min(bait.hp, bait.maxHp);
    bait.bait = { state: 'idle' };
    bait.surrenderDone = true;   // 降参のふりは、しない（もう嘘をついている）
    ex.baitPlan = { id: bait.id, nest, crew, born: ex.turnCount ?? 0, until: (ex.turnCount ?? 0) + (C.ttl ?? 45) };
    this.huntNote?.('弱そうな子');
    ex.applyHiding?.();
    ex.refresh?.();
    return true;
  },

  /** 隠れている（偽の SOS と同じ隠れ方。exploration.applyHiding） */
  baitHidden(u) {
    return Boolean(u?.baitHide && this.exp?.baitPlan);
  },

  /** 囮が、まだ正体を隠している */
  baitActive(u) {
    return Boolean(u?.bait && this.exp?.baitPlan?.id === u.id);
  },

  // ================= 敵の番（exploration.actEnemy から）。動いたら（止めたら）true =================
  baitAct(e) {
    const ex = this.exp;
    if (!ex?.baitPlan || this.defeated) return false;
    if (this.baitHidden(e)) return true;   // 巣のまわりで、息をひそめている
    if (!this.baitActive(e) || this.bound || this.solo) return false;
    const C = this.baitCfg();
    const plan = ex.baitPlan;
    const hero = ex.hero;
    const b = e.bait;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    const seen = ex.map.isVisible(e.tx, e.ty);
    if (b.state === 'idle') {
      // 見つかるまでは、勇者のほうへ、ふらふら寄っていく（見つけてもらう）
      if (seen && d <= (C.spotRange ?? 7)) {
        b.state = 'flee';
        e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
        this.speak(e, pick(BAIT.spotted));
        this.emit('anim', { unit: e, tag: 'hit' });
        this.emit('log', 'girlNote', { text: BAIT.log(e.name) });
        return true;
      }
      if (d <= 14) ex.stepToward(e);
      return true;
    }
    // 逃げる：巣のほうへ。勇者が離れすぎたら、ふり返って待つ
    if (d > (C.waitRange ?? 9)) {
      if (seen && Math.random() < 0.25) this.speak(e, pick(BAIT.peek));
      e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
      return true;
    }
    const atNest = chebyshev(e.tx, e.ty, plan.nest.x, plan.nest.y) <= 0;
    if (!atNest && ex.stepTowardTile(e, plan.nest.x, plan.nest.y)) {
      if (Math.random() < 0.25) this.speak(e, pick(BAIT.flee));
      return true;
    }
    if (atNest && !b.cornered) { b.cornered = true; this.speak(e, pick(BAIT.cornered)); }
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    return true;   // 囮は、襲わない
  },

  /** 弾を撃たない子（combatHunt.huntQuiet から） */
  baitQuiet(e) {
    return this.baitHidden(e) || this.baitActive(e);
  },

  // ================= 主人公のターンの終わり（combatHunt.huntTurn から） =================
  baitTurn() {
    const C = this.baitCfg();
    const ex = this.exp;
    const plan = ex?.baitPlan;
    if (!plan || this.defeated) return;
    const e = this.baitGirl();
    const crew = this.baitCrew();
    if (!alive(this, e)) { this.baitEnd('down', e, crew); return; }
    if (!crew.length) { this.baitEnd('quiet', e, crew); return; }
    if ((ex.turnCount ?? 0) > plan.until && e.bait.state === 'idle') { this.baitEnd('giveUp', e, crew); return; }
    if (e.bait.state !== 'flee' || this.bound || this.solo || this.choice) return;
    const hero = ex.hero;
    const nearNest = chebyshev(hero.tx, hero.ty, plan.nest.x, plan.nest.y) <= (C.springRange ?? 3);
    const cornered = chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1 && e.bait.cornered;
    if (nearNest || cornered) this.baitSpring(e, crew);
    else if ((ex.turnCount ?? 0) > plan.until + 30) this.baitEnd('giveUp', e, crew);
  },

  /** 正体：仲間が飛び出し、名札のレベルが戻り、レベルドレイン */
  baitSpring(e, crew) {
    const C = this.baitCfg();
    const ex = this.exp;
    const hero = ex.hero;
    const hb = this.body(hero);
    const fake = e.fakeLevel;
    ex.baitPlan = null;
    e.bait = null;
    e.fakeLevel = null;
    e.lured = true;
    e.noticed = true;
    this.huntNote?.('弱そうな子:罠');
    for (const u of crew) {
      u.baitHide = false;
      u.hiding = false;
      u.lured = true;
      u.noticed = true;
      u.aware = true;
      for (let i = 0; i < (C.lungeSteps ?? 3) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1; i++) ex.stepToward?.(u);
      u.setDir?.(hero.tx - u.tx, hero.ty - u.ty);
      this.fx({ type: 'callout', delay: 0.6, x: this.body(u).x, y: this.head(u).y - 30, text: '！♡', color: this.theme(u).main, size: 30, life: 1.0, rise: 14 });
    }
    ex.applyHiding?.();
    ex.refresh?.();
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    const eh = this.head(e);
    const th = this.theme(e);
    this.skillSay(e, pick(BAIT.reveal), 2.6);
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 150, text: BAIT.springCallout, color: '#ff2d86', size: 22, life: 2.2, wobble: 0.05 });
    this.fx({ type: 'callout', delay: 0.9, x: eh.x, y: eh.y - 60, text: BAIT.levelCallout(fake ?? '?', e.level), color: '#ffd36b', size: 24, life: 2.2, wobble: 0.04 });
    this.emit('se', { id: 'noticeSting', delay: 0.3, gain: 1 });
    this.emit('log', 'girlNote', { text: BAIT.springLog(e.name, crew.map((u) => u.name).join('・')) });
    if (crew[0]) this.later?.(1.4, () => { if (alive(this, crew[0])) this.speak(crew[0], pick(BAIT.crew)); });
    // レベルドレイン（ママに教わった）：離れていても、目が合えば届く
    this.later?.(2.2, () => {
      if (!alive(this, e) || this.defeated) return;
      this.skillSay(e, pick(BAIT.drain), 2.6);
      this.emit('skillName', { key: 'baitLevelDrain', title: BAIT.drainName, sub: e.name, attr: ENEMIES_BY_ID[e.speciesId]?.attr, color: th.main, holdSec: 1.6 });
      this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: this.head(e), shapes: ['heart', 'star', 'heart'], colors: [th.main, '#ffd36b', '#b77cff'], count: 18, size: [4, 8], life: 0.9, spanSec: 0.8, arc: 30, glow: true });
      this.emit('se', { id: 'girlClaim', tx: e.tx, ty: e.ty, params: { k: 0.9 } });
      const res = this.drainHeroExp(0, { exact: this.expForLevels(C.drainLevels ?? 2), focus: true });
      if (res?.lost > 0) this.gainDrainExperience?.(e, res.lost);
      // 隣の仲間は、次の番に抱きつく
      const near = crew.find((u) => alive(this, u) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1);
      const bind = near && (ENEMIES_BY_ID[near.speciesId]?.bindSkills ?? []).find((id) => SKILL_DEFS[id]);
      if (bind && !this.bound) near.pendingSkill = { skillId: bind, category: 'bind' };
    });
  },

  /** 罠が終わる（倒された・諦めた・仲間がいなくなった） */
  baitEnd(why, e, crew) {
    const ex = this.exp;
    ex.baitPlan = null;
    for (const u of crew) { u.baitHide = false; u.hiding = false; if (why === 'down') { u.lured = true; u.noticed = true; } }
    if (e) { e.bait = null; e.fakeLevel = null; }
    ex.applyHiding?.();
    ex.refresh?.();
    this.huntNote?.(`弱そうな子:${why}`);
    if (why === 'down') {
      this.emit('log', 'girlNote', { text: BAIT.downLog(e?.name ?? '小さな子') });
      const c = crew[0];
      if (c) this.later?.(0.8, () => { if (alive(this, c)) this.speak(c, pick(BAIT.downCrew)); });
    } else if (why === 'giveUp' && alive(this, e) && ex.map.isVisible(e.tx, e.ty)) this.speak(e, pick(BAIT.giveUp));
  }
};
