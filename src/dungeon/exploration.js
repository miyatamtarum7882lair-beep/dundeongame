// File: src/dungeon/exploration.js
// 探索（TURN モード）の進行役。移動、ターン進行、戦闘への橋渡し、階の切り替えを受け持つ。画面には依存しない。
// 発行するイベント: floorStart / stairs / encounter / stunned / nothing / dungeonClear / turn / unitStep（足音）
//                   reinforce（敵が増えた） / lured（拘束の声を聞きつけて敵が来る）
//                   hallOmen（大広間の霧に気づいた） / ambush（大広間で待ち伏せされた）
import { pickBrattyBait, pickCatYarn } from '../battle/girls/stage4/brattyMaid.js';
import { foxTrickTriggered } from '../battle/girls/stage4/foxes.js';
import { pickTreat } from '../battle/girls/stage4/domainGirls.js';
import { Emitter, clamp } from '../core/util.js';
import { resetRun, noteHeroReturnLevel } from '../core/storage.js';
import { makeFloorPickups } from '../battle/pickups.js';
import { makeFloorTraps, moreFloorTraps } from '../battle/combatFloorTraps.js';
import { onDungeonClear, recordEncounter } from '../battle/learning.js';
import { enemyLevel } from '../battle/enemyStats.js';
import { relicEff, floorHpMul } from '../battle/heroBonus.js';
import { relicRpValue } from '../battle/relicSystem.js';
import { generateBaseMap, BASE_PROPS, arrivalSpot, CAMP_BUDDY_SPOTS, furnishCamp, FIXTURE_PROPS, CANOPY, LOVER_HOME } from './baseMap.js';
import { LEWD_ALLIES, LEWD_ALLY_IDS, ALLY_OF, invasionOf, lewdAllyAvailable } from '../data/lewdAllies.js';
import { ENEMIES } from '../data/enemies.js';
import { makeClone, makeBoss } from '../battle/girls/princess.js';
import { STAGES, stageUnlocked, FINAL_STAGE_ID } from '../data/stages.js';
import { Combat } from '../battle/combat.js';
import { EnemyPhase } from '../battle/enemyPhase.js';
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { generateFloor, generateArena, speciesPicker, TILE, DECO } from './generate.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { COMPANIONS, COMPANION_MEMENTOS } from '../data/companions.js';
import { EXTRA_PROPS } from './baseMap.js';
/** 浸食の最後の段の、勇者のテント（桃色の布・ハートの紋。2026-12-11） */
const HERO_TENT_INVADED = { cloth: '#f4a8cc', shade: '#c87aa0', trim: '#ffffff', flag: '#ff4fa3', inner: '255,170,210', mark: '♥' };
import { ALTAR_ATTRS } from '../battle/combatPartAltar.js';
import { isShooter } from '../data/girlShots.js';
import { climbOk, ladderAt, reachOk, hasLevels } from './levels.js';
import { rollBrothelOrder, brothelFloorOf, brothelChoices, chooseBrothelFloor } from '../data/brothelFloors.js';
import { FloorMap } from './floorMap.js';
import { castleLevelMethods } from './castleLevels.js';
import { safeRoomMethods } from './safeRoom.js';
import { Unit } from './unit.js';
import { Camera } from './camera.js';
import { ACTION_DIRS, DIRS8, canStep, bfsDistances, chebyshev, tileFeet } from './gridMath.js';
import { fallRpMul, hasBlessing } from '../data/fallBlessings.js';
import { pickFloorTheme, FLOOR_THEMES } from '../data/floorThemes.js';
import { stageDungeon, stageCfg, spawnWeightsFor, stageRoster } from '../data/stages.js';
import { castleCastWeights } from '../data/castleCast.js';
import { pickDetours } from '../data/detours.js';
import { pickTerrainChoices, pickTerrain } from './meadowTerrains.js';
import { decayCorruption, corruptionState, CORRUPTION } from '../data/corruption.js';
import { ADVENTURERS, pickAdventurer, advRank } from '../data/adventurers.js';
import { hasAbility } from '../battle/combatAdventurer.js';
import { rareOn, rareEquipped } from '../battle/rareSkill.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { holdFloorWaves, tickFloorWaves } from './floorWaves.js';
import { eliteHas, syncToughHp } from '../battle/combatElite.js';
import { styleCfg, ambushWaiting } from '../battle/enemyStyle.js';
import { heroRpMul } from '../battle/heroUps.js';
/** 恋人ねこちゃんの立つ場所（勇者のテントの入口のそば。2026-12-12） */
const pickLine = (a) => a[Math.floor(Math.random() * a.length)];

// 敵の番のあいだに取っておく、マウスの操作（handleEvents。2026-12-09）
// 自分の番の始め（連打を捨てる 0.4 秒）に押したキーのうち、取っておくもの（2026-12-23）。方向キーは ACTION_DIRS
const HOLD_KEYS = /^(wait|guard|magic|skill[1-5]|interact|weaponSwitch|finisher)$/;
const HOLD_POINTER = new Set(['clickTile', 'attackDir', 'skill', 'finisher']);

const ALLY_INFO = {
  priest: { name: '僧侶', color: '#f4f0ff' },
  mage: { name: '魔法使い', color: '#9d7bff' }
};

export class Exploration extends Emitter {
  // いまのステージの地形・敵の設定（balance.dungeon に stages[id].dungeon を重ねたもの）
  get dcfg() {
    return this.map?.dcfg ?? stageDungeon(this.B, this.save.currentRun.stageId);
  }

  constructor(B, save) {
    super();
    this.B = B;
    this.save = save;
    this.camera = new Camera(B);
    this.combat = new Combat(B, save, this);
    this.map = null;
    this.units = [];
    this.hero = null;
    this.heroDist = null;
    this.walk = () => false;
    this.nextUnitId = 1;
    this.time = 0;
    this.busySec = 0;        // 見た目が終わるまでの残り時間
    this.busyTotal = B.explore.moveSec;
    this.turnCount = 0;
    this.buffer = null;      // 押されたキーの一時保存
    this.travel = null;      // マウスでクリックした目的地へ、1ターンずつ歩く { tx, ty, seen: Set }
    this.holdSec = 0;
    this.bannerSec = 0;
    this.onStairs = false;
    this.enemyPhase = null;
    this.reinforceTurns = 0;
    // 拘束されると、声を聞きつけた敵が来る
    this.combat.on('boundStart', () => this.callToBind());
  }

  // イベントの受け取り側をつないだあとに呼ぶ
  start() {
    this.startFloor(this.save.currentRun.floor || 1);
  }

