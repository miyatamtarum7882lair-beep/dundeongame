// File: src/ui/hudBarFx.js
// 魔力のバーと管の縁で、減った分の残像と欠片を共有する。管の数字と残像は tubeRim.js が描く。
import { B as balance } from '../data/balance.js';
import { HERO_BARS } from './hud/heroBars.js';

const BARS = {
  mana: { ...HERO_BARS.mana, ghost: '#f0e4ff', glow: '#ab7dff', chip: '#bd9aff', text: '#d8beff', label: '魔力' },
  mp: { glow: '#8fd3ff' }
};
const T = balance.tubeGauge;

export class HudBarFx {
  constructor() {
    this.onDrop = null;   // (k, {x, y}, rel) => void
    this.pullTo = null;   // () => {x, y} | null：しずくを吸い寄せる先
    this.s = {};
    for (const k of Object.keys(BARS)) this.s[k] = { last: null, max: null, ghost: null, ghostAge: 0, ghostFrom: null, glow: 0, chips: [], pops: [] };
  }

  /** 走りなおし・拠点へ戻ったときなど、比べる元を捨てる */
  reset() {
    for (const s of Object.values(this.s)) {
      s.last = s.max = s.ghost = s.ghostLive = null;
      s.chips = []; s.pops = []; s.glow = s.drop = 0;
    }
    this.limit = false;
  }

  update(dt, hero, { limit = false, climax = false, mpAt = null } = {}) {
    if (!hero) return;
    this.step('mana', hero.mana, hero.maxMana, dt);
    // 我慢が尽きたコマは戦闘側では既に mp が最大。縁では最後の減少を 0 まで見せる。
    // 限界中と絶頂中は内部の mp の減少を我慢ダメージとして数えない。
    const active = limit || climax;
    if (this.limit && !active) this.s.mp.last = null;
    this.mpAt = mpAt;
    this.step('mp', active ? 0 : hero.mp, hero.maxMp, dt);
    this.limit = active;
  }

  step(k, v, max, dt) {
    const s = this.s[k];
    const B = BARS[k];
    if (!(max > 0)) return;
    if (s.last == null || s.max !== max) {
      // レベルが下がった拍は、上限による切り詰めを除いた分だけ数える。
      s.last = k === 'mp' && s.last != null ? Math.min(s.last, max) : v;
      s.max = max;
      s.ghost = s.ghostLive = null;
    }
    const drop = s.last - v;
    s.drop = Math.max(0, drop / max);
    const point = (ratio) => k === 'mp'
      ? this.mpAt?.(ratio) ?? { x: 0, y: 0 }
      : { x: B.x + B.w * ratio, y: B.y + B.h / 2 };
    if (drop > 0) {
      const r0 = s.last / max;
      const r1 = v / max;
      const rel = drop / max;
      // なごり：前の値から（まだ追いついていなければ、前のなごりから）
      s.ghostFrom = Math.max(r0, s.ghost != null ? s.ghostLive ?? r0 : r0);
      s.ghost = s.ghostFrom;
      s.ghostAge = 0;
      s.glow = Math.min(1, s.glow + 0.45 + rel * 3);
      // 欠片：減った幅の上から
      const n = Math.min(9, 3 + Math.round(rel * 30));
      const pull = k === 'mp' ? this.pullTo?.() ?? null : null;
      for (let i = 0; i < n; i++) {
        const { x: fx, y: fy } = point(r1 + (r0 - r1) * Math.random());
        s.chips.push({ x: fx, y: fy, sx: fx, sy: fy, vx: (Math.random() - 0.4) * 60, vy: -40 - Math.random() * 70, t: 0, life: pull ? 0.7 + Math.random() * 0.35 : 0.8 + Math.random() * 0.5, s: 2 + Math.random() * 2,
          pull: pull ? { x: pull.x + (Math.random() - 0.5) * 30, y: pull.y + (Math.random() - 0.5) * 20 } : null });
      }
      if (k === 'mp') this.onDrop?.(k, point((r0 + r1) / 2), rel);
      if (s.chips.length > 60) s.chips.splice(0, s.chips.length - 60);
      // 「-N」：続けて減ったら、まとめて数え直す
      const recent = s.pops.find((p) => p.t < T.popMerge);
      if (recent) {
        recent.n += drop;
        recent.t = Math.min(recent.t, 0.15);
        recent.ratio = r1;
      } else {
        if (k === 'mp') s.pops.length = 0;
        s.pops.push({ n: drop, t: 0, x: point((r0 + r1) / 2).x, ratio: r1 });
        if (s.pops.length > 3) s.pops.shift();
      }
    }
    s.last = v;
    // なごりは、少し残ってから追いつく
    if (s.ghost != null) {
      s.ghostAge += dt;
      const u = Math.max(0, Math.min(1, (s.ghostAge - T.trailHold) / T.trailSec));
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
    s.pops = s.pops.filter((p) => p.t < T.popLife);
  }

  draw(g, font = 'sans-serif') {
    for (const [k, s] of Object.entries(this.s)) {
      const B = BARS[k];
      if (!(s.max > 0)) continue;
      const glowCol = B.glow;
      g.save();
      // なごり：いまの値から、前の値までを白っぽく（追いつくと消える）
      if (k === 'mana' && s.ghost != null) {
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
      if (k === 'mana' && s.glow > 0.02) {
        const k2 = s.glow;
        g.globalAlpha = Math.min(1, k2);
        g.strokeStyle = glowCol;
        g.shadowColor = glowCol;
        g.shadowBlur = 6 + 14 * k2;
        g.lineWidth = 1.5 + 2.5 * k2;
        const pad = 1 + 2 * k2;
        g.strokeRect(B.x - pad, B.y - pad, B.w + pad * 2, B.h + pad * 2);
        g.shadowBlur = 0;
      }
      // 欠片
      for (const c of s.chips) {
        g.save();
        g.globalAlpha = Math.max(0, c.pull ? 1 - Math.pow(c.t / c.life, 3) : 1 - c.t / c.life);   // 吸い寄せられるしずくは、届くまで見える
        g.translate(c.x, c.y);
        g.fillStyle = glowCol; g.beginPath(); g.ellipse(0, 0, c.s * 0.7, c.s, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      // 「-N」：減った分（白いなごり）の上に重ねて、少しだけ浮いて消える
      //   （上は階の名前・下は技能の枠・右は武器とレベルの丸があるので、バーの行の中に収める）
      if (k === 'mana') for (const p of s.pops) {
        const u = p.t / T.popLife;
        const pop = 1 + 0.35 * Math.max(0, 1 - p.t / 0.15);
        g.save();
        g.globalAlpha = Math.max(0, Math.min(1, (1 - u) / 0.35));
        g.font = `900 12px ${font}`;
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
        g.fillStyle = B.text;
        g.fillText(t, 0, 0);
        g.restore();
      }
      g.restore();
    }
  }
}
