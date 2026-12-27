// File: src/ui/relief/trimArt.js
// 高台のふち石と、段の絵（2026-12-27）。どれも、左右のはしがとなりのマスとつながる
//   ふち石の上の面（copeTop）：下のはしが外がわ。前の面（copeFront）：上から見て、いちばん手前に出る面
//   段の踏み面（treadArt）：上のはしが、奥（高い側）。蹴上げ（riserArt）
import { tileHash } from '../mapRealism.js';
import { box, bevel, fade, wrap, grain } from './paintKit.js';

/** ふち石の上の面（幅 T・奥行き D） */
export function paintCopeTop(g, T, D, C) {
  if (C.grass) { grassTop(g, T, D, C); return; }
  box(g, C.top, 0, 0, T, D);
  grain(g, T, D, 18, 3);
  fade(g, 0, 0, T, D, 'rgba(10,0,18,0.16)', 'rgba(255,255,255,0.16)');
  const n = C.joint;
  for (let k = 0; k < n; k++) { box(g, 'rgba(10,0,18,0.38)', (k * T) / n, 0, 1, D); box(g, 'rgba(255,255,255,0.3)', (k * T) / n + 1, 0, 1, D); }
  box(g, 'rgba(10,0,18,0.42)', 0, 0, T, 1);               // 床との境の目地
  box(g, 'rgba(255,255,255,0.22)', 0, 1, T, 1);
  box(g, 'rgba(255,255,255,0.55)', 0, D - 1.5, T, 1.5);   // 外の角の光
  if (C.line) { box(g, 'rgba(10,0,18,0.3)', 0, D - 5, T, 1); box(g, C.line, 0, D - 4.5, T, 1.5); }
}
/** ふち石の前の面（幅 T・高さ H） */
export function paintCopeFront(g, T, H, C) {
  if (C.grass) { grassFront(g, T, H, C); return; }
  box(g, C.front, 0, 0, T, H);
  grain(g, T, H, 12, 5);
  fade(g, 0, 0, T, H, 'rgba(255,255,255,0.18)', 'rgba(10,0,18,0.34)');
  const n = C.joint;
  for (let k = 0; k < n; k++) box(g, 'rgba(10,0,18,0.5)', (k * T) / n, 0, 1, H);
  box(g, 'rgba(255,255,255,0.5)', 0, 0, T, 1);
  if (C.line) { box(g, C.line, 0, H * 0.45, T, 1.5); box(g, 'rgba(10,0,18,0.35)', 0, H * 0.45 + 1.5, T, 1); }
  if (C.glow) fade(g, 0, H * 0.4, T, H * 0.6, 'rgba(0,0,0,0)', C.glow);
  box(g, 'rgba(10,0,18,0.55)', 0, H - 1, T, 1);
}
/** 草のふち（上の面）：外へ向かって明るい、短い草。内がわは、地面の草へまぎれる */
function grassTop(g, T, D, { grass, flower, leaf }) {
  fade(g, 0, 0, T, D, 'rgba(0,0,0,0)', grass[0]);
  for (let k = 0; k < 40; k++) {
    const x = ((k + tileHash(k, 1, 9321)) / 40) * T, y = D * (0.35 + 0.6 * tileHash(1, k, 9322)), h = 3 + 4 * tileHash(k, 2, 9323);
    wrap(T, x, 3, (sx) => { g.strokeStyle = grass[k % 3]; g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx, y + 1); g.lineTo(sx + (tileHash(k, 3, 9324) - 0.5) * 3, y - h); g.stroke(); });
  }
  if (flower) for (let k = 0; k < 5; k++) bloom(g, T, tileHash(k, 5, 9325) * T, D * (0.4 + 0.4 * tileHash(5, k, 9326)), flower[k % flower.length]);
  if (leaf) for (let k = 0; k < 4; k++) { g.fillStyle = leaf; const x = tileHash(k, 6, 9327) * T, y = D * tileHash(6, k, 9328); wrap(T, x, 3, (sx) => { g.beginPath(); g.ellipse(sx, y, 2.4, 1.3, k, 0, Math.PI * 2); g.fill(); }); }
}
function bloom(g, T, x, y, col) {
  wrap(T, x, 4, (sx) => { g.fillStyle = col; for (let q = 0; q < 5; q++) { const a = q * 1.257; g.beginPath(); g.arc(sx + Math.cos(a) * 1.8, y + Math.sin(a) * 1.8, 1.4, 0, Math.PI * 2); g.fill(); } box(g, '#ffe28a', sx - 0.8, y - 0.8, 1.6, 1.6); });
}
/** 草のふち（前の面）：土の上へ垂れる草。長さは、ばらばら */
function grassFront(g, T, H, { grass, flower }) {
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k < 26; k++) {
    const x = ((k + tileHash(k, pass, 9331)) / 26) * T, len = H * (0.35 + 0.6 * tileHash(pass, k, 9332) ** (pass ? 1.6 : 0.8)), lean = (tileHash(k, pass + 4, 9333) - 0.5) * 5;
    wrap(T, x, 6, (sx) => {
      g.fillStyle = pass ? grass[(k % 4 === 0) ? 2 : 0] : grass[1];
      g.beginPath(); g.moveTo(sx - 1.8, 0); g.quadraticCurveTo(sx - 1 + lean * 0.4, len * 0.6, sx + lean, len); g.quadraticCurveTo(sx + 1.4 + lean * 0.4, len * 0.5, sx + 1.8, 0); g.fill();
    });
  }
  box(g, grass[2], 0, 0, T, 1);
  if (flower) for (let k = 0; k < 3; k++) bloom(g, T, tileHash(k, 9, 9334) * T, 3 + 3 * tileHash(9, k, 9335), flower[k % flower.length]);
}

