// File: src/ui/charmBurnView.js
// 目に焼き付いたチャームポイント（見せつけ返し。battle/combatCounter.js）。
//   焼き付いた瞬間：部位のアップ（フラッシュバック）が引いたあと、画面の右に、その部位が少し大きく白く焼けて浮かび、縮んで落ち着く
//   そのあと：焼き付いている間（一時状態「目に焼き付いた」）、画面の右に、その部位の残像が淡く残り続ける。
//            ときどき、ちらついて濃くなる（まぶたの裏に浮かぶように）。残りターンが減るほど薄くなる
// 座標は論理座標（1280×720）。描くのは gHires。
const W = 1280;
const DOCK = { x: W - 118, y: 330, r: 74 };
const FLARE_SEC = 0.9;

export class CharmBurnView {
  /**
   * @param {object} o
   * @param {(id: string) => Promise<CanvasImageSource|null>} o.loadPortrait
   * @param {(id: string) => Array<{attr, cx, cy, zoom}>} o.getPoints
   * @param {() => number} o.turnsLeft 焼き付きの残りターン（0 で消える）
   * @param {{x,y,r}} [o.dock] 落ち着く場所（無ければ右の真ん中）
   * @param {(b) => string} [o.caption] 札の文字（あれば、残りターンは出さない）
   */
  constructor({ loadPortrait, getPoints, turnsLeft, fontFamily, dock = DOCK, caption = null }) {
    this.dock = dock;
    this.caption = caption;
    this.loadPortrait = loadPortrait;
    this.getPoints = getPoints;
    this.turnsLeft = turnsLeft;
    this.fontFamily = fontFamily;
    this.images = new Map();
    this.burn = null;   // { speciesId, attr, name, label, color, glow, total, age, wait }
    this.time = 0;
  }

  image(id, attr = null) {
    const key = attr ? `${id}~${attr}` : id;   // チャームポイントごとの別の画像（2026-12-01）
    const hit = this.images.get(key);
    if (hit && hit !== 'loading') return hit;
    if (!hit) {
      this.images.set(key, 'loading');
      void this.loadPortrait(id, attr).then((img) => {
        if (img) this.images.set(key, img);
        else this.images.delete(key);
      }).catch(() => this.images.delete(key));
    }
    return null;
  }

  /** 焼き付いた（delay 秒後に、閃光から始まる） */
  start({ speciesId, attr, name, label, color, glow, turns, delay = 0 }) {
    this.image(speciesId, attr);
    this.burn = { speciesId, attr, name, label, color, glow, total: Math.max(1, turns), age: -delay, flicker: 0, nextFlicker: 2 + Math.random() * 2 };
  }

  clear() {
    this.burn = null;
  }

  update(dt) {
    this.time += dt;
    const b = this.burn;
    if (!b) return;
    b.age += dt;
    if (b.age > FLARE_SEC && this.turnsLeft() <= 0) {
      b.fadeOut = (b.fadeOut ?? 1) - dt * 1.5;
      if (b.fadeOut <= 0) this.burn = null;
      return;
    }
    // ちらつき：数秒おきに、残像がふっと濃くなる
    b.flicker = Math.max(0, b.flicker - dt * 2.2);
    b.nextFlicker -= dt;
    if (b.nextFlicker <= 0) {
      b.flicker = 1;
      b.nextFlicker = 2.5 + Math.random() * 3;
    }
  }

