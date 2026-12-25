// File: src/ui/lens.js
// マップのレンズ（2026-12-24）：遠くのピントぼけと、灯りのにじみ。表は data/lens.js。dungeonView.drawPersp から呼ばれる
//   ぼけ：奥の行から順に描いている途中で、境目の行を描く直前に、それまでの絵（空・遠くの床と壁）だけをぼかす。
//     手前の壁・木・建物は、そのあとに描くので、くっきりしたまま重なる（画面の上の方を、まとめてぼかすのではない）
//   キャラ：遠くにいても、ぼかさない（そこだけ、ぼかす前の絵を残す）。にじみの元にもしない（肌・白い服が光って、姿が見えにくくならない）
//   にじみ：小さな灯りだけ。白い床・昼の空のような、広く明るい面は、光らせない（床の模様が、白く飛ばない）
//   重さ：小さな絵（1/2・1/4・1/8）で作って、引きのばして重ねる
//     2026-12-25：裏の絵を作っては写す回数が、1 コマに 15 回あり、描く時間のいちばん大きな所だった（1 回ごとに、GPU の区切りが入る）。
//     カメラが止まっているあいだ（戦っているときの、ほとんど）は、ぼけとにじみを、1 コマおきに交代で作り、休みのコマは、前のコマの絵を重ねる。
//     カメラが動いたコマは、かならず作り直す（絵が、景色からずれないように）
import { gpuEpoch } from './gpuReset.js';

const S = {};
const made = {};   // 'far'・'lit' → { key, tick }：さいごに作ったコマ
export const lensDebug = { still: true, skips: 0 };   // 確かめ用：still を false で、毎コマ作る・skips：休んだ回数
/**
 * 前のコマの絵を、そのまま使ってよいか。cam：{ key（カメラ・寄り・マップ。同じなら、止まっている）, tick（描いたコマの番号） }。turn：作る番（0 偶数・1 奇数のコマ）
 */
function rests(kind, cam, turn, ...size) {
  if (!cam) return false;
  const key = [cam.key, gpuEpoch(), ...size].join();
  const m = made[kind];
  if (lensDebug.still && m && m.key === key && cam.tick - m.tick === 1 && cam.tick % 2 !== turn) { lensDebug.skips += 1; return true; }
  made[kind] = { key, tick: cam.tick };
  return false;
}
const canMake = () => typeof document !== 'undefined';
/** 使い回しの絵。大きさが変わったときだけ、作り直す */
function sheet(key, w, h) {
  let c = S[key];
  if (!c) { c = S[key] = document.createElement('canvas'); c.width = w; c.height = h; } else if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.filter = 'none';
  g.imageSmoothingEnabled = true;
  g.clearRect(0, 0, w, h);
  return g;
}
/** ふちのやわらかい、まるい型（黒）。キャラの所を残すのに使う */
function dab() {
  if (S.dab) return S.dab;
  const c = S.dab = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [s, a] of [[0, 1], [0.66, 1], [0.84, 0.5], [1, 0]]) gr.addColorStop(s, `rgba(0,0,0,${a})`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return c;
}
/** ぼかして写す。端は、ぼかす前の絵を下に敷く（ぼかしは、画面の端でうすくなる。敷かないと、左右の端に帯が出る） */
function soften(g, src, sx, sy, sw, sh, w, h, blur) {
  g.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
  g.filter = `blur(${blur.toFixed(2)}px)`;
  g.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
  g.filter = 'none';
}
/**
 * 明るい所だけを残す：絵に、その明るさ（白黒の絵）を n 回かける。濃い桃色の木や花は、光らない
 *   vivid：色のまま、かける。色の濃い灯り（ネオン）も、よく光る
 */
function gateLight(key, w, h, n, vivid) {
  const l = sheet(key + 'L', w, h);
  l.drawImage(S[key], 0, 0);
  if (!vivid) { l.globalCompositeOperation = 'saturation'; l.fillStyle = '#808080'; l.fillRect(0, 0, w, h); }   // 白黒に（filter の grayscale より軽い）
  const g = S[key].getContext('2d');
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'multiply';
  for (let i = 0; i < n; i++) g.drawImage(S[key + 'L'], 0, 0);
}
/** キャラの姿を包む、まるい所（m：キャラを描いたときの変換。d：dungeonView._drawn の 1 つ） */
function boxOf(d, m, tile) {
  const s = d.q.s * m.a;
  const h = tile.spriteH * s * 1.12;
  const w = tile.spriteW * s * 1.5;
  return { x: d.q.x * m.a + m.e - w / 2, y: d.q.y * m.d + m.f - h * 0.98, w, h: h * 1.08 };
}

/**
 * 遠くのピントぼけ：いま画面にある絵のうち、line（床の境目の、画面の高さ。g の変換の前）より上を、ぼかす
 *   k：濃さ（0〜1）。units：もう描いた（奥にいる）キャラ。cam：rests を見る（1 コマに 2 行ぼかすときは、渡さない）
 */
