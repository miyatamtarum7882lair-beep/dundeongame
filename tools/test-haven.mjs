// File: tools/test-haven.mjs
// ボス戦の前のセーフティルーム（2026-12-30。docs/safe-room.md。dungeon/explore/haven.js・dungeon/havenMap.js・battle/combatHaven.js・data/havens.js）
//   1 ボスのいるステージだけ、最後の階の手前の階段で 1 回だけ通る。門の先は、ボスの階。階の数は変わらない
//   2 地図：用事のある所と門へ、どれも歩いて行ける。門のわきに立っても、ふさがらない
//   3 女の子は、何ターンいても出ない（援軍・長居の圧・追ってくる子・直に呼んでも）
//   4 着くと HP と我慢がいっぱい・限界が解ける。ボスの階では、もう一度は戻さない（ここでほどかれたなら、そのまま）
//   5 用事：レベルもどし薬・補充の箱・武器の持ちかえ（行き来しても、技のレベルが増えない・減らない）。ターンは進まない
//   6 続きから：セーフティルームで閉じたら、セーフティルームから。ボスの階で閉じたら、ボスの階から
//   7 仲間とエロ味方：同行している子だけ、そばに出る。助けを待っている子・さらわれた子の決まりは、動かさない
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { freshDreamHero, loadSave, saveNow } = await import('../src/core/storage.js');
const { keepFloor, readKeep, dropKeep } = await import('../src/core/runKeep.js');
const { Exploration } = await import('../src/dungeon/exploration.js');
const { createStageFlow } = await import('../src/ui/stageFlow.js');
const { STAGES, stageDungeon } = await import('../src/data/stages.js');
const { HAVENS, havenOf } = await import('../src/data/havens.js');
const { HAVEN_GATE, HAVEN_HINTS, HAVEN_PROPS, HAVEN_ROOM, HAVEN_SHOP, HAVEN_START, generateHavenMap } = await import('../src/dungeon/havenMap.js');
const { HAVEN_TALK } = await import('../src/data/dialogue/haven.js');
const { COMPANION_IDS } = await import('../src/data/companions.js');
const { LEWD_ALLY_IDS, ALLY_OF, lewdAllyState } = await import('../src/data/lewdAllies.js');
const { LOUNGE_ASK } = await import('../src/battle/combatSafeLounge.js');
const { WEAPON_IDS } = await import('../src/data/weapons.js');
const { weaponTechIds } = await import('../src/data/runSkills.js');
const { refillItems, refillTargets } = await import('../src/battle/refill.js');
const { bfsDistances } = await import('../src/dungeon/gridMath.js');
const { TILE } = await import('../src/dungeon/tiles.js');

const WITH_BOSS = ['meadow', 'district', 'mansion', 'brothel', 'academy'];
const NO_BOSS = STAGES.map((s) => s.id).filter((id) => !WITH_BOSS.includes(id));
const floorsOf = (id) => stageDungeon(B, id).floorsPerDungeon;
const near = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** 冒険の途中の形にする（level：いまのレベル） */
function world(stageId, seed = 5, { level = 5000, edit = null } = {}) {
  const save = createDefaultSave();
  Object.assign(save.currentRun, { stageId, seed });
  Object.assign(save.currentRun.hero, { level, hpLevel: level, mp: 800, maxMp: 800 });
  edit?.(save);
  const exp = new Exploration(B, save);
  const seen = { haven: [], leave: [], use: [], merchant: 0, voice: [], floors: [], keep: [], logs: [] };
  exp.on('havenStart', (e) => seen.haven.push(e));
  exp.on('havenLeave', (e) => seen.leave.push(e));
  exp.on('havenUse', (u) => seen.use.push(u.prop.kind));
  exp.on('merchant', () => { seen.merchant += 1; });
  exp.on('havenVoice', (e) => seen.voice.push(e));
  exp.on('floorStart', ({ floor }) => seen.floors.push(floor));
  exp.on('floorKeep', ({ floor }) => seen.keep.push(floor));
  exp.on('log', (kind) => seen.logs.push(kind));
  return { save, exp, c: exp.combat, run: save.currentRun, seen };
}
/** そのステージの、セーフティルームに入ったところ */
function inHaven(stageId, seed = 5, o = {}) {
  const w = world(stageId, seed, o);
  w.run.floor = floorsOf(stageId) - 1;
  w.exp.goFloor(floorsOf(stageId));
  return w;
}
const IDLE = { isDown: () => false, heldCodes: new Set() };   // 何も押していない
/** 相手の番が終わるまで進める（女の子がいないので、すぐ終わる） */
function settle(exp, sec = 3) {
  for (let t = 0; t < sec && (exp.enemyPhase || exp.busySec > 0 || t === 0); t += 0.05) {
    exp.updatePhase();
    exp.update(0.05, IDLE, false);
  }
}
const standOn = (exp, x, y) => { exp.hero.moveTo(x, y); exp.hero.beginTurn(); exp.refresh(); };

