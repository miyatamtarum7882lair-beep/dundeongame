// File: src/ui/uiKit.js
// 画面（DOM）の共通部品。メニュー・ショップ・図鑑・敵の詳細などで同じ見た目と大きさを使う。
// 表示の大きさは設定（settings.uiScale）で変えられる。パネルは CSS の zoom で丸ごと拡大する。
// 2026-12-15：見た目を豊かに（ui/richTheme.js）。パネルの登場など
// 2026-12-24：画面の決まり（docs/ui-rules.md）に合わせて、文字を読む画面は、つや・光・グラデーションをやめた。
//   閉じるは closeButton（どの画面も右上・同じ形）、くわしい説明は helpTip（「？」にカーソルを合わせると出る）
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
  btnBg: '#30243a',
  btnLine: '#6d5a78',
  btnPrimary: '#b23a7c',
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

/** 本文用：「1 歩」「2 ターン」の、数字と助数詞のあいだで折り返さない（word-break: auto-phrase と合わせて使う） */
export const keepUnits = (line) => line.replace(/(\d) (?=[^\d\s])/g, '$1\u00a0');

export function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

export function button(label, onClick, { primary = false, small = false, disabled = false, color = null } = {}) {
  const b = el('button', label, {
    padding: small ? '5px 12px' : '9px 16px', minHeight: small ? '30px' : '40px', whiteSpace: 'nowrap',
    cursor: disabled ? 'default' : 'pointer', color: '#fff', borderRadius: '9px',
    fontFamily: 'inherit', fontWeight: '600', fontSize: small ? '13px' : '15px', opacity: disabled ? '0.45' : '1',
    border: `1px solid ${color ?? (primary ? UI.btnPrimaryLine : UI.btnLine)}`,
    background: primary ? UI.btnPrimary : UI.btnBg
  });
  b.type = 'button';
  b.disabled = disabled;
  installRichTheme();
  b.classList.add('rich-btn');
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

/** 画面を閉じるボタン。どの画面も、右上に、この形で置く（docs/ui-rules.md） */
export function closeButton(onClose, label = '閉じる') {
  const b = button(`${label}（Esc）`, onClose, { small: true });
  b.style.flexShrink = '0';
  b.dataset.ui = 'close';
  return b;
}

/**
 * くわしい説明の「？」。カーソルを合わせる・押すと、そばに出る（画面には、いつも出しておかない）
 *   値段・危険・失うものは、ここに入れない（選ぶ前に見えていないといけない）。content：文字（改行可）か、DOM
 */
export function helpTip(content, { label = '説明', width = 340 } = {}) {
  const b = el('button', '？', {
    width: '20px', height: '20px', padding: '0', borderRadius: '50%', display: 'inline-grid', placeItems: 'center', flexShrink: '0', verticalAlign: 'middle',
    font: 'inherit', fontSize: '12px', fontWeight: 'bold', lineHeight: '1', color: UI.sub, background: 'transparent', border: `1px solid ${UI.btnLine}`, cursor: 'help'
  });
  b.type = 'button';
  b.setAttribute('aria-label', label);
  let tip = null;
  const hide = () => { tip?.remove(); tip = null; };
  const show = () => {
    if (tip) return;
    const z = (b.getBoundingClientRect().width / (b.offsetWidth || 1)) || 1;   // パネルの拡大（zoom）に合わせる
    tip = el('div', typeof content === 'string' ? content : '', {
      position: 'fixed', zIndex: '1300', maxWidth: `${width}px`, padding: '10px 12px', borderRadius: '10px', pointerEvents: 'none', boxSizing: 'border-box',
      background: '#1d1426', border: `1px solid ${UI.panelLine}`, color: UI.text, fontFamily: getComputedStyle(b).fontFamily, fontSize: '13px', fontWeight: 'normal', lineHeight: '1.6', whiteSpace: 'pre-line', textAlign: 'left'
    });
    if (typeof content !== 'string') tip.append(typeof content === 'function' ? content() : content);
    tip.style.zoom = String(z);
    document.body.append(tip);
    const r = b.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    const x = Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2));
    const y = r.bottom + 8 + t.height > innerHeight ? Math.max(8, r.top - 8 - t.height) : r.bottom + 8;
    tip.style.left = `${x / z}px`;
    tip.style.top = `${y / z}px`;
    const watch = () => { if (!tip) return; if (!b.isConnected) hide(); else requestAnimationFrame(watch); };   // 画面ごと閉じたら、残さない
    watch();
  };
  b.addEventListener('pointerenter', show);
  b.addEventListener('pointerleave', hide);
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) show(); });
  b.addEventListener('blur', hide);
  b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); show(); });
  return b;
}

