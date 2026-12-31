// File: src/dungeon/explore/allies.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：味方と、冒険者の番
import { chebyshev, bfsDistances, canStep, DIRS8 } from '../gridMath.js';
import { ADVENTURERS, pickAdventurer, advRank } from '../../data/adventurers.js';
import { climbOk, reachOk } from '../levels.js';
import { eliteHas } from '../../battle/combatElite.js';
import { hasAbility } from '../../battle/combatAdventurer.js';
import { TILE } from '../tiles.js';

export const ALLY_INFO = {
  priest: { name: '僧侶', color: '#f4f0ff' },
  mage: { name: '魔法使い', color: '#9d7bff' }
};

/** 味方と、冒険者の番 */
export const allyMethods = {
  alliesAct(skip) {
    const hero = this.hero;
    for (const u of this.units) {
      if (u.kind !== 'ally') continue;
      if (this.combat.allyAct(u)) continue;
      if (u === skip) continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) >= 2) this.stepToward(u);
      else u.setDir(hero.tx - u.tx, hero.ty - u.ty);
    }
  },

  // ---- 冒険者（味方の NPC。data/adventurers.js / battle/combatAdventurer.js）----
  // 階の始まり：ときどき、敵が複数いる所のそばに居合わせる
  spawnAdventurers() {
    const R = this.B.adventurer;
    if (!R || this.arena || Math.random() >= R.spawnChance) return;
    // 段の途中にいる敵も後で動くので、距離の基準にしない。
    const enemies = this.units.filter((u) => u.kind === 'enemy' && !this.stepAt(u.tx, u.ty));
    if (!enemies.length) return;
    const crowded = enemies.filter((e) => enemies.some((o) => o !== e && chebyshev(o.tx, o.ty, e.tx, e.ty) <= 5));
    const anchors = crowded.length ? crowded : enemies;
    const dist = bfsDistances(this.map.w, this.map.h, this.walk, this.hero.tx, this.hero.ty);
    // 1〜3 人（countWeights）
    const W = R.countWeights ?? [1];
    let roll = Math.random() * W.reduce((x, y) => x + y, 0);
    let n = 1;
    for (let i = 0; i < W.length; i++) { roll -= W[i]; if (roll < 0) { n = i + 1; break; } }
    const used = new Set();
    const floor = this.save.currentRun.floor ?? 1;
    for (let i = 0; i < n; i++) {
      const anchor = anchors[Math.floor(Math.random() * anchors.length)];
      const cells = [];
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const x = anchor.tx + dx;
          const y = anchor.ty + dy;
          const r = Math.max(Math.abs(dx), Math.abs(dy));
          if (r < 2 || !this.map.inBounds(x, y) || this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y)) continue;
          const d = dist[y * this.map.w + x];
          // 後から offTheSteps で別の床に移すと、敵の近く・主人公からの距離の条件が崩れる。
          if (d < R.minHeroDist || this.stepAt(x, y)) continue;
          cells.push({ x, y });
        }
      }
      if (!cells.length) continue;
      const cell = cells[Math.floor(Math.random() * cells.length)];
      const girl = Math.random() < R.girlChance;
      const pool = ADVENTURERS.filter((a) => (a.sex === 'girl') === girl && !used.has(a.id));
      const def = pickAdventurer(pool, this.B);
      if (!def) continue;
      used.add(def.id);
      this.spawnAdventurer(def, cell.x, cell.y);
    }
  },

  // 敵がまとめて湧いた（2 体以上）：冒険者も、そのそばに居合わせることがある
  adventurersWithCrowd(enemies) {
    const R = this.B.adventurer;
    if (!R || this.arena || (enemies?.length ?? 0) < 2 || Math.random() >= (R.crowdChance ?? 0)) return [];
    const alive = this.units.filter((u) => u.kind === 'adventurer' && !u.adv?.lewdAlly);
    const [lo, hi] = R.crowdCount ?? [1, 1];
    const n = Math.min((R.maxAlive ?? 3) - alive.length, lo + Math.floor(Math.random() * (hi - lo + 1)));
    const used = new Set(alive.map((a) => a.speciesId));
    const out = [];
    for (let i = 0; i < n; i++) {
      const anchor = enemies[Math.floor(Math.random() * enemies.length)];
      const cells = [];
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const x = anchor.tx + dx;
          const y = anchor.ty + dy;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 2 || !this.map.inBounds(x, y) || this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y)) continue;
          if (chebyshev(x, y, this.hero.tx, this.hero.ty) < 2 || this.stepAt(x, y)) continue;
          cells.push({ x, y });
        }
      }
      if (!cells.length) continue;
      const cell = cells[Math.floor(Math.random() * cells.length)];
      const girl = Math.random() < R.girlChance;
      let pool = ADVENTURERS.filter((a) => (a.sex === 'girl') === girl && !used.has(a.id));
      if (!pool.length) pool = ADVENTURERS.filter((a) => !used.has(a.id));
      const def = pickAdventurer(pool, this.B);
      if (!def) break;
      used.add(def.id);
      out.push(this.spawnAdventurer(def, cell.x, cell.y));
    }
    return out;
  },

  spawnAdventurer(def, x, y) {
    const [lo, hi] = advRank(def, this.B).level ?? this.B.adventurer.level;
    const level0 = lo + Math.floor(Math.random() * (hi - lo + 1));
    const a = this.spawn({ kind: 'adventurer', speciesId: def.id, name: def.name, spriteId: def.id, color: '#9fe3ff', level: level0 }, x, y);
    a.adv = { def, vigor: 1, level0, binders: [], down: 0, stun: 0, met: false };
    return a;
  },

  // 主人公の行動のあと（敵より先）：冒険者が動く。女の子が近ければ逃げ、追いつかれたら殴る。いなければ主人公に付いてくる
  adventurersAct(skip = null) {
    const c = this.combat;
    const R = this.B.adventurer;
    if (!R) return;
    c.adventurerCheckHolds();
    c.npcRiteTurn?.();   // 捧げの儀式・飢えた祭壇（2026-12-04）
    const hero = this.hero;
    for (const a of [...this.units]) {
      if (a.kind !== 'adventurer' || !this.units.includes(a)) continue;
      const st = a.adv;
      if (st.lewdAlly) { c.lewdAllyTurn(a, skip); continue; }   // エロ味方（2026-12-10。combatLewdAlly.js）：そばで誘惑する（助けない）
      if (st.companion) { c.companionTurn(a, skip); continue; }   // 仲間（2026-12-03。combatCompanion.js）：ついて歩き、加護・魔法
      if (st.absorb) continue;   // 吸収されている（2026-12-02。combatNpcAbsorb.js）：2026-12-13 からリアルタイムで進む（adventurerUpdate → npcAbsorbTick）
      if (st.down > 0) {
        st.down -= 1;
        if (st.down <= 0) this.finishAdventurer(a);
        continue;
      }
      if (st.binders.length) {   // 捕まっている：もがくだけ（吸っている子を叩くと放す）
        if (!st.danger) c.emit('log', 'advDanger', { name: a.name, range: R.rescue.rescueRange, turns: R.rescue.safeTurns });
        st.danger = true; st.safe = 0; st.threatNear = true;
        continue;
      }
      if (st.stun > 0) {
        st.stun -= 1;
        continue;
      }
      if (a === skip) continue;          // 主人公と入れ替わった
      const seen = this.map.isVisible(a.tx, a.ty);
      if (seen && !st.met) {
        st.met = true;
        c.emit('log', 'advMet', { name: a.name });
      }
      if (!st.met) continue;             // まだ出会っていない：その場にいる
      // ファンサービス：男の冒険者は、堕ちたアイドルに見とれて寄っていく（逃げも殴りもしない）
      const idol = c.adventurerIdolOf(a);
      if (idol) {
        c.adventurerFanned(a, idol);
        this.stepTowardUnit(a, idol);
        continue;
      }
      const threats = this.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && chebyshev(u.tx, u.ty, a.tx, a.ty) <= R.threatRange);
      const near = threats.filter((u) => chebyshev(u.tx, u.ty, a.tx, a.ty) === 1 && canStep(this.walk, a.tx, a.ty, u.tx - a.tx, u.ty - a.ty));
      const brave = st.def.brave ?? 0.2;
      // 助ける条件：冒険者のまわり clearRange マスに女の子がいない・主人公のそば（rescueRange）。足元の表示（ui/adventurerLabels.js）にも使う
      const close = threats.filter((u) => chebyshev(u.tx, u.ty, a.tx, a.ty) <= R.rescue.clearRange);
      st.threatNear = close.length > 0;
      st.heroNear = chebyshev(a.tx, a.ty, hero.tx, hero.ty) <= R.rescue.rescueRange;
      if (threats.length && !st.danger) {
        st.danger = true;
        c.emit('log', 'advDanger', { name: a.name, range: R.rescue.rescueRange, turns: R.rescue.safeTurns });
      }
      if (close.length) { st.danger = true; st.safe = 0; }
      else if (st.danger && st.heroNear && !this.combat.bound && !this.combat.defeated) {
        // 女の子に迫られたあと、主人公のそばで落ち着いた：助かった。お礼をして、地上へ帰っていく
        st.safe = (st.safe ?? 0) + 1;
        if (st.safe >= R.rescue.safeTurns) {
          c.adventurerRescued(a);
          this.removeUnit(a);
          continue;
        }
      }
      if (near.length) {
        // 追いつかれた：たいていは殴りかかる。臆病な子は、まず逃げようとする
        const target = near[Math.floor(Math.random() * near.length)];
        if (Math.random() < 0.55 + brave * 0.45 || !this.fleeStep(a, threats)) c.adventurerAttack(a, target);
        continue;
      }
      if (threats.length) {
        const nearest = threats.reduce((m, u) => (chebyshev(u.tx, u.ty, a.tx, a.ty) < chebyshev(m.tx, m.ty, a.tx, a.ty) ? u : m));
        if (Math.random() < brave) this.stepTowardUnit(a, nearest);   // 勇気を出して向かっていく
        else this.fleeStep(a, threats);
        continue;
      }
      if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > R.followRange) this.stepTowardUnit(a, hero);
      else if (Math.random() < 0.2) this.wanderStep(a);
    }
  },

  // 女の子たちから離れる 1 歩。離れられなければ false。同じだけ離れられるなら、主人公に近いほうへ
  fleeStep(a, threats) {
    const far = (x, y) => Math.min(...threats.map((u) => chebyshev(u.tx, u.ty, x, y)));
    const now = far(a.tx, a.ty);
    const w = this.map.w;
    const here = this.heroDist?.[a.ty * w + a.tx] ?? 99;
    let best = null;
    for (const d of DIRS8) {
      const nx = a.tx + d.dx;
      const ny = a.ty + d.dy;
      if (!this.map.inBounds(nx, ny) || this.unitAt(nx, ny) || !canStep(this.walk, a.tx, a.ty, d.dx, d.dy) || !climbOk(this.map, a.tx, a.ty, nx, ny) || this.leashBlocked(a, nx, ny)) continue;
      const f = far(nx, ny);
      const hd = this.heroDist?.[ny * w + nx] ?? 99;
      if (f < now || (f === now && hd >= here)) continue;
      if (!best || f > best.f || (f === best.f && hd < best.hd)) best = { x: nx, y: ny, f, hd };
    }
    if (!best) return false;
    a.moveTo(best.x, best.y);
    this.emit('unitStep', a);
    return true;
  },

  // target（ユニット）へ 1 歩近づく。もう隣なら動かない。動けたら true
  stepTowardUnit(unit, target) {
    if (chebyshev(unit.tx, unit.ty, target.tx, target.ty) <= 1) return false;
    const w = this.map.w;
    const walkable = (x, y) => {
      if (!this.walk(x, y) || this.leashBlocked(unit, x, y)) return false;
      const other = this.unitAt(x, y);
      return !other || other === unit || other === target;
    };
    const dist = this.climbDistances(walkable, target.tx, target.ty);
    const cur = dist[unit.ty * w + unit.tx];
    let best = null;
    let bestDist = cur < 0 ? Infinity : cur;
    for (const d of DIRS8) {
      const nx = unit.tx + d.dx;
      const ny = unit.ty + d.dy;
      if (!this.map.inBounds(nx, ny) || (nx === target.tx && ny === target.ty)) continue;
      const nd = dist[ny * w + nx];
      if (nd < 0 || nd >= bestDist) continue;
      if (!canStep(walkable, unit.tx, unit.ty, d.dx, d.dy) || !climbOk(this.map, unit.tx, unit.ty, nx, ny)) continue;
      best = { x: nx, y: ny };
      bestDist = nd;
    }
    if (!best) return false;
    unit.moveTo(best.x, best.y);
    this.emit('unitStep', unit);
    return true;
  },

  // 敵の番：冒険者を吸っている最中なら、その場で吸い続ける（吸うのはリアルタイム。combat.adventurerUpdate）。
  // 狙っているなら、近づいて捕まえる。動いたら true
  huntAdventurer(e, boundPhase) {
    const c = this.combat;
    if (e.npcHold) {
      const a = e.npcHold;
      if (!this.units.includes(a) || (a.adv.down > 0 && e.npcAbsorb !== a)) {
        e.npcHold = null;
        return false;
      }
      if (!boundPhase && a.adv.companion) c.companionDrag?.(e, a);   // 仲間は、主人公から引き離していく（2026-12-03）
      else if (!boundPhase && a.adv.rite) c.npcRiteDrag?.(e, a);   // 冒険者を、祭壇・泉へ連れていく（2026-12-04。combatNpcRite.js）
      return true;   // 吸っている・吸収している（その場を離れない）
    }
    if (!this.units.some((u) => u.kind === 'adventurer')) return false;
    // 主人公が捕まっているあいだ：冒険者は狙わない。仲間（2026-12-03）だけは、いまのうちに狙う
    if (boundPhase && !this.units.some((u) => u.adv?.companion && !u.adv.binders.length)) return false;
    // 予告どおり：冒険者を狙う予告なら、その冒険者。主人公への予告があれば、そちら
    let prey = null;
    if (e.intent?.advId) prey = this.units.find((u) => u.id === e.intent.advId) ?? null;
    else if (!e.intent || boundPhase) prey = c.adventurerTargetOf(e);
    if (!prey || prey.kind !== 'adventurer' || !c.adventurerPrey(prey)) return false;
    if (boundPhase && !prey.adv?.companion) return false;
    e.npcTarget = prey;
    if (chebyshev(e.tx, e.ty, prey.tx, prey.ty) <= 1 && canStep(this.walk, e.tx, e.ty, prey.tx - e.tx, prey.ty - e.ty)) {
      if (!reachOk(this.map, e.tx, e.ty, prey.tx, prey.ty)) { e.npcTarget = null; return false; }   // 2026-12-09：高台の上と下：届かない。ふだんの動きへ
      c.adventurerBind(e, prey);
      return true;
    }
    const moved = this.stepTowardUnit(e, prey);
    if (moved) this.hunterExtraStep(e, prey);
    return moved;
  },

  // 狩猟本能（堕ちた猫耳の冒険者）：獲物がまだ離れていれば、もう 1 歩
  hunterExtraStep(e, prey = null) {
    const swift = eliteHas(e, 'swift');   // エリートの俊足も、同じく 2 歩
    if (!hasAbility(e, 'hunter') && !swift) return false;
    const target = prey ?? this.hero;
    const from = swift ? this.B.elite.traits.swift.extraStepFrom : this.B.fallenAbility.hunter.extraStepFrom;
    if (chebyshev(e.tx, e.ty, target.tx, target.ty) < from) return false;
    return prey ? this.stepTowardUnit(e, prey) : this.stepToward(e);   // 見た目は、ターンの始まりから 2 マスぶんをひと続きに動く
  },

  // 吸い尽くされた冒険者：男は去り、女の子は堕ちて敵になる
  finishAdventurer(a) {
    const c = this.combat;
    const st = a.adv;
    const { tx, ty } = a;
    this.removeUnit(a);
    if (st.def.fallenId) {
      const e = this.spawnEnemy(st.def.fallenId, tx, ty, st.fallLevel ?? null);
      if (e) {
        e.enter = { how: 'morph' };   // その場で、姿が変わる（2026-12-28。前は、魔法陣から現れていた）
        e.lured = true;   // 主人公の匂いを、もう知っている
        c.adventurerFallen(e, a);
        this.refresh();
      }
      return;
    }
    const b = c.body(a);
    c.fx({ type: 'poof', x: b.x, y: b.y });
    c.emit('log', 'advGone', { name: a.name });
  }
};
