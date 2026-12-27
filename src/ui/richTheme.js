// File: src/ui/richTheme.js
// 画面（DOM）の共通の見た目（2026-12-15）：ボタンの押した手ごたえ・パネルの登場・桃色のスクロールバー。
//   2026-12-24：画面の決まり（docs/ui-rules.md）に合わせて、つや・走る光・脈打つ光・縁の光・グラデーションをやめた。題名の画面だけ、動かない光を残す（.rich-title）
//   ひとつの <style> にまとめて、起動のときに 1 回だけ入れる（installRichTheme）。
//   各画面はインラインの style で形を決めている。ここでは、インラインでは書けない :hover・:active・::before などだけを足す
//   （インラインの値は上書きしない。!important は、押せないボタンのカーソルだけ）

let installed = false;

const CSS = `
@keyframes richPanelIn { from { opacity: 0; transform: translateY(10px) scale(.975); filter: blur(3px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes richFadeIn { from { opacity: 0; } to { opacity: 1; } }

button { transition: filter .15s ease, border-color .15s ease, background-color .15s ease; }
/* 合わせたもの（2026-12-27）：明るくするだけでは、どれを指しているか分かりにくかったので、ふちを白くする。まわりの物は動かさない */
button:not(:disabled):hover, .rich-pick:hover { filter: brightness(1.28); outline: 2px solid #ffe3f1; outline-offset: -2px; }
button:not(:disabled):active, .rich-pick:active { filter: brightness(.92); transition-duration: .05s; }
.rich-pick { transition: filter .12s ease; }
button:focus-visible { outline: 2px solid #ff9dcc; outline-offset: 2px; }
button:disabled { cursor: not-allowed !important; }

.rich-btn { position: relative; overflow: hidden; }
.rich-title { box-shadow: 0 0 0 1px rgba(255,157,204,.6), 0 0 20px rgba(255,79,163,.42); }

.rich-panel { animation: richPanelIn .3s cubic-bezier(.2,.9,.3,1.15) both; }
.rich-backdrop { animation: richFadeIn .22s ease-out both; backdrop-filter: blur(3px); }

* { scrollbar-width: thin; scrollbar-color: #c0558f rgba(255,255,255,.04); }
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: rgba(255,255,255,.03); border-radius: 10px; }
::-webkit-scrollbar-thumb { background: #a8527f; border-radius: 10px; border: 2px solid transparent; background-clip: padding-box; }
::-webkit-scrollbar-thumb:hover { background: #d070a0; border: 2px solid transparent; background-clip: padding-box; }
::-webkit-scrollbar-corner { background: transparent; }

input[type="checkbox"], input[type="radio"] { accent-color: #ff4fa3; }
select { background: #2b2133; color: #fff0f7; border: 1px solid #7a6385; border-radius: 8px; padding: 4px 8px; font: inherit; color-scheme: dark; transition: border-color .2s; }
select:hover, select:focus { border-color: #ff9dcc; outline: none; }
option { background: #241b2c; color: #fff0f7; }
input[type="text"], input[type="number"], textarea { background: #1d1624; color: #fff0f7; border: 1px solid #7a6385; border-radius: 8px; color-scheme: dark; }
input[type="range"] { accent-color: #ff6fb5; }
::selection { background: rgba(255,79,163,.45); color: #fff; }
`;

/** 共通の見た目を入れる（何度呼んでも 1 回だけ） */
export function installRichTheme() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const s = document.createElement('style');
  s.id = 'rich-theme';
  s.textContent = CSS;
  document.head.append(s);
}

/** パネルに、登場の動き（ふわっと浮き上がる）を付ける */
export function richPanel(panel) {
  installRichTheme();
  panel.classList.add('rich-panel');
  if (!panel.style.boxShadow || panel.style.boxShadow === 'none') panel.style.boxShadow = '0 24px 70px rgba(0,0,0,.6)';
  return panel;
}
