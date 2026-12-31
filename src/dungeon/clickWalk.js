// File: src/dungeon/clickWalk.js
// クリックで歩く（2026-12-25 に exploration.js から分けて、作り直した）。Exploration に混ぜるメソッド群。決まりは docs/click-walk.md
//   押したマス → 実際に行くマスと道（planWalk）→ 1 ターンに 1 歩（travelStep）。画面の下見（ui/screenEffects.js の drawPointerTile）も、同じ planWalk を使う（見えたとおりに歩く）
//   前は：
//     ・行けないマスを押したとき、段差を逆向きに調べていた（下から行けない台の上を「行ける」と選び、押しても動かなかった）
//     ・となりのマスは、段差・壁の角のとき、まわり道を探さずに、何も起きなかった
//     ・見えている子が 2 マス以内にいると、1 歩ごとに止まった（上の階・下の階の子でも）
//     ・見えている罠・ぬるぬるの床・技の予告のマス・女の子のすぐとなりを、避けずに通った
//     ・見えていない子を避けて歩いた（いる場所が、道で分かってしまう）
import { DIRS8, canStep, chebyshev } from './gridMath.js';
import { hasLevels, climbOk, reachOk, standTop, standLow } from './levels.js';
import { DECO } from './tiles.js';

const STEP = 10;   // 1 歩の重さ。避けたいマスは、これに足す（balance.explore.walk）
const STICKY = new Set(['slick', 'sofa', 'ribbon']);   // 踏むと足を取られる床：ぬるぬる・ソファ・リボン（水の都。2026-12-30）

/** 夢見の屋敷の、踏むと悪いことが起きる床（効き目は battle/combatMansion.js の mansionStep）：2026-12-31 前は、部屋のまん中の魔法陣や蔓の上を、よけずに通っていた */
const ROOM_HAZARD = { [DECO.RUNE]: '魔法陣', [DECO.VINE]: '蔓', [DECO.TORII]: '鳥居', [DECO.BED]: 'ベッド', [DECO.CONFESS]: '告解室' };

/** 小さい順に取り出す箱（道さがし用。番号と重さ） */
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const { k, v } = this;
    let i = k.length;
    k.push(key); v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p]; v[i] = v[p];
      i = p;
    }
    k[i] = key; v[i] = val;
  }
  pop() {
    const { k, v } = this;
    const top = v[0];
    const key = k.pop();
    const val = v.pop();
    const n = k.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c += 1;
        if (k[c] >= key) break;
        k[i] = k[c]; v[i] = v[c];
        i = c;
      }
      k[i] = key; v[i] = val;
    }
    return top;
  }
}

