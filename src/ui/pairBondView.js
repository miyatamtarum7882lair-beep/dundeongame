// File: src/ui/pairBondView.js
// 敵どうしのこすり合わせの表示。見えている組ごとに、その二人の頭上へ小さく出す（左右の空きには出さない）。
// 二人のチャームポイント（こすり合わせている部位）の一枚絵を丸く切り抜き、進むほど近づいて押し付け合う。
// 口ならキス（顔が重なる）、胸なら押しつぶし合う、尻なら揺れながらこすれる、足・手なら絡み合う。
// 絵は少し透けて（ゲームの邪魔にならないように）、ゲージは透けない。
// カーソルをしばらく合わせると、ぐっと拡大して見とれてしまう（gaze：デメリットは pairBond.gazeTick）。
import { buildCharmCanvas } from './charmCanvas.js';
import { ATTRS } from '../data/enemies.js';

const SIZE = 132;          // 一枚絵の丸の大きさ
const CX = 186;            // 中心（画面左）
const CY = 360;

export class PairBondView {
  /**
   * @param {object} o
   * @param {(id: string) => Promise<CanvasImageSource|null>} o.loadPortrait
   * @param {(speciesId: string, attr: string) => {cx, cy, zoom}} o.getPoint
   * @param {() => object} o.getCharmCfg
   * @param {string} o.fontFamily
   */
  constructor({ loadPortrait, getPoint, getCharmCfg, fontFamily, pulseSec = 4, stages = [], durationSec = 20, cfg = {} }) {
    this.cfg = { scale: 1.5, artAlpha: 0.72, zoomStartSec: 0.5, zoomFullSec: 1.6, zoomMax: 2.0, gazeStartSec: 1.0, ...cfg };
    this.hits = [];            // 組ごとの当たり判定（画面の論理座標の円）
    this.gazeSecs = new Map(); // 組 → カーソルを合わせ続けている秒数
    this.gazePair = null;
    this.pulseSec = pulseSec;
    this.stages = stages;      // 段階の秒数（能力上昇・部位の技の強化）。印の位置は、組ごとの長さで割る
    this.durationSec = durationSec;
    this.marks = stages.map((s) => s / durationSec);
    this.loadPortrait = loadPortrait;
    this.getPoint = getPoint;
    this.getCharmCfg = getCharmCfg;
    this.font = fontFamily;
    this.art = new Map();      // `${speciesId}:${attr}` → canvas | 'loading'
    this.time = 0;
    this.shown = null;         // いま出している組
    this.fade = 0;
  }

  artFor(speciesId, attr) {
    const key = `${speciesId}:${attr}`;
    const hit = this.art.get(key);
    if (hit && hit !== 'loading') return hit;
    if (!hit) {
      this.art.set(key, 'loading');
      void this.loadPortrait(speciesId).then((img) => {
        if (!img) return this.art.delete(key);
        const canvas = buildCharmCanvas(img, this.getPoint(speciesId, attr), { ...this.getCharmCfg(), outputPx: 256, centerTransparency: 0 }, 'front');
        this.art.set(key, canvas);
      }).catch(() => this.art.delete(key));
    }
    return null;
  }

