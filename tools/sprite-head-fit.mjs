// File: tools/sprite-head-fit.mjs
// 頭が大きすぎる子の、頭だけを小さくする（2026-12-30。利用者の決定：大きいのを小さくするだけ。小さい子は大きくしない・体の幅は変えない・少しの差は残す）
//   なぜ：絵を描く GPT は、頭と顔の大きさの指定（src/data/faceSize.js）を守らず、背の高さをそろえても、顔の大きさが子によって 1.5 倍ちがった
//   しくみ：あごより上を k 倍にし、減った高さは、あごより下を縦にだけ伸ばして補う（2〜6%）。背の高さは変わらない。首・肩は、なだらかにつなぐ
//   node tools/sprite-head-fit.mjs            … 下の表の子で、まだ縮めていないシートを縮める（目・歩き・立ち方の場所も、書き直す）
//   node tools/sprite-head-fit.mjs --check    … 書かずに、まだのシートを言う
//   npm run sprite -- build も、シートを作ったあとに、これを呼ぶ（目の場所などを測る前に）
//   書くもの：JSON の headFit（掛けた倍率）。2 回は掛けない。表の倍率を変えたら、元の絵から build し直す
//   目の手入れ（sprite-eyes.mjs の HINT・BIND）と脚の場所（sprite-stand.mjs の GEOM）は、縮めたあとのシートの画素で書く
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { hairMaskOf } from '../src/ui/spriteLife.js';
import { HAIR, cutFrame, readSheet, sheetJson, writeEyes } from './sprite-eyes.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');

/** シート：[頭の倍率, 髪のてっぺんから、あごの先まで（正面の立ち姿の画素。縮める前）]。顔の大きさのまん中より、およそ 1 割以上大きい子だけ */
export const HEAD_FIT = {
  'gyousyoumaid.a': [0.86, 57], 'gyousyoumaid.b': [0.86, 57], 'milkMama.a': [0.87, 49], 'milkMama.b': [0.87, 48],
  'veilDancer.a': [0.9, 55], 'veilDancer.b': [0.9, 50], 'hipThief.short': [0.9, 61], 'clawFiend.a': [0.91, 47], 'clawFiend.b': [0.91, 46],
  'queenSucc.b': [0.92, 53], 'bustOnee.loose': [0.92, 49], 'wetMaid.a': [0.93, 49], 'wetMaid.b': [0.93, 59], 'kissDevil.long': [0.93, 52],
  'nekoMaid.bob': [0.93, 50], 'nekoMaid.twin': [0.93, 52], 'peachGal.short': [0.93, 50], 'sweetOnee.long': [0.94, 50], 'traineeSuccubus.semi': [0.94, 54],
  'dragonMiko.a': [0.94, 51], 'dragonMiko.b': [0.94, 51], 'bustSuccubus.short': [0.94, 50], 'sweetOnee.short': [0.95, 48], 'plumpGal.long': [0.95, 56],
  'plumpGal.twin': [0.95, 48], 'secretarySucc.b': [0.95, 52], 'queenSucc.a': [0.95, 49], 'seniorWitch.a': [0.95, 47], 'seniorWitch.b': [0.95, 48],
  'headMaid.a': [0.95, 47], 'jitoMaid.long': [0.95, 50], 'jitoMaid.short': [0.95, 50], 'latexDoll.a': [0.95, 48], 'gooGirl.bob': [0.95, 49], 'gooGirl.long': [0.95, 48]
};
const NECK = 15;       // あごの下、この行数で、頭の倍率から体の幅へ戻す
const HAIR_ROW = 5;    // 髪がこの画素より多い、いちばん上の行：髪のてっぺん
const SKULL = 26;      // 頭のまん中を探すとき、結んだ房を入れない広さ（左右）

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const cubic = (t) => { t = Math.abs(t); return t < 1 ? 1.5 * t ** 3 - 2.5 * t * t + 1 : t < 2 ? -0.5 * t ** 3 + 2.5 * t * t - 4 * t + 2 : 0; };

/** 1 コマの、髪のてっぺんの行 top と、頭のまん中の列 cx。髪が見えなければ null */
export function headAt(d, w, h, size, rule = null) {
  const m = hairMaskOf(d, w, h, rule);
  let top = 0;
  for (; top < h; top++) { let n = 0; for (let x = 0; x < w; x++) if (m[top * w + x]) n++; if (n >= HAIR_ROW) break; }
  if (top > h - size) return null;
  let cx = null;
  for (let r = 0; r < 6; r++) {
    let sum = 0, n = 0;
    for (let y = top + 2; y < top + size * 0.6; y++) for (let x = 0; x < w; x++) if (m[y * w + x] && (cx === null || Math.abs(x - cx) < SKULL)) { sum += x; n++; }
    if (!n) return null;
    cx = sum / n;
  }
  return { top, cx };
}

/** 減った頭の高さを、体で補う縦の倍率。tall：髪のてっぺんから足の裏まで */
export const bodyStretch = (tall, size, k) => (tall - k * size) / (tall - size);

