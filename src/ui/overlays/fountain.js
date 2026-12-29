// File: src/ui/overlays/fountain.js
// 捧げの泉
import { viewZoom } from '../viewZoom.js';
import { hose } from './shapes.js';
import { underAt } from '../../dungeon/levels.js';
import { clamp01 } from '../../core/util.js';

/** 捧げの泉 */
export function createFountainOverlay({ battleFx, B, combat, exploration, clock, cutBody, liftXY, depthAt, depthS, unitsAround, redrawUnit }) {
  /** 足もとの光と霧・床の紋の輪 */
  function drawGlow({ g, t, c, k, RX, RY }) {
    // ---- 足もとの光と霧 ----
    const glow = g.createRadialGradient(c.x, c.y, 6, c.x, c.y, RX * 1.6 + 20 * k);
    glow.addColorStop(0, `rgba(255, 120, 190, ${0.32 + 0.25 * k})`);
    glow.addColorStop(1, 'rgba(255, 120, 190, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.ellipse(c.x, c.y + 4, RX * 1.6 + 20 * k, RY * 1.6 + 10 * k, 0, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.06 + i / 4) % 1;
      const mx = c.x + Math.sin(t * 0.3 + i * 1.7) * RX * 0.9;
      const my = c.y + RY * 0.6 - u * 10;
      const mist = g.createRadialGradient(mx, my, 2, mx, my, 34);
      mist.addColorStop(0, `rgba(255, 210, 235, ${0.16 * Math.sin(Math.PI * u)})`);
      mist.addColorStop(1, 'rgba(255, 210, 235, 0)');
      g.fillStyle = mist;
      g.beginPath();
      g.ellipse(mx, my, 34, 16, 0, 0, Math.PI * 2);
      g.fill();
    }
    // ---- 床の紋の輪（ゆっくり回る） ----
    g.save();
    g.translate(c.x, c.y + 14);
    g.scale(1, 0.42);
    g.strokeStyle = `rgba(255, 140, 200, ${0.45 + 0.2 * k})`;
    g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, RX * 1.95, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255, 214, 120, 0.5)';
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, 0, RX * 1.78, 0, Math.PI * 2); g.stroke();
    g.rotate(-t * 0.1);
    g.font = `bold 16px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.fillStyle = i % 2 ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 111, 176, 0.85)';
      g.fillText('♥', Math.cos(a) * RX * 1.87, Math.sin(a) * RX * 1.87);
    }
    g.restore();
  }

  /** 下の池：大きなハートの石の池 */
  function drawLowerPool({ g, t, c, k, RX, RY, heart }) {
    // ---- 下の池：大きなハートの石の池（中の水盤から落ちた水を受ける） ----
    const ORX = RX * 1.45;
    const ORY = RY * 1.45;
    const oy = c.y + 14;
    g.fillStyle = '#2f1729';
    heart(c.x, oy + 9, ORX, ORY);
    g.fill();
    const orim = g.createLinearGradient(c.x, oy - ORY, c.x, oy + ORY);
    orim.addColorStop(0, '#f0cfe0');
    orim.addColorStop(0.55, '#c08fa9');
    orim.addColorStop(1, '#7f5068');
    g.fillStyle = orim;
    heart(c.x, oy, ORX, ORY);
    g.fill();
    g.strokeStyle = `rgba(255, 214, 120, ${0.8 + 0.15 * k})`;
    g.lineWidth = 2.5;
    heart(c.x, oy, ORX - 3, ORY - 2);
    g.stroke();
    const owater = g.createRadialGradient(c.x, oy, 6, c.x, oy, ORX);
    owater.addColorStop(0, `rgba(255, ${Math.round(170 - 50 * k)}, 215, 0.92)`);
    owater.addColorStop(1, `rgba(${Math.round(150 + 40 * k)}, 25, 100, 0.95)`);
    g.fillStyle = owater;
    heart(c.x, oy - 1, ORX - 10, ORY - 8);
    g.fill();
    // 下の池の波紋と、浮かぶ花びら
    g.save();
    heart(c.x, oy - 1, ORX - 10, ORY - 8);
    g.clip();
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.35 + i / 6) % 1;
      const rx0 = c.x + (i % 3 - 1) * RX * 0.75;
      const ry0 = oy + RY * 0.55 + (i % 2) * 4;
      g.strokeStyle = `rgba(255, 235, 245, ${0.5 * (1 - u)})`;
      g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(rx0, ry0, 4 + 22 * u, 2 + 8 * u, 0, 0, Math.PI * 2); g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const a = -t * 0.08 + i * 0.79;
      g.fillStyle = i % 2 ? 'rgba(255, 190, 220, 0.9)' : 'rgba(255, 110, 170, 0.9)';
      g.beginPath();
      g.ellipse(c.x + Math.cos(a) * ORX * 0.75, oy + Math.sin(a) * ORY * 0.55, 3.4, 1.9, a, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // 下の池のふちの宝石
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.13;
      g.fillStyle = i % 3 === 0 ? '#ffffff' : i % 2 ? '#ff6fb0' : '#ffd36b';
      g.beginPath();
      g.arc(c.x + Math.cos(a) * (ORX - 5) * 0.88, oy + Math.sin(a) * (ORY - 4) * 0.82 + 2, 2.6, 0, Math.PI * 2);
      g.fill();
    }
    // 中の水盤の台（下の池から立ち上がる）
    g.fillStyle = '#9a6b85';
    g.fillRect(c.x - RX * 0.42, c.y + 4, RX * 0.84, 14);
    g.fillStyle = '#e8b84f';
    g.fillRect(c.x - RX * 0.44, c.y + 14, RX * 0.88, 2.5);
  }

  /** 水盤：側面・ふち・水面・花びら */
  function drawBasin({ g, t, c, k, RX, RY, heart }) {
    // ---- 水盤：手前の側面（厚み）→ 上面のふち → 水面 ----
    g.fillStyle = '#3a1f34';
    heart(c.x, c.y + 8, RX, RY);
    g.fill();
    const rim = g.createLinearGradient(c.x, c.y - RY, c.x, c.y + RY);
    rim.addColorStop(0, '#f3d3e2');
    rim.addColorStop(0.5, '#c99ab3');
    rim.addColorStop(1, '#8e5f7a');
    g.fillStyle = rim;
    heart(c.x, c.y, RX, RY);
    g.fill();
    // 金の飾り（ふちの線）と、小さな宝石
    g.strokeStyle = `rgba(255, 214, 120, ${0.75 + 0.2 * k})`;
    g.lineWidth = 2;
    heart(c.x, c.y, RX - 3, RY - 2);
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const gx = c.x + Math.cos(a) * (RX - 6) * 0.86;
      const gy = c.y + Math.sin(a) * (RY - 4) * 0.8 + 2;
      g.fillStyle = i % 2 ? '#ff6fb0' : '#ffd36b';
      g.beginPath();
      g.arc(gx, gy, 2.2, 0, Math.PI * 2);
      g.fill();
    }
    // 水面
    const water = g.createRadialGradient(c.x - 10, c.y - 6, 3, c.x, c.y, RX * 0.9);
    water.addColorStop(0, 'rgba(255, 232, 244, 0.95)');
    water.addColorStop(0.45, `rgba(255, ${Math.round(140 - 50 * k)}, ${Math.round(200 - 30 * k)}, 0.94)`);
    water.addColorStop(1, `rgba(${Math.round(170 + 30 * k)}, 30, ${Math.round(110 + 20 * k)}, 0.96)`);
    g.fillStyle = water;
    heart(c.x, c.y - 1, RX - 9, RY - 7);
    g.fill();
    // 水面の光の筋（ゆっくり流れる）と、映りこみ
    g.save();
    heart(c.x, c.y - 1, RX - 9, RY - 7);
    g.clip();
    g.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      const yy = c.y - RY * 0.6 + i * 9 + Math.sin(t * 0.8 + i) * 2;
      g.beginPath();
      for (let x = -RX; x <= RX; x += 6) {
        const yv = yy + Math.sin(x * 0.12 + t * 1.2 + i * 1.3) * 1.6;
        if (x === -RX) g.moveTo(c.x + x, yv); else g.lineTo(c.x + x, yv);
      }
      g.stroke();
    }
    g.fillStyle = 'rgba(255, 255, 255, 0.18)';
    g.beginPath();
    g.ellipse(c.x - RX * 0.32, c.y - RY * 0.35, RX * 0.25, RY * 0.16, -0.3, 0, Math.PI * 2);
    g.fill();
    // 浮かぶ花びら
    for (let i = 0; i < 5; i++) {
      const a = t * 0.12 + i * 1.26;
      const px = c.x + Math.cos(a) * RX * 0.55;
      const py = c.y - 1 + Math.sin(a) * RY * 0.4;
      g.fillStyle = i % 2 ? 'rgba(255, 190, 220, 0.9)' : 'rgba(255, 140, 190, 0.9)';
      g.beginPath();
      g.ellipse(px, py, 3.2, 1.8, a, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /** 水の幕：水盤のふちから、下の池へ */
  function drawVeil({ g, t, c, RX, RY }) {
    // ---- 水の幕：中の水盤のふちから、下の池へ落ちる ----
    for (let i = 0; i < 7; i++) {
      const u0 = -0.75 + (i / 6) * 1.5;
      const x0 = c.x + u0 * RX * 0.92;
      const y0 = c.y + RY * (0.62 - 0.32 * Math.abs(u0)) + 4;
      const len = 14 + 6 * (1 - Math.abs(u0));
      const wg = g.createLinearGradient(0, y0, 0, y0 + len);
      wg.addColorStop(0, 'rgba(255, 230, 244, 0.75)');
      wg.addColorStop(1, 'rgba(255, 180, 220, 0.15)');
      g.fillStyle = wg;
      g.fillRect(x0 - 3.5, y0, 7, len);
      const fu = (t * 1.3 + i * 0.37) % 1;
      g.fillStyle = 'rgba(255, 255, 255, 0.85)';
      g.beginPath(); g.arc(x0 + Math.sin(i) * 1.5, y0 + fu * len, 1.4, 0, Math.PI * 2); g.fill();
    }
  }

  /** 中央の像：台座・受け皿・4 本の水の流れ */
  function drawStatue({ g, t, c, k, RX, top }) {
    // 台座（柱）
    const col = g.createLinearGradient(c.x - 7, 0, c.x + 7, 0);
    col.addColorStop(0, '#b98aa3');
    col.addColorStop(0.5, '#f1d6e4');
    col.addColorStop(1, '#9a6b85');
    g.fillStyle = col;
    g.fillRect(c.x - 6, top + 6, 12, c.y - top - 6);
    g.fillStyle = '#e8c3d6';
    g.beginPath();
    g.ellipse(c.x, c.y, 11, 4, 0, 0, Math.PI * 2);
    g.fill();
    // 受け皿
    g.fillStyle = '#d9a9c2';
    g.beginPath();
    g.ellipse(c.x, top + 8, 17, 5.5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `rgba(255, ${Math.round(150 - 50 * k)}, 205, 0.95)`;
    g.beginPath();
    g.ellipse(c.x, top + 7, 13, 3.6, 0, 0, Math.PI * 2);
    g.fill();
    // 4 本の水の流れ（受け皿のふちから、水盤へ弧を描く）と、落ちた所の波紋
    for (let i = 0; i < 4; i++) {
      const dir = [-1, -0.45, 0.45, 1][i];
      const x0 = c.x + dir * 13;
      const y0 = top + 9;
      const x1 = c.x + dir * RX * 0.55;
      const y1 = c.y + (i === 1 || i === 2 ? 6 : 0);
      const cx1 = c.x + dir * RX * 0.45;
      const cy1 = top - 2;
      g.strokeStyle = 'rgba(255, 225, 242, 0.55)';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(cx1, cy1, x1, y1);
      g.stroke();
      // 流れる粒
      for (let j = 0; j < 3; j++) {
        const u = (t * 0.9 + j / 3 + i * 0.13) % 1;
        const qx = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx1 + u * u * x1;
        const qy = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy1 + u * u * y1;
        g.fillStyle = 'rgba(255, 255, 255, 0.8)';
        g.beginPath();
        g.arc(qx, qy, 1.6, 0, Math.PI * 2);
        g.fill();
      }
      const ru = (t * 0.7 + i * 0.25) % 1;
      g.strokeStyle = `rgba(255, 255, 255, ${0.55 * (1 - ru)})`;
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(x1, y1, 3 + 9 * ru, 1.5 + 4 * ru, 0, 0, Math.PI * 2);
      g.stroke();
    }
    // 光の柱（捧げものが多いほど）
    if (k > 0.15) {
      const beam = g.createLinearGradient(0, top - 70, 0, top + 8);
      beam.addColorStop(0, 'rgba(255, 200, 230, 0)');
      beam.addColorStop(1, `rgba(255, 200, 230, ${0.28 * k})`);
      g.fillStyle = beam;
      g.fillRect(c.x - 12 - 6 * k, top - 70, 24 + 12 * k, 78);
    }
  }

  /** 水晶のハートと、翼・後光 */
  function drawWingedHeart({ g, t, c, k, heart, hy }) {
    // 翼（2026-12-04）：白から桃色の羽が三枚ずつ。ゆっくり羽ばたく
    for (const dir of [-1, 1]) {
      const flap = Math.sin(t * 1.2) * 0.08;
      for (let j = 0; j < 3; j++) {
        g.save();
        g.translate(c.x + dir * 8, hy - 2);
        g.rotate(dir * (-0.5 - 0.35 * j + flap));
        const fg = g.createLinearGradient(0, 0, dir * 26, 0);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(1, j === 2 ? '#ff9fd0' : '#ffd6ec');
        g.fillStyle = fg;
        g.beginPath();
        g.ellipse(dir * (14 - 2 * j), 0, 15 - 2 * j, 4.2, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(255, 214, 120, 0.6)';
        g.lineWidth = 0.8;
        g.stroke();
        g.restore();
      }
    }
    // 後光
    g.strokeStyle = 'rgba(255, 214, 120, 0.9)';
    g.lineWidth = 2;
    g.beginPath(); g.ellipse(c.x, hy - 17 + Math.sin(t * 0.9) * 0.8, 11, 3.4, 0, 0, Math.PI * 2); g.stroke();
    g.shadowColor = '#ff7ab8';
    g.shadowBlur = 12 + 10 * k;
    const hg = g.createLinearGradient(c.x - 10, hy - 10, c.x + 10, hy + 10);
    hg.addColorStop(0, '#fff2f8');
    hg.addColorStop(0.5, `rgb(255, ${Math.round(150 - 40 * k)}, 200)`);
    hg.addColorStop(1, '#ff4fa3');
    g.fillStyle = hg;
    heart(c.x, hy, 11, 10);
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    g.lineWidth = 1;
    heart(c.x, hy, 11, 10);
    g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.75)';
    g.beginPath();
    g.ellipse(c.x - 4, hy - 4, 2.6, 1.6, -0.5, 0, Math.PI * 2);
    g.fill();
  }

  /** 光の粒と、ハートの泡 */
  function drawSparks({ g, t, c, k, A, RX, hy }) {
    // 金の光の粒（捧げものが多いほど、たくさん）がハートのまわりを回る
    const n = 2 + Math.round(8 * k);
    for (let i = 0; i < n; i++) {
      const a = t * 0.8 + (i / n) * Math.PI * 2;
      g.fillStyle = i % 2 ? 'rgba(255, 220, 140, 0.9)' : 'rgba(255, 255, 255, 0.85)';
      g.beginPath();
      g.arc(c.x + Math.cos(a) * 18, hy + Math.sin(a) * 6, 1.6 + (i % 3) * 0.4, 0, Math.PI * 2);
      g.fill();
    }
    // 立ちのぼるハートの泡
    const bn = 3 + Math.round(5 * k);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < bn; i++) {
      const u = (t * 0.25 + i / bn) % 1;
      g.globalAlpha = A * 0.75 * Math.sin(Math.PI * u);
      g.fillStyle = i % 2 ? '#ffffff' : '#ff9fd0';
      g.font = `bold ${8 + (i % 3) * 2}px ${B.ui.fontFamily}`;
      g.fillText('♥', c.x + Math.sin(i * 2.3 + t * 0.7) * RX * 0.5, c.y - 6 - 50 * u);
    }
    g.globalAlpha = A;
  }

  /**
   * 捧げの泉（2026-12-01 に作り直し。battle/combatFountain.js）：ハートの形の石の水盤・水晶のハートの像から落ちる 4 本の水・波紋・花びら・足もとの霧。
   *   捧げもの（offered）が多いほど、水の色が濃く、金の光の粒が増え、やわらかな光の柱が立つ。点滅はさせない（どれも、ゆっくり動く）
   *   2026-12-04：豪華に。床の紋の輪・大きな下の池（中の水盤から、水が幕になって落ちる）・四本のハートの灯り・翼と後光のついた水晶のハート
   */
  function drawFountain(g) {
    const f = exploration.fountain;
    if (!f || !exploration.map.explored[f.y * exploration.map.w + f.x]) return;
    // 2026-12-02：見えているときだけ（前は、行ったことがあれば、どれだけ離れていても見えた）。手前の壁に隠れている・遠近の奥の端より遠いときも描かない
    if (!exploration.map.isVisible(f.x, f.y) || viewZoom.hiddenAt?.(f.x, f.y)) return;
    const T = B.tile.size;
    if (viewZoom.persp?.on) {
      const P = viewZoom.persp;
      const r0 = battleFx.toScreenRaw(f.x * T + T / 2, f.y * T + T / 2);
      if (r0.y < P.ty - P.far * T || r0.y > P.ty + P.near * T) return;
    }
    const t = clock.time;
    const c = battleFx.toScreen(...liftXY(f.x, f.y, f.x * T + T / 2, f.y * T + T / 2 + 8));
    const vis = exploration.map.isVisible(f.x, f.y);
    const k = Math.min(1, (f.offered ?? 0) / 40);   // 捧げものの多さ（0〜1）
    // 2026-12-02：泉の中に誰かが立っていると、水盤ごと透ける（大きな水盤で、主人公や女の子を隠さない）
    // 2026-12-02：泉のすぐ手前（1 マス南）に立つ子・主人公も、透けて見えるように（泉は上の層に描くので）
    // 2026-12-02：主人公が泉の手前（3 マス以内）にいると透ける（地下室の泉は、沈めて描くので、手前の主人公に重なる）
    // 2026-12-18：泉より手前（南）に立つ子・主人公は、泉の絵からその姿をくり抜く（泉は上の層に描くので、前は手前の主人公に泉が重なっていた）。
    //   泉と同じ行・泉の中に立つ子だけ、これまでどおり水盤ごと透かす
    const front = [];
    const sunk = (exploration.map.heightAt?.(f.x, f.y) ?? 0) < 0;
    for (const u of exploration.units ?? []) {
      if (!u || u.ty <= f.y || u.ty - f.y > (sunk ? 10 : 4) || Math.abs(u.tx - f.x) > (sunk ? 5 : 3) || !exploration.map.isVisible(u.tx, u.ty)) continue;   // 2026-12-18：地下の泉は、もっと遠くの手前の子まで（沈めて描くので、地上の階段の主人公に重なっていた）
      const fw = combat.feetAt?.(u);
      if (!fw) continue;
      const p = battleFx.toScreen(fw.x, fw.y);
      const p1 = battleFx.toScreen(fw.x + T, fw.y);
      const sc = Math.min(3, Math.hypot(p1.x - p.x, p1.y - p.y) / T);   // 2026-12-18：その子の足もとで、1 マスが画面で何ピクセルか（前は高さ 0 の床で測っていて、地下の主人公では窓が大きくなりすぎ、泉が縦に切れていた）
      front.push({ x: p.x - T * 0.42 * sc, y: p.y - B.tile.spriteH * 1.05 * sc, w: T * 0.84 * sc, h: B.tile.spriteH * 1.05 * sc + 10 * sc });
    }
    // 2026-12-20：泉の中に誰かがいるあいだは、透かさない。泉を描いたあと、中の子を、水に浸かった姿で描き直す（下の fountainInside）
    const dweller = exploration.unitAt?.(f.x, f.y) ?? null;
    const inside = !dweller && [-2, -1, 1, 2].some((dx) => exploration.unitAt?.(f.x + dx, f.y));
    const A = (vis ? 1 : 0.45) * (inside ? 0.4 : 1) * (underAt(exploration.map, f.x, f.y) ? clamp01((viewZoom.underK - 0.3) / 0.4) : 1);   // 地下の泉：下りるにつれて見えてくる（2026-12-29）
    const RX = 70;   // 水盤の横の半径（タイルより大きく。2026-12-01）
    const RY = 34;
    // ハートの形（上から見た水盤）：中心 (cx, cy)、横 rx・縦 ry
    const heart = (cx, cy, rx, ry) => {
      g.beginPath();
      g.moveTo(cx, cy + ry);
      g.bezierCurveTo(cx - rx * 1.05, cy + ry * 0.25, cx - rx * 1.05, cy - ry * 0.95, cx - rx * 0.5, cy - ry * 0.95);
      g.bezierCurveTo(cx - rx * 0.18, cy - ry * 0.95, cx, cy - ry * 0.65, cx, cy - ry * 0.45);
      g.bezierCurveTo(cx, cy - ry * 0.65, cx + rx * 0.18, cy - ry * 0.95, cx + rx * 0.5, cy - ry * 0.95);
      g.bezierCurveTo(cx + rx * 1.05, cy - ry * 0.95, cx + rx * 1.05, cy + ry * 0.25, cx, cy + ry);
      g.closePath();
    };
    g.save();
    depthAt(g, g.getTransform(), c, f.x * T + T / 2, f.y * T + T / 2 + 8);   // 奥行きの大きさ（2026-12-02）
    // 2026-12-04：地下室の泉は、liftXY（床の高さ）だけで地下の床に置く。前は、ここでもう一度沈めていて、2 倍下（画面の下の端）に出ていた
    g.globalAlpha = A;
    drawGlow({ g, t, c, k, RX, RY });
    // ---- ハートの灯り（奥の二本） ----
    const lamp = (px, py) => {
      g.fillStyle = 'rgba(60, 10, 40, 0.35)';
      g.beginPath(); g.ellipse(px, py + 2, 10, 4, 0, 0, Math.PI * 2); g.fill();
      const sh = g.createLinearGradient(px - 4, 0, px + 4, 0);
      sh.addColorStop(0, '#b98aa3');
      sh.addColorStop(0.5, '#fff0f7');
      sh.addColorStop(1, '#9a6b85');
      g.fillStyle = sh;
      g.fillRect(px - 3.5, py - 66, 7, 66);
      g.fillStyle = '#e8b84f';
      g.fillRect(px - 6, py - 4, 12, 4);
      g.fillRect(px - 5, py - 40, 10, 2.5);
      g.fillRect(px - 7, py - 68, 14, 3);
      const br = 0.8 + 0.2 * Math.sin(t * 1.4 + px * 0.07);
      const lg = g.createRadialGradient(px, py - 78, 1, px, py - 78, 28);
      lg.addColorStop(0, `rgba(255, 140, 200, ${0.55 * br})`);
      lg.addColorStop(1, 'rgba(255, 140, 200, 0)');
      g.fillStyle = lg;
      g.fillRect(px - 28, py - 106, 56, 56);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 18px ${B.ui.fontFamily}`;
      g.fillStyle = '#ffe3f0';
      g.fillText('♥', px, py - 77);
      g.font = `bold 12px ${B.ui.fontFamily}`;
      g.fillStyle = '#ff4fa3';
      g.fillText('♥', px, py - 77);
    };
    lamp(c.x - RX * 1.42, c.y - RY * 0.5);
    lamp(c.x + RX * 1.42, c.y - RY * 0.5);
    drawLowerPool({ g, t, c, k, RX, RY, heart });
    drawBasin({ g, t, c, k, RX, RY, heart });
    drawVeil({ g, t, c, RX, RY });
    // ---- 中央の像：台座・受け皿・水晶のハート ----
    const top = c.y - 46 + Math.sin(t * 1.1) * 1.2;
    drawStatue({ g, t, c, k, RX, top });
    // 水晶のハート（ゆっくり回る光）
    const hy = top - 6;
    drawWingedHeart({ g, t, c, k, heart, hy });
    drawSparks({ g, t, c, k, A, RX, hy });
    // 手前のハートの灯り（2026-12-04）
    lamp(c.x - RX * 1.5, c.y + RY * 1.75);
    lamp(c.x + RX * 1.5, c.y + RY * 1.75);
    g.globalAlpha = A;
    // 名札
    if (vis) {
      g.globalAlpha = 0.92;
      g.font = `bold 12px ${B.ui.fontFamily}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(60, 0, 40, 0.8)';
      const name = (f.offered ?? 0) > 0 ? `捧げの泉（捧げもの ${Math.round(f.offered)}）` : '捧げの泉';
      g.strokeText(name, c.x, c.y + RY * 1.45 + 26);
      g.fillStyle = '#ffd6ec';
      g.fillText(name, c.x, c.y + RY * 1.45 + 26);
    }
    g.restore();
    for (const r of front) cutBody?.(g, [r.x, r.y, r.x + r.w, r.y + r.h]);   // 手前の子の姿をくり抜く。2026-12-27：絵の形そのもので（前は四角で、子のまわりだけ、泉が四角く欠けていた）
    if (dweller) fountainInside(g, f, c, dweller, t, k, { RX, RY, heartY: hy });
  }

  /**
   * 泉の中（2026-12-20）：泉を描いたあとに呼ぶ。まわりの子を描き直し、中の子は、手前の池に、腰まで浸かった姿で。
   *   水面の輪・はねる雫・体から水へ溶けだす桃色。主人公なら、腰から、水晶のハートへ、捧げの管（絞られているあいだは、中を粒が流れる）
   */
  function fountainInside(g, f, c, dweller, t, k, { RX, RY, heartY }) {
    const T = B.tile.size;
    const kd = depthS(f.x * T + T / 2, f.y * T + T / 2 + 8);
    const hero = exploration.hero;
    for (const u of unitsAround(f.x, f.y, 2, -1, 0)) if (u !== dweller) redrawUnit(g, u);   // 奥・横の子は、泉の手前に（前は、泉ごと透かしていた）
    const sink = 0.34;
    const r = redrawUnit(g, dweller, { oy: RY * 0.95 * kd, clipBelow: sink });
    if (!r) return;
    const wy = r.y - sink * r.H;   // 水面
    const squeeze = Boolean(f.squeezing);
    g.save();
    // 体から、水へ溶けだす桃色
    const mg = g.createRadialGradient(r.x, wy, 2, r.x, wy, r.H * 0.5);
    mg.addColorStop(0, `rgba(255, 90, 170, ${squeeze ? 0.6 : 0.4})`);
    mg.addColorStop(1, 'rgba(255, 90, 170, 0)');
    g.fillStyle = mg;
    g.beginPath(); g.ellipse(r.x, wy + 2, r.H * 0.5, r.H * 0.17, 0, 0, Math.PI * 2); g.fill();
    // 水面の輪（体のまわりから、ゆっくり広がる）
    for (let i = 0; i < 3; i++) {
      const u = (t * (squeeze ? 0.9 : 0.45) + i / 3) % 1;
      g.strokeStyle = `rgba(255, 255, 255, ${0.75 * (1 - u)})`;
      g.lineWidth = 2.2 * (1 - u) + 0.6;
      g.beginPath(); g.ellipse(r.x, wy + 1, r.H * (0.16 + 0.3 * u), r.H * (0.055 + 0.1 * u), 0, 0, Math.PI * 2); g.stroke();
    }
    // 腰のまわりの、水のふち（体の手前を、水が横切る）
    g.fillStyle = 'rgba(255, 200, 228, 0.85)';
    g.beginPath(); g.ellipse(r.x, wy + 2, r.H * 0.17, r.H * 0.045, 0, 0, Math.PI); g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(r.x, wy + 1, r.H * 0.17, r.H * 0.045, 0, 0.15, Math.PI - 0.15); g.stroke();
    // はねる雫とハート
    const n = squeeze ? 7 : 3;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const u = (t * (squeeze ? 1.1 : 0.5) + i / n) % 1;
      const ang = i * 2.4;
      const px = r.x + Math.cos(ang) * r.H * (0.14 + 0.16 * u);
      const py = wy - Math.sin(Math.PI * u) * r.H * (0.18 + 0.05 * (i % 3));
      g.globalAlpha = Math.sin(Math.PI * u) * 0.9;
      if (i % 2) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(px, py, 2.2, 0, Math.PI * 2); g.fill(); } else { g.fillStyle = '#ff7ab8'; g.font = `bold ${Math.round(10 + 3 * (i % 3))}px ${B.ui.fontFamily}`; g.fillText('♥', px, py); }
    }
    g.globalAlpha = 1;
    // 捧げの管：主人公の腰から、水晶のハートへ
    if (dweller === hero && Number.isFinite(heartY)) {
      const hx = c.x + (heartY - c.y) * 0;   // 水晶のハートは、泉のまん中の上
      const top = { x: c.x + (hx - c.x) * kd, y: c.y + (heartY - c.y) * kd + 8 * kd };
      hose(g, { x: r.x + r.H * 0.05, y: wy - r.H * 0.08 }, top, -r.H * 0.22, '#ff7ab8', t, squeeze ? 1 : 0.45);
      g.fillStyle = '#ff4fa3';
      g.font = `bold ${Math.round(12 * r.sc / 1.6 + 6)}px ${B.ui.fontFamily}`;
      g.fillText('♥', r.x + r.H * 0.05, wy - r.H * 0.08);
    }
    g.restore();
  }

  return { drawFountain };
}
