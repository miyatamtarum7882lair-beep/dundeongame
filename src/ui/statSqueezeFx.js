// File: src/ui/statSqueezeFx.js
// 耐性・攻撃力を、女の子に搾り取られる演出（2026-12-12）。
//   左の HUD（ui/heroStatsHud.js）から、その能力のゲージを取り出し、その子のチャームポイントで搾る。
//     胸：おっぱいで挟んで、ぎゅっ……ぴゅっ／尻：お尻で挟んで押しつぶす／口：くちびるで吸い上げる
//     足：足の裏で踏んで挟む／手：握って、しごき上げる
//   搾るたびに、ゲージの中身（耐性）が、ぴゅっと上から噴き出して減る。搾り終えたら、ゲージは HUD に戻る
//   もとの耐性が 0 以下（もう搾れる物が無い）：搾っても何も出ない。かわりに、桃色の「弱さ」を上から注ぎこまれて、マイナスへ沈む
//   攻撃力（脱力など）：攻撃力の金のゲージを、同じように搾る（−%）
//   続けて来たときは、同じ能力ならまとめて（搾る回数が増える）、ちがう能力なら順番に
//   しっぽ（2026-12-12。召喚の子のうち、しっぽのある子）：横から伸びてきたしっぽの先が、ゲージの上に吸いついて、ちゅうちゅう吸い上げる。
//     吸うたびに、しっぽが脈打って膨らみ、吸った色がしっぽを伝って子の方（右）へ流れていく。先の形は tail：heart・devil・cat・wolf・maw
//   まとめて（2026-12-12。召喚の子の「まとめてどっぴゅん♡」）：耐性のゲージをぜんぶ取り出して束ね、その子のチャームポイントで束ごと搾る。
//     搾るたびに、どのゲージの先からも、いっせいに噴き出す。最後の 1 回で「まとめてどっぴゅん♡」
import { ATTRS } from '../data/enemies.js';
import { drawResistGauge, resistText, resistTextColor } from './heroStatsHud.js';

const OUT = 0.45;     // 取り出す
const PULSE = 0.55;   // 1 回搾る
const BACK = 0.5;     // 戻す
const MAX_PULSES = 6;
const SCALE = 2.3;    // 取り出したゲージの大きさ
const STAGE = { x: 300, y: 400 };   // 取り出したゲージを置くところ（HUD の右。主人公より左）

const SKIN = '#ffd9c9';
const SKIN_D = '#f3a7a0';
const SE = {
  bust: ['pressBounce', 'climaxDrainMilk'], hip: ['muchiPress', 'thighSquish'], mouth: ['vacuumKiss', 'succubusSuck'],
  foot: ['footPress', 'expSquish'], hand: ['expSquish', 'climaxDrainMilk'], tail: ['vacuumKiss', 'succubusSuck']
};
// しっぽの色（先の形ごと）：[しっぽ, ふち, 先]
const TAIL_LOOK = {
  heart: ['#2a1424', '#5a2a48', '#ff4f9a'], devil: ['#3a0a18', '#801838', '#1a0408'], cat: ['#ffe08a', '#d0a040', '#fff4c8'],
  wolf: ['#d8dcef', '#9aa0c0', '#ffffff'], maw: ['#7a50b0', '#4a2a80', '#ff6fb8']
};
const TAIL_SUCK = 0.6;   // 吸った色が、しっぽを伝って根もとへ届くまで（秒）

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

export class StatSqueezeFx {
  /** @param {{ font: string, playSE?: (id: string) => void }} o */
  constructor({ font, playSE = () => {} }) {
    this.font = font;
    this.playSE = playSE;
    this.queue = [];
    this.job = null;
    this.drops = [];
    this.texts = [];
    this.jets = [];     // ぴゅっの筋（2026-12-12：太く・何本も）
    this.splats = [];   // 噴き出した口の、はじける輪
  }

  /**
   * kind：'resist'（attr・before・after）／'atk'（attr：搾る部位・before・after は倍率 0〜1）。by：その子（名前・色）
   */
  push({ kind, attr, part = attr, before, after, by = null, color = '#ff6fb8', tail = null, items = null, pulses = 3 }) {
    if (kind === 'batch') { this.pushBatch({ items, part, by, color, tail, pulses }); return; }
    const key = kind === 'atk' ? 'atk' : `resist.${attr}`;
    const same = [this.job, ...this.queue].find((j) => j && j.key === key && j.phase !== 'back');
    if (same) {   // 同じ能力：まとめて、搾る回数を増やす
      same.after = after;
      same.pulses = Math.min(MAX_PULSES, same.pulses + 1);
      return;
    }
    const p = part === 'tail' && TAIL_LOOK[tail] ? 'tail' : ATTRS[part] ? part : 'bust';
    this.queue.push({ key, kind, attr, part: p, tail: p === 'tail' ? tail : null, sucks: [], before, after, by, color, pulses: 1, t: 0, done: 0, inject: kind === 'resist' && before <= 0 });
    if (this.queue.length > 4) this.queue.shift();
  }

