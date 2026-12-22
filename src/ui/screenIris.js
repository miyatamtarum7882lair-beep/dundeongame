// File: src/ui/screenIris.js
// 画面の切り替わり（2026-12-21）：階を移った・拠点へ戻ったとき、暗い桃色の幕が、まん中から丸くひらく。まん中に、行き先の名前。
//   幕は、切り替わったあとの画面の上にかぶせて、ひらくだけ（ゲームの進み方は変えない・入力も止めない）。DOM の 1 枚（pointer-events: none）
const DUR = 0.62;    // ひらききるまで（秒）
const HOLD = 0.12;   // はじめに、閉じたまま待つ（秒）
let root = null;
let label = null;
let raf = 0;

function ensure() {
  if (root || typeof document === 'undefined') return root;
  root = document.createElement('div');
  Object.assign(root.style, { position: 'fixed', inset: '0', zIndex: '40', pointerEvents: 'none', display: 'none', background: 'radial-gradient(circle at 50% 50%, #3a0b2a 0%, #14040f 70%)' });
  label = document.createElement('div');
  Object.assign(label.style, { position: 'fixed', left: '0', right: '0', top: '42%', zIndex: '41', pointerEvents: 'none', textAlign: 'center', color: '#ffd6ec', fontWeight: '900', letterSpacing: '6px', textShadow: '0 0 18px #ff4fa3, 0 2px 0 #3a0b2a', display: 'none' });
  document.body.append(root, label);
  return root;
}

/**
 * 幕をひらく。text：まん中の大きな字（階の名前など）・sub：その下の小さな字・color：ふちの光の色・font
 */
export function playIris({ text = '', sub = '', color = '#ff6fb5', font = 'sans-serif' } = {}) {
  if (!ensure()) return;
  cancelAnimationFrame(raf);
  // 時計は、描けたコマの分だけ進める（1 コマは 50ms まで）：階を作っているあいだ、画面が止まるので、実時間で数えると、幕が見える前に終わってしまう
  let t = 0;
  let last = 0;
  root.style.display = 'block';
  label.style.display = text ? 'block' : 'none';
  label.style.fontFamily = font;
  label.innerHTML = '';
  if (text) {
    const a = document.createElement('div'); a.textContent = text; a.style.fontSize = '44px';
    label.append(a);
    if (sub) { const b = document.createElement('div'); b.textContent = sub; Object.assign(b.style, { fontSize: '16px', letterSpacing: '3px', marginTop: '8px', color: '#ffb9dc' }); label.append(b); }
  }
  const step = () => {
    const now = performance.now();
    if (last) t += Math.min(0.05, (now - last) / 1000);
    last = now;
    const k = Math.max(0, Math.min(1, (t - HOLD) / DUR));
    const e = k * k * (3 - 2 * k);
    const r = e * 125;   // 画面の対角まで（%）
    const mask = `radial-gradient(circle at 50% 50%, transparent ${Math.max(0, r - 1)}%, #000 ${r + 6}%)`;
    root.style.maskImage = mask;
    root.style.webkitMaskImage = mask;
    root.style.boxShadow = `inset 0 0 120px ${color}`;
    // 名前：幕がひらき始めてから、少し残って消える
    const lk = Math.max(0, Math.min(1, (t - HOLD - DUR * 0.9) / 0.5));
    label.style.opacity = String(Math.min(1, t / 0.12) * (1 - lk));
    label.style.transform = `scale(${1.08 - 0.08 * Math.min(1, t / 0.3)})`;
    if (k >= 1) root.style.display = 'none';
    if (k >= 1 && lk >= 1) { label.style.display = 'none'; return; }
    raf = requestAnimationFrame(step);
  };
  step();
}
