// File: src/ui/stone/walls.js
// 石の迷宮の見た目：壁の面と上面
import { cached, rgb, CAP, RISE, FACE_TOP, FACE_BOT, solidAt } from '../dungeon3d.js';
import { tileHash } from '../mapRealism.js';
import { TILE } from '../../dungeon/tiles.js';
import { nearHearth } from '../../dungeon/hearths.js';
import { domainCovers } from '../domain/cover.js';

export const CAP_VARIANTS = 12;
export function capTile(T, v) {
  return cached(`cap:${T}:${v}`, T, T, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 503);
    // 天板：荒い岩の上面（暗く、敷石の目地が無い。床と見分けがつく）
    g.fillStyle = rgb(CAP.r, CAP.g, CAP.b);
    g.fillRect(0, 0, T, T);
    // ごつごつした岩のかたまり（明るい面と暗い面）
    for (let i = 0; i < 9; i++) {
      const cx = r() * T;
      const cy = r() * T;
      const rad = T * (0.12 + 0.16 * r());
      const gr = g.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, 1, cx, cy, rad);
      gr.addColorStop(0, 'rgba(120,100,160,0.09)');
      gr.addColorStop(0.7, 'rgba(60,48,84,0.035)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 70; i++) {
      g.fillStyle = r() < 0.55 ? 'rgba(0,0,0,0.25)' : 'rgba(190,170,230,0.07)';
      const s2 = r() < 0.8 ? 1 : 2;
      g.fillRect(Math.floor(r() * T), Math.floor(r() * T), s2, s2);
    }
  });
}
export const FACE_VARIANTS = 12;
/** 石積みの面。tall：高さ RISE の何倍か（2026-12-27：壁の高さぶんを 1 枚で描く。前は 1 段ぶんを縦に繰り返し、明るさが段ごとに戻って横じまに見えた） */
export function faceTile(T, v, tall = 1) {
  return cached(`face:${T}:${v}:${tall}`, T, RISE * tall, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 611);
    const H = RISE * tall;
    // 下地（目地の色）
    g.fillStyle = '#1a1326';
    g.fillRect(0, 0, T, H);
    const rows = Math.max(3, Math.round(RISE / 13)) * tall;
    const rh = (H - 2) / rows;
    for (let row = 0; row < rows; row++) {
      const y0 = Math.round(1 + row * rh);
      const y1 = Math.round(1 + (row + 1) * rh) - 1;
      const k = row / (rows - 1);   // 上ほど明るい
      const off = row % 2 ? Math.round(T * 0.25) : 0;
      const bw = Math.round(T / 2);
      for (let bx = -off; bx < T; bx += bw) {
        const x0 = Math.max(0, bx + 1);
        const x1 = Math.min(T, bx + bw - 1);
        if (x1 - x0 < 3) continue;
        const t = (r() - 0.5) * 18;
        const top = rgb(FACE_TOP.r + (FACE_BOT.r - FACE_TOP.r) * k, FACE_TOP.g + (FACE_BOT.g - FACE_TOP.g) * k, FACE_TOP.b + (FACE_BOT.b - FACE_TOP.b) * k, t + 6);
        const bot = rgb(FACE_TOP.r + (FACE_BOT.r - FACE_TOP.r) * (k + 0.3), FACE_TOP.g + (FACE_BOT.g - FACE_TOP.g) * (k + 0.3), FACE_TOP.b + (FACE_BOT.b - FACE_TOP.b) * (k + 0.3), t - 4);
        const gr = g.createLinearGradient(0, y0, 0, y1);
        gr.addColorStop(0, top);
        gr.addColorStop(1, bot);
        g.fillStyle = gr;
        g.fillRect(x0, y0, x1 - x0, y1 - y0);
        // レンガの面取り
        g.fillStyle = 'rgba(255,235,255,0.18)';
        g.fillRect(x0, y0, x1 - x0, 1);
        g.fillStyle = 'rgba(255,235,255,0.07)';
        g.fillRect(x0, y0, 1, y1 - y0);
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(x0, y1 - 1, x1 - x0, 1);
        g.fillRect(x1 - 1, y0, 1, y1 - y0);
        // ざらつき
        for (let i = 0; i < 6; i++) {
          g.fillStyle = r() < 0.6 ? 'rgba(0,0,0,0.14)' : 'rgba(255,230,255,0.08)';
          g.fillRect(x0 + Math.floor(r() * (x1 - x0)), y0 + Math.floor(r() * (y1 - y0)), 1, 1);
        }
      }
    }
    // 苔・桃色の水晶のすじ（たまに）
    if (r() < 0.25) {
      g.fillStyle = 'rgba(90,150,100,0.28)';
      const mx = Math.floor(r() * (T - 16));
      g.fillRect(mx, H - 6, 12 + Math.floor(r() * 10), 3);
      g.fillRect(mx + 3, H - 9, 5, 3);
    }
    if (r() < 0.12) {
      const cx = 8 + Math.floor(r() * (T - 16));
      const cy = tall > 1 ? Math.floor(tileHash(v, 5, 613) * (H - 40)) : 0;
      g.fillStyle = 'rgba(255,140,200,0.55)';
      g.fillRect(cx, cy + 6, 2, 8);
      g.fillRect(cx + 2, cy + 9, 2, 6);
      g.fillStyle = 'rgba(255,220,240,0.7)';
      g.fillRect(cx, cy + 6, 1, 3);
    }
    // しみ（上から垂れた水のあと）
    if (r() < 0.3) {
      const dx = Math.floor(r() * T);
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, 'rgba(10,4,20,0.35)');
      gr.addColorStop(1, 'rgba(10,4,20,0)');
      g.fillStyle = gr;
      g.fillRect(dx, 0, 3 + Math.floor(r() * 4), H);
    }
    // 足もとの陰
    const ao = g.createLinearGradient(0, H - 8, 0, H);
    ao.addColorStop(0, 'rgba(0,0,0,0)');
    ao.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = ao;
    g.fillRect(0, H - 8, T, 8);
    // 上のふちの影（天板の張り出し）
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 0, T, 2);
  });
}

