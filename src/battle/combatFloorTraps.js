// File: src/battle/combatFloorTraps.js
// Combat のメソッド群：床のトラップ（docs/traps.md・data/floorTraps.js）。数値は balance.js の floorTraps
//   階の始めに、いくつか隠して置く（makeFloorTraps。exp.floorTraps：{ x, y, id, revealed }）
//   踏むまで分からない。踏むと 1 回だけ効いて消える。「罠見の水晶」を使うと、その階のトラップがすべて見える
//   悪い効果とイベントは、女の子に負けるきっかけになるもの（見えなくなる・動けなくなる・呼ばれる・そばへ飛ばされる など）
//   一時状態は、脱出のクリック数を変えないもの（目が離せない・移動不能・魅了・魔力漏出・弱点看破・体勢崩し・夢の霧）だけ使う
import { FLOOR_TRAPS, GOOD_TRAP_IDS, BAD_TRAP_IDS } from '../data/floorTraps.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { ENEMY_DIALOGUE } from '../data/enemyDialogue.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { HARVEST_TRAP_IDS } from './combatTrapHarvest.js';
import { pick } from '../core/util.js';
import { TILE } from '../dungeon/tiles.js';

/** 来た階段から下りの階段までの、いちばん短い道（マスの一覧。たどれなければ空） */
function shortestPath(map, from, to) {
  if (!to) return [];
  const w = map.w;
  const prev = new Int32Array(w * map.h).fill(-2);
  const q = [from.y * w + from.x];
  prev[q[0]] = -1;
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi];
    if (i === to.y * w + to.x) break;
    const x = i % w;
    const y = (i - x) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!map.isWalkable(nx, ny)) continue;
      const j = ny * w + nx;
      if (prev[j] !== -2) continue;
      prev[j] = i;
      q.push(j);
    }
  }
  const out = [];
  for (let i = to.y * w + to.x; i >= 0 && prev[i] !== -2; i = prev[i]) out.push({ x: i % w, y: Math.floor(i / w) });
  return out.reverse();
}

/** 通路・部屋の出入り口のマス（縦か横に、ちょうど 2 方向だけ歩ける） */
function isChoke(map, x, y) {
  const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => map.isWalkable(x + dx, y + dy)).length;
  return n <= 2;
}

/**
 * その階に隠すトラップ（良い効果 goodRate、残りは悪い効果とイベント）。
 * 踏まれやすいように置く：onPath の割合は、来た階段から下りの階段までの道の上。残りは、通路・出入り口を onChoke の重みで選びやすく
 */
/** トラップを置けるマス（拾える物・キャラ・来た階段のそば・下りの階段のとなりを避ける） */
function trapOk(exp, gen, T, extra = []) {
  const map = exp.map;
  const taken = new Set([...(exp.pickups ?? []), ...extra].map((p) => `${p.x},${p.y}`));
  return (x, y) => (exp.dropSpot ? exp.dropSpot(x, y) : map.tileAt(x, y) === TILE.FLOOR && !exp.unitAt(x, y)) && !taken.has(`${x},${y}`)
    && Math.abs(x - gen.start.x) + Math.abs(y - gen.start.y) >= T.minStartDist
    && !(gen.stairs && Math.abs(x - gen.stairs.x) + Math.abs(y - gen.stairs.y) < 2);
}
const trapId = (T) => Math.random() < T.goodRate ? pick(GOOD_TRAP_IDS) : pick(BAD_TRAP_IDS);
/** 重みつきで 1 つ（通路・出入り口が onChoke 倍） */
function pickWeighted(pool) {
  let r = Math.random() * pool.reduce((t, c) => t + c.w, 0);
  for (const c of pool) { r -= c.w; if (r <= 0) return c; }
  return pool[0];
}

export function makeFloorTraps(exp, gen, floor, B) {
  const T = B.floorTraps;
  const map = exp.map;
  const ok = trapOk(exp, gen, T);
  const cells = [];
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (ok(x, y)) cells.push({ x, y, w: isChoke(map, x, y) ? T.onChoke : 1 });
  const n = Math.min(cells.length, T.perFloor.min + Math.floor(Math.random() * (T.perFloor.max - T.perFloor.min + 1)) + Math.floor((floor - 1) * T.perFloorAdd));
  const out = [];
  const used = new Set();
  const put = (c) => {
    used.add(`${c.x},${c.y}`);
    out.push({ x: c.x, y: c.y, id: trapId(T), revealed: false });
  };
  // 道の上（間を空けて）
  const path = shortestPath(map, gen.start, gen.stairs).filter((c) => ok(c.x, c.y));
  const onPath = Math.min(path.length, Math.round(n * T.onPath));
  for (let k = 0; k < onPath; k++) {
    const c = path[Math.floor(((k + 0.5 + (Math.random() - 0.5) * 0.6) / onPath) * path.length)];
    if (c && !used.has(`${c.x},${c.y}`)) put(c);
  }
  // 残り：通路・出入り口を選びやすく
  while (out.length < n) {
    const pool = cells.filter((c) => !used.has(`${c.x},${c.y}`));
    if (!pool.length) break;
    put(pickWeighted(pool));
  }
  return out;
}

