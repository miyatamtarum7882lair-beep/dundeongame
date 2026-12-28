// File: tools/test-lens.mjs
// マップのレンズ（遠くのピントぼけ・灯りのにじみ。data/lens.js・ui/lens.js。2026-12-24）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LENS, lensSpecOf, lensRows } from '../src/data/lens.js';
import { ATMOS } from '../src/data/atmosphere.js';
import { saveSchema } from '../src/data/saveSchema.js';

// 1. 表：マップの名前が本物か・値のはんい
for (const [st, maps] of Object.entries(LENS)) for (const [id, s] of Object.entries(maps)) {
  const name = `${st}:${id}`;
  assert.ok(ATMOS[st]?.[id], `${name}：そんなマップは無い`);
  assert.ok(s.far >= 4, `${name}：主人公の近く（4 マス）までは、ぼかさない（${s.far}）`);
  assert.ok(s.soft > 0 && s.deep >= s.soft && s.deep <= 8, `${name}：ぼけの強さ`);
  for (const k of ['spark', 'bloom', 'wide']) assert.ok(s[k] >= 0 && s[k] <= 1, `${name} の ${k}`);
  assert.ok(Number.isInteger(s.gate) && s.gate >= 1 && s.gate <= 4, `${name} の gate（1 だと、床や壁まで光る）`);
}
// 2. 天候・時刻・光の表（ATMOS）にあるマップは、ぜんぶレンズがある。外は空が見えるので、部屋の中より近くからぼかす。地図が無いときは、何もしない
for (const [st, maps] of Object.entries(ATMOS)) for (const id of Object.keys(maps)) assert.ok(LENS[st]?.[id], `${st}:${id}：レンズの表に無い`);
assert.equal(lensSpecOf(null), null);
assert.equal(lensSpecOf({ stageId: 'なし' }), null);
assert.equal(lensSpecOf({ stageId: 'meadow', terrain: 'forest' }), LENS.meadow.forest);
assert.equal(lensSpecOf({ stageId: 'dungeon', terrain: 'stone' }), LENS.dungeon.stone);
assert.equal(lensSpecOf({ stageId: 'dungeon', terrain: '名前の無い区画' }), LENS.dungeon._);
assert.equal(lensSpecOf({ stageId: 'mansion', mansionLook: 'garden' }), LENS.mansion.garden);
assert.equal(lensSpecOf({ stageId: 'castle', castleLook: 'gate' }), LENS.brothel.gate);
assert.equal(lensSpecOf({ look: 'isle' }), LENS.isle._);

// 3. ぼかす行：濃さの合計はいつも 1・多くて 2 行・近くの行は入らない・歩いているあいだ、どの行のぼけも急に変わらない
const spec = LENS.meadow.forest;
const at = (row, hy) => lensRows(spec, hy).filter(([r]) => r > row).reduce((n, [, k]) => n + k, 0);   // その行が受ける、ぼけの濃さ
for (let hy = 20; hy >= 12; hy -= 0.05) {
  const L = lensRows(spec, hy);
  assert.ok(L.length <= 2, `${hy}：${L.length} 行`);
  assert.ok(Math.abs(L.reduce((n, [, k]) => n + k, 0) - 1) < 1e-9, `${hy}：濃さの合計`);
  for (const [r] of L) assert.ok(Number.isInteger(r) && hy - r >= spec.far - 1e-9, `${hy}：近すぎる行 ${r}`);
  for (let row = 0; row < 25; row++) {
    if (hy - row <= spec.far) assert.equal(at(row, hy), 0, `${hy}：近くの行 ${row} が、ぼけている`);
    assert.ok(Math.abs(at(row, hy) - at(row, hy - 0.05)) < 0.09, `${hy}：行 ${row} のぼけが、急に変わる`);
  }
}

// 4. つなぎ：設定で切れる・セーブのはじめの値がある・地下ではしない
assert.equal(saveSchema.settings.mapLens, true);
const view = fs.readFileSync(new URL('../src/ui/view/mapRows.js', import.meta.url), 'utf8');
assert.match(view, /settings\?\.mapLens !== false \? lensSpecOf\(map\) : null/);
assert.match(view, /1 - F\.cellarK \* 2/);
assert.ok(fs.readFileSync(new URL('../src/ui/menu/settingsPage.js', import.meta.url), 'utf8').includes('s.mapLens = '), '設定の画面に、切り替えが無い');
console.log('test-lens: ok');
