// File: src/ui/fx/fire.js
// 戦闘の演出（ui/battleFx.js）：種類ごとの、出し方の表
import { rand, pick } from '../../core/util.js';
import { STYLE_COLORS, STYLE_ICON, lvFont } from './numbers.js';
import { makeParticles } from './ease.js';
import { expPopupStyle, expPopupText } from '../expPopupStyle.js';
import { SWALLOW } from '../swallowFx.js';
import { isOnomaText, isStrongText, FONT } from '../fonts.js';
import { PACE, CROWD } from './crowd.js';
import { BUBBLE_CPS } from './words.js';
import { bladeItems } from './blade.js';
import { webDrainItems, levelRadius, WEB_DRAIN } from './webDrain.js';

// ハートの弾ける絵（2026-12-12。public/assets/fx/heart_burst_01〜04.png。依頼文：docs/fx/mark-prompts.md）。無ければ、粒のハートで代わりに
let heartBurstImages = [];
export async function loadHeartBurstImages() {
  const load = (url) => new Promise((resolve) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = () => resolve(null); im.src = url; });
  heartBurstImages = (await Promise.all(Array.from({ length: 8 }, (_, i) => load(`assets/fx/heart_burst_${String(i + 1).padStart(2, '0')}.png`)))).filter(Boolean);
}

