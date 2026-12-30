// File: src/ui/signatureView.js
// 看板の攻め（battle/combatSignature.js）を床に描く：新しい予告・地形・絶頂の宣言・暗闇
//   どれも「見て、避けられる」ように。ピンクとハートが基調。目覚めた子は、金の縁ときらめきで豪華に
import { STRIKE_PATTERNS, TERRAIN_KINDS, CHARM_LOOK } from '../data/signatures.js';
import { viewZoom } from './viewZoom.js';
import { drawShape } from './fxShapes.js';
import { IMPACTS } from '../data/strikeStyles.js';
import { markHeartPath } from './drawKit.js';
import { drawDomain } from './domainView.js';
import { isLagoonMark } from './lagoon/marks.js';
import { LASTING } from '../battle/combatDomain.js';

const GOLD = '#ffd36b';
/** 組の札の 1 行めの高さ（マスのまん中から、マスの割合）と、2 行めまでの間（画面の px。2026-12-30：前は、2 行ともマスの割合で置いていて、奥のマスほど重なった） */
const LABEL_UP = -0.78, LABEL_LOW = 0.54, LABEL_GAP = 21;

/**
 * 組の札（型の名前と「あと ○」）の置き場所（2026-12-23）：だれの体にも、ほかの札にも重ならないマスの、上か下。
 *   前は、まん中のマスの上に決まっていて、そこ（と、手前のマス）に立っている子・主人公の胴に重なっていた。どこも空いていなければ、もとの所
 *   tiles：その組のマス・from：もとのマス・half：札の幅の半分（画面の px）・toScreen(x, y, dy)：マスのまん中から、縦に dy マスずらした所の画面の座標・taken：よける四角
 */
export function groupLabelSpot({ tiles, from, half, toScreen, taken, ok = () => true }) {
  const base = { x: from.x, y: from.y, up: true };
  const rect = (t, up) => {
    const a = toScreen(t.x, t.y, up ? LABEL_UP : LABEL_LOW);
    return { x0: a.x - half, x1: a.x + half, y0: a.y - 11, y1: a.y + LABEL_GAP + 11 };
  };
  const free = (r) => !taken.some((q) => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0);
  const list = [from, ...tiles.filter((t) => ok(t.x, t.y) && (t.x !== from.x || t.y !== from.y))
    .sort((a, b) => (Math.abs(a.x - from.x) + Math.abs(a.y - from.y)) - (Math.abs(b.x - from.x) + Math.abs(b.y - from.y)) || b.y - a.y || a.x - b.x)];
  for (const t of list) {
    for (const up of [true, false]) {
      const r = rect(t, up);
      if (free(r)) return { x: t.x, y: t.y, up, rect: r };
    }
  }
  return { ...base, rect: rect(base, true) };
}

