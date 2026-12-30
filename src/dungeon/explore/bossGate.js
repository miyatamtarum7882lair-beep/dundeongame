// File: src/dungeon/explore/bossGate.js
// Exploration のメソッド（2026-12-28）：ボスが出口を守る
//   ステージの最後の階にボスがいるとき、出口の階段は、はじめは無い。ボスを倒すと、決まった場所に現れる（場所は balance.stages[id].boss.exit）
//   ボスのいないステージ（桃色の地下迷宮・東洋の町）の最後の階は、これまでどおり、はじめから階段がある
//   ボスは、自分の場所（玉座・カジノは出口のそば）で待っている。主人公が wakeRange マスまで近づくと、戦いはじめる。離れると、戻る
//   this.bossGate = { x, y, where, seat: { x, y }, bossId, name, open, met }（ボスの階でなければ null）
//   開くまで：床は、ただの床。map.stairs は null（「階段のそば」を見る技・罠は、階段が無いものとして動く）
import { ENEMIES } from '../../data/enemies.js';
import { STAGES, stageRoster, stageCfg, stageDungeon } from '../../data/stages.js';
import { chebyshev } from '../gridMath.js';
import { TILE, DECO } from '../tiles.js';

// 出口を置いてよい床（段・湯気・花壇などの上には置かない）
const FLAT = new Set([DECO.NONE, DECO.PATH, DECO.PAVE, DECO.CARPET, DECO.REDCARPET, DECO.CLASSFLOOR, DECO.HALLWAY]);

/** まわりの床と同じ見た目（階段の無いあいだ、そのマスだけ床の色が違って見えないように） */
function floorLook({ w, tiles, deco }, x, y) {
  const n = new Map();
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const i = (y + dy) * w + x + dx;
    if ((dx || dy) && tiles[i] !== TILE.WALL && FLAT.has(deco[i])) n.set(deco[i], (n.get(deco[i]) ?? 0) + 1);
  }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? DECO.NONE;
}

