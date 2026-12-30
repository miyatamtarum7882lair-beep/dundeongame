// File: src/ui/districtRooms.js
// 繁華街の屋内の壁（2026-12-31）：地下のクラブ・酒場・カジノ。ほんとうの縦横の比（幅 T・高さ H）の、1 枚の絵
//   前は 64×64 の絵を、高さ 200 に引きのばして貼っていた。酒びんが本の背に、ろうそくが平たい棒に見えていた
//   絵は、種類ごとに 1 枚を覚えて使いまわす。動くのは灯り（ui/lampSources.js）だけ。人の背の高さの飾りは、床から数える（H - …）
import { art } from './dungeonRealism.js';
import { hash } from './cellHash.js';
import { decoHeart } from './drawKit.js';

/** 屋内の壁の高さ（ドット）。ui/district3d.js の cityWallH × 0.85 と同じ */
export const ROOM_H = 236 * 0.85;
const NEON = [['#ff5fd2', '#7f9cff'], ['#b46bff', '#ff8fe0'], ['#ff8fe0', '#5fd8ff']];
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const fade = (g, x, y, w, h, ...stops) => { const gr = g.createLinearGradient(0, y, 0, y + h); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); g.fillStyle = gr; g.fillRect(x, y, w, h); };
const disc = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
/** にじむ光（丸く、ふちで消える） */
const glow = (g, rgb, a, x, y, r) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
const rgbOf = (h) => { const n = parseInt(h.slice(1), 16); return `${n >> 16},${(n >> 8) & 255},${n & 255}`; };

/** 横に走るネオン管（となりのマスとつながる） */
function tube(g, T, y, c) {
  const rgb = rgbOf(c);
  fade(g, 0, y - 13, T, 26, `rgba(${rgb},0)`, `rgba(${rgb},0.42)`, `rgba(${rgb},0)`);
  box(g, '#0c0712', 0, y - 3, T, 1);
  box(g, c, 0, y - 1.5, T, 3);
  box(g, 'rgba(255,255,255,0.75)', 0, y - 0.6, T, 1.2);
}

