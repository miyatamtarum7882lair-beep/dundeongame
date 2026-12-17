// File: src/ui/soloSceneView.js
// 技で果てる「その子のシーン」の画面。マップと同じキャンバスに描く（端からマップが見える）。
//   中央：その子の一枚絵（連携技なら二人並べる）。下：台詞。上に重なる経験値のポップアップは、いつもの battleFx が描く。
//   見抜き → 責め（3 つ）→ 絶頂（combat.soloPeak。終わるまで待つ）→ 余韻 → 閉じる（combat.soloEnd）
//   時間はゲームの時計で進む（Ctrl の早送りが効く）。クリック / Enter / Space で次の段へ（絶頂の最中は進まない）
//   チャームポイントで吸う：責めが進むほど、一枚絵がその技の部位（チャームポイント）へ寄っていき、絶頂ではその部位が画面の中心に。
//     吸われるたびに、主人公の側（画面の下）から、経験値の光とハートがその部位へ吸い込まれ、部位が脈打って光る。
//     吸った経験値のポップアップも、その部位のまわりに出る
//   部位ごとの動き（絶頂でいちばん強く）：胸は押し付ける・口は吸い付く・手はしごいて握る・尻は擦り付けて押し潰す・足は踏みつける
//   最後のドレイン（combat の finalDrainCharge → finalSqueeze）：台詞で溜めて、チャームポイントで最後の一滴まで絞る
//   流れの型（2026-11-22。data/climaxFlows.js）：info.steps があれば、責めの代わりにその段（止める・拍に合わせて鳴る・数える）。
//     段に入るたびに onBeat(i)（combat.soloFlowBeat）で経験値が濃くなり、「濃くなる」の札が出る
import { finisherStyleOf } from '../data/finisherStyles.js';
import { charmFocus } from '../data/charmPoint.js';
import { FONT, isStrongText } from './fonts.js';
import { drawOnoma } from './onoma.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * 部位ごとの一枚絵の動き。t：秒、k：強さ（責め 0.35・絶頂 1）、kick：絞った瞬間の押し込み（0〜1.6）
 * 戻り値は、チャームポイントを中心にした ずれ・拡大・傾き
 */
export function charmMotion(attr, t, k, kick = 0) {
  const pos = (v) => Math.max(0, v);
  switch (attr) {
    case 'bust': {
      // 押し付ける：むにゅっと迫って、平たく潰れる
      const p = pos(Math.sin(t * 4.2)) ** 2;
      return { dx: 0, dy: 10 * k * p + 14 * kick, sx: 1 + 0.06 * k * p + 0.1 * kick, sy: 1 + 0.025 * k * p + 0.04 * kick, rot: 0 };
    }
    case 'mouth': {
      // 吸い付く：小刻みに、ちゅうっと寄ってくる
      const p = pos(Math.sin(t * 7)) ** 3;
      const s = 1 + 0.05 * k * p + 0.08 * kick;
      return { dx: 0, dy: -6 * k * p - 8 * kick, sx: s, sy: s, rot: 0 };
    }
    case 'hand': {
      // なでて、きゅっと握る（2026-12-17：手は形を変えない。縦横は同じ倍率で、少し寄るだけ）
      const p = Math.sin(t * 5.5);
      const sc = 1 + 0.02 * k + 0.03 * kick;
      return { dx: 0, dy: 16 * k * p, sx: sc, sy: sc, rot: 0.01 * k * p };
    }
    case 'hip': {
      // 擦り付けて、ずっしり押し潰す
      const p = Math.sin(t * 3.2);
      const s = 1 + 0.04 * k * Math.abs(p) + 0.08 * kick;
      return { dx: 18 * k * p, dy: 8 * k * Math.abs(Math.sin(t * 6.4)) + 16 * kick, sx: s, sy: s - 0.02 * k, rot: 0.025 * k * p };
    }
    case 'foot': {
      // 踏みつける：すっと下ろして、ゆっくり持ち上げる
      const f = (t * 1.3) % 1;
      const p = f < 0.25 ? f / 0.25 : 1 - (f - 0.25) / 0.75;
      return { dx: 0, dy: 22 * k * p * p + 20 * kick, sx: 1 + 0.04 * k * p + 0.06 * kick, sy: 1 + 0.04 * k * p + 0.03 * kick, rot: 0 };
    }
    default:
      return { dx: 0, dy: 0, sx: 1 + 0.03 * k * pos(Math.sin(t * 4)) + 0.06 * kick, sy: 1 + 0.03 * k * pos(Math.sin(t * 4)) + 0.06 * kick, rot: 0 };
  }
}

