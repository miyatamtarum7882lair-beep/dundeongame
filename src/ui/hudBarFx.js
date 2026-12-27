// File: src/ui/hudBarFx.js
// 左上の HP・我慢のバーの、減ったときの演出（2026-12-11）。バーそのものは ui/hud/heroBars.js（毎フレーム、いまの値で描く）。
//   ここは毎フレーム値を見て、減ったら：減った分が白っぽい「なごり」で残ってから追いつく・バーのふちが光る・
//   減った所から欠片（HP はハートのかけら・我慢はしずく）がこぼれる・「-N」が浮かぶ。増えたときは何もしない
//   HP は絶頂のときだけ減る（大きな出来事）ので、我慢より強く。点滅はしない
//   2026-12-15：チャームポイントで直接責められているあいだは、我慢のしずくが、その子のチャームポイントへ吸い寄せられる（pullTo）。
//     減ったことは onDrop で知らせる（吸われる流れ：ui/charmStrikeView.js siphon）
import { drawShape } from './fxShapes.js';
import { HERO_BARS } from './hud/heroBars.js';

const BARS = {
  hp: { ...HERO_BARS.hp, ghost: '#fff0f6', glow: '#ff4f86', chip: '#ff6b8a', text: '#ff9fb6', label: 'HP' },
  mp: { ...HERO_BARS.mp, ghost: '#e3f4ff', glow: '#7ecbff', chip: '#8fd3ff', text: '#bfe6ff', label: '我慢' }
};
const HOLD = 0.35;      // なごりが残る秒
const CATCH = 0.55;     // なごりが追いつく秒

export class HudBarFx {
  constructor() {
    this.onDrop = null;   // (k, {x, y}, rel) => void
    this.pullTo = null;   // () => {x, y} | null：しずくを吸い寄せる先
    this.s = {};
    for (const k of Object.keys(BARS)) this.s[k] = { last: null, max: null, ghost: null, ghostAge: 0, ghostFrom: null, glow: 0, chips: [], pops: [] };
  }

  /** 走りなおし・拠点へ戻ったときなど、比べる元を捨てる */
  reset() {
    for (const s of Object.values(this.s)) { s.last = null; s.max = null; s.ghost = null; s.chips = []; s.pops = []; s.glow = 0; }
  }

  update(dt, hero, { limit = false } = {}) {
    if (!hero) return;
    this.limit = limit;
    this.step('hp', hero.hp, hero.maxHp, dt);
    this.step('mp', hero.mp, hero.maxMp, dt);
  }

  step(k, v, max, dt) {
    const s = this.s[k];
    const B = BARS[k];
    if (!(max > 0)) return;
    if (s.last == null || s.max !== max) { s.last = v; s.max = max; s.ghost = null; }
    const drop = s.last - v;
    if (drop > 0) {
      const r0 = s.last / max;
      const r1 = v / max;
      const rel = drop / max;
      // なごり：前の値から（まだ追いついていなければ、前のなごりから）
      s.ghostFrom = Math.max(r0, s.ghost != null ? s.ghostLive ?? r0 : r0);
      s.ghost = s.ghostFrom;
      s.ghostAge = 0;
      s.glow = Math.min(1, s.glow + 0.45 + rel * 3 + (k === 'hp' ? 0.4 : 0));
      // 欠片：減った幅の上から
      const n = Math.min(k === 'hp' ? 16 : 9, 3 + Math.round(rel * (k === 'hp' ? 40 : 30)));
      const pull = k === 'mp' ? this.pullTo?.() ?? null : null;
      for (let i = 0; i < n; i++) {
        const fx = B.x + B.w * (r1 + (r0 - r1) * Math.random());
        s.chips.push({ x: fx, y: B.y + B.h / 2, sx: fx, sy: B.y + B.h / 2, vx: (Math.random() - 0.4) * 60, vy: -40 - Math.random() * 70, t: 0, life: pull ? 0.7 + Math.random() * 0.35 : 0.8 + Math.random() * 0.5, s: k === 'hp' ? 3 + Math.random() * 3 : 2 + Math.random() * 2, spin: (Math.random() - 0.5) * 8,
          pull: pull ? { x: pull.x + (Math.random() - 0.5) * 30, y: pull.y + (Math.random() - 0.5) * 20 } : null });
      }
      this.onDrop?.(k, { x: B.x + B.w * (r0 + r1) / 2, y: B.y + B.h / 2 }, rel);
      if (s.chips.length > 60) s.chips.splice(0, s.chips.length - 60);
      // 「-N」：続けて減ったら、まとめて数え直す
      const recent = s.pops.find((p) => p.t < 0.5);
      if (recent) { recent.n += drop; recent.t = Math.min(recent.t, 0.15); } else s.pops.push({ n: drop, t: 0, x: B.x + B.w * (r0 + r1) / 2 });
      if (s.pops.length > 3) s.pops.shift();
    }
    s.last = v;
    // なごりは、少し残ってから追いつく
    if (s.ghost != null) {
      s.ghostAge += dt;
      const u = Math.max(0, Math.min(1, (s.ghostAge - HOLD) / CATCH));
      const e = u * u * (3 - 2 * u);
      s.ghostLive = s.ghostFrom + (v / max - s.ghostFrom) * e;
      if (u >= 1) s.ghost = null;
    }
    s.glow = Math.max(0, s.glow - dt * 1.4);
    for (const c of s.chips) {
      c.t += dt;
      if (c.pull) {   // 吸い寄せられる：はじめはふわっと浮いて、だんだん速く、チャームポイントへ
        const u = Math.min(1, c.t / c.life);
        const e = u * u * u;
        c.x = c.sx + (c.pull.x - c.sx) * e + c.vx * 0.5 * u * (1 - u);
        c.y = c.sy + (c.pull.y - c.sy) * e + c.vy * 0.6 * u * (1 - u);
        continue;
      }
      c.vy += 220 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
    }
    s.chips = s.chips.filter((c) => c.t < c.life);
    for (const p of s.pops) p.t += dt;
    s.pops = s.pops.filter((p) => p.t < 1.3);
  }