/** 縮める前の点が、縮めたあとに来る場所 */
export function movePoint([x, y], { h, chin, cx, k, b }) {
  const neck = h - b * (h - chin);
  return y <= chin ? [cx + (x - cx) * k, neck - (chin - y) * k] : [x, h - b * (h - y)];
}

/** 1 コマを描き直す：chin（あごの行）より上を k 倍、下を縦に b 倍 */
export function shrinkHead(d, w, h, { chin, cx, k, b }) {
  const out = new Uint8ClampedArray(w * h * 4), neck = h - b * (h - chin);
  for (let Y = 0; Y < h; Y++) {
    const c = Y + 0.5, up = c <= neck, sy = (up ? chin - (neck - c) / k : h - (h - c) / b) - 0.5, s = up ? k : 1 + (k - 1) * smooth(1 - (c - neck) / NECK);
    const y0 = Math.floor(sy), wy = [cubic(sy - y0 + 1), cubic(sy - y0), cubic(sy - y0 - 1), cubic(sy - y0 - 2)];
    for (let X = 0; X < w; X++) {
      const sx = cx + (X - cx) / s, x0 = Math.floor(sx);
      let a = 0, r = 0, g = 0, bl = 0;
      for (let j = 0; j < 4; j++) {
        const y = y0 - 1 + j; if (y < 0 || y >= h) continue;
        for (let i = 0; i < 4; i++) {
          const x = x0 - 1 + i; if (x < 0 || x >= w) continue;
          const p = (y * w + x) * 4; if (!d[p + 3]) continue;
          const q = wy[j] * cubic(sx - x); a += q; r += d[p] * q; g += d[p + 1] * q; bl += d[p + 2] * q;
        }
      }
      if (a < 0.5) continue;
      const p = (Y * w + X) * 4; out[p] = r / a; out[p + 1] = g / a; out[p + 2] = bl / a; out[p + 3] = 255;
    }
  }
  return out;
}

/** シート 1 枚の、コマごとの縮め方（縮めない子は null・髪の見えないコマは、並びの中が null） */
export function planHead(sheet) {
  const { id, meta } = sheet, fit = HEAD_FIT[id]; if (!fit) return null;
  const [k, size] = fit, { frameW: w, frameH: h, tags } = meta, rule = HAIR[id] ?? null, at = (f) => headAt(cutFrame(sheet, f).d, w, h, size, rule);
  const b = bodyStretch(h - at(tags.walk_down.from).top, size, k);
  return Array.from({ length: meta.frameCount }, (_, f) => { const p = at(f); return p && { h, k, b, cx: p.cx, chin: p.top + size }; });
}

/** シートの頭を縮めて、書く。もう縮めてあれば何もしない。書いたら true */
export async function writeHeadFit(id, { dir = DIR, dry = false } = {}) {
  if (!HEAD_FIT[id] || !fs.existsSync(path.join(dir, `${id}.json`))) return false;
  const sheet = await readSheet(id, dir), { meta, data, W } = sheet, k = HEAD_FIT[id][0];
  if (meta.headFit === k) return false;
  if (meta.headFit) throw new Error(`${id}：もう ${meta.headFit} 倍にしてあります。表の倍率を変えたときは、元の絵から作り直してください（npm run sprite -- build ${id.split('.')[0]}）`);
  if (dry) return true;
  const { frameW: w, frameH: h } = meta;
  planHead(sheet).forEach((p, f) => {
    if (!p) return;
    const d = shrinkHead(cutFrame(sheet, f).d, w, h, p);
    for (let y = 0; y < h; y++) data.set(d.subarray(y * w * 4, (y + 1) * w * 4), (y * W + f * w) * 4);
  });
  await sharp(data, { raw: { width: W, height: h, channels: 4 } }).png({ palette: true, colours: 256, quality: 100, dither: 0 }).toFile(path.join(dir, `${id}.png`));
  const { eyes, face, hair, walkDx, ...rest } = meta;
  fs.writeFileSync(path.join(dir, `${id}.json`), sheetJson({ ...rest, headFit: k, eyes, face, hair, walkDx }));
  return true;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const dry = process.argv.includes('--check'), only = process.argv.slice(2).find((a) => !a.startsWith('--'))?.split(','), changed = [];
  const { writeWalk } = await import('./sprite-walk.mjs'), { writeStand } = await import('./sprite-stand.mjs');
  const left = [...(only ?? Object.keys(HEAD_FIT))];
  await Promise.all(Array.from({ length: 6 }, async () => { while (left.length) { const id = left.shift(); if (!(await writeHeadFit(id, { dry }))) continue; changed.push(id); if (!dry) { await writeWalk(id); await writeEyes(id); await writeStand(id); } } }));
  console.log(`頭の大きさ：${changed.length} 枚を${dry ? '縮める必要があります' : '縮めました'}${changed.length ? `：${changed.join('・')}` : ''}`);
  if (dry && changed.length) process.exitCode = 1;
}
