// File: src/ui/heroWebLossFx.js
// 自分（主人公）のスキルウェブのノードが無くなった（2026-12-11）。画面の左に、そのノードのまわりを拡大したウェブを出して、無くなるところを見せる。
//   mode：spill こぼれた（ひびが入って割れ、欠片が床へ落ちる）・absorb / taken 女の子に吸われた・拾われた（その子の色の糸で、右へ吸い出される）
//         rewrite 書き換えられた（その子の色に染まって、光が消える）
//   combat の 'heroWebLoss' { ids, before, mode, by: { name, color } } で積む。1 つずつ順に出す（重ならない）
//   2026-12-12 作り直し：割れる（パリン）のをやめて、吸い出される形に。
//     absorb / taken：ノードが脈打ちながら、色と光を吸い出されて縮み、しずくになって、右に出したその子のスキルウェブへ飛んでいき、
//                     「奪った力の枠」（無ければ真ん中）に宿る（その子の色で咲く）。どこへ行ったかが、ひと目で分かるように
//     spill：溶けて、しずくになって下へ垂れ落ちる（床にこぼれた）
import { fxImg, drawFxBox, drawNineSlice } from './fxImages.js';
import { drawWeb, layoutFor, nodeRadius, webNodeInfo, drawIcon, edgeCurve, edgeNeighbors } from './webDraw.js';
import { heroWebView, HERO_SEED, heroOpenCount } from '../battle/heroWeb.js';
import { drawShape } from './fxShapes.js';
import { treeView } from '../battle/skillTree.js';
import { SOCKET_ZONES } from '../battle/girlSockets.js';
import { drawPinchPair, drawFeet, drawLips, drawHandBack, drawHandFront } from './squeezeParts.js';

const W = 200;          // 枠の幅・高さ（論理 px）。2026-12-13：小さく（大きすぎて、主人公や女の子にかぶっていた）
const H = 176;
const ZOOM = W / 300;   // ウェブの寄り方も、枠に合わせて
const LIFE = 3.4;
const BREAK = 1.0;      // 割れる・吸われる瞬間（秒）
const MAX_QUEUE = 4;

const LOSS_SE = { spill: 'webAbsorbed', absorb: 'webAbsorbed', taken: 'webAbsorbed', rewrite: 'webRewrite' };
// 吸い出し（absorb / taken）の時間：吸われる → 飛ぶ → その子のウェブに宿る
const SUCK_END = 1.5;
const FLY_END = 2.35;
const PULL_LIFE = 5.4;   // 2026-12-13：4.4 → 5.4（宿ったあと、その子のウェブのほかのノードへ力が広がるのを見せる）
const SPREAD = 0.28;    // 広がる 1 歩ぶんの遅れ（秒）
const GW = 132;          // その子のウェブの枠（2026-12-13：小さく）
const GH = 150;
const GATHER = 0.3;      // 2026-12-13：出しはじめる前に待つ（同じときにこぼれた分を、1 枚にまとめる）
const isPulled = (m) => m === 'absorb' || m === 'taken';

export class HeroWebLossFx {
  constructor({ getP, getB = () => null, font = 'sans-serif', playSE = () => {} }) {
    this.getP = getP;
    this.getB = getB;
    this.font = font;
    this.playSE = playSE;
    this.queue = [];
    this.cur = null;
  }

  /** combat の 'heroWebLoss' */
  push({ ids = [], before = null, mode = 'spill', by = null, names = [], part = null, partColor = null }) {
    const L = layoutFor(HERO_SEED);
    const list = ids.filter((id) => L.byId[id]);
    if (!list.length) return;
    // 同じ相手・同じ形の続き（こぼれ が何粒も）：1 枚にまとめる
    //   2026-12-13：出ている最中でも、まだ割れる・吸われる前なら、そこへまとめる（2 つ以上は 1 枚に）
    const cur = this.cur && this.cur.age < 0.6 ? this.cur : null;
    const last = this.queue[this.queue.length - 1] ?? cur;
    if (last && last.mode === mode && (last.by?.name ?? '') === (by?.name ?? '')) {
      for (const id of list) if (!last.ids.includes(id)) last.ids.push(id);
      last.names.push(...names.filter((nm) => !last.names.includes(nm)));
      if (last === this.cur) { last.after = heroWebView(this.getP()); last.count1 = heroOpenCount(this.getP()); }
      return;
    }
    if (this.queue.length >= MAX_QUEUE) return;
    this.queue.push({ ids: [...list], before, mode, by, names: [...names], part, partColor, age: 0, wait: GATHER, shards: [], stream: [] });
  }

  clear() {
    this.queue = [];
    this.cur = null;
  }

  /** 出ている・出る順番を待っている（2026-12-13：選択肢の画面は、これが終わってから） */
  busy() {
    return Boolean(this.cur || this.queue.length);
  }

  update(dt) {
    if (!this.cur && this.queue.length && (this.queue[0].wait = (this.queue[0].wait ?? 0) - dt) <= 0) {
      this.cur = this.queue.shift();
      this.cur.after = heroWebView(this.getP());
      this.cur.count1 = heroOpenCount(this.getP());
      this.cur.life = isPulled(this.cur.mode) ? PULL_LIFE : LIFE;
      this.cur.girl = isPulled(this.cur.mode) ? this.girlOf(this.cur) : null;
    }
    const c = this.cur;
    if (!c) return;
    const prevAge = c.age;
    c.age += dt;
    const L = layoutFor(HERO_SEED);
    if (isPulled(c.mode)) {
      // 吸われはじめ：吸い取られる音。宿った瞬間：その子のウェブが一段進む音
      if (prevAge < 0.2 && c.age >= 0.2) this.playSE('webAbsorbed', { gain: 0.9, params: { k: Math.min(1, 0.5 + 0.2 * c.ids.length) } });
      if (prevAge < FLY_END && c.age >= FLY_END) this.playSE('enemyWebStep', { gain: 0.8, params: { step: 8 } });
      if (c.age >= c.life) this.cur = null;
      return;
    }
    if (prevAge < BREAK && c.age >= BREAK) {
      // 割れる瞬間：欠片（こぼれ）・吸い出しの粒（吸われた）
      for (const id of c.ids) {
        const n = L.byId[id];
        for (let k = 0; k < 22; k++) {
          const a = Math.random() * Math.PI * 2;
          c.shards.push({ id, x: n.x, y: n.y, vx: Math.cos(a) * (30 + Math.random() * 70), vy: Math.sin(a) * (30 + Math.random() * 50) - 40, r: Math.random() * 6, spin: (Math.random() - 0.5) * 10, s: 4 + Math.random() * 6, heart: k % 3 === 0 });
        }
      }
      // 2026-12-11：形ごとの音（core/lossSynth.js）：砕ける・吸い取られる・塗り替えられる
      this.playSE(LOSS_SE[c.mode] ?? 'webShatter', { gain: 0.9, params: { k: Math.min(1, 0.5 + 0.2 * c.ids.length) } });
    }
    for (const s of c.shards) s.r += s.spin * dt;
    if (c.age >= c.life) this.cur = null;
  }

