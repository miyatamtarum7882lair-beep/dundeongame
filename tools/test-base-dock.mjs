// File: tools/test-base-dock.mjs
// 拠点の用事の帯（2026-12-15。ui/baseDock.js）：出撃の小窓に出すステージの一覧
import assert from 'node:assert/strict';
import { dockStages } from '../src/ui/baseDock.js';
import { STAGES, finalGate } from '../src/data/stages.js';

const list = dockStages((id) => id !== 'brothel', (id) => id === 'dungeon', finalGate({ stageClears: { dungeon: 1 } }));
assert.equal(list.length, STAGES.filter((s) => !s.planned).length, '準備中でないステージを全部');
const first = list.find((s) => s.id === 'dungeon');
assert.ok(first.open && first.cleared && first.why === '', '開いている・クリア済み');
assert.deepEqual(list.filter((x) => !x.open).map((s) => [s.id, s.why, s.pips]), [['brothel', 'あと 3 つクリア、または 10 回負けると開く', 'クリア ♥♡♡♡\n負け 0 / 10']], '閉じているのは淫魔城だけ。わけと、ハートの数');
assert.equal(list.at(-1).id, 'brothel', '淫魔城は、いちばん下');
console.log('test-base-dock: ok');