/** 地下のクラブ：黒いつやの壁板・ネオン管・スピーカー・ポスター・光の目盛り */
function club(g, T, H, v, c) {
  const [c1, c2] = NEON[c];
  fade(g, 0, 0, T, H, '#1b1026', '#120a1a');
  for (const x of [1, T / 2 + 1]) for (const [y0, y1] of [[34, H - 96], [H - 93, H - 26]]) {   // つやのある板
    fade(g, x, y0, T / 2 - 2, y1 - y0, '#2c1c3e', '#1f132c');
    box(g, 'rgba(255,220,255,0.10)', x, y0, T / 2 - 2, 1); box(g, 'rgba(0,0,0,0.45)', x, y1 - 1, T / 2 - 2, 1);
    g.fillStyle = 'rgba(255,210,255,0.05)'; g.beginPath(); g.moveTo(x + 4, y1); g.lineTo(x + 18, y0); g.lineTo(x + 25, y0); g.lineTo(x + 11, y1); g.fill();   // 斜めの照り
  }
  tube(g, T, 24, c1);
  tube(g, T, H - 18, c2);
  if (v === 0) {   // 積んだスピーカー
    box(g, 'rgba(0,0,0,0.5)', 9, H - 118, 50, 116); box(g, '#0a0810', 11, H - 120, 46, 118); box(g, '#241c30', 11, H - 120, 46, 2); box(g, '#1a1424', 13, H - 117, 42, 113);
    for (const [y, r] of [[H - 104, 6], [H - 78, 12], [H - 36, 17]]) { disc(g, '#3c3348', 34, y, r + 2.5); disc(g, '#0d0a12', 34, y, r); disc(g, '#221c2c', 34, y, r * 0.72); disc(g, '#4a4058', 34, y, r * 0.34); disc(g, 'rgba(255,255,255,0.14)', 34 - r * 0.3, y - r * 0.35, r * 0.3); }
    box(g, c1, 16, H - 58, 36, 1.5);
  } else if (v === 1) {   // 額に入った今夜の出しもの
    box(g, 'rgba(0,0,0,0.45)', 15, H - 142, 38, 58); box(g, '#caa04a', 13, H - 144, 38, 58); fade(g, 15.5, H - 141.5, 33, 53, '#4a1648', '#240a2c');
    decoHeart(g, 32, H - 120, 9, '#ff6fc0'); decoHeart(g, 29.5, H - 122, 3, 'rgba(255,240,250,0.75)');
    for (const [y, w, col] of [[H - 105, 24, '#ffd36b'], [H - 100, 18, '#ffb0e0'], [H - 95, 21, '#c89bff']]) box(g, col, 32 - w / 2, y, w, 2);
  } else if (v === 2) {   // ハートのネオン看板
    glow(g, rgbOf(c1), 0.5, 32, H - 122, 34);
    g.lineJoin = 'round';
    for (const [w, col] of [[5, c1], [1.8, '#fff4fb']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(32, H - 104); g.bezierCurveTo(8, H - 122, 20, H - 146, 32, H - 131); g.bezierCurveTo(44, H - 146, 56, H - 122, 32, H - 104); g.stroke(); }
    box(g, c2, 18, H - 97, 28, 2); box(g, '#fff4fb', 18, H - 96.4, 28, 0.9);
  } else if (v === 3) {   // 音に合わせた光の目盛り
    box(g, '#0a0710', 7, H - 142, 50, 52); box(g, '#3a2c4c', 7, H - 142, 50, 1.5);
    for (let k = 0; k < 8; k++) { const n = 2 + Math.floor(hash(k, 5, 91) * 7); for (let i = 0; i < 9; i++) box(g, i < n ? (i < 4 ? '#7f9cff' : i < 7 ? '#c86bff' : '#ff5fd2') : 'rgba(255,255,255,0.06)', 10 + k * 5.6, H - 96 - i * 5, 4.2, 3.4); }
  }
  fade(g, 0, H - 12, T, 12, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.5)');
}

/** 酒びん 1 本 */
function bottle(g, x, y, h, c) {
  box(g, 'rgba(0,0,0,0.35)', x + 1, y - h + 1, 7, h); fade(g, x, y - h * 0.68, 7, h * 0.68, c, '#1c100c'); box(g, c, x + 2, y - h, 3, h * 0.36); box(g, '#caa46a', x + 2, y - h, 3, 2.4);
  box(g, 'rgba(255,255,255,0.45)', x + 1.2, y - h * 0.6, 1.1, h * 0.42); box(g, '#ead9b4', x, y - h * 0.42, 7, h * 0.18);
}
/** 酒場：腰板・しっくいと柱の壁・酒の棚・ランプ・窓・掛けたジョッキ */
function tavern(g, T, H, v) {
  fade(g, 0, 0, T, H, '#8a6646', '#6c4c32');
  for (let k = 0; k < 60; k++) box(g, hash(k, v, 111) < 0.5 ? 'rgba(40,20,8,0.10)' : 'rgba(255,230,190,0.08)', hash(k, v, 112) * T, 14 + hash(k, v, 113) * (H - 92), 3, 2);   // しっくいのざらつき
  const W = T / 4, wy = H - 70;
  for (let i = 0; i < 4; i++) {   // 腰板
    box(g, ['#5e3a20', '#66422a', '#563418', '#6e4628'][i], i * W, wy, W, 70); box(g, 'rgba(0,0,0,0.45)', i * W, wy, 1.2, 70); box(g, 'rgba(255,220,170,0.10)', i * W + 1.4, wy, 1, 70);
    g.strokeStyle = 'rgba(30,14,4,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(i * W + 6, wy); g.bezierCurveTo(i * W + 9, wy + 22, i * W + 4, wy + 44, i * W + 8, H); g.stroke();
  }
  box(g, '#7e5430', 0, wy - 6, T, 6); box(g, 'rgba(255,226,180,0.3)', 0, wy - 6, T, 1.4); box(g, 'rgba(0,0,0,0.4)', 0, wy, T, 2.5);
  box(g, '#3e2512', 0, 0, T, 15); box(g, 'rgba(255,220,170,0.16)', 0, 0, T, 2); box(g, 'rgba(0,0,0,0.4)', 0, 15, T, 4);   // 梁
  if (v % 3 === 0) { box(g, '#4a2c16', 0, 15, 9, wy - 21); box(g, 'rgba(255,220,170,0.14)', 0, 15, 1.6, wy - 21); box(g, 'rgba(0,0,0,0.35)', 9, 15, 2, wy - 21); }   // 柱
  if (v === 0 || v === 4) {   // 酒の棚（2 段）
    for (const [r, y] of [[0, wy - 58], [1, wy - 24]]) {
      for (let i = 0; i < 5; i++) if (hash(i, r * 7 + v, 121) < 0.86) bottle(g, 15 + i * 9, y, 17 + Math.floor(hash(i, r + v, 122) * 7), ['#3f7d4c', '#8f2e34', '#c0923a', '#5c3f92', '#2f6d86'][Math.floor(hash(i + r * 3, v, 123) * 5)]);
      box(g, '#4a2c14', 12, y, 50, 4); box(g, 'rgba(255,220,170,0.25)', 12, y, 50, 1); box(g, 'rgba(0,0,0,0.35)', 12, y + 4, 50, 3);
    }
  } else if (v === 1) {   // 壁の油ランプ
    glow(g, '255,196,110', 0.55, 32, H - 118, 32);
    box(g, '#2c1a0c', 30.5, H - 108, 3, 14); box(g, '#b8863a', 26, H - 109, 12, 3); g.fillStyle = '#ffe6a4'; g.beginPath(); g.ellipse(32, H - 119, 5.6, 9, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fffbe0'; g.beginPath(); g.ellipse(32, H - 117, 2.4, 5, 0, 0, Math.PI * 2); g.fill(); box(g, '#b8863a', 28, H - 131, 8, 3);
  } else if (v === 2) {   // ひし形の桟の窓（外の夜の灯り）
    box(g, '#4a2c16', 12, 40, 40, 56); fade(g, 16, 44, 32, 48, '#3a2c5c', '#c8705e'); g.strokeStyle = '#4a2c16'; g.lineWidth = 1.6;
    for (let k = -3; k < 6; k++) { g.beginPath(); g.moveTo(16 + k * 11, 44); g.lineTo(16 + k * 11 + 32, 92); g.moveTo(48 - k * 11, 44); g.lineTo(48 - k * 11 - 32, 92); g.save(); g.beginPath(); g.rect(16, 44, 32, 48); g.clip(); g.beginPath(); g.moveTo(16 + k * 11, 44); g.lineTo(48 + k * 11, 92); g.moveTo(48 - k * 11, 44); g.lineTo(16 - k * 11, 92); g.stroke(); g.restore(); }
    box(g, '#6e4628', 9, 96, 46, 5); box(g, 'rgba(255,220,170,0.3)', 9, 96, 46, 1);
  } else if (v === 5) {   // 掛けたジョッキ
    box(g, '#4a2c14', 8, wy - 44, 48, 5); box(g, 'rgba(255,220,170,0.25)', 8, wy - 44, 48, 1);
    for (const x of [12, 27, 42]) { box(g, '#c9a24a', x + 4, wy - 39, 1.6, 4); box(g, '#9a7a4e', x, wy - 35, 10, 14); box(g, '#d8d0c0', x, wy - 32, 10, 1.6); box(g, '#d8d0c0', x, wy - 24, 10, 1.6); box(g, 'rgba(255,255,255,0.25)', x + 1.5, wy - 35, 1.5, 14); g.strokeStyle = '#9a7a4e'; g.lineWidth = 2; g.beginPath(); g.arc(x + 11, wy - 28, 3.4, -Math.PI / 2, Math.PI / 2); g.stroke(); }
  }
  fade(g, 0, H - 14, T, 14, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.5)');
}

/** カジノ：深紅の壁紙に金の唐草・金の回り縁・腰板・燭台・鏡・垂れ幕 */
function casino(g, T, H, v) {
  fade(g, 0, 0, T, H, '#741a3c', '#560f2c');
  g.save(); g.beginPath(); g.rect(0, 14, T, H - 74); g.clip();
  for (let r = 0; r < 6; r++) for (let k = 0; k < 3; k++) {   // 壁紙の模様（段ごとに半分ずらす）
    const cx = k * 32 + (r % 2 ? 0 : 16), cy = 30 + r * 24;
    g.fillStyle = 'rgba(255,205,120,0.17)'; g.beginPath(); g.moveTo(cx, cy - 11); g.bezierCurveTo(cx + 9, cy - 4, cx + 7, cy + 5, cx, cy + 11); g.bezierCurveTo(cx - 7, cy + 5, cx - 9, cy - 4, cx, cy - 11); g.fill();
    decoHeart(g, cx, cy, 3, 'rgba(255,220,150,0.28)');
  }
  g.restore();
  box(g, '#b8862e', 0, 0, T, 13); box(g, '#ffdc86', 0, 0, T, 2); box(g, '#8a5e1c', 0, 7, T, 2); box(g, '#e0b04c', 0, 9, T, 2); box(g, 'rgba(0,0,0,0.38)', 0, 13, T, 4);
  for (let k = 0; k < 8; k++) box(g, '#e8c060', 2 + k * 8, 3.5, 4, 3);
  const wy = H - 58;   // 腰板：濃い木の鏡板
  fade(g, 0, wy, T, 58, '#4a1a24', '#2a0c14'); box(g, '#d8a93c', 0, wy - 4, T, 4); box(g, '#ffe6a0', 0, wy - 4, T, 1.2); box(g, 'rgba(0,0,0,0.4)', 0, wy, T, 2.5);
  for (const x of [5, T / 2 + 3]) { box(g, '#c8953a', x, wy + 9, T / 2 - 8, 38); fade(g, x + 1.5, wy + 10.5, T / 2 - 11, 35, '#5c222e', '#35111a'); box(g, 'rgba(255,214,150,0.16)', x + 1.5, wy + 10.5, T / 2 - 11, 1); }
  if (v === 0) {   // 三つ又の燭台
    glow(g, '255,206,120', 0.55, 32, H - 122, 32);
    g.strokeStyle = '#e0b04c'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(20, H - 112); g.quadraticCurveTo(20, H - 101, 32, H - 101); g.quadraticCurveTo(44, H - 101, 44, H - 112); g.stroke(); box(g, '#e0b04c', 30.8, H - 112, 2.4, 22); disc(g, '#b8862e', 32, H - 92, 4.5); decoHeart(g, 32, H - 92, 2.4, '#ff7ab4');
    for (const x of [20, 32, 44]) { box(g, '#e0b04c', x - 4, H - 113, 8, 2); box(g, '#fff2d8', x - 2, H - 125, 4, 12); g.fillStyle = '#ffd884'; g.beginPath(); g.ellipse(x, H - 129.5, 2.2, 5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fffbe4'; g.beginPath(); g.ellipse(x, H - 128, 1.1, 2.8, 0, 0, Math.PI * 2); g.fill(); }
  } else if (v === 1) {   // 金の額の鏡
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(34, H - 116, 20, 30, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#d8a93c'; g.beginPath(); g.ellipse(32, H - 118, 20, 30, 0, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.ellipse(32, H - 118, 16, 26, 0, 0, Math.PI * 2); g.clip(); fade(g, 14, H - 146, 36, 56, '#9a6a86', '#4e2440'); g.fillStyle = 'rgba(255,236,246,0.28)'; g.beginPath(); g.moveTo(16, H - 96); g.lineTo(38, H - 146); g.lineTo(46, H - 146); g.lineTo(24, H - 90); g.fill(); g.restore(); decoHeart(g, 32, H - 149, 4, '#ffe08a');
  } else if (v === 2 || v === 3) {   // 桃色の垂れ幕（右と左で 1 組）
    const s = v === 2 ? 1 : -1, x0 = v === 2 ? 0 : T;
    g.save(); g.translate(x0, 0); g.scale(s, 1);
    const gr = g.createLinearGradient(0, 0, 40, 0); gr.addColorStop(0, '#a82458'); gr.addColorStop(0.35, '#e0588c'); gr.addColorStop(0.6, '#b02c60'); gr.addColorStop(1, '#d64c80');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 13); g.lineTo(44, 13); g.quadraticCurveTo(34, 62, 12, H - 92); g.quadraticCurveTo(18, H - 74, 14, wy - 4); g.lineTo(0, wy - 4); g.fill();
    g.strokeStyle = 'rgba(90,8,40,0.5)'; g.lineWidth = 1.4; for (const a of [10, 20, 31]) { g.beginPath(); g.moveTo(a, 13); g.quadraticCurveTo(a * 0.8, 62, a * 0.32, H - 92); g.stroke(); }
    box(g, '#e8c060', 0, H - 95, 14, 4); box(g, '#ffe6a0', 0, H - 95, 14, 1); box(g, '#e8c060', 9, H - 91, 2, 12); disc(g, '#e8c060', 10, H - 78, 2.6); g.restore();
  } else if (v === 4) {   // 切り札の紋（ハートの札）
    box(g, 'rgba(0,0,0,0.35)', 19, H - 140, 30, 42); box(g, '#d8a93c', 17, H - 142, 30, 42); box(g, '#fff4ea', 19, H - 140, 26, 38); decoHeart(g, 32, H - 121, 8, '#ff4f8c'); decoHeart(g, 23, H - 136, 2, '#ff4f8c'); decoHeart(g, 41, H - 106, 2, '#ff4f8c');
  }
  fade(g, 0, H - 14, T, 14, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.5)');
}

/** 飾りの出やすさ：[しきい値, 種類] を順に。どれでもなければ 9（下地だけ） */
const ROOMS = {
  club: { paint: club, pick: [[0.16, 0], [0.3, 1], [0.4, 2], [0.52, 3]] },
  tavern: { paint: tavern, pick: [[0.12, 0], [0.3, 1], [0.42, 2], [0.54, 4], [0.66, 5], [0.8, 6]] },
  casino: { paint: casino, pick: [[0.2, 0], [0.32, 1], [0.44, 4]] }
};
/** 屋内の壁 1 マスの絵（幅 T・高さ H）。この街区の作り込みが無ければ null。side：横を向いた面（列の並びは y）。plain：飾りの無い壁（暖炉のうしろ） */
export function roomFace(T, H, x, y, terrain, plain = false) {
  const R = ROOMS[terrain];
  if (!R) return null;
  const h = Math.round(H), r = hash(x, y, 3), hit = R.pick.find(([a]) => r < a);
  let v = plain ? 10 : hit ? hit[1] : 9;
  if (terrain === 'casino' && v === 9 && ((x % 6) + 6) % 6 < 2) v = 2 + (((x % 6) + 6) % 6);   // 垂れ幕は、となり合う 2 マスで 1 組
  const c = terrain === 'club' ? Math.floor(hash(Math.floor(x / 5), 3, 7) * NEON.length) : 0;   // ネオンの色は、5 マスごと
  return art(`cityroom:${terrain}:${T}:${h}:${v}:${c}`, T, h, (g) => R.paint(g, T, h, v, c));
}
