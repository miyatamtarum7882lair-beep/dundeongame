// File: tools/sprite-legs.mjs
// 届いた絵の、横向きの脚の太さを測る（2026-12-28。決まりは src/data/legSize.js）。書きかえない。
//   npm run check:legs                 … 描き直した絵（work/redraw/）の全員
//   npm run check:legs -- thiefChan,…  … その子だけ（work/redraw/ に無ければ work/）
//   正面・背面で両足をそろえて立つコマの脚 1 本と、横向きに立つコマの脚を、身長 227 の画素数で比べる。太いコマがあれば、終了コード 1
//   スカートのすそ・しっぽが脚にかかる絵は、その幅も入る（数字が急に大きい行は、絵を見て決める）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { SOURCE_FRAME } from '../src/data/characterDesigns.js';
import { LEG_EXTRA, LEG_ROWS } from '../src/data/legSize.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), BODY = 227;
const FRONT = [['idle', 0], ['walk_up', 0], ['stand_dirs', 3]];                                  // 両足をそろえて、正面か背面を向くコマ
const SIDE = [['walk_side', 0], ['stand_dirs', 1], ['bind_side', 0], ['bind_side', 1]];         // 横を向いて立つコマ
const HAIR_G = 40;   // 髪（キーの緑）：緑が、赤と青より、これだけ強い

/** 1 コマの、脚の幅（LEG_ROWS の行ごと。body：その絵の身長）。体が無ければ null */
export function legWidths(rgba, w, h, body = BODY) {
  const solid = (i) => rgba[i + 3] > 128 && !(rgba[i] > 200 && rgba[i + 1] < 60 && rgba[i + 2] > 200);
  const hair = (i) => rgba[i + 1] - Math.max(rgba[i], rgba[i + 2]) > HAIR_G;
  let bot = -1; for (let y = h - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < w; x++) if (solid((y * w + x) * 4)) { bot = y; break; }
  if (bot < 0) return null;
  return LEG_ROWS.map(([, k]) => {   // 前後 1 行ずつも測って、まん中の値
    const n = [-1, 0, 1].map((o) => { const y = Math.round(bot + 1 - body * k) + o; let c = 0; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (solid(i) && !hair(i)) c++; } return c; });
    return n.sort((a, b) => a - b)[1];
  });
}
async function frame(dir, [mid, f]) {
  const one = path.join(dir, `${mid}_${f + 1}.png`), all = path.join(dir, `${mid}.png`), file = fs.existsSync(one) ? one : all;
  if (!fs.existsSync(file)) return null;
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), { w, h } = SOURCE_FRAME, x0 = file === one ? 0 : f * w;
  if (info.height !== h || info.width < x0 + w) return null;   // 前の大きさの絵
  const out = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) data.copy(out, y * w * 4, (y * info.width + x0) * 4, (y * info.width + x0 + w) * 4);
  return legWidths(out, w, h);
}
/** 1 つの髪型の結果：{ one 正面の脚 1 本, sides: [{ name, widths, over 太い行 }] }。比べる絵が無ければ null */
export async function measureLegs(dir) {
  const fronts = (await Promise.all(FRONT.map((x) => frame(dir, x)))).filter(Boolean);
  if (!fronts.length) return null;
  const one = LEG_ROWS.map((_, i) => { const a = fronts.map((f) => f[i] / 2).sort((x, y) => x - y); return a[(a.length - 1) >> 1]; });
  const sides = [];
  for (const x of SIDE) { const widths = await frame(dir, x); if (widths) sides.push({ name: `${x[0]} ${x[1] + 1}コマ目`, widths, over: widths.map((v, i) => v > Math.max(one[i] + LEG_EXTRA, LEG_ROWS[i][2]) + 0.5) }); }
  return { one, sides };
}
const dirsOf = (base) => (fs.existsSync(base) ? [base, ...fs.readdirSync(base, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(base, e.name))].filter((d) => fs.existsSync(path.join(d, 'idle.png'))) : []);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const redraw = path.join(ROOT, 'work', 'redraw'), ids = process.argv[2]?.split(',') ?? (fs.existsSync(redraw) ? fs.readdirSync(redraw) : []);
  console.log(`横向きの脚の太さ（身長 ${BODY} の画素数。左から ${LEG_ROWS.map(([n]) => n).join('・')}。*＝太い）`);
  let bad = 0, none = 0;
  for (const id of ids) {
    const dirs = dirsOf(path.join(redraw, id)); if (!dirs.length) dirs.push(...dirsOf(path.join(ROOT, 'work', id)));
    for (const dir of dirs) {
      const r = await measureLegs(dir), name = path.relative(path.join(ROOT, 'work'), dir).replaceAll('\\', '/');
      if (!r?.sides.length) { none++; continue; }
      console.log(`${name}　正面の脚1本 ${r.one.map((v) => v.toFixed(0)).join(' ')}`);
      for (const s of r.sides) { if (s.over.some(Boolean)) bad++; console.log(`  ${s.name}　${s.widths.map((v, i) => `${v}${s.over[i] ? '*' : ''}`).join(' ')}`); }
    }
  }
  console.log(`太いコマ ${bad} 個${none ? `・横向きの絵がまだ無い髪型 ${none} 個` : ''}`);
  if (bad) process.exitCode = 1;
}
