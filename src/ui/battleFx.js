// File: src/ui/battleFx.js
// 戦闘の演出。Combat の 'fx' イベントを受けて、高解像度層に描く。座標はワールド座標（ドット層と同じ）。
//
// 種類（e.type）:
//   damage / slash / impact / sparks / poof / sparkle / ring / breath   … 従来の演出
//   blade     主人公の刃：縁取りのある三日月・突き（ui/fx/blade.js）
//   hearts / bindHeartWave / stream / heartProjectile / kiss            … HeartFx・KissMarkLayer へ渡す
//   tint / shake                                                       … 画面の桃色の膜・揺れ
//   burst     一点から飛び散る粒子（shape: heart/star/petal/note/ribbon/lips/bubble/fluff/streak/dot）
//   swirl     中心のまわりを回る粒子（r0 → r1。吸い込み・広がり）
//   flow      from から to へ流れる粒子
//   cloud     色つきの霧・吐息
//   glyph     足元の魔法陣（style: heart/ribbon/fox/star）
//   telegraph 予告線 / shaft 光の柱・糸（やわらかい帯。矢じりも明滅も無い） / tileMark 予告マス / beam 光線（セクシービーム。伸びて、ゆらめいて、細くなって消える）
//   callout   大きな文字 / bubble 吹き出し
//   wash      画面全体の色（mode: edge/full） / speedLines 集中線 / flash 閃光
//   swallow   冒険者を丸呑みにする触手（ui/swallowFx.js）
import { pick, rand } from '../core/util.js';
import { viewZoom } from './viewZoom.js';
import { drawSwallow } from './swallowFx.js';   // 冒険者を丸呑みにする触手（2026-12-17）
import { easeOut, range, anchorOf } from './fx/ease.js';
import { drawLevelSuck, drawDamage, drawExpGain, damageHalfW, damageRise, DAMAGE_SLOTS, FACE_COST } from './fx/numbers.js';
import { drawHeartBurst, drawSlash, drawImpact, drawParticles, drawBreath, drawRing, drawMotes, drawSwirl, drawFlow, drawCloud } from './fx/particles.js';
import { drawBlade } from './fx/blade.js';
import { drawGlyph, drawTelegraph, drawShaft, drawBeam, drawTether, drawTileMark } from './fx/marks.js';
import { drawCallout, drawOnomaItem, drawBubble } from './fx/words.js';
import { PACE } from './fx/crowd.js';
import { FIRES } from './fx/fire.js';
import { persp } from './perspective.js';
import { drawDomainCast, drawDomainClash, drawDomainStage } from './domain/stages.js';
import { drawWebBloom, drawWebCrest, drawWebGem } from './fx/webDrain.js';

// 種類ごとの描き方（ui/fx/）。it.age は経過秒、t は 0〜1 の進み具合
const DRAWERS = {
  heartBurst: drawHeartBurst,
  levelSuck: drawLevelSuck,
  damage: drawDamage,
  slash: drawSlash,
  blade: drawBlade,
  impact: drawImpact,
  particles: drawParticles,
  breath: drawBreath,
  ring: drawRing,
  motes: drawMotes,
  swirl: drawSwirl,
  flow: drawFlow,
  cloud: drawCloud,
  glyph: drawGlyph,
  telegraph: drawTelegraph,
  shaft: drawShaft,
  beam: drawBeam,
  tether: drawTether,
  swallow: drawSwallow,
  tileMark: drawTileMark,
  callout: drawCallout,
  onoma: drawOnomaItem,
  bubble: drawBubble,
  expGain: drawExpGain,
  domainClash: drawDomainClash,
  webBloom: drawWebBloom,   // 勇者のウェブを吸われた（2026-12-31。ui/fx/webDrain.js）
  webCrest: drawWebCrest,
  webGem: drawWebGem
};

// 足元に描く種類（先に描く）と、文字の種類（最後に描く）
//   2026-12-23：HIT_KINDS は、当たった一瞬の印。キャラの体の上に、そのまま描く（ほかの演出は、体のうしろに見えるように抜く。ui/spriteClear.js）
const GROUND_KINDS = new Set(['glyph', 'tileMark', 'telegraph', 'shaft', 'domainFloor']);
/** 女の子の蜜室の見せ場（2026-12-30。ui/domain/stages.js）：点を 1 つずつ、床の座標から画面へ写して描く */
const STAGE_KINDS = {
  domainStage: (g, it, W) => drawDomainStage(g, it, W, false),
  domainFloor: (g, it, W) => drawDomainStage(g, it, W, true),
  domainCast: drawDomainCast
};
const TOP_KINDS = new Set(['damage', 'callout', 'bubble', 'expGain', 'onoma']);
const HIT_KINDS = new Set(['impact', 'slash', 'blade']);
/** 描く順の組：under（床）→ over（体にかかる）→ hit（一瞬の印）→ text（文字） */
export function fxLayerOf(it) {
  if (GROUND_KINDS.has(it.kind)) return 'under';
  if (TOP_KINDS.has(it.kind)) return 'text';
  return (HIT_KINDS.has(it.kind) && !it.behind) || it.hit ? 'hit' : 'over';   // behind：主人公の向こう側を通る刃（体のうしろに見える。2026-12-31）
}

