// File: src/ui/richTheme.js
// 画面（DOM）の共通の見た目（2026-12-15）：ボタンの光・押した手ごたえ・パネルの登場・桃色のスクロールバー・カードの見出し。
//   ひとつの <style> にまとめて、起動のときに 1 回だけ入れる（installRichTheme）。
//   各画面はインラインの style で形を決めている。ここでは、インラインでは書けない :hover・:active・::before などだけを足す
//   （インラインの値は上書きしない。!important は使わない）

let installed = false;

const CSS = `
@keyframes richPanelIn { from { opacity: 0; transform: translateY(10px) scale(.975); filter: blur(3px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes richFadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes richSheen { from { transform: translateX(-120%) skewX(-20deg); } to { transform: translateX(260%) skewX(-20deg); } }
@keyframes richGlowPulse { 0%, 100% { box-shadow: 0 0 0 1px rgba(255,157,204,.55), 0 0 14px rgba(255,79,163,.35); } 50% { box-shadow: 0 0 0 1px rgba(255,200,230,.85), 0 0 26px rgba(255,79,163,.6); } }
@keyframes richHeartBeat { 0%, 100% { transform: scale(1); } 15% { transform: scale(1.18); } 30% { transform: scale(1); } 45% { transform: scale(1.1); } }

button { transition: transform .12s ease, box-shadow .2s ease, filter .2s ease, border-color .2s ease, background-color .2s ease; }
button:not(:disabled):hover { transform: translateY(-1px); filter: brightness(1.16) saturate(1.12); box-shadow: 0 0 0 1px rgba(255,157,204,.4), 0 6px 18px rgba(255,79,163,.28); }
button:not(:disabled):active { transform: translateY(1px) scale(.975); filter: brightness(.94); box-shadow: inset 0 0 12px rgba(255,79,163,.4); transition-duration: .05s; }
button:focus-visible { outline: 2px solid #ff9dcc; outline-offset: 2px; }

.rich-btn { position: relative; overflow: hidden; text-shadow: 0 1px 2px rgba(0,0,0,.45); }
.rich-btn::before { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; background: linear-gradient(180deg, rgba(255,255,255,.14), rgba(255,255,255,0) 55%); }
.rich-btn.rich-primary::after { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 38%; pointer-events: none; background: linear-gradient(90deg, rgba(255,255,255,0), rgba(255,235,248,.42), rgba(255,255,255,0)); transform: translateX(-120%) skewX(-20deg); }
.rich-btn.rich-primary:not(:disabled):hover::after { animation: richSheen .75s ease-out; }
.rich-pulse { animation: richGlowPulse 3.2s ease-in-out infinite; }

.rich-panel { animation: richPanelIn .3s cubic-bezier(.2,.9,.3,1.15) both; }
.rich-backdrop { animation: richFadeIn .22s ease-out both; backdrop-filter: blur(3px); }

.rich-card { position: relative; }
.rich-card > .rich-card-head { display: flex; align-items: center; gap: 8px; }
.rich-card > .rich-card-head::before { content: '♥'; color: #ff6fb5; font-size: .8em; text-shadow: 0 0 8px rgba(255,79,163,.8); }
.rich-card > .rich-card-head::after { content: ''; flex: 1; height: 1px; margin-left: 6px; background: linear-gradient(90deg, rgba(255,157,204,.55), rgba(255,157,204,0)); }

.rich-heart { display: inline-block; animation: richHeartBeat 1.6s ease-in-out infinite; }

* { scrollbar-width: thin; scrollbar-color: #c0558f rgba(255,255,255,.04); }
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: rgba(255,255,255,.03); border-radius: 10px; }
::-webkit-scrollbar-thumb { background: linear-gradient(180deg, #ff7ab8, #8a3f8f); border-radius: 10px; border: 2px solid transparent; background-clip: padding-box; }
::-webkit-scrollbar-thumb:hover { background: linear-gradient(180deg, #ff9dcc, #a64ca8); border: 2px solid transparent; background-clip: padding-box; }
::-webkit-scrollbar-corner { background: transparent; }

input[type="checkbox"], input[type="radio"] { accent-color: #ff4fa3; }
select { background: linear-gradient(180deg, #33283b, #221a29); color: #fff0f7; border: 1px solid #7a6385; border-radius: 8px; padding: 4px 8px; font: inherit; color-scheme: dark; transition: border-color .2s, box-shadow .2s; }
select:hover, select:focus { border-color: #ff9dcc; box-shadow: 0 0 10px rgba(255,79,163,.3); outline: none; }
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

/** パネルに、登場の動き（ふわっと浮き上がる）と、桃色の縁の光を付ける */
export function richPanel(panel, { glow = '#ff4fa3' } = {}) {
  installRichTheme();
  if (panel.dataset.rich) return panel;   // fitPanel は、大きさが変わるたびに呼ばれる。影は 1 回だけ足す
  panel.dataset.rich = '1';
  panel.classList.add('rich-panel');
  const old = panel.style.boxShadow;
  panel.style.boxShadow = [old && old !== 'none' ? old : '0 24px 70px rgba(0,0,0,.6)', `0 0 42px ${glow}2e`, 'inset 0 1px 0 rgba(255,220,240,.14)'].join(', ');
  return panel;
}