// 部位ごとの動きの、1 拍の速さ（回/秒。charmMotion と同じ）。拍に合わせて鳴らすとき、動きの速さをそろえる
const CYCLE_HZ = { foot: 1.3, bust: 4.2 / (2 * Math.PI), mouth: 7 / (2 * Math.PI), hand: 5.5 / (2 * Math.PI), hip: 3.2 / (2 * Math.PI) };
// 拍の山（踏みこんだところ）が来る、1 拍の中の位置（足は 0.25。ほかは山の頂上）
const CYCLE_PEAK = { foot: 0.25, bust: 0.25, mouth: 0.25, hand: 0.25, hip: 0.25 };

export class SoloSceneView {
  /**
   * @param {object} o
   * @param {object} o.B
   * @param {(id: string) => Promise<CanvasImageSource|null>} o.loadPortrait
   * @param {() => void} o.onPeak 「責め」が終わった：絶頂させる
   * @param {() => void} o.onEnd 「余韻」が終わった：閉じる
   * @param {(id: string, opts?: object) => void} o.playSE
   * @param {(speciesId: string, attr: string) => {cx:number, cy:number, zoom:number}|null} [o.getPoint] その技の部位のチャームポイント（一枚絵の上の割合）
   */
  constructor({ B, loadPortrait, onPeak, onEnd, playSE, getPoint = () => null, onBeat = null }) {
    Object.assign(this, { B, loadPortrait, onPeak, onEnd, playSE, getPoint, onBeat });
    this.cur = null;
  }

  active() {
    return Boolean(this.cur && !this.cur.closing);
  }

  show(info) {
    const S = this.B.solo.sceneSec;
    const lead = info.units[0];
    const sudden = !info.lines.tease && !info.steps;   // C（見とれて果てる）・D（暴発）は、いきなり果てる
    const teases = info.steps ? info.steps.map((st) => ({ ...st })) : (info.lines.tease ?? []).map((t, i) => ({ kind: 'tease', text: t, sec: S.tease, i }));
    const steps = [
      ...(sudden ? [] : [{ kind: 'see', text: info.lines.see, sec: S.see }]),
      ...(sudden ? [] : teases),
      { kind: 'peak', text: info.lines.peak, sec: Infinity },
      { kind: 'after', text: info.lines.after, sec: info.kind === 'burst' ? S.afterBurst ?? S.after : S.after }
    ];
    const caption = info.caption ?? (info.kind === 'gaze' ? '触れられてもいないのに……' : info.kind === 'burst' ? '暴発' : null);
    const cur = {
      info, steps, index: -1, age: 0, fade: 0, closing: false, flash: 0, zoom: 1, pulse: 0,
      th: info.theme ?? { main: '#ff4fa3', glow: '#ffd6ec' },
      style: finisherStyleOf(lead.speciesId, { attr: info.attr }),
      images: info.units.map(() => null), sfx: null, caption,
      points: info.units.map((u, i) => this.getPoint(u.speciesId, info.attrs?.[i] ?? info.attr)),   // チャームポイント（その技の部位）
      focus: 0,          // チャームポイントへの寄り（0〜1）
      glow: 0,           // チャームポイントの光（吸われるたびに強く）
      streams: [],       // 吸い込まれていく経験値の光
      sucks: [],         // チャームポイントへ縮んでいく輪
      final: null,       // 最後のドレイン { phase: 'charge'|'squeeze', age, sec, line }
      kick: 0,           // 絞った瞬間の押し込み
      tag: null,         // 流れの型：「経験値が濃くなる」の札 { text, age }
      t: 0               // 動きの時計
    };
    this.cur = cur;
    info.units.forEach((u, i) => {
      void this.loadPortrait(u.speciesId, info.attrs?.[i] ?? info.attr).then((img) => { if (this.cur === cur) cur.images[i] = img; }).catch(() => {});   // その部位の別の画像があれば、それ（2026-12-01）
    });
    this.goto(0);
  }

  goto(index) {
    const c = this.cur;
    if (!c) return;
    c.index = index;
    c.age = 0;
    const st = c.steps[index];
    if (!st) {
      this.close();
      return;
    }
    if (st.kind === 'tease' && st.flowIndex != null) {
      // 流れの型の段：止める・拍に合わせて鳴る・数える。段に入ったら、経験値が濃くなる
      c.sfx = st.sfx ? { text: st.sfx, age: 0 } : null;
      c.pulse = 1;
      st.tapIdx = 0;
      st.countIdx = -1;
      st.hbAcc = 0;
      if (st.taps) c.t = 0;   // 拍の頭をそろえる
      if (st.se) this.playSE?.(st.se, { gain: 0.8 });
      if (st.assist) this.playSE?.('bindJoin', { gain: 0.9 });
      if (st.hold) {
        this.playSE?.('lowMpHeartbeat', { gain: 0.9 });
        this.playSE?.('tick', { gain: 0.7 });
      } else if (st.away) this.playSE?.('missWhoosh', { gain: 0.6 });
      else if (!st.taps && !st.counts && !st.se) this.playSE?.('lowMpHeartbeat', { gain: 0.6 + 0.08 * st.i });
      const res = this.onBeat?.(st.flowIndex);
      if (res?.gain > 0) c.tag = { text: `経験値が濃くなる +${Math.round(res.gain)}（×${res.mul >= 10 ? Math.round(res.mul) : res.mul.toFixed(1)}）`, age: 0, big: Boolean(st.hold || st.back) };
    } else if (st.kind === 'tease') {
      // 責め：その部位の型の言葉。段が進むほど、一枚絵に寄っていく
      const words = c.style.texts ?? ['♡'];
      c.sfx = { text: words[st.i % words.length], age: 0 };
      c.pulse = 1;
      this.playSE?.('lowMpHeartbeat', { gain: 0.6 + 0.15 * st.i });
    } else c.sfx = null;
    if (st.kind === 'peak') {
      c.flash = 1;
      c.sfx = { text: c.style.finish ?? '♡', age: 0 };
      this.onPeak?.();
    }
  }

