// ステージ3「淫魔の繁華街」（2026-11-28 作り直し。docs/stage3/district.md）
//   5 階（ランダムな街区の 4 階 ＋ カジノの館）・7 つの街区のしくみ（アーケード通り・屋上のネオンは 2026-12-31。くわしくは test-arcade・test-rooftop）・出口の条件・賭けのイベント・カジノのくじ・ステージごとの出現頻度
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { bfsDistances, chebyshev } from '../src/dungeon/gridMath.js';
import { STAGES_BY_ID, stageUnlocked, spawnWeightsFor } from '../src/data/stages.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

const SC = B.stages.district;
const FLOORS = SC.dungeon.floorsPerDungeon;

function enter({ terrain = 'plaza', exit = 'night', floor = 2 } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  save.currentRun.nextTerrain = terrain;
  save.currentRun.nextExit = exit;
  const r = Math.random;
  let first = true;
  Math.random = () => { if (first) { first = false; return 0.999; } return r(); };   // 特別な階にしない
  try { exp.startFloor(floor); } finally { Math.random = r; }
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  return { save, exp, c };
}
const enemies = (exp) => exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0);
const place = (exp, u, x, y) => { u.tx = x; u.ty = y; u.fromX = x; u.fromY = y; };
const heroTo = (exp, x, y) => { exp.hero.tx = x; exp.hero.ty = y; exp.hero.fromX = x; exp.hero.fromY = y; exp.refresh(); };

// 解放・階の数
{
  assert.equal(STAGES_BY_ID.district.no, 3);
  assert.ok(stageUnlocked({ stageClears: {}, debugSettings: {} }, 'district'), 'はじめから選べる（2026-12-30）');
  assert.equal(FLOORS, 5, '5 階（ランダムな 4 階＋カジノの館）');
  assert.deepEqual(Object.keys(SC.terrains).sort(), ['arcade', 'club', 'plaza', 'rain', 'rooftop', 'slum', 'tavern']);
  assert.equal(SC.touts, undefined, '客引きは無い');
  assert.equal(SC.neon, undefined, 'ネオン看板は無い');
  assert.equal(SC.shopGold, undefined, '店は無い');
}

// 街区の形：どれも、ぜんぶつながっている。それぞれのしくみの場所がある
{
  const feature = {
    plaza: (g) => g.district.fountain?.rim.length > 0 && g.deco.includes(DECO.FOUNTAIN) && g.deco.includes(DECO.STALL),
    club: (g) => g.district.club?.lights.length >= 2 && g.deco.includes(DECO.DANCE),
    rain: (g) => g.deco.includes(DECO.EAVES) && g.deco.includes(DECO.PUDDLE),
    tavern: (g) => g.district.seats?.length > 4 && g.deco.includes(DECO.TTABLE),
    slum: (g) => g.district.rubble?.length > 3 && g.deco.includes(DECO.RUBBLE),
    arcade: (g) => g.district.shops?.filter((s) => s.open).length >= 8 && g.deco.includes(DECO.ARCADE) && g.deco.includes(DECO.GACHA),
    rooftop: (g) => g.district.rooftop?.planks.length >= 8 && g.deco.includes(DECO.ROOFGAP) && g.deco.includes(DECO.ACUNIT)
  };
  for (const t of Object.keys(feature)) {
    for (let seed = 1; seed <= 8; seed++) {
      const g = generateFloor(seed * 7919, 2, B, {}, {}, null, 'district', null, { terrain: t });
      assert.equal(g.terrain, t);
      const walk = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.tiles[y * g.w + x] !== TILE.WALL;
      const dist = bfsDistances(g.w, g.h, walk, g.start.x, g.start.y);
      const cellIn = new Set((g.cells ?? []).filter((c) => !c.open).flatMap((c) => c.inside.map((p) => p.y * g.w + p.x)));   // 閉じた牢の中（地下室。2026-12-02）
      for (let k = 0; k < g.tiles.length; k++) if (g.tiles[k] !== TILE.WALL && !cellIn.has(k)) assert.ok(dist[k] >= 0, `${t}：ぜんぶつながっている`);
      assert.ok(dist[g.stairs.y * g.w + g.stairs.x] > 10, `${t}：出口は遠く`);
      assert.ok(feature[t](g), `${t}：しくみの場所`);
      assert.ok(g.enemySpawns.length >= Math.floor(SC.dungeon.enemiesPerFloor.min * 0.55), `${t}：女の子（狭い街区ほど少ない）`);
      assert.ok(g.district.gambles.length >= 1 && g.district.gambles.length <= 2, `${t}：賭けのイベントは 1〜2 個`);
      assert.equal(new Set(g.district.gambles.map((s) => s.kind)).size, g.district.gambles.length, '種類は重ならない');
    }
  }
  // 最後の階はカジノの館（選んだ街区に関係なく）。賭けのイベントは無い
  const last = generateFloor(123, FLOORS, B, {}, {}, null, 'district', null, { terrain: 'plaza' });
  assert.equal(last.terrain, 'casino');
  assert.ok(last.deco.includes(DECO.CTABLE));
  assert.equal(last.district.gambles.length, 0);
  // 噴水・屋台・テーブル・カウンターは、通れないが見える。がれき・小屋の壁は見えない
  const { exp } = enter({ terrain: 'plaza' });
  const m = exp.map;
  const f = m.deco.indexOf(DECO.FOUNTAIN);
  assert.ok(!m.isWalkable(f % m.w, Math.floor(f / m.w)) && !m.isOpaque(f % m.w, Math.floor(f / m.w)), '噴水の向こうは見える');
}

