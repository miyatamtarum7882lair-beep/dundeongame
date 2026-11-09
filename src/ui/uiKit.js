// File: src/ui/uiKit.js
// 画面（DOM）の共通部品。メニュー・ショップ・図鑑・敵の詳細などで同じ見た目と大きさを使う。
// 表示の大きさは設定（settings.uiScale）で変えられる。パネルは CSS の zoom で丸ごと拡大する。

export const PINK = '#ff4fa3';
export const GOLD = '#ffd36b';
export const UI = {
  text: '#fff0f7',
  sub: '#d9b3ce',
  dim: '#cbbbd0',
  head: '#ffb9dc',
  line: 'rgba(255,190,225,.25)',
  panelBg: 'rgba(18,13,27,.95)',
  panelLine: '#9d668d',
  btnBg: '#292230',
  btnLine: '#65546d',
  btnPrimary: 'linear-gradient(135deg, #a83e78, #6c397f)',
  btnPrimaryLine: '#ff9dcc'
};

// 表示の大きさ（設定）
export const UI_SCALES = { normal: 1.0, large: 1.2, xlarge: 1.4 };
export const UI_SCALE_NAMES = { normal: '標準', large: '大きい', xlarge: 'とても大きい' };

export function uiScaleOf(save) {
  return UI_SCALES[save?.settings?.uiScale] ?? UI_SCALES.large;
}
// 画面に描く HUD のパネル（永続デバフ・仲間・状態）は、メニューほどは大きくしない
export function hudScaleOf(save) {
  return 1 + (uiScaleOf(save) - 1) * 0.75;
}

export function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

export function button(label, onClick, { primary = false, small = false, disabled = false, color = null } = {}) {
  const b = el('button', label, {
    padding: small ? '5px 12px' : '9px 16px', minHeight: small ? '30px' : '40px',
    cursor: disabled ? 'default' : 'pointer', color: '#fff', borderRadius: '9px',
    font: `600 ${small ? 13 : 15}px inherit`, opacity: disabled ? '0.45' : '1',
    border: `1px solid ${color ?? (primary ? UI.btnPrimaryLine : UI.btnLine)}`,
    background: primary ? UI.btnPrimary : UI.btnBg
  });
  b.type = 'button';
  b.disabled = disabled;
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

export function card(title, { compact = false } = {}) {
  const box = el('section', '', {
    padding: compact ? '10px 12px' : '12px 16px', borderRadius: '12px', background: 'rgba(255,255,255,.05)',
    border: `1px solid ${UI.line}`, marginBottom: compact ? '10px' : '12px'
  });
  if (title) box.append(el('h3', title, { margin: '0 0 8px', fontSize: compact ? '15px' : '17px', color: UI.head }));
  return box;
}

// 「見出し：値」の2列。戻り値の関数で1行ずつ足す
export function rowGrid(parent, { labelMin = 130, fontSize = 15 } = {}) {
  const grid = el('div', '', { display: 'grid', gridTemplateColumns: `minmax(${labelMin}px, auto) 1fr`, gap: '6px 14px', fontSize: `${fontSize}px` });
  parent.append(grid);
  return (label, value, color = UI.text) => {
    grid.append(el('div', label, { color: UI.sub }));
    const v = typeof value === 'string' || typeof value === 'number' ? el('div', String(value), { color, fontWeight: 'bold' }) : value;
    grid.append(v);
  };
}

// 値のバー（min〜max、0 を境に塗る）
export function bar(value, min, max, color) {
  const wrap = el('div', '', { display: 'flex', alignItems: 'center', gap: '8px' });
  const track = el('div', '', { flex: '1', height: '12px', borderRadius: '6px', background: 'rgba(0,0,0,.5)', position: 'relative', overflow: 'hidden' });
  const zero = (0 - min) / (max - min);
  const pos = (value - min) / (max - min);
  const fill = el('div', '', {
    position: 'absolute', top: '0', bottom: '0', borderRadius: '6px', background: color,
    left: `${Math.min(zero, pos) * 100}%`, width: `${Math.abs(pos - zero) * 100}%`
  });
  const mid = el('div', '', { position: 'absolute', top: '0', bottom: '0', left: `${zero * 100}%`, width: '1px', background: '#fff8' });
  track.append(fill, mid);
  wrap.append(track, el('span', value > 0 ? `+${value}` : String(value), { minWidth: '40px', textAlign: 'right', fontWeight: 'bold', color }));
  return wrap;
}

/**
 * パネルを表示の大きさに合わせる。w / h は「標準の大きさ」での最大サイズ（px）。
 * zoom で丸ごと拡大し、画面からはみ出さないように最大サイズを割り戻す。
 * full：画面いっぱい（拠点など。スクロールを出さない前提の配置に使う）
 */
export function fitPanel(panel, { scale = 1, w = 1040, h = 720, margin = 32, full = false } = {}) {
  panel.style.zoom = String(scale);
  if (full) {
    panel.style.width = `calc(100vw / ${scale})`;
    panel.style.height = `calc(100vh / ${scale})`;
    return panel;
  }
  panel.style.width = `min(${w}px, calc((100vw - ${margin}px) / ${scale}))`;
  if (h) panel.style.height = `min(${h}px, calc((100vh - ${margin}px) / ${scale}))`;
  return panel;
}

// HUD（キャンバス）のパネルを、ある点を中心に拡大して描く
export function withHudScale(g, scale, ax, ay, draw) {
  if (scale === 1) return draw();
  g.save();
  g.translate(ax, ay);
  g.scale(scale, scale);
  g.translate(-ax, -ay);
  try { return draw(); } finally { g.restore(); }
}
