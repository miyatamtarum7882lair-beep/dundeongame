// File: tools/test-draw-saving.mjs
// 描く処理を軽くした所（2026-12-25）が、絵を変えずに、手間だけをはぶいているか
//   1. ui/drawnBox.js：描いた所の四角は、かならず描いた所より大きい。はっきりしない描き方は、絵ぜんぶ
//   2. ui/perspective.js の projectParts：四角の中の点が、正しい場所へ、半ピクセルほどのずれで写る。帯は少ない・すき間も重なりも無い
//   3. ui/spriteClear.js：何も描かれなければ重ねない・キャラにかからない床の印は、そのまま描く
//   4. ui/lens.js：カメラが止まっているあいだだけ、ぼけとにじみを、1 コマおきに交代で休む
//   5. ui/densityFeedFx.js：相手のウェブの窓の下地は、動いていないあいだ、いちど描いた絵を貼る
//   6. ui/dungeonView.js の capOf：高い所・低い所の床の絵は、中身が変わったときだけ描き直す（毎コマ描いて GPU へ送り直さない）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';

globalThis.Path2D ??= class { constructor(d) { this.d = d; } };
/** 変形と、描いた命令を覚える、にせの ctx */
class Ctx {
  constructor(w = 1000, h = 800, log = []) { this.canvas = { width: w, height: h, getContext: () => this }; this.log = log; this.m = [1, 0, 0, 1, 0, 0]; this.st = []; Object.assign(this, { lineWidth: 1, lineJoin: 'miter', miterLimit: 10, shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, filter: 'none', globalAlpha: 1, globalCompositeOperation: 'source-over' }); }
  getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }
  setTransform(a, b, c, d, e, f) { this.m = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]; }
  transform(a, b, c, d, e, f) { const [A, B2, C, D, E, F] = this.m; this.m = [A * a + C * b, B2 * a + D * b, A * c + C * d, B2 * c + D * d, A * e + C * f + E, B2 * e + D * f + F]; }
  translate(x, y) { this.transform(1, 0, 0, 1, x, y); }
  scale(x, y) { this.transform(x, 0, 0, y, 0, 0); }
  rotate(t) { this.transform(Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0); }
  save() { this.st.push([...this.m]); }
  restore() { if (this.st.length) this.m = this.st.pop(); }
  createLinearGradient() { return { addColorStop() {} }; }
  createRadialGradient() { return { addColorStop() {} }; }
}
for (const n of ['beginPath', 'moveTo', 'lineTo', 'rect', 'roundRect', 'arc', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo', 'arcTo', 'closePath', 'clip', 'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'drawImage', 'fillText', 'strokeText', 'putImageData']) Ctx.prototype[n] = function (...a) { this.log.push({ n, a, m: [...this.m], op: this.globalCompositeOperation }); };
let made = [];
globalThis.document ??= { createElement: () => { const c = new Ctx(0, 0); made.push(c); return c.canvas; } };

const { watchDrawn, watchDirty, joinBoxes, shapePath } = await import('../src/ui/drawnBox.js');
const { persp } = await import('../src/ui/perspective.js');
const { createSpriteClear } = await import('../src/ui/spriteClear.js');
const { viewZoom } = await import('../src/ui/viewZoom.js');
const { lampBloom, blurFar, lensDebug } = await import('../src/ui/lens.js');
const { DensityFeedFx } = await import('../src/ui/densityFeedFx.js');

