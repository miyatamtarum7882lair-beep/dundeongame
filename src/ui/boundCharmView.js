import { bindSideOf, placementFor } from './boundCharmMath.js';
import { buildCharmCanvas } from './charmCanvas.js';
import { expPopupStyle } from './expPopupStyle.js';
import { drawShape } from './fxShapes.js';

const smooth = (t) => t * t * (3 - 2 * t);

export class BoundCharmView {
  constructor({ cfg, getPoint, loadPortrait, getHero, getAnchor }) {
    this.cfg = cfg;
    this.getPoint = getPoint;
    this.loadPortrait = loadPortrait;
    this.getHero = getHero;
    this.getAnchor = getAnchor;
    this.entries = new Map();
    this.pending = new Set();
    this.wanted = new Set();
    this.expPopups = [];
    this.press = 0;        // 自分から押し付けている度合い（0〜1、なめらかに）
    this.pressKick = 0;    // パルスの瞬間の「ぎゅっ」
  }

  /** 自分から押し付けている（毎フレーム） */
  setPressing(on, dt) {
    this.press = Math.max(0, Math.min(1, this.press + (on ? dt * 3 : -dt * 2.5)));
    this.pressKick = Math.max(0, this.pressKick - dt * 3);
  }

  kick() {
    this.pressKick = 1;
  }

  // 拘束中に敵が吸い取った経験値。量が多いほど大きく濃く出す（ref は主人公の必要EXP）
  addExpPopup(unit, amount, ref = 0, fontFamily = 'sans-serif', mp = 0, pressing = false) {
    if (!this.entries.has(unit)) return false;
    if (!(amount > 0) && !(mp > 0)) return false;
    // 拘束中は分かりやすいよう、大きく・長く出す（チャームポイントの絵の真ん中）
    const style = expPopupStyle(amount, ref, { minPx: 44, maxPx: 92, maxRatio: 0.35 });
    style.life *= 1.5;
    const n = this.expPopups.filter((p) => p.unit === unit).length;
    this.expPopups.push({
      unit, text: amount > 0 ? `-${Math.max(1, Math.round(amount))} EXP` : `MP -${Math.round(mp)}`, sub: pressing ? '自分から差し出した♡' : amount > 0 && mp > 0 ? `MP -${Math.round(mp)}` : '吸われた♡', style, age: 0, life: style.life,
      font: `900 ${style.size}px ${fontFamily}`, subFont: `900 ${Math.round(style.size * 0.38)}px ${fontFamily}`,
      jitter: (n % 3 - 1) * 46 + (Math.random() - 0.5) * 40, jy: (Math.random() - 0.5) * 50
    });
    return true;
  }

  /** Match overlays to current binders; their side stays fixed until released. */
  async sync(binders) {
    const units = binders.map((binder) => binder.unit);
    this.wanted = new Set(units);
    for (const u of [...this.entries.keys()]) {
      if (!this.wanted.has(u)) this.entries.delete(u);
    }
    const added = binders.filter(({ unit }) => !this.entries.has(unit) && !this.pending.has(unit));
    await Promise.all(added.map((binder) => this.load(binder)));
  }

  async load({ unit, attr, skillId }) {
    this.pending.add(unit);
    try {
      const img = await this.loadPortrait(unit.speciesId);
      if (!img || !this.wanted.has(unit)) return;
      const hero = this.getHero();
      const side = bindSideOf(unit.tx - hero.tx, unit.ty - hero.ty, hero.dir);
      const points = this.getPoint(unit.speciesId, attr, skillId);
      const canvases = points.map((point) => buildCharmCanvas(img, point, this.cfg, side));
      this.entries.set(unit, { unit, side, canvases, age: 0 });
    } finally {
      this.pending.delete(unit);
    }
  }

  clear() {
    this.wanted = new Set();
    this.entries.clear();
    this.expPopups = [];
  }

  update(dt) {
    for (const e of this.entries.values()) {
      e.age += dt;
      e.drainBeat = Math.max(0, (e.drainBeat ?? 0) - dt * 2.5);
    }
    for (const popup of this.expPopups) popup.age += dt;
    this.expPopups = this.expPopups.filter((popup) => popup.age < popup.life && this.entries.has(popup.unit));
  }