/** 演出の種類ごとの、出し方（this は BattleFx）。e は combat などが fx イベントで渡す中身 */
export const FIRES = {
  damage(e) {
    // 2026-12-04：たくさん吸われて数字が重なると読めないので、近くにまだ残っている数字があれば、空いている場所へばらす（2026-12-22：damageSlot）
    const hit = this.limitLabel && typeof e.text === 'string' && /^我慢\s*-(\d+(?:\.\d+)?)$/.exec(e.text);
    const it = {
      kind: 'damage', x: e.x, y: e.y, x0: e.x, y0: e.y, dx: rand(-8, 8), text: hit ? this.limitLabel(Number(hit[1])) : e.text,
      color: hit ? '#ff95ce' : STYLE_COLORS[e.style] ?? e.color ?? '#ffffff',
      icon: e.icon ?? STYLE_ICON[e.style] ?? null, attr: e.attr ?? null, big: Boolean(e.big),   // 失った能力のアイコン（2026-11-30）
      font: `bold ${e.big ? 30 : 24}px ${this.fontFamily}`, age: 0, life: e.slow ? 1.7 : e.icon || STYLE_ICON[e.style] === 'maxMp' || e.style === 'guard' || e.style === 'resist' ? 1.4 : 0.95   // slow：ゆっくり押し当てる子の、じわっと残る数字
    };
    const [ox, oy] = this.damageSlot(it);
    it.x += ox;
    it.y += oy;
    this.push(it);
  },

  slash(e) {
    const len = Math.hypot(e.dx, e.dy) || 1;
    this.push({
      kind: 'slash', cx: e.x - (e.dx / len) * 30, cy: e.y - (e.dy / len) * 30,
      r: 58, base: Math.atan2(e.dy, e.dx), age: 0, life: 0.24
    });
  },

  /** 主人公の刃（2026-12-31。ui/fx/blade.js）。e.from 主人公・e.x, y 当たる所 */
  blade(e) {
    for (const it of bladeItems(e, this)) this.push(it);
  },

  impact(e) {
    this.push({
      kind: 'impact', x: e.x, y: e.y, size: e.size ?? 34, color: e.color ?? '#fff0b8',
      rot: rand(0, 1), age: 0, life: e.life ?? 0.22
    });
  },

  sparks(e) {
    this.push({
      kind: 'particles', hit: true, x: e.x, y: e.y, gravity: 380, alpha: 1, age: 0, life: 0.38,
      parts: makeParticles(e.count ?? 8, 90, 240, 2, 4, [e.color ?? '#fff0b8', '#ffffff'])
    });
  },

  poof(e) {
    this.push({
      kind: 'particles', x: e.x, y: e.y, gravity: -70, alpha: 0.8, age: 0, life: 0.75,
      parts: makeParticles(16, 50, 190, 4, 10, ['#ff9ccf', '#ff5fa8', '#ffffff'])
    });
  },

  sparkle(e) {
    this.push({
      kind: 'particles', x: e.x, y: e.y, gravity: -20, alpha: 0.9, age: 0, life: 0.95,
      parts: makeParticles(12, 20, 70, 2, 4, [e.color ?? '#ffb3d9', '#ffffff', '#ff7ac0'], -Math.PI / 2, Math.PI)
    });
  },

  /** 勇者のウェブを吸われた（2026-12-31。battle/combatWebDrain.js → ui/fx/webDrain.js）：奪う子は豪華に、主人公はみじめに */
  webDrain(e) {
    for (const it of webDrainItems(e, this)) this.push(it);
    const land = e.taken ? 0.4 : WEB_DRAIN.land;
    const r = levelRadius(e.level);
    const { x, y } = e.to;
    const colors = [e.color, '#ffd77a', '#fff0f8'];
    this.handle({ type: 'burst', delay: land, x, y, shapes: ['petal', 'heart', 'star'], colors, count: 14 + 5 * e.level, speed: [110, 320], size: [6, 13], life: [0.9, 1.6], gravity: 90, drag: 1.7, spin: 4, glow: true });
    this.handle({ type: 'burst', delay: land + 0.3, x, y: y - r * 0.8, shape: 'petal', colors: [e.color, '#ffe3f1'], count: 6 + 3 * e.level, speed: [20, 110], size: [7, 12], life: [1.3, 2.1], gravity: 48, sway: 18 });
    this.handle({ type: 'ring', delay: land, x, y, r: r * 1.35, color: '#ffd77a', width: 5, alpha: 0.85, life: 0.7, glow: true });
    this.handle({ type: 'wash', delay: land, color: e.color, alpha: 0.14 + 0.03 * e.level, mode: 'edge', inSec: 0.14, life: 1.4 });
  },

  ring(e) {
    this.push({
      kind: 'ring', x: e.x, y: e.y, r: e.r ?? 50, color: e.color ?? '#ffc2e0',
      width: e.width ?? 4, squash: e.squash ?? 1, alpha: e.alpha ?? 0.45,
      fill: e.fill ?? false, glow: e.glow ?? false, shrink: e.shrink ?? false, r1: e.r1, age: 0, life: e.life ?? 0.32
    });
  },

  breath(e) {
    const dx = e.to.x - e.from.x;
    const dy = e.to.y - e.from.y;
    const len = Math.hypot(dx, dy) || 1;
    const puffs = Array.from({ length: 9 }, (_, i) => {
      const sp = rand(120, 190);
      return {
        d: i * 0.05, life: 0.65,
        vx: (dx / len) * sp + rand(-20, 20), vy: (dy / len) * sp + rand(-20, 20),
        r0: 8, r1: rand(26, 40)
      };
    });
    this.push({ kind: 'breath', x: e.from.x, y: e.from.y, color: e.color ?? '#ff9ccf', puffs, age: 0, life: 1.1 });
  },

  expGain(e) {
    const style = expPopupStyle(e.amount, e.ref, { lowRatio: e.low ?? 0.01, tMax: e.tMax ?? 1 });
    const got = {
      kind: 'expGain', x: e.x, y: e.y, text: expPopupText(e.amount), style,
      font: `900 ${style.size}px ${this.fontFamily}`, age: 0, life: style.life, room: e.room ?? null   // 蜜室で増えた数（2026-12-31）
    };
    const [ox, oy] = this.damageSlot(got);
    got.x += ox;
    got.y += oy;
    this.push(got);
    if (style.t > 0.55) {
      this.fireBurst({
        x: e.x, y: e.y, shapes: ['heart', 'heartLine'], colors: [style.color, '#e6d6ff', '#ff4fa3'],
        count: Math.round(6 + 14 * style.t), speed: [80, 200], size: [5, 10], life: 0.9, gravity: -60, glow: true
      });
    }
  },

  burst(e) {
    this.fireBurst(e);
  },

  swirl(e) {
    this.fireSwirl(e);
  },

  flow(e) {
    this.fireFlow(e);
  },

  cloud(e) {
    this.fireCloud(e);
  },

  glyph(e) {
    this.push({
      kind: 'glyph', x: e.x, y: e.y, r: e.r ?? 60, color: e.color ?? '#ff7ac0', sub: e.sub ?? e.color ?? '#ffd6ec',
      style: e.style ?? 'heart', mark: e.mark ?? 'heart', squash: e.squash ?? 0.42, spin: e.spin ?? 1.2,
      alpha: (e.alpha ?? 0.85) * (this.reduced ? 0.6 : 1), age: 0, life: e.life ?? 1.4
    });
  },

  telegraph(e) {
    this.push({
      kind: 'telegraph', from: e.from, to: e.to, color: e.color ?? '#ff7ac0', width: e.width ?? 10,
      alpha: e.alpha ?? 0.8, age: 0, life: e.life ?? 1.0
    });
  },

  // 光の柱・糸（2026-12-29。battle/indirectFx.js）
  shaft(e) {
    const to = e.up ? { x: e.from.x, y: e.from.y - e.up } : e.to;   // up：足もとから真上へ、その高さ（ドット絵の点）／to：二つの点を結ぶ糸
    this.push({ kind: 'shaft', from: e.from, to, up: e.up ?? 0, color: e.color ?? '#ff7ac0', width: e.width ?? 12, alpha: (e.alpha ?? 0.8) * (this.reduced ? 0.7 : 1), fade: e.fade ?? 'end', age: 0, life: e.life ?? 0.9 });
  },

  beam(e) {
    this.push({
      kind: 'beam', from: e.from, to: e.to, color: e.color ?? '#ff3d7a', width: e.width ?? 14, alpha: e.alpha ?? 1,
      age: 0, life: e.life ?? 1.0
    });
  },

  // 女の子の蜜室（2026-12-30。battle/domainStageFx.js・ui/domain/stages.js）：見せ場（床に描く分と、立つ分）・構え・奪い合い
  domainStage(e) {
    const it = { x: e.x, y: e.y, z: e.z, r: e.r ?? 4, stage: e.stage, back: Boolean(e.back), shift: e.shift ?? null, from: e.from ?? null, age: 0, life: e.life ?? 2 };
    this.push({ ...it, kind: 'domainFloor' });
    this.push({ ...it, kind: 'domainStage' });
  },
  domainCast(e) { this.push({ kind: 'domainCast', x: e.x, y: e.y, z: e.z, stage: e.stage, age: 0, life: e.life ?? 1 }); },
  domainClash(e) { this.push({ kind: 'domainClash', from: e.from, to: e.to, color: e.color, sub: e.sub, z: e.z, stage: e.stage, other: e.other, age: 0, life: e.life ?? 1.3 }); },

  // 鎖・リード・操り糸・鞭（2026-12-17。battle/combatSkillOwn.js）。beats：拍の時刻（出てからの秒）
  tether(e) {
    this.push({
      kind: 'tether', from: e.from, to: e.to, color: e.color ?? '#ff7ac0', style: e.style ?? 'chain', beats: e.beats ?? [],
      age: 0, life: e.life ?? 1.6
    });
  },

  // 冒険者を丸呑みにする触手（2026-12-17。battle/combatNpcAbsorb.js）。x・y：足もと・h：背の高さ・color：その子の色
  swallow(e) {
    this.push({ kind: 'swallow', x: e.x, y: e.y, h: e.h ?? 100, color: e.color ?? '#ff6fb8', age: -(e.delay ?? 0), life: SWALLOW.life });
  },

  tileMark(e) {
    this.push({
      kind: 'tileMark', x: e.x, y: e.y, size: e.size ?? this.B.tile.size, color: e.color ?? '#ff7ac0',
      alpha: e.alpha ?? 0.8, age: 0, life: e.life ?? 1.0
    });
  },

  callout(e) {
    // 2026-12-02：出すぎない。同じ文字はまとめ、重なるなら上へずらし、多すぎるときは古いものから早く消す
    //   2026-12-16：オノマトペらしい言葉は桃色のオノマトペの書体・絶頂にかかわる強い言葉は太い書体で大きく
    const onoma = e.onoma ?? isOnomaText(e.text);
    const strong = !onoma && (e.strong ?? ((e.size ?? 30) >= 20 && isStrongText(e.text)));   // 2026-12-22：20px より小さい説明の札は、太い書体にしない（白いふちで、つぶれて読めなかった）
    const size = Math.round((e.size ?? 30) * (strong ? 1.22 : onoma ? 1.1 : 1));
    const live = this.items.filter((it) => it.kind === 'callout' && it.age < it.life * 0.8);
    if (live.some((it) => it.text === e.text && it.age < it.life * 0.6)) return;
    if (this.calloutWait.some((w) => w.e.text === e.text)) return;
    // 2026-12-07：同じあたりが混んでいれば、順番を待つ（PACE）
    if (e.pace !== false && !e.paced && (this.calloutCrowd(e) >= PACE.max || this.calloutWait.some((w) => this.near(w.e, e)))) {
      this.calloutWait.push({ e, wait: 0 });
      return;
    }
    const w = String(e.text ?? '').length * size * 0.95;
    let y = e.y;
    for (let guard = 0; guard < 5; guard++) {
      const hit = live.find((it) => Math.abs(it.x - e.x) < (w + it.w) / 2 && Math.abs((it.y - it.rise * Math.min(1, it.age / Math.max(0.01, it.life))) - y) < (size + it.size) * 0.6);
      if (!hit) break;
      y = hit.y - hit.rise * Math.min(1, hit.age / Math.max(0.01, hit.life)) - (size + hit.size) * 0.62;
    }
    const MAXC = CROWD.callouts;
    if (live.length >= MAXC) live.sort((a, b) => b.age - a.age).slice(0, live.length - MAXC + 1).forEach((it) => { it.life = Math.min(it.life, it.age + 0.3); });
    this.push({
      kind: 'callout', x: e.x, y, text: e.text, color: e.color ?? '#ff7ac0', w, size, onoma,
      font: strong ? `${size}px ${FONT.strong}` : `bold ${size}px ${this.fontFamily}`, rise: e.rise ?? 34, wobble: e.wobble ?? 0.05,
      age: 0, life: e.life ?? 1.1
    });
  },

  breathFog(e) {
    // 吐息の曇り（2026-11-30）：画面のふちが、甘い息で曇る。重なると濃く・長く
    if (this.reduced) return;
    const old = this.screen.find((it) => it.kind === 'fog');
    const k = Math.min(1, (old?.k ?? 0) * (old ? Math.max(0, 1 - old.age / old.life) : 0) + (e.k ?? 0.6));
    if (old) this.screen.splice(this.screen.indexOf(old), 1);
    this.screen.push({ kind: 'fog', k, seed: Math.floor(Math.random() * 100000), age: 0, life: 2.6 + 1.6 * k });
  },

  onoma(e) {
    // オノマトペ（2026-12-16）：同じ言葉が近くに出ていれば出さない。多すぎれば古いものから
    const live = this.items.filter((it) => it.kind === 'onoma');
    if (live.some((it) => it.text === e.text && it.age < 0.3 && Math.abs(it.x - e.x) < 50)) return;
    if (live.length >= 6) live.sort((a, b) => b.age - a.age)[0].life = 0;
    this.push({ kind: 'onoma', x: e.x, y: e.y, text: e.text, size: e.size ?? 22, strong: e.strong ?? null, rot: e.rot ?? (Math.random() - 0.5) * 0.26, rise: e.rise ?? 18, age: -(e.delay ?? 0), life: e.life ?? 0.95 });
  },

  bubble(e) {
    // ほかの吹き出しと重なるなら、重ならなくなるまで上へ（幅は文字数からの目安）
    const strongB = isStrongText(e.text);   // 絶頂にかかわる言葉は、大きめに（2026-12-16）
    const size = Math.round((e.size ?? 17) * (strongB ? 1.3 : 1));
    const w = Math.min((e.maxW ?? 360) * (strongB ? 1.2 : 1), String(e.text ?? '').length * size) + 26;
    // 2026-12-02：同じ子（ほぼ同じ場所）の前の吹き出しは、すぐ消す。多すぎるときは古いものから
    const liveB = this.items.filter((it) => it.kind === 'bubble' && it.age < it.life * 0.85);
    if (liveB.some((it) => it.text === e.text && it.age < it.life * 0.6)) return;   // 同じ台詞が、まだ出ている（2026-12-04）
    for (const it of liveB) if (Math.abs(it.x - e.x) < 12 && Math.abs(it.y0 - e.y) < 12) it.life = Math.min(it.life, it.age + 0.15);
    const keepB = liveB.filter((it) => it.life > it.age + 0.2);
    if (keepB.length >= CROWD.bubbles) keepB.sort((a, b) => b.age - a.age).slice(0, keepB.length - CROWD.bubbles + 1).forEach((it) => { it.life = Math.min(it.life, it.age + 0.25); });
    // 2026-12-06：ほかの吹き出しと重なっても、上へずらさない（キャラが多いと、上へ行き過ぎて、だれの台詞か分からなかった）。少し透かして、その子の頭の上に
    const y = e.y;
    this.push({
      kind: 'bubble', x: e.x, y, y0: e.y, text: e.text, color: strongB ? '#ff3f9e' : e.color ?? '#ff7ac0', w, px: size, strong: strongB,
      font: `bold ${size}px ${FONT.speech}`, maxW: (e.maxW ?? 360) * (strongB ? 1.2 : 1), age: 0, life: e.life ?? Math.max(2.2, String(e.text ?? '').length / BUBBLE_CPS + 2.4)   // 文字送りのぶん、長く残す（2026-11-30）
    });
  },

  wash(e) {
    if (this.reduced && e.mode === 'full') return;
    this.washes.push({
      color: e.color ?? '#ff78b4', alpha: (e.alpha ?? 0.2) * (this.reduced ? 0.5 : 1),
      mode: e.mode ?? 'edge', inSec: e.inSec ?? 0.15, age: 0, life: e.life ?? 0.9
    });
  },

  speedLines(e) {
    if (this.reduced) return;
    this.screen.push({
      kind: 'speedLines', color: e.color ?? '#ffffff', count: e.count ?? 46, alpha: e.alpha ?? 0.55,
      x: e.x, y: e.y, seed: Math.floor(Math.random() * 100000), age: 0, life: e.life ?? 0.45
    });
  },

  flash(e) {
    if (this.reduced) return;
    this.screen.push({ kind: 'flash', color: e.color ?? '#ffffff', alpha: Math.min(this.cfg.flashMaxAlpha ?? 1, e.alpha ?? 0.35), age: 0, life: e.life ?? 0.25 });   // 目に負担がないよう、強さに上限
  },

  hearts(e) {
    if (this.reduced) return;
    const s = this.toScreen(e.x, e.y);
    this.hearts.burst({ x: s.x, y: s.y, count: e.count ?? 8, size: e.size ?? 1, color: e.color });
  },

  bindHeartWave(e) {
    if (this.reduced) return;
    const s = this.toScreen(e.x, e.y);
    this.hearts.bindHeartWave({ x: s.x, y: s.y, color: e.color });
  },

  stream(e) {
    if (this.reduced) return;
    this.hearts.stream({
      from: this.toScreen(e.from.x, e.from.y),
      to: this.toScreen(e.to.x, e.to.y),
      count: e.count ?? 12, size: e.size ?? 0.55, durSec: e.durSec ?? 0.5, arcPx: e.arcPx ?? 60
    });
  },

  heartProjectile(e) {
    if (this.reduced) return;
    this.hearts.projectile({
      from: this.toScreen(e.from.x, e.from.y),
      to: this.toScreen(e.to.x, e.to.y),
      durSec: e.durSec ?? 0.8,
      arcPx: e.arcPx ?? 80,
      size: e.size ?? 1
    });
  },

  // 弾けるハート（絵）。x, y：ワールド座標・size：大きさ（px）
  heartBurst(e) {
    if (this.reduced) return;
    const im = heartBurstImages.length ? pick(heartBurstImages) : null;
    if (im) this.push({ kind: 'heartBurst', x: e.x, y: e.y, size: e.size ?? 180, image: im, rot: rand(-0.25, 0.25), alpha: e.alpha ?? 0.95, age: 0, life: e.life ?? 0.9 });
    else this.fireBurst({ x: e.x, y: e.y, shapes: ['heart', 'heartLine'], colors: ['#ff4fa3', '#ffd6ec', '#ff9fd0'], count: 18, speed: [80, 220], size: [5, 11], life: 0.9, gravity: -40, glow: true });
  },

  // レベルを吸われる：from（主人公の頭）→ to（その子の部位）。levels：吸われた Lv の数字の列
  levelSuck(e) {
    const levels = (e.levels ?? []).slice(0, 8);
    const tokens = (levels.length ? levels : [null]).map((lv, i) => ({
      text: lv == null ? (e.label ?? 'EXP') : `Lv ${lv}`, gold: lv != null, delay: i * (e.gap ?? 0.13), ox: rand(-18, 18), phase: rand(0, Math.PI * 2)
    }));
    const liftSec = e.liftSec ?? 0.28;
    const flySec = e.flySec ?? 0.55;
    this.push({
      kind: 'levelSuck', from: e.from, to: e.to, tokens, color: e.color ?? '#ff4fa3', arc: e.arc ?? 46, liftSec, flySec,
      font: `900 ${lvFont(levels.length)}px ${this.fontFamily}`, age: 0, life: liftSec + flySec + (tokens.length - 1) * (e.gap ?? 0.13) + 0.05
    });
  },

  kiss(e) {
    if (this.getSettings().kissMarks !== false) {
      this.kissMarks.stamp({
        target: 'screen'
      });
    }
  },

  tint(e) {
    if (!this.reduced && this.sinceTint >= this.cfg.tintMinSec) {
      this.tint = { age: 0 };
      this.sinceTint = 0;
    }
  },

  shake(e) {
    if (!this.reduced && this.getSettings().screenShake !== false) {
      const amp = this.cfg.shake.px * Math.min(this.cfg.shake.maxPower ?? Infinity, e.power ?? 1);   // 目に負担がないよう、強さに上限
      // 揺れの最中に弱い揺れが来ても、強い方を残す
      if (!this.shake || amp >= this.shake.amp * (1 - this.shake.age / this.cfg.shake.sec)) {
        this.shake = { age: 0, amp };
      }
    }
  }
};
