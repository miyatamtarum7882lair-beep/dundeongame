// File: src/ui/brothel3d.js
// 最後のステージ「淫魔城」（2026-12-05：大娼館からリワーク）を、遠近の見下ろしで描く（2026-12-02。ui/perspective.js・dungeonView.drawPersp）。
//   壁：黒紫の石積み・桃色の垂れ幕（ハートの紋章）・ステンドグラスの細い窓・金の線の腰帯。上面は暗い紫。ところどころ桃色の灯り
//   鏡張りの壁：壁の手前の面に、金の枠の鏡がはまる（光の筋がゆっくり流れる）。大きな姿見は、壁より背が高く、上にハート
//   寝室の扉（閉じている）：立った両開きの扉（奥ほど小さい）。黒紫の木に、黒い鉄の帯
import { TILE, DECO } from '../dungeon/generate.js';
import { RISE, drawWallPersp, drawWallGL } from './dungeon3d.js';
import { glSceneActive, glSceneFlush } from './glScene.js';
import { tileHash } from './mapRealism.js';

const canMake = () => typeof document !== 'undefined';
const cache = new Map();
function cached(key, w, h, paint) {
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    paint(c.getContext('2d'));
    cache.set(key, c);
  }
  return c;
}

/** 城の壁の手前の面（T × RISE。ステージ 1 の壁と同じ大きさ。2026-12-05：淫魔城の、黒紫の石積み）
 *   v（0〜5）：0・3 は桃色の垂れ幕（ハートの紋章）、5 はステンドグラスの細い窓、ほかは石だけ */
function wallpaper(T, v) {
  return cached(`bWall:${T}:${v}`, T, RISE, (g) => {
    const H = RISE;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#3a2244');
    gr.addColorStop(1, '#1e1026');
    g.fillStyle = gr;
    g.fillRect(0, 0, T, H);
    // 石積み：段ごとに半分ずらした目地
    const rowH = 12;
    for (let r = 0, y = 4; y < H; r++, y += rowH) {
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(0, y, T, 1);
      const off = (r % 2) * (T / 4);
      for (let x = off; x < T; x += T / 2) g.fillRect(Math.round(x), y, 1, rowH);
      g.fillStyle = 'rgba(255,190,230,0.06)';
      g.fillRect(0, y + 1, T, 1);
      for (let k = 0; k < 3; k++) {   // 石のまだら
        g.fillStyle = tileHash(r, k + v * 7, 1911) < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(200,150,220,0.07)';
        g.fillRect(Math.floor(tileHash(r, k, 1912 + v) * (T - 4)), y + 3 + Math.floor(tileHash(k, r, 1913) * (rowH - 5)), 3, 2);
      }
    }
    if (v === 0 || v === 3) {
      // 桃色の垂れ幕：上から下がって、先がとがる。まん中にハートの紋章
      const bw = Math.round(T * 0.42);
      const bx = Math.round((T - bw) / 2);
      const bh = H - 26;
      g.fillStyle = '#b0306e';
      g.fillRect(bx, 8, bw, bh);
      for (let i = 0; i < bw / 2; i++) g.fillRect(bx + i, 8 + bh + Math.floor(i / 2) - Math.floor(bw / 4), bw - 2 * i, 1);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(bx + 2, 8, 2, bh);
      g.fillStyle = '#ffd36b';
      g.fillRect(bx, 10, bw, 2);
      const hx = bx + Math.floor(bw / 2) - 4;
      const hy = 22;
      g.fillStyle = '#ffd6ec';
      g.fillRect(hx, hy, 3, 3); g.fillRect(hx + 5, hy, 3, 3); g.fillRect(hx, hy + 2, 8, 3); g.fillRect(hx + 1, hy + 5, 6, 1); g.fillRect(hx + 2, hy + 6, 4, 1); g.fillRect(hx + 3, hy + 7, 2, 1);
    } else if (v === 5) {
      // ステンドグラスの細い窓（上が尖る）
      const ww = 8;
      const wx = Math.round(T / 2 - ww / 2);
      const cols = ['#ff7ac0', '#c98aff', '#ffd36b', '#8fd0ff'];
      for (let y = 14; y < H - 22; y += 4) for (let x = 0; x < ww; x += 4) {
        g.fillStyle = cols[(x / 4 + y / 4) % cols.length];
        g.globalAlpha = 0.75;
        g.fillRect(wx + x, y, 4, 4);
      }
      g.globalAlpha = 1;
      g.fillStyle = '#1a0a12';
      g.fillRect(wx - 1, 12, ww + 2, 2);
      g.fillRect(wx + ww / 2 - 1, 10, 2, 2);
    }
    // 腰の石の帯（金の線）
    g.fillStyle = '#140a18';
    g.fillRect(0, H - 14, T, 14);
    g.fillStyle = '#c9a24a';
    g.fillRect(0, H - 15, T, 1);
    // 上のふちの影
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(0, 0, T, 4);
  });
}
/**
 * 部屋ごとの壁（2026-12-05。ui/castleView.castleWallStyle）：style ごとの手前の面。stone・banner はいつもの石積み
 *   velvet 寝室の垂れ布・curtain 嬌声の寝所（布の向こうの影）・tile 浴場のタイル・gold 宝物庫・cell 地下牢（鉄の輪と鎖）
 *   board 教室（黒板）・glass 礼拝堂（大きなステンドグラス）・flesh 肉の壁・womb 胎内の膜・tank 搾りの間（桃色の液のタンク）
 */
