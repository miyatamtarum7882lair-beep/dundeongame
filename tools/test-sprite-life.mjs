// File: tools/test-sprite-life.mjs
// まばたきと髪の揺れ（src/ui/spriteLife.js・tools/sprite-eyes.mjs。2026-12-25）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { B } from '../src/data/balance.js';
import { tintPixels } from '../src/ui/hairTint.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { Blinker, clearHair, hairMaskOf, hairRuns, LID, lidPixels, swayBottom, swayPixels, swayRows, swayTop, SWAY_PHASES } from '../src/ui/spriteLife.js';
import { cutFrame, readSheet } from './sprite-eyes.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');
const ids = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((id) => fs.existsSync(path.join(DIR, `${id}.png`)));
const L = B.render.spriteLife;

// 1. シート 1 枚ずつ：まぶた・髪の揺れ（目の場所は tools/test-sprite-eyes.mjs）
const same = (a, b, i, j = i) => a[i] === b[j] && a[i + 1] === b[j + 1] && a[i + 2] === b[j + 2];
async function check(id) {
  const sheet = await readSheet(id);
  const { frameW: w, frameH: h, tags, eyes = {}, face, hair: rule = null } = sheet.meta;
  for (const [f, boxes] of Object.entries(eyes)) {
    const { d } = cutFrame(sheet, Number(f));
    const clear = clearHair(d, hairMaskOf(d, w, h, rule), w, h, rule);
    for (const box of boxes) for (const k of [LID.half, LID.shut]) {
      const [x0, y0, x1, y1] = box, p = lidPixels(d, w, h, box, face, k, clear);
      assert.ok(p, `${id} ${f}：まぶたが描けない ${box}`);
      let moved = 0, shape = 0, out = 0;
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
        const a = (y * p.w + x) * 4, X = p.x + x, Y = p.y + y, b = (Y * w + X) * 4;
        if (p.data[a + 3] !== d[b + 3]) shape++;
        if (same(p.data, d, a, b)) continue;
        moved++;
        if (X < x0 || X > x1 || Y < y0 || Y > y1) out++;
      }
      assert.deepEqual([shape, out], [0, 0], `${id} ${f}：まぶたは、体の形も、目の枠の外も変えない ${box}`);
      assert.ok(moved >= 6, `${id} ${f}：まぶたで、目が変わる ${box}`);
    }
  }
  // 髪の揺れ：動くのは、髪のかたまり（と、その先が通る所）だけ。いちばん大きな揺れで
  const reach = Math.ceil(L.swayPx[1]);
  for (const tag of ['idle', 'walk_side', 'walk_up', 'walk_diag_down', 'walk_diag_up']) {
    if (!tags[tag]) continue;
    const f = tags[tag].from, { d } = cutFrame(sheet, f), mask = hairMaskOf(d, w, h, rule);
    const top = swayTop(mask, w, h, eyes[f], rule), runs = hairRuns(d, mask, w, h, top), bottom = swayBottom(runs);
    if (h <= 100) assert.equal(bottom, -1, `${id}：髪を緑で塗っていない絵は、揺らさない`);
    if (bottom < 0) continue;
    for (const phase of [0.25, 0.75]) {
      const out = swayPixels(d, w, h, runs, swayRows(h, top, bottom, phase, L.swayPx[1]));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (same(out, d, i) && out[i + 3] === d[i + 3]) continue;
        if (y >= top && y <= bottom && runs[y].some(([a, b, l, r]) => x >= (l ? a - reach : a) && x <= (r ? b + reach : b))) continue;
        assert.fail(`${id} ${tag}：髪でない所が動いた（${x}, ${y}）`);
      }
    }
  }
}
const left = [...ids];
await Promise.all(Array.from({ length: 4 }, async () => { while (left.length) await check(left.pop()); }));

// 2. 揺れの形：1 周りで元に戻る・上は動かない・幅は、決めた画素まで・短い髪は小さい
{
  assert.deepEqual(swayRows(200, 60, 160, 0, 4), swayRows(200, 60, 160, 1, 4));
  let long = 0, short = 0;
  for (let n = 0; n < SWAY_PHASES; n++) {
    const a = swayRows(200, 60, 160, n / SWAY_PHASES, 4), b = swayRows(200, 60, 72, n / SWAY_PHASES, 4);
    assert.ok(a.slice(0, 64).every((v) => v === 0)); assert.ok(a.slice(161).every((v) => v === 0));
    for (let y = 1; y < 160; y++) assert.ok(Math.abs(a[y] - a[y - 1]) <= 1, 'となりの行と、2 画素以上ずれない');
    long = Math.max(long, ...a.map(Math.abs)); short = Math.max(short, ...b.map(Math.abs));
  }
  assert.ok(long >= 3 && long <= 4 && short >= 1 && short < long, `長い髪 ${long}・短い髪 ${short}`);
}

// 3. 髪の色を替えた絵でも、枠に入った髪は、替えたあとの色のまま
{
  const s = await readSheet('thiefChan.straight'), f = s.meta.tags.idle.from, { w, h, d } = cutFrame(s, f);
  const dyed = Uint8ClampedArray.from(d); tintPixels(dyed, '#e8a860');
  const clear = clearHair(d, hairMaskOf(d, w, h), w, h);
  for (const box of s.meta.eyes[f]) { const p = lidPixels(d, w, h, box, s.meta.face, LID.shut, clear, dyed); for (let i = 0; i < p.data.length; i += 4) assert.ok(!(p.data[i + 3] && p.data[i + 1] > 120 && p.data[i + 1] > p.data[i] + 40), '緑の髪が、まぶたの絵に残らない'); }
}

// 4. まばたきの時計：閉じきる・開いている時間がほとんど・間があく・子ごとにずれる・同じ時刻に何度聞いても同じ
{
  const run = (seed) => { const b = new Blinker(seed), shut = []; let open = 0, n = 0, was = 0; for (let t = 0; t < 120; t += 1 / 60) { const k = b.lid(t, L); assert.equal(b.lid(t, L), k); n++; if (k === LID.open) open++; if (k === LID.shut && was !== LID.shut) shut.push(t); was = k; } return { shut, open: open / n }; };
  const a = run(3), b = run(60);
  for (const r of [a, b]) { assert.ok(r.shut.length > 120 / (L.blinkEvery[1] + 1) && r.shut.length < 120 / L.blinkEvery[0] * 1.3, `2 分で ${r.shut.length} 回`); assert.ok(r.open > 0.9); }
  assert.notDeepEqual(a.shut, b.shut);
}

// 5. 立っているとき・抱きついているあいだだけ。歩き・技・石像は、もとの絵のまま
{
  const v = new SpriteActor({ id: 'x', name: 'x', x: 0, y: 0, speed: 0, color: '#fff' });
  v.update(0.1); assert.ok(v.lifeNow()?.amp > 0);
  v.moving = true; assert.equal(v.lifeNow(), null); v.moving = false;
  v.action = { tag: 'bind_side', loop: true, elapsed: 0 }; assert.ok(v.lifeNow());
  v.action = { tag: 'charm', loop: false, elapsed: 0 }; assert.equal(v.lifeNow(), null); v.action = null;
  v.still = true; assert.equal(v.lifeNow(), null); v.still = false;
}
console.log(`まばたきと髪の揺れ：${ids.length} 枚 OK`);
