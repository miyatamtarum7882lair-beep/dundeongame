// File: src/ui/softBody.js
// チャームポイントの「やわらかさ」（2026-12-15）：一枚絵の切り抜きを、横に細い帯（行）に分けて描き、
//   行ごとに幅・高さ・位置をずらして、肉のやわらかさを見せる。
//     squash  ガラスに押し当てられて、当たった所が平たく潰れ、横へあふれる
//     jiggle  拍のあと「ぷるん」：減衰する揺れが、当たった所から外へ遅れて伝わる
//     lag     動きに、根もとから遠い所ほど遅れてついてくる（揺れる胸・お尻の、たぷんとした遅れ）
//     swell   ごくっ：吸った力を飲みこんで、ふくらみが流れていく
//     pinch   搾る：くびれが上から下へ流れる（手で搾る）
//     shear   れろぉ：舌でなぞるように、行が横へずれる
//   計算（softRows）は絵に触らない純粋な関数（テストできるように）。描く（drawSoft）は、それを使って帯を並べる

/** 部位ごとの、やわらかさ（lag：根もとから遠い所の遅れの秒・jig：ぷるんの大きさ・hz：揺れの速さ・root：根もとの高さ 0〜1） */
export const SOFT = {
  bust: { lag: 0.11, jig: 1, hz: 2.6, root: 0.12, spread: 1 },
  hip: { lag: 0.09, jig: 0.9, hz: 2.1, root: 0.25, spread: 1.1 },
  thigh: { lag: 0.06, jig: 0.65, hz: 2.6, root: 0.1, spread: 0.8 },
  foot: { lag: 0.035, jig: 0.35, hz: 3.2, root: 0.85, spread: 0.6 },
  hand: { lag: 0.03, jig: 0.3, hz: 3.4, root: 0.85, spread: 0.5 },
  mouth: { lag: 0.025, jig: 0.45, hz: 3.6, root: 0.5, spread: 0.7 },
  all: { lag: 0.06, jig: 0.6, hz: 2.6, root: 0.3, spread: 0.8 }
};

const gauss = (d, w) => Math.exp(-(d * d) / (2 * w * w));

/**
 * 拍のあとの「ぷるん」（-1〜1 くらい）。tt：いまの時刻・beats：拍の時刻・hz：揺れの速さ・decay：減衰
 *   拍の直前に押しこまれて、拍のあとに弾み返す
 */
export function jiggleAt(tt, beats, hz = 2.6, decay = 3.2) {
  let v = 0;
  for (const b of beats) {
    const d = tt - b;
    if (d < 0 || d > 2.2) continue;
    v += Math.exp(-d * decay) * Math.sin(2 * Math.PI * hz * d);
  }
  return Math.max(-1.2, Math.min(1.2, v));
}

/**
 * 行ごとの描き方。n：絵の大きさ（px）・rows：行の数
 * @param {object} p
 * @param {number} p.fu 当たる所（0〜1。横）
 * @param {number} p.fv 当たる所（0〜1。縦）
 * @param {number} [p.squash] 押し当て（0〜1.4）
 * @param {number} [p.spread] あふれる広さ（部位ごと）
 * @param {(v:number) => number} [p.jig] その行の「ぷるん」（-1〜1。遅れを含めて）
 * @param {(v:number) => {x:number, y:number}} [p.lag] その行の、遅れてついてくる分（px。絵の座標）
 * @param {{v:number, k:number}} [p.swell] ごくっ（v：ふくらみの位置・k：大きさ）
 * @param {{v:number, k:number}} [p.pinch] 搾る（v：くびれの位置・k：強さ）
 * @param {number} [p.shear] れろぉ（行の横ずれ。下ほど大きい・px）
 * @returns {Array<{sy:number, sh:number, dy:number, dh:number, dx:number, dw:number}>}
 */
export function softRows(n, rows, p) {
  const { fu = 0.5, fv = 0.5, squash = 0, spread = 1, jig = null, lag = null, swell = null, pinch = null, shear = 0 } = p;
  const out = [];
  // 縦の位置：当たった所へ向かって、押し当てた分だけ縮む（平たく潰れる）。ぷるんで、伸び縮みする
  const Y = (v) => {
    const d = v - fv;
    const j = jig ? jig(v) : 0;
    const flat = 1 - 0.13 * squash * gauss(d, 0.32) + 0.05 * j;
    return fv + d * flat;
  };
  const cx = fu * n;
  // 行の境目の高さ（遅れの分も足す）。上から下へ、減らない（行が逆に重ならない・すき間ができない）
  const lags = [];
  const tops = [];
  for (let i = 0; i <= rows; i++) {
    const v = i / rows;
    const l = lag ? lag(v) : { x: 0, y: 0 };
    lags.push(l);
    let y = Math.round(Y(v) * n + l.y);   // 境目は、ちょうどの画素に（半端だと、行の境に薄い筋が出る）
    if (i > 0) y = Math.max(y, tops[i - 1]);
    tops.push(y);
  }
  for (let i = 0; i < rows; i++) {
    const v0 = i / rows;
    const v1 = (i + 1) / rows;
    const vm = (v0 + v1) / 2;
    const d = vm - fv;
    const j = jig ? jig(vm) : 0;
    let xs = 1
      + squash * (0.2 * gauss(d, 0.14) + 0.07 * spread * gauss(d, 0.4))   // 当たった所は横へ広がり、まわりもあふれる
      - 0.035 * j;   // 縦に伸びると、横は細く（かさは同じ）
    if (swell?.k > 0) xs += 0.11 * swell.k * gauss(vm - swell.v, 0.11);
    if (pinch?.k > 0) xs -= 0.18 * pinch.k * gauss(vm - pinch.v, 0.085);
    xs = Math.max(0.6, xs);
    const lx = (lags[i].x + lags[i + 1].x) / 2;
    const dy = tops[i];
    const dh = tops[i + 1] - tops[i];
    const dw = n * xs;
    if (dh <= 0) continue;   // 押しつぶされて、高さの無い行
    out.push({ sy: v0 * n, sh: (v1 - v0) * n, dy, dh, dx: cx - cx * xs + lx + shear * (vm - 0.5), dw });   // 行は重ねず、すき間なく並べる
  }
  return out;
}

/** 帯を並べて、out（(n + 2·pad) 四方のキャンバス。あふれた所が切れないように、まわりに pad の余白）へ描く */
export function drawSoft(out, src, params, rows = 64, pad = 0) {
  const n = src.width;
  const N = n + 2 * pad;
  if (out.width !== N) { out.width = N; out.height = N; }
  const g = out.getContext('2d');
  g.clearRect(0, 0, N, N);
  for (const r of softRows(n, rows, params)) g.drawImage(src, 0, r.sy, n, r.sh, r.dx + pad, r.dy + pad, r.dw, r.dh);
  return out;
}
