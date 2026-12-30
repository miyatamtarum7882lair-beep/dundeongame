// File: src/ui/lagoon/splash.js
// 水ぎわの動き（2026-12-31）：滝の足もとの泡と輪・岸に寄せては返す細い波・睡蓮の葉に乗ったときの輪・水に映る満月
//   どれも、見えている水のマスを 1 つの形にまとめて、数回塗るだけ（マスごとに絵を貼らない）
//   蜜室と岸の花・技の印より先に描くので、いつも、その下になる（ui/view/floorLayer.js の順）
import { DECO } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { art } from '../dungeonRealism.js';
import { gpuCache } from '../gpuReset.js';
import { fade } from '../relief/paintKit.js';
import { stepRow } from '../landProfile.js';
import { bankOf, decoOf, waterOf } from './where.js';

/** 輪が広がって消えるまで・波が 1 回寄せて返すまで・葉の輪（秒）、波のゆれ（px） */
const RING = 3.6, WAVE = 4.2, PAD = 2.8, SWELL = 2.6;
/** 地図の外へ、水の動きを続ける幅（マス） */
export const PAST = 16;
const BANK = 17;   // 奥の岸の、見える面の高さ（shore.js の BANK と同じ）

/** 泡の帯：横に 2 マス・縦に 1 マスでくり返す（下の半分は、透明） */
const foam = (T) => art(`lagoon:foam:${T}`, T * 2, T, (g) => {
  const W = T * 2;
  fade(g, 0, 0, W, 15, 'rgba(240,246,255,0.62)', 'rgba(226,236,255,0)');
  for (let i = 0; i < 74; i++) {
    const t = hash(i, 1, 721) ** 1.7, x = hash(i, 2, 721) * W, r = 1.6 + 4.4 * hash(i, 3, 721) * (1 - 0.5 * t);
    g.fillStyle = i % 6 ? `rgba(248,251,255,${(0.62 * (1 - t) + 0.08).toFixed(2)})` : `rgba(255,222,238,${(0.6 * (1 - t) + 0.08).toFixed(2)})`;
    for (const o of [-W, 0, W]) { g.beginPath(); g.ellipse(x + o, 2 + t * 30, r * 1.5, r * 0.62, 0, 0, Math.PI * 2); g.fill(); }
  }
});
const pats = gpuCache(new Map());
const pattern = (g, id, src) => { let p = pats.get(id); if (!p) pats.set(id, p = g.createPattern(src, 'repeat')); return p; };

/** 滝の足もと：石段の行のすぐ下の、水のマス */
export function fallFoot(g, map, cells, T, time) {
  const feet = [];
  for (let k = 0; k < cells.length; k += 2) if (stepRow(map, cells[k + 1] - 1) && !stepRow(map, cells[k + 1]) && waterOf(map, cells[k], cells[k + 1]) && waterOf(map, cells[k], cells[k + 1] - 1)) feet.push(cells[k], cells[k + 1]);
  if (!feet.length) return;
  for (let k = 0, n = feet.length; k < n; k += 2) {   // 地図のふちの滝は、外へも続く（水面のさざ波と同じ幅）
    const x = feet[k], way = x === 0 ? -1 : x === map.w - 1 ? 1 : 0;
    for (let i = 1; way && i <= PAST; i++) feet.push(x + way * i, feet[k + 1]);
  }
  g.save();
  g.beginPath();
  for (let k = 0; k < feet.length; k += 2) g.rect(feet[k] * T, feet[k + 1] * T, T, T);
  const p = pattern(g, 'foam', foam(T));
  for (const [a, vx] of [[0.78, 7], [0.42, -5]]) {   // 2 枚を、ちがう向きへゆっくり
    p.setTransform(new DOMMatrix([1, 0, 0, 1, Math.round(vx * time + (vx < 0 ? T * 0.8 : 0)) % (T * 2), 0]));
    g.globalAlpha = a; g.fillStyle = p; g.fill();
  }
  g.clip();
  g.lineWidth = 1.5;
  for (let b = 0; b < 4; b++) {   // 輪：うすさを 4 段に分けて、まとめて 1 本ずつ
    g.globalAlpha = 0.5 * (1 - b / 4);
    g.strokeStyle = '#e6efff';
    g.beginPath();
    for (let k = 0; k < feet.length; k += 2) {
      const x = feet[k], y = feet[k + 1], u = (time / RING + hash(x, y, 722)) % 1;
      if (Math.floor(u * 4) !== b) continue;
      const cx = (x + 0.2 + 0.6 * hash(x, y, 723)) * T, cy = y * T + 12 + 22 * u, r = 5 + 22 * u;
      g.moveTo(cx + r, cy); g.ellipse(cx, cy, r, r * 0.42, 0, 0, Math.PI * 2);
    }
    g.stroke();
  }
  g.restore();
}