function label(g, B, text, x, y, color, size = 15) {
  g.font = `900 ${size}px ${B.ui.fontFamily}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(40, 0, 30, 0.9)';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/** 目覚めた子：金の点線の縁と、ちらちら光る粒 */
function awakeEdge(g, x, y, T, time, seed) {
  g.globalAlpha = 0.75;
  g.strokeStyle = GOLD;
  g.lineWidth = 2;
  g.setLineDash([4, 5]);
  g.lineDashOffset = -time * 24;
  g.strokeRect(x + 1, y + 1, T - 2, T - 2);
  g.setLineDash([]);
  const tw = 0.5 + 0.5 * Math.sin(time * 7 + seed * 2.1);
  g.globalAlpha = 0.5 + 0.5 * tw;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(x + T * (0.2 + 0.6 * ((seed * 0.37) % 1)), y + T * (0.2 + 0.6 * ((seed * 0.73) % 1)), 2 + 1.5 * tw, 0, Math.PI * 2);
  g.fill();
}

/** 地形（床の下のほう） */
function drawTerrainMarks({ g, exp, B, time, T, map, vis, tl, mid, labelUp }) {

  // 1. 地形（床の下のほう）
  for (const t of exp.terrain ?? []) {
    const K = TERRAIN_KINDS[t.kind] ?? {};
    if (t.kind === 'domain') {
      // 領域：種類ごとの床の模様（2026-12-29。ui/domainView.js）。名前と残りは、奥の左のかどの上に（まん中だと、中に立つ主人公の頭に重なる）
      if (!t.real) drawDomain(g, { t, map, vis, tl, T, time, cfg: B.render.persp });   // 女の子の蜜室（real）は、マップそのもの（ui/domain/layer.js）
      if (vis(t.cx, t.cy)) {
        const c = mid(t.cx, t.cy);
        g.globalAlpha = 0.95;
        labelUp(g, B, t.turns >= LASTING ? t.label : `${t.label}（${Math.max(0, t.turns)}）`, c.x - T * t.r, c.y - T * (t.r + 0.6), t.color, 14);
      }
      continue;
    }
    if (t.cloud) {
      // かたまり：香りの霧・スポットライト
      for (let y = t.cy - t.r; y <= t.cy + t.r; y++) {
        for (let x = t.cx - t.r; x <= t.cx + t.r; x++) {
          if (!vis(x, y) || !map.isWalkable(x, y)) continue;
          const p = tl(x, y);
          if (t.kind === 'light') {
            const c = mid(x, y);
            const grd = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, T * 0.75);
            grd.addColorStop(0, 'rgba(255, 245, 200, 0.42)');
            grd.addColorStop(1, 'rgba(255, 200, 230, 0)');
            g.globalAlpha = 0.8 + 0.2 * Math.sin(time * 3);
            g.fillStyle = grd;
            g.fillRect(p.x, p.y, T, T);
          } else {
            const wob = Math.sin(time * 1.8 + x * 0.9 + y * 1.3);
            g.globalAlpha = 0.22 + 0.08 * wob;
            g.fillStyle = t.color;
            g.beginPath();
            g.arc(p.x + T / 2 + wob * 6, p.y + T / 2, T * 0.46, 0, Math.PI * 2);
            g.fill();
          }
          if (t.awake) awakeEdge(g, p.x, p.y, T, time, x * 7 + y);
        }
      }
      if (vis(t.cx, t.cy)) {
        const c = mid(t.cx, t.cy);
        g.globalAlpha = 0.95;
        labelUp(g, B, `${K.icon ?? ''} ${t.label}（${Math.max(0, t.turns)}）`, c.x, c.y - T * (t.r + 0.5), t.kind === 'light' ? '#fff3c0' : t.color, 14);
      }
      continue;
    }
    if (!vis(t.x, t.y)) continue;
    const p = tl(t.x, t.y);
    const c = mid(t.x, t.y);
    if (isLagoonMark(t)) continue;   // 水の都の子の、リボン・粉・甘い香りは、床の段で（dungeonView.drawFrame → lagoon/marks.js の paintLagoonMarks）
    if (t.kind === 'slick' && t.label === 'クリームの床') {
      // 厨房のクリームの床（2026-12-03）：ぽってりした生クリームのこぼれ。つやと、苺の小さなハート
      g.globalAlpha = 0.95;
      g.fillStyle = '#fffaf0';
      g.beginPath();
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const rr = T * (0.3 + 0.08 * Math.sin(a * 3 + t.x * 1.7 + t.y));
        const px = c.x + Math.cos(a) * rr;
        const py = c.y + Math.sin(a) * rr * 0.8;
        if (k) g.lineTo(px, py); else g.moveTo(px, py);
      }
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(230,200,170,0.8)';
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = '#fff3e0';
      for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(c.x - T * 0.12 + k * T * 0.12, c.y - T * 0.04 + (k % 2) * 6, T * 0.09, 0, Math.PI * 2); g.fill(); }
      const sh = 0.5 + 0.5 * Math.sin(time * 2 + t.x + t.y * 1.3);
      g.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * sh})`;
      g.beginPath(); g.ellipse(c.x - T * 0.12, c.y - T * 0.1, T * 0.08, T * 0.03, -0.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff6fae';
      markHeartPath(g, c.x + T * 0.14, c.y + T * 0.08, 6);
      g.fill();
    } else if (t.kind === 'slick') {
      // ぬるぬる床：水色とピンクのつや。斜めの光が流れる
      g.globalAlpha = 0.28;
      g.fillStyle = '#9fe3ff';
      g.fillRect(p.x + 2, p.y + 2, T - 4, T - 4);
      const s = ((time * 0.8 + (t.x + t.y) * 0.17) % 1) * T * 1.6 - T * 0.3;
      g.globalAlpha = 0.5;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(p.x + Math.max(0, s - T * 0.3), p.y + Math.min(T, T * 0.3 + (T - s)));
      g.lineTo(p.x + Math.min(T, s), p.y + Math.max(0, T - s));
      g.stroke();
      g.globalAlpha = 0.4;
      g.fillStyle = t.color;
      markHeartPath(g, c.x + T * 0.22, c.y + T * 0.2, 8);
      g.fill();
    } else if (t.kind === 'sofa') {
      // ふかふかソファ：丸い座面とハートのクッション
      const ready = (t.ready ?? 0) <= (exp.turnCount ?? 0);
      g.globalAlpha = ready ? 0.85 : 0.45;
      g.fillStyle = t.color;
      g.beginPath();
      g.ellipse(c.x, c.y + 6, T * 0.42, T * 0.26, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.globalAlpha = ready ? 0.9 : 0.4;
      markHeartPath(g, c.x, c.y + 2, 14 + (ready ? 2 * Math.sin(time * 3) : 0));
      g.fill();
    } else if (t.kind === 'mist') {
      // 桃色のもや：ふわふわ揺れる桃色の雲（消えかけは薄く）
      const fade = Math.min(1, Math.max(0.35, t.turns / 3));
      for (let k = 0; k < 3; k++) {
        const wob = Math.sin(time * 1.6 + t.x * 1.3 + t.y * 0.7 + k * 2.1);
        g.globalAlpha = (0.16 + 0.06 * wob) * fade;
        g.fillStyle = k === 1 ? '#ffd6e6' : t.color;
        g.beginPath();
        g.arc(c.x + (k - 1) * T * 0.22 + wob * 4, c.y + Math.cos(time + k) * 4, T * (0.34 + 0.06 * k), 0, Math.PI * 2);
        g.fill();
      }
    } else if (t.kind === 'stage') {
      // 舞台：赤いじゅうたんと金の縁
      g.globalAlpha = 0.24 + 0.06 * Math.sin(time * 2 + t.x);
      g.fillStyle = '#e0204f';
      g.fillRect(p.x + 1, p.y + 1, T - 2, T - 2);
      g.globalAlpha = 0.55;
      g.strokeStyle = '#ffb3c8';
      g.lineWidth = 1.5;
      g.strokeRect(p.x + 4, p.y + 4, T - 8, T - 8);
    }
    if (t.awake) awakeEdge(g, p.x, p.y, T, time, t.x * 5 + t.y * 3);
  }
}

