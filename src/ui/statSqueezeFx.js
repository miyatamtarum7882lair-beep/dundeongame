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
import { drawResistGauge, resistText, resistTextColor, drawAtkSword } from './heroStatsHud.js';
import { drawPinchPair, drawFeet, drawLips, drawHandBack, drawHandFront, drawStomp } from './squeezeParts.js';
import { fxImg, drawFxBox } from './fxImages.js';

// 2026-12-13：足・お尻は、挟む（pinch）か、上から踏みつける（stomp）。踏みつけは、ゲージの先がつぶれて、横へ噴き出す
const STOMP_PARTS = new Set(['foot', 'hip']);
const STOMP_CHANCE = 0.5;
const CRUSH = 0.2;   // 踏みつけで、ゲージがつぶれる割合
// 2026-12-13：大・中・小（balance の squeezeTiers のくじ。戦闘が tier を渡す）。pulses：搾る回数・sz：噴き出しの大きさ
const TIERS = {
  small: { pulses: 2, sz: 0.7, what: 'ちょっとだけ、搾り取られる', last: 'ぴゅくっ♡', tag: '小', tagColor: '#9fd8ff' },
  mid: { pulses: 3, sz: 1, what: '搾り取られる', last: 'どぴゅっ♡', tag: '中', tagColor: '#ffb0d8' },
  big: { pulses: 5, sz: 1.35, what: 'たっぷり、搾り取られる……！', last: 'どぴゅるるるっ♡♡', tag: '大', tagColor: '#ff4f9a' }
};
const tierOf = (id) => TIERS[id] ?? TIERS.mid;
const TIER_RANK = { small: 0, mid: 1, big: 2 };
const modeFor = (part) => (STOMP_PARTS.has(part) && Math.random() < STOMP_CHANCE ? 'stomp' : 'pinch');

