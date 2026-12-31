import { placementFor, suckWave } from './boundCharmMath.js';
import { bindSideOf } from '../dungeon/gridMath.js';
import { buildCharmCanvas } from './charmCanvas.js';
import { expPopupStyle } from './expPopupStyle.js';
import { drawShape } from './fxShapes.js';
import { smooth } from '../core/util.js';
import { drawLossIcon, drawRoomTag } from './fx/numbers.js';

export class BoundCharmView {
  constructor({ cfg, getPoint, loadPortrait, getHero, getAnchor }) {
    this.cfg = cfg;
    this.getPoint = getPoint;
    this.loadPortrait = loadPortrait;
    this.getHero = getHero;
    this.getAnchor = getAnchor;
    this.entries = new Map();
    this.pending = new Set();
    this.wanted = new Set();
    this.expPopups = [];
    this.skillShows = [];   // 拘束中に使われた技（その子の絵の上に出す）
    this.webShows = [];     // 拘束中に進んだ、その子のスキルウェブ（2026-12-11。ui/webMini.js）
    this.press = 0;        // 自分から押し付けている度合い（0〜1、なめらかに）
    this.pressKick = 0;    // パルスの瞬間の「ぎゅっ」
    this.hits = [];        // 触れられるチャームポイントの当たり判定 { unit, x, y, w, h }
    this.hover = null;     // カーソルの下の { unit, touchable }
    this.canTouch = () => true;
    this.getSoft = () => null;   // (unit, attr) → { hearts, melting }
    // こぼれ拘束（2026-11-29）：拘束しているのは 1 人だけ。絵を真ん中に大きく置き、雫が垂れ続け、こぼれるたびに噴き出す
    this.spillMode = false;
    this.spillK = 0;        // 0〜1（なめらかに真ん中へ寄る）
    this.spillDrops = [];   // { x, y, vx, vy, r, age, life, hue }（真ん中からの相対位置）
    this.spillPulse = 0;    // 噴き出した瞬間の光
    this.spillDripAcc = 0;
    this.spillCount = 0;    // こぼれた回数（文字）
  }