/** 予告：組ごとに。残りターンが少ないほど、濃く */
function drawStrikes({ g, exp, B, time, T, vis, tl, mid, labelUp, standing, near, at, taken }) {

  // 2. 予告：組ごとに。残りターンが少ないほど、濃く速く点滅する
  //   波が何段もある組（波紋・リズム）は、マスごとに「次に弾けるまで」だけを描く（数字が重ならない）
  const soonest = new Map();
  for (const k of exp.strikes ?? []) {
    if (k.fake || k.real) continue;
    for (const t of k.tiles) {
      const id = `${k.group}:${t.x},${t.y}`;
      soonest.set(id, Math.min(soonest.get(id) ?? Infinity, k.delay));
    }
  }
  const firstOf = new Map(), groupOf = (k) => k.duet ?? k.group;   // duet：重ね看板（水の都）は、二人ぶんで 1 枚の札
  for (const k of exp.strikes ?? []) if (!k.real && (!firstOf.has(groupOf(k)) || k.delay < firstOf.get(groupOf(k)).delay)) firstOf.set(groupOf(k), k);
  for (const k of exp.strikes ?? []) {
    const P = STRIKE_PATTERNS[k.pattern] ?? STRIKE_PATTERNS.area;
    const urgent = k.delay <= 1;
    // 2026-12-03：点滅させない。残りが少ないほど、ゆっくり濃くなる（呼吸のような脈）
    const beat = 0.5 + 0.5 * Math.sin(time * (urgent ? 5 : 2.6));
    const close = 1 - Math.min(1, (k.delay - 1) / Math.max(1, (k.total ?? k.delay)));   // 0（刻んだばかり）→ 1（次で弾ける）
    const st = k.style ?? {};
    const spread = IMPACTS[st.impact]?.spread ?? 'air';
    const shown = k.tiles.filter((t) => vis(t.x, t.y) && near(t.x, t.y) && (k.fake || k.real || (soonest.get(`${k.group}:${t.x},${t.y}`) ?? k.delay) >= k.delay));
    const set = new Set(k.tiles.map((t) => `${t.x},${t.y}`));
    for (const t of shown) {
      const p = tl(t.x, t.y);
      const c = mid(t.x, t.y);
      // 床：その子の色。真ん中が濃いグラデーション
      const grd = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, T * 0.75);
      grd.addColorStop(0, k.color);
      grd.addColorStop(1, 'rgba(255, 200, 230, 0)');
      g.globalAlpha = (k.real ? 0.12 : 0.2 + 0.3 * close) + (k.real ? 0.04 : 0.1) * beat;
      g.fillStyle = grd;
      g.fillRect(p.x, p.y, T, T);
      g.globalAlpha = k.real ? 0.1 : 0.12 + 0.1 * close;
      g.fillStyle = k.color;
      g.fillRect(p.x + 1, p.y + 1, T - 2, T - 2);
      // 降る技：落ちてくるものの影が、だんだん大きく（印の下に。2026-12-31：前は、影が印の半分を隠していた）
      if (spread === 'air' && !k.fake && !k.real) {
        g.globalAlpha = 0.18 + 0.32 * close;
        g.fillStyle = '#2a0420';
        g.beginPath();
        g.ellipse(c.x, c.y + T * 0.18, T * (0.14 + 0.26 * close), T * (0.06 + 0.1 * close), 0, 0, Math.PI * 2);
        g.fill();
      }
      // その子の印（唇・桃・足の裏・手・肉球……）。弾けるのが近いほど、大きく・濃く
      if (!k.fake) {
        g.save();
        g.translate(c.x, c.y + (spread === 'air' ? 0 : 2));
        g.rotate(Math.sin(time * 1.4 + t.x * 0.7 + t.y) * 0.15);
        g.globalAlpha = (k.real ? 0.35 : 0.35 + 0.45 * close) * (0.85 + 0.15 * beat);
        drawShape(g, st.shape ?? 'heart', T * (0.2 + 0.12 * close), k.awake ? GOLD : '#ffffff');
        g.restore();
      }
      // 床を伝う技・流れる技：さざ波
      if (spread !== 'air' && !k.fake && !k.real) {
        g.globalAlpha = 0.3 + 0.3 * close;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.5;
        g.beginPath();
        const ph = (time * (spread === 'liquid' ? 1.2 : 2) + t.x * 0.5 + t.y * 0.3) % 1;
        g.ellipse(c.x, c.y + 4, T * (0.15 + 0.3 * ph), T * (0.07 + 0.13 * ph), 0, 0, Math.PI * 2);
        g.stroke();
      }
      if (k.real) {
        // 本命の印：小さなしっぽ（くるん）
        g.globalAlpha = 0.85;
        g.strokeStyle = k.color;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(c.x + 6, c.y + 6, 7, Math.PI * 0.2, Math.PI * 1.6);
        g.stroke();
      } else if (k.pattern === 'timed' || k.order) {
        g.globalAlpha = 0.95;
        labelUp(g, B, String(k.delay), c.x, c.y, urgent ? '#ffffff' : '#ffd6ec', Math.round(T * (urgent ? 0.42 : 0.34)), { low: !standing(t.x, t.y) });
      } else if (k.reflected || t.reflected) {
        g.globalAlpha = 0.8;
        g.fillStyle = '#ffffff';
        markHeartPath(g, c.x, c.y + 4, 8);
        g.fill();
      }
      if (t.high) {
        // 高台から、ひとまわり広く
        g.globalAlpha = 0.5;
        g.strokeStyle = GOLD;
        g.lineWidth = 1.5;
        g.setLineDash([2, 4]);
        g.strokeRect(p.x + 5, p.y + 5, T - 10, T - 10);
        g.setLineDash([]);
      }
      if (k.awake) awakeEdge(g, p.x, p.y, T, time, t.x * 3 + t.y * 7 + k.id);
      // 縁：となりが予告でない辺だけ、太く光る（範囲の形が、ひと目でわかる）
      g.save();
      g.globalAlpha = k.real ? 0.45 : 0.6 + 0.35 * close;
      g.strokeStyle = k.fake ? '#ffd6ec' : k.awake ? GOLD : k.color;
      g.lineWidth = urgent ? 4 : 3;
      g.shadowColor = k.color;
      g.shadowBlur = 8 + 8 * close;
      if (k.real) g.setLineDash([3, 4]);
      g.beginPath();
      if (!set.has(`${t.x},${t.y - 1}`)) { g.moveTo(p.x, p.y); g.lineTo(p.x + T, p.y); }
      if (!set.has(`${t.x},${t.y + 1}`)) { g.moveTo(p.x, p.y + T); g.lineTo(p.x + T, p.y + T); }
      if (!set.has(`${t.x - 1},${t.y}`)) { g.moveTo(p.x, p.y); g.lineTo(p.x, p.y + T); }
      if (!set.has(`${t.x + 1},${t.y}`)) { g.moveTo(p.x + T, p.y); g.lineTo(p.x + T, p.y + T); }
      g.stroke();
      g.restore();
    }
    // 高低差で届かないマス：白い点線と「段」（ここは安全）
    for (const t of k.blocked ?? []) {
      if (!vis(t.x, t.y) || !near(t.x, t.y)) continue;
      const p = tl(t.x, t.y);
      const c = mid(t.x, t.y);
      g.globalAlpha = 0.55;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.5;
      g.setLineDash([4, 4]);
      g.strokeRect(p.x + 4, p.y + 4, T - 8, T - 8);
      g.setLineDash([]);
      g.globalAlpha = 0.8;
      labelUp(g, B, '段', c.x, c.y, '#e8f6ff', Math.round(T * 0.26), { low: true });
    }
    // 安全地帯の穴：白いハート
    for (const h of k.holes ?? []) {
      if (!vis(h.x, h.y)) continue;
      const c = mid(h.x, h.y);
      g.globalAlpha = 0.7 + 0.3 * beat;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      markHeartPath(g, c.x, c.y + 6, 22);
      g.stroke();
      g.globalAlpha = 0.25;
      g.fillStyle = '#ffffff';
      g.fill();
    }
    // 着地の予告：照準の輪
    if (k.landing && k.center && vis(k.center.x, k.center.y)) {
      const c = mid(k.center.x, k.center.y);
      const r = T * (0.9 + 0.25 * (k.delay - 1) + 0.08 * beat);
      g.globalAlpha = 0.85;
      g.strokeStyle = k.awake ? GOLD : k.color;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(c.x, c.y, r, 0, Math.PI * 2);
      g.stroke();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + time;
        g.beginPath();
        g.moveTo(c.x + Math.cos(a) * r * 0.6, c.y + Math.sin(a) * r * 0.6);
        g.lineTo(c.x + Math.cos(a) * r * 1.15, c.y + Math.sin(a) * r * 1.15);
        g.stroke();
      }
    }
    // 組の札：型の名前と残りターン（最初のマスの上）
    const first = k.center ?? k.tiles[0];
    if (first && vis(first.x, first.y) && near(first.x, first.y) && firstOf.get(groupOf(k)) === k) {
      const name = k.duet ? `${P.mark} ${k.duetName}` : `${P.mark} ${k.label}${k.fake || k.pattern === 'kit' || IMPACTS[k.style?.impact]?.label === k.label ? '' : `（${IMPACTS[k.style?.impact]?.label ?? '範囲'}）`}`;
      const spot = groupLabelSpot({ tiles: k.tiles, from: first, half: Math.max(30, name.length * 7), toScreen: at, taken, ok: (x, y) => vis(x, y) && near(x, y) });
      taken.push(spot.rect);
      const c = mid(spot.x, spot.y);
      g.globalAlpha = 0.95;
      const rows = [[name, k.awake ? GOLD : '#ffd6ec', 14], ...(k.fake ? [] : [[`あと ${k.delay}`, k.delay <= 1 ? '#ffffff' : k.color, k.delay <= 1 ? 22 : 18]])];
      labelUp(g, B, spot.up ? rows : rows.reverse(), c.x, c.y + T * (spot.up ? LABEL_UP : LABEL_LOW));
    }
  }
}

