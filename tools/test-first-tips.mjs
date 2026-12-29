// はじめての案内（src/core/firstTips.js・src/data/firstTips.js）：出す順番・1 回だけ・止める札・前から遊んでいる人には出さない
import assert from 'node:assert/strict';
import { FirstTips } from '../src/core/firstTips.js';
import { FIRST_TIPS } from '../src/data/firstTips.js';
import { deepMerge, migrate } from '../src/core/storage.js';
import { saveSchema } from '../src/data/saveSchema.js';

const NONE = { base: false, busy: false, halted: false, runs: 0, webReady: false, webOpened: false, steps: 0, attacks: 0, skills: 0, climaxes: 0, floorsDown: 0, enemyDist: Infinity, stairsSeen: false, boundSec: 0, limitSec: 0, limit: false, choice: false, inDomain: false };
const game = (seen = {}, on = true) => {
  const st = { on, seen };
  const tips = new FirstTips({ store: () => st });
  /** 1 秒ぶん進めて、出ている札の id */
  const at = (s = {}, sec = 1) => { let t = null; for (let i = 0; i < Math.max(1, Math.round(sec * 10)); i++) t = tips.update({ ...NONE, ...s }, 0.1); return t?.id ?? null; };
  return { st, tips, at };
};

// 1. はじめて遊ぶ人の流れ：拠点 → 歩く → 攻撃 → 捕まる → 階段 → 帰ってきて、強くする
{
  const { st, tips, at } = game();
  assert.equal(at({ base: true }), 'gate');
  assert.equal(at({ base: true, busy: true }), null, 'ステージを選ぶ小窓が開いている間は、隠す');
  assert.equal(at({ base: true }), 'gate', '閉じたら、また出る');
  assert.equal(at({ steps: 0 }, 3), 'walk');
  assert.ok(st.seen.gate, '冒険に出たら、済んだことに');
  assert.equal(at({ steps: 3 }, 0.1), null, '歩けたら、消える');
  assert.equal(at({ steps: 3, enemyDist: 3 }, 1), null, 'すぐ次は出さない');
  assert.equal(at({ steps: 3, enemyDist: 3 }, 2), 'attack');
  assert.equal(at({ steps: 9, attacks: 1, enemyDist: 1 }, 0.1), null);
  // 止める札は、間を空けずに出る。「わかった」まで消えない
  assert.equal(at({ steps: 9, attacks: 1, busy: true, boundSec: 0.3 }), null);
  assert.equal(at({ steps: 9, attacks: 1, busy: true, boundSec: 0.7 }, 0.1), 'bound');
  assert.equal(at({ steps: 9, attacks: 1, busy: true, halted: true }, 5), 'bound');
  tips.close();
  assert.equal(at({ steps: 9, attacks: 1, busy: true, boundSec: 9 }), null, '2 回めは出ない');
  assert.equal(at({ steps: 9, attacks: 1, stairsSeen: true }, 3), 'stairs');
  assert.equal(at({ steps: 9, attacks: 1, floorsDown: 1 }), null);
  // HP が減った：14 秒で、ひとりでに消える
  assert.equal(at({ climaxes: 1 }, 3), 'climax');
  assert.equal(at({ climaxes: 1 }, 10), 'climax');
  assert.equal(at({ climaxes: 1 }, 4), null);
  assert.ok(st.seen.climax);
  assert.equal(at({ base: true, runs: 1 }, 3), null, '開けるノードが無ければ、出さない');
  assert.equal(at({ base: true, runs: 1, webReady: true }, 3), 'web');
  assert.equal(at({ base: true, runs: 1, webReady: true, webOpened: true }), null);
}
// 2. 教わる前にできた人には、出さない
{
  const { at } = game();
  assert.equal(at({ steps: 20, attacks: 4, skills: 1, enemyDist: 1 }, 5), null);
}
// 3. 止める札：ほかの理由で時間が止まっているあいだは出さない。限界で捕まったときは、先に限界の案内（もがけないので）
{
  const { tips, at } = game({ walk: true });
  assert.equal(at({ halted: true, busy: true, choice: true }), null);
  assert.equal(at({ busy: true, choice: true }), 'tempt');
  tips.close();
  assert.equal(at({ busy: true, boundSec: 3, limit: true, limitSec: 2 }), 'limit');
}
// 4. 出さない設定・前から遊んでいる人・誘いの画面を待たせるか
{
  assert.equal(game({}, false).at({ base: true }), null);
  assert.equal(game({ all: true }).at({ base: true }), null);
  assert.equal(game({ all: true }).tips.wants('tempt'), false);
  assert.equal(game().tips.wants('tempt'), true);
  const old = deepMerge(saveSchema, migrate({ version: saveSchema.version, settings: {}, persistent: { runCount: 3 } }));
  assert.deepEqual(old.settings.tips, { on: true, seen: { all: true } });
  const fresh = deepMerge(saveSchema, migrate({ version: saveSchema.version, settings: {}, persistent: { runCount: 0 } }));
  assert.deepEqual(fresh.settings.tips, { on: true, seen: {} });
  const mid = deepMerge(saveSchema, migrate({ version: saveSchema.version, settings: { tips: { on: true, seen: { walk: true } } }, persistent: { runCount: 3 } }));
  assert.deepEqual(mid.settings.tips.seen, { walk: true }, '途中まで読んだ人は、そのまま');
}
// 5. 札の形：id は重ならない・本文は 2 行まで・止める札は 3 つまで・消えるきっかけがある
{
  assert.equal(new Set(FIRST_TIPS.map((t) => t.id)).size, FIRST_TIPS.length);
  assert.ok(FIRST_TIPS.filter((t) => t.stop).length <= 3);
  for (const t of FIRST_TIPS) {
    assert.ok(t.text().length >= 1 && t.text().length <= 2, t.id);
    assert.ok(t.text().every((l) => l.length <= 60), `${t.id}：長すぎる`);
    for (const l of t.text()) assert.ok(/。$/.test(l) && !/undefined|（なし）/.test(l), `${t.id}：${l}`);
    assert.ok(t.stop || t.done || t.sec, `${t.id}：消えない`);
  }
}
console.log(`test-first-tips: ok（${FIRST_TIPS.length} 枚）`);
