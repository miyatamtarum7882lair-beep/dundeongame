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
import { tentacleArt, tintedPortal, featherTop } from './tentacleArt.js';
import { TENTACLES, tentacleLook } from '../data/tentacles.js';
import { ONOMA_TENTACLE, ONOMA_TENTACLE_BIG } from '../data/onomatopoeia.js';
import { drawOnoma } from './onoma.js';
import { pick, clamp01 } from '../core/util.js';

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
// 1 回の搾りの形（2026-12-20。参考motion を測った形）：押しこむ（0〜0.4）→ 押しこんだまま止まる（〜0.6。ここで噴き出す）→ ゆるめる
const pulseWave = (q) => (q < 0.4 ? ease(q / 0.4) : q < 0.6 ? 1 : 1 - ease((q - 0.6) / 0.4));
// いまの押しこみ 0〜1。搾り終えたあと（HOLD）は、押さない。lag：何拍ぶん遅らせるか（右側は、左より 12% おくれる。参考motion：右は 1〜2 割おくれる）
const LAG = 0.12;
function pressOf(j, lag = 0) {
  const t = j.t - lag * PULSE;
  if (j.phase !== 'squeeze' || t < OUT || t >= OUT + j.pulses * PULSE) return 0;
  return pulseWave(((t - OUT) % PULSE) / PULSE);
}
const tierOf = (id) => TIERS[id] ?? TIERS.mid;
const TIER_RANK = { small: 0, mid: 1, big: 2 };
const modeFor = (part) => (STOMP_PARTS.has(part) && Math.random() < STOMP_CHANCE ? 'stomp' : 'pinch');

// 2026-12-13：ゆっくりに（前は 1.5 秒ほどで終わって、何をされたのか分からなかった）
const OUT = 0.7;      // 取り出す
const PULSE = 0.85;   // 1 回搾る
const BACK = 0.75;    // 戻す
const HOLD = 0.5;     // 搾り終えたあと、減った値を見せて止まる
const SINGLE_PULSES = 3;   // 1 つの能力でも、3 回に分けて搾る（ぎゅっ → ぴゅっ → どぴゅっ）
/** ぴゅっぴゅの表示（噴き出す筋・しぶき・はじける輪と、ぴゅっ系の擬音）は出さない（2026-12-23：ユーザーの希望）。搾る部位の絵・ゲージの減り・減った量（−数）だけ出す */
const SPURT_FX = false;
const MAX_PULSES = 6;
const SCALE = 2.3;    // 取り出したゲージの大きさ
// 取り出したゲージを置くところ。2026-12-15：画面の右（能力の欄の下。主人公より右）
const STAGE = { x: 960, y: 520 };

