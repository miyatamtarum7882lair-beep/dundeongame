// File: src/ui/screen/boundMarks.js
// 拘束の印：抵抗ゲージ・囲まれている形・同じ部位の紋章・双子の順番
import { clamp } from '../../core/util.js';
import { ATTRS } from '../../data/enemies.js';

/** 拘束の印：抵抗ゲージ・囲まれている形・同じ部位の紋章・双子の順番 */
export function createBoundMarks({ getEmblem, clearEmblem, getBindFormation, B, save, combat, clock, isTitle }) {
  // 脱出ゲージ：細い棒と「脱出 ◯%」だけ。もがいていない間は、だんだん透けていく（もがくと、また濃くなる）
  const boundGaugeFade = { bound: null, last: 0, at: 0 };
  function drawBoundGauge(g) {
    const bound = combat.bound;
    if (!bound) return;
    const now = clock.time;
    const F = boundGaugeFade;
    if (F.bound !== bound) { F.bound = bound; F.last = bound.escapeProgress; F.at = now; }
    if (bound.escapeProgress > F.last + 1e-6) F.at = now;   // もがいた
    F.last = bound.escapeProgress;
    const idle = now - F.at;
    const alpha = Math.max(0.12, 1 - Math.max(0, idle - 0.8) / 1.6);   // 0.8 秒もがかないと、1.6 秒かけて透けていく
    const width = 360;
    const height = 10;
    const x = (B.render.logicalWidth - width) / 2;
    const y = B.render.logicalHeight - 40;
    const ratio = bound.requiredClicks > 0 ? clamp(bound.escapeProgress / bound.requiredClicks, 0, 1) : 0;
    const limitLock = Boolean(combat.limitOn?.() && !bound.giveUp);   // 限界（2026-12-01）：もがけない
    const locked = combat.climax.escapeLocked() || Boolean(bound.selfLocked) || limitLock;
    const esc = combat.bindEscalation(bound);
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = 'rgba(10, 4, 14, 0.7)';
    g.beginPath();
    g.roundRect(x - 2, y - 2, width + 4, height + 4, 7);
    g.fill();
    if (ratio > 0) {
      const grad = g.createLinearGradient(x, 0, x + width, 0);
      grad.addColorStop(0, locked ? '#6b4a5c' : '#ff9fd0');
      grad.addColorStop(1, locked ? '#8d6379' : '#ff4fa3');
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(x, y, Math.max(height, width * ratio), height, 5);
      g.fill();
    }
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(20, 0, 16, 0.85)';
    const label = (limitLock ? '限界：もがけない（おねだりで、早く果てさせてもらえる）' : locked ? '脱出できない' : `脱出 ${Math.round(ratio * 100)}%`) + (esc > 1.05 ? `　吸われる量 ×${esc.toFixed(1)}` : '');
    g.strokeText(label, B.render.logicalWidth / 2, y - 4);
    g.fillStyle = esc >= 2 ? '#ff9fd0' : '#fff2f8';
    g.fillText(label, B.render.logicalWidth / 2, y - 4);
    // 自分から押し付けている（右クリック長押し）：これだけは、はっきり見せる
    if (bound.pressing) {
      g.globalAlpha = 1;
      const mul = Math.max(...bound.binders.map((u) => combat.selfPress.drainMulFor(u.unit)));
      const beat = 0.5 + 0.5 * Math.sin(clock.time * 14);
      g.shadowColor = '#ff4fa3';
      g.shadowBlur = 8 + 10 * beat;
      g.font = `bold 15px ${B.ui.fontFamily}`;
      g.fillStyle = '#ff9fd0';
      const left = Math.max(0, B.selfPress.lockSec - (bound.holdSec ?? 0));
      g.fillText(bound.selfLocked
        ? `♥ もう離れられない……絶頂するまで（吸われる量 ×${mul.toFixed(1)}）`
        : `♥ 自分から押し付けている……（×${mul.toFixed(1)}・あと ${left.toFixed(1)} 秒で離れられなくなる）`, B.render.logicalWidth / 2, y - 24);
      g.shadowBlur = 0;
    }
    g.restore();
  }

  // 拘束の陣形：ふさがれた側の画面の縁が、鼓動のようにピンクに脈打つ。脱出ゲージの上に陣形の名前を出す
  function drawBindFormation(g) {
    const f = getBindFormation();
    if (!f || !combat.bound) return;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const beat = 0.5 + 0.5 * Math.pow(Math.max(0, Math.sin(clock.time * 5.2)), 3);
    const color = f.active[f.active.length - 1].color;
    const depth = 150;
    const edges = {
      left: [0, 0, depth, 0, 0, 0, depth, lh],
      right: [lw, 0, lw - depth, 0, lw - depth, 0, depth, lh],
      top: [0, 0, 0, depth, 0, 0, lw, depth],
      bottom: [0, lh, 0, lh - depth, 0, lh - depth, lw, depth]
    };
    g.save();
    for (const side of f.edges) {
      const [x0, y0, x1, y1, rx, ry, rw, rh] = edges[side];
      const grad = g.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, `${color}${Math.round((0.35 + 0.25 * beat) * 255).toString(16).padStart(2, '0')}`);
      grad.addColorStop(1, `${color}00`);
      g.fillStyle = grad;
      g.fillRect(rx, ry, rw, rh);
    }
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const labels = f.active.map((a) => `【${a.name}】`).join(' ');
    const y = lh - 100;
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.shadowColor = color;
    g.shadowBlur = 10 + 8 * beat;
    g.fillStyle = '#ffe3f2';
    g.strokeText(labels, lw / 2, y);
    g.fillText(labels, lw / 2, y);
    g.restore();
  }

  // 重ね責めの紋章：同じ部位を責める子の数だけ、その部位の色のハートが回る。名前と効果を出し、パルスで光る
  function drawSameAttrEmblem(g) {
    const em = getEmblem();
    const ct = combat.bound ? combat.charmTierOf() : null;
    if (!em || !ct?.tier || ct.attr !== em.attr) {
      clearEmblem();
      return;
    }
    em.age += clock.realDtSec;
    em.flash = Math.max(0, em.flash - clock.realDtSec * 2.5);
    const color = ATTRS[em.attr]?.color ?? '#ff2d86';
    const x = B.render.logicalWidth / 2;
    const y = 122;
    const appear = Math.min(1, em.age / 0.4);
    const t = clock.time;
    const n = ct.count;
    const r = 34 + 4 * n;
    g.save();
    g.globalAlpha = appear;
    // 背の光
    const glow = g.createRadialGradient(x, y, 4, x, y, r * 2.2);
    glow.addColorStop(0, `rgba(255, 45, 134, ${0.35 + 0.4 * em.flash})`);
    glow.addColorStop(1, 'rgba(255, 45, 134, 0)');
    g.fillStyle = glow;
    g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
    // 回るハート（人数ぶん）
    g.font = `bold ${20 + 6 * em.flash}px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const a = t * 1.6 + (i / n) * Math.PI * 2;
      g.fillStyle = i % 2 ? color : '#ff2d86';
      g.shadowColor = color;
      g.shadowBlur = 10 + 14 * em.flash;
      g.fillText('♥', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55);
    }
    g.shadowBlur = 0;
    // 輪
    g.strokeStyle = color;
    g.lineWidth = 2 + 3 * em.flash;
    g.beginPath();
    g.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
    g.stroke();
    // 名前と効果
    g.lineJoin = 'round';
    g.font = `900 ${26 + 4 * em.flash}px ${B.ui.fontFamily}`;
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.strokeText(`${em.name}♡`, x, y);
    g.fillStyle = '#ffe3f2';
    g.fillText(`${em.name}♡`, x, y);
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.lineWidth = 4;
    g.strokeText(`${ATTRS[em.attr]?.label}×${n}　${em.effect}`, x, y + r * 0.55 + 18);
    g.fillStyle = color;
    g.fillText(`${ATTRS[em.attr]?.label}×${n}　${em.effect}`, x, y + r * 0.55 + 18);
    g.restore();
  }

  /** ささやきの双子の命令（2026-11-27）：画面の左右の端に、二人のささやき（逆の命令のときは、意地悪なほうがくすくす笑う） */
  function drawTwinOrder(g) {
    const o = save.currentRun?.twinOrder;
    if (!o || isTitle()) return;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const k = Math.max(0, Math.min(1, o.sec / Math.max(0.1, o.total ?? o.sec)));
    const text = o.kind === 'still' ? 'じっとして……' : 'こっちを向いて……';
    const sides = [
      { x: 280, color: '#9fd0ff', line: text, name: '甘いほう' },   // 左のゲージ・右の欄を避けて、少し内側
      { x: lw - 280, color: '#ff5c9d', line: o.reversed ? 'くすくす……♡' : 'ないしょ……', name: '意地悪なほう' }
    ];
    g.save();
    for (const s of sides) {
      const grad = g.createRadialGradient(s.x, lh / 2, 10, s.x, lh / 2, 220);
      grad.addColorStop(0, `${s.color}55`);
      grad.addColorStop(1, `${s.color}00`);
      g.fillStyle = grad;
      g.fillRect(s.x - 220, lh / 2 - 220, 440, 440);
      g.font = 'bold 22px sans-serif';
      g.textAlign = 'center';
      g.fillStyle = s.color;
      g.globalAlpha = 0.6 + 0.4 * Math.sin(clock.time * 6);
      g.fillText(s.line, s.x, lh / 2);
      g.globalAlpha = 1;
      g.font = '13px sans-serif';
      g.fillStyle = '#ffffff';
      g.fillText(`（${s.name}）`, s.x, lh / 2 + 24);
    }
    // 残りの時間（下の帯）
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(lw / 2 - 160, lh - 70, 320, 10);
    g.fillStyle = '#9fd0ff';
    g.fillRect(lw / 2 - 160, lh - 70, 320 * k, 10);
    g.restore();
  }

  return { drawTwinOrder, drawBoundGauge, drawBindFormation, drawSameAttrEmblem };
}
