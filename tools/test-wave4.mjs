// 追加18体・後半10体（elite）・関連のある敵の湧き・連携攻撃の種類・見えているときだけのこすり合わせ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { ENEMIES, ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { ENEMY_DIALOGUE, CLIMAX_VOICE } from '../src/data/enemyDialogue.js';
import { CONDITIONS } from '../src/data/conditioning.js';
import { sharedGroup, relatedSpecies } from '../src/data/enemyGroups.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';

const WAVE4 = ['demonicLady', 'mischievousDevil', 'shyIdol', 'corruptionLady', 'pinkSuccubus', 'curvyLittleDevil', 'bluePrincess', 'blackSister', 'silverBunny', 'assertiveMaid'];
for (const id of WAVE4) {
  const e = ENEMIES_BY_ID[id];
  assert.ok(e, id);
  for (const skillId of [e.normalSkill, ...e.bindSkills, ...e.skills, e.advancedSkill]) {
    assert.ok(SKILL_DEFS[skillId] && B.skills[skillId] && (SKILL_STAGES[skillId] || SKILL_DEFS[skillId].setup), `${id}: ${skillId}`);   // 仕掛けの技（看板の攻め）は combatSignature.js が演出する
  }
  const d = ENEMY_DIALOGUE[id];
  if (id === 'silverBunny') assert.equal(e.choiceSkill, null, '白銀バニーは選択肢なし');
  else assert.equal(d?.choice?.skillId, e.choiceSkill, `${id}: 選択肢の技`);
  for (const scene of ['bind', 'request', 'climaxStart', 'defeat', 'danger', 'lowMp']) assert.ok(d.lines[scene], `${id}: 台詞 ${scene}`);
  assert.ok(CLIMAX_VOICE[id] && Object.values(CONDITIONS).some((c) => c.source === id), id);
  assert.ok(!JSON.stringify(d).includes('射精'), `${id}: 台詞の言い換え`);
}
assert.equal(ENEMIES.filter((e) => !e.custom).length, 39);   // 追加キャラ（custom）は別に数える

function setup(specs, { visible = () => true } = {}) {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 5, ty: 5 });
  const enemies = specs.map(([raceId, tx, ty], i) => new Unit({ id: 2 + i, kind: 'enemy', speciesId: raceId, name: raceId, tx, ty, level: 1, maxHp: 60 }));
  const units = [hero, ...enemies];
  const walk = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30;
  const exp = {
    hero, units, walk, turnCount: 0, map: { isWalkable: walk, isVisible: visible },
    unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null, refresh: () => {}, removeUnit: () => {}, stepToward: () => false
  };
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000 });
  const combat = new Combat(B, save, exp);
  const logs = [];
  combat.on('log', (kind, params) => logs.push({ kind, ...params }));
  return { combat, save, hero, enemies, logs };
}
const finish = (c) => { for (let i = 0; i < 300 && c.director.busy(); i++) c.director.update(0.1); };
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const use = (s, i, skill, ctx = {}) => { withRandom(0.99, () => s.combat.useSkill(s.enemies[i], skill, ctx)); finish(s.combat); };

// 魅了の連鎖：魅了中に当たると、3つの状態が連鎖する
{
  const s = setup([['demonicLady', 6, 5]]);
  s.combat.conditions.addStatus('charmed', 2);
  use(s, 0, 'charmCascade');
  for (const id of B.traits.charmChainStatuses) assert.ok(s.combat.conditions.has(id), id);
}
// 控えめアイドル：自信がつくほど強い（永続）
{
  const s = setup([['shyIdol', 7, 5]]);
  use(s, 0, 'sexyBeam');
  assert.equal(s.save.persistent.enemyMemory.shyIdol.confidence, 1);
}
// 桃髪サキュバス：奪った MP の累計を覚える
{
  const s = setup([['pinkSuccubus', 6, 5]]);
  use(s, 0, 'manaPlunder');
  assert.ok(s.save.persistent.enemyMemory.pinkSuccubus.absorbed > 0);
}
// むちむち小悪魔：視線ロックが最大で動けなくなり、目を逸らすと戻る
{
  const s = setup([['curvyLittleDevil', 7, 5]]);
  for (let i = 0; i < B.traits.gazeMax; i++) use(s, 0, 'lookBackTempt');
  assert.ok(s.logs.some((l) => l.kind === 'gazeLockMax'));
  use(s, 0, 'lookBackTempt');
  assert.equal(s.save.currentRun.gazeLock, 1);
  s.enemies[0].choiceCooldown = 0;
  s.combat.choice = { enemy: s.enemies[0], skillId: 'stillWatching', continueSkill: () => {} };
  s.combat.resolveChoice('resist');
  assert.equal(s.save.currentRun.gazeLock, 0, '目を逸らすと戻る');
}
// 堕落のお姉さん：甘い取引は「貸し付け」。その場で回復してくれて、あとで多めに取り立てられる（技の刷新）
{
  const s = setup([['corruptionLady', 7, 5]]);
  s.combat.hs.mp = 10;
  s.combat.exp.turnCount = 0;
  use(s, 0, 'sweetDealOffer');
  assert.ok(s.combat.hs.mp > 10, 'その場で回復する');
  const loan = s.enemies[0].loan;
  assert.ok(loan && loan.amount > 0, '貸しが付いた');
  s.combat.hs.mp = s.combat.hs.maxMp;
  s.combat.exp.turnCount = loan.dueTurn;
  const mp = s.combat.hs.mp;
  assert.equal(s.combat.collectLoan(s.enemies[0]), true, '取り立てに来る');
  assert.equal(mp - s.combat.hs.mp, loan.amount, '多めに取り立てられる');
}
// 白銀バニー：背後へ回り込み、背面から拘束すると経験値も吸う
{
  const s = setup([['silverBunny', 8, 5]]);
  s.hero.setDir(1, 0);
  use(s, 0, 'backOpen');
  assert.equal(s.enemies[0].tx, 4, '背後へ');
  s.combat.startBound(s.enemies[0], 'silverCling', true, { answer: 'resist', drainMul: 1 });
  assert.equal(s.combat.bound.isBackBind, true);
}
// 黒衣のシスター：拘束中に重圧が増し、抜け出しにくくなる
{
  const s = setup([['blackSister', 6, 5]]);
  s.combat.startBound(s.enemies[0], 'blackPressHold', true, { answer: 'resist', drainMul: 1 });
  const need = s.combat.bound.requiredClicks;
  for (let i = 0; i < B.traits.pressureEverySec * 2; i++) s.combat.boundSecond();
  assert.ok(s.combat.bound.pressure >= 2);
  assert.ok(s.combat.bound.requiredClicks > need);
}
// 強引な桃髪メイド：顔を逸らした回数を覚える
{
  const s = setup([['assertiveMaid', 7, 5]]);
  s.combat.choice = { enemy: s.enemies[0], skillId: 'lookAwayQ', continueSkill: () => {} };
  s.combat.resolveChoice('resist');
  assert.equal(s.save.persistent.enemyMemory.assertiveMaid.faceAways, 1);
}

