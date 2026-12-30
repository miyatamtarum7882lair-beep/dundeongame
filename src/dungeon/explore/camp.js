// File: src/dungeon/explore/camp.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：拠点（星空の浮島・面影の間）を作る・歩く
import { LEWD_ALLIES, LEWD_ALLY_IDS, ALLY_OF, invasionOf, lewdAllyAvailable } from '../../data/lewdAllies.js';
import { CAMP_BUDDY_SPOTS, CANOPY, generateBaseMap, arrivalSpot, furnishCamp, EXTRA_PROPS, BASE_PROPS, LOVER_HOME, FIXTURE_PROPS } from '../baseMap.js';
import { stageUnlocked, finalGate, STAGES } from '../../data/stages.js';
import { ENEMIES, ENEMIES_BY_ID, ATTRS } from '../../data/enemies.js';
import { COMPANIONS, COMPANION_MEMENTOS } from '../../data/companions.js';
import { FloorMap } from '../floorMap.js';
import { canStep } from '../gridMath.js';
import { TILE } from '../tiles.js';

/** 浸食の最後の段の、勇者の東屋（桃色の屋根・ハートの紋。2026-12-11） */
const HERO_PAVILION_INVADED = { cloth: '#f4a8cc', shade: '#c87aa0', trim: '#ffffff', flag: '#ff4fa3', inner: '255,170,210', mark: '♥' };

