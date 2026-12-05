// File: src/dungeon/castleLevels.js
// 淫魔城の 2 枚の地図（2026-12-05 作り直し。data/brothelFloors.js・docs/final-girls/castle-rebuild.md）。Exploration に混ぜるメソッド
//   第 2〜5 階層は、下の階と上の階の 2 枚。
//     下の階：西と東のはしに大階段（幅 5・10 段。歩いて上る）。それぞれに見張りの強い子が 1 人（倒すまで、通せんぼ）。
//       上りきって北の踊り場に立つと、そのまま上の階の同じマスへ。上の階の同じ所には、下りる段（南の踊り場に立つと、下の階の階段の下へ）
//     上の階（2026-12-05 作り直し 2）：下の階と同じ間取り（壁・柱・大階段がそろう）。中くらい以上の部屋は、みな吹き抜け（DECO.VOID）。
//       吹き抜けから、下の階の床と、下の階の子が見える。上の階にいるあいだも、下の階の子は動いている（castleBelowTurn）。
//       吹き抜けの縁で果てると、真下へ落ちる（抱きついた子も一緒に）。奥の階段で、次の階層へ。落とし穴は、やめた
//   行き来しても、階はそのまま残る（敵・落ちている物・覚えた地図）。次の階層へ進むと、前の階層は忘れる
//   続きから上の階で始めたときは、先に下の階を作っておく（castlePrebuildBelow）
//   数値は仮
import { TILE, DECO, nearVoid } from './generate.js';
import { castleLevelOf } from '../data/brothelFloors.js';
import { CASTLE_QUEEN, CASTLE_VOICE, CASTLE_FALL_VOICE, WATCH_LINES, WATCH_SPOT_LINES, FALL_LINES } from '../data/castleVoice.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { chebyshev } from './gridMath.js';

/** 階ごとに残しておく、探索側の値（Exploration のフィールド）。仲間・主人公は残さない */
const FLOOR_KEYS = [
  'map', 'pickups', 'floorDetour', 'floorBoost', 'stairsRevealed', 'reinforceTurns', 'night', 'merchant', 'traps', 'specialTiles', 'hiddenTiles',
  'district', 'brothel', 'brothelVariant', 'waveQueue', 'partAltars', 'halls', 'floorWarned', 'floorSurged', 'floorTraps', 'fakeSos', 'bigPursuerCame',
  'ambushes', 'structures', 'prisonCells', 'mansion', 'lastPlannedEnemies', 'fountain', 'floorWasArena', 'floorStartTurn', 'floorStart', 'comboAfters',
  'cellar', 'stairsForgetUntil', 'castleLv', 'pendingPursuer'
];

/** 数値は仮 */
export const CASTLE_LEVEL = {
  watch: { levelAdd: 2, strongLevelAdd: 2, hpMul: 1.4, strongHpMul: 1.8, holdRange: 5, blockRange: 4, tollGap: 3 },
  fall: { mpRate: 0.08, lureRange: 10, climaxChance: 0.7, edge: 1 },
  below: { stay: 0.35, follow: 0.6, followRange: 12 }   // 上の階にいるあいだの、下の階の子：休む・主人公の真下へ寄る
};

const isParty = (u) => u.kind === 'hero' || u.kind === 'ally' || u.kind === 'buddy' || (u.kind === 'adventurer' && u.adv?.companion);