/** チャームポイントの見せつけ：足もとの輪と、頭上の札 */
function drawFlaunts({ g, exp, B, time, overlays, T, vis }) {

  // 2b. チャームポイントの見せつけ：その子の足もとに脈打つ輪と、頭上の札（叩くと触れてしまう）
  for (const o of overlays) {
    const u = o.unit;
    const pr = u?.presenting;
    if (!pr || pr.until < (exp.turnCount ?? 0) || u.hp <= 0 || !vis(u.tx, u.ty)) continue;
    const look = CHARM_LOOK[pr.attr] ?? {};
    const beat = 0.5 + 0.5 * Math.sin(time * 6);
    g.globalAlpha = 0.5 + 0.4 * beat;
    g.strokeStyle = pr.awake ? GOLD : look.color ?? '#ff7ac8';
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(o.x, o.y - 6, T * (0.5 + 0.08 * beat), T * 0.22, 0, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 0.95;
    label(g, B, `${look.icon ?? '♥'} 見せつけ中（叩くと触れる）`, o.x, o.y - B.tile.spriteH - 84, pr.awake ? GOLD : '#ffd6ec', 13);
  }
}

/** 絶頂の宣言：主人公の頭上の、大きなハートと残りの数 */
function drawDeclare({ g, combat, B, time, heroFeet }) {

  // 3. 絶頂の宣言：主人公の頭上に、大きなハートと残りの数
  const d = combat?.declare;
  if (d) {
    const c = { x: heroFeet.x, y: heroFeet.y - B.tile.spriteH - 64 };
    const pulse = 1 + 0.08 * Math.sin(time * (6 + (d.max - d.left) * 3));
    g.globalAlpha = 0.92;
    g.fillStyle = d.awake ? GOLD : d.color;
    markHeartPath(g, c.x, c.y + 10, 30 * pulse);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.stroke();
    label(g, B, String(d.left), c.x, c.y - 2, '#ffffff', 22);
    label(g, B, `宣言 抗う ${d.resist}/${d.need}`, c.x, c.y + 26, '#ffd6ec', 12);
  }
}

/** 暗闇：主人公のまわりだけ見える */
function drawDark({ g, B, T, dark, sight, heroFeet }) {

  // 4. 暗闇：主人公のまわりだけ見える
  if (dark) {
    const c = { x: heroFeet.x, y: heroFeet.y - T * 0.5 };
    const grd = g.createRadialGradient(c.x, c.y, T * (sight - 0.2), c.x, c.y, T * (sight + 2.2));
    grd.addColorStop(0, 'rgba(18, 4, 26, 0)');
    grd.addColorStop(1, 'rgba(18, 4, 26, 0.72)');
    g.globalAlpha = 1;
    g.fillStyle = grd;
    g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
  }
  g.restore();
}

export function drawSignature(g, exp, combat, fx, B, time, overlays = []) {
  if (!exp?.map || exp.base) return;
  const T = B.tile.size;
  const map = exp.map;
  const hero = exp.hero;
  const vis = (x, y) => map.isVisible(x, y);
  // 1・2（地面）は、寄り・傾きを掛けた中で描く（2026-12-02）。座標は寄っていない画面のもの
  const tl = (x, y) => fx.toScreenRaw(x * T, y * T);
  const mid = (x, y) => fx.toScreenRaw(x * T + T / 2, y * T + T / 2);
  //   text に [文, 色, 大きさ] の並びを渡すと、何行かの札（行の間は、画面の px）
  const labelUp = (gg, BB, text, x, y, color, size, o) => {
    const ga = gg.globalAlpha, rows = Array.isArray(text) ? text : [[text, color, size]];
    viewZoom.textAt(gg, x, y, (gc, px, py) => { gc.globalAlpha = ga; rows.forEach(([t, c, s], i) => label(gc, BB, t, px, py + i * LABEL_GAP, c, s)); }, o);
  };
  const standing = (x, y) => (x === hero.tx && y === hero.ty) || Boolean(exp.unitAt?.(x, y));   // だれか立っているマスの数字は、足の上に出す（ほかのマスの数字は、体のうしろ）
  const dark = (combat?.darkTurns ?? 0) > 0;
  const sight = combat?.darkSight ?? B.signature.dark.sight;
  const near = (x, y) => !dark || Math.max(Math.abs(x - hero.tx), Math.abs(y - hero.ty)) <= sight;
  // 主人公の足もと（画面の座標）
  const ho = overlays.find((o) => o.unit === hero);
  const heroFeet = ho ? { x: ho.x, y: ho.y } : viewZoom.apply(mid(hero.tx, hero.ty));
  // 組の札が、よける所：立っている子と主人公の体・もう置いた札
  const sh = viewZoom.persp?.on ? viewZoom.persp.tileShift ?? 0 : 0;
  const at = (x, y, dy) => { const c = mid(x, y); return viewZoom.apply({ x: c.x, y: c.y + dy * T + sh }); };
  const bodyAt = (p, s) => ({ x0: p.x - 24 * s, x1: p.x + 24 * s, y0: p.y - B.tile.spriteH * s, y1: p.y });
  const heroPt = at(hero.tx, hero.ty, 0);
  const taken = [bodyAt(heroPt, viewZoom.scaleAt(mid(hero.tx, hero.ty))), ...overlays.map((o) => bodyAt(o, o.s ?? 1))];
  g.save();
  const g0 = g;
  g = viewZoom.groundBegin(g0, B.render.logicalWidth, B.render.logicalHeight);   // 地面（寄り・傾き・遠近）
  drawTerrainMarks({ g, exp, B, time, T, map, vis, tl, mid, labelUp });
  drawStrikes({ g, exp, B, time, T, vis, tl, mid, labelUp, standing, near, at, taken });

  viewZoom.groundEnd(g0, g);   // 地面ここまで（ここから下は、画面の座標）
  g = g0;
  drawFlaunts({ g, exp, B, time, overlays, T, vis });
  drawDeclare({ g, combat, B, time, heroFeet });
  drawDark({ g, B, T, dark, sight, heroFeet });
}
