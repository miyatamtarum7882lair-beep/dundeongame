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
  //   times：1 拍目からの拍の時刻（間隔がそろっていないリズム）・bloom：溜めて「むわっ」と広がる拍・charge：溜めの秒数
  //   power：技の強さの段（0〜4。combatEnemy.strikePower）。強いほど、輪が多く・光の筋・閃き・画面のふちの脈
  //   press：ゆっくり押し当てる子（秒）。拍の press 秒前から、ゆっくり沈み込んで、拍で押し当てきる（0 ならいつもの、ぽんと当てる動き）
  //   slam：振り下ろす子（秒）。拍ごとに絵が上へ持ち上がり、拍の slam 秒前から、ゆっくり振り下ろして、拍で落ちる（落ちた瞬間が「むわっ」）
  async start({ speciesId, attr, beats = 1, gapSec = 0.32, size = 420, side = 'center', color = '#ff4fa3', firstBeat = IN_SEC, times = null, bloom = [], charge = 0, power = 1, press = 0, slam = 0 }) {
    const id = ++this.seq;
    const rel = times ?? Array.from({ length: Math.max(1, beats) }, (_, i) => i * gapSec);
    const beatAt = rel.map((t) => firstBeat + t);
    const blooms = (bloom ?? []).map((i) => beatAt[i]).filter((t) => t != null);
    const total = beatAt.at(-1) + 0.45 + OUT_SEC + (blooms.length ? 0.35 : 0);
    this.active = { id, speciesId, attr, t: 0, total: total + (press > 0 ? 0.4 : 0), beatAt, blooms, charge, press, slam, size, side, color, canvas: null, power: Math.max(0, Math.min(4, power ?? 1)) };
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

  /** その子のチャームポイントの絵が出ていれば、絵の真ん中より少し上（画面の座標。吸った数字を出す所）。出ていなければ null */
  anchorFor(speciesId) {
    const a = this.active;
    if (!a?.canvas || a.speciesId !== speciesId || a.t >= a.total - OUT_SEC) return null;
    const cx = a.side === 'left' ? W * 0.32 : a.side === 'right' ? W * 0.68 : W / 2;
    return { x: cx, y: H * 0.52 - a.size * 0.22 };
  }

  /** その子の絵が出ていれば、いまから sec 秒は消さない（技で付いたデバフを、絵の上で読めるように） */
  holdFor(speciesId, sec) {
    const a = this.active;
    if (!a || a.speciesId !== speciesId) return;
    a.total = Math.max(a.total, a.t + sec + OUT_SEC);
  }

  update(dt) {
    const a = this.active;
    if (!a) return;
    a.t += dt;
    if (a.t >= a.total) this.active = null;
  }

  /** いまの押し込み（拍のあと、すっと引く）0〜1.6。むわっの拍は大きく（2.2） */
  kickAt(a) {
    let k = 0;
    // ゆっくり押し当てる：拍の press 秒前から沈み込み、拍で押し当てきって、ゆっくり離れる
    if (a.press > 0) {
      for (const b of a.beatAt) {
        const d = a.t - b;
        if (d > -a.press && d < 0) {
          const u = (d + a.press) / a.press;
          k = Math.max(k, 1.4 * u * u * (3 - 2 * u));
        } else if (d >= 0 && d < 0.9) k = Math.max(k, 1.4 * Math.exp(-d * 3.2));
      }
      return k;
    }
    for (const b of a.beatAt) {
      const d = a.t - b;
      const big = a.blooms.includes(b);
      if (d >= 0 && d < 0.6) k = Math.max(k, (big ? 2.2 : 1.6) * Math.exp(-d * (big ? 4.5 : 7)));
    }
    return k;
  }

  /**
   * 振り下ろす子の、絵の持ち上がり（px。上がマイナス）：はじめは上で構え、拍の slam 秒前から、だんだん速く振り下ろして、拍で落ちる。
   *   落ちたあとは、少し弾んでから、次の拍のためにまた持ち上がる
   */
  slamLift(a) {
    if (!(a.slam > 0)) return 0;
    const lift = a.size * 0.42;
    const next = a.beatAt.find((b) => b > a.t);
    const prev = [...a.beatAt].reverse().find((b) => b <= a.t);
    if (prev != null && a.t - prev < 0.22) return Math.sin(((a.t - prev) / 0.22) * Math.PI) * -lift * 0.06;   // 落ちた瞬間：小さく弾む
    if (next == null) return 0;   // 最後の拍のあとは、落ちたまま
    const windStart = next - a.slam;
    if (a.t >= windStart) {
      const u = (a.t - windStart) / a.slam;
      return -lift * (1 - u * u * u);   // ゆっくり → だんだん速く、振り下ろす
    }
    if (prev == null) return -lift;   // はじめは、上で構えている
    const riseStart = prev + 0.22;
    const k = Math.min(1, Math.max(0, (a.t - riseStart) / Math.max(0.05, windStart - riseStart)));
    return -lift * (1 - (1 - k) * (1 - k));   // 次の拍のために、持ち上がる
  }

  /** 溜め（0〜1）：むわっの拍の charge 秒前から、ゆっくり迫ってふくらむ */
  chargeAt(a) {
    if (!(a.charge > 0)) return 0;
    let c = 0;
    for (const b of a.blooms) {
      const d = b - a.t;
      if (d > 0 && d < a.charge) c = Math.max(c, 1 - d / a.charge);
    }
    return c;
  }

  /** むわっ（0〜1）：その拍のあと、熱気が広がってゆっくり引く */
  bloomAt(a) {
    let m = 0;
    for (const b of a.blooms) {
      const d = a.t - b;
      if (d >= 0 && d < 0.9) m = Math.max(m, Math.pow(1 - d / 0.9, 1.4));
    }
    return m;
  }

  draw(g) {
    const a = this.active;
    if (!a?.canvas) return;
    const fadeIn = Math.min(1, a.t / IN_SEC);
    const fadeOut = Math.min(1, (a.total - a.t) / OUT_SEC);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    if (alpha <= 0) return;
    const kick = this.kickAt(a);
    const charge = this.chargeAt(a);
    const bloom = this.bloomAt(a);
    // 溜めのあいだは動きを抑え、ゆっくり迫って小刻みに震える（ためて……むわっ）
    const m = charmMotion(a.attr, a.t, 1 - 0.7 * charge, kick);
    const tremble = charge > 0 ? Math.sin(a.t * 70) * 2.5 * charge : 0;
    const approach = (0.82 + 0.18 * (fadeIn * fadeIn)) * (1 + 0.14 * charge * charge + 0.08 * bloom);   // 迫ってくる
    const cx = (a.side === 'left' ? W * 0.32 : a.side === 'right' ? W * 0.68 : W / 2) + m.dx + tremble;
    const cy = H * 0.52 + m.dy + this.slamLift(a);   // 振り下ろす子：上から落ちてくる
    const s = a.size * approach;
    // 溜め：まわりが暗く沈み、絵だけが浮かぶ
    if (charge > 0) {
      g.save();
      g.fillStyle = `rgba(30, 0, 20, ${(0.28 * charge * alpha).toFixed(3)})`;
      g.fillRect(0, 0, W, H);
      g.restore();
    }
    const P = a.power ?? 1;
    // 中央の技：画面のふちが、ずっと桃色に脈打つ
    if (P >= 4) {
      const pulse = 0.5 + 0.5 * Math.sin(a.t * 6);
      const edge = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      edge.addColorStop(0, 'rgba(255, 79, 163, 0)');
      edge.addColorStop(1, `rgba(255, 79, 163, ${((0.18 + 0.14 * pulse) * alpha).toFixed(3)})`);
      g.save();
      g.fillStyle = edge;
      g.fillRect(0, 0, W, H);
      g.restore();
    }
    // 最上位技から：絵の後ろで、金と桃色の光の筋がゆっくり回る
    if (P >= 3) {
      g.save();
      g.translate(cx, cy);
      g.rotate(a.t * 0.6);
      g.globalCompositeOperation = 'lighter';
      const rays = 10 + 2 * P;
      for (let i = 0; i < rays; i++) {
        g.rotate((Math.PI * 2) / rays);
        const len = s * (0.75 + 0.15 * Math.sin(a.t * 3 + i));
        const grd = g.createLinearGradient(0, 0, len, 0);
        grd.addColorStop(0, `rgba(255, 211, 107, ${(0.22 * alpha).toFixed(3)})`);
        grd.addColorStop(1, 'rgba(255, 79, 163, 0)');
        g.fillStyle = grd;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(len, -s * 0.035);
        g.lineTo(len, s * 0.035);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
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
    g.shadowBlur = (24 + 30 * Math.min(1, kick)) * (0.8 + 0.2 * P);
    g.drawImage(a.canvas, -s / 2, -s / 2, s, s);
    g.shadowBlur = 0;
    // 押し付けた瞬間：白く光る
    if (kick > 0.05) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = alpha * Math.min(0.45 + 0.08 * P, (0.3 + 0.06 * P) * kick);   // 強い技ほど、白く光る
      g.drawImage(a.canvas, -s / 2, -s / 2, s, s);
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();
    // むわっ：熱気がにじんで広がる（ぼかした絵が外へふくらみ、桃色の靄が画面いっぱいに）
    if (bloom > 0.01) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.filter = `blur(${Math.round(8 + 22 * (1 - bloom))}px)`;
      g.globalAlpha = alpha * 0.55 * bloom;
      const sc = s * (1.05 + 0.4 * (1 - bloom));
      g.drawImage(a.canvas, cx - sc / 2, cy - sc / 2, sc, sc);
      g.filter = 'none';
      g.globalCompositeOperation = 'source-over';
      const r = Math.max(W, H) * (0.35 + 0.5 * (1 - bloom));
      const haze = g.createRadialGradient(cx, cy, s * 0.15, cx, cy, r);
      haze.addColorStop(0, `rgba(255, 140, 200, ${(0.42 * bloom * alpha).toFixed(3)})`);
      haze.addColorStop(0.55, `rgba(230, 90, 200, ${(0.2 * bloom * alpha).toFixed(3)})`);
      haze.addColorStop(1, 'rgba(255, 120, 196, 0)');
      g.globalAlpha = 1;
      g.fillStyle = haze;
      g.fillRect(0, 0, W, H);
      g.restore();
    }
    // 拍ごとの輪（強い技ほど、重なる輪が多い）。大技から、拍ごとにハートが飛び散る
    const rings = 1 + Math.min(3, P);
    for (const b of a.beatAt) {
      const d = a.t - b;
      if (d < 0 || d > 0.6) continue;
      for (let k = 0; k < rings; k++) {
        const u = Math.min(1, (d - k * 0.06) / 0.5);
        if (u < 0) continue;
        g.save();
        g.globalAlpha = alpha * (1 - u) * (0.9 - 0.15 * k);
        g.strokeStyle = k % 2 ? '#ffd36b' : a.color;
        g.lineWidth = (6 + P) * (1 - u) + 1;
        g.beginPath();
        g.ellipse(cx, cy + s * 0.18, s * (0.3 + (0.35 + 0.08 * k) * u), s * (0.12 + (0.14 + 0.03 * k) * u), 0, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
      if (P >= 2 && d < 0.5) {
        const u = d / 0.5;
        g.save();
        g.globalAlpha = alpha * (1 - u);
        g.fillStyle = a.color;
        g.font = `bold ${Math.round(18 + 4 * P)}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const n = 4 + 2 * P;
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * Math.PI * 2 + b;
          const r = s * (0.5 + 0.35 * u);   // 2026-11-24：絵の外側から飛び散る（前は 0.25 から。絵の上に重なっていた）
          g.fillText('♥', cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.8);
        }
        g.restore();
      }
    }
  }
}
