// File: src/dungeon/safeRoom.js
// セーフティルーム（2026-12-12）：3 の倍数の階に、5×5 マスの部屋が 1 つ。どのステージ・どの地図でも同じ。
//   ・結界が張ってあり、入れるのは主人公たち（主人公・仲間・エロ味方）だけ。女の子は入れない（入ってしまったら、結界に弾き出される）
//   ・主人公が中にいるあいだ、女の子は手を出せない（結界の外で待つ）
//   ・はじめて入ると、HP と我慢がいっぱいまで戻る（部屋ごとに 1 回）
//   ・まん中に、レベルもどし薬（この冒険で吸われたレベルを、ぜんぶ戻す。部屋ごとに 1 本）
//   場所：開けた 5×5 の床があればそこ。無ければ、床のとなりの岩を掘って作る。数値は balance.safeRoom（仮）
//   どちらも無いとき（2026-12-19。サキュバス学園の教室棟：机が 1 つおきに並び、掘れる岩も無い）：机などの、どけられる置き物を片づけて作る
//     繁華街のカジノの館も（2026-12-22）：テーブルの列のあいだが 3〜4 マスで、並び方によっては開けた 5×5 が無く、100 回に 1 回ほど、部屋が無かった
import { chebyshev } from './gridMath.js';
import { ACADEMY_TERRAINS, academyMovable } from './academyTerrains.js';
import { TILE, DECO } from './tiles.js';
import { clearColumns } from './columns.js';
import { pickLine } from '../core/util.js';

export const SAFE_SIZE = 5;

/** 開けた床も、掘れる岩も無いときに、片づけてよい置き物（地形ごと。無ければ null） */
export function movableFor(terrain) {
  if (ACADEMY_TERRAINS.has(terrain)) return academyMovable();   // 学園：机・寝台など
  if (terrain === 'casino') return new Set([DECO.CTABLE]);      // カジノの館：テーブル
  return null;
}

/** この階に、セーフティルームがあるか */
export function safeRoomFloor(floor, B, { arena = false, boss = false } = {}) {
  const every = B?.safeRoom?.every ?? 3;
  return !arena && !boss && floor > 0 && every > 0 && floor % every === 0;
}

/**
 * 地図に、セーフティルームの場所を決める（gen を書きかえることがある：掘ったとき・置き物を片づけたとき）
 *   movable：どけられる置き物（DECO の Set）。開けた床も、掘れる岩も無いときだけ使う
 *   戻り値：{ x, y, w, h, carved, tidied? } または null
 */
export function placeSafeRoom(gen, rnd = Math.random, movable = null) {
  const S = SAFE_SIZE;
  const { w, h, tiles } = gen;
  const at = (x, y) => tiles[y * w + x];
  const hallAt = (x, y) => (gen.rooms ?? []).some((r) => r.hall && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const heightAt = (x, y) => (gen.height ? gen.height[y * w + x] ?? 0 : 0);
  const near = (x, y, p, d) => p && chebyshev(x + 2, y + 2, p.x, p.y) <= d + 2;
  const fits = (x, y, want) => {
    if (x < 1 || y < 1 || x + S > w - 1 || y + S > h - 1) return false;
    const h0 = heightAt(x, y);
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
      const cx = x + dx;
      const cy = y + dy;
      if (at(cx, cy) !== want || hallAt(cx, cy)) return false;
      if (want === TILE.FLOOR && heightAt(cx, cy) !== h0) return false;   // 段差をまたがない
    }
    return true;
  };
  // 1) 開けた床
  const open = [];
  for (let y = 1; y < h - S; y++) for (let x = 1; x < w - S; x++) {
    if (near(x, y, gen.start, 4) || near(x, y, gen.stairs, 3)) continue;
    if (fits(x, y, TILE.FLOOR)) open.push({ x, y });
  }
  if (open.length) {
    const bare = open.filter((p) => !gen.columns?.list?.some((c) => c.x >= p.x && c.x < p.x + S && c.y >= p.y && c.y < p.y + S));   // 柱（2026-12-28）の立っていない所から
    const from = bare.length ? bare : open;
    const p = from[Math.floor(rnd() * from.length)];
    return { x: p.x, y: p.y, w: S, h: S, carved: false };
  }
  // 2) 岩を掘る：5×5 がまるごと岩で、まわりのどこかが床（そこから入れる）
  const dig = [];
  for (let y = 1; y < h - S; y++) for (let x = 1; x < w - S; x++) {
    if (!fits(x, y, TILE.WALL) || near(x, y, gen.start, 4)) continue;
    let door = null;
    for (let i = 0; i < S && !door; i++) {
      for (const [cx, cy] of [[x + i, y - 1], [x + i, y + S], [x - 1, y + i], [x + S, y + i]]) {
        if (cx >= 0 && cy >= 0 && cx < w && cy < h && at(cx, cy) === TILE.FLOOR) { door = { x: cx, y: cy }; break; }
      }
    }
    if (door) dig.push({ x, y, door });
  }
  if (!dig.length) return movable ? tidySafeRoom(gen, rnd, movable, { S, at, hallAt, near }) : null;
  const p = dig[Math.floor(rnd() * dig.length)];
  const hd = heightAt(p.door.x, p.door.y);
  for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
    const i = (p.y + dy) * w + (p.x + dx);
    tiles[i] = TILE.FLOOR;
    if (gen.deco) gen.deco[i] = 0;
    if (gen.height) gen.height[i] = hd;
    if (gen.tallMask) gen.tallMask[i] = 0;
  }
  return { x: p.x, y: p.y, w: S, h: S, carved: true };
}