/** 絨毯の左右のはし（open：そのがわに、段の続きが無い） */
const runEdge = (T, open) => (open ? T * 0.19 : 0);
function runner(g, T, H, C, l, r, riser) {
  if (!C.run) return;
  const a = runEdge(T, l), b = T - runEdge(T, r), w = b - a;
  box(g, C.run, a, 0, w, H);
  for (let k = 0; k < w / 3; k++) box(g, k % 2 ? 'rgba(255,230,240,0.05)' : 'rgba(10,0,10,0.08)', a + k * 3, 0, 1.5, H);
  if (riser) box(g, 'rgba(10,0,12,0.38)', a, 0, w, H);
  if (l) { box(g, C.trim, a + 2, 0, 2.5, H); box(g, 'rgba(10,0,12,0.35)', a - 1.5, 0, 1.5, H); }
  if (r) { box(g, C.trim, b - 4.5, 0, 2.5, H); box(g, 'rgba(10,0,12,0.35)', b, 0, 1.5, H); }
}
/** 踏み面（幅 T・奥行き D）。l・r：左右に段の続きが無い */
export function paintTread(g, T, D, C, l, r, v) {
  box(g, C.tread, 0, 0, T, D);
  if (C.kind === 'wood') {
    for (let k = 0; k < 7; k++) box(g, k % 2 ? 'rgba(30,10,6,0.16)' : 'rgba(255,230,190,0.12)', 0, tileHash(k, v, 9341) * D, T, 1);
    const x = T * (0.3 + 0.4 * tileHash(v, 1, 9342)); box(g, 'rgba(20,6,4,0.4)', x, 0, 1, D);
    for (const dx of [-3, 3]) box(g, 'rgba(20,6,4,0.5)', x + dx, D * 0.5, 1.5, 1.5);
  } else if (C.kind === 'metal') {   // しま鋼板
    for (let y = 0; y < D; y += 5) for (let x = 0; x < T; x += 8) { const o = (y / 5) % 2 ? 4 : 0; box(g, 'rgba(255,255,255,0.20)', x + o, y + 1.5, 4, 1); box(g, 'rgba(0,0,10,0.28)', x + o, y + 2.5, 4, 1); }
  } else if (C.kind === 'tile') {
    for (let k = 0; k < 4; k++) { box(g, 'rgba(60,20,50,0.22)', (k * T) / 4, 0, 1, D); fade(g, (k * T) / 4 + 2, 1, T / 8, D * 0.5, 'rgba(255,255,255,0.4)', 'rgba(255,255,255,0)'); }
  } else if (C.kind === 'log') {   // 土と、手前の丸太
    grain(g, T, D, 40, v + 7, 0.1, 0.2);
    for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? 'rgba(96,140,62,0.75)' : 'rgba(255,240,220,0.35)'; wrap(T, tileHash(k, v, 9343) * T, 3, (sx) => { g.beginPath(); g.ellipse(sx, tileHash(v, k, 9344) * D * 0.6, 2.2, 1.3, 0, 0, Math.PI * 2); g.fill(); }); }
    fade(g, 0, D - 6, T, 6, C.nose, C.riser);
    for (let k = 0; k < 4; k++) box(g, 'rgba(30,14,4,0.35)', tileHash(k, v, 9345) * T, D - 5 + k, 14, 1);
  } else {   // 石：2 枚の板。worn：まん中が、すり減って明るい
    grain(g, T, D, 22, v + 11);
    const x = T * (v % 2 ? 0.36 : 0.62); box(g, 'rgba(10,0,18,0.35)', x, 0, 1, D); box(g, 'rgba(255,255,255,0.25)', x + 1, 0, 1, D);
    if (C.worn) { const gr = g.createRadialGradient(T / 2, D * 0.7, 0, T / 2, D * 0.7, T * 0.34); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, T, D); }
  }
  runner(g, T, D, C, l, r, false);
  fade(g, 0, 0, T, Math.min(7, D * 0.5), 'rgba(20,0,26,0.55)', 'rgba(20,0,26,0)');   // 上の段の足もとの影
  if (C.kind !== 'log') {
    if (C.safety) { box(g, C.nose, 0, D - 3, T, 3); for (let x = 0; x < T; x += 8) box(g, 'rgba(10,0,18,0.35)', x, D - 3, 4, 3); }
    else box(g, C.nose, 0, D - 2, T, 2);
    if (C.run) { const a = runEdge(T, l), b = T - runEdge(T, r); box(g, C.trim, a, D - 2, b - a, 2); }
  }
}
/** 蹴上げ（幅 T・高さ H） */
export function paintRiser(g, T, H, C, l, r, v) {
  box(g, C.riser, 0, 0, T, H);
  if (C.kind === 'wood') { for (let k = 0; k < 4; k++) box(g, 'rgba(255,220,180,0.10)', 0, tileHash(k, v, 9351) * H, T, 1); }
  else if (C.kind === 'metal') { for (let x = 6; x < T; x += 13) box(g, 'rgba(255,255,255,0.35)', x, H * 0.5, 2, 2); }
  else if (C.kind === 'tile') { for (let k = 0; k < 4; k++) { box(g, 'rgba(60,20,50,0.28)', (k * T) / 4, 0, 1, H); box(g, 'rgba(255,255,255,0.3)', (k * T) / 4 + 3, H * 0.35, 6, 1); } }
  else if (C.kind === 'log') {   // 丸太の前がわ：丸みと、木の皮のすじ
    fade(g, 0, 0, T, H, C.nose, C.riser);
    for (let k = 0; k < 8; k++) box(g, k % 2 ? 'rgba(30,14,4,0.4)' : 'rgba(255,230,190,0.15)', tileHash(k, v, 9352) * T, tileHash(v, k, 9353) * H, 10, 1);
    for (const x of [T * 0.16, T * 0.84]) { box(g, 'rgba(30,14,4,0.55)', x - 2, 0, 5, H); box(g, C.nose, x - 1, 0, 2, H); }   // 止めのくい
  } else { grain(g, T, H, 12, v + 17); const x = T * (v % 2 ? 0.62 : 0.36); box(g, 'rgba(10,0,18,0.35)', x, 0, 1, H); }
  runner(g, T, H, C, l, r, true);
  if (C.kind !== 'log') fade(g, 0, 0, T, Math.min(5, H * 0.6), 'rgba(12,0,18,0.62)', 'rgba(12,0,18,0)');   // 段鼻の影
  if (C.glow) { box(g, C.glow, 0, 1.5, T, 1.5); g.globalAlpha = 0.3; box(g, C.glow, 0, 3, T, 4); g.globalAlpha = 1; }
  fade(g, 0, H * 0.5, T, H * 0.5, 'rgba(12,0,18,0)', 'rgba(12,0,18,0.3)');
  if (C.kind === 'metal') bevel(g, 0, 0, T, H, 0.2, 0.3);
}