const MAX_ITEMS = 240;
// 粒の予算（2026-12-04）：画面に生きている粒（burst・swirl・flow・particles など）がこれに近づくと、新しい演出の粒を減らす（重く・見づらくならないように）
//   budgetFrom 割を越えたら減らし始め、上限で minMul 倍まで。消すのではなく、新しい分を控えめに（音の重なりの抑えと同じ考え）
const PARTICLE_BUDGET = { max: 2400, from: 0.55, minMul: 0.2 };
// 上限を越えたとき、先に消してよい飾り（数字・ふきだし・予告は残す）
const EVICT_FIRST = new Set(['motes', 'particles', 'swirl', 'flow', 'cloud', 'ring', 'sparkle', 'impact', 'speedLines', 'breath', 'fog', 'flash', 'glyph', 'beam', 'slash', 'blade']);
const partsOf = (it) => (Array.isArray(it.parts) ? it.parts.length : 0);
const B_ALPHA = 0.8;   // 吹き出しの濃さ（2026-12-06：少し透かす。よけずに、その子の頭の上に重ねて出すので）

export class BattleFx {
  // hearts: HeartFx / kissMarks: KissMarkLayer / getCam: () => { x, y } / getSettings: () => settings
  constructor(B, { hearts, kissMarks, getCam, getSettings }) {
    this.B = B;
    this.cfg = B.fx;
    this.fontFamily = B.ui.fontFamily;
    this.hearts = hearts;
    this.kissMarks = kissMarks;
    this.getCam = getCam;
    this.getSettings = getSettings;
    this.items = [];
    this.pending = [];
    this.calloutWait = [];   // 順番待ちの大きな文字（PACE）
    this.paceGap = 0;
    this.shake = null;
    this.tint = null;
    this.sinceTint = Infinity;
    this.washes = [];      // 画面全体の色（drawTint の層）
    this.screen = [];      // 画面に重ねる集中線・閃光（drawScreen の層）
    this.offset = { x: 0, y: 0 };   // 画面の揺れ。ドット層の描画にも渡す
  }

  get reduced() {
    return this.getSettings().flashback === 'reduced';
  }

  // 粒子の数。演出を控えめにする設定では減らす
  n(count) {
    return Math.max(1, Math.round((count ?? 8) * (this.reduced ? 0.4 : 1) * this.budgetMul()));
  }

  /** 生きている粒の数（items の parts の合計。push・update で数え直す） */
  liveParts() {
    return this.partCount ?? 0;
  }

  /** 粒の予算からの倍率：混んでいるほど、新しい演出の粒を減らす（1 〜 minMul） */
  budgetMul() {
    const P = PARTICLE_BUDGET;
    const live = this.liveParts();
    const from = P.max * P.from;
    if (live <= from) return 1;
    return Math.max(P.minMul, 1 - (1 - P.minMul) * Math.min(1, (live - from) / (P.max - from)));
  }

  push(item) {
    if (this.items.length >= MAX_ITEMS) {
      // 上限：いちばん古い飾りから消す（数字・ふきだし・予告は、なるべく残す）
      const k = this.items.findIndex((it) => EVICT_FIRST.has(it.kind));
      const [gone] = this.items.splice(k >= 0 ? k : 0, 1);
      this.partCount = Math.max(0, (this.partCount ?? 0) - partsOf(gone));
    }
    this.items.push(item);
    this.partCount = (this.partCount ?? 0) + partsOf(item);
  }

  /** 画面での大きさの倍率（遠近で、奥ほど小さい） */
  scaleAt(wx, wy) {
    if (!viewZoom.persp.on) return viewZoom.k ?? 1;
    const r = this.toScreenRaw(wx, wy);
    return viewZoom.scaleAt(r) * (viewZoom.k ?? 1);
  }

  /**
   * 数字の置き場所（2026-12-22）：いま出ている数字と、消えるまで重ならない、いちばん近いずらし先 [ox, oy]。
   *   前は、出た瞬間の、マップの上での近さだけを見ていた（縦に並んだ 2 人の数字が、遠近で寄って、昇るうちに重なっていた）。
   *   どこも空いていなければ、重なりのいちばん少ない所
   *   2026-12-23：主人公と女の子の顔も、よける（だれがどこにいるか、分かるように）。「+○ EXP」の数字も、同じ置き方
   */
  damageSlot(it) {
    const DT = 0.12;
    const track = (d, ox, oy) => {   // これから先の四角（DT 秒ごと。消えかけは数えない）
      const p = this.toScreen(d.x + ox, d.y + oy);
      const s = this.scaleAt(d.x + ox, d.y + oy);
      const hw = damageHalfW(d) * s;
      const hh = (d.style ? d.style.size * 0.55 : d.big ? 17 : 14) * s;
      const out = [];
      for (let a = d.age; a < d.life * 0.85; a += DT) out.push({ x: p.x + (d.dx ?? 0) * s, y: p.y - damageRise(d, a / d.life) * s, hw, hh });
      return out;
    };
    const faces = this.faceRects();
    const live = this.items.filter((d) => (d.kind === 'damage' || d.kind === 'expGain') && d.age < d.life * 0.85 && Math.abs(d.x - it.x) < 420 && Math.abs(d.y - it.y) < 420).map((d) => track(d, 0, 0));
    if (!live.length && !faces.length) return DAMAGE_SLOTS[0];
    let best = DAMAGE_SLOTS[0];
    let least = Infinity;
    for (const slot of DAMAGE_SLOTS) {
      const me = track(it, slot[0], slot[1]);
      let sum = 0;
      for (const o of live) {
        for (let i = 0; i < Math.min(o.length, me.length); i++) {
          const w = o[i].hw + me[i].hw - Math.abs(o[i].x - me[i].x);
          const h = o[i].hh + me[i].hh - Math.abs(o[i].y - me[i].y);
          if (w > 0 && h > 0) sum += w * h;
        }
        if (sum >= least) break;
      }
      for (const f of faces) {
        if (sum >= least) break;
        for (const m of me) {
          const w = Math.min(m.x + m.hw, f.x1) - Math.max(m.x - m.hw, f.x0);
          const h = Math.min(m.y + m.hh, f.y1) - Math.max(m.y - m.hh, f.y0);
          if (w > 0 && h > 0) sum += w * h * FACE_COST;
        }
      }
      if (sum === 0) return slot;
      if (sum < least) { least = sum; best = slot; }
    }
    return best;
  }

