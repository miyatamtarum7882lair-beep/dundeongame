// File: src/ui/soloSceneView.js
// 技で果てる「その子のシーン」の画面。マップと同じキャンバスに描く（端からマップが見える）。
//   中央：その子の一枚絵（連携技なら二人並べる）。下：台詞。上に重なる経験値のポップアップは、いつもの battleFx が描く。
//   見抜き → 責め（3 つ）→ 絶頂（combat.soloPeak。終わるまで待つ）→ 余韻 → 閉じる（combat.soloEnd）
//   時間はゲームの時計で進む（Ctrl の早送りが効く）。クリック / Enter / Space で次の段へ（絶頂の最中は進まない）
import { finisherStyleOf } from '../data/finisherStyles.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export class SoloSceneView {
  /**
   * @param {object} o
   * @param {object} o.B
   * @param {(id: string) => Promise<CanvasImageSource|null>} o.loadPortrait
   * @param {() => void} o.onPeak 「責め」が終わった：絶頂させる
   * @param {() => void} o.onEnd 「余韻」が終わった：閉じる
   * @param {(id: string, opts?: object) => void} o.playSE
   */
  constructor({ B, loadPortrait, onPeak, onEnd, playSE }) {
    Object.assign(this, { B, loadPortrait, onPeak, onEnd, playSE });
    this.cur = null;
  }

  active() {
    return Boolean(this.cur && !this.cur.closing);
  }

  show(info) {
    const S = this.B.solo.sceneSec;
    const lead = info.units[0];
    const sudden = !info.lines.tease;   // C（見とれて果てる）・D（暴発）は、いきなり果てる
    const steps = [
      ...(sudden ? [] : [{ kind: 'see', text: info.lines.see, sec: S.see }]),
      ...(sudden ? [] : info.lines.tease.map((t, i) => ({ kind: 'tease', text: t, sec: S.tease, i }))),
      { kind: 'peak', text: info.lines.peak, sec: Infinity },
      { kind: 'after', text: info.lines.after, sec: info.kind === 'burst' ? S.afterBurst ?? S.after : S.after }
    ];
    const caption = info.kind === 'gaze' ? '触れられてもいないのに……' : info.kind === 'burst' ? '暴発' : null;
    const cur = {
      info, steps, index: -1, age: 0, fade: 0, closing: false, flash: 0, zoom: 1, pulse: 0,
      th: info.theme ?? { main: '#ff4fa3', glow: '#ffd6ec' },
      style: finisherStyleOf(lead.speciesId, { attr: info.attr }),
      images: info.units.map(() => null), sfx: null, caption
    };
    this.cur = cur;
    info.units.forEach((u, i) => {
      void this.loadPortrait(u.speciesId).then((img) => { if (this.cur === cur) cur.images[i] = img; }).catch(() => {});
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
    if (st.kind === 'tease') {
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

  /** 絶頂が終わった（combat の soloClimaxEnd） */
  climaxEnded() {
    const c = this.cur;
    if (c && c.steps[c.index]?.kind === 'peak') this.goto(c.index + 1);
  }

  /** 吸われるたびに、一枚絵が脈打つ */
  onDrain() {
    if (this.cur) this.cur.pulse = 1;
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
    if (c.sfx) c.sfx.age += dt;
    const st = c.steps[c.index];
    if (!st) return;
    const target = st.kind === 'see' ? 1 : st.kind === 'tease' ? 1.04 + 0.04 * (st.i + 1) : st.kind === 'peak' ? 1.18 : 1.06;
    c.zoom += (target - c.zoom) * Math.min(1, dt * 3);
    if (c.age >= st.sec) this.goto(c.index + 1);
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
    const k = c.zoom * (1 + 0.025 * c.pulse);
    const ph = H * 0.96 * k;
    const gap = 10;
    const widths = c.images.map((img) => (img ? (ph * (img.width / img.height)) : ph * 0.6));
    const total = widths.reduce((s, w) => s + w, 0) + gap * (n - 1);
    let x = W / 2 - total / 2;
    const y = H * 0.5 - ph * 0.46;
    const boxes = widths.map((w) => {
      const b = { x, w, y, h: ph };
      x += w + gap;
      return b;
    });
    return { boxes, total, ph, y, W, H };
  }

  /** その子の一枚絵の上の、ポップアップを出す位置（画面の座標）。少しずつばらす */
  anchorFor(unit) {
    const c = this.cur;
    if (!c || c.closing) return null;
    const i = c.info.units.indexOf(unit);
    if (i < 0) return null;
    const L = this.layout();
    const b = L.boxes[i];
    const cx = Math.max(60, Math.min(L.W - 60, b.x + b.w / 2));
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
    // 一枚絵（中央）。脈打ち・寄り
    const L = this.layout();
    const { total, ph, y } = L;
    g.globalAlpha = a;
    c.images.forEach((img, i) => {
      const { x, w } = L.boxes[i];
      if (img) {
        g.save();
        // 左右の端をぼかして、マップに溶かす
        g.beginPath();
        g.rect(x, Math.max(0, y), w, H);
        g.clip();
        g.drawImage(img, x, y, w, ph);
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
    // その子の色の縁の光
    g.fillStyle = `${c.th.main}${Math.round(40 * a * (0.5 + 0.5 * c.pulse)).toString(16).padStart(2, '0')}`;
    g.fillRect(0, 0, W, 6);
    g.fillRect(0, H - 6, W, 6);
    // 責めの言葉（一枚絵の横で弾む）
    if (c.sfx) {
      const t = c.sfx.age;
      const s = 1 + 0.25 * Math.max(0, 1 - t * 4);
      g.save();
      g.translate(W / 2 + total / 2 + 30, H * 0.36 - 10 * Math.min(1, t));
      g.scale(s, s);
      g.globalAlpha = a * clamp01(2 - t * 0.6);
      g.font = `900 40px ${this.B.ui.fontFamily}`;
      g.textAlign = 'left';
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(40, 0, 30, 0.9)';
      g.strokeText(c.sfx.text, 0, 0);
      g.fillStyle = c.th.main;
      g.fillText(c.sfx.text, 0, 0);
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
    const name = c.info.units.map((u) => u.name).join(' × ');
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
    // 台詞（折り返す）
    g.font = `bold 26px ${font}`;
    g.fillStyle = '#fff';
    const lines = wrap(g, `「${st.text}」`, boxW - 64);
    const lh = 36;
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