/** 岸に寄せる波：石積みと舟の横腹から、数 px 先を、寄せては返す。となりのマスと、線がつながる */
export function shoreWaves(g, map, cells, T, time) {
  const w = (Math.PI * 2) / WAVE, d = (a) => 5 + SWELL * Math.sin(time * w + a * 0.9) + 0.9 * Math.sin(time * w * 0.47 + a * 2.3), hard = (x, y) => { const k = bankOf(map, x, y); return k === 1 || k === 2; };
  g.save();
  for (const [far, a, lw] of [[0, 0.44, 1.5], [7, 0.17, 1.2]]) {
    g.beginPath();
    for (let k = 0; k < cells.length; k += 2) {
      const x = cells[k], y = cells[k + 1];
      if (stepRow(map, y) || !waterOf(map, x, y)) continue;
      const X = x * T, Y = y * T, a0 = d(x) + far, a1 = d(x + 1) + far, b0 = d(y + 0.4) + far, b1 = d(y + 1.4) + far;
      if (hard(x, y - 1) && !stepRow(map, y - 1)) { g.moveTo(X, Y + BANK + a0); g.quadraticCurveTo(X + T / 2, Y + BANK + (a0 + a1) / 2 + 1.6, X + T, Y + BANK + a1); }
      if (hard(x, y + 1)) { g.moveTo(X, Y + T - 6 - a0); g.quadraticCurveTo(X + T / 2, Y + T - 7.4 - (a0 + a1) / 2, X + T, Y + T - 6 - a1); }
      if (hard(x - 1, y)) { g.moveTo(X + 6 + b0, Y); g.quadraticCurveTo(X + 7.4 + (b0 + b1) / 2, Y + T / 2, X + 6 + b1, Y + T); }
      if (hard(x + 1, y)) { g.moveTo(X + T - 6 - b0, Y); g.quadraticCurveTo(X + T - 7.4 - (b0 + b1) / 2, Y + T / 2, X + T - 6 - b1, Y + T); }
    }
    g.strokeStyle = `rgba(228,238,255,${a})`; g.lineWidth = lw;
    g.stroke();
  }
  g.restore();
}

const onPad = new WeakMap();   // map → { pad, at }：いま乗っている葉と、乗った時刻
/** 葉に乗ると、葉のまわりに輪が 2 つ広がる（g は、水のマスで切り抜いてある） */
export function padRings(g, map, T, time, hero) {
  const pads = map.district?.pads;
  if (!pads || !hero) return;
  const hx = Math.round(hero.x), hy = Math.round(hero.y);
  let s = onPad.get(map);
  if (!s) onPad.set(map, s = { pad: null, at: -99 });
  const pad = decoOf(map, hx, hy) === DECO.LILYPAD ? pads.find((p) => Math.hypot(p.x - hx, p.y - hy) <= p.r + 0.4) ?? null : null;
  if (pad !== s.pad) { if (pad) s.at = time; s.pad = pad; }
  if (!s.pad) return;
  for (const lag of [0, 0.5]) {
    const u = (time - s.at - lag) / PAD;
    if (u <= 0 || u >= 1) continue;
    const R = (s.pad.r + 0.62) * T + 4 + 34 * u;
    g.strokeStyle = `rgba(230,240,255,${(0.6 * (1 - u)).toFixed(2)})`; g.lineWidth = 2.4 - 1.2 * u;
    g.beginPath(); g.ellipse((s.pad.x + 0.5) * T, (s.pad.y + 0.5) * T, R, R * 0.96, 0, 0, Math.PI * 2); g.stroke();
  }
}

const MOON = 132, TALL = 2.3;   // 絵の大きさ（px）・床の遠近でつぶれる分の、縦ののばし
/** 満月の絵（まわりに、うすい光） */
const moon = () => art('lagoon:moon', MOON, MOON, (g) => {
  const c = MOON / 2, q = g.createRadialGradient(c, c, 24, c, c, c);
  q.addColorStop(0, 'rgba(255,232,244,0.5)'); q.addColorStop(0.5, 'rgba(226,206,255,0.16)'); q.addColorStop(1, 'rgba(210,200,255,0)');
  g.fillStyle = q; g.fillRect(0, 0, MOON, MOON);
  g.fillStyle = 'rgba(255,250,244,0.95)'; g.beginPath(); g.arc(c, c, 33, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(222,204,236,0.55)'; for (const [x, y, r] of [[-10, -8, 8], [9, 4, 10], [-6, 14, 5], [14, -14, 4]]) { g.beginPath(); g.arc(c + x, c + y, r, 0, Math.PI * 2); g.fill(); }
});
/**
 * 水に映る満月（月の水殿）：見る人といっしょに動くので、水のある所へ来ると、池に月が浮かぶ。横に細かく切って、さざ波でゆらす
 *   y：映る所（ワールドの px）・at(y)：その行の [空の月の真下の x, 幅の倍率]。行ごとに決めるので、遠近で、かたむいたり先細りになったりしない
 */
export function moonOnWater(g, y, at, time, k = 0.5) {
  const im = moon(), n = 11, h = MOON / n;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = k;
  for (let i = 0; i < n; i++) {
    const top = y + (i * h - MOON / 2) * TALL, [x, s] = at(top + (h * TALL) / 2), w = MOON * s;
    g.drawImage(im, 0, i * h, MOON, h, x - w / 2 + (1.2 + 0.32 * i) * Math.sin(time * 1.1 + i * 0.9), top, w, h * TALL - 1.6);
  }
  g.restore();
}