  /** 吸い取った子のウェブ（宿る先のノード）。その子が分からなければ null（右上へ吸い出されるだけ） */
  girlOf(c) {
    const sid = c.by?.speciesId;
    const B = this.getB();
    if (!sid || !B) return null;
    let view = null;
    try { view = treeView(this.getP(), sid, B); } catch { return null; }
    const L = layoutFor(sid);
    if (!L?.nodes?.length) return null;
    // 宿った枠：girlSockets に、このノード（レアは r: を外した ID）が入っている枠
    const list = this.getP()?.girlSockets?.[sid] ?? [];
    const want = c.ids.map((id) => (id.startsWith('r:') ? id.slice(2) : id));
    const slot = list.findIndex((e) => e && want.includes(e.id));
    const land = slot >= 0 && L.byId[`${SOCKET_ZONES[slot]}S0`] ? `${SOCKET_ZONES[slot]}S0` : 'c';
    const ext = Math.max(...L.nodes.map((n) => Math.hypot(n.x, n.y) + nodeRadius(n.kind))) + 10;
    return { sid, view, L, land, ext };
  }

  /**
   * 2026-12-13：right・bottom を渡すと、右下に寄せる（その子のウェブの枠があれば、その分も含めて、右の端にそろえる）
   */
  draw(g, { x = 150, y = 250, right = null, bottom = null } = {}) {
    const c = this.cur;
    if (!c) return;
    if (right != null) x = right - W - (c.girl ? 8 + GW : 0);
    if (bottom != null) y = bottom - H;
    const L = layoutFor(HERO_SEED);
    const t = c.age;
    const life = c.life ?? LIFE;
    const a = Math.max(0, Math.min(1, t / 0.25, (life - t) / 0.4));
    if (a <= 0) return;
    const her = c.by?.color ?? '#ff4fa3';
    const accent = c.mode === 'spill' ? '#7fd8ff' : c.mode === 'rewrite' ? her : '#ff4fa3';
    const brk = isPulled(c.mode) ? SUCK_END : BREAK;
    const k = Math.max(0, Math.min(1, (t - brk) / 1.5));   // 無くなってからの進み
    g.save();
    g.globalAlpha = a;
    // 枠
    g.fillStyle = 'rgba(14, 8, 22, 0.86)';
    g.strokeStyle = accent;
    g.lineWidth = 2;
    g.shadowColor = accent;
    g.shadowBlur = 12;
    const frame = fxImg(c.mode === 'spill' ? 'panel_frame_cyan' : 'panel_frame_pink');   // 画像の枠（2026-12-13）
    if (frame) { g.shadowBlur = 0; drawNineSlice(g, frame, x - 3, y - 3, W + 6, H + 6, 64, 18); }
    else {
      g.beginPath();
      g.roundRect(x, y, W, H, 10);
      g.fill();
      g.stroke();
    }
    g.shadowBlur = 0;
    // 見出し
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.lineJoin = 'round';
    g.font = `900 11px ${this.font}`;
    g.fillStyle = '#9fd0ff';
    g.fillText('あなたのスキルウェブ', x + 9, y + 7);
    // 開いているノードの数（右上）
    {
      const n1 = c.count1 ?? 0;
      const n0 = n1 + c.ids.length;
      g.textAlign = 'right';
      g.font = `bold 11px ${this.font}`;
      g.fillStyle = t < (isPulled(c.mode) ? SUCK_END : BREAK) ? '#e8dcef' : '#ff9fc8';
      g.fillText(`${n0} → ${t < (isPulled(c.mode) ? SUCK_END : BREAK) ? n0 : n1}`, x + W - 9, y + 7);
      g.textAlign = 'left';
    }
    // ウェブ（無くなるノードのまわりを拡大）
    const cx = x + W / 2;
    const cy = y + 22 + (H - 66) / 2;
    const focus = c.ids.reduce((s, id) => ({ x: s.x + L.byId[id].x / c.ids.length, y: s.y + L.byId[id].y / c.ids.length }), { x: 0, y: 0 });
    const zoomIn = Math.min(1, t / 0.6);
    const sc = (0.22 + 0.36 * (1 - Math.pow(1 - zoomIn, 3))) * ZOOM * (c.ids.length > 2 ? 0.8 : 1);   // 近くまで寄る（ノードの壊れ方が見えるように）
    const ox = cx - focus.x * sc;
    const oy = cy - focus.y * sc;
    g.save();
    g.beginPath();
    g.roundRect(x + 5, y + 22, W - 10, H - 66, 8);
    g.clip();
    // 割れる前は、無くなる前のウェブ（糸も光っている）。割れたあとは、いまのウェブ
    const view = t < brk && c.before ? c.before : c.after;
    drawWeb(g, view, { x: ox, y: oy, scale: sc, seed: HERO_SEED });
    // 吸われた先：その子のウェブの枠（右）の、宿るノード。分からなければ、枠の右の端
    const gx = x + W + 8;
    const gy = y + (H - GH) / 2;
    this.land = c.girl ? this.girlLand(c.girl, gx, gy) : null;
    this.exit = this.land ?? { x: x + W + 30, y: y + 30 };
    const flights = [];
    for (const id of c.ids) {
      if (isPulled(c.mode)) flights.push(this.drawDrained(g, c, L.byId[id], ox, oy, sc, t, her));
      else if (c.mode === 'spill') this.drawLeak(g, c, L.byId[id], ox, oy, sc, t, k);
      else this.drawLost(g, c, L.byId[id], ox, oy, sc, t, her, accent, k);
    }
    g.restore();
    // その子のウェブ（吸われたノードが、どこへ行ったか）と、飛んでいくしずく（枠の外も通る）
    if (c.girl) this.drawGirlWeb(g, c, gx, gy, t, her);
    for (const f of flights) if (f) this.drawFlight(g, c, f, t, her);
    // 説明と、持っているノードの数
    const label = this.caption(c);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const fit = (text, max, min, weight) => { let size = max; g.font = `${weight} ${size}px ${this.font}`; while (size > min && g.measureText(text).width > W - 12) { size -= 1; g.font = `${weight} ${size}px ${this.font}`; } };
    fit(label, 12, 9, 900);
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(20, 0, 14, 0.95)';
    g.strokeText(label, cx, y + H - 26);
    g.fillStyle = c.mode === 'spill' ? '#d8f3ff' : '#ffd6ec';
    g.fillText(label, cx, y + H - 26);
    // なくしたノードの名前（2 つ以上は、並べて）
    const list = c.names.length ? c.names.map((nm) => `「${nm}」`).join('') : '';
    if (list) {
      let shown = list;
      fit(shown, 11, 9, 'bold');
      while (g.measureText(shown).width > W - 12 && shown.length > 4) shown = `${shown.slice(0, -2)}…`;
      g.fillStyle = t < brk ? '#e8dcef' : '#ff9fc8';
      g.fillText(shown, cx, y + H - 9);
    }
    g.restore();
  }