  /** 最後のドレインの溜め：台詞が出て、だんだん寄り、光がチャームポイントへ集まっていく */
  finalCharge({ sec = 2.5, line = '' } = {}) {
    const c = this.cur;
    if (!c) return;
    c.final = { phase: 'charge', age: 0, sec, line };
    c.sfx = null;
  }

  /** 絞る：ぎゅっ、ぎゅうっ……。最後の 1 回は、いちばん強く（閃光） */
  finalSqueeze({ i = 0, n = 4, last = false, word = '' } = {}) {
    const c = this.cur;
    if (!c) return;
    c.final ??= { phase: 'squeeze', age: 0, sec: 0, line: '' };
    c.final.phase = 'squeeze';
    c.final.i = i;
    c.kick = last ? 1.6 : 0.7 + 0.5 * (i + 1) / n;
    c.sfx = { text: word, age: 0 };
    this.onDrain(last ? 1 : 0.5 + 0.4 * (i + 1) / n);
    c.sucks.push({ age: 0, life: 0.7, r0: last ? 260 : 150 + 30 * i });
    if (last) c.flash = 0.85;
  }

  /**
   * 2026-12-14：絶頂の最中で、一枚絵が出ていれば、ぴゅっぴゅをかける先（チャームポイント・画面の座標）。ほかは null
   *   { x, y, r, unit }（ui/densityFeedFx.js）
   */
  feedTarget() {
    const c = this.cur;
    if (!c || c.closing || c.steps[c.index]?.kind !== 'peak') return null;
    const L = this.layout();
    const i = L?.charms?.findIndex(Boolean) ?? -1;
    if (i < 0) return null;
    return { ...L.charms[i], unit: c.info.units[i] };
  }

  /** 雫がかかった：絵が脈打ち、チャームポイントが吸いこむ（strength：0〜1） */
  onFed(strength = 0.3) {
    const c = this.cur;
    if (!c) return;
    c.pulse = Math.max(c.pulse, 0.5 + strength);
    c.glow = Math.min(1.4, c.glow + 0.2 + 0.4 * strength);
  }

  /** 絶頂が終わった（combat の soloClimaxEnd） */
  climaxEnded() {
    const c = this.cur;
    if (c && c.steps[c.index]?.kind === 'peak') this.goto(c.index + 1);
  }

  /** 吸われるたびに、一枚絵が脈打ち、経験値がチャームポイントへ吸い込まれる（strength：0〜1） */
  onDrain(strength = 0.6) {
    const c = this.cur;
    if (!c) return;
    c.pulse = 1;
    c.glow = Math.min(1.4, c.glow + 0.5 + 0.5 * strength);
    const n = Math.round(8 + 14 * strength);
    for (let i = 0; i < n; i++) {
      c.streams.push({
        sx: (Math.random() - 0.5) * 520, sy: 40 + Math.random() * 60,   // 画面の下（主人公の側）から
        bend: (Math.random() - 0.5) * 360,
        age: -i * 0.035, life: 0.75 + Math.random() * 0.35,
        size: 4 + Math.random() * 6 * (0.6 + strength), heart: Math.random() < 0.55
      });
    }
    c.sucks.push({ age: 0, life: 0.55, r0: 90 + 50 * strength });
    if (c.streams.length > 160) c.streams.splice(0, c.streams.length - 160);
  }

  advance() {
    const c = this.cur;
    if (!c || c.closing) return;
    const st = c.steps[c.index];
    if (!st || st.kind === 'peak') return;   // 絶頂の最中は進まない
    if (c.age < 0.35) return;                // 出た直後の連打は数えない
    this.goto(c.index + 1);
  }

