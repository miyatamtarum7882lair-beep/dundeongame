// File: src/ui/girlGrowthView.js
// 「女の子が、これだけ強くなった」カード（2026-12-11）。combat の 'girlGrowth'（battle/combatGrowth.js）を、画面の上に出す。
//   文字を読まなくても伝わるように、絵とゲージで見せる。点滅はしない。出ている間に次が来たら、待たせる（3 枚まで）
//   2026-12-25：主役を、レベルから、その子のウェブの進みに替えた（レベルは出さない）：
//     ・1 人だけ：その子のウェブの絵。新しく開いたノードへ、糸が 1 本ずつ伸びて咲く（ui/webGrowFx.js）。「18 → 23 / 55」と、周の進みのゲージ
//       （暗い所＝前まで・明るい所＝伸びた分。ノードが開かなくても、点の分だけ伸びる）・開いたノードの名前・吸う力の伸び
//     ・2 人以上（捧げの泉など）：1 人 1 行の小さなカード（画面の真ん中をふさがない）。顔・名前・小さなウェブ・数とゲージ・吸う力の伸び
import { getSpriteSheet, pickFrame, drawFrame } from './spriteSheet.js';
import { drawShape } from './fxShapes.js';
import { drawWeb, drawWebTiny, nodeRadius } from './webDraw.js';
import { layoutFor } from '../data/webLayout.js';
import { orderFromCenter } from '../battle/webProgress.js';
import { weaveSource, drawWeaveIn, drawWebWave } from './webGrowFx.js';
import { treeView } from '../battle/skillTree.js';

const LIFE = 6.2;        // 1 枚が出ている秒
const COUNT = 1.3;       // 数字・ゲージが伸びる秒
const MAX_QUEUE = 3;
const W = 560;           // 1 人のカード
const PORTRAIT_R = 32;
const WEB_R = 56;
const NODE_AT = 0.55;    // ノードが咲きはじめる秒
const MAX_STEPS = 8;     // 1 つずつ咲かせるのは、ここまで（残りは最後にまとめて）
// 小さなカード（2 人以上）
const CW = 396;
const CROW = 44;
const CMAX = 5;
const CPR = 14;
const CWEB_R = 20;
const GOLD = '#ffd36b';
const PINK = '#ff7ab8';

const easeOut = (k) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);
const pct = ([b, a]) => Math.round((a / Math.max(1e-6, b) - 1) * 100);
const nodeGap = (n) => Math.min(0.18, 1.6 / Math.max(1, n));

export class GirlGrowthView {
  /** save・B：ウェブの絵を描くため（開いているノードは、カードを受け取ったときのもの） */
  constructor({ save = null, B = null, font = 'sans-serif', playSE = null } = {}) {
    this.save = save;
    this.B = B;
    this.font = font;
    this.playSE = playSE;
    this.queue = [];
    this.cur = null;
  }

  push({ label, color = PINK, rows = [] }) {
    if (!rows.length) return;
    // 同じ見出しが待っていれば、まとめる（子ごとに、古い値は前のまま・新しい値は後のもの）
    const same = this.queue.find((c) => c.label === label);
    if (same) {
      for (const r of rows) {
        const o = same.rows.find((x) => x.sid === r.sid);
        if (!o) { same.rows.push(this.prepare(r)); continue; }
        o.drain[1] = r.drain[1]; o.climax[1] = r.climax[1]; o.nodes[1] = r.nodes[1];
        o.newNodes = [...new Set([...o.newNodes, ...(r.newNodes ?? [])])];
        if (o.web && r.web) o.web = [o.web[0], r.web[1]];
        this.prepareWeb(o);
      }
      return;
    }
    if (this.queue.length >= MAX_QUEUE) return;
    this.queue.push({ label, color, rows: rows.map((r) => this.prepare(r)), age: 0 });
  }

  prepare(r) {
    const o = { ...r, drain: [...r.drain], climax: [...r.climax], nodes: [...r.nodes], web: r.web ? [...r.web] : null, newNodes: [...(r.newNodes ?? [])] };
    this.prepareWeb(o);
    return o;
  }