  /** こぼれ拘束で、こぼれた（combat の spillBindBurst）：絵から、雫が四方へ噴き出す */
  spillBurst(n = 1) {
    if (!this.spillMode) return;
    this.spillPulse = 1;
    this.spillCount += 1;
    const S = this.cfg.sizePx;
    const count = Math.min(70, 22 + 12 * n);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 260 + Math.random() * 420;
      this.spillDrops.push({ x: Math.cos(a) * S * 0.12, y: Math.sin(a) * S * 0.12 + S * 0.05, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 260, r: 4 + Math.random() * 9, age: 0, life: 0.9 + Math.random() * 0.6, hue: Math.random() });
    }
  }

  /** カーソルの下の拘束役（触れられるかどうかも） */
  hitAt(x, y) {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const r = this.hits[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
    }
    return null;
  }

  updateHover(x, y) {
    const r = this.hitAt(x, y);
    const t = r ? this.canTouch(r.unit) : null;
    this.hover = r && t !== null ? { unit: r.unit, touchable: t } : null;
    return this.hover;
  }

  /** 自分から押し付けている（毎フレーム） */
  setPressing(on, dt) {
    this.press = Math.max(0, Math.min(1, this.press + (on ? dt * 3 : -dt * 2.5)));
    this.pressKick = Math.max(0, this.pressKick - dt * 1.5);   // ゆっくり戻る（揺れないように）
  }

  kick() {
    this.pressKick = 1;
  }

  /** 吸われた1回：柔らかさに合わせた波形でふくらむ（間隔は変えない。前の間隔の 9 割に収める） */
  suck(unit, soft = 0.5) {
    const e = this.entries.get(unit);
    if (!e) return;
    const now = e.age;
    const gap = e.lastSuckAt !== undefined ? now - e.lastSuckAt : Infinity;
    e.lastSuckAt = now;
    e.suckWave = { t: 0, soft: Math.max(0, Math.min(1, soft)), maxSec: gap * 0.9 };
  }

  // 拘束中に敵が吸い取った経験値。量が多いほど大きく濃く出す（ref は主人公の必要EXP）
  //   room：蜜室で増えた数なら { text: '×2', color }（2026-12-31。右肩に出す）
  addExpPopup(unit, amount, ref = 0, fontFamily = 'sans-serif', mp = 0, pressing = false, lowRatio = null, soft = 0.5, tMax = 1, room = null) {
    if (!this.entries.has(unit)) return false;
    if (!(amount > 0) && !(mp > 0)) return false;
    // 拘束中は分かりやすいよう、大きく・長く出す（チャームポイントの絵の真ん中）
    const style = expPopupStyle(amount, ref, { minPx: 36, maxPx: 92, lowRatio: lowRatio ?? 0.01, tMax });
    style.life *= 1.5 * (1 + 0.6 * Math.max(0, soft - 0.3));   // 柔らかいほど、ゆっくり消える
    // 大きな文字で吸われた：その子のチャームポイントが、むわっと滲む
    const bloomAt = this.cfg.bloomAt ?? 0.55;
    if (amount > 0 && style.t >= bloomAt) {
      const e = this.entries.get(unit);
      const k = Math.min(1, (style.t - bloomAt) / Math.max(0.01, 1 - bloomAt));
      e.bloom = { t: 0, k: 0.45 + 0.55 * k, dur: 1.2 + 0.8 * k + 0.6 * soft };
    }
    const n = this.expPopups.filter((p) => p.unit === unit).length;
    const gauge = this.limitLabel ? this.limitLabel(mp) : `我慢 -${Math.round(mp)}`;
    this.expPopups.push({
      unit, text: amount > 0 ? `-${Math.max(1, Math.round(amount))} EXP` : gauge,
      sub: amount > 0 && mp > 0 ? gauge : '吸われた♡', style, age: 0, life: style.life,
      icon: amount > 0 ? 'exp' : 'patience', subIcon: amount > 0 && mp > 0 ? 'patience' : null,   // 2026-12-01：拘束中も、アイコンつき（ふだんのポップアップと同じ）
      font: `900 ${style.size}px ${fontFamily}`, subFont: `900 ${Math.round(style.size * 0.38)}px ${fontFamily}`,
      jitter: (n % 3 - 1) * 46 + (Math.random() - 0.5) * 40, jy: (Math.random() - 0.5) * 50, soft, room: amount > 0 ? room : null
    });
    return true;
  }

  /** 拘束中に使われた技：その子のチャームポイントの絵の上に、技名と効果を出す */
  addSkillShow(unit, { title, sub = '', color = '#ff4fa3', kind = 'special' }, fontFamily = 'sans-serif') {
    if (!this.entries.has(unit)) return false;
    this.skillShows = this.skillShows.filter((x) => x.unit !== unit);
    this.skillShows.push({ unit, title, sub, color, kind, age: 0, life: 2.6, font: fontFamily });
    return true;
  }

  /**
   * 拘束中に、その子のスキルウェブが進んだ（2026-12-11）：拘束している側に、小さなウェブ（ui/webMini.js）を出す。
   *   チャームポイントの絵があれば、その絵の外側の上の角。絵が無くても（立ち絵の無い子・設定で切っている）、その子のいる側（左・右）に出す。
   *   make：{ create() → mini | null, merge(mini) }。出せたら true（呼んだ側は、出せなければ右上の知らせに回す）
   */
  addWebShow(unit, make) {
    const cur = this.webShows.find((x) => x.unit === unit);
    if (cur && !cur.mini.done) return Boolean(make.merge(cur.mini));
    const mini = make.create();
    if (!mini) return false;
    // 絵が無いときは、画面で見えている側（主人公の左にいれば左）。背中・正面から抱きついている子も、少しでもずれていれば、その側
    const hero = this.getHero?.();
    const side = this.entries.get(unit)?.side ?? (hero && unit.tx < hero.tx ? 'left' : 'right');
    this.webShows = this.webShows.filter((x) => x.unit !== unit);
    this.webShows.push({ unit, mini, side });
    return true;
  }

  /**
   * 小さなウェブを描く。base：その子のチャームポイントの絵（無ければ null）
   *   絵がある：左右の子は絵の外側の上・正面と背中の子は絵の右上。無い：主人公の左右（正面・背中の子は右）。左の HUD（濃さの管）には重ねない
   */
  drawWebShow(g, w, base) {
    const R = 74;
    let x;
    let y;
    if (base) {
      const out = w.side === 'left' ? 0.2 : w.side === 'right' ? 0.8 : 0.86;
      x = base.x + base.size * out;
      y = base.y + base.size * 0.22;
    } else {
      const anchor = this.getAnchor?.() ?? { x: this.cfg.anchorX, y: this.cfg.anchorY };
      x = anchor.x + (w.side === 'left' ? -300 : 300);
      y = anchor.y - 110;
    }
    x = Math.max(210 + R, Math.min(1280 - R - 24, x));
    y = Math.max(R + 96, Math.min(720 - R - 40, y));   // 上は、レベルの丸・経験値の枠に重ねない
    w.mini.draw(g, x, y, R);
  }

  drawSkillShow(g, sh, base) {
    const t = sh.age / sh.life;
    const a = Math.min(1, sh.age / 0.15, (sh.life - sh.age) / 0.4);
    if (a <= 0) return;
    const cx = base.x + base.size / 2;
    const cy = base.y + base.size / 2;
    const pop = 1 + 0.3 * Math.max(0, 1 - sh.age / 0.2);
    const gold = sh.kind === 'zero' ? '#ffd36b' : sh.kind === 'bind' ? '#ff2d86' : '#ffd6ec';
    g.save();
    g.globalAlpha = a;
    // 絵のふちが、技の色で光る
    g.lineWidth = 5;
    g.strokeStyle = sh.color;
    g.shadowColor = sh.color;
    g.shadowBlur = 18 + 10 * Math.sin(sh.age * 14);
    g.beginPath();
    g.arc(cx, cy, base.size * 0.47, 0, Math.PI * 2);
    g.stroke();
    g.shadowBlur = 0;
    // 帯
    const bandH = 46;
    const by = cy - base.size * 0.18;
    const grad = g.createLinearGradient(base.x, 0, base.x + base.size, 0);
    grad.addColorStop(0, 'rgba(40, 0, 25, 0)');
    grad.addColorStop(0.15, 'rgba(60, 0, 36, 0.88)');
    grad.addColorStop(0.85, 'rgba(60, 0, 36, 0.88)');
    grad.addColorStop(1, 'rgba(40, 0, 25, 0)');
    g.fillStyle = grad;
    g.fillRect(base.x - 20, by - bandH / 2, base.size + 40, bandH);
    g.fillStyle = gold;
    g.fillRect(base.x, by - bandH / 2, base.size, 2);
    g.fillRect(base.x, by + bandH / 2 - 2, base.size, 2);
    g.translate(cx, by - 6);
    g.scale(pop, pop);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 22;
    g.font = `900 ${size}px ${sh.font}`;
    while (size > 12 && g.measureText(sh.title).width > base.size + 30) { size -= 1; g.font = `900 ${size}px ${sh.font}`; }
    g.lineJoin = 'round';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(30, 0, 18, 0.95)';
    g.strokeText(sh.title, 0, 0);
    g.fillStyle = sh.kind === 'zero' ? '#ffe9b0' : '#ffffff';
    g.shadowColor = sh.color;
    g.shadowBlur = 12;
    g.fillText(sh.title, 0, 0);
    g.shadowBlur = 0;
    if (sh.sub) {
      g.font = `bold 11px ${sh.font}`;
      g.lineWidth = 3;
      g.strokeText(sh.sub, 0, 18);
      g.fillStyle = gold;
      g.fillText(sh.sub, 0, 18);
    }
    g.restore();
    // 絵から舞い上がるハート
    g.save();
    for (let i = 0; i < 8; i++) {
      const ph = (t * 1.6 + i / 8) % 1;
      g.globalAlpha = a * (1 - ph);
      g.save();
      g.translate(cx + Math.sin(i * 1.9 + sh.age * 3) * base.size * 0.35, cy + base.size * 0.3 - ph * base.size * 0.7);
      drawShape(g, 'heart', 5 + (i % 3) * 2, i % 2 ? sh.color : gold);
      g.restore();
    }
    g.restore();
  }

  /** こぼれ拘束の後ろ：桃色の脈打つ光と、床に広がる水たまり */
  drawSpillBack(g, c, k) {
    const S = this.cfg.sizePx * 1.05;
    const t = performance.now() / 1000;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const r = S * (0.62 + 0.04 * Math.sin(t * 3.2) + 0.1 * this.spillPulse);
    const glow = g.createRadialGradient(c.x, c.y, r * 0.15, c.x, c.y, r);
    glow.addColorStop(0, `rgba(255, 110, 190, ${(0.28 + 0.25 * this.spillPulse) * k})`);
    glow.addColorStop(0.6, `rgba(220, 80, 255, ${0.12 * k})`);
    glow.addColorStop(1, 'rgba(255, 110, 190, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(c.x, c.y, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // 絵の下にたまる、とろっとした水たまり
    g.save();
    g.globalAlpha = 0.75 * k;
    const py = c.y + S * 0.4;
    const pw = S * (0.42 + 0.03 * Math.sin(t * 2) + 0.04 * this.spillPulse);
    const pool = g.createRadialGradient(c.x, py, 4, c.x, py, pw);
    pool.addColorStop(0, 'rgba(255, 150, 210, 0.85)');
    pool.addColorStop(0.7, 'rgba(255, 90, 170, 0.45)');
    pool.addColorStop(1, 'rgba(255, 90, 170, 0)');
    g.fillStyle = pool;
    g.beginPath();
    g.ellipse(c.x, py, pw, pw * 0.2, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /** こぼれ拘束の前：雫（垂れる・噴き出す）・「こぼれ続ける」の文字 */
  drawSpillFront(g, c, size, k) {
    g.save();
    for (const d of this.spillDrops) {
      const u = d.age / d.life;
      g.globalAlpha = k * Math.min(1, (1 - u) / 0.35);
      const x = c.x + d.x;
      const y = c.y + d.y;
      const sp = Math.hypot(d.vx, d.vy);
      const stretch = 1 + Math.min(1.6, sp / 500);
      const ang = Math.atan2(d.vy, d.vx) - Math.PI / 2;
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.scale(1, stretch);
      const col = d.hue < 0.6 ? '255, 122, 184' : d.hue < 0.85 ? '255, 214, 236' : '255, 79, 163';
      const grad = g.createRadialGradient(-d.r * 0.3, -d.r * 0.3, 0.5, 0, 0, d.r);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.35, `rgba(${col}, 0.95)`);
      grad.addColorStop(1, `rgba(${col}, 0.55)`);
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, d.r, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.restore();
    // 文字：こぼれ拘束 ×N
    g.save();
    g.globalAlpha = k;
    g.font = `900 ${Math.round(22 + 6 * this.spillPulse)}px ${this.cfg.fontFamily ?? 'sans-serif'}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(60, 0, 34, 0.92)';
    const text = this.spillCount > 0 ? `こぼれ続ける…… ×${this.spillCount}` : 'こぼれ拘束……';
    const ty = Math.min(c.y + size * 0.38, 690);
    g.strokeText(text, c.x, ty);
    g.shadowColor = '#ff4fa3';
    g.shadowBlur = 14 + 16 * this.spillPulse;
    g.fillStyle = '#ffd6ec';
    g.fillText(text, c.x, ty);
    g.restore();
  }

  /** Match overlays to current binders; their side stays fixed until released. */
  async sync(binders) {
    const units = binders.map((binder) => binder.unit);
    this.wanted = new Set(units);
    for (const u of [...this.entries.keys()]) {
      if (!this.wanted.has(u)) this.entries.delete(u);
    }
    const added = binders.filter(({ unit }) => !this.entries.has(unit) && !this.pending.has(unit));
    await Promise.all(added.map((binder) => this.load(binder)));
  }

  async load({ unit, attr, skillId }) {
    this.pending.add(unit);
    try {
      const img = await this.loadPortrait(unit.speciesId, attr);   // チャームポイントごとの別の画像（2026-12-01）
      if (!img || !this.wanted.has(unit)) return;
      const hero = this.getHero();
      const side = bindSideOf(unit.tx - hero.tx, unit.ty - hero.ty, hero.dir);
      const points = this.getPoint(unit.speciesId, attr, skillId);
      const canvases = points.map((point) => buildCharmCanvas(img, point, this.cfg, side));
      this.entries.set(unit, { unit, side, canvases, age: 0, soft: this.getSoft(unit, attr) });
    } finally {
      this.pending.delete(unit);
    }
  }

  clear() {
    this.spillDrops = [];
    this.spillK = 0;
    this.spillCount = 0;
    this.press = 0;          // 押し付けの演出も消す（画面中央の文字が残らないように）
    this.pressKick = 0;
    this.wanted = new Set();
    this.entries.clear();
    this.skillShows = [];
    this.webShows = [];
    this.hits = [];
    this.hover = null;
    this.expPopups = [];
  }

  update(dt) {
    // こぼれ拘束：真ん中へ寄る・垂れ続ける雫・噴き出した雫
    const single = this.spillMode && this.entries.size === 1;
    this.spillK = Math.max(0, Math.min(1, this.spillK + (single ? dt * 2.5 : -dt * 4)));
    if (!single) this.spillCount = 0;
    this.spillPulse = Math.max(0, this.spillPulse - dt * 1.6);
    if (single) {
      const S = this.cfg.sizePx * 1.05;
      this.spillDripAcc += dt * 14;
      while (this.spillDripAcc >= 1) {
        this.spillDripAcc -= 1;
        const x = (Math.random() - 0.5) * S * 0.55;
        this.spillDrops.push({ x, y: S * (0.18 + Math.random() * 0.12), vx: (Math.random() - 0.5) * 30, vy: 40 + Math.random() * 80, r: 3 + Math.random() * 6, age: 0, life: 1.1 + Math.random() * 0.7, hue: Math.random(), drip: true });
      }
    }
    for (const d of this.spillDrops) {
      d.age += dt;
      d.vy += (d.drip ? 520 : 900) * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    this.spillDrops = this.spillDrops.filter((d) => d.age < d.life);
    if (this.spillDrops.length > 260) this.spillDrops.splice(0, this.spillDrops.length - 260);
    for (const x of this.skillShows) x.age += dt;
    this.skillShows = this.skillShows.filter((x) => x.age < x.life);
    for (const w of this.webShows) w.mini.update(dt);
    this.webShows = this.webShows.filter((w) => !w.mini.done);
    for (const e of this.entries.values()) {
      e.age += dt;
      e.drainBeat = Math.max(0, (e.drainBeat ?? 0) - dt * 2.5);
      if (e.suckWave) e.suckWave.t += dt;
      if (e.bloom) { e.bloom.t += dt; if (e.bloom.t >= e.bloom.dur) e.bloom = null; }
    }
    for (const popup of this.expPopups) popup.age += dt;
    this.expPopups = this.expPopups.filter((popup) => popup.age < popup.life && this.entries.has(popup.unit));
  }

  draw(g) {
    this.hits = [];
    // チャームポイントの絵が無い子のウェブ（2026-12-11）：その子のいる側に
    for (const w of this.webShows) if (!this.entries.has(w.unit)) this.drawWebShow(g, w, null);
    if (this.entries.size === 0) return;
    const anchor = this.getAnchor?.() ?? { x: this.cfg.anchorX, y: this.cfg.anchorY };
    const place = {
      anchorX: anchor.x,
      anchorY: anchor.y,
      offsetPx: this.cfg.offsetPx,
      sideOffsetPx: this.cfg.sideOffsetPx,
      sizePx: this.cfg.sizePx
    };
    const sk = smooth(this.spillK);   // こぼれ拘束：真ん中に大きく
    if (sk > 0) this.drawSpillBack(g, anchor, sk);
    for (const e of this.entries.values()) {
      const a = smooth(Math.min(1, e.age / this.cfg.fadeInSec));
      if (a <= 0) continue;
      const side0 = placementFor(e.side, place);
      const big = this.cfg.sizePx * (1.05 + 0.05 * this.spillPulse);
      const base0 = sk > 0
        ? { x: side0.x + (anchor.x - big / 2 - side0.x) * sk, y: side0.y + (anchor.y - big / 2 - side0.y) * sk, size: side0.size + (big - side0.size) * sk }
        : side0;
      // 押し付けている間は、その場でチャームポイントの絵が大きくなる（位置は動かさない。パルスではほんの少しだけ膨らむ）
      const grow = 1 + 0.22 * smooth(this.press) + 0.025 * smooth(this.pressKick) * this.press;
      const cx = base0.x + base0.size / 2;
      const cy = base0.y + base0.size / 2;
      const size = base0.size * grow;
      const base = { x: cx - size / 2, y: cy - size / 2, size };
      const hov = this.hover?.unit === e.unit ? this.hover : null;
      e.canvases.forEach((canvas, index) => {
        const spread = (index - (e.canvases.length - 1) / 2) * this.cfg.sizePx * 0.58;
        const horizontal = e.side === 'front' || e.side === 'back';
        const rx = base.x + (horizontal ? spread : 0);
        const ry = base.y + (horizontal ? 0 : spread);
        this.hits.push({ unit: e.unit, x: rx, y: ry, w: base.size, h: base.size });
        g.save();
        g.globalAlpha = a;
        const w = e.suckWave ? suckWave(e.suckWave.t, e.suckWave.soft, e.suckWave.maxSec) : { sx: 1, sy: 1 };
        if (w.sx !== 1 || w.sy !== 1) {
          // 下端を支点に、吸い付くようにふくらむ
          const px = rx + base.size / 2;
          const py = ry + base.size;
          g.save();
          g.translate(px, py);
          g.scale(w.sx, w.sy);
          g.drawImage(canvas, -base.size / 2, -base.size, base.size, base.size);
          g.restore();
        } else {
          g.drawImage(canvas, rx, ry, base.size, base.size);
        }
        // むわっと滲む：にじんだ絵が外へ広がり、桃色の熱気がこもる
        if (e.bloom) {
          const u = e.bloom.t / e.bloom.dur;
          const inten = e.bloom.k * (u < 0.15 ? u / 0.15 : Math.pow(1 - (u - 0.15) / 0.85, 1.5));
          const cx = rx + base.size / 2;
          const cy = ry + base.size / 2;
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.filter = `blur(${Math.round(5 + 16 * u)}px)`;
          g.globalAlpha = a * 0.5 * inten;
          const sc = 1.03 + 0.14 * u;
          g.drawImage(canvas, cx - (base.size * sc) / 2, cy - (base.size * sc) / 2, base.size * sc, base.size * sc);
          g.filter = 'none';
          const r = base.size * (0.45 + 0.3 * u);
          const haze = g.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
          haze.addColorStop(0, `rgba(255, 120, 196, ${(0.32 * inten).toFixed(3)})`);
          haze.addColorStop(0.6, `rgba(220, 90, 255, ${(0.14 * inten).toFixed(3)})`);
          haze.addColorStop(1, 'rgba(255, 120, 196, 0)');
          g.globalAlpha = a;
          g.fillStyle = haze;
          g.beginPath();
          g.arc(cx, cy, r, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
        // ⑤ 柔らかさの印（左上）。とろける子は、ハートからしずくが垂れる
        if (index === 0 && e.soft?.hearts > 0) {
          const hs = 9;
          for (let i = 0; i < e.soft.hearts; i++) {
            const hx = rx + 18 + i * (hs * 2.3);
            const hy = ry + 18;
            const bob = e.soft.melting ? Math.sin(performance.now() / 600 + i) * 1.5 : 0;
            g.save();
            g.translate(hx, hy + bob);
            drawShape(g, 'heart', hs, '#ff6fb5');
            if (e.soft.melting) {
              const drip = (performance.now() / 1400 + i * 0.33) % 1;
              g.globalAlpha *= 1 - drip;
              g.fillStyle = '#ff6fb5';
              g.beginPath();
              g.ellipse(0, hs * 0.9 + drip * 10, 2.2, 3.2, 0, 0, Math.PI * 2);
              g.fill();
            }
            g.restore();
          }
        }
        // カーソルを合わせると、触れられるかどうかの案内だけ出す（枠線は出さない）
        if (hov && index === 0) {
          g.font = `900 15px ${this.cfg.fontFamily ?? 'sans-serif'}`;
          g.textAlign = 'center';
          g.lineWidth = 4;
          g.strokeStyle = 'rgba(40, 0, 24, 0.9)';
          const text = hov.touchable ? 'クリックで、触れてしまう……♡' : '（背中からで、手が届かない）';
          g.strokeText(text, rx + base.size / 2, ry + base.size - 14);
          g.fillStyle = hov.touchable ? '#ffd6ec' : '#c9b8c6';
          g.fillText(text, rx + base.size / 2, ry + base.size - 14);
        }
        g.restore();
      });
      if (sk > 0) this.drawSpillFront(g, { x: base.x + base.size / 2, y: base.y + base.size / 2 }, base.size, sk);
      const show = this.skillShows.find((x) => x.unit === e.unit);
      if (show) this.drawSkillShow(g, show, base);
      const web = this.webShows.find((w) => w.unit === e.unit);
      if (web) this.drawWebShow(g, web, base);
      for (const popup of this.expPopups) {
        if (popup.unit !== e.unit) continue;
        const st = popup.style;
        const t = popup.age / popup.life;
        // 柔らかいほど、ぷるんと膨らんで出る（行き過ぎて、ぷるぷる戻る）
        const sf = Math.max(0, (popup.soft ?? 0.5) - 0.3) / 0.7;   // 0〜1
        const inSec = 0.16 + 0.14 * sf;
        const popIn = Math.min(1, popup.age / inSec);
        const jiggle = sf * 0.22 * Math.exp(-popup.age * 5) * Math.sin(popup.age * 26);
        const pop = (0.5 + 0.5 * popIn) * (1 + (1 - popIn) * 0.5 * st.t) * (1 + jiggle);
        // 消えるとき：柔らかいほど、横にとろけて縦に垂れる
        const melt = sf * Math.max(0, (t - 0.55) / 0.45);
        // チャームポイント（切り抜きの中心）から湧いて、上へ
        const horizontal = e.side === 'front' || e.side === 'back';
        const spread0 = -((e.canvases.length - 1) / 2) * this.cfg.sizePx * 0.58;
        const cx = base.x + base.size / 2 + (horizontal ? spread0 : 0);
        const cy = base.y + base.size / 2 + (horizontal ? 0 : spread0);
        const x = Math.max(80, Math.min(1200, cx + popup.jitter));
        const y = Math.max(70, Math.min(600, cy + popup.jy)) - (1 - Math.pow(1 - t, 2)) * st.rise * 1.4;
        g.save();
        g.translate(x, y);
        g.scale(pop * (1 + 0.18 * melt), pop * (1 - 0.12 * melt + 0.1 * jiggle));
        if (melt > 0) g.translate(0, 10 * melt);
        g.globalAlpha = Math.max(0, Math.min(1, (1 - t) / (0.3 + 0.25 * sf)));
        g.font = popup.font;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = 4 + st.size * 0.12;
        g.strokeStyle = 'rgba(70, 0, 36, 0.92)';
        g.strokeText(popup.text, 0, 0);
        g.shadowColor = st.glow;
        g.shadowBlur = 8 + 24 * st.t;
        g.fillStyle = st.color;
        g.fillText(popup.text, 0, 0);
        g.shadowBlur = 0;
        if (popup.sub) {
          g.font = popup.subFont;
          g.lineWidth = 5;
          g.strokeText(popup.sub, 0, st.size * 0.72);
          g.fillStyle = '#ffd6ec';
          g.fillText(popup.sub, 0, st.size * 0.72);
          if (popup.subIcon) {   // 我慢（限界ゲージ）のアイコン
            const sw = g.measureText(popup.sub).width;
            g.save();
            g.translate(-sw / 2 - st.size * 0.32, st.size * 0.72);
            drawLossIcon(g, popup.subIcon, st.size * 0.2, '#7ecbff');
            g.restore();
          }
          g.font = popup.font;
        }
        if (popup.room) drawRoomTag(g, popup.room, g.measureText(popup.text).width / 2 + (st.hearts > 0 ? st.size * 0.7 : 0), st.size);
        if (popup.icon) {   // 2026-12-01：経験値（星）・我慢（ハート）のアイコン。左のハートのさらに外側に
          const w = g.measureText(popup.text).width / 2 + (st.hearts > 0 ? st.size * 0.95 : st.size * 0.2);
          const s = st.size * 0.34;
          g.save();
          g.translate(-w - s, 0);
          drawLossIcon(g, popup.icon, s, popup.icon === 'exp' ? '#c58bff' : '#7ecbff');
          g.restore();
        }
        if (st.hearts > 0) {
          const w = g.measureText(popup.text).width / 2 + st.size * 0.45;
          const beat = 1 + 0.15 * Math.sin(popup.age * 14);
          for (let i = 0; i < st.hearts; i++) {
            g.save();
            g.translate((i === 0 ? -1 : 1) * w, 0);
            g.scale(beat, beat);
            drawShape(g, 'heart', st.size * 0.36, st.color);
            g.restore();
          }
        }
        g.restore();
      }
    }
  }
}