  update(dt) {
    const c = this.cur;
    if (!c) return;
    if (c.closing) {
      c.fade = Math.max(0, c.fade - dt * 2.5);
      if (c.fade <= 0) this.cur = null;
      return;
    }
    c.fade = Math.min(1, c.fade + dt * 2.5);
    c.age += dt;
    c.flash = Math.max(0, c.flash - dt * 1.2);
    c.pulse = Math.max(0, c.pulse - dt * 3);
    c.glow = Math.max(0, c.glow - dt * 1.4);
    for (const s of c.streams) s.age += dt;
    c.streams = c.streams.filter((s) => s.age < s.life);
    for (const s of c.sucks) s.age += dt;
    c.sucks = c.sucks.filter((s) => s.age < s.life);
    if (c.sfx) c.sfx.age += dt;
    if (c.tag) c.tag.age += dt;
    c.kick = Math.max(0, c.kick - dt * 2.6);
    const st = c.steps[c.index];
    if (!st) return;
    // 絶頂の最中：吸い続けながら、言葉責めが数秒ごとに入れ替わる（最後のドレインが始まったら、その台詞）
    const drainLines = c.info.lines?.drain;
    if (st.kind === 'peak' && !c.final && drainLines?.length) {
      st.lineAge = (st.lineAge ?? 0) + dt;
      if (st.lineAge >= (this.B.solo.drainLineSec ?? 2.6)) {
        st.lineAge = 0;
        st.lineIdx = ((st.lineIdx ?? -1) + 1) % drainLines.length;
        st.text = drainLines[st.lineIdx];
      }
    }
    // 最後のドレインの溜め：光とハートが、だんだん多くチャームポイントへ集まり、部位が熱を帯びていく
    const fin = c.final;
    if (fin) {
      fin.age += dt;
      if (fin.phase === 'charge') {
        const q = clamp01(fin.age / Math.max(0.1, fin.sec));
        c.glow = Math.max(c.glow, 0.3 + 0.9 * q);
        fin.acc = (fin.acc ?? 0) + dt * (8 + 40 * q);
        while (fin.acc >= 1) {
          fin.acc -= 1;
          c.streams.push({ sx: (Math.random() - 0.5) * 700, sy: 20 + Math.random() * 80, bend: (Math.random() - 0.5) * 420, age: 0, life: 1.1 + Math.random() * 0.5, size: 3 + Math.random() * 5, heart: Math.random() < 0.5 });
        }
        if (c.streams.length > 220) c.streams.splice(0, c.streams.length - 220);
      }
    }
    if (st.flowIndex != null) this.flowUpdate(c, st, dt);
    // 部位ごとの動きの時計（溜めの間は、じっと押し当てたまま、ゆっくりに。流れの型：止める段はほとんど止まり、拍の段は鳴る拍に合わせる）
    const attr = c.info.attr;
    const speed = st.hold || st.away ? 0.04 : st.sync && st.taps ? (st.taps / st.sec) / (CYCLE_HZ[attr] ?? 1) : st.speed ?? 1;
    c.t += dt * (fin?.phase === 'charge' ? 0.35 : st.flowIndex != null ? speed : 1);
    // チャームポイントへの寄り：責めが進むほど寄り、絶頂でいちばん寄る
    const F = this.B.solo.charmFocus;
    const focusTarget = !c.points.some(Boolean) ? 0 : st.kind === 'tease' ? st.focus ?? F.tease * (st.i + 1) : st.kind === 'peak' ? 1 : st.kind === 'after' ? F.after : 0;
    c.focus += (focusTarget - c.focus) * Math.min(1, dt * 2.2);
    const finQ = fin ? (fin.phase === 'charge' ? clamp01(fin.age / Math.max(0.1, fin.sec)) : 1) : 0;
    const target = st.kind === 'see' ? 1 : st.kind === 'tease' ? st.zoom ?? 1.04 + 0.04 * (st.i + 1) : st.kind === 'peak' ? 1.18 + 0.14 * finQ : 1.06;
    c.zoom += (target - c.zoom) * Math.min(1, dt * 3);
    if (c.age >= st.sec) this.goto(c.index + 1);
  }

  /** 流れの型の段：拍に合わせて吸われる音（と押し込み）・数える数字・止めているあいだの鼓動 */
  flowUpdate(c, st, dt) {
    const attr = c.info.attr;
    if (st.taps) {
      const rate = st.taps / st.sec;
      const peak = st.sync ? CYCLE_PEAK[attr] ?? 0.25 : 0;
      while (st.tapIdx < st.taps && c.age >= (st.tapIdx + peak) / rate) {
        const k = st.tapIdx / Math.max(1, st.taps - 1);
        this.playSE?.('expSquish', { gain: 0.7 + 0.3 * (st.k ?? 0.5), params: { attr: st.tapAttr ?? attr, soft: 0.5 + 0.3 * k } });
        c.kick = Math.max(c.kick, 0.35 + 0.5 * (st.k ?? 0.5));
        c.pulse = 1;
        c.glow = Math.min(1.4, c.glow + 0.25);
        st.tapIdx++;
      }
    }
    if (st.counts?.length) {
      const idx = Math.min(st.counts.length - 1, Math.floor(c.age / (st.sec / st.counts.length)));
      if (idx !== st.countIdx) {
        st.countIdx = idx;
        const n = st.counts[idx];
        const back = st.back && idx === st.counts.length - 1;
        c.sfx = { text: back ? `${n}♡（もう一回）` : `${n}`, age: 0, count: true };
        c.pulse = 1;
        this.playSE?.('countHeart', { gain: 1, params: { n, back } });   // どくん、どくん（数が減るほど、速く強く）
        if (back) this.playSE?.('insultGiggle', { gain: 0.6 });
      }
    }
    if (st.hold || (st.tense && !st.counts)) {
      st.hbAcc += dt;
      if (st.hbAcc >= (st.hold ? 0.62 : 0.8)) {
        st.hbAcc = 0;
        c.pulse = 1;
        this.playSE?.('lowMpHeartbeat', { gain: 0.8 });
      }
    }
  }

