// File: tools/hero-arena.mjs
// 道具・命中・スキルのテストで、地形や敵の自動配置の影響を受けない同じ足場を使う。
import { B } from '../src/data/balance.js';
import { createDefaultSave, newRunHero } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/tiles.js';

export function heroArena() {
  const save = createDefaultSave(), run = save.currentRun, p = save.persistent;
  const h = run.hero = newRunHero(p, B.battle.levelUp, B.battle.heroLevelMax);
  run.entryHero = { level: h.level, exp: 0 };
  run.seed = 42;
  Object.assign(p.baseUpgrades, { finCharge: 0, finStart: 0, finKeep: 0 });
  const exp = new Exploration(B, save), c = exp.combat;
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  const m = exp.map, hero = exp.hero;
  m.tiles.fill(TILE.FLOOR);
  m.deco.fill(0);
  m.height?.fill(0);
  Object.assign(m, { columns: null, posts: null, columnLinks: null, stairMeta: null, arches: null, bridges: null, skyBridges: null });
  exp.units = [hero];
  exp.traps = [];
  exp.floorTraps = [];
  hero.moveTo(Math.floor(m.w / 2), Math.floor(m.h / 2));
  hero.setDir(1, 0);
  hero.beginTurn();
  exp.refresh();
  c.later = (_s, fn) => fn();
  const put = (dx = 1, dy = 0) => {
    const e = exp.spawnEnemy('kissDevil', hero.tx + dx, hero.ty + dy, 30);
    e.appearFx = null;
    e.hp = e.maxHp = 100000;
    e.noticed = true;
    return e;
  };
  return { save, run, p, h, exp, c, hero, put };
}
