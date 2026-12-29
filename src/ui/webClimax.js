// File: src/ui/webClimax.js
// 絶頂の拍ごとに、その子のスキルウェブが進む（2026-12-22）。管の上の、その子のウェブ（ui/densityFeedFx.js）で見せる。
//   点は、果てた瞬間に、まとめて入っている（battle/climaxKind.js の climaxKindStart）。ここでは、前（果てる直前）から今までの点を、拍に分けて見せるだけ。
//     → 糸が次のノードへ伸び、そのノードの点に本当に届いたところで、咲く。終わったときの形は、いつも、本当のウェブと同じ
//   乱数は使わない。1 コマの長さにもよらない（拍と秒だけで決まる）
import { treeView, webPoints } from '../battle/skillTree.js';
import { BRANCH_IDS, ZONE_SIZE } from '../data/skillTrees.js';
import { edgeCurve, nodeRadius } from './webDraw.js';
import { layoutFor, webNodeInfo } from '../data/webLayout.js';
import { weaveSource } from './webGrowFx.js';
import { orderFromCenter, webLapSize } from '../battle/webProgress.js';

const EASE = 8;          // 拍のあと、糸が伸びる速さ（1 秒あたり）
const GAP = 0.09;        // 同じ拍で、いくつも開いたとき、咲く間
export const OPEN_SEC = 1.0;    // 咲いている秒（webGrowFx の drawWeaveIn）
export const NAME_SEC = 1.7;    // 開いたノードの名前を出しておく秒
export const WAVE_SEC = 1.1;    // 出しきったときに、中央から広がる輪

const counted = (n) => n.kind !== 'socket' && n.kind !== 'rare' && n.kind !== 'center';

export class WebClimaxTrack {
  /** @param {{ sid: string, from: { pts: object, complete: boolean }, getP: () => any, B: any, beats?: number }} o  beats：およその拍の数 */
  constructor({ sid, from, getP, B, beats = 9 }) {
    this.sid = sid;
    this.getP = getP;
    this.B = B;
    this.beats = Math.max(2, Math.round(beats));
    this.cur = { ...from.pts };     // 見せている点
    this.goal = { ...from.pts };    // この拍で、ここまで
    this.complete = from.complete;
    this.n = 0;                     // 打った拍の数
    this.wait = 0;                  // いま伸ばしているノードに届くまでの、拍の数
    this.full = false;              // ぜんぶ見せた（あとは、糸が届くのを待つだけ）
    this.opened = [];               // 開いたノード { id, name, t }（t：咲きはじめてからの秒。負なら、まだ）
    this.count = 0;                 // 開いた数（この絶頂で）
    this.age = 0;
    this.waveT = -1;                // 出しきった輪（-1：まだ）
    this.view = this.makeView();
    this.got = this.gotSet();
    this.next = this.nextNodes();
  }

  /** その点のときの、ウェブ */
  makeView(pts = this.cur) {
    const p = this.getP();
    const st = p?.skillTrees?.[this.sid];
    return treeView({ ...p, skillTrees: { ...(p?.skillTrees ?? {}), [this.sid]: { ...st, pts: { ...pts }, complete: this.complete } } }, this.sid, this.B);
  }

  gotSet(view = this.view) {
    return new Set(layoutFor(this.sid).nodes.filter((n) => (counted(n) || n.kind === 'center') && webNodeInfo(view, n.id, this.sid)?.got).map((n) => n.id));
  }

  /** その点のときに開いているノードの数（周をまたいだ分も） */
  countAt(pts) {
    const view = this.makeView(pts);
    return (view?.lapsDone ?? 0) * webLapSize(this.sid) + this.gotSet(view).size;
  }

