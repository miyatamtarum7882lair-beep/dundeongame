// File: src/ui/encoreShowView.js
// おかわりの誘い：拘束した子が、吸い取った経験値をチャームポイントで見せびらかす。
// 画面の中央に、その子のチャームポイントの絵（丸い切り抜き）。紫の経験値の粒がそこへ吸い込まれて渦を巻き、
// 「あなたから吸った経験値 +N」が数え上がっていく。下に、これまでに吸った累計。
import { buildCharmCanvas } from './charmCanvas.js';
import { ATTRS } from '../data/enemies.js';

const R = 118;          // 丸の半径
const CX = 640;
const CY = 262;

export class EncoreShowView {
  /**
   * @param {object} o
   * @param {(id: string) => Promise<CanvasImageSource|null>} o.loadPortrait
   * @param {(speciesId: string, attr: string) => {cx, cy, zoom}} o.getPoint
   * @param {() => object} o.getCharmCfg
   * @param {string} o.fontFamily
   */
  constructor({ loadPortrait, getPoint, getCharmCfg, fontFamily }) {
    this.loadPortrait = loadPortrait;
    this.getPoint = getPoint;
    this.getCharmCfg = getCharmCfg;
    this.font = fontFamily;
    this.state = null;
    this.fade = 0;
    this.time = 0;
  }

  /** @param {{unit, attr, amount, total, theme}} s */
  show(s) {
    this.state = { ...s, age: 0, art: null, shown: 0 };
    const st = this.state;
    void this.loadPortrait(s.unit.speciesId, s.attr).then((img) => {
      if (!img || this.state !== st) return;
      st.art = buildCharmCanvas(img, this.getPoint(s.unit.speciesId, s.attr), { ...this.getCharmCfg(), outputPx: 320, centerTransparency: 0 }, 'front');
    }).catch(() => {});
  }

  hide() {
    if (this.state) this.state.leaving = true;
  }

  update(dt) {
    this.time += dt;
    const st = this.state;
    if (!st) return;
    st.age += dt;
    this.fade = Math.max(0, Math.min(1, this.fade + (st.leaving ? -dt * 2.5 : dt * 3)));
    if (st.leaving && this.fade <= 0) this.state = null;
    // 数字は、はじめの 1.6 秒で数え上がる
    const k = Math.min(1, st.age / 1.6);
    st.shown = Math.round(st.amount * (1 - Math.pow(1 - k, 3)));
  }

  draw(g) {
    const st = this.state;
    if (!st || this.fade <= 0) return;
    const t = this.time;
    const th = st.theme;
    const beat = Math.pow(Math.max(0, Math.sin(t * 5)), 3);
    const swell = 1 + 0.04 * beat + 0.06 * Math.max(0, 1 - st.age / 0.6);
    g.save();
    g.globalAlpha = this.fade;
    // 背の光（その子の色と、経験値の紫）
    const glow = g.createRadialGradient(CX, CY, R * 0.4, CX, CY, R * 2.2);
    glow.addColorStop(0, `rgba(184, 92, 255, ${0.35 + 0.2 * beat})`);
    glow.addColorStop(0.5, 'rgba(255, 79, 163, 0.18)');
    glow.addColorStop(1, 'rgba(255, 79, 163, 0)');
    g.fillStyle = glow;
    g.fillRect(CX - R * 2.4, CY - R * 2.4, R * 4.8, R * 4.8);
    // 外から経験値の粒が吸い込まれていく
    for (let i = 0; i < 28; i++) {
      const ph = (t * 0.55 + i / 28) % 1;
      const ang = i * 2.39996 + t * 0.8;
      const dist = R * (2.1 - 1.15 * ph);
      const x = CX + Math.cos(ang) * dist;
      const y = CY + Math.sin(ang) * dist * 0.85;
      g.globalAlpha = this.fade * Math.min(1, ph * 3) * (1 - ph * 0.6);
      g.fillStyle = i % 3 ? '#b85cff' : '#e0b3ff';
      g.font = `bold ${10 + (i % 3) * 3}px ${this.font}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(i % 4 ? '●' : '♥', x, y);
    }
    g.globalAlpha = this.fade;
    // チャームポイントの丸い絵（脈打つ）
    g.save();
    g.translate(CX, CY);
    g.scale(swell, swell);
    g.beginPath();
    g.arc(0, 0, R, 0, Math.PI * 2);
    g.save();
    g.clip();
    if (st.art) g.drawImage(st.art, -R, -R, R * 2, R * 2);
    else {
      g.fillStyle = th.main;
      g.globalAlpha *= 0.4;
      g.fillRect(-R, -R, R * 2, R * 2);
    }
    // 吸い取った経験値が、その部位で紫に光って渦を巻く
    const swirl = g.createRadialGradient(0, 0, 4, 0, 0, R);
    swirl.addColorStop(0, `rgba(200, 120, 255, ${0.35 + 0.25 * beat})`);
    swirl.addColorStop(0.6, 'rgba(184, 92, 255, 0.12)');
    swirl.addColorStop(1, 'rgba(184, 92, 255, 0)');
    g.fillStyle = swirl;
    g.fillRect(-R, -R, R * 2, R * 2);
    for (let i = 0; i < 10; i++) {
      const a = t * 2.2 + (i / 10) * Math.PI * 2;
      const rr = R * (0.25 + 0.12 * Math.sin(t * 3 + i));
      g.fillStyle = 'rgba(230, 190, 255, 0.85)';
      g.beginPath();
      g.arc(Math.cos(a) * rr, Math.sin(a) * rr, 3 + (i % 3), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    g.lineWidth = 5;
    g.strokeStyle = th.main;
    g.shadowColor = '#b85cff';
    g.shadowBlur = 18 + 16 * beat;
    g.stroke();
    g.restore();
    // 文字
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const label = `♡ ${st.unit.name}の${ATTRS[st.attr]?.label ?? ''}に、あなたの経験値 ♡`;
    g.font = `bold 15px ${this.font}`;
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40, 0, 30, 0.9)';
    g.strokeText(label, CX, CY - R - 22);
    g.fillStyle = '#ffd6ec';
    g.fillText(label, CX, CY - R - 22);
    g.font = `900 ${40 + 6 * beat}px ${this.font}`;
    g.lineWidth = 7;
    g.strokeText(`+${st.shown} EXP`, CX, CY + R + 30);
    g.fillStyle = '#c98bff';
    g.shadowColor = '#b85cff';
    g.shadowBlur = 16;
    g.fillText(`+${st.shown} EXP`, CX, CY + R + 30);
    g.shadowBlur = 0;
    if (st.total > 0) {
      g.font = `bold 13px ${this.font}`;
      g.lineWidth = 4;
      g.strokeText(`これまでに吸った経験値　${Math.round(st.total)}`, CX, CY + R + 62);
      g.fillStyle = '#e0c4ff';
      g.fillText(`これまでに吸った経験値　${Math.round(st.total)}`, CX, CY + R + 62);
    }
    g.restore();
  }
}