// 階段の札：街区 2 枚と、それぞれの出口の条件。選んだ街区と出口で、次の階ができる
{
  const { exp, save } = enter({ terrain: 'plaza', floor: 1 });
  const terrains = exp.terrainOptions(2);
  assert.equal(terrains.length, 2);
  assert.equal(exp.terrainOptions(FLOORS).length, 0, 'カジノの館の前は、選ばない');
  const exits = exp.exitOptions(terrains);
  for (const t of terrains) assert.ok(SC.exits[exits[t]], '札ごとに出口の条件');
  exp.pendingNext = { floor: 2, terrains, exits };
  exp.goNextFloor(terrains[1]);
  assert.equal(exp.map.terrain, terrains[1], '選んだ街区');
  assert.equal(exp.night.exit, exits[terrains[1]], '札の出口の条件');
  assert.equal(save.currentRun.nextExit, null);
}

// 出口の条件
{
  // 夜を待つ：夜まで出口が無い。夜になると現れ、敵が強くなる
  const { exp } = enter({ exit: 'night' });
  const s = exp.night.stairs;
  assert.equal(exp.map.tileAt(s.x, s.y), TILE.FLOOR, '昼は出口が無い');
  assert.equal(exp.nightLeft(), SC.night.turns);
  const e = enemies(exp)[0];
  const lv = e.level;
  for (let i = 0; i < SC.night.turns; i++) exp.tickNight();
  assert.equal(exp.map.tileAt(s.x, s.y), TILE.STAIRS, '夜になると出口が現れる');
  assert.equal(e.level, lv + SC.night.levelAdd, '夜の街の子は強い');
}
{
  // 鍵を持つ子：その子を倒すと出口が開く。夜になると、自分から来る
  const { exp, c } = enter({ exit: 'key' });
  const s = exp.night.stairs;
  const k = enemies(exp).find((u) => u.keyHolder);
  assert.ok(k, '鍵を持つ子がいる');
  assert.equal(enemies(exp).filter((u) => u.keyHolder).length, 1);
  assert.ok(k.eventMark, '居場所の印');
  assert.equal(exp.night.at, SC.exits.key.nightTurns, '鍵の階は、夜が遅い');
  for (let i = 0; i < exp.night.at; i++) exp.tickNight();
  assert.equal(exp.map.tileAt(s.x, s.y), TILE.FLOOR, '夜になっても、鍵がないと開かない');
  assert.ok(k.lured, '夜になると、鍵の子が自分から来る');
  const opened = [];
  exp.on('districtExit', (x) => opened.push(x));
  c.killEnemy ? c.killEnemy(k) : exp.removeUnit(k);
  assert.equal(exp.map.tileAt(s.x, s.y), TILE.STAIRS, '鍵の子を倒すと、出口が開く');
  assert.equal(opened.length, 1);
}
{
  // 遠くの灯り：出口は、はじめから見えている
  const { exp } = enter({ exit: 'lamp' });
  const s = exp.map.stairs;
  assert.equal(exp.map.tileAt(s.x, s.y), TILE.STAIRS);
  assert.equal(exp.map.explored[s.y * exp.map.w + s.x], 1, '地図に出ている');
  assert.ok(exp.night && exp.nightLeft() === SC.exits.lamp.nightTurns, '夜は来る（少し遅い）');
}

