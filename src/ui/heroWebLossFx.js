// File: src/ui/heroWebLossFx.js
// 自分（主人公）のスキルウェブのノードが無くなった（2026-12-11）。画面の左に、そのノードのまわりを拡大したウェブを出して、無くなるところを見せる。
//   mode：spill こぼれた（ひびが入って割れ、欠片が床へ落ちる）・absorb / taken 女の子に吸われた・拾われた（その子の色の糸で、右へ吸い出される）
//         rewrite 書き換えられた（その子の色に染まって、光が消える）
//   combat の 'heroWebLoss' { ids, before, mode, by: { name, color } } で積む。1 つずつ順に出す（重ならない）
import { drawWeb, layoutFor, nodeRadius, webNodeInfo, drawIcon } from './webDraw.js';
import { heroWebView, HERO_SEED, heroOpenCount } from '../battle/heroWeb.js';
import { drawShape } from './fxShapes.js';

const W = 250;          // 枠の幅・高さ（論理 px）
const H = 230;
const LIFE = 3.4;
const BREAK = 1.0;      // 割れる・吸われる瞬間（秒）
const MAX_QUEUE = 4;

const LOSS_SE = { spill: 'webShatter', absorb: 'webAbsorbed', taken: 'webAbsorbed', rewrite: 'webRewrite' };

export class HeroWebLossFx {
  constructor({ getP, font = 'sans-serif', playSE = () => {} }) {
    this.getP = getP;
    this.font = font;
    this.playSE = playSE;
    this.queue = [];
    this.cur = null;
  }

  /** combat の 'heroWebLoss' */
  push({ ids = [], before = null, mode = 'spill', by = null, names = [] }) {
    const L = layoutFor(HERO_SEED);
    const list = ids.filter((id) => L.byId[id]);
    if (!list.length) return;
    // 同じ相手・同じ形の続き（こぼれ が何粒も）：1 枚にまとめる
    const last = this.queue[this.queue.length - 1];   // まだ出ていない分だけ（出ている最中のものは、絵が決まっている）
    if (last && last.mode === mode && (last.by?.name ?? '') === (by?.name ?? '')) {
      for (const id of list) if (!last.ids.includes(id)) last.ids.push(id);
      last.names.push(...names);
      return;
    }
    if (this.queue.length >= MAX_QUEUE) return;
    this.queue.push({ ids: [...list], before, mode, by, names: [...names], age: 0, shards: [], stream: [] });
  }

  clear() {
    this.queue = [];
    this.cur = null;
  }

  update(dt) {
    if (!this.cur && this.queue.length) {
      this.cur = this.queue.shift();
      this.cur.after = heroWebView(this.getP());
      this.cur.count1 = heroOpenCount(this.getP());
    }
    const c = this.cur;
    if (!c) return;
    const prevAge = c.age;
    c.age += dt;
    const L = layoutFor(HERO_SEED);
    if (prevAge < BREAK && c.age >= BREAK) {
      // 割れる瞬間：欠片（こぼれ）・吸い出しの粒（吸われた）
      for (const id of c.ids) {
        const n = L.byId[id];
        for (let k = 0; k < 14; k++) {
          const a = Math.random() * Math.PI * 2;
          c.shards.push({ id, x: n.x, y: n.y, vx: Math.cos(a) * (30 + Math.random() * 70), vy: Math.sin(a) * (30 + Math.random() * 50) - 40, r: Math.random() * 6, spin: (Math.random() - 0.5) * 10, s: 3 + Math.random() * 4, heart: k % 3 === 0 });
        }
      }
      // 2026-12-11：形ごとの音（core/lossSynth.js）：砕ける・吸い取られる・塗り替えられる
      this.playSE(LOSS_SE[c.mode] ?? 'webShatter', { gain: 0.9, params: { k: Math.min(1, 0.5 + 0.2 * c.ids.length) } });
    }
    for (const s of c.shards) s.r += s.spin * dt;
    if (c.age >= LIFE) this.cur = null;
  }

