// File: tools/test-chest-mesh.mjs
// 胸の帯変形（chestArt.chestMeshField）の連続性の検査（2026-12-25）。
//   変位場は「しきい値・分岐のない連続関数」であることが設計の要点：位相を細かく刻んで、隣り合う位相での変位の段差が小さいことを確かめる。
//   形の絵の差し替え（旧経路）のような不連続があれば、どこかの位相で段差が跳ねる。
import { chestMeshField, CHEST_MESH, meshGate } from '../src/ui/chestArt.js';

let fails = 0;
const ok = (c, m) => { if (!c) { console.log('FAIL', m); fails++; } };

const T = 1.3;   // cleavage の周期（ChestSway period）
const LAG = 0.13;   // 左右の位相差（サイクル）
// Stroke と同じ形の波：右は位相が遅れ、振幅が少し小さい。delaySec 秒だけ遅れた評価もできる
const mkWaveAt = (ph) => (i, dl) => Math.sin(2 * Math.PI * (ph - dl / T - (i ? LAG : 0))) * (i ? 0.85 : 1);
const drive = (ph, over = {}) => ({ waveAt: mkWaveAt(ph), wave: [0, 0], deep: 0.4, alt: 0.6, shut: 1, R: 120, sigma: 0.42, ...over });

const US = [-1, -0.5, 0, 0.5, 1];
const VS = [0, 0.25, 0.5, 0.83, 1];

// 1) 位相方向の連続性：1 周期を 1440 刻みで回し、変位（dy・dx・sy）の最大段差を見る
{
  const STEPS = 1440;
  let maxDy = 0, maxDx = 0, maxSy = 0;
  let prev = new Map();
  for (let s = 0; s <= STEPS; s++) {
    const ph = s / STEPS;
    const d = drive(ph);
    for (const u of US) for (const v of VS) {
      const f = chestMeshField(u, v, d);
      const key = `${u},${v}`;
      const p = prev.get(key);
      if (p) {
        maxDy = Math.max(maxDy, Math.abs(f.dy - p.dy));
        maxDx = Math.max(maxDx, Math.abs(f.dx - p.dx));
        maxSy = Math.max(maxSy, Math.abs(f.sy - p.sy));
      }
      prev.set(key, f);
    }
  }
  // 段差の目安：振幅 A・R = 0.13・120 ≒ 15.6px、波の最大傾き ≒ 2π/1.3 /秒、1 刻み = 1.3/1440 秒 → dy で ≒0.07px。しきい値は、その 10 倍でも余裕で下回るはず
  ok(maxDy < 0.6, `phase continuity dy: max step ${maxDy.toFixed(3)}px`);
  ok(maxDx < 0.6, `phase continuity dx: max step ${maxDx.toFixed(3)}px`);
  ok(maxSy < 0.01, `phase continuity sy: max step ${maxSy.toFixed(4)}`);
}

// 2) 横方向（帯の並び）の連続性：隣り合う帯（Δu = 2/N）の変位差が小さい
{
  const du = 2 / CHEST_MESH.N;
  let maxDy = 0, maxDx = 0;
  for (const ph of [0, 0.18, 0.37, 0.55, 0.73, 0.9]) {
    const d = drive(ph);
    for (let i = 0; i < CHEST_MESH.N; i++) {
      const u0 = (i / CHEST_MESH.N) * 2 - 1;
      const u1 = u0 + du;
      for (const v of VS) {
        const a = chestMeshField(u0, v, d);
        const b = chestMeshField(u1, v, d);
        maxDy = Math.max(maxDy, Math.abs(b.dy - a.dy));
        maxDx = Math.max(maxDx, Math.abs(b.dx - a.dx));
      }
    }
  }
  // dy の上限は 2.0：囲い（E）の落ち際では、場の勾配そのものが段差になる（動く量が半分ほどに落ちた場所での 1.5px 程度は、帯の境目でも段には見えない）
  ok(maxDy < 2.0, `strip continuity dy: max step ${maxDy.toFixed(3)}px`);
  ok(maxDx < 1.5, `strip continuity dx: max step ${maxDx.toFixed(3)}px`);
}

// 3) shut = 0 では変形が消える（はさんでいない間は、ただの 1 枚絵）
{
  const f = chestMeshField(0, 1, drive(0.25, { shut: 0 }));
  ok(f.dy === 0 && f.dx === 0 && f.sy === 1 && f.wF === 1, `shut=0 is identity: dy=${f.dy} dx=${f.dx} sy=${f.sy} wF=${f.wF}`);
}

