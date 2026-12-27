// File: src/ui/screen/edges.js
// 画面の縁：やわらかい縁・限界の枠・自分から押し当てたときの暗がり

/** 画面の縁：やわらかい縁・限界の枠・自分から押し当てたときの暗がり */
export function createEdges({ B, combat, clock, boundCharm, isTitle }) {
  // ③ 柔らかい子に吸われるたびに、画面の縁がとろけるように染まる。波打ちながら、上の縁から蜜が垂れるように広がり、離れてもしばらく残る
  const softEdge = { level: 0, color: '255, 79, 163' };
  function softEdgeOnPulse(soft, theme) {
    const E = B.softness.edge;
    if (soft * 100 < E.minSoft) return;
    const k = (soft * 100 - E.minSoft) / (100 - E.minSoft);   // 0〜1
    softEdge.level = Math.min(1, softEdge.level + E.gainPerPulse * (0.4 + 0.6 * k));
    const m = /^#([0-9a-f]{6})$/i.exec(theme?.main ?? '');
    if (m) softEdge.color = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).join(', ');
  }

  function drawSoftEdge(g, dt) {
    const E = B.softness.edge;
    if (softEdge.level <= 0.001) { softEdge.level = 0; return; }
    softEdge.level = Math.max(0, softEdge.level - dt / (combat.bound ? E.decayBoundSec : E.decayFreeSec));
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const t = clock.time;
    const lv = softEdge.level;
    const a = E.maxAlpha * lv;
    const c = softEdge.color;
    g.save();
    // 縁：ゆっくり波打つ
    const wave = 0.04 * Math.sin(t * 1.3) + 0.025 * Math.sin(t * 2.9 + 1);
    const grad = g.createRadialGradient(lw / 2, lh / 2, lh * (0.5 - 0.12 * lv + wave), lw / 2, lh / 2, lh * 0.92);
    grad.addColorStop(0, `rgba(${c}, 0)`);
    grad.addColorStop(1, `rgba(${c}, ${a})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, lw, lh);
    // 上の縁から、蜜が垂れるように（長さは濃さしだい。ゆっくり揺れる）
    const n = 9;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * lw / n + Math.sin(t * 0.7 + i * 2.1) * 18;
      const len = lh * (0.06 + 0.16 * lv) * (0.6 + 0.4 * Math.sin(t * 0.9 + i * 1.7) ** 2);
      const w = 26 + 14 * Math.sin(i * 3.3) ** 2;
      const dg = g.createLinearGradient(0, 0, 0, len);
      dg.addColorStop(0, `rgba(${c}, ${a * 0.9})`);
      dg.addColorStop(1, `rgba(${c}, 0)`);
      g.fillStyle = dg;
      g.beginPath();
      g.moveTo(x - w / 2, 0);
      g.quadraticCurveTo(x - w * 0.35, len * 0.7, x, len);
      g.quadraticCurveTo(x + w * 0.35, len * 0.7, x + w / 2, 0);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  // 自分から押し付けている間：画面のふちが、鼓動に合わせてピンクに脈打つ（離れられなくなると濃く）
  // 限界（2026-12-01。combatLimit.js）：画面のふちが、鼓動に合わせて桃色に脈打つ。上のまんなかに「限界」の札と、絶頂ゲージの残り
  function drawLimitFrame(g) {
    if (isTitle() || !combat.limitOn?.()) return;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const t = clock.time;
    const beat = Math.pow(Math.max(0, Math.sin(t * 5.2)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(t * 5.2 - 0.9)), 6);   // どくん、どくん
    g.save();
    const grad = g.createRadialGradient(lw / 2, lh / 2, lh * (0.5 - 0.05 * beat), lw / 2, lh / 2, lh * 0.98);
    grad.addColorStop(0, 'rgba(255, 45, 134, 0)');
    grad.addColorStop(0.7, `rgba(255, 45, 134, ${0.1 + 0.12 * beat})`);
    grad.addColorStop(1, `rgba(200, 0, 90, ${0.34 + 0.2 * beat})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, lw, lh);
    // ふちの細い線
    g.strokeStyle = `rgba(255, 79, 163, ${0.45 + 0.4 * beat})`;
    g.lineWidth = 4 + 3 * beat;
    g.strokeRect(2, 2, lw - 4, lh - 4);
    // 上の札
    const hs = combat.hs;
    const pct = Math.max(0, Math.round((hs.mp / Math.max(1, hs.maxMp)) * 100));
    const s = 1 + 0.05 * beat;
    g.translate(lw / 2, 34);
    g.scale(s, s);
    g.font = `bold 24px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const main = '♡ 限界 ♡';
    const sub = combat.bound ? `絶頂ゲージ ${pct}%　もがけない` : `絶頂ゲージ ${pct}%　歩くと 2 ターン`;
    g.font = `bold 13px ${B.ui.fontFamily}`;
    const w = Math.max(170, g.measureText(sub).width + 36);
    g.fillStyle = 'rgba(40, 0, 22, 0.82)';
    g.strokeStyle = '#ff4fa3';
    g.lineWidth = 2;
    g.shadowColor = '#ff2d86';
    g.shadowBlur = 12 + 10 * beat;
    g.beginPath();
    g.roundRect(-w / 2, -24, w, 50, 14);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.font = `bold 24px ${B.ui.fontFamily}`;
    g.lineJoin = 'round';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(60, 0, 30, 0.9)';
    g.strokeText(main, 0, -8);
    g.fillStyle = '#ff8fc8';
    g.fillText(main, 0, -8);
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.fillStyle = '#ffd6ec';
    g.fillText(sub, 0, 14);
    g.restore();
  }

  function drawSelfPressVignette(g) {
    if (!combat.bound) {
      boundCharm.press = 0;
      return;
    }
    const k = boundCharm.press ?? 0;
    if (k <= 0.01) return;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const locked = Boolean(combat.bound?.selfLocked);
    const beat = Math.pow(Math.max(0, Math.sin(clock.time * (locked ? 9 : 6.5))), 3);
    const kick = boundCharm.pressKick ?? 0;
    g.save();
    const grad = g.createRadialGradient(lw / 2, lh / 2, lh * (0.42 - 0.08 * kick), lw / 2, lh / 2, lh * 0.95);
    grad.addColorStop(0, 'rgba(255, 45, 134, 0)');
    grad.addColorStop(1, `rgba(255, 45, 134, ${(0.28 + 0.2 * beat + 0.18 * kick + (locked ? 0.15 : 0)) * k})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, lw, lh);
    // 画面中央に、うっすら「自分から……」
    g.globalAlpha = (0.25 + 0.35 * beat) * k;
    g.font = `900 ${46 + 10 * kick}px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd6ec';
    g.fillText(locked ? '……もう、離れられない' : '自分から……♡', lw / 2, lh * 0.22);
    g.restore();
  }

  return { drawLimitFrame, softEdgeOnPulse, drawSoftEdge, drawSelfPressVignette };
}
