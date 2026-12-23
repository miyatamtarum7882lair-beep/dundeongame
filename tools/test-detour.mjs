// 寄り道（階段を降りるときの部屋選び）・雪辱ポイントの新しい強化・早送りの時計
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { DETOURS, pickDetours } from '../src/data/detours.js';
import { BASE_UPGRADES } from '../src/data/shopCatalog.js';
import { GameClock } from '../src/core/timer.js';

function enter(stageId = 'dungeon') {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  const r = Math.random;
  let first = true;
  Math.random = () => { if (first) { first = false; return 0.999; } return r(); };   // 特別な階にしない
  try { exp.startFloor(1); } finally { Math.random = r; }
  exp.combat.stairToll = () => false;   // まれに出る「階段番のエリート」に引き止められると、降りられない（2026-12-23）
  return { save, exp, c: exp.combat };
}
const enemies = (exp) => exp.units.filter((u) => u.kind === 'enemy' && !u.eventSpawn).length;   // イベント（採用面接の階）で増えた子は数えない

// 選択肢：重ならない。道しるべで +1
{
  for (let i = 0; i < 20; i++) {
    const o = pickDetours(3);
    assert.equal(new Set(o).size, 3);
  }
  const { exp, save } = enter();
  assert.equal(exp.detourOptions().length, B.detour.offer);
  save.persistent.baseUpgrades.detourPlus = 1;
  assert.equal(exp.detourOptions().length, B.detour.offer + 1);
  for (const d of DETOURS) assert.ok(B.detour[d.id], `${d.id} の数値がある`);
}

// 画面（detour の受け手）があるときは、降りる前に止まって選ぶ。無いときはそのまま降りる
{
  const { exp, save } = enter();
  exp.descend();
  assert.equal(save.currentRun.floor, 2, '受け手が無ければ、そのまま降りる');
  let asked = null;
  exp.on('detour', (o) => { asked = o; });
  exp.descend();
  assert.ok(asked && asked.options.length === B.detour.offer, '選択肢が出る');
  assert.equal(save.currentRun.floor, 2, '選ぶまでは降りない');
  exp.descend();   // 選んでいる最中は、もう一度降りても何も起きない
  exp.resolveDetour(asked.options[0]);
  assert.equal(save.currentRun.floor, 3);
  assert.equal(exp.pendingDetour, null);
}

// 休憩の泉：HP・MP が回復する
{
  const { exp, c } = enter();
  exp.pendingDetour = { floor: 2, options: ['spring'] };
  c.hs.mp = 1;
  c.hs.hp = 1;
  exp.resolveDetour('spring');
  assert.equal(c.hs.mp, c.hs.maxMp);
  assert.equal(c.hs.hp, c.hs.maxHp);
  assert.equal(exp.floorDetour, 'spring');
}

// 行商ちゃんの部屋：次の階に必ずいる
for (let i = 0; i < 10; i++) {
  const { exp } = enter();
  exp.pendingDetour = { floor: 2, options: ['merchant'] };
  exp.resolveDetour('merchant');
  assert.ok(exp.merchant, '行商ちゃんがいる');
}

// 宝物の間：お金の山が増え、装備が必ず落ちている。敵も増える
//   2026-12-19：10 回の合計だと、40 回に 1 回ほど 1.3 倍に届かなかった（53 → 68）。30 回に増やして、ぶれを小さく
{
  let golds = 0;
  let base = 0;
  for (let i = 0; i < 30; i++) {
    const a = enter();
    base += a.exp.pickups.filter((p) => p.kind === 'gold' && !p.shop).length;
    a.exp.pendingDetour = { floor: 1, options: ['treasure'] };
    a.exp.resolveDetour('treasure');
    golds += a.exp.pickups.filter((p) => p.kind === 'gold' && !p.shop).length;
    assert.ok(a.exp.pickups.some((p) => ['weapon', 'weaponItem', 'gear'].includes(p.kind)), '装備が必ず落ちている');
  }
  assert.ok(golds > base * 1.3, `お金の山が増える（${base} → ${golds}）`);
}

