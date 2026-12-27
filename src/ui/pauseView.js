// File: src/ui/pauseView.js
// Esc の一時停止（2026-12-28）：前は「ポーズ」の字だけで、設定（音量）は、冒険が終わるまで開けなかった
//   画面の右に出す。マップは暗くせず、主人公のまわりは隠さない（止めて、まわりを見るため）。拘束の最中も出る（声が流れているのは、そのときなので）
import { el, button, fitPanel, uiScaleOf, UI } from './uiKit.js';

export class PauseView {
  /**
   * @param {object} o
   * @param {object} o.B
   * @param {object} o.save
   * @param {() => Array<{ label: string, act: () => void, primary?: boolean, note?: string }>} o.items いまの場面で押せるもの（出すたびに作る）
   */
  constructor({ B, save, items }) {
    this.o = { B, save, items };
    this.root = null;
  }

  update(on) {
    if (on === Boolean(this.root)) return;
    if (!on) { this.root.remove(); this.root = null; return; }
    const { B, save, items } = this.o;
    this.root = el('div', '', { position: 'fixed', inset: '0', zIndex: '930', display: 'grid', alignItems: 'center', justifyItems: 'end', paddingRight: '2vw', pointerEvents: 'none', fontFamily: B.ui.fontFamily, color: UI.text });
    this.root.dataset.ui = 'pause';
    const panel = el('div', '', {
      display: 'flex', flexDirection: 'column', gap: '8px', padding: '14px 18px 16px', borderRadius: '16px', pointerEvents: 'auto', boxSizing: 'border-box',
      background: 'rgba(28,16,36,.94)', border: `1px solid ${UI.panelLine}`
    });
    panel.append(el('div', 'ポーズ', { fontSize: '18px', fontWeight: 'bold', color: '#ffd6ec', textAlign: 'center', marginBottom: '2px' }));
    for (const it of items()) {
      const b = button(it.label, it.act, { primary: it.primary });
      if (it.note) {
        b.style.whiteSpace = 'normal';
        b.append(el('div', it.note, { fontSize: '12px', fontWeight: 'normal', color: UI.sub, marginTop: '2px', lineHeight: '1.4' }));
      }
      b.addEventListener('click', () => b.blur());   // スペースキーで、押し直さないように
      panel.append(b);
    }
    this.root.append(panel);
    fitPanel(panel, { scale: uiScaleOf(save), w: 250, h: 0 });
    for (const t of ['pointerdown', 'contextmenu']) panel.addEventListener(t, (ev) => ev.stopPropagation());
    document.body.append(this.root);
  }
}
