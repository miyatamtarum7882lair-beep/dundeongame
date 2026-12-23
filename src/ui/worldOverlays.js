// File: src/ui/worldOverlays.js
// マップの上に描くもの（2026-11-27 に main.js から切り出した）：夜・夢の色、客引きの印、床のトラップ・落ちている物（宝箱など）、
//   特別なマス、予告のマス、主人公の頭の上の札、夕暮れ・暗闇・夢の霧、仕掛けの罠、二人の絆（こすり合わせ）
//   どれもワールド座標で、battleFx のカメラに合わせて描く
import { FLOOR_TRAPS } from '../data/floorTraps.js';
import { viewZoom } from './viewZoom.js';
import { FORCED_GEAR } from '../data/forcedGear.js';

/** #rrggbb に透明度を付けた rgba（部位の祭壇。2026-12-03） */
const hexA = (hex, a) => { const n = parseInt(String(hex).slice(1, 7), 16); return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, a))})`; };

export function createWorldOverlays({ B, save, combat, exploration, battleFx, clock, isTitle, unitView = null }) {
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
  /**
   * キャラの絵を、この面に、もう一度描く（2026-12-20）。泉・祭壇は、キャラの上の層に描くので、中にいる子・乗っている子は、置き物を描いたあとに、描き直す
   *   （前は、置き物ごと透かしていて、「中にいる・乗っている」ように見えなかった）。変換は、ループの前のもの（画面の座標）で呼ぶ。
   *   o：ox・oy（画面のずれ px）・lie（寝かせる：頭が右）・clipBelow（足もとから、背の何割を描かないか：水に沈んだ足）・alpha
   *   返り値 { x, y（描いた足もと）, sc, H（背の高さ px） }。絵が無ければ null
   */
  const redrawUnit = (g, u, o = {}) => {
    const v = unitView?.(u);
    const fw = combat.feetAt?.(u);
    if (!v || !fw || typeof v.draw !== 'function') return null;
    const T = B.tile.size;
    const p = battleFx.toScreen(fw.x, fw.y);
    const p1 = battleFx.toScreen(fw.x + T, fw.y);
    const sc = Math.min(3, Math.hypot(p1.x - p.x, p1.y - p.y) / T);
    const H = B.tile.spriteH * sc;
    const x = p.x + (o.ox ?? 0);
    const y = p.y + (o.oy ?? 0);
    const x0 = v.x;
    const y0 = v.y;
    const ns = v.noShadow;
    g.save();
    if (o.alpha != null) g.globalAlpha *= o.alpha;
    if (o.clipBelow) { g.beginPath(); g.rect(x - 600, y - 1200, 1200, 1200 - o.clipBelow * H); g.clip(); }
    g.imageSmoothingEnabled = false;
    if (o.lie) { g.translate(x - H * 0.5, y); g.rotate(Math.PI / 2); } else g.translate(x, y);
    g.scale(sc, sc);
    v.x = 0; v.y = 0; v.noShadow = true;
    try { v.draw(g); } finally { v.x = x0; v.y = y0; v.noShadow = ns; }
    g.restore();
    return { x, y, sc, H };
  };
  /** (cx, cy) のまわり（横 ±rx・縦 y0〜y1 マス）にいる、見えている子を、奥から順に */
  const unitsAround = (cx, cy, rx, y0, y1) => (exploration.units ?? [])
    .filter((u) => u && u.hp !== 0 && !u.cloaked && Math.abs(u.tx - cx) <= rx && u.ty - cy >= y0 && u.ty - cy <= y1 && exploration.map.isVisible(u.tx, u.ty))
    .sort((a, b) => a.ty - b.ty);
  /** たるんだホース（p0 → p3。まん中が sag 下がる）。中を、粒が p0 から p3 へ流れる（flow 0〜1 で濃く） */
  const hose = (g, p0, p3, sag, col, t, flow) => {
    const p1 = { x: p0.x + (p3.x - p0.x) * 0.3, y: p0.y + (p3.y - p0.y) * 0.3 + sag };
    const p2 = { x: p0.x + (p3.x - p0.x) * 0.7, y: p0.y + (p3.y - p0.y) * 0.7 + sag };
    const path = () => { g.beginPath(); g.moveTo(p0.x, p0.y); g.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y); };
    g.save();
    g.lineCap = 'round';
    path(); g.strokeStyle = 'rgba(70, 10, 45, 0.6)'; g.lineWidth = 7; g.stroke();
    path(); g.strokeStyle = 'rgba(255, 228, 242, 0.9)'; g.lineWidth = 5; g.stroke();
    path(); g.strokeStyle = hexA(col, 0.35 + 0.5 * flow); g.lineWidth = 3; g.stroke();
    if (flow > 0.01) {
      for (let i = 0; i < 6; i++) {
        const u = (t * 0.8 + i / 6) % 1;
        const a = (1 - u) ** 3; const b = 3 * (1 - u) ** 2 * u; const c = 3 * (1 - u) * u * u; const d = u ** 3;
        g.globalAlpha = flow * Math.sin(Math.PI * u);
        g.fillStyle = i % 2 ? '#ffffff' : col;
        g.beginPath();
        g.arc(a * p0.x + b * p1.x + c * p2.x + d * p3.x, a * p0.y + b * p1.y + c * p2.y + d * p3.y, 2.2, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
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

  // ── 床に落ちている物の形（2026-12-09：1 文字の札から、物の形に） ──
  function drawTwinkle(g, x, y, r, c) {
    g.save();
    g.fillStyle = c;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.moveTo(x, y - r * 2);
    g.quadraticCurveTo(x, y, x + r * 2, y);
    g.quadraticCurveTo(x, y, x, y + r * 2);
    g.quadraticCurveTo(x, y, x - r * 2, y);
    g.quadraticCurveTo(x, y, x, y - r * 2);
    g.fill();
    g.restore();
  }
  function heartPath(g, x, y, s) {
    g.beginPath();
    g.moveTo(x, y + s * 0.9);
    g.bezierCurveTo(x - s * 1.3, y + s * 0.1, x - s * 0.8, y - s * 0.9, x, y - s * 0.35);
    g.bezierCurveTo(x + s * 0.8, y - s * 0.9, x + s * 1.3, y + s * 0.1, x, y + s * 0.9);
    g.closePath();
  }
  // 宝箱：丸い蓋・金の帯・ハートの錠。金の箱は水色の宝石、遺物の箱は紫
  function drawChestIcon(g, x, y, color, gold, t) {
    const w = 26, h = 14;
    const by = y - 2;
    // 隙間から漏れる光
    g.save();
    g.globalAlpha = 0.5 + 0.15 * Math.sin(t * 1.4);
    g.fillStyle = color;
    g.fillRect(x - w / 2 + 2, by - 1.5, w - 4, 3);
    g.restore();
    // 本体
    const grd = g.createLinearGradient(0, by, 0, by + h);
    grd.addColorStop(0, gold ? '#7a3f5c' : '#5d2f63');
    grd.addColorStop(1, gold ? '#40182e' : '#2c1236');
    g.fillStyle = grd;
    g.strokeStyle = '#ffd36b';
    g.lineWidth = 1.6;
    g.beginPath();
    g.roundRect(x - w / 2, by, w, h, 3);
    g.fill();
    g.stroke();
    // 蓋（丸い）
    const lg = g.createLinearGradient(0, by - 11, 0, by);
    lg.addColorStop(0, gold ? '#a5577c' : '#8a4b94');
    lg.addColorStop(1, gold ? '#6a2a4c' : '#4b2257');
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(x - w / 2, by);
    g.lineTo(x - w / 2, by - 5);
    g.quadraticCurveTo(x - w / 2, by - 12, x, by - 12);
    g.quadraticCurveTo(x + w / 2, by - 12, x + w / 2, by - 5);
    g.lineTo(x + w / 2, by);
    g.closePath();
    g.fill();
    g.stroke();
    // 金の帯
    g.shadowBlur = 0;
    g.fillStyle = '#ffd36b';
    for (const dx of [-8, 8]) {
      g.fillRect(x + dx - 1.5, by - 11, 3, h + 11);
    }
    // ハートの錠
    g.fillStyle = gold ? '#7ff0ff' : '#ff7ac0';
    heartPath(g, x, by + 3, 4.2);
    g.fill();
    g.strokeStyle = '#fff3c4';
    g.lineWidth = 1;
    g.stroke();
    // 蓋のつや
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x - 9, by - 9);
    g.quadraticCurveTo(x - 4, by - 11, x - 1, by - 11);
    g.stroke();
  }
  // ごほうび：包み紙のハートの飴
  function drawTreatIcon(g, x, y, color, t) {
    g.fillStyle = '#ffd9ec';
    for (const sd of [-1, 1]) {
      g.beginPath();
      g.moveTo(x + sd * 7, y);
      g.lineTo(x + sd * 14, y - 5);
      g.lineTo(x + sd * 13, y);
      g.lineTo(x + sd * 14, y + 5);
      g.closePath();
      g.fill();
    }
    const hg = g.createRadialGradient(x - 3, y - 3, 1, x, y, 10);
    hg.addColorStop(0, '#fff1c8');
    hg.addColorStop(1, color);
    g.fillStyle = hg;
    heartPath(g, x, y, 8.5);
    g.fill();
    g.strokeStyle = '#ff5fa8';
    g.lineWidth = 1.4;
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.beginPath();
    g.arc(x - 3, y - 2, 3, Math.PI * 1.1, Math.PI * 1.6);
    g.stroke();
  }
  // 毛糸玉：糸の巻きと、ほどけた糸
  function drawYarnIcon(g, x, y, color, t) {
    const yg = g.createRadialGradient(x - 3, y - 3, 1, x, y, 11);
    yg.addColorStop(0, '#ffc2e0');
    yg.addColorStop(1, '#d13d86');
    g.fillStyle = yg;
    g.beginPath();
    g.arc(x, y, 10, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,230,245,0.75)';
    g.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.ellipse(x, y, 10, 4 + i * 1.5, -0.6 + i * 0.5, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = color;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x + 8, y + 6);
    g.bezierCurveTo(x + 14, y + 12, x + 4, y + 16, x + 12 + Math.sin(t) * 2, y + 20);
    g.stroke();
  }
  // おあずけの雫：ピンクの涙形に小さなハート
  function drawDropIcon(g, x, y, color) {
    const dg = g.createLinearGradient(0, y - 12, 0, y + 10);
    dg.addColorStop(0, '#ffd1e8');
    dg.addColorStop(1, color);
    g.fillStyle = dg;
    g.beginPath();
    g.moveTo(x, y - 13);
    g.bezierCurveTo(x + 4, y - 5, x + 10, y, x + 10, y + 4);
    g.arc(x, y + 4, 10, 0, Math.PI, false);
    g.bezierCurveTo(x - 10, y, x - 4, y - 5, x, y - 13);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,0.8)';
    heartPath(g, x, y + 4, 3.5);
    g.fill();
  }
  // 砥石：斜めの石と、研いだ刃の光
  function drawStoneIcon(g, x, y, color) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.35);
    const sg = g.createLinearGradient(0, -6, 0, 6);
    sg.addColorStop(0, '#c9c3d8');
    sg.addColorStop(1, '#6c6580');
    g.fillStyle = sg;
    g.strokeStyle = color;
    g.lineWidth = 1.6;
    g.beginPath();
    g.roundRect(-12, -6, 24, 12, 3);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-9, -3);
    g.lineTo(8, -3);
    g.stroke();
    g.restore();
    g.fillStyle = color;
    heartPath(g, x + 9, y - 10, 3.5);
    g.fill();
  }
  // 武器：細身の剣（金の鍔・ハートの柄頭）
  function drawSwordIcon(g, x, y, color) {
    g.save();
    g.translate(x, y);
    g.rotate(-Math.PI / 4);
    const bg = g.createLinearGradient(-2, 0, 2, 0);
    bg.addColorStop(0, '#f4f0ff');
    bg.addColorStop(1, '#9d96b8');
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(0, -16);
    g.lineTo(2.6, -12);
    g.lineTo(2.6, 4);
    g.lineTo(-2.6, 4);
    g.lineTo(-2.6, -12);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(-7, 4, 14, 3, 1.5);
    g.fill();
    g.fillStyle = '#7a2f5c';
    g.fillRect(-1.6, 7, 3.2, 7);
    g.fillStyle = '#ff7ac0';
    heartPath(g, 0, 16, 3);
    g.fill();
    g.restore();
  }
  // 防具：胸当て（リボンとハートの飾り）
  function drawArmorIcon(g, x, y, color) {
    const ag = g.createLinearGradient(0, y - 11, 0, y + 12);
    ag.addColorStop(0, '#e9f8ff');
    ag.addColorStop(1, '#7fb9d6');
    g.fillStyle = ag;
    g.strokeStyle = color;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x - 11, y - 9);
    g.quadraticCurveTo(x - 5, y - 6, x, y - 9);
    g.quadraticCurveTo(x + 5, y - 6, x + 11, y - 9);
    g.lineTo(x + 9, y + 4);
    g.quadraticCurveTo(x + 5, y + 11, x, y + 12);
    g.quadraticCurveTo(x - 5, y + 11, x - 9, y + 4);
    g.closePath();
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.fillStyle = '#ff7ac0';
    heartPath(g, x, y + 1, 4);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - 7, y - 5);
    g.lineTo(x - 6, y + 3);
    g.stroke();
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
        // 金貨の小山（縁取り・ハートの刻印・つや）
        for (let i = 0; i < 3; i++) {
          const cx = p.x - 8 + i * 8, cy = p.y - 4 - (i === 1 ? 5 : 0) + bob * 0.3;
          g.fillStyle = '#c98a1e';
          g.beginPath();
          g.ellipse(cx, cy + 1.5, 6, 4, 0, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = i === 1 ? '#fff0a8' : '#ffc94a';
          g.beginPath();
          g.ellipse(cx, cy, 6, 4, 0, 0, Math.PI * 2);
          g.fill();
          if (i === 0) g.shadowBlur = 0;
          g.fillStyle = 'rgba(214,120,40,0.75)';
          heartPath(g, cx, cy, 1.8);
          g.fill();
        }
        drawTwinkle(g, p.x + 6 + Math.sin(t * 0.8 + pk.x) * 3, p.y - 13, 2 + Math.sin(t * 1.2 + pk.y) * 0.6, '#fffbe0');
        g.restore();
        continue;
      }
      if (pk.kind === 'levelPotion') {
        // セーフティルームのレベルもどし薬（2026-12-12）：金色の小瓶・ハートの栓・きらめき
        const x = p.x;
        const y = p.y + bob - 8;
        g.save();
        g.shadowColor = '#ffd36b';
        g.shadowBlur = 14;
        g.fillStyle = 'rgba(255,240,190,0.35)';
        g.beginPath();
        g.ellipse(x, p.y + 6, 10, 3.5, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffe48a';
        g.strokeStyle = '#a8742a';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(x, y + 2, 7, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillRect(x - 2.5, y - 9, 5, 6);
        g.strokeRect(x - 2.5, y - 9, 5, 6);
        g.shadowBlur = 0;
        g.fillStyle = '#ff6f9e';
        heartPath(g, x, y - 11, 2.6);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.8)';
        g.beginPath();
        g.ellipse(x - 2.5, y, 1.6, 3, -0.4, 0, Math.PI * 2);
        g.fill();
        drawTwinkle(g, x + 8 + Math.sin(t * 0.9) * 2, y - 8, 2.4 + Math.sin(t * 1.4) * 0.7, '#fffbe0');
        drawTwinkle(g, x - 9, y + 4 + Math.sin(t * 1.1) * 2, 1.6, '#ffe6a8');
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
      const y = p.y - 22 + bob;
      g.save();
      // 足もとの影と、色の灯り（ゆっくり息をするように。点滅はさせない）
      g.globalAlpha = 0.3 + 0.06 * Math.sin(t * 1.6 + pk.x);
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(p.x, p.y, 16, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 0.35;
      g.fillStyle = '#12060f';
      g.beginPath();
      g.ellipse(p.x, p.y, 10 - bob * 0.4, 3.5, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      g.shadowColor = color;
      g.shadowBlur = 10 + 4 * Math.sin(t * 1.6 + pk.y);
      if (chest) drawChestIcon(g, p.x, y, color, pk.item?.tier === 'gold', t);
      else if (treat) drawTreatIcon(g, p.x, y, color, t);
      else if (yarn) drawYarnIcon(g, p.x, y, color, t);
      else if (mine) drawDropIcon(g, p.x, y, color);
      else if (rare) drawStoneIcon(g, p.x, y, color);
      else if (arm) drawSwordIcon(g, p.x, y, color);
      else drawArmorIcon(g, p.x, y, color);
      g.shadowBlur = 0;
      // きらめき（ゆっくり回る小さな星）
      const sa = t * 0.9 + pk.x * 2.3;
      drawTwinkle(g, p.x + Math.cos(sa) * 15, y - 6 + Math.sin(sa) * 6, 2.5 + Math.sin(t * 1.3 + pk.y) * 0.8, '#fff6fb');
      if (rare && pk.item.plus) {
        g.font = `bold 10px ${B.ui.fontFamily}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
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
    if (front.length) {   // 手前の子の姿をくり抜く（偶奇の規則：画面全体の四角から、子の四角を抜く）
      g.beginPath();
      g.rect(-4000, -4000, 12000, 12000);
      for (const r of front) g.rect(r.x, r.y, r.w, r.h);
      g.clip('evenodd');
    }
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
      // 2026-12-20：祭壇の上に誰かがいるあいだは、透かさない。祭壇を描いたあと、上の子を、寝台に乗った（儀式のあいだは、寝かされた）姿で描き直す
      const rider = exploration.unitAt?.(a.x, a.y) ?? null;
      let busy = false;
      //   手前（南）の子も、透かさずに、祭壇の上へ描き直す。透かすのは、奥・横に誰かいるときだけ（祭壇のかげに隠れるので）
      if (!rider) for (let dy = -3; dy <= 0 && !busy; dy++) for (let dx = -1; dx <= 1; dx++) if (exploration.unitAt?.(a.x + dx, a.y + dy)) { busy = true; break; }
      const hero = exploration.hero;
      const kOff = Math.min(1, (a.offered ?? 0) / 12);
      g.save();
      depthAt(g, m0, c, wx, wy);
      drawAltarBody(g, c.x, c.y, t, L, kOff, busy, a, Boolean(rider));
      g.restore();
      g.setTransform(m0);
      const kd = depthS(wx, wy);
      let on = null;
      if (rider) {
        for (const u of unitsAround(a.x, a.y, 2, -2, -1)) redrawUnit(g, u);   // 奥の子
        const lie = Boolean(a.rite) && rider === hero;
        on = redrawUnit(g, rider, lie ? { oy: -30 * kd, lie: true } : { oy: -18 * kd });
        for (const u of unitsAround(a.x, a.y, 2, 0, 0)) if (u !== rider) redrawUnit(g, u);
      }
      g.save();
      depthAt(g, m0, c, wx, wy);
      drawAltarFront(g, c.x, c.y, t, L, kOff, busy, a, on && { x: c.x + (on.x - c.x) / kd, y: c.y + (on.y - c.y) / kd, H: on.H / kd, lie: Boolean(a.rite) && rider === hero, hero: rider === hero });
      g.restore();
      g.setTransform(m0);
      for (const u of unitsAround(a.x, a.y, 2, 1, 3)) redrawUnit(g, u);   // 手前の子
    }
    g.setTransform(m0);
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
    // ハートの枕（二つ）と、ばらの花びら
    const by = y - 20;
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
    // ---- リボンの名札 ----（上に誰かいるあいだは、描かない：寝かされた姿に、かからないように）
    if (ridden) return;
    g.globalAlpha = 0.95 * A;
    g.font = `bold 15px ${B.ui.fontFamily}`;
    const label = (a.offered ?? 0) > 0 ? `♥ ${L.label}（捧げもの ${a.offered}） ♥` : `♥ ${L.label} ♥`;
    const w = g.measureText(label).width + 28;
    const ny = y + RY + 34;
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
   *   その子の足もとに赤い渦・冒険者から吸い込まれていく光（ゲージは ui/npcBindView.js）
   */
  function drawNpcAbsorbs(g) {
    const T = B.tile.size;
    const t = clock.time;
    for (const a of exploration.units) {
      const ab = a.adv?.absorb;
      if (a.kind !== 'adventurer' || !ab || !exploration.map.isVisible(a.tx, a.ty)) continue;
      const e = ab.by;
      if (!e || !exploration.units.includes(e)) continue;
      const k = Math.max(0, Math.min(1, (ab.sec ?? 0) / Math.max(0.01, ab.total ?? 1)));   // 2026-12-13：秒で進む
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
      // 進みのゲージ・残りの秒・叩く回数は、頭上の表示（ui/npcBindView.js）へ（2026-12-13。ここで重ねて出さない）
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
      viewZoom.drawUnder(g0, (gc) => {   // 2026-12-23：キャラの足の下に
        gc.save();
        viewZoom.liftedRectPath(gc, s.x + 3, s.y + 3, T - 6, T - 6, lift);
        gc.globalAlpha = 0.25 + 0.3 * pulse;
        gc.fillStyle = t.color;
        gc.fill();
        gc.globalAlpha = 0.6 + 0.4 * pulse;
        gc.strokeStyle = t.color;
        gc.lineWidth = 3;
        gc.stroke();
        gc.restore();
      });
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
    // 2026-12-15：女の子の内部値（安心・カモ度・とろけ など）の札は出さない。宣言・付けられ物・封印だけ
    const list = [];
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
  /**
   * 吸った子の合図（2026-12-20。参考用です：吸っている瞬間、目が光って、舌なめずり。体から、色のついた気が、立ちのぼる）。
   *   経験値を吸った子（combat の 'enemyExperience'）の、目もとに光・体から桃色の気とハート・頭の横に「ぺろっ」。2 秒ほどで消える。続けて吸うと、のびる。
   *   主人公は覆わない（その子の体の上だけ）。画面は揺らさない・点滅させない
   */
  const drainGlow = new Map();   // 子 → { t0（始まった時刻）, until, big, lick（ぺろっ、を出した時刻） }
  const DRAIN_GLOW_SEC = 2.2;
  function noteDrain(u, big = false) {
    if (!u) return;
    const now = clock.time;
    const cur = drainGlow.get(u);
    if (cur && cur.until > now) { cur.until = now + DRAIN_GLOW_SEC; cur.big ||= big; return; }
    drainGlow.set(u, { t0: now, until: now + DRAIN_GLOW_SEC, big, seed: Math.random() * 10 });
  }
  function drawDrainGlow(g) {
    if (!drainGlow.size) return;
    if (isTitle() || !exploration.map) { drainGlow.clear(); return; }
    const now = clock.time;
    g.save();
    for (const [u, s] of drainGlow) {
      if (s.until <= now || !exploration.units.includes(u) || !(u.hp > 0)) { drainGlow.delete(u); continue; }
      if (u.cloaked || !exploration.map.isVisible(u.tx, u.ty)) continue;
      const age = now - s.t0;
      const k = Math.min(1, age / 0.25) * Math.min(1, (s.until - now) / 0.6);
      const body = battleFx.toScreen(combat.body(u).x, combat.body(u).y);
      const head = battleFx.toScreen(combat.body(u).x, combat.head(u).y);
      const h = Math.max(24, body.y - head.y);
      const col = combat.theme?.(u)?.main ?? '#ff7ac0';
      // 立ちのぼる気：体の両わきから、ゆらゆらと、頭の上へ
      g.lineCap = 'round';
      const n = s.big ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const ph = (now * 0.55 + i / n + s.seed) % 1;
        const side = i % 2 ? 1 : -1;
        const bx = body.x + side * h * (0.28 + 0.22 * ((i * 0.37) % 1));
        const y0 = body.y + h * 0.5 - ph * h * 2.1;
        const len = h * 0.42;
        g.globalAlpha = k * 0.85 * Math.sin(Math.PI * ph);
        g.strokeStyle = i % 3 ? hexA(col, 0.95) : 'rgba(255, 236, 246, 0.95)';
        g.shadowColor = col;
        g.shadowBlur = 6;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(bx + Math.sin(now * 3 + i) * 3, y0);
        g.quadraticCurveTo(bx + side * 5 + Math.sin(now * 3 + i + 1) * 4, y0 - len * 0.5, bx + Math.sin(now * 3 + i + 2) * 3, y0 - len);
        g.stroke();
      }
      g.shadowBlur = 0;
      // 小さなハートが、体から上へ
      for (let i = 0; i < 4; i++) {
        const ph = (now * 0.7 + i / 4 + s.seed * 0.3) % 1;
        g.globalAlpha = k * 0.85 * Math.sin(Math.PI * ph);
        g.fillStyle = i % 2 ? '#ffd6ea' : col;
        heartPath(g, body.x + Math.sin(i * 2.4 + s.seed) * h * 0.4 + Math.sin(now * 2 + i) * 3, body.y - ph * h * 1.9, 3.2 + (s.big ? 1 : 0));
        g.fill();
      }
      // 目もとの光：吸いはじめの 1.2 秒。きらっ、と 2 つ
      const eye = Math.max(0, 1 - age / 1.2);
      if (eye > 0.01) {
        const ey = head.y + h * 0.26;
        const r = (3.5 + 2.5 * Math.sin(Math.min(1, age / 0.3) * Math.PI)) * (s.big ? 1.25 : 1);
        g.globalAlpha = k * eye;
        g.shadowColor = col;
        g.shadowBlur = 8;
        for (const ex of [head.x - h * 0.09, head.x + h * 0.09]) {
          // 色のついた光の玉の上に、白いきらめき（白い髪・明るい肌の上でも見えるように）
          const halo = g.createRadialGradient(ex, ey, 0, ex, ey, r * 1.7);
          halo.addColorStop(0, hexA(col, 0.85));
          halo.addColorStop(1, hexA(col, 0));
          g.fillStyle = halo;
          g.beginPath();
          g.arc(ex, ey, r * 1.7, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.moveTo(ex, ey - r * 2);
          g.quadraticCurveTo(ex, ey, ex + r * 2, ey);
          g.quadraticCurveTo(ex, ey, ex, ey + r * 2);
          g.quadraticCurveTo(ex, ey, ex - r * 2, ey);
          g.quadraticCurveTo(ex, ey, ex, ey - r * 2);
          g.fill();
        }
        g.shadowBlur = 0;
      }
      // 舌なめずり：頭の横に「ぺろっ」
      if (age > 0.25 && age < 1.5) {
        const u2 = (age - 0.25) / 1.25;
        g.globalAlpha = k * Math.min(1, u2 * 5) * Math.min(1, (1 - u2) * 3);
        g.font = `bold ${s.big ? 15 : 13}px ${B.ui.fontFamily}`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(70, 10, 45, 0.85)';
        const tx = head.x + h * 0.34;
        const ty = head.y + h * 0.3 - u2 * 6;
        g.strokeText('ぺろっ♥', tx, ty);
        g.fillStyle = '#ffd6ea';
        g.fillText('ぺろっ♥', tx, ty);
      }
    }
    g.restore();
  }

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

  return { noteDrain, drawDrainGlow, drawEarLocks, drawNightTint, drawFloorTraps, drawPickups, drawSpecialTiles, drawWarnTiles, drawHeroBadges, drawGearOwners, drawDusk, drawDarkness, drawDreamFog, drawTraps, drawPairBonds };
}