// 1. 描いた所の四角
{
  const g = new Ctx();
  const W = watchDrawn(g);
  const draw = (fn) => { W.clear(); g.setTransform(1, 0, 0, 1, 0, 0); g.lineWidth = 1; g.shadowBlur = 0; g.filter = 'none'; fn(); return W.boxes(); };
  const holds = (list, x0, y0, x1, y1, slack = 8) => { assert.equal(list.length, 1, JSON.stringify(list)); const [b] = list; assert.ok(b[0] <= x0 && b[1] <= y0 && b[2] >= x1 && b[3] >= y1, `入っていない ${b}`); assert.ok(b[0] >= x0 - slack && b[1] >= y0 - slack && b[2] <= x1 + slack && b[3] <= y1 + slack, `大きすぎる ${b}`); };
  assert.deepEqual(draw(() => {}), []);
  assert.deepEqual(draw(() => { g.beginPath(); g.moveTo(1, 1); g.lineTo(50, 50); }), [], '道だけでは、描いていない');
  holds(draw(() => g.fillRect(100, 200, 40, 30)), 100, 200, 140, 230);
  holds(draw(() => { g.save(); g.translate(300, 100); g.scale(2, 3); g.fillRect(0, 0, 10, 10); g.restore(); }), 300, 100, 320, 130);
  holds(draw(() => { g.translate(500, 400); g.rotate(Math.PI / 4); g.fillRect(-10, -10, 20, 20); }), 500 - 14.1, 400 - 14.1, 500 + 14.1, 400 + 14.1);
  holds(draw(() => { g.beginPath(); g.arc(200, 200, 50, 0, 7); g.lineWidth = 4; g.stroke(); }), 148, 148, 252, 252);
  holds(draw(() => { g.lineWidth = 2; g.beginPath(); g.roundRect(100, 100, 60, 60, 8); g.stroke(); }), 99, 99, 161, 161);
  holds(draw(() => { g.shadowBlur = 10; g.fillRect(400, 400, 20, 20); }), 390, 390, 430, 430, 24);
  holds(draw(() => g.drawImage({ width: 30, height: 20 }, 10, 20)), 10, 20, 40, 40);
  holds(draw(() => g.drawImage({ width: 30, height: 20 }, 0, 0, 5, 5, 300, 300, 50, 60)), 300, 300, 350, 360);
  { // とがった角は、線の太さの何倍も突き出す
    const [b] = draw(() => { g.lineWidth = 6; g.beginPath(); g.moveTo(100, 300); g.lineTo(105, 200); g.lineTo(110, 300); g.stroke(); });
    assert.ok(b[1] <= 200 - 30, `とがった角の先が、はみ出す ${b}`);
  }
  // 変形の途中で足した道の点は、足したときの変形で
  holds(draw(() => { g.beginPath(); g.moveTo(10, 10); g.translate(200, 0); g.lineTo(10, 40); g.fill(); }), 10, 10, 210, 40);
  // はなれた 2 つは、別々・重なれば 1 つ
  assert.equal(draw(() => { g.fillRect(0, 0, 10, 10); g.fillRect(500, 500, 10, 10); }).length, 2);
  assert.equal(draw(() => { g.fillRect(0, 0, 10, 10); g.fillRect(5, 5, 10, 10); }).length, 1);
  // 形の決まった Path2D は分かる・ほかの Path2D・字・filter は、絵ぜんぶ
  const heart = shapePath('M0 0.9 C-1.3 0.1 -0.9 -0.9 0 -0.35 C0.9 -0.9 1.3 0.1 0 0.9 Z');
  holds(draw(() => { g.translate(300, 300); g.scale(20, 20); g.fill(heart); }), 300 - 13, 300 - 12, 300 + 13, 300 + 18, 16);
  const all = [[0, 0, 1000, 800]];
  assert.deepEqual(draw(() => g.fill(new Path2D('M0 0'))), all);
  assert.deepEqual(draw(() => g.fillText('字', 10, 10)), all);
  assert.deepEqual(draw(() => { g.filter = 'blur(4px)'; g.fillRect(0, 0, 5, 5); }), all);
  assert.deepEqual(draw(() => g.fillRect(NaN, 0, 5, 5)), all);
  // たくさん描いても、四角の数はかぎりがあり、ぜんぶ入っている
  const spots = Array.from({ length: 80 }, (_, i) => [(i * 137) % 960, (i * 211) % 760]);
  const many = draw(() => { for (const [x, y] of spots) g.fillRect(x, y, 12, 12); });
  assert.ok(many.length <= 24);
  for (const [x, y] of spots) assert.ok(many.some((b) => b[0] <= x && b[1] <= y && b[2] >= x + 12 && b[3] >= y + 12), `${x},${y} が入っていない`);
  for (let i = 0; i < many.length; i++) for (let j = 0; j < i; j++) assert.ok(many[i][2] <= many[j][0] || many[j][2] <= many[i][0] || many[i][3] <= many[j][1] || many[j][3] <= many[i][1], '四角どうしが重なっている（半透明の印が、二重に貼られる）');
  assert.deepEqual(joinBoxes([[0, 0, 10, 10], [30, 0, 40, 10], [8, 0, 32, 10]]), [[0, 0, 40, 10]], 'まとめて大きくなった四角が、ほかにかかる');
  // 何か描いたかだけ
  const h = new Ctx();
  const D = watchDirty(h);
  assert.equal(D.dirty, true, '作ったばかりは、消してから');
  D.clear(); h.save(); h.beginPath(); h.restore();
  assert.equal(D.dirty, false);
  h.stroke();
  assert.equal(D.dirty, true);
}

