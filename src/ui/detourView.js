// File: src/ui/detourView.js
// 寄り道を選ぶ画面：階段を降りるとき、部屋を 1 つ選んで次の階へ。クリックか数字キー 1〜4
//   ステージ 2（2026-11-23）：先に、次の階の地形を 2 つの候補から選ぶ（4 つの地形から、くじで 2 つ）。そのあと寄り道
import { DETOURS_BY_ID } from '../data/detours.js';
import { stageCfg } from '../data/stages.js';
import { BROTHEL_BY_ID, BROTHEL_ICONS } from '../data/brothelFloors.js';

function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

/**
 * @param {{ B: object, options: string[], floor: number, terrains?: string[], exits?: object|null, stageId?: string, onChoose: (id: string, terrain: string|null) => void }} o
 *   exits：繁華街（ステージ 3）の、街区ごとの出口の条件（{ 街区: 'night' | 'key' | 'lamp' }）。札に書く
 */
export function openDetourView({ B, options, floor, terrains = [], exits = null, stageId = null, onChoose }) {
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(60, 24, 70, 0.84), rgba(8, 4, 14, 0.94))'
  });
  const panel = el('div', '', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '20px', maxWidth: '1100px' });
  root.append(panel);
  let terrain = null;
  let step = terrains.length ? 'terrain' : 'detour';
  const TS = { ...(stageCfg(B, stageId)?.terrains ?? {}) };
  // 淫魔城（2026-12-05）：候補は、次の階のマップ（data/brothelFloors.js）
  const castle = stageId === 'brothel';
  if (castle) for (const id of terrains) { const F = BROTHEL_BY_ID[id]; if (F) TS[id] = { label: F.name, desc: F.desc, color: F.color, icon: BROTHEL_ICONS[id] ?? '♥', raw: F.raw }; }
  const XS = stageCfg(B, stageId)?.exits ?? {};
  const card = (color, onClick) => {
    const c = el('button', '', {
      display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center', textAlign: 'center', padding: '18px 14px',
      borderRadius: '16px', cursor: 'pointer', font: 'inherit', color: '#fff', minHeight: '220px',
      background: `linear-gradient(160deg, ${color}33, rgba(24,10,32,.95))`, border: `2px solid ${color}`, boxShadow: `0 0 18px ${color}55`
    });
    c.type = 'button';
    c.addEventListener('mouseenter', () => { c.style.transform = 'translateY(-4px)'; });
    c.addEventListener('mouseleave', () => { c.style.transform = ''; });
    c.addEventListener('click', onClick);
    return c;
  };
  let done = false;
  const finish = (id) => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onChoose(id, terrain);
  };
  // 1 段目：次の階の地形
  const showTerrain = () => {
    panel.append(
      el('div', `✿ 次の階 ✿`, { fontSize: '30px', fontWeight: 'bold', color: '#ffd6ec', textShadow: '0 0 16px rgba(255,111,181,.6)' }),
      el('div', castle ? `${floor} 階は、どちらの間へ？` : `${floor} 階は、どちらの道へ？`, { fontSize: '15px', color: '#ffe3f2' })
    );
    const row = el('div', '', { display: 'grid', gridTemplateColumns: `repeat(${terrains.length}, minmax(220px, 280px))`, gap: '16px' });
    panel.append(row);
    terrains.forEach((id, i) => {
      const t = TS[id] ?? { label: id, desc: '', color: '#ffb3d9', icon: '✿' };
      const c = card(t.color ?? '#ffb3d9', () => chooseTerrain(id));
      c.append(
        el('div', `${i + 1}`, { fontSize: '12px', color: '#cbbbd0' }),
        el('div', t.icon ?? '✿', { fontSize: '44px', color: t.color }),
        el('div', t.label, { fontSize: '22px', fontWeight: 'bold', color: t.color }),
        el('div', t.desc, { fontSize: '14px', color: '#ffe3f2', lineHeight: '1.5' })
      );
      if (t.raw) c.append(el('div', '♥ 生々しい階：城そのものが、搾ってくる', { fontSize: '13px', color: '#ff6f9a', fontWeight: 'bold' }));
      const X = exits?.[id] ? XS[exits[id]] : null;
      if (X) c.append(el('div', `出口：${X.icon} ${X.label}`, { fontSize: '15px', fontWeight: 'bold', color: '#ffd36b', marginTop: '4px' }), el('div', X.desc, { fontSize: '13px', color: '#ffe9b0', lineHeight: '1.5' }));
      row.append(c);
    });
  };
  const chooseTerrain = (id) => {
    if (step !== 'terrain') return;
    terrain = id;
    step = 'detour';
    panel.replaceChildren();
    showDetour();
  };
  // 2 段目：寄り道
  const showDetour = () => {
    if (terrain) {
      const t = TS[terrain];
      panel.append(el('div', `次の階：${t?.icon ?? ''} ${t?.label ?? terrain}`, { fontSize: '14px', color: t?.color ?? '#ffb3d9' }));
    }
    panel.append(
      el('div', `☾ 寄り道 ☾`, { fontSize: '30px', fontWeight: 'bold', color: '#ffd6ec', textShadow: '0 0 16px rgba(255,111,181,.6)' }),
      el('div', `${floor} 階へ降りる前に、どの部屋に寄る？`, { fontSize: '15px', color: '#ffe3f2' })
    );
    const row = el('div', '', { display: 'grid', gridTemplateColumns: `repeat(${options.length}, minmax(200px, 250px))`, gap: '14px' });
    panel.append(row);
    options.forEach((id, i) => {
      const d = DETOURS_BY_ID[id];
      const card = el('button', '', {
        display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center', textAlign: 'center', padding: '18px 14px',
        borderRadius: '16px', cursor: 'pointer', font: 'inherit', color: '#fff', minHeight: '220px',
        background: `linear-gradient(160deg, ${d.color}33, rgba(24,10,32,.95))`, border: `2px solid ${d.color}`, boxShadow: `0 0 18px ${d.color}55`
      });
      card.type = 'button';
      card.append(
        el('div', `${i + 1}`, { fontSize: '12px', color: '#cbbbd0' }),
        el('div', d.icon, { fontSize: '40px', color: d.color }),
        el('div', d.name, { fontSize: '20px', fontWeight: 'bold', color: d.color }),
        el('div', d.desc, { fontSize: '14px', color: '#ffe3f2', lineHeight: '1.5' })
      );
      if (d.risk) card.append(el('div', `⚠ ${d.risk}`, { fontSize: '13px', color: '#ff9fc8', lineHeight: '1.5' }));
      card.addEventListener('mouseenter', () => { card.style.transform = 'translateY(-4px)'; });
      card.addEventListener('mouseleave', () => { card.style.transform = ''; });
      card.addEventListener('click', () => finish(id));
      row.append(card);
    });
  };
  if (step === 'terrain') showTerrain();
  else showDetour();
  const onKey = (ev) => {
    const n = Number(ev.key);
    if (step === 'terrain' && Number.isInteger(n) && n >= 1 && n <= terrains.length) chooseTerrain(terrains[n - 1]);
    else if (step === 'detour' && Number.isInteger(n) && n >= 1 && n <= options.length) finish(options[n - 1]);
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root };
}