/**
 * 3) 置き物を片づける（2026-12-19）：5×5 が、床と、どけられる置き物だけの所。置き物のいちばん少ない所から選び、置き物を床にもどす
 *   （床の飾りは、その 5×5 の中で、いちばん多いもの）
 */
function tidySafeRoom(gen, rnd, movable, { S, at, hallAt, near }) {
  const { w, h, tiles, deco } = gen;
  if (!deco) return null;
  const spots = [];
  for (let y = 1; y < h - S; y++) for (let x = 1; x < w - S; x++) {
    if (near(x, y, gen.start, 4) || near(x, y, gen.stairs, 3)) continue;
    let n = 0;
    let ok = true;
    for (let dy = 0; dy < S && ok; dy++) for (let dx = 0; dx < S && ok; dx++) {
      const t = at(x + dx, y + dy);
      if (hallAt(x + dx, y + dy)) ok = false;
      else if (t === TILE.FLOOR) continue;
      else if (t === TILE.WALL && movable.has(deco[(y + dy) * w + x + dx])) n += 1;
      else ok = false;
    }
    if (ok) spots.push({ x, y, n });
  }
  if (!spots.length) return null;
  const least = Math.min(...spots.map((p) => p.n));
  const best = spots.filter((p) => p.n === least);
  const p = best[Math.floor(rnd() * best.length)];
  const cnt = new Map();
  for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
    const i = (p.y + dy) * w + (p.x + dx);
    if (tiles[i] === TILE.FLOOR) cnt.set(deco[i], (cnt.get(deco[i]) ?? 0) + 1);
  }
  const floorDeco = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
    const i = (p.y + dy) * w + (p.x + dx);
    if (tiles[i] !== TILE.WALL) continue;
    tiles[i] = TILE.FLOOR;
    deco[i] = floorDeco;
  }
  return { x: p.x, y: p.y, w: S, h: S, carved: false, tidied: true };
}