function roomWall(T, v, style) {
  if (style === 'stone' || !style) return wallpaper(T, v);
  if (style === 'banner') return wallpaper(T, v % 3 === 0 ? 0 : v === 5 ? 5 : 1);
  return cached(`bWall:${style}:${T}:${v}`, T, RISE, (g) => {
    const H = RISE;
    const fleshy = style === 'flesh' || style === 'womb';
    if (!fleshy && style !== 'hedge') g.drawImage(wallpaper(T, 1), 0, 0);
    switch (style) {
      case 'velvet': case 'curtain': {
        const base = style === 'curtain' ? ['#c0306e', '#7a1840'] : ['#7a1a48', '#3e0c26'];
        for (let i = 0; i < 6; i++) {   // ひだ
          const x0 = Math.round(i * T / 6);
          const gr = g.createLinearGradient(x0, 0, x0 + T / 6, 0);
          gr.addColorStop(0, base[1]); gr.addColorStop(0.5, base[0]); gr.addColorStop(1, base[1]);
          g.fillStyle = gr;
          g.fillRect(x0, 4, Math.ceil(T / 6), H - 18);
        }
        g.fillStyle = '#ffd36b';
        g.fillRect(0, 4, T, 2);
        if (style === 'curtain') {
          // 布の向こうの、重なった影（ゆれているように見える二つの形）
          g.fillStyle = 'rgba(40,0,20,0.45)';
          const sx = 14 + (v % 3) * 6;
          g.beginPath(); g.ellipse(sx, 34, 7, 10, 0, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.ellipse(sx + 2, 54, 11, 14, 0, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.ellipse(sx + 22, 40, 7, 10, -0.3, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.ellipse(sx + 18, 58, 12, 12, -0.3, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(255,214,236,0.5)';
          heart(g, T / 2 - 4, 12);
        } else if (v % 2 === 0) {
          g.fillStyle = '#c9a24a';   // 金のふさ（たばね紐）
          g.fillRect(T / 2 - 2, H * 0.45, 4, 6);
        }
        break;
      }
      case 'incense': {
        // 魔香の間：壁のくぼみに香炉。立ちのぼる桃色の煙が、壁を這う
        const gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, 'rgba(255,143,192,0.35)'); gr.addColorStop(1, 'rgba(255,143,192,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, T, H);
        g.fillStyle = '#1a0a18';
        g.fillRect(T / 2 - 10, 30, 20, 26);
        g.beginPath(); g.arc(T / 2, 30, 10, Math.PI, 0); g.fill();
        g.fillStyle = '#c9a24a';   // 金の香炉
        g.fillRect(T / 2 - 6, 46, 12, 6);
        g.fillRect(T / 2 - 4, 52, 8, 2);
        g.fillStyle = '#ff4f9a';
        g.fillRect(T / 2 - 2, 43, 4, 3);
        g.strokeStyle = 'rgba(255,190,220,0.7)';
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(T / 2, 42);
        for (let k = 1; k <= 6; k++) g.lineTo(T / 2 + Math.sin(k * 1.3 + v) * (3 + k), 42 - k * 6);
        g.stroke();
        break;
      }
      case 'hedge': {
        // 城門前の生け垣（2026-12-05）：濃い緑の葉の壁に、桃色のばら
        g.fillStyle = '#1e4a24';
        g.fillRect(0, 0, T, H);
        for (let k = 0; k < 60; k++) {
          const lx = Math.floor(tileHash(k, v, 3301) * T);
          const ly = Math.floor(tileHash(v, k, 3302) * (H - 6));
          g.fillStyle = k % 3 === 0 ? '#2f6a34' : k % 3 === 1 ? '#173c1c' : '#3e7e40';
          g.beginPath(); g.ellipse(lx, ly, 4, 3, (k % 5) * 0.6, 0, Math.PI * 2); g.fill();
        }
        for (let k = 0; k < 3; k++) {   // ばら
          const rx = 6 + Math.floor(tileHash(k, v, 3303) * (T - 12));
          const ry = 10 + Math.floor(tileHash(v, k, 3304) * (H - 30));
          g.fillStyle = k === 1 ? '#ffd6ec' : '#ff5f9e';
          g.beginPath(); g.arc(rx, ry, 3, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(120,0,40,0.5)'; g.fillRect(rx - 1, ry - 1, 2, 2);
        }
        const gr = g.createLinearGradient(0, H, 0, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0.05)');
        g.fillStyle = gr;
        g.fillRect(0, 0, T, H);
        break;
      }
      case 'tile': {
        g.fillStyle = '#3a3a5e';
        g.fillRect(0, 4, T, H - 18);
        for (let y = 4; y < H - 14; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < T; x += 8) {
          g.fillStyle = tileHash(x, y, 3101 + v) < 0.5 ? '#4a4a72' : '#44446a';
          g.fillRect(x, y, 7, 7);
        }
        const gr = g.createLinearGradient(0, H, 0, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, T, H);
        break;
      }
      case 'gold': {
        // 棚に積まれた金貨と、宝箱
        g.fillStyle = '#2a1e10';
        g.fillRect(4, 14, T - 8, H - 30);
        for (const sy of [30, 50]) {
          g.fillStyle = '#5a3e20';
          g.fillRect(4, sy, T - 8, 3);
          for (let k = 0; k < 7; k++) {
            g.fillStyle = tileHash(k, sy, 3201 + v) < 0.5 ? '#ffe08a' : '#c9a24a';
            const hh = 3 + Math.floor(tileHash(sy, k, 3202) * 8);
            g.fillRect(7 + k * 7, sy - hh, 6, hh);
          }
        }
        break;
      }
      case 'cell': {
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(0, 0, T, H);
        // 鉄の輪と、垂れた鎖
        g.strokeStyle = '#6a6070';
        g.lineWidth = 2;
        g.beginPath(); g.arc(T / 2, 22, 5, 0, Math.PI * 2); g.stroke();
        for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(T / 2 + (k % 2 ? 1 : -1), 31 + k * 5, 2, 3, 0, 0, Math.PI * 2); g.stroke(); }
        if (v % 2) { g.fillStyle = 'rgba(255,79,163,0.35)'; heart(g, T / 2 - 4, 12); }
        break;
      }
      case 'board': {
        g.fillStyle = '#1e3028';
        g.fillRect(6, 12, T - 12, H - 34);
        g.strokeStyle = '#6b4a32';
        g.lineWidth = 3;
        g.strokeRect(6, 12, T - 12, H - 34);
        g.strokeStyle = 'rgba(244,236,255,0.6)';
        g.lineWidth = 1;
        if (v % 2) { g.beginPath(); g.arc(T / 2, 12 + (H - 34) / 2, 12, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(T / 2 - 10, 12 + (H - 34) / 2 + 6); g.lineTo(T / 2, 12 + (H - 34) / 2 - 11); g.lineTo(T / 2 + 10, 12 + (H - 34) / 2 + 6); g.closePath(); g.stroke(); }
        else { g.fillStyle = 'rgba(255,159,208,0.7)'; heart(g, 14, 20); heart(g, 34, 30); g.fillStyle = 'rgba(244,236,255,0.6)'; g.fillRect(12, 38, 30, 1); g.fillRect(12, 42, 22, 1); }
        break;
      }
      case 'glass': {
        const ww = 18;
        const wx = Math.round(T / 2 - ww / 2);
        const cols = ['#ff7ac0', '#c98aff', '#ffd36b', '#8fd0ff'];
        for (let y = 14; y < H - 20; y += 4) for (let x = 0; x < ww; x += 4) {
          g.globalAlpha = 0.8;
          g.fillStyle = cols[(x / 4 + y / 4 + v) % cols.length];
          g.fillRect(wx + x, y, 4, 4);
        }
        g.globalAlpha = 1;
        g.fillStyle = '#1a0a12';
        for (let x = 0; x <= ww; x += 6) g.fillRect(wx + x, 14, 1, H - 34);
        g.fillRect(wx - 1, 12, ww + 2, 2);
        g.fillStyle = '#ff4f9a';
        heart(g, T / 2 - 4, 30);
        break;
      }
      case 'tank': {
        // 鉄の壁に、ガラスのタンク。中は桃色の液（壁ごとに、たまり方が違う）
        g.fillStyle = '#2e262c';
        g.fillRect(0, 0, T, H);
        g.fillStyle = 'rgba(255,255,255,0.05)';
        for (let x = 0; x < T; x += 16) g.fillRect(x, 0, 1, H);
        const tx = 12;
        const tw = T - 24;
        const ty = 10;
        const th = H - 30;
        g.fillStyle = 'rgba(200,220,255,0.12)';
        g.fillRect(tx, ty, tw, th);
        const lv = 0.25 + 0.6 * tileHash(v, 3, 3301);
        const gr = g.createLinearGradient(0, ty + th * (1 - lv), 0, ty + th);
        gr.addColorStop(0, '#ffb3d9'); gr.addColorStop(1, '#e05a9a');
        g.fillStyle = gr;
        g.fillRect(tx, ty + th * (1 - lv), tw, th * lv);
        g.fillStyle = 'rgba(255,255,255,0.5)';
        for (let k = 0; k < 4; k++) g.fillRect(tx + 3 + Math.floor(tileHash(k, v, 3302) * (tw - 6)), ty + th * (1 - lv) + 4 + Math.floor(tileHash(v, k, 3303) * th * lv * 0.8), 2, 2);
        g.fillStyle = 'rgba(255,255,255,0.25)';
        g.fillRect(tx + 2, ty, 2, th);
        g.strokeStyle = '#8a7a82';
        g.lineWidth = 2;
        g.strokeRect(tx, ty, tw, th);
        for (let k = 1; k < 5; k++) { g.fillStyle = '#c9b8c0'; g.fillRect(tx + tw - 5, ty + (th * k) / 5, 5, 1); }   // 目盛り
        g.fillStyle = '#5a4a52';   // 下へ伸びる管
        g.fillRect(T / 2 - 2, ty + th, 4, H - ty - th);
        break;
      }
      case 'flesh': case 'womb': {
        // 肉の壁：桃色〜赤の肉。太い血管・ひだ・濡れた光。胎内は濃く、まん中に光るハート
        const womb = style === 'womb';
        const gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, womb ? '#8a1a44' : '#9a3a52');
        gr.addColorStop(0.5, womb ? '#b02a5a' : '#c0506a');
        gr.addColorStop(1, womb ? '#5a0c2a' : '#6a2034');
        g.fillStyle = gr;
        g.fillRect(0, 0, T, H);
        // ひだ（横に、ゆるく波打つ）
        for (let k = 0; k < 5; k++) {
          const y0 = 8 + k * 14 + tileHash(k, v, 3401) * 4;
          g.strokeStyle = 'rgba(60,0,20,0.35)';
          g.lineWidth = 3;
          g.beginPath(); g.moveTo(0, y0); g.bezierCurveTo(T * 0.3, y0 - 5, T * 0.6, y0 + 6, T, y0 - 1); g.stroke();
          g.strokeStyle = 'rgba(255,190,210,0.25)';
          g.lineWidth = 1;
          g.beginPath(); g.moveTo(0, y0 - 2); g.bezierCurveTo(T * 0.3, y0 - 7, T * 0.6, y0 + 4, T, y0 - 3); g.stroke();
        }
        // 血管（縦に枝分かれ）
        g.strokeStyle = womb ? 'rgba(70,0,40,0.6)' : 'rgba(90,10,50,0.5)';
        g.lineWidth = 2;
        const vx = 10 + tileHash(v, 1, 3402) * (T - 20);
        g.beginPath(); g.moveTo(vx, 0); g.bezierCurveTo(vx + 8, H * 0.3, vx - 10, H * 0.6, vx + 4, H); g.stroke();
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(vx + 3, H * 0.35); g.quadraticCurveTo(vx + 16, H * 0.45, vx + 22, H * 0.6); g.stroke();
        // 濡れた光（しずく）
        g.fillStyle = 'rgba(255,230,240,0.45)';
        for (let k = 0; k < 5; k++) { const dx = Math.floor(tileHash(k, v, 3403) * (T - 4)); const dy = Math.floor(tileHash(v, k, 3404) * (H - 10)); g.fillRect(dx, dy, 3, 2); g.fillRect(dx + 1, dy + 2, 1, 3 + (k % 3)); }
        if (!womb && v === 2) {
          // 唇のような、縦のひだ（少し開いている）
          g.fillStyle = '#5a0c24';
          g.beginPath(); g.ellipse(T / 2, H * 0.45, 5, 13, 0, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#ff8fb0';
          g.lineWidth = 2;
          g.beginPath(); g.ellipse(T / 2, H * 0.45, 6, 14, 0, 0, Math.PI * 2); g.stroke();
        }
        if (womb && (v === 0 || v === 3)) {
          g.fillStyle = 'rgba(255,79,138,0.35)';
          g.beginPath(); g.arc(T / 2, H * 0.42, 14, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#ffd6e4';
          heart(g, T / 2 - 4, H * 0.42 - 4);
        }
        g.fillStyle = 'rgba(40,0,15,0.4)';
        g.fillRect(0, H - 8, T, 8);
        break;
      }
      default: break;
    }
  });
}
function heart(g, x, y) {
  g.fillRect(x, y, 3, 3); g.fillRect(x + 5, y, 3, 3); g.fillRect(x, y + 2, 8, 3); g.fillRect(x + 1, y + 5, 6, 1); g.fillRect(x + 2, y + 6, 4, 1); g.fillRect(x + 3, y + 7, 2, 1);
}
/** 肉の壁の上面（2026-12-05） */
function fleshCap(T) {
  return cached(`bCapFlesh:${T}`, T, T, (g) => {
    g.fillStyle = '#5a1428';
    g.fillRect(0, 0, T, T);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = tileHash(i, 1, 3501) < 0.5 ? 'rgba(30,0,10,0.3)' : 'rgba(255,150,190,0.12)';
      g.fillRect(Math.floor(tileHash(i, 2, 3502) * T), Math.floor(tileHash(i, 3, 3503) * T), 3, 3);
    }
  });
}

function capTop(T) {
  return cached(`bCap:${T}`, T, T, (g) => {
    g.fillStyle = '#1e1226';
    g.fillRect(0, 0, T, T);
    for (let i = 0; i < 50; i++) {
      g.fillStyle = tileHash(i, 1, 1901) < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(220,170,255,0.05)';
      g.fillRect(Math.floor(tileHash(i, 2, 1902) * T), Math.floor(tileHash(i, 3, 1903) * T), 2, 2);
    }
  });
}

/** 壁 1 マス（鏡も） */
export function drawBrothelWallPersp(g, map, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, WH = 120, grand = false, style = 'stone' } = {}) {
  if (!canMake()) return;
  const v = Math.floor(tileHash(x, y, 31) * 6);
  // 2026-12-04：GPU が使えれば、壁は GPU にためる（ui/glScene.js）。鏡は 2D のまま（ためた壁を貼ってから、上に）
  const opts = { time, alpha, dim, WH, faceImg: roomWall(T, v, style), capImg: style === 'flesh' || style === 'womb' ? fleshCap(T) : capTop(T) };   // 部屋ごとの壁（2026-12-05）
  if (!(glSceneActive() && drawWallGL(map, x, y, T, P, cam, opts))) drawWallPersp(g, map, x, y, T, P, cam, opts);
  const mirror = map.decoAt?.(x, y) === DECO.MIRROR;
  if (!mirror || map.tileAt(x, y + 1) === TILE.WALL) return;
  glSceneFlush(g);
  // 鏡：手前の面に、金の枠。大きな姿見は、壁より背が高い
  //   2026-12-05：壁の面に合わせた四隅で描く（前は、上の左と下の右を結んだ四角で、壁の面からずれて傾いて見えた）
  const x0 = x * T - cam.x;
  const yF = (y + 1) * T - cam.y + 0.5;
  const top = grand ? WH * 1.35 : WH * 0.86;
  const bot = grand ? 2 : WH * 0.18;
  const quad = (l, r, hT, hB) => [P.ground(x0 + l, yF, hT), P.ground(x0 + r, yF, hT), P.ground(x0 + r, yF, hB), P.ground(x0 + l, yF, hB)];
  const path = (q) => { g.beginPath(); g.moveTo(q[0].x, q[0].y); for (let i = 1; i < 4; i++) g.lineTo(q[i].x, q[i].y); g.closePath(); };
  const outer = quad(6, T - 6, top, bot);
  const inner = quad(10, T - 10, top - 4, bot + 4);
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  g.fillStyle = '#ffd36b';
  path(outer);
  g.fill();
  const iy = Math.min(inner[0].y, inner[1].y);
  const ih = Math.max(inner[2].y, inner[3].y) - iy;
  const ix = Math.min(inner[0].x, inner[3].x);
  const iw = Math.max(inner[1].x, inner[2].x) - ix;
  const gr = g.createLinearGradient(0, iy, 0, iy + ih);
  gr.addColorStop(0, '#ffe6f3');
  gr.addColorStop(0.5, '#c9b8ff');
  gr.addColorStop(1, '#8f7fd8');
  g.fillStyle = gr;
  path(inner);
  g.fill();
  // 光の筋（ゆっくり流れる）
  const k = ((time * 0.35 + tileHash(x, y, 3)) % 1.6) - 0.3;
  const s0 = outer[0].s;
  g.save();
  path(inner);
  g.clip();
  g.fillStyle = 'rgba(255,255,255,0.45)';
  const lx = ix + k * iw * 1.4;
  g.beginPath();
  g.moveTo(lx, iy); g.lineTo(lx + 8 * s0, iy); g.lineTo(lx - 12 * s0, iy + ih); g.lineTo(lx - 20 * s0, iy + ih);
  g.closePath();
  g.fill();
  g.restore();
  if (grand) {
    const hx = (outer[0].x + outer[1].x) / 2;
    const hy = Math.min(outer[0].y, outer[1].y);
    g.fillStyle = '#ff4f9a';
    g.fillRect(hx - 6 * s0, hy - 10 * s0, 5 * s0, 5 * s0);
    g.fillRect(hx + 1 * s0, hy - 10 * s0, 5 * s0, 5 * s0);
    g.fillRect(hx - 4 * s0, hy - 5 * s0, 8 * s0, 4 * s0);
  }
  if (dim) { g.fillStyle = 'rgba(0,0,0,0.5)'; path(outer); g.fill(); }
  g.restore();
}

/** 寝室の扉（閉じている）：立った両開きの扉。2026-12-05：淫魔城の、黒紫の木に黒い鉄の飾り（上がとがったアーチ） */
function doorSprite(T) {
  return cached(`bDoor2:${T}`, T, 96, (g) => {
    g.fillStyle = '#2a0818';
    g.fillRect(2, 0, T - 4, 96);
    g.fillStyle = '#c9a24a';
    g.fillRect(2, 0, T - 4, 4);
    for (const dx of [6, T / 2 + 1]) {
      const gr = g.createLinearGradient(dx, 0, dx + T / 2 - 7, 0);
      gr.addColorStop(0, '#5a2a5e');
      gr.addColorStop(1, '#3a1a40');
      g.fillStyle = gr;
      g.fillRect(dx, 6, T / 2 - 7, 88);
      g.fillStyle = '#16101a';   // 黒い鉄の帯
      g.fillRect(dx, 24, T / 2 - 7, 3);
      g.fillRect(dx, 70, T / 2 - 7, 3);
      g.fillStyle = '#ff8fc0';
      g.fillRect(dx + 4, 12, T / 2 - 15, 2);
      g.strokeStyle = 'rgba(255,143,192,0.35)';
      g.lineWidth = 1;
      g.strokeRect(dx + 4, 20, T / 2 - 15, 30);
      g.strokeRect(dx + 4, 56, T / 2 - 15, 30);
    }
    g.fillStyle = '#ffd36b';
    g.fillRect(T / 2 - 6, 50, 3, 8);
    g.fillRect(T / 2 + 3, 50, 3, 8);
    // 扉の上のハート
    g.fillStyle = '#ff4f9a';
    g.fillRect(T / 2 - 5, 1, 4, 3); g.fillRect(T / 2 + 1, 1, 4, 3);
  });
}
export function drawRoomDoorPersp(g, x, y, T, P, cam, { alpha = 1, dim = false } = {}) {
  const q = P.ground(x * T + T / 2 - cam.x, y * T + T * 0.55 - cam.y);
  const w = T * q.s;
  const h = 96 * q.s * 1.1;
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  g.drawImage(doorSprite(T), q.x - w / 2, q.y - h, w, h);
  if (dim) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(q.x - w / 2, q.y - h, w, h); }
  g.restore();
}
