// File: src/ui/densityFeedFx.js
// 2026-12-14：経験値の濃さが使われて、ぴゅっぴゅしたとき、その雫が「相手」にかかる演出。
//   ふだん：管の口から、相手の子のスキルウェブ（管の右に小さく出す）の真ん中へ雫が飛び、
//           かかるたびに、真ん中から糸を伝って光が走り、まだ開いていないノードの輪が満ちていく（その子のウェブが進む）
//   一枚絵の絶頂（その子のシーン）：雫は、絵の上のチャームポイントにかかる → 部位が吸いこむ（脈打つ・吸いこむ輪）→
//           吸いこんだ光が、絵の横に出したその子のウェブへ流れこみ、ノードが満ちていく（その子の力になる）
//   文字は出さない（絵だけで分かるように）。座標はすべて画面（論理 px）
import { drawWeb, layoutFor, nodeRadius, webNodeInfo, edgeCurve, edgeNeighbors } from './webDraw.js';
import { treeView } from '../battle/skillTree.js';
import { fxImg, drawFxBox } from './fxImages.js';

const HOLD = 2.4;
const JET_HEAD = 0.26;   // 噴き上がる筋の先が、ウェブに届くまで（寿命の割合）        // 最後にかかってから、ウェブを出しておく秒
const FADE = 0.45;
const FRONT_MAX = 6;     // 満ちていくノードの数（真ん中に近い、まだ開いていないノード）

export class DensityFeedFx {
  /** @param {{ getP: () => any, getB: () => any }} o */
  constructor({ getP, getB }) {
    this.getP = getP;
    this.getB = getB;
    this.drops = [];      // 飛んでいる雫 { x0, y0, x1, y1, cx, cy, t, life, s, pink, heart, kind }
    this.beams = [];      // チャームポイント → ウェブへ流れる光 { t, life, s }
    this.pulses = [];     // ウェブの糸を走る光 { from, to, t, life, k }
    this.sucks = [];      // チャームポイントが吸いこむ輪 { t, life, r0 }
    this.panel = null;    // { sid, view, L, ext, front, fills, glow, left, fade }
    this.charm = null;    // { x, y, r, glow }
    this.jets = [];       // 2026-12-17：管の口から真上のウェブへ、まっすぐ噴き上がる筋（素材 squirt_jet の絵）{ x, y0, y1, r, t, life, img, hit }
    this.splashes = [];   // ウェブの真ん中ではじけるしぶき（素材 squirt_splash の絵）{ x, y, r, t, life }
    for (const n of ['squirt_jet_01', 'squirt_jet_04', 'squirt_splash_01', 'squirt_splash_02', 'squirt_splash_03']) fxImg(n);   // 先に読みこんでおく（最初のぴゅっから絵で出す）
  }

  busy() {
    return Boolean(this.drops.length || this.beams.length || this.panel || this.jets.length || this.splashes.length);
  }

  clear() {
    this.drops = [];
    this.beams = [];
    this.pulses = [];
    this.sucks = [];
    this.jets = [];
    this.splashes = [];
    this.panel = null;
    this.charm = null;
  }

  /**
   * 2026-12-15：濃さの管の上に、いま相手をしている子（拘束・搾り・となり）のウェブを、いつも出しておく。
   *   ぴゅっぴゅすると、勇者のウェブの光が管を通って噴き出し、この子のウェブに入って、ノードが満ちていく
   *   sid：その子（null：いない。しばらくして消える）・at：置き場所（画面）
   */
  setHost(sid, at, name = null) {
    this.panelAt = at;
    this.hostSid = sid;
    if (!sid) return;
    if (name && this.names?.[sid] !== name) this.names = { ...(this.names ?? {}), [sid]: name };   // 毎フレーム作り直さない
    if (this.panel?.sid !== sid) {
      if (this.drops.length || this.pulses.length) return;   // 飛んでいる最中は、替えない
      const P = this.panelFor(sid);
      if (!P) return;
      this.panel = P;
      this.pulses = [];
    }
    this.panel.left = Math.max(this.panel.left, HOLD);
  }

  /** その子のウェブが進んだ：描き直す（光・出ぐあいは、そのまま） */
  refresh(sid) {
    if (!this.panel || this.panel.sid !== sid) return;
    const old = this.panel;
    const P = this.panelFor(sid, true);
    if (!P) return;
    Object.assign(P, { glow: old.glow, left: old.left, fade: old.fade });
    this.panel = P;
    this.pulses = [];
  }

