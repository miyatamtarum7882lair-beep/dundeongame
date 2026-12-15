// File: src/ui/uiKit.js
// 画面（DOM）の共通部品。メニュー・ショップ・図鑑・敵の詳細などで同じ見た目と大きさを使う。
// 表示の大きさは設定（settings.uiScale）で変えられる。パネルは CSS の zoom で丸ごと拡大する。
// 2026-12-15：見た目を豊かに（ui/richTheme.js）。ボタンのつや・光、カードの見出しのハート、パネルの登場
import { installRichTheme, richPanel } from './richTheme.js';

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
  btnBg: 'linear-gradient(180deg, #362a3f, #231b2a)',
  btnLine: '#6d5a78',
  btnPrimary: 'linear-gradient(135deg, #c2478b, #8a3f8f 55%, #5c3487)',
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
  installRichTheme();
  b.classList.add('rich-btn');
  if (primary) b.classList.add('rich-primary');
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

export function card(title, { compact = false } = {}) {
  installRichTheme();
  const box = el('section', '', {
    padding: compact ? '10px 12px' : '12px 16px', borderRadius: '12px',
    background: 'linear-gradient(160deg, rgba(255,120,190,.09), rgba(255,255,255,.035) 38%, rgba(140,70,180,.07))',
    border: `1px solid ${UI.line}`, marginBottom: compact ? '10px' : '12px',
    boxShadow: 'inset 0 1px 0 rgba(255,220,240,.10), 0 4px 14px rgba(0,0,0,.25)'
  });
  box.classList.add('rich-card');
  if (title) {
    const h = el('h3', title, { margin: '0 0 8px', fontSize: compact ? '15px' : '17px', color: UI.head, textShadow: '0 0 10px rgba(255,120,190,.35)' });
    h.classList.add('rich-card-head');
    box.append(h);
  }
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
  if (!full) richPanel(panel);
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

// ---- 文字送り（2026-12-04）：台詞が、左から右へ 1 文字ずつ流れて出る（ふわっと右へすべり込む）。点滅はしない ----
let typeCss = false;
function ensureTypeCss() {
  if (typeCss) return;
  typeCss = true;
  const s = document.createElement('style');
  s.textContent = '@keyframes uiTypeIn { from { opacity: 0; transform: translateX(-7px); filter: blur(2px); } to { opacity: 1; transform: none; filter: none; } }'
    + '@keyframes uiFloatY { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }'
    + '@keyframes uiSlideIn { from { opacity: 0; transform: translateX(-18px); } to { opacity: 1; transform: none; } }';
  document.head.append(s);
}

/**
 * node に text を、左から右へ文字送りで出す。{ skip()：すぐ全部出す, done()：出しきったか }
 *   cps：1 秒あたりの文字数。句読点で少し間を置く。改行（\n）もそのまま
 */
export function typewriter(node, text, { cps = 38, onDone = null } = {}) {
  ensureTypeCss();
  node.textContent = '';
  node.style.whiteSpace = 'pre-wrap';
  const chars = [...String(text ?? '')];
  let i = 0;
  let timer = null;
  let finished = false;
  const put = (ch, anim) => {
    const sp = document.createElement('span');
    sp.textContent = ch;
    sp.style.display = 'inline-block';
    if (ch === ' ' || ch === '\n') sp.style.display = 'inline';
    if (anim) sp.style.animation = 'uiTypeIn .22s ease-out both';
    node.append(sp);
    if (node.scrollHeight > node.clientHeight) node.scrollTop = node.scrollHeight;   // 長い台詞：流れに合わせて送る
  };
  const end = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    onDone?.();
  };
  const step = () => {
    if (!node.isConnected && i > 0) { end(); return; }
    if (i >= chars.length) { end(); return; }
    const ch = chars[i++];
    put(ch, true);
    const pause = '、。！？…♡」'.includes(ch) ? 3.2 : 1;
    timer = setTimeout(step, (1000 / cps) * pause);
  };
  step();
  return {
    skip() {
      if (finished) return false;
      clearTimeout(timer);
      while (i < chars.length) put(chars[i++], false);
      end();
      return true;
    },
    done: () => finished
  };
}

/** ゆっくり上下に浮かぶ（点滅ではない） */
export function floatAnim(node, sec = 2.4) {
  ensureTypeCss();
  node.style.animation = `uiFloatY ${sec}s ease-in-out infinite`;
  return node;
}

/** 左からすべり込んで出る（delay 秒あと） */
export function slideIn(node, delay = 0) {
  ensureTypeCss();
  node.style.animation = `uiSlideIn .35s ease-out ${delay}s both`;
  return node;
}