export const castleLevelMethods = {
  /** 階の始め（startFloor から）：大階段の見張り・落とし穴・城の主の声 */
  castleLevelSetup(gen, V) {
    const run = this.save.currentRun;
    if (!this.castleSwitching) {   // 次の階層へ進んだ：前の階層は忘れる（先に作っておいた下の階だけ残す）
      const pre = this.castlePrebuilt;
      this.castleCache = pre ? { [pre.floor]: pre.snap } : {};
      this.castlePrebuilt = null;
    }
    const lv = castleLevelOf(run, run.floor);
    this.castleLv = {
      level: gen.castleLevel ?? lv.level, tier: lv.tier.no, atrium: gen.castleAtrium ?? null,
      halls: gen.castleHalls ?? null
    };
    if (this.castleLv.level === 'lower' && this.castleLv.halls) this.castleSpawnWatchers(this.castleLv.halls);
    if (!this.castlePrebuilding) this.castleVoice(V.id);
  },

  /** 上の階を始める前（startFloor から）：下の階がまだ無ければ、先に作ってしまっておく（続きから上の階で始めたとき） */
  castlePrebuildBelow(floor) {
    const run = this.save.currentRun;
    const lower = castleLevelOf(run, floor).level === 'upper' ? floor - 1 : null;
    if (!lower || this.castleSwitching || this.castleCache?.[lower] || this.castlePrebuilding) return;
    const emit = this.emit; const cEmit = this.combat.emit; const later = this.combat.later;
    const keep = { name: run.brothelFloorName, voiced: { ...(run.castleVoiced ?? {}) } };
    this.castlePrebuilding = true;
    this.castleSwitching = true;
    this.emit = () => {}; this.combat.emit = () => {}; this.combat.later = () => {};   // 下の階を作るあいだは、知らせを出さない
    try {
      run.floor = lower;
      this.startFloor(lower);
      this.castlePrebuilt = { floor: lower, snap: this.castleSnapshot() };
    } finally {
      delete this.emit; delete this.combat.emit; delete this.combat.later;
      if (this.emit !== emit) this.emit = emit;
      if (this.combat.emit !== cEmit) this.combat.emit = cEmit;
      if (this.combat.later !== later) this.combat.later = later;
      this.castlePrebuilding = false;
      this.castleSwitching = false;
      run.floor = floor;
      run.brothelFloorName = keep.name;
      run.castleVoiced = keep.voiced;
    }
  },

  /** 上の階にいるとき、下の階（しまってある地図と子）：{ map, units } */
  castleBelow() {
    const L = this.castleLv;
    if (!L || L.level !== 'upper') return null;
    const snap = this.castleCache?.[this.save.currentRun.floor - 1];
    return snap ? { map: snap.f.map, units: snap.units } : null;
  },

  /** 主人公の 1 手ごと（beginTurn から）：上の階にいるあいだも、下の階の子は動く。主人公の真下に寄ってきて、見上げて待つ */
  castleBelowTurn() {
    const below = this.castleBelow();
    if (!below) return;
    const C = CASTLE_LEVEL.below;
    const m = below.map;
    const hero = this.hero;
    const taken = new Set(below.units.map((u) => u.ty * m.w + u.tx));
    for (const u of below.units) {
      u.beginTurn?.();
      if (u.kind !== 'enemy' || u.hp <= 0 || u.watchPost || u.boss || Math.random() < C.stay) continue;
      let dx = 0; let dy = 0;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= C.followRange && Math.random() < C.follow) { dx = Math.sign(hero.tx - u.tx); dy = Math.sign(hero.ty - u.ty); }
      else { dx = Math.floor(Math.random() * 3) - 1; dy = Math.floor(Math.random() * 3) - 1; }
      for (const [sx, sy] of [[dx, dy], [dx, 0], [0, dy]]) {
        if (!sx && !sy) continue;
        const nx = u.tx + sx; const ny = u.ty + sy;
        if (!m.isWalkable(nx, ny) || taken.has(ny * m.w + nx) || (m.height && m.height[ny * m.w + nx])) continue;
        taken.delete(u.ty * m.w + u.tx);
        u.fromX = u.tx; u.fromY = u.ty;
        u.tx = nx; u.ty = ny;
        taken.add(ny * m.w + nx);
        u.setDir?.(sx, sy);
        break;
      }
      if (!dx && !dy) u.setDir?.(hero.tx - u.tx, hero.ty - u.ty);
    }
  },

  /** 見張り：大階段ごとに 1 人（階段の下の踊り場）。片方は、もっと強い */
  castleSpawnWatchers(halls) {
    const W = CASTLE_LEVEL.watch;
    const strongI = Math.random() < 0.5 ? 0 : 1;
    halls.forEach((sh, i) => {
      const g = { x: sh.cx, y: sh.yBot, side: sh.side };
      const spot = this.castleFreeNear(g.x, g.y, null, true);
      if (!spot) return;
      let sp = null;
      for (let k = 0; k < 10; k++) { sp = this.randomSpecies(); if (ENEMIES_BY_ID[sp]?.strong && !ENEMIES_BY_ID[sp]?.boss) break; }
      if (!sp || ENEMIES_BY_ID[sp]?.boss) return;
      const u = this.spawnEnemy(sp, spot.x, spot.y);
      if (!u) return;
      const strong = i === strongI;
      u.level += W.levelAdd + (strong ? W.strongLevelAdd : 0);
      this.combat.makeElite?.(u);
      if (strong) this.combat.addEliteTrait?.(u);
      u.maxHp = Math.round(u.maxHp * (strong ? W.strongHpMul : W.hpMul));
      u.hp = u.maxHp;
      u.name = `見張り・${u.name}`;
      u.watchPost = { x: g.x, y: g.y, side: g.side, strong };
      u.setDir?.(0, 1);
    });
  },

  /** 見張りの子の番：主人公が持ち場に近づくまで、大階段のそばから離れない（離れていたら戻る）。動いたら true */
  castleWatchTurn(e) {
    const p = e.watchPost;
    if (!p) return false;
    const hero = this.hero;
    if (chebyshev(hero.tx, hero.ty, p.x, p.y) <= CASTLE_LEVEL.watch.holdRange) {
      if (!e.watchSpotted) {
        e.watchSpotted = true;
        this.combat.speak?.(e, WATCH_SPOT_LINES[Math.floor(Math.random() * WATCH_SPOT_LINES.length)]);
      }
      return false;
    }
    if (chebyshev(e.tx, e.ty, p.x, p.y) > 1) this.stepTowardUnit(e, { tx: p.x, ty: p.y });
    else e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    return true;
  },

  /** 階段で E（descend から）：淫魔城の下の階には、出口の階段は無い（大階段は歩いて上る）。扱ったら true */
  castleClimb() {
    const L = this.castleLv;
    return Boolean(L && !this.arena && L.level === 'lower');
  },

  /** 大階段の吹き抜けのマスか：{ sh, part: 'top' | 'bot' | 'flight' } */
  castleHallAt(x, y) {
    for (const sh of this.castleLv?.halls ?? []) {
      if (x < sh.x0 || x > sh.x1 || y < sh.yTop || y > sh.yBot) continue;
      return { sh, part: y === sh.yTop ? 'top' : y === sh.yBot ? 'bot' : 'flight' };
    }
    return null;
  },

  /** 主人公が大階段の段へ踏み出す前（doMove から）：見張りがいれば、通せんぼ。止めたら true（ターンは進まない） */
  castleStairGuard(x0, y0, x1, y1) {
    const L = this.castleLv;
    if (!L || this.arena || L.level !== 'lower') return false;
    const to = this.castleHallAt(x1, y1);
    if (!to || to.part !== 'flight' || this.castleHallAt(x0, y0)?.part === 'flight') return false;
    const W = CASTLE_LEVEL.watch;
    const post = { x: to.sh.cx, y: to.sh.yBot };
    const watcher = this.units.find((u) => u.kind === 'enemy' && u.hp > 0 && u.watchPost && u.watchPost.side === to.sh.side
      && chebyshev(u.tx, u.ty, post.x, post.y) <= W.blockRange);
    if (!watcher) return false;
    // 通せんぼ：見張りを倒すまで、上れない（ときどき、引き止めて技を使ってくる）
    const c = this.combat;
    const hero = this.hero;
    if (this.travel) this.stopTravel?.('見張り');
    c.speak?.(watcher, WATCH_LINES[Math.floor(Math.random() * WATCH_LINES.length)]);
    c.emit?.('log', 'girlNote', { text: `${watcher.name}が、大階段の前に立ちふさがっている。倒さないと、上れない` });
    if (!c.bound && !c.defeated && !c.climax?.isClimax?.() && (watcher.watchTollTurn == null || this.turnCount - watcher.watchTollTurn >= W.tollGap)) {
      watcher.watchTollTurn = this.turnCount;
      if (chebyshev(watcher.tx, watcher.ty, hero.tx, hero.ty) > 1) c.pullToward?.(watcher, true);
      watcher.setDir?.(hero.tx - watcher.tx, hero.ty - watcher.ty);
      const sk = c.finisherSkillOf?.(watcher);
      if (sk) c.useSkill?.(watcher, sk, { choiceResolved: true });
    }
    return true;
  },

  /** 主人公が 1 歩（doMove から）：大階段を上りきった／下りきった */
  castleStepHall(x, y) {
    const L = this.castleLv;
    if (!L || this.arena) return;
    const at = this.castleHallAt(x, y);
    if (!at) return;
    if (L.level === 'lower' && at.part === 'top') this.castlePending = { reason: 'climb', at: { x, y }, side: at.sh.side };
    else if (L.level === 'upper' && at.part === 'bot') this.castlePending = { reason: 'down', at: { x, y }, side: at.sh.side };
  },

  /** 果て終わったとき（combatClimax の climaxEnd から）：上の階の吹き抜けの縁なら、そばの子に落とされる */
  castleClimaxFall() {
    const L = this.castleLv;
    if (!L || L.level !== 'upper' || this.combat.defeated) return;
    const hero = this.hero;
    if (!nearVoid(this.map, hero.tx, hero.ty, CASTLE_LEVEL.fall.edge)) return;
    if (Math.random() >= CASTLE_LEVEL.fall.climaxChance) return;
    const by = this.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.boss && !u.watchPost && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1)
      .sort(() => Math.random() - 0.5)[0] ?? null;
    if (!by) return;
    this.castlePending = { reason: Math.random() < 0.5 ? 'hug' : 'push', by };
  },

  /** 毎フレーム（update から）：待っている落下を、落ち着いたときに */
  castleTick() {
    const p = this.castlePending;
    if (!p) return;
    const c = this.combat;
    if (this.busySec > 0 || this.phaseBusy?.() || this.enemyPhase || c.bound || c.choice || c.defeated || this.defeatSeq || c.climax?.isClimax?.()) return;
    this.castlePending = null;
    if (p.reason === 'climb' || p.reason === 'down') return this.castleWalkStairs(p);
    this.castleFall(p);
  },

  /** 大階段を上りきった（下の階 → 上の階）・下りきった（上の階 → 下の階）。同じマスへ */
  castleWalkStairs({ reason, at, side }) {
    const run = this.save.currentRun;
    const lv = castleLevelOf(run, run.floor);
    const up = reason === 'climb';
    if (lv.level !== (up ? 'lower' : 'upper')) return;
    const c = this.combat;
    c.emit?.('log', 'girlNote', { text: `${side === 'west' ? '西' : '東'}の大階段を${up ? '上りきった' : '下りきった'}` });
    this.castleSwitch(lv.pair, at, { how: up ? 'climb' : 'down' });
    c.fx?.({ type: 'wash', color: '#ffb0dc', alpha: 0.22, mode: 'edge', life: 0.7, inSec: 0.05 });
  },

  /** 真下の階へ落ちる。hug：抱きついた子も一緒に */
  castleFall({ reason = 'push', by = null } = {}) {
    const run = this.save.currentRun;
    const lv = castleLevelOf(run, run.floor);
    if (lv.level !== 'upper' || this.arena) return;
    const hero = this.hero;
    const at = { x: hero.tx, y: hero.ty };
    const c = this.combat;
    if (by && this.units.includes(by) && by.hp > 0) {
      const lines = FALL_LINES[reason === 'hug' ? 'hug' : 'push'];
      c.skillSay?.(by, lines[Math.floor(Math.random() * lines.length)], 2.6);
    }
    const carry = reason === 'hug' && by && this.units.includes(by) && by.hp > 0 ? [by] : [];
    if (carry.length) this.units = this.units.filter((u) => !carry.includes(u));
    this.castleSwitch(lv.pair, at, { how: 'fall', carry });
    // 落ちた：我慢が削れ、下の階の子が、音に気づいて寄ってくる
    const F = CASTLE_LEVEL.fall;
    const lose = Math.min(c.hs.mp, Math.max(1, Math.round(c.hs.maxMp * F.mpRate)));
    c.hs.mp -= lose;
    for (const u of this.units) if (u.kind === 'enemy' && u.hp > 0 && !u.watchPost && chebyshev(u.tx, u.ty, this.hero.tx, this.hero.ty) <= F.lureRange) u.lured = true;
    const hb = c.body?.(this.hero);
    if (hb) {
      c.fx?.({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['heart', 'star'], colors: ['#ff4fa3', '#ff9fd0', '#ffffff'], count: 26, speed: [60, 200], size: [4, 9], life: 1.1, glow: true });
      c.fx?.({ type: 'callout', x: hb.x, y: c.head(this.hero).y - 100, text: '――下の階へ、落とされた', color: '#ff9fd0', size: 26, life: 2.4, wobble: 0.04 });
    }
    c.emit?.('se', { id: 'temptPrelude', gain: 0.8 });
    c.emit?.('log', 'girlNote', { text: `下の階（${castleLevelOf(run, run.floor).V.name}）へ落ちた。我慢 -${lose}。まわりの子が、音に気づいた${carry.length ? `。${carry[0].name}は、抱きついたまま` : ''}` });
    run.castleFalls = (run.castleFalls ?? 0) + 1;
    if (run.castleFalls <= CASTLE_FALL_VOICE.length) this.castleQueenSay([CASTLE_FALL_VOICE[run.castleFalls - 1]], 1.2);
  },

  /** 同じ階層のもう 1 枚の地図へ。arrive：着く場所（いちばん近い、空いた床） */
  castleSwitch(target, arrive, { how = 'climb', carry = [] } = {}) {
    const run = this.save.currentRun;
    this.castleCache ??= {};
    this.castleCache[run.floor] = this.castleSnapshot();
    const snap = this.castleCache[target] ?? null;
    delete this.castleCache[target];
    this.castleSwitching = true;
    try {
      if (snap) {
        run.floor = target;
        this.castleRestore(snap);
      } else this.startFloor(target);
    } finally {
      this.castleSwitching = false;
    }
    this.castlePlaceParty(arrive);
    for (const u of carry) {
      const s = this.castleFreeNear(this.hero.tx, this.hero.ty) ?? { x: this.hero.tx, y: this.hero.ty };
      u.tx = s.x; u.ty = s.y; u.fromX = s.x; u.fromY = s.y;
      u.lured = true;
      this.units.push(u);
    }
    this.travel = null;
    this.buffer = null;
    this.refresh();
    this.camera.snap(this.heroFeet(), this.map);
    if (snap) {
      this.bannerSec = this.B.explore.bannerSec;
      this.emit('floorStart', { floor: target, total: this.dcfg.floorsPerDungeon, revisit: true, how });
    }
  },

  /** いまの階を、しまっておく（主人公と仲間は残さない） */
  castleSnapshot() {
    const f = {};
    for (const k of FLOOR_KEYS) if (k in this) f[k] = this[k];
    return { f, units: this.units.filter((u) => !isParty(u)) };
  },

  castleRestore(snap) {
    const party = this.units.filter(isParty);
    this.combat.resetFloor();
    Object.assign(this, snap.f);
    this.units = [...party, ...snap.units];
    this.walk = (x, y) => this.map.isWalkable(x, y);
    this.enemyPhase = null;
    this.onStairs = false;
  },

  /** 主人公を arrive のいちばん近くの空いた床へ。仲間は、そのまわり */
  castlePlaceParty(arrive) {
    const hero = this.hero;
    const spot = this.castleFreeNear(arrive.x, arrive.y, null, true) ?? { x: hero.tx, y: hero.ty };
    hero.tx = spot.x; hero.ty = spot.y; hero.fromX = spot.x; hero.fromY = spot.y;
    for (const u of this.units) {
      if (u === hero || !isParty(u)) continue;
      const s = this.castleFreeNear(spot.x, spot.y) ?? spot;
      u.tx = s.x; u.ty = s.y; u.fromX = s.x; u.fromY = s.y;
    }
  },

  /** (x, y) にいちばん近い、空いた床（self：そのマスも候補。ok：追加の条件） */
  castleFreeNear(x, y, ok = null, self = false) {
    const m = this.map;
    for (let r = self ? 0 : 1; r <= 14; r++) {
      let best = null;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = x + dx; const ny = y + dy;
        if (m.tileAt(nx, ny) !== TILE.FLOOR || this.unitAt(nx, ny) || (m.height && m.height[ny * m.w + nx])) continue;
        if (ok && !ok(nx, ny)) continue;
        const d = dx * dx + dy * dy;
        if (!best || d < best.d) best = { x: nx, y: ny, d };
      }
      if (best) return { x: best.x, y: best.y };
    }
    return null;
  },

  /** その階にはじめて来たとき、城の主が上から話す */
  castleVoice(id) {
    const run = this.save.currentRun;
    run.castleVoiced ??= {};
    if (run.castleVoiced[id]) return;
    run.castleVoiced[id] = true;
    const lines = CASTLE_VOICE[id];
    if (lines?.length) this.castleQueenSay(lines, CASTLE_QUEEN.delaySec);
  },

  castleQueenSay(lines, delay = 0) {
    const c = this.combat;
    const Q = CASTLE_QUEEN;
    lines.forEach((line, i) => {
      const say = () => {
        c.emit?.('skillLine', { name: Q.name, line, color: Q.color, holdSec: Q.holdSec });
        c.emit?.('log', 'enemySpeak', { name: Q.name, line });
      };
      const t = delay + i * Q.gapSec;
      if (t > 0 && c.later) c.later(t, say); else say();
    });
  }
};

/** 吹き抜けの下（下の階）の子：描画用 { x, y }[]（2D の地図用） */
export function castleBelowUnits(exp) {
  const below = exp?.castleBelow?.();
  return below ? below.units.filter((u) => u.kind === 'enemy' && u.hp > 0).map((u) => ({ x: u.tx, y: u.ty, color: u.color })) : [];
}

export { DECO };
