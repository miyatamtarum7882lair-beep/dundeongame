// File: src/ui/districtWalls.js
// ステージ 3（淫魔の繁華街）の壁の正面を、街区ごとに作り込む（2026-11-29）。
//   噴水の広場：切り石の壁・軒の飾り・灯りのともったアーチ窓・花の箱
//   雨の裏通り：濡れたレンガ・流れ落ちる雨筋・雨どい・ちらつくネオン看板・室外機
//   スラム街：はがれた漆喰・のぞくレンガ・落書きのハート・錆びた配管・板を打ちつけた窓
//   地下のクラブ：黒いつやの壁板・光るネオン管・スピーカー・ポスター
//   酒場：木目の板壁・梁・壁のランプ・酒瓶の棚
//   カジノ：金の模様の赤い壁紙・金の縁・腰板・燭台
//   となりのマスとつながって見えるよう、模様はマスの x・y で決まる（同じ場所は、いつも同じ）
const hash = (x, y, k = 0) => {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(k | 0, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const NEON = ['#ff5fd2', '#b46bff', '#ff8fe0', '#7f9cff', '#ffd36b', '#5fffd2'];
const shade = (v) => (v < 0.5 ? `rgba(0,0,0,${(0.06 + 0.16 * v).toFixed(3)})` : `rgba(255,240,255,${(0.02 + 0.06 * (v - 0.5)).toFixed(3)})`);

/** 正面の壁を描いたら true（この街区の作り込みが無ければ false） */
export function drawRichDistrictWall(g, T, x, y, terrain, time) {
  const f = WALLS[terrain];
  if (!f) return false;
  const px = x * T;
  const py = y * T;
  g.save();
  f(g, T, x, y, px, py, time);
  // 足元の影と、上のふちの光（どの壁も）
  const foot = g.createLinearGradient(0, py + T - 16, 0, py + T);
  foot.addColorStop(0, 'rgba(0,0,0,0)');
  foot.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = foot;
  g.fillRect(px, py + T - 16, T, 16);
  g.restore();
  return true;
}

/** レンガ・石を積む（行の高さ h・幅 w。行ごとに半分ずらす） */
function masonry(g, T, x, y, px, py, top, bottom, h, w, base, k) {
  g.fillStyle = base;
  g.fillRect(px, py + top, T, bottom - top);
  for (let r = 0, yy = top; yy < bottom; r++, yy += h) {
    const off = (r + y) % 2 ? w / 2 : 0;
    for (let xx = -off; xx < T; xx += w) {
      const gx = Math.floor((px + xx) / w);
      g.fillStyle = shade(hash(gx, y * 8 + r, k));
      g.fillRect(px + Math.max(0, xx), py + yy, Math.min(w, T - xx, xx + w), Math.min(h, bottom - yy));
      g.fillStyle = 'rgba(0,0,0,0.38)';   // 目地（縦）
      if (xx > 0) g.fillRect(px + xx, py + yy, 1, Math.min(h, bottom - yy));
    }
    g.fillStyle = 'rgba(0,0,0,0.38)';   // 目地（横）
    g.fillRect(px, py + yy, T, 1);
    g.fillStyle = 'rgba(255,240,255,0.06)';
    g.fillRect(px, py + yy + 1, T, 1);
  }
}

const WALLS = {
  // ---- 噴水の広場：切り石・軒・アーチ窓 ----
  plaza(g, T, x, y, px, py, time) {
    masonry(g, T, x, y, px, py, 10, T, 13, 26, '#5a5070', 1);
    // 軒の飾り（明るい石の帯と、その下の影）
    g.fillStyle = '#7a6e96';
    g.fillRect(px, py, T, 8);
    g.fillStyle = '#9a8eb8';
    g.fillRect(px, py, T, 2);
    for (let i = 0; i < 4; i++) { g.fillStyle = '#5e5478'; g.fillRect(px + 4 + i * 16, py + 8, 8, 3); }
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(px, py + 11, T, 3);
    const r = hash(x, y, 2);
    if (r < 0.5) {
      // アーチ窓：石の枠・暖かい灯り・カーテンの影・窓台
      const wx = px + 16;
      const wy = py + 18;
      const ww = 32;
      const wh = 30;
      g.fillStyle = '#8a7ea8';
      g.beginPath();
      g.moveTo(wx - 3, wy + wh + 2);
      g.lineTo(wx - 3, wy + 10);
      g.arc(wx + ww / 2, wy + 10, ww / 2 + 3, Math.PI, 0);
      g.lineTo(wx + ww + 3, wy + wh + 2);
      g.fill();
      const lit = hash(x, y, 3) < 0.75;
      const flick = 0.85 + 0.15 * Math.sin(time * 3 + x * 2);
      const glass = g.createLinearGradient(0, wy, 0, wy + wh);
      glass.addColorStop(0, lit ? `rgba(255,214,150,${flick.toFixed(3)})` : '#1c1626');
      glass.addColorStop(1, lit ? `rgba(255,140,190,${(0.9 * flick).toFixed(3)})` : '#120e1a');
      g.fillStyle = glass;
      g.beginPath();
      g.moveTo(wx, wy + wh);
      g.lineTo(wx, wy + 10);
      g.arc(wx + ww / 2, wy + 10, ww / 2, Math.PI, 0);
      g.lineTo(wx + ww, wy + wh);
      g.fill();
      if (lit) {
        // カーテン（両わき）と、窓辺の人影（ときどき）
        g.fillStyle = 'rgba(150,30,80,0.55)';
        g.fillRect(wx, wy + 4, 7, wh - 4);
        g.fillRect(wx + ww - 7, wy + 4, 7, wh - 4);
        if (hash(x, y, 4) < 0.3) {
          g.fillStyle = 'rgba(40,10,30,0.6)';
          g.beginPath();
          g.arc(wx + ww / 2, wy + 14, 4, 0, Math.PI * 2);
          g.fill();
          g.fillRect(wx + ww / 2 - 5, wy + 18, 10, wh - 18);
        }
        g.fillStyle = 'rgba(255,200,150,0.12)';   // 壁にこぼれる光
        g.fillRect(wx - 6, wy + wh, ww + 12, 8);
      }
      g.fillStyle = '#2c2638';
      g.fillRect(wx + ww / 2 - 1, wy + 2, 2, wh - 2);   // 窓の桟
      g.fillStyle = '#9a8eb8';
      g.fillRect(wx - 5, wy + wh + 1, ww + 10, 4);   // 窓台
      if (hash(x, y, 5) < 0.5) {   // 花の箱
        g.fillStyle = '#5a3a2a';
        g.fillRect(wx - 2, wy + wh + 5, ww + 4, 5);
        for (let i = 0; i < 6; i++) {
          g.fillStyle = ['#ff6fb5', '#ffd36b', '#ffffff'][Math.floor(hash(x + i, y, 6) * 3)];
          g.fillRect(wx + i * 6, wy + wh + 2 + Math.floor(hash(x, y + i, 7) * 3), 3, 3);
        }
      }
    } else if (r < 0.62) {
      // 貼り紙（はがれかけ）
      g.fillStyle = '#e8d8e8';
      g.fillRect(px + 20, py + 24, 20, 26);
      g.fillStyle = '#ff6fb5';
      g.fillRect(px + 23, py + 28, 14, 8);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(px + 23, py + 40, 12, 2);
      g.fillRect(px + 23, py + 44, 9, 2);
    }
    // 雨だれのしみ
    const st = g.createLinearGradient(0, py + 14, 0, py + T);
    st.addColorStop(0, 'rgba(0,0,0,0.12)');
    st.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = st;
    g.fillRect(px + Math.floor(hash(x, y, 8) * 48), py + 14, 6, T - 14);
  },

  // ---- 雨の裏通り：濡れたレンガ・雨筋・雨どい・ネオン・室外機 ----
  rain(g, T, x, y, px, py, time) {
    masonry(g, T, x, y, px, py, 0, T, 8, 16, '#3e3048', 11);
    // 濡れたつや（上から下へ、うすい光の帯）
    const wet = g.createLinearGradient(px, 0, px + T, 0);
    wet.addColorStop(0, 'rgba(180,200,255,0)');
    wet.addColorStop(0.5, 'rgba(180,200,255,0.06)');
    wet.addColorStop(1, 'rgba(180,200,255,0)');
    g.fillStyle = wet;
    g.fillRect(px, py, T, T);
    // 流れ落ちる雨筋
    for (let i = 0; i < 3; i++) {
      const sx = px + 6 + Math.floor(hash(x, y, 20 + i) * (T - 12));
      const ph = (time * (0.4 + hash(x, y, 30 + i) * 0.5) + hash(x, y, 40 + i)) % 1;
      g.fillStyle = 'rgba(170,200,255,0.18)';
      g.fillRect(sx, py, 1, T);
      g.fillStyle = 'rgba(220,235,255,0.65)';
      g.fillRect(sx - 1, py + ph * T, 3, 3);
    }
    const r = hash(x, y, 12);
    if (r < 0.16) {
      // 雨どい
      g.fillStyle = '#4a4a58';
      g.fillRect(px + 10, py, 6, T);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(px + 11, py, 1, T);
      g.fillStyle = '#3a3a46';
      g.fillRect(px + 8, py + 20, 10, 3);
      g.fillRect(px + 8, py + 46, 10, 3);
    } else if (r < 0.46) {
      // ネオン看板（ときどき、ちらつく）
      const c = NEON[Math.floor(hash(x, y, 13) * NEON.length)];
      const off = Math.sin(time * 9 + x * 3) > 0.93 && hash(x, y, 14) < 0.5;
      g.fillStyle = '#140c1a';
      g.fillRect(px + 8, py + 12, T - 16, 22);
      if (!off) {
        g.shadowColor = c;
        g.shadowBlur = 12;
        g.fillStyle = c;
        g.fillRect(px + 12, py + 16, T - 24, 2);
        g.fillRect(px + 12, py + 28, T - 24, 2);
        for (let i = 0; i < 3; i++) g.fillRect(px + 14 + i * 12, py + 20, 7, 6);
        g.shadowBlur = 0;
        g.fillStyle = `${c}33`;   // 濡れた壁に映る光
        g.fillRect(px + 4, py + 36, T - 8, 14);
      }
    } else if (r < 0.58) {
      // 室外機（しずくが垂れる）
      g.fillStyle = '#5a5e6a';
      g.fillRect(px + 14, py + 26, 36, 22);
      g.fillStyle = '#3a3e48';
      for (let i = 0; i < 5; i++) g.fillRect(px + 17 + i * 6, py + 29, 3, 16);
      const d = (time * 0.8 + hash(x, y, 15)) % 1;
      g.fillStyle = `rgba(200,220,255,${(0.8 * (1 - d)).toFixed(3)})`;
      g.fillRect(px + 30, py + 48 + d * 14, 2, 3);
    }
    // 足元の水たまりに映る、ネオンの色
    g.fillStyle = 'rgba(255,95,210,0.08)';
    g.fillRect(px, py + T - 6, T, 6);
  },

  // ---- スラム街：はがれた漆喰・レンガ・落書き・錆びた配管・板の窓 ----
  slum(g, T, x, y, px, py, time) {
    g.fillStyle = '#5a4c48';
    g.fillRect(px, py, T, T);
    for (let i = 0; i < 30; i++) {   // 漆喰のざらつき
      g.fillStyle = hash(x, y, 100 + i) < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,240,230,0.06)';
      g.fillRect(px + Math.floor(hash(x, y, 140 + i) * T), py + Math.floor(hash(x, y, 180 + i) * T), 2, 2);
    }
    if (hash(x, y, 1) < 0.55) {   // はがれて、レンガがのぞく
      const bx = Math.floor(hash(x, y, 2) * 28);
      const by = 8 + Math.floor(hash(x, y, 3) * 26);
      g.save();
      g.beginPath();
      g.ellipse(px + bx + 16, py + by + 10, 16, 10, 0.2, 0, Math.PI * 2);
      g.clip();
      masonry(g, T, x, y, px, py, 0, T, 7, 14, '#6a3a2e', 21);
      g.restore();
      g.strokeStyle = 'rgba(30,20,18,0.5)';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(px + bx + 16, py + by + 10, 16, 10, 0.2, 0, Math.PI * 2);
      g.stroke();
    }
    // ひび
    g.strokeStyle = 'rgba(20,10,10,0.45)';
    g.lineWidth = 1;
    g.beginPath();
    let cx = px + hash(x, y, 4) * T;
    let cy = py + 4;
    g.moveTo(cx, cy);
    for (let i = 0; i < 5; i++) { cx += (hash(x, y, 5 + i) - 0.5) * 16; cy += 10; g.lineTo(cx, cy); }
    g.stroke();
    const r = hash(x, y, 20);
    if (r < 0.3) {   // 落書きのハート（スプレー）
      g.strokeStyle = 'rgba(255,95,180,0.75)';
      g.lineWidth = 3;
      const hx = px + 32;
      const hy = py + 30;
      g.beginPath();
      g.moveTo(hx, hy + 10);
      g.bezierCurveTo(hx - 16, hy - 2, hx - 8, hy - 14, hx, hy - 5);
      g.bezierCurveTo(hx + 8, hy - 14, hx + 16, hy - 2, hx, hy + 10);
      g.stroke();
      g.fillStyle = 'rgba(255,95,180,0.5)';
      g.fillRect(hx - 1, hy + 10, 2, 8);   // 垂れたスプレー
    } else if (r < 0.5) {   // 板を打ちつけた窓
      g.fillStyle = '#1a1416';
      g.fillRect(px + 14, py + 14, 36, 30);
      for (let i = 0; i < 3; i++) {
        g.save();
        g.translate(px + 32, py + 20 + i * 9);
        g.rotate((hash(x, y, 30 + i) - 0.5) * 0.3);
        g.fillStyle = ['#7a5a3a', '#6a4a2e', '#8a6a48'][i];
        g.fillRect(-21, -3, 42, 7);
        g.fillStyle = '#2a2a2a';
        g.fillRect(-18, -1, 2, 2);
        g.fillRect(16, -1, 2, 2);
        g.restore();
      }
    } else if (r < 0.65) {   // 錆びた配管
      g.fillStyle = '#6a4a3a';
      g.fillRect(px, py + 22, T, 6);
      g.fillStyle = 'rgba(160,80,40,0.6)';
      g.fillRect(px + 12, py + 22, 10, 6);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(px, py + 23, T, 1);
      g.fillStyle = 'rgba(120,60,30,0.4)';   // 錆の垂れ
      g.fillRect(px + 16, py + 28, 3, 14 + Math.floor(hash(x, y, 31) * 10));
    }
  },

  // ---- 地下のクラブ：黒いつやの壁板・ネオン管・スピーカー・ポスター ----
  club(g, T, x, y, px, py, time) {
    g.fillStyle = '#120a18';
    g.fillRect(px, py, T, T);
    g.fillStyle = '#1c1224';
    g.fillRect(px + 2, py + 2, T / 2 - 3, T - 4);
    g.fillRect(px + T / 2 + 1, py + 2, T / 2 - 3, T - 4);
    const sheen = g.createLinearGradient(px, py, px + T, py + T);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.45, 'rgba(255,200,255,0.07)');
    sheen.addColorStop(0.55, 'rgba(255,200,255,0)');
    g.fillStyle = sheen;
    g.fillRect(px, py, T, T);
    // ネオン管（となりのマスとつながる 2 本。脈打つ）
    const c1 = NEON[Math.floor(hash(Math.floor(x / 3), y, 1) * NEON.length)];
    const c2 = NEON[Math.floor(hash(Math.floor(x / 3), y, 2) * NEON.length)];
    const beat = 0.7 + 0.3 * Math.sin(time * 4 + x * 0.6);
    g.shadowBlur = 14;
    g.globalAlpha = beat;
    g.shadowColor = c1;
    g.fillStyle = c1;
    g.fillRect(px, py + 10, T, 2);
    g.shadowColor = c2;
    g.fillStyle = c2;
    g.fillRect(px, py + T - 18, T, 2);
    g.globalAlpha = 1;
    g.shadowBlur = 0;
    const r = hash(x, y, 3);
    if (r < 0.25) {   // スピーカー
      g.fillStyle = '#08060a';
      g.fillRect(px + 14, py + 16, 36, 28);
      for (const [cx, cy, rr] of [[32, 24, 5], [32, 37, 8]]) {
        g.fillStyle = '#222';
        g.beginPath();
        g.arc(px + cx, py + cy, rr + Math.sin(time * 12) * 0.6, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#444';
        g.beginPath();
        g.arc(px + cx, py + cy, rr * 0.35, 0, Math.PI * 2);
        g.fill();
      }
    } else if (r < 0.45) {   // ポスター（桃色の、女の子の影）
      g.fillStyle = '#2a0e24';
      g.fillRect(px + 18, py + 16, 28, 30);
      g.fillStyle = '#ff5fd2';
      g.globalAlpha = 0.8;
      g.beginPath();
      g.arc(px + 32, py + 24, 4, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(px + 26, py + 44);
      g.quadraticCurveTo(px + 32, py + 26, px + 38, py + 44);
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = '#ffd36b';
      g.lineWidth = 1;
      g.strokeRect(px + 18.5, py + 16.5, 27, 29);
    }
  },

  // ---- 酒場：木目の板壁・梁・ランプ・酒瓶の棚 ----
  tavern(g, T, x, y, px, py, time) {
    const W = 16;
    for (let i = 0; i < T / W; i++) {
      const v = hash(x * 4 + i, y, 1);
      g.fillStyle = ['#5a3820', '#62402a', '#523218', '#6a4628'][Math.floor(v * 4)];
      g.fillRect(px + i * W, py, W, T);
      g.strokeStyle = 'rgba(30,15,5,0.35)';   // 木目
      g.lineWidth = 1;
      for (let k = 0; k < 2; k++) {
        const gx = px + i * W + 4 + k * 7;
        g.beginPath();
        g.moveTo(gx, py);
        g.bezierCurveTo(gx + 3 * Math.sin(v * 9 + k), py + 20, gx - 3, py + 40, gx + 2 * Math.cos(v * 7), py + T);
        g.stroke();
      }
      if (hash(x * 4 + i, y, 2) < 0.25) { g.fillStyle = 'rgba(20,10,4,0.6)'; g.beginPath(); g.ellipse(px + i * W + 8, py + 30 + v * 20, 3, 2, 0, 0, Math.PI * 2); g.fill(); }   // 節
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(px + i * W, py, 1, T);
    }
    // 梁
    g.fillStyle = '#3a2412';
    g.fillRect(px, py, T, 9);
    g.fillStyle = 'rgba(255,220,180,0.12)';
    g.fillRect(px, py, T, 2);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(px, py + 9, T, 3);
    const r = hash(x, y, 3);
    if (r < 0.2) {   // 壁のランプ：暖かい光が、ゆらぐ
      const fl = 0.85 + 0.15 * Math.sin(time * 8 + x) * Math.sin(time * 5.3);
      const glow = g.createRadialGradient(px + 32, py + 26, 2, px + 32, py + 26, 30);
      glow.addColorStop(0, `rgba(255,200,120,${(0.5 * fl).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = glow;
      g.fillRect(px, py, T, T);
      g.fillStyle = '#2a1a0a';
      g.fillRect(px + 30, py + 32, 4, 10);
      g.fillStyle = `rgba(255,220,140,${fl.toFixed(3)})`;
      g.fillRect(px + 27, py + 20, 10, 12);
      g.fillStyle = '#ffffff';
      g.fillRect(px + 31, py + 24, 2, 4);
    } else if (r < 0.45) {   // 酒瓶の棚
      g.fillStyle = '#2e1a0c';
      g.fillRect(px + 4, py + 38, T - 8, 4);
      g.fillRect(px + 4, py + 20, T - 8, 3);
      for (let i = 0; i < 6; i++) {
        const c = ['#3a7a4a', '#8a2a2a', '#c9a24a', '#5a3a8a'][Math.floor(hash(x, y, 10 + i) * 4)];
        const h = 10 + Math.floor(hash(x, y, 20 + i) * 6);
        g.fillStyle = c;
        g.fillRect(px + 7 + i * 9, py + 38 - h, 6, h);
        g.fillRect(px + 9 + i * 9, py + 38 - h - 4, 2, 4);
        g.fillStyle = 'rgba(255,255,255,0.3)';
        g.fillRect(px + 8 + i * 9, py + 38 - h + 2, 1, h - 4);
      }
    }
  },

  // ---- カジノ：赤い壁紙に金の模様・金の縁・腰板・燭台 ----
  casino(g, T, x, y, px, py, time) {
    g.fillStyle = '#5a1230';
    g.fillRect(px, py, T, T);
    // 金のダマスク模様（菱形とふくらみ）
    g.fillStyle = 'rgba(255,211,107,0.16)';
    for (const [cx, cy] of [[16, 16], [48, 16], [32, 34], [16, 52], [48, 52]]) {
      if (cy > T - 22) continue;
      g.beginPath();
      g.moveTo(px + cx, py + cy - 7);
      g.quadraticCurveTo(px + cx + 7, py + cy, px + cx, py + cy + 7);
      g.quadraticCurveTo(px + cx - 7, py + cy, px + cx, py + cy - 7);
      g.fill();
    }
    // 金の縁（上）
    g.fillStyle = '#b8902f';
    g.fillRect(px, py, T, 4);
    g.fillStyle = '#ffd36b';
    g.fillRect(px, py, T, 1);
    // 腰板（濃い木・金の線・はめ板）
    g.fillStyle = '#2a0e18';
    g.fillRect(px, py + T - 22, T, 22);
    g.fillStyle = '#b8902f';
    g.fillRect(px, py + T - 23, T, 2);
    g.strokeStyle = 'rgba(255,211,107,0.35)';
    g.lineWidth = 1;
    g.strokeRect(px + 5.5, py + T - 18.5, T / 2 - 9, 13);
    g.strokeRect(px + T / 2 + 3.5, py + T - 18.5, T / 2 - 9, 13);
    if (hash(x, y, 3) < 0.25) {   // 燭台
      const fl = 0.8 + 0.2 * Math.sin(time * 9 + x * 2);
      const glow = g.createRadialGradient(px + 32, py + 18, 2, px + 32, py + 18, 26);
      glow.addColorStop(0, `rgba(255,210,120,${(0.45 * fl).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255,210,120,0)');
      g.fillStyle = glow;
      g.fillRect(px, py, T, T);
      g.fillStyle = '#d8b04a';
      g.fillRect(px + 24, py + 30, 16, 3);
      g.fillRect(px + 31, py + 30, 2, 10);
      for (const cx of [26, 32, 38]) {
        g.fillStyle = '#fff4dc';
        g.fillRect(px + cx - 1, py + 22, 3, 8);
        g.fillStyle = `rgba(255,190,90,${fl.toFixed(3)})`;
        g.beginPath();
        g.ellipse(px + cx + 0.5, py + 19, 1.6, 3, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
};
