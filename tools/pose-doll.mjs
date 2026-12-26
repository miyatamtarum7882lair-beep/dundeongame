// File: tools/pose-doll.mjs
// ポーズの見本の人形（2026-12-26）：主人公と同じ比率の、立体の人形を 1 つだけ作り、向き（回す角度）とポーズを変えて描く。
//   絵を頼むとき、文だけだと、斜めの向き・右足と左足が、コマごとに食い違う。人形の絵を添えて、「この形を、この人の絵に置きかえる」と頼む（tools/walk8-docs.mjs）
//   正面・真横・背面へ回すと、いまの主人公のドット絵と重なる（--check で、並べた絵を書く）。比率を直すときは、BODY と POSES だけを直す
//   node tools/pose-doll.mjs --check 出す先.png
//   長さの単位は、ゲームのドット（立ち姿の高さが 92）。体の座標：r 右手のほう・u 上・f 前
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { cutFrame, readSheet } from './sprite-eyes.mjs';

export const TALL = 92;
const PITCH = 10;        // 見下ろす角度（度）。前に出した足が少し下、後ろの足が少し上に来る（いまの正面・背面の歩きと同じくらい）
const COLOR = {
  skin: [255, 224, 208], hair: [150, 96, 58], eye: [40, 30, 34], neck: [240, 190, 170],
  chest: [214, 214, 220], hips: [160, 160, 172],
  armR: [255, 150, 40], legR: [232, 96, 24],   // 右の手足＝だいだい
  armL: [90, 170, 255], legL: [40, 104, 224]   // 左の手足＝青
};
const LINE = [34, 28, 40];

// ---- 体の比率（主人公の絵 hero.a から測った） ----
const BODY = { hip: 33, hipR: 5.5, shoulder: 55, shoulderR: 12.5, upperArm: 12.5, lowerArm: 12, thigh: 15.5, shin: 14.5 };

const rad = (d) => (d * Math.PI) / 180;
/** 腕・脚：付け根から、前後の角度（度。＋が前）で 2 本つなぐ */
function limb(from, len1, a1, len2, a2, out = 0) {
  const step = (p, len, a, o) => ({ r: p.r + o, u: p.u - len * Math.cos(rad(a)), f: p.f + len * Math.sin(rad(a)) });
  const mid = step(from, len1, a1, out);
  return [from, mid, step(mid, len2, a2, out * 0.4)];
}

// 立ち姿・右足が前・左足が前。角度は [もも, すね, 足首の上がり]・腕は [二の腕, ひじから先]
const FRONT = [27, 6, 8], BACK = [-20, -52, -50], ARM_F = [30, 78], ARM_B = [-34, -6];
export const POSES = {
  stand: { legR: [0, 0, 0], legL: [0, 0, 0], armR: [0, 4], armL: [0, 4], lean: 0 },
  right: { legR: FRONT, legL: BACK, armR: ARM_B, armL: ARM_F, lean: 2 },
  left: { legR: BACK, legL: FRONT, armR: ARM_F, armL: ARM_B, lean: 2 }
};