// 噴水の広場：ふちで休むと我慢が戻る。広場の子が気づく
{
  const { exp, c } = enter({ terrain: 'plaza' });
  const F = exp.district.info.fountain;
  const spot = F.rim.find((p) => !exp.unitAt(p.x, p.y));
  heroTo(exp, spot.x, spot.y);
  const u = enemies(exp).find((x) => !x.dormant);
  place(exp, u, ...Object.values(exp.freeNear(F.x + 4, F.y)));
  u.lured = false;
  c.hs.mp = Math.round(c.hs.maxMp * 0.5);
  const mp0 = c.hs.mp;
  c.districtTurn();
  assert.ok(c.hs.mp > mp0, '我慢が戻る');
  assert.ok(u.lured, '広場の子が気づく');
}

// 地下のクラブ：スポットライトに入ると、フロアの子に見つかる（リアルタイム）
{
  const { exp, c } = enter({ terrain: 'club' });
  assert.ok(exp.map.dcfg.fovRadius <= 6 && exp.map.dcfg.fovRadius < B.dungeon.fovRadius, '暗い（ほかの所より、見える広さがせまい）');
  const l = exp.district.lights[0];
  c.districtRealtime(0.01);
  const hx = Math.floor(l.x);
  const hy = Math.floor(l.y);
  const spot = exp.map.isWalkable(hx, hy) ? { x: hx, y: hy } : exp.freeNear(hx, hy);
  heroTo(exp, spot.x, spot.y);
  for (const x of enemies(exp)) x.lured = false;
  const fan = enemies(exp).find((x) => !x.dormant && !x.seated);
  place(exp, fan, ...Object.values(exp.freeNear(spot.x + 4, spot.y)));
  l.speed = 0;   // 止めて、主人公の上に
  l.cx = spot.x + 0.5 - Math.cos(l.phase) * l.rx;
  l.cy = spot.y + 0.5 - Math.sin(l.phase * 1.3) * l.ry;
  c.districtRealtime(0.01);
  assert.ok(enemies(exp).some((x) => x.lured), 'スポットライトで見つかった');
  for (const x of enemies(exp)) x.lured = false;
  c.districtRealtime(0.5);
  assert.ok(!enemies(exp).some((x) => x.lured), 'しばらくは、続けて見つからない');
}

// 雨の裏通り：見通しは 3 マス。軒下ではふつう。水たまりを踏むと、音で気づかれる
{
  const { exp, c } = enter({ terrain: 'rain' });
  const m = exp.map;
  let pud = -1;
  for (let k = 0; k < m.deco.length; k++) if (m.deco[k] === DECO.PUDDLE && !exp.unitAt(k % m.w, Math.floor(k / m.w))) { pud = k; break; }
  const px = pud % m.w;
  const py = Math.floor(pud / m.w);
  heroTo(exp, px, py);
  let far = 0;
  for (let k = 0; k < m.visible.length; k++) if (m.visible[k] && chebyshev(k % m.w, Math.floor(k / m.w), px, py) > SC.terrains.rain.rain.rainR) far += 1;
  assert.equal(far, 0, '雨の中は 3 マス先まで');
  const u = enemies(exp)[0];
  place(exp, u, ...Object.values(exp.freeNear(px + 3, py)));
  u.lured = false;
  c.districtStep(px, py);
  assert.ok(u.lured, '水たまりの音で気づかれた');
}

