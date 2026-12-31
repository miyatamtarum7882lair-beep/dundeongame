import { charmFocus } from '../data/charmPoint.js';
import { expText } from './expText.js';
// File: src/ui/charmTouchView.js
// チャームポイントに触れる：敵を見つめ続けると、その子の一枚絵が浮かび上がる。
// 一枚絵のチャームポイントにカーソルを合わせると、カーソルが大きなハートに変わり、クリックで「触れてしまう」。
//   表示   カーソルが敵（または一枚絵の上）にある間。両方から外れて hideSec たつと消える
//   位置   敵が画面の左半分なら右側、右半分なら左側（出た時点で固定）
// 座標はすべて論理座標（1280×720）。描くのは gHires。
const PANEL_H = 430;
const PANEL_MAX_W = 360;

export class CharmTouchView {
  /**
   * @param {object} o
   * @param {(id: string) => Promise<CanvasImageSource|null>} o.loadPortrait
   * @param {(id: string) => Array<{attr, cx, cy, zoom}>} o.getPoints
   * @param {object} o.B
   */
  constructor({ loadPortrait, getPoints, getDrained, getChain, B }) {
    this.loadPortrait = loadPortrait;
    this.getChain = getChain;
    this.getDrained = getDrained;
    this.getPoints = getPoints;
    this.B = B;
    this.images = new Map();   // speciesId → img | 'loading'
    this.unit = null;
    this.rect = null;
    this.fade = 0;
    this.away = 0;
    this.hover = null;         // { attr, x, y, r }
    this.time = 0;
    this.touchFlash = 0;
    this.invite = null;        // 見せつけの誘い { unit, attr, left, screen }
  }

  /** 見せつけの誘い：その子の一枚絵を出して、見せつけた部位を手招きさせる */
  inviteFrom(unit, attr, sec, enemyScreen) {
    this.invite = { unit, attr, left: sec, screen: enemyScreen };
    this.hide();
  }

  invitedAttr() {
    return this.invite && this.invite.unit === this.unit ? this.invite.attr : null;
  }

  image(speciesId) {
    const hit = this.images.get(speciesId);
    if (hit && hit !== 'loading') return hit;
    if (!hit) {
      this.images.set(speciesId, 'loading');
      void this.loadPortrait(speciesId).then((img) => {
        if (img) this.images.set(speciesId, img);
        else this.images.delete(speciesId);
      }).catch(() => this.images.delete(speciesId));
    }
    return null;
  }

  active() {
    return Boolean(this.unit && this.fade > 0.5);
  }