/** 人形を、楕円の球の集まりにする：{ c: {r,u,f}, s: [幅, 高さ, 奥行き], part } */
function blobs(pose) {
  const P = POSES[pose], out = [];
  const add = (c, s, part) => out.push({ c, s: Array.isArray(s) ? s : [s, s, s], part });
  const rod = (a, b, ra, rb, part, n = 14) => { for (let i = 0; i <= n; i++) { const t = i / n; add({ r: a.r + (b.r - a.r) * t, u: a.u + (b.u - a.u) * t, f: a.f + (b.f - a.f) * t }, ra + (rb - ra) * t, part); } };
  const lean = (u) => Math.sin(rad(P.lean)) * Math.max(0, u - BODY.hip);
  // 脚：もも・すね・足（かかと → つま先）
  for (const [k, side] of [['legR', 1], ['legL', -1]]) {
    const [a, b, toe] = P[k];
    const [h, knee, ankle] = limb({ r: side * BODY.hipR, u: BODY.hip, f: 0 }, BODY.thigh, a, BODY.shin, b);
    rod(h, knee, 6.6, 6, k); rod(knee, ankle, 6, 5.2, k);
    const t = rad(toe);
    const at = (len, down) => ({ r: ankle.r + side * 0.6, u: ankle.u + len * Math.sin(t) - down * Math.cos(t), f: ankle.f + len * Math.cos(t) + down * Math.sin(t) });
    rod(at(-1.5, 0), at(8.5, 0.6), 5.2, 4.4, k);
  }
  // 胴：腰から肩まで
  for (let u = 28.5; u <= 37; u += 0.25) add({ r: 0, u, f: 0 }, [12.6, 2.6, 8.6], 'hips');   // 上着のすそ（ももの付け根にかぶさる）
  for (let u = 31; u <= 53; u += 0.25) { const k = (u - 31) / 22; add({ r: 0, u, f: lean(u) }, [11.6 - Math.sin(k * Math.PI) * 1.2, 5, 7.6], u < 38 ? 'hips' : 'chest'); }
  // 腕
  for (const [k, side] of [['armR', 1], ['armL', -1]]) {
    const [a, b] = P[k];
    const [s, elbow, hand] = limb({ r: side * BODY.shoulderR, u: BODY.shoulder - 2, f: lean(56) }, BODY.upperArm, a, BODY.lowerArm, b, side * 2.2);
    rod(s, elbow, 5, 4.8, k); rod(elbow, hand, 4.8, 3.8, k);
    add(hand, 4.6, 'skin');
  }
  // 首・頭・耳
  add({ r: 0, u: 60, f: lean(60) }, [5, 5, 5], 'neck');
  add({ r: 0, u: 75, f: lean(75) - 1.5 }, [16, 15.4, 16.6], 'head');
  for (const side of [1, -1]) add({ r: side * 14.8, u: 71, f: lean(71) - 1.5 }, [2.4, 3.6, 2.8], 'skin');
  return out;
}

/** 頭の表面の色：前の下のほうが顔、ほかは髪。目は 2 つ（どちらを向いているかが、ひと目で分かるように） */
function headColor(r, u, f) {
  for (const s of [1, -1]) if (((r - s * 0.33) / 0.13) ** 2 + ((u + 0.24) / 0.2) ** 2 < 1 && f > 0) return 'eye';
  return f > 0.12 && u < 0.12 && Math.abs(r) < 0.9 ? 'skin' : 'hair';
}

/**
 * 人形を描く：yaw 0 正面・45 右下・90 右・135 右上・180 背面。px 1 ドットの画素数
 * @returns {{ data: Buffer, w: number, h: number, feet: number, mid: number }} feet：いちばん下の画素の行・mid：腰の真ん中の列
 */
