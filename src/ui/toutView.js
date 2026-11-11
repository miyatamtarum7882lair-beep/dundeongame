// File: src/ui/toutView.js
// 繁華街の客引き：「寄っていかない？♡」。ついていく（E / Enter）か、断る（Esc / Q）
function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

const LINES = [
  'ねぇお兄さん、寄っていかない？♡ 今なら、ぜ～んぶサービスしちゃう',
  'ちょっとだけ……ね？ 中で、みんな待ってるよ♡',
  '疲れてるでしょ？ 一杯だけ、休んでいこ？♡',
  'お兄さん、勇者さまでしょ？ ……特別なお部屋、空いてるよ♡'
];

/**
 * @param {{ B: object, name: string, color: string, refuseMp: number, onChoose: (c: 'follow'|'refuse') => void }} o
 */
export function openToutView({ B, name, color = '#ff5fd2', refuseMp, onChoose }) {
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(90, 20, 80, 0.55), rgba(8, 2, 14, 0.85))'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '12px', padding: '22px 26px', minWidth: '380px', maxWidth: '540px', borderRadius: '18px',
    background: 'linear-gradient(160deg, rgba(70,20,70,.95), rgba(20,6,28,.97))', border: `2px solid ${color}`, boxShadow: `0 0 30px ${color}88`
  });
  root.append(panel);
  panel.append(
    el('div', '♥ 客引き ♥', { fontSize: '14px', color, fontWeight: 'bold', letterSpacing: '.1em' }),
    el('div', name, { fontSize: '22px', fontWeight: 'bold' }),
    el('div', `「${LINES[Math.floor(Math.random() * LINES.length)]}」`, { fontSize: '16px', color: '#ffe3f2', lineHeight: '1.6' }),
    el('div', `ついていく：夜の店の中へ。中の子たちに囲まれる代わりに、店の奥のお金。負け癖がつくことも\n断る：後ろ髪を引かれて MP -${Math.round(refuseMp * 100)}%。その子は追ってくる`, { fontSize: '12px', color: '#cbbbd0', whiteSpace: 'pre-line', lineHeight: '1.6' })
  );
  const row = el('div', '', { display: 'flex', gap: '10px', marginTop: '6px' });
  panel.append(row);
  let done = false;
  const finish = (c) => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onChoose(c);
  };
  const btn = (label, c, primary) => {
    const b = el('button', label, {
      padding: '10px 18px', borderRadius: '12px', cursor: 'pointer', font: 'inherit', fontSize: '15px', fontWeight: 'bold',
      color: primary ? '#2a1020' : '#eee', background: primary ? color : 'rgba(255,255,255,.08)', border: `1px solid ${primary ? color : 'rgba(255,255,255,.3)'}`
    });
    b.type = 'button';
    b.addEventListener('click', () => finish(c));
    row.append(b);
  };
  btn('ついていく（E）', 'follow', true);
  btn('断る（Esc）', 'refuse', false);
  const onKey = (ev) => {
    if (ev.code === 'KeyE' || ev.code === 'Enter') finish('follow');
    else if (ev.code === 'Escape' || ev.code === 'KeyQ') finish('refuse');
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: () => finish('refuse') };
}