  caption(c) {
    const n = c.ids.length;
    const one = n > 1 ? `ノード ${n} つを、まとめて` : 'ノードを';
    const who = c.by?.name ?? '女の子';
    if (c.mode === 'spill') return n > 1 ? `ノードが ${n} つ、溶けてこぼれ落ちた……` : 'ノードが、溶けてこぼれ落ちた……';
    if (c.mode === 'rewrite') return `${one}、${who}の色に塗り替えられた`;
    if (c.mode === 'taken') return `${one}、${who}に拾われた……`;
    return `${one}、${who}に吸い取られた……`;
  }

  /** その子のウェブの枠の中で、宿るノードの画面の位置 */
  girlLand(gw, gx, gy) {
    const n = gw.L.byId[gw.land] ?? gw.L.byId.c ?? { x: 0, y: 0 };
    const cam = this.girlCam(gw, gx, gy);
    return { x: cam.x + n.x * cam.scale, y: cam.y + n.y * cam.scale, r: nodeRadius(n.kind ?? 'socket') * cam.scale, sc: cam.scale };
  }

  /** その子のウェブの見え方：宿る枠のあたりへ寄せて、大きめに（全体の 1.8 倍。宿る枠が、枠の真ん中寄りに来る） */
  girlCam(gw, gx, gy) {
    const n = gw.L.byId[gw.land] ?? { x: 0, y: 0 };
    const sc = (Math.min(GW - 12, GH - 44) / 2 / gw.ext) * 1.8;
    return { x: gx + GW / 2 - n.x * sc * 0.75, y: gy + 20 + (GH - 44) / 2 - n.y * sc * 0.75, scale: sc };
  }

