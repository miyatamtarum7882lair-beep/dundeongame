// File: tools/test-web-auto.mjs
// その子らしい小さなノード・あとから足したしくみのノード・あとから足した子のウェブ（2026-12-11。data/girlWebAuto.js・data/girlWebExtras.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { GIRL_METERS } from '../src/data/girlMeters.js';
import { STATUSES } from '../src/data/conditioning.js';
import { SKILL_TREES, ZONE_SIZE } from '../src/data/skillTrees.js';
import { minorNodesOf, autoTree, girlProfile, EXTRA_SLOTS, METER_NO_GAIN } from '../src/data/girlWebAuto.js';
import { GIRL_WEB_EXTRAS } from '../src/data/girlWebExtras.js';
import { outerNodes } from '../src/data/girlOuter.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { addTreePoints, treeEffects, webSkillMul } from '../src/battle/skillTree.js';
import { buildWorldLayout } from '../src/battle/webWorldLayout.js';
import { WEB_SLOTS } from '../src/data/lineages.js';

const get = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);
const ids = Object.keys(SKILL_TREES);

// ---- どの子の小さなノードも、その子のデータで効く（技は在る・メーターは在る・状態は在る） ----
const shapes = new Set();
for (const id of ids) {
  const m = minorNodesOf(id);
  assert.ok(m, `${id} の小さなノード`);
  for (const z of ['charm', 'cruel', 'tease']) {
    assert.equal(m[z].length, ZONE_SIZE, `${id} ${z} は 4 つ`);
    for (const n of m[z]) {
      assert.ok(n.name && n.desc && n.effects?.length, `${id} ${z} ${n.name}`);
      for (const x of n.effects) {
        if (x.skills) for (const s of x.skills) assert.ok(SKILL_DEFS[s], `${id} ${n.name}：技 ${s}`);
        if (x.skills) assert.ok(x.skills.length > 0, `${id} ${n.name}：技が空`);
        if (x.meter) assert.ok(GIRL_METERS[x.meter], `${id} ${n.name}：メーター ${x.meter}`);
        if (x.kind === 'meterGain') assert.ok(!METER_NO_GAIN.has(x.meter), `${id} ${n.name}：溜まり方の効かないメーター`);
        if (x.status) assert.ok(STATUSES[x.status], `${id} ${n.name}：状態 ${x.status}`);
        if (x.kind === 'cfg' && x.set == null) assert.equal(typeof get(B.girls?.[id], x.path), 'number', `${id} ${n.name}：cfg ${x.path} が balance に無い`);
      }
    }
  }
  shapes.add(JSON.stringify(m.charm[0].effects));
}
assert.ok(shapes.size > ids.length * 0.8, `小さなノードは子ごとに違う（${shapes.size} / ${ids.length}）`);

// ---- あとから足したしくみのノード：決まった席に入る ----
for (const [id, list] of Object.entries(GIRL_WEB_EXTRAS)) {
  assert.ok(ENEMIES_BY_ID[id], `${id} は敵の一覧にいる`);
  assert.ok(list.length <= EXTRA_SLOTS.length, `${id} は ${EXTRA_SLOTS.length} つまで`);
  const m = minorNodesOf(id);
  list.forEach((node, k) => {
    const [z, i] = EXTRA_SLOTS[k];
    assert.equal(m[z][i].name, node.name, `${id}：${node.name} は ${z}[${i}]`);
    assert.ok(m[z][i].extra);
  });
}
// 開くと効く（cfg・skillMul）
{
  const p = createDefaultSave().persistent;
  addTreePoints(p, 'gooGirl', { charm: 60, cruel: 60, tease: 60 }, B);
  assert.ok(treeEffects(p, 'gooGirl', B).some((x) => x.kind === 'cfg' && x.path === 'swamp.turns'), '粘液娘：乾かない沼が開く');
  addTreePoints(p, 'headMaid', { charm: 60, cruel: 60, tease: 60 }, B);
  assert.ok(webSkillMul(p, 'headMaid', 'hmOrder', B) > 1, 'メイド長：言いつけの声');
}

// ---- 外周：決め技をこぼれ技にしない・溜まり方の効かないメーターには meterGain を付けない ----
for (const id of ['bustSuccubus', 'sexyBunny', 'princess']) {
  const n = outerNodes(id).charm[1];
  const s = n.effects.find((x) => x.kind === 'spillSkill');
  if (s) assert.ok(!['succWakarase', 'bunnyZero', 'himeVacuum'].includes(s.skills[0]), `${id}：決め技はこぼれ技にしない（${s.skills[0]}）`);
}
for (const id of ['headMaid', 'pirate', 'bully', 'collarImp', 'fallenSister']) {
  const n = outerNodes(id).tease[0];
  assert.ok(!n.effects.some((x) => x.kind === 'meterGain'), `${id}：溜まり方の効かないメーターに meterGain を付けない`);
}

// ---- あとから足した子：データだけでウェブができる ----
{
  const fake = { ...ENEMIES_BY_ID.thiefChan, id: 'testNewGirl', name: 'テストちゃん' };
  ENEMIES_BY_ID.testNewGirl = fake;
  const t = autoTree('testNewGirl');
  for (const z of ['charm', 'cruel', 'tease']) assert.equal(t[z].length, ZONE_SIZE + 1, `新しい子の ${z}：ゾーン 4 ＋ ブリッジ`);
  assert.ok(t.complete?.effects?.length, '中央もある');
  assert.ok(girlProfile('testNewGirl').binds.length, '拘束を拾う');
  const m = minorNodesOf('testNewGirl');
  assert.equal(m.charm.length, ZONE_SIZE);
  const o = outerNodes('testNewGirl');
  assert.ok(o && o.charm[0].name.includes('極み'), '外周も名前ごと組み立てる');
  delete ENEMIES_BY_ID.testNewGirl;
}

// ---- 全体図：人数が増えても、すき間なく、どの子にも結びがある ----
{
  const slots = [...WEB_SLOTS];
  for (let k = 0; k < 12; k++) slots.push({ lineage: k % 2 ? 'imp' : 'bunny', n: 100 + k, id: `extra${k}`, role: null });
  const L = buildWorldLayout(slots);
  assert.equal(L.places.length, slots.length, '席が人数ぶん');
  let minGap = Infinity;
  for (let i = 0; i < L.places.length; i++) for (let j = i + 1; j < L.places.length; j++) minGap = Math.min(minGap, Math.hypot(L.places[i].x - L.places[j].x, L.places[i].y - L.places[j].y));
  assert.ok(minGap > 850, `重ならない（${Math.round(minGap)}）`);
  for (const pl of L.places) if (pl.id) assert.ok(L.bonds.some((b) => b.a.id === pl.id || b.b.id === pl.id), `${pl.id} に結び`);
  assert.ok(L.bonds.some((b) => !b.sameLineage), '系統をまたぐ結びもある');
}

console.log('test-web-auto ok');