  /** カーソルの下にある組（いちばん手前） */
  hitAt(x, y) {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if ((x - h.x) ** 2 + (y - h.y) ** 2 <= h.r * h.r) return h.pair;
    }
    return null;
  }

  /**
   * カーソルを合わせ続けると、拡大して見とれる。enabled が false なら数えない。
   * @returns {{ pair, k:number, sec:number } | null}  k：見とれの深さ 0〜1（gazeStartSec を過ぎてから）
   */
  updateGaze(dt, x, y, enabled) {
    const C = this.cfg;
    const over = enabled ? this.hitAt(x, y) : null;
    for (const [pr, sec] of [...this.gazeSecs]) {
      if (pr === over) continue;
      const ns = Math.min(sec, C.zoomFullSec) - dt * 3;   // 離れると、すっと戻る
      if (ns <= 0) this.gazeSecs.delete(pr);
      else this.gazeSecs.set(pr, ns);
    }
    if (over) this.gazeSecs.set(over, (this.gazeSecs.get(over) ?? 0) + dt);
    const sec = over ? this.gazeSecs.get(over) : 0;
    this.gazePair = over && sec >= C.gazeStartSec ? over : null;
    if (!this.gazePair) return null;
    return { pair: over, sec, k: Math.min(1, (sec - C.gazeStartSec) / Math.max(0.1, C.zoomFullSec - C.gazeStartSec + 1)) };
  }

  zoomOf(pair) {
    const C = this.cfg;
    const sec = this.gazeSecs.get(pair) ?? 0;
    const u = Math.max(0, Math.min(1, (sec - C.zoomStartSec) / Math.max(0.1, C.zoomFullSec - C.zoomStartSec)));
    const sm = u * u * (3 - 2 * u);
    return 1 + (C.zoomMax - 1) * sm;
  }

  // pairs：表示する組（見えているもの）。組ごとに、ふわっと出て消える
  update(dt, pairs) {
    this.time += dt;
    this.fades ??= new Map();
    const set = new Set(pairs ?? []);
    for (const pr of set) {
      if (pr.sharedAttr !== undefined) pr.sharedAge = (pr.sharedAge ?? 0) + dt;
      this.fades.set(pr, Math.min(1, (this.fades.get(pr) ?? 0) + dt * 3));
    }
    for (const [pr, f] of [...this.fades]) {
      if (set.has(pr)) continue;
      const nf = f - dt * 2.5;
      if (nf <= 0) this.fades.delete(pr);
      else this.fades.set(pr, nf);
    }
  }

  /**
   * 組ごとに、その二人の頭上へ小さく出す。anchorOf(pair) → 画面の論理座標 {x, y}（二人の頭の上の真ん中）
   * @param {(unit) => {main, glow, sub}} themeOf @param {(pair) => number} progressOf
   */
  //   marksOf(pair)：段階の印の位置（0〜1）。見とれて長くなった組は、印の位置もずれる
  //   layer：'back' は拡大していない組だけ、'front' は拡大している組だけ（ほかの表示より前面に）、'all' は全部
  draw(g, anchorOf, themeOf, progressOf, remainingOf, marksOf = null, layer = 'all') {
    if (layer !== 'front') this.hits = [];
    if (!this.fades?.size) return;
    const list = [...this.fades].sort((a, b) => (this.gazeSecs.get(a[0]) ?? 0) - (this.gazeSecs.get(b[0]) ?? 0));
    for (const [pair, fade] of list) {
      const zoom = this.zoomOf(pair);
      const zoomed = zoom > 1.01;
      if ((layer === 'back' && zoomed) || (layer === 'front' && !zoomed)) continue;
      const at = anchorOf(pair);
      if (!at) continue;
      const sc = this.cfg.scale;
      // 拡大するのは、チャームポイントの絵とゲージだけ。画面の上にはみ出さないよう、拡大した分だけ下へ
      const y = Math.max(28 + 44 * sc * zoom, at.y - (sc - 1) * 50);
      g.save();
      g.translate(at.x, y);
      g.scale(sc, sc);
      this.drawPair(g, pair, 0, 0, fade, themeOf, progressOf(pair), remainingOf(pair), zoom, marksOf ? marksOf(pair) : this.marks);
      g.restore();
      if (layer !== 'front' || !this.hits.some((h) => h.pair === pair)) this.hits.push({ pair, x: at.x, y, r: 48 * sc * zoom });
    }
  }

  drawPair(g, pair, CX, CY, fade, themeOf, k, remaining, zoom = 1, marks = this.marks) {
    const S = 50;
    const Z = zoom;   // チャームポイントの絵とゲージだけ、この倍率で大きくする
    // 絵は少し透ける。見とれるほど、はっきり見えてくる
    const zk = Math.min(1, (zoom - 1) / Math.max(0.01, this.cfg.zoomMax - 1));
    const artAlpha = this.cfg.artAlpha + (1 - this.cfg.artAlpha) * zk;
    const t = this.time;
    const [attrA, attrB] = pair.attrs;
    const ta = themeOf(pair.a);
    const tb = themeOf(pair.b);
    const artA = this.artFor(pair.a.speciesId, attrA);
    const artB = this.artFor(pair.b.speciesId, attrB);
    const phase = Math.min(1, (pair.pulse ?? 0) / this.pulseSec);
    const impact = Math.exp(-phase * 7);
    const approach = Math.max(0, (phase - 0.7) / 0.3) ** 2;
    const rub = Math.min(1, impact + 0.7 * approach) * 2 - 1 + 0.15 * Math.sin(t * 1.5);
    const gap = 58 - 40 * k;
    let dxA = -gap / 2 - 2 * rub;
    let dxB = gap / 2 + 2 * rub;
    let dyA = 0;
    let dyB = 0;
    let sqA = 1;
    let sqB = 1;
    if (attrA === 'mouth') { dxA += 3 * Math.max(0, rub); dxB -= 3 * Math.max(0, rub); }
    else if (attrA === 'bust') { sqA = 1 - 0.08 * Math.max(0, rub) * (0.5 + k); sqB = 1 - 0.08 * Math.max(0, -rub) * (0.5 + k); }
    else if (attrA === 'hip') { dyA = 3 * Math.sin(t); dyB = -3 * Math.sin(t); }
    else { dyA = 2 * rub; dyB = -2 * rub; }
    g.save();
    g.globalAlpha = fade * artAlpha;
    const beat = 0.5 + 0.5 * Math.pow(Math.max(0, Math.sin(t * (4 + 4 * k))), 3);
    const bg = g.createRadialGradient(CX, CY, 4, CX, CY, 70 * Z);
    bg.addColorStop(0, `rgba(255, 79, 163, ${(0.22 + 0.25 * k + 0.1 * beat + 0.3 * impact).toFixed(3)})`);
    bg.addColorStop(1, 'rgba(255, 79, 163, 0)');
    g.fillStyle = bg;
    g.fillRect(CX - 80 * Z, CY - 70 * Z, 160 * Z, 140 * Z);
    const drawArt = (art, x, y, sq, th, flip) => {
      g.save();
      g.translate(x, y);
      g.scale(flip ? -sq : sq, 1 / Math.max(0.85, sq));
      g.beginPath();
      g.arc(0, 0, S / 2, 0, Math.PI * 2);
      g.save();
      g.clip();
      if (art) g.drawImage(art, -S / 2, -S / 2, S, S);
      else { g.fillStyle = th.main; g.globalAlpha *= 0.4; g.fillRect(-S / 2, -S / 2, S, S); }
      g.restore();
      g.lineWidth = 2;
      g.strokeStyle = th.main;
      g.shadowColor = th.main;
      g.shadowBlur = 6 + 10 * k;
      g.stroke();
      g.restore();
    };
    g.save();
    g.translate(CX, CY);
    g.scale(Z, Z);
    g.translate(-CX, -CY);
    drawArt(artA, CX + dxA, CY + dyA, sqA, ta, false);
    drawArt(artB, CX + dxB, CY + dyB, sqB, tb, true);
    // 加わってきた子たち：両脇から小さく寄り添う
    (pair.extra ?? []).forEach((u, i) => {
      const art = this.artFor(u.speciesId, u.rubAttr ?? attrA);
      const side = i % 2 ? 1 : -1;
      const x = CX + side * (gap / 2 + S * 0.62) - side * 3 * rub;
      const y = CY + 6 + (i > 1 ? 8 : 0);
      g.save();
      g.translate(x, y);
      g.scale(0.78, 0.78);
      g.translate(-x, -y);
      drawArt(art, x, y, 1, themeOf(u), side > 0);
      g.restore();
    });
    // 二人のあいだのハート：チャームポイントが触れ合うところは見せたいので、二つの円の上の隙間に小さく
    const hs = (3 + 5 * k) * (1 + 0.15 * beat + 0.5 * impact) * (pair.twin ? 1.25 : 1);
    g.save();
    g.translate(CX, CY - S * 0.42);
    g.fillStyle = '#ff2d86';
    g.shadowColor = '#ff4fa3';
    g.shadowBlur = 10;
    g.beginPath();
    g.moveTo(0, hs * 0.9);
    g.bezierCurveTo(-hs * 0.2, hs * 0.7, -hs * 1.1, hs * 0.1, -hs * 1.05, -hs * 0.35);
    g.bezierCurveTo(-hs, -hs, -hs * 0.2, -hs * 1.05, 0, -hs * 0.45);
    g.bezierCurveTo(hs * 0.2, -hs * 1.05, hs, -hs, hs * 1.05, -hs * 0.35);
    g.bezierCurveTo(hs * 1.1, hs * 0.1, hs * 0.2, hs * 0.7, 0, hs * 0.9);
    g.fill();
    g.restore();
    g.restore();   // ここまで Z 倍
    for (let i = 0; i < 4 + Math.round(6 * k); i += 1) {
      const ph = (t * (0.5 + 0.4 * k) + i * 0.37) % 1;
      g.globalAlpha = fade * (1 - ph) * 0.9;
      g.fillStyle = i % 2 ? ta.main : tb.main;
      g.font = `bold ${8 + (i % 3) * 2}px ${this.font}`;
      g.textAlign = 'center';
      g.fillText('♥', CX + Math.sin(i * 2.1 + t) * (14 + 18 * ph) * Z, CY - S * 0.42 * Z - ph * 40);   // 上の隙間から立ちのぼる
    }
    g.globalAlpha = fade;   // 文字とゲージは透かさない
    // していること・進み具合
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const verb = attrA === attrB
      ? { mouth: 'キス', bust: '胸の押し付け合い', hip: 'お尻のこすり合わせ', foot: '脚の絡め合い', hand: '恋人つなぎ' }[attrA] ?? 'こすり合わせ'
      : `${ATTRS[attrA]?.label}と${ATTRS[attrB]?.label}`;
    g.font = `bold 11px ${this.font}`;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    const n = 2 + (pair.extra?.length ?? 0);
    const label = `♡ ${verb}${n > 2 ? ` ${n}人がかり` : ''}${pair.twin ? '・双子の共鳴' : ''}${(pair.sameN ?? 0) >= 3 ? '・同じ部位で強化' : ''} ♡`;
    g.strokeText(label, CX, CY - (S / 2) * Z - 10);
    g.fillStyle = '#ffe3f2';
    g.fillText(label, CX, CY - (S / 2) * Z - 10);
    const bw = 84 * Z;
    const bh = 5 * Math.sqrt(Z);
    const bx = CX - bw / 2;
    const by = CY + (S / 2) * Z + 6;
    const r = bh / 2;
    const pill = (x, w) => {
      g.beginPath();
      g.moveTo(x + r, by);
      g.lineTo(x + Math.max(r, w - r), by);
      g.arc(x + Math.max(r, w - r), by + r, r, -Math.PI / 2, Math.PI / 2);
      g.lineTo(x + r, by + bh);
      g.arc(x + r, by + r, r, Math.PI / 2, Math.PI * 1.5);
      g.closePath();
    };
    // 溝：ほんのり桃色のグラデーション
    const trough = g.createLinearGradient(bx, 0, bx + bw, 0);
    trough.addColorStop(0, 'rgba(60, 0, 35, 0.75)');
    trough.addColorStop(1, 'rgba(110, 10, 60, 0.75)');
    g.fillStyle = trough;
    pill(bx, bw);
    g.fill();
    // 中身：二人の色が、とろっと混ざるグラデーション（先端が光る）
    if (k > 0) {
      const grad = g.createLinearGradient(bx, 0, bx + bw, 0);
      grad.addColorStop(0, ta.main);
      grad.addColorStop(0.5, '#ff6fb5');
      grad.addColorStop(1, tb.main);
      g.save();
      g.shadowColor = '#ff4fa3';
      g.shadowBlur = 6 * Z;
      g.fillStyle = grad;
      pill(bx, Math.max(bh, bw * k));
      g.fill();
      g.restore();
      g.fillStyle = 'rgba(255, 255, 255, 0.35)';
      g.fillRect(bx + r, by + bh * 0.15, Math.max(0, bw * k - 2 * r), bh * 0.3);
    }
    // 段階の印：控えめな小さな点（組ごとの長さに合わせた位置）
    for (const f of marks) {
      if (!(f > 0 && f < 1)) continue;
      g.fillStyle = k >= f ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 214, 236, 0.35)';
      g.beginPath();
      g.arc(bx + bw * f, by + bh / 2, Math.max(1, bh * 0.28), 0, Math.PI * 2);
      g.fill();
    }
    g.font = `bold ${Math.round(10 * Math.sqrt(Z))}px ${this.font}`;
    g.fillStyle = '#ffe3f2';
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.lineWidth = 3;
    g.strokeText(`あと ${Math.ceil(remaining)} 秒`, CX, by + bh + 9 * Math.sqrt(Z));
    g.fillText(`あと ${Math.ceil(remaining)} 秒`, CX, by + bh + 9 * Math.sqrt(Z));
    if (pair.sharedAttr && (pair.sharedAge ?? 99) < 4) {
      g.font = `bold 11px ${this.font}`;
      g.fillStyle = '#ff4fa3';
      const w = `弱点「${ATTRS[pair.sharedAttr]?.label}」を教え合っている……`;
      g.strokeText(w, CX, CY - (S / 2) * Z - 26);
      g.fillText(w, CX, CY - (S / 2) * Z - 26);
    }
    g.restore();
  }

}
