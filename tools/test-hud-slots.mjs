// 左上の HUD の枠（ui/hudSlots.js）：画面なしで描いて、スキル・レリック・「+N」の枠と説明が、エラーなく出るか
import assert from 'node:assert/strict';
const { B } = await import(`../src/data/balance.js`);
const { createDefaultSave } = await import(`../src/data/saveSchema.js`);
const { Exploration } = await import(`../src/dungeon/exploration.js`);
const { createHudSlots } = await import(`../src/ui/hudSlots.js`);
const save = createDefaultSave();
const exp = new Exploration(B, save);
exp.startFloor(1);
const c = exp.combat;
c.grantEntrySkill();
save.persistent.consumables.manaVial = 2;
for (const id of ['luckyBell', 'attackCap', 'cravingBlade', 'warmRing', 'sharpCharm', 'healEarring', 'guardBrooch', 'luckyCat', 'hawkMonocle', 'coolFan', 'firstRing', 'sandGlass', 'hunterBadge', 'mpUp', 'drainGuard', 'coolHead', 'killHeal', 'heartGuard']) {
  save.currentRun.relicOffer = [id];
  c.chooseRelic(id);
}
// 何をしても壊れない、canvas のかわり
const g = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
const input = { pointer: { overCanvas: true, x: 0, y: 0 } };
const hud = createHudSlots({ B, save, combat: c, clock: { time: 1 }, input, isTitle: () => false, atBase: () => false });
hud.draw(g);
const kinds = new Set();
for (let y = 74; y < hud.bottom; y += 8) for (let x = 16; x < 300; x += 8) {
  const s = hud.slotAt(x, y);
  if (!s) continue;
  input.pointer.x = x; input.pointer.y = y;
  hud.draw(g);
  hud.drawTooltip(g);
  kinds.add(s.kind);
}
for (const k of ['skill', 'relic', 'relicMore']) assert.ok(kinds.has(k), k + ' の枠がある');
assert.ok(!kinds.has('item'), 'アイテムは左上に出さない（2026-12-15：ステータスのアイテムのタブへ）');
assert.ok(hud.bottom > 74, '枠のいちばん下');
console.log('hud slots: ok');