  /** 主人公と、見えている女の子の顔のあたり（画面の四角） */
  faceRects() {
    const out = (this.getObstacles?.().girls ?? []).map((o) => { const s = o.s ?? 1; return { x0: o.x - 15 * s, x1: o.x + 15 * s, y0: o.y - 92 * s, y1: o.y - 56 * s }; });
    const h = this.getHero?.();
    if (h) {
      const a = this.toScreen(h.x, h.top);
      const b = this.toScreen(h.x, h.feet);
      const tall = b.y - a.y;
      out.push({ x0: a.x - tall * 0.16, x1: a.x + tall * 0.16, y0: a.y + tall * 0.08, y1: a.y + tall * 0.46 });
    }
    return out;
  }

  /** 見せ場の点：(it.x, it.y) から dx, dy マス・足もとから h の高さ → 描くところの座標と大きさ s。カメラの後ろなら null */
  stagePoint(it) {
    const T = 64;
    return (dx, dy, h = 0) => {
      const wx = it.x + dx * T, wy = it.y + dy * T;
      if (!viewZoom.persp.on) return { x: wx, y: wy - h / (viewZoom.ky || 1), s: 1 };
      const raw = this.toScreenRaw(wx, wy);
      if (persp.ground(raw.x, raw.y).s > 2.4) return null;   // カメラのすぐ前・後ろ
      const s = viewZoom.scaleAt(raw) * viewZoom.k, p = viewZoom.apply(raw);
      return { x: p.x, y: p.y - h * s, s };
    };
  }

  // ワールド座標 → 画面の論理座標
  toScreen(wx, wy) {
    return viewZoom.apply(this.toScreenRaw(wx, wy));   // 限界の寄り（2026-12-01。ui/viewZoom.js）
  }

  /** ワールド座標 → 寄っていない画面の座標 */
  toScreenRaw(wx, wy) {
    const cam = this.getCam();
    return { x: wx - Math.round(cam.x + this.offset.x), y: wy - Math.round(cam.y + this.offset.y) };
  }

  handle(e) {
    this.pending.push({ t: e.delay ?? 0, fn: () => this.fire(e) });
  }

  fire(e) {
    FIRES[e.type]?.call(this, e);
  }

  // 一点から飛び散る粒子
  fireBurst(e) {
    const colors = e.colors ?? [e.color ?? '#ff7ac0'];
    const count = this.n(e.count);
    const base = e.angle ?? -Math.PI / 2;
    const spread = e.spread ?? Math.PI * 2;
    const parts = Array.from({ length: count }, () => {
      const a = base + (Math.random() - 0.5) * spread;
      const sp = range(e.speed, 60, 200);
      return {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        size: range(e.size, 5, 10), color: pick(colors), shape: e.shapes ? pick(e.shapes) : null,
        rot: rand(0, Math.PI * 2), spin: rand(-1, 1) * (e.spin ?? 3),
        delay: rand(0, e.stagger ?? 0), life: range(e.life, 0.5, 0.9),
        sway: e.sway ?? 0, swayHz: rand(3, 6), phase: rand(0, 6)
      };
    });
    const life = Math.max(...parts.map((p) => p.delay + p.life));
    this.push({
      kind: 'motes', x: e.x, y: e.y, shape: e.shape ?? 'heart', parts,
      gravity: e.gravity ?? 0, drag: e.drag ?? 2.2, glow: e.glow ?? false, grow: e.grow ?? 0,
      fadeIn: e.fadeIn ?? 0.05, alpha: e.alpha ?? 1, age: 0, life
    });
  }

