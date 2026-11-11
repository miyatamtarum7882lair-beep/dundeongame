// 特別な階（data/floorThemes.js・battle/combatFloor.js）と、組み合わせ技の行動予告
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { FLOOR_THEME_IDS, pickFloorTheme, floorThemeLabel } from '../src/data/floorThemes.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { COMBO_BY_ID } from '../src/data/comboSkills.js';
import { ENEMY_GROUPS } from '../src/data/enemyGroups.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';

const seq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// 選び方：デバッグで決め打ち・確率
{
  assert.equal(FLOOR_THEME_IDS.length, 10);
  assert.equal(pickFloorTheme(1, B, Math.random, 'darkness').id, 'darkness');
  const a = pickFloorTheme(1, B, seq([0.4]), 'attrFloor');
  assert.ok(a.attr, '部位の階は部位つき');
  assert.ok(floorThemeLabel(a).name.endsWith('の階') && !floorThemeLabel(a).name.includes('{attr}'));
  assert.equal(pickFloorTheme(1, B, () => 0.99), null, '確率に外れたら、ふつうの階');
  assert.ok(pickFloorTheme(3, B, () => 0.01), '当たれば、特別な階');
}

// 階の作り
{
  const gen = (id, attr) => generateFloor(7, 2, B, {}, {}, { id, ...(attr ? { attr } : {}) });
  const maids = gen('maidManor');
  assert.ok(maids.enemySpawns.length && maids.enemySpawns.every((s) => ENEMIES_BY_ID[s.species].maid), 'メイドだけ');
  assert.ok(gen('bunnyCasino').enemySpawns.every((s) => ENEMY_GROUPS.bunny.members.includes(s.species)), 'バニーだけ');
  assert.equal(gen('bunnyCasino').specialTiles.filter((t) => t.kind === 'roulette').length, B.floorThemes.themes.bunnyCasino.specialTiles.count);
  assert.equal(gen('lureFloor').specialTiles.filter((t) => t.kind === 'lureMark').length, B.floorThemes.themes.lureFloor.specialTiles.count);
  const trial = gen('comboTrial');
  for (const s of trial.enemySpawns) assert.ok(COMBO_BY_ID[s.comboId]?.members.includes(s.species), '固有の二人組');
  const dojo = gen('dojo');
  assert.ok(dojo.enemySpawns.some((s) => s.role === 'senior') && dojo.enemySpawns.some((s) => s.role === 'junior'), '先輩と後輩');
  assert.ok(gen('attrFloor', 'hip').enemySpawns.every((s) => charmAttrsOf(s.species).includes('hip')), '尻の子だけ');
  const hall = gen('bigHall');
  assert.equal(hall.rooms.length, 1, '大広間ひとつ');
  assert.ok(hall.rooms[0].w >= 30);
  assert.ok(gen('backCorridor').rooms.every((r) => !r.hall && r.w <= 5), '小部屋と細い通路');
}

