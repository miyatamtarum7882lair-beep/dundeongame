// File: src/ui/npcBindView.js
// 冒険者（味方の NPC）が吸われている様子の表示。こすり合わせ（pairBondView.js）と同じく、頭上に小さく出す。
// 捕まっている冒険者の頭の上に、吸っている子たちのチャームポイント（拘束の部位）の一枚絵を横に並べて出す（主人公の拘束と同じ切り抜き方）。
// 冒険者の精が、下（冒険者）からチャームポイントへ吸い上げられていく。並びは吸っている子の左右の位置で、冒険者の向きには左右されない。
// 吸われるほど激しくなる（脈が速く・大きく、粒が多く）。
// カーソルを合わせ続けると、ぐっと拡大して見入ってしまう（デメリットと加速は combat.adventurerWatchTick）。
import { buildCharmCanvas } from './charmCanvas.js';

const S = 60;     // チャームポイントの絵の大きさ（拡大前）

const VERBS = {
  mouth: 'キスで吸われている',
  bust: '胸に埋もれて吸われている',
  hip: 'お尻に敷かれて吸われている',
  foot: '脚に挟まれて吸われている',
  hand: '手で搾られている'
};


export class NpcBindView {
  /**
   * @param {(speciesId: string, attr: string) => Array<{cx, cy, zoom}>} o.getPoints その部位のチャームポイント（拘束と同じ）
   */
  constructor({ loadPortrait, getPoints, getCharmCfg, fontFamily, cfg = {} }) {
    this.cfg = { scale: 1.0, zoomStartSec: 0.3, zoomFullSec: 1.2, zoomMax: 2.0, gazeStartSec: 0.5, ...cfg };
    this.loadPortrait = loadPortrait;
    this.getPoints = getPoints;
    this.getCharmCfg = getCharmCfg;
    this.font = fontFamily;
    this.art = new Map();       // `${speciesId}:${attr}:${side}` → canvas[] | 'loading'
    this.fades = new Map();     // 冒険者 → 0〜1
    this.gazeSecs = new Map();  // 冒険者 → カーソルを合わせ続けている秒数
    this.hits = [];
    this.time = 0;
  }

  artFor(speciesId, attr, side) {
    const key = `${speciesId}:${attr}:${side}`;
    const hit = this.art.get(key);
    if (hit && hit !== 'loading') return hit;
    if (!hit) {
      this.art.set(key, 'loading');
      void this.loadPortrait(speciesId, attr).then((img) => {
        if (!img) return this.art.delete(key);
        const cfg = { ...this.getCharmCfg(), outputPx: 256, centerTransparency: 0 };   // 拘束と同じ切り抜き。頭上の小さな表示なので、透かさない
        this.art.set(key, this.getPoints(speciesId, attr).map((p) => buildCharmCanvas(img, p, cfg, side)));
      }).catch(() => this.art.delete(key));
    }
    return null;
  }

  /** list：表示する冒険者（捕まっていて、見えているもの） */
  update(dt, list) {
    this.time += dt;
    const set = new Set(list);
    for (const a of set) this.fades.set(a, Math.min(1, (this.fades.get(a) ?? 0) + dt * 3));
    for (const [a, f] of [...this.fades]) {
      if (set.has(a)) continue;
      const nf = f - dt * 2.5;
      if (nf <= 0) { this.fades.delete(a); this.gazeSecs.delete(a); } else this.fades.set(a, nf);
    }
  }

