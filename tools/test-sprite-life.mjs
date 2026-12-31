// File: tools/test-sprite-life.mjs
// まばたきと髪の揺れ（src/ui/spriteLife.js・tools/sprite-eyes.mjs。2026-12-25）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { B } from '../src/data/balance.js';
import { tintPixels } from '../src/ui/hairTint.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { Blinker, browPixels, clearHair, hairMaskOf, hairRuns, LID, LID_POSE, lidPixels, outerSide, swayBottom, swayPixels, swayRows, swayTop, SWAY_PHASES } from '../src/ui/spriteLife.js';
import { cutFrame, readSheet } from './sprite-eyes.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');
const ids = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((id) => fs.existsSync(path.join(DIR, `${id}.png`)));
const L = B.render.spriteLife;

// 1. シート 1 枚ずつ：まぶた・髪の揺れ（目の場所は tools/test-sprite-eyes.mjs）
let brows = 0;
const same = (a, b, i, j = i) => a[i] === b[j] && a[i + 1] === b[j + 1] && a[i + 2] === b[j + 2];
async function check(id) {
  const sheet = await readSheet(id);
  const { frameW: w, frameH: h, tags, eyes = {}, face, hair: rule = null } = sheet.meta;
  for (const [f, boxes] of Object.entries(eyes)) {
    const { d } = cutFrame(sheet, Number(f));
    const clear = clearHair(d, hairMaskOf(d, w, h, rule), w, h, rule);
    // 眉：目を閉じるときに、1 画素下げる。体の形は変えず、目の枠には、かからない
    for (const box of boxes) { const p = browPixels(d, w, h, box, face); if (!p) continue; brows++; assert.ok(p.y + p.h <= box[1], `${id} ${f}：眉の絵が、目にかかる`); for (let i = 0; i < p.w * p.h; i++) assert.equal(p.data[i * 4 + 3], d[((p.y + ((i / p.w) | 0)) * w + p.x + (i % p.w)) * 4 + 3], `${id} ${f}：眉で、体の形が変わる`); }
    const inMotion = Object.entries(tags).some(([t, r]) => Number(f) === r.from && ['idle', 'walk_side', 'bind_side', 'bind_down'].includes(t));   // ぜんぶの段は、長く映る絵だけ。ほかは、閉じた所だけ
    for (const [n, box] of boxes.entries()) for (const k of inMotion ? [LID.half, LID.low, LID.shut, LID.rise, LID.riseHalf, LID.wide] : [LID.shut]) {
      const [x0, y0, x1, y1] = box, wide = k === LID.wide ? 1 : 0, p = lidPixels(d, w, h, box, face, k, clear, null, outerSide(boxes, n));
      assert.ok(p, `${id} ${f}：まぶたが描けない ${box}`);
      let moved = 0, shape = 0, out = 0;
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
        const a = (y * p.w + x) * 4, X = p.x + x, Y = p.y + y, b = (Y * w + X) * 4;
        if (p.data[a + 3] !== d[b + 3]) shape++;
        if (same(p.data, d, a, b)) continue;
        moved++;
        if (X < x0 || X > x1 || Y < y0 - wide || Y > y1) out++;   // 開ききった勢いだけは、まつげが 1 画素上へ
      }
      assert.deepEqual([shape, out], [0, 0], `${id} ${f}：まぶたは、体の形も、目の枠の外も変えない ${box}`);
      assert.ok(moved >= (k === LID.wide ? 0 : 6), `${id} ${f}：まぶたで、目が変わる ${box}（段 ${k}）`);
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

// 4. まばたきの時計：段の順・閉じるのは速く、開くのはゆっくり・ときどき長めに閉じる・開いている時間がほとんど・間があく・子ごとにずれる・同じ時刻に何度聞いても同じ
{
  const ORDER = [LID.half, LID.low, LID.shut, LID.rise, LID.riseHalf, LID.wide], S = L.blinkSec;
  assert.equal(LID_POSE.length, ORDER.length + 1);
  assert.ok(S.rise + S.riseHalf + S.wide > (S.half + S.low) * 2 && S.shutLong > S.shut * 3, '開くほうが、ゆっくり');
  const run = (seed) => {
    const b = new Blinker(seed), shut = [], hold = []; let open = 0, n = 0, was = LID.open;
    for (let t = 0; t < 240; t += 1 / 120) {
      const k = b.lid(t, L); assert.equal(b.lid(t, L), k); n++;
      if (k === LID.open) open++;
      if (k !== was) { assert.equal(k, was === LID.wide ? LID.open : was === LID.open ? LID.half : ORDER[ORDER.indexOf(was) + 1], '段をとばさない'); if (k === LID.shut) shut.push(t); if (was === LID.shut) hold.push(t - shut[shut.length - 1]); }
      was = k;
    }
    return { shut, hold, open: open / n };
  };
  const a = run(3), b = run(60);
  for (const r of [a, b]) {
    assert.ok(r.shut.length > 240 / L.blinkGap[1] * 0.55 && r.shut.length < 240 / L.blinkGap[1] * 1.6, `4 分で ${r.shut.length} 回`);
    const gaps = r.shut.slice(1).map((v, i) => v - r.shut[i]).filter((v) => v > 1); assert.ok(Math.max(...gaps) > Math.min(...gaps) * 3, '間が、そろわない');
    assert.ok(r.open > 0.85, `開いている時間 ${r.open}`);
    const long = r.hold.filter((v) => v > S.shutLong * 0.9).length; assert.ok(long >= 1 && long < r.hold.length * 0.45, `長めに閉じる ${long}／${r.hold.length}`);
  }
  assert.notDeepEqual(a.shut, b.shut);
}

// 5. はじめからつぶっている目（ウインク）は、枠に入れない。開いている目だけが、まばたきする
for (const [id, tag, n] of [['peachGal.long', 'idle', 1], ['peachGal.short', 'stand_side', 0], ['flickRunner.a', 'idle', 1], ['tapeCat.a', 'idle', 1], ['fallenPriest.a', 'bind_down', 0]]) {
  const { meta } = await readSheet(id); assert.equal(meta.eyes[meta.tags[tag].from]?.length ?? 0, n, `${id} ${tag}：つぶった目が、枠に入っている`);
}

// 6. 立っているとき・抱きついているあいだだけ。歩き・技・石像は、もとの絵のまま
{
  const v = new SpriteActor({ id: 'x', name: 'x', x: 0, y: 0, speed: 0, color: '#fff' });
  v.update(0.1); assert.ok(v.lifeNow()?.amp > 0);
  v.moving = true; assert.equal(v.lifeNow(), null); v.moving = false;
  v.action = { tag: 'bind_side', loop: true, elapsed: 0 }; assert.ok(v.lifeNow());
  v.action = { tag: 'charm', loop: false, elapsed: 0 }; assert.equal(v.lifeNow(), null); v.action = null;
  v.still = true; assert.equal(v.lifeNow(), null); v.still = false;
}
console.log(`まばたきと髪の揺れ：${ids.length} 枚（眉が動く目 ${brows}）OK`);