  /** カーソルが一枚絵の上にあるか */
  contains(x, y) {
    const r = this.rect;
    return Boolean(r && this.unit && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  }

  /**
   * 毎フレーム。
   * @param {number} dt 実時間
   * @param {object} s
   * @param {object|null} s.gazed  カーソルの下の敵
   * @param {object|null} s.gazeTarget 見つめている敵（gaze.target）
   * @param {number} s.gazeSec 見つめている秒数
   * @param {{x:number,y:number}} s.pointer
   * @param {boolean} s.enabled 探索中で、触れられる状態か
   * @param {{x:number,y:number}|null} s.enemyScreen 敵の画面上の位置（出す位置を決める）
   */
  update(dt, { gazed, gazeTarget, gazeSec, pointer, enabled, enemyScreen }) {
    const C = this.B.charmTouch;
    this.time += dt;
    this.touchFlash = Math.max(0, this.touchFlash - dt);
    const overPanel = this.contains(pointer.x, pointer.y);
    if (this.invite) {
      this.invite.left -= dt;
      if (this.invite.left <= 0 && !overPanel) {
        if (this.unit === this.invite.unit) this.hide();
        const unit = this.invite.unit;
        this.invite = null;
        this.onInviteRefused?.(unit);   // 触れずにやり過ごした
      }
    }
    if (!enabled) {
      this.hide();
    } else if (this.invite && this.unit !== this.invite.unit) {
      this.show(this.invite.unit, this.invite.screen);   // 誘い：見つめていなくても出る
    } else if (this.invite && this.unit === this.invite.unit) {
      this.away = 0;
    } else if (!this.unit) {
      if (gazed && gazeTarget === gazed && gazeSec >= C.showSec) this.show(gazed, enemyScreen);
    } else if (gazed === this.unit || overPanel) {
      this.away = 0;
    } else {
      this.away += dt;
      if (this.away >= C.hideSec) this.hide();
    }
    this.fade = Math.max(0, Math.min(1, this.fade + (this.unit ? dt * 4 : -dt * 4)));
    this.hover = this.unit && overPanel && this.fade > 0.6 ? this.pointAt(pointer.x, pointer.y) : null;
  }

  show(unit, enemyScreen) {
    const img = this.image(unit.speciesId);
    if (!img) return;   // 読み込み中。次のフレームでもう一度
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const h = PANEL_H;
    const w = Math.min(PANEL_MAX_W, (h * iw) / ih);
    const { logicalWidth: lw, logicalHeight: lh } = this.B.render;
    const leftSide = (enemyScreen?.x ?? lw / 2) > lw / 2;
    const x = leftSide ? 70 : lw - 70 - w;
    const y = Math.max(140, Math.min(lh - h - 150, (lh - h) / 2));
    this.unit = unit;
    this.rect = { x, y, w, h, iw, ih, s: Math.min(w / iw, h / ih) };
    this.away = 0;
  }

  hide() {
    this.unit = null;
    this.hover = null;
  }

  // 一枚絵の上のチャームポイント（論理座標の円）
  zones() {
    const r = this.rect;
    if (!r || !this.unit) return [];
    const ox = r.x + (r.w - r.iw * r.s) / 2;
    const oy = r.y + (r.h - r.ih * r.s) / 2;
    return this.getPoints(this.unit.speciesId).map((p) => {
      const side = Math.min(r.iw, r.ih) / Math.max(1, p.zoom);
      const f = charmFocus(p);   // 口・手は、部位の位置をねらう
      return { attr: p.attr, x: ox + f.fx * r.iw * r.s, y: oy + f.fy * r.ih * r.s, r: Math.max(26, side * r.s * this.B.charmTouch.zoneRatio) };
    });
  }

  pointAt(x, y) {
    let best = null;
    for (const z of this.zones()) {
      const d = Math.hypot(x - z.x, y - z.y);
      if (d <= z.r && (!best || d < best.d)) best = { ...z, d };
    }
    return best;
  }

  /** 触れた瞬間：一枚絵が強く光る */
  flash() {
    this.touchFlash = 0.6;
  }

  /** @param {(unit) => {main, glow}} themeOf @param {(attr) => string} labelOf */
  draw(g, themeOf, labelOf, fontFamily) {
    const r = this.rect;
    const unit = this.unit;
    if (!r || this.fade <= 0) return;
    const img = unit ? this.image(unit.speciesId) : null;
    if (!img) return;
    const th = themeOf(unit);
    const t = this.time;
    const beat = 0.5 + 0.5 * Math.sin(t * 5);
    g.save();
    g.globalAlpha = this.fade;
    // 浮かび上がる一枚絵（下から少しせり上がる）
    const rise = (1 - this.fade) * 30;
    g.translate(0, rise);
    g.shadowColor = th.main;
    g.shadowBlur = 24 + 10 * beat;
    g.fillStyle = 'rgba(20, 4, 20, 0.85)';
    g.beginPath();
    g.roundRect(r.x - 8, r.y - 8, r.w + 16, r.h + 16, 18);
    g.fill();
    g.shadowBlur = 0;
    g.save();
    g.beginPath();
    g.roundRect(r.x, r.y, r.w, r.h, 12);
    g.clip();
    const dw = r.iw * r.s;
    const dh = r.ih * r.s;
    g.drawImage(img, r.x + (r.w - dw) / 2, r.y + (r.h - dh) / 2, dw, dh);
    // 甘いもや
    const mist = g.createLinearGradient(0, r.y, 0, r.y + r.h);
    mist.addColorStop(0, 'rgba(255, 79, 163, 0.12)');
    mist.addColorStop(1, 'rgba(255, 79, 163, 0.28)');
    g.fillStyle = mist;
    g.fillRect(r.x, r.y, r.w, r.h);
    if (this.touchFlash > 0) {
      g.fillStyle = `rgba(255, 220, 240, ${(this.touchFlash / 0.6) * 0.7})`;
      g.fillRect(r.x, r.y, r.w, r.h);
    }
    g.restore();
    g.lineWidth = 3;
    g.strokeStyle = th.main;
    g.beginPath();
    g.roundRect(r.x, r.y, r.w, r.h, 12);
    g.stroke();
    // チャームポイント：かすかに脈打つ印。カーソルを合わせると大きく光る
    const invited = this.invitedAttr();
    for (const z of this.zones()) {
      const hot = this.hover?.attr === z.attr;
      if (invited === z.attr && !hot) {
        // 手招き：脈打つ輪が、外から吸い込まれるように縮む
        const ph = (t * 1.6) % 1;
        g.save();
        g.lineWidth = 3;
        g.strokeStyle = `rgba(255, 45, 134, ${0.9 * (1 - ph)})`;
        g.shadowColor = '#ff2d86';
        g.shadowBlur = 18;
        g.beginPath();
        g.arc(z.x, z.y, z.r * (1.8 - 0.8 * ph), 0, Math.PI * 2);
        g.stroke();
        // 部位そのものも、甘く光って脈打つ
        const glow = g.createRadialGradient(z.x, z.y, 2, z.x, z.y, z.r * 1.1);
        glow.addColorStop(0, `rgba(255, 79, 163, ${0.35 + 0.25 * beat})`);
        glow.addColorStop(1, 'rgba(255, 79, 163, 0)');
        g.fillStyle = glow;
        g.beginPath();
        g.arc(z.x, z.y, z.r * 1.1, 0, Math.PI * 2);
        g.fill();
        g.lineWidth = 4;
        g.strokeStyle = '#ff2d86';
        g.beginPath();
        g.arc(z.x, z.y, z.r, 0, Math.PI * 2);
        g.stroke();
        g.font = `bold 18px ${fontFamily}`;
        g.textAlign = 'center';
        g.lineWidth = 4;
        g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
        g.strokeText('触って……？♡', z.x, Math.max(r.y + 20, z.y - z.r - 10));
        g.fillStyle = '#ff9fd0';
        g.fillText('触って……？♡', z.x, Math.max(r.y + 20, z.y - z.r - 10));
        g.restore();
      }
      g.save();
      g.lineWidth = hot ? 4 : 2;
      g.strokeStyle = hot ? '#ff2d86' : `rgba(255, 180, 220, ${0.25 + 0.25 * beat})`;
      g.shadowColor = '#ff4fa3';
      g.shadowBlur = hot ? 22 + 10 * beat : 6;
      g.setLineDash(hot ? [] : [6, 6]);
      g.beginPath();
      g.arc(z.x, z.y, z.r * (hot ? 1 + 0.06 * beat : 1), 0, Math.PI * 2);
      g.stroke();
      if (hot) {
        g.fillStyle = `rgba(255, 79, 163, ${0.12 + 0.1 * beat})`;
        g.fill();
      }
      g.restore();
    }
    // 名前と、案内
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = `bold 16px ${fontFamily}`;
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    const title = `♡ ${unit.name}`;
    g.strokeText(title, r.x + r.w / 2, r.y - 22);
    g.fillStyle = th.glow ?? '#ffe3f2';
    g.fillText(title, r.x + r.w / 2, r.y - 22);
    const drained = Math.round(this.getDrained?.(unit.speciesId) ?? 0);
    if (drained > 0) {
      g.font = `bold 13px ${fontFamily}`;
      g.strokeText(`あなたから吸った経験値  ${expText(drained)}`, r.x + r.w / 2, r.y + 18);
      g.fillStyle = '#d7b5ff';
      g.fillText(`あなたから吸った経験値  ${expText(drained)}`, r.x + r.w / 2, r.y + 18);
    }
    const chainN = this.getChain?.() ?? 0;
    if (invited && chainN > 0) {
      g.font = `bold 13px ${fontFamily}`;
      g.strokeText(`誘いの連鎖 ${chainN}`, r.x + r.w / 2, r.y + 38);
      g.fillStyle = '#ff9fd0';
      g.fillText(`誘いの連鎖 ${chainN}`, r.x + r.w / 2, r.y + 38);
    }
    const hint = this.hover
      ? (invited === this.hover.attr ? `誘いに乗って、${labelOf(this.hover.attr)}に触れる……（クリック・代償大）` : `${labelOf(this.hover.attr)}に……触れたい（クリック）`)
      : invited ? `${labelOf(invited)}を、見せつけられている……` : '目が、離せない……';
    g.font = `bold ${this.hover ? 15 : 13}px ${fontFamily}`;
    g.strokeText(hint, r.x + r.w / 2, r.y + r.h + 24);
    g.fillStyle = this.hover ? '#ff4fa3' : '#ffd6ec';
    g.fillText(hint, r.x + r.w / 2, r.y + r.h + 24);
    g.restore();
  }
}