// 酒場：座っている子は、隣を通るまで動かない。隣を通ると立ち上がって、誘う
{
  // エリートは座らないので、階の子がみなエリートだと誰も座らない（くじ）。座る子のいる階を引きなおす
  let t = null;
  let sat = [];
  for (let k = 0; k < 8 && !sat.length; k++) { t = enter({ terrain: 'tavern' }); sat = enemies(t.exp).filter((u) => u.seated); }
  const { exp, c } = t;
  assert.ok(sat.length >= 1, '座っている子がいる');
  const u = sat[0];
  let shown = 0;
  c.showOff = () => { shown += 1; };
  const x0 = u.tx;
  const y0 = u.ty;
  heroTo(exp, u.tx + 5, u.ty + 5);
  exp.actEnemy(u, false);
  assert.ok(u.tx === x0 && u.ty === y0 && u.seated, '座ったまま');
  const n = exp.freeNear(u.tx, u.ty);
  heroTo(exp, n.x, n.y);
  exp.actEnemy(u, false);
  assert.ok(!u.seated && shown === 1, '立ち上がって誘ってくる');
}

// スラム街：がれきの壁は、2 回叩くと崩れる。音で気づかれる
{
  const { exp } = enter({ terrain: 'slum' });
  const r = exp.district.info.rubble[0];
  assert.ok(exp.isRubble(r.x, r.y));
  exp.smashRubble(r.x, r.y);
  assert.equal(exp.map.tileAt(r.x, r.y), TILE.WALL, '1 回では崩れない');
  exp.smashRubble(r.x, r.y);
  assert.equal(exp.map.tileAt(r.x, r.y), TILE.FLOOR, '2 回で崩れる');
  assert.equal(exp.map.decoAt(r.x, r.y), DECO.DEBRIS);
}

