// File: tools/test-stage3-webs.mjs
// 2026-11-28：ステージ 3 のスキルウェブ（data/girlWebs4.js）。どのノードも実際に効く（名前だけのノードが無い）。
//   汎用の効果（battle/skillTree.js）：cfg・skillMul・meterGain・meterDrain・onHit が、戦闘で働く
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { STAGE3_TABLE } from '../src/data/stage3Girls.js';
import { GIRL_METERS } from '../src/data/girlMeters.js';
import { STATUSES } from '../src/data/conditioning.js';
import { webCfg, treeState } from '../src/battle/skillTree.js';
import { addMeter } from '../src/battle/girls/common.js';

const code = ['src/battle', 'src/battle/girls', 'src/battle/girls/stage3'].flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(`${d}/${f}`, 'utf8'))).join('\n');
const get = (o, path) => path.split('.').reduce((v, k) => v?.[k], o);

// ---- どのノードにも効果があり、効果の中身が正しい ----
for (const id of Object.keys(STAGE3_TABLE)) {
  const T = SKILL_TREES[id];
  assert.ok(T, `${id}：ウェブ`);
  const skills = new Set(STAGE3_TABLE[id].skills.map((s) => s[0]));
  const base = id === 'twinDevil' ? B.girls.twinAngel : B.girls[id];   // 双子は、二人で一つのしくみ
  const nodes = [...T.charm, ...T.cruel, ...T.tease, T.complete];
  assert.equal(nodes.length, 16);
  for (const n of nodes) {
    assert.ok(n.effects?.length, `${id}「${n.name}」：効果がある`);
    for (const e of n.effects) {
      if (e.kind === 'cfg') assert.equal(typeof get(base, e.path), 'number', `${id}「${n.name}」：数値 ${e.path} がある`);
      if (e.kind === 'skillMul') for (const s of e.skills) assert.ok(skills.has(s), `${id}「${n.name}」：技 ${s} はこの子の技`);
      if (e.kind === 'meterGain' || e.kind === 'meterDrain') assert.ok(GIRL_METERS[e.meter], `${id}「${n.name}」：メーター ${e.meter}`);
      if (e.kind === 'onHit') {
        assert.ok(STATUSES[e.status], `${id}「${n.name}」：状態 ${e.status}`);
        for (const s of e.skills) assert.ok(skills.has(s), `${id}「${n.name}」：技 ${s} はこの子の技`);
      }
      if (e.kind === 'flag') assert.ok(code.includes(`'${e.id}'`), `${id}「${n.name}」：flag ${e.id} を、しくみが見ている`);
      if (e.kind === 'skill') assert.ok(skills.has(e.id), `${id}「${n.name}」：覚える技`);
    }
    assert.ok(!/行動が賢くなる/.test(n.desc), `${id}「${n.name}」：中身の無い説明が残っていない`);
  }
}

// ---- 戦闘で働く ----
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero, p: save.persistent };
}
const openAll = (p, id) => { const st = treeState(p, id); st.pts = { charm: 54, cruel: 54, tease: 54 }; st.complete = true; };   // 1 周目だけ（周回は test-web-laps.mjs）

{
  const t = setup();
  // cfg：開く前は balance.js のまま、開くと変わる
  assert.equal(webCfg(t.p, 'kissBunny', B), B.girls.kissBunny, '開く前は、そのまま');
  openAll(t.p, 'kissBunny');
  const k = webCfg(t.p, 'kissBunny', B);
  assert.ok(k.throw.everySec < B.girls.kissBunny.throw.everySec && k.marksMax === B.girls.kissBunny.marksMax + 1, '連投・キスマークのしるし');
  assert.equal(B.girls.kissBunny.marksMax, 5, 'もとの数値は変えない');
  // 双子：妹のウェブの数値も、姉のしくみに重なる
  openAll(t.p, 'twinDevil');
  assert.ok(webCfg(t.p, 'twinDevil', B).ear.mpRate > B.girls.twinDevil.ear.mpRate, '両耳いじめ（耳拘束）');
  // skillMul：その技の吸う量
  const kb = t.exp.spawnEnemy('kissBunny', t.hero.tx + 1, t.hero.ty, 30);
  assert.ok(t.c.webDrainMul(kb, 'kbBig') > t.c.webDrainMul(kb, 'kbPeck'), '唇の主：深いキスだけ強く');
  // meterDrain：唇の跡が多いほど
  const m0 = t.c.webDrainMul(kb, 'kbPeck');
  t.c.setMeter('kissBunny.lips', 5);
  assert.ok(t.c.webDrainMul(kb, 'kbPeck') > m0 * 1.25, 'キスの嵐：跡がいっぱいで ×1.3');
  // meterGain：溜まりやすい
  openAll(t.p, 'hypnoSister');
  const h = addMeter(t.c, 'hypnoSister.hypno', 10, { max: 100 });
  assert.ok(Math.abs(h - 10 * 1.3 * 1.12 * 1.1 * 1.15 * 1.2) < 1e-9, '導き手：催眠 ×1.3（2026-12-11：小さなノード「催眠の育ち」×1.12 も。2026-12-20：尖り 3 つ ×1.1・×1.15・×1.2 も）');
  // onHit：当たると一時状態
  openAll(t.p, 'bigHipBunny');
  const bh = t.exp.spawnEnemy('bigHipBunny', t.hero.tx - 1, t.hero.ty, 30);
  const r = Math.random;
  Math.random = () => 0;
  t.c.webOnHit(bh, { skillId: 'bhPush' });
  Math.random = r;
  assert.ok(t.c.conditions.has('gazeLocked'), 'まんまるお尻：見とれる');
  // 媚薬漬け（cfg）：媚薬の重なりの上限 +2
  openAll(t.p, 'witchSuccubus');
  assert.equal(webCfg(t.p, 'witchSuccubus', B).potion.stackMax, B.girls.witchSuccubus.potion.stackMax + 2);
  // 夢中の一撃：夢中 80 で大きな一撃
  assert.equal(webCfg(t.p, 'bigHipBunny', B).craze.max, B.girls.bigHipBunny.craze.max - 20);
}

console.log('test-stage3-webs: ok');