// 2026-12-13：ゆっくりに（前は 1.5 秒ほどで終わって、何をされたのか分からなかった）
const OUT = 0.7;      // 取り出す
const PULSE = 0.85;   // 1 回搾る
const BACK = 0.75;    // 戻す
const HOLD = 0.5;     // 搾り終えたあと、減った値を見せて止まる
const SINGLE_PULSES = 3;   // 1 つの能力でも、3 回に分けて搾る（ぎゅっ → ぴゅっ → どぴゅっ）
const MAX_PULSES = 6;
const SCALE = 2.3;    // 取り出したゲージの大きさ
const STAGE = { x: 300, y: 400 };   // 取り出したゲージを置くところ（HUD の右。主人公より左）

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
  push({ kind, attr, part = attr, before, after, by = null, color = '#ff6fb8', tail = null, items = null, pulses = 3, tier = 'mid' }) {
    if (kind === 'batch') { this.pushBatch({ items, part, by, color, tail, pulses }); return; }
    const key = kind === 'atk' ? 'atk' : `resist.${attr}`;
    const same = [this.job, ...this.queue].find((j) => j && j.key === key && j.phase !== 'back');
    if (same) {   // 同じ能力：まとめて、搾る回数を増やす（大・中・小は、大きいほう）
      same.after = after;
      same.pulses = Math.min(MAX_PULSES, same.pulses + 1);
      if ((TIER_RANK[tier] ?? 1) > (TIER_RANK[same.tier] ?? 1)) { same.tier = tier; same.sz = tierOf(tier).sz; }
      return;
    }
    const p = part === 'tail' && TAIL_LOOK[tail] ? 'tail' : ATTRS[part] ? part : 'bust';
    const T = tierOf(tier);
    this.queue.push({ key, kind, attr, part: p, mode: modeFor(p), tail: p === 'tail' ? tail : null, sucks: [], before, after, shown: before, by, color, pulses: T.pulses ?? SINGLE_PULSES, tier: TIERS[tier] ? tier : 'mid', sz: T.sz, t: 0, done: 0, inject: kind === 'resist' && before <= 0 });
    if (this.queue.length > 4) this.queue.shift();
  }

  /** まとめて：items [{ attr, before, after }]（耐性）。束ねて、pulses 回まとめて搾る（いま搾っているものより先に） */
  pushBatch({ items, part, by, color, tail, pulses }) {
    const list = (items ?? []).filter((it) => it && ATTRS[it.attr]);
    if (!list.length) return;
    const p = part === 'tail' && TAIL_LOOK[tail] ? 'tail' : ATTRS[part] ? part : 'bust';
    const n = Math.max(1, Math.min(MAX_PULSES, pulses));
    const gap = 10 * SCALE * 0.8 + 20;
    const mode = modeFor(p);
    const subs = list.map((it, i) => ({
      key: `resist.${it.attr}`, kind: 'resist', attr: it.attr, part: p, before: it.before, after: it.after, shown: it.before, pulses: n, sz: 1, done: 0, t: 0, sucks: [],
      inject: it.before <= 0, color, by, toCx: STAGE.x + 40 + (i - (list.length - 1) / 2) * gap, wMul: 0.8, quietText: true, mode
    }));
    this.queue.unshift({ key: 'batch', kind: 'batch', part: p, mode, tail: p === 'tail' ? tail : null, sucks: [], subs, by, color, pulses: n, t: 0, done: 0, inject: false });
    if (this.queue.length > 4) this.queue.pop();
  }

  /**
   * 順番を待っている搾り取りの、搾られる前の値（2026-12-13）。HUD は、搾られるまで、この値のまま見せる
   *   （前は、順番待ちのあいだに HUD の値が先に下がって、取り出したときに戻って見えた）
   */
  heldValue(key) {
    for (const j of this.queue) {
      if (j.key === key) return j.before;
      const sub = j.subs?.find((x) => x.key === key);
      if (sub) return sub.before;
    }
    return null;
  }

  /** 攻撃力の搾り取りが順番待ち：HUD の攻撃力に掛ける倍率（搾られる前に戻す）。無ければ 1 */
  heldAtkFactor() {
    const j = this.queue.find((x) => x.key === 'atk');
    return j && j.after > 0 ? j.before / j.after : 1;
  }

  /** いま取り出しているゲージ（HUD の空き） */
  outKeys() {
    if (this.job?.kind === 'batch') return new Set(this.job.subs.map((x) => x.key));
    return new Set(this.job ? [this.job.key] : []);
  }

  active() {
    return Boolean(this.job || this.queue.length || this.drops.length || this.texts.length || this.jets.length || this.splats.length || this.glow);
  }

  update(dt) {
    if (!this.job && this.queue.length) this.job = this.queue.shift();
    const j = this.job;
    if (j) {
      j.t += dt;
      const squeezeEnd = OUT + j.pulses * PULSE + HOLD;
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
    if (this.glow && (this.glow.age += dt) >= this.glow.life) this.glow = null;
    for (const t of this.texts) t.life -= dt;
    this.texts = this.texts.filter((t) => t.life > 0);
  }

  /** いまの、見た目の値（搾った回数に合わせて before → after） */
  valueOf(j) {
    return j.shown ?? j.before;   // 2026-12-13：搾るたびに減らした値（onPulse）。回数が増えても、戻らない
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
    // 2026-12-13：1 回で減らす分 ＝ 残り ÷ 残りの回数（耐性は整数で。出した「−数」の合計が、減った量と合うように）
    const prev = j.shown ?? j.before;
    const left = Math.max(1, j.pulses - j.done + 1);
    let next = j.done >= j.pulses ? j.after : prev + (j.after - prev) / left;
    if (j.kind !== 'atk' && j.done < j.pulses) next = Math.round(next);
    j.shown = next;
    const step = Math.abs(prev - next);
    const amt = j.kind === 'atk' ? `${Math.max(1, Math.round(step * 100))}%` : step >= 0.5 ? String(Math.round(step)) : '';
    const minus = amt ? ` −${amt}` : '';
    const T = tierOf(j.tier);
    if (j.inject) {
      // 0 以下：もう出ない。上から、桃色の弱さを注がれる
      for (let i = 0; i < 6; i++) this.drops.push({ x: tip.x + (Math.random() - 0.5) * 10, y: tip.y - 60 - Math.random() * 20, vx: (Math.random() - 0.5) * 20, vy: 120 + Math.random() * 80, g: 600, life: 0.45, r: 3 + Math.random() * 2, color: '#ff4f9a', heart: i % 3 === 0 });
      if (!j.quietText) this.texts.push({ x: g.cx + 40, y: g.top + g.h * 0.6 + 22 * (this.texts.length % 3), text: amt ? `−${amt}` : '……', color: '#ff6fa8', life: 1.3, max: 1.3 });
      return;
    }
    // しっぽ：吸った色が、しっぽを伝って流れていく（しっぽが脈打つ）
    if (j.part === 'tail') {
      j.sucks.push({ age: 0 });
      const last = j.done >= j.pulses;
      if (!j.quietText) this.texts.push({ x: g.cx + 44, y: g.top + 10 + 24 * (this.texts.length % 3), text: `${last ? 'じゅるるっ♡' : 'ちゅうっ♡'}${minus}`, color: '#ffd6ec', life: 1.4, max: 1.4, size: last ? 22 : 18 });
      this.splats.push({ x: tip.x, y: tip.y, age: 0, life: 0.35, r: 26, color: '#ff9fd0' });
      for (let i = 0; i < 12; i++) this.drops.push({ x: tip.x + (Math.random() - 0.5) * 8, y: tip.y, vx: (Math.random() - 0.5) * 40, vy: -120 - Math.random() * 60, g: -100, life: 0.3, r: 2 + Math.random() * 2, color: i % 2 ? '#ffffff' : '#9ff0e0', heart: i === 0 });
      return;
    }
    // 踏みつけ：先がつぶれて、足（お尻）の下から、左右へ噴き出す
    if (j.mode === 'stomp') {
      const col = j.kind === 'atk' ? '#ffd36b' : '#9ff0e0';
      const last = j.done >= j.pulses;
      const k = (last ? 1.5 : 1) * (j.sz ?? 1);
      const ty = tip.y + g.h * CRUSH;
      for (let i = 0; i < Math.round(22 * k); i++) {
        const side = i % 2 ? 1 : -1;
        const a = side * (Math.PI / 2 - 0.15 - Math.random() * 0.55);   // 0 = 真上。横向きで、少し上へ
        const sp = (260 + Math.random() * 240) * (last ? 1.2 : 1);
        this.drops.push({ x: tip.x + side * 6, y: ty, vx: Math.sin(a) * sp, vy: -Math.cos(a) * sp, g: 900, life: 0.7 + Math.random() * 0.25, r: 2.5 + Math.random() * 3 * k, color: i % 4 === 0 ? '#ffffff' : i % 5 === 1 ? '#ff9fd0' : col, heart: i % 7 === 0, streak: true });
      }
      for (const side of [-1, 1]) this.jets.push({ x: tip.x + side * 8, y: ty, ang: side * (1.15 + Math.random() * 0.2), age: 0, life: 0.36, h: (90 + Math.random() * 40) * k, bend: 0, w: 5 * k, color: '#ffffff', img: last ? 4 : 2 + (Math.random() < 0.5 ? 1 : 0) });
      this.splats.push({ x: tip.x, y: ty, age: 0, life: 0.45, r: 34 * k, color: col });
      if (!j.quietText) this.texts.push({ x: g.cx + 50, y: g.top + 20 + 24 * (this.texts.length % 3), text: `${last && j.pulses > 1 ? `ぐりぐりっ、${T.last}` : Math.random() < 0.5 ? 'ぎゅむっ♡' : 'ぴゅるっ♡'}${minus}`, color: last ? '#ffffff' : '#ffd6ec', life: 1.4, max: 1.4, size: (last ? 22 : 19) * (j.sz > 1 && last ? 1.2 : 1) });
      if (last) this.tierFinale(j, g, tip.x, ty);
      return;
    }
    // ぴゅっ：ゲージの上から噴き出す（口は、くちびるへ吸い上げられる）
    const up = j.part === 'mouth';
    const col = j.kind === 'atk' ? '#ffd36b' : '#9ff0e0';
    const last = j.done >= j.pulses;   // 最後の 1 回：どぴゅっ（いちばん多く・高く）
    const k = (last ? 1.5 : 1) * (j.sz ?? 1);
    const n = Math.round((up ? 14 : 20) * k);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * (up ? 0.5 : 1.4);
      const s = (up ? 170 + Math.random() * 90 : 300 + Math.random() * 260) * (last ? 1.2 : 1);
      this.drops.push({ x: tip.x + (Math.random() - 0.5) * 6, y: tip.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: up ? -200 : 900, life: up ? 0.38 : 0.85 + Math.random() * 0.25, r: 2.5 + Math.random() * 3 * k, color: i % 4 === 0 ? '#ffffff' : i % 5 === 1 ? '#ff9fd0' : col, heart: i % 6 === 0, streak: !up });
    }
    // 太い筋が、何本も噴き上がる
    if (!up && fxImg('squirt_jet_01')) this.jets.push({ x: tip.x, y: tip.y, ang: (Math.random() - 0.5) * 0.25, age: 0, life: 0.42, h: (130 + Math.random() * 40) * k, bend: 0, w: 6 * k, color: '#ffffff', img: last ? 4 : 1 + Math.floor(Math.random() * 3) });   // 画像の筋（2026-12-13）
    for (let i = 0; i < (last ? 4 : 3); i++) this.jets.push({ x: tip.x, y: tip.y, age: -i * 0.035, life: 0.32, h: (up ? 70 : 110 + Math.random() * 50) * k, bend: (Math.random() - 0.5) * (up ? 10 : 40), w: ((up ? 3 : 5) * k - i * 0.8) * (!up && fxImg('squirt_jet_01') ? 0.5 : 1), color: i === 0 ? '#ffffff' : col, up });
    this.splats.push({ x: tip.x, y: tip.y, age: 0, life: 0.4, r: 30 * k, color: col });
    if (!j.quietText) this.texts.push({ x: g.cx + 44, y: g.top + 10 + 24 * (this.texts.length % 3), text: `${last && j.pulses > 1 ? T.last : Math.random() < 0.5 ? 'ぴゅっ♡' : 'ぴゅるっ♡'}${minus}`, color: last ? '#ffffff' : '#ffd6ec', life: 1.4, max: 1.4, size: (last ? 24 : 19) * (j.sz > 1 && last ? 1.2 : 1) });
    if (last) this.tierFinale(j, g, tip.x, tip.y);
  }

  /** 最後の 1 回（大・中・小）：大は、ハートがはじけて、まわりが桃色に光る（画面は揺らさない） */
  tierFinale(j, g, x, y) {
    if (j.quietText || j.tier !== 'big') return;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const sp = 160 + Math.random() * 160;
      this.drops.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, g: 500, life: 0.9 + Math.random() * 0.3, r: 4 + Math.random() * 3, color: i % 3 ? '#ff7ab8' : '#ffffff', heart: true });
    }
    this.splats.push({ x, y, age: 0, life: 0.6, r: 70, color: '#ff4f9a' });
    this.glow = { age: 0, life: 0.9, x, y };
    this.texts.push({ x: g.cx, y: g.top - 128, text: 'たっぷり、搾り取られた……♡', color: '#ff4f9a', life: 1.8, max: 1.8, size: 24 });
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
    if (this.glow) {   // 大：最後の 1 回で、まわりが桃色に光る（ゆっくり強まって弱まる）
      const q = this.glow;
      const u = q.age / q.life;
      const a = Math.sin(Math.PI * Math.min(1, u)) * 0.55;
      const gr = g.createRadialGradient(q.x, q.y, 10, q.x, q.y, 260);
      gr.addColorStop(0, `rgba(255, 120, 190, ${a})`);
      gr.addColorStop(1, 'rgba(255, 79, 154, 0)');
      g.save();
      g.fillStyle = gr;
      g.fillRect(q.x - 260, q.y - 260, 520, 520);
      g.restore();
    }
    const j = this.job;
    if (j?.kind === 'batch') this.drawBatch(g, j, slots);
    else if (j) {
      const s = j.kind === 'atk' ? slots?.atk && { cx: slots.atk.x + slots.atk.w - 14, top: slots.atk.y, w: 10, h: slots.atk.h } : slots?.resist?.[j.attr];
      if (s) j.slot = s;
      const squeezeEnd = OUT + j.pulses * PULSE + HOLD;
      const k = j.t < OUT ? j.t / OUT : j.t < squeezeEnd ? 1 : 1 - (j.t - squeezeEnd) / BACK;
      const G = this.gaugeAt(j, clamp01(k));
      // 1 回の搾り：押しこむ（0〜0.45）→ ゆるめる
      let press = 0;
      if (j.phase === 'squeeze' && j.t < OUT + j.pulses * PULSE) {   // 搾り終えたあと（HOLD）は、押さない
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
      if (partK > 0 && j.part === 'hand') this.drawPart(g, j, G, press, partK, 'back');   // 手のひらは、ゲージの奥
      const Gd = j.mode === 'stomp' ? crushed(G, press) : G;   // 踏みつけ：先がつぶれる
      this.drawGauge(g, j, Gd, j.mode === 'stomp' ? 0 : pinch);
      if (partK > 0) this.drawPart(g, j, Gd, press, partK, 'front', G.h);
      // 名札
      if (j.phase === 'squeeze') {
        const name = j.kind === 'atk' ? '攻撃力' : `${ATTRS[j.attr]?.label ?? ''}の耐性`;
        const what = j.inject ? 'もう出ない……かわりに、弱さを注がれる' : j.part === 'tail' ? (j.tier === 'big' ? 'しっぽで、たっぷり吸われる……！' : j.tier === 'small' ? 'しっぽで、ちょっとだけ吸われる' : 'しっぽで、ちゅうちゅう吸われる') : tierOf(j.tier).what;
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
        // 大・中・小の札（名前の左）
        const T = tierOf(j.tier);
        g.font = `900 15px ${this.font}`;
        const tw = g.measureText(t1).width;
        const bx = G.cx - tw / 2 - 26;
        const by = y1 - 10;
        g.fillStyle = T.tagColor;
        g.beginPath();
        g.arc(bx, by, 12 * (j.tier === 'big' ? 1.15 : 1), 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#2a0618';
        g.textBaseline = 'middle';
        g.fillText(T.tag, bx, by + 1);
        g.textBaseline = 'bottom';
      }
      g.restore();
    }
    // ぴゅっの筋・はじける輪・しずく
    g.save();
    g.lineCap = 'round';
    for (const q of this.jets) {
      if (q.age < 0) continue;
      const u = clamp01(q.age / q.life);
      const ji = q.img ? fxImg(`squirt_jet_0${q.img}`) : null;
      if (ji) {   // 画像の筋：根もとから伸びて、薄れる
        const head = Math.min(1, u * 2.6);
        g.save();
        g.globalAlpha = 0.95 * (1 - Math.max(0, u - 0.45) / 0.55);
        g.translate(q.x, q.y);
        g.rotate(q.ang ?? 0);
        g.beginPath();
        g.rect(-q.h, -q.h * 1.3 * head, q.h * 2, q.h * 1.3 * head + 4);
        g.clip();
        drawFxBox(g, ji, 0, 0, q.h * 1.3, 0.5, 1);
        g.restore();
        continue;
      }
      const head = Math.min(1, u * 2.2);   // 先が伸びきってから、根もとが離れていく
      const tail = Math.max(0, u * 1.6 - 0.6);
      const dx = Math.sin(q.ang ?? 0);
      const dy = -Math.cos(q.ang ?? 0);
      const pt = (s) => ({ x: q.x + dx * q.h * s + q.bend * s * s, y: q.y + dy * q.h * s + (q.up ? 0 : q.h * 0.25 * s * s) });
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
      const si = fxImg(`squirt_splash_0${u < 0.3 ? 1 : u < 0.65 ? 2 : 3}`);
      if (si) {   // 画像のしぶき（ななめ上から見た輪）
        g.save();
        g.globalAlpha = 0.95 * (1 - u * 0.7);
        g.translate(q.x, q.y);
        g.scale(1, 0.55);
        drawFxBox(g, si, 0, 0, q.r * (1.6 + 1.6 * u), 0.5, 0.5);
        g.restore();
        continue;
      }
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
    const squeezeEnd = OUT + j.pulses * PULSE + HOLD;
    const k = j.t < OUT ? j.t / OUT : j.t < squeezeEnd ? 1 : 1 - (j.t - squeezeEnd) / BACK;
    let press = 0;
    if (j.phase === 'squeeze' && j.t < OUT + j.pulses * PULSE) {   // 搾り終えたあと（HOLD）は、押さない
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
    const partK = j.phase === 'out' ? clamp01((j.t - OUT * 0.5) / (OUT * 0.5)) : j.phase === 'back' ? clamp01(1 - (j.t - squeezeEnd) / (BACK * 0.6)) : 1;
    if (partK > 0 && j.part === 'hand') this.drawPart(g, j, big, press, partK, 'back');
    const st = j.mode === 'stomp';
    j.subs.forEach((sub, i) => { sub.phase = j.phase; this.drawGauge(g, sub, st ? crushed(Gs[i], press) : Gs[i], st ? 0 : pinch); });
    if (partK > 0) this.drawPart(g, j, st ? crushed(big, press) : big, press, partK, 'front', big.h);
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
      // 攻撃力：剣のゲージ（2026-12-13。HUD と同じ。柄が下・切っ先が上。金の刃が、搾られるたびに桃色に濁っていく）
      g.translate(G.cx, G.top + G.h);
      g.rotate(-Math.PI / 2);
      const sw = fxImg('gauge_sword');
      if (sw) drawSwordImg(g, sw, G.h * 1.25, v);   // 画像の剣（2026-12-13）：刃が金色に満ち、減った分は桃色
      else drawAtkSword(g, { x: 0, y: 0, w: G.h, h: G.w, mul: v });
    } else {
      drawResistGauge(g, { cx: G.cx, top: G.top, w: G.w, h: G.h, r: Math.round(v), color: ATTRS[j.attr]?.color ?? '#fff' });
      const tube = fxImg('gauge_tube');   // ガラス管の器（2026-12-13）
      if (tube) drawFxBox(g, tube, G.cx, G.top - G.w * 0.9, G.h + G.w * 1.25, 0.5, 0);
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
  /** チャームポイント（press：押しこみ 0〜1・k：出てくる 0〜1。layer 'back'：手のひらだけ（ゲージの奥）） */
  drawPart(g, j, G, press, k, layer = 'front', H0 = G.h) {
    const cx = G.cx;
    const cy = G.top + G.h / 2;
    const H = H0;
    g.save();
    g.globalAlpha = k;
    const part = j.part;
    // 2026-12-13：絵は ui/squeezeParts.js（画像があれば画像。無ければ、描き込んだコードの絵）
    const o = { cx, cy, top: G.top, H, gw: G.w, press, k, color: j.color };
    if (layer === 'back') {
      drawHandBack(g, o);
      g.restore();
      return;
    }
    if (part === 'tail') {
      this.drawTail(g, j, G, press, k);
    } else if (j.mode === 'stomp') {
      drawStomp(g, part, o);
    } else if (part === 'bust' || part === 'hip') {
      drawPinchPair(g, part, o);
      // 押しこむたびに、ハート
      if (press > 0.85) {
        g.fillStyle = j.color;
        drawHeart(g, cx, cy - H * (part === 'bust' ? 0.34 : 0.4) * 1.25, 14);
      }
    } else if (part === 'mouth') {
      drawLips(g, o);
    } else if (part === 'foot') {
      drawFeet(g, o);
    } else {
      drawHandFront(g, o);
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

/** 踏みつけで、先がつぶれたゲージ */
function crushed(G, press) {
  const c = G.h * CRUSH * press;
  return { ...G, top: G.top + c, h: G.h - c };
}

// 剣の画像（gauge_sword.png）：刃の範囲（画像の x）。刃を、金（残り）と桃色（減った分）に塗り分ける
const BLADE = [262, 634];
let swordCv = null;
function drawSwordImg(g, img, len, mul) {
  if (typeof document === 'undefined') return;
  const { im, box } = img;
  if (!swordCv) { swordCv = document.createElement('canvas'); swordCv.width = im.width; swordCv.height = im.height; }
  const c = swordCv.getContext('2d');
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, im.width, im.height);
  c.drawImage(im, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  const k = clamp01(mul);
  const mid = BLADE[0] + (BLADE[1] - BLADE[0]) * k;
  c.fillStyle = 'rgba(255,205,90,0.62)';
  c.fillRect(BLADE[0], 0, mid - BLADE[0], im.height);
  c.fillStyle = 'rgba(255,79,154,0.55)';
  c.fillRect(mid, 0, BLADE[1] - mid + 4, im.height);
  const s = len / (box.x1 - box.x0);
  g.drawImage(swordCv, -box.x0 * s, -(box.y0 + box.y1) / 2 * s, im.width * s, im.height * s);
}