// 関連のある敵：同じまとまりの仲間が一緒に湧きやすい
{
  assert.equal(sharedGroup('blondeMaid', 'sweetCatMaid'), 'maid');
  assert.ok(relatedSpecies('silverBunny').includes('sweetBunny'));
  let related = 0;
  let packs = 0;
  // 出現率は設定だけで決まる：設定が無ければ、どの子もだいたい同じくらい出る
  const count = {};
  for (let seed = 1; seed <= 900; seed++) {   // 子が増えたので、多めに数える
    for (const sp of generateFloor(seed * 7919, 1 + (seed % 3), B).enemySpawns) count[sp.species] = (count[sp.species] ?? 0) + 1;
  }
  const values = Object.values(count);
  const spawnable = ENEMIES.filter((e) => !e.npcOnly).length;   // 堕ちた冒険者は、ふだんは出ない
  const mean = values.reduce((x, y) => x + y, 0) / spawnable;
  assert.equal(values.length, spawnable, 'すべての子が出る');
  assert.ok(values.every((v) => v > mean * 0.5 && v < mean * 1.6), '偏りが無い');
  // 設定で 0 にした子は出ない・多くした子はよく出る
  const w = { kitten: 0, mikuGirl: 20 };   // 敵が増えたので、重みも多めに
  let kitten = 0;
  let miku = 0;
  for (let seed = 1; seed <= 100; seed++) for (const sp of generateFloor(seed, 1, B, w).enemySpawns) { if (sp.species === 'kitten') kitten++; if (sp.species === 'mikuGirl') miku++; }
  assert.equal(kitten, 0);
  assert.ok(miku > 50);
}

// 連携攻撃：同じまとまりは専用技（絆が無くても起きる）
{
  const s = setup([['blondeMaid', 6, 5], ['assertiveMaid', 5, 6]]);   // 固有の組み合わせ技を持たない二人
  assert.equal(s.combat.uniteType(s.enemies[0], s.enemies[1]).effect, 'chorus');
  withRandom(0.01, () => s.combat.enemyDecide(s.enemies[0], { dist: 1, sees: true }));
  assert.ok(s.logs.some((l) => l.kind === 'uniteAttack' && l.skill === 'メイド隊の総力ご奉仕'));
  const d = setup([['kitten', 6, 5], ['whisperDevil', 5, 6]]);
  assert.equal(d.combat.uniteType(d.enemies[0], d.enemies[1]).effect, 'whisper');
}

// こすり合わせ：見えていなくても、どんなときでも裏で始まり、進む
{
  let seen = false;
  const s = setup([['blondeMaid', 9, 5], ['sweetCatMaid', 10, 5]], { visible: () => seen });
  const pair = withRandom(0.0, () => s.combat.bonds.tryStart(1));
  assert.ok(pair, '見えていなくても始まる');
  s.combat.bonds.update(2);
  const el = pair.elapsed;
  s.combat.bonds.update(2);
  assert.ok(pair.elapsed > el, '見えない間も進む');
  assert.equal(s.combat.bonds.active.length, 1, '見えなくても終わらない');
  // 見せつけられると、二人の蓄積デバフが進む
  seen = true;
  const t = setup([['kitten', 9, 5], ['mikuGirl', 10, 5]]);
  const p2 = t.combat.bonds.start(t.enemies[0], t.enemies[1]);
  for (let i = 0; i < 8; i++) t.combat.bonds.update(B.pairBond.pulseSec);
  assert.ok(Object.values(t.save.currentRun.heroStatus.gauges).some((v) => v > 0), '見ているだけで溜まる');
  assert.ok(p2.elapsed > 0);
}

console.log('wave4 enemies: all checks passed');
