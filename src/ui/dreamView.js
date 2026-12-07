// File: src/ui/dreamView.js
// 敗北後の夢（画面）。甘い霧の中に、負かした子の一枚絵と台詞。三択を選ぶと返事をして、目が覚める。
import { DREAM_CHOICES, DREAM_INTRO } from '../battle/dream.js';
import { isSpriteArt } from './girlArt.js';

const PINK = '#ff4fa3';

function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

/**
 * @param {object} o
 * @param {string} o.name 敵の名前
 * @param {{main:string, glow:string}} o.theme
 * @param {Promise<CanvasImageSource|null>} o.portrait
 * @param {string} o.fontFamily
 * @param {(choice: string) => string[]} o.onChoose 選んだ内容を反映して、説明を返す
 * @param {() => void} o.onDone
 * @param {(id: string) => void} [o.playSe]
 */
export function openDreamView(o) {
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '930', display: 'grid', placeItems: 'center', overflow: 'hidden',
    background: 'radial-gradient(ellipse at center, rgba(120, 30, 90, 0.92), rgba(20, 4, 20, 0.98))',
    color: '#fff', fontFamily: o.fontFamily, opacity: '0', transition: 'opacity 1.2s ease'
  });
  // 漂うハート
  const style = el('style');
  style.textContent = '@keyframes dreamFloat { from { transform: translateY(0) scale(1); opacity: 0 } 20% { opacity: .8 } to { transform: translateY(-110vh) scale(1.4); opacity: 0 } }';
  root.append(style);
  for (let i = 0; i < 26; i++) {
    const h = el('div', '♥', {
      position: 'absolute', left: `${Math.random() * 100}%`, bottom: '-40px', fontSize: `${12 + Math.random() * 26}px`,
      color: i % 3 ? o.theme.main : '#ffd6ec', filter: 'blur(0.5px)', textShadow: `0 0 12px ${PINK}`,
      animation: `dreamFloat ${7 + Math.random() * 8}s linear ${Math.random() * 6}s infinite`, pointerEvents: 'none'
    });
    root.append(h);
  }
  const panel = el('div', '', {
    position: 'relative', display: 'flex', gap: '28px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center',
    width: 'min(980px, calc(100vw - 40px))'
  });
  const art = el('canvas', '', {
    width: '300px', height: '420px', borderRadius: '18px', boxShadow: `0 0 40px ${o.theme.main}`,
    border: `2px solid ${o.theme.main}`, background: '#200818', filter: 'saturate(1.1) blur(0.3px)'
  });
  art.width = 300;
  art.height = 420;
  void o.portrait.then((img) => {
    if (!img) return;
    const g = art.getContext('2d');
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (isSpriteArt(img)) {
      // ドット絵（一枚絵の無い子。2026-12-08：前は枠が真っ暗だった）：ぼかさず、足元から立たせて、後ろに光
      const glow = g.createRadialGradient(150, 250, 20, 150, 250, 220);
      glow.addColorStop(0, `${o.theme.main}88`);
      glow.addColorStop(1, 'rgba(32, 8, 24, 0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, 300, 420);
      const s = Math.min(280 / iw, 400 / ih);
      g.imageSmoothingEnabled = false;
      g.drawImage(img, (300 - iw * s) / 2, 420 - ih * s - 6, iw * s, ih * s);
    } else {
      const s = Math.max(300 / iw, 420 / ih);
      g.drawImage(img, (300 - iw * s) / 2, 0, iw * s, ih * s);
    }
    const mist = g.createRadialGradient(150, 210, 60, 150, 210, 260);
    mist.addColorStop(0, 'rgba(255, 180, 220, 0)');
    mist.addColorStop(1, 'rgba(255, 120, 190, 0.45)');
    g.fillStyle = mist;
    g.fillRect(0, 0, 300, 420);
  }).catch(() => {});
  const side = el('div', '', { flex: '1', minWidth: '320px', maxWidth: '560px' });
  side.append(el('div', '― 夢 ―', { color: '#ffb9dc', letterSpacing: '.3em', marginBottom: '6px' }));
  side.append(el('div', o.name, { fontSize: '26px', fontWeight: 'bold', color: o.theme.main, textShadow: `0 0 12px ${o.theme.main}` }));
  const line = el('div', `「${DREAM_INTRO[Math.floor(Math.random() * DREAM_INTRO.length)]}」`, {
    fontSize: '19px', lineHeight: '1.7', margin: '14px 0 20px', color: '#fff0f7'
  });
  side.append(line);
  const choices = el('div', '', { display: 'grid', gap: '10px' });
  const notes = el('div', '', { marginTop: '14px', color: '#ffd6ec', fontSize: '14px', lineHeight: '1.7' });
  for (const [id, c] of Object.entries(DREAM_CHOICES)) {
    const b = el('button', '', {
      textAlign: 'left', padding: '12px 16px', cursor: 'pointer', color: '#fff', borderRadius: '12px',
      border: `1px solid ${o.theme.main}`, background: 'rgba(60, 10, 50, 0.75)', font: `600 16px ${o.fontFamily}`
    });
    b.type = 'button';
    b.append(el('div', `♡ ${c.label}`, { fontSize: '17px' }), el('div', c.desc, { fontSize: '12px', color: '#e6c4dc', marginTop: '4px', fontWeight: 'normal' }));
    b.addEventListener('click', () => {
      choices.remove();
      o.playSe?.('heartPop');
      const result = o.onChoose(id);
      line.textContent = `「${c.reply}」`;
      for (const n of result) notes.append(el('div', `♥ ${n}`));
      const wake = el('button', '目を覚ます', {
        marginTop: '18px', padding: '10px 22px', cursor: 'pointer', color: '#fff', borderRadius: '10px',
        border: '1px solid #ff9dcc', background: 'linear-gradient(135deg, #a83e78, #6c397f)', font: `600 15px ${o.fontFamily}`
      });
      wake.type = 'button';
      wake.addEventListener('click', () => {
        root.style.opacity = '0';
        setTimeout(() => { root.remove(); o.onDone(); }, 900);
      });
      side.append(wake);
    });
    choices.append(b);
  }
  side.append(choices, notes);
  panel.append(art, side);
  root.append(panel);
  document.body.append(root);
  requestAnimationFrame(() => { root.style.opacity = '1'; });
  return root;
}