  // 中心のまわりを回る粒子。r0 > r1 なら吸い込まれ、r0 < r1 なら広がる
  fireSwirl(e) {
    const colors = e.colors ?? [e.color ?? '#ff7ac0'];
    const count = this.n(e.count ?? 12);
    const life = e.life ?? 1.0;
    const stagger = e.stagger ?? 0.15;
    const parts = Array.from({ length: count }, (_, i) => ({
      angle: (i / count) * Math.PI * 2 + rand(-0.2, 0.2),
      size: range(e.size, 5, 9), color: pick(colors), shape: e.shapes ? pick(e.shapes) : null,
      delay: rand(0, stagger), life: life * rand(0.8, 1)
    }));
    this.push({
      kind: 'swirl', x: e.x, y: e.y, r0: e.r0 ?? 90, r1: e.r1 ?? 20, turns: e.turns ?? 1.2,
      dirSign: e.clockwise === false ? -1 : 1, squash: e.squash ?? 0.55, rise: e.rise ?? 0,
      shape: e.shape ?? 'heart', glow: e.glow ?? false, alpha: e.alpha ?? 1, parts, age: 0,
      life: life + stagger
    });
  }

  // from から to へ、間をあけて流れていく粒子
  fireFlow(e) {
    const colors = e.colors ?? [e.color ?? '#ff7ac0'];
    const count = this.n(e.count ?? 10);
    const life = e.life ?? 0.6;
    const span = e.spanSec ?? 0.4;
    const parts = Array.from({ length: count }, (_, i) => ({
      delay: (i / count) * span, life: life * rand(0.85, 1.1),
      size: range(e.size, 5, 9), color: pick(colors), shape: e.shapes ? pick(e.shapes) : null,
      waves: rand(1, 2.5), phase: rand(0, 6), offset: rand(-1, 1) * (e.spread ?? 6),
      arcMul: rand(0.7, 1.2), rot: rand(0, 6), spin: rand(-2, 2)
    }));
    this.push({
      kind: 'flow', from: e.from, to: e.to, shape: e.shape ?? 'heart', arc: e.arc ?? 40,
      wobble: e.wobble ?? 10, ease: e.ease ?? true, glow: e.glow ?? false, alpha: e.alpha ?? 1,
      parts, age: 0, life: span + life * 1.1
    });
  }

  // 色つきの霧・吐息
  fireCloud(e) {
    const colors = e.colors ?? [e.color ?? '#ff9ccf'];
    const count = this.n(e.count ?? 10);
    const life = e.life ?? 1.0;
    const span = e.spanSec ?? 0.45;
    const [r0, r1] = e.r ?? [10, 40];
    const puffs = Array.from({ length: count }, (_, i) => ({
      delay: (i / count) * span, life: life * rand(0.8, 1.15), color: pick(colors),
      r0: r0 * rand(0.7, 1.2), r1: r1 * rand(0.75, 1.25),
      ox: rand(-1, 1) * (e.spread ?? 26), oy: rand(-1, 1) * (e.spread ?? 26) * 0.6, lift: rand(0, e.lift ?? 14)
    }));
    this.push({
      kind: 'cloud', from: e.from, to: e.to ?? e.from, puffs, alpha: (e.alpha ?? 0.55) * (this.reduced ? 0.6 : 1),
      age: 0, life: span + life * 1.2
    });
  }

  // dtSec は共通タイマーの値（ポーズ中は 0）
  /** 同じあたり（PACE.rx・ry）か */
  near(a, b) {
    return Math.abs((a.x ?? 0) - (b.x ?? 0)) < PACE.rx && Math.abs((a.y ?? 0) - (b.y ?? 0)) < PACE.ry;
  }

  /** 同じあたりに、出たばかりの大きな文字がいくつあるか */
  calloutCrowd(e) {
    const near = this.items.filter((it) => it.kind === 'callout' && it.age < it.life * 0.85 && this.near(it, e));
    return near.length >= PACE.live ? Infinity : near.filter((it) => it.age < PACE.fresh).length;
  }

  /** 順番待ちの文字を、空いたら古いものから 1 つずつ出す（gap 秒あけて）。待ちすぎたものは捨てる */
  updatePace(dtSec) {
    this.paceGap = Math.max(0, this.paceGap - dtSec);
    for (const w of this.calloutWait) w.wait += dtSec;
    this.calloutWait = this.calloutWait.filter((w) => w.wait <= PACE.maxWait);
    if (this.paceGap > 0) return;
    const i = this.calloutWait.findIndex((w) => this.calloutCrowd(w.e) < PACE.max);
    if (i < 0) return;
    const [w] = this.calloutWait.splice(i, 1);
    this.paceGap = PACE.gap;
    this.fire({ ...w.e, paced: true });
  }

  update(dtSec) {
    const c = this.cfg;
    for (const p of this.pending) p.t -= dtSec;
    const ready = this.pending.filter((p) => p.t <= 0);
    this.pending = this.pending.filter((p) => p.t > 0);
    for (const p of ready) p.fn();
    this.updatePace(dtSec);

    for (const it of this.items) { it.age += dtSec; it.step?.(it, dtSec); }   // step：動く物（女の子から女の子へ移る、ばら窓など。ui/fx/webDrain.js）
    this.items = this.items.filter((it) => it.age < it.life);
    this.partCount = this.items.reduce((a, it) => a + partsOf(it), 0);   // 粒の予算（budgetMul）
    for (const w of this.washes) w.age += dtSec;
    this.washes = this.washes.filter((w) => w.age < w.life);
    for (const it of this.screen) it.age += dtSec;
    this.screen = this.screen.filter((it) => it.age < it.life);

    this.sinceTint += dtSec;
    if (this.tint) {
      this.tint.age += dtSec;
      if (this.tint.age >= c.tintSec) this.tint = null;
    }
    if (this.shake) {
      this.shake.age += dtSec;
      if (this.shake.age >= c.shake.sec) this.shake = null;
    }
    if (this.shake) {
      const k = 1 - this.shake.age / c.shake.sec;
      const t = this.shake.age;
      this.offset = { x: Math.sin(t * 90) * this.shake.amp * k, y: Math.cos(t * 73) * this.shake.amp * k * 0.6 };
    } else {
      this.offset = { x: 0, y: 0 };
    }
    // 酔いの揺れ（とろけバニー。src/app が毎フレーム sway に入れる）
    if (this.sway) this.offset = { x: this.offset.x + this.sway.x, y: this.offset.y + this.sway.y };
  }

