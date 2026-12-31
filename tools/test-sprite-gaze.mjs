// File: tools/test-sprite-gaze.mjs
// 視線と、それについていくまぶた（src/ui/spriteGaze.js・src/ui/view/lookAt.js。2026-12-31）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { B } from '../src/data/balance.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { findIris, GAZE_MAX, Gazer, spread, turnEyes } from '../src/ui/spriteGaze.js';
import { clearHair, hairMaskOf } from '../src/ui/spriteLife.js';
import { aimEyes, lookTo } from '../src/ui/view/lookAt.js';
import { cutFrame, readSheet } from './sprite-eyes.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');
const ids = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((id) => fs.existsSync(path.join(DIR, `${id}.png`)));
const G = B.render.spriteLife.gaze;

// 1. シート 1 枚ずつ：体の形・髪・目のまわりの肌は変えない。両目がそろって動くか、どちらも動かないか
let still = 0, turned = 0;
const LOOKS = [[-2, 0], [2, 0], [1, 1], [-1, -1]];
/** 緑がかった画素のかたまりが、小さく離れているか（外の髪と、つながっていない） */
function lone(m, w, i) {
  const seen = new Set([i]), list = [i];
  for (let q = 0; q < list.length && list.length < 40; q++) for (const j of [list[q] - 1, list[q] + 1, list[q] - w, list[q] + w]) if (m[j] && !seen.has(j)) { seen.add(j); list.push(j); }
  return list.length < 40;
}
async function check(id) {
  const sheet = await readSheet(id), { frameW: w, frameH: h, tags, eyes = {}, face, hair: rule = null } = sheet.meta;
  for (const tag of ['idle', 'walk_side', 'stand_side', 'stand_diag_down']) {
    const f = tags[tag]?.from, boxes = eyes[f];
    if (!boxes) continue;
    const { d } = cutFrame(sheet, f), clear = clearHair(d, hairMaskOf(d, w, h, rule), w, h, rule), before = Uint8ClampedArray.from(d);
    let any = false;
    for (const [gx, gy] of LOOKS) {
      const t = turnEyes(d, w, h, boxes, face, clear, null, gx, gy);
      if (!t) continue;
      any = true;
      for (let i = 0; i < w * h; i++) {
        const q = i * 4;
        if (t.d[q + 3] !== d[q + 3]) assert.fail(`${id} ${tag}：体の形が変わる`);
        if (t.d[q] === d[q] && t.d[q + 1] === d[q + 1] && t.d[q + 2] === d[q + 2]) continue;
        const x = i % w, y = (i / w) | 0;
        assert.ok(!clear[i] || lone(clear, w, i), `${id} ${tag}：髪の画素が動いた`);   // 目の中の、緑がかったひとみの画素は、目のうち（ui/eyeParts.js の innerHair）
        assert.ok(boxes.some(([x0, y0, x1, y1]) => x >= x0 - 1 && x <= x1 + 1 && y >= y0 - 1 && y <= y1 + 2), `${id} ${tag} ${gx},${gy}：目の外が変わった（${x}, ${y}）枠 ${JSON.stringify(boxes)}`);
      }
    }
    assert.deepEqual(d, before, `${id}：もとの画素を書きかえない`);
    if (any) turned++; else still++;
  }
}
const left = [...ids];
await Promise.all(Array.from({ length: 4 }, async () => { while (left.length) await check(left.pop()); }));
assert.ok(still < turned * 0.1, `ひとみが見分けられない絵が多すぎる：${still}／${still + turned}`);

// 2. ひとみが、見るほうへ動く（絵の右が ＋）。髪の色を替えた絵でも、同じ所が、替えたあとの色で動く
for (const id of ['yuFox.long', 'monk.a', 'hero.a', 'thiefChan.straight']) {
  const s = await readSheet(id), f = s.meta.tags.idle.from, { w, h, d } = cutFrame(s, f), clear = clearHair(d, hairMaskOf(d, w, h, s.meta.hair), w, h, s.meta.hair), mid = (I) => (I.il + I.ir) / 2;
  for (const box of s.meta.eyes[f]) {
    const at = (gx) => { const t = turnEyes(d, w, h, [box], s.meta.face, clear, null, gx, 0), I = findIris(t?.d ?? d, w, h, box, s.meta.face, clear); return I && mid(I); }, [l, m, r] = [at(-2), at(0), at(2)];
    assert.ok(m !== null && (l === null || l <= m) && (r === null || r >= m) && (l ?? m) < (r ?? m), `${id}：${l} ${m} ${r}`);
  }
  const dyed = Uint8ClampedArray.from(d, (v, i) => (i % 4 === 3 ? v : 255 - v)), t = turnEyes(d, w, h, s.meta.eyes[f], s.meta.face, clear, dyed, 2, 0);
  let same = 0, moved = 0; for (let i = 0; i < d.length; i += 4) if (t.d[i] !== d[i] || t.d[i + 1] !== d[i + 1]) { moved++; if (t.dyed[i] === 255 - t.d[i]) same++; }
  assert.ok(moved > 6 && same > moved * 0.4, `${id}：替えたあとの色 ${same}／${moved}`);
}