/** 拠点（星空の浮島・面影の間）を作る・歩く */
export const campMethods = {
  // ---- 拠点マップ（夢の入り口）。敵はいない。置き物・扉・立ち姿を調べる（ぶつかる・E）----
  /**
   * 拠点（2026-12-06：外と面影の間の 2 つの部屋。外は、2026-12-28 から星空の浮島）。room：'camp' | 'gallery'。arrive：魔法陣で着いた（魔法陣のとなりから）
   */
  /**
   * エロ味方（2026-12-10。data/lewdAllies.js）を、浮島に立たせる。(x, y)：その子の家具（いなくなった仲間の東屋の前）か、いつもの場所
   *   2026-12-19：仲間と同じく、入るたびに、いくつかの種類の場所からランダム。4 割は、自分の家具のそば（baseSpot 'home'）。まだ話していない子は、いつも home。
   *   面影の間から戻ったときは、さっきの場所（campAllyMemo）。どこにいても、家具を調べれば話せる（本人に話しかけても同じ）
   */
  spawnLewdAllyAtCamp(id, x, y, { exact = false, rnd = Math.random } = {}) {
    const C = LEWD_ALLIES[id];
    if (!C) return null;
    const free = (q) => q && this.map.isWalkable(q.x, q.y) && !this.unitAt(q.x, q.y) && !(this.hero && q.x === this.hero.tx && q.y === this.hero.ty);
    const home = exact && free({ x, y }) ? { x, y } : [{ x: x + 1, y: y + 1 }, { x, y: y + 1 }, { x: x - 1, y: y + 1 }].find(free) ?? this.freeNear(x, y + 1);   // 2026-12-11：家具の斜め前（家具を隠さない）
    let s = home ? { x: home.x, y: home.y, dir: [0, 1], spot: 'home' } : null;
    const memo = this.campAllyMemo?.[id];
    if (memo && free(memo)) s = memo;
    else if (!free(s) || (this.save.persistent.lewdAllies?.[id]?.met && rnd() < 0.6)) {   // はじめて来た子は、自分の場所で待っている（まだ話していない）
      const fire = this.units.filter((u) => u.kind === 'buddy' && u.baseSpot === 'fire').length;
      const pool = CAMP_BUDDY_SPOTS.filter((sp) => !sp.owner && free(sp) && !(sp.tag === 'fire' && fire >= 2));
      if ((this.map.camp?.invasion ?? 0) >= 2) { const q = { x: CANOPY.x - 1, y: CANOPY.y + 1, dir: [1, 0], tag: 'canopy' }; if (free(q)) pool.push(q, q); }   // 浸食の休憩所の前（天蓋があるとき。少し選ばれやすい）
      const sp = pool[Math.floor(rnd() * pool.length)];
      if (sp) s = { x: sp.x, y: sp.y, dir: sp.dir, spot: sp.tag };
    }
    if (!free(s)) return null;
    const u = this.spawn({ kind: 'buddy', speciesId: id, name: C.name, spriteId: C.spriteId, color: C.color }, s.x, s.y);
    u.setDir(...(s.dir ?? [0, 1]));
    u.baseSpot = s.spot ?? null;
    if (this.campAllyMemo) this.campAllyMemo[id] = { x: s.x, y: s.y, dir: s.dir ?? [0, 1], spot: s.spot ?? null };
    return u;
  },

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
    this.safeRoom = null;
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
    // 面影の間の立ち姿（一枚絵・チャームポイントを設定できる）：2026-12-11、堕ちた仲間は堕ちる前から・エロ味方も、会う前から並べる（前は、堕ちてから・エロ味方は無し）
    // もう一度の門（2026-12-19）：さっき行ったステージ（save.persistent.lastStageId。ui/stageFlow.js の enterStage が書く）
    const lastId = this.save.persistent.lastStageId;
    const retryStageId = lastId && stageUnlocked(this.save.persistent, lastId) ? lastId : null;
    const gen = generateBaseMap([...ENEMIES.map((e) => e.id), ...LEWD_ALLY_IDS], STAGES, room, Math.random, { retryStageId });
    if (arrive) gen.start = arrivalSpot(gen);
    const by = near ? gen.props.find((p) => p.kind === near) : null;
    const front = by ? [[0, 1], [-1, 0], [1, 0], [-1, 1], [1, 1]].map(([dx, dy]) => ({ x: by.x + dx, y: by.y + dy })).find((q) => gen.tiles[q.y * gen.w + q.x] === TILE.FLOOR && !gen.props.some((p) => p.x === q.x && p.y === q.y)) : null;
    if (front) gen.start = front;
    // 仲間の立つ場所（2026-12-06）：拠点に戻るたびに選び直す。面影の間から浮島へ戻ったときは、そのまま
    if (room === 'camp') {
      const memo = arrive ? this.campBuddyMemo : null;
      for (const p of gen.props) if (p.kind === 'companion' && memo?.[p.id]) Object.assign(p, memo[p.id]);
      this.campBuddyMemo = Object.fromEntries(gen.props.filter((p) => p.kind === 'companion').map((p) => [p.id, { x: p.x, y: p.y, dir: p.dir, spot: p.spot }]));
      this.campAllyMemo = arrive ? (this.campAllyMemo ?? {}) : {};   // エロ味方の場所も、同じ決まり（2026-12-19）
    }
    if (room === 'camp' && gen.camp) {   // 拠点の改修（2026-12-10）：エロ味方の東屋・浸食の飾り（ui/isle/）
      const pc = this.save.persistent;
      const allyPavilions = {};
      for (const [base, id] of Object.entries(ALLY_OF)) if (pc.companions?.[base]?.lost) allyPavilions[base] = LEWD_ALLIES[id].pavilion;
      const inv = invasionOf(pc, this.B).lv;
      if (inv >= 4) allyPavilions.hero = HERO_PAVILION_INVADED;   // 浸食の最後の段：勇者の東屋まで、桃色に（2026-12-11）
      gen.camp.allyPavilions = allyPavilions;
      gen.camp.invasion = inv;
      // 2026-12-11：仲間の持ち場（いなくなった子は外す）・浸食の休憩所とハートのアーチ（dungeon/baseMap.js）
      const lost = Object.keys(COMPANIONS).filter((id) => pc.companions?.[id]?.lost);
      const kegare = Object.fromEntries(Object.keys(COMPANIONS).map((id) => [id, pc.companions?.[id]?.kegare ?? 0]));
      furnishCamp(gen, { lost, kegare, inv });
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
    const allyQueue = [];   // エロ味方は、置き物と仲間を置いてから（場所がランダムなので、あとから来る仲間と重ならないように。2026-12-19）
    for (const p of gen.props) {
      if (p.kind === 'companion') {   // 仲間（2026-12-03）：さらわれて戻らなかった子は、もういない
        const C = COMPANIONS[p.id];
        if (!C) continue;
        if (this.save.persistent.companions?.[p.id]?.lost) {   // さらわれて戻らなかった：もういない（レベルもどし薬は、2026-12-19 から、いつも雪辱の祭壇のとなり）
          const door = p.door ?? null;
          if (p.station) { p.x = p.station.x; p.y = p.station.y; } else if (p.door) { p.x = p.door.x; p.y = p.door.y; }   // 2026-12-11：空いた場所は、その子の持ち場（東屋の入口の横）
          // 空いた場所（2026-12-04）：残していった物。調べると、最後のことば
          const m = { x: p.x, y: p.y, kind: 'memento', id: p.id };
          const mu = this.spawn({ kind: 'prop', speciesId: 'memento', name: COMPANION_MEMENTOS[p.id]?.name ?? EXTRA_PROPS.memento.name, spriteId: null, color: C.ring }, p.x, p.y);
          mu.prop = m;
          if (room === 'camp' && ALLY_OF[p.id]) {   // エロ味方（2026-12-10）：その子の場所に来る。2026-12-11：東屋の入口の前に、その子の家具（調べると、話す）
            const aid = ALLY_OF[p.id];
            if (door) {
              const nq = { x: door.x, y: door.y, kind: 'allyNook', id: aid, camp: true };
              const nu = this.spawn({ kind: 'prop', speciesId: 'allyNook', name: LEWD_ALLIES[aid].nook?.name ?? EXTRA_PROPS.allyNook.name, spriteId: null, color: LEWD_ALLIES[aid].color }, nq.x, nq.y);
              nu.prop = nq;
              allyQueue.push([aid, door.x, door.y]);
            } else allyQueue.push([aid, p.x, p.y]);
          }
          continue;
        }
        const u = this.spawn({ kind: 'buddy', speciesId: p.id, name: C.name, spriteId: C.spriteId, color: C.color }, p.x, p.y);
        u.setDir(...(p.dir ?? [0, 1]));   // 2026-12-06：星の火のそばなら、火のほうを向く など
        u.baseSpot = p.spot ?? null;
        continue;
      }
      if (p.kind === 'trainPillar' && !this.save.persistent.companions?.monk?.lost) continue;   // 鍛錬の柱は、武闘家ちゃんがさらわれたら現れる（2026-12-12）
      const name = p.kind === 'door' ? `${p.retry ? 'もう一度の門' : p.camp ? '夢の門' : '扉'}：${STAGES.find((s) => s.id === p.stageId)?.name ?? ''}` : BASE_PROPS[p.kind]?.name ?? EXTRA_PROPS[p.kind]?.name ?? p.kind;
      const u = this.spawn({ kind: 'prop', speciesId: p.kind, name, spriteId: null, color: '#ffd36b' }, p.x, p.y);
      u.prop = p;
    }
    // 恋人ねこちゃん（2026-12-12）：魔性の子が増えると、勇者の東屋の前で待っている
    for (const [aid, ax, ay] of allyQueue) this.spawnLewdAllyAtCamp(aid, ax, ay);
    if (room === 'camp' && lewdAllyAvailable(this.save.persistent, 'loverAlly', this.B)) this.spawnLewdAllyAtCamp('loverAlly', LOVER_HOME.x, LOVER_HOME.y, { exact: true });   // いつもの場所は、勇者の東屋の前
    this.refreshBaseFixtures();
    for (const s of gen.statues) {
      const def = ENEMIES_BY_ID[s.id];
      const ally = LEWD_ALLIES[s.id];   // エロ味方（2026-12-11）
      const u = this.spawn({ kind: 'statue', speciesId: s.id, name: def?.name ?? ally?.name ?? s.id, spriteId: ally?.spriteId ?? s.id, color: ally?.color ?? ATTRS[def?.attr]?.color ?? '#ff9fd0' }, s.x, s.y);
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
   * 拠点の置き物を、立体の絵（ui/baseFixtures3d.js）に渡す（2026-12-11）。絵に要る値（門が開いているか・抜けたか・持っていく武器・浸食）も、ここで入れ直す
   *   src/app が、置き物の画面を閉じたあとにも呼ぶ（武器を持ち替えた など）
   */
  refreshBaseFixtures() {
    if (!this.base || !this.map?.camp) return;
    const p = this.save.persistent;
    const inv = this.map.camp.invasion ?? 0;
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
        if (pr.final) { const G = finalGate(p); pr.lit = pr.open ? G.need : G.n; pr.need = G.need; }
      } else if (pr.kind === 'weaponRack') pr.sel = p.selectedWeapon ?? 'sword';
      else if (pr.kind === 'board') pr.inv = inv;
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