/** 高い所の床 1 マス（真上から）。dk：{ kind tile タイル・wood 板, c 色, line 目地 } */
export function paintDeck(g, dk, x, y, T) {
  g.save();
  g.translate(x * T, y * T);
  box(g, dk.line, 0, 0, T, T);
  if (dk.kind === 'wood') {   // 板：1 マスに 5 枚。継ぎ目は、列ごとにずれる
    const h = T / 5;
    for (let r = 0; r < 5; r++) {
      const cut = Math.round(T * (0.2 + 0.6 * tileHash(x, y * 5 + r, 9361)));
      for (const [a, b, q] of [[0, cut, 0], [cut, T, 1]]) {
        box(g, dk.c[Math.floor(tileHash(x + q, y * 5 + r, 9362) * dk.c.length)], a + (q ? 1 : 0), r * h + 0.5, b - a - (q ? 1 : 0), h - 1);
        box(g, 'rgba(255,226,180,0.16)', a + (q ? 1 : 0), r * h + 0.5, b - a - (q ? 1 : 0), 1);
        for (let k = 0; k < 3; k++) box(g, 'rgba(30,10,4,0.16)', a + 2, r * h + 2 + tileHash(k + q * 3, r + x * 7 + y * 3, 9363) * (h - 4), b - a - 4, 1);
      }
      box(g, 'rgba(20,6,2,0.5)', cut - 3, r * h + h / 2 - 1, 1.5, 1.5);
      box(g, 'rgba(20,6,2,0.5)', cut + 3, r * h + h / 2 - 1, 1.5, 1.5);
    }
  } else {   // タイル：1 マスに 4 × 4。照りつき
    const s = T / 4;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      box(g, dk.c[Math.floor(tileHash(x * 4 + c, y * 4 + r, 9364) * dk.c.length)], c * s + 0.5, r * s + 0.5, s - 1, s - 1);
      box(g, 'rgba(255,255,255,0.5)', c * s + 2, r * s + 2, 5, 1);
      box(g, 'rgba(80,20,60,0.14)', c * s + 0.5, r * s + s - 3, s - 1, 2);
    }
  }
  g.restore();
}
