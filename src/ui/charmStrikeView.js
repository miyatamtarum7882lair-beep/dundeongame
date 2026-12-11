// File: src/ui/charmStrikeView.js
// チャームポイントで直接責められる演出（2026-11-21。docs/girls/charm-events.md）。
//   拘束の遅いリズム（押しつぶし・お尻の重み・踏みしめ）の 1 回ごとと、必殺技が当たったときに出す。
//   その子の一枚絵のチャームポイントが、画面のこちら側へ迫ってきて、拍（beat）ごとに押し付けられる。
//   動きは部位ごと（soloSceneView の charmMotion）：胸はぽよんと弾み、尻はずしっと潰し、足は踏みつけ、手はしごき、口は吸い付く
//   拍のたびに、ピンクの輪と、白い光が弾ける。音は combat が拍に合わせて鳴らす
// 座標は論理座標（1280×720）。描くのは gHires。
import { charmMotion } from './soloSceneView.js';
import { buildCharmCanvas } from './charmCanvas.js';

// チャームポイントを魅力的に見せる（2026-12-01）：部位ごとの、つやの流れる向き・光の粒・漂う飾り。
//   どれもゆっくり現れて、ゆっくり消える（点滅させない）。画面全体は覆わない（絵のまわりだけ）
//   sheen：つやの帯の向き（ラジアン）と速さ（回/秒）／glints：きらめきの数／float：漂う飾り（♥・花びら・星）
const GLAM = {
  bust: { sheen: -0.5, speed: 0.42, width: 0.16, glints: 4, float: 'heart', label: '胸' },
  hip: { sheen: -0.25, speed: 0.36, width: 0.2, glints: 3, float: 'petal', label: 'お尻' },
  foot: { sheen: -1.45, speed: 0.5, width: 0.12, glints: 4, float: 'star', label: '脚' },
  thigh: { sheen: -1.45, speed: 0.45, width: 0.14, glints: 3, float: 'star', label: '太もも' },
  hand: { sheen: -0.9, speed: 0.55, width: 0.1, glints: 4, float: 'star', label: '指先' },
  mouth: { sheen: -0.75, speed: 0.6, width: 0.08, glints: 2, float: 'heart', label: '唇' },
  all: { sheen: -0.6, speed: 0.45, width: 0.14, glints: 4, float: 'heart', label: '全て' }
};

/** ハートの形（中心 0,0・大きさ r） */
function heartPath(g, r) {
  g.beginPath();
  g.moveTo(0, r * 0.62);
  g.bezierCurveTo(-r * 1.15, -r * 0.05, -r * 0.62, -r * 0.95, 0, -r * 0.42);
  g.bezierCurveTo(r * 0.62, -r * 0.95, r * 1.15, -r * 0.05, 0, r * 0.62);
  g.closePath();
}