/**
 * 置き物の下から取りのぞいた分を、ほかのマスに置き直す（2026-12-22：トラップが先に置かれるので、部位の祭壇・泉の下になった分だけ、階の数が perFloor.min より少なくなっていた）
 */
export function moreFloorTraps(exp, gen, k, B) {
  const T = B.floorTraps;
  const map = exp.map;
  const ok = trapOk(exp, gen, T, exp.floorTraps ?? []);
  const pool = [];
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (ok(x, y) && !exp.fixtureAt(x, y)) pool.push({ x, y, w: isChoke(map, x, y) ? T.onChoke : 1 });
  const out = [];
  while (out.length < k && pool.length) {
    const c = pickWeighted(pool);
    pool.splice(pool.indexOf(c), 1);
    out.push({ x: c.x, y: c.y, id: trapId(T), revealed: false });
  }
  return out;
}

export const floorTrapMethods = {
  /** 主人公がそのマスを踏んだ（exploration.doMove） */
  stepFloorTrap(x, y) {
    const list = this.exp.floorTraps;
    const t = list?.find((k) => k.x === x && k.y === y);
    if (!t || this.bound || this.defeated) return false;
    this.exp.floorTraps = list.filter((k) => k !== t);
    this.triggerFloorTrap(t);
    return true;
  },

  /** 罠見の水晶：その階のトラップを、すべて見えるようにする。見えた数 */
  revealFloorTraps() {
    let n = 0;
    for (const t of this.exp.floorTraps ?? []) if (!t.revealed) { t.revealed = true; n++; }
    return n;
  },

  /** トラップが効く */
  triggerFloorTrap(t) {
    const def = FLOOR_TRAPS[t.id];
    if (!def) return;
    const T = this.B.floorTraps;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const run = this.save.currentRun;
    const hs = this.hs;
    // 踏んだ：床が光る（良い効果は水色、悪い効果はピンク）。作り直した罠（combatTrapHarvest.js）は、そちらで大きく見せる
    const harvest = !def.good && HARVEST_TRAP_IDS.has(t.id);
    if (!harvest) this.fx({ type: 'glyph', x: hb.x, y: hb.y + 42, style: def.good ? 'star' : 'heart', color: def.color, sub: '#ffffff', r: 56, life: 0.9, spin: 3 });
    if (!harvest) this.fx({ type: 'callout', x: hb.x, y: hy - 96, text: `${def.good ? '✦' : '♥'} ${def.label}`, color: def.color, size: 24, life: 2.0, rise: 14 });
    if (!def.good && !harvest) this.fx({ type: 'wash', color: def.color, alpha: 0.22, mode: 'edge', life: 0.9, inSec: 0.05 });
    this.emit('se', { id: def.good ? 'holyChime' : 'trapSpring', tx: hero.tx, ty: hero.ty });
    this.emit('log', def.good ? 'floorTrapGood' : 'floorTrapBad', { label: def.label, text: def.text });
    if (this.exp.travel) this.exp.stopTravel?.('トラップ');
    if (!def.good) {
      run.trapCaught = { id: t.id, turn: this.exp.turnCount, label: def.label, color: def.color };   // 罠にかかって果てる（climaxKind.js）
      // 罠の中で、あの子のチャームポイントが頭に浮かぶ
      const G = this.B.charmGlimpse;
      const girl = this.exp.units
        .filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= G.trapDist && (this.exp.map.isVisible?.(u.tx, u.ty) ?? true))
        .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0];
      if (girl) this.later(0.7, () => { if (this.exp.units.includes(girl)) this.charmGlimpse(girl); });
    }
    const status = (id, turns) => this.handleEvents(this.conditions.addStatus(id, turns), null, null);
    if (harvest && this.trapHarvestTrigger?.(t, def)) { this.emit('persist'); return; }
    switch (t.id) {
      // ---- 良い効果 ----
      case 'healSpring': {
        const n = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * T.heal));
        hs.mp += n;
        this.fx({ type: 'damage', x: hb.x, y: hy - 20, text: `我慢 +${n}`, style: 'heal' });
        break;
      }
      case 'guardBlessing': this.buffs.add('drainGuard', T.buffTurns); break;
      case 'powerShrine': this.buffs.add('atkUp', T.buffTurns); break;
      case 'stealthMoss': this.buffs.add('stealth', T.buffTurns); break;
      case 'treasure': {
        // 隠し宝箱：レリックを 1 つ選べる（2026-11-24）
        this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 64, text: '隠し宝箱を見つけた！', color: '#ffd36b', size: 18, life: 1.6 });
        this.later(0.4, () => this.openChest('隠し宝箱：レリックを 1 つ選ぶ'));
        break;
      }
      case 'rpShard': {
        if (this.save.sandboxBackup) break;
        const n = T.rpBase + (run.floor ?? 1);
        this.p.rp = (this.p.rp ?? 0) + n;
        this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 64, text: `雪辱ポイント +${n}`, color: '#9fe3ff', size: 18, life: 1.8 });
        break;
      }
      // ---- 悪い効果 ----
      case 'pinkGas': status('dreamFog', T.fogTurns); this.lureNearest(3); this.spillFrom?.(null, 1, { near: true, label: '桃色のガスで、こぼれた' }); break;
      case 'sweetMist': status('gazeLocked', 2); status('manaLeak', T.leakTurns); this.gimmickDrain(null, T.mistMpRate ?? 0.12, 'all', '甘い霧', { soft: true }); this.lureNearest(2); break;
      case 'alarmBell': {
        let n = 0;
        for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0 && !u.lured) { u.lured = true; n++; }
        this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 160, color: def.color, width: 5, alpha: 0.7, life: 1.2 });
        if (n) this.emit('log', 'girlNote', { text: `鈴の音で、${n} 人の女の子に居場所を知られた` });
        break;
      }
      case 'snare': this.huntSnareTrigger?.(t); break;   // 通りすがりの罠（狩人が狩られる夜。combatHunt.js）
      case 'pitfall': status('pinned', T.pitTurns); this.lureNearest(2); break;
      case 'heartShackle': status('pinned', 1); this.callNearest(T.shackleSteps); break;
      case 'mirrorHall': status('weakExposed', T.exposeTurns); break;
      case 'memoryFloor': this.addDensity?.(T.memoryDensity, { full: true }); break;
      case 'slickFloor': {
        const list = this.terrain();
        const cells = this.freeTilesAround(hero.tx, hero.ty, 1, 2, false).slice(0, T.slickN);
        for (const c of cells) list.push({ kind: 'slick', owner: null, x: c.x, y: c.y, turns: T.slickTurns, born: this.exp.turnCount, label: 'ぬるぬるの床', color: '#9fe3ff', ready: 0 });
        break;
      }
      case 'leakRune': status('manaLeak', T.leakTurns + 2); this.spillFrom?.(null, 1, { near: true, label: 'ゆるんで、こぼれた' }); this.lureNearest(2); break;
      case 'charmTrap': status('charmed', 1); this.callNearest(T.shackleSteps); break;
      // ---- イベント ----
      case 'summonCircle': {
        // 2026-12-12：召喚の子（ボス級。combatSummon.js）を呼ぶ。出せないとき（階に 1 人・冒険で上限）は、いつもの子
        const sg = this.summonByTrap?.();
        const cell = sg ? null : this.exp.hiddenSpawnCell?.(3, 7);
        const u = sg ?? (cell ? this.trapSpawn(cell.x, cell.y) : null);
        if (u) this.emit('log', 'girlNote', { text: `召喚陣で、${u.name}が呼ばれた……（居場所を知られている）` });
        break;
      }
      case 'warp': {
        // 2026-12-28：歩いて行ける所にいる子のそばだけ（閉じた牢の子を選ぶと、牢に閉じこめられて、出られなくなっていた）
        const spots = (u) => this.freeTilesAround(u.tx, u.ty, 1, 1, true).filter((p) => this.exp.walkableFromHero(p.x, p.y));
        const girls = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.caged && spots(u).length);
        const g = girls.length ? pick(girls) : null;
        const cell = g ? pick(spots(g)) : null;
        if (!cell) { status('dreamFog', T.fogTurns); break; }
        const from = this.body(hero);
        const fx0 = hero.tx;
        const fy0 = hero.ty;
        hero.moveTo(cell.x, cell.y);
        hero.fromX = cell.x;
        hero.fromY = cell.y;
        g.lured = true;
        this.exp.refresh?.();
        const D = this.warpVisual?.(hero, fx0, fy0, from, { color: def.color }) ?? 0;   // 2026-12-04：光に溶けて、女の子のそばに現れる
        this.later(D * 0.62 + 0.4, () => { if (this.exp.units.includes(g)) this.speak(g, pick(['あら……自分から来てくれたの？♡', 'ふふ、罠にかかって、わたしのところへ♡', 'ぱっと現れたね。……ふふ、待ってた', 'いらっしゃい♡ ……もう、逃がさないよ'])); });
        break;
      }
      case 'mimicChest': {
        const cell = pick(this.freeTilesAround(hero.tx, hero.ty, 1, 1, true));
        const u = cell ? this.trapSpawn(cell.x, cell.y) : null;
        if (!u) break;
        const bindId = ENEMIES_BY_ID[u.speciesId]?.bindSkills?.[0];
        this.later(0.5, () => {
          if (!this.exp.units.includes(u) || this.bound || this.defeated) return;
          this.speak(u, pick(['じゃーん♡ 宝物は、わたしでした〜', '開けちゃったね♡ ……中身は、わたし', 'お宝だと思った？ ……ざんねん、わたしでした♡', '欲ばりさん、みーつけた♡']));
          if (bindId) this.startBound(u, bindId);
        });
        break;
      }
      case 'lostGirl': {
        const cell = pick(this.freeTilesAround(hero.tx, hero.ty, 1, 1, true));
        const u = cell ? this.trapSpawn(cell.x, cell.y) : null;
        if (!u) break;
        status('offBalance', 2);
        this.later(0.5, () => { if (this.exp.units.includes(u)) this.speak(u, pick(['ねえ、道に迷っちゃったの……♡ いっしょにいて？', 'よかった、ひとりで心細かったの……♡ ぎゅってして？', 'ねえ、出口わかる？ ……わからないなら、ここにいよ♡', '置いていかないで？ ……そばにいて♡'])); });
        break;
      }
      default: break;
    }
    this.emit('persist');
  },

  /** 罠にかかって果てた：女の子たちが、まわり（2〜7 マス）に悪い罠を n 個 仕掛け直す（見えない）。仕掛けた数 */
  replantFloorTraps(n) {
    const hero = this.exp.hero;
    if (!hero || !this.exp.map) return 0;
    const list = (this.exp.floorTraps ??= []);
    const cells = this.freeTilesAround(hero.tx, hero.ty, 2, 7, true)
      .filter((c) => (this.exp.trapSpot ? this.exp.trapSpot(c.x, c.y) : this.exp.map.tileAt(c.x, c.y) === TILE.FLOOR) && !list.some((t) => t.x === c.x && t.y === c.y));
    let k = 0;
    for (; k < n && cells.length; k++) {
      const c = cells.splice(Math.floor(Math.random() * cells.length), 1)[0];
      list.push({ x: c.x, y: c.y, id: pick(BAD_TRAP_IDS), revealed: false });
    }
    return k;
  },

  /** トラップで女の子を出す（居場所を知っている） */
  trapSpawn(x, y) {
    const sp = this.exp.randomSpecies?.();
    if (!sp) return null;
    const u = this.exp.spawnEnemy(sp, x, y);
    if (!u) return null;
    u.enter = { how: 'magic', say: '' };   // 罠の魔法陣が、呼び出す
    u.lured = true;
    this.exp.refresh?.();
    const b = this.body(u);
    this.fx({ type: 'burst', x: b.x, y: this.head(u).y, shapes: ['heart', 'star'], colors: [this.theme(u).main, '#ffffff'], count: 18, speed: [60, 180], size: [4, 9], life: 0.9, glow: true });
    const line = ENEMY_DIALOGUE[sp]?.speech;
    if (line && this.exp.map.isVisible?.(x, y)) this.later(0.3, () => { if (this.exp.units.includes(u)) this.speak(u, line); });
    return u;
  },

  /** いちばん近い女の子 n 人に、居場所を知らせる */
  lureNearest(n) {
    const hero = this.exp.hero;
    const list = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0)
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty));
    for (const u of list.slice(0, n)) u.lured = true;
  },

  /** いちばん近い女の子が、steps 歩こちらへ寄ってくる（居場所も知られる） */
  callNearest(steps) {
    const hero = this.exp.hero;
    const list = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null)
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty));
    const u = list[0];
    if (!u) return;
    u.lured = true;
    for (let i = 0; i < steps && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1; i++) this.exp.stepTowardUnit?.(u, hero);
    this.exp.refresh?.();
  }
};