// 2. 床の印を貼る：命令から、絵の点 → 画面の点を計算して、正しい写し方（persp.ground）とくらべる
{
  const lw = 1280, lh = 720, T = B.tile.size;
  persp.setup(B.render.persp, lw, lh, 640, 430, T, 0);
  const b0 = persp.bounds(T);
  const ox = Math.floor(b0.x0), oy = Math.floor(b0.y0);
  const src = { width: Math.ceil(b0.x1 - ox), height: Math.ceil(b0.y1 - oy) };
  for (const dpr of [1, 1.5]) for (const [gx, gy, w, h, most] of [[600, 430, 64, 64, 14], [500, 300, 200, 200, 90], [-100, -100, 64, 64, 8], [640, 560, 300, 64, 60]]) {
    const g = new Ctx(lw * dpr, lh * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    persp.projectParts(g, src, ox, oy, 1, lw, lh, [[gx - ox, gy - oy, gx - ox + w, gy - oy + h]]);
    const strips = g.log.filter((c) => c.n === 'drawImage');
    assert.ok(strips.length >= 1 && strips.length <= most, `帯が多い：${strips.length} 本`);
    const at = (c, u, v) => { const [a, b, cc, d, e, f] = c.m; const [, sx, sy] = c.a; const x = u - sx, y = v - sy; return { x: (a * x + cc * y + e) / dpr, y: (b * x + d * y + f) / dpr }; };
    let worst = 0;
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 40; j++) {
      const wx = gx + (w * i) / 8, wy = gy + (h * (j + 0.01)) / 40.02;
      const want = persp.ground(wx, wy);
      if (want.y < 0 || want.y > lh || want.x < 0 || want.x > lw) continue;
      const c = strips.find((s) => wy - oy >= s.a[2] - 1e-6 && wy - oy <= s.a[2] + s.a[4] + 1e-6);
      assert.ok(c, `${wx},${wy} を貼る帯が無い`);
      const got = at(c, wx - ox, wy - oy);
      worst = Math.max(worst, Math.abs(got.x - want.x), Math.abs(got.y - want.y));
    }
    assert.ok(worst < 0.75, `ずれが大きい：${worst.toFixed(2)} px（${gx},${gy} ${w}×${h}）`);
    // 帯の境目は、画素の上（すき間・二重が出ない）
    for (let i = 1; i < strips.length; i++) {
      const top = strips[i].m[5], prev = strips[i - 1].m[3] * strips[i - 1].a[4] + strips[i - 1].m[5];
      assert.ok(Math.abs(top - prev) < 1e-6 && Math.abs(top - Math.round(top)) < 1e-6, `境目 ${prev} / ${top}`);
    }
  }
}

// 3. キャラの形で抜く
{
  const v = { x: 1, y: 2, noShadow: false, draw(g) { g.fillRect(-10, -80, 20, 80); } };
  let drawn = [{ unit: { kind: 'hero' }, v, q: { x: 300, y: 400, s: 1 } }];
  const box = (u, q) => [q.x - 60, q.y - 120, q.x + 60, q.y + 30];
  const on0 = persp.on, k0 = viewZoom.k;
  persp.on = true; viewZoom.k = 1;
  const sc = createSpriteClear({ B, viewZoom, getDrawn: () => drawn, boxOf: box });
  const screen = new Ctx(1280, 720);
  const pasted = () => screen.log.filter((c) => c.n === 'drawImage').length;
  const run = (fn) => { screen.log.length = 0; made = []; sc.frame(); return fn(); };
  let where = null;
  run(() => sc.pass(screen, true, (f, cut) => { where = f; f.save(); cut(1); f.restore(); }));
  assert.notEqual(where, screen);
  assert.equal(pasted(), 0, '何も描かなければ、重ねない');
  run(() => sc.pass(screen, true, (f) => { where = f; f.fillRect(0, 0, 5, 5); }));
  assert.equal(pasted(), 1);
  assert.equal(where.log.filter((c) => c.op === 'destination-out').length, 1, '型紙で抜く');
  // 床の印：キャラにかからない → そのまま。かかる → 抜いて、そこだけ重ねる
  run(() => sc.under(screen, (f) => { where = f; f.fillRect(900, 100, 50, 50); }, [[900, 100, 950, 150]]));
  assert.equal(where, screen);
  run(() => sc.under(screen, (f) => { where = f; f.fillRect(280, 380, 50, 50); }, [[280, 380, 330, 430]]));
  assert.notEqual(where, screen);
  const put = screen.log.find((c) => c.n === 'drawImage');
  assert.deepEqual(put.a.slice(1), [280, 380, 50, 50, 280, 380, 50, 50], '描いた所だけを、同じ場所へ');
  // 場所が分からないとき（boxes なし）は、画面ぜんぶ
  run(() => sc.under(screen, (f) => f.fillRect(0, 0, 5, 5)));
  assert.equal(screen.log.find((c) => c.n === 'drawImage').a.length, 3);
  // 画面の外のキャラだけなら、そのまま
  drawn = [{ unit: { kind: 'enemy' }, v, q: { x: -900, y: 400, s: 1 } }];
  run(() => sc.pass(screen, true, (f) => { where = f; }));
  assert.equal(where, screen);
  assert.deepEqual([v.x, v.y, v.noShadow], [1, 2, false], '姿の置き場所を戻す');
  persp.on = on0; viewZoom.k = k0;
}

