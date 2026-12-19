// File: src/ui/hipDropFx.js
// ヒップドロップの保健の先生（2026-12-19。battle/girls/academy/hipDropNurse.js）の HUD の演出：
//   白いナース服のお尻（後ろ姿。腰にエプロンの大きなリボン）が、画面の上の外から、まっすぐ落ちてきて（落ちる先の影と、縦のすじ）、左下の 2 つのオーブに、どすん。
//   座っているあいだ、お尻が、手前の管を、画面へ押しつける（管のふちに、お尻がかぶって、押しあう影）。
//   落ちた瞬間、2 つのオーブがむぎゅっとつぶれて、しぶきのように雫が飛び散る。そのあと、座ったまま、ぐりぐり（左右にひねる。そのたびに雫）。
//   座り終える・離れる・倒すと、お尻が上がって消える。空振りは、オーブの右へ落ちて、しりもち。
//   管は、お尻の手前に立ったまま（濃さのゲージは隠さない）。
//   お尻の絵（hip_drop・hip_drop_press。docs/fx/motion-prompts.md の 11-4）が届いたら、それを貼る。無いあいだは、コードの絵。管が約 13cm：お尻は、遠近で小さめ（2 つのオーブに、ちょうどまたがる幅）
import { drawFxAt, drawFxMorph, fxImg } from './fxImages.js';

fxImg('hip_drop'); fxImg('hip_drop_press');   // 先に読みこむ
import { PINK, Bits, clamp01, easeOut, hill, pill, rgba, wobble } from './academyParts.js';

const DRESS = { light: '#ffffff', mid: '#fdf1f6', shade: '#f0d3e2', deep: '#dba9c6', line: 'rgba(196, 120, 160, 0.6)' };
const FALL = 0.5;       // 落ちてくる時間（2026-12-20：0.26 → 0.5。画面の上の外から、目で追える速さで）
const DROP = 560;       // 落ちはじめの高さ（座る所から、上へ。画面の上の外）
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };

