// File: src/ui/offerDrainFx.js
// 管から捧げる（2026-12-20。捧げの泉 battle/combatFountain.js・部位の祭壇 battle/combatPartAltar.js）の HUD の演出
//   経験値の濃さの管の先に、吸い口がかぶさって、細いホースで、泉・祭壇の「捧げの器」へ、中身が吸い出されていく。
//   combat の 'offerDrain'：
//     { site: 'fountain'・'altar', attr, color, label, hold: true, sec }   つながった（泉の絞り・祭壇の儀式のあいだ、sec 秒つながったまま）
//     { site, color, label, n, exp, total, last, sec }                      吸い出された（1 回ぶん。sec 秒たつと、外れる）
//   描き方：管の先に、ハートの留め具のついた吸い口。吸い口から右上へ、たるんだホース。ホースの中を、桃色の粒とハートが、器へ流れる。
//     器（泉 ＝ ハートの水盤・祭壇 ＝ その部位の色の、ハートの杯）は、吸い出されるたびに、中身が増える。器の下に「捧げもの +N」。
//     管の中では、中身が、上へ引かれる（小さな山形が、のぼる）。吸い出された拍で、管の先から、粒がホースへ。
//   画面は揺らさない・点滅させない・主人公は覆わない。管は、小さくしない
import { Bits, PINK, pill, rgba, heartPath, easeOut } from './academyParts.js';
import { clamp01 } from '../core/util.js';

const VESSEL = { dx: 82, dy: -40, w: 44 };   // 器の場所（管の先から）と、幅