  /** ウェブの絵の用意：いまの中身（view）・新しく開いたノード（fresh。中央に近い順） */
  prepareWeb(o) {
    o.view = o.web && this.save && this.B ? treeView(this.save.persistent, o.sid, this.B) : null;
    o.pics = null;
    if (!o.web) { o.fresh = []; return; }
    const [b, a] = o.web;
    o.lapUp = a.laps > b.laps;
    const had = new Set(o.lapUp ? [] : b.ids);
    o.fresh = orderFromCenter(o.sid, a.ids.filter((id) => !had.has(id)));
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
    const c = this.cur;
    const before = c.age;
    c.age += dt;
    const hit = (at) => before < at && c.age >= at;
    if (c.rows.length > 1) {
      // 行が伸びきる瞬間に、ちり（行ごとに一段ずつ上がる）
      for (let i = 0; i < Math.min(CMAX, c.rows.length); i++) if (hit(0.25 + i * 0.1 + COUNT * 0.9)) this.playSE?.('growTick', { params: { step: i * 2 } });
    } else {
      // ノードが咲くたびに、一段ずつ（右上の知らせ・拘束中の小さなウェブと、同じ音）
      const n = c.rows[0].fresh.length;
      for (let i = 0; i < Math.min(MAX_STEPS, n); i++) if (hit(NODE_AT + i * nodeGap(n))) this.playSE?.('enemyWebStep', { params: { step: Math.min(i + 1, 10) }, gain: 0.7 });
      if (n > MAX_STEPS && hit(NODE_AT + MAX_STEPS * nodeGap(n))) this.playSE?.('enemyWebBloom', { gain: 0.8 });
      if (!n && hit(0.25 + COUNT * 0.9)) this.playSE?.('growTick', { params: { step: 0 } });
    }
    if (c.age >= LIFE) this.cur = null;
  }

  draw(g, { x = 640, y = 92, xCompact = x } = {}) {
    const c = this.cur;
    if (!c) return;
    if (c.rows.length > 1) this.drawCompact(g, c, xCompact, y);
    else this.drawSolo(g, c, x, y);
  }

  /** 台紙と見出し（両わきにハート）。戻り値：台紙の上の端 */
  frame(g, c, { x, y, w, h, size, title, headH }) {
    const t = c.age;
    const top = y - 14 * (1 - easeOut(Math.min(1, t / 0.3)));
    const left = x - w / 2;
    g.globalAlpha = Math.min(1, t / 0.3, Math.max(0, (LIFE - t) / 0.6));
    g.fillStyle = 'rgba(28,6,24,0.88)';
    g.strokeStyle = c.color;
    g.lineWidth = 1.8;
    g.shadowColor = c.color;
    g.shadowBlur = 12;
    g.beginPath();
    g.roundRect(left, top, w, h, 12);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = `bold ${size}px ${this.font}`;
    g.fillStyle = '#ffe3f1';
    g.fillText(title, x, top + headH / 2);
    const tw = g.measureText(title).width;
    for (const side of [-1, 1]) {
      g.save();
      g.translate(x + side * (tw / 2 + size * 0.9), top + headH / 2);
      drawShape(g, 'heart', size * 0.35, c.color);
      g.restore();
    }
    return top;
  }

  /** 1 人のカード：左に顔・真ん中に「18 → 23 / 55」とゲージ・右に、その子のウェブ */
  drawSolo(g, c, x, y) {
    const r = c.rows[0];
    const col = r.color ?? c.color;
    const tk = c.age - 0.25;
    const k = easeOut(tk / COUNT);
    const other = Math.max(r.newNodes.length, r.nodes[1] - r.nodes[0]) - 2;
    const names = r.newNodes.length ? `「${r.newNodes.slice(0, 2).join('」「')}」${other > 0 ? ` ほか ${other} つ` : ''}` : '';
    const headH = 40;
    g.save();
    const top = this.frame(g, c, { x, y, w: W, h: headH + 126, size: 18, headH, title: `${c.label} ― 女の子が、強くなった` });
    const left = x - W / 2;
    const y0 = top + headH;
    this.drawPortrait(g, r, left + 22 + PORTRAIT_R, y0 + 22 + PORTRAIT_R, k, tk, col);
    const x1 = left + 116;
    const x2 = left + W - 2 * WEB_R - 40;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `bold 16px ${this.font}`;
    g.fillStyle = '#ffffff';
    g.fillText(clip(g, r.name, x2 - x1), x1, y0 + 12);
    if (r.web) {
      this.countText(g, r, x1, y0 + 40, k, { big: 26, small: 14, label: true });
      this.bar(g, r, x1, y0 + 58, x2 - x1, 11, k, tk);
      this.drawWebLive(g, r, left + W - WEB_R - 18, y0 + 60, WEB_R, c.age, col);
    }
    if (names) {
      g.font = `13px ${this.font}`;
      g.fillStyle = '#d9c2ff';
      g.textAlign = 'left';
      g.fillText(clip(g, names, x2 - x1), x1, y0 + 84);
    }
    this.powerText(g, r, x1, y0 + (names || !r.web ? 106 : 88), k, 14, true);
    g.restore();
  }

