// File: src/dungeon/explore/detours.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：回り道と、次の階の地形えらび
import { pickDetours } from '../../data/detours.js';
import { stageCfg, stageDungeon } from '../../data/stages.js';
import { brothelChoices, chooseBrothelFloor } from '../../data/brothelFloors.js';
import { pickTerrainChoices, pickTerrain } from '../meadowTerrains.js';

/** 回り道と、次の階の地形えらび */
export const detourMethods = {
  // ---- 寄り道 ----
  /** 階段を降りるときの選択肢（拠点の強化「道しるべ」で +1） */
  detourOptions() {
    const n = this.B.detour.offer + this.B.baseUpgradeValues.detourPlus * (this.save.persistent.baseUpgrades?.detourPlus ?? 0);
    return pickDetours(n);
  },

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
  },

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
  },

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
      this.combat.offerRunSkill('誘惑の小部屋：スキルを 1 つ選ぶ');
    }
  },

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
      const foes = this.units.filter((u) => u.kind === 'enemy' && !u.comboId && !u.dojoRole && !u.boss && !u.keyHolder);   // 2026-12-28：ボス・鍵の子は減らさない（最後の階を静かな回廊にすると、4 割の冒険でボスが消えていた）
      const cut = Math.round(foes.length * DT.enemyCut);
      for (const u of foes.sort(() => Math.random() - 0.5).slice(0, cut)) this.removeUnit(u);
    }
    this.refresh();
  },

  /** ステージ 2 の地形を知らせる（階の始め） */
  announceTerrain(gen) {
    const SC = stageCfg(this.B, this.save.currentRun.stageId);
    const T = gen.boss ? SC.bossMap : gen.terrain && gen.terrain === SC.lastTerrain ? SC.lastFloor : SC.terrains?.[gen.terrain];
    if (!T) return;
    this.emit('log', 'girlNote', { text: `この階は「${T.label}」……${T.desc}` });
  }
};