  hitAt(x, y) {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if ((x - h.x) ** 2 + (y - h.y) ** 2 <= h.r * h.r) return h.adv;
    }
    return null;
  }

  /** カーソルを合わせ続けると、拡大して見入る。@returns {{ adv, k, sec } | null} */
  updateGaze(dt, x, y, enabled) {
    const C = this.cfg;
    const over = enabled ? this.hitAt(x, y) : null;
    for (const [a, sec] of [...this.gazeSecs]) {
      if (a === over) continue;
      const ns = Math.min(sec, C.zoomFullSec) - dt * 3;
      if (ns <= 0) this.gazeSecs.delete(a);
      else this.gazeSecs.set(a, ns);
    }
    if (over) this.gazeSecs.set(over, (this.gazeSecs.get(over) ?? 0) + dt);
    const sec = over ? this.gazeSecs.get(over) : 0;
    if (!over || sec < C.gazeStartSec) return null;
    return { adv: over, sec, k: Math.min(1, 0.3 + 0.7 * (sec - C.gazeStartSec) / Math.max(0.1, C.zoomFullSec)) };
  }

  zoomOf(a) {
    const C = this.cfg;
    const u = Math.max(0, Math.min(1, ((this.gazeSecs.get(a) ?? 0) - C.zoomStartSec) / Math.max(0.1, C.zoomFullSec - C.zoomStartSec)));
    return 1 + (C.zoomMax - 1) * u * u * (3 - 2 * u);
  }

  /**
   * 捕まっている冒険者の頭の上に、吸っている子たちのチャームポイントを横に並べて出す。冒険者の精が、下から吸い上げられていく。
   * 並び順は、吸っている子が冒険者の左右どちらにいるか（冒険者の向きには左右されない）。
   * anchorOf(adv) → 画面の論理座標 {x, y}（冒険者の頭の上）。themeOf(unit) → テーマ色。levelOf(adv) → 冒険者のいまのレベル
   */
  draw(g, anchorOf, themeOf, levelOf) {
    this.hits = [];
    if (!this.fades.size) return;
    const list = [...this.fades].sort((a, b) => (this.gazeSecs.get(a[0]) ?? 0) - (this.gazeSecs.get(b[0]) ?? 0));
    for (const [adv, fade] of list) {
      const absorbBy = adv.adv?.absorb?.by;   // 吸収のあいだ（2026-12-13）：吸収している子だけ
      const binders = absorbBy ? [absorbBy] : [...(adv.adv?.binders ?? [])].sort((a, b) => (a.tx - b.tx) || (a.ty - b.ty));
      if (!binders.length) continue;
      const at = anchorOf(adv);
      if (!at) continue;
      const zoom = this.zoomOf(adv);
      const sc = this.cfg.scale;
      const n = binders.length;
      const gap = S * (n > 2 ? 0.9 : 1.05);
      const half = ((n - 1) * gap) / 2 + S / 2;
      const y = Math.max((S / 2 + 24) * sc * zoom, at.y);
      g.save();
      g.translate(at.x, y);
      g.scale(sc, sc);
      binders.forEach((u, i) => {
        g.save();
        g.translate((i - (n - 1) / 2) * gap * zoom, 0);
        this.drawOne(g, adv, u, fade, zoom, themeOf);
        g.restore();
      });
      this.drawInfo(g, adv, binders[0].npcAttr ?? 'bust', fade, zoom, levelOf(adv), n);
      g.restore();
      this.hits.push({ adv, x: at.x, y, r: Math.max(S / 2 + 6, half) * sc * zoom });
    }
  }

  // u：吸っている子（その子のチャームポイントを出す）
  drawOne(g, adv, u, fade, Z, themeOf) {
    const st = adv.adv;
    const t = this.time;
    const prog = st.absorb ? 1 : 1 - st.vigor;   // 0〜1：吸われた割合（激しさ）。吸収のあいだは、いちばん激しく
    const th = themeOf(u);
    const attr = u.npcAttr ?? 'bust';
    const rate = 3 + 7 * prog;               // 脈：吸われるほど速く・大きく
    const beat = Math.pow(Math.max(0, Math.sin(t * rate)), 3);
    g.save();
    g.globalAlpha = fade;
    g.scale(Z, Z);
    const glow = g.createRadialGradient(0, 0, 4, 0, 0, S);
    glow.addColorStop(0, `rgba(255, 79, 163, ${(0.22 + 0.3 * prog + 0.2 * beat).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255, 79, 163, 0)');
    g.fillStyle = glow;
    g.fillRect(-S, -S, S * 2, S * 2);
    // その子のチャームポイント（拘束の部位）。吸い上げるたびに、ふくらむ
    const arts = this.artFor(u.speciesId, attr, 'front');
    const n = arts?.length || 1;
    const size = S * (1 + (0.05 + 0.08 * prog) * beat) * (n > 1 ? 0.82 : 1);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * size * 0.62;
      const art = arts?.[i];
      if (art) g.drawImage(art, x - size / 2, -size / 2, size, size);
      else {
        g.fillStyle = th.main;
        g.globalAlpha = fade * 0.4;
        g.beginPath();
        g.ellipse(x, 0, size / 2, size / 2.8, 0, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = fade;
      }
    }
    // 冒険者の精が、下（冒険者のほう）から、チャームポイントへ吸い込まれていく
    const nDots = 3 + Math.round(9 * prog);
    for (let i = 0; i < nDots; i++) {
      const ph = (t * (0.7 + 1.4 * prog) + i * 0.31) % 1;
      g.globalAlpha = fade * (1 - ph * 0.6);
      g.fillStyle = i % 3 ? th.main : '#9fe3ff';
      g.font = `bold ${7 + (i % 3) * 2}px ${this.font}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(i % 3 ? '♥' : '●', Math.sin(i * 2.3 + t * 3) * 10 * (1 - ph), S * 0.75 * (1 - ph));
    }
    g.restore();
  }

  // 冒険者の名前・残りの精のゲージ・レベル（並んだチャームポイントの上下。透かさない）
  drawInfo(g, adv, attr, fade, Z, level, count) {
    const st = adv.adv;
    if (st.absorb) { this.drawAbsorbInfo(g, adv, fade, Z); return; }
    const prog = 1 - st.vigor;
    g.save();
    g.globalAlpha = fade;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.font = `bold 11px ${this.font}`;
    const label = `♡ ${adv.name}が、${VERBS[attr] ?? '吸われている'}${count > 1 ? `（${count}人がかり）` : ''} ♡`;
    const top = -(S / 2) * Z - 9;
    g.strokeText(label, 0, top);
    g.fillStyle = '#ffe3f2';
    g.fillText(label, 0, top);
    const bw = 76 * Z;
    const bh = 5 * Math.sqrt(Z);
    const bx = -bw / 2;
    const by = (S / 2) * Z + 4;
    g.fillStyle = 'rgba(30, 10, 40, 0.75)';
    g.fillRect(bx, by, bw, bh);
    const grad = g.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#ff4fa3');
    grad.addColorStop(1, '#9fe3ff');
    g.fillStyle = grad;
    g.fillRect(bx, by, bw * Math.max(0, st.vigor), bh);
    g.font = `bold ${Math.round(11 * Math.sqrt(Z))}px ${this.font}`;
    const info = `${adv.name} Lv ${level}　${Math.round(prog * 100)}%${st.stage ? `　強化 ${st.stage}段` : ''}${prog >= 0.75 ? '　吸収まで あと少し！' : ''}`;
    g.strokeText(info, 0, by + bh + 10 * Math.sqrt(Z));
    g.fillStyle = prog > 0.6 ? '#ff9fd0' : '#d6f2ff';
    g.fillText(info, 0, by + bh + 10 * Math.sqrt(Z));
    if (Z > 1.05) {
      g.font = `bold ${Math.round(10 * Math.sqrt(Z))}px ${this.font}`;
      g.fillStyle = '#ff4fa3';
      g.strokeText('見入っている……♡（吸われるのが速くなる）', 0, by + bh + 26 * Math.sqrt(Z));
      g.fillText('見入っている……♡（吸われるのが速くなる）', 0, by + bh + 26 * Math.sqrt(Z));
    }
    g.restore();
  }

  /** 吸収のあいだ（2026-12-13）：まるごと吸収されていく。進みのゲージ（赤くなっていく）・残りの秒（叩く回数は、冒険者の足もとの札） */
  drawAbsorbInfo(g, adv, fade, Z) {
    const ab = adv.adv.absorb;
    const k = Math.min(1, ab.sec / Math.max(0.01, ab.total));
    const left = Math.max(0, Math.ceil(ab.total - ab.sec));
    const beat = 0.5 + 0.5 * Math.sin(this.time * (5 + 8 * k));
    g.save();
    g.globalAlpha = fade;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.font = `900 ${Math.round(12 * Math.sqrt(Z))}px ${this.font}`;
    const label = `♡ ${adv.name}が、まるごと吸収されていく…… ♡`;
    const top = -(S / 2) * Z - 9;
    g.strokeText(label, 0, top);
    g.fillStyle = beat > 0.5 ? '#ff2d6a' : '#ff9fd0';
    g.fillText(label, 0, top);
    const bw = 96 * Z;
    const bh = 7 * Math.sqrt(Z);
    const bx = -bw / 2;
    const by0 = (S / 2) * Z + 4;
    g.fillStyle = 'rgba(30, 10, 40, 0.8)';
    g.fillRect(bx - 1, by0 - 1, bw + 2, bh + 2);
    const grad = g.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#c45cff');
    grad.addColorStop(1, '#ff2d6a');
    g.fillStyle = grad;
    g.fillRect(bx, by0, bw * k, bh);
    g.font = `bold ${Math.round(11 * Math.sqrt(Z))}px ${this.font}`;
    const info = `吸収 ${Math.round(k * 100)}%　あと約 ${left} 秒`;
    g.strokeText(info, 0, by0 + bh + 10 * Math.sqrt(Z));
    g.fillStyle = left <= 3 ? '#ff2d6a' : '#ffd6ec';
    g.fillText(info, 0, by0 + bh + 10 * Math.sqrt(Z));
    g.restore();
  }
}
