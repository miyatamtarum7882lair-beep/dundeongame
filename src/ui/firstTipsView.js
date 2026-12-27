// File: src/ui/firstTipsView.js
// はじめての案内の札（2026-12-28。data/firstTips.js）：冒険では、右の空いた所（地図の下）。拠点では「拠点の用事」の左
//   マップも主人公も隠さない。止める札（stop）は「わかった」を押すまで待つ。Enter・Space・Esc でも閉じる（出てすぐは閉じない：連打の残りで消えないように）
//   ゲーム画面の論理座標（1280×720）で置き、画面の拡大率に合わせて縮める（ui/mouseHud.js と同じ）
import { DOCK_TOP, DOCK_W } from './baseDock.js';
import { UI, button, el, hudScaleOf, keepUnits } from './uiKit.js';

const GUARD_SEC = 0.5;

export class FirstTipsView {
  /** @param {{ container: HTMLElement, B: object, save: object, onClose: () => void, onMore: (topic: string) => void }} o */
  constructor({ container, B, save, onClose, onMore }) {
    Object.assign(this, { container, B, save, onClose, onMore });
    this.tip = null;
    this.at = 0;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    this.root = el('div', '', {
      position: 'absolute', left: '0', top: '0', width: `${lw}px`, height: `${lh}px`, display: 'none',
      transformOrigin: '0 0', pointerEvents: 'none', zIndex: '7', fontFamily: B.ui.fontFamily, color: UI.text
    });
    this.root.dataset.ui = 'firstTip';
    container.append(this.root);
    window.addEventListener('keydown', (ev) => this.key(ev), true);
    this.fit();
  }

  fit() {
    const w = this.container.clientWidth || this.B.render.logicalWidth;
    this.root.style.transform = `scale(${w / this.B.render.logicalWidth})`;
  }

  /** 札を出す・替える・消す（同じ札で、文字の大きさも同じなら、何もしない） */
  update(tip) {
    const k = hudScaleOf(this.save);
    if (tip === this.tip && (!tip || k === this.k)) return;
    this.tip = tip;
    this.k = k;
    this.at = performance.now();
    this.root.style.display = tip ? 'block' : 'none';
    this.root.replaceChildren();
    if (!tip) return;
    const px = (n) => `${Math.round(n * k * 10) / 10}px`;
    const base = tip.where === 'base';
    const card = el('div', '', {
      position: 'absolute', top: `${base ? DOCK_TOP : 200}px`, right: `${base ? DOCK_W + 22 : 16}px`, width: px(270), boxSizing: 'border-box', pointerEvents: 'auto',
      display: 'flex', flexDirection: 'column', gap: px(8), padding: `${px(12)} ${px(14)}`, borderRadius: '14px',
      background: 'rgba(28,16,36,.95)', border: `1px solid ${UI.btnPrimaryLine}`, boxShadow: '0 6px 20px rgba(0,0,0,.5)'
    });
    card.className = 'rich-panel';
    card.append(el('div', tip.title, { fontSize: px(16), fontWeight: 'bold', color: UI.head }));
    for (const line of tip.text()) card.append(el('div', keepUnits(line), { fontSize: px(14), lineHeight: '1.6', wordBreak: 'auto-phrase' }));
    const row = el('div', '', { display: 'flex', gap: px(8), marginTop: px(2) });
    const ok = button('わかった', () => this.close(), { small: true, primary: Boolean(tip.stop) });
    row.append(ok, button('くわしく', () => { const { topic } = tip; this.close(true); this.onMore(topic); }, { small: true }));
    for (const b of row.children) b.style.fontSize = px(13);
    card.append(row);
    for (const t of ['pointerdown', 'wheel', 'contextmenu']) card.addEventListener(t, (ev) => ev.stopPropagation());
    this.root.append(card);
  }

  close(force = false) {
    if (!this.tip) return;
    if (!force && this.tip.stop && performance.now() - this.at < GUARD_SEC * 1000) return;
    this.update(null);
    this.onClose();
  }

  /** 止める札のあいだは、キーをゲームへ渡さない */
  key(ev) {
    if (!this.tip?.stop || ev.ctrlKey || ev.altKey || ev.metaKey || /^F\d+$/.test(ev.code)) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (['Enter', 'NumpadEnter', 'Space', 'Escape'].includes(ev.code) && !ev.repeat) this.close();
  }
}
