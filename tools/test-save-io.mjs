// File: tools/test-save-io.mjs
// 2026-12-04：セーブの書き出し・読み込み（core/storage.js の exportSaveText・importSaveText・replaceSave。設定の「セーブデータ」）
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { createDefaultSave, SAVE_VERSION } = await import('../src/data/saveSchema.js');
const { exportSaveText, importSaveText, replaceSave, saveNow, loadSave } = await import('../src/core/storage.js');

const save = createDefaultSave();
save.persistent.runCount = 12;
save.persistent.rp = 345;
save.persistent.weak = { mouth: 21 };
const text = exportSaveText(save);
const back = importSaveText(text);
assert.equal(back.persistent.runCount, 12, '書き出して、読み込める');
assert.equal(back.persistent.rp, 345);
assert.deepEqual(back.persistent.weak, { mouth: 21 });
assert.equal(back.version, SAVE_VERSION);
// 模擬戦中は、始める前の状態を書き出す
const sb = createDefaultSave();
sb.persistent.rp = 1;
sb.sandboxBackup = JSON.stringify({ ...createDefaultSave(), persistent: { ...createDefaultSave().persistent, rp: 999 } });
assert.equal(importSaveText(exportSaveText(sb)).persistent.rp, 999, '模擬戦の前の状態');
// セーブでないファイル
assert.throws(() => importSaveText('not json'), /読めない形式/);
assert.throws(() => importSaveText('{"a":1}'), /中身が違う/);
assert.throws(() => importSaveText(JSON.stringify({ ...save, version: SAVE_VERSION + 1 })), /新しい版/);
// 差し替えたあとは、このページでは保存しない（閉じるときの保存で上書きしない）
replaceSave(back);
const other = createDefaultSave();
other.persistent.runCount = 1;
assert.equal(saveNow(other), false, '差し替えたあとは、保存しない');
assert.equal(loadSave().persistent.runCount, 12, '読み直すと、読み込んだセーブ');
console.log('save io: ok');