  draw(g, { x = 150, y = 250 } = {}) {
    const c = this.cur;
    if (!c) return;
    const L = layoutFor(HERO_SEED);
    const t = c.age;
    const a = Math.max(0, Math.min(1, t / 0.25, (LIFE - t) / 0.4));
    if (a <= 0) return;
    const her = c.by?.color ?? '#ff4fa3';
    const accent = c.mode === 'spill' ? '#7fd8ff' : c.mode === 'rewrite' ? her : '#ff4fa3';
    const k = Math.max(0, Math.min(1, (t - BREAK) / 0.9));   // 割れてからの進み
    g.save();
    g.globalAlpha = a;
    // 枠
    g.fillStyle = 'rgba(14, 8, 22, 0.86)';
    g.strokeStyle = accent;
    g.lineWidth = 2;
    g.shadowColor = accent;
    g.shadowBlur = 12 + (t >= BREAK && t < BREAK + 0.5 ? 18 * (1 - (t - BREAK) / 0.5) : 0);
    g.beginPath();
    g.roundRect(x, y, W, H, 14);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    // 見出し
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.lineJoin = 'round';
    g.font = `900 13px ${this.font}`;
    g.fillStyle = '#9fd0ff';
    g.fillText('あなたのスキルウェブ', x + 12, y + 9);
    // ウェブ（無くなるノードのまわりを拡大）
    const cx = x + W / 2;
    const cy = y + 26 + (H - 70) / 2;
    const focus = c.ids.reduce((s, id) => ({ x: s.x + L.byId[id].x / c.ids.length, y: s.y + L.byId[id].y / c.ids.length }), { x: 0, y: 0 });
    const zoomIn = Math.min(1, t / 0.6);
    const sc = 0.2 + 0.14 * (1 - Math.pow(1 - zoomIn, 3));
    const ox = cx - focus.x * sc;
    const oy = cy - focus.y * sc;
    g.save();
    g.beginPath();
    g.roundRect(x + 6, y + 28, W - 12, H - 78, 10);
    g.clip();
    // 割れる前は、無くなる前のウェブ（糸も光っている）。割れたあとは、いまのウェブ
    const view = t < BREAK && c.before ? c.before : c.after;
    drawWeb(g, view, { x: ox, y: oy, scale: sc, seed: HERO_SEED });
    for (const id of c.ids) this.drawLost(g, c, L.byId[id], ox, oy, sc, t, her, accent, k);
    g.restore();
    // 説明と、持っているノードの数
    const label = this.caption(c);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    let size = 15;
    g.font = `900 ${size}px ${this.font}`;
    while (size > 11 && g.measureText(label).width > W - 16) { size -= 1; g.font = `900 ${size}px ${this.font}`; }
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(20, 0, 14, 0.95)';
    g.strokeText(label, cx, y + H - 30);
    g.fillStyle = c.mode === 'spill' ? '#d8f3ff' : '#ffd6ec';
    g.fillText(label, cx, y + H - 30);
    const n1 = c.count1 ?? 0;
    const n0 = n1 + c.ids.length;
    const shownN = t < BREAK ? n0 : n1;
    g.font = `bold 12px ${this.font}`;
    g.fillStyle = t < BREAK ? '#e8dcef' : '#ff9fc8';
    g.fillText(`開いているノード ${n0} → ${shownN}`, cx, y + H - 11);
    g.restore();
  }

  caption(c) {
    const one = c.names[0] ? `「${c.names[0]}」${c.names.length > 1 ? ` ほか ${c.names.length - 1} つ` : ''}` : `ノード ${c.ids.length} つ`;
    const who = c.by?.name ?? '女の子';
    if (c.mode === 'spill') return `${one}がこぼれた……`;
    if (c.mode === 'rewrite') return `${one}を、${who}の色に塗り替えられた`;
    if (c.mode === 'taken') return `${one}を、${who}に拾われた……もう戻らない`;
    return `${one}を、${who}に吸い取られた……`;
  }

