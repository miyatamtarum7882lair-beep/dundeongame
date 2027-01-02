// File: tools/sprite-walk.mjs
// 歩きのコマの、左右のずれを測って、シートの JSON（public/assets/sprites/<ID>.json）に書く（2026-12-26。ui/spriteActor.js が、描くときに戻す）
//   node tools/sprite-walk.mjs                … 全部のシート
//   node tools/sprite-walk.mjs hero.a,mage.a  … その絵だけ
//   node tools/sprite-walk.mjs --check        … 書かずに、いまの JSON と違うものを言う
//   node tools/sprite-walk.mjs --sheet 出す先.png [ID,…] … 直す前（上）と、直したあと（下）を並べた絵（目で確かめる）
//   npm run sprite -- build も、シートを作ったあとに、これを呼ぶ
//   なぜ：コマは「床に着いている足」の真ん中でそろえてある（tools/build-sprite.mjs の calcFeetX）。片足を上げたコマは、着いているほうの足が
//     真ん中に来て、体ごと横へずれる（主人公の正面で、左右に 4〜5 px）。歩くと、体が左右に揺さぶられて見える
//   書くもの：walkDx { コマの番号: 右へ動かす画素 }（シートの画素。0 のコマは書かない）。立ち姿のコマ（歩きの 1 枚目）と、頭の場所をそろえる
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { cutFrame, fromModel, readSheet, sheetJson } from './sprite-eyes.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');
export const WALK_TAGS = ['walk_down', 'walk_up', 'walk_side', 'walk_diag_down', 'walk_diag_up'];
const HEAD = 0.34;       // 体の高さの、上からこの割合を、頭とみなす
const REACH = 0.13;      // 探す広さ（コマの幅の割合）
const KEEP = 1;          // これ以下のずれは、直さない（画素）

/** a を立ち姿として、b を右へ何画素動かすと、頭がいちばん重なるか */
export function headShift(a, b, padTop = 0) {
  const { w, h } = a;
  const y1 = Math.round(padTop + (h - padTop) * HEAD);
  const far = Math.round(w * REACH);
  let best = null;
  for (let s = -far; s <= far; s++) {
    let cost = 0, n = 0;
    for (let y = 0; y < y1; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, X = x - s, j = (y * w + X) * 4;
      const p = a.d[i + 3] > 60, q = X >= 0 && X < w && b.d[j + 3] > 60;
      if (!p && !q) continue;
      n++;
      cost += p !== q ? 1 : Math.min(1, (Math.abs(a.d[i] - b.d[j]) + Math.abs(a.d[i + 1] - b.d[j + 1]) + Math.abs(a.d[i + 2] - b.d[j + 2])) / 240);
    }
    const c = n ? cost / n : 1;
    if (!best || c < best.c - 1e-9 || (Math.abs(c - best.c) < 1e-9 && Math.abs(s) < Math.abs(best.s))) best = { s, c };
  }
  return best.s;
}

/** シート 1 枚の walkDx */
export function walkDxOf(sheet) {
  const out = {};
  for (const tag of WALK_TAGS) {
    const r = sheet.meta.tags?.[tag];
    if (!r) continue;
    const stand = cutFrame(sheet, r.from);
    for (let f = r.from + 1; f <= r.to; f++) {
      const s = headShift(stand, cutFrame(sheet, f), sheet.meta.padTop ?? 0);
      if (Math.abs(s) > KEEP) out[f] = s;
    }
  }
  return out;
}

/** 測って、JSON に書く。check：書かない。返す：変わったか */
export async function writeWalk(id, { dir = DIR, check = false } = {}) {
  const sheet = await readSheet(id, dir);
  if (fromModel(sheet.meta)) return false;
  const next = walkDxOf(sheet);
  if (JSON.stringify(sheet.meta.walkDx ?? {}) === JSON.stringify(next)) return false;
  if (!check) {
    fs.writeFileSync(path.join(dir, `${id}.json`), sheetJson({ ...sheet.meta, walkDx: next }));
  }
  return true;
}

/** 直す前と、直したあとを、重ねて並べた絵 */
async function compareSheet(file, ids) {
  const parts = [];
  let y = 0, wide = 0;
  for (const id of ids) {
    const sheet = await readSheet(id);
    const { frameW: w, frameH: h, tags } = sheet.meta;
    const dx = walkDxOf(sheet);
    let x = 0;
    for (const tag of WALK_TAGS) {
      const r = tags[tag];
      if (!r) continue;
      for (const [row, fix] of [[0, false], [1, true]]) for (let f = r.from; f <= r.to; f++) {
        const { d } = cutFrame(sheet, f);
        const at = x + (f - r.from) * w + (fix ? dx[f] ?? 0 : 0);
        parts.push({ input: Buffer.from(d.buffer), raw: { width: w, height: h, channels: 4 }, left: Math.max(0, at), top: y + row * h });
        parts.push({ input: { create: { width: 1, height: h, channels: 4, background: '#ff3060' } }, left: x + (f - r.from) * w + (w >> 1), top: y + row * h });
      }
      x += (r.to - r.from + 1) * w + 30;
    }
    wide = Math.max(wide, x); y += h * 2 + 12;
  }
  await sharp({ create: { width: wide + 40, height: y, channels: 4, background: '#8a94a8' } }).composite(parts).png().toFile(file);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const all = () => fs.readdirSync(DIR).filter((f) => f.endsWith('.json') && fs.existsSync(path.join(DIR, f.replace(/json$/, 'png')))).map((f) => f.slice(0, -5));
  if (args[0] === '--sheet') {
    await compareSheet(args[1], args[2]?.split(',') ?? ['hero.a']);
  } else {
    const check = args.includes('--check');
    const ids = args.find((a) => !a.startsWith('--'))?.split(',') ?? all();
    const changed = [];
    const left = [...ids];
    await Promise.all(Array.from({ length: 6 }, async () => { while (left.length) { const id = left.pop(); if (await writeWalk(id, { check })) changed.push(id); } }));
    console.log(`歩きのずれ：${ids.length} 枚を確認、${check ? '違う' : '書いた'} ${changed.length} 枚${check && changed.length ? `：${changed.slice(0, 20).join('・')}` : ''}`);
    if (check && changed.length) process.exitCode = 1;
  }
}