  /** 右：吸い取った子のスキルウェブ。宿る枠は、しずくが届くまで空いたまま。届いたら、その子の色で咲く */
  drawGirlWeb(g, c, gx, gy, t, her) {
    const gw = c.girl;
    const inK = Math.max(0, Math.min(1, (t - 0.5) / 0.4));
    if (inK <= 0) return;
    const A0 = g.globalAlpha;
    g.save();
    g.globalAlpha = A0 * inK;
    g.fillStyle = 'rgba(24, 6, 20, 0.88)';
    g.strokeStyle = her;
    g.lineWidth = 2;
    g.shadowColor = her;
    g.shadowBlur = 12 + (t > FLY_END && t < FLY_END + 0.6 ? 16 * (1 - (t - FLY_END) / 0.6) : 0);
    const frame = fxImg('panel_frame_pink');
    if (frame) { g.shadowBlur = 0; drawNineSlice(g, frame, gx - 3, gy - 3, GW + 6, GH + 6, 64, 16); }
    else {
      g.beginPath();
      g.roundRect(gx, gy, GW, GH, 10);
      g.fill();
      g.stroke();
    }
    g.shadowBlur = 0;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.font = `900 10px ${this.font}`;
    g.fillStyle = her;
    let nm = c.by?.name ?? '女の子';
    const titleOf = (x) => `♡ ${x}のウェブ`;
    while (g.measureText(titleOf(nm)).width > GW - 14 && nm.length > 2) nm = `${nm.replace(/…$/, '').slice(0, -1)}…`;
    const title = titleOf(nm);
    g.fillText(title, gx + 7, gy + 6);
    const cam = this.girlCam(gw, gx, gy);
    g.save();
    g.beginPath();
    g.roundRect(gx + 4, gy + 20, GW - 8, GH - 44, 8);
    g.clip();
    const arrived = t >= FLY_END;
    drawWeb(g, gw.view, { x: cam.x, y: cam.y, scale: cam.scale, seed: gw.sid, hide: arrived || gw.land === 'c' ? undefined : new Set([gw.land]) });
    const L = this.land;
    if (L) {
      if (!arrived) {   // 待っている枠：その子の色の点線が、ゆっくり回る
        g.strokeStyle = her;
        g.lineWidth = 1.6;
        g.setLineDash([3, 3]);
        g.lineDashOffset = -t * 12;
        g.beginPath();
        g.arc(L.x, L.y, L.r + 5 + 2 * Math.sin(t * 6), 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      } else {          // 宿った：その子の色の輪が広がり、ハートが咲く
        const u = Math.min(1, (t - FLY_END) / 0.8);
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = A0 * inK * (1 - u);
        g.strokeStyle = her;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(L.x, L.y, L.r + 40 * (1 - Math.pow(1 - u, 2)), 0, Math.PI * 2);
        g.stroke();
        g.restore();
        for (let i = 0; i < 6; i++) {
          const a2 = (i / 6) * Math.PI * 2 + 0.3;
          const d = L.r + 6 + 22 * u;
          g.save();
          g.globalAlpha = A0 * inK * (1 - u);
          g.translate(L.x + Math.cos(a2) * d, L.y + Math.sin(a2) * d);
          drawShape(g, 'heart', 4, i % 2 ? her : '#ff7ab8');
          g.restore();
        }
        g.save();
        g.globalAlpha = A0 * inK * Math.max(0.35, 1 - u);
        g.shadowColor = her;
        g.shadowBlur = 14;
        g.strokeStyle = '#7ff0ff';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(L.x, L.y, L.r + 3, 0, Math.PI * 2);
        g.stroke();
        g.restore();
        this.drawSpread(g, c, cam, t - FLY_END - 0.35, her, A0 * inK);
      }
    }
    g.restore();
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = `bold 10px ${this.font}`;
    g.fillStyle = arrived ? '#ffd6ec' : '#d9b3c9';
    const spread = t >= FLY_END + 0.35 + SPREAD;
    const note = arrived ? (spread ? 'ほかのノードも育つ……' : gw.land === 'c' ? 'この子の力になった' : '「奪った力の枠」に宿った') : '吸い取られていく……';
    g.fillText(note, gx + GW / 2, gy + GH - 14);
    if (arrived && gw.land !== 'c') {
      g.font = `9px ${this.font}`;
      g.fillStyle = '#b9a0c8';
      g.fillText('祭壇で取り返せる', gx + GW / 2, gy + GH - 3);
    }
    g.restore();
  }

  /**
   * 吸い出される（absorb / taken）：割れない。ノードが脈打ちながら、色と光を吸い出されて縮む（吸うたびに、きゅっと縮む）。
   *   つながった糸は、出口の方へ引かれて細くなり、ほどけて消える。吸い出された光の粒は、出口へ流れていく。
   *   吸われきったら、ノードはしずくになって飛び立つ（drawFlight）。あとには、色の抜けた空の枠が残る
   * @returns 飛び立つ位置（枠の外へ描くため）
   */
  drawDrained(g, c, n, ox, oy, sc, t, her) {
    const A0 = g.globalAlpha;
    const px = ox + n.x * sc;
    const py = oy + n.y * sc;
    const r = nodeRadius(n.kind) * sc;
    const info = webNodeInfo(c.before ?? c.after, n.id, HERO_SEED);
    const view0 = c.before ?? c.after;
    const nbs = edgeNeighbors(HERO_SEED, n.id).filter((id) => id === 'c' || webNodeInfo(view0, id, HERO_SEED)?.got);
    const cam = { x: ox, y: oy, scale: sc };
    const ex = this.exit.x;
    const ey = this.exit.y;
    const ang = Math.atan2(ey - py, ex - px);
    const suck = Math.min(1, t / SUCK_END);                      // 吸われた割合
    const gulp = Math.pow(Math.max(0, Math.sin(t * 9)), 6);      // 吸うたびの、きゅっ
    g.save();
    // 糸：出口へ引かれて細くなり、ほどけて消える
    for (const id of nbs) {
      const e = edgeCurve(HERO_SEED, id, n.id, cam);
      if (!e) continue;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = her;
      g.lineCap = 'round';
      g.lineWidth = 2.4 * (1 - 0.8 * suck);
      g.globalAlpha = A0 * 0.85 * (1 - suck * 0.9);
      g.beginPath();
      for (let j = 0; j <= 14; j++) {
        const u = j / 14;
        const q = e.at(u);
        const pull = u * u * suck * 14;
        const qx = q.x + Math.cos(ang) * pull;
        const qy = q.y + Math.sin(ang) * pull;
        if (j) g.lineTo(qx, qy); else g.moveTo(qx, qy);
      }
      g.stroke();
      // 糸を伝って、根元から光が吸い寄せられていく
      for (let i = 0; i < 3; i++) {
        const u = ((t * 1.4 + i / 3) % 1);
        const q = e.at(u);
        g.globalAlpha = A0 * (1 - suck) * Math.sin(u * Math.PI);
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(q.x, q.y, 1.6, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    if (t < SUCK_END) {
      // 吸い出しの流れ：ノードから出口へ、その子の色と白の粒が、渦を巻いて流れる（出口は枠の外。枠の中だけ見える）
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 16; i++) {
        const u = ((i / 16) + t * 1.3) % 1;
        const d = Math.hypot(ex - px, ey - py) * u;
        const sw = Math.sin(u * 14 - t * 10) * 7 * (1 - u);
        const qx = px + Math.cos(ang) * d - Math.sin(ang) * sw;
        const qy = py + Math.sin(ang) * d + Math.cos(ang) * sw;
        g.globalAlpha = A0 * (0.3 + 0.7 * Math.min(1, t / 0.4)) * (1 - u) * 0.9;
        g.fillStyle = i % 3 ? her : '#ffffff';
        g.beginPath();
        g.arc(qx, qy, (i % 3 ? 2.4 : 1.6) * (1 - u * 0.5), 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      // ノード：吸われるたびに、きゅっと縮み、出口の方へ伸びる。色が抜けていく
      const size = 1 - 0.45 * suck - 0.1 * gulp;
      g.save();
      g.translate(px, py);
      g.rotate(ang);
      g.scale(size * (1 + 0.3 * suck + 0.15 * gulp), size * (1 - 0.1 * suck));
      g.shadowColor = her;
      g.shadowBlur = 14 + 10 * gulp;
      g.fillStyle = '#3a0d1c';
      g.strokeStyle = her;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
      g.globalAlpha = A0 * (1 - 0.6 * suck);
      drawIcon(g, info?.icon, px, py, r * 0.62 * size, info?.color ?? '#ffffff');
      g.globalAlpha = A0;
      // 目印の輪（その子の色で、ノードを包む吸い口）
      g.strokeStyle = her;
      g.lineWidth = 1.6;
      g.globalAlpha = A0 * (0.4 + 0.4 * gulp);
      g.beginPath();
      g.arc(px, py, r * size + 5 + 4 * (1 - gulp), 0, Math.PI * 2);
      g.stroke();
      g.restore();
      this.drawSqueeze(g, c, px, py, r, t, gulp, Math.min(1, t / 0.3, (SUCK_END - t) / 0.25), her);
      return null;
    }
    // 吸われたあと：色の抜けた、空の枠（点線が、ゆっくり回る）
    const k = Math.min(1, (t - SUCK_END) / 1.2);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.beginPath();
    g.arc(px, py, r * 0.95, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = A0 * 0.7;
    g.setLineDash([3, 4]);
    g.lineDashOffset = -t * 10;
    g.strokeStyle = 'rgba(220, 200, 235, 0.8)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    void k;
    g.restore();
    return { x: px, y: py, r };
  }

  /**
   * ノードを、その子のチャームポイントで搾る（2026-12-13。ui/squeezeParts.js の絵）：胸・お尻は左右から挟み、口は吸いつき、足は挟み、手は握る。
   *   press：吸うたびの、きゅっ（0〜1）。搾るたび、ノードの上から、しずくが、ぴゅっ
   */
  drawSqueeze(g, c, px, py, r, t, press, k, color) {
    if (!c.part || !(k > 0)) return;
    const A0 = g.globalAlpha;
    const H = Math.max(60, r * 5.5) * (c.ids.length > 2 ? 0.75 : 1);   // 小窓のノードは小さいので、部位は大きめに（ノードをまるごと挟みこむ）
    const o = { cx: px, cy: py, top: py - H / 2, H, gw: r * 2, press, k, color: c.partColor ?? color };
    g.save();
    g.globalAlpha = A0 * k;
    if (c.part === 'bust' || c.part === 'hip') drawPinchPair(g, c.part, o);
    else if (c.part === 'mouth') drawLips(g, o);
    else if (c.part === 'foot') drawFeet(g, o);
    else { drawHandBack(g, o); drawHandFront(g, o); }
    // しずく：ノードの上から、ぴゅっ
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const u = (t * 2.2 + i / 6) % 1;
      g.globalAlpha = A0 * k * (1 - u) * 0.9;
      g.fillStyle = i % 2 ? '#ffffff' : (c.partColor ?? color);
      g.beginPath();
      g.ellipse(px + Math.sin(i * 2.3) * 7 * u, py - H * 0.45 - u * 22, 1.8, 2.6, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /**
   * 宿ったあと（2026-12-13）：吸った力が、その子のウェブの糸を伝って、ほかのノードへ広がる（1 歩ずつ、SPREAD 秒おき。2 歩まで）。
   *   届いたノードは、その子の色の輪が、ぐるっと満ちていく（育っていく）
   */
  drawSpread(g, c, cam, t0, her, A) {
    const gw = c.girl;
    if (!gw || t0 <= 0) return;
    const L = gw.L;
    const hops = [];
    const seen = new Set([gw.land]);
    let ring = [gw.land];
    for (let d = 1; d <= 2; d++) {
      const next = [];
      for (const a of ring) for (const b of edgeNeighbors(gw.sid, a)) if (!seen.has(b) && L.byId[b]) { seen.add(b); next.push(b); hops.push({ from: a, to: b, d }); }
      ring = next.slice(0, 6);
      if (hops.length >= 8) break;
    }
    g.save();
    for (const [i, h] of hops.slice(0, 8).entries()) {
      const u = (t0 - SPREAD * (h.d - 1) - 0.05 * i) / 0.55;
      if (u <= 0) continue;
      const e = edgeCurve(gw.sid, h.from, h.to, cam);
      const n = L.byId[h.to];
      const nx = cam.x + n.x * cam.scale;
      const ny = cam.y + n.y * cam.scale;
      const nr = nodeRadius(n.kind) * cam.scale;
      // 糸を伝う光の粒
      if (u < 1 && e) {
        const q0 = e.at(u);   // edgeCurve は from → to
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = A * 0.9;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(q0.x, q0.y, 2.2, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = A * 0.5;
        g.fillStyle = her;
        g.beginPath();
        g.arc(q0.x, q0.y, 4.2, 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = 'source-over';
        continue;
      }
      // 届いた：輪が満ちていく・ふわっと光る
      const f = Math.min(1, (u - 1) / 0.8);
      g.globalAlpha = A;
      g.strokeStyle = her;
      g.lineWidth = 2;
      g.shadowColor = her;
      g.shadowBlur = 8;
      g.beginPath();
      g.arc(nx, ny, nr + 2.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (0.25 + 0.5 * f) * (h.d === 1 ? 1 : 0.7));
      g.stroke();
      g.shadowBlur = 0;
      if (f < 1) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = A * (1 - f) * 0.7;
        g.fillStyle = her;
        g.beginPath();
        g.arc(nx, ny, nr + 6 * f, 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = A * (1 - f);
        g.save();
        g.translate(nx + nr * 0.7, ny - nr - 6 * f);
        drawShape(g, 'heart', 3, '#ffd6ec');
        g.restore();
      }
    }
    g.restore();
  }

  /** 吸われきったノードが、しずくになって、その子のウェブの宿る枠へ飛んでいく（枠の外も通る） */
  drawFlight(g, c, f, t, her) {
    if (t < SUCK_END || t > FLY_END + 0.05) return;
    const u = Math.min(1, (t - SUCK_END) / (FLY_END - SUCK_END));
    const e = easeInOut(u);
    const to = this.exit;
    const ctl = { x: (f.x + to.x) / 2, y: Math.min(f.y, to.y) - 70 };
    const at = (v) => ({ x: (1 - v) * (1 - v) * f.x + 2 * (1 - v) * v * ctl.x + v * v * to.x, y: (1 - v) * (1 - v) * f.y + 2 * (1 - v) * v * ctl.y + v * v * to.y });
    const q = at(e);
    const q2 = at(Math.min(1, e + 0.04));
    const A0 = g.globalAlpha;
    g.save();
    // 通ったあとの、その子の色の光の尾とハート
    g.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= 10; i++) {
      const v = Math.max(0, e - i * 0.035);
      const p = at(v);
      g.globalAlpha = A0 * (1 - i / 11) * 0.8;
      g.fillStyle = i % 2 ? her : '#ffffff';
      g.beginPath();
      g.arc(p.x, p.y, 3.2 * (1 - i / 12), 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const v = Math.max(0, e - 0.12 - i * 0.1);
      const p = at(v);
      g.save();
      g.globalAlpha = A0 * (1 - u) * 0.9;
      g.translate(p.x + Math.sin(t * 8 + i) * 5, p.y);
      drawShape(g, 'heart', 3.5 + i, i % 2 ? '#ff7ab8' : her);
      g.restore();
    }
    // しずく（先が、行き先の方へ伸びる）
    const ang = Math.atan2(q2.y - q.y, q2.x - q.x);
    const rr = Math.max(4, f.r * 0.6);
    g.globalAlpha = A0;
    g.translate(q.x, q.y);
    const dropImg = fxImg('node_drop_drain');
    if (dropImg) {   // 画像のしずく：結晶の頭が行き先へ、尾がうしろへ
      g.rotate(ang + Math.PI / 2);
      g.shadowColor = her;
      g.shadowBlur = 14;
      drawFxBox(g, dropImg, 0, -rr * 1.2, rr * 6, 0.5, 0.3);
      g.restore();
      return;
    }
    g.rotate(ang);
    g.shadowColor = her;
    g.shadowBlur = 16;
    g.fillStyle = her;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-rr * 2.2, 0);
    g.quadraticCurveTo(-rr * 0.6, -rr, 0, -rr);
    g.arc(0, 0, rr, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(-rr * 0.6, rr, -rr * 2.2, 0);
    g.fill();
    g.stroke();
    g.restore();
  }

  /** こぼれた（spill）：割れない。溶けて、しずくになって、下へ垂れ落ちる（床へ） */
  drawLeak(g, c, n, ox, oy, sc, t, k) {
    const A0 = g.globalAlpha;
    const px = ox + n.x * sc;
    const py = oy + n.y * sc;
    const r = nodeRadius(n.kind) * sc;
    const info = webNodeInfo(c.before ?? c.after, n.id, HERO_SEED);
    const col = '#7fd8ff';
    g.save();
    if (t < BREAK) {
      // 溶けていく：下がふくらんで垂れさがり、しずくが育つ
      const m = Math.min(1, t / BREAK);
      g.shadowColor = col;
      g.shadowBlur = 12;
      g.fillStyle = '#1c2a3a';
      g.strokeStyle = col;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(px - r, py);
      g.arc(px, py, r, Math.PI, 0);
      g.bezierCurveTo(px + r, py + r * (0.8 + 0.8 * m), px + r * 0.3, py + r * (1 + 1.4 * m), px, py + r * (1 + 1.6 * m));
      g.bezierCurveTo(px - r * 0.3, py + r * (1 + 1.4 * m), px - r, py + r * (0.8 + 0.8 * m), px - r, py);
      g.fill();
      g.stroke();
      g.shadowBlur = 0;
      g.globalAlpha = A0 * (1 - 0.5 * m);
      drawIcon(g, info?.icon, px, py - r * 0.1 * m, r * 0.6, info?.color ?? '#ffffff');
      g.restore();
      g.globalAlpha = A0;
      this.drawSqueeze(g, c, px, py, r, t, Math.pow(Math.max(0, Math.sin(t * 9)), 6), Math.min(1, t / 0.25, (BREAK - t) / 0.2), c.partColor ?? col);
      return;
    }
    const dt = t - BREAK;
    // 空いた枠（点線）
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.beginPath();
    g.arc(px, py, r * 0.95, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = A0 * 0.7;
    g.setLineDash([3, 4]);
    g.lineDashOffset = -dt * 10;
    g.strokeStyle = col;
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    // 落ちていくしずくと、小さなしずく
    for (let i = 0; i < 4; i++) {
      const d = Math.max(0, dt - i * 0.12);
      if (d <= 0) continue;
      const y2 = py + r + 0.5 * 420 * d * d;
      const rr = (i ? 2.5 : Math.max(4, r * 0.55)) * (1 - 0.3 * k);
      g.globalAlpha = A0 * Math.max(0, 1 - k);
      const li = i ? null : fxImg('node_drop_spill');
      if (li) {   // 画像のしずく：結晶が下、尾が上へ（落ちていく）
        g.save();
        g.translate(px, y2);
        g.rotate(Math.PI);
        drawFxBox(g, li, 0, 0, rr * 6, 0.5, 0.3);
        g.restore();
        continue;
      }
      g.fillStyle = i ? '#bfeeff' : col;
      g.beginPath();
      g.moveTo(px + (i - 1.5) * 3, y2 - rr * 2.2);
      g.quadraticCurveTo(px + (i - 1.5) * 3 + rr, y2 - rr * 0.4, px + (i - 1.5) * 3, y2 + rr);
      g.quadraticCurveTo(px + (i - 1.5) * 3 - rr, y2 - rr * 0.4, px + (i - 1.5) * 3, y2 - rr * 2.2);
      g.fill();
    }
    g.restore();
  }

  /**
   * 無くなるノード（2026-12-11 凝らした）：
   *   割れる前：つながった糸がふるえて光り（ぴんと張る）、ノードは脈打ち、ひびから光が漏れる。吸われる・拾われるときは、糸が出口の方へ引っぱられる。
   *             書き換えは、その子の色が、ノードから糸を伝って外へしみ出していく
   *   割れた瞬間：衝撃の輪と、白い光
   *   割れたあと：切れた糸が、相手のノードの方へ縮んで垂れさがる。こぼれは欠片（きらめきつき）が床へ・空いた穴のふちが、くすぶる。
   *             吸われたは、その子の色の螺旋の中を、しずく形に伸びたノードが右上へ。書き換えは、染まったまま光が消える
   */
  drawLost(g, c, n, ox, oy, sc, t, her, accent, k) {
    const A0 = g.globalAlpha;   // 枠の出入りの透明度（上書きせず、これに掛ける）
    const px = ox + n.x * sc;
    const py = oy + n.y * sc;
    const r = nodeRadius(n.kind) * sc;
    const info = webNodeInfo(c.before ?? c.after, n.id, HERO_SEED);
    const view0 = c.before ?? c.after;
    const nbs = edgeNeighbors(HERO_SEED, n.id).filter((id) => id === 'c' || webNodeInfo(view0, id, HERO_SEED)?.got);
    const cam = { x: ox, y: oy, scale: sc };
    const exitX = this.exit?.x ?? px + 120;
    const exitY = this.exit?.y ?? py - 90;
    const pulled = c.mode === 'absorb' || c.mode === 'taken';
    g.save();
    if (t < BREAK) {
      const tense = Math.min(1, t / BREAK);
      // 糸：ふるえて光る（ぴんと張る）。吸われるときは、出口の方へ引っぱられる
      for (const id of nbs) {
        const e = edgeCurve(HERO_SEED, id, n.id, cam);
        if (!e) continue;
        const pull = pulled ? { x: (exitX - px) * 0.05 * tense, y: (exitY - py) * 0.05 * tense } : { x: 0, y: 0 };
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.strokeStyle = c.mode === 'rewrite' ? her : accent;
        g.lineCap = 'round';
        for (const [w, al] of [[7, 0.18], [2.2, 0.85]]) {
          g.lineWidth = w;
          g.globalAlpha = A0 * (al * (0.4 + 0.6 * tense));
          g.beginPath();
          for (let j = 0; j <= 14; j++) {
            const u = j / 14;
            const q = e.at(u);
            const amp = 3.2 * tense * Math.sin(u * Math.PI) * Math.sin(t * 46 + u * 9);   // ふるえ
            const dx = e.pb.x - e.pa.x;
            const dy = e.pb.y - e.pa.y;
            const d = Math.hypot(dx, dy) || 1;
            const qx = q.x - (dy / d) * amp + pull.x * u;
            const qy = q.y + (dx / d) * amp + pull.y * u;
            if (j) g.lineTo(qx, qy); else g.moveTo(qx, qy);
          }
          g.stroke();
        }
        g.restore();
        // 書き換え：その子の色が、糸を伝って外へ（ノード側から）
        if (c.mode === 'rewrite' && t > 0.3) {
          const u1 = Math.min(1, (t - 0.3) / 0.65);
          g.save();
          g.strokeStyle = her;
          g.lineWidth = 4;
          g.lineCap = 'round';
          g.shadowColor = her;
          g.shadowBlur = 10;
          g.beginPath();
          for (let j = 0; j <= 12; j++) {
            const q = e.at(1 - u1 * (j / 12));
            if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y);
          }
          g.stroke();
          const tip = e.at(1 - u1);
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.arc(tip.x, tip.y, 2.5, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      }
      // ノード：脈打つ（吸われるときは、出口の方へ少し伸びる）
      const beat = 1 + 0.12 * Math.sin(t * 16) * Math.min(1, t / 0.4);
      const ang = Math.atan2(exitY - py, exitX - px);
      g.save();
      g.translate(px, py);
      if (pulled) { g.rotate(ang); g.scale(1 + 0.35 * tense, 1 - 0.12 * tense); g.rotate(-ang); }
      g.shadowColor = accent;
      g.shadowBlur = 16;
      g.fillStyle = '#3a0d1c';
      g.strokeStyle = c.mode === 'rewrite' && t > 0.5 ? her : '#ff2a3d';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, r * beat, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.shadowBlur = 0;
      g.restore();
      drawIcon(g, info?.icon, px, py, r * 0.62 * beat, info?.color ?? '#ffffff');
      // 目印の輪（せばまってくる）
      g.globalAlpha *= 0.8;
      g.strokeStyle = accent;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(px, py, r + 6 + 22 * (1 - Math.min(1, t / 0.7)), 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = A0;
      // ひび（後半）と、そこから漏れる光
      const crack = Math.max(0, (t - 0.45) / 0.55);
      if (crack > 0 && c.mode !== 'rewrite') {
        g.save();
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 5; i++) {
          const a0 = i * 1.37 + 0.4;
          g.globalAlpha = A0 * (0.5 * crack);
          g.strokeStyle = accent;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(px + Math.cos(a0) * r * 0.9, py + Math.sin(a0) * r * 0.9);
          g.lineTo(px + Math.cos(a0) * r * (1 + 1.4 * crack), py + Math.sin(a0) * r * (1 + 1.4 * crack));
          g.stroke();
        }
        g.restore();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const a1 = i * 1.7 + 0.4;
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px + Math.cos(a1) * r * crack * 0.6, py + Math.sin(a1) * r * crack * 0.6);
          g.lineTo(px + Math.cos(a1 + 0.4) * r * crack * 1.05, py + Math.sin(a1 + 0.4) * r * crack * 1.05);
          g.stroke();
        }
      }
      if (c.mode === 'rewrite' && t > 0.5) {   // 書き換え：その子の色が、外からしみこむ（ぎざぎざの輪がゆらぐ）
        const u2 = Math.min(1, (t - 0.5) / 0.5);
        g.globalAlpha = A0 * (u2 * 0.85);
        g.fillStyle = her;
        g.beginPath();
        g.arc(px, py, r * u2, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = A0 * (u2);
        g.strokeStyle = her;
        g.lineWidth = 1.5;
        g.beginPath();
        for (let j = 0; j <= 24; j++) {
          const a2 = (j / 24) * Math.PI * 2;
          const rr = r * (1.35 + 0.18 * Math.sin(a2 * 7 + t * 20));
          if (j) g.lineTo(px + Math.cos(a2) * rr, py + Math.sin(a2) * rr); else g.moveTo(px + Math.cos(a2) * rr, py + Math.sin(a2) * rr);
        }
        g.closePath();
        g.stroke();
      }
      g.restore();
      return;
    }
    const dt = t - BREAK;
    // 割れた瞬間：衝撃の輪と、白い光
    if (dt < 0.6) {
      const u = dt / 0.6;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = A0 * ((1 - u) * 0.9);
      g.strokeStyle = c.mode === 'rewrite' ? her : accent;
      g.lineWidth = 3 * (1 - u) + 1;
      g.beginPath();
      g.arc(px, py, r + 70 * (1 - Math.pow(1 - u, 2)), 0, Math.PI * 2);
      g.stroke();
      if (dt < 0.18) {
        g.globalAlpha = A0 * (1 - dt / 0.18);
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(px, py, r * 1.8, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    // 切れた糸：相手のノードの方へ縮んで、垂れさがる（書き換えは、糸はつながったまま、その子の色に）
    for (const id of nbs) {
      const e = edgeCurve(HERO_SEED, id, n.id, cam);
      if (!e) continue;
      g.save();
      g.lineCap = 'round';
      if (c.mode === 'rewrite') {
        g.globalAlpha = A0 * (1 - 0.7 * k);
        g.strokeStyle = her;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(e.pa.x, e.pa.y);
        g.quadraticCurveTo(e.c.x, e.c.y, e.pb.x, e.pb.y);
        g.stroke();
        g.restore();
        continue;
      }
      const shrink = 0.55 + 0.4 * Math.min(1, dt / 0.35);   // 根元から 45%〜5% まで縮む
      const len = 1 - shrink;
      const droop = 26 * Math.min(1, dt / 0.8);
      g.globalAlpha = A0 * (Math.max(0, 1 - k * 0.9));
      g.strokeStyle = accent;
      g.lineWidth = 2;
      g.beginPath();
      for (let j = 0; j <= 10; j++) {
        const u = (j / 10) * len;
        const q = e.at(u);
        const sway = Math.sin(dt * 9 + j * 0.6) * 4 * (j / 10) * (1 - k);
        if (j) g.lineTo(q.x + sway, q.y + droop * (j / 10) * (j / 10)); else g.moveTo(q.x, q.y);
      }
      g.stroke();
      // 切れ口の、ちりちりした火花
      const tip = e.at(len);
      g.fillStyle = '#ffffff';
      g.globalAlpha *= 0.8;
      g.beginPath();
      g.arc(tip.x + Math.sin(dt * 9 + 6) * 4 * (1 - k), tip.y + droop, 1.8, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    if (c.mode === 'rewrite') {
      // その子の色に染まったまま、光が消えていく（閉じた）。上に、その子の印のハート
      g.globalAlpha *= 1 - 0.6 * k;
      g.fillStyle = her;
      g.shadowColor = her;
      g.shadowBlur = 14 * (1 - k);
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.translate(px, py);
      drawShape(g, 'heart', r * 0.7, '#ffffff');
      g.restore();
      return;
    }
    // 空いた穴：暗いくぼみと、くすぶるふち（ゆっくり回る点線）
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.beginPath();
    g.arc(px, py, r * 0.95, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = A0 * (0.75);
    g.setLineDash([3, 4]);
    g.lineDashOffset = -dt * 14;
    g.strokeStyle = c.mode === 'spill' ? '#7fd8ff' : her;
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = A0 * (0.35 + 0.25 * Math.sin(dt * 5));
    g.strokeStyle = '#ff6a3d';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(px, py, r * 0.8, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    g.globalAlpha = A0;
    if (c.mode === 'spill') {
      // 欠片が、くるくる回りながら床へ落ちていく（ときどき、きらっと光る）。赤いしずくも
      for (const s2 of c.shards) {
        if (s2.id !== n.id) continue;
        g.save();
        g.globalAlpha = A0 * (Math.max(0, 1 - k));
        const sx = px + s2.vx * dt * 0.6;
        const sy = py + s2.vy * dt * 0.6 + 0.5 * 260 * dt * dt;
        g.translate(sx, sy);
        g.rotate(s2.r);
        if (s2.heart) drawShape(g, 'heart', s2.s, '#ff6fb5');
        else {
          g.fillStyle = '#ff2a3d';
          g.beginPath();
          g.moveTo(-s2.s * 0.6, -s2.s * 0.3);
          g.lineTo(s2.s * 0.5, -s2.s * 0.5);
          g.lineTo(s2.s * 0.2, s2.s * 0.5);
          g.closePath();
          g.fill();
          if (Math.sin(dt * 14 + s2.spin * 3) > 0.7) {   // きらっ
            g.fillStyle = '#ffffff';
            g.fillRect(-1, -s2.s * 0.6, 2, s2.s * 1.2);
            g.fillRect(-s2.s * 0.6, -1, s2.s * 1.2, 2);
          }
        }
        g.restore();
      }
    } else {
      // 吸われた：その子の色の螺旋の中を、しずく形に伸びたノードが右上へ
      const ctl = { x: (px + exitX) / 2 + 30, y: Math.max(py, exitY) + 20 };
      const bez = (u) => ({ x: (1 - u) * (1 - u) * px + 2 * (1 - u) * u * ctl.x + u * u * exitX, y: (1 - u) * (1 - u) * py + 2 * (1 - u) * u * ctl.y + u * u * exitY });
      g.strokeStyle = her;
      g.lineWidth = 2;
      g.globalAlpha = A0 * (Math.max(0, 1 - k) * 0.8);
      g.beginPath();
      g.moveTo(px, py);
      g.quadraticCurveTo(ctl.x, ctl.y, exitX, exitY);
      g.stroke();
      // 螺旋：道に巻きつく、その子の色の粒
      for (let i = 0; i < 18; i++) {
        const u = ((i / 18) + dt * 0.9) % 1;
        const q = bez(u);
        const sp = Math.sin(u * 22 - dt * 12) * 9 * (1 - u * 0.5);
        g.globalAlpha = A0 * (Math.max(0, (1 - k) * (0.4 + 0.6 * Math.sin(u * Math.PI))));
        g.fillStyle = i % 3 ? her : '#ffffff';
        g.beginPath();
        g.arc(q.x, q.y + sp, i % 3 ? 2.2 : 1.6, 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < 10; i++) {
        const u = Math.min(1, Math.max(0, k * 1.4 - i * 0.05));
        if (u <= 0 || u >= 1) continue;
        const q = bez(u);
        g.save();
        g.globalAlpha = A0 * (1 - u);
        g.translate(q.x, q.y);
        drawShape(g, i % 2 ? 'heart' : 'star', 4 + (i % 3), i % 2 ? her : '#ff2a3d');
        g.restore();
      }
      // ノード：しずく形に伸びて、小さくなりながら吸われていく
      const u = Math.min(1, k * 1.2);
      const q = bez(u);
      const q2 = bez(Math.min(1, u + 0.05));
      const ang = Math.atan2(q2.y - q.y, q2.x - q.x);
      g.save();
      g.globalAlpha = A0 * (1 - u);
      g.translate(q.x, q.y);
      g.rotate(ang);
      const rr = r * (1 - 0.7 * u);
      g.fillStyle = '#3a0d1c';
      g.strokeStyle = her;
      g.lineWidth = 2.5;
      g.shadowColor = her;
      g.shadowBlur = 12;
      g.beginPath();
      g.moveTo(rr * (1.6 + 1.4 * u), 0);   // 先が、出口の方へ伸びる
      g.quadraticCurveTo(rr * 0.6, -rr, 0, -rr);
      g.arc(0, 0, rr, -Math.PI / 2, Math.PI / 2, true);
      g.quadraticCurveTo(rr * 0.6, rr, rr * (1.6 + 1.4 * u), 0);
      g.fill();
      g.stroke();
      g.restore();
    }
    g.restore();
  }
}

const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
