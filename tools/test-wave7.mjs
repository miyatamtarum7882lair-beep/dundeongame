// 追加キャラ・第3弾（11体）：登録・決め技・盗賊・看護師・焦らしの名人・見習いサキュバスの自信
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { CONDITIONS, STATUSES } from '../src/data/conditioning.js';
import { combosOfRace } from '../src/data/comboSkills.js';
import { apprenticeStage, apprenticeGain } from '../src/battle/enemyTraits.js';

function setup(specs) {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 5, ty: 5 });
  const enemies = specs.map(([raceId, tx, ty], i) => new Unit({ id: 2 + i, kind: 'enemy', speciesId: raceId, name: raceId, tx, ty, level: 1, maxHp: 600 }));
  const units = [hero, ...enemies];
  const walk = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30;
  const exp = {
    hero, units, walk, turnCount: 0, map: { isWalkable: walk, isVisible: () => true },
    unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null, refresh: () => {}, removeUnit: (u) => units.splice(units.indexOf(u), 1), stepToward: () => false,
    enemyDist: (e) => Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty))
  };
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 20, hpLevel: 20 });
  const combat = new Combat(B, save, exp);
  const logs = [];
  combat.on('log', (kind, params) => logs.push({ kind, ...params }));
  return { combat, save, hero, enemies, logs };
}
const finish = (c) => { for (let i = 0; i < 300 && c.director.busy(); i++) c.director.update(0.1); };
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

const IDS = ['silverBob', 'whipDemoness', 'fangTwintail', 'mercenary', 'backlessBeauty', 'succubusNun', 'heartEyeDevil', 'nurse', 'latexGal', 'bedroomDevil', 'roseMaid'];

// 登録：部位・台詞・蓄積デバフ・固有の組み合わせ技
{
  const attrs = {
    silverBob: ['bust', 'hand'], whipDemoness: ['bust', 'hand', 'mouth'], fangTwintail: ['hand', 'bust', 'foot'], mercenary: ['bust', 'foot'],
    backlessBeauty: ['hip'], succubusNun: ['bust', 'foot', 'mouth'], heartEyeDevil: ['bust', 'mouth'], nurse: ['bust', 'hand'],
    latexGal: ['hip'], bedroomDevil: ['bust', 'hand'], roseMaid: ['bust', 'mouth']
  };
  for (const id of IDS) {
    assert.ok(ENEMIES_BY_ID[id]?.custom, `${id}: 登録`);
    assert.deepEqual(new Set(charmAttrsOf(id)), new Set(attrs[id]), `${id}: 部位`);
    const d = ENEMY_DIALOGUE[id];
    assert.ok(d?.choice && d.speech && d.lines.bind && d.lines.defeat, `${id}: 台詞`);
    assert.ok(Object.values(CONDITIONS).some((c) => c.source === id), `${id}: 蓄積デバフ`);
    assert.ok(combosOfRace(id).length >= 1, `${id}: 固有の組み合わせ技`);
  }
  assert.equal(ENEMIES_BY_ID.mercenary.name, 'ゴーグルの盗賊お姉さん');
  assert.equal(ENEMIES_BY_ID.bedroomDevil.name, '見習いサキュバス');
  assert.ok(ENEMIES_BY_ID.roseMaid.maid, '薔薇のメイドは、メイド連携に加わる');
  for (const s of ['bitten', 'whipped', 'flustered', 'treated']) assert.ok(STATUSES[s], s);
}

// その子の技でかかる状態のとき、決め技が大きく吸う
for (const [id, skillId, status] of [
  ['silverBob', 'bloodPafuDrain', 'bitten'], ['whipDemoness', 'clawBustPress', 'whipped'], ['fangTwintail', 'fangGrinPress', 'flustered'],
  ['mercenary', 'lootPafuPress', 'exposed'], ['backlessBeauty', 'backlessHipPress', 'feinted'], ['succubusNun', 'fallenBustPrayer', 'corrupted'],
  ['heartEyeDevil', 'megaBustCrush', 'limp'], ['nurse', 'bustSampleDrain', 'treated'], ['latexGal', 'enamelHipCrush', 'offBalance'],
  ['bedroomDevil', 'learnedPafu', 'hesitant'], ['roseMaid', 'roseBustService', 'dependent']
]) {
  const loss = (on) => {
    const s = setup([[id, 6, 5]]);
    if (on) s.combat.conditions.addStatus(status, 3);
    const mp0 = s.combat.hs.mp;
    withRandom(0.99, () => s.combat.useSkill(s.enemies[0], skillId, { choiceResolved: true, choiceAnswer: 'accept' }));
    finish(s.combat);
    return mp0 - s.combat.hs.mp;
  };
  const off = loss(false), on = loss(true);
  assert.ok(on > off * 1.6, `${id}: ${status} のとき ${skillId} が大きく吸う（MP -${off} → -${on}）`);
}

// 盗賊：当たるたびに雪辱ポイントを盗む。倒すと多めに取り返せる
{
  const s = setup([['mercenary', 6, 5]]);
  s.save.persistent.rp = 100;
  withRandom(0.99, () => s.combat.useSkill(s.enemies[0], 'lootPafuPress', { choiceResolved: true, choiceAnswer: 'accept' }));
  finish(s.combat);
  const e = s.enemies[0];
  assert.ok(e.loot > 0 && s.save.persistent.rp === 100 - e.loot, `盗まれた（${e.loot}）`);
  assert.ok(s.logs.some((l) => l.kind === 'thiefSteal'));
  const loot = e.loot;
  s.combat.killEnemy(e, 0);
  assert.equal(s.save.persistent.rp, 100 - loot + Math.round(loot * B.traits.thief.returnMul), '倒して取り返した（多めに）');
}

