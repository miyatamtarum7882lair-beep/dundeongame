// ステージ3「淫魔の繁華街」：碁盤の目の街・夜まで出口が無い・客引き・ネオン看板・夜の店・ステージごとの出現頻度
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor, TILE, DECO } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { STAGES_BY_ID, stageUnlocked, spawnWeightsFor, favoredSpecies } from '../src/data/stages.js';

function enter(stageId = 'district') {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  const r = Math.random;
  let first = true;
  Math.random = () => { if (first) { first = false; return 0.999; } return r(); };
  try { exp.startFloor(1); } finally { Math.random = r; }
  return { save, exp, c: exp.combat };
}

// 解放：草原をクリアすると入れる。2 階だけ
{
  assert.equal(STAGES_BY_ID.district.no, 3);
  assert.ok(!stageUnlocked({ stageClears: {}, debugSettings: {} }, 'district'));
  assert.ok(stageUnlocked({ stageClears: { meadow: 1 }, debugSettings: {} }, 'district'));
  assert.equal(B.stages.district.dungeon.floorsPerDungeon, 3);
}

// 街の形：全部つながっていて、店（建物の中）・道路・客引きの場所・ネオン看板がある
for (let seed = 1; seed <= 10; seed++) {
  const g = generateFloor(seed * 7919, 1, B, {}, {}, null, 'district');
  const walk = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.tiles[y * g.w + x] !== TILE.WALL;
  const dist = bfsDistances(g.w, g.h, walk, g.start.x, g.start.y);
  for (let k = 0; k < g.tiles.length; k++) if (g.tiles[k] !== TILE.WALL) assert.ok(dist[k] >= 0, 'ぜんぶつながっている');
  assert.ok(g.rooms.filter((r) => r.shop).length >= 3, '夜の店');
  assert.ok(g.deco.some((d) => d === DECO.ROAD) && g.deco.some((d) => d === DECO.SHOP));
  assert.ok(g.toutSpots.length >= 1 && g.toutSpots.length <= B.stages.district.touts.max, '客引きは少なめ');
  assert.ok(g.specialTiles.some((t) => t.kind === 'neon'), 'ネオン看板');
}

// 夜：出口は夜まで隠れている。夜になると現れ、敵が強くなる
{
  const { exp } = enter();
  const s = exp.night.stairs;
  assert.equal(exp.map.tileAt(s.x, s.y), TILE.FLOOR, '昼は出口が無い');
  assert.equal(exp.nightLeft(), B.stages.district.night.turns);
  const e = exp.units.find((u) => u.kind === 'enemy');
  const lv = e.level;
  const seen = [];
  exp.on('nightFall', (x) => seen.push(x));
  for (let i = 0; i < B.stages.district.night.turns; i++) exp.tickNight();
  assert.equal(seen.length, 1);
  assert.equal(exp.map.tileAt(s.x, s.y), TILE.STAIRS, '夜になると出口が現れる');
  assert.equal(e.level, lv + B.stages.district.night.levelAdd, '夜の街の子は強い');
  assert.equal(exp.nightLeft(), 0);
  // ほかのステージには夜は無い
  assert.equal(enter('dungeon').exp.nightLeft(), null);
}

