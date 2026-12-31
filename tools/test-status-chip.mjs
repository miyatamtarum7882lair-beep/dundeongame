// File: tools/test-status-chip.mjs
// 右下の状態の印：28px の印の下に書く字が、印からはみ出さない（説明の文は、カーソルを合わせたときだけ）。2026-12-31
import assert from 'node:assert/strict';
import { GIRL_METERS } from '../src/data/girlMeters.js';
import { buildStatusEntries, chipText, drawStatusPanel, drawStatusTooltip } from '../src/ui/statusPanel.js';
import { B } from '../src/data/balance.js';

const wide = (s) => [...s].reduce((n, ch) => n + (ch === ' ' ? 0.3 : /[\x21-\x7e]/.test(ch) ? 0.6 : 1), 0);   // 字の幅（1 ＝ 全角）
const ok = (text, from) => {
  assert.ok(!/[（）・]/.test(text), `説明まで書いている：${from} → ${text}`);
  assert.ok(wide(text) <= 3, `印からはみ出す：${from} → ${text}`);
};

// 書きかえの形
assert.equal(chipText({ detail: '12ターン' }), '12T');
assert.equal(chipText({ detail: '4ターン・守られている' }), '4T');
assert.equal(chipText({ detail: '50/100（もう片方の耳へ、呼ぶ）・攻撃 −2%', ratio: 0.5 }), '50', '割合は、下の棒で分かる');
assert.equal(chipText({ detail: '2/3', ratio: 0.6 }), '2/3', '短いものは、そのまま');
assert.equal(chipText({ detail: 'この冒険' }), '', 'ずっと続くものは、数を書かない');
assert.equal(chipText({ detail: '発症', ratio: 1 }), '発症');

// 女の子ごとの、たまっていくもの：どの数でも、はみ出さない（お金など、けたの多いものは、描くときに詰める）
const run = { floor: 1, bmAtkFloor: 1, bmAtkSec: 9, girlMeters: {}, hmMenu: { order: ['mouth', 'bust', 'hand', 'hip', 'foot'], i: 1, scold: true } };
for (const [key, def] of Object.entries(GIRL_METERS)) {
  for (const n of [1, def.max * 0.35, def.max * 0.5, def.max * 0.75, def.max]) {
    const v = Math.max(1, Math.round(def.max > 1000 ? Math.min(n, 9999) : n));
    ok(chipText({ detail: def.detail(v, run), short: def.short?.(v, run), ratio: v / def.max }), `${key} ${def.detail(v, run)}`);
  }
}
assert.equal(GIRL_METERS['headMaid.menu'].short(1, run), '胸', '献立は、いまの一品');
ok(GIRL_METERS['thiefChan.kamo'].short(100, { girlMeters: { 'thiefChan.kamoLock': 1 } }), 'カモ確定');

// 描く：字は、印の幅までに詰めて描く。画面の右の端を越えない
const noop = () => {}, drawn = [];
const pen = new Proxy({ measureText: (s) => ({ width: String(s).length * 8 }), fillText: (text, x, y, max) => { drawn.push({ text, x, y, max }); } }, { get: (o, k) => o[k] ?? noop, set: (o, k, v) => { o[k] = v; return true; } });
const rows = buildStatusEntries({ buffs: [{ id: 'charmGuard', label: '約束のお守り', turnsLeft: null }, { id: 'atkUp', label: '攻撃力アップ', turnsLeft: 12 }], afterglowTurns: 4, smallTurns: 999 })
  .concat([{ id: 'girl:x', kind: 'state', label: '上納', glyph: '納', detail: '123456', ratio: 0.5, color: '#ffd36b' }]);
const size = B.debuffPanel.iconSize;
const hits = drawStatusPanel(pen, rows, { width: 1280, height: 720, fontFamily: 'x', size, gap: B.debuffPanel.iconGap });
assert.equal(hits.length, rows.length);
const small = drawn.filter((d) => d.max != null);
assert.deepEqual(small.map((d) => d.text), ['この階', '4T', '12', '123456']);
for (const d of small) assert.ok(d.max < size && d.x + d.max / 2 <= 1280 - 16, d.text);

// 合わせたとき：全部の文。ずっと続くものに「残り … ターン」と書かない
const tip = (id) => { drawn.length = 0; drawStatusTooltip(pen, hits.find((h) => h.entry.id === id), { fontFamily: 'x', width: 1280 }); return drawn.map((d) => d.text).join(' '); };
assert.match(tip('charmGuard'), /この冒険のあいだ/);
assert.doesNotMatch(tip('charmGuard'), /残り/);
assert.match(tip('atkUp'), /残り 12 ターン/);
assert.match(tip('afterglow'), /守られている/);
console.log('状態の印：はみ出さない・全部の文は合わせたとき OK');
