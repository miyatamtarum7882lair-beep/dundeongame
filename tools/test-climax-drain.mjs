// File: tools/test-climax-drain.mjs
// 2026-12-04：絶頂のドレイン 1 回ごと（battle/combatClimaxDrain.js）：部位の弱さが刻まれる・能力が貯まって吸われる・演出が出る
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { weakPct } from '../src/battle/weakness.js';

const save = createDefaultSave();
save.currentRun.stageId = 'dungeon';
Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
save.persistent.rp = 1000;
const exp = new Exploration(B, save);
exp.arena = { enemies: [] };
exp.startFloor(1);
exp.arena = null;
exp.map.isVisible = () => true;
exp.units = exp.units.filter((u) => u.kind === 'hero');
const c = exp.combat;
c.later = (_s, fn) => fn();
const hero = exp.hero;
let spot = null;
for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!spot && exp.map.isWalkable(hero.tx + dx, hero.ty + dy)) spot = { x: hero.tx + dx, y: hero.ty + dy };
const e = exp.spawnEnemy('kissDevil', spot.x, spot.y, 30);
assert.ok(e, '女の子を置けた');

const fxs = [];
const fx0 = c.fx.bind(c);
c.fx = (o) => { fxs.push(o); return fx0(o); };

// 弱さ：吸われるたびに +weakPct%
const w0 = weakPct(save.persistent, 'mouth');
const rp0 = save.persistent.rp;
const N = Math.ceil(1 / B.climaxDrain.statPerPulse);
for (let i = 0; i < N; i++) c.climaxDrainHit(e, 'mouth', { lost: 500, levelsLost: 1 });
assert.ok(Math.abs(weakPct(save.persistent, 'mouth') - w0 - B.climaxDrain.weakPct * N) < 1e-6, `唇に弱い +${B.climaxDrain.weakPct}% ×${N}`);
// 能力：N 回で 1 度、その子の好きな能力（小悪魔は抵抗。無ければ、いちばん多い能力）を吸う
const gone = rp0 - save.persistent.rp;
const anyStat = gone > 0 || fxs.some((o) => o.type === 'damage' && /我慢の最大値|抵抗|耐性|雪辱/.test(o.text ?? ''));
assert.ok(anyStat, '能力が吸われた（ポップアップ）');
// ポップアップと演出
assert.ok(fxs.some((o) => o.type === 'damage' && /唇に弱い \+/.test(o.text ?? '')), 'デバフのポップアップ');
assert.ok(fxs.some((o) => o.type === 'beam'), '主人公とその子を、光の帯でつなぐ');
assert.ok(fxs.some((o) => o.type === 'swirl'), 'その子の部位へ、吸いこまれる');
// 相方（loss: false）：演出だけ
const w1 = weakPct(save.persistent, 'mouth');
c.climaxDrainHit(e, 'mouth', { lost: 500, levelsLost: 0 }, { loss: false });
assert.equal(weakPct(save.persistent, 'mouth'), w1, '相方の分では、弱さは刻まれない');
// 吸われていない（0）なら、何もしない
const n0 = fxs.length;
c.climaxDrainHit(e, 'bust', { lost: 0, levelsLost: 0 });
assert.equal(fxs.length, n0);
// 部位ごとに、動きが違う
for (const a of ['bust', 'hip', 'foot', 'hand']) {
  const st = c.climaxDrainStyle(e, a);
  assert.ok(st.words.length && st.shapes.length, a);
}
assert.notEqual(c.climaxDrainStyle(e, 'hip').motion, c.climaxDrainStyle(e, 'mouth').motion);

// 音：部位ごとに違う SE を、その子の位置から（合成音があり、表にもある）
const { SE_TABLE } = await import('../src/data/seTable.js');
const { VISCERAL_SYNTH } = await import('../src/core/visceralSynth.js');
const ses = new Set();
for (const a of ['mouth', 'bust', 'hip', 'foot', 'hand', 'all']) {
  const id = c.climaxDrainStyle(e, a).se;
  assert.ok(SE_TABLE[id] && typeof VISCERAL_SYNTH[SE_TABLE[id].synth] === 'function', `${a} の音 ${id}`);
  ses.add(id);
}
assert.equal(ses.size, 5, '口・胸・尻・足・手で、5 つの音');
const heard = [];
c.on('se', (o) => heard.push(o));
c.climaxDrainHit(e, 'foot', { lost: 500, levelsLost: 2 });
assert.ok(heard.some((o) => o.id === 'climaxDrainGrind' && o.tx === e.tx), '足で吸われた音が、その子の位置から鳴る');

// まとめ表示：同じ瞬間に何人も吸ったら、部位ごとに 1 行
const queued = [];
c.later = (_s, fn) => queued.push(fn);
const m0 = fxs.length;
c.climaxDrainHit(e, 'mouth', { lost: 500, levelsLost: 1 }, { idx: 0 });
c.climaxDrainHit(e, 'mouth', { lost: 500, levelsLost: 1 }, { idx: 1 });
c.climaxDrainHit(e, 'mouth', { lost: 500, levelsLost: 1 }, { idx: 2 });
const weakPops = () => fxs.slice(m0).filter((o) => o.type === 'damage' && /唇に弱い/.test(o.text ?? ''));
assert.equal(weakPops().length, 0, 'まとめる間は、まだ出さない');
queued.splice(0).forEach((fn) => fn());
assert.equal(weakPops().length, 1, '1 行にまとまる');
assert.ok(/×3/.test(weakPops()[0].text), weakPops()[0].text);
c.later = (_s, fn) => fn();
console.log('climax drain: ok');
