// File: src/ui/heroTrainView.js
// 拠点の「鍛錬の柱」（2026-11-29）：雪辱ポイントで、我慢の最大値と、部位への抵抗を上げる（battle/heroTrain.js）。
//   Esc か「閉じる」で閉じる。1 段・10 段ずつ上げられる。上限は balance.heroTrain の max
//   2026-12-04：自動振り分け（方針を選んで、すべて／半分の雪辱ポイントを振る。行ごとに「自動に入れる」を外せる。battle/heroTrain.autoTrain）
import { TRAIN_KEYS, trainLv, trainCfg, trainCost, buyTrain, trainMaxMp, guardPct, guardDrainMul, TRAIN_AUTO_MODES, trainAutoState, autoTrain } from '../battle/heroTrain.js';
import { ATTRS } from '../data/enemies.js';

function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

/** @param {{ B: object, save: object, onChange?: () => void, onClose?: () => void, playSE?: (id: string) => void }} o */
export function openHeroTrainView({ B, save, onChange, onClose, playSE = () => {} }) {
  const p = save.persistent;
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.72), rgba(8, 5, 12, 0.9))'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '10px', padding: '20px 24px', width: 'min(760px, 94vw)', borderRadius: '18px',
    background: 'linear-gradient(160deg, rgba(50,30,70,.96), rgba(18,10,26,.98))', border: '2px solid #c9a0ff', boxShadow: '0 0 26px #c9a0ff55'
  });
  root.append(panel);
  const head = el('div', '', { display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' });
  const rpLabel = el('div', '', { fontSize: '16px', color: '#9fe3ff', marginLeft: 'auto', fontWeight: 'bold' });
  head.append(el('div', '鍛錬の柱', { fontSize: '24px', fontWeight: 'bold', color: '#c9a0ff' }),
    el('div', '雪辱ポイントで、こらえる力を鍛える（まき散らされると、鍛えた段がこぼれる）', { fontSize: '13px', color: '#cbbbd0' }), rpLabel);
  const auto = el('div', '', {
    display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', padding: '8px 12px', borderRadius: '12px',
    background: 'rgba(255,159,208,.07)', border: '1px solid #ff9fd055'
  });
  const list = el('div', '', { display: 'flex', flexDirection: 'column', gap: '6px' });
  const msg = el('div', '', { minHeight: '1.3em', color: '#ff9fd0', fontSize: '13px' });
  const close = el('button', '閉じる（Esc）', {
    alignSelf: 'flex-end', padding: '8px 18px', borderRadius: '12px', cursor: 'pointer', font: 'inherit', fontWeight: 'bold',
    color: '#eee', background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.3)'
  });
  close.type = 'button';
  panel.append(head, auto, list, msg, close);

  const btn = (text, on, fn) => {
    const b = el('button', text, {
      padding: '6px 12px', borderRadius: '10px', font: 'inherit', fontWeight: 'bold', fontSize: '13px', cursor: on ? 'pointer' : 'default',
      color: on ? '#2a0d24' : '#8a7a90', background: on ? 'linear-gradient(180deg, #e9d3ff, #c9a0ff)' : 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.25)'
    });
    b.type = 'button';
    b.disabled = !on;
    if (on) b.addEventListener('click', fn);
    return b;
  };

  const keyName = (key) => (key === 'maxMp' ? '我慢の最大値' : `${ATTRS[key.slice(6)]?.label ?? key.slice(6)}への抵抗`);
  const runAuto = (frac) => () => {
    const r = autoTrain(p, B, { frac });
    if (!r.n) { msg.textContent = '振り分けられるものがない（雪辱ポイントが足りない・上限・自動から外している）'; playSE('tick'); return; }
    const parts = TRAIN_KEYS.filter((k) => r.ups[k]).map((k) => `${keyName(k)} +${r.ups[k]}`);
    msg.textContent = `自動で ${r.n} 段鍛えた（${parts.join('・')}／雪辱ポイント -${r.spent}）`;
    playSE('learn');
    onChange?.();
    render();
  };
  const renderAuto = () => {
    const A = trainAutoState(p);
    auto.textContent = '';
    auto.append(el('div', '自動振り分け', { fontWeight: 'bold', color: '#ff9fd0', marginRight: '4px' }));
    for (const [id, M] of Object.entries(TRAIN_AUTO_MODES)) {
      const on = A.mode === id;
      const b = el('button', M.label, {
        padding: '5px 10px', borderRadius: '10px', font: 'inherit', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer',
        color: on ? '#2a0d24' : '#f3dcea', background: on ? 'linear-gradient(180deg, #ffd6ec, #ff9fd0)' : 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.25)'
      });
      b.type = 'button';
      b.addEventListener('click', () => { A.mode = id; playSE('tick'); onChange?.(); render(); });
      auto.append(b);
    }
    const some = (p.rp ?? 0) > 0;
    const go = btn('すべて振り分ける', some, runAuto(1));
    go.style.marginLeft = 'auto';
    auto.append(go, btn('半分だけ', some, runAuto(0.5)));
  };

  const render = () => {
    renderAuto();
    list.textContent = '';
    rpLabel.textContent = `雪辱ポイント ${p.rp ?? 0}`;
    for (const key of TRAIN_KEYS) {
      const C = trainCfg(B, key);
      const lv = trainLv(p, key);
      const attr = key === 'maxMp' ? null : key.slice(6);
      const name = keyName(key);
      const color = attr ? ATTRS[attr]?.color ?? '#ffb38a' : '#c9a0ff';
      const now = attr ? `+${guardPct(p, attr, B)}%（吸われる量 ×${guardDrainMul(p, attr, B).toFixed(2)}）` : `+${trainMaxMp(p, B)}`;
      const next = attr ? `次の段：+${C.per}%` : `次の段：+${C.per}`;
      const maxed = lv >= C.max;
      const cost = maxed ? 0 : trainCost(B, key, lv);
      const row = el('div', '', {
        display: 'grid', gridTemplateColumns: '150px 1fr auto auto auto', alignItems: 'center', gap: '10px', padding: '8px 12px', borderRadius: '12px',
        background: 'rgba(255,255,255,.05)', border: `1px solid ${color}55`
      });
      const info = el('div', '', { display: 'flex', flexDirection: 'column', gap: '2px' });
      info.append(el('div', now, { fontSize: '15px', fontWeight: 'bold' }),
        el('div', maxed ? `上限（${C.max} 段）` : `${lv} / ${C.max} 段　${next}　費用 ${cost}`, { fontSize: '12px', color: '#cbbbd0' }));
      const buy = (times) => () => {
        const r = buyTrain(p, B, key, times);
        if (!r.n) { msg.textContent = maxed ? 'もう上限' : '雪辱ポイントが足りない'; playSE('tick'); return; }
        msg.textContent = `${name}を ${r.n} 段鍛えた（雪辱ポイント -${r.spent}）`;
        playSE('learn');
        onChange?.();
        render();
      };
      const A = trainAutoState(p);
      const inAuto = !A.skip.includes(key);
      const tog = el('label', '', { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: inAuto ? '#ffd6ec' : '#8a7a90', cursor: 'pointer', whiteSpace: 'nowrap' });
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = inAuto;
      box.addEventListener('change', () => {
        A.skip = box.checked ? A.skip.filter((k) => k !== key) : [...A.skip, key];
        onChange?.();
        render();
      });
      tog.append(box, document.createTextNode('自動'));
      row.append(el('div', name, { fontSize: '16px', fontWeight: 'bold', color }), info,
        btn('+1 段', !maxed && (p.rp ?? 0) >= cost, buy(1)), btn('+10 段', !maxed && (p.rp ?? 0) >= cost, buy(10)), tog);
      list.append(row);
    }
    list.append(el('div', '部位への抵抗は、その部位で吸われる量（我慢・経験値）を減らす。抜け出すのに要るクリック数は変わらない。', { fontSize: '12px', color: '#a898b0', padding: '2px 4px' }));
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
