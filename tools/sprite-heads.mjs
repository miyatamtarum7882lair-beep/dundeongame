// File: tools/sprite-heads.mjs
// コマごとの、頭の大きさのちがいを測る（2026-12-28）。頭の大きさ＝体の大きさ。しゃがんだ絵や、手・道具を高く上げた絵は、
//   立った高さまで引きのばして（縮めて）描かれてくることがあり、そのまま組むと、そのコマだけ体が大きく（小さく）なる。
//   npm run check:heads -- thiefChan,kissDevil.long          … 測るだけ（public/assets/sprites。SPRITE_OUT があれば、そこ）
//   npm run check:heads -- thiefChan --write                 … work/<ID>/<髪型>/scale.json の frames に、直しを書く（書いたら、もう一度 build）
//   正面の顔は待機（idle）の顔と、横・後ろ・斜めの頭は、その向きで立つコマの頭と重ねて、いちばん合う倍率を探す。
//   直し方：頭が BIG 倍より大きい（しゃがんで、引きのばされた）コマは、頭が立ち姿と同じになるまで縮める。
//           背が低くて頭も小さい（全体に小さく描かれた）コマは、立った高さまで広げる。顔が見えない後ろ姿は、高さだけで決める
//   「?」は、合い方が弱い数（絵を見て、frames に手で書く）。頭の上へ道具を掲げたコマも、自動では直らない
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { MOTIONS_BY_ID, SPRITE_SOURCES } from '../src/data/motions.js';
import { frameAt } from '../src/ui/spriteSheet.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.SPRITE_OUT || path.join(ROOT, 'public', 'assets', 'sprites');
const BIG = 1.07, SURE = 0.72, LOW = 0.985;
const STAND = new Set(['charm', 'cute']);   // 正面を向いて立つコマ：頭の大きさの基準（待機の絵は、頭が少し大きく描かれていることがある）
const SCALES = Array.from({ length: 43 }, (_, i) => 0.7 + i * 0.02);
// 見本にするコマと、くらべるモーション。見本は、上から順に足していき、よく合ったものを使う
const GROUPS = [
  { base: ['idle'], more: ['charm', 'cute_a', 'cute_b', 'attack_down', 'skill_signature'], tags: ['walk_down', 'hit', 'attack_down', 'charm', 'beg', 'skill_tell', 'skill_signature', 'skill_kiss', 'skill_breath', 'skill_stomp', 'skill_hip', 'bind_down', 'cute_a', 'cute_b'] },
  { base: ['walk_side'], more: [], tags: ['attack_side', 'bind_side', 'stand_side'] },
  { base: ['walk_up'], more: [], tags: ['attack_up', 'bind_up', 'stand_up'] }
];