  // ---- 階の開始 ----
  startFloor(floor) {
    this.floorSetup = true;   // 2026-12-17：階を作っているあいだ（置かれた子に、登場の演出を出さない）
    if (!this.arena && this.save.currentRun.stageId === 'brothel') this.castlePrebuildBelow(floor);   // 淫魔城の上の階：下の階が無ければ、先に作る（2026-12-05）
    if (!this.base && !this.arena) this.combat.companionLeaveFloor?.();   // 2026-12-03：捕まったままの仲間を置いて階を降りた：さらわれる
    this.base = false;   // 拠点マップを出て、ダンジョンへ
    this.floorStartTurn = this.turnCount;   // この階に来たターン（階段の気配：revealStairsTurns）
    this.waveQueue = [];         // 段階的に出す、待っている子（floorWaves.js）
    this.stairsRevealed = false;
    this.floorWarned = false;    // 長居の警告（floorPressure.warnTurn）
    this.floorSurged = false;    // 敵がよく湧きはじめた（floorPressure.surgeTurn）
    this.bigPursuerCame = false; // 階段から大物が追ってきた（floorPressure.bigTurn）
    this.blindLeft = 0;          // 目隠しの手（エリート）は、階をまたがない
    this.hiddenTiles = [];
    this.comboAfters = [];      // 組み合わせ技の余韻のイベント（2026-12-04。combatComboScene.js）。階をまたがない
    this.stairsForgetUntil = 0;  // 階段の場所を忘れた（香り。combatTease.js）：その階のターンの数なので、階をまたがない（2026-12-23。前は、次の階・次の冒険でも忘れたままだった）
    this.scheme = null;          // 組の企み（combatPlot.js）：動いている企み・その階で使った組・駆けつけた人数。「その階で 1 回だけ」なのに、消していなかった（2026-12-23）
    this.schemeUsed = {};
    this.schemeSpawned = 0;
    const { B, save } = this;
    const run = save.currentRun;
    if (!run.seed) run.seed = (Math.random() * 0xffffffff) >>> 0;
    run.floor = floor;
    this.enemyPhase = null;
    this.merchant = null;
    // 寄り道で選んだ部屋の効果（この階だけ）
    this.floorDetour = this.arena ? null : run.detour ?? null;
    run.detour = null;
    const DT = B.detour?.[this.floorDetour] ?? {};
    this.floorBoost = this.floorDetour === 'treasure' ? { goldMul: DT.goldMul, equip: true } : {};

    // 回想部屋の模擬戦は、ひと部屋のアリーナ
    const arena = this.arena;
    this.floorWasArena = Boolean(arena);   // 次に階を移るとき、見逃しを数えない
    // 特別な階（data/floorThemes.js）：ときどき。デバッグで決め打ちもできる
    //   2026-12-19：そのステージに出る子（ゲストも）で、当てはまる子・二人組がいる階だけ（学園で、メイドのいないメイド屋敷・二人組のいない試練になっていた）
    const themeW = arena ? {} : spawnWeightsFor(save.persistent, B, run.stageId);
    let theme = arena ? null : pickFloorTheme(floor, B, Math.random, save.persistent.debugSettings?.floorTheme ?? null, run.stageId ?? null, (id) => (themeW[id] ?? 0) > 0);
    // 草原・繁華街では、地形を変える特別な階（大広間・回廊）にはならない
    if (theme && FLOOR_THEMES[theme.id]?.layout && stageDungeon(B, run.stageId).layout) theme = null;
    // ステージ 2 の最後の階（姫の庭園）は、決まった形のボスの階：特別な階にはしない（お茶会の席の子などが出てしまう）
    if (theme && stageCfg(B, run.stageId)?.bossMap && floor >= (stageDungeon(B, run.stageId).floorsPerDungeon ?? Infinity)) theme = null;
    // 繁華街の最後の階（カジノの館）も、特別な階にはしない（2026-11-28）
    if (theme && stageDungeon(B, run.stageId).layout === 'district' && floor >= (stageDungeon(B, run.stageId).floorsPerDungeon ?? Infinity)) theme = null;   // 2026-12-15：東洋の町の楼閣の庭も
    // 淫魔城（2026-12-05 作り直し）：6 階層・10 枚の決まった並び（data/brothelFloors.js の CASTLE_FLOOR_ORDER）。2 枚の階層の行き来は dungeon/castleLevels.js
    const brothelOn = !arena && stageDungeon(B, run.stageId).layout === 'brothel';
    if (brothelOn) run.brothelTop = stageDungeon(B, run.stageId).floorsPerDungeon ?? 7;
    if (brothelOn && (floor <= 1 || !run.brothelOrder)) run.brothelOrder = rollBrothelOrder(Math.random, (stageDungeon(B, run.stageId).floorsPerDungeon ?? 7) - 1);
    const variant = brothelOn ? brothelFloorOf(run, floor) : null;
    if (variant) theme = null;
    run.brothelFloorName = variant?.name ?? null;
    this.brothel = null;
    this.castleLv = null;   // 淫魔城の 2 枚の地図（2026-12-05。castleLevels.js）
    this.brothelVariant = variant;
    if (variant?.goldPiles) this.floorBoost = { ...this.floorBoost, goldMul: Math.max(this.floorBoost.goldMul ?? 1, 1 + variant.goldPiles / 2) };
    if (variant?.equipMul) this.floorBoost = { ...this.floorBoost, equip: true };
    let weights = spawnWeightsFor(save.persistent, B, run.stageId);
    if (variant?.favor) weights = Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, variant.favor.includes(k) ? v * 3 : v]));
    // 淫魔城：地図ごとの顔ぶれ（2026-12-05。data/castleCast.js）。援軍も同じ顔ぶれから
    if (variant && brothelOn) weights = castleCastWeights(weights, variant.id, stageRoster(run.stageId));
    this.castWeights = variant && brothelOn ? weights : null;
    const themeFavor = theme ? B.floorThemes.themes[theme.id]?.favor : null;   // 特別な階の、よく出る子（姫のお茶会：分身・メイド）
    if (themeFavor) weights = Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, v * (themeFavor[k] ?? 1)]));
    this.night = null;
    this.district = null;
    const gen = arena
      ? generateArena(arena.enemies.length)
      : generateFloor(run.seed, floor, B, weights, run.speciesUsed ?? {}, theme, run.stageId ?? null, variant, { terrain: run.nextTerrain ?? this.pickEastTerrain(floor) });
    run.nextTerrain = null;   // 階段で選んだ地形（ステージ 2）は、この階だけ
    this.setupSafeRoom(gen, floor, { arena: Boolean(arena) });   // セーフティルーム（3 の倍数の階。5×5。地図を作る前に場所を決める）
    this.map = new FloorMap(gen);
    this.walk = (x, y) => this.map.isWalkable(x, y);
    this.units = [];
    this.combat.resetFloor();

    this.hero = this.spawn(
      { kind: 'hero', speciesId: 'hero', name: '主人公', spriteId: 'hero', color: '#4da3ff' },
      gen.start.x, gen.start.y
    );
    const party = B.dungeon.allies.filter((allyId) =>
      allyId !== 'priest' || save.persistent.debugSettings?.priestCompanion !== false
    );
    for (const allyId of party) {
      const info = ALLY_INFO[allyId];
      const spot = this.freeNear(gen.start.x, gen.start.y);
      this.spawn(
        { kind: 'ally', speciesId: allyId, name: info.name, spriteId: allyId, color: info.color },
        spot.x, spot.y
      );
    }
    if (arena) {
      gen.enemySpawns.forEach((s, i) => this.spawnEnemy(arena.enemies[i].speciesId, s.x, s.y, arena.enemies[i].level));
    } else {
      this.limitStrongSpawns(gen.enemySpawns, floor);   // 強敵は、浅い階には出ない・1 階に 1 体まで
      this.floorSpawning = true;   // 階の始めの湧き（組み合わせの相方が一緒に来るのは、このときだけ。援軍では来ない）
      for (const s of gen.enemySpawns) {
        if (s.extra) { const c = this.freeNear(s.x, s.y); s.x = c.x; s.y = c.y; }
        const u = this.spawnEnemy(s.species, s.x, s.y);
        if (!u) continue;
        if (s.comboId) { u.comboId = s.comboId; u.comboPack = s.pack; }   // 組み合わせ技の試練の二人組
        if (s.role) { u.dojoRole = s.role; u.dojoPack = s.pack; }         // 道場の先輩と後輩
      }
      this.combat.synergyInvite?.();   // 組み合わせの相方が、一緒に出てくる（相乗効果）
      this.combat.teaseFloorStart?.();   // 話してしまった階段で待ちかまえる・飼い主のあいさつ（2026-12-05。combatTease.js）
      this.lastPlannedEnemies = gen.enemySpawns.length;
      this.trimFloorEnemies(gen.enemySpawns.length, gen.brothel ? new Set(gen.brothel.doors.map((d) => d.room)) : null);   // 大娼館：扉のある部屋の子（指名待ち・格子など）は帰さない
      this.floorSpawning = false;   // 相方が増えた分は、ほかの子を減らして、階の敵の数をそろえる
      this.combat.rollFloorElites(this.units.filter((u) => u.kind === 'enemy'));   // ときどき、エリート個体
      if (!gen.boss) holdFloorWaves(this, gen.brothel ? new Set(gen.brothel.doors.map((d) => d.room)) : null);   // 敵を段階的に出す（2026-12-04。floorWaves.js）：エリートは強敵として、あとから
      else this.waveQueue = [];
      if (gen.brothel) this.setupBrothel(gen, variant);   // 大娼館：扉の札・格子・館の場・お出迎え・囚われの客・指名ナンバーワン
      // この冒険で出た種族を覚えておく（次の階で出にくくする）
      run.speciesUsed ??= {};
      for (const s of gen.enemySpawns) run.speciesUsed[s.species] = (run.speciesUsed[s.species] ?? 0) + 1;
      // 出会った回数（永続）：満遍なく出すため（data/stages.js の spawnBalanceMuls）。双子の相方・分身は数えない
      for (const u of this.units) if (u.kind === 'enemy' && u.decoyOf == null && !u.pairSpawned) this.countSpawnSeen(u.speciesId);
    }
    this.ambushes = [];
    this.structures = arena ? [] : gen.relief?.structures ?? [];   // 大きな立体構造（2026-12-03。大階段・中二階・梯子のロフト など）
    this.cellar = arena ? null : gen.relief?.basement ?? null;   // 地下室（2026-12-02。combatCellar.js）
    if (!arena && gen.relief) this.setupRelief(gen);   // 狩り場の起伏（2026-12-02）：高台の狙撃・挟み撃ちの通路（冒険者・待ち伏せより先に）
    if (!arena && !gen.boss) {
      this.spawnMerchant(gen, Boolean(variant?.merchant));   // 大娼館の売店の階・ロビーには、必ず
      this.spawnAdventurers();   // 冒険者（味方の NPC）が居合わせる
      this.lurkAtDeadEnds(gen);   // お尻シーフ：行き止まりで待ち伏せ
      this.cagePrisoners(gen);    // 牢獄の区画（ステージ 1）：閉じた牢に、女の子
    }
    if (!arena && gen.atrium) this.setupAtrium(gen);
    if (!arena && gen.mansion?.perch?.length) {
      // 屋敷の回廊（2026-12-01）：回廊の上にいる子の一部は、上から撃つだけで降りてこない（主人公が回廊・階段に来ると、ふつうに戦う）
      for (const u of this.units) if (u.kind === 'enemy' && this.map.onBalcony?.(u.tx, u.ty) && Math.random() < (this.B.mansionHeight?.perchChance ?? 0.6)) u.perch = true;
      let added = 0;
      for (const p of [...gen.mansion.perch].sort(() => Math.random() - 0.5)) {
        if (added >= (this.B.mansionHeight?.perchMax ?? 3)) break;
        if (Math.random() >= (this.B.mansionHeight?.perchSpawn ?? 0.25) || this.unitAt(p.x, p.y)) continue;
        const sp = gen.enemySpawns?.[Math.floor(Math.random() * Math.max(1, gen.enemySpawns.length))]?.species;
        const u = sp ? this.spawnEnemy(sp, p.x, p.y) : null;
        if (u) { u.perch = true; u.setDir?.(0, 1); added += 1; }
      }
    }   // ステージ 1 の最後の階：回廊の上から撃つ子・1 階の子
    if (!arena) this.placeStageBoss(floor);   // ステージのボス（最後の階。ボスの庭園なら玉座に）
    if (!arena) this.placeCasinoTables(floor);   // 繁華街の最後の階：カジノの台（スロット・ルーレット・ハイ＆ロー）
    if (!arena) this.announceTerrain(gen);   // ステージ 2 の地形（草原・森・川辺・姫の庭園）
    this.reinforceTurns = 0;
    this.specialTiles = gen.specialTiles ?? [];   // 特別な階のマス（ルーレット・必殺技の印）
    this.mansion = arena ? null : gen.mansion ?? null;   // 夢見の屋敷の部屋（2026-12-01。dungeon/mansionRooms.js）
    this.pickups = arena ? [] : makeFloorPickups(this, gen, floor, B);   // 床に落ちているお金・装備
    this.floorTraps = arena || gen.boss ? [] : makeFloorTraps(this, gen, floor, B);   // 床のトラップ（踏むまで分からない。ボスの庭園には無い）
    this.safeRoomPickups();   // セーフティルーム：中の物・罠をどけて、まん中にレベルもどし薬
    if (!arena) this.setupDistrict(gen);   // 繁華街：夜・客引き
    if (!arena) this.placeAltar(gen);      // 祭壇：調べると、その階の全域が見える
    this.fountain = arena || gen.boss ? null : gen.mansion?.fountain ? { ...gen.mansion.fountain, offered: 0 } : this.placeFountain(gen);   // 屋敷：大浴場の源泉・庭園の噴水   // 捧げの泉（2026-12-01。battle/combatFountain.js）
    if (!arena && !gen.boss) this.placeKissStatues(gen);
    this.fakeSos = null;   // 偽の SOS（2026-12-03。combatLossEvents.js）
    this.partAltars = arena || gen.boss ? [] : this.placePartAltars(gen);   // 部位の祭壇（2026-12-03。battle/combatPartAltar.js）：運ばれる先
    // 2026-12-19：置き物（部位の祭壇・捧げの泉・口づけの像・行商ちゃん）の下に、床の罠を残さない（罠が先に置かれるので、ときどき重なっていた）
    //   置き物を置かない部屋（noFixture。サキュバス学園の、会長の部屋）にも、罠を置かない
    this.bareRooms = (gen.rooms ?? []).filter((r) => r.noFixture);
    if (this.floorTraps.length) {
      const n0 = this.floorTraps.length;
      this.floorTraps = this.floorTraps.filter((t) => !this.fixtureAt(t.x, t.y));
      if (this.floorTraps.length < n0) this.floorTraps.push(...moreFloorTraps(this, gen, n0 - this.floorTraps.length, B));   // 2026-12-22：取りのぞいた分は、ほかへ置き直す
    }
    if (!arena) this.placeCellarKeeper();   // 地下室の番人（2026-12-02）：階の子がそろってから   // 口づけの像（2026-12-01。battle/combatTrapHarvest.js）
    this.floorStart = { x: gen.start.x, y: gen.start.y };   // 来た階段（大物・追ってくる子は、ここから来る）
    if (!arena) this.preparePursuer();     // 前の階でいちばん吸った子が、匂いを追ってくる
    if (!arena && relicEff(save).stairsAtStart) this.revealStairs(null);   // 呪い「見張られの首輪」：階段がすぐ分かる
    this.combat.floorStart(theme);
    if (!arena) this.combat.lewdAllyFloorStart?.();   // エロ味方（2026-12-10）：となりに出る・なかよしの子を呼ぶ
    if (!arena) this.combat.companionFloorStart?.();   // 同行する仲間（2026-12-03）：そばに出る・さらわれた子の救出
    if (!arena) this.combat.campSetup?.();   // 野営の焚き火（2026-12-05。combatCompanionEvents.js）
    this.combat.mansionFloorStart?.();   // 夢見の屋敷：この階の棟と部屋
    if (!arena) this.combat.castleFloorStart?.();   // 淫魔城：この階の部屋（2026-12-05。combatCastle.js）
    if (!arena && gen.brothel && variant) this.castleLevelSetup(gen, variant);   // 淫魔城：大階段の見張り・落とし穴・城の主の声（2026-12-05 作り直し。ほかの子の配置が済んでから）
    if (!arena) this.combat.huntFloorLate?.();   // お腹を空かせた子・約束のお守り（2026-12-07。combatHunt.js。役目と仲間がそろってから）
    if (!arena) this.combat.drainSlimeFloor?.();   // 体内のスライム：植えつけた魔女が、次の階にも来る（2026-12-01）
    this.traps = [];   // ずるっこ悪魔ちゃんの罠 { x, y, species, turns, color }
    // 大広間：桃色の霧が漏れていて、入ると甘い香りで MP が回復する代わりに、敵に囲まれる
    //   2026-12-05：ステージ 1（桃色の地下迷宮）だけ
    this.halls = ((this.save.currentRun?.stageId ?? 'dungeon') === 'dungeon' ? gen.rooms ?? [] : []).filter((r) => r.hall).map((r) => {
      // 階の始まりが大広間の中なら、その広間では待ち伏せしない
      const startsInside = gen.start.x >= r.x && gen.start.x < r.x + r.w && gen.start.y >= r.y && gen.start.y < r.y + r.h;
      return { ...r, sprung: startsInside, noticed: startsInside };
    });

    this.buffer = null;
    this.busySec = 0;
    this.holdSec = 0;
    this.onStairs = false;
    this.bannerSec = B.explore.bannerSec;
    this.safeRoomFinalize();   // セーフティルーム：中に置かれた女の子・像・祭壇を外へ
    this.refresh();
    this.applyFloorDetour();
    this.camera.snap(this.heroFeet(), this.map);
    this.floorSetup = false;
    this.emit('floorStart', { floor, total: this.dcfg.floorsPerDungeon, detour: this.floorDetour });
    this.combat.uniqueFloorNotice?.();   // ユニークがいる階：知らせ
  }

  // ---- 拠点マップ（夢の入り口）。敵はいない。置き物・扉・立ち姿を調べる（ぶつかる・E）----
  /**
   * 拠点（2026-12-06：野営地と面影の間の 2 つの部屋）。room：'camp' | 'gallery'。arrive：魔法陣で着いた（魔法陣のとなりから）
   */
  /**
   * エロ味方（2026-12-10。data/lewdAllies.js）を、野営地に立たせる。(x, y)：その子の家具（いなくなった仲間のテントの前）か、いつもの場所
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
  }

  startBase(room = 'camp', { arrive = false } = {}) {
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
    this.brothel = null;          // 大娼館の扉・呼び鈴・鏡は、階をまたがない
    this.brothelVariant = null;
    this.enemyPhase = null;
    this.merchant = null;
    this.night = null;
    this.floorDetour = null;
    this.floorBoost = {};
    this.pendingPursuer = null;
    this.fledPursuer = null;      // 先に階段を降りていった子（積み荷を持った女海賊）
    this.pendingDetour = null;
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
    // 面影の間の立ち姿（一枚絵・チャームポイントを設定できる）：2026-12-11、堕ちた仲間は堕ちる前から・エロ味方も、会う前から並べる（前は、堕ちてから・エロ味方は無し）
    // もう一度の門（2026-12-19）：さっき行ったステージ（save.persistent.lastStageId。ui/stageFlow.js の enterStage が書く）
    const lastId = this.save.persistent.lastStageId;
    const retryStageId = lastId && stageUnlocked(this.save.persistent, lastId) ? lastId : null;
    const gen = generateBaseMap([...ENEMIES.map((e) => e.id), ...LEWD_ALLY_IDS], STAGES, room, Math.random, { retryStageId });
    if (arrive) gen.start = arrivalSpot(gen);
    // 仲間の立つ場所（2026-12-06）：拠点に戻るたびに選び直す。面影の間から野営地へ戻ったときは、そのまま
    if (room === 'camp') {
      const memo = arrive ? this.campBuddyMemo : null;
      for (const p of gen.props) if (p.kind === 'companion' && memo?.[p.id]) Object.assign(p, memo[p.id]);
      this.campBuddyMemo = Object.fromEntries(gen.props.filter((p) => p.kind === 'companion').map((p) => [p.id, { x: p.x, y: p.y, dir: p.dir, spot: p.spot }]));
      this.campAllyMemo = arrive ? (this.campAllyMemo ?? {}) : {};   // エロ味方の場所も、同じ決まり（2026-12-19）
    }
    if (room === 'camp' && gen.camp) {   // 拠点の改修（2026-12-10）：エロ味方のテント・浸食の飾り（ui/camp3d.js）
      const pc = this.save.persistent;
      const allyTents = {};
      for (const [base, id] of Object.entries(ALLY_OF)) if (pc.companions?.[base]?.lost) allyTents[base] = LEWD_ALLIES[id].tent;
      const inv = invasionOf(pc, this.B).lv;
      if (inv >= 4) allyTents.hero = HERO_TENT_INVADED;   // 浸食の最後の段：勇者のテントまで、桃色の布に（2026-12-11）
      gen.camp.allyTents = allyTents;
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
    this.safeRoom = null;   // セーフティルームも、拠点には無い（2026-12-12）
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
          const door = p.tent ?? null;
          if (p.station) { p.x = p.station.x; p.y = p.station.y; } else if (p.tent) { p.x = p.tent.x; p.y = p.tent.y; }   // 2026-12-11：空いた場所は、その子の持ち場（テントの入口の横）
          // 空いた場所（2026-12-04）：残していった物。調べると、最後のことば
          const m = { x: p.x, y: p.y, kind: 'memento', id: p.id };
          const mu = this.spawn({ kind: 'prop', speciesId: 'memento', name: COMPANION_MEMENTOS[p.id]?.name ?? EXTRA_PROPS.memento.name, spriteId: null, color: C.ring }, p.x, p.y);
          mu.prop = m;
          if (room === 'camp' && ALLY_OF[p.id]) {   // エロ味方（2026-12-10）：その子の場所に来る。2026-12-11：テントの入口の前に、その子の家具（調べると、話す）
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
        u.setDir(...(p.dir ?? [0, 1]));   // 野営地（2026-12-06）：焚き火のそばなら火のほうを向く など
        u.baseSpot = p.spot ?? null;
        continue;
      }
      if (p.kind === 'trainPillar' && !this.save.persistent.companions?.monk?.lost) continue;   // 鍛錬の柱は、武闘家ちゃんがさらわれたら現れる（2026-12-12）
      const name = p.kind === 'door' ? `${p.retry ? 'もう一度の門' : p.camp ? '夢の門' : '扉'}：${STAGES.find((s) => s.id === p.stageId)?.name ?? ''}` : BASE_PROPS[p.kind]?.name ?? EXTRA_PROPS[p.kind]?.name ?? p.kind;
      const u = this.spawn({ kind: 'prop', speciesId: p.kind, name, spriteId: null, color: '#ffd36b' }, p.x, p.y);
      u.prop = p;
    }
    // 恋人ねこちゃん（2026-12-12）：魔性の子が増えると、勇者のテントの前で待っている
    for (const [aid, ax, ay] of allyQueue) this.spawnLewdAllyAtCamp(aid, ax, ay);
    if (room === 'camp' && lewdAllyAvailable(this.save.persistent, 'loverAlly', this.B)) this.spawnLewdAllyAtCamp('loverAlly', LOVER_HOME.x, LOVER_HOME.y, { exact: true });   // いつもの場所は、勇者のテントの前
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
  }

  /**
   * 拠点の置き物を、立体の絵（ui/baseFixtures3d.js）に渡す（2026-12-11）。絵に要る値（門が開いているか・抜けたか・持っていく武器・浸食）も、ここで入れ直す
   *   main.js が、置き物の画面を閉じたあとにも呼ぶ（武器を持ち替えた など）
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
        pr.no = st?.no;
      } else if (pr.kind === 'weaponRack') pr.sel = p.selectedWeapon ?? 'sword';
      else if (pr.kind === 'board') pr.inv = inv;
      list.push(pr);
    }
    this.map.camp.fixtures = list;
  }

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
  }

  /** 拠点：向いている先（隣）の置き物・立ち姿 */
  baseFacing() {
    const h = this.hero;
    const u = this.unitAt(h.tx + h.dir.dx, h.ty + h.dir.dy);
    return u && (u.kind === 'prop' || u.kind === 'statue' || u.kind === 'buddy') ? u : null;
  }

  /** 階段を降りた：頭が少し冷えて、経験値の濃さが下がる */
  coolDensity() {
    const run = this.save.currentRun;
    const before = run.expDensity ?? 0;
    if (before <= 0) return;
    run.expDensity = Math.round(before * (this.B.expDensity.floorKeep ?? 1));
    this.combat.emit('expDensity', { gain: run.expDensity - before, total: run.expDensity, before, cooled: true });
  }

  // ---- 寄り道 ----
  /** 階段を降りるときの選択肢（拠点の強化「道しるべ」で +1） */
  detourOptions() {
    const n = this.B.detour.offer + this.B.baseUpgradeValues.detourPlus * (this.save.persistent.baseUpgrades?.detourPlus ?? 0);
    return pickDetours(n);
  }

  /**
   * 次の階の地形の候補（2026-11-23。ステージ 2）：4 つの地形から、くじで 2 つ。どちらかを選んで降りる。
   *   最後の階（ボスの庭園）・地形の無いステージは、選ばない（空の配列）
   */
  terrainOptions(nextFloor) {
    if (stageCfg(this.B, this.save.currentRun.stageId)?.randomTerrains) return [];   // 東洋の町（2026-12-15）：札は出さない。くじ（pickEastTerrain）
    if (this.dcfg.layout === 'brothel') return brothelChoices(this.save.currentRun, nextFloor);   // 淫魔城：2 階からは、2 種類のマップから選ぶ（2026-12-05）
    const SC = stageCfg(this.B, this.save.currentRun.stageId);
    if (!SC?.terrains || (this.dcfg.layout && !['meadow', 'district', 'mansion'].includes(this.dcfg.layout))) return [];   // 2026-12-01：屋敷も   // 草原・繁華街と、部屋と通路の迷宮（ステージ 1）
    if ((SC.bossMap || this.dcfg.layout === 'district' || this.dcfg.layout === 'mansion') && nextFloor >= (this.dcfg.floorsPerDungeon ?? Infinity)) return [];   // 屋敷：主の間   // 最後の階（ボスの庭園・カジノの館）
    return pickTerrainChoices(SC.terrains, SC.terrainChoices ?? 2);
  }

  /**
   * 東洋の町（2026-12-15）：この階の街区をくじで。同じ街区は 1 回の冒険で 1 回まで。最後の階・ほかのステージは null
   *   run.eastTerrains：階 → 街区（同じ階を作り直しても、同じ街区。前の階で使った街区は出ない）
   */
  pickEastTerrain(floor) {
    const run = this.save.currentRun;
    const SC = stageCfg(this.B, run.stageId);
    if (!SC?.randomTerrains || !SC.terrains) return null;
    if (floor >= (stageDungeon(this.B, run.stageId).floorsPerDungeon ?? Infinity)) return null;
    if (!run.eastTerrains || typeof run.eastTerrains !== 'object') run.eastTerrains = {};
    if (run.eastTerrains[floor] && SC.terrains[run.eastTerrains[floor]]) return run.eastTerrains[floor];
    const used = Object.entries(run.eastTerrains).filter(([f]) => Number(f) < floor).map(([, id]) => id);
    const left = Object.fromEntries(Object.entries(SC.terrains).filter(([id]) => !used.includes(id)));
    const id = pickTerrain(Object.keys(left).length ? left : SC.terrains, Math.random);
    if (id) run.eastTerrains[floor] = id;
    return id;
  }

  /** 寄り道を選んだ：その場で効くものを済ませて、次の階へ（terrain：選んだ地形。候補の中のものだけ） */
  resolveDetour(id, terrain = null) {
    const pend = this.pendingDetour;
    if (!pend) return;
    this.pendingDetour = null;
    const run = this.save.currentRun;
    run.nextTerrain = pend.terrains?.length ? (pend.terrains.includes(terrain) ? terrain : pend.terrains[0]) : null;
    run.nextExit = pend.exits?.[run.nextTerrain] ?? null;   // 繁華街：札に書いてあった出口の条件
    if (this.dcfg.layout === 'brothel') {
      // 淫魔城：選んだマップを次の階に（地形ではない）
      if (run.nextTerrain) chooseBrothelFloor(run, pend.floor, run.nextTerrain);
      run.nextTerrain = null;
      run.nextExit = null;
    }
    const D = this.B.detour;
    if (!pend.options.includes(id)) id = null;
    run.detour = id;
    const hs = this.combat.hs;
    if (id === 'spring') {
      hs.hp = Math.max(hs.hp, Math.round(hs.maxHp * D.spring.hpRate));
      hs.mp = Math.max(hs.mp, Math.round(hs.maxMp * D.spring.mpRate));
    }
    this.emit('detourChosen', { id });
    this.startFloor(pend.floor);
    if (id === 'temptation') {
      this.combat.addDensity?.(D.temptation.density);
      this.combat.offerRunSkill('♥ 誘惑の小部屋で、ひとつ選ぶ ♥');
    }
  }

  /** 階の始まり：寄り道の効果で、敵を増やす・減らす */
  applyFloorDetour() {
    const id = this.floorDetour;
    if (!id) return;
    const DT = this.B.detour[id] ?? {};
    if (DT.extraEnemies) {
      const R = this.dcfg.reinforce;
      const extra = [];
      for (let i = 0; i < DT.extraEnemies; i++) {
        const cell = this.hiddenSpawnCell(R?.minPathDist ?? 8);
        const sp = this.randomSpecies();
        const e = cell && sp ? this.spawnEnemy(sp, cell.x, cell.y) : null;
        if (e) extra.push(e);
      }
      this.adventurersWithCrowd(extra);
    }
    if (DT.enemyCut) {
      const foes = this.units.filter((u) => u.kind === 'enemy' && !u.comboId && !u.dojoRole);
      const cut = Math.round(foes.length * DT.enemyCut);
      for (const u of foes.sort(() => Math.random() - 0.5).slice(0, cut)) this.removeUnit(u);
    }
    this.refresh();
  }

  // 行商ちゃん（商人）：始まりの部屋と大広間以外の部屋の真ん中あたりに、ときどき店を開いている
  spawnMerchant(gen, force = false) {
    // 寄り道「行商ちゃんの部屋」なら必ず。拠点の強化「行商ちゃんとの縁」で出やすくなる
    const chance = force || this.floorDetour === 'merchant' ? 1 : this.B.merchant.floorChance + this.B.baseUpgradeValues.merchantLuck * (this.save.persistent.baseUpgrades?.merchantLuck ?? 0);
    if (Math.random() >= chance) return null;
    const rooms = (gen.rooms ?? []).filter((r) => !r.hall && !r.noFixture
      && !(gen.start.x >= r.x && gen.start.x < r.x + r.w && gen.start.y >= r.y && gen.start.y < r.y + r.h));
    const onStairs = (x, y) => this.map.stairs && this.map.stairs.x === x && this.map.stairs.y === y;
    // 2026-12-01：捧げの泉（屋敷の源泉など、先に決まっている泉）と重ならない（2 マスあける）
    const fz = gen.mansion?.fountain;
    const nearFountain = (x, y) => fz && Math.max(Math.abs(fz.x - x), Math.abs(fz.y - y)) <= 2;
    for (const r of rooms.sort(() => Math.random() - 0.5)) {
      const x = r.x + Math.floor(r.w / 2);
      const y = r.y + Math.floor(r.h / 2);
      if (!this.map.isWalkable(x, y) || this.unitAt(x, y) || onStairs(x, y) || nearFountain(x, y)) continue;   // 2026-12-01：階段の上には店を開かない（道がふさがる）・泉のそばにも
      if (this.sealsFloor(x, y)) continue;   // 2026-12-19：奥の床を閉じこめる所には、店を開かない
      this.merchant = this.spawn({ kind: 'npc', speciesId: 'merchant', name: '行商ちゃん', spriteId: 'gyousyoumaid', color: '#ffd36b' }, x, y);
      return this.merchant;
    }
    // 寄り道で約束した行商ちゃんは、部屋の真ん中が空いていなくても、どこかの部屋で店を開く
    if (force || this.floorDetour === 'merchant') {
      for (const r of [...rooms, ...(gen.rooms ?? []).filter((q) => !q.noFixture)]) {   // 大広間しか無い階なら、大広間でも
        for (let y = r.y; y < r.y + r.h; y++) {
          for (let x = r.x; x < r.x + r.w; x++) {
            if (!this.map.isWalkable(x, y) || this.unitAt(x, y) || onStairs(x, y) || nearFountain(x, y) || this.sealsFloor(x, y)) continue;
            this.merchant = this.spawn({ kind: 'npc', speciesId: 'merchant', name: '行商ちゃん', spriteId: 'gyousyoumaid', color: '#ffd36b' }, x, y);
            return this.merchant;
          }
        }
      }
    }
    return null;
  }

  spawnEnemy(speciesId, x, y, levelOverride = null) {
    const { B, save } = this;
    const def = ENEMIES_BY_ID[speciesId];
    if (!def) return null;
    if (save.persistent?.debugSettings?.noEnemies && !this.arena) return null;   // デバッグの立て札「敵を出現させない」（2026-12-03）
    const SCx = stageCfg(B, save.currentRun.stageId);
    const level = levelOverride ?? enemyLevel(def.kitOf ?? def.id, save.currentRun.floor, save.persistent, B) + (SCx.enemyLevelAdd ?? 0) + (this.night?.fallen ? SCx.night?.levelAdd ?? 0 : 0);   // 先のステージほど強い。繁華街の夜は、さらに
    const enemy = this.spawn(
      {
        kind: 'enemy', speciesId: def.id, name: def.name, spriteId: def.id,
        color: ATTRS[def.attr].color, level, maxHp: Math.round(B.enemy.hpBase * floorHpMul(this.dcfg, save.currentRun.floor)),
        advancedSkill: def.advancedSkill ?? null
      },
      x, y
    );
    // 逃げたことを覚えているヤンデレちゃんは、最初から居場所を知っている
    if ((save.persistent.enemyMemory?.[def.id]?.escapes ?? 0) > 0) enemy.lured = true;
    if (def.unique) {   // ユニーク：HP ×1.3（docs/girls/unique.md）
      enemy.unique = true;
      enemy.maxHp = Math.round(enemy.maxHp * (B.unique?.hpMul ?? 1));
      enemy.hp = enemy.maxHp;
    }
    // 生まれつきのエリート（2026-12-05。最後のステージの子。docs/final-girls/design.md 1 章）：決まった能力 + 深い階ほど、くじでもう 1 つ
    if (def.native?.length && this.combat?.makeElite) {
      this.combat.makeElite(enemy, def.native);
      const C = B.elite.traitCount;
      if (Math.random() < C.third + C.perFloor * ((save.currentRun.floor ?? 1) - 1)) this.combat.addEliteTrait(enemy);
      enemy.elite.native = true;
    }
    // ボス（おひめさま）：ふつうは分身として出る。本体は最後の階だけ（placeStageBoss）
    // ボス（分身を出さない子。カジノのバニー）：最後の階の本体。HP ×3
    if (this.spawningBoss && !def.cloneSpawn) {
      enemy.boss = true;
      enemy.maxHp = Math.round(enemy.maxHp * 3);
      enemy.hp = enemy.maxHp;
    }
    if (def.cloneSpawn) {
      if (this.spawningBoss) makeBoss(B, enemy, save.currentRun);
      else makeClone(B, enemy, null, { field: !this.units.some((u) => u.kind === 'enemy' && u.boss && u.hp > 0) });   // 本体のいない階：ふつうの階の分身（強め）
    }
    syncToughHp(this.combat, enemy);   // 硬さ（しぶとさ・戦い方など）は、HP で
    //   2026-12-17：階の途中で出てきた子（分身・召喚・呼ばれて来た子など）は、約 2 秒かけて現れる（battle/combatAppear.js）。階の始まりに置かれた子は、そのまま
    if (!this.floorSetup && !this.arena && this.turnCount !== this.floorStartTurn) this.combat?.girlAppear?.(enemy);
    return enemy;
  }

  /**
   * カジノの台（2026-11-28。battle/casino.js・ui/casinoView.js）：繁華街の最後の階「カジノの館」に、3 台。ぶつかると、台の画面が開く
   *   主人公から 4〜16 歩の、空いた床（たがいに 4 マス以上はなす）
   */
  placeCasinoTables(floor) {
    const run = this.save.currentRun;
    if (run.stageId !== 'district' || floor < (this.dcfg.floorsPerDungeon ?? Infinity)) return [];
    if (this.hero) this.heroDist = bfsDistances(this.map.w, this.map.h, this.walk, this.hero.tx, this.hero.ty);
    // 3 種類から、tables 台（くじ）
    const all = [['casinoSlot', 'スロットの台'], ['casinoRoulette', 'ルーレットの台'], ['casinoHighLow', 'ハイ＆ローの台']].sort(() => Math.random() - 0.5);
    const kinds = all.slice(0, stageCfg(this.B, run.stageId).casino?.tables ?? 3);
    const cells = [];
    for (let y = 1; y < this.map.h - 1; y++) for (let x = 1; x < this.map.w - 1; x++) {
      const d = this.heroDist?.[y * this.map.w + x];
      if (!(d >= 4 && d <= 16) || this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y)) continue;
      const st = this.map.stairs;
      if (st && st.x === x && st.y === y) continue;
      cells.push({ x, y });
    }
    const out = [];
    for (const [kind, name] of kinds) {
      const ok = cells.filter((p) => out.every((u) => Math.max(Math.abs(u.tx - p.x), Math.abs(u.ty - p.y)) >= 4));
      const p = ok[Math.floor(Math.random() * ok.length)];
      if (!p) break;
      const u = this.spawn({ kind: 'prop', speciesId: kind, name, spriteId: null, color: '#ffd36b' }, p.x, p.y);
      u.prop = { kind, casino: true };
      out.push(u);
    }
    if (out.length) this.emit('log', 'girlNote', { text: `カジノの館……${out.map((u) => u.name.replace('の台', '')).join('・')}の台がある（ぶつかると遊べる。チップは、お金か経験値で買う）` });
    return out;
  }

  /**
   * ステージのボス：そのステージの子にボス（boss）がいれば、最後の階に本体を 1 体置く（主人公から離れた、見えない所）
   *   いまはステージ 2 のおひめさま（battle/girls/princess.js）
   */
  placeStageBoss(floor) {
    const run = this.save.currentRun;
    if (floor < this.dcfg.floorsPerDungeon) return null;
    const roster = stageRoster(run.stageId);
    const no = STAGES.find((s) => s.id === run.stageId)?.no ?? 1;
    const def = ENEMIES.find((e) => e.boss && roster.has(e.id) && (e.stage ?? 1) === no);   // そのステージの子のボスだけ（2026-12-01：まだ子のいないステージには、ボスはいない）
    if (!def || this.units.some((u) => u.kind === 'enemy' && u.speciesId === def.id && u.boss)) return null;
    if (this.hero) this.heroDist = bfsDistances(this.map.w, this.map.h, this.walk, this.hero.tx, this.hero.ty);   // 階のはじめは、距離の地図がまだ無い（前の階のまま）ので作り直す
    const spot = this.map?.bossSpot;   // ボスの庭園：玉座
    // 2026-12-09：ふつうの子・冒険者が先に玉座のマスに立っていたら、となりへどいてもらう（前は、ボスが玉座でない所に置かれた）
    const sitter = spot ? this.unitAt(spot.x, spot.y) : null;
    if (sitter && sitter !== this.hero && !sitter.boss) {   // ふつうの子・捕まっている冒険者
      const f = this.freeNear(spot.x, spot.y);
      if (f.x !== spot.x || f.y !== spot.y) {
        sitter.tx = sitter.fromX = f.x;
        sitter.ty = sitter.fromY = f.y;
      }
    }
    const cell = (spot && !this.unitAt(spot.x, spot.y) ? spot : null) ?? this.hiddenSpawnCell(10) ?? this.hiddenSpawnCell(5) ?? this.farthestFreeCell();   // 見えない所が無ければ、いちばん遠い床
    if (!cell) return null;
    this.spawningBoss = true;
    const u = this.spawnEnemy(def.id, cell.x, cell.y);
    this.spawningBoss = false;
    if (u) this.emit('log', 'girlNote', { text: `この階のどこかに、${u.name}（ボス）がいる……` });
    return u;
  }

  /**
   * 狩り場の起伏（2026-12-02。dungeon/terrainRelief.js）
   *   高台の狙撃：台の手前のふちに、遠くから撃てる子（perch・sniper）。主人公が台に上がってくるまで、降りてこない
   *   挟み撃ちの通路：覚えておく（checkAmbush）
   */
  setupRelief(gen) {
    const R = this.B.relief ?? {};
    const S = R.sniper ?? {};
    const ranged = (sp) => isShooter(sp) || (ENEMIES_BY_ID[sp]?.skills ?? []).some((id) => (this.B.skills[id]?.range ?? 1) >= 2);
    let fromPool = false;   // 階の子の種族から選んだ（randomSpecies と違い、まだ数えていない）
    const pickSp = () => {
      const pool = (gen.enemySpawns ?? []).map((s) => s.species).filter((sp) => ranged(sp) && !ENEMIES_BY_ID[sp]?.unique && !ENEMIES_BY_ID[sp]?.boss);
      fromPool = pool.length > 0;
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
      for (let i = 0; i < 40; i++) { const sp = this.randomSpecies(); if (sp && ranged(sp)) return sp; }
      return null;
    };
    // 大娼館の扉のある部屋（個室）の子は、動かさない
    const doorRooms = (gen.brothel?.doors ?? []).map((d) => gen.rooms?.[d.room]).filter(Boolean);
    const inDoorRoom = (u) => doorRooms.some((r) => u.tx >= r.x && u.tx < r.x + r.w && u.ty >= r.y && u.ty < r.y + r.h);
    for (const d of gen.relief.daises ?? []) {
      if (Math.random() >= (S.chance ?? 0.75)) continue;
      const spots = d.perch.filter((p) => !this.unitAt(p.x, p.y) && Math.max(Math.abs(p.x - gen.start.x), Math.abs(p.y - gen.start.y)) >= 5).sort(() => Math.random() - 0.5);
      const n = (S.min ?? 1) + Math.floor(Math.random() * ((S.max ?? 2) - (S.min ?? 1) + 1));
      for (const p of spots.slice(0, n)) {
        // その階にいる、遠くから撃てる子を台へ（階の子の数は変えない）。いなければ、新しく
        let u = this.units.find((x) => x.kind === 'enemy' && !x.perch && !x.decoyOf && !x.caged && !x.seated && !x.dojoRole && !x.lurking && !inDoorRoom(x) && !ENEMIES_BY_ID[x.speciesId]?.lurksDeadEnd && !ENEMIES_BY_ID[x.speciesId]?.unique && !ENEMIES_BY_ID[x.speciesId]?.boss && ranged(x.speciesId) && Math.max(Math.abs(x.tx - this.hero.tx), Math.abs(x.ty - this.hero.ty)) >= 5);
        if (u) { u.moveTo(p.x, p.y); u.fromX = p.x; u.fromY = p.y; }
        else {
          const sp = pickSp();
          u = sp ? this.spawnEnemy(sp, p.x, p.y) : null;
          if (u && fromPool) this.countSpawnSeen(u.speciesId);   // randomSpecies は、もう数えている
        }
        if (u) { u.perch = true; u.sniper = true; u.setDir?.(0, 1); }
      }
    }
    this.ambushes = (gen.relief.ambushes ?? []).map((a) => ({ ...a, armed: true, told: false }));
    // 地下室の牢（2026-12-02）：はじめは空（だれも閉じこめられていない）
  }

  /** 地下室の番人（パンストのお姉さん。2026-12-02）：一人は、地下室の階段の下で待っている */
  placeCellarKeeper() {
    const bm = this.cellar;
    const hose = bm?.cells?.length && this.units.find((u) => u.kind === 'enemy' && u.speciesId === 'hoseOnee' && !u.caged && !u.cellarHome);   // 2026-12-18：牢のある地下だけ（牢の無い地下室・水槽室などでは待たない）
    if (!hose) return;
    const last = bm.steps[bm.steps.length - 1];
    const spot = (bm.tiles ?? []).filter((p) => this.map.heightAt(p.x, p.y) <= -bm.depth && !this.unitAt(p.x, p.y) && this.map.isWalkable(p.x, p.y))
      .sort((a, b) => Math.max(Math.abs(a.x - last.x), Math.abs(a.y - last.y)) - Math.max(Math.abs(b.x - last.x), Math.abs(b.y - last.y)))[0];
    if (!spot) return;
    hose.moveTo(spot.x, spot.y);
    hose.fromX = spot.x;
    hose.fromY = spot.y;
    hose.cellarHome = true;
  }

  /** 主人公が、狙撃台の子と同じ高さ（か上）にいる・段にいる：降りてきて、ふつうに戦う */
  perchReleased(e) {
    const m = this.map;
    const h = this.hero;
    if (m.onBalcony?.(h.tx, h.ty) || m.decoAt(h.tx, h.ty) === DECO.STEPS) return true;
    return Boolean(m.height && m.heightAt(e.tx, e.ty) > 0 && m.heightAt(h.tx, h.ty) >= m.heightAt(e.tx, e.ty));
  }

  /**
   * 挟み撃ちの通路（2026-12-02）：近づくと、奥で影がちらつく（予告。ログ 1 回）。まん中まで来ると、両端に 1 人ずつ現れて、はさむ
   */
  checkAmbush() {
    const h = this.hero;
    if (!h || !this.ambushes?.length || this.base) return;
    const R = this.B.relief?.ambush ?? {};
    for (const a of this.ambushes) {
      if (!a.armed) continue;
      const near = a.tiles.some((t) => Math.max(Math.abs(t.x - h.tx), Math.abs(t.y - h.ty)) <= (R.tell ?? 7));
      if (near && !a.told && (this.map.isVisible(a.a.x, a.a.y) || this.map.isVisible(a.b.x, a.b.y))) {
        a.told = true;
        this.combat.emit('log', 'girlNote', { text: '細い通路の奥で、桃色の影がちらついた……（まん中まで入ると、はさまれる）' });
      }
      if (!a.mid.some((t) => t.x === h.tx && t.y === h.ty)) continue;
      a.armed = false;
      const ends = [a.a, a.b];
      const spawned = [];
      for (const end of ends) {
        if (Math.max(Math.abs(end.x - h.tx), Math.abs(end.y - h.ty)) < 2) continue;
        const p = this.unitAt(end.x, end.y) ? this.freeNear(end.x, end.y) : end;
        if (!p) continue;
        const sp = this.randomSpecies();
        const u = sp ? this.spawnEnemy(sp, p.x, p.y) : null;
        if (!u) continue;
        u.lured = true;
        u.setDir?.(Math.sign(h.tx - u.tx), Math.sign(h.ty - u.ty));
        spawned.push(u);
      }
      if (!spawned.length) continue;
      const c = this.combat;
      const hb = c.body(h);
      c.fx({ type: 'callout', x: hb.x, y: c.head(h).y - 70, text: '前と後ろから――はさまれた', color: '#ff4fa3', size: 24, life: 1.8, wobble: 0.06 });
      c.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.22, mode: 'edge', life: 1.2, inSec: 0.1 });
      for (const u of spawned) {
        const b = c.body(u);
        c.fx({ type: 'burst', x: b.x, y: c.head(u).y, shapes: ['heart', 'dot'], colors: ['#ff4fa3', '#2a0a20', '#ffffff'], count: 18, speed: [40, 140], size: [4, 9], life: 0.9, glow: true });
        c.fx({ type: 'ring', x: b.x, y: b.y + 24, r: 56, squash: 0.45, color: '#ff4fa3', width: 5, alpha: 0.9, life: 0.8 });
      }
      spawned.forEach((u, i) => c.later(0.3 + 0.5 * i, () => { if (this.units.includes(u)) c.speak(u, (R.lines ?? ['はい、通せんぼ♡'])[Math.floor(Math.random() * (R.lines?.length ?? 1))]); }));
      c.emit('se', { id: 'sigAwake', gain: 0.9 });
      c.emit('log', 'girlNote', { text: `挟み撃ちの通路：${spawned.map((u) => u.name).join('と')}が、通路の両端から現れた` });
      this.refresh?.();
    }
  }

  /**
   * 吹き抜けの大広間（2026-11-23）：2 階の回廊に、遠くの技を持つ子（perch。上から撃つだけ）。1 階に、ふつうの子
   */
  setupAtrium(gen) {
    const C = stageCfg(this.B, this.save.currentRun.stageId)?.bossMap;
    if (!C) return;
    const ri = (r) => r.min + Math.floor(Math.random() * (r.max - r.min + 1));
    const ranged = (sp) => (ENEMIES_BY_ID[sp]?.skills ?? []).some((id) => (this.B.skills[id]?.range ?? 1) >= 2);
    const pickSp = (want) => {
      for (let i = 0; i < 40; i++) {
        const sp = this.randomSpecies();
        if (sp && (!want || ranged(sp))) return sp;
      }
      return null;
    };
    const take = (list) => list.splice(Math.floor(Math.random() * list.length), 1)[0];
    const perch = gen.atrium.perch.filter((p) => !this.unitAt(p.x, p.y));
    for (let i = 0, n = ri(C.perch); i < n && perch.length; i++) {
      const p = take(perch);
      const sp = pickSp(true);
      const u = sp ? this.spawnEnemy(sp, p.x, p.y) : null;
      if (u) { u.perch = true; u.setDir?.(this.hero.tx - u.tx, this.hero.ty - u.ty); }
    }
    const far = gen.atrium.ground.filter((p) => !this.unitAt(p.x, p.y) && Math.max(Math.abs(p.x - gen.start.x), Math.abs(p.y - gen.start.y)) >= 6);
    for (let i = 0, n = ri(C.ground); i < n && far.length; i++) {
      const p = take(far);
      const sp = pickSp(false);
      if (sp) this.spawnEnemy(sp, p.x, p.y);
    }
    this.emit('log', 'girlNote', { text: '吹き抜けの大広間……2 階の回廊から、女の子たちが見下ろしている（上がる階段は、西と東の 2 つだけ）' });
  }

  /** 牢獄の区画（2026-11-23）：閉じた牢のいくつかに、女の子を入れる（牢から出られない。格子の隣を通ると、手を伸ばしてくる） */
  cagePrisoners(gen) {
    this.prisonCells = gen.cells ?? [];   // 地下室の牢も入る（はじめは空）
    const T = stageCfg(this.B, this.save.currentRun.stageId)?.terrains?.prison;
    if (gen.terrain !== 'prison' || !T || !this.prisonCells.length) return;
    const closed = this.prisonCells.filter((c) => !c.open).sort(() => Math.random() - 0.5);
    const n = Math.min(closed.length, T.prisoners.min + Math.floor(Math.random() * (T.prisoners.max - T.prisoners.min + 1)));
    for (const c of closed.slice(0, n)) {
      const p = c.inside.find((q) => !this.unitAt(q.x, q.y));
      const sp = p ? this.randomSpecies() : null;
      const u = sp ? this.spawnEnemy(sp, p.x, p.y) : null;
      if (!u) continue;
      u.caged = true;
      u.setDir?.(0, c.bars[0].y > p.y ? 1 : -1);
    }
  }

  /** お尻シーフ（行き止まりの子）：階に行き止まりがあれば、奥で待ち伏せる（主人公から離れた、空いた行き止まり） */
  lurkAtDeadEnds(gen) {
    if (!gen.deadEnds?.length) return;
    const dist = bfsDistances(this.map.w, this.map.h, this.walk, gen.start.x, gen.start.y);   // 階の入口から（階の始めは、まだ主人公の距離の地図が無い）
    const ends = gen.deadEnds.filter((d) => !this.unitAt(d.x, d.y) && dist[d.y * this.map.w + d.x] >= (this.dcfg.enemyMinDistance ?? 6));
    for (const u of this.units) {
      if (u.kind !== 'enemy' || !ENEMIES_BY_ID[u.speciesId]?.lurksDeadEnd || !ends.length) continue;
      const d = ends.splice(Math.floor(Math.random() * ends.length), 1)[0];
      u.moveTo(d.x, d.y);
      u.fromX = d.x;
      u.fromY = d.y;
      u.lurking = true;
    }
  }

  /** ステージ 2 の地形を知らせる（階の始め） */
  announceTerrain(gen) {
    const SC = stageCfg(this.B, this.save.currentRun.stageId);
    const T = gen.boss ? SC.bossMap : gen.terrain && gen.terrain === SC.lastTerrain ? SC.lastFloor : SC.terrains?.[gen.terrain];
    if (!T) return;
    this.emit('log', 'girlNote', { text: `この階は「${T.label}」……${T.desc}` });
  }

  /** 主人公から歩いていちばん遠い、空いた床（見えていてもよい）。無ければ null */
  farthestFreeCell() {
    const w = this.map.w;
    let best = null;
    let bd = -1;
    for (let y = 0; y < this.map.h; y++) {
      for (let x = 0; x < w; x++) {
        const d = this.heroDist?.[y * w + x];
        if (!(d >= 2) || !Number.isFinite(d) || d <= bd) continue;
        if (this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y)) continue;
        best = { x, y };
        bd = d;
      }
    }
    return best;
  }

  // 主人公から見えない、歩いて minDist〜maxDist マスの空いた床をひとつ選ぶ
  hiddenSpawnCell(minDist, maxDist = Infinity) {
    if (!this.heroDist) return null;   // まだ主人公の距離の地図が無い（階の作りはじめ）
    const w = this.map.w;
    const cells = [];
    for (let y = 0; y < this.map.h; y++) {
      for (let x = 0; x < w; x++) {
        const d = this.heroDist[y * w + x];
        if (d < minDist || d > maxDist) continue;
        if (this.map.tileAt(x, y) !== TILE.FLOOR || this.map.isVisible(x, y) || this.unitAt(x, y)) continue;
        cells.push({ x, y });
      }
    }
    return cells.length ? cells[Math.floor(Math.random() * cells.length)] : null;
  }

  enemyCount() {
    return this.units.filter((u) => u.kind === 'enemy').length;
  }

  /** 出会った回数を数える（永続。練習・お試しでは数えない） */
  countSpawnSeen(sp) {
    if (!sp || this.arena || this.save.sandboxBackup) return;
    const p = this.save.persistent;
    p.spawnSeen ??= {};
    p.spawnSeen[sp] = (p.spawnSeen[sp] ?? 0) + 1;
  }

  randomSpecies() {
    const run = this.save.currentRun;
    // 援軍も、設定の出現率（ステージのよく出る子・デバッグのステージごとの頻度を含む）だけで選ぶ
    const picker = speciesPicker(run.floor, this.B, this.castWeights ?? spawnWeightsFor(this.save.persistent, this.B, run.stageId));
    const here = {};
    for (const u of this.units ?? []) if (u.kind === 'enemy' && u.hp > 0) here[u.speciesId] = (here[u.speciesId] ?? 0) + 1;
    let sp = picker.pickVaried(Math.random, here);   // いま階にいる種族は、出にくい
    // 強敵は、浅い階・もう強敵がいる階には、援軍で来ない（選び直す。強敵しか出ない設定なら、そのまま）
    const S = this.strongCfg();
    const strongHere = (this.units ?? []).filter((u) => u.kind === 'enemy' && u.decoyOf == null && ENEMIES_BY_ID[u.speciesId]?.strong).length >= S.maxPerFloor;
    for (let i = 0; i < 12 && ENEMIES_BY_ID[sp]?.strong && ((run.floor ?? 1) < S.minFloor || strongHere); i++) sp = picker.pick(Math.random);
    this.countSpawnSeen(sp);   // 援軍も、出会った回数に数える
    return sp;
  }

  /** 階の敵のうち、強敵を数える：浅い階では出さず、1 階に maxPerFloor 体まで（ほかは、ふつうの子に選び直す） */
  /** 強敵の出かた（ステージで変わる：鏡の迷宮は 1 階から 2 体まで、結界を張る子が必ず） */
  strongCfg() {
    return { ...this.B.strongEnemy, ...(stageCfg(this.B, this.save.currentRun.stageId).strong ?? {}) };
  }

  limitStrongSpawns(spawns, floor) {
    const S = this.strongCfg();
    const weights = this.castWeights ?? spawnWeightsFor(this.save.persistent, this.B, this.save.currentRun.stageId);
    const picker = speciesPicker(floor, this.B, weights);
    let n = 0;
    for (const s of spawns) {
      if (!ENEMIES_BY_ID[s.species]?.strong) continue;
      if (s.comboId || s.role) { n += 1; continue; }   // 特別な階の二人組は、そのまま（数には入れる）
      if (floor >= S.minFloor && n < S.maxPerFloor) { n += 1; continue; }
      for (let i = 0; i < 12; i++) {
        const sp = picker.pick(Math.random);
        if (!ENEMIES_BY_ID[sp]?.strong) { s.species = sp; break; }
      }
    }
    // 必ず出る強敵（鏡の迷宮の、結界を張る子）：まだいなければ、ひとりを入れ替える
    const want = (S.guarantee ?? []).filter((id) => ENEMIES_BY_ID[id] && (weights[id] ?? 1) > 0);
    if (want.length && floor >= S.minFloor && !spawns.some((s) => want.includes(s.species)) && (this.brothelVariant?.vip || Math.random() < (S.guaranteeChance ?? 1))) {   // 貴賓室は、指名ナンバーワンのために必ず
      // 強敵がまだ上限に届いていなければ、ふつうの子と入れ替える。届いていれば、強敵どうしで入れ替える
      const free = (s) => !s.comboId && !s.role;
      const slot = n < S.maxPerFloor
        ? [...spawns].reverse().find((s) => free(s) && !ENEMIES_BY_ID[s.species]?.strong)
        : [...spawns].reverse().find((s) => free(s) && ENEMIES_BY_ID[s.species]?.strong);
      // その中でも、出会いの少ない子ほど選ばれやすい（満遍なく）
      const tot = want.reduce((x, id) => x + (weights[id] ?? 1), 0);
      let roll = Math.random() * tot;
      const pick = want.find((id) => (roll -= (weights[id] ?? 1)) < 0) ?? want[want.length - 1];
      if (slot) slot.species = pick;
      else if (spawns.length && n < S.maxPerFloor) spawns.push({ x: spawns.at(-1).x, y: spawns.at(-1).y, species: pick, extra: true });   // 入れ替えられる子がいない階（道場など）は、ひとり増やす
    }
  }