// 探索の中で
function enter(themeId) {
  const save = createDefaultSave();
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: themeId };
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  const later = [];
  exp.combat.on('later', ({ fn }) => later.push(fn));
  return { save, exp, c: exp.combat, flush: () => { for (const fn of later.splice(0)) fn(); } };
}
{
  const m = enter('maidManor');
  assert.equal(m.save.currentRun.floorTheme.id, 'maidManor');
  assert.ok(m.exp.units.some((u) => u.chief && u.name.startsWith('メイド長')), 'メイド長');
  // ルーレット
  const k = enter('bunnyCasino');
  const tile = k.exp.specialTiles[0];
  const rp0 = k.save.persistent.rp ?? 0;
  withRandom(0.01, () => k.c.floorStep(tile.x, tile.y));
  k.flush();
  assert.ok((k.save.persistent.rp ?? 0) > rp0, '大当たりで雪辱ポイント');
  assert.ok(!k.exp.specialTiles.includes(tile), '一度きり');
  // 必殺技の印の床：踏むと近くの子が来て、必殺技を予告。帰りに雪辱ポイント
  const l = enter('lureFloor');
  const mark = l.exp.specialTiles[0];
  const e = l.exp.units.find((u) => u.kind === 'enemy');
  e.moveTo(mark.x + 2, mark.y);
  l.exp.hero.moveTo(mark.x, mark.y);
  l.c.floorStep(mark.x, mark.y);
  assert.equal(l.save.currentRun.floorMarkRp, B.floorThemes.themes.lureFloor.rpPerMark);
  const rush = l.exp.units.find((u) => u.intent?.kind === 'finisher' && u.intent.volunteered);
  assert.ok(rush, '近くの子が、必殺技を構える');
  const rp1 = l.save.persistent.rp ?? 0;
  l.c.floorExit();
  assert.equal(l.save.persistent.rp, rp1 + B.floorThemes.themes.lureFloor.rpPerMark, '帰りに雪辱ポイント');
  // 寸止めの回廊：焦らしが長く、抜けると焦らさせ癖が浅く
  const ec = enter('edgeCorridor');
  assert.equal(ec.c.floorCfg().edgeSecMul, 2);
  ec.save.persistent.debuffs.edgeHabit = { progress: 0, stage: 3 };
  ec.c.floorExit();
  assert.equal(ec.save.persistent.debuffs.edgeHabit.stage, 2);
  // ○の階：耐性が下がる（脱出のクリック数には入れない）。抜けると少し戻る
  const af = enter('attrFloor');
  const at = af.save.currentRun.floorTheme.attr;
  const base = af.save.persistent.resistances[at];
  assert.equal(af.c.eco.resistanceOf(at), af.c.eco.resistanceOf(at, { forEscape: true }) - B.floorThemes.themes.attrFloor.resistDrop);
  af.c.floorExit();
  assert.equal(af.save.persistent.resistances[at], base + B.floorThemes.themes.attrFloor.exitRecover);
  assert.equal(af.c.eco.resistanceOf(at), af.c.eco.resistanceOf(at, { forEscape: true }), '抜けたら元どおり');
  // 暗闇：視界が狭い。濃いと、遠くの子にも匂いで気づかれる
  const dk = enter('darkness');
  const lit = enter('maidManor');
  const count = (x) => x.exp.map.visible.reduce((s, v) => s + v, 0);
  assert.ok(count(dk) < count(lit), '暗い');
  // 10マス先の子：薄いうちは気づかない。濃いと、匂いで気づく
  const far = dk.exp.units.find((u) => u.kind === 'enemy');
  far.tx = dk.exp.hero.tx + 10;
  far.ty = dk.exp.hero.ty;
  far.lured = false;
  dk.c.floorTurn();
  assert.ok(!far.lured, '薄いうちは、遠くの子は気づかない');
  dk.save.currentRun.expDensity = 900;
  dk.c.floorTurn();
  assert.ok(far.lured, '濃い匂いで気づかれる');
  // 組み合わせ技の試練：二人とも倒すと図鑑に
  const tr = enter('comboTrial');
  const a = tr.exp.units.find((u) => u.comboId);
  const b = tr.exp.units.find((u) => u !== a && u.comboId === a.comboId && u.comboPack === a.comboPack);
  assert.ok(b, '二人組');
  tr.exp.units.splice(tr.exp.units.indexOf(a), 1);
  tr.c.floorOnKill(a);
  assert.ok(!tr.save.persistent.comboCodex?.[a.comboId], '一人目では、まだ');
  tr.exp.units.splice(tr.exp.units.indexOf(b), 1);
  tr.c.floorOnKill(b);
  assert.equal(tr.save.persistent.comboCodex[a.comboId], 1, '図鑑に載った');
  // 道場：先輩のそばの後輩が、教わって強くなる
  const dj = enter('dojo');
  const jr = dj.exp.units.find((u) => u.dojoRole === 'junior');
  const sr = dj.exp.units.find((u) => u.dojoRole === 'senior' && u.dojoPack === jr.dojoPack);
  assert.ok(sr.level > jr.level && sr.name.startsWith('先輩'), '先輩は強い');
  sr.moveTo(jr.tx + 1, jr.ty);
  const lv = jr.level;
  for (let i = 0; i < B.floorThemes.themes.dojo.teachEveryTurns; i++) dj.c.floorTurn();
  assert.ok(jr.level > lv, '教わって強くなる');
  // 大広間・後ろの回廊
  assert.equal(enter('bigHall').exp.map.rooms.length, 1);
  assert.ok(withRandom(0.0, () => enter('backCorridor')).exp.units.filter((u) => u.kind === 'enemy').every((u) => u.lured), '後ろからついてくる');
}

// 組み合わせ技の行動予告：印に自分から乗ると、強く食らう
{
  const s = enter(null);
  const { exp, c } = s;
  for (const u of exp.units.filter((x) => x.kind === 'enemy')) exp.removeUnit(u);
  const hero = exp.hero;
  const free = [];
  for (const [dx, dy] of [[2, 0], [2, 1], [-2, 0], [0, 2], [0, -2], [2, -1]]) if (exp.walk(hero.tx + dx, hero.ty + dy) && !exp.unitAt(hero.tx + dx, hero.ty + dy)) free.push([hero.tx + dx, hero.ty + dy]);
  const a = exp.spawnEnemy('cosplayer', free[0][0], free[0][1]);
  const b = exp.spawnEnemy('majo', free[1][0], free[1][1]);
  exp.refresh();
  c.stage.live = () => true;
  const it = withRandom(0.0, () => c.rollComboIntent(a, 2, true));
  assert.equal(it?.kind, 'combo');
  assert.ok(it.unique && it.comboName === '極濃煮詰めの味見');
  assert.ok(it.mark, '印');
  a.intent = it;
  hero.moveTo(it.mark.x, it.mark.y);
  exp.refresh();
  c.heroSteppedOn(it.mark.x, it.mark.y);
  assert.ok(it.volunteered, '自分から乗った');
  const logs = [];
  c.on('log', (k) => logs.push(k));
  const r = c.resolveComboIntent(a, it, 1);
  assert.equal(r, null);
  s.flush();
  assert.ok(logs.includes('lureCombo') && logs.includes('uniteAttack'), '自分から食らう組み合わせ技');
  assert.ok(s.save.persistent.lured?.cosplayer?.combo >= 1, 'その子は、組み合わせ技を出しやすくなる');
  assert.ok(c.lureFreqMul('cosplayer', 'combo') > 1);
}
console.log('floor themes / combo intent: ok');
