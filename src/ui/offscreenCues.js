// File: src/ui/offscreenCues.js
// 画面の外の気配（2026-11-29。数値は balance.threat.cue）：画面に映っていない子のうち、
//   気づいて迫ってくる子（noticed）と、遠距離攻撃を構えている子（shotAim）を、画面のふちの矢印で知らせる。
//   近いほど大きく・速く脈打つ。構えている子は、♡ の印と、さらに速い脈。隠れている子（hiding）は出さない。
//   拘束・絶頂・選択・技で果てる場面では出さない（combat.threatTarget と同じ条件）
import { chebyshev } from '../dungeon/gridMath.js';

/**
 * @param {{ B: object, combat: object, exploration: object, toScreen: (x: number, y: number) => {x: number, y: number} }} o
 */
export function createOffscreenCues({ B, combat, exploration, toScreen }) {
  let t = 0;
  const list = () => {
    const C = B.threat?.cue;
    const hero = exploration.hero;
    if (!C || !hero || combat.defeated || combat.bound || combat.solo || combat.choice || combat.sandwich || combat.climax?.isClimax?.() || combat.climax?.isAfterglow?.()) return [];
    const W = B.render.logicalWidth;
    const H = B.render.logicalHeight;
    const out = [];
    for (const u of exploration.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.hiding || u.dormant || u.decoyOf != null) continue;
      const aim = u.shotAim != null;
      if (!aim && !u.noticed) continue;
      const d = chebyshev(u.tx, u.ty, hero.tx, hero.ty);
      if (d > C.range) continue;
      const w = combat.body(u);
      const p = toScreen(w.x, w.y - 30);
      if (p.x >= C.margin && p.x <= W - C.margin && p.y >= C.margin && p.y <= H - C.margin) continue;   // 画面に映っている
      out.push({ u, p, d, aim });
    }
    return out;
  };
  return {
    /** 出している気配（テスト・デバッグ用） */
    items: () => list().map((it) => ({ id: it.u.id, sp: it.u.speciesId, x: Math.round(it.p.x), y: Math.round(it.p.y), d: it.d, aim: it.aim })),
    update(dt) { t += dt; },
    draw(g) {
      const C = B.threat?.cue;
      const items = list();
      if (!items.length) return;
      const W = B.render.logicalWidth;
      const H = B.render.logicalHeight;
      const hero = exploration.hero;
      const hw = combat.body(hero);
      const hp = toScreen(hw.x, hw.y - 30);
      const inset = C.inset;
      for (const it of items) {
        // 主人公から、その子への向きの線が、画面のふち（inset の内側）とぶつかる所
        const dx = it.p.x - hp.x;
        const dy = it.p.y - hp.y;
        const kx = dx > 0 ? (W - inset - hp.x) / dx : dx < 0 ? (inset - hp.x) / dx : Infinity;
        const ky = dy > 0 ? (H - inset - hp.y) / dy : dy < 0 ? (inset - hp.y) / dy : Infinity;
        const k = Math.max(0, Math.min(kx, ky, 1));
        const ex = hp.x + dx * k;
        const ey = hp.y + dy * k;
        const near = Math.max(0, 1 - (it.d - 1) / C.range);   // 0（遠い）〜1（近い）
        const hz = (it.aim ? C.aimHz : C.hzMin + (C.hzMax - C.hzMin) * near);
        const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * hz);
        const size = C.size * (0.75 + 0.55 * near) * (1 + 0.12 * pulse);
        const col = it.aim ? '#ff4fa3' : combat.theme(it.u)?.main ?? '#ff7ab8';
        const ang = Math.atan2(dy, dx);
        // 画面のふち（その方向）：やわらかい光だけ（HUD の上でも、読む邪魔にならない）
        g.save();
        g.globalAlpha = (0.18 + 0.3 * pulse) * (0.45 + 0.55 * near);
        const edge = g.createRadialGradient(ex, ey, 4, ex, ey, C.edgeGlow);
        edge.addColorStop(0, col);
        edge.addColorStop(1, 'rgba(255,120,190,0)');
        g.fillStyle = edge;
        g.beginPath();
        g.arc(ex, ey, C.edgeGlow, 0, Math.PI * 2);
        g.fill();
        g.restore();
        // 矢印：主人公のまわりの輪の上（その子の方向。HUD と重ならない）
        const x = hp.x + Math.cos(ang) * C.orbit;
        const y = hp.y + Math.sin(ang) * C.orbit;
        g.save();
        g.translate(x, y);
        // にじむ光
        g.globalAlpha = (0.25 + 0.35 * pulse) * (0.5 + 0.5 * near);
        const glow = g.createRadialGradient(0, 0, 2, 0, 0, size * 1.6);
        glow.addColorStop(0, col);
        glow.addColorStop(1, 'rgba(255,120,190,0)');
        g.fillStyle = glow;
        g.beginPath();
        g.arc(0, 0, size * 1.6, 0, Math.PI * 2);
        g.fill();
        // 矢印
        g.rotate(ang);
        g.globalAlpha = 0.65 + 0.35 * pulse;
        g.beginPath();
        g.moveTo(size, 0);
        g.lineTo(-size * 0.55, size * 0.62);
        g.lineTo(-size * 0.25, 0);
        g.lineTo(-size * 0.55, -size * 0.62);
        g.closePath();
        g.fillStyle = col;
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = 'rgba(40, 0, 24, 0.85)';
        g.stroke();
        g.rotate(-ang);
        // 構えている：♡ の印
        if (it.aim) {
          g.font = `bold ${Math.round(size * 0.9)}px sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillStyle = '#ffffff';
          g.fillText('♥', -Math.cos(ang) * size * 1.3, -Math.sin(ang) * size * 1.3);
        }
        g.restore();
      }
    }
  };
}