// 賭けのイベント
function withGamble(kind, terrain = 'plaza') {
  for (let i = 0; i < 40; i++) {
    const t = enter({ terrain });
    const g = t.exp.district.gambles.find((x) => x.kind === kind);
    if (g) return { ...t, g };
  }
  throw new Error(`${kind} が出なかった`);
}
{
  // 囮の金貨：拾うと、まわりから飛び出してくる
  const { exp, g } = withGamble('bait');
  const pk = exp.pickups.find((p) => p.bait);
  assert.ok(pk && pk.amount > 0);
  const n0 = enemies(exp).length;
  heroTo(exp, pk.x, pk.y);
  exp.checkPickup(pk.x, pk.y);
  assert.ok(enemies(exp).length >= n0 + 2, '飛び出してきた');
  assert.ok(g.done);
}
{
  // 封じられた宝箱：結界に囲まれている。5 ターン立つと開く。立ったとたん、子が集まる。離れるとやり直し
  const { exp, c, g, save } = withGamble('seal');
  const K = SC.gambles.kinds.seal;
  const bars = c.barriers().filter((b) => b.sealChest);
  assert.ok(bars.length >= 6, '宝箱のまわりに結界');
  for (const u of enemies(exp)) u.lured = false;
  const near = enemies(exp).find((u) => !u.dormant && !u.seated);
  place(exp, near, ...Object.values(exp.freeNear(g.x + 4, g.y)));
  heroTo(exp, g.x, g.y);
  let offered = 0;
  exp.combat.on('relicOffer', () => { offered += 1; });
  const rp0 = save.persistent.rp ?? 0;
  c.districtTurn();
  assert.ok(enemies(exp).some((u) => u.lured), '封印の音で集まる');
  heroTo(exp, g.x + 1, g.y + 1);
  c.districtTurn();
  assert.equal(g.progress, 0, '離れると、やり直し');
  heroTo(exp, g.x, g.y);
  for (let i = 0; i < K.turns; i++) c.districtTurn();
  assert.ok(g.done, '開いた');
  assert.ok(offered === 1 || (save.persistent.rp ?? 0) > rp0, 'レリックか、雪辱ポイント');
  assert.equal(c.barriers().filter((b) => b.sealChest).length, 0, '封印の結界が消える');
}
{
  // 見せつけの舞台：見物のマスに 4 ターン立つと、レアスキル。そのあいだ我慢が削れる。途中で離れると、何ももらえない
  const { exp, c, g } = withGamble('show');
  const K = SC.gambles.kinds.show;
  const u = enemies(exp).find((x) => x.id === g.unitId);
  assert.equal(u.dormant, 'show');
  heroTo(exp, g.seat.x, g.seat.y);
  let rare = 0;
  c.openRareReward = () => { rare += 1; };
  c.gimmickFinish = () => false;
  c.hs.mp = c.hs.maxMp;
  const mp0 = c.hs.mp;
  for (let i = 0; i < K.turns; i++) c.districtTurn();
  assert.ok(c.hs.mp < mp0, '我慢が削れる');
  assert.equal(rare, 1, '最後まで見届けた：レアスキル');
  assert.ok(!u.dormant && u.lured, 'その子は、ふつうの子に');
  // 途中で離れる
  const t2 = withGamble('show');
  t2.c.openRareReward = () => { rare += 1; };
  heroTo(t2.exp, t2.g.seat.x, t2.g.seat.y);
  t2.c.districtTurn();
  heroTo(t2.exp, t2.g.seat.x + 1, t2.g.seat.y + 1);
  t2.c.districtTurn();
  assert.ok(t2.g.done && rare === 1, '途中で離れると、何ももらえない');
}
{
  // うたた寝の子：隣で 1 ターン待つと、レリック（起きなければ）。起きると、強くなって拘束
  const r = Math.random;
  try {
    const { exp, c, g } = withGamble('doze');
    const u = enemies(exp).find((x) => x.id === g.unitId);
    assert.equal(u.dormant, 'doze');
    const x0 = u.tx;
    exp.actEnemy(u, false);
    assert.equal(u.tx, x0, '眠っている子は動かない');
    const n = exp.freeNear(u.tx, u.ty);
    heroTo(exp, n.x, n.y);
    let offered = 0;
    c.on('relicOffer', () => { offered += 1; });
    Math.random = () => 0.99;   // 起きない
    c.districtTurn();
    assert.equal(offered, 0, '1 ターン目は、まだ');
    c.districtTurn();
    assert.equal(offered, 1, 'そっと、レリックを取れた');
    Math.random = r;
    const t2 = withGamble('doze');
    const u2 = enemies(t2.exp).find((x) => x.id === t2.g.unitId);
    const n2 = t2.exp.freeNear(u2.tx, u2.ty);
    heroTo(t2.exp, n2.x, n2.y);
    let bound = 0;
    t2.c.startBound = () => { bound += 1; };
    const lv = u2.level;
    Math.random = () => 0.01;   // 起きる
    t2.c.districtTurn();
    Math.random = r;
    assert.ok(!u2.dormant && u2.level > lv && u2.elite, '起きて、強くなる');
    assert.equal(bound, 1, 'すぐに拘束');
  } finally { Math.random = r; }
}

// カジノの館：台は 3 種類から 2 台。ボスの賭けは 3 種類からくじ
{
  const { exp, save } = enter({ floor: FLOORS });
  assert.equal(exp.map.terrain, 'casino');
  assert.equal(exp.night.exit, 'boss', '出口は、ボスを倒すと現れる（2026-12-28。test-boss-gate.mjs）');
  assert.equal(exp.units.filter((u) => u.prop?.casino).length, SC.casino.tables);
  assert.ok(B.girls.casinoBunny.bet.kinds[save.currentRun.casinoBet], '賭けの種類');
  assert.ok(exp.units.some((u) => u.kind === 'enemy' && u.speciesId === 'casinoBunny' && u.boss), 'ボスがいる');
}

// 出現頻度：デバッグで、ステージごとに変えられる
{
  const p = createDefaultSave().persistent;
  p.debugSettings.stageSpawnWeights = { district: { fallenDancer: 5, thiefChan: 0 } };   // 2026-12-05：繁華街のゲスト（data/stageGuests.js）
  const w2 = spawnWeightsFor(p, B, 'district');
  assert.equal(w2.fallenDancer, 5);
  assert.equal(w2.thiefChan, 0);
  assert.equal(spawnWeightsFor(p, B, 'dungeon').fallenDancer, 1, 'ほかのステージには効かない');
}
console.log('district: ok');