export class OfferDrainFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.bits = new Bits();
    this.clear();
  }

  clear() {
    this.k = 0;            // つながっているぐあい 0〜1
    this.left = 0;         // あと何秒、つながっているか
    this.site = 'fountain';
    this.color = PINK.main;
    this.label = '';
    this.attr = null;
    this.t = 0;
    this.pulse = 0;        // 吸い出された直後 1 → 0
    this.fill = 0;         // 器の中身 0〜1（つながっているあいだに増える）
    this.sum = 0;          // つながっているあいだの、捧げものの数
    this.pop = 0;          // 「+N」の出てくるぐあい
    this.popText = '';
    this.at = null;
    this.bits.clear();
  }

  event(ev) {
    if (!ev) return;
    if (ev.clear) { this.clear(); return; }
    if (this.left <= 0 && this.k <= 0.01) { this.fill = 0; this.sum = 0; }
    this.site = ev.site ?? this.site;
    this.color = ev.color ?? this.color;
    this.label = ev.label ?? this.label;
    this.attr = ev.attr ?? null;
    this.left = Math.max(this.left, ev.sec ?? 1.4);
    if (ev.hold) return;
    const n = Math.max(1, Math.round(ev.n ?? 1));
    this.sum += n;
    this.pulse = 1;
    this.pop = 1;
    this.popText = ev.exp ? `捧げもの  -${Math.round(ev.exp).toLocaleString()} EXP` : `捧げもの +${n}`;
    this.fill = clamp01(this.fill + 0.06 + 0.03 * Math.min(6, n) + (ev.last ? 0.2 : 0));
    this.drops(ev.last ? 16 : 6 + Math.min(8, n));
  }

  /** 管の先から、粒が、吸い口へ飛びこむ */
  drops(n) {
    const a = this.at;
    if (!a) return;
    for (let i = 0; i < n; i++) {
      this.bits.add({ x: a.cx + (Math.random() - 0.5) * a.tw * 0.5, y: a.top + 10 + Math.random() * a.h * 0.5, vx: (Math.random() - 0.5) * 8, vy: -(70 + Math.random() * 80), g: 0,
        life: 0.35 + Math.random() * 0.25, delay: i * 0.025, size: 2.5 + Math.random() * 2, kind: i % 3 ? 'dot' : 'heart', color: i % 2 ? this.color : '#ffffff' });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.left = Math.max(0, this.left - dt);
    this.k = clamp01(this.k + (this.left > 0 ? 4 : -3) * dt);
    this.t += dt * (1 + 1.5 * this.pulse);
    this.pulse = Math.max(0, this.pulse - dt * 1.6);
    this.pop = Math.max(0, this.pop - dt * 0.8);
    this.bits.update(dt);
  }

  active() {
    return this.left > 0 || this.k > 0.01 || this.bits.length > 0;
  }

  labelOn() {
    return this.left > 0;
  }

  draw(g, { tube = null, labelLeft = null, labelY = null } = {}) {
    if (tube && this.k > 0.01) {
      const cx = tube.x + tube.w / 2;
      const top = tube.y;
      const k = easeOut(this.k);
      const col = this.color;
      this.at = { cx, top, tw: tube.w, h: tube.h };
      g.save();
      g.globalAlpha *= clamp01(this.k * 1.5);
      // ---- 管の中：中身が、上へ引かれる（小さな山形が、のぼる） ----
      g.save();
      g.beginPath();
      g.roundRect(tube.x + 3, top + 4, tube.w - 6, tube.h - 8, (tube.w - 6) / 2);
      g.clip();
      g.strokeStyle = rgba('#ffffff', 0.5);
      g.lineWidth = 2;
      g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const u = (this.t * 0.9 + i / 4) % 1;
        const y = top + tube.h * (1 - u);
        g.globalAlpha = clamp01(this.k * 1.5) * Math.sin(Math.PI * u) * 0.7;
        g.beginPath();
        g.moveTo(cx - tube.w * 0.22, y + 5);
        g.lineTo(cx, y);
        g.lineTo(cx + tube.w * 0.22, y + 5);
        g.stroke();
      }
      g.restore();
      // ---- ホース：吸い口から、たるんで、器へ ----
      const cupY = top - 2 + (1 - k) * -26;
      const vx = cx + VESSEL.dx;
      const vy = top + VESSEL.dy;
      const p0 = { x: cx, y: cupY - 12 };
      const p1 = { x: cx - 4, y: cupY - 52 };
      const p2 = { x: vx - 40, y: vy - 58 };
      const p3 = { x: vx, y: vy - 16 };
      const at = (u) => {
        const a = (1 - u) ** 3; const b = 3 * (1 - u) ** 2 * u; const c = 3 * (1 - u) * u * u; const d = u ** 3;
        return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
      };
      const hose = () => { g.beginPath(); g.moveTo(p0.x, p0.y); g.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y); };
      g.lineCap = 'round';
      hose(); g.strokeStyle = 'rgba(70, 10, 45, 0.55)'; g.lineWidth = 9; g.stroke();
      hose(); g.strokeStyle = rgba('#ffe4f2', 0.85); g.lineWidth = 6.5; g.stroke();
      hose(); g.strokeStyle = rgba(col, 0.55 + 0.3 * this.pulse); g.lineWidth = 4; g.stroke();
      // 中を流れる粒（吸い出された直後は、速く・多く）
      const N = 7;
      for (let i = 0; i < N; i++) {
        const u = (this.t * 0.75 + i / N) % 1;
        const p = at(u);
        const big = i % 3 === 0;
        g.globalAlpha = clamp01(this.k * 1.5) * (0.55 + 0.45 * this.pulse) * Math.sin(Math.PI * Math.min(1, u * 1.15));
        g.fillStyle = big ? '#ffffff' : col;
        if (big) { heartPath(g, p.x, p.y, 4.2); g.fill(); } else { g.beginPath(); g.arc(p.x, p.y, 2.1, 0, Math.PI * 2); g.fill(); }
      }
      g.globalAlpha = clamp01(this.k * 1.5);
      // ---- 吸い口：管の先にかぶさる、やわらかい口と、ハートの留め具 ----
      const cw = tube.w * 0.5 + 5;
      const squeeze = 1 - 0.1 * this.pulse;
      const cg = g.createLinearGradient(cx - cw, 0, cx + cw, 0);
      cg.addColorStop(0, rgba(col, 0.95));
      cg.addColorStop(0.45, '#fff0f8');
      cg.addColorStop(1, rgba(col, 0.9));
      g.fillStyle = cg;
      g.beginPath();
      g.moveTo(cx - cw * squeeze, cupY + 12);
      g.quadraticCurveTo(cx - cw * 1.05 * squeeze, cupY - 4, cx - cw * 0.45, cupY - 12);
      g.lineTo(cx + cw * 0.45, cupY - 12);
      g.quadraticCurveTo(cx + cw * 1.05 * squeeze, cupY - 4, cx + cw * squeeze, cupY + 12);
      g.quadraticCurveTo(cx, cupY + 17, cx - cw * squeeze, cupY + 12);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(120, 20, 70, 0.6)';
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = 'rgba(255, 214, 120, 0.95)';   // 金の輪
      g.fillRect(cx - cw * 0.5, cupY - 15, cw, 4);
      g.fillStyle = PINK.hot;
      heartPath(g, cx, cupY + 1, 6 + 1.5 * this.pulse);
      g.fill();
      // ---- 器 ----
      this.vessel(g, vx, vy, k);
      // 「捧げもの +N」
      if (this.pop > 0.02) {
        g.globalAlpha = clamp01(this.k * 1.5) * clamp01(this.pop * 2);
        g.font = `bold 13px ${this.font}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(60, 0, 40, 0.85)';
        g.textAlign = 'left';   // 器の右（管の名前・倍率の字に、かからない所）
        const tx = vx + VESSEL.w * 0.75;
        const ty = vy - 2 - 10 * (1 - this.pop);
        g.strokeText(this.popText, tx, ty);
        g.fillStyle = '#ffe4f2';
        g.fillText(this.popText, tx, ty);
      }
      g.restore();
    }
    this.bits.draw(g);
    if (this.left > 0 && labelLeft != null && labelY != null) {
      pill(g, { left: labelLeft, y: labelY, text: `${this.label}へ、管から捧げている（${this.sum}）`, color: this.color, font: this.font });
    }
  }

  /** 捧げの器：泉 ＝ ハートの水盤・祭壇 ＝ ハートの杯。中身（fill）が、たまっていく */
  vessel(g, x, y, k) {
    const col = this.color;
    const w = VESSEL.w * (0.6 + 0.4 * k);
    const h = w * 0.92;
    g.save();
    // うしろの光
    const gl = g.createRadialGradient(x, y, 2, x, y, w * 1.1);
    gl.addColorStop(0, rgba(col, 0.35 + 0.25 * this.pulse));
    gl.addColorStop(1, rgba(col, 0));
    g.fillStyle = gl;
    g.fillRect(x - w * 1.2, y - w * 1.2, w * 2.4, w * 2.4);
    // 台（祭壇：段のある台・泉：水盤のふち）
    g.fillStyle = 'rgba(90, 30, 70, 0.9)';
    if (this.site === 'altar') {
      g.fillRect(x - w * 0.32, y + h * 0.42, w * 0.64, 5);
      g.fillRect(x - w * 0.46, y + h * 0.42 + 5, w * 0.92, 5);
    } else {
      g.beginPath(); g.ellipse(x, y + h * 0.5, w * 0.62, 6, 0, 0, Math.PI * 2); g.fill();
    }
    // ガラスのハート
    const s = w * 0.56;
    heartPath(g, x, y, s);
    g.fillStyle = 'rgba(60, 10, 45, 0.7)';
    g.fill();
    // 中身（下から、たまる）
    g.save();
    heartPath(g, x, y, s);
    g.clip();
    const lvl = y + h * 0.55 - (h * 1.05) * (0.12 + 0.88 * this.fill);
    const lg = g.createLinearGradient(0, lvl, 0, y + h * 0.6);
    lg.addColorStop(0, '#ffd6ec');
    lg.addColorStop(0.25, rgba(col, 0.95));
    lg.addColorStop(1, rgba(PINK.ink, 0.95));
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(x - w, y + h);
    g.lineTo(x - w, lvl);
    for (let i = 0; i <= 8; i++) g.lineTo(x - w + (i / 8) * 2 * w, lvl + Math.sin(this.t * 3 + i * 1.3) * 1.6);
    g.lineTo(x + w, y + h);
    g.closePath();
    g.fill();
    g.restore();
    heartPath(g, x, y, s);
    g.strokeStyle = 'rgba(255, 214, 120, 0.95)';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.7)';
    g.beginPath(); g.ellipse(x - s * 0.42, y - s * 0.32, s * 0.16, s * 0.09, -0.6, 0, Math.PI * 2); g.fill();
    // 名前
    g.font = `bold 11px ${this.font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(60, 0, 40, 0.85)';
    const name = this.site === 'altar' ? '祭壇の器' : '泉の器';
    g.strokeText(name, x, y - h * 0.72);
    g.fillStyle = '#ffd6ec';
    g.fillText(name, x, y - h * 0.72);
    g.restore();
  }
}
