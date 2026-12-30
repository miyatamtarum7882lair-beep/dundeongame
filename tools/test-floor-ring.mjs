// File: tools/test-floor-ring.mjs
// 2026-12-27：見えている床を、まとめて 1 枚に覚えておく（ui/view/floorRing.js）
//   どんなふうに歩いても、床の絵が「1 マスずつ貼ったとき」と同じになること。前と同じマスは、描き直さないこと
import assert from 'node:assert/strict';
import { DECO, TILE } from '../src/dungeon/tiles.js';

const T = 4;   // 1 マス 4 px（たしかめ用）
/** 四角を写す・消す・塗るだけの、小さなキャンバス。1 px に 1 つの文字 */
function fakeCanvas(w = 0, h = 0) {
  const c = { px: [], ops: 0 };
  let W = w, H = h;
  const wipe = () => { c.px = new Array(W * H).fill(null); };
  Object.defineProperties(c, { width: { get: () => W, set: (v) => { W = v; wipe(); } }, height: { get: () => H, set: (v) => { H = v; wipe(); } } });
  wipe();
  let st = [], ox = 0, oy = 0, clip = null, path = null;
  const set = (x, y, v) => { x += ox; y += oy; if (x < 0 || y < 0 || x >= W || y >= H) return; if (clip && (x < clip[0] || y < clip[1] || x >= clip[0] + clip[2] || y >= clip[1] + clip[3])) return; c.px[y * W + x] = v; };
  c.getContext = () => ({
    save() { st.push([ox, oy, clip]); }, restore() { [ox, oy, clip] = st.pop(); }, translate(x, y) { ox += x; oy += y; },
    beginPath() { path = null; }, rect(x, y, a, b) { path = [x + ox, y + oy, a, b]; }, clip() { clip = path; },
    clearRect(x, y, a, b) { for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) set(x + i, y + j, null); },
    paint(x, y, a, b, v) { c.ops++; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) set(x + i, y + j, v); },
    drawImage(im, sx, sy, sw, sh, dx, dy) { c.ops++; for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { const v = im.px[(sy + j) * im.width + sx + i]; if (v != null) set(dx + i, dy + j, v); } }
  });
  return c;
}
globalThis.document = { createElement: () => fakeCanvas() };
const { FloorRing, floorRingDebug } = await import('../src/ui/view/floorRing.js');

// ---- 歩いて・引いて・マスの中身が変わっても、1 マスずつ貼ったときと同じ絵 ----
const map = { w: 40, h: 30 };
const ent = new Map();   // マスの絵（tileSlot の枠のかわり）。中身は「x,y:番号」
const slot = (x, y) => { const k = `${x},${y}`; if (!ent.has(k)) { const img = fakeCanvas(T, T); img.px.fill(k + ':0'); ent.set(k, { img, sx: 0, sy: 0, ver: 1 }); } return ent.get(k); };
const change = (x, y) => { const e = slot(x, y); e.ver += 1; e.img.px.fill(`${x},${y}:${e.ver}`); };
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const still = new Set(), hidden = new Set();   // still に無い…ふつうの床・hidden…まだ見ていないマス
const ring = new FloorRing();
let cam = [3, 3], size = [11, 8], drawn = 0;
for (let step = 0; step < 400; step++) {
  if (rnd() < 0.5) cam = [Math.max(-2, Math.min(28, cam[0] + Math.floor(rnd() * 3) - 1)), Math.max(-2, Math.min(20, cam[1] + Math.floor(rnd() * 3) - 1))];
  if (step === 150) size = [17, 12];   // 引いて、広く見える
  if (rnd() < 0.2) change(Math.floor(rnd() * 40), Math.floor(rnd() * 30));
  if (rnd() < 0.2) { const k = `${Math.floor(rnd() * 40)},${Math.floor(rnd() * 30)}`; hidden.has(k) ? hidden.delete(k) : hidden.add(k); }
  if (rnd() < 0.2) { const k = `${Math.floor(rnd() * 40)},${Math.floor(rnd() * 30)}`; still.has(k) ? still.delete(k) : still.add(k); }
  const [xa, ya] = cam, xb = xa + size[0] - 1, yb = ya + size[1] - 1;
  const paint = (useRing) => {
    const cv = fakeCanvas(40 * T, 40 * T); const g = cv.getContext('2d'); g.translate(8, 8);
    if (useRing) ring.begin(g, map, T, xa, xb, ya, yb);
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const k = `${x},${y}`;
      if (hidden.has(k)) { g.paint(x * T, y * T, T, T, 'まだ'); continue; }
      if (still.has(k)) { const sig = (x + y) & 3; const p = (q) => q.paint(x * T, y * T, T, T, `草${k}:${sig}`); if (!useRing || !ring.draw(x, y, sig, p)) p(g); continue; }
      const e = slot(x, y);
      if (!useRing || !ring.put(e, x, y)) g.drawImage(e.img, 0, 0, T, T, x * T, y * T, T, T);
    }
    return cv;
  };
  const a = paint(false), b = paint(true);
  assert.deepEqual(b.px, a.px, `${step} 歩め：床の絵がちがう`);
  drawn += b.ops;
}
assert.ok(drawn / 400 < 25, `1 コマに貼る回数が、多すぎる（平均 ${(drawn / 400).toFixed(1)} 回。1 マスずつなら ${11 * 8}〜${17 * 12} 回）`);

