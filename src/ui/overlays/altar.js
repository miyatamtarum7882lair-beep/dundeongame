// File: src/ui/overlays/altar.js
// 部位の祭壇
import { viewZoom } from '../viewZoom.js';
import { labelSpot, putPropLabel } from '../propLabels.js';
import { hose, hexA } from './shapes.js';

/** 祭壇の紋：その部位の、記号の形（線と面だけ） */
function drawAltarGlyph(g, kind, x, y, s, col) {
  g.save();
  g.translate(x, y);
  g.fillStyle = col;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2;
  const circ = (cx, cy, r) => { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); g.stroke(); };
  if (kind === 'bust') {
    circ(-s * 0.55, 0, s * 0.62);
    circ(s * 0.55, 0, s * 0.62);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(-s * 0.55, s * 0.12, s * 0.1, 0, Math.PI * 2); g.arc(s * 0.55, s * 0.12, s * 0.1, 0, Math.PI * 2); g.fill();
  } else if (kind === 'hip') {
    g.beginPath();
    g.moveTo(0, -s * 0.7);
    g.bezierCurveTo(-s * 1.4, -s * 0.9, -s * 1.4, s * 0.9, 0, s * 0.75);
    g.bezierCurveTo(s * 1.4, s * 0.9, s * 1.4, -s * 0.9, 0, -s * 0.7);
    g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -s * 0.55); g.quadraticCurveTo(s * 0.12, 0, 0, s * 0.6); g.stroke();
  } else if (kind === 'foot') {
    g.beginPath(); g.ellipse(0, s * 0.25, s * 0.48, s * 0.8, -0.15, 0, Math.PI * 2); g.fill(); g.stroke();
    [[-0.45, -0.72, 0.2], [-0.12, -0.9, 0.17], [0.16, -0.88, 0.15], [0.4, -0.76, 0.13], [0.58, -0.58, 0.11]].forEach(([dx, dy, r]) => circ(dx * s, dy * s, r * s));
  } else if (kind === 'mouth') {
    g.beginPath();
    g.moveTo(-s, 0);
    g.bezierCurveTo(-s * 0.6, -s * 0.7, -s * 0.15, -s * 0.55, 0, -s * 0.25);
    g.bezierCurveTo(s * 0.15, -s * 0.55, s * 0.6, -s * 0.7, s, 0);
    g.bezierCurveTo(s * 0.55, s * 0.75, -s * 0.55, s * 0.75, -s, 0);
    g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-s * 0.85, 0); g.quadraticCurveTo(0, s * 0.18, s * 0.85, 0); g.stroke();
  } else {
    // おてて：手のひらと、4 本の指・親指
    g.beginPath(); g.roundRect(-s * 0.55, -s * 0.2, s * 1.1, s * 0.95, s * 0.35); g.fill(); g.stroke();
    [-0.4, -0.13, 0.14, 0.4].forEach((dx, i) => { g.beginPath(); g.roundRect(dx * s - s * 0.12, -s * (0.95 - Math.abs(i - 1.5) * 0.12), s * 0.24, s * 0.85, s * 0.12); g.fill(); g.stroke(); });
    g.beginPath(); g.ellipse(-s * 0.72, s * 0.15, s * 0.15, s * 0.38, -0.6, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  g.restore();
}

/** 部位の祭壇 */
export function createAltarOverlay({ battleFx, B, combat, exploration, clock, liftXY, depthAt, depthS, unitsAround, redrawUnit }) {
  /**
   * 部位の祭壇（2026-12-03。battle/combatPartAltar.js）。2026-12-04：大きく、豪華に作り直し。
   *   床に回る紋の輪・三段の桃色の大理石の台（金の縁・宝石）・台の上のビロードの寝床（レースとハートの枕）・
   *   四本の柱（ハートの灯り）と、奥の柱のあいだの絹の幕・段の上の蝋燭・浮かぶ大きな紋（金の後光）・リボンの名札。
   *   捧げもの（offered）が多いほど、光が濃い。そばに誰かいると全体が透け、真上の幕・紋・光の柱は描かない（主人公を隠さない）。
   *   点滅はさせない（どれも、ゆっくり動く）
   */
  function drawPartAltars(g) {
    const list = exploration.partAltars ?? [];
    if (!list.length) return;
    const T = B.tile.size;
    const t = clock.time;
    const map = exploration.map;
    const m0 = g.getTransform();
    for (const a of list) {
      if (!map.explored[a.y * map.w + a.x]) continue;
      if (!map.isVisible(a.x, a.y) || viewZoom.hiddenAt?.(a.x, a.y, 60)) continue;
      if (viewZoom.persp?.on) {
        const P = viewZoom.persp;
        const r0 = battleFx.toScreenRaw(a.x * T + T / 2, a.y * T + T / 2);
        if (r0.y < P.ty - P.far * T || r0.y > P.ty + P.near * T) continue;
      }
      const L = combat.altarLook?.(a.attr);
      if (!L) continue;
      const wx = a.x * T + T / 2;
      const wy = a.y * T + T / 2 + 12;
      const c = battleFx.toScreen(...liftXY(a.x, a.y, wx, wy));
      // 2026-12-20：祭壇の上に誰かがいるあいだは、透かさない。祭壇を描いたあと、上の子を、寝台に乗った（儀式のあいだは、寝かされた）姿で描き直す
      const rider = exploration.unitAt?.(a.x, a.y) ?? null;
      let busy = false;
      //   手前（南）の子も、透かさずに、祭壇の上へ描き直す。透かすのは、奥・横に誰かいるときだけ（祭壇のかげに隠れるので）
      if (!rider) for (let dy = -3; dy <= 0 && !busy; dy++) for (let dx = -1; dx <= 1; dx++) if (exploration.unitAt?.(a.x + dx, a.y + dy)) { busy = true; break; }
      const hero = exploration.hero;
      const kOff = Math.min(1, (a.offered ?? 0) / 12);
      viewZoom.drawBehind(g, a.x, a.y, () => {
        g.save();
        depthAt(g, m0, c, wx, wy);
        drawAltarBody(g, c.x, c.y, t, L, kOff, busy, a, Boolean(rider));
        g.restore();
      });
      g.setTransform(m0);
      const kd = depthS(wx, wy);
      let on = null;
      if (rider) {
        for (const u of unitsAround(a.x, a.y, 2, -2, -1)) redrawUnit(g, u);   // 奥の子
        const lie = Boolean(a.rite) && rider === hero;
        on = redrawUnit(g, rider, lie ? { oy: -30 * kd, lie: true } : { oy: -18 * kd });
        for (const u of unitsAround(a.x, a.y, 2, 0, 0)) if (u !== rider) redrawUnit(g, u);
      }
      viewZoom.drawBehind(g, a.x, a.y, () => {
      g.save();
      depthAt(g, m0, c, wx, wy);
      drawAltarFront(g, c.x, c.y, t, L, kOff, busy, a, on && { x: c.x + (on.x - c.x) / kd, y: c.y + (on.y - c.y) / kd, H: on.H / kd, lie: Boolean(a.rite) && rider === hero, hero: rider === hero });
      g.restore();
      });
      g.setTransform(m0);
      for (const u of unitsAround(a.x, a.y, 2, 1, 3)) redrawUnit(g, u);   // 手前の子
    }
    g.setTransform(m0);
  }

  /** 床：足もとの光・魅了の渦・レースの縁 */
  function drawFloorSpiral({ g, x, y, t, k, col, A, RX, RY, TAU, GOLD }) {
    // ---- 足もとの光 ----
    const glow = g.createRadialGradient(x, y, 6, x, y, RX * 2.5);
    glow.addColorStop(0, hexA(col, (0.38 + 0.25 * k) * A));
    glow.addColorStop(0.6, hexA('#ff4fa3', 0.12 * A));
    glow.addColorStop(1, hexA(col, 0));
    g.fillStyle = glow;
    g.beginPath();
    g.ellipse(x, y + 4, RX * 2.5, RY * 2.7, 0, 0, TAU);
    g.fill();
    g.globalAlpha = A;
    // ---- 床：魅了の渦（ゆっくり回る、ハートの二重の渦）と、レースの縁 ----
    g.save();
    g.translate(x, y + 8);
    g.scale(1, RY / RX);
    const R0 = RX * 1.62;
    g.fillStyle = hexA('#ffffff', 0.5);
    for (let i = 0; i < 36; i++) {   // レースの縁（丸い粒）
      const ang = (i / 36) * TAU;
      g.beginPath(); g.arc(Math.cos(ang) * R0, Math.sin(ang) * R0, 3.4, 0, TAU); g.fill();
    }
    g.strokeStyle = hexA(col, 0.75);
    g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, R0 - 6, 0, TAU); g.stroke();
    g.strokeStyle = GOLD;
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, 0, R0 - 12, 0, TAU); g.stroke();
    g.rotate(-t * 0.18);
    for (let arm = 0; arm < 2; arm++) {   // 渦
      g.strokeStyle = arm ? hexA('#ffd6ec', 0.55) : hexA(col, 0.6);
      g.lineWidth = 4;
      g.beginPath();
      for (let s = 0; s <= 60; s++) {
        const u = s / 60;
        const ang = arm * Math.PI + u * TAU * 1.6;
        const r = 10 + u * (R0 - 24);
        if (s === 0) g.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else g.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      g.stroke();
    }
    g.font = `bold 17px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < 10; i++) {   // 渦にそって流れるハート
      const u = ((i / 10) + t * 0.05) % 1;
      const ang = u * TAU * 1.6 + (i % 2) * Math.PI;
      const r = 10 + u * (R0 - 24);
      g.fillStyle = i % 2 ? '#ffffff' : col;
      g.globalAlpha = A * (0.35 + 0.6 * u);
      g.fillText('♥', Math.cos(ang) * r, Math.sin(ang) * r);
    }
    g.globalAlpha = A;
    g.restore();
  }

  /** 奥：ハートの背もたれと鏡 */
  function drawMirror({ g, x, y, t, busy, col, TAU, GOLD, heartPath, figure }) {
    // ---- 奥：ハートの背もたれ（タフトの釦）と、鏡に映る女の人の影 ----
    const hbY = y - 74;
    if (!busy) {
      heartPath(x, hbY, 150, 128);
      const hg = g.createLinearGradient(0, hbY - 64, 0, hbY + 64);
      hg.addColorStop(0, hexA(col, 0.95));
      hg.addColorStop(1, '#6e1846');
      g.fillStyle = hg;
      g.fill();
      g.strokeStyle = GOLD;
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = 'rgba(255, 220, 238, 0.55)';   // 釦
      for (let r = 0; r < 3; r++) for (let c = -2; c <= 2; c++) {
        const px = x + c * 24 + (r % 2) * 12;
        const py = hbY - 26 + r * 22;
        if (Math.abs(px - x) > 56 - r * 10) continue;
        g.beginPath(); g.arc(px, py, 2.2, 0, TAU); g.fill();
      }
      // 鏡（内側のハート）と、映る女の人
      heartPath(x, hbY - 2, 96, 84);
      const mg = g.createRadialGradient(x - 10, hbY - 20, 4, x, hbY, 60);
      mg.addColorStop(0, 'rgba(255, 240, 248, 0.95)');
      mg.addColorStop(1, hexA(col, 0.55));
      g.fillStyle = mg;
      g.fill();
      g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      g.lineWidth = 1.5;
      g.stroke();
      g.save();
      heartPath(x, hbY - 2, 96, 84);
      g.clip();
      figure(x + Math.sin(t * 0.4) * 2, hbY + 66, 80, 0.05 + 0.02 * Math.sin(t * 0.5), hexA('#5a0f38', 0.62), null, { hair: hexA('#5a0f38', 0.62) });
      g.restore();
    }
  }

  /** 天蓋：像のあいだの、薄いヴェール */
  function drawCanopy({ g, x, t, busy, col, TAU, GOLD, SH, back }) {
    // 天蓋：像の灯りのあいだにかかる、薄いヴェール（真上は、誰かいるときは描かない）
    const vTop = back[0][1] - SH + 2;
    const sway = Math.sin(t * 0.7) * 3;
    if (!busy) {
      for (let layer = 0; layer < 2; layer++) {
        const dip = 40 + layer * 14 + sway;
        g.fillStyle = layer ? 'rgba(255, 220, 238, 0.32)' : hexA(col, 0.42);
        g.beginPath();
        g.moveTo(back[0][0], vTop);
        g.quadraticCurveTo(x, vTop + dip, back[1][0], vTop);
        g.lineTo(back[1][0], vTop + 10);
        g.quadraticCurveTo(x, vTop + dip + 16, back[0][0], vTop + 10);
        g.closePath();
        g.fill();
      }
      g.strokeStyle = GOLD;
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(back[0][0], vTop + 10); g.quadraticCurveTo(x, vTop + 70 + sway, back[1][0], vTop + 10); g.stroke();
      g.fillStyle = '#ffd36b';
      g.beginPath(); g.arc(x, vTop + 40 + sway, 3.5, 0, TAU); g.fill();
    }
    // 像の外側へ垂れるヴェール（床まで、ゆらぐ）
    for (const [px, py] of back) {
      const dir = px < x ? -1 : 1;
      const sw = Math.sin(t * 0.8 + px) * 3;
      g.fillStyle = hexA(col, 0.2);
      g.beginPath();
      g.moveTo(px, vTop);
      g.quadraticCurveTo(px + dir * 30 + sw, vTop + 60, px + dir * 24 + sw, py + 6);
      g.lineTo(px + dir * 8, py + 4);
      g.quadraticCurveTo(px + dir * 12, vTop + 50, px, vTop + 10);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255, 235, 245, 0.14)';
      g.beginPath();
      g.moveTo(px, vTop + 4);
      g.quadraticCurveTo(px + dir * 18 + sw, vTop + 70, px + dir * 14 + sw, py + 2);
      g.lineTo(px + dir * 6, py);
      g.closePath();
      g.fill();
    }
  }

  /** 寝台：ハートの形のサテン・リボン */
  function drawBed({ g, x, y, col, RX, RY, TAU, GOLD, heartPath }) {
    // ---- 寝台：ハートの形のサテン（二段）。レースの縁・口紅のキス・ガーターのリボン ----
    const bed = (cy, w, h, thick, top, side) => {
      g.save();
      g.translate(0, cy);
      g.scale(1, 0.46);
      g.translate(0, -cy);
      g.fillStyle = side;
      heartPath(x, cy + thick / 0.46, w, h);
      g.fill();
      g.fillRect(x - w * 0.5, cy - h * 0.1, w, thick / 0.46);
      const tg = g.createRadialGradient(x - w * 0.12, cy - h * 0.15, 4, x, cy, w * 0.6);
      tg.addColorStop(0, top);
      tg.addColorStop(1, side);
      g.fillStyle = tg;
      heartPath(x, cy, w, h);
      g.fill();
      g.strokeStyle = GOLD;
      g.lineWidth = 2.4;
      g.stroke();
      g.restore();
    };
    bed(y + 2, RX * 2.05, RX * 1.75, 12, '#ffd6ec', '#a8336e');
    // レースの縁（下の段の前側）
    g.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (let i = 0; i < 15; i++) {
      const u = i / 14;
      const ang = Math.PI * (0.12 + 0.76 * u);
      g.beginPath(); g.arc(x + Math.cos(ang) * RX * 0.96, y + 16 + Math.sin(ang) * RY * 1.05, 3, 0, Math.PI); g.fill();
    }
    bed(y - 12, RX * 1.55, RX * 1.3, 10, hexA(col, 0.98), '#7a1f4f');
    // 口紅のキスの痕（寝台の前の面に、いくつか）
    for (const [dx, dy, r] of [[-38, 14, -0.3], [30, 16, 0.25], [-6, 22, 0.05]]) {
      g.save();
      g.translate(x + dx, y + dy);
      g.rotate(r);
      g.fillStyle = 'rgba(224, 30, 80, 0.85)';
      g.beginPath();
      g.moveTo(-7, 0); g.bezierCurveTo(-5, -4, -1, -4, 0, -1.5); g.bezierCurveTo(1, -4, 5, -4, 7, 0); g.bezierCurveTo(4, 4.5, -4, 4.5, -7, 0);
      g.fill();
      g.strokeStyle = 'rgba(255, 190, 210, 0.7)';
      g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(0, 1.4, 6, 0); g.stroke();
      g.restore();
    }
    // ガーターのリボン（前の真ん中）
    const gy0 = y + 26;
    g.fillStyle = '#ff4fa3';
    g.beginPath(); g.moveTo(x, gy0); g.quadraticCurveTo(x - 16, gy0 - 10, x - 18, gy0 + 2); g.quadraticCurveTo(x - 10, gy0 + 6, x, gy0); g.fill();
    g.beginPath(); g.moveTo(x, gy0); g.quadraticCurveTo(x + 16, gy0 - 10, x + 18, gy0 + 2); g.quadraticCurveTo(x + 10, gy0 + 6, x, gy0); g.fill();
    g.fillStyle = '#ff4fa3';
    g.fillRect(x - 3, gy0, 2.4, 12);
    g.fillRect(x + 1, gy0, 2.4, 11);
    g.fillStyle = '#ffd36b';
    g.beginPath(); g.arc(x, gy0, 3, 0, TAU); g.fill();
  }

  /** ハートの枕と、ばらの花びら */
  function drawPillows({ g, x, col, RX, RY, TAU, heartPath, by }) {
    for (const s of [-1, 1]) {
      g.save();
      g.translate(x + s * 22, by - 14);
      g.rotate(s * 0.18);
      heartPath(0, 0, 30, 26);
      const pg = g.createRadialGradient(-4, -5, 1, 0, 0, 18);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(1, s < 0 ? '#ffc2df' : hexA(col, 0.9));
      g.fillStyle = pg;
      g.fill();
      g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      g.lineWidth = 1.2;
      g.stroke();
      g.restore();
    }
    for (let i = 0; i < 11; i++) {
      const ang = ((i * 0.618) % 1) * TAU;
      const rr = 0.3 + ((i * 0.37) % 1) * 0.5;
      g.fillStyle = i % 3 ? 'rgba(255, 90, 160, 0.9)' : 'rgba(255, 210, 230, 0.95)';
      g.beginPath(); g.ellipse(x + Math.cos(ang) * RX * rr, by + 6 + Math.sin(ang) * RY * rr * 0.7, 3.4, 1.9, ang, 0, TAU); g.fill();
    }
  }

  /** 手前：ハートの燭台と、香水の瓶 */
  function drawCandles({ g, x, y, t, col, RX, RY, TAU, heartPath }) {
    // ---- 手前：ハートの燭台と、香水の瓶 ----
    for (const s of [-1, 1]) {
      const px = x + s * RX * 1.08;
      const py = y + RY * 0.5;
      g.fillStyle = '#e8b84f';
      g.fillRect(px - 1.5, py - 16, 3, 16);
      g.beginPath(); g.ellipse(px, py, 7, 2.6, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffd6ec';
      g.font = `bold 14px ${B.ui.fontFamily}`;
      g.fillText('♥', px, py - 18);
      g.fillStyle = '#fff4e6';
      g.fillRect(px - 2, py - 30, 4, 10);
      const fl = 1 + 0.12 * Math.sin(t * 5 + s * 1.7);
      const fg = g.createRadialGradient(px, py - 34, 0, px, py - 34, 12);
      fg.addColorStop(0, 'rgba(255, 190, 210, 0.6)');
      fg.addColorStop(1, 'rgba(255, 160, 200, 0)');
      g.fillStyle = fg;
      g.fillRect(px - 12, py - 46, 24, 24);
      g.fillStyle = '#ffc0d8';
      g.beginPath();
      g.moveTo(px, py - 30 - 9 * fl);
      g.quadraticCurveTo(px + 3, py - 32, px, py - 30);
      g.quadraticCurveTo(px - 3, py - 32, px, py - 30 - 9 * fl);
      g.fill();
    }
    {
      const px = x + RX * 0.7;
      const py = y + RY * 0.86;
      const bg = g.createLinearGradient(px - 7, 0, px + 7, 0);
      bg.addColorStop(0, hexA(col, 0.8));
      bg.addColorStop(0.5, 'rgba(255, 235, 245, 0.95)');
      bg.addColorStop(1, hexA(col, 0.8));
      g.fillStyle = bg;
      heartPath(px, py - 8, 16, 18);
      g.fill();
      g.fillStyle = '#e8b84f';
      g.fillRect(px - 2, py - 20, 4, 5);
      g.beginPath(); g.arc(px, py - 22, 3, 0, TAU); g.fill();
    }
  }

  /** 上：香水の靄・魅了の眼 */
  function drawMist({ g, x, y, t, L, k, busy, a, col, TAU, GOLD, heartPath, by }) {
    // ---- 上：香水の靄・魅了の眼（誰かいるときは描かない） ----
    if (!busy) {
      for (let i = 0; i < 3; i++) {   // ゆっくり立ちのぼる、甘い靄
        const ph = (t * 0.12 + i / 3) % 1;
        const mx = x + (i - 1) * 26 + Math.sin(t * 0.6 + i * 2) * 10;
        const my = by - 10 - ph * 120;
        const mg = g.createRadialGradient(mx, my, 2, mx, my, 26 + 20 * ph);
        mg.addColorStop(0, hexA(col, 0.22 * (1 - ph)));
        mg.addColorStop(1, hexA(col, 0));
        g.fillStyle = mg;
        g.fillRect(mx - 50, my - 50, 100, 100);
      }
      const gy = y - 178 + Math.sin(t * 1.1 + a.x) * 3;
      // 金の後光
      g.save();
      g.translate(x, gy);
      g.rotate(t * 0.2);
      g.strokeStyle = 'rgba(255, 214, 120, 0.5)';
      g.lineWidth = 2;
      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * TAU;
        g.beginPath();
        g.moveTo(Math.cos(ang) * 40, Math.sin(ang) * 40);
        g.lineTo(Math.cos(ang) * (i % 2 ? 48 : 58), Math.sin(ang) * (i % 2 ? 48 : 58));
        g.stroke();
      }
      g.restore();
      // 眼（まつげ・ピンクの虹彩・ハートの瞳。ゆっくり細まる）
      const open = 0.78 + 0.22 * Math.sin(t * 0.5 + a.y);
      const EW = 40;
      const EH = 19 * open;
      g.save();
      g.shadowColor = col;
      g.shadowBlur = 14 + 12 * k;
      g.fillStyle = 'rgba(255, 245, 250, 0.96)';
      g.beginPath();
      g.moveTo(x - EW, gy);
      g.quadraticCurveTo(x, gy - EH * 2, x + EW, gy);
      g.quadraticCurveTo(x, gy + EH * 2, x - EW, gy);
      g.closePath();
      g.fill();
      g.shadowBlur = 0;
      g.clip();
      const ig = g.createRadialGradient(x, gy, 2, x, gy, 17);
      ig.addColorStop(0, '#ffd6ec');
      ig.addColorStop(0.6, col);
      ig.addColorStop(1, '#5a0f38');
      g.fillStyle = ig;
      g.beginPath(); g.arc(x, gy, 17, 0, TAU); g.fill();
      g.fillStyle = '#2a0418';
      heartPath(x, gy + 1, 15, 14);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x - 6, gy - 6, 2.6, 0, TAU); g.fill();
      g.restore();
      g.strokeStyle = '#3a0822';
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(x - EW, gy);
      g.quadraticCurveTo(x, gy - EH * 2, x + EW, gy);
      g.stroke();
      for (let i = 0; i < 5; i++) {   // まつげ
        const u = 0.18 + i * 0.16;
        const lx = x - EW + u * EW * 2;
        const ly = gy - EH * 2 * 2 * u * (1 - u);
        g.beginPath();
        g.moveTo(lx, ly);
        g.lineTo(lx + (u - 0.5) * 14, ly - 9);
        g.stroke();
      }
      g.strokeStyle = GOLD;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x - EW, gy);
      g.quadraticCurveTo(x, gy + EH * 2, x + EW, gy);
      g.stroke();
      // その部位の紋（眼の下に、小さく）
      g.shadowColor = col;
      g.shadowBlur = 10;
      drawAltarGlyph(g, L.glyph, x, gy + 44, 12, col);
      g.shadowBlur = 0;
      // まわりを回る光の粒（捧げものが多いほど多い）
      const n = 5 + Math.round(9 * k);
      for (let i = 0; i < n; i++) {
        const ang = t * 0.7 + (i / n) * TAU;
        g.fillStyle = i % 2 ? 'rgba(255, 220, 140, 0.9)' : 'rgba(255, 255, 255, 0.85)';
        g.beginPath(); g.arc(x + Math.cos(ang) * 58, gy + Math.sin(ang) * 18, 2, 0, TAU); g.fill();
      }
      // 捧げものが多いと、寝台から眼へ、桃色の光の柱
      if (k > 0) {
        const beam = g.createLinearGradient(0, by, 0, gy + 20);
        beam.addColorStop(0, hexA(col, 0.12 + 0.3 * k));
        beam.addColorStop(1, hexA(col, 0));
        g.fillStyle = beam;
        g.fillRect(x - 18, gy + 20, 36, by - gy - 20);
      }
    }
  }

  /** リボンの名札 */
  function drawNameTag({ g, x, y, L, a, ridden, col, A, RY, GOLD }) {
    // ---- リボンの名札 ----（上に誰かいるあいだは、描かない：寝かされた姿に、かからないように）。描くのは、マップの物と体のあと（ui/propLabels.js。2026-12-31）
    if (ridden) return;
    const n = ((a.offered ?? 0) > 0 ? `♥ ${L.label}（捧げもの ${a.offered}） ♥` : `♥ ${L.label} ♥`).length;
    putPropLabel({ ...labelSpot(g, x, y + RY + 34), w: n * 15 + 52, h: 24, a: 0.95 * A, paint: (gg) => nameRibbon(gg, L, a, col, GOLD) });
  }

  /** 名札の絵（まん中が (0, 0)） */
  function nameRibbon(g, L, a, col, GOLD) {
    const x = 0, ny = 0;
    g.font = `bold 15px ${B.ui.fontFamily}`;
    const label = (a.offered ?? 0) > 0 ? `♥ ${L.label}（捧げもの ${a.offered}） ♥` : `♥ ${L.label} ♥`;
    const w = g.measureText(label).width + 28;
    g.fillStyle = hexA(col, 0.9);
    g.beginPath();
    g.moveTo(x - w / 2 - 12, ny - 10); g.lineTo(x - w / 2, ny - 10); g.lineTo(x - w / 2, ny + 10); g.lineTo(x - w / 2 - 12, ny + 10); g.lineTo(x - w / 2 - 6, ny);
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(x + w / 2 + 12, ny - 10); g.lineTo(x + w / 2, ny - 10); g.lineTo(x + w / 2, ny + 10); g.lineTo(x + w / 2 + 12, ny + 10); g.lineTo(x + w / 2 + 6, ny);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(60, 0, 40, 0.9)';
    g.beginPath(); g.roundRect(x - w / 2, ny - 11, w, 22, 8); g.fill();
    g.strokeStyle = GOLD;
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = '#ffe3f0';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, x, ny + 1);
  }

  /**
   * 祭壇の本体（中心 (x, y)・k：捧げものの多さ・busy：そばに誰かいる）
   *   2026-12-08：魅了と女らしさを前に。床には、ゆっくり回る魅了の渦。奥にはハートの背もたれと、鏡に映る女の人の影。
   *   左右には、くびれた女神像（頭の上にハートの灯り）と、像の手からかかる薄いヴェールの天蓋。
   *   寝台はハートの形のサテン（レースの縁・ハートの枕二つ・口紅のキスの痕・ガーターのリボン）。上には、ハートの瞳の「魅了の眼」と、香水の靄
   */
  function drawAltarBody(g, x, y, t, L, k, busy, a, ridden = false) {
    const col = L.color;
    const A = busy ? 0.35 : 1;
    const RX = 84;
    const RY = 33;
    const TAU = Math.PI * 2;
    const GOLD = 'rgba(255, 214, 120, 0.92)';
    // ハートの形（中心 (cx, cy)・幅 w・高さ h。下が尖る）
    const heartPath = (cx, cy, w, h) => {
      g.beginPath();
      g.moveTo(cx, cy - h * 0.22);
      g.bezierCurveTo(cx - w * 0.06, cy - h * 0.55, cx - w * 0.52, cy - h * 0.55, cx - w * 0.5, cy - h * 0.1);
      g.bezierCurveTo(cx - w * 0.48, cy + h * 0.2, cx - w * 0.15, cy + h * 0.32, cx, cy + h * 0.5);
      g.bezierCurveTo(cx + w * 0.15, cy + h * 0.32, cx + w * 0.48, cy + h * 0.2, cx + w * 0.5, cy - h * 0.1);
      g.bezierCurveTo(cx + w * 0.52, cy - h * 0.55, cx + w * 0.06, cy - h * 0.55, cx, cy - h * 0.22);
      g.closePath();
    };
    // 女の人の影（足もと (fx, fy)・背の高さ h・腰のひねり sway）。くびれ・胸・腰のまるみ・ヒール
    const LEFT = [[-0.035, -0.83], [-0.13, -0.78], [-0.145, -0.72], [-0.165, -0.655], [-0.105, -0.585], [-0.08, -0.54], [-0.13, -0.47], [-0.175, -0.41], [-0.14, -0.29], [-0.085, -0.16], [-0.065, -0.07], [-0.03, -0.01]];
    const figure = (fx, fy, h, sway, fill, line, { arms = false, hair = null } = {}) => {
      // 長い髪（体の後ろ。腰まで流れる）
      if (hair) {
        g.fillStyle = hair;
        g.beginPath();
        g.moveTo(fx - 0.075 * h, fy - 0.93 * h);
        g.quadraticCurveTo(fx - 0.17 * h, fy - 0.74 * h, fx - 0.12 * h + sway * 6, fy - 0.5 * h);
        g.lineTo(fx + 0.12 * h + sway * 6, fy - 0.5 * h);
        g.quadraticCurveTo(fx + 0.17 * h, fy - 0.74 * h, fx + 0.075 * h, fy - 0.93 * h);
        g.closePath();
        g.fill();
      }
      // 掲げた腕（頭の上で、灯りを支える）
      if (arms) {
        g.strokeStyle = typeof fill === 'string' ? fill : '#f3d3e2';
        g.lineCap = 'round';
        g.lineWidth = 0.05 * h;
        for (const sd of [-1, 1]) {
          g.beginPath();
          g.moveTo(fx + sd * 0.12 * h, fy - 0.77 * h);
          g.quadraticCurveTo(fx + sd * 0.2 * h, fy - 0.92 * h, fx + sd * 0.04 * h, fy - 1.05 * h);
          g.stroke();
        }
        g.lineCap = 'butt';
      }
      const pts = [...LEFT.map(([px, py]) => [px + (py > -0.55 ? sway * (py + 0.55) * -1.2 : 0), py]),
        ...[...LEFT].reverse().map(([px, py]) => [-px + (py > -0.55 ? sway * (py + 0.55) * -1.2 : 0), py])];
      g.beginPath();
      const P = pts.map(([px, py]) => [fx + px * h, fy + py * h]);
      g.moveTo(P[0][0], P[0][1]);
      for (let i = 1; i < P.length - 1; i++) {
        const mx = (P[i][0] + P[i + 1][0]) / 2;
        const my = (P[i][1] + P[i + 1][1]) / 2;
        g.quadraticCurveTo(P[i][0], P[i][1], mx, my);
      }
      g.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      if (line) { g.strokeStyle = line; g.lineWidth = 1.3; g.stroke(); }
      // 頭と、肩に流れる長い髪
      g.beginPath();
      g.ellipse(fx + 0.012 * h, fy - 0.9 * h, 0.065 * h, 0.075 * h, 0, 0, TAU);
      g.fill();
      if (line) g.stroke();
      g.beginPath();
      g.moveTo(fx - 0.06 * h, fy - 0.93 * h);
      g.quadraticCurveTo(fx - 0.13 * h, fy - 0.78 * h, fx - 0.09 * h, fy - 0.66 * h);
      g.quadraticCurveTo(fx - 0.05 * h, fy - 0.76 * h, fx - 0.02 * h, fy - 0.86 * h);
      g.closePath();
      g.fill();
      // ヒール
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(fx + s * 0.045 * h, fy - 0.015 * h);
        g.lineTo(fx + s * 0.075 * h, fy + 0.012 * h);
        g.lineTo(fx + s * 0.02 * h, fy + 0.012 * h);
        g.closePath();
        g.fill();
      }
    };
    drawFloorSpiral({ g, x, y, t, k, col, A, RX, RY, TAU, GOLD });
    drawMirror({ g, x, y, t, busy, col, TAU, GOLD, heartPath, figure });
    // ---- 女神像（くびれた像。頭の上にハートの灯り）と、像からかかるヴェールの天蓋 ----
    const SH = 118;
    const statue = (px, py, sway) => {
      g.fillStyle = 'rgba(60, 10, 40, 0.35)';
      g.beginPath(); g.ellipse(px, py + 3, 17, 6, 0, 0, TAU); g.fill();
      g.fillStyle = '#d9a9c2';   // 台座
      g.fillRect(px - 14, py - 10, 28, 10);
      g.fillStyle = '#f3d3e2';
      g.beginPath(); g.ellipse(px, py - 10, 14, 5, 0, 0, TAU); g.fill();
      g.strokeStyle = GOLD;
      g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(px, py - 10, 13, 4.5, 0, 0, TAU); g.stroke();
      figure(px, py - 12, SH - 24, sway, '#f6dce9', 'rgba(232, 184, 79, 0.85)', { arms: true, hair: '#e79bc2' });
      // ハートの灯り（やわらかく息づく）
      const ly = py - SH - 4;
      const br = 0.8 + 0.2 * Math.sin(t * 1.6 + px * 0.05);
      const lg = g.createRadialGradient(px, ly, 1, px, ly, 30);
      lg.addColorStop(0, hexA(col, 0.6 * br));
      lg.addColorStop(1, hexA(col, 0));
      g.fillStyle = lg;
      g.fillRect(px - 30, ly - 30, 60, 60);
      g.fillStyle = '#ffe3f0';
      g.font = `bold 19px ${B.ui.fontFamily}`;
      g.fillText('♥', px, ly + 1);
      g.fillStyle = col;
      g.font = `bold 13px ${B.ui.fontFamily}`;
      g.fillText('♥', px, ly + 1);
    };
    const back = [[x - RX * 0.98, y - RY * 0.5], [x + RX * 0.98, y - RY * 0.5]];
    statue(back[0][0], back[0][1], 0.06);
    statue(back[1][0], back[1][1], -0.06);
    drawCanopy({ g, x, t, busy, col, TAU, GOLD, SH, back });
    drawBed({ g, x, y, col, RX, RY, TAU, GOLD, heartPath });
    // ハートの枕（二つ）と、ばらの花びら
    const by = y - 20;
    drawPillows({ g, x, col, RX, RY, TAU, heartPath, by });
    drawCandles({ g, x, y, t, col, RX, RY, TAU, heartPath });
    drawMist({ g, x, y, t, L, k, busy, a, col, TAU, GOLD, heartPath, by });
    drawNameTag({ g, x, y, L, a, ridden, col, A, RY, GOLD });
  }

  /**
   * 祭壇の手前（2026-12-20）：祭壇と、上の子を描いたあとに呼ぶ。
   *   捧げの器：寝台の左手前に立つ、ガラスの管（金のふた・ハートの栓）。捧げもの（k）が多いほど、中身がたまる。
   *   捧げの管：器から寝台へのびる、細いホース。誰も乗っていないときは、先の吸い口が、寝台の上に置いてある。
   *     主人公が乗ると、腰につながって、中を、粒が、器へ流れる（儀式のあいだは、速く・濃く）。
   *   乗っている子（on）：足もとに光の輪・立ちのぼるハート。儀式のあいだは、女神像の手から、桃色のリボンが、体を寝台にとめる。
   */
  function drawAltarFront(g, x, y, t, L, k, busy, a, on) {
    const col = L.color;
    const A = busy ? 0.35 : 1;
    const TAU = Math.PI * 2;
    g.save();
    g.globalAlpha = A;
    if (on) {
      const cy = on.lie ? on.y : on.y - on.H * 0.02;
      // 足もと（寝かされているときは、体の下）の光の輪
      for (let i = 0; i < 2; i++) {
        const u = (t * 0.5 + i / 2) % 1;
        g.strokeStyle = hexA(col, 0.7 * (1 - u));
        g.lineWidth = 2.5;
        g.beginPath(); g.ellipse(x, y - 14, 40 + 46 * u, 15 + 17 * u, 0, 0, TAU); g.stroke();
      }
      if (on.lie) {
        // 女神像の手から、リボンが、体を寝台にとめる（胸と、腰）
        for (const [sd, bx] of [[-1, -on.H * 0.2], [1, on.H * 0.18]]) {
          const hx = x + sd * 84 * 0.98;
          const hy0 = y - 33 * 0.5 - 100;
          g.strokeStyle = hexA(col, 0.95);
          g.lineWidth = 5;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(hx, hy0);
          g.quadraticCurveTo(hx - sd * 10, cy - 50, on.x + bx, cy - on.H * 0.13);
          g.stroke();
          g.strokeStyle = 'rgba(255, 255, 255, 0.65)';
          g.lineWidth = 1.4;
          g.stroke();
          // 体をまたぐ帯
          g.strokeStyle = hexA(col, 0.95);
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(on.x + bx, cy - on.H * 0.14);
          g.quadraticCurveTo(on.x + bx + 3, cy, on.x + bx, cy + on.H * 0.13);
          g.stroke();
          g.fillStyle = '#ffd36b';
          g.beginPath(); g.arc(on.x + bx, cy - on.H * 0.14, 3.2, 0, TAU); g.fill();
        }
      }
      // 立ちのぼるハート
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const n = on.lie ? 8 : 4;
      for (let i = 0; i < n; i++) {
        const u = (t * (on.lie ? 0.5 : 0.3) + i / n) % 1;
        g.globalAlpha = A * Math.sin(Math.PI * u) * 0.9;
        g.fillStyle = i % 2 ? '#ffffff' : col;
        g.font = `bold ${10 + (i % 3) * 3}px ${B.ui.fontFamily}`;
        g.fillText('♥', x + Math.sin(i * 2.1 + t * 0.6) * 58, y - 10 - 90 * u);
      }
      g.globalAlpha = A;
    }
    // ---- 捧げの器（寝台の左手前） ----
    const vx = x - 84 * 0.86;
    const vb = y + 46;          // 底
    const vh = 58;
    const vw = 17;
    g.fillStyle = 'rgba(60, 10, 40, 0.35)';
    g.beginPath(); g.ellipse(vx, vb + 2, 15, 5, 0, 0, TAU); g.fill();
    g.fillStyle = '#e8b84f';     // 台
    g.fillRect(vx - 12, vb - 5, 24, 6);
    g.fillRect(vx - 9, vb - 9, 18, 4);
    const top = vb - 9 - vh;
    g.fillStyle = 'rgba(50, 8, 36, 0.78)';   // ガラスの中（空の所）
    g.beginPath(); g.roundRect(vx - vw / 2, top, vw, vh, vw / 2); g.fill();
    g.save();
    g.beginPath(); g.roundRect(vx - vw / 2, top, vw, vh, vw / 2); g.clip();
    const lv = top + vh * (1 - (0.1 + 0.88 * k));
    const lg = g.createLinearGradient(0, lv, 0, top + vh);
    lg.addColorStop(0, '#ffd6ec');
    lg.addColorStop(0.2, hexA(col, 1));
    lg.addColorStop(1, 'rgba(150, 20, 90, 1)');
    g.fillStyle = lg;
    g.fillRect(vx - vw / 2, lv + Math.sin(t * 2.2) * 1.2, vw, vh);
    for (let i = 0; i < 3; i++) {   // 泡
      const u = (t * 0.4 + i / 3) % 1;
      g.fillStyle = `rgba(255, 255, 255, ${0.7 * Math.sin(Math.PI * u)})`;
      g.beginPath(); g.arc(vx + (i - 1) * 3.5, top + vh - (vh - (lv - top)) * u, 1.6, 0, TAU); g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(255, 214, 120, 0.95)';
    g.lineWidth = 1.8;
    g.beginPath(); g.roundRect(vx - vw / 2, top, vw, vh, vw / 2); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.55)';   // つや
    g.fillRect(vx - vw / 2 + 3, top + 8, 2.2, vh - 18);
    g.fillStyle = '#e8b84f';     // ふた
    g.fillRect(vx - vw / 2 - 2, top - 3, vw + 4, 5);
    g.fillStyle = col;
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♥', vx, top - 9);
    // ---- 捧げの管 ----
    const from = on?.hero ? { x: on.x - (on.lie ? 0 : 2), y: on.lie ? on.y - 4 : on.y - on.H * 0.42 } : { x: x - 30, y: y - 6 };
    hose(g, from, { x: vx, y: top - 4 }, on?.hero ? 26 : 14, col, t, on?.hero ? (on.lie ? 1 : 0.5) : 0);
    // 吸い口
    g.fillStyle = '#fff0f8';
    g.beginPath(); g.ellipse(from.x, from.y, 7, 5, 0, 0, TAU); g.fill();
    g.strokeStyle = hexA(col, 0.95);
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = col;
    g.font = `bold 9px ${B.ui.fontFamily}`;
    g.fillText('♥', from.x, from.y + 0.5);
    g.restore();
    if (!on) return;
    // 名札（乗っているあいだは、下の端に小さく）
    g.save();
    g.globalAlpha = 0.9;
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const label = on.lie ? `♥ ${L.label}に、寝かされている ♥` : `♥ ${L.label}の上 ♥`;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(60, 0, 40, 0.85)';
    g.strokeText(label, x, y + 33 + 40);
    g.fillStyle = '#ffe3f0';
    g.fillText(label, x, y + 33 + 40);
    g.restore();
  }

  return { drawPartAltars };
}
