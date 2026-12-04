// File: src/ui/worldOverlays.js
// マップの上に描くもの（2026-11-27 に main.js から切り出した）：夜・夢の色、客引きの印、床のトラップ・落ちている物（宝箱など）、
//   特別なマス、予告のマス、主人公の頭の上の札、夕暮れ・暗闇・夢の霧、仕掛けの罠、二人の絆（こすり合わせ）
//   どれもワールド座標で、battleFx のカメラに合わせて描く
import { FLOOR_TRAPS } from '../data/floorTraps.js';
import { viewZoom } from './viewZoom.js';
import { HERO_BADGES } from '../data/stage1Rework.js';
import { FORCED_GEAR } from '../data/forcedGear.js';

/** #rrggbb に透明度を付けた rgba（部位の祭壇。2026-12-03） */
const hexA = (hex, a) => { const n = parseInt(String(hex).slice(1, 7), 16); return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, a))})`; };

export function createWorldOverlays({ B, save, combat, exploration, battleFx, clock, isTitle }) {
  // マス (tx, ty) の床の高さ（高い床・段・地下）のぶん、ワールドの点 (wx, wy) を持ち上げる（2026-12-03：台の上の拾い物・罠・冒険者の札が、下の床に出ていた）
  const liftXY = (tx, ty, wx, wy) => {
    const map = exploration.map;
    const h = map && combat.liftOf && Number.isFinite(tx) ? combat.liftOf({ tx: Math.round(tx), ty: Math.round(ty) }) : 0;
    const p = h ? combat.viewPoint?.(wx, wy, h) : null;
    return p ? [p.x, p.y] : [wx, wy];
  };
  /**
   * 遠近（2026-12-02）：床に置かれた物（泉・宝・罠・大釜・特別なマス）を、奥行きの大きさで描く。
   *   主人公の足もとでの大きさを 1 として、手前ほど大きく・奥ほど小さく（前は、どこでも同じ大きさで、手前に来ると小さく見えた）
   */
  const depthS = (wx, wy) => {
    const P = viewZoom.persp;
    if (!P?.on) return 1;
    const r = battleFx.toScreenRaw(wx, wy);
    const s = P.ground(r.x, r.y).s / Math.max(0.01, P.ground(P.tx, P.ty).s);
    return Math.max(0.35, Math.min(2.4, s));
  };
  /** m0（ループの前の変換）に戻してから、点 p のまわりを奥行きの大きさに */
  const depthAt = (g, m0, p, wx, wy) => {
    g.setTransform(m0);
    const k = depthS(wx, wy);
    if (k === 1) return;
    g.translate(p.x, p.y);
    g.scale(k, k);
    g.translate(-p.x, -p.y);
  };
  function drawNightTint(g) {
    const n = exploration.night;
    if (!n) return;
    const k = n.fallen ? 1 : Math.min(1, n.turns / Math.max(1, n.at));
    const w = B.render.logicalWidth;
    const h = B.render.logicalHeight;
    g.save();
    g.globalAlpha = 0.08 + 0.17 * k;
    g.fillStyle = '#1a0630';
    g.fillRect(0, 0, w, h);
    if (n.fallen) {
      const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
      grad.addColorStop(0, 'rgba(255, 95, 210, 0)');
      grad.addColorStop(1, 'rgba(255, 95, 210, 0.22)');
      g.globalAlpha = 0.8 + 0.2 * Math.sin(clock.time * 1.5);
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
    g.restore();
  }

  function drawDreamTint(g) {
    if (!exploration.dream) return;
    const k = exploration.dreamDepth();
    const w = B.render.logicalWidth;
    const h = B.render.logicalHeight;
    const t = clock.time;
    g.save();
    g.globalAlpha = 0.1 + 0.25 * k;
    g.fillStyle = '#2a0838';
    g.fillRect(0, 0, w, h);
    const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * (0.45 - 0.2 * k), w / 2, h / 2, Math.max(w, h) * 0.7);
    grad.addColorStop(0, 'rgba(255, 140, 230, 0)');
    grad.addColorStop(1, `rgba(255, 140, 230, ${(0.15 + 0.35 * k).toFixed(3)})`);
    g.globalAlpha = 0.85 + 0.15 * Math.sin(t * (1 + k * 2));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    // とろけるしずく（深いほど多い）
    const n = Math.round(4 + 14 * k);
    for (let i = 0; i < n; i++) {
      const p = (t * (0.08 + 0.02 * (i % 4)) + i * 0.37) % 1;
      const x = ((i * 157) % w);
      g.globalAlpha = (0.15 + 0.25 * k) * (1 - p);
      g.fillStyle = i % 2 ? '#ff9de0' : '#c99bff';
      g.beginPath();
      g.ellipse(x, p * h * 0.35, 3 + k * 3, 8 + p * 20, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // 見えている床のトラップ（罠見の水晶で見えたもの）：床に光る円と 1 文字（良い効果は水色の縁、悪い効果はピンクの縁）
  function drawFloorTraps(g) {
    const list = (exploration.floorTraps ?? []).filter((t) => t.revealed);
    if (!list.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    const m0 = g.getTransform();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const k of list) {
      if (!exploration.map.isVisible(k.x, k.y)) continue;
      if (viewZoom.hiddenAt?.(k.x, k.y)) continue;   // 遠近：手前の壁に隠れている
      const def = FLOOR_TRAPS[k.id];
      if (!def) continue;
      const p = battleFx.toScreen(...liftXY(k.x, k.y, k.x * T + T / 2, k.y * T + T / 2));
      depthAt(g, m0, p, k.x * T + T / 2, k.y * T + T / 2);
      const edge = def.good ? '#9fe3ff' : '#ff4fa3';
      g.globalAlpha = 0.28 + 0.1 * Math.sin(t * 3 + k.x);
      g.fillStyle = def.color;
      g.beginPath();
      g.ellipse(p.x, p.y + 8, T * 0.38, T * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 0.9;
      g.strokeStyle = edge;
      g.lineWidth = 2;
      g.setLineDash([4, 3]);
      g.stroke();
      g.setLineDash([]);
      g.font = `bold 15px ${B.ui.fontFamily}`;
      g.fillStyle = edge;
      g.shadowColor = edge;
      g.shadowBlur = 8;
      g.fillText(def.icon, p.x, p.y + 6);
      g.shadowBlur = 0;
    }
    g.restore();
  }

  // 床に落ちている物：お金（金色の粒）と装備（ふわふわ浮かぶ札）
  const RELIC_COLOR = '#d9a6ff';
  function drawPickups(g) {
    const list = exploration.pickups ?? [];
    if (!list.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    const m0 = g.getTransform();
    for (const pk of list) {
      if (!exploration.map.isVisible(pk.x, pk.y)) continue;
      if (viewZoom.hiddenAt?.(pk.x, pk.y)) continue;   // 遠近：手前の壁に隠れている（2026-12-02）
      const p = battleFx.toScreen(...liftXY(pk.x, pk.y, pk.x * T + T / 2, pk.y * T + T - 14));
      depthAt(g, m0, p, pk.x * T + T / 2, pk.y * T + T - 14);
      const bob = Math.sin(t * 3 + pk.x * 1.7) * 3;
      if (pk.kind === 'gold') {
        g.save();
        g.shadowColor = '#ffd36b';
        g.shadowBlur = 10;
        for (let i = 0; i < 3; i++) {
          g.fillStyle = i === 1 ? '#fff0a8' : '#ffc94a';
          g.beginPath();
          g.ellipse(p.x - 8 + i * 8, p.y - 4 - (i === 1 ? 5 : 0) + bob * 0.3, 6, 4, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        continue;
      }
      const rare = pk.kind === 'weapon';
      const chest = pk.kind === 'chest';
      const arm = pk.kind === 'weaponItem';
      const mine = pk.kind === 'brattyBait';   // ネコメイドの「おあずけ」の雫（2026-12-01）
      const treat = pk.kind === 'treat';   // トレーナーのごほうび（2026-12-01）
      const yarn = pk.kind === 'catYarn';   // ネコメイドの毛糸玉の罠（2026-12-03）
      const color = treat ? '#ffb020' : mine || yarn ? '#ff5fa8' : chest ? (pk.item?.tier === 'gold' ? '#7ff0ff' : RELIC_COLOR) : rare || arm ? '#ffd36b' : '#9fe3ff';
      const glyph = treat ? '♡' : yarn ? '毛' : mine ? '雫' : chest ? '宝' : rare ? '砥' : arm ? '武' : '防';
      const y = p.y - 22 + bob;
      g.save();
      g.globalAlpha = 0.35;
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(p.x, p.y, 16, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      g.shadowColor = color;
      g.shadowBlur = 12 + 6 * Math.sin(t * 4);
      g.fillStyle = 'rgba(30, 14, 36, 0.92)';
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(p.x - 13, y - 13, 26, 26, 7);
      g.fill();
      g.stroke();
      g.shadowBlur = 0;
      g.font = `bold 15px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = color;
      g.fillText(glyph, p.x, y + 1);
      if (rare && pk.item.plus) {
        g.font = `bold 10px ${B.ui.fontFamily}`;
        g.fillStyle = '#ffffff';
        g.fillText(`+${pk.item.plus}`, p.x + 13, y - 12);
      }
      g.restore();
    }
    g.restore();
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
    const hero = exploration.hero;
    const heroFront = hero && hero.ty >= f.y && hero.ty - f.y <= 3 && Math.abs(hero.tx - f.x) <= 2;   // 2026-12-04：泉が大きくなったので、まわり 2 マス
    const inside = exploration.unitAt?.(f.x, f.y) || heroFront || [-2, -1, 0, 1, 2].some((dx) => [0, 1, 2].some((dy) => exploration.unitAt?.(f.x + dx, f.y + dy)));
    const A = (vis ? 1 : 0.45) * (inside ? 0.4 : 1);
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
    // ---- 中央の像：台座・受け皿・水晶のハート ----
    const top = c.y - 46 + Math.sin(t * 1.1) * 1.2;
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
    // 水晶のハート（ゆっくり回る光）
    const hy = top - 6;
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
    // 手前のハートの灯り（2026-12-04）
    lamp(c.x - RX * 1.5, c.y + RY * 1.75);
    lamp(c.x + RX * 1.5, c.y + RY * 1.75);
    g.globalAlpha = A;
    // ひび（2026-12-02：叩くたびに増える）
    const cracks = Math.max(0, (B.fountain?.hp ?? 4) - (f.hp ?? B.fountain?.hp ?? 4));
    if (cracks > 0) {
      g.strokeStyle = 'rgba(70, 20, 50, 0.9)';
      g.lineWidth = 2;
      for (let i = 0; i < cracks; i++) {
        const sx = c.x + (i % 2 ? 1 : -1) * (RX * (0.3 + 0.18 * i));
        const sy = c.y + RY * 0.35;
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx + (i % 2 ? -8 : 8), sy - 9);
        g.lineTo(sx + (i % 2 ? -3 : 3), sy - 18);
        g.lineTo(sx + (i % 2 ? -11 : 11), sy - 26);
        g.stroke();
      }
    }
    // 名札
    if (vis) {
      g.globalAlpha = 0.92;
      g.font = `bold 12px ${B.ui.fontFamily}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(60, 0, 40, 0.8)';
      g.strokeText(cracks > 0 ? `捧げの泉（あと ${f.hp}）` : '捧げの泉', c.x, c.y + RY * 1.45 + 26);
      g.fillStyle = '#ffd6ec';
      g.fillText(cracks > 0 ? `捧げの泉（あと ${f.hp}）` : '捧げの泉', c.x, c.y + RY * 1.45 + 26);
    }
    g.restore();
  }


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
      if (!map.isVisible(a.x, a.y) || viewZoom.hiddenAt?.(a.x, a.y)) continue;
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
      let busy = false;
      for (let dy = -2; dy <= 1 && !busy; dy++) for (let dx = -1; dx <= 1; dx++) if (exploration.unitAt?.(a.x + dx, a.y + dy)) { busy = true; break; }
      const hero = exploration.hero;
      if (hero && hero.ty > a.y && hero.ty - a.y <= 3 && Math.abs(hero.tx - a.x) <= 1) busy = true;   // 手前に主人公（名札・台が、頭にかかる）
      g.save();
      depthAt(g, m0, c, wx, wy);
      drawAltarBody(g, c.x, c.y, t, L, Math.min(1, (a.offered ?? 0) / 12), busy, a);
      g.restore();
    }
    g.setTransform(m0);
  }

  /** 祭壇の本体（中心 (x, y)・k：捧げものの多さ・busy：そばに誰かいる） */
  function drawAltarBody(g, x, y, t, L, k, busy, a) {
    const col = L.color;
    const A = busy ? 0.35 : 1;
    const RX = 64;
    const RY = 25;
    const TAU = Math.PI * 2;
    // ---- 足もとの光 ----
    const glow = g.createRadialGradient(x, y, 6, x, y, RX * 2.4);
    glow.addColorStop(0, hexA(col, (0.34 + 0.25 * k) * A));
    glow.addColorStop(1, hexA(col, 0));
    g.fillStyle = glow;
    g.beginPath();
    g.ellipse(x, y + 4, RX * 2.4, RY * 2.6, 0, 0, TAU);
    g.fill();
    g.globalAlpha = A;
    // ---- 床の紋の輪（ゆっくり回る） ----
    g.save();
    g.translate(x, y + 8);
    g.scale(1, RY / RX);
    g.strokeStyle = hexA(col, 0.6);
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, RX * 1.6, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255, 214, 120, 0.5)';
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, 0, RX * 1.36, 0, TAU); g.stroke();
    g.rotate(t * 0.12);
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * TAU;
      g.strokeStyle = i % 2 ? 'rgba(255, 214, 120, 0.55)' : hexA(col, 0.55);
      g.beginPath();
      g.moveTo(Math.cos(ang) * RX * 1.38, Math.sin(ang) * RX * 1.38);
      g.lineTo(Math.cos(ang) * RX * (i % 2 ? 1.5 : 1.58), Math.sin(ang) * RX * (i % 2 ? 1.5 : 1.58));
      g.stroke();
    }
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * TAU + 0.2;
      g.fillStyle = i % 2 ? '#ffffff' : col;
      g.fillText('♥', Math.cos(ang) * RX * 1.48, Math.sin(ang) * RX * 1.48);
    }
    g.restore();
    // ---- 柱（ハートの灯り） ----
    const PH = 104;
    const pillar = (px, py) => {
      g.fillStyle = 'rgba(60, 10, 40, 0.35)';
      g.beginPath(); g.ellipse(px, py + 3, 13, 5, 0, 0, TAU); g.fill();
      g.fillStyle = '#d9a9c2';
      g.beginPath(); g.ellipse(px, py, 11, 4.5, 0, 0, TAU); g.fill();
      g.fillRect(px - 11, py - 7, 22, 7);
      g.fillStyle = '#f3d3e2';
      g.beginPath(); g.ellipse(px, py - 7, 11, 4.5, 0, 0, TAU); g.fill();
      const sh = g.createLinearGradient(px - 7, 0, px + 7, 0);
      sh.addColorStop(0, '#c48fab');
      sh.addColorStop(0.45, '#fff1f7');
      sh.addColorStop(1, '#a8708e');
      g.fillStyle = sh;
      g.fillRect(px - 6.5, py - PH + 10, 13, PH - 17);
      g.strokeStyle = 'rgba(160, 90, 125, 0.45)';
      g.lineWidth = 1;
      for (const fx of [-3, 0, 3]) { g.beginPath(); g.moveTo(px + fx, py - PH + 12); g.lineTo(px + fx, py - 9); g.stroke(); }
      g.fillStyle = '#e8b84f';   // 金の輪
      for (const yy of [py - 22, py - PH * 0.55, py - PH + 14]) g.fillRect(px - 7.5, yy, 15, 3);
      g.fillStyle = '#f3d3e2';   // 柱頭
      g.beginPath(); g.ellipse(px, py - PH + 10, 12, 4.5, 0, 0, TAU); g.fill();
      g.fillStyle = '#e8b84f';
      g.beginPath(); g.ellipse(px, py - PH + 7, 10, 3.6, 0, 0, TAU); g.fill();
      // ハートの灯り（やわらかく息づく）
      const ly = py - PH - 4;
      const br = 0.8 + 0.2 * Math.sin(t * 1.6 + px * 0.05);
      const lg = g.createRadialGradient(px, ly, 1, px, ly, 26);
      lg.addColorStop(0, hexA(col, 0.55 * br));
      lg.addColorStop(1, hexA(col, 0));
      g.fillStyle = lg;
      g.fillRect(px - 26, ly - 26, 52, 52);
      g.fillStyle = '#ffe3f0';
      g.font = `bold 16px ${B.ui.fontFamily}`;
      g.fillText('♥', px, ly + 1);
      g.fillStyle = col;
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.fillText('♥', px, ly + 1);
    };
    const back = [[x - RX * 0.82, y - RY * 0.62], [x + RX * 0.82, y - RY * 0.62]];
    const front = [[x - RX * 0.98, y + RY * 0.62], [x + RX * 0.98, y + RY * 0.62]];
    for (const [px, py] of back) pillar(px, py);
    // ---- 奥の柱のあいだの、絹の幕（真上は、誰かいるときは描かない） ----
    if (!busy) {
      const [l, r] = back;
      const top = l[1] - PH + 12;
      const sway = Math.sin(t * 0.7) * 3;
      const silk = g.createLinearGradient(0, top, 0, top + 40);
      silk.addColorStop(0, hexA(col, 0.75));
      silk.addColorStop(1, 'rgba(255, 220, 238, 0.55)');
      g.fillStyle = silk;
      g.beginPath();
      g.moveTo(l[0], top);
      g.quadraticCurveTo(x, top + 34 + sway, r[0], top);
      g.lineTo(r[0], top + 8);
      g.quadraticCurveTo(x, top + 46 + sway, l[0], top + 8);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(255, 214, 120, 0.9)';
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(l[0], top + 8); g.quadraticCurveTo(x, top + 46 + sway, r[0], top + 8); g.stroke();
      g.fillStyle = '#ffd36b';
      g.beginPath(); g.arc(x, top + 27 + sway, 3, 0, TAU); g.fill();
    }
    // 柱から垂れる幕（外側へ）
    for (const [px, py] of back) {
      const dir = px < x ? -1 : 1;
      const top = py - PH + 12;
      const sw = Math.sin(t * 0.8 + px) * 2.5;
      g.fillStyle = hexA(col, 0.5);
      g.beginPath();
      g.moveTo(px, top);
      g.quadraticCurveTo(px + dir * 22 + sw, top + 40, px + dir * 14 + sw, top + 82);
      g.lineTo(px + dir * 4, top + 78);
      g.quadraticCurveTo(px + dir * 8, top + 36, px, top + 8);
      g.closePath();
      g.fill();
    }
    // ---- 三段の台 ----
    const slab = (cy, rx, ry, h, top, side) => {
      const sg = g.createLinearGradient(x - rx, 0, x + rx, 0);
      sg.addColorStop(0, side);
      sg.addColorStop(0.45, top);
      sg.addColorStop(1, side);
      g.fillStyle = sg;
      g.beginPath();
      g.ellipse(x, cy + h, rx, ry, 0, 0, Math.PI);
      g.lineTo(x - rx, cy);
      g.ellipse(x, cy, rx, ry, 0, Math.PI, 0, true);
      g.closePath();
      g.fill();
      g.fillStyle = top;
      g.beginPath(); g.ellipse(x, cy, rx, ry, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(232, 184, 79, 0.95)';   // 金の縁
      g.lineWidth = 2;
      g.beginPath(); g.ellipse(x, cy, rx - 1, ry - 1, 0, 0, TAU); g.stroke();
      g.beginPath(); g.ellipse(x, cy + h - 1.5, rx - 0.5, ry, 0, 0.04 * Math.PI, 0.96 * Math.PI); g.stroke();
    };
    slab(y - 2, RX, RY, 13, '#f6dbe7', '#b97f9c');
    // 一段目の前の宝石
    for (let i = 0; i < 7; i++) {
      const ang = 0.15 * Math.PI + (i / 6) * 0.7 * Math.PI;
      g.fillStyle = i % 2 ? '#ffd36b' : col;
      g.beginPath(); g.arc(x + Math.cos(ang) * RX * 0.99, y - 2 + 7 + Math.sin(ang) * RY, 2.4, 0, TAU); g.fill();
    }
    slab(y - 14, RX * 0.8, RY * 0.8, 12, '#fbe6ef', '#c992ad');
    slab(y - 25, RX * 0.62, RY * 0.62, 10, '#fff2f7', '#d8a7bf');
    // 段の上の、ばらの花びら（動かない）
    for (let i = 0; i < 9; i++) {
      const ang = 0.1 * Math.PI + ((i * 0.37) % 1) * 0.8 * Math.PI;
      const rr = i % 2 ? 0.88 : 0.72;
      g.fillStyle = i % 3 ? 'rgba(255, 120, 175, 0.9)' : 'rgba(255, 200, 225, 0.9)';
      g.beginPath(); g.ellipse(x + Math.cos(ang) * RX * rr, y - 2 + Math.sin(ang) * RY * rr * 0.9, 3.2, 1.8, ang, 0, TAU); g.fill();
    }
    // ---- 蝋燭（一段目の上の前側） ----
    for (let i = 0; i < 6; i++) {
      const ang = 0.1 * Math.PI + (i / 5) * 0.8 * Math.PI;
      const px = x + Math.cos(ang) * RX * 0.9;
      const py = y - 2 + Math.sin(ang) * RY * 0.86;
      const ch = 9 + (i % 3) * 3;
      g.fillStyle = '#fff4e6';
      g.fillRect(px - 2, py - ch, 4, ch);
      g.fillStyle = 'rgba(200, 150, 120, 0.6)';
      g.fillRect(px + 1, py - ch, 1, ch);
      const fl = 1 + 0.12 * Math.sin(t * 5 + i * 1.7);
      const fg = g.createRadialGradient(px, py - ch - 4, 0, px, py - ch - 4, 10);
      fg.addColorStop(0, 'rgba(255, 200, 150, 0.55)');
      fg.addColorStop(1, 'rgba(255, 160, 200, 0)');
      g.fillStyle = fg;
      g.fillRect(px - 10, py - ch - 14, 20, 20);
      g.fillStyle = '#ffd59a';
      g.beginPath();
      g.moveTo(px, py - ch - 8 * fl);
      g.quadraticCurveTo(px + 3, py - ch - 2, px, py - ch);
      g.quadraticCurveTo(px - 3, py - ch - 2, px, py - ch - 8 * fl);
      g.fill();
    }
    // ---- 寝床：ビロードの敷物・レースの縁・ハートの枕 ----
    const by = y - 27;
    const bx = RX * 0.5;
    const bry = RY * 0.5;
    g.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * TAU;
      g.beginPath(); g.arc(x + Math.cos(ang) * (bx + 2), by + Math.sin(ang) * (bry + 1), 2.6, 0, TAU); g.fill();
    }
    const vel = g.createRadialGradient(x - 6, by - 3, 2, x, by, bx);
    vel.addColorStop(0, hexA(col, 0.95));
    vel.addColorStop(1, '#7a1f4f');
    g.fillStyle = vel;
    g.beginPath(); g.ellipse(x, by, bx, bry, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255, 214, 120, 0.85)';
    g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(x, by, bx - 4, bry - 2.5, 0, 0, TAU); g.stroke();
    g.fillStyle = '#ffd6ec';   // ハートの枕（奥）
    g.font = `bold 18px ${B.ui.fontFamily}`;
    g.fillText('♥', x, by - bry + 2);
    // ---- 手前の柱 ----
    for (const [px, py] of front) pillar(px, py);
    // ---- 光の柱・後光・浮かぶ紋（誰かいるときは描かない） ----
    if (!busy) {
      const ch = 130 + 40 * k;
      const beam = g.createLinearGradient(0, by, 0, by - ch);
      beam.addColorStop(0, hexA(col, 0.3 + 0.25 * k));
      beam.addColorStop(1, hexA(col, 0));
      g.fillStyle = beam;
      g.fillRect(x - 22, by - ch, 44, ch);
      const gy = y - 132 + Math.sin(t * 1.1 + a.x) * 3;
      g.save();
      g.translate(x, gy);
      g.rotate(t * 0.25);
      g.strokeStyle = 'rgba(255, 214, 120, 0.55)';
      g.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * TAU;
        g.beginPath();
        g.moveTo(Math.cos(ang) * 34, Math.sin(ang) * 34);
        g.lineTo(Math.cos(ang) * (i % 2 ? 42 : 50), Math.sin(ang) * (i % 2 ? 42 : 50));
        g.stroke();
      }
      g.restore();
      g.strokeStyle = 'rgba(255, 214, 120, 0.9)';
      g.lineWidth = 2.5;
      g.beginPath(); g.arc(x, gy, 32, 0, TAU); g.stroke();
      g.strokeStyle = hexA(col, 0.8);
      g.lineWidth = 1.2;
      g.beginPath(); g.arc(x, gy, 28, 0, TAU); g.stroke();
      g.shadowColor = col;
      g.shadowBlur = 16 + 12 * k;
      drawAltarGlyph(g, L.glyph, x, gy, 20, col);
      g.shadowBlur = 0;
      // まわりを回る光の粒（捧げものが多いほど多い）
      const n = 4 + Math.round(8 * k);
      for (let i = 0; i < n; i++) {
        const ang = t * 0.7 + (i / n) * TAU;
        g.fillStyle = i % 2 ? 'rgba(255, 220, 140, 0.9)' : 'rgba(255, 255, 255, 0.85)';
        g.beginPath(); g.arc(x + Math.cos(ang) * 44, gy + Math.sin(ang) * 14, 1.8, 0, TAU); g.fill();
      }
    }
    // ---- リボンの名札 ----
    g.globalAlpha = 0.95 * A;
    g.font = `bold 13px ${B.ui.fontFamily}`;
    const label = (a.offered ?? 0) > 0 ? `${L.label}（捧げもの ${a.offered}）` : L.label;
    const w = g.measureText(label).width + 26;
    const ny = y + RY + 24;
    g.fillStyle = hexA(col, 0.9);
    g.beginPath();
    g.moveTo(x - w / 2 - 10, ny - 9); g.lineTo(x - w / 2, ny - 9); g.lineTo(x - w / 2, ny + 9); g.lineTo(x - w / 2 - 10, ny + 9); g.lineTo(x - w / 2 - 5, ny);
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(x + w / 2 + 10, ny - 9); g.lineTo(x + w / 2, ny - 9); g.lineTo(x + w / 2, ny + 9); g.lineTo(x + w / 2 + 10, ny + 9); g.lineTo(x + w / 2 + 5, ny);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(60, 0, 40, 0.88)';
    g.beginPath(); g.roundRect(x - w / 2, ny - 10, w, 20, 6); g.fill();
    g.strokeStyle = 'rgba(255, 214, 120, 0.9)';
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = '#ffe3f0';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, x, ny + 1);
  }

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


  /** ハートの檻（2026-12-01。combatTrapHarvest.js）：主人公のまわりに、ハートの格子。残りの秒を、輪と数字で */
  function drawTrapCage(g) {
    const cage = save.currentRun?.trapCage;
    const hero = exploration.hero;
    if (!cage || !(cage.left > 0) || !hero) return;
    const T = B.tile.size;
    const t = clock.time;
    const hb = combat.body(hero);
    const p = battleFx.toScreen(hb.x, hb.y);
    const k = Math.max(0, Math.min(1, cage.left / (cage.total || 10)));
    g.save();
    const R = T * 0.95;
    // 足もとの輪と、まわりの淡い桃色
    const glow = g.createRadialGradient(p.x, p.y, R * 0.3, p.x, p.y, R * 1.6);
    glow.addColorStop(0, 'rgba(255, 79, 163, 0.18)');
    glow.addColorStop(1, 'rgba(255, 79, 163, 0)');
    g.fillStyle = glow;
    g.fillRect(p.x - R * 1.6, p.y - R * 1.6, R * 3.2, R * 3.2);
    // 格子：縦の棒（後ろ側は薄く）と、上下の輪
    g.lineWidth = 4;
    const bars = 12;
    for (let i = 0; i < bars; i++) {
      const a = (i / bars) * Math.PI * 2 + t * 0.15;
      const x = p.x + Math.cos(a) * R;
      const yb = p.y + Math.sin(a) * R * 0.35 + 8;
      const front = Math.sin(a) > 0;
      g.globalAlpha = front ? 0.95 : 0.45;
      g.strokeStyle = front ? '#ff4fa3' : '#ff9fd0';
      g.beginPath();
      g.moveTo(x, yb);
      g.lineTo(x, yb - T * 1.5);
      g.stroke();
    }
    g.globalAlpha = 0.9;
    g.strokeStyle = '#ffd6ec';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(p.x, p.y + 8, R, R * 0.35, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.ellipse(p.x, p.y + 8 - T * 1.5, R, R * 0.35, 0, 0, Math.PI * 2);
    g.stroke();
    // てっぺんのハートと、残りの秒（減っていく輪）
    const ty = p.y + 8 - T * 1.5 - 34;
    g.globalAlpha = 1;
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(60, 0, 40, 0.6)';
    g.beginPath();
    g.arc(p.x, ty, 22, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#ff4fa3';
    g.beginPath();
    g.arc(p.x, ty, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `bold 20px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(Math.ceil(cage.left)), p.x, ty + 1);
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(60, 0, 40, 0.8)';
    g.strokeText('ハートの檻', p.x, ty - 34);
    g.fillStyle = '#ffd6ec';
    g.fillText('ハートの檻', p.x, ty - 34);
    g.restore();
  }

  /** 口づけの像（2026-12-01）：薄桃色の石の台座に、唇とハートの像。構えているあいだは、唇が赤く光る */
  function drawKissStatues(g) {
    if (viewZoom.persp?.on) return;   // 遠近：立体の像（ui/statue3d.js。dungeonView.unitsPersp）
    const t = clock.time;
    for (const u of exploration.units) {
      if (u.kind !== 'prop' || !u.prop?.kissStatue) continue;
      if (!exploration.map.explored[u.ty * exploration.map.w + u.tx]) continue;
      const b = combat.body(u);
      const p = battleFx.toScreen(b.x, b.y + 22);
      const vis = exploration.map.isVisible(u.tx, u.ty);
      const aiming = u.prop.aim != null;
      g.save();
      g.globalAlpha = vis ? 1 : 0.45;
      // 影と台座
      g.fillStyle = 'rgba(40, 0, 30, 0.35)';
      g.beginPath();
      g.ellipse(p.x, p.y, 22, 8, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e9d4de';
      g.strokeStyle = '#b8879f';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(p.x - 16, p.y - 16, 32, 14, 3);
      g.fill();
      g.stroke();
      // 柱
      g.fillStyle = '#f4e6ee';
      g.beginPath();
      g.roundRect(p.x - 8, p.y - 46, 16, 32, 4);
      g.fill();
      g.stroke();
      // 上の、ハートを抱いた唇
      const hy = p.y - 62 + Math.sin(t * 1.4 + u.tx) * 1.5;
      g.shadowColor = aiming ? '#ff4f7a' : '#ffc6dc';
      g.shadowBlur = aiming ? 22 : 8;
      g.fillStyle = '#f7e3ec';
      g.font = `bold 30px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('♥', p.x, hy);
      g.fillStyle = aiming ? '#ff2d6a' : '#d97796';
      g.font = `bold 17px ${B.ui.fontFamily}`;
      g.fillText('💋', p.x, hy + 1);
      g.shadowBlur = 0;
      // ひび
      const cracks = (B.trapHarvest?.statue?.hp ?? 5) - u.prop.hp;
      if (cracks > 0) {
        g.strokeStyle = 'rgba(90, 40, 60, 0.8)';
        g.lineWidth = 1.2;
        for (let i = 0; i < cracks; i++) {
          g.beginPath();
          g.moveTo(p.x - 4 + 4 * i, p.y - 44);
          g.lineTo(p.x + 2 - 3 * i, p.y - 34);
          g.lineTo(p.x - 2 + 5 * i, p.y - 22);
          g.stroke();
        }
      }
      if (vis) {
        g.globalAlpha = 0.9;
        g.font = `bold 11px ${B.ui.fontFamily}`;
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(60, 0, 40, 0.8)';
        g.strokeText('口づけの像', p.x, p.y + 12);
        g.fillStyle = '#ffd6ec';
        g.fillText('口づけの像', p.x, p.y + 12);
      }
      g.restore();
    }
  }

  /**
   * 冒険者が吸われている（2026-12-01）：足もとの桃色の光と、回るハートの輪（吸われるほど広く・速く）。冒険者から吸っている子へ、光の粒の流れ。
   *   半分を超えると、冒険者から淡い生気が立ちのぼって、その子へ吸いこまれていく。見えているときだけ。点滅はさせない
   */
  function drawNpcBinds(g) {
    const T = B.tile.size;
    const t = clock.time;
    for (const a of exploration.units) {
      const st = a.adv;
      if (a.kind !== 'adventurer' || !st || st.down > 0 || !st.binders?.length || !exploration.map.isVisible(a.tx, a.ty)) continue;
      const prog = Math.max(0, Math.min(1, 1 - (st.vigor ?? 1)));
      const rp = a.renderTile ? a.renderTile(1) : { x: a.tx, y: a.ty };
      const p = battleFx.toScreen(...liftXY(rp.x, rp.y, rp.x * T + T / 2, rp.y * T + T - 8));
      g.save();
      depthAt(g, g.getTransform(), p, rp.x * T + T / 2, rp.y * T + T - 8);
      // 足もとの光
      const R = 34 + 30 * prog;
      const glow = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, R);
      glow.addColorStop(0, `rgba(255, 110, 180, ${0.35 + 0.3 * prog})`);
      glow.addColorStop(1, 'rgba(255, 110, 180, 0)');
      g.fillStyle = glow;
      g.beginPath();
      g.ellipse(p.x, p.y, R, R * 0.45, 0, 0, Math.PI * 2);
      g.fill();
      // 回るハートの輪
      const n = 8;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let i = 0; i < n; i++) {
        const ang = t * (0.6 + 1.6 * prog) + (i / n) * Math.PI * 2;
        const hx = p.x + Math.cos(ang) * (R * 0.8);
        const hy = p.y + Math.sin(ang) * (R * 0.36);
        g.globalAlpha = 0.55 + 0.35 * prog;
        g.fillStyle = i % 2 ? '#ffffff' : '#ff8fc8';
        g.font = `bold ${10 + Math.round(4 * prog)}px ${B.ui.fontFamily}`;
        g.fillText('♥', hx, hy);
      }
      g.globalAlpha = 1;
      // 冒険者 → 吸っている子：光の粒の流れ
      const ac = battleFx.toScreen(...liftXY(rp.x, rp.y, rp.x * T + T / 2, rp.y * T - 18));
      // ハートの鎖（2026-12-02）：冒険者の胸と腰に巻きつく。吸われるほど締まり、速く回る
      for (const [dy, ph] of [[-6, 0], [18, 1.7]]) {
        const rx = 30 - 9 * prog;
        const ry = 9 - 2 * prog;
        const m = 14;
        for (let i = 0; i < m; i++) {
          const ang = t * (0.8 + 1.8 * prog) * (ph ? -1 : 1) + (i / m) * Math.PI * 2 + ph;
          const front = Math.sin(ang) > 0;
          g.globalAlpha = (front ? 0.95 : 0.4) * (0.7 + 0.3 * prog);
          g.fillStyle = i % 2 ? '#ffffff' : '#ff4fa3';
          g.font = `bold ${i % 2 ? 7 : 10 + Math.round(3 * prog)}px ${B.ui.fontFamily}`;
          g.fillText(i % 2 ? '●' : '♥', ac.x + Math.cos(ang) * rx, ac.y + dy + Math.sin(ang) * ry);
        }
      }
      g.globalAlpha = 1;
      for (const b of st.binders) {
        if (!exploration.units.includes(b)) continue;
        const brp = b.renderTile ? b.renderTile(1) : { x: b.tx, y: b.ty };
        const bc = battleFx.toScreen(...liftXY(brp.x, brp.y, brp.x * T + T / 2, brp.y * T - 22));
        const mx = (ac.x + bc.x) / 2;
        const my = Math.min(ac.y, bc.y) - 30 - 20 * prog;
        g.strokeStyle = `rgba(255, 170, 215, ${0.18 + 0.25 * prog})`;
        g.lineWidth = 2 + 3 * prog;
        g.beginPath();
        g.moveTo(ac.x, ac.y);
        g.quadraticCurveTo(mx, my, bc.x, bc.y);
        g.stroke();
        const m = 5 + Math.round(10 * prog);
        for (let j = 0; j < m; j++) {
          const u = (t * (0.5 + 0.9 * prog) + j / m) % 1;
          const qx = (1 - u) * (1 - u) * ac.x + 2 * (1 - u) * u * mx + u * u * bc.x;
          const qy = (1 - u) * (1 - u) * ac.y + 2 * (1 - u) * u * my + u * u * bc.y;
          g.globalAlpha = 0.85 * Math.sin(Math.PI * u);
          g.fillStyle = j % 3 === 0 ? '#9fe3ff' : j % 3 === 1 ? '#ffffff' : '#ff9fd0';   // 水色：冒険者の精
          g.beginPath();
          g.arc(qx, qy, 1.8 + 1.6 * prog, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      // 半分を超えると、淡い生気が立ちのぼる
      if (prog > 0.5) {
        const k = (prog - 0.5) * 2;
        for (let i = 0; i < 3; i++) {
          const u = (t * 0.35 + i / 3) % 1;
          const sx = ac.x + Math.sin(t * 0.9 + i * 2) * 8;
          const sy = ac.y - 8 - 36 * u;
          const sg = g.createRadialGradient(sx, sy, 1, sx, sy, 12);
          sg.addColorStop(0, `rgba(190, 235, 255, ${0.45 * k * Math.sin(Math.PI * u)})`);
          sg.addColorStop(1, 'rgba(190, 235, 255, 0)');
          g.fillStyle = sg;
          g.beginPath();
          g.arc(sx, sy, 12, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }
  }

  /**
   * 大釜の中身（2026-12-02。battle/combatCarryDest.js の cauldronPot）：溶かされた経験値が溜まっている大釜の上に、
   *   紫の水位のゲージと、立ちのぼる泡（満ちるほど多く）。満ちると、魔法陣から召喚される。点滅はさせない
   */
  function drawCauldronPots(g) {
    const run = save.currentRun;
    const cp = run?.cauldronPots;
    if (!cp || cp.floor !== run.floor) return;
    const T = B.tile.size;
    const t = clock.time;
    for (const pot of Object.values(cp.pots ?? {})) {
      if (!(pot.exp > 0) || !exploration.map.explored[pot.y * exploration.map.w + pot.x]) continue;
      const k = Math.max(0, Math.min(1, pot.exp / Math.max(1, pot.need)));
      const c = battleFx.toScreen(...liftXY(pot.x, pot.y, pot.x * T + T / 2, pot.y * T + T / 2 - 10));
      g.save();
      depthAt(g, g.getTransform(), c, pot.x * T + T / 2, pot.y * T + T / 2 - 10);
      g.globalAlpha = exploration.map.isVisible(pot.x, pot.y) ? 1 : 0.5;
      // 立ちのぼる泡
      const n = 3 + Math.round(7 * k);
      for (let i = 0; i < n; i++) {
        const u = (t * (0.4 + 0.3 * k) + i / n) % 1;
        const bx = c.x + Math.sin(i * 2.3 + t * 1.3) * 12;
        const by = c.y - 56 - 46 * u;
        g.fillStyle = i % 3 === 0 ? 'rgba(255, 159, 208, 0.75)' : 'rgba(201, 166, 255, 0.75)';
        g.beginPath();
        g.arc(bx, by, (2 + 2 * k) * Math.sin(Math.PI * u) + 0.5, 0, Math.PI * 2);
        g.fill();
      }
      // 水位のゲージ（大釜の上）
      const w = 46;
      const x = c.x - w / 2;
      const y = c.y - 104;
      g.fillStyle = 'rgba(20, 8, 30, 0.75)';
      g.beginPath();
      g.roundRect(x - 2, y - 2, w + 4, 9, 4);
      g.fill();
      const grad = g.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, '#9b6bff');
      grad.addColorStop(1, k >= 0.8 ? '#ff4fa3' : '#c9a6ff');
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(x, y, Math.max(4, w * k), 5, 3);
      g.fill();
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(20, 0, 16, 0.85)';
      const label = `大釜 ${Math.round(k * 100)}%`;
      g.strokeText(label, c.x, y - 3);
      g.fillStyle = '#e8d8ff';
      g.fillText(label, c.x, y - 3);
      g.restore();
    }
  }

  /**
   * 吸収（2026-12-02。battle/combatNpcAbsorb.js）：倒れた冒険者から、吸収している子へ、うずを巻いて吸い込まれていく光。
   *   その子の足もとに赤い渦・冒険者の上に「吸収」のゲージ（残りターン）と、止めるのに要る回数
   */
  function drawNpcAbsorbs(g) {
    const T = B.tile.size;
    const t = clock.time;
    for (const a of exploration.units) {
      const ab = a.adv?.absorb;
      if (a.kind !== 'adventurer' || !ab || !exploration.map.isVisible(a.tx, a.ty)) continue;
      const e = ab.by;
      if (!e || !exploration.units.includes(e)) continue;
      const k = 1 - ab.left / Math.max(1, ab.total);
      const rp = a.renderTile ? a.renderTile(1) : { x: a.tx, y: a.ty };
      const erp = e.renderTile ? e.renderTile(1) : { x: e.tx, y: e.ty };
      const af = battleFx.toScreen(...liftXY(rp.x, rp.y, rp.x * T + T / 2, rp.y * T + T - 10));
      const ac = battleFx.toScreen(...liftXY(rp.x, rp.y, rp.x * T + T / 2, rp.y * T - 6));
      const ef = battleFx.toScreen(...liftXY(erp.x, erp.y, erp.x * T + T / 2, erp.y * T + T - 8));
      const ec = battleFx.toScreen(...liftXY(erp.x, erp.y, erp.x * T + T / 2, erp.y * T - 26));
      g.save();
      // その子の足もとの渦（吸収が進むほど大きく、赤く）
      const R = 38 + 36 * k;
      const vg = g.createRadialGradient(ef.x, ef.y, 2, ef.x, ef.y, R);
      vg.addColorStop(0, `rgba(255, 45, 106, ${0.45 + 0.35 * k})`);
      vg.addColorStop(1, 'rgba(255, 45, 106, 0)');
      g.fillStyle = vg;
      g.beginPath();
      g.ellipse(ef.x, ef.y, R, R * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = `rgba(255, 211, 107, ${0.5 + 0.4 * k})`;
      g.lineWidth = 2;
      for (let arm = 0; arm < 3; arm++) {
        g.beginPath();
        for (let s = 0; s <= 24; s++) {
          const u = s / 24;
          const ang = -t * (1.5 + 2 * k) + arm * (Math.PI * 2 / 3) + u * Math.PI * 2.2;
          const r = R * (1 - u) * 0.95;
          const x = ef.x + Math.cos(ang) * r;
          const y = ef.y + Math.sin(ang) * r * 0.42;
          s ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      }
      // 冒険者の体からほどけて、その子へ吸い込まれていく光（うずを巻いて）
      const n = 10 + Math.round(20 * k);
      for (let j = 0; j < n; j++) {
        const u = (t * (0.45 + 0.6 * k) + j / n) % 1;
        const sw = Math.sin(u * Math.PI * 3 + j) * 22 * (1 - u);
        const x = ac.x + (ec.x - ac.x) * u + sw;
        const y = ac.y + (ec.y - ac.y) * u - Math.sin(Math.PI * u) * (30 + 20 * k);
        g.globalAlpha = 0.9 * Math.sin(Math.PI * u);
        g.fillStyle = j % 3 === 0 ? '#9fe3ff' : j % 3 === 1 ? '#ffffff' : '#ff4fa3';
        g.beginPath();
        g.arc(x, y, 2 + 2 * k, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      // 冒険者の足もとの、消えかけの輪
      g.strokeStyle = `rgba(159, 227, 255, ${0.6 * (1 - k) + 0.15})`;
      g.lineWidth = 2;
      g.setLineDash([4, 4]);
      g.beginPath();
      g.ellipse(af.x, af.y, 30 * (1 - 0.5 * k), 11 * (1 - 0.5 * k), 0, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      // ゲージ：吸収の進み（冒険者の上）
      const w = 84;
      const x = ac.x - w / 2;
      const y = ac.y - 86;
      g.fillStyle = 'rgba(30, 0, 14, 0.85)';
      g.beginPath();
      g.roundRect(x - 3, y - 3, w + 6, 11, 5);
      g.fill();
      const grad = g.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, '#ff9fd0');
      grad.addColorStop(1, '#ff2d6a');
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(x, y, Math.max(4, w * k), 5, 3);
      g.fill();
      g.font = `bold 13px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30, 0, 14, 0.9)';
      const label = `吸収 ${ab.total - ab.left}/${ab.total}`;
      g.strokeText(label, ac.x, y - 4);
      g.fillStyle = ab.left <= 3 ? '#ff6a8f' : '#ffd6ec';
      g.fillText(label, ac.x, y - 4);
      g.restore();
    }
  }

  function drawSpecialTiles(g) {
    drawCauldronPots(g);   // 大釜の中身（2026-12-02）
    drawNpcBinds(g);   // 冒険者が吸われている（2026-12-01）
    drawNpcAbsorbs(g);   // 冒険者の吸収（2026-12-02）
    drawFountain(g);
    drawPartAltars(g);   // 部位の祭壇（2026-12-03）
    drawKissStatues(g);
    drawTrapCage(g);
    const tiles = exploration.specialTiles ?? [];
    if (!tiles.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    const m0 = g.getTransform();
    for (const tile of tiles) {
      if (!exploration.map.explored[tile.y * exploration.map.w + tile.x]) continue;
      const p = battleFx.toScreen(...liftXY(tile.x, tile.y, tile.x * T + T / 2, tile.y * T + T - 10));
      depthAt(g, m0, p, tile.x * T + T / 2, tile.y * T + T - 10);
      if (tile.kind === 'soulScent') {
        // 魂の残り香：その子の色の、ゆらめく甘い霧とハート（期限が近いほど薄く）
        const vis = exploration.map.isVisible(tile.x, tile.y);
        const left = Math.max(0, Math.min(1, ((tile.untilTurn ?? 0) - exploration.turnCount) / (B.elite.traits.soulScent.turns || 1)));
        const bob = Math.sin(t * 2.5 + tile.x + tile.y) * 3;
        g.save();
        g.globalAlpha = (vis ? 0.75 : 0.3) * (0.35 + 0.65 * left);
        const glow = g.createRadialGradient(p.x, p.y - 10, 2, p.x, p.y - 10, 26);
        glow.addColorStop(0, tile.color ?? '#ff7ac0');
        glow.addColorStop(1, 'rgba(255, 122, 192, 0)');
        g.fillStyle = glow;
        g.beginPath();
        g.ellipse(p.x, p.y - 8, 26, 14, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = tile.color ?? '#ff7ac0';
        g.font = `bold 16px ${B.ui.fontFamily}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('♡', p.x, p.y - 22 + bob);
        g.restore();
        continue;
      }
      if (tile.kind === 'altar') {
        // 祭壇：白い光の柱と、浮かぶ眼のしるし
        const vis = exploration.map.isVisible(tile.x, tile.y);
        const bob = Math.sin(t * 2 + tile.x) * 3;
        g.save();
        g.globalAlpha = vis ? 1 : 0.4;
        g.fillStyle = 'rgba(60, 40, 70, 0.95)';
        g.strokeStyle = '#fff6c8';
        g.lineWidth = 2;
        g.beginPath();
        g.roundRect(p.x - 16, p.y - 18, 32, 18, 4);
        g.fill();
        g.stroke();
        const glow = g.createLinearGradient(p.x, p.y - 80, p.x, p.y - 18);
        glow.addColorStop(0, 'rgba(255, 246, 200, 0)');
        glow.addColorStop(1, `rgba(255, 246, 200, ${0.35 + 0.15 * Math.sin(t * 3)})`);
        g.fillStyle = glow;
        g.fillRect(p.x - 12, p.y - 80, 24, 62);
        g.shadowColor = '#fff6c8';
        g.shadowBlur = 14;
        g.fillStyle = '#fff6c8';
        g.font = `bold 22px ${B.ui.fontFamily}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('◉', p.x, p.y - 40 + bob);
        g.restore();
        continue;
      }
      const pulse = 0.55 + 0.45 * Math.sin(t * 4 + tile.x);
      const color = tile.kind === 'roulette' ? '#ffd36b' : '#ffcf4f';
      g.save();
      g.translate(p.x, p.y);
      g.scale(1, 0.42);
      g.globalAlpha = exploration.map.isVisible(tile.x, tile.y) ? 0.5 + 0.35 * pulse : 0.3;
      g.strokeStyle = color;
      g.lineWidth = 3;
      g.shadowColor = color;
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(0, 0, 24, 0, Math.PI * 2);
      g.stroke();
      if (tile.kind === 'roulette') {
        g.rotate(t * 2);
        for (let i = 0; i < 8; i++) {
          g.fillStyle = i % 2 ? '#ff4fa3' : '#ffd36b';
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, 18, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
          g.closePath();
          g.globalAlpha *= 0.9;
          g.fill();
        }
      } else {
        g.setLineDash([6, 4]);
        g.lineDashOffset = -t * 20;
        g.beginPath();
        g.arc(0, 0, 30, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = color;
        g.font = 'bold 22px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('♥', 0, 0);
      }
      g.restore();
    }
    g.restore();
  }

  // 予告のマス（2026-11-23。combat.warnTile）：床に光る印と、ひとこと
  function drawWarnTiles(g) {
    if (isTitle() || !exploration.map || exploration.base) return;
    const list = combat.activeWarnTiles?.() ?? [];
    if (!list.length) return;
    const T = B.tile.size;
    const pulse = 0.5 + 0.5 * Math.sin(clock.time * 7);
    const g0 = g;
    g = viewZoom.groundBegin(g0, B.render.logicalWidth, B.render.logicalHeight);   // 地面のマス：寄り・傾き・遠近（2026-12-02）
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const lifted = [];
    for (const t of list) {
      const s = battleFx.toScreenRaw(t.x * T, t.y * T);
      const lift = viewZoom.persp.on ? combat.liftOf({ tx: t.x, ty: t.y }) : 0;   // 高い床・段・地下のマス：その高さに、あとで（2026-12-03）
      if (lift) { lifted.push({ t, s, lift }); continue; }
      g.globalAlpha = 0.25 + 0.3 * pulse;
      g.fillStyle = t.color;
      g.beginPath();
      g.roundRect?.(s.x + 3, s.y + 3, T - 6, T - 6, 8);
      g.fill();
      g.globalAlpha = 0.6 + 0.4 * pulse;
      g.strokeStyle = t.color;
      g.lineWidth = 3;
      g.stroke();
      if (t.label) {
        g.globalAlpha = 1;
        g.fillStyle = '#ffffff';
        const lb = t.label;
        viewZoom.textAt(g, s.x + T / 2, s.y + T / 2, (gc, px, py) => { gc.font = `bold 13px ${B.ui.fontFamily}`; gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.fillStyle = '#ffffff'; gc.fillText(lb, px, py); });
      }
    }
    viewZoom.groundEnd(g0, g);
    for (const { t, s, lift } of lifted) {
      g0.save();
      viewZoom.liftedRectPath(g0, s.x + 3, s.y + 3, T - 6, T - 6, lift);
      g0.globalAlpha = 0.25 + 0.3 * pulse;
      g0.fillStyle = t.color;
      g0.fill();
      g0.globalAlpha = 0.6 + 0.4 * pulse;
      g0.strokeStyle = t.color;
      g0.lineWidth = 3;
      g0.stroke();
      if (t.label) {
        const q = viewZoom.liftedAt(s.x + T / 2, s.y + T / 2, lift);
        g0.globalAlpha = 1;
        g0.font = `bold 13px ${B.ui.fontFamily}`;
        g0.textAlign = 'center';
        g0.textBaseline = 'middle';
        g0.fillStyle = '#ffffff';
        g0.fillText(t.label, q.x, q.y);
      }
      g0.restore();
    }
  }

  // 主人公の頭の上の札（2026-11-23。data/stage1Rework.js の HERO_BADGES）：女の子の内部値（唇の印・カモ度・審判まで など）
  function drawHeroBadges(g) {
    if (isTitle() || !exploration.map || exploration.base) return;
    const run = save.currentRun;
    const meters = run.girlMeters ?? {};
    const here = new Set(exploration.units.filter((u) => u.kind === 'enemy' && u.hp > 0).map((u) => u.speciesId));
    const list = HERO_BADGES.filter((b) => here.has(b.species) && (b.show ? b.show(run) : (meters[b.key] ?? 0) > 0));
    // 果てる宣言（メイドさん など）：あと何回か・抗った回数を、いちばん上に
    const d = combat.declare;
    if (d) list.unshift({ label: '宣言', color: d.color ?? '#9fe3ff', count: true, declare: d, max: () => d.max });
    // 付けられ物（デメリット装備。2026-12-02）：付けられているあいだ、いつも札を出す
    const gears = (run.relics ?? []).filter((r) => r.forced && FORCED_GEAR[r.id]);
    if (gears.length) list.unshift({ label: '付けられ物', color: '#ff4f6a', gear: gears, max: () => 1 });
    const sealLeft = combat.heroSealed?.() ?? 0;   // お尻の封印
    if (sealLeft) list.unshift({ label: '封印', color: run.heroSeal.color ?? '#7755ff', seal: { left: sealLeft, items: run.heroSeal.items }, max: () => sealLeft });
    if (!list.length) return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const top = battleFx.toScreen(combat.body(hero).x, combat.feetY(hero) - T * 1.55);
    g.save();
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    list.slice(0, 4).forEach((b, i) => {
      const v = b.gear ? 1 : b.declare ? b.declare.left : b.seal ? b.seal.left : meters[b.key] ?? 0;
      const max = b.max(B);
      const full = b.gear ? true : b.seal ? true : b.declare ? v <= 1 : b.countdown ? v <= 1 : v >= max;
      const text = b.gear ? `⛓ ${b.gear.map((r) => FORCED_GEAR[r.id].icon + FORCED_GEAR[r.id].name).join('・')}` : b.seal ? `🔒 封印：${b.seal.items ? 'スキル・アイテム' : 'スキル'}（あと ${v}）` : b.declare ? `宣言：あと ${v} 回（抗い ${b.declare.resist}/${b.declare.need}）` : b.count ? `${b.label} ${Math.floor(v)}${b.countdown ? '' : `/${max}`}` : full && b.full ? b.full : `${b.label} ${Math.round(v)}`;
      const w = Math.max(70, g.measureText(text).width + 18);
      const x = top.x - w / 2;
      const y = top.y - 22 * (i + 1);
      const pulse = full ? 0.6 + 0.4 * Math.sin(clock.time * 6) : 1;
      g.globalAlpha = 0.9;
      g.fillStyle = 'rgba(24, 8, 30, 0.82)';
      g.beginPath();
      g.roundRect?.(x, y - 9, w, 18, 9);
      g.fill();
      g.strokeStyle = b.color;
      g.lineWidth = full ? 2.5 : 1.5;
      g.globalAlpha = pulse;
      g.stroke();
      // 満ちぐあい（数えるものは、残りの少なさ）
      const k = b.countdown || b.declare ? 1 - v / max : Math.min(1, v / max);
      g.globalAlpha = 0.35;
      g.fillStyle = b.color;
      g.fillRect(x + 3, y + 5, (w - 6) * k, 2);
      g.globalAlpha = 1;
      g.fillStyle = full ? b.color : '#ffe9f4';
      g.fillText(text, top.x, y);
    });
    g.restore();
  }

  /**
   * 付けた子の印（2026-12-02）：付けられ物を付けた子の頭の上に「⛓ 倒すと外れる」。首輪とリードは、その子まで紐を描く
   */
  function drawGearOwners(g) {
    if (isTitle() || !exploration.map || exploration.base) return;
    const gears = (save.currentRun.relics ?? []).filter((r) => r.forced && FORCED_GEAR[r.id]);
    if (!gears.length) return;
    const hero = exploration.hero;
    const t = clock.time;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const byOwner = new Map();
    for (const r of gears) byOwner.set(r.by, [...(byOwner.get(r.by) ?? []), r]);
    for (const [id, list] of byOwner) {
      const u = exploration.units.find((x) => x.id === id && x.hp > 0);
      if (!u || !exploration.map.isVisible(u.tx, u.ty)) continue;
      const head = battleFx.toScreen(combat.body(u).x, combat.head(u).y - 58);
      const text = `⛓ ${list.map((r) => FORCED_GEAR[r.id].icon).join('')} 倒すと外れる`;
      g.font = `bold 12px ${B.ui.fontFamily}`;
      const w = g.measureText(text).width + 14;
      g.globalAlpha = 0.92;
      g.fillStyle = 'rgba(60, 6, 20, 0.88)';
      g.beginPath();
      g.roundRect(head.x - w / 2, head.y - 9, w, 18, 9);
      g.fill();
      g.strokeStyle = '#ff4f6a';
      g.lineWidth = 1.5;
      g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = '#ffd6e0';
      g.fillText(text, head.x, head.y);
      // 首輪とリード：主人公の首から、その子の手まで、たるんだ紐
      if (list.some((r) => FORCED_GEAR[r.id].eff?.leash) && hero) {
        const a = battleFx.toScreen(combat.body(hero).x, combat.head(hero).y + 22);
        const b2 = battleFx.toScreen(combat.body(u).x, combat.body(u).y - 10);
        const sag = 30 + 6 * Math.sin(t * 2);
        g.strokeStyle = 'rgba(255, 79, 106, 0.85)';
        g.lineWidth = 2.5;
        g.setLineDash([6, 4]);
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.quadraticCurveTo((a.x + b2.x) / 2, (a.y + b2.y) / 2 + sag, b2.x, b2.y);
        g.stroke();
        g.setLineDash([]);
      }
    }
    g.restore();
  }

  // 夕暮れの野ばら：日が傾くほど、橙から紫に染まり、主人公のまわりだけが明るい
  function drawDusk(g) {
    const map = exploration.map;
    if (isTitle() || map?.duskR == null || map.theme?.id !== 'duskRoses') return;
    const k = map.duskK ?? 0;
    const hero = exploration.hero;
    const T = B.tile.size;
    const c = battleFx.toScreen(combat.body(hero).x, combat.feetY(hero) - T / 2);
    const W = B.render.logicalWidth;
    const H = B.render.logicalHeight;
    g.save();
    // 空の色：橙 → 茜 → 紫
    const tint = k < 0.5 ? `rgba(255, ${Math.round(150 - 80 * k * 2)}, 70, ${0.08 + 0.12 * k * 2})` : `rgba(${Math.round(255 - 140 * (k - 0.5) * 2)}, 70, ${Math.round(70 + 110 * (k - 0.5) * 2)}, ${0.2 + 0.1 * (k - 0.5) * 2})`;
    g.fillStyle = tint;
    g.fillRect(0, 0, W, H);
    if (k > 0.2) {
      const r = map.duskR * T;
      const grad = g.createRadialGradient(c.x, c.y, r * 0.6, c.x, c.y, r * 1.6);
      grad.addColorStop(0, 'rgba(20, 4, 30, 0)');
      grad.addColorStop(1, `rgba(20, 4, 30, ${(0.85 * (k - 0.2)) / 0.8})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
    }
    g.restore();
  }

  // 暗闇の階：主人公のまわりだけ見える
  function drawDarkness(g) {
    if (isTitle() || exploration.map?.theme?.id !== 'darkness') return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const c = battleFx.toScreen(combat.body(hero).x, combat.feetY(hero) - T / 2);
    const r = B.floorThemes.themes.darkness.fovRadius * T;
    const grad = g.createRadialGradient(c.x, c.y, r * 0.55, c.x, c.y, r * 1.5);
    grad.addColorStop(0, 'rgba(8, 0, 14, 0)');
    grad.addColorStop(1, 'rgba(8, 0, 14, 0.92)');
    g.save();
    g.fillStyle = grad;
    g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
    g.restore();
  }

  // 視界を奪う（夢の霧）：主人公のまわりだけが見え、外側は桃色の霧に沈む（ふわふわ揺れる）
  function drawDreamFog(g) {
    const dazzled = false;   // 目がくらむ（白い霧）は外した。夢の霧だけ
    if (isTitle() || (!combat.conditions.has('dreamFog') && !dazzled)) return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const c = battleFx.toScreen(combat.body(hero).x, combat.feetY(hero) - T / 2);
    const t = clock.time;
    const r = T * (B.skillTypes.fog.radius + 0.25 * Math.sin(t * 1.3));
    const grad = g.createRadialGradient(c.x, c.y, r * 0.5, c.x, c.y, r * 1.6);
    grad.addColorStop(0, dazzled ? 'rgba(255, 250, 235, 0)' : 'rgba(255, 170, 220, 0)');
    grad.addColorStop(0.6, dazzled ? 'rgba(255, 245, 220, 0.6)' : 'rgba(255, 140, 205, 0.55)');
    grad.addColorStop(1, dazzled ? 'rgba(255, 236, 200, 0.94)' : 'rgba(120, 40, 110, 0.93)');
    g.save();
    g.fillStyle = grad;
    g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
    // 漂うハートの泡
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + t * 0.15;
      const rr = r * (1.25 + 0.25 * Math.sin(t * 0.7 + i));
      g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 2 + i);
      g.fillStyle = i % 2 ? '#ffd6ec' : '#ff9fd0';
      g.beginPath();
      g.arc(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr * 0.7, 3 + (i % 3), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function drawTraps(g) {
    const traps = exploration.traps ?? [];
    if (!traps.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    const m0 = g.getTransform();
    for (const trap of traps) {
      if (!exploration.map.isVisible(trap.x, trap.y)) continue;
      const p = battleFx.toScreen(...liftXY(trap.x, trap.y, trap.x * T + T / 2, trap.y * T + T - 10));
      depthAt(g, m0, p, trap.x * T + T / 2, trap.y * T + T - 10);
      const pulse = 0.55 + 0.45 * Math.sin(t * 4 + trap.x);
      g.save();
      g.translate(p.x, p.y);
      g.scale(1, 0.42);
      g.globalAlpha = 0.35 + 0.35 * pulse;
      g.strokeStyle = trap.color;
      g.lineWidth = 3;
      g.shadowColor = trap.color;
      g.shadowBlur = 10;
      g.beginPath();
      g.arc(0, 0, 22, 0, Math.PI * 2);
      g.stroke();
      g.rotate(t * 1.5);
      g.beginPath();
      g.moveTo(0, 9);
      g.bezierCurveTo(-14, 0, -10, -11, 0, -4);
      g.bezierCurveTo(10, -11, 14, 0, 0, 9);
      g.stroke();
      g.restore();
    }
    g.restore();
  }

  // 敵どうしの絆：二人の間に、ハートのゲージと残り秒数。完遂した二人は、ハートの糸でつながって見える
  /**
   * 耳拘束（2026-11-28。battle/combatEarLock.js）：吸い付いている子に、ひと目で分かる演出。
   *   足もとの脈打つ輪・体を包む光・唇から主人公の耳へ流れるハートの鎖・頭の上の札（どちらの耳か・振りほどきの進み）。
   *   主人公の耳の側には、脈打つハート。我慢が尽きていれば、主人公の頭の上に「耳キスで果てるまで あと N 秒」
   */
  function drawEarLocks(g) {
    const locks = combat.earLocks?.() ?? [];
    if (!locks.length || isTitle()) return;
    const t = clock.time;
    const hero = exploration.hero;
    const hh = combat.head(hero);
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const lock of locks) {
      const e = exploration.units.find((u) => u.id === lock.id);
      if (!e) continue;
      const C = combat.earCfgOf(e) ?? B.earLock;
      const col = combat.theme(e).main;
      const b = battleFx.toScreen(combat.body(e).x, combat.body(e).y);
      const h = battleFx.toScreen(combat.head(e).x, combat.head(e).y);
      const sx = lock.side === 'R' ? 1 : -1;
      const ear = battleFx.toScreen(hh.x + (Math.sign(e.tx - hero.tx) || sx) * 14, hh.y + 18);
      const pulse = 0.5 + 0.5 * Math.sin(t * 6 + lock.id);
      // 足もとの輪と、体を包む光
      g.globalAlpha = 0.55 + 0.35 * pulse;
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(b.x, b.y + 40, 26 + 6 * pulse, 9 + 2 * pulse, 0, 0, Math.PI * 2);
      g.stroke();
      const glow = g.createRadialGradient(b.x, b.y, 6, b.x, b.y, 46);
      glow.addColorStop(0, `${col}55`);
      glow.addColorStop(1, `${col}00`);
      g.globalAlpha = 0.6 + 0.4 * pulse;
      g.fillStyle = glow;
      g.fillRect(b.x - 50, b.y - 50, 100, 100);
      // 唇から耳へ流れるハートの鎖
      const from = { x: h.x, y: h.y + 26 };
      const n = 6;
      for (let i = 0; i < n; i++) {
        const u = ((t * 1.2 + i / n) % 1);
        const x = from.x + (ear.x - from.x) * u;
        const y = from.y + (ear.y - from.y) * u - Math.sin(u * Math.PI) * 8;
        g.globalAlpha = 0.85 * Math.sin(u * Math.PI);
        g.fillStyle = i % 2 ? '#ffd6ec' : col;
        g.font = `bold ${10 + Math.round(4 * Math.sin(u * Math.PI))}px sans-serif`;
        g.fillText('♥', x, y);
      }
      // 主人公の耳の側の、脈打つハート
      g.globalAlpha = 0.6 + 0.4 * pulse;
      g.fillStyle = col;
      g.font = `bold ${14 + Math.round(4 * pulse)}px sans-serif`;
      g.fillText('♥', ear.x, ear.y);
      // 札：どちらの耳か・振りほどきの進み（彼女の方を向く）。頭の上は名前と台詞で混むので、主人公と反対の横に
      const label = `♡${lock.side === 'R' ? '右耳' : '左耳'}に吸い付き中`;
      const pips = '●'.repeat(lock.shake) + '○'.repeat(Math.max(0, C.shake - lock.shake));
      g.globalAlpha = 0.95;
      g.font = `bold 12px ${B.ui.fontFamily}`;
      const w = Math.max(g.measureText(label).width, 150) + 16;
      const away = Math.sign(e.tx - hero.tx) || sx;
      const SW = B.render.logicalWidth;
      let lx = b.x + away * (w / 2 + 30);
      if (lx - w / 2 < 8 || lx + w / 2 > SW - 8) lx = b.x - away * (w / 2 + 30);   // 画面からはみ出す側なら、反対の横へ
      lx = Math.max(w / 2 + 8, Math.min(SW - w / 2 - 8, lx));
      const ly = b.y - 6;
      g.fillStyle = 'rgba(30, 6, 30, 0.85)';
      g.beginPath();
      g.roundRect(lx - w / 2, ly - 17, w, 34, 8);
      g.fill();
      g.strokeStyle = col;
      g.lineWidth = 1.5;
      g.stroke();
      g.fillStyle = '#ffd6ec';
      g.fillText(label, lx, ly - 8);
      g.fillStyle = '#9fe3ff';
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.fillText(`振りほどく ${pips}（こちらを向く）`, lx, ly + 8);
    }
    // 我慢が尽きている：耳キスで果てるまでの残り（主人公の番に何もしないと減る）
    const left = combat.earClimaxLeft?.();
    if (left != null) {
      const hb = combat.body(hero);
      const p = battleFx.toScreen(hb.x, hb.y + 66);   // 足もとの下（頭の上は、札や台詞で混むので）
      const urgent = left <= 5;
      g.globalAlpha = urgent ? 0.7 + 0.3 * Math.sin(t * 10) : 0.95;
      g.font = `bold ${urgent ? 16 : 14}px ${B.ui.fontFamily}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
      const text = `耳キスで果てるまで あと ${Math.ceil(left)} 秒（動けば数え直し）`;
      g.strokeText(text, p.x, p.y);
      g.fillStyle = urgent ? '#ff4fd2' : '#ffb3e6';
      g.fillText(text, p.x, p.y);
    }
    g.restore();
  }

  function drawPairBonds(g) {
    const bonds = combat.bonds;
    const t = clock.time;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const pair of bonds.active) {
      if (!exploration.map.isVisible(pair.a.tx, pair.a.ty) && !exploration.map.isVisible(pair.b.tx, pair.b.ty)) continue;
      const mid = bonds.mid(pair);
      const p = battleFx.toScreen(mid.x, mid.y - 112);
      const k = bonds.progress(pair);
      const ta = combat.theme(pair.a);
      const tb = combat.theme(pair.b);
      const beat = 1 + 0.08 * Math.pow(Math.max(0, Math.sin(t * (4 + 4 * k))), 4);
      const r = 17 * beat;
      // ハートの外枠と、下から満ちていく中身
      const heart = () => {
        g.beginPath();
        g.moveTo(0, r * 0.9);
        g.bezierCurveTo(-r * 0.2, r * 0.7, -r * 1.1, r * 0.1, -r * 1.05, -r * 0.35);
        g.bezierCurveTo(-r * 1.0, -r * 1.0, -r * 0.2, -r * 1.05, 0, -r * 0.45);
        g.bezierCurveTo(r * 0.2, -r * 1.05, r * 1.0, -r * 1.0, r * 1.05, -r * 0.35);
        g.bezierCurveTo(r * 1.1, r * 0.1, r * 0.2, r * 0.7, 0, r * 0.9);
        g.closePath();
      };
      g.save();
      g.translate(p.x, p.y);
      g.fillStyle = 'rgba(30, 6, 30, 0.75)';
      heart();
      g.fill();
      g.save();
      heart();
      g.clip();
      const grad = g.createLinearGradient(-r, 0, r, 0);
      grad.addColorStop(0, ta.main);
      grad.addColorStop(1, tb.main);
      g.fillStyle = grad;
      g.fillRect(-r * 1.2, r * 0.95 - r * 1.95 * k, r * 2.4, r * 1.95 * k);
      g.restore();
      g.lineWidth = 2;
      g.strokeStyle = '#ffe3f2';
      g.shadowColor = ta.main;
      g.shadowBlur = 8 + 8 * k;
      heart();
      g.stroke();
      g.shadowBlur = 0;
      g.font = `bold 13px ${B.ui.fontFamily}`;
      g.lineJoin = 'round';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
      const label = `${Math.ceil(bonds.remainingSec(pair))}s`;
      g.fillStyle = '#ffffff';
      g.strokeText(label, 0, r + 12);
      g.fillText(label, 0, r + 12);
      // 段階の印（♡ が満ちるごとに増える）
      const marks = '♥'.repeat(pair.stage) + '♡'.repeat(B.pairBond.stages.length + 1 - pair.stage);
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.fillStyle = ta.glow;
      g.strokeText(marks, 0, -r - 10);
      g.fillText(marks, 0, -r - 10);
      g.restore();
    }
    g.restore();
  }

  return { drawEarLocks, drawNightTint, drawFloorTraps, drawPickups, drawSpecialTiles, drawWarnTiles, drawHeroBadges, drawGearOwners, drawDusk, drawDarkness, drawDreamFog, drawTraps, drawPairBonds };
}
