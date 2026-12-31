// File: src/ui/densityFeedFx.js
// 2026-12-14：経験値の濃さが使われて、ぴゅっぴゅしたとき、その雫が「相手」にかかる演出。
//   ふだん：管の口から、相手の子のスキルウェブ（管の右に小さく出す）の真ん中へ雫が飛び、
//           かかるたびに、真ん中から糸を伝って光が走り、まだ開いていないノードの輪が満ちていく（その子のウェブが進む）
//   一枚絵の絶頂（その子のシーン）：雫は、絵の上のチャームポイントにかかる → 部位が吸いこむ（脈打つ・吸いこむ輪）→
//           吸いこんだ光が、絵の横に出したその子のウェブへ流れこみ、ノードが満ちていく（その子の力になる）
//   文字は出さない（絵だけで分かるように）。座標はすべて画面（論理 px）
//   絶頂のあいだ（2026-12-22）：ぴゅっの拍ごとに、その子のウェブが、本当に進む（ui/webClimax.js）。糸が次のノードへ伸び、届いたら咲いて、名前が出る。窓は、少し大きくなる
import { drawWeb, RICH_R, nodeRadius, edgeCurve, edgeNeighbors } from './webDraw.js';
import { layoutFor, webNodeInfo } from '../data/webLayout.js';
import { treeView, webPoints } from '../battle/skillTree.js';
import { fxImg, fxPreload, drawFxBox } from './fxImages.js';
import { WebClimaxTrack, drawClimaxThreads, OPEN_SEC, NAME_SEC, WAVE_SEC } from './webClimax.js';
import { drawWeaveIn, drawWebWave } from './webGrowFx.js';
import { webLapSize } from '../battle/webProgress.js';
import { gpuEpoch } from './gpuReset.js';
import { lastBust } from './tubeBust.js';   // 胸ドレイン（2026-12-23）：管を胸ではさんでいるあいだの、谷間の場所
import { slimHeart } from './drawKit.js';

const HOLD = 2.4;
const JET_HEAD = 0.26;   // 噴き上がる筋の先が、ウェブに届くまで（寿命の割合）        // 最後にかかってから、ウェブを出しておく秒
const FADE = 0.45;
const BEAT_LAND = 0.26;  // 絶頂の拍：ぴゅっから、ウェブに届くまでの秒
const FRONT_MAX = 6;     // 満ちていくノードの数（真ん中に近い、まだ開いていないノード）