// 誘惑の小部屋：技能を選べる・濃さが上がる。静かな回廊：敵が減る
{
  const { exp, c, save } = enter();
  let offered = null;
  c.on('runSkillOffer', (o) => { offered = o; });
  const before = save.currentRun.expDensity ?? 0;
  exp.pendingDetour = { floor: 2, options: ['temptation'] };
  exp.resolveDetour('temptation');
  assert.ok(offered && offered.options.length > 0, '技能を選べる');
  assert.ok((save.currentRun.expDensity ?? 0) > before, '濃さが上がる');
  assert.ok(save.currentRun.runSkillOfferTitle, '見出しが付く');

  // 乱数を固定して比べる（2026-11-27：12 回のくじでは、たまに逆転して落ちていた）
  let seed = 12345;
  const rnd0 = Math.random;
  Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let normal = 0;
  let quiet = 0;
  for (let i = 0; i < 30; i++) {
    const a = enter();
    normal += enemies(a.exp);
    const b = enter();
    b.exp.pendingDetour = { floor: 1, options: ['quiet'] };
    b.exp.resolveDetour('quiet');
    quiet += enemies(b.exp);
  }
  Math.random = rnd0;
  assert.ok(quiet < normal * 0.85, `静かな回廊は敵が少ない（${normal} → ${quiet}）`);
}

// 新しい強化：一覧にあり、効く
{
  for (const id of ['entryPick', 'battleSense', 'merchantLuck', 'pickupLuck', 'restoreUp', 'detourPlus']) {
    assert.ok(BASE_UPGRADES[id], id);
    assert.ok(BASE_UPGRADES[id].cost(0) > 0);
  }
  // 夢の選び手：入るときのスキルを、候補から選ぶ
  const { c, save } = enter();
  let offered = null;
  c.on('runSkillOffer', (o) => { offered = o; });
  save.persistent.baseUpgrades.entryPick = 2;
  c.grantEntrySkill();
  assert.equal(offered?.options.length, 3, '3 つから選ぶ');
  assert.ok(offered.options.every((id) => save.currentRun.runSkillOffer.includes(id)));
  // 0 段なら、これまでどおりランダムに 1 つ
  const b = enter();
  b.save.persistent.baseUpgrades.entryPick = 0;
  const got = b.c.grantEntrySkill();
  assert.ok(typeof got === 'string' && b.save.currentRun.runSkills[got] === 1);

  // 戦いの勘：15 − 2 = 13 体ごとに選べる
  const k = enter();
  k.save.persistent.baseUpgrades.battleSense = 2;
  let n = 0;
  k.c.on('runSkillOffer', () => { n += 1; });
  for (let i = 0; i < 26; i++) {
    k.c.runSkillOnKill();
    k.save.currentRun.runSkillOffer = null;
  }
  assert.equal(n, 2, '26 体で 2 回');
}

// 早送りの時計：speed 倍で進む
{
  const clock = new GameClock();
  clock.tick(0);
  clock.speed = 3;
  const dt = clock.tick(50);
  assert.ok(Math.abs(dt - 0.15) < 1e-9);
  clock.pause('x');
  assert.equal(clock.tick(100), 0, 'ポーズ中は進まない');
}

// 拠点の表示と、入ったときのレベルは同じ。開始レベルは勇者の力の解放だけで決まり（デバッグで上書きしない）、上限は Lv9999
{
  const { heroStartLevel, heroDreamLevel } = await import('../src/battle/heroBonus.js');
  const { freshDreamHero } = await import('../src/core/storage.js');
  const save = createDefaultSave();
  save.persistent.baseUpgrades.heroPower = 3;
  assert.equal(heroStartLevel(save.persistent, B), B.heroDream.startLevel + 3 * B.heroDream.levelPerUnlock);
  assert.equal(freshDreamHero(save).level, heroStartLevel(save.persistent, B), '入ったときのレベル ＝ 拠点の表示');
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), startLevel: 5000 };
  assert.equal(freshDreamHero(save).level, heroStartLevel(save.persistent, B), '前のセーブに残ったデバッグの開始レベルは、効かない');
  save.persistent.baseUpgrades.heroPower = BASE_UPGRADES.heroPower.max;
  assert.equal(heroDreamLevel(save.persistent, B), 9999, '最大まで上げると Lv9999');
  assert.equal(B.battle.heroLevelMax, 9999);
  // 勇者の力の解放の説明：いま → 次（最大まで上げたら）
  const { upgradeDesc } = await import('../src/data/shopCatalog.js');
  const d = upgradeDesc(BASE_UPGRADES.heroPower, 3, B);
  assert.ok(d.includes('Lv1300') && d.includes('Lv1400') && d.includes('Lv9999'), d);
  assert.ok(upgradeDesc(BASE_UPGRADES.heroPower, BASE_UPGRADES.heroPower.max, B).includes('Lv9999（最大）'));
  assert.equal(upgradeDesc(BASE_UPGRADES.maxMp, 0, B), BASE_UPGRADES.maxMp.desc, 'ふつうの説明はそのまま');
}

