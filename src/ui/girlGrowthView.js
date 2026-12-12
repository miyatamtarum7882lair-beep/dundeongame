// File: src/ui/girlGrowthView.js
// 「女の子が、これだけ強くなった」カード（2026-12-11）。combat の 'girlGrowth'（battle/combatGrowth.js）を、画面の上に出す。
//   2026-12-11 作り直し：文字を読まなくても伝わるように、絵とゲージで見せる。子ごとの 1 段：
//     ・顔：その子のドット絵を、その子の色の丸い枠に。強くなるほど、うしろの光が濃くなり、下からその子の色が満ちて、上向きの山形が昇っていく
//     ・Lv：「Lv 12」→「Lv 18」の札（数え上がる）
//     ・吸う力：横長のゲージ。ゲージ全体が「いまの強さ」、暗い所が「前の強さ」、明るく光る所が「伸びた分」。端に「+38%」
//     ・絶頂で吸う力：変わったときだけ、ハートの付いた細いゲージ
//     ・ウェブ：開いていたノードを小さな点で並べ、新しく開いた分は、ハートが 1 つずつ咲く（名前は、その右に小さく）
//   出ている間に次が来たら、待たせる（3 枚まで）。点滅はしない
//   2026-12-12：2 人以上いっしょに強くなった（捧げの泉など）ときは、1 人 1 行の小さなカードにする（画面の真ん中をふさがない）
import { getSpriteSheet, pickFrame, drawFrame } from './spriteSheet.js';
import { drawShape } from './fxShapes.js';

const LIFE = 6.2;        // 1 枚が出ている秒
const COUNT = 1.3;       // 数字・ゲージが伸びる秒
const MAX_ROWS = 4;
const MAX_QUEUE = 3;
const W = 600;
const ROW_H = 92;
const PORTRAIT_R = 32;
// 小さなカード（2 人以上）
const CW = 356;
const CROW = 34;
const CMAX = 5;
const CPR = 14;

const fmtMul = (v) => `×${v >= 10 ? v.toFixed(1) : v.toFixed(2)}`;
const easeOut = (k) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);

export class GirlGrowthView {
  constructor({ font = 'sans-serif', playSE = null } = {}) {
    this.font = font;
    this.playSE = playSE;   // 2026-12-11：子ごとの数字が伸びきった瞬間に、ちり（growTick。行ごとに一段ずつ上がる）
    this.queue = [];
    this.cur = null;
  }

  push({ label, color = '#ff7ab8', rows = [] }) {
    if (!rows.length) return;
    // 同じ見出しが待っていれば、まとめる（子ごとに、古い値は前のまま・新しい値は後のもの）
    const same = this.queue.find((c) => c.label === label);
    if (same) {
      for (const r of rows) {
        const o = same.rows.find((x) => x.sid === r.sid);
        if (!o) same.rows.push(copyRow(r));
        else { o.lv[1] = r.lv[1]; o.drain[1] = r.drain[1]; o.climax[1] = r.climax[1]; o.nodes[1] = r.nodes[1]; o.newNodes = [...new Set([...o.newNodes, ...(r.newNodes ?? [])])]; }
      }
      return;
    }
    if (this.queue.length >= MAX_QUEUE) return;
    this.queue.push({ label, color, rows: rows.map(copyRow), age: 0 });
  }

  /** 出ている・出る順番を待っている（2026-12-13） */
  busy() {
    return Boolean(this.cur || this.queue.length);
  }

  clear() {
    this.queue = [];
    this.cur = null;
  }

  update(dt) {
    if (!this.cur && this.queue.length) this.cur = this.queue.shift();
    if (!this.cur) return;
    const before = this.cur.age;
    this.cur.age += dt;
    // 行が伸びきる瞬間（drawRow の pop と同じ時刻）に音
    const compact = this.cur.rows.length > 1;
    const n = Math.min(compact ? CMAX : MAX_ROWS, this.cur.rows.length);
    for (let i = 0; i < n; i++) {
      const at = 0.25 + i * (compact ? 0.1 : 0.18) + COUNT * 0.9;
      if (before < at && this.cur.age >= at) this.playSE?.('growTick', { params: { step: i * 2 } });
    }
    if (this.cur.age >= LIFE) this.cur = null;
  }