  /** その子のウェブ（無い子は null） */
  panelFor(sid, fresh = false) {
    if (!sid) return null;
    if (!fresh && this.panel?.sid === sid) return this.panel;
    let view = null;
    try { view = treeView(this.getP(), sid, this.getB()); } catch { return null; }
    if (!view) return null;
    const L = layoutFor(sid);
    if (!L?.nodes?.length) return null;
    const got = (id) => id === 'c' || Boolean(webNodeInfo(view, id, sid)?.got);
    // 満ちていく先：開いているノードの隣の、まだ開いていないノード（真ん中に近い順）
    const front = [];
    for (const n of L.nodes) {
      if (got(n.id) || n.kind === 'socket' || n.kind === 'rare') continue;
      const from = edgeNeighbors(sid, n.id).find((a) => got(a) && L.byId[a]);
      if (from) front.push({ id: n.id, from, d: Math.hypot(n.x, n.y) });
    }
    front.sort((a, b) => a.d - b.d);
    const ext = Math.max(...L.nodes.map((n) => Math.hypot(n.x, n.y) + nodeRadius(n.kind))) + 10;
    const color = view.lapColor ?? '#ff4fa3';
    return { sid, view, L, ext, color, front: front.slice(0, FRONT_MAX), fills: new Map(), glow: 0, left: HOLD, fade: 0 };
  }

  /**
   * ぴゅっ：from（管の口・画面）から、target へ雫を飛ばす
   * @param {{x:number,y:number}} from
   * @param {{ k: number, big: boolean, sid: string|null, charm: {x:number,y:number,r:number}|null, panelAt: {x:number,y:number,r:number} }} o
   */
  launch(from, { k = 0.5, big = false, sid = null, charm = null, panelAt, bloom = 0, jet = false }) {
    const panel = this.panelFor(sid);
    if (!panel && !charm) return;
    if (panel) {
      if (this.panel !== panel) this.pulses = [];
      this.panel = panel;
      panel.left = HOLD + (charm ? 0.8 : 0);
    }
    this.panelAt = panelAt;
    this.charm = charm ? { ...charm, glow: this.charm?.glow ?? 0 } : null;
    const to = charm ?? panelAt;
    // 2026-12-17：真上のウェブへは、素材の絵の筋で、まっすぐ噴き上げる（雫は、その筋に乗って、まっすぐ上る）
    const straight = !charm && to.y < from.y && Math.abs(to.x - from.x) < to.r * 0.6;
    const useJet = straight && jet && Boolean(fxImg('squirt_jet_01'));
    if (useJet) {
      this.jets.push({ x: from.x, y0: from.y, y1: to.y, r: to.r, t: 0, life: big ? 1.15 : 0.9, img: big ? 4 : 1, hit: false, big });
      if (this.jets.length > 4) this.jets.shift();
    }
    const n = Math.round((big ? 16 : 7) + 8 * Math.min(1, k));
    for (let i = 0; i < n; i++) {
      const x1 = to.x + (Math.random() - 0.5) * to.r * (charm ? 0.9 : straight ? 0.22 : 0.5);
      const y1 = to.y + (Math.random() - 0.5) * to.r * (charm ? 0.7 : straight ? 0.3 : 0.5);
      const mx = (from.x + x1) / 2;
      const above = !charm && y1 < from.y && Math.abs(x1 - from.x) < to.r * 1.2;   // 真上のウェブへ：高く弧を描かず、まっすぐ噴き上がる
      const lift = straight ? 0 : above ? 14 + Math.random() * 26 : 90 + Math.abs(x1 - from.x) * 0.25 + Math.random() * 60;
      this.drops.push({
        x0: from.x, y0: from.y, x1, y1, cx: mx + (Math.random() - 0.5) * (straight ? 4 : 80), cy: straight ? (from.y + y1) / 2 : Math.min(from.y, y1) - lift,
        t: -i * (big ? 0.022 : 0.035) - (useJet ? 0.05 : 0), life: (straight ? 0.32 : 0.5) + Math.random() * (straight ? 0.14 : 0.22), s: ((big ? 4.2 : 3) + Math.random() * 2.4) * (useJet ? 0.7 : 1),
        pink: Math.random() < 0.45, heart: Math.random() < 0.12, node: Math.random() < 0.4, kind: charm ? 'charm' : 'web', k: (big ? 1.4 : 1) / n,
        bloom: i === 0 ? bloom : 0   // 抜き取られた勇者のノード：その子のウェブで、ひとつ咲かせる
      });
    }
    if (this.drops.length > 120) this.drops.splice(0, this.drops.length - 120);
  }