  // 画面全体の色
  drawWashes(g) {
    if (this.washes.length === 0) return;
    const { logicalWidth: lw, logicalHeight: lh } = this.B.render;
    g.save();
    for (const w of this.washes) {
      const t = w.age / w.life;
      const a = w.alpha * Math.min(1, w.age / Math.max(0.01, w.inSec)) * (1 - t * t);
      if (a <= 0.003) continue;
      g.globalAlpha = a;
      if (w.mode === 'full') {
        g.fillStyle = w.color;
        g.fillRect(0, 0, lw, lh);
        continue;
      }
      // 片側だけ（2026-11-29。遠距離攻撃が当たった向き）：その辺から、画面の 45% まで薄れていく
      if (w.mode === 'left' || w.mode === 'right' || w.mode === 'top' || w.mode === 'bottom') {
        const horiz = w.mode === 'left' || w.mode === 'right';
        const span = (horiz ? lw : lh) * 0.45;
        const x0 = w.mode === 'left' ? 0 : w.mode === 'right' ? lw : 0;
        const y0 = w.mode === 'top' ? 0 : w.mode === 'bottom' ? lh : 0;
        const x1 = w.mode === 'left' ? span : w.mode === 'right' ? lw - span : 0;
        const y1 = w.mode === 'top' ? span : w.mode === 'bottom' ? lh - span : 0;
        const lin = horiz ? g.createLinearGradient(x0, 0, x1, 0) : g.createLinearGradient(0, y0, 0, y1);
        lin.addColorStop(0, w.color);
        lin.addColorStop(1, `${w.color}00`);
        g.fillStyle = lin;
        g.fillRect(0, 0, lw, lh);
        continue;
      }
      const grad = g.createRadialGradient(lw / 2, lh / 2, lh * 0.25, lw / 2, lh / 2, lh * 0.95);
      grad.addColorStop(0, `${w.color}00`);
      grad.addColorStop(1, w.color);
      g.fillStyle = grad;
      g.fillRect(0, 0, lw, lh);
    }
    g.restore();
  }

  // 画面の端を桃色にする膜。ゆっくり出て、一方向に薄れる（点滅しない）
  drawTint(g) {
    this.drawWashes(g);
    if (!this.tint) return;
    const c = this.cfg;
    const { logicalWidth: lw, logicalHeight: lh } = this.B.render;
    const t = this.tint.age / c.tintSec;
    const alpha = c.tintAlpha * (1 - t) * Math.min(1, this.tint.age / 0.15);
    const grad = g.createRadialGradient(lw / 2, lh / 2, lh * 0.3, lw / 2, lh / 2, lh * 0.95);
    grad.addColorStop(0, 'rgba(255, 120, 180, 0)');
    grad.addColorStop(1, `rgba(255, 120, 180, ${alpha})`);
    g.save();
    g.fillStyle = grad;
    g.fillRect(0, 0, lw, lh);
    g.restore();
  }