// 4. レンズ：止まっているあいだだけ、交代で休む
{
  const spec = { soft: 1, deep: 2, spark: 0.5, bloom: 0.5, wide: 0.5, gate: 2, vivid: false };
  const g = new Ctx(1280, 720);
  const step = (tick, key) => {
    const cam = { tick, key };
    const s0 = lensDebug.skips;
    blurFar(g, spec, 200, 1, [], B.tile, cam);
    const far = lensDebug.skips - s0;
    lampBloom(g, spec, [], g.getTransform(), B.tile, 1, null, cam);
    return [far, lensDebug.skips - s0 - far];
  };
  assert.deepEqual(step(10, 'a'), [0, 0], 'はじめは、両方作る');
  assert.deepEqual([11, 12, 13, 14].map((t) => step(t, 'a')), [[1, 0], [0, 1], [1, 0], [0, 1]], '1 コマに、どちらか 1 つだけ作る');
  assert.deepEqual([15, 16, 17].map((t) => step(t, `動く${t}`)), [[0, 0], [0, 0], [0, 0]], 'カメラが動いたら、毎コマ作る');
  assert.deepEqual(step(30, '動く17'), [0, 0], 'あいだが空いたら、作り直す');
  lensDebug.still = false;
  assert.deepEqual([31, 32].map((t) => step(t, '動く17')), [[0, 0], [0, 0]]);
  lensDebug.still = true;
  const s0 = lensDebug.skips;
  for (let i = 0; i < 4; i++) blurFar(g, spec, 200, 1, [], B.tile);
  assert.equal(lensDebug.skips, s0, 'cam を渡さなければ（1 コマに 2 行ぼかすとき）、休まない');
}