const SE = {
  bust: ['pressBounce', 'climaxDrainMilk'], hip: ['muchiPress', 'thighSquish'], mouth: ['statVacuum', 'statVacuumGulp'],
  foot: ['footPress', 'expSquish'], hand: ['expSquish', 'climaxDrainMilk'], tail: ['tentacleGupo', 'statVacuumGulp']
};
// しっぽの色（先の形ごと）：[しっぽ, ふち, 先]
//   2026-12-17：しっぽ（触手）の見た目は data/tentacles.js（10 種）
const TAIL_LOOK = TENTACLES;
const TAIL_SUCK = 0.9;   // 吸った中身（こぶ）が、しっぽを伝って根もとへ届くまで（秒。2026-12-15：見えるように、ゆっくり）
/** ひと吸い：こぶ（age）と、こぶといっしょに上っていくオノマトペ（w。ぐぽっ・くぽぽっ。2026-12-17） */
function tentSuck(big = false) {
  return { age: 0, w: pick(big ? ONOMA_TENTACLE_BIG : ONOMA_TENTACLE), big };
}
/** 1 本ごとの個体差（2026-12-17）：太さ・くねる速さと始まり・先端の大きさ */
export function tentacleVariant(rnd = Math.random) {
  return { thick: 0.85 + 0.3 * rnd(), sway: 0.8 + 0.45 * rnd(), ph: rnd() * 6, tipK: 0.9 + 0.2 * rnd() };
}
// 触手の画像（2026-12-17。public/assets/fx/tentacle_<型>_body・_tip・_tip_suck.png。依頼文：docs/fx/tentacle-prompts.md）。
//   3 枚そろった型は画像で描く（胴の帯を曲線に沿って並べ、先端の画像をつなぐ）。そろわない型・読みこみ中は、コードの絵（読みこみは ui/tentacleArt.js）
const TIP_SRC = { cx: 256, y0: 150, mouth: 691, cut: 212, feather: 36 };   // 先端の画像（512×768）：大きさの基準の上の端・口の中心・切り出す上の端（継ぎ目の段より下）・ぼかす幅
const NECK_SRC = { devil: 140, maw: 200 };           // 先端の画像の首の幅（ほかは 180）
const CORE_SRC = { devil: 0.55, maw: 0.78 };         // 胴の画像の、触手の太さ（画像の高さに対する割合。ほかは 0.7）
/** 触手の根もとの魔法陣（その子の色。触手は、ここから出てくる。2026-12-17） */
function drawTentaclePortal(g, P, color, base, k) {
  const a = P.at(0);
  const b = P.at(0.04);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const rx = base * 1.9;
  const ry = base * 0.75;
  g.save();
  g.translate(a.x, a.y);
  g.rotate(ang + Math.PI / 2);
  g.globalAlpha = Math.min(1, k * 1.5);
  const pim = tintedPortal(color);
  if (pim) {
    const w = rx * 2.5;
    const h = w * (pim.height / pim.width);
    g.drawImage(pim, -w / 2, -h / 2, w, h);
    g.restore();
    return;
  }
  const gr = g.createRadialGradient(0, 0, 1, 0, 0, rx);
  gr.addColorStop(0, '#12000c');
  gr.addColorStop(0.55, '#3a0630');
  gr.addColorStop(1, color);
  g.fillStyle = gr;
  g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,214,236,0.9)';
  g.lineWidth = 2;
  g.beginPath(); g.ellipse(0, 0, rx + 3, ry + 2, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffd6ec';
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * Math.PI * 2;
    g.save(); g.translate(Math.cos(t) * (rx + 3), Math.sin(t) * (ry + 2)); g.scale(0.5, 0.5); drawHeart(g, 0, 0, 9); g.restore();
  }
  g.restore();
}

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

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
      if (j.part === 'tail') j.sucks.push(tentSuck(last));
      if (SPURT_FX || j.done === 1) this.texts.push({ x: last ? STAGE.x - 90 : STAGE.x + 150, y: last ? G.top - 120 : G.top + 30 + 34 * (j.done % 3), text: last ? 'まとめて、どっぴゅん♡' : j.done === 1 ? 'ぎゅうっ……♡' : 'ぴゅっ、ぴゅるっ♡', color: last ? '#ffffff' : '#ffd6ec', life: last ? 1.6 : 1.0, max: last ? 1.6 : 1.0, size: last ? 30 : 20 });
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
      const last = j.done >= j.pulses;
      j.sucks.push(tentSuck(last));
      if (!j.quietText) this.texts.push({ x: g.cx + 44, y: g.top + 10 + 24 * (this.texts.length % 3), text: `${pick(last ? ONOMA_TENTACLE_BIG : ONOMA_TENTACLE)}${minus}`, color: '#ffd6ec', life: 1.4, max: 1.4, size: last ? 22 : 18 });
      // 2026-12-17：よだれ・しぶきは出さない（ドロドロさせない）。吸着口がすぼまって、最後は、ごくっと飲みこむ
      if (last) this.playSE('spillGulp');
      return;
    }
    // 踏みつけ：先がつぶれて、足（お尻）の下から、左右へ噴き出す
    if (j.mode === 'stomp') {
      const col = j.kind === 'atk' ? '#ffd36b' : '#9ff0e0';
      const last = j.done >= j.pulses;
      const k = (last ? 1.5 : 1) * (j.sz ?? 1);
      const ty = tip.y + g.h * CRUSH;
      if (SPURT_FX) {
        for (let i = 0; i < Math.round(22 * k); i++) {
          const side = i % 2 ? 1 : -1;
          const a = side * (Math.PI / 2 - 0.15 - Math.random() * 0.55);   // 0 = 真上。横向きで、少し上へ
          const sp = (260 + Math.random() * 240) * (last ? 1.2 : 1);
          this.drops.push({ x: tip.x + side * 6, y: ty, vx: Math.sin(a) * sp, vy: -Math.cos(a) * sp, g: 900, life: 0.7 + Math.random() * 0.25, r: 2.5 + Math.random() * 3 * k, color: i % 4 === 0 ? '#ffffff' : i % 5 === 1 ? '#ff9fd0' : col, heart: i % 7 === 0, streak: true });
        }
        for (const side of [-1, 1]) this.jets.push({ x: tip.x + side * 8, y: ty, ang: side * (1.15 + Math.random() * 0.2), age: 0, life: 0.36, h: (90 + Math.random() * 40) * k, bend: 0, w: 5 * k, color: '#ffffff', img: last ? 4 : 2 + (Math.random() < 0.5 ? 1 : 0) });
        this.splats.push({ x: tip.x, y: ty, age: 0, life: 0.45, r: 34 * k, color: col });
      }
      const stText = SPURT_FX ? `${last && j.pulses > 1 ? `ぐりぐりっ、${T.last}` : Math.random() < 0.5 ? 'ぎゅむっ♡' : 'ぴゅるっ♡'}${minus}` : (amt ? `−${amt}` : '');
      if (!j.quietText && stText) this.texts.push({ x: g.cx + 50, y: g.top + 20 + 24 * (this.texts.length % 3), text: stText, color: last ? '#ffffff' : '#ffd6ec', life: 1.4, max: 1.4, size: (last ? 22 : 19) * (j.sz > 1 && last ? 1.2 : 1) });
      if (last) this.tierFinale(j, g, tip.x, ty);
      return;
    }
    // ぴゅっ：ゲージの上から噴き出す（口は、くちびるへ吸い上げられる）
    const up = j.part === 'mouth';
    const col = j.kind === 'atk' ? '#ffd36b' : '#9ff0e0';
    const last = j.done >= j.pulses;   // 最後の 1 回：どぴゅっ（いちばん多く・高く）
    const k = (last ? 1.5 : 1) * (j.sz ?? 1);
    if (SPURT_FX) {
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
    }
    const puText = SPURT_FX ? `${last && j.pulses > 1 ? T.last : Math.random() < 0.5 ? 'ぴゅっ♡' : 'ぴゅるっ♡'}${minus}` : (amt ? `−${amt}` : '');
    if (!j.quietText && puText) this.texts.push({ x: g.cx + 44, y: g.top + 10 + 24 * (this.texts.length % 3), text: puText, color: last ? '#ffffff' : '#ffd6ec', life: 1.4, max: 1.4, size: (last ? 24 : 19) * (j.sz > 1 && last ? 1.2 : 1) });
    if (last) this.tierFinale(j, g, tip.x, tip.y);
  }

  /** 最後の 1 回（大・中・小）：大は、ハートがはじけて、まわりが桃色に光る（画面は揺らさない） */
  tierFinale(j, g, x, y) {
    if (j.quietText || j.tier !== 'big') return;
    if (SPURT_FX) {
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const sp = 160 + Math.random() * 160;
        this.drops.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, g: 500, life: 0.9 + Math.random() * 0.3, r: 4 + Math.random() * 3, color: i % 3 ? '#ff7ab8' : '#ffffff', heart: true });
      }
      this.splats.push({ x, y, age: 0, life: 0.6, r: 70, color: '#ff4f9a' });
    }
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
      const press = pressOf(j);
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
      // 踏みつけ：先がつぶれる。触手（2026-12-17）：吸う拍に合わせて、ゲージの頭が吸着口へ引きのばされる
      const lift = j.part === 'tail' ? G.w * 0.55 * press : 0;
      const Gd = j.mode === 'stomp' ? crushed(G, press) : lift ? { ...G, top: G.top - lift, h: G.h + lift } : G;
      this.drawGauge(g, j, Gd, j.mode === 'stomp' ? 0 : pinch);
      if (partK > 0) this.drawPart(g, j, Gd, press, partK, 'front', G.h);
      // 名札
      if (j.phase === 'squeeze') {
        const name = j.kind === 'atk' ? '攻撃力' : `${ATTRS[j.attr]?.label ?? ''}の耐性`;
        const what = j.inject ? 'もう出ない……かわりに、弱さを注がれる' : j.part === 'tail' ? (j.tier === 'big' ? '触手で、たっぷり吸われる……！' : j.tier === 'small' ? '触手で、ちょっとだけ吸われる' : '触手で、ぐぽぐぽ吸われる') : tierOf(j.tier).what;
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
    const press = pressOf(j);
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
      const what = j.part === 'tail' ? '触手で、束ごとぐぽぐぽ吸われる' : '束ごと、搾り取られる';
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
    const o = { cx, cy, top: G.top, H, gw: G.w, press, k, color: j.color, t: j.t, pressR: pressOf(j, LAG) };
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
  /**
   * しっぽ（2026-12-15 作り直し：生々しく）：根もとが太く先が細い、つやのあるしっぽが横から伸びて、
   *   先の口でゲージの頭を咥えこむ（ぎゅっとすぼまる・ゆるむ）。吸うたびに、中身がこぶになって、しっぽの中を脈打ちながら根もとへ上っていく（透けて見える）。
   *   口の縁からは、よだれが伝って垂れ、離れぎわに糸を引く
   */
  drawTail(g, j, G, press, k) {
    drawTailSuck(g, j, { ...G, suckCol: j.kind === 'atk' ? '#ffd36b' : '#9ff0e0' }, press, k);   // 吸い上げられる中身の色（ぴゅっの色と同じ）
  }
}

