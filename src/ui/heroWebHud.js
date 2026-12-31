// File: src/ui/heroWebHud.js
// 勇者のスキルウェブを、レベルの宝石の横に大きく出す（2026-12-15）。
//   ウェブから、経験値の濃さの管へ、ガラスの管がのびている。濃さがたまるたびに、ウェブから管へ、桃色の雫が流れていく
//   （勇者の力が、濃さになって吸い出されていく）。ウェブのノードを吸われる・こぼれると、窓が桃色に脈打って描き直される
//   ウェブの絵は、開いた数が変わったときだけ描き直す（毎フレームは、作り置きの絵を貼るだけ）
import { drawWeb, nodeRadius } from './webDraw.js';
import { layoutFor, heroLayout } from '../data/webLayout.js';
import { B } from '../data/balance.js';
import { HERO_RINGS, heroRing } from '../data/heroNodes.js';
import { HERO_SEED, heroWebView, heroOwnedIds, heroStars, heroNodeColor } from '../battle/heroWeb.js';
import { branchCurve, branchPoint, drawGlassBranch, drawBranchFitting } from './hudBranch.js';
import { drawMeltNode } from './meltNode.js';
import { drawOnoma } from './onoma.js';
import { onGpuReset } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { easeInOut } from '../core/util.js';
import { heroNodePick } from '../battle/spill/common.js';

const RES = 2;   // 作り置きの絵の細かさ（画面の拡大に負けないように）
// ノードが抜き取られる時間（秒）：光って縮む → 口へ → 枝管 → 首（そのあと、管からぴゅっ）
const OUT_GLOW = 0.6;
const OUT_MOUTH = 0.45;
const OUT_BRANCH = 0.55;
const OUT_NECK = 0.2;
const OUT_END = OUT_GLOW + OUT_MOUTH + OUT_BRANCH + OUT_NECK;
// 濃さに溶けこむノード（2026-12-16。meltNodes）：窓の中でとろけ → 口へ → 枝管 → 首（そのあと、管の中に溶けたノードとして漂う）
const MELT_SOFT = 1.2;
const MELT_MOUTH = 0.6;
const MELT_BRANCH = 0.9;
const MELT_NECK = 0.35;
const MELT_END = MELT_SOFT + MELT_MOUTH + MELT_BRANCH + MELT_NECK;
const MELT_STAIN = 2.6;   // 窓の中に残る、とけた跡

export class HeroWebHud {
  constructor({ getP, getRun = null, font = 'sans-serif' }) {
    this.getP = getP;
    this.getRun = getRun;
    onGpuReset(() => { this.cache = null; });   // 2026-12-18：作り置きのウェブの絵を、作り直す
    this.lost = 0;         // 失っているノードの数
    this.lostRatio = 0;
    this.font = font;
    this.pos = null;       // { cx, cy, r, mouthA, join: {x, y} }（2026-12-15：左のレベルの宝石と左右対称。join：濃さの管の底の継ぎ目）
    this.cache = null;
    this.cacheR = 0;
    this.sig = '';
    this.checkT = 0;
    this.count = 0;
    this.total = layoutFor(HERO_SEED).nodes.length - 1;
    this.beads = [];       // 管を流れる雫 { t: 0〜1（ウェブ → 管）, v, k }
    this.trickle = 0;      // ふだんの、ゆっくりした流れ
    this.flash = 0;        // ノードが開いた
    this.loss = 0;         // ノードを吸われた
    this.feed = 0;         // 濃さがたまった瞬間の光
    this.alpha = 1;        // 窓の下に女の子がいるときは、薄く（setFade）
    this.frame = null;     // 前のフレームの HUD の拡大（src/app）
    this.squash = null;    // もみほぐされて、窓がむにゅっとつぶれる { sx, sy, dx?, dy? }（ui/kneadFx.js。2026-12-18：おたま肥大のふくらみ・押し合いも。名札は動かさない）
    this.outs = [];        // 抜き取られていくノード（loseNodes）
    this.tint = null;      // 書き換えられた：窓がその子の色に染まる { color, t }
    this.drainT = 0;       // ぴゅっぴゅで、窓が吸われて暗む
    this.melts = [];       // 濃さに溶けこんでいくノード（meltNodes）
  }

