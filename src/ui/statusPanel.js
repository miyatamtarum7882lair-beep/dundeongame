import { clamp01 } from '../core/util.js';
import { drawTip } from './hud/tip.js';

const BUFF_ICONS = { atkUp: 'sword', drainGuard: 'shield', barrier: 'shield', priestWard: 'shield', priestWardSweet: 'shield', priestWardLewd: 'shield', winGuard: 'shield', escapeAid: 'wing' };

export function buildStatusEntries({
  buffs = [],
  buffTurns = 20,
  afterglowTurns = 0,
  erectTurns = 0,
  erectTotalTurns = 1,
  smallTurns = 0,
  smallTotalTurns = 1
} = {}) {
  const rows = [];
  if (smallTurns > 0) {   // 小さくされている（2026-12-02）：残りのターン（1 階ずっとなら「この階」）
    rows.push({
      id: 'small',
      kind: 'state',
      label: '小さい',
      detail: smallTurns >= 999 ? 'この階' : `${smallTurns}ターン`,
      ratio: smallTurns >= 999 ? null : clamp01(smallTurns / Math.max(1, smallTotalTurns)),
      color: '#ffc0d0'
    });
  }
  if (erectTurns > 0) {
    rows.push({
      id: 'erect',
      kind: 'state',
      label: '勃起',
      detail: `${erectTurns}ターン`,
      ratio: clamp01(erectTurns / Math.max(1, erectTotalTurns)),
      color: '#ff7bb5'
    });
  }
  if (afterglowTurns > 0) {
    rows.push({
      id: 'afterglow',
      kind: 'state',
      label: '余韻',
      detail: `${afterglowTurns}ターン・守られている`,
      ratio: null,
      color: '#8fe3ff'
    });
  }
  for (const buff of buffs) {
    rows.push({
      id: buff.id,
      kind: 'buff',
      label: buff.label,
      icon: buff.icon ?? BUFF_ICONS[buff.id] ?? 'star',
      detail: buff.turnsLeft == null ? 'この冒険' : String(buff.turnsLeft),   // ターンで減らないもの（約束のお守り。2026-12-07）
      ratio: buff.turnsLeft == null ? null : clamp01(buff.turnsLeft / Math.max(1, buffTurns)),
      color: '#9bffb8'
    });
  }
  return rows;
}

