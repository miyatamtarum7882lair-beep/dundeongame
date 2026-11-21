// File: src/ui/charmStrikeView.js
// チャームポイントで直接責められる演出（2026-11-21。docs/girls/charm-events.md）。
//   拘束の遅いリズム（押しつぶし・お尻の重み・踏みしめ）の 1 回ごとと、必殺技が当たったときに出す。
//   その子の一枚絵のチャームポイントが、画面のこちら側へ迫ってきて、拍（beat）ごとに押し付けられる。
//   動きは部位ごと（soloSceneView の charmMotion）：胸はぽよんと弾み、尻はずしっと潰し、足は踏みつけ、手はしごき、口は吸い付く
//   拍のたびに、ピンクの輪と、白い光が弾ける。音は combat が拍に合わせて鳴らす
// 座標は論理座標（1280×720）。描くのは gHires。
import { charmMotion } from './soloSceneView.js';
import { buildCharmCanvas } from './charmCanvas.js';

const W = 1280;
const H = 720;
const IN_SEC = 0.18;
const OUT_SEC = 0.3;

export class CharmStrikeView {
  /**
   * @param {object} o
   * @param {(id: string) => Promise<CanvasImageSource|null>} o.loadPortrait
   * @param {(id: string, attr: string) => Array<object>} o.getPoints チャームポイント（その部位）
   * @param {object} o.charmCfg 切り抜きの設定（buildCharmCanvas）
   */
  constructor({ loadPortrait, getPoints, charmCfg }) {
    this.loadPortrait = loadPortrait;
    this.getPoints = getPoints;
    this.charmCfg = charmCfg;
    this.active = null;
    this.seq = 0;
  }

  /**
   * 始める。beats：押し付ける回数・gapSec：拍の間・size：絵の大きさ（px）・side：'left' | 'right' | 'center'
   */
  //   firstBeat：始まってから 1 拍目（押し付ける瞬間）までの秒数（技の当たりと、ポップアップ・音に合わせる）
  async start({ speciesId, attr, beats = 1, gapSec = 0.32, size = 420, side = 'center', color = '#ff4fa3', firstBeat = IN_SEC }) {
    const id = ++this.seq;
    const beatAt = Array.from({ length: Math.max(1, beats) }, (_, i) => firstBeat + i * gapSec);
    const total = beatAt.at(-1) + 0.45 + OUT_SEC;
    this.active = { id, attr, t: 0, total, beatAt, size, side, color, canvas: null };
    try {
      const img = await this.loadPortrait(speciesId);
      if (!img || this.active?.id !== id) return;
      const point = this.getPoints(speciesId, attr)?.[0];
      if (!point) return;
      this.active.canvas = buildCharmCanvas(img, point, { ...this.charmCfg, outputPx: 512 }, 'front');
    } catch (error) {
      console.error('チャームポイントの絵を読み込めませんでした', error);
    }
  }

  clear() {
    this.active = null;
  }

  update(dt) {
    const a = this.active;
    if (!a) return;
    a.t += dt;
    if (a.t >= a.total) this.active = null;
  }

  /** いまの押し込み（拍のあと、すっと引く）0〜1.6 */
  kickAt(a) {
    let k = 0;
    for (const b of a.beatAt) {
      const d = a.t - b;
      if (d >= 0 && d < 0.5) k = Math.max(k, 1.6 * Math.exp(-d * 7));
    }
    return k;
  }

  draw(g) {
    const a = this.active;
    if (!a?.canvas) return;
    const fadeIn = Math.min(1, a.t / IN_SEC);
    const fadeOut = Math.min(1, (a.total - a.t) / OUT_SEC);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    if (alpha <= 0) return;
    const kick = this.kickAt(a);
    const m = charmMotion(a.attr, a.t, 1, kick);
    const approach = 0.82 + 0.18 * (fadeIn * fadeIn);   // 迫ってくる
    const cx = (a.side === 'left' ? W * 0.32 : a.side === 'right' ? W * 0.68 : W / 2) + m.dx;
    const cy = H * 0.52 + m.dy;
    const s = a.size * approach;
    g.save();
    // 押し付けられた瞬間：画面のまわりが桃色に滲む
    if (kick > 0.2) {
      const grad = g.createRadialGradient(cx, cy, s * 0.3, cx, cy, s * 0.95);
      grad.addColorStop(0, 'rgba(255, 79, 163, 0)');
      grad.addColorStop(1, `rgba(255, 79, 163, ${(0.22 * Math.min(1, kick) * alpha).toFixed(3)})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
    }
    g.globalAlpha = alpha;
    g.translate(cx, cy);
    g.rotate(m.rot ?? 0);
    g.scale(m.sx, m.sy);
    g.shadowColor = a.color;
    g.shadowBlur = 24 + 30 * Math.min(1, kick);
    g.drawImage(a.canvas, -s / 2, -s / 2, s, s);
    g.shadowBlur = 0;
    // 押し付けた瞬間：白く光る
    if (kick > 0.05) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = alpha * Math.min(0.45, 0.3 * kick);
      g.drawImage(a.canvas, -s / 2, -s / 2, s, s);
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();
    // 拍ごとの輪
    for (const b of a.beatAt) {
      const d = a.t - b;
      if (d < 0 || d > 0.5) continue;
      const u = d / 0.5;
      g.save();
      g.globalAlpha = alpha * (1 - u) * 0.9;
      g.strokeStyle = a.color;
      g.lineWidth = 6 * (1 - u) + 1;
      g.beginPath();
      g.ellipse(cx, cy + s * 0.18, s * (0.3 + 0.35 * u), s * (0.12 + 0.14 * u), 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }
}
