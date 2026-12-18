// File: src/ui/tipScratchFx.js
// 先っぽカリカリ（2026-12-15。battle/girls/east/index.js・東洋の町の金ビキニのギャル）の見た目：
//   経験値の濃さの管の「先っぽ」（いちばん上）を、長い色つきのネイルの指先で、カリカリ、カリカリ……と n 回引っかく。
//   ・指は右上から管の先へのび、ネイルが先っぽのふちを左右に 2 往復ずつ引っかく（白い引っかき跡が、少しのあいだ残る）
//   ・引っかくたびに、管の白いとろみが先っぽへ寄って、ぷるっと震える（先っぽが白く光ってふくらむ）。「カリッ♡」
//   ・もみもみが重なっているほど（stacks）、引っかき跡がピンクに濃くなる
//   画面は揺らさない・点滅させない。間合いは combat 側の濃さの上がり（0.15 + 0.42 × i 秒）に合わせる
//   2026-12-18（2）：手は、もみほぐしの「卵を持つ」手と同じ大きさ（r：オーブの半径から）。手は止めたまま、指先の関節から先だけが振れる（drawHand）。
//     絵（public/assets/fx/scratch_hand.png：指先の関節より手前・scratch_tip.png：指先とネイル）があれば、それで描く。依頼文は docs/fx/knead-and-extra-prompts.md
import { drawOnoma } from './onoma.js';
import { fxImg } from './fxImages.js';
fxImg('scratch_hand'); fxImg('scratch_tip');   // 先に読みこむ
const SKIN = '#ffdccd';
const SKIN_SH = '#f0b8a8';
const SKIN_HI = '#fff3ec';
const LINE = 'rgba(196, 110, 110, 0.5)';

