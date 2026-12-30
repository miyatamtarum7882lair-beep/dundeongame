// File: src/dungeon/explore/floorStart.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：階を始める
//   startFloor：前の階の後片付け → 特別な階・城の並びを決める → 地図を作る → 主人公と女の子 → 起伏・人・物を置く → 戦闘側の「階の始め」→ 知らせ
//   乱数を引く順（run.seed・Math.random）が変わると、同じ種の階が別の階になる。並びは変えないこと
import { shuffle } from '../../core/util.js';
import { makeFloorPickups } from '../../battle/pickups.js';
import { makeFloorTraps, moreFloorTraps } from '../../battle/combatFloorTraps.js';
import { relicEff } from '../../battle/heroBonus.js';
import { pickFloorTheme, floorThemeSpecies, FLOOR_THEMES } from '../../data/floorThemes.js';
import { stageDungeon, stageCfg, spawnWeightsFor, stageRoster } from '../../data/stages.js';
import { castleCastWeights } from '../../data/castleCast.js';
import { rollBrothelOrder, brothelFloorOf } from '../../data/brothelFloors.js';
import { generateFloor, generateArena } from '../generate.js';
import { FloorMap } from '../floorMap.js';
import { holdFloorWaves } from '../floorWaves.js';
import { bfsDistances, inRect } from '../gridMath.js';
import { ALLY_INFO } from './allies.js';

const mapWeights = (w, fn) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, fn(k, v)]));