  // ワールド座標の演出（ダメージ数字・斬撃・火花など）
  //   part（2026-11-24）：'fx' はハート・火花など、'text' は数字と吹き出し（チャームポイントの絵を、そのあいだに描く）。'all' は両方
  //   2026-12-23：'fx' を分けて描くときは 'under'（床）・'over'（体にかかる）・'hit'（当たった一瞬の印）。fxLayerOf
  drawWorld(g, part = 'all') {
    if (viewZoom.persp.on) { this.drawWorldPersp(g, part); return; }
    const cam = this.getCam();
    g.save();
    viewZoom.transform(g);   // 限界の寄り（2026-12-01）
    g.translate(-Math.round(cam.x + this.offset.x), -Math.round(cam.y + this.offset.y));
    if (part !== 'text') {
      if (part !== 'over' && part !== 'hit') for (const it of this.items) if (GROUND_KINDS.has(it.kind)) { if (STAGE_KINDS[it.kind]) STAGE_KINDS[it.kind](g, it, this.stagePoint(it)); else DRAWERS[it.kind](g, it, it.age / it.life); }
      if (part !== 'under') for (const it of this.items) {
        const layer = fxLayerOf(it);
        if (layer !== 'over' && layer !== 'hit') continue;
        if ((part === 'over' || part === 'hit') && layer !== part) continue;
        if (it.kind === 'swallow') {   // 丸呑みの触手：主人公より奥なら、主人公の姿の所は描かない（ワールドの座標で）
          const h = this.getHero?.();
          g.save();
          if (h && h.feet > it.y + 1) { const half = Math.max(18, (h.feet - h.top) * 0.34); g.beginPath(); g.rect(it.x - 4000, it.y - 4000, 8000, 8000); g.rect(h.x - half, h.top - 10, half * 2, h.feet - h.top + 14); g.clip('evenodd'); }
          DRAWERS.swallow(g, it, it.age / it.life);
          g.restore();
          continue;
        }
        if (STAGE_KINDS[it.kind]) { STAGE_KINDS[it.kind](g, it, this.stagePoint(it)); continue; }
        DRAWERS[it.kind]?.(g, it, it.age / it.life);
      }
    }
    // 文字（数字・吹き出し）は、半 3D の傾きの縮みを打ち消して、まっすぐ（2026-12-02）
    if (part === 'text' || part === 'all') {
      this.layoutText();   // 2026-12-04：重ならないように並べ直す
      for (const it of this.items) {
        if (!TOP_KINDS.has(it.kind)) continue;
        const q = it.layDy || it.layDim < 1 ? { ...it, y: it.y + (it.layDy ?? 0) / (it.layK ?? 1), dim: Math.min(it.dim ?? 1, it.layDim ?? 1) } : it;
        g.save();
        viewZoom.upright(g, q.x ?? 0, q.y ?? 0);
        DRAWERS[it.kind](g, q, it.age / it.life);
        g.restore();
      }
    }
    g.restore();
  }

  /**
   * 遠近（2026-12-02。ui/perspective.js）：演出の点（x, y・from・to）をカメラで写して、画面の座標で描く。
   *   大きさは変えない（主人公のまわりでは、ほぼ同じ大きさ）。文字は、そのまままっすぐ
   */
  drawWorldPersp(g, part) {
    const P = (pt) => (pt && typeof pt.x === 'number' ? { ...pt, ...this.toScreen(pt.x, pt.y) } : pt);
    const proj = (it) => {
      const at = anchorOf(it);
      const q = this.toScreen(at.x, at.y);
      const o = { ...it, x: q.x, y: q.y };
      if (it.cx != null) { o.cx = q.x; o.cy = q.y; }   // 斬撃（2026-12-23：前は、写していなくて、画面の外に描かれていた）
      if (it.from) o.from = P(it.from);
      if (it.to) o.to = P(it.to);
      if (it.up) {   // 光の柱（2026-12-30）：足もとから真上へ、画面で測って伸ばす（上の点も床の座標で写すと、カメラが動いたときに傾く）
        const raw = this.toScreenRaw(it.from.x, it.from.y), k = viewZoom.scaleAt(raw) * viewZoom.k;
        o.to = { x: o.from.x, y: o.from.y - it.up * k };
        o.width = it.width * k;
      }
      return o;
    };
    // 2026-12-02：奥ほど小さく（s）。地面に置くもの（寝た輪・魔法陣・床の印）は、遠近で寝かせる（縦を k 倍）
    const cam3 = viewZoom.persp;
    const LINE_KINDS = new Set(['beam', 'flow', 'telegraph', 'shaft', 'levelSuck', 'tether', 'cloud', 'domainClash']);   // 両端の点を写すもの：大きさは変えない
    const draw = (it) => {
      if (STAGE_KINDS[it.kind]) { STAGE_KINDS[it.kind](g, it, this.stagePoint(it)); return; }
      const q = proj(it);
      const at = anchorOf(it);
      const raw = this.toScreenRaw(at.x, at.y);
      if (LINE_KINDS.has(it.kind)) {
        if (it.kind === 'cloud' || it.kind === 'domainClash') q.sc = viewZoom.scaleAt(raw) * viewZoom.k;   // 煙：玉の大きさだけ、奥行きに合わせる
        DRAWERS[it.kind]?.(g, q, it.age / it.life);
        return;
      }
      const a0 = viewZoom.onBase(raw.x, raw.y);   // 大きさ・寝かせ方は、主人公の立つ床の高さで測る（2026-12-17）
      const sc = a0.s * viewZoom.k;
      if (it.kind === 'webGem') q.from = { x: q.x + (q.from.x - q.x) / sc, y: q.y + (q.from.y - q.y) / sc };   // 始まりの点も、このあと sc 倍される
      const flat = it.kind === 'glyph' || it.kind === 'tileMark' || (it.kind === 'ring' && (it.squash ?? 1) < 1);
      const sq = it.kind === 'tileMark' ? 0.55 : it.squash ?? 1;
      const ky = flat ? ((a0.y - a0.up) / a0.s) / sq : 1;
      g.save();
      if (it.kind === 'swallow') this.clipOutHero(g, q.y);   // 丸呑みの触手（2026-12-17）：主人公より奥なら、主人公の姿の所は描かない（主人公を隠さない）
      g.translate(q.x, q.y);
      g.scale(sc, sc * ky);
      g.translate(-q.x, -q.y);
      DRAWERS[it.kind]?.(g, q, it.age / it.life);
      g.restore();
    };
    g.save();
    for (const layer of ['under', 'over', 'hit']) {
      if (part !== layer && part !== 'fx' && part !== 'all') continue;
      for (const it of this.items) if (fxLayerOf(it) === layer) draw(it);
    }
    if (part === 'text' || part === 'all') {
      // 主人公の体に重なる文字・吹き出しは、薄く（2026-12-02。主人公が見えなくならないように）
      const hr = this.heroRect();
      this.layoutText();   // 2026-12-04：重ならないように並べ直す
      for (const it of this.items) {
        if (!TOP_KINDS.has(it.kind)) continue;
        const q = proj(it);
        if (it.layDy) q.y += it.layDy;
        if (it.layDx) q.x += it.layDx;
        if (hr && (it.kind === 'callout' || it.kind === 'bubble')) {
          const hw = (it.kind === 'bubble' ? it.w : it.w ?? 120) / 2;
          const yy = it.kind === 'callout' ? q.y - it.rise * Math.min(1, it.age / Math.max(0.01, it.life)) : q.y - 30;
          const over = q.x + hw > hr.x0 && q.x - hw < hr.x1 && yy + 8 > hr.y0 && yy - 8 < hr.y1;
          q.dim = Math.min(over ? 0.35 : 1, it.layDim ?? 1);
        }
        DRAWERS[it.kind](g, q, it.age / it.life);
      }
    }
    g.restore();
  }

