// File: src/ui/life/lean.js
// 屋内の影（2026-12-31）：床の灯り（燭台・シャンデリア・窓の光）の反対へ、体の影がのびる。前は、足もとの丸い影だけで、灯りのそばでも光が当たって見えなかった
//   灯りは、1 コマ前の光の一覧（view/finishLayers.js）から。向きは 0.4 秒かけて変わる（灯りの前を通っても、影が跳ねない）
import { B } from '../../data/balance.js';
import { persp } from '../perspective.js';
import { viewZoom } from '../viewZoom.js';

const last = new WeakMap();   // 子 → 影の向きと今回の灯り
const TILT = 0.55;            // 床の、縦の縮み（画面の縦を、床の奥行きに直す）

// 実機で比較するときも、設定の初期値をそのまま使えるようにする。
const R = B.render.rimLight;
export const rimLight = { enabled: R.enabled };
let pass = 0;

function nearest(rgb, prev) {
  let best, min = Infinity;
  for (const c of R.colors) {
    const d = (c[0] - rgb[0]) ** 2 + (c[1] - rgb[1]) ** 2 + (c[2] - rgb[2]) ** 2;
    if (d < min) { best = c; min = d; }
  }
  if (prev && prev !== best && Math.hypot(prev[0] - rgb[0], prev[1] - rgb[1], prev[2] - rgb[2]) < Math.sqrt(min) + R.hold) return prev;
  return best;
}

/** 今回の屋内の影が受けた光だけ。画面の右を +x、奥を +back とする。 */
export function rimAt(unit, time) {
  const s = last.get(unit);
  if (!rimLight.enabled || !s?.color || s.t !== time || s.pass !== pass) return null;
  const x = -s.x, back = Math.max(0, s.y), len = Math.hypot(x, back);
  if (len <= R.minLight) return null;
  const strength = Math.min(1, (len - R.minLight) * R.gain);
  // 斜めでも左右の縁が暗くならないよう、影と同じ長さで正規化する。
  const k = strength / len;
  return { x: x * k, back: back * k, color: s.color, pass };
}

/**
 * 影の一覧（ui/atmosphere.js の drawUnitShadows へ）
 * @param {Array<{ x, y, r, i }>} lamps 床に落ちた灯り（画面の点）
 * @param {Array<{ unit, fx, fy, h }>} units 足もと
 */
export function leanShades(lamps, units, k, time) {
  pass++;
  const colors = rimLight.enabled ? lamps.map(L => typeof L.col === 'string' ? L.col.split(',').map(Number) : L.col ?? R.defaultColor) : null;
  const out = [];
  for (const u of units) {
    const q = viewZoom.zoomOnly(persp.ground(u.fx, u.fy, u.h));
    if (q.z != null && q.z <= 1) continue;
    let vx = 0, vy = 0, sum = 0;
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < lamps.length; j++) {
      const L = lamps[j];
      const dx = q.x - L.x, dy = (q.y - L.y) / TILT, R = L.r * 1.9, d = Math.hypot(dx, dy);
      if (d >= R) continue;
      const w = L.i * (1 - d / R) ** 2;
      sum += w;
      if (colors) { const c = colors[j]; r += w * c[0]; g += w * c[1]; b += w * c[2]; }
      vx += (dx / (d + L.r * 0.16)) * w;
      vy += (dy / (d + L.r * 0.16)) * w;
    }
    const n = sum > 0.001 ? 1 / Math.max(sum, 0.35) : 0;
    const to = { x: vx * n, y: vy * n };
    const s = last.get(u.unit), dt = s ? Math.min(0.2, Math.max(0, time - s.t)) : 1;
    const e = s ? 1 - Math.exp(-dt / 0.4) : 1;
    const now = { x: (s?.x ?? 0) + (to.x - (s?.x ?? 0)) * e, y: (s?.y ?? 0) + (to.y - (s?.y ?? 0)) * e, t: time };
    if (colors && n) {
      now.pass = pass;
      now.color = nearest([r / sum, g / sum, b / sum], s?.color);
    }
    last.set(u.unit, now);
    const len = Math.hypot(now.x, now.y);
    if (len < 0.08) continue;
    const m = Math.min(1, len) / len;   // 長さは、1 マスまで
    out.push({ fx: u.fx, fy: u.fy, h: u.h, dir: { x: now.x * m, y: now.y * m }, a: k * Math.min(1, len * 1.5) });
  }
  return out;
}
/** 光の一覧から、床の灯りだけを（たてより横に長い光）。主人公の手もとの明かり・部屋ぜんぶの明るみは、呼ぶ側が除く */
export const floorLamps = (lights, max) => lights.filter((L) => !L.own && L.ry && L.ry < L.r * 0.75 && L.i >= 0.35 && L.r < max);
