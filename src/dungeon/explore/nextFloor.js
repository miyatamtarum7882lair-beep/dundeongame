// File: src/dungeon/explore/nextFloor.js
// Exploration のメソッド：次の階のマップえらび（桃色の地下迷宮・草原・繁華街・屋敷は、階段で 2 枚の札から）と、東洋の町のくじ
//   2026-12-29：「寄り道」（階段を降りるときの部屋選び）は、テンポが悪くなるので取り除いた。マップを選ばないステージは、そのまま次の階へ
import { stageCfg, stageDungeon } from '../../data/stages.js';
import { pickTerrainChoices, pickTerrain } from '../meadowTerrains.js';

/** 次の階のマップえらび */
export const nextFloorMethods = {
  /**
   * 次の階の地形の候補（2026-11-23。ステージ 2）：4 つの地形から、くじで 2 つ。どちらかを選んで降りる。
   *   最後の階（ボスの庭園）・地形の無いステージは、選ばない（空の配列）
   */
  terrainOptions(nextFloor) {
    if (stageCfg(this.B, this.save.currentRun.stageId)?.randomTerrains) return [];   // 東洋の町（2026-12-15）：札は出さない。くじ（pickEastTerrain）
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

  /** 札を選んだ：そのマップの、次の階へ（terrain：選んだ地形。候補に無ければ、1 枚目） */
  goNextFloor(terrain = null) {
    const pend = this.pendingNext;
    if (!pend) return;
    this.pendingNext = null;
    const run = this.save.currentRun;
    run.nextTerrain = pend.terrains.includes(terrain) ? terrain : pend.terrains[0];
    run.nextExit = pend.exits?.[run.nextTerrain] ?? null;   // 繁華街：札に書いてあった出口の条件
    this.startFloor(pend.floor);
  },

  /** ステージ 2 の地形を知らせる（階の始め） */
  announceTerrain(gen) {
    const SC = stageCfg(this.B, this.save.currentRun.stageId);
    const T = gen.boss ? SC.bossMap : gen.terrain && gen.terrain === SC.lastTerrain ? SC.lastFloor : SC.terrains?.[gen.terrain];
    if (!T) return;
    this.emit('log', 'girlNote', { text: `この階は「${T.label}」……${T.desc}` });
  }
};
