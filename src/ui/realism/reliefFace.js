// File: src/ui/realism/reliefFace.js
// 本物らしい床と壁：段の面の石積み（石・れんが・タイル・本）
import { canMake } from '../../core/util.js';
import { art } from '../dungeonRealism.js';
import { tileHash } from '../mapRealism.js';
import { heartPath } from '../voidScenery.js';

/**
 * 高台の手前・横の面に貼る絵（幅 T・高さ 2 段ぶん）。段の数の半分だけ重ねて貼る（stories）。
 *   左右のはしでつながる（となりのマスと続く）。切り石ごとに色むら・上と左の面取りの光・下と右の陰・欠け・苔
 */
export function reliefFaceArt(look, T, RH) {
  if (!canMake() || !look) return null;
  const H = Math.round(RH * 2);
  if (look.face === 'brick') return art(`reliefB:${look.stone.join()}:${T}:${H}`, T, H, (g) => brickFace(g, look, T, H));
  if (look.face === 'tile') return art(`reliefT:${look.stone.join()}:${T}:${H}`, T, H, (g) => tileFace(g, look, T, H));
  if (look.face === 'books') return art(`reliefK:${look.stone.join()}:${T}:${H}`, T, H, (g) => booksFace(g, look, T, H));
  return art(`relief:${look.stone.join()}:${T}:${H}`, T, H, (g) => {
    g.fillStyle = look.mortar;
    g.fillRect(0, 0, T, H);
    const rows = 4;
    const rh = H / rows;
    const bw = T / 2;
    for (let r = 0; r < rows; r++) {
      const y0 = r * rh;
      const off = r % 2 ? bw / 2 : 0;
      for (let k = -1; k < 3; k++) {
        const x0 = off + k * bw;
        const v = tileHash(r, k + 7, 9101);
        const col = look.stone[Math.floor(v * look.stone.length)];
        for (const sx of [x0, x0 - T, x0 + T]) {   // 左右のはしで、つながるように
          if (sx + bw < 0 || sx > T) continue;
          const ax = sx + 1, ay = y0 + 1, w = bw - 2, h = rh - 2;
          g.fillStyle = col;
          g.fillRect(ax, ay, w, h);
          // 石の面の、ゆるいふくらみ（まん中が少し明るい）
          const gr = g.createLinearGradient(0, ay, 0, ay + h);
          gr.addColorStop(0, 'rgba(255,240,255,0.10)');
          gr.addColorStop(0.5, 'rgba(255,240,255,0.02)');
          gr.addColorStop(1, 'rgba(10,0,20,0.22)');
          g.fillStyle = gr;
          g.fillRect(ax, ay, w, h);
          g.fillStyle = 'rgba(255,236,255,0.28)';   // 上と左の面取り
          g.fillRect(ax, ay, w, 1);
          g.fillStyle = 'rgba(255,236,255,0.14)';
          g.fillRect(ax, ay, 1, h);
          g.fillStyle = 'rgba(8,0,18,0.5)';   // 下と右の陰
          g.fillRect(ax, ay + h - 1.5, w, 1.5);
          g.fillStyle = 'rgba(8,0,18,0.3)';
          g.fillRect(ax + w - 1, ay, 1, h);
          for (let d = 0; d < 6; d++) {   // ざらつき
            const px = ax + tileHash(r * 9 + d, k, 9102) * w;
            const py = ay + tileHash(k * 5 + d, r, 9103) * h;
            g.fillStyle = d % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.18)';
            g.fillRect(px, py, 1.5, 1);
          }
          if (v > 0.78) {   // 欠け（角が落ちて、奥の暗さ）
            g.fillStyle = 'rgba(10,0,20,0.55)';
            g.beginPath(); g.moveTo(ax + w, ay); g.lineTo(ax + w - 5, ay); g.lineTo(ax + w, ay + 4); g.closePath(); g.fill();
          }
        }
      }
    }
    // 下の段の目地に、苔と桃色の小さな花（下ほど湿る）
    for (let d = 0; d < 7; d++) {
      const px = tileHash(d, 3, 9104) * T;
      const py = H - 1 - tileHash(3, d, 9105) * rh * 0.8;
      g.fillStyle = d % 3 === 0 ? 'rgba(255,140,200,0.55)' : 'rgba(90,120,80,0.45)';
      g.fillRect(px, py, d % 3 === 0 ? 1.5 : 2.5, 1.5);
    }
    const wet = g.createLinearGradient(0, H * 0.55, 0, H);
    wet.addColorStop(0, 'rgba(10,0,24,0)');
    wet.addColorStop(1, 'rgba(10,0,24,0.28)');
    g.fillStyle = wet;
    g.fillRect(0, H * 0.55, T, H * 0.45);
  });
}