  close() {
    const c = this.cur;
    if (!c || c.closing) return;
    c.closing = true;
    this.onEnd?.();
  }

  /** 何も呼ばずに消す（敗北など） */
  clear() {
    this.cur = null;
  }

  /** 一枚絵の並び（画面の座標）。縦横比で幅が変わるので、描くときと同じ計算をする */
  layout() {
    const c = this.cur;
    if (!c) return null;
    const { logicalWidth: W, logicalHeight: H } = this.B.render;
    const n = c.images.length;
    const F = this.B.solo.charmFocus;
    if (n > 1) return this.layoutPanels(c, W, H, F);
    const k = c.zoom * (1 + 0.025 * c.pulse) * (1 + (F.zoom - 1) * c.focus);
    const ph = H * 0.96 * k;
    const gap = 10;
    const widths = c.images.map((img) => (img ? (ph * (img.width / img.height)) : ph * 0.6));
    const total = widths.reduce((s, w) => s + w, 0) + gap * (n - 1);
    let x = W / 2 - total / 2;
    let y = H * 0.5 - ph * 0.46;
    const boxes = widths.map((w) => {
      const b = { x, w, y, h: ph, clipX: 0, clipW: W };
      x += w + gap;
      return b;
    });
    // チャームポイント（先頭の子）を、画面の中心の少し上へ寄せる
    let charm = null;
    const pt = c.points[0];
    if (pt && c.images[0]) {
      const b = boxes[0];
      const f = charmFocus(pt);   // 口・手は、部位の位置へ寄る
      const px = b.x + f.fx * b.w;
      const py = b.y + f.fy * b.h;
      const ox = (W / 2 - px) * c.focus;
      const oy = (H * F.centerY - py) * c.focus;
      for (const bb of boxes) { bb.x += ox; bb.y += oy; }
      y += oy;
      const img = c.images[0];
      const side = Math.min(img.width, img.height) / Math.max(1, pt.zoom ?? 2);
      charm = { x: px + ox, y: py + oy, r: Math.max(40, Math.min(90, (side * b.w) / img.width * 0.35)) };
    }
    return { boxes, total, ph, y, W, H, charm, charms: [charm] };
  }

  /**
   * 連携技（二人以上）：一人ずつ自分の枠に収め、枠の中で、その子自身のチャームポイントへ寄る
   * （並び全体を拡大すると、相方が画面の外へはみ出し、主役の絵も切れてしまうため）
   */
  layoutPanels(c, W, H, F) {
    const n = c.images.length;
    const gap = 10;
    const k = c.zoom * (1 + 0.025 * c.pulse);
    let ph = H * 0.96 * k;
    const ratio = c.images.map((img) => (img ? img.width / img.height : 0.6));
    const room = W - 40 - gap * (n - 1);
    const sum = ratio.reduce((s, r) => s + r, 0) * ph;
    const fit = sum > room ? room / sum : 1;   // 枠は画面に収める
    const widths = ratio.map((r) => r * ph * fit);
    const total = widths.reduce((s, w) => s + w, 0) + gap * (n - 1);
    ph *= fit;
    const y = H * 0.5 - ph * 0.46;
    const z = 1 + (F.zoom - 1) * c.focus;
    let x = W / 2 - total / 2;
    const boxes = [];
    const charms = [];
    widths.forEach((w, i) => {
      const pt = c.points[i];
      const img = c.images[i];
      const b = { x, w, y, h: ph, clipX: x, clipW: w };
      if (pt && img) {
        // 寄る前の部位の位置 → 枠の中心（少し上）へ
        const f = charmFocus(pt);   // 口・手は、部位の位置へ寄る
        const px0 = x + f.fx * w;
        const py0 = y + f.fy * ph;
        const tx = px0 + (x + w / 2 - px0) * c.focus;
        const ty = py0 + (H * F.centerY - py0) * c.focus;
        b.x = tx - f.fx * w * z;
        b.y = ty - f.fy * ph * z;
        b.w = w * z;
        b.h = ph * z;
        const side = Math.min(img.width, img.height) / Math.max(1, pt.zoom ?? 2);
        charms.push({ x: tx, y: ty, r: Math.max(34, Math.min(80, (side * b.w) / img.width * 0.35)) });
      } else charms.push(null);
      boxes.push(b);
      x += w + gap;
    });
    return { boxes, total, ph, y, W, H, charm: charms[0], charms };
  }