/** 画面の中のタブ（下線で、いま見ているものを示す）。items：[{ id, label, help? }] */
export function tabBar(items, current, onPick) {
  const bar = el('div', '', { display: 'flex', gap: '6px', alignItems: 'center', flexShrink: '0', borderBottom: `1px solid ${UI.line}` });
  for (const t of items) {
    const on = t.id === current;
    const b = el('button', t.label, {
      padding: '8px 16px', font: 'inherit', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer', marginBottom: '-1px', whiteSpace: 'nowrap',
      color: on ? UI.text : UI.dim, background: 'transparent', border: 'none', borderBottom: `3px solid ${on ? PINK : 'transparent'}`
    });
    b.type = 'button';
    b.addEventListener('click', () => { if (!on) onPick(t.id); });
    bar.append(b);
  }
  const help = items.find((t) => t.id === current)?.help;
  if (help) bar.append(el('div', '', { flex: '1' }), helpTip(help));
  return bar;
}

/** 文字の右に「？」を付けた見出し・ラベル */
export function withHelp(text, help, style = {}) {
  const w = el('div', '', { display: 'flex', alignItems: 'center', gap: '6px', ...style });
  w.append(el('span', text), helpTip(help));
  return w;
}

export function card(title, { compact = false, help = null } = {}) {
  installRichTheme();
  const box = el('section', '', {
    padding: compact ? '10px 12px' : '12px 16px', borderRadius: '12px',
    background: 'rgba(255,255,255,.045)', marginBottom: compact ? '10px' : '12px'
  });
  if (title) {
    const h = el('h3', title, { margin: '0 0 8px', fontSize: compact ? '15px' : '17px', color: UI.head, display: 'flex', alignItems: 'center', gap: '8px' });
    if (help) h.append(helpTip(help));
    box.append(h);
  }
  return box;
}

// 「見出し：値」の2列。戻り値の関数で1行ずつ足す（help：見出しの右に「？」）
//   form：入力の行（設定）。見出しと入力の高さをそろえ、入力は左に寄せる
export function rowGrid(parent, { labelMin = 130, fontSize = 15, form = false } = {}) {
  const grid = el('div', '', { display: 'grid', gridTemplateColumns: form ? '250px 1fr' : `minmax(${labelMin}px, auto) 1fr`, gap: form ? '10px 14px' : '6px 14px', fontSize: `${fontSize}px` });
  if (form) Object.assign(grid.style, { alignItems: 'center', justifyItems: 'start' });
  parent.append(grid);
  return (label, value, color = UI.text, help = null) => {
    grid.append(help ? withHelp(label, help, { color: UI.sub }) : el('div', label, { color: UI.sub }));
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

/**
 * 画面いっぱいの画面（ウェブ・全体図 など）の、上下の帯を、表示の大きさに合わせる。
 * 帯の中身が横にはみ出すときは、入る大きさまで縮める。DOM に入れて、文字を入れてから呼ぶ（窓の大きさが変わったら、合わせ直す）
 * @returns {() => void} 帯の文字が長くなったときに、合わせ直す
 */
export function fitBar(bar, scale) {
  const fit = () => {
    if (!bar.isConnected) { window.removeEventListener('resize', fit); return; }
    bar.style.zoom = String(scale);
    if (bar.scrollWidth > bar.clientWidth) bar.style.zoom = String(Math.max(0.8, scale * (bar.clientWidth / (bar.scrollWidth + 18))));
  };
  window.addEventListener('resize', fit);
  fit();
  return fit;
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