  /** 伸びていく先：ゾーンごとに、次に開くノードと、そこまでの割合 [{ id, from, v }] */
  nextNodes() {
    const L = layoutFor(this.sid);
    const at = (zone, kinds, i) => L.nodes.find((n) => n.zone === zone && n.i === i && kinds.includes(n.kind))?.id ?? null;
    const out = [];
    for (const b of this.view?.branches ?? []) {
      const cand = [];
      let lo = b.from ?? 0;
      if (b.next != null && b.stage !== ZONE_SIZE) cand.push({ need: b.next, id: b.stage < ZONE_SIZE ? at(b.id, ['major'], b.stage) : at(b.id, ['outer'], b.stage - ZONE_SIZE - 1) });   // ゾーンが伸びきった次の段は、ブリッジ（相手のゾーンしだい）なので、出さない
      for (const [list, kinds] of [[b.minors, ['minor']], [b.edges, ['edge']], [b.rims, ['rim', 'rimKey']]]) {
        (list ?? []).forEach((n, i) => {
          if (n?.need == null) return;
          if (n.got) lo = Math.max(lo, n.need); else cand.push({ need: n.need, id: at(b.id, kinds, i) });
        });
      }
      const c = cand.filter((x) => x.id && x.need > b.pts).sort((x, y) => x.need - y.need)[0];
      if (!c) continue;
      lo = Math.min(lo, b.pts);
      out.push({ id: c.id, from: weaveSource(this.sid, c.id, this.view), v: Math.max(0, Math.min(1, (b.pts - lo) / Math.max(1e-6, c.need - lo))) });
    }
    return out;
  }

  /**
   * 拍：いまの点へ、少し近づける。開くノードの数が、残りの拍に、ならされるように（開かない拍が続かない。開かない拍は、次のノードまでの途中まで、糸が伸びる）
   *   big：最後のひと拍（残りをぜんぶ）。戻り値：進んだか
   */
  beat(big = false) {
    this.n += 1;
    const live = webPoints(this.getP(), this.sid);
    const moved = BRANCH_IDS.some((b) => Math.abs(live.pts[b] - this.goal[b]) > 1e-6);
    if (big) {
      this.goal = { ...live.pts };
      this.full = true;
      return moved || live.complete !== this.complete;
    }
    if (!moved) return false;
    const rest = Math.max(2, this.beats - this.n + 1);   // 残りの拍（目安。最後のひと拍のぶんを、いつも残す）
    const nodes = this.countAt(live.pts) - this.countAt(this.goal);   // これから開くノード
    if (nodes <= 0) {   // もう開かない：次のノードまでの途中まで、糸だけ
      this.goal = Object.fromEntries(BRANCH_IDS.map((b) => [b, this.goal[b] + (live.pts[b] - this.goal[b]) / rest]));
      return true;
    }
    this.wait = this.wait > 0 ? this.wait : Math.max(1, Math.round(rest / nodes));   // 次のノードまでの拍の数（ノードが少ないとき：何拍かかけて、糸が伸びる）
    for (let k = Math.max(1, Math.floor(nodes / rest)); k > 0; k--) if (!this.towardNext(live.pts, 1 / this.wait)) break;
    this.wait -= 1;
    return true;
  }