// 3. 視線の時計：同じ時刻に何度聞いても同じ・コマ数によらない・決めた幅の中・相手をよく見て、ときどき外す・頭は遅れてついていく
{
  const look = { x: 0.9, y: 0 };
  for (const seed of [3, 21.5, 47]) {
    const slow = new Gazer(seed), fast = new Gazer(seed), n = 120 * 60; let on = 0, off = 0, differ = 0, all = 0;
    for (let i = 0; i < n; i++) {
      const t = i / 120, a = fast.at(t, look, G); assert.deepEqual({ ...fast.at(t, look, G), jump: 0 }, { ...a, jump: 0 });
      assert.ok(Math.abs(a.x) <= GAZE_MAX.x && Math.abs(a.y) <= GAZE_MAX.y && (!a.y || Math.abs(a.x) <= GAZE_MAX.diag) && Math.abs(a.turn) <= GAZE_MAX.x * G.head + 1e-9);
      if (a.x === 2) on++; else off++;
      if (i % 4 === 0) { all++; if (slow.at(t, look, G).x !== a.x) differ++; }
    }
    assert.ok(on > n * 0.6 && off > n * 0.02, `相手を見ている割合 ${(on / n).toFixed(2)}`);
    assert.ok(differ < all * 0.03, `30 と 120 コマで、ちがう割合 ${(differ / all).toFixed(3)}`);
    const free = new Gazer(seed), seen = new Set(); for (let i = 0; i < 60 * 40; i++) { const a = free.at(i / 60, null, G); seen.add(`${a.x},${a.y}`); }
    assert.ok(seen.has('0,0') && seen.size >= 5, `相手がいないとき：${[...seen].join(' ')}`);
  }
  const g = new Gazer(5); g.at(0, { x: 0, y: 0 }, G); g.until = 9; g.at(0.1, { x: 0, y: 0 }, G); const a = g.at(0.116, look, G); assert.equal(a.x, 2); assert.ok(a.turn < 0.3 * G.head, '頭は、まだ');
  for (let t = 0.13; t < 1.2; t += 1 / 60) g.at(t, look, G); assert.ok(g.turn > 1.9 * G.head, '頭も向く');
  for (let i = 0; i < 40; i++) { const v = g.at(1.2 + i / 60, { x: G.side[1] + (i % 2 ? 0.03 : -0.03), y: 0 }, G); assert.equal(v.x, 2, '境目で、ちらつかない'); }
  assert.deepEqual(g.at(3, false, G), { x: 0, y: 0, turn: 0, jump: false });
  let sum = 0; for (let i = 0; i < 4000; i++) { const v = spread((i + 0.5) / 4000, G.hold); assert.ok(v >= G.hold[0] && v <= G.hold[2]); sum += v; } assert.ok(Math.abs(sum / 4000 - G.hold[1]) < 0.4);
}

// 4. 見る向き：左右は対称・真後ろは見えない・横顔は、手前の相手へ、うしろと下・高さの差で上下
{
  assert.deepEqual(lookTo('down', null, 0, 3), { x: 0, y: 0 });
  assert.ok(lookTo('down', null, 3, 1).x > G.side[1] && lookTo('down', null, 3, 1).x === -lookTo('down', null, -3, 1).x);
  assert.equal(lookTo('down', null, 0, -2), null); assert.equal(lookTo('right', null, -2, 0), null);
  const r = lookTo('right', null, 1, 3), l = lookTo('left', null, -1, 3); assert.ok(r.x < -G.side[1] && r.y > G.down && Math.abs(l.x + r.x) < 1e-9 && l.y === r.y);
  assert.equal(lookTo('right', null, 2, 0).x, 0); assert.equal(lookTo('right', null, 1, -1).x, 0);
  assert.ok(Math.abs(lookTo('right', 'down', 2, 2).x) < 1e-9);
  assert.ok(lookTo('down', null, 0, 2, { up: 1 }).y < 0 && lookTo('down', null, 0, 1, { low: true }).y > G.down && lookTo('down', null, 0, 1, { up: -1 }).y > G.down);
}

// 5. だれを見るか：気づいた子だけが、主人公を追う。隠れている子は、見ないし、見られない。目の動きが、手がかりにならない
{
  const unit = (id, kind, x, y, o = {}) => ({ id, kind, tx: x, ty: y, hp: 9, ...o }), hero = unit('h', 'hero', 5, 5), views = new Map();
  const units = [hero, unit('a', 'enemy', 3, 3, { noticed: true }), unit('b', 'enemy', 7, 3), unit('c', 'enemy', 5, 4, { noticed: true, hiding: true }), unit('m', 'buddy', 5, 7), unit('s', 'statue', 6, 5)];
  for (const u of units) { const v = new SpriteActor({ id: 'x', name: 'x', x: 0, y: 0, speed: 0, color: '#fff' }); v.spot = { x: u.tx, y: u.ty }; views.set(u.id, v); }
  views.get('h').facing = 'up';
  const map = { isVisible: () => true }, at = (id) => views.get(id).look, run = () => aimEyes({ views }, { units, hero, map });
  run(); assert.ok(at('a').x > 0.5); assert.equal(at('b'), null); assert.equal(at('c'), null); assert.equal(at('s'), null);
  assert.ok(Math.abs(at('h').x) > 0.5, '主人公は、隠れている子ではなく、見えている子を見る');
  units[2].noticed = true; run(); assert.ok(at('b').x < -0.5);
  hero.tx = 30; views.get('h').spot = { x: 30, y: 5 }; run(); assert.equal(at('a'), null, '遠すぎる'); assert.equal(at('h'), null);
  // 抱きつきのあいだは、絵の視線のまま
  const v = views.get('a'); v.look = { x: 1, y: 0 }; v.update(0.1); assert.equal(v.lifeNow().gaze.x, 2); v.action = { tag: 'bind_side', loop: true, elapsed: 0 }; v.update(0.1); assert.deepEqual([v.lifeNow().gaze.x, v.lifeNow().turn], [0, 0]);
}
console.log(`視線：${ids.length} 枚（動く姿 ${turned}・見分けられない姿 ${still}）OK`);