  /**
   * 文字の並べ直し（2026-12-04）：大きな文字（callout）と吹き出し（bubble）を、画面の上で重ならないように毎フレーム並べる
   *   ・古いものから順に置き、あとから出たものが、重なった相手（文字・吹き出し・敵の名札）の上へよける（上が詰まっていれば下へ）
   *   ・位置は、すっと移る（layDy を少しずつ寄せる）
   *   ・女の子の体に重なる文字は薄く（layDim）。女の子のドット絵を隠さない
   *   getObstacles（src/app）：{ labels: [{x0,x1,y0,y1}]（名札・HP・予告の札）, girls: [{ x, y, s }]（足もとの画面の座標） }
   */
  layoutText() {
    this.textBoxes = [];   // 置いた文字と吹き出しの四角（下の記録の文が、重なった行を薄くする。ui/floatLog.js）
    const items = this.items.filter((it) => it.kind === 'callout' || it.kind === 'bubble');
    if (!items.length) return;
    const ob = this.getObstacles?.() ?? {};
    const persp = viewZoom.persp.on;
    const placed = (ob.labels ?? []).filter(Boolean).map((b) => ({ ...b }));
    const bodies = (ob.girls ?? []).map((o) => { const sc = o.s ?? 1; return { x0: o.x - 26 * sc, x1: o.x + 26 * sc, y0: o.y - 84 * sc, y1: o.y - 6 }; });
    const top = 100;   // これより上は HUD（左上のレベル・経験値、上のまん中の帯）
    const { logicalWidth: lw, logicalHeight: lh } = this.B.render;
    const inside = (x0, x1) => (x1 - x0 > lw - 16 ? 0 : Math.max(8 - x0, Math.min(0, lw - 8 - x1)));   // 横に、どれだけずらすか（2026-12-31：左右のはしで切れていた）
    const hits = (r, dy) => placed.find((p) => r.x0 < p.x1 && r.x1 > p.x0 && r.y0 + dy < p.y1 && r.y1 + dy > p.y0);
    items.sort((a, b) => b.age - a.age);
    for (const it of items) {
      const p = this.toScreen(it.x, it.y);
      const k = persp ? 1 : Math.max(0.3, (this.toScreen(it.x + 100, it.y).x - p.x) / 100);
      let r;
      if (it.kind === 'callout') {
        const cy = p.y - it.rise * k * easeOut(it.age / it.life);
        const hw = (it.w ?? 120) * 0.5 * Math.min(1.1, k);
        const hh = it.size * 0.6 * Math.min(1.1, k);
        it.layDx = inside(p.x - hw, p.x + hw);
        r = { x0: p.x - hw + it.layDx, x1: p.x + hw + it.layDx, y0: cy - hh, y1: cy + hh };
      } else {
        const hw = it.w * 0.5 * Math.min(1.1, k);
        it.layDx = inside(p.x - hw, p.x + hw);
        r = { x0: p.x - hw + it.layDx, x1: p.x + hw + it.layDx, y0: p.y - 46 * k, y1: p.y - 12 * k };
        // 2026-12-06：吹き出しは、よけない（その子の頭の上のまま）。少し透かして、重なった名札・ほかの吹き出しも見えるように
        it.layDy = r.y0 < top ? top - r.y0 : 0;   // 上の HUD にかかるときだけ、下へ
        it.layK = k;
        const box = { ...r, y0: r.y0 + it.layDy, y1: r.y1 + it.layDy };
        placed.push(box);
        this.textBoxes.push(box);
        it.layDim = B_ALPHA;
        continue;
      }
      // よける：上へ。上が HUD にかかるなら、下へ
      let dy = 0;
      for (let g = 0; g < 10; g++) { const h = hits(r, dy); if (!h) break; dy = h.y0 - r.y1 - 3; }
      if (r.y0 + dy < top) {
        dy = 0;
        for (let g = 0; g < 10; g++) { const h = hits(r, dy); if (!h) break; dy = h.y1 - r.y0 + 3; }
        if (r.y1 + dy > lh - 8) dy = 0;
      }
      it.layDy = it.layDy == null || it.age < 0.05 ? dy : it.layDy + (dy - it.layDy) * 0.22;
      if (Math.abs(it.layDy - dy) < 0.5) it.layDy = dy;
      it.layK = k;
      const rr = { x0: r.x0, x1: r.x1, y0: r.y0 + it.layDy, y1: r.y1 + it.layDy };
      placed.push(rr);
      this.textBoxes.push(rr);
      it.layDim = bodies.some((b) => rr.x0 < b.x1 && rr.x1 > b.x0 && rr.y0 < b.y1 && rr.y1 > b.y0) ? 0.45 : 1;
    }
  }

