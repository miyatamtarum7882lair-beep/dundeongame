// File: src/ui/girlGrowthView.js
// 「女の子が、これだけ強くなった」カード（2026-12-11）。combat の 'girlGrowth'（battle/combatGrowth.js）を、画面の上の真ん中に出す。
//   見出し（捧げの泉・◯◯の祭壇・拘束 など）と、子ごとの 1 行：その子の色の印・名前・Lv a→b・吸う力 ×a→×b（+n%）・ウェブ a→b。
//   新しく開いたノードの名前は、その下に小さく。数字は、古い値から新しい値へ、数えるように上がっていく
//   出ている間に次が来たら、待たせる（3 枚まで）。点滅はしない

const LIFE = 5.6;        // 1 枚が出ている秒
const COUNT = 1.1;       // 数字が数え上がる秒
const MAX_ROWS = 5;
const MAX_QUEUE = 3;
const W = 520;

const fmtMul = (v) => `×${v >= 10 ? v.toFixed(1) : v.toFixed(2)}`;

export class GirlGrowthView {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.queue = [];
    this.cur = null;
  }

  push({ label, color = '#ff7ab8', rows = [] }) {
    if (!rows.length) return;
    // 同じ見出しが待っていれば、まとめる（子ごとに、古い値は前のまま・新しい値は後のもの）
    const same = this.queue.find((c) => c.label === label);
    if (same) {
      for (const r of rows) {
        const o = same.rows.find((x) => x.sid === r.sid);
        if (!o) same.rows.push(r);
        else { o.lv[1] = r.lv[1]; o.drain[1] = r.drain[1]; o.climax[1] = r.climax[1]; o.nodes[1] = r.nodes[1]; o.newNodes = [...new Set([...o.newNodes, ...r.newNodes])]; }
      }
      return;
    }
    if (this.queue.length >= MAX_QUEUE) return;
    this.queue.push({ label, color, rows: rows.map((r) => ({ ...r, lv: [...r.lv], drain: [...r.drain], climax: [...r.climax], nodes: [...r.nodes] })), age: 0 });
  }

  clear() {
    this.queue = [];
    this.cur = null;
  }

  update(dt) {
    if (!this.cur && this.queue.length) this.cur = this.queue.shift();
    if (!this.cur) return;
    this.cur.age += dt;
    if (this.cur.age >= LIFE) this.cur = null;
  }

  draw(g, { x = 640, y = 92 } = {}) {
    const c = this.cur;
    if (!c) return;
    const t = c.age;
    const inK = Math.min(1, t / 0.35);
    const outK = Math.min(1, Math.max(0, (LIFE - t) / 0.6));
    const a = Math.min(inK, outK);
    const ease = 1 - Math.pow(1 - inK, 3);
    const rows = c.rows.slice(0, MAX_ROWS);
    const more = c.rows.length - rows.length;
    const rowH = (r) => (r.newNodes?.length ? 58 : 42);
    const H = 44 + rows.reduce((s, r) => s + rowH(r), 0) + (more > 0 ? 20 : 0) + 8;
    const left = x - W / 2;
    const top = y - 18 * (1 - ease);
    const k = Math.min(1, Math.max(0, (t - 0.3) / COUNT));
    const cnt = 1 - Math.pow(1 - k, 3);
    g.save();
    g.globalAlpha = a;
    // 台紙：暗い桃色のガラス、ふちは見出しの色
    g.fillStyle = 'rgba(28,6,24,0.82)';
    g.beginPath();
    g.roundRect(left, top, W, H, 12);
    g.fill();
    g.strokeStyle = c.color;
    g.lineWidth = 2;
    g.shadowColor = c.color;
    g.shadowBlur = 12;
    g.stroke();
    g.shadowBlur = 0;
    // 見出し
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = `bold 19px ${this.font}`;
    g.fillStyle = '#ffe3f1';
    g.fillText(`♥ ${c.label} ― 女の子が、強くなった ♥`, x, top + 22);
    // 行
    let yy = top + 44;
    for (const r of rows) {
      const cy = yy + 12;
      // 1 行目：その子の色の丸・名前・Lv（右寄せ）・上向きの矢印
      g.fillStyle = r.color;
      g.beginPath();
      g.arc(left + 22, cy, 7, 0, Math.PI * 2);
      g.fill();
      g.textAlign = 'left';
      g.font = `bold 16px ${this.font}`;
      g.fillStyle = '#ffffff';
      g.fillText(clip(g, r.name, W - 200), left + 36, cy);
      if (r.lv[1] > r.lv[0]) {
        g.textAlign = 'right';
        g.font = `bold 15px ${this.font}`;
        g.fillStyle = '#ffd36b';
        g.fillText(`Lv ${r.lv[0]} → ${Math.round(r.lv[0] + (r.lv[1] - r.lv[0]) * cnt)}`, left + W - 34, cy);
      }
      const up = Math.sin(Math.min(1, t / 0.6) * Math.PI / 2);
      g.fillStyle = r.color;
      g.beginPath();
      g.moveTo(left + W - 18, cy - 7 - 3 * up);
      g.lineTo(left + W - 11, cy + 3 - 3 * up);
      g.lineTo(left + W - 25, cy + 3 - 3 * up);
      g.closePath();
      g.fill();
      // 2 行目：数字（数え上がる）
      const parts = [];
      const dPct = Math.round((r.drain[1] / r.drain[0] - 1) * 100);
      if (dPct > 0) parts.push({ text: `吸う力 ${fmtMul(r.drain[0])} → ${fmtMul(r.drain[0] + (r.drain[1] - r.drain[0]) * cnt)}（+${dPct}%）`, col: '#ff7ab8' });
      const cPct = Math.round((r.climax[1] / r.climax[0] - 1) * 100);
      if (cPct > 0) parts.push({ text: `絶頂で吸う +${cPct}%`, col: '#ff4fa3' });
      if (r.nodes[1] > r.nodes[0]) parts.push({ text: `ウェブ ${r.nodes[0]} → ${Math.round(r.nodes[0] + (r.nodes[1] - r.nodes[0]) * cnt)}`, col: '#c9a0ff' });
      g.textAlign = 'left';
      g.font = `bold 14px ${this.font}`;
      let px = left + 36;
      for (const p of parts) {
        const w = g.measureText(p.text).width;
        if (px + w > left + W - 14) break;
        g.fillStyle = p.col;
        g.fillText(p.text, px, cy + 19);
        px += w + 16;
      }
      // 3 行目：新しく開いたノード
      if (r.newNodes?.length) {
        g.font = `13px ${this.font}`;
        g.fillStyle = '#d9c2ff';
        const names = r.newNodes.slice(0, 3).map((n) => `「${n}」`).join('') + (r.newNodes.length > 3 ? ` ほか ${r.newNodes.length - 3}` : '');
        g.fillText(clip(g, `新しく開いた：${names}`, W - 50), left + 36, cy + 36);
      }
      yy += rowH(r);
    }
    if (more > 0) {
      g.textAlign = 'center';
      g.font = `13px ${this.font}`;
      g.fillStyle = '#ffc6e2';
      g.fillText(`ほか ${more} 人も、強くなった`, x, yy + 8);
    }
    g.restore();
  }
}

function clip(g, s, w) {
  if (g.measureText(s).width <= w) return s;
  let t = s;
  while (t.length > 1 && g.measureText(`${t}…`).width > w) t = t.slice(0, -1);
  return `${t}…`;
}