// 客引き：隣まで来たら 1 回だけ誘う。断ると MP が少し減る／ついていくと店の中へ
{
  const { exp, c } = enter();
  const tout = exp.units.find((u) => u.tout);
  assert.ok(tout, '客引きがいる');
  const x0 = tout.tx;
  exp.actEnemy(tout, false);
  assert.equal(tout.tx, x0, '誘うまでは動かない');
  const asks = [];
  exp.on('toutInvite', (u) => asks.push(u));
  exp.hero.tx = tout.tx + 1;
  exp.hero.ty = tout.ty;
  exp.refresh();
  exp.checkTouts();
  exp.checkTouts();
  assert.equal(asks.filter((u) => u === tout).length, 1, '1 人 1 回');   // 近くにもう一人いても、その子は 1 回だけ
  const mp = c.hs.mp;
  exp.resolveTout(tout, 'refuse');
  assert.ok(c.hs.mp < mp, '断ると MP が少し減る');
  assert.ok(tout.lured, '拗ねて追ってくる');
  const t2 = enter();
  const u2 = t2.exp.units.find((u) => u.tout);
  const shop = t2.exp.shops.find((r) => r.id === u2.tout.shop);
  const n0 = t2.exp.pickups.length;
  t2.exp.resolveTout(u2, 'follow');
  const h = t2.exp.hero;
  assert.ok(h.tx >= shop.x && h.tx < shop.x + shop.w && h.ty >= shop.y && h.ty < shop.y + shop.h, '店の中へ');
  assert.equal(t2.exp.pickups.length, n0 + 1, '店の奥のお金');
}

// ネオン看板：見とれて、その部位の耐性が下がる。お金が拾える
{
  const { exp, c, save } = enter();
  const tile = exp.specialTiles.find((t) => t.kind === 'neon');
  const r0 = c.eco.resistanceOf(tile.attr);
  const g0 = save.currentRun.gold;
  c.floorStep(tile.x, tile.y);
  assert.equal(c.eco.resistanceOf(tile.attr), r0 - B.stages.district.neon.resistDrop);
  assert.equal(c.eco.resistanceOf(tile.attr, { forEscape: true }) >= r0 - 0, true, '脱出のクリック数には効かない');
  assert.ok(save.currentRun.gold > g0);
  for (let i = 0; i < B.stages.district.neon.turns; i++) c.eco.endTurn();
  assert.equal(c.eco.resistanceOf(tile.attr), r0, 'しばらくで戻る');
}

// 夜の店：建物の中にお金が多い
{
  let shopGold = 0;
  for (let i = 0; i < 5; i++) shopGold += enter().exp.pickups.filter((p) => p.shop).length;
  assert.ok(shopGold >= 5, '店の中にお金');
}

// 出現頻度：デバッグで、ステージごとに変えられる（よく出る子の指定は、作り直しで空になった）
{
  const p = createDefaultSave().persistent;
  assert.equal(spawnWeightsFor(p, B, 'dungeon').thiefChan, spawnWeightsFor(p, B, 'dungeon').kissDevil, 'ふだんは同じ');
  p.debugSettings.stageSpawnWeights = { district: { kissDevil: 5, thiefChan: 0 } };
  const w2 = spawnWeightsFor(p, B, 'district');
  assert.equal(w2.kissDevil, 5);
  assert.equal(w2.thiefChan, 0);
  assert.equal(spawnWeightsFor(p, B, 'dungeon').kissDevil, 1, 'ほかのステージには効かない');
  { const w = spawnWeightsFor(p, B, 'meadow'); const tot = Object.values(w).reduce((s, x) => s + x, 0);
    assert.ok(w.kissDevil > 0 && w.kissDevil < w.nekoMaid, 'ステージ 2 にも、ステージ 1 の子が少しだけ');
    const g = Object.entries(w).filter(([k]) => ['thiefChan', 'kissDevil', 'peachGal'].includes(k) || (B.dungeon.enemySpecies.includes(k) && !['nekoMaid','soleImp','sexyBunny','traineeSuccubus','bustOnee','hipOnee','hipThief','nigiIdol','thighBunny','princess'].includes(k))).reduce((s, [, x]) => s + x, 0);
    assert.ok(Math.abs(g / tot - B.dungeon.guestShare) < 0.01, 'ほかのエリアの子は、全体の 1 割'); assert.equal(spawnWeightsFor(p, B, 'dungeon').princess, 0, 'ボスは迷いこまない'); }
  assert.ok(spawnWeightsFor(p, B, 'meadow').nekoMaid > 0, 'ステージ 2 の子');
}
console.log('district: ok');