// 4) 体積保存の向き：押しつけ（s>0）では縦が縮んで横が広がり、持ち上げ（s<0）では逆（囲いの内側＝丸みの高さで見る）
{
  const flat = (s) => ({ waveAt: null, wave: [s, s], deep: 0, alt: 0, shut: 1, R: 120, sigma: 0.42 });
  const press = chestMeshField(0, 0.5, flat(1));
  const lift = chestMeshField(0, 0.5, flat(-1));
  ok(press.sy < 1 && press.wF > 1, `press: sy=${press.sy.toFixed(3)} wF=${press.wF.toFixed(3)} (expect sy<1, wF>1)`);
  ok(lift.sy > 1 && lift.wF < 1, `lift: sy=${lift.sy.toFixed(3)} wF=${lift.wF.toFixed(3)} (expect sy>1, wF<1)`);
  // 面積（sy × wF）は、つぶれ（squash）を除けば ≒1 に保たれる
  const mid = chestMeshField(0, 0.5, flat(1));
  ok(Math.abs(mid.sy * mid.wF - 1) < 0.02, `area preserved at v=0.5: sy*wF=${(mid.sy * mid.wF).toFixed(4)}`);
}

// 5) 基点（v=0）は動かない（土台との受け渡し帯が滑らない）
{
  const f = chestMeshField(0, 0, drive(0.25));
  ok(f.dy === 0 && f.sy === 1, `pivot anchored: dy=${f.dy} sy=${f.sy}`);
}

// 6) 摩擦遅れ：遅れ評価が正しく効く（中心 u=0 は遅れ 0、外側 |u|=1 は τ 秒遅れた波になる）。左右差の無い単一の波で確かめる
{
  const ph = 0.1;
  const single = { waveAt: (i, dl) => Math.sin(2 * Math.PI * (ph - dl / T)), wave: [0, 0], deep: 0, alt: 0, shut: 1, R: 120, sigma: 0.42 };
  const c = chestMeshField(0, 1, single);
  const e = chestMeshField(1, 1, single);
  const wantC = Math.sin(2 * Math.PI * ph);
  const wantE = Math.sin(2 * Math.PI * (ph - CHEST_MESH.TAU / T));
  ok(Math.abs(c.sD - wantC) < 0.05, `lag at center: sD=${c.sD.toFixed(3)} want ${wantC.toFixed(3)}`);
  ok(Math.abs(e.sD - wantE) < 0.05, `lag at edge: sD=${e.sD.toFixed(3)} want ${wantE.toFixed(3)}`);
}

// 7) 囲い（E）：胴体（下端 v=1・中心）は波が強くても動かず、谷間（v=0.39・中心）はしっかり動く
{
  const b = chestMeshField(0, 1, drive(0.25));
  ok(b.dy === 0 && b.sy === 1 && b.E === 0, `torso anchored: dy=${b.dy} sy=${b.sy} E=${b.E}`);
  const c = chestMeshField(0, 0.39, drive(0.25));
  // 2026-12-26：AMP を 0.13→0.075 に下げた（全体の上下動を抑え、締めとつぶれを主役にする）ため、谷間の滑りの絶対量も下がった
  ok(c.dy > 3.2, `valley driven: dy=${c.dy.toFixed(2)}px (expect > 3.2)`);
  const s = chestMeshField(0.42, 0.39, drive(0.25));
  ok(s.E === 1, `breast center full: E=${s.E}`);
}

// 8) はさむ力（grip）：内がわが中心へ寄り、中心そのものと外側は動かない
{
  const g = (u) => chestMeshField(u, 0.45, { waveAt: null, wave: [0, 0], deep: 0, alt: 0, shut: 1, R: 120, sigma: 0.42, grip: 30 });
  ok(g(0.2).dx < -10, `grip right inner: dx=${g(0.2).dx.toFixed(1)} (expect < -10)`);
  ok(g(-0.2).dx > 10, `grip left inner: dx=${g(-0.2).dx.toFixed(1)} (expect > 10)`);
  ok(g(0).dx === 0, `grip center stays: dx=${g(0).dx}`);
  ok(g(0.9).dx === 0, `grip outer stays: dx=${g(0.9).dx}`);
}

