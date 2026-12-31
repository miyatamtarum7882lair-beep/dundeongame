// File: src/dungeon/explore/camp.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：拠点（星空の浮島・面影の間）を作る・歩く
import { generateBaseMap, arrivalSpot, furnishCamp, EXTRA_PROPS, BASE_PROPS, FIXTURE_PROPS } from '../baseMap.js';
import { stageUnlocked, finalGate, STAGES } from '../../data/stages.js';
import { ENEMIES, ENEMIES_BY_ID, ATTRS } from '../../data/enemies.js';
import { COMPANIONS, COMPANION_MEMENTOS } from '../../data/companions.js';
import { FloorMap } from '../floorMap.js';
import { canStep } from '../gridMath.js';
import { TILE } from '../tiles.js';

/** 拠点（星空の浮島・面影の間）を作る・歩く */
export const campMethods = {
  // ---- 拠点マップ（夢の入り口）。敵はいない。置き物・扉・立ち姿を調べる（ぶつかる・E）----
  /**
   * 拠点（2026-12-06：外と面影の間の 2 つの部屋。外は、2026-12-28 から星空の浮島）。room：'camp' | 'gallery'。arrive：魔法陣で着いた（魔法陣のとなりから）
   */
  /** 拠点を始める。arrive：魔法陣から着く。near：この置き物の前に立つ（回想を終えたら、水晶の前。2026-12-31） */
  startBase(room = 'camp', { arrive = false, near = null } = {}) {
    this.base = true;
    this.baseRoom = room;
    // 2026-12-02：拠点では、限界は解除（我慢のゲージは、もとに戻す）
    if (this.save.currentRun?.limit) {
      this.save.currentRun.limit = null;
      this.combat?.emit?.('limitChange', { on: false });
      const hs = this.save.currentRun.hero;
      if (hs && hs.maxMp > 0) hs.mp = hs.maxMp;
    }
    this.arena = null;
    this.haven = null;            // ボス戦の前のセーフティルームから、撤退した（2026-12-30。haven.js）
    this.brothel = null;          // 大娼館の扉・呼び鈴・鏡は、階をまたがない
    this.brothelVariant = null;
    this.enemyPhase = null;
    this.merchant = null;
    this.night = null;
    this.floorBoost = {};
    this.pendingPursuer = null;
    this.fledPursuer = null;      // 先に階段を降りていった子（積み荷を持った女海賊）
    this.pendingNext = null;
    this.travel = null;
    this.buffer = null;
    this.scheme = null;           // 組の企み・「動けない」の帯・援軍や草むらの待ち時間は、冒険をまたがない（2026-12-23）
    this.schemeReady = 0;
    this.turnStun = false;
    this.turnLabel = null;
    this.turnBannerSec = 0;
    this.turnLockSec = 0;
    this.bindCallReadyTurn = 0;
    this.grassAmbushReadyTurn = 0;
    this.waveQueue = [];
    this.prisonCells = [];
    this.fountain = null;
    this.huntNight = null;
    // 階だけの物も、持ちこまない（2026-12-31。挟み撃ちの人影が、拠点の床にちらついていた。目隠しのまま戻ると、離れた仲間を押せなかった）
    this.ambushes = [];
    this.blindLeft = 0;
    this.bossGate = null;
    this.castleLv = null;
    this.structures = [];
    this.cellar = null;
    this.mansion = null;
    this.district = null;
    this.castWeights = null;
    this.bareRooms = [];
    // 面影の間の立ち姿（一枚絵・チャームポイントを設定できる）：2026-12-11、堕ちた仲間は、堕ちる前から並べる（前は、堕ちてから）
    // もう一度の門（2026-12-19）：さっき行ったステージ（save.persistent.lastStageId。ui/stageFlow.js の enterStage が書く）
    const lastId = this.save.persistent.lastStageId;
    const retryStageId = lastId && stageUnlocked(this.save.persistent, lastId) ? lastId : null;
    const gen = generateBaseMap(ENEMIES.map((e) => e.id), STAGES, room, Math.random, { retryStageId });
    if (arrive) gen.start = arrivalSpot(gen);
    const by = near ? gen.props.find((p) => p.kind === near) : null;
    const front = by ? [[0, 1], [-1, 0], [1, 0], [-1, 1], [1, 1]].map(([dx, dy]) => ({ x: by.x + dx, y: by.y + dy })).find((q) => gen.tiles[q.y * gen.w + q.x] === TILE.FLOOR && !gen.props.some((p) => p.x === q.x && p.y === q.y)) : null;
    if (front) gen.start = front;
    // 仲間の立つ場所（2026-12-06）：拠点に戻るたびに選び直す。面影の間から浮島へ戻ったときは、そのまま
    if (room === 'camp') {
      const memo = arrive ? this.campBuddyMemo : null;
      for (const p of gen.props) if (p.kind === 'companion' && memo?.[p.id]) Object.assign(p, memo[p.id]);
      this.campBuddyMemo = Object.fromEntries(gen.props.filter((p) => p.kind === 'companion').map((p) => [p.id, { x: p.x, y: p.y, dir: p.dir, spot: p.spot }]));
    }
    if (room === 'camp' && gen.camp) {   // 仲間の持ち場（2026-12-11）：いなくなった子は外す（dungeon/baseMap.js）
      const pc = this.save.persistent;
      const lost = Object.keys(COMPANIONS).filter((id) => pc.companions?.[id]?.lost);
      const kegare = Object.fromEntries(Object.keys(COMPANIONS).map((id) => [id, pc.companions?.[id]?.kegare ?? 0]));
      furnishCamp(gen, { lost, kegare });
    }
    gen.dcfg = { ...this.B.dungeon, fovRadius: 99, roomLit: true, layout: null };
    this.map = new FloorMap(gen);
    this.map.explored.fill(1);   // 拠点は、はじめから全部見えている
    this.walk = (x, y) => this.map.isWalkable(x, y);
    this.partAltars = [];   // 部位の祭壇は、拠点には無い（2026-12-03）
    this.fakeSos = null;
    this.units = [];
    this.combat.resetFloor();
    this.hero = this.spawn({ kind: 'hero', speciesId: 'hero', name: '主人公', spriteId: 'hero', color: '#4da3ff' }, gen.start.x, gen.start.y);
    this.hero.setDir(0, room === 'gallery' ? 1 : -1);   // 面影の間：立ち姿のほう（下）を向く
    for (const p of gen.props) {
      if (p.kind === 'companion') {   // 仲間（2026-12-03）：さらわれて戻らなかった子は、もういない
        const C = COMPANIONS[p.id];
        if (!C) continue;
        if (this.save.persistent.companions?.[p.id]?.lost) {   // さらわれて戻らなかった：もういない（ちからもどし薬は、2026-12-19 から、いつも雪辱の祭壇のとなり）
          if (p.station) { p.x = p.station.x; p.y = p.station.y; }   // 2026-12-11：空いた場所は、その子の持ち場（東屋の入口の横）
          // 空いた場所（2026-12-04）：残していった物。調べると、最後のことば
          const m = { x: p.x, y: p.y, kind: 'memento', id: p.id };
          const mu = this.spawn({ kind: 'prop', speciesId: 'memento', name: COMPANION_MEMENTOS[p.id]?.name ?? EXTRA_PROPS.memento.name, spriteId: null, color: C.ring }, p.x, p.y);
          mu.prop = m;
          continue;
        }
        const u = this.spawn({ kind: 'buddy', speciesId: p.id, name: C.name, spriteId: C.spriteId, color: C.color }, p.x, p.y);
        u.setDir(...(p.dir ?? [0, 1]));   // 2026-12-06：星の火のそばなら、火のほうを向く など
        continue;
      }
      const name = p.kind === 'door' ? `${p.retry ? 'もう一度の門' : p.camp ? '夢の門' : '扉'}：${STAGES.find((s) => s.id === p.stageId)?.name ?? ''}` : BASE_PROPS[p.kind]?.name ?? EXTRA_PROPS[p.kind]?.name ?? p.kind;
      const u = this.spawn({ kind: 'prop', speciesId: p.kind, name, spriteId: null, color: '#ffd36b' }, p.x, p.y);
      u.prop = p;
    }
    this.refreshBaseFixtures();
    for (const s of gen.statues) {
      const def = ENEMIES_BY_ID[s.id];
      const u = this.spawn({ kind: 'statue', speciesId: s.id, name: def?.name ?? s.id, spriteId: s.id, color: ATTRS[def?.attr]?.color ?? '#ff9fd0' }, s.x, s.y);
      u.setDir(0, 1);
    }
    this.specialTiles = [];
    this.pickups = [];
    this.floorTraps = [];
    this.traps = [];
    this.halls = [];
    this.stairsRevealed = true;
    this.onStairs = false;
    this.busySec = 0;
    this.holdSec = 0;
    this.bannerSec = 0;
    this.refresh();
    this.camera.snap(this.heroFeet(), this.map);
    this.emit('baseStart', {});
  },

  /**
   * 拠点の置き物を、立体の絵（ui/baseFixtures3d.js）に渡す（2026-12-11）。絵に要る値（門が開いているか・抜けたか・持っていく武器）も、ここで入れ直す
   *   src/app が、置き物の画面を閉じたあとにも呼ぶ（武器を持ち替えた など）
   */
  refreshBaseFixtures() {
    if (!this.base || !this.map?.camp) return;
    const p = this.save.persistent;
    const list = [];
    for (const u of this.units) {
      const pr = u.kind === 'prop' ? u.prop : null;
      if (!pr || !FIXTURE_PROPS.has(pr.kind)) continue;
      pr.fx3d = true;
      if (pr.kind === 'door') {
        const st = STAGES.find((x) => x.id === pr.stageId);
        pr.open = Boolean(st && stageUnlocked(p, st.id) && !st.planned);
        pr.cleared = (p.stageClears?.[pr.stageId] ?? 0) > 0;
        pr.color = st?.color;
        pr.final = Boolean(st?.final) && !pr.retry;   // 淫魔城の門：大きなアーチに、抜けたステージの数だけハートが灯る
        if (pr.final) { const G = finalGate(p); pr.lit = G.n; pr.need = G.need; }
      } else if (pr.kind === 'weaponRack') pr.sel = p.selectedWeapon ?? 'sword';
      list.push(pr);
    }
    this.map.camp.fixtures = list;
  },

  /** 拠点：1 歩。置き物・扉・立ち姿にぶつかったら、調べる */
  baseStep(dx, dy, shift) {
    const hero = this.hero;
    hero.setDir(dx, dy);
    if (shift) return false;
    const nx = hero.tx + dx;
    const ny = hero.ty + dy;
    const other = this.unitAt(nx, ny);
    if (other && (other.kind === 'prop' || other.kind === 'statue' || other.kind === 'buddy')) {
      this.travel = null;
      this.emit('baseInteract', other);
      return false;
    }
    if (other || !canStep(this.walk, hero.tx, hero.ty, dx, dy)) return false;
    for (const u of this.units) u.beginTurn();
    hero.moveTo(nx, ny);
    this.emit('unitStep', hero);
    this.refresh();
    this.busyTotal = this.B.explore.moveSec;
    this.busySec = this.busyTotal;
    // 2026-12-06：魔法陣に乗った：もう一方の部屋へ（ui/baseActions.js の warpRoom）
    const circle = this.map.camp?.circles?.find((c) => c.x === nx && c.y === ny);
    if (circle) { this.travel = null; this.emit('baseWarp', { to: circle.to, from: this.baseRoom }); }
    return true;
  },

  /** 拠点：向いている先（隣）の置き物・立ち姿 */
  baseFacing() {
    const h = this.hero;
    const u = this.unitAt(h.tx + h.dir.dx, h.ty + h.dir.dy);
    return u && (u.kind === 'prop' || u.kind === 'statue' || u.kind === 'buddy') ? u : null;
  }
};