const half = (d, W, sheetW, H, [left, top]) => {   // 半分に縮めた、赤・緑・青（透明は、暗い色）。left・top：そのコマの左上（段に分けたシートがあるので、frameAt で出す）
  const w = W >> 1, h = H >> 1, out = new Float32Array(w * h * 3), a = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0; const s = [0, 0, 0];
    for (let q = 0; q < 4; q++) { const k = ((top + y * 2 + (q >> 1)) * sheetW + left + x * 2 + (q & 1)) * 4; if (d[k + 3] > 128) { n++; for (let c = 0; c < 3; c++) s[c] += d[k + c]; } }
    a[y * w + x] = n > 1; for (let c = 0; c < 3; c++) out[(y * w + x) * 3 + c] = n ? s[c] / n : -40;
  }
  return { w, h, out, a };
};
/** 見本：コマの頭（正面は、目のまわりと前髪。目の場所が無ければ、上から 34%）の点の並び */
function headOf(f, eyes) {
  let x0 = f.w, x1 = 0, y0 = f.h, bot = 0;
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.a[y * f.w + x]) { y0 = Math.min(y0, y); bot = Math.max(bot, y); }
  let y1 = y0 + Math.round((bot - y0) * 0.34);
  if (eyes?.length === 2) {
    const [l, r] = [...eyes].sort((p, q) => p[0] - q[0]).map((b) => b.map((v) => v / 2)), gap = (r[0] + r[2] - l[0] - l[2]) / 2, cy = (l[1] + l[3] + r[1] + r[3]) / 4;
    x0 = Math.round(l[0] - gap * 0.35); x1 = Math.round(r[2] + gap * 0.35); y0 = Math.round(cy - gap * 1.35); y1 = Math.round(cy + gap * 0.75);
  } else for (let y = y0; y < y1; y++) for (let x = 0; x < f.w; x++) if (f.a[y * f.w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, pts = [];
  for (let y = Math.max(0, y0); y < Math.min(f.h, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(f.w - 1, x1); x++) pts.push([x - cx, y - cy, (y * f.w + x) * 3]);
  const step = Math.max(1, Math.round(pts.length / 420));
  return { f, pts: pts.filter((_, i) => i % step === 0), cx, cy };
}
function match(t, f) {   // いちばん合う倍率と、合い方（−1〜1）
  const score = (s, ox, oy, pts = t.pts) => {
    let a = 0, b = 0, aa = 0, bb = 0, ab = 0;
    for (const [px, py, k] of pts) {
      const x = Math.round(ox + px * s), y = Math.round(oy + py * s), i = x < 0 || y < 0 || x >= f.w || y >= f.h ? -1 : (y * f.w + x) * 3;
      for (let c = 0; c < 3; c++) { const p = t.f.out[k + c], q = i < 0 ? -40 : f.out[i + c]; a += p; b += q; aa += p * p; bb += q * q; ab += p * q; }
    }
    const n = pts.length * 3; return (ab - (a * b) / n) / Math.sqrt((aa - (a * a) / n) * (bb - (b * b) / n) + 1e-6);
  };
  const few = t.pts.filter((_, i) => i % 3 === 0);
  let best = [-2, 1, 0, 0];
  for (const s of SCALES) { if (Math.round((s - 0.7) * 50) % 2) continue; for (let oy = t.cy * 0.6; oy < f.h * 0.72; oy += 2) for (let ox = f.w * 0.24; ox < f.w * 0.76; ox += 2) { const c = score(s, ox, oy, few); if (c > best[0]) best = [c, s, ox, oy]; } }
  best[0] = -2;
  const [, s0, x0, y0] = best;
  for (const s of SCALES) if (Math.abs(s - s0) < 0.05) for (let oy = y0 - 3; oy <= y0 + 3; oy++) for (let ox = x0 - 3; ox <= x0 + 3; ox++) { const c = score(s, ox, oy); if (c > best[0]) best = [c, s, ox, oy]; }
  return { fit: best[0], scale: best[1] };
}
/** 1 枚のシートの結果：[{ mid, k 描いたコマの番号（0 から）, scale 頭の大きさ, fit 合い方, tall 高さ（待機に対して）, fix 直す倍率（直さないときは 1）, sure }] */
export async function measureHeads(name, dir = DIR) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8')), { data, info } = await sharp(path.join(dir, `${name}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const memo = new Map(), at = (i) => { if (!memo.has(i)) memo.set(i, half(data, j.frameW, info.width, j.frameH, frameAt({ meta: j }, i))); return memo.get(i); };
  const rows = [], tallOf = (i) => { const f = at(i); let a = -1, b = 0; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.a[y * f.w + x]) { if (a < 0) a = y; b = y; } return b - a + 1; }, idleTall = tallOf(j.tags.idle.from);
  for (const [gi, g] of GROUPS.entries()) {
    if (!j.tags[g.base[0]]) continue;
    const i0 = j.tags[g.base[0]].from, tpl = [{ t: headOf(at(i0), g.base[0] === 'idle' ? j.eyes?.[i0] : null), k: 1 }];
    const best = (i) => tpl.map(({ t, k }) => { const m = match(t, at(i)); return { fit: m.fit, scale: m.scale * k }; }).reduce((p, q) => (q.fit > p.fit ? q : p));
    for (const tag of g.more) { const v = j.tags[tag]; if (!v || tpl.length > 2) continue; const eyes = j.eyes?.[v.from], m = best(v.from); if (m.fit > SURE) tpl.push({ t: headOf(at(v.from), eyes), k: m.scale }); }
    for (const tag of g.tags) {
      const v = j.tags[tag]; if (!v) continue;
      const split = Object.values(MOTIONS_BY_ID).find((m) => m.split?.includes(tag)), layout = split ? ['d1'] : MOTIONS_BY_ID[tag]?.layout ?? [];
      layout.forEach((token, i) => { const d = token.match(/^d(\d+)$/); if (!d || v.from + i > v.to) return; if (tag === 'walk_down') return; rows.push({ g: gi, mid: split?.id ?? tag, k: split ? split.split.indexOf(tag) : d[1] - 1, ...best(v.from + i), tall: tallOf(v.from + i) / idleTall }); });
    }
  }
  const mid = rows.filter((r) => r.g === 0 && STAND.has(r.mid) && r.fit >= SURE).map((r) => r.scale).sort((a, b) => a - b), base = mid.length ? mid[mid.length >> 1] : 1;
  for (const r of rows) {
    const q = r.scale / (r.g === 0 ? base : 1); r.sure = r.g === 2 || r.fit >= SURE; r.fix = 1;
    if (r.mid === 'stand_dirs' || STAND.has(r.mid)) continue;
    if (r.g === 2) { if (r.tall < LOW && r.tall > 0.8) r.fix = 1 / r.tall; } else if (q > BIG) r.fix = 1 / q; else if (q < 0.97 && r.tall < LOW) r.fix = Math.min(1 / q, 1 / r.tall);
  }
  for (const r of rows) { const o = rows.find((x) => x !== r && x.mid === r.mid && x.fix !== r.fix && Math.abs(x.fix - r.fix) < 0.06 && x.sure && r.sure); if (o) r.fix = o.fix = (r.fix + o.fix) / 2; }   // 続けて出る 2 コマは、同じ倍率に
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), write = args.includes('--write'), want = args.find((a) => !a.startsWith('-'))?.split(',') ?? [];
  const names = fs.readdirSync(DIR).filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5)).filter((n) => want.some((w) => n === w || n.startsWith(`${w}.`)));
  if (!names.length) { console.log('使い方：npm run check:heads -- <ID か ID.髪型>,… [--write]'); process.exit(1); }
  for (const name of names) {
    const rows = await measureHeads(name), off = rows.filter((r) => Math.abs(r.fix - 1) > 0.015);
    console.log(`${name}　${off.length ? off.map((r) => `${r.mid} ${r.k + 1}：${Math.round(r.fix * 100)}% に${r.sure ? '' : '?'}`).join('　') : 'そろっています'}`);
    if (!write) continue;
    const [id, style] = name.split('.'), file = path.join(ROOT, 'work', SPRITE_SOURCES[id] ?? id, style ?? '', 'scale.json');
    const cfg = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}, frames = cfg.frames ?? {};
    for (const r of off) if (r.sure) { const list = frames[r.mid] ?? Array(MOTIONS_BY_ID[r.mid].draw).fill(1); list[r.k] = Number(((list[r.k] ?? 1) * r.fix).toFixed(3)); frames[r.mid] = list; }
    if (Object.keys(frames).length) { fs.writeFileSync(file, `${JSON.stringify({ ...cfg, frames }, null, 1)}\n`); console.log(`  書きました：${path.relative(ROOT, file)}（「?」の付いたコマは、書いていません）`); }
  }
}