/** しっぽで吸う絵（ゲージ G の頭を咥える）。j：{ tail, t, sucks, phase }。経験値の濃さの管（ui/densityGauge.js）からも使う */
export function drawTailSuck(g, j, G, press, k) {
  {
    const look = tentacleLook(j.tail);
    const { body, edge, tip: tipCol } = look;
    const V = (j.var ??= tentacleVariant());   // 1 本ごとの個体差（2026-12-17）
    const S = tailSheath(G, press);
    const base = look.base * V.thick * (G.thin ?? 1);
    const type = TAIL_LOOK[j.tail] ? j.tail : 'heart';
    const art = tentacleArt(type);
    // 画像の先端（2026-12-17）：吸着口がゲージの頭を包む大きさにして、口の中心をゲージの頭（rimY）へ。首は、根もとの側へ少し傾ける
    let IM = null;
    if (art) {
      const neck = NECK_SRC[type] ?? 180;
      let s = Math.max(base * 1.1, G.w * 1.25 + 8) / (neck * 1.08) * V.tipK;   // 吸着口の幅：ゲージの頭より、ひとまわり大きく
      const y0 = G.low && !G.from ? 240 : TIP_SRC.cut;   // 切り出す上の端（継ぎ目の段より下）。濃さの管は、首をさらに短く切って、先端を低く
      if (G.low && !G.from) s = Math.min(s, Math.min(110, (G.w * 1.6 + 16) * 1.2) / (TIP_SRC.mouth - TIP_SRC.y0));   // 濃さの管：上の HUD（堕ち度・ラベル）へ、先端が高くのびすぎないように
      const hgt = (TIP_SRC.mouth - y0 - TIP_SRC.feather) * s;   // 胴の先（attach）は、ぼかした所の下の端
      const root = G.from ?? (G.low ? { x: G.cx + 240 } : { x: G.cx + 260 });
      const sg = Math.sign(root.x - G.cx) || 1;   // 首は、根もとの側へ傾ける
      const th = (G.from ? 0.1 : G.low ? 0.6 : 0.2) * Math.min(1, k * 1.2);
      const dir = { x: -sg * Math.sin(th), y: Math.cos(th) };   // 首 → 口
      // 2026-12-17：吸着口は、吸う相手（ゲージの頭・管の口・玉）の表面の少し上に浮かせる。そのすき間を、吸い上げられる中身の流れでつなぐ（drawSuction）
      const surf = G.surf ?? G.top;
      const mouth = { x: S.cx, y: surf - (G.w * 0.85 + 12) };
      IM = { s, y0, hgt, dir, neckW: neck * s, ringW: neck * 1.08 * s, surf, mouth, attach: { x: mouth.x - dir.x * hgt, y: mouth.y - dir.y * hgt } };
    }
    const P = tailPath(G, k, press, (j.t ?? 0) * V.sway + V.ph, S, IM);
    if (k > 0.02) drawTentaclePortal(g, P, j.color ?? look.tip, base, k);   // 根もと：その子の色の魔法陣（女の子の絵からは伸ばさない）
    // 太さ：根もと → 先へ細く。やわらかく、ゆっくり脈打つ（ぜん動。2026-12-17）。吸ったこぶ（sucks）のところは膨らむ。先は、飲みこむたびに少し膨らむ
    const tt = j.t ?? 0;
    const wave = (u) => Math.sin(tt * 3.2 * V.sway - u * 9 + V.ph);
    const width = (u) => {
      let w = base * (1.2 - 0.45 * u) * (1 + 0.07 * wave(u));
      for (const q of j.sucks) {
        const at = 1 - q.age / TAIL_SUCK;
        const d = (u - at) / 0.075;
        w += base * 0.85 * Math.exp(-d * d) * Math.min(1, q.age / 0.08);
      }
      if (IM) {   // 画像の先端：首の太さへ、なだらかにつなぐ（喉・頭は、画像のほう）
        const e = clamp01((u - 0.7) / 0.3);
        return w + (IM.neckW * (1 + 0.05 * wave(u)) - w) * e * e * (3 - 2 * e);
      }
      w += base * 0.25 * press * Math.exp(-(((u - 0.94) / 0.07) ** 2));
      // 喉（2026-12-17）：先の少し手前が、やわらかくふくらむ。吸うたびに、ごきゅっと張る
      w += base * (0.3 + 0.25 * press) * Math.exp(-(((u - 0.8) / 0.07) ** 2));
      return w;
    };
    const N = art ? 110 : 44;   // 画像の胴は、細かく切って並べる（曲がる所のふちが、ぎざぎざにならないように）
    const L = [];
    const R = [];
    const mid = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const p = P.at(u);
      const q = P.at(Math.min(1, u + 0.01));
      const q0 = P.at(Math.max(0, u - 0.01));
      const dx = q.x - q0.x;
      const dy = q.y - q0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const w = width(u) / 2;
      L.push({ x: p.x + nx * w, y: p.y + ny * w });
      R.push({ x: p.x - nx * w, y: p.y - ny * w });
      mid.push({ x: p.x, y: p.y, nx, ny, w });
    }
    const outline = (pad) => {
      g.beginPath();
      L.forEach((p, i) => { const m = mid[i]; const x = p.x + m.nx * pad; const y = p.y + m.ny * pad; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      for (let i = R.length - 1; i >= 0; i--) { const m = mid[i]; g.lineTo(R[i].x - m.nx * pad, R[i].y - m.ny * pad); }
      g.closePath();
    };
    if (art) {
      g.save();
      drawBodyStrip(g, art.body.im, mid, N, CORE_SRC[type] ?? 0.7, tt * 26);
      drawSuckGlow(g, j, mid, N, width);
      const on = clamp01((k - 0.85) / 0.15);   // 届いてから
      if (on > 0) drawSuction(g, j, G, IM, press, on, tt);   // 吸い上げられる中身（吸着口の下。口の中へ消える）
      drawTipImage(g, art, P, IM, press, k);
      g.restore();
      return;
    }
    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    // 本体（2026-12-17：やわらかく）：輪郭は、うすく溶ける濃い色。硬い線・硬い照りは使わない（透ける子は、少し透かす）
    g.globalAlpha = 0.5;
    g.fillStyle = edge;
    outline(1.6);
    g.fill();
    g.globalAlpha = 1 - (look.clear ?? 0);
    g.fillStyle = body;
    outline(0);
    g.fill();
    g.globalAlpha = 1;
    // ふさふさ（狼・狐）
    if (look.fur) {
      for (let i = 3; i < N - 3; i += 3) {
        const m = mid[i];
        g.beginPath();
        g.arc(m.x + Math.sin(i * 1.7) * 4, m.y + Math.cos(i * 2.3) * 4, m.w * 1.05, 0, Math.PI * 2);
        g.fill();
      }
    }
    // 丸み：幅の広い、うすい帯を重ねて（腹側のやわらかい影・肌が透けるような桃色・背のぼんやりした光）
    const line = (off, col, lw, from = 0, to = N) => {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.beginPath();
      for (let i = from; i <= to; i++) { const m = mid[i]; const x = m.x + m.nx * m.w * off; const y = m.y + m.ny * m.w * off; if (i === from) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke();
    };
    line(-0.5, 'rgba(0,0,0,0.2)', base * 0.5);
    line(-0.12, 'rgba(255,140,195,0.14)', base * 0.6);
    line(0.28, 'rgba(255,255,255,0.09)', base * 0.6);
    line(0.36, 'rgba(255,255,255,0.13)', base * 0.32, 2, N - 3);
    line(0.4, 'rgba(255,255,255,' + (0.12 + 0.16 * (look.gloss ?? 0.5)) + ')', Math.max(2, base * 0.12), 5, Math.round(N * 0.7));
    // ぜん動の谷：ごくうすい、やわらかなくびれ（硬い節には見せない）
    if (!look.fur) {
      g.strokeStyle = 'rgba(0,0,0,0.07)';
      for (let i = 3; i < N - 3; i++) {
        const u = i / N;
        if (wave(u) > -0.92) continue;
        const m = mid[i];
        g.lineWidth = base * 0.14;
        g.beginPath();
        g.moveTo(m.x + m.nx * m.w * 0.85, m.y + m.ny * m.w * 0.85);
        g.quadraticCurveTo(m.x + m.ny * 3, m.y - m.nx * 3, m.x - m.nx * m.w * 0.85, m.y - m.ny * m.w * 0.85);
        g.stroke();
      }
    }
    drawSuckGlow(g, j, mid, N, width);
    // 先の飾り（ハート・悪魔の先・猫や狼の先）：口の少し手前、背中側から突き出す
    if (look.tipShape !== 'lips' && look.tipShape !== 'funnel' && look.tipShape !== 'bud') {
      const m = mid[Math.round(N * 0.86)];
      const ox = m.x + m.nx * m.w * 1.1;
      const oy = m.y + m.ny * m.w * 1.1;
      g.save();
      g.translate(ox, oy);
      g.rotate(Math.atan2(m.ny, m.nx) + Math.PI / 2);
      g.fillStyle = tipCol;
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      g.lineWidth = 1.2;
      g.scale(V.tipK, V.tipK);
      if (look.tipShape === 'heart') { drawHeart(g, 0, -6, 22); g.stroke(); }
      else if (look.tipShape === 'bloom') { for (let i = 0; i < 5; i++) { g.save(); g.rotate(-1 + i * 0.5); g.beginPath(); g.ellipse(0, -12, 6, 12, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore(); } }
      else if (look.tipShape === 'spade') { g.beginPath(); g.moveTo(0, 2); g.bezierCurveTo(-8, -2, -13, -12, -6, -16); g.quadraticCurveTo(0, -12, 6, -16); g.bezierCurveTo(13, -12, 8, -2, 0, 2); g.closePath(); g.fill(); g.stroke(); }   // ぷにっと丸い、やわらかな先
      else { g.beginPath(); g.ellipse(0, -5, base * 0.35, base * 0.5, 0, 0, Math.PI * 2); g.fill(); }
      g.restore();
    }
    // 口：ゲージの頭に、厚い吸着口で吸いつく（すぼまる・ゆるむ）
    drawSheath(g, j, S, P, width(1), body, edge, press, look.lip, look.tipShape);
    g.restore();
  }
}

/** 吸った中身：こぶの中に、ぼんやり透けて、根もとへ上っていく（やわらかな桃色の光）。ぐぽっ、くぽぽっ……の文字も、こぶといっしょに上る（2026-12-17） */
function drawSuckGlow(g, j, mid, N, width) {
  for (const q of j.sucks) {
    const at = 1 - q.age / TAIL_SUCK;
    if (at < 0 || at > 1) continue;
    const m = mid[Math.round(at * N)];
    const w = width(at) / 2;
    const gl = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, w * 0.85);
    gl.addColorStop(0, 'rgba(255,240,248,0.85)');
    gl.addColorStop(0.5, 'rgba(255,170,215,0.5)');
    gl.addColorStop(1, 'rgba(255,170,215,0)');
    g.globalAlpha = Math.min(1, q.age / 0.08);
    g.fillStyle = gl;
    g.beginPath();
    g.ellipse(m.x, m.y, w * 0.85, w * 0.7, Math.atan2(m.ny, m.nx) + Math.PI / 2, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
  for (const q of j.sucks) {
    if (!q.w) continue;
    const at = 1 - q.age / TAIL_SUCK;
    if (at < 0 || at > 1) continue;
    const m = mid[Math.round(at * N)];
    const a = Math.min(1, q.age / 0.1, (1 - q.age / TAIL_SUCK) / 0.25);
    const side = m.ny > 0 ? -1 : 1;   // 触手の上側へ
    drawOnoma(g, q.w, m.x + m.nx * side * (m.w + 16), m.y + m.ny * side * (m.w + 16), { size: q.big ? 22 : 17, alpha: a, scale: 0.85 + 0.3 * Math.min(1, q.age / 0.15), rot: -0.12 });
  }
}

/** '#rrggbb' → 'rgba(r,g,b,a)' */
function hexA(col, a) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(col ?? '');
  if (!m) return `rgba(255,159,208,${a})`;
  return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`;
}

/**
 * 吸い上げ（2026-12-17）：吸着口の下で、相手（ゲージ・管・玉）の中身が、ほんとうに吸われているように見せる。
 *   ・表面が、口へ向かって吸い上げられる流れ（中身の色。まん中が、吸う力で細くくびれる）。中を、光の筋が口へ上っていく
 *   ・まわりの粒が、渦を巻きながら口へ吸い寄せられる
 *   ・ひと吸いごとに、明るい塊が、表面から口へ吸いこまれる（そのまま、触手のこぶになって上る）
 *   ・表面には、吸われている所の、桃色のくぼみ
 *   口の画像を、このあとに重ねるので、流れと粒は、口の中へ消える
 */
function drawSuction(g, j, G, IM, press, on, t) {
  const col = G.suckCol ?? '#ff9fd0';
  const x = IM.mouth.x;
  const top = IM.mouth.y + IM.ringW * 0.08;   // 口の中へ、少し入ったところまで
  const y0 = IM.surf + Math.min(G.w * 0.35, 10);   // 表面より少し下（中身の中）から
  const len = y0 - top;
  if (len <= 2) return;
  const bw = Math.min(G.w * 1.3, IM.ringW * 0.95);    // 表面の吸われている幅
  const tw = IM.ringW * 0.5;                           // 口へ入る所の幅
  const nw = Math.min(bw, tw) * (0.72 - 0.32 * press); // まん中のくびれ（吸うと、細く）
  const ym = y0 - len * 0.5;
  g.save();
  g.globalAlpha = on;
  // 表面のくぼみ：吸われている所が、桃色に沈む
  const dg = g.createRadialGradient(x, y0 - 2, 0, x, y0 - 2, bw * 0.9);
  dg.addColorStop(0, `rgba(255,120,190,${0.35 + 0.25 * press})`);
  dg.addColorStop(1, 'rgba(255,120,190,0)');
  g.fillStyle = dg;
  g.beginPath();
  g.ellipse(x, y0 - 2, bw * 0.9, Math.max(3, bw * 0.3), 0, 0, Math.PI * 2);
  g.fill();
  // 吸い上げられる流れ（表面 → くびれ → 口）
  const shape = () => {
    g.beginPath();
    g.moveTo(x - bw / 2, y0);
    g.bezierCurveTo(x - bw / 2, y0 - len * 0.25, x - nw / 2, ym + len * 0.08, x - nw / 2, ym);
    g.bezierCurveTo(x - nw / 2, ym - len * 0.18, x - tw / 2, top + len * 0.12, x - tw / 2, top);
    g.lineTo(x + tw / 2, top);
    g.bezierCurveTo(x + tw / 2, top + len * 0.12, x + nw / 2, ym - len * 0.18, x + nw / 2, ym);
    g.bezierCurveTo(x + nw / 2, ym + len * 0.08, x + bw / 2, y0 - len * 0.25, x + bw / 2, y0);
    g.closePath();
  };
  const fg = g.createLinearGradient(0, y0, 0, top);
  fg.addColorStop(0, hexA(col, 0));
  fg.addColorStop(0.18, hexA(col, 0.85));
  fg.addColorStop(1, hexA(col, 1));
  g.save();
  g.shadowColor = hexA(col, 0.9);
  g.shadowBlur = 10 + 8 * press;   // 吸われている中身が、ぼうっと光る
  g.fillStyle = fg;
  shape();
  g.fill();
  g.restore();
  // 中の光の筋：口へ向かって、どんどん上っていく（吸う拍で速く）
  g.save();
  shape();
  g.clip();
  const sp = 70 + 120 * press;
  for (let i = 0; i < 4; i++) {
    const u = ((t * sp) / len + i / 4) % 1;   // 0 = 表面 → 1 = 口
    const yy = y0 - u * len;
    const hw = (bw + (tw - bw) * u) * 0.5;
    const sg = g.createRadialGradient(x, yy, 0, x, yy, hw);
    sg.addColorStop(0, `rgba(255,255,255,${0.55 * Math.sin(Math.PI * u)})`);
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sg;
    g.beginPath();
    g.ellipse(x, yy, hw, Math.max(2, len * 0.09), 0, 0, Math.PI * 2);
    g.fill();
  }
  // ふちの照り（左）
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(x - bw * 0.32, y0 - len * 0.2);
  g.quadraticCurveTo(x - nw * 0.3, ym, x - tw * 0.3, top + len * 0.1);
  g.stroke();
  g.restore();
  // ひと吸いの塊：表面から口へ、ぐぽっと吸いこまれる（0.2 秒）
  for (const q of j.sucks ?? []) {
    if (q.age > 0.2) continue;
    const u = easeInQ(q.age / 0.2);
    const yy = y0 - u * len;
    const r = Math.max(3, (bw + (tw - bw) * u) * 0.42 * (q.big ? 1.25 : 1));
    const bg = g.createRadialGradient(x, yy, 0, x, yy, r);
    bg.addColorStop(0, 'rgba(255,255,255,0.95)');
    bg.addColorStop(0.5, hexA(col, 0.85));
    bg.addColorStop(1, hexA(col, 0));
    g.fillStyle = bg;
    g.beginPath();
    g.ellipse(x, yy, r, r * 1.2, 0, 0, Math.PI * 2);
    g.fill();
  }
  // まわりの粒：渦を巻きながら、口へ吸い寄せられる（口に近いほど速く、小さく）
  const n = 16;
  for (let i = 0; i < n; i++) {
    const ph = (t * (0.9 + 0.7 * press) + i * 0.618) % 1;
    const a0 = i * 2.39996;
    const R = G.w * (1.1 + 0.5 * ((i * 7) % 5) / 5) + 10;
    const sx = x + Math.cos(a0) * R;
    const sy = y0 + Math.sin(a0) * R * 0.45 + G.w * 0.25;
    const e = ph * ph;
    const swirl = Math.sin(ph * Math.PI) * (1 - e) * 10 * (i % 2 ? 1 : -1);
    const px = sx + (x - sx) * e + swirl;
    const py = sy + (top + 4 - sy) * e;
    const r = 1.2 + 3 * (1 - e);
    g.globalAlpha = on * Math.min(1, ph * 4) * (1 - e * 0.6);
    g.fillStyle = i % 3 === 0 ? '#ffffff' : hexA(col, 0.95);
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
const easeInQ = (u) => clamp01(u) * clamp01(u);

/**
 * 胴の画像（横にくり返せる帯）を、触手の曲線に沿って、細い切れはしに分けて並べる（2026-12-17）。
 *   切れはしの幅は、その場所の太さに合わせる（こぶ・首へのつなぎも、そのまま太る）。模様は先端にくっつけて、吸うと根もとへ流れる
 */
function drawBodyStrip(g, im, mid, N, core, flow) {
  const W = im.width;
  const H = im.height;
  const segs = [];
  let total = 0;
  for (let i = 0; i < N; i++) {
    const a = mid[i];
    const b = mid[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const sc = (a.w + b.w) / (H * core);   // mid.w は太さの半分
    segs.push({ a, b, len, sc, src: len / Math.max(0.001, sc) });
    total += len / Math.max(0.001, sc);
  }
  let sx = -total + flow * 4;
  for (const s of segs) {
    if (s.len > 0.01) {
      g.save();
      g.translate(s.a.x, s.a.y);
      g.rotate(Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x));
      const h = H * s.sc;
      const dl = s.len + 0.9;   // 切れはしのすき間を、少し重ねてふさぐ
      let x0 = ((sx % W) + W) % W;
      let left = s.src;
      let dx = 0;
      while (left > 0.001) {
        const take = Math.min(left, W - x0);
        const dw = (take / s.src) * dl;
        g.drawImage(im, x0, 0, Math.max(0.5, take), H, dx, -h / 2, dw + (take < left ? 0.5 : 0), h);
        dx += dw;
        left -= take;
        x0 = 0;
      }
      g.restore();
    }
    sx += s.src;
  }
}

/**
 * 先端の画像：首の切り口を、胴の先（P.tip）につなぎ、胴の向きに沿って描く。開いた形と吸っている形を、press で入れ替える。
 *   吸うときは、口を中心に、ほんの少し縦へ引きのばす（バキューム）
 */
function drawTipImage(g, art, P, IM, press, k) {
  const a = P.at(0.97);
  const b = P.tip;
  // 向き：伸びてくる途中は胴の向き、届いたら、首の向き（口がゲージの頭へまっすぐ）
  const t0 = Math.atan2(b.y - a.y, b.x - a.x);
  let d = Math.atan2(IM.dir.y, IM.dir.x) - t0;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const ang = t0 + d * clamp01((k - 0.6) / 0.4) - Math.PI / 2;
  const s = IM.s;
  const pr = clamp01((press - 0.3) / 0.4);
  const sm = pr * pr * (3 - 2 * pr);
  g.save();
  g.translate(b.x, b.y);
  g.rotate(ang);
  g.translate(0, IM.hgt);
  g.scale(1 - 0.04 * sm, 1 + 0.05 * sm);
  g.translate(0, -IM.hgt);
  const draw = (img, alpha) => {
    if (alpha <= 0.01) return;
    g.globalAlpha = alpha;
    const cv = featherTop(img, IM.y0, TIP_SRC.feather);   // 上のふちをぼかして、胴の先に重ねる（継ぎ目の段は、切り出しの外）
    if (cv) g.drawImage(cv, -TIP_SRC.cx * s, -TIP_SRC.feather * s, img.w * s, cv.height * s);
  };
  // 入れ替え：2 枚を半分ずつ透かすと、向こうが透けて見えるので、下の 1 枚は不透明のまま、上に重ねる
  draw(art.tip, Math.min(1, (1 - sm) * 2));
  draw(art.suck, Math.min(1, sm * 2));
  g.restore();
}

/**
 * 触手の先（2026-12-17 作り直し：やわらかく）：まるくふくらんだ頭が、ゲージの頭に吸いつく。口のまわりは、厚い吸着口（一続きの肉の輪。2026-12-17 唇から変更）。
 *   吸うたびに、頭がすぼまって頬がへこみ、輪が押しつぶれて、まわりにしわが寄る。よだれ・しぶき・糸は描かない
 */
function drawSheath(g, j, S, P, tipW, body, edge, press, lip = '#ff5fa2', shape = '') {
  const { cx, rimY, topY, rw } = S;
  const t = P.tip;
  const H = rimY - topY;
  const neckW = Math.max(tipW * 0.5, rw * 0.6);
  const bw = rw * (1.08 - 0.14 * press);   // まるい頭のふくらみ（吸着口より少し細く、輪がぷっくり外へはみ出す。吸うと、すぼまる）
  const my = topY + H * 0.5;
  const head = () => {
    g.beginPath();
    g.moveTo(t.x - neckW, t.y);
    g.bezierCurveTo(t.x - neckW, topY + H * 0.12, cx - bw, my - H * 0.32, cx - bw, my);
    g.bezierCurveTo(cx - bw, my + H * 0.3, cx - rw * 0.95, rimY - H * 0.1, cx - rw * 0.85, rimY);
    g.ellipse(cx, rimY, rw * 0.85, rw * 0.3, 0, Math.PI, 0, true);
    g.bezierCurveTo(cx + rw * 0.95, rimY - H * 0.1, cx + bw, my + H * 0.3, cx + bw, my);
    g.bezierCurveTo(cx + bw, my - H * 0.32, t.x + neckW, topY + H * 0.12, t.x + neckW, t.y);
    g.closePath();
  };
  // 肉のつぼみ（bud。2026-12-17）：頭のまわりの、ぷっくり厚い肉の花びら 3 枚。近づくときは、ぱっくり開き、吸うと、ゲージの頭を包むように閉じる
  if (shape === 'bud') {
    const open = 0.15 + 0.6 * (1 - press);
    const petal = (sg, a, len, wid) => {
      g.save();
      g.translate(cx + sg * bw * 0.55, my - H * 0.1);
      g.rotate(-sg * a);   // 外へ開く
      g.beginPath();
      g.moveTo(-wid * 0.5, 0);
      g.bezierCurveTo(-wid * 0.75, len * 0.45, -wid * 0.35, len * 0.95, 0, len);
      g.bezierCurveTo(wid * 0.35, len * 0.95, wid * 0.75, len * 0.45, wid * 0.5, 0);
      g.closePath();
      const pg = g.createLinearGradient(-wid * 0.6, 0, wid * 0.6, 0);
      pg.addColorStop(sg < 0 ? 0 : 1, edge);
      pg.addColorStop(0.5, body);
      pg.addColorStop(sg < 0 ? 1 : 0, lip);   // 内側は、桃色
      g.fillStyle = pg;
      g.fill();
      g.globalAlpha = 0.45;
      g.strokeStyle = edge;
      g.lineWidth = 1.5;
      g.stroke();
      g.globalAlpha = 1;
      const hg = g.createRadialGradient(-sg * wid * 0.15, len * 0.35, 0, -sg * wid * 0.15, len * 0.35, wid * 0.5);
      hg.addColorStop(0, 'rgba(255,255,255,0.28)');
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = hg;
      g.fill();
      g.restore();
    };
    const len = H * 0.85 + rw * 0.9;
    petal(0, 0, len * 0.85, rw * 1.2);   // 奥の 1 枚
    petal(-1, open, len, rw * 1.15);
    petal(1, open, len, rw * 1.15);
  }
  g.save();
  g.globalAlpha = 0.5;
  g.strokeStyle = edge;
  g.lineWidth = 3;
  head();
  g.stroke();
  g.globalAlpha = 1;
  const gr = g.createLinearGradient(cx - bw, 0, cx + bw, 0);
  gr.addColorStop(0, edge);
  gr.addColorStop(0.2, body);
  gr.addColorStop(0.72, body);
  gr.addColorStop(1, edge);
  g.fillStyle = gr;
  head();
  g.fill();
  // ぼんやりした照り（左上）と、口のまわりの、肌が透けるような桃色
  const hl = g.createRadialGradient(cx - bw * 0.35, my - H * 0.15, 1, cx - bw * 0.35, my - H * 0.15, bw * 0.85);
  hl.addColorStop(0, 'rgba(255,255,255,0.38)');
  hl.addColorStop(0.5, 'rgba(255,225,240,0.12)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl;
  head();
  g.fill();
  const pk = g.createRadialGradient(cx, rimY - H * 0.05, 1, cx, rimY - H * 0.05, rw * 1.4);
  pk.addColorStop(0, 'rgba(255,130,190,0.42)');
  pk.addColorStop(1, 'rgba(255,130,190,0)');
  g.fillStyle = pk;
  head();
  g.fill();
  g.restore();
  // 吸うと、頭の左右（頬にあたる所）が、べこっと内側へへこむ（バキューム）
  if (press > 0.05) {
    g.save();
    for (const sg of [-1, 1]) {
      const dx = cx + sg * bw * 0.62;
      const dy = my + H * 0.18;
      const dr = bw * 0.55;
      const dg = g.createRadialGradient(dx, dy, 0, dx, dy, dr);
      dg.addColorStop(0, 'rgba(60,0,35,' + 0.32 * press + ')');
      dg.addColorStop(1, 'rgba(60,0,35,0)');
      g.fillStyle = dg;
      g.beginPath();
      g.ellipse(dx, dy, dr * 0.6, dr, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  // 吸着口（2026-12-17）：唇ではなく、ぐるりと一続きの、厚く盛り上がった肉の輪（上下の区別なし）。
  //   吸うと、輪が相手に押しつけられて平たくつぶれ、外へむにっとはみ出し、まわりに肉の寄ったしわ
  const Lw = rw * (0.55 + 0.2 * press);                // 輪の厚み
  const ox = rw + Lw * 0.3 + rw * 0.12 * press;        // 外の縁（つぶれて、はみ出す）
  const k = 0.42 - 0.12 * press;                       // 斜めから見た輪のつぶれ（吸うと平たく）
  const ix = Math.max(3, (rw - Lw * 0.55) * (1 - 0.3 * press));   // 口の穴（吸うと、すぼまる）
  const ring = () => {
    g.beginPath();
    g.arc(0, 0, ox, 0, Math.PI * 2);
    g.moveTo(ix, 0);
    g.arc(0, 0, ix, 0, Math.PI * 2, true);
  };
  g.save();
  g.translate(cx, rimY);
  g.scale(1, k);
  // 輪の側面：下へ、むっちり盛り上がった肉の厚み（吸うと、押しつけられて少し低く）
  const hh = Lw * (0.5 - 0.15 * press) / k;
  const sg2 = g.createLinearGradient(-ox, 0, ox, 0);
  sg2.addColorStop(0, 'rgba(120,22,70,1)');
  sg2.addColorStop(0.32, lip);
  sg2.addColorStop(0.42, '#ffc4dd');
  sg2.addColorStop(0.62, lip);
  sg2.addColorStop(1, 'rgba(110,18,62,1)');
  g.fillStyle = sg2;
  g.beginPath();
  g.rect(-ox, 0, ox * 2, hh);
  g.arc(0, hh, ox, 0, Math.PI * 2);
  g.fill();
  const sd = g.createLinearGradient(0, 0, 0, hh + ox);
  sd.addColorStop(0, 'rgba(60,0,35,0)');
  sd.addColorStop(1, 'rgba(60,0,35,0.35)');
  g.fillStyle = sd;
  g.fill();
  // 口の中：濃い桃色の影（咥えたものが、奥へ沈んで見える）
  g.fillStyle = 'rgba(90,10,48,0.75)';
  g.beginPath();
  g.arc(0, 0, ix + 1, 0, Math.PI * 2);
  g.fill();
  // 輪の丸み：内のふちと外のふちは沈み、まん中がふっくら盛り上がる
  const tg = g.createRadialGradient(0, 0, ix, 0, 0, ox);
  tg.addColorStop(0, 'rgba(110,18,62,1)');
  tg.addColorStop(0.25, lip);
  tg.addColorStop(0.55, '#ffc4dd');
  tg.addColorStop(0.8, lip);
  tg.addColorStop(1, 'rgba(140,28,78,1)');
  g.fillStyle = tg;
  ring();
  g.fill('evenodd');
  // 奥の半分は、少し暗く（手前の半分が、ぷっくり明るい）
  const bg = g.createLinearGradient(0, -ox, 0, ox);
  bg.addColorStop(0, 'rgba(60,0,35,0.32)');
  bg.addColorStop(0.48, 'rgba(60,0,35,0.08)');
  bg.addColorStop(1, 'rgba(60,0,35,0)');
  g.fillStyle = bg;
  ring();
  g.fill('evenodd');
  // ふちを、やわらかく沈める（線ではなく、うすい影）
  g.strokeStyle = 'rgba(90,10,50,0.26)';
  g.lineWidth = 2 / k;
  g.beginPath();
  g.arc(0, 0, ox, 0, Math.PI * 2);
  g.stroke();
  // 吸っているとき：輪のまわりに、放射状に、肉の寄ったしわ（深い溝ではなく、たわみ）
  if (press > 0.35) {
    g.strokeStyle = 'rgba(110,20,60,' + 0.34 * Math.min(1, (press - 0.35) / 0.5) + ')';
    g.lineWidth = 1.2 / k;
    g.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const an = Math.PI * (0.08 + i * 0.14);           // 手前の半分に寄せる
      const c = Math.cos(an), sn = Math.sin(an);
      g.beginPath();
      g.moveTo(c * (ix + (ox - ix) * 0.3), sn * (ix + (ox - ix) * 0.3));
      g.quadraticCurveTo(c * (ox * 0.9) + sn * 1.5, sn * (ox * 0.9) - c * 1.5, c * ox * 1.02, sn * ox * 1.02);
      g.stroke();
      // 側面にも、押しつけられて寄った、やわらかなたわみ
      g.beginPath();
      g.moveTo(c * ox * 0.98, sn * ox + hh * 0.15);
      g.quadraticCurveTo(c * ox * 1.03, sn * ox + hh * 0.5, c * ox * 0.97, sn * ox + hh * 0.85);
      g.stroke();
    }
  }
  g.restore();
  // 輪の手前側の照り：ぷるんとした、やわらかい光をひとつ
  const hx = cx - ox * 0.22;
  const hy = rimY + ox * k * 0.62;
  const sh = g.createRadialGradient(hx, hy, 0, hx, hy, ox * 0.4);
  sh.addColorStop(0, 'rgba(255,255,255,0.62)');
  sh.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sh;
  g.beginPath();
  g.ellipse(hx, hy, ox * 0.4, Math.max(2, ox * k * 0.22), -0.06, 0, Math.PI * 2);
  g.fill();
  // 吸いこむ向き：口の下から口の中へ、ごく淡いピンクの細い光の筋が集まる
  if (press > 0.3) {
    g.save();
    g.globalAlpha = 0.35 * Math.min(1, (press - 0.3) / 0.5);
    g.strokeStyle = '#ffd0e6';
    g.lineWidth = 1;
    for (let i = -1.5; i <= 1.5; i += 1) {
      g.beginPath();
      g.moveTo(cx + i * ox * 0.6, rimY + ox * k * 2.2);
      g.quadraticCurveTo(cx + i * ox * 0.35, rimY + ox * k * 1.2, cx + i * ix * 0.3, rimY + ox * k * 0.15);
      g.stroke();
    }
    g.restore();
  }
}

/** しっぽで、ひと吸い：中身のこぶ（濃さの管から。statSqueeze は onPulse で同じことをする）。よだれは出さない（2026-12-17） */
export function tailSuckPulse(j, big = false) {
  (j.sucks ??= []).push(tentSuck(big));
}

/** しっぽの時間を進める（こぶ） */
export function tailSuckUpdate(j, dt) {
  j.t = (j.t ?? 0) + dt;
  for (const q of j.sucks ?? []) q.age += dt;
  j.sucks = (j.sucks ?? []).filter((q) => q.age < TAIL_SUCK);
}

/** しっぽの口の大きさ（ゲージの頭を、どこまで咥えるか）。press で、すぼまる */
function tailSheath(G, press) {
  const cx = G.cx;
  const rimY = G.top + G.w * 1.3 + 4 * press;           // 縁：ゲージの頭から、深めに咥える
  const rw = G.w * 0.8 + 9 - 4 * press;                 // 縁の半径：すぼまる
  const topY = rimY - (G.low ? G.w * 1.6 + 16 : G.w * 2 + 26);
  return { cx, rimY, rw, topY, gw: G.w };
}

/** しっぽの曲線（根もと：右上の外 → 先：口の上）。u：0 = 根もと・1 = 先 */
function tailPath(G, k, press, t, S = tailSheath(G, press), IM = null) {
  const cx = G.cx;
  const top = G.top;
  const sway = Math.sin(t * 5) * 8 * (1 - press);
  // G.low（経験値の濃さの短い管）：右から低く這わせて、上の 堕ち度・ラベルにかけない
  //   2026-12-17：G.from（魔法陣の場所）があれば、そこから
  const b0 = G.from ?? (G.low ? { x: cx + 240, y: top + G.h * 0.6 } : { x: cx + 260, y: top + G.h * 0.3 });
  // 画像の先端（IM）：胴の先は、先端の画像の首（attach）。そこへ、首の向き（dir）にそってまっすぐ入る（つなぎ目で折れない）
  const tipTo = IM ? { x: IM.attach.x, y: IM.attach.y + Math.sin(t * 9) * 1.5 } : { x: cx, y: S.topY + 4 + Math.sin(t * 9) * 1.5 };
  const tip = { x: b0.x + (tipTo.x - b0.x) * k, y: b0.y + (tipTo.y - b0.y) * k };
  const lift = Math.min(120, G.h * 0.35 + 30);   // 2026-12-15：短い管（経験値の濃さ）では、弧を低く（上の HUD にかからないように）
  const c1 = G.from ? { x: b0.x + (cx - b0.x) * 0.3 + sway, y: Math.min(b0.y, top) - 50 } : IM && G.low ? { x: cx + 150 + sway, y: Math.max(top + 10, tipTo.y + 40) } : G.low ? { x: cx + 150 + sway, y: top - 4 } : { x: cx + 200 + sway, y: top - Math.min(G.h * 0.6, lift) };
  const reach = IM ? Math.max(30, IM.hgt * 0.8) * k : 0;
  const c2 = IM && G.low && !G.from ? { x: tip.x - Math.sign(IM.dir.x || -1) * reach + sway * 0.5, y: tip.y - reach * 0.1 }   // 濃さの管：横から低く這わせる（上の名札にかけない）
    : IM ? { x: tip.x - IM.dir.x * reach + sway * 0.5, y: tip.y - IM.dir.y * reach }
    : G.from ? { x: tip.x + (b0.x - cx) * 0.25 * k + sway * 0.5, y: tip.y - 70 * k } : G.low ? { x: tip.x + 60 * k + sway * 0.5, y: tip.y - 16 * k } : { x: tip.x + 30 * k + sway * 0.5, y: tip.y - lift * k };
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