/** 牢の荒い石積み：大きく不ぞろいな石・深い目地・鉄の輪と、そこから垂れる錆・しみ出した水の筋 */
function brickFace(g, look, T, H) {
  g.fillStyle = look.mortar;
  g.fillRect(0, 0, T, H);
  const rows = 3;
  const rh = H / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    // 石の幅は、行ごとに不ぞろい（2〜3 個。はしでつながる）
    const n = 2 + (r % 2);
    const cuts = [0];
    for (let k = 1; k < n; k++) cuts.push(Math.round((k / n + (tileHash(r, k, 9111) - 0.5) * 0.18) * T));
    cuts.push(T);
    const off = r % 2 ? Math.round(T * 0.3) : 0;
    for (let k = 0; k < n; k++) {
      const v = tileHash(r, k, 9112);
      const col = look.stone[Math.floor(v * look.stone.length)];
      const w = cuts[k + 1] - cuts[k] - 3;
      for (const sx of [cuts[k] + off, cuts[k] + off - T]) {
        const ax = sx + 1.5, ay = y0 + 1.5, hh = rh - 3;
        if (ax > T || ax + w < 0) continue;
        g.fillStyle = col;
        g.beginPath();   // 角の欠けた、いびつな石
        g.moveTo(ax + 2, ay); g.lineTo(ax + w - 1, ay + 1); g.lineTo(ax + w, ay + hh - 2); g.lineTo(ax + w - 3, ay + hh); g.lineTo(ax + 1, ay + hh - 1); g.lineTo(ax, ay + 3); g.closePath();
        g.fill();
        const gr = g.createLinearGradient(0, ay, 0, ay + hh);
        gr.addColorStop(0, 'rgba(235,225,255,0.12)');
        gr.addColorStop(1, 'rgba(0,0,10,0.3)');
        g.fillStyle = gr;
        g.fill();
        g.fillStyle = 'rgba(230,220,255,0.2)';
        g.fillRect(ax + 2, ay, w - 3, 1);
        for (let d = 0; d < 9; d++) {   // あばた
          g.fillStyle = d % 3 ? 'rgba(0,0,8,0.25)' : 'rgba(255,255,255,0.07)';
          g.fillRect(ax + tileHash(r * 7 + d, k, 9113) * w, ay + tileHash(k * 3 + d, r, 9114) * hh, 2, 1.5);
        }
      }
    }
  }
  // 鉄の輪（上の段）と、そこから垂れる錆
  const rx = T * (0.3 + 0.4 * tileHash(5, 5, 9115));
  const rust = g.createLinearGradient(0, rh * 0.6, 0, H);
  rust.addColorStop(0, 'rgba(150,70,40,0.5)');
  rust.addColorStop(1, 'rgba(120,50,30,0)');
  g.fillStyle = rust;
  g.fillRect(rx - 2, rh * 0.6, 4, H * 0.7);
  g.fillRect(rx + 3, rh * 0.8, 2, H * 0.4);
  g.strokeStyle = '#2a2430';
  g.lineWidth = 2.2;
  g.beginPath(); g.ellipse(rx, rh * 0.62, 4.5, 5.5, 0, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(190,180,210,0.45)';
  g.lineWidth = 0.8;
  g.beginPath(); g.ellipse(rx, rh * 0.62, 4.5, 5.5, 0, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
  g.fillStyle = '#2a2430';
  g.fillRect(rx - 2, rh * 0.62 - 7.5, 4, 3);
  // しみ出した水の筋（下ほど濃く、ぬれて光る）
  for (let k = 0; k < 3; k++) {
    const x = tileHash(k, 9, 9116) * T;
    const wg = g.createLinearGradient(0, 0, 0, H);
    wg.addColorStop(0, 'rgba(10,6,20,0)');
    wg.addColorStop(1, 'rgba(10,6,20,0.35)');
    g.fillStyle = wg;
    g.fillRect(x, H * (0.2 + 0.3 * tileHash(9, k, 9117)), 2.5, H);
    g.fillStyle = 'rgba(200,200,255,0.12)';
    g.fillRect(x + 0.5, H * 0.75, 1, H * 0.25);
  }
  const wet = g.createLinearGradient(0, H * 0.5, 0, H);
  wet.addColorStop(0, 'rgba(6,4,16,0)');
  wet.addColorStop(1, 'rgba(6,4,16,0.4)');
  g.fillStyle = wet;
  g.fillRect(0, H * 0.5, T, H * 0.5);
}
/** 浴場の釉薬のタイル：白桃色の四角いタイル（照りと目地）。上に桃色の帯とハートのタイル、下は湯気の水滴とぬれ */
function tileFace(g, look, T, H) {
  g.fillStyle = look.mortar;
  g.fillRect(0, 0, T, H);
  const n = 4;
  const s = T / n;
  const rows = Math.ceil(H / s);
  for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
    const x = c * s, y = r * s;
    const band = r === 1;
    const v = tileHash(r, c, 9121);
    g.fillStyle = band ? (c % 2 ? '#e88ab4' : '#f4a6c8') : look.stone[Math.floor(v * look.stone.length)];
    g.fillRect(x + 1, y + 1, s - 2, s - 2);
    const gr = g.createLinearGradient(x, y, x + s, y + s);   // 釉薬の照り（左上が明るい）
    gr.addColorStop(0, 'rgba(255,255,255,0.45)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.08)');
    gr.addColorStop(1, 'rgba(120,60,90,0.18)');
    g.fillStyle = gr;
    g.fillRect(x + 1, y + 1, s - 2, s - 2);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(x + 2.5, y + 2.5, s * 0.3, 1);
    if (band && c % 2 === 0) { g.fillStyle = '#fff0f6'; heartPath(g, x + s / 2, y + s / 2, s * 0.2); g.fill(); }
  }
  // 湯気の水滴（下ほど多い）と、ぬれた照り
  for (let d = 0; d < 16; d++) {
    const x = tileHash(d, 1, 9122) * T, y = H * (0.35 + 0.65 * tileHash(1, d, 9123));
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillRect(x, y, 1.2, 1.6);
    g.fillStyle = 'rgba(120,60,90,0.25)';
    g.fillRect(x, y + 1.6, 1.2, 0.8);
  }
  const wet = g.createLinearGradient(0, H * 0.6, 0, H);
  wet.addColorStop(0, 'rgba(160,80,120,0)');
  wet.addColorStop(1, 'rgba(160,80,120,0.22)');
  g.fillStyle = wet;
  g.fillRect(0, H * 0.6, T, H * 0.4);
}
/** 本棚の面：木の枠と棚板。背表紙（色・幅・高さ・金の帯がばらばら。ところどころ傾き、抜けた所） */
function booksFace(g, look, T, H) {
  g.fillStyle = look.mortar;
  g.fillRect(0, 0, T, H);
  const shelves = 3;
  const sh = H / shelves;
  const COL = ['#8a2a3a', '#2e4a6e', '#3a5a3a', '#6a3a6a', '#a8743a', '#c24a7a', '#4a3a2a', '#2a5a5a', '#9a5a2a'];
  for (let r = 0; r < shelves; r++) {
    const y1 = (r + 1) * sh - 3;   // 棚板の上
    const ib = g.createLinearGradient(0, r * sh, 0, y1);   // 棚の奥の暗さ
    ib.addColorStop(0, '#120a06');
    ib.addColorStop(1, '#24160c');
    g.fillStyle = ib;
    g.fillRect(2, r * sh, T - 4, sh - 3);
    let x = 3;
    let k = 0;
    while (x < T - 4) {
      const bw = 2.5 + tileHash(r, k, 9131) * 3.5;
      if (x + bw > T - 3) break;
      if (tileHash(k, r, 9132) < 0.07) { x += bw + 1; k++; continue; }   // 抜けた所
      const bh = sh * (0.62 + 0.3 * tileHash(r * 3, k, 9133));
      const col = COL[Math.floor(tileHash(k, r * 5, 9134) * COL.length)];
      const lean = tileHash(r, k * 7, 9135) < 0.08 ? 2.5 : 0;
      g.save();
      g.translate(x + bw / 2, y1);
      if (lean) g.rotate(0.22);
      g.fillStyle = col;
      g.fillRect(-bw / 2, -bh, bw, bh);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(-bw / 2, -bh, 0.8, bh);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(bw / 2 - 0.8, -bh, 0.8, bh);
      if (tileHash(k, r, 9136) < 0.55) { g.fillStyle = 'rgba(230,190,90,0.8)'; g.fillRect(-bw / 2, -bh + 2.5, bw, 1); g.fillRect(-bw / 2, -4, bw, 1); }
      g.restore();
      x += bw + (lean ? 2 : 0.4);
      k++;
    }
    // 棚板
    g.fillStyle = '#7a5434';
    g.fillRect(0, y1, T, 3);
    g.fillStyle = 'rgba(255,220,170,0.35)';
    g.fillRect(0, y1, T, 0.8);
  }
  // 枠の柱（左右）
  for (const x of [0, T - 2.5]) {
    g.fillStyle = '#5e3e26';
    g.fillRect(x, 0, 2.5, H);
    g.fillStyle = 'rgba(255,220,170,0.2)';
    g.fillRect(x, 0, 0.8, H);
  }
}