export const bossGateMethods = {
  /** この階にいるはずの、ステージのボス（最後の階でなければ null） */
  stageBossDef(floor) {
    const id = this.save.currentRun.stageId;
    if (this.arena || floor < stageDungeon(this.B, id).floorsPerDungeon) return null;   // this.dcfg は、前の階の地図のものかもしれない
    const roster = stageRoster(id);
    const no = STAGES.find((s) => s.id === id)?.no ?? 1;
    return ENEMIES.find((e) => e.boss && roster.has(e.id) && (e.stage ?? 1) === no) ?? null;   // そのステージの子のボスだけ（2026-12-01：まだ子のいないステージには、ボスはいない）
  },

  /**
   * 階の地図ができた直後（人や物を置く前）：出口の場所を、決まった所に移す。
   *   このあとに置く物（罠・宝箱・像）は、いつもの「階段のそばを避ける」で、ここを避ける
   */
  planBossGate(gen, floor) {
    this.bossGate = null;
    const def = this.stageBossDef(floor);
    const X = def && stageCfg(this.B, this.save.currentRun.stageId).boss?.exit;
    if (!X || !gen.stairs) return;
    const at = this.bossExitCell(gen, X);
    gen.bossSpot ??= this.nearFlat(gen, X.seat ?? at, null, at);   // 玉座の無い階（カジノの館）：ボスの居場所も、決まった所に
    const old = gen.stairs.y * gen.w + gen.stairs.x;
    const k = at.y * gen.w + at.x;
    gen.tiles[old] = TILE.FLOOR;
    if (gen.deco) gen.deco[old] = floorLook(gen, gen.stairs.x, gen.stairs.y);
    gen.tiles[k] = TILE.STAIRS;
    if (gen.deco) gen.deco[k] = DECO.NONE;   // 階段のマスは、飾りなし（どのステージの絵も、そういう決まり）
    gen.stairs = at;
    if (X.throne) gen.throne = this.throneCell(gen);
    this.bossGate = { x: at.x, y: at.y, where: X.where, seat: { x: gen.bossSpot.x, y: gen.bossSpot.y }, bossId: def.id, name: def.name, open: false, met: false };
  },

  /** 出口の場所：'stairs' もとの階段（玉座のうしろに決まっている庭園・大講堂）／'throne' 玉座の前、ahead マス／{ x, y } 決まったマス */
  bossExitCell(gen, X) {
    if (X.at === 'stairs') return { x: gen.stairs.x, y: gen.stairs.y };
    const seat = X.at === 'throne' ? gen.bossSpot : null;
    if (X.at === 'throne' && !seat) return { x: gen.stairs.x, y: gen.stairs.y };
    const want = seat ? { x: seat.x, y: seat.y + this.throneFacing(gen, seat) * (X.ahead ?? 2) } : X.at;
    return this.nearFlat(gen, want, seat, seat);
  },

  /** 決めたマスが使えない（柱・段・置き物）ときは、いちばん近い、ただの床。level：このマスと同じ高さを先に・not：このマスは使わない */
  nearFlat(gen, want, level = null, not = null) {
    const { w, h, tiles, deco, height, start } = gen;
    const lv = (x, y) => height?.[y * w + x] ?? 0;
    let best = null;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (tiles[i] === TILE.WALL || !FLAT.has(deco?.[i] ?? DECO.NONE)) continue;
      if ((not && x === not.x && y === not.y) || (x === start.x && y === start.y)) continue;
      const d = Math.hypot(x - want.x, y - want.y) + (level && lv(x, y) !== lv(level.x, level.y) ? 6 : 0);
      if (!best || d < best.d) best = { x, y, d };
    }
    return best ? { x: best.x, y: best.y } : { x: gen.stairs.x, y: gen.stairs.y };
  },

  /**
   * 玉座を置く所（2026-12-31）：席の 1 マス北の、3 マス（まん中を返す）。ただの平らな床で、ふさいでも、ほかの床への道が切れない所だけ。無ければ null
   */
  throneCell(gen) {
    const { w, h, tiles, deco, height, start, stairs } = gen, S = gen.bossSpot, y = S.y - 1, lv = (i) => height?.[i] ?? 0;
    const cols = new Set((gen.columns?.list ?? []).map((c) => c.y * w + c.x)), cells = [-1, 0, 1].map((dx) => y * w + S.x + dx);
    const open = (i) => tiles[i] !== TILE.WALL && !cols.has(i);
    if (!cells.every((i) => open(i) && FLAT.has(deco?.[i] ?? DECO.NONE) && lv(i) === lv(S.y * w + S.x) && i !== stairs.y * w + stairs.x)) return null;
    const reach = (shut) => {
      const seen = new Uint8Array(w * h), q = [start.y * w + start.x];
      seen[q[0]] = 1;
      for (let k = 0; k < q.length; k++) for (const d of [1, -1, w, -w]) { const i = q[k] + d; if (i >= 0 && i < w * h && !seen[i] && open(i) && !shut.includes(i)) { seen[i] = 1; q.push(i); } }
      return q.length;
    };
    return reach([]) - reach(cells) === 3 ? { x: S.x, y } : null;
  },

  /** 玉座の向き（部屋の広いほう）：1 下・-1 上 */
  throneFacing(gen, seat) {
    const r = gen.rooms.find((o) => seat.x >= o.x && seat.x < o.x + o.w && seat.y >= o.y && seat.y < o.y + o.h);
    return !r || r.y + r.h - 1 - seat.y >= seat.y - r.y ? 1 : -1;
  },

  /** ボスの階の決まり（balance.bossFloor に、ステージごとの boss を重ねたもの）。ボスの階でなければ null。倒したあとは、もう援軍が来ない */
  bossFloorCfg() {
    if (!this.bossGate) return null;
    const C = { ...this.B.bossFloor, ...stageCfg(this.B, this.save.currentRun.stageId).boss };
    return this.bossGate.open ? { ...C, maxEnemies: 0 } : C;
  },

  /** ボスとの勝負の階：まわりの子は guards 人まで（遠い子から減らす。倒すまで出られないので、ふつうの階の人数では、ボスに手が出せない） */
  trimBossGuards() {
    const C = this.bossFloorCfg();
    if (!C) return;
    const h = this.hero;
    const foes = this.units.filter((u) => u.kind === 'enemy' && !u.boss);
    const far = (u) => Math.max(Math.abs(u.tx - h.tx), Math.abs(u.ty - h.ty));
    for (const u of foes.sort((a, b) => far(b) - far(a)).slice(0, Math.max(0, foes.length - C.guards))) this.removeUnit(u);
  },

  /** 階の準備のおわり：階段を消して、ボスを待つ。ボスを置けなかったら、階段はそのまま */
  closeBossGate() {
    const G = this.bossGate;
    if (!G) return;
    const boss = this.gateBoss();
    if (!boss) {
      this.bossGate = null;
      if (this.night?.exit === 'boss') { this.night.exit = 'lamp'; this.district.open = true; }
      return;
    }
    G.name = boss.name;
    const m = this.map;
    m.tiles[G.y * m.w + G.x] = TILE.FLOOR;
    m.deco[G.y * m.w + G.x] = floorLook(m, G.x, G.y);
    m.stairs = null;
    this.ambushes = [];   // 挟み撃ちの通路は、ボスの階では使わない（人数が guards を超えてしまう）
    this.catchBreath();
    this.emit('log', 'bossGateShut', { name: G.name, where: G.where });
  },

  /** ボスの階に来た：息をととのえる（我慢が満タンに。限界も解ける）。前の階の追いこまれた形のままだと、ボスに一度も手が出せない */
  catchBreath() {
    const run = this.save.currentRun;
    const hs = run.hero;
    if (run.havenDone && run.havenDone === run.floor) return;   // セーフティルームで休んできた（2026-12-30。そこで我慢をほどかれたなら、そのまま）
    if (!this.bossFloorCfg().rest || !(hs?.maxMp > 0) || (hs.mp >= hs.maxMp && !run.limit)) return;
    if (run.limit) this.combat.exitLimit?.();
    hs.mp = hs.maxMp;
    this.emit('log', 'bossGateRest');
  },

  /** 出口を守っているボス */
  gateBoss() {
    return this.units.find((u) => u.kind === 'enemy' && u.boss && u.hp > 0) ?? null;
  },

  /** 地図の印（♛）を出すボス。分身とまぎれているあいだ（おひめさまの仮面舞踏会）は、どれが本物か分かってしまうので、出さない */
  bossMarkShown(u) {
    return Boolean(u.boss && this.bossGateShut() && !(u.masked && u.himeAct === 2));
  },

  /** ボスの番：主人公が近くに来るまで、自分の場所で待つ（追いかけて出歩かない。倒した場所と、階段の出る場所が離れないように）。待ったら true */
  bossSeatTurn(e) {
    const G = this.bossGate;
    if (!e.boss || !G || G.open) return false;
    const { hero } = this;
    if (chebyshev(hero.tx, hero.ty, G.seat.x, G.seat.y) <= this.bossFloorCfg().wakeRange) {
      if (!G.met) {
        G.met = true;
        this.emit('bossMet', { unit: e, where: G.where });
      }
      return false;
    }
    if (e.tx !== G.seat.x || e.ty !== G.seat.y) this.stepTowardUnit(e, { tx: G.seat.x, ty: G.seat.y });
    else e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    return true;
  },

  /** 出口の階段が、まだ現れていない */
  bossGateShut() {
    return Boolean(this.bossGate && !this.bossGate.open);
  },

  /** ボスを倒した：決まった場所に、階段が現れる */
  openBossGate(by = null) {
    const G = this.bossGate;
    if (!G || G.open || this.floorSetup) return;
    G.open = true;
    const m = this.map;
    m.tiles[G.y * m.w + G.x] = TILE.STAIRS;
    m.deco[G.y * m.w + G.x] = DECO.NONE;
    m.explored[G.y * m.w + G.x] = 1;
    m.stairs = { x: G.x, y: G.y };
    this.stairsRevealed = true;
    if (this.district) this.district.open = true;   // カジノの館：夜の出口の決まりも、開いたことに
    // そこに落ちている物・罠は、階段の下に隠れないように、となりへ
    this.floorTraps = (this.floorTraps ?? []).filter((t) => t.x !== G.x || t.y !== G.y);
    for (const p of this.pickups ?? []) {
      if (p.x !== G.x || p.y !== G.y) continue;
      const f = this.freeNear(G.x, G.y);
      p.x = f.x;
      p.y = f.y;
    }
    this.emit('bossGateOpen', { x: G.x, y: G.y, name: by?.name ?? G.name, where: G.where });
    if (this.hero) this.refresh();
  },

  /** ターンの終わり：倒す以外の形でボスがいなくなっても、閉じこめられないように */
  tickBossGate() {
    if (this.bossGateShut() && !this.gateBoss()) this.openBossGate();
  }
};