  /** 雫がかかった */
  land(d) {
    if (d.kind === 'charm' && this.charm) {
      this.charm.glow = Math.min(1.4, this.charm.glow + 0.25);
      if (Math.random() < 0.3 || !this.sucks.length) this.sucks.push({ t: 0, life: 0.55, r0: this.charm.r * 1.6 });
      this.onCharmHit?.(d.k);
      // 吸いこんだ光が、少し遅れて、その子のウェブへ
      if (this.panel) this.beams.push({ t: -0.3 - Math.random() * 0.25, life: 0.55, s: 2.5 + Math.random() * 2, bend: (Math.random() - 0.5) * 120, k: d.k });
    } else {
      this.feedWeb(d.k);
      if (d.bloom) this.bloomWeb(d.bloom);
    }
  }

  /** 勇者のノードが、その子のウェブに入った：まだ満ちていないノードを、n 個まで満たして咲かせる */
  bloomWeb(n) {
    const P = this.panel;
    if (!P) return;
    P.glow = 1.4;
    for (const f of P.front) {
      if (n <= 0) break;
      if ((P.fills.get(f.id) ?? 0) >= 1) continue;
      P.fills.set(f.id, 1);
      P.pop = { id: f.id, t: 0 };
      this.pulses.push({ from: f.from, to: f.id, t: 0, life: 0.5, k: 1 });
      n -= 1;
    }
  }

  /** ウェブの真ん中に力が入った：糸を伝って、まだ開いていないノードへ */
  feedWeb(k) {
    const P = this.panel;
    if (!P) return;
    P.glow = Math.min(1.3, P.glow + 0.3);
    P.left = Math.max(P.left, HOLD);
    if (!P.front.length) return;
    if (this.pulses.length < 18) {
      const f = P.front[Math.floor(Math.random() * P.front.length)];
      this.pulses.push({ from: f.from, to: f.id, t: 0, life: 0.45 + Math.random() * 0.2, k });
    }
  }

  update(dt) {
    for (const d of this.drops) {
      d.t += dt;
      if (d.t >= d.life && !d.done) { d.done = true; this.land(d); }
    }
    this.drops = this.drops.filter((d) => !d.done);
    for (const b of this.beams) {
      b.t += dt;
      if (b.t >= b.life && !b.done) { b.done = true; this.feedWeb(b.k); }
    }
    this.beams = this.beams.filter((b) => !b.done);
    for (const j of this.jets) {
      j.t += dt;
      if (!j.hit && j.t >= j.life * JET_HEAD) {   // 筋の先が、ウェブの真ん中に届いた：しぶきがはじける
        j.hit = true;
        this.splashes.push({ x: j.x, y: j.y1, r: j.r * (j.big ? 1.1 : 0.8), t: 0, life: j.big ? 0.7 : 0.5 });
        if (this.splashes.length > 4) this.splashes.shift();
        if (this.panel) this.panel.glow = Math.min(1.4, this.panel.glow + 0.5);
      }
    }
    this.jets = this.jets.filter((j) => j.t < j.life);
    for (const s of this.splashes) s.t += dt;
    this.splashes = this.splashes.filter((s) => s.t < s.life);
    for (const s of this.sucks) s.t += dt;
    this.sucks = this.sucks.filter((s) => s.t < s.life);
    const P = this.panel;
    for (const p of this.pulses) {
      p.t += dt;
      if (p.t >= p.life && !p.done && P) {
        p.done = true;
        const v = Math.min(1, (P.fills.get(p.to) ?? 0) + 0.12 + p.k * 1.2);
        P.fills.set(p.to, v);
        P.pop = { id: p.to, t: 0 };
      }
    }
    this.pulses = this.pulses.filter((p) => !p.done);
    if (this.charm) {
      this.charm.glow = Math.max(0, this.charm.glow - dt * 1.2);
      if (!this.drops.length && !this.beams.length && this.charm.glow <= 0 && !this.sucks.length) this.charm = null;
    }
    if (P) {
      P.glow = Math.max(0, P.glow - dt * 1.5);
      if (P.pop) P.pop.t += dt;
      const live = this.drops.length || this.beams.length || this.pulses.length || this.jets.length;
      if (!live) P.left -= dt;
      P.fade = P.left > 0 ? Math.min(1, P.fade + dt * 4) : Math.max(0, P.fade - dt / FADE);
      if (P.left <= 0 && P.fade <= 0) { this.panel = null; this.pulses = []; }
    }
  }

