// File: src/ui/heroTrainView.js
// 拠点の「鍛錬の柱」（2026-12-12 作り直し。battle/heroTrain.js）：武闘家ちゃんがさらわれたあとに現れる。
//   1 周（冒険）に 1 回、ひとつだけ選んで鍛える（雪辱ポイントは使わない）。Esc か「閉じる」で閉じる
//   武闘家ちゃんがいるときの稽古（いくつもの値がいっしょに上がる）は ui/companionView.js
import { pillarChoices, previewGain, applyTrain, trainReady, STAT_LABEL } from '../battle/heroTrain.js';
import { ATTRS } from '../data/enemies.js';

function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

/** 鍛えた結果の 1 行（「口の耐性 +8 → +16」など） */
export function gainLine(r) {
  const name = r.attr ? `${ATTRS[r.attr]?.label ?? r.attr}の耐性` : r.label;
  return `${name} ${r.from} → ${r.to}`;
}

/** @param {{ B: object, save: object, onChange?: () => void, onClose?: () => void, playSE?: (id: string) => void }} o */
export function openHeroTrainView({ B, save, onChange, onClose, playSE = () => {} }) {
  const p = save.persistent;
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.72), rgba(8, 5, 12, 0.9))'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '10px', padding: '20px 24px', width: 'min(720px, 94vw)', maxHeight: '92vh', overflowY: 'auto', borderRadius: '18px',
    background: 'linear-gradient(160deg, rgba(50,30,70,.96), rgba(18,10,26,.98))', border: '2px solid #c9a0ff', boxShadow: '0 0 26px #c9a0ff55'
  });
  root.append(panel);
  const head = el('div', '', { display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' });
  const state = el('div', '', { fontSize: '14px', marginLeft: 'auto', fontWeight: 'bold' });
  head.append(el('div', '鍛錬の柱', { fontSize: '24px', fontWeight: 'bold', color: '#c9a0ff' }),
    el('div', '稽古をつけてくれた子は、もういない。……ひとりで、ひとつだけ鍛える（1 周に 1 回）', { fontSize: '13px', color: '#cbbbd0' }), state);
  const list = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' });
  const msg = el('div', '', { minHeight: '1.3em', color: '#ff9fd0', fontSize: '14px', fontWeight: 'bold' });
  const close = el('button', '閉じる（Esc）', {
    alignSelf: 'flex-end', padding: '8px 18px', borderRadius: '12px', cursor: 'pointer', font: 'inherit', fontWeight: 'bold',
    color: '#eee', background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.3)'
  });
  close.type = 'button';
  panel.append(head, list, msg, close);

  const render = () => {
    const ready = trainReady(p);
    state.textContent = ready ? '♥ この周回は、まだ鍛えられる' : 'この周回は、もう鍛えた（冒険から戻ると、また）';
    state.style.color = ready ? '#ffd6ec' : '#8a7a90';
    list.textContent = '';
    for (const c of pillarChoices(B)) {
      const rows = previewGain(p, B, c.gain);
      const attr = c.id.startsWith('resist.') ? c.id.slice(7) : null;
      const name = attr ? `${ATTRS[attr]?.label ?? attr}の耐性` : STAT_LABEL[c.id];
      const color = attr ? ATTRS[attr]?.color ?? '#ffb38a' : '#c9a0ff';
      const on = ready && rows.length > 0;
      const b = el('button', '', {
        display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px', padding: '8px 12px', borderRadius: '12px', textAlign: 'left',
        font: 'inherit', color: on ? '#fff' : '#8a7a90', cursor: on ? 'pointer' : 'default',
        background: on ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.02)', border: `1px solid ${on ? color : '#ffffff22'}`
      });
      b.type = 'button';
      b.disabled = !on;
      b.append(el('div', name, { fontSize: '15px', fontWeight: 'bold', color: on ? color : '#8a7a90' }),
        el('div', rows.length ? `${rows[0].from} → ${rows[0].to}` : 'もう上限', { fontSize: '13px' }));
      if (on) {
        b.addEventListener('mouseenter', () => { b.style.background = `${color}22`; });
        b.addEventListener('mouseleave', () => { b.style.background = 'rgba(255,255,255,.06)'; });
        b.addEventListener('click', () => {
          const got = applyTrain(p, B, c.gain);
          if (!got.length) return;
          msg.textContent = `鍛えた：${got.map(gainLine).join('・')}`;
          playSE('learn');
          onChange?.();
          render();
        });
      }
      list.append(b);
    }
  };
  render();

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  };
  const onKey = (ev) => {
    if (ev.code !== 'Escape') return;
    ev.preventDefault();
    ev.stopPropagation();
    finish();
  };
  close.addEventListener('click', finish);
  root.addEventListener('pointerdown', (ev) => { if (ev.target === root) finish(); });
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: finish };
}