  /** 無くなるノード：光って脈打ち → ひび → 割れる（こぼれ）／吸い出される（吸われた）／染まる（書き換え） */
  drawLost(g, c, n, ox, oy, sc, t, her, accent, k) {
    const px = ox + n.x * sc;
    const py = oy + n.y * sc;
    const r = nodeRadius(n.kind) * sc;
    const info = webNodeInfo(c.before ?? c.after, n.id, HERO_SEED);
    g.save();
    if (t < BREAK) {
      // 失う前：はっきり光って、脈打つ（ここが無くなる）
      const beat = 1 + 0.12 * Math.sin(t * 16) * Math.min(1, t / 0.4);
      g.shadowColor = accent;
      g.shadowBlur = 16;
      g.fillStyle = '#3a0d1c';
      g.strokeStyle = '#ff2a3d';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(px, py, r * beat, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.shadowBlur = 0;
      drawIcon(g, info?.icon, px, py, r * 0.62 * beat, info?.color ?? '#ffffff');
      // 目印の輪（せばまってくる）
      g.globalAlpha *= 0.8;
      g.strokeStyle = accent;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(px, py, r + 6 + 22 * (1 - Math.min(1, t / 0.7)), 0, Math.PI * 2);
      g.stroke();
      // ひび（後半）
      const crack = Math.max(0, (t - 0.55) / 0.45);
      if (crack > 0 && c.mode !== 'rewrite') {
        g.globalAlpha = 1;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const ang = i * 1.7 + 0.4;
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px + Math.cos(ang) * r * crack * 0.6, py + Math.sin(ang) * r * crack * 0.6);
          g.lineTo(px + Math.cos(ang + 0.4) * r * crack * 1.05, py + Math.sin(ang + 0.4) * r * crack * 1.05);
          g.stroke();
        }
      }
      if (c.mode === 'rewrite' && t > 0.5) {   // 書き換え：その子の色が、外からしみこむ
        g.globalAlpha = Math.min(1, (t - 0.5) / 0.5) * 0.85;
        g.fillStyle = her;
        g.beginPath();
        g.arc(px, py, r * Math.min(1, (t - 0.5) / 0.5), 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      return;
    }
    if (c.mode === 'rewrite') {
      // その子の色に染まったまま、光が消えていく（閉じた）
      g.globalAlpha *= 1 - 0.6 * k;
      g.fillStyle = her;
      g.shadowColor = her;
      g.shadowBlur = 14 * (1 - k);
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      g.fill();
      g.restore();
      return;
    }
    // 空いた穴：うすく欠けた輪
    g.globalAlpha *= 0.7;
    g.setLineDash([3, 3]);
    g.strokeStyle = c.mode === 'spill' ? '#7fd8ff' : her;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
    if (c.mode === 'spill') {
      // 欠片が、床へ落ちていく
      for (const s of c.shards) {
        if (s.id !== n.id) continue;
        g.save();
        g.globalAlpha = Math.max(0, 1 - k);
        const dt = t - BREAK;   // 割れてからの秒（欠片は、はじけてから床へ落ちる）
        g.translate(px + s.vx * dt * 0.6, py + s.vy * dt * 0.6 + 0.5 * 260 * dt * dt);
        g.rotate(s.r);
        if (s.heart) drawShape(g, 'heart', s.s, '#ff6fb5');
        else { g.fillStyle = '#ff2a3d'; g.fillRect(-s.s / 2, -s.s / 2, s.s, s.s * 0.6); }
        g.restore();
      }
    } else {
      // 吸われた：その子の色の糸で、枠の右上へ吸い出される（右上に、その子のウェブの知らせが出る）
      const tx = ox + n.x * sc + 220;
      const ty = oy + n.y * sc - 160;
      g.strokeStyle = her;
      g.lineWidth = 2;
      g.globalAlpha = Math.max(0, 1 - k) * 0.8;
      g.beginPath();
      g.moveTo(px, py);
      g.quadraticCurveTo(px + 80, py + 10, tx, ty);
      g.stroke();
      for (let i = 0; i < 10; i++) {
        const u = Math.min(1, Math.max(0, k * 1.4 - i * 0.05));
        if (u <= 0 || u >= 1) continue;
        const bx = (1 - u) * (1 - u) * px + 2 * (1 - u) * u * (px + 80) + u * u * tx;
        const by = (1 - u) * (1 - u) * py + 2 * (1 - u) * u * (py + 10) + u * u * ty;
        g.save();
        g.globalAlpha = 1 - u;
        g.translate(bx, by);
        drawShape(g, i % 2 ? 'heart' : 'star', 4 + (i % 3), i % 2 ? her : '#ff2a3d');
        g.restore();
      }
      // ノードそのものも、小さくなりながら吸われていく
      const u = Math.min(1, k * 1.2);
      const nx = (1 - u) * (1 - u) * px + 2 * (1 - u) * u * (px + 80) + u * u * tx;
      const ny = (1 - u) * (1 - u) * py + 2 * (1 - u) * u * (py + 10) + u * u * ty;
      g.globalAlpha = 1 - u;
      g.fillStyle = '#3a0d1c';
      g.strokeStyle = her;
      g.lineWidth = 2.5;
      g.shadowColor = her;
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(nx, ny, r * (1 - 0.7 * u), 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.restore();
  }
}
