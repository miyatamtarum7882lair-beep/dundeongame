import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { BuffManager } from '../src/battle/buffs.js';
import { InputGate } from '../src/core/inputGate.js';
import { buildStatusEntries } from '../src/ui/statusPanel.js';

// ---- BuffManager ----
{
  const b = new BuffManager();
  assert.equal(b.add('nope'), null);
  assert.deepEqual(b.add('atkUp'), { id: 'atkUp', refreshed: false });
  for (let i = 0; i < 5; i++) b.tick();
  assert.equal(b.entries()[0].turnsLeft, B.buffs.durationTurns - 5);
  assert.deepEqual(b.add('atkUp'), { id: 'atkUp', refreshed: true });
  assert.equal(b.entries()[0].turnsLeft, B.buffs.durationTurns);
  assert.equal(b.items.length, 1, 'refresh does not duplicate');
  b.add('drainGuard');
  assert.ok(Math.abs(b.mult('damage') - 1.3) < 1e-9);
  assert.ok(Math.abs(b.mult('drainTaken') - 0.7) < 1e-9);
  assert.equal(b.mult('escapeNeed'), 1);
  let expired = [];
  for (let i = 0; i < B.buffs.durationTurns; i++) expired = expired.concat(b.tick());
  assert.equal(b.items.length, 0);
  assert.ok(expired.includes('atkUp') && expired.includes('drainGuard'));
  const r = new BuffManager();
  r.restore([
    { id: 'atkUp', turnsLeft: 3 },
    { id: 'bad', turnsLeft: 3 },
    { id: 'atkUp', turnsLeft: 0 },
  ]);
  assert.equal(r.items.length, 1);
}

// ---- InputGate ----
{
  let active = false;
  const gate = new InputGate({ lockSec: 0.35, isActive: () => active });
  gate.onAction(0.2);
  assert.equal(gate.canAct(), true);
  active = true;
  gate.onAction(0.2);
  assert.equal(gate.canAct(), false);
  gate.update(0.54);
  assert.equal(gate.canAct(), false);
  gate.update(0.02);
  assert.equal(gate.canAct(), true);
  gate.clear();
  assert.equal(gate.canAct(), true);
}

// ---- status panel ----
{
  assert.deepEqual(buildStatusEntries({}), []);
  const entries = buildStatusEntries({
    buffs: [{ id: 'atkUp', label: 'Attack Up', turnsLeft: 12 }],
    buffTurns: 20,
    afterglowTurns: 7,
    erectTurns: 2,
    erectTotalTurns: 3
  });
  assert.deepEqual(entries.map((entry) => entry.id), ['erect', 'afterglow', 'atkUp']);
  assert.equal(entries[0].detail, '2ターン');
  assert.equal(entries[1].detail, '7ターン・守られている');
  assert.equal(entries[2].icon, 'sword');
  assert.equal(entries[2].detail, '12');
}
console.log('battle-logic: all checks passed');