// ---- 階が変わったら、前の床を使わない・切ったら、何もしない ----
const other = { w: 40, h: 30 };
{ const cv = fakeCanvas(40 * T, 40 * T); ring.begin(cv.getContext('2d'), other, T, 0, 5, 0, 5); assert.ok(cv.px.every((v) => v === null), '前の階の床が残っている'); }
floorRingDebug.on = false;
{ const cv = fakeCanvas(40 * T, 40 * T); ring.begin(cv.getContext('2d'), other, T, 0, 5, 0, 5); assert.equal(ring.gf, null); }
floorRingDebug.on = true;

// ---- 草原の床の印：中身が変わったら、ちがう数になる。橋は、毎コマ描く。水は、止まった絵を覚え、動く所だけを毎コマ重ねる（2026-12-31。ui/life/river.js） ----
const { meadowGroundSig } = await import('../src/ui/meadow3d.js');
assert.ok(Math.max(...Object.values(DECO)) < 256 && Math.max(...Object.values(TILE)) < 4, '印に入る番号の大きさをこえた（meadowGroundSig の桁を広げる）');
const mk = (f = {}) => { const m = { w: 3, h: 3, tiles: new Uint8Array(9).fill(TILE.FLOOR), deco: new Uint8Array(9), explored: new Uint8Array(9).fill(1), visible: new Uint8Array(9).fill(1), decoAt: (x, y) => m.deco[y * 3 + x] }; for (const [k, v] of Object.entries(f)) if (Array.isArray(v)) m[k][v[0]] = v[1]; else m[k] = v; return m; };
const sig = (f, soft = true) => meadowGroundSig(mk(f), 1, 1, soft);
const all = [sig(), sig({ explored: [4, 0] }), sig({ deco: [4, DECO.GRASS] }), sig({ deco: [4, DECO.FLOWER] }), sig({ tiles: [4, TILE.WALL] }), sig({ tiles: [5, TILE.WALL] }), sig({ deco: [5, DECO.HEDGE] }), sig({ visible: [4, 0] }, false)];
assert.equal(new Set(all).size, all.length, '中身がちがうのに、同じ印');
assert.ok(all.every((v) => v >= 0));
assert.equal(sig({ visible: [4, 0] }), sig(), 'まとめて暗くするときは、見えているかで描き直さない');
const wet = (n, more = []) => { const m = { deco: Array(9).fill(0), tiles: Array(9).fill(TILE.FLOOR) }; for (const k of [4, ...more]) { m.deco[k] = DECO.WATER; m.tiles[k] = TILE.WALL; } const o = mk(); o.deco.set(m.deco); o.tiles.set(m.tiles); return meadowGroundSig(o, 1, 1, true); };
assert.ok(wet() > 0 && !all.includes(wet()), '水のマスの印が、草と同じ');
assert.equal(new Set([wet(), wet(0, [5]), wet(0, [3]), wet(0, [1]), wet(0, [7]), wet(0, [3, 5])]).size, 6, '岸の向きがちがうのに、同じ印');
assert.equal(sig({ deco: [4, DECO.BRIDGE] }), -1);
console.log('test-floor-ring: ok');
