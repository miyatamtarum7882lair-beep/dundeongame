// File: tools/test-atmosphere.mjs
// マップごとの天候・時刻・光の表（data/atmosphere.js。2026-12-24）：表の抜け・まちがった名前・暗すぎ・光の向き
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TIMES, ARCS, ATMOS, atmosKeyOf, atmosSpecOf } from '../src/data/atmosphere.js';
import { MANSION_ROOMS } from '../src/data/mansionRooms.js';
import { EAST_TERRAINS } from '../src/dungeon/eastTerrains.js';
import { ACADEMY_TERRAINS } from '../src/dungeon/academyTerrains.js';
import { LAGOON_TERRAINS } from '../src/dungeon/lagoonTerrains.js';

const src = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const lum = (c) => (c[0] + c[1] + c[2]) / 3;
const ui = src('ui/atmosphere.js');
const AIR = new Set([...ui.slice(ui.indexOf('const AIR = {'), ui.indexOf('const airSprite')).matchAll(/^ {2}(\w+): \{/gm)].map((m) => m[1]));
const HORIZON = new Set([...ui.slice(ui.indexOf('const HORIZON = {'), ui.indexOf('/** 雲：')).matchAll(/^ {2}(\w+)\(/gm)].map((m) => m[1]));
assert.ok(AIR.size >= 9 && HORIZON.size >= 11, `舞うもの・遠くの景色の一覧が読めない（${AIR.size}・${HORIZON.size}）`);

// 1. 時刻の表：色は 6 桁・影は手前へ（窓は北の壁。光が北から差すので、影は南へ伸びる）
for (const [id, t] of Object.entries(TIMES)) {
  assert.equal(t.sky.length, 3, id);
  for (const c of [...t.sky, t.cloud, t.cloudLit, ...t.sil]) assert.match(c, /^#[0-9a-f]{6}$/, `${id} の色 ${c}`);
  assert.ok(t.dir.y > 0, `${id}：影が奥へ伸びている`);
  assert.ok(lum(t.amb) >= 140, `${id}：外が暗すぎる（${lum(t.amb)}）`);
  assert.match(t.key, /^\d+,\d+,\d+$/, id);
}
for (const [st, arc] of Object.entries(ARCS)) for (const t of arc) assert.ok(TIMES[t], `${st} の時刻 ${t}`);

// 2. どのマップにも、自分の行がある（「_」に落ちない）
const need = {
  dungeon: ['stone', 'prison', 'bath', 'library', 'boss'], meadow: ['meadow', 'forest', 'riverside', 'flowerField', 'boss'],
  district: ['plaza', 'club', 'rain', 'tavern', 'slum', 'casino'], mansion: [...MANSION_ROOMS.map((r) => r.id).filter((q) => q !== 'guest'), 'throne'],
  brothel: [...src('data/brothelFloors.js').matchAll(/id: '(\w+)', name: '[^']+', color: '#\w+', level:/g)].map((m) => m[1]),
  east: [...EAST_TERRAINS], academy: [...ACADEMY_TERRAINS], lagoon: [...LAGOON_TERRAINS]
};
assert.equal(need.brothel.length, 10, '城のマップの数');
for (const [st, ids] of Object.entries(need)) for (const id of ids) assert.ok(ATMOS[st][id], `${st}:${id} の天候・時刻・光が無い`);

// 3. 表の中の名前・値：時刻・舞うもの・遠くの景色・部屋の明るさ（主人公が見えないほど暗くしない）
const notes = new Set();
for (const [st, maps] of Object.entries(ATMOS)) for (const [id, M] of Object.entries(maps)) {
  const name = `${st}:${id}`;
  assert.ok(Boolean(M.indoor) !== Boolean(M.outdoor), `${name}：中か外か`);
  if (M.time) assert.ok(TIMES[M.time], `${name} の時刻 ${M.time}`);
  for (const [kind, n] of M.air ?? []) assert.ok(AIR.has(kind) && n > 0 && n <= 60, `${name} の舞うもの ${kind} ${n}`);
  if (M.horizon) assert.ok(HORIZON.has(M.horizon), `${name} の遠くの景色 ${M.horizon}`);
  if (M.indoor) assert.ok(M.amb.length === 3 && (id === '_' || lum(M.amb) >= 118), `${name}：暗すぎる（${M.amb}）`);
  for (const c of [M.torch, M.lamp, M.beam]) if (c) assert.match(c, /^\d+,\d+,\d+$/, name);
  if (id !== '_') { assert.ok(M.note && !notes.has(M.note), `${name}：どんな場面か（note）が無い・ほかと同じ`); notes.add(M.note); }
}

// 4. マップ → 表の引き方・階が進むと時刻が進む・決めた時刻は動かない
assert.deepEqual(atmosKeyOf({ stageId: 'mansion', mansionLook: 'library' }), ['mansion', 'library']);
assert.deepEqual(atmosKeyOf({ stageId: 'brothel', castleLook: 'throne' }), ['brothel', 'throne']);
assert.deepEqual(atmosKeyOf({ look: 'isle', stageId: 'dungeon' }), ['isle', '_']);
// 拠点の浮島：浸食が進むほど、桃色の夜へ（明るさは、はじめと変わらず見やすいまま）
const isle = [0, 1, 2, 3, 4].map((invasion) => atmosSpecOf({ look: 'isle', camp: { invasion } }, 1));
assert.deepEqual(isle[0].amb, TIMES.starNight.amb);
assert.deepEqual(isle[4].amb, ATMOS.isle._.pink.amb);
for (let k = 1; k < 5; k++) { assert.ok(isle[k].amb[0] > isle[k - 1].amb[0] && isle[k].amb[2] < isle[k - 1].amb[2], `浸食 ${k}：桃色へ`); assert.ok(lum(isle[k].amb) >= 180); }
assert.deepEqual(TIMES.starNight.amb, [202, 198, 232], '浸食の色を混ぜても、もとの表は変わらない');
assert.equal(atmosKeyOf({ stageId: 'unknown', terrain: 'x' }), null);
assert.equal(atmosSpecOf({ stageId: 'unknown' }, 1), null);
const at = (floor) => atmosSpecOf({ stageId: 'meadow', terrain: 'meadow' }, floor).time;
assert.deepEqual([1, 2, 3, 4, 5, 9].map(at), ['golden', 'sunset', 'dusk', 'night', 'fullMoon', 'fullMoon']);
for (const f of [1, 3, 5]) assert.equal(atmosSpecOf({ stageId: 'mansion', mansionLook: 'library' }, f).time, 'golden');
const wet = atmosSpecOf({ stageId: 'meadow', terrain: 'riverside' }, 2), dry = atmosSpecOf({ stageId: 'meadow', terrain: 'boss' }, 5);
assert.ok(wet.shadow < TIMES.sunset.shadow, '雨雲の下は、影が淡い');
assert.equal(dry.shadow, TIMES.fullMoon.shadow, '雲の無い満月は、影がくっきり');
for (const v of [...wet.amb, ...dry.amb]) assert.ok(Number.isFinite(v) && v > 0 && v <= 300);

// 5. 窓の決め方が、壁の絵と同じ式のまま（ui/windowLight.js の OLD・学園の WIN_AT）：絵だけ変えると、窓の無い所から光が差す
const win = src('ui/windowLight.js');
for (const [f, expr] of [['ui/kitchen3d.js', '(x * 5 + y * 3) % 3'], ['ui/laundry3d.js', '(x + y * 2) % 3'], ['ui/lab3d.js', '(x + y * 2) % 3'], ['ui/music3d.js', '(x * 5 + y) % 3']]) { assert.ok(src(f).includes(expr), `${f} の壁の決め方が変わった`); assert.ok(win.includes(expr), expr); }
const aca = src('ui/academy/walls.js');
for (const [id, k, p] of [['classWing', 1300, 0.28], ['clinicLab', 1310, 0.24], ['canteen', 1321, 0.24], ['bookMusic', 1330, 0.22], ['councilRoom', 1340, 0.2]]) {
  assert.ok(aca.includes(`${id}: [${k}, ${p}`), `${id} の窓の表`);
  assert.match(aca.slice(aca.indexOf(`hash(x, y, ${k})`)), new RegExp(`^hash\\(x, y, ${k}\\);\\s+if \\(v < ${p}\\)`), `${id} の窓の絵の決め方が変わった`);
}
console.log('atmosphere: ok');