  /** いちばん近いノードへ、そのゾーンの点だけを進める（share：そこまでの、どれだけ）。戻り値：進めたか */
  towardNext(to, share) {
    const base = this.countAt(this.goal);
    let best = null;
    for (const b of BRANCH_IDS) {
      const d = to[b] - this.goal[b];
      if (d < 1e-6) continue;
      const at = (u) => ({ ...this.goal, [b]: this.goal[b] + d * u });
      if (this.countAt(at(1)) <= base) continue;
      let [lo, hi] = [0, 1];
      for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (this.countAt(at(m)) > base) hi = m; else lo = m; }
      if (!best || d * hi < best.d) best = { b, d: d * hi };
    }
    if (!best) {   // 1 つのゾーンだけでは開かない（ブリッジ・次の周）：ぜんぶのゾーンを、少し
      this.goal = Object.fromEntries(BRANCH_IDS.map((b) => [b, this.goal[b] + (to[b] - this.goal[b]) * 0.5 * share]));
      return false;
    }
    this.goal = { ...this.goal, [best.b]: this.goal[best.b] + best.d * share };
    return true;
  }

  /** 映す広さ（中央からの半径）：開いたノードと、次に伸びる先が入るように */
  extent() {
    const L = layoutFor(this.sid);
    return Math.max(...[...this.got, ...this.next.map((f) => f.id)].map((id) => { const n = L.byId[id]; return n ? Math.hypot(n.x, n.y) + nodeRadius(n.kind) : 0; }), 1) + 14;
  }

  /** 絶頂が終わった：残りを、ぜんぶ見せる */
  finish() {
    if (!this.full) this.beat(true);
  }

  /** 残りの点（見せ終わっていない分） */
  left() {
    const live = webPoints(this.getP(), this.sid);
    return BRANCH_IDS.reduce((n, b) => n + Math.max(0, live.pts[b] - this.cur[b]), 0);
  }

  /** 見せ終わった（輪も消えた） */
  done() {
    return this.full && this.settled() && this.waveT >= WAVE_SEC;
  }

  settled() {
    return BRANCH_IDS.every((b) => this.cur[b] === this.goal[b]);
  }

  /** @returns {{ id: string, name: string }[]} このコマで開いたノード（音を鳴らすのに使う） */
  update(dt) {
    this.age += dt;
    for (const o of this.opened) o.t += dt;
    this.opened = this.opened.filter((o) => o.t < NAME_SEC);
    let fresh = [];
    let moved = false;
    if (!this.settled()) {
      const k = 1 - Math.exp(-EASE * dt);
      for (const b of BRANCH_IDS) {
        const d = this.goal[b] - this.cur[b];
        this.cur[b] = Math.abs(d) < 0.02 ? this.goal[b] : this.cur[b] + d * k;
      }
      moved = true;
    }
    if (this.full && this.settled() && this.waveT < 0) {   // ぜんぶ届いた：中央（魔性）も、ここで
      const live = webPoints(this.getP(), this.sid);
      if (this.complete !== live.complete) { this.complete = live.complete; moved = true; }
      this.waveT = 0;
    } else if (this.waveT >= 0) this.waveT += dt;
    if (moved) {
      const lap = this.view?.lap;
      this.view = this.makeView();
      const got = this.gotSet();
      const before = this.view?.lap === lap ? this.got : new Set();   // 次の周に入った：新しい周のノードから数える
      const ids = orderFromCenter(this.sid, [...got].filter((id) => !before.has(id)));
      fresh = ids.map((id, i) => ({ id, name: webNodeInfo(this.view, id, this.sid)?.node?.name ?? '', t: -i * GAP }));
      this.opened.push(...fresh);
      this.count += fresh.length;
      this.got = got;
      this.next = this.nextNodes();
    }
    return fresh;
  }
}

/** 次のノードへ伸びていく糸（v の所まで光り、先が明るい）。cam：drawWeb と同じ */
export function drawClimaxThreads(g, track, cam, color, time = 0) {
  g.save();
  g.lineCap = 'round';
  g.globalCompositeOperation = 'lighter';
  const a0 = g.globalAlpha;
  for (const f of track.next) {
    if (!f.from || f.v <= 0.02) continue;
    const e = edgeCurve(track.sid, f.from, f.id, cam);
    if (!e) continue;
    for (const [w, al, col] of [[7, 0.35, color], [2.4, 0.95, '#ffffff']]) {
      g.globalAlpha = a0 * al;
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      for (let j = 0; j <= 10; j++) {
        const q = e.at(f.v * (j / 10));
        if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y);
      }
      g.stroke();
    }
    const tip = e.at(f.v);
    g.globalAlpha = a0;
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(tip.x, tip.y, 2.4 + 0.6 * Math.sin(time * 5), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