/** 燭台のある壁か（手前の面が見える壁の、ところどころ。となり合わない） */
export function torchAt(map, x, y) {
  if (map.tileAt(x, y) !== TILE.WALL || map.tileAt(x, y + 1) === TILE.WALL || !solidAt(map, x, y)) return false;
  if (map.decoAt?.(x, y) || map.terrain === 'fungus') return false;   // きのこの洞に、燭台は無い（2026-12-31）
  if (tileHash(x, y, 777) >= 0.16) return false;
  if (map.hearths?.length && nearHearth(map, x, y)) return false;   // 暖炉（2026-12-31。dungeon/hearths.js）
  if (domainCovers(map, x, y)) return false;   // 女の子の蜜室の壁（2026-12-30）
  return !(tileHash(x - 1, y, 777) < 0.16 && map.tileAt(x - 1, y) === TILE.WALL && map.tileAt(x - 1, y + 1) !== TILE.WALL);
}

export function paintCapEdge(g, m, T) {
  const shelf = Boolean(m & 128);
  if (!shelf) {
    const lip = (x0, y0, w, h, horiz) => {
      const gr = horiz ? g.createLinearGradient(0, y0, 0, y0 + h) : g.createLinearGradient(x0, 0, x0 + w, 0);
      gr.addColorStop(0, 'rgba(170,150,220,0.55)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x0, y0, w, h);
    };
    if (m & 1) lip(0, 0, T, 6, true);
    if (m & 2) lip(0, 0, 6, T, false);
    if (m & 4) { const gr = g.createLinearGradient(T, 0, T - 6, 0); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(T - 6, 0, 6, T); }
  } else {
    g.fillStyle = 'rgba(255,220,180,0.25)';
    if (m & 1) g.fillRect(0, 0, T, 2);
    if (m & 2) g.fillRect(0, 0, 2, T);
  }
  const fade = (x0, y0, x1, y1, rx, ry, w, h) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(0,0,0,0.85)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(rx, ry, w, h);
  };
  const F = T * 0.45;
  if (m & 8) fade(0, 0, 0, F, 0, 0, T, F);
  if (m & 16) fade(0, 0, F, 0, 0, 0, F, T);
  if (m & 32) fade(T, 0, T - F, 0, T - F, 0, F, T);
  if (m & 64) fade(0, T, 0, T - F, 0, T - F, T, F);
}

export function drawShelfFace(g, x, y, px, fy, T) {
  g.fillStyle = '#3a2214';
  g.fillRect(px, fy, T, RISE);
  const cols = ['#8a2a3a', '#2e4a6e', '#3a5a3a', '#6a3a6a', '#a8743a', '#b0446c', '#4a3a2a', '#2a5a5a', '#9a5a2a'];   // 塔の壁の本（realism/reliefFace.js）と同じ、沈んだ色（2026-12-31：前は、暗い部屋で本だけが光って見えた）
  const rows = Math.max(2, Math.round(RISE / 18));
  for (let r = 0; r < rows; r++) {
    const ry = fy + 3 + r * ((RISE - 4) / rows);
    const rh = (RISE - 4) / rows - 3;
    let bx = px + 3;
    let i = 0;
    while (bx < px + T - 5) {
      const bw = 3 + Math.floor(tileHash(x, y, 140 + r * 10 + i) * 4);
      const lean = tileHash(x, y, 180 + i + r * 7) < 0.15;
      const c = cols[Math.floor(tileHash(x, y, 160 + r * 10 + i) * cols.length)];
      g.fillStyle = c;
      g.fillRect(bx, ry + (lean ? 2 : 0), bw, rh - (lean ? 2 : 0));
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(bx, ry + (lean ? 2 : 0), 1, rh - (lean ? 2 : 0));
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(bx + bw - 1, ry, 1, rh);
      if (tileHash(x, y, 200 + r * 10 + i) < 0.5) { g.fillStyle = 'rgba(230,190,90,0.75)'; g.fillRect(bx, ry + 3 + (lean ? 2 : 0), bw, 1); g.fillRect(bx, ry + rh - 4, bw, 1); }   // 背の金の線
      bx += bw + 1;
      i += 1;
    }
    g.fillStyle = '#5a3620';
    g.fillRect(px + 1, ry + rh, T - 2, 2);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(px + 1, ry - 1, T - 2, 1);
  }
  // 側板
  g.fillStyle = '#5a3620';
  g.fillRect(px, fy, 2, RISE);
  g.fillRect(px + T - 2, fy, 2, RISE);
  const ao = g.createLinearGradient(0, fy + RISE - 6, 0, fy + RISE);
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = ao;
  g.fillRect(px, fy + RISE - 6, T, 6);
}
