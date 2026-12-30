// File: src/ui/isle/sky.js
// 星空の浮島の空（2026-12-28）：星空と天の川・大きな月（海がハートの形）・遠くの浮島・流れ星・見わたすかぎりの雲海
//   雲海は、島の下 SEA の深さに広がる平らな面。面の上に雲の帯を世界に固定して並べ、遠近で置く（歩くと、島とずれて動く。床より深いので、ゆっくり）
//   地平線は、カメラの向きでは画面の外（上）になるので、FAR の遠さで雲海を切り上げて、そこから上を星空にする
//   （奥の帯は、空といっしょに動かない）。帯・月・星・遠くの浮島の絵は、浸食の色ごとに 1 度だけ作る。毎コマは貼るだけ。点滅はさせない（星は、ゆっくりまたたく）
import { gpuCache } from '../gpuReset.js';
import { tileHash } from '../mapRealism.js';
import { heartPath } from '../camp3dKit.js';
import { css, lerp3, lifted } from './tint.js';

const TAU = Math.PI * 2;
const SEA = 500;          // 雲海の深さ（ワールドの画素）
const FAR = 5000;         // 雲海の、いちばん遠い帯まで（カメラから）
const MID = 1750;         // ここより遠い帯は、空といっしょに動かない
const NEAR = 470;
const SP = 270;           // 帯の間隔
const BW = 1024, BH = 230;   // 帯の絵の大きさ
export const BAND = { w: BW, h: BH };
const M = 80;             // 画面の外まで描く余白（画面のゆれ）
const H = (a, b, n) => tileHash(a, b, 7700 + n);
const wrap = (v, m) => ((v % m) + m) % m;

const cache = gpuCache(new Map());
function art(key, w, h, paint) {
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  cache.set(key, c);
  return c;
}