  /** まとめて：items [{ attr, before, after }]（耐性）。束ねて、pulses 回まとめて搾る（いま搾っているものより先に） */
  pushBatch({ items, part, by, color, tail, pulses }) {
    const list = (items ?? []).filter((it) => it && ATTRS[it.attr]);
    if (!list.length) return;
    const p = part === 'tail' && TAIL_LOOK[tail] ? 'tail' : ATTRS[part] ? part : 'bust';
    const n = Math.max(1, Math.min(MAX_PULSES, pulses));
    const gap = 10 * SCALE * 0.8 + 20;
    const subs = list.map((it, i) => ({
      key: `resist.${it.attr}`, kind: 'resist', attr: it.attr, part: p, before: it.before, after: it.after, pulses: n, done: 0, t: 0, sucks: [],
      inject: it.before <= 0, color, by, toCx: STAGE.x + 40 + (i - (list.length - 1) / 2) * gap, wMul: 0.8, quietText: true
    }));
    this.queue.unshift({ key: 'batch', kind: 'batch', part: p, tail: p === 'tail' ? tail : null, sucks: [], subs, by, color, pulses: n, t: 0, done: 0, inject: false });
    if (this.queue.length > 4) this.queue.pop();
  }

  /** いま取り出しているゲージ（HUD の空き） */
  outKeys() {
    if (this.job?.kind === 'batch') return new Set(this.job.subs.map((x) => x.key));
    return new Set(this.job ? [this.job.key] : []);
  }

  active() {
    return Boolean(this.job || this.queue.length || this.drops.length || this.texts.length || this.jets.length || this.splats.length);
  }

  update(dt) {
    if (!this.job && this.queue.length) this.job = this.queue.shift();
    const j = this.job;
    if (j) {
      j.t += dt;
      const squeezeEnd = OUT + j.pulses * PULSE;
      // 搾った瞬間（1 回ごとの山）
      while (j.done < j.pulses && j.t >= OUT + j.done * PULSE + PULSE * 0.45) {
        j.done += 1;
        this.onPulse(j);
      }
      j.phase = j.t < OUT ? 'out' : j.t < squeezeEnd ? 'squeeze' : 'back';
      for (const q of j.sucks) q.age += dt;
      j.sucks = j.sucks.filter((q) => q.age < TAIL_SUCK);
      if (j.t >= squeezeEnd + BACK) this.job = null;
    }
    for (const d of this.drops) {
      d.vy += (d.g ?? 900) * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
    }
    this.drops = this.drops.filter((d) => d.life > 0);
    for (const q of this.jets) q.age += dt;
    this.jets = this.jets.filter((q) => q.age < q.life);
    for (const q of this.splats) q.age += dt;
    this.splats = this.splats.filter((q) => q.age < q.life);
    for (const t of this.texts) t.life -= dt;
    this.texts = this.texts.filter((t) => t.life > 0);
  }

  /** いまの、見た目の値（搾った回数に合わせて before → after） */
  valueOf(j) {
    const k = j.pulses ? Math.min(1, j.done / j.pulses) : 1;
    return j.before + (j.after - j.before) * k;
  }

