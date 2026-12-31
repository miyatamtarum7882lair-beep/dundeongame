// File: tools/test-base-dock.mjs
// 拠点の用事の帯（2026-12-15。ui/baseDock.js）：出撃の小窓に出すステージの一覧
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { baseTodo } from '../src/battle/baseTodo.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { BaseDock, dockStages } from '../src/ui/baseDock.js';
import { STAGES, finalGate } from '../src/data/stages.js';

const list = dockStages((id) => id !== 'brothel', (id) => id === 'dungeon', finalGate({ stageClears: { dungeon: 1 } }));
assert.equal(list.length, STAGES.filter((s) => !s.planned).length, '準備中でないステージを全部');
const first = list.find((s) => s.id === 'dungeon');
assert.ok(first.open && first.cleared && first.why === '', '開いている・クリア済み');
assert.deepEqual(list.filter((x) => !x.open).map((s) => [s.id, s.why, s.pips]), [['brothel', 'あと 3 つクリア、または 10 回負けると開く', 'クリア ♥♡♡♡\n負け 0 / 10']], '閉じているのは淫魔城だけ。わけと、ハートの数');
assert.equal(list.at(-1).id, 'brothel', '淫魔城は、いちばん下');
// 帯そのもの（2026-12-31）：本物の「いま、できること」（battle/baseTodo.js）を渡して、組み立てられる。
//   項目を 1 つ消したら、拠点に入るたびに例外になって、帯が空になっていた（置き物の側のテストでは、見つからなかった）
{
  const el = () => {
    const kids = [];
    return { kids, style: {}, dataset: {}, textContent: '', clientWidth: 0, offsetTop: 0, append: (...k) => kids.push(...k), replaceChildren: (...k) => kids.splice(0, kids.length, ...k), addEventListener() {}, remove() {}, contains: () => false, blur() {} };
  };
  globalThis.document = { createElement: el, addEventListener() {} };
  const save = createDefaultSave(), P = save.persistent, state = { room: 'camp', todo: baseTodo(P, B), buddies: [{ id: 'priest', name: '僧侶ちゃん', notice: null }], extras: [], stages: list, retry: null, first: false, level: null };
  const dock = new BaseDock({ container: el(), B, save, act() {}, state: () => state });
  const words = () => { const out = [], walk = (e) => { if (e.textContent) out.push(e.textContent); e.kids?.forEach(walk); }; walk(dock.root); return out; };
  dock.update(true);
  for (const w of ['拠点の用事', '夢の門へ', '補充の箱', '旅の掲示板', '僧侶ちゃん', '図鑑']) assert.ok(words().includes(w), `帯に「${w}」がある`);
  dock.openStagePop(el(), list);
  for (const s of list) assert.ok(words().includes(s.name), `小窓に「${s.name}」がある`);
  dock.update(false);
  Object.assign(state, { todo: null, room: 'gallery' });
  dock.update(true);
  assert.ok(words().includes('浮島へ'), '面影の間でも、組み立てられる');
}
console.log('test-base-dock: ok');