  draw(g, font = 'sans-serif') {
    for (const [k, s] of Object.entries(this.s)) {
      const B = BARS[k];
      if (!(s.max > 0)) continue;
      const glowCol = k === 'mp' && this.limit ? '#ff2d86' : B.glow;
      g.save();
      // なごり：いまの値から、前の値までを白っぽく（追いつくと消える）
      if (s.ghost != null) {
        const cur = Math.max(0, Math.min(1, s.last / s.max));
        const gl = Math.max(cur, Math.min(1, s.ghostLive ?? s.ghostFrom));
        if (gl > cur) {
          g.fillStyle = B.ghost;
          g.globalAlpha = 0.85;
          g.fillRect(B.x + B.w * cur, B.y, B.w * (gl - cur), B.h);
          // なごりの端（いまの値の所）に、細い光
          g.globalAlpha = 1;
          g.fillStyle = glowCol;
          g.fillRect(B.x + B.w * cur - 1, B.y - 1, 2, B.h + 2);
        }
      }
      // ふちの光（減った瞬間にふくらんで、ゆっくり引く）
      if (s.glow > 0.02) {
        const k2 = s.glow;
        g.globalAlpha = Math.min(1, k2);
        g.strokeStyle = glowCol;
        g.shadowColor = glowCol;
        g.shadowBlur = 6 + 14 * k2;
        g.lineWidth = 1.5 + 2.5 * k2;
        const pad = 1 + 2 * k2;
        g.strokeRect(B.x - pad, B.y - pad, B.w + pad * 2, B.h + pad * 2);
        g.shadowBlur = 0;
        // HP：減ったときは、バーの上にうすい桃色のもや
        if (k === 'hp') {
          g.globalAlpha = 0.35 * k2;
          g.fillStyle = '#ff4f86';
          g.fillRect(B.x, B.y, B.w, B.h);
        }
      }
      // 欠片
      for (const c of s.chips) {
        g.save();
        g.globalAlpha = Math.max(0, c.pull ? 1 - Math.pow(c.t / c.life, 3) : 1 - c.t / c.life);   // 吸い寄せられるしずくは、届くまで見える
        g.translate(c.x, c.y);
        if (k === 'hp') { g.rotate(c.spin * c.t); drawShape(g, 'heart', c.s, c.t < 0.2 ? '#ffffff' : B.chip); }
        else { g.fillStyle = glowCol; g.beginPath(); g.ellipse(0, 0, c.s * 0.7, c.s, 0, 0, Math.PI * 2); g.fill(); }
        g.restore();
      }
      // 「-N」：減った分（白いなごり）の上に重ねて、少しだけ浮いて消える
      //   （上は階の名前・下は技能の枠・右は武器とレベルの丸があるので、バーの行の中に収める）
      for (const p of s.pops) {
        const u = p.t / 1.3;
        const pop = 1 + 0.35 * Math.max(0, 1 - p.t / 0.15);
        g.save();
        g.globalAlpha = Math.max(0, Math.min(1, (1 - u) / 0.35));
        g.font = `900 ${k === 'hp' ? 14 : 12}px ${font}`;
        const t = `-${Math.max(1, Math.round(p.n))}`;
        const half = g.measureText(t).width / 2 + 4;
        g.translate(Math.max(B.x + half, Math.min(B.x + B.w + 12 - half, p.x)), B.y + B.h / 2 - 3 * u);
        g.scale(pop, pop);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = 3.5;
        g.strokeStyle = 'rgba(30, 0, 18, 0.95)';
        g.strokeText(t, 0, 0);
        g.fillStyle = k === 'mp' && this.limit ? '#ff8fc8' : B.text;
        g.fillText(t, 0, 0);
        g.restore();
      }
      g.restore();
    }
  }
}
