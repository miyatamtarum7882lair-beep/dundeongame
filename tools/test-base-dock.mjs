// File: tools/test-base-dock.mjs
// 拠点の用事の帯（2026-12-15。ui/baseDock.js）：出撃の小窓に出すステージの一覧
import assert from 'node:assert/strict';
import { dockStages } from '../src/ui/baseDock.js';
import { STAGES } from '../src/data/stages.js';

const open = new Set(['dungeon']);
const list = dockStages((id) => open.has(id), (id) => id === 'dungeon');
assert.equal(list.length, STAGES.filter((s) => !s.planned).length, '準備中でないステージを全部');
const first = list.find((s) => s.id === 'dungeon');
assert.ok(first.open && first.cleared && first.why === '', '開いている・クリア済み');
for (const s of list.filter((x) => !x.open)) assert.match(s.why, /(ステージ\d|エクストラ\d?)「.+」をクリアすると開く/, `閉じている理由：${s.id}`);
assert.deepEqual(list.map((s) => s.no), [...list.map((s) => s.no)].sort((a, b) => a - b), 'ステージの番号の順');
console.log('test-base-dock: ok');