console.log('detour / new base upgrades / fast forward: ok');

// すべてのデータの初期化：敵も勇者もはじめから。設定・デバッグ設定・チャームポイントは残す（チャームポイントは選んで消せる）
{
  const { resetAllData } = await import('../src/core/resetAllData.js');
  const save = createDefaultSave();
  const same = save;
  save.persistent.rp = 999;
  save.persistent.baseUpgrades.heroPower = 40;
  save.persistent.enemyPerks = { kitten: { raceLevel: 50 } };
  save.persistent.weak = { bust: 14 };
  save.persistent.stageClears = { dungeon: 2 };
  save.persistent.charmPoints = { kitten: { bust: [{ cx: 0.5, cy: 0.5, zoom: 2 }] } };
  save.persistent.debugSettings.allStages = true;
  save.settings.bgmVolume = 0.123;
  save.currentRun.gold = 500;
  save.sandboxBackup = 'x';
  const done = resetAllData(save);
  assert.ok(done.length > 0);
  assert.equal(save, same, '同じ save のまま（画面じゅうが持っている）');
  assert.equal(save.persistent.rp ?? 0, 0, '雪辱ポイント');
  assert.equal(save.persistent.baseUpgrades.heroPower ?? 0, 0, '拠点の強化');
  assert.deepEqual(save.persistent.enemyPerks ?? {}, {}, '種族レベル・育った能力');
  assert.deepEqual(save.persistent.weak ?? {}, {}, '永続デバフ（◯◯に弱い）');
  assert.deepEqual(save.persistent.stageClears ?? {}, {}, 'クリア記録');
  assert.equal(save.currentRun.gold ?? 0, 0, 'お金');
  assert.equal(save.sandboxBackup, undefined, '模擬戦の控えも消える');
  assert.equal(save.settings.bgmVolume, 0.123, '設定は残る');
  assert.equal(save.persistent.debugSettings.allStages, true, 'デバッグ設定は残る');
  assert.ok(save.persistent.charmPoints.kitten, 'チャームポイントは残る');
  resetAllData(save, { withCharm: true });
  assert.deepEqual(save.persistent.charmPoints ?? {}, {}, '選べば、チャームポイントも消える');
  console.log('reset all data: ok');
}

// 最大MP：レベル 1 ごとに +1（100 ごとに +100）。魔力の器の分を足す。吸われてレベルが下がると減る
{
  const { newRunHero } = await import('../src/data/saveSchema.js');
  const { loseHeroExp } = await import('../src/battle/expDrain.js');
  const { expNeeded } = await import('../src/battle/damage.js');
  const save = createDefaultSave();
  const base = 800;
  assert.equal(B.battle.levelUp.mp, 1);
  assert.equal(newRunHero(save.persistent, B.battle.levelUp, 1000).maxMp, base + 999);
  const h = newRunHero(save.persistent, B.battle.levelUp, 9999);
  assert.equal(h.maxMp, base + 9998, 'Lv9999 で 10798（魔力の器なし）');
  h.exp = 0;
  loseHeroExp(h, expNeeded(9998, B) * 5, { needFn: (lv) => expNeeded(lv, B), levelUp: B.battle.levelUp, keepHp: true });
  assert.ok(h.maxMp < base + 9998 && h.maxMp === base + h.level - 1, '吸われてレベルが下がると、最大MPも減る');
  console.log('max mp per level: ok');
}
