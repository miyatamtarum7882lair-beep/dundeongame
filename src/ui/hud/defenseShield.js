// File: src/ui/hud/defenseShield.js
// 左上の防御力の盾（2026-12-29。docs/defense.md）。武器のボタンの右。中の数が、いまの防御力（計算は battle/defense.js）
//   守りくずれ：重なりの数だけ、ひびが入る／限界・絶頂のあいだ：灰色（防御力は効かない）／変わったとき：差が、横に少しのあいだ出る
//   カーソルを合わせると、内訳と、削られる我慢がどれだけ減るか
import { drawTip } from './tip.js';
import { defenseCut } from '../../battle/defense.js';

export const DEFENSE_COLOR = '#d3e0f2';   // 守りの色（勇者のウェブの「守り」と同じ）
const DOWN = '#ff9fd0';
export const DEF_SHIELD = { x: 281, y: 9, w: 38, h: 40 };
const POP_SEC = 1.6;

/** 盾の上か */
export const overDefense = (p) => p.x >= DEF_SHIELD.x && p.x <= DEF_SHIELD.x + DEF_SHIELD.w && p.y >= DEF_SHIELD.y && p.y <= DEF_SHIELD.y + DEF_SHIELD.h;

function shieldPath(g, cx, cy, w, h) {
  g.beginPath();
  g.moveTo(cx, cy - h / 2);
  g.quadraticCurveTo(cx + w * 0.3, cy - h * 0.36, cx + w / 2, cy - h * 0.36);
  g.quadraticCurveTo(cx + w * 0.52, cy + h * 0.24, cx, cy + h / 2);
  g.quadraticCurveTo(cx - w * 0.52, cy + h * 0.24, cx - w / 2, cy - h * 0.36);
  g.quadraticCurveTo(cx - w * 0.3, cy - h * 0.36, cx, cy - h / 2);
  g.closePath();
}

const CRACKS = [[[0.18, -0.4], [0.02, -0.16], [0.2, 0.02]], [[-0.44, -0.1], [-0.2, 0.04], [-0.26, 0.24]], [[0.1, 0.42], [0.04, 0.2], [0.3, 0.1]]];

/** 盾 1 つ（中心 cx, cy） */
export function drawDefenseIcon(g, cx, cy, w, h, { value = null, font = 'sans-serif', off = false, breaks = 0, hover = false } = {}) {
  g.save();
  shieldPath(g, cx, cy, w, h);
  g.fillStyle = 'rgba(20, 22, 36, 0.9)';
  g.fill();
  g.fillStyle = off ? 'rgba(150, 150, 165, 0.18)' : breaks > 0 ? 'rgba(255, 140, 200, 0.24)' : 'rgba(170, 200, 240, 0.28)';
  g.fill();
  g.lineWidth = hover ? 3 : 2;
  g.strokeStyle = hover ? '#ffffff' : off ? 'rgba(170, 165, 180, 0.7)' : DEFENSE_COLOR;
  g.lineJoin = 'round';
  g.stroke();
  if (breaks > 0) {   // ひび：守りくずれの重なりぶん
    g.save();
    shieldPath(g, cx, cy, w, h);
    g.clip();
    g.strokeStyle = 'rgba(255, 150, 205, 0.95)';
    g.lineWidth = 2;
    for (const line of CRACKS.slice(0, breaks)) {
      g.beginPath();
      line.forEach(([x, y], i) => (i ? g.lineTo(cx + x * w, cy + y * h) : g.moveTo(cx + x * w, cy + y * h)));
      g.stroke();
    }
    g.restore();
  }
  if (value != null) {
    g.font = `bold ${String(value).length > 3 ? 12 : 15}px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 3.5;
    g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    g.strokeText(String(value), cx, cy);
    g.fillStyle = off ? '#a9a4b3' : value < 0 ? DOWN : '#ffffff';
    g.fillText(String(value), cx, cy);
  }
  g.restore();
}

export class DefenseShield {
  constructor() { this.reset(); }
  reset() { this.last = null; this.pop = null; }

  /** o：{ rows 内訳, total, off 効かないあいだか, breaks 守りくずれの重なり, font, hover } */
  draw(g, dt, { rows, total, off, breaks, font, hover }) {
    if (this.last != null && total !== this.last) {
      const left = this.pop && this.pop.t < POP_SEC ? this.pop.d : 0;   // つづけて変わったら、まとめて出す
      const d = left + total - this.last;
      this.pop = d ? { d, t: 0 } : null;
    }
    this.last = total;
    this.rows = rows;
    this.off = off;
    const { x, y, w, h } = DEF_SHIELD;
    drawDefenseIcon(g, x + w / 2, y + h / 2, w - 2, h - 2, { value: total, font, off, breaks, hover });
    if (!this.pop) return;
    this.pop.t += dt;
    const k = this.pop.t / POP_SEC;
    if (k >= 1) { this.pop = null; return; }
    g.save();
    g.globalAlpha = Math.min(1, (1 - k) * 2.5);
    g.font = `bold 15px ${font}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.lineWidth = 3.5;
    g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    const t = `${this.pop.d > 0 ? '+' : ''}${this.pop.d}`;
    g.strokeText(t, x + w + 6, y + h / 2);
    g.fillStyle = this.pop.d > 0 ? '#9bffb8' : DOWN;
    g.fillText(t, x + w + 6, y + h / 2);
    g.restore();
  }

  /** カーソルを合わせたとき */
  drawTip(g, B, { k = 1, width }) {
    if (!this.rows || this.last == null) return;
    drawTip(g, {
      font: B.ui.fontFamily, k, width, at: DEF_SHIELD, color: DEFENSE_COLOR, title: `防御力 ${this.last}`,
      sub: this.off ? '限界・絶頂のあいだは、効かない' : defenseCutText(this.last, B), subColor: this.off ? DOWN : '#ffffff',
      text: [...this.rows.map((r) => `${r.label}　${r.value > 0 ? '+' : ''}${r.value}`), '吸われる経験値には、効かない']
    });
  }
}

/** 「削られる我慢 -17%」（防御力 0 のときとくらべて） */
export function defenseCutText(def, B, pierce = 0) {
  const c = defenseCut(def, pierce, B);
  return `削られる我慢 ${c > 0 ? '-' : c < 0 ? '+' : '±'}${Math.abs(c)}%`;
}