export function drawDoll(pose, yaw, px) {
  const W = Math.ceil(84 * px), H = Math.ceil(116 * px), mid = W >> 1, base = Math.round(102 * px);
  const depth = new Float32Array(W * H).fill(-1e9), part = new Array(W * H), shade = new Float32Array(W * H);
  const sy = Math.sin(rad(yaw)), cy = Math.cos(rad(yaw)), sp = Math.sin(rad(PITCH)), cp = Math.cos(rad(PITCH));
  // 体の座標 → 画面（右・上・手前）
  const axis = { r: [-cy, 0, sy], u: [0, 1, 0], f: [sy, 0, cy] };
  const cam = ([x, y, z]) => [x, y * cp - z * sp, z * cp + y * sp];
  const R = cam(axis.r), U = cam(axis.u), F = cam(axis.f);
  const light = [-0.5, 0.68, 0.54];
  for (const b of blobs(pose)) {
    const C = [0, 1, 2].map((i) => b.c.r * R[i] + b.c.u * U[i] + b.c.f * F[i]);
    const inv = b.s.map((s) => 1 / (s * s));
    const reach = Math.max(...b.s);
    // 楕円の球 q(x,y,z) = 1 を、z について解く
    const M = (i, j) => R[i] * R[j] * inv[0] + U[i] * U[j] * inv[1] + F[i] * F[j] * inv[2];
    const a = M(2, 2), m02 = M(0, 2), m12 = M(1, 2), m00 = M(0, 0), m01 = M(0, 1), m11 = M(1, 1);
    for (let Y = Math.max(0, Math.floor(base - (C[1] + reach) * px)); Y <= Math.min(H - 1, Math.ceil(base - (C[1] - reach) * px)); Y++) {
      for (let X = Math.max(0, Math.floor(mid + (C[0] - reach) * px)); X <= Math.min(W - 1, Math.ceil(mid + (C[0] + reach) * px)); X++) {
        const x = (X + 0.5 - mid) / px - C[0], y = (base - Y - 0.5) / px - C[1];
        const B = x * m02 + y * m12, D = B * B - a * (m00 * x * x + 2 * m01 * x * y + m11 * y * y - 1);
        if (D <= 0) continue;
        const z = (-B + Math.sqrt(D)) / a, i = Y * W + X;
        if (C[2] + z <= depth[i]) continue;
        depth[i] = C[2] + z;
        const local = [R, U, F].map((A) => x * A[0] + y * A[1] + z * A[2]);   // 体の座標での場所
        const n = [0, 1, 2].map((k) => local[0] * inv[0] * R[k] + local[1] * inv[1] * U[k] + local[2] * inv[2] * F[k]);
        const len = Math.hypot(...n);
        shade[i] = (n[0] * light[0] + n[1] * light[1] + n[2] * light[2]) / len;
        part[i] = b.part === 'head' ? headColor(local[0] / b.s[0], local[1] / b.s[1], local[2] / b.s[2]) : b.part;
      }
    }
  }
  const data = Buffer.alloc(W * H * 4), limbOf = (p) => p?.slice(3), plain = (p) => p === 'eye' || p === 'skin' || p === 'neck';   // plain：となりの部品との境に、線を引かない
  let feet = 0;
  const line = Math.max(1, Math.round(px * 0.3));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!part[i]) continue;
    feet = Math.max(feet, y);
    let edge = false;
    for (const [dx, dy] of [[line, 0], [-line, 0], [0, line], [0, -line]]) {
      const X = x + dx, Y = y + dy, j = Y * W + X;
      if (X < 0 || Y < 0 || X >= W || Y >= H || !part[j]) { edge = true; break; }
      if (depth[i] - depth[j] > 3.2) { edge = true; break; }
      if (part[i] !== part[j] && !plain(part[i]) && !plain(part[j]) && limbOf(part[i]) !== limbOf(part[j]) && depth[i] >= depth[j]) { edge = true; break; }
    }
    const k = shade[i] > 0.45 ? 1 : shade[i] > -0.05 ? 0.89 : 0.76;
    const c = edge ? LINE : COLOR[part[i]].map((v) => Math.round(v * (part[i] === 'eye' ? 1 : k)));
    data.set([c[0], c[1], c[2], 255], i * 4);
  }
  return { data, w: W, h: H, feet, mid };
}

/** いまの主人公の絵と、同じ向きの人形を、上下に並べる（比率の確かめ） */
async function check(file) {
  const sheet = await readSheet('hero.a');
  const { frameW: w, frameH: h, tags, walkDx = {} } = sheet.meta;
  const px = 4, k = px * 92 / 184;
  const rows = [[0, 'stand', tags.idle.from], [0, 'left', tags.walk_down.from + 1], [90, 'stand', tags.walk_side.from], [90, 'right', tags.walk_side.from + 1], [90, 'left', tags.walk_side.from + 3], [180, 'stand', tags.walk_up.from], [180, 'left', tags.walk_up.from + 1]];
  const cell = Math.round(w * k), H = Math.round(104 * px), parts = [];
  for (const [i, [yaw, pose, f]] of rows.entries()) {
    const { d } = cutFrame(sheet, f);
    const real = await sharp(Buffer.from(d.buffer), { raw: { width: w, height: h, channels: 4 } }).resize(cell, Math.round(h * k), { kernel: 'nearest' }).png().toBuffer();
    const doll = drawDoll(pose, yaw, px);
    const img = async (alpha) => sharp(alpha === 1 ? doll.data : Buffer.from(doll.data.map((v, n) => (n % 4 === 3 ? Math.round(v * alpha) : v))), { raw: { width: doll.w, height: doll.h, channels: 4 } }).extract({ left: (doll.w - cell) >> 1, top: 0, width: cell, height: doll.feet + 1 }).png().toBuffer();
    const dx = Math.round((walkDx[f] ?? 0) * k), x = i * (cell + 24) + 24;
    parts.push({ input: real, left: x + dx, top: H - Math.round(h * k) });
    parts.push({ input: await img(1), left: x, top: H * 2 - doll.feet - 1 });
    parts.push({ input: real, left: x + dx, top: H * 3 - Math.round(h * k) }, { input: await img(0.6), left: x, top: H * 3 - doll.feet - 1 });
  }
  await sharp({ create: { width: rows.length * (cell + 24) + 48, height: H * 3 + 10, channels: 4, background: '#8a94a8' } }).composite(parts).png().toFile(file);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv[2] === '--check') await check(process.argv[3]);
