// File: src/ui/skillHud.js
import { ATTRS } from '../data/enemies.js';
import { FONT, isStrongText } from './fonts.js';
import { wrapText } from './drawKit.js';
import { bannerAlpha, bannerSlide, flashEnvelope, nextBanner } from './skillHudMath.js';

const hexRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const SUB_LEFT = 284;   // 字幕の左はし：左下のレベルの玉・ウェブの丸（ui の gaugeCluster）の右

export class SkillHud {
  /**
   * @param {object} o
   * @param {object} o.cfg B.stage
   * @param {{logicalWidth:number, logicalHeight:number}} o.render B.render
   * @param {string} o.fontFamily
   * @param {() => object} o.getSettings
   * @param {(x:number, y:number) => {x:number, y:number}} o.toScreen ワールド座標 → 画面の論理座標
   */
  constructor({ cfg, render, fontFamily, getSettings, toScreen }) {
    this.cfg = cfg;
    this.render = render;
    this.fontFamily = fontFamily;
    this.getSettings = getSettings;
    this.toScreen = toScreen;
    this.banner = null;
    this.flashState = null;
    this.portraits = new Map();   // 最上位技の帯に出す、その子の一枚絵
  }

  setPortrait(raceId, img) {
    if (img) this.portraits.set(raceId, img);
  }

  show(info) {
    this.banner = nextBanner(this.banner, info);
  }

  /** 技の最中の台詞（画面の下の字幕。2026-12-05）。name：話す子・line：台詞・color：その子の色 */
  say({ name, line, color = '#ff8fc0', holdSec = 2.6 }) {
    if (!line) return;
    this.sub = { name, line, color, holdSec: Math.max(1.4, holdSec), age: 0 };
  }

  /** 字幕が出ているか（ログを隠す） */
  subtitleActive() {
    return Boolean(this.sub);
  }

  // color があれば、属性の色より優先する（敵のテーマ色）
  flash({ x, y, attr, color = null, sec }) {
    this.flashState = { x, y, attr, color, sec, age: 0 };
  }

  update(dtSec) {
    if (this.sub) {
      this.sub.age += dtSec;
      if (this.sub.age >= this.sub.holdSec + 0.35) this.sub = null;
    }
    if (this.banner) {
      this.banner.age += dtSec;
      if (this.banner.age >= this.banner.holdSec + this.cfg.banner.fadeOutSec) this.banner = null;
    }
    if (this.flashState) {
      this.flashState.age += dtSec;
      if (this.flashState.age >= this.flashState.sec) this.flashState = null;
    }
  }

