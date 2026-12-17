// File: tools/test-strike-contact.mjs
// 2026-12-02：チャームポイントで直接責める演出の型（挟み込み・吸い付き）と、強い技ほど残る痕（combatClimax.charmStrike → 'bodyMark'）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { strikeFxOf, bindStrikeMotion, STRIKE_MOTIONS } from '../src/data/strikeFx.js';

// ---- 型 ----
assert.equal(strikeFxOf('kissVacuum').motion, 'suck', '吸う技は、吸い付き');
assert.equal(strikeFxOf('boPafu').motion, 'sandwich', 'ぱふぱふは、挟み込み');
assert.equal(strikeFxOf('zzz', { name: '太ももで挟む', def: { attr: 'foot' } }).motion, 'sandwich', '名前に「挟」');
assert.equal(strikeFxOf('zzz', { name: '吸い付き', def: { attr: 'mouth' } }).motion, 'suck', '名前に「吸い付」');
assert.equal(strikeFxOf('zzz', { name: 'なにか', def: { attr: 'thigh' } }).motion, 'sandwich', '太ももの技は、挟み込み');
for (const m of ['sandwich', 'suck']) assert.ok(STRIKE_MOTIONS.includes(m));
// 拘束の重いリズム：揺れ・催眠などは、押し当ての型に寄せる（前は、いつも pop）
//   2026-12-17：胸の「揺らして」は、左右のゆさゆさ（yusa）。押し当てながら揺らす型
assert.ok(['press', 'smother', 'grind', 'sandwich', 'suck', 'kiss', 'squish', 'sit', 'tread', 'milk', 'lick', 'bounce', 'yusa'].includes(bindStrikeMotion('zzz', { name: '揺らして', def: { attr: 'bust' } })));
assert.equal(bindStrikeMotion('kissVacuum', {}), 'suck');

// ---- 痕：強い技ほど多い・押し当ての型ほど残る ----
function marksOf(power, motion, tries = 40) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  const e = exp.spawnEnemy('bustSuccubus', exp.hero.tx + 1, exp.hero.ty, 10) ?? exp.spawnEnemy('bustSuccubus', exp.hero.tx - 1, exp.hero.ty, 10);
  let n = 0;
  c.on('bodyMark', (m) => { n += m.n ?? 1; assert.equal(m.attr, 'bust'); });
  for (let i = 0; i < tries; i++) c.charmStrike(e, 'bust', { beats: 3, gapSec: 0.4, power, motion, sound: false });
  return n / tries;
}
const p0 = marksOf(0, 'press');
const p2 = marksOf(2, 'press');
const p4 = marksOf(4, 'press');
assert.equal(p0, 0, '弱い技（段 0）は、痕が残らない');
assert.ok(p2 > 1 && p2 < 2.2, `段 2：1〜2 つ（${p2}）`);
assert.ok(p4 >= 3.9, `中央の技（段 4）：4 つ（${p4}）`);
assert.ok(marksOf(3, 'whisper') < marksOf(3, 'press'), 'ささやきは、押し当てより残りにくい');
console.log('strike-contact: ok');