  /**
   * 勇者のウェブのノードが、経験値の濃さに溶けこむ（2026-12-16。balance.expDensity.webMix）：
   *   窓の中のノードが、とろりと溶けて垂れ → 口から枝管を通って → 濃さの管の底へ。届いたら onArrive（管の中に、溶けたノードが漂いはじめる）
   */
  meltNodes(n = 1, onArrive = null) {
    if (!this.pos || n <= 0) { for (let i = 0; i < n; i++) onArrive?.(); return; }
    const p = this.getP?.(), run = this.getRun?.();
    const L = heroLayout(heroStars(run).map((id) => ({ id })));
    for (let i = 0; i < Math.min(6, n); i++) {
      const id = heroNodePick(p, run);
      if (!id) { onArrive?.(); continue; }
      const nd = L.byId[id] ?? L.nodes[0];
      this.melts.push({ nx: nd.x, ny: nd.y, kind: nd.kind, color: heroNodeColor(nd.id), t: -i * 0.45, seed: Math.floor(Math.random() * 97), onArrive, arrived: false, said: i > 0, last: null });
    }
    for (let i = 6; i < n; i++) onArrive?.();
  }

  meltBusy() {
    return this.melts.length > 0;
  }

  /** 溶けていくノードの位置（窓の中 → 口 → 枝管 → 首） */
  meltPos(o) {
    const { cx, cy, r, join } = this.pos;
    const sc = this.webScale(r);
    const home = { x: cx + o.nx * sc, y: cy + o.ny * sc };
    const t = o.t;
    if (t < MELT_SOFT) return { x: home.x, y: home.y + 3 * (t / MELT_SOFT), a: 1, home };
    const m = this.mouth();
    const h1 = { x: home.x, y: home.y + 3 };
    if (t < MELT_SOFT + MELT_MOUTH) {
      const u = easeInOut((t - MELT_SOFT) / MELT_MOUTH);
      return { x: h1.x + (m.x - h1.x) * u, y: h1.y + (m.y - h1.y) * u, a: 1, home };
    }
    const t2 = t - MELT_SOFT - MELT_MOUTH;
    if (t2 < MELT_BRANCH) return { ...branchPoint(this.path(), easeInOut(t2 / MELT_BRANCH)), a: 1, home };
    const u = Math.min(1, (t2 - MELT_BRANCH) / MELT_NECK);
    return { x: join.x, y: join.y - 18 * u, a: 1 - 0.7 * u, home };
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

  /** ノードを失った（2026-12-15。前は右下の別の枠）：窓の中のそのノードが、ここから抜き取られる。
   *   absorb / taken：その子の色に光って縮み → 口へ → 枝管 → 濃さの管へ。届いたら onArrive（管からぴゅっと、その子のウェブへ）
   *   spill：しずくになって、窓の下へ垂れ落ちる ／ rewrite：窓が、その子の色に染まる */
  regain(ids, base) {
    this.checkT = 0;
    this.cache = null;
    this.relight = base ? { ids, age: 0, ring: 0 } : null;
  }

  loseNodes({ ids = [], before, mode = 'absorb', color = '#ff4fa3', onArrive = null }) {
    this.checkT = 0;
    this.relight = null;
    if (!this.pos) return;
    if (mode === 'rewrite') { this.tint = { color, t: 0 }; this.loss = 1; return; }
    const L = heroLayout(before?.stars);
    const list = ids.filter((id) => L.byId[id]).slice(0, 6);
    list.forEach((id, i) => {
      const n = L.byId[id];
      this.outs.push({ nx: n.x, ny: n.y, kind: n.kind, nodeColor: heroNodeColor(id), t: -i * 0.3, mode, color, onArrive: i === 0 ? onArrive : null, arrived: false, n: list.length });
    });
    this.loss = 1;
  }

  /** ノードが抜き取られている途中（選択肢の画面は、これが終わってから） */
  lossBusy() {
    return this.outs.length > 0;
  }

  clearOuts() {
    this.relight = null;
    this.outs = [];
    this.tint = null;
  }

  /** ウェブの絵の縮尺（作り置きの絵と同じ） */
  webScale(r) {
    return (r * 0.95) / (layoutFor(HERO_SEED).radius - 10);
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
      const u = easeInOut((t - OUT_GLOW) / OUT_MOUTH);
      return { x: home.x + (m.x - home.x) * u, y: home.y + (m.y - home.y) * u, a: 1 };
    }
    const t2 = t - OUT_GLOW - OUT_MOUTH;
    if (t2 < OUT_BRANCH) return { ...branchPoint(this.path(), easeInOut(t2 / OUT_BRANCH)), a: 1 };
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
    const fx = this.relight;
    if (fx) {
      fx.age += dt;
      const ring = Math.floor(fx.age * HERO_RINGS.length / B.heroWebFx.revealSec);
      if (ring !== fx.ring) this.cache = null;
      fx.ring = ring;
      if (ring >= HERO_RINGS.length - 1) this.relight = null;
    }
    this.checkT -= dt;
    if (this.checkT <= 0) {
      this.checkT = 0.5;
      const p = this.getP();
      if (p) {
        const ids = heroOwnedIds(p);
        const n = ids.length;
        this.lost = this.total - n;
        this.lostRatio = this.lost / this.total;
        const sig = ids.join(',') + '/' + heroStars(this.getRun?.()).join(',');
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
    for (const o of this.melts) {
      o.t += dt;
      if (!o.arrived && o.t >= MELT_END) { o.arrived = true; o.onArrive?.(o.color); }
    }
    this.melts = this.melts.filter((o) => o.t < MELT_END + MELT_STAIN);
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
    const view = heroWebView(p, { run: this.getRun?.() });
    if (this.relight) for (const id of this.relight.ids) {
      if (heroRing(id) > this.relight.ring && view.items[id]) Object.assign(view.items[id], { got: false, lost: true });
    }
    const scale = this.webScale(r) * RES;
    try {
      drawWeb(c, view, { x: size / 2, y: size / 2, scale, seed: HERO_SEED, time: 0 });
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
    const q = this.squash;   // 2026-12-18：ふくらんだ・つぶれた窓の、ふちの口
    return { x: cx + (q?.dx ?? 0) + Math.cos(mouthA) * (r * (q?.sx ?? 1) + 2), y: cy + (q?.dy ?? 0) + Math.sin(mouthA) * (r * (q?.sy ?? 1) + 2) };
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
    if (sq && (sq.sx !== 1 || sq.sy !== 1 || sq.dx || sq.dy)) { g.translate(cx + (sq.dx ?? 0), cy + (sq.dy ?? 0)); g.scale(sq.sx, sq.sy); g.translate(-cx, -cy); }   // 2026-12-18：dx・dy（おたま肥大の押し合い・こすれ）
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
    // ふち（2026-12-16）：勇者の金の額縁。吸われるほど、くすんで桃色に侵され、ひびが入る。濃さがたまる・吸われると、桃色に光る
    const cor = Math.min(1, this.lostRatio * 1.8);
    const gA = [255, 207, 90];
    const gB = [150, 100, 120];
    const gc = gA.map((v, i) => Math.round(v + (gB[i] - v) * cor * 0.8));
    const fg = g.createLinearGradient(cx, cy - r, cx, cy + r);
    fg.addColorStop(0, `rgb(${Math.min(255, gc[0] + 40)}, ${Math.min(255, gc[1] + 45)}, ${Math.min(255, gc[2] + 70)})`);
    fg.addColorStop(0.5, `rgb(${gc[0]}, ${gc[1]}, ${gc[2]})`);
    fg.addColorStop(1, `rgb(${Math.round(gc[0] * 0.5)}, ${Math.round(gc[1] * 0.4)}, ${Math.round(gc[2] * 0.35)})`);
    const hot = Math.max(this.feed, this.loss);
    g.lineWidth = 4.5;
    g.strokeStyle = fg;
    g.shadowColor = hot > 0.05 ? '#ff4fa3' : `rgb(${gc[0]}, ${gc[1]}, ${gc[2]})`;
    g.shadowBlur = 6 + 12 * hot + 3 * pulse;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
    g.shadowBlur = 0;
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(40, 20, 4, 0.8)';
    g.beginPath();
    g.arc(cx, cy, r - 3, 0, Math.PI * 2);
    g.stroke();
    // 鋲
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
      g.fillStyle = k % 3 === 0 ? 'rgba(255, 244, 207, 0.95)' : 'rgba(60, 34, 8, 0.9)';
      g.beginPath();
      g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, k % 3 === 0 ? 2.2 : 1.2, 0, Math.PI * 2);
      g.fill();
    }
    if (hot > 0.05) {
      g.lineWidth = 2;
      g.strokeStyle = `rgba(255, 120, 190, ${0.7 * hot})`;
      g.beginPath();
      g.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
      g.stroke();
    }
    // 吸われた：額縁のひび（吸われた割合ほど多く）
    if (cor > 0.02) {
      g.strokeStyle = `rgba(255, 79, 163, ${0.5 + 0.4 * cor})`;
      g.lineWidth = 1.2;
      const nCr = Math.round(2 + 8 * cor);
      for (let k = 0; k < nCr; k++) {
        const a = ((k * 137.5) % 360) * (Math.PI / 180);
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2));
        g.lineTo(cx + Math.cos(a + 0.05) * (r - 4), cy + Math.sin(a + 0.05) * (r - 4));
        g.lineTo(cx + Math.cos(a - 0.03) * (r - 9), cy + Math.sin(a - 0.03) * (r - 9));
        g.stroke();
      }
    }
    g.restore();
    this.drawOuts(g);
    this.drawMelts(g, time);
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
    g.strokeStyle = 'rgba(255, 207, 90, 0.6)';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = this.loss > 0.05 ? '#ff6fb8' : '#ffe7a8';
    g.fillText(label, cx, ly + 1);
    if (this.lost > 0) {   // 失っている数：窓の右上の、桃色の札（ログに重ねない）
      const t = `−${this.lost}`;
      g.font = `bold 11px ${this.font}`;
      const bw = g.measureText(t).width + 12;
      const bx = cx + r * 0.74;
      const by = cy - r * 0.8;
      g.fillStyle = 'rgba(60, 6, 34, 0.95)';
      g.beginPath();
      g.roundRect(bx - bw / 2, by - 8, bw, 16, 8);
      g.fill();
      g.strokeStyle = '#ff6fb8';
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = '#ff9fd0';
      g.fillText(t, bx, by + 1);
    }
    g.restore();
    g.restore();
  }

  /** 濃さに溶けこんでいくノード：窓の中でとろけて垂れ、口から枝管を通って、濃さの管へ。窓には、とけた跡がしばらく残る */
  drawMelts(g, time = 0) {
    if (!this.melts.length || !this.pos) return;
    const sc = this.webScale(this.pos.r);
    for (const o of this.melts) {
      if (o.t < 0) continue;
      const q = this.meltPos(o);
      const out = Math.min(1, Math.max(0, (o.t - MELT_SOFT) / 0.3));   // 窓を出たら、見えるように大きく
      const nr = Math.max(4.5, nodeRadius(o.kind) * sc * 1.4) * (1 + 0.5 * out);
      // 窓に残る、とけた跡（ゆっくり消える）
      if (o.t > MELT_SOFT * 0.5) {
        const st = Math.min(1, (o.t - MELT_SOFT * 0.5) / 0.4) * Math.max(0, 1 - Math.max(0, o.t - MELT_SOFT) / (MELT_END - MELT_SOFT + MELT_STAIN));
        if (st > 0.01) {
          g.save();
          g.globalAlpha *= 0.45 * st;
          g.fillStyle = o.color ?? '#7fdcff';
          g.beginPath();
          g.ellipse(q.home.x, q.home.y + nr * 0.6, nr * 1.1, nr * 0.55, 0, 0, Math.PI * 2);
          g.fill();
          g.beginPath();
          g.roundRect(q.home.x - nr * 0.12, q.home.y + nr * 0.6, nr * 0.24, nr * 1.6 * st, nr * 0.12);
          g.fill();
          g.restore();
        }
      }
      if (o.t >= MELT_END) continue;
      // 溶けはじめ：青い輪がノードを包む・「とろっ……♡」
      if (o.t < MELT_SOFT) {
        const u = o.t / MELT_SOFT;
        g.save();
        g.globalAlpha *= 1 - u;
        g.strokeStyle = o.color ?? '#7fdcff';
        g.lineWidth = 2;
        g.shadowColor = o.color ?? '#7fdcff';
        g.shadowBlur = 10;
        g.beginPath();
        g.arc(q.x, q.y, nr + 10 * (1 - u), 0, Math.PI * 2);
        g.stroke();
        g.restore();
        if (!o.said && o.t > 0.15) { o.said = true; o.word = { t: 0, x: q.x, y: q.y - nr - 14 }; }
      }
      const melt = o.t < MELT_SOFT ? o.t / MELT_SOFT : 1;
      let dir = null;
      let speed = 0;
      if (o.last) {
        const dx = q.x - o.last.x;
        const dy = q.y - o.last.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.2) { dir = Math.atan2(dy, dx); speed = Math.min(1, d / 6); }
      }
      o.last = { x: q.x, y: q.y };
      drawMeltNode(g, q.x, q.y, nr * (1 - 0.15 * melt), { t: time + o.seed, melt: 0.15 + 0.85 * melt, seed: o.seed, dir, speed, alpha: q.a, color: o.color });
    }
    for (const o of this.melts) {
      if (!o.word) continue;
      const w = o.word;
      w.t = o.t - 0.15;
      if (w.t > 1.3) continue;
      drawOnoma(g, 'とろっ……♡', w.x, w.y - w.t * 12, { size: 15, alpha: Math.max(0, Math.min(1, (1.3 - w.t) / 0.4)), scale: w.t < 0.12 ? 0.7 + 2.5 * w.t : 1 });
    }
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
      // 2026-12-16：玉はノードの色（色分け）。吸い出す子の色は、外の光
      const nc = o.nodeColor ?? '#fff4fa';
      g.shadowColor = o.mode === 'spill' ? nc : o.color;
      g.shadowBlur = 14;
      if (o.mode !== 'spill' && o.t >= OUT_GLOW) {
        g.fillStyle = o.color;
        g.globalAlpha *= 0.55;
        g.beginPath();
        g.arc(q.x, q.y, s * 1.45, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha /= 0.55;
      }
      g.fillStyle = nc;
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