/** 階を始める */
export const floorStartMethods = {
  startFloor(floor) {
    const { B, save, arena } = this;   // arena：回想部屋の模擬戦（ひと部屋）
    const run = save.currentRun;
    if (!arena && !this.castlePrebuilding) this.emit('floorKeep', { floor });   // 2026-12-28：続きから遊べるように、階の始めの控えを取る（core/runKeep.js）。何も変えないうちに
    this.floorSetup = true;   // 2026-12-17：階を作っているあいだ（置かれた子に、登場の演出を出さない）
    if (!arena && run.stageId === 'brothel') this.castlePrebuildBelow(floor);   // 淫魔城の上の階：下の階が無ければ、先に作る（2026-12-05）
    if (!this.base && !arena) this.combat.companionLeaveFloor?.();   // 2026-12-03：捕まったままの仲間を置いて階を降りた：さらわれる
    this.resetFloorState();
    if (!run.seed) run.seed = (Math.random() * 0xffffffff) >>> 0;
    run.floor = floor;
    this.floorBoost = {};   // 落とし物の上乗せ（淫魔城の地図ごと。下の pickCastleFloor）
    this.floorWasArena = Boolean(arena);   // 次に階を移るとき、見逃しを数えない

    let theme = arena ? null : this.pickTheme(floor);
    const variant = this.pickCastleFloor(floor);
    if (variant) theme = null;
    const weights = this.floorWeights(theme, variant);
    const gen = arena
      ? generateArena(arena.enemies.length)
      : generateFloor(run.seed, floor, B, weights, run.speciesUsed ?? {}, theme, run.stageId ?? null, variant, { terrain: run.nextTerrain ?? this.pickEastTerrain(floor) });
    run.nextTerrain = null;   // 階段で選んだ地形（ステージ 2）は、この階だけ
    this.planBossGate(gen, floor);   // 2026-12-28：ボスの階：出口の場所を、決まった所に（bossGate.js。人や物を置く前に）
    this.map = new FloorMap(gen);
    this.walk = (x, y) => this.map.isWalkable(x, y);
    this.units = [];
    this.fountain = null;        // 前の階の物が、置く所えらびに残らないように（2026-12-31）
    this.specialTiles = gen.specialTiles ?? [];
    this.pickups = [];
    this.partAltars = [];
    this.traps = [];
    this.prisonCells = gen.cells ?? [];
    this.planKeepOut(gen);       // 物を置かない所（explore/spots.js）
    this.combat.resetFloor();

    this.placeParty(gen);
    if (arena) gen.enemySpawns.forEach((s, i) => this.spawnEnemy(arena.enemies[i].speciesId, s.x, s.y, arena.enemies[i].level));
    else this.populateFloor(gen, floor, variant);
    this.setupStructures(gen, floor, variant);
    this.placeFloorThings(gen, floor);
    this.floorStart = { x: gen.start.x, y: gen.start.y };   // 来た階段（大物・追ってくる子は、ここから来る）
    if (!arena) this.preparePursuer();     // 前の階でいちばん吸った子が、匂いを追ってくる
    if (!arena && relicEff(save).stairsAtStart) this.revealStairs(null);   // 呪い「見張られの首輪」：階段がすぐ分かる
    this.startFloorCombat(gen, theme, variant);
    this.setupHalls(gen);

    this.buffer = null;
    this.busySec = 0;
    this.holdSec = 0;
    this.onStairs = false;
    this.bannerSec = B.explore.bannerSec;
    this.refresh();
    this.closeBossGate();   // ボスの階：倒すまで、出口の階段は無い
    this.camera.snap(this.heroFeet(), this.map);
    this.floorSetup = false;
    this.emit('floorStart', { floor, total: this.dcfg.floorsPerDungeon });
    this.combat.uniqueFloorNotice?.();   // ユニークがいる階：知らせ
  },

  /** 階をまたがないもの */
  resetFloorState() {
    this.base = false;   // 拠点マップを出て、ダンジョンへ
    this.floorStartTurn = this.turnCount;   // この階に来たターン（階段の気配：revealStairsTurns）
    this.waveQueue = [];         // 段階的に出す、待っている子（floorWaves.js）
    this.stairsRevealed = false;
    this.bossGate = null;        // ボスが守っている出口（2026-12-28。bossGate.js）
    this.haven = null;           // ボス戦の前のセーフティルーム（2026-12-30。haven.js）
    this.safeRoom = null;
    this.floorWarned = false;    // 長居の警告（floorPressure.warnTurn）
    this.floorSurged = false;    // 敵がよく湧きはじめた（floorPressure.surgeTurn）
    this.bigPursuerCame = false; // 階段から大物が追ってきた（floorPressure.bigTurn）
    this.blindLeft = 0;          // 目隠しの手（エリート）
    this.hiddenTiles = [];
    this.comboAfters = [];       // 組み合わせ技の余韻のイベント（2026-12-04。combatComboScene.js）
    this.stairsForgetUntil = 0;  // 階段の場所を忘れた（香り。combatTease.js）：その階のターンの数（2026-12-23）
    this.scheme = null;          // 組の企み（combatPlot.js）：動いている企み・その階で使った組・駆けつけた人数（2026-12-23）
    this.schemeUsed = {};
    this.schemeSpawned = 0;
    this.enemyPhase = null;
    this.merchant = null;
    this.brothel = null;
    this.castleLv = null;        // 淫魔城の 2 枚の地図（2026-12-05。castleLevels.js）
    this.night = null;
    this.district = null;
    this.ambushes = [];
    this.fakeSos = null;         // 偽の SOS（2026-12-03。combatLossEvents.js）
    this.traps = [];             // ずるっこ悪魔ちゃんの罠 { x, y, species, turns, color }
    this.reinforceTurns = 0;
  },

  /**
   * 特別な階（data/floorThemes.js）：ときどき。デバッグで決め打ちもできる
   * 2026-12-19：そのステージに出る子（ゲストも）で、当てはまる子・二人組がいる階だけ（学園で、メイドのいないメイド屋敷・二人組のいない試練になっていた）
   */
  pickTheme(floor) {
    const { B, save } = this;
    const { stageId } = save.currentRun;
    const w = spawnWeightsFor(save.persistent, B, stageId);
    const theme = pickFloorTheme(floor, B, Math.random, save.persistent.debugSettings?.floorTheme ?? null, stageId ?? null, (id) => (w[id] ?? 0) > 0);
    if (!theme) return null;
    const D = stageDungeon(B, stageId);
    if (FLOOR_THEMES[theme.id]?.layout && D.layout) return null;   // 草原・繁華街では、地形を変える特別な階（大広間・回廊）にはならない
    // 決まった形のボスの階（姫の庭園・カジノの館・東洋の町の楼閣の庭 など）は、特別な階にしない（お茶会の席の子などが出てしまう）
    const last = floor >= (D.floorsPerDungeon ?? Infinity);
    return last && (stageCfg(B, stageId)?.bossMap || D.layout === 'district') ? null : theme;
  },

  /** 淫魔城（2026-12-05 作り直し）：6 階層・10 枚の決まった並び（data/brothelFloors.js の CASTLE_FLOOR_ORDER）。2 枚の階層の行き来は dungeon/castleLevels.js */
  pickCastleFloor(floor) {
    const run = this.save.currentRun;
    const D = stageDungeon(this.B, run.stageId);
    const on = !this.arena && D.layout === 'brothel';
    if (on) {
      run.brothelTop = D.floorsPerDungeon ?? 7;
      if (floor <= 1 || !run.brothelOrder) run.brothelOrder = rollBrothelOrder(Math.random, run.brothelTop - 1);
    }
    const variant = on ? brothelFloorOf(run, floor) : null;
    run.brothelFloorName = variant?.name ?? null;
    this.brothelVariant = variant;
    if (variant?.goldPiles) this.floorBoost = { ...this.floorBoost, goldMul: Math.max(this.floorBoost.goldMul ?? 1, 1 + variant.goldPiles / 2) };
    if (variant?.equipMul) this.floorBoost = { ...this.floorBoost, equip: true };
    return variant;
  },

  /** その階の、子ごとの出やすさ。淫魔城：地図ごとの顔ぶれ（2026-12-05。data/castleCast.js）。援軍も同じ顔ぶれから */
  floorWeights(theme, variant) {
    const { B, save } = this;
    const { stageId } = save.currentRun;
    let w = spawnWeightsFor(save.persistent, B, stageId);
    if (variant?.favor) w = mapWeights(w, (k, v) => (variant.favor.includes(k) ? v * 3 : v));
    if (variant) w = castleCastWeights(w, variant.id, stageRoster(stageId));
    // 2026-12-31：「◯◯だけ」の特別な階は、組み合わせの相方と援軍も、その子たちだけから（前は、カジノやメイド屋敷に、ほかの子が混ざった）
    const only = variant ? null : (floorThemeSpecies(theme) ?? []).filter((id) => (w[id] ?? 0) > 0);
    this.castWeights = variant ? w : only?.length ? Object.fromEntries(B.dungeon.enemySpecies.map((id) => [id, only.includes(id) ? w[id] : 0])) : null;
    const favor = theme ? B.floorThemes.themes[theme.id]?.favor : null;   // 特別な階の、よく出る子（姫のお茶会：分身・メイド）
    return favor ? mapWeights(w, (k, v) => v * (favor[k] ?? 1)) : w;
  },

  /** 主人公と、はじめからの味方 */
  placeParty(gen) {
    this.hero = this.spawn({ kind: 'hero', speciesId: 'hero', name: '主人公', spriteId: 'hero', color: '#4da3ff' }, gen.start.x, gen.start.y);
    this.heroDist = bfsDistances(this.map.w, this.map.h, this.walk, gen.start.x, gen.start.y);   // 2026-12-31：前の階の距離の地図のまま、子や物の置き場所を選ばないように
    for (const id of this.B.dungeon.allies) {
      if (id === 'priest' && this.save.persistent.debugSettings?.priestCompanion === false) continue;
      const spot = this.freeNear(gen.start.x, gen.start.y);
      this.spawn({ kind: 'ally', speciesId: id, name: ALLY_INFO[id].name, spriteId: id, color: ALLY_INFO[id].color }, spot.x, spot.y);
    }
  },

  /** その階の女の子（強敵の上限 → 相方 → 人数合わせ → エリート → 段階的に出す分を、いったん下げる） */
  populateFloor(gen, floor, variant) {
    const run = this.save.currentRun;
    const doorRooms = gen.brothel ? new Set(gen.brothel.doors.map((d) => d.room)) : null;   // 大娼館：扉のある部屋の子（指名待ち・格子など）は帰さない
    this.limitStrongSpawns(gen.enemySpawns, floor);   // 強敵は、浅い階には出ない・1 階に 1 体まで
    this.floorSpawning = true;   // 階の始めの湧き（組み合わせの相方が一緒に来るのは、このときだけ。援軍では来ない）
    for (const s of gen.enemySpawns) {
      if (s.extra || !this.map.isWalkable(s.x, s.y)) { const c = this.freeNear(s.x, s.y); s.x = c.x; s.y = c.y; }   // 篝火のマス（FloorMap.solid）に決まっていた子は、となりへ
      const u = this.spawnEnemy(s.species, s.x, s.y);
      if (!u) continue;
      if (s.comboId) { u.comboId = s.comboId; u.comboPack = s.pack; }   // 組み合わせ技の試練の二人組
      if (s.role) { u.dojoRole = s.role; u.dojoPack = s.pack; }         // 道場の先輩と後輩
      if (s.shore) this.combat.shoreSetup?.(u, s.shore);                // 水の都の、岸の子（battle/combatShoreBloom.js）
    }
    this.combat.synergyInvite?.();   // 組み合わせの相方が、一緒に出てくる（相乗効果）
    this.combat.teaseFloorStart?.();   // 話してしまった階段で待ちかまえる・飼い主のあいさつ（2026-12-05。combatTease.js）
    this.lastPlannedEnemies = gen.enemySpawns.length;
    this.trimFloorEnemies(gen.enemySpawns.length, doorRooms);   // 相方が増えた分は、ほかの子を減らして、階の敵の数をそろえる
    this.floorSpawning = false;
    this.trimBossGuards();   // ボスの階：まわりの子は少なく（2026-12-28。bossGate.js）
    this.combat.rollFloorElites(this.units.filter((u) => u.kind === 'enemy'));   // ときどき、エリート個体
    if (gen.boss || this.bossGate) this.waveQueue = [];
    else holdFloorWaves(this, doorRooms);   // 敵を段階的に出す（2026-12-04。floorWaves.js）：エリートは強敵として、あとから
    if (gen.brothel) this.setupBrothel(gen, variant);   // 大娼館：扉の札・格子・館の場・お出迎え・囚われの客・指名ナンバーワン
    // この冒険で出た種族を覚えておく（次の階で出にくくする）
    run.speciesUsed ??= {};
    for (const s of gen.enemySpawns) run.speciesUsed[s.species] = (run.speciesUsed[s.species] ?? 0) + 1;
    // 出会った回数（永続）：満遍なく出すため（data/stages.js の spawnBalanceMuls）。双子の相方・分身は数えない
    for (const u of this.units) if (u.kind === 'enemy' && u.decoyOf == null && !u.pairSpawned) this.countSpawnSeen(u.speciesId);
  },

  /** 高低差・地下・人（行商・冒険者・囚われの子）・回廊の上の子・ボス・カジノの台 */
  setupStructures(gen, floor, variant) {
    this.structures = this.arena ? [] : gen.relief?.structures ?? [];   // 大きな立体構造（2026-12-03。大階段・中二階・梯子のロフト など）
    this.cellar = this.arena ? null : gen.relief?.basement ?? null;   // 地下室（2026-12-02。combatCellar.js）
    if (this.arena) return;
    if (gen.relief) this.setupRelief(gen);   // 狩り場の起伏（2026-12-02）：高台の狙撃・挟み撃ちの通路（冒険者・待ち伏せより先に）
    if (!gen.boss) {
      this.spawnMerchant(gen, Boolean(variant?.merchant));   // 大娼館の売店の階・ロビーには、必ず
      this.spawnAdventurers();   // 冒険者（味方の NPC）が居合わせる
      this.lurkAtDeadEnds(gen);   // お尻シーフ：行き止まりで待ち伏せ
      this.cagePrisoners(gen);    // 牢獄の区画（ステージ 1）：閉じた牢に、女の子
    }
    if (gen.atrium) this.setupAtrium(gen);   // ステージ 1 の最後の階：回廊の上から撃つ子・1 階の子
    if (gen.mansion?.perch?.length) this.placePerchers(gen);
    this.offTheSteps();   // 段・はしごの途中には、立たせない（explore/spots.js）
    this.placeStageBoss(floor);   // ステージのボス（最後の階。ボスの庭園なら玉座に）
    this.placeCasinoTables(floor);   // 繁華街の最後の階：カジノの台（スロット・ルーレット・ハイ＆ロー）
    this.announceTerrain(gen);   // ステージ 2 の地形（草原・森・川辺・姫の庭園）
  },

  /** 屋敷の回廊（2026-12-01）：回廊の上にいる子の一部は、上から撃つだけで降りてこない（主人公が回廊・階段に来ると、ふつうに戦う）。空いた所にも、少し足す */
  placePerchers(gen) {
    const H = this.B.mansionHeight;
    for (const u of this.units) if (u.kind === 'enemy' && this.map.onBalcony?.(u.tx, u.ty) && Math.random() < (H?.perchChance ?? 0.6)) u.perch = true;
    const most = Math.min(H?.perchMax ?? 3, this.bossFloorCfg()?.perchMax ?? 9);   // ボスの階は、少なめに（2026-12-29）
    let added = 0;
    for (const p of shuffle([...gen.mansion.perch], Math.random)) {
      if (added >= most) break;
      if (Math.random() >= (H?.perchSpawn ?? 0.25) || this.unitAt(p.x, p.y) || (gen.stairs && gen.stairs.x === p.x && gen.stairs.y === p.y)) continue;
      const sp = gen.enemySpawns?.[Math.floor(Math.random() * Math.max(1, gen.enemySpawns.length))]?.species;
      const u = sp ? this.spawnEnemy(sp, p.x, p.y) : null;
      if (u) { u.perch = true; u.setDir?.(0, 1); added += 1; }
    }
  },

  /** 床の物：拾いもの・罠・祭壇・泉・像。置き物の下に、罠を残さない */
  placeFloorThings(gen, floor) {
    const { B, arena } = this;
    const plain = !arena && !gen.boss;   // ボスの庭園・模擬戦ではない
    this.specialTiles = gen.specialTiles ?? [];   // 特別な階のマス（ルーレット・必殺技の印）
    this.mansion = arena ? null : gen.mansion ?? null;   // 夢見の屋敷の部屋（2026-12-01。dungeon/mansionRooms.js）
    this.pickups = arena ? [] : makeFloorPickups(this, gen, floor, B);   // 床に落ちているお金・装備
    this.floorTraps = plain ? makeFloorTraps(this, gen, floor, B) : [];   // 床のトラップ（踏むまで分からない）
    if (!arena) this.setupDistrict(gen);   // 繁華街：夜・客引き
    if (!arena) this.placeAltar(gen);      // 祭壇：調べると、その階の全域が見える
    this.fountain = !plain ? null : gen.mansion?.fountain ? { ...gen.mansion.fountain, offered: 0 } : this.placeFountain(gen);   // 捧げの泉（2026-12-01。battle/combatFountain.js）。屋敷は、大浴場の源泉・庭園の噴水
    this.map.fountain = this.fountain && { x: this.fountain.x, y: this.fountain.y };   // 環境音の鳴る場所（ambienceSpots.js。2026-12-31：前は、だれも入れていなくて、噴水の音が噴水から聞こえなかった）
    if (plain) this.placeKissStatues(gen);   // 口づけの像（2026-12-01。battle/combatTrapHarvest.js）
    this.partAltars = plain ? this.placePartAltars(gen) : [];   // 部位の祭壇（2026-12-03。battle/combatPartAltar.js）：運ばれる先
    this.bareRooms = (gen.rooms ?? []).filter((r) => r.noFixture);   // 置き物を置かない部屋（サキュバス学園の、会長の部屋）：罠も置かない
    // 2026-12-19：置き物の下の罠を取りのぞく（罠が先に置かれるので、ときどき重なっていた）。2026-12-22：取りのぞいた分は、ほかへ置き直す
    const before = this.floorTraps.length;
    this.floorTraps = this.floorTraps.filter((t) => !this.fixtureAt(t.x, t.y));
    if (this.floorTraps.length < before) this.floorTraps.push(...moreFloorTraps(this, gen, before - this.floorTraps.length, B));
    if (!arena) this.placeCellarKeeper();   // 地下室の番人（2026-12-02）：階の子がそろってから
  },

  /** 戦闘側の、階の始め。役目と仲間がそろってから動くものは、後ろに */
  startFloorCombat(gen, theme, variant) {
    const { combat, arena } = this;
    combat.floorStart(theme);
    if (!arena) {
      combat.lewdAllyFloorStart?.();   // エロ味方（2026-12-10）：となりに出る・なかよしの子を呼ぶ
      combat.companionFloorStart?.();   // 同行する仲間（2026-12-03）：そばに出る・さらわれた子の救出
      combat.campSetup?.();   // 野営の焚き火（2026-12-05。combatCompanionEvents.js）
    }
    combat.mansionFloorStart?.();   // 夢見の屋敷：この階の棟と部屋
    if (arena) return;
    combat.castleFloorStart?.();   // 淫魔城：この階の部屋（2026-12-05。combatCastle.js）
    if (gen.brothel && variant) this.castleLevelSetup(gen, variant);   // 淫魔城：大階段の見張り・落とし穴・城の主の声（2026-12-05 作り直し。ほかの子の配置が済んでから）
    combat.huntFloorLate?.();   // お腹を空かせた子・約束のお守り（2026-12-07。combatHunt.js）
    combat.drainSlimeFloor?.();   // 体内のスライム：植えつけた魔女が、次の階にも来る（2026-12-01）
  },

  /**
   * 大広間：桃色の霧が漏れていて、入ると甘い香りで我慢が回復する代わりに、敵に囲まれる。ステージ 1（桃色の地下迷宮）だけ（2026-12-05）
   * 階の始まりが大広間の中なら、その広間では待ち伏せしない
   */
  setupHalls(gen) {
    const rooms = (this.save.currentRun?.stageId ?? 'dungeon') === 'dungeon' ? gen.rooms ?? [] : [];
    this.halls = rooms.filter((r) => r.hall).map((r) => {
      const inside = inRect(r, gen.start.x, gen.start.y);
      return { ...r, sprung: inside, noticed: inside };
    });
  }
};
