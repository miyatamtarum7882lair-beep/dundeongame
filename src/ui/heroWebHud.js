// File: src/ui/heroWebHud.js
// 勇者のスキルウェブを、レベルの宝石の横に大きく出す（2026-12-15）。
//   ウェブから、経験値の濃さの管へ、ガラスの管がのびている。濃さがたまるたびに、ウェブから管へ、桃色の雫が流れていく
//   （勇者の力が、濃さになって吸い出されていく）。ウェブのノードを吸われる・こぼれると、窓が桃色に脈打って描き直される
//   ウェブの絵は、開いた数が変わったときだけ描き直す（毎フレームは、作り置きの絵を貼るだけ）
import { drawWeb, layoutFor, nodeRadius } from './webDraw.js';
import { HERO_SEED, heroWebView, heroOpenCount, heroLapsDone } from '../battle/heroWeb.js';
import { branchCurve, branchPoint, drawGlassBranch, drawBranchFitting } from './hudBranch.js';

const RES = 2;   // 作り置きの絵の細かさ（画面の拡大に負けないように）
// ノードが抜き取られる時間（秒）：光って縮む → 口へ → 枝管 → 首（そのあと、管からぴゅっ）
const OUT_GLOW = 0.6;
const OUT_MOUTH = 0.45;
const OUT_BRANCH = 0.55;
const OUT_NECK = 0.2;
const OUT_END = OUT_GLOW + OUT_MOUTH + OUT_BRANCH + OUT_NECK;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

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
    this.outs = [];        // 抜き取られていくノード（loseNodes）
    this.tint = null;      // 書き換えられた：窓がその子の色に染まる { color, t }
    this.drainT = 0;       // ぴゅっぴゅで、窓が吸われて暗む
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

  /** ぴゅっぴゅした（2026-12-15）：ウェブの光がしぼり出され、枝管から濃さの管へ流れこむ（窓が一瞬、吸われて暗む） */
  drain(k = 0.5) {
    const n = 3 + Math.round(4 * Math.min(1, k));
    for (let i = 0; i < n; i++) this.beads.push({ t: -i * 0.06, v: 1.7 + Math.random() * 0.5, k: 0.9 + Math.random() * 0.4, node: true });
    if (this.beads.length > 40) this.beads.splice(0, this.beads.length - 40);
    this.drainT = Math.min(1, (this.drainT ?? 0) + 0.7);
  }

  /** ノードを失った（2026-12-15。前は右下の別の枠 ui/heroWebLossFx.js）：窓の中のそのノードが、ここから抜き取られる。
   *   absorb / taken：その子の色に光って縮み → 口へ → 枝管 → 濃さの管へ。届いたら onArrive（管からぴゅっと、その子のウェブへ）
   *   spill：しずくになって、窓の下へ垂れ落ちる ／ rewrite：窓が、その子の色に染まる */
  loseNodes({ ids = [], mode = 'absorb', color = '#ff4fa3', onArrive = null }) {
    if (!this.pos) return;
    if (mode === 'rewrite') { this.tint = { color, t: 0 }; this.loss = 1; return; }
    const L = layoutFor(HERO_SEED);
    const list = ids.filter((id) => L.byId[id]).slice(0, 6);
    list.forEach((id, i) => {
      const n = L.byId[id];
      this.outs.push({ nx: n.x, ny: n.y, kind: n.kind, t: -i * 0.3, mode, color, onArrive: i === 0 ? onArrive : null, arrived: false, n: list.length });
    });
    this.loss = 1;
  }

  /** ノードが抜き取られている途中（選択肢の画面は、これが終わってから） */
  lossBusy() {
    return this.outs.length > 0;
  }

  clearOuts() {
    this.outs = [];
    this.tint = null;
  }

  /** ウェブの絵の縮尺（作り置きの絵と同じ） */
  webScale(r) {
    const L = layoutFor(HERO_SEED);
    this.ext ??= Math.max(1, ...L.nodes.map((n) => Math.hypot(n.x, n.y) + nodeRadius(n.kind)));
    return (r * 0.95) / this.ext;
  }

  /** 抜き取られるノードの位置（窓の中 → 口 → 枝管 → 首） */
  outPos(o) {
    const { cx, cy, r, join } = this.pos;
    const sc = this.webScale(r);
    const home = { x: cx + o.nx * sc, y: cy + o.ny * sc };
    const t = o.t;
    if (o.mode === 'spill') {   // 垂れ落ちる
      const u = Math.max(0, t - OUT_GLOW);
      return { x: home.x, y: home.y + 40 * u + 160 * u * u, a: Math.max(0, 1 - u / 1.1) };
    }
    if (t < OUT_GLOW) return { ...home, a: 1 };
    const m = this.mouth();
    if (t < OUT_GLOW + OUT_MOUTH) {
      const u = ease((t - OUT_GLOW) / OUT_MOUTH);
      return { x: home.x + (m.x - home.x) * u, y: home.y + (m.y - home.y) * u, a: 1 };
    }
    const t2 = t - OUT_GLOW - OUT_MOUTH;
    if (t2 < OUT_BRANCH) return { ...branchPoint(this.path(), ease(t2 / OUT_BRANCH)), a: 1 };
    const u = Math.min(1, (t2 - OUT_BRANCH) / OUT_NECK);
    return { x: join.x, y: join.y - 16 * u, a: 1 - u };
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
    for (const o of this.outs) {
      o.t += dt;
      if (!o.arrived && o.mode !== 'spill' && o.t >= OUT_END) { o.arrived = true; o.onArrive?.(); }
    }
    this.outs = this.outs.filter((o) => o.t < (o.mode === 'spill' ? OUT_GLOW + 1.1 : OUT_END));
    if (this.tint) { this.tint.t += dt; if (this.tint.t > 2.2) this.tint = null; }
    this.drainT = Math.max(0, this.drainT - dt * 1.4);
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
      if (b.node) {   // しぼり出されたウェブの光：ノードの形（白い輪と、桃色の芯）
        g.strokeStyle = '#fff6fb';
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(q.x, q.y, s * 1.1, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = '#ff6fb8';
        g.beginPath();
        g.arc(q.x, q.y, s * 0.55, 0, Math.PI * 2);
        g.fill();
        continue;
      }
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
    // ぴゅっぴゅ：ウェブの光がしぼり出されて、窓が暗む
    if (this.drainT > 0.01) {
      g.fillStyle = `rgba(20, 4, 16, ${0.35 * this.drainT})`;
      g.beginPath();
      g.arc(cx, cy, r - 2, 0, Math.PI * 2);
      g.fill();
    }
    // 書き換えられた：その子の色に染まって、ゆっくり戻る
    if (this.tint) {
      const k = Math.max(0, 1 - this.tint.t / 2.2);
      g.save();
      g.globalAlpha *= 0.45 * k;
      g.fillStyle = this.tint.color;
      g.beginPath();
      g.arc(cx, cy, r - 2, 0, Math.PI * 2);
      g.fill();
      g.restore();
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
    this.drawOuts(g);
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

  /** 抜き取られていくノード：その子の色の輪が締まって、光の玉になって、口 → 枝管 → 濃さの管へ（spill は垂れ落ちる） */
  drawOuts(g) {
    if (!this.outs.length) return;
    const sc = this.webScale(this.pos.r);
    for (const o of this.outs) {
      if (o.t < 0) continue;
      const q = this.outPos(o);
      const nr = Math.max(3, nodeRadius(o.kind) * sc);
      g.save();
      g.globalAlpha *= q.a;
      if (o.t < OUT_GLOW) {   // その子の色の輪が、ノードを締めつけて、吸い出す
        const u = o.t / OUT_GLOW;
        g.strokeStyle = o.color;
        g.lineWidth = 2.5;
        g.shadowColor = o.color;
        g.shadowBlur = 10;
        g.beginPath();
        g.arc(q.x, q.y, nr + 12 * (1 - u), 0, Math.PI * 2);
        g.stroke();
      }
      const s = o.t < OUT_GLOW ? nr * (1 - 0.35 * (o.t / OUT_GLOW)) : nr * 0.65;
      g.shadowColor = o.mode === 'spill' ? '#ffffff' : o.color;
      g.shadowBlur = 12;
      g.fillStyle = o.mode === 'spill' ? '#fff4fa' : o.color;
      g.beginPath();
      if (o.mode === 'spill' && o.t > OUT_GLOW) g.ellipse(q.x, q.y, s * 0.8, s * 1.25, 0, 0, Math.PI * 2);
      else g.arc(q.x, q.y, s, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(q.x - s * 0.25, q.y - s * 0.25, s * 0.35, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
}
