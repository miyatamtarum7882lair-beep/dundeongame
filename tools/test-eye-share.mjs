// File: tools/test-eye-share.mjs
// 目の絵の使い回し（ui/spriteLife.js の loopOf・shifted。シートの印 profile.sameEyes。docs/hero-3d.md）：node tools/test-eye-share.mjs
//   1. 息と歩きのどのコマでも、並びのはじめのコマからずらした目の絵が、そのコマで作った絵と、1 画素もちがわない（印が、本当であること）
//   2. 立ち止まって横を見ているあいだ、息のコマが替わるたびに、視線が正面へもどらない（ゲームと同じ draw を、1 秒 60 回。2027-01-02 までは、はじめの 3 秒で 19 回もどった）。髪の揺れも、替わりぎわに 1 回だけ抜けない
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { GAZE_MAX } from '../src/ui/spriteGaze.js';

// 画素だけの、小さな canvas（時計も、ここで進める。PC の忙しさに左右されないように）
let now = 1000;
performance.now = () => now;
class Ctx {
  constructor(canvas) { this.canvas = canvas; }
  clearRect() { this.canvas.data.fill(0); }
  drawImage(im, sx, sy, w, h, dx, dy) { const c = this.canvas; for (let y = 0; y < h; y++) c.data.set(im.data.subarray(((sy + y) * im.width + sx) * 4, ((sy + y) * im.width + sx + w) * 4), ((dy + y) * c.width + dx) * 4); }
  getImageData(x, y, w, h) { const out = new ImageData(w, h); for (let j = 0; j < h; j++) out.data.set(this.canvas.data.subarray(((y + j) * this.canvas.width + x) * 4, ((y + j) * this.canvas.width + x + w) * 4), j * w * 4); return out; }
  putImageData(im, x, y) { for (let j = 0; j < im.height; j++) this.canvas.data.set(im.data.subarray(j * im.width * 4, (j + 1) * im.width * 4), ((y + j) * this.canvas.width + x) * 4); }
}
class Canvas {
  #w = 300; #h = 150;
  constructor() { this.#clear(); }
  #clear() { this.data = new Uint8ClampedArray(this.#w * this.#h * 4); }
  get width() { return this.#w; } set width(v) { this.#w = v; this.#clear(); }
  get height() { return this.#h; } set height(v) { this.#h = v; this.#clear(); }
  getContext() { return (this.ctx ??= new Ctx(this)); }
}
globalThis.document = { createElement: () => new Canvas() };
globalThis.ImageData = class { constructor(a, b, c) { const made = typeof a === 'number'; this.width = made ? a : b; this.height = made ? b : c ?? a.length / 4 / b; this.data = made ? new Uint8ClampedArray(a * b * 4) : a; } };
const { LID, lifeFrame } = await import('../src/ui/spriteLife.js'), { SpriteActor } = await import('../src/ui/spriteActor.js');

const DIR = 'public/assets/sprites', open = (id) => JSON.parse(fs.readFileSync(path.join(DIR, `${id}.json`), 'utf8'));
const ids = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((id) => open(id).profile?.sameEyes);
assert.ok(ids.includes('hero.a'), '主人公は、目の絵を使い回す');

for (const id of ids) {
  const meta = open(id), { frameW: W, frameH: H, eyes } = meta, { data, info } = await sharp(path.join(DIR, `${id}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const image = { width: info.width, height: info.height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) };

  // ---- 1. 使い回した絵と、そのコマで作った絵 ----
  const shared = { meta, image }, own = { meta: { ...meta, profile: { ...meta.profile, sameEyes: false } }, image };
  const drawn = (sheet, frame, lid, x, y) => {   // 用意ができるまで時間を進めてから、重ねる絵を 1 枚に描く
    let out = null;
    for (let i = 0; i < 4; i++) { now += 50; out = lifeFrame(sheet, frame, { lid, gaze: { x, y } }); }
    const px = Buffer.alloc(W * H * 4);
    for (const p of out?.lids ?? []) for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const s = ((p.sy + j) * p.image.width + p.sx + i) * 4; if (p.image.data[s + 3]) px.set(p.image.data.subarray(s, s + 4), ((p.y + j) * W + p.x + i) * 4); }
    return px;
  };
  const looks = [[0, 0], [GAZE_MAX.x, 0], [-GAZE_MAX.x, 0], [GAZE_MAX.diag, GAZE_MAX.y], [0, -GAZE_MAX.y]], lids = [LID.open, LID.half, LID.shut, LID.rise];
  let seen = 0;
  for (const [tag, poses] of Object.entries(meta.profile.cycles)) for (const f of new Set(poses.slice(1))) {
    if (f === poses[0] || !eyes[f]?.length) continue;
    for (const [x, y] of looks) for (const lid of lids) {
      if (!x && !y && !lid) continue;
      const a = drawn(shared, f, lid, x, y), b = drawn(own, f, lid, x, y);
      assert.ok(a.equals(b), `${id} ${tag}：コマ ${f}（視線 ${x},${y}・まぶた ${lid}）の目の絵が、はじめのコマからずらした絵とちがう。息や歩きで、目のまわりの絵が変わっている`);
      if (b.some((v, i) => i % 4 === 3 && v)) seen++;
    }
  }
  assert.ok(seen > 200, `${id}：目の絵が、ちゃんと出ている（${seen}）`);

  // ---- 2. 立ち止まって、横を見ている ----
  for (const [name, face] of Object.entries({ 正面: [0, 1], 横: [1, 0], ななめ前: [1, 1] })) {
    const sheet = { meta, image }, v = new SpriteActor({ id: 'hero', x: 0, y: 0, speed: 1 });
    Object.defineProperty(v, 'sheet', { get: () => sheet });
    v.face(...face); v.gaitStep(0, 0, 1 / 60); v.look = { x: 0.9, y: 0.1 }; v.noShadow = true;
    let gaze = null, pieces = 0, still = null;   // still：体の絵が、シートのまま（髪を揺らした絵ではない）
    const lifeNow = v.lifeNow.bind(v); v.lifeNow = () => { const life = lifeNow(); gaze = life?.gaze ?? null; return life; };
    const g = new Proxy({ globalAlpha: 1, getTransform: () => ({ a: 1, b: 0 }), drawImage: (im, sx, sy, w) => { if (im !== image && w < W / 2) pieces++; else if (w === W) still ??= im === image; } }, { get: (o, k) => o[k] ?? (() => {}), set: (o, k, x) => { o[k] = x; return true; } });
    let first = null, looking = 0; const lost = [], bare = [], frames = new Set();
    for (let i = 0; i < 60 * 4; i++) {
      v.update(1 / 60); now += 1000 / 60; pieces = 0; still = null; v.draw(g); bare.push(still);
      frames.add(v.standingFrame(sheet));
      if (!gaze?.x && !gaze?.y) continue;
      looking++;
      if (pieces) first ??= i; else if (first !== null) lost.push(i);
    }
    assert.ok(frames.size > 6 && looking > 100, `${id} ${name}：息をしながら、横を見ている（${frames.size} コマ・${looking} 回）`);
    assert.ok(first !== null && first <= 8, `${id} ${name}：見はじめて、すぐ目が動く（${first} 回め）`);
    assert.deepEqual(lost, [], `${id} ${name}：見ているあいだに、視線が正面へもどった`);
    assert.ok(bare.filter((b) => b === false).length > 60, `${id} ${name}：髪が揺れている`);
    assert.deepEqual(bare.flatMap((b, i) => (i > 10 && b && !bare[i - 1] && (bare[i + 1] === false || bare[i + 2] === false) ? [i] : [])), [], `${id} ${name}：髪の揺れが、1〜2 回だけ抜けた（次のコマの下ごしらえ）`);
  }
}
console.log(`目の絵の使い回し：OK（${ids.join('・')}）`);