export const inRoom = (r, x, y) => Boolean(r) && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** Exploration のメソッド群 */
export const safeRoomMethods = {
  /** 階の地図ができたら（startFloor から。FloorMap を作る前）：場所を決め、中の敵の出どころ・特別なマスを外す */
  setupSafeRoom(gen, floor, { arena = false } = {}) {
    this.safeRoom = null;
    if (!safeRoomFloor(floor, this.B, { arena, boss: Boolean(gen.boss) })) return null;
    const r = placeSafeRoom(gen, Math.random, movableFor(gen.terrain));   // 学園の机・カジノのテーブルは、片づけて作ることがある
    if (!r) return null;
    clearColumns(gen, r);
    r.cx = r.x + Math.floor(r.w / 2);
    r.cy = r.y + Math.floor(r.h / 2);
    r.healed = false;
    r.potion = true;
    this.safeRoom = r;
    if (gen.enemySpawns) gen.enemySpawns = gen.enemySpawns.filter((s) => !inRoom(r, s.x, s.y));
    if (gen.specialTiles) gen.specialTiles = gen.specialTiles.filter((s) => !inRoom(r, s.x, s.y));
    return r;
  },

  /** 床の物が決まったら：中の物をどけて、まん中にレベルもどし薬 */
  safeRoomPickups() {
    const r = this.safeRoom;
    if (!r) return;
    this.pickups = (this.pickups ?? []).filter((p) => !inRoom(r, p.x, p.y));
    if (r.potion) this.pickups.push({ x: r.cx, y: r.cy, kind: 'levelPotion', safeRoom: true });
    this.floorTraps = (this.floorTraps ?? []).filter((t) => !inRoom(r, t.x, t.y));
    this.traps = (this.traps ?? []).filter((t) => !inRoom(r, t.x, t.y));
  },

  /** 階の配置がそろったら（startFloor の最後）：中に置かれた女の子は外へ、像・祭壇・部位の祭壇は取りのぞく */
  safeRoomFinalize() {
    const r = this.safeRoom;
    if (!r) return;
    for (const u of [...this.units]) {
      if (!inRoom(r, u.tx, u.ty)) continue;
      if (u.kind === 'enemy') {
        if (!this.safeRoomBounce(u, { quiet: true })) this.removeUnit(u);
      } else if (u.kind === 'prop') this.removeUnit(u);
    }
    this.specialTiles = (this.specialTiles ?? []).filter((t) => !inRoom(r, t.x, t.y));
    this.pickups = (this.pickups ?? []).filter((p) => p.safeRoom || !inRoom(r, p.x, p.y));   // あとから置かれた物・罠も（仲間の救出・追跡の罠など）
    this.floorTraps = (this.floorTraps ?? []).filter((t) => !inRoom(r, t.x, t.y));
    this.traps = (this.traps ?? []).filter((t) => !inRoom(r, t.x, t.y));
    this.partAltars = (this.partAltars ?? []).filter((t) => !inRoom(r, t.x, t.y));
    if (this.fountain && inRoom(r, this.fountain.x, this.fountain.y)) this.fountain = null;
  },

  /** 部屋から m マス以内（ふちのまわりも含めて、置き物を置かないとき） */
  nearSafeRoom(x, y, m = 0) {
    const r = this.safeRoom;
    return Boolean(r) && x >= r.x - m && x < r.x + r.w + m && y >= r.y - m && y < r.y + r.h + m;
  },

  inSafeRoom(x, y) {
    return inRoom(this.safeRoom, x, y);
  },
  /** 主人公が、結界の中にいる */
  heroSafe() {
    return Boolean(this.hero) && this.inSafeRoom(this.hero.tx, this.hero.ty);
  },
  /** その子は、このマスに入れない（女の子だけ） */
  safeBlocked(unit, x, y) {
    return unit?.kind === 'enemy' && (this.inSafeRoom(x, y) || Boolean(this.map?.domains && this.combat?.domainLeash?.(unit, x, y)));   // 蜜室の持ち主は、外へ踏み出さない（2026-12-30）
  },

  /** 女の子が結界の中にいたら、外へ弾き出す。戻り値：弾いたか */
  safeRoomBounce(e, { quiet = false } = {}) {
    const r = this.safeRoom;
    if (!r || !e || e.kind !== 'enemy' || !this.units.includes(e) || !inRoom(r, e.tx, e.ty)) return false;
    let best = null;
    for (let rr = 1; rr <= r.w + 4 && !best; rr++) {
      for (let dy = -rr; dy <= rr && !best; dy++) for (let dx = -rr; dx <= rr; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rr) continue;
        const x = e.tx + dx;
        const y = e.ty + dy;
        if (inRoom(r, x, y) || !this.map.isWalkable(x, y) || this.unitAt(x, y)) continue;
        best = { x, y };
        break;
      }
    }
    if (!best) return false;
    const c = this.combat;
    const from = c.body(e);
    e.moveTo(best.x, best.y);
    if (!quiet) this.emit('unitStep', e);
    if (!quiet && this.map.isVisible(best.x, best.y)) {
      const b = c.body(e);
      c.fx({ type: 'ring', x: from.x, y: from.y - 20, r: 46, color: '#fff2c8', width: 5, alpha: 0.9, life: 0.6 });
      c.fx({ type: 'burst', x: b.x, y: b.y - 30, shapes: ['star', 'dot'], colors: ['#ffffff', '#ffe6a8'], count: 10, speed: [40, 120], size: [3, 6], life: 0.6 });
      c.fx({ type: 'callout', x: b.x, y: c.head(e).y - 40, text: '結界に弾かれた', color: '#fff2c8', size: 15, life: 1.2, rise: 8 });
      c.emit('se', { id: 'hs_barrier', tx: best.x, ty: best.y, gain: 0.6 });
    }
    return true;
  },

  /**
   * 女の子の番のはじめ（actEnemy から）：主人公が結界の中にいるあいだは、手を出せない（外で待つ）。戻り値：この番を使ったか
   */
  safeRoomEnemyTurn(e, boundPhase) {
    if (!this.safeRoom) return false;
    if (this.safeRoomBounce(e)) return true;
    if (boundPhase || !this.heroSafe()) return false;
    e.intent = null;
    e.telegraph = null;
    e.pendingSkill = null;
    const r = this.safeRoom;
    const d = chebyshev(e.tx, e.ty, r.cx, r.cy);
    // 見えている子は、結界のそばまで来て、のぞきこむ（たまに、ひとこと）
    if (this.map.isVisible(e.tx, e.ty) && d > 3 && Math.random() < 0.5) this.stepTowardTile?.(e, r.cx, r.cy);
    else if (Math.random() < 0.3) this.wanderStep(e);
    if (d <= 4 && this.map.isVisible(e.tx, e.ty) && Math.random() < 0.08) {
      const lines = this.B.safeRoom?.lines ?? ['出ておいで……♡', 'ずっと、そこにいるつもり？', '待ってるからね♡'];
      this.combat.speak?.(e, pickLine(lines), { bubble: true });
    }
    return true;
  },

  /** 主人公が歩いたあと（doMove から）：はじめて入ったら、HP と我慢がいっぱいまで戻る */
  safeRoomStep() {
    const r = this.safeRoom;
    if (!r || !this.heroSafe()) return false;
    if (!r.entered) {
      r.entered = true;
      this.emit('safeRoomEnter', r);
    }
    if (r.healed) return false;
    r.healed = true;
    const c = this.combat;
    const hs = c.hs;
    const hp = Math.max(0, hs.maxHp - hs.hp);
    const mp = c.limitOn?.() ? 0 : Math.max(0, hs.maxMp - hs.mp);
    hs.hp += hp;
    hs.mp += mp;
    const hero = this.hero;
    const hb = c.body(hero);
    const hy = c.head(hero).y;
    c.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 120, color: '#fff2c8', width: 6, alpha: 0.9, life: 1.0 });
    c.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['heart', 'star', 'dot'], colors: ['#ffffff', '#ffe6a8', '#ffc4de'], count: 24, speed: [40, 140], size: [3, 7], life: 1.2, gravity: -50, glow: true });
    c.fx({ type: 'callout', x: hb.x, y: hy - 90, text: 'セーフティルーム', color: '#fff2c8', size: 24, life: 2.0, wobble: 0.04 });
    if (hp > 0) c.fx({ type: 'damage', delay: 0.4, x: hb.x - 30, y: hy - 30, text: `HP +${hp}`, style: 'heal' });
    if (mp > 0) c.fx({ type: 'damage', delay: 0.6, x: hb.x + 30, y: hy - 30, text: `我慢 +${mp}`, style: 'heal' });
    c.emit('se', { id: 'holyChime', gain: 0.6 });
    c.emit('log', 'note', { text: `セーフティルーム：結界の中は、女の子たちが入ってこられない（HP +${hp}・我慢 +${mp}${c.limitOn?.() ? '・限界のあいだは、我慢は戻らない' : ''}）` });
    c.emit('persist');
    return true;
  },

  /** レベルもどし薬（checkPickup から）：この冒険で吸われたレベルを、ぜんぶ戻す。吸われていなければ、置いたまま */
  drinkSafePotion(pk) {
    const c = this.combat;
    const hs = c.hs;
    const lost = c.eco?.levelsLostThisRun?.() ?? 0;
    const hero = this.hero;
    const hb = c.body(hero);
    const hy = c.head(hero).y;
    if (lost <= 0) {
      if (!pk.told) {
        pk.told = true;
        c.fx({ type: 'callout', x: hb.x, y: hy - 70, text: 'レベルもどし薬：吸われたレベルは無い（置いておける）', color: '#ffe6a8', size: 15, life: 1.8, rise: 6 });
      }
      return false;
    }
    this.pickups = this.pickups.filter((p) => p !== pk);
    if (this.safeRoom) this.safeRoom.potion = false;
    const before = hs.level;
    hs.level += lost;
    hs.maxMp += lost * (this.B.battle.levelUp?.mp ?? 0);   // 最大の我慢も、戻したレベルの分だけ（商人の「力を呼び戻す」と同じ）
    hs.exp = 0;
    c.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 110, color: '#ffd36b', width: 7, alpha: 0.95, life: 0.9 });
    c.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['star', 'dot'], colors: ['#ffd36b', '#ffffff', '#fff0b2'], count: 28, speed: [80, 220], size: [4, 8], life: 1.0, gravity: -60, glow: true });
    c.fx({ type: 'callout', x: hb.x, y: hy - 80, text: `Lv${before} → Lv${hs.level}`, color: '#ffe066', size: 34, life: 1.8, wobble: 0.06 });
    c.emit('se', { id: 'learn' });
    c.emit('log', 'note', { text: `レベルもどし薬：この冒険で吸われていた力が戻った（Lv${before} → Lv${hs.level}）` });
    c.emit('persist');
    return true;
  }
};
