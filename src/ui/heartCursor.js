// File: src/ui/heartCursor.js
// チャームポイントにカーソルを合わせたときだけ、カーソルを大きなハートにする（それ以外は普通のカーソル）。
// 脈打つハート。CSS の cursor に、canvas で描いた PNG を data URL で渡す（絵はキャッシュする）。

const SIZE = 64;       // カーソルの絵の大きさ（ブラウザの上限 128 以下）
const FRAMES = 8;      // 脈の段階

function heartPath(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 0.2, cy + s * 0.7, cx - s * 1.1, cy + s * 0.1, cx - s * 1.05, cy - s * 0.35);
  g.bezierCurveTo(cx - s, cy - s, cx - s * 0.2, cy - s * 1.05, cx, cy - s * 0.45);
  g.bezierCurveTo(cx + s * 0.2, cy - s * 1.05, cx + s, cy - s, cx + s * 1.05, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 1.1, cy + s * 0.1, cx + s * 0.2, cy + s * 0.7, cx, cy + s * 0.9);
  g.closePath();
}

/** 大きなハートを1枚描く。beat は 0〜1（脈の膨らみ）。fill を渡すと、下から fill（0〜1）まで満ちていくハートにする */
export function drawHeartCursor(g, beat, size = SIZE, fill = null) {
  const c = size / 2;
  const s = size * 0.36 * (1 + 0.1 * beat);
  g.clearRect(0, 0, size, size);
  if (fill !== null && fill < 1) {
    // 押し付けのハート：空のハートの輪郭に、下から満ちていく
    g.save();
    heartPath(g, c, c + 1, s);
    g.fillStyle = 'rgba(40, 0, 30, 0.55)';
    g.fill();
    g.save();
    g.clip();
    const top = c + 1 + s * 0.9;
    const h = s * 1.95 * fill;
    const grad = g.createLinearGradient(0, top, 0, top - h);
    grad.addColorStop(0, '#c2006b');
    grad.addColorStop(1, '#ff4fa3');
    g.fillStyle = grad;
    g.fillRect(0, top - h, size, h);
    // 満ちた面が、とろりと揺れる
    g.fillStyle = 'rgba(255, 214, 236, 0.7)';
    g.fillRect(0, top - h - 1.5, size, 2);
    g.restore();
    g.lineWidth = 2.5;
    g.strokeStyle = `rgba(255, 79, 163, ${0.7 + 0.3 * beat})`;
    g.shadowColor = '#ff4fa3';
    g.shadowBlur = size * 0.1;
    heartPath(g, c, c + 1, s);
    g.stroke();
    g.restore();
    return;
  }
  g.save();
  g.shadowColor = `rgba(255, 45, 134, ${0.6 + 0.35 * beat})`;
  g.shadowBlur = size * 0.12;
  heartPath(g, c, c + 1, s);
  const grad = g.createRadialGradient(c - s * 0.3, c - s * 0.4, 1, c, c, s * 1.2);
  grad.addColorStop(0, '#ffd6ec');
  grad.addColorStop(0.45, '#ff4fa3');
  grad.addColorStop(1, '#c2006b');
  g.fillStyle = grad;
  g.fill();
  g.shadowBlur = 0;
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(70, 0, 40, 0.9)';
  g.stroke();
  g.fillStyle = 'rgba(255, 255, 255, 0.8)';
  g.beginPath();
  g.ellipse(c - s * 0.45, c - s * 0.35, s * 0.22, s * 0.13, -0.6, 0, Math.PI * 2);
  g.fill();
  // 中の小さなハート（指先の位置）
  heartPath(g, c, c + 1, s * 0.22);
  g.fillStyle = `rgba(255, 245, 250, ${0.6 + 0.4 * beat})`;
  g.fill();
  g.restore();
}

export class HeartCursor {
  /** @param {HTMLElement} target カーソルを変える要素 */
  constructor(target) {
    this.target = target;
    this.cache = new Map();
    this.current = '';
    this.time = 0;
    this.canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (this.canvas) {
      this.canvas.width = SIZE;
      this.canvas.height = SIZE;
    }
  }

  url(frame) {
    let hit = this.cache.get(frame);
    if (!hit) {
      const g = this.canvas.getContext('2d');
      drawHeartCursor(g, Math.pow(Math.max(0, Math.sin((frame / FRAMES) * Math.PI)), 2));
      hit = `url(${this.canvas.toDataURL('image/png')}) ${SIZE / 2} ${SIZE / 2}, pointer`;
      this.cache.set(frame, hit);
    }
    return hit;
  }

  // 下から満ちていくハート（自分から押し付けている間）。満ちる段階は 12
  fillUrl(step, frame) {
    const key = `fill:${step}:${frame}`;
    let hit = this.cache.get(key);
    if (!hit) {
      const g = this.canvas.getContext('2d');
      drawHeartCursor(g, Math.pow(Math.max(0, Math.sin((frame / FRAMES) * Math.PI)), 2), SIZE, step / 12);
      hit = `url(${this.canvas.toDataURL('image/png')}) ${SIZE / 2} ${SIZE / 2}, pointer`;
      this.cache.set(key, hit);
    }
    return hit;
  }

  /** 毎フレーム。dt は実時間の秒。big=false なら普通のカーソルに戻す（point：押せるものの上。指の形）。fill（0〜1）で満ちていくハート */
  update(dt, { big = false, fill = null, point = false } = {}) {
    if (!this.canvas) return;
    if (!big) {
      const css = point ? 'pointer' : '';
      if (this.current !== css) this.target.style.cursor = css;
      this.current = css;
      return;
    }
    this.time += dt * (fill !== null ? 1.4 + 2.2 * fill : 2.2);   // 満ちるほど鼓動が速い
    const frame = Math.floor((this.time % 1) * FRAMES);
    const step = fill === null ? null : Math.min(12, Math.round(fill * 12));
    const css = step === null || step >= 12 ? this.url(frame) : this.fillUrl(step, frame);
    if (css !== this.current) {
      this.target.style.cursor = css;
      this.current = css;
    }
  }
}
