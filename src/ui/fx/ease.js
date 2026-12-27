// File: src/ui/fx/ease.js
// 戦闘の演出（ui/battleFx.js）：時間の曲がりと、粒の小道具
import { rand } from '../../core/util.js';

export function makeParticles(n, speedLo, speedHi, sizeLo, sizeHi, colors, base = 0, spread = Math.PI * 2) {
  return Array.from({ length: n }, () => {
    const a = base + (Math.random() - 0.5) * spread;
    const s = rand(speedLo, speedHi);
    return {
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      size: rand(sizeLo, sizeHi),
      color: colors[Math.floor(Math.random() * colors.length)]
    };
  });
}

export const easeOut = (t) => 1 - Math.pow(1 - t, 2);
export const fadeInOut = (t, inT = 0.12, outT = 0.35) =>
  Math.max(0, Math.min(1, t / Math.max(1e-6, inT), (1 - t) / Math.max(1e-6, outT)));

export function partAlpha(local, life, fadeIn) {
  const k = local / life;
  return Math.max(0, Math.min(1, fadeIn > 0 ? local / fadeIn : 1, (1 - k) / 0.45));
}

/** 演出の、置き場所（ワールドの座標）：中心のあるものは中心、両端しか無いものは、着く先 */
export function anchorOf(it) {
  if (it.x != null) return { x: it.x, y: it.y };
  if (it.cx != null) return { x: it.cx, y: it.cy };
  return it.to ?? it.from ?? { x: 0, y: 0 };
}

export const range = (v, lo, hi) => (Array.isArray(v) ? rand(v[0], v[1]) : (v ?? rand(lo, hi)));
