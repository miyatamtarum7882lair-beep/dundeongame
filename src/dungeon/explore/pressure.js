// File: src/dungeon/explore/pressure.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：長居への圧（大広間の霧・草むら・階段の気配・大物・追っ手）
import { rareOn } from '../../battle/rareSkill.js';
import { stageCfg, stairsVerb } from '../../data/stages.js';
import { enemyLevel } from '../../battle/enemyStats.js';
import { relicEff } from '../../battle/heroBonus.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { pick as pickLine } from '../../core/util.js';
import { TILE } from '../tiles.js';

/** 長居への圧（大広間の霧・草むら・階段の気配・大物・追っ手） */
export const pressureMethods = {
  // 大広間の霧に気づく・中に入ると待ち伏せ
  checkHalls() {
    const h = this.hero;
    const A = this.dcfg.ambush;
    for (const hall of this.halls ?? []) {
      if (hall.sprung) continue;
      const inside = h.tx >= hall.x + 1 && h.tx < hall.x + hall.w - 1 && h.ty >= hall.y + 1 && h.ty < hall.y + hall.h - 1;
      if (!inside) {
        if (!hall.noticed && this.map.isVisible(hall.x + Math.floor(hall.w / 2), hall.y + Math.floor(hall.h / 2))) {
          hall.noticed = true;
          this.emit('hallOmen', hall);
        }
        continue;
      }
      hall.sprung = true;
      // 甘い香り：MP が少し戻る（誘いの餌）
      const hs = this.save.currentRun.hero;
      const gain = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * A.mpRestore));
      hs.mp += gain;
      // 広間の縁、主人公から離れた所に敵が姿を現す
      const cells = [];
      for (let y = hall.y; y < hall.y + hall.h; y++) {
        for (let x = hall.x; x < hall.x + hall.w; x++) {
          const edge = x === hall.x || y === hall.y || x === hall.x + hall.w - 1 || y === hall.y + hall.h - 1;
          if (!edge || !this.walk(x, y) || this.unitAt(x, y)) continue;
          if (Math.max(Math.abs(x - h.tx), Math.abs(y - h.ty)) < A.minDistance) continue;
          cells.push({ x, y });
        }
      }
      const n = Math.min(cells.length, A.min + Math.floor(Math.random() * (A.max - A.min + 1)));
      const spawned = [];
      for (let i = 0; i < n; i++) {
        const c = cells.splice(Math.floor(Math.random() * cells.length), 1)[0];
        const e = this.spawnEnemy(this.randomSpecies(), c.x, c.y);
        if (e) {
          e.enter = { how: 'mist', quiet: i > 0 };   // 広間の甘い霧が、女の子の形になる（2026-12-28）
          e.lured = true;
          spawned.push(e);
        }
      }
      this.adventurersWithCrowd(spawned);   // 冒険者も、いっしょに待ち伏せに巻き込まれている
      this.emit('ambush', { hall, enemies: spawned, mpGain: gain });
    }
  },

  // 草原の草むら：踏み込むと、まわりの草むらから敵が飛び出してくることがある
  checkGrassAmbush(x, y) {
    if (this.arena || !this.map.inTallGrass?.(x, y)) return [];
    const G = this.B.stages?.[this.map.stageId]?.tallGrass;
    if (!G?.ambushChance) return [];
    const turn = this.turnCount ?? 0;
    if (turn < (this.grassAmbushReadyTurn ?? 0) || this.enemyCount() >= G.ambushMaxEnemies) return [];
    if (Math.random() >= G.ambushChance) return [];
    const cells = [];
    for (let dy = -G.ambushRange; dy <= G.ambushRange; dy++) {
      for (let dx = -G.ambushRange; dx <= G.ambushRange; dx++) {
        const cx = x + dx;
        const cy = y + dy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 2 || !this.map.inTallGrass(cx, cy) || !this.walk(cx, cy) || this.unitAt(cx, cy) || this.map.isVisible(cx, cy)) continue;
        cells.push({ x: cx, y: cy });
      }
    }
    if (!cells.length) return [];
    this.grassAmbushReadyTurn = turn + G.ambushCooldown;
    const n = Math.min(cells.length, G.ambush.min + Math.floor(Math.random() * (G.ambush.max - G.ambush.min + 1)));
    const spawned = [];
    for (let i = 0; i < n; i++) {
      const c = cells.splice(Math.floor(Math.random() * cells.length), 1)[0];
      const e = this.spawnEnemy(this.randomSpecies(), c.x, c.y);
      if (!e) continue;
      e.enter = { how: 'grass' };
      e.lured = true;
      spawned.push(e);
    }
    this.adventurersWithCrowd(spawned);
    if (spawned.length) this.emit('grassAmbush', { enemies: spawned });
    return spawned;
  },

  // 同じ階に長くいると、次の階段の場所が分かる（ミニマップに出す）
  checkRevealStairs() {
    if (this.bossGateShut()) return;   // ボスを倒すまで、階段は無い（2026-12-28）
    // レアスキル「道しるべ」：階に入ってすぐ分かる
    if (rareOn(this.save, 'rareGuide') && !this.stairsRevealed && !this.arena) { this.revealStairs('guide'); return; }
    // 勇者のスキルウェブ「階段の気配」：段ごとに早く分かる
    if (!this.save.persistent.baseUpgrades?.stairSense) return;
    const n = Math.max(20, Math.round((stageCfg(this.B, this.save.currentRun.stageId)?.revealStairsTurns ?? this.B.explore.revealStairsTurns * this.pressureMul())) - (this.B.explore.stairSensePer ?? 0) * (this.save.persistent.baseUpgrades?.stairSense ?? 0));
    if ((this.stairsForgetUntil ?? 0) > this.floorTurns()) return;   // 香りで、階段の場所を忘れた（2026-12-05。combatTease.forgetHit）
    if (this.stairsRevealed || this.arena || !n || this.floorTurns() < n) return;
    this.revealStairs(n);
  },

  /** 階段の場所を、ミニマップに出す（turns：何ターンいたか。null なら呪いの首輪） */
  revealStairs(turns) {
    if (this.stairsRevealed || this.bossGateShut()) return;
    this.stairsRevealed = true;
    const m = this.map;
    for (let i = 0; i < m.tiles.length; i++) if (m.tiles[i] === TILE.STAIRS) m.explored[i] = 1;
    this.combat.emit('log', turns === null ? 'stairsCollar' : turns === 'guide' ? 'stairsGuide' : 'stairsRevealed', { turns });
    this.combat.emit('se', { id: 'holyChime', gain: 0.5 });
  },

  /** 長居のターンの倍率（地形ごと。森は道が入り組んで時間がかかるので、緩い） */
  pressureMul() {
    const t = this.map?.terrain;
    const S = stageCfg(this.B, this.save.currentRun.stageId);
    return ((t && S?.terrains?.[t]?.pressureMul) || 1) * (S?.pressureMul ?? 1);   // ステージ全体（2026-12-04：屋敷は広いので、長居の締めつけが遅い）
  },

  /** この階に来てから何ターンか */
  floorTurns() {
    return this.turnCount - (this.floorStartTurn ?? 0);
  },

  // 長居すると：warnTurn で知らせる → surgeTurn から敵がよく湧く → bigTurn で大物が階段から追ってくる
  checkFloorPressure() {
    if (this.arena || this.haven) return;
    const F = this.B.floorPressure;
    const t = this.floorTurns() / this.pressureMul();   // 森は緩い（地形の pressureMul）
    if (!this.floorWarned && t >= F.warnTurn) {
      this.floorWarned = true;
      this.emit('floorWarn', { turns: this.floorTurns() });
      this.combat.emit('log', 'floorWarn', { turns: this.floorTurns() });
      this.combat.emit('se', { id: 'floorWarn' });
    }
    if (!this.floorSurged && t >= F.surgeTurn) {
      this.floorSurged = true;
      this.reinforceTurns = Math.max(this.reinforceTurns, 999);   // すぐ 1 人目が来る
      this.combat.emit('log', 'floorSurge', {});
    }
    if (!this.bigPursuerCame && t >= F.bigTurn) {
      this.bigPursuerCame = true;
      this.spawnBigPursuer();
    }
  },

  /** 階段から、大物（エリート）が追ってくる */
  spawnBigPursuer() {
    const F = this.B.floorPressure;
    const at = this.floorStart ?? { x: this.hero.tx, y: this.hero.ty };
    const cell = this.unitAt(at.x, at.y) ? this.freeNear(at.x, at.y) : at;
    const species = this.randomSpecies();
    if (!cell || !species) return null;
    const lv0 = enemyLevel(species, this.save.currentRun.floor, this.save.persistent, this.B) + (stageCfg(this.B, this.save.currentRun.stageId).enemyLevelAdd ?? 0);
    const e = this.spawnEnemy(species, cell.x, cell.y, lv0 + F.bigLevelAdd);
    if (!e) return null;
    e.enter = this.fromStairs(cell);
    e.lured = true;
    this.combat.makeElite(e);
    this.adventurersWithCrowd([e]);
    this.emit('bigPursuer', { enemy: e });
    this.combat.emit('log', 'bigPursuer', { name: e.name });
    return e;
  },

  // ---- 追ってくる子：前の階でいちばん吸った子 ----
  /** 階段を降りる前：この階でいちばん吸った子を覚える */
  rememberPursuer() {
    const P = this.B.pursuer;
    const always = relicEff(this.save).pursuerAlways;
    let best = null;
    for (const u of this.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.npcOnly || u.summonGirl) continue;   // 召喚の子（2026-12-12）は、階をまたいで追ってこない
      const d = u.floorDrained ?? 0;
      if (d > (best?.d ?? 0)) best = { u, d };
    }
    // 2026-12-05：鈴をつけた鈴の子・積み荷のある女海賊は、かならず追ってくる（battle/girls/stage5/ の forcePursue）
    const forced = this.units.find((u) => u.kind === 'enemy' && u.hp > 0 && u.forcePursue && !u.shadeOf);
    if (forced) best = { u: forced, d: Math.max(P.minDrain ?? 0, forced.floorDrained ?? 0) };
    if (!forced && this.fledPursuer && ENEMIES_BY_ID[this.fledPursuer.speciesId]) {   // 先に階段を降りていった子（積み荷を持った女海賊）
      this.save.currentRun.pursuer = { ...this.fledPursuer, drained: Math.max(P.minDrain ?? 0, this.fledPursuer.drained ?? 0), forced: true };
      this.fledPursuer = null;
      return;
    }
    const run = this.save.currentRun;
    run.pursuer = best && (best.d >= P.minDrain || always)
      ? { speciesId: best.u.speciesId, level: best.u.level, name: best.u.name, drained: Math.round(best.d), elite: best.u.elite ? [...(best.u.elite.traits ?? [best.u.elite.trait])] : null, forced: Boolean(forced) }
      : null;
  },

  /** 階の始まり：追ってくる子を待たせる（delayTurns ターン後に、来た階段から） */
  preparePursuer() {
    const run = this.save.currentRun;
    const p = run.pursuer;
    run.pursuer = null;
    this.pendingPursuer = null;
    if (!p || !ENEMIES_BY_ID[p.speciesId]) return;
    if (this.bossGate && !p.forced && !relicEff(this.save).pursuerAlways) return;   // ボスの階（2026-12-28）：匂いを追ってくる子は、来ない（「かならず追ってくる」子と、呪いは別）
    const P = this.B.pursuer;
    const delay = relicEff(this.save).pursuerAlways ? P.collarDelay : P.delayTurns;
    this.pendingPursuer = { ...p, at: this.turnCount + delay };
  },

  /** 来た階段から、この階へ入ってくる（出かた。2026-12-28）：前の階が上なら、下りてくる・下なら、上ってくる */
  fromStairs(cell) {
    const up = stairsVerb(this.save.currentRun.stageId) === '上る';   // 上へ進むステージ：前の階は、下
    const s = this.floorStart ?? cell;
    const o = s.x !== cell.x || s.y !== cell.y ? { x: s.x, y: s.y } : { x: cell.x, y: cell.y - 1 };
    return { how: 'stairs', from: o, h: up ? -34 : 52, quiet: true };   // だれが来たかは、ログと声が知らせる
  },

  /** 追ってくる子が、来た階段から降りてくる */
  tickPursuer() {
    const p = this.pendingPursuer;
    if (!p || this.arena || this.turnCount < p.at) return null;
    this.pendingPursuer = null;
    const at = this.floorStart ?? { x: this.hero.tx, y: this.hero.ty };
    const cell = this.unitAt(at.x, at.y) ? this.freeNear(at.x, at.y) : at;
    if (!cell) return null;
    const e = this.spawnEnemy(p.speciesId, cell.x, cell.y, p.level + this.B.pursuer.levelAdd);
    if (!e) return null;
    e.enter = this.fromStairs(cell);
    e.lured = true;
    e.pursuer = true;
    // 追いかけてくる子は、エリートの能力を得ている（もともとエリートなら、その能力に 1 つ足す）
    const had = Array.isArray(p.elite) ? p.elite.filter((id) => id !== 'stairGuard') : [];   // 階段番は、追いかけるのをやめてしまうので持ち越さない
    if (had.length) this.combat.makeElite(e, had);
    const add = this.combat.addEliteTrait(e);
    this.emit('pursuerArrived', { enemy: e, info: p });
    if (add) this.combat.emit('log', 'pursuerElite', { name: e.name, trait: this.B.elite.traits[add]?.name ?? add });
    this.combat.emit('log', 'pursuerArrived', { name: e.name, drained: p.drained });
    this.combat.speak?.(e, pickLine(['みぃつけた♡ さっきの、すっごく美味しかったから……追いかけてきちゃった', '階段おりたら逃げられると思った？ 残念でした♡', 'さっきの味が忘れられなくて……来ちゃった', 'また会えたね。今度は、もっといっぱいもらうから', 'ねえ、続き♡ 途中で行っちゃうから、追いかけてきたよ']));
    return e;
  },

  /** 祭壇に触れた：その階の床・壁・階段がすべて地図に出る */
  revealWholeMap() {
    const m = this.map;
    for (let i = 0; i < m.tiles.length; i++) if (m.tiles[i] !== TILE.WALL || this.nearFloor(i)) m.explored[i] = 1;
    this.stairsRevealed = !this.bossGateShut();
  },

  nearFloor(i) {
    const m = this.map;
    const x = i % m.w;
    const y = Math.floor(i / m.w);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = m.tileAt(x + dx, y + dy);
        if (t !== undefined && t !== TILE.WALL) return true;
      }
    }
    return false;
  }
};
