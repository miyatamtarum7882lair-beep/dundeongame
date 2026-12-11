// File: src/ui/stageClearView.js
// ステージクリアの演出（2026-11-22）。ピンクの光が広がって「ステージクリア」、ステージの名前と、持ち帰ったもの。
//   ハートが舞い上がり、数字が順に出る。クリック・キーで次へ（autoSec 秒でも、自動で拠点へ）
const PINK = '#ff4fa3';
const GOLD = '#ffd36b';

function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

/**
 * @param {object} o
 * @param {string} o.name ステージの名前
 * @param {number} [o.no] ステージの番号
 * @param {string} o.fontFamily
 * @param {{ label: string, value: string }[]} o.rows 持ち帰ったもの
 * @param {string|null} [o.unlock] はじめてのクリアで入れるようになったステージ
 * @param {() => void} o.onDone
 * @param {(id: string, opts?: object) => void} [o.playSe]
 * @param {number} [o.autoSec]
 */
export function openStageClearView(o) {
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', overflow: 'hidden', cursor: 'pointer',
    background: 'radial-gradient(ellipse at center, rgba(255, 120, 190, 0.55), rgba(70, 10, 50, 0.92) 70%)',
    color: '#fff', fontFamily: o.fontFamily, opacity: '0', transition: 'opacity .6s ease', userSelect: 'none'
  });
  const style = el('style');
  style.textContent = [
    '@keyframes scFloat { from { transform: translateY(0) rotate(0) scale(.8); opacity: 0 } 15% { opacity: .95 } to { transform: translateY(-115vh) rotate(40deg) scale(1.5); opacity: 0 } }',
    '@keyframes scBurst { from { transform: scale(.2); opacity: .9 } to { transform: scale(3.2); opacity: 0 } }',
    '@keyframes scTitle { 0% { transform: scale(2.4); opacity: 0; letter-spacing: .6em; filter: blur(8px) } 55% { transform: scale(.94); opacity: 1; filter: blur(0) } 100% { transform: scale(1); letter-spacing: .18em } }',
    '@keyframes scBeat { 0%, 100% { transform: scale(1) } 12% { transform: scale(1.06) } 24% { transform: scale(.99) } 36% { transform: scale(1.03) } }',
    '@keyframes scRow { from { transform: translateX(-24px); opacity: 0 } to { transform: none; opacity: 1 } }',
    '@keyframes scBlink { 0%, 100% { opacity: .35 } 50% { opacity: 1 } }'
  ].join('\n');
  root.append(style);
  // 光の輪（ハートの形に広がる）
  for (let i = 0; i < 3; i++) {
    root.append(el('div', '♥', {
      position: 'absolute', left: '50%', top: '42%', marginLeft: '-80px', marginTop: '-90px', width: '160px', textAlign: 'center',
      fontSize: '160px', lineHeight: '160px', color: i % 2 ? GOLD : PINK, textShadow: `0 0 40px ${PINK}`, opacity: '0',
      animation: `scBurst 1.6s ease-out ${0.15 + i * 0.35}s 1 both`, pointerEvents: 'none'
    }));
  }
  // 舞い上がるハート
  for (let i = 0; i < 40; i++) {
    root.append(el('div', i % 5 ? '♥' : '✦', {
      position: 'absolute', left: `${Math.random() * 100}%`, bottom: '-40px', fontSize: `${12 + Math.random() * 30}px`,
      color: [PINK, '#ffd6ec', GOLD, '#ff8fc8'][i % 4], textShadow: `0 0 12px ${PINK}`,
      animation: `scFloat ${4 + Math.random() * 5}s linear ${Math.random() * 3}s infinite`, pointerEvents: 'none'
    }));
  }
  const panel = el('div', '', { position: 'relative', textAlign: 'center', width: 'min(720px, calc(100vw - 32px))' });
  panel.append(el('div', o.no ? `― ステージ ${o.no} ―` : '― ステージ ―', { color: '#ffd6ec', letterSpacing: '.35em', fontSize: '16px', marginBottom: '6px' }));
  panel.append(el('div', o.name, { fontSize: '26px', fontWeight: 'bold', color: '#fff0f7', textShadow: `0 0 14px ${PINK}` }));
  const title = el('div', 'ステージクリア', {
    fontSize: 'clamp(44px, 9vw, 86px)', fontWeight: '900', margin: '10px 0 18px', color: '#fff',
    textShadow: `0 0 18px ${PINK}, 0 0 40px ${PINK}, 0 4px 0 #b02a6e`, animation: 'scTitle 1.1s cubic-bezier(.2,.9,.3,1.2) .2s both, scBeat 1.6s ease-in-out 1.6s infinite'
  });
  panel.append(title);
  const list = el('div', '', {
    display: 'grid', gap: '8px', margin: '0 auto', width: 'min(440px, 100%)', padding: '14px 18px', borderRadius: '16px',
    background: 'rgba(60, 8, 44, 0.62)', border: `1px solid ${PINK}`, boxShadow: `0 0 24px rgba(255, 79, 163, .45)`
  });
  o.rows.forEach((r, i) => {
    const row = el('div', '', { display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '17px', opacity: '0', animation: `scRow .45s ease-out ${1.4 + i * 0.28}s both` });
    row.append(el('span', `♡ ${r.label}`, { color: '#ffd6ec' }), el('span', r.value, { fontWeight: 'bold', color: GOLD }));
    list.append(row);
  });
  panel.append(list);
  if (o.unlock) {
    panel.append(el('div', `★ ${o.unlock} に入れるようになった！`, {
      marginTop: '14px', fontSize: '18px', fontWeight: 'bold', color: GOLD, textShadow: `0 0 10px ${GOLD}`, opacity: '0',
      animation: `scRow .5s ease-out ${1.6 + o.rows.length * 0.28}s both`
    }));
  }
  const hint = el('div', 'クリックで、夢の入り口（拠点）へ', { marginTop: '20px', fontSize: '14px', color: '#ffd6ec', animation: 'scBlink 1.6s ease-in-out infinite', opacity: '0' });
  panel.append(hint);
  root.append(panel);
  document.body.append(root);
  requestAnimationFrame(() => { root.style.opacity = '1'; });
  o.playSe?.('stageClear');
  // 2026-12-11：表の行が出るたびに、ぽっ（一段ずつ上がる）。新しいステージが開いたら、上る和音
  const rowTimers = o.rows.map((r, i) => setTimeout(() => { if (!done) o.playSe?.('uiRow', { params: { step: i } }); }, (1.45 + i * 0.28) * 1000));
  if (o.unlock) rowTimers.push(setTimeout(() => { if (!done) o.playSe?.('uiUnlock'); }, (1.65 + o.rows.length * 0.28) * 1000));

  let done = false;
  const openedAt = performance.now();
  const minSec = 1.8;   // 連打で、演出を見ないまま飛ばさないように
  setTimeout(() => { hint.style.opacity = '1'; }, minSec * 1000);
  const close = () => {
    if (done || (performance.now() - openedAt) / 1000 < minSec) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    rowTimers.forEach(clearTimeout);
    o.playSe?.('heartPop');
    root.style.opacity = '0';
    setTimeout(() => { root.remove(); o.onDone(); }, 600);
  };
  const onKey = (ev) => {
    if (ev.repeat) return;
    ev.preventDefault();
    ev.stopPropagation();
    close();
  };
  root.addEventListener('click', close);
  window.addEventListener('keydown', onKey, true);
  if (o.autoSec) setTimeout(close, o.autoSec * 1000);
  return { close };
}