  onPulse(j) {
    if (j.kind === 'batch') {
      const [press, spurt] = SE[j.part] ?? SE.bust;
      this.playSE(j.done === 1 ? press : spurt);
      if (j.done >= j.pulses) this.playSE('climaxDrainMilk');
      for (const sub of j.subs) { sub.done = j.done; this.onPulse(sub); }
      const last = j.done >= j.pulses;
      const G = this.gaugeAt(j.subs[0], 1);
      if (j.part === 'tail') j.sucks.push({ age: 0 });
      this.texts.push({ x: last ? STAGE.x - 90 : STAGE.x + 150, y: last ? G.top - 120 : G.top + 30 + 34 * (j.done % 3), text: last ? 'まとめて、どっぴゅん♡' : j.done === 1 ? 'ぎゅうっ……♡' : 'ぴゅっ、ぴゅるっ♡', color: last ? '#ffffff' : '#ffd6ec', life: last ? 1.6 : 1.0, max: last ? 1.6 : 1.0, size: last ? 30 : 20 });
      if (last) {
        const total = j.subs.reduce((n, x) => n + Math.max(0, x.before - x.after), 0);
        this.texts.push({ x: STAGE.x - 40, y: G.top + G.h + 46, text: `耐性 ぜんぶで −${Math.round(total)}`, color: '#ff6fa8', life: 1.6, max: 1.6, size: 20 });
      }
      return;
    }
    const [press, spurt] = j.quietText ? [null, null] : SE[j.part] ?? SE.bust;
    if (press) this.playSE(j.done === 1 ? press : spurt);
    const g = this.gaugeAt(j, 1);
    const tip = { x: g.cx, y: g.top };
    const per = Math.abs(j.after - j.before) / j.pulses;
    const amt = j.kind === 'atk' ? `${Math.round(per * 100)}%` : String(Math.max(1, Math.round(per)));
    if (j.inject) {
      // 0 以下：もう出ない。上から、桃色の弱さを注がれる
      for (let i = 0; i < 6; i++) this.drops.push({ x: tip.x + (Math.random() - 0.5) * 10, y: tip.y - 60 - Math.random() * 20, vx: (Math.random() - 0.5) * 20, vy: 120 + Math.random() * 80, g: 600, life: 0.45, r: 3 + Math.random() * 2, color: '#ff4f9a', heart: i % 3 === 0 });
      if (!j.quietText) this.texts.push({ x: g.cx + 40, y: g.top + g.h * 0.6 + 22 * (this.texts.length % 3), text: `−${amt}`, color: '#ff6fa8', life: 0.9, max: 0.9 });
      return;
    }
    // しっぽ：吸った色が、しっぽを伝って流れていく（しっぽが脈打つ）
    if (j.part === 'tail') {
      j.sucks.push({ age: 0 });
      const last = j.done >= j.pulses;
      if (!j.quietText) this.texts.push({ x: g.cx + 44, y: g.top + 10 + 24 * (this.texts.length % 3), text: `${last ? 'じゅるるっ♡' : 'ちゅうっ♡'} −${amt}`, color: '#ffd6ec', life: 1.0, max: 1.0, size: last ? 22 : 18 });
      this.splats.push({ x: tip.x, y: tip.y, age: 0, life: 0.35, r: 26, color: '#ff9fd0' });
      for (let i = 0; i < 12; i++) this.drops.push({ x: tip.x + (Math.random() - 0.5) * 8, y: tip.y, vx: (Math.random() - 0.5) * 40, vy: -120 - Math.random() * 60, g: -100, life: 0.3, r: 2 + Math.random() * 2, color: i % 2 ? '#ffffff' : '#9ff0e0', heart: i === 0 });
      return;
    }
    // ぴゅっ：ゲージの上から噴き出す（口は、くちびるへ吸い上げられる）
    const up = j.part === 'mouth';
    const col = j.kind === 'atk' ? '#ffd36b' : '#9ff0e0';
    const last = j.done >= j.pulses;   // 最後の 1 回：どぴゅっ（いちばん多く・高く）
    const k = last ? 1.5 : 1;
    const n = Math.round((up ? 14 : 20) * k);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * (up ? 0.5 : 1.4);
      const s = (up ? 170 + Math.random() * 90 : 300 + Math.random() * 260) * (last ? 1.2 : 1);
      this.drops.push({ x: tip.x + (Math.random() - 0.5) * 6, y: tip.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: up ? -200 : 900, life: up ? 0.38 : 0.85 + Math.random() * 0.25, r: 2.5 + Math.random() * 3 * k, color: i % 4 === 0 ? '#ffffff' : i % 5 === 1 ? '#ff9fd0' : col, heart: i % 6 === 0, streak: !up });
    }
    // 太い筋が、何本も噴き上がる
    for (let i = 0; i < (last ? 4 : 3); i++) this.jets.push({ x: tip.x, y: tip.y, age: -i * 0.035, life: 0.32, h: (up ? 70 : 110 + Math.random() * 50) * k, bend: (Math.random() - 0.5) * (up ? 10 : 40), w: (up ? 3 : 5) * k - i * 0.8, color: i === 0 ? '#ffffff' : col, up });
    this.splats.push({ x: tip.x, y: tip.y, age: 0, life: 0.4, r: 30 * k, color: col });
    if (!j.quietText) this.texts.push({ x: g.cx + 44, y: g.top + 10 + 24 * (this.texts.length % 3), text: `${last && j.pulses > 1 ? 'どぴゅっ♡' : Math.random() < 0.5 ? 'ぴゅっ♡' : 'ぴゅるっ♡'} −${amt}`, color: last ? '#ffffff' : '#ffd6ec', life: 1.0, max: 1.0, size: last ? 24 : 19 });
  }

  /** ゲージの位置（k：取り出しの進み 0〜1） */
  gaugeAt(j, k) {
    const s = j.slot;
    const from = s ? { cx: s.cx, top: s.top, w: s.w, h: s.h } : { cx: STAGE.x, top: STAGE.y - 70, w: 10, h: 64 };
    const W = 10 * SCALE * (j.wMul ?? 1);
    const H = 64 * SCALE;
    const to = { cx: j.toCx ?? STAGE.x, top: STAGE.y - H / 2, w: W, h: H };
    const e = ease(k);
    return { cx: from.cx + (to.cx - from.cx) * e, top: from.top + (to.top - from.top) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ resist: Record<string, {cx:number, top:number, w:number, h:number}>, atk: {x:number,y:number,w:number,h:number} }} slots HUD の場所（画面の座標）
   */
  draw(g, slots) {
    const j = this.job;
    if (j?.kind === 'batch') this.drawBatch(g, j, slots);
    else if (j) {
      const s = j.kind === 'atk' ? slots?.atk && { cx: slots.atk.x + slots.atk.w - 14, top: slots.atk.y, w: 10, h: slots.atk.h } : slots?.resist?.[j.attr];
      if (s) j.slot = s;
      const squeezeEnd = OUT + j.pulses * PULSE;
      const k = j.t < OUT ? j.t / OUT : j.t < squeezeEnd ? 1 : 1 - (j.t - squeezeEnd) / BACK;
      const G = this.gaugeAt(j, clamp01(k));
      // 1 回の搾り：押しこむ（0〜0.45）→ ゆるめる
      let press = 0;
      if (j.phase === 'squeeze') {
        const q = ((j.t - OUT) % PULSE) / PULSE;
        press = q < 0.45 ? ease(q / 0.45) : 1 - ease((q - 0.45) / 0.55);
      }
      const show = clamp01(k * 1.6);
      g.save();
      // 取り出した線（HUD とつながっている）
      if (j.slot && k > 0.05) {
        g.globalAlpha = 0.35 * show;
        g.strokeStyle = j.color;
        g.setLineDash([4, 5]);
        g.beginPath();
        g.moveTo(j.slot.cx, j.slot.top + j.slot.h / 2);
        g.lineTo(G.cx, G.top + G.h / 2);
        g.stroke();
        g.setLineDash([]);
      }
      g.globalAlpha = 1;
      // まわりに、その子の色の光
      if (show > 0.3) {
        const gr = g.createRadialGradient(G.cx, G.top + G.h / 2, 10, G.cx, G.top + G.h / 2, G.h * 0.9);
        gr.addColorStop(0, `${j.color}55`);
        gr.addColorStop(1, `${j.color}00`);
        g.fillStyle = gr;
        g.globalAlpha = show;
        g.fillRect(G.cx - G.h, G.top - G.h * 0.5, G.h * 2, G.h * 2);
        g.globalAlpha = 1;
      }
      // 挟む側（奥）→ ゲージ → 挟む側（手前）
      const partK = j.phase === 'out' ? clamp01((j.t - OUT * 0.5) / (OUT * 0.5)) : j.phase === 'back' ? clamp01(1 - (j.t - squeezeEnd) / (BACK * 0.6)) : 1;
      const pinch = j.part === 'mouth' || j.part === 'hand' || j.part === 'tail' ? 0.18 * press : 0.42 * press;
      this.drawGauge(g, j, G, pinch);
      if (partK > 0) this.drawPart(g, j, G, press, partK);
      // 名札
      if (j.phase === 'squeeze') {
        const name = j.kind === 'atk' ? '攻撃力' : `${ATTRS[j.attr]?.label ?? ''}の耐性`;
        const what = j.inject ? 'もう出ない……かわりに、弱さを注がれる' : j.part === 'tail' ? 'しっぽで、ちゅうちゅう吸われる' : '搾り取られる';
        g.font = `bold 15px ${this.font}`;
        g.textAlign = 'center';
        g.textBaseline = 'bottom';
        g.lineWidth = 4;
        g.strokeStyle = 'rgba(40,0,22,.9)';
        const t1 = `${j.by?.name ? `${j.by.name}に、` : ''}${name}を`;
        const y1 = G.top - 74;
        g.strokeText(t1, G.cx, y1);
        g.fillStyle = '#fff';
        g.fillText(t1, G.cx, y1);
        g.font = `bold 13px ${this.font}`;
        g.strokeText(what, G.cx, y1 + 18);
        g.fillStyle = j.inject ? '#ff6fa8' : '#ffd6ec';
        g.fillText(what, G.cx, y1 + 18);
      }
      g.restore();
    }
    // ぴゅっの筋・はじける輪・しずく
    g.save();
    g.lineCap = 'round';
    for (const q of this.jets) {
      if (q.age < 0) continue;
      const u = clamp01(q.age / q.life);
      const head = Math.min(1, u * 2.2);   // 先が伸びきってから、根もとが離れていく
      const tail = Math.max(0, u * 1.6 - 0.6);
      const pt = (s) => ({ x: q.x + q.bend * s * s, y: q.y - q.h * s * (q.up ? 1 : 1 - 0.25 * s) });
      const a = pt(tail);
      const b = pt(head);
      const m = pt((tail + head) / 2);
      g.globalAlpha = 0.9 * (1 - u * 0.6);
      g.strokeStyle = q.color;
      g.lineWidth = Math.max(1, q.w * (1 - u * 0.5));
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.quadraticCurveTo(m.x + q.bend * 0.2, m.y, b.x, b.y);
      g.stroke();
    }
    for (const q of this.splats) {
      const u = clamp01(q.age / q.life);
      g.globalAlpha = 0.8 * (1 - u);
      g.strokeStyle = q.color;
      g.lineWidth = 3 * (1 - u) + 1;
      g.beginPath();
      g.ellipse(q.x, q.y, q.r * (0.3 + u), q.r * 0.4 * (0.3 + u), 0, 0, Math.PI * 2);
      g.stroke();
    }
    for (const d of this.drops) {
      g.globalAlpha = clamp01(d.life * 3);
      g.fillStyle = d.color;
      if (d.heart) drawHeart(g, d.x, d.y, d.r * 2.2);
      else {
        const sp = Math.hypot(d.vx, d.vy);
        const st = d.streak ? 1 + Math.min(2.2, sp / 260) : 1.5;   // 勢いのある雫は、細長く
        g.beginPath();
        g.ellipse(d.x, d.y, d.r, d.r * st, Math.atan2(d.vy, d.vx) + Math.PI / 2, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.font = `bold 16px ${this.font}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    for (const t of this.texts) {
      const a = t.life / t.max;
      g.globalAlpha = clamp01(a * 2);
      const y = t.y - (1 - a) * 22;
      g.font = `900 ${t.size ?? 16}px ${this.font}`;
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(40,0,22,.9)';
      g.strokeText(t.text, t.x, y);
      g.fillStyle = t.color;
      g.fillText(t.text, t.x, y);
    }
    g.restore();
  }

  /** まとめて：束ねたゲージを、チャームポイントで束ごと搾る */
  drawBatch(g, j, slots) {
    const squeezeEnd = OUT + j.pulses * PULSE;
    const k = j.t < OUT ? j.t / OUT : j.t < squeezeEnd ? 1 : 1 - (j.t - squeezeEnd) / BACK;
    let press = 0;
    if (j.phase === 'squeeze') {
      const q = ((j.t - OUT) % PULSE) / PULSE;
      press = q < 0.45 ? ease(q / 0.45) : 1 - ease((q - 0.45) / 0.55);
    }
    const show = clamp01(k * 1.6);
    const mid = j.subs.reduce((n, x) => n + x.toCx, 0) / j.subs.length;
    const Gs = j.subs.map((sub) => {
      const sl = slots?.resist?.[sub.attr];
      if (sl) sub.slot = sl;
      const G = this.gaugeAt(sub, clamp01(k));
      return { ...G, cx: G.cx + (mid - G.cx) * 0.22 * press };   // 束がぎゅっと寄る
    });
    g.save();
    // HUD とつながる線
    j.subs.forEach((sub, i) => {
      if (!sub.slot || k <= 0.05) return;
      g.globalAlpha = 0.3 * show;
      g.strokeStyle = j.color;
      g.setLineDash([4, 5]);
      g.beginPath();
      g.moveTo(sub.slot.cx, sub.slot.top + sub.slot.h / 2);
      g.lineTo(Gs[i].cx, Gs[i].top + Gs[i].h / 2);
      g.stroke();
      g.setLineDash([]);
    });
    g.globalAlpha = 1;
    const left = Math.min(...Gs.map((G) => G.cx - G.w / 2));
    const right = Math.max(...Gs.map((G) => G.cx + G.w / 2));
    const big = { cx: (left + right) / 2, top: Math.min(...Gs.map((G) => G.top)), w: right - left, h: Math.max(...Gs.map((G) => G.h)) };
    if (show > 0.3) {
      const gr = g.createRadialGradient(big.cx, big.top + big.h / 2, 10, big.cx, big.top + big.h / 2, big.h * 1.1);
      gr.addColorStop(0, `${j.color}66`);
      gr.addColorStop(1, `${j.color}00`);
      g.fillStyle = gr;
      g.globalAlpha = show;
      g.fillRect(big.cx - big.h * 1.2, big.top - big.h * 0.6, big.h * 2.4, big.h * 2.2);
      g.globalAlpha = 1;
    }
    // 束ねるリボン（ハート）
    if (k > 0.6) {
      g.globalAlpha = clamp01((k - 0.6) * 2.5);
      g.strokeStyle = '#ff4f9a';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(big.cx - big.w / 2 - 6, big.top + big.h * 0.78);
      g.lineTo(big.cx + big.w / 2 + 6, big.top + big.h * 0.78);
      g.stroke();
      g.fillStyle = '#ff4f9a';
      drawHeart(g, big.cx, big.top + big.h * 0.78 + 2, 16);
      g.globalAlpha = 1;
    }
    const pinch = j.part === 'mouth' || j.part === 'hand' || j.part === 'tail' ? 0.12 * press : 0.3 * press;
    j.subs.forEach((sub, i) => { sub.phase = j.phase; this.drawGauge(g, sub, Gs[i], pinch); });
    const partK = j.phase === 'out' ? clamp01((j.t - OUT * 0.5) / (OUT * 0.5)) : j.phase === 'back' ? clamp01(1 - (j.t - squeezeEnd) / (BACK * 0.6)) : 1;
    if (partK > 0) this.drawPart(g, j, big, press, partK);
    if (j.phase === 'squeeze') {
      g.font = `bold 16px ${this.font}`;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(40,0,22,.9)';
      const t1 = `${j.by?.name ? `${j.by.name}に、` : ''}耐性を、まとめて`;
      const y1 = big.top - 78;
      g.strokeText(t1, big.cx, y1);
      g.fillStyle = '#fff';
      g.fillText(t1, big.cx, y1);
      g.font = `bold 13px ${this.font}`;
      const what = j.part === 'tail' ? 'しっぽで、束ごとちゅうちゅう吸われる' : '束ごと、搾り取られる';
      g.strokeText(what, big.cx, y1 + 18);
      g.fillStyle = '#ffd6ec';
      g.fillText(what, big.cx, y1 + 18);
    }
    g.restore();
  }

  /** 取り出したゲージ（pinch：まん中のくびれ 0〜1） */
  drawGauge(g, j, G, pinch) {
    const v = this.valueOf(j);
    g.save();
    // まん中が、くびれる（挟まれている）
    g.translate(G.cx, G.top + G.h / 2);
    g.scale(1 - pinch, 1 + pinch * 0.12);
    g.translate(-G.cx, -(G.top + G.h / 2));
    if (j.kind === 'atk') {
      // 攻撃力：金のゲージ（下から。1 = いつもの攻撃力）
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.beginPath();
      g.roundRect(G.cx - G.w / 2, G.top, G.w, G.h, G.w / 2);
      g.fill();
      const fh = G.h * clamp01(v);
      g.fillStyle = '#ffd36b';
      g.fillRect(G.cx - G.w / 2 + 2, G.top + G.h - fh, G.w - 4, fh);
      g.strokeStyle = '#ffd36b';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(G.cx - G.w / 2, G.top, G.w, G.h, G.w / 2);
      g.stroke();
    } else {
      drawResistGauge(g, { cx: G.cx, top: G.top, w: G.w, h: G.h, r: Math.round(v), color: ATTRS[j.attr]?.color ?? '#fff' });
    }
    g.restore();
    // 値
    g.save();
    g.font = `bold ${Math.round(12 + 6 * (G.w / (10 * SCALE)))}px ${this.font}`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40,0,22,.9)';
    const txt = j.kind === 'atk' ? `×${v.toFixed(2)}` : resistText(Math.round(v));
    g.strokeText(txt, G.cx, G.top + G.h + 6);
    g.fillStyle = j.kind === 'atk' ? '#ffd36b' : resistTextColor(Math.round(v));
    g.fillText(txt, G.cx, G.top + G.h + 6);
    g.restore();
  }

  /** チャームポイント（press：押しこみ 0〜1・k：出てくる 0〜1） */
  drawPart(g, j, G, press, k) {
    const cx = G.cx;
    const cy = G.top + G.h / 2;
    const H = G.h;
    g.save();
    g.globalAlpha = k;
    const part = j.part;
    if (part === 'tail') {
      this.drawTail(g, j, G, press, k);
    } else if (part === 'bust' || part === 'hip') {
      // 左右から挟む：おっぱい（先っぽつき）・お尻（割れ目の影）
      const R = part === 'bust' ? H * 0.34 : H * 0.4;
      const open = (1 - k) * R * 1.4;
      const gap = G.w / 2 + R * (0.92 - 0.3 * press) + open;
      for (const side of [-1, 1]) {
        const x = cx + side * gap;
        const y = cy + (part === 'hip' ? H * 0.08 : 0);
        g.save();
        g.translate(x, y);
        g.scale(1 - 0.16 * press, 1 + 0.1 * press);
        const gr = g.createRadialGradient(-side * R * 0.25, -R * 0.35, R * 0.1, 0, 0, R);
        gr.addColorStop(0, '#fff1ea');
        gr.addColorStop(0.6, SKIN);
        gr.addColorStop(1, part === 'hip' ? '#d99ab8' : SKIN_D);
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, R, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = part === 'hip' ? 'rgba(150,60,110,.55)' : 'rgba(200,90,110,.55)';
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,.55)';
        g.beginPath();
        g.ellipse(-side * R * 0.3, -R * 0.45, R * 0.22, R * 0.12, -0.5 * side, 0, Math.PI * 2);
        g.fill();
        if (part === 'bust') {
          g.fillStyle = '#ff8fb0';
          g.beginPath();
          g.arc(side * R * 0.38, R * 0.12, R * 0.09, 0, Math.PI * 2);
          g.fill();
        } else {
          g.strokeStyle = 'rgba(160,60,110,.35)';
          g.lineWidth = 2;
          g.beginPath();
          g.arc(0, R * 0.2, R * 0.75, Math.PI * (side < 0 ? 0.05 : 0.6), Math.PI * (side < 0 ? 0.4 : 0.95));
          g.stroke();
        }
        g.restore();
      }
      // 押しこむたびに、ハート
      if (press > 0.85) {
        g.fillStyle = j.color;
        drawHeart(g, cx, cy - R * 1.15, 14);
      }
    } else if (part === 'mouth') {
      // くちびる：ゲージの先を咥えて、吸い上げる
      const y = G.top - 6 - (1 - k) * 40 + press * 6;
      const w = G.w * 1.9 * (1 - 0.18 * press);
      g.fillStyle = '#e0314f';
      g.beginPath();
      g.ellipse(cx, y - 7, w * 0.5, 9, 0, Math.PI, 0);
      g.fill();
      g.beginPath();
      g.ellipse(cx, y + 4, w * 0.48, 11 + 3 * press, 0, 0, Math.PI);
      g.fill();
      g.fillStyle = '#ff7f9a';
      g.beginPath();
      g.ellipse(cx - w * 0.12, y + 7, w * 0.16, 3, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#5a0a24';
      g.beginPath();
      g.ellipse(cx, y - 1, G.w * 0.55, 3 + 2 * press, 0, 0, Math.PI * 2);
      g.fill();
    } else if (part === 'foot') {
      // 足の裏：左右から踏んで挟む
      const open = (1 - k) * 60;
      for (const side of [-1, 1]) {
        const x = cx + side * (G.w / 2 + 16 - 10 * press + open);
        g.save();
        g.translate(x, cy);
        g.scale(side, 1);
        g.fillStyle = SKIN;
        g.beginPath();
        g.roundRect(0, -H * 0.42, 26, H * 0.84, 13);
        g.fill();
        g.fillStyle = SKIN_D;
        for (let i = 0; i < 5; i++) {
          g.beginPath();
          g.arc(8 + i * 0.5, -H * 0.42 - 2 + i * 7, 5 - i * 0.5, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = 'rgba(255,143,176,.45)';
        g.beginPath();
        g.ellipse(6, H * 0.08, 6, H * 0.18, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    } else {
      // 手：握って、根もとから先へ、しごき上げる
      const y = cy + H * 0.28 - press * H * 0.5;
      const x = cx - G.w / 2 - 8 - (1 - k) * 50;
      g.fillStyle = SKIN;
      g.beginPath();
      g.roundRect(x - 16, y - 18, 22, 36, 9);
      g.fill();
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? SKIN : '#ffe6dc';
        g.beginPath();
        g.roundRect(x + 2, y - 16 + i * 9, G.w + 14, 8, 4);
        g.fill();
      }
      g.fillStyle = '#ff8fb0';
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(x + G.w + 14, y - 12 + i * 9, 2.2, 0, Math.PI * 2);
        g.fill();
      }
    }
    // 0 以下：注ぎこまれる桃色の流れ
    if (j.inject && j.phase === 'squeeze') {
      g.globalAlpha = 0.5 + 0.5 * press;
      g.strokeStyle = '#ff4f9a';
      g.lineWidth = 3 + 3 * press;
      g.beginPath();
      g.moveTo(cx, G.top - 60);
      g.quadraticCurveTo(cx + 6, G.top - 30, cx, G.top + 2);
      g.stroke();
    }
    g.restore();
  }
  /** しっぽ：横から伸びて、先がゲージの上に吸いつく。吸うたびに脈打って膨らみ、吸った色が根もとへ流れていく */
  drawTail(g, j, G, press, k) {
    const [body, edge, tipCol] = TAIL_LOOK[j.tail] ?? TAIL_LOOK.heart;
    const P = tailPath(G, k, press, j.t);
    const thick = j.tail === 'wolf' ? 18 : j.tail === 'maw' ? 15 : j.tail === 'cat' ? 12 : 11;
    // 本体（ふち → 中）
    for (const [col, w] of [[edge, thick + 4], [body, thick]]) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(P.b0.x, P.b0.y);
      g.bezierCurveTo(P.c1.x, P.c1.y, P.c2.x, P.c2.y, P.tip.x, P.tip.y);
      g.stroke();
    }
    if (j.tail === 'wolf') {   // ふさふさ
      g.fillStyle = body;
      for (let u = 0.15; u < 0.95; u += 0.1) {
        const p = P.at(u);
        g.beginPath();
        g.arc(p.x + Math.sin(u * 30) * 3, p.y + Math.cos(u * 23) * 3, thick * 0.7, 0, Math.PI * 2);
        g.fill();
      }
    }
    // 脈打つ膨らみ：吸った色が、先から根もとへ
    for (const q of j.sucks) {
      const u = 1 - q.age / TAIL_SUCK;
      const p = P.at(Math.max(0, Math.min(1, u)));
      const r = thick * 0.75 + 5 * Math.sin(Math.PI * (q.age / TAIL_SUCK));
      g.fillStyle = body;
      g.beginPath();
      g.arc(p.x, p.y, r + 2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#9ff0e0';
      g.globalAlpha *= 0.85;
      g.beginPath();
      g.arc(p.x, p.y, r * 0.6, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha /= 0.85;
    }
    // 先の形
    const t = P.tip;
    const s = 1 + 0.25 * press;
    g.save();
    g.translate(t.x, t.y);
    g.scale(s, s);
    if (j.tail === 'heart') {
      g.fillStyle = tipCol;
      drawHeart(g, 0, -10, 26);
    } else if (j.tail === 'devil') {
      g.fillStyle = tipCol;
      g.beginPath();
      g.moveTo(0, 4);
      g.lineTo(-11, -16);
      g.quadraticCurveTo(0, -10, 11, -16);
      g.closePath();
      g.fill();
    } else if (j.tail === 'cat' || j.tail === 'wolf') {
      g.fillStyle = tipCol;
      g.beginPath();
      g.ellipse(0, -8, thick * 0.8, thick * 1.1, 0, 0, Math.PI * 2);
      g.fill();
    } else {   // 口のある尾：咥えて吸う
      g.fillStyle = edge;
      g.beginPath();
      g.ellipse(0, -10, 18, 15, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = tipCol;
      g.beginPath();
      g.ellipse(0, -1, 13 - 2 * press, 6 + 3 * press, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#3a0820';
      g.beginPath();
      g.ellipse(0, -1, 8 - 2 * press, 3 + 2 * press, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // 吸いついているあいだ：ハートの泡
    if (press > 0.6) {
      g.fillStyle = j.color;
      drawHeart(g, t.x + 22, t.y - 30 - press * 6, 12);
    }
  }
}

/** しっぽの曲線（根もと：右上の外 → 先：ゲージの上）。u：0 = 根もと・1 = 先 */
function tailPath(G, k, press, t) {
  const cx = G.cx;
  const top = G.top;
  const sway = Math.sin(t * 5) * 8 * (1 - press);
  const b0 = { x: cx + 250, y: top + G.h * 0.3 };
  const tipTo = { x: cx, y: top - 4 + press * 5 };
  const tip = { x: b0.x + (tipTo.x - b0.x) * k, y: b0.y + (tipTo.y - b0.y) * k };
  const c1 = { x: cx + 190 + sway, y: top - G.h * 0.55 };
  const c2 = { x: tip.x + 40 * k + sway, y: tip.y - 110 * k };
  const at = (u) => {
    const v = 1 - u;
    return {
      x: v * v * v * b0.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * tip.x,
      y: v * v * v * b0.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * tip.y
    };
  };
  return { b0, c1, c2, tip, at };
}

function drawHeart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s * 0.6, y - s * 0.1, x - s * 0.35, y - s * 0.6, x, y - s * 0.25);
  g.bezierCurveTo(x + s * 0.35, y - s * 0.6, x + s * 0.6, y - s * 0.1, x, y + s * 0.35);
  g.fill();
}
