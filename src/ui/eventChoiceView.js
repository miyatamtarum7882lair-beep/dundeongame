// File: src/ui/eventChoiceView.js
// イベントの選択肢（見習いサキュバスを見逃す・とどめをさす など）。battle/combatEvents.js の requestEventChoice から
//   カードを 1 つ選ぶ。数字キー 1〜（選択肢の数）でも選べる。閉じることはできない（必ずどれかを選ぶ）
function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

/**
 * @param {object} o
 * @param {object} o.B
 * @param {{ title: string, text: string, options: { id: string, label: string, desc: string }[] }} o.spec
 * @param {(id: string) => void} o.onChoose
 */
export function openEventChoiceView({ B, spec, onChoose }) {
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '945', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(90, 20, 60, 0.72), rgba(8, 5, 12, 0.9))'
  });
  const panel = el('div', '', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '20px', maxWidth: '760px' });
  root.append(panel);
  panel.append(
    el('div', `♡ ${spec.title} ♡`, { fontSize: '26px', fontWeight: 'bold', color: '#ffb3d9', textShadow: '0 0 16px rgba(255,79,163,.6)' }),
    el('div', spec.text, { fontSize: '15px', color: '#ffe3f2', textAlign: 'center', lineHeight: '1.6' })
  );
  const row = el('div', '', { display: 'grid', gridTemplateColumns: `repeat(${spec.options.length}, minmax(200px, 300px))`, gap: '14px' });
  panel.append(row);
  let done = false;
  const finish = (id) => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onChoose(id);
  };
  spec.options.forEach((o, i) => {
    const card = el('button', '', {
      padding: '16px', borderRadius: '16px', cursor: 'pointer', color: '#fff', font: 'inherit', textAlign: 'left',
      background: 'linear-gradient(160deg, rgba(255,79,163,.28), rgba(60,20,60,.92))', border: '2px solid #ff8fc8',
      boxShadow: '0 0 22px rgba(255,79,163,.3)', display: 'flex', flexDirection: 'column', gap: '8px', minHeight: '130px'
    });
    card.type = 'button';
    card.append(
      el('div', `${i + 1}`, { fontSize: '12px', color: '#ffb3d9', fontWeight: 'bold' }),
      el('div', o.label, { fontSize: '22px', fontWeight: 'bold' }),
      el('div', o.desc, { fontSize: '13px', color: '#ffe3f2', lineHeight: '1.5' })
    );
    card.addEventListener('mouseenter', () => { card.style.transform = 'translateY(-4px)'; });
    card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    card.addEventListener('click', () => finish(o.id));
    row.append(card);
  });
  const onKey = (ev) => {
    ev.stopPropagation();
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(ev.code);
    if (!m) return;
    ev.preventDefault();
    const o = spec.options[Number(m[1]) - 1];
    if (o) finish(o.id);
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: () => finish(spec.options[spec.options.length - 1].id) };
}