  /** その部位の切り抜き（一枚絵の上の正方形） */
  cropOf(img, b) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const pt = this.getPoints(b.speciesId).find((p) => p.attr === b.attr) ?? this.getPoints(b.speciesId)[0] ?? { cx: 0.5, cy: 0.4, zoom: 2 };
    const side = Math.min(iw, ih) / Math.max(1, pt.zoom ?? 2) * 1.15;
    const sx = Math.max(0, Math.min(iw - side, pt.cx * iw - side / 2));
    const sy = Math.max(0, Math.min(ih - side, pt.cy * ih - side / 2));
    return { sx, sy, side };
  }

  draw(g) {
    const b = this.burn;
    if (!b || b.age < 0) return;
    const img = this.image(b.speciesId, b.attr);
    if (!img) return;
    const c = this.cropOf(img, b);
    const t = this.time;
    // 閃光 → 右へ縮む
    const f = Math.min(1, b.age / FLARE_SEC);
    const ease = f * f * (3 - 2 * f);
    const D = this.dock;
    const big = { x: D.x - 20, y: D.y, r: D.r * 1.5 };
    const k = Math.min(1, Math.max(0, (b.age - 0.15) / (FLARE_SEC - 0.15)));
    const ek = k * k * (3 - 2 * k);
    const x = big.x + (D.x - big.x) * ek;
    const y = big.y + (D.y - big.y) * ek;
    const r = big.r + (D.r - big.r) * ek;
    const left = Math.max(0, this.turnsLeft());
    const linger = b.age < FLARE_SEC ? 1 : 0.28 + 0.42 * Math.min(1, left / b.total) + 0.35 * b.flicker;
    const alpha = (b.fadeOut ?? 1) * (b.age < 0.12 ? b.age / 0.12 : 1) * (b.age < FLARE_SEC ? 1 - 0.3 * ease : linger);
    const beat = 0.5 + 0.5 * Math.sin(t * 3.4);
    g.save();
    g.globalAlpha = alpha;
    // 外の光
    g.shadowColor = b.color;
    g.shadowBlur = 26 + 16 * beat + 20 * b.flicker;
    g.fillStyle = 'rgba(40, 6, 28, 0.6)';
    g.beginPath();
    g.arc(x, y, r + 6, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    // 切り抜いた部位（少しゆらめく）
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.clip();
    const wob = b.age < FLARE_SEC ? 1 + 0.05 * (1 - ease) : 1 + 0.02 * Math.sin(t * 2.1);
    const s = (r * 2 * wob) / c.side;
    g.drawImage(img, c.sx, c.sy, c.side, c.side, x - c.side * s / 2, y - c.side * s / 2, c.side * s, c.side * s);
    // 桃色の焼け（まぶたの裏の色）
    const grad = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    grad.addColorStop(0, 'rgba(255, 120, 190, 0.05)');
    grad.addColorStop(0.75, 'rgba(255, 79, 163, 0.28)');
    grad.addColorStop(1, 'rgba(194, 0, 107, 0.6)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    // 焼き付く瞬間：白く焼ける
    if (b.age < 0.6) {
      g.fillStyle = `rgba(255, 240, 248, ${(0.85 * (1 - b.age / 0.6)).toFixed(3)})`;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.restore();
    // 縁：ハートの粒が回る
    g.strokeStyle = b.color;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = t * 0.8 + (i / 8) * Math.PI * 2;
      const hx = x + Math.cos(a) * (r + 8);
      const hy = y + Math.sin(a) * (r + 8);
      g.fillStyle = i % 2 ? b.glow : b.color;
      heart(g, hx, hy, 4 + 2 * beat);
    }
    // 札：「目に焼き付いた ○○の胸」と残りターン
    if (b.age >= FLARE_SEC * 0.7) {
      g.font = `bold 13px ${this.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const text = this.caption ? this.caption(b) : `目に焼き付いた ${b.name}の${b.label}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30, 0, 20, 0.9)';
      g.strokeText(text, x, y + r + 20);
      g.fillStyle = '#ffd6ec';
      g.fillText(text, x, y + r + 20);
      if (left > 0 && !this.caption) {
        g.font = `12px ${this.fontFamily}`;
        g.strokeText(`あと ${left} ターン`, x, y + r + 37);
        g.fillStyle = b.glow;
        g.fillText(`あと ${left} ターン`, x, y + r + 37);
      }
    }
    g.restore();
  }
}

function heart(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy + s * 0.1, cx - s * 0.9, cy - s * 0.9, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.9, cy - s * 0.9, cx + s * 1.3, cy + s * 0.1, cx, cy + s * 0.9);
  g.closePath();
  g.fill();
}