export class TipScratchFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.t = -1;
    this.n = 0;
    this.color = '#ffc23a';
    this.stacks = 0;
    this.marks = [];   // { x0, x1, y, t }
    this.words = [];
  }

  active() {
    return this.t >= 0 || this.marks.length > 0;
  }

  clear() {
    this.t = -1;
    this.marks = [];
    this.words = [];
  }

  /** combat の 'tipScratch'：{ n, color, stacks } */
  start({ n = 3, color = null, stacks = 0 }) {
    this.t = 0;
    this.n = n;
    this.stacks = stacks;
    if (color) this.color = color;
    this.done = new Set();
  }

  /** いま何回目の引っかきの、どの位置か：{ i, p（0〜1）} か null */
  phase() {
    if (this.t < 0.15) return null;
    const u = (this.t - 0.15) / 0.42;
    const i = Math.floor(u);
    if (i >= this.n) return null;
    return { i, p: u - i };
  }

  update(dt) {
    for (const m of this.marks) m.t += dt;
    this.marks = this.marks.filter((m) => m.t < 1.6);
    for (const w of this.words) w.t += dt;
    this.words = this.words.filter((w) => w.t < 1.0);
    if (this.t < 0) return;
    this.t += dt;
    if (this.t > 0.15 + 0.42 * this.n + 0.5) this.t = -1;
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: { x: number, y: number, w: number, h: number }, r?: number }} o  r：レベルのオーブの半径（手の大きさを、もみほぐしの手にそろえる）
   */
  draw(g, { tube, r = 68 }) {
    if (!tube || !this.active()) return;
    const cx = tube.x + tube.w / 2;
    const top = tube.y + 6;
    // 引っかき跡（先っぽのふち）
    for (const m of this.marks) {
      g.save();
      g.globalAlpha *= Math.max(0, 1 - m.t / 1.6);
      g.strokeStyle = this.stacks > 0 ? '#ff6fb5' : '#ffffff';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(m.x0, m.y);
      g.quadraticCurveTo((m.x0 + m.x1) / 2, m.y + 3, m.x1, m.y - 1);
      g.stroke();
      g.restore();
    }
    const ph = this.t >= 0 ? this.phase() : null;
    // 管の先っぽへ寄る、白いとろみ（引っかくたび、ぷるっ）
    if (this.t >= 0) {
      const pulse = ph ? Math.sin(ph.p * Math.PI) : 0;
      const k = Math.min(1, this.t / 0.2) * (ph ? 1 : Math.max(0, 1 - (this.t - (0.15 + 0.42 * this.n)) / 0.5));
      const gl = g.createRadialGradient(cx, top + 4, 1, cx, top + 8, tube.w * (0.7 + 0.25 * pulse));
      gl.addColorStop(0, `rgba(255, 252, 245, ${(0.6 + 0.3 * pulse) * k})`);
      gl.addColorStop(1, 'rgba(255, 252, 245, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.ellipse(cx, top + 6, tube.w * (0.55 + 0.1 * pulse), 14 + 6 * pulse, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (this.t < 0) return;
    // 手（2026-12-18（2）：もみほぐしの手と同じ大きさ。手は止めたまま、指先だけを動かす）
    //   人さし指を右上からのばし、指先の関節から先（指先とネイル）だけが、左右に くいくい振れて、先っぽのふちを引っかく
    const K = (r ?? 68) / 68;
    const inK = Math.min(1, this.t / 0.15);
    const outK = Math.max(0, Math.min(1, (this.t - (0.15 + 0.42 * this.n)) / 0.35));
    const flick = ph ? Math.sin(ph.p * Math.PI * 4) : 0;   // 2 往復
    const phi = 0.24 * flick;                              // 指先の振れ（関節から先だけ）
    const A = -0.78;                                       // 指の向き（先 → 根もと）：右上へ
    const JX = (fxImg('scratch_hand') && fxImg('scratch_tip') ? (248 * 14) / 55 : 30) * K;   // 指先の関節（ネイルの先から。絵があれば、指先の絵の長さ）
    // ネイルの先（引っかく所）を、管の先っぽのふちに合わせる。関節は動かさない
    const tipX = cx;
    const tipY = top + 2;
    const jx = tipX + Math.cos(A) * JX;
    const jy = tipY + Math.sin(A) * JX;
    const nailX = jx - Math.cos(A + phi) * JX;   // 振れたあとの、ネイルの先
    const nailY = jy - Math.sin(A + phi) * JX;
    if (ph) {
      const key = `${ph.i}`;
      if (ph.p > 0.1 && !this.done.has(key)) {
        this.done.add(key);
        this.words.push({ x: cx + tube.w / 2 + 8, y: top - 6, t: 0, text: ph.i === this.n - 1 ? 'カリカリッ♡' : 'カリッ♡' });
      }
      if (Math.random() < 0.5) this.marks.push({ x0: nailX - 5, x1: nailX + 5, y: top + 2 + Math.random() * 6, t: 0 });
    }
    const off = (1 - inK + outK) * 60 * K;
    g.save();
    g.globalAlpha *= Math.min(inK, 1 - outK);
    g.translate(jx + off * 0.7, jy - off * 0.7);
    g.rotate(A);   // ここから：+x が根もと（右上）、原点が指先の関節
    drawHand(g, K, phi, this.color);
    g.restore();
    // 言葉
    g.save();
    g.font = `900 13px ${this.font}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const w of this.words) {
      drawOnoma(g, w.text, w.x, w.y - w.t * 14, { size: 19, align: 'left', alpha: Math.max(0, Math.min(1, (1 - w.t) / 0.35)), scale: w.t < 0.1 ? 0.7 + 3 * w.t : 1 });
    }
    g.restore();
  }
}

/**
 * 手（原点：人さし指の、指先の関節。+x が根もと）。phi：指先の振れ。K：大きさ
 *   絵があれば：scratch_hand.png（人さし指は左向き。指先の関節で切れた所が絵の左はし。指の中心線が画像の上下のまんなか）と
 *   scratch_tip.png（指先とネイル。関節で切れた所が絵の右はし・ネイルの先が左はし。指の中心線が画像の上下のまんなか）
 */
function drawHand(g, K, phi, color) {
  const H = fxImg('scratch_hand');
  const T = fxImg('scratch_tip');
  if (H && T) {
    // 2 枚は同じ縮尺（指の太さをそろえる）。手の絵：人さし指の切れ目が x = 0・指の中心線 y = 187。指先の絵：切れ目が右はし・中心線 y = 65。指の太さは どちらも約 55px
    const s = (14 * K) / 55;
    g.drawImage(H.im, 0, -187 * s, H.w * s, H.h * s);
    g.save();
    g.rotate(phi);
    g.drawImage(T.im, -(T.w - 8) * s, -65 * s, T.w * s, T.h * s);   // 切れ目を 8px 重ねて、つなぎ目を隠す
    g.restore();
    return;
  }
  const k = K;
  const skin = (y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, SKIN_SH); gr.addColorStop(0.45, SKIN_HI); gr.addColorStop(1, SKIN_SH); return gr; };
  g.lineWidth = 1;
  g.strokeStyle = LINE;
  // 手首のレースのそで口（右上の奥）
  g.fillStyle = '#ffe3f0';
  for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(150 * k + (i % 2) * 5 * k, (-26 + i * 10) * k, 9 * k, 0, Math.PI * 2); g.fill(); }
  // 手の甲（ふっくら。指の根もとから手首へ）
  g.fillStyle = skin(-28 * k, 34 * k);
  g.beginPath();
  g.moveTo(58 * k, -9 * k);
  g.bezierCurveTo(80 * k, -26 * k, 128 * k, -30 * k, 148 * k, -18 * k);
  g.bezierCurveTo(158 * k, 0, 156 * k, 24 * k, 140 * k, 34 * k);
  g.bezierCurveTo(112 * k, 40 * k, 80 * k, 30 * k, 60 * k, 12 * k);
  g.closePath();
  g.fill();
  g.stroke();
  // にぎった 3 本の指（中指・薬指・小指：手の下がわに丸めて。ネイルが少し見える）
  for (let i = 0; i < 3; i++) {
    const fx = (70 + i * 17) * k;
    const fy = (20 + i * 5) * k;
    g.fillStyle = skin(fy - 10 * k, fy + 12 * k);
    g.beginPath();
    g.ellipse(fx, fy, 13 * k, 10.5 * k, 0.35, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(fx - 6 * k, fy + 6 * k, 4 * k, 3 * k, 0.6, 0, Math.PI * 2);
    g.fill();
  }
  // 親指（人さし指の上に、そっと添える）
  g.fillStyle = skin(-24 * k, -4 * k);
  g.beginPath();
  g.ellipse(86 * k, -17 * k, 22 * k, 8.5 * k, 0.12, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(67 * k, -18 * k, 6 * k, 4.6 * k, 0.1, 0, Math.PI * 2);
  g.fill();
  // 人さし指の、根もと側と中ほど（止まっている）
  g.fillStyle = skin(-8 * k, 8 * k);
  g.beginPath();
  g.roundRect(-2 * k, -7.5 * k, 66 * k, 15 * k, 7.5 * k);
  g.fill();
  g.stroke();
  g.strokeStyle = 'rgba(196, 110, 110, 0.35)';   // 関節のしわ
  g.beginPath(); g.moveTo(2 * k, -5 * k); g.quadraticCurveTo(4 * k, 0, 2 * k, 5 * k); g.stroke();
  g.beginPath(); g.moveTo(30 * k, -6 * k); g.quadraticCurveTo(32 * k, 0, 30 * k, 6 * k); g.stroke();
  // 指先（関節から先）とネイル：ここだけが振れる
  g.save();
  g.rotate(phi);
  g.strokeStyle = LINE;
  g.fillStyle = skin(-7 * k, 7 * k);
  g.beginPath();
  g.roundRect(-30 * k, -7 * k, 34 * k, 14 * k, 7 * k);
  g.fill();
  g.stroke();
  // 指の腹の、ぷにっとしたふくらみ
  g.fillStyle = 'rgba(255, 190, 200, 0.5)';
  g.beginPath();
  g.ellipse(-18 * k, 4 * k, 9 * k, 3 * k, 0, 0, Math.PI * 2);
  g.fill();
  // 長いネイル（色つき・つや）：指先の上がわ（甲の側）から、先へのびる
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-12 * k, -6.5 * k);
  g.lineTo(-38 * k, -2.5 * k);
  g.quadraticCurveTo(-43 * k, 0, -38 * k, 1.6 * k);
  g.lineTo(-12 * k, 2.5 * k);
  g.quadraticCurveTo(-8 * k, -2 * k, -12 * k, -6.5 * k);
  g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.75)';
  g.fillRect(-32 * k, -3.2 * k, 14 * k, 1.4 * k);
  g.fillStyle = '#ff6fa8';
  heart(g, -20 * k, -1.5 * k, 3.2 * k);
  g.restore();
}

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.fill();
}
