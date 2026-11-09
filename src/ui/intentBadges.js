// File: src/ui/intentBadges.js
// 行動予告：敵の頭上に、次の行動をハートの札で出す（combat.planIntents が決めた e.intent）。
// 「わかっていて、わざと乗る」「離れて避ける」を選べるようにするための表示。

export const INTENT_STYLE = {
  showOff: { label: '見せつけ', color: '#ff7ac8', heart: true },
  tempt: { label: '誘惑', color: '#ff2d86', heart: true },
  bind: { label: '拘束', color: '#c24dff', heart: true },
  ultimate: { label: '最上位技', color: '#ffd36b', heart: true },
  special: { label: '技', color: '#ff9fd0', heart: false },
  ranged: { label: '遠くから', color: '#ffb3e0', heart: false },
  attack: { label: '攻撃', color: '#ffffff', heart: false },
  idle: { label: '様子見', color: '#b9a8c4', heart: false },
  move: { label: '接近', color: '#b9a8c4', heart: false }
};

function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x, y - s * 0.2, x - s, y - s * 0.2, x - s, y + s * 0.25);
  g.bezierCurveTo(x - s, y + s * 0.7, x, y + s * 0.95, x, y + s * 1.15);
  g.bezierCurveTo(x, y + s * 0.95, x + s, y + s * 0.7, x + s, y + s * 0.25);
  g.bezierCurveTo(x + s, y - s * 0.2, x, y - s * 0.2, x, y + s * 0.35);
  g.closePath();
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {{overlays: {unit, x, y}[]}} view DungeonView（overlays は各敵の足元の画面座標）
 * @param {object} B
 * @param {number} time
 * @param {(u) => string} [nameOf] 技名（予告に添える）
 * @param {number} [scale]
 */
export function drawIntentBadges(g, view, B, time, nameOf = null, scale = 1) {
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const o of view.overlays) {
    const u = o.unit;
    const it = u.intent;
    if (!it || u.hp <= 0 || u.bonding) continue;
    if (it.kind === 'move' && B.intent.hideMove) continue;
    const st = INTENT_STYLE[it.kind];
    if (!st) continue;
    const big = it.kind === 'bind' || it.kind === 'tempt' || it.kind === 'showOff' || it.kind === 'ultimate';
    const pulse = big ? 1 + 0.06 * Math.sin(time * 6 + (o.x % 7)) : 1;
    const k = scale * pulse;
    let sub = nameOf && (it.kind === 'tempt' || it.kind === 'ultimate' || it.kind === 'special' || it.kind === 'ranged' || it.kind === 'bind') ? nameOf(u) : '';
    // 経験値の気配を感じ取っている子（焦らす・集まる）
    if (u.sensing) sub = u.sensing === 'pack' ? '♡ 目配せして集まっている' : (sub ? '♡ 焦らしながら ' + sub : '♡ 感じ取って、焦らしている');
    const text = it.pending ? `${st.label}（構え）` : st.label;
    const cx = o.x;
    const cy = o.y - B.tile.spriteH - 50;
    g.save();
    g.translate(cx, cy);
    g.scale(k, k);
    g.font = `bold 13px ${B.ui.fontFamily}`;
    const tw = g.measureText(text).width;
    const w = tw + (st.heart ? 30 : 16);
    const h = 22;
    // 札
    g.fillStyle = 'rgba(20, 6, 22, 0.82)';
    g.strokeStyle = st.color;
    g.lineWidth = big ? 2 : 1.2;
    if (big) { g.shadowColor = st.color; g.shadowBlur = 10; }
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, 11);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    // ハート
    let tx = 0;
    if (st.heart) {
      g.fillStyle = st.color;
      heartPath(g, -w / 2 + 13, -6, 5.5);
      g.fill();
      tx = 7;
    }
    g.fillStyle = st.color;
    g.fillText(text, tx, 1);
    // 技名（小さく）
    if (sub) {
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0,0,0,0.8)';
      g.strokeText(sub, 0, -h / 2 - 9);
      g.fillStyle = '#ffe3f2';
      g.fillText(sub, 0, -h / 2 - 9);
    }
    g.restore();
  }
  g.restore();
}