export const clickWalkMethods = {
  /** 画面に見えている子か（見えていない子・姿を消している子の居場所は、道にも、押したときの答えにも出さない） */
  unitShown(u) {
    if (!u) return false;
    if (u === this.hero || this.base) return true;
    if (u.kind === 'enemy' || u.kind === 'adventurer') return !u.cloaked && !u.hiding && this.map.isVisible(u.tx, u.ty);
    return true;
  },

  /** そのマスの、見えている子 */
  shownUnitAt(x, y) {
    const u = this.unitAt(x, y);
    return u && this.unitShown(u) ? u : null;
  },

  /** そのマスのとなりに、触れられる子がいるか（高さの違う子は数えない）。except：近づこうとしている子 */
  foeBeside(x, y, except = null) {
    return this.foesBeside(x, y, except)[0] ?? null;
  },
  foesBeside(x, y, except = null) {
    return this.units.filter((u) => u.kind === 'enemy' && u !== except && this.unitShown(u) && chebyshev(u.tx, u.ty, x, y) <= 1 && reachOk(this.map, x, y, u.tx, u.ty));
  },

  /**
   * 知らずに踏みたくない、見えているもの（名前）。無ければ null
   *   見えているトラップ・女の子の罠・ぬるぬるの床・ソファ・結界・飢えた祭壇・捧げの泉・屋敷の仕掛けの床。隠れているトラップは、数えない（道で、ばれないように）
   */
  walkHazardAt(x, y) {
    const c = this.combat;
    if (this.fountain && this.fountain.x === x && this.fountain.y === y) return '捧げの泉';
    if (this.floorTraps?.some((t) => t.revealed && t.x === x && t.y === y)) return 'トラップ';
    if (this.traps?.some((t) => t.x === x && t.y === y)) return '罠';
    const tr = this.terrain?.find((t) => STICKY.has(t.kind) && t.x === x && t.y === y);
    if (tr) return tr.label || 'ぬるぬるの床';
    if (c.barrierAt?.(x, y)) return '結界';
    if (this.map.petalPaths && c.shorePathBold?.(x, y)) return '花びらの道';
    const room = this.roomHazard(x, y);
    if (room) return room;
    const rite = c.riteDangerAt?.(x, y);
    if (rite?.kind === 'hunger' && c.riteDangerAt(this.hero.tx, this.hero.ty)?.kind !== 'hunger') return `飢えた${rite.label ?? '祭壇'}`;
    return null;
  },

  /** 屋敷の仕掛けの床の名前（ほかのステージでは、同じ飾りでも効かない） */
  roomHazard(x, y) { return this.mansion && !this.base ? ROOM_HAZARD[this.map.decoAt(x, y)] ?? null : null; },

  /**
   * 主人公から、行ける所ぜんぶへの重さ（いちばん軽い道）。1 歩 10 に、避けたいマスのぶんを足す
   * @param {boolean} [bold] 女の子のそば・予告・特別なマスを、避けない（踏みたくないものは、避ける）
   * @param {{ crowd?: boolean }} [o] crowd: false＝ふさいでいる子を、いないものとして数える（だれがふさいでいるかを調べる：walkJam）
   * @returns {{ cost: Int32Array, enter: Int32Array, w: number }} cost：行けない所は -1。enter：そのマスへ入る重さ（ふさがっていれば -1）
   */
  walkField(bold = false, { crowd = true } = {}) {
    const m = this.map;
    const { w, h } = m;
    const W = this.B.explore.walk;
    const hero = this.hero;
    const enter = new Int32Array(w * h).fill(-1);
    for (let i = 0; i < enter.length; i++) if (m.explored[i] && this.walk(i % w, (i / w) | 0)) enter[i] = STEP;
    const add = (x, y, n) => { if (x >= 0 && y >= 0 && x < w && y < h && enter[y * w + x] >= 0) enter[y * w + x] += n; };
    if (this.base) for (const c of m.camp?.circles ?? []) add(c.x, c.y, W.hazard);   // 魔法陣：乗ると、すぐ別の部屋へ移る。通りぬけでは踏まない（2026-12-31。面影の間で書架へ歩くと、浮島へ戻されていた）
    if (!this.base) {
      // 見えている子のとなり・技の予告のマス・特別なマス・踏みたくないもの：まわり道があれば、よける
      if (!bold) for (const u of this.units) {
        if (u.kind !== 'enemy' || !this.unitShown(u)) continue;
        for (const d of DIRS8) if (m.inBounds(u.tx + d.dx, u.ty + d.dy) && reachOk(m, u.tx, u.ty, u.tx + d.dx, u.ty + d.dy)) add(u.tx + d.dx, u.ty + d.dy, W.contact);
        for (const t of u.telegraph?.tiles ?? []) add(t.x, t.y, W.aimed);
      }
      if (!bold) for (const t of this.litTiles()) add(t.x, t.y, W.aimed);
      if (!bold) for (const t of this.specialTiles ?? []) if (m.explored[t.y * w + t.x]) add(t.x, t.y, W.special);
      if (!bold) for (const t of this.terrain ?? []) if (t.kind === 'powder' || t.kind === 'sweet') add(t.x, t.y, W.special);   // 粉・甘い香り：まわり道があれば、よける（すぐ消えるので、聞かない）
      if (!bold) for (const t of this.terrain ?? []) if (t.cloud) for (let y = t.cy - t.r; y <= t.cy + t.r; y++) for (let x = t.cx - t.r; x <= t.cx + t.r; x++) add(x, y, W.special);
      for (const [x, y] of this.hazardTiles()) if (this.walkHazardAt(x, y)) add(x, y, W.hazard);
      if (this.mansion) for (let i = 0; i < enter.length; i++) if (enter[i] >= 0) {
        if (ROOM_HAZARD[m.deco[i]]) enter[i] += W.hazard;
        else if (!bold && m.deco[i] === DECO.PENDULUM) enter[i] += W.special;   // 時計塔の振り子の床：立っていると、いちばん近い子が寄ってくる
      }
    }
    // ふさがっているマス：見えている子・置き物（入れ替われる仲間・冒険者は通れる）
    if (crowd) for (const u of this.units) {
      if (u === hero || !this.unitShown(u)) continue;
      if (u.kind === 'ally' || (u.kind === 'adventurer' && !u.adv.binders.length && !(u.adv.down > 0))) continue;
      enter[u.ty * w + u.tx] = -1;
    }
    const cost = new Int32Array(w * h).fill(-1);
    const heap = new Heap();
    const s = hero.ty * w + hero.tx;
    enter[s] = Math.max(enter[s], STEP);
    cost[s] = 0;
    heap.push(0, s);
    const done = new Uint8Array(w * h);
    while (heap.size) {
      const i = heap.pop();
      if (done[i]) continue;
      done[i] = 1;
      const x = i % w;
      const y = (i / w) | 0;
      for (const d of DIRS8) {
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (done[j] || enter[j] < 0) continue;
        const e = this.walkEdge(x, y, d.dx, d.dy);
        if (e < 0) continue;
        const k = cost[i] + enter[j] + e;
        if (cost[j] >= 0 && cost[j] <= k) continue;
        cost[j] = k;
        heap.push(k, j);
      }
    }
    return { cost, enter, w };
  },

  /** 主人公が 1 回動くと弾ける、床の光（看板の攻め。battle/signature/）。味方への合図（mark）と、見せかけ（fake）は、数えない（2026-12-31） */
  litTiles() { return (this.strikes ?? []).filter((k) => !k.mark && !k.fake && k.delay <= 1).flatMap((k) => k.tiles); },
  litAt(x, y) { return this.litTiles().some((k) => k.x === x && k.y === y); },

  /** 踏みたくないものが、ありそうなマス（walkHazardAt で確かめる前の候補） */
  hazardTiles() {
    const out = [];
    if (this.fountain) out.push([this.fountain.x, this.fountain.y]);
    for (const t of this.floorTraps ?? []) if (t.revealed) out.push([t.x, t.y]);
    for (const t of this.traps ?? []) out.push([t.x, t.y]);
    for (const t of this.terrain ?? []) if (!t.cloud && STICKY.has(t.kind)) out.push([t.x, t.y]);
    for (const b of this.combat.barriers?.() ?? []) out.push([b.x, b.y]);
    for (const P of this.map.petalPaths ?? []) if (P.live) for (const i of P.on) out.push([i % this.map.w, Math.floor(i / this.map.w)]);   // 水の都の、花びらの道（まん中で、蜜室の花が咲く）
    for (const r of this.combat.npcRiteMarks?.() ?? []) if (r.phase === 'hunger') for (let y = r.y - 2; y <= r.y + 2; y++) for (let x = r.x - 2; x <= r.x + 2; x++) out.push([x, y]);
    const seen = new Set();
    return out.filter(([x, y]) => { const k = y * this.map.w + x; return !seen.has(k) && seen.add(k); });
  },

  /** となりへ 1 歩：進めなければ -1。進めるなら、足す重さ（飛び降りるときだけ、少し） */
  walkEdge(x, y, dx, dy) {
    if (!canStep(this.walk, x, y, dx, dy)) return -1;   // 角は、壁だけを見る（女の子のわきは、斜めに抜けられる。doMove と同じ）
    if (!hasLevels(this.map)) return 0;
    if (!climbOk(this.map, x, y, x + dx, y + dy)) return -1;
    return standTop(this.map, x + dx, y + dy) < standLow(this.map, x, y) ? this.B.explore.walk.drop : 0;
  },

  /** 主人公 → (tx, ty) の道 [{ x, y }, …]（主人公のマスは入れない）。同じ重さなら、まっすぐに近い道 */
  walkPath(field, tx, ty) {
    const { cost, enter, w } = field;
    const hero = this.hero;
    const h = this.map.h;
    let i = ty * w + tx;
    if (cost[i] < 0) return null;
    const path = [];
    const vx = tx - hero.tx;
    const vy = ty - hero.ty;
    while (cost[i] > 0) {
      const x = i % w;
      const y = (i / w) | 0;
      path.push({ x, y });
      let best = null;
      for (const d of DIRS8) {
        const px = x - d.dx;
        const py = y - d.dy;
        if (px < 0 || py < 0 || px >= w || py >= h) continue;
        const j = py * w + px;
        if (cost[j] < 0 || cost[j] >= cost[i]) continue;
        const e = this.walkEdge(px, py, d.dx, d.dy);
        if (e < 0 || cost[j] + enter[i] + e !== cost[i]) continue;
        const off = Math.abs((px - hero.tx) * vy - (py - hero.ty) * vx);
        if (!best || off < best.off) best = { j, off };
      }
      if (!best) return null;
      i = best.j;
    }
    return path.reverse();
  },

  /**
   * 女の子が道をふさいでいるだけの所か（2026-12-31）：いないことにすれば行ける道の、いちばん手前の子と、その子の手前のマス。壁・段差・暗がりのせいなら null
   *   前は、「そこへ上がる道・回る道が、まだ見つかっていない」と出たり、壁ごしに近い、関係のない所へ歩いたりしていた
   * @returns {{ unit: object, at: { x: number, y: number } | null } | null}
   */
  walkJam(tx, ty) {
    const m = this.map, w = m.w, hero = this.hero;
    if (this.base || !m.inBounds(tx, ty) || !m.explored[ty * w + tx] || !this.walk(tx, ty)) return null;
    const memo = this.walkCache(), open = memo.open ??= this.walkField(true, { crowd: false });
    const path = this.walkPath(open, tx, ty);
    if (!path) return null;
    let at = null;
    for (const p of path) {
      const u = this.shownUnitAt(p.x, p.y);
      if (u && u !== hero && u.kind !== 'ally' && !(u.kind === 'adventurer' && !u.adv.binders.length && !(u.adv.down > 0))) return { unit: u, at };
      at = p;
    }
    return null;
  },

  /**
   * 押したマス → 実際に行くマスと道。
   *   人がいる：その子のとなりの、いちばん近いマスまで／行ける：そのマス／行けない（壁・暗がり・段差の上）：行ける所のうち、そこにいちばん近いマス
   *   女の子が道をふさいでいる：その子の手前まで（jam にその子。path が空なら、もう手前にいる）
   * @returns {{ tx: number, ty: number, path: {x: number, y: number}[], exact: boolean, jam?: object } | null} 今より近づけなければ null
   */
  planWalk(tx, ty, unit = null, field = this.walkField()) {
    const hero = this.hero;
    const m = this.map;
    const { cost, w } = field;
    const done = (x, y, exact) => {
      let path = this.walkPath(field, x, y);
      if (!path) return null;
      // 女の子のそばを避けるのは、数歩ぶんまで。それより長く回るなら、まっすぐ（4 マス先へ、11 歩も回りこまない）
      const most = this.B.explore.walk.avoidSteps;
      if (path.length - chebyshev(x, y, hero.tx, hero.ty) > most) {
        const straight = this.walkPath(field.bold ??= this.walkField(true), x, y);
        if (straight && path.length - straight.length > most) path = straight;
      }
      return { tx: x, ty: y, path, exact };
    };
    if (unit) {
      let best = null;
      for (const d of DIRS8) {
        const x = unit.tx + d.dx;
        const y = unit.ty + d.dy;
        if (!m.inBounds(x, y) || cost[y * w + x] < 0 || !reachOk(m, x, y, unit.tx, unit.ty)) continue;
        if (unit.kind !== 'enemy' && !canStep(this.walk, x, y, -d.dx, -d.dy)) continue;   // 話す・調べる：向き合えるマス（壁の角ごしは、だめ）
        const k = cost[y * w + x];
        const far = (x - hero.tx) ** 2 + (y - hero.ty) ** 2;
        if (!best || k < best.k || (k === best.k && far < best.far)) best = { x, y, k, far };
      }
      if (best) return done(best.x, best.y, true);
    } else if (cost[ty * w + tx] >= 0) return done(tx, ty, true);
    else {
      const jam = this.walkJam(tx, ty), to = jam?.at && cost[jam.at.y * w + jam.at.x] >= 0 ? done(jam.at.x, jam.at.y, false) : null;
      if (jam) return { ...(to ?? { tx: hero.tx, ty: hero.ty, path: [], exact: false }), jam: jam.unit };
    }
    // そこへは行けない：近さ（まっすぐの距離）に、歩数を少し足して選ぶ（壁の裏の、遠い部屋へ回りこまない）
    const near = (x, y) => Math.hypot(x - tx, y - ty);
    const now = near(hero.tx, hero.ty);
    let best = null;
    for (let i = 0; i < cost.length; i++) {
      if (cost[i] <= 0) continue;
      const x = i % w;
      const y = (i / w) | 0;
      const d = near(x, y);
      if (d > now - 0.3) continue;
      const k = d + (cost[i] / STEP) * this.B.explore.walk.nearStep;
      if (!best || k < best.k) best = { x, y, k };
    }
    return best ? done(best.x, best.y, false) : null;
  },

  /**
   * 押す前の下見（画面の印に使う）：{ kind, unit, plan }
   *   kind：self（自分）・foe（となりの子：向くだけ）・talk・step（となりへ 1 歩）・walk（歩いていく）・none（行けない）
   *   同じターン・同じ並びのあいだは、道さがしを使い回す
   */
  walkPreview(tx, ty, { wall = false } = {}) {
    const hero = this.hero;
    const m = this.map;
    if (!m.inBounds(tx, ty)) return { kind: 'none', unit: null, plan: null };
    if (tx === hero.tx && ty === hero.ty) return { kind: wall ? 'none' : 'self', unit: null, plan: null };
    const unit = this.shownUnitAt(tx, ty);
    const near = chebyshev(tx, ty, hero.tx, hero.ty) === 1;
    if (near && unit?.kind === 'enemy') return { kind: 'foe', unit, plan: null };
    if (near && this.stepsAsIs(tx, ty, unit)) return { kind: unit?.kind === 'npc' || unit?.prop?.haven ? 'talk' : 'step', unit, plan: null };
    const { field, plans } = this.walkCache();
    const key = ty * m.w + tx;
    if (!plans.has(key)) plans.set(key, this.planWalk(tx, ty, this.walkTargetUnit(unit), field));
    const plan = plans.get(key);
    return { kind: plan?.path.length ? 'walk' : 'none', unit, plan };
  },

  /** 下見のための道さがし（同じターン・同じ並びのあいだは、使い回す）：{ field, plans } */
  walkCache() {
    const hero = this.hero;
    let sig = `${this.turnCount}|${hero.tx},${hero.ty}|${this.terrain?.length ?? 0},${this.strikes?.length ?? 0}|${this.save.currentRun.floor}`;
    for (const u of this.units) sig += `|${u.tx},${u.ty}`;
    if (this._walkMemo?.sig !== sig || this._walkMemo.map !== this.map) this._walkMemo = { sig, map: this.map, field: this.walkField(), plans: new Map() };
    return this._walkMemo;
  },

  /** ほぼまっすぐ行ける床か（手前の屋根・壁に隠れていても、同じ部屋なら、押した床へ歩く。裏の部屋なら false。ui/tilePick.js） */
  straightWay(tx, ty) {
    const { field } = this.walkCache();
    if (!this.map.inBounds(tx, ty) || field.cost[ty * this.map.w + tx] < 0) return false;
    const path = this.walkPath(field, tx, ty);
    return Boolean(path) && path.length <= chebyshev(tx, ty, this.hero.tx, this.hero.ty) + 1;
  },

  /** 近づく相手か（入れ替われる仲間は、ただのマスとして歩いていく） */
  walkTargetUnit(unit) {
    return unit && unit !== this.hero && unit.kind !== 'ally' ? unit : null;
  },

  /** となりのマスへ、そのまま 1 歩でよいか（歩ける・叩いて壊す壁・話す相手）。段差・壁の角で進めないなら false */
  stepsAsIs(tx, ty, unit) {
    const hero = this.hero;
    const dx = tx - hero.tx;
    const dy = ty - hero.ty;
    if (this.isMirrorPane?.(tx, ty)) return true;
    if ((!dx || !dy) && this.isRubble?.(tx, ty)) return true;
    if (this.combat.cellLocked?.()?.cell.bars.some((b) => b.x === tx && b.y === ty)) return true;
    if (this.base && unit) return true;
    return canStep(this.walk, hero.tx, hero.ty, dx, dy) && climbOk(this.map, hero.tx, hero.ty, tx, ty);
  },

  /**
   * クリックしたマス：自分 → 足踏み（階段の上なら降りる）・となりの女の子 → 向くだけ・人 → そばまで・ほか → そこまで歩く
   * @param {{ unitId?: number, heroAt?: { tx: number, ty: number } }} [o] unitId：押したときに、そこにいた子（動いていたら、今の場所へ）
   *   heroAt：押したときの、主人公のマス
   */
  clickTile(tx, ty, { unitId = null, heroAt = null, wall = false } = {}) {
    const hero = this.hero;
    const was = this.travel;
    this.travel = null;
    if (!this.map.inBounds(tx, ty)) return;
    if (unitId != null) {
      const u = this.units.find((x) => x.id === unitId);
      if (u && u !== hero && this.unitShown(u)) { tx = u.tx; ty = u.ty; }
    }
    if (tx === hero.tx && ty === hero.ty) {
      // 押したときは、別のマスだった（続けて 2 回押した・押しているあいだに着いた）：もう着いている。足踏みで 1 ターン使わない・階段を下りない
      if (heroAt && (heroAt.tx !== tx || heroAt.ty !== ty)) return;
      if (was && !was.done) return;   // 歩いている途中に自分を押した：止まるだけ
      if (wall) return void this.emit('travelStop', 'nowhere');   // 壁・土を押したら、いちばん近い床が、いまのマスだった：足踏みにしない
      this.buffer = { kind: this.onStairs ? 'interact' : 'wait', age: 0 };
      return;
    }
    const unit = this.shownUnitAt(tx, ty);
    // 2026-12-08：クリックは移動だけ。隣の敵をクリックしたら、向くだけ（攻撃は、フリックか攻撃準備で）
    if (chebyshev(tx, ty, hero.tx, hero.ty) === 1) {
      if (unit?.kind === 'enemy') {
        hero.setDir(tx - hero.tx, ty - hero.ty);
        this.emit('magicFail', '攻撃は、その方向へ素早くなぞる（フリック）か、長押しの「攻撃準備」で');
        return;
      }
      if (this.stepsAsIs(tx, ty, unit)) {
        this.buffer = { kind: 'move', dx: tx - hero.tx, dy: ty - hero.ty, shift: false, age: this.B.explore.diagonalGraceSec, pointer: true };
        return;
      }
    }
    const target = this.walkTargetUnit(unit);
    const plan = this.planWalk(tx, ty, target);
    if (plan?.jam && !plan.path.length) return void this.emit('travelStop', 'blocked', plan.jam.name);
    if (!plan) {
      const u = this.walkBlocker(tx, ty);
      const known = this.map.explored[ty * this.map.w + tx] && this.map.isWalkable(tx, ty);
      return void this.emit('travelStop', u ? 'blocked' : this.foeBeside(hero.tx, hero.ty) ? 'boxed' : known && !wall ? 'unknown' : 'nowhere', u?.name ?? null);
    }
    const ok = this.walkAgreed(tx, ty);
    // 女の子がそばにいるとき、大きな遠回りになるなら、歩きだす前に知らせる（段の上・壁の裏を押したら、逆へ走り出した、を防ぐ）。もう一度で、向かう
    const W = this.B.explore.walk;
    const far = plan.path.length - chebyshev(tx, ty, hero.tx, hero.ty);
    if (!this.base && plan.path.length && far >= W.detour && this.engaged() && !ok.has('detour')) {
      this.walkAsked(tx, ty, 'detour');
      return void this.emit('travelStop', 'detour', plan.path.length);
    }
    if (plan.jam) this.emit('travelStop', 'blocked', plan.jam.name);   // わけを言ってから、手前まで歩く
    this.travel = { tx: plan.tx, ty: plan.ty, goal: { x: tx, y: ty }, unitId: target?.id ?? null, seen: new Set(this.visibleEnemyIds()), beside: new Set(this.foesBeside(hero.tx, hero.ty).map((u) => u.id)), ok, steps: 0, vit: this.walkVitals() };
    this.noteSight();
  },

  /**
   * 「もう一度クリックで進む」の覚え：同じ所（1 マスのずれまで）をもう一度押したら、聞いたことは、もう聞かない
   *   （前は、番ごとに聞き直していて、ぬかるみ・結界に囲まれると、何度押しても 1 歩も進めなかった）
   */
  walkAsked(tx, ty, kind) {
    const kinds = new Set(this.walkAgreed(tx, ty));
    kinds.add(kind);
    this.walkAsk = { x: tx, y: ty, map: this.map, turn: this.turnCount, kinds };
  },

  /** その行き先で、もう承知していること（危ないマスの名前・'detour'） */
  walkAgreed(tx, ty) {
    const a = this.walkAsk;
    if (!a || a.map !== this.map || chebyshev(a.x, a.y, tx, ty) > 1 || this.turnCount - a.turn > this.B.explore.walk.sightTurns) return new Set();
    a.turn = this.turnCount;
    return a.kinds;
  },

  /** 押した向きの、すぐとなりで、道をふさいでいる人 */
  walkBlocker(tx, ty) {
    const hero = this.hero;
    const len = Math.hypot(tx - hero.tx, ty - hero.ty) || 1;
    let best = null;
    for (const u of this.units) {
      if (u === hero || !this.unitShown(u) || chebyshev(u.tx, u.ty, hero.tx, hero.ty) !== 1) continue;
      const dx = u.tx - hero.tx;
      const dy = u.ty - hero.ty;
      const same = (dx * (tx - hero.tx) + dy * (ty - hero.ty)) / (len * Math.hypot(dx, dy));   // 1＝押した向きのまっすぐ先
      if (same > 0.3 && (!best || same > best.same)) best = { u, same };
    }
    return best?.u ?? null;
  },

  /** 触られた・吸われた・動かされたか、を比べる値（自動の歩きを止めるため） */
  walkVitals() {   // wind：技を構えている・溜めている子
    const h = this.save.currentRun.hero;
    return { mana: h.mana ?? 0, mp: h.mp ?? 0, level: h.level ?? 0, exp: h.exp ?? 0, st: this.save.currentRun.heroStatus?.statuses?.length ?? 0, wind: this.units.filter((u) => u.kind === 'enemy' && (u.pendingSkill || u.charging) && this.unitShown(u)).map((u) => u.id) };
  },

  visibleEnemyIds() {
    return this.units.filter((u) => u.kind === 'enemy' && this.unitShown(u)).map((u) => u.id);
  },

  /** 見えている子を覚える（物陰に出入りするたびに、足を止めない） */
  noteSight() {
    this.sightLog ??= new Map();
    for (const id of this.visibleEnemyIds()) this.sightLog.set(id, this.turnCount);
  },

  /** いま初めて見えた子（少し前まで見えていた子は、数えない） */
  newInSight(seen) {
    const keep = this.B.explore.walk.sightTurns;
    return this.visibleEnemyIds().some((id) => !seen.has(id) && !(this.turnCount - (this.sightLog?.get(id) ?? -Infinity) <= keep));
  },

  /**
   * 自動の歩きを、ここで止める理由。無ければ null（自分の番の始め・1 歩ごとに見る）
   *   触られた・新しい子が見えた・触れられる子がとなりにいる・だれかが技を構えた
   */
  travelBreak(t = this.travel) {
    const c = this.combat;
    const hero = this.hero;
    if (!t) return null;
    if (c.bound || c.choice || c.defeated) return 'held';
    if (t.steps <= 0) return null;   // 押した直後の 1 歩は、いつも進む
    if (this.base) return null;
    const v = this.walkVitals();
    // 女の子が何かした（actedThisTurn）うえで、減った・状態がついた。歩くたびに自分で減るもの（じんじん など）では、止めない
    if (v.mana < t.vit.mana || (c.actedThisTurn && (v.mp < t.vit.mp || v.level < t.vit.level || (v.level === t.vit.level && v.exp < t.vit.exp) || v.st > t.vit.st))) return 'hit';
    if (t.at && (t.at.x !== hero.tx || t.at.y !== hero.ty)) return 'moved';
    if (this.newInSight(t.seen)) return 'enemy';
    const target = t.unitId != null ? this.units.find((u) => u.id === t.unitId) : null;
    // 押したときから、となりにいた子では止まらない（触られたら 'hit'）。そばに来たばかりの子なら、いちど止まる
    if (this.foesBeside(hero.tx, hero.ty, target).some((u) => !t.beside?.has(u.id))) return 'enemy';
    if (this.unseenBeside()) return 'enemy';
    if (v.wind.some((id) => !t.vit.wind.includes(id))) return 'aimed';   // 技を構えた・溜めはじめた
    return null;
  },

  /** そのマスが、見えている子の技の予告・床の光に入っているか */
  aimedAt(x, y) {
    return this.litAt(x, y) || this.units.some((u) => u.kind === 'enemy' && this.unitShown(u) && u.telegraph?.tiles?.some((k) => k.x === x && k.y === y));
  },

  /** 見えていない子が、すぐとなりにいる（甘い気配）。同じ子では、しばらく 1 回だけ */
  unseenBeside() {
    const hero = this.hero;
    this.senseLog ??= new Map();
    for (const u of this.units) {
      if (u.kind !== 'enemy' || this.unitShown(u) || chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) continue;
      if (!canStep(this.walk, hero.tx, hero.ty, u.tx - hero.tx, u.ty - hero.ty) || !reachOk(this.map, hero.tx, hero.ty, u.tx, u.ty)) continue;   // 壁の向こう・高さの違う子は、触れられない
      if (this.turnCount - (this.senseLog.get(u.id) ?? -Infinity) <= this.B.explore.walk.sightTurns) continue;
      this.senseLog.set(u.id, this.turnCount);
      return true;
    }
    return false;
  },

  // 目的地へ1歩。毎回、道を選び直す（女の子が動く・霧が晴れる）
  travelStep() {
    const t = this.travel;
    const hero = this.hero;
    const why = this.travelBreak(t);
    if (why) return this.stopTravel(why === 'enemy' || why === 'aimed' ? why : null);
    // 近づく相手：動いていたら、今の場所へ。見えなくなったら、最後に見えた所まで
    let target = t.unitId != null ? this.units.find((u) => u.id === t.unitId) ?? null : null;
    if (target && !this.unitShown(target)) target = null;
    const beside = target && chebyshev(target.tx, target.ty, hero.tx, hero.ty) === 1 && reachOk(this.map, hero.tx, hero.ty, target.tx, target.ty)
      && (target.kind === 'enemy' || canStep(this.walk, hero.tx, hero.ty, target.tx - hero.tx, target.ty - hero.ty));
    if (beside) return this.travelArrive(target);
    if (!target && hero.tx === t.tx && hero.ty === t.ty) return this.stopTravel();
    const plan = target ? this.planWalk(target.tx, target.ty, target) : this.planWalk(t.tx, t.ty);
    const next = plan?.path[0];
    if (!next) return this.stopTravel(t.steps ? null : 'nowhere');
    if (target) { t.tx = plan.tx; t.ty = plan.ty; }
    const arriving = plan.path.length === 1;
    // 押した所の手前に、踏みたくないもの・女の子のとなり：その手前で、いちど止まる（もう一度押せば、進む）
    if (!this.base) {
      const hz = this.walkHazardAt(next.x, next.y);
      if (hz && !(arriving && plan.exact) && !t.ok?.has(hz) && this.walkHazardAt(hero.tx, hero.ty) !== hz) {   // もう承知している・同じ床の上を歩いているなら、聞かない
        this.walkAsked(t.goal?.x ?? t.tx, t.goal?.y ?? t.ty, hz);
        return this.stopTravel('hazard', hz);
      }
      // 技の予告の中を歩いていて、次の 1 歩でも抜けられない・次の 1 歩が、光っている床（踏んだとたんに弾ける）：止まって、選べるように（抜けられるなら、そのまま歩いてよける）
      if (t.steps > 0 && this.aimedAt(next.x, next.y) && (this.litAt(next.x, next.y) || this.aimedAt(hero.tx, hero.ty))) return this.stopTravel('aimed');
      if (t.steps > 0 && !arriving && !target && this.foeBeside(next.x, next.y) && !this.foeBeside(hero.tx, hero.ty)) return this.stopTravel('contact');
    }
    t.steps += 1;
    const bx = hero.tx;
    const by = hero.ty;
    const before = chebyshev(bx, by, t.tx, t.ty);
    this.noteSight();
    for (const id of this.visibleEnemyIds()) t.seen.add(id);
    t.vit = this.walkVitals();
    const moved = this.doMove(next.x - bx, next.y - by, false, { noAttack: true });
    if (!this.travel || this.travel !== t) return moved;   // 歩いた先で止められた（罠・泉・結界 など）
    if (!moved) { this.travel = null; return moved; }
    // 2026-12-03：滑る床で、目的地を通り過ぎる → 戻る → また滑る、を繰り返していた。
    //   滑って（2 マス以上動いて）目的地から遠ざかった・同じマスに 3 度目に来た：自動の歩きは、そこで止める
    const slid = Math.max(Math.abs(hero.tx - bx), Math.abs(hero.ty - by)) > 1;
    const key = hero.ty * this.map.w + hero.tx;
    t.visits ??= new Map();
    const v = (t.visits.get(key) ?? 0) + 1;
    t.visits.set(key, v);
    if (hero.tx === t.tx && hero.ty === t.ty && !target) this.travel = null;
    else if ((slid && chebyshev(hero.tx, hero.ty, t.tx, t.ty) >= before) || v >= 3) this.stopTravel('slid');
    return moved;
  },

  /** 相手のとなりに着いた：女の子なら、向いて止まる。行商ちゃん・拠点の置き物なら、そのまま話す・調べる（クリック 1 回で） */
  travelArrive(target) {
    const hero = this.hero;
    hero.setDir(target.tx - hero.tx, target.ty - hero.ty);
    this.stopTravel();
    if (this.base && ['prop', 'statue', 'buddy'].includes(target.kind)) this.emit('baseInteract', target);
    else if (target.prop?.haven) this.havenUse(target);   // セーフティルームの置き物（2026-12-30）
    else if (target.kind === 'npc') this.emit('merchant', target);
    return false;
  },

  stopTravel(reason = null, note = null) {
    this.travel = null;
    if (reason) this.emit('travelStop', reason, note);
    return false;
  }
};
