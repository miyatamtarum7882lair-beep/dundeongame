// File: tools/ideal-docs.mjs
// 体つきの見本の絵（docs/girls/prompts/ideal/）を、いまのゲームの絵から作る。見本の子は src/data/spriteStyle.js の IDEAL_REFS
//   node tools/ideal-docs.mjs … 作り直す（その子の絵を組み込み直したら流す。忘れると tools/test-ideal-docs.mjs が落ちる）
//   なぜ：前の見本（たくし上げのメイド・千年の狐・トレーナー）は、絵を描き直したあとも 2026-12-11 の絵のままで、3.3 頭身の体へ寄せて頼んでいた
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { IDEAL_CHART, IDEAL_REFS } from '../src/data/spriteStyle.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (f) => path.join(ROOT, f), S = 3, PAD = 16;
/** 足の裏からの高さ（ゲームの絵の画素。目で測った）：頭のてっぺん（髪。角・おだんご・飾りは入れない）・あご・くびれ・ひざ */
export const LINES = {
  hoseOnee: { top: 185, chin: 136, waist: 99, knee: 46 },
  tailMaw: { top: 184, chin: 133, waist: 99, knee: 47 },
  whiteSucc: { top: 184, chin: 137, waist: 90, knee: 43 }
};
export const headsOf = (id) => LINES[id].top / (LINES[id].top - LINES[id].chin);

/** ゲームのシートから 1 コマ（足の裏は、コマの下のふち。背の高さは全員 184 画素くらい） */
export async function frame(sheet, tag) {
  const J = JSON.parse(fs.readFileSync(at(sheet.replace(/\.png$/, '.json')), 'utf8')), cols = Math.floor((await sharp(at(sheet)).metadata()).width / J.frameW), f = J.tags[tag].from;
  return { w: J.frameW, h: J.frameH, buf: await sharp(at(sheet)).extract({ left: (f % cols) * J.frameW, top: Math.floor(f / cols) * J.frameH, width: J.frameW, height: J.frameH }).png().toBuffer() };
}
const grow = (f) => sharp(f.buf).resize(f.w * S, f.h * S, { kernel: 'nearest' }).png().toBuffer();
export const frontOf = (r) => r.front ?? 'idle';
/** 1 人分：左から 正面・横・背面（back: false の子は、背面なし） */
export async function idealImage(ref) {
  const fr = await Promise.all([frontOf(ref), 'walk_side', ...(ref.back === false ? [] : ['walk_up'])].map((t) => frame(ref.sheet, t))), W = fr.reduce((s, f) => s + f.w * S + PAD, PAD), H = Math.max(...fr.map((f) => f.h)) * S + PAD, comps = [];
  let x = PAD; for (const f of fr) { comps.push({ input: await grow(f), left: x, top: H - PAD / 2 - f.h * S }); x += f.w * S + PAD; }
  return sharp({ create: { width: W, height: H, channels: 3, background: '#ff00ff' } }).composite(comps).removeAlpha().png({ compressionLevel: 9 }).toBuffer();
}
/** 比率の図：正面の姿に、頭のてっぺん・あご・くびれ・ひざ・足の裏の線 */
async function chart() {
  const fr = await Promise.all(IDEAL_REFS.map((r) => frame(r.sheet, frontOf(r)))), cw = Math.max(...fr.map((f) => f.w)) * S + 60, H = 200 * S + 90, foot = H - 80, comps = [], svg = [];
  for (const [i, r] of IDEAL_REFS.entries()) {
    const f = fr[i], L = LINES[r.id], x0 = i * cw, left = x0 + Math.round((cw - f.w * S) / 2), pct = (v) => Math.round(v / L.top * 100);
    comps.push({ input: await grow(f), left, top: foot - f.h * S });   // シートは、コマの下のふちが足の裏
    for (const [v, col, name] of [[L.top, '#ffffff', '頭のてっぺん'], [L.chin, '#00ff88', 'あご'], [L.waist, '#66ccff', 'くびれ'], [L.knee, '#ffd000', 'ひざ'], [0, '#ffffff', '足の裏']]) svg.push(`<line x1="${x0 + 10}" x2="${x0 + cw - 10}" y1="${foot - v * S}" y2="${foot - v * S}" stroke="${col}" stroke-width="2"/><text x="${x0 + 12}" y="${foot - v * S - 6}" font-size="18" fill="${col}">${name}</text>`);
    svg.push(`<text x="${x0 + 30}" y="${H - 42}" font-size="22" fill="#fff">${r.name}</text><text x="${x0 + 30}" y="${H - 14}" font-size="18" fill="#ddd">約${headsOf(r.id).toFixed(1)}頭身・くびれ ${pct(L.waist)}%・ひざ ${pct(L.knee)}%</text>`);
  }
  const W = cw * fr.length;
  return sharp({ create: { width: W, height: H, channels: 3, background: '#2a2030' } }).composite([...comps, { input: Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" font-family="'Yu Gothic UI','Meiryo',sans-serif">${svg.join('')}</svg>`), left: 0, top: 0 }]).png({ palette: true, compressionLevel: 9 }).toBuffer();
}
async function writeAll() {
  const dir = path.dirname(at(IDEAL_CHART)); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });   // この道具だけが書くフォルダ。前の見本の絵を残さない
  await Promise.all([...IDEAL_REFS.map(async (r) => fs.writeFileSync(at(r.file), await idealImage(r))), chart().then((b) => fs.writeFileSync(at(IDEAL_CHART), b))]);
  console.log(`体つきの見本：${IDEAL_REFS.map((r) => `${r.name} ${headsOf(r.id).toFixed(1)}頭身`).join('・')}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await writeAll();