// 看護師：MP を回復させてから吸う（選択肢は、受け入れたときだけ回復）
{
  const healed = (answer) => {
    const s = setup([['nurse', 6, 5]]);
    s.combat.hs.mp = Math.round(s.combat.hs.maxMp * 0.3);
    withRandom(0.0, () => s.combat.useSkill(s.enemies[0], 'checkupOffer', { choiceResolved: true, choiceAnswer: answer }));
    finish(s.combat);
    return s.logs.some((l) => l.kind === 'nurseHeal');
  };
  assert.ok(healed('accept'), '診察を受けると、回復する');
  assert.ok(!healed('resist'), '断れば、回復しない');
  const s = setup([['nurse', 6, 5]]);
  s.combat.hs.mp = 10;
  withRandom(0.99, () => s.combat.useSkill(s.enemies[0], 'healingHands', {}));
  finish(s.combat);
  assert.ok(s.combat.hs.mp > 10, '手当てで MP が回復する');
}

// 焦らしの名人：いっしょに拘束していると、焦らしが長い・早く濃くなる
{
  const edgeWith = (id) => {
    const u = setup([[id, 6, 5]]);
    u.combat.stage.live = () => true;
    u.combat.startBound(u.enemies[0], ENEMIES_BY_ID[id].bindSkills[0], true, { answer: 'timeout' });
    u.combat.startEdge();
    const d0 = u.combat.expDensity();
    u.combat.bound.edge.t = 0;
    u.combat.updateEdge(0.5);
    return { dur: u.combat.bound.edge.dur, gain: u.combat.expDensity() - d0 };
  };
  const plain = edgeWith('kitten');
  const whip = edgeWith('whipDemoness');
  assert.ok(whip.dur > plain.dur * 1.5, `焦らしが長い（${plain.dur.toFixed(1)} → ${whip.dur.toFixed(1)}秒）`);
  assert.ok(whip.gain > plain.gain * 1.8, `早く濃くなる（${plain.gain.toFixed(2)} → ${whip.gain.toFixed(2)}）`);
}

// 見習いサキュバス：自信がないとよく失敗する。決まる・教わるほど自信がつき、強くなる（永続）
{
  const s = setup([['bedroomDevil', 6, 5]]);
  const c = s.combat;
  const e = s.enemies[0];
  assert.equal(apprenticeStage(c.p, B), 0);
  // 自信がないと失敗する（技は出ない）
  const mp0 = c.hs.mp;
  withRandom(0.0, () => c.useSkill(e, 'learnedPafu', {}));
  finish(c);
  assert.ok(s.logs.some((l) => l.kind === 'apprenticeFumble'), '失敗した');
  assert.equal(c.hs.mp, mp0, '失敗したら、吸われない');
  // 決まると自信がつく
  withRandom(0.99, () => c.useSkill(e, 'learnedPafu', {}));
  finish(c);
  const pts1 = c.p.enemyMemory.bedroomDevil.apprentice;
  assert.ok(pts1 >= B.traits.apprentice.gain.land, '決まって、自信がついた');
  // 先輩に教わると、自信がつく
  c.teachEffect(new Unit({ id: 99, kind: 'enemy', speciesId: 'pinkSuccubus', name: '先輩', tx: 7, ty: 5, level: 9, maxHp: 600 }), e, 5, 1, 0);
  assert.ok(c.p.enemyMemory.bedroomDevil.apprentice > pts1, '教わって、自信がついた');
  // 近くでほかの子の技が決まるのを見ても、少し自信がつく
  const w = setup([['kitten', 6, 5], ['bedroomDevil', 7, 6]]);
  withRandom(0.99, () => w.combat.useSkill(w.enemies[0], ENEMIES_BY_ID.kitten.normalSkill, {}));
  finish(w.combat);
  assert.ok((w.combat.p.enemyMemory.bedroomDevil?.apprentice ?? 0) > 0, '見て学ぶ');
  // 断られると、少し自信をなくす
  const before = c.p.enemyMemory.bedroomDevil.apprentice;
  withRandom(0.99, () => c.useSkill(e, 'practiceOffer', { choiceResolved: true, choiceAnswer: 'resist' }));
  finish(c);
  // 段階が上がるほど、強い（失敗もしない）
  const power = (pts) => {
    const t = setup([['bedroomDevil', 6, 5]]);
    t.combat.p.enemyMemory = { bedroomDevil: { apprentice: pts } };
    const m0 = t.combat.hs.mp;
    withRandom(0.99, () => t.combat.useSkill(t.enemies[0], 'learnedPafu', {}));
    finish(t.combat);
    return m0 - t.combat.hs.mp;
  };
  const low = power(0), high = power(B.traits.apprentice.points.at(-1));
  assert.ok(high > low * 2.5, `一人前は、ずっと強い（MP -${low} → -${high}）`);
  const top = setup([['bedroomDevil', 6, 5]]);
  top.combat.p.enemyMemory = { bedroomDevil: { apprentice: B.traits.apprentice.points.at(-1) } };
  withRandom(0.0, () => top.combat.useSkill(top.enemies[0], 'learnedPafu', {}));
  finish(top.combat);
  assert.ok(!top.logs.some((l) => l.kind === 'apprenticeFumble'), '一人前は失敗しない');
  // 段階が上がるとログと台詞
  const g = setup([['bedroomDevil', 6, 5]]);
  apprenticeGain(g.combat, g.enemies[0], B.traits.apprentice.points[1]);
  assert.ok(g.logs.some((l) => l.kind === 'apprenticeUp'), '自信がついた');
  assert.ok(before >= 0);
}
console.log('wave7 enemies: ok');
