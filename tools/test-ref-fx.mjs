// File: tools/test-ref-fx.mjs
// 2026-12-20：参考用です から入れた演出。管の先が谷間に沈む（ui/tubeBust.js の tubeTopPath）・谷間に残る雫（CleavageDrips・ui/academyFx.js の climax）・むにむにし合う（ui/duoPinchFx.js）
import assert from 'node:assert/strict';
import { tubeTopPath, CleavageDrips } from '../src/ui/tubeBust.js';
import { AcademyFx } from '../src/ui/academyFx.js';
import { DuoPinchFx } from '../src/ui/duoPinchFx.js';

// ---- 管の先：谷間のふちが、管の先より上なら、何も見えない。下なら、先から、谷間の V 字までが見える ----
{
  const rec = () => { const pts = []; return { pts, moveTo: (x, y) => pts.push([x, y]), lineTo: (x, y) => pts.push([x, y]), closePath() {} }; };
  const tube = { x: 100, y: 200, w: 26, h: 80 };
  const top = tube.y - 10;
  const hidden = rec();
  tubeTopPath(hidden, tube, top - 30, top - 30, top - 20);
  assert.equal(hidden.pts.length, 0, '谷間のふちが、先より上：管の先は、ぜんぶ沈む');
  const shown = rec();
  tubeTopPath(shown, tube, top + 30, top + 30, top + 40);
  assert.ok(shown.pts.length > 10, '谷間のふちが下：先が見える');
  const ys = shown.pts.map((p) => p[1]);
  assert.ok(Math.min(...ys) <= top + 0.5 && Math.max(...ys) <= top + 40 + 0.5, '見えるのは、管の先から、V 字の底まで');
  const half = rec();
  tubeTopPath(half, tube, top + 4, top + 4, top + 9);
  const hy = half.pts.map((p) => p[1]);
  assert.ok(half.pts.length > 0 && Math.max(...hy) <= top + 9 + 0.5, '少しだけのぞく：先の丸みの上のほうだけ');
  const xs = half.pts.map((p) => p[0]);
  assert.ok(Math.max(...xs) - Math.min(...xs) <= tube.w + 2.5, '管の太さより、外へは出ない');
}

// ---- 谷間に残る雫：6 本・数秒で消える・ためすぎない ----
{
  const d = new CleavageDrips();
  d.splash(6);
  assert.equal(d.length, 6);
  d.update(3);
  assert.equal(d.length, 6, '3 秒では、まだ残っている');
  d.update(8);
  assert.equal(d.length, 0, '消える');
  for (let i = 0; i < 5; i++) d.splash(6);
  assert.ok(d.length <= 14, 'ためすぎない');
}

// ---- 絶頂の瞬間：胸が管をはさんでいるときだけ、雫が残る。続いているあいだは、足さない ----
{
  const fx = new AcademyFx({});
  fx.climax(true);
  assert.equal(fx.drips.length, 0, 'はさんでいない：残らない');
  fx.climax(false);
  fx.event({ key: 'bustPress', phase: 'on', stage: 0, max: 3 });
  assert.ok(fx.tubePinched());
  fx.climax(true);
  assert.equal(fx.drips.length, 6, 'はさんでいる：残る');
  fx.climax(true);
  assert.equal(fx.drips.length, 6, '絶頂が続いているあいだは、足さない');
  fx.climax(false);
  fx.climax(true);
  assert.equal(fx.drips.length, 12, '次の絶頂で、また');
  fx.clear();
  assert.equal(fx.drips.length, 0);
}

// ---- むにむにし合う：かわりばんこの組は、左右の押しこみが、半拍ずれる（合わせ目が、左右に行き来する）。そろえての組は、ほぼ同じ ----
{
  const slot = (id, part) => ({ id, part, color: '#ff80c0' });
  const alt = new DuoPinchFx({});
  alt.event({ phase: 'on', name: 't', left: slot('cleavageWitch', 'bust'), right: slot('seniorWitch', 'bust'), turns: 3, mode: 'alt' });
  let lo = 1; let hi = -1;
  for (let i = 0; i < 80; i++) { alt.update(0.02); const d = alt.press(-1) - alt.press(1); lo = Math.min(lo, d); hi = Math.max(hi, d); }
  assert.ok(lo < -0.6 && hi > 0.6, `かわりばんこ：合わせ目が、左右へ動く（${lo.toFixed(2)}〜${hi.toFixed(2)}）`);
  const sync = new DuoPinchFx({});
  sync.event({ phase: 'on', name: 't', left: slot('cleavageWitch', 'bust'), right: slot('seniorWitch', 'bust'), turns: 3, mode: 'sync' });
  let worst = 0;
  for (let i = 0; i < 80; i++) { sync.update(0.02); worst = Math.max(worst, Math.abs(sync.press(-1) - sync.press(1))); }
  assert.ok(worst < 0.75, `そろえて：左右は、ほぼいっしょ（${worst.toFixed(2)}）`);
  assert.equal(alt.layout().kind, 'duo');
}
console.log('ref fx: ok');