  draw(g, { x = 640, y = 92, xCompact = x } = {}) {
    const c = this.cur;
    if (!c) return;
    if (c.rows.length > 1) { this.drawCompact(g, c, xCompact, y); return; }
    const t = c.age;
    const inK = Math.min(1, t / 0.35);
    const outK = Math.min(1, Math.max(0, (LIFE - t) / 0.6));
    const a = Math.min(inK, outK);
    const ease = easeOut(inK);
    const rows = c.rows.slice(0, MAX_ROWS);
    const more = c.rows.length - rows.length;
    const H = 46 + rows.length * ROW_H + (more > 0 ? 22 : 0) + 4;
    const left = x - W / 2;
    const top = y - 18 * (1 - ease);
    g.save();
    g.globalAlpha = a;
    // 台紙：暗い桃色のガラス、ふちは見出しの色。見出しの帯に、ゆっくり流れる光
    g.fillStyle = 'rgba(28,6,24,0.88)';
    g.beginPath();
    g.roundRect(left, top, W, H, 14);
    g.fill();
    g.save();
    g.beginPath();
    g.roundRect(left, top, W, H, 14);
    g.clip();
    const sx = left - 120 + ((t * 160) % (W + 240));
    const band = g.createLinearGradient(sx - 90, 0, sx + 90, 0);
    band.addColorStop(0, 'rgba(255,79,163,0)');
    band.addColorStop(0.5, 'rgba(255,150,205,0.2)');
    band.addColorStop(1, 'rgba(255,79,163,0)');
    g.fillStyle = band;
    g.fillRect(sx - 90, top, 180, 42);
    g.restore();
    g.strokeStyle = c.color;
    g.lineWidth = 2;
    g.shadowColor = c.color;
    g.shadowBlur = 14;
    g.beginPath();
    g.roundRect(left, top, W, H, 14);
    g.stroke();
    g.shadowBlur = 0;
    // 見出し：両わきにハート
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = `bold 20px ${this.font}`;
    g.fillStyle = '#ffe3f1';
    const title = `${c.label} ― 女の子が、強くなった`;
    g.fillText(title, x, top + 23);
    const tw = g.measureText(title).width;
    for (const side of [-1, 1]) {
      g.save();
      g.translate(x + side * (tw / 2 + 18), top + 23);
      drawShape(g, 'heart', 7 + Math.sin(t * 3 + side) * 0.8, c.color);
      g.restore();
    }
    // 子ごと（少しずつ遅れて動く）
    rows.forEach((r, i) => this.drawRow(g, r, left, top + 46 + i * ROW_H, t - 0.25 - i * 0.18, c.color, i === rows.length - 1));
    if (more > 0) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `13px ${this.font}`;
      g.fillStyle = '#ffc6e2';
      g.fillText(`ほか ${more} 人も、強くなった`, x, top + 46 + rows.length * ROW_H + 8);
    }
    g.restore();
  }

  /** 小さなカード：1 人 1 行（顔・名前・Lv・吸う力のゲージ・ウェブのハート）。上の真ん中に、マップを隠さない大きさで */
  drawCompact(g, c, x, y) {
    const t = c.age;
    const a = Math.min(Math.min(1, t / 0.3), Math.min(1, Math.max(0, (LIFE - t) / 0.6)));
    const rows = c.rows.slice(0, CMAX);
    const more = c.rows.length - rows.length;
    const H = 30 + rows.length * CROW + (more > 0 ? 16 : 0) + 6;
    const left = x - CW / 2;
    const top = y - 12 * (1 - easeOut(Math.min(1, t / 0.3)));
    g.save();
    g.globalAlpha = a;
    g.fillStyle = 'rgba(28,6,24,0.86)';
    g.strokeStyle = c.color;
    g.lineWidth = 1.5;
    g.shadowColor = c.color;
    g.shadowBlur = 10;
    g.beginPath();
    g.roundRect(left, top, CW, H, 10);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = `bold 14px ${this.font}`;
    g.fillStyle = '#ffe3f1';
    const title = `${c.label} ― ${c.rows.length} 人が、強くなった`;
    g.fillText(title, x, top + 15);
    const tw = g.measureText(title).width;
    for (const side of [-1, 1]) {
      g.save();
      g.translate(x + side * (tw / 2 + 12), top + 15);
      drawShape(g, 'heart', 5, c.color);
      g.restore();
    }
    rows.forEach((r, i) => {
      const tk = t - 0.25 - i * 0.1;
      const k = easeOut(tk / COUNT);
      const col = r.color ?? c.color;
      const cy = top + 30 + i * CROW + CROW / 2;
      // 顔
      const pcx = left + 12 + CPR;
      g.save();
      g.beginPath();
      g.arc(pcx, cy, CPR, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = 'rgba(60,14,48,0.95)';
      g.fillRect(pcx - CPR, cy - CPR, CPR * 2, CPR * 2);
      g.fillStyle = hexA(col, 0.5 * k);
      g.fillRect(pcx - CPR, cy + CPR - 2 * CPR * 0.5 * k, CPR * 2, 2 * CPR * 0.5 * k);
      const sheet = getSpriteSheet(r.spriteId ?? r.sid);
      if (sheet?.image && sheet.meta) {
        g.translate(pcx, cy);
        g.scale(0.62, 0.62);
        g.imageSmoothingEnabled = false;
        drawFrame(g, sheet, pickFrame(sheet, 'idle', Math.max(0, tk)), 0, 82);
      }
      g.restore();
      g.strokeStyle = col;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(pcx, cy, CPR, 0, Math.PI * 2);
      g.stroke();
      // 名前
      let px = pcx + CPR + 8;
      g.textAlign = 'left';
      g.font = `bold 13px ${this.font}`;
      g.fillStyle = '#ffffff';
      g.fillText(clip(g, r.name, 84), px, cy);
      px += 88;
      // Lv
      g.font = `bold 12px ${this.font}`;
      if (r.lv[1] > r.lv[0]) {
        const lvNow = Math.round(r.lv[0] + (r.lv[1] - r.lv[0]) * k);
        g.fillStyle = '#cdb8d8';
        g.fillText(`Lv${r.lv[0]}`, px, cy);
        g.fillStyle = '#ffd36b';
        g.fillText(`→${lvNow}`, px + 34, cy);
      }
      px += 74;
      // 吸う力（細いゲージと +n%）
      const dPct = Math.round((r.drain[1] / r.drain[0] - 1) * 100);
      const gw = 64;
      if (dPct > 0) {
        const fOld = Math.max(0.06, r.drain[0] / r.drain[1]);
        const fNow = Math.min(1, (r.drain[0] + (r.drain[1] - r.drain[0]) * k) / r.drain[1]);
        g.fillStyle = 'rgba(0,0,0,0.6)';
        g.beginPath();
        g.roundRect(px, cy - 4, gw, 8, 4);
        g.fill();
        g.fillStyle = hexA('#ff4fa3', 0.5);
        g.beginPath();
        g.roundRect(px, cy - 4, gw * fOld, 8, 4);
        g.fill();
        if (fNow > fOld) {
          g.fillStyle = '#ffb3d9';
          g.fillRect(px + gw * fOld, cy - 4, gw * (fNow - fOld), 8);
        }
        g.fillStyle = '#ffb3d9';
        g.fillText(`+${Math.round(dPct * Math.min(1, k * 1.05))}%`, px + gw + 5, cy);
      }
      px += gw + 42;
      // ウェブ：ハートと +n
      const add = r.nodes[1] - r.nodes[0];
      if (add > 0) {
        g.save();
        g.translate(px + 5, cy);
        drawShape(g, 'heart', 4 + 1.5 * Math.min(1, Math.max(0, (tk - 0.3) / 0.3)), col);
        g.restore();
        g.fillStyle = '#d9c2ff';
        g.fillText(`+${add}`, px + 12, cy);
      }
    });
    if (more > 0) {
      g.textAlign = 'center';
      g.font = `12px ${this.font}`;
      g.fillStyle = '#ffc6e2';
      g.fillText(`ほか ${more} 人も、強くなった`, x, top + 30 + rows.length * CROW + 6);
    }
    g.restore();
  }

  /** 1 人分（y0：段の上。tk：この段の時計） */
  drawRow(g, r, left, y0, tk, accent, last) {
    const k = easeOut(tk / COUNT);   // 数字・ゲージの伸び（0〜1）
    const col = r.color ?? accent;
    if (!last) {   // 段の区切り
      g.strokeStyle = 'rgba(255,190,225,0.12)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(left + 14, y0 + ROW_H - 3);
      g.lineTo(left + W - 14, y0 + ROW_H - 3);
      g.stroke();
    }
    // ---- 顔 ----
    const pcx = left + 22 + PORTRAIT_R;
    const pcy = y0 + 8 + PORTRAIT_R;
    this.drawPortrait(g, r, pcx, pcy, k, tk, col);
    // ---- 名前と Lv ----
    const x1 = pcx + PORTRAIT_R + 22;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `bold 16px ${this.font}`;
    g.fillStyle = '#ffffff';
    g.fillText(clip(g, r.name, 200), x1, y0 + 12);
    if (r.lv[1] > r.lv[0]) {
      const lvNow = Math.round(r.lv[0] + (r.lv[1] - r.lv[0]) * k);
      const bx = left + W - 214;
      const w0 = pill(g, bx, y0 + 2, `Lv ${r.lv[0]}`, 'rgba(255,255,255,0.08)', '#cdb8d8', this.font, 13);
      arrow(g, bx + w0 + 6, y0 + 12, 24, '#ffd36b', tk);
      pill(g, bx + w0 + 36, y0 + 1, `Lv ${lvNow}`, k >= 0.999 ? 'rgba(255,211,107,0.3)' : 'rgba(255,211,107,0.14)', '#ffd36b', this.font, 15, k >= 0.999);
    }
    // ---- 吸う力・絶頂のゲージ ----
    const gx = x1;
    const gw = left + W - 70 - gx;
    let gy = y0 + 36;
    const dPct = Math.round((r.drain[1] / r.drain[0] - 1) * 100);
    if (dPct > 0) {
      this.gauge(g, { x: gx, y: gy, w: gw, h: 12, before: r.drain[0], after: r.drain[1], k, color: '#ff4fa3', label: '吸う力', pct: dPct, tk, icon: 'drop' });
      gy += 20;
    }
    const cPct = Math.round((r.climax[1] / r.climax[0] - 1) * 100);
    if (cPct > 0) {
      this.gauge(g, { x: gx, y: gy, w: gw, h: 7, before: r.climax[0], after: r.climax[1], k, color: '#ff2d86', label: '絶頂で吸う', pct: cPct, tk, icon: 'heart' });
      gy += 14;
    }
    // ---- ウェブ：点とハート ----
    if (r.nodes[1] > r.nodes[0]) this.webDots(g, gx, Math.max(gy + 6, y0 + 74), r, tk, col, left);
  }

  /** その子の顔（ドット絵の上半身）を、丸い枠に。うしろの光・下から満ちる色・昇っていく山形 */
  drawPortrait(g, r, cx, cy, k, tk, col) {
    const R = PORTRAIT_R;
    const gr = R * (1.35 + 0.4 * k);
    const glow = g.createRadialGradient(cx, cy, R * 0.6, cx, cy, gr);
    glow.addColorStop(0, hexA(col, 0.3 + 0.4 * k));
    glow.addColorStop(1, hexA(col, 0));
    g.fillStyle = glow;
    g.beginPath();
    g.arc(cx, cy, gr, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = 'rgba(60,14,48,0.95)';
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    // 下からせり上がる、その子の色（強くなった分）
    const fillTop = cy + R - 2 * R * 0.5 * k;
    const lg = g.createLinearGradient(0, fillTop, 0, cy + R);
    lg.addColorStop(0, hexA(col, 0));
    lg.addColorStop(1, hexA(col, 0.55));
    g.fillStyle = lg;
    g.fillRect(cx - R, fillTop, R * 2, cy + R - fillTop);
    const sheet = getSpriteSheet(r.spriteId ?? r.sid);
    if (sheet?.image && sheet.meta) {
      const pop = 1 + 0.06 * Math.sin(Math.min(1, Math.max(0, (tk - COUNT * 0.9) / 0.35)) * Math.PI);   // 伸びきった瞬間、少しふくらむ
      const sc = 1.3 * pop;
      g.translate(cx, cy);
      g.scale(sc, sc);
      g.imageSmoothingEnabled = false;
      drawFrame(g, sheet, pickFrame(sheet, 'idle', Math.max(0, tk)), 0, 76);   // 足もとを下に置いて、頭と胸が枠に入る
    } else {
      g.fillStyle = col;
      g.font = `bold 26px ${this.font}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText((r.name ?? '?').slice(0, 1), cx, cy + 1);
    }
    g.restore();
    // 枠
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx, cy, R - 3, 0, Math.PI * 2);
    g.stroke();
    // 昇っていく山形（3 つ。下から上へ流れて、上で消える）
    for (let i = 0; i < 3; i++) {
      const u = (Math.max(0, tk) * 0.8 + i / 3) % 1;
      const ax = cx + R + 9;
      const ay = cy + R * 0.7 - u * R * 1.6;
      g.save();
      g.globalAlpha *= Math.sin(u * Math.PI) * (0.35 + 0.65 * k);
      g.strokeStyle = '#ffd36b';
      g.lineWidth = 2.5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(ax - 6, ay + 4);
      g.lineTo(ax, ay - 2);
      g.lineTo(ax + 6, ay + 4);
      g.stroke();
      g.restore();
    }
  }

  /** 伸びのゲージ：全体＝いまの強さ。暗い所＝前の強さ・明るい所＝伸びた分（k で伸びていく）。右に「+n%」 */
  gauge(g, { x, y, w, h, before, after, k, color, label, pct, tk, icon }) {
    g.save();
    g.translate(x + 6, y + h / 2);
    drawShape(g, icon, h >= 10 ? 6 : 4.5, color);
    g.restore();
    const bx = x + 16;
    const bw = w - 16;
    const now = before + (after - before) * k;
    const fOld = Math.max(0.06, before / after);   // 前の強さが、いまの何割か
    const fNow = Math.min(1, now / after);
    g.fillStyle = 'rgba(0,0,0,0.65)';
    g.beginPath();
    g.roundRect(bx, y, bw, h, h / 2);
    g.fill();
    g.fillStyle = hexA(color, 0.5);   // 前の強さ
    g.beginPath();
    g.roundRect(bx, y, bw * fOld, h, h / 2);
    g.fill();
    if (fNow > fOld) {
      const gx0 = bx + bw * fOld;
      const gw = bw * (fNow - fOld);
      g.save();
      g.beginPath();
      g.roundRect(bx, y, bw * fNow, h, h / 2);
      g.clip();
      const lg = g.createLinearGradient(gx0, 0, gx0 + Math.max(1, gw), 0);
      lg.addColorStop(0, hexA(color, 0.85));
      lg.addColorStop(1, '#ffd0e6');
      g.fillStyle = lg;
      g.fillRect(gx0, y, gw, h);
      const shine = gx0 + ((Math.max(0, tk) * 120) % Math.max(1, gw + 30)) - 15;   // 伸びた所を流れる光
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.fillRect(shine, y, 6, h);
      g.restore();
      g.fillStyle = 'rgba(255,255,255,0.85)';   // 前と伸びた分のさかい目
      g.fillRect(gx0 - 1, y - 2, 2, h + 4);
    }
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `bold ${h >= 10 ? 16 : 13}px ${this.font}`;
    g.fillStyle = h >= 10 ? '#ffb3d9' : '#ff7ab8';
    g.fillText(`+${Math.round(pct * Math.min(1, k * 1.05))}%`, bx + bw + 8, y + h / 2);
    if (h >= 10) {   // ゲージの上に、小さく：吸う力 ×1.20→×1.38
      g.font = `11px ${this.font}`;
      g.fillStyle = '#d9b3c9';
      g.textAlign = 'right';
      g.fillText(`${label} ${fmtMul(before)} → ${fmtMul(now)}`, bx + bw, y - 8);
    }
  }

  /** ウェブ：開いていたノードの点（多ければ詰める）と、新しく開いたハート。右に名前 */
  webDots(g, x, y, r, tk, col, left) {
    const old = r.nodes[0];
    const add = r.nodes[1] - r.nodes[0];
    g.save();
    g.translate(x + 6, y);
    g.rotate(Math.PI / 4);
    g.strokeStyle = '#c9a0ff';
    g.lineWidth = 1.5;
    g.strokeRect(-4, -4, 8, 8);
    g.restore();
    let px = x + 20;
    const oldShow = Math.min(old, 10);
    g.fillStyle = 'rgba(201,160,255,0.45)';
    for (let i = 0; i < oldShow; i++) {
      g.beginPath();
      g.arc(px + i * 7, y, 2.4, 0, Math.PI * 2);
      g.fill();
    }
    px += oldShow * 7;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    if (old > oldShow) {
      g.font = `11px ${this.font}`;
      g.fillStyle = 'rgba(201,160,255,0.75)';
      const t2 = `…${old}`;
      g.fillText(t2, px + 1, y);
      px += g.measureText(t2).width + 4;
    }
    px += 8;
    const addShow = Math.min(add, 8);
    for (let i = 0; i < addShow; i++) {
      const bk = Math.max(0, Math.min(1, (tk - 0.3 - i * 0.14) / 0.3));   // 1 つずつ咲く
      if (bk <= 0) continue;
      const s = 6 * (0.4 + 0.6 * bk) + 2 * Math.sin(bk * Math.PI);
      g.save();
      g.translate(px + i * 15 + 6, y);
      drawShape(g, 'heart', s, i % 2 ? col : '#ff7ab8');
      g.restore();
    }
    px += addShow * 15 + 8;
    g.font = `bold 13px ${this.font}`;
    g.fillStyle = '#d9c2ff';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const names = r.newNodes?.length ? `「${r.newNodes.slice(0, 2).join('」「')}」${r.newNodes.length > 2 ? ` ほか${r.newNodes.length - 2}` : ''}` : '';
    g.fillText(clip(g, `ウェブ +${add}${names ? `  ${names}` : ''}`, Math.max(40, left + W - 16 - px)), px, y);
  }
}

function copyRow(r) {
  return { ...r, lv: [...r.lv], drain: [...r.drain], climax: [...r.climax], nodes: [...r.nodes], newNodes: [...(r.newNodes ?? [])] };
}

/** 角の丸い札。戻り値：幅 */
function pill(g, x, y, text, bg, fg, font, size, glow = false) {
  g.font = `bold ${size}px ${font}`;
  const w = g.measureText(text).width + 14;
  g.save();
  g.fillStyle = bg;
  g.strokeStyle = fg;
  g.lineWidth = 1.2;
  if (glow) { g.shadowColor = fg; g.shadowBlur = 10; }
  g.beginPath();
  g.roundRect(x, y, w, 21, 10);
  g.fill();
  g.stroke();
  g.shadowBlur = 0;
  g.fillStyle = fg;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(text, x + 7, y + 11);
  g.restore();
  return w;
}

/** 右向きの矢印（中を光の粒が流れる） */
function arrow(g, x, y, len, color, tk) {
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 2.5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + len - 6, y);
  g.stroke();
  g.beginPath();
  g.moveTo(x + len, y);
  g.lineTo(x + len - 8, y - 5);
  g.lineTo(x + len - 8, y + 5);
  g.closePath();
  g.fill();
  const u = (Math.max(0, tk) * 1.2) % 1;
  g.fillStyle = '#ffffff';
  g.globalAlpha *= Math.sin(u * Math.PI);
  g.beginPath();
  g.arc(x + u * (len - 6), y, 2, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** #rrggbb に透明度 */
function hexA(hex, a) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex ?? '');
  const v = Math.max(0, Math.min(1, a)).toFixed(3);
  if (!m) return `rgba(255,122,184,${v})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${v})`;
}

function clip(g, s, w) {
  if (g.measureText(s).width <= w) return s;
  let t = s;
  while (t.length > 1 && g.measureText(`${t}…`).width > w) t = t.slice(0, -1);
  return `${t}…`;
}