function drawBuffIcon(g, icon, x, y, color) {
  g.save();
  g.translate(x, y);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 2.3;
  g.strokeStyle = color;
  g.fillStyle = 'rgba(155, 255, 184, 0.16)';
  g.beginPath();
  g.arc(0, 0, 12, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.beginPath();
  if (icon === 'sword') {
    g.moveTo(-5, 6);
    g.lineTo(5, -6);
    g.moveTo(-2, -2);
    g.lineTo(3, 3);
    g.moveTo(-7, 4);
    g.lineTo(-3, 8);
  } else if (icon === 'shield') {
    g.moveTo(0, -7);
    g.lineTo(6, -4);
    g.lineTo(5, 2);
    g.quadraticCurveTo(3, 6, 0, 8);
    g.quadraticCurveTo(-3, 6, -5, 2);
    g.lineTo(-6, -4);
    g.closePath();
  } else if (icon === 'wing') {
    g.moveTo(-7, 5);
    g.quadraticCurveTo(-5, -5, 6, -6);
    g.quadraticCurveTo(4, 0, 0, 2);
    g.moveTo(-4, 3);
    g.quadraticCurveTo(1, 1, 4, -3);
    g.moveTo(-1, 5);
    g.quadraticCurveTo(2, 4, 5, 1);
  } else {
    g.moveTo(-6, 0);
    g.lineTo(0, -6);
    g.lineTo(6, 0);
    g.lineTo(0, 6);
    g.closePath();
  }
  g.stroke();
  g.restore();
}

// 通常のデバフ・バフ・状態：アイコンで、右下に並べる（永続デバフの欄の幅を超えない。数に上限なし。多ければ上へ行を足す）
//   カーソルを合わせると、名前と詳しい状態が出る（src/app が hits を見る）
const ROMAN = { I: 'I', II: 'II', III: 'III', IV: 'IV' };

/**
 * 印の下に書く字：いちばん大事な数だけ（2026-12-31。前は説明まで書いて、となりの印や画面の外へはみ出し、読めなかった）。全部は、カーソルを合わせると出る
 *   「12ターン・守られている」→「12T」・「50/100（見とれ）」→「50」（割合は、下の棒で分かる）・ずっと続くもの →（書かない）
 */
export function chipText({ short, detail, ratio }) {
  const d = String(short ?? detail ?? '').split(/[（・]/)[0].trim();
  if (d === 'この冒険') return '';
  const turns = /^(\d+)ターン$/.exec(d);
  if (turns) return `${turns[1]}T`;
  const part = ratio != null && /^(\d+)\/(\d+)/.exec(d);
  return part && Number(part[2]) >= 10 ? part[1] : d;
}

/**
 * @returns {{x:number,y:number,w:number,h:number,entry:object}[]} アイコンの位置（カーソルの当たり判定）
 */
export function drawStatusPanel(g, entries, { width, height, fontFamily, margin = 16, maxWidth = 458, size = 28, gap = 3 }) {
  const ICON = size;
  const ICON_GAP = gap;
  const fs = (px) => Math.max(7, Math.round(px * size / 40));
  const hits = [];
  if (entries.length === 0) return hits;
  const perRow = Math.max(1, Math.floor((maxWidth + ICON_GAP) / (ICON + ICON_GAP)));
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  entries.forEach((entry, index) => {
    const col = index % perRow;
    const row = Math.floor(index / perRow);
    const x = width - margin - ICON - col * (ICON + ICON_GAP);
    const y = height - margin - ICON - row * (ICON + ICON_GAP);
    hits.push({ x, y, w: ICON, h: ICON, entry });
    const hot = entry.detail === '発症' || entry.detail === '危険';
    // 札
    g.fillStyle = 'rgba(20, 14, 32, 0.86)';
    g.strokeStyle = entry.color;
    g.lineWidth = hot ? 2.5 : 1.6;
    if (hot) { g.shadowColor = entry.color; g.shadowBlur = 8; }
    g.beginPath();
    g.roundRect(x, y, ICON, ICON, 6);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    if (entry.kind === 'buff') {
      g.save();
      g.translate(x + ICON / 2, y + ICON / 2 - 2);
      g.scale(size / 40, size / 40);
      drawBuffIcon(g, entry.icon, 0, 0, entry.color);
      g.restore();
    } else {
      // 名前の1文字目（♥ は左上の小さなハートに）
      const raw = String(entry.label ?? '');
      const heart = raw.startsWith('♥');
      const name = raw.replace(/^♥/, '');
      const m = / (I|II|III|IV)$/.exec(name);
      const glyph = entry.glyph ?? name.replace(/ (I|II|III|IV)$/, '').slice(0, 1);   // glyph：見分けやすい印（女の子ごとの、たまっていくもの）
      g.font = `bold ${fs(18)}px ${fontFamily}`;
      g.fillStyle = '#ffffff';
      g.fillText(glyph, x + ICON / 2, y + ICON / 2 - fs(6));
      if (heart) {
        g.font = `bold ${fs(10)}px ${fontFamily}`;
        g.fillStyle = '#ff4fa3';
        g.fillText('♥', x + fs(7), y + fs(8));
      }
      if (m) {
        g.font = `bold ${fs(9)}px ${fontFamily}`;
        g.fillStyle = entry.color;
        g.textAlign = 'right';
        g.fillText(ROMAN[m[1]], x + ICON - 2, y + fs(8));
        g.textAlign = 'center';
      }
    }
    // 下の小さな文字（段階・残りターン）
    const d = chipText(entry);
    if (d) {
      g.font = `bold ${fs(14)}px ${fontFamily}`;
      g.lineJoin = 'round';
      g.lineWidth = 2.5;
      g.strokeStyle = 'rgba(20, 14, 32, 0.95)';
      g.strokeText(d, x + ICON / 2, y + ICON - fs(12), ICON - 3);
      g.fillStyle = hot ? '#ffd6ec' : '#f1e6fa';
      g.fillText(d, x + ICON / 2, y + ICON - fs(12), ICON - 3);
    }
    // 進み具合
    if (entry.ratio != null) {
      g.fillStyle = 'rgba(255, 255, 255, 0.18)';
      g.fillRect(x + 3, y + ICON - 3.5, ICON - 6, 2);
      g.fillStyle = entry.color;
      g.fillRect(x + 3, y + ICON - 3.5, (ICON - 6) * clamp01(entry.ratio), 2);
    }
  });
  g.restore();
  return hits;
}

const BUFF_NAMES = { atkUp: '攻撃力アップ', drainGuard: '守りの光', escapeAid: '脱出しやすい' };
/** カーソルを合わせたアイコンの名前と状態（hit.item：永続デバフ・hit.entry：通常デバフ） */
export function drawStatusTooltip(g, hit, { fontFamily, width }) {
  if (!hit) return;
  const { item } = hit;
  const e = hit.entry ?? { label: item.label, detail: item.final ? '最終段階' : `${item.stage} / ${item.max} 段階（永続）`, color: '#ff6fb5' };
  const buff = e.kind === 'buff';
  drawTip(g, {
    font: fontFamily, width, at: hit, color: e.color, center: true, side: item ? 'below' : 'above',   // 右上の欄は、アイコンの下に出す
    title: buff ? BUFF_NAMES[e.id] ?? e.label ?? e.id : String(e.label ?? ''), sub: buff ? (/^\d+$/.test(e.detail) ? `残り ${e.detail} ターン` : `${e.detail}のあいだ`) : String(e.detail ?? ''),
    text: item?.desc ?? hit.entry?.desc ?? []
  });
}