  /** 小さなカード：1 人 1 行。上の真ん中に、マップを隠さない大きさで */
  drawCompact(g, c, x, y) {
    const rows = c.rows.slice(0, CMAX);
    const more = c.rows.length - rows.length;
    const headH = 30;
    g.save();
    const top = this.frame(g, c, { x, y, w: CW, h: headH + rows.length * CROW + (more > 0 ? 18 : 0) + 6, size: 14, headH, title: `${c.label} ― ${c.rows.length} 人が、強くなった` });
    const left = x - CW / 2;
    rows.forEach((r, i) => {
      const tk = c.age - 0.25 - i * 0.1;
      const k = easeOut(tk / COUNT);
      const col = r.color ?? c.color;
      const cy = top + headH + i * CROW + CROW / 2;
      this.drawFace(g, r, left + 12 + CPR, cy, k, tk, col);
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.font = `bold 13px ${this.font}`;
      g.fillStyle = '#ffffff';
      g.fillText(clip(g, r.name, 112), left + 48, cy);
      if (r.web) {
        this.drawWebPic(g, r, left + 186, cy, CWEB_R, tk, col);
        this.countText(g, r, left + 217, cy - 8, k, { big: 13, small: 11 });
        this.bar(g, r, left + 217, cy + 4, 100, 7, k, tk);
      }
      this.powerText(g, r, left + 332, cy, k, 12, false);
    });
    if (more > 0) {
      g.textAlign = 'center';
      g.font = `12px ${this.font}`;
      g.fillStyle = '#ffc6e2';
      g.fillText(`ほか ${more} 人も、強くなった`, x, top + headH + rows.length * CROW + 8);
    }
    g.restore();
  }

  /** 「18 → 23 / 55」（数え上がる）。周をまたいだら「1 周！ 4 / 55」・2 周目からは、うしろに「2 周目」 */
  countText(g, r, x, y, k, { big, small, label = false }) {
    const [b, a] = r.web;
    let px = x;
    const put = (text, size, color, gap = 0) => {
      g.font = `bold ${size}px ${this.font}`;
      g.fillStyle = color;
      g.fillText(text, px, y);
      px += g.measureText(text).width + gap;
    };
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    if (label) put('ウェブ', small, '#d9c2ff', 10);
    const from = r.lapUp ? 0 : b.open;
    const now = Math.round(from + (a.open - from) * k);
    if (r.lapUp) put(`${a.laps} 周！`, big * 0.8, GOLD, big * 0.3);
    else if (a.open > b.open) { put(String(b.open), big * 0.8, '#cdb8d8', big * 0.15); put('→', big * 0.7, GOLD, big * 0.15); }
    put(String(now), big, a.open > from ? GOLD : '#ffe3f1', big * 0.15);
    put(`/ ${a.size}`, small, '#cdb8d8', big * 0.4);
    if (a.lap > 1 && !r.lapUp) put(`${a.lap} 周目`, small, '#ff9fd0');
  }