export class HipDropFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;       // 座っている
    this.k = 0;            // 見えぐあい
    this.t = 0;
    this.color = '#ff8fc0';
    this.left = 0;
    this.fall = null;      // { t, sit }：落ちてくる
    this.impact = 0;       // どすん（1 → 0）
    this.grind = 0;        // ぐりぐり（1 → 0）
    this.side = 1;
    this.bounce = null;    // { t }：座らずに、はずんで上がる
    this.miss = null;      // { t }：空振り
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || Boolean(this.fall) || Boolean(this.bounce) || Boolean(this.miss) || this.impact > 0.01 || this.bits.length > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: hipDrop。phase：drop・grind・miss・off） */
  event({ phase, color = null, left = null, sit = true, again = false }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (phase === 'drop') {
      if (again && this.on) { this.impact = 1; this.splash(9); }   // 座ったまま、もう一回 はずむ
      else { this.fall = { t: 0, sit: Boolean(sit) }; this.bounce = null; this.miss = null; }
      if (sit) this.on = true;
    } else if (phase === 'grind') { this.grind = 1; this.side = -this.side; this.splash(3); }
    else if (phase === 'miss') { this.miss = { t: 0 }; this.on = false; }
    else if (phase === 'off') { this.on = false; }
  }

  /** しぶき：お尻とオーブのあいだから、外・上へ */
  splash(n) {
    const A = this.at;
    if (!A) return;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const a = -Math.PI / 2 + side * (0.35 + Math.random() * 0.95);
      const sp = 90 + Math.random() * 150;
      this.bits.add({ kind: i % 4 === 3 ? 'heart' : 'drop', x: A.cx + side * A.w * (0.12 + Math.random() * 0.36), y: A.top + 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 420, life: 0.7 + Math.random() * 0.4, size: 2.8 + Math.random() * 2.4, color: i % 3 ? '#fff6fb' : PINK.soft });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    if (this.fall) {
      this.fall.t += dt;
      this.k = 1;
      if (this.fall.t >= FALL) {
        this.impact = 1;
        this.splash(12);
        if (!this.fall.sit) this.bounce = { t: 0 };
        this.fall = null;
      }
    } else if (this.bounce) {
      if ((this.bounce.t += dt) > 0.5) { this.bounce = null; this.k = 0; }
    } else this.k = clamp01(this.k + (this.on ? 4 : -3.2) * dt);
    this.impact = Math.max(0, this.impact - dt * 2.2);
    this.grind = Math.max(0, this.grind - dt * 1.5);
    if (this.miss && (this.miss.t += dt) > 0.9) this.miss = null;
    this.bits.update(dt);
  }

  /** 2 つのオーブ：どすんで、むぎゅっとつぶれる。座られているあいだ、少し平たい。ぐりぐりで、左右にこねられる */
  squash() {
    const sit = this.fall || this.bounce ? 0 : this.k;
    const hit = this.impact > 0 ? wobble(1 - this.impact, 3.2) : 0;
    const gr = this.grind > 0 ? Math.sin((1 - this.grind) * Math.PI * 3) * this.grind : 0;
    if (!(sit > 0.001) && !hit && !gr) return ONE;
    const press = 0.07 * sit + 0.17 * hit;
    return { sx: 1 + press * 0.55, sy: 1 - press, dx: 3.5 * gr * this.side, dy: 2.5 * sit + 5 * Math.max(0, hit) };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, tube?: { x: number, y: number, w: number, h: number }, join?: { x: number, y: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, tube = null, join = null, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    const cx = (level.x + web.x) / 2;
    const w = (web.x + web.r) - (level.x - level.r);      // 2 つのオーブに またがる幅
    const top = Math.min(level.y - level.r, web.y - web.r);
    this.at = { cx, w, top };
    const R = w * 0.27;                                    // ほっぺの丸み
    const seatY = top - R * 0.42;                          // 座ったときの、ほっぺのまん中
    if (this.k > 0.01 || this.fall || this.bounce) {
      let y = seatY;
      let a = this.k;
      let sq = 0;
      let falling = 0;   // 落ちている速さ（0〜1。すじの長さ）
      if (this.fall) { const u = clamp01(this.fall.t / FALL); y = seatY - DROP * (1 - u * u); a = 1; falling = u; }   // 上から、まっすぐ、加速して落ちる（薄く出すのを、やめた：どこから来たか、分からなかった）
      else if (this.bounce) { const u = this.bounce.t / 0.5; y = seatY - 70 * easeOut(u); a = clamp01(1 - (u - 0.4) / 0.6); }
      else y = seatY - (1 - easeOut(this.k)) * 60;
      if (this.impact > 0) sq = wobble(1 - this.impact, 3.2);
      const gr = this.grind > 0 ? Math.sin((1 - this.grind) * Math.PI * 3) * this.grind : 0;
      // 落ちてくる先の影（オーブの上。近づくほど、濃く・大きく）と、落ちる向きのすじ（お尻の上に、縦の線）
      if (falling > 0) {
        g.save();
        g.globalAlpha *= 0.15 + 0.45 * falling;
        g.fillStyle = 'rgba(60, 10, 44, 1)';
        g.beginPath();
        g.ellipse(cx, top + 6, w * (0.2 + 0.26 * falling), 5 + 7 * falling, 0, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
        g.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const lx = cx + (i - 3) * R * 0.52;
          const len = (70 + 60 * ((i * 37) % 5) / 4) * (0.4 + falling);
          const y0 = y - R * 1.2 - 10 - ((i * 53) % 30);
          const sg = g.createLinearGradient(0, y0 - len, 0, y0);
          sg.addColorStop(0, 'rgba(255, 255, 255, 0)');
          sg.addColorStop(1, rgba(i % 2 ? this.color : '#ffffff', 0.75));
          g.strokeStyle = sg;
          g.lineWidth = i % 2 ? 2.4 : 1.6;
          g.beginPath();
          g.moveTo(lx, y0 - len);
          g.lineTo(lx, y0);
          g.stroke();
        }
        g.restore();
      }
      // 管は、お尻の手前に立つ（彼女は、管のすぐ後ろで、2 つのオーブに座る）：管のところだけ、お尻を描かない。濃さのゲージは、座られていても読める。
      //   座っているあいだは、お尻が、管を、画面へ押しつける（2026-12-20）：管のふちに、お尻の肉が、少しかぶる
      const sitK = this.fall || this.bounce ? 0 : easeOut(this.k);
      g.save();
      if (tube) {
        const m = 3 - 8 * sitK - 3 * Math.max(0, sq);
        const tb = tube.y + tube.h + 2;                       // 管の底
        const jb = Math.max(tb, (join?.y ?? tb) + 9);          // 口金と、枝管の合わさる所
        g.beginPath();
        g.rect(-4000, -4000, 8000, 8000);
        g.roundRect(tube.x - m, tube.y - 10, tube.w + m * 2, tb - tube.y + 10, [tube.w / 2 + m, tube.w / 2 + m, 4, 4]);
        if (jb > tb) g.roundRect(tube.x + tube.w / 2 - 10, tb, 20, jb - tb, [0, 0, 8, 8]);
        g.clip('evenodd');
      }
      this.drawHips(g, cx + gr * 5 * this.side, y + 4 * Math.max(0, sq), R, w, a, 0.07 * gr * this.side, sq);
      g.restore();
      // 押しつけられた管：お尻の高さのあいだ、管のふちに、押しあう影と、彼女の色の光。管の面に、押しつぶされた白い照り
      if (tube && sitK > 0.05) {
        const y0 = Math.max(tube.y + 6, y - R * 1.0);
        const y1 = Math.min(tube.y + tube.h, y + R * 0.95);
        if (y1 > y0) {
          g.save();
          g.globalAlpha *= sitK * a;
          for (const sd of [-1, 1]) {
            const ex = cx + sd * (tube.w / 2 - 5);
            const eg = g.createLinearGradient(ex, 0, ex + sd * 10, 0);
            eg.addColorStop(0, 'rgba(70, 12, 44, 0.7)');
            eg.addColorStop(1, 'rgba(70, 12, 44, 0)');
            g.fillStyle = eg;
            g.fillRect(Math.min(ex, ex + sd * 10), y0, 10, y1 - y0);
            g.strokeStyle = rgba(this.color, 0.9);
            g.lineWidth = 1.4;
            g.beginPath();
            g.moveTo(ex, y0 + 4);
            g.lineTo(ex, y1 - 4);
            g.stroke();
          }
          const pg = g.createLinearGradient(0, y0, 0, y1);
          pg.addColorStop(0, 'rgba(255, 255, 255, 0)');
          pg.addColorStop(0.5, `rgba(255, 255, 255, ${0.16 + 0.2 * Math.max(0, sq) + 0.1 * Math.abs(gr)})`);
          pg.addColorStop(1, 'rgba(255, 255, 255, 0)');
          g.fillStyle = pg;
          g.fillRect(cx - tube.w / 2 + 5, y0, tube.w - 10, y1 - y0);
          g.restore();
        }
      }
      // どすんの波紋（桃色の輪）
      if (this.impact > 0.02) {
        const u = 1 - this.impact;
        g.save();
        g.globalAlpha *= (1 - u) * 0.8;
        g.strokeStyle = rgba(this.color, 0.9);
        g.lineWidth = 2.4;
        g.beginPath();
        g.ellipse(cx, top + 6, w * (0.3 + 0.42 * u), 8 + 16 * u, 0, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
    }
    // 空振り：オーブの右へ落ちて、しりもち
    if (this.miss) {
      const u = this.miss.t / 0.9;
      const fallU = clamp01(this.miss.t / FALL);
      const y = web.y + web.r * 0.2 - DROP * (1 - fallU * fallU) - 12 * hill(clamp01((this.miss.t - FALL) / 0.3));
      this.drawHips(g, web.x + web.r + w * 0.55, y, R, w, clamp01(1 - (u - 0.6) / 0.4), 0, 0);
    }
    this.bits.draw(g);
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `ヒップドロップ（あと ${Math.max(0, this.left)}）`, color: this.color, font: this.font });
  }

  /**
   * 白いナース服のお尻（後ろ姿）。(cx, cy)：2 つのほっぺのまん中。R：ほっぺの丸み。上（腰から上）は、薄く消える。
   *   sq：どすんの、つぶれ（＋で平たく）
   */
  drawHips(g, cx, cy, R, w, alpha, tilt, sq) {
    if (!(alpha > 0.01)) return;
    const flat = 1 - 0.1 * Math.max(0, sq);
    const wide = 1 + 0.07 * Math.max(0, sq);
    g.save();
    g.globalAlpha *= alpha;
    g.translate(cx, cy);
    g.rotate(tilt);
    g.scale(wide, flat);
    const half = R * 1.9;
    const art = fxImg('hip_drop');
    if (art) {   // 届いた絵：枠の下のまん中を、お尻の下のふちのまん中に。高さは、コードの絵と同じ（腰の上で、薄く消える）
      g.shadowColor = rgba(this.color, 0.65);
      g.shadowBlur = 10;
      // 768×768。お尻の幅 660px を、コードの絵の幅（R × 4）に。下のふちのまん中（座った形は、下のふちが 42px 高い）を、お尻の下に合わせる
      const press = fxImg('hip_drop_press');
      drawFxMorph(g, art, press, clamp01(sq), (m) => drawFxAt(g, m, 0, R * 1.05, (R * 4) / 660, 383, m === press ? 716 : 758));
      g.restore();
      return;
    }
    // 腰から上（薄く消える）
    const body = () => {
      g.beginPath();
      g.moveTo(-R * 0.98, -R * 2.5);
      g.bezierCurveTo(-R * 1.02, -R * 1.7, -half * 1.02, -R * 1.1, -half, -R * 0.1);
      g.bezierCurveTo(-half * 0.98, R * 0.7, -R * 1.2, R * 1.05, -R * 0.9, R * 1.04);
      g.quadraticCurveTo(0, R * 0.78, R * 0.9, R * 1.04);
      g.bezierCurveTo(R * 1.2, R * 1.05, half * 0.98, R * 0.7, half, -R * 0.1);
      g.bezierCurveTo(half * 1.02, -R * 1.1, R * 1.02, -R * 1.7, R * 0.98, -R * 2.5);
      g.closePath();
    };
    const fade = g.createLinearGradient(0, -R * 2.5, 0, R * 1.05);
    fade.addColorStop(0, rgba(DRESS.mid, 0));
    fade.addColorStop(0.3, rgba(DRESS.mid, 1));
    fade.addColorStop(1, rgba(DRESS.shade, 1));
    body();
    g.shadowColor = rgba(this.color, 0.65);
    g.shadowBlur = 12;
    g.fillStyle = fade;
    g.fill();
    g.shadowBlur = 0;
    g.save();
    body();
    g.clip();
    // ほっぺ（薄い白い布ごしの、まるみ）
    for (const s of [-1, 1]) {
      const bx = s * R * 0.9;
      const gr = g.createRadialGradient(bx - R * 0.3, -R * 0.42, R * 0.1, bx, 0, R * 1.1);
      gr.addColorStop(0, DRESS.light);
      gr.addColorStop(0.5, DRESS.mid);
      gr.addColorStop(0.88, DRESS.shade);
      gr.addColorStop(1, DRESS.deep);
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(bx, 0, R * 1.02, R * 1.05, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.75)';
      g.beginPath();
      g.ellipse(bx - R * 0.3, -R * 0.48, R * 0.26, R * 0.12, -0.6, 0, Math.PI * 2);
      g.fill();
    }
    // まん中の縫い目と、布のしわ
    g.strokeStyle = DRESS.line;
    g.lineCap = 'round';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -R * 0.9);
    g.quadraticCurveTo(R * 0.04, 0, 0, R * 0.9);
    g.stroke();
    g.lineWidth = 1;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(s * R * 0.2, -R * 0.74);
      g.quadraticCurveTo(s * R * 0.6, -R * 0.84, s * R * 1.1, -R * 0.62);
      g.stroke();
      g.beginPath();
      g.moveTo(s * R * 0.34, R * 0.82);
      g.quadraticCurveTo(s * R * 0.9, R * 1.0, s * R * 1.5, R * 0.6);
      g.stroke();
    }
    // すその桃色のふち
    g.strokeStyle = rgba(this.color, 0.85);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-half, R * 0.62);
    g.quadraticCurveTo(-R * 0.9, R * 1.14, 0, R * 0.86);
    g.quadraticCurveTo(R * 0.9, R * 1.14, half, R * 0.62);
    g.stroke();
    g.restore();
    // 腰の、エプロンの大きなリボン
    const by = -R * 1.12;
    g.fillStyle = '#ffffff';
    g.strokeStyle = DRESS.line;
    g.lineWidth = 1;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, by);
      g.bezierCurveTo(s * R * 0.3, by - R * 0.5, s * R * 0.86, by - R * 0.46, s * R * 0.8, by);
      g.bezierCurveTo(s * R * 0.86, by + R * 0.4, s * R * 0.3, by + R * 0.32, 0, by);
      g.fill();
      g.stroke();
      // たれた帯
      g.beginPath();
      g.moveTo(s * R * 0.05, by + R * 0.05);
      g.quadraticCurveTo(s * R * 0.34, by + R * 0.5, s * R * 0.24, by + R * 0.86);
      g.lineTo(s * R * 0.46, by + R * 0.8);
      g.quadraticCurveTo(s * R * 0.5, by + R * 0.4, s * R * 0.16, by);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.fillStyle = this.color;
    g.beginPath();
    g.arc(0, by, R * 0.12, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}
