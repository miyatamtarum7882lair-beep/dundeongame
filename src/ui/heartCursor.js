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

/** 大きなハートを1枚描く。beat は 0〜1（脈の膨らみ） */
export function drawHeartCursor(g, beat, size = SIZE) {
  const c = size / 2;
  const s = size * 0.36 * (1 + 0.1 * beat);
  g.clearRect(0, 0, size, size);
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

  /** 毎フレーム。dt は実時間の秒。big=false なら普通のカーソルに戻す */
  update(dt, { big = false } = {}) {
    if (!this.canvas) return;
    if (!big) {
      if (this.current) this.target.style.cursor = '';
      this.current = '';
      return;
    }
    this.time += dt * 2.2;   // 速めの鼓動
    const css = this.url(Math.floor((this.time % 1) * FRAMES));
    if (css !== this.current) {
      this.target.style.cursor = css;
      this.current = css;
    }
  }
}