  draw(g) {
    if (!this.busy() && !this.charm) return;
    g.save();
    if (this.charm) this.drawCharm(g, this.charm);
    if (this.panel && this.panelAt) this.drawPanel(g, this.panel, this.panelAt);
    // チャームポイント → ウェブへ流れる光（吸いこんだ力）
    if (this.charm && this.panel && this.panelAt) {
      const a = this.charm;
      const b = this.panelAt;
      g.globalCompositeOperation = 'lighter';
      for (const m of this.beams) {
        if (m.t < 0) continue;
        const u = m.t / m.life;
        const cx = (a.x + b.x) / 2 + m.bend;
        const cy = Math.min(a.y, b.y) - 60;
        const q = bez(a.x, a.y, cx, cy, b.x, b.y, u);
        g.globalAlpha = 0.85;
        g.fillStyle = this.panel.color;
        g.beginPath();
        g.arc(q.x, q.y, m.s * 2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(q.x, q.y, m.s, 0, Math.PI * 2);
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }
    // 飛んでいる雫（尾を引いて）
    for (const d of this.drops) {
      if (d.t < 0) continue;
      const u = Math.min(1, d.t / d.life);
      const e = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
      const q = bez(d.x0, d.y0, d.cx, d.cy, d.x1, d.y1, e);
      const q0 = bez(d.x0, d.y0, d.cx, d.cy, d.x1, d.y1, Math.max(0, e - 0.07));
      g.globalAlpha = 0.5;
      g.strokeStyle = d.pink ? '#ffc4e1' : '#fffaf6';
      g.lineWidth = d.s * 0.9;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(q0.x, q0.y);
      g.lineTo(q.x, q.y);
      g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = d.pink ? '#ffc4e1' : '#fffaf6';
      if (d.heart) { heart(g, q.x, q.y, d.s * 2.2); continue; }
      if (d.node) {   // 勇者のウェブの光（ノードの形）：白い輪と、桃色の芯
        g.strokeStyle = '#fff6fb';
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(q.x, q.y, d.s * 1.2, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = '#ff6fb8';
        g.beginPath();
        g.arc(q.x, q.y, d.s * 0.6, 0, Math.PI * 2);
        g.fill();
        continue;
      }
      g.beginPath();
      g.ellipse(q.x, q.y, d.s * 1.3, d.s * 0.9, Math.atan2(q.y - q0.y, q.x - q0.x), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    this.drawJets(g);
    g.restore();
  }

  /** 2026-12-17：まっすぐ噴き上がる筋（squirt_jet）と、ウェブの真ん中ではじけるしぶき（squirt_splash） */
  drawJets(g) {
    for (const j of this.jets) {
      const im = fxImg(`squirt_jet_0${j.img}`);
      if (!im) continue;
      const u = j.t / j.life;
      const head = Math.min(1, u / JET_HEAD);              // 根もとから、先が上へのびる
      const h = (j.y0 - j.y1) + j.r * 0.18;                // 先のハートが、ウェブの真ん中に入るまで
      const pulse = 1 + 0.08 * Math.sin(j.t * 38) * (1 - u);   // 噴き出す勢いで、筋がふるえる
      g.save();
      g.globalAlpha = Math.min(1, (1 - u) / 0.4);
      g.beginPath();
      g.rect(j.x - h, j.y0 - h * head - 2, h * 2, h * head + h * 0.12);
      g.clip();
      g.translate(j.x, j.y0 + h * 0.04);
      g.scale(pulse * (j.img === 1 ? 2.2 : 1.15), 1);   // 細い筋の絵は、太らせる（小さな HUD でも見えるように）
      g.shadowColor = '#ff6fb8';
      g.shadowBlur = 10;
      drawFxBox(g, im, 0, 0, h, 0.5, 1);
      g.restore();
    }
    for (const s of this.splashes) {
      const u = s.t / s.life;
      const im = fxImg(`squirt_splash_0${u < 0.3 ? 1 : u < 0.65 ? 2 : 3}`);
      if (!im) continue;
      g.save();
      g.globalAlpha = 0.95 * (1 - u * 0.8);
      drawFxBox(g, im, s.x, s.y, s.r * (1.3 + 1.1 * u), 0.5, 0.5);
      g.restore();
    }
  }

  /** かかったチャームポイント：白く濡れて光り、吸いこむ輪が縮む */
  drawCharm(g, c) {
    const A = Math.min(1, c.glow);
    if (A > 0) {
      const gr = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * 1.4);
      gr.addColorStop(0, `rgba(255,240,250,${0.55 * A})`);
      gr.addColorStop(0.5, `rgba(255,111,181,${0.3 * A})`);
      gr.addColorStop(1, 'rgba(255,111,181,0)');
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = gr;
      g.beginPath();
      g.arc(c.x, c.y, c.r * 1.4, 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = 'source-over';
    }
    for (const s of this.sucks) {
      const u = s.t / s.life;
      g.globalAlpha = 0.8 * (1 - u);
      g.strokeStyle = '#ff9fd0';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(c.x, c.y, Math.max(2, s.r0 * (1 - u * u)), 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  /** その子のウェブ（丸い窓）：真ん中が光り、糸を光が走り、ノードの輪が満ちていく */
  drawPanel(g, P, at) {
    const A = P.fade;
    if (A <= 0) return;
    const R = at.r;
    const sc = (R * 0.92) / P.ext;
    g.save();
    g.globalAlpha = A;
    g.fillStyle = 'rgba(18,10,24,0.82)';
    g.strokeStyle = P.color;
    g.lineWidth = 2;
    g.shadowColor = P.color;
    g.shadowBlur = 10 + 14 * P.glow;
    g.beginPath();
    g.arc(at.x, at.y, R, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.beginPath();
    g.arc(at.x, at.y, R - 1, 0, Math.PI * 2);
    g.clip();
    drawWeb(g, P.view, { x: at.x, y: at.y, scale: sc, seed: P.sid });
    const cam = { x: at.x, y: at.y, scale: sc };
    // 真ん中の光
    if (P.glow > 0) {
      g.globalCompositeOperation = 'lighter';
      const gr = g.createRadialGradient(at.x, at.y, 0, at.x, at.y, R * 0.45);
      gr.addColorStop(0, `rgba(255,255,255,${0.7 * Math.min(1, P.glow) * A})`);
      gr.addColorStop(0.4, `rgba(255,111,181,${0.45 * Math.min(1, P.glow) * A})`);
      gr.addColorStop(1, 'rgba(255,111,181,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(at.x, at.y, R * 0.45, 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = 'source-over';
    }
    // 糸を走る光
    g.globalCompositeOperation = 'lighter';
    for (const p of this.pulses) {
      const e = edgeCurve(P.sid, p.from, p.to, cam);
      if (!e) continue;
      const q = e.at(Math.min(1, p.t / p.life));
      g.globalAlpha = A;
      g.fillStyle = P.color;
      g.beginPath();
      g.arc(q.x, q.y, 3.6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(q.x, q.y, 1.8, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    // 満ちていく輪
    for (const f of P.front) {
      const v = P.fills.get(f.id) ?? 0;
      if (v <= 0) continue;
      const n = P.L.byId[f.id];
      const nx = at.x + n.x * sc;
      const ny = at.y + n.y * sc;
      const nr = Math.max(3, nodeRadius(n.kind) * sc) + 2.5;
      g.globalAlpha = A;
      g.strokeStyle = P.color;
      g.lineWidth = 2.2;
      g.shadowColor = P.color;
      g.shadowBlur = 6;
      g.beginPath();
      g.arc(nx, ny, nr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * v);
      g.stroke();
      g.shadowBlur = 0;
      if (P.pop?.id === f.id && P.pop.t < 0.4) {
        g.globalAlpha = A * (1 - P.pop.t / 0.4);
        g.fillStyle = P.color;
        g.beginPath();
        g.arc(nx, ny, nr + 6 * (P.pop.t / 0.4), 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
    // その子の名前（窓の下のふち）：だれのウェブになっていくのか
    const name = this.names?.[P.sid];
    if (name) {
      g.save();
      g.globalAlpha = A;
      const text = `${name}のウェブ`;
      g.font = `bold ${Math.max(10, Math.round(R * 0.2))}px ${this.font ?? 'sans-serif'}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const w = g.measureText(text).width + 16;
      const h = Math.max(16, R * 0.3);
      g.fillStyle = 'rgba(28, 6, 21, 0.9)';
      g.beginPath();
      g.roundRect(at.x - w / 2, at.y + R - h / 2, w, h, h / 2);
      g.fill();
      g.strokeStyle = P.color;
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#ffe4f2';
      g.fillText(text, at.x, at.y + R + 1);
      g.restore();
    }
  }
}

function bez(x0, y0, cx, cy, x1, y1, u) {
  const a = (1 - u) * (1 - u);
  const b = 2 * (1 - u) * u;
  const c = u * u;
  return { x: a * x0 + b * cx + c * x1, y: a * y0 + b * cy + c * y1 };
}

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s * 0.6, y - s * 0.1, x - s * 0.35, y - s * 0.6, x, y - s * 0.25);
  g.bezierCurveTo(x + s * 0.35, y - s * 0.6, x + s * 0.6, y - s * 0.1, x, y + s * 0.35);
  g.fill();
}