  /** その子の一枚絵の上の、ポップアップを出す位置（画面の座標）。少しずつばらす */
  anchorFor(unit) {
    const c = this.cur;
    if (!c || c.closing) return null;
    const i = c.info.units.indexOf(unit);
    if (i < 0) return null;
    const L = this.layout();
    // チャームポイントで吸っているときは、その部位のまわりに
    const ch = L.charms[i];
    if (ch && c.focus > 0.3) {
      const a = Math.random() * Math.PI * 2;
      const r = ch.r * (0.9 + Math.random() * 0.8);
      return { x: Math.max(60, Math.min(L.W - 60, ch.x + Math.cos(a) * r)), y: Math.max(60, Math.min(L.H - 200, ch.y + Math.sin(a) * r * 0.7 - 30)) };
    }
    const b = L.boxes[i];
    const cx = Math.max(60, Math.min(L.W - 60, (b.clipW >= L.W ? b.x + b.w / 2 : b.clipX + b.clipW / 2)));
    return { x: cx + (Math.random() - 0.5) * Math.min(220, b.w * 0.6), y: L.H * 0.2 + Math.random() * L.H * 0.22 };
  }

  /** マップの上、エフェクト（経験値のポップアップ）の下に描く */
  draw(g) {
    const c = this.cur;
    if (!c) return;
    const { logicalWidth: W, logicalHeight: H } = this.B.render;
    const a = c.fade;
    const st = c.steps[c.index];
    g.save();
    // 端はマップが見えるよう、中央だけ暗くする
    const veil = g.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.62);
    veil.addColorStop(0, `rgba(20, 2, 18, ${0.78 * a})`);
    veil.addColorStop(1, `rgba(20, 2, 18, ${0.25 * a})`);
    g.fillStyle = veil;
    g.fillRect(0, 0, W, H);
    // 一枚絵（中央）。脈打ち・寄り・部位ごとの動き（チャームポイントを中心に）
    const L = this.layout();
    const { total } = L;
    const k = !st ? 0 : st.kind === 'peak' ? 1 : st.kind === 'tease' ? (st.hold || st.away ? 0.04 : st.k ?? 0.35) : st.kind === 'after' ? 0.12 : 0;
    const motions = c.info.units.map((u, i) => charmMotion(c.info.attrs?.[i] ?? c.info.attr, c.t + i * 0.37, k, c.kick));
    g.globalAlpha = a;
    c.images.forEach((img, i) => {
      const b = L.boxes[i];
      // 一人きりなら一枚絵そのものの幅、連携技ならその子の枠
      const solo = b.clipW >= W;
      const x = solo ? b.x : b.clipX;
      const w = solo ? b.w : b.clipW;
      if (img) {
        g.save();
        // 左右の端をぼかして、マップに溶かす
        g.beginPath();
        g.rect(x, Math.max(0, solo ? b.y : L.y), w, H);
        g.clip();
        const m = motions[i];
        const pv = L.charms[i] ?? { x: b.x + b.w / 2, y: b.y + b.h / 2 };
        g.save();
        g.translate(pv.x + m.dx, pv.y + m.dy);
        g.rotate(m.rot);
        g.scale(m.sx, m.sy);
        g.translate(-pv.x, -pv.y);
        g.drawImage(img, b.x, b.y, b.w, b.h);
        g.restore();
        const fadeW = Math.min(90, w * 0.2);
        const lg = g.createLinearGradient(x, 0, x + fadeW, 0);
        lg.addColorStop(0, 'rgba(20, 2, 18, 1)');
        lg.addColorStop(1, 'rgba(20, 2, 18, 0)');
        g.fillStyle = lg;
        g.globalAlpha = a * 0.85;
        g.fillRect(x, 0, fadeW, H);
        const rg = g.createLinearGradient(x + w - fadeW, 0, x + w, 0);
        rg.addColorStop(0, 'rgba(20, 2, 18, 0)');
        rg.addColorStop(1, 'rgba(20, 2, 18, 1)');
        g.fillStyle = rg;
        g.fillRect(x + w - fadeW, 0, fadeW, H);
        g.restore();
      }
    });
    g.globalAlpha = 1;
    // チャームポイントで吸う：部位が光って脈打ち、吸い込まれていく経験値
    if (c.focus > 0.05) {
      L.charms.forEach((ch, i) => {
        if (!ch) return;
        const m = motions[i] ?? { dx: 0, dy: 0, sx: 1 };
        this.drawCharmDrain(g, c, { ...ch, x: ch.x + m.dx, y: ch.y + m.dy, r: ch.r * m.sx }, W, H, a);
      });
    }
    // 最後のドレインの溜め：まわりが暗くなり、チャームポイントだけが浮かぶ
    if (c.final) {
      const q = c.final.phase === 'charge' ? clamp01(c.final.age / Math.max(0.1, c.final.sec)) : 1;
      const ch = L.charms.find(Boolean);
      const cx = ch ? ch.x : W / 2;
      const cy = ch ? ch.y : H / 2;
      const vg = g.createRadialGradient(cx, cy, (ch?.r ?? 120) * 0.9, cx, cy, W * 0.7);
      vg.addColorStop(0, 'rgba(20, 2, 18, 0)');
      vg.addColorStop(1, `rgba(20, 2, 18, ${(0.55 * q * a).toFixed(3)})`);
      g.fillStyle = vg;
      g.fillRect(0, 0, W, H);
    }
    // 流れの型：止める段は、まわりが暗くなり、縁がピンクに脈打つ（いまにも出そう）
    if (st?.hold || st?.tense) {
      const beat = (st.hold ? 0.5 : 0.3) + (st.hold ? 0.5 : 0.35) * c.pulse;
      const vg = g.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.45, W * 0.7);
      vg.addColorStop(0, 'rgba(255, 45, 134, 0)');
      vg.addColorStop(1, `rgba(255, 45, 134, ${(0.28 * beat * a).toFixed(3)})`);
      g.fillStyle = vg;
      g.fillRect(0, 0, W, H);
    }
    // その子の色の縁の光
    g.fillStyle = `${c.th.main}${Math.round(40 * a * (0.5 + 0.5 * c.pulse)).toString(16).padStart(2, '0')}`;
    g.fillRect(0, 0, W, 6);
    g.fillRect(0, H - 6, W, 6);
    // 責めの言葉（一枚絵の横で弾む）
    if (c.sfx) {
      const t = c.sfx.age;
      const s = 1 + 0.25 * Math.max(0, 1 - t * 4);
      g.save();
      const strong = Boolean(c.sfx.count) || isStrongText(c.sfx.text);   // 2026-12-16：桃色のオノマトペの書体。絶頂の言葉は太い書体で
      g.font = `${c.sfx.count ? 64 : 40}px ${strong ? FONT.strong : FONT.sfx}`;
      // 一枚絵の右横。長い言葉（最後の一滴まで……）でも、画面からはみ出さないように
      const tw = g.measureText(c.sfx.text).width * s;
      const tx = Math.max(24, Math.min(W / 2 + total / 2 + 30, W - tw - 24));
      g.translate(tx, H * 0.36 - 10 * Math.min(1, t));
      g.scale(s, s);
      g.globalAlpha = a * clamp01(2 - t * 0.6);
      drawOnoma(g, c.sfx.text, 0, 0, { size: c.sfx.count ? 56 : 40, strong, align: 'left' });
      g.restore();
    }
    // 流れの型：「経験値が濃くなる」の札（上の中央で、ふわっと出て消える）
    if (c.tag && c.tag.age < 1.8) {
      const t = c.tag.age;
      g.save();
      g.globalAlpha = a * clamp01(t * 5) * clamp01((1.8 - t) * 2.5);
      g.font = `900 ${c.tag.big ? 28 : 22}px ${this.B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(40, 0, 30, 0.9)';
      const ty = H * 0.13 - 14 * clamp01(t);
      g.strokeText(`とろっ……♡ ${c.tag.text}`, W / 2, ty);
      g.fillStyle = c.tag.big ? '#ff2d86' : '#ffb347';
      g.fillText(`とろっ……♡ ${c.tag.text}`, W / 2, ty);
      g.restore();
    }
    // 見出し（C・D）
    if (c.caption) {
      g.save();
      g.globalAlpha = a;
      g.font = `900 34px ${this.B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 7;
      g.strokeStyle = 'rgba(40, 0, 30, 0.9)';
      const cy = H - 118 - 22 - 44;   // 台詞の枠のすぐ上（上の方は、経験値のポップアップが重なる）
      g.strokeText(c.caption, W / 2, cy);
      g.fillStyle = '#ff6fb5';
      g.fillText(c.caption, W / 2, cy);
      g.restore();
    }
    // 台詞（下）
    if (st) this.drawLine(g, c, st, W, H, a);
    // 絶頂の閃光
    if (c.flash > 0) {
      g.fillStyle = `rgba(255, 255, 255, ${0.8 * c.flash * c.flash})`;
      g.fillRect(0, 0, W, H);
    }
    g.restore();
  }

  /** チャームポイントのドレイン：部位の光・縮んでいく輪・下から吸い込まれていく光とハート */
  drawCharmDrain(g, c, p, W, H, a) {
    const t = performance.now() / 1000;
    const beat = 0.5 + 0.5 * Math.sin(t * 6);
    const k = c.focus * a;
    g.save();
    g.globalCompositeOperation = 'lighter';
    // 部位の光（吸うたびに強く）
    const gr = p.r * (1 + 0.15 * beat + 0.35 * Math.min(1, c.glow));
    const rg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
    rg.addColorStop(0, `rgba(255, 220, 240, ${(0.16 * k * (0.4 + Math.min(1, c.glow))).toFixed(3)})`);
    rg.addColorStop(0.45, `rgba(255, 90, 170, ${(0.14 * k * (0.5 + Math.min(1, c.glow))).toFixed(3)})`);
    rg.addColorStop(1, 'rgba(255, 79, 163, 0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(p.x, p.y, gr, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = 'source-over';
    // 縮んでいく輪（吸い込み）
    for (const s of c.sucks) {
      const q = s.age / s.life;
      g.globalAlpha = k * (1 - q) * 0.9;
      g.strokeStyle = c.th.main;
      g.lineWidth = 3 + 5 * (1 - q);
      g.beginPath();
      g.arc(p.x, p.y, Math.max(4, s.r0 * (1 - q) + p.r * 0.2 * q), 0, Math.PI * 2);
      g.stroke();
    }
    // 下（主人公の側）から、部位へ吸い込まれていく光とハート
    for (const s of c.streams) {
      if (s.age < 0) continue;
      const q = Math.min(1, s.age / s.life);
      const e = q * q;   // 吸い込まれるほど速く
      const x0 = W / 2 + s.sx;
      const y0 = H + s.sy;
      const mx = (x0 + p.x) / 2 + s.bend;
      const my = (y0 + p.y) / 2;
      const x = (1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * mx + e * e * p.x;
      const y = (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * my + e * e * p.y;
      g.globalAlpha = k * Math.min(1, (1 - q) * 3) * 0.95;
      g.fillStyle = s.heart ? c.th.main : '#c8a2ff';
      const sz = s.size * (1 - 0.6 * e);
      if (s.heart) {
        g.beginPath();
        g.moveTo(x, y + sz * 0.9);
        g.bezierCurveTo(x - sz * 1.3, y + sz * 0.1, x - sz * 0.9, y - sz * 0.9, x, y - sz * 0.35);
        g.bezierCurveTo(x + sz * 0.9, y - sz * 0.9, x + sz * 1.3, y + sz * 0.1, x, y + sz * 0.9);
        g.fill();
      } else {
        g.beginPath();
        g.arc(x, y, sz * 0.6, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  drawLine(g, c, st, W, H, a) {
    const font = this.B.ui.fontFamily;
    const boxW = Math.min(980, W - 120);
    const boxH = 118;
    const bx = (W - boxW) / 2;
    const by = H - boxH - 22;
    g.globalAlpha = a;
    g.fillStyle = 'rgba(24, 4, 24, 0.86)';
    g.strokeStyle = c.th.main;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(bx, by, boxW, boxH, 18);
    g.fill();
    g.stroke();
    // 名前の札
    const name = st.speaker ? `${st.speaker}（加勢）` : c.info.units.map((u) => u.name).join(' × ');
    g.font = `bold 18px ${font}`;
    const nw = g.measureText(name).width + 28;
    g.fillStyle = c.th.main;
    g.beginPath();
    g.roundRect(bx + 22, by - 16, nw, 30, 12);
    g.fill();
    g.fillStyle = '#2a0820';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(name, bx + 36, by - 1);
    // 台詞（折り返す）。最後のドレインの間は、その子の「最後の一滴まで」の台詞
    const text = st.kind === 'peak' && c.final?.line ? c.final.line : st.text;
    const strongL = isStrongText(text);   // 2026-12-16：女の子の言葉は丸ゴシック。絶頂の言葉は大きめ・桃色
    g.font = `bold ${strongL ? 30 : 26}px ${FONT.speech}`;
    g.fillStyle = strongL ? '#ffc4e6' : '#fff';
    // もう括弧のついた文（組み合わせの専用イベント：台詞「」・地の文（））は、そのまま
    const lines = wrap(g, /^[「（]/.test(text ?? '') ? text : `「${text}」`, boxW - 64);
    const lh = strongL ? 40 : 36;
    const top = by + boxH / 2 - ((lines.length - 1) * lh) / 2 + 4;
    lines.slice(0, 3).forEach((ln, i) => g.fillText(ln, bx + 32, top + i * lh));
    // 送りの印
    if (st.kind !== 'peak') {
      g.font = `14px ${font}`;
      g.fillStyle = 'rgba(255, 214, 236, 0.75)';
      g.textAlign = 'right';
      g.fillText('クリック / Enter ▼', bx + boxW - 20, by + boxH - 16);
    }
    g.globalAlpha = 1;
  }
}

function wrap(g, text, maxW) {
  const out = [];
  let line = '';
  for (const ch of text) {
    if (g.measureText(line + ch).width > maxW && line) {
      out.push(line);
      line = ch;
    } else line += ch;
  }
  if (line) out.push(line);
  return out;
}