// 5. 相手のウェブの窓
{
  const fx = Object.create(DensityFeedFx.prototype);
  const drawnAt = [];
  fx.drawPanelBase = (g, P, x, y) => { drawnAt.push([x * g.m[0] + g.m[4], y * g.m[3] + g.m[5]]); };
  const g = new Ctx(1920, 1080);
  g.setTransform(1.5, 0, 0, 1.5, 0, 0);
  const at = { x: 100.3, y: 200.7, r: 50 };
  const P = { fade: 1, glow: 0, track: null, L: { radius: 300 }, view: {}, color: '#f00' };
  const paste = (o = {}, where = at, sc = 0.15) => fx.pastePanelBase(g, Object.assign(P, { fade: 1, glow: 0, track: null }, o), where, sc);
  assert.equal(paste(), false, '変わったばかりは、じかに描く');
  assert.equal(paste(), true);
  assert.equal(paste(), true);
  assert.equal(drawnAt.length, 1, '絵にするのは 1 回だけ');
  const put = g.log.filter((c) => c.n === 'drawImage').at(-1);
  assert.deepEqual(put.m, [1, 0, 0, 1, 0, 0], '画素のまま貼る（ぼやけない）');
  assert.ok(Math.abs(put.a[1] + drawnAt[0][0] - 150.45) < 1e-9 && Math.abs(put.a[2] + drawnAt[0][1] - 301.05) < 1e-9, '真ん中が、じかに描いたときと同じ画素の端数に来る');
  assert.deepEqual([paste({ glow: 0.5 }), paste({ fade: 0.5 }), paste({ track: {} }), paste({}, at, 0.5)], [false, false, false, false], '光っている・消えかけ・絶頂・大きいウェブ（動く）は、じかに描く');
  paste();
  P.view = {};
  assert.equal(paste(), false, 'ウェブが進んだら、描き直す');
  assert.equal(paste(), true);
  assert.equal(paste({}, { ...at, x: 101 }), false, '動いたら、描き直す');
}
// 6. 高い所・低い所の床の絵（段のマス）
{
  const { DungeonView } = await import('../src/ui/dungeonView.js');
  const { TILE, DECO } = await import('../src/dungeon/tiles.js');
  const V = new DungeonView(B);
  const w = 6, h = 5;
  const map = { w, h, tiles: new Uint8Array(w * h).fill(TILE.FLOOR), deco: new Uint8Array(w * h), height: new Int8Array(w * h), explored: new Uint8Array(w * h).fill(1), visible: new Uint8Array(w * h).fill(1), stairs: [], rooms: [], scenery: [], terrain: 'stone', tileAt: (x, y) => map.tiles[y * w + x], decoAt: (x, y) => map.deco[y * w + x] };
  for (const y of [2, 3]) for (const x of [1, 2, 3]) map.height[y * w + x] = x === 3 ? -4 : 4;   // 1 マスはばの台は橋になる（ui/span3d.js）
  map.deco[2 * w + 2] = DECO.STEAM;
  let painted = [];
  const slot = V.tileSlot;
  V.tileSlot = function (m, key, sig, x, y, paint) { return slot.call(this, m, key, sig, x, y, (g) => { painted.push(x); paint(g); }); };
  V.drawBrothelFloor = () => {};
  let caps = [];
  V.levelCell2D = (g, m, exp, x, y, i, cx, cy, kind, mansion, PAL, RH, solid, inside, capOf) => { caps.push([x, Boolean(capOf(x).img)]); };
  const frame = (kind) => { painted = []; caps = []; V.levelsRowPersp(new Ctx(), map, {}, 2, 0, w - 1, 0, 0, 0, kind); return painted.sort().join(); };
  persp.setup(B.render.persp, 1280, 720, 640, 430, B.tile.size, 0);
  for (const kind of ['brothel', 'dungeon', 'meadow']) {
    V.mfCache = null;
    const first = frame(kind);
    assert.equal(first, '1,3', `${kind}：はじめは描く（湯気のマスは、覚えない）`);
    assert.deepEqual(caps.sort((a, b) => a[0] - b[0]), [[1, true], [2, false], [3, true]]);
    assert.equal(frame(kind), '', `${kind}：つぎのコマは、描き直さない`);
    map.tiles[1 * w + 1] = TILE.WALL;
    assert.equal(frame(kind), '1', `${kind}：となりが変わったら（影が変わる）、そのマスだけ描き直す`);
    map.tiles[1 * w + 1] = TILE.FLOOR;
    frame(kind);
    map.visible[2 * w + 3] = 0;
    assert.equal(frame(kind), kind === 'meadow' ? '3' : '', `${kind}：見えなくなったとき（草原だけ、暗さが床の絵に入っている）`);
    map.visible[2 * w + 3] = 1;
  }
  V.keepCaps = false;
  frame('dungeon');
  assert.ok(caps.every((c) => !c[1]), '確かめ用のスイッチ');
  V.keepCaps = true;
  const still = (kind, d, t = TILE.FLOOR) => { map.deco[0] = d; map.tiles[0] = t; const r = V.capStill(map, kind, 0); map.deco[0] = 0; map.tiles[0] = TILE.FLOOR; return r; };
  assert.deepEqual([still('meadow', DECO.WATER), still('dungeon', DECO.STEAM), still('dungeon', 0, TILE.STAIRS), still('city', DECO.DANCE), still('city', DECO.CSTAGE), still('city', DECO.PUDDLE), still('city', 0)], [false, false, false, false, false, true, true], '水・湯気・出口・動く床は、毎コマ描く');
  const pit = { w, h, height: new Int8Array(w * h).fill(-6), deco: map.deco, tiles: map.tiles, scenery: [{ kind: 'chasm', x: 0, y: 0, w: 2, h: 2 }] };
  assert.equal(V.capStill(pit, 'dungeon', 0), false, '裂け目の底は動く');
}
console.log('test-draw-saving: ok');