  /** いまの周の進み：暗い所＝前まで・明るい所＝伸びた分（点で数えるので、ノードが開かなくても伸びる） */
  bar(g, r, x, y, w, h, k, tk) {
    const [b, a] = r.web;
    const old = r.lapUp ? 0 : b.frac;
    const now = old + (a.frac - old) * k;
    const col = r.lapUp ? GOLD : PINK;
    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, h / 2);
    g.fillStyle = 'rgba(0,0,0,0.6)';
    g.fill();
    g.clip();
    g.fillStyle = 'rgba(201,120,190,0.55)';
    g.fillRect(x, y, w * old, h);
    const gw = Math.max(now > old ? 2 : 0, w * (now - old));
    if (gw > 0) {
      const lg = g.createLinearGradient(x + w * old, 0, x + w * old + gw, 0);
      lg.addColorStop(0, col);
      lg.addColorStop(1, '#ffe3f1');
      g.fillStyle = lg;
      g.fillRect(x + w * old, y, gw, h);
      const sx = ((Math.max(0, tk) * 60) % (gw + 20)) - 10;   // 伸びた所を流れる光（はみ出さない）
      const s0 = Math.max(0, sx);
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.fillRect(x + w * old + s0, y, Math.max(0, Math.min(gw, sx + 5) - s0), h);
    }
    g.restore();
  }

  /** 吸う力・絶頂で吸う力の伸び（1% から）。wide：ことばを付けて、横に並べる */
  powerText(g, r, x, y, k, size, wide) {
    const list = [['drop', '吸う力', pct(r.drain), '#ffb3d9'], ['heart', '絶頂で吸う力', pct(r.climax), '#ff7ab8']].filter((e) => e[2] > 0).slice(0, wide ? 2 : 1);
    let px = x;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `bold ${size}px ${this.font}`;
    for (const [icon, label, n, color] of list) {
      g.save();
      g.translate(px + size * 0.4, y);
      drawShape(g, icon, size * 0.42, color);
      g.restore();
      px += size;
      const text = `${wide ? `${label} ` : ''}+${Math.round(n * Math.min(1, k * 1.05))}%`;
      g.fillStyle = color;
      g.fillText(text, px, y);
      px += g.measureText(text).width + size * 1.2;
    }
  }

  /** ウェブの中心から、いちばん外のノードまで（絵の倍率を決める） */
  webExt(sid) {
    return Math.max(...layoutFor(sid).nodes.map((n) => Math.hypot(n.x, n.y) + nodeRadius(n.kind))) + 10;
  }

  /** 1 人のカードのウェブ：新しいノードへ、糸が 1 本ずつ伸びて咲く */
  drawWebLive(g, r, cx, cy, R, age, col) {
    if (!r.view) return;
    const n = r.fresh.length;
    const gap = nodeGap(n);
    const at = (i) => NODE_AT + Math.min(i, MAX_STEPS) * gap;
    const hide = new Set(r.fresh.filter((_, i) => age < at(i)));
    const scale = R / this.webExt(r.sid);
    const accent = r.lapUp ? GOLD : col;
    g.save();
    g.fillStyle = 'rgba(14,5,20,0.75)';
    g.beginPath();
    g.arc(cx, cy, R + 4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = hexA(accent, 0.8);
    g.lineWidth = 1.5;
    g.stroke();
    drawWeb(g, r.view, { x: cx, y: cy, scale, seed: r.sid, hide });
    r.from ??= new Map();
    r.fresh.forEach((id, i) => {
      const t = age - at(i);
      if (t < 0 || t > 1.2) return;
      if (!r.from.has(id)) r.from.set(id, i < MAX_STEPS ? weaveSource(r.sid, id, r.view, hide) : null);
      drawWeaveIn(g, { seed: r.sid, id, from: r.from.get(id), cam: { x: cx, y: cy, scale }, k: t, color: accent });
    });
    const wave = age - at(n) - 0.1;
    if (n && wave > 0 && wave < 1.1 && (r.lapUp || n > MAX_STEPS)) drawWebWave(g, { x: cx, y: cy, R, k: wave / 1.1, color: accent, time: age });
    g.restore();
  }

  /** 小さなカードのウェブ：前と後の絵を先に描いておいて、ゆっくり入れ替える（何人分も、毎コマ描かない）。新しいノードの所に、ハート */
  drawWebPic(g, r, cx, cy, R, tk, col) {
    if (!r.view) return;
    const L = layoutFor(r.sid);
    const scale = R / Math.max(...L.nodes.map((n) => Math.hypot(n.x, n.y)));
    if (!r.pics) {
      const Q = 3;   // 細かく描いて、縮めて貼る
      r.pics = [new Set(r.fresh), null].map((hide) => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = Math.ceil((R + 2) * 2 * Q);
        drawWebTiny(cv.getContext('2d'), r.view, { x: cv.width / 2, y: cv.height / 2, R: R * Q, seed: r.sid, hide });
        return cv;
      });
    }
    const mix = Math.max(0, Math.min(1, (tk - 0.3) / 0.9));
    const a = g.globalAlpha;
    const S = (R + 2) * 2;
    g.save();
    g.drawImage(r.pics[0], cx - S / 2, cy - S / 2, S, S);
    if (mix > 0 && r.fresh.length) {
      g.globalAlpha = a * mix;
      g.drawImage(r.pics[1], cx - S / 2, cy - S / 2, S, S);
      g.globalAlpha = a * Math.sin(Math.min(1, mix) * Math.PI);
      for (const id of r.fresh.slice(0, 12)) {
        g.save();
        g.translate(cx + L.byId[id].x * scale, cy + L.byId[id].y * scale);
        drawShape(g, 'heart', 3.5, r.lapUp ? GOLD : col);
        g.restore();
      }
    }
    g.restore();
  }

  /** 小さなカードの顔 */
  drawFace(g, r, cx, cy, k, tk, col) {
    g.save();
    g.beginPath();
    g.arc(cx, cy, CPR, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = 'rgba(60,14,48,0.95)';
    g.fillRect(cx - CPR, cy - CPR, CPR * 2, CPR * 2);
    g.fillStyle = hexA(col, 0.5 * k);
    g.fillRect(cx - CPR, cy + CPR - CPR * k, CPR * 2, CPR * k);
    const sheet = getSpriteSheet(r.spriteId ?? r.sid);
    if (sheet?.image && sheet.meta) {
      g.translate(cx, cy);
      g.scale(0.62, 0.62);
      g.imageSmoothingEnabled = false;
      drawFrame(g, sheet, pickFrame(sheet, 'idle', Math.max(0, tk)), 0, 82);
    }
    g.restore();
    g.strokeStyle = col;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, CPR, 0, Math.PI * 2);
    g.stroke();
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
