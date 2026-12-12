// File: src/ui/densityAura.js
// 経験値の濃さが、主人公の見た目に出る（熟れていく甘さ）。
//   段階（balance.densityAura.tiers）：ほんのり甘い → とろり → とろとろ → 熟れごろ♡ → 食べごろ♡
//   ・足元と体のまわりに、桃色〜琥珀色のもや。心臓の鼓動のように脈打ち、段階が上がるほど速く、大きい
//   ・体から、とろっとした泡とハートが立ちのぼる（段階が上がるほど多い）
//   ・濃さゲージの下に、蜜のしたたる名札。熟れごろから、画面の縁がほんのり脈打つ（拘束されていないとき）

/** 濃さの段階（0〜） */
export function densityTierOf(density, B) {
  return B.densityAura.tiers.filter((t) => density >= t.at).length;
}

export function densityTierInfo(density, B) {
  const tier = densityTierOf(density, B);
  return { tier, ...(tier ? B.densityAura.tiers[tier - 1] : { label: '', color: '#ffb347' }) };
}

/**
 * 主人公のまわりのもやと泡（ワールドの上、HUD の下）
 * @param {CanvasRenderingContext2D} g
 * @param {{ x: number, feetY: number, headY: number, density: number, time: number, B: object }} o
 */
export function drawDensityAura(g, { x, feetY, headY, density, time, B }) {
  const info = densityTierInfo(density, B);
  const { tier } = info;
  if (!tier) return;
  const A = B.densityAura;
  const k = tier / A.tiers.length;
  const bpm = A.beatBase + A.beatPerTier * tier;
  const ph = (time * bpm / 60) % 1;
  const beat = Math.max(Math.exp(-ph * 10), 0.7 * Math.exp(-Math.max(0, ph - 0.18) * 10) * (ph > 0.18 ? 1 : 0));
  const midY = (feetY + headY) / 2;
  g.save();
  // 足元のたまり
  {
    const r = 26 + 14 * tier + 8 * beat;
    const grad = g.createRadialGradient(x, feetY, 2, x, feetY, r);
    grad.addColorStop(0, info.color);
    grad.addColorStop(1, 'rgba(255, 120, 180, 0)');
    g.globalAlpha = 0.25 + 0.35 * k + 0.2 * beat;
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, feetY, r, r * 0.38, 0, 0, Math.PI * 2);
    g.fill();
  }
  // 体をつつむもや
  {
    const r = 34 + 12 * tier + 10 * beat;
    const grad = g.createRadialGradient(x, midY, 4, x, midY, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.55, `${info.color}55`);
    grad.addColorStop(1, `${info.color}00`);
    g.globalAlpha = 0.35 + 0.4 * k;
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, midY, r * 0.8, r * 1.15, 0, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  // 立ちのぼる、とろっとした泡とハート
  const n = A.dropsPerTier * tier;
  for (let i = 0; i < n; i++) {
    const p = (time * (0.35 + 0.08 * tier) + i * 0.618) % 1;
    const sx = x + Math.sin(i * 2.3 + time * 1.3) * (14 + 3 * tier);
    const sy = feetY - 6 - p * (70 + 12 * tier);
    g.globalAlpha = (1 - p) * (0.5 + 0.4 * k);
    if (i % 3 === 0) {
      g.fillStyle = i % 2 ? '#ff4fa3' : info.color;
      g.font = `bold ${9 + (i % 4) * 2}px sans-serif`;
      g.textAlign = 'center';
      g.fillText('♥', sx, sy);
    } else {
      const r = 2 + (i % 3) + 1.5 * k;
      g.fillStyle = info.color;
      g.beginPath();
      g.arc(sx, sy, r, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha *= 0.8;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(sx - r * 0.35, sy - r * 0.35, r * 0.35, 0, Math.PI * 2);
      g.fill();
    }
  }
  // 体からしたたる（どろどろから）
  if (tier >= 3) {
    for (let i = 0; i < tier; i++) {
      const p = (time * 0.6 + i * 0.37) % 1;
      const dx = x + (i - tier / 2) * 9;
      const dy = midY + p * (feetY - midY);
      g.globalAlpha = 0.7 * (1 - p);
      g.fillStyle = info.color;
      g.beginPath();
      g.ellipse(dx, dy, 2.2, 3.5 + 3 * p, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

/**
 * 濃さゲージの下の名札（とろっと甘い札。段階が上がるほど、蜜がしたたり、ハートが脈打つ）と、
 * 熟れごろ以上で画面の縁がほんのり桃色に脈打つ（拘束されていないとき）
 * @param {CanvasRenderingContext2D} g
 */
export function drawDensityDanger(g, { width, height, density, time, B, gaugeX, gaugeY, font, bound }) {
  const info = densityTierInfo(density, B);
  const A = B.densityAura;
  if (!info.tier) return;
  const hot = info.tier >= A.dangerTier;
  const over = Math.max(0, info.tier - A.dangerTier + 1);
  const bpm = A.beatBase + A.beatPerTier * info.tier;
  const ph = (time * bpm / 60) % 1;
  const beat = Math.exp(-ph * 8);
  g.save();
  if (hot && !bound) {
    const grad = g.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.34, width / 2, height / 2, Math.max(width, height) * 0.72);
    grad.addColorStop(0, 'rgba(255, 60, 140, 0)');
    grad.addColorStop(1, info.color);
    g.globalAlpha = (0.08 + 0.06 * over) * (0.5 + 0.5 * beat);
    g.fillStyle = grad;
    g.fillRect(0, 0, width, height);
  }
  // 名札（とろとろ など）・したたる蜜・ひとことは、2026-12-12 に消した（経験値の濃さの管の下に、耐性の枠を出すため）
  g.restore();
}