/** 4 つの角の、やわらかいきらめき */
function glint(g, x, y, r, alpha, color) {
  if (alpha <= 0.01) return;
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  const grd = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.6);
  grd.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  grd.addColorStop(0.35, color);
  grd.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, 0, r * 1.6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  for (let k = 0; k < 2; k++) {
    g.beginPath();
    g.ellipse(0, 0, k ? r * 0.16 : r * 1.4, k ? r * 1.4 : r * 0.16, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

// 画面のガラスに押し当てる度合い（2026-12-02）：拍のたびに、絵がこちら側のガラスに当たって潰れ、当たった所が照り・湿る
const CONTACT = { press: 1, smother: 1, grind: 1, sandwich: 1, suck: 1, slam: 1, pop: 0.75, kiss: 0.7, charge: 0.6, caress: 0.55, sway: 0.5, whisper: 0.25, hypno: 0.25 };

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
  //   motion：演出の型（data/strikeFx.js）。sway 揺れる・grind ぐりぐり・smother 圧迫・hypno 催眠・kiss 口づけ・whisper ささやき・caress なでる
  async start({ speciesId, attr, beats = 1, gapSec = 0.32, size = 420, side = 'center', color = '#ff4fa3', firstBeat = IN_SEC, times = null, bloom = [], charge = 0, power = 1, press = 0, slam = 0, motion = 'pop' }) {
    const id = ++this.seq;
    const rel = times ?? Array.from({ length: Math.max(1, beats) }, (_, i) => i * gapSec);
    const beatAt = rel.map((t) => firstBeat + t);
    const blooms = (bloom ?? []).map((i) => beatAt[i]).filter((t) => t != null);
    const linger = ['sway', 'hypno', 'smother', 'whisper'].includes(motion) ? 0.35 : 0;   // ゆっくりの型は、少し長く残す
    const total = beatAt.at(-1) + 0.45 + OUT_SEC + (blooms.length ? 0.35 : 0) + linger;
    this.active = { seq0: Math.random() * 6, id, speciesId, attr, t: 0, total: total + (press > 0 ? 0.4 : 0), beatAt, blooms, charge, press, slam, motion, size, side, color, canvas: null, power: Math.max(0, Math.min(4, power ?? 1)) };
    try {
      const img = await this.loadPortrait(speciesId, attr);   // チャームポイントごとの別の画像（2026-12-01）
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
      if (d >= 0 && d < 0.6) k = Math.max(k, (big ? 1.5 : 1.2) * Math.exp(-d * (big ? 3.5 : 6)));   // 2026-11-28：やわらかく（前は 2.2・1.6）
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

  /**
   * 型ごとの動き（2026-11-28）：絵の位置・傾き・大きさに足す。どれも、ぶつけるのではなく、やわらかく迫る
   *   sway：左右にゆさゆさ／hypno：振り子／grind：押し当てたまま小さく円を描く／smother：だんだん大きく迫る
   *   kiss：ふわっと寄って、拍でちゅっ／whisper：耳元へ、ゆっくり寄る／caress：上下に撫で下ろす
   */
  motionPose(a, kick) {
    const t = a.t;
    const w = a.size;
    const prog = this.progressOf(a);
    switch (a.motion) {
      case 'sway': {
        const ph = Math.sin(t * 3.4);
        return { dx: w * 0.09 * ph, dy: -Math.abs(Math.cos(t * 3.4)) * w * 0.025, rot: 0.07 * ph, scale: 1 + 0.03 * kick };
      }
      case 'hypno': {
        const ph = Math.sin(t * 2.1);
        return { dx: w * 0.16 * ph, dy: w * 0.02 * (1 - Math.cos(t * 4.2)), rot: 0.14 * ph, scale: 1 + 0.05 * prog };
      }
      case 'grind': {
        const on = Math.min(1, kick);
        return { dx: Math.cos(t * 9) * 10 * on, dy: Math.sin(t * 9) * 6 * on, rot: Math.sin(t * 9) * 0.035 * on, scale: 1 + 0.04 * on };
      }
      case 'smother':
        return { dx: 0, dy: w * 0.05 * prog, rot: 0, scale: 1 + 0.3 * prog * prog + 0.05 * kick };
      case 'kiss':
        return { dx: 0, dy: -8 * Math.sin(t * 2.4), rot: 0, scale: 1 + 0.08 * kick };
      case 'whisper':
        // 2026-12-11：前は右へ寄っていき（w × 0.12）、絵が右にずれて見えた。横には動かさず、大きくなって迫る
        return { dx: 0, dy: -w * 0.03 * prog + 4 * Math.sin(t * 2), rot: -0.04 * prog, scale: 1 + 0.16 * prog };
      case 'sandwich':
        return { dx: 0, dy: w * 0.02 * Math.sin(t * 2.2), rot: 0, scale: 1 + 0.05 * prog + 0.03 * kick };
      case 'suck':
        return { dx: 0, dy: -5 * Math.sin(t * 3), rot: 0, scale: 1 + 0.16 * prog + 0.05 * kick };
      case 'caress': {
        const next = a.beatAt.find((b) => b > t);
        const prev = [...a.beatAt].reverse().find((b) => b <= t);
        const u = prev == null || next == null ? 0 : (t - prev) / Math.max(0.05, next - prev);
        return { dx: 0, dy: w * 0.07 * Math.sin(u * Math.PI), rot: 0, scale: 1 };
      }
      default:
        return { dx: 0, dy: 0, rot: 0, scale: 1 };
    }
  }

  /** 責めの進み（0〜1）：1 拍目の少し前から、最後の拍まで */
  progressOf(a) {
    const first = a.beatAt[0] ?? 0;
    const span = Math.max(0.6, (a.beatAt.at(-1) ?? first) - first);
    return Math.max(0, Math.min(1, (a.t - first + 0.4) / (span + 0.4)));
  }

  /** 型ごとの、絵の後ろ・まわりの光（催眠の輪・圧迫して閉じていく桃色） */
  drawMotionBack(g, a, cx, cy, s, alpha) {
    const t = a.t;
    if (a.motion === 'hypno') {
      g.save();
      for (let k = 0; k < 6; k++) {
        const u = (t * 0.45 + k / 6) % 1;
        g.globalAlpha = alpha * 0.45 * (1 - u);
        g.strokeStyle = k % 2 ? '#d9b8ff' : a.color;
        g.lineWidth = 3;
        g.beginPath();
        g.ellipse(cx, cy, s * (0.2 + 0.9 * u), s * (0.14 + 0.62 * u), 0, 0, Math.PI * 2);
        g.stroke();
      }
      const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.7);
      v.addColorStop(0, 'rgba(150, 90, 220, 0)');
      v.addColorStop(1, `rgba(150, 90, 220, ${(0.28 * alpha).toFixed(3)})`);
      g.globalAlpha = 1;
      g.fillStyle = v;
      g.fillRect(0, 0, W, H);
      g.restore();
    }
    if (a.motion === 'smother') {
      const prog = this.progressOf(a);
      const beat = a.beatAt.reduce((m, b) => { const d = t - b; return d >= 0 && d < 0.5 ? Math.max(m, 1 - d / 0.5) : m; }, 0);
      const inner = Math.min(W, H) * (0.55 - 0.3 * prog - 0.04 * beat);
      const v = g.createRadialGradient(cx, cy, Math.max(40, inner), cx, cy, Math.max(W, H) * 0.75);
      v.addColorStop(0, 'rgba(120, 10, 70, 0)');
      v.addColorStop(1, `rgba(120, 10, 70, ${((0.3 + 0.3 * prog) * alpha).toFixed(3)})`);
      g.save();
      g.fillStyle = v;
      g.fillRect(0, 0, W, H);
      g.restore();
    }
  }

  /** 挟み込み・吸い付きの、後ろの靄（2026-12-02） */
  drawSqueezeBack(g, a, cx, cy, s, alpha) {
    const prog = this.progressOf(a);
    const kick = Math.min(1, this.kickAt(a));
    g.save();
    if (a.motion === 'sandwich') {
      const close = 0.3 + 0.5 * prog + 0.2 * kick;
      for (const side of [-1, 1]) {
        const x0 = side < 0 ? 0 : W;
        const x1 = cx + side * W * (0.5 - 0.32 * close);
        const grd = g.createLinearGradient(x0, 0, x1, 0);
        grd.addColorStop(0, `rgba(120, 10, 70, ${((0.35 + 0.2 * close) * alpha).toFixed(3)})`);
        grd.addColorStop(1, 'rgba(120, 10, 70, 0)');
        g.fillStyle = grd;
        g.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), H);
      }
    } else if (a.motion === 'suck') {
      const inner = Math.min(W, H) * (0.5 - 0.22 * prog - 0.06 * kick);
      const v = g.createRadialGradient(cx, cy, Math.max(40, inner), cx, cy, Math.max(W, H) * 0.75);
      v.addColorStop(0, 'rgba(110, 0, 60, 0)');
      v.addColorStop(1, `rgba(110, 0, 60, ${((0.25 + 0.3 * prog) * alpha).toFixed(3)})`);
      g.fillStyle = v;
      g.fillRect(0, 0, W, H);
    }
    g.restore();
  }

  /** ガラスに押し当てる度合い（0〜1）：拍の押し込みと、型ごとの強さ */
  contactAt(a, kick) {
    return Math.min(1, kick) * (CONTACT[a.motion] ?? 0.6);
  }

  /** 当たった所（絵の座標）：照り・潰れた接地の輪郭・湿り（拍が進むほど、湿りの粒が増えて残る） */
  drawContact(g, a, s, alpha, ck) {
    const f = a.canvas.focus ?? { u: 0.5, v: 0.5 };
    const fx = (f.u - 0.5) * s;
    const fy = (f.v - 0.5) * s;
    const done = a.beatAt.filter((b) => b <= a.t).length;
    g.save();
    if (ck > 0.03) {
      g.globalCompositeOperation = 'lighter';
      const r = s * (0.22 + 0.12 * ck);
      const glow = g.createRadialGradient(fx, fy, 0, fx, fy, r);
      glow.addColorStop(0, `rgba(255, 235, 245, ${(0.2 * ck * alpha).toFixed(3)})`);
      glow.addColorStop(0.6, `rgba(255, 150, 200, ${(0.08 * ck * alpha).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255, 120, 190, 0)');
      g.fillStyle = glow;
      g.fillRect(fx - r, fy - r, r * 2, r * 2);
      g.globalCompositeOperation = 'source-over';
      // 潰れて平らになった所の、ガラスの照り（横長の輪郭と、斜めの光の筋）
      g.globalAlpha = alpha * 0.45 * ck;
      g.strokeStyle = '#fff3f9';
      g.lineWidth = 2.5;
      g.beginPath();
      g.ellipse(fx, fy, s * 0.24 * (0.8 + 0.3 * ck), s * 0.11 * (0.8 + 0.3 * ck), 0, Math.PI * 1.05, Math.PI * 1.95);
      g.stroke();
      g.globalAlpha = alpha * 0.3 * ck;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(fx - s * 0.3, fy - s * 0.18);
      g.lineTo(fx - s * 0.05, fy - s * 0.26);
      g.stroke();
    }
    // 湿り：押し当てるたびに、ガラスに粒が増える（消えずに残る）
    const n = Math.min(16, done * 3);
    for (let i = 0; i < n; i++) {
      const ang = i * 2.399 + a.seq0;
      const rr = s * (0.16 + 0.2 * ((i * 0.618 + a.seq0) % 1));
      const x = fx + Math.cos(ang) * rr;
      const y = fy + Math.sin(ang) * rr * 0.75 + Math.min(14, (a.t - (a.beatAt[Math.floor(i / 3)] ?? a.t)) * 6);   // ゆっくり垂れる
      const rad = 2 + (i % 4);
      g.globalAlpha = alpha * 0.7;
      const d = g.createRadialGradient(x - rad * 0.3, y - rad * 0.3, 0, x, y, rad);
      d.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      d.addColorStop(0.6, 'rgba(255, 200, 225, 0.45)');
      d.addColorStop(1, 'rgba(255, 170, 210, 0)');
      g.fillStyle = d;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /** 挟み込み：左右から 2 枚（左は鏡写し）が閉じて、真ん中で押しつぶす。閉じた所に、濃い桃色の谷 */
  drawSandwich(g, a, s, alpha, kick) {
    const prog = this.progressOf(a);
    const close = Math.min(1, 0.25 + 0.45 * prog + 0.45 * Math.min(1, kick));
    const off = s * (0.6 - 0.36 * close);
    const sz = s * 0.9;
    for (const side of [-1, 1]) {
      g.save();
      g.translate(side * off, 0);
      g.scale(side * (1 + 0.05 * close), 1 - 0.03 * close);   // 押しつぶされて、少し横に広がる
      g.drawImage(a.canvas, -sz / 2, -sz / 2, sz, sz);
      g.restore();
    }
    // 真ん中の谷：閉じるほど細く・濃く
    const vw = s * (0.16 - 0.1 * close);
    const grd = g.createLinearGradient(-vw, 0, vw, 0);
    grd.addColorStop(0, 'rgba(120, 10, 60, 0)');
    grd.addColorStop(0.5, `rgba(120, 10, 60, ${(0.35 * close * alpha).toFixed(3)})`);
    grd.addColorStop(1, 'rgba(120, 10, 60, 0)');
    g.fillStyle = grd;
    g.fillRect(-vw, -sz * 0.45, vw * 2, sz * 0.9);
  }

  /** 吸い付き：当たった所が、中心へ吸い寄せられる（絵のその部分だけ、すぼまる）。吸い寄せる輪が、内へ流れる */
  drawSuckPinch(g, a, s, alpha, kick) {
    const f = a.canvas.focus ?? { u: 0.5, v: 0.5 };
    const fx = (f.u - 0.5) * s;
    const fy = (f.v - 0.5) * s;
    const pull = Math.min(1, kick) * 0.16;
    const r = s * 0.2;
    if (pull > 0.005) {
      g.save();
      g.beginPath();
      g.arc(fx, fy, r, 0, Math.PI * 2);
      g.clip();
      g.translate(fx, fy);
      g.scale(1 - pull, 1 - pull);
      g.translate(-fx, -fy);
      g.drawImage(a.canvas, -s / 2, -s / 2, s, s);
      g.restore();
    }
    g.save();
    for (let k = 0; k < 3; k++) {
      const u = (a.t * 1.5 + k / 3) % 1;
      g.globalAlpha = alpha * 0.5 * u;
      g.strokeStyle = k % 2 ? '#ffffff' : a.color;
      g.lineWidth = 2 + 2 * u;
      g.beginPath();
      g.ellipse(fx, fy, r * (1.9 - 1.6 * u), r * (1.5 - 1.25 * u), 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }

  /** ぐりぐり：押し当てたまま擦りつけた、残像 */
  drawGrindTrail(g, a, s, alpha, kick) {
    const on = Math.min(1, kick);
    if (on < 0.05) return;
    const t = a.t;
    const x0 = Math.cos(t * 9) * 10 * on;
    const y0 = Math.sin(t * 9) * 6 * on;
    g.save();
    for (let k = 1; k <= 3; k++) {
      const tk = t - 0.035 * k;
      g.globalAlpha = alpha * 0.16 / k;
      g.drawImage(a.canvas, -s / 2 + Math.cos(tk * 9) * 10 * on - x0, -s / 2 + Math.sin(tk * 9) * 6 * on - y0, s, s);
    }
    g.restore();
  }

  /** 型ごとの、絵の手前の粒（拍に合わせて：唇のハート・吐息の波紋・撫でた跡の光・揺れからこぼれるハート） */
  drawMotionFront(g, a, cx, cy, s, alpha) {
    const t = a.t;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const b of a.beatAt) {
      const d = t - b;
      if (d < 0 || d > 1.1) continue;
      const u = d / 1.1;
      if (a.motion === 'suck' && b === a.beatAt.at(-1) && d > 0.25) {
        // ちゅぽっ：吸い付いていたのが離れる（外へ広がる輪と、湿った粒）
        const v = Math.min(1, (d - 0.25) / 0.6);
        g.globalAlpha = alpha * (1 - v);
        g.strokeStyle = a.color;
        g.lineWidth = 5 * (1 - v) + 1;
        g.beginPath();
        g.ellipse(cx, cy, s * (0.15 + 0.5 * v), s * (0.11 + 0.36 * v), 0, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = '#ffe3f0';
        for (let k = 0; k < 8; k++) {
          const ang = k * 0.785 + b;
          g.beginPath();
          g.arc(cx + Math.cos(ang) * s * 0.4 * v, cy + Math.sin(ang) * s * 0.3 * v + 40 * v * v, 3 + 2 * (1 - v), 0, Math.PI * 2);
          g.fill();
        }
      } else if (a.motion === 'kiss') {
        g.globalAlpha = alpha * (1 - u) * 0.9;
        g.fillStyle = a.color;
        g.font = `bold ${Math.round(30 + 90 * u)}px sans-serif`;
        g.fillText('♥', cx + Math.sin(b * 7) * s * 0.15, cy - s * 0.05 + s * 0.2 * u);
      } else if (a.motion === 'whisper') {
        g.globalAlpha = alpha * (1 - u) * 0.6;
        g.strokeStyle = '#ffd6ec';
        g.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          g.beginPath();
          g.arc(cx - s * 0.35, cy, s * (0.12 + 0.3 * u + 0.08 * k), -0.6, 0.6);
          g.stroke();
        }
      } else if (a.motion === 'caress' || a.motion === 'grind') {
        g.globalAlpha = alpha * (1 - u);
        g.fillStyle = '#fff3fa';
        for (let k = 0; k < 6; k++) {
          const ang = b * 13 + k;
          g.beginPath();
          g.arc(cx + Math.cos(ang) * s * (0.15 + 0.3 * u), cy + Math.sin(ang * 1.7) * s * 0.25 - 30 * u, 3 + 2 * (1 - u), 0, Math.PI * 2);
          g.fill();
        }
      } else if (a.motion === 'sway' || a.motion === 'hypno') {
        g.globalAlpha = alpha * (1 - u);
        g.fillStyle = a.color;
        g.font = `bold ${Math.round(20 + 10 * (1 - u))}px sans-serif`;
        for (let k = 0; k < 4; k++) {
          const side = k % 2 ? 1 : -1;
          g.fillText('♥', cx + side * s * (0.42 + 0.12 * u), cy - s * 0.1 + k * 18 - 50 * u);
        }
      }
    }
    g.restore();
  }

  /** 絵の後ろ：その子の色の、ゆっくり息づく後光と、ハートの縁取り（絵のまわりだけ） */
  drawGlamourBack(g, a, cx, cy, s, alpha, kick) {
    const breathe = 1 + 0.04 * Math.sin(a.t * 2.4);
    g.save();
    const r = s * 0.78 * breathe;
    const halo = g.createRadialGradient(cx, cy, s * 0.1, cx, cy, r);
    halo.addColorStop(0, `rgba(255, 235, 245, ${(0.34 * alpha).toFixed(3)})`);
    halo.addColorStop(0.55, `rgba(255, 140, 200, ${(0.16 * alpha).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(255, 120, 196, 0)');
    g.fillStyle = halo;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
    // ハートの縁：二重の細い線（その子の色と金）。拍で少しふくらむ
    g.translate(cx, cy + s * 0.04);
    const hr = s * 0.5 * breathe * (1 + 0.04 * Math.min(1, kick));
    g.globalAlpha = alpha * 0.55;
    g.shadowColor = a.color;
    g.shadowBlur = 18;
    g.strokeStyle = a.color;
    g.lineWidth = 3;
    heartPath(g, hr);
    g.stroke();
    g.shadowBlur = 0;
    g.globalAlpha = alpha * 0.4;
    g.strokeStyle = '#ffd36b';
    g.lineWidth = 1.5;
    heartPath(g, hr * 1.07);
    g.stroke();
    g.restore();
  }

  /**
   * 絵の上（絵と同じ座標）：つやの帯が、部位の形に沿ってゆっくり流れる（肌・ストッキングの照り）。
   *   部位の位置（canvas.focus）に、きらめきが順に灯って消える。口は、唇のつや
   */
  drawGlamourOn(g, a, s, alpha, kick) {
    const G = GLAM[a.attr] ?? GLAM.all;
    const src = a.canvas;
    const n = src.width;
    // つやの帯：絵の形だけに乗せる（別のキャンバスで、絵の不透明な所だけ残す）
    a.sheenCanvas ??= document.createElement('canvas');
    const sc = a.sheenCanvas;
    if (sc.width !== n) { sc.width = n; sc.height = n; }
    const sg = sc.getContext('2d');
    sg.globalCompositeOperation = 'source-over';
    sg.clearRect(0, 0, n, n);
    sg.drawImage(src, 0, 0);
    sg.globalCompositeOperation = 'source-in';
    const ph = (a.t * G.speed) % 1.35;   // 1 回流れたら、少し休む
    const pos = -0.3 + ph * 1.6;
    const dx = Math.cos(G.sheen);
    const dy = Math.sin(G.sheen);
    const c = n / 2;
    const L = n * 0.75;
    const band = sg.createLinearGradient(c - dx * L, c - dy * L, c + dx * L, c + dy * L);
    const at = (v) => Math.max(0, Math.min(1, v));
    const w = G.width;
    band.addColorStop(0, 'rgba(255, 255, 255, 0)');
    band.addColorStop(at(pos - w * 1.6), 'rgba(255, 200, 230, 0)');
    band.addColorStop(at(pos - w * 0.4), 'rgba(255, 220, 240, 0.55)');
    band.addColorStop(at(pos), 'rgba(255, 255, 255, 0.95)');
    band.addColorStop(at(pos + w * 0.4), 'rgba(255, 220, 240, 0.55)');
    band.addColorStop(at(pos + w * 1.6), 'rgba(255, 200, 230, 0)');
    band.addColorStop(1, 'rgba(255, 255, 255, 0)');
    sg.fillStyle = band;
    sg.fillRect(0, 0, n, n);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = alpha * (0.3 + 0.12 * Math.min(1, kick));
    g.drawImage(sc, -s / 2, -s / 2, s, s);
    g.restore();
    // 部位のきらめき
    const f = src.focus ?? { u: 0.5, v: 0.5 };
    const fx = (f.u - 0.5) * s;
    const fy = (f.v - 0.5) * s;
    if (a.attr === 'mouth') {
      // 唇のつや：小さな白い照りが、ゆっくり息づく
      const lip = g.createRadialGradient(fx - s * 0.03, fy - s * 0.02, 0, fx - s * 0.03, fy - s * 0.02, s * 0.07);
      lip.addColorStop(0, `rgba(255, 255, 255, ${((0.45 + 0.15 * Math.sin(a.t * 3)) * alpha).toFixed(3)})`);
      lip.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = lip;
      g.fillRect(fx - s * 0.12, fy - s * 0.12, s * 0.24, s * 0.24);
      g.restore();
    }
    for (let i = 0; i < G.glints; i++) {
      const p = (a.t * 0.7 + i / G.glints) % 1;
      const k = Math.pow(Math.sin(Math.PI * p), 2);   // なめらかに灯って、なめらかに消える
      const ang = i * 2.39 + 0.6;
      const rr = s * (0.05 + 0.07 * ((i * 0.37) % 1));
      glint(g, fx + Math.cos(ang) * rr, fy + Math.sin(ang) * rr * 0.8, s * 0.028 * (0.7 + 0.5 * k), alpha * k * 0.85, a.color);
    }
  }

  /** 手前：部位から、ゆっくり漂いのぼる飾り（♥・花びら・星）と、部位の名札（「♡ 胸 ♡」） */
  drawGlamourFront(g, a, cx, cy, s, alpha) {
    const G = GLAM[a.attr] ?? GLAM.all;
    const f = a.canvas.focus ?? { u: 0.5, v: 0.5 };
    const fx = cx + (f.u - 0.5) * s;
    const fy = cy + (f.v - 0.5) * s;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const N = 7;
    for (let i = 0; i < N; i++) {
      const p = (a.t * 0.42 + i / N) % 1;
      const k = Math.sin(Math.PI * p);
      const x = fx + Math.sin(i * 1.9 + a.t * 1.3) * s * (0.12 + 0.2 * p);
      const y = fy - p * s * 0.55;
      g.globalAlpha = alpha * k * 0.75;
      if (G.float === 'heart') {
        g.fillStyle = i % 3 === 0 ? '#ffffff' : a.color;
        g.font = `bold ${Math.round(s * (0.04 + 0.025 * k))}px sans-serif`;
        g.fillText('♥', x, y);
      } else if (G.float === 'petal') {
        g.save();
        g.translate(x, y);
        g.rotate(a.t * 1.5 + i);
        g.fillStyle = i % 2 ? '#ffc0dc' : a.color;
        g.beginPath();
        g.ellipse(0, 0, s * 0.022, s * 0.011, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else {
        glint(g, x, y, s * 0.016 * (0.6 + 0.6 * k), alpha * k * 0.8, a.color);
      }
    }
    // （2026-12-02：絵の下の、部位の名札「♡ 胸 ♡」は無くした）
    g.restore();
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
    const mp = this.motionPose(a, kick);   // 型ごとの動き（揺れる・振り子・ぐりぐり・迫る など）
    const cx = (a.side === 'left' ? W * 0.32 : a.side === 'right' ? W * 0.68 : W / 2) + m.dx + tremble + mp.dx;
    const cy = H * 0.52 + m.dy + this.slamLift(a) + mp.dy;   // 振り下ろす子：上から落ちてくる
    const s = a.size * approach * mp.scale;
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
        grd.addColorStop(0, `rgba(255, 190, 225, ${(0.14 * alpha).toFixed(3)})`);   // 2026-11-28：やわらかい桃色に（前は金で強め）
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
    this.drawMotionBack(g, a, cx, cy, s, alpha);
    if (a.motion === 'sandwich' || a.motion === 'suck') this.drawSqueezeBack(g, a, cx, cy, s, alpha);   // 挟み込み・吸い付き（2026-12-02）
    this.drawGlamourBack(g, a, cx, cy, s, alpha, kick);   // チャームポイントを魅力的に：後光とハートの縁（2026-12-01）
    g.save();
    // 押し付けられた瞬間：画面のまわりが桃色に滲む
    if (kick > 0.2) {
      const grad = g.createRadialGradient(cx, cy, s * 0.3, cx, cy, s * 0.95);
      grad.addColorStop(0, 'rgba(255, 79, 163, 0)');
      grad.addColorStop(1, `rgba(255, 79, 163, ${(0.22 * Math.min(1, kick) * alpha).toFixed(3)})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
    }
    const ck = this.contactAt(a, kick);   // ガラスに押し当てる度合い（2026-12-02）
    g.globalAlpha = alpha;
    g.translate(cx, cy);
    g.rotate((m.rot ?? 0) + mp.rot);
    g.scale(m.sx * (1 + 0.08 * ck), m.sy * (1 - 0.045 * ck));   // ガラスに押し当てられて、横に潰れて広がる
    if (a.motion === 'grind') this.drawGrindTrail(g, a, s, alpha, kick);
    g.shadowColor = a.color;
    g.shadowBlur = (24 + 30 * Math.min(1, kick)) * (0.8 + 0.2 * P);
    if (a.motion === 'sandwich') this.drawSandwich(g, a, s, alpha, kick);
    else g.drawImage(a.canvas, -s / 2, -s / 2, s, s);
    g.shadowBlur = 0;
    if (a.motion !== 'sandwich') this.drawGlamourOn(g, a, s, alpha, kick);   // つやが流れ、部位がきらめく（2026-12-01）
    if (a.motion === 'suck') this.drawSuckPinch(g, a, s, alpha, kick);
    if (a.motion !== 'sandwich') this.drawContact(g, a, s, alpha, ck);   // 当たった所の照り・湿り
    // 押し付けた瞬間：白く光る
    if (kick > 0.05 && a.motion !== 'sandwich') {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = alpha * Math.min(0.14, (0.1 + 0.01 * P) * kick);   // 2026-11-28：白い光は控えめに（2026-12-02：押し当ての照りが増えたので、さらに控えめ）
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
    this.drawMotionFront(g, a, cx, cy, s, alpha);
    this.drawGlamourFront(g, a, cx, cy, s, alpha);   // 部位から漂う飾りと、名札（2026-12-01）
    // 2026-11-28：輪は細く、少なく（強い技でも、衝撃の波にしない）
    const rings = 1 + Math.min(2, Math.floor(P / 2));
    for (const b of a.beatAt) {
      const d = a.t - b;
      if (d < 0 || d > 0.6) continue;
      for (let k = 0; k < rings; k++) {
        const u = Math.min(1, (d - k * 0.06) / 0.5);
        if (u < 0) continue;
        g.save();
        g.globalAlpha = alpha * (1 - u) * (0.9 - 0.15 * k);
        g.strokeStyle = k % 2 ? '#ffd36b' : a.color;
        g.lineWidth = 3 * (1 - u) + 1;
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