// ---- 表：ボスのいるステージに、1 つずつ。声・仲間のことば・案内 ----
assert.deepEqual(Object.keys(HAVENS).sort(), [...WITH_BOSS].sort(), 'ボスのいるステージの分だけある');
for (const [id, H] of Object.entries(HAVENS)) {
  assert.equal(new Set(H.voice).size, H.voice.length);
  assert.ok(H.voice.length >= 3, `${id}：門の向こうの声`);
  assert.ok(H.light.amb.length === 3 && H.light.key && H.light.haze && H.air.length, `${id}：光と空気`);
  for (const c of Object.values(H.sky)) assert.match(c, /^#[0-9a-f]{6}$/);
}
for (const id of Object.keys(HAVEN_TALK)) assert.ok(COMPANION_IDS.includes(id));
for (const id of COMPANION_IDS) if (HAVEN_TALK[id]) assert.ok(HAVEN_TALK[id].wary.length >= 3 && HAVEN_TALK[id].tempted.length >= 3, `${id}：ことば`);
assert.deepEqual(Object.keys(HAVEN_HINTS).sort(), Object.keys(HAVEN_PROPS).sort());

// ---- 1. 階を 1 つずつ降りる：ボスのいるステージだけ、ボスの階の手前で 1 回 ----
for (const { id } of STAGES) {
  const last = floorsOf(id);
  const { exp, run, seen } = world(id, 11 + last);
  exp.startFloor(1);
  let steps = 0;
  while (run.floor < last || exp.haven) {
    assert.ok(++steps < 40, `${id}：進めなくなった`);
    const from = run.floor;
    if (!exp.haven) { exp.castleLv = null; exp.arena = null; for (const u of [...exp.units]) if (u.elite) exp.removeUnit(u); }   // 城の大階段・階段番のエリートは、ここでは見ない
    exp.descend();
    if (exp.haven) {
      assert.equal(run.floor, from, `${id}：階の数は、まだ変わらない`);
      assert.equal(exp.haven.next, last);
      assert.equal(run.haven, last);
      assert.ok(exp.haven.boss && exp.haven.bossId, `${id}：ボスの名前`);
      assert.equal(from, last - 1, `${id}：ボスの階のすぐ手前`);
      assert.equal(exp.map.look, 'isle');
    } else assert.equal(run.floor, from + 1, `${id}：1 階ずつ`);
  }
  assert.equal(seen.haven.length, WITH_BOSS.includes(id) ? 1 : 0, `${id}：セーフティルームは ${seen.haven.length} 回`);
  assert.equal(seen.leave.length, seen.haven.length);
  assert.deepEqual(seen.floors, Array.from({ length: last }, (_, i) => i + 1), `${id}：階は、1 回ずつ`);
  assert.equal(run.haven ?? null, null, `${id}：出たあとは、残らない`);
  assert.equal(exp.haven, null);
  assert.equal(exp.safeRoom, null, `${id}：ふつうの階に、部屋は無い`);
  assert.notEqual(exp.map.look, 'isle');
  if (WITH_BOSS.includes(id)) assert.ok(exp.bossGate && exp.gateBoss(), `${id}：門の先に、ボスがいる`);
}
for (const id of NO_BOSS) assert.equal(havenOf(id), null);

// ---- 2. 地図：どこへも行ける・門のまわりがふさがらない・人の立てる所が、ひとつながり ----
{
  const g = generateHavenMap();
  const walk = (x, y) => g.tiles[y * g.w + x] !== TILE.WALL;
  const props = [...Object.values(HAVEN_PROPS), HAVEN_SHOP];
  const free = (x, y) => walk(x, y) && !props.some((p) => p.x === x && p.y === y);
  const d = bfsDistances(g.w, g.h, free, HAVEN_START.x, HAVEN_START.y);
  let n = 0;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (free(x, y)) { n += 1; assert.ok(d[y * g.w + x] >= 0, `行けない床 ${x},${y}`); }
  assert.ok(n >= 90, `広さ ${n}`);
  for (const p of props) assert.ok([[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([dx, dy]) => free(p.x + dx, p.y + dy)).length >= 2, `${p.x},${p.y}：前に立てる`);
  assert.ok(d[HAVEN_GATE.y * g.w + HAVEN_GATE.x] >= 6 && d[HAVEN_GATE.y * g.w + HAVEN_GATE.x] <= 14, '門までの歩数');
  assert.equal([...g.tiles].filter((t) => t === TILE.STAIRS).length, 1);
  assert.deepEqual(g.stairs, HAVEN_GATE);
  // 島のはしは、雲の海（地図のはしに床が無い）
  for (let x = 0; x < g.w; x++) assert.ok(!walk(x, 0) && !walk(x, g.h - 1));
  for (let y = 0; y < g.h; y++) assert.ok(!walk(0, y) && !walk(g.w - 1, y));
}

// ---- 3. 女の子は、出ない ----
for (const id of WITH_BOSS) {
  const { exp, c, run } = inHaven(id, 21, { edit: (s) => { s.currentRun.pursuer = { id: 'x', speciesId: 'kissDevil', name: 'x' }; } });
  assert.equal(exp.units.filter((u) => u.kind === 'enemy').length, 0, `${id}：はじめ`);
  assert.ok(run.pursuer, '追ってくる子は、門の先の階で');
  for (let i = 0; i < 160; i++) { exp.doWait(); settle(exp); }
  assert.ok(exp.turnCount >= 160, `ターンは進んでいる（${exp.turnCount}）`);
  assert.equal(exp.units.filter((u) => u.kind === 'enemy').length, 0, `${id}：160 ターンいても`);
  assert.equal(exp.pickups.length + exp.floorTraps.length + exp.specialTiles.length, 0);
  assert.ok(!c.bound && !c.defeated && exp.haven);
}

// ---- 4. 休む：HP・我慢・限界。ボスの階で、もう一度は戻さない ----
{
  const { exp, c, run, save } = world('meadow', 3);
  exp.startFloor(4);
  Object.assign(run.hero, { mp: 5, hp: Math.ceil(run.hero.maxHp * 0.3) });
  assert.ok(c.enterLimit());
  run.hero.hp = Math.ceil(run.hero.maxHp * 0.3);
  exp.goFloor(5);
  assert.ok(!run.limit && run.hero.mp === run.hero.maxMp && run.hero.hp === run.hero.maxHp, `着いた：HP ${run.hero.hp}/${run.hero.maxHp}・我慢 ${run.hero.mp}/${run.hero.maxMp}・限界 ${Boolean(run.limit)}`);
  // ここで、我慢をほどかれた（エロ味方の誘い）：そのまま、ボスの階へ
  assert.ok(c.enterLimit());
  standOn(exp, HAVEN_GATE.x, HAVEN_GATE.y);
  assert.ok(exp.onStairs, '門のマスに乗った');
  exp.doInteract();
  assert.equal(run.floor, 5);
  assert.ok(run.limit, 'ほどかれたまま');
  assert.equal(run.havenDone, 5);
  void save;
  // デバッグなどで、通らずに始めたときは、いつものように息をととのえる
  const w = world('meadow', 4);
  w.exp.startFloor(4);
  w.run.hero.mp = 5;
  w.exp.startFloor(5);
  assert.equal(w.run.hero.mp, w.run.hero.maxMp);
}

// ---- 5. 用事（ぶつかる・E・クリック）。ターンは進まない ----
{
  const { exp, seen } = inHaven('mansion', 9);
  const t0 = exp.turnCount;
  for (const [kind, p] of Object.entries(HAVEN_PROPS)) {
    standOn(exp, p.x, p.y + 1);
    exp.hero.setDir(0, -1);
    assert.equal(exp.havenFacing()?.prop.kind, kind);
    exp.doInteract();
    exp.doMove(0, -1, false);
    assert.deepEqual([exp.hero.tx, exp.hero.ty], [p.x, p.y + 1], `${kind}：上には乗れない`);
  }
  assert.deepEqual(seen.use, Object.keys(HAVEN_PROPS).flatMap((k) => [k, k]));
  standOn(exp, HAVEN_SHOP.x, HAVEN_SHOP.y + 1 < 11 ? HAVEN_SHOP.y - 1 : HAVEN_SHOP.y + 1);
  exp.hero.setDir(0, Math.sign(HAVEN_SHOP.y - exp.hero.ty));
  exp.doInteract();
  assert.equal(seen.merchant, 1, '行商ちゃん');
  assert.equal(exp.turnCount, t0, 'ターンは進まない');

  // 門の声は、近づいたとき 1 回だけ
  const g = exp.map.stairs;
  standOn(exp, g.x, g.y + 5);
  exp.steppedOn(g.x, g.y + 5, 0, -1);
  assert.equal(seen.voice.length, 0);
  standOn(exp, g.x, g.y + 3);
  exp.steppedOn(g.x, g.y + 3, 0, -1);
  exp.steppedOn(g.x, g.y + 2, 0, -1);
  assert.equal(seen.voice.length, 1);
}
// クリック：離れた置き物を押すと、そばまで歩いて用事をする・門を押すと歩いて行く
{
  const { exp, seen } = inHaven('academy', 12);
  const p = HAVEN_PROPS.weaponRack;
  const u = exp.unitAt(p.x, p.y);
  exp.clickTile(p.x, p.y, { unitId: u.id });
  assert.ok(exp.travel, '歩き出す');
  for (let t = 0; t < 30 && (exp.travel || exp.enemyPhase); t += 0.05) { exp.updatePhase(); exp.update(0.05, IDLE, !exp.phaseBusy()); }
  assert.deepEqual(seen.use, ['weaponRack'], '着いたら、用事をする');
  assert.equal(near({ x: exp.hero.tx, y: exp.hero.ty }, p), 1);
  exp.clickTile(HAVEN_GATE.x, HAVEN_GATE.y);
  for (let t = 0; t < 40 && (exp.travel || exp.enemyPhase || exp.busySec > 0); t += 0.05) { exp.updatePhase(); exp.update(0.05, IDLE, !exp.phaseBusy()); }
  assert.ok(exp.onStairs && exp.haven, '門に乗っただけでは、進まない');
}

// レベルもどし薬：この冒険で吸われた分だけ。2 回は効かない
{
  const { exp, c, run } = world('brothel', 6);
  exp.startFloor(9);
  run.entryHero = { level: run.hero.level, maxMp: run.hero.maxMp };   // ステージに入ったときのレベル（ui/stageFlow.js が入れる）
  const before = { level: run.hero.level, maxMp: run.hero.maxMp };
  assert.equal(c.eco.levelsLostThisRun(), 0);
  exp.goFloor(10);
  assert.equal(c.havenDrinkPotion(), null, '吸われていなければ、飲まない');
  assert.equal(c.havenNotice('levelPotion'), null);
  run.hero.level -= 120;
  run.hero.maxMp -= 120 * B.battle.levelUp.mp;
  run.hero.mp = run.hero.maxMp;
  const lost = c.eco.levelsLostThisRun();
  assert.equal(lost, 120, `吸われた数 ${lost}`);
  assert.ok(c.havenNotice('levelPotion'));
  assert.deepEqual(c.havenDrinkPotion(), { before: before.level - 120, after: before.level });
  assert.deepEqual({ level: run.hero.level, maxMp: run.hero.maxMp }, before);
  assert.equal(run.hero.mp, run.hero.maxMp, '満タンのまま');
  assert.equal(c.havenDrinkPotion(), null);
}
// 補充の箱：決めた数まで。足りていれば、増えない
{
  const { save, c } = inHaven('district', 8);
  const p = save.persistent;
  const goal = refillTargets(p, B);
  for (const id of Object.keys(goal)) p.consumables[id] = 0;
  assert.ok(c.havenNotice('supplyBox'));
  refillItems(p, B);
  for (const [id, n] of Object.entries(goal)) assert.equal(p.consumables[id], n);
  assert.equal(c.havenNotice('supplyBox'), null);
  assert.equal(refillItems(p, B).length, 0);
}
// 武器の持ちかえ：開放してある物だけ・行き来しても技のレベルは同じ・拾った武器は棚に残る・砥石の + は残る
{
  const { c, run, save } = inHaven('academy', 14, { edit: (s) => { s.persistent.weaponsUnlocked = Object.fromEntries(WEAPON_IDS.map((id) => [id, true])); s.persistent.unlockedWeapons = [...WEAPON_IDS]; } });
  const { weaponUnlocked } = await import('../src/data/weapons.js');
  const open = WEAPON_IDS.filter((id) => weaponUnlocked(save.persistent, id));
  const was = run.hero.weapon ?? 'sword';
  const other = open.find((id) => id !== was);
  if (other) {
    const T = weaponTechIds(was);
    run.runSkills = { ...(run.runSkills ?? {}), [T[0]]: 3 };
    if (T[1]) run.runSkills[T[1]] = 2;
    const mine = Object.fromEntries(T.map((t) => [t, run.runSkills[t]]).filter(([, v]) => v != null));
    const others = Object.fromEntries(Object.entries(run.runSkills).filter(([t]) => !T.includes(t)));
    run.hero.weaponPlus = 2;
    assert.ok(c.havenTakeWeapon(other));
    assert.equal(run.hero.weapon, other);
    assert.equal(run.hero.weaponPlus, 2);
    for (const t of T) assert.equal(run.runSkills[t], undefined, `前の武器の技 ${t} は、手放す`);
    assert.ok(weaponTechIds(other).every((t) => run.runSkills[t] >= 1), '新しい武器の技がある');
    const first = Object.fromEntries(weaponTechIds(other).map((t) => [t, run.runSkills[t]]));
    for (let i = 0; i < 4; i++) { assert.ok(c.havenTakeWeapon(was)); assert.ok(c.havenTakeWeapon(other)); }
    assert.deepEqual(Object.fromEntries(weaponTechIds(other).map((t) => [t, run.runSkills[t]])), first, '行き来しても、増えない');
    assert.ok(c.havenTakeWeapon(was));
    for (const [t, n] of Object.entries(mine)) assert.equal(run.runSkills[t], n, `${t} が元どおり`);
    assert.deepEqual(Object.fromEntries(Object.entries(run.runSkills).filter(([t]) => !T.includes(t) && !weaponTechIds(other).includes(t))), others, 'ほかのスキルは、そのまま');
    assert.equal(c.havenTakeWeapon(was), null, 'いま持っている武器');
    // 拾った武器
    const item = { type: was, name: '拾った剣', tier: 'gold' };
    run.hero.weaponItem = item;
    assert.ok(c.havenTakeWeapon(other));
    assert.equal(run.hero.weaponItem, null);
    assert.deepEqual(c.havenRack().kept, item);
    assert.equal(c.havenTakeWeapon(was), '拾った剣');
    assert.deepEqual(run.hero.weaponItem, item);
  }
  // 開放していない武器は、持てない（拾った物は別）
  const p = save.persistent;
  const real = JSON.stringify(p);
  const shut = createDefaultSave();
  const closed = WEAPON_IDS.find((id) => !weaponUnlocked(shut.persistent, id));
  assert.ok(closed, '開放がいる武器がある');
  const w = inHaven('meadow', 15);
  assert.equal(w.c.havenTakeWeapon(closed), null);
  w.run.havenWeapon = { type: closed, name: '拾った物' };
  assert.equal(w.c.havenTakeWeapon(closed), '拾った物');
  assert.equal(JSON.stringify(p), real);
}

// ---- 6. 続きから ----
{
  const no = () => {};
  const boot = (save) => {
    const exp = new Exploration(B, save);
    const c = exp.combat;
    const g = { save, exp, c, logs: [], bgm: undefined };
    exp.on('floorKeep', ({ floor }) => keepFloor(save, exp, floor));
    exp.on('defeatStart', dropKeep);
    exp.on('stageClear', dropKeep);
    exp.on('havenStart', () => { g.bgm = null; });
    exp.on('havenLeave', ({ stageId }) => { g.bgm = stageId; });
    const flow = createStageFlow({
      B, save, clock: { pause: no, resume: no }, audio: { playSE: no, setMuffle: no }, bgm: { setStage: (id) => { g.bgm = id; } }, floatLog: { push: (l) => g.logs.push(l.text) }, exploration: exp, combat: c,
      timeMode: { mode: 'TURN', leave: no }, boundCharm: { clear: no }, offers: { showNext: no }, dock: () => null, isTitleActive: () => false, leaveTitle: no, takeRunEndTitle: () => null,
      clearRunFx: no, clearRecapFx: no, playIris: no, refreshBaseHero: () => { if (!c.bound && !c.solo) { freshDreamHero(save); c.eco.applyBaseStats(); save.currentRun.relics = []; } }, refreshCorruption: no, clearNormalDebuffs: () => { c.conditions.reset(); c.climax.restore({ afterglowTurns: 0 }); exp.refresh(); },
      applyDebugLoadout: no, companionsWelcome: () => 0, lewdAllyWelcome: () => 0, campBanter: no, heroLevelInfo: () => ({ can: false })
    });
    Object.assign(g, flow);
    exp.startBase();
    return g;
  };
  const reopen = (g) => { saveNow(g.save); return boot(loadSave()); };
  for (const id of WITH_BOSS) {
    mem.clear();
    const last = floorsOf(id);
    const g = boot(createDefaultSave());
    g.enterStage(id);
    g.exp.startFloor(last - 1);
    g.save.currentRun.gold = 77;
    g.save.currentRun.hero.mp = 10;
    g.exp.goFloor(last);
    assert.equal(g.bgm, null, '拠点と同じ、しずかな曲');
    g.save.currentRun.havenWeapon = null;
    const h = reopen(g);
    const kept = readKeep(h.save);
    assert.deepEqual([kept?.stageId, kept?.floor, kept?.data.currentRun.haven], [id, last, last], `${id}：控え`);
    assert.equal(h.resumeStage(), true);
    assert.ok(h.exp.haven && h.exp.haven.next === last && h.exp.map.look === 'isle', `${id}：セーフティルームから`);
    assert.equal(h.save.currentRun.floor, last - 1);
    assert.deepEqual([h.save.currentRun.gold, h.save.currentRun.hero.mp], [77, h.save.currentRun.hero.maxMp]);
    assert.equal(h.bgm, null);
    h.exp.descend();
    assert.ok(!h.exp.haven && h.save.currentRun.floor === last && h.bgm === id, `${id}：ボスの階へ・曲ももどる`);
    const k = reopen(h);
    assert.equal(readKeep(k.save).data.currentRun.haven ?? null, null);
    assert.equal(k.resumeStage(), true);
    assert.ok(!k.exp.haven && k.save.currentRun.floor === last && k.exp.bossGate, `${id}：ボスの階から`);
    // 撤退：拠点へ。次の冒険には、残らない
    const q = reopen(k);
    q.resumeStage();
    q.exp.startHaven(last);
    assert.equal(q.exp.canRetreat(), null, 'セーフティルームから、撤退できる');
    assert.equal(q.exp.retreatToBase(), null);
    assert.equal(readKeep(q.save), null);
    q.save.currentRun.webStart = null;   // ウェブの進みの画面は、ここでは出さない（画面が無い）
    q.showBaseCamp();
    assert.ok(q.exp.base && !q.exp.haven && !q.save.currentRun.haven && !q.save.currentRun.havenDone && !q.save.currentRun.havenWeapon);
    q.enterStage(id);
    assert.ok(!q.exp.haven && q.save.currentRun.floor === 1);
  }
}

// ---- 7. 仲間とエロ味方 ----
{
  // 同行している子は、そばに。助けを待っている子・さらわれた子は、門の先の階のまま
  const ids = COMPANION_IDS.slice(0, 3);
  const { exp, c, save } = world('meadow', 30, { edit: (s) => { for (const id of ids) s.persistent.companions[id].join = true; } });
  c.companionsStartRun?.();
  const st = c.companionState();
  for (const id of ids) assert.ok(st[id], `${id}：同行`);
  exp.startFloor(4);
  Object.assign(st[ids[0]], { status: 'ACTIVE' });
  Object.assign(st[ids[1]], { status: 'RESCUE' });
  Object.assign(st[ids[2]], { status: 'ABDUCTED' });
  const before = JSON.stringify([st[ids[1]].status, st[ids[2]].status]);
  exp.goFloor(5);
  const here = exp.units.filter((u) => u.adv?.companion).map((u) => u.adv.companion);
  assert.deepEqual(here, [ids[0]], `そばにいるのは ${here}`);
  assert.equal(JSON.stringify([c.companionState()[ids[1]].status, c.companionState()[ids[2]].status]), before, '決まりは、動かさない');
  assert.ok(near({ x: exp.hero.tx, y: exp.hero.ty }, (({ tx, ty }) => ({ x: tx, y: ty }))(exp.units.find((u) => u.adv?.companion))) <= 3);
  exp.descend();
  assert.equal(save.currentRun.floor, 5);
  assert.ok(exp.units.some((u) => u.adv?.companion === ids[0]), 'ボスの階にも、いっしょに');
}
{
  // エロ味方：部屋でくつろぎ、誘ってくる。乗ると限界に入り、そのままボスの階へ
  const id = 'maidAlly';
  const { exp, c, run } = world('mansion', 31, {
    edit: (s) => { for (const b of Object.keys(ALLY_OF)) s.persistent.companions[b] = { ...(s.persistent.companions[b] ?? {}), lost: true, join: false }; Object.assign(lewdAllyState(s.persistent, id), { met: true, join: true }); }
  });
  assert.ok(LEWD_ALLY_IDS.includes(id));
  c.lewdAllyStartRun();
  exp.startFloor(floorsOf('mansion') - 1);
  exp.goFloor(floorsOf('mansion'));
  assert.ok(exp.units.some((u) => u.lewdAlly || u.adv?.lewdAlly || u.speciesId === id || u.lewd), 'そばに出る');
  const R = exp.safeRoom;
  assert.deepEqual(R, { ...HAVEN_ROOM });
  assert.ok(exp.hero.tx >= R.x && exp.hero.tx < R.x + R.w && exp.hero.ty >= R.y && exp.hero.ty < R.y + R.h);
  const q = [];
  let now = 0;   // 時間の順に動かす（会話の打ち切りは、秒で数える）
  c.later = (sec, fn) => { q.push({ at: now + (sec ?? 0), fn }); q.sort((x, y) => x.at - y.at); };
  const next = () => { const e = q.shift(); now = e.at; e.fn(); };
  let asked = false;
  for (let i = 0; i < 80 && !asked; i++) {
    exp.doWait();
    settle(exp);
    for (let k = 0; k < 10 && q.length; k++) next();
    asked = c.choice?.id === LOUNGE_ASK || c.choice?.kind === LOUNGE_ASK || Boolean(c.choice);
  }
  assert.ok(asked, '誘ってくる');
  c.resolveChoice('accept');
  for (let k = 0; k < 20 && q.length; k++) next();
  assert.ok(run.limit, '乗ると、我慢がほどける');
  exp.descend();
  assert.ok(!exp.haven && run.limit, 'そのまま、ボスの階へ');
}
console.log(`ボス戦の前のセーフティルーム OK：${WITH_BOSS.length} ステージ・置き物 ${Object.keys(HAVEN_PROPS).length} と店・続きから・持ちかえ・仲間`);