  draw(g) {
    if (this.entries.size === 0) return;
    const anchor = this.getAnchor?.() ?? { x: this.cfg.anchorX, y: this.cfg.anchorY };
    const place = {
      anchorX: anchor.x,
      anchorY: anchor.y,
      offsetPx: this.cfg.offsetPx,
      sideOffsetPx: this.cfg.sideOffsetPx,
      sizePx: this.cfg.sizePx
    };
    for (const e of this.entries.values()) {
      const a = smooth(Math.min(1, e.age / this.cfg.fadeInSec));
      if (a <= 0) continue;
      const base0 = placementFor(e.side, place);
      // 押し付けている間は、絵が大きく主人公のほうへ押し寄せる（パルスの瞬間にさらに迫る）
      const k = this.press * (0.7 + 0.3 * smooth(this.pressKick));
      const grow = 1 + 0.14 * k + 0.08 * this.pressKick * this.press;
      const cx0 = base0.x + base0.size / 2;
      const cy0 = base0.y + base0.size / 2;
      const size = base0.size * grow;
      const cx = cx0 + (anchor.x - cx0) * 0.18 * k;
      const cy = cy0 + (anchor.y - cy0) * 0.18 * k;
      const base = { x: cx - size / 2, y: cy - size / 2, size };
      e.canvases.forEach((canvas, index) => {
        const spread = (index - (e.canvases.length - 1) / 2) * this.cfg.sizePx * 0.58;
        const horizontal = e.side === 'front' || e.side === 'back';
        g.save();
        g.globalAlpha = a;
        g.drawImage(canvas, base.x + (horizontal ? spread : 0), base.y + (horizontal ? 0 : spread), base.size, base.size);
        g.restore();
      });
      for (const popup of this.expPopups) {
        if (popup.unit !== e.unit) continue;
        const st = popup.style;
        const t = popup.age / popup.life;
        const popIn = Math.min(1, popup.age / 0.16);
        const pop = (0.5 + 0.5 * popIn) * (1 + (1 - popIn) * 0.5 * st.t);
        // チャームポイント（切り抜きの中心）から湧いて、上へ
        const horizontal = e.side === 'front' || e.side === 'back';
        const spread0 = -((e.canvases.length - 1) / 2) * this.cfg.sizePx * 0.58;
        const cx = base.x + base.size / 2 + (horizontal ? spread0 : 0);
        const cy = base.y + base.size / 2 + (horizontal ? 0 : spread0);
        const x = Math.max(80, Math.min(1200, cx + popup.jitter));
        const y = Math.max(70, Math.min(600, cy + popup.jy)) - (1 - Math.pow(1 - t, 2)) * st.rise * 1.4;
        g.save();
        g.translate(x, y);
        g.scale(pop, pop);
        g.globalAlpha = Math.max(0, Math.min(1, (1 - t) / 0.3));
        g.font = popup.font;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = 4 + st.size * 0.12;
        g.strokeStyle = 'rgba(70, 0, 36, 0.92)';
        g.strokeText(popup.text, 0, 0);
        g.shadowColor = st.glow;
        g.shadowBlur = 8 + 24 * st.t;
        g.fillStyle = st.color;
        g.fillText(popup.text, 0, 0);
        g.shadowBlur = 0;
        if (popup.sub) {
          g.font = popup.subFont;
          g.lineWidth = 5;
          g.strokeText(popup.sub, 0, st.size * 0.72);
          g.fillStyle = '#ffd6ec';
          g.fillText(popup.sub, 0, st.size * 0.72);
          g.font = popup.font;
        }
        if (st.hearts > 0) {
          const w = g.measureText(popup.text).width / 2 + st.size * 0.45;
          const beat = 1 + 0.15 * Math.sin(popup.age * 14);
          for (let i = 0; i < st.hearts; i++) {
            g.save();
            g.translate((i === 0 ? -1 : 1) * w, 0);
            g.scale(beat, beat);
            drawShape(g, 'heart', st.size * 0.36, st.color);
            g.restore();
          }
        }
        g.restore();
      }
    }
  }
}