// ---- 波の形（2026-12-20（13）。参考用です を測った形）：-1〜1・くり返す・止まっている時間のほうが長い・型ごとに、下と上の止まり方がちがう ----
{
  const { strokeWave, STROKE_SHAPES, ChestSway } = await import('../src/ui/academyParts.js');
  const N = 2000;
  const frac = (shape, f) => { let n = 0; for (let i = 0; i < N; i++) if (f(strokeWave(i / N, shape))) n++; return n / N; };
  for (const shape of Object.keys(STROKE_SHAPES)) {
    for (let i = 0; i <= 50; i++) { const w = strokeWave(i / 50, shape); assert.ok(w >= -1 - 1e-9 && w <= 1 + 1e-9, `${shape}：-1〜1`); }
    assert.ok(Math.abs(strokeWave(0.3, shape) - strokeWave(7.3, shape)) < 1e-9, `${shape}：くり返す`);
    let jump = 0; for (let i = 0; i < N; i++) jump = Math.max(jump, Math.abs(strokeWave((i + 1) / N, shape) - strokeWave(i / N, shape)));
    assert.ok(jump < 0.03, `${shape}：とびはねない（${jump.toFixed(3)}）`);
    const moving = STROKE_SHAPES[shape].down + STROKE_SHAPES[shape].up;
    assert.ok(moving < 0.5, `${shape}：動いている時間は、半分より短い`);
  }
  assert.ok(frac('press', (w) => w > 0.6) > frac('press', (w) => w < -0.9) + 0.05, '押しつける型：下のほうが長い');
  assert.ok(frac('lift', (w) => w < -0.9) > frac('lift', (w) => w > 0.9) + 0.15, '持ち上げる型：上のほうが長い');
  assert.ok(strokeWave(STROKE_SHAPES.press.down + 0.001, 'press') < strokeWave(STROKE_SHAPES.press.down + STROKE_SHAPES.press.bottom - 0.001, 'press') - 0.1, '押しつける型：下で止まっているあいだに、じわっと沈む');
  assert.equal(strokeWave(0.45), 1, '形を言わなければ、もとの波');
  // 押しつけた拍で、横に広がる。リズムの幅が 0 なら、変えない
  const sw = new ChestSway({ period: 1, lag: 0, shape: 'press' });
  for (let i = 0; i < 200; i++) sw.tick(0.01, true);          // ふり幅が 1 になるまで
  let wide = 0; let thin = 9;
  for (let i = 0; i < 100; i++) { sw.tick(0.01, true); const j = sw.follow(100, 40, 100, 8)[0]; if (j.wave > 0.95) wide = Math.max(wide, j.sx); if (j.wave < -0.95) thin = Math.min(thin, j.sx); }
  assert.ok(wide > thin + 0.02, `押しつけた拍のほうが、横に広い（${wide.toFixed(3)} > ${thin.toFixed(3)}）`);
}
console.log('ref fx (wave): ok');

// ---- 沈みぐあい・はずみ（2026-12-20（14））：下で止まっているあいだ 0 → 1・持ち上げはじめると 0 へ。1 往復に、下ろしきった・上がりきった、が 1 回ずつ ----
{
  const { Stroke, STROKE_SHAPES } = await import('../src/ui/academyParts.js');
  const S = STROKE_SHAPES.press;
  const st = new Stroke({ period: 1, lag: 0, shape: 'press' });
  for (let i = 0; i < 300; i++) st.tick(0.01, true);
  st.ph = S.down + 0.001; const d0 = st.deep(-1);
  st.ph = S.down + S.bottom - 0.001; const d1 = st.deep(-1);
  st.ph = S.down + S.bottom + S.up * 0.6; const d2 = st.deep(-1);
  st.ph = 0.05; const d3 = st.deep(-1);
  assert.ok(d0 < 0.05 && d1 > 0.95 && d2 < 0.05 && d3 === 0, `沈みぐあい：${[d0, d1, d2, d3].map((x) => x.toFixed(2))}`);
  st.ph = 0; let down = 0; let up = 0;
  for (let i = 0; i < 100; i++) { const prev = st.ph; st.tick(0.01, true); const h = st.landed(-1, prev); if (h > 0) down++; if (h < 0) up++; }
  assert.equal(down, 1, '1 往復に、下ろしきった瞬間は 1 回');
  assert.equal(up, 1, '上がりきった瞬間も 1 回');
  assert.equal(new Stroke({ period: 1 }).deep(-1), 0, '形が無ければ、沈まない');
}
console.log('ref fx (deep): ok');