  /** 主人公の足もとが、y（画面）より手前なら、主人公の姿（頭の上から足もとまで）を切り抜く（2026-12-17。丸呑みの触手が、主人公にかからないように） */
  clipOutHero(g, y) {
    const h = this.getHero?.();
    if (!h) return;
    const a = this.toScreen(h.x, h.top);
    const b = this.toScreen(h.x, h.feet);
    if (b.y <= y + 2) return;
    const half = Math.max(18, (b.y - a.y) * 0.34);
    const { logicalWidth: lw, logicalHeight: lh } = this.B.render;
    g.beginPath();
    g.rect(-lw, -lh, lw * 3, lh * 3);
    g.rect(a.x - half, a.y - 10, half * 2, b.y - a.y + 14);
    g.clip('evenodd');
  }

  /** 主人公の体の、画面の四角（getHero：src/app が渡す。ワールドの足もと・頭） */
  heroRect() {
    const h = this.getHero?.();
    if (!h) return null;
    const a = this.toScreen(h.x, h.top);
    const b = this.toScreen(h.x, h.feet);
    const half = Math.max(16, (b.y - a.y) * 0.32);
    return { x0: a.x - half * 0.8, x1: a.x + half * 0.8, y0: a.y + (b.y - a.y) * 0.25, y1: b.y };   // 頭の上の文字は薄めない（顔から足もとだけ）
  }

  // 集中線・閃光。ワールド演出より上、HUD より下に描く
  drawScreen(g) {
    if (this.screen.length === 0) return;
    const { logicalWidth: lw, logicalHeight: lh } = this.B.render;
    g.save();
    for (const it of this.screen) {
      const t = it.age / it.life;
      if (it.kind === 'flash') {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = it.alpha * (1 - t) * (1 - t);
        g.fillStyle = it.color;
        g.fillRect(0, 0, lw, lh);
        g.globalCompositeOperation = 'source-over';
        continue;
      }
      if (it.kind === 'fog') {
        // 吐息の曇り：ふちに、桃色がかった白いもや（ゆっくり晴れる）
        const a = it.k * Math.min(1, it.age / 0.25) * Math.pow(1 - t, 1.3);
        let seed = it.seed;
        const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
        g.save();
        const edge = g.createRadialGradient(lw / 2, lh / 2, lh * 0.32, lw / 2, lh / 2, lh * 0.9);
        edge.addColorStop(0, 'rgba(255, 228, 240, 0)');
        edge.addColorStop(1, `rgba(255, 228, 240, ${(0.55 * a).toFixed(3)})`);
        g.fillStyle = edge;
        g.fillRect(0, 0, lw, lh);
        for (let i = 0; i < 16; i++) {
          const side = i % 4;
          const u = rnd();
          const x = side === 0 ? u * lw : side === 1 ? lw - rnd() * 60 : side === 2 ? u * lw : rnd() * 60;
          const y = side === 0 ? rnd() * 60 : side === 1 ? u * lh : side === 2 ? lh - rnd() * 60 : u * lh;
          const r = 90 + rnd() * 120 + 20 * Math.sin(it.age * 0.8 + i);
          const blob = g.createRadialGradient(x, y, 4, x, y, r);
          blob.addColorStop(0, `rgba(255, 236, 246, ${(0.45 * a).toFixed(3)})`);
          blob.addColorStop(1, 'rgba(255, 220, 238, 0)');
          g.fillStyle = blob;
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        continue;
      }
      const c = Number.isFinite(it.x) ? this.toScreen(it.x, it.y) : { x: lw / 2, y: lh / 2 };
      const outer = Math.hypot(lw, lh);
      g.globalAlpha = it.alpha * Math.min(1, t / 0.15) * (1 - t);
      g.fillStyle = it.color;
      let seed = it.seed;
      const rnd = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };
      g.beginPath();   // 2026-12-08：線をまとめて一度に塗る（軽くするため）
      for (let i = 0; i < it.count; i++) {
        const a = rnd() * Math.PI * 2;
        const inner = 150 + rnd() * 160 + 60 * (1 - t);
        const w = 2 + rnd() * 7;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        g.moveTo(c.x + ca * inner, c.y + sa * inner);
        g.lineTo(c.x + ca * outer - sa * w * 4, c.y + sa * outer + ca * w * 4);
        g.lineTo(c.x + ca * outer + sa * w * 4, c.y + sa * outer - ca * w * 4);
        g.closePath();
      }
      g.fill();
    }
    g.restore();
  }
}