export function blurFar(g, spec, line, k, units, tile, cam = null) {
  const cv = g.canvas;
  if (!canMake() || !cv || !(k > 0.01)) return;
  const m = g.getTransform();
  const W = cv.width;
  const y1 = Math.min(cv.height, Math.ceil((line * m.d + m.f) / 4) * 4);
  if (!(y1 > 8)) return;
  const px = m.a;   // 寄っているとき・細かい画面では、そのぶん大きくぼかす
  const w2 = Math.ceil(W / 2), h2 = y1 / 2, w4 = Math.ceil(W / 4), h4 = y1 / 4, HH = Math.ceil(cv.height / 2) + 2, HQ = Math.ceil(cv.height / 4) + 1;
  if (!rests('far', cam, 0, W, cv.height, y1, m.a, m.e, m.f)) paintFar();
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = k;
  g.globalCompositeOperation = 'source-over';
  g.imageSmoothingEnabled = true;
  g.drawImage(S.far2, 0, 0, w2, h2, 0, 0, W, y1);
  g.restore();

  function paintFar() {
    const a = sheet('far2', w2, HH);
    soften(a, cv, 0, 0, W, y1, w2, h2, spec.soft * px / 2);
    const b = sheet('far4', w4, HQ);
    soften(b, S.far2, 0, 0, w2, h2, w4, h4, spec.deep * px / 4);
    b.globalCompositeOperation = 'destination-in';   // 地平へ近いほど、強いぼけに
    let gr = b.createLinearGradient(0, 0, 0, h4);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.45, 'rgba(0,0,0,0.85)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = gr;
    b.fillRect(0, 0, w4, HQ);
    a.drawImage(S.far4, 0, 0, w4, h4, 0, 0, w2, h2);
    if (spec.spark > 0) {   // 遠くの灯り（月・窓明かり・ネオン）：ただぼかすと、まわりの闇に溶けて消える。明るい所だけを取り出して、光の玉として足す
      const c = sheet('hot4', w4, HQ);
      c.drawImage(cv, 0, 0, W, y1, 0, 0, w4, h4);
      gateLight('hot4', w4, HQ, 2, spec.vivid);
      a.globalCompositeOperation = 'lighter';
      a.globalAlpha = Math.min(1, spec.spark);
      a.drawImage(S.hot4, 0, 0, w4, h4, 0, 0, w2, h2);
      a.globalAlpha = 1;
    }
    a.globalCompositeOperation = 'destination-in';   // 境目は、床が急にぼけないように、だんだん
    const soft = Math.min(h2 * 0.6, 26 * px);
    gr = a.createLinearGradient(0, h2 - soft, 0, h2);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = gr;
    a.fillRect(0, 0, w2, HH);
    a.globalCompositeOperation = 'destination-out';
    for (const d of units ?? []) { const q = boxOf(d, m, tile); if (q.y < y1) a.drawImage(dab(), q.x / 2, q.y / 2, q.w / 2, q.h / 2); }
  }
}

/**
 * 灯りのにじみ：画面の明るい所（灯り・ネオン・窓・空）だけを取り出して、まわりへ、ふわっと広げる。明かり（光の場）のあとに呼ぶ
 *   amb：まわりの明るさ（暗い時刻ほど、感度を上げる。目が闇になれるのと同じ）
 */
export function lampBloom(g, spec, units, m, tile, k = 1, amb = null, cam = null) {
  const cv = g.canvas;
  if (!canMake() || !cv || !(spec.bloom * k > 0.01)) return;
  const W = cv.width, H = cv.height;
  const w4 = Math.ceil(W / 4), h4 = Math.ceil(H / 4), w8 = Math.ceil(W / 8), h8 = Math.ceil(H / 8);
  if (!rests('lit', cam, 1, W, H)) paintLit();
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = true;
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = Math.min(1, spec.bloom * k);
  g.drawImage(S.lit8, 0, 0, W, H);
  g.globalAlpha = Math.min(1, spec.bloom * spec.wide * k);
  g.drawImage(S.lit16, 0, 0, W, H);
  g.restore();

  function paintLit() {
    const a = sheet('lit4', w4, h4);
    a.imageSmoothingQuality = 'medium';
    a.drawImage(cv, 0, 0, W, H, 0, 0, w4, h4);
    a.globalAlpha = 0.86;
    if (m) for (const d of units ?? []) { const q = boxOf(d, m, tile); a.drawImage(dab(), q.x / 4, q.y / 4, q.w / 4, q.h / 4); }
    const gain = amb ? Math.min(1.7, 230 / Math.max(1, (amb[0] + amb[1] + amb[2]) / 3)) : 1;
    if (gain > 1.02) { a.globalCompositeOperation = 'lighter'; a.globalAlpha = Math.min(1, gain - 1); a.drawImage(S.lit4, 0, 0); }
    gateLight('lit4', w4, h4, spec.gate, spec.vivid);
    // 広く明るい面（白い床・昼の空・湯の面）は、にじませない：まわりの明るさの平均を、ひっくり返してかける。小さな灯りは、まわりが暗いので、そのまま残る
    const e = sheet('even8', w8, h8);
    soften(e, S.lit4, 0, 0, w4, h4, w8, h8, 9);
    e.globalCompositeOperation = 'lighter';
    e.drawImage(S.even8, 0, 0);
    e.globalCompositeOperation = 'difference';   // 白 − 平均
    e.fillStyle = '#fff';
    e.fillRect(0, 0, w8, h8);
    a.globalAlpha = 1;
    a.globalCompositeOperation = 'multiply';
    a.drawImage(S.even8, 0, 0, w8, h8, 0, 0, w4, h4);
    const b = sheet('lit8', w8, h8);
    soften(b, S.lit4, 0, 0, w4, h4, w8, h8, 2);
    const c = sheet('lit16', w8, h8);
    soften(c, S.lit8, 0, 0, w8, h8, w8, h8, 7);
    for (const o of [b, c]) {   // キャラの上では、光を弱める（顔や姿が、白くかすまない）
      o.globalCompositeOperation = 'destination-out';
      o.globalAlpha = 0.7;
      if (m) for (const d of units ?? []) { const q = boxOf(d, m, tile); o.drawImage(dab(), q.x / 8, q.y / 8, q.w / 8, q.h / 8); }
    }
  }
}
