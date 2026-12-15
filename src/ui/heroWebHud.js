// File: src/ui/heroWebHud.js
// 勇者のスキルウェブを、レベルの宝石の横に大きく出す（2026-12-15）。
//   ウェブから、経験値の濃さの管へ、ガラスの管がのびている。濃さがたまるたびに、ウェブから管へ、桃色の雫が流れていく
//   （勇者の力が、濃さになって吸い出されていく）。ウェブのノードを吸われる・こぼれると、窓が桃色に脈打って描き直される
//   ウェブの絵は、開いた数が変わったときだけ描き直す（毎フレームは、作り置きの絵を貼るだけ）
import { drawWeb, layoutFor, nodeRadius } from './webDraw.js';
import { HERO_SEED, heroWebView, heroOpenCount, heroLapsDone } from '../battle/heroWeb.js';
import { branchCurve, branchPoint, drawGlassBranch, drawBranchFitting } from './hudBranch.js';

const RES = 2;   // 作り置きの絵の細かさ（画面の拡大に負けないように）

export class HeroWebHud {
  /** @param {{ getP: () => object, font?: string }} o */
  constructor({ getP, font = 'sans-serif' }) {
    this.getP = getP;
    this.font = font;
    this.pos = null;       // { cx, cy, r, mouthA, join: {x, y} }（2026-12-15：左のレベルの宝石と左右対称。join：濃さの管の底の継ぎ目）
    this.cache = null;
    this.cacheR = 0;
    this.sig = '';
    this.checkT = 0;
    this.count = 0;
    this.total = layoutFor(HERO_SEED).nodes.length;
    this.beads = [];       // 管を流れる雫 { t: 0〜1（ウェブ → 管）, v, k }
    this.trickle = 0;      // ふだんの、ゆっくりした流れ
    this.flash = 0;        // ノードが開いた
    this.loss = 0;         // ノードを吸われた
    this.feed = 0;         // 濃さがたまった瞬間の光
    this.alpha = 1;        // 窓の下に女の子がいるときは、薄く（setFade）
    this.frame = null;     // 前のフレームの HUD の拡大（main.js）
    this.squash = null;    // もみほぐされて、窓がむにゅっとつぶれる { sx, sy }（ui/kneadFx.js）
  }

  /** 窓の濃さを、ゆっくり target へ（下にいる子を隠さない） */
  setFade(target, dt) {
    const k = Math.min(1, dt * 6);
    this.alpha += (target - this.alpha) * k;
  }

  /** 置き場所（cx・cy・r：ウェブの窓、mouthA：口の向き、join：濃さの管の底の継ぎ目） */
  place(pos) {
    this.pos = pos;
  }

  /** 濃さがたまった：ウェブから管へ、雫を流す */
  onFeed(gain) {
    if (!(gain > 0)) return;
    const n = Math.min(6, 1 + Math.floor(gain / 4));
    for (let i = 0; i < n; i++) this.beads.push({ t: -i * 0.09, v: 0.9 + Math.random() * 0.3, k: 0.7 + Math.random() * 0.5 });
    if (this.beads.length > 30) this.beads.splice(0, this.beads.length - 30);
    this.feed = Math.min(1, this.feed + 0.6);
  }

  update(dt) {
    this.checkT -= dt;
    if (this.checkT <= 0) {
      this.checkT = 0.5;
      const p = this.getP();
      if (p) {
        const n = heroOpenCount(p);
        const sig = `${n}:${heroLapsDone(p)}`;
        if (sig !== this.sig) {
          if (this.sig) {
            if (n < this.count) this.loss = 1;
            else this.flash = 1;
          }
          this.sig = sig;
          this.count = n;
          this.cache = null;
        }
      }
    }
    // ふだんも、ゆっくり少しずつ流れている
    this.trickle -= dt;
    if (this.trickle <= 0) {
      this.trickle = 1.6 + Math.random() * 0.8;
      this.beads.push({ t: 0, v: 0.45, k: 0.45 });
    }
    for (const b of this.beads) b.t += dt * b.v;
    this.beads = this.beads.filter((b) => b.t < 1);
    this.flash = Math.max(0, this.flash - dt * 0.8);
    this.loss = Math.max(0, this.loss - dt * 0.6);
    this.feed = Math.max(0, this.feed - dt * 1.5);
  }