  // 敵の位置の淡い光。ワールド演出（battleFx.drawWorld）の直後に呼ぶ
  drawFlash(g) {
    const f = this.flashState;
    if (!f) return;
    const mode = this.getSettings().flashback ?? 'full';
    if (mode === 'off') return;
    const level = flashEnvelope(f.age, f.sec) * (mode === 'reduced' ? 0.5 : 1);
    if (level <= 0.003) return;
    const c = this.cfg.flash;
    const { logicalWidth: lw, logicalHeight: lh } = this.render;
    const [r, gr, b] = hexRgb(f.color ?? ATTRS[f.attr]?.color ?? '#ffffff');
    const s = this.toScreen(f.x, f.y);
    g.save();
    const grad = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, c.radiusPx);
    grad.addColorStop(0, `rgba(255, 255, 255, ${(c.localAlpha * level).toFixed(4)})`);
    grad.addColorStop(0.45, `rgba(${r}, ${gr}, ${b}, ${(c.localAlpha * 0.6 * level).toFixed(4)})`);
    grad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);
    g.fillStyle = grad;
    g.fillRect(s.x - c.radiusPx, s.y - c.radiusPx, c.radiusPx * 2, c.radiusPx * 2);
    if (c.veilAlpha > 0) {
      g.fillStyle = `rgba(${r}, ${gr}, ${b}, ${(c.veilAlpha * level).toFixed(4)})`;
      g.fillRect(0, 0, lw, lh);
    }
    g.restore();
  }

  // 一枚絵の斜めの窓（px：窓の左端）
  drawPortraitWindow(g, img, px, cy, bandH, a, gold) {
    const pw = 230;
    const path = () => {
      g.beginPath();
      g.moveTo(px + 40, cy - bandH / 2 - 26);
      g.lineTo(px + pw + 40, cy - bandH / 2 - 26);
      g.lineTo(px + pw - 10, cy + bandH / 2 + 26);
      g.lineTo(px - 10, cy + bandH / 2 + 26);
      g.closePath();
    };
    g.save();
    path();
    g.clip();
    const s = Math.max(pw / img.width, (bandH + 52) / (img.height * 0.42));
    const iw = img.width * s;
    const ih = img.height * s;
    g.globalAlpha = a;
    g.drawImage(img, px + 15 + pw / 2 - iw / 2, cy - bandH / 2 - 26 - ih * 0.08, iw, ih);
    const fade = g.createLinearGradient(px, 0, px + pw + 40, 0);
    fade.addColorStop(0, 'rgba(60, 0, 36, 0)');
    fade.addColorStop(1, 'rgba(60, 0, 36, 0.55)');
    g.fillStyle = fade;
    g.fillRect(px - 20, cy - bandH, pw + 80, bandH * 2);
    g.restore();
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = gold;
    g.lineWidth = 2;
    path();
    g.stroke();
    g.restore();
  }

  // 最上位技：画面の上下に黒い帯（映画のように）、斜めに走る金と桃色の帯、その子の一枚絵の切り抜き、
  // 「最上位技」の金の印、照りが流れる大きな技名、舞い上がる光の粒
  drawUltimate(g, b) {
    const { logicalWidth: lw, logicalHeight: lh } = this.render;
    const inSec = 0.35;
    const outSec = 0.5;
    const t = b.age;
    const a = Math.max(0, Math.min(1, t / inSec, (b.holdSec + outSec - t) / outSec));
    if (a <= 0.003) return;
    const ease = 1 - Math.pow(1 - Math.min(1, t / 0.5), 3);
    const main = b.color ?? ATTRS[b.attr]?.color ?? '#ff4fa3';
    const gold = '#ffd36b';
    g.save();
    // 上下の黒い帯
    const bar = 64 * ease * a;
    g.fillStyle = 'rgba(0, 0, 0, 0.92)';
    g.fillRect(0, 0, lw, bar);
    g.fillRect(0, lh - bar, lw, bar);
    g.fillStyle = gold;
    g.globalAlpha = 0.8 * a;
    g.fillRect(0, bar - 2, lw, 2);
    g.fillRect(0, lh - bar, lw, 2);
    // 斜めの帯
    const cy = 168;
    const bandH = 92;
    const slide = (1 - ease) * lw * 0.6;
    g.globalAlpha = a;
    g.save();
    g.translate(lw / 2 - slide, cy);
    g.transform(1, 0, -0.18, 1, 0, 0);
    const band = g.createLinearGradient(-lw / 2, 0, lw / 2, 0);
    band.addColorStop(0, 'rgba(40, 0, 24, 0)');
    band.addColorStop(0.18, 'rgba(60, 0, 36, 0.92)');
    band.addColorStop(0.5, 'rgba(110, 0, 60, 0.95)');
    band.addColorStop(0.82, 'rgba(60, 0, 36, 0.92)');
    band.addColorStop(1, 'rgba(40, 0, 24, 0)');
    g.fillStyle = band;
    g.fillRect(-lw / 2, -bandH / 2, lw, bandH);
    g.fillStyle = gold;
    g.fillRect(-lw / 2, -bandH / 2, lw, 3);
    g.fillRect(-lw / 2, bandH / 2 - 3, lw, 3);
    g.fillStyle = main;
    g.fillRect(-lw / 2, -bandH / 2 + 5, lw, 2);
    g.fillRect(-lw / 2, bandH / 2 - 7, lw, 2);
    // 照りが流れる
    const sx = ((t * 520) % (lw + 400)) - lw / 2 - 200;
    const sheen = g.createLinearGradient(sx - 90, 0, sx + 90, 0);
    sheen.addColorStop(0, 'rgba(255, 240, 200, 0)');
    sheen.addColorStop(0.5, 'rgba(255, 240, 200, 0.35)');
    sheen.addColorStop(1, 'rgba(255, 240, 200, 0)');
    g.fillStyle = sheen;
    g.fillRect(-lw / 2, -bandH / 2, lw, bandH);
    g.restore();
    // その子の一枚絵（左の斜めの窓）。組み合わせ技は、二人目を右の窓に
    const img = this.portraits.get(b.raceId);
    const img2 = b.raceId2 ? this.portraits.get(b.raceId2) : null;
    if (img) this.drawPortraitWindow(g, img, 70 - slide * 0.6, cy, bandH, a, gold);
    if (img2) this.drawPortraitWindow(g, img2, lw - 70 - 230 - 40 + slide * 0.6, cy, bandH, a, gold);
    // 「最上位技」の印と、技名
    const tx = lw / 2 + (img && !img2 ? 110 : 0) + slide;
    g.globalAlpha = a;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 15px ${this.fontFamily}`;
    const tag = b.tag ?? '♛ 最 上 位 技 ♛';   // 必殺技は「必殺技」の印
    const tw = g.measureText(tag).width + 28;
    g.fillStyle = gold;
    g.beginPath();
    g.roundRect(tx - tw / 2, cy - bandH / 2 - 14, tw, 26, 13);
    g.fill();
    g.fillStyle = '#3a0020';
    g.fillText(tag, tx, cy - bandH / 2 - 1);
    const pop = 1 + 0.25 * Math.max(0, 1 - t / 0.25);
    g.save();
    g.translate(tx, cy + 8);
    g.scale(pop, pop);
    g.font = `900 42px ${this.fontFamily}`;
    let size = 42;
    while (size > 24 && g.measureText(b.title).width > lw * 0.62) {
      size -= 2;
      g.font = `900 ${size}px ${this.fontFamily}`;
    }
    g.lineJoin = 'round';
    g.lineWidth = 9;
    g.strokeStyle = '#2a0016';
    g.strokeText(b.title, 0, 0);
    g.lineWidth = 3;
    g.strokeStyle = gold;
    g.strokeText(b.title, 0, 0);
    const tg = g.createLinearGradient(0, -size / 2, 0, size / 2);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(0.5, '#ffe3f2');
    tg.addColorStop(1, main);
    g.fillStyle = tg;
    g.shadowColor = main;
    g.shadowBlur = 18;
    g.fillText(b.title, 0, 0);
    g.restore();
    if (b.sub) {
      g.font = `bold 14px ${this.fontFamily}`;
      g.fillStyle = '#ffd6ec';
      g.fillText(`― ${b.sub} ―`, tx, cy + bandH / 2 - 14);
    }
    // 舞い上がる光の粒
    for (let i = 0; i < 26; i++) {
      const ph = (t * 0.6 + i * 0.137) % 1;
      const x = ((i * 97) % lw);
      const y = cy + bandH / 2 + 40 - ph * 180;
      g.globalAlpha = a * (1 - ph) * 0.9;
      g.fillStyle = i % 3 === 0 ? gold : i % 3 === 1 ? main : '#ffffff';
      g.beginPath();
      g.arc(x, y, 1.5 + (i % 4), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // 技名の帯。HUD の描画の並びに置く
  drawBanner(g) {
    this.bannerBottom = 0;   // 帯の下の端（出ていなければ 0）。ほかの札（ui/heroWebNotice.js）が、帯に重ならないように見る
    const b = this.banner;
    if (!b) return;
    if (b.ultimate) {
      this.drawUltimate(g, b);
      return;
    }
    const c = this.cfg.banner;
    const alpha = bannerAlpha(b.age, b.holdSec, c.fadeInSec, c.fadeOutSec);
    if (alpha <= 0.003) return;
    const { logicalWidth: lw } = this.render;
    const color = b.color ?? ATTRS[b.attr]?.color ?? '#ffffff';

    g.save();
    g.globalAlpha = alpha;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${c.fontPx}px ${this.fontFamily}`;
    let w = Math.max(c.minWidthPx, g.measureText(b.title).width + 96);
    // 2026-12-31：説明が帯より長いと、はみ出していた。帯をのばし、画面の 9 割を超えるなら 2 行に折る
    g.font = `${c.subPx}px ${this.fontFamily}`;
    const subs = b.sub ? wrapText(g, b.sub, lw * 0.9 - 48).slice(0, 2) : [];
    for (const s of subs) w = Math.max(w, g.measureText(s).width + 48);
    g.font = `bold ${c.fontPx}px ${this.fontFamily}`;
    const h = c.fontPx + (subs.length ? subs.length * c.subPx + (subs.length - 1) * 5 + 26 : 22);
    const x = Math.round(lw / 2 - w / 2 + bannerSlide(b.age, c.fadeInSec, c.slidePx));
    const y = c.y;
    const cx = x + w / 2;
    this.bannerBottom = y + h;

    g.fillStyle = 'rgba(20, 14, 32, 0.82)';
    g.fillRect(x, y, w, h);
    g.fillStyle = color;
    g.fillRect(x, y, 6, h);
    g.fillRect(x + w - 6, y, 6, h);

    if (subs.length) {
      g.font = `${b.tip ? 'bold ' : ''}${c.subPx}px ${this.fontFamily}`;
      g.fillStyle = b.tip ? '#ffe9a8' : '#d8cfe8';   // tip：床の予告の、よけ方（2026-12-31）
      subs.forEach((s, i) => g.fillText(s, cx, y + 8 + c.subPx / 2 + i * (c.subPx + 5)));
    }
    g.font = `bold ${c.fontPx}px ${this.fontFamily}`;
    g.lineJoin = 'round';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    g.fillStyle = '#ffffff';
    const titleY = y + h - 10 - c.fontPx / 2;
    g.strokeText(b.title, cx, titleY);
    g.fillText(b.title, cx, titleY);
    g.restore();
  }

  /** 技の最中の台詞：画面の下に、その子の名前と台詞（主人公にかからない高さ。長い台詞は 2 行） */
  drawSubtitle(g) {
    const t = this.sub;
    if (!t) return;
    const fin = 0.15;
    const a = t.age < fin ? t.age / fin : t.age > t.holdSec ? Math.max(0, 1 - (t.age - t.holdSec) / 0.35) : 1;
    if (a <= 0.003) return;
    const { logicalWidth: lw, logicalHeight: lh } = this.render;
    const font = (px, bold = true) => `${bold ? 'bold ' : ''}${px}px ${this.fontFamily}`;
    const strong = isStrongText(t.line);   // 絶頂にかかわる言葉は、大きめに（2026-12-16）
    const LPX = strong ? 27 : 22;
    const say = () => `bold ${LPX}px ${FONT.speech}`;   // 女の子の言葉は、丸ゴシック
    g.save();
    g.globalAlpha = a;
    g.font = say();
    // 折り返し（全角で 30 字ほど）
    const maxW = 820;
    const shown = wrapText(g, `「${t.line}」`, maxW).slice(0, 2);
    const w = Math.min(maxW + 80, Math.max(420, Math.max(...shown.map((l) => g.measureText(l).width)) + 80));
    const h = 34 + shown.length * (LPX + 8);
    const x = Math.max(SUB_LEFT, Math.round(lw / 2 - w / 2));   // 長い台詞は、右へ寄せる（左下のウェブの丸と、その数にかからない。2026-12-31）
    const y = Math.round(lh - h - 18 + (t.age < fin ? (1 - t.age / fin) * 8 : 0));
    const [r, gg, b] = hexRgb(t.color.length === 7 ? t.color : '#ff8fc0');
    const bg = g.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, 'rgba(26, 8, 30, 0.86)');
    bg.addColorStop(1, 'rgba(12, 4, 16, 0.9)');
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(x, y, w, h, 14);   // 2026-12-31：前は、角の丸い枠と四角い枠を二重に引いていた
    g.fill();
    g.strokeStyle = `rgba(${r}, ${gg}, ${b}, 0.85)`;
    g.lineWidth = 2;
    g.stroke();
    // 名前の札（左上）とハート
    g.font = font(15);
    const nw = g.measureText(t.name).width + 34;
    g.fillStyle = `rgba(${r}, ${gg}, ${b}, 0.95)`;
    g.beginPath();
    g.roundRect(x + 18, y - 12, nw, 24, 12);
    g.fill();
    g.fillStyle = '#1a0614';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(`♥ ${t.name}`, x + 28, y);
    // 台詞
    g.font = say();
    g.textAlign = 'center';
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(20, 0, 14, 0.9)';
    shown.forEach((l, i) => {
      const ly = y + 30 + i * (LPX + 8);
      g.strokeText(l, x + w / 2, ly);
      g.fillStyle = strong ? '#ffc4e6' : '#ffeef7';
      g.fillText(l, x + w / 2, ly);
    });
    g.restore();
  }
}