export class DensityFeedFx {
  static keepPanel = true;   // 確かめ用：false で、窓の下地を毎コマ描く（pastePanelBase）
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
    this.chest = null;    // 胸ドレイン（2026-12-23）：{ x, y, r, glow }。管を胸ではさんでいるあいだ、液はウェブの窓でなく、胸にかかる
    this.isPinched = () => false;   // src/app が差す：いま、管を胸ではさんでいるか
    this.onChestHit = () => {};     // src/app が差す：雫が胸にかかった（谷間の雫を残す）
    this.climax = null;   // 絶頂のあいだ（2026-12-22）：{ from: { [子]: 果てる直前の点 }, tracks: Map, beats: [届くまでの拍], n, over }
    this.climaxSeen = new Set();   // 拍ごとに見せた子（終わったあとの、右上の知らせは、いらない）
    this.grow = 0;        // 窓の大きさ（0〜1。絶頂のあいだ、少し大きく）
    this.playSE = () => {};
    this.jets = [];       // 2026-12-17：管の口から真上のウェブへ、まっすぐ噴き上がる筋（素材 squirt_jet の絵）{ x, y0, y1, r, t, life, img, hit }
    this.splashes = [];   // ウェブの真ん中ではじけるしぶき（素材 squirt_splash の絵）{ x, y, r, t, life }
    fxPreload('squirt_jet_01', 'squirt_jet_04', 'squirt_splash_01', 'squirt_splash_02', 'squirt_splash_03');   // 先に読みこんでおく（最初のぴゅっから絵で出す）
  }

  busy() {
    return Boolean(this.drops.length || this.beams.length || this.panel || this.jets.length || this.splashes.length || this.chest);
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
    this.chest = null;
    this.climax = null;
    this.climaxSeen.clear();
    this.grow = 0;
  }

  /**
   * 果てた瞬間（2026-12-22）：その子たちの、果てる直前の点を覚える。ここから、拍ごとに、いまの点まで進めて見せる
   * @param {{ from: { [sid: string]: { pts: object, complete: boolean } }, names?: { [sid: string]: string }, sec?: number }} o  sec：絶頂の長さ（拍の数の目安。1 秒に 0.8 回ほど）
   */
  beginClimax({ from, names = null, sec = 11 }) {
    if (names) this.names = { ...(this.names ?? {}), ...names };
    this.climax = { from, tracks: new Map(), beats: [], n: Math.max(4, Math.min(12, Math.round(sec * 0.8))), over: false };
    this.climaxSeen.clear();
    if (this.panel) this.attachTrack(this.panel);
  }

  /**
   * 絶頂のあいだ、窓に出す子（2026-12-31）：点が入る（拍ごとにウェブが進む）のは、果てさせた子だけ。途中から加わった子が正面に来ても、進んでいる子の窓のまま
   *   （前は、加わった子の、進まないウェブに替わって、拍が来ても、何も開かなかった）
   */
  growing(sid) {
    const from = this.climax?.from;
    return !sid || !from || from[sid] ? sid : Object.keys(from)[0] ?? sid;
  }

  /** 絶頂が終わった（毎コマ呼んでよい）：残りを見せきる */
  endClimax() {
    const C = this.climax;
    if (!C || C.over) return;
    C.over = true;
    C.beats = [];
    for (const t of C.tracks.values()) t.finish();
    if (this.panel) this.panel.left = Math.max(this.panel.left, HOLD);
  }

  /** この子のウェブの進みは、拍ごとに見せた（か、見せている）。1 回だけ true（右上の知らせを、出さない） */
  takeClimaxSeen(sid) {
    return this.climaxSeen.delete(sid);
  }

  /** その窓を、拍ごとに進む形にする */
  attachTrack(P) {
    const C = this.climax;
    const from = C?.from?.[P.sid];
    if (!from) return;
    let t = C.tracks.get(P.sid);
    if (!t) {
      t = new WebClimaxTrack({ sid: P.sid, from: P.at ?? from, getP: this.getP, B: this.getB(), beats: C.n });   // 窓が前から出ていれば、その見えている形から
      if (C.over) t.finish();
      C.tracks.set(P.sid, t);
      this.climaxSeen.add(P.sid);
    }
    P.track = t;
    this.syncTrack(P);
    this.pulses = [];
  }

  /** 窓の中身を、いま見せている点のウェブに */
  syncTrack(P) {
    P.view = P.track.view;
    P.color = P.view?.lapColor ?? P.color;
    P.front = P.track.next.filter((f) => f.from);
    P.fills = new Map(P.track.next.map((f) => [f.id, f.v]));
  }

  /** 窓の真ん中と半径（絶頂のあいだは、少し大きく。下のふちは動かさない） */
  panelBox(at) {
    const k = 0.22 * this.grow;
    return { x: at.x, y: at.y - at.r * k, r: at.r * (1 + k) };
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
    sid = this.growing(sid);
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
    if (!this.panel || this.panel.sid !== sid || this.panel.track) return;   // 絶頂のあいだは、拍が進める
    const old = this.panel;
    const P = this.panelFor(sid, true);
    if (!P) return;
    Object.assign(P, { glow: old.glow, left: old.left, fade: old.fade, zoom: old.zoom });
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
    const at = webPoints(this.getP(), sid);   // この窓に見えている点 { pts, complete }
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
    const P = { sid, view, at, L, ext, color, front: front.slice(0, FRONT_MAX), fills: new Map(), glow: 0, left: HOLD, fade: 0, zoom: ext };
    if (this.climax?.from?.[sid]) { P.at = null; this.attachTrack(P); }
    return P;
  }

  /**
   * ぴゅっ：from（管の口・画面）から、target へ雫を飛ばす
   * @param {{x:number,y:number}} from
   * @param {{ k: number, big: boolean, sid: string|null, charm: {x:number,y:number,r:number}|null, panelAt: {x:number,y:number,r:number} }} o
   */
  launch(from, { k = 0.5, big = false, sid = null, charm = null, panelAt, bloom = 0, jet = false }) {
    const panel = this.panelFor(this.growing(sid));
    if (!panel && !charm) return;
    // 胸ドレイン（2026-12-23）：管を胸ではさんでいるあいだは、ウェブの窓へ飛ばさない。管の口の液は、そのまま胸にかかり、
    //   谷間でドレインされる。ウェブの進み（絶頂の拍・満ちる輪）は、窓を出さずに、中で進める
    const chestMode = !charm && this.isPinched() && lastBust.R > 0;
    if (chestMode) this.chest = { x: lastBust.cx, y: lastBust.notch + lastBust.R * 0.12, r: lastBust.R * 0.6, glow: this.chest?.glow ?? 0 };
    if (panel) {
      if (this.panel !== panel) this.pulses = [];
      this.panel = panel;
      panel.left = HOLD + (charm ? 0.8 : 0);
    }
    this.panelAt = panelAt;
    this.charm = charm ? { ...charm, glow: this.charm?.glow ?? 0 } : null;
    const to = charm ?? (chestMode ? { x: this.chest.x, y: this.chest.y, r: this.chest.r } : this.panelBox(panelAt));
    if (panel?.track && !this.climax?.over) this.climax.beats.push({ t: BEAT_LAND, big, sid: panel.sid });   // 絶頂の拍：届いたら、ウェブが進む
    // 2026-12-17：真上のウェブへは、素材の絵の筋で、まっすぐ噴き上げる（雫は、その筋に乗って、まっすぐ上る）
    const straight = !chestMode && !charm && to.y < from.y && Math.abs(to.x - from.x) < to.r * 0.6;
    const track = Boolean(panel?.track);   // 絶頂のあいだ：ウェブの進みが見えるように、窓の上には、筋もしぶきも出さない。上るのは、ノードの形の光とハートだけ
    const useJet = !track && straight && jet && Boolean(fxImg('squirt_jet_01'));
    if (useJet) {
      this.jets.push({ x: from.x, y0: from.y, y1: to.y, r: to.r, t: 0, life: big ? 1.15 : 0.9, img: big ? 4 : 1, hit: false, big });
      if (this.jets.length > 4) this.jets.shift();
    }
    const n = chestMode ? (big ? 30 : 14) : track ? (big ? 9 : 5) : Math.round((big ? 16 : 7) + 8 * Math.min(1, k));   // 胸ドレインは、たっぷり（2026-12-23：ユーザーの希望）
    for (let i = 0; i < n; i++) {
      const x1 = to.x + (Math.random() - 0.5) * to.r * (charm ? 0.9 : chestMode ? 1.1 : straight ? 0.22 : 0.5);
      const y1 = to.y + (Math.random() - 0.5) * to.r * (charm ? 0.7 : chestMode ? 0.35 : straight ? 0.3 : 0.5);
      const mx = (from.x + x1) / 2;
      const above = !charm && y1 < from.y && Math.abs(x1 - from.x) < to.r * 1.2;   // 真上のウェブへ：高く弧を描かず、まっすぐ噴き上がる
      const lift = straight ? 0 : above ? 14 + Math.random() * 26 : 90 + Math.abs(x1 - from.x) * 0.25 + Math.random() * 60;
      this.drops.push({
        x0: from.x, y0: from.y, x1, y1, cx: chestMode ? mx + (Math.random() - 0.5) * 16 : mx + (Math.random() - 0.5) * (straight ? 4 : 80), cy: chestMode ? (from.y + y1) / 2 + 8 : straight ? (from.y + y1) / 2 : Math.min(from.y, y1) - lift,
        t: -i * (big ? 0.022 : 0.035) - (useJet ? 0.05 : 0), life: chestMode ? 0.38 + Math.random() * 0.16 : (straight ? 0.32 : 0.5) + Math.random() * (straight ? 0.14 : 0.22), s: ((big ? (chestMode ? 5.2 : 4.2) : 3) + Math.random() * 2.4) * (useJet ? 0.7 : 1),
        pink: Math.random() < 0.45, heart: Math.random() < (track ? 0.3 : 0.12), node: track || Math.random() < 0.4, kind: charm ? 'charm' : chestMode ? 'chest' : 'web', k: (big ? 1.4 : 1) / n,
        bloom: i === 0 ? bloom : 0   // 抜き取られた勇者のノード：その子のウェブで、ひとつ咲かせる
      });
    }
    if (this.drops.length > 120) this.drops.splice(0, this.drops.length - 120);
  }

  /** 胸ドレインの吸収（2026-12-23）：かかってから 0.85 秒置くか、はさむのが終わったら、溜まった分を、まとめて吸いこむ */
  flushChest(dt) {
    const c = this.chest;
    if (!c || !(c.pool > 0)) return;
    c.since = (c.since ?? 0) + dt;
    if (c.since < 0.85 && this.isPinched()) return;
    c.glow = Math.min(1.4, c.glow + Math.min(1.2, 0.35 + c.pool));
    this.sucks.push({ t: 0, life: 0.7, r0: c.r * 1.15, chest: true });
    this.feedWeb(c.pool);
    if (c.bloom) this.bloomWeb(c.bloom);
    c.pool = 0;
    c.bloom = 0;
  }

  /** 雫がかかった */
  land(d) {
    if (d.kind === 'chest' && this.chest) {
      // 胸ドレイン（2026-12-23 見直し）：まず、たっぷりかかる（谷間の筋は、その場で残す）。吸いこみと、ウェブの満ちは、
      //   かかり終わって少し置いてから、溜まった分をまとめて行う（update の flushChest）。参考動画の「かかる → 広がる → 吸われる」の順
      this.onChestHit?.(d.k);
      const c = this.chest;
      c.pool = (c.pool ?? 0) + d.k;
      if (d.bloom) c.bloom = (c.bloom ?? 0) + d.bloom;
      c.since = 0;
    } else if (d.kind === 'charm' && this.charm) {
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
      if (!P.track) {   // 絶頂のあいだは、輪は、本当の進みを見せる（咲くのは、点が届いたとき）
        if ((P.fills.get(f.id) ?? 0) >= 1) continue;
        P.fills.set(f.id, 1);
      }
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
        if (!P.track) P.fills.set(p.to, Math.min(1, (P.fills.get(p.to) ?? 0) + 0.12 + p.k * 1.2));
        P.pop = { id: p.to, t: 0 };
      }
    }
    this.pulses = this.pulses.filter((p) => !p.done);
    this.updateClimax(dt);
    if (this.charm) {
      this.charm.glow = Math.max(0, this.charm.glow - dt * 1.2);
      if (!this.drops.length && !this.beams.length && this.charm.glow <= 0 && !this.sucks.length) this.charm = null;
    }
    if (this.chest) {
      this.chest.glow = Math.max(0, this.chest.glow - dt * 1.1);
      this.flushChest(dt);
      if (!this.isPinched() || (!this.drops.length && this.chest.glow <= 0 && !(this.chest.pool > 0) && !this.sucks.some((s) => s.chest))) this.chest = null;
      else { this.chest.x = lastBust.cx; this.chest.y = lastBust.notch + lastBust.R * 0.12; this.chest.r = lastBust.R * 0.6; }   // 胸といっしょに動く
    }
    if (P) {
      P.glow = Math.max(0, P.glow - dt * 1.5);
      if (P.pop) P.pop.t += dt;
      const live = this.drops.length || this.beams.length || this.pulses.length || this.jets.length || P.track || this.chest;   // 胸ドレインのあいだも、窓は消さない（中身は進む）
      if (!live) P.left -= dt;
      P.fade = P.left > 0 ? Math.min(1, P.fade + dt * 4) : Math.max(0, P.fade - dt / FADE);
      if (P.left <= 0 && P.fade <= 0) { this.panel = null; this.pulses = []; }
    }
  }

  /** 絶頂の拍（2026-12-22）：届いた拍で、その子のウェブを進める。開いたら、音が一段ずつ上がる */
  updateClimax(dt) {
    const C = this.climax;
    const on = Boolean(this.panel?.track);
    this.grow += ((on ? 1 : 0) - this.grow) * (1 - Math.exp(-6 * dt));
    if (this.grow < 0.002) this.grow = 0;
    if (this.panel) {   // 進んでいる所に寄る・終わったら、全体に戻る
      const P = this.panel;
      const want = P.track ? Math.min(P.ext, Math.max(P.ext * 0.34, P.track.extent())) : P.ext;
      P.zoom = Math.abs(want - P.zoom) < 0.5 ? want : P.zoom + (want - P.zoom) * (1 - Math.exp(-3.5 * dt));
    }
    if (!C) return;
    for (const b of C.beats) {
      b.t -= dt;
      if (b.t > 0) continue;
      const t = C.tracks.get(b.sid);
      if (t?.beat(b.big) && this.panel?.track === t) this.panel.glow = Math.min(1.4, this.panel.glow + 0.6);
    }
    C.beats = C.beats.filter((b) => b.t > 0);
    for (const t of C.tracks.values()) {
      const shown = this.panel?.track === t;
      const wave = t.waveT;
      const fresh = t.update(dt);
      if (!shown) continue;
      if (fresh.length || t.settled() === false) this.syncTrack(this.panel);
      if (fresh.length) {
        this.panel.pop = { id: fresh[0].id, t: 0 };
        this.playSE('enemyWebStep', { params: { step: Math.min(t.count, 10) }, gain: 0.85 });
      }
      if (wave < 0 && t.waveT >= 0) { this.syncTrack(this.panel); if (t.count) this.playSE('enemyWebBloom', { gain: 0.8 }); }   // 出しきった
    }
    if (C.over && [...C.tracks.values()].every((t) => t.done())) {   // 見せ終わった：ふつうの窓に戻す
      this.climax = null;
      const P = this.panel;
      if (P?.track) { P.track = null; this.refresh(P.sid); }
    }
  }

  draw(g) {
    if (!this.busy() && !this.charm && !this.chest) return;
    g.save();
    if (this.charm) this.drawCharm(g, this.charm);
    if (this.chest) this.drawChestDrain(g, this.chest);   // 胸ドレイン：窓の代わりに、谷間の光と、吸いこむ輪
    if (this.panel && this.panelAt && !this.chest) this.drawPanel(g, this.panel, this.panelBox(this.panelAt));
    // チャームポイント → ウェブへ流れる光（吸いこんだ力）
    if (this.charm && this.panel && this.panelAt) {
      const a = this.charm;
      const b = this.panelBox(this.panelAt);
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
      if (d.heart) { slimHeart(g, q.x, q.y, d.s * 2.2); continue; }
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

  /** 胸ドレイン（2026-12-23）：谷間が白く濡れて光り、吸いこむ輪が、谷間へ縮む。ウェブの窓は出さない */
  drawChestDrain(g, c) {
    const A = Math.min(1, c.glow);
    if (A > 0) {
      const gr = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * 1.5);
      gr.addColorStop(0, `rgba(255,240,250,${0.5 * A})`);
      gr.addColorStop(0.5, `rgba(255,111,181,${0.28 * A})`);
      gr.addColorStop(1, 'rgba(255,111,181,0)');
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(c.x, c.y, c.r * 1.5, c.r * 1.1, 0, 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = 'source-over';
    }
    for (const s of this.sucks) {
      if (!s.chest) continue;
      const u = s.t / s.life;
      g.globalAlpha = 0.75 * (1 - u);
      g.strokeStyle = '#ff9fd0';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(c.x, c.y, Math.max(3, s.r0 * (1 - u * u)), Math.max(2, s.r0 * 0.7 * (1 - u * u)), 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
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

  /** 窓の下地（ふち・暗い円・ウェブ） */
  drawPanelBase(g, P, x, y, R, sc) {
    g.fillStyle = 'rgba(18,10,24,0.82)';
    g.strokeStyle = P.color;
    g.lineWidth = 2;
    g.shadowColor = P.color;
    g.shadowBlur = 10 + 14 * P.glow;
    g.beginPath();
    g.arc(x, y, R, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.beginPath();
    g.arc(x, y, R - 1, 0, Math.PI * 2);
    g.clip();
    drawWeb(g, P.view, { x, y, scale: sc, seed: P.sid });
  }

  /**
   * 下地が動いていないとき（光っていない・絶頂でない・置き場所も大きさも同じ）は、いちど描いた絵を貼る（2026-12-25）。
   *   相手がいるあいだ出しっぱなしの窓で、毎コマ 200 回ほど、線と丸を描いていた。戻り値：貼ったか
   */
  pastePanelBase(g, P, at, sc) {
    if (!DensityFeedFx.keepPanel || P.fade < 1 || P.glow > 0 || P.track || P.L.radius * sc >= RICH_R) return false;
    const m = g.getTransform?.();
    if (!m || m.b || m.c || m.a !== m.d || !(m.a > 0)) return false;
    const x = at.x * m.a + m.e, y = at.y * m.d + m.f;   // 画素のどこに真ん中が来るか（端数まで同じ絵にする）
    const ix = Math.floor(x), iy = Math.floor(y);
    const key = [at.r, sc, P.color, m.a, (x - ix).toFixed(3), (y - iy).toFixed(3), gpuEpoch()].join();
    if (P.base?.key !== key || P.base.view !== P.view) { P.base = { key, view: P.view, cv: null }; return false; }   // 変わったばかり：次も同じなら、絵にする
    const half = Math.ceil(at.r * m.a) + 20;   // 20：ふちの線と光（shadowBlur 10。画素の量）の分
    if (!P.base.cv) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = half * 2 + 1;
      const c = cv.getContext('2d');
      c.setTransform(m.a, 0, 0, m.d, half + x - ix - at.x * m.a, half + y - iy - at.y * m.d);
      this.drawPanelBase(c, P, at.x, at.y, at.r, sc);
      P.base.cv = cv;
    }
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(P.base.cv, ix - half, iy - half);
    g.restore();
    return true;
  }

  /** その子のウェブ（丸い窓）：真ん中が光り、糸を光が走り、ノードの輪が満ちていく */
  drawPanel(g, P, at) {
    const A = P.fade;
    if (A <= 0) return;
    const R = at.r;
    const sc = (R * 0.92) / P.zoom;   // zoom：映す広さ（ふつうは全体。絶頂のあいだは、進んでいる所に寄る）
    g.save();
    g.globalAlpha = A;
    if (this.pastePanelBase(g, P, at, sc)) {
      g.beginPath();
      g.arc(at.x, at.y, R - 1, 0, Math.PI * 2);
      g.clip();
    } else this.drawPanelBase(g, P, at.x, at.y, R, sc);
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
    if (P.track) { g.globalAlpha = A; drawClimaxThreads(g, P.track, cam, P.color, P.track.age); }   // 絶頂の拍ごとに、次のノードへ伸びていく糸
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
    if (P.track) {   // 開いたノードが咲く・出しきったら、中央から輪
      g.globalAlpha = A;
      for (const o of P.track.opened) if (o.t >= 0 && o.t < OPEN_SEC) drawWeaveIn(g, { seed: P.sid, id: o.id, from: null, cam, k: o.t, color: P.color });
      if (P.track.waveT >= 0 && P.track.count) drawWebWave(g, { x: at.x, y: at.y, R, k: P.track.waveT / WAVE_SEC, color: P.color, time: P.track.age });
    }
    g.restore();
    if (P.track) this.drawClimaxRim(g, P, at, A);
    // その子の名前（窓の下のふち）：だれのウェブになっていくのか
    const name = this.names?.[P.sid];
    if (name) {
      g.save();
      g.globalAlpha = A;
      const text = `${name}のウェブ${P.track?.count ? ` +${P.track.count}` : ''}`;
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

  /** 絶頂のあいだ（2026-12-22）：窓のふちに、いまの周の進み（弧）・右に、開いたノードの名前 */
  drawClimaxRim(g, P, at, A) {
    const R = at.r;
    const size = Math.max(1, webLapSize(P.sid));
    const n = Math.min(size, [...P.track.got].filter((id) => id !== 'c').length);
    g.save();
    g.lineCap = 'round';
    g.lineWidth = Math.max(3, R * 0.05);
    const r = R + g.lineWidth * 1.6;
    const a0 = Math.PI * 0.72;   // 下の名札をさけて、左下から右下まで
    const span = Math.PI * 1.56;
    g.globalAlpha = A * 0.5;
    g.strokeStyle = 'rgba(28, 6, 21, 0.9)';
    g.beginPath();
    g.arc(at.x, at.y, r, a0, a0 + span);
    g.stroke();
    g.globalAlpha = A;
    if (n > 0) {
      g.strokeStyle = P.color;
      g.beginPath();
      g.arc(at.x, at.y, r, a0, a0 + span * (n / size));
      g.stroke();
      const m = Math.min(n, P.track.count);
      if (m > 0) {   // この絶頂で進んだ分は、明るく
        g.strokeStyle = '#ffe4f2';
        g.beginPath();
        g.arc(at.x, at.y, r, a0 + span * ((n - m) / size), a0 + span * (n / size));
        g.stroke();
      }
    }
    const fs = Math.max(13, Math.round(R * 0.19));
    g.font = `bold ${fs}px ${this.font ?? 'sans-serif'}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 4;
    const list = P.track.opened.filter((o) => o.t >= 0 && o.name).slice(-3).reverse();
    list.forEach((o, i) => {
      g.globalAlpha = A * Math.min(1, o.t / 0.15, (NAME_SEC - o.t) / 0.4);
      const x = at.x + r + 10 + 8 * (1 - Math.min(1, o.t / 0.2));
      const y = at.y - R * 0.35 - i * (fs + 6);
      g.strokeStyle = 'rgba(30, 0, 18, 0.92)';
      g.strokeText(`♡ ${o.name}`, x, y);
      g.fillStyle = '#ffd6ec';
      g.fillText(`♡ ${o.name}`, x, y);
    });
    g.restore();
  }
}

function bez(x0, y0, cx, cy, x1, y1, u) {
  const a = (1 - u) * (1 - u);
  const b = 2 * (1 - u) * u;
  const c = u * u;
  return { x: a * x0 + b * cx + c * x1, y: a * y0 + b * cy + c * y1 };
}