/** 雲の帯 1 本：もくもくの上のふち・下は透けて消える。左右はつながる。lv：0 手前〜3 奥（奥ほど、空の色に近い） */
export function cloudBand(L, A, v, lv) {
  return art(`band:${L.inv}:${v}:${lv}`, BW, BH, (g) => {
    const f = lv / 3;
    const lit = lifted(A, lerp3(lerp3(L.cloudBody, L.cloudLit, 0.7 + 0.3 * f), L.skyLow, 0.2 * f));
    const body = lifted(A, lerp3(lerp3(L.cloudShade, L.cloudBody, 0.55 + 0.35 * f), L.skyLow, 0.25 * f));
    const shade = lifted(A, lerp3(lerp3(L.cloudDeep, L.cloudShade, 0.35 + 0.55 * f), L.skyLow, 0.2 * f));
    const puff = (x, y, r) => {
      for (const ox of [-BW, 0, BW]) {
        if (x + ox < -r || x + ox > BW + r) continue;
        const gr = g.createRadialGradient(x + ox, y - r * 0.5, 0, x + ox, y, r);
        gr.addColorStop(0, css(lit)); gr.addColorStop(0.3, css(lerp3(lit, body, 0.35))); gr.addColorStop(0.72, css(body)); gr.addColorStop(0.9, css(body, 0.96)); gr.addColorStop(1, css(body, 0));
        g.fillStyle = gr;
        g.beginPath(); g.arc(x + ox, y, r, 0, TAU); g.fill();
      }
    };
    for (let layer = 0; layer < 3; layer++) {   // 奥の山 → 手前の山。山ごとに、まん中が高い
      const n = 3 + layer;
      for (let i = 0; i < n; i++) {
        const cx = ((i + 0.37 * layer + 0.4 * H(i, v * 3 + layer, 1)) / n) * BW, w = (BW / n) * (0.42 + 0.2 * H(i, v * 3 + layer, 6));
        const top = 26 + 42 * H(i, v * 5 + layer, 2) + layer * 40;
        const m = 7;
        for (let j = 0; j < m; j++) {
          const u = ((j * 3) % m) / (m - 1) * 2 - 1;   // ばらばらの順に重ねる
          const r = (34 + 30 * H(i * 20 + j, v + layer * 7, 3)) * (1.1 - 0.5 * u * u);
          puff(cx + u * w, top + 46 * u * u + r * 0.9, r);
        }
      }
      g.globalCompositeOperation = 'source-atop';   // 山の下ほど、影の色（つぎの山の頭が、明るく浮き出る）
      const d = g.createLinearGradient(0, 50 + layer * 40, 0, 170 + layer * 30);
      d.addColorStop(0, css(shade, 0)); d.addColorStop(1, css(shade, 0.92));
      g.fillStyle = d;
      g.fillRect(0, 0, BW, BH);
      g.globalCompositeOperation = 'source-over';
    }
    g.globalCompositeOperation = 'destination-in';   // 下は、つぎの帯の雲へ溶ける
    const m = g.createLinearGradient(0, 0, 0, BH);
    m.addColorStop(0, '#000'); m.addColorStop(0.5, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m;
    g.fillRect(0, 0, BW, BH);
  });
}

/** 星空：細かい星と、ななめの天の川 */
const SKY_W = 1600, SKY_H = 240;
export const STARS = { w: SKY_W, h: SKY_H };
export function starField(L, A) {
  return art(`stars:${L.inv}`, SKY_W, SKY_H, (g) => {
    const band = lifted(A, lerp3(L.skyLow, [255, 255, 255], 0.15)), rose = lifted(A, lerp3([236, 150, 214], L.skyLow, 0.2));
    for (let i = 0; i < 90; i++) {   // 天の川：うすい霞を重ねる
      const u = H(i, 1, 11);
      const x = u * SKY_W, y = 40 + 120 * Math.abs(u - 0.42) + (H(i, 2, 11) - 0.5) * 60, r = 40 + 60 * H(i, 3, 11);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, css(i % 4 ? band : rose, 0.075)); gr.addColorStop(1, css(band, 0));
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 560; i++) {
      const u = H(i, 4, 11);
      const near = i % 2;   // 半分は、天の川の上に集まる
      const x = u * SKY_W, y = near ? 40 + 120 * Math.abs(u - 0.42) + (H(i, 5, 11) + H(i, 6, 11) - 1) * 60 : H(i, 5, 11) * SKY_H;
      const s = H(i, 7, 11) < 0.07 ? 1.5 : 0.55 + 0.5 * H(i, 8, 11);
      g.fillStyle = i % 11 === 0 ? 'rgba(255,196,226,0.95)' : i % 7 === 0 ? 'rgba(190,214,255,0.95)' : `rgba(255,255,255,${(0.35 + 0.6 * H(i, 9, 11)).toFixed(2)})`;
      g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
  });
}

/** 月：半径 R。海（暗い所）は、ハートの形 */
const MR = 78;
export const MOON_R = MR;
export function moonArt(L) {
  const S = 2, C = MR * 3;
  return art(`moon:${L.inv}`, C * 2 * S, C * 2 * S, (g) => {
    g.scale(S, S);
    const up = (c) => c;   // 月のまわりは、明かりの場（orb）が明るくする：先に明るくしておかない（白く飛ぶ）
    const halo = g.createRadialGradient(C, C, MR * 0.9, C, C, C);
    halo.addColorStop(0, css(up(L.halo), 0.55)); halo.addColorStop(0.25, css(up(L.halo), 0.24)); halo.addColorStop(1, css(up(L.halo), 0));
    g.fillStyle = halo;
    g.fillRect(0, 0, C * 2, C * 2);
    const d = g.createRadialGradient(C - MR * 0.25, C - MR * 0.3, MR * 0.1, C, C, MR);
    d.addColorStop(0, css(up(L.moon))); d.addColorStop(0.8, css(up(lerp3(L.moon, L.moonSea, 0.25)))); d.addColorStop(1, css(up(lerp3(L.moon, L.moonSea, 0.8))));
    g.fillStyle = d;
    g.beginPath(); g.arc(C, C, MR, 0, TAU); g.fill();
    g.save(); g.clip();
    const sea = css(up(L.moonSea), 0.62);
    for (const [x, y, r] of [[-34, -34, 13], [38, -20, 11], [44, 24, 15], [-46, 22, 12], [-10, 56, 14], [22, 58, 8], [6, -58, 10]]) { g.fillStyle = css(up(L.moonSea), 0.34); g.beginPath(); g.arc(C + x, C + y, r, 0, TAU); g.fill(); }
    if ('filter' in g) g.filter = 'blur(2.4px)';
    g.fillStyle = sea;
    heartPath(g, C - 2, C - 1, 34); g.fill();
    if ('filter' in g) g.filter = 'none';
    g.restore();
  });
}

/** 遠くの浮島（小さな影）：岩の下半分・白い柱の庭・木 */
export function isletArt(L, A, v) {
  return art(`islet:${L.inv}:${v}`, 220, 170, (g) => {
    const haze = (c, k) => css(lifted(A, lerp3(c, L.skyLow, k)));
    const cx = 110, y = 78, w = [74, 52, 62][v];
    const rk = g.createLinearGradient(0, y, 0, y + 76);
    rk.addColorStop(0, haze(L.rock, 0.42)); rk.addColorStop(1, haze(L.rockDark, 0.62));
    g.fillStyle = rk;
    g.beginPath(); g.moveTo(cx - w, y);
    for (let i = 0; i <= 12; i++) { const u = i / 12 * 2 - 1; g.lineTo(cx + u * w * (1 - 0.1 * (i % 2)), y + (1 - u * u) * (54 + 16 * H(i, v, 21)) * (i % 2 ? 1 : 0.8)); }
    g.lineTo(cx + w, y); g.closePath(); g.fill();
    g.fillStyle = haze([236, 230, 250], 0.3);
    g.beginPath(); g.ellipse(cx, y, w, 8, 0, 0, TAU); g.fill();
    const tree = (x, r) => { g.fillStyle = haze([150, 130, 200], 0.4); g.fillRect(x - 1.5, y - r, 3, r); g.fillStyle = haze([240, 196, 226], 0.32); g.beginPath(); g.arc(x, y - r - r * 0.5, r * 0.8, 0, TAU); g.arc(x - r * 0.6, y - r * 1.1, r * 0.55, 0, TAU); g.arc(x + r * 0.6, y - r * 1.1, r * 0.55, 0, TAU); g.fill(); };
    if (v === 1) { tree(cx - 14, 17); tree(cx + 18, 12); } else {
      const pw = v ? 26 : 34;   // 柱のある、丸屋根の小さな庭
      g.fillStyle = haze([244, 240, 255], 0.28);
      for (let i = 0; i < 4; i++) g.fillRect(cx - pw / 2 + (i * (pw - 4)) / 3, y - 26, 4, 26);
      g.fillRect(cx - pw / 2 - 3, y - 30, pw + 6, 4);
      g.fillStyle = haze(v ? [150, 190, 240] : [230, 160, 206], 0.32);
      g.beginPath(); g.arc(cx, y - 30, pw / 2, Math.PI, 0); g.fill();
      tree(cx - w * 0.62, 13); tree(cx + w * 0.6, 10);
      g.fillStyle = css(lifted(A, L.lamp), 0.9);
      g.fillRect(cx - 2, y - 12, 4, 6);
    }
  });
}

/** 空と、雲海。返り値：月 { x, y, r, k } と、雲海の果ての高さ hz（明かりの場が、まわりを明るくする） */
export function drawIsleSky(g, L, A, { P, camX, camY, lw, lh, time }) {
  const X0 = -M, W = lw + M * 2;
  const up = (c, a) => css(lifted(A, c), a);
  const eyeX = P.tx + camX, eyeY = P.ty + P.D + camY;   // カメラの足もと（ワールド）
  const hz = P.ground(P.tx, P.ty + P.D - FAR, -SEA).y;   // 雲海の果て
  // 星空
  const sky = g.createLinearGradient(0, -M, 0, hz + 26);
  sky.addColorStop(0, up(L.skyTop)); sky.addColorStop(0.5, up(L.skyMid)); sky.addColorStop(1, up(L.skyLow));
  g.fillStyle = sky;
  g.fillRect(X0, -M, W, hz + M + 30);
  g.imageSmoothingEnabled = true;
  const sf = starField(L, A);
  const so = wrap(eyeX * 0.02, SKY_W - W - 4);
  g.drawImage(sf, so, 0, W, SKY_H, X0, -M * 0.6, W, SKY_H);
  for (let k = 0; k < 26; k++) {   // ゆっくりまたたく、明るい星
    const x = H(k, 1, 31) * (lw + 60) - 30 - eyeX * 0.02 + 20, y = 6 + H(k, 2, 31) ** 1.2 * (hz - 26);
    const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * (0.5 + 0.7 * H(k, 3, 31)) + k * 1.9));
    const s = 1.6 + 2 * H(k, 4, 31);
    g.fillStyle = k % 5 === 0 ? `rgba(255,206,232,${a.toFixed(2)})` : `rgba(255,255,255,${a.toFixed(2)})`;
    g.beginPath();
    for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU - Math.PI / 2, r = i % 2 ? s * 0.28 : s * 1.5; g.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); }
    g.closePath(); g.fill();
  }
  shootingStar(g, lw, hz, time);
  // 月：雲海から昇りきった、大きな満月
  const mx = lw * 0.6 - (eyeX - 800) * 0.03, my = hz - 46;   // 画面の右寄り：石の明るい側も、床の影も、北東の月で描いてある（2026-12-31。月だけが左にあった）
  const im = moonArt(L), C = MR * 3;
  g.drawImage(im, mx - C, my - C, C * 2, C * 2);
  // 遠くの浮島
  for (const [k, u, dy, sc, par] of [[0, 0.72, -6, 0.62, 0.05], [1, 0.13, 4, 0.5, 0.06], [2, 0.93, -30, 0.36, 0.04], [1, 0.56, 8, 0.34, 0.045]]) {
    const ia = isletArt(L, A, k);
    const x = u * lw - (eyeX - 800) * par, y = hz + dy - 78 * sc + Math.sin(time * 0.24 + u * 9) * 3;
    g.drawImage(ia, x - 110 * sc, y, 220 * sc, 170 * sc);
  }
  // 雲海：地の色
  const sea = g.createLinearGradient(0, hz - 14, 0, lh + 20);
  const low = lerp3(L.skyLow, L.cloudLit, 0.22);
  sea.addColorStop(0, up(low, 0)); sea.addColorStop(0.05, up(low)); sea.addColorStop(0.3, up(lerp3(L.cloudShade, L.cloudBody, 0.6))); sea.addColorStop(1, up(L.cloudDeep));
  g.fillStyle = sea;
  g.fillRect(X0, hz - 14, W, lh + M - hz + 14);
  // 雲の帯。奥（MID より遠く）は、画面に固定した高さに（遠すぎて、歩いてもほとんど動かない）。手前は、世界に固定して、歩くと流れる
  const band = (y, sc, w, h, seed, lv, a) => {
    const im2 = cloudBand(L, A, seed % 3, lv);
    const x = P.SX - eyeX * sc + (H(seed, 1, 41) * 3000 + time * (3 + 5 * H(seed, 2, 41))) * sc;
    g.globalAlpha = a;
    for (let xx = X0 - wrap(X0 - x, w); xx < lw + M; xx += w) g.drawImage(im2, xx, y - h * 0.3, w + 1, h);
  };
  const yMid = P.ground(P.tx, P.ty + P.D - MID, -SEA).y, nF = 8;
  for (let i = 0; i < nF; i++) {
    const u = i / nF, y = hz + 3 + (yMid - hz) * u ** 1.55;
    band(y, 0.12 + 0.2 * u, 620 + 460 * u, 44 + 118 * u, 40 + i, 3 - Math.round(1.6 * u), 1);
  }
  const j0 = Math.ceil((eyeY - MID - SP) / SP), j1 = Math.floor((eyeY - NEAR) / SP);
  for (let j = j0; j <= j1; j++) {
    const v = eyeY - j * SP;
    const q = P.ground(P.tx, P.ty + P.D - v, -SEA);
    band(q.y, q.s, BW * (0.55 + 1.3 * q.s), BH * (0.2 + 0.98 * q.s), wrap(j, 97), v > 1300 ? 1 : 0, Math.min(1, (MID + SP - v) / SP) * 0.86);
  }
  g.globalAlpha = 1;
  // 月の光の道：雲海の上に、やわらかくのびる
  g.save();
  g.globalCompositeOperation = 'lighter';
  const road = art(`road:${L.inv}`, 256, 256, (c) => { const gr = c.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, css(L.moon, 0.42)); gr.addColorStop(0.4, css(L.halo, 0.17)); gr.addColorStop(1, css(L.halo, 0)); c.fillStyle = gr; c.fillRect(0, 0, 256, 256); });
  g.beginPath(); g.rect(X0, hz + 1, W, lh); g.clip();   // 雲の上だけ
  g.drawImage(road, mx - 360, hz - 150, 720, 360);
  g.restore();
  return { x: mx, y: my, r: MR * 1.15, k: 1, hz };
}

/** 流れ星：20 秒に 1 つほど。1 秒あまりで、すっと消える */
function shootingStar(g, lw, hz, time) {
  const n = Math.floor(time / 19), u = (time - n * 19 - 3 - 10 * H(n, 1, 51)) / 1.3;
  if (u <= 0 || u >= 1) return;
  const x0 = lw * (0.15 + 0.7 * H(n, 2, 51)), y0 = 8 + 30 * H(n, 3, 51), dir = H(n, 4, 51) < 0.5 ? -1 : 1;
  const x = x0 + dir * 230 * u, y = y0 + 62 * u;
  const a = Math.sin(u * Math.PI);
  const gr = g.createLinearGradient(x, y, x - dir * 90, y - 24);
  gr.addColorStop(0, `rgba(255,255,255,${(0.9 * a).toFixed(2)})`); gr.addColorStop(1, 'rgba(255,214,240,0)');
  g.strokeStyle = gr;
  g.lineWidth = 1.8;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x - dir * 90 * Math.min(1, u * 3), y - 24 * Math.min(1, u * 3)); g.stroke();
}