  /** 作り置きのウェブの絵 */
  webImage(r) {
    if (this.cache && this.cacheR === r) return this.cache;
    if (typeof document === 'undefined') return null;
    const p = this.getP();
    if (!p) return null;
    const size = Math.ceil(r * 2 * RES);
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const c = cv.getContext('2d');
    if (!c) return null;
    const L = layoutFor(HERO_SEED);
    const ext = Math.max(1, ...L.nodes.map((n) => Math.hypot(n.x, n.y) + nodeRadius(n.kind)));   // いちばん外のノードまで
    const scale = ((r * 0.95) / ext) * RES;
    try {
      drawWeb(c, heroWebView(p), { x: size / 2, y: size / 2, scale, seed: HERO_SEED, time: 0 });
    } catch (error) {
      console.error('勇者のウェブを描けませんでした', error);
    }
    this.cache = cv;
    this.cacheR = r;
    return cv;
  }

  /** 口（窓のふちの金具。左のレベルの宝石の口と、鏡写し） */
  mouth() {
    const { cx, cy, r, mouthA } = this.pos;
    return { x: cx + Math.cos(mouthA) * (r + 2), y: cy + Math.sin(mouthA) * (r + 2) };
  }

  /** 管の道すじ（ウェブの口 → 濃さの管の底の継ぎ目）。左の枝と同じ形（ui/hudBranch.js） */
  path() {
    return branchCurve(this.mouth(), this.pos.join);
  }

  draw(g, time = 0) {
    if (!this.pos) return;
    const { cx, cy, r } = this.pos;
    g.save();
    g.globalAlpha *= this.alpha;
    const P = this.path();
    const at = (t) => branchPoint(P, t);
    g.save();
    // ---- 管（ガラス。左のレベルの枝と同じ）----
    drawGlassBranch(g, P, this.feed);
    // 雫：ウェブから管へ
    for (const b of this.beads) {
      if (b.t < 0) continue;
      const q = at(b.t);
      const s = 2.2 + 2.4 * b.k;
      g.shadowColor = '#ff4fa3';
      g.shadowBlur = 8;
      g.fillStyle = b.k > 0.6 ? '#ffd0e8' : 'rgba(255, 170, 215, 0.85)';
      g.beginPath();
      g.ellipse(q.x, q.y, s, s * 0.8, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.shadowBlur = 0;

    // ---- ウェブの窓 ----（もみほぐされているときは、むにゅっとつぶれる）
    g.save();
    const sq = this.squash;
    if (sq && (sq.sx !== 1 || sq.sy !== 1)) { g.translate(cx, cy); g.scale(sq.sx, sq.sy); g.translate(-cx, -cy); }
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);
    const bg = g.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    bg.addColorStop(0, 'rgba(46, 14, 40, 0.92)');
    bg.addColorStop(1, 'rgba(14, 6, 16, 0.9)');
    g.fillStyle = bg;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    const img = this.webImage(r);
    if (img) {
      g.save();
      g.beginPath();
      g.arc(cx, cy, r - 2, 0, Math.PI * 2);
      g.clip();
      g.drawImage(img, cx - r, cy - r, r * 2, r * 2);
      g.restore();
    }
    // 吸われた・開いた：窓が脈打つ
    if (this.loss > 0 || this.flash > 0) {
      const lossy = this.loss >= this.flash;
      const k = lossy ? this.loss : this.flash;
      const gr = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
      gr.addColorStop(0, lossy ? `rgba(255, 60, 150, ${0.3 * k})` : `rgba(255, 220, 120, ${0.25 * k})`);
      gr.addColorStop(1, 'rgba(255, 79, 163, 0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
    }
    // ふち：桃色の縁（濃さがたまると、明るく）
    g.lineWidth = 3;
    g.strokeStyle = `rgba(255, 120, 190, ${0.55 + 0.2 * pulse + 0.25 * Math.max(this.feed, this.loss)})`;
    g.shadowColor = '#ff4fa3';
    g.shadowBlur = 10 + 10 * Math.max(this.feed, this.loss);
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
    g.shadowBlur = 0;
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(255, 230, 245, 0.25)';
    g.beginPath();
    g.arc(cx, cy, r - 5, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    // 口の金具（左のレベルの宝石の口と、鏡写し）
    const m = this.mouth();
    drawBranchFitting(g, m.x, m.y, this.pos.mouthA, this.feed);
    // 名前と、開いた数（窓の下。左の EXP の札と同じ高さ）
    const label = `ウェブ ${this.count} / ${this.total}`;   // 2026-12-15：レベルの札と並ぶので短く
    g.font = `bold 12px ${this.font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = g.measureText(label).width + 20;
    g.fillStyle = 'rgba(28, 6, 21, 0.9)';
    g.beginPath();
    const ly = cy + r + 12;
    g.roundRect(cx - w / 2, ly - 9, w, 18, 9);
    g.fill();
    g.strokeStyle = 'rgba(255, 179, 217, 0.6)';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = this.loss > 0.05 ? '#ff6fb8' : '#ffd6ec';
    g.fillText(label, cx, ly + 1);
    g.restore();
    g.restore();
  }
}