/**
   * 階の敵の数を budget にそろえる：双子の相方・組み合わせの相方が増えた分だけ、ふつうの子（ひとりで来た子）を帰す。
   * 強敵・双子・相方・特別な階の二人組・相方を連れてきた子は残す。主人公から遠い子から
   */
  trimFloorEnemies(budget, protectRooms = null) {
    const inProtected = (u) => protectRooms && this.map.rooms.some((r, i) => protectRooms.has(i) && u.tx >= r.x && u.tx < r.x + r.w && u.ty >= r.y && u.ty < r.y + r.h);
    const enemies = this.units.filter((u) => u.kind === 'enemy');
    let extra = enemies.length - budget;
    if (extra <= 0) return 0;
    const brought = new Set(enemies.map((u) => u.companionOf).filter((x) => x != null));
    const free = enemies.filter((u) => !ENEMIES_BY_ID[u.speciesId]?.strong && u.twinId == null && u.companionOf == null && !brought.has(u.id) && !u.comboId && !u.dojoRole && !inProtected(u))
      .sort((a, b) => chebyshev(b.tx, b.ty, this.hero.tx, this.hero.ty) - chebyshev(a.tx, a.ty, this.hero.tx, this.hero.ty));
    // 特別な階（道場・組み合わせの試練）で、帰せるふつうの子がいなければ：一緒に来た相方 → 自動で出た双子の相方 の順に帰す
    const far = (a, b) => chebyshev(b.tx, b.ty, this.hero.tx, this.hero.ty) - chebyshev(a.tx, a.ty, this.hero.tx, this.hero.ty);
    const companions = enemies.filter((u) => u.companionOf != null).sort((a, b) => (a.sisterOf != null) - (b.sisterOf != null) || far(a, b));   // 姉妹（双子）は最後まで残す
    const partners = enemies.filter((u) => u.pairSpawned && u.companionOf == null).sort(far);
    let n = 0;
    for (const u of [...free, ...companions, ...partners]) {
      if (extra <= 0) break;
      if (!this.units.includes(u) || inProtected(u)) continue;
      const sib = u.twinId != null ? this.units.find((o) => o.id === u.twinId) : null;
      if (sib) sib.twinId = null;
      this.removeUnit(u);
      extra -= 1;
      n += 1;
    }
    return n;
  }

  // ---- 大娼館（data/brothelFloors.js）----
  /** 扉の札・格子・館の場・お出迎えの列・囚われの客・指名ナンバーワン */
  setupBrothel(gen, V) {
    const G = gen.brothel;
    this.brothel = { ...G, mirrorHits: {} };
    const c = this.combat;
    const S = stageCfg(this.B, this.save.currentRun.stageId);
    const rooms = this.map.rooms;
    const inside = (idx) => {
      const r = rooms[idx];
      return r ? this.units.filter((u) => u.kind === 'enemy' && u.tx >= r.x && u.tx < r.x + r.w && u.ty >= r.y && u.ty < r.y + r.h) : [];
    };
    // 格子見世：扉の代わりに、壊せる格子。中の子は、格子が壊れるまで出てこない
    for (const d of G.doors.filter((x) => x.kind === 'lattice')) {
      c.barriers().push({ x: d.x, y: d.y, turns: 99999, hp: 3, maxHp: 3, owner: null, color: '#ff4f9a', sub: '#ffd6ec', label: '魔力の檻', latticeRoom: d.room });
    }
    for (const [idx, kind] of Object.entries(G.kinds)) {
      if (kind === 'lattice') for (const u of inside(+idx)) { u.caged = true; u.cageRoom = +idx; }
    }
    // 館の場（湯けむり・お香）
    for (const z of G.zones) {
      c.hazards().push({ kind: 'zone', zone: z.zone, cx: z.x, cy: z.y, r: z.r, turns: 99999, follow: false, owner: null,
        color: z.zone === 'wet' ? '#9fe3ff' : '#ff8fc0', sub: '#ffffff', label: z.zone === 'wet' ? '湯けむり' : '魔香', attr: null });
    }
    // お出迎えの列（ロビー）
    for (const g of G.greeters) {
      let sp = null;
      for (let i = 0; i < 12; i++) {
        sp = this.randomSpecies();
        if (!ENEMIES_BY_ID[sp]?.strong) break;
      }
      const e = this.spawnEnemy(sp, g.x, g.y);
      if (e) { e.greeter = true; e.setDir?.(0, 1); }
    }
    // 囚われの客の間：接客中の部屋で、冒険者（NPC）が吸われている。助けると、お礼
    if (V.captives) {
      const busy = Object.entries(G.kinds).filter(([, k]) => k === 'busy').map(([i]) => +i).sort(() => Math.random() - 0.5);
      let n = V.captives[0] + Math.floor(Math.random() * (V.captives[1] - V.captives[0] + 1));
      const used = new Set(this.units.filter((u) => u.kind === 'adventurer').map((u) => u.speciesId));
      for (const idx of busy) {
        if (n <= 0) break;
        const e = inside(idx).find((u) => !u.npcHold);
        if (!e) continue;
        const spot = this.freeNear(e.tx, e.ty);
        if (spot.x === e.tx && spot.y === e.ty) continue;
        const pool = ADVENTURERS.filter((a) => !used.has(a.id));
        const def = pickAdventurer(pool, this.B);
        if (!def) break;
        used.add(def.id);
        const a = this.spawnAdventurer(def, spot.x, spot.y);
        c.adventurerBind(e, a, { force: true });   // はじめから捕まっている
        n -= 1;
      }
    }
    // 貴賓室：結界を張る強敵が「指名ナンバーワン」（エリート）
    if (V.vip) {
      const want = S.strong?.guarantee ?? [];
      const e = this.units.find((u) => u.kind === 'enemy' && u.decoyOf == null && want.includes(u.speciesId));
      if (e) {
        c.makeElite(e);
        e.name = `指名No.1・${e.name}`;
        e.vip = true;
      }
    }
    c.emit('log', 'brothelFloor', { name: V.name, desc: V.desc });
  }

  /** 大娼館：鏡張りの壁か（大きな姿見も） */
  isMirrorPane(x, y) {
    return Boolean(this.brothel && this.map && !this.base && this.map.tileAt(x, y) === TILE.WALL && this.map.decoAt(x, y) === DECO.MIRROR);
  }

  /** 鏡張りの壁に体当たり：1 回目はひび、2 回目で割れて曇る（技が跳ね返らなくなり、映った結界も消える）。弁償代を払う（ターンを使う） */
  smashMirror(x, y) {
    const S = stageCfg(this.B, this.save.currentRun.stageId);
    const c = this.combat;
    const map = this.map;
    const k = y * map.w + x;
    const gm = this.brothel.grandMirror;
    const grand = Boolean(gm && gm.x === x && gm.y === y);
    const floor = this.save.currentRun.floor ?? 1;
    const fee = Math.round((grand ? S.grandMirrorFee : S.mirrorFee) * floor);
    if (this.travel) this.stopTravel('鏡');
    this.beginTurn();
    const hits = (this.brothel.mirrorHits[k] = (this.brothel.mirrorHits[k] ?? 0) + 1);
    const p = c.body({ tx: x, ty: y });
    c.emit('anim', { unit: this.hero, tag: 'attack_side' });
    c.emit('se', { id: 'thud', tx: x, ty: y });
    if (hits < (S.mirrorHits ?? 2)) {
      c.fx({ type: 'impact', x: p.x, y: p.y - 20, size: 40, color: '#e8e0ff' });
      c.fx({ type: 'callout', x: p.x, y: p.y - 80, text: `ピシッ……（もう一度で割れる・弁償 ${fee}G）`, color: '#e8e0ff', size: 20 });
      c.emit('log', 'mirrorCracked', { fee });
    } else {
      if (grand) {
        for (let i = 0; i < map.deco.length; i++) if (map.deco[i] === DECO.MIRROR) map.deco[i] = DECO.NONE;
        map.tiles[k] = TILE.FLOOR;   // 大きな姿見は、割れると通れる
        this.brothel.grandMirror = null;
        c.exp.barriers = c.barriers().filter((b) => b.mirrorKey == null);
      } else {
        map.deco[k] = DECO.NONE;
        c.exp.barriers = c.barriers().filter((b) => b.mirrorKey !== k);
      }
      map.computeEdges();
      const run = this.save.currentRun;
      const paid = Math.min(run.gold ?? 0, fee);
      run.gold = (run.gold ?? 0) - paid;
      const short = fee - paid;
      const hb = c.body(this.hero);
      if (paid > 0) c.fx({ type: 'damage', delay: 0.3, x: hb.x, y: c.head(this.hero).y - 50, text: `弁償 -${paid}G`, style: 'mp' });
      if (short > 0) {
        const mp = Math.min(c.mpRoom(), short * 2);
        c.hs.mp -= mp;
        c.fx({ type: 'callout', delay: 0.4, x: hb.x, y: c.head(this.hero).y - 90, text: `お金が足りない……体で払う（我慢 -${mp}）`, color: '#ff7ac8', size: 20 });
      }
      c.fx({ type: 'impact', x: p.x, y: p.y - 20, size: 60, color: '#e8e0ff' });
      c.fx({ type: 'burst', x: p.x, y: p.y - 30, shapes: ['star', 'dot', 'heartLine'], colors: ['#ffffff', '#c9b8ff', '#ffd6ec'], count: grand ? 40 : 24, speed: [100, 280], size: [3, 8], life: 0.8, gravity: 260 });
      c.fx({ type: 'callout', x: p.x, y: p.y - 80, text: grand ? 'パリーン！ ……この階の魔鏡が、ぜんぶ曇った' : 'パリーン！ 魔鏡が曇った', color: '#e8e0ff', size: 22 });
      c.emit('log', grand ? 'grandMirrorBroken' : 'mirrorBroken', { fee: paid, short });
    }
    c.actedThisTurn = true;
    this.endHeroAction(null);
    return true;
  }

  doorAt(x, y) {
    return this.brothel?.doors.find((d) => d.x === x && d.y === y) ?? null;
  }

  /** 個室の扉を開ける（主人公が入った・敵が通った）。札に書いてあったとおりのことが起きる */
  openRoomDoor(x, y, byHero = false) {
    const d = this.doorAt(x, y);
    if (!d || d.opened || d.kind === 'lattice') return false;
    this.combat.emit('se', { id: 'doorCreak', tx: x, ty: y, gain: 0.8 });   // 2026-12-11：SE（前は無音）
    for (const o of this.brothel.doors) {
      if (o.room !== d.room || o.kind === 'lattice') continue;
      o.opened = true;
      this.map.deco[o.y * this.map.w + o.x] = DECO.NONE;
    }
    if (!byHero) return true;
    const r = this.map.rooms[d.room];
    const inside = r ? this.units.filter((u) => u.kind === 'enemy' && u.tx >= r.x && u.tx < r.x + r.w && u.ty >= r.y && u.ty < r.y + r.h) : [];
    const c = this.combat;
    const hb = c.body(this.hero);
    const hy = c.head(this.hero).y;
    const S = stageCfg(this.B, this.save.currentRun.stageId);
    if (d.kind === 'vacant' || !inside.length) {
      c.fx({ type: 'callout', x: hb.x, y: hy - 60, text: '空き部屋', color: '#bcd6ff', size: 20 });
      c.emit('log', 'doorVacant', {});
      return true;
    }
    for (const u of inside) u.lured = true;
    if (d.kind === 'nominate') {
      // 指名待ち：手招きに乗ってしまった。見とれて動けず、経験値も濃くなる（得るものは無い）
      c.handleEvents(c.conditions.addStatus('charmed', 1), inside[0], null);
      c.addDensity?.(S.nominateDensity ?? 30);
      c.fx({ type: 'wash', color: '#ff4f9a', alpha: 0.25, mode: 'full', life: 1.0 });
      c.fx({ type: 'callout', x: hb.x, y: hy - 60, text: 'お待ちかねだった……♡', color: '#ff4f9a', size: 24, wobble: 0.1 });
      c.later(0.3, () => c.speak(inside[0], pickLine(['いらっしゃいませ♡ ご指名、ありがとうございます', '来てくれると思ってた♡ さ、となりにどうぞ', 'ご指名ありがとう。今夜は、帰さないからね？', '扉、自分で開けちゃったね♡ いらっしゃいませ', 'お待ちしてました。……ずっと、手招きしてたんだよ？'])));
      c.emit('log', 'doorNominate', { name: inside[0].name });
    } else {
      c.fx({ type: 'callout', x: hb.x, y: hy - 60, text: 'お邪魔虫……！', color: '#ff9fd0', size: 22 });
      c.later(0.3, () => c.speak(inside[0], pickLine(['あら……のぞき見？ いけないお客さん♡', 'こら、順番は守らなきゃ。……でも、気になる？', 'のぞきに来たの？ 次は、あなたの番にしてあげる', 'ふふ、見ちゃった？ 内緒にしてあげるね♡', 'いま取りこみ中……あとで、ちゃんと相手してあげる'])));
      c.emit('log', 'doorBusy', { name: inside[0].name });
    }
    return true;
  }

  /** 呼び鈴：近くの子が集まってくる。代わりに、ボーイさんのお世話（MP 回復・チップ・階段の場所） */
  ringBell(x, y) {
    const b = this.brothel?.bells.find((o) => o.x === x && o.y === y && !o.used);
    if (!b) return false;
    b.used = true;
    const S = stageCfg(this.B, this.save.currentRun.stageId).bell ?? { noise: 10, mpHeal: 0.15, tip: 20 };
    const V = this.brothelVariant ?? {};
    const c = this.combat;
    let heard = 0;
    for (const u of this.units) {
      if (u.kind !== 'enemy' || u.caged || chebyshev(u.tx, u.ty, x, y) > S.noise) continue;
      if (!u.lured) heard += 1;
      u.lured = true;
    }
    const hs = c.hs;
    const mp = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * S.mpHeal));
    hs.mp += mp;
    const floor = this.save.currentRun.floor ?? 1;
    const tip = Math.round(S.tip * floor * (V.bellTipMul ?? 1));
    const hb = c.body(this.hero);
    c.eco.gainGold(tip, hb.x, c.head(this.hero).y - 40);
    // 階段の場所を教えてもらう
    for (let i = 0; i < this.map.tiles.length; i++) if (this.map.tiles[i] === TILE.STAIRS) this.map.explored[i] = 1;
    this.stairsRevealed = true;
    c.emit('se', { id: 'holyChime', tx: x, ty: y });
    c.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 120, color: '#ffd36b', width: 5, alpha: 0.8, life: 0.9 });
    if (mp > 0) c.fx({ type: 'damage', delay: 0.2, x: hb.x, y: c.head(this.hero).y - 20, text: `我慢 +${mp}`, style: 'heal' });
    c.fx({ type: 'callout', x: hb.x, y: c.head(this.hero).y - 80, text: `チリーン♪ 召使いの小悪魔がお世話（${heard} 人が気づいた）`, color: '#ffd36b', size: 20, life: 1.8 });
    c.emit('log', 'bellRung', { count: heard, mp, gold: tip });
    return true;
  }

  /** 格子が壊れた：中の子が出てくる */
  onLatticeBroken(room) {
    for (const u of this.units) {
      if (u.kind !== 'enemy' || u.cageRoom !== room || !u.caged) continue;
      u.caged = false;
      u.lured = true;
      this.combat.speak(u, pickLine(['やっと、出られた……♡ 待ってたのよ？', '開けてくれたの？ ありがと。お礼、たっぷりしなきゃね', 'ずっと格子ごしに見てたの。……やっと、さわれる', '自分で檻を壊しちゃうなんて、やさしいんだ♡', 'ふふ、出してくれたってことは……そういうこと、だよね？']));
    }
  }

  /** 主人公の番の終わり：扉の上に立った子は、扉を開ける */
  tickBrothel() {
    if (!this.brothel) return;
    for (const u of this.units) if (u.kind === 'enemy') this.openRoomDoor(u.tx, u.ty, false);
  }

  // ---- 繁華街（ステージ3。2026-11-28 作り直し：docs/stage3/district.md）----
  // 街区（噴水の広場・地下のクラブ・雨の裏通り・酒場・スラム街）と、出口の条件（夜を待つ・鍵を持つ子・遠くの灯り）。
  //   どの階も night.turns ターンで夜になる（敵が強くなる）。街区のしくみ・賭けのイベントは battle/combatDistrict.js

  /** 札の街区ごとに、出口の条件をくじで（繁華街でなければ null） */
  exitOptions(terrains) {
    const SC = stageCfg(this.B, this.save.currentRun.stageId);
    if (!SC?.exits || !terrains?.length) return null;
    return Object.fromEntries(terrains.map((t) => [t, pickTerrain(SC.exits, Math.random)]));
  }

  setupDistrict(gen) {
    const SC = stageCfg(this.B, this.save.currentRun.stageId);
    this.district = null;
    if (!SC.night || this.map.dcfg?.layout !== 'district') return;
    const run = this.save.currentRun;
    const casino = gen.terrain === 'casino';
    const exit = casino ? 'lamp' : SC.exits?.[run.nextExit] ? run.nextExit : pickTerrain(SC.exits ?? { night: {} }, Math.random) ?? 'night';
    run.nextExit = null;
    const s = gen.stairs;
    this.night = { turns: 0, at: SC.exits?.[exit]?.nightTurns ?? SC.night.turns, fallen: false, stairs: { x: s.x, y: s.y }, exit };
    this.district = { terrain: gen.terrain, exit, info: gen.district ?? {}, gambles: [], open: exit === 'lamp' };
    if (exit === 'lamp') this.map.explored[s.y * this.map.w + s.x] = 1;   // 遠くの灯り：出口は、はじめから見えている
    else this.map.tiles[s.y * this.map.w + s.x] = TILE.FLOOR;   // 夜（または鍵）までは、ただの道
    if (exit === 'key') {
      // 鍵を持つ子：出口に近いほうの半分から、くじで 1 人（ボス・ユニーク・エリートは持たない）
      const toExit = bfsDistances(this.map.w, this.map.h, (x, y) => this.map.isWalkable(x, y) || (x === s.x && y === s.y), s.x, s.y);
      const dist = toExit.map((v) => (v < 0 ? 9999 : -v));
      const all = this.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.boss);
      const plain = all.filter((u) => !u.unique && !u.elite);
      const cand = (plain.length ? plain : all).sort((p, q) => (dist[q.ty * this.map.w + q.tx] ?? 0) - (dist[p.ty * this.map.w + p.tx] ?? 0));
      const u = cand[Math.floor(Math.random() * Math.max(1, Math.ceil(cand.length / 2)))];
      if (u) {
        u.keyHolder = true;
        u.eventMark = { text: '🔑 出口の鍵を持っている', color: '#ffd36b' };
      } else this.revealDistrictExit(null);
    }
    this.combat.districtSetup?.(gen);   // 街区のしくみ・賭けのイベント（combatDistrict.js）
    const X = SC.exits?.[exit];
    if (X) this.emit('log', 'girlNote', { text: `出口：${X.icon} ${X.label}……${X.desc}` });
  }

  /** 繁華街の出口を開ける（鍵を手に入れた・鍵の子がいなくなった）。by：鍵を持っていた子 */
  revealDistrictExit(by) {
    const d = this.district;
    if (!d || d.open || !this.night) return;
    d.open = true;
    const { x, y } = this.night.stairs;
    this.map.tiles[y * this.map.w + x] = TILE.STAIRS;
    this.map.explored[y * this.map.w + x] = 1;
    this.emit('districtExit', { x, y, by: by?.name ?? null });
    if (this.hero) this.refresh();
  }

  /** スラム街のがれきの壁か */
  isRubble(x, y) {
    return Boolean(this.district && this.map && this.map.tileAt(x, y) === TILE.WALL && this.map.decoAt(x, y) === DECO.RUBBLE);
  }

  /** がれきの壁を叩く：hits 回で崩れて通れる。音で、まわりの子が気づく（ターンを使う） */
  smashRubble(x, y) {
    const R = stageCfg(this.B, this.save.currentRun.stageId).terrains?.slum?.rubble ?? { hits: 2, noise: 9 };
    const c = this.combat;
    const map = this.map;
    const k = y * map.w + x;
    if (this.travel) this.stopTravel('がれき');
    this.beginTurn();
    this.district.rubbleHits ??= {};
    const hits = (this.district.rubbleHits[k] = (this.district.rubbleHits[k] ?? 0) + 1);
    const p = c.body({ tx: x, ty: y });
    c.emit('anim', { unit: this.hero, tag: 'attack_side' });
    c.emit('se', { id: 'thud', tx: x, ty: y });
    if (hits < R.hits) {
      c.fx({ type: 'impact', x: p.x, y: p.y - 20, size: 40, color: '#c8a27a' });
      c.fx({ type: 'callout', x: p.x, y: p.y - 80, text: 'ガラッ……（もう一度で崩れる）', color: '#e8d2b0', size: 20 });
    } else {
      map.tiles[k] = TILE.FLOOR;
      map.deco[k] = DECO.DEBRIS;
      map.computeEdges();
      c.fx({ type: 'impact', x: p.x, y: p.y - 20, size: 60, color: '#c8a27a' });
      c.fx({ type: 'burst', x: p.x, y: p.y - 24, shapes: ['dot', 'star'], colors: ['#c8a27a', '#8a6a4a', '#ffd6ec'], count: 22, speed: [80, 240], size: [3, 7], life: 0.8, gravity: 300 });
      const n = c.districtNoise?.(x, y, R.noise) ?? 0;
      c.fx({ type: 'callout', x: p.x, y: p.y - 80, text: n ? `ガラガラッ……近道ができた（音で ${n} 人が気づいた）` : 'ガラガラッ……近道ができた', color: '#e8d2b0', size: 20 });
      this.emit('log', 'girlNote', { text: `がれきの壁を崩して、近道を作った${n ? `……崩れる音で、${n} 人が気づいた` : ''}` });
    }
    c.actedThisTurn = true;
    this.endHeroAction(null);
    return true;
  }

  /** 夜まであと何ターンか（繁華街でなければ null。もう夜なら 0） */
  nightLeft() {
    if (!this.night) return null;
    return this.night.fallen ? 0 : Math.max(0, this.night.at - this.night.turns);
  }

  tickNight() {
    const n = this.night;
    if (!n || n.fallen) return;
    n.turns += 1;
    if (n.turns < n.at) return;
    const SC = stageCfg(this.B, this.save.currentRun.stageId);
    if (!SC.night) { this.night = null; return; }   // 冒険が終わって、別のステージに戻った
    n.fallen = true;
    const { x, y } = n.stairs;
    const exit = n.exit ?? 'night';
    if (exit === 'night') {
      this.map.tiles[y * this.map.w + x] = TILE.STAIRS;
      this.map.explored[y * this.map.w + x] = 1;
      if (this.district) this.district.open = true;
    }
    // 鍵を持つ子：夜になると、自分から来る
    if (exit === 'key') for (const u of this.units) if (u.keyHolder) u.lured = true;
    // 夜は、街の子たちが元気になる
    for (const u of this.units) if (u.kind === 'enemy') u.level += SC.night.levelAdd;
    this.emit('nightFall', { x, y, levelAdd: SC.night.levelAdd, exit });
    this.refresh();
  }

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
          e.lured = true;
          spawned.push(e);
        }
      }
      this.adventurersWithCrowd(spawned);   // 冒険者も、いっしょに待ち伏せに巻き込まれている
      this.emit('ambush', { hall, enemies: spawned, mpGain: gain });
    }
  }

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
      e.lured = true;
      spawned.push(e);
    }
    this.adventurersWithCrowd(spawned);
    if (spawned.length) this.emit('grassAmbush', { enemies: spawned });
    return spawned;
  }

  // 同じ階に長くいると、次の階段の場所が分かる（ミニマップに出す）
  checkRevealStairs() {
    // レアスキル「道しるべ」：階に入ってすぐ分かる
    if (rareOn(this.save, 'rareGuide') && !this.stairsRevealed && !this.arena) { this.revealStairs('guide'); return; }
    // 勇者のスキルウェブ「階段の気配」：段ごとに早く分かる
    const n = Math.max(20, Math.round((stageCfg(this.B, this.save.currentRun.stageId)?.revealStairsTurns ?? this.B.explore.revealStairsTurns * this.pressureMul())) - (this.B.explore.stairSensePer ?? 0) * (this.save.persistent.baseUpgrades?.stairSense ?? 0));
    if ((this.stairsForgetUntil ?? 0) > this.floorTurns()) return;   // 香りで、階段の場所を忘れた（2026-12-05。combatTease.forgetHit）
    if (this.stairsRevealed || this.arena || !n || this.floorTurns() < n) return;
    this.revealStairs(n);
  }

  /** 階段の場所を、ミニマップに出す（turns：何ターンいたか。null なら呪いの首輪） */
  revealStairs(turns) {
    if (this.stairsRevealed) return;
    this.stairsRevealed = true;
    const m = this.map;
    for (let i = 0; i < m.tiles.length; i++) if (m.tiles[i] === TILE.STAIRS) m.explored[i] = 1;
    this.combat.emit('log', turns === null ? 'stairsCollar' : turns === 'guide' ? 'stairsGuide' : 'stairsRevealed', { turns });
    this.combat.emit('se', { id: 'holyChime', gain: 0.5 });
  }

  /** 長居のターンの倍率（地形ごと。森は道が入り組んで時間がかかるので、緩い） */
  pressureMul() {
    const t = this.map?.terrain;
    const S = stageCfg(this.B, this.save.currentRun.stageId);
    return ((t && S?.terrains?.[t]?.pressureMul) || 1) * (S?.pressureMul ?? 1);   // ステージ全体（2026-12-04：屋敷は広いので、長居の締めつけが遅い）
  }

  /** この階に来てから何ターンか */
  floorTurns() {
    return this.turnCount - (this.floorStartTurn ?? 0);
  }

  // 長居すると：warnTurn で知らせる → surgeTurn から敵がよく湧く → bigTurn で大物が階段から追ってくる
  checkFloorPressure() {
    if (this.arena) return;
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
  }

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
    e.lured = true;
    this.combat.makeElite(e);
    this.adventurersWithCrowd([e]);
    this.emit('bigPursuer', { enemy: e });
    this.combat.emit('log', 'bigPursuer', { name: e.name });
    return e;
  }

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
      this.save.currentRun.pursuer = { ...this.fledPursuer, drained: Math.max(P.minDrain ?? 0, this.fledPursuer.drained ?? 0) };
      this.fledPursuer = null;
      return;
    }
    const run = this.save.currentRun;
    run.pursuer = best && (best.d >= P.minDrain || always)
      ? { speciesId: best.u.speciesId, level: best.u.level, name: best.u.name, drained: Math.round(best.d), elite: best.u.elite ? [...(best.u.elite.traits ?? [best.u.elite.trait])] : null }
      : null;
  }

  /** 階の始まり：追ってくる子を待たせる（delayTurns ターン後に、来た階段から） */
  preparePursuer() {
    const run = this.save.currentRun;
    const p = run.pursuer;
    run.pursuer = null;
    this.pendingPursuer = null;
    if (!p || !ENEMIES_BY_ID[p.speciesId]) return;
    const P = this.B.pursuer;
    const delay = relicEff(this.save).pursuerAlways ? P.collarDelay : P.delayTurns;
    this.pendingPursuer = { ...p, at: this.turnCount + delay };
  }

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
  }

  // ---- 捧げの泉（2026-12-01。battle/combatFountain.js）：女の子に捧げるための泉。主人公には損しかない ----
  placeFountain(gen) {
    const C = this.B.fountain;
    const bm = gen.relief?.basement;   // 地下室（2026-12-02）：あれば、必ずそのまん中に
    if (C && bm) {
      this.combat.emit('log', 'girlNote', { text: bm.note ?? 'この階には地下室がある……細い階段の下から、捧げの泉の水音と、牢の鎖の音が聞こえる' });   // 地下の種類ごと（2026-12-18）
      return { x: bm.cx, y: bm.cy, offered: 0, basement: true };
    }
    if (!C || Math.random() >= (C.chance ?? 0)) return null;
    const st = this.map.stairs;
    const rooms = (gen.rooms ?? []).filter((r) => r.w >= 3 && r.h >= 3 && !r.noFixture && !(gen.start.x >= r.x && gen.start.x < r.x + r.w && gen.start.y >= r.y && gen.start.y < r.y + r.h));
    for (const r of rooms.sort(() => Math.random() - 0.5)) {
      const x = r.x + Math.floor(r.w / 2);
      const y = r.y + Math.floor(r.h / 2);
      if (this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y) || this.specialTiles.some((t) => t.x === x && t.y === y)) continue;
      if (this.pickups?.some((p) => p.x === x && p.y === y) || (st && Math.max(Math.abs(st.x - x), Math.abs(st.y - y)) <= 1)) continue;
      const m = this.merchant;   // 2026-12-01：行商ちゃんの店と重ならない（2 マスあける）
      if (m && Math.max(Math.abs(m.tx - x), Math.abs(m.ty - y)) <= 2) continue;
      if (this.sealsFloor(x, y)) continue;   // 2026-12-19：奥の床を閉じこめる所には、置かない
      return { x, y, offered: 0 };
    }
    return null;
  }

  // ---- 部位の祭壇（2026-12-03。battle/combatPartAltar.js）：おっぱい・足・お尻・唇・おてて。その階の子の部位から選ぶ ----
  placePartAltars(gen) {
    const C = this.B.partAltar;
    if (!C || Math.random() >= (C.chance ?? 0)) return [];
    // その階の子の部位の数（多い部位ほど選ばれやすい）
    const cnt = new Map();
    for (const u of this.units) if (u.kind === 'enemy' && !u.decoyOf) for (const a of charmAttrsOf(u.speciesId)) if (ALTAR_ATTRS.includes(a)) cnt.set(a, (cnt.get(a) ?? 0) + 1);
    const n = 1 + Math.floor(Math.random() * (C.max ?? 1));
    const kinds = [];
    while (kinds.length < n) {
      const pool = ALTAR_ATTRS.filter((a) => !kinds.includes(a)).map((a) => [a, (cnt.get(a) ?? 0) + 0.3]);
      if (!pool.length) break;
      let r = Math.random() * pool.reduce((s, [, w]) => s + w, 0);
      kinds.push((pool.find(([, w]) => (r -= w) < 0) ?? pool[0])[0]);
    }
    const inStart = (r) => gen.start.x >= r.x && gen.start.x < r.x + r.w && gen.start.y >= r.y && gen.start.y < r.y + r.h;
    const rooms = (gen.rooms ?? []).filter((r) => r.w >= 4 && r.h >= 4 && !r.noFixture && !inStart(r));
    const st = this.map.stairs;
    const out = [];
    const ok = (x, y) => {
      if (this.map.tileAt(x, y) !== TILE.FLOOR || !this.walk(x, y) || this.unitAt(x, y)) return false;
      if (this.map.deco?.[y * this.map.w + x] === DECO.STEPS) return false;
      if (this.specialTiles.some((t) => t.x === x && t.y === y) || this.pickups?.some((p) => p.x === x && p.y === y)) return false;
      if (st && Math.max(Math.abs(st.x - x), Math.abs(st.y - y)) <= 1) return false;
      const far = (o, d) => !o || Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) > d;
      if (!far(this.fountain, 2) || !far(this.merchant && { x: this.merchant.tx, y: this.merchant.ty }, 2)) return false;
      return out.every((a) => far(a, 6));
    };
    for (const r of rooms.sort(() => Math.random() - 0.5)) {
      if (out.length >= kinds.length) break;
      const cands = [];
      for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (ok(x, y)) cands.push({ x, y, d: Math.abs(x - (r.x + r.w / 2)) + Math.abs(y - (r.y + r.h / 2)) });
      const c = cands.sort((a, b) => a.d - b.d)[0];
      if (c) out.push({ x: c.x, y: c.y, attr: kinds[out.length], offered: 0 });
    }
    if (out.length) this.combat.emit('log', 'girlNote', { text: `この階には、${out.map((a) => this.combat.altarLook?.(a.attr)?.label ?? a.attr).join('と')}がある……その部位の子に、運ばれるかもしれない` });
    return out;
  }

  // ---- 口づけの像（2026-12-01。battle/combatTrapHarvest.js）：部屋に立つ像。まっすぐ並ぶと投げキッス。まわりの子の技が強い ----
  placeKissStatues(gen) {
    const S = this.B.trapHarvest?.statue;
    if (!S || Math.random() >= (S.chance ?? 0)) return [];
    const n = 1 + Math.floor(Math.random() * (S.max ?? 1));
    const rooms = (gen.rooms ?? []).filter((r) => r.w >= 4 && r.h >= 4 && !r.noFixture && !(gen.start.x >= r.x && gen.start.x < r.x + r.w && gen.start.y >= r.y && gen.start.y < r.y + r.h));
    const st = this.map.stairs;
    const out = [];
    for (const r of rooms.sort(() => Math.random() - 0.5)) {
      if (out.length >= n) break;
      const x = r.x + 1 + Math.floor(Math.random() * (r.w - 2));
      const y = r.y + 1 + Math.floor(Math.random() * (r.h - 2));
      if (this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y) || this.specialTiles.some((t) => t.x === x && t.y === y)) continue;
      if (this.pickups?.some((p) => p.x === x && p.y === y) || (st && Math.max(Math.abs(st.x - x), Math.abs(st.y - y)) <= 1)) continue;
      if (this.fountain && this.fountain.x === x && this.fountain.y === y) continue;
      if (this.sealsFloor(x, y)) continue;   // 2026-12-19：奥の床を閉じこめる所には、立てない
      const u = this.spawn({ kind: 'prop', speciesId: 'kissStatue', name: '口づけの像', spriteId: null, color: '#ff4f7a' }, x, y);
      u.prop = { kind: 'kissStatue', kissStatue: true, hp: S.hp ?? 3, t: Math.random() * (S.every ?? 2.4), aim: null };
      out.push(u);
    }
    return out;
  }

  /** 置き物（部位の祭壇・捧げの泉・置き物・行商ちゃん）のマスか、置き物を置かない部屋（noFixture）の中か。床の罠を置かない所（2026-12-22：あとから置く罠も、ここで避ける） */
  fixtureAt(x, y) {
    if ((this.partAltars ?? []).some((a) => a.x === x && a.y === y)) return true;
    if (this.fountain && this.fountain.x === x && this.fountain.y === y) return true;
    if (this.units.some((u) => (u.kind === 'prop' || u.kind === 'npc') && u.tx === x && u.ty === y)) return true;
    return (this.bareRooms ?? []).some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  }

  // ---- 祭壇：調べる（上に乗る）と、その階の全域が見える ----
  placeAltar(gen) {
    if (Math.random() >= (this.B.altar?.chance ?? 0)) return null;
    const rooms = (gen.rooms ?? []).filter((r) => !r.noFixture && !(gen.start.x >= r.x && gen.start.x < r.x + r.w && gen.start.y >= r.y && gen.start.y < r.y + r.h));
    for (const r of rooms.sort(() => Math.random() - 0.5)) {
      const x = r.x + Math.floor(r.w / 2);
      const y = r.y + 1 + Math.floor(Math.random() * Math.max(1, r.h - 2));
      if (this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y) || this.specialTiles.some((t) => t.x === x && t.y === y)) continue;
      if (this.pickups?.some((p) => p.x === x && p.y === y)) continue;
      const tile = { x, y, kind: 'altar' };
      this.specialTiles.push(tile);
      return tile;
    }
    return null;
  }

  /** 祭壇に触れた：その階の床・壁・階段がすべて地図に出る */
  revealWholeMap() {
    const m = this.map;
    for (let i = 0; i < m.tiles.length; i++) if (m.tiles[i] !== TILE.WALL || this.nearFloor(i)) m.explored[i] = 1;
    this.stairsRevealed = true;
  }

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

  // 時間がたつと、見えない所から敵が増える
  tickReinforce() {
    if (this.arena) return;
    if (this.waveQueue?.length && !this.floorSurged) return;   // 段階的に出す子が待っているあいだは、援軍は来ない（floorWaves.js。長居して敵がよく湧きはじめたら、別に来る）
    const R = this.dcfg.reinforce;
    this.reinforceTurns += 1;
    // 繁華街の夜は、援軍が早い
    let every = this.night?.fallen ? stageCfg(this.B, this.save.currentRun.stageId).night?.reinforceEvery ?? R.everyTurns : R.everyTurns;
    if (this.floorDetour === 'quiet') every = Math.round(every * this.B.detour.quiet.reinforceMul);   // 静かな回廊
    const F = this.B.floorPressure;
    const surge = this.floorTurns() >= F.surgeTurn * this.pressureMul();
    every = Math.max(1, Math.round(every * (surge ? F.surgeMul : F.calmMul) * relicEff(this.save).spawnMul));   // 長居するまでは抑える・長居すると早い
    const cap = R.maxEnemies + (surge ? F.surgeMaxAdd : 0);
    if (this.reinforceTurns < every || this.enemyCount() >= cap) return;
    this.reinforceTurns = 0;
    const cell = this.hiddenSpawnCell(R.minPathDist);
    const species = this.randomSpecies();
    if (!cell || !species) return;
    const e = this.spawnEnemy(species, cell.x, cell.y);
    this.combat.rollReinforceElite(e);   // まれに、エリート個体
    this.emit('reinforce');
  }

  // 拘束されたとき：声を聞きつけた敵が、見えない所から近づいてくる
  callToBind() {
    const C = this.dcfg.bindCall;
    if (this.arena || this.base) return;
    // めったに来ない：chance のときだけ。来たら cooldownTurns は来ない
    if (this.turnCount < (this.bindCallReadyTurn ?? 0) || Math.random() >= (C.chance ?? 1)) return;
    this.bindCallReadyTurn = this.turnCount + (C.cooldownTurns ?? 0);
    const n = C.min + Math.floor(Math.random() * (C.max - C.min + 1));
    let came = 0;
    const crowd = [];
    for (let i = 0; i < n && this.enemyCount() < this.dcfg.reinforce.maxEnemies; i++) {
      const cell = this.hiddenSpawnCell(C.minPathDist, C.maxPathDist);
      const species = this.randomSpecies();
      if (!cell || !species) break;
      const e = this.spawnEnemy(species, cell.x, cell.y);
      if (e) {
        e.lured = true;
        came += 1;
        crowd.push(e);
        this.combat.rollReinforceElite(e);
      }
    }
    this.adventurersWithCrowd(crowd);
    if (came > 0) this.emit('lured', { count: came });
  }

  // エリートの呼び声：見えない所から、仲間が駆けつける（主人公の居場所を知っている）
  eliteCall(caller, [min, max]) {
    const C = this.dcfg.bindCall;
    const n = min + Math.floor(Math.random() * (max - min + 1));
    const crowd = [];
    for (let i = 0; i < n && this.enemyCount() < this.dcfg.reinforce.maxEnemies; i++) {
      const cell = this.hiddenSpawnCell(C.minPathDist, C.maxPathDist);
      const species = this.randomSpecies();
      if (!cell || !species) break;
      const e = this.spawnEnemy(species, cell.x, cell.y);
      if (e) { e.lured = true; crowd.push(e); }
    }
    this.adventurersWithCrowd(crowd);
    if (crowd.length) this.emit('lured', { count: crowd.length });
    return crowd.length;
  }

  spawn(opts, tx, ty) {
    const unit = new Unit({ id: this.nextUnitId++, ...opts, tx, ty });
    this.units.push(unit);
    return unit;
  }

  removeUnit(unit) {
    this.units = this.units.filter((u) => u !== unit);
    if (unit.keyHolder) this.revealDistrictExit(unit);   // 繁華街：鍵を持っていた子がいなくなった（倒れた・去った）
    // 模擬戦で敵を全員倒したら、回想を終える
    if (this.arena && !this.arena.fxLab && unit.kind === 'enemy' && this.enemyCount() === 0) this.emit('arenaExit', { reason: 'clear' });   // 技の回想は、倒しても終わらない（2026-12-18）
  }

  /**
   * そのマスをふさぐと、歩ける床のどこかが、閉じこめられるか（2026-12-19）。
   *   行商ちゃん・捧げの泉・口づけの像を置く前に確かめる（せまい部室や、机のあいだに置かれて、奥の床に入れなくなることがあった）。
   *   いまある置き物（行商ちゃん・像・泉）も、ふさぎとして数える。高さは見ない（つながっていない、と出たら置かないだけなので、きびしめでよい）
   */
  sealsFloor(x, y) {
    const m = this.map;
    const W = m.w;
    const H = m.h;
    const block = new Set([y * W + x]);
    for (const u of this.units) if (u.kind === 'prop' || u.kind === 'npc') block.add(u.ty * W + u.tx);
    if (this.fountain) block.add(this.fountain.y * W + this.fountain.x);
    // ふさぐマスのまわりの床から広げて、まわりの床ぜんぶに届けば、閉じこめていない
    const around = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([ax, ay]) => m.isWalkable(ax, ay) && !block.has(ay * W + ax));
    if (around.length <= 1) return false;
    const seen = new Uint8Array(W * H);
    const q = [around[0][1] * W + around[0][0]];
    seen[q[0]] = 1;
    while (q.length) {
      const i = q.pop();
      const cx = i % W;
      const cy = (i - cx) / W;
      for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (seen[j] || block.has(j) || !m.isWalkable(nx, ny)) continue;
        seen[j] = 1;
        q.push(j);
      }
    }
    return around.some(([ax, ay]) => !seen[ay * W + ax]);
  }

  unitAt(x, y) {
    return this.units.find((u) => u.tx === x && u.ty === y) ?? null;
  }

  freeNear(x, y) {
    // 2026-12-12：高さのある階では、(x, y) と高さの上で触れ合えるマスを先に（高台の上と下に、すぐ隣のつもりで置かない）
    const passes = hasLevels(this.map) ? [true, false] : [false];
    for (const same of passes) {
      for (let r = 1; r <= 3; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (this.map.tileAt(nx, ny) === TILE.FLOOR && !this.unitAt(nx, ny) && (!same || reachOk(this.map, x, y, nx, ny))) return { x: nx, y: ny };
          }
        }
      }
    }
    return { x, y };
  }

  // 主人公が動いたあとに呼ぶ。視界・歩数地図・階段の判定・図鑑への登録を更新する
  refresh() {
    const h = this.hero;
    const p = this.save.persistent;
    this.map.blindR = (this.blindLeft ?? 0) > 0 ? this.B.elite.traits.blindfold.radius : null;   // 目隠しの手
    this.map.updateVisibility(h.tx, h.ty, this.B);
    this.hiddenTiles = [];
    this.applyHiding();   // 隠れんぼ：離れている子は見えない
    this.heroDist = bfsDistances(this.map.w, this.map.h, this.walk, h.tx, h.ty);

    for (const u of this.units) {
      if (u.kind === 'enemy' && !u.encountered && this.map.isVisible(u.tx, u.ty)) {
        u.encountered = true;
        recordEncounter(p, u.speciesId, p.runCount);
        this.emit('encounter', u);
      }
    }

    this.checkHalls();

    const on = this.map.tileAt(h.tx, h.ty) === TILE.STAIRS;
    if (on && !this.onStairs) {
      this.emit('stairs', { isExit: this.save.currentRun.floor >= this.dcfg.floorsPerDungeon, grand: false });
    }
    this.onStairs = on;
  }

  /**
   * ターンの外で、見た目の進み具合を巻き戻す（運ばれる・大釜・泉など。busySec を張り直す）前に：みんなをいまのマスに留める（2026-12-01）
   *   留めないと、そのターンに歩いた子が「前のマス」へ戻って、場面のあいだ、ゆっくり滑り直して見えた
   */
  holdBusy(sec) {
    for (const u of [this.hero, ...this.units]) { if (u && !u.glide) { u.fromX = u.tx; u.fromY = u.ty; } }
    this.busyTotal = sec;
    this.busySec = sec;
  }

  // 見た目の進み具合（0〜1）
  progress() {
    const t = this.busyTotal;
    return t > 0 ? clamp(1 - this.busySec / t, 0, 1) : 1;
  }

  heroFeet() {
    const r = this.hero.renderTile(this.progress());
    return tileFeet(r.x, r.y, this.B.tile.size);
  }

  // ---- 入力 ----
  // events: input.drain() の結果のうち、探索用のもの。enabled が false のときは捨てる
  /**
   * @param {boolean} enabled 今、行動を受け付けるか
   * @param {{ soon?: boolean }} [o] soon：敵の番・演出の最中で、もうすぐ受け付ける（マウスの操作を、少しのあいだ取っておく）
   */
  handleEvents(events, enabled, { soon = false } = {}) {
    const now = globalThis.performance?.now?.() ?? Date.now();
    const lastPointer = (evs) => [...evs].reverse().find((e) => e.source === 'pointer' && HOLD_POINTER.has(e.action));
    if (!enabled || this.turnLockSec > 0) {
      this.buffer = null;
      // 2026-12-09：敵の番・自分の番の始めにしたクリック・フリックは、捨てずに最後の 1 つを取っておく（マウスは押しっぱなしで繰り返さないので、消えると「動かない」になる）
      if (soon || enabled) {
        const ev = lastPointer(events);
        if (ev) { this.heldPointer = { ev, at: now }; this.heldKeys = null; }
      } else this.heldPointer = null;   // 選択肢・シーンなど：取っておかない
      // 2026-12-23：キーも、自分の番になってから押した最後の 1 つは、捨てる時間が明けた瞬間に使う（敵の番に押した分は、今までどおり捨てる）
      if (enabled && !this.turnStun) this.holdKeys(events, now); else this.heldKeys = null;
      return;
    }
    if (this.heldKeys) {
      const hk = this.heldKeys;
      this.heldKeys = null;
      const fresh = events.some((e) => !e.repeat && (e.source === 'key' || e.source === 'pointer'));
      if (now - hk.at <= (this.B.explore.keyHoldSec ?? 0.6) * 1000 && !fresh) events = [...hk.evs, ...events];
    }
    if (this.heldPointer) {
      const hp = this.heldPointer;
      this.heldPointer = null;
      if (now - hp.at <= (this.B.explore.pointerHoldSec ?? 1.2) * 1000 && !lastPointer(events)) events = [hp.ev, ...events];
    }
    for (const ev of events) {
      const vec = ACTION_DIRS[ev.action];
      if (vec) {
        if (!ev.repeat) this.pushMove(vec, ev.shift);
      } else if (ev.action === 'wait') {
        this.buffer = { kind: 'wait', age: 0 };
      } else if (ev.action === 'guard') {
        this.buffer = { kind: 'guard', age: 0 };
      } else if (ev.action === 'magic' || ev.action === 'skill' || /^skill[1-5]$/.test(ev.action)) {
        // スキル：枠の番号（skill1〜5）か、ID（クリック）。昔の「魔法」キーは枠 1
        const slots = this.combat.skillSlotIds();
        const id = ev.action === 'skill' ? ev.skillId : slots[ev.action === 'magic' ? 0 : Number(ev.action.slice(5)) - 1];
        if (id) this.buffer = { kind: 'skill', id, age: 0, dir: ev.dir ?? null };   // dir：攻撃準備で選んだ向き（2026-12-08）
      } else if (ev.action === 'attackDir') {
        // フリック・攻撃準備（2026-12-08。ui/aimMode.js）：その向きへ攻撃
        if (ev.dx || ev.dy) this.buffer = { kind: 'attack', dx: ev.dx, dy: ev.dy, age: 0, aimed: true };
      } else if (ev.action === 'finisher') {
        this.buffer = { kind: 'finisher', age: 0 };   // 必殺の溜め（2026-12-08。combatHeroFinisher.js）
      } else if (ev.action === 'item') {
        this.buffer = { kind: 'item', id: ev.itemId, age: 0 };
      } else if (ev.action === 'interact') {
        this.buffer = { kind: 'interact', age: 0 };
      } else if (ev.action === 'weaponSwitch') {
        // Q：向いている方向へ攻撃（弓・杖は直線の先まで届く）。武器は、ステージに入る前に選ぶ（持ち替えは無い）
        const d = this.hero.dir ?? { dx: 0, dy: 1 };
        if (d.dx || d.dy) this.buffer = { kind: 'attack', dx: Math.sign(d.dx), dy: Math.sign(d.dy), age: 0, aimed: true };
      } else if (ev.action === 'clickTile') {
        this.clickTile(ev.tx, ev.ty);
      } else if (ev.action === 'faceTile') {
        this.travel = null;
        const dx = Math.sign(ev.tx - this.hero.tx);
        const dy = Math.sign(ev.ty - this.hero.ty);
        if (!dx && !dy) continue;
        // 右クリック：その方向を向くだけ（2026-12-08：もう一度押しても攻撃しない。攻撃はフリック・攻撃準備）
        this.hero.setDir(dx, dy);   // 向きだけ変える。ターンは進まない
        this.combat.heroFaced?.();   // 背中を向けた（後ろを向いて♡）
      }
      if (ev.source === 'key') this.travel = null;   // キーを押したら、自動の歩きは止める
    }
  }

  /** 捨てる時間に押されたキー：最後の 1 つだけ覚える。続けて押した 2 つの方向キーは、斜めになるよう 2 つとも */
  holdKeys(events, now) {
    for (const ev of events) {
      if (ev.source !== 'key' || ev.repeat) continue;
      const dir = Boolean(ACTION_DIRS[ev.action]);
      if (!dir && !HOLD_KEYS.test(ev.action)) continue;
      const hk = this.heldKeys;
      const pair = dir && hk?.evs.length === 1 && ACTION_DIRS[hk.evs[0].action] && now - hk.at < this.B.explore.mergeSec * 1000;
      this.heldKeys = { evs: pair ? [hk.evs[0], ev] : [ev], at: now };
      this.heldPointer = null;   // あとから押したほうを使う
    }
  }

  // 短い間隔で押された2つの方向キーは、斜め1つにまとめる
  pushMove(vec, shift) {
    const b = this.buffer;
    if (b && b.kind === 'move' && b.age < this.B.explore.mergeSec) {
      b.dx = clamp(b.dx + vec[0], -1, 1);
      b.dy = clamp(b.dy + vec[1], -1, 1);
      b.shift = b.shift || shift;
      b.pointer = false;   // キーで足した：キーの 1 歩（ぶつかれば攻撃）
    } else {
      this.buffer = { kind: 'move', dx: vec[0], dy: vec[1], shift, age: 0 };
    }
  }

  heldVector(input) {
    let dx = 0;
    let dy = 0;
    for (const [action, [ax, ay]] of Object.entries(ACTION_DIRS)) {
      if (input.isDown(action)) {
        dx += ax;
        dy += ay;
      }
    }
    return {
      dx: clamp(dx, -1, 1),
      dy: clamp(dy, -1, 1),
      shift: input.heldCodes.has('ShiftLeft') || input.heldCodes.has('ShiftRight')
    };
  }

  // dtSec は共通タイマーの値（ポーズ中は 0）。enabled: TURN モードで、大イベント中でないとき
  update(dtSec, input, enabled) {
    const E = this.B.explore;
    this.time += dtSec;
    this.turnBannerSec = Math.max(0, (this.turnBannerSec ?? 0) - dtSec);
    if (this.turnLockSec > 0) {
      // 自分のターンになった直後：連打の残りを捨てる
      this.turnLockSec = Math.max(0, this.turnLockSec - dtSec);
      // 2026-12-21：連打を捨てているあいだも、動きの残り時間は減らす。前は止まっていたので、相手が動かないとき、捨てる時間（0.4 秒）と動きの残り（0.22 秒）が足し算になり、
      //   取っておいたクリック・フリック（heldPointer）も、明けたあとの 0.2 秒の期限に、0.02 秒とどかずに捨てられていた
      this.busySec = Math.max(0, this.busySec - dtSec);
      this.buffer = null;
      this.holdSec = 0;
      this.camera.update(dtSec, this.heroFeet(), this.map);
      return;
    }
    this.busySec = Math.max(0, this.busySec - dtSec);
    this.bannerSec = Math.max(0, this.bannerSec - dtSec);
    if (this.castlePending) this.castleTick();   // 淫魔城：落とし穴・吹き抜けの縁から、下の階へ（2026-12-05）
    for (const u of this.units) u.walkLinger = Math.max(0, u.walkLinger - dtSec);

    if (this.buffer) {
      this.buffer.age += dtSec;
      if (this.buffer.age > E.tapWindowSec) this.buffer = null;
    }

    const held = this.heldVector(input);
    this.holdSec = enabled && (held.dx || held.dy) ? this.holdSec + dtSec : 0;
    // 身を委ねる迷いの最中（2026-12-08。combatYield.js）：動く・攻撃・待つ などを押したら、引き返す。押さなければ、そのまま委ねる
    if (this.combat.yielding) {
      const moved = enabled && Boolean(held.dx || held.dy || (this.buffer && this.buffer.kind !== 'interact') || this.travel);
      this.buffer = null;
      this.travel = null;
      if (this.combat.yieldTick(dtSec, moved)) {
        this.holdSec = 0;
        this.camera.update(dtSec, this.heroFeet(), this.map);
        return;
      }
    }

    if (enabled && this.busySec <= 0) this.tryAct(held);
    this.camera.update(dtSec, this.heroFeet(), this.map);
  }

  tryAct(held) {
    // おかわりの誘いに答えるまでは、行動不能でも勝手にターンを進めない（誘いを断ったことにしない）
    if (this.combat.encore && this.combat.stunTurns > 0) return false;
    // 行動不能（拳の接触ペナルティ・魅了など）。次の1ターンを自動で消費する。
    // ターンが始まったあとに付いた分（遅れて届いた技の効果）は、このターンではなく次のターンに回す
    if (this.combat.stunTurns > 0 && this.turnStun !== false) {
      this.combat.stunTurns -= 1;
      this.combat.autoTurn = true;   // 自分で動いたターンではない（余韻は、これだけでは終わらない）
      this.buffer = null;
      this.emit('stunned');
      return this.doWait();
    }

    const grace = this.B.explore.diagonalGraceSec;
    const b = this.buffer;
    if (b && (b.kind !== 'move' || b.age >= grace)) {
      this.buffer = null;
      if (b.kind === 'wait') return this.doWait();
      if (b.kind === 'guard') return this.doGuard();
      if (b.kind === 'skill') { if (b.dir && (b.dir.dx || b.dir.dy)) this.hero.setDir(b.dir.dx, b.dir.dy); return this.doSkill(b.id); }
      if (b.kind === 'finisher') return this.doFinisher();
      if (b.kind === 'item') return this.doItem(b.id);
      if (b.kind === 'interact') return this.doInteract();
      if (b.kind === 'attack') return this.doAttack(b.dx, b.dy, b.aimed);
      const vec = held.dx || held.dy ? held : b;   // 押したままなら、いまの押下状態を優先
      return this.doMove(vec.dx, vec.dy, held.shift || b.shift, { noAttack: Boolean(b.pointer) && vec === b });   // クリックの 1 歩：その間に女の子が入ってきても、攻撃にしない
    }
    if ((held.dx || held.dy) && this.holdSec >= grace) {
      this.travel = null;
      return this.doMove(held.dx, held.dy, held.shift);
    }
    if (this.travel) return this.travelStep();
    return false;
  }

  // ---- マウス操作 ----
  // クリックしたマス：自分 → 足踏み（階段の上なら降りる）、隣 → 1歩（敵なら攻撃・行商ちゃんなら話す）、遠く → そこまで歩く
  clickTile(tx, ty) {
    const hero = this.hero;
    this.travel = null;
    if (tx < 0 || ty < 0 || tx >= this.map.w || ty >= this.map.h) return;
    if (tx === hero.tx && ty === hero.ty) {
      this.buffer = { kind: this.onStairs ? 'interact' : 'wait', age: 0 };
      return;
    }
    const d = chebyshev(tx, ty, hero.tx, hero.ty);
    // 2026-12-08：クリックは移動だけ。隣の敵をクリックしたら、向くだけ（攻撃は、フリックか攻撃準備で）
    const foe = this.unitAt(tx, ty);
    if (d === 1 && foe?.kind === 'enemy' && this.map.isVisible(tx, ty)) {
      hero.setDir(tx - hero.tx, ty - hero.ty);
      this.emit('magicFail', '攻撃は、その方向へ素早くなぞる（フリック）か、長押しの「攻撃準備」で');
      return;
    }
    if (d === 1) {
      this.buffer = { kind: 'move', dx: tx - hero.tx, dy: ty - hero.ty, shift: false, age: this.B.explore.diagonalGraceSec, pointer: true };
      return;
    }
    if (!this.map.explored[ty * this.map.w + tx] || !this.walk(tx, ty)) {
      // 2026-12-09：まだ見ていない暗がり・壁をクリックしても、何も起きなかった（マウスで探索しにくい）。
      //   行ける所のうち、そこにいちばん近いマスまで歩く（いまより近づけないなら、何もしない）
      const near = this.nearestReachableToward(tx, ty);
      if (!near) return;
      tx = near.tx;
      ty = near.ty;
    }
    this.travel = { tx, ty, seen: new Set(this.visibleEnemyIds()), steps: 0 };
  }

  /** 行ける所（見たことがある・歩ける・だれもいない）のうち、(tx, ty) にいちばん近いマス。主人公の今の場所より近くなければ null */
  nearestReachableToward(tx, ty) {
    const hero = this.hero;
    const w = this.map.w;
    const pass = (x, y) => {
      if (!this.walk(x, y) || !this.map.explored[y * w + x]) return false;
      const u = this.unitAt(x, y);
      return !u || u === hero || u.kind === 'ally';
    };
    const dist = this.climbDistances(pass, hero.tx, hero.ty);
    const d2 = (x, y) => (x - tx) ** 2 + (y - ty) ** 2;
    let best = null;
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] <= 0) continue;
      const x = i % w;
      const y = (i - x) / w;
      const k = d2(x, y);
      if (!best || k < best.k || (k === best.k && dist[i] < best.steps)) best = { tx: x, ty: y, k, steps: dist[i] };
    }
    return best && best.k < d2(hero.tx, hero.ty) ? best : null;
  }

  visibleEnemyIds() {
    return this.units.filter((u) => u.kind === 'enemy' && this.map.isVisible(u.tx, u.ty)).map((u) => u.id);
  }

  // 目的地へ1歩。新しい敵が見えた・敵がすぐ近くにいる・道がふさがれたら止まる
  travelStep() {
    const t = this.travel;
    const hero = this.hero;
    const c = this.combat;
    if (c.bound || c.choice || c.defeated) return this.stopTravel();
    const newEnemy = this.visibleEnemyIds().some((id) => !t.seen.has(id));
    const near = this.units.some((u) => u.kind === 'enemy' && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1);
    if (t.steps > 0 && (newEnemy || near)) return this.stopTravel('enemy');
    const targetUnit = this.unitAt(t.tx, t.ty);
    const w = this.map.w;
    const pass = (x, y) => {
      if (!this.walk(x, y) || !this.map.explored[y * w + x]) return false;
      if (x === t.tx && y === t.ty) return true;
      const u = this.unitAt(x, y);
      return !u || u.kind === 'ally' || (u.kind === 'adventurer' && !u.adv.binders.length && !(u.adv.down > 0)) || u === hero;
    };
    const dist = this.climbDistances(pass, t.tx, t.ty);   // 2026-12-03：段差（上るのは段・梯子から）を守る道
    let best = null;
    for (const dir of DIRS8) {
      const nx = hero.tx + dir.dx;
      const ny = hero.ty + dir.dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= this.map.h) continue;
      const dv = dist[ny * w + nx];
      if (dv < 0 || !canStep(this.walk, hero.tx, hero.ty, dir.dx, dir.dy) || !climbOk(this.map, hero.tx, hero.ty, nx, ny)) continue;
      // 同じ歩数なら、目的地へまっすぐ向かう向き（直線上なら斜めを挟まない）
      const ex = (t.tx - nx) ** 2 + (t.ty - ny) ** 2;
      if (!best || dv < best.dv || (dv === best.dv && ex < best.ex)) best = { dx: dir.dx, dy: dir.dy, dv, ex };
    }
    if (!best) return this.stopTravel('blocked');
    const arriving = hero.tx + best.dx === t.tx && hero.ty + best.dy === t.ty;
    // 目的地に誰かいる（敵・行商ちゃん）なら、隣まで来たところで止まる（もう一度クリックで攻撃・話す）
    if (arriving && targetUnit && targetUnit.kind !== 'ally') {
      hero.setDir(best.dx, best.dy);
      this.stopTravel();
      // 拠点の置き物・仲間・立ち姿（2026-12-09）：敵はいないので、着いたらそのまま調べる（クリック 1 回で）
      if (this.base && ['prop', 'statue', 'buddy'].includes(targetUnit.kind)) this.emit('baseInteract', targetUnit);
      return false;
    }
    t.steps += 1;
    const bx = hero.tx;
    const by = hero.ty;
    const before = chebyshev(bx, by, t.tx, t.ty);
    const moved = this.doMove(best.dx, best.dy, false, { noAttack: true });
    if (!moved || arriving) this.travel = null;
    // 2026-12-03：滑る床で、目的地を通り過ぎる → 戻る → また滑る、を繰り返していた。
    //   滑って（2 マス以上動いて）目的地から遠ざかった・同じマスに 3 度目に来た：自動の歩きは、そこで止める
    if (moved && this.travel) {
      const slid = Math.max(Math.abs(hero.tx - bx), Math.abs(hero.ty - by)) > 1;
      const key = hero.ty * w + hero.tx;
      t.visits ??= new Map();
      const v = (t.visits.get(key) ?? 0) + 1;
      t.visits.set(key, v);
      if (hero.tx === t.tx && hero.ty === t.ty) this.travel = null;
      else if ((slid && chebyshev(hero.tx, hero.ty, t.tx, t.ty) >= before) || v >= 3) this.stopTravel('slid');
    }
    return moved;
  }

  stopTravel(reason = null) {
    this.travel = null;
    if (reason) this.emit('travelStop', reason);
    return false;
  }

  /**
   * 段差（2026-12-01。屋敷の高台・湯船）：高いほうへは、段（DECO.STEPS）からしか上れない。上れなければ true（知らせる）。
   *   低いほうへは、どこからでも飛び降りられる（飛び降りた、と知らせる）
   */
  heightBlock(x0, y0, x1, y1) {
    const m = this.map;
    if (!m.height) return false;
    const h0 = m.heightAt(x0, y0);
    const h1 = m.heightAt(x1, y1);
    // 2026-12-03：上れるかは dungeon/levels.js の climbOk（段は、その上の高さまで・梯子は、立てかけた台へ）
    if (!climbOk(m, x0, y0, x1, y1)) {
      const hb = this.combat.body(this.hero);
      this.combat.fx({ type: 'callout', x: hb.x, y: this.combat.head(this.hero).y - 60, text: '段差が高くて、上れない……（段・梯子から）', color: '#e8d8ff', size: 15, life: 1.0, rise: 6 });
      return true;
    }
    if (ladderAt(m, x0, y0) && h1 > h0) {   // 梯子を上りきった（2026-12-03）
      this.combat.emit('se', { id: 'heelStep', gain: 0.6 });
    }
    const steps = (x, y) => m.decoAt(x, y) === DECO.STEPS || m.decoAt(x, y) === DECO.LADDER;
    if (h1 < h0 && !steps(x1, y1) && !steps(x0, y0)) {
      const hb = this.combat.body(this.hero);
      this.combat.fx({ type: 'callout', x: hb.x, y: this.combat.head(this.hero).y - 60, text: '飛び降りた', color: '#e8d8ff', size: 14, life: 0.8, rise: 6 });
      this.combat.emit('se', { id: 'heelStep', gain: 0.8 });
    }
    return false;
  }

  /**
   * 目的地 (tx, ty) までの歩数（2026-12-03）：段差の決まり（climbOk）を守る。逆向きにたどる（a → b に進めるなら、b から a へ広げる）
   *   pass：通ってよいマス。行けないマスは -1
   */
  climbDistances(pass, tx, ty) {
    const m = this.map;
    const w = m.w;
    const h = m.h;
    if (!m.height) return bfsDistances(w, h, pass, tx, ty);
    const dist = new Int16Array(w * h).fill(-1);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;
    dist[ty * w + tx] = 0;
    queue[tail++] = ty * w + tx;
    while (head < tail) {
      const idx = queue[head++];
      const bx = idx % w;
      const by = (idx - bx) / w;
      for (const d of DIRS8) {
        const ax = bx - d.dx;
        const ay = by - d.dy;
        if (ax < 0 || ay < 0 || ax >= w || ay >= h || dist[ay * w + ax] !== -1) continue;
        if (!pass(ax, ay) || !canStep(pass, ax, ay, d.dx, d.dy) || !climbOk(m, ax, ay, bx, by)) continue;
        dist[ay * w + ax] = dist[idx] + 1;
        queue[tail++] = ay * w + ax;
      }
    }
    return dist;
  }

  // ---- 主人公の行動 ----
  // noAttack：マウス（クリック・自動の歩き）の 1 歩。行き先に敵がいても、攻撃しない（向くだけ。2026-12-08：攻撃はフリック・攻撃準備だけ）
  doMove(dx, dy, shift, { noAttack = false } = {}) {
    if (!dx && !dy) return false;
    if (this.base) return this.baseStep(dx, dy, shift);
    const hero = this.hero;
    hero.setDir(dx, dy);
    this.combat.heroFaced?.();   // 背中を向けた（後ろを向いて♡）
    if (shift) return false;   // 向きだけ変える。ターンは進まない

    // 鏡の迷宮：鏡の衝立に体当たりすると、割れて通れるようになる（音で、まわりの子が気づく）
    if (this.isMirrorPane(hero.tx + dx, hero.ty + dy)) return this.smashMirror(hero.tx + dx, hero.ty + dy);
    // スラム街：がれきの壁を叩く（2 回で崩れる。縦・横だけ）
    if ((!dx || !dy) && this.isRubble(hero.tx + dx, hero.ty + dy)) return this.smashRubble(hero.tx + dx, hero.ty + dy);
    // 地下室の牢の中から、格子に体当たり（2026-12-02。combatCellar.js）
    if (this.combat.cellLockBump?.(hero.tx + dx, hero.ty + dy)) {
      if (this.travel) this.stopTravel('牢');
      this.beginTurn();
      this.endHeroAction(null);
      return true;
    }
    if (!canStep(this.walk, hero.tx, hero.ty, dx, dy)) return false;   // 壁。ターンは進まない
    if (this.castleStairGuard?.(hero.tx, hero.ty, hero.tx + dx, hero.ty + dy)) {   // 淫魔城の大階段の見張り（2026-12-05）：引き止められて、ターンが過ぎる
      this.beginTurn();
      this.endHeroAction(null);
      return true;
    }
    if (this.heightBlock(hero.tx, hero.ty, hero.tx + dx, hero.ty + dy)) return false;   // 段差（2026-12-01）：上るのは段からだけ。ターンは進まない
    // 飢えた祭壇（2026-12-04。combatNpcRite.js）：踏みこむ前に、いちど止めて知らせる（もう一度で進む）。ターンは進まない
    if (!this.unitAt(hero.tx + dx, hero.ty + dy) && this.combat.riteStepGuard?.(hero.tx + dx, hero.ty + dy)) {
      if (this.travel) this.stopTravel('捧げの場');
      return false;
    }
    // 踏みしだきの躾け：足がもつれて転ぶ（ターンを使う）
    if (!this.unitAt(hero.tx + dx, hero.ty + dy) && this.combat.stumbleCheck()) return this.doWait();
    // 付けられ物（2026-12-01。combatGear.js）：首輪とリード（離れられない）・太もものガーター（足がもつれる）
    if (!this.unitAt(hero.tx + dx, hero.ty + dy)) {
      const gear = this.combat.nurseMoveCheck?.() ?? this.combat.schemeMoveCheck?.() ?? this.combat.trapMoveCheck?.() ?? this.combat.bodyMoveCheck?.() ?? this.combat.gearMoveCheck?.(dx, dy) ?? null;   // ハートの檻（2026-12-01）   // 下敷き（2026-12-01）・付けられ物
      if (gear === 'wait') return this.doWait();
      if (gear === 'block') return false;
    }
    // 女の子のしくみ（むちももバニー：離れようとすると、太ももでつかまえる）
    if (!this.unitAt(hero.tx + dx, hero.ty + dy)) {
      const gm = this.combat.girlMoveCheck?.(dx, dy) ?? null;
      if (gm === 'wait') return this.doWait();
      if (gm === 'block') return false;
      if (gm?.dx != null) { dx = gm.dx; dy = gm.dy; }
    }
    const nx = hero.tx + dx;
    const ny = hero.ty + dy;
    const other = this.unitAt(nx, ny);
    // 2026-12-11：高さの上で触れ合えない子（高台の下・上）は、殴れない（ターンは進まない）
    if (other && other.kind === 'enemy' && !noAttack && !reachOk(this.map, hero.tx, hero.ty, nx, ny)) {
      const hb = this.combat.body(hero);
      this.combat.fx({ type: 'callout', x: hb.x, y: this.combat.head(hero).y - 60, text: '高さが違って、手が届かない', color: '#bdeeff', size: 15, life: 1.0, rise: 6 });
      if (this.travel) this.stopTravel('段差');
      return false;
    }

    // カジノの台（ターンは進まない）
    if (other && other.kind === 'prop' && other.prop?.casino) {
      this.emit('casinoTable', other);
      return false;
    }
    // 捧げの泉（2026-12-20：壊せない。歩いて入れる ＝ 泉の中で、搾られる。combatFountain.fountainTurn）。まかせ歩きは、泉の手前で止まる（知らずに入らない）
    const fo = this.fountain;
    if (fo && fo.x === nx && fo.y === ny && this.travel) {
      this.stopTravel('泉');
      return false;
    }
    // 身代わり人形に体当たり（2026-12-02。combatMagic.js）
    if (other && other.kind === 'prop' && other.prop?.doll) {
      if (this.travel) this.stopTravel('人形');
      this.beginTurn();
      hero.setDir(dx, dy);
      this.combat.hitDoll(other);
      this.endHeroAction(null);
      return true;
    }
    // 野営の焚き火で休む（2026-12-05。combatCompanionEvents.js）：女の子の気配がなければ
    if (other && other.kind === 'prop' && other.prop?.camp) {
      if (this.travel) this.stopTravel('焚き火');
      if (!this.combat.campCanRest?.()) return false;
      this.beginTurn();
      hero.setDir(dx, dy);
      this.combat.campRest(other);
      this.endHeroAction(null);
      return true;
    }
    // 口づけの像を叩く（2026-12-01。combatTrapHarvest.js）
    if (other && other.kind === 'prop' && other.prop?.kissStatue) {
      if (this.travel) this.stopTravel('像');
      this.beginTurn();
      hero.setDir(dx, dy);
      this.combat.hitKissStatue(other);
      this.endHeroAction(null);
      return true;
    }
    // 行商ちゃんに話しかける（ターンは進まない）
    if (other && other.kind === 'npc') {
      this.emit('merchant', other);
      return false;
    }
    if (other && other.kind === 'enemy') {
      if (noAttack) { if (this.travel) this.stopTravel('enemy'); return false; }
      return this.doAttack(dx, dy);
    }
    // 強敵の結界：主人公だけを通さない。ぶつかると叩いて、ひびを入れる（combatGimmick.js）
    if (!other && this.combat.barrierAt?.(nx, ny)) {
      if (this.travel) this.stopTravel('結界');
      this.beginTurn();
      this.combat.hitBarrier(nx, ny);
      this.endHeroAction(null);
      return true;
    }
    // 捕まっている・倒れている冒険者とは、入れ替われない
    if (other && other.kind === 'adventurer' && (other.adv.binders.length || other.adv.down > 0)) return false;

    this.beginTurn();
    let swapped = null;
    if (other && (other.kind === 'ally' || other.kind === 'adventurer')) {
      swapped = other;
      other.moveTo(hero.tx, hero.ty);   // 位置を入れ替える
    }
    const fromX = hero.tx;
    const fromY = hero.ty;
    hero.moveTo(nx, ny);
    this.emit('unitStep', hero);
    this.openRoomDoor(nx, ny, true);   // 大娼館：個室の扉を開けた
    this.ringBell(nx, ny);            // 大娼館：呼び鈴を鳴らした
    const trap = this.traps?.find((t) => t.x === nx && t.y === ny);
    if (trap) {
      this.traps = this.traps.filter((t) => t !== trap);
      this.combat.triggerTrap(trap);
    }
    this.combat.stepFloorTrap?.(nx, ny);   // 床のトラップ（踏むまで分からない）
    this.combat.heroSteppedOn?.(nx, ny);   // 誘いの印に、自分から乗った
    this.combat.sigHeroStepped?.(nx, ny, dx, dy);   // 看板の攻め：ぬるぬる床で滑る・ソファに座りこむ
    this.combat.floorStep(nx, ny);   // 特別な階のマス
    this.combat.densityAction?.('move');   // 歩くと、経験値の濃さが少し抜ける（2026-11-23。自然に減るのは、歩く・攻撃するときだけ）
    this.combat.kickAcheStep?.();   // 金的のあと、じんじん：歩くたびに濃くなる（2026-12-18。combatKick.js）
    this.combat.otamaStep?.();   // おたま肥大魔法：ふくらんだ玉が、歩くたびにこすれて濃くなる（2026-12-15。combatOtama.js）
    this.checkPickup(nx, ny);        // 床に落ちている物
    this.safeRoomStep();             // セーフティルーム：はじめて入ると、HP と我慢がいっぱいまで
    this.castleStepHall(nx, ny);     // 淫魔城：大階段を上りきる・下りきる
    this.combat.districtStep?.(nx, ny);   // 繁華街：水たまり
    this.checkGrassAmbush(nx, ny);   // 草原：草むらの待ち伏せ
    if (this.combat.limitOn?.() && !this.combat.bound) this.limitSlowPending = true;   // 限界（2026-12-01）：足がもつれて、1 マスに 2 ターン
    else if (!this.combat.bound && this.combat.domainSlow?.(nx, ny)) { this.limitSlowPending = true; this.slowByDomain = true; }   // 舞台の領域（2026-12-01）：見とれて、1 マスに 2 ターン
    this.endHeroAction(swapped);
    return true;
  }

  // その向きへ攻撃する（剣は正面と斜め前の 3 マス、拳は正面）。誰もいなければ向くだけ
  doAttack(dx, dy, aimed = false) {
    if (this.base) return false;
    const hero = this.hero;
    hero.setDir(dx, dy);
    this.faceArmed = false;
    // 限界のあいだは、攻撃のかわりに「おねだり」（2026-12-01。combatLimit.js）：目の前の子に、果てさせ方を選ぶ
    if (this.combat.limitOn?.() && !this.combat.bound) {
      const e = this.combat.begTarget?.();
      if (e) { this.emit('begRequest', { unit: e }); return false; }
      if (this.combat.attackTiles(dx, dy).some((t) => this.unitAt(t.tx, t.ty)?.kind === 'enemy')) { this.emit('magicFail', '限界……もう、手が出せない（となりの子に、おねだりするしか）'); return false; }
    }
    const hasTarget = this.combat.attackTiles(dx, dy).some((t) => this.unitAt(t.tx, t.ty)?.kind === 'enemy');
    const why = this.combat.attackBlocked();
    if (why) {
      this.emit('magicFail', why);
      return false;
    }
    if (!hasTarget) {   // 敵がいなくても振れる（空振り。ターンは使う。2026-12-08）
      this.beginTurn();
      this.combat.heroSwing(Math.sign(dx), Math.sign(dy));
      this.endHeroAction(null);
      return true;
    }
    this.beginTurn();
    const r = this.combat.heroAttackDir(dx, dy);
    if (r.combo) {
      // 連撃：敵は動かず、もう一度自分のターン
      this.turnCount += 1;
      this.refresh();
      this.busyTotal = this.B.explore.combatSec;
      this.busySec = this.busyTotal;
      this.startHeroTurn(true, '連撃！ もう一度');
      return true;
    }
    this.endHeroAction(null);
    return true;
  }

  // 接敵しているか：見えている敵が近くにいる
  engaged() {
    const R = this.B.turn.engageRange;
    return this.units.some((u) => u.kind === 'enemy' && this.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, this.hero.tx, this.hero.ty) <= R);
  }

  // 自分のターンが来た：接敵中（または強制）なら表示して、直後の入力（連打の残り）を捨てる
  startHeroTurn(force = false, label = '自分のターン') {
    if (!force && !this.engaged()) return false;
    // 行動不能（魅了・転倒など）：このターンは動けないことを、はっきり見せてから流す
    const stunned = this.combat.stunTurns > 0 && !this.combat.encore;
    this.turnStun = stunned;
    if (stunned) label = `動けない……（あと${this.combat.stunTurns}ターン）`;
    this.turnLockSec = this.B.turn.inputLockSec + (stunned ? this.B.turn.stunShowSec : 0);
    this.turnBannerSec = this.B.turn.bannerSec + (stunned ? this.B.turn.stunShowSec : 0);
    this.turnLabel = label;
    this.buffer = null;
    this.heldKeys = null;   // 前の番に押したキーは、持ちこさない
    this.travel = null;
    this.faceArmed = false;
    this.emit('heroTurn', { label, force });
    return true;
  }

  doWait() {
    if (this.base) return false;
    this.lastWaitTurn = this.turnCount ?? 0;   // 休んだ（2026-12-01：ゆりかごの領域が見る）
    this.beginTurn();
    this.endHeroAction(null);
    return true;
  }

  // 一枚絵のチャームポイントに触れてしまう（1ターン使う）
  doCharmTouch(unit, attr, opts = {}) {
    if (!this.units.includes(unit)) return false;
    this.travel = null;
    this.buffer = null;
    if (opts.invited) {
      // 見せつけの誘いに乗った：時間が止まったまま、続けて誘われる（ターンは進まない）
      this.combat.gaze.touch(unit, attr, opts);
      this.combat.continueInvite(unit);
      return true;
    }
    this.beginTurn();
    this.combat.gaze.touch(unit, attr, opts);
    this.endHeroAction(null);
    return true;
  }

  doGuard() {
    if (this.base) return false;
    this.beginTurn();
    this.combat.heroGuard();
    this.endHeroAction(null);
    return true;
  }

  // スキル（その冒険だけの技能）。使えないときは、理由を出してターンを使わない
  doSkill(id) {
    if (this.base) return false;
    const why = this.combat.skillBlocked(id);
    if (why) {
      this.emit('magicFail', why);
      return false;
    }
    this.beginTurn();
    this.combat.heroSkill(id);
    this.endHeroAction(null);
    return true;
  }

  // 必殺技・必殺魔法（2026-12-13。combatHeroFinisher.js）：必殺ゲージが満タンなら、押すと放つ（1 ターン）
  doFinisher() {
    if (this.base) return false;
    const why = this.combat.finBlocked();
    if (why) {
      this.emit('magicFail', why);
      return false;
    }
    this.beginTurn();
    this.combat.heroFinisher();
    this.endHeroAction(null);
    return true;
  }

  // おねだり（2026-12-01。combatLimit.js）：限界のあいだ、目の前の子に果てさせ方をおねだりする（1 ターン）
  doBeg(e, opt) {
    if (this.base || !this.combat.begTarget?.()) return false;
    if (this.combat.bound) return this.combat.beg(e, opt);   // 拘束の最中：ターンは使わない（時間は流れている）
    if (this.enemyPhase) return false;
    this.beginTurn();
    const ok = this.combat.beg(e, opt);
    this.endHeroAction(null);
    return ok;
  }

  doMagic() {
    const id = this.combat.skillSlotIds()[0];   // 昔の「魔法」キー：枠 1
    return id ? this.doSkill(id) : false;
  }

  // 左上のアイテムの枠：その場で使う（1ターン）
  doItem(id) {
    if (this.base) return false;
    const res = this.combat.eco.useItem(id);
    this.emit('itemUsed', res);
    if (!res.ok) return false;
    this.beginTurn();
    this.endHeroAction(null);
    return true;
  }

  doInteract() {
    if (this.base) {
      const u = this.baseFacing();
      if (u) this.emit('baseInteract', u);
      return true;
    }
    if (this.onStairs) this.descend();
    else if (!this.combat.yieldStartNear?.()) this.emit('nothing');   // 隣の子に、身を委ねる（2026-12-08。combatYield.js）
    return true;
  }

  // 拘束中の1ターン（B.bound.tickSec ごと）。仲間が動き、状態異常やバフのターンが進む。
  // 敵の移動は boundMove が、もっと短い間隔で受け持つ
  boundTick() {
    if (!this.combat.bound || this.enemyPhase || this.combat.bound.defeatShow) return;
    for (const u of this.units) if (u.kind !== 'enemy') u.beginTurn();
    this.combat.beginTurn();
    this.alliesAct(null);
    this.combat.endTurn();
    this.combat.boundTurnElapsed();
    if (this.combat.defeated) this.handleDefeat();
    this.emit('turn', this.turnCount);
  }

  // 拘束中、まわりの敵が近づいて拘束に加わる（B.bound.moveSec ごと）
  boundMove() {
    if (!this.combat.bound || this.enemyPhase || this.combat.defeated) return;
    for (const u of this.units) if (u.kind === 'enemy') u.beginTurn();
    // 移動の見た目が、次の移動までに補間されるようにする
    this.busyTotal = this.B.bound.moveSec * 0.9;
    this.busySec = this.busyTotal;
    this.enemiesAct(true, null);
    // 拘束に加われない敵どうしが、そのあいだに絆を深める
    this.combat.bonds.tryStart(this.B.bound.moveSec);
  }

  beginTurn() {
    this.faceArmed = false;
    // 見せつけの誘いが出ているのに、触れずに別の行動をした：断った扱い
    if (this.onBeginTurn) this.onBeginTurn();
    for (const u of this.units) u.beginTurn();
    this.castleBelowTurn?.();   // 淫魔城の上の階：下の階の子も動く（2026-12-05）
    this.castleCrossTurn?.();   // 階をまたぐ子：大階段を上って追ってくる・吹き抜けから飛び降りてくる
    this.combat.beginTurn();
  }

  // 主人公の行動のあと、仲間 → 敵の順に動く
  endHeroAction(swappedAlly) {
    if (this.enemyPhase) return;
    this.combat.earIdleReset?.();   // 耳拘束：動いた・攻撃した（耳キスで果てるまでの時間を、数え直す）
    this.turnCount += 1;
    if ((this.blindLeft ?? 0) > 0) this.blindLeft -= 1;   // 目隠しの手
    if (this.specialTiles?.some((t) => t.untilTurn != null)) this.specialTiles = this.specialTiles.filter((t) => t.untilTurn == null || t.untilTurn > this.turnCount);   // 魂の残り香が消える
    this.checkRevealStairs();
    this.checkAmbush();   // 挟み撃ちの通路（2026-12-02）
    this.refresh();
    this.busyTotal = this.combat.actedThisTurn ? this.B.explore.combatSec : this.B.explore.moveSec;
    this.busySec = this.busyTotal;
    this.alliesAct(swappedAlly);
    this.adventurersAct(swappedAlly);
    this.combat.stage.newTurn();
    this.enemiesAct(false, () => this.finishHeroTurn());
  }

  finishHeroTurn() {
    this.combat.endTurn();
    this.checkFloorPressure();
    this.tickPursuer();
    tickFloorWaves(this);   // 待っていた子が、段階的に入ってくる（2026-12-04）
    this.tickReinforce();
    this.tickNight();
    this.tickBrothel();   // 大娼館：扉を通った子・…
    this.combat.bonds.tryStart(1);
    this.emit('turn', this.turnCount);

    if (this.combat.defeated) this.handleDefeat();
    this.emit('heroTurnDone');
    this.turnStun = this.combat.stunTurns > 0;   // 接敵していなくて「自分のターン」を出さないときも、ここで決める
    if (!this.combat.bound && !this.combat.defeated) {
      this.combat.planIntents();   // 次の敵ターンの行動を決めて、頭上に予告する
      this.combat.comboChain = 0;
      // 限界（2026-12-01。combatLimit.js）：歩いたあとは、足がもつれて、もう 1 ターン（女の子だけが動く）
      if (this.limitSlowPending && (this.combat.limitOn?.() || this.slowByDomain) && !this.combat.solo) {
        this.limitSlowPending = false;
        if (this.slowByDomain) this.combat.domainSlowFx?.(); else this.combat.limitSlowFx?.();
        this.slowByDomain = false;
        this.endHeroAction(null);
        return;
      }
      this.limitSlowPending = false;
      this.slowByDomain = false;
      this.startHeroTurn(false);
    }
    this.limitSlowPending = false;
    this.slowByDomain = false;
  }

  // 歩数地図を使って、主人公へ1歩近づく。動けたら true
  stepToward(unit) {
    const w = this.map.w;
    const walkable = (x, y) => {
      if (!this.walk(x, y) || this.safeBlocked(unit, x, y)) return false;
      const other = this.unitAt(x, y);
      return !other || other === unit || other === this.hero;
    };
    const dist = this.climbDistances(walkable, this.hero.tx, this.hero.ty);   // 2026-12-11：段差は、段・梯子から（壁のような段差をよじ登らない）
    const currentDist = dist[unit.ty * w + unit.tx];
    if (currentDist <= 0) return false;
    let best = null;
    let bestDist = currentDist;
    for (const d of DIRS8) {
      const nx = unit.tx + d.dx;
      const ny = unit.ty + d.dy;
      if (!this.map.inBounds(nx, ny) || (nx === this.hero.tx && ny === this.hero.ty)) continue;   // となりまで来たら、主人公のマスへは入らない（2026-12-24）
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
  }

  // (tx, ty) のマスへ 1 歩近づく（背後取りが回り込むとき）。動けたら true
  stepTowardTile(unit, tx, ty) {
    const w = this.map.w;
    const walkable = (x, y) => {
      if (!this.walk(x, y) || this.safeBlocked(unit, x, y)) return false;
      const other = this.unitAt(x, y);
      return !other || other === unit;
    };
    const dist = this.climbDistances(walkable, tx, ty);
    const cur = dist[unit.ty * w + unit.tx];
    if (cur <= 0) return false;
    let best = null;
    let bestDist = cur;
    for (const d of DIRS8) {
      const nx = unit.tx + d.dx;
      const ny = unit.ty + d.dy;
      if (!this.map.inBounds(nx, ny) || (nx === this.hero.tx && ny === this.hero.ty)) continue;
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
  }

  /**
   * 主人公へ近づく 1 手（戦い方ごとの歩き方。battle/enemyStyle.js）
   *   どっしり：ときどき休む／気まぐれ：ふらつく／群れたがり：仲間のそばへ／背後取り：背中側へ回り込む／せっかち：2 歩
   */
  styleMove(e) {
    if (this.combat.herdMove?.(e)) return true;   // 追い込み漁・階段の見張り（2026-11-30。combatSpite.js）
    const S = styleCfg(this.B, e);
    const id = S?.id;
    const hero = this.hero;
    if (id === 'tank') {
      e.styleSteps = (e.styleSteps ?? 0) + 1;
      if (e.styleSteps % S.restEvery === 0) return false;   // ひと休み
    }
    if (id === 'tease' && Math.random() < S.driftChance) {
      this.wanderStep(e);
      return true;
    }
    if (id === 'pack' && this.enemyDist(e) > 2 && Math.random() < S.gatherChance) {
      const others = this.units.filter((u) => u !== e && u.kind === 'enemy' && u.hp > 0);
      if (!others.some((u) => chebyshev(u.tx, u.ty, e.tx, e.ty) <= S.gatherRange)) {
        const ally = others.filter((u) => chebyshev(u.tx, u.ty, e.tx, e.ty) <= 10)
          .sort((a, b) => chebyshev(a.tx, a.ty, e.tx, e.ty) - chebyshev(b.tx, b.ty, e.tx, e.ty))[0];
        if (ally && this.stepTowardUnit(e, ally)) return true;
      }
    }
    if (id === 'stalker' && chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= S.backRange) {
      const bx = hero.tx - (hero.dir?.dx ?? 0);
      const by = hero.ty - (hero.dir?.dy ?? 1);
      if (!(e.tx === bx && e.ty === by) && this.walk(bx, by) && !this.unitAt(bx, by) && this.stepTowardTile(e, bx, by)) return true;
    }
    const moved = this.stepToward(e);
    if (this.hunterExtraStep(e)) return true;
    if (id === 'rush' && moved && chebyshev(e.tx, e.ty, hero.tx, hero.ty) >= S.extraStepFrom) this.stepToward(e);
    return moved;
  }

  /** 待ち伏せの子が飛び出す（主人公が近くに来た・叩かれた） */
  springAmbush(e) {
    const S = styleCfg(this.B, e);
    if (S?.id !== 'ambush' || e.ambushSprung) return false;
    e.ambushSprung = true;
    e.ambushPounce = true;   // 最初の一手は、捕まえにくる
    e.intent = null;         // 「様子見」の予告は取り消して、その場で決め直す
    const c = this.combat;
    if (this.map.isVisible(e.tx, e.ty)) {
      const th = c.theme(e);
      c.fx({ type: 'callout', x: c.body(e).x, y: c.head(e).y - 30, text: '！♡', color: th.main, size: 30, life: 1.0, rise: 14 });
      c.emit('se', { id: 'warning', tx: e.tx, ty: e.ty });
      c.emit('log', 'ambushSprung', { name: e.name });
    }
    for (let i = 0; i < (S.pounceSteps ?? 0); i++) if (this.enemyDist(e) > 1) this.stepToward(e);
    return true;
  }

  // 拘束を仕掛けられる前後左右のマスへ、壁と他ユニットを避けて近づく。
  stepTowardBindPosition(unit) {
    const hero = this.hero;
    const w = this.map.w;
    const h = this.map.h;
    const occupied = (x, y) => {
      const other = this.unitAt(x, y);
      return other && other !== unit;
    };
    const walkable = (x, y) => this.walk(x, y) && !occupied(x, y) && !this.safeBlocked(unit, x, y);
    let best = null;

    for (const d of [{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }]) {
      const tx = hero.tx + d.dx;
      const ty = hero.ty + d.dy;
      if (!this.map.inBounds(tx, ty) || !this.walk(tx, ty) || occupied(tx, ty)) continue;
      if (!reachOk(this.map, tx, ty, hero.tx, hero.ty)) continue;   // 2026-12-11：高さの上で触れ合えないマス（高台の上と下）からは、拘束できない

      const dist = this.climbDistances(walkable, tx, ty);
      const currentDist = dist[unit.ty * w + unit.tx];
      if (currentDist <= 0) continue;
      if (!best || currentDist < best.distance) best = { dist, distance: currentDist };
    }
    if (!best) return false;

    for (const d of DIRS8) {
      const nx = unit.tx + d.dx;
      const ny = unit.ty + d.dy;
      if (!this.map.inBounds(nx, ny) || occupied(nx, ny)) continue;
      if (!canStep(walkable, unit.tx, unit.ty, d.dx, d.dy) || !climbOk(this.map, unit.tx, unit.ty, nx, ny)) continue;
      if (best.dist[ny * w + nx] !== best.distance - 1) continue;
      unit.moveTo(nx, ny);
      this.emit('unitStep', unit);
      return true;
    }
    return false;
  }

  alliesAct(skip) {
    const hero = this.hero;
    for (const u of this.units) {
      if (u.kind !== 'ally') continue;
      if (this.combat.allyAct(u)) continue;
      if (u === skip) continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) >= 2) this.stepToward(u);
      else u.setDir(hero.tx - u.tx, hero.ty - u.ty);
    }
  }

  // ---- 冒険者（味方の NPC。data/adventurers.js / battle/combatAdventurer.js）----
  // 階の始まり：ときどき、敵が複数いる所のそばに居合わせる
  spawnAdventurers() {
    const R = this.B.adventurer;
    if (!R || this.arena || Math.random() >= R.spawnChance) return;
    const enemies = this.units.filter((u) => u.kind === 'enemy');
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
          if (d < R.minHeroDist) continue;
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
  }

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
          if (chebyshev(x, y, this.hero.tx, this.hero.ty) < 2) continue;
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
  }

  spawnAdventurer(def, x, y) {
    const [lo, hi] = advRank(def, this.B).level ?? this.B.adventurer.level;
    const level0 = lo + Math.floor(Math.random() * (hi - lo + 1));
    const a = this.spawn({ kind: 'adventurer', speciesId: def.id, name: def.name, spriteId: def.id, color: '#9fe3ff', level: level0 }, x, y);
    a.adv = { def, vigor: 1, level0, binders: [], down: 0, stun: 0, met: false };
    return a;
  }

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
  }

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
      if (!this.map.inBounds(nx, ny) || this.unitAt(nx, ny) || !canStep(this.walk, a.tx, a.ty, d.dx, d.dy) || !climbOk(this.map, a.tx, a.ty, nx, ny) || this.safeBlocked(a, nx, ny)) continue;
      const f = far(nx, ny);
      const hd = this.heroDist?.[ny * w + nx] ?? 99;
      if (f < now || (f === now && hd >= here)) continue;
      if (!best || f > best.f || (f === best.f && hd < best.hd)) best = { x: nx, y: ny, f, hd };
    }
    if (!best) return false;
    a.moveTo(best.x, best.y);
    this.emit('unitStep', a);
    return true;
  }

  // target（ユニット）へ 1 歩近づく。もう隣なら動かない。動けたら true
  stepTowardUnit(unit, target) {
    if (chebyshev(unit.tx, unit.ty, target.tx, target.ty) <= 1) return false;
    const w = this.map.w;
    const walkable = (x, y) => {
      if (!this.walk(x, y) || this.safeBlocked(unit, x, y)) return false;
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
  }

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
  }

  // 狩猟本能（堕ちた猫耳の冒険者）：獲物がまだ離れていれば、もう 1 歩
  hunterExtraStep(e, prey = null) {
    const swift = eliteHas(e, 'swift');   // エリートの俊足も、同じく 2 歩
    if (!hasAbility(e, 'hunter') && !swift) return false;
    const target = prey ?? this.hero;
    const from = swift ? this.B.elite.traits.swift.extraStepFrom : this.B.fallenAbility.hunter.extraStepFrom;
    if (chebyshev(e.tx, e.ty, target.tx, target.ty) < from) return false;
    return prey ? this.stepTowardUnit(e, prey) : this.stepToward(e);   // 見た目は、ターンの始まりから 2 マスぶんをひと続きに動く
  }

  // 吸い尽くされた冒険者：男は去り、女の子は堕ちて敵になる
  finishAdventurer(a) {
    const c = this.combat;
    const st = a.adv;
    const { tx, ty } = a;
    this.removeUnit(a);
    if (st.def.fallenId) {
      const e = this.spawnEnemy(st.def.fallenId, tx, ty, st.fallLevel ?? null);
      if (e) {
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

  // 拘束と近接攻撃は前後左右の隣接だけを届く距離とする。
  enemyDist(e) {
    const hero = this.hero;
    const dx = Math.abs(e.tx - hero.tx);
    const dy = Math.abs(e.ty - hero.ty);
    // 2026-12-11：となりでも、高さの上で触れ合えない（高台の上と下・回廊と下の床）なら、触れる技は届かない（離れて使う技は、届く）
    if (dx <= 1 && dy <= 1 && !reachOk(this.map, e.tx, e.ty, hero.tx, hero.ty)) return 2;
    if (dx === 1 && dy === 1) return 1;
    if (dx + dy === 1) return canStep(this.walk, e.tx, e.ty, hero.tx - e.tx, hero.ty - e.ty) ? 1 : 2;
    return Math.max(dx, dy);
  }

  enemiesAct(boundPhase = false, onDone = null) {
    const list = this.units.filter((u) => u.kind === 'enemy');
    this.combat.phaseSerial = (this.combat.phaseSerial ?? 0) + 1;   // 敵の番の通し番号（連携攻撃で動いた相方は、この番ではもう動かない）
    this.enemyPhase = new EnemyPhase({
      units: list,
      isPresent: (enemy) => this.units.includes(enemy),
      act: (enemy) => {
        this.actEnemy(enemy, boundPhase);
        this.safeRoomBounce(enemy);   // セーフティルーム：結界の中に入った子は、弾き出される
        this.applyHiding();   // 動いたあとも、隠れんぼの子は見えないまま
      },
      shouldStop: () => Boolean(this.combat.defeated) || (!boundPhase && Boolean(this.combat.bound)),
      isBusy: () => this.combat.director.busy() || Boolean(this.combat.choice) || Boolean(this.combat.solo) || Boolean(this.combat.sandwich) || this.combat.stage.blocksPhase(),
      onDone: () => {
        this.enemyPhase = null;
        onDone?.();
      }
    });
    this.enemyPhase.pump();
  }

  phaseBusy() {
    return Boolean(this.enemyPhase) || Boolean(this.defeatSeq) || Boolean(this.clearSeq) || Boolean(this.combat.rangedPull) || Boolean(this.combat.solo) || Boolean(this.combat.sandwich);   // 挟まれているあいだは、動けない
  }

  updatePhase() {
    this.enemyPhase?.pump();
  }

  // そのマスが、見えているマスから r マス以内か
  nearSight(x, y, r) {
    if (this.map.isVisible(x, y)) return true;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= this.map.w || ny >= this.map.h) continue;
        if (this.map.isVisible(nx, ny)) return true;
      }
    }
    return false;
  }

  wanderStep(e) {
    const d = DIRS8[Math.floor(Math.random() * DIRS8.length)];
    const nx = e.tx + d.dx;
    const ny = e.ty + d.dy;
    if (canStep(this.walk, e.tx, e.ty, d.dx, d.dy) && !this.unitAt(nx, ny) && climbOk(this.map, e.tx, e.ty, nx, ny) && !this.safeBlocked(e, nx, ny)) {   // 2026-12-11：段差は、段・梯子から
      e.moveTo(nx, ny);
      this.emit('unitStep', e);
    }
  }

  actEnemy(e, boundPhase) {
    const D = this.dcfg;
    const w = this.map.w;
    if (this.combat.bound?.binders.some((b) => b.unit === e) || this.combat.defeated) return;
    if (e.fxLabHold || this.arena?.fxLab) return;   // 技の回想（2026-12-18。battle/fxLab.js）：見せる子は、ボタンで技を出すまで動かない。技で出てきた分身・呼ばれた子も
    if (this.safeRoomEnemyTurn(e, boundPhase)) return;   // セーフティルーム：主人公が結界の中なら、手を出せない
    // 相方とチャームポイントをこすり合わせている間は、動かない
    if (e.bonding) return;
    if (e.allyRub) return;   // エロ味方とこすり合わせている間も（2026-12-10。combatLewdAlly.js）
    // 冒険者を吸っている最中は、何よりも先に、その場で吸い続ける（2026-12-01：前は、こぼれ拾い・組の動き・女の子ごとのしくみなどが先に動いて、
    //   冒険者から離れてしまい、捕まえた次の番に拘束が解けていた）
    if (e.npcHold && this.huntAdventurer(e, boundPhase)) return;
    if (this.combat.baitHidden?.(e)) return;   // 弱そうな子の巣に、隠れて待っている（2026-12-08。combatBait.js）
    if (!boundPhase && this.combat.baitAct?.(e)) return;   // 弱そうな子：怯えて、巣へ逃げる
    if (!boundPhase && this.combat.fakeSosHold?.(e)) return;   // 偽の SOS：印のまわりに隠れて、待っている（2026-12-03）
    if (this.combat.refAct?.(e, boundPhase)) return;   // 契約の子・鍵の持ち主（2026-12-12。combatRefTricks.js）
    if (!boundPhase && this.combat.huntAct?.(e)) return;   // 誘惑して狩る：逃げる子・看病している子・お腹を空かせた子（2026-12-07。combatHunt.js）
    if (!boundPhase && this.combat.schemeAct?.(e)) return;   // 連携の企み（呼ぶ・作戦会議・追い込み。2026-12-07）
    if (!boundPhase && this.combat.rescueGuardHold?.(e)) return;   // 救出の見張り：主人公が近づくまで、持ち場に（2026-12-03）
    if (this.combat.companionFallenAct?.(e, boundPhase)) return;   // 堕ちた仲間：献上しに行く・奪った力（2026-12-05。combatFallenTribute.js）
    if (this.combat.girlOtherAct?.(e)) return;   // ほかの子のしくみ（2026-12-01：同期した人形のもとへ寄って、いちゃいちゃ）
    // 繁華街：座っている子・うたた寝の子・踊っている子（combatDistrict.js）
    if (this.combat.districtAct?.(e, boundPhase)) return;
    if (e.stunTurns > 0) {
      e.stunTurns -= 1;   // ひるみ中は動かない
      return;
    }
    if (this.combat.kneadAct?.(e, boundPhase)) return;   // もみほぐし：となりの、手つきのやさしい子（2026-12-15。combatKnead.js）
    if (this.combat.finSuckAct?.(e, boundPhase)) return;   // 必殺ゲージに吸いつく：口の子（2026-12-16。combatFinSuck.js）
    if (this.combat.tentacleAct?.(e, boundPhase)) return;   // 触手：魔法陣から、レベルの宝石・ウェブに吸いつく（2026-12-17。combatTentacle.js）
    if (this.combat.kickAct?.(e, boundPhase)) return;   // 金的：足技の子が構えて、次の番に蹴り上げる（2026-12-15。combatKick.js）
    if (this.combat.otamaAct?.(e, boundPhase)) return;   // おたま肥大魔法：魔法を使う子が、近くから唱える（2026-12-15。combatOtama.js）
    if (this.combat.warpAct?.(e)) return;   // 予告したワープ：その子の行動として、印のマスへ引き寄せる（2026-12-01。combatDomain.js）
    // 大娼館：お出迎えの列の子は、主人公が前を通るまで並んで待つ。前を向いて通ると見せつけ、背を向けると後ろから
    if (e.greeter && !e.greeterFree) {
      const hero = this.hero;
      if (e.hp < e.maxHp) e.greeterFree = true;
      else if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) { e.setDir?.(0, 1); return; }
      else {
        e.greeterFree = true;
        const back = (e.tx - hero.tx) * (hero.dir?.dx ?? 0) + (e.ty - hero.ty) * (hero.dir?.dy ?? 0) < 0;
        if (!back && !boundPhase && !this.combat.bound) {
          this.combat.showOff(e);
          return;
        }
      }
    }
    // 格子見世：格子の向こうの子は、格子が壊れるまで出てこない（見せつけ・遠くからの技はしてくる）
    // すり抜けの技などで格子の外へ出てしまった子は、もう閉じ込められていない
    if (e.caged) {
      const r = this.map.rooms[e.cageRoom];
      if (!r || e.tx < r.x || e.tx >= r.x + r.w || e.ty < r.y || e.ty >= r.y + r.h) e.caged = false;
    }
    if (e.caged && !boundPhase) {
      const dist = this.enemyDist(e);
      const seen = this.map.isVisible(e.tx, e.ty);
      if (seen) this.combat.enemyDecide(e, { dist, sees: seen });
      return;
    }
    if (this.combat.earLockActs?.(e)) return;   // 耳拘束：吸い付いている子は、キスし続けている（自分の番に何もしない）
    if (boundPhase && this.combat.spillBindAct?.(e)) return;   // こぼれ拘束：拘束に加わっていない子は、こぼれた雫を拾いに来る（combatSpill.js）
    if (!boundPhase && this.combat.spillFirst?.(e, this.enemyDist(e))) return;   // 踏みこぼし：シーフ系統は、何より先にこぼれを拾いに行く
    if (!boundPhase && this.combat.sigAct?.(e)) return;   // 看板の攻め：跳び上がっている・余韻への追い打ち
    if (!boundPhase && this.combat.girlAct?.(e)) return;   // 女の子ごとのしくみ（盗んで逃げる・透明化 など）
    if (!boundPhase && this.combat.comboTactic?.(e)) return;   // 女の子の組：組ごとの動き方（挟み撃ち・囮・護衛・追い込み・波状・待ち伏せ・鎖・つけ回し・取り囲み・押しくら）
    if (!boundPhase) this.combat.synergyAct?.(e);   // 相乗効果：追い込み
    this.combat.fallenAbilityTurn(e);   // 堕ちた子の能力（堕天の祝福）
    this.combat.eliteTurn(e);           // エリートの能力（魅惑の香・呼び声）
    if (!boundPhase && e.watchPost && !this.arena && this.castleWatchTurn(e)) return;   // 淫魔城の大階段の見張り（2026-12-05）
    if (!boundPhase && eliteHas(e, 'stairGuard') && this.map.stairs && !this.arena) {
      // 階段番：主人公が階段に近づくまで、階段のそばで待つ
      const s = this.map.stairs;
      const G = this.B.elite.traits.stairGuard;
      if (chebyshev(this.hero.tx, this.hero.ty, s.x, s.y) > G.guardRange) {
        if (chebyshev(e.tx, e.ty, s.x, s.y) > G.stayDist) this.stepTowardUnit(e, { tx: s.x, ty: s.y });
        return;
      }
    }
    // 冒険者：吸っている最中なら吸い続ける。狙っているなら、近づいて捕まえる
    if (this.huntAdventurer(e, boundPhase)) return;
    let dist = this.enemyDist(e);
    const seen = this.map.isVisible(e.tx, e.ty);
    const pathDist = this.heroDist[e.ty * w + e.tx];
    // 待ち伏せ：主人公が近くに来るまで、じっとしている（来たら飛び出す）
    if (ambushWaiting(this.B, e, dist)) {
      if (seen) e.setDir?.(this.hero.tx - e.tx, this.hero.ty - e.ty);
      return;
    }
    if (this.springAmbush(e)) dist = this.enemyDist(e);
    // 吹き抜けの大広間：回廊の子は、主人公が 1 階にいるあいだ、その場から撃つだけ（歩かない）
    if (e.perch && !this.perchReleased(e)) {   // 2026-12-02：高台の狙撃も（同じ高さに上がるまで）
      if (seen) {
        e.setDir?.(this.hero.tx - e.tx, this.hero.ty - e.ty);
        if (!boundPhase) this.combat.enemyDecide(e, { dist, sees: seen });   // 届く技があれば撃つ（歩く答えは、無視）
      }
      return;
    }
    // 時限の印：発動する番なら、それで終わり
    if (!boundPhase && this.combat.fireTimed(e)) return;
    if (!boundPhase && this.combat.collectLoan(e)) return;   // 貸し付けの取り立て
    if (!boundPhase && this.combat.continueCharge(e)) return;   // 溜めの大技：溜めている間は、ほかの行動をしない
    const style = styleCfg(this.B, e);
    // 見えていて近い敵に加え、声を聞きつけた敵と、拘束中に近くにいる敵も、主人公へ向かってくる
    // カモ度「いいカモ」：見えていなくても居場所が分かり、すり寄ってくる
    const kamo = !boundPhase && Boolean(this.combat.kamoAware?.(e, pathDist));
    if (kamo) this.combat.kamoNotice(e, seen);
    // 草むらに隠れていると、近くに来るまで気づかれない（草原）
    // スキル「気配消し」：隣に来るまで気づかれない
    const sneak = this.combat.buffs?.has?.('stealth');
    const hide = sneak ? 1 : this.map.inTallGrass?.(this.hero.tx, this.hero.ty) ? this.B.stages?.[this.map.stageId]?.tallGrass?.hideAggro : null;
    const aware = (seen && pathDist >= 0 && pathDist <= (hide != null ? Math.min(hide, D.aggroRange) : D.aggroRange))
      || (e.lured && pathDist >= 0)
      || (e.bellTurn != null && (this.turnCount ?? 0) - e.bellTurn <= 1 && pathDist >= 0)   // 鈴の音を聞いた（2026-11-30。combatTactics.bellStep）
      || (boundPhase && pathDist >= 0 && pathDist <= D.bindAggroRange)
      || (style?.id === 'cling' && !boundPhase && pathDist >= 0 && pathDist <= D.aggroRange + style.aggroAdd)   // べったり：遠くからでもついてくる
      || kamo;
    // 経験値の匂い：絶頂が近いほど・経験値が多いほど、遠くの子も嗅ぎつける
    const scent = this.combat.scentRange();
    const scented = !aware && !sneak && scent > 0 && pathDist >= 0 && pathDist <= scent;
    // 見つかった瞬間（2026-11-29。combatThreat.noticeCheck）：初めて気づいた子は「♡！」で、この番は止まる
    if (!boundPhase && this.combat.noticeCheck?.(e, { aware, seen, dist, kamo })) return;
    if (scented) this.combat.sniffed(e, { visible: this.map.isVisible(e.tx, e.ty) || this.nearSight(e.tx, e.ty, 1) });

    if (boundPhase && this.combat.bound) {
      // 拘束中に寄ってくるのは、見えている範囲から少し（joinSightMargin マス）の敵だけ。遠くの敵は気づかない
      const near = pathDist >= 0 && this.nearSight(e.tx, e.ty, (this.B.bound.joinSightMargin ?? 3) + (style?.joinMarginAdd ?? 0));   // 群れたがりは、少し遠くからも加わりに来る
      const boundAware = (near && (seen || e.lured || pathDist <= D.bindAggroRange + (this.B.bound.joinSightMargin ?? 3))) || scented;
      const diagonal = Math.abs(e.tx - this.hero.tx) === 1 && Math.abs(e.ty - this.hero.ty) === 1;
      if (diagonal && this.stepTowardBindPosition(e)) {
        // 拘束位置へ移動して同じ行動内で演出に入るため、移動前座標への補間を止める。
        //   2026-12-11：段差を回りこむと、1 歩では着かない。着いたとき（触れ合える）だけ
        if (this.enemyDist(e) <= 1) {
          e.fromX = e.tx;
          e.fromY = e.ty;
          this.combat.tryUnite(e);
        }
      }
      else if (dist <= 1) this.combat.tryUnite(e);
      else if (boundAware) {
        if (chebyshev(e.tx, e.ty, this.hero.tx, this.hero.ty) === 1) this.stepTowardBindPosition(e);
        else this.stepToward(e);
      } else if (Math.random() < D.wanderChance) this.wanderStep(e);
      return;
    }

    // 匂いを嗅ぎつけた子は、見えていなくても寄ってくる
    if (scented && dist > 1) {
      if (this.combat.shooterRest?.(e, dist)) return;   // 遠距離攻撃の子は、控えめに（2026-11-29）
      this.stepToward(e);
      this.hunterExtraStep(e);
      return;
    }
    if (aware || dist <= 1) {
      const diagonal = Math.abs(e.tx - this.hero.tx) === 1 && Math.abs(e.ty - this.hero.ty) === 1;
      if (diagonal && this.stepTowardBindPosition(e)) {
        // 同じ行動で技を始めるので、技の演出中は到着位置に固定する。
        //   2026-12-11：段差を回りこむと、1 歩では着かない。着いたとき（触れ合える）だけ技に入る
        if (this.enemyDist(e) <= 1) {
          e.fromX = e.tx;
          e.fromY = e.ty;
          this.combat.enemyDecide(e, { dist: 1, sees: seen, bindImmediately: true });
        }
        return;
      }
      const act = this.combat.enemyDecide(e, { dist, sees: seen, bindImmediately: diagonal });
      if (act === 'retreat') {
        this.fleeStep(e, [this.hero]);   // 間合い取り・恥ずかしがり：下がる
        return;
      }
      if (act === 'move') {
        if (this.combat.shooterRest?.(e, dist)) return;   // 遠距離攻撃の子は、その場で撃つ・ゆっくり寄る（2026-11-29）
        this.styleMove(e);
        // いいカモ：離れていれば、もう 1 歩すり寄る
        if (kamo && chebyshev(e.tx, e.ty, this.hero.tx, this.hero.ty) >= this.B.kamo.rushFrom && this.stepToward(e)) {
          if (this.map.isVisible(e.tx, e.ty)) this.combat.kamoRushFx(e);
        }
      }
      return;
    }
    if (Math.random() < D.wanderChance) this.wanderStep(e);
  }
  // ---- 床に落ちている物 ----
  // お金は拾う。装備は「調べる」（画面で、装備するか選ぶ。main.js の pickupEquip）
  checkPickup(x, y) {
    const pk = this.pickups?.find((p) => p.x === x && p.y === y);
    if (!pk) return;
    if (pk.kind === 'levelPotion') {   // セーフティルームのレベルもどし薬（2026-12-12）
      this.drinkSafePotion(pk);
      return;
    }
    if (pk.kind === 'gold') {
      this.pickups = this.pickups.filter((p) => p !== pk);
      const b = this.combat.body(this.hero);
      const mul = hasBlessing(this.save.persistent, 'sweetCoins') ? 1.3 : 1;   // 堕ち度の恩恵「甘い小銭」
      this.combat.eco.gainGold(pk.amount * mul, b.x, this.combat.head(this.hero).y - 10);
      this.emit('pickupGold', pk);
      if (pk.bait) this.combat.districtBait?.(pk);   // 繁華街：囮の金貨
      return;
    }
    if (pk.kind === 'treat') {
      // トレーナーのごほうび（2026-12-01）：拾うと、なつき度が上がり、その場で捕まる
      this.pickups = this.pickups.filter((p) => p !== pk);
      pickTreat(this.combat, pk);
      return;
    }
    if (pk.kind === 'catYarn') {
      // 毛糸玉の罠（2026-12-03。生意気なネコメイド）：足がからまり、飛びこんできた胸で押しつけられ、両耳をなめられる
      this.pickups = this.pickups.filter((p) => p !== pk);
      pickCatYarn(this.combat, pk);
      return;
    }
    if (pk.kind === 'brattyBait') {
      // おあずけの雫（2026-12-01。生意気なネコメイド）：踏めば雫は戻る。彼女がとなりにいれば、そのまま胸でおさえこまれる
      this.pickups = this.pickups.filter((p) => p !== pk);
      pickBrattyBait(this.combat, pk);
      return;
    }
    if (pk.kind === 'chest') {
      // 宝箱：開けると、レリックを 1 つ選べる（battle/combatRunSkill.js の openChest）
      this.pickups = this.pickups.filter((p) => p !== pk);
      if (pk.fox != null) { foxTrickTriggered(this.combat, pk); return; }   // 千年の狐の、化かしの宝箱（2026-12-01）
      if (pk.item?.tier === 'gold') this.combat.openGoldChest?.();
      else this.combat.openChest?.();
      return;
    }
    this.emit('pickupEquip', pk);
  }

  /** 調べた装備をどうするか：'equip' / 'bag' / 'leave' */
  resolvePickup(pk, choice) {
    if (!this.pickups?.includes(pk) || choice === 'leave') return { ok: false };
    const hero = this.save.currentRun.hero;
    let res = { ok: true };
    if (pk.kind === 'weapon') {
      // 砥石：いまの武器が +plus
      if (choice !== 'equip') return { ok: false };
      hero.weaponPlus = (hero.weaponPlus ?? 0) + (pk.item.plus ?? 1);
      this.pickups = this.pickups.filter((p) => p !== pk);
      res.message = `砥石で、${this.B.weapons[hero.weapon]?.name ?? '武器'}が +${hero.weaponPlus} になった（攻撃力 +${this.B.weapons.plusAttack * (pk.item.plus ?? 1)}）`;
    } else {
      // 武器・防具：拾ったときだけ持ち替えられる
      if (choice !== 'equip') return { ok: false };
      res = this.combat.eco.equipPicked(pk.item);
      this.pickups = this.pickups.filter((p) => p !== pk);
    }
    this.combat.emit('persist');
    return res;
  }

  // 冒険が終わった：余ったお金を、雪辱ポイントに換える
  cashOutGold(reason) {
    const run = this.save.currentRun;
    const gold = Math.max(0, Math.floor(run.gold ?? 0));
    const rp = Math.floor((gold / this.B.pickups.goldPerRp) * heroRpMul(this.save.persistent, this.B));   // 雪辱の心得
    if (rp > 0) this.save.persistent.rp = (this.save.persistent.rp ?? 0) + rp;
    run.gold = 0;
    if (gold > 0) this.emit('goldCashOut', { gold, rp, reason });
    // レリック（2026-11-24）：持っていた分を、雪辱ポイントに換えて 0 に
    const n = (run.relics ?? []).length;
    const rrp = Math.floor(relicRpValue(run, this.B) * heroRpMul(this.save.persistent, this.B));
    if (rrp > 0) this.save.persistent.rp = (this.save.persistent.rp ?? 0) + rrp;
    run.relics = [];
    if (n > 0) this.emit('relicCashOut', { count: n, rp: rrp, reason });
    // レアスキル：持っていたら、ポイントに（消すのは resetRun）
    const rid = rareEquipped(this.save.persistent);
    const rarp = rid ? this.B.rareSkills.rpOnReturn : 0;
    if (rarp > 0) {
      this.save.persistent.rp = (this.save.persistent.rp ?? 0) + rarp;
      this.emit('relicCashOut', { count: 1, rp: rarp, reason, rare: RARE_SKILLS[rid]?.name });
    }
    return rp + rrp + rarp;
  }

  // ---- 敗北 ----
  // ステップ2では、学習を記録して、新しいランを1階から始める（リザルトは後のステップ）
  // 倒れたあと、敵が経験値を吸い尽くす演出を見せてから、新しいランを始める
  handleDefeat() {
    if (this.defeatSeq) return;
    this.defeatSeq = true;
    this.emit('defeatStart');   // 画面が、だんだん暗くなっていく（main.js の暗転）
    // 吸い尽くされたあと、真っ暗になってから回想へ（暗転が無いとき＝テストでは、すぐ）
    const fadeThen = (fn) => (this.defeatFade ? this.defeatFade(fn) : fn());
    this.combat.defeatHarvest(() => fadeThen(() => {
      this.combat.finalizeDefeat();
      this.defeatSeq = false;
      if (this.arena) {
        this.emit('arenaExit', { reason: 'defeat' });
        return;
      }
      this.fallDecay('base');   // 拠点に戻った：堕ち度が少し醒める
      this.cashOutGold('defeat');
      this.emit('dreamCaptured', { stageId: this.save.currentRun.stageId });   // 夢魔の夢に囚われた（夢の中で一生を……）
      this.settleRunParty();   // 2026-12-11：冒険の記録を消す前に、仲間・エロ味方の行方を決める（前は消したあとで、さらわれた子が拠点に戻っていた）
      noteHeroReturnLevel(this.save, this.B);   // 2026-12-11：吸われたレベルのまま、拠点へ（僧侶ちゃんに戻してもらう）
      resetRun(this.save);
      this.combat.eco.applyNewRun();
      this.emit('runReset');   // 次の冒険は、拠点の「ダンジョンに入る」から
    }));
  }

  /**
   * 冒険の終わり（負けた・撤退・クリア）：冒険の記録（currentRun）を作り直す前に、同行した仲間とエロ味方の行方を決める（2026-12-11）。
   *   さらわれたまま・連れ去られた仲間は、もういない（persistent に残る）。結果は combat.pendingSettle に置き、拠点に戻ったときに main.js が使う
   */
  settleRunParty() {
    const c = this.combat;
    if (!c || c.pendingSettle) return;
    c.companionsTakenAtEnd?.();   // 捕まったまま・連れ去られる途中の仲間は、戻らない（2026-12-11）
    const lewdWent = c.lewdAllySettle?.() ?? [];
    const settle = c.companionsSettle?.() ?? { lost: [], went: [] };
    c.pendingSettle = { lewdWent, settle };
  }

  // 堕ち度が醒める：次の階へ・クリア・拠点へ戻るたびに 1 段階下がる
  fallDecay(reason) {
    const p = this.save.persistent;
    const before = corruptionState(p).level;
    const d = decayCorruption(p);
    if (!d) return;
    const after = corruptionState(p).level;
    this.emit('fallDecay', { reason, from: before, to: after, name: CORRUPTION.names[after] || 'なし', points: -d });
  }

  // ---- 階段 ----
  /** 隠れんぼ（エリート）：離れている子のいるマスは見えない（minimap にも映らない：u.hiding） */
  applyHiding() {
    const m = this.map;
    if (!m?.visible) return;
    for (const i of this.hiddenTiles ?? []) m.visible[i] = 1;
    this.hiddenTiles = [];
    const R = this.B.elite.traits.hide.range;
    const h = this.hero;
    for (const u of this.units) {
      if (u.kind !== 'enemy') continue;
      u.hiding = u.hp > 0 && ((u.sosHide && this.fakeSos) || (u.baitHide && this.baitPlan) || (eliteHas(u, 'hide') && chebyshev(u.tx, u.ty, h.tx, h.ty) > R));   // sosHide：偽の SOS の罠に隠れている（2026-12-03）
      if (!u.hiding) continue;
      for (const [x, y] of [[u.tx, u.ty], [u.fromX ?? u.tx, u.fromY ?? u.ty]]) {
        const i = y * m.w + x;
        const other = this.units.some((o) => o !== u && o.tx === x && o.ty === y);   // ほかの子・主人公のいるマスまで隠さない
        if (m.visible[i] && !other) {
          m.visible[i] = 0;
          this.hiddenTiles.push(i);
        }
      }
    }
  }

  descend() {
    if (this.pendingDetour) return;   // 寄り道を選んでいる最中
    if (!this.arena && this.castleClimb()) return;   // 淫魔城の下の階：大階段で、上の階へ（2026-12-05）
    if (!this.arena && this.combat.stairToll?.()) return;   // 階段番のエリート：一度だけ引き止められる
    this.combat.floorExit();   // 特別な階を抜けたご褒美
    if (this.arena) {
      this.emit('arenaExit', { reason: 'exit' });
      return;
    }
    const run = this.save.currentRun;
    if (run.floor < this.dcfg.floorsPerDungeon) this.rememberPursuer();   // いちばん吸った子は、次の階まで追ってくる
    this.fallDecay(run.floor >= this.dcfg.floorsPerDungeon ? 'clear' : 'floor');   // 一時状態・蓄積デバフのゲージは、次の階の始まりに戻る
    if (run.floor < this.dcfg.floorsPerDungeon) this.coolDensity();
    if (run.floor >= this.dcfg.floorsPerDungeon) this.clearDungeon();
    else if (this.handlers.get('detour')?.size) {
      // 寄り道を選んでから、次の階へ（選ぶ画面が無いとき＝シミュレーターなどは、そのまま降りる）
      const terrains = this.terrainOptions(run.floor + 1);
      const exits = this.exitOptions(terrains);
      this.pendingDetour = { floor: run.floor + 1, options: this.detourOptions(), terrains, exits };
      this.emit('detour', { options: this.pendingDetour.options, floor: run.floor + 1, terrains, exits });
    } else this.startFloor(run.floor + 1);
  }

  // ダンジョンの途中で、拠点へ戻る（撤退）。レベル・経験値・所持金はクリアと同じく持ち帰る。報酬は無い。
  // 拘束中・敗北中・敵の番・誘いや選択肢の最中は戻れない。戻れないときは理由を返す
  canRetreat() {
    const c = this.combat;
    if (c.defeated || this.defeatSeq) return '負けている最中は戻れない';
    if (c.bound) return '拘束されている間は戻れない';
    if (c.solo || c.climax?.isClimax?.()) return '果てている最中は戻れない';   // 2026-12-23：ひとりの場面が、途中のまま拠点に残っていた
    if (c.encore || c.choice || c.inviteSequence) return '誘われている最中は戻れない';
    if (this.enemyPhase) return '敵の番が終わるまで待って';
    return null;
  }

  retreatToBase() {
    const why = this.canRetreat();
    if (why) return why;
    this.fallDecay('base');
    const p = this.save.persistent;
    p.runCount += 1;
    this.cashOutGold('retreat');
    this.settleRunParty();   // 2026-12-11：冒険の記録を消す前に、仲間・エロ味方の行方を決める（前は消したあとで、さらわれた子が拠点に戻っていた）
    noteHeroReturnLevel(this.save, this.B);   // 2026-12-11：いまのレベルを持ち帰る
    resetRun(this.save);
    this.combat.eco.applyNewRun();
    // 2026-12-23：拠点の画面は、負け・クリアと同じく、片付けたあとで。前は先に出していたので、精算が 2 回走り、
    //   2 回めの結果が残って、次の冒険の精算（さらわれた仲間）が飛ばされていた
    this.emit('retreat');
    return null;
  }

  // ステージをクリアした。記録・持ち帰りをして、クリアの演出（main.js）のあとに、冒険を片付ける（finish）。
  //   2026-11-22：すぐに冒険を片付けると、拠点に戻るまでの間に、別のステージの見た目で描かれていた（一瞬ワープしたように見えた）。
  //   演出のあいだは clearSeq（入力を受けない）。dungeonClear の受け手が無い（テスト）ときは、すぐ片付ける
  clearDungeon() {
    if (this.clearSeq) return;
    const p = this.save.persistent;
    // ステージのクリア回数（次のステージが解放される）
    const sid = this.save.currentRun.stageId ?? 'dungeon';
    const hs = this.save.currentRun.hero;
    const rs = this.combat.runStats?.() ?? {};
    const summary = {
      stageId: sid, level: hs?.level ?? 1, startLevel: hs?.startLevel ?? null, peakLevel: rs.peakLevel ?? hs?.level ?? 1,
      climaxes: rs.climaxes ?? 0, expLost: rs.expLost ?? 0, floors: this.dcfg.floorsPerDungeon, gold: Math.max(0, Math.floor(this.save.currentRun.gold ?? 0)),
      rp: Math.round(this.B.baseCamp.rpOnClear * fallRpMul(p, this.B))
    };
    p.stageClears ??= {};
    p.stageClears[sid] = (p.stageClears[sid] ?? 0) + 1;
    this.emit('stageClear', { stageId: sid, count: p.stageClears[sid] });
    onDungeonClear(p, this.B);
    p.clearCount += 1;
    p.runCount += 1;
    p.rp = (p.rp ?? 0) + Math.round(this.B.baseCamp.rpOnClear * fallRpMul(p, this.B));
    this.cashOutGold('clear');
    // 最後のステージを抜けた：勇者は目を覚ます（2026-12-01：夢魔の寝室を消して、大娼館が最後に）
    if (sid === FINAL_STAGE_ID) {   // 2026-12-15：エクストラステージ（東洋の町）は数えない
      p.awakenings = (p.awakenings ?? 0) + 1;
      this.emit('awaken', { count: p.awakenings });
    }
    summary.first = (p.stageClears[sid] ?? 0) === 1;
    noteHeroReturnLevel(this.save, this.B);   // 2026-12-11：吸われたレベルのまま、拠点へ
    this.clearSeq = true;
    const finish = () => {
      if (!this.clearSeq) return;
      this.clearSeq = false;
      this.settleRunParty();   // 2026-12-11：冒険の記録を消す前に、仲間・エロ味方の行方を決める（前は消したあとで、さらわれた子が拠点に戻っていた）
      resetRun(this.save);
      this.combat.eco.applyNewRun();   // 次の冒険は、拠点の「ダンジョンに入る」から
    };
    const waits = Boolean(this.handlers.get('dungeonClear')?.size);
    this.emit('dungeonClear', { ...summary, finish });
    if (!waits) finish();
  }
}

Object.assign(Exploration.prototype, castleLevelMethods);   // 淫魔城の 2 枚の地図（2026-12-05）
Object.assign(Exploration.prototype, safeRoomMethods);   // セーフティルーム（2026-12-12。dungeon/safeRoom.js）