// 9) 反り（warp）の単調性：grip を強めにかけても、帯の境目が前後しない（幅が潰れきらない）
{
  const R = 200, k = R / 215, N = CHEST_MESH.N, nominal = (1024 / N) * k;
  let minGap = Infinity;
  for (let s = 0; s < 24; s++) {
    const d = drive(s / 24, { R, grip: 45 });
    let prevX = -Infinity;
    for (let i = 0; i <= N; i++) {
      const uE = (i / N) * 2 - 1;
      const x = i * (1024 / N) * k + chestMeshField(uE, 0.45, d).dx;
      if (prevX > -Infinity) minGap = Math.min(minGap, x - prevX);
      prevX = x;
    }
  }
  ok(minGap > nominal * 0.3, `warp monotone: min gap ${minGap.toFixed(2)}px vs nominal ${nominal.toFixed(2)}px`);
}

// 10) 質量の揺れ（dyM）：丸みの中心は Jiggle の dy どおりに動き、胴体（下端）は両側同位相でも動かない
{
  const m = (u, v, dyM) => chestMeshField(u, v, { waveAt: null, wave: [0, 0], deep: 0, alt: 0, shut: 1, R: 120, sigma: 0.42, dyM });
  ok(Math.abs(m(0.42, 0.39, [12, -12]).dy - -12) < 2.5, `mass right follows: dy=${m(0.42, 0.39, [12, -12]).dy.toFixed(2)} (expect ≈ -12)`);
  ok(Math.abs(m(-0.42, 0.39, [12, -12]).dy - 12) < 2.5, `mass left follows: dy=${m(-0.42, 0.39, [12, -12]).dy.toFixed(2)} (expect ≈ 12)`);
  ok(Math.abs(m(0, 1, [12, 12]).dy) < 1, `mass torso still: dy=${m(0, 1, [12, 12]).dy.toFixed(3)} (expect ≈ 0)`);
  ok(Math.abs(m(0, 0.39, [12, 12]).dy - 12) < 2.5, `mass valley follows average: dy=${m(0, 0.39, [12, 12]).dy.toFixed(2)} (expect ≈ 12)`);
}

// 11) 胴体の完全な静止（2026-12-26・続き12）：質量・grip を含む最大の駆動でも、丸みの外（下端の帯・両端）は場が恒等になる。
//   旧い囲いでは dxVol が囲いの外にあり、質量の裾と sy の積み上げで胴体が数 px 動いていた（実機で確認された不具合の再発防止）
{
  const full = (ph) => drive(ph, { grip: 40, dyM: [14, -10], sxM: [1.08, 0.94], syM: [1.1, 0.92] });
  let worst = 0;
  for (let s = 0; s < 24; s++) {
    const d = full(s / 24);
    for (const u of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) {
      for (const v of [0.95, 1]) {
        const f = chestMeshField(u, v, d);
        worst = Math.max(worst, Math.abs(f.dy), Math.abs(f.dx), Math.abs(f.sy - 1), Math.abs(f.wF - 1));
      }
    }
    for (const v of [0.2, 0.39, 0.6]) {
      for (const u of [-1, 1]) {
        const f = chestMeshField(u, v, d);
        worst = Math.max(worst, Math.abs(f.dy), Math.abs(f.dx), Math.abs(f.sy - 1), Math.abs(f.wF - 1));
      }
    }
  }
  ok(worst < 0.01, `torso/sides identity under full drive: worst deviation ${worst.toFixed(4)} (expect < 0.01)`);
  // 胸の中心は、同じ駆動でしっかり動く（静止と動きの両立の確認）
  const c = chestMeshField(0.42, 0.39, full(0.25));
  ok(Math.abs(c.dy) > 2 || Math.abs(c.sy - 1) > 0.02, `breast still driven: dy=${c.dy.toFixed(2)} sy=${c.sy.toFixed(3)}`);
}

// 12) 描画側の門（meshGate）：丸みの中心と谷間では全開、丸みの下端（v≈0.80）より下と体の両端では完全に閉じる
{
  ok(meshGate(0.42, 0.39) === 1 && meshGate(0.2, 0.45) === 1 && meshGate(-0.42, 0.39) === 1, 'gate open at breast centers');
  ok(meshGate(0, 0.39) < 0.2, `gate nearly closed at the rim circle (valley center): ${meshGate(0, 0.39).toFixed(3)}`);
  ok(meshGate(0.42, 0.85) === 0 && meshGate(0, 0.9) === 0 && meshGate(0.3, 1) === 0, 'gate closed below the bust');
  ok(meshGate(1, 0.39) === 0 && meshGate(-1, 0.5) === 0 && meshGate(0.9, 0.2) === 0, 'gate closed at body sides/shoulders');
}

console.log(fails ? `chest-mesh: ${fails} FAIL` : 'chest-mesh: ok');
process.exit(fails ? 1 : 0);
